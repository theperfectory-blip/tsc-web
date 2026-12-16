/* FV29 — lesionados con semanas de baja (lectura en vivo).
   1. Condición: la flecha ≥ 8 es «lesionado» (se vio 10 y 11) y 5..7 es «vuelve
      de una lesión» (FV35); 0..4 siguen siendo las flechas.
   2. Texto: «Lesionado · N semana(s)» (singular con 1) en el título del ícono de
      la cancha, en la lista del plantel y en la ficha. Sin semanas o sin dato,
      solo «Lesionado». Las semanas no aplican a quien no está lesionado.
   3. Modelo: `semanasLesion` del puente pasa a `sem` (igual que `cond`). Sin el
      campo (puente viejo) no se rompe nada y no hay semanas.
   4. Remoto: la publicación FV25 lleva el /leer entero (`lecturaJson`); el
      presidente lo decodifica y sale con las mismas semanas.
   5. Defecto: estadoBoton() informa `semanas` (mismo mecanismo que FV24D).

   node tools/test-fv29-lesion.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const js = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = js.indexOf(inicio);
  const b = js.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'no se encuentra ' + inicio);
  return js.slice(a, b);
}

const TEXTO_COND = ['Excelente', 'Buena', 'Normal', 'Baja', 'Muy baja', 'Lesionado', 'Vuelve de lesión'];
const SVG_COND = ['<path d="M12 19V5"/>', '<path d="M7 17 17 7"/>', '<path d="M5 12h14"/>',
  '<path d="M7 7l10 10"/>', '<path d="M12 5v14"/>', '<path d="M12 5v14"/><path d="M5 12h14"/>',
  '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'];
const num = v => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const esc = v => String(v == null ? '' : v);
const escA = v => String(v == null ? '' : v);

/* ---------- condición, texto y render (rango de funciones de condición) ---------- */
const ctxCond = { num, escA, TEXTO_COND, SVG_COND, Map };
vm.createContext(ctxCond);
vm.runInContext(extraer('function condIcono(', 'function tieneCondiciones(')
  + '\nthis.icono=condIcono; this.mini=condMini; this.mapa=condicionesDeEquipos;'
  + ' this.defecto=condicionesDefectoDe; this.semanas=semanasDeEquipos; this.igual=igualLista;'
  + ' this.texto=textoCondicion; this.condicion=condicionDe; this.etiqueta=etiquetaCondicion;'
  + ' this.lesionado=COND_LESIONADO; this.vuelta=COND_VUELTA;', ctxCond);

assert.equal(ctxCond.lesionado, 5, 'FV29 · el lesionado se dibuja con el índice 5');
assert.equal(ctxCond.vuelta, 6, 'FV35 · «vuelve de lesión» se dibuja con el índice 6');
assert.equal(ctxCond.condicion(10), 5, 'FV29 · la flecha 10 es lesionado');
assert.equal(ctxCond.condicion(11), 7, 'FV35D · la flecha 11 es lesión larga (cruz roja), también lesionado');
assert.equal(ctxCond.condicion(7), 6, 'FV35 · la flecha 7 es «vuelve de lesión», no lesionado');
assert.equal(ctxCond.condicion(5), 6, 'FV35 · las flechas 5 y 6 se tratan como la 7');
assert.equal(ctxCond.condicion(6), 6, 'FV35 · la flecha 6 es «vuelve de lesión»');
assert.equal(ctxCond.condicion(4), 4, 'FV29 · la flecha 4 (gris) sigue siendo flecha');
assert.equal(ctxCond.condicion(0), 0, 'FV29 · la flecha 0 (roja) sigue siendo flecha');
assert.equal(ctxCond.condicion(null), null, 'FV29 · sin dato no hay condición');
assert.equal(ctxCond.etiqueta(10), 'Lesionado', 'FV29 · etiqueta de la flecha 10');

assert.equal(ctxCond.texto(5, 2), 'Lesionado · 2 semanas', 'FV29 · dos semanas en plural');
assert.equal(ctxCond.texto(5, 1), 'Lesionado · 1 semana', 'FV29 · una semana en singular');
assert.equal(ctxCond.texto(5, 0), 'Lesionado', 'FV29 · cero semanas, solo «Lesionado»');
assert.equal(ctxCond.texto(5, undefined), 'Lesionado', 'FV29 · sin semanas (puente viejo), solo «Lesionado»');
assert.equal(ctxCond.texto(5, null), 'Lesionado', 'FV29 · semanas null, solo «Lesionado»');
assert.equal(ctxCond.texto(2, 3), 'Normal', 'FV29 · las semanas no cambian a quien no está lesionado');

