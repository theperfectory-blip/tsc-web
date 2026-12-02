// FORM-1: cambiar titulares y suplentes en el roster del save (bloque 5).
// Los titulares son los slots 0-10 del roster; el arquero queda en el slot 0. ordenarTitulares
// reordena intercambiando slots, con buffer sintetico (no hace falta el save real).
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');

const JS_DIR = path.join(__dirname, '..', 'tsc-src', 'js');

function cargarPES5_EDITOR() {
  const plantillaSrc = fs.readFileSync(path.join(JS_DIR, 'pes5-plantilla.js'), 'utf8');
  const src = fs.readFileSync(path.join(JS_DIR, 'pes5-editor.js'), 'utf8');
  const sandbox = { console, TextDecoder, fetch: async url => ({ json: async () => JSON.parse(fs.readFileSync(path.join(JS_DIR, 'pes5', path.basename(url)), 'utf8')) }) };
  vm.createContext(sandbox);
  vm.runInContext(plantillaSrc, sandbox, { filename: 'pes5-plantilla.js' });
  vm.runInContext(src + '\nthis.__PES5_EDITOR__ = PES5_EDITOR;', sandbox, { filename: 'pes5-editor.js' });
  return sandbox.__PES5_EDITOR__;
}

// Mismo layout que pes5-map.json > equipos.roster: offset = 667458 + club*64 + slot*2, uint16LE.
const ROSTER_BASE = 667458, ROSTER_STRIDE = 64, SLOTS = 32, TOTAL_TEAMS = 138;
const CLUB = 7;
function bufferConPlantel(ids) {
  const bytes = new Uint8Array(ROSTER_BASE + TOTAL_TEAMS * ROSTER_STRIDE + 16);
  const off = ROSTER_BASE + CLUB * ROSTER_STRIDE;
  ids.forEach((id, s) => { bytes[off + s * 2] = id & 0xFF; bytes[off + s * 2 + 1] = (id >> 8) & 0xFF; });
  return bytes;
}

let fallas = 0;
function assert(cond, msg) {
  if (cond) console.log('OK   — ' + msg);
  else { console.log('FALLO — ' + msg); fallas++; }
}
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function lanza(fn) { try { fn(); return null; } catch (e) { return e; } }

async function runFormacionTests() {
const ED = cargarPES5_EDITOR();
await ED.cargarMapa();
// 11 titulares (1..11, el 1 es el arquero) y 3 suplentes (12..14)
const PLANTEL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const TITULARES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

// 1) sin cambios: no escribe nada
{
  const bytes = bufferConPlantel(PLANTEL);
  const antes = Array.from(bytes);
  const n = ED.ordenarTitulares(bytes, CLUB, TITULARES);
  assert(n === 0 && igual(Array.from(bytes), antes), 'con los mismos titulares no cambia nada (0 intercambios)');
}

// 2) suplente a titular: el 12 entra por el 11; el 11 pasa a banca en el lugar del 12
{
  const bytes = bufferConPlantel(PLANTEL);
  const nuevo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
  const n = ED.ordenarTitulares(bytes, CLUB, nuevo);
  const esperado = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 11, 13, 14];
  assert(n === 1, 'un suplente por un titular: 1 intercambio');
  assert(igual(ED.leerPlantillaEquipo(bytes, CLUB), esperado), 'el suplente queda en el 11 y el titular sale a la banca en el lugar del suplente');
}

// 3) dos titulares se intercambian de lugar (el resto no cambia)
{
  const bytes = bufferConPlantel(PLANTEL);
  const nuevo = TITULARES.slice();
  [nuevo[4], nuevo[6]] = [nuevo[6], nuevo[4]];   // 5 y 7 cambian de lugar
  const n = ED.ordenarTitulares(bytes, CLUB, nuevo);
  const esperado = [1, 2, 3, 4, 7, 6, 5, 8, 9, 10, 11, 12, 13, 14];
  assert(n === 1, 'intercambio de dos titulares: 1 intercambio');
  assert(igual(ED.leerPlantillaEquipo(bytes, CLUB), esperado), 'los dos titulares cambian de slot y el resto del 11 queda igual');
}

// 4) dos suplentes entran a la vez
{
  const bytes = bufferConPlantel(PLANTEL);
  const nuevo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13];
  const n = ED.ordenarTitulares(bytes, CLUB, nuevo);
  const esperado = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 10, 11, 14];
  assert(n === 2, 'dos suplentes entran: 2 intercambios');
  assert(igual(ED.leerPlantillaEquipo(bytes, CLUB), esperado), 'con dos suplentes, los salientes van a la banca sin perder a nadie');
}

// 5) el plantel no pierde ni duplica jugadores
{
  const bytes = bufferConPlantel(PLANTEL);
  ED.ordenarTitulares(bytes, CLUB, [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13]);
  const tras = ED.leerPlantillaEquipo(bytes, CLUB);
  assert(tras.length === PLANTEL.length && PLANTEL.every(id => tras.includes(id)), 'tras reordenar siguen los mismos jugadores, una sola vez');
}

// 6) el arquero (slot 0) cambia por otro arquero: el orden lo reordena (la Tool valida que quien entra sea portero)
{
  const bytes = bufferConPlantel(PLANTEL);
  const n = ED.ordenarTitulares(bytes, CLUB, [12, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const r = ED.leerPlantillaEquipo(bytes, CLUB);
  assert(r[0] === 12 && r.length === PLANTEL.length, 'el arquero puede cambiar por un suplente: el 12 queda en el slot 0');
  assert(n === 1, 'el cambio de arquero cuenta como un intercambio');
}

// 7) entradas invalidas: se rechazan sin tocar el buffer
{
  const bytes = bufferConPlantel(PLANTEL);
  const antes = Array.from(bytes);
  const casos = [
    ['menos de 11', [1, 2, 3]],
    ['repetidos', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10]],
    ['fuera del plantel', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 99]],
  ];
  for (const [nombre, lista] of casos) {
    const e = lanza(() => ED.ordenarTitulares(bytes, CLUB, lista));
    assert(e && typeof e.message === 'string', `${nombre} se rechaza`);
  }
  assert(igual(Array.from(bytes), antes), 'ninguna entrada invalida toca el buffer');
}

// 8) atomico: si escribirFormacion falla despues de reordenar, el roster queda INTACTO.
// El buffer no tiene registro de formacion, asi que escribirFormacionEquipo lanza tras ordenarTitulares
// (que si reordenaria: el suplente 12 entra por el 11). La tanda comparte un solo buffer, asi que
// un reorden a medias no puede salir al save.
{
  const bytes = bufferConPlantel(PLANTEL);
  const antes = Array.from(bytes);
  const entra = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];          // cambia de verdad el roster
  const slotsForm = entra.map((jugador, slot) => ({ slot, jugador, prof: 10, lat: 20, pos: 0, posNombre: 'CT' }));
  const e = lanza(() => ED.aplicarFormacionPedido(bytes, CLUB, entra, slotsForm));
  assert(e && /registro de formacion/.test(e.message), 'sin registro de formacion, aplicarFormacionPedido lanza');
  assert(igual(Array.from(bytes), antes), 'tras el fallo el buffer queda byte a byte igual (el reorden no sale)');
  assert(igual(ED.leerPlantillaEquipo(bytes, CLUB), PLANTEL), 'tras el fallo el roster sigue en su orden original');
}

