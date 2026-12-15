/* R8 · Rediseño FV: pie con contador de pendientes, pedidos del admin, aviso y
   estados vacíos (pantallas 1, 14 y 16).

   Comprueba con bloques reales de formacion-vivo.js (vm, sin navegador):
   1. Pie fijo: contador «N cambios pendientes» con ícono, Deshacer / Enviar,
      detalle «Cambios pendientes» oculto hasta tocar el contador, cierre con
      otro clic o Escape, sin pendientes apagado y Enviar deshabilitado.
   2. Pedidos del admin: tarjeta por pedido con equipo, hora, lista de cambios
      con siglas de color, Rechazar / Ver cambios / Enviar al juego con los
      mismos handlers y aviso de pedido vencido.
   3. Estados vacíos: tarjeta centrada con ícono Lucide, título y texto actual
      (sin partido, puente apagado, solo lectura, sin plantilla publicada).
   4. Aviso rojo a todo el ancho con Recargar.
   5. Tokens --fv-*, tema claro, admin = presidente (mismo pie).

   node tools/test-r8-pie-pedidos-vacios.js */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js');
const CSS = path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css');
const vivo = fs.readFileSync(JS, 'utf8');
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

/* ---------- 1. Pie fijo con contador y detalle desplegable ---------- */
{
  const pedidoJs = bloque(vivo, 'function pedidoHTML(', '/* R6');
  const fuentes = bloque(vivo, 'function fvPedidoAbrir(', 'function fvPedidoFondo(');
  const ctx = {
    D: {
      order: [], sent: [], msg: null, pedidoAbierto: false, aplicando: false,
      sel: null, banca: null, cmp: null, modoIntercambio: null, mio: null,
      avisoCambio: false,
    },
    esc, escA,
    ICONO: {
      check: '<svg class="icn"></svg>', cerrar: '<svg class="icn"></svg>',
      lista: '<svg class="icn"><path d="m3 7 2 2 4-4"/></svg>',
    },
    esDefecto: () => false,
    puedeEscribir: () => true,
    bloqueadoPorPedido: () => false,
    vivoDesactualizada: () => false,
    pedidoEstadoHTML: () => '',
    cambiosPitchHTML: () => '',
    pintar: () => {},
    documento: null,
  };
  let _pedidoFocus = null;
  ctx._pedidoFocus = _pedidoFocus;
  ctx.document = { activeElement: null };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext('let _pedidoFocus = null;\n' + pedidoJs + fuentes
    + '\nthis.pedidoHTML = pedidoHTML; this.fvPedidoAbrir = fvPedidoAbrir; this.fvPedidoCerrar = fvPedidoCerrar;', ctx);

  const D = ctx.D;
  D.order = [
    { txt: 'Posición: Redondo CCD → CC', ops: [{ op: 'mover' }], clave: 'mover:5' },
    { txt: 'Actitud defensiva: Redondo Normal', ops: [{ op: 'campo' }], clave: 'ind:5:act' },
    { txt: 'Cambio: entra Lukas por Fernández', ops: [{ op: 'cambio' }] },
  ];
  D.sent = [{ txt: 'Config. rápida: Balance', ops: [{ op: 'campo' }], clave: 'rapida' }];
  const html = ctx.pedidoHTML();

  assert.equal(html.indexOf('<section class="fv-card fv-pedido">'), -1, 'R8 · sin tarjeta de pedido (no vive bajo la cancha)');
  assert.equal(html.indexOf('fv-queuebar'), -1, 'R8 · sin la vieja barra de cola');
  assert.match(html, /class="fv-pedido-contador"/, 'R8 · el pie tiene el contador de pendientes');
  assert.match(html, /class="fv-pedido-contador-ico" aria-hidden="true"><svg class="icn"/, 'R8 · el contador lleva ícono Lucide');
  assert.match(html, /fv-pedido-n">4<\/b> cambios pendientes/, 'R8 · el contador muestra «N cambios pendientes»');
  assert.match(html, /Último: Cambio: entra Lukas por Fernández/, 'R8 · muestra el último cambio');
  assert.match(html, /data-onclick="fvPedidoAbrir\(this\)"/, 'R8 · clic en el contador abre/cierra el detalle');
  assert.match(html, /data-onclick="fvRestablecer\(\)"[^>]*>Deshacer</, 'R8 · botón Deshacer (mismo handler)');
  assert.match(html, /data-onclick="fvEnviar\(\)"[^>]*><svg class="icn"><\/svg>Enviar</, 'R8 · botón Enviar (mismo handler)');
  assert.match(html, /data-onclick="fvCancelar\(\)"[^>]*>Cancelar</, 'R8 · botón Cancelar conservado');
  assert.match(html, /class="fv-pedido-pop"[^>]*hidden/, 'R8 · el detalle arranca cerrado');
  assert.match(html, /class="fv-pedido-fondo"[^>]*hidden/, 'R8 · el fondo del detalle arranca oculto');
  assert.match(html, /<section class="fv-pedido-pop"[\s\S]*Cambios pendientes/, 'R8 · el detalle se llama «Cambios pendientes»');
  assert.match(html, /En espera de que se abra la alineación/, 'R8 · conserva los cambios enviados en espera');
  assert.match(html, /data-onclick="fvDeshacer\(this\)" data-k="0"/, 'R8 · cada cambio pendiente tiene su Deshacer individual');
  assert.match(html, /data-onclick="fvCancelarEnviado\(this\)" data-k="0"/, 'R8 · lo enviado en espera se puede quitar individualmente');
  assert.match(html, /data-onclick="fvPedidoCerrar\(\)"/, 'R8 · el detalle tiene cierre propio');
  assert.match(html, /data-onclick="fvPedidoFondo\(event\)"/, 'R8 · clic fuera cierra el detalle');

  // Abierto: el popover deja de estar oculto.
  D.pedidoAbierto = true;
  const abierto = ctx.pedidoHTML();
  assert.doesNotMatch(abierto, /class="fv-pedido-pop"[^>]*hidden/, 'R8 · abierto el detalle ya no está oculto');
  assert.match(abierto, /aria-expanded="true"/, 'R8 · el contador anuncia el detalle abierto');

  // Toggle: primer clic abre, segundo clic cierra; Escape lo cierra.
  D.pedidoAbierto = false;
  let foco = 0;
  ctx.D.host = {
    querySelector(sel){
      if (sel.indexOf('.fv-pedido-pop') >= 0) return { focus(){ foco++; } };
      if (sel.indexOf('.fv-pedido-contador') >= 0) return { focus(){ foco++; } };
      return null;
    },
  };
  ctx.fvPedidoAbrir(null);
  assert.equal(D.pedidoAbierto, true, 'R8 · primer clic en el contador abre el detalle');
  ctx.fvPedidoAbrir(null);
  assert.equal(D.pedidoAbierto, false, 'R8 · otro clic en el contador lo cierra');
  D.pedidoAbierto = true;
  ctx.fvPedidoCerrar();
  assert.equal(D.pedidoAbierto, false, 'R8 · fvPedidoCerrar lo cierra');
  assert.match(vivo, /if \(D\.pedidoAbierto\)\{ fvPedidoCerrar\(\); e\.preventDefault\(\); return; \}/,
    'R8 · Escape cierra el detalle antes que el resto de atajos');

  // Sin pendientes: contador apagado y Enviar/Deshacer deshabilitados.
  D.order = []; D.sent = []; D.pedidoAbierto = false;
  const vacio = ctx.pedidoHTML();
  assert.match(vacio, /class="fv-pedido-contador"[^>]*disabled/, 'R8 · sin pendientes el contador queda apagado');
  assert.match(vacio, /class="ep-btn fv-pedido-deshacer"[^>]*disabled/, 'R8 · sin pendientes Deshacer queda deshabilitado');
  assert.match(vacio, /class="ep-btn primary fv-pedido-enviar"[^>]*disabled/, 'R8 · sin pendientes Enviar queda deshabilitado');
  assert.match(vacio, /No hay cambios en el pedido\./, 'R8 · el detalle vacío lo indica');

  // 1 cambio: singular.
  D.order = [{ txt: 'Cambio único', ops: [{ op: 'mover' }] }];
  assert.match(ctx.pedidoHTML(), /1<\/b> cambio pendiente/, 'R8 · con un solo cambio usa el singular');

  // Con aviso de cambio, Enviar sigue deshabilitado.
  D.avisoCambio = true;
  assert.match(ctx.pedidoHTML(), /class="ep-btn primary fv-pedido-enviar"[^>]*disabled/,
    'R8 · con aviso de cambio Enviar sigue deshabilitado');
  D.avisoCambio = false;

  // Mismo pie en admin y presidente: pedidoHTML no distingue roles.
  const pieAdmin = ctx.pedidoHTML();
  ctx.esAdmin = () => true;
  const piePres = ctx.pedidoHTML();
  assert.equal(pieAdmin, piePres, 'R8 · el pie es igual para admin y presidente');

  // panelHTML coloca el pedido en el pie y deja la cancha sola en su columna.
  assert.match(vivo, /'<div class="fv-pitchcol">' \+ canchaCardHTML\(editable\) \+ '<\/div>'/,
    'R8 · la cancha ya no lleva la tarjeta de pedido debajo');
  assert.match(vivo, /pie = editable \? '<div class="fv-foot">' \+ pedidoHTML\(\) \+ '<\/div>'/,
    'R8 · el pie fijo usa pedidoHTML en admin y presidente');
}

/* ---------- 2. Pedidos del admin ---------- */
{
  const adminJs = bloque(vivo, '/* R8: resumen de un pedido', '/* Envío del presidente');
  const ctx = {
    D: { pedidosAdmin: [], pedidoVer: null, pedidoAplicando: null, pedidoMsg: null, equiposTsc: [] },
    esc, escA,
    esDefecto: () => false,
    esAdmin: () => true,
    ICONO: { alerta: '<svg class="icn"></svg>' },
    SIGLA_LINEA: { PT: 'gk', CT: 'def', DI: 'def', DD: 'def', LIB: 'def', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid', EI: 'att', ED: 'att', SD: 'att', DC: 'att' },
    nombreEquipoDe: id => id === '5' ? 'Club Cinco' : 'Equipo #' + id,
    horaDe: () => '21:05',
    restanteTexto: p => p._vencido ? '' : '02:31',
    pedidosApi: () => ({ haVencido: p => !!p._vencido }),
  };
  vm.createContext(ctx);
  vm.runInContext(adminJs + '\nthis.pedidosAdminHTML = pedidosAdminHTML; this.resumenCambioHTML = resumenCambioHTML;', ctx);

  const D = ctx.D;
  D.pedidosAdmin = [
    { _id: 'pa1', teamId: '5', creadoEn: Date.now(), resumen: [
      'Posición: Redondo CCD → CC',
      'Entra Lukas Ferreyra por Fernández',
      'Actitud: <img src=x onerror=alert(1)>',
    ], ops: [{}, {}, {}] },
    { _id: 'pa2', teamId: '6', creadoEn: Date.now(), _vencido: true, resumen: ['Esquema: 4-4-2 A2'], ops: [{}] },
  ];
  const html = ctx.pedidosAdminHTML();
  assert.match(html, /class="fv-card fv-pedidos-admin"/, 'R8 · panel de pedidos pendientes del admin');
  assert.match(html, /class="fv-pedido-admin"/, 'R8 · una tarjeta por pedido');
  assert.match(html, /Club Cinco/, 'R8 · equipo en la tarjeta');
  assert.match(html, /21:05 · 3 cambios/, 'R8 · hora y cantidad de cambios');
  assert.match(html, /fv-pedidos-cambios/, 'R8 · la lista de cambios está visible en la tarjeta');
  assert.match(html, /Posición: Redondo <span class="fv-sigla-linea ep-line-mid fv-cambio-sigla">CCD<\/span>[\s\S]*?<span class="fv-sigla-linea ep-line-mid fv-cambio-sigla">CC<\/span>/,
    'R8 · las siglas de posición se pintan con el color de su línea');
  assert.match(html, /Entra Lukas Ferreyra por Fernández/, 'R8 · el texto del cambio se lee completo');
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/, 'R8 · el resumen va escapado');
  assert.doesNotMatch(html, /<img src=x/, 'R8 · no se inyecta HTML del resumen');
  assert.match(html, /data-onclick="fvAprobarPedido\(this\)" data-p="pa1"/, 'R8 · Enviar al juego conserva su handler');
  assert.match(html, /data-onclick="fvRechazarPedido\(this\)" data-p="pa1"/, 'R8 · Rechazar conserva su handler');
  assert.match(html, /data-onclick="fvVerPedido\(this\)" data-p="pa1" aria-expanded="false">Ver cambios</, 'R8 · Ver cambios conserva su handler');
  assert.match(html, /Rechazar<\/button>[\s\S]*?Ver cambios<\/button>[\s\S]*?Enviar al juego<\/button>/,
    'R8 · botones Rechazar / Ver cambios / Enviar al juego');
  assert.match(html, /class="fv-pedido-admin vencido"/, 'R8 · pedido que ya no aplica queda marcado');
  assert.match(html, /Vencido: ya no se puede enviar/, 'R8 · pedido que ya no aplica muestra su aviso');
  const btnVencido = html.slice(html.indexOf('data-p="pa2"'));
  assert.match(btnVencido, /data-onclick="fvAprobarPedido\(this\)" data-p="pa2" disabled/, 'R8 · el pedido vencido no se puede enviar');
  assert.match(html, /data-onclick="fvVerPedido\(this\)" data-p="pa2"/, 'R8 · el vencido conserva Ver cambios');

  // Abierto: clase abierto y aria-expanded=true; mensaje de error del admin.
  D.pedidoVer = 'pa1';
  D.pedidoMsg = { t: 'No se pudo enviar: La alineación cambió en el juego; vuelve a armar el pedido', w: true };
  const abierto = ctx.pedidosAdminHTML();
  assert.match(abierto, /class="fv-pedido-admin abierto"/, 'R8 · Ver cambios abre la tarjeta');
  assert.match(abierto, /data-p="pa1" aria-expanded="true">Ver cambios</, 'R8 · aria-expanded refleja el estado');
  assert.match(abierto, /La alineación cambió en el juego/, 'R8 · el aviso de plantilla cambiada sigue visible');

  // Sin pendientes pero con mensaje del admin (rechazo o error), el aviso sigue a la vista.
  ctx.D.pedidosAdmin = [];
  ctx.D.pedidoMsg = { t: 'No se pudo enviar: La alineación cambió en el juego; vuelve a armar el pedido', w: true };
  const soloAviso = ctx.pedidosAdminHTML();
  assert.match(soloAviso, /class="fv-card fv-pedidos-admin"/, 'R8 · el aviso del admin se muestra aunque ya no queden pendientes');
  assert.match(soloAviso, /La alineación cambió en el juego/, 'R8 · conserva el motivo del pedido que ya no aplica');

  // Presidente no ve pedidos ajenos.
  ctx.esAdmin = () => false;
  assert.equal(ctx.pedidosAdminHTML(), '', 'R8 · el presidente no ve la lista de pedidos del admin');
}

/* ---------- 3. Estados vacíos ---------- */
{
  const vacioJs = bloque(vivo, 'function estadoVacioDatos(', 'function resultadoPruebaHTML(');
  const avisoEqJs = bloque(vivo, 'function avisoEquipoHTML(', '/* FV39: sin tarjeta de aviso');
  const ctx = {
    D: { conexion: 'ok', error: null, fallos: 0, panelConexion: false },
    esc, escA,
    ICONO: {
      sinConexion: '<svg viewBox="0 0 24 24"></svg>', cerrado: '<svg viewBox="0 0 24 24"></svg>',
      sinPartido: '<svg viewBox="0 0 24 24"></svg>', cargando: '<svg viewBox="0 0 24 24"></svg>',
      alerta: '<svg viewBox="0 0 24 24"></svg>', shield: '<svg class="icn" viewBox="0 0 24 24"></svg>',
    },
    FALLOS_PARA_REINTENTAR: 3,
    esDefecto: () => false,
    usaLecturaPublicada: () => false,
    puedeConfigurarConexion: () => true,
    esPresidente: () => true,
    esLogueado: () => true,
  };
  vm.createContext(ctx);
  vm.runInContext(vacioJs + avisoEqJs + '\nthis.estadoVacioHTML = estadoVacioHTML; this.avisoEquipoHTML = avisoEquipoHTML;', ctx);

  // Sin partido / juego cerrado / puente apagado / conectando.
  const casos = [
    ['sin-partido', 'PES5 está abierto, pero no hay un partido cargado', 'Elige los equipos y entra a la pantalla de alineación.'],
    ['juego-cerrado', 'PES5 está cerrado', 'Abre PES5 y entra a la pantalla de alineación para ver la alineación del juego.'],
    ['sin-conexion', 'No hay conexión con el juego', 'En el PC del juego tiene que estar corriendo el puente.'],
    ['iniciando', 'Conectando con el juego', 'Buscando el puente local en este PC.'],
  ];
  for (const [conexion, titulo, txt] of casos){
    ctx.D.conexion = conexion;
    const html = ctx.estadoVacioHTML();
    assert.match(html, /class="fv-card fv-vacio-estado fv-tono-/, 'R8 · ' + conexion + ': tarjeta de estado vacío');
    assert.match(html, /class="fv-vacio-ic[^"]*"><svg/, 'R8 · ' + conexion + ': ícono Lucide');
    assert.ok(html.indexOf('<h3>' + titulo + '</h3>') >= 0, 'R8 · ' + conexion + ': conserva el título actual');
    assert.ok(html.indexOf(txt) >= 0, 'R8 · ' + conexion + ': conserva la línea de qué hacer');
  }
  ctx.D.conexion = 'sin-conexion';
  ctx.D.fallos = 4;
  const sinConexion = ctx.estadoVacioHTML();
  assert.match(sinConexion, /Reconectando/, 'R8 · puente apagado muestra Reconectando');
  assert.match(sinConexion, /data-onclick="fvReintentar\(\)">Reintentar ahora<\/button>/, 'R8 · admin conserva Reintentar ahora');

  // Sin plantilla publicada (presidente sin publicación de Luis).
  ctx.usaLecturaPublicada = () => true;
  ctx.puedeConfigurarConexion = () => false;
  ctx.D.conexion = 'sin-conexion';
  ctx.D.error = null;
  const sinPub = ctx.estadoVacioHTML();
  assert.match(sinPub, /class="fv-card fv-vacio-estado fv-tono-off"/, 'R8 · sin plantilla: tarjeta de estado vacío');
  assert.match(sinPub, /<h3>Sin alineación de Luis<\/h3>/, 'R8 · sin plantilla: conserva el título actual');
  assert.match(sinPub, /Luis todavía no publicó la alineación\. Aparece en cuanto la publique\./,
    'R8 · sin plantilla: conserva el texto actual');
  assert.doesNotMatch(sinPub, /Reintentar ahora/, 'R8 · el presidente no ve el botón técnico de admin');

  // Partido que no es de tu equipo: misma tarjeta centrada con escudo.
  ctx.esPresidente = () => true;
  ctx.esLogueado = () => true;
  const solo = ctx.avisoEquipoHTML();
  assert.match(solo, /class="fv-card fv-vacio-estado fv-aviso-equipo fv-tono-info"/,
    'R8 · solo lectura usa la tarjeta centrada');
  assert.match(solo, /class="fv-vacio-ic fv-aviso-ic"[^>]*><svg/, 'R8 · solo lectura lleva ícono Lucide');
  assert.match(solo, /<h3>Este partido no es de tu equipo<\/h3>/, 'R8 · solo lectura conserva el título actual');
  assert.match(solo, /Puedes mirar la alineación que está cargada en el juego/, 'R8 · solo lectura conserva el texto actual');

  // CSS: tarjetas centradas y tokens --fv-*.
  assert.match(css, /\.fv-root \.fv-body-vacio\{justify-content:center;align-items:center/, 'R8 · estado vacío centrado en el cuerpo');
  assert.match(css, /\.fv-root \.fv-vacio-estado\{[^}]*max-width:480px[^}]*background:var\(--fv-panel\)[^}]*border:1px solid var\(--fv-borde\)/,
    'R8 · la tarjeta vacía usa tokens --fv-*');
  assert.match(css, /\.fv-root \.fv-vacio-ic\{[^}]*width:46px;height:46px;border-radius:12px/, 'R8 · ícono de estado vacío en cuadrado redondeado');
  assert.match(css, /\.fv-root \.fv-vacio-estado h3\{[^}]*font-family:'Barlow',sans-serif[^}]*color:var\(--fv-texto\)/,
    'R8 · título de estado vacío con tokens');
  assert.match(css, /\.fv-root \.fv-aviso-equipo\{flex-direction:column;align-items:center;text-align:center/,
    'R8 · aviso de solo lectura centrado');
  assert.match(css, /\.fv-root \.fv-tono-off \.fv-vacio-ic\{[^}]*var\(--fv-rojo-fondo\)/, 'R8 · tono rojo con tokens');
  assert.match(css, /\.fv-root \.fv-tono-warn \.fv-vacio-ic\{[^}]*var\(--fv-oro-fondo\)/, 'R8 · tono ámbar con tokens');
}

/* ---------- 4. Aviso de cambio (pantalla 1) ---------- */
{
  const avisoJs = bloque(vivo, 'function avisoCambioHTML(', '/* FV38: «Recargar»');
  const ctx = {
    D: { avisoCambio: true, esperandoPublicacion: false },
    esc, escA,
    ICONO: { alerta: '<svg viewBox="0 0 24 24"></svg>', recargar: '<svg class="icn" viewBox="0 0 24 24"><path d="M3 3v5h5"/></svg>' },
  };
  vm.createContext(ctx);
  vm.runInContext(avisoJs + '\nthis.avisoCambioHTML = avisoCambioHTML;', ctx);
  const html = ctx.avisoCambioHTML();
  assert.match(html, /class="fv-aviso-cambio" role="alert"/, 'R8 · banda roja con role alert');
  assert.match(html, /Luis cambió la formación en el juego/, 'R8 · texto actual del aviso');
  assert.match(html, /data-onclick="fvRecargarCambio\(\)"[^>]*>[\s\S]*?Recargar<\/button>/, 'R8 · botón Recargar con su handler');
  ctx.D.esperandoPublicacion = true;
  assert.match(ctx.avisoCambioHTML(), /Esperando la alineación nueva de Luis…/, 'R8 · conserva el estado de espera de publicación');
  assert.match(css, /\.fv-root \.fv-aviso-cambio\{[^}]*width:100%[^}]*background:var\(--fv-rojo-fondo\)[^}]*border-bottom:1px solid var\(--fv-rojo-borde\)/,
    'R8 · el aviso ocupa todo el ancho con tokens --fv-*');
  assert.match(vivo, /\+ \(esDefecto\(\) \? '' : avisoCambioHTML\(\)\)\s*\+ cuerpo/,
    'R8 · el aviso va entre la cabecera y el cuerpo');
}

