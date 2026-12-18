/* FV32 — un partido ya no es «en vivo» cuando el juego volvió al menú principal.
   El puente sigue devolviendo `partidoCargado: true` (los registros de los equipos
   quedan en memoria), así que la decisión usa partidoActivo(st):
     activo = partidoCargado !== false && (alineacionAbierta || partidoEmpezado)
   - Menú tras partido (todo 0 y partidoCargado true) → no activo: el botón
     «Estrategia» vuelve a «Gratis» y el panel se comporta como «sin partido».
   - Previa, pausa, entretiempo y jugando → activo.
   - Sin los campos alineacionAbierta/partidoEmpezado (datos viejos o fixtures):
     criterio anterior, solo partidoCargado.
   - Al pasar de previa a menú, alCambiarEstado avisa (y no repite el mismo estado).

   Usa bloques reales de formacion-vivo.js con stubs mínimos (reloj simulado).

   node tools/test-fv32-partido-activo.js
*/
'use strict';
(function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

function bloque(texto, desde, hasta){
  const a = texto.indexOf(desde);
  const b = texto.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return texto.slice(a, b);
}

const CODIGO = [
  'let _consultando = false;',
  bloque(vivo, 'function partidoActivo(st){', '/* Con partido cargado se dibuja'),
  bloque(vivo, '/* Con partido cargado se dibuja', '/* «AUTH» es un'),
  bloque(vivo, 'function esAdmin(){', 'function esLogueado(){'),
  bloque(vivo, 'const MS_LECTURA_VIEJA', '/* Publicador (solo el admin'),
  bloque(vivo, 'function estadoBotonDe(', '/* El admin edita los dos lados.'),
  bloque(vivo, 'function estadoBotonAhora(', '/* FV24D: con la fuente'),
  bloque(vivo, 'const BOTON = {', '/* FV31: consulta para Mejoras'),
  bloque(vivo, 'function claveEstado(){', 'async function consultar(forzar, soloEstado){'),
  bloque(vivo, 'function comprobarHuella(', 'function avisoCambioHTML('),   // FV38: consultar la llama
  bloque(vivo, 'async function consultar(forzar, soloEstado){', 'async function leer(forzar){'),
  bloque(vivo, '/* FV40: dos huellas coinciden', '/* FV38: compara la huella de /estado'),   // FV40: consultar la llama para el admin
].join('\n');

/* Estado del puente con el juego en el menú principal tras salir de un partido. */
const MENU = { alineacionAbierta: 0, partidoEmpezado: 0, pausa: 0, balonEnJuego: 0,
  momento: 'menu', puedeEscribir: false, partidoCargado: true };
const PREVIA = { alineacionAbierta: 1, partidoEmpezado: 0, pausa: 0, balonEnJuego: 0,
  momento: 'previa', puedeEscribir: true, partidoCargado: true };
const PAUSA = { alineacionAbierta: 1, partidoEmpezado: 1, pausa: 1, balonEnJuego: 0,
  momento: 'pausa', puedeEscribir: true, partidoCargado: true };
const JUGANDO = { alineacionAbierta: 0, partidoEmpezado: 1, pausa: 0, balonEnJuego: 1,
  momento: 'jugando', puedeEscribir: false, partidoCargado: true };
const MENU_PAUSA = { alineacionAbierta: 0, partidoEmpezado: 1, pausa: 1, balonEnJuego: 0,
  momento: 'pausa', puedeEscribir: false, partidoCargado: true };

function nuevo(){
  const c = {
    now: 1000000,
    AUTH: { role: 'admin', user: { uid: 'u1' }, teamId: '3' },
    esDefecto: () => false,
    esProgramado: () => false,
    esBaseDefecto: () => false,
    esMiEquipoEn: () => true,
    modeloDe: () => ({ ids: [1, 2, 3], cond: null, sem: null, slots: null, orden: null }),
    cargarRegistrosPropios: () => Promise.resolve(),
    comprobarAvisoVivo: () => {},
    olvidarEquipos: () => { c.olvidados++; },
    pintar: () => { c.pintados++; },
    refrescarEdad: () => {},
    publicarVivo: () => {},
    aplicar: () => Promise.resolve(),
    focoEnCampo: () => false,
    leer: () => { c.leidos++; return Promise.resolve(); },
    arrancarSondeoBoton: () => {},
    olvidados: 0, pintados: 0, leidos: 0,
    rutas: [],
    respuestaEstado: null,
    respuestaLectura: { ok: true, equipos: [{ lado: 'local' }] },
    pedirJson: (ruta) => {
      c.rutas.push(ruta);
      if (ruta.indexOf('/estado') === 0) return Promise.resolve({ ok: true, juego: true, estado: c.respuestaEstado });
      return Promise.resolve(c.respuestaLectura);
    },
    Date: { now: () => c.now },
    setTimeout: (fn) => setImmediate(fn),
    setInterval: () => 1,
    clearInterval: () => {},
    console: console,
    VIVO_ESTADO: { suscribir: () => () => {} },
    D: {
      abierto: false, fuente: 'vivo', host: null, mio: null, conexion: null,
      order: [], sent: [], registrosPropios: new Set(), st: null, fallos: 0, firma: null,
      error: null, panelConexion: false, releerPendiente: false, autoPausa: false, aplicando: false,
      equipos: {},
    },
  };
  c.esDefecto = () => c.D.fuente === 'defecto';
  vm.createContext(c);
  vm.runInContext(CODIGO + '\nthis.REMOTO = REMOTO;'
    + '\nthis.partidoActivo = partidoActivo;'
    + '\nthis.estadoBotonDe = estadoBotonDe;'
    + '\nthis.estadoBotonAhora = estadoBotonAhora;'
    + '\nthis.consultar = consultar;'
    + '\nthis.consultarBoton = consultarBoton;'
    + '\nthis.alCambiarEstado = alCambiarEstado;'
    + '\nthis.notificarEstado = notificarEstado;'
    + '\nthis.BOTON = BOTON;', c);
  return c;
}

let terminada = false;
process.on('exit', function(){ if (!terminada){ console.error('FV32: la prueba no terminó'); process.exitCode = 1; } });

(async function(){
  // 1 · partidoActivo: cada fase del juego.
  {
    const c = nuevo();
    assert.equal(c.partidoActivo(MENU), false, 'menú tras partido: no activo');
    assert.equal(c.partidoActivo(PREVIA), true, 'previa: activo');
    assert.equal(c.partidoActivo(PAUSA), true, 'pausa o entretiempo: activo');
    assert.equal(c.partidoActivo(JUGANDO), true, 'jugando: activo');
    assert.equal(c.partidoActivo(MENU_PAUSA), true, 'menú de pausa sin alineación: activo (partidoEmpezado)');
    assert.equal(c.partidoActivo(Object.assign({}, PREVIA, { partidoCargado: false })), false, 'partidoCargado false: no activo aunque haya alineación');
    assert.equal(c.partidoActivo(null), false, 'sin estado: no activo');
    assert.equal(c.partidoActivo(undefined), false, 'estado indefinido: no activo');
  }
  // 2 · datos viejos o fixtures sin los campos: solo partidoCargado (como antes).
  {
    const c = nuevo();
    assert.equal(c.partidoActivo({ partidoCargado: true }), true, 'sin campos, partidoCargado true: activo');
    assert.equal(c.partidoActivo({ partidoCargado: false }), false, 'sin campos, partidoCargado false: no activo');
    assert.equal(c.partidoActivo({}), true, 'sin campos ni partidoCargado: como antes (distinto de false)');
  }
  // 3 · estadoBotonDe: admin y presidente.
  {
    const c = nuevo();
    const equipos = { local: { ids: [1], cond: null }, visitante: { ids: [2], cond: null } };
    const base = (st) => ({ conexion: 'ok', st: st, mio: {}, equipos: equipos, registrosPropios: new Set() });
    assert.equal(c.estadoBotonDe(base(MENU), true, false).conectado, false, 'admin, menú: no conectado');
    assert.equal(c.estadoBotonDe(base(MENU), false, true).conectado, false, 'presidente, menú: no conectado');
    assert.equal(c.estadoBotonDe(base(PREVIA), true, false).conectado, true, 'admin, previa: conectado');
    assert.equal(c.estadoBotonDe(base(JUGANDO), false, true).conectado, true, 'presidente, jugando: conectado');
    assert.equal(c.estadoBotonDe(base(MENU), true, false).equipos.length, 0, 'menú: sin equipos para el botón');
  }
  // 4 · estadoBotonAhora con el panel cerrado (admin): el botón sigue a BOTON.
  {
    const c = nuevo();
    c.respuestaEstado = MENU;
    await c.consultarBoton(true);
    assert.equal(c.BOTON.conexion, 'sin-partido', 'consultarBoton con el menú: sin-partido');
    assert.equal(c.estadoBotonAhora().conectado, false, 'botón Estrategia: Gratis');
    c.respuestaEstado = PREVIA;
    await c.consultarBoton(true);
    assert.equal(c.BOTON.conexion, 'ok', 'previa: vuelve a ok');
    assert.equal(c.estadoBotonAhora().conectado, true, 'previa: botón en vivo');
  }
  // 5 · el presidente con publicación fresca: el mismo criterio con el menú.
  {
    const c = nuevo();
    c.AUTH = { role: 'president', user: { uid: 'u2' }, teamId: '3' };
    c.REMOTO.latidoEn = c.now;
    c.REMOTO.recibido = true;
    Object.assign(c.BOTON, { conexion: 'ok', st: MENU, equipos: { local: { ids: [1], cond: null } }, firma: null, listo: true });
    assert.equal(c.estadoBotonAhora().conectado, false, 'presidente, menú con frescura: no conectado');
    c.BOTON.st = PREVIA;
    assert.equal(c.estadoBotonAhora().conectado, true, 'presidente, previa con frescura: conectado');
  }
  // 6 · el paso de previa a menú avisa a los oyentes una vez; repetir el menú no avisa.
  {
    const c = nuevo();
    const avisos = [];
    c.alCambiarEstado((e) => avisos.push(e));
    c.respuestaEstado = PREVIA;
    await c.consultarBoton(true);
    const antes = avisos.length;
    assert.ok(antes >= 1, 'la llegada de la previa avisa');
    assert.equal(avisos[avisos.length - 1].conectado, true, 'último aviso con la previa: en vivo');
    c.respuestaEstado = MENU;
    await c.consultarBoton(true);
    assert.equal(avisos.length, antes + 1, 'el cambio a menú avisa una vez');
    assert.equal(avisos[avisos.length - 1].conectado, false, 'el aviso del menú: sin partido');
    await c.consultarBoton(true);
    assert.equal(avisos.length, antes + 1, 'el mismo menú no vuelve a avisar');
  }
  // 7 · consultar (panel de formación en vivo, admin): con el menú se sueltan los equipos y no se relee.
  {
    const c = nuevo();
    c.D.mio = { ids: [1], cond: null };
    c.D.st = PREVIA;
    c.D.conexion = 'ok';
    c.respuestaEstado = MENU;
    await c.consultar(true);
    assert.equal(c.D.conexion, 'sin-partido', 'panel: menú tras partido es sin-partido');
    assert.equal(c.olvidados, 1, 'se olvidan los equipos del partido anterior');
    assert.equal(c.leidos, 0, 'no se pide la alineación');
  }
  // 8 · consultar con previa: sigue en vivo y relee la alineación.
  {
    const c = nuevo();
    c.respuestaEstado = PREVIA;
    await c.consultar(true);
    assert.equal(c.D.conexion, 'ok', 'previa: en vivo');
    assert.equal(c.leidos, 1, 'previa: se lee la alineación');
  }
  // 9 · consultar con datos sin campos: como antes.
  {
    const c = nuevo();
    c.respuestaEstado = { partidoCargado: false };
    await c.consultar(true);
    assert.equal(c.D.conexion, 'sin-partido', 'fixture partidoCargado false: sin-partido');
    const d = nuevo();
    d.respuestaEstado = { partidoCargado: true };
    await d.consultar(true);
    assert.equal(d.D.conexion, 'ok', 'fixture partidoCargado true: en vivo');
  }
  // 10 · leer() usa la misma función: la comprobación está en el código real.
  {
    const src = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
    assert.ok(src.indexOf('if (r.estado && !partidoActivo(r.estado)){') >= 0, 'leer() decide con partidoActivo');
    assert.equal(/partidoCargado\s*===\s*false|partidoCargado\s*!==\s*false/.test(
      src.replace(/function partidoActivo\(st\)\{[\s\S]*?\n\}/, '')), false,
      'ningún otro sitio mira partidoCargado a mano');
  }

  terminada = true;
  console.log('FV32 · partido activo OK (10 bloques)');
})().catch(function(e){
  console.error(e);
  process.exitCode = 1;
});
})();