const icono2 = ctxCond.icono(10, 2);
assert.match(icono2, /fv-cond c5/, 'FV29 · el ícono del lesionado usa la clase c5');
assert.match(icono2, /title="Estado: Lesionado · 2 semanas"/, 'FV29 · el título de la lista dice las semanas');
assert.match(icono2, /aria-label="Estado: Lesionado · 2 semanas"/, 'FV29 · el aria-label dice las semanas');
assert.match(ctxCond.icono(10), /title="Estado: Lesionado"/, 'FV29 · sin semanas, solo «Lesionado»');
assert.equal(ctxCond.icono(null), '', 'FV29 · sin condición no se dibuja ícono');
const mini1 = ctxCond.mini(10, 'left:10%;top:20%;', 1);
assert.match(mini1, /fv-dotcond c5/, 'FV29 · el punto de la cancha es lesionado');
assert.match(mini1, /title="Estado: Lesionado · 1 semana"/, 'FV29 · el título de la cancha dice la semana');
assert.equal(ctxCond.mini(null, 'left:1%;top:1%;', 2), '', 'FV29 · sin condición no hay punto');

/* Lesionado sin semanas no deja hueco extra ni rompe el texto. */
assert.match(ctxCond.mini(10, 'left:1%;top:1%;'), /title="Estado: Lesionado"/, 'FV29 · la cancha sin semanas no se rompe');

/* ---------- semanas por registro (estadoBoton, mismo mecanismo que FV24D) ---------- */
const equiposVivo = [
  { ids: [101, 102, 103], condiciones: [10, 2, null], semanas: [2, 0, null] },
  { ids: [201], condiciones: [4], semanas: [0] },
];
const mapaCond = ctxCond.mapa(equiposVivo);
assert.equal(mapaCond.get(101), 5, 'FV29 · el registro 101 queda lesionado');
assert.equal(mapaCond.get(102), 2, 'FV29 · el registro 102 conserva su flecha');
const mapaSem = ctxCond.semanas(equiposVivo);
assert.equal(mapaSem.get(101), 2, 'FV29 · el registro 101 tiene 2 semanas');
assert.equal(mapaSem.get(102), 0, 'FV29 · el registro 102 sano (0 semanas)');
assert.equal(mapaSem.has(103), false, 'FV29 · sin dato de semanas no entra al mapa');

const defecto = ctxCond.defecto({ ids: [101, 102, 999] }, mapaSem);
assert.deepEqual(Array.from(defecto), [2, 0, null], 'FV29 · en defecto las semanas salen por índice de plantel');
assert.equal(ctxCond.defecto({ ids: [7, 8] }, mapaSem), null, 'FV29 · sin registros del equipo no hay semanas');
assert.equal(ctxCond.semanas([{ ids: [101], condiciones: [10] }]).size, 0,
  'FV29 · si estadoBoton() no informa semanas, no hay nada');
assert.equal(ctxCond.defecto({ ids: [101] }, ctxCond.semanas([{ ids: [101], condiciones: [10] }])), null,
  'FV29 · puente sin semanas: la fuente defecto no las inventa');

/* Igualdad de listas (aplicar sin repintar dos veces). */
assert.equal(ctxCond.igual(null, null), true, 'FV29 · null y null son iguales');
assert.equal(ctxCond.igual([0, 5], [0, 5]), true, 'FV29 · listas iguales');
assert.equal(ctxCond.igual(null, [1]), false, 'FV29 · null y lista no son iguales');
assert.equal(ctxCond.igual([1], null), false, 'FV29 · lista y null no son iguales');
assert.equal(ctxCond.igual([0, 5], [0, 2]), false, 'FV29 · cambia una posición, cambia la lista');

/* ---------- ficha del jugador ---------- */
const ctxFicha = { condicionDe: ctxCond.condicion, COND_LESIONADO: 5, COND_LESION_LARGA: 7, textoCondicion: ctxCond.texto,
  condIcono: ctxCond.icono, esc };
