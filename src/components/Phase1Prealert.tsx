import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, Play, RotateCcw, Volume2 } from 'lucide-react';
import { BANCO_DATOS, type Escenario } from '../data/bancoDatos';
import { generarOpcionesPeso, type RespuestasEscucha } from '../utils/scoring';
import { playRadioPrealert, stopAllAudio } from '../utils/radioAudio';
import { SemRadio } from './SemRadio';

interface Phase1PrealertProps {
  escenario: Escenario;
  escenarioNumero: number;
  onComplete: (respuestas: RespuestasEscucha, usoTranscripcion: boolean) => void;
}

export function Phase1Prealert({ escenario, escenarioNumero, onComplete }: Phase1PrealertProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playCount, setPlayCount] = useState(0); // max 2 plays (initial + 1 replay)
  const [hasFinishedOnce, setHasFinishedOnce] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [usedTranscript, setUsedTranscript] = useState(false);
  const [respuestas, setRespuestas] = useState<RespuestasEscucha>({});

  const autoStartedRef = useRef(false);

  const opcionesPeso = useMemo(
    () => generarOpcionesPeso(escenario.paciente.peso_kg),
    [escenario.id, escenario.paciente.peso_kg],
  );

  const replaysRemaining = Math.max(0, 2 - playCount);
  const canPlay = !isPlaying && !isLoading && playCount < 2;

  const startPlayback = useCallback(() => {
    if (isPlaying || isLoading || playCount >= 2) return;
    setPlayCount((c) => c + 1);

    void playRadioPrealert({
      cacheKey: `prealerta:${escenario.id}`,
      text: escenario.prealerta,
      scenarioId: escenario.id,
      onLoading: (loading) => setIsLoading(loading),
      onStart: () => setIsPlaying(true),
      onAnalyser: (node) => setAnalyser(node),
      onEnd: () => {
        setIsPlaying(false);
        setIsLoading(false);
        setHasFinishedOnce(true);
      },
    });
  }, [escenario.id, escenario.prealerta, isLoading, isPlaying, playCount]);

  // Auto-play on entering Phase 1 (triggered after user clicked "Iniciar prealerta")
  useEffect(() => {
    if (!autoStartedRef.current) {
      autoStartedRef.current = true;
      startPlayback();
    }
    return () => {
      stopAllAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escenario.id]);

  const handleToggleTranscript = () => {
    setShowTranscript((prev) => !prev);
    setUsedTranscript(true);
  };

  const handleSelectRespuesta = (id: 'peso' | 'anticoag' | 'tce' | 'si' | 'txa', value: string | number) => {
    setRespuestas((prev) => ({ ...prev, [id]: value }));
  };

  const allAnswered =
    typeof respuestas.peso === 'number' &&
    Boolean(respuestas.anticoag) &&
    Boolean(respuestas.tce) &&
    Boolean(respuestas.si) &&
    Boolean(respuestas.txa);

  const questionsUnlocked = hasFinishedOnce || usedTranscript;

  const handleContinue = () => {
    if (!allAnswered) return;
    stopAllAudio();
    onComplete(respuestas, usedTranscript);
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Phase heading strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#D3E2E5]">
        <div>
          <p className="text-xs font-semibold text-[#2EA1B1]">
            Fase 1 de 3 · Escenario {escenarioNumero}
          </p>
          <h1 className="text-2xl font-extrabold text-[#10292F]">Prealerta del SEM por radio</h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-[#4A6168]">
          <Volume2 className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
          <span>Escucha con atención · Puedes repetir la transmisión 1 vez</span>
        </div>
      </div>

      {/* Main split: Radio on left, Listening questions on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Radio & Audio Controls */}
        <section className="lg:col-span-5 bg-white border border-[#D3E2E5] rounded-2xl p-6 flex flex-col items-center gap-5">
          <SemRadio
            isPlaying={isPlaying}
            isLoading={isLoading}
            analyser={analyser}
            replaysRemaining={replaysRemaining}
          />

          <div className="w-full max-w-[440px] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={startPlayback}
              disabled={!canPlay}
              className={`min-h-[46px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                canPlay
                  ? 'bg-[#2EA1B1] hover:bg-[#238391] text-white cursor-pointer'
                  : 'bg-[#E6EFF1] text-[#6B828A] cursor-not-allowed'
              }`}
            >
              {playCount === 0 ? (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Escuchar prealerta</span>
                </>
              ) : isPlaying || isLoading ? (
                <>
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isLoading ? 'Conectando…' : 'Recibiendo…'}</span>
                </>
              ) : replaysRemaining > 0 ? (
                <>
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Repetir radio (1)</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Repetición agotada</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleTranscript}
              aria-expanded={showTranscript}
              className="min-h-[46px] px-3 py-2.5 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:bg-white hover:border-[#2EA1B1] text-[#10292F] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-[#2EA1B1] shrink-0" aria-hidden="true" />
              <span>{showTranscript ? 'Ocultar transcripción' : 'Ver transcripción'}</span>
            </button>
          </div>

          {!questionsUnlocked && (isPlaying || isLoading) && (
            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                setIsPlaying(false);
                setIsLoading(false);
                setHasFinishedOnce(true);
              }}
              className="text-xs font-semibold text-[#4A6168] hover:text-[#10292F] underline underline-offset-4 cursor-pointer py-1"
            >
              Saltar audio y responder ahora
            </button>
          )}

          {showTranscript && (
            <div
              className="w-full max-w-[440px] rounded-xl bg-[#F4F8F9] border border-[#D3E2E5] p-4 space-y-2"
              aria-live="polite"
            >
              <div className="flex flex-col gap-0.5 text-xs text-[#4A6168] pb-1.5 border-b border-[#D3E2E5]">
                <span className="font-bold text-[#10292F]">Transcripción accesible</span>
                <span>Anotada en el resumen · sin penalización</span>
              </div>
              <p className="text-sm text-[#10292F] leading-relaxed">{escenario.prealerta}</p>
            </div>
          )}
        </section>

        {/* Right: 5 Listening Questions */}
        <section className="lg:col-span-7 bg-white border border-[#D3E2E5] rounded-2xl p-6 space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#10292F]">Registro de prealerta</h2>
              <p className="text-xs text-[#4A6168] mt-0.5">
                {questionsUnlocked
                  ? 'Completa los 5 datos clave antes de pasar al armario de medicación. La corrección se muestra al final.'
                  : 'Las preguntas se activan al finalizar la transmisión de radio.'}
              </p>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-[#2EA1B1] shrink-0">
              {Object.keys(respuestas).length}/5
            </span>
          </div>

          {!questionsUnlocked ? (
            <div className="rounded-xl bg-[#F4F8F9] border border-dashed border-[#D3E2E5] p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#10292F]">Escuchando transmisión del SEM…</p>
              <p className="text-xs text-[#4A6168]">
                Toma nota mental del peso, antitrombótico, sospecha de TCE grave, constantes (FC/PAS) y ácido tranexámico.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {BANCO_DATOS.preguntas_escucha.map((preg, index) => (
                <fieldset key={preg.id} className="space-y-2.5">
                  <legend className="text-sm font-bold text-[#10292F]">
                    {index + 1}. {preg.texto}
                  </legend>

                  {preg.tipo === 'peso' ? (
                    <div className="grid grid-cols-3 gap-2.5">
                      {opcionesPeso.map((kg) => {
                        const active = respuestas.peso === kg;
                        return (
                          <button
                            key={kg}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handleSelectRespuesta('peso', kg)}
                            className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-sm font-bold font-mono-tabular transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#2EA1B1] text-white border-[#2EA1B1]'
                                : 'bg-[#F4F8F9] text-[#10292F] border-[#D3E2E5] hover:border-[#2EA1B1] hover:bg-white'
                            }`}
                          >
                            {kg} kg
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className={`grid gap-2.5 ${
                        (preg.opciones?.length ?? 0) > 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'
                      }`}
                    >
                      {preg.opciones?.map((opt) => {
                        const active = respuestas[preg.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handleSelectRespuesta(preg.id, opt)}
                            className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#2EA1B1] text-white border-[#2EA1B1]'
                                : 'bg-[#F4F8F9] text-[#10292F] border-[#D3E2E5] hover:border-[#2EA1B1] hover:bg-white'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </fieldset>
              ))}

              <div className="pt-4 border-t border-[#D3E2E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#4A6168]">
                  {allAnswered
                    ? 'Datos registrados. El paciente llegará en 3 minutos.'
                    : 'Responde las 5 preguntas para preparar la bandeja.'}
                </p>
                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={!allAnswered}
                  className={`min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    allAnswered
                      ? 'bg-[#10292F] hover:bg-[#1B3E47] text-white cursor-pointer'
                      : 'bg-[#E6EFF1] text-[#6B828A] cursor-not-allowed'
                  }`}
                >
                  <span>Preparar la bandeja</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
