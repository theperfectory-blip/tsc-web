/* FV41 — arrastrar un punto en la cancha no abre la ficha del jugador.
   1. El listener pointermove del arrastre no asigna D.ver.
   2. soltar (ni registrarMovimiento / moverACasilla) no asigna D.ver.
   3. FV52B: tocarBanca selecciona la fila con D.banca y no abre ni toca D.ver.

   Lee el código fuente, como test-fv36-mejoras.

   node tools/test-fv41-arrastre-sin-ficha.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

/* Bloque de nivel superior: desde el texto dado hasta el `}` de columna 0. */
function bloque(inicio){
  const a = js.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = js.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return js.slice(a, b + 3);
}

/* Listener pointermove del arrastre de puntos. */
const iniArrastre = js.indexOf("document.addEventListener('pointermove', function(e){\n    if (!_arrastre)");
assert.ok(iniArrastre >= 0, 'existe el listener pointermove del arrastre');
const finArrastre = js.indexOf('\n  });', iniArrastre);
assert.ok(finArrastre > iniArrastre, 'cierra el listener pointermove del arrastre');
const bloquePointermove = js.slice(iniArrastre, finArrastre);

/* 1. pointermove no asigna D.ver (salvo dejarlo en null). */
assert.doesNotMatch(bloquePointermove, /D\.ver\s*=(?!\s*null\s*;)/,
  'FV41 · el pointermove del arrastre no asigna D.ver a un jugador');
assert.match(bloquePointermove, /D\.ver\s*=\s*null\s*;/,
  'FV41 · el pointermove del arrastre deja D.ver = null');
assert.match(bloquePointermove, /D\.sel\s*=\s*_arrastre\.casilla\s*;/,
  'FV41 · el pointermove sigue marcando el punto con D.sel');

/* 2. soltar no asigna D.ver. */
const iniSoltar = js.indexOf('const soltar = function(){');
assert.ok(iniSoltar >= 0, 'existe soltar');
const finSoltar = js.indexOf('\n  };', iniSoltar);
assert.ok(finSoltar > iniSoltar, 'cierra soltar');
const bloqueSoltar = js.slice(iniSoltar, finSoltar);
assert.doesNotMatch(bloqueSoltar, /D\.ver\s*=/, 'FV41 · soltar no asigna D.ver');

assert.doesNotMatch(bloque('function registrarMovimiento('), /D\.ver\s*=/,
  'FV41 · registrarMovimiento no asigna D.ver');
assert.doesNotMatch(bloque('function moverACasilla('), /D\.ver\s*=/,
  'FV41 · moverACasilla no asigna D.ver');

/* 3. tocarBanca selecciona la fila (D.banca) y no abre ficha (D.ver). */
const banca = bloque('function tocarBanca(');
assert.match(banca, /D\.banca\s*=\s*indice\s*;/, 'FV52B · tocarBanca selecciona la fila con D.banca');
assert.doesNotMatch(banca, /D\.ver\s*=\s*indice/, 'FV52B · tocarBanca ya no abre la ficha del jugador');

console.log('FV41 · test-fv41-arrastre-sin-ficha: todo OK');
