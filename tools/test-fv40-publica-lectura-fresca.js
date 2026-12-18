/* FV40 — la publicación del admin trae la lectura nueva cuando cambia la huella.
   1. Admin: si la huella de /estado no coincide con la de la lectura que se publica,
      pide /leer una sola vez (aunque haya dos sondeos con la lectura en vuelo) y
      publica esa lectura. El panel del admin (equipos, huellaLectura, aviso) no cambia.
   2. Admin con la huella igual: no pide /leer.
   3. Presidente: Recargar con la publicación vieja deja el aviso «Esperando…» y
      releerPendiente; con la publicación nueva, el siguiente consultar relee y el aviso se apaga.
   4. Presidente: Recargar con la publicación fresca apaga el aviso y dice «recargada».

   Usa funciones reales de formacion-vivo.js con stubs de red (pedirJson, pedirFuente) y de DOM.

   node tools/test-fv40-publica-lectura-fresca.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');

/* Función de nivel superior: desde `function nombre(` (o `async function`) hasta el `}` de columna 0. */
function bloque(inicio){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + 3);
}
const linea = (inicio) => {
  const l = vivo.split('\n').find((x) => x.indexOf(inicio) === 0);
  assert.ok(l, 'existe la línea ' + inicio);
  return l;
};

const codigo = [
  linea('let PUBLICADOR = null;'),
  linea('let _consultando = false;'),
  linea('let _lecturaPublicarEnVuelo = false;'),
  linea('function claveEstado('),   // una sola línea
  bloque('function huellasCoinciden('),
  bloque('function pedirLecturaPublicar('),
  bloque('function comprobarHuella('),
  bloque('function avisoCambioHTML('),
  bloque('async function fvRecargarCambio('),
  bloque('function publicarVivo('),
  bloque('async function consultar('),
  bloque('async function leer('),
  linea('function usaLecturaPublicada('),   // una sola línea
].join('\n');

const HUELLA_VIEJA = { local: '8f8a8456', visitante: 'b1b1b1b1' };
const HUELLA_NUEVA = { local: 'd6a4a154', visitante: 'b1b1b1b1' };

/* Estado de la prueba: lo que devuelven el puente (admin) y la publicación (presidente). */
let llamadas = [];
let publicados = [];
let mensajes = [];
let pendientesJson = [];
let puente = null;      // { estado, lectura } que devuelve el puente al admin
let remoto = null;      // { estado, lectura, version } publicado en Firestore
let esAdminRol = true;

