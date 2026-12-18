/* FV28 · punto 8 — lanzadores y capitán en la formación por defecto.

   La plantilla publicada (pes5_plantillas/29, formacionCompleta.lanzadores) guarda
   cada lanzador como CASILLA DE PLANTEL 0..31 (la de pes5-editor). El modelo
   defecto los tomaba como ID de registro y quedaba todo en null. Esta prueba usa
   esos mismos valores y el código real de formacion-vivo.js, mejoras-page.js y
   pes5-tool.js (funciones extraídas por llaves).

   Ida y vuelta: sin cambios → pedido sin lanzadores; cambiar el capitán → el pedido
   lleva el registro del nuevo capitán y la Tool lo escribe como casilla de plantel.

   La fuente vivo (modeloDe) usa el mismo espacio de índices del puente: se prueba
   aparte con un contrato de ejemplo.

   node tools/test-fv28-lanzadores.js
*/
'use strict';
(async function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const JS = path.join(__dirname, '..', 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const mejoras = fs.readFileSync(path.join(JS, 'mejoras-page.js'), 'utf8');
const tool = fs.readFileSync(path.join(JS, 'pes5-tool.js'), 'utf8');

/* Extrae `function nombre(...) { ... }` por balance de llaves. */
function extraerFuncion(texto, nombre){
  const i = texto.indexOf('function ' + nombre + '(');
  assert.ok(i >= 0, 'se encuentra ' + nombre);
  let j = texto.indexOf('{', i), n = 0;
  for (let k = j; k < texto.length; k++){
    if (texto[k] === '{') n++;
    else if (texto[k] === '}'){ n--; if (n === 0) return texto.slice(i, k + 1); }
  }
  throw new Error('no cierra ' + nombre);
}
/* Extrae `const NOMBRE = {…};` o `const NOMBRE = […];` por balance de corchetes. */
function extraerConst(texto, nombre){
  const cabecera = ['const ' + nombre + ' = {', 'const ' + nombre + ' = ['];
  const i = cabecera.map((c) => texto.indexOf(c)).filter((x) => x >= 0).sort((a, b) => a - b)[0];
  assert.ok(i != null, 'se encuentra const ' + nombre);
  const abre = texto[texto.indexOf('=', i) + 2];
  const cierra = abre === '{' ? '}' : ']';
  let n = 0;
  for (let k = texto.indexOf(abre, i); k < texto.length; k++){
    if (texto[k] === abre) n++;
    else if (texto[k] === cierra){ n--; if (n === 0) return texto.slice(i, k + 1) + ';'; }
  }
  throw new Error('no cierra ' + nombre);
}

/* ---------- la plantilla publicada (valores de pes5_plantillas/29) ---------- */
const LANZADORES_PUBLICADOS = { cornerIzq: 30, cornerDer: 5, tlLargo: 5, tlCorto: 30, penal: 5, capitan: 25 };
const registroDe = (slot) => 1000 + slot;
const plantel = Array.from({ length: 32 }, (_, s) => ({ id: 'r' + registroDe(s), slot: s, name: 'Jugador ' + s, dorsal: s + 1, primaryPos: 'CMF', stats: {}, sec: {}, abilities: {}, positions: {} }));
/* Titulares en cancha: casilla k → slot. El capitán (slot 25) es titular en la casilla 8;
   el slot 8 pasa a la banca. */
const titularesSlots = [0, 1, 2, 3, 4, 5, 6, 7, 25, 9, 10];
const bancaSlots = [8].concat(Array.from({ length: 21 }, (_, i) => 11 + i));
const CODIGOS = [0, 1, 1, 1, 4, 4, 1, 1, 8, 9, 10];
const bloqueDe = () => ({
  slots: titularesSlots.map((slot, k) => ({ slot: k, prof: 20 + k, lat: k === 0 ? null : 20 + k, pos: CODIGOS[k], flechas: [0, 0, 0, 0, 0, 0, 0, 0], actitudDef: 1 })),
  sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0,
});
const formacionCompleta = {
  bloques: { principal: bloqueDe(), a: bloqueDe(), b: bloqueDe() },
  estrategia: { botones: [0, 0, 0, 0], modo: 0 },
  lanzadores: JSON.parse(JSON.stringify(LANZADORES_PUBLICADOS)),
};
const publicada = { formacionCompleta: formacionCompleta, jugadores: plantel.map((p) => ({ id: p.id, slot: p.slot, name: p.name })) };
/* El «borrador» que arma la pantalla: el draft (11 titulares) y la banca. */
const draft = titularesSlots.map((slot, k) => ({ id: 'r' + registroDe(slot), x: 20 + k, y: 20 + k }));
const banca = bancaSlots.map((slot) => 'r' + registroDe(slot));
const datos = { tactica: JSON.parse(JSON.stringify(formacionCompleta)), players: plantel, draft: draft, banca: banca };

/* ---------- modelo defecto (formacion-vivo.js) ---------- */
const ctxModelo = {
  PES5_PLANTILLA: PES5_PLANTILLA,
  FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
  window: null, console: console, Math, Number, String, Object, Array, JSON, Map, Set,
};
ctxModelo.window = ctxModelo;
vm.createContext(ctxModelo);
vm.runInContext([
  extraerFuncion(vivo, 'reg'), extraerFuncion(vivo, 'num'), extraerFuncion(vivo, 'util'),
  extraerFuncion(vivo, 'filaLateral'), extraerFuncion(vivo, 'latDeFila'),
  extraerFuncion(vivo, 'slotDefecto'), extraerFuncion(vivo, 'flechasDeBytes'),
  extraerFuncion(vivo, 'jugadorPublicado'), extraerFuncion(vivo, 'modeloDefectoDe'),
  extraerConst(vivo, 'CODIGO_SIGLA'),
  'this.modeloDefectoDe = modeloDefectoDe;',
].join('\n'), ctxModelo);

/* ---------- pedido y Tool (mejoras-page.js, pes5-tool.js) ---------- */
const inicioArmar = mejoras.indexOf('function armarTacticaPedido(');
const finArmar = mejoras.indexOf('/* Lateral del save:', inicioArmar);
const ctxArmar = { PES5_PLANTILLA: PES5_PLANTILLA };
vm.createContext(ctxArmar);
vm.runInContext(mejoras.slice(inicioArmar, finArmar) + '\nthis.armarTacticaPedido = armarTacticaPedido;', ctxArmar);
const ctxOps = { PES5_PLANTILLA: PES5_PLANTILLA };
vm.createContext(ctxOps);
vm.runInContext(extraerFuncion(mejoras, 'aplicarOpsTactica') + '\nthis.aplicarOpsTactica = aplicarOpsTactica;', ctxOps);
const ctxTool = {};
vm.createContext(ctxTool);
vm.runInContext(tool.slice(tool.indexOf('function _ptTacticaAExtra('), tool.indexOf('const PT_PED_TIPOS')) + '\nthis._ptTacticaAExtra = _ptTacticaAExtra;', ctxTool);

const sinProto = (x) => JSON.parse(JSON.stringify(x));

/* 1 · la plantilla real queda marcada en el modelo (no en null). */
const m = ctxModelo.modeloDefectoDe(datos);
assert.ok(m, 'el modelo defecto se arma');
assert.deepEqual(sinProto(m.cab.lanzadores), { ckl: 30, ckr: 5, tll: 5, tlc: 30, pk: 5, cap: 25 },
  'FV28 · cada lanzador es la casilla de plantel publicada (no null)');
assert.equal(m.cab.capitan, 25, 'el capitán es la casilla 25');
assert.equal(m.ids[25], registroDe(25), 'la casilla 25 apunta al jugador de plantel 25');
assert.equal(m.orden[8], 25, 'el capitán es titular: está en la casilla de cancha 8');
// La lista de lanzadores (solo titulares) marcaría ese jugador.
assert.ok(m.orden.slice(0, 11).indexOf(m.cab.lanzadores.cap) === 8, 'el radio del capitán cae sobre la casilla 8');

/* 2 · ida y vuelta, sin cambios: pedido sin lanzadores. */
assert.equal(ctxArmar.armarTacticaPedido(publicada, formacionCompleta), null,
  'sin cambios no hay pedido (ni lanzadores)');

/* 3 · cambiar el capitán al slot 3 (titular en casilla 3): el pedido lleva el registro. */
const ops = (valor) => ({ items: [{ ops: [{ op: 'campo', nombre: 'capitan', valor: valor, bloque: 'cabecera' }] }] });
const tras = ctxOps.aplicarOpsTactica(formacionCompleta, ops(3));
assert.equal(tras.lanzadores.capitan, 3, 'la cola guarda la casilla de plantel nueva');
const pedido = ctxArmar.armarTacticaPedido(publicada, tras);
assert.ok(pedido && pedido.lanzadores, 'el pedido trae lanzadores');
assert.deepEqual(sinProto(pedido.lanzadores), { capitan: registroDe(3) },
  'el pedido lleva el REGISTRO del nuevo capitán (estable entre cambios de titular/banca)');
assert.ok(!Object.values(pedido.lanzadores).includes(3) || registroDe(3) === 3, 'nunca escribe una casilla donde va un registro');

/* 4 · la Tool escribe la casilla de plantel: 3. */
const roster = plantel.map((p) => registroDe(p.slot));                    // orden de plantel
const titulares = titularesSlots.map((slot) => registroDe(slot));          // registro por casilla de cancha
const extra = ctxTool._ptTacticaAExtra(pedido, roster, titulares, []);
assert.equal(extra.lanzadores.capitan, 3, 'la Tool escribe la casilla de plantel 3 (no el registro)');

/* 5 · volver al capitán original: sin diferencias, pedido sin lanzadores. */
const vuelta = ctxOps.aplicarOpsTactica(tras, ops(25));
assert.equal(ctxArmar.armarTacticaPedido(publicada, vuelta), null, 'volver al capitán 25 deja el pedido vacío');

/* 6 · cambiar penal a una casilla: el pedido lleva su registro (no la casilla). */
const penal = ctxOps.aplicarOpsTactica(formacionCompleta, { items: [{ ops: [{ op: 'campo', nombre: 'penal', valor: 11, bloque: 'cabecera' }] }] });
const pedidoPenal = ctxArmar.armarTacticaPedido(publicada, penal);
assert.deepEqual(sinProto(pedidoPenal.lanzadores), { penal: registroDe(11) }, 'el penal lleva el registro de la casilla 11');

/* ---------- fuente vivo: mismo espacio de índices del puente ---------- */
const ctxVivo = {
  PES5_PLANTILLA: PES5_PLANTILLA, FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
  window: null, console, Math, Number, String, Object, Array, JSON, Map, Set,
};
ctxVivo.window = ctxVivo;
vm.createContext(ctxVivo);
// El bloque mínimo que pide modeloDe (puente): se prueba solo la lectura de lanzadores.
try {
  vm.runInContext([extraerConst(vivo, 'NIVEL'), extraerConst(vivo, 'SISTEMA'), extraerConst(vivo, 'ABC'),
    extraerConst(vivo, 'AJUSTES'), extraerFuncion(vivo, 'num'), extraerFuncion(vivo, 'indiceDe'), extraerFuncion(vivo, 'util'),
    extraerFuncion(vivo, 'filaLateral'), extraerFuncion(vivo, 'latDeFila'),
    extraerFuncion(vivo, 'modeloDe'),
    'this.modeloDe = modeloDe;'].join('\n'), ctxVivo);
  const eq = {
    lado: 'local', ids: Array.from({ length: 32 }, (_, s) => 1000 + s), orden: Array.from({ length: 32 }, (_, s) => s),
    slots: titularesSlots.map((slot, k) => ({ casilla: k, indice: slot, id: 1000 + slot, prof: 20 + k, lat: k === 0 ? null : 20 + k, pos: 'CT', codigo: CODIGOS[k], flechas: [], act: 1, mark: 0 })),
    cabecera: { lanzadores: { ckl: 30, ckr: 5, tll: 5, tlc: 30, pk: 5, cap: 25 }, capitan: 25 },
  };
  const mv = ctxVivo.modeloDe(eq, 'local');
  assert.equal(mv.cab.lanzadores.ckl, 30, 'vivo · el córner izquierdo es el índice de plantel 30 (mismo espacio que orden)');
  assert.equal(mv.cab.lanzadores.cap, 25, 'vivo · el capitán es el índice 25');
  assert.equal(mv.cab.capitan, 25, 'vivo · capitán');
} catch (e) {
  if (!(e instanceof assert.AssertionError)) throw new Error('vivo · no se pudo probar modeloDe: ' + e.message);
  throw e;
}

console.log('FV28 · lanzadores y capitán del defecto: casilla de plantel 25 = capitán (titular en cancha 8) · córners, tiros libres y penal correctos · pedido con registro, Tool escribe casilla · ida y vuelta · vivo usa el mismo espacio de índices');
})().catch((e) => { console.error(e); process.exit(1); });