// 9) FORM-4: que cambio en quien juega entre dos 11 (texto de los pedidos)
{
  const P = require('../tsc-src/js/pes5-plantilla.js');
  const nom = id => ({ 1: 'Boot', 12: 'Starke', 5: 'Juan', 9: '$Yunifantino' })[id] || ('J' + id);
  const base = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  assert(iguales(P.cambiosDeAlineacion(base, [12, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], nom), ['Entra Starke por Boot']),
    'FORM-4 · arquero suplente por el titular: "Entra Starke por Boot"');
  assert(iguales(P.cambiosDeAlineacion(base, [1, 2, 3, 4, 9, 6, 7, 8, 5, 10, 11], nom), ['Juan ↔ $Yunifantino']),
    'FORM-4 · intercambio entre titulares: "Juan ↔ $Yunifantino"');
  assert(iguales(P.cambiosDeAlineacion(base, [12, 2, 3, 4, 9, 6, 7, 8, 5, 10, 11], nom), ['Entra Starke por Boot', 'Juan ↔ $Yunifantino']),
    'FORM-4 · arquero y un intercambio a la vez: dos textos');
  assert(P.cambiosDeAlineacion(base, base, nom).length === 0, 'FORM-4 · mismo 11: sin cambios de alineacion');
}

// 10) FIX-CANCEL: el pedido de formacion pendiente que manda (cancelado o aplicado no cuenta)
{
  const P = require('../tsc-src/js/pes5-plantilla.js');
  const slots = [{ slot: 0, jugador: 101 }];
  const pedidos = [
    { _id: 'a', tipo: 'formacion', estado: 'pendiente', formacion: { slots }, creadoEn: '2026-11-16T10:00:00Z' },
    { _id: 'b', tipo: 'formacion', estado: 'cancelado', formacion: { slots }, creadoEn: '2026-11-16T12:00:00Z' },
    { _id: 'c', tipo: 'formacion', estado: 'aplicado', formacion: { slots }, creadoEn: '2026-11-16T13:00:00Z' },
    { _id: 'd', tipo: 'mejora', estado: 'pendiente', creadoEn: '2026-11-16T14:00:00Z' },
  ];
  const r = P.formacionPendienteMasReciente(pedidos);
  assert(r && r._id === 'a', 'FIX-CANCEL · solo manda el pendiente: el cancelado, el aplicado y la mejora no cuentan');
  assert(P.formacionPendienteMasReciente([pedidos[1], pedidos[2], pedidos[3]]) === null,
    'FIX-CANCEL · sin pendientes de formacion: null (vuelve la publicada)');
  const dos = [pedidos[0], { _id: 'e', tipo: 'formacion', estado: 'pendiente', formacion: { slots }, creadoEn: '2026-11-16T11:00:00Z' }];
  assert(P.formacionPendienteMasReciente(dos)._id === 'e', 'FIX-CANCEL · con dos pendientes manda el mas reciente');
  const local = [pedidos[0], { _id: 'local-1', tipo: 'formacion', estado: 'pendiente', formacion: { slots } }];
  assert(P.formacionPendienteMasReciente(local)._id === 'local-1', 'FIX-CANCEL · el pedido local (sin fecha) es el mas nuevo');
  assert(P.formacionPendienteMasReciente([{ _id: 'f', tipo: 'formacion', estado: 'pendiente' }]) === null,
    'FIX-CANCEL · un pedido sin slots no cuenta');
}

// 11) ORD-2: lee el roster antes y despues. Solo cambian los slots del intercambio, y la banca que muestra
// Mejoras (rosterTrasTitulares) coincide con el roster real que deja ordenarTitulares.
{
  const P = require('../tsc-src/js/pes5-plantilla.js');
  const casos = [
    ['un suplente (12) por el titular del slot 10 (11)', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12], [11]],
    ['dos suplentes (13, 14) por los slots 8 y 9', [1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 11], [9, 10]],
    ['intercambio de titulares 5 y 7 (slots 4 y 6)', [1, 2, 3, 4, 7, 6, 5, 8, 9, 10, 11], [5, 7]],
    ['arquero suplente (12) por el 1', [12, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 12]],
  ];
  for (const [titulo, nuevo, _sueltos] of casos) {
    const bytes = bufferConPlantel(PLANTEL);
    const antes = ED.leerPlantillaEquipo(bytes, CLUB).slice();
    ED.ordenarTitulares(bytes, CLUB, nuevo);
    const tras = ED.leerPlantillaEquipo(bytes, CLUB);
    const cambian = tras.map((id, s) => (id !== antes[s] ? s : -1)).filter(s => s >= 0);
    const esperado = P.rosterTrasTitulares(antes, nuevo);
    assert(igual(tras, esperado), `ORD-2 · ${titulo}: la banca de Mejoras coincide con el roster del save`);
    assert(tras.length === antes.length && antes.every(id => tras.includes(id)), `ORD-2 · ${titulo}: el plantel conserva a todos, una vez`);
    assert(cambian.every(s => s <= 10 || nuevo.includes(antes[s])) && cambian.length <= 2 * (nuevo.filter((id, s) => id !== antes[s]).length),
      `ORD-2 · ${titulo}: cambian ${cambian.length} slots (${cambian.join(',')}), ninguno fuera del intercambio`);
  }
  // caso exacto de Jimbo: el 11 (titular del slot 10) sale y el suplente 12 entra; el 11 cae en el slot 11, el lugar del 12
  {
    const bytes = bufferConPlantel(PLANTEL);
    ED.ordenarTitulares(bytes, CLUB, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    const tras = ED.leerPlantillaEquipo(bytes, CLUB);
    assert(igual(tras, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 11, 13, 14]),
      'ORD-2 · el titular que sale (11) cae exacto en el slot del suplente (12); la banca 13, 14 no se mueve');
  }
  // dos suplentes: cada saliente toma el slot del entrante, sin reordenar la banca restante
  {
    const bytes = bufferConPlantel(PLANTEL);
    ED.ordenarTitulares(bytes, CLUB, [1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 11]);
    const tras = ED.leerPlantillaEquipo(bytes, CLUB);
    assert(igual(tras.slice(11), [12, 9, 10]), 'ORD-2 · dos suplentes: el 9 y el 10 caen en los slots 12 y 13 de los que salen el 13 y el 14; el 12 no se mueve');
  }
}

