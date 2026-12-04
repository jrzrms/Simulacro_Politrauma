import { ArrowRight, Headphones, Shuffle, Clock, Radio, BriefcaseMedical, Activity } from 'lucide-react';
import { BANCO_DATOS } from '../data/bancoDatos';
import type { RegistroPartida } from '../utils/storage';

interface StartScreenProps {
  selectedScenarioId: string | 'random';
  onSelectScenario: (id: string | 'random') => void;
  onStart: () => void;
  historial: RegistroPartida[];
}

export function StartScreen({
  selectedScenarioId,
  onSelectScenario,
  onStart,
  historial,
}: StartScreenProps) {
  return (
    <div className="max-w-5xl mx-auto w-full space-y-8">
      {/* Hero section */}
      <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6 sm:p-10">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#2EA1B1]">
              Box Cero · Servicio de Farmacia · Hospital de la Santa Creu i Sant Pau · Actividad 2.9
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#10292F] tracking-tight text-balance">
              Prealerta
            </h1>
            <p className="text-base sm:text-lg text-[#4A6168] leading-relaxed">
              Código politrauma: escucha, prepara la bandeja y responde al equipo
            </p>

            {/* Volume notice */}
            <div className="inline-flex items-center gap-3 px-4 py-3 rounded-xl bg-[#F4F8F9] border border-[#D3E2E5] text-sm font-medium text-[#10292F]">
              <Headphones className="w-5 h-5 text-[#2EA1B1] shrink-0" aria-hidden="true" />
              <span>Usa auriculares o sube el volumen</span>
            </div>
          </div>

          {/* Compact 3-phase flow overview */}
          <div className="w-full lg:w-80 shrink-0 rounded-xl bg-[#F4F8F9] border border-[#D3E2E5] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#10292F]">Secuencia en el box de críticos</h2>
            <ol className="space-y-3 text-sm text-[#4A6168]">
              <li className="flex items-start gap-3">
                <Radio className="w-4 h-4 text-[#2EA1B1] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-[#10292F] font-semibold">1. Prealerta SEM</strong> · Escucha la emisora y recoge los datos clave.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <BriefcaseMedical className="w-4 h-4 text-[#2EA1B1] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-[#10292F] font-semibold">2. Bandeja (3 min)</strong> · Selecciona viales exactos y banco de sangre.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Activity className="w-4 h-4 text-[#2EA1B1] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-[#10292F] font-semibold">3. Llegada (0–40 min)</strong> · Decide con el equipo en tiempo acelerado.
                </span>
              </li>
            </ol>
          </div>
        </div>

        {/* Scenario selector: numbers only, never titles */}
        <div className="mt-8 pt-8 border-t border-[#D3E2E5] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
            <h2 className="text-base font-bold text-[#10292F]">Elige un escenario</h2>
            <p className="text-xs text-[#4A6168]">
              Los casos no muestran título para reproducir una prealerta real sin pistas previas.
            </p>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
            role="radiogroup"
            aria-label="Selección de escenario clínico"
          >
            {BANCO_DATOS.escenarios.map((esc, idx) => {
              const isSelected = selectedScenarioId === esc.id;
              return (
                <button
                  key={esc.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectScenario(esc.id)}
                  className={`min-h-[56px] px-4 py-3 rounded-xl border text-center font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-[#2EA1B1] text-white border-[#2EA1B1] shadow-sm'
                      : 'bg-[#F4F8F9] text-[#10292F] border-[#D3E2E5] hover:border-[#2EA1B1] hover:bg-white'
                  }`}
                >
                  <span className="text-xs opacity-80 font-medium">Escenario</span>
                  <span className="text-lg font-extrabold font-mono-tabular leading-tight">{idx + 1}</span>
                </button>
              );
            })}

            <button
              type="button"
              role="radio"
              aria-checked={selectedScenarioId === 'random'}
              onClick={() => onSelectScenario('random')}
              className={`min-h-[56px] px-4 py-3 rounded-xl border text-center font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                selectedScenarioId === 'random'
                  ? 'bg-[#10292F] text-white border-[#10292F] shadow-sm'
                  : 'bg-[#F4F8F9] text-[#10292F] border-[#D3E2E5] hover:border-[#10292F] hover:bg-white'
              }`}
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
              <span className="text-sm font-bold whitespace-nowrap">Al azar</span>
            </button>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#4A6168]">
              Evaluación determinista según protocolo: 15 % escucha · 45 % bandeja · 40 % decisiones clínicas.
            </p>
            <button
              type="button"
              onClick={onStart}
              className="min-h-[48px] px-7 py-3 rounded-xl bg-[#2EA1B1] hover:bg-[#238391] text-white font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>Iniciar prealerta</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Local session history (no personal data) */}
      {historial.length > 0 && (
        <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#10292F]">Prácticas recientes en este dispositivo</h2>
            </div>
            <span className="text-xs text-[#4A6168] font-mono-tabular">
              {historial.length} {historial.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#D3E2E5] text-xs text-[#4A6168]">
                  <th className="py-2 pr-4 font-semibold">Fecha</th>
                  <th className="py-2 pr-4 font-semibold">Escenario</th>
                  <th className="py-2 pr-4 font-semibold text-right">Escucha</th>
                  <th className="py-2 pr-4 font-semibold text-right">Bandeja</th>
                  <th className="py-2 pr-4 font-semibold text-right">Equipo</th>
                  <th className="py-2 font-semibold text-right">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D3E2E5]/60">
                {historial.slice(0, 6).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 text-[#4A6168] font-mono-tabular whitespace-nowrap">
                      {new Date(item.fechaIso).toLocaleDateString('es-ES', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-[#10292F] whitespace-nowrap">
                      Escenario {item.escenarioNumero}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-[#4A6168]">
                      {item.notaFase1.toFixed(1)}/15
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-[#4A6168]">
                      {item.notaFase2.toFixed(1)}/45
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-tabular text-[#4A6168]">
                      {item.notaFase3.toFixed(1)}/40
                    </td>
                    <td className="py-2.5 text-right font-mono-tabular font-bold text-[#10292F]">
                      {item.notaFinal}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
