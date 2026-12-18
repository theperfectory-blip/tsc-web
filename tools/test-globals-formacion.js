/* FV24B — chequeo de globals no declarados en los dos archivos de la
   formación. FV24 borró `let ESTRATEGIA_TIMER = 0;` de mejoras-page.js y dejó
   su uso en iniciarPagina(), así que Mejoras rompía al cargar con
   «ReferenceError: ESTRATEGIA_TIMER is not defined».

   El test ejecuta el código real en un contexto vm (con stubs mínimos del
   navegador y las dependencias de la página) envuelto en un `with` sobre un
   Proxy: toda variable libre que no esté declarada en el script ni sea una
   global del entorno cae en el Proxy y queda anotada. Al final la lista tiene
   que quedar vacía. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const leer = (nombre) => fs.readFileSync(path.join(JS, nombre), 'utf8');

const faltantes = [];
const el = () => ({
  innerHTML: '', textContent: '', style: {}, dataset: {},
  classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  addEventListener(){}, removeEventListener(){}, querySelector(){ return null; }, querySelectorAll(){ return []; },
  appendChild(){}, setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
  closest(){ return null; }, contains(){ return false; }, focus(){}, click(){}, remove(){}, matches(){ return false; },
});
const doc = {
  getElementById(){ return el(); }, querySelector(){ return null; }, querySelectorAll(){ return []; },
  createElement(){ return el(); }, createTextNode(){ return el(); }, addEventListener(){}, removeEventListener(){},
  documentElement: el(), body: el(), head: el(), activeElement: null,
};
const base = {};
for (const k of Object.getOwnPropertyNames(globalThis)) {
  try { base[k] = globalThis[k]; } catch (e) { /* solo lectura */ }
}
Object.assign(base, {
  document: doc, console,
  addEventListener(){}, removeEventListener(){}, dispatchEvent(){ return true; },
  localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
  setTimeout(){ return 0; }, clearTimeout(){}, setInterval(){ return 1; }, clearInterval(){},
  requestAnimationFrame(){ return 0; }, cancelAnimationFrame(){},
  MutationObserver: class { observe(){} disconnect(){} },
  IntersectionObserver: class { observe(){} disconnect(){} unobserve(){} },
  ResizeObserver: class { observe(){} disconnect(){} unobserve(){} },
  fetch: async () => ({ ok: false, json: async () => ({}) }),
  PES5_PLANTILLA,
  matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){} }),
  innerWidth: 1200, innerHeight: 800,
  location: { href: 'http://x/mejoras.html', search: '', pathname: '/mejoras.html', hash: '' },
  history: { state: null, replaceState(){} },
  navigator: { userAgent: 'node', language: 'es' },
  AUTH: { user: null, role: null, teamId: null },
  PLAYERS: [], EQUIPO_TSC: null,
  dbGet: async () => null, dbGetAll: async () => [], dbPut: async () => {}, dbAdd: async () => 0,
  dbAddMany: async () => [], dbDelete: async () => {}, dbDeleteMany: async () => {}, dbSubscribe: () => {},
  initDB: async () => {}, firebase: undefined,
  alert(){}, confirm(){ return false; }, prompt(){ return null; },
});
base.window = base;
base.globalThis = base;
const contexto = vm.createContext(base);

/* Dependencias de mejoras.html que definen globales con `const` léxico:
   se cargan antes y se copian al sandbox para que el `with` no las tape. */
for (const nombre of ['yunacoins-rules.js', 'sanitize.js', 'save-publicado.js']) {
  try { vm.runInContext(leer(nombre), contexto, { filename: nombre }); }
  catch (e) { /* el chequeo solo vigila los dos archivos de la formación */ }
}
for (const nombre of ['YUNACOINS_RULES', 'SAVE_PUBLICADO']) {
  try { base[nombre] = vm.runInContext(nombre, contexto); } catch (e) {}
}

const alcance = new Proxy({}, {
  has(t, k){
    if (typeof k !== 'string' || k in base || k in t) return false;
    if (/^[A-Za-z_$][\w$]*$/.test(k)) faltantes.push(k);
    return true;
  },
  get(t, k){ return t[k]; },
  set(t, k, v){ t[k] = v; return true; },
});
contexto.scope = alcance;

function correr(nombre) {
  const fuente = leer(nombre);
  try {
    vm.runInContext('with(scope){' + fuente + '\n}', contexto, { filename: nombre });
  } catch (e) {
    // Si un global faltante revienta más adelante (TypeError), ya quedó
    // anotado; el assert de abajo da el nombre exacto.
  }
  const vistos = Array.from(new Set(faltantes)).sort();
  faltantes.length = 0;
  return vistos;
}

/* Auto-prueba del detector: un nombre libre en el `with` tiene que aparecer. */
vm.runInContext('with(scope){(function(){ if (!FV24B_NO_DECLARADA) { FV24B_NO_DECLARADA = 1; } })()}', contexto);
assert.deepEqual(Array.from(new Set(faltantes)), ['FV24B_NO_DECLARADA'], 'el detector marca un global no declarado');
faltantes.length = 0;

/* El bug que rompió FV24: la variable está declarada y su uso no cae al global. */
const fuenteMejoras = leer('mejoras-page.js');
assert.match(fuenteMejoras, /let ESTRATEGIA_TIMER = 0;/, 'FV24B: ESTRATEGIA_TIMER vuelve a estar declarada');
// FV31: el sondeo pasa por sondearEstrategia (página visible y sin solapar consultas).
assert.match(fuenteMejoras, /ESTRATEGIA_TIMER = setInterval\(sondearEstrategia, 5000\)/,
  'FV24B: el sondeo de Estrategia conserva su timer');

const sinDeclararMejoras = correr('mejoras-page.js');
assert.deepEqual(sinDeclararMejoras, [], 'mejoras-page.js no usa globals sin declarar: ' + sinDeclararMejoras.join(', '));
const sinDeclararVivo = correr('formacion-vivo.js');
assert.deepEqual(sinDeclararVivo, [], 'formacion-vivo.js no usa globals sin declarar: ' + sinDeclararVivo.join(', '));

console.log('OK FV24B · sin globals no declarados en mejoras-page.js ni formacion-vivo.js');
