const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const source = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'mejoras-page.js'), 'utf8');
const inicio = source.indexOf('function armarTacticaPedido(');
const fin = source.indexOf('/* Lateral del save:', inicio);
assert.ok(inicio >= 0 && fin > inicio, 'se encuentra la función pura FC2');
const armar = vm.runInNewContext(`${source.slice(inicio, fin)}; armarTacticaPedido`, { PES5_PLANTILLA });

const bloque = () => ({ slots: [
  { slot: 0, prof: 1, lat: null, pos: 1, posNombre: 'PT', flechas: [0,0,0,0,0,0,0,0], actitudDef: 1 },
  { slot: 1, prof: 10, lat: 20, pos: 2, posNombre: 'CT', flechas: [0,0,0,0,0,0,0,0], actitudDef: 1 },
], sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 });
const publicada = {
  formacionCompleta: { bloques: { principal: bloque(), a: bloque(), b: bloque() }, estrategia: { botones: [0,1,2,3], modo: 0 },
    lanzadores: { cornerIzq: 11, cornerDer: 12, tlLargo: 13, tlCorto: 14, penal: 15, capitan: 16 } },
  // El orden del array no coincide con el slot: slot es el índice 0..31 de plantilla.
  jugadores: [{ id: 'r22', slot: 2 }, { id: 'r20', slot: 0 }, { id: 'r21', slot: 1 }, { id: 'r25', slot: 5 }],
};
const editada = JSON.parse(JSON.stringify(publicada.formacionCompleta));
editada.bloques.a.slots[1].flechas[2] = 1;
editada.bloques.b.presion = 2;
editada.estrategia.botones[3] = 12;
editada.estrategia.modo = 1;
editada.lanzadores.capitan = 2;
const parcial = armar(publicada, editada);
assert.equal(JSON.stringify(parcial), JSON.stringify({
  bloques: { a: { slots: [{ slot: 1, flechas: [0,0,1,0,0,0,0,0] }] }, b: { presion: 2 } },
  estrategia: { botones: [0,1,2,12], modo: 1 }, lanzadores: { capitan: 22 },
}), 'solo envía diferencias y convierte el id estable del lanzador a registro');
assert.equal(armar(publicada, publicada.formacionCompleta), null, 'sin diferencias tácticas no se envía campo');
assert.equal(publicada.formacionCompleta.lanzadores.capitan, 16, 'no muta la formación publicada');
const borradorEditor = JSON.parse(JSON.stringify(publicada.formacionCompleta));
borradorEditor.bloques.principal.slots[0].actitudDef = 2;
borradorEditor.bloques.a.linea = 2;
borradorEditor.estrategia.modo = 1;
borradorEditor.lanzadores.penal = 1;
assert.deepEqual(JSON.parse(JSON.stringify(armar(publicada, borradorEditor))), {
  bloques: { principal: { slots: [{ slot: 0, actitudDef: 2 }] }, a: { linea: 2 } },
  lanzadores: { penal: 21 },
}, 'FC4X: abrir el modal o cambiar solo modo no genera un pedido de estrategia');
const soloModo = JSON.parse(JSON.stringify(publicada.formacionCompleta));
soloModo.estrategia.modo = 1;
assert.equal(armar(publicada, soloModo), null, 'FC4X: el modo se fija solo cuando cambian Auto 1–3');
const soloL2 = JSON.parse(JSON.stringify(publicada.formacionCompleta));
soloL2.estrategia.botones[0] = 9;
assert.equal(armar(publicada, soloL2), null, 'FC4X: la comparación de estrategia ignora L2');

