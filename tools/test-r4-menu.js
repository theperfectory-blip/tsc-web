/* R4 — rediseño FV: menú de 6 con miga y submenús simples (pantallas 4, 6, 7 y 9).
   Comprueba:
   1. Menú inicial 3×2 con ícono Lucide arriba y texto abajo; Rival solo en vivo.
   2. Miga «‹ Menú / Alineación» (y segundo nivel) en vez de «Volver», con el
      mismo handler fvVolver; el menú desaparece al entrar en un submenú.
   3. Ajustes equipo: filas compactas «etiqueta ……… [‹ valor ›]» para Nivel,
      Sistema defensivo, Línea, Presión, Fuera de juego y Contraataque; Líbero
      como fila con selector y la nota «Solo con sistema Líbero».
   4. Ajustes estrategia: solo AUTO 1, AUTO 2 y AUTO 3 con flechas ‹ valor ›,
      sin «Modo de estrategia» y sin Alineación A/B seleccionable.
   5. Lanzador / Capitán: marca corta dorada (C, CI, CD, TL, TC, P), etiqueta y
      selector de jugador; solo titulares.
   6. CSS con tokens --fv-* en oscuro y claro; los ciclos de estrategia siguen
      delegando en fvEstrategia (mismo pedido, mismo deshacer).

   node tools/test-r4-menu.js */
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

/* ---------- 1. CSS del menú, la miga y las filas compactas ---------- */
assert.match(css, /\.fv-root \.fv-menu-bar\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:6px;flex:none;\}/,
  'R4 · menú en rejilla de 3 columnas');
assert.match(css, /\.fv-root \.fv-menu-bar \.fv-mi-menu\{display:flex;flex-direction:column;[^}]*height:50px;min-height:50px;/,
  'R4 · botón con ícono arriba y texto abajo');
assert.match(css, /\.fv-root \.fv-menu-bar \.fv-mi-menu\{[^}]*background:var\(--fv-caja\)[^}]*color:var\(--fv-texto\)/,
  'R4 · botón del menú con tokens de caja, borde y texto');
assert.match(css, /\.fv-root \.fv-mi-menu svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.9/,
  'R4 · ícono Lucide de trazo');
assert.match(css, /\.fv-root \.fv-miga-btn\{[^}]*height:32px;[^}]*background:transparent;color:var\(--fv-oro\)/,
  'R4 · miga «‹ Menú» compacta y dorada');
assert.match(css, /\.fv-root \.fv-miga-btn svg\{[^}]*stroke:currentColor;stroke-width:2\.2/,
  'R4 · chevron de la miga con SVG');
assert.match(css, /\.fv-root \.fv-ruta-txt\{[^}]*color:var\(--fv-texto\);/,
  'R4 · título de la miga en texto normal');
assert.match(css, /\.fv-root \.fv-fila-ajuste\{display:flex;align-items:center;gap:8px;min-height:40px;padding:2px;/,
  'R4 · fila compacta de ajustes');
assert.match(css, /\.fv-root \.fv-fila-ajuste \.fv-leader\{[^}]*border-bottom:1px dotted var\(--fv-borde\)/,
  'R4 · guía punteada entre etiqueta y valor');
assert.match(css, /\.fv-root \.fv-fila-ajuste \.fv-ciclo\{[^}]*border:1px solid var\(--fv-borde\)[^}]*background:var\(--fv-caja\)/,
  'R4 · caja del selector ‹ valor › con tokens');
assert.match(css, /\.fv-root \.fv-fila-ajuste \.fv-ciclo button\{width:34px;height:34px;/,
  'R4 · flechas compactas de 34 px');
assert.match(css, /\.fv-root \.fv-fila-ajuste \.fv-ciclo output\{min-width:112px;text-align:center;font-weight:700;font-size:14px;/,
  'R4 · valor central del ciclo');
assert.match(css, /\.fv-root \.fv-marca\{[^}]*border:1px solid var\(--fv-oro-borde\)[^}]*background:var\(--fv-oro-fondo\)[^}]*color:var\(--fv-oro-texto\)/,
  'R4 · marca corta dorada de lanzadores');
