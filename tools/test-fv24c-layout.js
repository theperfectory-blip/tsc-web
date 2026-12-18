/* FV24C — pulido visual de la pantalla de formación.
   1. La cancha ocupa su espacio en el flujo de la columna izquierda (nada se
      superpone con las capas ni con la ficha).
   2. Un solo par Restablecer/Confirmar (tarjeta del pedido o línea de cola).
   3. En celular la cancha usa el ancho completo, los menús son chips en una
      línea y el panel se queda con el resto del alto.
   4. Los puntos se deslizan (FLIP) al cambiar de sitio y no se anima el
      arrastre ni con `prefers-reduced-motion`.
   5. El jugador elegido mantiene el parpadeo en la cancha.
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

/* ---------- 1. cancha en el flujo (PC) ---------- */
assert.match(css, /\.fv-root \.fv-pitchcol\{[^}]*overflow-y:auto/,
  'FV24C · la columna izquierda se desplaza por dentro');
assert.match(css, /\.fv-root \.fv-pitchcol \.fv-card-cancha\{flex:none;overflow:visible/,
  'FV24C · la tarjeta de la cancha no se estira ni recorta su contenido');
assert.match(css, /\.fv-root \.fv-pitchcol \.fv-cancha\{display:block;min-height:0;overflow:visible;?\}/,
  'FV24C · la cancha es un bloque en el flujo y no se encoge');
assert.doesNotMatch(css, /\.fv-root \.fv-pitchcol \.fv-card-cancha\{flex:1 1 auto/,
  'FV24C · la cancha ya no se estira con flex:1');

/* ---------- 2. un solo par Deshacer/Enviar en el pie (R8) ---------- */
const inicioPie = js.indexOf("pie = editable ? '<div class=\"fv-foot\">'");
const finPie = js.indexOf('}', js.indexOf('</div>\' : \'\';', inicioPie));
assert.ok(inicioPie > 0 && finPie > inicioPie, 'FV24C · se encuentra el pie del modal');
const pie = js.slice(inicioPie, finPie);
assert.match(pie, /pedidoHTML\(\)/, 'R8 · el pie delega el contador y los botones en pedidoHTML');
assert.doesNotMatch(pie, /fvEnviar\(\)/, 'R8 · el pie no duplica el botón Enviar fuera de pedidoHTML');

const inicioPedido = js.indexOf('function pedidoHTML(');
const finPedido = js.indexOf('function rivalCardHTML(', inicioPedido);
const pedido = js.slice(inicioPedido, finPedido);
assert.match(pedido, /fvRestablecer\(\)/, 'R8 · el pie conserva Deshacer (fvRestablecer)');
assert.match(pedido, /fvEnviar\(\)/, 'R8 · el pie conserva Enviar (fvEnviar)');
assert.equal((pedido.match(/data-onclick="fvEnviar\(\)"/g) || []).length, 1,
  'R8 · un solo botón Enviar en el pie');
assert.equal((pedido.match(/data-onclick="fvRestablecer\(\)"/g) || []).length, 1,
  'R8 · un solo botón Deshacer en el pie');
assert.match(pedido, /fv-pedido-contador[^>]*data-onclick="fvPedidoAbrir\(this\)"/,
  'R8 · el contador abre/cierra el detalle de cambios pendientes');
assert.match(pedido, /fv-pedido-cancelar[^>]*data-onclick="fvCancelar\(\)"/,
  'R8 · el pie conserva Cancelar');

/* ---------- 3. celular: cancha ancha y menú en rejilla 3×2 (R4) ---------- */
assert.match(css, /\.fv-root \.fv-menu-bar\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,
  'R4 · el menú sigue en rejilla 3×2 en el teléfono');
assert.match(css, /\.fv-root \.fv-menu-bar \.fv-mi-menu\{[^}]*flex-direction:column[^}]*height:50px/,
  'R4 · ícono arriba y texto abajo, sin chips horizontales');
assert.doesNotMatch(css, /\.fv-root \.fv-menu-bar\{display:flex;flex-wrap:nowrap/,
  'R4 · se quitó la fila de chips con desplazamiento horizontal');
assert.match(css, /\.fv-root \.fv-cancha\.vert\{width:100%;padding:2px 0 0;?\}/,
  'FV24C · la cancha vertical usa todo el ancho');
assert.match(css, /\.fv-root \.fv-cancha\.vert>\.ep-pitch-field\.vertical\{height:var\(--campo-h,45dvh\);width:100%/,
  'FV24C · la cancha vertical toma el alto pedido y el ancho completo');
assert.match(css, /\.fv-root #fv-pitch-dots \.ep-pitch-dot\{width:5\.8%;?\}/,
  'FV24C · los círculos del celular crecen para que se lea el dorsal');
assert.match(css, /\.fv-root #fv-pitch-dots \.ep-pitch-dot \.fv-dot-dorsal\{font-size:clamp\(9px,2\.7vw,12px\);?\}/,
  'FV24C · el dorsal del celular tiene un tamaño legible');
assert.match(css, /\.fv-root \.fv-work-menu \.fv-info-slot\{display:none;?\}/,
  'FV24C · con el panel abierto la ficha no le roba alto al contenido');
assert.match(css, /\.fv-root \.fv-hd-chips \.fv-chip\{display:none;?\}/,
  'FV24C · el estado no ocupa una fila de la cabecera en el teléfono');

/* ---------- 4. deslizamiento de los puntos (FLIP) ---------- */
assert.match(js, /function firmaCancha\(\)\{[\s\S]{0,300}?m\.slots\.map\(function\(s\)\{ return s\.x \+ ',' \+ s\.y; \}\)/,
  'FV24C · hay una firma de las posiciones de los puntos');
assert.match(js, /const deslizar = !!\(D\.canchaFirma && D\.canchaFirma !== firma && !D\.arrastrado\)/,
  'FV24C · solo se anima si los puntos cambiaron y no hay arrastre en curso');
assert.match(js, /host\.innerHTML = panelHTML\(\);\s*D\.canchaFirma = firma;/,
  'FV24C · la firma se guarda en cada repintado');
assert.match(js, /animarPuntos\(puntosAntes, \{/,
  'FV24C/FV52 · el repintado lanza el deslizamiento con opciones de bloqueo');
assert.match(js, /function animarPuntos\(antes, opts\)\{[\s\S]{0,1200}?el\.animate\(\[[\s\S]{0,400}?duration: duracion/,
  'FV24C/FV52 · los puntos se deslizan con la duración de FV52 (600 ms)');
assert.match(js, /const MS_ANIMACION_PUNTOS = 600;/,
  'FV52 · la animación dura 600 ms');
assert.match(js, /function movimientoReducido\(\)\{[\s\S]{0,200}?prefers-reduced-motion: reduce/,
  'FV24C · se respeta prefers-reduced-motion');
assert.match(js, /if \(!antes \|\| !antes\.size \|\| movimientoReducido\(\)\) return \[\];/,
  'FV24C · con movimiento reducido no se anima');

/* Prueba de comportamiento de la firma y del FLIP (sin navegador). */
const inicioFlip = js.indexOf('function firmaCancha(');
const finFlip = js.indexOf('function pintar(');
assert.ok(inicioFlip > 0 && finFlip > inicioFlip, 'FV24C · se encuentra el bloque FLIP');
const animados = [];
const ctx = {
  Map: Map,
  D: { host: null, mio: { slots: [{ x: 10, y: 20 }, { x: 30, y: 40 }] } },
  esVertical: function(){ return false; },
  window: { matchMedia: function(){ return { matches: false }; } },
};
vm.createContext(ctx);
vm.runInContext(js.slice(inicioFlip, finFlip)
  + '\nthis.api = { firmaCancha: firmaCancha, capturarPuntos: capturarPuntos, animarPuntos: animarPuntos };', ctx);
const api = ctx.api;
assert.equal(api.firmaCancha(), 'h|10,20;30,40', 'FV24C · la firma guarda las dos coordenadas de cada punto');
ctx.D.mio.slots[1].x = 31;
assert.equal(api.firmaCancha(), 'h|10,20;31,40', 'FV24C · mover un punto cambia la firma');
ctx.esVertical = function(){ return true; };
assert.ok(api.firmaCancha().startsWith('v|'), 'FV24C · girar a vertical también cambia la firma');

const punto = {
  dataset: { slot: '0' },
  getBoundingClientRect: function(){ return { left: 0, top: 0, width: 10, height: 10 }; },
  animate: function(frames, opciones){ animados.push({ frames: frames, opciones: opciones }); },
};
ctx.D.host = { querySelectorAll: function(){ return [punto]; } };
ctx.D.mio.slots = [{ x: 10, y: 20 }];
const antes = new Map([['0', { x: 105, y: 25 }]]);
api.animarPuntos(antes);
assert.equal(animados.length, 1, 'FV24C · un punto que cambió de lugar se anima');
assert.equal(animados[0].opciones.duration, 600, 'FV24C/FV52 · la animación dura 600 ms');
assert.match(animados[0].frames[0].transform, /translate\(calc\(-50% \+ 100\.0px\), calc\(-50% \+ 20\.0px\)\)/,
  'FV24C · el FLIP arranca en la posición anterior medida');
assert.equal(animados[0].frames[1].transform, 'translate(-50%, -50%)',
  'FV24C · el FLIP termina en la posición real del punto');
animados.length = 0;
ctx.window.matchMedia = function(){ return { matches: true }; };
api.animarPuntos(antes);
assert.equal(animados.length, 0, 'FV24C · con prefers-reduced-motion no se anima');

/* ---------- 5. el jugador elegido parpadea en la cancha ---------- */
assert.match(js, /yo \? 'me sel-vivo' : ''/, 'FV24C · el punto elegido lleva `sel-vivo`');
assert.match(js, /D\.sel = casilla;/, 'FV24C · abrir la configuración individual marca la casilla');
assert.match(css, /\.fv-root \.ep-pitch-dot\.sel-vivo\{animation:fv-ind-blink/,
  'FV24C · el círculo del elegido parpadea');
assert.match(css, /prefers-reduced-motion: reduce[\s\S]{0,500}\.ep-pitch-dot\.sel-vivo\{animation:none/,
  'FV24C · el parpadeo se detiene con movimiento reducido');

console.log('OK FV24C · cancha en flujo · un solo par de acciones · cancha ancha y menús en chips · FLIP de puntos · parpadeo del elegido');
