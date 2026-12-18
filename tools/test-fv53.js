/* FV53 — Formación en vivo:
   1. icono de alerta Lucide (sin relleno, tamaño fijo) y párrafo sin repetir el título;
   2. la marca vieja comparte UNA clase y variables en Alineación, configuración
      individual y Config. rápida, en todas las vistas;
   3. las flechas del jugador que se mueve salen en su ficha dorada (destino),
      no en el punto viejo translúcido;
   4. «Presión» y «Solo defensa» dibujan también las flechas de #4 y #8, que no
      se mueven, y el resumen cuenta lo mismo que el plan;
   5. si ataque y defensa apuntan casi igual, se separan en paralelo con lados
      distintos (var --fv-lado).

   Carga bloques reales de formacion-vivo.js y la regla medida real.
   node tools/test-fv53.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
const reglaRapida = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pes5', 'pes5-rapida.json'), 'utf8'));

function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  assert.ok(a >= 0, 'existe ' + desde);
  const b = hasta ? vivo.indexOf(hasta, a + desde.length) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + desde);
  return vivo.slice(a, hasta ? b : b + 3);
}

/* ---------- 1. icono de alerta y párrafo ---------- */
{
  const hIcono = vivo.match(/const ICONO = \{[\s\S]*?\n\};/);
  assert.ok(hIcono, 'existe la tabla ICONO');
  const alerta = hIcono[0].match(/alerta:\s*'([^']+)'/);
  assert.ok(alerta, 'existe ICONO.alerta');
  assert.match(alerta[1], /^<svg[^>]*viewBox="0 0 24 24"/, 'FV53 · alerta es SVG Lucide 24x24');
  assert.doesNotMatch(alerta[1], /\bfill=/, 'FV53 · el icono de alerta no lleva relleno inline');
  assert.match(css, /\.fv-root \.fv-aviso-vivo-box h3\{[^}]*white-space:nowrap;/, 'FV53 · el título del aviso queda en una línea');
  assert.match(css, /\.fv-root \.fv-aviso-vivo-box h3 svg\{[^}]*width:20px;height:20px;fill:none;stroke:currentColor;[^}]*stroke-width:2/,
    'FV53 · icono de alerta con trazo, sin relleno y tamaño fijo de 20 px');
  const aviso = bloque('function avisoVivoHTML(', '/* «Abrir en vivo»');
  assert.match(aviso, /<h3 id="fv-aviso-vivo-t">' \+ ICONO\.alerta \+ 'Tu equipo está jugando en vivo<\/h3>/,
    'FV53 · el título y el icono van en el mismo h3');
  const p = aviso.match(/<p id="fv-aviso-vivo-d">([^<]+)<\/p>/);
  assert.ok(p, 'existe el párrafo del aviso');
  assert.doesNotMatch(p[1], /Tu equipo está jugando en vivo/, 'FV53 · el párrafo no repite el título');
  assert.match(p[1], /Los cambios de la formación por defecto no se aplican a este partido\./,
    'FV53 · el párrafo conserva la explicación');
}

