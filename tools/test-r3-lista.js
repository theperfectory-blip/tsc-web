/* R3 — rediseño FV: lista de titulares, suplentes y reservas (pantalla 12).
   Comprueba:
   1. Barra PLANTEL sin el botón «Ver nombres completos».
   2. Titulares y suplentes en dos columnas con rótulos y reservas debajo en
      recuadro punteado.
   3. Fila compacta: número gris a la derecha, cuadrado fijo de condición con
      la cruz de lesión, nombre (titular normal; suplente/reserva celeste),
      sigla con los tokens --fv-sig-* de su línea (sin línea de resistencia).
   4. Suplente/reserva seleccionado con el naranja parpadeante del intercambio.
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
assert.ok(!/\.fv-root \.fv-btn-info/.test(css), 'R3 · sin CSS del botón «Ver nombres completos»');
assert.ok(!/fv-con-nombres/.test(css), 'R3 · sin CSS de nombres completos');
assert.ok(!/fv-fila-ener|fv-fat-lista|fv-fresh|fv-fat-num/.test(css), 'R3 · sin CSS de energía en la lista');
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
assert.doesNotMatch(css, /fv-intercambio-(sel|destino)/,
  'R3/FV54B · la selección normal no usa clases naranjas de intercambio');
assert.match(css, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\.sel-vivo,\s*\.fv-root \.ep-pitch-dot\.sel-vivo\{animation:fv-ind-blink 1s steps\(1,end\) infinite;\}/,
  'R3/FV54B · la fila elegida usa el parpadeo de la selección normal');
assert.match(css, /\.fv-root \.fv-fila \.fv-dorsal\{[^}]*text-align:right;[^}]*color:var\(--fv-apagado\);/,
  'R3 · número a la derecha en gris');
assert.match(css, /\.fv-root \.fv-fila \.fv-cond,\.fv-root \.fv-fila \.fv-sincond\{width:20px;height:20px;border-radius:5px;\}/,
  'R3 · cuadrado fijo de condición');
assert.match(css, /\.fv-root \.fv-fila-txt\{display:flex;flex-direction:column;[^}]*min-width:0;\}/,
  'R3 · nombre apilado en la celda del nombre');
assert.match(css, /\.fv-root \.fv-bench \.fv-fila\.es-titular \.ep-form-subname\{color:var\(--fv-texto\);\}/,
  'R3 · titular en texto normal');
assert.match(css, /\.fv-root \.fv-bench \.fv-fila\.es-suplente \.ep-form-subname\{color:var\(--fv-celeste\);\}/,
  'R3 · suplentes en celeste');
// COMPATIBLES: las reservas van en verde, como en el juego (los suplentes siguen en celeste).
assert.match(css, /\.fv-root \.fv-bench \.fv-fila\.es-reserva \.ep-form-subname\{color:var\(--fv-ok\);\}/,
  'COMPATIBLES · reservas en verde');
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
  D: { sel: null, banca: null, ver: null, salidos: [], modoIntercambio: null },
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
  + '\nthis.listaHTML = listaHTML; this.filaHTML = filaHTML; this.condIcono = condIcono;',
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

const sinInfo = ctx.listaHTML(modelo, false);
assert.match(sinInfo, /<div class="fv-plantel-barra"><span class="fv-rotulo">PLANTEL<\/span><\/div>/,
  'R3 · barra PLANTEL sin botón');
assert.ok(!/fv-btn-info|fvNombres|Ver nombres completos/.test(sinInfo), 'R3 · sin botón «Ver nombres completos»');
assert.ok(!/data-onclick="fvNombres\(\)"/.test(js), 'R3 · sin handler de nombres completos');
assert.ok(!/window\.fvNombres/.test(js), 'R3 · fvNombres ya no se expone');
assert.ok(!/D\.nombres\b/.test(js), 'R3 · sin estado D.nombres');
assert.ok(sinInfo.indexOf('PLANTEL') < sinInfo.indexOf('TITULARES'), 'R3 · barra PLANTEL antes de las columnas');
assert.match(sinInfo, /<div class="ep-form-grp">TITULARES<\/div>/, 'R3 · rótulo TITULARES');
assert.match(sinInfo, /<div class="ep-form-grp">SUPLENTES<\/div>/, 'R3 · rótulo SUPLENTES');
assert.match(sinInfo, /<div class="fv-bloque-reservas"><div class="ep-form-grp">RESERVAS<\/div>/,
  'R3 · reservas debajo en su recuadro');
assert.equal((sinInfo.match(/data-onclick="fvFila\(this\)"/g) || []).length, 32,
  'R3 · las 32 filas conservan fvFila');
assert.equal((sinInfo.match(/class="ep-form-subbtn fv-fila /g) || []).length, 32, 'R3 · 32 filas del plantel');
assert.ok(!/fv-fila-ener/.test(sinInfo), 'R3 · sin barrita de energía en la lista');
assert.ok(!/fv-con-nombres/.test(sinInfo), 'R3 · sin modo nombres completos');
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

/* Suplente/reserva seleccionado: naranja parpadeante del intercambio. */
ctx.D.banca = 11;
const filaSupSel = ctx.filaHTML(modelo, 11, 11, 'suplente', false);
assert.doesNotMatch(filaSupSel, /fv-intercambio-(sel|destino)/, 'R3/FV54B · suplente elegido no usa clases naranjas de intercambio');
assert.match(filaSupSel, /armado sel-vivo/, 'R3 · suplente elegido parpadea');
assert.match(filaSupSel, /aria-pressed="true"/, 'R3 · suplente elegido marca aria-pressed');
ctx.D.banca = null;

/* Estados conservados: elegido/ver, bloqueo sin cambios, solo lectura y cola. */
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

assert.match(js, /resolverPlantillaRival\(D\.mio, D\.equiposTsc, D\.plantillasPublicadas\)/,
  'R3 · el admin resuelve los nombres del equipo editado con la plantilla publicada');

console.log('OK R3 · lista del plantel: barra PLANTEL sin botón, dos columnas, reservas, filas compactas y selección naranja');
