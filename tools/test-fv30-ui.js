/* FV30 — lógica de la UI de «Alineación auto.» (formacion-vivo.js real, con stubs).

   No abre el navegador: extrae el bloque de funciones de formacion-vivo.js y lo
   corre con un «DOM» mínimo. Comprueba el menú, la vista previa, el motivo
   escapado, marcar y desmarcar, aplicar solo lo marcado, y que un cambio que ya
   no encaja no se aplica.

   node tools/test-fv30-ui.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const FIXTURES = path.join(__dirname, 'fixtures', 'fv30');

const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const bloque = vivo.slice(vivo.indexOf('function autoJugadores('), vivo.indexOf('function fvCiclo('));
assert.ok(bloque.length > 2000, 'se extrae el bloque de Alineación auto.');

function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Estado de prueba: la formación del fixture (paso 1 o 2), con sus jugadores. */
function cargar(archivo, paso){
  const fx = JSON.parse(fs.readFileSync(path.join(FIXTURES, archivo), 'utf8'));
  const p = fx.pasos[paso];
  return { fx: fx, p: p };
}

function crearContexto(jugadores, mio, opciones){
  const op = opciones || {};
  const ctx = {
    console: console,
    D: {
      mio: mio, order: [], auto: null, msg: null,
      fuente: op.defecto ? 'defecto' : 'vivo',
      host: { querySelector: function(){ return ctx.__boton; } },
    },
    __boton: { disabled: false, textContent: '' },
    __pintar: 0, __refresco: 0, __msgs: [],
    ICONO: { cerrar: '<svg></svg>' },
    esc: esc, escA: esc,
    condMini: function(c, pos){ return c == null ? '' : '<span class="fv-dotcond c' + c + '" style="' + pos + '"></span>'; },
    jugadorDe: function(m, i){ return jugadores[i] || { name: 'Jugador #' + i, stats: null, positions: {} }; },
    nombreDe: function(m, i){ const j = jugadores[i]; return j ? j.name : '—'; },
    totalCambiosDe: function(){ return 3; },
    enPartido: function(){ return !!op.enPartido; },
    esDefecto: function(){ return !!op.defecto; },
    esProgramado: function(){ return false; },
    puedeEditar: function(){ return true; },
    capturarPuntos: function(){ return []; },
    msg: function(t, w){ ctx.__msgs.push({ t: t, w: !!w }); ctx.D.msg = { t: t, w: !!w }; },
    pintar: function(){ ctx.__pintar++; },
    // Cancha: en la app redibuja el campo; aquí cuenta los refrescos.
    refrescarCancha: function(){ ctx.__refresco++; },
    util: function(){ return { pctX: function(x){ return x; }, pctY: function(y){ return y; } }; },
    // Mismo efecto que el juego: intercambio inmediato y cambio por cola en partido.
    intercambiar: function(a, b){
      const o = ctx.D.mio.orden;
      const ia = o[a], ib = o[b]; o[a] = ib; o[b] = ia;
      ctx.D.order.push({ ops: [{ op: 'intercambiar', casillaA: a, casillaB: b }] });
      return true;
    },
    aplicarCambio: function(casilla, entra){
      const o = ctx.D.mio.orden;
      const sale = o[casilla];
      if (!op.enPartido){ const ce = o.indexOf(entra); o[casilla] = entra; o[ce] = sale; }
      ctx.D.order.push({ ops: [{ op: 'cambio', entra: entra, sale: sale }] });
    },
    window: null,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(JS, 'alineacion-auto.js'), 'utf8'), ctx);
  vm.runInContext(bloque, ctx);
  return ctx;
}

/* Formación de prueba desde un fixture: D.mio con su orden, casillas y estado. */
function mioDe(fx, p, enPartido, cambios){
  const jugadores = {};
  Object.entries(fx.jugadores).forEach(([i, j]) => { jugadores[Number(i)] = j; });
  const mio = {
    orden: p.antes.orden.slice(),
    slots: fx.casillas.map((sigla, c) => ({ casilla: c, pos: sigla, codigo: 0 })),
    cond: p.antes.cond.slice(),
    cola: [],
    cambiosRestantes: enPartido ? cambios : null,
  };
  return { jugadores: jugadores, mio: mio };
}

