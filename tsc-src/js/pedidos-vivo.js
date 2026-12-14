/* ============================================================
   PEDIDOS EN VIVO (FV23) — el presidente envía y Luis aprueba.

   La fuente «vivo» de la Formación ya no escribe el juego directo: arma un
   pedido en `pedidos_vivo` y la Tool PES5 (admin) lo toma desde la pestaña
   «En vivo», lo verifica contra la lectura del momento y lo manda al puente
   (POST /aplicar). Este módulo no tiene DOM ni innerHTML: solo datos puros y
   Firestore. FV23B lo engancha en la UI.

   Flujo:
     - presidente: armar({...}) → enviar(doc) → suscribirPropios(uid, cb)
     - admin:      suscribirPendientes(cb) → aprobar(pedido, {leerActual, aplicar})
                   o marcar(id, 'rechazado', {...})
     - el presidente puede cancelar su pedido mientras esté pendiente.

   `base` es la firma de la lectura del juego sobre la que se armó el pedido
   (ids, orden y casillas del lado). Si al aprobar el juego ya cambió, el
   pedido NO se aplica: queda en `error` y el presidente debe rearmarlo.

   FV23B: el vencimiento (10 min, FV34) se calcula con la hora del SERVIDOR
   (`creadoEn` + VENCE_MS). El `venceEn` que escribe el cliente se guarda,
   pero no decide nada: aprobar y `haVencido` lo ignoran, y las reglas exigen
   `creadoEn == request.time` al crear.
   ============================================================ */
/* Se carga en index.html y en mejoras.html, y la Tool PES5 lo vuelve a pedir
   al abrirse (pes5-admin.js): `var` + guarda para que la segunda carga no
   redeclare nada (con `const` fallaría con «already been declared»). */