// 12) ORD-4: la banca viaja como pares de intercambio (bancaSwaps). ordenarBancaSwaps aplica cada par como un
// swap exacto de sus dos slots; si alguno ya no esta en la banca, rechaza el pedido entero sin tocar el buffer.
{
  const off = ROSTER_BASE + CLUB * ROSTER_STRIDE;
  const u16 = (bytes, s) => bytes[off + s * 2] | (bytes[off + s * 2 + 1] << 8);
  const codigo = (f) => { const e = lanza(f); return e ? e.codigo : null; };
  // a) swaps aplicados con la banca intacta: en orden, cada par es un swap exacto; el 11 no se toca
  {
    const bytes = bufferConPlantel(PLANTEL);
    const n = ED.ordenarBancaSwaps(bytes, CLUB, [12, 14, 13, 14]);
    assert(n === 2 && igual(ED.leerPlantillaEquipo(bytes, CLUB), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 12]),
      'ORD-4 · dos pares con la banca intacta: se aplican en orden (12<->14, luego 13<->14) y el 11 no cambia');
  }
  // b) entro un jugador ajeno al par: el 12 entra por el 10 y el 11 cae en la banca; el par (13, 14) sigue valiendo
  {
    const bytes = bufferConPlantel(PLANTEL);
    ED.ordenarTitulares(bytes, CLUB, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    ED.ordenarBancaSwaps(bytes, CLUB, [13, 14]);
    assert(igual(ED.leerPlantillaEquipo(bytes, CLUB), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 11, 14, 13]),
      'ORD-4 · entro un jugador ajeno al par: el par se aplica igual y el que sale (11) queda donde estaba la banca');
  }
  // c) falta uno del par (el 12 entro al 11): rechazo del pedido entero, buffer igual byte a byte
  {
    const bytes = bufferConPlantel(PLANTEL);
    const antes = Array.from(bytes);
    const registros = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
    const e = lanza(() => ED.aplicarFormacionPedido(bytes, CLUB, registros, [], [13, 14, 12, 11]));
    assert(e && e.codigo === 'banca' && e.registro === 12 && igual(Array.from(bytes), antes),
      'ORD-4 · falta uno del par (el 12 ya esta en el 11): se rechaza con codigo banca y el buffer queda byte a byte igual');
    const e2 = lanza(() => ED.ordenarBancaSwaps(bytes, CLUB, [13, 99]));
    assert(e2 && e2.codigo === 'banca' && e2.registro === 99 && igual(Array.from(bytes), antes),
      'ORD-4 · un registro que no esta en el plantel: se rechaza, buffer igual');
  }
  // d) formato invalido: impar, mas de 32, no lista, par repetido, cero: se rechaza y el buffer queda igual
  {
    const invalidos = [
      ['impar', [12, 13, 14]],
      ['mas de 32', Array.from({ length: 34 }, (_, i) => 12 + (i % 3))],
      ['no es una lista', '12,13'],
      ['un par repite al jugador', [13, 13]],
      ['un valor cero', [13, 0]],
    ];
    for (const [nombre, pares] of invalidos) {
      const bytes = bufferConPlantel(PLANTEL);
      const antes = Array.from(bytes);
      assert(codigo(() => ED.ordenarBancaSwaps(bytes, CLUB, pares)) === 'banca-formato' && igual(Array.from(bytes), antes),
        `ORD-4 · formato invalido (${nombre}): codigo banca-formato y buffer igual`);
    }
  }
  // e) lista vacia: no cambia nada; hueco en la banca: el slot vacio se conserva
  {
    const bytes = bufferConPlantel(PLANTEL);
    const antes = Array.from(bytes);
    assert(ED.ordenarBancaSwaps(bytes, CLUB, []) === 0 && igual(Array.from(bytes), antes), 'ORD-4 · sin pares: no cambia nada');
    const conHueco = bufferConPlantel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14]);
    ED.ordenarBancaSwaps(conHueco, CLUB, [12, 14]);
    assert(u16(conHueco, 11) === 14 && u16(conHueco, 12) === 0 && u16(conHueco, 13) === 13 && u16(conHueco, 14) === 12,
      'ORD-4 · intercambio con un hueco en la banca: el slot vacio se conserva');
  }
}

