// FV19: el menú del juego y la sección Alineación de Formación en vivo (lectura estática del módulo).
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const plantilla = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'js', 'pes5-plantilla.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
let fallas = 0;
function assert(cond, msg){ if (cond) console.log('OK   — ' + msg); else { console.log('FALLO — ' + msg); fallas++; } }

// 1) Orden de los 5 menús (nombres del juego; FV24B quitó Config. individual)
const bloque = src.match(/const MENUS = \[([\s\S]*?)\];/);
const orden = bloque ? [...bloque[1].matchAll(/\['(\w+)',\s*'([^']+)'\]/g)].map(m => m[2]) : [];
const esperado = ['Alineación', 'Ajustes equipo', 'Ajustes estrategia', 'Lanzador / Cap.', 'Config. rápida'];
assert(orden.length === 5, 'MENUS tiene 5 entradas (hay ' + orden.length + ')');
assert(JSON.stringify(orden) === JSON.stringify(esperado), 'orden: Alineación, equipo, estrategia, lanzador, rápida');
assert(!/individual/.test(bloque ? bloque[1] : ''), 'Config. individual ya no está en la fila de menús');
assert(/function tocarTitular\(casilla\)[\s\S]{0,500}abrirIndividual\(casilla\)/.test(src),
  'Config. individual se abre tocando el punto del jugador');

// 2) «Esquema» ya no está en la barra de abajo
assert(!/>Esquema</.test(src) && !/fvEsquema\(/.test(src), 'no queda el botón «Esquema» ni su handler');
// R5: Alineación auto. vive dentro del submenú Alineación como caja con dos
// desplegables (reemplaza al botón «Alineación auto.» de FV46C).
assert(/function esquemaSubHTML\(\)[\s\S]{0,2400}autoPanelHTML\(\)/.test(src) && /function autoPanelHTML\(\)[\s\S]{0,2400}Toca una opción para ver los cambios que haría\. Solo una abierta a la vez\./.test(src), 'R5: Alineación auto. está dentro del submenú Alineación con sus dos desplegables');

// 3) Submenú: lista de esquemas, variantes del elegido y «Volver»
assert(/function esquemaSubHTML\(/.test(src) && /aria-label="Volver a la lista de esquemas"/.test(plantilla), "submenú Alineación con Volver (selector compartido)");
assert(/fvEsqVolver\(\)/.test(src) && /window\.fvEsqVolver = fvEsqVolver;/.test(src), 'fvEsqVolver expuesto en window');
assert(/function fvEsqVariante\(el\)[\s\S]*?aplicarVariante\(\);/.test(src), 'elegir variante aplica (aplicarVariante)');
assert(/aria-expanded/.test(src) && /data-m="' \+ m\[0\]/.test(src), 'menú con aria-expanded');
assert(/\.fv-root \.fv-esq-volver\{[^}]*min-height:44px/.test(css) && /\.fv-root \.fv-esq-var\{[^}]*min-height:44px/.test(css), 'botones de Alineación ≥ 44 px');
assert(!/fv-sheet/.test(css) && !/hojaEsquema/.test(src), 'sin la hoja antigua');

console.log(fallas ? 'FALLOS ' + fallas : 'TODO OK');
process.exit(fallas ? 1 : 0);
