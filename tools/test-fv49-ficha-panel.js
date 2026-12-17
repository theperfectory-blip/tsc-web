/* FV49/FV52B — X de cerrar visible y scroll del panel sin trampa.

   5. La X de la ventana queda dentro con su banda reservada (sin
      overflow:hidden tapando el botón). FV52B: el panel derecho no cambia a
      la ficha del suplente/reserva al tocarlo en la lista.
   6. En el panel, el `.mc-scroll` interno de la ficha no atrapa la rueda/gesto
      (overflow visible y overscroll-behavior:auto): el panel vuelve a subir.

   node tools/test-fv49-ficha-panel.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const cssMc = fs.readFileSync(path.join(CSS, 'mejoras-cambio.css'), 'utf8');

function bloque(inicio, fin){
  const a = vivo.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = fin ? vivo.indexOf(fin, a + 1) : vivo.indexOf('\n}\n', a);
  assert.ok(b > a, 'cierra ' + inicio);
  return vivo.slice(a, b + (fin ? 0 : 3));
}

/* ---------- 5 · X de cerrar visible ---------- */
{
  const pop = css.match(/\.fv-root \.fv-ficha-pop\{[^}]*\}/);
  assert.ok(pop, 'existe .fv-ficha-pop');
  assert.match(pop[0], /overflow:hidden/, 'la ventana mantiene el recorte para redondear esquinas');
  const ficha = css.match(/\.fv-root \.fv-ficha-pop \.fv-ficha\{[^}]*\}/);
  assert.ok(ficha, 'existe el contenedor interior de la ficha');
  assert.match(ficha[0], /padding:52px 18px 8px/, 'FV49 · reserva una banda arriba para que la X no tape la tarjeta');
  const x = css.match(/\.fv-root \.fv-ficha-cerrar\{[^}]*\}/);
  assert.ok(x, 'existe .fv-ficha-cerrar');
  assert.match(x[0], /position:absolute;top:8px;right:8px;/, 'FV49 · la X queda dentro de la ventana, no en -14px recortada');
  assert.ok(!/top:-14px|right:-14px/.test(x[0]), 'FV49 · sin desplazamiento negativo fuera del recorte');
  assert.match(x[0], /z-index:3/, 'FV49 · la X queda por encima de la tarjeta');
  // Móvil: ya tenía padding 52 px y la X en 8/8; sigue igual.
  assert.match(css, /@media \(max-width: 767\.98px\)\{[\s\S]{0,500}\.fv-root \.fv-ficha-pop \.fv-ficha\{padding:52px 12px 6px;/,
    'FV49 · en celular la banda de la X se conserva');
  assert.match(css, /@media \(max-width: 767\.98px\)\{[\s\S]{0,700}\.fv-root \.fv-ficha-cerrar\{top:8px;right:8px;/,
    'FV49 · en celular la X sigue dentro');
}

/* ---------- 6 · scroll del panel sin trampa ---------- */
{
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-scroll\{[^}]*overflow:visible;[^}]*overscroll-behavior:auto;/,
    'FV49 · el .mc-scroll de la ficha dentro del panel no atrapa la rueda ni el gesto');
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-scroll\{[^}]*flex:none;min-height:auto;/,
    'FV49 · el .mc-scroll interno crece con el contenido en vez de scrollear por dentro');
  assert.match(css, /\.fv-root \.fv-menu-card \.mc-panel\{flex:none;\}/,
    'FV49 · el panel mc-panel no se encoge dentro del panel');
  // El modal de comparación conserva su scroll interno (.mc-scroll dentro de
  // .fv-ficha-pop no se pisa).
  assert.match(css, /\.fv-root \.fv-ficha-pop \.fv-ficha\{flex:1 1 auto;min-height:0;display:flex;flex-direction:column/,
    'R7 · la ventana modal conserva su scroll central');
  assert.match(cssMc, /\.mc-scroll\{\s*flex:1 1 auto;min-height:0;overflow-y:auto;/, 'R7 · .mc-scroll sigue siendo scroller en el modal');
}

/* ---------- 5 · FV52B: el panel no cambia a la ficha del suplente/reserva ---------- */
{
  assert.ok(!/function fichaBancaPanelHTML\(/.test(vivo), 'FV52B · ya no existe la ficha de banca en el panel');
  assert.ok(!/fv-banca-ficha/.test(css), 'FV52B · sin CSS de ficha de banca en el panel');
  const menu = bloque('function menuHTML(', '/* ---------- lista ---------- */');
  assert.ok(!/fichaBanca/.test(menu), 'FV52B · menuHTML siempre muestra el plantel con D.banca seleccionado');
  assert.match(menu, /listaHTML\(D\.mio, !puedeEditar\(\)\)/, 'FV52B · el panel derecho conserva la lista');
  const ruta = bloque('function rutaHTML(', 'function menuHTML(');
  assert.ok(!/D\.banca/.test(ruta), 'FV52B · la ruta no cambia por seleccionar un suplente');
  assert.ok(!/D\.ver\s*=\s*indice/.test(bloque('function tocarBanca(', 'function abrirCmp(')),
    'FV52B · tocar la banca no abre ficha ni cambia el panel');
}

console.log('FV49/FV52B · X visible, scroll del panel libre y sin ficha de banca en el panel: OK');
