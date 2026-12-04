import test from 'node:test';
import assert from 'node:assert/strict';
import { BANCO_DATOS } from '../data/bancoDatos';
import {
  calcularPAM,
  calcularTotalesPorGrupo,
  evaluarPartida,
  extraerActualizacionEvento,
  generarOpcionesPeso,
  generarResumenTxt,
  type EstadoBandeja,
  type RespuestaEvento,
  type RespuestasEscucha,
} from './scoring';

function construirBandejaPerfecta(escenarioId: string): EstadoBandeja {
  const base: EstadoBandeja = {
    unidades: {},
    ptm: true,
    plaquetas: escenarioId === 'S5',
    aTiempo: true,
    segundosRestantes: 90,
  };

  switch (escenarioId) {
    case 'S1':
      base.unidades = { ccp1000: 3, txa: 2, fib1: 2, plasmalyte: 2 };
      break;
    case 'S2':
      base.unidades = { ccp1000: 2, txa: 2, fib1: 2, plasmalyte: 2 };
      break;
    case 'S3':
      base.unidades = { ida: 2, txa: 2, fib1: 2, plasmalyte: 2 };
      break;
    case 'S4':
      base.unidades = { prot: 1, txa: 2, fib1: 2, plasmalyte: 2 };
      break;
    case 'S5':
      base.unidades = { ddavp: 7, txa: 2, fib1: 2, plasmalyte: 2 };
      break;
  }

  return base;
}

test('Todos los escenarios (S1-S5) con ejecución perfecta obtienen exactamente 100/100', () => {
  for (const esc of BANCO_DATOS.escenarios) {
    const escucha: RespuestasEscucha = {
      peso: esc.clave_escucha.peso,
      anticoag: esc.clave_escucha.anticoag,
      tce: esc.clave_escucha.tce,
      si: esc.clave_escucha.si,
      txa: esc.clave_escucha.txa,
    };
    const bandeja = construirBandejaPerfecta(esc.id);
    const eventos: RespuestaEvento[] = esc.eventos.map((e) => ({
      minuto: e.minuto,
      selectedOriginalIndex: 0,
      timedOut: false,
      tiempoRespuestaSeg: 8,
    }));

    const res = evaluarPartida(esc, escucha, bandeja, eventos, false);
    assert.equal(res.notaFinal, 100, `Escenario ${esc.id} debería dar 100, dio ${res.notaFinal}`);
    assert.equal(res.fase1.aciertos, 5);
    assert.equal(res.fase2.puntosAcotados, res.fase2.maxPuntos);
    assert.equal(res.fase3.aciertos, esc.eventos.length);
  }
});

test('S1: añadir idarucizumab resta 1 punto en fase 2 y explica por qué', () => {
  const s1 = BANCO_DATOS.escenarios.find((e) => e.id === 'S1')!;
  const bandeja = construirBandejaPerfecta('S1');
  bandeja.unidades.ida = 1;

  const res = evaluarPartida(
    s1,
    { ...s1.clave_escucha },
    bandeja,
    s1.eventos.map((e) => ({ minuto: e.minuto, selectedOriginalIndex: 0, timedOut: false, tiempoRespuestaSeg: 5 })),
    false,
  );

  assert.equal(res.fase2.puntosBrutos, res.fase2.maxPuntos - 1);
  const filaIda = res.fase2.filas.find((f) => f.grupo === 'ida');
  assert.ok(filaIda, 'Debe existir una fila para idarucizumab');
  assert.equal(filaIda.resultado, 'no_indicado');
  assert.equal(filaIda.puntos, -1);
  assert.equal(filaIda.protocoloTexto, 'El idarucizumab solo revierte el dabigatrán.');
});

test('S2: 2.500 UI de CCP (2x1000 + 1x500) cuenta como cantidad incorrecta (1 pt) y 2.000 UI como correcto (2 pts)', () => {
  const s2 = BANCO_DATOS.escenarios.find((e) => e.id === 'S2')!;
  const totales2500 = calcularTotalesPorGrupo({ ccp1000: 2, ccp500: 1 });
  assert.equal(totales2500.ccp, 2500);

  const bandeja2500 = construirBandejaPerfecta('S2');
  bandeja2500.unidades.ccp1000 = 2;
  bandeja2500.unidades.ccp500 = 1;

  const res2500 = evaluarPartida(s2, { ...s2.clave_escucha }, bandeja2500, [], false);
  const filaCcp2500 = res2500.fase2.filas.find((f) => f.grupo === 'ccp')!;
  assert.equal(filaCcp2500.resultado, 'cantidad_incorrecta');
  assert.equal(filaCcp2500.puntos, 1);

  const bandeja2000 = construirBandejaPerfecta('S2');
  bandeja2000.unidades.ccp1000 = 2;
  bandeja2000.unidades.ccp500 = 0;

  const res2000 = evaluarPartida(s2, { ...s2.clave_escucha }, bandeja2000, [], false);
  const filaCcp2000 = res2000.fase2.filas.find((f) => f.grupo === 'ccp')!;
  assert.equal(filaCcp2000.resultado, 'correcto');
  assert.equal(filaCcp2000.puntos, 2);
});

