'use strict';
/* FORM-LOTE: en el lote de un equipo solo vale la formacion mas reciente.
   La funcion pura es PES5_PLANTILLA.formacionesDelLote(pedidos) -> { vigente, reemplazados }.
   Fixtures INVENTADOS.
   Correr: node tools/test-form-lote.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../tsc-src/js/pes5-plantilla.js');

const form = (id, creadoEn, over) => Object.assign({
  _id: id, tipo: 'formacion', teamId: '5', teamName: 'Equipo prueba',
  formacion: { nombre: '4-4-2', slots: [] }, estado: 'pendiente', creadoEn: creadoEn,
}, over || {});
const mejora = (id, creadoEn) => ({ _id: id, teamId: '5', registro: 162, cambios: { atributos: [] }, creadoEn: creadoEn, estado: 'pendiente' });

test('varios pedidos de formacion del mismo equipo: vale el mas nuevo, los demas quedan reemplazados', () => {
  const a = form('a', '2026-12-01T10:00:00Z');
  const b = form('b', '2026-12-01T11:00:00Z');
  const c = form('c', '2026-12-01T12:00:00Z');
  const r = P.formacionesDelLote([b, c, a]);
  assert.equal(r.vigente, c);
  assert.deepEqual(r.reemplazados.map(p => p._id).sort(), ['a', 'b']);
});

test('un solo pedido de formacion: es el vigente y no hay reemplazados', () => {
  const a = form('a', '2026-12-01T10:00:00Z');
  const r = P.formacionesDelLote([a]);
  assert.equal(r.vigente, a);
  assert.deepEqual(r.reemplazados, []);
});

test('sin pedidos de formacion: no hay vigente ni reemplazados, aunque haya mejoras', () => {
  const r = P.formacionesDelLote([mejora('m1', '2026-12-01T10:00:00Z'), mejora('m2', '2026-12-01T11:00:00Z')]);
  assert.equal(r.vigente, null);
  assert.deepEqual(r.reemplazados, []);
  const vacio = P.formacionesDelLote([]);
  assert.equal(vacio.vigente, null);
  assert.deepEqual(vacio.reemplazados, []);
  assert.equal(P.formacionesDelLote(null).vigente, null);
});

test('las mejoras del mismo equipo no se tocan: solo cuentan las formaciones', () => {
  const f1 = form('f1', '2026-12-01T10:00:00Z');
  const f2 = form('f2', '2026-12-01T12:00:00Z');
  const m = mejora('m', '2026-12-01T11:00:00Z');
  const r = P.formacionesDelLote([f1, m, f2]);
  assert.equal(r.vigente, f2);
  assert.deepEqual(r.reemplazados.map(p => p._id), ['f1']);
  assert.ok(!r.reemplazados.includes(m));
  assert.ok(r.vigente !== m);
});

test('formaciones de equipos distintos: el lote de cada equipo se mira por separado', () => {
  // La funcion recibe el lote de UN equipo (la Tool agrupa por teamId antes de llamarla).
  const equipoA = [form('a1', '2026-12-01T10:00:00Z', { teamId: '5' }), form('a2', '2026-12-01T11:00:00Z', { teamId: '5' })];
  const equipoB = [form('b1', '2026-12-01T09:00:00Z', { teamId: '7' })];
  const ra = P.formacionesDelLote(equipoA);
  const rb = P.formacionesDelLote(equipoB);
  assert.equal(ra.vigente._id, 'a2');
  assert.deepEqual(ra.reemplazados.map(p => p._id), ['a1']);
  assert.equal(rb.vigente._id, 'b1');
  assert.deepEqual(rb.reemplazados, []);
});

test('empate de fecha: gana el ultimo en llegar a la lista; los demas quedan reemplazados', () => {
  const x = form('x', '2026-12-01T10:00:00Z');
  const y = form('y', '2026-12-01T10:00:00Z');
  const z = form('z', '2026-12-01T09:00:00Z');
  const r = P.formacionesDelLote([x, z, y]);
  assert.equal(r.vigente, y);
  assert.deepEqual(r.reemplazados.map(p => p._id), ['z', 'x']);
});

test('fecha en formato Timestamp de Firestore (toMillis) cuenta igual que ISO', () => {
  const ts = (iso) => ({ toMillis: () => Date.parse(iso) });
  const viejo = form('viejo', ts('2026-12-01T10:00:00Z'));
  const nuevo = form('nuevo', ts('2026-12-01T13:00:00Z'));
  const r = P.formacionesDelLote([nuevo, viejo]);
  assert.equal(r.vigente, nuevo);
  assert.deepEqual(r.reemplazados, [viejo]);
});

test('sin fecha (pedido recien creado) es el mas nuevo', () => {
  const conFecha = form('con', '2026-12-01T10:00:00Z');
  const sinFecha = form('sin', null);
  const r = P.formacionesDelLote([sinFecha, conFecha]);
  assert.equal(r.vigente, sinFecha);
  assert.deepEqual(r.reemplazados, [conFecha]);
});

test('no muta la lista de entrada ni los pedidos', () => {
  const a = form('a', '2026-12-01T10:00:00Z');
  const b = form('b', '2026-12-01T11:00:00Z');
  const entrada = [b, a];
  const antes = JSON.stringify(entrada);
  P.formacionesDelLote(entrada);
  assert.equal(JSON.stringify(entrada), antes);
});

test('los pedidos de formacion aceptan msDe propio', () => {
  const a = form('a', null);
  const b = form('b', null);
  const r = P.formacionesDelLote([a, b], p => ({ a: 1, b: 2 })[p._id]);
  assert.equal(r.vigente, b);
  assert.deepEqual(r.reemplazados, [a]);
});

/* FORM-LOTE (2.º): armarPedidoFormacion. El pedido describe el cambio total contra la PUBLICADA y
   lleva los bancaSwaps del pendiente mas reciente seguidos de los pares nuevos. */
