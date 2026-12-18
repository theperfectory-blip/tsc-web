/* FV44 (parte B) — tarjeta sin col/fila, sin chip sobre el punto elegido y
   parpadeo de la marca del elegido en la capa activa.
   1. La tarjeta del jugador elegido no muestra «col …· fila …».
   2. El HTML de los puntos no dibuja `.ep-pitch-tag` con un jugador elegido.
   3. Con D.sel = k, cada capa marca con is-sel solo los overlays de la casilla k.
   4. El CSS anima `.fv-ov.is-sel` con la misma animación del punto elegido y
      la detiene con prefers-reduced-motion.

   Usa bloques reales de formacion-vivo.js con stubs mínimos, como test-fv36.

   node tools/test-fv44b-sel-capa.js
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
  bloque('function previewSlot('),
  bloque('function claseFichaPrevia('),
  bloque('const FLECHA_LADO_D'),
  bloque('function previaFlechaCandidata('),
  bloque('function puntosCanchaHTML('),
  bloque('function capaOcultaPorPrevia('),
  bloque('function puntoCapaPrevio('),
  bloque('function posicionCapaPrevia('),
  bloque('function capaInteriorHTML('),
  bloque('function posInfoHTML('),
].join('\n');

const D = {
  mio: null, rival: null, capa: 'pos', sel: null, menu: 'individual', indSlot: null,
  cmp: null, prev: null, auto: null,
};
const ctx = {
  D,
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  nombreDe: (m, idx) => (m && m.nombres && m.nombres[idx]) || ('Jugador ' + idx),
  jugadorDe: (m, idx) => (m && m.jugadores ? m.jugadores[idx] : null) || { dorsal: idx == null ? null : idx + 1 },
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  condMini: () => '<c/>',
  util: () => ({
    pctX: (x) => x,
    pctY: (x, y) => y,
    opcionesPosicion: () => [{ pos: 'CC', disponible: true, motivo: 'formacion' }],
  }),
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att' },
  SIGLA_MARCAJE: ['MR', 'ZN', 'HN', 'HA'],
  flechaHTML: (dx, dy, color, d) => '<svg class="fv-arr" data-c="' + color + '"></svg>',
  PES5_PLANTILLA: {
    vectorFlechaCancha: () => [1, 0],
    flechaDefensaHTML: () => '<svg class="fv-arr fv-def"></svg>',
  },
};
vm.createContext(ctx);
vm.runInContext(codigo + '\nthis.T = { puntosCanchaHTML, capaInteriorHTML, posInfoHTML };', ctx, { filename: 'formacion-vivo.js (bloques FV44B)' });
const T = ctx.T;

function modelo(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 10 + i * 3, y: 20 + i, pos: i === 0 ? 'PT' : 'CC', prof: 5 + i, lat: 6,
      act: 1, mark: 1, rival: null, flechas: ['arriba'] });
  }
  return { slots: slots, orden: slots.map((_, i) => i), nombres: {}, jugadores: {} };
}

function reiniciar(){
  D.mio = modelo();
  D.rival = null;
  D.capa = 'pos';
  D.sel = 4;
  D.indSlot = 4;
  D.menu = 'individual';
  D.cmp = null;
  D.prev = null;
  D.auto = null;
}

/* ---------- 1. tarjeta sin zona/col/fila ---------- */
{
  reiniciar();
  const html = T.posInfoHTML();
  assert.ok(html.includes('ep-pitch-info'), 'FV44B · la tarjeta del elegido se dibuja');
  assert.ok(html.includes('Posición'), 'FV44B · conserva el selector de posición');
  assert.ok(!/\bcol /.test(html), 'FV44B · la tarjeta no muestra «col »');
  assert.ok(!/\bfila /.test(html), 'FV44B · la tarjeta no muestra «fila »');
  assert.ok(!html.includes('Arquero (posición fija)'), 'FV44B · no queda la zona de la tarjeta');
  assert.ok(!html.includes('Mediocampo'), 'FV44B · no queda la zona de mediocampo');
}

/* ---------- 2. sin chip ep-pitch-tag sobre el punto elegido ---------- */
{
  reiniciar();
  D.sel = 3;
  const dots = T.puntosCanchaHTML(D.mio, { vertical: false });
  assert.ok(!dots.includes('ep-pitch-tag'), 'FV44B · el punto elegido no lleva el chip de posición');
  assert.match(dots, /class="ep-pitch-dot me sel-vivo[^"]*"[^>]*data-slot="3"/,
    'FV44B · el punto elegido sigue marcado y parpadea');
  assert.equal((dots.match(/ sel-vivo/g) || []).length, 1, 'FV44B · solo el elegido lleva sel-vivo');

  // El CSS del chip ya no está en formacion-vivo ni en mejoras-editor.
  const cssEditor = fs.readFileSync(path.join(CSS, 'mejoras-editor.css'), 'utf8');
  assert.ok(!cssVivo.includes('.ep-pitch-tag'), 'FV44B · sin CSS del chip en formacion-vivo');
  assert.ok(!cssEditor.includes('.ep-pitch-tag'), 'FV44B · sin CSS del chip en mejoras-editor');
  assert.ok(!vivo.includes('ep-pitch-tag'), 'FV44B · sin markup del chip en formacion-vivo');
}

