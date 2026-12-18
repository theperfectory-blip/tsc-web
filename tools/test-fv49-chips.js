/* FV49 (puntos 1, 2 y 4) — chips de condición que escalan con la cancha, una
   sola área chica y parpadeo del chip junto con el círculo elegido.

   1. El chip «?»/flecha escala en proporción al punto (porcentaje del ancho de
      la cancha) en vez de tener 14 px fijos; en el celular usa 3,36 % (punto
      5,8 %) y en escritorio 3,95 % (punto 6,8 %).
   2. `.ep-pitch-goal` (que dibujaba una segunda área chica dentro de la
      portería) queda oculto; el área chica es solo la de `.ep-pitch-box::before`.
   4. El chip de condición recibe `sel-vivo` y/o `fv-ind-focus` cuando el
      jugador está elegido y comparte la animación de parpadeo del círculo.

   node tools/test-fv49-chips.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = fin ? vivo.indexOf(fin, a + 1) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + (fin ? 0 : 3));
}

/* ---------- 1 · CSS del chip proporcional ---------- */
{
  const regla = css.match(/\.fv-root \.fv-dotcond\{[^}]*\}/);
  assert.ok(regla, 'existe la regla base .fv-dotcond');
  assert.match(regla[0], /width:3\.95%/, 'FV49 · el chip de escritorio mide 3,95 % del ancho de la cancha');
  assert.match(regla[0], /aspect-ratio:1\/1/, 'FV49 · el chip mantiene la proporción cuadrada');
  assert.ok(!/--fv-diam:12px/.test(regla[0]), 'FV49 · ya no fija --fv-diam en 12 px');
  assert.ok(!/height:max\(14px/.test(regla[0]), 'FV49 · ya no tiene altura fija mínima de 14 px');
  assert.ok(css.includes('.fv-root .fv-dotcond{width:3.36%;}'),
    'FV49 · en el celular el chip escala con el punto de 5,8 % (3,36 %)');
  const movil = css.slice(css.indexOf('@media (max-width: 859.98px){'), css.indexOf('@media (max-width: 859.98px){') + 6000);
  assert.ok(movil.includes('.fv-root .fv-dotcond{width:3.36%;}'),
    'FV49 · la regla móvil del chip vive en el corte de 859,98 px');
  assert.match(regla[0], /min-width:8px/, 'FV49 · el mínimo de 8 px solo protege canchas diminutas sin alterar la proporción');
  // Las flechas de condición y el «?» usan la misma clase .fv-dotcond.
  assert.match(bloque('function condMini(', 'function condDesconocidaHTML('),
    /'fv-dotcond c' \+ i/, 'FV49 · las flechas de condición usan .fv-dotcond');
  assert.match(bloque('function condDesconocidaHTML(', '\n/* FV24D: flechas de estado.'),
    /fv-dotcond fv-cond-desconocida/, 'FV49 · el chip «?» usa la misma clase .fv-dotcond');
}

