/* FV44 (parte A) — secciones de la Config. individual que cambian la capa.
   1. «Flechas de ataque (hasta 2)» pasa a «Actitud atacante» y se quita la
      ayuda de la cruz.
   2. Cada sección lleva data-fvcapa y, al hacer clic en cualquier punto de
      ella, la cancha cambia a la capa correspondiente; los controles de
      adentro siguen haciendo lo suyo y el chip de la capa queda activo.
   3. La sección de la capa activa se marca con is-capa.

   Usa bloques reales de formacion-vivo.js con stubs mínimos, como test-fv36.

   node tools/test-fv44-secciones-capa.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');

/* Función de nivel superior: desde `function nombre(` hasta el `}` de columna 0. */
function bloque(inicio){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + 3);
}

const codigo = [
  bloque('function marcajeAlHombre('),
  bloque('function rivalElegibleParaMarca('),
  bloque('function flechasTrasClic('),
  bloque('function cicloHTML('),
  bloque('function rivalTexto('),
  bloque('function rivalesHTML('),
  bloque('function individualHTML('),
].join('\n');

const D = {
  mio: null, rival: null, capa: 'estado', sel: null, menu: 'individual', indSlot: 5,
  rivalAbierta: false,
};
const ctx = {
  D,
  window: {},
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  nombreDe: (m, idx) => 'Jugador ' + idx,
  jugadorDe: () => null,
  dorsalTexto: () => '',
  esVertical: () => false,
  esDefecto: () => false,
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid' },
  ICONO: { prev: '<svg class="ic-prev"/>', next: '<svg class="ic-next"/>' },
  ACTITUD: ['Bajo', 'Normal', 'Alto'],
  MARCAJE: ['Ninguno', 'Normal', 'Zonal', 'Hombre a hombre'],
  PES5_PLANTILLA: {
    brujulaFlechasHTML: () => '<div class="fv-compass">'
      + '<button type="button" data-dir="arriba">↑</button>'
      + '<button type="button" data-dir="abajo">↓</button></div>',
  },
};
vm.createContext(ctx);
vm.runInContext(codigo + '\nthis.T = { individualHTML };', ctx, { filename: 'formacion-vivo.js (bloques FV44)' });
const T = ctx.T;

function modelo(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 10 + i * 3, y: 20 + i, pos: i === 0 ? 'PT' : 'CC', prof: 5, lat: 6,
      act: 1, mark: 0, rival: null, flechas: [] });
  }
  return { slots: slots, orden: slots.map((_, i) => i), nombres: {} };
}

function reiniciar(){
  D.mio = modelo();
  D.rival = null;
  D.capa = 'estado';
  D.menu = 'individual';
  D.indSlot = 5;
  D.sel = 5;
  D.rivalAbierta = false;
}

/* ---------- 1. textos y ayuda ---------- */
{
  reiniciar();
  const html = T.individualHTML();
  assert.ok(html.includes('ACTITUD ATACANTE'), 'R6 · el título dice «ACTITUD ATACANTE»');
  assert.ok(!html.includes('Flechas de ataque'), 'FV44 · ya no dice «Flechas de ataque»');
  assert.ok(!html.includes('La cruz apunta'), 'FV44 · se quitó la ayuda de la cruz');
  assert.ok(!html.includes('La cruz apunta en la misma dirección'), 'FV44 · no queda la ayuda vieja');

  reiniciar();
  D.indSlot = null;
  const vacio = T.individualHTML();
  assert.ok(!/Flechas de ataque/i.test(vacio), 'FV44 · la ayuda sin titular tampoco dice «Flechas de ataque»');
  assert.ok(vacio.includes('actitud atacante'), 'FV44 · la ayuda sin titular usa el nombre nuevo');
  assert.ok(!vacio.includes('data-fvcapa'), 'FV44 · sin titular no hay secciones de capa');
}

/* ---------- 2. cada sección es zona de capa ---------- */
{
  reiniciar();
  D.mio.slots[5].mark = 2;
  D.mio.slots[5].rival = 1;
  D.rival = { slots: [{ pos: 'PT' }, { pos: 'CC' }], orden: [0, 1], nombres: { 0: 'R0', 1: 'R1' } };
  const html = T.individualHTML();
  assert.equal((html.match(/data-fvcapa="ataque"/g) || []).length, 1, 'FV44 · sección de ataque con data-fvcapa');
  assert.equal((html.match(/data-fvcapa="defensa"/g) || []).length, 1, 'FV44 · sección de defensa con data-fvcapa');
  assert.equal((html.match(/data-fvcapa="marcaje"/g) || []).length, 1, 'FV44 · sección de marcaje con data-fvcapa');
  assert.ok(html.indexOf('data-fvcapa="ataque"') < html.indexOf('ACTITUD ATACANTE'), 'FV44 · ataque envuelve su título');
  assert.ok(html.indexOf('data-fvcapa="defensa"') < html.indexOf('ACTITUD DEFENSIVA'), 'FV44 · defensa envuelve su ciclo');
  assert.ok(html.indexOf('data-fvcapa="marcaje"') < html.indexOf('MARCA A'), 'FV44 · marcaje envuelve también «Marca A»');

  // Con el portero no hay Marcaje.
  reiniciar();
  D.indSlot = 0; D.sel = 0;
  const portero = T.individualHTML();
  assert.ok(portero.includes('data-fvcapa="ataque"') && portero.includes('data-fvcapa="defensa"'),
    'FV44 · el portero conserva ataque y defensa');
  assert.ok(!portero.includes('data-fvcapa="marcaje"'), 'FV44 · el portero no tiene sección de marcaje');
}

