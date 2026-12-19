// FORMFIX: busqueda del registro de formacion (bloque 5) de PES5.
// El juego reordena los 32 bytes que siguen al codigo del club (son una
// permutacion de 0..31, no siempre 0,1,2,...). La busqueda tiene que aceptar
// cualquier permutacion, pero rechazar repeticiones o valores >= 32.
//
// Uso:
//   node tools/test-formacion-permutada.js [path-al-save-real, solo lectura]
// Si el save real no existe, los casos que lo usan se saltan con un aviso.
//
// Los valores concretos de clubes (RETRO RACING 3-4-3, offsets, etc.) se
// comprueban SOLO contra el fixture congelado
// tools/fixtures/pes5/KONAMI-WIN32PES5OPT. El save real, si existe, solo se
// usa para comprobaciones estructurales: los 138 clubes tienen registro, la
// secuencia de 32 bytes es una permutacion valida de 0..31 y ningun offset
// lo comparten dos clubes. El save real se lee, nunca se escribe.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { TextDecoder } = require('util');
const { descifrar } = require('./pes5/pes5-crypt.js');

const JS_DIR = path.join(__dirname, '..', 'tsc-src', 'js');
const PES5_JSON_DIR = path.join(JS_DIR, 'pes5');
const SAVE_FIXTURE = path.join(__dirname, 'fixtures', 'pes5', 'KONAMI-WIN32PES5OPT');

