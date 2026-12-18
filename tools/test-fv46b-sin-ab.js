/* FV46B — sin rastro de Alineación A/B en la web:
   - no quedan fvCopiar ni copiarBloques (ni el texto «Alineación A/B» fuera de
     NOMBRES_ESTRATEGIA, que conserva los 13 nombres para decodificar el juego);
   - el selector de estrategia ofrece 0..10; si el juego trae 11 o 12, lo
     muestra como valor actual de solo lectura sin ofrecerlo;
   - pedidos viejos con copias o bloques A/B se rechazan con mensaje claro
     (pedidos-vivo y validación al aplicar de la Tool).

   node tools/test-fv46b-sin-ab.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const mejoras = fs.readFileSync(path.join(JS, 'mejoras-page.js'), 'utf8');
const tool = fs.readFileSync(path.join(JS, 'pes5-tool.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

/* ---------- 1. sin rastro de A/B en tsc-src/js ---------- */
for (const nombre of fs.readdirSync(JS)) {
  if (!nombre.endsWith('.js')) continue;
  const fuente = fs.readFileSync(path.join(JS, nombre), 'utf8');
  assert.doesNotMatch(fuente, /fvCopiar/, nombre + ': no queda fvCopiar');
  assert.doesNotMatch(fuente, /copiarBloques/, nombre + ': no queda copiarBloques');
  fuente.split(/\r?\n/).forEach((linea, i) => {
    if (/Alineación [AB]/.test(linea) && !linea.includes('NOMBRES_ESTRATEGIA')) {
      assert.fail(nombre + ':' + (i + 1) + ': «Alineación A/B» fuera de NOMBRES_ESTRATEGIA: ' + linea.trim());
    }
  });
}
assert.doesNotMatch(vivo, /\bD\.copias\b|\bD\.copia\b/, 'formacion-vivo.js sin estado de copias A/B');
assert.doesNotMatch(mejoras, /copiarBloquesTactica|payload\.copias/, 'mejoras-page.js sin copia de bloques ni payload.copias');
assert.doesNotMatch(css, /\.fv-root \.fv-copiar|\.fv-root \.fv-copias/, 'sin CSS de copiar alineación');
assert.equal(PES5_PLANTILLA.NOMBRES_ESTRATEGIA.length, 13, 'NOMBRES_ESTRATEGIA conserva los 13 nombres para decodificar');

/* ---------- 2. estrategia: AUTO 1..3 con flechas; 11/12 solo lectura ---------- */
{
  const inicio = vivo.indexOf('function estrategiaHTML(');
  const fin = vivo.indexOf('\nfunction rivalTexto(', inicio);
  assert.ok(inicio >= 0 && fin > inicio, 'se encuentra estrategiaHTML');
  const ctx = {
    PES5_PLANTILLA: PES5_PLANTILLA,
    ESTRATEGIAS: PES5_PLANTILLA.NOMBRES_ESTRATEGIA.slice(0, 11),
    BOTONES_AUTO: ['AUTO 1', 'AUTO 2', 'AUTO 3'],
    ICONO: { prev: '<p/>', next: '<n/>' },
    esc: (v) => String(v == null ? '' : v),
    escA: (v) => String(v == null ? '' : v),
    D: { mio: null },
  };
  vm.createContext(ctx);
  vm.runInContext(vivo.slice(inicio, fin) + '\nthis.estrategiaHTML = estrategiaHTML;', ctx);
  ctx.D.mio = { cab: { botones: [0, 0, 0, 0] } };
  let html = ctx.estrategiaHTML();
  assert.equal((html.match(/data-onclick="fvCiclo\(this\)" data-g="estrategia"/g) || []).length, 6,
    'tres filas con sus dos flechas');
  assert.equal((html.match(/<output>/g) || []).length, 3, 'una salida por botón AUTO');
  assert.doesNotMatch(html, /<select|<option/, 'sin desplegable: el patrón es ‹ valor ›');
  assert.doesNotMatch(html, /Alineación [AB]/, 'no se ofrece Alineación A/B');

  ctx.D.mio = { cab: { botones: [0, 11, 0, 12] } };
  html = ctx.estrategiaHTML();
  assert.match(html, /<output>Alineación A<\/output>/, 'un 11 que trae el juego se ve como valor actual de solo lectura');
  assert.match(html, /<output>Alineación B<\/output>/, 'un 12 que trae el juego se ve como valor actual de solo lectura');
  assert.doesNotMatch(html, /<option/, 'el 11/12 no se convierten en opciones seleccionables');
  assert.match(html, /data-g="estrategia" data-k="1" data-d="-1"/, 'AUTO 1 tiene su flecha anterior');
  assert.match(html, /data-g="estrategia" data-k="3" data-d="1"/, 'AUTO 3 tiene su flecha siguiente');
}
assert.match(mejoras, /const ESTRATEGIAS_TACTICA = PES5_PLANTILLA\.NOMBRES_ESTRATEGIA\.slice\(0, 11\);/, 'mejoras-page filtra ESTRATEGIAS_TACTICA');
assert.match(vivo, /const ESTRATEGIAS = PES5_PLANTILLA\.NOMBRES_ESTRATEGIA\.slice\(0, 11\);/, 'formacion-vivo filtra ESTRATEGIAS');
assert.match(tool, /NOMBRES_ESTRATEGIA\.slice\(0, 11\)/, 'pes5-tool filtra los nombres que muestra');

