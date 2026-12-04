import {
  BANCO_DATOS,
  NOMBRES_GRUPO,
  UNIDADES_GRUPO,
  type ArmarioItem,
  type Escenario,
  type EventoClinico,
} from '../data/bancoDatos';

export interface RespuestasEscucha {
  peso?: number;
  anticoag?: string;
  tce?: string;
  si?: string;
  txa?: string;
}

export interface EstadoBandeja {
  unidades: Record<string, number>; // armarioItem.id -> count
  ptm: boolean;
  plaquetas: boolean;
  aTiempo: boolean;
  segundosRestantes: number;
}

export interface RespuestaEvento {
  minuto: number;
  selectedOriginalIndex: number | null; // null if timed out
  timedOut: boolean;
  tiempoRespuestaSeg: number;
}

export type ResultadoGrupo = 'correcto' | 'cantidad_incorrecta' | 'falta' | 'no_indicado' | 'neutro';

export interface EvaluacionGrupoBandeja {
  grupo: string;
  nombre: string;
  puestoTotal: number;
  unidad: string;
  puestoTexto: string;
  protocoloTexto: string;
  resultado: ResultadoGrupo;
  puntos: number;
}

export interface EvaluacionEscuchaItem {
  id: 'peso' | 'anticoag' | 'tce' | 'si' | 'txa';
  pregunta: string;
  respuestaUsuario: string;
  respuestaCorrecta: string;
  acierto: boolean;
}

export interface EvaluacionEventoItem {
  indice: number;
  minuto: number;
  quien: string;
  pregunta: string;
  respuestaUsuario: string;
  respuestaCorrecta: string;
  explicacion: string;
  acierto: boolean;
  timedOut: boolean;
  puntos: number;
}

export interface EvaluacionCompleta {
  escenarioId: string;
  escenarioNumero: number;
  escenarioTitulo: string;
  notaFinal: number; // 0..100 rounded
  fase1: {
    aciertos: number;
    maxAciertos: number;
    nota: number; // out of 15
    items: EvaluacionEscuchaItem[];
    usoTranscripcion: boolean;
  };
  fase2: {
    puntosBrutos: number;
    puntosAcotados: number;
    maxPuntos: number;
    nota: number; // out of 45
    filas: EvaluacionGrupoBandeja[];
    ptmCorrecto: boolean;
    ptmMarcado: boolean;
    ptmEsperado: boolean;
    plaquetasEstado: 'requerido' | 'neutro';
    plaquetasMarcado: boolean;
    plaquetasCorrecto: boolean;
    aTiempo: boolean;
  };
  fase3: {
    aciertos: number;
    puntos: number;
    maxPuntos: number;
    nota: number; // out of 40
    items: EvaluacionEventoItem[];
  };
}

export interface DatosMonitor {
  pas: number;
  pad: number;
  pam: number;
  fc: number;
  sato2: number;
  glasgow: number;
}

export interface TarjetaResultadoEvento {
  etiqueta: string;
  valor: string;
  alerta: boolean;
}

export function formatearNumeroEs(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  const [intPart, decPart] = String(rounded).split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart ? `${groupedInt},${decPart}` : groupedInt;
}

export function formatearCantidadUnidad(total: number, unidad: string): string {
  if (total === 0) return 'Nada';
  const numStr = formatearNumeroEs(total);
  if (unidad === 'bolsa') return `${numStr} ${total === 1 ? 'bolsa' : 'bolsas'}`;
  if (unidad === 'ampolla') return `${numStr} ${total === 1 ? 'ampolla' : 'ampollas'}`;
  if (unidad === 'vial') return `${numStr} ${total === 1 ? 'vial' : 'viales'}`;
  return `${numStr} ${unidad}`;
}