const toolSource = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'pes5-tool.js'), 'utf8');
const inicioTool = toolSource.indexOf('function _ptTacticaAExtra(');
const finTool = toolSource.indexOf('const PT_PED_TIPOS', inicioTool);
assert.ok(inicioTool >= 0 && finTool > inicioTool, 'se encuentra el conversor de lanzadores de la Tool');
const aExtra = vm.runInNewContext(`${toolSource.slice(inicioTool, finTool)}; _ptTacticaAExtra`);
const roster = Array.from({ length: 20 }, (_, i) => i + 1);
const titulares = roster.slice(0, 10).concat(12);
const extra = aExtra({ lanzadores: { capitan: 13 } }, roster, titulares, [13, 14]);
assert.equal(extra.lanzadores.capitan, 13, 'resuelve el registro después de titulares e intercambio de banca');
assert.throws(() => aExtra({ lanzadores: { capitan: 999 } }, roster, titulares, []), e => e.codigo === 'lanzador', 'falla con código claro si el registro ya no está en el plantel');

const borradorTactico = { draft: [{ id: 'r20' }, { id: 'r21' }] };
const fuenteJugadorPlantilla = source.slice(source.indexOf('function jugadorDesdePlantillaReal('), source.indexOf('/* Carga la plantilla real'));
assert.match(fuenteJugadorPlantilla, /slot:\s*raw\.slot/, 'PLAYERS[].slot viene del índice de plantilla publicado');

/* FV24: las operaciones de la cola del componente único se vuelcan sobre la
   táctica publicada con las mismas reglas que usaba _fc3 (profundidad,
   flechas, actitud, ajustes, estrategia y lanzadores). */
const inicioOps = source.indexOf('function aplicarOpsTactica(');
const finOps = source.indexOf('/* FV24: vuelca el 11', inicioOps);
assert.ok(inicioOps >= 0 && finOps > inicioOps, 'FV24: se encuentra aplicarOpsTactica');
const aplicarOps = vm.runInNewContext(`${source.slice(inicioOps, finOps)}; aplicarOpsTactica`);
const baseOps = publicada.formacionCompleta;
const idsOps = new Array(32).fill(null);
idsOps[2] = 20; idsOps[5] = 21;
const salidaOps = {
  ids: idsOps,
  items: [{ ops: [
    { op: 'campo', nombre: 'profundidad', casilla: 1, valor: 26 },
    { op: 'campo', nombre: 'flechasAtaque', casilla: 0, indice: 2, valor: 1 },
    { op: 'campo', nombre: 'actitudDefensiva', casilla: 1, valor: 2 },
    { op: 'campo', nombre: 'nivelAtaqueDefensa', valor: 3 },
    { op: 'campo', nombre: 'estrategiaBoton', indice: 2, valor: 7, bloque: 'cabecera' },
    { op: 'campo', nombre: 'cornerIzquierdo', valor: 5, bloque: 'cabecera' },
  ] }],
};
const tacOps = aplicarOps(baseOps, salidaOps);
assert.equal(tacOps.bloques.principal.slots[1].prof, 26, 'FV24: Config. rápida escribe la profundidad de la casilla');
assert.equal(tacOps.bloques.principal.slots[0].flechas[2], 1, 'FV24: las flechas se escriben en su byte');
assert.equal(tacOps.bloques.principal.slots[1].actitudDef, 2, 'FV24: la actitud defensiva se escribe en su casilla');
assert.equal(tacOps.bloques.principal.nivel, 3, 'FV24: los ajustes de equipo se escriben en el bloque');
assert.equal(tacOps.estrategia.botones[2], 7, 'FV24: la estrategia automática escribe su botón');
assert.equal(tacOps.lanzadores.cornerIzq, 5, 'FV24: el lanzador guarda el slot de plantilla como la táctica de _fc3');
assert.equal(armar(publicada, tacOps).lanzadores.cornerIzq, 25, 'FV24: el pedido convierte el slot del lanzador al registro');
assert.equal(baseOps.bloques.principal.slots[1].prof, 10, 'FV24: no muta la formación publicada');

/* FV24B: la táctica individual queda en la CASILLA, no en el jugador: cambiar
   el titular de la casilla no mueve sus flechas, actitud ni profundidad. */