/* ---------- 3. pedidos viejos con copias o bloques A/B se rechazan ---------- */
{
  const fuentePV = fs.readFileSync(path.join(JS, 'pedidos-vivo.js'), 'utf8');
  const PV = vm.runInNewContext(fuentePV + '\n;PEDIDOS_VIVO', { console, Date, JSON });
  const base = {
    uid: 'pres5', teamId: 5, lado: 'local',
    ops: [{ op: 'mover', casilla: 1 }],
    base: 'v1:12345678',
  };
  const rechaza = (extra, etiqueta) => {
    assert.throws(() => PV.armar(Object.assign({}, base, extra)),
      e => e && e.codigo === 'pedido_invalido' && /bloques A\/B|copias/i.test(e.message),
      etiqueta + ': rechazo con mensaje claro');
  };
  rechaza({ copias: ['a'] }, 'copias');
  rechaza({ tactica: { bloques: { a: { nivel: 2 } } } }, 'bloque A');
  rechaza({ tactica: { bloques: { b: { nivel: 2 } } } }, 'bloque B');
  assert.equal(PV.armar(base).estado, 'pendiente', 'un pedido normal sigue aceptándose');

  const ini = tool.indexOf('function _ptPedidoConAB(');
  const fin = tool.indexOf('\nfunction _ptCostoPedido', ini);
  assert.ok(ini >= 0 && fin > ini, 'se encuentra _ptPedidoConAB');
  const ctxT = {};
  vm.createContext(ctxT);
  vm.runInContext(tool.slice(ini, fin) + '\nthis.conAB = _ptPedidoConAB;', ctxT);
  assert.equal(ctxT.conAB({ tactica: { bloques: { principal: { nivel: 1 } } } }), false, 'principal solo: aplicable');
  assert.equal(ctxT.conAB({ copias: ['a'] }), true, 'copias: rechazado');
  assert.equal(ctxT.conAB({ tactica: { bloques: { a: { nivel: 1 } } } }), true, 'bloque A: rechazado');
  assert.equal(ctxT.conAB({ tactica: { bloques: { b: { nivel: 1 } } } }), true, 'bloque B: rechazado');
  assert.match(tool, /if \(_ptPedidoConAB\(p\)\)\{ rechazados\.push\(\{ pedido: p, motivo: 'el pedido trae bloques A\/B o copias de una versión vieja/,
    'la Tool rechaza el pedido viejo con un motivo claro');
}

console.log('FV46B · sin rastro de Alineación A/B · selector 0..10 (11/12 solo lectura) · pedidos viejos con A/B rechazados');
