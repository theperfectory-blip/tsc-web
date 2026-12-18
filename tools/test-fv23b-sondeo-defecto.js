/* FV23B — la fuente «defecto» no la pisa el sondeo de Mejoras.
   Bug de FV24 visto en el sandbox: con el juego cerrado, «Estrategia» abría la
   fuente defecto y a los ≤5 s el sondeo (ESTRATEGIA_TIMER →
   actualizarEstadoEstrategia → FORMACION_VIVO.sondearEstado) escribía
   D.conexion = 'juego-cerrado' y el panel abierto pasaba a «PES5 está cerrado».
   Con la fuente defecto el sondeo solo puede actualizar el estado del botón,
   guardado aparte: ni D.conexion, ni D.st, ni D.equipos, ni D.mio, ni pintar().

   node tools/test-fv23b-sondeo-defecto.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

const inicio = vivo.indexOf('/* ---------- conexión ----------');
const fin = vivo.indexOf('/* ---------- ciclo de vida ----------');
assert.ok(inicio >= 0 && fin > inicio, 'se encuentra el bloque de conexión');

const modelo = { ids: [20, 21, 22], orden: [0, 1, 2], slots: [{ id: 20 }, { id: 21 }, { id: 22 }] };
const D = {
  abierto: true, fuente: 'defecto', conexion: 'defecto', error: null, fallos: 0,
  st: { partidoCargado: true, alineacionAbierta: true, puedeEscribir: true },
  firma: null, equipos: { local: modelo }, mio: modelo, rival: null,
  order: [], sent: [], msg: null, aplicando: false, autoPausa: false, releerPendiente: false,
  panelConexion: false, lectura: null, registrosPropios: new Set([20, 21, 22]),
};
const pintadas = [];
let olvidadas = 0;
let respuestas = {};
const pedidos = [];

const ctx = {
  D: D,
  BOTON: null,   // se toma del script
  console: console,
  setTimeout: function(){ return 0; }, clearTimeout: function(){}, setInterval: function(){ return 0; }, clearInterval: function(){},
  pintar: function(){ pintadas.push(1); },
  olvidarEquipos: function(){ olvidadas++; },
  pedirJson: async function(ruta){
    pedidos.push(ruta);
    const r = respuestas[ruta] || respuestas['*'];
    if (r instanceof Error) throw r;
    if (typeof r === 'function') return r();
    return r;
  },
  modeloDe: function(eq, lado){ return eq ? { lado: lado, ids: eq.ids || [], cond: null } : null; },
  conservarBandasBase: function(){},
  asignarLados: function(){ D.mio = D.equipos.local || null; },
  esDefecto: function(){ return D.fuente === 'defecto'; },
  esProgramado: function(){ return false; },
  esBaseDefecto: function(){ return D.fuente === 'defecto'; },
  // FV25: el sondeo que se prueba es el del puente (rol admin). El presidente
  // remoto lee la publicación y no pasa por pedirJson.
  esAdmin: function(){ return true; },
  esPresidente: function(){ return true; },
  cargarRegistrosPropios: async function(){},
  focoEnCampo: function(){ return false; },
  hayPartido: function(){ return true; },
  puedeEditar: function(){ return true; },
  puedeEscribir: function(){ return true; },
  aplicar: async function(){},
  estadoBotonDe: function(d){
    const lados = Object.keys((d && d.equipos) || {});
    return {
      conectado: !!(d && d.conexion === 'ok' && d.mio && d.st
        && d.st.partidoCargado !== false && lados.length),
      equipos: lados,
    };
  },
};
vm.createContext(ctx);
/* FV32: consultarBoton usa partidoActivo (función previa al bloque de conexión). */
const inicioActivo = vivo.indexOf('function partidoActivo(st){');
const finActivo = vivo.indexOf('/* Con partido cargado se dibuja', inicioActivo);
assert.ok(inicioActivo >= 0 && finActivo > inicioActivo, 'FV32: se encuentra partidoActivo');
vm.runInContext(vivo.slice(inicioActivo, finActivo) + '\n' + vivo.slice(inicio, fin) + '\nthis.BOTON = BOTON;'
  + 'this.consultar = consultar; this.estadoBoton = estadoBotonAhora;', ctx);

