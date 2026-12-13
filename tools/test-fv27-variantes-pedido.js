/* FV27 — (1) vista previa de variante en Alineación: solo los que se mueven, sin
   escribir nada, con el mismo cálculo que aplica la variante; (2) el FLIP
   corre al aplicar una variante y una Config. rápida (y se apaga con
   reduced-motion); (3) la tarjeta Pedido en orden, con un solo par de botones
   y la lista con scroll.

   Usa el formacion-vivo.js real (bloques extraídos), el catálogo real de
   variantes (js/pes5/pes5-variantes.json) y stubs mínimos del DOM.

   node tools/test-fv27-variantes-pedido.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const plantillaCss = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
const catalogo = JSON.parse(fs.readFileSync(path.join(JS, 'pes5', 'pes5-variantes.json'), 'utf8'));

/* Bloques reales de formacion-vivo.js (cada uno desde su función hasta la siguiente). */
function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  const b = vivo.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return vivo.slice(a, b);
}
const CODIGO = [
  bloque('function varianteSel(', 'function lineasDeVariante('),
  bloque('function destinosVariante(', 'function miniPitch('),
  bloque('function movimientoReducido(', 'function pintar('),
  bloque('function previewCapaHTML(', 'function refrescarCancha('),
  bloque('const MS_TOQUE_LARGO', 'function enganchar('),
  bloque('function fvEsqVariante(', 'function fvCiclo('),
  bloque('function fvPreset(', 'function fvLado('),
  bloque('function pedidoHTML(', 'function rivalCardHTML('),
].join('\n') + '\nthis.TOQUE_LARGO = TOQUE_LARGO;';

/* Llamadas registradas (orden de ejecución) y puntos que devuelve el «DOM». */
let llamadas = [];
let animados = [];
let reducido = false;
const dots = [];   // { dataset, rect, animate }
function punto(slot, x, y){
  const el = {
    dataset: slot.startsWith('ro') ? { fvslot: slot.slice(2) } : { slot: slot },
    rect: { left: x - 5, top: y - 5, width: 10, height: 10 },
    getBoundingClientRect(){ return this.rect; },
    animate(keyframes, opts){ animados.push({ slot: slotDe(this), keyframes, opts }); },
  };
  return el;
}
function slotDe(el){ return el.dataset.slot != null ? el.dataset.slot : el.dataset.fvslot; }
/* Cancha con dos puntos; leer su posición (capturarPuntos) queda registrado. */
function hostConCaptura(){
  const els = [punto('0', 6, 6), punto('1', 20, 20)];
  els.forEach((el) => { el.getBoundingClientRect = function(){ llamadas.push(['capturar']); return this.rect; }; });
  return { querySelectorAll: () => els };
}

