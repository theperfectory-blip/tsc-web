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
assert.match(source, /window\.fc3Rapida = fc3Rapida;/, 'FV20F: Config. rápida expone su handler en window');
assert.match(source, /if \(FC3_MENU === 'rapida'\) return/, 'FV20F: Config. rápida abre su panel en la formación por defecto');
assert.doesNotMatch(source, /Disponible pronto/, 'FV20F: la formación por defecto ya no deja Config. rápida deshabilitada');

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
assert.match(vivoSource, /PES5_PLANTILLA\.flechaDefensaHTML\(s\.act, v\)/,
  'FC4: En vivo utiliza el mismo SVG y correspondencia de actitud que la formación predeterminada');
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
const vivoCss = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
assert.match(vivoCss, /\.fv-arr\{position:absolute;left:0;top:0;[^}]*--fv-offset/s,
  'FC4X: el SVG y su desplazamiento se definen una vez para la vista en vivo y la predeterminada');
assert.doesNotMatch(mejorasCss, /\.fc3-pitch-arrow\s*\{/,
  'FC4X: el editor no duplica la geometría de flecha del vivo');
assert.match(source, /<span class="fv-ov" style="left:50%;top:50%;">\$\{PES5_PLANTILLA\.flechaAtaqueHTML/,
  'FC4X: las flechas predeterminadas parten del centro del punto, también si hay varias');
assert.match(source, /FC3_SECCIONES\.ataque \? flechas\.map/,
  'FC4X: la capa de flechas se activa solo con Ataque');
assert.match(source, /const flechaDefensaHTML = FC3_SECCIONES\.defensa && tacticaSlot[\s\S]{0,180}PES5_PLANTILLA\.flechaDefensaHTML\(tacticaSlot\.actitudDef, PITCH_VERTICAL\)/,
  'FC4: Defensa dibuja en cada titular la actitud de su casilla con el vector compartido');
assert.match(source, /function fc3Select\(elemento\)[\s\S]*?if \(redibujarCancha\) renderFormationModal\(\)/,
  'FC4: cambiar la actitud defensiva repinta la cancha inmediatamente');
assert.match(source, /const etiquetaHTML = FC3_SECCIONES\.posicion\s*\?/,
  'FC4X: la capa de etiquetas de posición depende de Posición');
assert.match(source, /FC3_SECCIONES\.posicion && zonaPos/,
  'FC4X: la zona resaltada de posición también se oculta al desactivar Posición');
assert.match(vivoSource, /function estadoBotonDe\(d, admin, presidente\)/,
  'FV21: el botón de Mejoras calcula su estado con una función pura');
assert.match(vivoSource, /estadoBoton: function\(\)\{\s*return estadoBotonDe\(D, esAdmin\(\), esPresidente\(\)\)/,
  'FV21: estadoBoton delega en estadoBotonDe con el rol actual');
assert.doesNotMatch(vivoSource, /D\.conexion === 'ok' \|\| D\.conexion === 'sin-partido'/,
  'FV21: el juego abierto sin partido ya no enciende el botón «en vivo»');
assert.match(source, /await window\.FORMACION_VIVO\.sondearEstado\(\)/,
  'FC4X: el sondeo periódico pregunta el estado del puente');
assert.match(vivoSource, /if \(!soloEstado && D\.conexion === 'ok' && releer\)/,
  'FC4X: la consulta de estado sola nunca dispara /leer');
assert.match(source, /await window\.FORMACION_VIVO\.consultar\(true\)/,
  'FC4X: al pulsar Estrategia se refresca una vez antes de abrir el panel vivo');
assert.match(source, /if \(claveEstado === FC3_ESTADO_ESTRATEGIA\) return;[\s\S]{0,180}if \(FORM_ABIERTO\) _fc3Render\(\)/,
  'FC4X: el formulario solo se reconstruye cuando cambia el estado o la condición');
assert.match(mejorasCss, /\.ep-root \.fc3-editor select\.fv-sel\s*\{[^}]*min-height:\s*44px/s,
  'FC3 da estilo local a sus selectores con altura táctil mínima');
assert.match(mejorasCss, /\.ep-root \.fc3-toolbar \.fv-mi\s*\{[^}]*min-height:\s*44px/s,
  'FC3 da estilo local a sus botones con altura táctil mínima');
assert.match(mejorasCss, /\.ep-root \.ep-pitch-posrow\[hidden\]\s*\{\s*display:\s*none!important;/,
  'FC4: la regla display:flex de la fila no puede anular hidden');
assert.match(mejorasCss, /\.ep-root \.fc3-section summary::after/,
  'FC3 conserva un indicador visible en los details');
assert.match(mejorasCss, /\.fc3-toolbar\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
  'FC3 organiza sus controles en dos columnas sin ancho mínimo en móvil');

/* FV21: el botón «Formación» de Mejoras solo abre en vivo con un partido
   cargado y, para el presidente, con su equipo en uno de los dos lados.
   Se evalúa el código real de formacion-vivo.js (idDeCasilla + estadoBotonDe). */
const fv21Inicio = vivoSource.indexOf('function idDeCasilla(');
const fv21Fin = vivoSource.indexOf('/* El admin edita los dos lados.', fv21Inicio);
assert.ok(fv21Inicio >= 0 && fv21Fin > fv21Inicio, 'FV21: se encuentra el cálculo del estado del botón');
const estadoBotonDe = vm.runInNewContext(
  vivoSource.slice(fv21Inicio, fv21Fin) + '; estadoBotonDe',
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

