import { useCallback, useEffect, useMemo, useState } from 'react';
import { Home } from 'lucide-react';
import { BANCO_DATOS, type Escenario } from './data/bancoDatos';
import {
  evaluarPartida,
  type EstadoBandeja,
  type EvaluacionCompleta,
  type RespuestaEvento,
  type RespuestasEscucha,
} from './utils/scoring';
import { stopAllAudio } from './utils/radioAudio';
import { cargarHistorial, guardarPartidaEnHistorial, type RegistroPartida } from './utils/storage';
import { StartScreen } from './components/StartScreen';
import { Phase1Prealert } from './components/Phase1Prealert';
import { Phase2Tray } from './components/Phase2Tray';
import { Phase3Arrival } from './components/Phase3Arrival';
import { DebriefingScreen } from './components/DebriefingScreen';

type Phase = 'start' | 'phase1' | 'phase2' | 'phase3' | 'debriefing';

function resolveInitialAutostart(): { phase: Phase; scenarioId: string } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') {
    const requested = params.get('scenario');
    const found = BANCO_DATOS.escenarios.find((e) => e.id === requested);
    return {
      phase: 'phase1',
      scenarioId: found ? found.id : BANCO_DATOS.escenarios[0].id,
    };
  }
  return null;
}

export default function App() {
  const initialAuto = useMemo(() => resolveInitialAutostart(), []);

  const [phase, setPhase] = useState<Phase>(initialAuto ? initialAuto.phase : 'start');
  const [selectedChoice, setSelectedChoice] = useState<string | 'random'>(
    initialAuto ? initialAuto.scenarioId : 'S1',
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    initialAuto ? initialAuto.scenarioId : BANCO_DATOS.escenarios[0].id,
  );
  const [sessionKey, setSessionKey] = useState(1);

  const [respuestasEscucha, setRespuestasEscucha] = useState<RespuestasEscucha>({});
  const [usoTranscripcion, setUsoTranscripcion] = useState(false);
  const [estadoBandeja, setEstadoBandeja] = useState<EstadoBandeja | null>(null);
  const [evaluacion, setEvaluacion] = useState<EvaluacionCompleta | null>(null);
  const [historial, setHistorial] = useState<RegistroPartida[]>(() => cargarHistorial());

  const activeScenario: Escenario = useMemo(
    () => BANCO_DATOS.escenarios.find((e) => e.id === activeScenarioId) ?? BANCO_DATOS.escenarios[0],
    [activeScenarioId],
  );

  const activeScenarioNumero = useMemo(
    () => BANCO_DATOS.escenarios.findIndex((e) => e.id === activeScenario.id) + 1,
    [activeScenario.id],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [phase]);

  const startScenario = useCallback((scenarioId: string) => {
    stopAllAudio();
    setActiveScenarioId(scenarioId);
    setRespuestasEscucha({});
    setUsoTranscripcion(false);
    setEstadoBandeja(null);
    setEvaluacion(null);
    setSessionKey((k) => k + 1);
    setPhase('phase1');
  }, []);

  const handleStartFromMenu = () => {
    if (selectedChoice === 'random') {
      const idx = Math.floor(Math.random() * BANCO_DATOS.escenarios.length);
      startScenario(BANCO_DATOS.escenarios[idx].id);
    } else {
      startScenario(selectedChoice);
    }
  };

  const handlePhase1Complete = useCallback((respuestas: RespuestasEscucha, usedTranscript: boolean) => {
    setRespuestasEscucha(respuestas);
    setUsoTranscripcion(usedTranscript);
    setPhase('phase2');
  }, []);

  const handlePhase2Complete = useCallback((bandeja: EstadoBandeja) => {
    setEstadoBandeja(bandeja);
    setPhase('phase3');
  }, []);

  const handlePhase3Complete = useCallback(
    (respuestasEventos: RespuestaEvento[]) => {
      const bandejaFinal: EstadoBandeja = estadoBandeja ?? {
        unidades: {},
        ptm: false,
        plaquetas: false,
        aTiempo: false,
        segundosRestantes: 0,
      };
      const result = evaluarPartida(
        activeScenario,
        respuestasEscucha,
        bandejaFinal,
        respuestasEventos,
        usoTranscripcion,
      );
      setEvaluacion(result);
      const updatedHistory = guardarPartidaEnHistorial(result);
      setHistorial(updatedHistory);
      setPhase('debriefing');
    },
    [activeScenario, estadoBandeja, respuestasEscucha, usoTranscripcion],
  );

  const handleGoHome = () => {
    stopAllAudio();
    setPhase('start');
  };

  const handleOtherScenario = () => {
    const others = BANCO_DATOS.escenarios.filter((e) => e.id !== activeScenario.id);
    const next = others[Math.floor(Math.random() * others.length)] ?? BANCO_DATOS.escenarios[0];
    setSelectedChoice(next.id);
    startScenario(next.id);
  };

  const phaseSteps: { key: Phase; label: string }[] = [
    { key: 'phase1', label: '1. Prealerta' },
    { key: 'phase2', label: '2. Bandeja' },
    { key: 'phase3', label: '3. Llegada' },
    { key: 'debriefing', label: '4. Debriefing' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F9] text-[#10292F]">
      {/* Clean 3-zone clinical top bar */}
      <header className="bg-white border-b border-[#D3E2E5] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={handleGoHome}
            className="text-base sm:text-lg font-extrabold tracking-tight text-[#10292F] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#2EA1B1] transition-colors"
          >
            Box Cero · Prealerta
          </button>

          {/* Phase progress indicator (hidden on start screen) */}
          {phase !== 'start' ? (
            <nav aria-label="Progreso de la simulación" className="hidden md:flex items-center gap-6 text-xs font-semibold">
              {phaseSteps.map((step) => {
                const isCurrent = step.key === phase;
                return (
                  <span
                    key={step.key}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`whitespace-nowrap shrink-0 pb-0.5 ${
                      isCurrent
                        ? 'text-[#2EA1B1] border-b-2 border-[#2EA1B1] font-bold'
                        : 'text-[#4A6168]'
                    }`}
                  >
                    {step.label}
                  </span>
                );
              })}
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-4 text-xs font-medium text-[#4A6168]">
              <span className="whitespace-nowrap">Servicio de Farmacia · Sant Pau</span>
            </div>
          )}

          <div className="flex items-center shrink-0">
            {phase !== 'start' ? (
              <button
                type="button"
                onClick={handleGoHome}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D3E2E5] bg-[#F4F8F9] hover:bg-white hover:border-[#2EA1B1] text-xs font-bold text-[#10292F] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
                <span>Inicio</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartFromMenu}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2EA1B1] hover:bg-[#238391] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Comenzar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full px-4 sm:px-6 py-6 sm:py-8">
        {phase === 'start' && (
          <StartScreen
            selectedScenarioId={selectedChoice}
            onSelectScenario={setSelectedChoice}
            onStart={handleStartFromMenu}
            historial={historial}
          />
        )}

        {phase === 'phase1' && (
          <Phase1Prealert
            key={`p1-${sessionKey}`}
            escenario={activeScenario}
            escenarioNumero={activeScenarioNumero}
            onComplete={handlePhase1Complete}
          />
        )}

        {phase === 'phase2' && (
          <Phase2Tray
            key={`p2-${sessionKey}`}
            escenarioNumero={activeScenarioNumero}
            onComplete={handlePhase2Complete}
          />
        )}

        {phase === 'phase3' && (
          <Phase3Arrival
            key={`p3-${sessionKey}`}
            escenario={activeScenario}
            escenarioNumero={activeScenarioNumero}
            onComplete={handlePhase3Complete}
          />
        )}

        {phase === 'debriefing' && evaluacion && (
          <DebriefingScreen
            key={`db-${sessionKey}`}
            escenario={activeScenario}
            evaluacion={evaluacion}
            onRepeat={() => startScenario(activeScenario.id)}
            onOtherScenario={handleOtherScenario}
          />
        )}
      </main>

      {/* Required Footer */}
      <footer className="border-t border-[#D3E2E5] bg-white px-4 sm:px-6 py-4 text-center text-xs text-[#4A6168]">
        Casos ficticios con fines docentes. Protocolo de resucitación del politraumatizado grave, Hospital de Sant Pau (2025)
      </footer>
    </div>
  );
}
