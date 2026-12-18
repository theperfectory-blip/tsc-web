/* FV49 (punto 3) — el hueco entre botones de variante (A1/A2) no es una salida
   de la vista previa: al pasar el cursor por la separación se conserva la
   última previa en vez de volver a la formación vigente/por defecto.

   node tools/test-fv49-hover.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const vivo = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

/* Busca el listener pointerout de las vistas previas (el que usa data-fvprev). */
const eventos = [];
let pos = 0;
while (true){
  const i = vivo.indexOf("document.addEventListener('pointerout', function(e){", pos);
  if (i < 0) break;
  const fin = vivo.indexOf('\n  });', i);
  assert.ok(fin > i, 'cierra el listener pointerout');
  eventos.push(vivo.slice(i, fin + 5));
  pos = fin + 5;
}
const prev = eventos.find((e) => e.includes('data-fvprev'));
assert.ok(prev, 'existe el listener pointerout de las vistas previas');

assert.match(prev, /const destino = e\.relatedTarget && e\.relatedTarget\.closest \? e\.relatedTarget : null;/,
  'FV49 · pointerout mira el relatedTarget (destino del puntero)');
assert.match(prev, /if \(destino && el\.parentElement && el\.parentElement\.contains\(destino\)\) return;/,
  'FV49 · el hueco de la rejilla (relatedTarget = contenedor padre) mantiene la previa');
assert.ok(prev.indexOf('el.parentElement.contains(destino)') < prev.indexOf('if (!dentro) limpiarPreview();'),
  'FV49 · la comprobación del hueco va antes de limpiarPreview');
assert.match(prev, /if \(dentro && esVariantePrev\(dentro\)\) return;/,
  'FV42 · pasar de una variante a otra sigue sin parpadear');
assert.match(prev, /if \(!dentro\) limpiarPreview\(\);/,
  'FV42 · al salir del todo se limpia (o se queda la formación vigente en Alineación)');

/* El hueco de .fv-esq-vars y .fv-rapida-grid apunta al contenedor padre. */
assert.match(vivo, /<div class="fv-esq-vars"[^>]*>[\s\S]{0,250}fv-esq-var/,
  'FV49 · los botones de variante están en una rejilla con contenedor común');
assert.match(vivo, /class="fv-rapida-grid" role="group"/,
  'FV49 · Config. rápida usa la misma lógica de rejilla');

/* Simulación de la lógica de pointerout: botón → hueco (padre) no limpia;
   botón → otro (fuera) sí limpia. */
{
  let limpiezas = 0;
  const contenedor = { contains: (n) => n === contenedor || n === boton, closest: () => null };
  const boton = { parentElement: contenedor, closest: (sel) => (sel === '[data-fvprev]' ? boton : null) };
  const hueco = contenedor; hueco.closest = (sel) => (sel === '[data-fvprev]' ? null : null);
  const otro = { closest: (sel) => (sel === '[data-fvprev]' ? null : null) };
  const limpiarPreview = () => { limpiezas++; };
  function soltar(e){
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    if (!el) return;
    const destino = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget : null;
    const dentro = destino ? destino.closest('[data-fvprev]') : null;
    if (dentro) return;
    if (destino && el.parentElement && el.parentElement.contains(destino)) return;
    if (!dentro) limpiarPreview();
  }
  soltar({ target: boton, relatedTarget: hueco });
  assert.equal(limpiezas, 0, 'FV49 · entrar al hueco entre botones no limpia la previa');
  soltar({ target: boton, relatedTarget: otro });
  assert.equal(limpiezas, 1, 'FV49 · salir de la rejilla sí limpia la previa');
}

console.log('FV49 · hover entre botones de variante conserva la vista previa: OK');