var PEDIDOS_VIVO = (typeof PEDIDOS_VIVO !== 'undefined' && PEDIDOS_VIVO) || (function(){
'use strict';

const VENCE_MS = 10 * 60 * 1000;  // constante única: 10 minutos (FV34; antes 3)
const COL = 'pedidos_vivo';

const LADOS = ['local', 'visitante'];
const ESTADOS_ADMIN = ['enviado', 'rechazado', 'error', 'vencido'];

/* Límites que comparten las reglas de Firestore y armar(). */
const MAX_OPS = 400;
const MAX_OP_TEXTO = 2000;
const MAX_SALIERON = 32;
const MAX_RESUMEN = 60;
const MAX_TEXTO = 200;
const MAX_UID = 128;
const MAX_TEAM = 64;
const MAX_BASE = 128;
const MAX_RESULTADO = 500;

/* ---------- utilidades puras ---------- */

function num(v){
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

function entero(v, min, max){
  const n = num(v);
  if (n === null || Math.round(n) !== n || n < min || n > max) return null;
  return n;
}

function texto(v, max){
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (!t || t.length > max) return null;
  return t;
}

function invalido(motivo){
  const e = new Error(motivo);
  e.codigo = 'pedido_invalido';
  return e;
}

/* FV46B: la web ya no usa los bloques A/B del juego. Un pedido viejo que los
   traiga (o un copias) se rechaza con un mensaje claro. */
function traeBloquesAB(p){
  if (!p || typeof p !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(p, 'copias') && p.copias != null) return true;
  const b = p.tactica && typeof p.tactica === 'object' ? p.tactica.bloques : null;
  if (!b || typeof b !== 'object') return false;
  return (Object.prototype.hasOwnProperty.call(b, 'a') && b.a != null)
    || (Object.prototype.hasOwnProperty.call(b, 'b') && b.b != null);
}

/* FNV-1a de 32 bits: estable entre navegador y Node, sin dependencias. */
function fnv1a(textoHash){
  let h = 0x811c9dc5;
  for (let i = 0; i < textoHash.length; i++){
    h ^= textoHash.charCodeAt(i);
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/* Flechas de ataque en índices 0..7, para que firmen igual el contrato
   (nombres, tools/pes5/live-bridge.py) y la lectura cruda (bits en
   campos.flechasAtaque[i]). */
const NOMBRE_FLECHA = {
  'abajo': 0, 'abajo-izq': 1, 'izq': 2, 'arriba-izq': 3,
  'arriba': 4, 'arriba-dcha': 5, 'dcha': 6, 'abajo-dcha': 7,
};
function flechasDe(c, eq, i){
  const out = [];
  if (Array.isArray(c.flechas) && c.flechas.length){
    c.flechas.forEach(function(f){
      if (typeof f === 'string' && NOMBRE_FLECHA[f] !== undefined) out.push(NOMBRE_FLECHA[f]);
      else {
        const n = num(f);
        if (n !== null && n >= 0 && n < 8) out.push(n);
      }
    });
  } else {
    const campos = (eq && eq.campos) || {};
    const vals = campos.flechasAtaque && campos.flechasAtaque[i];
    if (Array.isArray(vals)){
      vals.forEach(function(v, j){ if (num(v) && j < 8) out.push(j); });
    } else {
      const n = num(vals);
      if (n !== null){
        for (let b = 0; b < 8; b++) if (n & (1 << b)) out.push(b);
      }
    }
  }
  return Array.from(new Set(out)).sort(function(a, b){ return a - b; });
}

/* La casilla i de un equipo, con las dos formas que devuelve el puente:
   `slots` (contrato) o `titulares` (crudo). */
function casillaDe(eq, i){
  if (Array.isArray(eq.slots) && eq.slots[i]) return eq.slots[i];
  if (Array.isArray(eq.titulares) && eq.titulares[i]) return eq.titulares[i];
  return {};
}

/* Equipo de un lado dentro de una lectura del puente. Acepta:
   { equipos: [...] } (respuesta de /leer), un array de equipos o un solo
   equipo (con o sin `lado`). */
function equipoDe(lectura, lado){
  if (!lectura) return null;
  const l = String(lado || '').toLowerCase();
  let equipos = null;
  if (Array.isArray(lectura)) equipos = lectura;
  else if (Array.isArray(lectura.equipos)) equipos = lectura.equipos;
  else if (lectura.equipo) return equipoDe(lectura.equipo, lado);
  if (!equipos){
    const solo = lectura;
    const lSolo = String(solo.lado || '').toLowerCase();
    if (!lSolo || lSolo === l) return solo;
    return null;
  }
  for (let i = 0; i < equipos.length; i++){
    const eq = equipos[i];
    if (eq && String(eq.lado || '').toLowerCase() === l) return eq;
  }
  return null;
}

/* Firma estable del lado: ids del plantel, orden de las casillas y los datos
   de cada una de las 11 (jugador, índice, profundidad, lateral, posición,
   flechas, actitud, marcaje y rival). Es lo que define «la alineación cambió»
   entre la lectura del presidente y la del admin. */
function firmaBase(lectura, lado){
  const eq = equipoDe(lectura, lado);
  if (!eq) return null;
  const campos = eq.campos || {};
  const l = String(lado || eq.lado || '').toLowerCase();
  const ids = Array.isArray(eq.ids) ? eq.ids.slice(0, 32).map(num) : [];
  let orden = [];
  if (Array.isArray(eq.orden) && eq.orden.length >= 32){
    orden = eq.orden.slice(0, 32).map(function(v){ return num(v) || 0; });
  }
  const casillas = [];
  for (let i = 0; i < 11; i++){
    const c = casillaDe(eq, i) || {};
    let prof = num(c.prof);
    if (prof === null && campos.profundidad) prof = num(campos.profundidad[i]);
    let lat = num(c.lat);
    if (lat === null && campos.lateral) lat = num(campos.lateral[i]);
    let codigo = num(c.codigo);
    if (codigo === null && campos.posicion) codigo = num(campos.posicion[i]);
    let act = num(c.act);
    if (act === null && campos.actitudDefensiva) act = num(campos.actitudDefensiva[i]);
    let mark = num(c.mark);
    if (mark === null && campos.marcaje) mark = num(campos.marcaje[i]);
    let rival = num(c.rival);
    if (rival === null && campos.rivalMarcado) rival = num(campos.rivalMarcado[i]);
    if (rival === 255) rival = null;
    let indice = num(c.indice);
    if (indice === null && orden.length) indice = orden[i];
    // La sigla `pos` se deriva del código en cada forma de la lectura, así
    // que no entra en la firma: se comparan los datos crudos del juego.
    casillas.push([
      i, num(c.id), indice, prof, lat, codigo,
      flechasDe(c, eq, i).join(','), act, mark, rival,
    ]);
  }
  const plano = JSON.stringify([l, ids, orden, casillas]);
  return 'v1:' + fnv1a(plano);
}

/* ---------- armado del documento ---------- */

/* Documento válido para `pedidos_vivo` (la forma que esperan las reglas).
   Lanza Error con `codigo = 'pedido_invalido'` si algo no cuadra. */
function armar(p){
  p = p || {};
  if (traeBloquesAB(p)) throw invalido('El pedido trae bloques A/B o copias de una versión vieja; la web ya no los acepta. Vuelve a enviar la formación.');
  const uid = texto(p.uid, MAX_UID);
  if (!uid) throw invalido('Falta el usuario del pedido.');

  const teamId = p.teamId === null || p.teamId === undefined ? '' : String(p.teamId).trim();
  if (!teamId || teamId.length > MAX_TEAM) throw invalido('Falta el equipo del pedido.');

  const lado = String(p.lado || '').toLowerCase();
  if (LADOS.indexOf(lado) < 0) throw invalido('El lado del pedido debe ser local o visitante.');

  if (!Array.isArray(p.ops) || !p.ops.length) throw invalido('El pedido no tiene cambios para aplicar.');
  if (p.ops.length > MAX_OPS) throw invalido('El pedido tiene demasiados cambios (máximo ' + MAX_OPS + ').');
  const ops = p.ops.map(function(o){
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw invalido('Hay un cambio con formato inválido.');
    let json;
    try { json = JSON.stringify(o); } catch(e){ throw invalido('Hay un cambio que no se puede guardar.'); }
    if (!json || json.length > MAX_OP_TEXTO) throw invalido('Hay un cambio demasiado grande.');
    return JSON.parse(json);
  });

  const salieron = [];
  if (p.salieron !== null && p.salieron !== undefined){
    if (!Array.isArray(p.salieron)) throw invalido('La lista de jugadores que salieron no es válida.');
    if (p.salieron.length > MAX_SALIERON) throw invalido('El pedido tiene demasiados jugadores que salieron.');
    p.salieron.forEach(function(v){
      const n = entero(v, 0, 4095);
      if (n === null) throw invalido('La lista de jugadores que salieron no es válida.');
      salieron.push(n);
    });
  }

  const resumen = [];
  if (p.resumen !== null && p.resumen !== undefined){
    if (!Array.isArray(p.resumen)) throw invalido('El resumen del pedido no es válido.');
    if (p.resumen.length > MAX_RESUMEN) throw invalido('El resumen tiene demasiadas líneas.');
    p.resumen.forEach(function(t){
      const limpio = texto(t, MAX_TEXTO);
      if (!limpio) throw invalido('Cada línea del resumen debe ser un texto corto.');
      resumen.push(limpio);
    });
  }

  const base = texto(p.base, MAX_BASE);
  if (!base) throw invalido('Falta la firma de la alineación del juego.');

  return {
    uid: uid,
    teamId: teamId,
    lado: lado,
    ops: ops,
    salieron: salieron,
    resumen: resumen,
    base: base,
    creadoEn: selloServidor(),
    venceEn: Date.now() + VENCE_MS,
    estado: 'pendiente',
  };
}

/* ---------- Firestore ---------- */

function fsdb(){
  if (typeof firebase !== 'undefined' && firebase && typeof firebase.firestore === 'function'){
    return firebase.firestore();
  }
  if (typeof db !== 'undefined' && db) return db;
  throw new Error('Firestore no está disponible.');
}

function selloServidor(){
  try {
    if (typeof firebase !== 'undefined' && firebase && firebase.firestore && firebase.firestore.FieldValue){
      return firebase.firestore.FieldValue.serverTimestamp();
    }
  } catch(e){ /* sin SDK: el test puro no lo necesita */ }
  return null;
}

function uidActual(){
  try {
    if (typeof firebase !== 'undefined' && firebase && typeof firebase.auth === 'function'){
      const u = firebase.auth().currentUser;
      return u ? u.uid : null;
    }
  } catch(e){ /* sin sesión */ }
  return null;
}

function deDocumento(doc){
  return Object.assign({ _id: doc.id }, doc.data());
}

/* ms comparables de creadoEn (Timestamp, número o ISO). 0 = no hay hora
   utilizable (p. ej. un serverTimestamp todavía pendiente en el cliente). */
function milisegundos(v){
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v instanceof Date) return v.getTime();
  const t = Date.parse(String(v));
  return isFinite(t) ? t : 0;
}

/* FV23B: el vencimiento sale SIEMPRE de la hora del servidor (`creadoEn`,
   serverTimestamp) + VENCE_MS. `venceEn` lo escribe el cliente, así que un
   presidente podría mandarlo lejos: no se usa para decidir nada. */
function venceDe(pedido){
  const creado = milisegundos(pedido && pedido.creadoEn);
  return creado ? creado + VENCE_MS : null;
}
/* Milisegundos que le quedan a un pedido (null si no hay hora del servidor). */
function restanteMs(pedido, ahora){
  const v = venceDe(pedido);
  if (v === null) return null;
  return Math.max(0, v - (ahora || Date.now()));
}

function ordenarPedidos(lista){
  return (lista || []).slice().sort(function(a, b){
    return milisegundos(a.creadoEn) - milisegundos(b.creadoEn);
  });
}

/* Crea el pedido y deja en `cancelado` el pendiente anterior del mismo
   equipo (un solo pedido pendiente por equipo). */
async function enviar(doc){
  if (!doc || !doc.uid || !doc.teamId || !doc.lado || !doc.base) throw invalido('El pedido está incompleto.');
  if (traeBloquesAB(doc)) throw invalido('El pedido trae bloques A/B o copias de una versión vieja; la web ya no los acepta. Vuelve a enviar la formación.');
  const fs = fsdb();
  const ref = fs.collection(COL).doc();
  const batch = fs.batch();
  const previos = await fs.collection(COL)
    .where('uid', '==', doc.uid)
    .where('teamId', '==', String(doc.teamId))
    .where('estado', '==', 'pendiente')
    .get();
  previos.docs.forEach(function(d){
    if (d.id === ref.id) return;
    batch.update(d.ref, { estado: 'cancelado', canceladoEn: selloServidor() });
  });
  // Solo los campos de la allowlist de las reglas.
  batch.set(ref, {
    uid: String(doc.uid),
    teamId: String(doc.teamId),
    lado: String(doc.lado),
    ops: Array.isArray(doc.ops) ? doc.ops : [],
    salieron: Array.isArray(doc.salieron) ? doc.salieron : [],
    resumen: Array.isArray(doc.resumen) ? doc.resumen : [],
    base: String(doc.base || ''),
    creadoEn: selloServidor(),
    venceEn: Number(doc.venceEn) || (Date.now() + VENCE_MS),
    estado: 'pendiente',
  });
  await batch.commit();
  return ref.id;
}

/* El presidente cancela su pedido pendiente. */
async function cancelar(id){
  const docId = texto(id, MAX_UID);
  if (!docId) throw invalido('Falta el pedido a cancelar.');
  await fsdb().collection(COL).doc(docId).update({
    estado: 'cancelado',
    canceladoEn: selloServidor(),
  });
  return docId;
}

/* Pedidos propios del presidente (el más nuevo al final). Devuelve la
   función para cortar la suscripción. */
function suscribirPropios(uid, cb){
  const docUid = texto(uid, MAX_UID);
  if (!docUid) throw invalido('Falta el usuario para escuchar sus pedidos.');
  return fsdb().collection(COL).where('uid', '==', docUid).onSnapshot(function(snap){
    const lista = snap.docs.map(deDocumento);
    if (typeof cb === 'function') cb(ordenarPedidos(lista));
  }, function(err){ console.warn('[pedidos-vivo] propios:', err.code || err.message); });
}

/* Pedidos pendientes para el admin. Un solo listener para todos los que
   escuchan (la pestaña de la Tool y el aviso del panel): la última lista se
   entrega a quien se suscribe después. Devuelve la función para cortar. */
const _pendientes = { cbs: [], stop: null, ultimo: null };
function suscribirPendientes(cb){
  if (typeof cb !== 'function') throw invalido('Falta la función que recibe los pedidos.');
  _pendientes.cbs.push(cb);
  if (_pendientes.ultimo) {
    try { cb(_pendientes.ultimo); } catch(e){ console.warn('[pedidos-vivo] pendientes:', e.message); }
  }
  if (!_pendientes.stop){
    _pendientes.stop = fsdb().collection(COL).where('estado', '==', 'pendiente').onSnapshot(function(snap){
      const lista = ordenarPedidos(snap.docs.map(deDocumento));
      _pendientes.ultimo = lista;
      _pendientes.cbs.slice().forEach(function(f){
        try { f(lista); } catch(e){ console.warn('[pedidos-vivo] pendientes:', e.message); }
      });
    }, function(err){ console.warn('[pedidos-vivo] pendientes:', err.code || err.message); });
  }
  let vivo = true;
  return function(){
    if (!vivo) return;
    vivo = false;
    const i = _pendientes.cbs.indexOf(cb);
    if (i >= 0) _pendientes.cbs.splice(i, 1);
    if (!_pendientes.cbs.length && _pendientes.stop){
      try { _pendientes.stop(); } catch(e){ /* ya cerrado */ }
      _pendientes.stop = null;
      _pendientes.ultimo = null;
    }
  };
}

/* El admin resuelve un pedido: enviado, rechazado, error o vencido. */
async function marcar(id, estado, extra){
  const docId = texto(id, MAX_UID);
  if (!docId) throw invalido('Falta el pedido a marcar.');
  if (ESTADOS_ADMIN.indexOf(estado) < 0) throw invalido('Estado de resolución inválido.');
  extra = extra || {};
  const datos = {
    estado: estado,
    resueltoPor: extra.resueltoPor || uidActual() || null,
    resueltoEn: selloServidor(),
  };
  if (extra.resultado !== null && extra.resultado !== undefined){
    const r = typeof extra.resultado === 'string' ? extra.resultado.slice(0, MAX_RESULTADO) : String(extra.resultado);
    datos.resultado = r;
  }
  await fsdb().collection(COL).doc(docId).update(datos);
  return estado;
}

/* El admin aprueba: verifica vencimiento y que la alineación del juego siga
   siendo la misma sobre la que se armó (`firmaBase`), y recién ahí aplica.
   `leerActual` devuelve la lectura del puente (/leer) y `aplicar` hace el
   POST /aplicar. Devuelve {ok, estado, motivo?}. */
async function aprobar(pedido, io){
  io = io || {};
  if (typeof io.leerActual !== 'function' || typeof io.aplicar !== 'function'){
    throw invalido('Aprobar necesita leerActual y aplicar.');
  }
  const id = pedido && (pedido._id || pedido.id);
  if (!id) throw invalido('Falta el pedido a aprobar.');
  if (pedido.estado && pedido.estado !== 'pendiente'){
    return { ok: false, estado: pedido.estado, motivo: 'El pedido ya no está pendiente.' };
  }
  // Los tests inyectan `marcar` para no depender de Firestore.
  const guardar = typeof io.marcar === 'function' ? io.marcar : marcar;

  const vence = venceDe(pedido);
  if (vence === null){
    const motivo = 'El pedido no tiene la hora del servidor; el presidente debe enviarlo de nuevo.';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }
  if (vence <= Date.now()){
    await guardar(id, 'vencido', { resultado: 'Venció antes de aprobarse.' });
    return { ok: false, estado: 'vencido', motivo: 'El pedido venció; pídele al presidente que lo envíe de nuevo.' };
  }

  let lectura;
  try {
    lectura = await io.leerActual();
  } catch(e){
    const motivo = 'No se pudo leer el juego: ' + ((e && e.message) || 'sin respuesta del puente');
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }

  const baseActual = firmaBase(lectura, pedido.lado);
  if (baseActual === null){
    const motivo = 'No se pudo leer la alineación del lado ' + pedido.lado + ' en el juego.';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }
  if (String(pedido.base || '') !== baseActual){
    const motivo = 'La alineación cambió en el juego; vuelve a armar el pedido';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }

  let r;
  try {
    r = await io.aplicar({
      lado: pedido.lado,
      ops: pedido.ops,
      salieron: pedido.salieron,
    });
  } catch(e){
    const motivo = 'El puente no respondió: ' + ((e && e.message) || 'sin respuesta');
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }

  if (!r || r.ok === false){
    const errores = (r && Array.isArray(r.errores)) ? r.errores : [];
    const motivo = errores.length ? errores.join(' · ') : 'El juego no aplicó los cambios.';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }

  await guardar(id, 'enviado', { resultado: 'Aplicado en el juego.' });
  return { ok: true, estado: 'enviado' };
}

/* Texto corto del estado para la UI (sin claves de Firestore). */
function estadoTexto(estado){
  switch (estado){
    case 'pendiente': return 'Esperando a Luis';
    case 'enviado': return 'Enviado al juego';
    case 'rechazado': return 'Rechazado';
    case 'cancelado': return 'Cancelado';
    case 'vencido': return 'Vencido';
    case 'error': return 'Error';
    default: return '';
  }
}

/* Un pedido pendiente pasado su vencimiento ya no se puede aprobar. La hora
   del servidor manda: sin `creadoEn` no se puede afirmar que esté vencido. */
function haVencido(pedido, ahora){
  const v = venceDe(pedido);
  return v !== null && v <= (ahora || Date.now());
}

return {
  VENCE_MS: VENCE_MS,
  COL: COL,
  LADOS: LADOS,
  firmaBase: firmaBase,
  armar: armar,
  enviar: enviar,
  cancelar: cancelar,
  suscribirPropios: suscribirPropios,
  suscribirPendientes: suscribirPendientes,
  marcar: marcar,
  aprobar: aprobar,
  estadoTexto: estadoTexto,
  venceDe: venceDe,
  restanteMs: restanteMs,
  haVencido: haVencido,
};
})();
