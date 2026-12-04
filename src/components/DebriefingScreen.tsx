import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  MinusCircle,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import type { Escenario } from '../data/bancoDatos';
import {
  etiquetaResultado,
  generarResumenTxt,
  type EvaluacionCompleta,
  type ResultadoGrupo,
} from '../utils/scoring';

interface DebriefingScreenProps {
  escenario: Escenario;
  evaluacion: EvaluacionCompleta;
  onRepeat: () => void;
  onOtherScenario: () => void;
}

interface TimelineNode {
  id: string;
  etiqueta: string;
  subetiqueta: string;
  acierto: boolean;
  tituloDetalle: string;
  pregunta: string;
  tuRespuesta: string;
  correcta: string;
  explicacion: string;
}

function renderResultadoBadge(resultado: ResultadoGrupo) {
  const texto = etiquetaResultado(resultado);
  switch (resultado) {
    case 'correcto':
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-[#157F5C] whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{texto}</span>
        </span>
      );
    case 'cantidad_incorrecta':
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-[#B45309] whitespace-nowrap">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{texto}</span>
        </span>
      );
    case 'falta':
    case 'no_indicado':
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-[#C53030] whitespace-nowrap">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{texto}</span>
        </span>
      );
    case 'neutro':
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#4A6168] whitespace-nowrap">
          <MinusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{texto}</span>
        </span>
      );
  }
}

