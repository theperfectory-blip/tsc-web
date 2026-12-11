'use strict';
/* CLUBES-VINC: validar la lista de clubes vinculados de un presidente y las etiquetas por relación.
   Lógica pura de tsc-src/js/clubes-vinc.js. Fixtures INVENTADOS.
   Correr: node tools/test-clubes-vinc.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const CV = require('../tsc-src/js/clubes-vinc.js');

test('normalizar: descarta entradas inválidas y repetidas, conserva el orden', () => {
  const sucia = [
    { teamId: 10, relacion: 'ex' },
    { teamId: '11', relacion: 'preside' },        // número en texto: se acepta
    { teamId: 10, relacion: 'preside' },          // repetido: gana la primera
    { teamId: 0, relacion: 'ex' },                // teamId no válido
    { teamId: 12, relacion: 'otra' },             // relación desconocida
    null,
    { teamId: 13 },
  ];
  assert.deepEqual(CV.normalizar(sucia), [{ teamId: 10, relacion: 'ex' }, { teamId: 11, relacion: 'preside' }]);
  assert.deepEqual(CV.normalizar(null), []);
  assert.deepEqual(CV.normalizar('no es lista'), []);
});

test('normalizar: como mucho 5 clubes', () => {
  const seis = [1, 2, 3, 4, 5, 6].map(id => ({ teamId: id, relacion: 'ex' }));
  assert.equal(CV.normalizar(seis).length, 5);
});

test('agregar: un club nuevo con relación válida', () => {
  const r = CV.agregar([], 20, 'preside', 61);
  assert.equal(r.ok, true);
  assert.deepEqual(r.lista, [{ teamId: 20, relacion: 'preside' }]);
  assert.equal(r.motivo, null);
});

test('agregar: no deja vincular el equipo activo, ni repetidos, ni relación inventada', () => {
  assert.equal(CV.agregar([], 61, 'ex', 61).ok, false);                                  // equipo activo
  const repetido = CV.agregar([{ teamId: 20, relacion: 'ex' }], 20, 'preside', 61);
  assert.equal(repetido.ok, false);
  assert.match(repetido.motivo, /ya está vinculado/);
  assert.equal(CV.agregar([], 20, 'presidente', 61).ok, false);                           // no es 'ex' ni 'preside'
  assert.equal(CV.agregar([], null, 'ex', 61).ok, false);                                 // sin club
});

test('agregar: no pasa del máximo y no cambia la lista original', () => {
  const llena = [1, 2, 3, 4, 5].map(id => ({ teamId: id, relacion: 'ex' }));
  const r = CV.agregar(llena, 9, 'ex', 61);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /Solo se pueden vincular 5/);
  assert.equal(llena.length, 5);
  const original = [{ teamId: 20, relacion: 'ex' }];
  CV.agregar(original, 21, 'preside', 61);
  assert.deepEqual(original, [{ teamId: 20, relacion: 'ex' }]);
});

test('quitar: saca el club por teamId y deja el resto', () => {
  const lista = [{ teamId: 20, relacion: 'ex' }, { teamId: 21, relacion: 'preside' }];
  assert.deepEqual(CV.quitar(lista, 20), [{ teamId: 21, relacion: 'preside' }]);
  assert.deepEqual(CV.quitar(lista, '21'), [{ teamId: 20, relacion: 'ex' }]);
  assert.deepEqual(CV.quitar(lista, 99), lista);
});

test('relacionDe: devuelve la relación o null si no está vinculado', () => {
  const lista = [{ teamId: 20, relacion: 'ex' }];
  assert.equal(CV.relacionDe(lista, 20), 'ex');
  assert.equal(CV.relacionDe(lista, '20'), 'ex');
  assert.equal(CV.relacionDe(lista, 21), null);
});

test('etiquetas: admin («Expresidente», «También preside») y píldora del perfil en mayúsculas', () => {
  assert.equal(CV.etiquetaRelacion('ex'), 'Expresidente');
  assert.equal(CV.etiquetaRelacion('preside'), 'También preside');
  assert.equal(CV.pillRelacion('ex'), 'EXPRESIDENTE');
  assert.equal(CV.pillRelacion('preside'), 'TAMBIÉN PRESIDE');
  assert.equal(CV.etiquetaRelacion('x'), '');
  assert.equal(CV.pillRelacion(undefined), '');
});
