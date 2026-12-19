// Prueba de Slice B: leerJugadorCompleto / escribirJugadorCompleto /
// leerPlantillaCompleta / equiposDelJugador de PES5_EDITOR (tsc-src/js/pes5-editor.js).
//
// pes5-editor.js es un modulo de navegador (usa `fetch` para cargar los
// JSON, sin module.exports) — para poder probar el codigo REAL (no una
// reimplementacion paralela en Node) se carga y ejecuta con `vm` en un
// sandbox chico que sustituye `fetch` por lectura de disco.
//
// Uso:
//   node test-jugador-completo.js [path-al-save-real, solo lectura]
//   (por defecto usa el save real del juego, en modo SOLO LECTURA).
//
// Los valores concretos (nombres, alturas, plantilla de Bolton, etc.) se
// comprueban SOLO contra el fixture congelado
// tools/fixtures/pes5/KONAMI-WIN32PES5OPT, que no cambia cuando un
// presidente renombra jugadores o edita el save. El save real, si existe,
// solo se usa para comprobaciones estructurales (rango de alturas,
// round-trip de jugadores elegidos por indice y orden de roster de un club
// elegido por indice). El save real nunca se escribe: los round-trip se
// hacen sobre una copia en memoria del buffer ya descifrado.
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
      // url = baseUrl + 'pes5-map.json' (o -teams.json) — solo usamos el nombre de archivo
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

let fallas = 0;
function assert(cond, msg) {
  if (cond) { console.log('OK   — ' + msg); }
  else { console.log('FALLO — ' + msg); fallas++; }
}

function cambiosDesdeLeido(leido) {
  const cambios = {
    atributos: leido.atributos,
    escala8: leido.escala8,
    habilidades: leido.habilidades,
    edad: leido.edad,
    altura: leido.altura,
    pieDominante: leido.pieDominante,
    lesiones: leido.lesiones,
  };
  if (leido.lesiones == null) delete cambios.lesiones;
  return cambios;
}

// Round-trip en memoria: leer -> escribir los mismos valores -> releer.
// No toca el archivo ni el buffer `plano` original.
function comprobarRoundTrip(ED, plano, idPrueba, etiqueta) {
  const antes = Uint8Array.from(plano); // copia completa para comparar
  const copia = Uint8Array.from(plano); // copia de trabajo, no tocamos `plano`
  const leidoAntes = ED.leerJugadorCompleto(copia, idPrueba);
  const escritos = ED.escribirJugadorCompleto(copia, idPrueba, cambiosDesdeLeido(leidoAntes));
  console.log(`${etiqueta}: escribirJugadorCompleto (round-trip, mismos valores) escribio ${escritos.length} campos: ${escritos.join(', ')}`);

  // ---------- C1.4: con los mismos valores, no debe escribir NINGUN campo
  // (escritos === []) ni tocar el contador de ediciones (+0x32) ----------
  assert(Array.isArray(escritos) && escritos.length === 0, `${etiqueta}: escribirJugadorCompleto con los mismos valores devuelve [] (obtenido: ${JSON.stringify(escritos)})`);

  const BASE = 36872, STRIDE = 124;
  const off = BASE + idPrueba * STRIDE;
  const difs = [];
  for (let i = 0; i < STRIDE; i++) {
    const a = antes[off + i], b = copia[off + i];
    if (a !== b) difs.push(off + i);
  }
  console.log(`${etiqueta}: bytes distintos en el registro tras round-trip: ${difs.length} (offsets relativos: ${difs.map(o => '0x' + (o - off).toString(16)).join(', ')})`);
  assert(difs.length === 0, `${etiqueta}: C1.4: ningun byte del registro cambia (ni siquiera el contador +0x32) cuando no hay cambios reales`);

  const contadorAntes = ED.leerJugadorCompleto(plano, idPrueba).contadorEdiciones;
  const contadorDespues = ED.leerJugadorCompleto(copia, idPrueba).contadorEdiciones;
  assert(contadorAntes === contadorDespues, `${etiqueta}: C1.4: contadorEdiciones NO cambia cuando no se escribio nada real (${contadorAntes} -> ${contadorDespues})`);

  // releer con leerJugadorCompleto y comparar todos los campos (menos contador)
  const leidoDespues = ED.leerJugadorCompleto(copia, idPrueba);
  assert(JSON.stringify(leidoAntes.atributos) === JSON.stringify(leidoDespues.atributos), `${etiqueta}: atributos identicos tras el round-trip`);
  assert(JSON.stringify(leidoAntes.escala8) === JSON.stringify(leidoDespues.escala8), `${etiqueta}: escala8 identica tras el round-trip`);
  assert(JSON.stringify(leidoAntes.habilidades) === JSON.stringify(leidoDespues.habilidades), `${etiqueta}: habilidades identicas tras el round-trip`);
  assert(leidoAntes.edad === leidoDespues.edad, `${etiqueta}: edad identica tras el round-trip`);
  assert(leidoAntes.altura === leidoDespues.altura, `${etiqueta}: altura identica tras el round-trip`);
  assert(leidoAntes.pieDominante === leidoDespues.pieDominante, `${etiqueta}: pieDominante identico tras el round-trip`);
  assert(leidoAntes.lesiones === leidoDespues.lesiones, `${etiqueta}: lesiones identicas tras el round-trip`);
}

