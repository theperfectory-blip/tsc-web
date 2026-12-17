/* FV53B1 — intercambiar dos titulares desde el plantel (panel derecho).
   Comprueba:
   1. Flujos de intercambio titular↔titular desde la lista y la cancha
      (lista→lista, lista→cancha, cancha→lista, cancha→cancha) abren la misma
      comparación (tipo intercambio, a/b), no aplican nada hasta Confirmar y
      generan un único pendiente «intercambiar» con las casillas correctas.
   2. El botón «Intercambiar» sigue igual y en su modo la lista de titulares
      también es destino válido; cambiar el segundo en caliente funciona.
   3. Cancelar tocando al mismo jugador o con Escape, tanto en el flujo de
      «Cambiar o intercambiar» como en el modo Intercambiar.
   4. Los flujos FV52B de suplente/reserva (cambio, reordenar banca, subir
      reserva) siguen produciendo sus resultados.
   5. Admin y presidente se comportan igual en fuente vivo y por defecto,
      antes y con el partido empezado; con partido las reglas del arquero son
      las mismas del intercambio de la cancha.

   node tools/test-fv53b1.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = vivo.indexOf(fin, a + 1);
  assert.ok(b > a, 'cierra ' + inicio + ' en ' + fin);
  return vivo.slice(a, b);
}

function modeloBase(){
  return {
    orden: Array.from({ length: 32 }, (_, i) => i),
    slots: Array.from({ length: 11 }, (_, i) => ({
      pos: i === 0 ? 'PT' : 'CC', x: 10 + i, y: 20, prof: 10 + i, lat: 50, act: 1, flechas: [],
    })),
    cab: { lanzadores: {}, capitan: null },
    cola: [], cambiosRestantes: 3,
  };
}

function crearContexto(rol, fuente, iniciado){
  const pedidas = [];
  const msgs = [];
  const pintados = [];
  const cerrados = [];
  const listeners = {};
  const fakeDocument = {
    addEventListener: function(tipo, fn, cap){ (listeners[tipo] = listeners[tipo] || []).push({ fn, cap: !!cap }); },
  };
  const fakeWindow = { addEventListener: function(){}, innerWidth: 1440, innerHeight: 900 };
  const D = {
    mio: null, rival: null, fuente: fuente, st: iniciado ? { partidoEmpezado: true } : null,
    conexion: 'ok', lado: 'local', ladoMio: 'local', equipos: {},
    capa: 'estado', sel: null, banca: null, ver: null, cmp: null,
    menu: null, indSlot: null, menuNivel: null, flechaMarca: null, prev: null,
    modoIntercambio: null, modoCambio: null, rivalAbierta: false,
    salidos: [], order: [], sent: [], msg: null, defectoExterno: false,
    registrosPropios: new Set(), host: null, abierto: true, inline: true,
    arrastrado: false, pedidoAbierto: false, panelConexion: false,
  };
  const ctx = {
    D, AUTH: { role: rol, user: { uid: 'u1' } },
    console, Math, Number, String, Object, Array, JSON, Map, Set, Date,
    document: fakeDocument, window: fakeWindow, _oyentes: false,
    esc: (v) => String(v == null ? '' : v),
    escA: (v) => String(v == null ? '' : v),
    nombreDe: (m, idx) => 'J' + idx,
    jugadorDe: (m, idx) => ({ name: 'J' + idx, dorsal: idx + 1, primaryPos: 'CMF' }),
    casillaDe: (m, idx) => m.orden.indexOf(idx),
    esPortero: (m, idx) => idx === 0,
    msg: (t, w) => { msgs.push({ t, w: !!w }); D.msg = { t, w: !!w }; },
    pedir: (txt, undo, ops) => { pedidas.push({ txt, undo, ops }); },
    pintar: (opts) => { pintados.push(opts); },
    capturarPuntos: () => [{ slot: 1 }, { slot: 4 }],
    bloqueadoPorPedido: () => false,
    hayPartido: () => !!D.mio,
    esMiEquipo: () => true,
    cambiosDe: (m) => ({ restantes: m && m.cambiosRestantes != null ? m.cambiosRestantes : 3 }),
    tieneCondiciones: () => false,
    condIcono: () => '',
    condDesconocidaHTML: () => '',
    deltaHTML: () => '',
    tipOcultar: () => {},
    fvPedidoCerrar: () => {},
    cerrar: () => { cerrados.push(true); },
    focoEnCampo: () => false,
    esVertical: () => false,
    SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att' },
    PPRINCIPAL_SIGLA: { GK: 'PT', CB: 'CT', CMF: 'CC', CF: 'DC' },
    PPRINCIPAL_LINEA: { GK: 'gk', CB: 'def', CMF: 'mid', CF: 'att' },
  };
  ctx.window = fakeWindow;
  vm.createContext(ctx);
  const codigo = [
    vivo.split('\n').find((l) => l.indexOf('const MSG_RESERVA_PARTIDO =') === 0),
    bloque('function esDefecto(){', 'function esVivoActivo('),
    bloque('function esAdmin(){', 'function esLogueado('),
    bloque('function puedeEditar(){', '/* El panel de conexión'),
    bloque('function abrirIndividual(casilla){', 'const MSG_RESERVA_PARTIDO ='),
    bloque('function tocarBanca(indice){', '/* ---------- esquema'),
    bloque('function fvPunto(el){', 'function fvSelPos(valor){'),
    bloque('function fvCmpVolver(){', 'function fvCapa(el){'),
    bloque('function fvCambiarPorSuplente(){', '/* R4: las flechas'),
    bloque('function filaHTML(m, casilla, indice, seccion, soloLectura){', '/* FV18: el dorsal'),
    bloque('function dorsalTexto(jugador){', 'function deltaHTML('),
    bloque('function swapbarHTML(){', '/* ---------- panel'),
    bloque('function enganchar(){', '/* ---------- handlers'),
  ].join('\n');
  vm.runInContext(codigo + '\nthis.T = { esDefecto, esProgramado, esBaseDefecto, enPartido, esAdmin, esPresidente, puedeEditar, '
    + 'abrirIndividual, cerrarIndividual, enModoIntercambio, elegirTitularSwap, tocarTitular, intercambiar, entrarIntercambio, '
    + 'salirIntercambio, elegirDestinoIntercambio, confirmarIntercambio, enfocarPrimerDestino, fvIntercambiar, fvIntercambioCancelar, '
    + 'tocarBanca, moverBanca, abrirCmp, pasarRoles, aplicarCambio, confirmarCmp, fvPunto, fvFila, fvCmpVolver, fvCmpConfirmar, '
    + 'fvCambiarPorSuplente, filaHTML, dorsalTexto, dorsalHTML, swapbarHTML, enganchar };', ctx);
  const T = ctx.T;
  function escape(){
    const e = { key: 'Escape', defaultPrevented: false, preventDefault: function(){ this.defaultPrevented = true; } };
    (listeners.keydown || []).forEach(function(x){ x.fn(e); });
    return e;
  }
  function click(ruta){
    const e = { composedPath: function(){ return ruta; } };
    (listeners.click || []).forEach(function(x){ x.fn(e); });
  }
  return { ctx, D, T, pedidas, msgs, pintados, cerrados, listeners, escape, click };
}

function fila(el){ return { dataset: { idx: String(el) } }; }
function punto(slot){ return { dataset: { slot: String(slot) } }; }

function confirmar(ctxObj){
  const antes = ctxObj.pedidas.length;
  ctxObj.T.fvCmpConfirmar();
  assert.equal(ctxObj.pedidas.length, antes + 1, 'Confirmar genera exactamente un pendiente');
  return ctxObj.pedidas[ctxObj.pedidas.length - 1];
}

/* ---------- 1 · flujos lista/cancha: misma comparación y mismo pendiente ---------- */
{
  const c = crearContexto('admin', 'vivo', false);
  const { D, T, pedidas } = c;
  D.mio = modeloBase();
  const orden0 = D.mio.orden.slice();

  // lista→lista: abrir ficha desde el plantel, pulsar el botón y tocar otro titular.
  T.fvFila(fila(1));
  assert.equal(D.menu, 'individual', 'FV53B1 · tocar un titular de la lista abre su configuración');
  assert.equal(D.indSlot, 1, 'FV53B1 · la configuración es la del titular tocado');
  T.fvCambiarPorSuplente();
  assert.equal(D.menu, null, 'FV53B1 · el botón cierra la configuración y muestra el plantel');
  assert.equal(D.sel, 1, 'FV53B1 · el titular de origen sigue elegido');
  assert.deepEqual(JSON.parse(JSON.stringify(D.modoCambio)), { casilla: 1 }, 'FV53B1 · queda en espera de destino');
  assert.match(T.swapbarHTML(), /Cambiar a J1: elige quién entra o un titular para intercambiar/,
    'FV53B1 · la barra indica que también se puede intercambiar');
  // Los demás titulares se resaltan como destinos válidos y son botones accesibles.
  const htmlOrigen = T.filaHTML(D.mio, 1, 1, 'titular', false);
  const htmlDestino = T.filaHTML(D.mio, 4, 4, 'titular', false);
  assert.match(htmlOrigen, /armado sel-vivo/, 'FV53B1 · el titular de origen conserva la marca dorada');
  assert.match(htmlOrigen, /fv-intercambio-sel/, 'FV54 · el titular de origen es el único con el naranja parpadeante');
  assert.doesNotMatch(htmlOrigen, /fv-intercambio-destino/, 'FV54 · el origen no se marca como destino');
  assert.match(htmlDestino, /class="[^"]*fv-intercambio-destino/, 'FV54 · otro titular de la lista es destino visible y estático');
  assert.doesNotMatch(htmlDestino, /fv-intercambio-sel/, 'FV54 · el destino no parpadea');
  assert.match(htmlDestino, /^<button type="button"/, 'FV53B1 · el destino es un botón accesible');
  assert.doesNotMatch(htmlDestino, /\bdisabled\b/, 'FV53B1 · el destino está habilitado');
  assert.match(htmlDestino, /aria-pressed="false"/, 'FV53B1 · el destino no se confunde con el elegido');
  const titulos = Array.from(D.mio.orden.slice(0, 11)).filter(function(_, i){ return i !== 1; });
  const marcados = titulos.filter(function(_, k){
    const casilla = k < 1 ? k : k + 1;
    return /fv-intercambio-destino/.test(T.filaHTML(D.mio, casilla, D.mio.orden[casilla], 'titular', false));
  });
  assert.equal(marcados.length, 10, 'FV53B1 · los otros 10 titulares se marcan como destinos');
  // Tocar el segundo titular de la lista abre el intercambio sin aplicar nada.
  T.fvFila(fila(4));
  assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'intercambio', a: 1, b: 4 },
    'FV53B1 · lista→lista abre la comparación de intercambio con las casillas correctas');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 1, 'FV53B1 · pasa al mismo modo que Intercambiar');
  assert.equal(D.modoCambio, null, 'FV53B1 · se limpia la espera de cambio');
  assert.equal(D.menu, null, 'FV53B1 · sin menú individual encima');
  assert.equal(pedidas.length, 0, 'FV53B1 · la comparación no agrega pendientes todavía');
  assert.deepEqual(D.mio.orden, orden0, 'FV53B1 · no se mueve a nadie antes de Confirmar');
  const p1 = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p1.ops)), [{ op: 'intercambiar', casillaA: 1, casillaB: 4 }],
    'FV53B1 · Confirmar encola un único intercambiar con las casillas');
  assert.equal(p1.txt, 'Intercambio de posición: J4 ↔ J1', 'FV53B1 · el texto del pendiente es el de siempre');
  assert.equal(D.mio.orden[1], 4, 'FV53B1 · el segundo jugador queda en la casilla del primero');
  assert.equal(D.mio.orden[4], 1, 'FV53B1 · el primero queda en la casilla del segundo');
  assert.deepEqual(JSON.parse(JSON.stringify(c.pintados[c.pintados.length - 1].intercambio)), { a: 1, b: 4 },
    'FV53B1 · Confirmar usa la animación FV52 de intercambio');
  assert.equal(c.pintados[c.pintados.length - 1].bloquear, true, 'FV53B1 · bloquea durante la animación');
  assert.equal(D.modoIntercambio, null, 'FV53B1 · sale del modo tras Confirmar');
  assert.equal(D.indSlot, 4, 'FV53B1 · vuelve a la ficha del destino');
  assert.equal(D.menu, 'individual', 'FV53B1 · como el botón Intercambiar');
  p1.undo();
  assert.deepEqual(D.mio.orden, orden0, 'FV53B1 · Deshacer devuelve a los dos titulares');
}

