/* R3 — rediseño FV: lista de titulares, suplentes y reservas (pantalla 12).
   Comprueba:
   1. Barra PLANTEL con botón «i» (nombres completos), activo en dorado,
      handler fvNombres y estado D.nombres.
   2. Titulares y suplentes en dos columnas con rótulos y reservas debajo en
      recuadro punteado.
   3. Fila compacta: número gris a la derecha, cuadrado fijo de condición con
      la cruz de lesión, nombre (titular normal; suplente/reserva celeste),
      sigla con los tokens --fv-sig-* de su línea (sin línea de resistencia).
   4. Con «i»: nombre completo (clase fv-con-nombres) y barrita de energía FV35
      bajo el nombre; sin «i» ni la barrita ni el nombre completo.
   5. Estados conservados: elegido/ver dorado, bloqueo sin cambios restantes,
      solo lectura, cola/salió, dorsales y lesión.
   6. CSS con tokens --fv-* en oscuro y claro y scroll del panel sin barra.

   node tools/test-r3-lista.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const js = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = js.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(b > a, 'cierra ' + inicio);
  return js.slice(a, b);
}

/* ---------- 1. CSS: barra, columnas, fila compacta, tokens y scroll ---------- */
assert.match(css, /\.fv-root \.fv-plantel-barra\{display:flex;align-items:center;justify-content:space-between;[\s\S]{0,120}border-top:1px solid var\(--fv-borde\);/,
  'R3 · barra PLANTEL arriba de las columnas');
assert.match(css, /\.fv-root \.fv-btn-info\{[^}]*background:var\(--fv-boton\)[^}]*color:var\(--fv-apagado\)/,
  'R3 · botón «i» inactivo con tokens');
assert.match(css, /\.fv-root \.fv-btn-info\.on\{background:var\(--fv-oro-activo\);border-color:var\(--fv-oro-activo\);color:var\(--fv-oro-activo-texto\);\}/,
  'R3 · botón «i» activo en dorado');
assert.match(css, /\.fv-root \.fv-btn-info svg\{[^}]*stroke:currentColor;stroke-width:2\.2/,
  'R3 · ícono «i» SVG Lucide');
assert.match(css, /\.fv-root \.fv-plantel\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
  'R3 · titulares y suplentes en dos columnas');
assert.match(css, /\.fv-root \.fv-bloque-reservas\{[^}]*border:1px dashed var\(--fv-borde\);border-radius:10px;/,
  'R3 · reservas en recuadro punteado');
assert.match(css, /\.fv-root \.fv-bloque-reservas\{[^}]*background:transparent;/,
  'R3 · reservas debajo, sin fondo propio');
assert.match(css, /@media \(max-width: 359\.98px\)[\s\S]{0,320}\.fv-plantel\{grid-template-columns:1fr;\}/,
  'R3 · en celular estrecho las columnas se apilan si no caben');
assert.match(css, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\{[^}]*min-height:32px;/,
  'R3 · fila compacta de 32 px');
assert.match(css, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\{[^}]*background:var\(--fv-caja\);border:1px solid transparent/,
  'R3 · fila con fondo de caja del prototipo');
assert.match(css, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\.armado,\s*\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\.ver\{background:var\(--fv-oro-fondo\);border-color:var\(--fv-oro-borde\);/,
  'R3 · fila elegida o vista con fondo y borde dorado');
assert.match(css, /\.fv-root \.fv-fila \.fv-dorsal\{[^}]*text-align:right;[^}]*color:var\(--fv-apagado\);/,
  'R3 · número a la derecha en gris');
assert.match(css, /\.fv-root \.fv-fila \.fv-cond,\.fv-root \.fv-fila \.fv-sincond\{width:20px;height:20px;border-radius:5px;\}/,
  'R3 · cuadrado fijo de condición');
assert.match(css, /\.fv-root \.fv-fila-txt\{display:flex;flex-direction:column;[^}]*min-width:0;\}/,
  'R3 · nombre y energía apilados en la celda del nombre');
assert.match(css, /\.fv-root \.fv-bench \.fv-fila\.es-titular \.ep-form-subname\{color:var\(--fv-texto\);\}/,
  'R3 · titular en texto normal');