const itemsCasilla = [{ ops: [{ op: 'campo', nombre: 'actitudDefensiva', casilla: 1, valor: 2 },
  { op: 'campo', nombre: 'flechasAtaque', casilla: 1, indice: 2, valor: 1 }] }];
const titularA = Array.from({ length: 11 }, (_, i) => ({ slot: i, jugador: 20 + i }));
const titularB = titularA.map(s => Object.assign({}, s));
[titularB[1].jugador, titularB[8].jugador] = [titularB[8].jugador, titularB[1].jugador];
const tacticaA = aplicarOps(baseOps, { slots: titularA, items: itemsCasilla });
const tacticaB = aplicarOps(baseOps, { slots: titularB, items: itemsCasilla });
assert.equal(tacticaA.bloques.principal.slots[1].actitudDef, 2, 'FV24B: la actitud se guarda en la casilla');
assert.equal(tacticaB.bloques.principal.slots[1].actitudDef, 2, 'FV24B: sigue en la casilla al cambiar el titular');
assert.equal(tacticaB.bloques.principal.slots[1].flechas[2], 1, 'FV24B: las flechas siguen en la casilla al cambiar el titular');

/* FV24B: los lanzadores se guardan como slot de plantel numérico. */
const tacticaSlot = aplicarOps(baseOps, { items: [{ ops: [
  { op: 'campo', nombre: 'cornerDerecho', valor: '5', bloque: 'cabecera' },
] }] });
assert.strictEqual(typeof tacticaSlot.lanzadores.cornerDer, 'number', 'FV24B: el lanzador guarda un número, no el id de arreglo');
assert.equal(tacticaSlot.lanzadores.cornerDer, 5, 'FV24B: el lanzador guarda el slot numérico');
assert.equal(armar(publicada, tacticaSlot).lanzadores.cornerDer, 25,
  'FV24B: el pedido convierte ese slot al registro del jugador');

/* FV24B: borrador local de la táctica con migración índice → slot. */
const inicioRecuperar = source.indexOf('function recuperarTacticaLocal(');
const finRecuperar = source.indexOf('function copiarBloquesTactica(', inicioRecuperar);
assert.ok(inicioRecuperar >= 0 && finRecuperar > inicioRecuperar, 'FV24B · se encuentra recuperarTacticaLocal');
function recuperador(guardada){
  const ctx = {
    PLAYERS: [{ id: 'r20', slot: 0 }, { id: 'r22', slot: 3 }],
    FORMATO_TACTICA: 2,
    claveTacticaLocal: () => 'tactica',
    localStorage: { getItem: (k) => (k === 'tactica' && guardada ? JSON.stringify(guardada) : null) },
  };
  return vm.runInNewContext(source.slice(inicioRecuperar, finRecuperar) + '; recuperarTacticaLocal', ctx);
}
const baseTactica = { bloques: { principal: { slots: [] } }, lanzadores: { capitan: 16, penal: 15 } };
const migrada = recuperador({ bloques: { principal: { slots: [] } }, lanzadores: { capitan: 1 } })(baseTactica);
assert.equal(migrada.lanzadores.capitan, 3, 'FV24B: migra el índice del arreglo viejo al slot real de plantel');
assert.equal(migrada.formatoTactica, 2, 'FV24B: marca el borrador migrado para no convertirlo dos veces');
const yaMigrada = recuperador({ formatoTactica: 2, bloques: { principal: { slots: [] } }, lanzadores: { capitan: 2 } })(baseTactica);
assert.equal(yaMigrada.lanzadores.capitan, 2, 'FV24B: un borrador del formato nuevo no se vuelve a convertir');
const delModalViejo = recuperador({ fc3Version: 2, bloques: { principal: { slots: [] } }, lanzadores: { capitan: 3 } })(baseTactica);
assert.equal(delModalViejo.lanzadores.capitan, 3, 'FV24B: el borrador del modal viejo (fc3Version 2) ya estaba migrado');
const sinGuardado = recuperador(null)(baseTactica);
assert.deepEqual(JSON.parse(JSON.stringify(sinGuardado)), baseTactica, 'FV24B: sin borrador local parte de la publicada');
assert.notEqual(sinGuardado, baseTactica, 'FV24B: la publicada no se muta');

