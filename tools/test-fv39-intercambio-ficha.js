/* FV39 (parte 1) — ficha del jugador y modo Intercambiar.
   1. Ficha: una sola lista de estadísticas (sin Principales / Secundarios), con
      el nombre completo y la abreviatura en cada etiqueta.
   2. Intercambiar: sin tarjeta de aviso y sin X junto al chip; tocar el chip
      con el modo activo cancela; tocar otro titular confirma el intercambio;
      tocar al mismo jugador cancela; un suplente no es destino. La cancha vacía
      y el resto de la pantalla cancelan (listener de clic en enganchar).

   node tools/test-fv39-intercambio-ficha.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'tsc-src', 'js');
const CSS = path.join(__dirname, '..', 'tsc-src', 'css');
const leer = (n, dir) => fs.readFileSync(path.join(dir || JS, n), 'utf8');
const vivo = leer('formacion-vivo.js');
const cssVivo = leer('formacion-vivo.css', CSS);

/* Función de nivel superior: desde `function nombre(` hasta el `}` de columna 0. */
function bloque(inicio){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + 3);
}
const linea = (inicio) => vivo.split('\n').find((l) => l.indexOf(inicio) === 0);

/* ---------- 2 · Intercambiar: comportamiento ---------- */
const codigo = [
  linea('const CAPAS = '),
  linea('function enModoIntercambio('),
  bloque('function capasHTML('),
  bloque('function intercambiar('),
  bloque('function entrarIntercambio('),
  bloque('function salirIntercambio('),
  bloque('function elegirDestinoIntercambio('),
  bloque('function confirmarIntercambio('),
  bloque('function fvIntercambiar('),
].join('\n');

const llamadas = { abrirIndividual: [], pedir: [], msg: [] };
const D = { mio: null, rival: null, capa: 'estado', sel: null, menu: null, indSlot: null, ver: null, banca: null,
  cmp: null, prev: null, modoIntercambio: null, st: null, order: [] };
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
vm.runInContext(codigo + '\nthis.T = { capasHTML, entrarIntercambio, salirIntercambio, elegirDestinoIntercambio, confirmarIntercambio, fvIntercambiar };',
  ctx, { filename: 'formacion-vivo.js (bloques FV39)' });
const T = ctx.T;

function reiniciar(){
  llamadas.abrirIndividual = []; llamadas.pedir = []; llamadas.msg = [];
  D.mio = { orden: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].slice(), slots: [] };
  D.sel = null; D.menu = null; D.indSlot = null; D.ver = null; D.banca = null; D.cmp = null; D.prev = null;
  D.capa = 'estado'; D.modoIntercambio = null; D.st = null; D.order = [];
}
const chipX = (html) => html.match(/<button[^>]*class="fv-swap-x"[^>]*>/);

reiniciar();
{
  // Sin modo: cinco botones y nada de X.
  const sin = T.capasHTML();
  assert.equal((sin.match(/<button/g) || []).length, 5, 'cuatro capas y el chip');
  assert.equal(chipX(sin), null, 'sin modo no hay X');
}
reiniciar();
{
  // Con modo: no hay X; el chip queda activo y tocarlo otra vez sale del modo.
  D.sel = 2;
  T.entrarIntercambio(2);
  const con = T.capasHTML();
  assert.equal(chipX(con), null, 'con el modo activo no aparece ninguna X');
  assert.equal((con.match(/<button/g) || []).length, 5, 'siguen siendo cuatro capas y el chip');
  assert.match(con, /class="fv-capa-swap"[^>]*aria-pressed="true"/, 'el chip queda activo');
  assert.match(con, /class="fv-capa-swap"[^>]*><svg[\s\S]*?<\/svg>Intercambiar<\/button>/, 'el chip conserva su texto');
  T.fvIntercambiar();
  assert.equal(D.modoIntercambio, null, 'tocar el chip con el modo activo sale del modo');
  assert.match(T.capasHTML(), /class="fv-capa-swap"[^>]*aria-pressed="false"/, 'el chip vuelve a apagarse');
}
reiniciar();
{
  // FV49: tocar otro titular abre la comparación en el panel; Confirmar aplica el intercambio.
  D.sel = 1;
  const antes = D.mio.orden.slice();
  T.entrarIntercambio(1);
  T.elegirDestinoIntercambio(4);
  assert.deepEqual(D.mio.orden, antes, 'FV49 · tocar el segundo titular no mueve a nadie todavía');
  assert.equal(D.cmp && D.cmp.tipo, 'intercambio', 'FV49 · abre la comparación de intercambio');
  assert.equal(D.cmp && D.cmp.a, 1, 'FV49 · comparación con el jugador de origen');
  assert.equal(D.cmp && D.cmp.b, 4, 'FV49 · comparación con el jugador destino');
  assert.equal(llamadas.pedir.length, 0, 'FV49 · sin cambios en la cola hasta Confirmar');
  T.confirmarIntercambio();
  assert.equal(D.mio.orden[1], antes[4], 'el titular tocado pasa a la casilla de origen');
  assert.equal(D.mio.orden[4], antes[1], 'el de origen pasa a la casilla tocada');
  assert.equal(D.cmp, null, 'no queda comparación abierta');
  assert.equal(D.modoIntercambio, null, 'al confirmar se sale del modo');
  assert.equal(llamadas.pedir.length, 1, 'un solo cambio en la cola');
  assert.deepEqual(llamadas.abrirIndividual, [4], 'el panel vuelve al jugador que quedó en la casilla tocada');
}
reiniciar();
{
  // Tocar al mismo jugador cancela sin cambios.
  const antes = D.mio.orden.slice();
  T.entrarIntercambio(3);
  T.elegirDestinoIntercambio(3);
  assert.deepEqual(D.mio.orden, antes, 'tocar al mismo jugador no mueve a nadie');
  assert.equal(D.modoIntercambio, null, 'tocar al mismo jugador cancela el modo');
  assert.equal(llamadas.pedir.length, 0, 'sin cambios en la cola');
}
reiniciar();
{
  // Un suplente (casilla 15) no es destino: el modo sigue.
  const antes = D.mio.orden.slice();
  T.entrarIntercambio(5);
  T.elegirDestinoIntercambio(15);
  assert.deepEqual(D.mio.orden, antes, 'un suplente no se intercambia');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 5, 'el modo sigue esperando un titular');
}
reiniciar();
{
  // Arquero con el partido empezado: no se intercambia y el modo sigue.
  D.st = { partidoEmpezado: true };
  const antes = D.mio.orden.slice();
  T.entrarIntercambio(0);
  T.elegirDestinoIntercambio(5);
  assert.deepEqual(D.mio.orden, antes, 'el arquero no cambia por un jugador de campo');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 0, 'el modo sigue');
  assert.ok(llamadas.msg.some((m) => /arquero/i.test(m.t)), 'avisa del arquero');
}

