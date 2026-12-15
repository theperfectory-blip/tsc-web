/* FV24E — en vivo, el rival y los avisos no aplastan el panel.
   1. El rival es un chip más de la fila de menús (solo en vivo, al final) y su
      cancha + lista se abren en el panel, con «Volver».
   2. La tarjeta de menús no se encoge a 0 y el plantel se queda con el resto
      del alto (reglas de flex de la columna derecha).
   3. «Conectado al juego» y «Estado del partido» son una sola línea compacta
      sobre la cancha; el texto largo va en el `title`.
   4. «Alineación auto.» sigue en el pie, chico. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = js.indexOf(inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'no se encuentra ' + inicio);
  return js.slice(a, b);
}

/* ---------- 1. el rival entra al menú, al final y solo en vivo ---------- */
const ctxMenus = {
  MENUS: [['alineacion', 'Alineación'], ['equipo', 'Ajustes equipo'], ['estrategia', 'Ajustes estrategia'],
    ['lanzador', 'Lanzador / Capitán'], ['rapida', 'Config. rápida']],
  D: { rival: { lado: 'visitante' } },
  esDefecto: function(){ return false; },
};
vm.createContext(ctxMenus);
vm.runInContext(extraer('function menusDe(', 'function rutaHTML(') + '\nthis.menus = menusDe;', ctxMenus);

let menus = ctxMenus.menus();
assert.equal(menus.length, 6, 'FV24E · en vivo hay siempre seis menús (R4)');
assert.equal(menus[5][0], 'rival', 'FV24E · «Rival» va al final de la rejilla');
assert.equal(menus[5][1], 'Rival', 'FV24E · el acceso se llama «Rival»');
ctxMenus.D.rival = null;
assert.equal(ctxMenus.menus().length, 6, 'R4 · sin datos del rival el acceso sigue en vivo (su tarjeta avisa)');
ctxMenus.D.rival = { lado: 'visitante' };
ctxMenus.esDefecto = function(){ return true; };
assert.equal(ctxMenus.menus().length, 5, 'FV24E · en la formación por defecto no hay menú Rival');

