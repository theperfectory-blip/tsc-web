/* FV25 / FV25B — el presidente remoto lee la alineación publicada por el admin y
   nunca llama al puente. Ejecuta el formacion-vivo.js REAL en un contexto vm con
   fetch, Firebase, DOM y temporizadores simulados.

   Casos: sin publicación todavía; doc viejo al abrir → «Esperando a Luis…» (el
   primer snapshot no cuenta como fresco, un caché tampoco); latido real → fresco;
   15 s sin latido → chip «Lectura desactualizada» y Enviar bloqueado SIN otro
   evento (lo decide el temporizador); la botonera de defecto y el pedido con la
   firma publicada; el listener se abre al entrar y se corta al salir; el admin
   lee el puente y publica lo que leyó; el admin sin puente no publica.

   node tools/test-vivo-presidente.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const leerJs = (n) => fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', n), 'utf8');

/* La prueba necesita las funciones internas: se exponen solo en el contexto de
   prueba (la copia en memoria del archivo; el archivo del repo no cambia). */
const fuente = leerJs('formacion-vivo.js');
const ANCLA = 'return {\n  abrir: abrir,';
assert.equal(fuente.split(ANCLA).length - 1, 1, 'se encuentra el punto de exportación');
const fuenteProbe = fuente.replace(ANCLA, 'return {\n  __t: { consultar, leer, arrancarRemoto, pararRemoto, enviar, enviarPedido, aplicar, '
  + 'estadoBotonAhora, vivoDesactualizada, REMOTO, D, aplicarPublicado, publicarVivo, consultarBoton, pedirFuente, abrir, cerrar, montarPanel, vigilarFrescura, pintar },\n  abrir: abrir,\n  cerrar: cerrar,');

/* ---------- Firebase, red y temporizadores simulados ---------- */
const suscripciones = [];     // onSnapshot del doc vivo_estado/actual
const escrituras = [];        // set() sobre vivo_estado/actual
const cortes = { n: 0 };
const registrosPlantilla = { ids: [] };
const fakeFirebase = {
  firestore: Object.assign(function(){
    return {
      collection(nombre){
        return {
          doc(id){
            return {
              onSnapshot(cb, err){
                suscripciones.push({ cb, err, doc: nombre + '/' + id });
                return function(){ cortes.n++; };
              },
              set(datos){ escrituras.push({ doc: nombre + '/' + id, datos }); return Promise.resolve(); },
              get(){
                const jugadores = registrosPlantilla.ids.map((id) => ({ id }));
                return Promise.resolve({ exists: true, data: () => ({ jugadores }) });
              },
            };
          },
        };
      },
    };
  }, { FieldValue: { serverTimestamp(){ return { sentinela: 'serverTimestamp' }; } } }),
};

const peticionesPuente = [];   // cualquier llamada al puente (127.0.0.1:8765) queda aquí
const respuestasPuente = {};
const fetchFalso = async (url) => {
  const ruta = String(url);
  if (ruta.indexOf('8765') >= 0 || ruta.indexOf('127.0.0.1') >= 0) peticionesPuente.push(ruta);
  const clave = Object.keys(respuestasPuente).find((k) => ruta.indexOf(k) >= 0);
  const cuerpo = clave ? respuestasPuente[clave] : null;
  if (cuerpo instanceof Error) throw cuerpo;
  if (cuerpo === null) return { ok: false, status: 404, text: async () => '' };
  return { ok: true, status: 200, text: async () => JSON.stringify(cuerpo) };
};

let AHORA = 1_000_000;
class FechaFalsa extends Date {
  static now(){ return AHORA; }
}

/* Temporizadores: setInterval guarda la función; el test la dispara a mano
   (es el «reloj» del navegador). El sondeo de setTimeout no corre. */
const intervalos = new Map();
let seqIntervalo = 0;

/* Un DOM mínimo: el panel escribe en host.innerHTML y el test lo lee. */
function hostFalso(){
  return {
    innerHTML: '', textContent: '', style: {}, dataset: {}, value: '',
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    addEventListener(){}, removeEventListener(){}, querySelector(){ return null; }, querySelectorAll(){ return []; },
    appendChild(){}, setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    closest(){ return null; }, contains(){ return false; }, focus(){}, click(){}, remove(){}, matches(){ return false; },
  };
}
function docStub(){
  const el = hostFalso;
  return {
    getElementById(){ return null; }, querySelector(){ return null; }, querySelectorAll(){ return []; },
    createElement(){ return el(); }, createTextNode(){ return el(); }, addEventListener(){}, removeEventListener(){},
    documentElement: el(), body: el(), head: el(), activeElement: null,
  };
}

