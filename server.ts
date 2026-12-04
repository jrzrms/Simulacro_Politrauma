import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { BANCO_DATOS } from './src/data/bancoDatos.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (never instantiated per request)
const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Dedicated v1beta client required for Gemini 3.8 TTS speechConfig/speechMetadata
const ttsAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Allowlist of exact spoken texts from the scenario bank so the TTS endpoint
// is strictly limited to prealerts and clinical events.
const ALLOWED_TTS_TEXTS = new Set<string>();
for (const esc of BANCO_DATOS.escenarios) {
  ALLOWED_TTS_TEXTS.add(esc.prealerta);
  for (const ev of esc.eventos) {
    ALLOWED_TTS_TEXTS.add(ev.texto);
    ALLOWED_TTS_TEXTS.add(`${ev.quien}. ${ev.texto}`);
  }
}

// In-memory audio cache (cacheKey -> base64 WAV) so repeated plays do not re-call Gemini
const serverTtsCache = new Map<string, string>();
let ttsCooldownUntil = 0;

function selectVoiceForSpeaker(role: string, scenarioId?: string): { voiceName: string; style: string } {
  const normalized = role.toLowerCase();

  if (normalized === 'sem') {
    const isFemale = scenarioId === 'S2' || scenarioId === 'S4';
    return {
      voiceName: isFemale ? 'Kore' : 'Fenrir',
      style:
        'Operador de emergencias médicas del SEM hablando por radio en español de España, tono rápido, urgente, conciso y ligeramente entrecortado por la emisora.',
    };
  }

  if (normalized.includes('anestesista') || normalized.includes('jefe')) {
    return {
      voiceName: 'Charon',
      style:
        'Médico especialista de urgencias en un box de críticos hablando en español de España, tono firme, directo y con premura clínica.',
    };
  }

  if (normalized.includes('enfermer') || normalized.includes('residente')) {
    return {
      voiceName: 'Kore',
      style:
        'Profesional sanitario en un box de críticos hablando en español de España, tono claro, rápido y resolutivo.',
    };
  }

  // Gasometría, ROTEM, Laboratorio, Banco de sangre
  return {
    voiceName: 'Puck',
    style:
      'Compañero del equipo clínico comunicando un resultado urgente en un box de críticos en español de España, voz clara y directa.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Health check for Cloud Run
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ttsConfigured: Boolean(ttsAi) });
  });

  // Gemini TTS endpoint (strictly scoped to prealert & scenario events)
  app.post('/api/tts', async (req, res) => {
    try {
      const { cacheKey, text, role, scenarioId } = req.body as {
        cacheKey?: string;
        text?: string;
        role?: string;
        scenarioId?: string;
      };

      if (!text || typeof text !== 'string' || !ALLOWED_TTS_TEXTS.has(text)) {
        res.status(400).json({ error: 'Texto no autorizado para síntesis de voz.' });
        return;
      }

      const key = typeof cacheKey === 'string' && cacheKey.length > 0 ? cacheKey : `${role ?? 'team'}:${text}`;
      const cached = serverTtsCache.get(key);
      if (cached) {
        res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
        return;
      }

      if (!ttsAi || Date.now() < ttsCooldownUntil) {
        res.json({ fallback: true });
        return;
      }

      const { voiceName, style } = selectVoiceForSpeaker(role ?? 'team', scenarioId);

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: { style },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.json({ fallback: true });
        return;
      }

      serverTtsCache.set(key, base64Audio);
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
    } catch (error) {
      const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status?: number }).status) : 0;
      if (status === 429) {
        ttsCooldownUntil = Date.now() + 5 * 60 * 1000; // 5-minute cooldown when rate-limited
      }
      console.error('Aviso /api/tts (usando fallback de navegador):', error instanceof Error ? error.message : error);
      res.json({ fallback: true });
    }
  });

  // Optional Phase 3 voice answer matcher (transcribe + match to option 1..4 or 0)
  app.post('/api/voice-match', async (req, res) => {
    try {
      const { audioBase64, mimeType, options } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        options?: string[];
      };

      if (!ai) {
        res.status(503).json({ error: 'Servicio de voz no disponible.' });
        return;
      }

      if (!audioBase64 || typeof audioBase64 !== 'string' || !Array.isArray(options) || options.length !== 4) {
        res.status(400).json({ error: 'Datos de audio u opciones inválidos.' });
        return;
      }

      // 1. Transcribe spoken Spanish response
      const transcribeResp = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType : 'audio/webm',
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe exactamente en español lo que dice el usuario.',
            },
          ],
        },
      });

      const transcript = (transcribeResp.text ?? '').trim();
      if (!transcript) {
        res.json({ matchedOptionNumber: 0, transcript: '' });
        return;
      }

      // 2. Match transcript to one of the 4 options using exact required instruction
      const optionsBlock = options.map((opt, idx) => `${idx + 1}. ${opt}`).join('\n');
      const matchResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Transcripción del residente: "${transcript}"\n\nOpciones:\n${optionsBlock}`,
        config: {
          systemInstruction: 'Devuelve solo el número de la opción que mejor coincide, o 0 si ninguna.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = (matchResp.text ?? '0').trim();
      const digitMatch = raw.match(/[0-4]/);
      const matchedOptionNumber = digitMatch ? Number.parseInt(digitMatch[0], 10) : 0;

      res.json({ matchedOptionNumber, transcript });
    } catch (error) {
      console.error('Error en /api/voice-match:', error instanceof Error ? error.message : error);
      res.status(502).json({ error: 'No se pudo procesar la respuesta por voz.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prealerta Box Cero server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