/* ---------- 1b · lista→cancha, cancha→lista, cancha→cancha ---------- */
{
  // lista→cancha
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  c.T.fvFila(fila(2));
  c.T.fvCambiarPorSuplente();
  c.T.fvPunto(punto(4));
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.cmp)), { tipo: 'intercambio', a: 2, b: 4 },
    'FV53B1 · lista→cancha abre la comparación con las casillas correctas');
  const p = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'intercambiar', casillaA: 2, casillaB: 4 }],
    'FV53B1 · lista→cancha encola un único intercambiar');
}

{
  // cancha→lista
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  c.T.fvPunto(punto(3));
  assert.equal(c.D.menu, 'individual', 'FV53B1 · tocar un punto de la cancha abre su configuración');
  c.T.fvCambiarPorSuplente();
  c.T.fvFila(fila(4));
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.cmp)), { tipo: 'intercambio', a: 3, b: 4 },
    'FV53B1 · cancha→lista abre la comparación con las casillas correctas');
  const p = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'intercambiar', casillaA: 3, casillaB: 4 }],
    'FV53B1 · cancha→lista encola un único intercambiar');
}

{
  // cancha→cancha con el botón Intercambiar (flujo de siempre)
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  c.T.fvPunto(punto(2));
  c.T.fvIntercambiar();
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.modoIntercambio)), { casilla: 2 },
    'FV53B1 · el botón Intercambiar entra al modo de siempre');
  assert.match(c.T.filaHTML(c.D.mio, 4, 4, 'titular', false), /fv-intercambio-destino/,
    'FV53B1 · en modo Intercambiar los demás titulares también se marcan como destinos');
  assert.doesNotMatch(c.T.filaHTML(c.D.mio, 4, 4, 'titular', false), /fv-intercambio-sel/,
    'FV54 · en modo Intercambiar solo el titular elegido parpadea');
  c.T.fvPunto(punto(4));
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.cmp)), { tipo: 'intercambio', a: 2, b: 4 },
    'FV53B1 · cancha→cancha sigue abriendo la comparación');
  const p = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'intercambiar', casillaA: 2, casillaB: 4 }],
    'FV53B1 · cancha→cancha encola un único intercambiar');
}

