/* FV49 (punto 11) — Líbero en Ajustes equipo con el mismo control ‹ valor › que
   las demás filas, recorriendo solo los CT/LIB habilitados del equipo.

   node tools/test-fv49-libero.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = fin ? vivo.indexOf(fin, a + 1) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + (fin ? 0 : 3));
}

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escA = esc;

/* ---------- HTML de Ajustes equipo ---------- */
const ctxHTML = {
  AJUSTES: [
    ['nivel', 'nivelAtaqueDefensa', 'Nivel', ['Manual', 'Auto def.', 'Normal', 'Auto atq.']],
    ['sistema', 'sistemaDefensivo', 'Sistema defensivo', ['Normal', 'Líbero', 'Defensa en línea']],
    ['linea', 'lineaDefensiva', 'Línea', ['A', 'B', 'C']],
    ['presion', 'zonaPresion', 'Presión', ['A', 'B', 'C']],
    ['offside', 'fueraDeJuego', 'Fuera de juego', ['A', 'B', 'C']],
    ['contra', 'contraataque', 'Contraataque', ['A', 'B', 'C']],
  ],
  ICONO: { prev: '<svg class="prev"></svg>', next: '<svg class="next"></svg>' },
  D: { mio: null },
  esc, escA,
  nombreDe: (m, idx) => m.nombres[idx],
};
ctxHTML.window = ctxHTML;
vm.createContext(ctxHTML);
vm.runInContext([
  bloque('function cicloHTML(', 'function ajustesHTML('),
  bloque('function ajustesHTML(', 'function estrategiaHTML('),
].join('\n') + '\nthis.ajustesHTML = ajustesHTML;', ctxHTML);

