/* R5 · Rediseño FV: Alineación (esquemas, variantes, Alineación auto.) y
   Config. rápida (pantallas 5, 10 y 15).

   Comprueba:
   1. Alineación: rótulo ESQUEMA + rejilla de 4 columnas con el esquema en
      Bebas Neue (activo en dorado), rótulo VARIANTES DE <esquema> + rejilla de
      variantes, nota de vista previa y Alineación auto. debajo de las variantes.
   2. Alineación auto.: caja con título + icono, nota, dos desplegables
      («1 · Acomodar titulares» con resumen «mismos 11», «2 · Mejor once» con
      «con suplentes»), solo uno abierto y sin cálculo mientras están cerrados.
   3. Config. rápida: rejilla de 2 columnas con los 7 botones, activo en
      dorado, y caja de resumen «<preset> CAMBIA» con datos reales del plan.
   4. Tokens --fv-* en oscuro y claro; el inventario declara los reemplazos.

   node tools/test-r5-alineacion-rapida.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const js = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const inventario = fs.readFileSync(path.join(__dirname, 'test-rediseno-inventario.js'), 'utf8');

function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function escA(v){ return esc(v).replace(/`/g, '&#96;'); }
function bloque(inicio, fin){
  const a = js.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(b > a, 'cierra ' + inicio);
  return js.slice(a, b);
}

/* ---------- 1. CSS R5: rejillas, Bebas Neue, activo dorado y tokens ---------- */
assert.match(css, /\.fv-root \.fv-esq-grid\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:6px;\}/,
  'R5 · esquemas en rejilla de 4 columnas');
{
  const b = css.match(/\.fv-root \.fv-esq-btn\{[^}]*\}/);
  assert.ok(b && /font-family:'Bebas Neue'/.test(b[0]) && /background:var\(--fv-caja\)/.test(b[0]) && /color:var\(--fv-texto\)/.test(b[0]),
    'R5 · botón de esquema en Bebas Neue con tokens');
}
assert.match(css, /\.fv-root \.fv-esq-btn\.on,\.fv-root \.fv-esq-btn\[aria-pressed="true"\]\{background:var\(--fv-oro-fondo\);\s*border-color:var\(--fv-oro-borde\);color:var\(--fv-oro-texto\);\}/,
  'R5 · esquema activo en dorado');
assert.match(css, /\.fv-root \.fv-esq-vars\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);gap:6px;\}/,
  'R5 · variantes en rejilla');
{
  const bloques = [...css.matchAll(/\.fv-root \.fv-esq-var\{min-height:44px;[^}]*\}/g)].map(function(m){ return m[0]; });
  assert.ok(bloques.some(function(t){ return /font-family:'Bebas Neue'/.test(t) && /background:var\(--fv-caja\)/.test(t); }),
    'R5 · variante en Bebas Neue con tokens y 44 px');
}
assert.match(css, /\.fv-root \.fv-rapida-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:6px;\}/,
  'R5 · Config. rápida en rejilla de 2 columnas');
{
  const b = css.match(/\.fv-root \.fv-rapida-grid \.fv-rapida-btn\{[^}]*\}/);
  assert.ok(b && /min-height:44px;height:44px/.test(b[0]) && /background:var\(--fv-caja\)/.test(b[0]) && /color:var\(--fv-texto\)/.test(b[0]),
    'R5 · botones de Config. rápida con tokens');
}
assert.match(css, /\.fv-root \.fv-rapida-grid \.fv-rapida-btn\[aria-pressed="true"\]\{background:var\(--fv-oro-fondo\);\s*border-color:var\(--fv-oro-borde\);color:var\(--fv-oro-texto\);\}/,
  'R5 · preset activo en dorado');
assert.match(css, /\.fv-root \.fv-rapida-resumen\{[^}]*background:var\(--fv-caja\);border:1px solid var\(--fv-borde\)/,
  'R5 · caja de resumen con tokens');
assert.match(css, /\.fv-root \.fv-auto-box\{[^}]*background:var\(--fv-caja\);border:1px solid var\(--fv-borde\)/,
  'R5 · caja de Alineación auto. con tokens');
assert.match(css, /\.fv-root \.fv-auto-toggle\{[^}]*color:var\(--fv-texto\)/,
  'R5 · desplegables de auto con tokens');
assert.match(css, /:root\[data-theme="light"\] \.fv-root,[\s\S]{0,1600}--fv-oro-fondo:#FBF3DF;/,
  'R5 · tema claro redefine los tokens dorados');
assert.doesNotMatch(js, /Alineación [AB]/, 'R5 · sin Alineación A/B');