/* ---------- contexto vm común: previa, puntos, flechas ---------- */
function crearCtx(extra){
  const D = {
    prev: null, capa: 'estado', sel: null, menu: null, indSlot: null, cmp: null,
    flechaMarca: null, mio: null, rival: null, bando: 'local',
  };
  const ctx = {
    console, JSON, Map, Set, Number, String, Math, Object, Array, Boolean, Promise, Error, Infinity,
    D, PES5_PLANTILLA,
    SIGLA_LINEA: { PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def', DLI: 'mid', DLD: 'mid', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid', EI: 'att', ED: 'att', SD: 'att', DC: 'att' },
    FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
    FLECHA_TXT: {}, NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'], ABC: ['A', 'B', 'C'],
    esProgramado: () => false, esDefecto: () => false, enPartido: () => false,
    esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
    num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
    jugadorDe: (m, i) => ({ id: 'r' + i, dorsal: String(i + 1), name: 'Jugador ' + i }),
    dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
    nombreDe: (m, i) => 'Jugador ' + i,
    util: () => ({ pctX: (x) => x, pctY: (_x, y) => y }),
    condMini: (c, pos, _sem, casilla) => c == null ? '' : '<span class="fv-dotcond c' + c + '" data-fvcond="' + casilla + '" style="' + pos + '"></span>',
    condDesconocidaHTML: () => '<span class="fv-dotcond fv-cond-desconocida"></span>',
    flechaHTML: (dx, dy, color, diam) => PES5_PLANTILLA.flechaVectorHTML(dx, dy, color, diam),
    ...(extra || {}),
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  return ctx;
}
const BLOQUES_PREVIA = [
  bloque('function previewSlot(', 'function puntosCanchaHTML('),
  bloque('function puntosCanchaHTML(', 'function canchaHTML('),
  bloque('function previewCapaHTML(', 'function refrescarCancha('),
].join('\n');
function modelo(overrides){
  const slots = [];
  for (let i = 0; i < 11; i++){
    slots.push(Object.assign({
      x: 10 + i * 3, y: 20 + i * 2, prof: 10 + i * 3, lat: 40 + i, pos: i === 0 ? 'PT' : 'CC',
      codigo: 1, flechas: i === 6 ? ['arriba'] : [], act: i === 8 ? 2 : (i === 6 ? 1 : 0), mark: 0, rival: null,
    }, overrides && overrides[i] ? overrides[i] : {}));
  }
  const cond = new Array(32).fill(null);
  cond[1] = 0; cond[2] = 2; cond[6] = 1; cond[8] = 3;
  const sem = new Array(32).fill(null);
  return { slots: slots, orden: slots.map((_, i) => i), cond: cond, sem: sem, aj: {} };
}

/* ---------- 2. marca vieja compartida en Alineación, individual y Config. rápida ---------- */
{
  const ctx = crearCtx();
  vm.createContext(ctx);
  vm.runInContext(BLOQUES_PREVIA + '\nthis.api={previewSlot,claseFichaPrevia,flechasMismaDireccion,previaFlechaCandidata,puntosCanchaHTML,previewCapaHTML};', ctx);
  const A = ctx.api;
  const m = modelo();
  ctx.D.mio = m;
  // Variante que mueve 1 y 2; el resto queda en su sitio.
  const puntos = m.slots.map((s, i) => ({
    casilla: i, x: i === 1 ? 22 : (i === 2 ? 33 : s.x), y: i === 1 ? 25 : s.y,
    dorsal: String(i + 1), pos: s.pos, flechas: s.flechas.slice(), act: s.act,
    cond: m.cond[i], sem: null,
  }));
  const vistas = ['pos', 'ataque', 'defensa', 'estado'];
  for (const menu of ['alineacion', 'individual']){
    ctx.D.menu = menu;
    ctx.D.indSlot = menu === 'individual' ? 1 : null;
    ctx.D.prev = { tipo: 'variante', puntos: puntos };
    for (const capa of vistas){
      ctx.D.capa = capa;
      const html = A.puntosCanchaHTML(m, { vertical: false });
      const dims = (html.match(/is-dim-prev/g) || []).length;
      assert.equal(dims, 2, 'FV53 · ' + menu + '/' + capa + ': solo los 2 que se mueven llevan la marca vieja compartida');
      assert.match(html, /class="ep-pitch-dot[^"]*is-dim-prev[^"]*"[^>]*data-slot="1"/, 'FV53 · ' + menu + '/' + capa + ': la casilla 1 (movida) es translúcida');
      assert.doesNotMatch(html, /data-slot="0"[^>]*>[^<]*<\/button>.*is-dim-prev/, 'FV53 · el portero que no se mueve queda normal');
    }
  }
  // En estado, la marca de condición del que se mueve pasa a la ficha (no se duplica en el punto viejo).
  ctx.D.menu = 'alineacion'; ctx.D.capa = 'estado';
  ctx.D.prev = { tipo: 'variante', puntos: puntos };
  // Vista Intercambiar: la marca vieja compartida sigue igual.
  ctx.D.modoIntercambio = { casilla: 1 };
  assert.equal((A.puntosCanchaHTML(m, { vertical: false }).match(/is-dim-prev/g) || []).length, 2,
    'FV53 · vista Intercambiar: solo los que se mueven llevan la marca vieja compartida');
  ctx.D.modoIntercambio = null;
  const dotsEstado = A.puntosCanchaHTML(m, { vertical: false });
  const btn1 = (dotsEstado.match(/<button[^>]*data-slot="1"[^>]*>[\s\S]*?<\/button>(<span class="fv-dotcond[^>]*>[\s\S]*?<\/span>)?/) || [])[0] || '';
  assert.doesNotMatch(btn1, /fv-dotcond/, 'FV53 · el punto viejo no lleva la flecha de estado: ya va en la ficha dorada');
  assert.match(A.previewCapaHTML(m, false), /fv-prev-prof fv-prev-ficha[^>]*>.*?fv-prev-num">2[\s\S]*?fv-dotcond c0/, 'FV53 · la ficha del destino lleva la condición');

  // Config. rápida: plan con un jugador que cambia de profundidad (2) y otro que no (3).
  ctx.D.menu = 'rapida'; ctx.D.capa = 'ataque';
  ctx.D.prev = { tipo: 'rapida', plan: { id: 'p1', nombre: 'Prueba', profundidad: { 2: 33 }, actitud: { 2: 1 }, flechas: { 2: ['arriba'] } } };
  const dotsR = A.puntosCanchaHTML(m, { vertical: false });
  assert.equal((dotsR.match(/is-dim-prev/g) || []).length, 1, 'FV53 · Config. rápida usa la MISMA clase vieja solo en quien se mueve');
  assert.match(dotsR, /is-dim-prev[^>]*data-slot="2"/, 'FV53 · el que cambia de profundidad lleva la marca vieja');
  assert.doesNotMatch(dotsR, /is-dim-prev[^>]*data-slot="3"/, 'FV53 · el que no se mueve queda opaco');

  // Un solo estilo compartido en CSS, sin copias por vista.
  assert.match(css, /\.fv-root\{--fv-viejo-fondo:rgba\([^)]+\);--fv-viejo-borde:rgba\([^)]+\);\s*--fv-viejo-tinta:rgba\([^)]+\);\}/,
    'FV53 · un único juego de variables para la marca vieja');
  assert.match(css, /\.fv-root \.ep-pitch-dot\.is-dim-prev,\n\.fv-root \.ep-pitch-dot\.gk\.is-dim-prev\{background:var\(--fv-viejo-fondo\)/,
    'FV53 · una sola clase compartida pinta la marca vieja en todas las vistas');
  assert.doesNotMatch(css, /\.is-dim-prev\{[^}]*opacity:\.[0-9]/, 'FV53 · la marca vieja ya no es un atenuado que cambia de tono');
}

/* ---------- 3. flechas y marcas en la ficha dorada del destino ---------- */
{
  const ctx = crearCtx();
  vm.createContext(ctx);
  vm.runInContext(BLOQUES_PREVIA + '\nthis.api={previewSlot,claseFichaPrevia,flechasMismaDireccion,previaFlechaCandidata,puntosCanchaHTML,previewCapaHTML};', ctx);
  const A = ctx.api;
  const m = modelo();
  ctx.D.mio = m;
  ctx.D.menu = 'rapida'; ctx.D.capa = 'ataque';
  ctx.D.prev = { tipo: 'rapida', plan: { id: 'p1', nombre: 'Prueba', profundidad: { 2: 35 },
    actitud: { 2: 1 }, flechas: { 2: ['arriba'] } } };
  const html = A.previewCapaHTML(m, false);
  // El jugador 2 termina en x=35, y=24 (misma y).
  assert.match(html, /class="fv-prev-prof fv-prev-ficha" style="left:35%;top:24%"/, 'FV53 · la ficha dorada del que se mueve está en el destino');
  const ovs = html.match(/<span class="fv-ov"[^>]*data-slot="2"[^>]*>/g) || [];
  assert.equal(ovs.length, 2, 'FV53 · la defensa (azul) y el ataque (dorado) del que se mueve se dibujan');
  for (const o of ovs) assert.match(o, /left:35%;top:24%/, 'FV53 · flechas del que se mueve en la posición de la ficha dorada');
  assert.doesNotMatch(html, /style="left:16%;top:24%"/, 'FV53 · no quedan flechas en el punto viejo');
  // Posición: la sigla base también sigue a la ficha dorada vía puntoCapaPrevio.
  assert.equal(typeof A.previewSlot(m, 2).mueve, 'boolean');
  assert.equal(A.previewSlot(m, 2).mueve, true, 'FV53 · previewSlot detecta el movimiento');
  // Marcas del jugador (intercambio) pasan a la ficha dorada.
  ctx.D.cmp = { tipo: 'intercambio', a: 2, b: 5 };
  ctx.D.sel = 2;
  assert.doesNotMatch(A.claseFichaPrevia(m, 2, A.previewSlot(m, 2)), /fv-intercambio-(sel|destino)/, 'FV54B · la ficha dorada no usa clases naranjas de intercambio');
  assert.match(A.claseFichaPrevia(m, 2, A.previewSlot(m, 2)), /me sel-vivo/, 'FV53/FV54B · la marca de elegido usa el parpadeo normal en la ficha dorada');
}

/* ---------- 3b. puntoCapaPrevio / posicionCapaPrevia siguen al destino ---------- */
{
  const ctx = crearCtx();
  vm.createContext(ctx);
  vm.runInContext(BLOQUES_PREVIA + '\n' + [
    bloque('function puntoCapaPrevio(', 'function posicionCapaPrevia('),
    bloque('function posicionCapaPrevia(', 'function capaInteriorHTML('),
  ].join('\n') + '\nthis.api={puntoCapaPrevio,posicionCapaPrevia};', ctx);
  const A = ctx.api;
  const m = modelo();
  ctx.D.mio = m;
  ctx.D.prev = { tipo: 'rapida', plan: { id: 'p1', nombre: 'Prueba', profundidad: { 2: 35 }, actitud: { 2: 1 }, flechas: { 2: ['arriba'] } } };
  const p = A.puntoCapaPrevio(m, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(p)), { x: 35, y: 24 }, 'FV53 · la capa base (posición/ataque/defensa) del que se mueve va al destino');
  const q = A.puntoCapaPrevio(m, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(q)), { x: 19, y: 26 }, 'FV53 · el que no se mueve se queda en su punto');
  ctx.D.prev = { tipo: 'variante', puntos: m.slots.map((s, i) => ({ casilla: i, x: i === 1 ? 39 : s.x, y: s.y, pos: 'CM' })) };
  assert.deepEqual(JSON.parse(JSON.stringify(A.puntoCapaPrevio(m, 1))), { x: 39, y: 22 }, 'FV53 · variante: la capa base también va al destino');
  assert.equal(A.posicionCapaPrevia(m, 1), 'CM', 'FV53 · la posición visible de la variante es la nueva');
}

/* ---------- 4. «Presión» y «Solo defensa»: flechas de #4 y #8 que NO se mueven ---------- */
let apiRegla;
(async function(){
  const inicioRegla = vivo.indexOf('let REGLA_RAPIDA =');
  const finRegla = vivo.indexOf('\nconst TEXTO_MOMENTO', inicioRegla);
  assert.ok(inicioRegla >= 0 && finRegla > inicioRegla, 'FV53 · existe el bloque de la regla rápida');
  const ctxR = {
    console, JSON, Map, Set, Number, String, Math, Object, Array, Promise, Error, Infinity,
    FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE), PES5_PLANTILLA,
    SIGLA_LINEA: { PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def', DLI: 'mid', DLD: 'mid', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid', EI: 'att', ED: 'att', SD: 'att', DC: 'att' },
    fetch: async () => ({ ok: true, json: async () => reglaRapida }),
    esc: (v) => String(v == null ? '' : v), RAPIDA_ERROR: false,
    NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'], ABC: ['A', 'B', 'C'],
  };
  ctxR.window = ctxR; ctxR.globalThis = ctxR;
  vm.createContext(ctxR);
  vm.runInContext(vivo.slice(inicioRegla, finRegla)
    + '\n' + bloque('function rapidaResumenInterior(', 'function rapidaPresetActivo(')
    + '\nthis.cargar=cargarConfiguracionRapida; this.regla=reglaRapidaDe; this.completa=reglaRapidaCompleta;'
    + ' this.preset=presetParaFormacion; this.resumen=rapidaResumenInterior; this.opciones=function(){return PRESETS;};', ctxR);
  await ctxR.cargar();
  const opciones = ctxR.opciones();
  const presion = opciones.find((o) => o.id === 'presion');
  const defensa = opciones.find((o) => o.id === 'solo-defensa');
  assert.ok(presion && defensa, 'FV53 · la regla trae Presión y Solo defensa');
  // Malvinas 4-3-3 con los dos laterales/centrales #4 (Mateo Ibarra) y #8
  // (Fernando Arce) en casillas 3 y 4 con CT (no mueven en estos preajustes).
  const profs = [1, 8, 7, 9, 10, 26, 29, 29, 34, 34, 45];
  const lats = [null, 69, 53, 32, 85, 61, 42, 26, 73, 32, 53];
  const pos = ['PT', 'CT', 'CT', 'CT', 'CT', 'CC', 'CC', 'CC', 'ED', 'EI', 'DC'];
  const flechasBase = [[], [], [], [], [], [], ['arriba'], ['arriba'], ['arriba'], ['arriba'], ['arriba']];
  const acts = [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2];
  const m = {
    aj: {}, orden: Array.from({ length: 32 }, (_, i) => i),
    slots: pos.map((p, i) => ({ x: profs[i], y: 24, prof: profs[i], lat: lats[i], pos: p, codigo: 7, flechas: flechasBase[i].slice(), act: acts[i], mark: 0, rival: null })),
    cond: new Array(32).fill(null), sem: new Array(32).fill(null),
  };
  assert.equal(ctxR.regla(m), '4-3-3 C-5', 'FV53 · la alineación de Malvinas (4 CT) cae en la variante cercana 4-3-3 C-5');
  for (const [op, nombre] of [[presion, 'Presión'], [defensa, 'Solo defensa']]){
    const comp = ctxR.completa(m, op);
    assert.ok(comp, 'FV53 · hay plan completo para ' + nombre);
    // #4 y #8 no se mueven (no cambia su profundidad).
    assert.equal(comp.profundidad[3], undefined, 'FV53 · ' + nombre + ': #4 no se mueve');
    assert.equal(comp.profundidad[4], undefined, 'FV53 · ' + nombre + ': #8 no se mueve');
    assert.ok(comp.actitud[3] != null && comp.actitud[4] != null,
      'FV53 · ' + nombre + ': la actitud defensiva de #4 y #8 existe (flecha azul)');
    if (nombre === 'Solo defensa'){
      assert.deepEqual(Array.from(comp.flechas[3] || []), ['abajo'], 'FV53 · Solo defensa: #4 recibe flecha de ataque');
      assert.deepEqual(Array.from(comp.flechas[4] || []), ['abajo'], 'FV53 · Solo defensa: #8 recibe flecha de ataque');
    }
    const pre = ctxR.preset(m, op);
    // El resumen cuenta exactamente las diferencias que devuelve presetParaFormacion.
    const nProf = Object.keys(pre.profundidad || {}).length;
    const nFl = Object.keys(pre.flechas || {}).length;
    const nAct = Object.keys(pre.actitud || {}).length;
    assert.equal(nProf, pos.filter((_, i) => comp.profundidad[i] != null && Math.abs(comp.profundidad[i] - profs[i]) >= 0.5).length,
      'FV53 · ' + nombre + ': el resumen de posiciones coincide con el plan aplicado');
    assert.ok(Object.keys(comp.actitud).length >= 10, 'FV53 · ' + nombre + ': la previa completa dibuja la actitud de todos');
    if (nombre === 'Presión'){
      assert.ok(nProf > 0 && nAct > 0, 'FV53 · Presión cambia posiciones y actitudes');
    }
    const resumen = ctxR.resumen(m, op);
    if (nProf) assert.match(resumen, new RegExp(nProf + (nProf === 1 ? ' jugador de posición' : ' jugadores de posición')), 'FV53 · ' + nombre + ': resumen de posiciones');
    if (nFl) assert.match(resumen, new RegExp(nFl + (nFl === 1 ? ' flecha de actitud atacante' : ' flechas de actitud atacante')), 'FV53 · ' + nombre + ': resumen de flechas');
    if (nAct) assert.match(resumen, new RegExp(nAct + (nAct === 1 ? ' actitud defensiva' : ' actitudes defensivas')), 'FV53 · ' + nombre + ': resumen de actitudes');

    // La vista previa dibuja flechas para #4 y #8 aunque no se muevan.
    const ctx = crearCtx();
    ctx.D.mio = m;
    vm.createContext(ctx);
    vm.runInContext(BLOQUES_PREVIA + '\nthis.api={previewSlot,puntosCanchaHTML,previewCapaHTML};', ctx);
    ctx.D.menu = 'rapida'; ctx.D.capa = 'ataque';
    ctx.D.prev = { tipo: 'rapida', plan: comp };
    const html = ctx.api.previewCapaHTML(m, false);
    for (const casilla of [3, 4]){
      const ov = (html.match(new RegExp('<span class="fv-ov" data-slot="' + casilla + '"[^>]*>', 'g')) || []);
      assert.ok(ov.some((o) => /color:#(?:2F7DE1|7FD3F7|FFFFFF)/i.test(html.slice(html.indexOf(o), html.indexOf(o) + 400))),
        'FV53 · ' + nombre + ': la previa dibuja la flecha defensiva del #' + (casilla === 3 ? '4' : '8'));
      if (nombre === 'Solo defensa'){
        assert.ok(ov.some((o) => /FFD45A/i.test(html.slice(html.indexOf(o), html.indexOf(o) + 400))),
          'FV53 · Solo defensa: la previa dibuja la flecha de ataque del #' + (casilla === 3 ? '4' : '8'));
      }
    }
    // #4 y #8 no se marcan como punto viejo (no se mueven).
    const dots = ctx.api.puntosCanchaHTML(m, { vertical: false });
    assert.doesNotMatch(dots, /is-dim-prev[^>]*data-slot="3"/, 'FV53 · ' + nombre + ': #4 no es punto viejo');
    assert.doesNotMatch(dots, /is-dim-prev[^>]*data-slot="4"/, 'FV53 · ' + nombre + ': #8 no es punto viejo');
    assert.match(dots, /is-dim-prev[^>]*data-slot="1"/, 'FV53 · ' + nombre + ': el que sí se mueve lleva marca vieja');
  }

  /* ---------- 5. flechas de ataque y defensa casi iguales: lados distintos ---------- */
  {
    const ctx = crearCtx();
    ctx.D.mio = m;
    vm.createContext(ctx);
    vm.runInContext(bloque('function flechasTrasClic(', 'const ESTRATEGIAS') + '\n' + BLOQUES_PREVIA + '\nthis.api={flechasMismaDireccion,previaFlechaCandidata,puntosCanchaHTML,previewCapaHTML};', ctx);
    const A = ctx.api;
    assert.equal(A.flechasMismaDireccion('abajo', 'abajo', false), true, 'FV53 · misma dirección detectada');
    assert.equal(A.flechasMismaDireccion('abajo', 'abajo-izq', false), false, 'FV53 · 45° queda fuera del umbral de ~30°');
    assert.equal(A.flechasMismaDireccion('arriba', 'abajo', false), false, 'FV53 · direcciones opuestas no se separan');
    const comp = ctxR.completa(m, defensa);
    ctx.D.menu = 'rapida'; ctx.D.capa = 'defensa';
    ctx.D.prev = { tipo: 'rapida', plan: comp };
    const html = A.previewCapaHTML(m, false);
    // El portero (#0) tiene ataque y defensa hacia el arco propio: dos lados distintos.
    const ovs = html.match(/<span class="fv-ov" data-slot="0" style="[^"]+">/g) || [];
    assert.equal(ovs.length, 2, 'FV53 · el portero dibuja sus dos flechas');
    const lados = ovs.map((o) => (o.match(/--fv-lado:([-0-9.]+)/) || [])[1]).filter(Boolean);
    assert.equal(lados.length, 2, 'FV53 · las dos flechas llevan separación perpendicular');
    assert.notEqual(lados[0], lados[1], 'FV53 · cada flecha recibe un lado distinto (no se tapan)');
    assert.ok(Math.abs(Number(lados[0]) - Number(lados[1])) >= 1, 'FV53 · la separación total supera un diámetro del punto');
    assert.match(css, /\.fv-arr\{[^}]*translateY\(calc\(var\(--fv-diam\) \* var\(--fv-lado, 0\)\)\)/, 'FV53 · el CSS aplica --fv-lado perpendicular a la dirección');
    // Config. individual: la flecha candidata naranja y la defensiva azul que
    // apuntan igual también se separan en paralelo.
    ctx.D.modoIntercambio = null;
    ctx.D.menu = 'individual'; ctx.D.indSlot = 4; ctx.D.sel = 4; ctx.D.capa = 'defensa';
    ctx.D.prev = { tipo: 'flecha', casilla: 4, dir: 'abajo' };
    assert.deepEqual(JSON.parse(JSON.stringify(A.previaFlechaCandidata(m, 4))), { dir: 'abajo' }, 'FV53 · candidata de flecha detectada');
    const hCand = A.previewCapaHTML(m, false);
    assert.match(hCand, /fv-flecha-candidata[^>]*--fv-lado:0\.62/, 'FV53 · la candidata naranja se aparta un lado');
    // Las anclas siguen dentro de la cancha (porcentajes 0..100).
    for (const o of ovs){
      const l = Number((o.match(/left:([-0-9.]+)%/) || [])[1]);
      const t = Number((o.match(/top:([-0-9.]+)%/) || [])[1]);
      assert.ok(l >= 0 && l <= 100 && t >= 0 && t <= 100, 'FV53 · las flechas separadas siguen dentro de la cancha');
    }
  }

  console.log('FV53 · alerta Lucide, punto viejo compartido en todas las vistas, flechas en la ficha dorada, Presión/Solo defensa con #4 y #8 y flechas paralelas separadas OK');
})().catch((e) => { console.error(e); process.exit(1); });