/* ---------- 1 · Ficha: una sola lista, nombre completo ---------- */
{
  const ctxMc = { console, Math, Number, String, Object, Array, JSON, Map, Set, Date };
  ctxMc.window = ctxMc;
  vm.createContext(ctxMc);
  vm.runInContext(leer('sanitize.js') + '\n', ctxMc, { filename: 'sanitize.js' });
  vm.runInContext(leer('pes5-plantilla.js') + '\n', ctxMc, { filename: 'pes5-plantilla.js' });
  vm.runInContext(leer('mejoras-cambio.js') + '\n', ctxMc, { filename: 'mejoras-cambio.js' });
  const MC = ctxMc.MEJORAS_CAMBIO;
  const jugador = { name: 'Uno', dorsal: 9, primaryPos: 'CF', positions: { CF: true }, stats: { ppc: 70, cons: 6 },
    sec: { cons: 6, inj: 'B' }, abilities: {}, base: 75 };
  const f = MC.htmlFicha(jugador, { rol: 'sale' });
  assert.ok(f.includes('>Estadísticas<'), 'una sola sección de estadísticas');
  assert.ok(!f.includes('>Principales<') && !f.includes('>Secundarios<'), 'sin Principales ni Secundarios');
  assert.equal((f.match(/class="mc-n-full"/g) || []).length, 31, 'las 31 estadísticas con nombre completo');
  assert.equal((f.match(/class="mc-n-abbr"/g) || []).length, 31, 'y su abreviatura');
  assert.ok(f.includes('<span class="mc-n-full">Precisión pase corto</span>'), 'nombre completo de Prec. p.c.');
  assert.ok(f.includes('<span class="mc-n-abbr">Prec. p.c.</span>'), 'la abreviatura sigue ahí');
  assert.ok(f.includes('title="Precisión pase corto"'), 'el título de la etiqueta dice el nombre completo');
  assert.ok(f.includes('<span class="mc-n-full">Resistencia a lesiones</span>'), 'Res. lesión tiene nombre completo');
  // R7: las posiciones pasan a la cabecera (lista con la principal y su estrella).
  assert.ok(f.includes('aria-label="Posiciones"'), 'R7 · las posiciones siguen en la ficha, en la cabecera');
  assert.ok(f.includes('mc-poslist'), 'R7 · lista de chips de posiciones en la cabecera');
}
{
  // CSS: el completo se muestra con la consulta de contenedor; por defecto, la abreviatura.
  const css = leer('mejoras-cambio.css', CSS);
  assert.match(css, /\.mc-n-full\{display:none;\}/, 'por defecto no se ve el nombre completo');
  assert.match(css, /@container \(min-width: 480px\)\{\s*\.mc-n-full\{display:inline;\}/, 'con 480 px se ve el completo');
  assert.match(css, /\.mc-stats-ficha\{container-type:inline-size;\}/, 'la lista de la ficha es el contenedor');
}

/* ---------- 2 · Intercambiar: marcado y cableado ---------- */
{
  assert.ok(!vivo.includes('intercambioAvisoHTML('), 'sin la función de la tarjeta de aviso');
  assert.ok(!vivo.includes('Toca con quién intercambiar'), 'sin el texto de la tarjeta');
  assert.ok(!cssVivo.includes('.fv-intercambio{'), 'sin los estilos de la tarjeta');
  assert.match(vivo, /document\.addEventListener\('click', function\(e\)\{[\s\S]*?composedPath/,
    'un clic fuera de otro punto cancela (listener de clic con la ruta del evento)');
  assert.match(vivo, /enRuta\(function\(el\)\{ return el\.matches && el\.matches\('#fv-pitch-dots \.ep-pitch-dot\[data-slot\]'\); \}\)\) return;/,
    'otro punto de titular queda fuera del cancelado (lo decide fvPunto)');
  assert.ok(!vivo.includes('fv-swap-x'), 'sin referencia a la X en el JS');
  assert.ok(!cssVivo.includes('fv-swap-x'), 'sin estilos de la X');
  assert.match(vivo, /el\.classList\.contains\('fv-capa-swap'\)/,
    'el chip de intercambiar tiene su propio handler');
  assert.match(cssVivo, /\.fv-root \.fv-capas button\[aria-pressed="true"\]/, 'el chip conserva su estilo activo');
}

console.log('FV39 · test-fv39-intercambio-ficha: todo OK');
