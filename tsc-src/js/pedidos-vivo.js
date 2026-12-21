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
const COL_PROG = 'pedidos_programados';

const LADOS = ['local', 'visitante'];
const ESTADOS_ADMIN = ['enviado', 'rechazado', 'error', 'vencido'];
const ESTADOS_PROG_ADMIN = ['enviado', 'rechazado', 'error'];

/* Límites que comparten las reglas de Firestore y armar(). */
const MAX_OPS = 400;
const MAX_OP_TEXTO = 2000;
const MAX_SALIERON = 32;
const MAX_RESUMEN = 60;
const MAX_TEXTO = 200;
const MAX_UID = 128;
const MAX_TEAM = 64;
const MAX_MATCH = 64;
const MAX_RIVAL = 64;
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

/* Ids de partido/equipo/rival que llegan como número o texto. */
function idTexto(v, max){
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  if (!t || t.length > max) return null;
  return t;
}

/* Registro de jugador publicado ('r2386' o 2386) -> entero. */
function registroDeId(v){
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/^r/i, ''));
  return Number.isInteger(n) && n >= 0 ? n : null;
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

/* Firma de la alineación para pedidos programados: misma fórmula que
   firmaBase pero sin lado, marcaje ni rival. El lado se conoce recién al
   abrir el partido y la plantilla publicada no trae marcaje/rival. */
function firmaProgramada(lectura, lado){
  const eq = equipoDe(lectura, lado);
  if (!eq) return null;
  const campos = eq.campos || {};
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
    let indice = num(c.indice);
    if (indice === null && orden.length) indice = orden[i];
    // La sigla `pos` se deriva del código en cada forma de la lectura, así
    // que no entra en la firma: se comparan los datos crudos del juego.
    casillas.push([
      i, num(c.id), indice, prof, lat, codigo,
      flechasDe(c, eq, i).join(','), act,
    ]);
  }
  const plano = JSON.stringify([ids, orden, casillas]);
  return 'v1:' + fnv1a(plano);
}

/* Bytes de flechas de la plantilla (8 valores 0/1) -> índices 0..7 activos,
   que es lo que entiende flechasDe() en la forma del contrato. */
function flechasDePlantilla(bytes){
  if (!Array.isArray(bytes)) return [];
  const out = [];
  for (let j = 0; j < bytes.length && j < 8; j++) if (num(bytes[j])) out.push(j);
  return out;
}

/* Firma de la alineación que el juego carga desde una plantilla publicada
   (`pes5_plantillas/{teamId}` o la `publicada` del modelo por defecto). Usa
   la firma de programados (sin lado, marcaje ni rival); sirve para local o
   visitante. Devuelve null si la plantilla no trae formación. */
function firmaPlantilla(plantilla){
  if (!plantilla || typeof plantilla !== 'object') return null;
  const form = (plantilla.formacion && Array.isArray(plantilla.formacion.slots))
    ? plantilla.formacion
    : (Array.isArray(plantilla.slots) ? plantilla : null);
  if (!form) return null;
  const fc = plantilla.formacionCompleta
    || (plantilla.tactica && plantilla.tactica.bloques ? plantilla.tactica : null);
  const bloque = fc && fc.bloques && fc.bloques.principal ? fc.bloques.principal : null;
  const formSlots = (Array.isArray(form.slots) ? form.slots : []).slice().sort(function(a, b){
    return Number(a && a.slot) - Number(b && b.slot);
  });
  const porCasilla = function(lista, i){
    if (!Array.isArray(lista)) return null;
    return lista.find(function(x){ return x && Number(x.slot) === i; }) || null;
  };
  const jugadores = Array.isArray(plantilla.jugadores) ? plantilla.jugadores : [];
  const ids = new Array(32).fill(0);
  for (let i = 0; i < 11; i++){
    const fs = porCasilla(formSlots, i) || formSlots[i] || null;
    const rec = fs ? registroDeId(fs.jugador) : null;
    if (rec != null) ids[i] = rec;
  }
  jugadores.forEach(function(p){
    const slot = entero(p && p.slot, 0, 31);
    const rec = registroDeId(p && p.id);
    if (slot == null || rec == null) return;
    if (slot <= 10 && ids[slot]) return;
    if (!ids[slot]) ids[slot] = rec;
  });
  const orden = Array.from({ length: 32 }, function(_, i){ return i; });
  const slots = [];
  for (let i = 0; i < 11; i++){
    const fs = porCasilla(formSlots, i) || formSlots[i] || {};
    const ts = (bloque && (porCasilla(bloque.slots, i) || (bloque.slots && bloque.slots[i]))) || {};
    const prof = num(ts.prof) != null ? num(ts.prof) : num(fs.prof);
    const lat = i === 0 ? null : (num(ts.lat) != null ? num(ts.lat) : num(fs.lat));
    const codigo = num(ts.pos) != null ? num(ts.pos) : num(fs.pos);
    const flechas = flechasDePlantilla(ts.flechas);
    const act = num(ts.actitudDef) != null ? num(ts.actitudDef)
      : (num(fs.actitudDef) != null ? num(fs.actitudDef) : 1);
    const jugador = registroDeId(fs.jugador);
    if (jugador != null && !ids[i]) ids[i] = jugador;
    slots.push({
      casilla: i,
      indice: i,
      id: ids[i] || 0,
      prof: prof,
      lat: lat,
      codigo: codigo,
      flechas: flechas,
      act: act,
    });
  }
  return firmaProgramada({ equipos: [{ lado: 'local', ids: ids, orden: orden, slots: slots }] }, 'local');
}

