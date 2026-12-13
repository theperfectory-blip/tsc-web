/* FV39 (merge de dev) — confirmFormation de la formación por defecto.
   Ejecuta el confirmFormation real de mejoras-page.js con un Firestore falso:
   1. no lanza (las variables reasignadas son let);
   2. cancela en el mismo batch las formaciones pendientes viejas del equipo
      (no las de mejora ni las locales);
   3. el documento nuevo lleva las líneas de formación y las de táctica (2.8);
   4. APP.pendientes queda sin las viejas y con el _id real del documento nuevo.

   node tools/test-fv39-merge-formacion.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'tsc-src', 'js');
const leer = (n) => fs.readFileSync(path.join(JS, n), 'utf8');

function elemento(){
  const e = {
    style: {}, dataset: {}, children: [], childNodes: [], value: '', textContent: '', innerHTML: '', hidden: false,
    classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
    addEventListener(){}, removeEventListener(){}, appendChild(c){ return c; }, setAttribute(){}, getAttribute(){ return null; },
    querySelector(){ return elemento(); }, querySelectorAll(){ return []; }, closest(){ return null; },
    focus(){}, blur(){}, click(){}, remove(){}, insertAdjacentHTML(){},
    getBoundingClientRect(){ return { left: 0, top: 0, width: 0, height: 0 }; },
  };
  return e;
}

/* Firestore falso: colección con documentos, batch que registra update/set. */
function crearFirestore(pendientesIniciales){
  const docs = new Map(pendientesIniciales.map((d) => [d._id, Object.assign({}, d)]));
  const batches = [];
  let siguiente = 0;
  const coleccion = (nombre) => ({
    doc(id){
      const _id = id || ('nuevo' + (++siguiente));
      return { id: _id, _coleccion: nombre };
    },
    where(){ return this; },
    async get(){
      const lista = [...docs.entries()].map(([id, d]) => ({ id, data: () => Object.assign({}, d) }));
      return { docs: lista.map((x) => ({ id: x.id, data: x.data })) };
    },
  });
  const db = {
    collection: coleccion,
    batch(){
      const b = { ops: [], update(ref, datos){ this.ops.push(['update', ref.id, datos]); },
        set(ref, datos){ this.ops.push(['set', ref.id, datos]); docs.set(ref.id, Object.assign({}, datos)); },
        async commit(){ batches.push(this.ops); } };
      return b;
    },
  };
  return { db, batches, docs };
}

