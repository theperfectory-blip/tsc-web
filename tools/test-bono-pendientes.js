'use strict';
/* BONO-PEND: el bono de un «$» descuenta lo que ya gasto (libro coins) Y sus pedidos PENDIENTES de mejora
   (cada pedido guarda registro y fromSub). Un carrito o el envio de ese jugador reemplaza su pendiente, asi que
   no lo cuenta de nuevo. Fixtures INVENTADOS.
   Correr: node tools/test-bono-pendientes.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../tsc-src/js/yunacoins-rules.js');

const CUOTA = 10000;
const cobro = (registro, fromSub) => ({ reason: 'mejora PES5 · jugador', pes5: { playerId: registro, fromSub } });
const pedido = (registro, fromSub, extra) => Object.assign({ registro, fromSub, estado: 'pendiente', totalCost: fromSub * 2 }, extra || {});

test('Jimbo: un pedido pendiente pagado con bono baja la barra (antes quedaba en 10.000 de 10.000)', () => {
  const pedidos = [pedido(162, 4000)];
  assert.equal(R.bonoRestanteConPedidos([], pedidos, 162, CUOTA, true), 6000);
});

test('el pendiente y el libro se suman: gastado en cobros + pendiente', () => {
  const tx = [cobro(162, 3000)];
  assert.equal(R.bonoRestanteConPedidos(tx, [pedido(162, 2000)], 162, CUOTA, true), 5000);
});

test('pendiente de otro jugador no baja el bono de este', () => {
  assert.equal(R.bonoRestanteConPedidos([], [pedido(163, 4000)], 162, CUOTA, true), 10000);
});

test('pedido ya aplicado o cancelado no cuenta; pedido de formacion (tipo) tampoco', () => {
  const pedidos = [
    pedido(162, 4000, { estado: 'aplicado' }),
    pedido(162, 4000, { estado: 'cancelado' }),
    pedido(162, 4000, { tipo: 'formacion' }),
  ];
  assert.equal(R.bonoRestanteConPedidos([], pedidos, 162, CUOTA, true), 10000);
});

test('registro como texto o numero es el mismo jugador; pedido sin fromSub cuenta 0', () => {
  assert.equal(R.bonoRestanteConPedidos([], [pedido('162', 4000)], 162, CUOTA, true), 6000);
  assert.equal(R.bonoRestanteConPedidos([], [{ registro: 162, estado: 'pendiente' }], 162, CUOTA, true), 10000);
});

test('sin «$» no hay bono, con o sin pendientes', () => {
  assert.equal(R.bonoRestanteConPedidos([], [pedido(162, 4000)], 162, CUOTA, false), 0);
});

test('reemplazado: el pedido nuevo del jugador sustituye al pendiente, que no cuenta', () => {
  const pedidos = [pedido(162, 4000)];
  assert.equal(R.bonoRestanteConPedidos([], pedidos, 162, CUOTA, true, { reemplazado: true }), 10000);
  // reemplazado solo quita los pendientes de ESE jugador: el de 162 sigue contando para 162
  const dos = [pedido(162, 4000), pedido(163, 1000)];
  assert.equal(R.bonoRestanteConPedidos([], dos, 163, CUOTA, true, { reemplazado: true }), 10000);
  assert.equal(R.bonoRestanteConPedidos([], dos, 162, CUOTA, true, { reemplazado: true }), 10000);
  assert.equal(R.bonoRestanteConPedidos([], dos, 162, CUOTA, true), 6000);
});

test('no gasta el bono dos veces: segundo pedido del mismo jugador con su pendiente ya reservado', () => {
  // Pendiente: 7.000 de bono. Nuevo pedido de 5.000: solo 3.000 salen del bono, 2.000 del general.
  const pendientes = [pedido(162, 7000)];
  const libre = R.bonoRestanteConPedidos([], pendientes, 162, CUOTA, true);
  assert.equal(libre, 3000);
  assert.deepEqual(R.distribuirCosto(5000, libre, true), { fromSub: 3000, fromGeneral: 2000 });
});

test('cambiar el pedido del jugador (reemplazado) devuelve su bono antes de repartir el nuevo costo', () => {
  const pendientes = [pedido(162, 7000)];
  const libre = R.bonoRestanteConPedidos([], pendientes, 162, CUOTA, true, { reemplazado: true });
  assert.deepEqual(R.distribuirCosto(5000, libre, true), { fromSub: 5000, fromGeneral: 0 });
});

test('libro + pendientes de varios jugadores: cada uno con su propio bono', () => {
  const tx = [cobro(162, 1000), cobro(163, 9000)];
  const pedidos = [pedido(162, 2000), pedido(163, 500), pedido(164, 3000)];
  assert.equal(R.bonoRestanteConPedidos(tx, pedidos, 162, CUOTA, true), 7000);
  assert.equal(R.bonoRestanteConPedidos(tx, pedidos, 163, CUOTA, true), 500);
  assert.equal(R.bonoRestanteConPedidos(tx, pedidos, 164, CUOTA, true), 7000);
});
