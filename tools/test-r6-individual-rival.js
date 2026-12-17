/* R6 · Rediseño FV: Config. individual y Rival (pantallas 8 y 11).
   Comprueba:
   1. CSS: cruz 3×3 de 44 px, centro como punto dorado sin botón, flechas
      activas en dorado; secciones en cajas con la activa en oro; «Marca a»
      con filas en dorado; cancha mini del rival espejada (azul a la derecha,
      verde centro, roja a la izquierda), puntos rojos y lista con quién lo
      marca; tokens --fv-* en oscuro y claro.
   2. individualHTML: cabecera nombre/dorsal/sigla; centro aria-hidden sin
      botón; secciones con data-fvcapa y activa; actitud defensiva y marcaje
      con ‹ valor ›; MARCA A visible («Ninguno» primero); nota conservada;
      marcaje solo en vivo y sin portero.
   3. rivalesHTML: lista visible, filas nombre + sigla con color, elegida en
      dorado, vista previa FV36 y fvRivalElegir.
   4. rivalCardHTML: nombre + chip del esquema, cancha mini espejada con
      zonas/líneas/puntos rojos con dorsal y lista de solo lectura con quién
      lo marca (jugador propio en dorado o «—»).
   5. Inventario: reemplazo declarado de fvRivalLista.

   node tools/test-r6-individual-rival.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const js = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const inventario = fs.readFileSync(path.join(__dirname, 'test-rediseno-inventario.js'), 'utf8');

function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function escA(v){ return esc(v).replace(/`/g, '&#96;'); }
function bloque(inicio, fin){
  const a = js.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(b > a, 'cierra ' + inicio);
  return js.slice(a, b);
}

/* ---------- 1. CSS R6: cruz, secciones, Marca a, cancha mini y tokens ---------- */
assert.match(css, /\.fv-root \.fv-compass\{display:grid;grid-template-columns:repeat\(3,44px\);grid-template-rows:repeat\(3,44px\);gap:6px;\s*justify-content:center;\}/,
  'R6 · cruz 3×3 de 44 px');
{
  const b = css.match(/\.fv-root \.fv-compass button\{[^}]*\}/);
  assert.ok(b && /width:44px;height:44px/.test(b[0]) && /background:var\(--fv-caja\)/.test(b[0]) && /border:1px solid var\(--fv-borde\)/.test(b[0]),
    'R6 · botones de la cruz de 44 px con tokens');
  const on = css.match(/\.fv-root \.fv-compass button\[aria-pressed="true"\]\{[^}]*\}/);
  assert.ok(on && /background:var\(--fv-oro-fondo\)/.test(on[0]) && /color:var\(--fv-oro-texto\)/.test(on[0]),
    'R6 · flecha activa en dorado');
  const centro = css.match(/\.fv-root \.fv-compass \.fv-centro\{[^}]*\}/);
  assert.ok(centro && /border-radius:50%/.test(centro[0]) && /background:var\(--fv-oro-activo\)/.test(centro[0]) && /pointer-events:none/.test(centro[0]),
    'R6 · centro de la cruz como punto dorado sin clic');
  assert.match(css, /\.fv-root \.fv-compass \.fv-centro\{[^}]*font-family:'Bebas Neue'[^}]*\}/,
    'R6 · dorsal del centro en Bebas Neue');
}
{
  const sec = css.match(/\.fv-root \.fv-seccion\{[^}]*\}/);
  assert.ok(sec && /cursor:pointer/.test(sec[0]) && /background:var\(--fv-caja\)/.test(sec[0]) && /border:1px solid var\(--fv-borde\)/.test(sec[0]) && /border-radius:12px/.test(sec[0]),
    'R6 · secciones en cajas con tokens y cursor pointer');
  const on = css.match(/\.fv-root \.fv-seccion\.is-capa\{[^}]*\}/);
  assert.ok(on && /border-color:var\(--fv-oro-borde\)/.test(on[0]) && /background:var\(--fv-oro-fondo\)/.test(on[0]),
    'R6 · sección activa con fondo y borde dorados');
}
{
  const linea = css.match(/\.fv-root \.fv-marca-row\{[^}]*\}/);
  assert.ok(linea && /min-height:44px/.test(linea[0]) && /background:var\(--fv-caja\)/.test(linea[0]) && /color:var\(--fv-texto\)/.test(linea[0]),
    'R6 · filas de «Marca a» con tokens');
  const on = css.match(/\.fv-root \.fv-marca-row\[aria-selected="true"\]\{[^}]*\}/);
  assert.ok(on && /background:var\(--fv-oro-fondo\)/.test(on[0]) && /color:var\(--fv-oro-texto\)/.test(on[0]),
    'R6 · rival elegido en dorado');
  const sig = css.match(/\.fv-root \.fv-sigla-linea\{[^}]*\}/);
  assert.ok(sig && /font-family:'Barlow Condensed'/.test(sig[0]) && /font-weight:700/.test(sig[0]),
    'R6 · sigla con color de línea');
  assert.match(css, /\.fv-root \.fv-sigla-linea\.ep-line-def\{background:var\(--fv-sig-def-fondo\);color:var\(--fv-sig-def-texto\);\}/,
    'R6 · sigla de defensa con tokens de línea');
  assert.match(css, /\.fv-root \.fv-sigla-linea\.ep-line-att\{background:var\(--fv-sig-att-fondo\);color:var\(--fv-sig-att-texto\);\}/,
    'R6 · sigla de ataque con tokens de línea');
}
{
  const mini = css.match(/\.fv-root \.fv-rival-mini\{[^}]*\}/);
  assert.ok(mini && /position:relative/.test(mini[0]) && /border-radius:10px/.test(mini[0]),
    'R6 · cancha mini del rival');
  const def = css.match(/\.fv-root \.fv-rm-def\{[^}]*\}/);
  assert.ok(def && /right:0/.test(def[0]) && /var\(--fv-zona-def\)/.test(def[0]), 'R6 · defensa azul a la derecha');
  const mid = css.match(/\.fv-root \.fv-rm-mid\{[^}]*\}/);
  assert.ok(mid && /left:31%/.test(mid[0]) && /var\(--fv-zona-mid\)/.test(mid[0]), 'R6 · zona media verde al centro');
  const att = css.match(/\.fv-root \.fv-rm-att\{[^}]*\}/);
  assert.ok(att && /left:0/.test(att[0]) && /var\(--fv-zona-att\)/.test(att[0]), 'R6 · ataque rojo a la izquierda');
  assert.match(css, /\.fv-root \.fv-rm-midline\{[^}]*\}/, 'R6 · línea de medio campo');
  assert.match(css, /\.fv-root \.fv-rm-circle\{[^}]*\}/, 'R6 · círculo central');
  const dot = css.match(/\.fv-root \.fv-rm-dot\{[^}]*\}/);
  assert.ok(dot && /background:var\(--fv-rival-dot\)/.test(dot[0]) && /color:var\(--fv-rival-dot-texto\)/.test(dot[0]) && /width:22px;height:22px/.test(dot[0]),
    'R6 · puntos rojos con dorsal');
  const fila = css.match(/\.fv-root \.fv-rival-fila\{[^}]*\}/);
  assert.ok(fila && /display:grid/.test(fila[0]) && /background:var\(--fv-caja\)/.test(fila[0]),
    'R6 · fila de la lista del rival');
  const por = css.match(/\.fv-root \.fv-rival-por\{[^}]*\}/);
  assert.ok(por && /color:var\(--fv-oro\)/.test(por[0]), 'R6 · quién lo marca en dorado');
}
assert.match(css, /--fv-blanco:#FFFFFF;/, 'R6 · token blanco');
assert.match(css, /--fv-rival-dot:#9B2C2C;/, 'R6 · token del punto rojo del rival');
assert.match(css, /:root\[data-theme="light"\] \.fv-root,[\s\S]{0,2200}--fv-rival-dot:#9B2C2C;/,
  'R6 · tema claro redefine los tokens nuevos');
assert.match(css, /\.fv-root \.fv-ind-dorsal\{[^}]*font-size:20px;[^}]*color:var\(--fv-oro\);/,
  'R6 · dorsal de la cabecera en dorado');

/* ---------- 2. individualHTML ---------- */
const D = {
  mio: null, rival: null, capa: 'estado', sel: null, menu: 'individual', indSlot: 5,
  rivalAbierta: false,
};
const ctx = {
  D,
  window: {},
  PES5_PLANTILLA: PES5_PLANTILLA,
  esc: esc,
  escA: escA,
  nombreDe: (m, idx) => (m.nombres && m.nombres[idx]) || ('Jugador ' + idx),
  jugadorDe: (m, idx) => ({ dorsal: (m.dorsales && m.dorsales[idx]) != null ? m.dorsales[idx] : idx + 1 }),
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  esVertical: () => false,
  esDefecto: () => false,
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', MP: 'mid', DC: 'att' },
  ICONO: { prev: '<svg class="ic-prev"/>', next: '<svg class="ic-next"/>' },
  ACTITUD: ['Alto', 'Normal', 'Bajo'],
  MARCAJE: ['Marcaje', 'Zonas', 'Al hombre normal', 'Al hombre agresivo'],
};
vm.createContext(ctx);
vm.runInContext([
  bloque('function marcajeAlHombre(', 'function flechasTrasClic('),
  bloque('function flechasTrasClic(', 'const ESTRATEGIAS'),
  bloque('function cicloHTML(', 'function ajustesHTML('),
  bloque('function rivalTexto(', 'function individualHTML('),
  bloque('function individualHTML(', 'function lanzadoresHTML('),
].join('\n') + '\nthis.T = { individualHTML, rivalesHTML };', ctx, { filename: 'formacion-vivo.js (bloques R6)' });
const T = ctx.T;

function modeloR6(){
  const nombres = ['Portero', 'Enzo Pérez', 'Samuel', 'Leonardo', 'Mateo Iturra', 'Redondo', 'Fernández', 'Jaider', 'Óscar Ferro', 'Hechicero', 'Kocmoc'];
  const dorsales = [24, 3, 25, 6, 4, 23, 8, 28, 10, 26, 19];
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 5 + i * 4, y: 10 + i * 3, pos: i === 0 ? 'PT' : (i === 5 ? 'CC' : (i >= 9 ? 'DC' : 'CT')),
      prof: 5, lat: 6, act: i === 5 ? 2 : 1, mark: 0, rival: null, flechas: i === 5 ? ['arriba-dcha', 'abajo'] : [] });
  }
  return { slots: slots, orden: slots.map((_, i) => i), nombres: nombres, dorsales: dorsales };
}
function reiniciarR6(){
  D.mio = modeloR6();
  D.rival = null;
  D.capa = 'estado';
  D.menu = 'individual';
  D.indSlot = 5;
  D.sel = 5;
  D.rivalAbierta = false;
}
function rivalR6(){
  const nombres = { 0: 'Cech', 1: 'V. Gonzalez', 2: 'R. Ferdinand', 3: 'Ramsés II', 4: 'Tutankamón',
    5: 'Tukulti-Ninurta', 6: 'Asurbanipal', 7: 'Mostovoi', 8: 'Emile Heskey', 9: "N'Zogbia", 10: 'Yashapek' };
  const pos = ['PT', 'CT', 'CT', 'DD', 'DI', 'CC', 'CC', 'CDR', 'CIZ', 'DC', 'DC'];
  const slots = pos.map(function(p, i){ return { pos: p, x: i === 0 ? 2 : 10 + i * 3, y: i === 0 ? 24 : 8 + i * 3, prof: 5, lat: 6 }; });
  return { orden: slots.map((_, i) => i), slots: slots, nombres: nombres,
    ids: slots.map((_, i) => i) };
}
function nombreRival(m, idx){ return m.nombres && m.nombres[idx] ? m.nombres[idx] : ('R' + idx); }

