/* FV37 — el presidente no se queda con una firma vieja:
   1. Al terminar un pedido (aplicado, rechazado, vencido, con error o cancelado)
      el panel relee el juego, y el siguiente pedido sale con la firma nueva.
   2. «La alineación cambió»: relectura inmediata; los cambios pendientes siguen
      en la lista y el reenvío sale con la firma nueva.
   3. Una relectura aplazada (D.releerPendiente) se atiende antes de enviar.

   Usa bloques reales de formacion-vivo.js (enviarPedido … aplicarPedidoPropio)
   con stubs de la API de pedidos y de leer().

   node tools/test-fv37-firma-fresca.js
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
const CODIGO = bloque('async function enviarPedido(', 'function escucharPedidosPropios(');

let llamadas = [];
let enviados = [];
let mensajes = [];
let proximaFirma = 'v1:BBB';   // la firma que tendrá el juego tras la relectura

const api = {
  firmaBase: (lectura, lado) => 'base-del-puente-' + lado,
  armar: (p) => ({ base: p.base, ops: p.ops, teamId: p.teamId, lado: p.lado }),
  enviar: async (doc) => { enviados.push(doc); return 'pid' + enviados.length; },
  cancelar: async () => { llamadas.push(['cancelar']); },
  haVencido: () => false,
  estadoTexto: (e) => e,
};

const ctx = {
  D: {
    order: [], sent: [], salidos: [], pedido: null, firmasPublicadas: null,
    lectura: null, releerPendiente: false, ladoMio: 'local', abierto: true, aplicando: false,
  },
  pedidosApi: () => api,
  sesionActual: () => ({ uid: 'u1', teamId: '7', presidente: true, admin: false }),
  msg: (t, w) => { mensajes.push({ t: t, w: !!w }); },
  pintar: () => {},
  iniciarTickPedido: () => {},
  pararTickPedido: () => {},
  pistaReconectar: () => 'revisa la conexión',
  lecturaLocal: () => null,
  opsDe: (items) => items.reduce((acc, it) => acc.concat(it.ops || []), []),
  itemsUnicos: (items) => items.slice(),
  leer: async (forzar) => {
    llamadas.push(['leer', !!forzar]);
    ctx.D.firmasPublicadas = { local: proximaFirma, visitante: 'v1:CCC' };
    ctx.D.lectura = { equipos: [{ lado: 'local' }] };
    ctx.D.releerPendiente = false;
  },
};
vm.createContext(ctx);
vm.runInContext(CODIGO + '\nthis.enviarPedido = enviarPedido; this.fvCancelarPedido = fvCancelarPedido;'
  + ' this.aplicarPedidoPropio = aplicarPedidoPropio; this.releerTrasPedido = releerTrasPedido;'
  + ' this.esCambioDeAlineacion = esCambioDeAlineacion;', ctx, { filename: 'formacion-vivo.js (bloques FV37)' });

const D = ctx.D;
const item = (txt) => ({ txt: txt, ops: [{ op: 'campo', nombre: 'marcaje', casilla: 3, valor: 2 }] });
const esperar = () => new Promise((r) => setImmediate(r));
function reiniciar(){
  llamadas = []; enviados = []; mensajes = [];
  D.order = []; D.sent = []; D.pedido = null; D.releerPendiente = false; D.aplicando = false;
  D.firmasPublicadas = { local: 'v1:AAA', visitante: 'v1:CCC' };
  proximaFirma = 'v1:BBB';
}

(async () => {
  // 1. Pedido aplicado: relectura y el siguiente pedido sale con la firma nueva.
  reiniciar();
  D.order = [item('primero')];
  await ctx.enviarPedido(D.order);
  assert.equal(enviados[0].base, 'v1:AAA', 'el primer pedido sale con la firma que el panel mostraba');
  ctx.aplicarPedidoPropio({ _id: 'pid1', estado: 'enviado' });
  await esperar();
  assert.deepEqual(llamadas.find((l) => l[0] === 'leer'), ['leer', true], 'FV37 · al aplicarse el pedido se relee el juego');
  D.order = [item('segundo')];
  D.pedido = null;
  await ctx.enviarPedido(D.order);
  assert.equal(enviados[1].base, 'v1:BBB', 'FV37 · el siguiente pedido sale con la firma nueva');

  // 2. «La alineación cambió»: relectura inmediata, cambios pendientes conservados.
  reiniciar();
  D.order = [item('pendiente')];
  D.pedido = { _id: 'pid2', estado: 'pendiente' };
  ctx.aplicarPedidoPropio({ _id: 'pid2', estado: 'error', resultado: 'La alineación cambió en el juego; vuelve a armar el pedido' });
  await esperar();
  assert.deepEqual(llamadas.find((l) => l[0] === 'leer'), ['leer', true], 'FV37 · el error «alineación cambió» relee ya');
  assert.equal(D.order.length, 1, 'FV37 · el cambio pendiente sigue en la lista');
  assert.ok(mensajes.some((m) => /Enviar otra vez/.test(m.t)), 'FV37 · aviso corto para reenviar');
  D.pedido = null;
  await ctx.enviarPedido(D.order);
  assert.equal(enviados[0].base, 'v1:BBB', 'FV37 · el reenvío sale con la firma nueva');
  assert.equal(enviados[0].ops.length, 1, 'FV37 · el reenvío lleva el mismo cambio');

  // 3. Relectura aplazada: se atiende antes de tomar la firma.
  reiniciar();
  D.order = [item('aplazado')];
  D.releerPendiente = true;
  await ctx.enviarPedido(D.order);
  assert.deepEqual(llamadas[0], ['leer', true], 'FV37 · la relectura aplazada corre antes de enviar');
  assert.equal(enviados[0].base, 'v1:BBB', 'FV37 · la firma sale de la lectura aplazada');

  // 4. Cancelar también relee.
  reiniciar();
  D.pedido = { _id: 'pid3', estado: 'pendiente' };
  await ctx.fvCancelarPedido();
  await esperar();
  assert.ok(llamadas.some((l) => l[0] === 'leer' && l[1] === true), 'FV37 · cancelar deja la firma al día');

  // 5. Error que no es de firma: aviso de error, sin relectura de firma implícita en el texto.
  reiniciar();
  D.order = [item('x')];
  ctx.aplicarPedidoPropio({ _id: 'pid4', estado: 'error', resultado: 'Sin cambios disponibles' });
  await esperar();
  assert.ok(mensajes.some((m) => /Error: Sin cambios disponibles/.test(m.t)), 'FV37 · otros errores siguen con su aviso');
  assert.equal(ctx.esCambioDeAlineacion('La alineación cambió'), true, 'FV37 · detecta el texto del puente');
  assert.equal(ctx.esCambioDeAlineacion('otro motivo'), false);

  console.log('FV37 · test-fv37-firma-fresca: todo OK');
})().catch((e) => { console.error(e); process.exit(1); });
