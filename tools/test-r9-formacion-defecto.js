/* R9 · Rediseño FV: Formación por defecto con el mismo diseño (pantalla 17)
   y repaso final.

   Comprueba con bloques reales de formacion-vivo.js / mejoras-page.js (vm, sin
   navegador):
   1. Cabecera espejo de la en vivo: escudo, título, subtítulo de borrador y
      chip «Por defecto» (no «Se aplica ya» ni «Por confirmar»).
   2. Mismo esqueleto que en vivo: cancha con zonas, menú con miga, plantel,
      pie con contador y Confirmar. Diferencias conservadas: sin Marcaje, sin
      Rival, sin Alineación auto. (FV30D) y sin flechas de condición sin partido.
   3. Enviar sigue mandando por defecto: confirmarDefecto -> armarTacticaPedido.
   4. R9: CSS muerto de la UI anterior quitado (lista fija) y 375 px / tema
      claro con las reglas del esqueleto.

   node tools/test-r9-formacion-defecto.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js');
const MEJORAS = path.join(RAIZ, 'tsc-src', 'js', 'mejoras-page.js');
const CSS = path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css');
const vivo = fs.readFileSync(JS, 'utf8');
const mejoras = fs.readFileSync(MEJORAS, 'utf8');
const css = fs.readFileSync(CSS, 'utf8');

function bloque(texto, inicio, fin){
  const a = texto.indexOf(inicio);
  assert.ok(a >= 0, 'existe ' + inicio);
  const b = texto.indexOf(fin, a + inicio.length);
  assert.ok(b > a, 'cierra ' + inicio);
  return texto.slice(a, b);
}
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const escA = esc;

/* ---------- 1. Chip «Por defecto» y estado en vivo intacto ---------- */
{
  const chipJs = bloque(vivo, 'function estadoChipHTML(', '/* FV5: aviso de solo lectura');
  const ctx = {
    D: { st: { partidoCargado: true, alineacionAbierta: true, partidoEmpezado: false } },
    esDefecto: () => true,
    hayPartido: () => true,
    puedeEscribir: () => true,
    puedeEditar: () => true,
    bloqueadoPorPedido: () => false,
  };
  vm.createContext(ctx);
  vm.runInContext(chipJs + '\nthis.chip = estadoChipHTML;', ctx);
  const defecto = ctx.chip();
  assert.match(defecto, /class="fv-chip fv-chip-estado wait">Por defecto<\/span>/, 'R9 · en formación por defecto el chip dice «Por defecto»');
  assert.doesNotMatch(defecto, /Se aplica ya|Por confirmar/, 'R9 · no muestra «Se aplica ya» ni el viejo «Por confirmar»');

  ctx.esDefecto = () => false;
  const enVivo = ctx.chip();
  assert.match(enVivo, /class="fv-chip fv-chip-estado ok">Se aplica ya<\/span>/, 'R9 · en vivo el chip sigue diciendo «Se aplica ya»');
  ctx.puedeEscribir = () => false;
  assert.match(ctx.chip(), /fv-chip-estado wait">En espera/, 'R9 · en vivo sin escritura sigue «En espera»');
  ctx.puedeEditar = () => false;
  assert.match(ctx.chip(), /fv-chip-estado ro">Solo lectura/, 'R9 · en vivo sin edición sigue «Solo lectura»');
}

/* ---------- 2. Cabecera de la por defecto: subtítulo, sin línea de vivo ---------- */
{
  assert.match(vivo, /\(esDefecto\(\) \? '<p class="fv-hd-sub">Sin partido: se guarda como borrador y se publica con el save<\/p>' : ''\)/,
    'R9 · la cabecera por defecto muestra la línea de borrador/publicación');
  assert.match(css, /\.fv-root \.fv-hd-sub\{margin:0;font-size:13px;line-height:1\.25;color:var\(--fv-apagado\);\}/,
    'R9 · el subtítulo usa el token apagado (oscuro y claro)');
  assert.match(vivo, /const titulo = esProgramado\(\)[\s\S]{0,180}esDefecto\(\) \? 'Formación' : 'Formación en vivo'/,
    'R9 · el título por defecto se conserva y se suma el título programado');
  assert.match(vivo, /<div class="fv-hd-txt"><h2>' \+ titulo \+ '<\/h2>'\s*\+ \(esBaseDefecto\(\) \? '' : estadoLineaHTML\(\)\)\s*\+ \(esProgramado\(\) \? '<p class="fv-hd-sub">' \+ esc\(typeof subtituloProgramado === 'function' \? subtituloProgramado\(m\) : 'Sin datos de esta competición todavía'\) \+ '<\/p>' : \(esDefecto\(\) \? '<p class="fv-hd-sub">/,
    'R9 · los subtítulos por defecto y programado van bajo el título');
}

/* ---------- 3. Mismo esqueleto y pie con contador en la por defecto ---------- */
{
  const pedidoJs = bloque(vivo, 'function pedidoHTML(', '/* R6');
  const ctx = {
    D: {
      order: [], sent: [], msg: null, pedidoAbierto: false, aplicando: false,
      sel: null, banca: null, cmp: null, modoIntercambio: null, mio: { slots: [], orden: [] },
      avisoCambio: false,
    },
    esc, escA,
    ICONO: { check: '<svg class="icn"></svg>', cerrar: '<svg class="icn"></svg>', lista: '<svg class="icn"><path d="m3 7 2 2 4-4"/></svg>' },
    esDefecto: () => true,
    puedeEscribir: () => true,
    bloqueadoPorPedido: () => false,
    vivoDesactualizada: () => false,
    pedidoEstadoHTML: () => '',
    cambiosPitchHTML: () => '',
    pintar: () => {},
    document: { activeElement: null },
    window: null,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext('let _pedidoFocus = null;\n' + pedidoJs + '\nthis.pedidoHTML = pedidoHTML;', ctx);
  ctx.D.order = [{ txt: 'Esquema: 4-4-2 A2', ops: [{ op: 'variante' }], clave: 'esquema' }];
  const html = ctx.pedidoHTML();
  assert.match(html, /class="fv-pedido-contador"/, 'R9 · la por defecto usa el mismo contador del pie');
  assert.match(html, /1<\/b> cambio pendiente/, 'R9 · el contador de la por defecto cuenta los cambios');
  assert.match(html, /Último: Esquema: 4-4-2 A2/, 'R9 · el contador muestra el último cambio');
  assert.match(html, /data-onclick="fvRestablecer\(\)"[^>]*>Deshacer</, 'R9 · Deshacer del pie conserva su handler');
  assert.match(html, /data-onclick="fvEnviar\(\)"[^>]*><svg class="icn"><\/svg>Confirmar</, 'R9 · el botón de envío se llama «Confirmar»');
  assert.doesNotMatch(html, /Se envía al confirmar/, 'FV52B · la cabecera del detalle ya no dice «Se envía al confirmar»');
  assert.match(html, /class="fv-pedido-pop"[^>]*hidden/, 'R9 · el detalle de cambios arranca oculto en la por defecto');
  assert.match(html, /class="fv-pedido-fondo"[^>]*hidden/, 'R9 · el fondo del detalle arranca oculto');

  // La por defecto pasa por la misma estructura de 3 zonas que la en vivo.
  assert.match(vivo, /'<div class="fv-body">'\s*\+ panel/,
    'R9 · el cuerpo usa .fv-body en las dos fuentes');
  assert.match(vivo, /'<div class="fv-work' \+ \(intercambiando \? ' fv-work-libre' : ''\) \+ \(D\.menu \? ' fv-work-menu' : ''\) \+ '">'/,
    'R9 · cancha y panel comparten .fv-work');
  assert.match(vivo, /'<div class="fv-pitchcol">' \+ canchaCardHTML\(editable\) \+ '<\/div>'\s*\+ '<div class="fv-panelcol'/,
    'R9 · cancha a la izquierda/arriba y panel a la derecha/abajo');
  assert.match(vivo, /pie = editable \? '<div class="fv-foot">' \+ pedidoHTML\(\) \+ '<\/div>'/,
    'R9 · el pie con contador se monta también en la por defecto');
}

/* ---------- 4. Diferencias que se conservan ---------- */
{
  // Capas: sin Marcaje en la por defecto.
  const capasJs = bloque(vivo, 'const CAPAS = ', 'function esquemaTexto(');
  const ctxCapas = {
    D: { sel: null, modoIntercambio: null, capa: 'estado', mio: {} },
    enModoIntercambio: () => false, esDefecto: () => true, esc,
  };
  vm.createContext(ctxCapas);
  vm.runInContext(capasJs + '\nthis.capas = capasHTML;', ctxCapas);
  const capas = ctxCapas.capas();
  assert.equal((capas.match(/<button/g) || []).length, 4, 'R9 · la por defecto conserva 3 capas + Intercambiar');
  assert.ok(!capas.includes('Marcaje') && !capas.includes('data-c="marcaje"'), 'R9 · sin capa Marcaje en la por defecto');

  // Menú: sin Rival.
  const menusJs = bloque(vivo, 'function menusDe(', 'function rutaHTML(');
  const ctxMenus = {
    MENUS: [['alineacion', 'Alineación'], ['equipo', 'Ajustes equipo'], ['estrategia', 'Ajustes estrategia'], ['lanzador', 'Lanzador / Capitán'], ['rapida', 'Config. rápida']],
    esDefecto: () => true,
  };
  vm.createContext(ctxMenus);
  vm.runInContext(menusJs + '\nthis.menus = menusDe;', ctxMenus);
  assert.equal(ctxMenus.menus().length, 5, 'R9 · el menú de la por defecto queda en 5 accesos (sin Rival)');
  assert.ok(!ctxMenus.menus().some(m => m[0] === 'rival'), 'R9 · no ofrece Rival');

  // Config. individual: sin sección Marcaje/Marca a.
  const indJs = bloque(vivo, 'function individualHTML(', 'function lanzadoresHTML(');
  const m = {
    orden: Array.from({ length: 11 }, (_, i) => i),
    slots: Array.from({ length: 11 }, (_, i) => ({ pos: i === 0 ? 'PT' : 'CC', act: 1, mark: 0, flechas: [], code: 0 })),
    cab: { botones: [0, 0, 0, 0] },
  };
  const ctxInd = {
    D: { mio: m, indSlot: 3, capa: 'estado', rival: null, prev: null, menu: 'individual' },
    esDefecto: () => true,
    esVertical: () => false,
    esc, escA,
    nombreDe: (mm, i) => 'Jugador ' + i,
    jugadorDe: () => ({ dorsal: 7, stats: null }),
    dorsalTexto: j => j && j.dorsal != null ? String(j.dorsal) : '',
    SIGLA_LINEA: { PT: 'gk', CC: 'mid' },
    PES5_PLANTILLA: { brujulaFlechasHTML: () => '<span class="fv-centro"></span>' },
    ICONO: { prev: '', next: '' },
    ACTITUD: ['Alto', 'Normal', 'Bajo'], MARCAJE: ['Marcaje', 'Zonas', 'Al hombre normal', 'Al hombre agresivo'],
    cicloHTML: () => '', rivalesHTML: () => '', rivalCardHTML: () => '',
    window: { MEJORAS_CAMBIO: null },
  };
  vm.createContext(ctxInd);
  vm.runInContext(indJs + '\nthis.individual = individualHTML;', ctxInd);
  const ind = ctxInd.individual();
  assert.ok(!ind.includes('data-fvcapa="marcaje"') && !ind.includes('MARCAJE') && !ind.includes('fv-marca-a'),
    'R9 · la por defecto no muestra Marcaje ni «Marca a»');

  // Alineación auto.: sigue viva en vivo y oculta en la por defecto (FV30D).
  assert.match(vivo, /h \+= \(\(D\.fuente === 'defecto' \|\| D\.fuente === 'programado'\) \? '' : autoPanelHTML\(\)\) \+ '<\/div>';/, 'R9/P1: auto panel hidden in base modes');
  assert.match(vivo, /if \(\(esDefecto\(\) \|\| D\.fuente === 'programado'\) && D\.auto\) D\.auto = null;/, 'R9/P1: paint closes auto panel in base modes');
  assert.match(vivo, /if \(\(esDefecto\(\) \|\| D\.fuente === 'programado'\) \|\| !puedeEditar\(\) \|\| !m \|\| !window\.ALINEACION_AUTO\) return;/,
    'R9 · FV30D: calcular queda bloqueado fuera de vivo');
  assert.match(vivo, /if \(\(esDefecto\(\) \|\| D\.fuente === 'programado'\) \|\| !a \|\| a\.fase !== 'vista' \|\| !m \|\| !puedeEditar\(\)\) return;/,
    'R9 · FV30D: aplicar queda bloqueado fuera de vivo');

  // Flechas de condición: sin partido no hay condiciones cargadas (FV24D).
  assert.match(vivo, /function aplicarCondicionesDefecto\(\)\{[\s\S]*?if \(!esDefecto\(\) \|\| !m \|\| D\.avisoVivo\) return false;/,
    'R9 · las condiciones de la por defecto dependen del estado del equipo (sin partido quedan vacías)');
  const modeloJs = bloque(vivo, 'function slotDefecto(', 'function cargarModeloDefecto(');
  const ctxModelo = {
    num: v => v === '' || v == null ? null : (Number.isFinite(Number(v)) ? Number(v) : null),
    reg: v => { const n = Number(String(v == null ? '' : v).replace(/^r/i, '')); return Number.isFinite(n) ? n : null; },
    latDeFila: v => v, filaLateral: v => v, flechasDeBytes: () => [],
    CODIGO_SIGLA: { 0: 'PT', 1: 'CT' }, util: () => null,
    jugadorPublicado: p => ({ id: p.id, name: p.name, dorsal: p.dorsal }),
  };
  vm.createContext(ctxModelo);
  vm.runInContext(modeloJs + '\nthis.modelo = modeloDefectoDe;', ctxModelo);
  const modelo = ctxModelo.modelo({
    tactica: { bloques: { principal: { slots: Array.from({ length: 11 }, (_, i) => ({ slot: i, prof: 10, lat: 50, posNombre: i === 0 ? 'PT' : 'CC', flechas: [0, 0, 0, 0, 0, 0, 0, 0], actitudDef: 1 })) } }, estrategia: { botones: [0, 0, 0, 0], modo: 0 }, lanzadores: {} },
    draft: Array.from({ length: 11 }, (_, i) => ({ id: 'r' + i, x: 10, y: 50, pos: i === 0 ? 'PT' : 'CC' })),
    banca: [], players: Array.from({ length: 32 }, (_, i) => ({ id: 'r' + i, slot: i, name: 'J' + i, dorsal: i })),
  });
  assert.equal(modelo.cond, null, 'R9 · el modelo por defecto arranca sin flechas de condición');
  assert.ok(modelo.sem == null, 'R9 · el modelo por defecto arranca sin semanas de lesión');
}

/* ---------- 5. Enviar manda el pedido por defecto como hoy ---------- */
{
  const enviarJs = bloque(vivo, 'async function enviarDefecto(', 'async function aplicar(');
  assert.match(enviarJs, /async function enviar\(\)\{\s*if \(D\.fuente === 'programado'\)\{ await enviarProgramado\(\); return; \}\s*if \(esDefecto\(\)\)\{ await enviarDefecto\(\); return; \}/,
    'R9 · Enviar despacha programado y en por defecto delega en enviarDefecto');
  assert.match(enviarJs, /const r = await api\.confirmar\(salida\);/, 'R9 · enviarDefecto confirma por la API de la por defecto');
  const confirmar = bloque(mejoras, 'async function confirmarDefecto(', 'function opcionesPosicion(');
  assert.match(confirmar, /return confirmFormation\(armarTacticaPedido\(FORMACION_PUBLICADA, FORM_TACTICA\)\);/,
    'R9 · confirmarDefecto sigue armando el pedido con confirmFormation(armarTacticaPedido(...))');
  assert.match(mejoras, /defecto: \{\s*datos: datosDefecto,\s*confirmar: confirmarDefecto,\s*guardar: guardarDefecto,/,
    'R9 · MEJORAS_EDITOR.defecto expone la fuente sin cambios');
  const salida = bloque(vivo, 'function salidaDefecto(', '/* FV24B: guarda el borrador de táctica');
  assert.match(salida, /ids: m\.ids\.slice\(\),\s*orden: m\.orden\.slice\(\),\s*bancaPares:[\s\S]{0,160}slots: m\.slots\.map/,
    'R9 · salidaDefecto conserva ids, orden, bancaPares y slots');
  assert.match(salida, /items: D\.order\.map/,
    'R9 · salidaDefecto conserva la cola de cambios');
}

/* ---------- 5b. R9: variante desde el esquema activo sin tocarlo antes ---------- */
{
  const varJs = bloque(vivo, 'function fvEsqVariante(', '/* ---------- Alineación auto.');
  const ctx = {
    D: {
      esqSel: null, varSel: null,
      variantes: { esquemas: [{ nombre: '4-4-2', variantes: [{ nombre: 'A1' }, { nombre: 'A2' }] }] },
      mio: null,
    },
    TOQUE_LARGO: { activo: false },
    puedeEditar: () => true,
    capturarPuntos: () => null,
    aplicarVariante: () => { ctx.aplicada = { esqSel: ctx.D.esqSel, varSel: ctx.D.varSel }; },
    pintar: () => {},
    PES5_PLANTILLA: {},
  };
  vm.createContext(ctx);
  vm.runInContext(varJs + '\nthis.fvEsqVariante = fvEsqVariante;', ctx);
  ctx.fvEsqVariante({ dataset: { i: '1', fvprev: 'variante|0|1' } });
  assert.deepEqual(ctx.aplicada, { esqSel: 0, varSel: 1 },
    'R9 · clicar una variante deduce el esquema activo aunque D.esqSel esté vacío y la aplica');
}

/* ---------- 6. Móvil, tema claro y limpieza de CSS muerto ---------- */
{
  // 375 px: una columna (cancha arriba, panel abajo), pie siempre visible.
  assert.match(css, /@media \(max-width: 767\.98px\)\{\s*\.fv-root \.fv-work\{grid-template-columns:minmax\(0,1fr\);grid-template-rows:auto auto;align-items:start;\}/,
    'R9 · a 375 px la cancha va arriba y el panel abajo');
  assert.match(css, /\.fv-root \.fv-body\{[^}]*overflow-y:auto;[\s\S]*?min-height:0;\}/,
    'R9 · en el teléfono el cuerpo es el que se desplaza');
  assert.doesNotMatch(css, /\.fv-root \.fv-foot\{display:none/, 'R9 · el pie no se oculta en móvil');
  assert.match(css, /\.fv-root \.fv-ficha-pop\{left:0;top:0;transform:none;width:100vw;height:100dvh;max-width:none;max-height:none;/,
    'R9 · la comparación ocupa pantalla completa en el teléfono');
  // Tema claro con tokens para las piezas del esqueleto.
  const claro = css.slice(css.indexOf(':root[data-theme="light"] .fv-root'), css.indexOf('.fv-root *'));
  for (const token of ['--fv-fondo', '--fv-cab', '--fv-panel', '--fv-caja', '--fv-borde', '--fv-texto', '--fv-apagado', '--fv-oro-fondo', '--fv-oro-borde', '--fv-oro-texto']){
    assert.ok(claro.indexOf(token + ':') >= 0, 'R9 · tema claro define ' + token);
  }
  assert.match(css, /\.fv-root \.fv-hd-chips \.fv-chip\.fv-chip-estado\{display:inline-flex;\}/,
    'R9 · el chip de estado (por defecto o en vivo) se ve en el teléfono');

  // Limpieza R9: clases que ya no aparecen en ningún JS/HTML y se quitaron.
  const muertas = ['fv-foot-sp', 'fv-soon-btn', 'fv-grid', 'fv-col', 'fv-queuewrap', 'fv-queuebar',
    'fv-badge', 'fv-grp', 'fv-momento', 'fv-possel-fijo', 'fv-fila-rival', 'ep-pitch-info-name',
    'fv-tabla-wrap', 'fv-kick', 'fv-auto-card', 'fv-auto-head', 'fv-auto-opciones', 'fv-auto-desc',
    'fv-auto-seccion', 'fv-auto-btn'];
  for (const clase of muertas){
    assert.ok(css.indexOf('.' + clase) < 0, 'R9 · CSS muerto quitado: .' + clase);
  }
}

console.log('OK R9 · formación por defecto con el mismo esqueleto, chip «Por defecto», sin Marcaje/Rival/auto/flechas de condición, envío por confirmarDefecto, móvil/tema claro y CSS muerto limpio');