/* ---------- 2 · «Intercambiar» con destino en la lista y cambio en caliente ---------- */
{
  const c = crearContexto('admin', 'vivo', false);
  const { D, T } = c;
  D.mio = modeloBase();
  T.fvPunto(punto(1));
  T.fvIntercambiar();
  T.fvFila(fila(4));
  assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'intercambio', a: 1, b: 4 },
    'FV53B1 · en modo Intercambiar, un titular de la lista es destino válido');
  // FV52: desde la comparación se cambia el segundo tocando otro titular de la lista.
  T.fvFila(fila(6));
  assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'intercambio', a: 1, b: 6 },
    'FV53B1 · tocar otro titular de la lista cambia el segundo en caliente');
  const p = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'intercambiar', casillaA: 1, casillaB: 6 }],
    'FV53B1 · confirma el par actualizado');
  // La banca no participa del modo Intercambiar.
  const c2 = crearContexto('admin', 'vivo', false);
  c2.D.mio = modeloBase();
  c2.T.fvPunto(punto(1));
  c2.T.fvIntercambiar();
  c2.T.tocarBanca(11);
  assert.equal(c2.D.banca, null, 'FV53B1 · la banca no se selecciona en modo Intercambiar');
  assert.equal(c2.D.cmp, null, 'FV53B1 · la banca no abre comparación de cambio en modo Intercambiar');
  c2.T.fvFila(fila(11));
  assert.equal(c2.D.banca, null, 'FV53B1 · tocar un suplente en la lista no lo selecciona en modo Intercambiar');
  const clickDestino = {
    nodeType: 1, matches: () => false, classList: { contains: () => false },
    closest: (sel) => (sel === '.fv-plantel-tit .fv-fila' ? {} : null),
  };
  c2.D.cmp = { tipo: 'intercambio', a: 1, b: 4 };
  c2.click([clickDestino]);
  assert.equal(c2.D.modoIntercambio && c2.D.modoIntercambio.casilla, 1,
    'FV53B1 · el clic en la fila de la lista que abre el intercambio no lo cancela');
  assert.deepEqual(JSON.parse(JSON.stringify(c2.D.cmp)), { tipo: 'intercambio', a: 1, b: 4 },
    'FV53B1 · la comparación sigue abierta tras repintar la fila');
}

