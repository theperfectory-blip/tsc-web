/* FV23B — flujo de los pedidos en vivo en la UI del componente único:
   el presidente envía un pedido (se arma con la lectura del juego y el
   resumen de la cola), la cola queda bloqueada mientras espera, el admin ve
   el aviso con los datos escapados y, al aprobarse, la cola se limpia.

   node tools/test-fv23b-flujo-pedidos.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const pedidosFuente = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pedidos-vivo.js'), 'utf8');
const sanitizeFuente = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'sanitize.js'), 'utf8');

const inicio = vivo.indexOf('function pedidosApi(){');
const fin = vivo.indexOf('async function enviarDefecto(){');
assert.ok(inicio >= 0 && fin > inicio, 'se encuentra el bloque de pedidos de formacion-vivo.js');

const iniOps = vivo.indexOf('function claveOp(o){');
const finOps = vivo.indexOf('function guardarEnEspera(items){');
assert.ok(iniOps >= 0 && finOps > iniOps, 'se encuentran claveOp, itemsUnicos y opsDe');

const D = {
  abierto: true, fuente: 'vivo', ladoMio: 'local', mio: {},
  order: [], sent: [], salidos: [], msg: null, pedido: null, pedidosAdmin: [],
  pedidoVer: null, pedidoAplicando: null, pedidoMsg: null, equiposTsc: [],
  lectura: null, host: null,
};
const mensajes = [];
const lecturas = [];
const entorno = {
  D: D,
  console: console,
  setTimeout: function(){ return 0; }, clearTimeout: function(){}, setInterval: function(){ return 0; }, clearInterval: function(){},
  AUTH: { user: { uid: 'pres5' }, role: 'president', teamId: 5 },
  PEDIDOS_VIVO: null,   // se completa abajo
  _pedidoTick: 0, _pedidosPropiosStop: null, _pedidosAdminStop: null,
  msg: function(t, w){ mensajes.push({ t: t, w: !!w }); D.msg = { t: t, w: !!w }; },
  pintar: function(){},
  leer: async function(forzar){ lecturas.push(!!forzar); },
  pedirJson: async function(){ return { ok: true }; },
  esDefecto: function(){ return D.fuente === 'defecto'; },
  esAdmin: function(){ return (entorno.AUTH && entorno.AUTH.role) === 'admin'; },
  esPresidente: function(){ return (entorno.AUTH && entorno.AUTH.role) === 'president'; },
  esc: function(v){ return entorno.escHtml(v); },
  escA: function(v){ return entorno.escAttr(v); },
  window: {},
};
vm.createContext(entorno);
vm.runInContext(sanitizeFuente, entorno);
const PV = vm.runInNewContext(pedidosFuente + '\n;PEDIDOS_VIVO', { console: console, Date: Date, JSON: JSON });
entorno.PEDIDOS_VIVO = PV;
vm.runInContext(
  vivo.slice(iniOps, finOps) + '\n' + vivo.slice(inicio, fin) + '\n'
  + 'this.enviarPedido = enviarPedido; this.esperandoPedido = esperandoPedido;'
  + ' this.bloqueadoPorPedido = bloqueadoPorPedido; this.estadoPedido = estadoPedido;'
  + ' this.restanteTexto = restanteTexto; this.aplicarPedidoPropio = aplicarPedidoPropio;'
  + ' this.pedidoEstadoHTML = pedidoEstadoHTML; this.pedidosAdminHTML = pedidosAdminHTML;'
  + ' this.cerrarPedidos = cerrarPedidos;', entorno);

/* Lectura del puente con la forma de /leer. */
function lecturaBase(){
  const slots = Array.from({ length: 11 }, function(_, i){
    return { casilla: i, indice: i, id: 20 + i, prof: i === 0 ? 1 : 10 + i,
      lat: i === 0 ? null : 20 + i * 2, pos: i === 0 ? 'PT' : 'CT', codigo: i === 0 ? 0 : 1,
      flechas: ['4'], act: 1, mark: 0, rival: null };
  });
  return {
    estado: { partidoCargado: true, alineacionAbierta: true },
    equipos: [{ lado: 'local', ids: Array.from({ length: 32 }, function(_, i){ return 20 + i; }),
      orden: Array.from({ length: 32 }, function(_, i){ return i; }), slots: slots }],
  };
}
const lectura = lecturaBase();
const baseEsperada = PV.firmaBase(lectura, 'local');

/* enviar(): el presidente arma el pedido con la firma de la lectura y el
   resumen legible de la cola; no escribe el juego. */
let capturado = null;
PV.enviar = async function(doc){ capturado = doc; return 'pv_doc1'; };
D.lectura = lectura;
D.order = [
  { txt: 'Casilla 2: entra 20 por 21', ops: [{ op: 'mover', casilla: 1 }] },
  { txt: 'Casilla 3: profundidad 30', ops: [{ op: 'campo', nombre: 'profundidad', casilla: 2, valor: 30 }] },
];

