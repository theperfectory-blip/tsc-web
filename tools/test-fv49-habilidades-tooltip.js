/* FV49 (puntos 9 y 10) — Habilidades especiales entre Estadísticas y Datos
   con «Ninguna» si no tiene, y tooltips con las descripciones oficiales.

   9. La comparación (y la ficha) muestran «Habilidades especiales» entre
      Estadísticas y Datos, con las habilidades de cada jugador o «Ninguna».
   10. Cada estadística y habilidad lleva data-mctip con la descripción oficial
      copiada de MAIN_STATS / SEC_NEW / ALL_ABILITIES (mejoras-page.js). La
      Formación muestra el tooltip al pasar el cursor y, en táctil, al mantener
      presionado; sin emojis.

   node tools/test-fv49-habilidades-tooltip.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const mcFuente = fs.readFileSync(path.join(JS, 'mejoras-cambio.js'), 'utf8');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const cssMc = fs.readFileSync(path.join(CSS, 'mejoras-cambio.css'), 'utf8');
const mejoras = fs.readFileSync(path.join(JS, 'mejoras-page.js'), 'utf8');

/* Descripciones oficiales del editor PES5 (fuente: mejoras-page.js). */
function constantesDe(texto, nombre){
  const m = texto.match(new RegExp('const ' + nombre + ' = \\[([\\s\\S]*?)\\n\\];'));
  assert.ok(m, 'existe ' + nombre + ' en mejoras-page.js');
  return vm.runInNewContext('[' + m[1] + ']');
}
const MAIN = constantesDe(mejoras, 'MAIN_STATS');
const SEC = constantesDe(mejoras, 'SEC_NEW');
const ABIL = constantesDe(mejoras, 'ALL_ABILITIES');
const descOf = (lista) => Object.fromEntries(lista.map((x) => [x.k, x.d]));
const DESC = Object.assign({}, descOf(MAIN), descOf(SEC), descOf(ABIL));

/* ---------- 9 y 10 · HTML de la ficha y la comparación ---------- */
const ctx = { window: {}, console, Math, Number, String, Object, Array, JSON, Map, Set };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['sanitize.js', 'pes5-plantilla.js', 'mejoras-cambio.js']){
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}
const MC = ctx.MEJORAS_CAMBIO;
const CLAVES_STATS = ['atk', 'def', 'equ', 'res', 'vm', 'ace', 'rsp', 'agi', 'pcd', 'vcd', 'ppc', 'vpc',
  'ppl', 'vpl', 'pre', 'pot', 'ted', 'psf', 'efe', 'cab', 'sal', 'tec', 'agr'];
const CLAVES_HAB = ABIL.map((a) => a.k);
function jugador(op){
  op = op || {};
  const stats = {};
  CLAVES_STATS.forEach((k) => { stats[k] = 75; });
  const sec = { ment: 75, cons: 4, gk: 50, teq: 75, cond: 4, wff: 4, wfa: 4, inj: 'B' };
  const abilities = {};
  CLAVES_HAB.forEach((k) => { abilities[k] = false; });
  Object.assign(abilities, op.abilities || {});
  return {
    name: op.name || 'Jugador', dorsal: 9, primaryPos: op.primaryPos || 'CF',
    positions: op.positions || { CF: true }, stats, sec, abilities,
    height: 180, age: 25, foot: 'Der.',
  };
}

