'use strict';
/* FVPUB: la caché en memoria de pes5_plantillas que escribe la Tool al publicar
   debe guardar publicadoEn con la misma forma que una lectura real de Firestore
   (Timestamp con toDate/toMillis). Si no, el pedido que el presidente crea
   después de publicar se rechaza con «no hay plantilla publicada para este equipo»
   y la lista de Publicar plantillas muestra «fecha desconocida».
   Se prueba la copia 2.0 y la -main. Correr: node --test tools/test-fvpub.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../tsc-src/js/pes5-plantilla.js');
const PM = require('../tsc-src/js/pes5-plantilla-main.js');

const raiz = path.resolve(__dirname, '..');
const leer = p => fs.readFileSync(path.join(raiz, p), 'utf8');

// Timestamp falso con la misma forma que firebase.firestore.Timestamp.
function timestamp(ms) {
  return { toMillis: () => ms, toDate: () => new Date(ms) };
}

for (const [nombre, mod] of [['2.0', P], ['-main', PM]]) {
  test(`${nombre}: msDeFecha acepta Date, Date inválida y Timestamp`, () => {
    assert.equal(mod.msDeFecha(new Date(1234567890)), 1234567890);
    assert.equal(mod.msDeFecha(new Date('fecha inválida')), null);
    assert.equal(mod.msDeFecha(new Date(NaN)), null);
    assert.equal(mod.msDeFecha({ toMillis: () => 1234 }), 1234, 'Timestamp-like con toMillis');
    assert.equal(mod.msDeFecha({ toDate: () => new Date(5000) }), 5000, 'Timestamp-like con toDate');
    assert.equal(mod.msDeFecha('2026-11-08T10:00:00.000Z'), Date.parse('2026-11-08T10:00:00.000Z'));
    assert.equal(mod.msDeFecha(777), 777);
    assert.equal(mod.msDeFecha(null), null);
    assert.equal(mod.msDeFecha('no es fecha'), null);
  });

  test(`${nombre}: pedido creado después de publicar no se rechaza con la entrada de caché recién escrita`, () => {
    const ahora = Date.parse('2026-12-17T12:00:00.000Z');
    // Igual que _escribirPlantillas: copia lo publicado y reemplaza el sentinel
    // serverTimestamp por un Timestamp de Firestore (firebase.firestore.Timestamp.now()).
    const documentoPublicado = { teamId: 7, teamName: 'Malvinas Juniors', teamHash: 'h1' };
    const cacheDoc = Object.assign({}, documentoPublicado, { publicadoEn: timestamp(ahora) });
    // _leerPublicadaDeEquipo lee de la caché y calcula ms con msDeFecha.
    const leida = { data: cacheDoc, ms: mod.msDeFecha(cacheDoc.publicadoEn) };
    assert.equal(leida.ms, ahora, 'la publicación recién cacheada tiene ms válidos');
    const pedido = { teamId: 7, tipo: 'formacion', creadoEn: timestamp(ahora + 60000) };
    assert.equal(mod.vistaDelPedido(leida.ms, mod.msDeFecha(pedido.creadoEn)), null,
      'pedido posterior a la publicación: vista conocida, no se rechaza');
  });
}

test('la Tool (2.0 y -main) cachea un Timestamp y formatea publicadoEn con msDeFecha', () => {
  for (const ruta of ['tsc-src/js/pes5-tool.js', 'tsc-src/js/pes5-tool-main.js']) {
    const fuente = leer(ruta);
    assert.match(fuente, /_cachePlantillaGuardar\(t\.id, Object\.assign\(\{\}, publicado, \{ publicadoEn: firebase\.firestore\.Timestamp\.now\(\) \}\)\)/,
      `${ruta}: la caché guarda un Timestamp de Firestore`);
    assert.doesNotMatch(fuente, /publicadoEn: new Date\(\)/,
      `${ruta}: ya no guarda un Date plano en la caché`);
    const bloque = fuente.slice(fuente.indexOf('async function cargarEstadoPublicacion('),
      fuente.indexOf('/* Reemplazan handlers inline'));
    assert.match(bloque, /PES5_PLANTILLA\.msDeFecha\(d\.publicadoEn\)/,
      `${ruta}: cargarEstadoPublicacion formatea la fecha con msDeFecha`);
    assert.doesNotMatch(bloque, /d\.publicadoEn\.toDate/,
      `${ruta}: cargarEstadoPublicacion no depende solo de .toDate`);
  }
});