/* ---------- 3 · cancelar con el mismo jugador o Escape ---------- */
{
  // Re-tocar al mismo titular en el flujo «Cambiar o intercambiar».
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  const orden0 = c.D.mio.orden.slice();
  c.T.fvFila(fila(1));
  c.T.fvCambiarPorSuplente();
  c.T.fvFila(fila(1));
  assert.equal(c.D.modoCambio, null, 'FV53B1 · tocar al mismo titular cancela la espera');
  assert.equal(c.D.sel, null, 'FV53B1 · suelta la selección');
  assert.equal(c.D.cmp, null, 'FV53B1 · no abre comparación');
  assert.equal(c.T.enModoIntercambio(), false, 'FV53B1 · no entra en modo intercambio');
  assert.equal(c.pedidas.length, 0, 'FV53B1 · no encola nada');
  assert.deepEqual(c.D.mio.orden, orden0, 'FV53B1 · el orden no cambia');
  assert.match(c.T.swapbarHTML(), /^<div class="fv-swapbar">$|^$/, 'FV53B1 · sin selección no hay barra de cambio');
}
{
  // Re-tocar al mismo titular en modo Intercambiar.
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  const orden0 = c.D.mio.orden.slice();
  c.T.fvFila(fila(1));
  c.T.fvIntercambiar();
  c.T.fvFila(fila(1));
  assert.equal(c.D.modoIntercambio, null, 'FV53B1 · en modo Intercambiar, el mismo titular cancela');
  assert.equal(c.D.cmp, null, 'FV53B1 · no queda comparación');
  assert.equal(c.D.indSlot, 1, 'FV53B1 · vuelve a la ficha del titular de origen');
  assert.equal(c.pedidas.length, 0, 'FV53B1 · no encola nada');
  assert.deepEqual(c.D.mio.orden, orden0, 'FV53B1 · el orden no cambia');
}
{
  // Escape en el flujo «Cambiar o intercambiar».
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  const orden0 = c.D.mio.orden.slice();
  c.T.enganchar();
  c.T.fvFila(fila(1));
  c.T.fvCambiarPorSuplente();
  const e = c.escape();
  assert.equal(e.defaultPrevented, true, 'FV53B1 · Escape atiende la selección');
  assert.equal(c.D.modoCambio, null, 'FV53B1 · Escape cancela la selección de cambio');
  assert.equal(c.D.sel, null, 'FV53B1 · Escape suelta el titular');
  assert.equal(c.D.cmp, null, 'FV53B1 · no hay comparación');
  assert.equal(c.D.menu, null, 'FV53B1 · el panel del plantel sigue abierto');
  assert.equal(c.cerrados.length, 0, 'FV53B1 · Escape no cierra la Formación');
  assert.equal(c.pedidas.length, 0, 'FV53B1 · no encola nada');
  assert.deepEqual(c.D.mio.orden, orden0, 'FV53B1 · el orden no cambia');

  // Si hay una comparación de cambio abierta, el primer Escape la cierra y el
  // segundo cancela la selección (igual que en modo Intercambiar).
  c.T.fvFila(fila(1));
  c.T.fvCambiarPorSuplente();
  c.T.fvFila(fila(15));
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.cmp)), { tipo: 'cambio', casilla: 1, entra: 15 },
    'FV53B1 · en el flujo, un suplente sigue abriendo la comparación de cambio');
  c.escape();
  assert.equal(c.D.cmp, null, 'FV53B1 · primer Escape cierra la comparación');
  assert.deepEqual(JSON.parse(JSON.stringify(c.D.modoCambio)), { casilla: 1 },
    'FV53B1 · la espera de destino sigue activa');
  c.escape();
  assert.equal(c.D.modoCambio, null, 'FV53B1 · segundo Escape cancela la espera');
  assert.equal(c.D.sel, null, 'FV53B1 · sin titular elegido');
  assert.equal(c.pedidas.length, 0, 'FV53B1 · no encola nada');
}
{
  // Escape en modo Intercambiar (comportamiento existente).
  const c = crearContexto('admin', 'vivo', false);
  c.D.mio = modeloBase();
  c.T.enganchar();
  c.T.fvFila(fila(1));
  c.T.fvIntercambiar();
  c.escape();
  assert.equal(c.D.modoIntercambio, null, 'FV53B1 · Escape sale del modo Intercambiar');
  assert.equal(c.D.modoCambio, null, 'FV53B1 · sin estados residuales');
  assert.equal(c.D.indSlot, 1, 'FV53B1 · vuelve a la ficha del origen');
  assert.equal(c.pedidas.length, 0, 'FV53B1 · no encola nada');
}

