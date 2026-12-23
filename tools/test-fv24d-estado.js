/* FV24D — flechas de estado (condición física) en las dos fuentes.
   1. En vivo: la cancha (capa «estado») y todas las filas del plantel
      (titulares, suplentes y reservas) muestran la flecha del puente.
   2. Por defecto: si el puente tiene un partido del equipo, el mapa
      registro → condición de estadoBoton() se lleva al modelo y se dibuja
      igual; sin condiciones no se reserva el hueco.
   3. Layout: la ficha/aviso de la cancha mide según contenido y los botones
      del menú van centrados. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = js.indexOf(inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'no se encuentra ' + inicio);
  return js.slice(a, b);
}

const TEXTO_COND = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien', 'Sin dato'];
const SVG_COND = ['<path d="m12 19 6-6"/>', '<path d="m12 18 5-5"/>', '<path d="M5 12h14"/>',
  '<path d="m12 6 5 5"/>', '<path d="m12 5 6 6"/>', '<path d="M6 6l12 12"/>'];
const num = v => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const esc = v => String(v == null ? '' : v);
const escA = v => String(v == null ? '' : v);

/* ---------- funciones puras de condición ---------- */
const ctxCond = { num, escA, TEXTO_COND, SVG_COND, Map };
vm.createContext(ctxCond);
vm.runInContext(extraer('function condIcono(', 'function tieneCondiciones(')
  + '\nthis.icono=condIcono; this.mini=condMini; this.mapa=condicionesDeEquipos;'
  + ' this.defecto=condicionesDefectoDe; this.semanas=semanasDeEquipos; this.igual=igualLista;', ctxCond);

assert.match(ctxCond.icono(0), /fv-cond c0/, 'FV24D · la flecha de lista usa la clase del estado');
assert.match(ctxCond.icono(4), /fv-cond c4/, 'FV24D · el gris también se dibuja');
assert.match(ctxCond.mini(2, 'left:10%;top:20%;'), /fv-dotcond c2/, 'FV24D · la flecha de la cancha usa la clase del estado');

/* Vivo: el puente da ids y estadoJugador por índice de plantel. El mapa
   registro → condición conserva los null (un jugador sin dato). */
const equiposVivo = [
  { ids: [101, 102, 103], condiciones: [0, 2, null] },
  { ids: [201], condiciones: [4] },
];
const mapa = ctxCond.mapa(equiposVivo);
assert.equal(mapa.get(101), 0, 'FV24D · el registro 101 queda en rojo');
assert.equal(mapa.get(201), 4, 'FV24D · el registro 201 queda en gris');
assert.equal(mapa.has(103), false, 'FV24D · una condición null no entra al mapa');

/* Defecto: el modelo tiene los registros del plantel publicado; se arma una
   condición por índice de plantel (el mismo que usan las filas y la cancha). */
const modeloDefecto = { ids: [101, 201, 999], cond: null };
const condDefecto = ctxCond.defecto(modeloDefecto, mapa);
assert.deepEqual(Array.from(condDefecto), [0, 4, null], 'FV24D · el defecto toma las condiciones por registro');
assert.equal(ctxCond.defecto({ ids: [7, 8] }, mapa), null, 'FV24D · sin registros del equipo no hay flechas');
assert.equal(ctxCond.defecto({ ids: [7] }, new Map()), null, 'FV24D · sin mapa no hay flechas');

/* ---------- render del plantel y de la cancha ---------- */
const ctxFila = {
  D: { salidos: [], ver: null, sel: null, banca: null, capa: 'estado' },
  esProgramado: function(){ return false; },
  num, esc, escA, TEXTO_COND, SVG_COND, Map,
  condIcono: ctxCond.icono,
  tieneCondiciones: function(m){ return !!(m && Array.isArray(m.cond) && m.cond.some(v => v != null)); },
  dorsalHTML: function(){ return '<span class="fv-dorsal">9</span>'; },
  staminaHTML: function(){ return ''; },
  fatigaListaHTML: function(){ return ''; },
  deltaHTML: function(){ return ''; },
  nombreDe: function(m, indice){ return 'Jugador ' + indice; },
  jugadorDe: function(){ return null; },
  PPRINCIPAL_SIGLA: {},
  PPRINCIPAL_LINEA: {},
  SIGLA_LINEA: { PT: 'gk', CC: 'mid' },
  enPartido: function(){ return false; },
  cambiosDe: function(){ return null; },
};
vm.createContext(ctxFila);
vm.runInContext(extraer('function filaHTML(', '/* FV18: el dorsal')
  + '\nthis.fila=filaHTML;', ctxFila);

function modelo(cond){
  return {
    orden: Array.from({ length: 32 }, (_, i) => i),
    slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC', x: 10 + i, y: 20 })),
    cola: [],
    cond: cond,
  };
}
const vivo = modelo([0, 2, 1, 3, 4, null, 0, 2, 1, 3, 4]);
const filaVivo = ctxFila.fila(vivo, 0, 0, 'titular', false);
assert.match(filaVivo, /fv-cond c0/, 'FV24D · en vivo la fila del titular muestra la flecha');
assert.match(ctxFila.fila(vivo, 5, 5, 'titular', false), /fv-sincond/,
  'FV24D · si otro jugador tiene flecha, el que no tiene conserva el hueco alineado');
assert.match(filaVivo, /Jugador 0/, 'FV24D · la flecha no reemplaza al nombre');