vm.createContext(ctxFicha);
vm.runInContext(extraer('function lesionFichaHTML(', 'function fichaHTML(')
  + extraer('function esLesion(', 'function textoCondicion(') + '\nthis.lesion=lesionFichaHTML;', ctxFicha);

const conLesion = ctxFicha.lesion({ cond: [0, 10, 2], sem: [0, 2, 0] }, 1);
assert.match(conLesion, /class="fv-lesion"/, 'FV29 · la ficha muestra el bloque de lesión');
assert.match(conLesion, /<span>Lesionado · 2 semanas<\/span>/, 'FV29 · la ficha dice las semanas');
assert.match(conLesion, /fv-cond c5/, 'FV29 · la ficha lleva la flecha de lesionado');
assert.match(ctxFicha.lesion({ cond: [0, 10] }, 1), /<span>Lesionado<\/span>/,
  'FV29 · la ficha sin semanas dice solo «Lesionado»');
assert.match(ctxFicha.lesion({ cond: [0, 10], sem: [0, 1] }, 1), /<span>Lesionado · 1 semana<\/span>/,
  'FV29 · la ficha con una semana va en singular');
assert.equal(ctxFicha.lesion({ cond: [0, 2], sem: [0, 2] }, 1), '', 'FV29 · sin lesión la ficha no agrega nada');
assert.equal(ctxFicha.lesion({ cond: null }, 0), '', 'FV29 · sin condiciones no hay bloque');
assert.equal(ctxFicha.lesion({ cond: [10] }, 9), '', 'FV29 · un índice sin dato no hay bloque');

/* ---------- modelo: semanasLesion del puente → sem ---------- */
const ctxModelo = {
  num,
  AJUSTES: [['nivel', 'nivelAtaqueDefensa'], ['sistema', 'sistemaDefensivo'], ['linea', 'lineaDefensiva'],
    ['presion', 'zonaPresion'], ['offside', 'fueraDeJuego'], ['contra', 'contraataque']],
  util: function(){ return null; },
  CODIGO_SIGLA: {},
  flechasDeBytes: function(){ return []; },
  filaLateral: function(l){ return l; },
  indiceDe: function(v, respaldo){ const n = num(v); return n != null ? n : (num(respaldo) != null ? num(respaldo) : null); },
  Map,
};
vm.createContext(ctxModelo);
vm.runInContext(extraer('function modeloDe(', 'function mismaAlineacion(') + '\nthis.modelo=modeloDe;', ctxModelo);

const ids = Array.from({ length: 32 }, (_, i) => 500 + i);
const orden = Array.from({ length: 32 }, (_, i) => i);
const slots = Array.from({ length: 11 }, (_, i) => ({ casilla: i, indice: i, id: ids[i], pos: i === 0 ? 'PT' : 'CT', codigo: 1, prof: 10 + i, lat: 20 }));
const semanasPuente = Array.from({ length: 32 }, () => 0);
semanasPuente[3] = 2;
semanasPuente[7] = 1;
const estadoPuente = Array.from({ length: 32 }, () => 2);
estadoPuente[3] = 10;
estadoPuente[7] = 10;

const eqNuevo = { lado: 'local', ids, orden, slots, estadoJugador: estadoPuente, semanasLesion: semanasPuente };
const mNuevo = ctxModelo.modelo(eqNuevo, 'local');
assert.equal(mNuevo.cond[3], 10, 'FV29 · el modelo guarda la flecha 10 tal cual');
assert.equal(mNuevo.sem[3], 2, 'FV29 · el modelo lleva las 2 semanas del índice 3');
assert.equal(mNuevo.sem[7], 1, 'FV29 · el modelo lleva 1 semana del índice 7');
assert.equal(mNuevo.sem[0], 0, 'FV29 · sano = 0 semanas');
assert.equal(mNuevo.sem.length, 32, 'FV29 · una semana por índice de plantel');

const eqViejo = { lado: 'local', ids, orden, slots, estadoJugador: estadoPuente };
const mViejo = ctxModelo.modelo(eqViejo, 'local');
assert.equal(mViejo.sem, null, 'FV29 · puente viejo sin semanasLesion: sem es null, sin romper');
assert.equal(mViejo.cond[3], 10, 'FV29 · puente viejo: la flecha sigue igual');