/* ---------- 4 · flujos FV52B de suplente/reserva ---------- */
{
  const c = crearContexto('admin', 'vivo', false);
  const { D, T } = c;
  D.mio = modeloBase();
  // Suplente como destino del cambio desde la configuración individual.
  T.fvFila(fila(1));
  T.fvCambiarPorSuplente();
  T.fvFila(fila(15));
  assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'cambio', casilla: 1, entra: 15 },
    'FV53B1 · el suplente sigue abriendo la comparación de cambio de FV49/FV52B');
  const p = confirmar(c);
  assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'cambio', entra: 15, sale: 1 }],
    'FV53B1 · el cambio de suplente encola la op cambio de siempre');
  assert.equal(D.mio.orden[1], 15, 'FV53B1 · entra el suplente');
  assert.equal(D.mio.orden[15], 1, 'FV53B1 · sale el titular');
  assert.equal(D.modoCambio, null, 'FV53B1 · Confirmar limpia el estado de espera');
}
{
  // Reordenar la banca y subir una reserva sin un titular elegido.
  const c = crearContexto('admin', 'vivo', false);
  const { D, T } = c;
  D.mio = modeloBase();
  T.fvFila(fila(11));
  assert.equal(D.banca, 11, 'FV52B · tocar un suplente lo selecciona');
  T.fvFila(fila(12));
  assert.equal(D.mio.orden[11], 12, 'FV52B · otro suplente reordena la banca');
  assert.equal(D.mio.orden[12], 11, 'FV52B · reordena el otro lado');
  assert.deepEqual(JSON.parse(JSON.stringify(c.pedidas[c.pedidas.length - 1].ops)),
    [{ op: 'intercambiar', casillaA: 11, casillaB: 12 }], 'FV52B · reordenar banca usa op intercambiar');
  D.mio = modeloBase(); D.banca = null; D.cmp = null; D.sel = null;
  T.fvFila(fila(11));
  T.fvFila(fila(23));
  assert.equal(D.mio.orden[11], 23, 'FV52B · el reserva sube a la banca');
  assert.equal(D.mio.orden[23], 11, 'FV52B · el suplente baja a reservas');
  assert.match(c.pedidas[c.pedidas.length - 1].txt, /^Banca: /, 'FV52B · el pendiente de banca se llama Banca');
  // Con el partido empezado las reservas no suben.
  const c2 = crearContexto('admin', 'vivo', true);
  c2.D.mio = modeloBase();
  c2.T.fvFila(fila(11));
  c2.T.fvFila(fila(23));
  assert.equal(c2.D.mio.orden[11], 11, 'FV52B · con partido empezado la reserva no sube');
  assert.ok(c2.msgs.some((x) => /reservas no pueden entrar ni subir a la banca/i.test(x.t)),
    'FV52B · aviso de reserva con partido empezado');
}