assert.match(css, /\.fv-root \.fv-fila-ajuste \.fv-selector\{[^}]*background:var\(--fv-caja\)[^}]*color:var\(--fv-texto\)/,
  'R4 · selector de jugador con tokens');
assert.match(css, /:root\[data-theme="light"\] \.fv-root,[\s\S]{0,1600}--fv-caja:#F5F7FA;/,
  'R4 · el tema claro redefine los tokens usados por R4');

/* ---------- 2. menú de 6, Rival solo en vivo y miga ---------- */
const ctxMenu = {
  MENUS: [['alineacion', 'Alineación'], ['equipo', 'Ajustes equipo'], ['estrategia', 'Ajustes estrategia'],
    ['lanzador', 'Lanzador / Cap.'], ['rapida', 'Config. rápida']],
  D: { menu: null, mio: {}, menuNivel: null, indSlot: null, rival: null },
  esc: esc, escA: escA,
  ICONO: { prev: '<svg class="chevron"></svg>' },
  esDefecto: function(){ return false; },
  puedeEditar: function(){ return true; },
  listaHTML: function(){ return '<div class="lista-plantel"></div>'; },
  fichaHTML: function(){ return '<div class="ficha"></div>'; },
  esquemaSubHTML: function(){ return '<div class="esquemas"></div>'; },
  ajustesHTML: function(){ return '<div class="ajustes"></div>'; },
  estrategiaHTML: function(){ return '<div class="estrategias"></div>'; },
  individualHTML: function(){ return '<div class="individual"></div>'; },
  lanzadoresHTML: function(){ return '<div class="lanzadores"></div>'; },
  rapidaHTML: function(){ return '<div class="rapida"></div>'; },
  rivalCardHTML: function(){ return '<div class="rival-card"></div>'; },
  nombreConDorsal: function(m, idx){ return '#9 Jugador ' + idx; },
};
ctxMenu.window = ctxMenu;
vm.createContext(ctxMenu);
vm.runInContext([
  bloque('function menusDe(', 'function rutaHTML('),
  bloque('function rutaHTML(', 'function menuHTML('),
  bloque('function menuHTML(', '/* ---------- lista ---------- */'),
].join('\n') + '\nthis.menusDe = menusDe; this.rutaHTML = rutaHTML; this.menuHTML = menuHTML;', ctxMenu);

{
  const menus = ctxMenu.menusDe();
  assert.equal(menus.length, 6, 'R4 · en vivo el menú tiene 6 accesos');
  assert.deepEqual(menus.map(function(m){ return m[1]; }),
    ['Alineación', 'Ajustes equipo', 'Ajustes estrategia', 'Lanzador / Cap.', 'Config. rápida', 'Rival'],
    'R4 · nombres y orden del menú');
  ctxMenu.esDefecto = function(){ return true; };
  assert.equal(ctxMenu.menusDe().length, 5, 'R4 · en la formación por defecto no hay Rival');
  assert.ok(!ctxMenu.menusDe().some(function(m){ return m[0] === 'rival'; }), 'R4 · Rival solo en vivo');
  ctxMenu.esDefecto = function(){ return false; };
}

{
  const root = ctxMenu.menuHTML(false);
  assert.equal((root.match(/class="fv-mi fv-mi-menu"/g) || []).length, 6, 'R4 · seis botones en la rejilla');
  assert.equal((root.match(/<svg viewBox="0 0 24 24"/g) || []).length, 6, 'R4 · cada botón lleva su ícono Lucide');
  assert.match(root, /<div class="fv-menu-bar" role="group" aria-label="Menú del juego">/,
    'R4 · contenedor de la rejilla');
  ['Alineación', 'Ajustes equipo', 'Ajustes estrategia', 'Lanzador / Cap.', 'Config. rápida', 'Rival'].forEach(function(txt){
    assert.ok(root.indexOf('>' + txt + '</span></button>') >= 0, 'R4 · botón con el texto ' + txt);
  });
  assert.ok(root.indexOf('lista-plantel') > root.indexOf('fv-menu-bar'), 'R4 · el plantel va debajo del menú');

  ctxMenu.D.menu = 'equipo';
  const sub = ctxMenu.menuHTML(false);
  assert.doesNotMatch(sub, /fv-menu-bar/, 'R4 · al abrir un submenú desaparece la rejilla');
  assert.match(sub, /class="ajustes"/, 'R4 · el submenú muestra su contenido');
  assert.match(sub, /fv-panel-scroll/, 'R4 · el contenido conserva el área con scroll');
}

