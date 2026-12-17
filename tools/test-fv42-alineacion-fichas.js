/* FV42 — (1) la flecha de estado acompaña al punto al arrastrar;
   (2) las fichas de la vista previa son círculos del mismo diámetro que el punto;
   (3) en el submenú Alineación la cancha muestra siempre fichas: al entrar, al
   salir de una variante, al aplicar y al salir del submenú; (4) cada ficha
   lleva la flecha de estado de su jugador.

   Usa bloques reales de formacion-vivo.js con stubs mínimos, como test-fv27.

   node tools/test-fv42-alineacion-fichas.js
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
const cssPunto = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'mejoras-editor.css'), 'utf8');

function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  const b = vivo.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return vivo.slice(a, b);
}

const CODIGO = [
  bloque('const TEXTO_COND', '/* Las 8 flechas de ataque'),
  bloque('function condIcono(', 'function condicionesDeEquipos('),
  bloque('function destinosVariante(', 'function miniPitch('),
  bloque('function previewSlot(', 'function puntosCanchaHTML('),
  bloque('function previewCapaHTML(', 'function refrescarCancha('),
  bloque('function previewDe(', 'function enganchar('),
  bloque('function fvMenu(', 'function fvVolver('),
  bloque('function fvVolver(', 'function fvDeshacer('),
].join('\n');

let pintados = 0;
let refrescos = 0;
const llamadas = [];
const D = {
  mio: null, variantes: null, esqSel: null, varSel: null, menu: null, prev: null,
  sel: null, banca: null, ver: null, cmp: null, indSlot: null, menuNivel: null,
  order: [], sent: [], auto: null, ladoMio: 'local', aj: {}, canchaFirma: null,
  arrastrado: false, rival: null, pedidoAbierto: false, aplicando: false, msg: null,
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
  filaLateral: (lat) => Math.max(1, Math.min(47, Math.round(1 + (Number(lat) - 6) * 46 / 93))),
  jugadorDe: jugadorDe,
  dorsalTexto: dorsalTexto,
  util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
  puedeEditar: () => true,
  pintar: () => { pintados++; },
  refrescarCancha: () => { refrescos++; },
  cargarVariantes: () => ({ then: function(){} }),
  guardarBorradorDefecto: () => {},
  cerrarIndividual: () => {},
  PRESETS: [],
  reglaRapidaCompleta: () => null,
  msg: (t) => { D.msg = t; },
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(CODIGO + '\nthis.api = { condMini: condMini, fichasVariante: fichasVariante, fichasFormacion: fichasFormacion, previewFormacionVigente: previewFormacionVigente, previewCapaHTML: previewCapaHTML, previewDe: previewDe, limpiarPreview: limpiarPreview, fvMenu: fvMenu, fvVolver: fvVolver };', ctx);
const A = ctx.api;

function modelo(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 10 + i * 3, y: 20 + i * 2, pos: i === 0 ? 'PT' : 'CC', prof: 5, lat: 6, act: 1, mark: 0, flechas: [] });
  }
  const cond = new Array(32).fill(null);
  [0, 1, 2, 3, 4, 10, 6, 11, 0, 3].forEach((c, i) => { cond[i] = c; });
  const sem = new Array(32).fill(null);
  sem[5] = 3; sem[7] = 6;
  return { slots: slots, orden: slots.map((s, i) => i), cond: cond, sem: sem };
}

/* ---------- 1. flecha de estado del punto: data-fvcond y arrastre ---------- */
{
  const m = modelo();
  const h = A.condMini(0, 'left:40%;top:30%', null, 4);
  assert.match(h, /class="fv-dotcond c0" data-fvcond="4"/, 'FV42 · la flecha del punto lleva su casilla');
  const sin = A.condMini(0, 'left:40%;top:30%');
  assert.doesNotMatch(sin, /data-fvcond/, 'sin casilla (API de marcador) no agrega atributo');

  const mover = bloque('function moverOverlay(', '/* Capas que dibuja');
  assert.match(mover, /\.fv-dotcond\[data-fvcond="' \+ casilla \+ '"\]/, 'FV42 · moverOverlay busca la flecha de estado de la casilla');
  assert.match(mover, /marca\.style\.left = x \+ '%'/, 'FV42 · mueve el left de la flecha de estado');
  assert.match(mover, /marca\.style\.top = y \+ '%'/, 'FV42 · mueve el top de la flecha de estado');
  assert.match(mover, /\.fv-capa \.fv-ov\[data-slot="' \+ casilla \+ '"\]/, 'FV42 · y sigue moviendo siglas/flechas de la capa');

  const inicio = vivo.indexOf("document.addEventListener('pointermove', function(e){\n    if (!_arrastre) return;");
  assert.ok(inicio > 0, 'FV42 · existe el listener pointermove del arrastre');
  const fin = vivo.indexOf('const soltar = function(){', inicio);
  const arrastreMove = vivo.slice(inicio, fin);
  assert.match(arrastreMove, /moverOverlay\(_arrastre\.casilla, px, py\)/, 'FV42 · pointermove mueve la flecha de estado junto al punto');
  assert.match(vivo, /esProgramado\(\) \? condDesconocidaHTML\(posCond, i, true(?:, selCond)?\) : condMini\(m\.cond \? m\.cond\[idx\] : null, posCond, m\.sem \? m\.sem\[idx\] : null, i(?:, selCond)?\)/,
    'FV42 · los puntos dibujan su flecha con la casilla');
}