const defecto = modelo(condDefecto.concat(new Array(29).fill(null)));
assert.match(ctxFila.fila(defecto, 0, 0, 'titular', false), /fv-cond c0/, 'FV24D · en defecto la fila muestra la flecha');
assert.match(ctxFila.fila(defecto, 1, 1, 'suplente', false), /fv-cond c4/, 'FV24D · la banca también la muestra');

const sinCond = modelo(null);
const filaSin = ctxFila.fila(sinCond, 0, 0, 'titular', false);
assert.doesNotMatch(filaSin, /fv-cond|fv-sincond/, 'FV24D · sin condiciones la fila no deja hueco');

/* Cancha: la capa «estado» pinta la flecha en las dos fuentes. */
const ctxCancha = {
  D: { capa: 'estado', sel: null, menu: null, indSlot: null },
  esProgramado: function(){ return false; },
  num, esc, escA, TEXTO_COND, SVG_COND, Map,
  condMini: ctxCond.mini,
  util: function(){
    return { pctX: function(x){ return x; }, pctY: function(y){ return y; } };
  },
  nombreDe: function(){ return 'Jugador'; },
  jugadorDe: function(){ return { dorsal: '9' }; },
  dorsalTexto: function(){ return '9'; },
  SIGLA_LINEA: { PT: 'gk', CC: 'mid' },
};
vm.createContext(ctxCancha);
vm.runInContext(extraer('function previewSlot(', 'function puntosCanchaHTML(') + '\n' + extraer('function puntosCanchaHTML(', 'function canchaHTML(')
  + '\nthis.puntos=puntosCanchaHTML;', ctxCancha);
assert.match(ctxCancha.puntos(vivo, {}), /fv-dotcond c0/, 'FV24D · en vivo la cancha muestra la flecha');
assert.match(ctxCancha.puntos(defecto, {}), /fv-dotcond c0/, 'FV24D · en defecto la cancha también la muestra');
ctxCancha.D.capa = 'posicion';
assert.doesNotMatch(ctxCancha.puntos(vivo, {}), /fv-dotcond/, 'FV24D · con otra capa la flecha no se dibuja');
ctxCancha.D.capa = 'estado';

/* Aplicación al modelo: usa estadoBoton() (BOTON en la fuente defecto). */
const ctxAplicar = {
  D: { fuente: 'defecto', mio: { ids: [101, 201, 999], cond: null } },
  esDefecto: function(){ return true; },
  estadoBotonAhora: function(){ return { conectado: true, equipos: equiposVivo }; },
  condicionesDeEquipos: ctxCond.mapa,
  condicionesDefectoDe: ctxCond.defecto,
  semanasDeEquipos: ctxCond.semanas,
  fatigaDeEquipos: () => new Map(),
  fatigaOcultaDeEquipos: () => new Map(),
  igualLista: ctxCond.igual,
};
vm.createContext(ctxAplicar);
vm.runInContext(extraer('function aplicarCondicionesDefecto(', 'function claveEstado(')
  + '\nthis.aplicar=aplicarCondicionesDefecto;', ctxAplicar);
assert.equal(ctxAplicar.aplicar(), true, 'FV24D · la primera lectura aplica las condiciones');
assert.deepEqual(Array.from(ctxAplicar.D.mio.cond), [0, 4, null], 'FV24D · quedan por índice de plantel');
assert.equal(ctxAplicar.aplicar(), false, 'FV24D · sin cambios no se repinta dos veces');
ctxAplicar.estadoBotonAhora = function(){ return { conectado: false, equipos: [] }; };
assert.equal(ctxAplicar.aplicar(), true, 'FV24D · si el puente deja de informarlas se quitan');
assert.equal(ctxAplicar.D.mio.cond, null, 'FV24D · sin condiciones el modelo no guarda huecos');

/* ---------- layout y botones ---------- */
assert.match(js, /D\.capa === 'estado'[\s\S]*esProgramado\(\) \? condDesconocidaHTML\(posCond, i, true(?:, selCond)?\) : condMini/, 'FV24D · la cancha conserva flechas en defecto y usa el marcador pendiente en programado');
assert.doesNotMatch(js, /D\.capa === 'estado' && !esDefecto\(\)/, 'FV24D · ya no hay exclusión por fuente');

assert.match(css, /\.fv-root \.fv-info-slot\{height:auto;min-height:0/, 'FV24D · la ficha de la cancha no reserva 96 px');
assert.match(css, /\.fv-info-vacio\.fv-info-aviso\{font-size:11\.5px;white-space:nowrap/, 'FV24D · el aviso es una línea chica');
assert.match(css, /\.fv-pitchcol \.fv-card-cancha\{[^}]*gap:5px/, 'FV24D · capas y cancha van pegadas');
assert.match(css, /\.fv-cancha\{padding:2\.5% 6% 2%/, 'FV24D · se redujo el alto vacío sobre la cancha');
assert.match(css, /\.fv-menu-bar \.fv-mi\{justify-content:center;text-align:center;\}/,
  'FV24D · el texto de los botones del menú va centrado');
assert.match(css, /\.fv-bench\.fv-sin-estado \.ep-form-subbtn\.fv-fila\{grid-template-columns:26px minmax\(0,1fr\) 36px auto;\}/,
  'FV24D · sin condiciones el plantel no reserva la columna de la flecha');
assert.match(js, /Toca un punto para configurar al jugador\./, 'FV24D · el aviso es corto');

console.log('OK FV24D · flechas de estado en vivo y por defecto · aviso compacto · menús centrados');
