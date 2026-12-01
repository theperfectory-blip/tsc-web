const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const source = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'mejoras-page.js'), 'utf8');
const inicio = source.indexOf('function armarTacticaPedido(');
const fin = source.indexOf('function _formationKey()', inicio);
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
  jugadores: [{ id: 'r22', slot: 2 }, { id: 'r20', slot: 0 }, { id: 'r21', slot: 1 }],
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
  estrategia: { modo: 1 }, lanzadores: { penal: 21 },
}, 'FC3: el estado editado del formulario se convierte al parcial correcto');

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
const jugadoresTacticos = { r20: { name: 'Titular inicial' }, r21: { name: 'Reserva' } };
const fc3Nombre = vm.runInNewContext(
  `${source.slice(source.indexOf('function _fc3NombreEnCasilla('), source.indexOf('function _fc3SlotConfig('))}; _fc3NombreEnCasilla`,
  { FORM: borradorTactico, PLAYER_BY_ID: jugadoresTacticos }
);
assert.equal(fc3Nombre(1), 'Reserva', 'FC3: el nombre se lee del jugador actual en el borrador');
const fc3SlotConfig = vm.runInNewContext(
  `${source.slice(source.indexOf('function _fc3SlotConfig('), source.indexOf('function _fc3Render('))}; _fc3SlotConfig`
);
const slotsTacticos = [{ slot: 1, flechas: [0, 1] }, { slot: 0, flechas: [1, 0] }];
const tacticaCasillaCero = fc3SlotConfig({ slots: slotsTacticos }, 0);
assert.equal(tacticaCasillaCero, slotsTacticos[1], 'FC3 resuelve la táctica por número de casilla');
assert.deepEqual(Array.from(tacticaCasillaCero.flechas), [1, 0], 'la táctica permanece en esa casilla');
borradorTactico.draft[1].id = 'r22';
jugadoresTacticos.r22 = { name: 'Fichaje' };
assert.equal(fc3Nombre(1), 'Fichaje', 'FC3 actualiza el nombre mostrado cuando cambia el titular de la casilla');
assert.deepEqual(Array.from(fc3SlotConfig({ slots: slotsTacticos }, 0).flechas), [1, 0],
  'el cambio de titular no mueve las flechas que pertenecen a esa casilla');
const fuenteJugadorPlantilla = source.slice(source.indexOf('function jugadorDesdePlantillaReal('), source.indexOf('/* Carga la plantilla real'));
assert.match(fuenteJugadorPlantilla, /slot:\s*raw\.slot/, 'PLAYERS[].slot viene del índice de plantilla publicado');
assert.match(source, /function fc3Role\(elemento\)[\s\S]{0,180}Number\(elemento\.value\)/,
  'FC3 guarda slot de plantilla numérico, estable aunque cambie la alineación');
assert.match(source, /Number\(jugador\.slot\)\s*===\s*Number\(valor\)/,
  'FC3 resuelve al mismo jugador por slot aunque el arreglo visible cambie de orden');
const recuperaTactica = vm.runInNewContext(
  `${source.slice(source.indexOf('function _fc3Recuperar('), source.indexOf('function _fc3NombreEnCasilla('))}; _fc3Recuperar`,
  {
    FORM_TACTICA_KEY: () => 'tactica',
    localStorage: { getItem: () => JSON.stringify({ bloques: {}, lanzadores: { capitan: 1 } }) },
    PLAYERS: [{ id: 'r20', slot: 0 }, { id: 'r22', slot: 3 }],
  }
);
const migrada = recuperaTactica({ bloques: {} });
assert.equal(migrada.lanzadores.capitan, 3, 'FC3 migra el índice de arreglo antiguo al slot real de plantilla');
assert.equal(migrada.fc3Version, 2, 'FC3 marca el borrador migrado para no convertirlo dos veces');

