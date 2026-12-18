/* FV33 — en celular el modal «Formación en vivo» se desplaza.
   Lee tsc-src/css/formacion-vivo.css y comprueba:
   - El bloque nuevo (celular) existe, con su condición exacta, y su cuerpo tiene
     el scroll vertical del cuerpo del modal, la cabecera fija y las columnas con
     alto natural (sin min-height:0 ni flex 1 0 0 que las encojan).
   - La cancha conserva touch-action:none solo sobre .ep-pitch-field; el cuerpo usa pan-y
     y los scrollers horizontales pan-x.
   - Escritorio y el corte 800×600 horizontal no cambian: las reglas base de
     .fv-body, .fv-work, .fv-panel-scroll y el bloque FV24E siguen como estaban.

   node tools/test-fv33-scroll-movil.js
*/
'use strict';
(function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
const editor = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'mejoras-editor.css'), 'utf8');

const COND = '@media (max-width: 899.98px) and (orientation: portrait), (max-width: 699.98px){';

// Cuerpo del bloque @media que empieza en `inicio`, por llaves equilibradas.
function cuerpoDe(texto, inicio){
  const a = texto.indexOf('{', inicio);
  let n = 0;
  for (let i = a; i < texto.length; i++){
    if (texto[i] === '{') n++;
    else if (texto[i] === '}'){ n--; if (n === 0) return texto.slice(a + 1, i); }
  }
  throw new Error('bloque sin cerrar');
}

// Reglas (selector + cuerpo) de un texto CSS sin anidar.
function reglas(texto){
  const mapa = {};
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(texto))){
    const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    for (const s of sel.split(',')){
      const sub = s.trim();
      mapa[sub] = (mapa[sub] ? mapa[sub] + ';' : '') + m[2].trim();
    }
  }
  return mapa;
}

const iMedia = css.indexOf(COND);
assert.ok(iMedia > 0, 'existe el media query de celular exacto');
assert.equal(css.indexOf(COND, iMedia + 1), -1, 'el media query de celular aparece una sola vez');
const movil = cuerpoDe(css, iMedia);
const R = reglas(movil);

// 1. Cabecera fija y cuerpo como único contenedor con scroll.
assert.ok(R['.fv-root .fv-hd'] && /flex:none/.test(R['.fv-root .fv-hd']), 'la cabecera queda fija (flex:none)');
const body = R['.fv-root .fv-body'];
assert.ok(body, 'el cuerpo tiene regla en celular');
assert.match(body, /overflow-y:auto/, 'el cuerpo desplaza en vertical');
assert.match(body, /-webkit-overflow-scrolling:touch/, 'scroll táctil con inercia en iOS');
assert.match(body, /overscroll-behavior:contain/, 'el cuerpo no encadena el scroll a la página de atrás');
assert.match(body, /touch-action:pan-y/, 'el cuerpo permite el arrastre vertical con el dedo');
assert.ok(!/(^|;)overflow(-y)?:hidden/.test(body), 'el cuerpo no corta el alto con overflow hidden');
assert.match(body, /min-height:0/, 'el cuerpo puede encogerse dentro del modal (flex 1 1 auto)');

// 2. Los hijos del cuerpo no se encogen.
assert.match(R['.fv-root .fv-body>*'] || '', /flex:none/, 'los hijos del cuerpo tienen alto natural');

// 3. Columnas con alto natural: nada de min-height:0 ni flex 1 0 0 en celular.
for (const sel of ['.fv-root .fv-work', '.fv-root .fv-pitchcol', '.fv-root .fv-panelcol',
  '.fv-root .fv-menu-card', '.fv-root .fv-panel-scroll']){
  const r = R[sel];
  assert.ok(r, 'regla de celular para ' + sel);
  assert.match(r, /flex:none/, sel + ' toma su alto natural');
  assert.ok(!/min-height:0/.test(r), sel + ' no fuerza min-height:0');
  assert.ok(!/flex:1 0 0/.test(r), sel + ' no crece con flex 1 0 0');
}
assert.match(R['.fv-root .fv-work'], /grid-template-rows:auto auto/, 'el grid del trabajo apila sus filas en auto');
assert.match(R['.fv-root .fv-panel-scroll'], /overflow:visible/, 'la lista del panel no corta su contenido');
assert.match(R['.fv-root .fv-menu-card'], /overflow:visible/, 'la tarjeta del menú no corta su contenido');
// R9: la tarjeta vieja .fv-auto-card ya no existe; la lista de Alineación auto.
// conserva su scroll interno en la regla base (tope 50 vh).
assert.match(css, /\.fv-root \.fv-auto-lista\{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:50vh;overflow:auto;\}/,
  'R9: la lista de Alineación auto. conserva su propio scroll (reemplaza FV30C)');

// 4. touch-action: la cancha vacia permite scroll vertical (pan-y) y los puntos capturan el arrastre; los scrollers horizontales admiten pan-x.
assert.match(R['.fv-root .fv-card-cancha .ep-pitch-field'] || '', /touch-action:pan-y/, 'la cancha vacia permite scroll vertical (pan-y)');
assert.match(R['.fv-root .fv-menu-bar'] || '', /touch-action:pan-x pan-y/, 'el menú de chips permite el gesto horizontal');
assert.ok(!css.includes('fv-tabla-wrap') && !css.includes('fv-kick'), 'R9: sin scrollers horizontales muertos (.fv-tabla-wrap / .fv-kick)');
assert.ok(!/touch-action/.test(R['.fv-root .fv-pitchcol'] || ''), 'la columna de la cancha no pone touch-action (solo el campo)');

// La cancha del editor tambien permite scroll vertical sobre el campo vacio.
assert.match(editor, /\.ep-root \.ep-pitch-field\{touch-action:pan-y;/, 'el campo del editor permite scroll vertical (pan-y)');

// 5. Escritorio y 800×600 horizontal no cambian.
const finMedia = iMedia + COND.length + movil.length + 1; // la llave de cierre del media query
const base = reglas(css.slice(0, iMedia) + css.slice(finMedia));
assert.match(base['.fv-root .fv-body'] || '', /overflow:hidden/, 'escritorio: el cuerpo sigue con overflow hidden de base');
assert.match(base['.fv-root .fv-work'] || '', /grid-template-columns:minmax\(0,1\.25fr\) minmax\(320px,1fr\)/, 'escritorio: dos columnas del trabajo');
assert.match(base['.fv-root .fv-panel-scroll'] || '', /flex:1 1 auto;min-height:0;overflow-y:auto/, 'escritorio: el panel sigue con su scroll interno');
assert.ok(css.indexOf('@media (min-width: 700px) and (max-width: 899.98px) and (max-height: 700px) and (orientation: landscape){') >= 0,
  '800×600 horizontal conserva su bloque FV24E');
assert.ok(!/orientation:\s*landscape/.test(COND), 'la condición nueva no captura la vista horizontal de 700–899 px');

console.log('FV33 · scroll en celular OK');
})();
