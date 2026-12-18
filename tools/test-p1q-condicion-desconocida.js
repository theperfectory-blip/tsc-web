/* P1Q · el estado desconocido comparte el chip de condición y aparece en las fichas programadas. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'tsc-src/js/formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'tsc-src/css/formacion-vivo.css'), 'utf8');
const block = (start, end) => {
  const a = js.indexOf(start);
  const b = js.indexOf(end, a + 1);
  assert.ok(a >= 0 && b > a, 'bloque encontrado: ' + start);
  return js.slice(a, b);
};

const unknownFn = block('function condDesconocidaHTML(', '\n/* FV24D: flechas de estado.');
const previewFn = block('function previewCapaHTML(', '\nfunction refrescarCancha(');
const helpersFn = block('function previewSlot(', 'function puntosCanchaHTML(');
const autoFn = block('function autoCapaHTML(', '\n/* Texto de una línea del motivo');
const svgQuestion = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.4-1.8 3.2"/><path d="M12 17.5h.01"/></svg>';
const ctx = {
  D: {}, window: {},
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  esProgramado: () => ctx.programado,
  enPartido: () => false,
  condMini: (c, pos) => '<span class="fv-dotcond c' + c + '" style="' + pos + '"></span>',
  util: () => ({ pctX: (x) => x, pctY: (_x, y) => y }),
  jugadorDe: (m, i) => ({ dorsal: String(i + 1) }),
  dorsalTexto: (j) => j.dorsal,
  flechaHTML: () => '',
  PES5_PLANTILLA: { flechaDefensaHTML: () => '' },
  programado: true,
};
vm.createContext(ctx);
vm.runInContext(unknownFn + previewFn + helpersFn + autoFn + `
  this.condDesconocidaHTML = condDesconocidaHTML;
  this.previewCapaHTML = previewCapaHTML;
  this.autoCapaHTML = autoCapaHTML;
`, ctx);

const chipCancha = ctx.condDesconocidaHTML('left:10%;top:20%', 3, true);
assert.match(chipCancha, /class="fv-dotcond fv-cond-desconocida" data-fvcond="3"/,
  'P1Q · incógnita usa la misma clase base del chip que la flecha y la casilla FV42');
assert.match(chipCancha, /<svg viewBox="0 0 24 24" aria-hidden="true"><path/,
  'P1Q · la incógnita usa un SVG inline');
assert.equal((chipCancha.match(/<path /g) || []).length, 2, 'P1Q · el signo de pregunta se dibuja con trazos SVG');
const chipLista = ctx.condDesconocidaHTML('', null, false);
assert.match(chipLista, /class="fv-cond fv-cond-desconocida"/, 'P1Q · el plantel conserva la clase base del cuadrito de condición');

assert.match(css, /--fv-cond-g:#7C8696;/, 'P1Q · el color gris usa el token compartido');
assert.match(css, /\.fv-root \.fv-cond-desconocida\{background:var\(--fv-cond-g\);color:#fff;\}/,
  'P1Q · el chip desconocido es gris con signo blanco');
assert.match(css, /\.fv-root \.fv-cond-desconocida svg\{stroke:currentColor;\}/,
  'P1Q · el signo usa stroke currentColor');

const modelo = () => ({
  slots: Array.from({ length: 11 }, (_, i) => ({ x: i + 10, y: i + 20, prof: 1, act: null })),
  orden: Array.from({ length: 11 }, (_, i) => i),
  cond: Array.from({ length: 11 }, (_, i) => i % 5),
  sem: [],
});
const drawVariant = (mode) => {
  ctx.programado = mode === 'programado';
  const m = modelo();
  ctx.D.prev = { tipo: 'variante', puntos: m.slots.map((s, i) => ({ x: s.x, y: s.y, dorsal: String(i + 1), cond: m.cond[i] })) };
  return ctx.previewCapaHTML(m, false);
};
const unknownVariant = drawVariant('programado');
assert.equal((unknownVariant.match(/class="fv-dotcond fv-cond-desconocida"/g) || []).length, 11,
  'P1Q · Alineación y variantes muestran el chip desconocido en cada ficha');
assert.equal((drawVariant('vivo').match(/class="fv-dotcond c\d"/g) || []).length, 11,
  'P1Q · en vivo las fichas mantienen las flechas de condición conocidas');
assert.equal((drawVariant('defecto').match(/class="fv-dotcond c\d"/g) || []).length, 11,
  'P1Q · Por defecto mantiene las condiciones conocidas que ya tenga');

ctx.programado = true;
const mRapida = modelo();
ctx.D.prev = { tipo: 'rapida', plan: { profundidad: Object.fromEntries(mRapida.slots.map((s, i) => [i, s.prof + 2])), actitud: {}, flechas: {} } };
const quick = ctx.previewCapaHTML(mRapida, false);
assert.equal((quick.match(/class="fv-dotcond fv-cond-desconocida"/g) || []).length, 11,
  'P1Q · Config. rápida muestra el chip en las fichas desplazadas');

ctx.D.menu = 'alineacion';
ctx.D.auto = { fase: 'vista', cambios: [], marcados: [] };
const auto = ctx.autoCapaHTML(modelo(), false);
assert.equal((auto.match(/class="fv-dotcond fv-cond-desconocida"/g) || []).length, 11,
  'P1Q · Alineación automática conserva el chip desconocido en las fichas doradas');

console.log('OK P1Q · chip desconocido gris/blanco sobre el mismo chip de condición, FV42 y fichas programadas; vivo/Por defecto conservados');