// Todos los atributos y habilidades con su descripción oficial en data-mctip.
{
  const todas = {};
  CLAVES_HAB.forEach((k) => { todas[k] = true; });
  const p = jugador({ abilities: todas });
  const f = MC.htmlFicha(p, { rol: 'sale' });
  const tips = [...f.matchAll(/data-mctip="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(tips.length, 31 + CLAVES_HAB.length,
    'FV49 · 31 estadísticas + 23 habilidades llevan data-mctip');
  for (const [k, d] of Object.entries(DESC)){
    assert.ok(tips.includes(d.replace(/&/g, '&amp;').replace(/"/g, '&quot;')),
      'FV49 · la descripción oficial de ' + k + ' viaja en data-mctip');
  }
  assert.ok(!f.includes('Ninguna'), 'con habilidades no dice Ninguna');
}

// Sin habilidades: sección siempre visible, entre Estadísticas y Datos, con Ninguna.
{
  const f = MC.htmlFicha(jugador({}), { rol: 'sale' });
  assert.ok(f.includes('<h3 class="mc-grp-hd">Estadísticas</h3>'), 'estadísticas');
  assert.ok(f.includes('<h3 class="mc-grp-hd">Habilidades especiales</h3>'), 'FV49 · título Habilidades especiales');
  assert.ok(f.includes('<h3 class="mc-grp-hd">Datos</h3>'), 'datos');
  assert.ok(f.indexOf('>Estadísticas<') < f.indexOf('>Habilidades especiales<')
    && f.indexOf('>Habilidades especiales<') < f.indexOf('>Datos<'),
    'FV49 · orden Estadísticas → Habilidades especiales → Datos');
  assert.ok(f.includes('<li class="mc-none">Ninguna</li>'), 'FV49 · sin habilidades dice Ninguna');

  const sale = jugador({ name: 'Sale', abilities: { dribbling: true } });
  const entra = jugador({ name: 'Entra', primaryPos: 'CB', positions: { CB: true }, abilities: { passing: true } });
  const cmp = MC.htmlPanel(sale, entra, {});
  assert.ok(cmp.indexOf('>Estadísticas<') < cmp.indexOf('>Habilidades especiales<')
    && cmp.indexOf('>Habilidades especiales<') < cmp.indexOf('>Datos<'),
    'FV49 · en la comparación también va entre Estadísticas y Datos');
  assert.match(cmp, /<li class="mc-hab" data-mctip="Los jugadores COM favorecen el regate cuando tienen la pelota\.">Regate<\/li>/,
    'FV49 · habilidad con su descripción oficial en data-mctip');
  const sin = MC.htmlPanel(jugador({}), jugador({}), {});
  const ns = (sin.match(/<li class="mc-none">Ninguna<\/li>/g) || []).length;
  assert.equal(ns, 2, 'FV49 · comparación sin habilidades: Ninguna en las dos mitades');
  assert.match(sin, /mc-half mc-half-out">[\s\S]*Ninguna[\s\S]*mc-half mc-half-in">[\s\S]*Ninguna/,
    'FV49/FV52 · cada mitad dice Ninguna sin etiquetas Sale/Entra redundantes');
  assert.doesNotMatch(sin, /mc-half-tag|>Sale<\/span>|>Entra<\/span>/,
    'FV52 · sin etiquetas Sale/Entra junto a los títulos');
}

/* ---------- 10 · tooltip en Formación (cursor y toque largo) ---------- */
{
  assert.match(cssVivo, /\.fv-mctip\{position:fixed;z-index:2000;/,
    'FV49 · tooltip flotante por encima del modal');
  assert.match(cssVivo, /:root\[data-theme="light"\] \.fv-mctip\{/, 'FV49 · tooltip con tema claro');
  assert.match(cssMc, /\.mc-lbl\[data-mctip\],\.mc-hab\[data-mctip\]\{cursor:help;\}/,
    'FV49 · cursor de ayuda en estadísticas y habilidades');
  assert.match(cssMc, /@media \(hover:none\)\{[\s\S]{0,250}\.mc-lbl\[data-mctip\],\.mc-hab\[data-mctip\]\{-webkit-touch-callout:none;user-select:none;\}/,
    'FV49 · en táctil evita el menú contextual al mantener presionado');

  assert.match(vivo, /function tipEl\(\)[\s\S]*?className = 'fv-mctip'[\s\S]*?role', 'tooltip'/,
    'FV49 · crea el elemento .fv-mctip con role tooltip');
  assert.match(vivo, /function tipMostrar\(target\)\{[\s\S]*?target\.dataset\.mctip[\s\S]*?el\.textContent = txt;[\s\S]*?el\.hidden = false;/,
    'FV49 · muestra la descripción con textContent (escapado)');
  assert.match(vivo, /data-mctip[\s\S]{0,200}tipMostrar\(tip\)/, 'FV49 · pointerover muestra el tooltip');
  assert.match(vivo, /if \(!D\.abierto \|\| e\.pointerType !== 'touch'\) return;[\s\S]{0,450}data-mctip[\s\S]{0,450}setTimeout\(function\(\)\{[\s\S]{0,160}tipMostrar\(tip\);\s*\}, MS_TOQUE_LARGO\)/,
    'FV49 · en táctil el tooltip aparece tras MS_TOQUE_LARGO con el dedo presionado');
  assert.match(vivo, /const soltarTip = function\(\)\{[\s\S]{0,220}tipOcultar\(\)/,
    'FV49 · al soltar se oculta');
  assert.match(vivo, /addEventListener\('contextmenu'[\s\S]{0,220}\[data-mctip\][\s\S]{0,60}preventDefault\(\)/,
    'FV49 · en táctil bloquea el menú contextual mientras se mantiene presionado');
  // Sin emojis en los textos nuevos.
  const nuevo = vivo.slice(vivo.indexOf('function tipEl('), vivo.indexOf('function enganchar('))
    + mcFuente.slice(mcFuente.indexOf('const PRINCIPALES'), mcFuente.indexOf('/* ---------- lectura de valores'));
  assert.ok(!/[\u{1F000}-\u{1FAFF}]/u.test(nuevo), 'FV49 · sin emojis en los textos nuevos');
}

console.log('FV49 · Habilidades especiales y tooltips con descripción oficial: OK');
