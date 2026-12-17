/* FV24 — la fuente «defecto» del componente único arma el MISMO pedido de
   formación que armaba el modal viejo (_fc3): «formacion.slots» con slot,
   jugador, prof, lat y posNombre, y «tactica» con solo las diferencias de la
   formación publicada (bloques, estrategia y lanzadores). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const fuente = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'mejoras-page.js'), 'utf8');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const tool = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pes5-tool.js'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');

function extraer(inicio, fin){
  const a = fuente.indexOf(inicio);
  const b = fuente.indexOf(fin, a + 1);
  assert.ok(a >= 0 && b > a, 'no se encuentra ' + inicio);
  return fuente.slice(a, b);
}
const armar = vm.runInNewContext(extraer('function armarTacticaPedido(', '/* Lateral del save:') + '; armarTacticaPedido', { PES5_PLANTILLA });
const aplicarOps = vm.runInNewContext(extraer('function aplicarOpsTactica(', '/* FV24: vuelca el 11') + '; aplicarOpsTactica');
const formacionPedido = vm.runInNewContext(extraer('function formacionPedidoDesdeDraft(', '/* Opcion B:') + '; formacionPedidoDesdeDraft', { PES5_PLANTILLA });

/* Formación publicada completa (los 11, no solo los dos del test de FC2). */
function slotsBase(){
  return Array.from({ length: 11 }, (_, i) => ({
    slot: i,
    prof: i === 0 ? 1 : 10 + i,
    lat: i === 0 ? null : 20 + i * 2,
    pos: i === 0 ? 0 : 1,
    posNombre: i === 0 ? 'PT' : 'CT',
    flechas: [0, 0, 0, 0, 0, 0, 0, 0],
    actitudDef: 1,
  }));
}
const publicada = {
  formacionCompleta: {
    bloques: { principal: { slots: slotsBase(), sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 },
      a: { slots: slotsBase(), sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 },
      b: { slots: slotsBase(), sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 } },
    estrategia: { botones: [0, 1, 2, 3], modo: 0 },
    lanzadores: { cornerIzq: 11, cornerDer: 12, tlLargo: 13, tlCorto: 14, penal: 15, capitan: 16 },
  },
  jugadores: Array.from({ length: 32 }, (_, i) => ({ id: 'r' + (20 + i), slot: i })),
};
const ids = Array.from({ length: 32 }, (_, i) => 20 + i);

/* Un cambio de jugadores tocando dos círculos y una Config. rápida: la cola
   manda el intercambio (solo viaja en «formacion») y las operaciones de la
   opción medida (profundidad, flechas, actitud y ajustes). */
const draftBase = Array.from({ length: 11 }, (_, i) => ({
  id: 'r' + (20 + i),
  x: i === 0 ? 1 : 10 + i,
  y: i === 0 ? 24 : Math.round(1 + ((20 + i * 2) - 6) * 46 / 93),
  pos: i === 0 ? 'PT' : 'CT',
}));
const draftNuevo = JSON.parse(JSON.stringify(draftBase));
[draftNuevo[5].id, draftNuevo[10].id] = [draftNuevo[10].id, draftNuevo[5].id];
// Config. rápida mueve la profundidad del borrador además de la táctica.
draftNuevo[6].x = 26;
const payload = {
  ids,
  orden: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
  slots: draftNuevo.map((s, i) => ({ slot: i, jugador: Number(s.id.slice(1)), prof: s.x, lat: i === 0 ? null : 20 + i * 2, x: s.x, y: s.y, pos: s.pos })),
  items: [
    { txt: 'Intercambio', ops: [{ op: 'intercambiar', casillaA: 5, casillaB: 10 }] },
    { txt: 'Config. rápida: Balance', ops: [
      { op: 'campo', nombre: 'profundidad', casilla: 6, valor: 26 },
      { op: 'campo', nombre: 'flechasAtaque', casilla: 6, indice: 2, valor: 1 },
      { op: 'campo', nombre: 'flechasAtaque', casilla: 6, indice: 4, valor: 1 },
      { op: 'campo', nombre: 'actitudDefensiva', casilla: 6, valor: 0 },
      { op: 'campo', nombre: 'lineaDefensiva', valor: 1 },
      { op: 'campo', nombre: 'zonaPresion', valor: 0 },
      { op: 'campo', nombre: 'fueraDeJuego', valor: 2 },
    ] },
    { txt: 'Estrategia del botón 2', ops: [
      { op: 'campo', nombre: 'modoEstrategia', valor: 1, bloque: 'cabecera' },
      { op: 'campo', nombre: 'estrategiaBoton', valor: 7, indice: 1, bloque: 'cabecera' },
    ] },
    { txt: 'Capitán', ops: [{ op: 'campo', nombre: 'capitan', valor: 4, bloque: 'cabecera' }] },
  ],
};