{
  ctxMenu.D.menu = null;
  ctxMenu.D.menuNivel = null;
  assert.equal(ctxMenu.rutaHTML(), '', 'R4 · sin menú no hay miga');
  ctxMenu.D.menu = 'equipo';
  ctxMenu.D.menuNivel = null;
  let ruta = ctxMenu.rutaHTML();
  assert.match(ruta, /<nav class="fv-ruta" aria-label="Ruta del menú">/, 'R4 · miga con rol de navegación');
  assert.match(ruta, /<button type="button" class="fv-miga-btn" data-onclick="fvVolver\(\)" aria-label="Volver al menú"><svg class="chevron"><\/svg>Menú<\/button>/,
    'R4 · «‹ Menú» conserva el handler fvVolver');
  assert.match(ruta, /<span class="fv-ruta-sep" aria-hidden="true">\/<\/span><span class="fv-ruta-txt">Ajustes equipo<\/span>/,
    'R4 · «‹ Menú / Ajustes equipo»');
  assert.doesNotMatch(ruta, />Volver</, 'R4 · ya no aparece el texto visible «Volver»');

  ctxMenu.D.menuNivel = 'Alineación auto.';
  ruta = ctxMenu.rutaHTML();
  assert.match(ruta, /Ajustes equipo <i aria-hidden="true">\/<\/i> Alineación auto\./,
    'R4 · segundo nivel de la miga');

  ctxMenu.D.menu = 'lanzador';
  ctxMenu.D.menuNivel = null;
  ruta = ctxMenu.rutaHTML();
  assert.match(ruta, /Lanzador \/ Capitán/, 'R4 · la miga usa el nombre completo del submenú');
}

/* ---------- 3. ajustes equipo: filas compactas y Líbero ---------- */
const ctxAjustes = {
  NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'],
  ABC: ['A', 'B', 'C'],
  SISTEMA: ['Normal', 'Líbero', 'Defensa en línea'],
  AJUSTES: [
    ['nivel', 'nivelAtaqueDefensa', 'Nivel', ['Manual', 'Auto def.', 'Normal', 'Auto atq.']],
    ['sistema', 'sistemaDefensivo', 'Sistema defensivo', ['Normal', 'Líbero', 'Defensa en línea']],
    ['linea', 'lineaDefensiva', 'Línea', ['A', 'B', 'C']],
    ['presion', 'zonaPresion', 'Presión', ['A', 'B', 'C']],
    ['offside', 'fueraDeJuego', 'Fuera de juego', ['A', 'B', 'C']],
    ['contra', 'contraataque', 'Contraataque', ['A', 'B', 'C']],
  ],
  ICONO: { prev: '<svg class="prev"></svg>', next: '<svg class="next"></svg>' },
  D: { mio: null },
  esc: esc, escA: escA,
  nombreDe: function(m, idx){ return m.nombres[idx]; },
  jugadorDe: function(m, idx){ return m.jugadores && m.jugadores[idx] || { name:m.nombres[idx], foot:'Der.', stats:{psf:70,efe:70,pot:70,ppl:70,vpl:70,pre:70}, abilities:{pkKick:true} }; },
};
ctxAjustes.window = ctxAjustes;
vm.createContext(ctxAjustes);
vm.runInContext([
  bloque('function cicloHTML(', 'function ajustesHTML('),
  bloque('function ajustesHTML(', 'function estrategiaHTML('),
].join('\n') + '\nthis.cicloHTML = cicloHTML; this.ajustesHTML = ajustesHTML;', ctxAjustes);