const m = {
  aj: { nivel: 2, sistema: 1, linea: 1, presion: 2, offside: 0, contra: 1, libero: 3 },
  slots: [{ pos: 'PT' }, { pos: 'CT' }, { pos: 'CC' }, { pos: 'CT' }, { pos: 'LIB' }, { pos: 'DI' }],
  orden: [0, 1, 2, 3, 4, 5],
  nombres: ['Portero', 'Samuel', 'Medio', 'Leonardo', 'Líbero Dos', 'Lateral'],
};
ctxHTML.D.mio = m;
let html = ctxHTML.ajustesHTML();
assert.doesNotMatch(html, /<select/, 'FV49 · Líbero ya no usa <select>');
assert.doesNotMatch(html, /data-onchange="fvLibero/, 'FV49 · sin desplegable de Líbero');
assert.match(html, /<div class="fv-linea fv-fila-ajuste fv-fila-libero"><span class="fv-etq">Líbero<\/span><span class="fv-leader" aria-hidden="true"><\/span><span class="fv-ciclo">/,
  'FV49 · Líbero usa la fila compacta con el control ‹ valor ›');
assert.match(html, /<button type="button" aria-label="Líbero anterior" data-onclick="fvCiclo\(this\)" data-g="libero" data-d="-1"><svg class="prev"><\/svg><\/button>/,
  'FV49 · flecha anterior de Líbero con fvCiclo');
assert.match(html, /<output>Leonardo<\/output>/, 'FV49 · muestra el Líbero actual');
assert.match(html, /<button type="button" aria-label="Líbero siguiente" data-onclick="fvCiclo\(this\)" data-g="libero" data-d="1"><svg class="next"><\/svg><\/button>/,
  'FV49 · flecha siguiente de Líbero con fvCiclo');
assert.doesNotMatch(html, /data-g="libero"[^>]*disabled/, 'FV49 · con CT habilitados las flechas están activas');
assert.match(html, /Solo con sistema Líbero\. Tiene que ser un CT titular\./, 'FV49 · conserva la nota');

// Sin CT/LIB habilitados: un solo botón deshabilitado y «Sin CT titular».
m.aj.libero = 1; m.slots = [{ pos: 'PT' }, { pos: 'CC' }, { pos: 'DI' }];
html = ctxHTML.ajustesHTML();
assert.match(html, /<output>Sin CT titular<\/output>/, 'FV49 · sin CT habilitados muestra «Sin CT titular»');
assert.equal((html.match(/data-g="libero"[^>]*disabled/g) || []).length, 2, 'FV49 · sin CT habilitados ambas flechas quedan deshabilitadas');

// Sin sistema Líbero no aparece la fila.
m.aj.sistema = 0;
assert.doesNotMatch(ctxHTML.ajustesHTML(), /fvLibero|data-g="libero"/, 'FV49 · sin sistema Líbero no se ofrece el control');

/* ---------- handler: recorre solo CT/LIB ---------- */
{
  const pedidos = [];
  const D = { mio: null };
  const ctx = {
    D,
    puedeEditar: () => true,
    nombreDe: (mm, idx) => 'J' + idx,
    pedir: (txt, undo, ops, clave, valor, antes) => pedidos.push({ txt, ops, clave, valor, antes }),
    pintar: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function fvLibero(', 'function fvEstrategiaCiclo('),
    bloque('function fvCiclo(', 'function fvAjuste('),
  ].join('\n') + '\nthis.T = { fvCiclo, fvLiberoCiclo };', ctx);
  const T = ctx.T;
  const slots = [{ pos: 'PT' }, { pos: 'CT' }, { pos: 'CC' }, { pos: 'CT' }, { pos: 'LIB' }, { pos: 'DI' }];
  D.mio = { slots, orden: slots.map((_, i) => i), aj: { libero: 1 } };
  // Siguiente desde 1 → salta CC (2) y cae en CT (3).
  T.fvCiclo({ dataset: { g: 'libero', d: '1' } });
  assert.equal(D.mio.aj.libero, 3, 'FV49 · la flecha siguiente salta las casillas que no son CT/LIB');
  assert.equal(pedidos.length, 1, 'FV49 · un pedido por paso');
  assert.equal(JSON.stringify(pedidos[0].ops), JSON.stringify([{ op: 'campo', nombre: 'libero', valor: 3 }]), 'FV49 · escribe el campo libero');
  assert.equal(pedidos[0].clave, 'libero', 'FV49 · comparte la clave de deshacer libero');
  // Siguiente desde 3 → LIB (4).
  T.fvCiclo({ dataset: { g: 'libero', d: '1' } });
  assert.equal(D.mio.aj.libero, 4, 'FV49 · incluye el LIB habilitado');
  // Siguiente desde 4 → vuelve al primero (1), sin pasar por POR/CC/DI.
  T.fvCiclo({ dataset: { g: 'libero', d: '1' } });
  assert.equal(D.mio.aj.libero, 1, 'FV49 · al final vuelve al primer CT habilitado');
  // Anterior desde 1 → 4 (envuelve).
  T.fvCiclo({ dataset: { g: 'libero', d: '-1' } });
  assert.equal(D.mio.aj.libero, 4, 'FV49 · la flecha anterior envuelve por el otro extremo');
  // Si el libero actual no es CT/LIB, la primera flecha entra por el primero.
  D.mio.aj.libero = 5;
  T.fvCiclo({ dataset: { g: 'libero', d: '1' } });
  assert.equal(D.mio.aj.libero, 1, 'FV49 · desde una casilla no habilitada arranca por el primer CT');
  // Sin CT/LIB habilitados no pide nada.
  D.mio.slots = [{ pos: 'PT' }, { pos: 'CC' }];
  D.mio.aj.libero = 1;
  const antes = pedidos.length;
  T.fvCiclo({ dataset: { g: 'libero', d: '1' } });
  assert.equal(pedidos.length, antes, 'FV49 · sin CT habilitados la flecha no manda pedidos');
}

console.log('FV49 · Líbero con control ‹ valor › recorriendo solo CT habilitados: OK');
