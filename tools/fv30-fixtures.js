/* FV30 — genera los fixtures de la Alineación auto. a partir de las lecturas del
   puente medidas en el juego (tareas/fv30-datos/*.json) y del plantel de cada
   club en el option file del save (solo lectura: nunca se escribe ni se copia).

   Uso (desde la raíz del worktree):
     node tools/fv30-fixtures.js --save "<ruta al KONAMI-WIN32PES5OPT>"

   Salida: tools/fixtures/fv30/<equipo>.json, uno por equipo, con:
     casillas  siglas de las casillas 0–10 (por el código del juego)
     jugadores datos de cada índice de plantel que usa el módulo
     pasos     [acomodar, mejor]: antes/despues (orden del juego) y estado
*/
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const DATOS = path.join(RAIZ, 'tareas', 'fv30-datos');
const SALIDA = path.join(__dirname, 'fixtures', 'fv30');

/* Equipos medidos. `deshacer` deshace en el «antes» un cambio manual previo
   (intercambio de dos casillas) que el juego no registró como paso. */
const EQUIPOS = [
  { equipo: 'Malvinas', slug: 'malvinas', club: 132, lado: 0, pasos: [
    { nombre: 'acomodar', antes: 'auto1', deshacer: [[6, 7]], despues: 'auto1' },
    { nombre: 'mejor', antes: 'auto1', despues: 'auto2' } ] },
  { equipo: 'Sarnosas', slug: 'sarnosas', club: 22, lado: 1, pasos: [
    { nombre: 'acomodar', antes: 'sar0', despues: 'sar1' },
    { nombre: 'mejor', antes: 'sar1', despues: 'sar2' } ] },
  { equipo: 'Retro Racing', slug: 'retro-racing', club: 116, lado: 0, pasos: [
    { nombre: 'acomodar', antes: 'r0', despues: 'r1' },
    { nombre: 'mejor', antes: 'r1', despues: 'r2' } ] },
  { equipo: 'Prometeus', slug: 'prometeus', club: 21, lado: 1, pasos: [
    { nombre: 'acomodar', antes: 'p0', despues: 'p1' },
    { nombre: 'mejor', antes: 'p1', despues: 'p2' } ] },
  { equipo: 'Dep. Siesta', slug: 'dep-siesta', club: 124, lado: 0, pasos: [
    { nombre: 'acomodar', antes: 's0', despues: 's1' },
    { nombre: 'mejor', antes: 's1', despues: 's2' } ] },
  { equipo: 'Chapulines', slug: 'chapulines', club: 20, lado: 1, pasos: [
    { nombre: 'acomodar', antes: 'c0', despues: 'c1' },
    { nombre: 'mejor', antes: 'c1', despues: 'c2' } ] },
];

function argumento(nombre){
  const i = process.argv.indexOf(nombre);
  return i >= 0 ? process.argv[i + 1] : null;
}

/* Tabla de códigos del juego -> sigla, tomada de formacion-vivo.js (no se duplica). */
function codigoSigla(){
  const src = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
  const bloque = /const CODIGO_SIGLA = \{([\s\S]*?)\};/.exec(src);
  if (!bloque) throw new Error('No se encuentra CODIGO_SIGLA en formacion-vivo.js');
  const tabla = {};
  const re = /(\d+):\s*'([A-Z]+)'/g;
  let m;
  while ((m = re.exec(bloque[1]))) tabla[m[1]] = m[2];
  return tabla;
}

function leerLectura(nombre){
  return JSON.parse(fs.readFileSync(path.join(DATOS, nombre + '.json'), 'utf8'));
}

