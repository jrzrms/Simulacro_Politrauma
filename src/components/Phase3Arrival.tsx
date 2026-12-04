import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  FlaskConical,
  Mic,
  MicOff,
  Volume2,
  X,
} from 'lucide-react';
import type { Escenario } from '../data/bancoDatos';
import {
  barajarOpcionesEvento,
  calcularPAM,
  extraerActualizacionEvento,
  type DatosMonitor,
  type OpcionBarajada,
  type RespuestaEvento,
  type TarjetaResultadoEvento,
} from '../utils/scoring';
import { playTeamVoice, stopAllAudio } from '../utils/radioAudio';

interface Phase3ArrivalProps {
  escenario: Escenario;
  escenarioNumero: number;
  onComplete: (respuestas: RespuestaEvento[]) => void;
}

const TOTAL_MINUTES = 40;
const MS_PER_SIM_MINUTE = 1150; // ~1.15s per simulated minute (within 1-2s real time)
const EVENT_TIMEOUT_SECONDS = 40;

export function Phase3Arrival({ escenario, escenarioNumero, onComplete }: Phase3ArrivalProps) {
  const initialMonitor: DatosMonitor = useMemo(() => {
    const pad = 50;
    return {
      pas: escenario.paciente.pas,
      pad,
      pam: calcularPAM(escenario.paciente.pas, pad),
      fc: escenario.paciente.fc,
      sato2: escenario.paciente.glasgow <= 9 ? 95 : 97,
      glasgow: escenario.paciente.glasgow,
    };
  }, [escenario]);

  const [minutoActual, setMinutoActual] = useState(0);
  const [monitor, setMonitor] = useState<DatosMonitor>(initialMonitor);
  const [monitorPulseKey, setMonitorPulseKey] = useState(0);
  const [tarjetasResultados, setTarjetasResultados] = useState<TarjetaResultadoEvento[]>([]);

  // Active event state
  const [activeEventIdx, setActiveEventIdx] = useState<number | null>(null);
  const [shuffledOptions, setShuffledOptions] = useState<OpcionBarajada[]>([]);
  const [eventSecondsLeft, setEventSecondsLeft] = useState(EVENT_TIMEOUT_SECONDS);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Optional voice answer state
  const [isRecording, setIsRecording] = useState(false);
  const [isMatchingVoice, setIsMatchingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [pendingVoiceConfirm, setPendingVoiceConfirm] = useState<{
    optionPosition: number; // 0..3 in shuffledOptions
    transcript: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const respuestasRef = useRef<RespuestaEvento[]>([]);
  const triggeredMinutesRef = useRef<Set<number>>(new Set());
  const finishedRef = useRef(false);

  const activeEvent = activeEventIdx !== null ? escenario.eventos[activeEventIdx] : null;

  const stopVoiceRecorder = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }, []);

  const recordAnswerAndResume = useCallback(
    (selectedOriginalIndex: number | null, timedOut: boolean) => {
      if (activeEventIdx === null) return;
      const ev = escenario.eventos[activeEventIdx];
      stopAllAudio();
      stopVoiceRecorder();
      setPendingVoiceConfirm(null);
      setVoiceError(null);

      respuestasRef.current = [
        ...respuestasRef.current.filter((r) => r.minuto !== ev.minuto),
        {
          minuto: ev.minuto,
          selectedOriginalIndex,
          timedOut,
          tiempoRespuestaSeg: EVENT_TIMEOUT_SECONDS - eventSecondsLeft,
        },
      ];

      // Subtle physiological evolution after intervention
      setMonitor((prev) => ({
        ...prev,
        fc: Math.max(88, prev.fc - 2),
        sato2: Math.min(99, prev.sato2 + (prev.sato2 < 98 ? 1 : 0)),
      }));
      setMonitorPulseKey((k) => k + 1);
      setActiveEventIdx(null);
    },
    [activeEventIdx, escenario.eventos, eventSecondsLeft, stopVoiceRecorder],
  );

  // Trigger event when accelerated clock reaches an event minute
  useEffect(() => {
    if (activeEventIdx !== null || finishedRef.current) return;

    const matchingIdx = escenario.eventos.findIndex(
      (ev) => ev.minuto === minutoActual && !triggeredMinutesRef.current.has(ev.minuto),
    );

    if (matchingIdx !== -1) {
      const ev = escenario.eventos[matchingIdx];
      triggeredMinutesRef.current.add(ev.minuto);

      const { monitor: updatedMonitor, tarjeta } = extraerActualizacionEvento(ev, monitor);
      setMonitor(updatedMonitor);
      setMonitorPulseKey((k) => k + 1);
      if (tarjeta) {
        setTarjetasResultados((prev) => [tarjeta, ...prev.slice(0, 3)]);
      }

      setShuffledOptions(barajarOpcionesEvento(ev.opciones));
      setEventSecondsLeft(EVENT_TIMEOUT_SECONDS);
      setPendingVoiceConfirm(null);
      setVoiceError(null);
      setActiveEventIdx(matchingIdx);

      void playTeamVoice({
        cacheKey: `evento:${escenario.id}:${ev.minuto}`,
        text: ev.texto,
        role: ev.quien,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
      return;
    }

    if (minutoActual >= TOTAL_MINUTES) {
      finishedRef.current = true;
      stopAllAudio();
      const t = window.setTimeout(() => {
        onComplete(respuestasRef.current);
      }, 450);
      return () => window.clearTimeout(t);
    }

    const tick = window.setTimeout(() => {
      setMinutoActual((m) => Math.min(TOTAL_MINUTES, m + 1));
    }, MS_PER_SIM_MINUTE);

    return () => window.clearTimeout(tick);
  }, [activeEventIdx, escenario.eventos, escenario.id, minutoActual, monitor, onComplete]);

  // 40-second countdown during active event
  useEffect(() => {
    if (activeEventIdx === null) return;

    const timer = window.setInterval(() => {
      setEventSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          window.setTimeout(() => recordAnswerAndResume(null, true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeEventIdx, recordAnswerAndResume]);

  // Cleanup audio & mic on unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
      stopVoiceRecorder();
    };
  }, [stopVoiceRecorder]);

  const handleReplayEventVoice = () => {
    if (!activeEvent) return;
    void playTeamVoice({
      cacheKey: `evento:${escenario.id}:${activeEvent.minuto}`,
      text: activeEvent.texto,
      role: activeEvent.quien,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  // Optional voice answer flow
  const handleToggleVoiceAnswer = async () => {
    setVoiceError(null);
    if (isRecording) {
      stopVoiceRecorder();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('El micrófono no está disponible en este navegador. Responde con los botones.');
      return;
    }

    try {
      stopAllAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          setVoiceError('No se captó audio suficiente. Inténtalo de nuevo o usa los botones.');
          return;
        }

        setIsMatchingVoice(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const b64 = result.includes(',') ? result.split(',')[1] : result;
              resolve(b64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const resp = await fetch('/api/voice-match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              options: shuffledOptions.map((o) => o.texto),
            }),
          });

          if (!resp.ok) {
            throw new Error('voice-match failed');
          }

          const data = (await resp.json()) as { matchedOptionNumber: number; transcript: string };
          if (data.matchedOptionNumber >= 1 && data.matchedOptionNumber <= shuffledOptions.length) {
            setPendingVoiceConfirm({
              optionPosition: data.matchedOptionNumber - 1,
              transcript: data.transcript,
            });
          } else {
            setVoiceError(
              data.transcript
                ? `Escuchado: «${data.transcript}», pero no coincide claramente con una opción. Elige con los botones.`
                : 'No se pudo identificar la opción por voz. Responde con los botones.',
            );
          }
        } catch {
          setVoiceError('No se pudo procesar la respuesta por voz. Responde con los botones.');
        } finally {
          setIsMatchingVoice(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setVoiceError('Permiso de micrófono denegado o no disponible. Responde con los botones.');
    }
  };

  const completedEventsCount = respuestasRef.current.length;
  const isEventLowTime = eventSecondsLeft <= 10;

  return (
    <div className="max-w-5xl mx-auto w-full space-y-5">
      {/* TOP CRITICAL-CARE MONITOR STRIP */}
      <section
        aria-label="Monitor de constantes vitales"
        className="monitor-bezel text-white rounded-2xl border border-[#24424A] p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#2EA1B1]" aria-hidden="true" />
            <span className="text-sm font-bold tracking-wide">
              BOX DE CRÍTICOS · ESCENARIO {escenarioNumero}
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-tabular">
            <span className="text-[#94B6BE]">
              Decisiones: {completedEventsCount}/{escenario.eventos.length}
            </span>
            <span className="px-3 py-1 rounded-lg bg-white/10 font-bold text-white">
              Minuto {minutoActual} / {TOTAL_MINUTES}
            </span>
          </div>
        </div>

        {/* Vital Signs Big Numbers */}
        <div key={monitorPulseKey} className="grid grid-cols-2 sm:grid-cols-4 gap-4 animate-monitor-flash">
          <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#94B6BE]">
              <span>PAS</span>
              <span>mmHg</span>
            </div>
            <div
              className={`text-3xl sm:text-4xl font-extrabold font-mono-tabular mt-1 ${
                monitor.pas < 90 ? 'text-[#F87171]' : 'text-[#5EEAD4]'
              }`}
            >
              {monitor.pas}
            </div>
            {monitor.pas < 90 && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#FCA5A5]">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                <span>Hipotensión</span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#94B6BE]">
              <span>FC</span>
              <span>lpm</span>
            </div>
            <div
              className={`text-3xl sm:text-4xl font-extrabold font-mono-tabular mt-1 ${
                monitor.fc > 105 ? 'text-[#FBBF24]' : 'text-[#4ADE80]'
              }`}
            >
              {monitor.fc}
            </div>
            {monitor.fc > 105 && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#FDE68A]">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                <span>Taquicardia</span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#94B6BE]">
              <span>PAM</span>
              <span>mmHg</span>
            </div>
            <div
              className={`text-3xl sm:text-4xl font-extrabold font-mono-tabular mt-1 ${
                monitor.pam < 65 ? 'text-[#F87171]' : 'text-[#7DD3FC]'
              }`}
            >
              {monitor.pam}
            </div>
            <div className="mt-1 text-[11px] text-[#94B6BE] font-mono-tabular">
              GCS {monitor.glasgow}
            </div>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#94B6BE]">
              <span>SatO₂</span>
              <span>%</span>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold font-mono-tabular mt-1 text-[#38BDF8]">
              {monitor.sato2}
            </div>
            <div className="mt-1 text-[11px] text-[#94B6BE]">Pulsioximetría</div>
          </div>
        </div>

        {/* Accelerated timeline bar (Minuto 0–40) */}
        <div className="space-y-1.5 pt-1">
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden relative">
            <div
              className="h-full bg-[#2EA1B1] transition-all duration-300"
              style={{ width: `${(minutoActual / TOTAL_MINUTES) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono-tabular text-[#94B6BE]">
            <span>Min 0 · Llegada</span>
            <span>Min 10</span>
            <span>Min 20</span>
            <span>Min 30</span>
            <span>Min 40 · Estabilización</span>
          </div>
        </div>
      </section>

      {/* Diagnostic / Lab Result Cards from Events */}
      {tarjetasResultados.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" aria-live="polite">
          {tarjetasResultados.map((card, i) => (
            <div
              key={`${card.etiqueta}-${i}`}
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
                card.alerta
                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#10292F]'
                  : 'bg-white border-[#D3E2E5] text-[#10292F]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {card.alerta ? (
                  <AlertTriangle className="w-4 h-4 text-[#C53030] shrink-0" aria-hidden="true" />
                ) : (
                  <FlaskConical className="w-4 h-4 text-[#2EA1B1] shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#4A6168] truncate">{card.etiqueta}</div>
                  <div
                    className={`text-sm font-extrabold font-mono-tabular ${
                      card.alerta ? 'text-[#C53030]' : 'text-[#10292F]'
                    }`}
                  >
                    {card.valor}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Event Question or Advancing Clock Card */}
      {activeEvent ? (
        <section
          aria-live="assertive"
          className="bg-white border-2 border-[#2EA1B1] rounded-2xl p-6 space-y-5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#D3E2E5]">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#2EA1B1]">
                Minuto {activeEvent.minuto} · Interconsulta del equipo
              </p>
              <h2 className="text-xl font-extrabold text-[#10292F]">{activeEvent.quien}</h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleReplayEventVoice}
                aria-label="Repetir audio de la pregunta"
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:bg-white hover:border-[#2EA1B1] text-xs font-semibold text-[#10292F] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
                <span>{isSpeaking ? 'Hablando…' : 'Repetir voz'}</span>
              </button>

              <div
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border font-mono-tabular text-sm font-extrabold inline-flex items-center gap-1.5 ${
                  isEventLowTime
                    ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#C53030]'
                    : 'bg-[#F4F8F9] border-[#D3E2E5] text-[#10292F]'
                }`}
              >
                {isEventLowTime ? (
                  <AlertTriangle className="w-4 h-4 text-[#C53030]" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
                )}
                <span>{eventSecondsLeft} s</span>
              </div>
            </div>
          </div>

          {/* Question text */}
          <p className="text-lg sm:text-xl font-bold text-[#10292F] leading-snug">
            «{activeEvent.texto}»
          </p>

          {/* 40s bar */}
          <div className="w-full h-1.5 rounded-full bg-[#E6EFF1] overflow-hidden">
            <div
              className={`h-full transition-all duration-1000 linear ${
                isEventLowTime ? 'bg-[#C53030]' : 'bg-[#2EA1B1]'
              }`}
              style={{ width: `${(eventSecondsLeft / EVENT_TIMEOUT_SECONDS) * 100}%` }}
            />
          </div>

          {/* Pending voice confirmation banner */}
          {pendingVoiceConfirm && (
            <div className="rounded-xl border border-[#2EA1B1] bg-[#F0F9FA] p-4 space-y-3">
              <div className="text-xs text-[#4A6168]">
                Transcripción: <strong className="text-[#10292F]">«{pendingVoiceConfirm.transcript}»</strong>
              </div>
              <div className="text-sm font-bold text-[#10292F]">
                Opción detectada: {shuffledOptions[pendingVoiceConfirm.optionPosition]?.texto}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const chosen = shuffledOptions[pendingVoiceConfirm.optionPosition];
                    if (chosen) recordAnswerAndResume(chosen.originalIndex, false);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2EA1B1] hover:bg-[#238391] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Confirmar esta opción</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingVoiceConfirm(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D3E2E5] bg-white text-[#10292F] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Elegir con los botones</span>
                </button>
              </div>
            </div>
          )}

          {/* 4 Randomized Answer Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {shuffledOptions.map((opt, idx) => (
              <button
                key={`${activeEvent.minuto}-${opt.originalIndex}`}
                type="button"
                onClick={() => recordAnswerAndResume(opt.originalIndex, false)}
                className="min-h-[60px] px-4 py-3.5 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:bg-white hover:border-[#2EA1B1] active:bg-[#E8F6F8] text-left text-sm font-semibold text-[#10292F] transition-colors cursor-pointer flex items-start gap-3"
              >
                <span className="w-6 h-6 rounded-md bg-white border border-[#D3E2E5] text-xs font-extrabold font-mono-tabular text-[#2EA1B1] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-snug">{opt.texto}</span>
              </button>
            ))}
          </div>

          {/* Optional Voice Response Control */}
          <div className="pt-2 border-t border-[#D3E2E5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleToggleVoiceAnswer()}
              disabled={isMatchingVoice}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                isRecording
                  ? 'bg-[#FEF2F2] border-[#C53030] text-[#C53030]'
                  : 'bg-white border-[#D3E2E5] text-[#4A6168] hover:border-[#2EA1B1] hover:text-[#10292F]'
              }`}
            >
              {isRecording ? (
                <>
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                  <span>Detener y enviar voz</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
                  <span>{isMatchingVoice ? 'Procesando voz…' : 'Responder por voz (opcional)'}</span>
                </>
              )}
            </button>

            <span className="text-xs text-[#4A6168]">
              {voiceError ?? 'Sin corrección inmediata: la revisión completa aparece al minuto 40.'}
            </span>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#D3E2E5] rounded-2xl p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#10292F]">
            {minutoActual >= TOTAL_MINUTES
              ? 'Resucitación inicial completada. Preparando debriefing…'
              : 'Atención en curso en el box de críticos…'}
          </p>
          <p className="text-sm text-[#4A6168]">
            {minutoActual >= TOTAL_MINUTES
              ? 'Calculando nota y tabla comparativa con el protocolo.'
              : 'El equipo está evaluando al paciente. El reloj se detendrá cuando consulten a Farmacia.'}
          </p>
        </section>
      )}
    </div>
  );
}
