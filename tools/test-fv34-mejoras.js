/* FV34 — cuatro arreglos de Formación en vivo:
   1. Vencimiento de pedidos a 10 min (VENCE_MS, constante única).
   2. Vista previa: al aplicar una opción no se mantiene; el foco que devuelve
      pintar() no la reactiva; con vista previa de marcaje/flecha/rival/rápida
      en una casilla, la capa real de esa casilla no se dibuja debajo.
   3. Submenú con memoria: aplicar una opción no cambia el menú, el esquema ni
      la pestaña (solo «Volver» o cerrar cambian de nivel).
   4. Config. rápida: el texto de nivel usa NIVEL y nunca sale «undefined».

   Usa el formacion-vivo.js y pedidos-vivo.js reales (bloques extraídos) con
   stubs mínimos del DOM, como test-fv27-variantes-pedido.js.

   node tools/test-fv34-mejoras.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const pedidos = fs.readFileSync(path.join(JS, 'pedidos-vivo.js'), 'utf8');

/* Bloque de una función de nivel superior: desde `function nombre(` hasta el
   cierre `}` que queda en columna 0. */
function funcion(nombre){
  const a = vivo.indexOf('function ' + nombre + '(');
  assert.ok(a >= 0, 'existe la función ' + nombre);
  const b = vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'la función ' + nombre + ' cierra');
  return vivo.slice(a, b + 3);
}
/* Constante de una sola línea (NIVEL, ABC, SIGLA_MARCAJE...). */
function constante(nombre){
  const m = vivo.match(new RegExp('^const ' + nombre + ' = .*;$', 'm'));
  assert.ok(m, 'existe la constante ' + nombre);
  return m[0];
}

/* ---------- 1. vencimiento ---------- */
const PV = vm.runInNewContext(pedidos + '\n;PEDIDOS_VIVO', { console: console, Date: Date, JSON: JSON });
assert.equal(PV.VENCE_MS, 10 * 60 * 1000, 'VENCE_MS son 10 minutos');
{
  const t0 = 1_800_000_000_000;
  const pedido = { creadoEn: t0 };
  assert.equal(PV.haVencido(pedido, t0 + 9 * 60 * 1000 + 59 * 1000), false, 'a los 9:59 todavía se puede aprobar');
  assert.equal(PV.haVencido(pedido, t0 + 10 * 60 * 1000 + 1000), true, 'a los 10:01 ya venció');
  assert.equal(PV.restanteMs(pedido, t0), 10 * 60 * 1000, 'la cuenta atrás parte de 10:00');
  assert.equal(PV.haVencido({ creadoEn: null }, t0), false, 'sin hora del servidor no se afirma que venció');
}
/* Las reglas solo piden venceEn int: no dependen de los 3 minutos. */
const reglas = fs.readFileSync(path.join(RAIZ, 'firebase', 'firestore.rules'), 'utf8');
assert.ok(/venceEn is int/.test(reglas), 'las reglas exigen venceEn int');
assert.ok(!/180000|3 \* 60|venceEn\s*[<>=]+\s*request/.test(reglas), 'las reglas no fijan 3 minutos');

/* ---------- código de formacion-vivo.js (bloques reales) ---------- */
const CODIGO = [
  constante('NIVEL'), constante('ABC'), constante('SIGLA_MARCAJE'), constante('ACTITUD'), constante('MARCAJE'),
  'const SIGLA_LINEA = {};',
  'const AJUSTES = [' + "['nivel','nivelAtaqueDefensa','Nivel ataq./def.',NIVEL],['sistema','sistemaDefensivo','Sistema defensivo',['Normal','Líbero','Defensa en línea']],['linea','lineaDefensiva','Línea defensiva',ABC],['presion','zonaPresion','Presión',ABC],['offside','fueraDeJuego','Fuera de juego',ABC],['contra','contraataque','Contraataque',ABC]" + '];',
  'const LANZADORES = [' + "['ckl','cornerIzquierdo','Córner izq.'],['cap','capitan','Capitán']" + '];',
  'const ESTRATEGIAS = ["a","b","c","d"];',
  'const FLECHAS = ["f0","f1","f2","f3","f4","f5","f6","f7"];',
  'const FLECHA_TXT = {};',
  'const TOQUE_LARGO = { timer: 0, activo: false, x0: 0, y0: 0 };',
  'let _restaurandoFoco = false;',
  funcion('esFocoVisible'),
  funcion('marcajeAlHombre'),
  funcion('rivalElegibleParaMarca'),
  funcion('flechasTrasClic'),
  'const FLECHA_LADO_D = 0.62;',
  'const FLECHAS_CERCA_COS = Math.cos(30 * Math.PI / 180);',
  funcion('previewSlot'),
  funcion('claseFichaPrevia'),
  funcion('flechasMismaDireccion'),
  funcion('previaFlechaCandidata'),
  funcion('capaOcultaPorPrevia'),
  funcion('puntoCapaPrevio'),
  funcion('posicionCapaPrevia'),
  funcion('capaInteriorHTML'),
  funcion('presetTexto'),
  funcion('resultadoVariante'),
  funcion('fichasFormacion'),
  funcion('previewFormacionVigente'),
  funcion('aplicarVariante'),
  funcion('fvEsqVariante'),
  funcion('sincronizarModoAuto'),
  funcion('fvIndAjuste'),
  funcion('fvFlecha'),
  funcion('fvRival'),
  funcion('fvAjuste'),
  funcion('fvEstrategia'),
  funcion('fvLanzador'),
  funcion('fvIndSlot'),
].join('\n');