/* ---------- publicación remota: vivo_estado → presidente ---------- */
const ctxVe = { console, JSON, Date, Math, String, Object, Array, Number, Promise, Error, RegExp, Set, Map };
ctxVe.window = ctxVe;
ctxVe.globalThis = ctxVe;
vm.createContext(ctxVe);
vm.runInContext(fs.readFileSync(path.join(JS, 'vivo-estado.js'), 'utf8') + '\n', ctxVe, { filename: 'vivo-estado.js' });
const VE = vm.runInContext('VIVO_ESTADO', ctxVe);
assert.ok(VE && VE.codificar && VE.decodificar, 'FV29 · vivo-estado expone codificar y decodificar');

const estadoPublicado = { partidoCargado: true, alineacionAbierta: true, puedeEscribir: true };
const lecturaPublicada = {
  ok: true,
  estado: estadoPublicado,
  equipos: [{ lado: 'local', ids, orden, slots, estadoJugador: estadoPuente, semanasLesion: semanasPuente }],
};
const cod = VE.codificar(estadoPublicado, lecturaPublicada, null);
assert.ok(cod && cod.lecturaJson, 'FV29 · la lectura entra en el doc publicado');
const doc = VE.decodificar({ estadoJson: cod.estadoJson, lecturaJson: cod.lecturaJson, firmas: cod.firmas });
assert.ok(doc && doc.lectura, 'FV29 · el presidente decodifica la lectura');
const eqRemoto = doc.lectura.equipos[0];
assert.deepEqual(eqRemoto.semanasLesion, semanasPuente, 'FV29 · las semanas llegan al presidente remoto');
const mRemoto = ctxModelo.modelo(eqRemoto, 'local');
assert.equal(mRemoto.sem[3], 2, 'FV29 · el presidente remoto ve 2 semanas en el índice 3');

const cod2 = VE.codificar(estadoPublicado, { ok: true, estado: estadoPublicado, equipos: [{ lado: 'local', ids, orden, slots, estadoJugador: estadoPuente }] }, null);
const doc2 = VE.decodificar({ estadoJson: cod2.estadoJson, lecturaJson: cod2.lecturaJson, firmas: cod2.firmas });
assert.equal(doc2.lectura.equipos[0].semanasLesion, undefined, 'FV29 · puente viejo publica sin el campo');
assert.equal(ctxModelo.modelo(doc2.lectura.equipos[0], 'local').sem, null, 'FV29 · el remoto sin semanas no las inventa');

/* ---------- defecto: estadoBoton() informa `semanas` ---------- */
assert.match(js, /semanas: Array\.isArray\(eq\.sem\) \? eq\.sem\.slice\(\) : null/,
  'FV29 · estadoBotonDe informa las semanas de cada equipo');
assert.match(js, /const sem = condicionesDefectoDe\(m, semanasDeEquipos\(equipos\)\);/,
  'FV29 · la fuente defecto arma las semanas con el mismo mecanismo que las condiciones');

/* ---------- cableado en la cancha, la lista y la ficha ---------- */
assert.match(js, /esProgramado\(\) \? condDesconocidaHTML\(posCond, i, true, selCond\) : condMini\(m\.cond \? m\.cond\[idx\] : null, posCond, m\.sem \? m\.sem\[idx\] : null, i, selCond\)/,
  'FV29 · la cancha pasa las semanas al punto');
assert.match(js, /condIcono\(cond, semanas\)/, 'FV29 · la lista del plantel pasa las semanas al ícono');
assert.match(js, /lesionFichaHTML\(m, indice\)/, 'FV29 · la ficha del jugador (panel) muestra la lesión');
assert.match(js, /const COND_LESIONADO = 5;/, 'FV29 · la constante del lesionado está declarada');
assert.match(js, /function lesionFichaHTML\(m, indice\)\{[\s\S]*?esc\(textoCondicion\(i, semanas\)\)/,
  'FV29 · el texto de la ficha se escapa');
assert.match(css, /\.fv-root \.fv-lesion\{/, 'FV29 · la ficha tiene su estilo de lesión');

/* Sin emojis en lo que se pinta (AGENTS.md: íconos Lucide). */
const nuevoTexto = extraer('const COND_LESIONADO = 5;', 'function etiquetaCondicion(')
  + extraer('function lesionFichaHTML(', 'function fichaHTML(');
assert.doesNotMatch(nuevoTexto, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'FV29 · sin emojis en lo nuevo');

console.log('OK FV29 · lesionados con semanas (flecha 10, texto con semanas, ficha, cancha, plantel, remoto, defecto)');
