'use strict';
/* SIGLAS-1: tabla de equivalencias entre la posicion principal del jugador (codigos de PES) y las siglas de
   casilla del juego. Es la misma funcion para la lista de titulares, la banca y el gris de «posicion principal».
   Correr: node tools/test-siglas-casilla.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../tsc-src/js/pes5-plantilla.js');

test('principales sin lado: una sola casilla posible', () => {
  assert.equal(P.siglaDeJugador('GK', 'D'), 'PT');
  assert.equal(P.siglaDeJugador('CB', 'I'), 'CT');
  assert.equal(P.siglaDeJugador('CWP', null), 'CT');
  assert.equal(P.siglaDeJugador('DMF', 'A'), 'CCD');
  assert.equal(P.siglaDeJugador('CMF', 'D'), 'CC');
  assert.equal(P.siglaDeJugador('AMF', null), 'MP');
  assert.equal(P.siglaDeJugador('SS', null), 'SD');
  assert.equal(P.siglaDeJugador('CF', 'I'), 'DC');
});

test('bandas con lado: la casilla de su banda (SMF=VOL, WG=EX, WB/SB=lateral/carrilero)', () => {
  assert.equal(P.siglaDeJugador('SMF', 'I'), 'CIZ');
  assert.equal(P.siglaDeJugador('SMF', 'D'), 'CDR');
  assert.equal(P.siglaDeJugador('WG', 'I'), 'EI');
  assert.equal(P.siglaDeJugador('WG', 'D'), 'ED');
  assert.equal(P.siglaDeJugador('WB', 'I'), 'DI');
  assert.equal(P.siglaDeJugador('SB', 'D'), 'DD');
});

test('bandas sin lado (A o nada): sigla generica del juego, sin inventar lado', () => {
  assert.equal(P.siglaDeJugador('SMF', 'A'), 'VOL');
  assert.equal(P.siglaDeJugador('SMF', null), 'VOL');
  assert.equal(P.siglaDeJugador('WG', undefined), 'EX');
  assert.equal(P.siglaDeJugador('WB', 'A'), 'LAT');
  assert.equal(P.siglaDeJugador('SB', null), 'CAR');
});

test('equivalencia: el caso de Jimbo no da falso aviso (CIZ/CDR de VOL, CCD de MCD)', () => {
  assert.equal(P.esCasillaEquivalente('CIZ', 'SMF', null), true);   // Chino Rios sin lado
  assert.equal(P.esCasillaEquivalente('CDR', 'SMF', 'D'), true);    // Chiqui Tapia, lado derecho
  assert.equal(P.esCasillaEquivalente('CCD', 'DMF', null), true);   // $Harureadytoon
  assert.equal(P.esCasillaEquivalente('DI', 'WB', 'I'), true);
  assert.equal(P.esCasillaEquivalente('EI', 'WG', null), true);
  assert.equal(P.esCasillaEquivalente('ED', 'WG', null), true);
});

test('equivalencia: un jugador fuera de su casilla SI se marca (Keegan DC en SD)', () => {
  assert.equal(P.esCasillaEquivalente('SD', 'CF', null), false);
  assert.equal(P.esCasillaEquivalente('CC', 'SMF', 'I'), false);    // volante izquierdo en casilla central
  assert.equal(P.esCasillaEquivalente('CDR', 'SMF', 'I'), false);   // volante izquierdo en casilla derecha
  assert.equal(P.esCasillaEquivalente('CT', 'GK', 'D'), false);
});

test('posicion principal desconocida: no hay equivalencias y se muestra tal cual', () => {
  assert.deepEqual(P.casillasDeJugador('XX', 'D'), []);
  assert.equal(P.siglaDeJugador('XX', 'D'), 'XX');
  assert.equal(P.esCasillaEquivalente('CT', 'XX', 'D'), false);
});

test('la tabla de casillas cubre todas las principales de PES usadas en el juego', () => {
  const pes = ['GK', 'CB', 'CWP', 'SB', 'WB', 'DMF', 'CMF', 'AMF', 'SMF', 'WG', 'SS', 'CF'];
  for (const c of pes) assert.ok(P.casillasDeJugador(c, 'D').length > 0, c + ' tiene al menos una casilla');
});
