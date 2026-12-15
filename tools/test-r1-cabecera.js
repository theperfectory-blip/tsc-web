/* R1 — rediseño de la cabecera, línea de estado, chip y banner rojo.
   Comprueba: título «<equipo> · Formación en vivo» con el nombre real en las
   dos vistas (nunca «Equipo local»), estado bajo el título, chip aparte con
   los estados, banner a todo el ancho bajo la cabecera con tokens --fv-*,
   ancho de contenedor hasta 1180 px (sin el tope 100vw - 268px de R0) y texto
   de envío unificado entre admin y presidente.

   node tools/test-r1-cabecera.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

/* 1. Cabecera única: escudo + título + línea de estado debajo; chip a la derecha. */
assert.match(js, /const titulo = \(m \? esc\(nombreDeEquipo\(m\)\) \+ ' · ' : ''\) \+ \(esDefecto\(\) \? 'Formación' : 'Formación en vivo'\)/,
  'R1 · el título pone primero el nombre del equipo y «Formación en vivo»');
assert.match(js, /<h2>' \+ titulo \+ '<\/h2>'\s*\+ \(esDefecto\(\) \? '' : estadoLineaHTML\(\)\)/,
  'R1 · la línea de estado va debajo del título, dentro de la cabecera');
assert.match(js, /\+ estadoChipHTML\(\)/, 'R1 · el chip de estado va a la derecha de la cabecera');
assert.doesNotMatch(js, /return\s+[^;\n]*['"]Equipo local['"]|return\s+[^;\n]*['"]Equipo visitante['"]/,
  'R1 · nunca se devuelve «Equipo local/visitante» como nombre');

/* 2. nombreDeEquipo resuelve el nombre real en admin (club PES5 / plantilla). */
const iniNombre = js.indexOf('function nombreDeEquipo(');
const finNombre = js.indexOf('/* El plantel propio reconoce', iniNombre);
assert.ok(iniNombre > 0 && finNombre > iniNombre, 'R1 · se encuentra nombreDeEquipo');
const ctx = {
  PES5_PLANTILLA,
  D: {
    mio: null, rival: null, nombrePropio: '', equipoPropio: '', nombreRival: '',
    equiposTsc: [{ id: 1, name: 'Malvinas Juniors CA', pes5ClubIdx: 132 }],
    plantillasPublicadas: [],
  },
  esMiEquipo: function(){ return false; },
};
vm.createContext(ctx);
vm.runInContext(js.slice(iniNombre, finNombre) + '\nthis.nombreDeEquipo = nombreDeEquipo;', ctx);
assert.equal(ctx.nombreDeEquipo({ lado: 'local', pes5ClubIdx: 132 }), 'Malvinas Juniors CA',
  'R1 · el admin resuelve el nombre real por el club PES5 vinculado');
ctx.D.nombrePropio = 'Mi Equipo';
ctx.esMiEquipo = function(){ return true; };
ctx.D.mio = { lado: 'local', pes5ClubIdx: 132 };
assert.equal(ctx.nombreDeEquipo(ctx.D.mio), 'Mi Equipo', 'R1 · el presidente conserva el nombre de su equipo');
ctx.D.rival = { lado: 'visitante', pes5ClubIdx: 999 };
ctx.D.nombreRival = 'Rival Real';
assert.equal(ctx.nombreDeEquipo(ctx.D.rival), 'Rival Real', 'R1 · el rival usa su nombre resuelto');
assert.doesNotMatch(ctx.nombreDeEquipo({ lado: 'local', pes5ClubIdx: 999 }), /Equipo local/,
  'R1 · sin nombre resuelto tampoco cae en «Equipo local»');

/* 3. Línea de estado con fase + detalle + edad; chip separado con los estados. */
const iniEstado = js.indexOf('function detalleEstado(');
const finEstado = js.indexOf('function avisoEquipoHTML(');
assert.ok(iniEstado > 0 && finEstado > iniEstado, 'R1 · se encuentra el bloque de estado/chip');
const ctxE = {
  D: { conexion: 'ok', error: null, st: { alineacionAbierta: true }, ultimaConsultaEn: Date.now() - 4000 },
  TEXTO_MOMENTO: { previa: { reloj: 'Previa', txt: 'Antes del partido.' } },
  momentoActual: function(){ return 'previa'; },
  puedeEditar: function(){ return true; },
  puedeEscribir: function(){ return true; },
  hayPartido: function(){ return true; },
  bloqueadoPorPedido: function(){ return false; },
  esc: function(v){ return String(v == null ? '' : v); },
  escA: function(v){ return String(v == null ? '' : v); },
  esDefecto: function(){ return false; },
  usaLecturaPublicada: function(){ return false; },
  vivoDesactualizada: function(){ return false; },
  lecturaPublicadaHTML: function(){ return ''; },
  Date: Date,
};
vm.createContext(ctxE);
vm.runInContext(js.slice(iniEstado, finEstado)
  + '\nthis.estado = estadoLineaHTML; this.chip = estadoChipHTML;', ctxE);
const linea = ctxE.estado();
assert.match(linea, /<b class="fv-estado-mom">Previa<\/b>/, 'R1 · la línea muestra la fase del partido');
assert.match(linea, /alineación abierta/, 'R1 · la línea muestra el indicador del juego');
assert.match(linea, /Actualizado hace [0-9]+ s/, 'R1 · la línea muestra la edad de la última lectura');
assert.doesNotMatch(linea, /fv-chip/, 'R1 · el chip de estado ya no vive dentro de la línea');
assert.match(ctxE.chip(), /class="fv-chip fv-chip-estado ok">Se aplica ya/, 'R1 · chip verde «Se aplica ya» cuando aplica directo');
ctxE.puedeEscribir = function(){ return false; };
assert.match(ctxE.chip(), /fv-chip-estado wait">En espera/, 'R1 · chip «En espera» si no se puede escribir');
ctxE.puedeEditar = function(){ return false; };
assert.match(ctxE.chip(), /fv-chip-estado ro">Solo lectura/, 'R1 · chip «Solo lectura» sin permiso de edición');

/* 4. Banner rojo a todo el ancho bajo la cabecera, con tokens y botón rojo. */
assert.match(js, /\+ cabecera\s*\+ \(esDefecto\(\) \? '' : avisoCambioHTML\(\)\)\s*\+ cuerpo/,
  'R1 · el banner va entre la cabecera y el cuerpo (franja a todo el ancho)');
const iniAviso = js.indexOf('function avisoCambioHTML(');
const finAviso = js.indexOf('/* FV38: «Recargar»', iniAviso);
const aviso = js.slice(iniAviso, finAviso);
assert.match(aviso, /ICONO\.alerta/, 'R1 · el banner lleva ícono de alerta');
assert.match(aviso, /Luis cambió la formación en el juego/, 'R1 · texto del banner');
assert.match(aviso, /data-onclick="fvRecargarCambio\(\)"/, 'R1 · botón Recargar conserva su handler');
assert.match(css, /\.fv-root \.fv-aviso-cambio\{[^}]*width:100%[^}]*background:var\(--fv-rojo-fondo\)[^}]*border-bottom:1px solid var\(--fv-rojo-borde\)/,
  'R1 · el banner ocupa todo el ancho y usa tokens --fv-*');
assert.match(css, /\.fv-root \.fv-aviso-cambio-btn\{[^}]*background:var\(--fv-rojo-boton\)/,
  'R1 · botón rojo del banner con token --fv-*');

/* 5. Ancho: cada vista usa su contenedor hasta 1180 px; sin el tope 100vw - 268px. */
assert.doesNotMatch(css, /max-width:[^;}]*100vw\s*-\s*268px/, 'R1 · se retiró el tope artificial 100vw - 268px');
assert.match(css, /\.fv-root \.fv-modal\{max-width:1180px;\}/, 'R1 · modal con máximo 1180 px');
assert.match(css, /\.fv-root \.fv-modal\{[^}]*width:100%;max-width:1180px;/, 'R1 · overlay usa el ancho de su contenedor');
assert.match(css, /\.fv-root\.fv-inline \.fv-modal-inline\{width:100%;max-width:1180px;margin:0 auto;/,
  'R1 · inline usa el ancho de su contenedor hasta 1180 px');
assert.match(css, /\.fv-root \.fv-hd-t h2\{[^}]*font-family:'Bebas Neue'/, 'R1 · título en Bebas Neue');
assert.match(css, /\.fv-root \.fv-hd-chips \.fv-chip\.fv-chip-estado\{display:inline-flex;\}/,
  'R1 · el chip de estado sigue visible en el teléfono');

/* 6. Texto de envío unificado (admin y presidente). */
assert.match(js, /const accion = esDefecto\(\) \? 'Confirmar' : 'Enviar';/,
  'R1 · el botón de envío usa el mismo texto en admin y presidente');
assert.doesNotMatch(js, /esAdmin\(\) \? 'Enviar al juego' : 'Enviar'/, 'R1 · quitada la diferencia de texto por rol');

console.log('OK R1 · cabecera única, estado, chip, banner rojo, ancho 1180 y envío unificado');