/* Plantel de un club con los datos que usa el módulo, por id (número). */
async function plantelDelClub(savePath, club){
  const crypt = require(path.join(RAIZ, 'tools', 'pes5', 'pes5-crypt.js'));
  const PL = require(path.join(JS, 'pes5-plantilla.js'));
  const sb = { console, TextDecoder, fetch: async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(JS, 'pes5', path.basename(u)), 'utf8')) }) };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(JS, 'pes5-editor.js'), 'utf8') + '\nthis.ED=PES5_EDITOR;', sb);
  const ED = sb.ED;
  await ED.cargarMapa();
  try { await ED.cargarNombresEquipos(); } catch (e) { /* los nombres de equipo no son necesarios */ }
  const bytes = crypt.descifrar(new Uint8Array(fs.readFileSync(savePath)));
  const jugadores = PL.plantillaParaEditor(ED, bytes, club);
  const porId = new Map();
  jugadores.forEach(function(j){
    porId.set(Number(String(j.id).slice(1)), {
      name: j.name, dorsal: j.dorsal, primaryPos: j.primaryPos, positions: j.positions,
      stats: j.stats, sec: j.sec || {}, foot: j.foot, side: j.side,
    });
  });
  return porId;
}

function generar(eq, plantel, codigos){
  const pasosSalida = [];
  let casillas = null;
  eq.pasos.forEach(function(paso){
    const antes = leerLectura(paso.antes);
    const despues = leerLectura(paso.despues);
    const e0 = antes.equipos[eq.lado];
    const e1 = despues.equipos[eq.lado];
    const orden = e0.orden.slice();
    (paso.deshacer || []).forEach(function(par){
      const a = par[0], b = par[1];
      const t = orden[a]; orden[a] = orden[b]; orden[b] = t;
    });
    if (!casillas){
      casillas = [];
      for (let c = 0; c <= 10; c++){
        const s = e0.slots.find(function(x){ return x.casilla === c; });
        const sigla = s ? codigos[String(s.codigo)] : null;
        if (!sigla) throw new Error(eq.equipo + ': casilla ' + c + ' sin sigla');
        if (s.pos && s.pos !== sigla) console.warn('  aviso ' + eq.equipo + ' casilla ' + c + ': pos ' + s.pos + ' vs codigo ' + sigla);
        casillas.push(sigla);
      }
    }
    pasosSalida.push({
      nombre: paso.nombre,
      modo: paso.nombre === 'acomodar' ? 'acomodar' : 'mejor',
      enPartido: !!antes.estado.partidoEmpezado,
      cambiosRestantes: e0.cambiosRestantes == null ? null : Number(e0.cambiosRestantes),
      salidos: [],
      antes: { orden: orden, cond: e0.estadoJugador.slice() },
      despues: { orden: e1.orden.slice() },
      origen: { antes: paso.antes, despues: paso.despues, deshacer: paso.deshacer || [] },
    });
  });
  // Datos de cada índice de plantel (el plantel no cambia entre pasos).
  const jugadores = {};
  leerLectura(eq.pasos[0].antes).equipos[eq.lado].ids.forEach(function(id, indice){
    if (!id) return;
    const j = plantel.get(Number(id));
    if (j) jugadores[indice] = j;
  });
  return {
    _fuente: 'tareas/fv30-datos (lecturas del puente, juego en vivo). Plantel del option file (solo lectura).',
    equipo: eq.equipo, club: eq.club, lado: eq.lado,
    casillas: casillas,
    jugadores: jugadores,
    pasos: pasosSalida,
  };
}

(async function(){
  const savePath = argumento('--save');
  if (!savePath){
    console.error('Uso: node tools/fv30-fixtures.js --save "<ruta al KONAMI-WIN32PES5OPT>"');
    process.exit(2);
  }
  const codigos = codigoSigla();
  fs.mkdirSync(SALIDA, { recursive: true });
  for (const eq of EQUIPOS){
    const plantel = await plantelDelClub(savePath, eq.club);
    const fixture = generar(eq, plantel, codigos);
    const ruta = path.join(SALIDA, eq.slug + '.json');
    fs.writeFileSync(ruta, JSON.stringify(fixture, null, 2) + '\n', 'utf8');
    console.log('OK ' + path.relative(RAIZ, ruta) + ' · ' + fixture.casillas.join(' ') + ' · jugadores ' + Object.keys(fixture.jugadores).length);
  }
})().catch(function(e){ console.error(e); process.exit(1); });
