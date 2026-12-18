/* FV25 — lectura publicada: cuándo escribe el publicador del admin, cómo se
   codifica el cuerpo de /estado y /leer y cómo lo decodifica el presidente.
   Sin navegador ni Firestore: el SDK se simula con un objeto que registra.

   node tools/test-vivo-estado.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leerJs = (nombre) => fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', nombre), 'utf8');

/* Firebase simulado: registra las escrituras y expone el doc que escucha. */
const escrituras = [];
let suscriptores = [];
let cortes = 0;
const fakeFirebase = {
  firestore: Object.assign(function(){
    return {
      collection(){ return { doc(){ return {
        set(datos){ escrituras.push(datos); return Promise.resolve(); },
        onSnapshot(cb){ suscriptores.push(cb); return function(){ cortes++; }; },
      }; } }; },
    };
  }, { FieldValue: { serverTimestamp(){ return { sentinela: 'serverTimestamp' }; } } }),
};

const ctx = vm.createContext({
  console, Date, JSON, Promise, Error, Object, Infinity, Array, String, Number, Math,
  firebase: fakeFirebase,
});
vm.runInContext(leerJs('pedidos-vivo.js') + '\n', ctx);
vm.runInContext(leerJs('vivo-estado.js') + '\n', ctx);
const PV = vm.runInContext('PEDIDOS_VIVO', ctx);
const VE = vm.runInContext('VIVO_ESTADO', ctx);

/* Lectura con la forma de /leer (dos equipos, 11 casillas cada uno). */
function casillas(base){
  return Array.from({ length: 11 }, (_, i) => ({
    casilla: i, indice: i, id: base + i, prof: 10 + i, lat: 20 + i * 2,
    pos: i === 0 ? 'PT' : 'CT', codigo: i === 0 ? 0 : 1, flechas: ['4'], act: 1, mark: 0, rival: null,
  }));
}
function lectura(marca){
  const ids = Array.from({ length: 32 }, (_, i) => 20 + i);
  return {
    estado: { partidoCargado: true, alineacionAbierta: true, minuto: marca },
    equipos: [
      { lado: 'local', ids: ids.slice(), orden: ids.map((_, i) => i), slots: casillas(20), cabecera: { capitan: 21 } },
      { lado: 'visitante', ids: ids.map(v => v + 100), orden: ids.map((_, i) => i), slots: casillas(120), cabecera: { capitan: 121 } },
    ],
  };
}
const ESTADO = { partidoCargado: true, alineacionAbierta: true, puedeEscribir: true };

/* ---------- codificación ---------- */

{
  const L = lectura(0);
  const cod = VE.codificar(ESTADO, L, PV.firmaBase);
  assert.equal(typeof cod.estadoJson, 'string', 'el estado se guarda como texto');
  assert.equal(typeof cod.lecturaJson, 'string', 'la lectura se guarda como texto (sin arreglos anidados en Firestore)');
  assert.deepEqual(Object.keys(cod.firmas).sort(), ['local', 'visitante'], 'publica la firma de los dos lados');
  assert.equal(cod.firmas.local, PV.firmaBase(L, 'local'), 'la firma publicada es la de PEDIDOS_VIVO');
  assert.equal(cod.firmas.visitante, PV.firmaBase(L, 'visitante'));

  const sinLectura = VE.codificar({ juego: false }, null, PV.firmaBase);
  assert.equal(sinLectura.lecturaJson, null, 'sin lectura (juego cerrado) la lectura va en null');
  assert.equal(Object.keys(sinLectura.firmas).length, 0, 'sin lectura no hay firmas');

  assert.equal(VE.codificar(ESTADO, { equipos: [{ lado: 'local', ids: [1] }] }, PV.firmaBase).firmas.visitante, undefined,
    'un lado que no viene en la lectura no tiene firma');

  const enorme = { equipos: [], relleno: 'x'.repeat(900001) };
  assert.equal(VE.codificar(ESTADO, enorme, PV.firmaBase), null, 'una lectura de más de 900 KB no se publica');
}

/* ---------- decodificación ---------- */

{
  const L = lectura(7);
  const cod = VE.codificar(ESTADO, L, PV.firmaBase);
  const dec = VE.decodificar({ ...cod, actualizadoEn: { sentinela: 'x' } });
  // Los objetos nacen en el contexto vm: se comparan como JSON.
  assert.equal(JSON.stringify(dec.estado), JSON.stringify(ESTADO), 'el presidente recupera el estado');
  assert.equal(JSON.stringify(dec.lectura), JSON.stringify(L), 'el presidente recupera la lectura exacta');
  assert.equal(JSON.stringify(dec.firmas), JSON.stringify(cod.firmas), 'y las firmas publicadas');
  assert.equal(VE.decodificar(null), null, 'sin doc no hay lectura');
  assert.equal(VE.decodificar({ estadoJson: '{roto' }), null, 'un JSON roto no se decodifica');
  assert.equal(VE.decodificar({ estadoJson: 'null' }), null, 'un estado vacío no sirve');
  const sinLectura = VE.decodificar({ estadoJson: '{"juego":false}', lecturaJson: null, firmas: {} });
  assert.equal(sinLectura.lectura, null, 'juego cerrado: sin lectura');
  assert.ok(sinLectura.clave, 'la clave existe también sin lectura');
}