/* ---------- 5. CSS del pie/pedidos con tokens y tema claro ---------- */
{
  const bloqueCss = (clase) => {
    const i = css.indexOf(clase + '{');
    assert.ok(i >= 0, 'existe ' + clase);
    return css.slice(i, css.indexOf('}', i) + 1);
  };
  assert.match(css, /\.fv-root \.fv-foot\{position:relative[^}]*border-top:1px solid var\(--fv-borde\)[^}]*background:var\(--fv-cab\)/,
    'R8 · pie fijo con tokens de superficie');
  assert.match(bloqueCss('.fv-root .fv-pedido-contador'), /border:1px solid var\(--fv-borde\)[^}]*background:var\(--fv-caja\)/,
    'R8 · contador con tokens --fv-*');
  assert.match(bloqueCss('.fv-root .fv-pedido-pop'), /border:1px solid var\(--fv-oro-borde\)[^}]*background:var\(--fv-cab\)/,
    'R8 · detalle desplegable con tokens --fv-*');
  assert.match(bloqueCss('.fv-root .fv-pedido-admin'), /border:1px solid var\(--fv-borde\)[^}]*background:var\(--fv-caja\)/,
    'R8 · tarjeta de pedido admin con tokens --fv-*');
  assert.match(bloqueCss('.fv-root .fv-pedidos-admin'), /border-color:var\(--fv-oro-borde\)[^}]*background:var\(--fv-panel\)/,
    'R8 · panel de pedidos admin con tokens --fv-*');
  assert.doesNotMatch(css, /\.fv-root \.fv-foot\{display:none/,
    'R8 · el pie fijo no se oculta en ningún tamaño');
  assert.match(css, /@media \(max-width: ?899\.98px\)\{[\s\S]*?\.fv-root \.fv-pedido-contador\{flex:1 1 100%;order:-1;\}/,
    'R8 · en el teléfono el contador ocupa la fila superior del pie');
  assert.match(css, /\.fv-root\.fv-inline\{position:fixed;inset:0;z-index:1200/,
    'R8 · admin en el teléfono usa la misma pantalla fija con pie visible que el presidente');
  assert.match(css, /\.fv-root\.fv-inline \.fv-body\{overflow-y:auto;overflow-x:hidden;min-height:0;\}/,
    'R8 · el cuerpo del admin en línea se desplaza por dentro');
  assert.match(css, /\.fv-root \.fv-pedido-fondo\{[^}]*pointer-events:none/,
    'R8 · el fondo del detalle no tapa el contador ni los botones del pie');
  // Tema claro ya define los tokens que consumen los bloques nuevos.
  const claro = css.slice(css.indexOf(':root[data-theme="light"] .fv-root'), css.indexOf('.fv-root *'));
  for (const token of ['--fv-fondo', '--fv-cab', '--fv-panel', '--fv-caja', '--fv-borde', '--fv-texto', '--fv-apagado', '--fv-oro', '--fv-oro-fondo', '--fv-oro-borde', '--fv-rojo-fondo', '--fv-rojo-borde']){
    assert.ok(claro.indexOf(token + ':') >= 0, 'R8 · tema claro define ' + token);
  }
}

console.log('OK R8 · pie con contador y detalle desplegable · pedidos del admin con siglas de color · estados vacíos centrados · aviso rojo · tokens y tema claro');
