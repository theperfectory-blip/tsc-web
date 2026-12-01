const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'mejoras-page.js'), 'utf8');
const inicio = source.indexOf('function armarTacticaPedido(');
const fin = source.indexOf('function _formationKey()', inicio);
assert.ok(inicio >= 0 && fin > inicio, 'se encuentra la función pura FC2');
const armar = vm.runInNewContext(`${source.slice(inicio, fin)}; armarTacticaPedido`);

const bloque = () => ({ slots: [
  { slot: 0, prof: 1, lat: null, pos: 1, posNombre: 'PT', flechas: [0,0,0,0,0,0,0,0], actitudDef: 1 },
  { slot: 1, prof: 10, lat: 20, pos: 2, posNombre: 'CT', flechas: [0,0,0,0,0,0,0,0], actitudDef: 1 },
], sistemaDef: 0, liberoSlot: 255, nivel: 2, linea: 1, presion: 1, fueraJuego: 1, contra: 0 });
const publicada = {
  formacionCompleta: { bloques: { principal: bloque(), a: bloque(), b: bloque() }, estrategia: { botones: [0,1,2,3], modo: 0 },
    lanzadores: { cornerIzq: 11, cornerDer: 12, tlLargo: 13, tlCorto: 14, penal: 15, capitan: 16 } },
  jugadores: [{ id: 'r20', slot: 0 }, { id: 'r21', slot: 1 }, { id: 'r22', slot: 2 }],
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
}), 'solo envía diferencias y convierte lanzador a registro');
assert.equal(armar(publicada, publicada.formacionCompleta), null, 'sin diferencias tácticas no se envía campo');
assert.equal(publicada.formacionCompleta.lanzadores.capitan, 16, 'no muta la formación publicada');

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
console.log('OK FC2: armarTacticaPedido');