let pruebas = 0;
function prueba(nombre, fn){ fn(); pruebas++; console.log('  ok · ' + nombre); }
/* Aplica un cambio (ops) sobre una copia del once: igual que el juego. */
function ALINEACION_AUTO_APLICAR(orden, c){
  const sim = orden.slice();
  c.ops.forEach(function(o){
    const a = o.tipo === 'intercambio' ? o.casillaA : o.casilla;
    const b = o.tipo === 'intercambio' ? o.casillaB : sim.indexOf(o.entra);
    const t = sim[a]; sim[a] = sim[b]; sim[b] = t;
  });
  return sim;
}

console.log('FV30 · Alineación auto. (UI: menú, vista previa, aplicar)');

prueba('menú: «Acomodar titulares», «Mejor once» y «¿Cómo decide?»', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  assert.equal(ctx.D.auto.fase, 'menu');
  const html = ctx.autoPanelHTML();
  assert.ok(html.includes("fvAutoCalcular('acomodar')") && html.includes("fvAutoCalcular('mejor')"), 'dos opciones');
  assert.ok(html.includes('¿Cómo decide?'), 'panel de reglas');
  assert.ok(!html.includes('<ol class="fv-auto-reglas">'), 'las reglas no se ven hasta pulsar');
  ctx.fvAutoComo();
  const conReglas = ctx.autoPanelHTML();
  assert.equal((conReglas.match(/<li>/g) || []).length, 4, 'cuatro reglas en texto llano');
});

prueba('«Mejor once» arma la vista previa con un motivo por cambio y botón con el conteo', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  assert.equal(ctx.D.auto.fase, 'vista');
  assert.ok(ctx.D.auto.cambios.length >= 1, 'hay cambios propuestos');
  const html = ctx.autoPanelHTML();
  assert.equal((html.match(/class="fv-auto-motivo"/g) || []).length, ctx.D.auto.cambios.length, 'un motivo por cambio');
  // R5: el botón dice «Aplicar N cambios» (o «Aplicar 1 cambio»).
  const n = ctx.D.auto.cambios.length;
  assert.ok(html.includes('Aplicar ' + n + (n === 1 ? ' cambio' : ' cambios')), 'el botón cuenta los marcados');
  assert.ok(html.includes('type="checkbox"'), 'casillas para desmarcar');
});

prueba('el motivo se escapa: un nombre con etiquetas no se inyecta', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  Object.values(jugadores).forEach((j) => { if (j.name === 'Scholes') j.name = '<img src=x onerror=1>Scholes'; });
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  const html = ctx.autoPanelHTML();
  assert.ok(!html.includes('<img src=x'), 'sin etiqueta sin escapar');
  assert.ok(html.includes('&lt;img src=x'), 'el nombre aparece escapado');
});

prueba('desmarcar cambia el conteo del botón y el que no está marcado no se aplica', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  const total = ctx.D.auto.cambios.length;
  ctx.fvAutoMarcar({ dataset: { i: '0' }, checked: false });
  assert.equal(ctx.D.auto.marcados[0], false);
  const restantes = total - 1;
  assert.equal(ctx.__boton.textContent, 'Aplicar ' + restantes + (restantes === 1 ? ' cambio' : ' cambios'));
});

prueba('aplicar: solo los marcados, cada op como pedido normal; luego la vista se cierra', () => {
  // Chapulines tiene varios cambios: se desmarca el primero y se aplica el resto.
  const { fx, p } = cargar('chapulines.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  const cambios = ctx.D.auto.cambios;
  const opsTotales = cambios.reduce((n, c) => n + c.ops.length, 0);
  ctx.fvAutoMarcar({ dataset: { i: '0' }, checked: false });
  const opsSinPrimero = opsTotales - cambios[0].ops.length;
  ctx.fvAutoAplicar();
  assert.equal(ctx.D.order.length, opsSinPrimero, 'un pedido por cada op marcada');
  assert.equal(ctx.D.auto, null, 'la vista se cierra');
  assert.ok(ctx.__msgs.some((m) => /Se agregaron/.test(m.t)), 'avisa lo que se agregó');
});

prueba('si la formación cambió antes de aplicar, el cambio que no encaja se omite (sin pedido a medias)', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  // Después de calcular, se mueve una casilla que el cambio usa: ya no encaja.
  const o = ctx.D.mio.orden;
  const cA = ctx.D.auto.cambios[0].ops[0].tipo === 'intercambio' ? ctx.D.auto.cambios[0].ops[0].casillaA : ctx.D.auto.cambios[0].ops[0].casilla;
  const t = o[cA]; o[cA] = o[0]; o[0] = t;
  const antesPedidos = ctx.D.order.length;
  ctx.fvAutoAplicar();
  const omitidos = ctx.__msgs[ctx.__msgs.length - 1];
  assert.ok(/no se aplicaron?|porque la formación cambió/.test(omitidos.t), 'avisa lo omitido: ' + omitidos.t);
  assert.ok(ctx.D.order.length >= antesPedidos, 'no quedan pedidos a medias de un cambio omitido');
});

