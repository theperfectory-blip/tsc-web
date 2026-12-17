'use strict';
/* Contrato del selector de ruta: los no probadores conservan artefactos exactos de main. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const loader = read('tsc-src/js/mejoras-loader.js');
const admin = read('tsc-src/js/pes5-admin.js');
const assert = require('node:assert/strict');
assert.match(loader, /nuevo \? \['css\/mejoras-editor\.css'.*'css\/formacion-vivo\.css'\] : \['css\/mejoras-editor-main\.css'.*'css\/mejoras-cambio-main\.css'\]/s);
assert.match(loader, /nuevo \? \['js\/mejoras-cambio\.js'.*'js\/formacion-vivo\.js'\] : \['js\/mejoras-cambio-main\.js','js\/mejoras-page-main\.js'\]/s);
assert.doesNotMatch(loader, /save-publicado\.js/, 'FV52 · save-publicado.js se carga solo una vez (en mejoras.html)');
const mejorasHtml = read('tsc-src/mejoras.html');
assert.equal((mejorasHtml.match(/js\/save-publicado\.js/g) || []).length, 1, 'FV52 · mejoras.html lo carga una sola vez');
assert.match(admin, /_activaFV \? CSS_FV : CSS_MAIN/);
assert.match(admin, /_activaFV \? JS : JS_MAIN/);
assert.match(admin, /'js\/pes5-tool-main\.js'/);
assert.match(admin, /'js\/formacion-vivo\.js'/);
assert.match(read('tsc-src/js/profile.js'), /if \(window\.FV_PROBADOR\) bd \+=.*Estrategia/s);
assert.match(read('tsc-src/js/nav.js'), /if \(!window\.FV_PROBADOR\) return;/);
for (const [source, legacy] of [
 ['tsc-src/js/mejoras-page.js','tsc-src/js/mejoras-page-main.js'],
 ['tsc-src/js/mejoras-cambio.js','tsc-src/js/mejoras-cambio-main.js'],
 ['tsc-src/js/pes5-tool.js','tsc-src/js/pes5-tool-main.js'],
 ['tsc-src/js/pes5-editor.js','tsc-src/js/pes5-editor-main.js'],
 ['tsc-src/js/pes5-plantilla.js','tsc-src/js/pes5-plantilla-main.js'],
 ['tsc-src/css/mejoras-editor.css','tsc-src/css/mejoras-editor-main.css'],
 ['tsc-src/css/mejoras-cambio.css','tsc-src/css/mejoras-cambio-main.css'],
 ['tsc-src/css/pes5-tool.css','tsc-src/css/pes5-tool-main.css'],
]) assert.notEqual(read(source), read(legacy), `${legacy} debe ser la ruta main independiente del código nuevo`);
console.log('test-llave-fv: selección principal/verificador OK');
