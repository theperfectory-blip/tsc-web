'use strict';
/* Tests de BONO-5 · carrito — margen del jugador abierto con varios jugadores en el carrito.
   Función pura de `tsc-src/js/yunacoins-rules.js`: `margenJugadorCarrito`.
   Caso real que lo motivo (Trotamundos): saldo 43.600, tope general restante 3.600 y 4
   suscriptores con 10.000 de bono cada uno sin usar. Antes, el bono de los demás se
   descontaba del general del jugador abierto y el 2.º suscriptor no podia cargar los 10.000.
   Fixtures inventados: nada de datos reales.
   Correr: node --test tools/test-bono-carrito.js  (o `node tools/test-bono-carrito.js`) */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../tsc-src/js/yunacoins-rules.js');

const BONO = 10000;

// Entrada del carrito: un jugador con su costo, sin pedido pendiente que reemplazar.
function sub(costo, bono) {
  return { costo: costo, reservado: 0, bono: bono == null ? BONO : bono, esSuscriptor: true };
}
function sinDollar(costo) {
  return { costo: costo, reservado: 0, bono: 0, esSuscriptor: false };
}
// Margen del jugador abierto. `propio` es la entrada del jugador abierto (o null si no tiene
// borrador en el carrito); `otros` son el resto del carrito.
function margen(saldo, general, propio, otros, extra) {
  const base = { saldo: saldo, general: general, liberadoGeneral: 0, cobra: true,
    propio: propio || { costo: 0, reservado: 0, bono: BONO, esSuscriptor: true },
    otros: otros || [] };
  return R.margenJugadorCarrito(Object.assign(base, extra || {}));
}

test('BONO-5 carrito · caso Trotamundos: 4 suscriptores de 10.000 caben con general 3.600 y saldo 43.600', () => {
  // Jugador 1 ya cargado en el carrito, jugador 2 abierto, luego 3 y 4 (se van sumando).
  // En cada paso el margen del abierto debe alcanzar para sus 10.000 completos.
  const s1 = sub(BONO);
  assert.ok(margen(43600, 3600, null, [s1]) >= BONO, 'el 2.º debe poder cargar sus 10.000');
  const s2 = sub(BONO);
  assert.ok(margen(43600, 3600, null, [s1, s2]) >= BONO, 'el 3.º debe poder cargar sus 10.000');
  const s3 = sub(BONO);
  assert.ok(margen(43600, 3600, null, [s1, s2, s3]) >= BONO, 'el 4.º debe poder cargar sus 10.000');
  // Ya cargados los cuatro: el 4.º tiene sus 10.000 en el borrador (bono usado), así que lo
  // único que le queda es el general libre (3.600) y el saldo libre (43.600 − 40.000 = 3.600).
  assert.equal(margen(43600, 3600, sub(BONO), [s1, s2, s3]), 3600);
});

test('BONO-5 carrito · el margen del 2.º suscriptor es su bono completo + general, sin restar el bono del 1.º', () => {
  const s1 = sub(BONO);
  // Antes del fix: 13.600 - 10.000 = 3.600. Ahora: bono propio 10.000 + general 3.600 = 13.600.
  assert.equal(margen(43600, 3600, null, [s1]), 13600);
});

test('BONO-5 carrito · saldo insuficiente bloquea: con saldo 25.000 el 3.º no cabe completo', () => {
  const s1 = sub(BONO);
  const s2 = sub(BONO);
  // Saldo libre tras 2 cargas: 25.000 − 20.000 = 5.000 < 10.000.
  const m = margen(25000, 3600, null, [s1, s2]);
  assert.equal(m, 5000);
  assert.ok(m < BONO, 'el 3.º no puede cargar sus 10.000 completos');
});

test('BONO-5 carrito · jugadores sin «$» sí consumen el general de los demás', () => {
  // Un jugador sin «$» carga 3.000 del general: al jugador abierto (suscriptor con bono
  // completo) solo le queda el bono propio + el general que sobra (600).
  const sinS = sinDollar(3000);
  assert.equal(margen(43600, 3600, null, [sinS]), BONO + 600);
  // Y un jugador sin «$» abierto solo tiene el general libre.
  assert.equal(R.margenJugadorCarrito({ saldo: 43600, general: 3600, liberadoGeneral: 0, cobra: true,
    propio: { costo: 0, reservado: 0, bono: 0, esSuscriptor: false },
    otros: [sinS] }), 600);
});

test('BONO-5 carrito · suscriptor que excede su bono usa general y eso resta a los demás', () => {
  // Jugador 1 cobra 12.000 con bono 10.000: 2.000 salen del general (3.600 → 1.600 libre).
  const s1 = sub(12000, BONO);
  // Jugador 2 abierto, bono completo: bono 10.000 + general libre 1.600 = 11.600.
  assert.equal(margen(43600, 3600, null, [s1]), 11600);
  // Y el jugador abierto sin bono (no «$») solo tiene el general libre de 1.600.
  assert.equal(R.margenJugadorCarrito({ saldo: 43600, general: 3600, liberadoGeneral: 0, cobra: true,
    propio: { costo: 0, reservado: 0, bono: 0, esSuscriptor: false },
    otros: [s1] }), 1600);
});

