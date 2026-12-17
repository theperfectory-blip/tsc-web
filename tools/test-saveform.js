// SAVEFORM: ida y vuelta modelo -> bytes -> decodificar con una copia del save.
// Usa el save de prueba tools/pes5/test-save-copy/KONAMI-WIN32PES5OPT (se descifra
// en memoria; nunca escribe en el archivo). Tambien cubre el caso que rompio la
// formacion por defecto: una tactica parcial con prof/lat/pos viejos no puede
// pisar las posiciones explicitas de formacion.slots.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const JS_DIR = path.join(RAIZ, 'tsc-src', 'js');
const CRYPT = require(path.join(__dirname, 'pes5', 'pes5-crypt.js'));
const SAVE = process.env.PES5_SAVE_COPY || path.join(__dirname, 'pes5', 'test-save-copy', 'KONAMI-WIN32PES5OPT');
const CLUB = 132; // MALVINAS JUNIORS CA

function cargarED() {
  const plantilla = fs.readFileSync(path.join(JS_DIR, 'pes5-plantilla.js'), 'utf8');
  const editor = fs.readFileSync(path.join(JS_DIR, 'pes5-editor.js'), 'utf8');
  const sandbox = {
    console,
    TextDecoder,
    fetch: async url => ({ json: async () => JSON.parse(fs.readFileSync(path.join(JS_DIR, 'pes5', path.basename(url)), 'utf8')) }),
  };
  vm.createContext(sandbox);
  vm.runInContext(plantilla, sandbox, { filename: 'pes5-plantilla.js' });
  vm.runInContext(editor + '\nthis.__PES5_EDITOR__ = PES5_EDITOR;', sandbox, { filename: 'pes5-editor.js' });
  return sandbox.__PES5_EDITOR__;
}

let fallas = 0;
function assert(cond, msg) {
  if (cond) console.log('OK   - ' + msg);
  else { console.log('FALLO - ' + msg); fallas++; }
}
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mismoArray = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);

function copia(bytes, off, len) { return Array.from(bytes.slice(off, off + len)); }
function esPermutacion32(arr) {
  if (!arr || arr.length !== 32) return false;
  const vistos = new Set(arr);
  if (vistos.size !== 32) return false;
  return arr.every(v => Number.isInteger(v) && v >= 0 && v < 32);
}