function foto(){
  return {
    conexion: D.conexion,
    st: D.st,
    equipos: D.equipos,
    mio: D.mio,
    pintadas: pintadas.length,
    olvidadas: olvidadas,
  };
}
function mismoModelo(antes){
  assert.equal(D.conexion, 'defecto', 'D.conexion sigue en la fuente defecto');
  assert.equal(D.st, antes.st, 'D.st es el mismo objeto');
  assert.equal(D.equipos, antes.equipos, 'D.equipos es el mismo objeto');
  assert.equal(D.mio, antes.mio, 'D.mio es el mismo objeto');
  assert.equal(pintadas.length, antes.pintadas, 'el sondeo no repinta el panel');
  assert.equal(olvidadas, antes.olvidadas, 'el sondeo no olvida la alineación');
}

(async function(){
  // 1. Juego cerrado: el estado del botón dice «cerrado», el panel no cambia.
  {
    const antes = foto();
    respuestas = { '/estado': { ok: true, juego: false } };
    await ctx.consultar(true);
    mismoModelo(antes);
    assert.equal(ctx.BOTON.conexion, 'juego-cerrado', 'el botón sabe que PES5 está cerrado');
    assert.equal(ctx.estadoBoton().conectado, false, 'el botón «En vivo» queda apagado');
    assert.equal(pintadas.length, 0, 'nunca se repintó el panel abierto de la fuente defecto');
  }

  // 2. Con partido cargado: el botón se enciende; el modelo defecto sigue intacto.
  {
    const antes = foto();
    respuestas = {
      '/estado': { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true } },
      '/leer?lado=ambos': { ok: true, equipos: [
        { lado: 'local', ids: [20, 21, 22] },
        { lado: 'visitante', ids: [40, 41, 42] },
      ] },
    };
    await ctx.consultar(true);
    mismoModelo(antes);
    assert.equal(ctx.BOTON.conexion, 'ok', 'el botón ve el partido');
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.BOTON.equipos.local.ids)), [20, 21, 22], 'guarda los ids solo para el botón');
    assert.equal(ctx.estadoBoton().conectado, true, 'el botón «En vivo» queda encendido');
    assert.ok(pedidos.indexOf('/leer?lado=ambos') >= 0, 'la lectura del botón se hace aparte');
  }

  // 3. Juego abierto sin partido: tampoco toca el modelo defecto.
  {
    const antes = foto();
    respuestas = { '/estado': { ok: true, juego: true, estado: { partidoCargado: false } } };
    await ctx.consultar(false);
    mismoModelo(antes);
    assert.equal(ctx.BOTON.conexion, 'sin-partido', 'el botón distingue «sin partido»');
    assert.equal(ctx.estadoBoton().conectado, false);
  }

  // 4. Puente caído: igual, solo cambia el estado del botón.
  {
    const antes = foto();
    respuestas = { '/estado': new Error('sin respuesta') };
    await ctx.consultar(false);
    mismoModelo(antes);
    assert.equal(ctx.BOTON.conexion, 'sin-conexion', 'el botón queda sin conexión');
    assert.equal(ctx.estadoBoton().conectado, false);
  }

  // El bloque defecto de consultar sale antes de tocar el sondeo del panel.
  assert.match(vivo, /async function consultar\(forzar, soloEstado\)\{\s*if \(esBaseDefecto\(\)\) return consultarBoton\(!!forzar\);/,
    'consultar deriva la fuente defecto al sondeo del botón');
  const cuerpoBoton = vivo.slice(
    vivo.indexOf('async function consultarBoton('),
    vivo.indexOf('/* Estado del botón «Formación» de Mejoras', vivo.indexOf('async function consultarBoton(')));
  assert.ok(cuerpoBoton.length > 200, 'se encuentra el cuerpo de consultarBoton');
  assert.doesNotMatch(cuerpoBoton, /D\.(conexion|st|equipos|mio|firma)\s*=/,
    'consultarBoton no escribe el estado del panel');
  assert.doesNotMatch(cuerpoBoton, /pintar\(\)/, 'consultarBoton no repinta el panel');

  console.log('OK FV23B · el sondeo con la fuente defecto no toca el panel (juego cerrado, partido, sin partido y sin conexión)');
})().catch(function(e){ console.error(e); process.exit(1); });