function cargar(fs_){
  const ctx = { console, Math, Number, String, Object, Array, JSON, Map, Set, Date, Promise, Symbol, Intl, URL, URLSearchParams,
    setTimeout, clearTimeout, setInterval, clearInterval };
  ctx.window = ctx;
  ctx.addEventListener = () => {}; ctx.removeEventListener = () => {};
  ctx.document = Object.assign(elemento(), { body: elemento(), documentElement: elemento(), head: elemento(), readyState: 'complete',
    getElementById(){ return null; }, createElement(){ return elemento(); } });
  ctx.navigator = { userAgent: 'node' };
  ctx.location = { href: 'http://localhost/mejoras', search: '', pathname: '/mejoras' };
  ctx.localStorage = { getItem(){ return null; }, setItem(){}, removeItem(){} };
  ctx.sessionStorage = ctx.localStorage;
  ctx.matchMedia = () => ({ matches: false, addEventListener(){}, addListener(){} });
  ctx.requestAnimationFrame = () => 0; ctx.cancelAnimationFrame = () => {};
  ctx.getComputedStyle = () => ({ getPropertyValue(){ return ''; } });
  ctx.fetch = async () => ({ ok: false, json: async () => ({}) });
  ctx.MutationObserver = class { observe(){} disconnect(){} };
  ctx.ResizeObserver = class { observe(){} disconnect(){} };
  const firestoreFn = () => fs_.db;
  firestoreFn.FieldValue = { serverTimestamp: () => 'TS' };
  ctx.firebase = { firestore: firestoreFn, apps: [], initializeApp(){}, auth: () => ({}) };
  vm.createContext(ctx);
  for (const archivo of ['sanitize.js', 'yunacoins-rules.js', 'pes5-plantilla.js', 'mejoras-cambio.js']){
    vm.runInContext(leer(archivo), ctx, { filename: archivo });
  }
  // mejoras-page.js es una IIFE: el test le agrega, solo en memoria, un gancho al final
  // para llegar a confirmFormation y a su estado. El archivo del proyecto no cambia.
  const fuente = leer('mejoras-page.js');
  // El gancho va antes del return final de la IIFE (el que expone MEJORAS_EDITOR).
  const cierre = fuente.lastIndexOf('\nreturn {');
  assert.ok(cierre > 0, 'mejoras-page.js termina con return { ... } dentro de la IIFE');
  const gancho = `
globalThis.__TEST = {
  toasts: [],
  app: () => APP,
  confirmFormation: (t) => confirmFormation(t),
  formacionDesdePublicada: (f) => formacionDesdePublicada(f),
  setEstado(o){
    if ('FORM_BASE' in o) FORM_BASE = o.FORM_BASE;
    if ('FORMACION_PUBLICADA' in o) FORMACION_PUBLICADA = o.FORMACION_PUBLICADA;
    if ('FORM_BANCA_BASE' in o) FORM_BANCA_BASE = o.FORM_BANCA_BASE;
    if ('FORM_BORRADOR' in o) FORM_BORRADOR = o.FORM_BORRADOR;
    if ('FORM_TACTICA' in o) FORM_TACTICA = o.FORM_TACTICA;
    if ('PLAYER_BY_ID' in o) PLAYER_BY_ID = o.PLAYER_BY_ID;
    if ('EQUIPO_TSC' in o) EQUIPO_TSC = o.EQUIPO_TSC;
    if ('FORM' in o) Object.assign(FORM, o.FORM);
    if ('APP' in o) Object.assign(APP, o.APP);
  },
};
showMiniToast = (texto) => { globalThis.__TEST.toasts.push(String(texto)); };
`;
  vm.runInContext(fuente.slice(0, cierre) + gancho + fuente.slice(cierre), ctx, { filename: 'mejoras-page.js (gancho de test)' });
  return ctx;
}

/* 4-4-2 de prueba (casillas del juego, válidas para validarFormacion). */
const POSICIONES_PRUEBA = ['PT', 'DI', 'CT', 'CT', 'DD', 'CCD', 'CC', 'CC', 'CIZ', 'CDR', 'DC'];

/* Plantel de prueba: 11 titulares y 3 de banca (ids 'r<n>' como los del juego). */
function plantel(){
  const jugadores = {};
  for (let n = 1; n <= 16; n++){
    const id = 'r' + (100 + n);
    jugadores[id] = { id, name: 'Jugador ' + n, dorsal: n, primaryPos: 'CB', positions: { CB: true }, stats: {}, sec: {}, abilities: {} };
  }
  return jugadores;
}

