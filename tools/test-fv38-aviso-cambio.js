/* FV38 — aviso «Luis cambió la formación en el juego» con botón Recargar.
   1. La huella de /estado distinta de la de la lectura del panel muestra el aviso
      (no relee solo) y bloquea Enviar.
   2. Un pedido propio aplicado (o cualquier relectura propia) no avisa.
   3. Recargar descarta los cambios pendientes no enviados, relee y quita el aviso.

   Usa bloques reales de formacion-vivo.js con stubs de leer() y del envío.

   node tools/test-fv38-aviso-cambio.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

/* Desde `inicio` hasta `fin` (exclusivo). */
function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  const b = vivo.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + inicio);
  return vivo.slice(a, b);
}
const CODIGO = [
  bloque('function comprobarHuella(', 'function releerTrasPedido('),
  bloque('function releerTrasPedido(', 'function escucharPedidosPropios('),
  bloque('async function enviar(', 'async function aplicar('),
  bloque('function huellasCoinciden(', 'let _lecturaPublicarEnVuelo'),   // FV40: lo usa fvRecargarCambio
  vivo.split('\n').find((l) => l.startsWith('function usaLecturaPublicada(')),   // FV40
].join('\n');

let llamadas = [];
let mensajes = [];
let pintados = 0;
let fallarLeer = false;
let huellaTrasLeer = { local: 'z9', visitante: 'w1' };
let comprobarDuranteLeer = null;

const ctx = {
  esAdmin: () => true,   // el panel de estos tests es el del admin (lee del puente)
  D: {
    order: [], sent: [], pedido: null, huellaLectura: null, avisoCambio: false,
    relecturaPropia: false, aplicando: false, abierto: true, releerPendiente: false,
    msg: null,
  },
  msg: (t, w) => { mensajes.push({ t: t, w: !!w }); },
  pintar: () => { pintados++; },
  esDefecto: () => false,
  enviarDefecto: async () => {},
  bloqueadoPorPedido: () => false,
  hayPartido: () => true,
  puedeEditar: () => true,
  esPresidente: () => true,
  esAdmin: () => false,
  vivoDesactualizada: () => false,
  itemsUnicos: (items) => items.slice(),
  opsDe: (items) => items.reduce((acc, it) => acc.concat(it.ops || []), []),
  enviarPedido: async (items) => { llamadas.push(['enviarPedido', items.length]); },
  aplicar: async () => {},
  pistaReconectar: () => 'revisa la conexión',
  leer: async (forzar) => {
    llamadas.push(['leer', !!forzar]);
    if (comprobarDuranteLeer) ctx.comprobarHuella(comprobarDuranteLeer);
    if (fallarLeer) throw new Error('el puente no respondió');
    ctx.D.huellaLectura = Object.assign({}, huellaTrasLeer);
    ctx.D.avisoCambio = false;
    ctx.D.releerPendiente = false;
  },
  PEDIDOS_VIVO: null,
  // El SVG del ícono es el real de formacion-vivo.js.
  ICONO: { recargar: /  recargar: '([^']+)'/.exec(vivo)[1] },
  pararTickPedido: () => {},
  iniciarTickPedido: () => {},
};
vm.createContext(ctx);
vm.runInContext(CODIGO + '\nthis.comprobarHuella = comprobarHuella; this.releerTrasPedido = releerTrasPedido;'
  + ' this.enviar = enviar; this.aplicarPedidoPropio = aplicarPedidoPropio; this.avisoCambioHTML = avisoCambioHTML;'
  + ' this.fvRecargarCambio = fvRecargarCambio;', ctx, { filename: 'formacion-vivo.js (bloques FV38)' });

const D = ctx.D;
const item = (txt) => ({ txt: txt, ops: [{ op: 'campo', nombre: 'marcaje', casilla: 3, valor: 2 }] });
const esperar = () => new Promise((r) => setImmediate(r));
function reiniciar(){
  llamadas = []; mensajes = []; pintados = 0; fallarLeer = false; comprobarDuranteLeer = null;
  D.order = []; D.sent = []; D.pedido = null; D.huellaLectura = { local: 'a1', visitante: 'b2' };
  D.avisoCambio = false; D.relecturaPropia = false; D.aplicando = false; D.msg = null;
}

