/* FV31/LECT2 — botón «Estrategia» de Mejoras para el presidente.
   - El primer snapshot del servidor con actualizadoEn a ≤ 20 s cuenta como fresco.
   - LECT2 §3c: Mejoras ya no retiene el onSnapshot del presidente. El botón hace
     una lectura puntual (get) al cargar y otra al pulsar; el onSnapshot vive solo
     mientras Formación está abierta y se corta al cerrarla.
   - LECT2 §3b/3d: latido cada 15 s, lectura vieja a los 45 s; prepararEstado
     resuelve de inmediato con sin-partido, desconectado o vencida y solo espera
     si la publicación es de un partido en curso dentro del margen.
   - alCambiarEstado avisa al pasar a «en vivo», al vencer los 45 s y al cambiar
     el partido. Con el panel cerrado el estado sale de BOTON.
   - sondearEstrategia no solapa consultas y no corre con la página oculta; el
     presidente no tiene sondeo periódico.

   Usa bloques reales de formacion-vivo.js y mejoras-page.js con stubs mínimos.

   node tools/test-fv31-boton-estrategia.js
*/
'use strict';
(function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', ...p), 'utf8');
const vivo = leer('formacion-vivo.js');
const mejoras = leer('mejoras-page.js');

function bloque(texto, desde, hasta){
  const a = texto.indexOf(desde);
  const b = texto.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return texto.slice(a, b);
}

const CODIGO_VIVO = [
  bloque(vivo, 'function sesionActual(){', '/* Mientras hay un pedido pendiente'),
  bloque(vivo, 'function esAdmin(){', 'function esLogueado(){'),
  bloque(vivo, 'const MS_LECTURA_VIEJA', '/* Publicador (solo el admin'),
  bloque(vivo, 'function partidoActivo(st){', '/* Con partido cargado se dibuja'),
  bloque(vivo, 'function estadoBotonDe(', '/* El admin edita los dos lados.'),
  bloque(vivo, 'function estadoBotonAhora(', '/* FV24D: con la fuente'),
  bloque(vivo, 'function cerrar(){', 'async function montarPanel('),
  bloque(vivo, 'function consultarPublico(', '/* Estado del botón «Formación»'),
].join('\n');

/* claveHora real de vivo-estado.js: la hora del servidor (Timestamp → ms). */
const CLAVE_HORA = bloque(leer('vivo-estado.js'), 'function claveHora(v){', '\nreturn {');

const CODIGO_MEJORAS = bloque(mejoras, 'function _pintarEstadoEstrategia(', 'async function abrirEstrategia() {');

const EXPORTS = '\n' + [
  'publicacionFresca', 'estadoBotonAhora', 'escucharEstado', 'soltarEscucha', 'soltarAlSalir',
  'notificarEstado', 'alCambiarEstado', 'vigilarFrescura', 'prepararEstado', 'cerrar',
  'consultarPublico', 'aplicarPublicado', 'arrancarRemoto', 'leerEstadoPuntual',
].map(n => 'this.' + n + ' = ' + n + ';').join('\n')
  + '\nthis.REMOTO = REMOTO;'
  + '\nthis.MS_LECTURA_VIEJA = MS_LECTURA_VIEJA;'
  + '\nthis.MS_ESPERA_LATIDO = MS_ESPERA_LATIDO;';

const VIVO_ESTADO_STUB = `
const VIVO_ESTADO = {
  COL: 'vivo_estado',
  DOC: 'actual',
  claveHora: claveHora,
  decodificar: function(data){ return data ? { clave: data.clave || 'c', estado: {}, lectura: null, firmas: {}, fase: data.fase || null } : null; },
  suscribir: function(cb){ return suscribirStub(cb); },
};`;

/* Contexto de formacion-vivo con reloj simulado. `now` solo avanza con las esperas. */
function nuevo(){
  const c = {
    now: 1000000,
    pintados: 0, consultas: 0, consultasBoton: 0, arrancados: 0, paradas: 0,
    cb: null, alTick: null, leerPuntual: 0,
    AUTH: { role: 'president', teamId: '3', user: { uid: 'u1' } },
    esMiEquipoEn: () => true,
    console: console,
  };
  c.Date = { now: () => c.now };
  c.setTimeout = (fn, ms) => { c.now += (ms || 0); if (c.alTick) c.alTick(); setImmediate(fn); };
  c.setInterval = () => 1;
  c.clearInterval = () => {};
  c.esDefecto = () => c.D.fuente === 'defecto';
  c.esProgramado = () => false;
  c.esBaseDefecto = () => c.esDefecto();
  c.pintar = () => { c.pintados++; };
  c.consultar = () => { c.consultas++; return Promise.resolve(); };
  c.consultarBoton = () => { c.consultasBoton++; return Promise.resolve(); };
  c.pararSondeo = () => {};
  c.pararSondeoBoton = () => {};
  c.cerrarPedidos = () => {};
  c.apiDefecto = () => null;
  c.document = { documentElement: { classList: { remove() {} } } };
  c.suscribirStub = (cb) => {
    c.arrancados++;
    c.cb = cb;
    return () => { c.paradas++; c.cb = null; };
  };
  c.firebase = { firestore() {
    return { collection() { return { doc() { return { get() {
      c.leerPuntual++;
      const data = c.puntoData || null;
      return Promise.resolve({ exists: !!data, data: () => data, metadata: { fromCache: false } });
    } }; } }; } };
  } };
  c.D = {
    abierto: false, fuente: 'vivo', host: null, mio: null, conexion: 'ok',
    order: [], registrosPropios: new Set(), st: { partidoCargado: true },
    equipos: { local: { ids: [1, 2], cond: null } },
  };
  c.BOTON = { conexion: 'ok', st: { partidoCargado: true }, equipos: { local: { ids: [1], cond: null } }, firma: null, listo: true };
  vm.createContext(c);
  vm.runInContext(CLAVE_HORA + '\n' + VIVO_ESTADO_STUB + '\n' + CODIGO_VIVO + EXPORTS, c);
  // Un snapshot del servidor (`haceMs` antes del reloj simulado; sin fromCache).
  c.snap = (ms, fromCache, over) => c.cb(Object.assign({ actualizadoEn: { toMillis: () => ms }, clave: 'c' }, over || {}), { fromCache: !!fromCache });
  c.tick = (ms) => { c.now += ms; };
  return c;
}
function activo(c, extra){
  c.REMOTO.existe = true;
  c.REMOTO.fase = 'en-vivo';
  c.REMOTO.estado = { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true, partidoEmpezado: false } };
  Object.assign(c.REMOTO, extra || {});
}