function montar(){
  llamadas = []; publicados = []; mensajes = []; pendientesJson = [];
  puente = { estado: { ok: true, juego: true, estado: { partidoEmpezado: false, partidoCargado: true, alineacionAbierta: false }, huella: HUELLA_NUEVA },
    lectura: { ok: true, juego: true, estado: { partidoCargado: true }, equipos: [{ lado: 'local', ids: [1] }], huella: HUELLA_VIEJA } };
  remoto = { estado: { ok: true, juego: true, estado: { partidoEmpezado: false, partidoCargado: true }, huella: HUELLA_VIEJA },
    lectura: { ok: true, juego: true, estado: { partidoCargado: true }, equipos: [{ lado: 'local', ids: [1] }], huella: HUELLA_VIEJA },
    version: 1 };
  const D = {
    abierto: true, conexion: 'ok', fallos: 0, error: null, firma: '', mio: { ids: [1] }, equipos: { local: { lado: 'local', ids: [1] } },
    lectura: null, lecturaCruda: null, lecturaPublicar: null, estadoCrudo: null, huellaLectura: null, avisoCambio: false,
    esperandoPublicacion: false, releerPendiente: false, relecturaPropia: false, aplicando: false, pedido: null,
    order: [], sent: [], st: null, msg: null, registrosPropios: new Set(), firmasPublicadas: null, salidos: [],
  };
  const ctx = {
    D,
    console,
    // Rol y red
    esAdmin: () => esAdminRol,
    esPresidente: () => !esAdminRol,
    esDefecto: () => false,
    esProgramado: () => false,
    esBaseDefecto: () => false,
    pedirJson: (ruta) => { llamadas.push(ruta); return new Promise((ok, fail) => pendientesJson.push({ ruta, ok, fail })); },
    pedirFuente: (ruta) => {
      llamadas.push('fuente:' + ruta);
      if (!esAdminRol){
        if (ruta === '/estado') return Promise.resolve(remoto.estado);
        return Promise.resolve(remoto.lectura);
      }
      return Promise.resolve(ruta === '/estado' ? puente.estado : puente.lectura);
    },
    REMOTO: null,
    // Publicador (solo sirve para ver qué lectura se publica)
    VIVO_ESTADO: {
      crearPublicador: () => ({ ver: (estado, lectura) => { publicados.push({ estado, lectura }); } }),
      escribir: () => {},
    },
    pedidosApi: () => null,
    sesionActual: () => ({ uid: 'u1' }),
    // Estado del panel y utilidades de pantalla
    partidoActivo: () => true,
    hayPartido: () => true,
    puedeEditar: () => true,
    puedeEscribir: () => true,
    olvidarEquipos: () => { D.equipos = {}; },
    modeloDe: (eq) => ({ lado: eq.lado, ids: eq.ids }),
    conservarBandasBase: () => {},
    asignarLados: () => {},
    cargarRegistrosPropios: async () => {},
    focoEnCampo: () => false,
    refrescarEdad: () => {},
    aplicar: async () => {},
    pintar: () => {},
    msg: (t, w) => { mensajes.push({ t: String(t), w: !!w }); },
    pistaReconectar: () => 'reintenta',
    vivoDesactualizada: () => false,
    consultarBoton: async () => {},
    avisoCambioHTML: null,
    ICONO: { recargar: '<svg></svg>' },
    esc: (x) => String(x),
    MS_SONDEO: 1000,
  };
  ctx.REMOTO = remoto;
  vm.createContext(ctx);
  vm.runInContext(codigo + '\nthis.T = { D, consultar, leer, fvRecargarCambio, pedirLecturaPublicar, avisoCambioHTML, publicarVivo, usaLecturaPublicada };',
    ctx, { filename: 'formacion-vivo.js (bloques FV40)' });
  ctx.D = D;
  return ctx;
}

const esperar = () => new Promise((r) => setImmediate(r));
async function resolverPendiente(indice, datos){
  const p = pendientesJson[indice];
  p.ok(datos);
  await esperar(); await esperar();
}