assert.match(css, /\.fv-root \.fv-bench \.fv-fila\.es-suplente \.ep-form-subname,\s*\.fv-root \.fv-bench \.fv-fila\.es-reserva \.ep-form-subname\{color:var\(--fv-celeste\);\}/,
  'R3 · suplentes y reservas en celeste');
assert.match(css, /\.fv-root \.fv-bench\.fv-con-nombres \.ep-form-subname\{white-space:normal;overflow:visible;text-overflow:clip;/,
  'R3 · con «i» el nombre se muestra completo');
assert.match(css, /@media \(max-width: 479\.98px\)\{\s*\.fv-root \.fv-bench\.fv-con-nombres \.fv-plantel\{grid-template-columns:1fr;\}\s*\}/,
  'R3 · con «i» en celular angosto las columnas se apilan para que el nombre completo quepa');
assert.match(css, /\.fv-root \.fv-fila-ener \.fv-fat-lista\{display:flex;align-items:center;gap:4px;width:100%;\}/,
  'R3 · barrita de energía bajo el nombre con «i»');
assert.match(css, /\.fv-root \.fv-fila-ener \.fv-fresh\{[^}]*background:var\(--fv-borde\)/,
  'R3 · pista de energía con token');
assert.match(css, /\.fv-root \.fv-fila-ener \.fv-fresh i\{background:var\(--fv-oro\);\}/,
  'R3 · relleno de energía con token');
assert.match(css, /\.fv-root \.fv-fila \.ep-form-cod\{[^}]*background:var\(--fv-sig-mid-fondo\);color:var\(--fv-sig-mid-texto\);\}/,
  'R3 · sigla con tokens de su línea');
['gk', 'def', 'mid', 'att'].forEach(function(linea){
  assert.match(css, new RegExp('\\.fv-root \\.fv-fila \\.ep-form-cod\\.ep-line-' + linea
    + '\\{background:var\\(--fv-sig-' + linea + '-fondo\\);color:var\\(--fv-sig-' + linea + '-texto\\);}'),
    'R3 · sigla ' + linea + ' usa --fv-sig-' + linea + '-*');
});
assert.match(css, /\.fv-root \.fv-panel-scroll\{scrollbar-width:none;-ms-overflow-style:none;\}/,
  'R3 · scroll del panel sin barra visible');
assert.match(css, /\.fv-root \.fv-panel-scroll::-webkit-scrollbar\{display:none;\}/,
  'R3 · scroll del panel sin barra en WebKit');
assert.match(css, /:root\[data-theme="light"\] \.fv-root,[\s\S]{0,1600}--fv-sig-gk-fondo:#F6E7B0; --fv-sig-gk-texto:#6B5200;/,
  'R3 · tokens de sigla también en tema claro');

