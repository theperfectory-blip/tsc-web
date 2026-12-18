/* ============================================================
   LECTURA PUBLICADA (FV25) — la alineación del juego para presidentes remotos.

   El puente (127.0.0.1:8765) solo lo alcanza el PC del juego. Mientras la
   Formación en vivo del admin tiene el puente conectado, publica en Firestore
   el mismo cuerpo que devuelven /estado y /leer, en el doc único
   `vivo_estado/actual`. El presidente lo lee con un onSnapshot y pinta la misma
   pantalla sin tocar el puente.

   Sin DOM: el publicador decide cuándo escribir y decodificar() lee el doc.
   formacion-vivo.js lo engancha (publicarVivo / aplicarPublicado).

   Reglas del publicador:
     - escribe solo si cambió el estado o la lectura (compara los JSON);
     - latido: sin cambios, escribe cada LATIDO_MS para que se vea que el juego
       sigue vivo (el presidente marca «desactualizada» a los SIN_LATIDO_MS);
     - nunca más de una escritura cada MIN_ESCRITURA_MS;
     - una sola escritura en vuelo: si Firestore no confirma (sin conexión) no
       se acumulan escrituras; cuando vuelve, la siguiente decisión publica el
       estado actual.

   Se carga antes de formacion-vivo.js. Las firmas publicadas usan
   PEDIDOS_VIVO.firmaBase (pedidos-vivo.js, cargado antes).
   ============================================================ */
/* `var` + guarda: la Tool PES5 vuelve a pedir el archivo al abrirse (igual que
   pedidos-vivo.js) y la segunda carga conserva el mismo objeto. */