/* ---------- 5 · admin/presidente, fuentes y partido empezado ---------- */
{
  const escenarios = [
    { rol: 'admin', fuente: 'vivo', iniciado: false },
    { rol: 'president', fuente: 'vivo', iniciado: false },
    { rol: 'admin', fuente: 'vivo', iniciado: true },
    { rol: 'president', fuente: 'vivo', iniciado: true },
    { rol: 'admin', fuente: 'defecto', iniciado: false },
    { rol: 'president', fuente: 'defecto', iniciado: false },
  ];
  const resultados = [];
  for (const esc of escenarios){
    const c = crearContexto(esc.rol, esc.fuente, esc.iniciado);
    c.D.mio = modeloBase();
    c.T.fvFila(fila(2));
    c.T.fvCambiarPorSuplente();
    const htmlObjetivo = c.T.filaHTML(c.D.mio, 4, 4, 'titular', false);
    c.T.fvFila(fila(4));
    assert.deepEqual(JSON.parse(JSON.stringify(c.D.cmp)), { tipo: 'intercambio', a: 2, b: 4 },
      'FV53B1 · ' + esc.rol + '/' + esc.fuente + (esc.iniciado ? '/en partido' : '/previo')
      + ' abre la comparación de intercambio');
    const p = confirmar(c);
    assert.deepEqual(JSON.parse(JSON.stringify(p.ops)), [{ op: 'intercambiar', casillaA: 2, casillaB: 4 }],
      'FV53B1 · ' + esc.rol + '/' + esc.fuente + ' encola el intercambio con las mismas casillas');
    assert.equal(c.D.mio.orden[2], 4, 'FV53B1 · ' + esc.rol + '/' + esc.fuente + ' aplica el intercambio');
    assert.equal(c.D.mio.orden[4], 2, 'FV53B1 · ' + esc.rol + '/' + esc.fuente + ' aplica el otro lado');
    assert.equal(c.pintados[c.pintados.length - 1].bloquear, true,
      'FV53B1 · ' + esc.rol + '/' + esc.fuente + ' usa la animación con bloqueo');
    assert.match(htmlObjetivo, /fv-intercambio-destino/,
      'FV53B1 · ' + esc.rol + '/' + esc.fuente + ' marca los destinos en el plantel');
    resultados.push({
      html: htmlObjetivo, ops: p.ops, orden: c.D.mio.orden.slice(), txt: p.txt,
    });
  }
  for (let i = 1; i < resultados.length; i++){
    assert.equal(resultados[i].html, resultados[0].html,
      'FV53B1 · admin y presidente (y ambas fuentes) pintan el mismo destino');
    assert.deepEqual(JSON.parse(JSON.stringify(resultados[i].ops)),
      JSON.parse(JSON.stringify(resultados[0].ops)), 'FV53B1 · mismo pendiente en todos los escenarios');
    assert.deepEqual(resultados[i].orden, resultados[0].orden, 'FV53B1 · mismo resultado en todos los escenarios');
    assert.equal(resultados[i].txt, resultados[0].txt, 'FV53B1 · mismo texto de pendiente');
  }

  // Con el partido empezado, la regla del arquero es la misma del intercambio
  // de la cancha: al arquero solo lo reemplaza otro portero.
  for (const rol of ['admin', 'president']){
    const c = crearContexto(rol, 'vivo', true);
    c.D.mio = modeloBase();
    c.T.fvFila(fila(0));
    c.T.fvCambiarPorSuplente();
    c.T.fvFila(fila(4));
    assert.equal(c.D.cmp, null, 'FV53B1 · ' + rol + ': con partido empezado el arquero no se cambia por uno de campo');
    assert.ok(c.msgs.some((x) => /Al arquero solo lo reemplaza otro portero/.test(x.t)),
      'FV53B1 · ' + rol + ': mismo aviso de arquero que en la cancha');
    assert.equal(c.D.modoCambio && c.D.modoCambio.casilla, 0,
      'FV53B1 · ' + rol + ': sigue esperando un destino válido');
    const c2 = crearContexto(rol, 'vivo', true);
    c2.D.mio = modeloBase();
    c2.T.fvPunto(punto(0));
    c2.T.fvIntercambiar();
    c2.T.fvPunto(punto(4));
    assert.equal(c2.D.cmp, null, 'FV53B1 · ' + rol + ': la cancha aplica la misma regla de arquero');
    assert.ok(c2.msgs.some((x) => /Al arquero solo lo reemplaza otro portero/.test(x.t)),
      'FV53B1 · ' + rol + ': mismo aviso por la cancha');
  }
  // Fuente por defecto: la regla del arquero también aplica.
  {
    const c = crearContexto('president', 'defecto', false);
    c.D.mio = modeloBase();
    c.T.fvFila(fila(0));
    c.T.fvCambiarPorSuplente();
    c.T.fvFila(fila(4));
    assert.equal(c.D.cmp, null, 'FV53B1 · en fuente por defecto el arquero tampoco se cambia por uno de campo');
    assert.ok(c.msgs.some((x) => /Al arquero solo lo reemplaza otro portero/.test(x.t)),
      'FV53B1 · aviso de arquero también en fuente por defecto');
    // Si el origen es de campo y el destino el arquero, rige la regla del intercambio.
    c.D.modoCambio = null; c.D.sel = null; c.D.cmp = null; c.msgs.length = 0;
    c.T.fvFila(fila(2));
    c.T.fvCambiarPorSuplente();
    c.T.fvFila(fila(0));
    assert.equal(c.D.cmp, null, 'FV53B1 · desde la lista, un titular de campo no intercambia con el arquero');
    assert.ok(c.msgs.some((x) => /jugador de campo: el arquero no se cambia/.test(x.t)),
      'FV53B1 · mismo aviso de destino arquero que en Intercambiar');
  }
}