/* ---------- 2. fichas redondas y del tamaño del punto (CSS) ---------- */
{
  assert.match(css, /\.fv-root \.fv-prev-prof\{position:absolute;width:6\.8%;aspect-ratio:1\/1;min-width:0;min-height:0;/,
    'FV42 · la ficha copia el 6.8 % del punto real y no se estira');
  assert.match(cssPunto, /\.ep-root \.ep-pitch-dot\{position:absolute;width:6\.8%;aspect-ratio:1\/1;/, 'el punto real sigue en 6.8 %');
  assert.match(css, /@media \(max-width:859\.98px\)\{[\s\S]{0,400}\.fv-root \.fv-prev-prof\.fv-prev-ficha\{width:5\.8%;\}/,
    'FV42 · en el celular la ficha usa el 5.8 % del punto real');
  assert.match(css, /\.fv-root \.fv-prev-prof\.fv-prev-ficha \.fv-prev-num\{position:absolute;inset:0;/, 'FV42 · el dorsal no altera la altura de la ficha');
  assert.match(css, /\.fv-root #fv-pitch-dots \.ep-pitch-dot\{width:5\.8%;\}/,
    'FV42 · el punto real en el celular también mide 5.8 %');
  assert.match(css, /\.fv-root \.fv-dotcond\{[^}]*width:3\.95%;[^}]*aspect-ratio:1\/1/,
    'FV49 · la flecha de la ficha escala con la cancha igual que el punto');
}

/* ---------- 3 líder: Alineación abre con las fichas vigentes ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = null; D.prev = null; D.esqSel = null; D.varSel = null;
  pintados = 0;
  A.fvMenu({ dataset: { m: 'alineacion' } });
  assert.equal(D.menu, 'alineacion', 'FV42 · entra al submenú Alineación');
  assert.ok(D.prev && D.prev.tipo === 'variante', 'FV42 · al entrar deja la vista previa de fichas');
  assert.equal(D.prev.puntos.length, 11, 'FV42 · con los 11 titulares');
  D.prev.puntos.forEach((pt, i) => {
    assert.equal(pt.casilla, i, 'FV42 · ficha de la casilla ' + i);
    assert.equal(pt.x, m.slots[i].x, 'FV42 · x vigente de la casilla ' + i);
    assert.equal(pt.y, m.slots[i].y, 'FV42 · y vigente de la casilla ' + i);
    assert.equal(pt.dorsal, String(i + 1), 'FV42 · dorsal del jugador de la casilla ' + i);
    assert.equal(pt.cond, m.cond[i], 'FV42 · condición del jugador de la casilla ' + i);
  });
  assert.equal(pintados, 1, 'FV42 · repinta al entrar');

  // Sin cursor encima (D.prev vigente) la cancha dibuja fichas con su flecha.
  const html = A.previewCapaHTML(m, false);
  assert.equal((html.match(/fv-prev-ficha/g) || []).length, 11, 'FV42 · dibuja once fichas');
  const conCond = m.cond.slice(0, 11).filter((c) => c != null).length;
  assert.equal((html.match(/class="fv-dotcond c\d"/g) || []).length, conCond, 'FV42 · cada ficha con condición lleva su flecha');
  assert.ok(html.indexOf('<span class="fv-prev-prof fv-prev-ficha" style="left:10%;top:20%"><span class="fv-prev-num">1</span></span>')
    >= 0, 'FV42 · la ficha conserva el dorsal dentro');
  assert.match(html, /<span class="fv-prev-prof fv-prev-ficha" style="left:10%;top:20%"><span class="fv-prev-num">1<\/span><\/span><span class="fv-dotcond c0" data-fvcond="0" style="left:10%;top:20%"/,
    'FV42/FV53B2 · la flecha va pegada a la ficha en su misma posición y lleva su casilla');
  assert.match(html, /fv-dotcond c5/, 'FV42 · la cruz de lesión también está en la ficha');
  assert.match(html, /fv-dotcond c7/, 'FV42 · la lesión larga también está en la ficha');
  assert.match(html, /Lesionado · 3 semanas|Estado: Lesionado/, 'FV42 · conserva el title de la condición');
}

/* ---------- 4. limpiarPreview en Alineación deja fichas, no null ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = 'alineacion';
  D.prev = { tipo: 'variante', puntos: [{ casilla: 0, x: 47, y: 1, dorsal: '99' }] };
  refrescos = 0;
  A.limpiarPreview();
  assert.ok(D.prev && D.prev.tipo === 'variante', 'FV42 · limpiarPreview no deja D.prev en null');
  assert.equal(D.prev.puntos.length, 11, 'FV42 · deja las fichas de la formación vigente');
  assert.equal(D.prev.puntos[0].x, m.slots[0].x, 'FV42 · en las casillas vigentes');
  assert.ok(refrescos >= 1, 'FV42 · refresca la cancha');

  D.prev = null;
  A.limpiarPreview();
  assert.ok(D.prev && D.prev.tipo === 'variante' && D.prev.puntos.length === 11,
    'FV42 · aunque D.prev fuera null, limpiarPreview deja las fichas vigentes');

  // Con otra variante en previewDe, limpiar vuelve a la vigente.
  const variant = { puestos: m.slots.map((s, i) => ({ sigla: s.pos, prof: 15 + i, lat: null, actitud: 1 })) };
  D.variantes = { esquemas: [{ nombre: '4-4-2', variantes: [variant] }] };
  A.previewDe({ dataset: { fvprev: 'variante|0|0' } });
  assert.equal(D.prev.puntos[0].x, 15, 'FV42 · la variante del cursor se dibuja');
  A.limpiarPreview();
  assert.equal(D.prev.puntos[0].x, m.slots[0].x, 'FV42 · al salir del cursor vuelve la formación vigente');
}

/* ---------- 5. salir del submenú devuelve los puntos normales ---------- */
{
  const m = modelo();
  D.mio = m; D.menu = 'alineacion'; D.prev = { tipo: 'variante', puntos: [] };
  pintados = 0;
  A.fvVolver();
  assert.equal(D.menu, null, 'FV42 · Volver sale del submenú');
  assert.equal(D.prev, null, 'FV42 · al salir de Alineación D.prev queda en null');
  assert.equal(pintados, 1, 'FV42 · repinta con los puntos normales');

  D.menu = null; D.prev = null;
  A.fvMenu({ dataset: { m: 'alineacion' } });
  assert.ok(D.prev, 'FV42 · vuelve a entrar a Alineación');
  D.menu = 'alineacion';
  A.fvMenu({ dataset: { m: 'equipo' } });
  assert.equal(D.menu, 'equipo', 'FV42 · cambia a otro submenú');
  assert.equal(D.prev, null, 'FV42 · otro submenú no arrastra la vista previa de fichas');
}

console.log('FV42 · flecha de estado pegada al punto · fichas redondas del tamaño del punto · Alineación siempre con fichas (sin parpadeo) · flecha en cada ficha');