{
  reiniciarR6();
  // Una marca al hombre con rival elegido para ver la lista completa.
  D.mio.slots[5].mark = 2;
  D.mio.slots[5].rival = 1;
  D.capa = 'ataque';
  D.rival = { slots: [{ pos: 'PT' }, { pos: 'CC' }, { pos: 'DC' }], orden: [0, 1, 2], nombres: { 0: 'Cech', 1: 'V. Gonzalez', 2: 'Yashapek' } };
  const html = T.individualHTML();
  assert.match(html, /<div class="fv-ind-cab"><span class="fv-ind-nombre">Redondo<\/span><span class="fv-ind-dorsal" aria-label="Dorsal 23">#23<\/span><span class="fv-sigla-linea ep-line-mid">CC<\/span><\/div>/,
    'R6 · cabecera con nombre, dorsal dorado y sigla con color de línea');
  assert.doesNotMatch(html, /fvIndSlot\(this\.value\)|fv-ind-jugador/, 'FV50 · no hay selector duplicado; navegación sigue por cancha y barra inferior');
  assert.equal((html.match(/<button[^>]*data-onclick="fvFlecha\(this\)"/g) || []).length, 8, 'R6 · ocho flechas en la cruz');
  assert.equal((html.match(/<button[^>]*class="on"[^>]*aria-pressed="true"/g) || []).length, 2, 'R6 · dos flechas activas en dorado');
  assert.match(html, /<span class="fv-centro" aria-hidden="true">23<\/span>/, 'R6 · centro con el dorsal, sin botón y aria-hidden');
  assert.doesNotMatch(html, /<button[^>]*class="[^"]*fv-centro|data-dir="[^"]*"[^>]*>23</, 'R6 · el centro no es botón');
  assert.ok(html.indexOf('<span class="fv-centro" aria-hidden="true">23</span>') < html.indexOf('ACTITUD DEFENSIVA'),
    'R6 · el centro vive dentro de la cruz de ataque');
  assert.match(html, /<section class="fv-seccion is-capa" data-fvcapa="ataque"><span class="fv-rotulo">ACTITUD ATACANTE<\/span>/,
    'R6 · sección ACTITUD ATACANTE activa con data-fvcapa');
  assert.ok(html.indexOf('data-fvcapa="ataque"') < html.indexOf('ACTITUD ATACANTE'), 'R6 · ataque envuelve su rótulo');
  assert.match(html, /<section class="fv-seccion" data-fvcapa="defensa">[\s\S]*?<span class="fv-etq">ACTITUD DEFENSIVA<\/span>[\s\S]*?data-onclick="fvCiclo\(this\)" data-g="ind" data-k="act" data-d="-1"[\s\S]*?<output>Bajo<\/output>[\s\S]*?data-onclick="fvCiclo\(this\)" data-g="ind" data-k="act" data-d="1"/,
    'R6 · ACTITUD DEFENSIVA con ‹ valor › y valor actual');
  assert.match(html, /<section class="fv-seccion" data-fvcapa="marcaje">[\s\S]*?<span class="fv-etq">MARCAJE<\/span>[\s\S]*?<output>Al hombre normal<\/output>/,
    'R6 · MARCAJE con ‹ valor › y sus cuatro valores');
  assert.match(html, /<span class="fv-rotulo">MARCA A<\/span><div class="fv-marca-a" role="listbox" aria-label="Marca a">/,
    'R6 · rótulo MARCA A y lista visible debajo');
  assert.equal((html.match(/class="fv-marca-row/g) || []).length, 3, 'FV50 · HN excluye al arquero y conserva «Ninguno» + los dos jugadores de campo disponibles');
  assert.doesNotMatch(html, /data-v="0"/, 'FV50 · el arquero rival no aparece en la lista HN');
  assert.ok(html.indexOf('>Ninguno<') < html.indexOf('>V. Gonzalez<'), 'R6 · «Ninguno» va primero');
  assert.match(html, /class="fv-marca-row on" role="option" aria-selected="true"[^>]*data-v="1">\s*<span class="fv-marca-nombre">V\. Gonzalez<\/span><span class="fv-sigla-linea ep-line-mid">CC<\/span>/,
    'R6 · rival elegido en dorado con su sigla');
  assert.ok(html.includes('Se guarda por puesto del rival: si el rival cambia a ese jugador, marca al que entra en su lugar.'),
    'R6 · se conserva la nota de «Marca a»');
  assert.equal((html.match(/class="fv-seccion[^"]*is-capa[^"]*"[^>]*data-fvcapa="([^"]+)"/g) || []).length, 1,
    'R6 · una sola sección activa');
  for (const capa of ['ataque', 'defensa', 'marcaje']){
    D.capa = capa;
    const h = T.individualHTML();
    const activas = h.match(/class="fv-seccion[^"]*is-capa[^"]*"[^>]*data-fvcapa="([^"]+)"/g) || [];
    assert.equal(activas.length, 1, 'R6 · una sola sección activa para ' + capa);
    assert.ok(activas[0].includes('data-fvcapa="' + capa + '"'), 'R6 · la activa es ' + capa);
  }
  D.capa = 'ataque';
}

/* Marcaje: solo en vivo, solo con la lista a partir de «Al hombre», y sin portero. */
{
  reiniciarR6();
  D.mio.slots[5].mark = 1;
  let html = T.individualHTML();
  assert.match(html, /data-fvcapa="marcaje"/, 'R6 · en vivo el jugador de campo tiene sección MARCAJE');
  assert.doesNotMatch(html, /MARCA A|fv-marca-a/, 'R6 · con Marcaje/Zonas no se ofrece aún la lista MARCA A');

  reiniciarR6();
  ctx.esDefecto = () => true;
  html = T.individualHTML();
  assert.ok(!html.includes('data-fvcapa="marcaje"') && !html.includes('MARCAJE'), 'R6 · en la formación por defecto no hay marcaje');
  assert.ok(!html.includes('fv-marca-a'), 'R6 · sin lista de marcaje en la formación por defecto');

  ctx.esDefecto = () => false;
  reiniciarR6();
  D.indSlot = 0; D.sel = 0;
  html = T.individualHTML();
  assert.ok(html.includes('data-fvcapa="ataque"') && html.includes('data-fvcapa="defensa"'), 'R6 · el portero conserva ataque y defensa');
  assert.ok(!html.includes('data-fvcapa="marcaje"'), 'R6 · el portero no tiene marcaje');

  reiniciarR6();
  D.indSlot = null;
  html = T.individualHTML();
  assert.ok(html.includes('actitud atacante') && !html.includes('data-fvcapa'), 'R6 · sin titular queda la ayuda y ninguna sección');
}

/* rivalesHTML: filas siempre visibles, vista previa y clic. */
{
  reiniciarR6();
  D.rival = rivalR6();
  D.indSlot = 5;
  const s = { rival: 2 };
  const html = T.rivalesHTML(s);
  assert.match(html, /<div class="fv-marca-a" role="listbox" aria-label="Marca a"><ul class="fv-marca-lista">/, 'R6 · lista visible de rivales');
  assert.equal((html.match(/class="fv-marca-row/g) || []).length, 12, 'R6 · «Ninguno» más los once rivales');
  assert.match(html, /class="fv-marca-row on" role="option" aria-selected="true"[^>]*data-v="2">\s*<span class="fv-marca-nombre">R\. Ferdinand<\/span><span class="fv-sigla-linea ep-line-def">CT<\/span>/,
    'R6 · el rival elegido queda dorado y con su sigla');
  assert.match(html, /data-fvprev="rival\|5\|2"[^>]*data-onclick="fvRivalElegir\(this\)" data-v="2"/, 'R6 · conserva vista previa FV36 y fvRivalElegir');
  assert.doesNotMatch(html, /fvRivalLista\(\)|fv-rival-btn|aria-expanded/, 'R6 · ya no hay desplegable');
}

/* ---------- 3. rivalCardHTML ---------- */
const D2 = { rival: null, mio: null, nombreRival: 'Guaraní AF' };
const rivalesNombres = { 0: 'Cech', 1: 'V. Gonzalez', 2: 'R. Ferdinand', 3: 'Ramsés II', 4: 'Tutankamón',
  5: 'Tukulti-Ninurta', 6: 'Asurbanipal', 7: 'Mostovoi', 8: 'Emile Heskey', 9: "N'Zogbia", 10: 'Yashapek' };
const rivalPos = ['PT', 'CT', 'CT', 'DD', 'DI', 'CC', 'CC', 'CDR', 'CIZ', 'DC', 'DC'];
const RIVAL_CARD = {
  lado: 'visitante',
  cambiosRestantes: 2,
  orden: Array.from({ length: 24 }, function(_, i){ return i; }),
  slots: rivalPos.map(function(pos, i){
    return { pos: pos, x: i === 0 ? 2 : 10 + i * 3, y: i === 0 ? 24 : 8 + i * 3, prof: 5, lat: 6 };
  }),
  nombres: rivalesNombres,
  ids: Array.from({ length: 24 }, function(_, i){ return i; }),
};
const ctxRival = {
  D: D2,
  esc: esc,
  escA: escA,
  util: function(){ return { pctX: function(x){ return x / 49 * 100; }, pctY: function(x, y){ return y / 48 * 100; } }; },
  esquemaTexto: function(){ return '4-4-2'; },
  enPartido: function(){ return true; },
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', CDR: 'mid', CIZ: 'mid', DC: 'att' },
  nombreDe: function(m, idx){ return m.nombres && m.nombres[idx] != null ? m.nombres[idx] : ('J' + idx); },
  jugadorDe: function(m, idx){
    if (m === D2.mio) return { dorsal: 1 + (idx % 11) };
    return { dorsal: 20 + (idx % 10) };
  },
  dorsalTexto: function(j){ return j && j.dorsal != null ? String(j.dorsal) : ''; },
};
vm.createContext(ctxRival);
vm.runInContext(bloque('function rivalCardHTML(', 'function nombreDeEquipo(') + '\nthis.rivalCardHTML = rivalCardHTML;', ctxRival);

{
  D2.rival = RIVAL_CARD;
  D2.mio = {
    orden: Array.from({ length: 11 }, function(_, i){ return i; }),
    slots: Array.from({ length: 11 }, function(_, i){
      return { mark: i === 4 ? 2 : (i === 5 ? 1 : 0), rival: i === 4 ? 2 : (i === 5 ? 6 : null) };
    }),
    nombres: { 4: 'Mateo Iturra', 5: 'Redondo' },
  };
  const html = ctxRival.rivalCardHTML();
  assert.match(html, /<div class="fv-rival">/, 'R6 · rival como contenido del panel');
  assert.match(html, /<div class="fv-rival-cab"><span class="fv-rival-nombre">Guaraní AF<\/span><span class="fv-rival-esquema" aria-label="Esquema">4-4-2<\/span><span class="fv-rival-cambios"[^>]*>Cambios: <b>2<\/b><\/span><\/div>/,
    'R6/R7 · nombre del rival, chip del esquema y cambios restantes');
  assert.match(html, /class="fv-rival-cambios"[^>]*>Cambios: <b>2<\/b><\/span>/,
    'R7 · vuelven los cambios restantes del rival en la cabecera');
  const rivalSin = Object.assign({}, RIVAL_CARD, { cambiosRestantes: null });
  D2.rival = rivalSin;
  assert.match(ctxRival.rivalCardHTML(), /Cambios: <b>—<\/b>/, 'R7 · sin dato de cambios muestra «—»');
  D2.rival = RIVAL_CARD;
  assert.match(html, /<div class="fv-rival-mini" role="img" aria-label="Cancha del rival">/, 'R6 · cancha mini con aria-label');
  assert.match(html, /<span class="fv-rm-z fv-rm-def"[^>]*><\/span><span class="fv-rm-z fv-rm-mid"[^>]*><\/span><span class="fv-rm-z fv-rm-att"[^>]*><\/span>/,
    'R6 · tres zonas desde su lado (azul derecha, verde centro, roja izquierda)');
  assert.match(html, /fv-rm-midline/, 'R6 · líneas de cancha');
  assert.match(html, /fv-rm-circle/, 'R6 · círculo central');
  assert.equal((html.match(/class="fv-rm-dot/g) || []).length, 11, 'R6 · once puntos rojos');
  const puntos = [...html.matchAll(/<span class="fv-rm-dot[^"]*" style="left:([\d.]+)%;top:([\d.]+)%;">(\d+)<\/span>/g)];
  assert.equal(puntos.length, 11, 'R6 · cada punto lleva dorsal y posición');
  assert.ok(Number(puntos[0][1]) > 90, 'R6 · su arquero queda a la derecha (cancha espejada)');
  assert.ok(Number(puntos[1][1]) > 50 && Number(puntos[1][1]) > Number(puntos[0][1]) - 100, 'R6 · los puntos se espejan horizontalmente');
  assert.ok(puntos.every(function(p){ return /\d/.test(p[3]); }), 'R6 · todos los puntos muestran dorsal');
  assert.equal((html.match(/class="fv-rival-fila"/g) || []).length, 11, 'R6 · lista de solo lectura con los once');
  assert.match(html, /<div class="fv-rival-fila"><span class="fv-rival-num">22<\/span><span class="fv-rival-jugador">R\. Ferdinand<\/span><span class="fv-sigla-linea ep-line-def">CT<\/span><span class="fv-rival-por">Mateo Iturra<\/span><\/div>/,
    'R6 · fila dorsal · nombre · sigla con color · quién lo marca en dorado');
  assert.match(html, /<div class="fv-rival-fila"><span class="fv-rival-num">26<\/span><span class="fv-rival-jugador">Asurbanipal<\/span><span class="fv-sigla-linea ep-line-mid">CC<\/span><span class="fv-rival-por sin">—<\/span><\/div>/,
    'R6 · con marcaje Zonas no se muestra como marcador: «—»');
  assert.ok(html.includes('Solo lectura. La última columna dice quién lo marca.'), 'R6 · nota de solo lectura');
  assert.doesNotMatch(html, /<button|<select|data-onclick/, 'R6 · tarjeta del rival completamente de solo lectura');
  assert.doesNotMatch(html, /Supl\. Res\./, 'R6 · sin la fila técnica anterior');
}

/* ---------- 4. Inventario: reemplazo declarado ---------- */
assert.match(inventario, /'8_config_individual_rival': \{[\s\S]{0,250}fvRivalLista: \{ attr: 'data-onclick', fn: 'fvRivalElegir' \}/,
  'R6 · el inventario declara el reemplazo de fvRivalLista por la lista visible con fvRivalElegir');

console.log('R6 · Config. individual (cabecera, cruz, secciones, Marca a) y Rival: todo OK');
