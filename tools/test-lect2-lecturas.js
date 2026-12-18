/* LECT2 — lectura de Firestore y cachés de la Tool/Formación en vivo.
   Pruebas de comportamiento sin navegador:
     1. dbQuery filtra en Firestore por igualdad y suma temporadas archivadas.
     2. Mejoras y la Tool ya no llaman dbGetAll('coins', …).
     3. La Tool guarda en memoria users/perfiles/plantillas/teams al reabrir y
        «Actualizar datos» las recarga.
     4. El presidente no pide toda la colección pes5_plantillas; el admin la
        pide una sola vez por sesión (y reutiliza la caché de la Tool).
     5. El publicador no manda latido sin partido, manda el cambio al instante,
        respeta 15 s con partido y publica desconectado una sola vez.
     6. prepararEstado resuelve de inmediato con sin-partido/desconectado.
     7. El presidente no tiene onSnapshot abierto con Formación cerrada.
     8. Al cerrar Formación el admin publica fase:'desconectado'.

   node tools/test-lect2-lecturas.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');
const YUNACOINS_RULES = require('../tsc-src/js/yunacoins-rules.js');

/* ------------------------------------------------------------------ 1. dbQuery */
async function probarDbQuery(){
  const fake = { calls: [], docs: [], fail: false };
  const mockDb = {
    collection(store){
      const filtros = [];
      const col = {
        where(campo, op, valor){ filtros.push([campo, op, valor]); fake.calls.push({ store, campo, op, valor }); return col; },
        get(opts){
          fake.options = opts;
          if (fake.fail) return Promise.reject(Object.assign(new Error('sin conexión'), { code: 'unavailable' }));
          const rows = fake.docs.filter(d => filtros.every(([c, , v]) => d[c] === v));
          return Promise.resolve({ docs: rows.map(d => ({ data: () => ({ ...d }) })) });
        },
      };
      return col;
    },
  };
  fake.docs = [
    { id: 1, teamId: 2, season: 2, reason: 'mejora PES5 (admin)' },
    { id: 2, teamId: 2, season: 2, reason: 'Stream' },
    { id: 3, teamId: 3, season: 2, reason: 'mejora PES5 (admin)' },
    { id: 4, teamId: 2, season: 1, reason: 'mejora PES5 (admin)' },
  ];
  const c = {
    console, Promise, Error, Object, Array, Map, Set, Number, String, JSON, Date, Math, isFinite,
    setTimeout, clearTimeout, setInterval, clearInterval,
    USE_FIRESTORE: true, __fakeDb: mockDb, window: null,
  };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(leer('tsc-src', 'js', 'state.js'), c);
  vm.runInContext('db = __fakeDb;', c);
  vm.runInContext(leer('tsc-src', 'js', 'db.js'), c);
  // Un registro archivado de la temporada 1 que cumple teamId 2 + season 1.
  vm.runInContext(`_archAdd({
    season: { number: 1, name: 'T1' }, generatedAt: '', teamsAtClose: [],
    counts: { coins: 1, competitions: 0, phases: 0, matches: 0, matchHistory: 0, sorteo: 0, sorteoEvents: 0, calDayLabels: 0 },
    stores: { coins: [{ id: 9, teamId: 2, season: 1, reason: 'mejora PES5 arch' }], competitions: [], phases: [], matches: [], matchHistory: [], sorteo: [], sorteoEvents: [], calDayLabels: [] },
  });`, c);

  fake.calls.length = 0;
  const r1 = await c.dbQuery('coins', { teamId: 2, season: 1 });
  assert.deepEqual(r1.map(x => x.id).sort((a, b) => a - b), [4, 9], 'suma lo archivado que cumple las condiciones (id 9) al de Firestore (id 4)');
  assert.equal(fake.calls.length, 2, 'usa dos where de igualdad');
  assert.deepEqual(fake.calls.map(x => [x.campo, x.op, x.valor]), [['teamId', '==', 2], ['season', '==', 1]], 'teamId y season como números en Firestore');
  assert.equal(fake.options && fake.options.source, 'server', 'lee del servidor, no de caché');

  fake.calls.length = 0;
  const r2 = await c.dbQuery('coins', { teamId: 2, season: 2 }, x => String(x.reason).startsWith('mejora PES5'));
  assert.deepEqual(r2.map(x => x.id), [1], 'filtra por teamId/season en Firestore y por reason en el cliente');
  assert.ok(!r2.some(x => x.id === 2 || x.id === 3 || x.id === 9), 'no trae otros equipos, temporadas ni el archivado de otra temporada');

  // Lanza si no hay conexión: nunca devuelve una caché vacía como dato.
  fake.fail = true;
  await assert.rejects(() => c.dbQuery('coins', { teamId: 2, season: 2 }), /sin conexión/);
  fake.fail = false;
}

