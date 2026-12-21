/* FV51 — correcciones de comportamiento:
   - rivalElegibleParaMarca real: excluye al arquero por casilla 0 o pos PT.
   - aviso de objetivo guardado inválido en HN/HA sin tocar el modelo.
   - clase propia del arquero rival (.ep-line-gk) en puntos y previa.
   - posiciones abiertas: lista hermana en el flujo, sin números fijos.
   node tools/test-fv51-correcciones.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'tsc-src/js/formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'tsc-src/css/formacion-vivo.css'), 'utf8');
function block(start, end){
  const a = js.indexOf(start), b = js.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'bloque ' + start);
  return js.slice(a, b);
}
const D = {
  mio: null, rival: null, capa: 'marcaje', sel: 5, menu: 'individual', indSlot: 5, rivalAbierta: false,
  fuente: 'vivo', prev: null, auto: null, cmp: null, variantes: { reglaActitud: {} },
};
const ctx = {
  D,
  window: {},
  esc: v => String(v == null ? '' : v),
  escA: v => String(v == null ? '' : v),
  nombreDe: (m, i) => (m && m.nombres && m.nombres[i]) || ('Jugador ' + i),
  jugadorDe: (m, i) => (m && m.jugadores && m.jugadores[i]) || { dorsal: i + 1 },
  dorsalTexto: j => (j && j.dorsal != null ? String(j.dorsal) : ''),
  esVertical: () => false,
  esDefecto: () => false,
  esProgramado: () => false,
  condMini: () => '<c/>',
  condDesconocidaHTML: () => '<c/>',
  flechaHTML: () => '<svg class="fv-arr"></svg>',
  refrescarCancha: () => {},
  util: () => ({ pctX: x => x, pctY: (x, y) => y, opcionesPosicion: () => [{ pos: 'CC', disponible: true }] }),
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att', MP: 'mid' },
  SIGLA_MARCAJE: ['MR', 'ZN', 'HN', 'HA'],
  ICONO: { prev: '<svg class="ic-prev"/>', next: '<svg class="ic-next"/>' },
  ACTITUD: ['Bajo', 'Normal', 'Alto'],
  MARCAJE: ['Ninguno', 'Normal', 'Zonal', 'Al hombre a hombre'],
  PES5_PLANTILLA: {
    brujulaFlechasHTML: () => '<div class="fv-compass"><button data-dir="arriba">↑</button></div>',
    vectorFlechaCancha: () => [1, 0],
    flechaDefensaHTML: () => '<svg class="fv-def"></svg>',
  },
};
vm.createContext(ctx);
vm.runInContext([
  block('function marcajeAlHombre(', 'function flechasTrasClic('),
  block('function flechasTrasClic(', 'const ESTRATEGIAS'),
  block('function previewSlot(', 'function puntosCanchaHTML('),
  block('function capaOcultaPorPrevia(', 'function capaInteriorHTML('),
  block('function capaInteriorHTML(', 'function previewCapaHTML('),
  block('function previewCapaHTML(', 'function refrescarCancha('),
  block('function posInfoHTML(', 'function moverACasilla('),
  block('function cicloHTML(', 'function ajustesHTML('),
  block('function rivalTexto(', 'function individualHTML('),
  block('function individualHTML(', 'function lanzadoresHTML('),
  block('function esVariantePrev(', 'function limpiarPreview('),
].join('\n') + '\nthis.T={rivalElegibleParaMarca,rivalesHTML,capaInteriorHTML,previewCapaHTML,individualHTML,posInfoHTML,previewDe};', ctx);
const T = ctx.T;

function modelo(){
  const slots = Array.from({ length: 11 }, (_, i) => ({
    x: 10 + i, y: 20 + i, pos: i === 0 ? 'PT' : 'CC', prof: 5, lat: 6, act: 1, mark: 0, rival: null, flechas: [],
  }));
  return {
    slots, orden: slots.map((_, i) => i),
    nombres: Object.fromEntries(slots.map((_, i) => [i, 'Propio ' + i])),
    dorsales: [24, 3, 25, 6, 4, 23, 8, 28, 10, 26, 19],
    jugadores: slots.map((_, i) => ({ dorsal: i + 1 })),
  };
}
function rivalModelo(posEspecial){
  const names = Array.from({ length: 11 }, (_, i) => 'Rival ' + i);
  return {
    nombres: Object.fromEntries(names.map((n, i) => [i, n])),
    orden: names.map((_, i) => i),
    slots: names.map((_, i) => ({
      pos: i === 0 ? 'PT' : (posEspecial && posEspecial[i] ? posEspecial[i] : (i >= 9 ? 'DC' : 'CC')),
      x: 10 + i, y: 20 + i,
    })),
  };
}

/* ---------- 1. elegibilidad real por casilla 0 o pos PT ---------- */
{
  const rival = rivalModelo({ 5: 'PT' });
  const sHN = { mark: 2 }, sHA = { mark: 3 }, sZona = { mark: 1 };
  assert.equal(T.rivalElegibleParaMarca(sHN, 0, rival), false, 'HN excluye casilla 0');
  assert.equal(T.rivalElegibleParaMarca(sHA, 0, rival), false, 'HA excluye casilla 0');
  assert.equal(T.rivalElegibleParaMarca(sHN, 5, rival), false, 'HN excluye arquero por pos PT en otra casilla');
  assert.equal(T.rivalElegibleParaMarca(sHA, 5, rival), false, 'HA excluye arquero por pos PT en otra casilla');
  assert.equal(T.rivalElegibleParaMarca(sHN, 1, rival), true, 'HN conserva la casilla 1');
  assert.equal(T.rivalElegibleParaMarca(sHN, 10, rival), true, 'HN conserva la casilla 10');
  assert.equal(T.rivalElegibleParaMarca(sZona, 0, rival), true, 'marcaje por zonas conserva al arquero');
  assert.equal(T.rivalElegibleParaMarca(sZona, 5, rival), true, 'marcaje por zonas conserva pos PT');
  assert.equal(T.rivalElegibleParaMarca(sHN, 11, rival), false, 'índice fuera de rango no es elegible');
  D.rival = rival;
  D.mio = modelo();
  D.mio.slots[5].mark = 2;
  D.mio.slots[5].rival = 4;
  let html = T.rivalesHTML(D.mio.slots[5]);
  assert.doesNotMatch(html, /data-v="0"/, 'la lista HN no ofrece casilla 0');
  assert.doesNotMatch(html, /data-v="5"/, 'la lista HN no ofrece la casilla con pos PT');
  assert.match(html, /data-v="1"/, 'la lista conserva el índice original 1');
  assert.match(html, /data-v="10"/, 'la lista conserva el índice original 10');
  assert.equal((html.match(/class="fv-marca-row/g) || []).length, 9, 'nueve jugadores de campo (sin Ninguno)');
  // La previa por llamada directa también rechaza al arquero por casilla 0 o pos PT.
  D.prev = null;
  T.previewDe({ dataset: { fvprev: 'rival|5|0' } });
  assert.equal(D.prev, null, 'HN/HA no muestra previa del arquero por casilla 0');
  D.prev = null;
  T.previewDe({ dataset: { fvprev: 'rival|5|5' } });
  assert.equal(D.prev, null, 'HN/HA no muestra previa del arquero por pos PT');
  D.mio.slots[5].mark = 1;
  T.previewDe({ dataset: { fvprev: 'rival|5|0' } });
  assert.ok(D.prev && D.prev.tipo === 'rival' && D.prev.rival === 0, 'zonas sí permite previa del arquero');
}

/* ---------- 2. aviso del objetivo inválido, sin escribir nada solo ---------- */
{
  D.mio = modelo();
  D.rival = rivalModelo();
  D.indSlot = 5; D.menu = 'individual'; D.capa = 'marcaje'; D.prev = null;
  D.mio.slots[5].mark = 2;
  D.mio.slots[5].rival = 0;
  const html = T.individualHTML();
  assert.match(html, /El objetivo guardado era el arquero; elige otro/, 'aviso breve y exacto bajo Marca a');
  assert.ok(html.indexOf('MARCA A') < html.indexOf('El objetivo guardado era el arquero'), 'el aviso va debajo de Marca a');
  assert.ok(html.indexOf('El objetivo guardado era el arquero') < html.indexOf('fv-marca-lista'), 'el aviso precede a la lista y queda visible');
  assert.doesNotMatch(html, /Ninguno/, 'la lista ya no muestra Ninguno');
  assert.doesNotMatch(html, /fv-marca-row on/, 'sin rival elegible ninguna fila queda elegida');
  assert.equal(D.mio.slots[5].rival, 0, 'no se escribe nada solo');
  for (const modo of [2, 3]){
    D.mio.slots[5].mark = modo;
    D.mio.slots[5].rival = 1;
    assert.doesNotMatch(T.individualHTML(), /El objetivo guardado era el arquero/, 'sin objetivo inválido no hay aviso (' + modo + ')');
  }
}

/* ---------- 3. clase y color propio del arquero rival ---------- */
{
  D.mio = modelo();
  D.rival = rivalModelo();
  D.rival.slots[0].pos = 'PT';
  D.capa = 'marcaje'; D.sel = 5; D.prev = null;
  D.mio.slots[5].mark = 1;
  const html = T.capaInteriorHTML(D.mio, false);
  assert.match(html, /class="fv-rdot ep-line-gk[^"]*"[^>]*left:39%;top:28%/,
    'el punto del arquero rival usa ep-line-gk en espejo');
  D.prev = { tipo: 'rival', casilla: 5, rival: 0 };
  const prev = T.previewCapaHTML(D.mio, false);
  assert.match(prev, /class="fv-rdot fv-prev-op ep-line-gk/, 'la previa de Marca a también usa ep-line-gk');
  assert.match(css, /\.fv-root \.fv-rdot\.ep-line-gk,\.fv-root \.fv-prev-op\.ep-line-gk\{background:#7A5E12;border-color:#F2D24A;\}/,
    'el arquero rival tiene color propio dorado oscuro en punto y previa');
  assert.doesNotMatch(css, /\.fv-rdot\.ep-line-gk[^}]*E05A55/, 'el arquero rival no se confunde con el rojo');
}

/* ---------- 4. posiciones abiertas en el flujo ---------- */
{
  D.mio = modelo();
  D.indSlot = 5; D.sel = 5; D.prev = null; D.cmp = null;
  D.mio.nombres[5] = 'Nombre muy largo de un jugador para probar el desborde';
  const html = T.posInfoHTML();
  const det = html.indexOf('</details>');
  assert.ok(det > 0 && html.indexOf('<div class="fv-pos-lista"') > det, 'la lista de posiciones es hermana y va después del details');
  assert.match(html, /<details class="fv-possel"[^>]*><summary class="fv-poschip"[^>]*>[^<]*<svg[\s\S]*?<\/svg><\/summary><\/details><div class="fv-pos-lista"/,
    'la fila conserva nombre, navegación, dorsal y chip; la lista queda en el flujo');
  assert.doesNotMatch(html, /\bcol /, 'no vuelve la etiqueta vieja de columna');
  assert.doesNotMatch(css, /margin-right:78px/, 'sin margen fijo para el dorsal');
  assert.doesNotMatch(css, /\.fv-root \.fv-possel\[open\] summary\{position:absolute/, 'sin summary absoluto al abrir');
  assert.match(css, /\.fv-root \.fv-jugador-linea\{flex-wrap:wrap;\}/, 'la fila envuelve solo cuando la lista ocupa su línea');
  assert.match(css, /\.fv-root \.fv-jugador-linea:has\(\.fv-possel\[open\]\) \.fv-pos-lista\{display:grid;\}/,
    'la lista se muestra abierta en el flujo');
  assert.match(css, /\.fv-root \.fv-pos-lista\{[^}]*flex:1 0 100%;[^}]*order:10;/, 'la lista ocupa la línea siguiente');
  assert.match(css, /\.fv-root \.fv-jugador-nombre\{flex:1 1 auto;min-width:0;/, 'el nombre conserva su base flexible y no se recorta si hay espacio');
  assert.doesNotMatch(css, /:has\(\.fv-possel\[open\]\) \.fv-jugador-nombre\{flex-basis:0\}/, 'sin forzar al nombre a encogerse');
  D.mio.jugadores[5] = { dorsal: null };
  const sinDorsal = T.posInfoHTML();
  assert.doesNotMatch(sinDorsal, /fv-jugador-dorsal/, 'sin dorsal la fila no reserva hueco fijo');
  assert.match(sinDorsal, /<div class="fv-pos-lista"/, 'sin dorsal la lista sigue en el flujo');
}

/* ---------- 5. 1920×1080: el campo cede alto sin cambiar su proporción ---------- */
{
  assert.match(css, /@media \(min-width: 900px\)\{[\s\S]*?\.fv-root \.fv-pitchcol \.fv-cancha \.ep-pitch-field\{max-width:min\(100%, calc\(\(min\(92vh, 960px\) - 382px\) \* 1\.55125\)\);margin-inline:auto;\}/,
    'FV52: desde 900 px el campo se limita según el alto del modal y conserva la proporción 560:361 (aplica a las dos fuentes con y sin pendientes)');
  assert.match(css, /\.fv-root \.ep-pitch-field\{aspect-ratio:560\/361;/, 'la proporción del campo sigue siendo la misma');
  assert.match(css, /@media \(min-width: 1500px\)\{[\s\S]*?\.fv-root \.fv-work\{grid-template-columns:minmax\(0,2\.1fr\) minmax\(360px,1fr\);\}/,
    'a 1920 se conserva el crecimiento de columnas del modal grande');
}

console.log('FV51 correcciones: elegibilidad por pos PT, aviso, color de arquero, posiciones en flujo y 1920 OK');