const mapa = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'pes5', 'pes5-map.json'), 'utf8'));
const tablaFlechas = mapa.formacionPredeterminada.bloques.campos_relativos.flechasAtaque;
assert.equal(tablaFlechas.offset, 35, 'el mapa fija el inicio de los bytes de flechas');
assert.equal(tablaFlechas.len, 88, 'el mapa fija once grupos de ocho bytes');
const docMapa = fs.readFileSync(path.join(__dirname, '..', 'docs', 'pes5', 'MAPA_ALINEACION_VIVO.md'), 'utf8');
const filaFlechas = docMapa.split(/\r?\n/).find(linea => linea.includes('Flechas de ataque, 11 grupos de 8'));
assert.ok(filaFlechas, 'se encuentra el orden publicado en el mapa de alineación');
const nombresDireccion = new Map([
  ['←', 'izq'], ['↖', 'arriba-izq'], ['↑', 'arriba'], ['↗', 'arriba-dcha'],
  ['→', 'dcha'], ['↘', 'abajo-dcha'], ['↓', 'abajo'], ['↙', 'abajo-izq'],
]);
assert.deepEqual(Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE), [...nombresDireccion.values()],
  'FC3 y Formación en vivo usan el mismo orden canónico de ocho direcciones');
const textoOrden = filaFlechas.split('casilla 0..10: ')[1].split('(0/1)')[0];
const ordenDocumento = [...textoOrden.matchAll(/[←↖↑↗→↘↓↙]/g)].map(coincidencia => nombresDireccion.get(coincidencia[0]));
assert.deepEqual(ordenDocumento, [...PES5_PLANTILLA.FLECHAS_ATAQUE],
  'el orden de bytes compartido coincide con el texto del mapa');
assert.match(source, /PES5_PLANTILLA\.etiquetaCampoTactica\(campo\)/,
  'FC3 arma el resumen con las etiquetas compartidas con la Tool');
assert.match(source, /function fc3Copiar\(destino\)[\s\S]{0,500}ep-confirm-wrap[\s\S]{0,900}fc3ConfirmarCopiar/,
  'FC3 confirma la copia con un diálogo propio de la página');
assert.match(source, /function fc3ConfirmarCopiar\(destino\)[\s\S]{0,180}PES5_PLANTILLA\.copiarBloque/,
  'FC3 copia con la función compartida de PES5_PLANTILLA');
assert.doesNotMatch(source.slice(source.indexOf('function fc3Copiar('), source.indexOf('function _formationKey(')), /\bconfirm\s*\(/,
  'las acciones FC3 no usan confirm nativo');
assert.match(source, /escHtml\(_fc3NombreEnCasilla\(FORM_TACTICA_SLOT\)/,
  'el nombre de jugador en la brújula FC3 usa el escape único del proyecto');
const vivoSource = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
assert.match(source, /PES5_PLANTILLA\.brujulaFlechasHTML\(/, 'FC3 usa la brújula visual compartida');
assert.match(vivoSource, /PES5_PLANTILLA\.brujulaFlechasHTML\(/, 'Formación en vivo usa la misma brújula');
assert.doesNotMatch(source, /['"]□['"]|['"]△['"]|['"]○['"]|['"]✕['"]/, 'FC3 usa nombres de texto para los botones');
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
assert.match(mejorasCss, /\.ep-root \.fc3-editor select\.fv-sel\s*\{[^}]*min-height:\s*44px/s,
  'FC3 da estilo local a sus selectores con altura táctil mínima');
assert.match(mejorasCss, /\.ep-root \.fc3-toolbar \.fv-mi\s*\{[^}]*min-height:\s*44px/s,
  'FC3 da estilo local a sus botones con altura táctil mínima');
assert.match(mejorasCss, /\.ep-root \.fc3-section summary::after/,
  'FC3 conserva un indicador visible en los details');
assert.match(mejorasCss, /\.fc3-toolbar\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
  'FC3 organiza sus controles en dos columnas sin ancho mínimo en móvil');
console.log('OK FC2: armarTacticaPedido');