// FC1: registros, lectura completa, escritura por campo y protección de bytes ajenos.
let bufferCompleto;
{
  const mapa = JSON.parse(fs.readFileSync(path.join(JS_DIR, 'pes5', 'pes5-map.json'), 'utf8')).formacionPredeterminada;
  const total = Math.max(mapa.plantel.base + mapa.plantel.stride * mapa.registro.total_clubes,
    mapa.registro.base + mapa.registro.stride * mapa.registro.total_clubes) + 16;
  const club = 7, rec = mapa.registro.base + club * mapa.registro.stride, roff = mapa.plantel.base + club * mapa.plantel.stride;
  bufferCompleto = function() {
    const b = new Uint8Array(total);
    for (let i = 0; i < mapa.registro.total_clubes; i++) {
      const r = mapa.registro.base + i * mapa.registro.stride;
      b.set([65, 65, 65, 0], r); for (let s = 0; s < 32; s++) b[r + 4 + s] = s;
    }
    b.set([65, 66, 67, 0], rec);
    for (let s = 0; s < 32; s++) { const id = s < 16 ? s + 1 : 0; b[roff + s * 2] = id; }
    // Ajustes sintéticos válidos y distintos por campo/bloque.
    for (const start of [112, 283, 454]) {
      const base = rec + start;
      for (let s = 0; s < 11; s++) {
        b[base + s] = 20; if (s < 10) b[base + 11 + s] = 50;
        b[base + 21 + s] = [0, 7, 8, 9, 12, 15, 16, 19, 22, 23, 26][s];
        for (let d = 0; d < 8; d++) b[base + 35 + s * 8 + d] = 0;
        b[base + 131 + s] = 1;
      }
      b[base + 164] = 0; b[base + 165] = 255; b[base + 166] = 2;
      b.set([0, 1, 2, 0], base + 167);
    }
    b.set([1, 2, 3, 4], rec + 100); b[rec + 105] = 1;
    for (let i = 0; i < 6; i++) b[rec + 106 + i] = i;
    return b;
  };
  const original = bufferCompleto();
  for (const idx of [0, 5, 42]) {
    const b = Uint8Array.from(original), offset = mapa.registro.base + idx * mapa.registro.stride;
    assert(ED.leerFormacionCompleta(b, idx)?.offset === offset,
      `FPRED · club ${idx}: localiza su registro esperado en ${offset} (datos sintéticos; sin copia de save)`);
  }
  const leida = ED.leerFormacionCompleta(original, club);
  assert(leida && leida.bloques.principal.slots.length === 11 && leida.estrategia.botones.length === 4,
    'FC1 · la lectura completa devuelve tres bloques de 11 slots, estrategia y lanzadores');
  const vuelta = Uint8Array.from(original);
  ED.escribirFormacionCompleta(vuelta, club, leida);
  assert(igual(Array.from(vuelta), Array.from(original)), 'FC1 · leer y escribir el mismo objeto conserva el save byte a byte');

  for (const nombre of ['principal', 'a', 'b']) {
    const b = Uint8Array.from(original), antes = Uint8Array.from(b), base = rec + ({ principal: 112, a: 283, b: 454 })[nombre];
    ED.escribirFormacionCompleta(b, club, { bloques: { [nombre]: {
      slots: [{ slot: 1, prof: 21, lat: 51, pos: 14, flechas: [1,0,1,0,1,0,1,0], actitudDef: 2 }],
      sistemaDef: 2, liberoSlot: 5, nivel: 3, linea: 2, presion: 0, fueraJuego: 1, contra: 2,
    } } });
    const expected = new Set([base + 1, base + 11, base + 22, ...Array.from({length:8}, (_,i)=>base+35+8+i), base+132, base+164, base+165, base+166, base+167, base+168, base+169, base+170]);
    const dif = []; for (let i=0;i<b.length;i++) if (b[i]!==antes[i]) dif.push(i);
    assert(dif.every(i=>expected.has(i)), `FC1 · ${nombre}: solo cambian bytes de los campos solicitados`);
  }
  for (const [dato, codigo] of [
    [{ bloques: { principal: { sistemaDef: 3 } } }, 'sistemaDef'],
    [{ bloques: { a: { slots: [{ slot: 0, prof: 48 }] } } }, 'prof'],
    [{ bloques: { a: { slots: [{ slot: 1, lat: 5 }] } } }, 'lat'],
    [{ bloques: { b: { slots: [{ slot: 1, flechas: [0,0,0,0,0,0,0,2] }] } } }, 'flechas'],
    [{ bloques: { b: { slots: [{ slot: 1, actitudDef: 3 }] } } }, 'actitudDef'],
    [{ bloques: { principal: { liberoSlot: 0 } } }, 'liberoSlot'],
    [{ bloques: { principal: { nivel: 4 } } }, 'nivel'],
    [{ bloques: { principal: { linea: 3 } } }, 'linea'],
    [{ estrategia: { botones: [0,1,2,13] } }, 'botones'],
    [{ estrategia: { modo: 2 } }, 'modo'],
    [{ lanzadores: { capitan: 31 } }, 'lanzadores'],
  ]) {
    const b = Uint8Array.from(original), antes = Uint8Array.from(b), e = lanza(() => ED.escribirFormacionCompleta(b, club, dato));
    assert(e && e.codigo === codigo && /valor|casilla|exactamente|slots|bloque/i.test(e.message) && igual(Array.from(b), Array.from(antes)), `FC1 · ${codigo} inválido: error codificado en español y sin escritura parcial`);
  }
  {
    const b = Uint8Array.from(original), antes = Uint8Array.from(b);
    const slots = Array.from({length:11}, (_,slot)=>({slot,prof:20,lat:slot?50:null,pos:7}));
    const e = lanza(() => ED.aplicarFormacionPedido(b, club, [1,2,3,4,5,6,7,8,9,10,12], slots, [], { bloques: { a: { sistemaDef: 3 } } }));
    assert(e && e.codigo === 'sistemaDef' && igual(Array.from(b), Array.from(antes)), 'FC1 · extra inválido revierte también el reorden de titulares (transacción atómica)');
  }
  {
    const b = bufferCompleto(), rec = 716932 + club * 628;
    const titulares = Array.from({length:11}, (_,i)=>i+1);
    const slots = titulares.map((jugador,slot)=>({slot,jugador,prof:20,lat:slot?50:null,pos:slot?7:0,posNombre:slot?'CT':'PT'}));
    b[rec + 100] = 9; // L2 ya tenía un valor guardado distinto de cero.
    ED.aplicarFormacionPedido(b, club, titulares, slots, [], { estrategia: { botones: [0,5,6,7], modo: 1 } });
    assert(b[rec + 100] === 9 && b[rec + 101] === 5 && b[rec + 102] === 6 && b[rec + 103] === 7 && b[rec + 105] === 1,
      'FC4 · pedido de estrategia guarda Auto 1–3 y modo=1, preservando un byte L2 previo no nulo');
  }
  {
    const b = bufferCompleto(), rec = 716932 + club * 628;
    b[rec + 100] = 9;
    ED.escribirFormacionCompleta(b, club, { estrategia: { botones: [2,5,6,7], modo: 1 } });
    assert(b[rec + 100] === 2 && b[rec + 101] === 5 && b[rec + 102] === 6 && b[rec + 103] === 7,
      'FC4X · escribirFormacionCompleta conserva su contrato y escribe L2 incluso en modo=1');
  }
  const ida = ED.leerFormacionCompleta(original, club);
  const copiaA = ED.copiarBloque(ida, 'principal', 'a');
  copiaA.bloques.a.slots[0].prof = 1;
  assert(copiaA !== ida && copiaA.bloques.a !== ida.bloques.a && copiaA.bloques.a.slots[0].prof === 1
    && ida.bloques.principal.slots[0].prof === 20 && ida.bloques.a.slots[0].prof === 20, 'FC1 · copiarBloque es puro, profundo, y copia principal a A');
  const eCopia = lanza(() => ED.copiarBloque(ida, 'a', 'b'));
  assert(eCopia && eCopia.codigo === 'bloque' && eCopia.message === 'Solo se puede copiar principal a A o B.',
    'FC3C · copiarBloque conserva el código y mensaje de validación de FC1');
}

// Si hay una copia local (ignorada por Git), contrastar los tres clubes de FPRED y el round-trip real.
{
  const savePath = process.env.PES5_SAVE_COPY || path.join(__dirname, 'pes5', 'test-save-copy', 'KONAMI-WIN32PES5OPT');
  if (fs.existsSync(savePath)) {
    const { descifrar } = require('./pes5/pes5-crypt.js');
    const bytes = descifrar(fs.readFileSync(savePath));
    for (const [idx, offset, nombre] of [[0,716932,'4-4-2'], [5,720072,'4-3-3'], [42,743308,'4-3-3']]) {
      const f = ED.leerFormacionCompleta(bytes, idx), legacy = ED.leerFormacionEquipo(bytes, idx);
      assert(f && f.offset === offset && legacy && legacy.nombre === nombre,
        `FPRED · save copia, club ${idx}: registro ${offset} y formación ${nombre}`);
    }
    const copia = Uint8Array.from(bytes);
    for (const idx of [0,5,42]) ED.escribirFormacionCompleta(copia, idx, ED.leerFormacionCompleta(copia, idx));
    assert(igual(Array.from(copia), Array.from(bytes)), 'FC1 · ida y vuelta real de los tres clubes conserva todos los bytes del save');
  } else console.log('SKIP FPRED · copia local de save no encontrada (pruebas sintéticas ejecutadas)');
}