/* ---------- 3. is-sel solo en la casilla elegida, en cada capa ---------- */
{
  const k = 4;
  const capas = ['pos', 'ataque', 'defensa', 'marcaje'];
  for (const capa of capas){
    reiniciar();
    D.capa = capa;
    D.sel = k;
    // Para la línea de marca: el elegido y otro jugador marcan a un rival.
    D.mio.slots[k].mark = 2; D.mio.slots[k].rival = 1;
    D.mio.slots[2].mark = 2; D.mio.slots[2].rival = 1;
    D.rival = {
      slots: Array.from({ length: 11 }, (_, i) => ({ x: 12 + i * 2, y: 22 + i })),
      orden: Array.from({ length: 11 }, (_, i) => i),
      nombres: {},
    };
    const html = T.capaInteriorHTML(D.mio, false);
    const tags = html.match(/<(?:span|line)\b[^>]*>/g) || [];
    const conSel = tags.filter((t) => /class="[^"]*\bis-sel\b/.test(t));
    assert.ok(conSel.length > 0, 'FV44B · la capa ' + capa + ' marca al elegido con is-sel');
    const malos = conSel.filter((t) => !t.includes('data-slot="' + k + '"'));
    assert.equal(malos.length, 0, 'FV44B · en ' + capa + ' solo la casilla ' + k + ' lleva is-sel');
    const conSlot = tags.filter((t) => /data-slot="\d+"/.test(t) && !/\bis-sel\b/.test(t));
    assert.ok(conSlot.length > 0, 'FV44B · en ' + capa + ' los otros jugadores siguen sin is-sel');
    if (capa === 'marcaje'){
      assert.match(html, new RegExp('<line data-slot="' + k + '" class="is-sel"'),
        'FV44B · la línea de marca del elegido también parpadea');
      assert.ok(html.includes('<line data-slot="2" x1='), 'FV44B · la línea del otro jugador no lleva is-sel');
    }
  }
  // Sin jugador elegido ninguna marca lleva is-sel.
  reiniciar();
  D.sel = null;
  for (const capa of capas){
    D.capa = capa;
    const html = T.capaInteriorHTML(D.mio, false);
    assert.ok(!/\bis-sel\b/.test(html), 'FV44B · sin elegido no hay is-sel en ' + capa);
  }
}

/* ---------- FV51: HN/HA con rival = 0 (arquero) no dibuja la línea de marca ---------- */
{
  reiniciar();
  D.capa = 'marcaje';
  D.sel = null;
  D.mio.slots[4].mark = 2;
  D.mio.slots[4].rival = 0;
  D.rival = {
    slots: Array.from({ length: 11 }, (_, i) => ({ x: 12 + i * 2, y: 22 + i, pos: i === 0 ? 'PT' : 'CC' })),
    orden: Array.from({ length: 11 }, (_, i) => i),
    nombres: {},
  };
  const html = T.capaInteriorHTML(D.mio, false);
  assert.ok(!/<line data-slot="4"/.test(html), 'FV51 · HN/HA con rival = 0 no dibuja la línea de marca');
  assert.match(html, /fv-rdot ep-line-gk/, 'FV51 · el punto del arquero rival conserva su clase propia');
}

/* ---------- 4. CSS: misma animación que el punto elegido y reduced-motion ---------- */
{
  const punto = cssVivo.match(/\.ep-pitch-dot\.sel-vivo\{animation:([^;]+);/);
  assert.ok(punto, 'FV44B · existe la animación del punto elegido');
  const animacionPunto = punto[1].trim();
  const marca = cssVivo.match(/\.fv-root \.fv-ov\.is-sel,[\s\S]{0,120}?\{animation:([^;]+);/);
  assert.ok(marca, 'FV44B · existe la animación de .fv-ov.is-sel');
  assert.equal(marca[1].trim(), animacionPunto, 'FV44B · la marca usa la misma duración y curva que el punto');
  assert.match(cssVivo, /\.fv-mkline line\.is-sel\{animation:fv-ind-blink 1s steps\(1,end\) infinite;/,
    'FV44B · la línea de marca usa la misma animación');

  const reducido = cssVivo.slice(cssVivo.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reducido, /\.fv-root \.fv-ov\.is-sel,[\s\S]{0,120}?\{animation:none;\}/,
    'FV44B · con prefers-reduced-motion la marca no parpadea');
  assert.match(reducido, /\.fv-root \.fv-mkline line\.is-sel\{animation:none;\}/,
    'FV44B · con prefers-reduced-motion la línea no parpadea');
  assert.match(reducido, /\.fv-root \.fv-sig\.is-sel\{box-shadow:0 0 0 2px var\(--gold\);\}/,
    'FV44B · con prefers-reduced-motion queda un resaltado fijo');
}

console.log('FV44B · test-fv44b-sel-capa: todo OK');
