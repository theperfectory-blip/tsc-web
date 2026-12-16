/* FV49 (puntos 7 y 8) — modo Intercambiar con ficha en el panel y comparación
   con Confirmar; «Cambiar por suplente» desde la Config. individual.

   7. En modo Intercambiar el panel muestra las estadísticas del elegido; al
      tocar el segundo titular aparece la comparación en el mismo panel con
      Volver/Confirmar; el intercambio no se aplica hasta Confirmar. El clic
      dentro del panel no cancela el modo (solo la cancha/resto de pantalla).
   8. La Config. individual del titular ofrece «Cambiar por suplente»: cierra
      el menú dejando el titular elegido, la lista muestra un banco elegible y
      al tocar un suplente/reserva se abre la comparación. Respeta cambios
      restantes en vivo y salidos no vuelven.

   node tools/test-fv49-intercambio.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = fin ? vivo.indexOf(fin, a + 1) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + (fin ? 0 : 3));
}
const linea = (inicio) => vivo.split('\n').find((l) => l.indexOf(inicio) === 0);

/* ---------- 7 · HTML del panel de intercambio ---------- */
{
  const ctxJ = { window: {}, console, Math, Number, String, Object, Array, JSON, Map, Set };
  ctxJ.window = ctxJ;
  vm.createContext(ctxJ);
  for (const f of ['sanitize.js', 'pes5-plantilla.js', 'mejoras-cambio.js']){
    vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctxJ, { filename: f });
  }
  const mk = (name, pos) => ({
    name, dorsal: 7, primaryPos: pos, positions: { [pos]: true },
    stats: { atk: 80, def: 80, equ: 80, res: 80, vm: 80, ace: 80, rsp: 80, agi: 80, pcd: 80, vcd: 80,
      ppc: 80, vpc: 80, ppl: 80, vpl: 80, pre: 80, pot: 80, ted: 80, psf: 80, efe: 80, cab: 80, sal: 80, tec: 80, agr: 80 },
    sec: { ment: 80, cons: 5, gk: 50, teq: 80, cond: 5, wff: 5, wfa: 5, inj: 'B' },
    abilities: { passing: true }, height: 180, age: 25, foot: 'Der.',
  });
  const jugs = [mk('Uno', 'CB'), mk('Dos', 'CF')];
  const D = {
    mio: null, modoIntercambio: null, cmp: null, menu: null, banca: null, ver: null, indSlot: null, sel: null,
  };
  const ctx = {
    D, console, window: ctxJ,
    esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
    jugadorDe: (m, idx) => m.jugs[idx],
    casillaDe: (m, idx) => m.orden.indexOf(idx),
    lesionFichaHTML: () => '', fatigaFichaHTML: () => '',
  };
  vm.createContext(ctx);
  vm.runInContext([
    linea('function enModoIntercambio('),
    linea('function enFichaBanca('),
    bloque('function fichaJugadorHTML(', 'function fichaBancaPanelHTML('),
    bloque('function intercambioPanelHTML(', 'function intercambioAccionesHTML('),
    bloque('function intercambioAccionesHTML(', 'function fichaHTML('),
    bloque('function fichaHTML(', 'function swapbarHTML('),
  ].join('\n') + '\nthis.T = { intercambioPanelHTML, intercambioAccionesHTML, fichaHTML };', ctx);
  const m = {
    orden: [0, 1, ...Array.from({ length: 21 }, (_, i) => i + 2)],
    slots: [
      { pos: 'CT', x: 10, y: 20 }, { pos: 'DC', x: 40, y: 20 },
      ...Array.from({ length: 9 }, () => ({ pos: 'CC', x: 20, y: 20 })),
    ],
    jugs,
  };
  D.mio = m;
  D.modoIntercambio = { casilla: 0 };
  D.cmp = null;
  let html = ctx.T.intercambioPanelHTML();
  assert.match(html, /class="fv-sub fv-intercambio-panel fv-intercambio-ficha"/,
    'FV49 · el panel de intercambio muestra la ficha del elegido');
  assert.match(html, /<span class="mc-fname">Uno<\/span>/, 'FV49 · muestra las estadísticas del jugador elegido');
  assert.match(html, /mc-panel mc-ficha/, 'FV49 · usa la misma ficha/estadísticas que la comparación');
  assert.ok(!html.includes('mc-cmp'), 'FV49 · todavía no hay comparación');
  assert.equal(ctx.T.intercambioAccionesHTML(), '', 'FV49 · sin comparación todavía no hay Confirmar');

  D.cmp = { tipo: 'intercambio', a: 0, b: 1 };
  html = ctx.T.intercambioPanelHTML();
  const acciones = ctx.T.intercambioAccionesHTML();
  assert.match(html, /class="fv-intercambio-panel"/, 'FV49 · al tocar el segundo aparece la comparación en el panel');
  assert.match(html, /mc-panel mc-cmp mc-cmp-neutral/, 'FV49 · comparación de intercambio neutra');
  assert.match(html, /PASA A DC/, 'FV49 · PASA A <sigla> de la casilla del destino');
  assert.match(acciones, /data-onclick="fvCmpVolver\(\)">Volver<\/button>/, 'FV49 · botón Volver en el panel');
  assert.match(acciones, /data-onclick="fvCmpConfirmar\(\)">Confirmar<\/button>/, 'FV49 · botón Confirmar abajo en el panel');
  const combinado = html + acciones;
  assert.ok(combinado.indexOf('mc-panel mc-cmp') < combinado.indexOf('fvCmpConfirmar()'),
    'FV49 · Confirmar va después de la comparación');
  // Con el modo activo, fichaHTML no abre la ventana modal de intercambio.
  assert.equal(ctx.T.fichaHTML(), '', 'FV49 · sin ventana modal de intercambio encima de la cancha');
}