/* FV24B: copiar la principal a los bloques A y B sin mutar la entrada. */
const inicioCopiar = source.indexOf('function copiarBloquesTactica(');
const finCopiar = source.indexOf('\nconst FLECHAS_TACTICA', inicioCopiar);
const copiarBloques = vm.runInNewContext(source.slice(inicioCopiar, finCopiar) + '; copiarBloquesTactica', { PES5_PLANTILLA });
const antesBloqueA = JSON.stringify(baseOps.bloques.a);
const copiada = copiarBloques(baseOps, ['a']);
assert.deepEqual(JSON.parse(JSON.stringify(copiada.bloques.a)), JSON.parse(JSON.stringify(baseOps.bloques.principal)),
  'FV24B: el bloque A recibe la alineación principal');
assert.notEqual(copiada.bloques.a, baseOps.bloques.principal, 'FV24B: la copia no comparte referencias');
assert.equal(JSON.stringify(baseOps.bloques.a), antesBloqueA, 'FV24B: la formación publicada no se modifica');
const copiadaAB = copiarBloques(baseOps, ['a', 'b']);
assert.deepEqual(JSON.parse(JSON.stringify(copiadaAB.bloques.b)), JSON.parse(JSON.stringify(copiadaAB.bloques.principal)),
  'FV24B: el bloque B también recibe la principal');


const mapa = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'pes5', 'pes5-map.json'), 'utf8'));
const tablaFlechas = mapa.formacionPredeterminada.bloques.campos_relativos.flechasAtaque;
assert.equal(tablaFlechas.offset, 33, 'el mapa fija el inicio de los bytes de flechas en rec+145');
assert.equal(tablaFlechas.len, 98, 'el mapa fija once bloques de nueve bytes con ocho utiles');
assert.equal(tablaFlechas.stride, 9, 'las flechas avanzan de nueve en nueve bytes');
assert.equal(tablaFlechas.bytes, 8, 'solo se leen y escriben ocho bytes por casilla');
const docMapa = fs.readFileSync(path.join(__dirname, '..', 'docs', 'pes5', 'MAPA_ALINEACION_VIVO.md'), 'utf8');
const filaFlechas = docMapa.split(/\r?\n/).find(linea => linea.includes('Flechas de ataque: 11 bloques de 9'));
assert.ok(filaFlechas, 'se encuentra el orden publicado en el mapa de alineación');
const nombresDireccion = new Map([
  ['↓', 'abajo'], ['↘', 'abajo-dcha'], ['→', 'dcha'], ['↗', 'arriba-dcha'],
  ['↑', 'arriba'], ['↖', 'arriba-izq'], ['←', 'izq'], ['↙', 'abajo-izq'],
]);
assert.deepEqual(Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE), tablaFlechas.ordenWeb,
  'FC3 y Formación en vivo usan el orden canónico de la web');
assert.deepEqual(tablaFlechas.ordenJuego,
  ['abajo', 'abajo-dcha', 'dcha', 'arriba-dcha', 'arriba', 'arriba-izq', 'izq', 'abajo-izq'],
  'el orden del juego es +0 abajo, +2 dcha, +4 arriba y +6 izq');
const textoOrden = filaFlechas.split('casilla 0..10: ')[1].split('(0/1)')[0];
const ordenDocumento = [...textoOrden.matchAll(/[←↖↑↗→↘↓↙]/g)].map(coincidencia => nombresDireccion.get(coincidencia[0]));
assert.deepEqual(ordenDocumento, tablaFlechas.ordenJuego,
  'el orden de bytes compartido coincide con el texto del mapa (orden del juego)');