/* ---------- 2 · una sola área chica ---------- */
{
  assert.match(css, /\.fv-root \.ep-pitch-goal\{display:none;/,
    'FV49 · la portería duplicada (.ep-pitch-goal) no se dibuja');
  assert.match(css, /\.fv-root \.ep-pitch-box::before\{[^}]*width:38\.46%;height:40%;[^}]*border:2px solid var\(--fv-campo-linea\)/,
    'FV49 · el área chica queda una sola, la de .ep-pitch-box::before');
  assert.match(css, /\.fv-root \.ep-pitch-field\.vertical \.ep-pitch-box::before\{[^}]*width:40%;height:38\.46%/,
    'FV49 · el área chica conserva su medida en vertical');
  assert.ok(!/\.fv-root \.ep-pitch-goal\{[^}]*border-color/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')) ||
    /\.fv-root \.ep-pitch-goal\{display:none;border-color/.test(css),
    'FV49 · la regla del arco quedó desactivada');
}

/* ---------- 4 · chip seleccionado parpadea con el círculo ---------- */
{
  assert.match(css, /\.fv-root \.fv-dotcond\.sel-vivo,\s*\.fv-root \.fv-dotcond\.fv-ind-focus\{animation:fv-ind-blink 1s steps\(1,end\) infinite;\}/,
    'FV49 · el chip elegido usa la misma animación que el círculo');
  assert.match(css, /prefers-reduced-motion: reduce\)\{[\s\S]{0,900}\.fv-root \.fv-dotcond\.sel-vivo,\s*\.fv-root \.fv-dotcond\.fv-ind-focus\{animation:none;/,
    'FV49 · con movimiento reducido el chip no parpadea');
  assert.match(bloque('function condMini(', 'function condDesconocidaHTML('),
    /\(extra \? ' ' \+ extra : ''\)/, 'FV49 · condMini acepta clases extra');
  assert.match(bloque('function puntosCanchaHTML(', 'function canchaHTML('),
    /const selCond = \[yo \? 'sel-vivo' : '', focoIndividual \? 'fv-ind-focus' : ''\]/,
    'FV49 · puntosCanchaHTML arma las clases de selección del chip');
  assert.match(bloque('function puntosCanchaHTML(', 'function canchaHTML('),
    /condMini\(m\.cond \? m\.cond\[idx\] : null, posCond, m\.sem \? m\.sem\[idx\] : null, i, selCond\)/,
    'FV49 · el chip de la cancha recibe las clases de selección');
  assert.match(bloque('function puntosCanchaHTML(', 'function canchaHTML('),
    /condDesconocidaHTML\(posCond, i, true, selCond\)/,
    'FV49 · el chip «?» de programado también parpadea si está elegido');

  // Render real con stubs mínimos: elegido vs no elegido.
  const D = { mio: null, capa: 'estado', sel: null, menu: null, indSlot: null, prev: null };
  const ctx = {
    D,
    TEXTO_COND: ['Excelente', 'Buena', 'Normal', 'Baja', 'Muy baja', 'Lesionado', 'Vuelve de lesión', 'Lesión larga'],
    SVG_COND: ['', '<path/>'],
    COND_LESIONADO: 5, COND_VUELTA: 6, COND_LESION_LARGA: 7,
    num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
    esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
    esProgramado: () => false, util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
    nombreDe: (m, i) => 'J' + i,
    jugadorDe: (m, i) => ({ dorsal: String(i + 1) }),
    dorsalTexto: (j) => j && j.dorsal,
    casillasTapadasPorPrevia: () => [],
    puedeEditar: () => true,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function condicionDe(', 'function condicionesDeEquipos('),
    bloque('function condMini(', 'function condicionesDeEquipos('),
    bloque('function condDesconocidaHTML(', '\n/* FV24D: flechas de estado.'),
    bloque('function previewSlot('),
  bloque('function claseFichaPrevia('),
  bloque('const FLECHA_LADO_D'),
  bloque('function previaFlechaCandidata('),
  bloque('function puntosCanchaHTML(', 'function canchaHTML('),
  ].join('\n') + '\nthis.T = { puntosCanchaHTML, condMini };', ctx);
  const slots = Array.from({ length: 11 }, (_, i) => ({ x: i + 10, y: i + 20, pos: 'CC' }));
  const orden = slots.map((_, i) => i);
  D.mio = { slots, orden, cond: slots.map(() => 2), sem: null };
  D.capa = 'estado';

  D.sel = 3;
  const htmlSel = ctx.T.puntosCanchaHTML(D.mio, {});
  assert.match(htmlSel, /<button type="button" class="ep-pitch-dot me sel-vivo[^"]*"[^>]*data-slot="3"/,
    'FV49 · el círculo elegido parpadea');
  assert.match(htmlSel, /class="fv-dotcond c2 sel-vivo" data-fvcond="3"/,
    'FV49 · el chip del elegido lleva sel-vivo');
  const chipsOtros = htmlSel.match(/class="fv-dotcond c2"/g) || [];
  assert.equal(chipsOtros.length, 10, 'FV49 · los otros 10 chips no parpadean');

  D.menu = 'individual'; D.indSlot = 3;
  const htmlFoco = ctx.T.puntosCanchaHTML(D.mio, {});
  assert.match(htmlFoco, /class="fv-dotcond c2 sel-vivo fv-ind-focus" data-fvcond="3"/,
    'FV49 · en Config. individual el chip también lleva fv-ind-focus');

  D.sel = null; D.menu = null; D.indSlot = null;
  const htmlNinguno = ctx.T.puntosCanchaHTML(D.mio, {});
  assert.ok(!/fv-dotcond c2 (sel-vivo|fv-ind-focus)/.test(htmlNinguno),
    'FV49 · sin jugador elegido ningún chip lleva parpadeo');
}

console.log('FV49 · chips que escalan, una sola área chica y chip que parpadea con el círculo: OK');
