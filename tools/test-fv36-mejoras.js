/* FV36 — lote 2 de mejoras de Formación en vivo (UI):
   1. «Intercambiar» como 5.º chip de la fila de modos (deshabilitado sin jugador).
   2. Arrastrar no abre la ficha: el clic que llega tras arrastrar se suprime.
   3. Sin sigla de vista previa de marcaje (la cancha muestra solo el valor real).
   4. «Marca a» como lista propia, con vista previa por rival.
   5. Vista previa de variantes con los 11 titulares; el punto real queda tapado.

   Usa bloques reales de formacion-vivo.js con stubs mínimos (como test-fv24d).

   node tools/test-fv36-mejoras.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

/* Función de nivel superior: desde `function nombre(` hasta el `}` de columna 0. */
function bloque(inicio){
  const a = js.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = js.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return js.slice(a, b + 3);
}
/* Línea de nivel superior (const, o función de una sola línea). */
function linea(inicio){
  const l = js.split('\n').find(function(x){ return x.indexOf(inicio) === 0; });
  assert.ok(l, 'existe la línea ' + inicio);
  return l;
}

const codigo = [
  'let _clicPendiente = 0;',
  'const MS_CLIC_TRAS_ARRASTRE = 500;',
  bloque('function clicTrasArrastreSuprimido('),
  bloque('function marcajeAlHombre('),
  bloque('function rivalElegibleParaMarca('),
  bloque('function flechasTrasClic('),
  bloque('function rivalTexto('),
  bloque('function rivalesHTML('),
  bloque('function fvRivalLista('),
  bloque('function fvRivalElegir('),
  bloque('function filaLateral('),
  bloque('function destinosVariante('),
  bloque('function resultadoVariante('),
  bloque('function fichasVariante('),
  bloque('function casillasTapadasPorPrevia('),
  bloque('function capaOcultaPorPrevia('),
  bloque('function previewCapaHTML('),
  bloque('function puntosCanchaHTML('),
  bloque('function capasHTML('),
  linea('const CAPAS = '),
  linea('function enModoIntercambio('),
  bloque('function entrarIntercambio('),
  bloque('function salirIntercambio('),
  bloque('function fvIntercambiar('),
].join('\n');

const llamadas = { pintar: 0, fvRival: [], abrirIndividual: [] };
const D = {
  mio: null, rival: null, capa: 'estado', sel: null, menu: null, indSlot: null, ver: null, banca: null,
  cmp: null, prev: null, auto: null, modoIntercambio: null, rivalAbierta: false,
};
const ctx = {
  D,
  esProgramado: () => false,
  esc: (v) => String(v), escA: (v) => String(v),
  util: () => ({ pctX: (x) => x, pctY: (y) => y }),
  nombreDe: (m, idx) => (m.nombres && m.nombres[idx]) || ('J' + idx),
  jugadorDe: (m, idx) => ({ dorsal: idx + 1 }),
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  condMini: () => '<c/>',
  SIGLA_MARCAJE: ['N', 'M', 'A', 'D'],
  SIGLA_LINEA: { PT: 'gk', DFC: 'def', MC: 'mid', CC: 'mid' },
  num: (v) => (v === '' || v == null ? null : Number(v)),
  puedeEditar: () => true,
  pintar: () => { llamadas.pintar++; },
  fvRival: (v) => { llamadas.fvRival.push(v); },
  enfocarPrimerDestino: () => {},
  abrirIndividual: (c) => { llamadas.abrirIndividual.push(c); },
  msg: () => {},
  enModoIntercambio: undefined,   // lo define la línea de código
};
vm.createContext(ctx);
vm.runInContext(codigo + '\n' + [
  'this.T = {',
  '  clic: clicTrasArrastreSuprimido,',
  '  marcar: function(a){ _clicPendiente = a + MS_CLIC_TRAS_ARRASTRE; },',
  '  rivalesHTML: rivalesHTML, fvRivalLista: fvRivalLista, fvRivalElegir: fvRivalElegir,',
  '  fichasVariante: fichasVariante, casillasTapadasPorPrevia: casillasTapadasPorPrevia,',
  '  capaOcultaPorPrevia: capaOcultaPorPrevia, previewCapaHTML: previewCapaHTML,',
  '  puntosCanchaHTML: puntosCanchaHTML, capasHTML: capasHTML,',
  '  fvIntercambiar: fvIntercambiar',
  '};',
].join('\n'), ctx);
const T = ctx.T;

function reiniciarD(){
  D.sel = null; D.menu = null; D.indSlot = null; D.ver = null; D.banca = null; D.cmp = null;
  D.prev = null; D.capa = 'estado'; D.modoIntercambio = null; D.rivalAbierta = false;
  llamadas.pintar = 0; llamadas.fvRival = []; llamadas.abrirIndividual = [];
}
function mesa(n){
  const slots = [];
  for (let i = 0; i < n; i++) slots.push({ x: 10 + i * 4, y: 20 + i * 3, pos: 'P' + i, prof: 5, lat: 6, act: 0, mark: 0, rival: null, flechas: [] });
  const orden = []; for (let i = 0; i < n; i++) orden.push(i);
  return { slots: slots, orden: orden, nombres: {} };
}
const botones = (html) => html.match(/<button[^>]*class="fv-capa-swap"[^>]*>/);

