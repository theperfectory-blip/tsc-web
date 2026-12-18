/* FV52 — pruebas de comportamiento de la ronda de correcciones de Jimbo.
   Carga funciones reales de formacion-vivo.js, mejoras-page.js y
   mejoras-cambio.js en vm (no solo texto):
   1. flechas de actitud atacante: 0, 1 y 2 activas, marcar, cancelar,
      reemplazar y las otras seis inertes sin marca;
   2. intercambio: cambiar el segundo jugador y actualizar la comparación;
   3. Deshacer conserva el submenú;
   4. Confirmar no cierra la ventana (defecto y vivo);
   5. bloqueo durante la animación y liberación al terminar o cancelar;
   6. sigla LIB del líbero;
   7. armarTacticaPedido sin posiciones y recuperarTacticaLocal;
   8. save-publicado.js cargado una sola vez.
   node tools/test-fv52.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const cssMc = fs.readFileSync(path.join(CSS, 'mejoras-cambio.css'), 'utf8');
const mejoras = fs.readFileSync(path.join(JS, 'mejoras-page.js'), 'utf8');
const mejorasMain = fs.readFileSync(path.join(JS, 'mejoras-page-main.js'), 'utf8');
const mcFuente = fs.readFileSync(path.join(JS, 'mejoras-cambio.js'), 'utf8');
const PES5_PLANTILLA = require(path.join(JS, 'pes5-plantilla.js'));

function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  assert.ok(a >= 0, 'existe ' + desde);
  const b = hasta ? vivo.indexOf(hasta, a + desde.length) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + desde);
  return vivo.slice(a, hasta ? b : b + 3);
}
function bloqueMejoras(desde, hasta){
  const a = mejoras.indexOf(desde);
  assert.ok(a >= 0, 'existe en mejoras-page ' + desde);
  const b = mejorarPageIndice(desde, hasta, a);
  assert.ok(b > a, 'cierra ' + desde);
  return mejoras.slice(a, b);
}
function mejorarPageIndice(desde, hasta, a){
  return hasta ? mejoras.indexOf(hasta, a + desde.length) : mejoras.indexOf('\n}\n', a);
}
const linea = (texto) => vivo.split('\n').find((l) => l.indexOf(texto) === 0);

/* ---------- 1. Flechas de actitud atacante ---------- */
const ARR = ['arriba','arriba-dcha','derecha','abajo-dcha','abajo','abajo-izq','izquierda','arriba-izq'];
{
  const ctx = { flechasTrasClic: null };
  vm.createContext(ctx);
  vm.runInContext(bloque('function flechasTrasClic(', 'const ESTRATEGIAS') + '\nthis.f = flechasTrasClic;', ctx);
  const f = ctx.f;
  // 0 activas: agrega directo.
  let r = f([], 'arriba', null);
  assert.equal(r.accion, 'agrega'); assert.deepEqual(Array.from(r.flechas), ['arriba']);
  assert.equal(r.candidata, 'arriba'); assert.equal(r.marcada, null);
  // 1 activa: agrega otra inactiva; tocar la activa la quita.
  r = f(['arriba'], 'abajo', null);
  assert.equal(r.accion, 'agrega'); assert.deepEqual(Array.from(r.flechas), ['arriba','abajo']);
  r = f(['arriba'], 'arriba', null);
  assert.equal(r.accion, 'quita'); assert.deepEqual(Array.from(r.flechas), []);
  // 2 activas sin marca: tocar una activa la marca sin cambiar flechas.
  r = f(['arriba','abajo'], 'abajo', null);
  assert.equal(r.accion, 'marca'); assert.deepEqual(Array.from(r.flechas), ['arriba','abajo']);
  assert.equal(r.marcada, 'abajo'); assert.equal(r.candidata, null);
  // 2 activas sin marca: las otras seis son inertes.
  for (const dir of ['arriba-dcha','derecha','abajo-dcha','abajo-izq','izquierda','arriba-izq']){
    const inerte = f(['arriba','abajo'], dir, null);
    assert.equal(inerte.accion, 'inerte', 'inactiva ' + dir + ' es inerte sin marca');
    assert.deepEqual(Array.from(inerte.flechas), ['arriba','abajo']);
    assert.equal(inerte.marcada, null); assert.equal(inerte.candidata, null);
  }
  // Con marca: tocar la marcada cancela; tocar la otra activa cambia la marca;
  // tocar una de las seis inactivas reemplaza a la marcada.
  r = f(['arriba','abajo'], 'arriba', 'arriba');
  assert.equal(r.accion, 'cancela'); assert.equal(r.marcada, null);
  assert.deepEqual(Array.from(r.flechas), ['arriba','abajo']);
  r = f(['arriba','abajo'], 'abajo', 'arriba');
  assert.equal(r.accion, 'marca'); assert.equal(r.marcada, 'abajo');
  r = f(['arriba','abajo'], 'derecha', 'arriba');
  assert.equal(r.accion, 'reemplaza'); assert.equal(r.candidata, 'derecha');
  assert.deepEqual(Array.from(r.flechas), ['derecha','abajo']); assert.equal(r.marcada, null);
}