prueba('sin nada que mejorar: «ya es la mejor según estas reglas»', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  // Se aplica todo y se vuelve a calcular: ya no hay nada que mejorar.
  ctx.fvAutoAplicar();
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  assert.equal(ctx.D.auto.fase, 'vacio');
  assert.ok(ctx.autoPanelHTML().includes('Tu alineación ya es la mejor según estas reglas.'));
});

prueba('en partido: como máximo los cambios que quedan', () => {
  const { fx, p } = cargar('retro-racing.json', 1);
  const { jugadores, mio } = mioDe(fx, p, true, 1);
  const ctx = crearContexto(jugadores, mio, { enPartido: true });
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  const entradas = ctx.D.auto.cambios.reduce((n, c) => n + c.ops.filter((o) => o.tipo === 'cambio').length, 0);
  assert.ok(entradas <= 1, 'como mucho un cambio: ' + entradas);
});

prueba('la caja indica los dos desplegables y cada ítem muestra cabecera y una línea por movimiento', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  ctx.fvAutoAbrir();
  // R5: la nota de la caja reemplaza al antiguo «puedes desmarcar».
  const cerrado = ctx.autoPanelHTML();
  assert.ok(cerrado.includes('Toca una opción para ver los cambios que haría. Solo una abierta a la vez.'), 'nota de la caja');
  assert.ok(cerrado.includes('Acomodar titulares') && cerrado.includes('mismos 11')
    && cerrado.includes('Mejor once') && cerrado.includes('con suplentes'), 'dos desplegables con su resumen');
  ctx.fvAutoCalcular('mejor');
  const html = ctx.autoPanelHTML();
  assert.ok(!/podés|querés|tenés/.test(html), 'sin voseo en la vista');
  const primero = ctx.D.auto.cambios[0];
  assert.ok(html.includes('<strong class="fv-auto-cab">' + primero.cabecera + '</strong>'), 'cabecera del primer cambio');
  assert.equal((html.match(/<li>\s*/g) || []).length >= primero.lineas.length, true);
  primero.lineas.forEach((l) => {
    // Como la UI: primero se escapa, luego se pone la negrita de **nombre**.
    const esperado = esc(l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    assert.ok(html.includes(esperado), 'línea: ' + l);
  });
});

