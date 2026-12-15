/* R2 — rediseño FV: cancha grande, capas segmentadas y tarjeta del jugador.
   Comprueba:
   1. La cancha usa las tres zonas del prototipo, líneas/áreas chicas con
      pseudo-elementos, proporción 560:361 (361:560 en vertical) y tokens --fv-*.
   2. Las capas son un control segmentado con icono + texto, Marcaje solo en
      vivo, Intercambiar conserva su handler y el activo va en dorado.
   3. posInfoHTML queda en una línea: ‹ · nombre · #dorsal · chip de posición
      con lista de las siglas que devuelve opcionesPosicion · › (sin select ni
      col/fila), con datos-onclick de fvSelPos y fvFila.

   node tools/test-r2-cancha-tarjeta.js */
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

function bloque(inicio){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + 3);
}
const linea = (inicio) => {
  const l = vivo.split('\n').find(function(x){ return x.indexOf(inicio) === 0; });
  assert.ok(l, 'existe la línea ' + inicio);
  return l;
};

/* ---------- 1. cancha: zonas, líneas, proporción y tokens ---------- */
assert.match(css, /--fv-zona-def:rgba\(55,115,205,\.5\);/, 'R2 · zona defensa azul del prototipo');
assert.match(css, /--fv-zona-mid:rgba\(70,185,95,\.42\);/, 'R2 · zona medio verde del prototipo');
assert.match(css, /--fv-zona-att:rgba\(215,70,55,\.5\);/, 'R2 · zona ataque roja del prototipo');
assert.match(css, /\.fv-root \.ep-pitch-field\{aspect-ratio:560\/361;/, 'R2 · proporción horizontal 560:361');
assert.match(css, /\.fv-root \.ep-pitch-field\.vertical\{aspect-ratio:361\/560;/, 'R2 · proporción vertical 361:560');
assert.match(css, /\.fv-root \.ep-pitch-field\.vertical \.ep-pitch-box::before/, 'R2 · áreas chicas en vertical');
assert.match(css, /\.fv-root \.ep-pitch-box::before\{[^}]*border:2px solid var\(--fv-campo-linea\)/, 'R2 · áreas chicas (pseudo-elemento)');
assert.match(css, /\.fv-root \.ep-pitch-field>\.ep-pitch-zone:nth-child\(1\)\{background:var\(--fv-zona-def\)!important;\}/, 'R2 · zona defensa aplicada a la cancha');
assert.match(css, /\.fv-root \.ep-pitch-field>\.ep-pitch-zone:nth-child\(2\)\{background:var\(--fv-zona-mid\)!important;\}/, 'R2 · zona medio aplicada');
assert.match(css, /\.fv-root \.ep-pitch-field>\.ep-pitch-zone:nth-child\(3\)\{background:var\(--fv-zona-att\)!important;\}/, 'R2 · zona ataque aplicada');
assert.match(css, /\.fv-root \.ep-pitch-halfline\{background:var\(--fv-campo-linea\);\}/, 'R2 · línea de mitad con token');
assert.match(css, /\.fv-root \.ep-pitch-circle\{border-color:var\(--fv-campo-linea\);\}/, 'R2 · círculo central con token');
assert.match(css, /\.fv-root \.ep-pitch-arc\{border-color:var\(--fv-campo-linea\);\}/, 'R2 · semicírculos de ambas áreas');
assert.match(css, /\.fv-root \.ep-pitch-box\{border-color:var\(--fv-campo-linea\);\}/, 'R2 · áreas grandes con token');
assert.match(css, /@media \(min-width: 1500px\)\{[\s\S]{0,400}\.fv-root \.fv-modal\{max-width:1600px;\}/, 'R2 · a 1920 la cancha y el modal crecen');
assert.match(css, /@media \(min-width: 1500px\)\{[\s\S]{0,500}\.fv-root \.fv-work\{grid-template-columns:minmax\(0,2\.1fr\)/, 'R2 · la columna de la cancha crece en pantallas grandes');
assert.match(css, /:root\[data-theme="light"\] \.fv-root,[\s\S]{0,1600}--fv-oro-activo:#E2B54A;/, 'R2 · tokens nuevos también en tema claro');

/* ---------- 2. capas segmentadas ---------- */
const ctxCapas = {
  D: { capa: 'estado', sel: null, modoIntercambio: null },
  esDefecto: function(){ return false; },
};
vm.createContext(ctxCapas);
vm.runInContext([
  linea('const CAPAS = '),
  linea('function enModoIntercambio('),
  bloque('function capasHTML('),
].join('\n') + '\nthis.capasHTML = capasHTML;', ctxCapas);

{
  const html = ctxCapas.capasHTML();
  assert.equal((html.match(/<button/g) || []).length, 5, 'R2 · cinco controles: cuatro capas e Intercambiar');
  ['Posición', 'Ataque', 'Defensa', 'Marcaje', 'Intercambiar'].forEach(function(txt){
    assert.ok(html.includes(txt), 'R2 · control segmentado con ' + txt);
  });
  assert.equal((html.match(/<svg /g) || []).length, 5, 'R2 · cada capa lleva su ícono SVG');
  assert.match(html, /class="fv-capa-swap" data-onclick="fvIntercambiar\(\)" aria-pressed="false" disabled><svg[\s\S]*?<\/svg>Intercambiar<\/button>/,
    'R2 · Intercambiar conserva handler, icono, texto y estado disabled');
  ['Posición', 'Ataque', 'Defensa', 'Marcaje', 'Intercambiar'].forEach(function(txt){
    assert.ok(html.includes('</svg>' + txt + '</button>'), 'R2 · icono y texto juntos en ' + txt);
  });

  ctxCapas.D.capa = 'defensa';
  const activa = ctxCapas.capasHTML();
  assert.match(activa, /data-c="defensa" aria-pressed="true"/, 'R2 · la capa activa marca aria-pressed');
  assert.match(css, /\.fv-root \.fv-capas button\[aria-pressed="true"\]\{background:var\(--fv-oro-activo\)/,
    'R2 · la capa activa se pinta en dorado');

  // En formación por defecto (sin vivo) no se ofrece Marcaje.
  ctxCapas.D.capa = 'estado';
  ctxCapas.esDefecto = function(){ return true; };
  const defecto = ctxCapas.capasHTML();
  assert.equal((defecto.match(/<button/g) || []).length, 4, 'R2 · en defecto quedan tres capas e Intercambiar');
  assert.ok(!defecto.includes('Marcaje'), 'R2 · Marcaje solo existe en vivo');
  assert.ok(!defecto.match(/data-c="marcaje"/), 'R2 · sin botón de Marcaje en defecto');
}

/* ---------- 3. tarjeta del jugador en una línea ---------- */
const ctxPos = {
  D: { mio: null, rival: null, capa: 'pos', sel: null, menu: 'individual', indSlot: null, cmp: null, prev: null, auto: null },
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  nombreDe: (m, idx) => ((m && m.nombres && m.nombres[idx]) || ('J' + idx)),
  jugadorDe: (m, idx) => ((m && m.jugadores && m.jugadores[idx]) || { dorsal: (idx == null ? null : idx + 3) }),
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  util: () => ({
    pctX: (x) => x,
    pctY: (x, y) => y,
    opcionesPosicion: () => [
      { pos: 'CCD', disponible: true },
      { pos: 'CC', disponible: true },
      { pos: 'MP', disponible: true },
      { pos: 'DC', disponible: false, motivo: 'ocupada' },
    ],
  }),
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att' },
  SIGLA_MARCAJE: ['MR', 'ZN', 'HN', 'HA'],
  flechaHTML: () => '<svg class="fv-arr"></svg>',
  PES5_PLANTILLA: { vectorFlechaCancha: () => [1, 0], flechaDefensaHTML: () => '<svg class="fv-arr"></svg>' },
};
vm.createContext(ctxPos);
vm.runInContext(bloque('function posInfoHTML(') + '\nthis.posInfoHTML = posInfoHTML;', ctxPos);

function modeloPos(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 10 + i, y: 20 + i, pos: i === 0 ? 'PT' : 'CCD', prof: 5, lat: 6,
      act: 1, mark: 1, rival: null, flechas: [] });
  }
  return { slots: slots, orden: slots.map((_, i) => i) };
}
{
  ctxPos.D.mio = modeloPos();
  ctxPos.D.sel = 5;
  ctxPos.D.cmp = null;
  const html = ctxPos.posInfoHTML();
  assert.ok(html.includes('ep-pitch-info'), 'R2 · la tarjeta del elegido se dibuja');
  assert.ok(!html.includes('<select'), 'R2 · la tarjeta ya no usa un select');
  assert.match(html, /class="ep-pitch-info fv-info-sel fv-jugador-linea"/, 'R2 · tarjeta en una sola línea');
  assert.match(html, /data-onclick="fvFila\(this\)" data-idx="4" aria-label="Jugador anterior"/, 'R2 · flecha ‹ al jugador anterior');
  assert.match(html, /data-onclick="fvFila\(this\)" data-idx="6" aria-label="Jugador siguiente"/, 'R2 · flecha › al jugador siguiente');
  assert.match(html, /<span class="fv-jugador-nombre">J5<\/span>/, 'R2 · nombre en la línea');
  assert.match(html, /<span class="fv-jugador-dorsal fv-info-dorsal">#8<\/span>/, 'R2 · #dorsal en la línea');
  assert.match(html, /<details class="fv-possel" aria-label="Posición"><summary class="fv-poschip" aria-label="Posición">CCD<svg[\s\S]*?<\/svg><\/summary>/,
    'R2 · chip de posición con la sigla actual y ▾');
  assert.equal((html.match(/class="fv-pos-op/g) || []).length, 4, 'R2 · la lista muestra solo las opciones de la casilla');
  ['CCD', 'CC', 'MP', 'DC'].forEach(function(p){
    assert.ok(html.includes('data-pos="' + p + '"'), 'R2 · opción ' + p + ' de opcionesPosicion');
  });
  assert.match(html, /class="fv-pos-op on" role="option" aria-selected="true"[^>]*data-onclick="fvSelPos\(this\.dataset\.pos\)" data-pos="CCD">CCD<\/button>/,
    'R2 · la posición actual queda marcada');
  assert.match(html, /role="option" aria-selected="false" disabled title="Ocupada"[^>]*data-pos="DC">DC<\/button>/,
    'R2 · opción no disponible deshabilitada');
  assert.ok(!/\bcol /.test(html), 'R2 · sin col/fila (FV44)');
  assert.ok(!/\bfila /.test(html), 'R2 · sin col/fila (FV44)');

  ctxPos.D.sel = null;
  assert.match(ctxPos.posInfoHTML(), /Toca un punto para configurar al jugador\./, 'R2 · aviso sin selección intacto');
  ctxPos.D.sel = 5;
  ctxPos.D.cmp = { tipo: 'intercambio' };
  assert.match(ctxPos.posInfoHTML(), /Confirma el intercambio o toca otro punto\./, 'R2 · aviso de intercambio intacto');
}

console.log('OK R2 · cancha del prototipo · capas segmentadas · tarjeta de jugador en una línea');