/* Prueba de la UI real de la cruz, la previa y el clic con la regla pura. */
{
  const D = {
    mio: null, rival: null, capa: 'ataque', sel: 4, menu: 'individual', indSlot: 4, prev: null,
    flechaMarca: null, cmp: null, auto: null, fuente: 'vivo', variantes: { esquemas: [], reglaActitud: {} },
    cab: { lanzadores: {} }, orden: [], sent: [], msg: null, aplicando: false, pedidoAbierto: false,
    canchaFirma: null, arrastrado: false, ladoMio: 'local',
  };
  const llamadas = { pedir: [], pintar: 0 };
  const ctx = {
    D,
    window: {},
    esc: (v) => String(v == null ? '' : v),
    escA: (v) => String(v == null ? '' : v),
    util: () => ({ pctX: (x) => x, pctY: (x, y) => y, opcionesPosicion: () => [{ pos: 'CC', disponible: true }] }),
    nombreDe: (m, i) => (m.nombres && m.nombres[i]) || ('J' + i),
    jugadorDe: (m, i) => ({ dorsal: i + 1 }),
    dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
    esProgramado: () => false, esDefecto: () => false,
    SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att', MP: 'mid' },
    SIGLA_MARCAJE: ['MR','ZN','HN','HA'],
    ICONO: { prev: '<svg/>', next: '<svg/>' },
    ACTITUD: ['Alto','Normal','Bajo'], MARCAJE: ['Marcaje','Zonas','Al hombre normal','Al hombre agresivo'],
    PES5_PLANTILLA: {
      vectorFlechaCancha: (f) => [ARR.indexOf(f), 0],
      flechaDefensaHTML: () => '<svg class="fv-def"></svg>',
      brujulaFlechasHTML: (dirs) => '<div class="fv-compass">'
        + ARR.map((d) => '<button type="button" class="' + ((dirs || []).indexOf(d) >= 0 ? 'on' : '')
          + '" data-onclick="fvFlecha(this)" data-dir="' + d + '" aria-pressed="' + ((dirs || []).indexOf(d) >= 0) + '"><svg></svg></button>').join('')
        + '<span class="fv-centro"></span></div>',
    },
    flechaHTML: (dx, dy, color) => '<svg class="fv-arr" data-dx="' + dx + '" data-color="' + (color || '') + '"></svg>',
    condMini: () => '', condDesconocidaHTML: () => '', condIcono: () => '',
    puedeEditar: () => true, instantaneaSlots: (m) => m.slots.map((s) => Object.assign({}, s)),
    pedir: (txt) => { llamadas.pedir.push(txt); },
    guardarBorradorDefecto: () => {}, pintar: () => { llamadas.pintar++; },
    refrescarCancha: () => {}, rivalElegibleParaMarca: () => true, rivalesHTML: () => '',
    esVertical: () => false, cicloHTML: () => '', inicioSesion: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function flechasTrasClic(', 'const ESTRATEGIAS'),
    bloque('function previewSlot(', 'function puntosCanchaHTML('),
    'const FLECHAS = ' + JSON.stringify(ARR) + ';',
    'const FLECHA_TXT = {};',
    bloque('function capaOcultaPorPrevia(', 'function puntoCapaPrevio('),
    bloque('function puntoCapaPrevio(', 'function posicionCapaPrevia('),
    bloque('function posicionCapaPrevia(', 'function capaInteriorHTML('),
    bloque('function capaInteriorHTML(', 'function previewCapaHTML('),
    bloque('function previewCapaHTML(', 'function refrescarCancha('),
    bloque('function individualHTML(', 'function lanzadoresHTML('),
    bloque('function fvFlecha(', 'function fvIndAjuste('),
  ].join('\n') + '\nthis.T = { capaInteriorHTML, previewCapaHTML, individualHTML, fvFlecha };', ctx);

  function modelo(flechas){
    const slots = Array.from({ length: 11 }, (_, i) => ({
      x: 10 + i, y: 20 + i, pos: i ? 'CC' : 'PT', prof: 10 + i, lat: null, act: 1, mark: 0, rival: null,
      flechas: i === 4 ? flechas.slice() : [],
    }));
    return { slots, orden: slots.map((_, i) => i), nombres: {}, compas: null };
  }
  const activas = ['arriba','derecha'];
  D.mio = modelo(activas); D.capa = 'ataque'; D.sel = 4; D.indSlot = 4; D.prev = null; D.flechaMarca = null;
  // 2 activas sin marca: las otras seis quedan deshabilitadas en la cuadrícula;
  // la marcada se puede tocar y parpadea.
  const compasBase = ctx.T.individualHTML();
  assert.match(compasBase, /class="fv-flecha-inerte"[^>]*disabled aria-disabled="true"/, 'las inactivas se ven deshabilitadas sin marca');
  assert.doesNotMatch(compasBase, /fv-flecha-marcada/, 'sin marca nada parpadea');
  // Clic en una activa: marca, no encola y no cambia las flechas.
  const antesPedir = llamadas.pedir.length;
  ctx.T.fvFlecha({ dataset: { dir: 'arriba' } });
  assert.equal(D.flechaMarca && D.flechaMarca.dir, 'arriba', 'clic en activa marca la flecha');
  assert.deepEqual(Array.from(D.mio.slots[4].flechas), activas, 'marcar no cambia las flechas');
  assert.equal(llamadas.pedir.length, antesPedir, 'marcar no encola pedido');
  const compasMarca = ctx.T.individualHTML();
  assert.match(compasMarca, /fv-flecha-marcada/, 'la marcada se distingue en la cuadrícula');
  assert.match(cssVivo, /\.fv-root \.fv-compass button\.fv-flecha-marcada\{[^}]*animation:fv-ind-blink 1s steps\(1,end\) infinite;/, 'la marcada parpadea en fase');
  // Previa de una de las seis: la marcada sale, la candidata naranja aparece.
  D.prev = { tipo: 'flecha', casilla: 4, dir: 'abajo' };
  const htmlPrev = ctx.T.capaInteriorHTML(D.mio, false) + ctx.T.previewCapaHTML(D.mio, false);
  assert.equal((htmlPrev.match(/data-color="#FF8A3D"/g) || []).length, 1, 'la candidata es naranja');
  assert.match(htmlPrev, /fv-flecha-candidata/, 'la candidata existe con marca');
  assert.doesNotMatch(htmlPrev, /is-marcada/, 'la marcada se oculta al previsualizar el reemplazo');
  // Clic en inactiva con marca: reemplaza, encola y limpia la marca.
  ctx.T.fvFlecha({ dataset: { dir: 'abajo' } });
  assert.deepEqual(Array.from(D.mio.slots[4].flechas), ['abajo','derecha'], 'reemplaza la marcada');
  assert.equal(D.flechaMarca, null, 'reemplazar limpia la marca');
  assert.equal(llamadas.pedir.length, antesPedir + 1, 'reemplazar encola el cambio');
  // Clic en la marcada otra vez cancela la marca (sin tocar las flechas).
  D.mio = modelo(activas); D.flechaMarca = null; D.prev = null;
  ctx.T.fvFlecha({ dataset: { dir: 'arriba' } });
  ctx.T.fvFlecha({ dataset: { dir: 'arriba' } });
  assert.equal(D.flechaMarca, null, 'toque doble sobre la marcada cancela la marca');
  assert.deepEqual(Array.from(D.mio.slots[4].flechas), activas, 'cancelar no cambia las flechas');
  // Con 2 activas sin marca, clic en una inactiva no hace nada ni encola.
  D.mio = modelo(activas); D.flechaMarca = null; D.prev = null;
  const p0 = llamadas.pedir.length;
  ctx.T.fvFlecha({ dataset: { dir: 'abajo' } });
  assert.deepEqual(Array.from(D.mio.slots[4].flechas), activas, 'inactiva sin marca no cambia nada');
  assert.equal(llamadas.pedir.length, p0, 'inactiva sin marca no encola');
  assert.equal(D.flechaMarca, null, 'inactiva sin marca no marca');
  // Escape cancela la marca en el manejador real.
  assert.match(vivo, /if \(D\.flechaMarca\)\{\s*D\.flechaMarca = null; D\.prev = null; pintar\(\); e\.preventDefault\(\); return;\s*\}/,
    'Escape cancela la marca sin cerrar el submenú');
}