{
  const fila = ctxAjustes.cicloHTML('Nivel', ctxAjustes.NIVEL, 2, 'ajuste', 'nivel');
  assert.match(fila, /class="fv-linea fv-fila-ajuste"><span class="fv-etq">Nivel<\/span><span class="fv-leader" aria-hidden="true"><\/span>/,
    'R4 · etiqueta y guía punteada');
  assert.match(fila, /<output>Normal<\/output>/, 'R4 · valor actual en el centro');
  assert.match(fila, /data-onclick="fvCiclo\(this\)" data-g="ajuste" data-k="nivel" data-d="-1"/, 'R4 · flecha anterior de ajuste');
  assert.match(fila, /data-onclick="fvCiclo\(this\)" data-g="ajuste" data-k="nivel" data-d="1"/, 'R4 · flecha siguiente de ajuste');
}
{
  const m = {
    aj: { nivel: 2, sistema: 1, linea: 1, presion: 2, offside: 0, contra: 1, libero: 2 },
    slots: [{ pos: 'PT' }, { pos: 'CT' }, { pos: 'CT' }, { pos: 'CC' }],
    orden: [0, 1, 2, 3],
    nombres: ['Portero', 'Samuel', 'Leonardo', 'Medio'],
  };
  ctxAjustes.D.mio = m;
  const html = ctxAjustes.ajustesHTML();
  ['Nivel', 'Sistema defensivo', 'Línea', 'Presión', 'Fuera de juego', 'Contraataque'].forEach(function(txt){
    assert.ok(html.indexOf('<span class="fv-etq">' + txt + '</span>') >= 0, 'R4 · fila de ' + txt);
  });
  assert.equal((html.match(/class="fv-linea fv-fila-ajuste/g) || []).length, 7, 'R4 · seis ajustes y Líbero');
  assert.match(html, /<span class="fv-etq">Líbero<\/span><span class="fv-leader" aria-hidden="true"><\/span><span class="fv-ciclo"><button type="button" aria-label="Líbero anterior" data-onclick="fvCiclo\(this\)" data-g="libero" data-d="-1">/,
    'FV49 · Líbero usa el mismo control ‹ valor › que las demás filas');
  assert.match(html, /<output>Leonardo<\/output>/, 'R4 · Líbero marca el CT actual');
  assert.match(html, /data-g="libero" data-d="1"[^>]*>/, 'FV49 · flecha siguiente de Líbero');
  assert.doesNotMatch(html, /<select[^>]*fvLibero/, 'FV49 · Líbero ya no es un desplegable');
  assert.match(html, /<p class="fv-hint">Solo con sistema Líbero\. Tiene que ser un CT titular\.<\/p>/,
    'R4 · nota de Líbero');

  m.aj.sistema = 0;
  const sinLibero = ctxAjustes.ajustesHTML();
  assert.doesNotMatch(sinLibero, /Líbero|fvLibero/, 'R4 · sin sistema Líbero no se ofrece el selector');
}

/* ---------- 4. estrategia: AUTO 1..3 con flechas, sin modo ni A/B ---------- */
const ctxEstrategia = {
  PES5_PLANTILLA: PES5_PLANTILLA,
  ESTRATEGIAS: PES5_PLANTILLA.NOMBRES_ESTRATEGIA.slice(0, 11),
  BOTONES_AUTO: ['AUTO 1', 'AUTO 2', 'AUTO 3'],
  ICONO: { prev: '<svg class="prev"></svg>', next: '<svg class="next"></svg>' },
  D: { mio: null },
  esc: esc, escA: escA,
};
ctxEstrategia.window = ctxEstrategia;
vm.createContext(ctxEstrategia);
vm.runInContext(bloque('function estrategiaHTML(', 'function rivalTexto(')
  + '\nthis.estrategiaHTML = estrategiaHTML;', ctxEstrategia);

{
  ctxEstrategia.D.mio = { cab: { botones: [0, 0, 2, 10] } };
  const html = ctxEstrategia.estrategiaHTML();
  assert.match(html, /<span class="fv-etq">AUTO 1<\/span>/, 'R4 · AUTO 1');
  assert.match(html, /<span class="fv-etq">AUTO 2<\/span>/, 'R4 · AUTO 2');
  assert.match(html, /<span class="fv-etq">AUTO 3<\/span>/, 'R4 · AUTO 3');
  assert.equal((html.match(/<output>/g) || []).length, 3, 'R4 · una salida por AUTO');
  assert.equal((html.match(/data-onclick="fvCiclo\(this\)" data-g="estrategia"/g) || []).length, 6,
    'R4 · dos flechas por AUTO con fvCiclo (grupo estrategia)');
  assert.equal((html.match(/<select|<option/g) || []).length, 0, 'R4 · sin desplegable: patrón ‹ valor ›');
  assert.doesNotMatch(html, /Modo de estrategia|modo de estrategia/i, 'R4 · sin control de modo de estrategia');
  assert.doesNotMatch(html, /Alineación [AB]/, 'R4 · sin Alineación A/B');
  assert.ok(html.indexOf('<output>' + PES5_PLANTILLA.NOMBRES_ESTRATEGIA[2] + '</output>') >= 0,
    'R4 · AUTO 2 muestra su estrategia');
  assert.ok(html.indexOf('<output>' + PES5_PLANTILLA.NOMBRES_ESTRATEGIA[10] + '</output>') >= 0,
    'R4 · AUTO 3 muestra su estrategia');

  ctxEstrategia.D.mio = { cab: { botones: [0, 11, 0, 12] } };
  const ab = ctxEstrategia.estrategiaHTML();
  assert.match(ab, /<output>Alineación A<\/output>/, 'R4 · el 11 del juego se ve como valor actual');
  assert.match(ab, /<output>Alineación B<\/output>/, 'R4 · el 12 del juego se ve como valor actual');
  assert.doesNotMatch(ab, /<option/, 'R4 · 11/12 no se vuelven opciones');
}

/* ---------- 5. lanzador / capitán: marcas y selector de jugador ---------- */
const ctxLanz = {
  LANZADORES: [
    ['cap', 'capitan', 'Capitán', 'C'],
    ['ckl', 'cornerIzquierdo', 'Córner izq.', 'CI'],
    ['ckr', 'cornerDerecho', 'Córner der.', 'CD'],
    ['tll', 'tiroLibreLargo', 'Tiro libre largo', 'TL'],
    ['tlc', 'tiroLibreCorto', 'Tiro libre corto', 'TC'],
    ['pk', 'penal', 'Penal', 'P'],
  ],
  D: { mio: null },
  esc: esc, escA: escA,
  nombreDe: function(m, idx){ return m.nombres[idx]; },
  jugadorDe: function(m, idx){ return m.jugadores && m.jugadores[idx] || { name:m.nombres[idx], foot:'Der.', stats:{psf:70,efe:70,pot:70,ppl:70,vpl:70,pre:70}, abilities:{pkKick:true} }; },
};
ctxLanz.window = ctxLanz;
vm.createContext(ctxLanz);
vm.runInContext(bloque('function lanzadoresHTML(', 'function presetTexto(')
  + '\nthis.lanzadoresHTML = lanzadoresHTML;', ctxLanz);

{
  const m = {
    orden: Array.from({ length: 14 }, function(_, i){ return i; }),
    nombres: Array.from({ length: 14 }, function(_, i){ return 'Jugador ' + i; }),
    cab: { lanzadores: { cap: 6, ckl: 1, ckr: 2, tll: 3, tlc: 4, pk: 5 } },
  };
  ctxLanz.D.mio = m;
  const html = ctxLanz.lanzadoresHTML();
  const marcas = ['C', 'CI', 'CD', 'TL', 'TC', 'P'].map(function(txt){
    return '<span class="fv-marca" aria-hidden="true">' + txt + '</span>';
  });
  marcas.forEach(function(frag){ assert.ok(html.indexOf(frag) >= 0, 'R4 · marca corta ' + frag); });
  ['Capitán', 'Córner izq.', 'Córner der.', 'Tiro libre largo', 'Tiro libre corto', 'Penal'].forEach(function(txt){
    assert.ok(html.indexOf('<span class="fv-etq">' + txt + '</span>') >= 0, 'R4 · etiqueta ' + txt);
  });
  ['cap', 'ckl', 'ckr', 'tll', 'tlc', 'pk'].forEach(function(k){
    assert.ok(html.indexOf('data-onchange="fvLanzador(this)" data-k="' + k + '"') >= 0, 'R4 · selector de ' + k);
  });
  assert.equal((html.match(/class="fv-linea fv-fila-ajuste fv-fila-lanzador"/g) || []).length, 6,
    'R4 · seis filas de lanzador con detalle responsivo');
  assert.match(html, /Pie hábil: Der\./, 'R4 · la fila informa el pie hábil del jugador asignado');
  assert.match(html, /<option value="6" selected>Jugador 6<\/option>/, 'R4 · el capitán actual queda marcado');
  const opciones = (html.match(/<option /g) || []).length;
  assert.equal(opciones, 6 * 11, 'R4 · solo los 11 titulares por fila');
  assert.doesNotMatch(html, /Jugador 1[1-3]/, 'R4 · los suplentes no se ofrecen como lanzadores');
  assert.match(html, /<p class="fv-hint">Solo titulares\. Si sale por cambio, el juego le pasa el rol al que entra\.<\/p>/,
    'R4 · nota de solo titulares');

  m.cab.lanzadores.cap = 12;
  const fuera = ctxLanz.lanzadoresHTML();
  assert.match(fuera, /<option value="12" selected disabled>Jugador 12<\/option>/,
    'R4 · un rol fuera de los 11 se ve como valor actual de solo lectura');
}

/* ---------- 6. el ciclo de estrategia delega en fvEstrategia ---------- */
const ctxCiclo = {
  ESTRATEGIAS: PES5_PLANTILLA.NOMBRES_ESTRATEGIA.slice(0, 11),
  D: { mio: { cab: { botones: [0, 2, 0, 0] } } },
  puedeEditar: function(){ return true; },
  capturado: null,
  fvEstrategia: function(el){ ctxCiclo.capturado = el; },
};
ctxCiclo.window = ctxCiclo;
vm.createContext(ctxCiclo);
vm.runInContext(bloque('function fvEstrategiaCiclo(', 'function fvEstrategia(')
  + '\nthis.fvEstrategiaCiclo = fvEstrategiaCiclo;', ctxCiclo);
ctxCiclo.fvEstrategiaCiclo('1', 1);
assert.equal(ctxCiclo.capturado.value, '3', 'R4 · auto 2 pasa de 2 a 3');
assert.equal(ctxCiclo.capturado.dataset.i, '1', 'R4 · conserva el índice del botón');
ctxCiclo.D.mio.cab.botones[2] = 10;
ctxCiclo.fvEstrategiaCiclo('2', 1);
assert.equal(ctxCiclo.capturado.value, '0', 'R4 · desde el 10 vuelve a 0');
ctxCiclo.D.mio.cab.botones[2] = 11;
ctxCiclo.fvEstrategiaCiclo('2', 1);
assert.equal(ctxCiclo.capturado.value, '0', 'R4 · un 11 del juego entra por el primer código válido');
ctxCiclo.D.mio.cab.botones[2] = 11;
ctxCiclo.fvEstrategiaCiclo('2', -1);
assert.equal(ctxCiclo.capturado.value, '10', 'R4 · un 11 del juego entra por el último código válido');

/* fvCiclo despacha el grupo estrategia. */
const ctxFvCiclo = {
  llamadas: [],
  fvAjuste: function(){ ctxFvCiclo.llamadas.push('ajuste'); },
  fvIndAjuste: function(){ ctxFvCiclo.llamadas.push('ind'); },
  fvEstrategiaCiclo: function(k, d){ ctxFvCiclo.llamadas.push('estrategia:' + k + ':' + d); },
};
ctxFvCiclo.window = ctxFvCiclo;
vm.createContext(ctxFvCiclo);
vm.runInContext(bloque('function fvCiclo(', 'function fvAjuste(')
  + '\nthis.fvCiclo = fvCiclo;', ctxFvCiclo);
ctxFvCiclo.fvCiclo({ dataset: { g: 'estrategia', k: '2', d: '1' } });
assert.deepEqual(ctxFvCiclo.llamadas, ['estrategia:2:1'], 'R4 · fvCiclo despacha las flechas de estrategia');

console.log('R4 · test-r4-menu: todo OK');
