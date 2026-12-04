import type { EvaluacionCompleta } from './scoring';

export interface RegistroPartida {
  id: string;
  fechaIso: string;
  escenarioId: string;
  escenarioNumero: number;
  notaFinal: number;
  notaFase1: number;
  notaFase2: number;
  notaFase3: number;
  usoTranscripcion: boolean;
}

const STORAGE_KEY = 'boxcero_prealerta_politrauma_historial_v1';

export function cargarHistorial(): RegistroPartida[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 20) as RegistroPartida[];
  } catch {
    return [];
  }
}

export function guardarPartidaEnHistorial(evaluacion: EvaluacionCompleta): RegistroPartida[] {
  const nuevo: RegistroPartida = {
    id: `${Date.now()}-${evaluacion.escenarioId}`,
    fechaIso: new Date().toISOString(),
    escenarioId: evaluacion.escenarioId,
    escenarioNumero: evaluacion.escenarioNumero,
    notaFinal: evaluacion.notaFinal,
    notaFase1: Math.round(evaluacion.fase1.nota * 10) / 10,
    notaFase2: Math.round(evaluacion.fase2.nota * 10) / 10,
    notaFase3: Math.round(evaluacion.fase3.nota * 10) / 10,
    usoTranscripcion: evaluacion.fase1.usoTranscripcion,
  };

  try {
    const actual = cargarHistorial();
    const actualizado = [nuevo, ...actual].slice(0, 20);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(actualizado));
    }
    return actualizado;
  } catch {
    return [nuevo];
  }
}
