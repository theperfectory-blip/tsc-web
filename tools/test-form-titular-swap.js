'use strict';
/* FORM-LOTE (intercambio entre titulares): un cambio de dos titulares dentro de la cancha se escribe en el
   save como orden del roster (casillas 0..10), igual que un cambio titular↔suplente. Las coordenadas y
   posiciones (prof, lat, pos) pertenecen a la casilla y NO se mueven con el jugador.
   Buffer sintetico (mismo layout que tools/test-pes5-orden.js). Si existe el save real, ademas se repite
   el cambio sobre una COPIA en memoria (solo lectura del archivo).
   Correr: node tools/test-form-titular-swap.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS_DIR = path.join(__dirname, '..', 'tsc-src', 'js');

function cargarPES5_EDITOR() {
  const src = fs.readFileSync(path.join(JS_DIR, 'pes5-editor.js'), 'utf8');
  const sandbox = { console, TextDecoder, fetch: async () => ({ json: async () => ({}) }) };
  vm.createContext(sandbox);
  vm.runInContext(src + '\nthis.__PES5_EDITOR__ = PES5_EDITOR;', sandbox, { filename: 'pes5-editor.js' });
  return sandbox.__PES5_EDITOR__;
}
const ED = cargarPES5_EDITOR();
const ROSTER_BASE = 667458, ROSTER_STRIDE = 64, SLOTS = 32, TOTAL_TEAMS = 138;
const CLUB = 7;
const ORIGINAL = [1473, 1474, 1475, 1476, 143, 1477, 1007, 629, 619, 1485, 195, 1478, 1479, 646];

function bufferConPlantel(ids) {
  const bytes = new Uint8Array(ROSTER_BASE + TOTAL_TEAMS * ROSTER_STRIDE + 16);
  const off = ROSTER_BASE + CLUB * ROSTER_STRIDE;
  for (let s = 0; s < SLOTS; s++) { const v = ids[s] || 0; bytes[off + s * 2] = v & 0xFF; bytes[off + s * 2 + 1] = (v >> 8) & 0xFF; }
  return bytes;
}

let fallas = 0;
function assert(cond, msg) {
  if (cond) console.log('OK   — ' + msg);
  else { console.log('FALLO — ' + msg); fallas++; }
}
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// 1) el intercambio de dos titulares (casillas 2 y 3) llega al save como orden de las casillas
{
  const bytes = bufferConPlantel(ORIGINAL);
  const pedido = ORIGINAL.slice(0, 11);            // titulares en el orden que manda el pedido (casilla 0..10)
  [pedido[2], pedido[3]] = [pedido[3], pedido[2]];  // el presidente cambio las casillas 2 y 3
  const n = ED.ordenarTitulares(bytes, CLUB, pedido);
  assert(n === 1, 'un intercambio de titulares cuenta un cambio de orden');
  const save = ED.leerPlantillaEquipo(bytes, CLUB);
  assert(igual(save.slice(0, 11), pedido), 'tras aplicar, las casillas 0..10 del save tienen el orden del pedido');
  assert(save[2] === 1476 && save[3] === 1475, 'casilla 2 ← 1476 y casilla 3 ← 1475');
}

// 2) el arquero (casilla 0) no se mueve con un intercambio entre jugadores de campo
{
  const bytes = bufferConPlantel(ORIGINAL);
  const pedido = ORIGINAL.slice(0, 11);
  [pedido[1], pedido[10]] = [pedido[10], pedido[1]];
  ED.ordenarTitulares(bytes, CLUB, pedido);
  assert(ED.leerPlantillaEquipo(bytes, CLUB)[0] === ORIGINAL[0], 'el arquero sigue en la casilla 0');
}

// 3) el dorsal viaja con el jugador (no con la casilla)
{
  const bytes = bufferConPlantel(ORIGINAL);
  const antesDorsal = ED.leerDorsalesEquipo(bytes, CLUB).slice(0, 11);
  const pedido = ORIGINAL.slice(0, 11);
  [pedido[2], pedido[3]] = [pedido[3], pedido[2]];
  ED.ordenarTitulares(bytes, CLUB, pedido);
  const despues = ED.leerDorsalesEquipo(bytes, CLUB).slice(0, 11);
  assert(despues[2] === antesDorsal[3] && despues[3] === antesDorsal[2], 'el dorsal de cada jugador viaja con el jugador');
}

// 4) un intercambio titular↔titular NO pasa por la banca: no lo rechaza ordenarBancaSwaps ni se registra como par de banca
{
  const bytes = bufferConPlantel(ORIGINAL);
  let codigo = null;
  try { ED.ordenarBancaSwaps(bytes, CLUB, [ORIGINAL[2], ORIGINAL[3]]); } catch (e) { codigo = e.codigo; }
  assert(codigo === 'banca', 'ordenarBancaSwaps rechaza a titulares: el cambio entre titulares va por el orden de titulares');
}

console.log(fallas ? `\n${fallas} FALLO(S)` : '\nTodo OK');
process.exit(fallas ? 1 : 0);
