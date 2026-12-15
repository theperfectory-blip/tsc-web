/* FV35/FV35D — lesión, «vuelve de lesión» y fatiga acumulada.

   1. condicionDe: 5..7 se dibujan como «Vuelve de lesión» (índice 6, gris con
      borde fino), 10 y cualquier otro ≥ 8 como lesionado (5, cruz amarilla) y
      11 como lesión larga (7, cruz roja). 0..4 no cambian.
   1b. Texto y ficha: un 11 dice «Lesión larga · N semanas» con la clase c7; un
      10 dice «Lesionado · N semanas» con c5.
   2. alineacion-auto: la flecha 7 no es lesionado y puntúa como la gris (4);
      una flecha ≥ 8 (incluido 11) nunca entra; a igualdad de todo, el más fresco
      gana; sin dato de fatiga el término vale 0.
   3. El motivo del cambio menciona la frescura cuando la diferencia pesa.
   4. FV35B: la barra de la lista y de la ficha mide el CANSANCIO del juego
      (llena a los 40 puntos de byte gastado) y siempre lleva el número del
      byte; los textos dicen «Energía», no «Frescura»/«Fatiga acumulada».

   node tools/test-fv35-lesion-fatiga.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const js = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = js.indexOf(inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'no se encuentra ' + inicio);
  return js.slice(a, b);
}

/* ---------- 1. condicionDe y las tablas de texto/SVG ---------- */
const ctxCond = { num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; } };
vm.createContext(ctxCond);
vm.runInContext(
  extraer('const TEXTO_COND =', 'const FLECHAS =')
  + extraer('const COND_LESIONADO = 5;', 'function textoCondicion(')
  + '\nthis.condicion = condicionDe; this.lesionado = COND_LESIONADO; this.vuelta = COND_VUELTA;'
  + ' this.lesionLarga = COND_LESION_LARGA; this.esLesion = esLesion;'
  + ' this.textos = TEXTO_COND; this.svgs = SVG_COND;', ctxCond);

assert.equal(ctxCond.textos.length, 8, 'FV35D · hay ocho textos de condición');
assert.equal(ctxCond.textos[6], 'Vuelve de lesión', 'FV35 · el índice 6 se llama «Vuelve de lesión»');
assert.equal(ctxCond.textos[7], 'Lesión larga', 'FV35D · el índice 7 se llama «Lesión larga»');
assert.match(ctxCond.svgs[6], /M5 12h14/, 'FV35 · la flecha de vuelta es horizontal');
assert.match(ctxCond.svgs[6], /m12 5 7 7-7 7/, 'FV35 · la flecha de vuelta apunta a la derecha');
assert.equal(ctxCond.svgs[2], ctxCond.svgs[6], 'FV35 · el trazo es el mismo que la flecha verde');
assert.equal(ctxCond.lesionado, 5, 'FV35 · el lesionado sigue dibujándose con el índice 5');
assert.equal(ctxCond.vuelta, 6, 'FV35 · «vuelve de lesión» usa el índice 6');
assert.equal(ctxCond.lesionLarga, 7, 'FV35D · la lesión larga usa el índice 7');
assert.equal(ctxCond.svgs[7], ctxCond.svgs[5], 'FV35D · la lesión larga dibuja la misma cruz que el lesionado');
assert.deepEqual([0, 1, 2, 3, 4].map(ctxCond.condicion), [0, 1, 2, 3, 4],
  'FV35 · las flechas 0..4 no cambian');
assert.equal(ctxCond.condicion(5), 6, 'FV35 · la flecha 5 es «vuelve de lesión»');
assert.equal(ctxCond.condicion(6), 6, 'FV35 · la flecha 6 es «vuelve de lesión»');
assert.equal(ctxCond.condicion(7), 6, 'FV35 · la flecha 7 es «vuelve de lesión», no lesionado');
assert.equal(ctxCond.condicion(8), 5, 'FV35D · desde la flecha 8 es lesionado');
assert.equal(ctxCond.condicion(9), 5, 'FV35D · la flecha 9 es lesionado (cruz amarilla)');
assert.equal(ctxCond.condicion(10), 5, 'FV35 · la flecha 10 es lesionado');
assert.equal(ctxCond.condicion(11), 7, 'FV35D · la flecha 11 es lesión larga (cruz roja)');
assert.equal(ctxCond.condicion(12), 5, 'FV35D · la flecha 12 es lesionado (cruz amarilla)');
assert.equal(ctxCond.condicion(null), null, 'FV35 · sin dato no hay condición');
assert.equal(ctxCond.esLesion(5), true, 'FV35D · el lesionado es lesión');
assert.equal(ctxCond.esLesion(7), true, 'FV35D · la lesión larga es lesión');
assert.equal(ctxCond.esLesion(6), false, 'FV35D · la vuelta de lesión no es lesión');
assert.equal(ctxCond.esLesion(2), false, 'FV35D · la flecha verde no es lesión');

