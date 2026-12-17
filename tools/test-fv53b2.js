/* FV53B2 — Los marcadores de la formación viajan con su ficha en la animación:
   1. Al cambiar una variante con Ataque / Defensa / Posición activas, cada
      flecha (.fv-ov) de un jugador que se mueve recibe una animación de 600 ms,
      mismo easing y mismo desplazamiento inicial que su chip; las de quien no
      se mueve no se animan.
   2. La flecha de condición (.fv-dotcond) también viaja con su chip, tanto en
      vivo como en pre-match (las fichas de la previa llevan data-fvcond).
   3. Intercambio: cada marcador arranca desde el sitio del otro chip.
   4. reduced motion: no se anima nada y no se bloquea el modal.
   5. El marcado real de las capas trae data-slot / data-fvcond y el CSS ya no
      oculta la condición durante la animación.

   Carga bloques reales de formacion-vivo.js con dobles mínimos.
   node tools/test-fv53b2.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function bloque(desde, hasta){
  const a = vivo.indexOf(desde);
  assert.ok(a >= 0, 'existe ' + desde);
  const b = vivo.indexOf(hasta, a + desde.length);
  assert.ok(b > a, 'cierra ' + desde);
  return vivo.slice(a, b);
}

/* ---------- escenario de la animación (bloque FLIP real) ---------- */
const BLOQUE_ANIM = bloque('function firmaCancha(', 'function pintar(');
const PUNTOS_ANTES = new Map([
  ['0', { x: 100, y: 100 }],
  ['1', { x: 230, y: 90 }],
  ['2', { x: 260, y: 200 }],
  ['3', { x: 400, y: 300 }],
]);
const PUNTOS_NUEVOS = { 0: [100, 100], 1: [200, 100], 2: [300, 200], 3: [400, 300] };

function crearEscenario(){
  const attrs = {};
  const makeEl = (cls) => ({
    className: cls || '',
    classList: {
      set: new Set(),
      add(c){ this.set.add(c); },
      remove(c){ this.set.delete(c); },
      contains(c){ return this.set.has(c); },
    },
    setAttribute(k, v){ attrs[cls + ':' + k] = String(v); },
    removeAttribute(k){ delete attrs[cls + ':' + k]; },
    hasAttribute(k){ return Object.prototype.hasOwnProperty.call(attrs, cls + ':' + k); },
  });
  const root = makeEl('root');
  const modal = makeEl('modal');
  root.querySelector = (sel) => (sel === '.fv-modal' ? modal : null);
  const anims = [];
  const animEl = function(clase, dataset, center){
    const el = {
      className: clase,
      dataset: dataset,
      classList: { contains(c){ return clase.split(' ').indexOf(c) >= 0; } },
      getBoundingClientRect: () => ({ left: center[0] - 5, top: center[1] - 5, width: 10, height: 10 }),
      animate(frames, options){
        const anim = { frames: frames, options: options, finished: Promise.resolve(), el: el };
        anims.push(anim);
        return anim;
      },
    };
    return el;
  };
  const crearHost = (dots, markers) => ({
    classList: { add(){}, remove(){}, contains(){ return false; } },
    querySelector: (sel) => (sel === '.fv-modal' ? modal : root),
    querySelectorAll: (sel) => (String(sel).indexOf('#fv-pitch-dots') >= 0 ? dots : markers),
  });
  const ctx = {
    Map, console,
    D: { host: null },
    esVertical: () => false,
    window: { matchMedia: () => ({ matches: false }) },
  };
  vm.createContext(ctx);
  vm.runInContext(BLOQUE_ANIM + '\nthis.api = { animarPuntos: animarPuntos };', ctx);
  return { ctx, root, modal, attrs, anims, animEl, crearHost, api: ctx.api };
}

function offsetDeChip(anim){
  const m = anim.frames[0].transform.match(/calc\(-50% \+ (-?[\d.]+)px\), calc\(-50% \+ (-?[\d.]+)px\)/);
  assert.ok(m, 'el chip anima su desplazamiento inicial');
  return m[1] + 'px ' + m[2] + 'px';
}
function soltarMicrotareas(){
  return Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());
}
function crearDots(sc, clase){
  const out = {};
  Object.keys(PUNTOS_NUEVOS).forEach(function(slot){
    out[slot] = sc.animEl(clase || 'ep-pitch-dot', { slot: slot }, PUNTOS_NUEVOS[slot]);
  });
  return out;
}