/* -------------------------------------------- 2. Mejoras/Tool sin dbGetAll coins */
function probarSinDbGetAllCoins(){
  for (const file of ['mejoras-page.js', 'mejoras-page-main.js', 'pes5-tool.js', 'pes5-tool-main.js']){
    const src = leer('tsc-src', 'js', file);
    assert.doesNotMatch(src, /dbGetAll\(\s*['"]coins['"]/, file + ' ya no llama dbGetAll(\'coins\', …)');
    assert.match(src, /dbQuery\(\s*['"]coins['"]/, file + ' consulta coins con dbQuery');
  }
  for (const file of ['pes5-tool.js', 'pes5-tool-main.js']){
    const src = leer('tsc-src', 'js', file);
    assert.match(src, /Actualizar datos/, file + ' tiene el botón Actualizar datos');
    assert.match(src, /data-onclick="ptActualizarDatosClick\(\)"/, file + ' conecta el botón con data-onclick');
    assert.match(src, /refreshCw:\s*'<svg[^>]*>[\s\S]{0,80}M3 12a9 9 0 0 1 9-9/, file + ' usa ícono Lucide refresh-cw');
    assert.match(src, /function ptActualizarDatosClick\(/, file + ' define la recarga forzada');
    assert.match(src, /_cachePlantillaGuardar\(t\.id/, file + ' actualiza la caché al publicar una plantilla');
    assert.match(src, /_DATOS_TOOL\.perfiles = PERFILES_TOOL/, file + ' actualiza la caché al guardar un perfil');
  }
  const users = leer('tsc-src', 'js', 'users-admin.js');
  assert.match(users, /_uaAvisarCacheTool\(uid, \{ role \}\)/, 'al asignar un rol se actualiza la entrada en memoria de la Tool');
}

/* ---------------------------------------------------------- 3. Tool: memoria */
async function probarToolMemoria(file){
  const counts = { users: 0, perfiles: 0, plantillas: 0, teams: 0 };
  const toolSrc = leer('tsc-src', 'js', file);
  const marca = toolSrc.lastIndexOf('})();');
  assert.ok(marca > 0, 'cierre del IIFE de ' + file);
  const probe = toolSrc.slice(0, marca) + `
window.__t = { cargarEquiposYPresidentes, ptActualizarDatosClick, _cargarPerfilesTool, _cachePlantillasTodas };
})();`;
  const c = {
    console, Promise, Error, Object, Array, Map, Set, Number, String, JSON, Date, Math, Infinity,
    setTimeout, clearTimeout, setInterval, clearInterval, TextEncoder, crypto: { subtle: {} },
    YUNACOINS_RULES, PES5_PLANTILLA,
    PES5_SAVE: { tieneSoporte: () => false },
    PES5_CRYPT: {}, PES5_EDITOR: {}, PES5_CLUBES: {}, PES5_YUNACOINS: null,
    AUTH: { user: { uid: 'admin1', email: 'admin@emu.test' }, role: 'admin', teamId: null },
    STATE: { season: 2, mode: 'admin', adminPage: 'pes5-admin' },
    showToast: () => {},
    addEventListener(){}, removeEventListener(){},
    document: { getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, addEventListener(){}, removeEventListener(){}, createElement: () => ({}) },
    dbGetAll: async (store) => {
      if (store === 'teams'){ counts.teams++; return [{ id: 1, name: 'Uno', pes5ClubIdx: 132, status: 'ACTIVO' }, { id: 2, name: 'Dos', pes5ClubIdx: 21, status: 'ACTIVO' }]; }
      counts[store] = (counts[store] || 0) + 1;
      return [];
    },
    firebase: {},
    escHtml: v => String(v == null ? '' : v),
  };
  c.window = c;
  c.firebase.firestore = () => ({
    collection(name){
      if (name === 'users'){
        return { get(){ counts.users++; return Promise.resolve({ docs: [{ data: () => ({ uid: 'u1', teamId: 1, displayName: 'Pres' }) }] }); } };
      }
      if (name === 'pes5_perfiles'){
        return { get(){ counts.perfiles++; return Promise.resolve({ forEach(){ } }); } };
      }
      if (name === 'pes5_plantillas'){
        return { get(){
          counts.plantillas++;
          return Promise.resolve({ forEach(fn){ fn({ id: '1', data: () => ({ teamId: 1, jugadores: [{ id: 'r1', name: 'A' }] }) }); } });
        } };
      }
      return { doc(){ return { get(){ return Promise.resolve({ exists: false }); }, set(){ return Promise.resolve(); } }; } };
    },
  });
  vm.createContext(c);
  vm.runInContext(probe, c, { filename: file });
  const t = c.__t;
  assert.ok(t && t.ptActualizarDatosClick, file + ': exportación de prueba');

  await t.cargarEquiposYPresidentes();
  assert.equal(counts.teams, 1, file + ': equipos se lee la primera vez');
  assert.equal(counts.users, 1, file + ': users se lee la primera vez');
  await t.cargarEquiposYPresidentes();
  assert.equal(counts.teams, 1, file + ': equipos NO se relee al reabrir');
  assert.equal(counts.users, 1, file + ': users NO se relee al reabrir');

  await t._cargarPerfilesTool();
  await t._cargarPerfilesTool();
  assert.equal(counts.perfiles, 1, file + ': perfiles se lee una vez por sesión');
  await t._cachePlantillasTodas();
  await t._cachePlantillasTodas();
  assert.equal(counts.plantillas, 1, file + ': plantillas se lee una vez por sesión');

  await t.ptActualizarDatosClick();
  assert.equal(counts.teams, 2, file + ': Actualizar datos recarga equipos');
  assert.equal(counts.users, 2, file + ': Actualizar datos recarga users');
  assert.equal(counts.perfiles, 2, file + ': Actualizar datos recarga perfiles');
  await t._cachePlantillasTodas();
  assert.equal(counts.plantillas, 2, file + ': Actualizar datos invalida y recarga plantillas');
}

/* -------------------------- 4-7. Formación en vivo (nombres, estado, cierre) */
async function probarFormacion(){
  const plantillas = {
    '1': { teamId: 1, teamName: 'Mi equipo', pes5ClubIdx: 132, jugadores: [{ id: 'r1', name: 'Propio Uno' }, { id: 'r2', name: 'Propio Dos' }] },
    '38': { teamId: 38, teamName: 'Rival proximo', pes5ClubIdx: 21, jugadores: [{ id: 'r200', name: 'Rival Proximo' }] },
    '39': { teamId: 39, teamName: 'Rival vivo', pes5ClubIdx: 21, jugadores: [{ id: 'r300', name: 'Rival Vivo' }] },
  };
  const fb = {
    plantillas, calls: { colGet: 0, docGets: [], where: [], whereGet: 0, onSnapshot: 0, unsub: 0 },
    writes: [], listeners: [], suscripciones: [],
  };
  const fakeFirebase = {
    firestore: Object.assign(function(){
      return {
        collection(name){
          if (name === 'pes5_plantillas') return {
            get(){ fb.calls.colGet++; return Promise.resolve({ docs: Object.keys(fb.plantillas).map(id => ({ id, data: () => fb.plantillas[id] })) }); },
            where(campo, op, valor){
              fb.calls.where.push([campo, op, valor]);
              const ids = Object.keys(fb.plantillas).filter(id => String(fb.plantillas[id][campo]) === String(valor));
              return { get(){ fb.calls.whereGet++; return Promise.resolve({ docs: ids.map(id => ({ id, data: () => fb.plantillas[id] })) }); } };
            },
            doc(id){ return { get(){
              fb.calls.docGets.push(String(id));
              const d = fb.plantillas[String(id)];
              return Promise.resolve({ exists: !!d, data: () => d });
            } }; },
          };
          if (name === 'vivo_estado') return {
            doc(){ return {
              set(datos){ fb.writes.push(datos); return Promise.resolve(); },
              get(){ return Promise.resolve({ exists: false, data: () => null, metadata: { fromCache: false } }); },
              onSnapshot(cb, err){ fb.calls.onSnapshot++; fb.suscripciones.push({ cb, err }); return () => { fb.calls.unsub++; }; },
            }; },
          };
          return {
            doc(){ return { get(){ return Promise.resolve({ exists: false, data: () => null, metadata: { fromCache: false } }); }, set(){ return Promise.resolve(); }, onSnapshot(){ return () => {}; } }; },
            where(){ return { get(){ return Promise.resolve({ docs: [] }); } }; },
            get(){ return Promise.resolve({ docs: [] }); },
          };
        },
      };
    }, { FieldValue: { serverTimestamp(){ return { sentinel: 'serverTimestamp' }; } } }),
  };
  const respuestasPuente = {};
  const fetchFalso = async (url) => {
    const ruta = String(url);
    const clave = Object.keys(respuestasPuente).find(k => ruta.indexOf(k) >= 0);
    const cuerpo = clave ? respuestasPuente[clave] : null;
    if (cuerpo === null) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => JSON.stringify(cuerpo) };
  };
  const docStub = () => ({
    innerHTML: '', textContent: '', style: {}, dataset: {}, value: '',
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    addEventListener(){}, removeEventListener(){}, querySelector(){ return null; }, querySelectorAll(){ return []; },
    appendChild(){}, setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    closest(){ return null; }, contains(){ return false; }, focus(){}, click(){}, remove(){}, matches(){ return false; },
  });
  const eventos = {};
  const c = {
    console, JSON, Promise, Error, Object, Array, Map, Set, Number, String, Math, Infinity, RegExp,
    Date, PES5_PLANTILLA, firebase: fakeFirebase, fetch: fetchFalso,
    document: {
      getElementById(){ return null; }, querySelector(){ return null; }, querySelectorAll(){ return []; },
      createElement(){ return docStub(); }, createTextNode(){ return docStub(); },
      addEventListener(){}, removeEventListener(){}, documentElement: docStub(), body: docStub(), head: docStub(), activeElement: null,
    },
    localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
    setTimeout(){ return 0; }, clearTimeout(){},
    setInterval(){ return 0; }, clearInterval(){},
    requestAnimationFrame(){ return 0; }, cancelAnimationFrame(){},
    addEventListener(nombre, fn){ eventos[nombre] = fn; }, removeEventListener(){},
    matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){} }),
    innerWidth: 1200, innerHeight: 800,
    location: { href: 'http://x/mejoras', search: '', pathname: '/mejoras', hash: '' },
    navigator: { userAgent: 'node', language: 'es' },
    AUTH: { user: { uid: 'u1' }, role: 'president', teamId: 1 },
    dbGet: async () => null,
    dbGetAll: async (store) => store === 'teams'
      ? [{ id: 1, name: 'Mi equipo', pes5ClubIdx: 132 }, { id: 2, name: 'Equipo 2', pes5ClubIdx: 21 }, { id: 3, name: 'Equipo 3', pes5ClubIdx: 21 }]
      : [],
    dbSubscribe: () => () => {},
    getForSeason: async (store) => store === 'teams' ? [] : [],
    escHtml: v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[ch]),
    escAttr: v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[ch]),
  };
  c.window = c;
  c.globalThis = c;
  vm.createContext(c);
  vm.runInContext(leer('tsc-src', 'js', 'sanitize.js') + '\n', c, { filename: 'sanitize.js' });
  vm.runInContext(leer('tsc-src', 'js', 'pedidos-vivo.js') + '\n', c, { filename: 'pedidos-vivo.js' });
  vm.runInContext(leer('tsc-src', 'js', 'vivo-estado.js') + '\n', c, { filename: 'vivo-estado.js' });
  let fuente = leer('tsc-src', 'js', 'formacion-vivo.js');
  const ANCLA = 'return {\n  abrir: abrir,';
  assert.equal(fuente.split(ANCLA).length - 1, 1, 'punto de exportación de formacion-vivo');
  fuente = fuente.replace(ANCLA, 'return {\n  __t: { cargarNombres, cargarPlantillaRivalVivo, cargarRegistrosPropios, publicarVivo, arrancarRemoto, D, REMOTO, reiniciar },\n  abrir: abrir,');
  vm.runInContext(fuente, c, { filename: 'formacion-vivo.js' });
  const FV = vm.runInContext('FORMACION_VIVO', c);
  const T = FV.__t;
  assert.ok(T && T.D, 'exportación de prueba de Formación');

  function limpiar(){
    c.PES5_PLANTILLAS_CACHE = { docs:{}, all:false, clubQueries:{} };
    fb.calls = { colGet: 0, docGets: [], where: [], whereGet: 0, onSnapshot: 0, unsub: 0 };
    fb.writes.length = 0;
    fb.suscripciones.length = 0;
    T.reiniciar();
    T.D.abierto = true;
  }

  // 4a. Presidente con próximo partido: solo documento propio + del rival.
  limpiar();
  c.AUTH = { user: { uid: 'u1' }, role: 'president', teamId: 1 };
  T.D.siguientePartido = { rivalId: 38 };
  T.D.equipos = {};
  await T.cargarNombres();
  assert.equal(fb.calls.colGet, 0, 'presidente NO pide la colección pes5_plantillas entera');
  assert.deepEqual(fb.calls.docGets.slice().sort(), ['1', '38'], 'presidente pide solo su documento y el del rival del próximo partido');
  const pubIds = T.D.plantillasPublicadas.map(x => x.teamId).sort();
  assert.deepEqual(pubIds, ['1', '38'], 'carga solo las dos plantillas necesarias');
  // Reabrir: todo sale de memoria, sin nuevas lecturas.
  fb.calls.docGets = []; fb.calls.colGet = 0;
  await T.cargarNombres();
  assert.deepEqual(fb.calls.docGets, [], 'al reabrir Formación no vuelve a leer documentos de plantillas');
  assert.equal(fb.calls.colGet, 0, 'al reabrir no lee la colección entera');

  // 4b. En vivo: rival por club PES5 del puente con where('pes5ClubIdx','==',idx).
  limpiar();
  c.AUTH = { user: { uid: 'u1' }, role: 'president', teamId: 1 };
  T.D.rival = { pes5ClubIdx: 21 };
  T.D.plantillasPublicadas = [];
  await T.cargarPlantillaRivalVivo();
  assert.deepEqual(fb.calls.where, [['pes5ClubIdx', '==', 21]], 'en vivo consulta where(pes5ClubIdx == idx)');
  assert.equal(fb.calls.whereGet, 1, 'una sola consulta por club');
  await T.cargarPlantillaRivalVivo();
  assert.equal(fb.calls.whereGet, 1, 'no repite la consulta del club en la misma sesión');

  // 4c. Admin: colección completa una vez por sesión (y reutiliza la de la Tool).
  limpiar();
  c.AUTH = { user: { uid: 'a1' }, role: 'admin', teamId: null };
  T.D.siguientePartido = null; T.D.equipos = {};
  await T.cargarNombres();
  assert.equal(fb.calls.colGet, 1, 'admin lee la colección completa una vez');
  assert.equal(T.D.plantillasPublicadas.length, 3, 'admin tiene todas las plantillas');
  await T.cargarNombres();
  assert.equal(fb.calls.colGet, 1, 'admin NO vuelve a leer la colección al reabrir Formación');
  // Reutilizar la caché de la Tool (all:true, docs ya cargados).
  limpiar();
  c.PES5_PLANTILLAS_CACHE = { docs: { '1': plantillas['1'], '38': plantillas['38'] }, all: true, clubQueries: {} };
  c.AUTH = { user: { uid: 'a1' }, role: 'admin', teamId: null };
  await T.cargarNombres();
  assert.equal(fb.calls.colGet, 0, 'admin reutiliza la caché de la Tool si ya está cargada');
  assert.equal(T.D.plantillasPublicadas.length, 2, 'usa las plantillas de la memoria compartida');

  // 4d. cargarRegistrosPropios también usa la caché.
  limpiar();
  c.AUTH = { user: { uid: 'u1' }, role: 'president', teamId: 1 };
  await T.cargarRegistrosPropios();
  await T.cargarRegistrosPropios();
  assert.deepEqual(fb.calls.docGets, ['1'], 'cargarRegistrosPropios lee el doc propio una sola vez');

  // 7. Presidente: sin onSnapshot abierto con Formación cerrada.
  limpiar();
  T.D.abierto = false;
  c.AUTH = { user: { uid: 'u1' }, role: 'president', teamId: 1 };
  await FV.escucharEstado();
  await FV.consultar(true);
  assert.equal(fb.calls.onSnapshot, 0, 'con Formación cerrada no hay onSnapshot abierto');
  T.D.abierto = true;
  T.arrancarRemoto();
  assert.equal(fb.calls.onSnapshot, 1, 'con Formación abierta sí abre un onSnapshot');
  FV.cerrar();
  assert.equal(fb.calls.unsub, 1, 'al cerrar Formación se corta el onSnapshot');

  // 6. prepararEstado resuelve de inmediato con sin-partido o desconectado.
  for (const fase of ['sin-partido', 'desconectado']){
    const R = T.REMOTO;
    R.recibido = true; R.existe = true; R.fase = fase; R.latidoEn = Date.now();
    R.estado = { ok: true, juego: false };
    const rapido = await Promise.race([
      FV.prepararEstado().then(() => true),
      new Promise(resolve => setTimeout(() => resolve(false), 100)),
    ]);
    assert.equal(rapido, true, 'prepararEstado resuelve de inmediato con ' + fase);
  }

  // 8. Al cerrar Formación el admin publica fase:'desconectado' una vez.
  limpiar();
  c.AUTH = { user: { uid: 'a1' }, role: 'admin', teamId: null };
  T.D.abierto = true; T.D.host = null; T.D.fuente = 'vivo'; T.D.conexion = 'ok';
  T.D.estadoCrudo = { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true, partidoEmpezado: false } };
  T.D.lecturaCruda = { ok: true, juego: true, equipos: [] };
  T.D.lecturaPublicar = T.D.lecturaCruda;
  T.publicarVivo();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.ok(fb.writes.length >= 1, 'el admin publica el estado');
  const antes = fb.writes.length;
  FV.cerrar();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(fb.writes.length, antes + 1, 'al cerrar publica una escritura de desconectado');
  assert.equal(fb.writes[fb.writes.length - 1].fase, 'desconectado', 'la última escritura lleva fase desconectado');

  // 5. Publicador: sin latido sin partido, cambio al instante, 15 s con partido.
  const esc = [];
  const p = c.VIVO_ESTADO.crearPublicador({
    ahora: () => p.t,
    uid: () => 'admin1',
    firmaBase: () => null,
    escribir: datos => { esc.push(datos); return Promise.resolve(); },
  });
  p.t = 0;
  const EST = { partidoCargado: true, alineacionAbierta: true, partidoEmpezado: false };
  const LEC = { ok: true, juego: true, equipos: [] };
  assert.equal(p.ver(EST, LEC), 'cambio', 'primer estado con partido se publica');
  await p.esperar();
  p.t = 1000;
  assert.equal(p.ver(EST, LEC), 'espera', 'no manda latido antes de 2 s');
  p.t = 15000;
  assert.equal(p.ver(EST, LEC), 'latido', 'a los 15 s manda latido con partido');
  await p.esperar();
  assert.equal(esc.length, 2, 'dos escrituras con partido');
  assert.equal(esc[1].fase, 'en-vivo');
  // Cambio de estado: al instante si pasaron los 2 s mínimos.
  p.t = 16000;
  assert.equal(p.ver(EST, { ok: true, juego: true, equipos: [{ lado: 'local' }] }), 'espera', 'respeta el mínimo de 2 s');
  p.t = 17000;
  assert.equal(p.ver(EST, { ok: true, juego: true, equipos: [{ lado: 'local' }] }), 'cambio', 'el cambio se publica al instante con el mínimo de 2 s');
  await p.esperar();
  // Sin partido: se publica una vez el cambio y después no hay latidos.
  p.t = 20000;
  assert.equal(p.ver({ ok: true, juego: false }, null, 'sin-partido'), 'cambio', 'sin partido publica una vez el estado');
  await p.esperar();
  const escritosSinPartido = esc.length;
  assert.equal(esc[esc.length - 1].fase, 'sin-partido');
  p.t = 80000;
  assert.equal(p.ver({ ok: true, juego: false }, null, 'sin-partido'), 'espera', 'sin partido NO manda latido a los 60 s');
  assert.equal(esc.length, escritosSinPartido, 'no hubo más escrituras sin partido');
  p.t = 82000;
  assert.equal(p.ver({ ok: true, juego: false, motivo: 'menu' }, null, 'sin-partido'), 'cambio', 'el cambio de estado sin partido se publica');
  await p.esperar();
  const conCambio = esc.length;
  p.t = 140000;
  assert.equal(p.ver({ ok: true, juego: false, motivo: 'menu' }, null, 'sin-partido'), 'espera', 'tampoco hay latido tras el cambio');
  assert.equal(esc.length, conCambio);
  const okDesc = await p.desconectar();
  assert.equal(okDesc, true, 'desconectar publica una vez');
  assert.equal(esc[esc.length - 1].fase, 'desconectado');
  const totalDesc = esc.length;
  assert.equal(await p.desconectar(), false, 'desconectar no se duplica');
  assert.equal(esc.length, totalDesc);
}

(async function(){
  await probarDbQuery();
  probarSinDbGetAllCoins();
  await probarToolMemoria('pes5-tool.js');
  await probarToolMemoria('pes5-tool-main.js');
  await probarFormacion();
  console.log('LECT2 · lecturas OK (dbQuery, coins, Tool en memoria, plantillas, publicador, prepararEstado, cierre)');
})().catch(e => { console.error(e); process.exit(1); });