export function calcularTotalesPorGrupo(
  unidades: Record<string, number>,
  armario: ArmarioItem[] = BANCO_DATOS.armario,
): Record<string, number> {
  const totales: Record<string, number> = {};
  for (const item of armario) {
    const count = Math.max(0, Math.floor(unidades[item.id] ?? 0));
    if (count > 0) {
      const prev = totales[item.grupo] ?? 0;
      totales[item.grupo] = Math.round((prev + count * item.cantidad) * 10000) / 10000;
    }
  }
  return totales;
}

export function calcularPAM(pas: number, pad = 50): number {
  return Math.round((pas + 2 * pad) / 3);
}

export function extraerActualizacionEvento(
  evento: EventoClinico,
  monitorActual: DatosMonitor,
): { monitor: DatosMonitor; tarjeta: TarjetaResultadoEvento | null } {
  let { pas, pad, pam, fc, sato2, glasgow } = monitorActual;
  let tarjeta: TarjetaResultadoEvento | null = null;

  const texto = evento.texto;

  // Extract PAS if present (e.g., "PAS 82, PAM 60" or "PAS 84")
  const pasMatch = texto.match(/PAS\s+(\d+)/i);
  if (pasMatch) {
    pas = Number.parseInt(pasMatch[1], 10);
    const pamMatch = texto.match(/PAM\s+(\d+)/i);
    if (pamMatch) {
      pam = Number.parseInt(pamMatch[1], 10);
    } else {
      pam = calcularPAM(pas, pad);
    }
  }

  // Extract Calcium
  const caMatch = texto.match(/Calcio iónico\s+([\d.,]+)\s*mmol\/L/i);
  if (caMatch) {
    const num = Number.parseFloat(caMatch[1].replace(',', '.'));
    tarjeta = {
      etiqueta: 'Gasometría · Calcio iónico',
      valor: `${caMatch[1]} mmol/L`,
      alerta: num < 1.0,
    };
  }

  // Extract FIBTEM A5
  const fibMatch = texto.match(/FIBTEM A5 de\s+(\d+)\s*mm/i);
  if (fibMatch) {
    const num = Number.parseInt(fibMatch[1], 10);
    tarjeta = {
      etiqueta: 'ROTEM · FIBTEM A5',
      valor: `${num} mm`,
      alerta: num < 9,
    };
  }

  // Extract INR
  const inrMatch = texto.match(/INR:\s*([\d.,]+)/i);
  if (inrMatch) {
    const num = Number.parseFloat(inrMatch[1].replace(',', '.'));
    tarjeta = {
      etiqueta: 'Laboratorio · INR',
      valor: inrMatch[1],
      alerta: num >= 1.5,
    };
  }

  // Extract Ecocardiografía
  if (/ecocardiografía/i.test(texto)) {
    tarjeta = {
      etiqueta: 'Ecocardiografía a pie de cama',
      valor: 'Disfunción ventrículo izquierdo',
      alerta: true,
    };
  }

  return {
    monitor: { pas, pad, pam, fc, sato2, glasgow },
    tarjeta,
  };
}

export function generarOpcionesPeso(pesoReal: number, randomFn: () => number = Math.random): number[] {
  const opciones = [pesoReal - 10, pesoReal, pesoReal + 10];
  return barajarArray(opciones, randomFn);
}