/* La clave cambia solo con el contenido (el latido no la cambia). */
{
  const a = VE.decodificar(VE.codificar(ESTADO, lectura(1), PV.firmaBase));
  const b = VE.decodificar(VE.codificar(ESTADO, lectura(1), PV.firmaBase));
  const c = VE.decodificar(VE.codificar(ESTADO, lectura(2), PV.firmaBase));
  assert.equal(a.clave, b.clave, 'mismo contenido, misma clave');
  assert.notEqual(a.clave, c.clave, 'cambia el contenido, cambia la clave');
}

/* ---------- publicador: cuándo escribe ---------- */

function nuevo(opciones){
  const o = opciones || {};
  let t = 0;
  let uid = 'admin1';
  const escritos = [];
  const pendientes = [];
  const io = {
    ahora: () => t,
    uid: () => uid,
    firmaBase: PV.firmaBase,
    escribir: (datos) => {
      escritos.push(datos);
      if (o.fallar) return Promise.reject(new Error('sin conexión'));
      if (o.colgar){ return new Promise((_, rej) => pendientes.push(rej)); }
      return Promise.resolve();
    },
  };
  return {
    p: VE.crearPublicador(io),
    escritos,
    pendientes,
    avanzar(ms){ t += ms; },
    fijar(v){ t = v; },
    sinSesion(){ uid = null; },
    conSesion(v){ uid = v; },
  };
}
async function turno(){ await new Promise(r => setImmediate(r)); }