/* ---------- 3. sección activa marcada de forma sutil ---------- */
{
  reiniciar();
  for (const capa of ['ataque', 'defensa', 'marcaje']){
    D.capa = capa;
    const html = T.individualHTML();
    const activas = html.match(/class="fv-seccion[^"]*is-capa[^"]*"[^>]*data-fvcapa="([^"]+)"/g) || [];
    assert.equal(activas.length, 1, 'FV44 · una sola sección activa para ' + capa);
    assert.ok(activas[0].includes('data-fvcapa="' + capa + '"'), 'FV44 · la activa es ' + capa);
  }
  // Chip de capa: aria-pressed coincide con D.capa (se prueba el código de capasHTML).
  const capasHTML = bloque('function capasHTML(');
  assert.match(capasHTML, /aria-pressed="' \+ \(D\.capa === c\[0\]\) \+ '"/,
    'FV44 · el chip de capa activa se calcula con D.capa');
}

/* ---------- 4. listener de captura en enganchar ---------- */
{
  const desde = vivo.indexOf("  // FV44: cada sección de la Config. individual es también zona de capa.");
  assert.ok(desde > 0, 'FV44 · existe el listener de secciones en enganchar');
  const hasta = vivo.indexOf('  }, true);', desde);
  assert.ok(hasta > desde, 'FV44 · el listener se registra en fase de captura');
  const tramo = vivo.slice(desde, hasta + '  }, true);'.length);
  assert.match(tramo, /\[data-fvcapa\]/, 'FV44 · el listener busca [data-fvcapa]');
  assert.match(tramo, /D\.capa = capa/, 'FV44 · el listener asigna D.capa');
  assert.ok(!/stopPropagation|preventDefault/.test(tramo), 'FV44 · no corta la propagación del control');
  assert.match(tramo, /if \(!enControl\) pintar\(\)/, 'FV44 · en el fondo repinta tras cambiar la capa');
  assert.match(tramo, /if \(!capa \|\| D\.capa === capa\) return;/, 'FV44 · no repinta si la capa no cambió');

  // Simulación con documento falso: fondo de sección y control de adentro.
  let listener = null;
  const doc = {
    addEventListener: function(tipo, fn, fase){ if (tipo === 'click' && fase === true && listener === null) listener = fn; },
  };
  let pintados = 0;
  const Dsim = { abierto: true, capa: 'estado' };
  const csim = {
    document: doc,
    D: Dsim,
    pintar: () => { pintados++; },
  };
  vm.createContext(csim);
  vm.runInContext(tramo, csim, { filename: 'listener FV44' });
  assert.ok(typeof listener === 'function', 'FV44 · el listener se registra');

  const nodo = (attrs) => ({
    nodeType: 1,
    matches: (sel) => {
      if (sel === '[data-fvcapa]') return !!attrs.fvcapa;
      if (sel.indexOf('button') >= 0) return !!(attrs.control || attrs.onclick);
      return false;
    },
    getAttribute: (n) => (n === 'data-fvcapa' ? attrs.fvcapa : null),
  });
  const evento = (nodos) => ({ composedPath: () => nodos });

  // Fondo de la sección: cambia la capa y repinta una sola vez. El velo del
  // modal (ancestro con data-onclick) no convierte el fondo en un control.
  const fondo = nodo({});
  const secAtaque = nodo({ fvcapa: 'ataque' });
  const velo = nodo({ onclick: true });
  listener(evento([fondo, secAtaque, velo]));
  assert.equal(Dsim.capa, 'ataque', 'FV44 · clic en el fondo cambia a ataque');
  assert.equal(pintados, 1, 'FV44 · clic en el fondo repinta');

  // Mismo clic con la capa ya activa: no repinta.
  listener(evento([fondo, secAtaque]));
  assert.equal(pintados, 1, 'FV44 · si la capa no cambia no repinta');

  // Control adentro (cruz, ciclo, Marca a): cambia la capa sin repintar él mismo.
  const boton = nodo({ control: true });
  const secDef = nodo({ fvcapa: 'defensa' });
  listener(evento([boton, secDef]));
  assert.equal(Dsim.capa, 'defensa', 'FV44 · clic en un control cambia la capa');
  assert.equal(pintados, 1, 'FV44 · el control hace su propio repintado (sin doble pintado)');

  // Fuera de las secciones no toca nada.
  listener(evento([fondo]));
  assert.equal(Dsim.capa, 'defensa', 'FV44 · un clic fuera no cambia la capa');
  assert.equal(pintados, 1, 'FV44 · un clic fuera no repinta');
}

/* ---------- 5. estilo de la sección (R6: caja con tokens --fv-*) ---------- */
{
  assert.match(cssVivo, /\.fv-root \.fv-seccion\{[^}]*cursor:pointer/, 'FV44 · fondo de la sección con cursor pointer');
  assert.match(cssVivo, /\.fv-root \.fv-seccion\.is-capa\{[^}]*border-color:var\(--fv-oro-borde\);background:var\(--fv-oro-fondo\)/,
    'R6 · sección activa con fondo y borde dorados');
}

console.log('FV44 · test-fv44-secciones-capa: todo OK');