const ctx = {
  console, JSON, Promise, Error, Object, Array, Map, Set, Number, String, Math, Infinity, RegExp,
  Date: FechaFalsa,
  PES5_PLANTILLA,
  firebase: fakeFirebase,
  fetch: fetchFalso,
  document: docStub(),
  localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
  setTimeout(){ return 0; }, clearTimeout(){},
  setInterval(fn){ seqIntervalo++; intervalos.set(seqIntervalo, fn); return seqIntervalo; },
  clearInterval(id){ intervalos.delete(id); },
  requestAnimationFrame(){ return 0; }, cancelAnimationFrame(){},
  addEventListener(){}, removeEventListener(){},
  matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){} }),
  innerWidth: 1200, innerHeight: 800,
  location: { href: 'http://x/mejoras.html', search: '', pathname: '/mejoras.html', hash: '' },
  navigator: { userAgent: 'node', language: 'es' },
  AUTH: { user: null, role: null, teamId: null },
  dbGet: async () => null, dbGetAll: async () => [], dbSubscribe: () => {},
  escHtml: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
  escAttr: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(leerJs('sanitize.js') + '\n', ctx, { filename: 'sanitize.js' });
vm.runInContext(leerJs('pedidos-vivo.js') + '\n', ctx, { filename: 'pedidos-vivo.js' });
vm.runInContext(leerJs('vivo-estado.js') + '\n', ctx, { filename: 'vivo-estado.js' });
vm.runInContext(fuenteProbe, ctx, { filename: 'formacion-vivo.js' });
const FV = vm.runInContext('FORMACION_VIVO', ctx);
const PV = vm.runInContext('PEDIDOS_VIVO', ctx);
const VE = vm.runInContext('VIVO_ESTADO', ctx);
const V = FV.__t;
assert.ok(V && V.consultar, 'la exportación de prueba está disponible');

/* ---------- datos ---------- */
function casillas(base){
  return Array.from({ length: 11 }, (_, i) => ({
    casilla: i, indice: i, id: base + i, prof: 10 + i, lat: 20 + i * 2,
    pos: i === 0 ? 'PT' : 'CT', codigo: i === 0 ? 0 : 1, flechas: ['4'], act: 1, mark: 0, rival: null,
  }));
}
function lectura(){
  const ids = Array.from({ length: 32 }, (_, i) => 20 + i);
  return {
    ok: true,
    estado: { partidoCargado: true, alineacionAbierta: true, puedeEscribir: true },
    equipos: [
      { lado: 'local', ids: ids.slice(), orden: ids.map((_, i) => i), slots: casillas(20), cabecera: { capitan: 21 } },
      { lado: 'visitante', ids: ids.map((v) => v + 100), orden: ids.map((_, i) => i), slots: casillas(120), cabecera: { capitan: 121 } },
    ],
  };
}
const ESTADO_VIVO = { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true, puedeEscribir: true } };
registrosPlantilla.ids = Array.from({ length: 11 }, (_, i) => 20 + i);   // el presidente es el local

/* Hora del servidor simulada: `actualizadoEn` con toMillis, como un Timestamp. */
let SEQ_HORA = 10_000;
const horaFalsa = (ms) => ({ toMillis: () => ms });
const nuevaHora = () => horaFalsa(++SEQ_HORA);

function publicar(over){
  const cod = VE.codificar(ESTADO_VIVO.estado, lectura(), PV.firmaBase);
  return Object.assign({
    estadoJson: cod.estadoJson, lecturaJson: cod.lecturaJson, firmas: cod.firmas,
    publicadoPor: 'admin1', actualizadoEn: nuevaHora(),
  }, over || {});
}
/* Entrega un snapshot del doc publicado a los listeners abiertos. `meta` dice si
   viene de la caché (fromCache: true) o del servidor (por defecto). */
function entregar(data, meta){
  const subs = suscripciones.filter((s) => s.doc === 'vivo_estado/actual');
  assert.ok(subs.length >= 1, 'hay un listener del doc publicado');
  const m = { fromCache: !!(meta && meta.fromCache) };
  subs.forEach((s) => s.cb({ exists: data !== null, data: () => data, metadata: m }));
}
/* Latido: el admin escribe otra vez (actualizadoEn nuevo) con el mismo contenido. */
const latido = () => entregar(publicar());
/* Dispara los temporizadores registrados (el «reloj» del navegador). */
function tick(){ for (const fn of Array.from(intervalos.values())) fn(); }
const esperar = () => new Promise((r) => setImmediate(r));
async function asentar(){ for (let i = 0; i < 6; i++) await esperar(); }