/* ---------- 2. Intercambio: cambiar segundo jugador y comparación en vivo ---------- */
{
  const llamadas = { abrirIndividual: [], pedir: [], msg: [], pintar: 0 };
  const D = {
    mio: null, rival: null, capa: 'estado', sel: null, menu: null, indSlot: null, ver: null,
    banca: null, cmp: null, prev: null, modoIntercambio: null, st: null, order: [], salidos: [],
    fuente: 'vivo', nombresPropios: new Map(),
  };
  const ctx = {
    D, window: {},
    esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
    nombreDe: (m, idx) => 'J' + idx, jugadorDe: (m, idx) => m.jugs[idx],
    dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
    condMini: () => '', condDesconocidaHTML: () => '',
    esDefecto: () => false, esProgramado: () => false, enPartido: () => false, esPortero: (m, idx) => idx === 0,
    abrirIndividual: (c) => { llamadas.abrirIndividual.push(c); },
    pedir: (txt, undo, ops) => { llamadas.pedir.push({ txt, ops }); },
    msg: (t, w) => { llamadas.msg.push({ t, w }); },
    nombreConDorsal: (m, idx) => 'J' + idx,
    puedeEditar: () => true, pintar: () => { llamadas.pintar++; },
    enfocarPrimerDestino: () => {},
    util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
    SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att' },
    SIGLA_MARCAJE: ['MR','ZN','HN','HA'],
    jugadorDe: (m, idx) => m.jugs[idx],
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(JS, 'sanitize.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(JS, 'pes5-plantilla.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(JS, 'mejoras-cambio.js'), 'utf8'), ctx);
  vm.runInContext([
    linea('function enModoIntercambio('),
    bloque('function intercambiar('),
    bloque('function entrarIntercambio('),
    bloque('function salirIntercambio('),
    bloque('function elegirDestinoIntercambio('),
    bloque('function confirmarIntercambio('),
    bloque('function fichaJugadorHTML(', 'function intercambioPanelHTML('),
    bloque('function intercambioPanelHTML(', 'function intercambioAccionesHTML('),
    bloque('function intercambioAccionesHTML(', 'function fichaHTML('),
    bloque('function fichaHTML(', 'function swapbarHTML('),
    bloque('function previewSlot(', 'function puntosCanchaHTML('),
    bloque('function puntosCanchaHTML(', 'function canchaHTML('),
    bloque('function fvPunto(', 'function fvFila('),
  ].join('\n') + '\nthis.T = { entrarIntercambio, elegirDestinoIntercambio, confirmarIntercambio, intercambioPanelHTML, puntosCanchaHTML, fvPunto };', ctx);
  const T = ctx.T;
  const jugador = (name, dorsal, primaryPos, positions) => ({
    name, dorsal, primaryPos, positions,
    stats: { atk: 80, def: 80, equ: 80, res: 80, vm: 80, ace: 80, rsp: 80, agi: 80, pcd: 80, vcd: 80,
      ppc: 80, vpc: 80, ppl: 80, vpl: 80, pre: 80, pot: 80, ted: 80, psf: 80, efe: 80, cab: 80, sal: 80, tec: 80, agr: 80 },
    sec: { ment: 80, cons: 5, gk: 50, teq: 80, cond: 5, wff: 5, wfa: 5, inj: 'B' },
    abilities: { passing: true }, height: 180, age: 25, foot: 'Der.',
  });
  const m = {
    orden: Array.from({ length: 32 }, (_, i) => i),
    slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : (i === 9 ? 'DC' : 'CT'), x: 10 + i, y: 20 + i })),
    jugs: Array.from({ length: 32 }, (_, i) => jugador('Jugador ' + i, i + 1, i === 0 ? 'GK' : 'CB', { CB: true })),
    aj: {}, cab: { lanzadores: {} },
  };
  D.mio = m;
  T.entrarIntercambio(1);
  T.elegirDestinoIntercambio(4);
  assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'intercambio', a: 1, b: 4 });
  // Cambiar el segundo desde la comparación (clic en otro punto) sin cerrar.
  T.elegirDestinoIntercambio(6);
  assert.equal(D.cmp.b, 6, 'tocar otro punto reemplaza al segundo');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 1, 'sigue en modo intercambio');
  assert.equal(m.orden[1], 1, 'no aplica nada hasta Confirmar');
  assert.match(T.intercambioPanelHTML(), /Jugador 6/, 'la comparación muestra al nuevo segundo en el momento');
  assert.doesNotMatch(T.intercambioPanelHTML(), /Jugador 4/, 'la comparación deja al segundo anterior');
  // FV52B: el reemplazo se hace tocando otro punto de la cancha.
  T.fvPunto({ dataset: { slot: '7' } });
  assert.equal(D.cmp.b, 7, 'tocar otro punto de la cancha reemplaza al segundo');
  assert.match(T.intercambioPanelHTML(), /Jugador 7/, 'la comparación muestra al nuevo segundo tocado');
  T.elegirDestinoIntercambio(6);
  // FV52B: sin flechas ‹ › en la tarjeta del segundo; se cambia tocando otro punto.
  assert.doesNotMatch(T.intercambioPanelHTML(), /mc-side-paso|fvCmpSegundo|data-paso=/, 'la tarjeta del segundo no tiene flechas');
  assert.ok(!/fvCmpSegundo|segundosIntercambio/.test(vivo), 'sin handler ni helper de flechas del segundo');
  assert.equal(typeof ctx.fvCmpSegundo, 'undefined', 'fvCmpSegundo ya no está exportado');
  assert.doesNotMatch(cssMc, /mc-side-paso/, 'sin CSS de flechas del segundo');
  // Arquero: no se elige como segundo si el primero es de campo.
  T.elegirDestinoIntercambio(0);
  assert.equal(D.cmp.b, 6, 'el arquero no reemplaza al segundo');
  assert.ok(llamadas.msg.some((x) => /arquero/i.test(x.t)), 'avisa que el arquero no se cambia');
  // FV54B: en la comparación los dos elegidos parpadean igual que la selección
  // normal; los demás titulares quedan como siempre y no hay clases naranjas.
  D.modoIntercambio = { casilla: 1 };
  D.cmp = { tipo: 'intercambio', a: 1, b: 6 };
  D.sel = 1; D.menu = null; D.capa = 'estado'; D.prev = null;
  const htmlPuntos = T.puntosCanchaHTML(m, { vertical: false });
  const conClase = (htmlPuntos.match(/class="[^"]*me sel-vivo[^"]*"/g) || []).length;
  assert.equal(conClase, 2, 'los dos elegidos de la comparación usan la selección normal parpadeante');
  assert.match(htmlPuntos, /class="[^"]*me sel-vivo[^"]*"[^>]*data-slot="1"/, 'el origen es el elegido que parpadea');
  assert.match(htmlPuntos, /class="[^"]*me sel-vivo[^"]*"[^>]*data-slot="6"/, 'el segundo también parpadea igual que la selección normal');
  assert.doesNotMatch(htmlPuntos, /fv-intercambio-(sel|destino)/, 'la comparación no usa clases naranjas');
  assert.match(cssVivo, /\.fv-root \.ep-pitch-dot\.sel-vivo\{animation:fv-ind-blink 1s steps\(1,end\) infinite;\}/, 'el elegido parpadea con la animación normal');
  assert.doesNotMatch(cssVivo, /fv-intercambio-(sel|destino)/, 'sin estilos naranjas de intercambio ni destinos');
  assert.match(cssVivo, /prefers-reduced-motion: reduce[\s\S]{0,400}\.ep-pitch-dot\.sel-vivo\{animation:none;outline:3px solid var\(--gold\);outline-offset:2px;\}/, 'respeta movimiento reducido con resalte dorado');
  D.cmp = null;
  const sinCmp = T.puntosCanchaHTML(m, { vertical: false });
  assert.equal((sinCmp.match(/class="[^"]*me sel-vivo[^"]*"/g) || []).length, 1, 'sin comparación sigue parpadeando solo el origen');
  D.modoIntercambio = null; D.sel = null;
  assert.doesNotMatch(T.puntosCanchaHTML(m, { vertical: false }), /fv-intercambio-(sel|destino)|me sel-vivo/, 'al volver/cancelar cesa el parpadeo');
  // Confirmar actualiza la comparación/orden y sale del modo.
  D.cmp = { tipo: 'intercambio', a: 1, b: 6 };
  D.modoIntercambio = { casilla: 1 };
  T.elegirDestinoIntercambio(1);
  assert.equal(D.cmp, null, 'tocar el primero en comparación vuelve a la elección');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 1, 'sigue en intercambio');
}

/* ---------- 3. Deshacer conserva el submenú, la selección y el foco ---------- */
{
  const focusCalls = [];
  const btn = { disabled: false, focus: (opts) => focusCalls.push(opts || true) };
  const D = {
    order: [], sent: [], menu: 'equipo', indSlot: null, sel: null, prev: null, banca: null, ver: null, cmp: null,
    host: { querySelector: (sel) => (sel === '.fv-pedido-deshacer' ? btn : null) },
    mio: { slots: [] }, modoAutoPrevio: null, msg: null,
  };
  let pintados = 0;
  const ctx = {
    D, console, JSON, Math, Number, String, Object, Array, Map, Set, Promise, Error,
    bloqueadoPorPedido: () => false,
    puedeEditar: () => true,
    guardarBorradorDefecto: () => {},
    esBaseDefecto: () => false,
    sincronizarModoAuto: () => {},
    consultar: () => {},
    pintar: () => { pintados++; },
    cerrar: () => { throw new Error('no debe cerrar'); },
  };
  vm.createContext(ctx);
  vm.runInContext([
    bloque('function deshacer('),
    bloque('function enfocarDeshacer('),
    bloque('function fvDeshacer('),
    bloque('function fvRestablecer('),
  ].join('\n') + '\nthis.T = { deshacer, fvDeshacer, fvRestablecer };', ctx);
  const T = ctx.T;
  let valor = 'inicial';
  D.menu = 'equipo'; D.sel = null; D.indSlot = null;
  D.order = [
    { txt: 'primero', clave: null, undo: () => { valor = 'inicial'; } },
    { txt: 'segundo', clave: null, undo: () => { valor = 'primero'; } },
  ];
  // Deshacer del pie: último cambio, sin volver al menú principal.
  T.fvRestablecer();
  assert.equal(valor, 'primero', 'Deshacer revierte el último cambio');
  assert.equal(D.order.length, 1, 'queda el cambio anterior en la cola');
  assert.equal(D.menu, 'equipo', 'sigue en el submenú actual (Ajustes)');
  assert.equal(pintados, 1, 'repinta una vez');
  assert.ok(focusCalls.length >= 1, 'el foco vuelve al botón Deshacer');
  // Submenú de Config. individual: conserva el jugador seleccionado si existe.
  valor = 'inicial'; pintados = 0; focusCalls.length = 0;
  D.menu = 'individual'; D.indSlot = 3; D.sel = 3;
  D.order = [{ txt: 'actitud', clave: 'ind:3:act', undo: () => { valor = 'inicial'; } }];
  T.fvRestablecer();
  assert.equal(D.menu, 'individual', 'Config. individual: sigue en el submenú');
  assert.equal(D.indSlot, 3, 'Config. individual: conserva la casilla del jugador');
  assert.equal(D.sel, 3, 'Config. individual: conserva al jugador seleccionado');
  assert.equal(D.order.length, 0, 'cola vacía tras deshacer el único cambio');
  assert.ok(focusCalls.length >= 1, 'foco en Deshacer tras el repintado');
  // El scroll lo conserva pintar() (ya restauraba .fv-body y .fv-panel-scroll).
  assert.match(vivo, /const scrollPanel = panelPrev \? panelPrev\.scrollTop : 0;[\s\S]{0,500}if \(panelAhora && scrollPanel\) panelAhora\.scrollTop = scrollPanel;/,
    'pintar conserva el scroll del panel al deshacer');
}

