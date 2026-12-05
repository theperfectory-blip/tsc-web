/* FV22 — pruebas de node de los dos arreglos de la tarea:
   1. Config. rápida cae a la variante más cercana del mismo esquema cuando los
      laterales del juego no coinciden exactamente con la firma medida.
   2. El intercambio tocando dos círculos de la cancha arma un solo cambio en la
      cola, se deshace y respeta la regla del arquero con el partido empezado.

   Usa lecturas reales guardadas del puente (docs/reportes/FV10/leer_*.json),
   así reproduce el caso que vio Jimbo sin abrir el juego. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
const regla = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pes5', 'pes5-rapida.json'), 'utf8'));

/* ---------- 1. Config. rápida ---------- */

const inicioRegla = vivo.indexOf('let REGLA_RAPIDA =');
const finRegla = vivo.indexOf('\nconst TEXTO_MOMENTO', inicioRegla);
assert.ok(inicioRegla >= 0 && finRegla > inicioRegla, 'FV22 · se encuentra el bloque de la regla rápida');
const rapida = {
  fetch: async () => ({ ok: true, json: async () => regla }),
  FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
  SIGLA_LINEA: {
    PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def',
    DLI: 'mid', DLD: 'mid', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid',
    EI: 'att', ED: 'att', SD: 'att', DC: 'att',
  },
};
vm.createContext(rapida);
vm.runInContext(vivo.slice(inicioRegla, finRegla)
  + '\nthis.cargar=cargarConfiguracionRapida; this.exacta=varianteRapida; this.cercana=varianteCercana;'
  + ' this.regla=reglaRapidaDe; this.preset=presetParaFormacion; this.plan=planPresetRapida;'
  + ' this.opciones=function(){return PRESETS;}; this.firma=firmaRapida;', rapida);

function equipoDeLeer(archivo, lado){
  const lectura = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs', 'reportes', 'FV10', archivo), 'utf8'));
  const eq = (lectura.equipos || []).filter(function(e){ return !lado || e.lado === lado; })[0];
  assert.ok(eq, 'FV22 · ' + archivo + ' trae un equipo del puente');
  return {
    slots: eq.slots.map(function(s){
      return { codigo: s.codigo, pos: s.pos, lat: s.lat, prof: s.prof, act: s.act,
        flechas: (s.flechas || []).slice(), x: s.prof, y: 24 };
    }),
    aj: {
      nivel: eq.ajustes.nivel, linea: eq.ajustes.linea, presion: eq.ajustes.presion,
      offside: eq.ajustes.offside, contra: eq.ajustes.contra,
    },
  };
}