const tactica = aplicarOps(publicada.formacionCompleta, payload);
assert.equal(publicada.formacionCompleta.bloques.principal.slots[6].prof, 16, 'no muta la publicada');
const parcial = armar(publicada, tactica);
assert.deepEqual(JSON.parse(JSON.stringify(parcial)), {
  bloques: { principal: {
    slots: [{ slot: 6, flechas: [0, 0, 1, 0, 1, 0, 0, 0], actitudDef: 0 }],
    presion: 0, fueraJuego: 2,
  } },
  estrategia: { botones: [0, 7, 2, 3], modo: 1 },
  lanzadores: { capitan: 24 },
}, 'FV24/FV52 · la táctica parcial manda solo flechas y actitud; las posiciones viajan en formacion.slots');

/* «formacion.slots» idéntico al del modal viejo. */
const slots = formacionPedido(draftNuevo);
assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(slots[0]))), ['slot', 'jugador', 'prof', 'lat', 'posNombre'], 'FV24 · mismas claves en formacion.slots');
assert.deepEqual(JSON.parse(JSON.stringify(slots[0])), { slot: 0, jugador: 20, prof: 1, lat: null, posNombre: 'PT' }, 'FV24 · el arquero se guarda en 1 y sin lateral');
assert.equal(slots[5].jugador, 30, 'FV24 · el intercambio viaja en el 11 (entra el de la casilla 10)');
assert.equal(slots[10].jugador, 25, 'FV24 · el intercambio viaja en el 11 (sale el de la casilla 5)');
assert.equal(slots[6].prof, 26, 'FV24 · la profundidad del 11 sale del borrador; Config. rápida la escribe en la cola');

/* El código duplicado ya no está. */
assert.doesNotMatch(fuente, /_fc3|fc3Render|fc3Rapida|fc3Slot|fc3Select|fc3Role|fcMenu|fcEsq/,
  'FV24 · no queda código _fc3 en mejoras-page.js');
assert.doesNotMatch(fuente, /renderFormationModal|_montarModalCancha|closeFormationModal/,
  'FV24 · no queda el modal viejo de formación');