/* ---------- 2. render de la lista y la fila ---------- */
function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function escA(v){ return esc(v).replace(/`/g, '&#96;'); }
function num(v){ if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; }

const ctx = {
  console, esc, escA, num,
  esProgramado: () => false,
  D: { nombres: false, sel: null, banca: null, ver: null, salidos: [], modoIntercambio: null },
  enPartidoFlag: false,
  pintarCount: 0,
  SIGLA_LINEA: { PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def', CCD: 'mid', CC: 'mid', MP: 'mid', SD: 'att', DC: 'att' },
  PPRINCIPAL_SIGLA: { GK: 'PT', CB: 'CT', DMF: 'CCD', CMF: 'CC', AMF: 'MP', CF: 'DC' },
  PPRINCIPAL_LINEA: { GK: 'gk', CB: 'def', DMF: 'mid', CMF: 'mid', AMF: 'mid', CF: 'att' },
  nombreDe: function(m, indice){ return m.nombres[indice]; },
  jugadorDe: function(m, indice){ return m.jugadores[indice]; },
  enPartido: function(){ return !!ctx.enPartidoFlag; },
  cambiosDe: function(m){
    return { restantes: m.cambiosRestantes == null ? 3 : m.cambiosRestantes,
      total: m.maxCambios == null ? 3 : m.maxCambios };
  },
  pintar: function(){ ctx.pintarCount++; },
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(
  extraer('const TEXTO_COND =', '/* Las 8 flechas')
  + extraer('function condIcono(', 'function tieneCondiciones(')
  + extraer('function tieneCondiciones(', '/* Resistencia:')
  + extraer('function llenadoFatiga(', 'function fichaHTML(')
  + extraer('function filaHTML(', '/* FV29/FV35D: en la ficha')
  + extraer('function fvNombres(', 'function fvFila(')
  + '\nthis.listaHTML = listaHTML; this.filaHTML = filaHTML; this.fvNombres = fvNombres;'
  + '\nthis.condIcono = condIcono; this.fatigaListaHTML = fatigaListaHTML;',
  ctx, { filename: 'formacion-vivo.js' });

function crearModelo(){
  const nombres = Array.from({ length: 32 }, function(_, i){
    return i === 1 ? 'Juan Bautista Apellido Muy Largo' : 'Jugador de Prueba ' + i;
  });
  const jugadores = Array.from({ length: 32 }, function(_, i){
    return {
      dorsal: i === 0 ? '?' : String(i + 1),
      primaryPos: i === 0 ? 'GK' : (i < 5 ? 'CB' : (i < 9 ? 'CMF' : 'CF')),
    };
  });
  const posiciones = ['PT', 'CT', 'CT', 'DD', 'DI', 'CCD', 'CC', 'CDR', 'MP', 'SD', 'DC'];
  const slots = posiciones.map(function(pos, i){
    return { pos: pos, x: 10 + i, y: 20 };
  });
  const cond = new Array(32).fill(2);
  cond[4] = 10; cond[5] = 11; cond[6] = 6; cond[7] = 0;
  const sem = new Array(32).fill(0);
  sem[4] = 3; sem[5] = 6;
  const fat = new Array(32).fill(100);
  fat[1] = 42; fat[4] = 61; fat[11] = 75;
  return {
    lado: 'local', ids: [], orden: Array.from({ length: 32 }, function(_, i){ return i; }),
    nombres: nombres, jugadores: jugadores, slots: slots, cond: cond, sem: sem, fat: fat,
    maxCambios: 3, cambiosRestantes: 2, cola: [],
  };
}
const modelo = crearModelo();

/* Sin «i»: barra, rótulos, 32 filas y sin energía. */
ctx.D.nombres = false;
const sinInfo = ctx.listaHTML(modelo, false);
assert.match(sinInfo, /<div class="fv-plantel-barra"><span class="fv-rotulo">PLANTEL<\/span>/,
  'R3 · barra PLANTEL');
assert.match(sinInfo, /class="fv-btn-info" data-onclick="fvNombres\(\)" aria-label="Ver nombres completos" aria-pressed="false"/,
  'R3 · botón «i» a la derecha con handler fvNombres y aria-pressed');
assert.match(sinInfo, /<circle cx="12" cy="12" r="9"\/><path d="M12 16v-4M12 8h\.01"\/><\/svg><\/button>/,
  'R3 · ícono Lucide «i»');
assert.ok(sinInfo.indexOf('PLANTEL') < sinInfo.indexOf('TITULARES'), 'R3 · barra PLANTEL antes de las columnas');
assert.match(sinInfo, /<div class="ep-form-grp">TITULARES<\/div>/, 'R3 · rótulo TITULARES');
assert.match(sinInfo, /<div class="ep-form-grp">SUPLENTES<\/div>/, 'R3 · rótulo SUPLENTES');
assert.match(sinInfo, /<div class="fv-bloque-reservas"><div class="ep-form-grp">RESERVAS<\/div>/,
  'R3 · reservas debajo en su recuadro');
assert.equal((sinInfo.match(/data-onclick="fvFila\(this\)"/g) || []).length, 32,
  'R3 · las 32 filas conservan fvFila');
assert.equal((sinInfo.match(/class="ep-form-subbtn fv-fila /g) || []).length, 32, 'R3 · 32 filas del plantel');
assert.ok(!/fv-con-nombres/.test(sinInfo), 'R3 · sin «i» no se activa el modo nombres completos');
assert.ok(!/fv-fila-ener/.test(sinInfo), 'R3 · sin «i» no se pinta la barrita de energía');
assert.ok(!/class="fv-st /.test(sinInfo), 'R3 · la fila compacta ya no lleva la línea de resistencia');
assert.match(sinInfo, /class="ep-form-subbtn fv-fila es-titular/, 'R3 · clase de titular');
assert.match(sinInfo, /class="ep-form-subbtn fv-fila es-suplente/, 'R3 · clase de suplente');
assert.match(sinInfo, /class="ep-form-subbtn fv-fila es-reserva/, 'R3 · clase de reserva');

/* Orden de la fila: número · cuadrado · nombre · sigla. */
const filaTit = ctx.filaHTML(modelo, 0, 0, 'titular', false);
const iNum = filaTit.indexOf('fv-dorsal');
const iCond = filaTit.indexOf('fv-condbox');
const iNom = filaTit.indexOf('ep-form-subname');
const iSig = filaTit.indexOf('ep-form-cod');
assert.ok(iNum >= 0 && iNum < iCond && iCond < iNom && iNom < iSig,
  'R3 · orden de la fila: número, cuadrado de condición, nombre y sigla');
assert.match(filaTit, /<span class="fv-dorsal"[^>]*>—<\/span>/, 'R3 · dorsal ausente con guion');
assert.match(filaTit, /class="ep-form-cod ep-line-gk"[^>]*>PT<\/span>/, 'R3 · sigla con la línea de la casilla');
assert.match(filaTit, /class="ep-form-subname">Jugador de Prueba 0<\/span>/, 'R3 · nombre escapado');
assert.ok(!/fv-dorsal[^>]*>1</.test(filaTit), 'R3 · el dorsal no se inventa');

/* Lesión: cruz en el cuadrado fijo, con semanas como hoy. */
const filaLesion = ctx.filaHTML(modelo, 4, 4, 'titular', false);
assert.match(filaLesion, /class="fv-cond c5"/, 'R3 · lesionado (10) pinta la cruz c5');
assert.match(filaLesion, /aria-label="Estado: Lesionado · 3 semanas"/, 'R3 · la lesión conserva las semanas');
const filaLarga = ctx.filaHTML(modelo, 5, 5, 'titular', false);
assert.match(filaLarga, /class="fv-cond c7"/, 'R3 · lesión larga (11) pinta la cruz c7');
assert.match(filaLarga, /aria-label="Estado: Lesión larga · 6 semanas"/, 'R3 · lesión larga con semanas');
const filaVuelta = ctx.filaHTML(modelo, 6, 6, 'titular', false);
assert.match(filaVuelta, /class="fv-cond c6"/, 'R3 · vuelve de lesión conserva su flecha gris');

/* Sin condiciones, la fila no reserva el hueco del cuadrado. */
const sinCond = Object.assign({}, modelo, { cond: null });
assert.doesNotMatch(ctx.filaHTML(sinCond, 0, 0, 'titular', false), /fv-condbox|fv-sincond/,
  'R3 · sin condiciones no hay hueco de condición');
assert.ok(ctx.listaHTML(sinCond, false).includes('fv-sin-estado'), 'R3 · plantel sin estado conserva la clase');

/* Con «i»: nombres completos y barrita de energía FV35 bajo el nombre. */
ctx.D.nombres = true;
const conInfo = ctx.listaHTML(modelo, false);
assert.match(conInfo, /class="fv-btn-info on" data-onclick="fvNombres\(\)" aria-label="Ver nombres completos" aria-pressed="true"/,
  'R3 · «i» activo en dorado con aria-pressed=true');
assert.match(conInfo, /class="ep-form-bench fv-bench fv-con-nombres"/, 'R3 · modo nombres completos');
const filaConInfo = ctx.filaHTML(modelo, 1, 1, 'titular', false);
assert.match(filaConInfo, /class="fv-fila-txt"><span class="ep-form-subname">Juan Bautista Apellido Muy Largo<\/span><span class="fv-fila-ener">/,
  'R3 · con «i» el nombre va completo y la energía debajo');
assert.match(filaConInfo, /class="fv-fila-ener"><span class="fv-fat-lista"><span class="fv-fresh" title="Energía 42 %" aria-label="Energía 42 %"><i style="width:100%"><\/i><\/span><span class="fv-fat-num">42<\/span><\/span><\/span>/,
  'R3 · energía FV35 con valor 42 y relleno de cansancio');
const filaFat61 = ctx.filaHTML(modelo, 4, 4, 'titular', false);
assert.match(filaFat61, /<span class="fv-fat-num">61<\/span>/, 'R3 · energía 61 visible con «i»');
assert.match(filaFat61, /style="width:97\.5%"/, 'R3 · relleno de cansancio 97.5 % con 61');
const filaSupInfo = ctx.filaHTML(modelo, 11, 11, 'suplente', false);
assert.match(filaSupInfo, /<span class="fv-fat-num">75<\/span>/, 'R3 · suplente con energía informada');
const filaFat100 = ctx.filaHTML(modelo, 8, 8, 'titular', false);
assert.ok(!/fv-fila-ener/.test(filaFat100), 'R3 · con 100 de energía no se pinta barrita');

/* Estados conservados: elegido/ver, bloqueo sin cambios, solo lectura y cola. */
ctx.D.nombres = false;
ctx.D.sel = 5;
const filaSel = ctx.filaHTML(modelo, 5, 5, 'titular', false);
assert.match(filaSel, /armado sel-vivo/, 'R3 · D.sel conserva la fila elegida con parpadeo');
assert.match(filaSel, /aria-pressed="true"/, 'R3 · elegido marca aria-pressed');
const deltaSel = ctx.filaHTML(modelo, 11, 11, 'suplente', false);
assert.match(deltaSel, /data-idx="11"/, 'R3 · la fila de suplente conserva su índice');
ctx.D.sel = null;
ctx.D.ver = 11;
const filaVer = ctx.filaHTML(modelo, 11, 11, 'suplente', false);
assert.match(filaVer, /class="ep-form-subbtn fv-fila es-suplente[^"]*\bver\b/, 'R3 · D.ver conserva la fila vista');
ctx.D.ver = null;

ctx.enPartidoFlag = true;
modelo.cambiosRestantes = 0;
const filaBloq = ctx.filaHTML(modelo, 11, 11, 'suplente', false);
assert.match(filaBloq, / disabled title="Sin cambios disponibles"/, 'R3 · sin cambios restantes deshabilita la banca');
const listaBloq = ctx.listaHTML(modelo, false);
assert.match(listaBloq, /Reservas ocultas durante el partido, como en el juego\./,
  'R3 · en partido las reservas siguen ocultas');
ctx.enPartidoFlag = false;
modelo.cambiosRestantes = 2;

const filaRo = ctx.filaHTML(modelo, 11, 11, 'suplente', true);
assert.match(filaRo, /fv-fila es-suplente[^"]*\bro\b/, 'R3 · solo lectura conserva la clase ro');
assert.ok(!/data-onclick/.test(filaRo), 'R3 · solo lectura no lleva handler');

modelo.cola = [{ entra: 12, sale: 3 }];
const filaCola = ctx.filaHTML(modelo, 12, 12, 'suplente', false);
assert.match(filaCola, /\bqueued\b/, 'R3 · jugador en cola conserva la clase queued');
modelo.cola = [];
ctx.D.salidos = [12];
const filaSalio = ctx.filaHTML(modelo, 12, 12, 'suplente', false);
assert.match(filaSalio, /\bsalio\b.*?disabled/, 'R3 · jugador que salió sigue deshabilitado');
ctx.D.salidos = [];

/* Tocar «i» alterna D.nombres y repinta. */
ctx.D.nombres = false; ctx.pintarCount = 0;
ctx.fvNombres();
assert.equal(ctx.D.nombres, true, 'R3 · fvNombres activa nombres completos');
assert.equal(ctx.pintarCount, 1, 'R3 · fvNombres repinta');
ctx.fvNombres();
assert.equal(ctx.D.nombres, false, 'R3 · fvNombres vuelve a apagar');
assert.equal(ctx.pintarCount, 2, 'R3 · fvNombres repinta al apagar');
assert.match(js, /window\.fvNombres = fvNombres;/, 'R3 · fvNombres expuesto en window');
assert.match(js, /resolverPlantillaRival\(D\.mio, D\.equiposTsc, D\.plantillasPublicadas\)/,
  'R3 · el admin resuelve los nombres del equipo editado con la plantilla publicada');

console.log('OK R3 · lista del plantel: barra PLANTEL + botón i, dos columnas, reservas, filas compactas y energía FV35');