/* ---------- 2. contenido del menú: cancha y once, solo lectura ---------- */
const RIVAL = {
  lado: 'visitante',
  cambiosRestantes: 2,
  orden: Array.from({ length: 24 }, function(_, i){ return 100 + i; }),
  slots: Array.from({ length: 11 }, function(_, i){
    return { pos: i === 0 ? 'PT' : 'CC', x: i === 0 ? 2 : 20 + i * 2, y: i === 0 ? 24 : 12 + i * 3, prof: i === 0 ? 2 : 20 + i * 2, lat: i === 0 ? null : 50 };
  }),
};
const MIO_RIVAL = {
  orden: Array.from({ length: 11 }, function(_, i){ return i; }),
  slots: Array.from({ length: 11 }, function(_, i){
    return { mark: i === 3 ? 2 : 0, rival: i === 3 ? 1 : null };
  }),
};
const ctxRival = {
  D: { rival: RIVAL, mio: MIO_RIVAL, nombreRival: 'Rival FC' },
  esc: function(v){ return String(v == null ? '' : v); },
  escA: function(v){ return String(v == null ? '' : v); },
  esVertical: function(){ return false; },
  util: function(){ return { pctX: function(x){ return x / 49 * 100; }, pctY: function(x, y){ return y / 48 * 100; } }; },
  esquemaTexto: function(){ return '4-4-2'; },
  enPartido: function(){ return true; },
  canchaHTML: function(m, op){ return '<div class="mini" data-pref="' + op.pref + '"></div>'; },
  SIGLA_LINEA: { PT: 'gk', CC: 'mid' },
  dorsalHTML: function(){ return '<span class="fv-dorsal">9</span>'; },
  dorsalTexto: function(j){ return j && j.dorsal != null ? String(j.dorsal) : ''; },
  jugadorDe: function(m, i){ return { dorsal: m === RIVAL ? 9 + (i % 10) : i + 1 }; },
  nombreDe: function(m, i){ return m === RIVAL ? 'Rival ' + i : 'Mío ' + i; },
};
vm.createContext(ctxRival);
vm.runInContext(extraer('function rivalCardHTML(', 'function nombreDeEquipo(') + '\nthis.rival = rivalCardHTML;', ctxRival);
const rival = ctxRival.rival();
assert.match(rival, /class="fv-rival"/, 'FV24E · el rival se dibuja como contenido del panel');
assert.doesNotMatch(rival, /<section|<h3/, 'FV24E · ya no es una tarjeta suelta con su propio título');
assert.match(rival, /class="fv-rival-nombre">Rival FC<\/span>/, 'R6 · cabecera con el nombre del rival');
assert.match(rival, /class="fv-rival-esquema" aria-label="Esquema">4-4-2<\/span>/, 'R6 · chip del esquema del rival');
assert.match(rival, /class="fv-rival-mini" role="img" aria-label="Cancha del rival"/, 'R6 · cancha mini espejada del rival');
assert.equal((rival.match(/class="fv-rm-dot/g) || []).length, 11, 'R6 · once puntos rojos con dorsal en la cancha mini');
assert.equal((rival.match(/class="fv-rival-fila"/g) || []).length, 11, 'R6 · lista sus once en solo lectura');
assert.match(rival, /class="fv-rival-por">Mío 3<\/span>/, 'R6 · la última columna dice quién lo marca');
assert.match(rival, /class="fv-rival-por sin">—<\/span>/, 'R6 · sin marcador muestra «—»');
assert.ok(rival.includes('Solo lectura. La última columna dice quién lo marca.'), 'R6 · avisa que es de solo lectura');

/* ---------- 3. menuHTML: rejilla de 6 y contenido del rival ---------- */
const ctxMenu = {
  D: { menu: null, mio: {}, menuNivel: null, indSlot: null, rival: RIVAL },
  MENUS: ctxMenus.MENUS,
  menusDe: function(){ return ctxMenus.MENUS.concat([['rival', 'Rival']]); },
  esc: function(v){ return String(v == null ? '' : v); },
  rivalCardHTML: function(){ return '<div class="marca-rival"></div>'; },
  fichaHTML: function(){ return ''; },
  listaHTML: function(){ return ''; },
  puedeEditar: function(){ return true; },
};
vm.createContext(ctxMenu);
vm.runInContext(extraer('function menuHTML(', '/* ---------- lista ---------- */') + '\nthis.menu = menuHTML;', ctxMenu);
const menu = ctxMenu.menu(false);
assert.match(menu, /data-m="rival"[^>]*>.*?<span class="fv-mi-txt">Rival<\/span><\/button>/, 'R4 · el acceso «Rival» está en la rejilla inicial');
assert.match(menu, /class="fv-menu-bar" role="group"/, 'R4 · el menú inicial es la rejilla de 6');
ctxMenu.D.menu = 'rival';
const menuRival = ctxMenu.menu(false);
assert.doesNotMatch(menuRival, /fv-menu-bar/, 'R4 · al entrar en el submenú queda la miga, no la rejilla');
assert.match(menuRival, /marca-rival/, 'FV24E · el panel muestra el contenido del rival');
assert.match(menuRival, /fv-panel-scroll/, 'FV24E · el contenido va en el área con scroll');

/* En solo lectura el panel ofrece únicamente el rival. */
ctxMenu.D.menu = null;
ctxMenu.D.mio = null;
const menuRo = ctxMenu.menu(true);
assert.match(menuRo, /data-m="rival"/, 'FV24E · en solo lectura queda el acceso Rival');
assert.doesNotMatch(menuRo, /data-m="equipo"/, 'FV24E · en solo lectura no se ofrecen menús de edición');

/* ---------- 4. el rival ya no vive en la columna derecha ---------- */
assert.doesNotMatch(js, /fv-panelcol[\s\S]{0,400}rivalCardHTML\(\)/,
  'FV24E · el rival no se agrega como tarjeta suelta a la columna del panel');
assert.match(js, /const soloRival = !editable && !esDefecto\(\) && !!D\.rival;/,
  'FV24E · el panel de solo lectura conserva el rival');
assert.match(js, /else if \(menu === 'rival'\) sub = rivalCardHTML\(\);/,
  'FV24E · abrir «Rival» reemplaza el plantel por su contenido');

/* «Volver» funciona también cuando solo se puede consultar el rival. */
const ctxVolver = {
  D: { menu: null, indSlot: null, menuNivel: null, prev: null, esqSel: null, varSel: null,
    sel: null, banca: null, ver: null, cmp: null },
  puedeEditar: function(){ return false; },
  pintar: function(){},
  cargarVariantes: function(){ return Promise.resolve(); },
};
vm.createContext(ctxVolver);
vm.runInContext(extraer('function fvMenu(', 'function fvDeshacer(')
  + '\nthis.api = { menu: fvMenu, volver: fvVolver };', ctxVolver);
ctxVolver.api.menu({ dataset: { m: 'rival' } });
assert.equal(ctxVolver.D.menu, 'rival', 'FV24E · en solo lectura se puede abrir el rival');
ctxVolver.api.menu({ dataset: { m: 'equipo' } });
assert.equal(ctxVolver.D.menu, 'rival', 'FV24E · en solo lectura los demás menús no hacen nada');
ctxVolver.api.volver();
assert.equal(ctxVolver.D.menu, null, 'FV24E · «Volver» cierra el rival');

/* ---------- 5. la columna no colapsa (flex) ---------- */
assert.match(css, /\.fv-root \.fv-menu-card\{display:flex;flex-direction:column;flex:1 0 0;flex-shrink:0;min-height:0;overflow:hidden;padding:10px;\}/,
  'FV24E · la tarjeta de menús crece y no se encoge a 0');
assert.doesNotMatch(css, /\.fv-root \.fv-menu-card\{flex:1 1 auto/,
  'FV24E · se quitó el flex-shrink que aplastaba la tarjeta');
assert.match(css, /\.fv-root \.fv-panel-scroll\{flex:1 1 auto;min-height:0;overflow-y:auto/,
  'FV24E · el plantel se queda con el resto del alto y se desplaza por dentro');
assert.match(css, /@media \(max-width: 899\.98px\)\{[\s\S]{0,3000}\.fv-root \.fv-menu-card\{flex:1 0 0;flex-shrink:0;min-height:0;\}/,
  'FV24E · en el teléfono la tarjeta también conserva su alto');
assert.match(css, /@media \(min-width: 700px\) and \(max-width: 899\.98px\) and \(max-height: 700px\) and \(orientation: landscape\)\{[\s\S]{0,400}\.fv-root \.fv-work\{grid-template-columns:minmax\(0,1\.15fr\) minmax\(280px,1fr\)/,
  'FV24E · una ventana baja y ancha mantiene las dos columnas (cancha y panel)');

/* ---------- 6. avisos compactos en una línea ---------- */
const ctxEstado = {
  D: { conexion: 'ok', error: null, st: { alineacionAbierta: true } },
  TEXTO_MOMENTO: { previa: { reloj: 'Previa', txt: 'Antes del partido, se aplica al instante.' } },
  momentoActual: function(){ return 'previa'; },
  puedeEditar: function(){ return true; },
  puedeEscribir: function(){ return true; },
  hayPartido: function(){ return true; },
  bloqueadoPorPedido: function(){ return false; },
  esc: function(v){ return String(v == null ? '' : v); },
  escA: function(v){ return String(v == null ? '' : v); },
  // FV25: esta prueba cubre la línea del admin (puente); no hay lectura publicada.
  esDefecto: function(){ return false; },
  usaLecturaPublicada: function(){ return false; },
  vivoDesactualizada: function(){ return false; },
  lecturaPublicadaHTML: function(){ return ''; },
};
vm.createContext(ctxEstado);
vm.runInContext(extraer('function detalleEstado(', 'function avisoEquipoHTML(')
  + '\nthis.estado = estadoLineaHTML; this.chip = estadoChipHTML;', ctxEstado);
const linea = ctxEstado.estado();
assert.match(linea, /class="fv-estado-linea"/, 'FV24E · los avisos son una sola línea');
assert.match(linea, /fv-dot ok/, 'FV24E · arranca con el punto de conexión');
assert.match(linea, /<b class="fv-estado-mom">Previa<\/b>/, 'FV24E · muestra el momento del partido');
assert.match(linea, /alineación abierta/, 'FV24E · muestra el indicador del juego');
// R1: «Se aplica ya» pasó de la línea de estado al chip de la cabecera.
assert.match(ctxEstado.chip(), /fv-chip-estado ok">Se aplica ya/, 'FV24E · muestra cómo se aplica en el chip de la cabecera');
assert.match(linea, /title="Conectado al juego\. Antes del partido/, 'FV24E · el texto largo va en el title');
assert.doesNotMatch(linea, /<section/, 'FV24E · ya no hay tarjeta de estado');
ctxEstado.D.conexion = 'sin-conexion';
ctxEstado.D.error = 'puente apagado';
const lineaError = ctxEstado.estado();
assert.match(lineaError, /fv-dot off/, 'FV24E · sin conexión el punto queda apagado');
assert.match(lineaError, /puente apagado/, 'FV24E · el error sigue a la vista');

// FV38/R1: la línea de estado va en la cabecera y el aviso de cambio ocupa
// una franja a todo el ancho debajo de ella (vacío si no hay aviso).
assert.match(js, /\+ \(esDefecto\(\) \? '' : estadoLineaHTML\(\)\)/, 'R1 · el panel usa la línea compacta en la cabecera');
assert.match(js, /\+ cabecera\s*\+ \(esDefecto\(\) \? '' : avisoCambioHTML\(\)\)/, 'R1 · el aviso de cambio va bajo la cabecera, fuera del cuerpo');
assert.doesNotMatch(js, /conexionHTML\(\)|estadoHTML\(\)/, 'FV24E · se retiraron las dos tarjetas altas');
assert.match(css, /\.fv-root \.fv-estado-linea\{[^}]*min-height:30px/, 'FV24E · la línea mide ~30 px');
assert.match(css, /\.fv-root \.fv-estado-det\{[^}]*white-space:nowrap/, 'FV24E · los indicadores no parten la línea');
assert.match(css, /\.fv-root \.fv-estado-linea \.fv-chip\{[^}]*margin-left:auto/, 'FV24E · el chip cierra la línea');

/* ---------- 7. «Alineación auto.» dentro del submenú Alineación (FV46C) ---------- */
// R5: el botón suelto «Alineación auto.» (FV46C) se reemplaza por la caja con
// sus dos desplegables dentro de esquemaSubHTML.
assert.match(js, /function esquemaSubHTML\(\)[\s\S]{0,2400}autoPanelHTML\(\)/,
  'R5 · Alineación auto. vive dentro del submenú Alineación');
assert.doesNotMatch(js.slice(js.indexOf('pie = editable ?'), js.indexOf('} else {', js.indexOf('pie = editable ?'))),
  /fvAutoAbrir\(\)/, 'FV46C · Alineación auto. ya no está en el pie');
// R9: el antiguo aviso chico del pie (.fv-soon-btn) quedó muerto al sacar
// «Alineación auto.» del pie (R5); se reemplaza por la caja vigente.
assert.ok(!css.includes('.fv-soon-btn'), 'R9 · sin CSS muerto del aviso viejo del pie (.fv-soon-btn)');
assert.match(css, /\.fv-root \.fv-auto-box\{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;/,
  'R9 · Alineación auto. vive en su caja .fv-auto-box');
assert.match(css, /\.fv-root \.fv-rival\{display:flex;flex-direction:column;gap:8px;min-width:0;\}/,
  'FV24E · el contenido del rival se apila dentro del panel');

console.log('OK FV24E · rival como menú · columna sin colapso · avisos compactos · auto chico');