/* ---------- 2. Alineación: esquemas, variantes, nota y auto debajo ---------- */
{
  const ctx = {
    PES5_PLANTILLA: PES5_PLANTILLA,
    D: {
      esqSel: null,
      variantes: {
        esquemas: [
          { nombre: '4-4-2', variantes: [
            { nombre: 'A1', puestos: ['PT', 'DI', 'CT', 'CT', 'DD', 'CCD', 'CC', 'CDR', 'MP', 'SD', 'DC'].map(function(sigla){ return { sigla: sigla }; }) },
            { nombre: 'A2', puestos: [] },
          ] },
          { nombre: '4-3-3', variantes: [{ nombre: 'B1', puestos: [] }] },
        ],
      },
      mio: {
        slots: ['PT', 'DI', 'CT', 'CT', 'DD', 'CCD', 'CC', 'CDR', 'MP', 'SD', 'DC'].map(function(pos, i){
          return { pos: pos, codigo: i === 0 ? 0 : 17 };
        }),
      },
    },
    esc: esc, escA: escA,
    autoPanelHTML: function(){ return '<div class="marca-auto"></div>'; },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(bloque('function esquemaSubHTML(', 'function selectorFocoDe(')
    + '\nthis.esquemaSubHTML = esquemaSubHTML;', ctx);
  const html = ctx.esquemaSubHTML();
  assert.match(html, /<span class="fv-rotulo">ESQUEMA<\/span>/, 'R5 · rótulo ESQUEMA');
  assert.match(html, /<div class="fv-esq-grid" role="group" aria-label="Esquemas">/, 'R5 · rejilla de esquemas');
  assert.equal((html.match(/class="fv-esq-btn/g) || []).length, 2, 'R5 · un botón por esquema');
  assert.match(html, /<button type="button" class="fv-esq-btn on" data-onclick="fvEsqEsquema\(this\)" data-i="0" aria-pressed="true">4-4-2<\/button>/,
    'R5 · esquema actual activo');
  assert.match(html, /<span class="fv-rotulo">VARIANTES DE 4-4-2<\/span>/, 'R5 · rótulo VARIANTES DE <esquema>');
  assert.equal((html.match(/class="fv-esq-var(?:"| )/g) || []).length, 2, 'R5 · rejilla de variantes del esquema');
  assert.match(html, /data-onclick="fvEsqVariante\(this\)" data-i="0" aria-pressed="true" data-fvprev="variante\|0\|0">A1<\/button>/,
    'R5 · la variante actual queda activa y conserva su vista previa');
  assert.ok(html.includes('Con el cursor encima, la cancha muestra la variante en fichas. Clic para aplicarla.'),
    'R5 · nota corta de la vista previa');
  assert.ok(html.indexOf('marca-auto') > html.indexOf('Con el cursor encima,'), 'R5 · Alineación auto. va debajo de las variantes');
  assert.doesNotMatch(html, /fvEsqVolver\(\)/, 'R5 · sin «Volver»: los esquemas están siempre a la vista');
  assert.doesNotMatch(html, /fv-auto-btn|fvAutoAbrir\(\)/, 'R5 · sin el botón viejo de Alineación auto.');
}

/* ---------- 3. Alineación auto.: caja, nota, dos desplegables ---------- */
{
  const ctx = {
    D: { auto: null, mio: { slots: [], orden: [] } },
    esc: esc, escA: escA,
    ALINEACION_AUTO: { REGLAS: ['Regla 1', 'Regla 2', 'Regla 3', 'Regla 4'] },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(bloque('function autoLineaHTML(', 'function autoEncaja(') + '\n'
    + bloque('function autoOpcionHTML(', '/* Un solo handler para los botones') + '\n'
    + 'this.autoPanelHTML = autoPanelHTML;', ctx);
  const cerrado = ctx.autoPanelHTML();
  assert.match(cerrado, /class="fv-auto-box" aria-label="Alineación auto\."/, 'R5 · caja de Alineación auto.');
  assert.match(cerrado, /<div class="fv-auto-box-head"><svg[^>]*>.*?<\/svg><span>Alineación auto\.<\/span><\/div>/,
    'R5 · título con icono SVG');
  assert.ok(cerrado.includes('Toca una opción para ver los cambios que haría. Solo una abierta a la vez.'),
    'R5 · nota de los desplegables');
  assert.match(cerrado, /data-onclick="fvAutoCalcular\('acomodar'\)" aria-expanded="false">[\s\S]*?<span class="fv-auto-num">1<\/span>[\s\S]*?<span class="fv-auto-toggle-nombre">Acomodar titulares<\/span>[\s\S]*?<span class="fv-auto-toggle-res">mismos 11<\/span>/,
    'R5 · desplegable 1 · Acomodar titulares con resumen «mismos 11»');
  assert.match(cerrado, /data-onclick="fvAutoCalcular\('mejor'\)" aria-expanded="false">[\s\S]*?<span class="fv-auto-num">2<\/span>[\s\S]*?<span class="fv-auto-toggle-nombre">Mejor once<\/span>[\s\S]*?<span class="fv-auto-toggle-res">con suplentes<\/span>/,
    'R5 · desplegable 2 · Mejor once con resumen «con suplentes»');
  assert.ok(cerrado.includes('fvAutoComo()') && cerrado.includes('¿Cómo decide?'), 'R5 · ¿Cómo decide? debajo');
  assert.ok(!cerrado.includes('type="checkbox"'), 'R5 · cerrado no muestra cambios');
  assert.ok(!cerrado.includes('fv-auto-aplicar'), 'R5 · cerrado no muestra botón Aplicar');
  // Solo uno abierto a la vez: el estado guarda un único modo.
  ctx.D.auto = { fase: 'vista', modo: 'mejor', cambios: [], marcados: [], como: false, resalta: null };
  const abierto = ctx.autoPanelHTML();
  assert.equal((abierto.match(/aria-expanded="true"/g) || []).length, 1, 'R5 · solo un desplegable abierto');
  assert.match(abierto, /data-onclick="fvAutoCalcular\('mejor'\)" aria-expanded="true"/, 'R5 · el abierto es Mejor once');
  assert.match(abierto, /data-onclick="fvAutoCalcular\('acomodar'\)" aria-expanded="false"/, 'R5 · Acomodar sigue cerrado');
  // La lógica de apertura única/discard no acumula propuestas.
  const fuente = bloque('function fvAutoCalcular(', 'function fvAutoMarcar(');
  assert.match(fuente, /if \(D\.auto && D\.auto\.modo === modo && \(D\.auto\.fase === 'vista' \|\| D\.auto\.fase === 'vacio'\)\)\{\s*D\.auto = null;/,
    'R5 · pulsar la opción abierta la cierra y descarta');
  assert.match(fuente, /D\.auto = \{\s*fase: res\.cambios\.length \? 'vista' : 'vacio',\s*modo: modo, cambios: res\.cambios,/,
    'R5 · abrir otra reemplaza el estado (no acumula)');
  assert.doesNotMatch(bloque('function autoPanelHTML(', 'function fvCiclo('), /fvAutoAbrir\(\)/,
    'R5 · la caja ya no usa el viejo fvAutoAbrir');
}

/* ---------- 4. Config. rápida: 7 botones, activo y resumen real ---------- */
{
  const nombres = ['Balance', 'Solo defensa', 'Todo ataque', 'Contraataque', 'Ataque lados', 'Ataque centro', 'Presión'];
  const PRESETS = nombres.map(function(n){
    return { id: n.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), nombre: n, ajustes: {} };
  });
  const ctx = {
    D: {
      mio: { slots: [], orden: [], aj: { linea: 0, presion: 0, contra: 1 } },
      prev: null, order: [], msg: null,
    },
    PRESETS: PRESETS,
    RAPIDA_ERROR: false,
    NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'],
    ABC: ['A', 'B', 'C'],
    ICONO: { alerta: '<svg></svg>' },
    esc: esc, escA: escA,
    varianteRapida: function(){ return '4-4-2 A-1'; },
    reglaRapidaDe: function(){ return '4-4-2 A-1'; },
    presetParaFormacion: function(m, p){
      if (p.id !== 'contraataque') return null;
      return { id: p.id, nombre: p.nombre, profundidad: { 1: 10, 2: 20, 3: 30 }, flechas: { 4: ['arriba'], 5: ['arriba'], 6: ['arriba'], 7: ['arriba'] }, actitud: {}, ajustes: { linea: 1, contra: 0 } };
    },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(bloque('function rapidaResumenInterior(', 'function nombreConDorsal(')
    + '\nthis.rapidaHTML = rapidaHTML; this.actualizarRapidaDOM = actualizarRapidaDOM;', ctx);

  const sinActivo = ctx.rapidaHTML();
  assert.equal((sinActivo.match(/class="fv-mi fv-rapida-btn/g) || []).length, 7, 'R5 · siete botones de Config. rápida');
  assert.match(sinActivo, /<div class="fv-rapida-grid" role="group" aria-label="Config\. rápida">/, 'R5 · rejilla de Config. rápida');
  const orden = [...sinActivo.matchAll(/>([^<>]+)<\/button>/g)].map(function(m2){ return m2[1]; });
  assert.deepEqual(orden, nombres, 'R5 · nombre y orden de los 7 presets');
  assert.equal((sinActivo.match(/aria-pressed="false"/g) || []).length, 7, 'R5 · sin preset activo al entrar');
  assert.match(sinActivo, /<section class="fv-rapida-resumen" aria-label="Resumen de Config\. rápida" hidden><\/section>/,
    'R5 · caja de resumen oculta sin preset activo');

  // Activo de la cola: Contraataque en dorado y resumen con datos reales.
  ctx.D.order = [{ clave: 'rapida', valor: 'contraataque' }];
  const activo = ctx.rapidaHTML();
  assert.match(activo, /class="fv-mi fv-rapida-btn on" data-onclick="fvPreset\(this\)" data-p="contraataque"[^>]*aria-pressed="true">Contraataque<\/button>/,
    'R5 · preset activo en dorado');
  assert.equal((activo.match(/class="fv-mi fv-rapida-btn on"/g) || []).length, 1, 'R5 · un solo preset activo');
  assert.match(activo, /<span class="fv-rotulo">CONTRAATAQUE CAMBIA<\/span>/, 'R5 · título <preset> CAMBIA');
  assert.match(activo, /<span class="fv-rapida-linea">3 jugadores de posición \(fichas doradas\)<\/span>/, 'R5 · jugadores de posición con datos reales');
  assert.match(activo, /<span class="fv-rapida-linea">4 flechas de actitud atacante<\/span>/, 'R5 · flechas con datos reales');
  assert.match(activo, /<span class="fv-rapida-linea">Línea A → B<\/span>/, 'R5 · ajuste con valor anterior → nuevo');
  assert.match(activo, /<span class="fv-rapida-linea">Contraataque B → A<\/span>/, 'R5 · contraataque A → B');
  assert.ok(activo.includes('data-fvprev="rapida|contraataque"'), 'R5 · conserva FV46 (data-fvprev de la vista previa)');

  // Vista previa en curso: el resumen/DOM se actualiza sin tocar la cancha.
  ctx.D.order = [];
  ctx.D.prev = { tipo: 'rapida', plan: { id: 'contraataque', nombre: 'Contraataque' } };
  const caja = { hidden: true, innerHTML: '' };
  const botones = PRESETS.map(function(p){
    return { dataset: { p: p.id }, classList: { on: false, toggle: function(c, v){ this.on = v; } }, attr: '', setAttribute: function(k, v){ this.attr = v; } };
  });
  ctx.D.host = {
    querySelector: function(sel){ return sel === '.fv-rapida-resumen' ? caja : null; },
    querySelectorAll: function(){ return botones; },
  };
  ctx.D.menu = 'rapida';
  ctx.actualizarRapidaDOM();
  assert.equal(caja.hidden, false, 'R5 · al pasar el cursor se abre la caja de resumen');
  assert.ok(caja.innerHTML.includes('CONTRAATAQUE CAMBIA'), 'R5 · el resumen sigue al preset en vista previa');
  assert.equal(botones.filter(function(b){ return b.attr === 'true'; }).length, 1, 'R5 · solo el preset en vista previa queda activo');
  assert.equal(botones[3].classList.on, true, 'R5 · Contraataque marcado en dorado');
  ctx.D.prev = null;
  ctx.D.menu = 'rapida';
  ctx.actualizarRapidaDOM();
  assert.equal(caja.hidden, true, 'R5 · al salir se oculta la caja si no hay preset en la cola');
  assert.equal(botones.filter(function(b){ return b.attr === 'true'; }).length, 0, 'R5 · sin activo al salir');
}

/* ---------- 5. Inventario: reemplazos declarados ---------- */
assert.match(inventario, /'5_alineacion_esquemas': \{[\s\S]{0,300}fvEsqVolver: \{ attr: 'data-onclick', fn: 'fvEsqEsquema' \}[\s\S]{0,200}fvAutoAbrir: \{ attr: 'data-onclick', fn: 'fvAutoCalcular' \}/,
  'R5 · el inventario declara los reemplazos de Alineación');
assert.match(inventario, /'15_alineacion_auto': \{[\s\S]{0,200}fvAutoAbrir: \{ attr: 'data-onclick', fn: 'fvAutoCalcular' \}/,
  'R5 · el inventario declara el reemplazo de auto');

console.log('R5 · Alineación (esquemas/variantes/auto) y Config. rápida: todo OK');