let terminada = false;
process.on('exit', function(){ if (!terminada){ console.error('FV31: la prueba no terminó'); process.exitCode = 1; } });

(async function(){
  // 1 · primer snapshot del servidor reciente cuenta como fresco de inmediato.
  {
    const c = nuevo();
    c.arrancarRemoto();
    assert.equal(c.arrancados, 1, 'arrancarRemoto arma la escucha');
    assert.equal(c.publicacionFresca(), false, 'sin snapshot no es fresca');
    c.snap(c.now - 3000);
    assert.equal(c.publicacionFresca(), true, 'primer snapshot de hace 3 s: fresco');
    assert.equal(c.REMOTO.latidoEn, c.now, 'el latido queda en ahora');
    assert.equal(c.MS_LECTURA_VIEJA, 45000, 'lectura vieja a los 45 s');
  }
  {
    // Margen: exactamente 20 s cuenta; 20001 ms no.
    const c = nuevo();
    c.arrancarRemoto();
    c.snap(c.now - 20000);
    assert.equal(c.publicacionFresca(), true, 'primer snapshot a 20 s: fresco (margen inclusive)');
    const d = nuevo();
    d.arrancarRemoto();
    d.snap(d.now - 20001);
    assert.equal(d.publicacionFresca(), false, 'primer snapshot a 20,001 s: no fresco');
  }
  {
    // Un snapshot de caché no cuenta como frescura aunque sea reciente.
    const c = nuevo();
    c.arrancarRemoto();
    c.snap(c.now - 1000, true);
    assert.equal(c.publicacionFresca(), false, 'un snapshot de caché no da frescura');
  }

  // 2 · LECT2 §3d: prepararEstado resuelve de inmediato con sin-partido,
  //     desconectado o vencida; solo espera si es partido en curso dentro del margen.
  {
    for (const fase of ['sin-partido', 'desconectado']) {
      const c = nuevo();
      activo(c, { fase, latidoEn: c.now - 1000 });
      const t0 = c.now;
      await c.prepararEstado();
      assert.equal(c.now, t0, fase + ' resuelve de inmediato');
      assert.equal(c.arrancados, 0, 'sin abrir onSnapshot con Formación cerrada');
    }
    const c = nuevo();
    activo(c, { latidoEn: 0, horaServidor: String(c.now - 46000) });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'más de SIN_LATIDO_MS resuelve de inmediato');
    const d = nuevo();
    activo(d, { latidoEn: 0, horaServidor: String(d.now - 30000) });
    const t1 = d.now;
    await d.prepararEstado();
    const espera = d.now - t1;
    assert.ok(espera >= 7000 && espera < 7500, 'partido en curso dentro del margen espera como mucho ~7 s, espero ' + espera);
  }

  // 3 · prepararEstado no espera si ya hay frescura.
  {
    const c = nuevo();
    activo(c, { latidoEn: c.now - 1000 });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'con frescura prepararEstado vuelve al toque');
  }

  // 4 · la escucha no se duplica al volver a armarla.
  {
    const c = nuevo();
    c.arrancarRemoto();
    c.arrancarRemoto();
    assert.equal(c.arrancados, 1, 'una sola escucha aunque se pida varias veces');
  }

  // 5 · LECT2 §3c: sin retención; cerrar Formación corta el onSnapshot y
  //     escucharEstado no abre listener con Formación cerrada.
  {
    const c = nuevo();
    await c.escucharEstado();
    assert.equal(c.arrancados, 0, 'escucharEstado no abre onSnapshot');
    assert.equal(c.REMOTO.stop, null, 'sin listener retenido en Mejoras');
  }
  {
    const c = nuevo();
    c.arrancarRemoto();
    c.D.abierto = true;
    c.D.host = { innerHTML: '' };
    c.snap(c.now - 1000);
    c.cerrar();
    assert.equal(c.paradas, 1, 'cerrar el panel corta el listener');
    assert.equal(c.REMOTO.stop, null, 'no queda escucha viva');
    assert.equal(c.publicacionFresca(), false, 'la frescura se limpia al cerrar');
  }
  {
    // pagehide / beforeunload: soltarAlSalir corta la escucha.
    const c = nuevo();
    c.arrancarRemoto();
    c.soltarAlSalir();
    assert.equal(c.paradas, 1, 'al salir de la página se corta');
  }

  // 6 · alCambiarEstado: latido, vencimiento de 45 s y cambio de partido.
  {
    const c = nuevo();
    c.arrancarRemoto();
    const avisos = [];
    const quitar = c.alCambiarEstado(function(e){ avisos.push(e.conectado); });
    assert.equal(typeof quitar, 'function', 'alCambiarEstado devuelve cómo soltarlo');

    c.notificarEstado();
    assert.deepEqual(avisos, [false], 'primer aviso: sin latido, no está en vivo');
    c.notificarEstado();
    assert.deepEqual(avisos, [false], 'sin cambio no vuelve a avisar');

    c.snap(c.now - 3000);
    assert.deepEqual(avisos, [false, true], 'el primer snapshot fresco avisa «en vivo»');
    assert.ok(c.consultasBoton >= 1, 'con el panel cerrado el latido refresca BOTON');

    c.BOTON.conexion = 'sin-partido';
    c.notificarEstado();
    assert.deepEqual(avisos, [false, true, false], 'cambio de partido: deja de estar en vivo');
    c.BOTON.conexion = 'ok';
    c.notificarEstado();
    assert.deepEqual(avisos, [false, true, false, true], 'vuelve el partido: en vivo otra vez');

    c.tick(45001);
    c.vigilarFrescura();
    assert.deepEqual(avisos, [false, true, false, true, false], 'vencen los 45 s: avisa, aunque el panel esté cerrado');

    quitar();
    c.snap(c.now);
    assert.equal(avisos.length, 5, 'soltada la suscripción no hay más avisos');
  }

  // 7 · con el panel cerrado el estado sale de BOTON; con el panel abierto, de D.
  {
    const c = nuevo();
    c.arrancarRemoto();
    c.snap(c.now - 1000);
    assert.equal(c.estadoBotonAhora().conectado, true, 'panel cerrado: en vivo desde BOTON');
    c.BOTON.conexion = null;
    assert.equal(c.estadoBotonAhora().conectado, false, 'panel cerrado: sin conexión en BOTON, no en vivo');
    c.BOTON.conexion = 'ok';
    c.D.abierto = true;
    c.D.mio = null;
    assert.equal(c.estadoBotonAhora().conectado, false, 'panel abierto: sin D.mio no está en vivo (fuente D)');
    c.D.mio = {};
    assert.equal(c.estadoBotonAhora().conectado, true, 'panel abierto: con D.mio sí');
  }
  {
    // Sin latido con el panel cerrado: no está en vivo.
    const c = nuevo();
    c.arrancarRemoto();
    assert.equal(c.estadoBotonAhora().conectado, false, 'sin publicación no se muestra en vivo');
  }

  // 8 · consultarPublico: con el panel abierto usa consultar; si no, consultarBoton
  //     y sin panel cerrado no arranca onSnapshot.
  {
    const c = nuevo();
    await c.consultarPublico(false);
    assert.equal(c.consultasBoton, 1, 'panel cerrado: refresca BOTON');
    assert.equal(c.consultas, 0);
    assert.equal(c.arrancados, 0, 'panel cerrado: no abre onSnapshot');
    c.D.abierto = true;
    await c.consultarPublico(true);
    assert.equal(c.consultas, 1, 'panel abierto (vivo): consultar');
    c.D.fuente = 'defecto';
    await c.consultarPublico(false);
    assert.equal(c.consultasBoton, 2, 'formación por defecto: BOTON');
  }

  // 9 · Mejoras: sin escucha retenida; lectura puntual; sondeo para admin.
  {
    const M = nuevoMejoras();
    M.ctx.AUTH = { role: 'president', user: { uid: 'u1' } };
    M.document.hidden = true;
    await M.sondearEstrategia();
    assert.equal(M.sondeos, 0, 'con la página oculta no sondea');
    M.document.hidden = false;
    await M.sondearEstrategia();
    assert.equal(M.puntuales, 0, 'el presidente no tiene sondeo periódico de Firestore');

    // Administrador: sondeo sin solapar consultas (lee el puente local).
    M.ctx.AUTH = { role: 'admin', user: { uid: 'a1' } };
    let resolver;
    M.fv.sondearEstado = () => { M.sondeos++; return new Promise(r => { resolver = r; }); };
    const p1 = M.sondearEstrategia();
    const p2 = M.sondearEstrategia();
    assert.equal(M.sondeos, 1, 'una consulta en curso: la siguiente vuelta no solapa');
    resolver();
    await p1; await p2;
    M.fv.sondearEstado = () => { M.sondeos++; return Promise.resolve(); };
    await M.actualizarEstadoEstrategia(true);
    assert.equal(M.consultas, 1, 'el admin refresca el puente con consultar(true)');
    // Presidente: lectura puntual (get), sin consultar() ni snapshot al cargar.
    M.ctx.AUTH = { role: 'president', user: { uid: 'u1' } };
    await M.actualizarEstadoEstrategia(true);
    assert.equal(M.puntuales, 1, 'actualizarEstadoEstrategia usa la lectura puntual');
    assert.equal(M.consultas, 1, 'sin consultar() extra para el presidente');
  }
  {
    const M = nuevoMejoras();
    M.engancharEstrategia();
    M.engancharEstrategia();
    assert.equal(M.suscripciones, 1, 'alCambiarEstado se suscribe una sola vez');
    assert.equal(M.escuchas, 0, 'Mejoras ya no retiene la escucha del presidente');
    M.pintarPor({ conectado: true, equipos: [] });
    assert.equal(M.boton.getAttribute('data-en-vivo'), 'true', 'al cambiar a en vivo, el botón se repinta');
    assert.equal(M.sub.textContent, 'en vivo');
    M.pintarPor({ conectado: false, equipos: [] });
    assert.equal(M.boton.getAttribute('data-en-vivo'), 'false', 'al vencer, vuelve a Gratis');
    assert.equal(M.sub.textContent, 'Gratis');
  }
  {
    const M = nuevoMejoras();
    M.window.FORMACION_VIVO = undefined;   // formacion-vivo.js aún no cargó
    M.engancharEstrategia();
    assert.equal(M.suscripciones, 0, 'sin FORMACION_VIVO no hace nada');
  }

  terminada = true;
  console.log('FV31/LECT2 · botón Estrategia OK (9 bloques)');
})().catch(function(e){
  console.error(e);
  process.exitCode = 1;
});