assert.deepEqual(Array.from(PES5_PLANTILLA.vectorFlechaCancha('arriba', true)), [0, -1], 'FC4: flecha vertical comparte vector de cancha');
assert.deepEqual(Array.from(PES5_PLANTILLA.vectorFlechaCancha('arriba', false)), [1, 0], 'FC4: flecha horizontal comparte vector de cancha');
assert.deepEqual(Array.from(PES5_PLANTILLA.vectorFlechaCancha('arriba-dcha', true)), [1, -1], 'FC4X: flecha diagonal comparte vector de cancha');
assert.deepEqual(PES5_PLANTILLA.origenFlechaCancha(1.1), { x: 0, y: 0, desplazamiento: 1.05, largo: 1.1 },
  'FC4: origen compartido desplaza el SVG hasta que su asta parte del borde del círculo');
assert.equal(PES5_PLANTILLA.diametroPuntoCancha(400), 13.6, 'FC4X: el radio de flecha usa el mismo diámetro de punto en ambas vistas');
for (const [actitud, color, largo] of [[0, '#2F7DE1', 1.4], [1, '#7FD3F7', 1.1], [2, '#FFFFFF', 0.9]]) {
  const vertical = PES5_PLANTILLA.flechaDefensaHTML(actitud, true);
  const horizontal = PES5_PLANTILLA.flechaDefensaHTML(actitud, false);
  assert.match(vertical, new RegExp(`color:${color};--fv-ang:90deg;--fv-d:${largo}`),
    `FC4: actitud defensiva ${actitud} comparte color, longitud y dirección vertical`);
  assert.match(horizontal, new RegExp(`color:${color};--fv-ang:180deg;--fv-d:${largo}`),
    `FC4: actitud defensiva ${actitud} apunta al arco propio en cancha horizontal`);
}
for (const direccion of ['arriba', 'dcha', 'arriba-dcha', 'abajo-izq']) {
  assert.match(PES5_PLANTILLA.flechaAtaqueHTML(direccion, true), /--fv-offset:1\.050/,
    `FC4: flecha ${direccion} aplica el mismo desplazamiento desde el origen`);
}
const dobleDiagonal = ['izq', 'arriba-dcha'].map(direccion =>
  `<span class="fv-ov" style="left:50%;top:50%;">${PES5_PLANTILLA.flechaAtaqueHTML(direccion, true)}</span>`
).join('');
assert.equal((dobleDiagonal.match(/--fv-offset:1\.050/g) || []).length, 2,
  'FC4X: las dos flechas de una combinación doble diagonal comparten el origen centrado y salen del círculo');
assert.match(source, /PES5_PLANTILLA\.etiquetaCampoTactica\(campo\)/,
  'el resumen del pedido usa las etiquetas compartidas con la Tool');
const vivoSource = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
assert.match(vivoSource, /PES5_PLANTILLA\.flechaDefensaHTML\(s\.act, v\)/,
  'FC4: En vivo utiliza el mismo SVG y correspondencia de actitud que la formación predeterminada');
assert.match(vivoSource, /PES5_PLANTILLA\.brujulaFlechasHTML\(/, 'la vista única usa la brújula visual compartida');
assert.doesNotMatch(source + vivoSource, /['"]□['"]|['"]△['"]|['"]○['"]|['"]✕['"]/, 'la vista única usa nombres de texto para los botones');
assert.doesNotMatch(source + vivoSource, /\bPES5_EDITOR\b|\bshowConfirm\s*\(/,
  'Formación del presidente y En vivo no dependen de PES5_EDITOR ni de showConfirm de ui-utils');
const htmlMejoras = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'mejoras.html'), 'utf8');
const scriptsMejoras = [...htmlMejoras.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
assert.ok(!scriptsMejoras.includes('js/ui-utils.js'), 'mejoras.html no carga ui-utils.js');
assert.ok(!scriptsMejoras.includes('js/pes5-editor.js'), 'mejoras.html no carga pes5-editor.js');
assert.doesNotMatch(htmlMejoras, /confirm-overlay|confirm-title|confirm-msg/, 'mejoras.html no incluye el overlay global de confirmación');
const adminSource = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'pes5-admin.js'), 'utf8');
assert.ok(adminSource.indexOf("'js/pes5-plantilla.js'") < adminSource.indexOf("'js/pes5-editor.js'"),
  'la Tool carga PES5_PLANTILLA antes del editor que delega en ella');
const mejorasCss = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'css', 'mejoras-editor.css'), 'utf8');
const vivoCss = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
assert.match(vivoCss, /\.fv-arr\{position:absolute;left:0;top:0;[^}]*--fv-offset/s,
  'FC4X: el SVG y su desplazamiento se definen una vez para la vista en vivo y la predeterminada');