/* ---------- armado del documento ---------- */

/* Validación compartida por pedidos_vivo y pedidos_programados: uid, equipo,
   ops, salieron, resumen y base con los mismos límites de siempre. */
function validarComun(p){
  p = p || {};
  if (traeBloquesAB(p)) throw invalido('El pedido trae bloques A/B o copias de una versión vieja; la web ya no los acepta. Vuelve a enviar la formación.');
  const uid = texto(p.uid, MAX_UID);
  if (!uid) throw invalido('Falta el usuario del pedido.');

  const teamId = p.teamId === null || p.teamId === undefined ? '' : String(p.teamId).trim();
  if (!teamId || teamId.length > MAX_TEAM) throw invalido('Falta el equipo del pedido.');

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

  return { uid: uid, teamId: teamId, ops: ops, salieron: salieron, resumen: resumen, base: base };
}

/* Documento válido para `pedidos_vivo` (la forma que esperan las reglas).
   Lanza Error con `codigo = 'pedido_invalido'` si algo no cuadra. */
function armar(p){
  p = p || {};
  const comun = validarComun(p);
  const lado = String(p.lado || '').toLowerCase();
  if (LADOS.indexOf(lado) < 0) throw invalido('El lado del pedido debe ser local o visitante.');
  return {
    uid: comun.uid,
    teamId: comun.teamId,
    lado: lado,
    ops: comun.ops,
    salieron: comun.salieron,
    resumen: comun.resumen,
    base: comun.base,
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

/* ---------- pedidos programados (FV48 P2/P3) ---------- */

/* Sigla de cada código de posición del juego (para los avisos de marcaje). */
const POS_SIGLA = {
  0: 'PT', 1: 'CT', 2: 'CT', 3: 'CT', 4: 'LIB', 5: 'LIB', 6: 'CT', 7: 'CT',
  8: 'DI', 9: 'DD', 10: 'CCD', 11: 'CCD', 12: 'CCD', 13: 'CCD', 14: 'CCD',
  15: 'DLI', 16: 'DLD', 17: 'CC', 18: 'CC', 19: 'CC', 20: 'CC', 21: 'CC',
  22: 'CIZ', 23: 'CDR', 24: 'MP', 25: 'MP', 26: 'MP', 27: 'MP', 28: 'MP',
  29: 'EI', 30: 'ED', 31: 'SD', 32: 'SD', 33: 'SD', 34: 'SD', 35: 'SD',
  36: 'DC', 37: 'DC', 38: 'DC', 39: 'DC', 40: 'DC',
};
const SIGLAS_VALIDAS = ['PT', 'CT', 'LIB', 'DI', 'DD', 'CCD', 'DLI', 'DLD', 'CC', 'CIZ', 'CDR', 'MP', 'EI', 'ED', 'SD', 'DC', 'CA', 'VOL', 'EX'];

function idProgramado(matchId, teamId){
  const m = idTexto(matchId, MAX_MATCH);
  const t = idTexto(teamId, MAX_TEAM);
  if (!m || !t) return null;
  return m + '_' + t;
}

/* Slots normalizados de un lado (contrato `slots` o crudo `titulares` +
   `campos`). Devuelve 11 objetos con casilla, indice, id, prof, lat, codigo,
   pos, flechas, act, mark, rival. */
function slotsDeLectura(eq){
  if (!eq) return [];
  const campos = eq.campos || {};
  const ids = Array.isArray(eq.ids) ? eq.ids.map(num) : [];
  const orden = Array.isArray(eq.orden) ? eq.orden.map(num) : [];
  const out = [];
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
    if (indice === null && orden.length) indice = num(orden[i]);
    let id = num(c.id);
    if (id === null && indice != null) id = num(ids[indice]);
    const posRaw = c.pos != null ? String(c.pos).trim().toUpperCase() : '';
    const pos = posRaw || (codigo != null && POS_SIGLA[codigo] ? POS_SIGLA[codigo] : '');
    out.push({
      casilla: i,
      indice: indice,
      id: id,
      prof: prof,
      lat: lat,
      codigo: codigo,
      pos: pos,
      flechas: flechasDe(c, eq, i),
      act: act,
      mark: mark,
      rival: rival,
    });
  }
  return out;
}

function esLesionado(eq, indice){
  if (!eq || indice == null || indice < 0 || indice > 31) return false;
  const estado = Array.isArray(eq.estadoJugador) ? num(eq.estadoJugador[indice]) : null;
  if (estado !== null && estado >= 8 && estado !== 8) return true; // 8 = vuelve de lesión
  const sem = Array.isArray(eq.semanasLesion) ? num(eq.semanasLesion[indice]) : null;
  return !!(sem !== null && sem > 0);
}

/* Nombre visible de un jugador del rival para los avisos (solo presentación).
   `lectura.nombres` es opcional: mapa id -> nombre que arma la UI con las
   plantillas publicadas; sin él se muestra «Jugador #id». */
function nombreJugadorDe(lectura, eq, slot){
  const id = slot && slot.id != null ? num(slot.id) : null;
  if (slot && slot.nombre) return String(slot.nombre);
  if (lectura && lectura.nombres){
    const n = lectura.nombres;
    if (typeof n.get === 'function'){
      const v = n.get(id) || n.get(String(id));
      if (v) return String(v);
    } else if (typeof n === 'object'){
      const v = n[id] || n[String(id)];
      if (v) return String(v);
    }
  }
  if (eq && eq.nombres){
    const n = eq.nombres;
    const v = (typeof n.get === 'function') ? (n.get(id) || n.get(String(id))) : n[id];
    if (v) return String(v);
  }
  return id != null ? ('Jugador #' + id) : 'sin jugador';
}

function esOpMarcajeProgramado(o){
  return !!(o && o.op === 'campo' && (o.nombre === 'marcaje' || o.nombre === 'rivalMarcado'));
}

function describirOp(o){
  if (!o || typeof o !== 'object') return 'cambio inválido';
  switch (o.op){
    case 'mover': return 'mover casilla ' + (num(o.casilla) != null ? Number(o.casilla) + 1 : '?');
    case 'intercambiar': return 'intercambiar casillas ' + (num(o.casillaA) != null ? Number(o.casillaA) + 1 : '?') + ' y ' + (num(o.casillaB) != null ? Number(o.casillaB) + 1 : '?');
    case 'cambio': return 'cambio (entra ' + o.entra + ', sale ' + o.sale + ')';
    case 'variante': return 'variante ' + String(o.esquema || '?') + ' ' + String(o.variante || '?');
    case 'campo': {
      let txt = 'campo ' + String(o.nombre || '?');
      if (o.casilla != null) txt += ' casilla ' + (Number(o.casilla) + 1);
      if (o.indice != null) txt += ' índice ' + o.indice;
      if (o.valor != null) txt += ' = ' + o.valor;
      return txt;
    }
    default: return String(o.op || 'cambio');
  }
}

/* Valida cada op de un pedido programado contra la lectura viva. Puro: no
   escribe nada. Devuelve { aplicables, saltados: [{op, motivo}], avisos }.
   Si la firma `base` no coincide con la lectura actual (Luis cambió la
   formación por defecto después de programar), se re-basa: se validan las ops
   sobre la alineación actual en vez de rechazar el pedido entero (mismo
   criterio de detección de plantilla vieja de 2.0-6.H). Las ops que no se
   pueden aplicar sobre la lectura actual se saltan con un motivo. */
function validarProgramado(pedido, lectura, lado){
  pedido = pedido || {};
  const ops = Array.isArray(pedido.ops) ? pedido.ops : [];
  const side = String(lado || '').toLowerCase();
  const resultado = { aplicables: [], saltados: [], avisos: [] };
  if (!lectura){
    ops.forEach(function(o){ resultado.saltados.push({ op: o, motivo: 'no hay lectura del juego' }); });
    return resultado;
  }
  const eq = equipoDe(lectura, side);
  if (!eq){
    ops.forEach(function(o){ resultado.saltados.push({ op: o, motivo: 'no se pudo leer el lado ' + side + ' en el juego' }); });
    return resultado;
  }
  const baseActual = firmaProgramada(lectura, side);
  const stale = !!(pedido.base && baseActual && String(pedido.base) !== baseActual);
  if (stale){
    resultado.avisos.push('La alineación cambió desde que se programó; los cambios se re-basaron sobre la alineación actual.');
  }
  const ids = Array.isArray(eq.ids) ? eq.ids.map(num) : [];
  const ordenIni = Array.isArray(eq.orden) && eq.orden.length >= 32
    ? eq.orden.slice(0, 32).map(function(v){ return num(v) || 0; })
    : Array.from({ length: 32 }, function(_, i){ return i; });
  const orden = ordenIni.slice();
  const slots = slotsDeLectura(eq);
  const estado = lectura.estado || {};
  const empezado = !!estado.partidoEmpezado;
  const cola = Array.isArray(eq.cola) ? eq.cola.map(function(q){ return { entra: num(q && q.entra), sale: num(q && q.sale) }; }) : [];
  let restantes = num(eq.cambiosRestantes);
  const salieron = new Set();
  (Array.isArray(pedido.salieron) ? pedido.salieron : []).forEach(function(v){ const n = num(v); if (n != null) salieron.add(n); });
  cola.forEach(function(q){ if (q && q.sale != null) salieron.add(q.sale); });

  const presente = function(indice){
    return indice != null && indice >= 0 && indice <= 31 && num(ids[indice]) != null && Number(ids[indice]) !== 0;
  };
  const jugadorEnCasilla = function(casilla){
    if (casilla == null || casilla < 0 || casilla > 31) return null;
    const indice = num(orden[casilla]);
    if (!presente(indice)) return null;
    return { casilla: casilla, indice: indice, id: num(ids[indice]) };
  };
  const motivoJugador = function(j){
    if (!j) return 'la casilla no tiene jugador';
    if (esLesionado(eq, j.indice)) return 'el jugador está lesionado';
    return null;
  };
  const addAplicable = function(op){ resultado.aplicables.push(op); };
  const addSaltado = function(op, motivo){ resultado.saltados.push({ op: op, motivo: motivo }); };

  /* Metadatos de marcaje: el op de marcaje/rivalMarcado guarda la casilla
     rival y el nombre del jugador de esa casilla al programar (solo para
     mostrar). Se indexa por la casilla propia del marcador. */
  const metaMarca = {};
  ops.forEach(function(op){
    if (op && op.op === 'campo' && (op.nombre === 'marcaje' || op.nombre === 'rivalMarcado')){
      const c = num(op.casilla);
      if (c != null && (op.rivalCasilla != null || op.rivalJugador != null || op.rivalNombre != null)){
        metaMarca[c] = {
          rivalCasilla: num(op.rivalCasilla != null ? op.rivalCasilla : (op.nombre === 'rivalMarcado' ? op.valor : null)),
          rivalJugador: num(op.rivalJugador),
          rivalNombre: op.rivalNombre != null ? String(op.rivalNombre) : null,
        };
      }
    }
  });
  const rivalLado = side === 'local' ? 'visitante' : 'local';
  const rivalEq = equipoDe(lectura, rivalLado);
  const rivalSlots = rivalEq ? slotsDeLectura(rivalEq) : [];
  const marcasAvisadas = {};
  const revisarAvisoMarca = function(op){
    if (!op || op.op !== 'campo' || (op.nombre !== 'marcaje' && op.nombre !== 'rivalMarcado')) return;
    let casillaRival = null;
    let meta = null;
    if (op.nombre === 'rivalMarcado'){
      const v = num(op.valor);
      if (v != null && v >= 0 && v <= 10) casillaRival = v;
      meta = { rivalJugador: num(op.rivalJugador), rivalNombre: op.rivalNombre != null ? String(op.rivalNombre) : null };
    } else if (op.nombre === 'marcaje' && num(op.valor) >= 2){
      const c = num(op.casilla);
      meta = metaMarca[c] || {
        rivalCasilla: num(op.rivalCasilla),
        rivalJugador: num(op.rivalJugador),
        rivalNombre: op.rivalNombre != null ? String(op.rivalNombre) : null,
      };
      casillaRival = meta ? num(meta.rivalCasilla) : null;
    }
    if (casillaRival == null || casillaRival < 0 || casillaRival > 10) return;
    if (!meta || (meta.rivalJugador == null && !meta.rivalNombre)) return;
    if (marcasAvisadas[casillaRival]) return;
    const rslot = rivalSlots[casillaRival];
    if (!rslot || rslot.id == null || !Number(rslot.id)) return;
    const curId = num(rslot.id);
    const curName = nombreJugadorDe(lectura, rivalEq, rslot);
    const oldId = num(meta.rivalJugador);
    const oldName = meta.rivalNombre || '';
    const cambio = oldId != null
      ? oldId !== curId
      : (oldName && curName && oldName !== curName);
    if (!cambio) return;
    marcasAvisadas[casillaRival] = true;
    const sigla = rslot.pos || POS_SIGLA[rslot.codigo] || String(casillaRival + 1);
    resultado.avisos.push('Marca a la casilla ' + sigla + ': ahora es ' + curName);
  };

  ops.forEach(function(op){
    if (!op || typeof op !== 'object' || Array.isArray(op)){
      addSaltado(op, 'cambio con formato inválido');
      return;
    }
    const tipo = String(op.op || '');
    if (tipo === 'mover'){
      const casilla = entero(op.casilla, 1, 10);
      if (casilla == null){ addSaltado(op, 'casilla fuera de rango'); return; }
      if (entero(op.prof, 2, 47) == null || entero(op.lat, 6, 99) == null){ addSaltado(op, 'posición fuera de rango'); return; }
      const pos = String(op.pos || '').trim().toUpperCase();
      if (!pos || SIGLAS_VALIDAS.indexOf(pos) < 0){ addSaltado(op, 'posición inválida'); return; }
      const j = jugadorEnCasilla(casilla);
      const mj = motivoJugador(j);
      if (mj){ addSaltado(op, mj); return; }
      addAplicable(op);
      return;
    }
    if (tipo === 'intercambiar'){
      const a = entero(op.casillaA, 0, 31), b = entero(op.casillaB, 0, 31);
      if (a == null || b == null){ addSaltado(op, 'casilla fuera de rango'); return; }
      if (a === b){ addSaltado(op, 'las dos casillas son la misma'); return; }
      if (empezado){
        const titulares = a <= 10 && b <= 10;
        const suplentes = a >= 11 && b >= 11;
        if (!titulares && !suplentes){ addSaltado(op, 'con el partido empezado los cambios van por la cola'); return; }
      }
      const ja = jugadorEnCasilla(a), jb = jugadorEnCasilla(b);
      const mja = motivoJugador(ja); const mjb = motivoJugador(jb);
      if (mja){ addSaltado(op, mja); return; }
      if (mjb){ addSaltado(op, mjb); return; }
      orden[a] = ja.indice; orden[b] = jb.indice;
      addAplicable(op);
      return;
    }
    if (tipo === 'cambio'){
      const entra = entero(op.entra, 0, 31), sale = entero(op.sale, 0, 31);
      if (entra == null || sale == null){ addSaltado(op, 'jugador fuera de rango'); return; }
      if (entra === sale){ addSaltado(op, 'el que entra y el que sale son el mismo jugador'); return; }
      if (!presente(entra)){ addSaltado(op, 'el jugador que entra no está en el plantel'); return; }
      if (!presente(sale)){ addSaltado(op, 'el jugador que sale no está en el plantel'); return; }
      if (esLesionado(eq, entra)){ addSaltado(op, 'el jugador que entra está lesionado'); return; }
      if (esLesionado(eq, sale)){ addSaltado(op, 'el jugador que sale está lesionado'); return; }
      if (salieron.has(entra)){ addSaltado(op, 'el jugador que entra ya salió'); return; }
      if (salieron.has(sale)){ addSaltado(op, 'el jugador que sale ya salió'); return; }
      const ca = orden.indexOf(entra), cb = orden.indexOf(sale);
      if (ca < 0 || cb < 0){ addSaltado(op, 'el jugador no está en el orden del plantel'); return; }
      if (empezado){
        if (cb > 10){ addSaltado(op, 'el que sale debe ser titular'); return; }
        if (ca < 11 || ca > 22){ addSaltado(op, 'el que entra debe estar en la banca'); return; }
        if (cola.some(function(p){ return p && (p.entra === entra || p.sale === entra || p.entra === sale || p.sale === sale); })){
          addSaltado(op, 'el cambio ya está en la cola'); return;
        }
        if (restantes != null && (restantes <= 0 || cola.length >= restantes)){
          addSaltado(op, 'no quedan cambios disponibles'); return;
        }
        if (cola.length >= 7){ addSaltado(op, 'la cola de cambios está llena'); return; }
        cola.push({ entra: entra, sale: sale });
        if (restantes != null) restantes--;
        salieron.add(sale);
      } else {
        orden[ca] = sale; orden[cb] = entra;
      }
      addAplicable(op);
      return;
    }
    if (tipo === 'variante'){
      if (!texto(op.esquema, 40) || !texto(op.variante, 40)){ addSaltado(op, 'variante inválida'); return; }
      addAplicable(op);
      return;
    }
    if (tipo === 'campo'){
      const nombre = typeof op.nombre === 'string' ? op.nombre : '';
      const valor = entero(op.valor, 0, 255);
      if (!nombre){ addSaltado(op, 'falta el nombre del campo'); return; }
      if (valor == null){ addSaltado(op, 'valor fuera de rango'); return; }
      // Campos con casilla (bloque principal).
      const porCasilla = {
        profundidad: [0, 10, 1, 47],
        lateral: [1, 10, 6, 99],
        posicion: [0, 10, 0, 40],
        flechasAtaque: [0, 10, 0, 1],
        actitudDefensiva: [0, 10, 0, 2],
        marcaje: [0, 10, 0, 3],
        rivalMarcado: [0, 10, 0, 255],
      };
      if (Object.prototype.hasOwnProperty.call(porCasilla, nombre)){
        const esp = porCasilla[nombre];
        const casilla = entero(op.casilla, esp[0], esp[1]);
        if (casilla == null){ addSaltado(op, 'casilla fuera de rango'); return; }
        if (nombre === 'rivalMarcado'){
          if (!(valor === 255 || (valor >= 0 && valor <= 10))){ addSaltado(op, 'casilla rival fuera de rango'); return; }
        } else if (valor < esp[2] || valor > esp[3]){
          addSaltado(op, 'valor fuera de rango'); return;
        }
        if (nombre === 'flechasAtaque'){
          if (entero(op.indice, 0, 7) == null){ addSaltado(op, 'índice de flecha fuera de rango'); return; }
        }
        const j = jugadorEnCasilla(casilla);
        const mj = motivoJugador(j);
        if (mj){ addSaltado(op, mj); return; }
        if (nombre === 'marcaje' || nombre === 'rivalMarcado') revisarAvisoMarca(op);
        addAplicable(op);
        return;
      }
      // Cabecera: estrategia y lanzadores/capitán.
      const cabecera = {
        modoEstrategia: [0, 1],
        estrategiaBoton: [0, 12],
        capitan: [0, 31],
        cornerIzquierdo: [0, 31],
        cornerDerecho: [0, 31],
        tiroLibreLargo: [0, 31],
        tiroLibreCorto: [0, 31],
        penal: [0, 31],
      };
      if (Object.prototype.hasOwnProperty.call(cabecera, nombre)){
        const r = cabecera[nombre];
        if (valor < r[0] || valor > r[1]){ addSaltado(op, 'valor fuera de rango'); return; }
        if (nombre === 'estrategiaBoton' && entero(op.indice, 0, 3) == null){ addSaltado(op, 'índice de botón fuera de rango'); return; }
        if (nombre !== 'modoEstrategia' && nombre !== 'estrategiaBoton'){
          if (!presente(valor)){ addSaltado(op, 'el jugador no está en el plantel'); return; }
          if (esLesionado(eq, valor)){ addSaltado(op, 'el jugador está lesionado'); return; }
          if (orden.slice(0, 11).indexOf(valor) < 0){ addSaltado(op, 'el jugador no está entre los titulares'); return; }
        }
        addAplicable(op);
        return;
      }
      // Ajustes de equipo.
      const equipoRangos = {
        sistemaDefensivo: [0, 2], libero: [0, 10], nivelAtaqueDefensa: [0, 3],
        lineaDefensiva: [0, 2], zonaPresion: [0, 2], fueraDeJuego: [0, 2], contraataque: [0, 2],
      };
      if (Object.prototype.hasOwnProperty.call(equipoRangos, nombre)){
        const r = equipoRangos[nombre];
        if (nombre === 'libero'){
          if (!(valor === 255 || (valor >= r[0] && valor <= r[1]))){ addSaltado(op, 'valor fuera de rango'); return; }
        } else if (valor < r[0] || valor > r[1]){ addSaltado(op, 'valor fuera de rango'); return; }
        addAplicable(op);
        return;
      }
      addSaltado(op, 'campo desconocido');
      return;
    }
    addSaltado(op, 'operación desconocida');
  });
  return resultado;
}

function armarProgramado(p){
  p = p || {};
  const comun = validarComun(p);
  const matchId = idTexto(p.matchId, MAX_MATCH);
  if (!matchId) throw invalido('Falta el partido del pedido programado.');
  const rivalId = idTexto(p.rivalId, MAX_RIVAL);
  if (!rivalId) throw invalido('Falta el rival del pedido programado.');
  return {
    uid: comun.uid,
    teamId: comun.teamId,
    matchId: matchId,
    rivalId: rivalId,
    ops: comun.ops,
    salieron: comun.salieron,
    resumen: comun.resumen,
    base: comun.base,
    creadoEn: selloServidor(),
    estado: 'programado',
  };
}

async function guardarProgramado(doc){
  if (!doc || !doc.uid || !doc.teamId || !doc.matchId || !doc.rivalId || !doc.base){
    throw invalido('El pedido programado está incompleto.');
  }
  if (traeBloquesAB(doc)) throw invalido('El pedido trae bloques A/B o copias de una versión vieja; la web ya no los acepta. Vuelve a enviar la formación.');
  const id = idProgramado(doc.matchId, doc.teamId);
  if (!id) throw invalido('Falta el partido o el equipo del pedido programado.');
  await fsdb().collection(COL_PROG).doc(id).set({
    uid: String(doc.uid),
    teamId: String(doc.teamId),
    matchId: String(doc.matchId),
    rivalId: String(doc.rivalId),
    ops: Array.isArray(doc.ops) ? doc.ops : [],
    salieron: Array.isArray(doc.salieron) ? doc.salieron : [],
    resumen: Array.isArray(doc.resumen) ? doc.resumen : [],
    base: String(doc.base || ''),
    creadoEn: selloServidor(),
    estado: 'programado',
  });
  return id;
}

async function cancelarProgramado(matchId, teamId){
  const id = idProgramado(matchId, teamId);
  if (!id) throw invalido('Falta el partido o el equipo del pedido a cancelar.');
  await fsdb().collection(COL_PROG).doc(id).update({
    estado: 'cancelado',
    canceladoEn: selloServidor(),
  });
  return id;
}

function suscribirPropioProgramado(matchId, teamId, cb){
  const id = idProgramado(matchId, teamId);
  if (!id) throw invalido('Falta el partido o el equipo para escuchar su pedido programado.');
  return fsdb().collection(COL_PROG).doc(id).onSnapshot(function(snap){
    const doc = snap.exists ? deDocumento(snap) : null;
    if (typeof cb === 'function') cb(doc);
  }, function(err){ console.warn('[pedidos-vivo] programado propio:', err.code || err.message); });
}

function suscribirActivosProgramados(teamIds, cb){
  if (typeof cb !== 'function') throw invalido('Falta la función que recibe los pedidos programados.');
  const ids = (Array.isArray(teamIds) ? teamIds : []).map(function(v){ return String(v); }).filter(Boolean);
  if (!ids.length){ try { cb([]); } catch(e){ console.warn('[pedidos-vivo] programados activos:', e.message); } return function(){}; }
  return fsdb().collection(COL_PROG).where('estado', '==', 'programado').onSnapshot(function(snap){
    const lista = ordenarPedidos(snap.docs.map(deDocumento).filter(function(p){
      return p && ids.indexOf(String(p.teamId)) >= 0;
    }));
    if (typeof cb === 'function') cb(lista);
  }, function(err){ console.warn('[pedidos-vivo] programados activos:', err.code || err.message); });
}

async function marcarProgramado(id, estado, extra){
  const docId = texto(id, MAX_UID);
  if (!docId) throw invalido('Falta el pedido a marcar.');
  if (ESTADOS_PROG_ADMIN.indexOf(estado) < 0) throw invalido('Estado de resolución inválido.');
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
  await fsdb().collection(COL_PROG).doc(docId).update(datos);
  return estado;
}

function resumenResultadoProgramado(aplicables, saltados, avisos, total){
  let txt = 'Aplicados ' + aplicables.length + ' de ' + total + (total === 1 ? ' cambio.' : ' cambios.');
  if (saltados && saltados.length){
    txt += ' Saltados: ' + saltados.map(function(s){ return describirOp(s.op) + ' (' + s.motivo + ')'; }).join(' · ') + '.';
  }
  if (avisos && avisos.length) txt += ' ' + avisos.join(' · ');
  return txt.length > MAX_RESULTADO ? txt.slice(0, MAX_RESULTADO - 1) + '…' : txt;
}

/* Aprueba un pedido programado: sin vencimiento; el lado se decide en vivo
   (`io.lado`). Valida cada op contra la lectura fresca, aplica solo las
   aplicables por el mismo `io.aplicar` de los pedidos en vivo y deja en
   `resultado` lo aplicado y lo saltado. */
async function aprobarProgramado(pedido, io){
  io = io || {};
  if (typeof io.leerActual !== 'function' || typeof io.aplicar !== 'function'){
    throw invalido('Aprobar necesita leerActual y aplicar.');
  }
  const id = pedido && (pedido._id || pedido.id);
  if (!id) throw invalido('Falta el pedido a aprobar.');
  if (pedido.estado && pedido.estado !== 'programado'){
    return { ok: false, estado: pedido.estado, motivo: 'El pedido ya no está programado.' };
  }
  const guardar = typeof io.marcar === 'function' ? io.marcar : marcarProgramado;
  const lado = String(io.lado || '').toLowerCase();
  if (LADOS.indexOf(lado) < 0){
    const motivo = 'No se pudo determinar el lado del equipo en el juego.';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }
  let lectura;
  try {
    lectura = await io.leerActual();
  } catch(e){
    const motivo = 'No se pudo leer el juego: ' + ((e && e.message) || 'sin respuesta del puente');
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }
  if (firmaProgramada(lectura, lado) === null){
    const motivo = 'No se pudo leer la alineación del lado ' + lado + ' en el juego.';
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo };
  }
  const v = validarProgramado(pedido, lectura, lado);
  const opsTotal = Array.isArray(pedido.ops) ? pedido.ops.length : 0;
  if (!v.aplicables.length){
    const motivo = resumenResultadoProgramado([], v.saltados, v.avisos, opsTotal);
    await guardar(id, 'error', { resultado: motivo });
    return { ok: false, estado: 'error', motivo: motivo, saltados: v.saltados, avisos: v.avisos };
  }
  let r;
  try {
    r = await io.aplicar({
      lado: lado,
      ops: v.aplicables,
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
  const resultado = resumenResultadoProgramado(v.aplicables, v.saltados, v.avisos, opsTotal);
  await guardar(id, 'enviado', { resultado: resultado });
  return { ok: true, estado: 'enviado', resultado: resultado, saltados: v.saltados, avisos: v.avisos };
}

const programados = {
  COL: COL_PROG,
  docId: idProgramado,
  armar: armarProgramado,
  guardar: guardarProgramado,
  cancelar: cancelarProgramado,
  suscribirPropio: suscribirPropioProgramado,
  suscribirActivos: suscribirActivosProgramados,
  validar: validarProgramado,
  aprobar: aprobarProgramado,
  marcar: marcarProgramado,
  describirOp: describirOp,
};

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
  firmaProgramada: firmaProgramada,
  firmaPlantilla: firmaPlantilla,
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
  programados: programados,
};
})();