assert.match(css, /\.fv-root \.fv-cond\.c6,\.ep-root \.fv-cond\.c6\{background:#6B7280;box-shadow:inset 0 0 0 2px #F2D24A55;\}/,
  'FV35 · la flecha de vuelta es gris con borde fino en la lista');
assert.match(css, /\.fv-root \.fv-dotcond\.c6\{background:#6B7280;box-shadow:inset 0 0 0 2px #F2D24A55/,
  'FV35 · la flecha de vuelta es gris con borde fino en la cancha');
assert.match(css, /\.fv-root \.fv-cond\.c7,\.ep-root \.fv-cond\.c7\{background:#1B1F27;box-shadow:inset 0 0 0 2px #E2452B;\}/,
  'FV35D · la lesión larga lleva borde rojo en la lista');
assert.match(css, /\.fv-root \.fv-cond\.c7 svg,\.ep-root \.fv-cond\.c7 svg\{stroke:#E2452B;\}/,
  'FV35D · la cruz de la lesión larga es roja en la lista');
assert.match(css, /\.fv-root \.fv-dotcond\.c7\{background:#1B1F27;box-shadow:inset 0 0 0 2px #E2452B/,
  'FV35D · la lesión larga lleva borde rojo en la cancha');
assert.match(css, /\.fv-root \.fv-dotcond\.c7 svg\{stroke:#E2452B;\}/,
  'FV35D · la cruz de la lesión larga es roja en la cancha');

/* ---------- 1b. texto y ficha del 11 ---------- */
const MAPA_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => MAPA_ESC[c]); }
function escA(v){ return esc(v).replace(/`/g, '&#96;'); }

const ctxFicha = { esc, escA, num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; } };
vm.createContext(ctxFicha);
vm.runInContext(
  extraer('const TEXTO_COND =', 'const FLECHAS =')
  + extraer('function condIcono(', 'const COND_LESIONADO = 5;')
  + extraer('const COND_LESIONADO = 5;', 'function textoCondicion(')
  + extraer('function textoCondicion(', 'function etiquetaCondicion(')
  + extraer('function lesionFichaHTML(', '/* FV35/FV35B')
  + '\nthis.texto = textoCondicion; this.icono = condIcono; this.ficha = lesionFichaHTML;', ctxFicha);

assert.equal(ctxFicha.texto(5, 6), 'Lesionado · 6 semanas', 'FV35D · el 10 dice «Lesionado · 6 semanas»');
assert.equal(ctxFicha.texto(7, 6), 'Lesión larga · 6 semanas', 'FV35D · el 11 dice «Lesión larga · 6 semanas»');
assert.equal(ctxFicha.texto(7, 1), 'Lesión larga · 1 semana', 'FV35D · la lesión larga usa singular con 1');
assert.equal(ctxFicha.texto(7, 0), 'Lesión larga', 'FV35D · sin semanas queda solo el texto');
assert.equal(ctxFicha.texto(6, 6), 'Vuelve de lesión', 'FV35D · la vuelta de lesión no lleva semanas');

const icono11 = ctxFicha.icono(11, 6);
assert.match(icono11, /class="fv-cond c7"/, 'FV35D · el 11 pinta la clase c7: ' + icono11);
assert.match(icono11, /aria-label="Estado: Lesión larga · 6 semanas"/, 'FV35D · el 11 se anuncia como lesión larga');
const icono10 = ctxFicha.icono(10, 6);
assert.match(icono10, /class="fv-cond c5"/, 'FV35D · el 10 pinta la clase c5');
assert.match(icono10, /Estado: Lesionado · 6 semanas/, 'FV35D · el 10 se anuncia como lesionado');

const ficha11 = ctxFicha.ficha({ cond: [11], sem: [6] }, 0);
assert.match(ficha11, /class="fv-lesion"/, 'FV35D · el 11 aparece en la ficha');
assert.match(ficha11, /class="fv-cond c7"/, 'FV35D · la ficha del 11 usa la cruz roja');
assert.match(ficha11, /Lesión larga · 6 semanas/, 'FV35D · la ficha del 11 dice «Lesión larga · 6 semanas»');
const ficha10 = ctxFicha.ficha({ cond: [10], sem: [6] }, 0);
assert.match(ficha10, /class="fv-cond c5"/, 'FV35D · la ficha del 10 usa la cruz amarilla');
assert.match(ficha10, /Lesionado · 6 semanas/, 'FV35D · la ficha del 10 dice «Lesionado · 6 semanas»');
assert.equal(ctxFicha.ficha({ cond: [11] }, 0).indexOf('fv-lesion') >= 0, true, 'FV35D · el 11 sale en la ficha sin semanas');
assert.equal(ctxFicha.ficha({ cond: [7], sem: [6] }, 0), '', 'FV35D · el que vuelve de lesión no sale en la ficha');

/* ---------- 2 y 3. alineacion-auto ---------- */
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS, 'alineacion-auto.js'), 'utf8'), ctx);
const AA = ctx.ALINEACION_AUTO;
assert.ok(AA && typeof AA.mejorOnce === 'function', 'el módulo expone mejorOnce');

const STATS = ['atk', 'def', 'equ', 'res', 'vm', 'ace', 'rsp', 'agi', 'pcd', 'vcd', 'ppc', 'vpc',
  'ppl', 'vpl', 'pre', 'pot', 'ted', 'psf', 'efe', 'cab', 'sal', 'tec', 'agr'];
function jugador(nombre, pri, v){
  const stats = {};
  STATS.forEach((k) => { stats[k] = v; });
  return { name: nombre, primaryPos: pri, positions: { [pri]: true }, stats: stats, foot: 'Der.', side: 'A' };
}
const SIGLAS = ['PT', 'CT', 'CT', 'DD', 'DI', 'CCD', 'CCD', 'CDR', 'CIZ', 'DC', 'DC'];
const PRIN = { PT: 'GK', CT: 'CB', DD: 'SB', DI: 'SB', CCD: 'DMF', CDR: 'SMF', CIZ: 'SMF', DC: 'CF' };
function equipo(sobre, cond, fat){
  const jug = {};
  for (let c = 0; c <= 10; c++) jug[c] = jugador('T' + c, PRIN[SIGLAS[c]], 85);
  for (let c = 11; c <= 31; c++) jug[c] = jugador('B' + c, 'CF', 50);
  Object.assign(jug, sobre || {});
  const orden = []; for (let c = 0; c < 32; c++) orden.push(c);
  const cnd = new Array(32).fill(2);
  Object.assign(cnd, cond || {});
  const ftg = new Array(32).fill(100);
  Object.assign(ftg, fat || {});
  return { jug: jug, modelo: { orden: orden, siglas: SIGLAS, cond: cnd, fat: ftg, enPartido: false, cambiosRestantes: null, salidos: [] } };
}
function armar(e){
  return AA.mejorOnce(e.modelo, e.jug, { modo: 'mejor', nombre: (i) => String(i) });
}

/* 7 no es lesionado y puntúa igual que la gris (4). */
assert.equal(AA.lesionado(4), false, 'FV35 · la gris no es lesión');
assert.equal(AA.lesionado(7), false, 'FV35 · «vuelve de lesión» no es lesión');
assert.equal(AA.lesionado(8), true, 'FV35 · la flecha 8 es lesión');
assert.equal(AA.lesionado(11), true, 'FV35 · la flecha 11 es lesión');
assert.equal(AA.estadoPuntos(7), -9, 'FV35/FV47 · «vuelve de lesión» puntúa como la gris');
assert.equal(AA.estadoPuntos(11), 0, 'FV35 · el lesionado no llega a puntuar (nunca entra)');
{
  const j = jugador('Vuelve', 'CB', 80);
  assert.equal(AA.desglose(j, 'CT', 7).estado, AA.desglose(j, 'CT', 4).estado,
    'FV35 · flecha 7 y flecha 4 restan lo mismo');
  assert.equal(AA.puntaje(j, 'CT', 7), AA.puntaje(j, 'CT', 4), 'FV35 · mismo puntaje que la gris');
}

/* Un 7 puede ser elegido; un 11 (lesión larga) y un 10 (lesionado) nunca. */
{
  const e = equipo({
    1: jugador('Titular gris', 'CB', 60),
    11: jugador('Vuelve', 'CB', 85),
    12: jugador('Lesión larga', 'CB', 99),
    13: jugador('Lesionado', 'CB', 99),
  }, { 1: 4, 11: 7, 12: 11, 13: 10 });
  const r = armar(e);
  assert.equal(r.orden[1], 11, 'FV35 · el que vuelve de lesión sí puede entrar');
  assert.ok(r.orden.slice(0, 11).indexOf(12) < 0, 'FV35D · una lesión larga (11) nunca entra');
  assert.ok(r.orden.slice(0, 11).indexOf(13) < 0, 'FV35D · un lesionado (10) nunca entra');
}

/* A igualdad de todo, el más fresco gana y el motivo lo dice. */
{
  const e = equipo({
    1: jugador('Cansado', 'CB', 80),
    11: jugador('Fresco', 'CB', 80),
  }, { 1: 2, 11: 2 }, { 1: 60, 11: 100 });
  const r = armar(e);
  assert.equal(r.orden[1], 11, 'FV35 · con todo igual, entra el más fresco');
  const cambio = r.cambios.find((c) => c.ops.some((o) => o.tipo === 'cambio' && o.entra === 11));
  assert.ok(cambio, 'FV35 · hay un cambio del fresco');
  assert.match(cambio.motivo, /más fresco \(100 % vs 60 %\)/, 'FV35 · el motivo menciona la frescura: ' + cambio.motivo);
}

/* FV47: entre dos suplentes iguales, el de flecha roja con 70 % de energía le
   gana al de flecha verde con 100 %. */
{
  const e = equipo({
    1: jugador('Titular flojo', 'CB', 60),
    11: jugador('Rojo', 'CB', 80),
    12: jugador('Verde', 'CB', 80),
  }, { 11: 0, 12: 2 }, { 11: 70, 12: 100 });
  const r = armar(e);
  assert.equal(r.orden[1], 11, 'FV47 · el rojo con 70 % gana al verde con 100 %');
  assert.ok(r.orden.slice(0, 11).indexOf(12) < 0, 'FV47 · el verde no entra con el rojo delante');
}

/* Sin dato de fatiga el término es 0. */
{
  const j = jugador('Sin dato', 'CB', 80);
  assert.equal(AA.desglose(j, 'CT', 2, null).fatiga, 0, 'FV35 · fatiga null = 0 puntos');
  assert.equal(AA.desglose(j, 'CT', 2, undefined).fatiga, 0, 'FV35 · fatiga ausente = 0 puntos');
  assert.equal(AA.puntaje(j, 'CT', 2, null), AA.puntaje(j, 'CT', 2), 'FV35 · sin fatiga el puntaje no cambia');
  assert.equal(AA.fatigaPuntos(100), 0, 'FV35 · 100 % de frescura no resta');
  assert.equal(AA.fatigaPuntos(60), -2, 'FV47 · 60 % resta 2 puntos');
  assert.equal(AA.fatigaPuntos(81), -0.95, 'FV47 · 81 % resta 0.95 puntos');
  assert.equal(AA.fatigaPuntos(30), -3.5, 'FV47 · 30 % resta 3.5 puntos');
}

/* La fatiga pesa en el desglose y en el puntaje. */
{
  const j = jugador('X', 'CB', 80);
  const d = AA.desglose(j, 'CT', 2, 61);
  assert.equal(d.fatiga, -1.95, 'FV35/FV47 · 61 % de frescura resta 1.95');
  assert.ok(Math.abs(d.total - (AA.desglose(j, 'CT', 2).total + d.fatiga)) < 1e-9, 'FV35 · la fatiga entra en el total');
}

/* La regla nueva está en el texto de «¿Cómo decide?». */
assert.ok(AA.REGLAS.some((r) => /vuelta de lesión cuenta como gris/.test(r)),
  'FV35 · las reglas explican la flecha de vuelta');
assert.ok(AA.REGLAS.some((r) => /0.5 punto cada 10 % de energía perdida/.test(r)),
  'FV47 · las reglas explican la fatiga');

/* ---------- 4. escala de la barra de energía (FV35B) ---------- */
const BLOQUE_BARRA = extraer('function llenadoFatiga(', 'function fatigaValor(')
  + extraer('function fatigaValor(', 'function fichaHTML(');
const ctxBarra = { esc, escA, num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; } };
vm.createContext(ctxBarra);
vm.runInContext(
  BLOQUE_BARRA
  + '\nthis.llenado = llenadoFatiga; this.ancho = anchoFatiga;'
  + ' this.ficha = fatigaFichaHTML; this.lista = fatigaListaHTML;', ctxBarra);

/* El relleno mide el cansancio y se llena entero a los 40 puntos. */
assert.equal(ctxBarra.llenado(100), 0, 'FV35B · byte 100 = barra vacía');
assert.equal(ctxBarra.llenado(64), 0.9, 'FV35B · byte 64 = 90 % de cansancio');
assert.equal(ctxBarra.llenado(61), 0.975, 'FV35B · byte 61 = 97.5 % de cansancio');
assert.equal(ctxBarra.llenado(60), 1, 'FV35B · byte 60 llena la barra');
assert.equal(ctxBarra.llenado(30), 1, 'FV35B · por debajo de 60 sigue llena');
assert.equal(ctxBarra.llenado(null), 0, 'FV35B · sin dato la barra queda vacía');
assert.equal(ctxBarra.llenado(undefined), 0, 'FV35B · byte ausente = barra vacía');
assert.equal(ctxBarra.ancho(64), 90, 'FV35B · el ancho sale en % (90)');
assert.equal(ctxBarra.ancho(61), 97.5, 'FV35B · el ancho sale en % (97.5)');
assert.equal(ctxBarra.ancho(60), 100, 'FV35B · llena llega al 100 %');
assert.equal(ctxBarra.ancho(30), 100, 'FV35B · llena no pasa del 100 %');

/* Ficha: «Energía 61 %» con el relleno al 97.5 %. */
const ficha61 = ctxBarra.ficha({ fat: [61] }, 0);
assert.match(ficha61, /<span>Energía 61 %<\/span>/, 'FV35B · la ficha dice «Energía 61 %»: ' + ficha61);
assert.match(ficha61, /class="fv-fat"[\s\S]*style="width:97\.5%"/,
  'FV35B · la ficha rellena la barra al 97.5 % con byte 61');
assert.match(ficha61, /title="Energía 61 %"/, 'FV35B · la ficha titula la barra «Energía»');
assert.doesNotMatch(ficha61, /Frescura|Fatiga acumulada/, 'FV35B · no queda «Frescura» ni «Fatiga acumulada»');
assert.equal(ctxBarra.ficha({ fat: [100] }, 0), '', 'FV35B · con el byte a 100 la ficha no agrega nada');

/* Lista: barrita + el número del byte al lado. */
const lista61 = ctxBarra.lista({ fat: [61] }, 0);
assert.match(lista61, /class="fv-fresh" title="Energía 61 %" aria-label="Energía 61 %"/,
  'FV35B · la barrita de la lista titula «Energía 61 %»');
assert.match(lista61, /<span class="fv-fat-num">61<\/span>/, 'FV35B · la lista muestra el número «61»');
assert.match(lista61, /style="width:97\.5%"/, 'FV35B · la barrita de la lista mide 97.5 %');
assert.equal(ctxBarra.lista({ fat: [100] }, 0), '', 'FV35B · con el byte a 100 la lista no muestra barra');
assert.equal(ctxBarra.lista({ fat: [null] }, 0), '', 'FV35B · sin dato de fatiga no hay barra');

/* Un solo texto para la escala: «Energía» (ya no «Frescura»/«Fatiga acumulada»). */
assert.match(js, /llenadoFatiga: llenadoFatiga,/, 'FV35B · llenadoFatiga se exporta para las pruebas');
assert.doesNotMatch(BLOQUE_BARRA, /Frescura|Fatiga acumulada/,
  'FV35B · las funciones de la barra ya no dicen «Frescura» ni «Fatiga acumulada»');
assert.match(css, /\.fv-root \.fv-fat-num\{/, 'FV35B · el número chico de la lista tiene estilo');
assert.match(css, /\.fv-root \.fv-fat-lista\{display:inline-flex;/, 'FV35B · la barrita y el número van juntos');

console.log('test-fv35-lesion-fatiga: OK (flecha 5..7 = vuelve, ≥ 8 lesionado, fatiga en el XI y escala de la barra)');