assert.doesNotMatch(mejorasCss, /\.fc3-pitch-arrow\s*\{/,
  'FC4X: el editor no duplica la geometría de flecha del vivo');
assert.match(vivoSource, /function estadoBotonDe\(d, admin, presidente\)/,
  'FV21: el botón de Mejoras calcula su estado con una función pura');
assert.match(vivoSource, /estadoBoton: function\(\)\{\s*return estadoBotonAhora\(\);/,
  'FV21/FV23B: estadoBoton delega en el estado del rol actual (vivo o defecto)');
assert.match(vivoSource, /function estadoBotonAhora\(\)[\s\S]{0,400}estadoBotonDe\(sinFrescura \? Object\.assign\(\{\}, D, \{ conexion: null \}\) : D, esAdmin\(\), esPresidente\(\)\)/,
  'FV21/FV23B/FV28C: con la fuente vivo el estado sale de D y del rol actual (sin frescura, sin partido)');
assert.doesNotMatch(vivoSource, /D\.conexion === 'ok' \|\| D\.conexion === 'sin-partido'/,
  'FV21: el juego abierto sin partido ya no enciende el botón «en vivo»');
assert.match(source, /await window\.FORMACION_VIVO\.sondearEstado\(\)/,
  'FC4X: el sondeo periódico pregunta el estado del puente');
assert.match(vivoSource, /if \(!soloEstado && D\.conexion === 'ok' && releer\)/,
  'FC4X: la consulta de estado sola nunca dispara /leer');
assert.match(source, /await window\.FORMACION_VIVO\.consultar\(true\)/,
  'FC4X: al pulsar Estrategia se refresca una vez antes de abrir el panel vivo');
/* FV24: la pantalla fija y los controles táctiles del componente único. */
assert.match(vivoCss, /\.fv-root \.fv-menu-bar\{[^}]*grid-template-columns:repeat\(3/, 'FV24: los seis menús en una fila fija');
assert.match(vivoCss, /\.fv-root \.fv-mi\{[^}]*min-height:44px/s, 'FV24: menús de 44 px');
assert.match(vivoCss, /\.fv-root \.fv-panel-scroll\{[^}]*overflow-y:auto/s, 'FV24: solo el panel se desplaza por dentro');
assert.match(vivoCss, /\.fv-root \.fv-volver\{[^}]*min-height:44px/s, 'FV24: «Volver» de 44 px');
assert.match(vivoCss, /\.fv-root \.fv-queuebar\{display:none;?\}/, 'FV24: la línea de cola es solo de celular');
assert.match(vivoCss, /\.fv-root \.fv-queuebar\{display:flex/, 'FV24: la línea de cola aparece en el teléfono');
assert.match(vivoSource, /data-fvprev=/, 'FV24: las opciones declaran su vista previa en la cancha');
assert.match(vivoSource, /function refrescarCancha\(/, 'FV24: la vista previa repinta solo la cancha');

/* FV21: el botón «Formación» de Mejoras solo abre en vivo con un partido
   cargado y, para el presidente, con su equipo en uno de los dos lados.
   Se evalúa el código real de formacion-vivo.js (idDeCasilla + estadoBotonDe). */
const fv21Inicio = vivoSource.indexOf('function idDeCasilla(');
const fv21Fin = vivoSource.indexOf('/* El admin edita los dos lados.', fv21Inicio);
assert.ok(fv21Inicio >= 0 && fv21Fin > fv21Inicio, 'FV21: se encuentra el cálculo del estado del botón');
const fv32Inicio = vivoSource.indexOf('function partidoActivo(st){');
const fv32Fin = vivoSource.indexOf('/* Con partido cargado se dibuja', fv32Inicio);
assert.ok(fv32Inicio >= 0 && fv32Fin > fv32Inicio, 'FV32: se encuentra partidoActivo');
const estadoBotonDe = vm.runInNewContext(
  vivoSource.slice(fv32Inicio, fv32Fin) + '\n' + vivoSource.slice(fv21Inicio, fv21Fin) + '; estadoBotonDe',
  { D: {}, num: v => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; } }
);
const equipoVivo = ids => ({ ids, orden: ids.map((_, i) => i), slots: ids.map(id => ({ id })), cond: ids.map(() => 2) });
const local = equipoVivo([1,2,3,4,5,6,7,8,9,10,11]);
const visitante = equipoVivo([21,22,23,24,25,26,27,28,29,30,31]);
const partido = (mioLado) => ({
  conexion: 'ok', mio: mioLado === 'visitante' ? visitante : local,
  st: { partidoCargado: true }, equipos: { local, visitante },
});
const propiosDe = (m) => new Set(m.ids);
const ajeno = new Set([41,42,43,44,45,46,47,48,49,50,51]);

let e = estadoBotonDe({ conexion: 'sin-partido', st: { partidoCargado: false }, equipos: {}, mio: null, registrosPropios: propiosDe(local) }, false, true);
assert.equal(e.conectado, false, 'FV21: juego abierto sin partido cargado → no conectado');
assert.equal(e.equipos.length, 0, 'FV21: sin partido no se mandan equipos (ni condiciones)');

e = estadoBotonDe({ conexion: 'juego-cerrado', st: null, equipos: {}, mio: null, registrosPropios: propiosDe(local) }, false, true);
assert.equal(e.conectado, false, 'FV21: juego cerrado → no conectado');

const p = partido('local');
e = estadoBotonDe({ ...p, registrosPropios: ajeno }, false, true);
assert.equal(e.conectado, false, 'FV21: partido de otro equipo → el presidente no entra en vivo');
assert.equal(e.equipos.length, 0, 'FV21: partido ajeno sin equipos');

e = estadoBotonDe({ ...p, registrosPropios: new Set() }, false, true);
assert.equal(e.conectado, false, 'FV21: registros del plantel todavía sin cargar → no conectado');

e = estadoBotonDe({ ...p, registrosPropios: propiosDe(local) }, false, true);
assert.equal(e.conectado, true, 'FV21: el equipo del presidente es el local → conectado');
assert.equal(e.equipos.length, 2, 'FV21: conectado informa los dos lados');
assert.equal(JSON.stringify(e.equipos[0].ids), JSON.stringify(local.ids), 'FV21: los ids salen del puente');
assert.equal(JSON.stringify(e.equipos[0].condiciones), JSON.stringify(local.cond), 'FV21: las condiciones salen del puente');

e = estadoBotonDe({ ...partido('visitante'), registrosPropios: propiosDe(visitante) }, false, true);
assert.equal(e.conectado, true, 'FV21: el equipo del presidente es el visitante → conectado');

const cuatro = new Set(local.ids.slice(0, 4));
e = estadoBotonDe({ ...p, registrosPropios: cuatro }, false, true);
assert.equal(e.conectado, false, 'FV21: menos de 5 titulares propios no acredita el equipo');

e = estadoBotonDe({ ...p, registrosPropios: ajeno }, true, false);
assert.equal(e.conectado, true, 'FV21: el admin abre en vivo cualquier partido cargado');

e = estadoBotonDe({ ...p, registrosPropios: propiosDe(local) }, false, false);
assert.equal(e.conectado, false, 'FV21: una cuenta sin rol de presidente ni admin no entra en vivo');

console.log('OK FC2: armarTacticaPedido · FV21: estadoBoton');

