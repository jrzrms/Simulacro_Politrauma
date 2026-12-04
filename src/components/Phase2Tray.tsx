import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Droplets, GripVertical, Minus, Plus, Trash2 } from 'lucide-react';
import { BANCO_DATOS, NOMBRES_GRUPO, UNIDADES_GRUPO } from '../data/bancoDatos';
import {
  calcularTotalesPorGrupo,
  formatearCantidadUnidad,
  type EstadoBandeja,
} from '../utils/scoring';
import { MedicationArt } from './MedicationArt';

interface Phase2TrayProps {
  escenarioNumero: number;
  onComplete: (bandeja: EstadoBandeja) => void;
}

const TOTAL_SECONDS = 180; // 3 minutes

function formatMMSS(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Phase2Tray({ escenarioNumero, onComplete }: Phase2TrayProps) {
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [unidades, setUnidades] = useState<Record<string, number>>({});
  const [ptm, setPtm] = useState(false);
  const [plaquetas, setPlaquetas] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);

  const submittedRef = useRef(false);
  const stateRef = useRef({ unidades, ptm, plaquetas, secondsLeft });
  stateRef.current = { unidades, ptm, plaquetas, secondsLeft };

  const submitTray = useCallback(
    (aTiempo: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const s = stateRef.current;
      onComplete({
        unidades: { ...s.unidades },
        ptm: s.ptm,
        plaquetas: s.plaquetas,
        aTiempo,
        segundosRestantes: aTiempo ? s.secondsLeft : 0,
      });
    },
    [onComplete],
  );

  // 3-minute countdown
  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => submitTray(false), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [submitTray]);

  const adjustItem = useCallback((itemId: string, delta: number) => {
    setUnidades((prev) => {
      const nextCount = Math.max(0, Math.min(20, (prev[itemId] ?? 0) + delta));
      const copy = { ...prev };
      if (nextCount === 0) {
        delete copy[itemId];
      } else {
        copy[itemId] = nextCount;
      }
      return copy;
    });
    if (delta > 0) {
      setLastAddedId(itemId);
    }
  }, []);

  const clearTray = () => {
    setUnidades({});
    setLastAddedId(null);
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('text/plain', itemId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const itemId = e.dataTransfer.getData('text/plain');
    if (itemId && BANCO_DATOS.armario.some((i) => i.id === itemId)) {
      adjustItem(itemId, 1);
    }
  };

  const trayItems = useMemo(
    () => BANCO_DATOS.armario.filter((item) => (unidades[item.id] ?? 0) > 0),
    [unidades],
  );

  const totalesPorGrupo = useMemo(() => calcularTotalesPorGrupo(unidades), [unidades]);
  const totalUnidades = useMemo(
    () => Object.values(unidades).reduce((acc, n) => acc + n, 0),
    [unidades],
  );

  const isLowTime = secondsLeft <= 30;

  return (
    <div className="max-w-7xl mx-auto w-full space-y-5">
      {/* Top Countdown & Action Bar */}
      <div className="bg-white border border-[#D3E2E5] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#2EA1B1]">
            Fase 2 de 3 · Escenario {escenarioNumero}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#10292F]">
            Prepara la bandeja de medicación
          </h1>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
          <div
            role="timer"
            aria-live="off"
            aria-label={`Llegada en ${formatMMSS(secondsLeft)}`}
            className={`px-4 py-2 rounded-xl border flex items-center gap-2.5 ${
              isLowTime
                ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#C53030]'
                : 'bg-[#F4F8F9] border-[#D3E2E5] text-[#10292F]'
            }`}
          >
            {isLowTime ? (
              <AlertTriangle className="w-5 h-5 text-[#C53030] shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-5 h-5 text-[#2EA1B1] shrink-0" aria-hidden="true" />
            )}
            <div className="leading-tight">
              <div className="text-[11px] font-semibold opacity-80">Llegada en</div>
              <div className="text-lg font-extrabold font-mono-tabular">{formatMMSS(secondsLeft)}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => submitTray(true)}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#2EA1B1] hover:bg-[#238391] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <span>Bandeja lista</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Workspace: Cabinet (Left) + Surgical Tray & Blood Bank (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Medication Cabinet (all 14 items in exact order) */}
        <section
          aria-label="Armario de medicación"
          className="lg:col-span-7 bg-white border border-[#D3E2E5] rounded-2xl p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-[#D3E2E5]">
            <h2 className="text-base font-bold text-[#10292F] shrink-0">
              Armario de medicación (14 elementos)
            </h2>
            <p className="text-xs text-[#4A6168] sm:text-right">
              Arrastra a la bandeja o usa +1 / −1 (teclado compatible).
            </p>
          </div>

          {/* Cabinet shelves: visual 2-column shelving preserving exact 1..14 order */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BANCO_DATOS.armario.map((item) => {
              const count = unidades[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  className={`group rounded-xl border p-3 transition-colors flex items-center gap-3 select-none ${
                    count > 0
                      ? 'bg-[#F0F9FA] border-[#2EA1B1]'
                      : 'bg-[#F4F8F9] border-[#D3E2E5] hover:border-[#2EA1B1]/70 hover:bg-white'
                  }`}
                >
                  <div
                    className="text-[#8AA3AB] cursor-grab active:cursor-grabbing shrink-0 hidden sm:block"
                    aria-hidden="true"
                    title="Arrastra a la bandeja"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>

                  <MedicationArt item={item} size="md" />

                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#10292F] leading-snug">
                      {item.nombre}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustItem(item.id, -1)}
                        disabled={count === 0}
                        aria-label={`Quitar 1 unidad de ${item.nombre}`}
                        className={`min-w-[44px] min-h-[44px] rounded-lg border font-bold text-sm inline-flex items-center justify-center transition-colors ${
                          count > 0
                            ? 'bg-white border-[#D3E2E5] text-[#10292F] hover:border-[#C53030] hover:text-[#C53030] cursor-pointer'
                            : 'bg-[#EDF3F5] border-[#D3E2E5] text-[#9BB0B6] cursor-not-allowed'
                        }`}
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                        <span className="sr-only">−1</span>
                      </button>

                      <span
                        aria-label={`Unidades de ${item.nombre}: ${count}`}
                        className="w-9 text-center font-mono-tabular text-sm font-extrabold text-[#10292F]"
                      >
                        {count}
                      </span>

                      <button
                        type="button"
                        onClick={() => adjustItem(item.id, 1)}
                        aria-label={`Añadir 1 unidad de ${item.nombre}`}
                        className="min-w-[44px] min-h-[44px] rounded-lg border border-[#2EA1B1] bg-[#2EA1B1] hover:bg-[#238391] text-white font-bold text-sm inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span className="sr-only">+1</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT: Surgical Tray + Blood Bank */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          {/* Surgical Tray Drop Zone */}
          <section
            aria-label="Bandeja quirúrgica"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 p-5 transition-colors ${
              isDragOver
                ? 'border-[#2EA1B1] bg-[#E8F6F8]'
                : 'border-[#B6CBD1] surgical-tray-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#B6CBD1]/70">
              <div>
                <h2 className="text-base font-bold text-[#10292F]">Bandeja quirúrgica</h2>
                <p className="text-xs text-[#4A6168] font-mono-tabular">
                  {totalUnidades} {totalUnidades === 1 ? 'unidad preparada' : 'unidades preparadas'}
                </p>
              </div>
              {totalUnidades > 0 && (
                <button
                  type="button"
                  onClick={clearTray}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4A6168] hover:text-[#C53030] hover:bg-white/80 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Vaciar</span>
                </button>
              )}
            </div>

            {trayItems.length === 0 ? (
              <div className="min-h-[180px] rounded-xl border border-dashed border-[#9DB5BC] bg-white/55 flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-semibold text-[#10292F]">Bandeja vacía</p>
                <p className="text-xs text-[#4A6168] mt-1 max-w-xs">
                  Arrastra los viales, ampollas o bolsas desde el armario o pulsa «+1» para prepararlos aquí.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <ul className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {trayItems.map((item) => {
                    const count = unidades[item.id] ?? 0;
                    const isFresh = lastAddedId === item.id;
                    return (
                      <li
                        key={item.id}
                        className={`bg-white/95 border border-[#C6D8DD] rounded-xl px-3 py-2 flex items-center gap-3 ${
                          isFresh ? 'animate-vial-drop' : ''
                        }`}
                      >
                        <MedicationArt item={item} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#10292F] leading-snug">
                            {item.nombre}
                          </p>
                          <p className="text-xs text-[#4A6168] font-mono-tabular">
                            {count} × {formatearCantidadUnidad(item.cantidad, item.unidad)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustItem(item.id, -1)}
                            aria-label={`Quitar 1 de ${item.nombre} de la bandeja`}
                            className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D3E2E5] bg-[#F4F8F9] hover:border-[#C53030] hover:text-[#C53030] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <span className="w-7 text-center font-mono-tabular text-sm font-extrabold text-[#10292F]">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustItem(item.id, 1)}
                            aria-label={`Añadir 1 de ${item.nombre} en la bandeja`}
                            className="min-w-[44px] min-h-[44px] rounded-lg border border-[#2EA1B1] bg-[#2EA1B1] hover:bg-[#238391] text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Live totals by group */}
                <div className="pt-3 border-t border-[#B6CBD1]/70">
                  <p className="text-[11px] font-bold text-[#4A6168] mb-2">Totales acumulados por grupo</p>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {Object.entries(totalesPorGrupo).map(([grupo, total]) => (
                      <div
                        key={grupo}
                        className="flex items-baseline justify-between gap-2 rounded-lg bg-white/80 border border-[#C6D8DD]/80 px-2.5 py-1.5"
                      >
                        <dt className="font-semibold text-[#4A6168] truncate">
                          {NOMBRES_GRUPO[grupo] ?? grupo}
                        </dt>
                        <dd className="font-mono-tabular font-bold text-[#10292F] whitespace-nowrap shrink-0">
                          {formatearCantidadUnidad(total, UNIDADES_GRUPO[grupo] ?? 'ud')}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}
          </section>

          {/* Blood Bank Panel */}
          <section
            aria-label="Banco de sangre"
            className="bg-white border border-[#D3E2E5] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#C53030]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#10292F]">Banco de sangre</h2>
            </div>

            <label className="min-h-[52px] px-3.5 py-3 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:border-[#2EA1B1] flex items-center gap-3 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={ptm}
                onChange={(e) => setPtm(e.target.checked)}
                className="w-5 h-5 accent-[#2EA1B1] rounded cursor-pointer shrink-0"
              />
              <span className="text-sm font-semibold text-[#10292F]">
                Activar el protocolo de transfusión masiva (PTM)
              </span>
            </label>

            <label className="min-h-[52px] px-3.5 py-3 rounded-xl border border-[#D3E2E5] bg-[#F4F8F9] hover:border-[#2EA1B1] flex items-center gap-3 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={plaquetas}
                onChange={(e) => setPlaquetas(e.target.checked)}
                className="w-5 h-5 accent-[#2EA1B1] rounded cursor-pointer shrink-0"
              />
              <span className="text-sm font-semibold text-[#10292F]">
                Pedir 1 pool de plaquetas
              </span>
            </label>
          </section>
        </div>
      </div>
    </div>
  );
}