/* ---------- 4. Confirmar no cierra la ventana ---------- */
(async function(){
  // Defecto: enviarDefecto limpia pendientes, avisa y NO llama a cerrar().
  {
    const D = {
      abierto: true, aplicando: false, order: [{ txt: 'x' }], sent: [{ txt: 'y' }], msg: null,
      menu: 'individual', indSlot: 4, sel: 4, prev: null, flechaMarca: null, pedidoAbierto: true,
    };
    let cerrado = 0, pintados = 0;
    const ctx = {
      D, console,
      apiDefecto: () => ({ confirmar: async () => ({ ok: true }) }),
      salidaDefecto: () => ({ ids: [], orden: [], slots: [], items: [] }),
      pintar: () => { pintados++; }, msg: (t, w) => { D.msg = { t, w }; },
      cerrar: () => { cerrado++; }, esDefecto: () => true,
    };
    vm.createContext(ctx);
    vm.runInContext(bloque('async function enviarDefecto(', 'async function enviar()') + '\nthis.f = enviarDefecto;', ctx);
    await ctx.f();
    assert.equal(cerrado, 0, 'enviarDefecto no cierra la Formación');
    assert.equal(D.order.length + D.sent.length, 0, 'la lista de pendientes queda vacía');
    assert.ok(D.msg && /enviada/i.test(D.msg.t), 'muestra aviso de pedido enviado');
    assert.equal(D.menu, 'individual', 'conserva el submenú');
    assert.equal(D.indSlot, 4, 'conserva la Config. individual del jugador');
    assert.equal(D.aplicando, false, 'libera el estado de envío');
    assert.ok(pintados >= 1, 'repinta estando abierta');
  }
  // Vivo presidente: enviarPedido limpia pendientes, avisa y conserva el submenú.
  {
    const D = {
      abierto: true, fuente: 'vivo', ladoMio: 'local', mio: {}, order: [{ txt: 'a', ops: [{ op: 'mover', casilla: 1 }] }], sent: [],
      msg: null, pedido: null, salidos: [], aplicando: false, releerPendiente: false,
      lectura: { equipos: [] }, firmasPublicadas: null,
      menu: 'estrategia', sel: 2, indSlot: null,
    };
    let cerrado = 0, pintados = 0;
    const ctx = {
      D, console,
      pedidosApi: () => ({
        firmaBase: () => 'v1:abc',
        armar: (p) => Object.assign({ estado: 'pendiente' }, p),
        enviar: async () => 'pv_1',
      }),
      sesionActual: () => ({ uid: 'u1', teamId: '5', presidente: true }),
      itemsUnicos: (x) => x,
      opsDe: (x) => x.reduce((a, it) => a.concat(it.ops || []), []),
      leer: async () => {},
      pintar: () => { pintados++; }, msg: (t, w) => { D.msg = { t, w }; },
      iniciarTickPedido: () => {}, pararTickPedido: () => {},
      cerrar: () => { cerrado++; },
    };
    vm.createContext(ctx);
    vm.runInContext(bloque('async function enviarPedido(', 'async function fvCancelarPedido(') + '\nthis.f = enviarPedido;', ctx);
    await ctx.f(D.order.slice());
    assert.equal(cerrado, 0, 'enviarPedido no cierra la Formación');
    assert.equal(D.order.length, 0, 'pendientes vacíos tras enviar');
    assert.ok(D.msg && /enviado/i.test(D.msg.t), 'aviso de pedido enviado');
    assert.equal(D.pedido && D.pedido.estado, 'pendiente', 'muestra el estado del pedido');
    assert.equal(D.menu, 'estrategia', 'conserva el submenú en vivo');
    assert.equal(D.sel, 2, 'conserva la selección de jugador');
    assert.ok(pintados >= 1, 'repinta estando abierta');
  }
  // Vivo admin: aplicar limpia pendientes, avisa y no cierra.
  {
    const D = {
      abierto: true, avisoCambio: false, aplicando: false, order: [{ txt: 'a', clave: null, ops: [{ op: 'mover', casilla: 1 }] }], sent: [],
      salidos: [], msg: null, menu: 'individual', indSlot: 4, sel: 4, ladoMio: 'local', modoAutoPrevio: null,
      relecturaPropia: false, autoPausa: false,
    };
    let cerrado = 0;
    const ctx = {
      D, console,
      esAdmin: () => true, puedeEditar: () => true, opsDe: (x) => x.reduce((a, it) => a.concat(it.ops || []), []),
      itemsUnicos: (x) => x,
      quitarItems: (lista, items) => (lista || []).filter((x) => items.indexOf(x) < 0),
      pedirJson: async () => ({ ok: true, salieron: [] }),
      num: Number,
      msg: (t, w) => { D.msg = { t, w }; }, pintar: () => {},
      leer: async () => {},
      cerrar: () => { cerrado++; },
    };
    vm.createContext(ctx);
    vm.runInContext(bloque('async function aplicar(', '/* ---------- conexión') + '\nthis.f = aplicar;', ctx);
    await ctx.f(D.order.slice());
    assert.equal(cerrado, 0, 'aplicar no cierra la Formación');
    assert.equal(D.order.length, 0, 'pendientes vacíos tras aplicar');
    assert.ok(D.msg && /Aplicado/i.test(D.msg.t), 'aviso de envío al juego');
    assert.equal(D.menu, 'individual', 'conserva el submenú admin');
    assert.equal(D.sel, 4, 'conserva la selección admin');
  }
  // fvCmpConfirmar pasa bloqueo e intercambio a pintar (misma animación, con bloqueo).
  {
    const D = { cmp: { tipo: 'intercambio', a: 1, b: 6 } };
    let opts = null, confirmado = 0;
    const ctx = {
      D,
      puedeEditar: () => true,
      capturarPuntos: () => new Map([['1', { x: 1, y: 1 }], ['6', { x: 2, y: 2 }]]),
      confirmarIntercambio: () => { confirmado++; D.cmp = null; return true; },
      pintar: (o) => { opts = o; },
      enModoIntercambio: () => false, enfocarPrimerDestino: () => {},
      confirmarCmp: () => {},
    };
    vm.createContext(ctx);
    vm.runInContext(bloque('function fvCmpConfirmar(', 'function fvCapa(') + '\nthis.f = fvCmpConfirmar;', ctx);
    ctx.f();
    assert.equal(confirmado, 1);
    assert.ok(opts && opts.bloquear === true, 'Confirmar intercambio pide bloqueo durante la animación');
    assert.deepEqual(JSON.parse(JSON.stringify(opts.intercambio)), { a: 1, b: 6 }, 'animación de intercambio entre las dos casillas');
  }
  await continuar();
})().catch(function(e){ console.error(e); process.exit(1); });

