'use strict';
/* CLUBES-VINC: lista de clubes vinculados de un presidente. Todos son de EXPRESIDENTE; una entrada vieja con
   relacion 'preside' se lee como expresidente. Lógica pura de tsc-src/js/clubes-vinc.js. Fixtures INVENTADOS.
   Correr: node tools/test-clubes-vinc.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const CV = require('../tsc-src/js/clubes-vinc.js');

test('normalizar: descarta entradas inválidas y repetidas, conserva el orden, siempre relacion ex', () => {
  const sucia = [
    { teamId: 10, relacion: 'ex' },
    { teamId: '11', relacion: 'ex' },             // número en texto: se acepta
    { teamId: 10, relacion: 'ex' },               // repetido: gana la primera
    { teamId: 0, relacion: 'ex' },                // teamId no válido
    { teamId: 12, relacion: 'otra' },             // relación desconocida
    null,
    { teamId: 13 },
  ];
  assert.deepEqual(CV.normalizar(sucia), [{ teamId: 10, relacion: 'ex' }, { teamId: 11, relacion: 'ex' }]);
  assert.deepEqual(CV.normalizar(null), []);
  assert.deepEqual(CV.normalizar('no es lista'), []);
});

test('normalizar: una entrada vieja con relacion preside se lee como expresidente (sin migrar)', () => {
  assert.deepEqual(CV.normalizar([{ teamId: 10, relacion: 'preside' }]), [{ teamId: 10, relacion: 'ex' }]);
  assert.equal(CV.etiquetaRelacion('preside'), 'Expresidente');
  assert.equal(CV.pillRelacion('preside'), 'EXPRESIDENTE');
  assert.equal(CV.etiquetaCorta('preside'), 'Ex');
});

test('normalizar: como mucho 5 clubes', () => {
  const seis = [1, 2, 3, 4, 5, 6].map(id => ({ teamId: id, relacion: 'ex' }));
  assert.equal(CV.normalizar(seis).length, 5);
});

test('agregar: un club nuevo, siempre como expresidente (solo se elige el equipo)', () => {
  const r = CV.agregar([], 20, 61);
  assert.equal(r.ok, true);
  assert.deepEqual(r.lista, [{ teamId: 20, relacion: 'ex' }]);
  assert.equal(r.motivo, null);
});

test('agregar: no deja vincular el equipo activo, ni repetidos, ni un club sin id', () => {
  assert.equal(CV.agregar([], 61, 61).ok, false);                                   // equipo activo
  const repetido = CV.agregar([{ teamId: 20, relacion: 'ex' }], 20, 61);
  assert.equal(repetido.ok, false);
  assert.match(repetido.motivo, /ya está vinculado/);
  assert.equal(CV.agregar([], null, 61).ok, false);                                  // sin club
  assert.equal(CV.agregar([], 0, 61).ok, false);
});

test('agregar: no pasa del máximo y no cambia la lista original', () => {
  const llena = [1, 2, 3, 4, 5].map(id => ({ teamId: id, relacion: 'ex' }));
  const r = CV.agregar(llena, 9, 61);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /Solo se pueden vincular 5/);
  assert.equal(llena.length, 5);
  const original = [{ teamId: 20, relacion: 'ex' }];
  CV.agregar(original, 21, 61);
  assert.deepEqual(original, [{ teamId: 20, relacion: 'ex' }]);
});

test('quitar: saca el club por teamId y deja el resto', () => {
  const lista = [{ teamId: 20, relacion: 'ex' }, { teamId: 21, relacion: 'ex' }];
  assert.deepEqual(CV.quitar(lista, 20), [{ teamId: 21, relacion: 'ex' }]);
  assert.deepEqual(CV.quitar(lista, '21'), [{ teamId: 20, relacion: 'ex' }]);
  assert.deepEqual(CV.quitar(lista, 99), lista);
});

test('estaVinculado: true si está en la lista, también con teamId en texto', () => {
  const lista = [{ teamId: 20, relacion: 'ex' }];
  assert.equal(CV.estaVinculado(lista, 20), true);
  assert.equal(CV.estaVinculado(lista, '20'), true);
  assert.equal(CV.estaVinculado(lista, 21), false);
  assert.equal(CV.estaVinculado(null, 20), false);
});

test('etiquetas: chips del admin «Ex»; perfil «Expresidente» y píldora «EXPRESIDENTE»', () => {
  assert.equal(CV.etiquetaCorta('ex'), 'Ex');
  assert.equal(CV.etiquetaRelacion('ex'), 'Expresidente');
  assert.equal(CV.pillRelacion('ex'), 'EXPRESIDENTE');
  assert.equal(CV.etiquetaRelacion('x'), '');
  assert.equal(CV.pillRelacion(undefined), '');
  assert.deepEqual(CV.RELACION, 'ex');
});

test('marcarActivo: el club nuevo sale de los ex y el activo anterior entra como ex', () => {
  const lista = [{ teamId: 20, relacion: 'ex' }, { teamId: 21, relacion: 'ex' }];
  const r = CV.marcarActivo(lista, 20, 61);
  assert.equal(r.ok, true);
  assert.equal(r.teamId, 20);
  assert.deepEqual(r.clubesVinculados, [{ teamId: 21, relacion: 'ex' }, { teamId: 61, relacion: 'ex' }]);
});

test('marcarActivo: sin activo anterior no agrega nada; si el nuevo no estaba en la lista, tampoco sale de ella', () => {
  const r = CV.marcarActivo([{ teamId: 21, relacion: 'ex' }], 30, null);
  assert.equal(r.teamId, 30);
  assert.deepEqual(r.clubesVinculados, [{ teamId: 21, relacion: 'ex' }]);
});

test('marcarActivo: con la lista llena no puede dejar entrar al activo anterior', () => {
  const llena = [1, 2, 3, 4, 5].map(id => ({ teamId: id, relacion: 'ex' }));
  const r = CV.marcarActivo(llena, 9, 61);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /Solo se pueden vincular 5/);
  // si el nuevo ya estaba en la lista, al salir queda lugar para el activo anterior
  const r2 = CV.marcarActivo(llena, 5, 61);
  assert.equal(r2.ok, true);
  assert.equal(r2.clubesVinculados.length, 5);
});

test('marcarActivo: sin id no hace nada', () => {
  assert.equal(CV.marcarActivo([], null, 61).ok, false);
});

test('alAgregar: sin club activo, el agregado pasa a ser el activo', () => {
  const r = CV.alAgregar([{ teamId: 20, relacion: 'ex' }], 20, null);
  assert.equal(r.ok, true);
  assert.equal(r.teamId, 20);
  assert.deepEqual(r.clubesVinculados, []);
});

test('alAgregar: con club activo, el agregado entra como expresidente', () => {
  const r = CV.alAgregar([], 20, 61);
  assert.equal(r.ok, true);
  assert.equal(r.teamId, null);
  assert.deepEqual(r.clubesVinculados, [{ teamId: 20, relacion: 'ex' }]);
});

test('alAgregar: no deja agregar el activo, ni repetidos', () => {
  assert.equal(CV.alAgregar([], 61, 61).ok, false);
  assert.equal(CV.alAgregar([{ teamId: 20, relacion: 'ex' }], 20, 61).ok, false);
});