export function barajarArray<T>(items: readonly T[], randomFn: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface OpcionBarajada {
  texto: string;
  originalIndex: number;
}

export function barajarOpcionesEvento(
  opciones: readonly string[],
  randomFn: () => number = Math.random,
): OpcionBarajada[] {
  const indexed = opciones.map((texto, originalIndex) => ({ texto, originalIndex }));
  return barajarArray(indexed, randomFn);
}

export function evaluarPartida(
  escenario: Escenario,
  respuestasEscucha: RespuestasEscucha,
  bandeja: EstadoBandeja,
  respuestasEventos: RespuestaEvento[],
  usoTranscripcion: boolean,
): EvaluacionCompleta {
  const escenarioNumero = BANCO_DATOS.escenarios.findIndex((e) => e.id === escenario.id) + 1;

  // --- FASE 1 (15 %) ---
  const escuchaItems: EvaluacionEscuchaItem[] = BANCO_DATOS.preguntas_escucha.map((preg) => {
    const clave = escenario.clave_escucha[preg.id];
    const resp = respuestasEscucha[preg.id];
    let acierto = false;
    let respuestaUsuario = 'Sin respuesta';
    let respuestaCorrecta = String(clave);

    if (preg.id === 'peso') {
      respuestaCorrecta = `${clave} kg`;
      if (typeof resp === 'number') {
        respuestaUsuario = `${resp} kg`;
        acierto = resp === clave;
      }
    } else {
      if (typeof resp === 'string' && resp.length > 0) {
        respuestaUsuario = resp;
        acierto = resp === clave;
      }
    }

    return {
      id: preg.id,
      pregunta: preg.texto,
      respuestaUsuario,
      respuestaCorrecta,
      acierto,
    };
  });

  const aciertosFase1 = escuchaItems.filter((i) => i.acierto).length;
  const notaFase1 = (aciertosFase1 / 5) * 15;

  // --- FASE 2 (45 %) ---
  const totales = calcularTotalesPorGrupo(bandeja.unidades);
  const filas: EvaluacionGrupoBandeja[] = [];
  let puntosFase2 = 0;

  // 1. Required groups
  for (const req of escenario.bandeja.requeridos) {
    const total = totales[req.grupo] ?? 0;
    let resultado: ResultadoGrupo;
    let puntos: number;

    if (total === 0) {
      resultado = 'falta';
      puntos = 0;
    } else if (total >= req.min && total <= req.max) {
      resultado = 'correcto';
      puntos = 2;
    } else {
      resultado = 'cantidad_incorrecta';
      puntos = 1;
    }

    puntosFase2 += puntos;
    filas.push({
      grupo: req.grupo,
      nombre: NOMBRES_GRUPO[req.grupo] ?? req.grupo,
      puestoTotal: total,
      unidad: req.unidad,
      puestoTexto: formatearCantidadUnidad(total, req.unidad),
      protocoloTexto: req.explicacion,
      resultado,
      puntos,
    });
  }

  // 2. Non-indicated groups present in tray
  for (const grupo of escenario.bandeja.no_indicados) {
    const total = totales[grupo] ?? 0;
    if (total > 0) {
      puntosFase2 -= 1;
      const unidad = UNIDADES_GRUPO[grupo] ?? 'unidad';
      filas.push({
        grupo,
        nombre: NOMBRES_GRUPO[grupo] ?? grupo,
        puestoTotal: total,
        unidad,
        puestoTexto: formatearCantidadUnidad(total, unidad),
        protocoloTexto:
          BANCO_DATOS.no_indicados_explicacion[grupo] ?? 'Este fármaco no está indicado en este escenario.',
        resultado: 'no_indicado',
        puntos: -1,
      });
    }
  }

  // 3. Neutral groups present in tray (0 points, informative row)
  for (const grupo of escenario.bandeja.neutros) {
    const total = totales[grupo] ?? 0;
    if (total > 0) {
      const unidad = UNIDADES_GRUPO[grupo] ?? 'unidad';
      filas.push({
        grupo,
        nombre: NOMBRES_GRUPO[grupo] ?? grupo,
        puestoTotal: total,
        unidad,
        puestoTexto: formatearCantidadUnidad(total, unidad),
        protocoloTexto:
          'Elemento neutro en la bandeja inicial: puede tenerse disponible según evolución, no suma ni resta puntos.',
        resultado: 'neutro',
        puntos: 0,
      });
    }
  }

  // 4. Banco de sangre & timer
  const ptmCorrecto = bandeja.ptm === escenario.banco.ptm;
  if (ptmCorrecto) puntosFase2 += 1;

  const plaquetasRequerido = escenario.banco.plaquetas === 'requerido';
  const plaquetasCorrecto = plaquetasRequerido ? bandeja.plaquetas : true;
  if (plaquetasRequerido && bandeja.plaquetas) {
    puntosFase2 += 1;
  }

  if (bandeja.aTiempo) {
    puntosFase2 += 1;
  }

  const maxPuntosFase2 =
    escenario.bandeja.requeridos.length * 2 +
    1 + // PTM
    (plaquetasRequerido ? 1 : 0) + // Plaquetas if requerido
    1; // Bandeja lista a tiempo

  const puntosAcotadosFase2 = Math.max(0, puntosFase2);
  const notaFase2 = (puntosAcotadosFase2 / maxPuntosFase2) * 45;

  // --- FASE 3 (40 %) ---
  const eventoItems: EvaluacionEventoItem[] = escenario.eventos.map((ev, idx) => {
    const resp = respuestasEventos.find((r) => r.minuto === ev.minuto);
    const selectedIdx = resp?.selectedOriginalIndex ?? null;
    const timedOut = resp?.timedOut ?? selectedIdx === null;
    const acierto = !timedOut && selectedIdx === ev.correcta;
    const puntos = acierto ? 2 : 0;

    return {
      indice: idx,
      minuto: ev.minuto,
      quien: ev.quien,
      pregunta: ev.texto,
      respuestaUsuario:
        timedOut || selectedIdx === null
          ? 'Sin respuesta (tiempo agotado)'
          : (ev.opciones[selectedIdx] ?? 'Sin respuesta'),
      respuestaCorrecta: ev.opciones[ev.correcta],
      explicacion: ev.explicacion,
      acierto,
      timedOut,
      puntos,
    };
  });

  const puntosFase3 = eventoItems.reduce((acc, item) => acc + item.puntos, 0);
  const maxPuntosFase3 = escenario.eventos.length * 2;
  const aciertosFase3 = eventoItems.filter((i) => i.acierto).length;
  const notaFase3 = maxPuntosFase3 > 0 ? (puntosFase3 / maxPuntosFase3) * 40 : 0;

  const notaFinal = Math.round(notaFase1 + notaFase2 + notaFase3);

  return {
    escenarioId: escenario.id,
    escenarioNumero,
    escenarioTitulo: escenario.titulo,
    notaFinal,
    fase1: {
      aciertos: aciertosFase1,
      maxAciertos: 5,
      nota: notaFase1,
      items: escuchaItems,
      usoTranscripcion,
    },
    fase2: {
      puntosBrutos: puntosFase2,
      puntosAcotados: puntosAcotadosFase2,
      maxPuntos: maxPuntosFase2,
      nota: notaFase2,
      filas,
      ptmCorrecto,
      ptmMarcado: bandeja.ptm,
      ptmEsperado: escenario.banco.ptm,
      plaquetasEstado: escenario.banco.plaquetas,
      plaquetasMarcado: bandeja.plaquetas,
      plaquetasCorrecto,
      aTiempo: bandeja.aTiempo,
    },
    fase3: {
      aciertos: aciertosFase3,
      puntos: puntosFase3,
      maxPuntos: maxPuntosFase3,
      nota: notaFase3,
      items: eventoItems,
    },
  };
}

export function etiquetaResultado(resultado: ResultadoGrupo): string {
  switch (resultado) {
    case 'correcto':
      return 'Correcto';
    case 'cantidad_incorrecta':
      return 'Cantidad incorrecta';
    case 'falta':
      return 'Falta';
    case 'no_indicado':
      return 'No indicado';
    case 'neutro':
      return 'Neutro';
  }
}

export function generarResumenTxt(evaluacion: EvaluacionCompleta, escenario: Escenario, fecha = new Date()): string {
  const fechaStr = fecha.toLocaleString('es-ES', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines: string[] = [
    '====================================================================',
    'BOX CERO · SERVICIO DE FARMACIA · HOSPITAL DE LA SANTA CREU I SANT PAU',
    'Actividad 2.9 · Prealerta: Código politrauma (Resumen para Portafolio)',
    '====================================================================',
    `Fecha: ${fechaStr}`,
    `Escenario: Escenario ${evaluacion.escenarioNumero} (${escenario.id}) — ${escenario.titulo}`,
    `NOTA GLOBAL: ${evaluacion.notaFinal} / 100`,
    `  - Fase 1 (Prealerta y escucha): ${evaluacion.fase1.nota.toFixed(1)} / 15 (${evaluacion.fase1.aciertos}/5)`,
    `  - Fase 2 (Preparación de bandeja): ${evaluacion.fase2.nota.toFixed(1)} / 45 (${evaluacion.fase2.puntosAcotados}/${evaluacion.fase2.maxPuntos} pts)`,
    `  - Fase 3 (Llegada y decisiones): ${evaluacion.fase3.nota.toFixed(1)} / 40 (${evaluacion.fase3.aciertos}/${escenario.eventos.length})`,
    '',
    '--------------------------------------------------------------------',
    'FASE 1 · ESCUCHA DE LA PREALERTA',
    '--------------------------------------------------------------------',
    `Uso de «Ver transcripción»: ${evaluacion.fase1.usoTranscripcion ? 'Sí (sin penalización)' : 'No'}`,
    '',
    ...evaluacion.fase1.items.map(
      (it) =>
        `[${it.acierto ? 'OK' : 'FALLO'}] ${it.pregunta}\n  Tu respuesta: ${it.respuestaUsuario} | Clave: ${it.respuestaCorrecta}`,
    ),
    '',
    'Transcripción íntegra de la prealerta:',
    `"${escenario.prealerta}"`,
    '',
    '--------------------------------------------------------------------',
    'FASE 2 · TU BANDEJA FRENTE A LA DEL PROTOCOLO',
    '--------------------------------------------------------------------',
    ...evaluacion.fase2.filas.map(
      (f) =>
        `- ${f.nombre}: Pusiste "${f.puestoTexto}" -> ${etiquetaResultado(f.resultado).toUpperCase()} (${f.puntos >= 0 ? `+${f.puntos}` : f.puntos} pts)\n  Protocolo: ${f.protocoloTexto}`,
    ),
    `- Banco de sangre · PTM: ${evaluacion.fase2.ptmMarcado ? 'Activado' : 'No activado'} (${evaluacion.fase2.ptmCorrecto ? 'Correcto, +1 pt' : 'Incorrecto, 0 pts'})`,
    `- Banco de sangre · 1 pool de plaquetas: ${evaluacion.fase2.plaquetasMarcado ? 'Solicitado' : 'No solicitado'} (${
      evaluacion.fase2.plaquetasEstado === 'requerido'
        ? evaluacion.fase2.plaquetasMarcado
          ? 'Requerido · Correcto, +1 pt'
          : 'Requerido · Falta, 0 pts'
        : 'Neutro (0 pts)'
    })`,
    `- Bandeja lista antes de la llegada: ${evaluacion.fase2.aTiempo ? 'Sí (+1 pt)' : 'No, tiempo agotado (0 pts)'}`,
    '',
    '--------------------------------------------------------------------',
    'FASE 3 · LLEGADA DEL PACIENTE (MINUTO 0–40)',
    '--------------------------------------------------------------------',
    ...evaluacion.fase3.items.map(
      (ev) =>
        `Minuto ${ev.minuto} (${ev.quien}) · [${ev.acierto ? 'ACIERTO' : 'FALLO'}]\n  Pregunta: ${ev.pregunta}\n  Tu respuesta: ${ev.respuestaUsuario}\n  Correcta: ${ev.respuestaCorrecta}\n  Explicación: ${ev.explicacion}`,
    ),
    '',
    'Casos ficticios con fines docentes. Protocolo de resucitación del politraumatizado grave, Hospital de Sant Pau (2025).',
  ];

  return lines.join('\n');
}