/* Lo que ve el presidente en la pantalla (el HTML del panel pintado). */
function pantalla(){ return V.D.host ? String(V.D.host.innerHTML) : ''; }
const enviarHabilitado = () => /data-onclick="fvEnviar\(\)">/.test(pantalla());
const enviarBloqueado = () => /data-onclick="fvEnviar\(\)" disabled>/.test(pantalla());

function reiniciarEstado(rol){
  V.pararRemoto();
  suscripciones.length = 0;
  escrituras.length = 0;
  cortes.n = 0;
  peticionesPuente.length = 0;
  for (const k of Object.keys(respuestasPuente)) delete respuestasPuente[k];
  ctx.AUTH.role = rol;
  ctx.AUTH.user = rol === 'admin' ? { uid: 'admin1' } : { uid: 'pres5' };
  ctx.AUTH.teamId = rol === 'admin' ? null : '5';
  V.D.fuente = 'vivo';
  V.D.abierto = true;
  V.D.inline = true;
  V.D.host = hostFalso();
  V.D.conexion = 'iniciando';
  V.D.error = null;
  V.D.equipos = {}; V.D.mio = null; V.D.lectura = null; V.D.lecturaCruda = null; V.D.firmasPublicadas = null;
  V.D.order = []; V.D.sent = []; V.D.msg = null; V.D.aplicando = false; V.D.registrosPropios = new Set();
  V.D.estadoCrudo = null; V.D.st = null; V.D.firma = null; V.D.fallos = 0; V.D.pedido = null;
  V.D.ladoMio = 'local'; V.D.salidos = [];
  AHORA = 1_000_000;
}
/* Un cambio en la cola: así el pedido tiene algo que enviar y el botón Enviar
   aparece (se repinta para que lo que ve el test sea lo de la cola). */
function cambioEnCola(){
  V.D.order = [{ txt: 'Cambio de prueba', ops: [{ op: 'mover', casilla: 1 }], clave: 'mover:1' }];
  V.pintar();
}