test('S4: 2 viales de protamina (100 mg) cuenta como cantidad incorrecta; 1 vial (50 mg) como correcto', () => {
  const s4 = BANCO_DATOS.escenarios.find((e) => e.id === 'S4')!;
  const bandeja100 = construirBandejaPerfecta('S4');
  bandeja100.unidades.prot = 2;

  const res100 = evaluarPartida(s4, { ...s4.clave_escucha }, bandeja100, [], false);
  const filaProt100 = res100.fase2.filas.find((f) => f.grupo === 'prot')!;
  assert.equal(filaProt100.puestoTotal, 100);
  assert.equal(filaProt100.resultado, 'cantidad_incorrecta');
  assert.equal(filaProt100.puntos, 1);

  const bandeja50 = construirBandejaPerfecta('S4');
  bandeja50.unidades.prot = 1;
  const res50 = evaluarPartida(s4, { ...s4.clave_escucha }, bandeja50, [], false);
  const filaProt50 = res50.fase2.filas.find((f) => f.grupo === 'prot')!;
  assert.equal(filaProt50.resultado, 'correcto');
  assert.equal(filaProt50.puntos, 2);
});

test('S5: 6 ampollas de desmopresina (24 µg) es cantidad incorrecta y 7 ampollas (28 µg) es correcto', () => {
  const s5 = BANCO_DATOS.escenarios.find((e) => e.id === 'S5')!;

  const bandeja6 = construirBandejaPerfecta('S5');
  bandeja6.unidades.ddavp = 6;
  const res6 = evaluarPartida(s5, { ...s5.clave_escucha }, bandeja6, [], false);
  const fila6 = res6.fase2.filas.find((f) => f.grupo === 'ddavp')!;
  assert.equal(fila6.puestoTotal, 24);
  assert.equal(fila6.resultado, 'cantidad_incorrecta');
  assert.equal(fila6.puntos, 1);

  const bandeja7 = construirBandejaPerfecta('S5');
  bandeja7.unidades.ddavp = 7;
  const res7 = evaluarPartida(s5, { ...s5.clave_escucha }, bandeja7, [], false);
  const fila7 = res7.fase2.filas.find((f) => f.grupo === 'ddavp')!;
  assert.equal(fila7.puestoTotal, 28);
  assert.equal(fila7.resultado, 'correcto');
  assert.equal(fila7.puntos, 2);
});

test('Fase 2: nota acotada en 0 cuando hay muchos no indicados y sin penalización por transcripción', () => {
  const s1 = BANCO_DATOS.escenarios.find((e) => e.id === 'S1')!;
  const bandejaMala: EstadoBandeja = {
    unidades: { ida: 1, prot: 1, ddavp: 1, ssf: 1, ringer: 1, cagluc: 1, dobu: 1 },
    ptm: false,
    plaquetas: false,
    aTiempo: false,
    segundosRestantes: 0,
  };
  const res = evaluarPartida(s1, { ...s1.clave_escucha }, bandejaMala, [], true);
  assert.equal(res.fase2.puntosBrutos, -7);
  assert.equal(res.fase2.puntosAcotados, 0);
  assert.equal(res.fase2.nota, 0);
  assert.equal(res.fase1.usoTranscripcion, true);
  assert.equal(res.fase1.nota, 15);
});

test('Cálculo de PAM, extracción de resultados de eventos, opciones de peso y resumen TXT', () => {
  assert.equal(calcularPAM(85, 50), 62);
  assert.equal(calcularPAM(80, 50), 60);

  const s1 = BANCO_DATOS.escenarios[0];
  const baseMonitor = { pas: 85, pad: 50, pam: 62, fc: 120, sato2: 96, glasgow: 9 };

  const evCa = extraerActualizacionEvento(s1.eventos[0], baseMonitor);
  assert.ok(evCa.tarjeta);
  assert.equal(evCa.tarjeta.valor, '0,94 mmol/L');
  assert.equal(evCa.tarjeta.alerta, true);

  const evPas = extraerActualizacionEvento(s1.eventos[1], baseMonitor);
  assert.equal(evPas.monitor.pas, 82);
  assert.equal(evPas.monitor.pam, 60);

  const pesos = generarOpcionesPeso(80, () => 0.5).sort((a, b) => a - b);
  assert.deepEqual(pesos, [70, 80, 90]);

  const evalRes = evaluarPartida(s1, { ...s1.clave_escucha }, construirBandejaPerfecta('S1'), [], true);
  const txt = generarResumenTxt(evalRes, s1);
  assert.match(txt, /Escenario 1 \(S1\)/);
  assert.match(txt, /Uso de «Ver transcripción»: Sí/);
  assert.match(txt, /Hospital de Sant Pau \(2025\)/);
});