export function DebriefingScreen({
  escenario,
  evaluacion,
  onRepeat,
  onOtherScenario,
}: DebriefingScreenProps) {
  const timelineNodes: TimelineNode[] = useMemo(() => {
    const nodes: TimelineNode[] = [
      {
        id: 'prealerta',
        etiqueta: 'Prealerta',
        subetiqueta: 'Radio SEM',
        acierto: evaluacion.fase1.aciertos === evaluacion.fase1.maxAciertos,
        tituloDetalle: 'Fase 1 · Escucha de la prealerta',
        pregunta: 'Recogida de los 5 datos clave de la prealerta del SEM',
        tuRespuesta: `${evaluacion.fase1.aciertos} de ${evaluacion.fase1.maxAciertos} respuestas correctas${
          evaluacion.fase1.usoTranscripcion ? ' (usó transcripción accesible)' : ''
        }`,
        correcta: `${escenario.clave_escucha.peso} kg · ${escenario.clave_escucha.anticoag} · TCE: ${escenario.clave_escucha.tce} · IS: ${escenario.clave_escucha.si} · TXA previo: ${escenario.clave_escucha.txa}`,
        explicacion:
          'Una escucha estructurada permite calcular dosis por peso, elegir el agente reversor correcto y activar el banco de sangre antes de la llegada.',
      },
      {
        id: 'bandeja',
        etiqueta: 'Min 0',
        subetiqueta: 'Bandeja',
        acierto: evaluacion.fase2.puntosAcotados === evaluacion.fase2.maxPuntos,
        tituloDetalle: 'Fase 2 · Preparación de la bandeja y Banco de sangre',
        pregunta: 'Preparación de viales exactos, PTM y plaquetas antes de la llegada',
        tuRespuesta: `${evaluacion.fase2.puntosAcotados} de ${evaluacion.fase2.maxPuntos} puntos (${
          evaluacion.fase2.aTiempo ? 'entregada a tiempo' : 'tiempo agotado'
        })`,
        correcta: `${evaluacion.fase2.maxPuntos} de ${evaluacion.fase2.maxPuntos} puntos sin fármacos no indicados`,
        explicacion:
          'Revisa abajo la tabla «Tu bandeja frente a la del protocolo» para ver cada grupo farmacológico en detalle.',
      },
    ];

    for (const ev of evaluacion.fase3.items) {
      nodes.push({
        id: `ev-${ev.minuto}`,
        etiqueta: `Min ${ev.minuto}`,
        subetiqueta: ev.quien,
        acierto: ev.acierto,
        tituloDetalle: `Minuto ${ev.minuto} · ${ev.quien}`,
        pregunta: ev.pregunta,
        tuRespuesta: ev.respuestaUsuario,
        correcta: ev.respuestaCorrecta,
        explicacion: ev.explicacion,
      });
    }

    return nodes;
  }, [escenario.clave_escucha, evaluacion]);

  const defaultSelectedId = useMemo(() => {
    const firstFail = timelineNodes.find((n) => !n.acierto);
    return firstFail ? firstFail.id : timelineNodes[2]?.id ?? timelineNodes[0].id;
  }, [timelineNodes]);

  const [selectedNodeId, setSelectedNodeId] = useState<string>(defaultSelectedId);
  const selectedNode = timelineNodes.find((n) => n.id === selectedNodeId) ?? timelineNodes[0];

  const handleDownloadTxt = () => {
    const content = generarResumenTxt(evaluacion, escenario);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `prealerta-${escenario.id.toLowerCase()}-${dateStamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Header & Global Score */}
      <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#2EA1B1]">
              Debriefing · Escenario {evaluacion.escenarioNumero} ({escenario.id})
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#10292F] text-balance">
              {escenario.titulo}
            </h1>
            <p className="text-sm text-[#4A6168]">
              {escenario.paciente.sexo}, {escenario.paciente.edad} años · {escenario.paciente.peso_kg} kg ·{' '}
              {escenario.paciente.anticoagulante} · GCS {escenario.paciente.glasgow}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="px-6 py-4 rounded-2xl bg-[#F4F8F9] border border-[#D3E2E5] text-center min-w-[140px]">
              <div className="text-xs font-semibold text-[#4A6168]">Nota global</div>
              <div className="text-4xl font-extrabold font-mono-tabular text-[#10292F] mt-0.5">
                {evaluacion.notaFinal}
                <span className="text-lg font-semibold text-[#4A6168]">/100</span>
              </div>
            </div>

            <div className="space-y-1.5 text-sm font-mono-tabular">
              <div className="flex items-center justify-between gap-6">
                <span className="text-[#4A6168] font-sans">Fase 1 · Escucha (15 %)</span>
                <strong className="text-[#10292F]">{evaluacion.fase1.nota.toFixed(1)} / 15</strong>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span className="text-[#4A6168] font-sans">Fase 2 · Bandeja (45 %)</span>
                <strong className="text-[#10292F]">{evaluacion.fase2.nota.toFixed(1)} / 45</strong>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span className="text-[#4A6168] font-sans">Fase 3 · Equipo (40 %)</span>
                <strong className="text-[#10292F]">{evaluacion.fase3.nota.toFixed(1)} / 40</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 pt-6 border-t border-[#D3E2E5] flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOtherScenario}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2EA1B1] hover:bg-[#238391] text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" aria-hidden="true" />
            <span>Otro escenario</span>
          </button>

          <button
            type="button"
            onClick={onRepeat}
            className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:bg-white hover:border-[#2EA1B1] text-[#10292F] font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
            <span>Repetir</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#10292F] bg-[#10292F] hover:bg-[#1B3E47] text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap sm:ml-auto"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Descargar resumen</span>
          </button>
        </div>
      </section>

      {/* Interactive Horizontal Timeline (Prealerta -> Minuto 40) */}
      <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 className="text-lg font-bold text-[#10292F]">Línea de tiempo clínica (Prealerta → Minuto 40)</h2>
          <p className="text-xs text-[#4A6168]">
            Pulsa cualquier marca para revisar la pregunta, tu respuesta, la correcta y la explicación.
          </p>
        </div>

        {/* Horizontal track */}
        <div className="overflow-x-auto pb-2">
          <div className="relative flex items-start justify-between gap-3 min-w-[680px] px-2 pt-2">
            {/* Connecting horizontal rail */}
            <div
              className="absolute left-8 right-8 top-[30px] h-0.5 bg-[#D3E2E5]"
              aria-hidden="true"
            />

            {timelineNodes.map((node) => {
              const isSelected = node.id === selectedNode.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  aria-pressed={isSelected}
                  className={`relative z-10 flex flex-col items-center gap-1.5 min-w-[82px] min-h-[44px] px-2 py-1.5 rounded-xl transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F0F9FA] ring-2 ring-[#2EA1B1]' : 'hover:bg-[#F4F8F9]'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center border-2 bg-white ${
                      node.acierto
                        ? 'border-[#157F5C] text-[#157F5C]'
                        : 'border-[#C53030] text-[#C53030]'
                    }`}
                  >
                    {node.acierto ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-5 h-5" aria-hidden="true" />
                    )}
                  </span>
                  <span className="text-xs font-extrabold font-mono-tabular text-[#10292F] whitespace-nowrap">
                    {node.etiqueta}
                  </span>
                  <span className="text-[11px] font-medium text-[#4A6168] text-center leading-tight max-w-[90px] truncate">
                    {node.subetiqueta}
                  </span>
                  <span className="sr-only">{node.acierto ? 'Acierto' : 'Fallo'}</span>
                </button>
              );
            })}

            {/* End marker Min 40 */}
            <div className="relative z-10 flex flex-col items-center gap-1.5 min-w-[66px] px-2 py-1.5">
              <span className="w-9 h-9 rounded-full flex items-center justify-center border-2 border-[#D3E2E5] bg-[#F4F8F9] text-[#4A6168] font-mono-tabular text-xs font-bold">
                40&apos;
              </span>
              <span className="text-xs font-bold font-mono-tabular text-[#4A6168]">Min 40</span>
              <span className="text-[11px] text-[#4A6168]">Fin</span>
            </div>
          </div>
        </div>

        {/* Selected Decision Inspector */}
        <div
          className="rounded-xl bg-[#F4F8F9] border border-[#D3E2E5] p-5 space-y-3"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#10292F]">{selectedNode.tituloDetalle}</h3>
            {selectedNode.acierto ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#157F5C]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Acierto</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C53030]">
                <XCircle className="w-4 h-4" aria-hidden="true" />
                <span>Fallo</span>
              </span>
            )}
          </div>

          <p className="text-sm font-semibold text-[#10292F]">{selectedNode.pregunta}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-white border border-[#D3E2E5] p-3">
              <div className="text-xs font-semibold text-[#4A6168] mb-1">Tu respuesta</div>
              <div className={selectedNode.acierto ? 'text-[#157F5C] font-semibold' : 'text-[#C53030] font-semibold'}>
                {selectedNode.tuRespuesta}
              </div>
            </div>
            <div className="rounded-lg bg-white border border-[#D3E2E5] p-3">
              <div className="text-xs font-semibold text-[#4A6168] mb-1">Respuesta correcta</div>
              <div className="text-[#10292F] font-semibold">{selectedNode.correcta}</div>
            </div>
          </div>

          <p className="text-sm text-[#4A6168] leading-relaxed">
            <strong className="text-[#10292F]">Explicación del protocolo:</strong> {selectedNode.explicacion}
          </p>
        </div>
      </section>

      {/* Tray vs Protocol Comparison Table */}
      <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 className="text-lg font-bold text-[#10292F]">Tu bandeja frente a la del protocolo</h2>
          <span className="text-xs font-mono-tabular font-semibold text-[#4A6168]">
            {evaluacion.fase2.puntosAcotados} / {evaluacion.fase2.maxPuntos} puntos ({evaluacion.fase2.nota.toFixed(1)} / 45)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-[#D3E2E5] text-xs text-[#4A6168]">
                <th className="py-3 pr-4 font-bold">Grupo / Concepto</th>
                <th className="py-3 pr-4 font-bold">Lo que pusiste</th>
                <th className="py-3 pr-4 font-bold">Lo que pide el protocolo</th>
                <th className="py-3 font-bold">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D3E2E5]">
              {evaluacion.fase2.filas.map((fila) => (
                <tr key={fila.grupo} className="align-top">
                  <td className="py-3.5 pr-4 font-bold text-[#10292F] whitespace-nowrap">
                    {fila.nombre}
                  </td>
                  <td className="py-3.5 pr-4 font-mono-tabular font-semibold text-[#10292F] whitespace-nowrap">
                    {fila.puestoTexto}
                  </td>
                  <td className="py-3.5 pr-4 text-[#4A6168] leading-relaxed">
                    {fila.protocoloTexto}
                  </td>
                  <td className="py-3.5">
                    <div className="flex flex-col gap-0.5">
                      {renderResultadoBadge(fila.resultado)}
                      <span className="text-xs font-mono-tabular text-[#4A6168]">
                        {fila.puntos > 0 ? `+${fila.puntos}` : `${fila.puntos}`}{' '}
                        {Math.abs(fila.puntos) === 1 ? 'pt' : 'pts'}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}

              {/* PTM Row */}
              <tr className="align-top bg-[#F4F8F9]/60">
                <td className="py-3.5 pr-4 font-bold text-[#10292F]">Banco de sangre · PTM</td>
                <td className="py-3.5 pr-4 font-semibold text-[#10292F]">
                  {evaluacion.fase2.ptmMarcado ? 'Activado' : 'No activado'}
                </td>
                <td className="py-3.5 pr-4 text-[#4A6168]">
                  {evaluacion.fase2.ptmEsperado
                    ? 'Activar el protocolo de transfusión masiva (PTM) de forma precoz en politrauma grave inestable.'
                    : 'No está indicada la activación del PTM en este escenario.'}
                </td>
                <td className="py-3.5">
                  <div className="flex flex-col gap-0.5">
                    {renderResultadoBadge(evaluacion.fase2.ptmCorrecto ? 'correcto' : 'falta')}
                    <span className="text-xs font-mono-tabular text-[#4A6168]">
                      {evaluacion.fase2.ptmCorrecto ? '+1 pt' : '0 pts'}
                    </span>
                  </div>
                </td>
              </tr>

              {/* Plaquetas Row */}
              <tr className="align-top bg-[#F4F8F9]/60">
                <td className="py-3.5 pr-4 font-bold text-[#10292F]">Banco de sangre · Plaquetas</td>
                <td className="py-3.5 pr-4 font-semibold text-[#10292F]">
                  {evaluacion.fase2.plaquetasMarcado ? '1 pool solicitado' : 'No solicitado'}
                </td>
                <td className="py-3.5 pr-4 text-[#4A6168]">
                  {evaluacion.fase2.plaquetasEstado === 'requerido'
                    ? 'Requerido: paciente con doble antiagregación y TCE grave, pedir 1 pool de plaquetas.'
                    : 'Neutro en la bandeja inicial de este escenario (no suma ni resta).'}
                </td>
                <td className="py-3.5">
                  <div className="flex flex-col gap-0.5">
                    {evaluacion.fase2.plaquetasEstado === 'requerido'
                      ? renderResultadoBadge(evaluacion.fase2.plaquetasMarcado ? 'correcto' : 'falta')
                      : renderResultadoBadge('neutro')}
                    <span className="text-xs font-mono-tabular text-[#4A6168]">
                      {evaluacion.fase2.plaquetasEstado === 'requerido' && evaluacion.fase2.plaquetasMarcado
                        ? '+1 pt'
                        : '0 pts'}
                    </span>
                  </div>
                </td>
              </tr>

              {/* On-time Row */}
              <tr className="align-top bg-[#F4F8F9]/60">
                <td className="py-3.5 pr-4 font-bold text-[#10292F]">Tiempo de preparación</td>
                <td className="py-3.5 pr-4 font-semibold text-[#10292F]">
                  {evaluacion.fase2.aTiempo ? 'Lista antes de la llegada' : 'Tiempo agotado (3:00)'}
                </td>
                <td className="py-3.5 pr-4 text-[#4A6168]">
                  Completar la bandeja antes de finalizar la cuenta atrás de 3 minutos.
                </td>
                <td className="py-3.5">
                  <div className="flex flex-col gap-0.5">
                    {renderResultadoBadge(evaluacion.fase2.aTiempo ? 'correcto' : 'falta')}
                    <span className="text-xs font-mono-tabular text-[#4A6168]">
                      {evaluacion.fase2.aTiempo ? '+1 pt' : '0 pts'}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Listening Answers & Prealert Transcript */}
      <section className="bg-white border border-[#D3E2E5] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10292F]">Escucha de la prealerta</h2>
          <span className="text-xs font-medium text-[#4A6168]">
            {evaluacion.fase1.aciertos}/5 aciertos ({evaluacion.fase1.nota.toFixed(1)} / 15) ·{' '}
            {evaluacion.fase1.usoTranscripcion
              ? 'Usó «Ver transcripción» (sin restar puntos)'
              : 'Sin abrir transcripción'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D3E2E5] text-xs text-[#4A6168]">
                <th className="py-2.5 pr-4 font-bold">Pregunta</th>
                <th className="py-2.5 pr-4 font-bold">Tu respuesta</th>
                <th className="py-2.5 pr-4 font-bold">Clave</th>
                <th className="py-2.5 font-bold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D3E2E5]/70">
              {evaluacion.fase1.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-4 font-semibold text-[#10292F]">{item.pregunta}</td>
                  <td className="py-2.5 pr-4 text-[#4A6168]">{item.respuestaUsuario}</td>
                  <td className="py-2.5 pr-4 font-semibold text-[#10292F]">{item.respuestaCorrecta}</td>
                  <td className="py-2.5">
                    {item.acierto ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#157F5C]">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Correcto</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-[#C53030]">
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Fallo</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Full Prealert Transcript */}
        <div className="rounded-xl bg-[#F4F8F9] border border-[#D3E2E5] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#10292F]">
            <FileText className="w-4 h-4 text-[#2EA1B1]" aria-hidden="true" />
            <span>Transcripción íntegra de la prealerta</span>
          </div>
          <p className="text-sm text-[#4A6168] leading-relaxed">«{escenario.prealerta}»</p>
        </div>
      </section>
    </div>
  );
}
