/* FV46A — Config. rápida con fichas como en Alineación:
   - los puntos reales de quienes cambian de posición se atenúan (is-dim-prev);
   - los que no cambian quedan normales;
   - las posiciones nuevas se dibujan como .fv-prev-prof.fv-prev-ficha con
     dorsal y flecha de condición;
   - al quitar el cursor (limpiarPreview) todo vuelve a la normalidad.

   Usa bloques reales de formacion-vivo.js con stubs mínimos, como test-fv42.

   node tools/test-fv46a-rapida-fichas.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  const b = vivo.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return vivo.slice(a, b);
}

const CODIGO = [
  bloque('const TEXTO_COND', '/* Las 8 flechas de ataque'),
  bloque('function condIcono(', 'function condicionesDeEquipos('),
  bloque('function previewSlot(', 'function puntosCanchaHTML('),
  bloque('function previewCapaHTML(', 'function refrescarCancha('),
  bloque('function puntosCanchaHTML(', 'function canchaHTML('),
  bloque('function previewDe(', 'function enganchar('),
].join('\n');

let refrescos = 0;
const D = {
  mio: null, variantes: null, esqSel: null, varSel: null, menu: null, prev: null,
  sel: null, banca: null, ver: null, cmp: null, indSlot: null, menuNivel: null,
  order: [], sent: [], auto: null, ladoMio: 'local', aj: {}, canchaFirma: null,
  arrastrado: false, rival: null, pedidoAbierto: false, aplicando: false, msg: null,
  capa: 'estado',
};
const jugadorDe = (m, indice) => (indice == null ? null : { dorsal: Number(indice) + 1 });
const dorsalTexto = (j) => (j && j.dorsal != null ? String(j.dorsal) : '');
const ctx = {
  console, JSON, Map, Set, Number, String, Math, Object, Array, Promise, Error, Infinity,
  D,
  esProgramado: () => false,
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
  jugadorDe: jugadorDe,
  dorsalTexto: dorsalTexto,
  nombreDe: (m, idx) => 'Jugador ' + idx,
  util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
  puedeEditar: () => true,
  refrescarCancha: () => { refrescos++; },
  PRESETS: [{ id: 'p1', nombre: 'Opción 1' }],
  reglaRapidaCompleta: () => ({ id: 'p1', nombre: 'Opción 1', profundidad: { 1: 20, 2: 25 }, flechas: {}, actitud: {} }),
  msg: () => {},
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(CODIGO + '\nthis.api = { condMini: condMini, previewCapaHTML: previewCapaHTML, puntosCanchaHTML: puntosCanchaHTML, previewDe: previewDe, limpiarPreview: limpiarPreview };', ctx);
const A = ctx.api;

function modelo(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    const x = 10 + i * 3;
    slots.push({
      x: x, y: 20 + i * 2, pos: i === 0 ? 'PT' : 'CC', prof: x, lat: 6,
      act: 1, mark: 0, flechas: [],
    });
  }
  const cond = new Array(32).fill(null);
  cond[0] = 0; cond[1] = 0; cond[2] = 5;
  const sem = new Array(32).fill(null);
  return { slots: slots, orden: slots.map((s, i) => i), cond: cond, sem: sem, nombres: {}, jugadores: {} };
}

function tagDe(html, slot){
  const re = new RegExp('<(?:button|span)[^>]*data-(?:slot|fvslot)="' + slot + '"[^>]*>', 'g');
  const tags = html.match(re) || [];
  return tags.join('\n');
}

/* ---------- 1. vista previa: fichas doradas con dorsal y condición ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = 'rapida'; D.capa = 'estado';
  D.prev = { tipo: 'rapida', plan: { profundidad: { 0: 10, 1: 20, 2: 25 }, flechas: {}, actitud: {} } };
  const html = A.previewCapaHTML(m, false);
  assert.equal((html.match(/fv-prev-ficha/g) || []).length, 2, 'FV46A · una ficha por cada posición que cambia');
  assert.equal((html.match(/fv-prev-prof/g) || []).length, 2, 'FV46A · el círculo punteado viejo se reemplazó por la ficha');
  assert.match(html, /<span class="fv-prev-prof fv-prev-ficha" style="left:20%;top:22%"><span class="fv-prev-num">2<\/span><\/span><span class="fv-dotcond c0" data-fvcond="1" style="left:20%;top:22%"/,
    'FV46A/FV53B2 · la ficha nueva lleva dorsal, flecha de condición y su casilla');
  assert.match(html, /<span class="fv-prev-prof fv-prev-ficha" style="left:25%;top:24%"><span class="fv-prev-num">3<\/span><\/span><span class="fv-dotcond c6" data-fvcond="2" style="left:25%;top:24%" title="Estado: Vuelve de lesión"/,
    'FV46A/FV53B2 · la flecha de vuelta de lesión también va en la ficha de la casilla que cambia');
  assert.equal((html.match(/fv-dotcond/g) || []).length, 2, 'FV46A · la ficha sin condición no inventa flecha');
  assert.doesNotMatch(html, /style="left:10%;top:20%"/, 'FV46A · la casilla que no cambia no recibe ficha encima');
}

/* ---------- 2. puntos reales: atenuados solo los que cambian ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = 'rapida'; D.capa = 'estado';
  D.prev = { tipo: 'rapida', plan: { profundidad: { 0: 10, 1: 20, 2: 25 }, flechas: {}, actitud: {} } };
  const dots = A.puntosCanchaHTML(m, { vertical: false });
  assert.match(tagDe(dots, 0), /class="ep-pitch-dot[^"]*"/, 'FV46A · el punto 0 conserva su clase normal');
  assert.doesNotMatch(tagDe(dots, 0), /is-dim-prev/, 'FV46A · el que no cambia no se atenúa');
  assert.match(tagDe(dots, 1), /is-dim-prev/, 'FV46A · el punto que cambia lleva la clase de atenuado');
  assert.match(tagDe(dots, 2), /is-dim-prev/, 'FV46A · idem para el segundo que cambia');
  const dims = (dots.match(/is-dim-prev/g) || []).length;
  assert.equal(dims, 2, 'FV46A · solo se atenúan los puntos que cambian de posición');

  const ro = A.puntosCanchaHTML(m, { vertical: false, soloLectura: true });
  assert.match(tagDe(ro, 1), /is-dim-prev/, 'FV46A · la vista de solo lectura también atenúa');
  assert.doesNotMatch(tagDe(ro, 0), /is-dim-prev/, 'FV46A · en solo lectura el que no cambia sigue normal');
}

/* ---------- 3. cursor fuera: todo vuelve a la normalidad ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = 'rapida'; D.capa = 'estado'; D.prev = null;
  A.previewDe({ dataset: { fvprev: 'rapida|p1' } });
  assert.ok(D.prev && D.prev.tipo === 'rapida', 'FV46A · al pasar el cursor se activa la vista previa');
  assert.equal((A.previewCapaHTML(m, false).match(/fv-prev-ficha/g) || []).length, 2, 'FV46A · dibuja las fichas');
  assert.equal((A.puntosCanchaHTML(m, { vertical: false }).match(/is-dim-prev/g) || []).length, 2, 'FV46A · atenúa los que cambian');
  refrescos = 0;
  A.limpiarPreview();
  assert.equal(D.prev, null, 'FV46A · al quitar el cursor se limpia la vista previa');
  assert.ok(refrescos >= 1, 'FV46A · refresca la cancha');
  assert.equal(A.previewCapaHTML(m, false), '', 'FV46A · sin vista previa no quedan fichas');
  assert.equal((A.puntosCanchaHTML(m, { vertical: false }).match(/is-dim-prev/g) || []).length, 0,
    'FV46A · los puntos vuelven a opacidad completa');
  // Sin preview de variante la cancha no tapa puntos: los oculta solo la variante.
  D.prev = { tipo: 'rapida', plan: { profundidad: { 1: 20 }, flechas: {}, actitud: {} } };
  const dots = A.puntosCanchaHTML(m, { vertical: false });
  assert.doesNotMatch(dots, /fv-tapado/, 'FV46A · los puntos reales no se esconden, solo se atenúan');
}

/* ---------- 4. CSS: atenuado y sin animación nueva ---------- */
{
  assert.match(css, /\.fv-root\{--fv-viejo-fondo:rgba\(/, 'FV53 · el tono viejo compartido sale de una variable CSS');
  assert.match(css, /\.fv-root \.ep-pitch-dot\.is-dim-prev,\n\.fv-root \.ep-pitch-dot\.gk\.is-dim-prev\{background:var\(--fv-viejo-fondo\)/,
    'FV53 · la marca vieja es una sola clase compartida en todas las vistas');
  assert.doesNotMatch(css, /\.fv-root \.ep-pitch-dot\.is-dim-prev\{opacity:/, 'FV53 · ya no es un atenuado que cambia el tono');
  assert.doesNotMatch(css, /\.fv-root \.ep-pitch-dot[^}]*transition/, 'FV46A · sin animación al pasar el cursor');
}

console.log('FV46A · Config. rápida con fichas doradas · puntos que cambian atenuados · sin animación al pasar el cursor');