function cargarPES5_EDITOR() {
  const src = fs.readFileSync(path.join(JS_DIR, 'pes5-editor.js'), 'utf8');
  const sandbox = {
    console,
    TextDecoder,
    fetch: async (url) => {
      const nombre = url.split('/').pop();
      const archivo = path.join(PES5_JSON_DIR, nombre);
      return { json: async () => JSON.parse(fs.readFileSync(archivo, 'utf8')) };
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(src + '\nthis.__PES5_EDITOR__ = PES5_EDITOR;', sandbox, { filename: 'pes5-editor.js' });
  return sandbox.__PES5_EDITOR__;
}

const SAVE_REAL = process.argv[2] || process.env.PES5_SAVE ||
  'C:/Users/Administrator/Documents/KONAMI/Pro Evolution Soccer 5/save/folder1/KONAMI-WIN32PES5OPT';

// Mismo layout que pes5-editor.js.
const TEAM_BASE = 803608, TEAM_STRIDE = 140;
const FORM_REGISTRO_BASE = 716932, FORM_REGISTRO_STRIDE = 628;
const FORM_OFF_REGISTRO = 100, FORM_REL_DEPTH = 12, FORM_REL_LATERAL = 23, FORM_REL_POS = 33;
const CLUB = 7;
const TAM = TEAM_BASE + 138 * TEAM_STRIDE + 64;

let fallas = 0;
function assert(cond, msg) {
  if (cond) console.log('OK   — ' + msg);
  else { console.log('FALLO — ' + msg); fallas++; }
}

function crearBuffer() {
  const bytes = new Uint8Array(TAM);
  // codigo corto del club en el bloque 6 (+0x49), como lo lee codigoCortoEquipo
  const off = TEAM_BASE + CLUB * TEAM_STRIDE + 0x49;
  bytes[off] = 84; bytes[off + 1] = 83; bytes[off + 2] = 84; bytes[off + 3] = 0; // TST
  return bytes;
}
function ponerRegistro(bytes, off, codigo, secuencia) {
  for (let i = 0; i < codigo.length; i++) bytes[off + i] = codigo.charCodeAt(i);
  for (let i = codigo.length; i < 4; i++) bytes[off + i] = 0;
  for (let i = 0; i < 32; i++) bytes[off + 4 + i] = secuencia[i];
  // formacion 4-4-2 de referencia (profundidad; lateral no hace falta para la busqueda)
  const profs = [1, 8, 8, 8, 8, 20, 20, 20, 20, 40, 40];
  for (let s = 0; s < 11; s++) {
    bytes[off + FORM_OFF_REGISTRO + FORM_REL_DEPTH + s] = profs[s];
    if (s > 0) bytes[off + FORM_OFF_REGISTRO + FORM_REL_LATERAL + (s - 1)] = 40;
    bytes[off + FORM_OFF_REGISTRO + FORM_REL_POS + s] = s === 0 ? 0 : 7;
  }
}
const IDENTIDAD = Array.from({ length: 32 }, (_, i) => i);
// permutacion real observada en el save (historial de RETRO RACING)
const PERMUTADA = [0, 1, 2, 23, 4, 5, 6, 8, 9, 10, 22, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 3, 7, 24, 25, 26, 27, 28, 29, 30, 31];
const PROPIO = FORM_REGISTRO_BASE + CLUB * FORM_REGISTRO_STRIDE;

const ED = cargarPES5_EDITOR();

function esPermutacion32(bytes, off) {
  const visto = new Uint8Array(32);
  for (let k = 0; k < 32; k++) {
    const v = bytes[off + k];
    if (v >= 32 || visto[v]) return false;
    visto[v] = 1;
  }
  return true;
}

// Comprobaciones estructurales sin nombres ni formaciones fijas: sirven igual
// para el fixture y para el save real.
function comprobarEstructuraFormaciones(plano, etiqueta) {
  const sinFormacion = [], porOffset = new Map(), compartidos = [], permutacionesInvalidas = [];
  for (let c = 0; c < 138; c++) {
    const f = ED.leerFormacionEquipo(plano, c);
    if (!f) { sinFormacion.push(c); continue; }
    if (!esPermutacion32(plano, f.offset + 4)) permutacionesInvalidas.push(c);
    if (porOffset.has(f.offset)) compartidos.push(`${porOffset.get(f.offset)}+${c}@${f.offset}`);
    else porOffset.set(f.offset, c);
  }
  assert(sinFormacion.length === 0, `${etiqueta}: los 138 clubes tienen registro (sin formacion: ${sinFormacion.join(',') || 'ninguno'})`);
  assert(permutacionesInvalidas.length === 0, `${etiqueta}: todos los registros tienen una permutacion valida de 0..31 (invalidos: ${permutacionesInvalidas.join(',') || 'ninguno'})`);
  assert(compartidos.length === 0, `${etiqueta}: ningun offset lo comparten dos clubes (compartidos: ${compartidos.join(',') || 'ninguno'})`);
}

// 1) secuencia identidad: se encuentra en la posicion propia del club
{
  const bytes = crearBuffer();
  ponerRegistro(bytes, PROPIO, 'TST', IDENTIDAD);
  const f = ED.leerFormacionEquipo(bytes, CLUB);
  assert(!!f && f.offset === PROPIO, `identidad: encuentra el registro propio (offset ${f && f.offset}, esperado ${PROPIO})`);
  assert(!!f && f.nombre === '4-4-2', `identidad: lee la formacion 4-4-2 (obtenido: ${f && f.nombre})`);
}

// 2) secuencia permutada: tambien se encuentra
{
  const bytes = crearBuffer();
  ponerRegistro(bytes, PROPIO, 'TST', PERMUTADA);
  const f = ED.leerFormacionEquipo(bytes, CLUB);
  assert(!!f && f.offset === PROPIO, `permutada: encuentra el registro propio (offset ${f && f.offset}, esperado ${PROPIO})`);
  assert(!!f && f.nombre === '4-4-2', `permutada: lee la formacion 4-4-2 (obtenido: ${f && f.nombre})`);
}

// 3) byte repetido: no se encuentra
{
  const bytes = crearBuffer();
  const mala = IDENTIDAD.slice();
  mala[7] = mala[6];
  ponerRegistro(bytes, PROPIO, 'TST', mala);
  const f = ED.leerFormacionEquipo(bytes, CLUB);
  assert(!f, 'byte repetido: no se encuentra (null)');
}

// 4) byte >= 32: no se encuentra
{
  const bytes = crearBuffer();
  const mala = IDENTIDAD.slice();
  mala[31] = 32;
  ponerRegistro(bytes, PROPIO, 'TST', mala);
  const f = ED.leerFormacionEquipo(bytes, CLUB);
  assert(!f, 'byte 32: no se encuentra (null)');
}

// 5) registro fuera de la posicion propia (respaldo por codigo): se encuentra igual
{
  const bytes = crearBuffer();
  const fuera = 660000; // dentro de FORM_BUSCAR_DESDE..HASTA, lejos del club
  ponerRegistro(bytes, fuera, 'TST', PERMUTADA);
  const f = ED.leerFormacionEquipo(bytes, CLUB);
  assert(!!f && f.offset === fuera, `respaldo por codigo: encuentra el registro en ${fuera} (obtenido: ${f && f.offset})`);
  // y si la secuencia no es una permutacion, tampoco lo acepta el respaldo
  const bytes2 = crearBuffer();
  const mala = PERMUTADA.slice();
  mala[0] = 31;
  ponerRegistro(bytes2, fuera, 'TST', mala);
  assert(!ED.leerFormacionEquipo(bytes2, CLUB), 'respaldo por codigo: rechaza una secuencia con repetidos');
}

// 6) escribir no toca la permutacion (solo la formacion, +100 en adelante)
{
  const bytes = crearBuffer();
  ponerRegistro(bytes, PROPIO, 'TST', PERMUTADA);
  const permAntes = Array.from(bytes.slice(PROPIO + 4, PROPIO + 36));
  const rec = ED.escribirFormacionEquipo(bytes, CLUB, [
    { slot: 1, prof: 10, lat: 50, posNombre: 'CT' },
    { slot: 5, prof: 25, lat: 30, posNombre: 'CC' },
  ]);
  const permDespues = Array.from(bytes.slice(PROPIO + 4, PROPIO + 36));
  assert(rec === PROPIO, `escribir: devuelve el offset propio (${rec})`);
  assert(permDespues.every((v, i) => v === permAntes[i]), 'escribir: la permutacion de 32 bytes queda intacta');
  assert(bytes[PROPIO + FORM_OFF_REGISTRO + FORM_REL_DEPTH + 1] === 10
    && bytes[PROPIO + FORM_OFF_REGISTRO + FORM_REL_DEPTH + 5] === 25,
    'escribir: la profundidad de los slots pedidos si cambia');
}

// 7) fixture congelado (solo lectura): valores concretos de referencia
if (!fs.existsSync(SAVE_FIXTURE)) {
  console.error('No encuentro el fixture congelado en: ' + SAVE_FIXTURE);
  process.exit(1);
} else {
  console.log('Fixture congelado (SOLO LECTURA): ' + SAVE_FIXTURE);
  const planoFixture = descifrar(fs.readFileSync(SAVE_FIXTURE));
  const retro = ED.leerFormacionEquipo(planoFixture, 116);
  assert(!!retro, 'fixture: RETRO RACING (116) tiene registro de formacion');
  assert(!!retro && retro.offset === 789780, `fixture: RETRO RACING en el offset 789780 (obtenido: ${retro && retro.offset})`);
  assert(!!retro && retro.nombre === '3-4-3', `fixture: RETRO RACING -> 3-4-3 (obtenido: ${retro && retro.nombre})`);
  const emelec = ED.leerFormacionEquipo(planoFixture, 117);
  assert(!!emelec && emelec.offset === 790408 && emelec.nombre === '4-4-2',
    `fixture: CS EMELEC (117) -> offset 790408, 4-4-2 (obtenido: ${emelec && emelec.offset}, ${emelec && emelec.nombre})`);
  const sarnosas = ED.leerFormacionEquipo(planoFixture, 22);
  assert(!!sarnosas && sarnosas.offset === 730748 && sarnosas.nombre === '4-4-2',
    `fixture: SARNOSAS FC (22) -> offset 730748, 4-4-2 (obtenido: ${sarnosas && sarnosas.offset}, ${sarnosas && sarnosas.nombre})`);
  const hechiceros = ED.leerFormacionEquipo(planoFixture, 29);
  assert(!!hechiceros && hechiceros.offset === 735144 && hechiceros.nombre === '4-3-3',
    `fixture: HECHICEROS FC (29) -> offset 735144, 4-3-3 (obtenido: ${hechiceros && hechiceros.offset}, ${hechiceros && hechiceros.nombre})`);
  comprobarEstructuraFormaciones(planoFixture, 'fixture');
}

// 8) save real (solo lectura): solo comprobaciones estructurales, sin nombres
// ni formaciones fijas
if (!fs.existsSync(SAVE_REAL)) {
  console.log('AVISO — no existe el save real (' + SAVE_REAL + '): se saltan los casos con el save');
} else {
  console.log('Save real (SOLO LECTURA): ' + SAVE_REAL);
  const plano = descifrar(fs.readFileSync(SAVE_REAL));
  comprobarEstructuraFormaciones(plano, 'save real');
}

console.log(`\n${fallas === 0 ? 'TODO OK' : fallas + ' FALLO(S)'}`);
process.exit(fallas === 0 ? 0 : 1);
