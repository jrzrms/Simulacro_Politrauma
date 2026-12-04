export type AudioSourceType = 'gemini' | 'browser' | 'silent';

// Client-side in-memory cache (cacheKey -> raw WAV ArrayBuffer)
const clientAudioCache = new Map<string, ArrayBuffer>();

let sharedAudioCtx: AudioContext | null = null;
let activeStopper: (() => void) | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function createRadioDistortionCurve(amount = 14): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function playRadioClick(ctx: AudioContext, type: 'open' | 'close'): void {
  const now = ctx.currentTime;
  // Short filtered click burst
  const dur = type === 'open' ? 0.09 : 0.11;
  const bufferSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.exp(-i / (bufferSize * 0.25));
    data[i] = (Math.random() * 2 - 1) * env * 0.65;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = type === 'open' ? 1900 : 1350;
  filter.Q.value = 1.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.32, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);

  // Subtle PTT squelch tone
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(type === 'open' ? 1180 : 880, now);
  oscGain.gain.setValueAtTime(0.08, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

function startRadioStaticNoise(ctx: AudioContext): { stop: () => void; gainNode: GainNode } {
  const bufferLength = ctx.sampleRate * 3;
  const noiseBuffer = ctx.createBuffer(1, bufferLength, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferLength; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.value = 1650;
  bandpass.Q.value = 2.1;

  const gainNode = ctx.createGain();
  gainNode.gain.value = 0.048;

  whiteNoise.connect(bandpass);
  bandpass.connect(gainNode);
  gainNode.connect(ctx.destination);
  whiteNoise.start();

  return {
    gainNode,
    stop: () => {
      try {
        whiteNoise.stop();
        whiteNoise.disconnect();
        bandpass.disconnect();
        gainNode.disconnect();
      } catch {
        // Ignore already-stopped node
      }
    },
  };
}

async function fetchGeminiAudioBuffer(
  cacheKey: string,
  text: string,
  role: string,
  scenarioId?: string,
): Promise<ArrayBuffer | null> {
  const cached = clientAudioCache.get(cacheKey);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 14000);
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cacheKey, text, role, scenarioId }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as { audioBase64?: string };
    if (!data.audioBase64) return null;

    const arrBuf = base64ToArrayBuffer(data.audioBase64);
    clientAudioCache.set(cacheKey, arrBuf);
    return arrBuf;
  } catch {
    return null;
  }
}

function pickSpanishVoice(preferFemale: boolean): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const esEs = voices.filter((v) => v.lang.toLowerCase() === 'es-es' || v.lang.toLowerCase().startsWith('es_es'));
  const esAny = esEs.length > 0 ? esEs : voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (esAny.length === 0) return null;

  if (preferFemale) {
    const female = esAny.find((v) => /monica|mónica|elena|lucia|lucía|helena|laura|female|google español/i.test(v.name));
    if (female) return female;
  } else {
    const male = esAny.find((v) => /jorge|pablo|alvaro|álvaro|diego|male/i.test(v.name));
    if (male) return male;
  }
  return esAny[0];
}

function speakWithBrowserFallback(
  text: string,
  opts: {
    rate: number;
    preferFemale: boolean;
    onStart: () => void;
    onEnd: () => void;
  },
): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onStart();
    const t = globalThis.setTimeout(opts.onEnd, 1800);
    return () => globalThis.clearTimeout(t);
  }

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    opts.onEnd();
  };

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-ES';
  utterance.rate = opts.rate;
  utterance.pitch = 1.0;

  const voice = pickSpanishVoice(opts.preferFemale);
  if (voice) utterance.voice = voice;

  let safetyTimer: number | null = null;
  utterance.onstart = () => {
    opts.onStart();
  };
  utterance.onend = () => {
    if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    finishOnce();
  };
  utterance.onerror = () => {
    if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    finishOnce();
  };

  opts.onStart();
  window.speechSynthesis.speak(utterance);

  // Safety timeout in headless browsers where speechSynthesis may not emit onend
  const estimatedMs = Math.max(2500, Math.min(28000, text.length * 75));
  safetyTimer = window.setTimeout(finishOnce, estimatedMs);

  return () => {
    if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    finished = true;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  };
}