var VIVO_ESTADO = (typeof VIVO_ESTADO !== 'undefined' && VIVO_ESTADO) || (function(){
'use strict';

const COL = 'vivo_estado';
const DOC = 'actual';
const LATIDO_MS = 15000;
const MIN_ESCRITURA_MS = 2000;
const SIN_LATIDO_MS = 45000;
/* Tamaños máximos de los JSON publicados (el doc no puede pasar de 1 MiB). */
const MAX_ESTADO = 200000;
const MAX_LECTURA = 900000;
const LADOS = ['local', 'visitante'];

/* Cuerpos de /estado y /leer -> datos del doc. `firmaBase(lectura, lado)` es la
   firma de PEDIDOS_VIVO. Devuelve null si el cuerpo es demasiado grande. */
function codificar(estado, lectura, firmaBase){
  const estadoJson = JSON.stringify(estado || {});
  const lecturaJson = lectura ? JSON.stringify(lectura) : null;
  if (estadoJson.length > MAX_ESTADO) return null;
  if (lecturaJson !== null && lecturaJson.length > MAX_LECTURA) return null;
  const firmas = {};
  if (lectura && typeof firmaBase === 'function'){
    LADOS.forEach(function(lado){
      const f = firmaBase(lectura, lado);
      if (f) firmas[lado] = f;
    });
  }
  return { estadoJson: estadoJson, lecturaJson: lecturaJson, firmas: firmas };
}

/* Doc de Firestore -> { estado, lectura, firmas, clave }. `clave` cambia solo
   cuando cambia el contenido (el latido no la cambia). null si el doc no sirve. */
function decodificar(data){
  if (!data || typeof data !== 'object') return null;
  let estado = null;
  let lectura = null;
  try {
    estado = typeof data.estadoJson === 'string' ? JSON.parse(data.estadoJson) : null;
    lectura = typeof data.lecturaJson === 'string' ? JSON.parse(data.lecturaJson) : null;
  } catch(e){ return null; }
  if (!estado || typeof estado !== 'object') return null;
  const firmas = (data.firmas && typeof data.firmas === 'object') ? Object.assign({}, data.firmas) : {};
  // Las firmas van en la clave: si cambian sin cambiar el contenido, el
  // presidente tiene que tomarlas igual (el pedido se arma con ellas). La fase
  // también: «desconectado» o «sin-partido» cambian lo que ve el presidente
  // aunque el contenido sea el mismo.
  const fase = (typeof data.fase === 'string' && data.fase) ? data.fase : null;
  const clave = String(fase || '') + '\n' + String(data.estadoJson) + '\n' + String(data.lecturaJson || '') + '\n' + JSON.stringify(firmas);
  return { estado: estado, lectura: lectura, firmas: firmas, fase: fase, clave: clave };
}

/* LECT2 §3b: fase que corresponde a un estado publicado. Sin partido en
   curso (juego cerrado, menú, partidoCargado false) no hay latido. */
function faseDeEstado(estado){
  if (!estado || typeof estado !== 'object') return 'sin-partido';
  if (estado.ok === false || estado.juego === false) return 'sin-partido';
  const st = (estado.estado && typeof estado.estado === 'object') ? estado.estado : estado;
  if (!st || st.partidoCargado === false) return 'sin-partido';
  if (st.alineacionAbierta === false && st.partidoEmpezado === false) return 'sin-partido';
  return 'en-vivo';
}

/* Publicador. `io`: { escribir(datos) -> Promise, firmaBase(lectura, lado),
   ahora() -> ms, uid() -> string|null }. `ver(estado, lectura)` se llama en cada
   sondeo del admin y devuelve la decisión: 'cambio' | 'latido' | 'espera' |
   'ocupado' | 'sin-sesion' | 'demasiado-grande'. */
function crearPublicador(io){
  io = io || {};
  const ahora = typeof io.ahora === 'function' ? io.ahora : function(){ return Date.now(); };
  let ultimaFirma = null;
  let ultimoEnvio = -Infinity;
  let enVuelo = null;
  let ultimoError = null;
  let ultimoCod = null;
  let ultimaFase = null;

  function encolar(datos, firma){
    ultimoEnvio = ahora();
    const prev = enVuelo;
    const run = Promise.resolve(prev).catch(function(){}).then(function(){ return io.escribir(datos); });
    const control = run.then(
      function(){ ultimaFirma = firma; ultimaFase = datos.fase; ultimoError = null; },
      function(e){ ultimoError = e || new Error('no se pudo publicar'); }
    );
    const cola = control.then(function(){ if (enVuelo === cola) enVuelo = null; });
    enVuelo = cola;
    return cola;
  }

  return {
    ver: function(estado, lectura, faseOpc){
      if (enVuelo) return 'ocupado';
      const cod = codificar(estado, lectura, io.firmaBase);
      if (!cod) return 'demasiado-grande';
      const uid = typeof io.uid === 'function' ? io.uid() : null;
      if (!uid) return 'sin-sesion';
      const fase = (faseOpc === 'sin-partido' || faseOpc === 'en-vivo' || faseOpc === 'desconectado')
        ? faseOpc : faseDeEstado(estado);
      const firma = fase + '\n' + cod.estadoJson + '\n' + (cod.lecturaJson || '');
      const t = ahora();
      const cambio = firma !== ultimaFirma;
      // LECT2 §3b: sin partido en curso no hay latido; solo se publica el
      // cambio de estado una vez. Con partido, el latido sigue cada LATIDO_MS.
      if (!cambio){
        if (fase !== 'en-vivo') return 'espera';
        if (t - ultimoEnvio < LATIDO_MS) return 'espera';
      }
      if (t - ultimoEnvio < MIN_ESCRITURA_MS) return 'espera';
      const datos = {
        estadoJson: cod.estadoJson,
        lecturaJson: cod.lecturaJson,
        firmas: cod.firmas,
        publicadoPor: uid,
        fase: fase,
      };
      ultimoCod = cod;
      encolar(datos, firma);
      return cambio ? 'cambio' : 'latido';
    },
    /* LECT2 §3b: al cerrar de forma normal (panel/Tool/pestaña) se publica una
       vez fase:'desconectado', en el mejor esfuerzo y sin bloquear el cierre. */
    desconectar: function(){
      if (ultimaFase === 'desconectado') return Promise.resolve(false);
      const uid = typeof io.uid === 'function' ? io.uid() : null;
      if (!uid || !ultimoCod) return Promise.resolve(false);
      const datos = {
        estadoJson: ultimoCod.estadoJson,
        lecturaJson: ultimoCod.lecturaJson,
        firmas: ultimoCod.firmas,
        publicadoPor: uid,
        fase: 'desconectado',
      };
      const firma = 'desconectado\n' + datos.estadoJson + '\n' + (datos.lecturaJson || '');
      return encolar(datos, firma).then(function(){ return true; });
    },
    /* Promesa de la escritura en vuelo (para pruebas y para cortar limpio). */
    esperar: function(){ return enVuelo || Promise.resolve(); },
    error: function(){ return ultimoError; },
  };
}

/* ---------- Firestore ---------- */

function fsdb(){
  if (typeof firebase !== 'undefined' && firebase && typeof firebase.firestore === 'function'){
    return firebase.firestore();
  }
  throw new Error('Firestore no está disponible.');
}

function selloServidor(){
  try {
    if (typeof firebase !== 'undefined' && firebase && firebase.firestore && firebase.firestore.FieldValue){
      return firebase.firestore.FieldValue.serverTimestamp();
    }
  } catch(e){ /* sin SDK */ }
  return null;
}

/* Escribe el doc único. `actualizadoEn` es el serverTimestamp de esta escritura
   (las reglas exigen actualizadoEn == request.time). */
function escribir(datos){
  return fsdb().collection(COL).doc(DOC).set(Object.assign({}, datos, { actualizadoEn: selloServidor() }));
}

/* Escucha el doc. `cb(data|null, meta)` en cada cambio; `meta.fromCache` dice si
   el snapshot sale de la caché local (no del servidor). `onError(err)` si el
   listener muere (sin permiso o sin conexión). Devuelve la función para cortarlo. */
function suscribir(cb, onError){
  return fsdb().collection(COL).doc(DOC).onSnapshot(function(snap){
    const meta = { fromCache: !!(snap && snap.metadata && snap.metadata.fromCache) };
    if (typeof cb === 'function') cb(snap && snap.exists ? snap.data() : null, meta);
  }, function(err){
    if (typeof onError === 'function') onError(err);
  });
}

/* Clave de la hora del servidor (`actualizadoEn`): cambia en cada escritura del
   admin (también en el latido). null si todavía no hay hora (escritura local
   pendiente). Se compara entre snapshots; nunca se mira el reloj del cliente. */
function claveHora(v){
  if (v === null || v === undefined) return null;
  if (typeof v.toMillis === 'function') return String(v.toMillis());
  if (v instanceof Date) return String(v.getTime());
  return String(v);
}

return {
  COL: COL,
  DOC: DOC,
  LATIDO_MS: LATIDO_MS,
  MIN_ESCRITURA_MS: MIN_ESCRITURA_MS,
  SIN_LATIDO_MS: SIN_LATIDO_MS,
  codificar: codificar,
  decodificar: decodificar,
  faseDeEstado: faseDeEstado,
  crearPublicador: crearPublicador,
  escribir: escribir,
  suscribir: suscribir,
  claveHora: claveHora,
};
})();