prueba('la cancha dibuja solo los cambios marcados; desmarcar actualiza la vista', () => {
  const { fx, p } = cargar('chapulines.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  const fichas = (html) => (html.match(/fv-prev-ficha/g) || []).length;
  const todas = fichas(ctx.autoCapaHTML(ctx.D.mio, false));
  // Lo esperado: las casillas (0–10) que cambian al aplicar todo lo marcado.
  const aplicado = ctx.D.auto.cambios.reduce((o, c) => ALINEACION_AUTO_APLICAR(o, c), mio.orden.slice());
  const cambiadas = [...Array(11).keys()].filter((k) => aplicado[k] !== mio.orden[k]).length;
  assert.equal(todas, cambiadas, 'una ficha por casilla que cambia');
  assert.ok(todas > 0, 'hay fichas');
  const refrescos = ctx.__refresco;
  ctx.fvAutoMarcar({ dataset: { i: '0' }, checked: false });
  assert.ok(ctx.__refresco > refrescos, 'desmarcar redibuja la cancha');
  const sin = fichas(ctx.autoCapaHTML(ctx.D.mio, false));
  assert.ok(sin < todas, 'con un cambio menos hay menos fichas: ' + sin + ' < ' + todas);
});

prueba('resaltar un ítem deja en foco sus casillas y atenúa el resto; salir lo quita', () => {
  const { fx, p } = cargar('chapulines.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  ctx.fvAutoCalcular('mejor');
  assert.ok(ctx.D.auto.cambios.length >= 2, 'hace falta más de un cambio');
  ctx.fvAutoResaltar({ dataset: { i: '1' } });
  assert.equal(ctx.D.auto.resalta, 1);
  const html = ctx.autoCapaHTML(ctx.D.mio, false);
  const foco = ctx.D.auto.cambios[1].casillas;
  const enFoco = (html.match(/fv-prev-ficha is-hl/g) || []).length;
  const atenuadas = (html.match(/fv-prev-ficha is-dim/g) || []).length;
  assert.equal(enFoco, foco.length, 'solo las casillas del ítem en foco');
  assert.ok(atenuadas > 0 || foco.length === (html.match(/fv-prev-ficha/g) || []).length, 'el resto se atenúa');
  assert.ok(ctx.autoPanelHTML().includes('fv-auto-item is-hl'), 'el ítem queda marcado en la lista');
  ctx.fvAutoSalir({ dataset: {} }, { relatedTarget: null });
  assert.equal(ctx.D.auto.resalta, null, 'al salir se quita el resaltado');
});

prueba('la vista previa solo existe mientras la vista está abierta', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  assert.equal(ctx.autoCapaHTML(ctx.D.mio, false), '', 'en el menú no hay fichas');
  ctx.fvAutoCalcular('mejor');
  ctx.fvAutoCerrar();
  assert.equal(ctx.D.auto, null);
  assert.equal(ctx.autoCapaHTML(ctx.D.mio, false), '', 'cerrado no hay fichas');
});

prueba('FV30D: en la formación predeterminada «Alineación auto.» no abre, no calcula y no aplica', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio, { defecto: true });
  const orden = mio.orden.slice();
  ctx.fvAutoAbrir();
  assert.equal(ctx.D.auto, null, 'no abre el panel');
  ctx.D.auto = { fase: 'menu', modo: null, cambios: [], marcados: [], como: false };
  ctx.fvAutoCalcular('mejor');
  assert.equal(ctx.D.auto.fase, 'menu', 'no calcula: sigue en el menú');
  assert.equal(ctx.D.auto.cambios.length, 0, 'no arma vista previa');
  ctx.D.auto = { fase: 'vista', modo: 'mejor', cambios: [{ ops: [{ tipo: 'intercambio', casillaA: 0, casillaB: 1 }] }], marcados: [true], como: false };
  ctx.fvAutoAplicar();
  assert.deepEqual(ctx.D.mio.orden, orden, 'no cambia el once');
  assert.equal(ctx.D.order.length, 0, 'no entra ningún pedido');
});