(async function(){
  await rapida.cargar();
  const opciones = rapida.opciones();
  const balance = opciones.find(function(o){ return o.id === 'balance'; });
  assert.ok(balance, 'FV22 · la regla trae la opción Balance');

  // Caso real: el 4-4-2 A-1 medido (CDR 80 / CIZ 24) volvió del juego como
  // CDR 88 / CIZ 26 tras mover a los jugadores. Antes no tenía regla y los
  // botones quedaban deshabilitados; ahora cae en la variante más cercana.
  const movido = equipoDeLeer('leer_check.json', 'local');
  assert.equal(rapida.exacta(movido), null, 'FV22 · la firma exacta ya no coincide con los laterales movidos');
  assert.equal(rapida.cercana(movido), '4-4-2 A-1', 'FV22 · cae en el 4-4-2 A-1 del mismo esquema');
  assert.equal(rapida.regla(movido), '4-4-2 A-1', 'FV22 · la regla aplicable ya no es nula');
  const preset = rapida.preset(movido, balance);
  assert.ok(preset, 'FV22 · Balance devuelve un plan para la alineación movida');
  assert.ok(Object.keys(preset.profundidad).length > 0, 'FV22 · el plan trae profundidades');
  assert.ok(Object.keys(preset.actitud).length > 0, 'FV22 · el plan trae actitudes');
  assert.equal(preset.ajustes.linea, 1, 'FV22 · Balance trae la línea de los ajustes medidos');
  assert.equal(preset.ajustes.presion, 0, 'FV22 · Balance trae la presión de los ajustes medidos');
  const lados = opciones.find(function(o){ return o.id === 'ataque-lados'; });
  const presetLados = rapida.preset(movido, lados);
  assert.ok(presetLados && Object.keys(presetLados.flechas).length > 0, 'FV22 · la opción Ataque lados trae flechas');

  // FV22B: el lateral movido (CDR 88 / CIZ 26) lee la regla con el lateral que
  // midió la variante A-1 (80 / 24) para esas mismas casillas. El jugador no se
  // mueve a lo ancho: solo cambian profundidad, actitud y flechas.
  function aplicarPreset(eq, p){
    const copia = {
      slots: eq.slots.map(function(s){ return Object.assign({}, s, { flechas: (s.flechas || []).slice() }); }),
      aj: Object.assign({}, eq.aj),
    };
    rapida.plan(copia, p).aplicar();
    return copia;
  }
  const medido = equipoDeLeer('leer_check.json', 'local');
  assert.equal(medido.slots[6].pos, 'CDR', 'FV22B · la lectura trae CDR en la casilla 6');
  assert.equal(medido.slots[7].pos, 'CIZ', 'FV22B · la lectura trae CIZ en la casilla 7');
  medido.slots[6].lat = 80;
  medido.slots[7].lat = 24;
  [{ id: 'balance', op: balance }, { id: 'ataque-lados', op: lados }].forEach(function(par){
    const pMovido = rapida.preset(movido, par.op);
    const pMedido = rapida.preset(medido, par.op);
    assert.ok(pMovido && pMedido, 'FV22B · ' + par.id + ' tiene plan con el lateral movido y con el medido');
    const a = aplicarPreset(movido, pMovido), b = aplicarPreset(medido, pMedido);
    [6, 7].forEach(function(c){
      ['prof', 'act', 'flechas'].forEach(function(campo){
        assert.deepEqual(a.slots[c][campo], b.slots[c][campo],
          'FV22B · ' + par.id + ' deja la casilla ' + c + ' con el mismo ' + campo + ' que con 80/24');
      });
      assert.equal(a.slots[c].lat, movido.slots[c].lat,
        'FV22B · Config. rápida no cambia el lateral de la casilla ' + c);
    });
  });
  // Valores concretos de las tablas medidas: Ataque lados sube CDR y CIZ de 29
  // a 33 (profundidad de CDR|80 / CIZ|24) y Balance deja al CDR en actitud 1.
  assert.equal(rapida.preset(movido, lados).profundidad[6], 33, 'FV22B · CDR 88 toma la profundidad de CDR|80');
  assert.equal(rapida.preset(movido, lados).profundidad[7], 33, 'FV22B · CIZ 26 toma la profundidad de CIZ|24');
  assert.equal(rapida.preset(movido, balance).actitud[6], 1, 'FV22B · CDR 88 toma la actitud de CDR|80');

  // Una casilla sin regla (sigla y lateral que no existen en las tablas) no se
  // toca: conserva profundidad, actitud y flechas. Nunca se propone flechas = [].
  const sinRegla = {
    slots: movido.slots.map(function(s){ return Object.assign({}, s, { flechas: (s.flechas || []).slice() }); }),
    aj: Object.assign({}, movido.aj),
  };
  sinRegla.slots[8] = Object.assign({}, sinRegla.slots[8], {
    pos: 'DLI', lat: 99, prof: 31, act: 2, flechas: ['abajo'],
  });
  assert.equal(rapida.regla(sinRegla), '4-4-2 A-1', 'FV22B · la casilla sin regla no cambia la variante elegida');
  const pSinRegla = rapida.preset(sinRegla, lados);
  assert.equal(pSinRegla.profundidad[8], undefined, 'FV22B · sin regla no se propone profundidad');
  assert.equal(pSinRegla.actitud[8], undefined, 'FV22B · sin regla no se propone actitud');
  assert.equal(pSinRegla.flechas[8], undefined, 'FV22B · sin regla no se generan flechas = []');
  assert.deepEqual(aplicarPreset(sinRegla, pSinRegla).slots[8].flechas, ['abajo'],
    'FV22B · la casilla sin regla conserva sus flechas');
  const plan = rapida.plan(movido, preset);
  assert.ok(plan.ops.length > 0, 'FV22 · la opción genera cambios para la cola');
  assert.ok(plan.ops.every(function(op){ return op.op === 'campo'; }), 'FV22 · solo escribe campos del puente');
  const antes = JSON.stringify(movido);
  plan.aplicar();
  assert.notEqual(JSON.stringify(movido), antes, 'FV22 · aplicar la opción cambia la alineación');
  plan.deshacer();
  assert.equal(JSON.stringify(movido), antes, 'FV22 · deshacer la regla la devuelve al origen');

  // Otra formación con la sigla movida (CC en el lugar de DLI): sigue cayendo
  // en el mismo esquema (3-4-3), no en una alineación de otra línea.
  const cc = equipoDeLeer('leer_8765_tras_cc.json', 'local');
  const varianteCc = rapida.cercana(cc);
  assert.ok(varianteCc && regla.variantes[varianteCc].esquema === '3-4-3',
    'FV22 · una sigla movida conserva el esquema 3-4-3');

  // Otra lectura real con siglas cambiadas a mano (un CCD en el lugar de un MP):
  // también cae en un 4-4-2 y tiene plan.
  const restaurada = equipoDeLeer('leer_restaurado_pre.json', 'local');
  const varianteRestaurada = rapida.cercana(restaurada);
  assert.ok(varianteRestaurada && regla.variantes[varianteRestaurada].esquema === '4-4-2',
    'FV22 · las siglas movidas a mano siguen cayendo en el mismo esquema');
  assert.ok(rapida.preset(restaurada, balance), 'FV22 · esa alineación también tiene plan de Balance');

  // Una alineación imposible (por ejemplo, 3 delanteros y 4 defensas con otra
  // línea distinta) no se inventa: si hay del mismo esquema, se usa.
  const sinFirma = { slots: movido.slots.map(function(s, i){ return i === 3 ? { codigo: s.codigo, pos: 'CT', lat: s.lat, prof: s.prof, act: s.act, flechas: [], x: s.prof } : s; }), aj: movido.aj };
  assert.ok(rapida.cercana(sinFirma) === '4-4-2 A-1', 'FV22 · una sigla cambiada dentro de la misma línea sigue buscando el mismo esquema');

  // El panel ya no deshabilita todas las opciones por la firma exacta y deja el
  // aviso junto al menú cuando no hay ninguna variante.
  assert.match(vivo, /const variante = reglaRapidaDe\(m\);/, 'FV22 · Config. rápida usa reglaRapidaDe');
  assert.match(vivo, /fv-aviso-rapida/, 'FV22 · el aviso sin regla se dibuja en el menú');
  assert.match(vivo, /variante más cercana del mismo esquema/, 'FV22 · el texto explica la variante cercana');
  assert.match(css, /\.fv-root \.fv-aviso-rapida\{/, 'FV22 · el aviso tiene estilo visible junto al menú');

  /* ---------- 2. Intercambio tocando dos círculos ---------- */

  const inicioCambios = vivo.indexOf('function mismoValor(');
  const finCambios = vivo.indexOf('function instantaneaSlots(');
  const inicioToque = vivo.indexOf('function tocarTitular(');
  const finToque = vivo.indexOf('function abrirCmp(');
  assert.ok(inicioCambios >= 0 && finCambios > inicioCambios, 'FV22 · se encuentran pedir/deshacer');
  assert.ok(inicioToque >= 0 && finToque > inicioToque, 'FV22 · se encuentran tocarTitular/intercambiar/tocarBanca');
  const D = {
    mio: null, order: [], sent: [], msg: null, autoPausa: false, releerPendiente: false,
    sel: null, banca: null, ver: null, cmp: null, salidos: [], st: null,
  };
  const sandbox = {
    D: D,
    nombreDe: function(m, indice){ return 'J' + indice; },
    msg: function(t, w){ D.msg = { t: t, w: !!w }; },
    enPartido: function(){ return !!(D.st && D.st.partidoEmpezado); },
    // Índices 0 y 1 son porteros del plantel de prueba.
    esPortero: function(m, indice){ return indice === 0 || indice === 1; },
    abrirCmp: function(casilla, entra){ sandbox.abierto = { casilla: casilla, entra: entra }; },
    sincronizarModoAuto: function(){},
    pintar: function(){},
    consultar: function(){},
    util: function(){ return null; },
    window: {},
  };
  vm.createContext(sandbox);
  vm.runInContext(vivo.slice(inicioCambios, finCambios) + '\n' + vivo.slice(inicioToque, finToque)
    + '\nthis.pedir=pedir; this.deshacer=deshacer; this.intercambiar=intercambiar;'
    + ' this.tocarTitular=tocarTitular; this.tocarBanca=tocarBanca;', sandbox);

  const orden = [];
  for (let i = 0; i < 30; i++) orden.push(100 + i);
  D.mio = {
    orden: orden,
    slots: Array.from({ length: 11 }, function(_, i){
      return { casilla: i, pos: i === 0 ? 'PT' : 'CC', prof: 10 + i, lat: i === 0 ? null : 50,
        act: 1, flechas: [], x: 10 + i, y: 20 };
    }),
    cab: { lanzadores: {}, capitan: null }, cola: [], cambiosRestantes: 5,
  };

  // Un toque elige; el segundo sobre el mismo cancela.
  sandbox.tocarTitular(1);
  assert.equal(D.sel, 1, 'FV22 · el primer círculo queda elegido');
  assert.equal(D.ver, 101, 'FV22 · la ficha muestra al jugador de esa casilla');
  sandbox.tocarTitular(1);
  assert.equal(D.sel, null, 'FV22 · tocar el mismo círculo cancela la selección');
  assert.equal(D.ver, null, 'FV22 · al cancelar también se cierra la ficha');

  // Dos círculos distintos: intercambio en la cola como un cambio normal.
  const antesOrden = D.mio.orden.slice();
  sandbox.tocarTitular(1);
  sandbox.tocarTitular(4);
  assert.equal(D.mio.orden[1], antesOrden[4], 'FV22 · el jugador del segundo círculo va a la primera casilla');
  assert.equal(D.mio.orden[4], antesOrden[1], 'FV22 · el jugador del primer círculo va a la segunda casilla');
  assert.equal(D.sel, null, 'FV22 · tras intercambiar no queda selección');
  assert.equal(D.order.length, 1, 'FV22 · el intercambio es un solo cambio en la cola');
  assert.equal(D.order[0].ops.length, 1, 'FV22 · manda una sola operación');
  assert.equal(D.order[0].ops[0].op, 'intercambiar', 'FV22 · usa la operación normal de la lista');
  assert.deepEqual([D.order[0].ops[0].casillaA, D.order[0].ops[0].casillaB], [1, 4], 'FV22 · las casillas del intercambio');
  assert.match(D.order[0].txt, /J104 ↔ J101/, 'FV22 · la línea nombra a los dos jugadores');

  sandbox.deshacer(0);
  assert.equal(D.mio.orden[1], antesOrden[1], 'FV22 · Deshacer devuelve al primer jugador a su casilla');
  assert.equal(D.mio.orden[4], antesOrden[4], 'FV22 · Deshacer devuelve al segundo jugador a su casilla');
  assert.equal(D.order.length, 0, 'FV22 · Deshacer quita la línea de la cola');

  // La banca sigue funcionando igual: elegir un suplente y tocar un titular
  // abre la comparación (el intercambio de círculos no rompe ese flujo).
  sandbox.abierto = null;
  D.banca = null;
  sandbox.tocarBanca(15);
  assert.equal(D.banca, 15, 'FV22 · un suplente queda elegido desde la lista');
  sandbox.tocarTitular(3);
  assert.deepEqual(sandbox.abierto, { casilla: 3, entra: 15 }, 'FV22 · tocar un titular abre el cambio con el suplente');

  // Con el partido empezado, al arquero solo lo reemplaza otro portero.
  D.banca = null; D.sel = null; D.cmp = null; D.ver = null; D.order.length = 0;
  D.st = { partidoEmpezado: true };
  const ordenGk = D.mio.orden.slice();
  sandbox.tocarTitular(0);
  sandbox.tocarTitular(5);
  assert.deepEqual(D.mio.orden, ordenGk, 'FV22 · no cambia al arquero por un jugador de campo con el partido empezado');
  assert.ok(D.msg && /arquero/i.test(D.msg.t), 'FV22 · avisa que al arquero solo lo reemplaza otro portero');
  assert.equal(D.order.length, 0, 'FV22 · el intento bloqueado no entra a la cola');

  // La UI muestra el elegido en la cancha y en la lista con la misma animación.
  assert.match(vivo, /yo \? 'me sel-vivo'/, 'FV22 · el círculo elegido lleva la clase de parpadeo');
  assert.match(vivo, /armado \? 'armado sel-vivo'/, 'FV22 · la fila elegida lleva la clase de parpadeo');
  assert.match(css, /\.ep-pitch-dot\.sel-vivo\{animation:fv-ind-blink/, 'FV22 · el círculo reusa la animación de Config. individual');
  assert.match(css, /prefers-reduced-motion[\s\S]{0,400}\.sel-vivo\{animation:none/, 'FV22 · movimiento reducido deja un resalte estático');

  /* ---------- 3. fvPreset: una línea en la cola y deshacer en bloque ---------- */

  D.mio = {
    orden: Array.from({ length: 30 }, function(_, i){ return i + 1; }),
    slots: movido.slots, aj: Object.assign({}, movido.aj),
    cab: { lanzadores: {}, capitan: null }, cola: [], cambiosRestantes: 5,
  };
  D.order = []; D.sent = []; D.msg = null; D.sel = null; D.banca = null; D.cmp = null; D.ver = null;
  D.host = { innerHTML: '', querySelector: function(){ return null; }, querySelectorAll: function(){ return []; } };
  const inicioPreset = vivo.indexOf('function presetTexto(');
  const finPreset = vivo.indexOf('function rapidaHTML(');
  const inicioClick = vivo.indexOf('function fvPreset(');
  const finClick = vivo.indexOf('function fvLado(');
  assert.ok(inicioPreset >= 0 && finPreset > inicioPreset && inicioClick >= 0 && finClick > inicioClick,
    'FV22 · se encuentran presetTexto y fvPreset');
  const ctxPreset = {
    D: D, PRESETS: opciones,
    presetParaFormacion: rapida.preset, planPresetRapida: rapida.plan,
    pintar: function(){}, consultar: function(){}, msg: function(t, w){ D.msg = { t: t, w: !!w }; },
    puedeEditar: function(){ return true; }, sincronizarModoAuto: function(){},
    mismoValor: function(a, b){ try { return JSON.stringify(a) === JSON.stringify(b); } catch(e){ return a === b; } },
    opsDe: function(items){
      const out = [], pos = new Map();
      items.forEach(function(it){ (it.ops || []).forEach(function(o){
        const k = JSON.stringify(o);
        if (pos.has(k)) out[pos.get(k)] = o; else { pos.set(k, out.length); out.push(o); }
      }); });
      return out;
    },
  };
  vm.createContext(ctxPreset);
  vm.runInContext(vivo.slice(inicioPreset, finPreset) + '\n' + vivo.slice(inicioClick, finClick) + '\nthis.fvPreset=fvPreset;', ctxPreset);
  const antesPreset = JSON.stringify({ slots: D.mio.slots, aj: D.mio.aj });
  ctxPreset.fvPreset({ dataset: { p: 'balance' } });
  assert.equal(D.order.length, 1, 'FV22 · la opción entra en la cola como una sola línea');
  assert.match(D.order[0].txt, /^Config\. rápida: Balance/, 'FV22 · la línea nombra la opción elegida');
  assert.ok(D.order[0].ops.length > 0, 'FV22 · la línea lleva las operaciones de la opción');
  assert.notEqual(JSON.stringify({ slots: D.mio.slots, aj: D.mio.aj }), antesPreset, 'FV22 · la opción se aplica al elegirla');
  sandbox.deshacer(0);
  assert.equal(JSON.stringify({ slots: D.mio.slots, aj: D.mio.aj }), antesPreset, 'FV22 · Deshacer devuelve la alineación completa');
  assert.equal(D.order.length, 0, 'FV22 · Deshacer quita la línea de Config. rápida');

  // Dos opciones seguidas: siguen siendo una sola línea y el Deshacer vuelve
  // hasta antes de la primera.
  ctxPreset.fvPreset({ dataset: { p: 'balance' } });
  ctxPreset.fvPreset({ dataset: { p: 'solo-defensa' } });
  assert.equal(D.order.length, 1, 'FV22 · elegir otra opción reemplaza la misma línea');
  assert.match(D.order[0].txt, /Solo defensa/, 'FV22 · la línea queda con la última opción');
  sandbox.deshacer(0);
  assert.equal(JSON.stringify({ slots: D.mio.slots, aj: D.mio.aj }), antesPreset, 'FV22 · Deshacer dos opciones seguidas vuelve al origen');

  // La ficha no empuja el layout: alto reservado y popover.
  assert.match(vivo, /fv-info-slot/, 'FV22 · la ficha de la cancha ocupa un alto reservado');
  assert.match(vivo, /fv-ficha-pop/, 'FV22 · la ficha completa va en un popover');
  assert.match(css, /\.fv-root \.fv-info-slot\{height:96px;min-height:96px/, 'FV22 · alto fijo para la ficha de la cancha');
  assert.match(css, /\.fv-ficha-pop\{position:fixed/, 'FV22 · el popover no mueve el layout');
  assert.match(vivo, /fv-dot-dorsal/, 'FV22 · el dorsal se dibuja dentro del círculo');
  assert.match(css, /\.ep-pitch-dot \.fv-dot-dorsal\{position:absolute;inset:0/, 'FV22 · el dorsal queda centrado en el círculo');

  // Titulares y suplentes en dos columnas; reservas en bloque aparte.
  assert.match(vivo, /fv-plantel-col fv-plantel-tit/, 'FV22 · titulares en su columna');
  assert.match(vivo, /fv-plantel-col fv-plantel-sup/, 'FV22 · suplentes en su columna');
  assert.match(vivo, /fv-bloque-reservas/, 'FV22 · reservas en bloque aparte');
  assert.match(css, /\.fv-plantel\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'FV22 · dos columnas lado a lado');
  assert.match(css, /@media \(max-width: 359\.98px\)[\s\S]{0,320}\.fv-plantel\{grid-template-columns:1fr;\}/, 'FV22 · solo se apilan si no caben');

  // La cola se dibuja arriba, justo después de la cancha y antes de la lista.
  assert.match(vivo, /canchaCardHTML\(editable\) \+ \(editable \? pedidoHTML\(\) : ''\) \+ \(editable \? swapbarHTML\(\) : ''\) \+ listaCardHTML\(editable\)/,
    'FV22 · el pedido va justo debajo de la cancha');

  // Config. rápida entra en la cola como un solo cambio y se deshace en bloque.
  assert.match(vivo, /clave: 'rapida'/, 'FV22 · la opción usa una sola línea de cola');
  assert.match(vivo, /rapidaMapa/, 'FV22 · guarda el antes para deshacer en bloque');
  assert.ok(vivo.indexOf("clave: 'rapida'") >= 0 && vivo.indexOf("D.order[k] = item") >= 0,
    'FV22 · reemplaza la opción anterior en su misma línea');

  console.log('OK FV22 · Config. rápida con variante cercana · intercambio en la cancha · plantel/cola/ficha');
})().catch(function(e){
  console.error(e);
  process.exit(1);
});