/* Contexto de mejoras-page.js con un FORMACION_VIVO de mentira y un DOM mínimo. */
function nuevoMejoras(){
  const M = {
    sondeos: 0, suscripciones: 0, escuchas: 0, puntuales: 0, consultas: 0, sinFormacion: false,
    document: { hidden: false },
    boton: null, sub: null,
  };
  const atributos = {};
  M.boton = {
    classList: { toggle(){} },
    setAttribute(k, v){ atributos[k] = String(v); },
    getAttribute(k){ return atributos[k]; },
  };
  M.sub = { textContent: '' };
  M.document.getElementById = (id) => id === 'ep-estrategia-btn' ? M.boton : (id === 'ep-form-sub' ? M.sub : null);
  M.fv = {
    consultar: () => { M.consultas++; return Promise.resolve(); },
    sondearEstado: () => { M.sondeos++; return Promise.resolve(); },
    leerEstadoPuntual: () => { M.puntuales++; return Promise.resolve(); },
    estadoBoton: () => ({ conectado: false, equipos: [] }),
    alCambiarEstado: (fn) => { M.suscripciones++; M.pintarPor = (e) => fn(e); return () => {}; },
    escucharEstado: () => { M.escuchas++; return true; },
  };
  M.window = { FORMACION_VIVO: M.fv, addEventListener(){} };
  const ctx = {
    console: console,
    setTimeout: (fn) => setImmediate(fn),
    setInterval: () => 1,
    document: M.document,
    window: M.window,
    AUTH: undefined,
  };
  vm.createContext(ctx);
  vm.runInContext(CODIGO_MEJORAS + '\nthis.sondearEstrategia = sondearEstrategia;'
    + '\nthis.engancharEstrategia = engancharEstrategia;'
    + '\nthis.actualizarEstadoEstrategia = actualizarEstadoEstrategia;', ctx);
  M.ctx = ctx;
  M.sondearEstrategia = ctx.sondearEstrategia;
  M.engancharEstrategia = ctx.engancharEstrategia;
  M.actualizarEstadoEstrategia = ctx.actualizarEstadoEstrategia;
  return M;
}
})();
