/* FV49 (puntos 5 y 6) — ficha de suplente/reserva en el panel (no modal), X de
   cerrar visible y scroll del panel sin trampa.

   5. La X de la ventana queda dentro con su banda reservada (sin
      overflow:hidden tapando el botón) y la ficha de un suplente/reserva se
      muestra en el panel derecho (`.fv-banca-ficha`), con la cancha usable.
   6. En el panel, el `.mc-scroll` interno de la ficha no atrapa la rueda/gesto
      (overflow visible y overscroll-behavior:auto): el panel vuelve a subir.

   node tools/test-fv49-ficha-panel.js */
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
const cssMc = fs.readFileSync(path.join(CSS, 'mejoras-cambio.css'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = fin ? vivo.indexOf(fin, a + 1) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + (fin ? 0 : 3));
}

/* ---------- 5 · X de cerrar visible ---------- */
{
  const pop = css.match(/\.fv-root \.fv-ficha-pop\{[^}]*\}/);
  assert.ok(pop, 'existe .fv-ficha-pop');
  assert.match(pop[0], /overflow:hidden/, 'la ventana mantiene el recorte para redondear esquinas');
  const ficha = css.match(/\.fv-root \.fv-ficha-pop \.fv-ficha\{[^}]*\}/);
  assert.ok(ficha, 'existe el contenedor interior de la ficha');
  assert.match(ficha[0], /padding:52px 18px 8px/, 'FV49 · reserva una banda arriba para que la X no tape la tarjeta');
  const x = css.match(/\.fv-root \.fv-ficha-cerrar\{[^}]*\}/);
  assert.ok(x, 'existe .fv-ficha-cerrar');
  assert.match(x[0], /position:absolute;top:8px;right:8px;/, 'FV49 · la X queda dentro de la ventana, no en -14px recortada');
  assert.ok(!/top:-14px|right:-14px/.test(x[0]), 'FV49 · sin desplazamiento negativo fuera del recorte');
  assert.match(x[0], /z-index:3/, 'FV49 · la X queda por encima de la tarjeta');
  // Móvil: ya tenía padding 52 px y la X en 8/8; sigue igual.
  assert.match(css, /@media \(max-width: 767\.98px\)\{[\s\S]{0,500}\.fv-root \.fv-ficha-pop \.fv-ficha\{padding:52px 12px 6px;/,
    'FV49 · en celular la banda de la X se conserva');
  assert.match(css, /@media \(max-width: 767\.98px\)\{[\s\S]{0,700}\.fv-root \.fv-ficha-cerrar\{top:8px;right:8px;/,
    'FV49 · en celular la X sigue dentro');
}

/* ---------- 6 · scroll del panel sin trampa ---------- */
{
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-scroll\{[^}]*overflow:visible;[^}]*overscroll-behavior:auto;/,
    'FV49 · el .mc-scroll de la ficha dentro del panel no atrapa la rueda ni el gesto');
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-scroll\{[^}]*flex:none;min-height:auto;/,
    'FV49 · el .mc-scroll interno crece con el contenido en vez de scrollear por dentro');
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-panel\{flex:none;\}/,
    'FV49 · el panel mc-panel no se encoge dentro del panel');
  // El modal de comparación conserva su scroll interno (.mc-scroll dentro de
  // .fv-ficha-pop no se pisa).
  assert.match(css, /\.fv-root \.fv-ficha-pop \.fv-ficha\{flex:1 1 auto;min-height:0;display:flex;flex-direction:column/,
    'R7 · la ventana modal conserva su scroll central');
  assert.match(cssMc, /\.mc-scroll\{\s*flex:1 1 auto;min-height:0;overflow-y:auto;/, 'R7 · .mc-scroll sigue siendo scroller en el modal');
}

/* ---------- 5 · la ficha de banca se renderiza en el panel ---------- */
{
  const jugador = {
    name: 'Suplente Uno', dorsal: 12, primaryPos: 'CB', positions: { CB: true },
    stats: { atk: 70, def: 80, equ: 70, res: 70, vm: 70, ace: 70, rsp: 70, agi: 70, pcd: 70, vcd: 70,
      ppc: 70, vpc: 70, ppl: 70, vpl: 70, pre: 70, pot: 70, ted: 70, psf: 70, efe: 70, cab: 70, sal: 70, tec: 70, agr: 70 },
    sec: { ment: 70, cons: 4, gk: 50, teq: 70, cond: 4, wff: 4, wfa: 4, inj: 'B' },
    abilities: { passing: true }, height: 180, age: 25, foot: 'Der.',
  };
  const ctxJ = { window: {}, console, Math, Number, String, Object, Array, JSON, Map, Set };
  ctxJ.window = ctxJ;
  vm.createContext(ctxJ);
  for (const f of ['sanitize.js', 'pes5-plantilla.js', 'mejoras-cambio.js']){
    vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctxJ, { filename: f });
  }
  const D = { mio: null, banca: null, ver: null, cmp: null };
  const ctx = {
    D, console, window: ctxJ,
    esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
    jugadorDe: (m, idx) => (idx === 15 ? jugador : null),
    casillaDe: () => 15,
    lesionFichaHTML: () => '', fatigaFichaHTML: () => '',
  };
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function fichaJugadorHTML(', 'function fichaBancaPanelHTML('),
    bloque('function fichaBancaPanelHTML(', 'function intercambioPanelHTML('),
    bloque('function fichaHTML(', 'function swapbarHTML('),
  ].join('\n') + '\nthis.T = { fichaJugadorHTML, fichaBancaPanelHTML, fichaHTML };', ctx);
  const m = { orden: Array.from({ length: 23 }, (_, i) => i), slots: [], cond: null };
  D.mio = m;
  D.banca = 15; D.ver = 15; D.cmp = null;
  assert.equal(ctx.T.fichaHTML(), '', 'FV49 · la ficha de banca ya no se dibuja como ventana modal');
  const panel = ctx.T.fichaBancaPanelHTML();
  assert.match(panel, /class="fv-sub fv-banca-ficha"/, 'FV49 · la ficha vive en el panel');
  assert.match(panel, /class="mc-panel mc-ficha mc-ficha-entra"/, 'FV49 · usa la misma ficha que la comparación');
  assert.match(panel, /Toca un titular para que entre en su lugar\./, 'FV49 · conserva la ayuda para elegir titular');
  assert.ok(!panel.includes('fv-ficha-velo') && !panel.includes('fv-ficha-pop'), 'FV49 · sin velo ni modal encima de la cancha');

  D.cmp = { tipo: 'cambio', casilla: 2, entra: 15 };
  assert.equal(ctx.T.fichaBancaPanelHTML(), '', 'FV49 · con comparación abierta manda la comparación');
  D.banca = null; D.ver = null; D.cmp = null;
  assert.equal(ctx.T.fichaBancaPanelHTML(), '', 'FV49 · sin banca elegida no hay ficha de banca');

  // La cancha sigue siendo usable: el panel y la ruta existen en el panel.
  assert.match(bloque('function rutaHTML(', 'function menuHTML('), /D\.banca != null && D\.ver != null && !D\.cmp/,
    'FV49 · la ruta muestra la ficha de banca en el panel');
  assert.match(bloque('function menuHTML(', '/* ---------- lista ---------- */'),
    /const fichaBanca = !menu && D\.banca != null && D\.ver != null && !D\.cmp;/,
    'FV49 · menuHTML decide mostrar la ficha de banca en vez del plantel');
  assert.match(bloque('function menuHTML(', '/* ---------- lista ---------- */'),
    /fichaBanca\s*\?\s*fichaBancaPanelHTML\(\)/, 'FV49 · menuHTML renderiza fichaBancaPanelHTML');
  assert.match(bloque('function rutaHTML(', 'function menuHTML(').split('if (!D.menu)')[0],
    /data-onclick="fvVolver\(\)" aria-label="Volver al menú"/,
    'FV49 · el cierre de la ficha de banca está conectado al botón Menú');
  assert.match(bloque('function fvVolver(', 'function fvDeshacer('),
    /D\.mio && D\.menu == null && D\.banca != null && D\.ver != null && !D\.cmp\)\{ D\.banca = null; D\.ver = null; pintar\(\); return;/,
    'FV49 · «Menú» vuelve del panel de ficha a la lista');
}

console.log('FV49 · ficha de banca en el panel, X visible y scroll del panel libre: OK');