/* ---------- 2. arrastrar no abre la ficha ---------- */
{
  T.marcar(1000);
  assert.equal(T.clic(1200), true, 'FV36 · el clic dentro de la ventana tras arrastrar se suprime');
  assert.equal(T.clic(1200), false, 'FV36 · la marca se consume: el siguiente clic ya es normal');

  T.marcar(1000);
  assert.equal(T.clic(1600), false, 'FV36 · un clic fuera de la ventana (500 ms) no se suprime');

  assert.equal(T.clic(5000), false, 'FV36 · sin arrastre previo no se suprime nada');
}

/* ---------- 4. «Marca a» como lista propia (R6: visible bajo MARCAJE) ---------- */
{
  reiniciarD();
  const rival = { orden: [5, 6, 7], slots: [{ pos: 'PT' }, { pos: 'DFC' }, { pos: 'MC' }], nombres: { 5: 'Ana', 6: 'Beto', 7: 'Cai' } };
  D.rival = rival; D.indSlot = 3;
  const s = { rival: 1 };

  const lista = T.rivalesHTML(s);
  assert.doesNotMatch(lista, /<select/, 'R6 · ya no hay <select> nativo');
  assert.doesNotMatch(lista, /fv-rival-btn|fv-sel/, 'R6 · ya no hay botón desplegable de «Marca a»');
  assert.match(lista, /class="fv-marca-a" role="listbox" aria-label="Marca a"/, 'R6 · lista visible de «Marca a»');
  assert.equal((lista.match(/class="fv-marca-row/g) || []).length, 4, 'R6 · «Ninguno» más los tres rivales, siempre en el DOM');
  assert.match(lista, /<span class="fv-marca-nombre">Ninguno<\/span>/, 'R6 · «Ninguno» primero');
  assert.ok(lista.indexOf('Ninguno') < lista.indexOf('Ana'), 'R6 · «Ninguno» va antes que los rivales');
  assert.match(lista, /class="fv-marca-row on" role="option" aria-selected="true"[^>]*data-v="1">\s*<span class="fv-marca-nombre">Beto<\/span><span class="fv-sigla-linea ep-line-def">DFC<\/span>/,
    'R6 · el elegido (Beto · DFC) queda en dorado con su sigla de línea');
  assert.match(lista, /<span class="fv-marca-nombre">Ana<\/span><span class="fv-sigla-linea ep-line-gk">PT<\/span>/, 'R6 · nombre + sigla con color de línea');
  assert.match(lista, /data-fvprev="rival\|3\|2"[^>]*data-v="2"|data-v="2"[^>]*data-fvprev="rival\|3\|2"/, 'FV36 · cada rival lleva su vista previa (casilla|rival)');
  assert.match(lista, /data-v=""/, 'R6 · la opción «Ninguno» manda valor vacío');
  assert.match(lista, /data-onclick="fvRivalElegir\(this\)"/, 'R6 · cada fila elige con fvRivalElegir');
  assert.doesNotMatch(lista, /fvRivalLista\(\)/, 'R6 · la lista ya no se pliega con fvRivalLista');

  reiniciarD();
  D.rival = rival; D.indSlot = 3; D.rivalAbierta = true;
  const abierta = T.rivalesHTML({ rival: null });
  assert.match(abierta, />Ninguno</, 'R6 · sin marca «Ninguno» queda elegido');
  assert.match(abierta, /class="fv-marca-row on" role="option" aria-selected="true"[^>]*data-v=""/, 'R6 · «Ninguno» en dorado cuando no hay marca');
  assert.equal((abierta.match(/class="fv-marca-row/g) || []).length, 4, 'R6 · «Ninguno» más los tres rivales también sin marca');

  // Tocar el botón abre y cierra; elegir cierra la lista y llama a fvRival.
  reiniciarD();
  D.mio = mesa(11); D.rival = rival; D.indSlot = 3; D.prev = { tipo: 'rival', casilla: 3, rival: 0 };
  T.fvRivalLista();
  assert.equal(D.rivalAbierta, true, 'FV36 · tocar el botón abre la lista');
  assert.equal(D.prev, null, 'FV36 · abrir la lista quita la vista previa');
  assert.equal(llamadas.pintar, 1, 'FV36 · abrir repinta');
  T.fvRivalLista();
  assert.equal(D.rivalAbierta, false, 'FV36 · tocar otra vez cierra la lista');

  T.fvRivalLista();
  T.fvRivalElegir({ dataset: { v: '2' } });
  assert.equal(D.rivalAbierta, false, 'FV36 · elegir cierra la lista');
  assert.deepEqual(llamadas.fvRival, ['2'], 'FV36 · elegir llama a fvRival con el rival');

  T.fvRivalElegir({ dataset: { v: '' } });
  assert.deepEqual(llamadas.fvRival, ['2', ''], 'FV36 · «Ninguno» llama a fvRival con vacío');
}

/* ---------- 5. vista previa de variantes con los 11 ---------- */
{
  reiniciarD();
  const m = mesa(11);
  D.mio = m;
  // Variante con 11 puestos: prof en rango, sin lateral (fila fija).
  const variante = { puestos: m.slots.map((s, i) => ({ prof: 10 + i, lat: null, sigla: 'X' + i })) };
  const fichas = T.fichasVariante(m, variante);
  assert.equal(fichas.length, 11, 'FV36 · la variante lista los 11 titulares');
  assert.deepEqual(Array.from(fichas, (f) => f.casilla), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'FV36 · una ficha por casilla');
  assert.equal(fichas[3].dorsal, '4', 'FV36 · cada ficha lleva el dorsal de quien ocupa esa casilla');

  D.prev = { tipo: 'variante', puntos: fichas };
  assert.equal(T.casillasTapadasPorPrevia().length, 11, 'FV36 · la vista previa tapa los 11 puntos reales');

  const html = T.previewCapaHTML(m, false);
  assert.equal((html.match(/fv-prev-ficha/g) || []).length, 11, 'FV36 · dibuja once fichas amarillas');

  const dots = T.puntosCanchaHTML(m, { vertical: false });
  assert.equal((dots.match(/fv-tapado/g) || []).length, 11, 'FV36 · los 11 puntos azules quedan ocultos bajo la vista previa');

  D.prev = null;
  assert.equal(T.casillasTapadasPorPrevia().length, 0, 'FV36 · sin vista previa no se tapa nada');
  assert.equal((T.puntosCanchaHTML(m, { vertical: false }).match(/fv-tapado/g) || []).length, 0, 'FV36 · sin vista previa los puntos se ven');
}

/* ---------- 3. sin sigla de vista previa de marcaje ---------- */
{
  reiniciarD();
  const m = mesa(11);
  D.mio = m; D.capa = 'marcaje';
  D.prev = { tipo: 'mark', casilla: 3, valor: 2 };
  assert.equal(T.capaOcultaPorPrevia(3, 'marcaje'), false, 'FV36 · la vista previa de marcaje no oculta la sigla real');
  assert.equal(T.previewCapaHTML(m, false), '', 'FV36 · la vista previa de marcaje no dibuja ninguna sigla');
}

/* ---------- 1. «Intercambiar» como 5.º chip ---------- */
{
  reiniciarD();
  const m = mesa(11);
  D.mio = m;
  const sinSel = T.capasHTML();
  assert.equal((sinSel.match(/<button/g) || []).length, 5, 'FV36 · la fila de modos tiene cuatro capas y el chip Intercambiar');
  assert.match(botones(sinSel)[0], /disabled/, 'FV36 · sin jugador elegido, Intercambiar está deshabilitado');

  D.sel = 2;
  const conSel = T.capasHTML();
  assert.doesNotMatch(botones(conSel)[0], /disabled/, 'FV36 · con jugador elegido, Intercambiar está habilitado');
  assert.match(botones(conSel)[0], /aria-pressed="false"/, 'FV36 · fuera del modo, el chip no está activo');

  // Pulsar: entra al modo con el jugador marcado.
  T.fvIntercambiar();
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 2, 'FV36 · pulsar entra al modo intercambio');
  assert.equal(D.sel, 2, 'FV36 · el jugador elegido sigue marcado');
  assert.equal(D.capa, 'estado', 'FV36 · el modo intercambio deja la cancha en estado');
  assert.equal(llamadas.pintar, 1, 'FV36 · entrar repinta');
  assert.match(botones(T.capasHTML())[0], /aria-pressed="true"/, 'FV36 · el chip queda activo en el modo');

  // Pulsar otra vez cancela (vuelve al panel del jugador, como antes).
  T.fvIntercambiar();
  assert.equal(D.modoIntercambio, null, 'FV36 · pulsar otra vez cancela el modo');
  assert.deepEqual(llamadas.abrirIndividual, [2], 'FV36 · cancelar vuelve al jugador de origen');

  // Sin jugador elegido no hace nada.
  reiniciarD();
  D.mio = m;
  T.fvIntercambiar();
  assert.equal(D.modoIntercambio, null, 'FV36 · sin jugador elegido no entra al modo');
  assert.equal(llamadas.pintar, 0, 'FV36 · sin jugador elegido no repinta');
}

/* ---------- menú derecho: sin botón ni párrafo de Intercambiar ---------- */
{
  const fuente = js;
  assert.doesNotMatch(fuente, /fv-ind-acts/, 'FV36 · el menú derecho ya no tiene el bloque del botón');
  assert.doesNotMatch(fuente, /Solo cambia de sitio a dos titulares/, 'FV36 · sin el párrafo explicativo');
  assert.doesNotMatch(fuente, /INTERCAMBIAR/, 'FV36 · sin el texto INTERCAMBIAR');
  assert.doesNotMatch(fuente, /Toca otro jugador para cambiarlo con este/, 'FV36 · sin el texto de ayuda de la ficha');
}

console.log('FV36 · test-fv36-mejoras: todo OK');