(async () => {
  const jugadores = plantel();
  const slots = [];
  for (let s = 0; s <= 10; s++){
    slots.push({ slot: s, jugador: 100 + s + 1, prof: s === 0 ? 1 : 2 + s * 2, lat: s === 0 ? null : 10 + s * 5, posNombre: POSICIONES_PRUEBA[s] });
  }
  const publicada = { nombre: 'publicada', slots };

  const pendientes = [
    { _id: 'vieja1', uid: 'u1', tipo: 'formacion', estado: 'pendiente', creadoEn: '2026-12-01T10:00:00.000Z' },
    { _id: 'mejora1', uid: 'u1', tipo: 'mejora', estado: 'pendiente', creadoEn: '2026-12-01T10:00:00.000Z' },
  ];
  const fsf = crearFirestore(pendientes);
  const ctx = cargar(fsf);

  // Estado de la pantalla: la publicada, y un borrador que cambia la posición de un titular.
  const T = ctx.__TEST;
  ctx.AUTH = { user: { uid: 'u1' }, teamId: '7', role: 'president' };
  const base = T.formacionDesdePublicada(publicada);
  assert.ok(Array.isArray(base) && base.length === 11, 'la publicada se lee como 11 titulares');
  const borrador = base.map((s) => Object.assign({}, s));
  borrador[3] = Object.assign({}, borrador[3], { x: borrador[3].x + 2, y: borrador[3].y + 1 });
  T.setEstado({
    PLAYER_BY_ID: Object.assign({}, jugadores),
    EQUIPO_TSC: { name: 'Equipo prueba', pes5Club: 'club', pes5ClubIdx: 3 },
    FORMACION_PUBLICADA: publicada,
    APP: { pendientes: pendientes.map((p) => Object.assign({}, p)) },
    FORM: { draft: borrador, sel: 0, motivo: null, bancaOrden: [], bancaPares: [] },
    FORM_BASE: base, FORM_BANCA_BASE: [], FORM_BORRADOR: null, FORM_TACTICA: null,
  });
  T.toasts.length = 0;

  // Táctica explícita (la que la 2.8 arma): cambia el nivel del bloque principal.
  const tactica = { bloques: { principal: { nivel: 4 } } };

  let res;
  try {
    res = await T.confirmFormation(tactica);
  } catch (e){
    assert.fail('confirmFormation no debe lanzar: ' + (e && e.message));
  }
  assert.equal(res && res.ok, true, 'el envío responde ok (' + JSON.stringify(res && res.error) + ')');

  // 2. El batch cancela solo la formación vieja.
  assert.equal(fsf.batches.length, 1, 'un solo batch');
  const ops = fsf.batches[0];
  const cancelados = ops.filter((o) => o[0] === 'update');
  assert.deepEqual(cancelados.map((o) => o[1]), ['vieja1'], 'se cancela solo la formación pendiente vieja');
  assert.equal(cancelados[0][2].estado, 'cancelado', 'la vieja queda cancelada');
  const nuevo = ops.find((o) => o[0] === 'set');
  assert.ok(nuevo, 'el batch crea el pedido nuevo');

  // 3. El documento lleva las líneas de formación y las de táctica.
  const doc = nuevo[2];
  assert.equal(doc.tipo, 'formacion');
  assert.ok(doc.lines.some((l) => l.label === 'Cambio de alineación' || l.label === 'Formación'),
    'lleva las líneas de formación');
  assert.ok(doc.lines.some((l) => /nivel|Principal/i.test(String(l.label) + ' ' + String(l.to))),
    'lleva las líneas de táctica (2.8)');
  assert.ok(doc.tactica, 'el documento lleva la táctica');
  assert.equal(new Set(doc.lines.map((l) => JSON.stringify(l))).size, doc.lines.length, 'sin líneas repetidas');

  // 4. APP.pendientes: sin la vieja, con el _id real del documento nuevo; la de mejora sigue.
  const ids = T.app().pendientes.map((p) => p._id);
  assert.ok(!ids.includes('vieja1'), 'APP.pendientes no tiene la formación vieja');
  assert.ok(ids.includes('mejora1'), 'APP.pendientes conserva el pedido de mejora');
  assert.ok(ids.includes(nuevo[1]), 'APP.pendientes tiene el _id real del pedido nuevo');
  assert.ok(!ids.some((id) => String(id).indexOf('local-') === 0), 'sin _id local');
  assert.ok(T.toasts.some((t) => /Reemplaza al anterior/.test(t)), 'avisa que reemplaza al anterior');

  // Sin pendientes viejas: el toast normal y el pedido nuevo igual.
  const fsf2 = crearFirestore([]);
  const ctx2 = cargar(fsf2);
  const T2 = ctx2.__TEST;
  T2.setEstado({
    PLAYER_BY_ID: Object.assign({}, jugadores),
    EQUIPO_TSC: { name: 'Equipo prueba', pes5Club: 'club', pes5ClubIdx: 3 },
    FORMACION_PUBLICADA: publicada,
    APP: { pendientes: [] },
    FORM: { draft: borrador, sel: 0, motivo: null, bancaOrden: [], bancaPares: [] },
    FORM_BASE: base, FORM_BANCA_BASE: [], FORM_BORRADOR: null, FORM_TACTICA: null,
  });
  ctx2.AUTH = ctx.AUTH;
  const res2 = await T2.confirmFormation(tactica);
  assert.equal(res2.ok, true, 'segundo envío ok');
  assert.ok(T2.toasts.some((t) => /Formación enviada/.test(t)), 'sin viejas: toast normal');

  console.log('FV39 · test-fv39-merge-formacion: todo OK');
})().catch((e) => { console.error(e); process.exit(1); });