async function continuar(){
/* ---------- 5. Bloqueo de la animación y liberación ---------- */
  {
    const attrs = {};
    const makeEl = (cls) => ({
      className: cls || '',
      classList: {
        set: new Set(),
        add(c){ this.set.add(c); },
        remove(c){ this.set.delete(c); },
        contains(c){ return this.set.has(c); },
      },
      setAttribute(k, v){ attrs[cls + ':' + k] = String(v); },
      removeAttribute(k){ delete attrs[cls + ':' + k]; },
      hasAttribute(k){ return Object.prototype.hasOwnProperty.call(attrs, cls + ':' + k); },
    });
    const root = makeEl('root');
    const modal = makeEl('modal');
    root.querySelector = (sel) => (sel === '.fv-modal' ? modal : null);
    const animations = [];
    const elPunto = (slot, left) => ({
      dataset: { slot: String(slot) },
      getBoundingClientRect: () => ({ left: left - 5, top: 95, width: 10, height: 10 }),
      animate(frames, options){
        let resolveFin, rejectFin;
        const finished = new Promise((res, rej) => { resolveFin = res; rejectFin = rej; });
        const anim = { frames, options, finished, resolve: resolveFin, reject: rejectFin };
        this._anim = anim;
        animations.push(anim);
        return anim;
      },
    });
    const dots = [elPunto(1, 100), elPunto(6, 200)];
    const host = {
      classList: { add(){}, remove(){}, contains(){ return false; } },
      querySelector: () => root,
      querySelectorAll: () => dots,
    };
    const D = { host };
    const ctx = {
      D, Map, console,
      esVertical: () => false,
      window: { matchMedia: () => ({ matches: false }) },
    };
    vm.createContext(ctx);
    vm.runInContext(bloque('function firmaCancha(', 'function pintar(') + '\nthis.api = { animarPuntos, liberarBloqueoAnimacion };', ctx);
    const api = ctx.api;
    const antes = new Map([['1', { x: 105, y: 100 }], ['6', { x: 105, y: 100 }]]);
    // Con bloqueo: root con clase y aria-busy, modal inert y aria-busy.
    api.animarPuntos(antes, { bloquear: true });
    assert.equal(animations.length, 2, 'anima los dos puntos que se mueven');
    assert.equal(animations[0].options.duration, 600, 'la animación dura 600 ms');
    assert.equal(root.classList.contains('fv-animando-puntos'), true, 'la raíz entra en modo animación');
    assert.equal(attrs['root:aria-busy'], 'true', 'la raíz queda aria-busy');
    assert.equal(modal.hasAttribute('inert'), true, 'el modal queda inert durante la animación');
    assert.equal(attrs['modal:aria-busy'], 'true', 'el modal queda aria-busy');
    // Al terminar las animaciones se libera todo.
    animations.forEach((a) => a.resolve());
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    assert.equal(root.classList.contains('fv-animando-puntos'), false, 'al terminar se quita la clase de animación');
    assert.equal(modal.hasAttribute('inert'), false, 'al terminar se libera inert');
    assert.equal(modal.hasAttribute('aria-busy'), false, 'al terminar se libera aria-busy');
    assert.equal(root.hasAttribute('aria-busy'), false, 'al terminar se quita aria-busy de la raíz');
    // Si la animación se cancela (finished rechaza), también se libera.
    animations.length = 0;
    api.animarPuntos(antes, { bloquear: true });
    assert.equal(modal.hasAttribute('inert'), true, 'bloquea de nuevo para la segunda animación');
    animations.forEach((a) => a.reject(new Error('cancelada')));
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    assert.equal(modal.hasAttribute('inert'), false, 'si la animación se cancela también se desbloquea');
    // Intercambio: cada punto arranca desde la posición del otro.
    animations.length = 0;
    const antesSwap = new Map([['1', { x: 105, y: 100 }], ['6', { x: 205, y: 100 }]]);
    api.animarPuntos(antesSwap, { intercambio: { a: 1, b: 6 } });
    const f1 = animations[0].frames[0].transform;
    const f6 = animations[1].frames[0].transform;
    assert.match(f1, /translate\(calc\(-50% \+ 105\.0px\)/, 'el punto de la casilla 1 arranca en la posición de la 6');
    assert.match(f6, /translate\(calc\(-50% \+ -95\.0px\)/, 'el punto de la casilla 6 arranca en la posición de la 1');
    // Sin bloqueo no toca inert/aria-busy.
    api.liberarBloqueoAnimacion();
    animations.length = 0;
    api.animarPuntos(antes, {});
    assert.equal(modal.hasAttribute('inert'), false, 'undo/auto/relectura no bloquean');
    animations.forEach((a) => a.resolve());
    // reduced-motion no anima ni bloquea.
    animations.length = 0;
    ctx.window.matchMedia = () => ({ matches: true });
    api.animarPuntos(antes, { bloquear: true });
    assert.equal(animations.length, 0, 'con movimiento reducido no anima');
    assert.equal(modal.hasAttribute('inert'), false, 'con movimiento reducido no bloquea');
  }

/* ---------- 6. Sigla LIB ---------- */
  {
    const D = {
      mio: null, rival: null, capa: 'pos', sel: 2, menu: 'individual', indSlot: 2, prev: null,
      flechaMarca: null, cmp: null, fuente: 'vivo', nombresPropios: new Map(), salidos: [], banca: null, ver: null,
    };
    const ctx = {
      D, window: {}, console,
      esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
      util: () => ({ pctX: (x) => x, pctY: (x, y) => y, opcionesPosicion: () => [{ pos: 'CT', disponible: true }] }),
      nombreDe: (m, i) => (m.nombres && m.nombres[i]) || ('J' + i),
      jugadorDe: (m, i) => ({ dorsal: i + 1 }),
      dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
      esProgramado: () => false, esDefecto: () => true, esVertical: () => false, enPartido: () => false,
      SIGLA_LINEA: { PT: 'gk', CT: 'def', LIB: 'def', CC: 'mid', DC: 'att' },
      SIGLA_MARCAJE: ['MR','ZN','HN','HA'],
      PPRINCIPAL_SIGLA: { GK: 'PT', CB: 'CT' }, PPRINCIPAL_LINEA: { GK: 'gk', CB: 'def' },
      ICONO: { prev: '<svg/>', next: '<svg/>' },
      ACTITUD: ['Alto','Normal','Bajo'], MARCAJE: ['Marcaje','Zonas','Al hombre normal','Al hombre agresivo'],
      PES5_PLANTILLA: {
        vectorFlechaCancha: () => [1, 0], flechaDefensaHTML: () => '<svg/>',
        brujulaFlechasHTML: () => '<div class="fv-compass"><span class="fv-centro"></span></div>',
      },
      flechaHTML: () => '<svg/>', condMini: () => '', condDesconocidaHTML: () => '', condIcono: () => '',
      tieneCondiciones: () => false, deltaHTML: () => '', dorsalHTML: () => '<span class="fv-dorsal">1</span>',
      casillasTapadasPorPrevia: () => [], cicloHTML: () => '',
    };
    vm.createContext(ctx);
    vm.runInContext([
      bloque('function flechasTrasClic(', 'const ESTRATEGIAS'),
      'const FLECHAS = ' + JSON.stringify(ARR) + ';',
      'const FLECHA_TXT = {};',
      bloque('function previewSlot(', 'function puntosCanchaHTML('),
      bloque('function puntoCapaPrevio(', 'function posicionCapaPrevia('),
      bloque('function posicionCapaPrevia(', 'function capaInteriorHTML('),
      bloque('function capaInteriorHTML(', 'function previewCapaHTML('),
      bloque('function puntosCanchaHTML(', 'function canchaHTML('),
      bloque('function posInfoHTML(', 'function moverACasilla('),
      bloque('function individualHTML(', 'function lanzadoresHTML('),
      bloque('function filaHTML(', 'function dorsalTexto('),
      bloque('function dorsalTexto(', 'function dorsalHTML('),
    ].join('\n') + '\nthis.T = { posicionCapaPrevia, capaInteriorHTML, puntosCanchaHTML, posInfoHTML, individualHTML, filaHTML };', ctx);
    const T = ctx.T;
    function modeloLibero(){
      const slots = Array.from({ length: 11 }, (_, i) => ({
        x: 10 + i, y: 20 + i, pos: i === 0 ? 'PT' : 'CT', prof: 10 + i, lat: null, act: 1, mark: 0, rival: null, flechas: [],
      }));
      return {
        slots, orden: slots.map((_, i) => i), nombres: { 2: 'Sosa', 3: 'Samuel' },
        cola: [], cond: null, sem: null, aj: { sistema: 1, libero: 2 }, cab: { lanzadores: {} },
      };
    }
    const m = modeloLibero();
    D.mio = m; D.rival = null; D.capa = 'pos'; D.sel = 2; D.menu = 'individual'; D.indSlot = 2; D.prev = null;
    assert.equal(T.posicionCapaPrevia(m, 2), 'LIB', 'cancha: posición del líbero es LIB');
    assert.match(T.capaInteriorHTML(m, false), /class="fv-ov fv-sig l-def is-sel"[^>]*>LIB</, 'capa de posición dibuja LIB');
    const puntos = T.puntosCanchaHTML(m, { vertical: false });
    assert.match(puntos, /data-slot="2" aria-label="Sosa, LIB"/, 'punto de la cancha muestra LIB en título/etiqueta');
    assert.match(T.posInfoHTML(), /<summary class="fv-poschip" aria-label="Posición">LIB</, 'tarjeta del jugador muestra LIB');
    assert.match(T.individualHTML(), /ep-line-def">LIB</, 'cabecera de Config. individual muestra LIB');
    assert.match(T.filaHTML(m, 2, 2, 'titular', false), /ep-form-cod ep-line-def">LIB</, 'plantel muestra LIB');
    // Cambio instantáneo al cambiar sistema o líbero.
    m.aj.sistema = 0;
    assert.equal(T.posicionCapaPrevia(m, 2), 'CT', 'sin líbero vuelve a CT');
    assert.doesNotMatch(T.capaInteriorHTML(m, false), />LIB</, 'cancha vuelve a CT sin líbero');
    assert.doesNotMatch(T.posInfoHTML(), /aria-label="Posición">LIB</, 'tarjeta vuelve a CT sin líbero');
    assert.doesNotMatch(T.individualHTML(), /ep-line-def">LIB</, 'Config. individual vuelve a CT sin líbero');
    assert.doesNotMatch(T.filaHTML(m, 2, 2, 'titular', false), />LIB</, 'plantel vuelve a CT sin líbero');
    m.aj.sistema = 1; m.aj.libero = 3;
    assert.equal(T.posicionCapaPrevia(m, 2), 'CT', 'al cambiar el líbero, la casilla 2 vuelve a CT');
    assert.equal(T.posicionCapaPrevia(m, 3), 'LIB', 'al cambiar el líbero, la casilla 3 queda LIB');
    assert.match(T.filaHTML(m, 3, 3, 'titular', false), /ep-form-cod ep-line-def">LIB</, 'el plantel cambia al instante');
  }

/* ---------- 7. armarTacticaPedido sin posiciones + recuperarTacticaLocal ---------- */
  {
    const ctx = { PES5_PLANTILLA: PES5_PLANTILLA };
    vm.createContext(ctx);
    vm.runInContext(bloqueMejoras('function armarTacticaPedido(', '/* Lateral del save:') + '\nthis.armar = armarTacticaPedido;', ctx);
    const slotsBase = Array.from({ length: 11 }, (_, i) => ({
      slot: i, prof: 10 + i, lat: 50, pos: i ? 'CT' : 'PT', posNombre: i ? 'CT' : 'PT',
      flechas: [0,0,0,0,0,0,0,0], actitudDef: 1,
    }));
    const publicada = {
      formacionCompleta: {
        bloques: { principal: { slots: JSON.parse(JSON.stringify(slotsBase)), sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 } },
        estrategia: { botones: [0,1,2,3], modo: 0 },
        lanzadores: { cornerIzq: 11, cornerDer: 12, tlLargo: 13, tlCorto: 14, penal: 15, capitan: 16 },
      },
      jugadores: [],
    };
    // Solo cambian posiciones (prof/lat/pos/posNombre) -> no viaja táctica.
    const soloPos = JSON.parse(JSON.stringify(publicada.formacionCompleta));
    soloPos.bloques.principal.slots[1].prof = 44;
    soloPos.bloques.principal.slots[1].lat = 99;
    soloPos.bloques.principal.slots[1].pos = 'DI';
    soloPos.bloques.principal.slots[1].posNombre = 'DI';
    assert.equal(ctx.armar(publicada, soloPos), null, 'armarTacticaPedido ignora posiciones cambiadas (viajan en formacion.slots)');
    // Cambian flechas y actitud -> el parcial solo lleva esos campos.
    const tactico = JSON.parse(JSON.stringify(publicada.formacionCompleta));
    tactico.bloques.principal.slots[2].prof = 44;
    tactico.bloques.principal.slots[2].lat = 99;
    tactico.bloques.principal.slots[2].pos = 'DD';
    tactico.bloques.principal.slots[2].posNombre = 'DD';
    tactico.bloques.principal.slots[2].flechas = [0,0,1,0,0,0,0,0];
    tactico.bloques.principal.slots[2].actitudDef = 2;
    const parcial = ctx.armar(publicada, tactico);
    const slot = parcial.bloques.principal.slots[0];
    assert.deepEqual(JSON.parse(JSON.stringify(slot)), { slot: 2, flechas: [0,0,1,0,0,0,0,0], actitudDef: 2 },
      'el parcial táctico solo manda flechas y actitudDef, nunca posiciones');
    for (const campo of ['prof','lat','pos','posNombre']){
      assert.equal(Object.prototype.hasOwnProperty.call(slot, campo), false, 'sin ' + campo + ' en el parcial');
    }
    // recuperarTacticaLocal: posiciones de la publicada; del borrador local solo lo táctico.
    const ctxRec = {
      PLAYERS: [], FORMATO_TACTICA: 3, claveTacticaLocal: () => 'tac',
      localStorage: { getItem: () => JSON.stringify({
        formatoTactica: 3,
        bloques: { principal: { slots: [
          { slot: 1, prof: 99, lat: 99, pos: 'DI', posNombre: 'DI', flechas: [0,1,0,0,0,0,0,0], actitudDef: 2 },
        ] } },
        lanzadores: { capitan: 8 },
      }) },
    };
    vm.createContext(ctxRec);
    vm.runInContext(bloqueMejoras('function recuperarTacticaLocal(', 'const FLECHAS_TACTICA') + '\nthis.rec = recuperarTacticaLocal;', ctxRec);
    const base = { bloques: { principal: { slots: [
      { slot: 1, prof: 14, lat: 64, pos: 'CT', posNombre: 'CT', flechas: [0,0,0,0,0,0,0,0], actitudDef: 1 },
    ] } }, lanzadores: { capitan: 11 } };
    const rec = ctxRec.rec(base);
    assert.equal(rec.bloques.principal.slots[0].prof, 14, 'posiciones: prof de la publicada');
    assert.equal(rec.bloques.principal.slots[0].lat, 64, 'posiciones: lat de la publicada');
    assert.equal(rec.bloques.principal.slots[0].pos, 'CT', 'posiciones: pos de la publicada');
    assert.equal(rec.bloques.principal.slots[0].posNombre, 'CT', 'posiciones: posNombre de la publicada');
    assert.deepEqual(Array.from(rec.bloques.principal.slots[0].flechas), [0,1,0,0,0,0,0,0], 'borrador local conserva flechas');
    assert.equal(rec.bloques.principal.slots[0].actitudDef, 2, 'borrador local conserva actitudDef');
    assert.equal(base.bloques.principal.slots[0].prof, 14, 'no muta la publicada');
    // La copia main no tiene estas funciones (la ruta no probadora usa el modal viejo).
    assert.equal(/function\s+armarTacticaPedido\s*\(/.test(mejorasMain), false, 'mejoras-page-main no define armarTacticaPedido');
    assert.equal(/function\s+recuperarTacticaLocal\s*\(/.test(mejorasMain), false, 'mejoras-page-main no define recuperarTacticaLocal');
  }

/* ---------- 8. save-publicado.js cargado una sola vez ---------- */
  {
    const html = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'mejoras.html'), 'utf8');
    const loader = fs.readFileSync(path.join(JS, 'mejoras-loader.js'), 'utf8');
    assert.equal((html.match(/<script src="js\/save-publicado\.js"><\/script>/g) || []).length, 1,
      'mejoras.html carga save-publicado.js una sola vez');
    assert.equal(loader.indexOf('js/save-publicado.js'), -1,
      'mejoras-loader.js no vuelve a cargar save-publicado.js');
    assert.match(loader, /const js = nuevo \? \[[^\]]*'js\/formacion-vivo\.js'\] : \[[^\]]*'js\/mejoras-page-main\.js'\]/,
      'el loader conserva las dos rutas (probador y main) sin save-publicado.js');
  }

/* ---------- 9. Apoyo visual de FV52 (comparación y navegación) ---------- */
  {
    assert.match(cssMc, /\.mc-head\{[^}]*align-items:stretch;/, 'las dos tarjetas de comparación se estiran a la misma altura');
    assert.match(cssMc, /\.mc-side\{[^}]*height:100%;/, 'cada tarjeta ocupa el alto de la fila');
    assert.match(cssMc, /\.mc-head \.mc-pos,\.mc-fhead \.mc-pos\{[^}]*font-size:9px;[^}]*min-height:16px;/, 'chips de posición reducidos a ~50 %');
    assert.match(cssMc, /\.mc-cmp \.mc-grp-hd\{text-align:center;\}/, 'títulos de sección centrados en la comparación');
    assert.doesNotMatch(mcFuente, /conEtiquetas|mc-half-tag mc-pl-out'>Sale|mc-half-tag mc-pl-in'>Entra/, 'sin etiquetas Sale/Entra junto a los títulos');
    assert.doesNotMatch(mcFuente, /fvCmpSegundo|mc-side-paso|cambiarSegundo/, 'htmlPanel ya no dibuja flechas para el segundo jugador');
    assert.doesNotMatch(cssVivo, /\.fv-tapado/, 'FV52B · sin CSS que oculte puntos reales en la previa');
    assert.match(cssVivo, /\.fv-root \.fv-prevcapa\{[^}]*z-index:6;/, 'FV52B · los chips dorados quedan por encima de las fichas azules');
    assert.match(cssVivo, /@media \(min-width: 900px\)\{[\s\S]*?\.fv-root \.fv-pitchcol \.fv-cancha \.ep-pitch-field\{max-width:min\(100%, calc\(\(min\(92vh, 960px\) - 382px\) \* 1\.55125\)\);margin-inline:auto;\}/,
      'FV52: el límite de alto del campo aplica a escritorio desde 900 px en ambas fuentes y con o sin pendientes');
  }

/* ---------- 10. FV52B: previa con azules visibles, pendientes, banca y nombres ---------- */
  {
    // 10.1 Previa de variante: las fichas azules reales quedan visibles (sin .fv-tapado).
    const ctxP = {
      D: {
        mio: null, rival: null, capa: 'estado', sel: null, menu: null, indSlot: null, banca: null, ver: null,
        cmp: null, salidos: [], flechaMarca: null, prev: null, nombresPropios: new Map(), fuente: 'vivo',
      },
      esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
      nombreDe: (m, idx) => 'J' + idx,
      jugadorDe: (m, idx) => ({ dorsal: String(idx + 1), id: 'r' + idx }),
      dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
      condMini: () => '<span class="fv-dotcond c2"></span>', condDesconocidaHTML: () => '',
      esProgramado: () => false, esDefecto: () => false, enPartido: () => false, esPortero: (m, idx) => idx === 0,
      util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
      SIGLA_LINEA: { PT: 'gk', CT: 'def', CC: 'mid', DC: 'att' },
    };
    vm.createContext(ctxP);
    vm.runInContext([
      bloque('function previewSlot(', 'function puntosCanchaHTML('),
      bloque('function puntosCanchaHTML(', 'function canchaHTML('),
    ].join('\n') + '\nthis.puntos = puntosCanchaHTML;', ctxP);
    const modeloPrev = {
      orden: Array.from({ length: 32 }, (_, i) => i),
      slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC', x: 10 + i, y: 20 + i })),
      cond: null, sem: null,
    };
    ctxP.D.mio = modeloPrev;
    ctxP.D.prev = { tipo: 'variante', puntos: Array.from({ length: 11 }, (_, i) => ({ casilla: i, x: 10 + i, y: 20 + i, dorsal: String(i + 1) })) };
    const dotsPrev = ctxP.puntos(modeloPrev, { vertical: false });
    assert.ok(!/fv-tapado/.test(dotsPrev), 'FV52B · con la previa activa no hay .fv-tapado en las fichas');
    assert.equal((dotsPrev.match(/data-slot="/g) || []).length, 11, 'FV52B · los 11 puntos azules reales siguen dibujados en la previa');
    assert.ok(!/\.fv-tapado/.test(cssVivo), 'FV52B · no queda CSS que oculte fichas azules');
    assert.match(cssVivo, /\.fv-root \.fv-prevcapa\{[^}]*z-index:6;/, 'FV52B · el chip dorado queda encima de la ficha azul');
    assert.doesNotMatch(vivo, /casillasTapadasPorPrevia/, 'FV52B · sin lógica de puntos tapados por previa');

    // 10.2 Detalle de cambios pendientes: sin texto de estado, X sin círculo y tarjetas con Deshacer discreto.
    const ctxPed = {
      D: {
        order: [{ txt: 'Redondo: actitud atacante arriba, abajo', ops: [] }], sent: [], msg: null, pedidoAbierto: true,
        aplicando: false, sel: null, banca: null, cmp: null, modoIntercambio: null, mio: null, avisoCambio: false,
        fuente: 'defecto', pedido: null, orderLen: 1,
      },
      esc: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])),
      escA: (v) => String(v == null ? '' : v), ICONO: { check: '<svg class="icn"></svg>', cerrar: '<svg class="icn"></svg>', lista: '<svg class="icn"></svg>' },
      esDefecto: () => true, puedeEscribir: () => true, bloqueadoPorPedido: () => false, vivoDesactualizada: () => false,
      pedidoEstadoHTML: () => '', cambiosPitchHTML: () => '', pintar: () => {},
    };
    vm.createContext(ctxPed);
    vm.runInContext(bloque('function pedidoHTML(', '/* R6') + '\nthis.pedidoHTML = pedidoHTML;', ctxPed);
    const popHTML = ctxPed.pedidoHTML();
    assert.ok(!/Se envía al confirmar/.test(popHTML), 'FV52B · el desplegable no muestra «Se envía al confirmar»');
    assert.ok(!/fv-pedido-pop-estado/.test(popHTML), 'FV52B · la cabecera del desplegable no lleva texto de estado');
    assert.match(popHTML, /class="fv-pedido-cerrar"[^>]*aria-label="Cerrar cambios pendientes"[^>]*><svg class="icn"/,
      'FV52B · la X conserva aria-label y es solo el ícono');
    assert.match(popHTML, /class="fv-pedido-item"><span class="fv-pedido-item-txt">Redondo: actitud atacante arriba, abajo<\/span><button type="button" class="fv-pedido-undo" data-onclick="fvDeshacer\(this\)" data-k="0">Deshacer<\/button><\/li>/,
      'FV52B · cada pendiente es una tarjeta con el nombre y su cambio y Deshacer discreto');
    assert.ok(!/class="fv-x"/.test(popHTML), 'FV52B · sin botón con borde dentro de la tarjeta');
    const cssCerrar = (cssVivo.match(/\.fv-root \.fv-pedido-cerrar\{[^}]*\}/) || [''])[0];
    assert.match(cssCerrar, /border:0;[^}]*border-radius:0;[^}]*background:transparent;/, 'FV52B · X sin borde, sin círculo ni fondo');
    assert.match(cssCerrar, /width:44px;height:44px;/, 'FV52B · X conserva área táctil de 44 px');
    const cssUndo = (cssVivo.match(/\.fv-root \.fv-pedido-undo\{[^}]*\}/) || [''])[0];
    assert.match(cssUndo, /border:0;[^}]*background:transparent;/, 'FV52B · Deshacer es un texto de acción sin caja ni borde');
    assert.match(cssUndo, /text-decoration:underline;/, 'FV52B · Deshacer se distingue como enlace discreto');
    assert.match(cssVivo, /\.fv-root \.fv-pedido-pop \.fv-pedido-item\{[^}]*background:var\(--fv-caja\);border:1px solid var\(--fv-borde\)/, 'FV52B · tarjeta pequeña dentro del panel');

    // 10.3 Suplentes y reservas: selección, reordenamiento de banca, cambio y reglas.
    let pedirCount = 0;
    const llamadas = { msg: [], pintar: 0 };
    const D = {
      mio: null, menu: null, indSlot: null, sel: null, banca: null, ver: null, cmp: null, prev: null,
      salidos: [], order: [], sent: [], msg: null, autoPausa: false, pedido: null, st: null, fuente: 'vivo',
      modoIntercambio: null,
    };
    const ctxB = {
      D, console, window: {}, esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
      nombreDe: (m, idx) => 'J' + idx, jugadorDe: (m, idx) => ({ id: 'r' + (idx + 1) }),
      esDefecto: () => false, esProgramado: () => false,
      enPartido: () => !!(D.st && D.st.partidoEmpezado),
      esPortero: (m, idx) => idx === 0,
      msg: (t, w) => { llamadas.msg.push({ t, w }); D.msg = { t, w }; },
      pedir: (txt, undo, ops) => { pedirCount++; D.order.push({ txt, undo, ops }); },
      guardarBorradorDefecto: () => {}, bloqueadoPorPedido: () => false,
      casillaDe: (m, idx) => m.orden.indexOf(idx),
      pintar: () => { llamadas.pintar++; },
    };
    vm.createContext(ctxB);
    vm.runInContext([
      linea('const MSG_RESERVA_PARTIDO ='),
      bloque('function tocarTitular(', 'function intercambiar('),
      bloque('function tocarBanca(', 'function abrirCmp('),
      bloque('function abrirCmp(', 'function pasarRoles('),
      bloque('function pasarRoles(', 'function aplicarCambio('),
      bloque('function aplicarCambio(', 'function confirmarCmp('),
      bloque('function confirmarCmp(', '/* ---------- esquema'),
    ].join('\n') + '\nthis.T = { tocarTitular, tocarBanca, moverBanca, abrirCmp, confirmarCmp };', ctxB);
    const T = ctxB.T;
    const modeloBanca = () => ({
      orden: Array.from({ length: 32 }, (_, i) => i),
      slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC', x: 10 + i, y: 20 })),
      cab: { lanzadores: {}, capitan: null }, cola: [], cambiosRestantes: 3,
    });
    // Tocar un suplente lo selecciona sin cambiar el panel; tocarlo de nuevo cancela.
    D.mio = modeloBanca();
    T.tocarBanca(11);
    assert.equal(D.banca, 11, 'FV52B · tocar un suplente lo selecciona');
    assert.equal(D.menu, null, 'FV52B · el panel derecho no cambia de menú');
    assert.equal(D.ver, null, 'FV52B · no se abre la ficha del suplente');
    T.tocarBanca(11);
    assert.equal(D.banca, null, 'FV52B · tocar el mismo suplente cancela la selección');
    assert.ok(/D\.banca != null\)\{ D\.banca = null; D\.cmp = null; D\.ver = null; pintar\(\); e\.preventDefault\(\); return;/.test(vivo),
      'FV52B · Escape cancela la selección de banca');
    // Otro suplente reordena la banca; queda un pendiente normal con deshacer.
    D.mio = modeloBanca(); D.order = []; D.banca = null; D.sel = null; pedirCount = 0;
    T.tocarBanca(11);
    T.tocarBanca(12);
    assert.equal(D.mio.orden[11], 12, 'FV52B · el segundo suplente pasa al lugar del primero');
    assert.equal(D.mio.orden[12], 11, 'FV52B · el primero pasa al lugar del segundo');
    assert.equal(D.banca, null, 'FV52B · tras reordenar se limpia la selección');
    assert.equal(D.order.length, 1, 'FV52B · el reordenamiento es un pendiente');
    assert.equal(D.order[0].ops[0].op, 'intercambiar', 'FV52B · usa la op intercambiar');
    assert.deepEqual([D.order[0].ops[0].casillaA, D.order[0].ops[0].casillaB], [11, 12], 'FV52B · casillas de banca en la op');
    D.order[0].undo();
    assert.equal(D.mio.orden[11], 11, 'FV52B · Deshacer devuelve la banca');
    assert.equal(D.mio.orden[12], 12, 'FV52B · Deshacer devuelve el orden original');
    // Suplente ↔ reserva: el reserva sube a la banca y el suplente baja a reservas.
    D.mio = modeloBanca(); D.order = []; D.banca = null; D.sel = null;
    T.tocarBanca(11);
    T.tocarBanca(23);
    assert.equal(D.mio.orden[11], 23, 'FV52B · el reserva sube a la banca');
    assert.equal(D.mio.orden[23], 11, 'FV52B · el suplente baja a reservas');
    assert.equal(D.order.length, 1, 'FV52B · el cambio banca/reserva es un pendiente');
    assert.match(D.order[0].txt, /^Banca: J11 ↔ J23$/, 'FV52B · el pendiente nombra el intercambio de banca');
    // Tocar un titular con un suplente seleccionado abre la comparación de cambio.
    D.mio = modeloBanca(); D.order = []; D.banca = null; D.sel = null; D.cmp = null;
    T.tocarBanca(11);
    T.tocarTitular(3);
    assert.deepEqual(JSON.parse(JSON.stringify(D.cmp)), { tipo: 'cambio', casilla: 3, entra: 11 },
      'FV52B · con un suplente elegido, tocar un titular abre la comparación');
    T.confirmarCmp();
    assert.equal(D.mio.orden[3], 11, 'FV52B · Confirmar hace entrar al suplente');
    assert.equal(D.mio.orden[11], 3, 'FV52B · el titular sale a la banca');
    assert.equal(D.order.length, 1, 'FV52B · el cambio entra como pendiente');
    assert.equal(D.order[0].ops[0].op, 'cambio', 'FV52B · usa la op cambio');
    // Con el partido empezado las reservas no pueden entrar ni subir a la banca.
    D.mio = modeloBanca(); D.order = []; D.banca = null; D.cmp = null; D.st = { partidoEmpezado: true };
    llamadas.msg = [];
    T.tocarBanca(23);
    assert.equal(D.banca, null, 'FV52B · con partido empezado no se selecciona una reserva');
    assert.ok(llamadas.msg.some((x) => /reservas no pueden entrar ni subir a la banca/i.test(x.t)),
      'FV52B · aviso claro al tocar una reserva con partido empezado');
    T.tocarBanca(11);
    T.tocarBanca(23);
    assert.equal(D.mio.orden[11], 11, 'FV52B · con partido empezado no se sube un reserva a la banca');
    assert.ok(llamadas.msg.some((x) => /reservas no pueden entrar ni subir a la banca/i.test(x.t)),
      'FV52B · aviso claro al intentar subir un reserva con partido empezado');
    D.st = null;
    // Los jugadores que ya salieron no vuelven.
    D.banca = null; D.salidos = [12]; llamadas.msg = [];
    T.tocarBanca(12);
    assert.equal(D.banca, null, 'FV52B · un jugador que salió no se selecciona');
    assert.ok(llamadas.msg.some((x) => /ya salió/i.test(x.t)), 'FV52B · avisa que el jugador ya salió');
    D.salidos = [];
    assert.ok(!/fichaBancaPanelHTML|fv-banca-ficha/.test(vivo), 'FV52B · sin ficha de banca en el panel');
    assert.doesNotMatch(cssVivo, /fv-intercambio-(sel|destino)/, 'FV52B/FV54B · sin estilos naranjas de intercambio');
    assert.match(cssVivo, /\.fv-root \.fv-bench \.ep-form-subbtn\.fv-fila\.sel-vivo,\s*\.fv-root \.ep-pitch-dot\.sel-vivo\{animation:fv-ind-blink 1s steps\(1,end\) infinite;\}/, 'FV52B/FV54B · la fila seleccionada usa el parpadeo de la selección normal');

    // 10.4 Pedido defecto → bancaSwaps (ordenarBancaSwaps) con suplente↔reserva y título.
    const ctxOrden = { console };
    vm.createContext(ctxOrden);
    vm.runInContext(bloque('function bancaParesDesdeOrden(', '/* FV24: salida de la fuente') + '\nthis.bancaPares = bancaParesDesdeOrden;', ctxOrden);
    const base = Array.from({ length: 32 }, (_, i) => i);
    const finalSwap = base.slice(); [finalSwap[11], finalSwap[23]] = [finalSwap[23], finalSwap[11]];
    const paresSwap = ctxOrden.bancaPares(base, finalSwap, (v) => 'r' + v);
    assert.deepEqual(JSON.parse(JSON.stringify(paresSwap)), [['r11', 'r23']], 'FV52B · suplente↔reserva viaja como par de bancaSwaps');
    const finalPromo = base.slice();
    [finalPromo[11], finalPromo[12]] = [finalPromo[12], finalPromo[11]];
    [finalPromo[5], finalPromo[11]] = [finalPromo[11], finalPromo[5]];
    const paresPromo = ctxOrden.bancaPares(base, finalPromo, (v) => 'r' + v);
    // Simula la Tool: primero titulares (ordenarTitulares), después bancaSwaps (ordenarBancaSwaps).
    const sim = base.slice();
    const finalTit = finalPromo.slice(0, 11);
    for (let s = 0; s < 11; s++){
      if (sim[s] === finalTit[s]) continue;
      const k = sim.indexOf(finalTit[s]);
      [sim[s], sim[k]] = [sim[k], sim[s]];
    }
    for (const [ia, ib] of paresPromo){
      const a = Number(String(ia).slice(1)), b = Number(String(ib).slice(1));
      const ca = sim.indexOf(a), cb = sim.indexOf(b);
      assert.ok(ca >= 11 && cb >= 11, 'FV52B · el par de banca está en banca tras colocar titulares');
      [sim[ca], sim[cb]] = [sim[cb], sim[ca]];
    }
    assert.deepEqual(sim, finalPromo, 'FV52B · el pedido reproduce el orden final aunque primero se reordene la banca y luego entre al 11');
    assert.match(bloqueMejoras('async function confirmarDefecto(', 'function opcionesPosicion('), /payload\.bancaPares/,
      'FV52B · confirmarDefecto pasa payload.bancaPares a FORM.bancaPares');

    // 10.5 Sin botón «Ver nombres completos» ni su estado/CSS/handler.
    assert.ok(!/Ver nombres completos|fvNombres|fv-btn-info|D\.nombres\b/.test(vivo), 'FV52B · sin botón ni handler/estado de nombres completos');
    assert.ok(!/fv-btn-info|fv-con-nombres|fv-fila-ener/.test(cssVivo), 'FV52B · sin CSS del botón ni de nombres completos');
  }

  console.log('FV52/FV52B: flechas, intercambio sin flechas, previa visible, pendientes, banca, nombres, Deshacer, Confirmar sin cerrar, animación/bloqueo, LIB y save único OK');
}