test('BONO-5 carrito · pedido pendiente reemplazado libera su reserva (no se cuenta dos veces)', () => {
  // El jugador abierto (sin «$») tiene un pedido pendiente de 4.000 reservado y 4.000 sacados
  // del general. Su borrador ahora cuesta 5.000: neto 1.000 y el general libera 4.000.
  const propio = { costo: 5000, reservado: 4000, bono: 0, esSuscriptor: false };
  // Saldo 2.000 → saldo libre 1.000. General libre = 1.000 + 4.000 − 5.000 = 0 → margen 0.
  assert.equal(R.margenJugadorCarrito({ saldo: 2000, general: 1000, liberadoGeneral: 4000, cobra: true,
    propio: propio, otros: [] }), 0);
  // Con más saldo, manda el tope general (sigue en 0): el pendiente no se suma otra vez.
  assert.equal(R.margenJugadorCarrito({ saldo: 9000, general: 1000, liberadoGeneral: 4000, cobra: true,
    propio: propio, otros: [] }), 0);
  // Sin liberar el pendiente, el general libre seria negativo (1.000 − 5.000): no suma margen.
  assert.equal(R.margenJugadorCarrito({ saldo: 9000, general: 1000, liberadoGeneral: 0, cobra: true,
    propio: propio, otros: [] }), 0);
});

test('BONO-5 carrito · sin cobro (edición libre) no hay tope de saldo', () => {
  assert.equal(R.margenJugadorCarrito({ saldo: 0, general: 3600, liberadoGeneral: 0, cobra: false,
    propio: { costo: 0, reservado: 0, bono: BONO, esSuscriptor: true }, otros: [] }), BONO + 3600);
});

/* ---- Envío de UN jugador y validación del carrito completo (cabeCarrito / holguraCarrito) ---- */

// Envío de un jugador: `nuevo` es su entrada con el costo nuevo y lo que su pendiente reservaba;
// `otros` son las demás entradas del carrito que siguen como están.
function enviar(saldo, general, nuevo, otros, liberadoGeneral) {
  return R.cabeCarrito({ saldo: saldo, general: general, liberadoGeneral: liberadoGeneral || 0,
    cobra: true, entradas: [nuevo].concat(otros || []) });
}

test('BONO-5 envío · Trotamundos: con 3 suscriptores ya en el carrito, enviar solo el 4.º por 10.000 pasa', () => {
  const otros = [sub(BONO), sub(BONO), sub(BONO)];
  assert.equal(enviar(43600, 3600, sub(BONO), otros), true);
});

test('BONO-5 envío · Trotamundos con saldo 25.000: el 4.º no cabe (30.000 ya en el carrito)', () => {
  const otros = [sub(BONO), sub(BONO), sub(BONO)];
  assert.equal(enviar(25000, 3600, sub(BONO), otros), false);
});

test('BONO-5 envío · con 2 en el carrito, el 3.º no cabe con saldo 25.000 y sí con 30.000', () => {
  // Neto total con el 3.º = 30.000 > 25.000: no cabe. Con saldo 30.000 sí.
  assert.equal(enviar(25000, 3600, sub(BONO), [sub(BONO), sub(BONO)]), false);
  assert.equal(enviar(30000, 3600, sub(BONO), [sub(BONO), sub(BONO)]), true);
});

test('BONO-5 envío · jugadores sin «$» de los demás consumen el general: el envío sin «$» se corta', () => {
  // Otro jugador sin «$» ya carga 3.000 del general (libre 600). Un envío sin «$» de 10.000 no cabe;
  // uno de 600 sí.
  const otros = [sinDollar(3000)];
  assert.equal(enviar(43600, 3600, sinDollar(10000), otros), false);
  assert.equal(enviar(43600, 3600, sinDollar(600), otros), true);
});

test('BONO-5 envío · el bono de los otros no entra al general: un suscriptor de 10.000 sí cabe con otro en el carrito', () => {
  // Otro suscriptor carga 10.000 de su bono (general intacto). El envío de este usa su bono propio.
  assert.equal(enviar(43600, 3600, sub(BONO), [sub(BONO)]), true);
});

test('BONO-5 envío · el pendiente que se reemplaza libera su general (no se cuenta dos veces)', () => {
  // Pendiente de 10.000 sin «$» (todo del general). El envío nuevo es de 10.000 y reemplaza al pendiente:
  // neto 0 y general liberado 10.000. Sin liberar no cabe (general 3.600 < 10.000).
  const nuevo = { costo: 10000, reservado: 10000, bono: 0, esSuscriptor: false };
  assert.equal(enviar(43600, 3600, nuevo, [], 10000), true);
  assert.equal(enviar(43600, 3600, nuevo, [], 0), false);
});

test('BONO-5 holgura · exceso de general aunque el neto del carrito sea cero (antes _carritoFalta lo perdía)', () => {
  // Una entrada cobra 1.000 de general pero su pendiente reservaba 5.000: neto 0, general libre -1.000.
  const h = R.holguraCarrito({ saldo: 5000, general: 0, liberadoGeneral: 0, cobra: true,
    entradas: [{ costo: 1000, reservado: 5000, bono: 0, esSuscriptor: false }] });
  assert.equal(h.generalLibre, -1000);
  assert.equal(h.saldoLibre, 5000);
  assert.equal(R.cabeCarrito({ saldo: 5000, general: 0, liberadoGeneral: 0, cobra: true,
    entradas: [{ costo: 1000, reservado: 5000, bono: 0, esSuscriptor: false }] }), false);
});

test('BONO-5 envío · sin cobro no hay tope de saldo', () => {
  assert.equal(R.cabeCarrito({ saldo: 0, general: 3600, liberadoGeneral: 0, cobra: false,
    entradas: [sub(BONO), sub(BONO), sub(BONO), sub(BONO)] }), true);
});
