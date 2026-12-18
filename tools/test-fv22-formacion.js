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

  // Una casilla cuya sigla no existe en las tablas no recibe profundidad; FV53
  // sí lee la actitud y las flechas de la misma casilla de la variante cercana
  // (el preajuste actúa por casilla), como en el juego.
  const sinRegla = {
    slots: movido.slots.map(function(s){ return Object.assign({}, s, { flechas: (s.flechas || []).slice() }); }),
    aj: Object.assign({}, movido.aj),
  };
  sinRegla.slots[8] = Object.assign({}, sinRegla.slots[8], {
    pos: 'DLI', lat: 99, prof: 31, act: 2, flechas: ['abajo'],
  });
  assert.equal(rapida.regla(sinRegla), '4-4-2 A-1', 'FV22B · la casilla sin regla no cambia la variante elegida');
  const pSinRegla = rapida.preset(sinRegla, lados);
  assert.equal(pSinRegla.profundidad[8], undefined, 'FV22B · sin regla de profundidad no se propone profundidad');
  // FV53: la casilla sin regla propia lee la actitud y las flechas de la
  // misma casilla de la variante cercana (el preajuste actúa por casilla), sin
  // tocar la profundidad ni el puesto del jugador.
  assert.ok(pSinRegla.actitud[8] !== undefined, 'FV53 · la casilla sin regla recibe la actitud medida por casilla');
  assert.deepEqual(Array.from(pSinRegla.flechas[8] || []), Array.from(rapida.preset(medido, lados).flechas[8] || []),
    'FV53 · la casilla sin regla recibe las flechas medidas por casilla');
  assert.deepEqual(Array.from(aplicarPreset(sinRegla, pSinRegla).slots[8].flechas), Array.from(pSinRegla.flechas[8] || []),
    'FV53 · se aplican las flechas de la variante cercana en esa casilla');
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

  /* ---------- 2. Tocar el punto abre su configuración individual ---------- */

  const inicioCambios = vivo.indexOf('function mismoValor(');
  const finCambios = vivo.indexOf('function instantaneaSlots(');
  const inicioMover = vivo.indexOf('function moverACasilla(');
  const inicioToque = vivo.indexOf('function abrirIndividual(');
  const finToque = vivo.indexOf('function tocarBanca(');
  const finBanca = vivo.indexOf('function abrirCmp(');
  assert.ok(inicioCambios >= 0 && finCambios > inicioCambios, 'FV22 · se encuentran pedir/deshacer');
  assert.ok(inicioMover >= 0 && inicioToque > inicioMover, 'FV22 · se encuentra moverACasilla');
  assert.ok(inicioToque >= 0 && finToque > inicioToque, 'FV22 · se encuentran tocarTitular/intercambiar');
  const D = {
    mio: null, order: [], sent: [], msg: null, autoPausa: false, releerPendiente: false,
    sel: null, banca: null, ver: null, cmp: null, salidos: [], st: null,
    menu: null, indSlot: null, menuNivel: null, capa: 'estado', modoIntercambio: null,
    copias: [], copia: null, host: null,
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
    latDeFila: function(fila){ return 6 + (fila - 1); },
    util: function(){
      return {
        posicionAlMover: function(){ return 'CC'; },
        puedeAsignar: function(){ return true; },
        opcionesPosicion: function(){ return []; },
      };
    },
    esDefecto: function(){ return false; },
    esProgramado: function(){ return false; },
    esBaseDefecto: function(){ return false; },
    puedeEditar: function(){ return true; },
    guardarBorradorDefecto: function(){},
    bloqueadoPorPedido: function(){ return false; },
    pararTickPedido: function(){},
    window: {},
  };
  vm.createContext(sandbox);
  vm.runInContext(vivo.slice(inicioCambios, finCambios) + '\n'
    + vivo.slice(inicioMover, inicioToque) + '\n'
    + vivo.slice(inicioToque, finToque) + '\n'
    + vivo.slice(vivo.indexOf('function tocarBanca('), finBanca)
    + '\nthis.pedir=pedir; this.deshacer=deshacer; this.registrarMovimiento=registrarMovimiento;'
    + ' this.moverACasilla=moverACasilla; this.intercambiar=intercambiar;'
    + ' this.tocarTitular=tocarTitular; this.tocarBanca=tocarBanca;'
    + ' this.abrirIndividual=abrirIndividual; this.cerrarIndividual=cerrarIndividual;'
    + ' this.entrarIntercambio=entrarIntercambio; this.salirIntercambio=salirIntercambio;'
    + ' this.elegirDestinoIntercambio=elegirDestinoIntercambio;'
    + ' this.confirmarIntercambio=confirmarIntercambio;', sandbox);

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

  // Tocar un punto abre la configuración individual de ese jugador.
  sandbox.tocarTitular(1);
  assert.equal(D.menu, 'individual', 'FV24B · tocar el punto abre Config. individual en el panel');
  assert.equal(D.indSlot, 1, 'FV24B · la configuración es la del jugador de esa casilla');
  assert.equal(D.sel, 1, 'FV24B · el punto queda resaltado');
  assert.equal(D.ver, null, 'FV24B · no se abre la ficha flotante encima de la cancha');
  assert.equal(D.order.length, 0, 'FV24B · tocar un punto no agrega nada a la cola');

  // Tocar otro punto cambia de jugador; NO los intercambia.
  const antesOrden = D.mio.orden.slice();
  sandbox.tocarTitular(4);
  assert.equal(D.indSlot, 4, 'FV24B · tocar otro punto cambia al otro jugador');
  assert.deepEqual(D.mio.orden, antesOrden, 'FV24B · tocar otro punto no intercambia a los jugadores');
  assert.equal(D.order.length, 0, 'FV24B · cambiar de jugador no agrega nada a la cola');

  // El mismo punto (o Volver) cierra y vuelve al inicio del panel.
  sandbox.tocarTitular(4);
  assert.equal(D.menu, null, 'FV24B · tocar el mismo punto cierra la configuración');
  assert.equal(D.indSlot, null, 'FV24B · al cerrar no queda jugador elegido');
  assert.equal(D.sel, null, 'FV24B · al cerrar no queda punto resaltado');

  // «Intercambiar»: deja el panel cerrado y la cancha libre.
  sandbox.tocarTitular(1);
  sandbox.entrarIntercambio(1);
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 1, 'FV24B · el modo intercambio recuerda al jugador de origen');
  assert.equal(D.menu, null, 'FV24B · el panel se cierra al entrar a intercambiar');
  assert.equal(D.indSlot, null, 'FV24B · no queda configuración abierta');
  // FV36: el jugador de origen sigue marcado en la cancha mientras se busca el otro.
  assert.equal(D.sel, 1, 'FV36 · el jugador de origen sigue marcado en la cancha');
  assert.equal(D.ver, null, 'FV24B · sin ficha encima de la cancha');

  // No ofrece suplentes ni reservas: solo casillas 0..10.
  sandbox.elegirDestinoIntercambio(15);
  assert.equal(D.cmp, null, 'FV24B · un suplente no es destino del intercambio');
  // FV49: tocar el segundo titular abre la comparación; Confirmar aplica el intercambio.
  sandbox.elegirDestinoIntercambio(4);
  assert.equal(D.cmp && D.cmp.tipo, 'intercambio', 'FV49 · tocar el segundo titular abre la comparación');
  assert.equal(D.cmp && D.cmp.a, 1, 'FV49 · la comparación guarda el origen');
  assert.equal(D.cmp && D.cmp.b, 4, 'FV49 · la comparación guarda el destino');
  assert.deepEqual(D.mio.orden, antesOrden, 'FV49 · el intercambio no se aplica hasta Confirmar');
  assert.equal(D.order.length, 0, 'FV49 · todavía no hay cambio en la cola');
  sandbox.confirmarIntercambio();
  assert.equal(D.cmp, null, 'FV39 · al confirmar no queda comparación abierta');

  // El intercambio genera el mismo cambio de cola que el de FV22.
  assert.equal(D.mio.orden[1], antesOrden[4], 'FV24B · el jugador del segundo punto va a la primera casilla');
  assert.equal(D.mio.orden[4], antesOrden[1], 'FV24B · el jugador del primer punto va a la segunda casilla');
  assert.equal(D.order.length, 1, 'FV24B · el intercambio es un solo cambio en la cola');
  assert.equal(D.order[0].ops.length, 1, 'FV24B · manda una sola operación');
  assert.equal(D.order[0].ops[0].op, 'intercambiar', 'FV24B · usa la operación normal de la lista');
  assert.deepEqual([D.order[0].ops[0].casillaA, D.order[0].ops[0].casillaB], [1, 4], 'FV24B · las casillas del intercambio');
  assert.match(D.order[0].txt, /J104 ↔ J101/, 'FV24B · la línea nombra a los dos jugadores');
  assert.equal(D.modoIntercambio, null, 'FV24B · al confirmar se sale del modo intercambio');
  assert.equal(D.indSlot, 4, 'FV24B · vuelve al panel del jugador elegido (ahora en la casilla 4)');
  assert.equal(D.menu, 'individual', 'FV24B · el panel vuelve abierto en Config. individual');

  sandbox.deshacer(0);
  assert.equal(D.mio.orden[1], antesOrden[1], 'FV24B · Deshacer devuelve al primer jugador a su casilla');
  assert.equal(D.mio.orden[4], antesOrden[4], 'FV24B · Deshacer devuelve al segundo jugador a su casilla');
  assert.equal(D.order.length, 0, 'FV24B · Deshacer quita la línea de la cola');

  // Cancelar sale sin cambios y vuelve al panel del jugador.
  D.order.length = 0; D.cmp = null; D.modoIntercambio = null; D.menu = null; D.indSlot = null;
  sandbox.entrarIntercambio(2);
  sandbox.salirIntercambio();
  assert.equal(D.modoIntercambio, null, 'FV24B · Cancelar sale del modo intercambio');
  assert.equal(D.cmp, null, 'FV24B · Cancelar no deja confirmación abierta');
  assert.equal(D.mio.orden[2], antesOrden[2], 'FV24B · Cancelar no mueve a nadie');
  assert.equal(D.indSlot, 2, 'FV24B · Cancelar vuelve al panel del jugador elegido');

  // La banca sigue funcionando: elegir un suplente y tocar un titular
  // abre la comparación (el intercambio no rompe ese flujo).
  sandbox.abierto = null;
  D.banca = null; D.menu = null; D.indSlot = null; D.sel = null; D.cmp = null; D.ver = null;
  sandbox.tocarBanca(115);
  assert.equal(D.banca, 115, 'FV22 · un suplente queda elegido desde la lista');
  sandbox.tocarTitular(3);
  assert.deepEqual(sandbox.abierto, { casilla: 3, entra: 115 }, 'FV22 · tocar un titular abre el cambio con el suplente');

  // Arrastrar solo mueve el punto: nunca intercambia ni toca el orden.
  D.order.length = 0; D.banca = null; D.sel = null; D.cmp = null; D.ver = null; D.menu = null;
  const ordenDrag = D.mio.orden.slice();
  const slotDrag = D.mio.slots[3];
  const antesDrag = { prof: slotDrag.prof, lat: slotDrag.lat, pos: slotDrag.pos, x: slotDrag.x, y: slotDrag.y };
  assert.equal(sandbox.moverACasilla(3, 20, 30), true, 'FV24B · el arrastre mueve la casilla');
  sandbox.registrarMovimiento(3, antesDrag);
  assert.deepEqual(D.mio.orden, ordenDrag, 'FV24B · el arrastre no intercambia jugadores');
  assert.equal(D.order.length, 1, 'FV24B · el arrastre entra en la cola como movimiento');
  assert.equal(D.order[0].ops[0].op, 'mover', 'FV24B · el arrastre usa la operación mover, no intercambiar');
  assert.equal(D.mio.slots[3].x, 20, 'FV24B · el punto queda en la columna de destino');
  assert.equal(D.mio.slots[3].y, 30, 'FV24B · el punto queda en la fila de destino');

  // Con el partido empezado, al arquero solo lo reemplaza otro portero.
  D.banca = null; D.sel = null; D.cmp = null; D.ver = null; D.order.length = 0; D.modoIntercambio = null;
  D.st = { partidoEmpezado: true };
  const ordenGk = D.mio.orden.slice();
  sandbox.entrarIntercambio(0);
  sandbox.elegirDestinoIntercambio(5);
  assert.deepEqual(D.mio.orden, ordenGk, 'FV22 · no cambia al arquero por un jugador de campo con el partido empezado');
  assert.ok(D.msg && /arquero/i.test(D.msg.t), 'FV22 · avisa que al arquero solo lo reemplaza otro portero');
  assert.equal(D.order.length, 0, 'FV22 · el intento bloqueado no entra a la cola');
  assert.equal(D.modoIntercambio && D.modoIntercambio.casilla, 0, 'FV24B · el intento bloqueado deja elegir otro destino');
  D.st = null; D.modoIntercambio = null; D.cmp = null;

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
    NIVEL: ['Manual', 'Auto def.', 'Normal', 'Auto atq.'], ABC: ['A', 'B', 'C'],   // FV34: presetTexto usa NIVEL y ABC
    presetParaFormacion: rapida.preset, planPresetRapida: rapida.plan,
    pintar: function(){}, consultar: function(){}, msg: function(t, w){ D.msg = { t: t, w: !!w }; },
    capturarPuntos: function(){ return new Map(); },   // FV27: posiciones de antes del cambio (FLIP)
    puedeEditar: function(){ return true; }, sincronizarModoAuto: function(){},
    guardarBorradorDefecto: function(){},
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
  assert.match(css, /\.fv-root \.fv-info-slot\{height:auto;min-height:0/, 'FV24D · la ficha de la cancha mide según contenido');
  assert.match(css, /\.fv-ficha-pop\{position:fixed/, 'FV22 · el popover no mueve el layout');
  assert.match(vivo, /fv-dot-dorsal/, 'FV22 · el dorsal se dibuja dentro del círculo');
  assert.match(css, /\.ep-pitch-dot \.fv-dot-dorsal\{position:absolute;inset:0/, 'FV22 · el dorsal queda centrado en el círculo');

  // Titulares y suplentes en dos columnas; reservas en bloque aparte.
  assert.match(vivo, /fv-plantel-col fv-plantel-tit/, 'FV22 · titulares en su columna');
  assert.match(vivo, /fv-plantel-col fv-plantel-sup/, 'FV22 · suplentes en su columna');
  assert.match(vivo, /fv-bloque-reservas/, 'FV22 · reservas en bloque aparte');
  assert.match(css, /\.fv-plantel\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'FV22 · dos columnas lado a lado');
  assert.match(css, /@media \(max-width: 359\.98px\)[\s\S]{0,320}\.fv-plantel\{grid-template-columns:1fr;\}/, 'FV22 · solo se apilan si no caben');

  // FV24/R8: la cancha queda sola en la columna izquierda y el panel a la
  // derecha; el pedido y sus botones viven en el pie fijo (mismo en PC y
  // teléfono), no en una tarjeta debajo de la cancha.
  assert.match(vivo, /'<div class="fv-pitchcol">' \+ canchaCardHTML\(editable\) \+ '<\/div>'/,
    'R8 · la cancha va sola en su columna (sin tarjeta de pedido debajo)');
  assert.match(vivo, /pie = editable \? '<div class="fv-foot">' \+ pedidoHTML\(\) \+ '<\/div>'/,
    'R8 · el pie fijo arma el pedido con pedidoHTML');
  assert.match(vivo, /const columnaPanel = [\s\S]{0,160}intercambiando[\s\S]{0,400}fv-menu-card/,
    'FV24 · el panel de menús va a la derecha');
  assert.match(vivo, /fv-panelcol/, 'FV24 · la columna del panel existe');
  assert.match(vivo, /fv-pedido-contador/, 'R8 · el pie trae el contador de cambios pendientes');
  assert.match(vivo, /fv-panel-scroll/, 'FV24 · solo el panel se desplaza por dentro');

  // Config. rápida entra en la cola como un solo cambio y se deshace en bloque.
  assert.match(vivo, /clave: 'rapida'/, 'FV22 · la opción usa una sola línea de cola');
  assert.match(vivo, /rapidaMapa/, 'FV22 · guarda el antes para deshacer en bloque');
  assert.ok(vivo.indexOf("clave: 'rapida'") >= 0 && vivo.indexOf("D.order[k] = item") >= 0,
    'FV22 · reemplaza la opción anterior en su misma línea');

  /* ---------- 4. FV24B: cambios restantes junto a la cancha ---------- */

  const inicioCambiosPitch = vivo.indexOf('function totalCambiosDe(');
  const finCambiosPitch = vivo.indexOf('function canchaCardHTML(');
  assert.ok(inicioCambiosPitch >= 0 && finCambiosPitch > inicioCambiosPitch, 'FV24B · se encuentra el contador de cambios');
  const DP = { mio: null, st: null };
  const ctxCambios = {
    D: DP,
    MAX_CAMBIOS: 3,
    esDefecto: () => false,
    enPartido: () => !!(DP.st && DP.st.partidoEmpezado),
    escHtml: (v) => String(v == null ? '' : v),
  };
  vm.createContext(ctxCambios);
  vm.runInContext(vivo.slice(inicioCambiosPitch, finCambiosPitch)
    + '\nthis.cambiosDe=cambiosDe; this.cambiosPitchHTML=cambiosPitchHTML;', ctxCambios);

  DP.st = { partidoEmpezado: false };
  DP.mio = { cambiosRestantes: 3, maxCambios: null };
  assert.match(ctxCambios.cambiosPitchHTML(), /Cambios libres antes del partido/,
    'FV24B · antes del saque inicial no hay límite');
  DP.st = { partidoEmpezado: true };
  DP.mio = { cambiosRestantes: 2, maxCambios: null };
  assert.match(ctxCambios.cambiosPitchHTML(), /Cambios: 2 de 3/, 'FV24B · muestra los restantes sobre el total');
  DP.mio = { cambiosRestantes: 0, maxCambios: null };
  assert.match(ctxCambios.cambiosPitchHTML(), /Sin cambios disponibles/, 'FV24B · sin restantes avisa y no ofrece más');
  assert.match(ctxCambios.cambiosPitchHTML(), /class="fv-cambios sin"/, 'FV24B · el aviso sin cambios va en rojo');
  DP.mio = { cambiosRestantes: 4, maxCambios: 5 };
  assert.match(ctxCambios.cambiosPitchHTML(), /Cambios: 4 de 5/, 'FV24B · el máximo del puente manda sobre la constante');

  assert.match(vivo, /const MAX_CAMBIOS = 3;/, 'FV24B · el total de cambios es una constante única');
  assert.match(vivo, /Cambios: ' \+ c\.restantes \+ ' de ' \+ c\.total/, 'FV24B · el contador va en la línea de la cola');
  assert.match(vivo, /sinCambios \? ' title="Sin cambios disponibles"/, 'FV24B · la banca se deshabilita sin cambios');
  assert.match(vivo, /cambiosPitchHTML\(\)/, 'FV24B · la cola pinta el contador');
  assert.match(css, /\.fv-root \.fv-cambios\.sin\{[^}]*var\(--fv-live\)/, 'FV24B · «Sin cambios disponibles» se ve en rojo');
  assert.ok(!vivo.includes('fv-swap-x'), 'FV43 · sin X junto al chip de intercambio');
  assert.match(vivo, /class="fv-capa-swap" data-onclick="fvIntercambiar\(\)"/, 'FV43 · el chip Intercambiar cancela con su propio handler');

  console.log('OK FV22 · Config. rápida con variante cercana · intercambio en la cancha · plantel/cola/ficha');

})().catch(function(e){
  console.error(e);
  process.exit(1);
});
