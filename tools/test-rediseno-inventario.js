/* R0 — Inventario congelado de handlers de la Formación (rediseño).
   Renderiza con modelos de prueba (vm, sin navegador) cada función *HTML del
   inventario del plan (filas 1–17) y guarda en
   tools/fixtures/rediseno-inventario.json la lista de data-on* con la función
   que llaman, por pantalla.

   Uso:
     node tools/test-rediseno-inventario.js               (comprueba)
     node tools/test-rediseno-inventario.js --actualizar  (regenera el JSON)

   Si un handler desaparece de una pantalla, el test falla salvo que esté
   declarado en REEMPLAZOS (vacía por ahora: cada slice agrega ahí el cambio
   cuando reemplaza un handler a propósito). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const FIXTURE = path.join(__dirname, 'fixtures', 'rediseno-inventario.json');

/* Tabla de reemplazos declarados: pantalla -> { handlerViejo: handlerNuevo }.
   Un reemplazo puede ser el nombre de la función nueva (mismo atributo) o
   { attr, fn } cuando además cambia el tipo de evento (R2: el selector de
   posición de posInfoHTML pasa de data-onchange a la lista del chip con
   data-onclick). Vacía hasta R2. */
const REEMPLAZOS = {
  '2_cancha_capas': {
    fvSelPos: { attr: 'data-onclick', fn: 'fvSelPos' },
  },
  '3_tarjeta_jugador': {
    fvSelPos: { attr: 'data-onclick', fn: 'fvSelPos' },
  },
  /* R4: el desplegable de estrategia (data-onchange fvEstrategia) pasa a las
     flechas ‹ › del patrón de ajustes; fvEstrategia sigue siendo quien hace el
     pedido y fvCiclo despacha el grupo «estrategia» hacia fvEstrategiaCiclo. */
  '4_menu_ruta': {
    fvEstrategia: { attr: 'data-onclick', fn: 'fvCiclo' },
    /* FV50: el selector sale del submenú; el punto en cancha abre la ficha y
       la barra del plantel mantiene fvFila como ruta alternativa. */
    fvIndSlot: { attr: 'data-onclick', fn: 'fvPunto' },
    /* R5: la rejilla de esquemas va siempre visible (sin «Volver») y
       Alineación auto. se abre con sus dos desplegables (fvAutoCalcular). */
    fvEsqVolver: { attr: 'data-onclick', fn: 'fvEsqEsquema' },
    fvAutoAbrir: { attr: 'data-onclick', fn: 'fvAutoCalcular' },
  },
  '5_alineacion_esquemas': {
    fvEsqVolver: { attr: 'data-onclick', fn: 'fvEsqEsquema' },
    fvAutoAbrir: { attr: 'data-onclick', fn: 'fvAutoCalcular' },
  },
  '7_ajustes_estrategia': {
    fvEstrategia: { attr: 'data-onclick', fn: 'fvCiclo' },
  },
  /* R5: el menú de Alineación auto. pasa a dos desplegables dentro de la
     caja; «Volver» de la vista vacía se reemplaza por los mismos botones. */
  '15_alineacion_auto': {
    fvAutoAbrir: { attr: 'data-onclick', fn: 'fvAutoCalcular' },
  },
  /* R6: «Marca a» deja de ser un desplegable con botón (fvRivalLista) y pasa a
     ser una lista visible cuyas filas elige fvRivalElegir. */
  '8_config_individual_rival': {
    fvRivalLista: { attr: 'data-onclick', fn: 'fvRivalElegir' },
    /* FV50: se reemplaza el selector del panel por selección directa del punto;
       la barra del plantel sigue disponible con fvFila. */
    fvIndSlot: { attr: 'data-onclick', fn: 'fvPunto' },
  },
  /* FV49: Líbero deja el desplegable (data-onchange fvLibero) y pasa al mismo
     control ‹ valor › de las demás filas (data-onclick fvCiclo, grupo libero). */
  '6_ajustes_equipo': {
    fvLibero: { attr: 'data-onclick', fn: 'fvCiclo' },
  },
};

function leerJs(nombre){ return fs.readFileSync(path.join(JS, nombre), 'utf8'); }