async function main() {
  const PES5_EDITOR = cargarPES5_EDITOR();
  await PES5_EDITOR.cargarMapa('./'); // el sandbox ignora baseUrl, solo usa el basename
  await PES5_EDITOR.cargarNombresEquipos('./');

  if (!fs.existsSync(SAVE_FIXTURE)) {
    console.error('No encuentro el fixture congelado en: ' + SAVE_FIXTURE);
    process.exit(1);
  }
  console.log('Fixture congelado (SOLO LECTURA): ' + SAVE_FIXTURE);
  const plano = descifrar(fs.readFileSync(SAVE_FIXTURE));

  // ---------- 1) valores conocidos sobre el fixture congelado ----------
  const idRonaldinho = PES5_EDITOR.buscarJugadorPorNombre(plano, 'Ronaldinho');
  assert(idRonaldinho === 999, `fixture: Ronaldinho esta en el registro 999 (obtenido: ${idRonaldinho})`);
  const jugRonaldinho = PES5_EDITOR.leerJugadorCompleto(plano, 999);
  assert(jugRonaldinho.nombre === 'Ronaldinho', `fixture: leerJugadorCompleto(999).nombre === "Ronaldinho" (obtenido: "${jugRonaldinho.nombre}")`);

  // Referencias fijadas al copiar el fixture: registro y altura exactos.
  const alturasEsperadas = {
    Puskas: { id: 4563, altura: 172 },
    Romario: { id: 4645, altura: 169 },
    Ibrahimovic: { id: 631, altura: 192 },
    Henry: { id: 195, altura: 188 },
  };
  for (const [nombre, esperado] of Object.entries(alturasEsperadas)) {
    const id = PES5_EDITOR.buscarJugadorPorNombre(plano, nombre);
    assert(id === esperado.id, `fixture: ${nombre} esta en el registro ${esperado.id} (obtenido: ${id})`);
    if (id >= 0) {
      const j = PES5_EDITOR.leerJugadorCompleto(plano, id);
      assert(j.altura === esperado.altura, `fixture: ${nombre} (id ${id}): altura leida ${j.altura} === esperada ${esperado.altura}`);
    }
  }

  // ---------- 2) distribucion de alturas de los 4894 jugadores con nombre ----------
  // Slice C2.2 bis (2026-09-15): el tope real del juego es 205, no 211 (los
  // 211 son el limite crudo de los 6 bits, pero el editor de PES5 no deja
  // pasar de 205). El fixture congelado tiene min=148 y max=205.
  let conNombre = 0, minAltura = Infinity, maxAltura = -Infinity, fueraDeRango = 0;
  for (let id = 0; id < 5000; id++) {
    const nombre = PES5_EDITOR.nombreDeRegistro(plano, id);
    if (!nombre) continue;
    conNombre++;
    const j = PES5_EDITOR.leerJugadorCompleto(plano, id);
    if (j.altura < minAltura) minAltura = j.altura;
    if (j.altura > maxAltura) maxAltura = j.altura;
    if (j.altura < 148 || j.altura > 205) fueraDeRango++;
  }
  console.log(`fixture: jugadores con nombre: ${conNombre} (esperado 4894)`);
  console.log(`fixture: altura min=${minAltura} max=${maxAltura} fuera_de_rango(148-205)=${fueraDeRango}`);
  assert(conNombre === 4894, `fixture: 4894 jugadores con nombre (obtenido: ${conNombre})`);
  assert(minAltura === 148, `fixture: altura minima === 148 (obtenido: ${minAltura})`);
  assert(maxAltura === 205, `fixture: altura maxima === 205 (obtenido: ${maxAltura})`);
  assert(fueraDeRango === 0, `fixture: 0 jugadores con altura fuera de 148-205 (obtenido: ${fueraDeRango})`);

  // ---------- 3) round-trip sobre el fixture (jugador de referencia Henry) ----------
  const idPrueba = PES5_EDITOR.buscarJugadorPorNombre(plano, 'Henry');
  assert(idPrueba === 195, `fixture: jugador de prueba "Henry" encontrado en el registro 195 (obtenido: ${idPrueba})`);
  if (idPrueba >= 0) comprobarRoundTrip(PES5_EDITOR, plano, idPrueba, 'fixture/Henry');

  // ---------- 4) leerPlantillaCompleta / equiposDelJugador (fixture) ----------
  const iBolton = PES5_EDITOR.buscarEquipoPorNombre(plano, 'Bolton Wanderers');
  assert(iBolton === 4, `fixture: Bolton Wanderers encontrado en el indice 4 (obtenido: ${iBolton})`);
  if (iBolton >= 0) {
    const BOLTON_IDS_ESPERADOS = [
      162, 1550, 1541, 1542, 1543, 1545, 814, 1546, 247, 1547, 1548,
      1549, 877, 834, 1551, 836, 1544, 1553, 1554, 931, 1555,
    ];
    const plantilla = PES5_EDITOR.leerPlantillaCompleta(plano, iBolton);
    const idsEsperados = PES5_EDITOR.leerPlantillaEquipo(plano, iBolton);
    assert(JSON.stringify(idsEsperados) === JSON.stringify(BOLTON_IDS_ESPERADOS), `fixture: roster exacto de Bolton (${idsEsperados.length} ids)`);
    assert(plantilla.length === idsEsperados.length, `fixture: leerPlantillaCompleta(Bolton) tiene ${plantilla.length} jugadores (esperado ${idsEsperados.length})`);
    assert(plantilla.every((j, i) => j.id === idsEsperados[i]), 'fixture: leerPlantillaCompleta respeta el orden del roster');
    assert(plantilla.length === 21 && plantilla[0].nombre === 'Jääskeläinen' && plantilla[0].altura === 191,
      `fixture: primer jugador de Bolton es Jääskeläinen (191cm) (obtenido: ${plantilla[0] && plantilla[0].nombre}, ${plantilla[0] && plantilla[0].altura})`);
    const ultimo = plantilla[plantilla.length - 1];
    assert(!!ultimo && ultimo.nombre === 'James Sinclair' && ultimo.altura === 178,
      `fixture: ultimo jugador de Bolton es James Sinclair (178cm) (obtenido: ${ultimo && ultimo.nombre}, ${ultimo && ultimo.altura})`);
    console.log('fixture: plantilla de Bolton: ' + plantilla.map(j => `${j.nombre} (${j.altura}cm, ${j.edad}a)`).join(', '));
  }

  if (idRonaldinho >= 0) {
    const equipos = PES5_EDITOR.equiposDelJugador(plano, idRonaldinho);
    console.log(`fixture: equiposDelJugador(Ronaldinho) -> indices ${JSON.stringify(equipos)} = ${equipos.map(i => PES5_EDITOR.nombreEquipo(plano, i)).join(', ')}`);
    assert(JSON.stringify(equipos) === JSON.stringify([61]), `fixture: equiposDelJugador(Ronaldinho) devuelve [61] (obtenido: ${JSON.stringify(equipos)})`);
    assert(equipos.length === 1 && PES5_EDITOR.nombreEquipo(plano, equipos[0]) === 'CENTINELA LIMA',
      `fixture: Ronaldinho juega en CENTINELA LIMA (obtenido: ${equipos.map(i => PES5_EDITOR.nombreEquipo(plano, i)).join(', ')})`);
  }

  // ---------- 5) comprobaciones estructurales sobre el save real ----------
  // Sin nombres ni formaciones fijas: deben seguir pasando aunque los
  // presidentes renombren jugadores o cambien la formacion de su club.
  if (!fs.existsSync(SAVE_REAL)) {
    console.log('AVISO — no existe el save real (' + SAVE_REAL + '): se saltan las comprobaciones estructurales');
  } else {
    console.log('Save real (SOLO LECTURA): ' + SAVE_REAL);
    const planoVivo = descifrar(fs.readFileSync(SAVE_REAL));

    let conNombreVivo = 0, minAlturaVivo = Infinity, maxAlturaVivo = -Infinity, fueraDeRangoVivo = 0;
    const idsValidos = [];
    for (let id = 0; id < 5000; id++) {
      const nombre = PES5_EDITOR.nombreDeRegistro(planoVivo, id);
      if (!nombre) continue;
      conNombreVivo++;
      idsValidos.push(id);
      const j = PES5_EDITOR.leerJugadorCompleto(planoVivo, id);
      if (j.altura < minAlturaVivo) minAlturaVivo = j.altura;
      if (j.altura > maxAlturaVivo) maxAlturaVivo = j.altura;
      if (j.altura < 148 || j.altura > 205) fueraDeRangoVivo++;
    }
    console.log(`save real: jugadores con nombre: ${conNombreVivo}, altura min=${minAlturaVivo} max=${maxAlturaVivo} fuera_de_rango(148-205)=${fueraDeRangoVivo}`);
    assert(conNombreVivo > 0 && conNombreVivo <= 5000, `save real: cantidad de jugadores con nombre razonable (obtenido: ${conNombreVivo})`);
    assert(idsValidos.length >= 3, `save real: hay al menos 3 jugadores con nombre para probar (obtenido: ${idsValidos.length})`);
    assert(minAlturaVivo >= 148, `save real: altura minima >= 148 (obtenido: ${minAlturaVivo})`);
    assert(maxAlturaVivo <= 205, `save real: altura maxima <= 205 (obtenido: ${maxAlturaVivo})`);
    assert(fueraDeRangoVivo === 0, `save real: 0 jugadores con altura fuera de 148-205 (obtenido: ${fueraDeRangoVivo})`);

    if (idsValidos.length >= 3) {
      const elegidos = [idsValidos[0], idsValidos[Math.floor(idsValidos.length / 2)], idsValidos[idsValidos.length - 1]];
      for (const id of elegidos) {
        const leido = PES5_EDITOR.leerJugadorCompleto(planoVivo, id);
        comprobarRoundTrip(PES5_EDITOR, planoVivo, id, `save real/${id}:${leido.nombre}`);
      }
    }

    // Club elegido por indice: el primero con roster no vacio.
    let clubElegido = -1;
    for (let c = 0; c < 138; c++) {
      if (PES5_EDITOR.leerPlantillaEquipo(planoVivo, c).length > 0) { clubElegido = c; break; }
    }
    assert(clubElegido >= 0, `save real: hay al menos un club con roster (obtenido: ${clubElegido})`);
    if (clubElegido >= 0) {
      const idsEsperados = PES5_EDITOR.leerPlantillaEquipo(planoVivo, clubElegido);
      const plantilla = PES5_EDITOR.leerPlantillaCompleta(planoVivo, clubElegido);
      console.log(`save real: club ${clubElegido} (${PES5_EDITOR.nombreEquipo(planoVivo, clubElegido)}) con ${plantilla.length} jugadores`);
      assert(plantilla.length === idsEsperados.length, `save real: leerPlantillaCompleta(club ${clubElegido}) tiene ${plantilla.length} jugadores (esperado ${idsEsperados.length})`);
      assert(plantilla.every((j, i) => j.id === idsEsperados[i]), `save real: leerPlantillaCompleta respeta el orden del roster del club ${clubElegido}`);
      assert(plantilla.every((j, i) => i === 0 || j.slot > plantilla[i - 1].slot), `save real: los slots del club ${clubElegido} van en orden creciente`);
      if (plantilla.length > 0) {
        const equipos = PES5_EDITOR.equiposDelJugador(planoVivo, plantilla[0].id);
        assert(equipos.includes(clubElegido), `save real: equiposDelJugador del primer jugador del club ${clubElegido} lo incluye`);
      }
    }
  }

  console.log(`\n${fallas === 0 ? 'TODO OK' : fallas + ' FALLO(S)'}`);
  process.exit(fallas === 0 ? 0 : 1);
}

main().catch(e => { console.error('ERROR:', e.stack || e); process.exit(1); });