/* ---------- 6 · textos/cableado ---------- */
{
  assert.match(vivo, /data-onclick="fvCambiarPorSuplente\(\)"[\s\S]{0,220}Cambiar o intercambiar/,
    'FV53B1 · el botón se llama «Cambiar o intercambiar»');
  assert.match(vivo, /window\.fvCambiarPorSuplente = fvCambiarPorSuplente;/,
    'FV53B1 · handler expuesto');
  assert.ok(!/Cambiar por suplente/.test(vivo), 'FV53B1 · sin el rótulo viejo en la UI');
  assert.match(cssVivo, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\.fv-intercambio-destino\{background:rgba\(240,123,40,\.06\);\s*border-color:rgba\(240,123,40,\.55\);\}/,
    'FV54 · los destinos de la lista usan un resalte naranja fijo sin animación');
  assert.match(cssVivo, /prefers-reduced-motion: reduce[\s\S]{0,400}\.fv-intercambio-sel\{animation:none;/,
    'FV53B1 · los destinos respetan movimiento reducido');
  assert.match(vivo, /if \(D\.modoCambio\)\{\s*D\.modoCambio = null; D\.sel = null; D\.banca = null; D\.cmp = null; D\.ver = null;/,
    'FV53B1 · Escape cancela la selección de cambio');
}

console.log('FV53B1 · intercambio de titulares desde el plantel: OK');