/* ---------- 7 · comportamiento: confirmar recién con Confirmar ---------- */
{
  const codigo = [
    linea('function enModoIntercambio('),
    bloque('function intercambiar('),
    bloque('function entrarIntercambio('),
    bloque('function salirIntercambio('),
    bloque('function elegirDestinoIntercambio('),
    bloque('function confirmarIntercambio('),
    bloque('function fvIntercambiar('),
  ].join('\n');
  const llamadas = { abrirIndividual: [], pedir: [], msg: [] };
  const D = { mio: null, rival: null, capa: 'estado', sel: null, menu: null, indSlot: null, ver: null,
    banca: null, cmp: null, prev: null, modoIntercambio: null, st: null, order: [], salidos: [] };
  const ctx = {
    D,
    esc: (v) => String(v), escA: (v) => String(v),
    nombreDe: (m, idx) => 'J' + idx,
    esDefecto: () => false,
    enPartido: () => !!(D.st && D.st.partidoEmpezado),
    esPortero: (m, idx) => idx === 0,
    abrirIndividual: (c) => { llamadas.abrirIndividual.push(c); },
    pedir: (txt, undo, ops) => { llamadas.pedir.push({ txt, ops }); },
    msg: (t, w) => { llamadas.msg.push({ t, w }); },
    nombreConDorsal: (m, idx) => 'J' + idx,
    puedeEditar: () => true,
    pintar: () => {},
    enfocarPrimerDestino: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(codigo + '\nthis.T = { entrarIntercambio, elegirDestinoIntercambio, confirmarIntercambio };', ctx);
  const T = ctx.T;
  D.mio = { orden: Array.from({ length: 16 }, (_, i) => i), slots: [] };
  D.st = null; D.cmp = null; D.modoIntercambio = null; D.order = [];
  T.entrarIntercambio(1);
  T.elegirDestinoIntercambio(4);
  assert.equal(D.mio.orden.slice(0, 6).join(','), '0,1,2,3,4,5', 'FV49 · tocar el segundo no aplica todavía');
  assert.equal(JSON.stringify(D.cmp), JSON.stringify({ tipo: 'intercambio', a: 1, b: 4 }), 'FV49 · queda la comparación pendiente');
  assert.equal(llamadas.pedir.length, 0, 'FV49 · nada en la cola hasta Confirmar');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 1, 'FV49 · el modo sigue activo mientras se compara');
  T.confirmarIntercambio();
  assert.equal(D.mio.orden[1], 4, 'FV49 · Confirmar aplica el intercambio');
  assert.equal(D.mio.orden[4], 1, 'FV49 · Confirmar aplica el intercambio (el otro lado)');
  assert.equal(D.cmp, null, 'FV49 · sin comparación tras confirmar');
  assert.equal(D.modoIntercambio, null, 'FV49 · sale del modo tras confirmar');
  assert.equal(llamadas.pedir.length, 1, 'FV49 · un solo cambio en la cola');

  // Arquero con partido empezado: no abre comparación ni mueve a nadie.
  D.mio.orden = Array.from({ length: 16 }, (_, i) => i);
  D.order = []; D.cmp = null; D.modoIntercambio = null; llamadas.msg = []; llamadas.pedir = [];
  D.st = { partidoEmpezado: true };
  T.entrarIntercambio(0);
  T.elegirDestinoIntercambio(5);
  assert.equal(D.cmp, null, 'FV49 · el arquero inválido no abre comparación');
  assert.equal(D.mio.orden.slice(0, 6).join(','), '0,1,2,3,4,5', 'FV49 · no mueve al arquero');
  assert.ok(llamadas.msg.some((m) => /arquero/i.test(m.t)), 'FV49 · avisa del arquero');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 0, 'FV49 · sigue esperando un destino válido');
}