(async function(){
  // Primera vez: escribe, con el publicador del admin como autor.
  {
    const h = nuevo();
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'cambio', 'la primera lectura se publica');
    await h.p.esperar();
    assert.equal(h.escritos.length, 1, 'una escritura');
    assert.equal(h.escritos[0].publicadoPor, 'admin1', 'queda a nombre del admin');
    assert.equal(typeof h.escritos[0].estadoJson, 'string');
    assert.equal(h.p.error(), null);
  }

  // Sin cambios, dentro del latido: no escribe. LECT2: el latido es cada 15 s.
  {
    const h = nuevo();
    assert.equal(VE.LATIDO_MS, 15000, 'latido cada 15 s');
    assert.equal(VE.SIN_LATIDO_MS, 45000, 'lectura desactualizada a los 45 s');
    h.p.ver(ESTADO, lectura(0)); await h.p.esperar();
    h.avanzar(5000);
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'espera', 'a los 5 s todavía no toca latido');
    h.avanzar(10000);   // 15 s desde la última escritura
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'latido', 'a los 15 s escribe un latido aunque no haya cambios');
    await h.p.esperar();
    assert.equal(h.escritos.length, 2);
    assert.equal(h.escritos[1].fase, 'en-vivo', 'con partido la fase es en-vivo');
  }

  // Cambio con la escritura anterior hace menos de 2 s: espera; con 2 s, escribe.
  {
    const h = nuevo();
    h.p.ver(ESTADO, lectura(0)); await h.p.esperar();
    h.avanzar(1500);
    assert.equal(h.p.ver(ESTADO, lectura(1)), 'espera', 'no más de una escritura cada 2 s');
    h.avanzar(500);
    assert.equal(h.p.ver(ESTADO, lectura(1)), 'cambio', 'a los 2 s publica el cambio');
    await h.p.esperar();
    assert.equal(h.escritos.length, 2);
    assert.equal(h.escritos[1].lecturaJson, JSON.stringify(lectura(1)), 'publica el estado actual');
  }

  // Una sola escritura en vuelo: si Firestore no confirma, no se acumulan.
  {
    const h = nuevo({ colgar: true });
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'cambio');
    h.avanzar(10000);
    assert.equal(h.p.ver(ESTADO, lectura(5)), 'ocupado', 'mientras no confirma no escribe otra');
    assert.equal(h.p.ver(ESTADO, lectura(6)), 'ocupado');
    await turno();   // la escritura sale en una microtarea
    assert.equal(h.escritos.length, 1, 'sin conexión queda una sola escritura pendiente');
  }

  // Si falla, no se da por publicado: el siguiente sondeo vuelve a intentar.
  {
    const h = nuevo({ fallar: true });
    h.p.ver(ESTADO, lectura(0)); await h.p.esperar();
    assert.ok(h.p.error(), 'el error queda registrado');
    h.avanzar(2000);
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'cambio', 'no contó como publicado: reintenta');
    await h.p.esperar();
    assert.equal(h.escritos.length, 2);
  }

  // Sin sesión del admin no se escribe (las reglas exigen publicadoPor == uid).
  {
    const h = nuevo();
    h.sinSesion();
    assert.equal(h.p.ver(ESTADO, lectura(0)), 'sin-sesion');
    assert.equal(h.escritos.length, 0);
  }

  // Demasiado grande: no se publica.
  {
    const h = nuevo();
    const grande = { equipos: [], relleno: 'x'.repeat(900001) };
    assert.equal(h.p.ver(ESTADO, grande), 'demasiado-grande');
    assert.equal(h.escritos.length, 0);
  }

  // Juego cerrado: se publica una vez fase sin-partido y después NO hay latido.
  {
    const h = nuevo();
    assert.equal(h.p.ver({ juego: false }, null), 'cambio');
    await h.p.esperar();
    assert.equal(h.escritos[0].lecturaJson, null);
    assert.equal(Object.keys(h.escritos[0].firmas).length, 0);
    assert.equal(h.escritos[0].fase, 'sin-partido', 'sin partido lleva fase sin-partido');
    h.avanzar(60000);
    assert.equal(h.p.ver({ juego: false }, null), 'espera', 'sin partido no manda latidos');
    assert.equal(h.escritos.length, 1);
    // Un cambio de estado sí se publica (respetando el mínimo de 2 s).
    assert.equal(h.p.ver({ juego: false, motivo: 'menu' }, null), 'cambio', 'el cambio de estado se publica una vez');
    await h.p.esperar();
    assert.equal(h.escritos.length, 2);
    h.avanzar(60000);
    assert.equal(h.p.ver({ juego: false, motivo: 'menu' }, null), 'espera');
    assert.equal(h.escritos.length, 2);
  }

  // LECT2: al cerrar de forma normal se publica una sola vez fase:'desconectado'.
  {
    const h = nuevo();
    h.p.ver(ESTADO, lectura(0)); await h.p.esperar();
    assert.equal(await h.p.desconectar(), true, 'desconectar publica');
    assert.equal(h.escritos.length, 2);
    assert.equal(h.escritos[1].fase, 'desconectado');
    assert.equal(await h.p.desconectar(), false, 'no se duplica una vez enviado');
    await h.p.esperar();
    assert.equal(h.escritos.length, 2, 'una sola escritura de desconectado');
  }

  // Escritura con el SDK simulado: lleva la hora del servidor (actualizadoEn).
  {
    const antes = escrituras.length;
    await VE.escribir({ estadoJson: '{}', lecturaJson: null, firmas: {}, publicadoPor: 'admin1' });
    const ultimo = escrituras[escrituras.length - 1];
    assert.equal(escrituras.length, antes + 1);
    assert.equal(JSON.stringify(ultimo.actualizadoEn), JSON.stringify({ sentinela: 'serverTimestamp' }), 'la hora la pone el servidor');
    assert.equal(ultimo.publicadoPor, 'admin1');
  }

  // Suscripción: entrega los datos del doc y corta el listener.
  {
    suscriptores = [];
    const recibidos = [];
    const metas = [];
    const stop = VE.suscribir((d, m) => { recibidos.push(d); metas.push(m); });
    assert.equal(suscriptores.length, 1, 'un solo listener');
    suscriptores[0]({ exists: true, data: () => ({ estadoJson: '{}' }), metadata: { fromCache: true } });
    suscriptores[0]({ exists: true, data: () => ({ estadoJson: '{}' }), metadata: { fromCache: false } });
    suscriptores[0]({ exists: false, data: () => undefined, metadata: { fromCache: false } });
    assert.equal(JSON.stringify(recibidos), JSON.stringify([{ estadoJson: '{}' }, { estadoJson: '{}' }, null]), 'sin doc entrega null');
    assert.deepEqual(metas.map((m) => m.fromCache), [true, false, false], 'el listener dice si el snapshot viene de la caché');

  // La clave de la hora del servidor: Timestamp, fecha o texto; sin hora, null.
  assert.equal(VE.claveHora({ toMillis: () => 1234 }), '1234', 'Timestamp: sus milisegundos');
  assert.equal(VE.claveHora(new Date(99)), '99', 'Date: sus milisegundos');
  assert.equal(VE.claveHora('abc'), 'abc', 'texto: tal cual');
  assert.equal(VE.claveHora(null), null, 'sin hora (escritura local pendiente) no hay clave');
  assert.equal(VE.claveHora(undefined), null);
    stop();
    assert.equal(cortes, 1, 'cortar la suscripción libera el listener');
  }

  console.log('test-vivo-estado: OK (codificación, decodificación, publicador y SDK simulado)');
})().catch((e) => { console.error(e); process.exit(1); });