// Los lanzadores son índices de roster: cada permutación de casillas conserva al jugador asignado.
{
  const b = bufferCompleto(), rec = 716932 + CLUB * 628, base = 667458 + CLUB * 64;
  const registrar = (i, v) => { b[rec + 106 + i] = v; };
  registrar(0, 11); registrar(1, 12); registrar(2, 13); registrar(3, 14); registrar(4, 10); registrar(5, 15);
  const jugadoresAntes = Array.from({length:32}, (_,s)=>b[base+s*2]);
  ED.ordenarTitulares(b, CLUB, [1,2,3,4,5,6,7,8,9,10,12]);
  const jugadoresDespues = Array.from({length:32}, (_,s)=>b[base+s*2]);
  for (let i=0;i<6;i++) assert(jugadoresDespues[b[rec+106+i]] === jugadoresAntes[[11,12,13,14,10,15][i]], `FC1 · ordenarTitulares conserva jugador de lanzador/capitán ${i}`);
  const bancaAntes = Array.from({length:32}, (_,s)=>b[base+s*2]), jugadorLanzador = bancaAntes[b[rec+108]];
  ED.ordenarBancaSwaps(b, CLUB, [13,14]);
  assert(Array.from({length:32},(_,s)=>b[base+s*2])[b[rec+108]] === jugadorLanzador, 'FC1 · ordenarBancaSwaps mantiene la referencia del lanzador al intercambiar reservas');
  const beforeTransfer = jugadoresDespues.slice();
  ED.darDeBajaJugador(b, CLUB, beforeTransfer[13]);
  const current = Array.from({length:32}, (_,s)=>b[base+s*2]);
  assert(current[b[rec+106+5]] === beforeTransfer[15], 'FC1 · darDeBajaJugador conserva al jugador asignado cuyo slot se compactó');
  ED.transferirJugador(b, CLUB, CLUB+1, current[b[rec+106+3]]);
  assert(b[rec+106+3] === 0, 'FC1 · al dar de baja al lanzador transferido, su referencia cae al slot de portero y no a otro jugador');
}

// Con extra omitido se mantiene exactamente el resultado de HEAD para un caso sin referencias que remapear.
{
  const gitRoot = path.join(__dirname, '..');
  const oldSource = cp.execFileSync('git', ['show', 'HEAD:tsc-src/js/pes5-editor.js'], { cwd: gitRoot, encoding: 'utf8' });
  const sb = { console, TextDecoder, fetch: async url => ({ json: async () => JSON.parse(fs.readFileSync(path.join(JS_DIR, 'pes5', path.basename(url)), 'utf8')) }) };
  vm.createContext(sb); vm.runInContext(oldSource + '\nthis.__PES5_EDITOR__=PES5_EDITOR;', sb);
  const old = sb.__PES5_EDITOR__, nowBytes = bufferCompleto(), oldBytes = Uint8Array.from(nowBytes);
  const tit = Array.from({length:11},(_,i)=>i+1), slots = tit.map((jugador,slot)=>({slot,jugador,prof:20,lat:slot?50:null,pos:slot?7:0,posNombre:slot?'CT':'PT'}));
  const n1 = ED.aplicarFormacionPedido(nowBytes, CLUB, [...tit.slice(0,9),12,11], slots, []);
  const n2 = old.aplicarFormacionPedido(oldBytes, CLUB, [...tit.slice(0,9),12,11], slots, []);
  assert(n1 === n2 && igual(Array.from(nowBytes), Array.from(oldBytes)), 'FC1 · aplicarFormacionPedido sin extra conserva el comportamiento exacto de HEAD');
}