(async () => {
  // 1. Huella distinta → aviso, sin relectura automática.
  reiniciar();
  ctx.comprobarHuella({ local: 'c3', visitante: 'b2' });
  assert.equal(D.avisoCambio, true, 'FV38 · una huella distinta muestra el aviso');
  assert.equal(llamadas.length, 0, 'FV38 · el aviso no relee el juego solo');

  // Mismo contenido o sin huella → nada.
  reiniciar();
  ctx.comprobarHuella({ local: 'a1', visitante: 'b2' });
  ctx.comprobarHuella(null);
  assert.equal(D.avisoCambio, false, 'FV38 · huella igual o ausente no avisa');

  // Un lado sin registro (null) no cuenta como cambio.
  reiniciar();
  ctx.comprobarHuella({ local: 'a1', visitante: null });
  assert.equal(D.avisoCambio, false, 'FV38 · un lado sin registro no avisa');

  // 2. Enviar bloqueado mientras hay aviso.
  reiniciar();
  D.order = [item('x')];
  D.avisoCambio = true;
  await ctx.enviar();
  assert.equal(llamadas.filter((l) => l[0] === 'enviarPedido').length, 0, 'FV38 · con aviso no se envía');
  assert.ok(mensajes.some((m) => /Recargar/.test(m.t) && m.w), 'FV38 · aviso corto para recargar');

  // 3. Relecturas propias no avisan (pedido rechazado: releerTrasPedido).
  reiniciar();
  comprobarDuranteLeer = { local: 'zz', visitante: 'b2' };
  D.pedido = { _id: 'p1', estado: 'pendiente' };
  ctx.aplicarPedidoPropio({ _id: 'p1', estado: 'rechazado' });
  await esperar();
  assert.equal(D.avisoCambio, false, 'FV38 · una relectura propia no dispara el aviso');
  assert.equal(D.relecturaPropia, false, 'FV38 · la marca de relectura propia se apaga al terminar');
  assert.deepEqual(llamadas.find((l) => l[0] === 'leer'), ['leer', true], 'FV38 · el pedido terminado relee');

  // Pedido aplicado: el aviso no sale aunque la huella cambie durante la relectura.
  reiniciar();
  comprobarDuranteLeer = { local: 'zz', visitante: 'b2' };
  D.pedido = { _id: 'p2', estado: 'pendiente' };
  ctx.aplicarPedidoPropio({ _id: 'p2', estado: 'enviado' });
  await esperar();
  assert.equal(D.avisoCambio, false, 'FV38 · pedido propio aplicado: sin aviso');

  // 4. Recargar: descarta lo pendiente no enviado, relee y quita el aviso.
  reiniciar();
  D.order = [item('pendiente1'), item('pendiente2')];
  D.sent = [item('enviado')];
  D.avisoCambio = true;
  await ctx.fvRecargarCambio();
  assert.equal(D.order.length, 0, 'FV38 · Recargar descarta los cambios pendientes no enviados');
  assert.equal(D.sent.length, 1, 'FV38 · lo ya enviado en curso no se toca');
  assert.deepEqual(llamadas.find((l) => l[0] === 'leer'), ['leer', true], 'FV38 · Recargar relee');
  assert.equal(D.avisoCambio, false, 'FV38 · Recargar quita el aviso');
  assert.ok(mensajes.some((m) => /recargada/.test(m.t) && !m.w), 'FV38 · confirma la recarga');

  // Si la relectura falla, el aviso sigue.
  reiniciar();
  D.avisoCambio = true;
  fallarLeer = true;
  await ctx.fvRecargarCambio();
  assert.equal(D.avisoCambio, true, 'FV38 · si la relectura falla el aviso sigue');
  assert.ok(mensajes.some((m) => m.w && /No se pudo recargar/.test(m.t)), 'FV38 · avisa del fallo');
  assert.equal(D.relecturaPropia, false, 'FV38 · la marca se apaga aunque falle');

  // 5. Marcado del banner: sin emojis, con Recargar y el ícono.
  reiniciar();
  assert.equal(ctx.avisoCambioHTML(), '', 'FV38 · sin aviso no hay banner');
  D.avisoCambio = true;
  const html = ctx.avisoCambioHTML();
  assert.match(html, /class="fv-aviso-cambio"/);
  assert.match(html, /Luis cambió la formación en el juego/);
  assert.match(html, /data-onclick="fvRecargarCambio\(\)"/);
  assert.match(html, /M3 3v5h5/, 'FV38 · ícono Lucide rotate-ccw');
  assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'FV38 · sin emojis');

  // Cableado en el código real.
  assert.ok(vivo.includes('comprobarHuella(r.huella);'), 'FV38 · consultar compara la huella de /estado');
  assert.ok(vivo.includes('D.huellaLectura = r.huella || null;'), 'FV38 · leer guarda la huella de la lectura');
  assert.ok(vivo.includes("window.fvRecargarCambio = fvRecargarCambio;"), 'FV38 · Recargar exportado en window');
  assert.ok(/D\.fuente === 'programado'[\s\S]{0,160}D\.order\.length && !D\.aplicando && !bloq && !vivoDesactualizada\(\) && !D\.avisoCambio/.test(vivo),
    'FV38: Enviar conserva guardias live y Programar queda habilitado en modo programado');

  console.log('FV38 · test-fv38-aviso-cambio: todo OK');
})().catch((e) => { console.error(e); process.exit(1); });