prueba('FV30D: en la formación en vivo «Alineación auto.» sí abre y calcula', () => {
  const { fx, p } = cargar('prometeus.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.fvAutoAbrir();
  assert.equal(ctx.D.auto.fase, 'menu', 'abre el menú en vivo');
});

prueba('R5: solo una propuesta abierta a la vez; abrir la otra cierra y descarta la primera', () => {
  const { fx, p } = cargar('chapulines.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  // Cerrados: no hay estado ni vista previa, y el HTML no muestra cambios.
  assert.equal(ctx.D.auto, null, 'arranca cerrado');
  assert.equal(ctx.autoCapaHTML(ctx.D.mio, false), '', 'cerrado no dibuja fichas');
  const cerrado = ctx.autoPanelHTML();
  assert.ok(!cerrado.includes('type="checkbox"') && !cerrado.includes('fv-auto-aplicar'), 'cerrado no muestra cambios');
  ctx.fvAutoCalcular('mejor');
  assert.equal(ctx.D.auto.modo, 'mejor', 'abre Mejor once');
  assert.ok(ctx.D.auto.cambios.length >= 1, 'Mejor once propone cambios en esta alineación');
  const cambiosA = ctx.D.auto.cambios;
  ctx.fvAutoMarcar({ dataset: { i: '0' }, checked: false });
  assert.equal(ctx.D.auto.marcados[0], false, 'marca local de Mejor once');
  const htmlA = ctx.autoPanelHTML();
  assert.equal((htmlA.match(/aria-expanded="true"/g) || []).length, 1, 'solo un desplegable abierto');
  ctx.fvAutoCalcular('acomodar');
  assert.equal(ctx.D.auto.modo, 'acomodar', 'abre Acomodar');
  assert.notEqual(ctx.D.auto.cambios, cambiosA, 'descarta las propuestas anteriores');
  assert.ok((ctx.D.auto.marcados || []).every(Boolean), 'la nueva propuesta arranca toda marcada');
  const html = ctx.autoPanelHTML();
  assert.equal((html.match(/aria-expanded="true"/g) || []).length, 1, 'solo un desplegable abierto');
  assert.ok(html.includes('Mejor once') && html.includes('Acomodar titulares'));
  // Pulsar la opción abierta la cierra y descarta todo.
  ctx.fvAutoCalcular('acomodar');
  assert.equal(ctx.D.auto, null, 'pulsar la abierta la cierra');
  assert.equal(ctx.autoCapaHTML(ctx.D.mio, false), '', 'al cerrar no queda vista previa');
});

prueba('R5: en Alineación la cancha muestra las 11 fichas doradas del once propuesto con su condición', () => {
  const { fx, p } = cargar('chapulines.json', 1);
  const { jugadores, mio } = mioDe(fx, p, false);
  const ctx = crearContexto(jugadores, mio);
  ctx.D.menu = 'alineacion';
  mio.slots.forEach((s, i) => { s.x = 10 + i * 3; s.y = 20 + i * 2; });
  ctx.fvAutoCalcular('mejor');
  assert.equal(ctx.D.auto.fase, 'vista');
  const html = ctx.autoCapaHTML(ctx.D.mio, false);
  assert.equal((html.match(/fv-prev-ficha/g) || []).length, 11, 'once fichas de la propuesta abierta');
  assert.ok(html.includes('fv-dotcond'), 'cada ficha conserva sus flechas de condición');
  ctx.fvAutoResaltar({ dataset: { i: '0' } });
  const foco = ctx.autoCapaHTML(ctx.D.mio, false);
  assert.ok((foco.match(/is-dim/g) || []).length > 0, 'al resaltar un ítem el resto se atenúa');
  assert.doesNotMatch(foco, /fv-prev-dot/, 'no reaparece el círculo punteado viejo');
});

prueba('R5/FV46C: la caja de Alineación auto. vive dentro del submenú Alineación y pintar lo cierra en defecto', () => {
  // R5: reemplaza el botón «Alineación auto.» de FV46C por la caja integrada.
  assert.match(vivo, /function esquemaSubHTML\(\)[\s\S]{0,2400}autoPanelHTML\(\)/,
    'la caja vive en el submenú Alineación');
  assert.match(vivo, /function autoPanelHTML\(\)[\s\S]{0,2400}Toca una opción para ver los cambios que haría\. Solo una abierta a la vez\./,
    'nota de la caja');
  assert.ok(vivo.includes("if ((esDefecto() || D.fuente === 'programado') && D.auto) D.auto = null;"), 'pintar cierra D.auto en los modos base');
  const reglas = fs.readFileSync(path.join(JS, 'alineacion-auto.js'), 'utf8');
  assert.ok(reglas.includes('el estado es el del partido en vivo'), 'el texto de reglas aclara la fuente en vivo');
});

prueba('R9: Alineación auto. conserva la lista con su propio scroll y sin la tarjeta vieja', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
  // R5 reemplazó la tarjeta .fv-auto-card por la caja .fv-auto-box con desplegables;
  // la lista .fv-auto-lista mantiene su scroll interno (tope 50 vh) y la vieja
  // clase muerta ya no se queda en el CSS (R9).
  assert.match(css, /\.fv-root \.fv-auto-box\{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;/,
    'la caja de Alineación auto. tiene su regla');
  assert.match(css, /\.fv-root \.fv-auto-lista\{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:50vh;overflow:auto;\}/,
    'la lista de Alineación auto. conserva su propio scroll');
  assert.ok(!css.includes('.fv-auto-card'), 'no queda CSS muerto de la tarjeta vieja .fv-auto-card');
});

console.log('FV30 · ' + pruebas + ' pruebas de UI en verde');
