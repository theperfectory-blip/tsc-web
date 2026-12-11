'use strict';
/* SIGLAS-1: tabla de equivalencias entre la posicion principal del jugador (codigos de PES) y las siglas de
   casilla del juego. Es la misma funcion para la lista de titulares, la banca y el gris de «posicion principal».
   DI/DD = desglose de CA (carrilero, codigo SB). DLI/DLD = desglose de LA (lateral, codigo WB).
   Correr: node tools/test-siglas-casilla.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../tsc-src/js/pes5-plantilla.js');

test('tabla oficial de siglas del juego (medida en la 2.8, FV28): fuente unica', () => {
  assert.deepEqual(P.SIGLA_JUEGO, {
    GK: 'PT', CB: 'CT', CWP: 'LIB', SB: 'CA', WB: 'LA', DMF: 'CCD', CMF: 'CC',
    AMF: 'MP', SMF: 'VOL', WG: 'EX', SS: 'SD', CF: 'DC',
  });
});

test('principales sin lado: sigla del juego', () => {
  assert.equal(P.siglaDeJugador('GK', 'D'), 'PT');
  assert.equal(P.siglaDeJugador('CB', 'I'), 'CT');
  assert.equal(P.siglaDeJugador('CWP', null), 'LIB');
  assert.equal(P.siglaDeJugador('DMF', 'A'), 'CCD');
  assert.equal(P.siglaDeJugador('CMF', 'D'), 'CC');
  assert.equal(P.siglaDeJugador('AMF', null), 'MP');
  assert.equal(P.siglaDeJugador('SS', null), 'SD');
  assert.equal(P.siglaDeJugador('CF', 'I'), 'DC');
});

test('bandas con lado: WB = lateral (DLI/DLD), SB = carrilero (DI/DD), SMF = CIZ/CDR, WG = EI/ED', () => {
  assert.equal(P.siglaDeJugador('WB', 'I'), 'DLI');
  assert.equal(P.siglaDeJugador('WB', 'D'), 'DLD');
  assert.equal(P.siglaDeJugador('SB', 'I'), 'DI');
  assert.equal(P.siglaDeJugador('SB', 'D'), 'DD');
  assert.equal(P.siglaDeJugador('SMF', 'I'), 'CIZ');
  assert.equal(P.siglaDeJugador('SMF', 'D'), 'CDR');
  assert.equal(P.siglaDeJugador('WG', 'I'), 'EI');
  assert.equal(P.siglaDeJugador('WG', 'D'), 'ED');
});

test('bandas sin lado (A o nada): sigla del juego, sin inventar lado (LA, CA, VOL, EX)', () => {
  assert.equal(P.siglaDeJugador('SMF', 'A'), 'VOL');
  assert.equal(P.siglaDeJugador('SMF', null), 'VOL');
  assert.equal(P.siglaDeJugador('WG', undefined), 'EX');
  assert.equal(P.siglaDeJugador('WB', 'A'), 'LA');
  assert.equal(P.siglaDeJugador('SB', null), 'CA');
});

test('casillas de cada banda sin lado: WB = DLI/DLD, SB = DI/DD', () => {
  assert.deepEqual(P.casillasDeJugador('WB', null), ['DLI', 'DLD']);
  assert.deepEqual(P.casillasDeJugador('SB', null), ['DI', 'DD']);
});

test('equivalencia: el caso de Jimbo no da falso aviso (CIZ/CDR de VOL, CCD de MCD, EI/ED de EX)', () => {
  assert.equal(P.esCasillaEquivalente('CIZ', 'SMF', null), true);   // Chino Rios sin lado
  assert.equal(P.esCasillaEquivalente('CDR', 'SMF', 'D'), true);    // Chiqui Tapia, lado derecho
  assert.equal(P.esCasillaEquivalente('CCD', 'DMF', null), true);   // $Harureadytoon
  assert.equal(P.esCasillaEquivalente('EI', 'WG', null), true);
  assert.equal(P.esCasillaEquivalente('ED', 'WG', null), true);
});

test('equivalencia: WB y SB son posiciones distintas (DLI/DLD no es DI/DD)', () => {
  assert.equal(P.esCasillaEquivalente('DLI', 'WB', 'I'), true);     // lateral en su casilla
  assert.equal(P.esCasillaEquivalente('DI', 'WB', 'I'), false);     // lateral en casilla de carrilero: gris
  assert.equal(P.esCasillaEquivalente('DI', 'SB', 'I'), true);      // carrilero en su casilla
  assert.equal(P.esCasillaEquivalente('DLI', 'SB', 'I'), false);    // carrilero en casilla de lateral: gris
  assert.equal(P.esCasillaEquivalente('DLD', 'WB', null), true);
  assert.equal(P.esCasillaEquivalente('DI', 'WB', null), false);
});

test('equivalencia: una posicion SECUNDARIA marcada habilita sus casillas; sin marcar, no', () => {
  assert.equal(P.esCasillaEquivalente('DI', 'WB', 'I', { SB: true }), true);   // lateral con carrilero como secundaria
  assert.equal(P.esCasillaEquivalente('DI', 'WB', 'I', { SB: false }), false);
  assert.equal(P.esCasillaEquivalente('DI', 'WB', 'I', {}), false);
  assert.equal(P.esCasillaEquivalente('DLI', 'WB', 'I', { SB: true }), true); // la principal sigue valiendo
  assert.equal(P.esCasillaEquivalente('CC', 'CMF', 'D', { AMF: true }), true);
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