/* Modelo de prueba: 11 casillas con posiciones en x/y distintas. */
function modelo(){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push({ x: 10 + i * 4, y: 20 + i * 3, pos: 'CT', prof: 5, lat: 6, act: 1, mark: 0, rival: null, flechas: [], codigo: 1 });
  }
  return {
    slots: slots,
    orden: slots.map((s, i) => i),
    aj: { nivel: 0, sistema: 0, linea: 0, presion: 0, offside: 0, contra: 0 },
    cab: { lanzadores: { ckl: 0, cap: 0 }, capitan: 0, botones: [0, 0, 0, 0] },
  };
}

let pedidosHechos = [];
let pintados = 0;
const D = {};
function reiniciarD(){
  const m = modelo();
  Object.assign(D, {
    mio: m, rival: null, abierto: true, capa: 'marcaje', prev: null, indSlot: 3, sel: null,
    menu: null, menuNivel: null, esqSel: null, varSel: null, order: [], sent: [], banca: null,
    ver: null, cmp: null, modoAutoPrevio: null, variantes: { reglaActitud: {} }, capaFirma: null,
    msg: null, canchaFirma: null, host: null, aplicando: false,
  });
  pedidosHechos = [];
}
reiniciarD();

const ctx = {
  console, JSON, Math, Number, String, Object, Array, Map, Set, Promise, Error,
  PES5_PLANTILLA: {
    vectorFlechaCancha: () => [1, 0],
    flechaDefensaHTML: () => '<d></d>',
  },
  flechaHTML: () => '<f></f>',
  util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
  nombreDe: () => 'Jugador',
  jugadorDe: (m, indice) => (indice == null ? null : { dorsal: Number(indice) + 1 }),
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  esDefecto: () => false,
  puedeEditar: () => true,
  guardarBorradorDefecto: () => {},
  capturarPuntos: () => new Map(),
  pintar: () => { pintados++; },
  pedir: (txt) => { pedidosHechos.push(txt); },
  instantaneaSlots: (m) => m.slots.map((s) => Object.assign({}, s)),
  /* Variante de prueba: mueve a los 11 y deja el esquema y la variante elegidos. */
  varianteSel: () => ({ esquema: { nombre: '4-3-A-1' }, variante: { nombre: 'Variante 2', puestos: new Array(11).fill(0).map(() => ({})) } }),
  destinosVariante: () => new Array(11).fill(0).map((_, i) => ({ prof: 7, lat: 4, pos: 'CT', x: 50 + i, y: 50 })),
  SIGLA_LINEA: {},
  D: D,
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(CODIGO, ctx);
const F = vm.runInContext('({ presetTexto, aplicarVariante, fvEsqVariante, fvIndAjuste, fvFlecha, fvRival, fvAjuste, fvEstrategia, fvLanzador, fvIndSlot, capaInteriorHTML, esFocoVisible })', ctx);

/* ---------- 2. vista previa ---------- */
{
  // (a) aplicar una opción de marcaje limpia la vista previa.
  reiniciarD();
  D.indSlot = 3;
  D.prev = { tipo: 'mark', casilla: 3, valor: 2 };
  F.fvIndAjuste('mark', 1);
  assert.equal(D.prev, null, 'aplicar marcaje limpia D.prev');
  assert.equal(D.mio.slots[3].mark, 1, 'el marcaje sí se aplicó');

  // (a) FV42: aplicar una variante en Alineación deja las fichas vigentes en las
  // casillas nuevas (no vuelve a los puntos); fuera de Alineación se limpia.
  reiniciarD();
  D.prev = { tipo: 'variante', puntos: [] };
  D.esqSel = 2; D.varSel = 1; D.menu = 'alineacion';
  F.fvEsqVariante({ dataset: { i: '1' } });
  assert.ok(D.prev && D.prev.tipo === 'variante', 'FV42 · aplicar una variante en Alineación deja la vista previa de fichas');
  assert.equal(D.prev.puntos.length, 11, 'FV42 · las fichas vigentes son los 11 titulares');
  assert.equal(D.prev.puntos[0].x, 50, 'FV42 · las fichas quedan en las casillas nuevas');
  assert.equal(D.prev.puntos[10].y, 50, 'FV42 · también la última casilla en su destino');
  reiniciarD();
  D.prev = { tipo: 'variante', puntos: [] };
  D.esqSel = 2; D.varSel = 1; D.menu = 'equipo';
  F.fvEsqVariante({ dataset: { i: '1' } });
  assert.equal(D.prev, null, 'fuera de Alineación aplicar una variante limpia D.prev');

  // (a) el foco de teclado solo abre la vista previa con :focus-visible.
  const conFoco = (foco) => ({ matches: (s) => s === ':focus-visible' && foco });
  assert.equal(F.esFocoVisible(conFoco(true)), true, 'foco de teclado: hay vista previa');
  assert.equal(F.esFocoVisible(conFoco(false)), false, 'foco de clic: no hay vista previa');

  // (b) con vista previa de marcaje en la casilla 3, su sigla real no se dibuja.
  reiniciarD();
  D.capa = 'marcaje';
  D.prev = { tipo: 'mark', casilla: 3, valor: 2 };
  const v = {};
  const html = F.capaInteriorHTML(D.mio, v);
  const pos3 = 'left:' + D.mio.slots[3].x + '%;top:' + D.mio.slots[3].y + '%';
  const pos4 = 'left:' + D.mio.slots[4].x + '%;top:' + D.mio.slots[4].y + '%';
  // FV36: la vista previa de marcaje ya no dibuja sigla; la real se queda («solo el valor real»).
  assert.ok(html.indexOf(pos3) >= 0, 'FV36 · la sigla real sigue visible con vista previa de marcaje');
  assert.ok(html.indexOf(pos4) >= 0, 'las demás casillas siguen mostrando su sigla');
  D.prev = null;
  assert.ok(F.capaInteriorHTML(D.mio, v).indexOf(pos3) >= 0, 'sin vista previa la sigla vuelve');

  // (b) flecha de ataque: la flecha efectiva se conserva durante la previa.
  reiniciarD();
  D.capa = 'ataque';
  D.mio.slots[2].flechas = ['f0'];
  D.prev = { tipo: 'flecha', casilla: 2, dir: 'f1' };
  const pos2 = 'left:' + D.mio.slots[2].x + '%;top:' + D.mio.slots[2].y + '%';
  assert.ok(F.capaInteriorHTML(D.mio, v).indexOf(pos2) >= 0, 'con vista previa de flecha, se conserva la flecha efectiva');
  D.prev = null;
  assert.ok(F.capaInteriorHTML(D.mio, v).indexOf(pos2) >= 0, 'sin vista previa la flecha real vuelve');

  // (b) Config. rápida: actitud y flechas del plan ocultan las reales de esa casilla.
  reiniciarD();
  D.capa = 'defensa';
  D.prev = { tipo: 'rapida', plan: { profundidad: {}, actitud: { 5: 0 }, flechas: { 5: [] } } };
  const pos5 = 'left:' + D.mio.slots[5].x + '%;top:' + D.mio.slots[5].y + '%';
  assert.ok(F.capaInteriorHTML(D.mio, v).indexOf(pos5) < 0, 'Config. rápida: la actitud real de la casilla queda oculta');
}

/* ---------- 3. submenú con memoria ---------- */
{
  // Alineación: esquema y variante se quedan; el menú no vuelve al principal.
  reiniciarD();
  D.menu = 'alineacion'; D.esqSel = 2; D.varSel = null;
  F.fvEsqVariante({ dataset: { i: '1' } });
  assert.equal(D.menu, 'alineacion', 'Alineación: sigue en el submenú');
  assert.equal(D.esqSel, 2, 'Alineación: sigue en el mismo esquema');
  assert.equal(D.varSel, 1, 'Alineación: queda la variante elegida');

  // Individual › Actitud defensiva.
  reiniciarD();
  D.menu = 'individual'; D.menuNivel = 'Actitud defensiva';
  F.fvIndAjuste('act', 1);
  assert.equal(D.menu, 'individual', 'Individual: sigue en Config. individual');
  assert.equal(D.menuNivel, 'Actitud defensiva', 'Individual › Actitud: mismo submenú');

  // Individual › Actitud atacante.
  reiniciarD();
  D.menu = 'individual'; D.menuNivel = 'Actitud atacante';
  F.fvFlecha({ dataset: { dir: 'f1' } });
  assert.equal(D.menu, 'individual');
  assert.equal(D.menuNivel, 'Actitud atacante', 'Individual › Actitud atacante: mismo submenú');

  // Individual › Rival.
  reiniciarD();
  D.menu = 'individual'; D.menuNivel = 'Marca'; D.rival = { orden: [], slots: [] };
  F.fvRival('3');
  assert.equal(D.menu, 'individual');
  assert.equal(D.menuNivel, 'Marca', 'Individual › Rival: mismo submenú');

  // Ajustes de equipo.
  reiniciarD();
  D.menu = 'equipo';
  F.fvAjuste('nivel', 1);
  assert.equal(D.menu, 'equipo', 'Equipo: sigue en Ajustes de equipo');

  // Estrategia.
  reiniciarD();
  D.menu = 'estrategia';
  F.fvEstrategia({ dataset: { i: '2' }, value: '3' });
  assert.equal(D.menu, 'estrategia', 'Estrategia: sigue en el submenú');

  // Lanzador / capitán.
  reiniciarD();
  D.menu = 'lanzador';
  F.fvLanzador({ dataset: { k: 'cap' }, value: '4' });
  assert.equal(D.menu, 'lanzador', 'Lanzador: sigue en el submenú');

  // Config. rápida: el código de fvPreset no toca el menú ni el nivel.
  const preset = vivo.slice(vivo.indexOf('function fvPreset('), vivo.indexOf('\n}\n', vivo.indexOf('function fvPreset(')));
  assert.ok(!/D\.menu\s*=|D\.menuNivel\s*=|D\.esqSel\s*=/.test(preset), 'Config. rápida no cambia el submenú');
  assert.ok(/D\.prev = null;[^\n]*\n\s*guardarBorradorDefecto\(\);\s*pintar\(\{ antes: antesPuntos, bloquear: true \}\);/.test(preset), 'Config. rápida limpia la vista previa antes de pintar y bloquea durante la animación');
}

/* ---------- 4. Config. rápida sin «undefined» ---------- */
{
  const todoAtaque = { id: 'todo-ataque', nombre: 'Todo ataque', ajustes: { nivel: 3, linea: 0, presion: 0, fueraDeJuego: 1, contraataque: 0 } };
  const texto = F.presetTexto(todoAtaque);
  assert.equal(texto, 'Nivel Auto atq. · Línea A · Presión A · Fuera de juego B · Contraataque A', 'texto de Todo ataque');
  // Forma del plan de la alineación (claves del modelo).
  const plan = { ajustes: { nivel: 0, linea: 2, presion: 1, offside: 0, contra: 2 }, profundidad: {}, flechas: {}, actitud: {} };
  assert.equal(F.presetTexto(plan), 'Nivel Manual · Línea C · Presión B · Fuera de juego A · Contraataque C', 'texto del plan con claves del modelo');
  for (let n = 0; n <= 3; n++){
    assert.ok(F.presetTexto({ ajustes: { nivel: n } }).indexOf('undefined') < 0, 'nivel ' + n + ' sin undefined');
  }
  assert.ok(F.presetTexto({ ajustes: { nivel: 9 } }).indexOf('undefined') < 0, 'un nivel fuera de rango se omite');
}

console.log('test-fv34-mejoras: OK (vencimiento 10 min, vista previa, submenú con memoria y texto de Config. rápida)');