function crearContexto(){
  const documentStub = {
    activeElement: null,
    getElementById(){ return null; },
    querySelector(){ return null; },
    querySelectorAll(){ return []; },
    createElement(){ return { style:{}, classList:{ add(){}, remove(){} }, appendChild(){} }; },
    addEventListener(){}, removeEventListener(){},
    documentElement: { classList:{ add(){}, remove(){} } },
    body: { appendChild(){} },
  };
  const ctx = {
    console,
    PES5_PLANTILLA,
    document: documentStub,
    localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
    setTimeout(){ return 0; }, clearTimeout(){},
    setInterval(){ return 1; }, clearInterval(){},
    requestAnimationFrame(){ return 0; }, cancelAnimationFrame(){},
    matchMedia(){ return { matches:false, addEventListener(){}, removeEventListener(){} }; },
    innerWidth: 1200, innerHeight: 800,
    location: { href: 'http://x/mejoras.html', search: '', pathname: '/mejoras.html', hash: '' },
    history: { state:null, replaceState(){} },
    navigator: { userAgent: 'node', language: 'es' },
    AUTH: { user:{ uid:'u-admin' }, role:'admin', teamId:'1' },
    addEventListener(){}, removeEventListener(){}, dispatchEvent(){ return true; },
    showToast(){}, showMiniToast(){},
    fetch: async () => ({ ok:true, json: async () => JSON.parse(fs.readFileSync(path.join(JS, 'pes5', 'pes5-rapida.json'), 'utf8')) }),
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(leerJs('sanitize.js'), ctx, { filename: 'sanitize.js' });
  vm.runInContext(leerJs('mejoras-cambio.js'), ctx, { filename: 'mejoras-cambio.js' });
  vm.runInContext(leerJs('alineacion-auto.js'), ctx, { filename: 'alineacion-auto.js' });
  if (!ctx.ALINEACION_AUTO) ctx.ALINEACION_AUTO = vm.runInContext('ALINEACION_AUTO', ctx);

  /* MEJORAS_EDITOR.vivo mínimo: la geometría de la cancha y el catálogo de
     posiciones; suficiente para dibujar todos los *HTML. */
  ctx.MEJORAS_EDITOR = {
    vivo: {
      pctX(x, y, v){ return v ? 50 : 5 + x / 49 * 90; },
      pctY(x, y, v){ return v ? 5 + x / 49 * 90 : 5 + y / 48 * 90; },
      cancha(o){
        return '<div class="ep-pitch-field' + (o.vertical ? ' vertical' : '') + (o.clase ? ' ' + o.clase : '') + '" data-pref="' + o.pref + '">'
          + '<div id="fv-pitch-dots">' + (o.dots || '') + '</div>' + (o.capas || '') + (o.prev || '') + '</div>';
      },
      opcionesPosicion(slots, i, esPortero){
        if (esPortero) return [{ pos:'PT', disponible:true }];
        const actual = slots[i] ? slots[i].pos : 'CC';
        return ['DI', 'DD', 'CT', 'LIB', 'CCD', 'CC', 'CIZ', 'CDR', 'MP', 'EI', 'ED', 'SD', 'DC'].map(function(pos){
          return { pos:pos, disponible: pos === actual || pos === 'CC', motivo: pos === actual ? '' : 'ocupada' };
        });
      },
      posicionAlMover(slots, s, nx, ny){ return s.pos; },
      puedeAsignar(){ return true; },
      modoBandas(slots){ return { izq:'ci', der:'ci' }; },
      bandasBaseDe(){ return { izq:'ci', der:'ci' }; },
      fijarBandasBase(){},
      SIGLA_BANDA: {}, FAMILIA_BANDA: {},
      jugadores(){ return []; },
      equipo(){ return null; },
      filaLateral(lat){ return Math.max(1, Math.min(47, Math.round(1 + (Number(lat) - 6) * 46 / 93))); },
      latDeFila(fila){ return Math.max(6, Math.min(99, Math.round(6 + (fila - 1) * 93 / 46))); },
    },
  };

  /* Inyecta el export de las funciones privadas antes del return del IIFE. */
  const fuente = leerJs('formacion-vivo.js');
  const marca = /\r?\nreturn \{\r?\n  abrir: abrir,/.exec(fuente);
  assert.ok(marca, 'se encuentra el return del IIFE de formacion-vivo.js');
  const exportadas = [
    'D', 'panelHTML', 'estadoLineaHTML', 'avisoCambioHTML',
    'canchaCardHTML', 'capasHTML', 'capaInteriorHTML', 'posInfoHTML',
    'menuHTML', 'rutaHTML', 'esquemaSubHTML',
    'ajustesHTML', 'cicloHTML', 'estrategiaHTML',
    'individualHTML', 'rivalesHTML', 'lanzadoresHTML', 'rapidaHTML',
    'rivalCardHTML', 'listaHTML', 'filaHTML', 'fichaHTML',
    'pedidoHTML', 'pedidosAdminHTML', 'pedidoEstadoHTML',
    'autoPanelHTML', 'autoCapaHTML', 'estadoVacioHTML', 'conexionPanelHTML',
    'avisoVivoHTML', 'cargarConfiguracionRapida',
  ];
  const inyeccion = '\nwindow.__FV_INV = {' + exportadas.map(function(n){ return n + ': ' + n; }).join(', ') + '};\n';
  const codigo = fuente.slice(0, marca.index) + inyeccion + fuente.slice(marca.index);
  vm.runInContext(codigo, ctx, { filename: 'formacion-vivo.js' });
  assert.ok(ctx.__FV_INV, 'se expone el inventario de funciones');
  return ctx;
}

const POSICIONES = ['PT', 'DI', 'CT', 'CT', 'DD', 'CCD', 'CC', 'CDR', 'MP', 'SD', 'DC'];
const STATS = {
  atk:78, def:74, equ:76, res:80, vm:77, ace:75, rsp:76, agi:74, pcd:73, vcd:72,
  ppc:79, vpc:77, ppl:75, vpl:74, pre:68, pot:72, ted:70, psf:62, efe:66, cab:71, sal:73, tec:77, agr:74,
};
const SEC = { ment:75, cons:6, gk:50, teq:74, cond:6, wff:6, wfa:6, inj:'B' };

function crearJugador(i, base){
  return {
    id: base + i, name: 'Jugador ' + i, dorsal: String(i + 1),
    tag: i === 0 ? 'Portero' : 'Centrocampista',
    primaryPos: i === 0 ? 'GK' : (i < 5 ? 'CB' : (i < 9 ? 'CMF' : 'CF')),
    stats: Object.assign({}, STATS, { atk: 60 + (i % 20), def: 55 + (i % 25) }),
    sec: Object.assign({}, SEC),
    abilities: { dribbling: i % 2 === 0, passing: i % 3 === 0, longThrow: false },
    positions: { GK: i === 0, CB: i > 0 && i < 6, CMF: i >= 5 && i < 10, CF: i >= 9, SS:false, WG:false, AMF:false, SMF:false, WB:false, DMF:false, SB:false, CWP:false },
    height: 175 + (i % 10), age: 22 + (i % 10), foot: i % 2 ? 'Izq.' : 'Der.', favfoot: i % 2 ? 'I' : 'D',
    side: i % 2 ? 'I' : 'D',
  };
}

function crearModelo(lado, base){
  const ids = Array.from({ length: 32 }, function(_, i){ return base + i; });
  const orden = Array.from({ length: 32 }, function(_, i){ return i; });
  const slots = POSICIONES.map(function(pos, i){
    const s = {
      casilla: i, indice: i, id: ids[i],
      prof: i === 0 ? 6 : 20 + i * 2,
      lat: i === 0 ? null : 16 + i * 7,
      pos: pos, codigo: i === 0 ? 0 : 17,
      flechas: i === 0 ? [] : (i % 2 ? ['abajo'] : ['arriba', 'dcha']),
      act: i % 3, mark: i % 4, rival: i === 6 ? 9 : (i === 7 ? 255 : null),
    };
    s.x = s.prof;
    s.y = i === 0 ? 24 : 6 + i * 4;
    return s;
  });
  slots.bandasBase = { izq:'ci', der:'ci' };
  slots.bandasVivas = { izq:'ci', der:'ci' };
  const cond = new Array(32).fill(0);
  [2, 1, 2, 0, 3, 4, 0, 1, 2, 3, 4, 5, 6, 7].forEach(function(v, i){ cond[i] = v; });
  const sem = new Array(32).fill(0);
  sem[11] = 3; sem[12] = 1;
  const fat = new Array(32).fill(100);
  fat[1] = 42; fat[6] = 62; fat[10] = 80;
  return {
    lado: lado, pes5ClubIdx: 1, ids: ids, orden: orden, slots: slots,
    cambiosRestantes: 2, maxCambios: 3, cola: [{ entra: 12, sale: 3 }],
    cab: {
      botones: [0, 1, 2, 3], modo: 0,
      lanzadores: { ckl: 1, ckr: 2, tll: 3, tlc: 4, pk: 5, cap: 6 }, capitan: 6,
    },
    aj: { nivel: 2, sistema: 0, linea: 1, presion: 2, offside: 0, contra: 1, libero: 1, modo: 0 },
    cond: cond, sem: sem, fat: fat,
    res: ids.map(function(_, i){ return { actual: 85 - (i % 30), max: 100 }; }),
  };
}

function catalogoVariantes(){
  const puestos = function(offset){
    return POSICIONES.map(function(sigla, i){
      return { sigla: sigla, prof: i === 0 ? 6 : 18 + i * 2 + offset, lat: i === 0 ? null : 20 + i * 6 };
    });
  };
  return {
    reglaActitud: { PT: 1, CT: 1, CCD: 1, CC: 2, CDR: 1, MP: 1, SD: 2, DC: 1 },
    esquemas: [
      { nombre: '4-4-2', variantes: [
        { nombre: 'A1', puestos: puestos(0) },
        { nombre: 'A2', puestos: puestos(1) },
      ] },
      { nombre: '4-3-3', variantes: [
        { nombre: 'B1', puestos: puestos(2) },
      ] },
    ],
  };
}

function estadoBase(ctx){
  const inv = ctx.__FV_INV;
  const mio = crearModelo('local', 100);
  const rival = crearModelo('visitante', 200);
  const propios = new Map();
  for (let i = 0; i < 32; i++) propios.set(100 + i, crearJugador(i, 100));
  const ajenos = new Map();
  for (let i = 0; i < 32; i++) ajenos.set(200 + i, crearJugador(i, 200));
  const base = {
    abierto: true, inline: false, host: null,
    fuente: 'vivo', url: 'http://127.0.0.1:8765', conexion: 'ok', error: null,
    fallos: 0, probado: false, panelConexion: false, avisoVivo: false,
    st: { partidoCargado: true, partidoEmpezado: false, alineacionAbierta: true, puedeEscribir: true, momento: 'previa', pausa: false },
    firma: null, equipos: { local: mio, visitante: rival }, mio: mio, rival: rival,
    lado: 'local', ladoMio: 'local', eleccionManual: false,
    nombresPropios: propios, nombresRival: ajenos,
    plantillasPublicadas: [], equiposTsc: [{ id: '1', name: 'Malvinas Juniors' }, { id: '2', name: 'Guaraní' }],
    nombresSeq: 0, registrosPropios: new Set(Array.from({ length: 32 }, function(_, i){ return 100 + i; })),
    equipoPropio: 'Malvinas Juniors', nombrePropio: 'Malvinas Juniors', nombreRival: 'Guaraní',
    capa: 'estado', sel: null, banca: null, ver: null, cmp: null,
    menu: null, indSlot: null, menuNivel: null, prev: null, modoIntercambio: null,
    rivalAbierta: false, pedidoAbierto: false, pedido: null, pedidosAdmin: [], pedidosListo: true,
    pedidoVer: null, pedidoAplicando: null, pedidoMsg: null, lectura: null,
    modoAutoPrevio: null, esqSel: null, varSel: null, variantes: catalogoVariantes(),
    order: [], sent: [], msg: null, salidos: [], aplicando: false, arrastrado: false,
    autoPausa: false, releerPendiente: false, huellaLectura: { local: 'l1', visitante: 'v1' },
    avisoCambio: false, relecturaPropia: false, canchaFirma: null, estadoCrudo: null,
    lecturaCruda: null, lecturaPublicar: null, esperandoPublicacion: false, firmasPublicadas: null,
    auto: null,
  };
  return base;
}

function reiniciar(ctx){
  const inv = ctx.__FV_INV;
  const base = estadoBase(ctx);
  Object.keys(inv.D).forEach(function(k){ delete inv.D[k]; });
  Object.assign(inv.D, base);
  ctx.AUTH = { user:{ uid:'u-admin' }, role:'admin', teamId:'1' };
  return inv;
}

function comoPresidente(ctx){
  ctx.AUTH = { user:{ uid:'u-pres' }, role:'president', teamId:'1' };
  ctx.__FV_INV.D.fuente = 'vivo';
}

function conPedidoPendiente(inv){
  inv.D.pedido = { _id:'p1', estado:'pendiente', teamId:'1', creadoEn: Date.now(), localEn: Date.now(), resumen:['Cambio 1'], ops:[] };
}

function conPedidosAdmin(inv){
  const d = inv.D;
  d.pedidosAdmin = [
    { _id:'pa1', teamId:'2', creadoEn: Date.now() - 5000, resumen:['Cambio de jugador','Actitud defensiva'], ops:[{},{}] },
    { _id:'pa2', teamId:'1', creadoEn: Date.now() - 90000, resumen:['Posición'], ops:[{}] },
  ];
  d.pedidosListo = true;
}

function conCola(inv){
  const d = inv.D;
  d.order = [
    { txt:'Cambio: Jugador 15 entra por Jugador 3', ops:[{ op:'cambio', entra:15, sale:3 }], clave:null },
    { txt:'Actitud defensiva: Jugador 5 Normal', ops:[{ op:'campo', nombre:'actitudDefensiva', casilla:5, valor:1 }], clave:'ind:5:act' },
  ];
  d.sent = [{ txt:'Config. rápida: Balance', ops:[{ op:'campo', nombre:'zonaPresion', valor:1 }], clave:'rapida' }];
  d.msg = { t:'Aplicado en el juego.', w:false };
}

function conAutoVista(inv){
  const d = inv.D;
  const m = d.mio;
  const ops = [{ tipo:'intercambio', casillaA:5, casillaB:6, esperado:{ a: m.orden[5], b: m.orden[6] } }];
  d.auto = {
    fase: 'vista', modo: 'acomodar', como: true, resalta: 0,
    cambios: [{
      ops: ops, casillas: [5, 6],
      cabecera: 'Jugador 6 pasa a CCD y Jugador 5 a CC',
      lineas: ['Jugador 6 **CCD** 80 vs 74', 'Jugador 5 vuelve a su puesto'],
    }],
    marcados: [true],
  };
}

function handlersDe(html){
  const out = [];
  const re = /(data-on[a-z]+)\s*=\s*"([^"]*)"/gi;
  let m;
  while ((m = re.exec(String(html || '')))){
    const attr = m[1].toLowerCase();
    const valor = m[2].replace(/\\'/g, "'").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const llamadas = [];
    const cre = /(?:^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g;
    let c;
    while ((c = cre.exec(valor))){
      if (!llamadas.includes(c[1])) llamadas.push(c[1]);
    }
    if (!llamadas.length){
      out.push({ attr: attr, fn: valor.trim(), valor: valor });
    } else {
      llamadas.forEach(function(fn){ out.push({ attr: attr, fn: fn, valor: valor }); });
    }
  }
  return out;
}

function normalizar(entradas){
  const mapa = new Map();
  entradas.forEach(function(e){
    const k = e.attr + '|' + e.fn;
    if (!mapa.has(k)) mapa.set(k, { attr: e.attr, fn: e.fn, ejemplos: new Set() });
    mapa.get(k).ejemplos.add(e.valor);
  });
  return Array.from(mapa.values()).map(function(x){
    return { attr: x.attr, fn: x.fn, ejemplos: Array.from(x.ejemplos).sort() };
  }).sort(function(a, b){ return (a.attr + a.fn).localeCompare(b.attr + b.fn); });
}

function ejecutar(ctx, escenarios){
  const inv = ctx.__FV_INV;
  let todo = '';
  for (const esc of escenarios){
    reiniciar(ctx);
    const textos = esc(ctx, inv) || [];
    textos.forEach(function(t){
      assert.equal(typeof t, 'string', 'el escenario devuelve HTML (string)');
      todo += '\n' + t;
    });
  }
  return todo;
}

const INVOCADAS = new Set();
function llamar(ctx, nombre, fn, args){
  const cadena = fn.apply(null, args || []);
  assert.equal(typeof cadena, 'string', nombre + ' devuelve string');
  INVOCADAS.add(nombre);
  return cadena;
}

/* ---------- pantallas del inventario (filas 1–17 del plan) ---------- */
function pantallas(){
  return [
    {
      id: '1_cabecera_estado_aviso',
      funciones: ['panelHTML', 'estadoLineaHTML', 'avisoCambioHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          out.push(llamar(ctx, 'panelHTML', inv.panelHTML));
          out.push(llamar(ctx, 'estadoLineaHTML', inv.estadoLineaHTML));
          out.push(llamar(ctx, 'avisoCambioHTML', inv.avisoCambioHTML));
          return out;
        },
        function(ctx, inv){
          inv.D.avisoCambio = true;
          inv.D.esperandoPublicacion = true;
          comoPresidente(ctx);
          return [
            llamar(ctx, 'avisoCambioHTML', inv.avisoCambioHTML),
            llamar(ctx, 'estadoLineaHTML', inv.estadoLineaHTML),
          ];
        },
        function(ctx, inv){
          inv.D.inline = true;
          inv.D.panelConexion = true;
          inv.D.probado = true;
          return [
            llamar(ctx, 'panelHTML', inv.panelHTML),
            llamar(ctx, 'estadoLineaHTML', inv.estadoLineaHTML),
          ];
        },
      ],
    },
    {
      id: '2_cancha_capas',
      funciones: ['canchaCardHTML', 'capasHTML', 'capaInteriorHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          out.push(llamar(ctx, 'canchaCardHTML', inv.canchaCardHTML, [true]));
          for (const capa of ['estado', 'pos', 'ataque', 'defensa', 'marcaje']){
            inv.D.capa = capa;
            inv.D.sel = 5;
            out.push(llamar(ctx, 'canchaCardHTML', inv.canchaCardHTML, [true]));
            out.push(llamar(ctx, 'capasHTML', inv.capasHTML));
            out.push(llamar(ctx, 'capaInteriorHTML', inv.capaInteriorHTML, [inv.D.mio, false]));
          }
          inv.D.capa = 'estado';
          inv.D.sel = null;
          inv.D.modoIntercambio = { casilla: 5 };
          out.push(llamar(ctx, 'canchaCardHTML', inv.canchaCardHTML, [true]));
          out.push(llamar(ctx, 'capasHTML', inv.capasHTML));
          return out;
        },
      ],
    },
    {
      id: '3_tarjeta_jugador',
      funciones: ['posInfoHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          out.push(llamar(ctx, 'posInfoHTML', inv.posInfoHTML));
          inv.D.sel = 4;
          out.push(llamar(ctx, 'posInfoHTML', inv.posInfoHTML));
          return out;
        },
      ],
    },
    {
      id: '4_menu_ruta',
      funciones: ['menuHTML', 'rutaHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.menu = null;
          out.push(llamar(ctx, 'menuHTML', inv.menuHTML, [false]));
          out.push(llamar(ctx, 'rutaHTML', inv.rutaHTML));
          for (const menu of ['alineacion', 'equipo', 'estrategia', 'individual', 'lanzador', 'rapida', 'rival']){
            inv.D.menu = menu;
            if (menu === 'individual') inv.D.indSlot = 5;
            out.push(llamar(ctx, 'menuHTML', inv.menuHTML, [false]));
            out.push(llamar(ctx, 'rutaHTML', inv.rutaHTML));
          }
          inv.D.menu = 'individual'; inv.D.indSlot = 5; inv.D.sel = 5;
          out.push(llamar(ctx, 'canchaCardHTML', inv.canchaCardHTML, [true]));
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          return out;
        },
      ],
    },
    {
      id: '5_alineacion_esquemas',
      funciones: ['esquemaSubHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.menu = 'alineacion';
          inv.D.esqSel = null;
          out.push(llamar(ctx, 'esquemaSubHTML', inv.esquemaSubHTML));
          inv.D.esqSel = 0;
          inv.D.varSel = 1;
          out.push(llamar(ctx, 'esquemaSubHTML', inv.esquemaSubHTML));
          return out;
        },
      ],
    },
    {
      id: '6_ajustes_equipo',
      funciones: ['ajustesHTML', 'cicloHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.menu = 'equipo';
          out.push(llamar(ctx, 'ajustesHTML', inv.ajustesHTML));
          inv.D.mio.aj.sistema = 1;
          out.push(llamar(ctx, 'ajustesHTML', inv.ajustesHTML));
          out.push(llamar(ctx, 'cicloHTML', inv.cicloHTML, ['Nivel', ['A', 'B', 'C'], 1, 'ajuste', 'nivel']));
          return out;
        },
      ],
    },
    {
      id: '7_ajustes_estrategia',
      funciones: ['estrategiaHTML'],
      escenarios: [
        function(ctx, inv){
          inv.D.menu = 'estrategia';
          return [llamar(ctx, 'estrategiaHTML', inv.estrategiaHTML)];
        },
      ],
    },
    {
      id: '8_config_individual_rival',
      funciones: ['individualHTML', 'rivalesHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.menu = 'individual';
          inv.D.indSlot = null;
          out.push(llamar(ctx, 'individualHTML', inv.individualHTML));
          inv.D.indSlot = 5;
          inv.D.sel = 5;
          inv.D.capa = 'ataque';
          out.push(llamar(ctx, 'individualHTML', inv.individualHTML));
          inv.D.indSlot = 6;
          inv.D.mio.slots[6].mark = 2;
          inv.D.mio.slots[6].rival = 9;
          inv.D.capa = 'marcaje';
          inv.D.rivalAbierta = false;
          out.push(llamar(ctx, 'individualHTML', inv.individualHTML));
          out.push(llamar(ctx, 'rivalesHTML', inv.rivalesHTML, [inv.D.mio.slots[6]]));
          inv.D.rivalAbierta = true;
          out.push(llamar(ctx, 'individualHTML', inv.individualHTML));
          out.push(llamar(ctx, 'rivalesHTML', inv.rivalesHTML, [inv.D.mio.slots[6]]));
          out.push(llamar(ctx, 'canchaCardHTML', inv.canchaCardHTML, [true]));
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          inv.D.indSlot = 0;
          out.push(llamar(ctx, 'individualHTML', inv.individualHTML));
          return out;
        },
      ],
    },
    {
      id: '9_lanzador_capitan',
      funciones: ['lanzadoresHTML'],
      escenarios: [
        function(ctx, inv){
          inv.D.menu = 'lanzador';
          return [llamar(ctx, 'lanzadoresHTML', inv.lanzadoresHTML)];
        },
      ],
    },
    {
      id: '10_config_rapida',
      funciones: ['rapidaHTML'],
      escenarios: [
        function(ctx, inv){
          inv.D.menu = 'rapida';
          inv.D.msg = { t:'Config. rápida: ya tiene esos valores.', w:false };
          return [llamar(ctx, 'rapidaHTML', inv.rapidaHTML)];
        },
      ],
    },
    {
      id: '11_rival',
      funciones: ['rivalCardHTML'],
      escenarios: [
        function(ctx, inv){
          inv.D.menu = 'rival';
          return [llamar(ctx, 'rivalCardHTML', inv.rivalCardHTML)];
        },
      ],
    },
    {
      id: '12_lista_plantel',
      funciones: ['listaHTML', 'filaHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          inv.D.sel = 5;
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          out.push(llamar(ctx, 'filaHTML', inv.filaHTML, [inv.D.mio, 3, 3, 'titular', false]));
          out.push(llamar(ctx, 'filaHTML', inv.filaHTML, [inv.D.mio, 11, 11, 'suplente', false]));
          out.push(llamar(ctx, 'filaHTML', inv.filaHTML, [inv.D.mio, 23, 23, 'reserva', false]));
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, true]));
          inv.D.mio.cambiosRestantes = 0;
          inv.D.st.partidoEmpezado = true;
          inv.D.st.momento = 'jugando';
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          inv.D.mio.cond = null;
          inv.D.mio.fat = null;
          out.push(llamar(ctx, 'listaHTML', inv.listaHTML, [inv.D.mio, false]));
          return out;
        },
      ],
    },
    {
      id: '13_ficha_comparacion',
      funciones: ['fichaHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.ver = 5;
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          inv.D.ver = 11;
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          inv.D.ver = null;
          inv.D.cmp = { tipo:'cambio', casilla: 5, entra: 15 };
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          inv.D.cmp = { tipo:'intercambio', a: 5, b: 6 };
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          /* Ramas simples (sin MEJORAS_CAMBIO): también son pantalla 13. */
          const MC = ctx.MEJORAS_CAMBIO;
          ctx.MEJORAS_CAMBIO = null;
          inv.D.cmp = { tipo:'cambio', casilla: 5, entra: 15 };
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          inv.D.cmp = { tipo:'intercambio', a: 5, b: 6 };
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          inv.D.cmp = null;
          inv.D.ver = 5;
          out.push(llamar(ctx, 'fichaHTML', inv.fichaHTML));
          ctx.MEJORAS_CAMBIO = MC;
          /* Las piezas compartidas de mejoras-cambio.js también se renderizan. */
          if (MC){
            const jugador = inv.D.nombresPropios.get(105);
            const otro = inv.D.nombresPropios.get(115);
            out.push(MC.htmlFicha(jugador, { rol:'sale' }));
            out.push(MC.htmlPanel(jugador, otro, { onVolver:'fvCmpVolver', onConfirmar:'fvCmpConfirmar', casillas:{ sale:'CCD', entra:'CC' } }));
          }
          return out;
        },
      ],
    },
    {
      id: '14_pedido_y_pedidos_admin',
      funciones: ['pedidoHTML', 'pedidosAdminHTML', 'pedidoEstadoHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          conCola(inv);
          out.push(llamar(ctx, 'pedidoHTML', inv.pedidoHTML));
          out.push(llamar(ctx, 'pedidosAdminHTML', inv.pedidosAdminHTML));
          out.push(llamar(ctx, 'pedidoEstadoHTML', inv.pedidoEstadoHTML));
          inv.D.pedidoAbierto = true;
          out.push(llamar(ctx, 'pedidoHTML', inv.pedidoHTML));
          return out;
        },
        function(ctx, inv){
          const out = [];
          comoPresidente(ctx);
          conCola(inv);
          conPedidoPendiente(inv);
          out.push(llamar(ctx, 'pedidoHTML', inv.pedidoHTML));
          out.push(llamar(ctx, 'pedidoEstadoHTML', inv.pedidoEstadoHTML));
          inv.D.pedidoAbierto = true;
          out.push(llamar(ctx, 'pedidoHTML', inv.pedidoHTML));
          return out;
        },
        function(ctx, inv){
          const out = [];
          conPedidosAdmin(inv);
          conCola(inv);
          inv.D.pedidoVer = 'pa1';
          inv.D.pedidoMsg = { t:'Pedido enviado al juego.', w:false };
          out.push(llamar(ctx, 'pedidosAdminHTML', inv.pedidosAdminHTML));
          inv.D.pedidoVer = null;
          inv.D.pedidoMsg = null;
          out.push(llamar(ctx, 'pedidosAdminHTML', inv.pedidosAdminHTML));
          return out;
        },
      ],
    },
    {
      id: '15_alineacion_auto',
      funciones: ['autoPanelHTML', 'autoCapaHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.auto = { fase:'menu', modo:null, cambios:[], marcados:[], como:false };
          out.push(llamar(ctx, 'autoPanelHTML', inv.autoPanelHTML));
          out.push(llamar(ctx, 'autoCapaHTML', inv.autoCapaHTML, [inv.D.mio, false]));
          inv.D.auto = { fase:'vacio', modo:'mejor', cambios:[], marcados:[], como:true };
          out.push(llamar(ctx, 'autoPanelHTML', inv.autoPanelHTML));
          conAutoVista(inv);
          out.push(llamar(ctx, 'autoPanelHTML', inv.autoPanelHTML));
          out.push(llamar(ctx, 'autoCapaHTML', inv.autoCapaHTML, [inv.D.mio, false]));
          return out;
        },
      ],
    },
    {
      id: '16_vacios_conexion_admin',
      funciones: ['estadoVacioHTML', 'conexionPanelHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.conexion = 'sin-conexion';
          inv.D.fallos = 4;
          inv.D.error = 'puente apagado';
          out.push(llamar(ctx, 'estadoVacioHTML', inv.estadoVacioHTML));
          out.push(llamar(ctx, 'conexionPanelHTML', inv.conexionPanelHTML));
          inv.D.panelConexion = true;
          inv.D.probado = true;
          out.push(llamar(ctx, 'conexionPanelHTML', inv.conexionPanelHTML));
          inv.D.conexion = 'juego-cerrado';
          out.push(llamar(ctx, 'estadoVacioHTML', inv.estadoVacioHTML));
          inv.D.conexion = 'sin-partido';
          out.push(llamar(ctx, 'estadoVacioHTML', inv.estadoVacioHTML));
          inv.D.conexion = 'iniciando';
          out.push(llamar(ctx, 'estadoVacioHTML', inv.estadoVacioHTML));
          return out;
        },
        function(ctx, inv){
          const out = [];
          inv.D.fuente = 'defecto';
          inv.D.conexion = 'defecto';
          inv.D.avisoVivo = true;
          out.push(llamar(ctx, 'avisoVivoHTML', inv.avisoVivoHTML));
          inv.D.avisoVivo = false;
          inv.D.st = { partidoCargado:false, partidoEmpezado:false, alineacionAbierta:false };
          inv.D.conexion = 'sin-conexion';
          inv.D.mio = null;
          out.push(llamar(ctx, 'estadoVacioHTML', inv.estadoVacioHTML));
          return out;
        },
      ],
    },
    {
      id: '17_formacion_por_defecto',
      funciones: ['panelHTML'],
      escenarios: [
        function(ctx, inv){
          const out = [];
          inv.D.fuente = 'defecto';
          inv.D.conexion = 'defecto';
          inv.D.st = { partidoCargado:true, partidoEmpezado:false, alineacionAbierta:true, puedeEscribir:true };
          inv.D.rival = null;
          inv.D.cond = null;
          out.push(llamar(ctx, 'panelHTML', inv.panelHTML));
          conCola(inv);
          inv.D.pedido = null;
          out.push(llamar(ctx, 'panelHTML', inv.panelHTML));
          return out;
        },
        function(ctx, inv){
          const out = [];
          inv.D.fuente = 'defecto';
          inv.D.conexion = 'defecto';
          inv.D.st = { partidoCargado:true, partidoEmpezado:false, alineacionAbierta:true, puedeEscribir:true };
          inv.D.rival = null;
          inv.D.inline = true;
          inv.D.avisoVivo = true;
          out.push(llamar(ctx, 'panelHTML', inv.panelHTML));
          return out;
        },
      ],
    },
  ];
}