/* ---------- 7 · cableado del panel y Escape ---------- */
{
  assert.match(vivo, /intercambiando\s*\?\s*'<section class="fv-card fv-menu-card fv-menu-libre fv-menu-intercambio"><div class="fv-panel-scroll">' \+ intercambioPanelHTML\(\) \+ '<\/div>' \+ intercambioAccionesHTML\(\)/,
    'FV49 · el panel derecho del modo usa intercambioPanelHTML con acciones fijas abajo');
  assert.match(cssVivo, /\.fv-root \.fv-menu-intercambio \.fv-intercambio-acciones\{flex:none;/,
    'FV49 · las acciones de Confirmar quedan fijas al pie del panel, visibles sin scroll');
  assert.match(vivo, /el\.closest && el\.closest\('\.fv-panelcol-libre'\)/,
    'FV49 · un clic dentro del panel del modo no lo cancela');
  assert.match(vivo, /if \(D\.cmp && D\.cmp\.tipo === 'intercambio'\)\{\s*D\.cmp = null; pintar\(\); e\.preventDefault\(\); return;/,
    'FV49 · Escape en la comparación vuelve a la elección sin salir del modo');
}

/* ---------- 8 · Cambiar por suplente ---------- */
{
  assert.match(bloque('function individualHTML(', 'function lanzadoresHTML('),
    /data-onclick="fvCambiarPorSuplente\(\)"[\s\S]{0,200}Cambiar por suplente/,
    'FV49 · la Config. individual del titular ofrece «Cambiar por suplente»');
  assert.match(vivo, /window\.fvCambiarPorSuplente = fvCambiarPorSuplente;/,
    'FV49 · el handler queda expuesto para data-onclick');

  const llamadas = { pedir: [], msg: [], pintar: 0 };
  const D = { mio: null, menu: 'individual', indSlot: 3, menuNivel: null, ver: 11, banca: 11, cmp: null,
    prev: null, sel: 3, salidos: [12], order: [], st: null };
  const ctx = {
    D,
    puedeEditar: () => true,
    enPartido: () => !!(D.st && D.st.partidoEmpezado),
    msg: (t, w) => { llamadas.msg.push({ t, w }); },
    pintar: () => { llamadas.pintar++; },
    pedir: (txt, undo, ops) => { llamadas.pedir.push({ txt, ops }); },
    esDefecto: () => false,
    esPortero: (m, idx) => idx === 0,
    esc: (v) => String(v), escA: (v) => String(v),
    nombreDe: (m, idx) => 'J' + idx,
    enFichaBanca: () => false,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function fvCambiarPorSuplente(', 'function fvIndSlot('),
    bloque('function tocarBanca(', 'function abrirCmp('),
    bloque('function abrirCmp(', 'function pasarRoles('),
  ].join('\n') + '\nthis.T = { fvCambiarPorSuplente, tocarBanca, abrirCmp };', ctx);
  const T = ctx.T;
  D.mio = {
    orden: Array.from({ length: 32 }, (_, i) => i),
    slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC' })),
    cambiosRestantes: 2,
  };

  T.fvCambiarPorSuplente();
  assert.equal(D.menu, null, 'FV49 · cierra la Config. individual para mostrar el plantel');
  assert.equal(D.indSlot, null, 'FV49 · suelta el índice del submenú');
  assert.equal(D.sel, 3, 'FV49 · el titular sigue elegido en la cancha/plantel');
  assert.equal(D.banca, null, 'FV49 · sin banca elegida todavía');
  assert.equal(llamadas.pintar, 1, 'FV49 · repinta para mostrar la lista y «elige quién entra»');
  // Tocar un suplente lleva a la comparación (mismo camino de siempre).
  T.tocarBanca(15);
  assert.equal(JSON.stringify(D.cmp), JSON.stringify({ tipo: 'cambio', casilla: 3, entra: 15 }), 'FV49 · elegir suplente abre la comparación con Confirmar');
  assert.equal(llamadas.pedir.length, 0, 'FV49 · la comparación no aplica nada hasta Confirmar');

  // Salidos no vuelven.
  D.cmp = null; D.sel = 3; D.menu = null; D.indSlot = null; llamadas.msg = [];
  T.tocarBanca(12);
  assert.equal(D.cmp, null, 'FV49 · un jugador que salió no abre cambio');
  assert.ok(llamadas.msg.some((m) => /ya salió/i.test(m.t)), 'FV49 · avisa que el jugador ya salió');
  T.abrirCmp(3, 12);
  assert.equal(D.cmp, null, 'FV49 · abrirCmp también rechaza a los salidos');

  // Sin cambios restantes en vivo.
  D.cmp = null; D.menu = 'individual'; D.indSlot = 3; D.st = { partidoEmpezado: true };
  D.mio.cambiosRestantes = 0; llamadas.msg = []; llamadas.pintar = 0;
  T.fvCambiarPorSuplente();
  assert.equal(D.menu, 'individual', 'FV49 · sin cambios restantes no cierra la Config. individual');
  assert.ok(llamadas.msg.some((m) => /Sin cambios disponibles/i.test(m.t)), 'FV49 · avisa que no quedan cambios');
  assert.equal(llamadas.pintar, 1, 'FV49 · repinta para mostrar el aviso');
  T.abrirCmp(3, 15);
  assert.equal(D.cmp, null, 'FV49 · abrirCmp mantiene el tope de cambios restantes');

  // Con cambios restantes vuelve a abrir la comparación.
  D.st = null; D.mio.cambiosRestantes = 2; D.cmp = null; D.menu = null; D.sel = 3;
  T.abrirCmp(3, 15);
  assert.equal(JSON.stringify(D.cmp), JSON.stringify({ tipo: 'cambio', casilla: 3, entra: 15 }), 'FV49 · con cambios disponibles abre comparación');
}

console.log('FV49 · modo Intercambiar en panel y «Cambiar por suplente»: OK');