(async function(){
  // ---------- 1. Presidente sin publicación todavía ----------
  reiniciarEstado('president');
  V.arrancarRemoto();
  assert.equal(suscripciones.length, 1, 'al entrar, el presidente abre un solo listener del doc publicado');
  assert.equal(suscripciones[0].doc, 'vivo_estado/actual');
  assert.equal(intervalos.size, 1, 'y un temporizador que vigila la frescura');
  await V.consultar(true);
  assert.equal(V.D.conexion, 'sin-conexion', 'sin publicación no hay alineación');
  assert.match(V.D.error, /Esperando la alineación/, 'el aviso no habla del puente');
  assert.equal(peticionesPuente.length, 0, 'el presidente nunca llama al puente');

  // ---------- 2. FV25B · Doc viejo al abrir: «Esperando a Luis…», no «Actualizado» ----------
  // El primer snapshot del servidor trae un actualizadoEn de hace horas: el
  // presidente todavía no tiene un latido fresco, así que no puede enviar.
  // (La cola se llena después de la primera lectura: con cambios pendientes el
  // presidente aplaza la relectura, que es lo esperado.)
  entregar(publicar({ actualizadoEn: horaFalsa(500) }));
  await asentar();
  await V.consultar(false);
  assert.equal(V.D.conexion, 'ok', 'el contenido publicado se ve');
  cambioEnCola();
  assert.equal(V.vivoDesactualizada(), true, 'el primer snapshot no cuenta como fresco');
  assert.equal(V.REMOTO.latidoEn, 0, 'sin latido fresco no hay edad');
  assert.match(pantalla(), /Esperando a Luis/, 'la pantalla dice que se espera a Luis');
  assert.doesNotMatch(pantalla(), /Actualizado hace/, 'no se muestra como fresco');
  assert.equal(enviarBloqueado(), true, 'Enviar queda bloqueado');
  // Pasan 22 s sin otro evento: solo el temporizador. Sigue esperando.
  AHORA += 22000;
  tick();
  await asentar();
  assert.match(pantalla(), /Esperando a Luis/, 'a los 22 s sigue «Esperando a Luis…»');
  assert.doesNotMatch(pantalla(), /Actualizado hace 22 s/, 'nunca cuenta el doc viejo como fresco');
  // Un snapshot de caché no cuenta, aunque traiga una hora distinta.
  entregar(publicar({ actualizadoEn: horaFalsa(501) }), { fromCache: true });
  await asentar();
  assert.equal(V.vivoDesactualizada(), true, 'un snapshot de caché no es fresco');
  // Un snapshot del servidor con la misma hora que el anterior tampoco.
  entregar(publicar({ actualizadoEn: horaFalsa(500) }));
  await asentar();
  assert.equal(V.vivoDesactualizada(), true, 'misma hora del servidor: no es un latido nuevo');
  // Con un latido real del servidor (hora nueva) ya hay lectura fresca.
  AHORA += 1000;
  entregar(publicar({ actualizadoEn: horaFalsa(600) }));
  await asentar();
  assert.equal(V.vivoDesactualizada(), false, 'el segundo snapshot del servidor con hora nueva es fresco');
  assert.equal(V.REMOTO.latidoEn, AHORA, 'la edad se cuenta desde ese latido local');
  assert.match(pantalla(), /Actualizado hace 0 s/, 'la pantalla pasa a «Actualizado hace»');
  assert.equal(enviarHabilitado(), true, 'con latido fresco se puede enviar');
  assert.equal(peticionesPuente.length, 0, 'sin tocar el puente');

  // ---------- 3. Con latido fresco: la cancha y el botón se encienden ----------
  assert.equal(V.D.mio && V.D.mio.lado, 'local', 'su equipo es el local');
  assert.ok(V.D.equipos.local && V.D.equipos.visitante, 'los dos equipos quedan cargados (solo lectura del rival)');
  assert.equal(V.estadoBotonAhora().conectado, true, 'el botón «En vivo» queda encendido para el presidente');
  assert.equal(JSON.stringify(V.D.firmasPublicadas), JSON.stringify(publicar().firmas), 'firmas publicadas guardadas junto con la lectura');

  // ---------- 4. El botón de la fuente defecto también lee la publicación ----------
  V.D.fuente = 'defecto';
  await V.consultarBoton(true);
  assert.equal(peticionesPuente.length, 0, 'el botón de defecto tampoco llama al puente');
  assert.equal(V.estadoBotonAhora().conectado, true, 'el botón de defecto se enciende con la publicación');
  V.D.fuente = 'vivo';

  // ---------- 5. Pedido: usa la firma publicada, no la calculada ----------
  const enviados = [];
  PV.enviar = async (doc) => { enviados.push(doc); return 'pedido-1'; };
  // Con cambios pendientes la relectura se aplaza (lo que ve el presidente no
  // cambia hasta que envíe o restablezca): se vacía la cola antes de publicar.
  V.D.order = []; V.D.sent = [];
  entregar(publicar({ firmas: { local: 'v1:publicada', visitante: 'v1:otra' } }));
  await asentar();
  assert.equal(V.D.firmasPublicadas.local, 'v1:publicada', 'la firma es la publicada junto con la lectura');
  cambioEnCola();
  await V.enviar();
  assert.equal(enviados.length, 1, 'el presidente envía el pedido a Luis');
  assert.equal(enviados[0].base, 'v1:publicada', 'el pedido lleva la firma publicada');
  assert.equal(enviados[0].lado, 'local');
  assert.equal(peticionesPuente.length, 0, 'enviar no llama al puente');

  // ---------- 6. FV25B/LECT2 · 45 s sin latido: chip y Enviar bloqueado, solo por el temporizador ----------
  V.D.pedido = null;   // Luis ya respondió el pedido anterior (si no, la cola sigue bloqueada)
  latido();            // latido fresco a la hora AHORA
  await asentar();
  cambioEnCola();
  AHORA += 3000;
  tick();              // refresca la edad; no hay cambio de frescura
  await asentar();
  assert.equal(enviarHabilitado(), true, 'con latido reciente Enviar sigue disponible');
  // 46 s sin latido. Ningún evento nuevo: SOLO el temporizador.
  AHORA += 46000;
  assert.doesNotMatch(pantalla(), /fv-lectura-vieja/, 'antes del temporizador la pantalla no cambió');
  tick();
  await asentar();
  assert.equal(V.vivoDesactualizada(), true, 'a los 46 s sin latido la lectura está desactualizada');
  assert.match(pantalla(), /fv-lectura-vieja">Lectura desactualizada/, 'aparece el chip sin otro evento');
  assert.equal(enviarBloqueado(), true, 'y Enviar queda bloqueado sin otro evento');
  // Enviar, aunque se pulse, no envía nada.
  enviados.length = 0;
  await V.enviar();
  assert.equal(enviados.length, 0, 'con la lectura desactualizada no se envía');
  assert.match(V.D.msg.t, /Lectura desactualizada/, 'el presidente ve el motivo');
  // Un latido nuevo vuelve a dejar Enviar disponible, sin repintar a mano.
  latido();
  await asentar();
  assert.equal(V.vivoDesactualizada(), false, 'el latido vuelve a poner la lectura al día');
  assert.doesNotMatch(pantalla(), /fv-lectura-vieja/, 'el chip se quita');
  assert.equal(enviarHabilitado(), true, 'Enviar vuelve a estar disponible');
  await V.enviar();
  assert.equal(enviados.length, 1, 'con la lectura al día sí se envía');
  V.D.pedido = null;

  // ---------- 7. Salir de la pantalla corta el listener y el temporizador ----------
  V.cerrar();
  assert.equal(cortes.n >= 1, true, 'al salir se corta el listener');
  assert.equal(V.REMOTO.latidoEn, 0, 'y se limpia la lectura publicada');
  assert.equal(V.REMOTO.recibido, false, 'sin snapshots guardados');
  assert.equal(intervalos.size, 0, 'y se para el temporizador');
  V.arrancarRemoto();
  V.arrancarRemoto();
  assert.equal(suscripciones.filter((s) => s.doc === 'vivo_estado/actual').length, 2, 'al volver a entrar se abre un listener nuevo (no se duplican)');
  assert.equal(intervalos.size, 1, 'y un solo temporizador');
  V.pararRemoto();
  assert.equal(intervalos.size, 0);

  // ---------- 8. Admin: lee el puente y publica lo que leyó ----------
  reiniciarEstado('admin');
  respuestasPuente['/estado'] = ESTADO_VIVO;
  respuestasPuente['/leer?lado=ambos'] = lectura();
  await V.consultar(true);
  assert.equal(V.D.conexion, 'ok', 'el admin lee el puente');
  await asentar();
  assert.equal(peticionesPuente.filter((u) => u.indexOf('/estado') >= 0).length, 1, 'el admin sí usa el puente');
  assert.equal(suscripciones.filter((s) => s.doc === 'vivo_estado/actual').length, 0, 'el admin no escucha la publicación');
  assert.equal(escrituras.length, 1, 'el admin publica lo que leyó');
  assert.equal(escrituras[0].doc, 'vivo_estado/actual');
  assert.equal(escrituras[0].datos.publicadoPor, 'admin1', 'queda a nombre del admin');
  assert.equal(typeof escrituras[0].datos.estadoJson, 'string');
  assert.ok(JSON.parse(escrituras[0].datos.lecturaJson).equipos.length === 2, 'la lectura publicada trae los dos equipos');
  assert.equal(escrituras[0].datos.firmas.local, PV.firmaBase(lectura(), 'local'), 'con la firma de su lado');

  // ---------- 9. Admin con el puente caído: no publica (el presidente verá «desactualizada») ----------
  escrituras.length = 0;
  respuestasPuente['/estado'] = new Error('sin respuesta');
  AHORA += 3000;
  await V.consultar(false);
  await asentar();
  assert.equal(V.D.conexion, 'sin-conexion');
  assert.equal(escrituras.length, 0, 'sin puente no se publica nada');

  // ---------- 10. Admin: el juego cerrado se publica sin lectura y fase sin-partido ----------
  respuestasPuente['/estado'] = { ok: true, juego: false };
  delete respuestasPuente['/leer?lado=ambos'];
  V.D.abierto = true;
  AHORA += 3000;   // respeta la separación mínima de 2 s entre escrituras
  await V.consultar(false);
  await asentar();
  assert.equal(escrituras.length, 1, 'juego cerrado se publica');
  assert.equal(escrituras[0].datos.lecturaJson, null);
  assert.equal(escrituras[0].datos.fase, 'sin-partido', 'sin partido lleva fase sin-partido');
  assert.equal(JSON.parse(escrituras[0].datos.estadoJson).juego, false);

  // ---------- 11. Nunca el puente en el flujo del presidente ----------
  reiniciarEstado('president');
  V.arrancarRemoto();
  entregar(publicar({ actualizadoEn: horaFalsa(700) }));
  await asentar();
  entregar(publicar({ actualizadoEn: horaFalsa(701) }));
  await asentar();
  await V.consultar(false);
  cambioEnCola();
  await V.enviar();
  assert.equal(peticionesPuente.length, 0, 'en todo el flujo del presidente, cero llamadas al puente');

  V.pararRemoto();
  console.log('test-vivo-presidente: OK (doc viejo → esperando; 45 s sin latido → chip y Enviar bloqueados sin otro evento; lectura publicada; pedido con firma publicada; ciclo de vida; admin publica)');
})().catch((e) => { console.error(e); process.exit(1); });