(async () => {
  if (!fs.existsSync(SAVE)) throw new Error('no existe la copia del save: ' + SAVE);
  const ED = cargarED();
  await ED.cargarMapa();
  const cifrado = fs.readFileSync(SAVE);
  const base = CRYPT.descifrar(cifrado);
  const antes = ED.leerFormacionCompleta(base, CLUB);
  assert(!!antes && antes.codigo === 'MAL', 'copia del save: Malvinas (club 132) decodifica con codigo MAL');
  const roster = ED.leerPlantillaEquipo(base, CLUB);
  assert(roster.length >= 11, 'copia del save: el plantel tiene al menos 11 jugadores');

  // Formacion 3-4-3 que la web queria escribir (prof 9/26/43; los laterales que
  // se editaron en la web; el codigo guardado sigue siendo CT/CC/ED/EI/DC y el
  // Libero sale de sistemaDef + liberoSlot).
  const titulares = [1323, 696, 979, 4415, 76, 1329, 4427, 465, 4428, 713, 699];
  const deseadas = [
    { slot: 0,  prof: 1,  lat: null, posNombre: 'PT' },
    { slot: 1,  prof: 9,  lat: 73,   posNombre: 'CT' },
    { slot: 2,  prof: 9,  lat: 53,   posNombre: 'CT' },
    { slot: 3,  prof: 9,  lat: 32,   posNombre: 'CT' },
    { slot: 4,  prof: 26, lat: 77,   posNombre: 'CC' },
    { slot: 5,  prof: 26, lat: 61,   posNombre: 'CC' },
    { slot: 6,  prof: 26, lat: 42,   posNombre: 'CC' },
    { slot: 7,  prof: 26, lat: 26,   posNombre: 'CC' },
    { slot: 8,  prof: 43, lat: 73,   posNombre: 'ED' },
    { slot: 9,  prof: 43, lat: 32,   posNombre: 'EI' },
    { slot: 10, prof: 43, lat: 53,   posNombre: 'DC' },
  ];
  const flechas = [
    [0,0,0,0,0,0,0,0], [0,0,0,1,1,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0], [0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,0], [0,0,0,0,1,0,0,0],
    [0,0,0,1,0,0,1,0], [0,0,0,0,1,0,0,0], [0,0,0,0,0,0,0,0],
  ];
  const actitudes = [0, 1, 0, 0, 0, 1, 1, 1, 2, 2, 0];
  const codigos = { PT: 0, CT: 7, CC: 19, ED: 30, EI: 29, DC: 36 };

  // La tactica parcial vieja (como el borrador de localStorage): prof/lat/pos
  // de la 4-4-2 anterior; flechas, actitudes y ajustes actuales.
  const profViejos = [1, 7, 7, 9, 9, 17, 29, 29, 34, 34, 45];
  const latViejos = [null, 63, 40, 85, 18, 53, 73, 36, 53, 61, 38];
  const posViejos = [0, 7, 7, 9, 8, 12, 23, 19, 26, 36, 35];
  const posNombreViejos = ['PT','CT','CT','DD','DI','CCD','CDR','CC','MP','DC','SD'];
  const extraTactica = {
    bloques: {
      principal: {
        slots: deseadas.map((s, i) => ({
          slot: i,
          prof: profViejos[i],
          lat: latViejos[i],
          pos: posViejos[i],
          posNombre: posNombreViejos[i],
          flechas: flechas[i].slice(),
          actitudDef: actitudes[i],
        })),
        sistemaDef: 1,
        liberoSlot: 1,
        nivel: 3,
        linea: 1,
        presion: 0,
        fueraJuego: 1,
        contra: 0,
      },
    },
    estrategia: { botones: [9, 3, 4, 5], modo: 1 },
    lanzadores: { cornerIzq: 0, cornerDer: 6, tlLargo: 9, tlCorto: 9, penal: 8, capitan: 5 },
  };
  const slotsPedido = deseadas.map(s => ({ slot: s.slot, prof: s.prof, lat: s.lat, posNombre: s.posNombre }));

  const trabajo = Uint8Array.from(base);
  const cambios = ED.aplicarFormacionPedido(trabajo, CLUB, titulares, slotsPedido, null, extraTactica);
  assert(Number.isInteger(cambios) && cambios >= 0, 'aplicarFormacionPedido termina y devuelve intercambios');

  const leido = ED.leerFormacionCompleta(trabajo, CLUB);
  assert(!!leido && leido.offset === antes.offset && leido.codigo === 'MAL', 'decodifica el mismo registro MAL');
  const principal = leido.bloques.principal;
  const slots = principal.slots;
  assert(mismoArray(slots.map(s => s.prof), deseadas.map(s => s.prof)), 'profundidad de las 11 casillas = modelo (la tactica vieja no pisa formacion.slots)');
  assert(mismoArray(slots.map(s => s.lat), deseadas.map(s => s.lat)), 'lateral de las 11 casillas = modelo');
  assert(mismoArray(slots.map(s => s.pos), deseadas.map(s => codigos[s.posNombre])), 'codigo de posicion de las 11 casillas = modelo');
  assert(mismoArray(slots.map(s => s.posNombre), deseadas.map(s => s.posNombre)), 'sigla almacenada de las 11 casillas = modelo');
  assert(slots.every((s, i) => mismoArray(s.flechas, flechas[i])), 'flechas de ataque por casilla = modelo');
  assert(mismoArray(slots.map(s => s.actitudDef), actitudes), 'actitud defensiva por casilla = modelo');
  assert(principal.sistemaDef === 1, 'sistema defensivo = Libero (1)');
  assert(principal.liberoSlot === 1, 'casilla del libero = 1');
  assert(principal.nivel === 3 && principal.linea === 1 && principal.presion === 0 && principal.fueraJuego === 1 && principal.contra === 0, 'ajustes de equipo = modelo');
  assert(igual(leido.estrategia, extraTactica.estrategia), 'estrategia (botones y modo) = modelo');
  assert(igual(leido.lanzadores, extraTactica.lanzadores), 'lanzadores y capitan = modelo');

  // Orden: casilla -> indice de plantel y jugador de cada casilla.
  const ordenBytes = copia(trabajo, leido.offset + 4, 32);
  const rosterDespues = ED.leerPlantillaEquipo(trabajo, CLUB);
  assert(esPermutacion32(ordenBytes), 'orden de 32 casillas sigue siendo permutacion de 0..31');
  const titularesPorCasilla = [];
  for (let i = 0; i < 11; i++) titularesPorCasilla.push(rosterDespues[ordenBytes[i]]);
  assert(mismoArray(titularesPorCasilla, titulares), 'orden: jugador de cada casilla 0..10 = titulares pedidos');
  assert(mismoArray(rosterDespues.slice(0, 11), titulares), 'plantel: los 11 titulares quedan en los slots 0..10');
  const formLegacy = ED.leerFormacionEquipo(trabajo, CLUB);
  assert(!!formLegacy && mismoArray(formLegacy.slots.map(s => s.prof), deseadas.map(s => s.prof)), 'leerFormacionEquipo (legado) lee la profundidad escrita');
  assert(mismoArray(formLegacy.slots.map(s => s.pos), deseadas.map(s => codigos[s.posNombre])), 'leerFormacionEquipo (legado) lee los codigos escritos');

  // Ida y vuelta literal: modelo (leido) -> escribirFormacionCompleta -> decodificar = modelo.
  const otra = Uint8Array.from(base);
  ED.escribirFormacionCompleta(otra, CLUB, leido);
  const leido2 = ED.leerFormacionCompleta(otra, CLUB);
  assert(igual(leido2, leido), 'ida y vuelta: modelo -> bytes -> decodificarFormacionCompleta = modelo');

  // Comprobar que los bloques A y B no se tocaron al aplicar el pedido.
  assert(igual(leido.bloques.a, antes.bloques.a) && igual(leido.bloques.b, antes.bloques.b), 'bloques A y B quedan como estaban');

  console.log(fallas ? ('SAVEFORM: ' + fallas + ' FALLO(S)') : 'SAVEFORM: OK');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error('SAVEFORM ERROR:', e && e.stack || e); process.exit(1); });