async function generar(ctx){
  const inv = ctx.__FV_INV;
  await inv.cargarConfiguracionRapida();
  INVOCADAS.clear();
  const salida = {};
  const todasFunciones = new Set();
  for (const pantalla of pantallas()){
    const html = ejecutar(ctx, pantalla.escenarios);
    const handlers = normalizar(handlersDe(html));
    salida[pantalla.id] = {
      funciones: pantalla.funciones,
      handlers: handlers,
    };
    pantalla.funciones.forEach(function(f){ todasFunciones.add(f); });
  }
  /* Sanidad: cada función del inventario se renderizó al menos una vez. */
  for (const nombre of todasFunciones){
    assert.ok(INVOCADAS.has(nombre), 'la función ' + nombre + ' se renderizó al menos una vez');
  }
  return { version: 1, actualizado: 'R0', pantallas: salida };
}

(async function main(){
  const ctx = crearContexto();
  const actual = await generar(ctx);
  const actualizar = process.argv.includes('--actualizar');
  if (actualizar){
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, JSON.stringify(actual, null, 2) + '\n', 'utf8');
    console.log('Inventario actualizado: ' + path.relative(RAIZ, FIXTURE));
  }
  assert.ok(fs.existsSync(FIXTURE), 'falta tools/fixtures/rediseno-inventario.json (corre con --actualizar)');
  const congelado = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  assert.ok(congelado && congelado.pantallas && typeof congelado.pantallas === 'object',
    'el fixture tiene la lista de pantallas');

  const fallos = [];
  let total = 0;
  for (const id of Object.keys(congelado.pantallas)){
    const esperado = congelado.pantallas[id].handlers || [];
    const presentes = new Map(((actual.pantallas[id] && actual.pantallas[id].handlers) || []).map(function(h){
      return [h.attr + '|' + h.fn, h];
    }));
    const reemplazos = REEMPLAZOS[id] || {};
    for (const h of esperado){
      total++;
      const clave = h.attr + '|' + h.fn;
      if (presentes.has(clave)) continue;
      let nuevo = reemplazos[h.fn];
      let attrNuevo = h.attr;
      if (nuevo && typeof nuevo === 'object'){ attrNuevo = nuevo.attr || h.attr; nuevo = nuevo.fn; }
      if (nuevo && presentes.has(attrNuevo + '|' + nuevo)) continue;
      fallos.push(id + ': desapareció ' + h.attr + ' → ' + h.fn + ' (' + (h.ejemplos || []).join(', ') + ')');
    }
  }
  if (fallos.length){
    console.error('R0 inventario — handlers desaparecidos:\n  ' + fallos.join('\n  '));
    process.exit(1);
  }
  const resumen = Object.keys(actual.pantallas).map(function(id){
    return id + ': ' + actual.pantallas[id].handlers.length;
  }).join(' · ');
  console.log('OK R0 inventario — ' + total + ' handlers congelados en ' + Object.keys(congelado.pantallas).length + ' pantallas');
  console.log('  ' + resumen);
})().catch(function(e){
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