export function stopAllAudio(): void {
  if (activeStopper) {
    const fn = activeStopper;
    activeStopper = null;
    fn();
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export async function playRadioPrealert(params: {
  cacheKey: string;
  text: string;
  scenarioId: string;
  onLoading?: (loading: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onAnalyser?: (analyser: AnalyserNode | null) => void;
  onSource?: (source: AudioSourceType) => void;
}): Promise<void> {
  stopAllAudio();
  let cancelled = false;

  const ctx = getAudioContext();
  params.onLoading?.(true);

  const rawBuffer = await fetchGeminiAudioBuffer(params.cacheKey, params.text, 'sem', params.scenarioId);
  params.onLoading?.(false);

  if (cancelled) return;

  if (rawBuffer && ctx) {
    try {
      const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
      if (cancelled) return;

      playRadioClick(ctx, 'open');
      const staticNoise = startRadioStaticNoise(ctx);

      const source = ctx.createBufferSource();
      source.buffer = decoded;

      // Radio voice bandpass & subtle compression
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 340;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3100;

      const shaper = ctx.createWaveShaper();
      shaper.curve = createRadioDistortionCurve(10);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 1.05;

      source.connect(hp);
      hp.connect(lp);
      lp.connect(shaper);
      shaper.connect(analyser);
      analyser.connect(masterGain);
      masterGain.connect(ctx.destination);

      let ended = false;
      const cleanup = (playClose: boolean) => {
        if (ended) return;
        ended = true;
        staticNoise.stop();
        try {
          source.stop();
          source.disconnect();
        } catch {
          // Ignore
        }
        if (playClose) {
          playRadioClick(ctx, 'close');
        }
        params.onAnalyser?.(null);
        params.onEnd?.();
      };

      activeStopper = () => {
        cancelled = true;
        cleanup(false);
      };

      source.onended = () => {
        if (activeStopper) activeStopper = null;
        cleanup(true);
      };

      params.onSource?.('gemini');
      params.onAnalyser?.(analyser);
      params.onStart?.();
      source.start(ctx.currentTime + 0.11);
      return;
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  // Fallback to browser speechSynthesis + Web Audio radio noise & PTT clicks
  if (ctx) playRadioClick(ctx, 'open');
  const staticNoise = ctx ? startRadioStaticNoise(ctx) : null;
  params.onSource?.('browser');
  params.onAnalyser?.(null);

  const stopSpeech = speakWithBrowserFallback(params.text, {
    rate: 1.12,
    preferFemale: params.scenarioId === 'S2' || params.scenarioId === 'S4',
    onStart: () => {
      params.onStart?.();
    },
    onEnd: () => {
      staticNoise?.stop();
      if (ctx) playRadioClick(ctx, 'close');
      if (activeStopper) activeStopper = null;
      params.onEnd?.();
    },
  });

  activeStopper = () => {
    cancelled = true;
    staticNoise?.stop();
    stopSpeech();
  };
}

export async function playTeamVoice(params: {
  cacheKey: string;
  text: string;
  role: string;
  onStart?: () => void;
  onEnd?: () => void;
  onSource?: (source: AudioSourceType) => void;
}): Promise<void> {
  stopAllAudio();
  let cancelled = false;
  const ctx = getAudioContext();

  const rawBuffer = await fetchGeminiAudioBuffer(params.cacheKey, params.text, params.role);
  if (cancelled) return;

  if (rawBuffer && ctx) {
    try {
      const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
      if (cancelled) return;

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(ctx.destination);

      let ended = false;
      const cleanup = () => {
        if (ended) return;
        ended = true;
        try {
          source.stop();
          source.disconnect();
        } catch {
          // Ignore
        }
        params.onEnd?.();
      };

      activeStopper = () => {
        cancelled = true;
        cleanup();
      };

      source.onended = () => {
        if (activeStopper) activeStopper = null;
        cleanup();
      };

      params.onSource?.('gemini');
      params.onStart?.();
      source.start();
      return;
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  params.onSource?.('browser');
  const preferFemale = /enfermer|residente/i.test(params.role);
  const stopSpeech = speakWithBrowserFallback(params.text, {
    rate: 1.05,
    preferFemale,
    onStart: () => params.onStart?.(),
    onEnd: () => {
      if (activeStopper) activeStopper = null;
      params.onEnd?.();
    },
  });

  activeStopper = () => {
    cancelled = true;
    stopSpeech();
  };
}
