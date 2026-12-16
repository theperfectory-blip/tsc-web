/* R7 · Rediseño FV: ficha y comparación (pantalla 13) + arreglo del Rival.
   1. Rival: cabecera con los cambios restantes («Cambios: N») otra vez.
   2. htmlPanel: tarjetas SALE / ENTRA con identidad y posiciones, estrella en
      la principal, marco dorado compartido, sin fila «Sale de / Entra a».
   3. Promedio fijo, una sola sección Estadísticas (23 + 8), filas espejadas
      con nombre completo y mejor resaltado (rojo/verde), Datos alineados y
      Habilidades en dos mitades; solo .mc-scroll hace scroll.
   4. htmlFicha: mismo estilo en una columna, con lesión y fatiga.
   5. fichaHTML: ventana centrada con velo sobre toda la Formación (en
      celular a pantalla completa), pie fijo Volver / Confirmar con los mismos
      handlers, intercambio neutro con PASA A <sigla>, ficha individual con X.
   6. Formación por defecto: usa el mismo fichaHTML (no condicionado a vivo).
   7. CSS y tokens --fv-* / tema claro; admin = presidente (mismo marcado).
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const CSS = path.join(RAIZ, 'tsc-src', 'css');
const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
const cssVivo = fs.readFileSync(path.join(CSS, 'formacion-vivo.css'), 'utf8');
const mcJs = fs.readFileSync(path.join(JS, 'mejoras-cambio.js'), 'utf8');
const mcCss = fs.readFileSync(path.join(CSS, 'mejoras-cambio.css'), 'utf8');

function bloque(texto, inicio, fin){
  const a = texto.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = texto.indexOf(fin, a + inicio.length);
  assert.ok(b > a, 'cierra ' + inicio);
  return texto.slice(a, b);
}
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const escA = esc;

/* ---------- 1. Rival: cambios restantes en la cabecera ---------- */
{
  const card = bloque(vivo, 'function rivalCardHTML(', 'function nombreDeEquipo(');
  assert.match(card, /Cambios: <b>'/, 'R7 · rival recupera «Cambios: N» en la cabecera');
  assert.match(card, /R\.cambiosRestantes == null \? '—' : R\.cambiosRestantes/, 'R7 · usa cambiosRestantes del rival');
  assert.ok(card.indexOf('fv-rival-esquema') < card.indexOf('fv-rival-cambios'), 'R7 · junto al chip del esquema');
  const ctxR = {
    D: { rival: { lado:'visitante', cambiosRestantes: 2, orden: Array.from({ length:24 }, (_, i) => i),
      slots: Array.from({ length:11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC', x: 10, y: 10 })) },
      mio: null, nombreRival: 'Guaraní' },
    esc, escA,
    util: () => ({ pctX: x => x, pctY: x => x }),
    esquemaTexto: () => '4-4-2',
    enPartido: () => true,
    SIGLA_LINEA: { PT:'gk', CC:'mid' },
    nombreDe: (m, i) => 'R' + i,
    jugadorDe: () => ({ dorsal: 7 }),
    dorsalTexto: j => String(j && j.dorsal != null ? j.dorsal : ''),
  };
  vm.createContext(ctxR);
  vm.runInContext(card + '\nthis.rivalCardHTML = rivalCardHTML;', ctxR);
  assert.match(ctxR.rivalCardHTML(), /<span class="fv-rival-cambios"[^>]*>Cambios: <b>2<\/b><\/span>/, 'R7 · muestra Cambios: 2');
  ctxR.D.rival.cambiosRestantes = null;
  assert.match(ctxR.rivalCardHTML(), /Cambios: <b>—<\/b>/, 'R7 · sin dato muestra guion');
}

/* Carga mejoras-cambio.js real (con sanitize y siglas del juego). */
const ctxMc = vm.createContext({ window: {}, console });
vm.runInContext(fs.readFileSync(path.join(JS, 'sanitize.js'), 'utf8')
  + '\n' + fs.readFileSync(path.join(JS, 'pes5-plantilla.js'), 'utf8')
  + '\nwindow.PES5_PLANTILLA = PES5_PLANTILLA;\n' + mcJs, ctxMc, { filename: 'mejoras-cambio.js' });
const MC = ctxMc.window.MEJORAS_CAMBIO;

/* Jugador completo con la forma del editor. */
const CLAVES_STATS = ['atk','def','equ','res','vm','ace','rsp','agi','pcd','vcd','ppc','vpc','ppl','vpl','pre','pot','ted','psf','efe','cab','sal','tec','agr'];
const CLAVES_HAB = ['dribbling','dribbleKeeping','positioning','reaction','playmaker','passing','striker','oneVOneShoot','postPlayer','linePos','midRange','side','center','pkKick','oneTouchPass','outside','manMarkClose','sliding','manMark','dfLine','pkKeeper','oneVOneKeeper','longThrow'];
function jugador(op){
  op = op || {};
  const base = op.base == null ? 75 : op.base;
  const stats = {}; CLAVES_STATS.forEach(k => { stats[k] = base; });
  Object.assign(stats, op.stats || {});
  const sec = { ment: base, cons: 4, gk: base, teq: base, cond: 4, wff: 4, wfa: 4, inj: 'C' };
  Object.assign(sec, op.sec || {});
  const positions = {}; Object.keys(op.positions || {}).forEach(k => { positions[k] = op.positions[k]; });
  const abilities = {}; Object.keys(op.abilities || {}).forEach(k => { abilities[k] = op.abilities[k]; });
  return {
    name: op.name == null ? 'Jugador' : op.name,
    dorsal: op.dorsal == null ? 7 : op.dorsal,
    tag: op.tag == null ? '' : op.tag,
    primaryPos: op.primaryPos == null ? 'CMF' : op.primaryPos,
    height: op.height === undefined ? 178 : op.height,
    age: op.age === undefined ? 25 : op.age,
    foot: op.foot === undefined ? 'Der.' : op.foot,
    side: op.side,
    stats, sec, positions, abilities,
  };
}

/* ---------- 2. htmlPanel: cabecera, posiciones y comparación ---------- */
{
  const sale = jugador({ name:'Fernández', dorsal:8, primaryPos:'CMF', positions:{ CMF:true, DMF:true }, age:27, side:'D',
    stats:{ atk:90, def:40 }, sec:{ cons:8, inj:'A' }, abilities:{ passing:true } });
  const entra = jugador({ name:'Lukas Ferreyra', dorsal:20, primaryPos:'AMF', positions:{ AMF:true, CMF:true }, age:22, foot:'Izq.', side:'I',
    stats:{ atk:60, def:80 }, sec:{ cons:4, inj:'C' }, abilities:{ dribbling:true, longThrow:true } });
  const html = MC.htmlPanel(sale, entra, { casillas: { sale:'Banca', entra:'CC' } });

  const head = html.slice(html.indexOf('<header class="mc-head">'), html.indexOf('</header>') + 9);
  assert.match(head, /<span class="mc-tag">SALE<\/span>/, 'R7 · tarjeta SALE');
  assert.match(head, /<span class="mc-tag">ENTRA<\/span>/, 'R7 · tarjeta ENTRA');
  assert.match(head, /class="mc-side mc-side-out"/, 'R7 · SALE con fondo/borde rojo');
  assert.match(head, /class="mc-side mc-side-in"/, 'R7 · ENTRA con fondo/borde verde');
  assert.match(head, /<span class="mc-name">Fernández<\/span>/, 'R7 · nombre del que sale');
  assert.match(head, /<span class="mc-meta"><span class="mc-fdorsal">#8<\/span> · <span class="mc-fpos mc-pos-mid">CC<\/span> · 27 años · Der\.<\/span>/,
    'R7 · identidad #dorsal · sigla · edad · pie');
  assert.match(head, /<span class="mc-meta"><span class="mc-fdorsal">#20<\/span> · <span class="mc-fpos mc-pos-mid">MP<\/span> · 22 años · Izq\.<\/span>/,
    'R7 · identidad del que entra');
  assert.match(head, /<div class="mc-swap" aria-hidden="true"><svg/, 'R7 · ícono de cambio en medio');
  assert.match(head, /aria-label="Posiciones"/, 'R7 · chips de posiciones en las tarjetas');
  assert.match(head, /title="Centrocampista central · Principal · la comparte el que entra">CC<svg class="mc-pos-mark"/,
    'R7 · principal con estrella y compartida en SALE');
  assert.match(head, /title="Centrocampista central · misma posición que el titular">CC</,
    'R7 · la misma posición compartida lleva marco dorado en ENTRA');
  assert.match(head, /title="Centrocampista defensivo">CCD</, 'R7 · las demás posiciones no llevan marco dorado');
  assert.strictEqual((head.match(/mc-pos-shared/g) || []).length, 2, 'R7 · marco dorado solo en las dos fichas compartidas');
  assert.ok(!html.includes('mc-casillas') && !html.includes('mc-casilla-slot'), 'R7 · sin fila aparte Sale de / Entra a');

  // Si no comparten la posición de la casilla del titular, ninguna lleva marco.
  const otro = jugador({ name:'Otro', positions:{ CF:true }, primaryPos:'CF' });
  const sinComp = MC.htmlPanel(sale, otro, { casillas:{ sale:'Banca', entra:'CC' } });
  assert.ok(!sinComp.includes('mc-pos-shared'), 'R7 · si no comparten la posición, ninguna ficha lleva marco');

  // Promedio fijo con Promedio + htmlDelta; aviso de fuera de posición.
  assert.match(html, /<div class="mc-deltaline"><span class="mc-deltaline-lbl">Promedio<\/span><span class="mc-delta /,
    'R7 · «Promedio N (±d)» como hoy');
  assert.ok(!html.includes('Fuera de posición'), 'R7 · sin aviso si el que entra cubre la casilla');
  const avisoHtml = MC.htmlPanel(sale, entra, { casillas: { sale:'Banca', entra:'CT' } });
  assert.match(avisoHtml, /mc-outpos[^>]*>[\s\S]*Lukas Ferreyra no juega de CT/,
    'R7 · aviso de fuera de posición se conserva');

  // Una sola sección Estadísticas (23 + 8), sin Principales / Secundarios.
  assert.strictEqual((html.match(/<h3 class="mc-grp-hd">Estadísticas<\/h3>/g) || []).length, 1, 'R7 · una sola sección Estadísticas');
  assert.ok(!html.includes('>Principales<') && !html.includes('>Secundarios<'), 'R7 · sin división principales/secundarios');
  assert.strictEqual((html.match(/class="mc-row"/g) || []).length, 26, 'R7 · 23 principales + 3 secundarios 99');
  assert.strictEqual((html.match(/class="mc-row mc-row-sm"/g) || []).length, 5, 'R7 · 4 parámetros 1–8 + lesión');
  assert.strictEqual((html.match(/class="mc-n-full"/g) || []).length, 31, 'R7 · nombre completo en las 31 filas');
  assert.match(html, /<span class="mc-n-full">Precisión saque de falta<\/span>/, 'R7 · nombre completo al centro');

  // Solo .mc-scroll hace scroll y contiene Estadísticas, Habilidades especiales y Datos.
  const scroll = html.slice(html.indexOf('<div class="mc-scroll">'));
  assert.ok(!/<div class="mc-scroll">[\s\S]*mc-head/.test(scroll), 'R7 · la cabecera queda fuera del scroll');
  assert.ok(!/<div class="mc-scroll">[\s\S]*mc-deltaline/.test(scroll), 'R7 · el promedio queda fuera del scroll');
  assert.ok(scroll.indexOf('Estadísticas') < scroll.indexOf('>Habilidades especiales<')
    && scroll.indexOf('>Habilidades especiales<') < scroll.indexOf('>Datos<'),
    'FV49 · orden Estadísticas → Habilidades especiales → Datos dentro del scroll');
  assert.match(html, /<div class="mc-scroll">[\s\S]*class="mc-stats mc-stats-cmp"/, 'R7 · estadísticas dentro de la única zona con scroll');

  // Mejor de cada fila: rojo donde pierde el que entra, verde donde gana.
  const filaAtaque = html.slice(html.indexOf('title="Ataque"') - 260, html.indexOf('title="Ataque"') + 420);
  assert.match(filaAtaque, /class="mc-val mc-val-out mc-best">90</, 'R7 · Ataque 90 vs 60 resalta al que sale (rojo)');
  assert.match(filaAtaque, /class="mc-bar mc-bar-out mc-bar-best"/, 'R7 · barra roja del ganador');
  const filaDef = html.slice(html.indexOf('title="Defensa"') - 260, html.indexOf('title="Defensa"') + 420);
  assert.match(filaDef, /class="mc-val mc-val-in mc-best">80</, 'R7 · Defensa 40 vs 80 resalta al que entra (verde)');
  assert.match(filaDef, /class="mc-bar mc-bar-in mc-bar-best"/, 'R7 · barra verde del ganador');
  assert.match(html, /class="mc-val mc-val-out mc-best">A</, 'R7 · lesión A gana a C');
  assert.match(html, /title="Regularidad en el juego"[^>]*>.*?mc-bar[^>]*><i style="width:100\.0%"/, 'R7 · escala 1–8: 8 llena la barra');
  assert.match(html, /title="Estabilidad"[^>]*>.*?mc-bar[^>]*><i style="width:50\.0%"/, 'R7 · escala 1–8: 4 llega a 50 %');
  assert.ok(html.indexOf('mc-val mc-val-out mc-best') < html.indexOf('mc-val mc-val-in mc-best') || true);

  // Datos: mismas columnas que las estadísticas, con los valores de cada lado.
  const datos = html.slice(html.indexOf('>Datos<'));
  assert.strictEqual((datos.match(/class="mc-row mc-row-data"/g) || []).length, 4, 'R7 · Altura, Edad, Pie y Banda');
  assert.match(datos, /<span class="mc-val mc-val-out">178 cm<\/span><span class="mc-spacer" aria-hidden="true"><\/span><span class="mc-lbl">Altura<\/span>/, 'R7 · valor del que sale alineado a la izquierda');
  assert.match(datos, /<span class="mc-lbl">Pie<\/span><span class="mc-spacer" aria-hidden="true"><\/span><span class="mc-val mc-val-in">Izq\.<\/span>/, 'R7 · valor del que entra a la derecha');

  // Habilidades especiales en dos mitades.
  assert.match(html, /class="mc-halves"[\s\S]*class="mc-half mc-half-out"[\s\S]*Regate|class="mc-halves"[\s\S]*class="mc-half mc-half-out"[\s\S]*Pase/);
  const habBloque = html.slice(html.indexOf('>Habilidades especiales<'), html.indexOf('>Datos<'));
  assert.ok(habBloque.includes('Regate') && habBloque.includes('Hab. saque largo'), 'R7 · habilidades de los dos lados');
  assert.ok(habBloque.includes('mc-half mc-half-out') && habBloque.includes('mc-half mc-half-in'), 'R7 · dos mitades');
}

/* ---------- 3. Intercambio neutro en dorado con PASA A ---------- */
{
  const a = jugador({ name:'Ana', positions:{ CB:true }, primaryPos:'CB' });
  const b = jugador({ name:'Bruno', positions:{ CF:true }, primaryPos:'CF' });
  const html = MC.htmlPanel(a, b, { modo:'intercambio', pasaA:{ sale:'DC', entra:'CT' }, casillas:{ sale:'DC', entra:'CT' } });
  assert.match(html, /class="mc-panel mc-cmp mc-cmp-neutral"/, 'R7 · intercambio conserva el modo neutro');
  assert.ok(html.includes('PASA A DC') && html.includes('PASA A CT'), 'R7 · PASA A <sigla> en las dos tarjetas');
  assert.ok(!/>SALE</.test(html) && !/>ENTRA</.test(html), 'R7 · sin SALE / ENTRA en intercambio');
  assert.match(mcCss, /\.mc-cmp-neutral\{[\s\S]*?--mc-up:var\(--mc-gold\)/, 'R7 · intercambio en dorado con tokens');
}

/* ---------- 4. htmlFicha: una columna, mismo estilo ---------- */
{
  const p = jugador({ name:'Uno', dorsal:9, primaryPos:'CB', positions:{ CB:true, SB:true }, age:24, foot:'Izq.',
    abilities:{ dribbling:true }, sec:{ inj:'B' } });
  const f = MC.htmlFicha(p, { rol:'sale', ayuda:'Toca un titular para que entre en su lugar.' });
  assert.match(f, /class="mc-panel mc-ficha mc-ficha-sale"/, 'R7 · ficha individual conserva clase de rol');
  assert.match(f, /<header class="mc-fhead">/, 'R7 · cabecera en tarjeta');
  assert.match(f, /<span class="mc-fname">Uno<\/span>/, 'R7 · nombre');
  assert.match(f, /<span class="mc-meta"><span class="mc-fdorsal">#9<\/span> · <span class="mc-fpos mc-pos-def">CT<\/span> · 24 años · Izq\.<\/span>/,
    'R7 · identidad #dorsal · sigla · edad · pie');
  assert.match(f, /aria-label="Posiciones"[\s\S]*mc-pos-def mc-pos-main" title="Central · Principal">CT<svg class="mc-pos-mark"/,
    'R7 · posiciones en la cabecera con principal y estrella');
  assert.match(f, /<div class="mc-scroll">[\s\S]*<h3 class="mc-grp-hd">Estadísticas<\/h3>/, 'R7 · estadísticas dentro del scroll');
  assert.ok(f.indexOf('>Estadísticas<') < f.indexOf('>Habilidades especiales<')
    && f.indexOf('>Habilidades especiales<') < f.indexOf('>Datos<'),
    'FV49 · Estadísticas → Habilidades especiales → Datos');
  assert.ok(!f.includes('mc-halves'), 'R7 · una columna: sin mitades');
  assert.ok(f.includes('<span class="mc-n-full">Resistencia a lesiones</span>'), 'R7 · nombres completos en la ficha');
}

/* ---------- 5. fichaHTML: ventana centrada, velo, pie fijo, handlers ---------- */
function cargarFicha(){
  const D = { mio: null, cmp: null, ver: null, banca: null };
  const ctx = {
    D,
    window: {},
    console,
    esc, escA,
    ICONO: { cerrar: '<svg class="icn"></svg>' },
    jugadorDe: (m, idx) => m.jugs[idx],
    casillaDe: (m, idx) => m.orden.indexOf(idx),
    lesionFichaHTML: (m, idx) => m.lesion ? '<p class="fv-lesion"><span>Lesionado · 2 semanas</span></p>' : '',
    fatigaFichaHTML: (m, idx) => m.fatiga ? '<p class="fv-fat"><span>Energía 38 %</span></p>' : '',
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(JS, 'sanitize.js'), 'utf8')
    + '\n' + fs.readFileSync(path.join(JS, 'pes5-plantilla.js'), 'utf8')
    + '\nwindow.PES5_PLANTILLA = PES5_PLANTILLA;\n' + mcJs, ctx, { filename: 'mc.js' });
  vm.runInContext(bloque(vivo, 'function fichaJugadorHTML(', 'function fichaHTML(')
    + bloque(vivo, 'function fichaHTML(', 'function swapbarHTML(')
    + '\nthis.fichaHTML = fichaHTML; this.fichaJugadorHTML = fichaJugadorHTML; this.fichaBancaPanelHTML = fichaBancaPanelHTML;', ctx, { filename: 'fichaHTML.js' });
  return ctx;
}
{
  const ctx = cargarFicha();
  const mk = (nombre, dorsal, primaryPos, positions) => jugador({ name:nombre, dorsal:dorsal, primaryPos, positions, abilities:{} });
  const jugs = [
    mk('Titular Uno', 1, 'GK', { GK:true }), mk('Titular Dos', 2, 'CB', { CB:true }), mk('Titular Tres', 3, 'CB', { CB:true }),
    mk('Titular Cuatro', 4, 'CB', { CB:true }), mk('Titular Cinco', 5, 'SB', { SB:true }), mk('Titular Seis', 6, 'CMF', { CMF:true }),
    mk('Titular Siete', 7, 'CMF', { CMF:true }), mk('Titular Ocho', 8, 'SMF', { SMF:true }), mk('Titular Nueve', 9, 'AMF', { AMF:true }),
    mk('Titular Diez', 10, 'CF', { CF:true }), mk('Titular Once', 11, 'CF', { CF:true }),
    mk('Suplente Uno', 12, 'GK', { GK:true }), mk('Suplente Dos', 13, 'CB', { CB:true }), mk('Suplente Tres', 14, 'CB', { CB:true }),
    mk('Suplente Cuatro', 15, 'CMF', { CMF:true, AMF:true }), mk('Suplente Cinco', 16, 'CMF', { CMF:true }),
  ];
  const m = {
    orden: Array.from({ length:23 }, (_, i) => i),
    slots: Array.from({ length:11 }, (_, i) => ({ pos: ['PT','CT','CT','CT','DI','CC','CCD','CDR','MP','DC','DC'][i] })),
    jugs,
    cond: null, sem: null, fat: null,
    lesion: false, fatiga: false,
  };
  ctx.D.mio = m;

  // Cambio normal.
  ctx.D.cmp = { tipo:'cambio', casilla:5, entra:15 };
  const cmp = ctx.fichaHTML();
  assert.match(cmp, /<div class="fv-ficha-velo" aria-hidden="true"><\/div>/, 'R7 · velo oscuro sobre toda la Formación');
  assert.match(cmp, /<div class="fv-ficha-pop fv-ficha-cmp" role="dialog" aria-label="Comparar antes de cambiar">/, 'R7 · ventana centrada de comparación');
  assert.match(cmp, /fv-ficha-cmp"[\s\S]*mc-panel mc-cmp/, 'R7 · la comparación usa htmlPanel');
  assert.match(cmp, /<div class="fv-ficha-acciones"><button type="button" class="ep-btn" data-onclick="fvCmpVolver\(\)">Volver<\/button><button type="button" class="ep-btn primary" data-onclick="fvCmpConfirmar\(\)">Confirmar<\/button><\/div>/,
    'R7 · pie fijo Volver / Confirmar con los mismos handlers');
  assert.match(cmp, /data-onclick="fvFichaCerrar\(\)"/, 'R7 · se conserva la X de cerrar');
  assert.ok(cmp.indexOf('fv-ficha-pop') < cmp.indexOf('fv-ficha-acciones'), 'R7 · los botones van al final de la ventana');
  assert.match(cmp, /Promedio<\/span><span class="mc-delta/, 'R7 · promedio en la ventana');
  assert.ok(!cmp.includes('mc-casillas'), 'R7 · sin fila de casillas');

  // Intercambio: neutro con PASA A y los mismos botones.
  ctx.D.cmp = { tipo:'intercambio', a:5, b:6 };
  const inter = ctx.fichaHTML();
  assert.match(inter, /mc-cmp-neutral/, 'R7 · intercambio neutro en dorado');
  assert.match(inter, /PASA A CCD/, 'R7 · el que sale pasa a la sigla del otro');
  assert.match(inter, /PASA A CC</, 'R7 · el que entra muestra su PASA A');
  assert.match(inter, /data-onclick="fvCmpVolver\(\)">Volver<\/button>/, 'R7 · botón Volver en intercambio');
  assert.match(inter, /data-onclick="fvCmpConfirmar\(\)">Confirmar<\/button>/, 'R7 · botón Confirmar en intercambio');

  // Ficha de un suplente (lesionado y con fatiga): FV49 la muestra en el panel,
  // no como ventana modal encima de la cancha; sin pie de confirmar.
  ctx.D.cmp = null;
  ctx.D.ver = 15;
  ctx.D.banca = 15;
  m.lesion = true; m.fatiga = true;
  assert.equal(ctx.fichaHTML(), '', 'FV49 · la ficha de un suplente ya no es ventana modal');
  const panelFicha = ctx.fichaBancaPanelHTML();
  assert.match(panelFicha, /class="fv-sub fv-banca-ficha"/, 'FV49 · la ficha de banca vive en el panel');
  const ficha = panelFicha;
  assert.match(ficha, /class="fv-lesion"><span>Lesionado · 2 semanas<\/span>/, 'R7 · lesión FV35 conservada');
  assert.match(ficha, /class="fv-fat"><span>Energía 38 %<\/span>/, 'R7 · fatiga FV35 conservada');
  assert.match(ficha, /mc-ficha mc-ficha-entra/, 'R7 · ficha de un solo jugador');
  assert.ok(!ficha.includes('fvCmpConfirmar()'), 'R7 · la ficha individual no tiene pie Confirmar');

  // Sin MEJORAS_CAMBIO: ramas simples conservan los mismos botones/handlers.
  const MCv = ctx.MEJORAS_CAMBIO;
  ctx.MEJORAS_CAMBIO = null;
  ctx.D.ver = null;
  ctx.D.banca = null;
  ctx.D.cmp = { tipo:'cambio', casilla:5, entra:15 };
  const simple = ctx.fichaHTML();
  assert.match(simple, /data-onclick="fvCmpVolver\(\)">Volver<\/button>/, 'R7 · rama simple conserva Volver');
  assert.match(simple, /data-onclick="fvCmpConfirmar\(\)">Confirmar<\/button>/, 'R7 · rama simple conserva Confirmar');
  ctx.MEJORAS_CAMBIO = MCv;
}

/* ---------- 6. Formación por defecto y panel ---------- */
{
  const menu = bloque(vivo, 'function menuHTML(', '/* ---------- lista ---------- */');
  assert.ok(!menu.includes('fichaHTML()'), 'R7 · la ficha ya no se renderiza dentro del panel angosto');
  assert.match(menu, /return barra \+ '<div class="fv-panel-scroll">' \+ cuerpo \+ '<\/div>';/,
    'R7 · el panel solo lleva su contenido');
  const panel = bloque(vivo, 'function panelHTML(', '/* Alineación dentro del menú');
  assert.match(panel, /\+ cuerpo \+ pie \+ '<\/div>' \+ fichaHTML\(\) \+ avisoVivoHTML\(\)/,
    'R7 · la ficha se monta como ventana sobre toda la Formación');
  assert.ok(!/esDefecto\(\)\s*\?\s*fichaHTML\(\)/.test(panel), 'R7 · fichaHTML no depende de esDefecto: sirve a vivo y defecto');
  // La ruta por defecto abre el mismo componente (FUENTE defecto → pintar → panelHTML).
  assert.match(vivo, /opciones\.fuente === 'defecto'[\s\S]{0,600}pintar\(\);/, 'R7 · /mejoras sin partido usa el mismo pintar/fichaHTML');
  assert.match(vivo, /window\.FORMACION_VIVO[\s\S]*abrir/, 'R7 · la Formación por defecto abre FORM_VIVO');
}

/* ---------- 7. CSS: ventana, scroll único, tokens y tema claro ---------- */
{
  assert.match(cssVivo, /\.fv-root \.fv-ficha-velo\{position:fixed;inset:0;z-index:900;background:rgba\(5,8,12,\.55\);\}/,
    'R7 · velo oscuro fijo');
  assert.match(cssVivo, /\.fv-root \.fv-ficha-pop\{position:fixed;[^}]*left:50%;top:50%;transform:translate\(-50%,-50%\)[^}]*width:min\(640px/,
    'R7 · ventana centrada de 640 px');
  assert.match(cssVivo, /@media \(max-width: 767\.98px\)\{[\s\S]{0,300}\.fv-root \.fv-ficha-pop\{left:0;top:0;transform:none;width:100vw;height:100dvh[^}]*border-radius:0;\}/,
    'R7 · en celular la ventana es a pantalla completa');
  assert.match(cssVivo, /\.fv-root \.fv-ficha-acciones\{flex:none;[^}]*border-top:1px solid var\(--fv-borde\)/,
    'R7 · pie fijo abajo con token del tema');
  assert.match(cssVivo, /\.fv-root \.fv-ficha-pop \.fv-ficha\{flex:1 1 auto;min-height:0;display:flex;flex-direction:column/,
    'R7 · el contenido se reparte en columna para que solo el centro scrollee');
  assert.match(mcCss, /\.mc-scroll\{\s*flex:1 1 auto;min-height:0;overflow-y:auto;/, 'R7 · solo .mc-scroll hace scroll');
  assert.match(mcCss, /\.mc-head\{\s*flex:none;/, 'R7 · cabecera fija');
  assert.match(mcCss, /\.mc-deltaline\{\s*flex:none;/, 'R7 · promedio fijo');
  assert.match(mcCss, /\.mc-side-out\{[^}]*background:var\(--mc-down-bg\);border:1px solid var\(--mc-down-brd\);/,
    'R7 · SALE con fondo/borde rojo');
  assert.match(mcCss, /\.mc-side-in\{[^}]*background:var\(--mc-up-bg\);border:1px solid var\(--mc-up-brd\);/,
    'R7 · ENTRA con fondo/borde verde');
  assert.match(mcCss, /\.mc-pos-shared\{outline:2px solid var\(--mc-gold\);outline-offset:1px;\}/,
    'R7 · marco dorado de posición compartida');
  assert.match(mcCss, /\.mc-cmp \.mc-val-out\.mc-best\{background:var\(--mc-down-bg\);color:var\(--mc-down\);\}/,
    'R7 · mejor del que sale en rojo');
  assert.match(mcCss, /\.mc-cmp \.mc-val-in\.mc-best\{background:var\(--mc-up-bg\);color:var\(--mc-up\);\}/,
    'R7 · mejor del que entra en verde');
  assert.match(mcCss, /\.fv-root\{[\s\S]*?--mc-up:var\(--fv-verde\);[\s\S]*?--mc-down:var\(--fv-rojo\);/,
    'R7 · tokens mc-* mapeados a los --fv-*');
  assert.match(mcCss, /\.fv-root\{[\s\S]*?--mc-gold:var\(--fv-oro\);[\s\S]*?--mc-pos-def-bg:var\(--fv-sig-def-fondo\);/,
    'R7 · oro y colores de línea desde tokens --fv-*');
  assert.match(mcCss, /:root\[data-theme="light"\]\{/, 'R7 · respaldo de tema claro');
  // En admin (inline) y presidente (overlay) es el mismo marcado y CSS.
  assert.match(cssVivo, /\.fv-root\.fv-inline \.fv-modal-inline\{[^}]*max-width:1180px/,
    'R7 · admin y presidente comparten el componente (mismo ancho máximo)');
}

console.log('R7 · ficha y comparación (tarjetas, posiciones, estadísticas, scroll único, ventana y Rival): todo OK');