assert.match(fuente, /defecto:\s*\{\s*datos: datosDefecto,\s*confirmar: confirmarDefecto/,
  'FV24 · MEJORAS_EDITOR expone la fuente defecto');
assert.match(fuente, /window\.FORMACION_VIVO\.abrir\(\{ fuente: 'defecto' \}\)/, 'FV24 · el botón abre el componente único');

/* Layout fijo y vista previa. */
assert.match(vivo, /function rutaHTML\(/, 'FV24 · ruta del menú con Volver');
assert.match(vivo, /abrirPublicado:\s*async function\(plantilla, equipo, teamId\)/, 'P1ADM · la Tool abre la plantilla publicada sin montar el editor de presidente');
assert.match(vivo, /function cargarModeloDefecto\(datosExternos\)/, 'P1ADM · el modelo admin acepta la plantilla publicada');
assert.match(vivo, /if \(D\.defectoExterno\) return false;/, 'P1ADM · la copia publicada abierta desde la Tool es de solo lectura');
assert.match(tool, /id="pl-open-formation"[\s\S]{0,150}ptAbrirFormacionAdmin\(\)/, 'P1ADM · Plantilla abre la formación publicada del club');
assert.match(tool, /window\.ptAbrirFormacionAdmin = abrirFormacionAdmin/, 'P1ADM · el botón de la Tool está conectado');
assert.match(vivo, /aria-current="true"/, 'FV24 · el menú activo lleva aria-current');
assert.match(vivo, /data-fvprev=/, 'FV24 · opciones con vista previa');
assert.match(vivo, /function refrescarCancha\(/, 'FV24 · la vista previa repinta la cancha sin mover el panel');
assert.match(css, /\.fv-root \.fv-work\{[^}]*grid-template-columns:minmax\(0,1\.25fr\) minmax\(320px,1fr\)/s, 'FV24 · cancha a la izquierda y panel a la derecha');
assert.match(css, /@media \(max-width: 899\.98px\)[\s\S]{0,900}\.fv-root \.fv-work\{grid-template-columns:1fr/, 'FV24 · en el teléfono se apila');
assert.match(css, /\.fv-root \.fv-panel-scroll\{[^}]*overflow-y:auto/s, 'FV24 · solo el panel se desplaza');
assert.match(css, /prefers-reduced-motion[\s\S]{0,500}\.sel-vivo\{animation:none/, 'FV24 · el parpadeo respeta movimiento reducido');

/* FV24B: la fila de menús queda en cinco y Config. individual se abre desde
   el punto o la fila del jugador. */
const menus = vivo.match(/const MENUS = \[([\s\S]*?)\n\];/);
assert.ok(menus, 'FV24B · se encuentra la fila de menús');
assert.equal((menus[1].match(/\['/g) || []).length, 5, 'FV24B · quedan cinco menús');
assert.doesNotMatch(menus[1], /individual/, 'FV24B · Config. individual ya no está en la fila');
assert.match(vivo, /function abrirIndividual\(casilla\)/, 'FV24B · tocar el punto abre la configuración individual');
assert.match(vivo, /function tocarTitular\(casilla\)[\s\S]{0,400}abrirIndividual\(casilla\)/, 'FV24B · tocar el punto abre su config');
assert.match(vivo, /D\.menu === 'individual' && D\.indSlot === casilla\)\{ cerrarIndividual/, 'FV24B · el mismo punto cierra la config');
assert.match(vivo, /function rutaHTML\(\)[\s\S]{0,500}nombreConDorsal/, 'FV24B · la ruta arranca por el jugador');
assert.match(vivo, /MC\.htmlFicha\(jugador, \{ rol: 'sale' \}\)/, 'FV24B · la ficha del jugador vive en su configuración individual');
assert.doesNotMatch(vivo, /\['individual', 'Config\. individual'\]/, 'FV24B · no queda el menú viejo');

/* FV24B: «Intercambiar» con aviso, aria-live y confirmación entre titulares. */
assert.match(vivo, /function fvIntercambiar\(\)/, 'FV24B · el botón Intercambiar está en el panel');
assert.match(vivo, /data-onclick="fvIntercambiar\(\)"/, 'FV24B · el panel del jugador pinta el botón');
assert.doesNotMatch(vivo, /Toca con quién intercambiar a /, 'FV39 · sin la tarjeta de aviso del intercambio');
assert.ok(!vivo.includes('fv-swap-x'), 'FV43 · sin X del modo intercambio');
assert.match(vivo, /class="fv-capa-swap" data-onclick="fvIntercambiar\(\)"/, 'FV43 · el chip Intercambiar cancela con su propio handler');
assert.match(vivo, /function enfocarPrimerDestino\(\)/, 'FV24B · el foco va al primer destino');
assert.match(vivo, /casilla >= 0 && casilla <= 10/, 'FV24B · el intercambio solo acepta titulares');
assert.match(vivo, /op: 'intercambiar', casillaA: a, casillaB: b/, 'FV24B · el intercambio usa la op de la cola');
assert.match(vivo, /casillas = \{ sale: 'Banca', entra: m\.slots\[D\.cmp\.casilla\]\.pos \}/, 'FV24B · la comparación de banca pasa las casillas');

/* FV24B: copiar alineación a A/B y borrador local de la táctica. */
assert.match(fuente, /window\.FORMACION_VIVO\.abrir\(\{ fuente: 'defecto' \}\)/, 'FV24B · el botón abre el componente único');
assert.match(fuente, /defecto:\s*\{\s*datos: datosDefecto,\s*confirmar: confirmarDefecto,\s*guardar: guardarDefecto/,
  'FV24B · MEJORAS_EDITOR expone el guardado del borrador');
assert.match(fuente, /function recuperarTacticaLocal\(base\)/, 'FV24B · se recupera la táctica local');
assert.match(fuente, /function guardarTacticaLocal\(tactica\)/, 'FV24B · se guarda la táctica local');
assert.match(fuente, /formatoTactica !== FORMATO_TACTICA/, 'FV24B · migra el borrador del formato viejo');
// FV46B: sin copia a bloques A/B en la web.
assert.doesNotMatch(fuente, /copiarBloquesTactica|payload\.copias/, 'FV46B · sin copiar bloques A/B en mejoras-page');
assert.doesNotMatch(vivo, /copiarBloquesHTML|fvCopiar/, 'FV46B · sin copiar bloques A/B en formacion-vivo');
assert.doesNotMatch(css, /\.fv-root \.fv-copiar|\.fv-root \.fv-copias/, 'FV46B · sin CSS de copiar alineación');


/* Modelo «defecto»: los 11, la banca y los dorsales salen de la formación
   publicada; el pedido no toca nada del puente. */
const inicioModelo = vivo.indexOf('function slotDefecto(');
const finModelo = vivo.indexOf('function cargarModeloDefecto(', inicioModelo);
assert.ok(inicioModelo >= 0 && finModelo > inicioModelo, 'FV24 · se encuentra modeloDefectoDe');
const modeloDefectoDe = vm.runInNewContext(vivo.slice(inicioModelo, finModelo) + '; modeloDefectoDe', {
  num: v => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
  reg: v => { const n = Number(String(v == null ? '' : v).replace(/^r/i, '')); return Number.isFinite(n) ? n : null; },
  CODIGO_SIGLA: { 0: 'PT', 1: 'CT', 17: 'CC' },
  flechasDeBytes: bytes => (Array.isArray(bytes) ? bytes.map((v, i) => v ? ['abajo', 'dcha', 'arriba', 'izq'][i] : null).filter(Boolean) : []),
  jugadorPublicado: raw => raw,
  latDeFila: fila => Math.max(6, Math.min(99, Math.round(6 + (fila - 1) * 93 / 46))),
  filaLateral: lat => Math.max(1, Math.min(47, Math.round(1 + (lat - 6) * 46 / 93))),
  util: () => null,
});
const datos = {
  // FV28: los lanzadores publicados son CASILLAS DE PLANTEL 0..31 (no registros).
  tactica: Object.assign(JSON.parse(JSON.stringify(publicada.formacionCompleta)), { lanzadores: { cornerIzq: 31, cornerDer: 30, tlLargo: 29, tlCorto: 28, penal: 27, capitan: 26 } }),
  draft: draftBase,
  banca: ids.slice(11).map(id => 'r' + id),
  players: Array.from({ length: 32 }, (_, i) => ({ id: 'r' + (20 + i), slot: i, name: 'J' + i, dorsal: String(i + 1), primaryPos: i === 0 ? 'GK' : 'CB' })),
  equipo: { name: 'Equipo de prueba' },
};
const modelo = modeloDefectoDe(datos);
assert.ok(modelo, 'FV24 · arma el modelo de la fuente defecto');
assert.deepEqual(JSON.parse(JSON.stringify(modelo.orden.slice(0, 11))), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'FV24 · los titulares salen en orden de casilla');
assert.equal(modelo.slots[0].pos, 'PT', 'FV24 · el arquero conserva su posición');
assert.equal(modelo.slots[0].lat, null, 'FV24 · el arquero no tiene lateral');
assert.equal(modelo.slots[6].prof, 16, 'FV24 · la profundidad sale del borrador publicado');
assert.equal(modelo.aj.nivel, 2, 'FV24 · los ajustes salen del bloque publicado');
assert.equal(modelo.cab.lanzadores.ckl, 31, 'FV24 · el lanzador es la casilla de plantel publicada (FV28: no un registro)');
assert.equal(modelo.cab.capitan, 26, 'FV24 · el capitán es la casilla de plantel 26');

/* confirmarDefecto vuelca el modelo en el borrador y llama a confirmFormation
   con la táctica ya aplicada: mismo pedido, sin tocar Firestore desde el
   componente. */
const inicioConfirmar = fuente.indexOf('async function confirmarDefecto(');
const finConfirmar = fuente.indexOf('/* Nombre 4-4-2 derivado del borrador', inicioConfirmar);
const ctxConfirmar = {
  FORM: { draft: JSON.parse(JSON.stringify(draftBase)), bancaOrden: [], bancaPares: [] },
  FORM_BASE: JSON.parse(JSON.stringify(draftBase)),
  FORM_TACTICA: null,
  DEFECTO_TACTICA_BASE: null,
  FORMACION_PUBLICADA: publicada,
  _formacionPublicadaUsable: () => true,
  aplicarOpsTactica: aplicarOps,
  armarTacticaPedido: armar,
  guardarTacticaLocal: () => {},
  confirmFormation: async (t) => { ctxConfirmar.capturado = t; return { ok: true }; },
};
const confirmar = vm.runInNewContext(fuente.slice(inicioConfirmar, finConfirmar) + '; confirmarDefecto', ctxConfirmar);
confirmar(payload).then(function(r){
  assert.equal(r.ok, true, 'FV24 · confirmarDefecto devuelve el resultado de confirmFormation');
  assert.equal(ctxConfirmar.FORM.draft[5].id, 'r30', 'FV24 · el intercambio se vuelca en el borrador');
  assert.equal(ctxConfirmar.FORM.draft[10].id, 'r25', 'FV24 · el intercambio se vuelca en el borrador (sale)');
  assert.equal(ctxConfirmar.FORM.draft[6].x, 26, 'FV24 · Config. rápida actualiza la profundidad del borrador');
  assert.match(ctxConfirmar.FORM.bancaOrden[0], /^r\d+$/, 'FV24 · la banca se reconstruye con ids estables');
  const slotParcial = ctxConfirmar.capturado.bloques.principal.slots.find(s => s.slot === 6);
  assert.equal(slotParcial.prof, undefined, 'FV24/FV52 · la táctica no repite la profundidad que ya viaja en formacion.slots');
  assert.deepEqual(Array.from(slotParcial.flechas), [0, 0, 1, 0, 1, 0, 0, 0], 'FV24 · la táctica conserva las flechas');
  assert.equal(ctxConfirmar.capturado.lanzadores.capitan, 24, 'FV24 · el capitán llega como registro del pedido');
  /* FV46B: payload.copias se ignora; el pedido solo lleva el bloque principal. */
  const ctxCopia = Object.assign({}, ctxConfirmar, {
    FORM: { draft: JSON.parse(JSON.stringify(draftBase)), bancaOrden: [], bancaPares: [] },
    captured: null,
    confirmFormation: async (t) => { ctxCopia.capturado = t; return { ok: true }; },
  });
  const confirmarCopia = vm.runInNewContext(fuente.slice(inicioConfirmar, finConfirmar) + '; confirmarDefecto', ctxCopia);
  return confirmarCopia(Object.assign({}, payload, { copias: ['a'] })).then(function(rc){
    assert.equal(rc.ok, true, 'FV46B · confirmarDefecto ignora payload.copias');
    assert.equal(ctxCopia.capturado.bloques.a, undefined, 'FV46B · no viaja bloque A');
    assert.equal(ctxCopia.capturado.bloques.b, undefined, 'FV46B · no viaja bloque B');
    const slotCopia = ctxCopia.capturado.bloques.principal.slots.find(s => s.slot === 6);
    assert.equal(slotCopia.prof, undefined,
      'FV46B/FV52 · el bloque principal conserva lo táctico y no pisa posiciones');
    assert.deepEqual(Array.from(slotCopia.flechas), [0, 0, 1, 0, 1, 0, 0, 0],
      'FV46B · el bloque principal conserva las flechas');
    console.log('OK FV24 · fuente defecto con pedido idéntico · pantalla fija · sin _fc3');
  });
}).catch(function(e){ console.error(e); process.exit(1); });