(async function(){
  await entorno.enviarPedido(D.order);

  assert.ok(capturado, 'se creó el pedido');
  assert.equal(capturado.uid, 'pres5', 'el pedido lleva el uid del presidente');
  assert.equal(capturado.teamId, '5', 'el pedido lleva su equipo');
  assert.equal(capturado.lado, 'local', 'el pedido lleva el lado que edita');
  assert.equal(capturado.estado, 'pendiente', 'nace pendiente');
  assert.equal(capturado.base, baseEsperada, 'la firma sale de la lectura del juego');
  assert.equal(capturado.ops.length, 2, 'viajan las operaciones de la cola');
  assert.deepEqual(JSON.parse(JSON.stringify(capturado.resumen)),
    ['Casilla 2: entra 20 por 21', 'Casilla 3: profundidad 30'],
    'el resumen es el texto legible de la cola');
  assert.equal(D.pedido && D.pedido._id, 'pv_doc1', 'la UI sigue el pedido recién creado');
  assert.equal(D.pedido.estado, 'pendiente');

  // Mientras espera: cola bloqueada, solo cancelar.
  assert.equal(entorno.esperandoPedido(), true, 'la UI sabe que espera a Luis');
  assert.equal(entorno.bloqueadoPorPedido(), true, 'la cola queda bloqueada');
  assert.equal(entorno.estadoPedido().texto, 'Esperando a Luis');
  assert.match(entorno.restanteTexto(D.pedido), /^\d{1,2}:\d\d$/, 'muestra el tiempo restante (FV34: hasta 10:00)');
  const linea = entorno.pedidoEstadoHTML();
  assert.match(linea, /Esperando a Luis/, 'la línea de la cola muestra el estado');
  assert.match(linea, /data-onclick="fvCancelarPedido\(\)"/, 'mientras espera se puede cancelar');
  assert.match(linea, /data-pv-resta/, 'el tiempo restante se actualiza solo');

  // Aprobado: la cola se limpia y se relee del juego.
  entorno.aplicarPedidoPropio({ _id: 'pv_doc1', estado: 'enviado', creadoEn: Date.now() });
  assert.equal(D.order.length, 0, 'al aplicarse se limpia la cola');
  assert.equal(D.sent.length, 0, 'no queda nada en espera');
  assert.equal(entorno.esperandoPedido(), false, 'la cola se desbloquea');
  assert.equal(D.pedido.estado, 'enviado');
  assert.deepEqual(lecturas, [true], 'se relee el juego con la alineación aplicada');
  assert.equal(entorno.estadoPedido().texto, 'Enviado al juego');
  assert.match(entorno.pedidoEstadoHTML(), /Enviado al juego/);

  // Rechazado / vencido / error: se avisa y se puede volver a armar.
  ['rechazado', 'vencido', 'error'].forEach(function(estado){
    D.order = [{ txt: 'x', ops: [] }];
    entorno.aplicarPedidoPropio({ _id: 'pv_doc1', estado: estado, resultado: 'detalle' });
    assert.equal(entorno.esperandoPedido(), false, estado + ': la cola vuelve a estar libre');
    assert.ok(mensajes.length, estado + ': se avisa al presidente');
    assert.equal(D.order.length, 1, estado + ': sus cambios no se pierden');
  });
  assert.match(entorno.pedidoEstadoHTML(), /Error: detalle/, 'el error muestra el detalle');

  // Aviso del admin: datos del pedido escapados y acciones del flujo.
  entorno.AUTH = { user: { uid: 'admin1' }, role: 'admin', teamId: null };
  D.pedidosAdmin = [{
    _id: 'pv_doc2', teamId: 5, creadoEn: Date.now(),
    resumen: ['Casilla 2: entra <img src=x onerror=alert(1)>'], ops: [{ op: 'mover', casilla: 1 }],
  }];
  D.equiposTsc = [{ id: 5, name: '<script>Club Cinco</script>' }];
  const aviso = entorno.pedidosAdminHTML();
  assert.match(aviso, /Pedidos pendientes/, 'el aviso va arriba del panel');
  assert.match(aviso, /&lt;script&gt;Club Cinco&lt;\/script&gt;/, 'el nombre del equipo va escapado');
  assert.doesNotMatch(aviso, /<script>Club/, 'no se inyecta el nombre del equipo');
  assert.match(aviso, /1 cambio/, 'muestra cuántos cambios trae');
  assert.match(aviso, /Enviar al juego/, 'el admin lo manda al juego');
  assert.match(aviso, /Ver cambios/, 'el admin puede leer el resumen');
  assert.match(aviso, /Rechazar/, 'el admin puede rechazarlo');
  assert.match(aviso, /data-onclick="fvAprobarPedido\(this\)" data-p="pv_doc2"/,
    'aprobar recibe el pedido como dato del botón');
  D.pedidoVer = 'pv_doc2';
  const detalle = entorno.pedidosAdminHTML();
  assert.match(detalle, /fv-pedidos-cambios/, '«Ver cambios» despliega el resumen');
  assert.match(detalle, /&lt;img src=x onerror=alert\(1\)&gt;/, 'el resumen va escapado');
  assert.doesNotMatch(detalle, /<img/, 'no se inyecta el resumen');

  // Sin aviso para el presidente (solo el admin ve los pedidos ajenos).
  entorno.AUTH = { user: { uid: 'pres5' }, role: 'president', teamId: 5 };
  assert.equal(entorno.pedidosAdminHTML(), '', 'el presidente no ve el aviso del admin');

  // Sin sesión de presidente, enviar no arma nada.
  entorno.AUTH = { user: { uid: 'user1' }, role: 'public', teamId: null };
  capturado = null;
  D.order = [{ txt: 'x', ops: [{ op: 'mover', casilla: 1 }] }];
  D.pedido = null;
  await entorno.enviarPedido(D.order);
  assert.equal(capturado, null, 'sin presidente no se crea el pedido');
  assert.match(mensajes[mensajes.length - 1].t, /presidente/i, 'se explica por qué');

  console.log('OK FV23B · pedido del presidente, cola bloqueada, aprobación y aviso escapado del admin');
})().catch(function(e){ console.error(e); process.exit(1); });