(async function(){
  /* ---------- 1. variante con Ataque / Defensa / Posición activas ---------- */
  for (const capa of ['ataque', 'defensa', 'pos']){
    const sc = crearEscenario();
    const dots = crearDots(sc);
    const markers = {};
    for (const slot of ['0', '1', '2', '3']){
      // Cada jugador puede tener más de un marcador (p. ej. dos flechas en la
      // misma capa): todos los de la casilla se animan igual.
      markers[slot] = [sc.animEl('fv-ov', { slot: slot }, PUNTOS_NUEVOS[slot])];
      if (slot === '1') markers[slot].push(sc.animEl('fv-ov fv-sig', { slot: slot }, PUNTOS_NUEVOS[slot]));
    }
    const todosMarcadores = [].concat(markers['0'], markers['1'], markers['2'], markers['3']);
    sc.ctx.D.host = sc.crearHost(Object.values(dots), todosMarcadores);
    sc.api.animarPuntos(PUNTOS_ANTES, { bloquear: true });
    assert.equal(sc.root.classList.contains('fv-animando-puntos'), true, 'FV53B2 · ' + capa + ': mantiene la clase de animación');
    assert.equal(sc.modal.hasAttribute('inert'), true, 'FV53B2 · ' + capa + ': mantiene el bloqueo inert');
    assert.equal(sc.attrs['modal:aria-busy'], 'true', 'FV53B2 · ' + capa + ': mantiene aria-busy');
    const animDots = {};
    sc.anims.forEach(function(a){
      if (a.el.className === 'ep-pitch-dot') animDots[a.el.dataset.slot] = a;
    });
    assert.deepEqual(Object.keys(animDots).sort(), ['1', '2'], 'FV53B2 · ' + capa + ': solo los chips que se mueven animan');
    assert.equal(animDots['1'].options.duration, 600, 'FV53B2 · ' + capa + ': chip de la casilla 1 dura 600 ms');
    assert.equal(animDots['2'].options.duration, 600, 'FV53B2 · ' + capa + ': chip de la casilla 2 dura 600 ms');
    // Marcadores de 0 y 3 (no se mueven): no animan.
    ['0', '3'].forEach(function(slot){
      markers[slot].forEach(function(el){
        assert.equal(sc.anims.some((a) => a.el === el), false,
          'FV53B2 · ' + capa + ': el marcador del jugador quieto (' + slot + ') no anima');
      });
    });
    // Marcadores de 1 y 2: misma duración, mismo easing y mismo offset que su chip.
    ['1', '2'].forEach(function(slot){
      markers[slot].forEach(function(el, k){
        const anim = sc.anims.find((a) => a.el === el);
        assert.ok(anim, 'FV53B2 · ' + capa + ': el marcador ' + k + ' del jugador movido (' + slot + ') anima');
        assert.equal(anim.options.duration, animDots[slot].options.duration,
          'FV53B2 · ' + capa + ': el marcador dura lo mismo que su chip (' + slot + ')');
        assert.equal(anim.options.easing, animDots[slot].options.easing,
          'FV53B2 · ' + capa + ': el marcador usa el mismo easing que su chip (' + slot + ')');
        assert.equal(anim.frames[0].translate, offsetDeChip(animDots[slot]),
          'FV53B2 · ' + capa + ': el marcador arranca en el mismo offset que su chip (' + slot + ')');
        assert.equal(anim.frames[1].translate, '0px 0px',
          'FV53B2 · ' + capa + ': el marcador termina en su destino (' + slot + ')');
      });
    });
    await soltarMicrotareas();
    assert.equal(sc.root.classList.contains('fv-animando-puntos'), false, 'FV53B2 · ' + capa + ': libera la clase al terminar');
    assert.equal(sc.modal.hasAttribute('inert'), false, 'FV53B2 · ' + capa + ': libera inert al terminar');
  }

  /* ---------- 2. flecha de condición (en vivo y pre-match) ---------- */
  {
    const sc = crearEscenario();
    const dots = crearDots(sc);
    const conds = {};
    for (const slot of ['0', '1', '2', '3']){
      conds[slot] = sc.animEl('fv-dotcond c0', { fvcond: slot }, PUNTOS_NUEVOS[slot]);
    }
    sc.ctx.D.host = sc.crearHost(Object.values(dots), Object.values(conds));
    sc.api.animarPuntos(PUNTOS_ANTES, { bloquear: true });
    const animDot1 = sc.anims.find((a) => a.el === dots['1']);
    const animDot2 = sc.anims.find((a) => a.el === dots['2']);
    ['1', '2'].forEach(function(slot){
      const anim = sc.anims.find((a) => a.el === conds[slot]);
      assert.ok(anim, 'FV53B2 · condición: el marcador del jugador movido (' + slot + ') anima');
      assert.equal(anim.options.duration, 600, 'FV53B2 · condición: dura 600 ms');
      assert.equal(anim.options.easing, 'cubic-bezier(.22,.61,.36,1)', 'FV53B2 · condición: mismo easing');
      assert.equal(anim.frames[0].translate, offsetDeChip(slot === '1' ? animDot1 : animDot2),
        'FV53B2 · condición: arranca en el mismo offset que su chip (' + slot + ')');
      assert.equal(anim.frames[1].translate, '0px 0px', 'FV53B2 · condición: termina en su destino');
    });
    ['0', '3'].forEach(function(slot){
      assert.equal(sc.anims.some((a) => a.el === conds[slot]), false,
        'FV53B2 · condición: el marcador del jugador quieto (' + slot + ') no anima');
    });
    await soltarMicrotareas();
  }

  /* ---------- 3. intercambio: cada marcador parte del otro chip ---------- */
  {
    const sc = crearEscenario();
    const dot1 = sc.animEl('ep-pitch-dot', { slot: '1' }, [100, 100]);
    const dot2 = sc.animEl('ep-pitch-dot', { slot: '2' }, [200, 100]);
    const ov1 = sc.animEl('fv-ov', { slot: '1' }, [100, 100]);
    const ov2 = sc.animEl('fv-ov', { slot: '2' }, [200, 100]);
    sc.ctx.D.host = sc.crearHost([dot1, dot2], [ov1, ov2]);
    const antesSwap = new Map([['1', { x: 100, y: 100 }], ['2', { x: 200, y: 100 }]]);
    sc.api.animarPuntos(antesSwap, { bloquear: true, intercambio: { a: 1, b: 2 } });
    const d1 = sc.anims.find((a) => a.el === dot1);
    const d2 = sc.anims.find((a) => a.el === dot2);
    const m1 = sc.anims.find((a) => a.el === ov1);
    const m2 = sc.anims.find((a) => a.el === ov2);
    assert.ok(d1 && d2 && m1 && m2, 'FV53B2 · intercambio: animan los dos chips y sus marcadores');
    assert.equal(m1.frames[0].translate, offsetDeChip(d1), 'FV53B2 · intercambio: marcador 1 sigue el offset de su chip');
    assert.equal(m2.frames[0].translate, offsetDeChip(d2), 'FV53B2 · intercambio: marcador 2 sigue el offset de su chip');
    assert.match(m1.frames[0].translate, /^100\.0px /, 'FV53B2 · intercambio: marcador 1 arranca en el sitio del chip 2');
    assert.match(m2.frames[0].translate, /^-100\.0px /, 'FV53B2 · intercambio: marcador 2 arranca en el sitio del chip 1');
    await soltarMicrotareas();
  }

  /* ---------- 4. reduced motion: nada anima ni bloquea ---------- */
  {
    const sc = crearEscenario();
    sc.ctx.window.matchMedia = () => ({ matches: true });
    const dots = crearDots(sc);
    const ov1 = sc.animEl('fv-ov', { slot: '1' }, PUNTOS_NUEVOS[1]);
    const cond1 = sc.animEl('fv-dotcond c0', { fvcond: '1' }, PUNTOS_NUEVOS[1]);
    sc.ctx.D.host = sc.crearHost(Object.values(dots), [ov1, cond1]);
    sc.api.animarPuntos(PUNTOS_ANTES, { bloquear: true });
    assert.equal(sc.anims.length, 0, 'FV53B2 · movimiento reducido: ni chips ni marcadores animan');
    assert.equal(sc.root.classList.contains('fv-animando-puntos'), false, 'FV53B2 · movimiento reducido: sin clase de animación');
    assert.equal(sc.modal.hasAttribute('inert'), false, 'FV53B2 · movimiento reducido: no bloquea el modal');
  }

  /* ---------- 5. marcado real de capas y condición ---------- */
  {
    const CODIGO = [
      bloque('function flechasTrasClic(', 'const ESTRATEGIAS'),
      bloque('function previewSlot(', 'function puntosCanchaHTML('),
      bloque('function puntosCanchaHTML(', 'function canchaHTML('),
      bloque('function capaOcultaPorPrevia(', 'function previewCapaHTML('),
      bloque('function previewCapaHTML(', 'function refrescarCancha('),
    ].join('\n');
    const D = { prev: null, capa: 'estado', sel: null, menu: 'alineacion', indSlot: null, cmp: null,
      flechaMarca: null, mio: null, rival: null, bando: 'local' };
    const ctx = {
      console, JSON, Map, Set, Number, String, Math, Object, Array, Boolean, Promise, Error, Infinity,
      D, PES5_PLANTILLA,
      SIGLA_LINEA: { PT: 'gk', CT: 'def', LIB: 'def', CC: 'mid', DC: 'att' },
      SIGLA_MARCAJE: ['MR', 'ZN', 'HN', 'HA'],
      FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
      FLECHA_TXT: {}, NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'], ABC: ['A', 'B', 'C'],
      __programado: false,
      esProgramado: () => ctx.__programado,
      esDefecto: () => false, enPartido: () => false,
      esc: (v) => String(v == null ? '' : v), escA: (v) => String(v == null ? '' : v),
      num: (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
      jugadorDe: (m, i) => ({ id: 'r' + i, dorsal: String(i + 1), name: 'Jugador ' + i }),
      dorsalTexto: (j) => (j && j.dorsal != null ? String(j.dorsal) : ''),
      nombreDe: (m, i) => 'Jugador ' + i,
      util: () => ({ pctX: (x) => x, pctY: (_x, y) => y }),
      condMini: (c, pos, _sem, casilla) => c == null ? ''
        : '<span class="fv-dotcond c' + c + '"' + (casilla != null ? ' data-fvcond="' + casilla + '"' : '') + ' style="' + pos + '"></span>',
      condDesconocidaHTML: (pos, casilla) => '<span class="fv-dotcond fv-cond-desconocida"'
        + (casilla != null ? ' data-fvcond="' + casilla + '"' : '') + ' style="' + pos + '"></span>',
      flechaHTML: (dx, dy, color, diam) => PES5_PLANTILLA.flechaVectorHTML(dx, dy, color, diam),
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    vm.runInContext(CODIGO + '\nthis.api = { previewCapaHTML, capaInteriorHTML, puntoCapaPrevio, posicionCapaPrevia };', ctx);
    const A = ctx.api;
    const slots = [];
    for (let i = 0; i < 11; i++){
      slots.push({ x: 10 + i * 3, y: 20 + i * 2, prof: 10 + i * 3, lat: 40 + i, pos: i === 0 ? 'PT' : 'CC',
        codigo: 1, flechas: i === 0 || i === 1 ? ['arriba'] : (i === 2 ? ['abajo'] : []), act: i === 2 ? 2 : 0, mark: 0, rival: null });
    }
    const cond = new Array(32).fill(null);
    cond[0] = 0; cond[1] = 0; cond[2] = 2;
    const m = { slots: slots, orden: slots.map((_, i) => i), cond: cond, sem: new Array(32).fill(null), aj: {} };
    D.mio = m;
    // Variante que mueve las casillas 1 y 2; las demás quedan quietas.
    const puntos = m.slots.map((s, i) => ({
      casilla: i, x: i === 1 ? 22 : (i === 2 ? 33 : s.x), y: i === 1 ? 25 : s.y,
      dorsal: String(i + 1), pos: s.pos, flechas: s.flechas.slice(), act: s.act,
      cond: cond[i], sem: null,
    }));
    D.prev = { tipo: 'variante', puntos: puntos };

    // En vivo: la condición de la ficha lleva data-fvcond con su casilla.
    ctx.__programado = false;
    const htmlVivo = A.previewCapaHTML(m, false);
    assert.match(htmlVivo, /<span class="fv-dotcond c0" data-fvcond="1" style="left:22%;top:25%"/,
      'FV53B2 · en vivo: la condición de la ficha movida lleva data-fvcond="1"');
    assert.match(htmlVivo, /<span class="fv-dotcond c2" data-fvcond="2" style="left:33%;top:24%"/,
      'FV53B2 · en vivo: la condición de la ficha movida lleva data-fvcond="2"');
    // Pre-match (programado): el chip de condición desconocida también lleva su casilla.
    ctx.__programado = true;
    const htmlProg = A.previewCapaHTML(m, false);
    assert.match(htmlProg, /<span class="fv-dotcond fv-cond-desconocida" data-fvcond="1" style="left:22%;top:25%"/,
      'FV53B2 · pre-match: la incógnita de la ficha movida lleva data-fvcond="1"');
    assert.match(htmlProg, /<span class="fv-dotcond fv-cond-desconocida" data-fvcond="2" style="left:33%;top:24%"/,
      'FV53B2 · pre-match: la incógnita de la ficha movida lleva data-fvcond="2"');
    ctx.__programado = false;

    // Las tres capas activas dibujan sus marcadores con data-slot (el selector
    // que anima animarPuntos).
    for (const capa of ['ataque', 'defensa', 'pos']){
      D.capa = capa;
      const capaHtml = A.capaInteriorHTML(m, false);
      assert.match(capaHtml, /<span class="fv-ov[^"]*" data-slot="1"/,
        'FV53B2 · ' + capa + ': la flecha/marca del jugador movido (1) lleva data-slot');
      assert.match(capaHtml, /<span class="fv-ov[^"]*" data-slot="2"/,
        'FV53B2 · ' + capa + ': la flecha/marca del jugador movido (2) lleva data-slot');
      assert.match(capaHtml, /<span class="fv-ov[^"]*" data-slot="0"/,
        'FV53B2 · ' + capa + ': el marcador del jugador quieto (0) también lleva data-slot');
    }
    // Sigla del líbero en la capa Posición (fuera del punto): también es .fv-ov
    // con data-slot y viaja con su ficha.
    m.aj = { sistema: 1, libero: 2 };
    D.capa = 'pos';
    const htmlLib = A.capaInteriorHTML(m, false);
    assert.match(htmlLib, /<span class="fv-ov fv-sig[^"]*" data-slot="2"[^>]*>LIB<\/span>/,
      'FV53B2 · la sigla LIB de la capa Posición lleva data-slot y viaja con su ficha');
    assert.match(htmlLib, /<span class="fv-ov[^"]*" data-slot="1"/,
      'FV53B2 · la sigla de posición del jugador movido (1) lleva data-slot');
  }

  /* ---------- 6. CSS: la condición ya no se oculta durante la animación ---------- */
  assert.match(css, /\.fv-root\.fv-animando-puntos \.fv-capa \.fv-prev-prof\{visibility:hidden;\}/,
    'FV53B2 · la ficha dorada de la previa sigue oculta durante la animación');
  assert.doesNotMatch(css, /\.fv-root\.fv-animando-puntos \.fv-capa \.fv-dotcond\{visibility:hidden/,
    'FV53B2 · la flecha de condición ya no se esconde: viaja con su ficha');

  console.log('FV53B2 · flechas de capa y condición viajan con su chip en la animación (600 ms, mismo easing y offset), quietos no animan, reduced motion sin animación y bloqueo FV52 conservado OK');
})().catch(function(e){ console.error(e); process.exit(1); });