// FV14: la cruz enlaza sus ocho direcciones con el orden documentado de bytes.
{
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(JS_DIR, 'pes5-plantilla.js'), 'utf8'), sb);
  const P = sb.PES5_PLANTILLA;
  const bytes = ['izq', 'arriba-izq', 'arriba', 'arriba-dcha', 'dcha', 'abajo-dcha', 'abajo', 'abajo-izq'];
  assert(JSON.stringify(Array.from(P.FLECHAS_ATAQUE)) === JSON.stringify(bytes), 'FV14 · orden de botones coincide con los bytes del puente');
  const dirs = html => Array.from(html.matchAll(/data-dir="([^"]+)"/g), m => m[1]);
  assert(JSON.stringify(dirs(P.brujulaFlechasHTML([], '', 'fvFlecha', true))) === JSON.stringify(['arriba-izq','arriba','arriba-dcha','izq','dcha','abajo-izq','abajo','abajo-dcha']), 'FV14 · botones verticales escriben la dirección que muestran');
  assert(JSON.stringify(dirs(P.brujulaFlechasHTML([], '', 'fvFlecha', false))) === JSON.stringify(['abajo-izq','izq','arriba-izq','abajo','arriba','abajo-dcha','dcha','arriba-dcha']), 'FV14 · botones horizontales escriben la dirección que muestran');
  const horizontal = P.brujulaFlechasHTML([], '', 'fvFlecha', false);
  const etiquetas = Array.from(horizontal.matchAll(/data-dir="([^"]+)"[\s\S]*?aria-label="Flecha ([^"]+)"/g), m => [m[1], m[2]]);
  assert(JSON.stringify(etiquetas) === JSON.stringify([
    ['abajo-izq','arriba izquierda'], ['izq','arriba'], ['arriba-izq','arriba derecha'],
    ['abajo','izquierda'], ['arriba','derecha'], ['abajo-dcha','abajo izquierda'], ['dcha','abajo'], ['arriba-dcha','abajo derecha'],
  ]), 'FV14 · aria-label anuncia el sentido visible y data-dir conserva el byte');
  const makeTeam = (id, idx) => ({ id, pes5ClubIdx: idx });
  const makePlayers = base => Array.from({length:14}, (_,i) => ({ id: base+i+1, name: `TSC ${base+i+1}` }));
  const ownIds = Array.from({length:14}, (_,i) => i+1);
  const rivalNoIdx = { lado:'visitante', ids:ownIds.slice(), slots:[] };
  const published = [{ teamId:'tsc-a', data:{ pes5ClubIdx:27, jugadores:makePlayers(0) } }];
  const resolved = P.resolverPlantillaRival(rivalNoIdx, [makeTeam('tsc-a',27)], published);
  assert(resolved && resolved.teamId === 'tsc-a' && resolved.coincidencias === 14, 'FV14X · reconoce un rival TSC por mayoría aunque el puente omita pes5ClubIdx');
  assert(P.resolverPlantillaRival(rivalNoIdx, [makeTeam('tsc-a',27), makeTeam('tsc-b',28)], [
    ...published, { teamId:'tsc-b', data:{ pes5ClubIdx:28, jugadores:makePlayers(0) } },
  ]) === null, 'FV14X · una mayoría empatada entre dos equipos conserva Jugador #id');
  const external = { lado:'visitante', ids:[1,101,102,103,104,105,106,107,108,109,110,111,112,113], slots:[] };
  assert(P.resolverPlantillaRival(external, [makeTeam('tsc-a',27)], published) === null, 'FV14X · un ID coincidente no asigna nombres TSC a un rival externo');
  const explicit = { ...rivalNoIdx, pes5ClubIdx:27 };
  assert(P.resolverPlantillaRival(explicit, [makeTeam('tsc-a',27)], published).teamId === 'tsc-a', 'FV14X · prefiere el índice explícito del puente cuando está disponible');
  const vivo = fs.readFileSync(path.join(JS_DIR, 'formacion-vivo.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
  const presetInicio = vivo.indexOf('let FIRMA_RAPIDA =');
  const presetFin = vivo.indexOf('\nconst TEXTO_MOMENTO', presetInicio);
  const mapPes5 = JSON.parse(fs.readFileSync(path.join(JS_DIR, 'pes5', 'pes5-map.json'), 'utf8'));
  const presetSandbox = { FLECHAS:['izq','arriba-izq','arriba','arriba-dcha','dcha','abajo-dcha','abajo','abajo-izq'], D:{ order:[], sent:[], mio:null, host:null, releerPendiente:false },
    AJUSTES:[], DUMMY:0, puedeEditar:()=>true, pintar:()=>{}, msg:()=>{}, nombreDe:()=> 'Jugador', familiaDelMovimiento:()=>null,
    sincronizarModoAuto:()=>{}, FLECHA_TXT:{} };
  vm.createContext(presetSandbox);
  vm.runInContext(vivo.slice(presetInicio, presetFin)
    + '\n' + vivo.match(/function mismoValor\(a, b\)\{[\s\S]*?\nfunction pedir\([\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function deshacer\(k\)\{[\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function registrarMovimiento\(casilla, antes\)\{[\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function claveOp\(o\)\{[\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function opsDe\(items\)\{[\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function fvPreset\(el\)\{[\s\S]*?\n\}/)[0]
    + '\n' + vivo.match(/function fvFlecha\(el\)\{[\s\S]*?\n\}/)[0]
    + '\nthis.preajustes=PRESETS=crearPresetsRapida(mapPes5.formacionPredeterminada.configuracionRapida); this.compatible=formacionRapidaCompatible; this.plan=planPresetRapida; this.aplicarPreset=fvPreset; this.flecha=fvFlecha; this.D=D; this.deshacer=deshacer; this.registrarMovimiento=registrarMovimiento; this.opsDe=opsDe;',
    Object.assign(presetSandbox, { mapPes5 }));
  const nombresRapidos = Array.from(presetSandbox.preajustes, p => p.nombre);
  assert(JSON.stringify(nombresRapidos) === JSON.stringify(['Balance','Solo defensa','Todo ataque','Contraataque','Ataque lados','Ataque centro','Presión']), 'FV15 · la lista rápida contiene las siete opciones observadas y en orden');
  const firmaRapida = mapPes5.formacionPredeterminada.configuracionRapida.formacionBase.codigosPosicion;
  const profBaseRapida = [1,9,9,11,12,17,27,24,32,42,35];
  const latBaseRapida = [null,63,40,85,18,53,73,36,53,61,38];
  const slotsRapidos = firmaRapida.map((codigo, i) => ({ codigo, prof:profBaseRapida[i], x:profBaseRapida[i], lat:latBaseRapida[i],
    pos:i === 0 ? 'PT' : (i === 5 ? 'DLI' : 'CC'), y:i === 5 ? 31 : 24,
    flechas:[[],[],[],[],[],[],[],['izq'],['arriba-izq'],['arriba'],['arriba-dcha']][i].slice(), act:i < 6 ? 1 : 0 }));
  let equipoRapido = { slots:slotsRapidos, orden:Array.from({length:32}, (_,i) => i), aj:{ nivel:2, linea:0, presion:0, offside:1, contra:1 } };
  assert(presetSandbox.compatible(equipoRapido), 'FV15 · reconoce la firma de la formación medida 4-3-1-2');
  assert(!presetSandbox.compatible({ slots:[0,7,1,9,8,12,23,17,29,30,36].map(codigo => ({ codigo })) }), 'FV15 · rechaza una formación distinta a la verificada');
  presetSandbox.D.mio = equipoRapido;
  const antesRapido = JSON.stringify(equipoRapido);
  const planBalance = presetSandbox.plan(equipoRapido, presetSandbox.preajustes[0]);
  assert(planBalance.ops.length === 44 && planBalance.ops.every(op => op.op === 'campo'), 'FV15 · Balance solo genera los campos expuestos que cambian');
  planBalance.aplicar();
  assert(equipoRapido.slots[5].prof === 18 && equipoRapido.slots[5].x === 18 && equipoRapido.slots[10].prof === 36 && equipoRapido.slots[10].x === 36
    && equipoRapido.slots[7].flechas.length === 0 && equipoRapido.slots[9].act === 1
    && equipoRapido.aj.linea === 1 && equipoRapido.aj.offside === 1 && equipoRapido.aj.contra === 1,
    'FV15 · aplica Balance y conserva ajustes que no cambian');
  planBalance.deshacer();
  assert(JSON.stringify(equipoRapido) === antesRapido, 'FV15XX · el plan y su deshacer mantienen prof/x sincronizados');
  const baselineUndo = JSON.stringify(equipoRapido);
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } });
  presetSandbox.aplicarPreset({ dataset:{ p:'solo-defensa' } });
  const claveDepth = presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:1');
  assert(claveDepth >= 0 && equipoRapido.slots[1].prof === 6, 'FV15X · dos presets combinan por campo y muestran el último valor');
  presetSandbox.D.order[claveDepth].undo(); presetSandbox.D.order.splice(claveDepth, 1);
  assert(equipoRapido.slots[1].prof === 9 && !presetSandbox.D.order.some(it => it.clave === 'preset-prof:1'), 'FV15X · deshacer el campo combinado restaura el origen y elimina su escritura pendiente');
  presetSandbox.D.order = []; equipoRapido = JSON.parse(baselineUndo); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'todo-ataque' } });
  const slotFlechas = equipoRapido.slots[1], flechasAntes = slotFlechas.flechas.slice();
  slotFlechas.flechas = ['abajo-dcha','dcha'];
  presetSandbox.pedir('edición individual', () => { slotFlechas.flechas = flechasAntes.slice(); },
    presetSandbox.FLECHAS.map((dir, indice) => ({ op:'campo', nombre:'flechasAtaque', casilla:1, indice, valor:slotFlechas.flechas.includes(dir) ? 1 : 0 })),
    'flechas:1', slotFlechas.flechas.slice().sort(), flechasAntes.slice().sort());
  const flechaPendiente = presetSandbox.D.order.filter(it => it.clave === 'flechas:1');
  assert(flechaPendiente.length === 1 && JSON.stringify(equipoRapido.slots[1].flechas.slice().sort()) === JSON.stringify(['abajo-dcha','dcha'].sort()), 'FV15X · edición individual posterior comparte la clave del campo del preset');
  const flechaIndice = presetSandbox.D.order.indexOf(flechaPendiente[0]);
  presetSandbox.D.order[flechaIndice].undo(); presetSandbox.D.order.splice(flechaIndice, 1);
  assert(equipoRapido.slots[1].flechas.length === 0
    && !presetSandbox.D.order.some(it => it.clave === 'flechas:1'), 'FV15X · deshacer la edición combinada restaura el origen y quita la operación enviada');
  presetSandbox.D.order = [];

  const equipoColision = () => JSON.parse(baselineUndo);
  const mover = (equipo, destino) => {
    const s = equipo.slots[5], antes = { prof:s.prof, lat:s.lat, pos:s.pos, x:s.x, y:s.y };
    s.prof = destino; s.x = destino; s.lat = 76; s.y = 31; s.pos = 'DC';
    presetSandbox.registrarMovimiento(5, antes);
  };
  const opsPunto = () => presetSandbox.opsDe(presetSandbox.D.order).filter(op => op.casilla === 5
    && (op.op === 'mover' || op.nombre === 'profundidad'));
  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido; presetSandbox.D.order = [];
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 25 && equipoRapido.slots[5].x === 25 && equipoRapido.slots[5].lat === 76
    && equipoRapido.slots[5].pos === 'DC' && !presetSandbox.D.order.some(it => it.clave === 'preset-prof:5')
    && opsPunto().length === 1 && opsPunto()[0].op === 'mover' && opsPunto()[0].prof === 25,
    'FV15XX · preset seguido de movimiento: deshacer el preset conserva punto y movimiento manual pendiente');
  presetSandbox.D.order = [];
  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  mover(equipoRapido, 25); presetSandbox.aplicarPreset({ dataset:{ p:'balance' } });
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 25 && equipoRapido.slots[5].x === 25 && equipoRapido.slots[5].lat === 76
    && equipoRapido.slots[5].pos === 'DC' && opsPunto().length === 1 && opsPunto()[0].op === 'mover'
    && opsPunto()[0].prof === 25 && opsPunto()[0].lat === 76 && opsPunto()[0].pos === 'DC',
    'FV15XX · movimiento seguido de preset: deshacer el preset vuelve al movimiento y conserva sus bytes');
  presetSandbox.D.order = [];
  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  mover(equipoRapido, 25); presetSandbox.aplicarPreset({ dataset:{ p:'balance' } });
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 18 && equipoRapido.slots[5].x === 18 && equipoRapido.slots[5].lat === 53
    && equipoRapido.slots[5].pos === 'DLI' && opsPunto().length === 1 && opsPunto()[0].nombre === 'profundidad'
    && opsPunto()[0].valor === 18,
    'FV15XX · deshacer el movimiento anterior conserva profundidad del preset y elimina lateral/posición del movimiento');
  presetSandbox.D.order = [];
  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 18 && equipoRapido.slots[5].x === 18 && equipoRapido.slots[5].lat === 53
    && equipoRapido.slots[5].pos === 'DLI' && opsPunto().length === 1 && opsPunto()[0].nombre === 'profundidad'
    && opsPunto()[0].valor === 18,
    'FV15XX · deshacer el movimiento posterior conserva el preset y quita los bytes manuales del movimiento');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.aplicarPreset({ dataset:{ p:'todo-ataque' } });
  const indicesPunto = presetSandbox.D.order.filter(it => it.clave === 'mover:5' || it.clave === 'preset-prof:5')
    .map(it => it.clave);
  assert(equipoRapido.slots[5].prof === 23 && equipoRapido.slots[5].x === 23
    && indicesPunto.join(',') === 'mover:5,preset-prof:5'
    && opsPunto().map(op => op.op === 'mover' ? 'mover' : 'profundidad').join(',') === 'mover,profundidad',
    'FV15XXX · preset A, movimiento y preset B: el POST conserva el orden cronológico y la profundidad final');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 17 && equipoRapido.slots[5].x === 17
    && equipoRapido.slots[5].lat === 53 && equipoRapido.slots[5].pos === 'DLI'
    && !opsPunto().length,
    'FV15XXX · preset y luego movimiento: deshacer ambos en ese orden vuelve al origen sin revivir la profundidad del preset');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  mover(equipoRapido, 25); presetSandbox.aplicarPreset({ dataset:{ p:'balance' } });
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 17 && equipoRapido.slots[5].x === 17
    && equipoRapido.slots[5].lat === 53 && equipoRapido.slots[5].pos === 'DLI'
    && !opsPunto().length,
    'FV15XXX · movimiento y luego preset: deshacer ambos en ese orden vuelve al origen');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 18 && equipoRapido.slots[5].x === 18
    && equipoRapido.slots[5].lat === 53 && equipoRapido.slots[5].pos === 'DLI',
    'FV15XXX · preset y luego movimiento: quitar primero el movimiento restaura el preset');
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 17 && equipoRapido.slots[5].x === 17 && !opsPunto().length,
    'FV15XXX · preset y luego movimiento: quitar después el preset vuelve al origen');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  mover(equipoRapido, 25); presetSandbox.aplicarPreset({ dataset:{ p:'balance' } });
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 25 && equipoRapido.slots[5].x === 25
    && equipoRapido.slots[5].lat === 76 && equipoRapido.slots[5].pos === 'DC',
    'FV15XXX · movimiento y luego preset: quitar primero el preset restaura el movimiento');
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 17 && equipoRapido.slots[5].x === 17 && !opsPunto().length,
    'FV15XXX · movimiento y luego preset: quitar después el movimiento vuelve al origen');
  presetSandbox.D.order = [];

  equipoRapido = equipoColision(); presetSandbox.D.mio = equipoRapido;
  presetSandbox.aplicarPreset({ dataset:{ p:'balance' } }); mover(equipoRapido, 25);
  presetSandbox.aplicarPreset({ dataset:{ p:'todo-ataque' } });
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'preset-prof:5'));
  assert(equipoRapido.slots[5].prof === 25 && equipoRapido.slots[5].x === 25,
    'FV15XXX · preset A, movimiento y preset B: quitar B vuelve al movimiento');
  presetSandbox.deshacer(presetSandbox.D.order.findIndex(it => it.clave === 'mover:5'));
  assert(equipoRapido.slots[5].prof === 17 && equipoRapido.slots[5].x === 17 && !opsPunto().length,
    'FV15XXX · preset A, movimiento y preset B: quitar después el movimiento vuelve al origen');
  presetSandbox.D.order = [];

  equipoRapido = JSON.parse(baselineUndo);
  const planTodo = presetSandbox.plan(equipoRapido, presetSandbox.preajustes[2]);
  const casillasFlechasTodo = [...new Set(planTodo.ops.filter(op => op.nombre === 'flechasAtaque').map(op => op.casilla))].sort((a,b) => a-b);
  assert(JSON.stringify(casillasFlechasTodo) === JSON.stringify([1,2,3,4,5])
    && planTodo.ops.some(op => op.nombre === 'nivelAtaqueDefensa' && op.valor === 3)
    && planTodo.ops.some(op => op.nombre === 'contraataque' && op.valor === 0)
    && !planTodo.ops.some(op => op.nombre === 'fueraDeJuego'),
    'FV15 · Todo ataque conserva flechas/ajustes ajenos y solo envía los campos medidos');
  assert(mapPes5.formacionPredeterminada.configuracionRapida && mapPes5.formacionPredeterminada.configuracionRapida.opciones.length === 7
    && mapPes5.formacionPredeterminada.configuracionRapida.formacionBase.codigosPosicion.join(',') === firmaRapida.join(','),
    'FV15 · el mapa registra las siete mediciones y su firma de formación');
  assert(vivo.includes("if (clave === 'mark' && D.indSlot === 0) return;") && vivo.includes('if (D.indSlot !== 0){'), 'FV14 · el arquero no recibe marcaje');
  assert(vivo.includes("if (!(k >= 1 && k <= 3)) return;") && vivo.includes('BOTONES_AUTO.map') && !vivo.includes("nombre: 'estrategiaBoton', valor: codigo, indice: 0"), 'FV14X · la interfaz solo expone Auto 1–3 y nunca ofrece L2');
  assert(vivo.includes("const ops = [{ op: 'campo', nombre: 'modoEstrategia', valor: 1, bloque: 'cabecera' }];") && vivo.includes("it.modoAuto = true") && vivo.includes('D.modoAutoPrevio = null;'), 'FV14XX · cada cambio Auto envía modo=1 y conserva el modo previo hasta deshacer o aplicar');
  assert(vivo.includes('fv-pedido-dialog') && vivo.includes('fvPedidoCerrar()') && !vivo.includes('confirm('), 'FV14 · pedido con diálogo propio y sin confirm nativo');
  assert(vivo.includes("if (D.menu !== 'individual') D.indSlot = null;") && vivo.includes("D.indSlot === i"), 'FV14 · el foco individual se limpia al salir del modo');
  assert(vivo.includes('if (!nombresCargaVigente(seq)) return;') && vivo.includes('D.nombresSeq++'), 'FV14X · descarta respuestas tardías al cambiar de rival o cerrar el panel');
  const vigencia = vivo.match(/function nombresCargaVigente\(seq\)\{[^}]+\}/)[0];
  const staleSandbox = { D:{ abierto:true, nombresSeq:4 } };
  vm.createContext(staleSandbox);
  vm.runInContext(vigencia + '\nthis.vigente=nombresCargaVigente;', staleSandbox);
  const respuestaTardiaTrasCambio = staleSandbox.vigente(3);
  staleSandbox.D.abierto = false;
  const respuestaTardiaTrasCerrar = staleSandbox.vigente(4);
  assert(!respuestaTardiaTrasCambio && !respuestaTardiaTrasCerrar, 'FV14X · una respuesta vieja no actualiza nombres tras cambio de rival ni cierre');
  assert(vivo.includes("const origen = _pedidoFocus;") && vivo.includes("D.host.querySelector('.fv-pedido-contador')") && vivo.includes('fvPedidoCerrar(); e.preventDefault();'), 'FV14X · Escape cierra el diálogo y devuelve foco al contador tras repintar');
  assert(css.includes('animation:fv-ind-blink 1s steps(1,end)') && css.includes('opacity:0') && !css.includes('brightness(') && !css.includes('scale('), 'FV14XX · el punto se apaga por opacidad sin cambiar color ni escala');
  assert(css.includes('@media (prefers-reduced-motion: reduce)') && css.includes('.fv-root .fv-ind-focus{animation:none;outline:'), 'FV14X · movimiento reducido mantiene una marca estática');
  const startSync = vivo.indexOf('function sincronizarModoAuto(m){');
  const endSync = vivo.indexOf('\nfunction fvIndSlot(', startSync);
  const syncSandbox = { D:{ order:[], sent:[], modoAutoPrevio:0 } };
  vm.createContext(syncSandbox);
  const syncFunction = vivo.slice(startSync, endSync).match(/function sincronizarModoAuto\(m\)\{[\s\S]*?\n\}/)[0];
  const startEstrategia = vivo.indexOf('function fvEstrategia(el){');
  const endEstrategia = vivo.indexOf('\nfunction sincronizarModoAuto(', startEstrategia);
  const estrategiaFunction = vivo.slice(startEstrategia, endEstrategia);
  syncSandbox.D.mio = { aj:{ modo:1 }, cab:{ botones:[0,0,0,0] } };
  syncSandbox.D.modoAutoPrevio = null;
  syncSandbox.puedeEditar = () => true;
  syncSandbox.ESTRATEGIAS = ['Sin estrategia','Normal','Ataque'];
  syncSandbox.pedir = (txt, undo, ops, clave) => syncSandbox.D.order.push({ txt, undo, ops, clave });
  syncSandbox.pintar = () => {};
  vm.runInContext(estrategiaFunction + '\n' + syncFunction + '\nthis.cambiar=fvEstrategia; this.sync=sincronizarModoAuto;', syncSandbox);
  syncSandbox.cambiar({ dataset:{ i:'1' }, value:'2' });
  assert(syncSandbox.D.order[0].ops.some(op => op.nombre === 'modoEstrategia' && op.valor === 1), 'FV14XX · cambia Auto con modo inicial 1 y conserva modo=1 en el pedido');
  const mode = { aj:{ modo:1 } };
  syncSandbox.D.modoAutoPrevio = 0;
  syncSandbox.D.order = [{ modoAuto:true, ops:[{op:'campo',nombre:'estrategiaBoton',valor:2,indice:1}] }, { modoAuto:true, ops:[] }];
  syncSandbox.sync(mode);
  syncSandbox.D.order.pop(); syncSandbox.sync(mode);
  assert(mode.aj.modo === 1 && syncSandbox.D.modoAutoPrevio === 0, 'FV14X · deshacer una estrategia mantiene modo semiautomático mientras queda otra pendiente');
  syncSandbox.D.order = []; syncSandbox.sync(mode);
  assert(mode.aj.modo === 0 && syncSandbox.D.modoAutoPrevio === null, 'FV14X · deshacer el último cambio Auto restaura el modo previo');
}

console.log(fallas ? `\n${fallas} FALLO(S)` : '\nTODO OK');
process.exit(fallas ? 1 : 0);
}
runFormacionTests().catch(e => { console.error(e); process.exit(1); });