const ctx = {
  PES5_PLANTILLA: PES5_PLANTILLA,
  FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
  SIGLA_LINEA: { PT: 'gk', CT: 'def', CCD: 'mid', DC: 'att', LIB: 'def', DI: 'def', DD: 'def', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid', EI: 'att', ED: 'att', SD: 'att', DLI: 'mid', DLD: 'mid' },
  console, JSON, Map, Set, Number, String, Math, Object, Array, Promise, Error, Infinity,
  esc: (v) => String(v == null ? '' : v),
  escA: (v) => String(v == null ? '' : v),
  num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
  filaLateral: (lat) => Math.max(1, Math.min(47, Math.round(1 + (Number(lat) - 6) * 46 / 93))),
  esDefecto: () => false,
  util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
  jugadorDe: (m, indice) => (indice == null ? null : { dorsal: 10 + Number(indice) }),
  dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
  instantaneaSlots: (m) => m.slots.map((s) => Object.assign({}, s)),
  pedir: (txt, undo, ops, clave, valor, original) => { llamadas.push(['pedir', txt]); },
  pintar: (opts) => { llamadas.push(['pintar', opts]); },
  capturarPuntos: () => { llamadas.push(['capturar']); return new Map([['0', { x: 1, y: 1 }]]); },
  puedeEditar: () => true,
  refrescarCancha: () => {},
  msg: (t, w) => { ctx.D.msg = { t: t, w: !!w }; },
  presetTexto: () => 'resumen',
  presetParaFormacion: null,
  planPresetRapida: null,
  consultar: () => {},
  guardarBorradorDefecto: () => {},
  opsDe: (items) => items.reduce((acc, it) => acc.concat(it.ops || []), []),
  mismoValor: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  matchMedia: () => ({ matches: reducido }),
  ICONO: { check: '<svg></svg>', cerrar: '<svg></svg>', prev: '' },
  pedidoEstadoHTML: () => '',
  cambiosPitchHTML: () => '<span class="cambios"></span>',
  estadoLineaHTML: () => '<div class="fv-estado-linea"></div>',
  bloqueadoPorPedido: () => false,
  puedeEscribir: () => true,
  esAdmin: () => false,
  vivoDesactualizada: () => false,
  D: null,
};
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.D = {
  mio: null, variantes: catalogo, esqSel: null, varSel: null, order: [], sent: [], prev: null,
  menu: 'alineacion', sel: null, banca: null, ver: null, cmp: null, modoIntercambio: null,
  host: null, msg: null, pedidoAbierto: false, aplicando: false, ladoMio: 'local', aj: {},
  canchaFirma: null, arrastrado: false, indSlot: null, rival: null,
};
vm.createContext(ctx);
vm.runInContext(CODIGO, ctx, { filename: 'formacion-vivo.js (bloques FV27)' });

/* ---------- modelo de alineación desde una variante del catálogo ---------- */
const ESQ = catalogo.esquemas.find((e) => e.nombre === '4-5-1');
assert.ok(ESQ, 'el catálogo trae el esquema 4-5-1');
function modeloDeVariante(v){
  const m = {
    aj: {}, orden: Array.from({ length: 32 }, (_, i) => i), ids: Array.from({ length: 32 }, (_, i) => 20 + i),
    slots: v.puestos.map((p, i) => {
      const prof = Math.max(2, Math.min(47, Math.round(Number(p.prof) || 2)));
      const lat = p.lat == null ? null : Math.max(6, Math.min(99, Math.round(Number(p.lat))));
      return { pos: p.sigla, codigo: p.codigo, prof: prof, lat: lat, x: prof, y: i === 0 || lat == null ? 24 : ctx.filaLateral(lat), act: p.actitud == null ? 1 : p.actitud, flechas: [], mark: 0 };
    }),
  };
  return m;
}
const VARIANTE_A1 = ESQ.variantes.find((v) => v.nombre === 'A-1');
const VARIANTE_A2 = ESQ.variantes.find((v) => v.nombre === 'A-2');
const VARIANTE_A3 = ESQ.variantes.find((v) => v.nombre === 'A-3');
assert.ok(VARIANTE_A1 && VARIANTE_A2 && VARIANTE_A3, 'existen las variantes A-1, A-2 y A-3');
const ESQ_IDX = catalogo.esquemas.indexOf(ESQ);

(async function(){
  // ---------- 1. Vista previa de variante: solo los que se mueven, sin escribir ----------
  // La alineación ya está en A-1: con esa variante no se mueve nadie.
  const m = modeloDeVariante(VARIANTE_A1);
  ctx.D.mio = m;
  assert.equal(ctx.movimientosVariante(m, VARIANTE_A1).length, 0, 'con la variante ya puesta no se mueve nadie');

  // Se mueven tres jugadores: a esos les cambiamos la posición a propósito.
  m.slots[3].x = 5; m.slots[3].y = 5;
  m.slots[7].x = 50; m.slots[7].y = 40;
  m.slots[9].x = 14; m.slots[9].y = 80;
  const antesModelo = JSON.stringify(m.slots);
  const antesOrden = JSON.stringify(ctx.D.order);
  const puntos = ctx.movimientosVariante(m, VARIANTE_A1);
  assert.deepEqual(Array.from(puntos, (p) => p.casilla), [3, 7, 9], 'solo los tres que se mueven');
  puntos.forEach((p) => {
    const dest = ctx.destinosVariante(VARIANTE_A1)[p.casilla];
    assert.equal(p.x, dest.x, 'casilla ' + p.casilla + ': x es el destino de la variante');
    assert.equal(p.y, dest.y, 'casilla ' + p.casilla + ': y es el destino de la variante');
    assert.equal(p.dorsal, String(10 + p.casilla), 'casilla ' + p.casilla + ': lleva su dorsal');
  });

  // Vista previa desde el menú: el atributo del botón de la variante la dispara.
  ctx.previewDe({ dataset: { fvprev: 'variante|' + ESQ_IDX + '|' + ESQ.variantes.indexOf(VARIANTE_A1) } });
  assert.equal(ctx.D.prev.tipo, 'variante', 'la vista previa es de variante');
  // FV36: la vista previa lleva los 11 titulares (los que no se mueven, en su sitio).
  assert.equal(ctx.D.prev.puntos.length, 11, 'FV36 · la vista previa lleva los 11 titulares');
  assert.deepEqual(Array.from(ctx.D.prev.puntos, (p) => p.casilla), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'FV36 · una ficha por casilla');
  assert.equal(JSON.stringify(m.slots), antesModelo, 'la vista previa no cambia la alineación');
  assert.equal(JSON.stringify(ctx.D.order), antesOrden, 'la vista previa no toca la cola');
  assert.equal(llamadas.filter((l) => l[0] === 'pedir').length, 0, 'la vista previa no llama a pedir (nada escrito)');

  // FV36: una ficha amarilla por titular (los 11), con su dorsal.
  const html = ctx.previewCapaHTML(m, false);
  // FV28: la clase es la de ficha de Config. rápida (fv-prev-prof fv-prev-ficha).
  assert.equal((html.match(/fv-prev-ficha/g) || []).length, 11, 'FV36 · once marcadores de ficha');
  assert.ok(html.indexOf('>13<') >= 0 && html.indexOf('>17<') >= 0 && html.indexOf('>19<') >= 0, 'cada fantasma lleva su dorsal');
  assert.ok(html.indexOf('>12<') >= 0, 'FV36 · el que no se mueve también lleva su ficha (en su sitio)');

  // Sin vista previa no hay nada dibujado.
  ctx.D.prev = null;
  assert.equal(ctx.previewCapaHTML(m, false), '', 'sin vista previa no se dibuja nada');

  // El mismo cálculo: aplicar la variante deja a cada casilla en su destino.
  ctx.D.prev = null;
  ctx.D.esqSel = ESQ_IDX; ctx.D.varSel = ESQ.variantes.indexOf(VARIANTE_A1);
  const destinos = ctx.destinosVariante(VARIANTE_A1);
  ctx.aplicarVariante();
  m.slots.forEach((s, i) => {
    assert.equal(s.x, destinos[i].x, 'aplicar: casilla ' + i + ' en x del destino');
    assert.equal(s.y, destinos[i].y, 'aplicar: casilla ' + i + ' en y del destino');
  });
  assert.ok(llamadas.some((l) => l[0] === 'pedir'), 'aplicar sí escribe (cola)');

  // Variante distinta: la vista previa de A-2 sobre el modelo ya en A-1 muestra
  // justo lo que cambiaría; y sin tocar nada, A-2 se aplicaría igual.
  const antesA2 = JSON.stringify(m.slots);
  const previa2 = ctx.movimientosVariante(m, VARIANTE_A2);
  assert.equal(JSON.stringify(m.slots), antesA2, 'calcular la vista previa de A-2 no escribe');
  const destinos2 = ctx.destinosVariante(VARIANTE_A2);
  previa2.forEach((p) => assert.equal(p.x, destinos2[p.casilla].x, 'A-2: destino de la vista previa'));
  assert.ok(Array.isArray(ctx.movimientosVariante(m, VARIANTE_A3)), 'A-3 también se calcula sin escribir');

  // ---------- 2. FLIP al aplicar variante y Config. rápida ----------
  // (a) animarPuntos anima solo los que se mueven, incluidos los de solo lectura.
  const hostAnim = { querySelectorAll: () => [
    punto('0', 100, 100), punto('1', 200, 200), punto('2', 300, 300),
    punto('ro4', 400, 400),
  ] };
  ctx.D.host = hostAnim;
  const antes = new Map([['0', { x: 100, y: 100 }], ['1', { x: 210, y: 200 }], ['2', { x: 300, y: 300 }], ['4', { x: 420, y: 400 }]]);
  animados = []; reducido = false;
  ctx.animarPuntos(antes);
  const animadosSlots = animados.map((a) => a.slot).sort();
  assert.deepEqual(animadosSlots, ['1', '4'], 'FLIP: solo los que cambiaron de sitio (también los de solo lectura)');
  animados.forEach((a) => {
    assert.equal(a.opts.duration, 340, 'FLIP: 340 ms (dentro de 300–400)');
    assert.equal(a.opts.easing, 'cubic-bezier(.22,.61,.36,1)', 'FLIP: ease-out');
    assert.equal(a.keyframes.length, 2, 'FLIP: de la posición anterior a la actual');
  });
  // reduced-motion: no se anima nada.
  animados = []; reducido = true;
  ctx.animarPuntos(antes);
  assert.equal(animados.length, 0, 'FLIP: con prefers-reduced-motion no se anima');
  reducido = false;

  // (b) al aplicar una variante, la captura es de ANTES y se pasa a pintar.
  // Los puntos registran cuándo se lee su posición (capturarPuntos lo hace).
  const sinRepetidos = (lista) => lista.filter((x, i) => i === 0 || x !== lista[i - 1]);
  llamadas = [];
  ctx.D.host = hostConCaptura();
  ctx.D.esqSel = ESQ_IDX; ctx.D.varSel = ESQ.variantes.indexOf(VARIANTE_A2);
  ctx.D.mio = modeloDeVariante(VARIANTE_A1);
  ctx.fvEsqVariante({ dataset: { i: String(ESQ.variantes.indexOf(VARIANTE_A2)) } });
  const orden = sinRepetidos(llamadas.map((l) => l[0]));
  assert.deepEqual(orden, ['capturar', 'pedir', 'pintar'], 'al aplicar: primero se captura, después se escribe y después se pinta');
  const pintado = llamadas.find((l) => l[0] === 'pintar')[1];
  assert.ok(pintado && typeof pintado.antes.get === 'function', 'el repintado recibe las posiciones de antes');
  assert.equal(pintado.antes.get('0').x, 6, 'son las leídas antes del cambio (centro del punto 0)');

  // (c) Config. rápida: la captura va antes de aplicar el plan y se pasa a pintar.
  llamadas = [];
  ctx.D.host = hostConCaptura();
  ctx.PRESETS = [{ id: 'todo-ataque', nombre: 'Todo ataque', ajustes: {} }];
  ctx.presetParaFormacion = () => ({ id: 'todo-ataque', nombre: 'Todo ataque', profundidad: { 1: 5 }, flechas: {}, actitud: {}, ajustes: {} });
  ctx.planPresetRapida = () => ({ ops: [{ op: 'campo' }], cambios: [], grupos: [], aplicar: () => { llamadas.push(['aplicar']); } });
  ctx.D.order = [];
  ctx.fvPreset({ dataset: { p: 'todo-ataque' } });
  const ordenRap = sinRepetidos(llamadas.map((l) => l[0]));
  assert.deepEqual(ordenRap, ['capturar', 'aplicar', 'pintar'], 'Config. rápida: capturar, aplicar y pintar en ese orden');
  assert.ok(typeof llamadas.find((l) => l[0] === 'pintar')[1].antes.get === 'function', 'Config. rápida pasa las posiciones de antes');

  // (d) Toque largo: si se acaba de abrir la vista previa por toque largo, el
  // clic que llega después no aplica la variante.
  llamadas = [];
  ctx.TOQUE_LARGO.activo = true;
  ctx.fvEsqVariante({ dataset: { i: '0' } });
  assert.equal(llamadas.length, 0, 'el toque largo no aplica la variante');
  assert.equal(ctx.TOQUE_LARGO.activo, false, 'y se consume el aviso');
  assert.equal(ctx.esVariantePrev({ dataset: { fvprev: 'variante|0|1' } }), true, 'una variante sí tiene vista previa por toque largo');
  assert.equal(ctx.esVariantePrev({ dataset: { fvprev: 'rapida|todo-ataque' } }), false, 'Config. rápida conserva su vista previa normal');

  // ---------- 3. Tarjeta Pedido: orden, un solo par de botones, lista con scroll ----------
  const d = ctx.D;
  d.order = [
    { txt: 'Cambio uno', ops: [{ op: 'mover' }], clave: 'mover:1' },
    { txt: 'Cambio dos', ops: [{ op: 'mover' }], clave: 'mover:2' },
  ];
  d.sent = []; d.aplicando = false; d.pedidoAbierto = false; d.msg = { t: 'aviso de prueba', w: true };
  const pedido = ctx.pedidoHTML();
  const tarjeta = pedido.slice(pedido.indexOf('<section class="fv-card fv-pedido">'), pedido.indexOf('</section>', pedido.indexOf('<section class="fv-card fv-pedido">')));
  const pos = (t) => tarjeta.indexOf(t);
  assert.ok(pos('<h3>Pedido') >= 0, 'la tarjeta tiene el título «Pedido»');
  assert.ok(pos('fv-pedido-resumen') > pos('<h3>Pedido'), 'después del título, el total');
  assert.ok(pos('fv-pedido-acciones') > pos('fv-pedido-resumen'), 'después del total, la fila de botones');
  assert.ok(pos('fv-pedido-lista') > pos('fv-pedido-acciones'), 'después de los botones, la lista de cambios');
  assert.ok(pos('aviso de prueba') > pos('fv-pedido-lista'), 'el aviso va al final, después de la lista');
  assert.equal((tarjeta.match(/data-onclick="fvEnviar\(\)"/g) || []).length, 1, 'un solo botón de envío en la tarjeta');
  assert.equal((tarjeta.match(/data-onclick="fvRestablecer\(\)"/g) || []).length, 1, 'un solo «Restablecer» en la tarjeta');
  assert.ok(tarjeta.indexOf('>Enviar</') >= 0 || tarjeta.indexOf('Enviar<') >= 0 || tarjeta.indexOf('Enviar') >= 0, 'el envío lleva su texto');
  // Los botones quedan antes de la lista: no hace falta bajar para verlos.
  assert.ok(pos('fvEnviar') < pos('fv-pedido-lista') && pos('fvRestablecer') < pos('fv-pedido-lista'), 'los botones están antes de la lista');

  // Sin cambios: la fila de botones sigue arriba y la lista se reemplaza por la pista.
  d.order = [];
  const vacio = ctx.pedidoHTML();
  const tarjetaVacia = vacio.slice(vacio.indexOf('<section class="fv-card fv-pedido">'), vacio.indexOf('</section>', vacio.indexOf('<section class="fv-card fv-pedido">')));
  assert.equal((tarjetaVacia.match(/data-onclick="fvEnviar\(\)"/g) || []).length, 1, 'sin cambios: un solo botón de envío');
  assert.equal(tarjetaVacia.indexOf('fv-pedido-lista'), -1, 'sin cambios no hay lista');

  // CSS: la lista tiene alto máximo y scroll propio; la tarjeta ocupa en columna.
  assert.match(plantillaCss, /\.fv-root \.fv-pedido-lista\{[^}]*max-height:[^;]+;[^}]*overflow:auto/, 'la lista tiene alto máximo y scroll');
  assert.match(plantillaCss, /\.fv-root \.fv-pedido\{display:flex;flex-direction:column/, 'la tarjeta se ordena en columna');
  assert.match(plantillaCss, /@media \(max-width: ?899\.98px\)\{[\s\S]*?\.fv-root \.fv-pedido\{display:none;\}/, 'en el teléfono la tarjeta sigue oculta (la barra de cola)');

  // ---------- 4. Color y tamaño de la vista previa ----------
  // FV28: el fantasma naranja se retiró (Jimbo pidió el estilo de ficha); la
  // variable --fv-prev y las clases fv-prev-ghost ya no existen.
  assert.doesNotMatch(plantillaCss, /--fv-prev\b|fv-prev-ghost/, 'FV28 · sin el naranja de FV27');
  assert.match(plantillaCss, /\.fv-root \.fv-prev-prof\.fv-prev-ficha\{display:grid/, 'FV28 · la vista previa de variante usa la ficha de Config. rápida');

  // ---------- 5. La variante lleva su atributo de vista previa en el menú ----------
  const html2 = PES5_PLANTILLA.selectorAlineacionHTML({
    catalogo: catalogo, codigos: [], siglas: [], esqSel: ESQ_IDX,
    esc: (v) => String(v), escA: (v) => String(v), icono: '',
    acciones: { esquema: 'data-onclick="a()"', volver: 'data-onclick="b()"', variante: 'data-onclick="c(this)"' },
    prevVariante: (e, i) => ' data-fvprev="variante|' + e + '|' + i + '"',
  });
  assert.ok(html2.indexOf('data-fvprev="variante|' + ESQ_IDX + '|0"') >= 0, 'cada variante del menú lleva su vista previa');
  const sinPrev = PES5_PLANTILLA.selectorAlineacionHTML({
    catalogo: catalogo, codigos: [], siglas: [], esqSel: ESQ_IDX, esc: (v) => String(v), escA: (v) => String(v), icono: '',
    acciones: { esquema: 'data-onclick="a()"', volver: 'data-onclick="b()"', variante: 'data-onclick="c(this)"' },
  });
  assert.equal(sinPrev.indexOf('data-fvprev'), -1, 'sin la opción, el selector queda igual que antes');

  console.log('FV27 · vista previa de variante (solo los que se mueven, sin escribir, mismo cálculo) · FLIP al aplicar variante y Config. rápida (apagado con reduced-motion) · Pedido en orden con un solo par de botones y lista con scroll');
})().catch((e) => { console.error(e); process.exit(1); });