(async () => {
  // 1 · Admin: huella distinta → una sola petición /leer aunque haya dos sondeos.
  {
    const ctx = montar(); esAdminRol = true;
    const T = ctx.T, D = ctx.D;
    D.lecturaCruda = puente.lectura; D.lecturaPublicar = puente.lectura; D.huellaLectura = puente.lectura.huella;
    D.equipos = { local: { lado: 'local', ids: [1] } };
    D.firma = JSON.stringify(puente.estado.estado);   // el estado no cambió: no hay relectura del panel
    const equiposAntes = D.equipos, huellaAntes = D.huellaLectura, lecturaCrudaAntes = D.lecturaCruda;
    D.avisoCambio = false;
    // El puente trae la huella nueva: el panel del admin se avisa.
    await T.consultar(false);
    assert.equal(D.avisoCambio, true, 'el admin sigue viendo el aviso (FV38)');
    const peticiones = () => llamadas.filter((l) => l === '/leer?lado=ambos').length;
    assert.equal(peticiones(), 1, 'se pide /leer una vez');
    // Dos sondeos más con la lectura todavía en vuelo: no se pide otra.
    await T.consultar(false);
    await T.consultar(false);
    assert.equal(peticiones(), 1, 'con la petición en vuelo no se pide otra');
    // Llega la lectura nueva: se publica sin tocar el panel.
    await resolverPendiente(0, { ok: true, juego: true, estado: { partidoCargado: true }, equipos: [{ lado: 'local', ids: [2] }], huella: HUELLA_NUEVA });
    assert.equal(D.lecturaPublicar.huella.local, HUELLA_NUEVA.local, 'lo que se publica es la lectura nueva');
    assert.ok(publicados.length > 0 && publicados[publicados.length - 1].lectura.huella.local === HUELLA_NUEVA.local,
      'el publicador recibe la lectura nueva');
    assert.equal(D.equipos, equiposAntes, 'D.equipos no cambia');
    assert.equal(D.huellaLectura, huellaAntes, 'D.huellaLectura no cambia');
    assert.equal(D.lecturaCruda, lecturaCrudaAntes, 'D.lecturaCruda no cambia');
    assert.equal(D.avisoCambio, true, 'el aviso del admin sigue encendido');
  }

  // 2 · Admin con la huella igual: no pide /leer.
  {
    const ctx = montar(); esAdminRol = true;
    const T = ctx.T, D = ctx.D;
    puente.estado.huella = HUELLA_VIEJA;
    D.lecturaCruda = puente.lectura; D.lecturaPublicar = puente.lectura; D.huellaLectura = puente.lectura.huella;
    D.firma = JSON.stringify(puente.estado.estado);
    await T.consultar(false);
    assert.equal(llamadas.filter((l) => l === '/leer?lado=ambos').length, 0, 'con la huella igual no se pide /leer');
  }

  // 3 · Presidente: Recargar con la publicación vieja → aviso de espera; luego la nueva lo apaga.
  {
    const ctx = montar(); esAdminRol = false;
    const T = ctx.T, D = ctx.D;
    // El bug: la publicación trae el estado nuevo y la lectura vieja.
    remoto.estado = Object.assign({}, remoto.estado, { huella: HUELLA_NUEVA });
    D.estadoCrudo = remoto.estado;
    D.huellaLectura = HUELLA_VIEJA;
    D.lecturaCruda = remoto.lectura;
    D.avisoCambio = true;
    D.mio = { ids: [1] };
    await T.fvRecargarCambio();
    assert.equal(D.esperandoPublicacion, true, 'la publicación vieja deja la espera');
    assert.equal(D.avisoCambio, true, 'el aviso sigue');
    assert.equal(D.releerPendiente, true, 'releerPendiente queda en true');
    assert.ok(!mensajes.some((m) => /recargada/.test(m.t)), 'no dice «Formación recargada»');
    assert.match(T.avisoCambioHTML(), /Esperando la alineación nueva de Luis…/, 'el aviso muestra la espera');
    // Llega la publicación nueva: el siguiente consultar relee y el aviso se apaga.
    remoto.lectura = { ok: true, juego: true, estado: { partidoCargado: true }, equipos: [{ lado: 'local', ids: [2] }], huella: HUELLA_NUEVA };
    remoto.estado = Object.assign({}, remoto.estado, { huella: HUELLA_NUEVA });
    remoto.version += 1;
    const lecturasAntes = llamadas.filter((l) => l === 'fuente:/leer?lado=ambos').length;
    await T.consultar(false);
    await esperar();
    assert.ok(llamadas.filter((l) => l === 'fuente:/leer?lado=ambos').length > lecturasAntes, 'el siguiente consultar relee');
    assert.equal(D.huellaLectura.local, HUELLA_NUEVA.local, 'el panel muestra la lectura nueva');
    assert.equal(D.avisoCambio, false, 'el aviso se apaga solo');
    assert.equal(D.esperandoPublicacion, false, 'ya no se espera');
  }

  // 4 · Presidente: Recargar con la publicación fresca → «recargada» y aviso apagado.
  {
    const ctx = montar(); esAdminRol = false;
    const T = ctx.T, D = ctx.D;
    remoto.estado = Object.assign({}, remoto.estado, { huella: HUELLA_NUEVA });
    remoto.lectura = Object.assign({}, remoto.lectura, { huella: HUELLA_NUEVA });
    D.estadoCrudo = remoto.estado;
    D.huellaLectura = HUELLA_VIEJA;
    D.avisoCambio = true;
    D.mio = { ids: [1] };
    await T.fvRecargarCambio();
    assert.equal(D.avisoCambio, false, 'con la publicación fresca el aviso se apaga');
    assert.equal(D.esperandoPublicacion, false, 'sin espera');
    assert.ok(mensajes.some((m) => m.t === 'Formación recargada desde el juego.'), 'dice «Formación recargada desde el juego.»');
  }

  console.log('FV40 · test-fv40-publica-lectura-fresca: todo OK');
})().catch((e) => { console.error(e); process.exit(1); });