const nombresLote = { r1: 'Ana', r2: 'Bruno', r3: 'Carla', r4: 'Diego', r5: 'Elena', r9: 'Liberty Prime', r8: 'Michael Saylor' };
const nombreDeLote = id => nombresLote[id] || '—';
const onceDe = (ids) => ids.map((id, i) => ({ id: id, x: 10 + i, y: 10, pos: null }));
const publicadaLote = onceDe(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r11']);
const armar = (o) => P.armarPedidoFormacion(Object.assign({ publicada: publicadaLote, nombreDe: nombreDeLote,
  registroDe: id => Number(String(id).slice(1)), nombreBase: '4-4-2', nombreNueva: '4-4-2', paresNuevos: [], pendiente: null }, o));

test('armarPedidoFormacion: sin pendiente ni pares nuevos no lleva lineas de banca ni bancaSwaps', () => {
  const r = armar({ nueva: publicadaLote.slice() });
  assert.deepEqual(r.lines, []);
  assert.deepEqual(r.bancaSwaps, []);
});

test('armarPedidoFormacion: el cambio de titular se describe contra la PUBLICADA (Entra X por Y)', () => {
  const nueva = publicadaLote.map(s => Object.assign({}, s));
  nueva[1] = Object.assign({}, nueva[1], { id: 'r9' }); // entra r9 por r2 (Bruno)
  const r = armar({ nueva: nueva });
  assert.equal(r.lines.length, 1);
  assert.equal(r.lines[0].label, 'Cambio de alineación');
  assert.match(r.lines[0].to, /Liberty Prime/);
  assert.match(r.lines[0].to, /Bruno/);
});

test('armarPedidoFormacion: con pendiente, las lineas cubren TODO el cambio contra la publicada, no solo lo nuevo', () => {
  // publicada: r2 titular. pendiente: entra r9 por r2. Nueva: ademas entra r8 por r3 (Carla).
  const pendienteSlots = publicadaLote.map(s => Object.assign({}, s));
  pendienteSlots[1] = Object.assign({}, pendienteSlots[1], { id: 'r9' });
  const nueva = pendienteSlots.map(s => Object.assign({}, s));
  nueva[2] = Object.assign({}, nueva[2], { id: 'r8' });
  const pendiente = { tipo: 'formacion', estado: 'pendiente', formacion: { nombre: '4-4-2', slots: pendienteSlots } };
  const r = armar({ nueva: nueva, pendiente: pendiente });
  const textos = r.lines.map(l => l.to).join(' | ');
  assert.match(textos, /Liberty Prime/, 'incluye el cambio del pendiente');
  assert.match(textos, /Michael Saylor/, 'incluye el cambio nuevo');
  assert.match(textos, /Bruno/, 'el cambio del pendiente se describe contra la publicada (sale Bruno)');
  assert.match(textos, /Carla/, 'sale Carla');
});

test('armarPedidoFormacion: el pendiente trae su bancaSwaps; el pedido nuevo los conserva antes que los pares nuevos', () => {
  const pendiente = { tipo: 'formacion', estado: 'pendiente', bancaSwaps: [1, 2], formacion: { nombre: '4-4-2', slots: publicadaLote } };
  const r = armar({ nueva: publicadaLote.slice(), pendiente: pendiente, paresNuevos: [['r3', 'r4']] });
  assert.deepEqual(r.bancaSwaps, [1, 2, 3, 4]);
  const banca = r.lines.filter(l => l.label === 'Banca').map(l => l.to);
  assert.deepEqual(banca, ['Ana ↔ Bruno', 'Carla ↔ Diego']);
});

test('armarPedidoFormacion: sin pendiente, solo los pares nuevos (sin duplicar)', () => {
  const r = armar({ nueva: publicadaLote.slice(), paresNuevos: [['r3', 'r4']] });
  assert.deepEqual(r.bancaSwaps, [3, 4]);
  assert.equal(r.lines.filter(l => l.label === 'Banca').length, 1);
});

test('armarPedidoFormacion: pendiente con bancaSwaps y sin pares nuevos hereda los suyos tal cual', () => {
  const pendiente = { tipo: 'formacion', estado: 'pendiente', bancaSwaps: [5, 6, 7, 8], formacion: { nombre: '4-4-2', slots: publicadaLote } };
  const r = armar({ nueva: publicadaLote.slice(), pendiente: pendiente });
  assert.deepEqual(r.bancaSwaps, [5, 6, 7, 8]);
  assert.equal(r.lines.filter(l => l.label === 'Banca').length, 2);
});

test('armarPedidoFormacion: no muta las entradas', () => {
  const nueva = publicadaLote.map(s => Object.assign({}, s));
  nueva[0] = Object.assign({}, nueva[0], { id: 'r9' });
  const pendiente = { bancaSwaps: [1, 2], formacion: { slots: publicadaLote } };
  const antes = JSON.stringify([publicadaLote, nueva, pendiente]);
  armar({ nueva: nueva, pendiente: pendiente, paresNuevos: [['r3', 'r4']] });
  assert.equal(JSON.stringify([publicadaLote, nueva, pendiente]), antes);
});

/* CMP-BANCA: un intercambio dentro de la banca (suplente↔reserva) entra en bancaSwaps igual que el resto de pares. */
test('armarPedidoFormacion: un par banca↔reserva va en bancaSwaps y en las lineas «Banca»', () => {
  const r = armar({ nueva: publicadaLote.slice(), paresNuevos: [['r12', 'r30']] });
  assert.deepEqual(r.bancaSwaps, [12, 30]);
  assert.equal(r.lines.filter(l => l.label === 'Banca').length, 1);
});
