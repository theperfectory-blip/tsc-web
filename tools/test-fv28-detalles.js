/* FV28 — siete detalles de la revisión de Jimbo:
   1. sin vista previa en la actitud defensiva;
   2. la ficha pone las posiciones arriba del todo;
   3. siglas de posición del juego (PT, LIB, CT, CA, CCD, LA, CC, VOL, MP, EX,
      SD, DC) en la ficha, el plantel, la cancha y el editor;
   4. marcaje en la formación por defecto: no se puede (la publicación no lo trae);
   5. aviso bloqueante si el equipo entra en vivo con la formación por defecto abierta;
   6. acceso «Estrategia» desde la tarjeta del presidente (en vivo o por defecto);
   7. vista previa de variantes con el estilo de ficha de Config. rápida.

   Usa los archivos reales: bloques extraídos de formacion-vivo.js y profile.js,
   mejoras-cambio.js cargado entero, y stubs mínimos del DOM.

   node tools/test-fv28-detalles.js
*/
'use strict';
(async function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const leer = (n) => fs.readFileSync(path.join(JS, n), 'utf8');
const vivo = leer('formacion-vivo.js');
const mejorasPage = leer('mejoras-page.js');
const mejorasCambio = leer('mejoras-cambio.js');
const profile = leer('profile.js');
const adminJs = leer('pes5-admin.js');
const css = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'css', 'formacion-vivo.css'), 'utf8');
const reglas = fs.readFileSync(path.join(RAIZ, 'firebase', 'firestore.rules'), 'utf8');
const editor = leer('pes5-editor.js');

function bloque(texto, desde, hasta){
  const a = texto.indexOf(desde);
  const b = texto.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return texto.slice(a, b);
}

/* ---------- 1 · actitud sin vista previa ---------- */
{
  const codigo = [
    bloque(vivo, 'function cicloHTML(', 'function ajustesHTML('),
    bloque(vivo, 'function previewDe(', 'function limpiarPreview('),
    bloque(vivo, 'function previewSlot(', 'function puntosCanchaHTML('),
    bloque(vivo, 'function previewCapaHTML(', 'function refrescarCancha('),
  ].join('\n');
  const ctx = {
    ICONO: { prev: '<p/>', next: '<n/>', alerta: '<a/>' },
    esc: (v) => String(v), escA: (v) => String(v),
    ACTITUD: ['Alto', 'Normal', 'Bajo'], MARCAJE: ['Marcaje', 'Zonas', 'Al hombre normal', 'Al hombre agresivo'],
    SIGLA_MARCAJE: ['MR', 'ZN', 'HN', 'HA'],
    util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
    D: { mio: { slots: [{ x: 1, y: 2 }, { x: 3, y: 4 }] , orden: [0, 1] }, prev: null, cmp: null, indSlot: 1, rival: null },
    refrescarCancha: () => {},
    PES5_PLANTILLA: { flechaDefensaHTML: () => '<act/>' },
    flechaHTML: () => '<f/>',
    PRESETS: [],
    esVertical: () => false,
  };
  vm.createContext(ctx);
  vm.runInContext(codigo + '\nthis.cicloHTML = cicloHTML; this.previewDe = previewDe; this.previewCapaHTML = previewCapaHTML;', ctx);

  const actitud = ctx.cicloHTML('Actitud defensiva', ctx.ACTITUD, 1, 'ind', 'act');
  assert.equal(actitud.indexOf('data-fvprev'), -1, 'FV28 · la actitud defensiva no lleva vista previa');
  const marcaje = ctx.cicloHTML('Marcaje', ctx.MARCAJE, 1, 'ind', 'mark');
  assert.ok(marcaje.indexOf('data-fvprev="campo|mark|') >= 0, 'el marcaje conserva su vista previa');

  // Aunque alguien pase el cursor por un control de actitud, no hay vista previa.
  ctx.D.prev = null;
  ctx.previewDe({ dataset: { fvprev: 'campo|act|2' } });
  assert.equal(ctx.D.prev, null, 'FV28 · el cursor sobre la actitud no abre vista previa');
  ctx.previewDe({ dataset: { fvprev: 'campo|mark|2' } });
  assert.equal(ctx.D.prev.tipo, 'mark', 'el marcaje sigue mostrando su vista previa');

  // La capa de la actitud (tipo 'act') ya no dibuja nada.
  ctx.D.prev = { tipo: 'act', casilla: 0, valor: 2 };
  assert.equal(ctx.previewCapaHTML(ctx.D.mio, false), '', 'FV28 · la capa de actitud no dibuja');
}

/* ---------- 2 · ficha: posiciones arriba del todo ---------- */
{
  const ctx = { window: {}, console: console, Math, Number, String, Object, Array, JSON, Map, Set };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('sanitize.js') + '\n', ctx, { filename: 'sanitize.js' });
  // Como en mejoras.html: la tabla de siglas (SIGLA_JUEGO) carga antes que mejoras-cambio.js.
  vm.runInContext(leer('pes5-plantilla.js') + '\n', ctx, { filename: 'pes5-plantilla.js' });
  vm.runInContext(mejorasCambio, ctx, { filename: 'mejoras-cambio.js' });
  const MC = ctx.MEJORAS_CAMBIO;
  assert.ok(MC && typeof MC.htmlFicha === 'function', 'mejoras-cambio.js expone htmlFicha');

  const jugador = {
    name: 'Jugador de prueba', dorsal: 9, primaryPos: 'SB',
    positions: { SB: true, CF: true }, stats: { }, sec: { }, abilities: { dribbleKeeping: true },
  };
  const html = MC.htmlFicha(jugador, { rol: 'sale', ayuda: 'Toca otro jugador para cambiarlo con este.' });
  const at = (t) => html.indexOf(t);
  assert.ok(at('Posiciones') >= 0, 'la ficha tiene el bloque de posiciones');
  assert.ok(at('Posiciones') < at('mc-ayuda'), 'FV28 · las posiciones van antes de la ayuda');
  assert.ok(at('Posiciones') < at('Estadísticas'), 'FV28 · las posiciones van antes de las estadísticas');
  assert.ok(at('Habilidades') > 0, 'el jugador de prueba tiene habilidades');
  assert.ok(at('Posiciones') < at('Habilidades'), 'FV28 · las posiciones van antes de las habilidades');
  assert.ok(at('mc-fhead') < at('Posiciones'), 'FV28 · justo debajo del encabezado');
}

/* ---------- 3 · siglas de posición del juego ---------- */
const SIGLAS_JUEGO = { GK: 'PT', CWP: 'LIB', CB: 'CT', SB: 'CA', DMF: 'CCD', WB: 'LA', CMF: 'CC', SMF: 'VOL', AMF: 'MP', WG: 'EX', SS: 'SD', CF: 'DC' };
{
  // Ficha real (mejoras-cambio.js): cada posición se muestra con la sigla del juego.
  const ctx = { window: {}, console, Math, Number, String, Object, Array, JSON, Map, Set };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('sanitize.js') + '\n', ctx, { filename: 'sanitize.js' });
  // Como en mejoras.html: la tabla de siglas (SIGLA_JUEGO) carga antes que mejoras-cambio.js.
  vm.runInContext(leer('pes5-plantilla.js') + '\n', ctx, { filename: 'pes5-plantilla.js' });
  vm.runInContext(mejorasCambio, ctx, { filename: 'mejoras-cambio.js' });
  const MC = ctx.MEJORAS_CAMBIO;
  for (const [k, juego] of Object.entries(SIGLAS_JUEGO)){
    const j = { name: 'X', dorsal: 1, primaryPos: k, positions: { [k]: true }, stats: {}, sec: {}, abilities: {} };
    const h = MC.htmlFicha(j, { rol: 'sale' });
    assert.ok(new RegExp('<li class="mc-pos[^"]*"[^>]*>' + juego + '[<\\s]').test(h) || new RegExp('>' + juego + '<').test(h),
      'chip de ' + k + ' muestra ' + juego);
    assert.ok(new RegExp('mc-fpos mc-pos-[a-z]+">' + juego + '<').test(h), 'encabezado de ' + k + ' muestra ' + juego);
  }
  // Ninguna sigla en inglés aparece en la ficha de una posición (la clave interna no se muestra).
  const todo = { name: 'X', dorsal: 1, primaryPos: 'CF', positions: Object.fromEntries(Object.keys(SIGLAS_JUEGO).map((k) => [k, true])), stats: {}, sec: {}, abilities: {} };
  const ficha = MC.htmlFicha(todo, { rol: 'sale' });
  for (const ingles of ['GK', 'CWP', 'CB', 'SB', 'DMF', 'WB', 'CMF', 'SMF', 'AMF', 'WG', 'SS', 'CF']){
    assert.ok(new RegExp('>' + ingles + '<').test(ficha) === false, 'la ficha no muestra la sigla en inglés ' + ingles);
  }
}
{
  // La tabla del plantel de formacion-vivo.js (PPRINCIPAL_SIGLA) con las siglas del juego.
  const m = vivo.match(/const PPRINCIPAL_SIGLA = (\{[^}]*\});/);
  assert.ok(m, 'se encuentra PPRINCIPAL_SIGLA');
  const tabla = vm.runInNewContext('(' + m[1] + ')');
  for (const [k, juego] of Object.entries(SIGLAS_JUEGO)){
    assert.equal(tabla[k], juego, 'PPRINCIPAL_SIGLA ' + k + ' → ' + juego);
  }
  assert.equal(Object.values(tabla).indexOf('CAR'), -1, 'sin CAR');
  assert.equal(Object.values(tabla).indexOf('MCD'), -1, 'sin MCD');
  assert.equal(Object.values(tabla).indexOf('LAT'), -1, 'sin LAT');
}
{
  // SIGLA-JUEGO (merge dev): el editor de Mejoras y la ficha salen de la misma tabla, PES5_PLANTILLA.SIGLA_JUEGO.
  assert.ok(/const CODIGO_POS = PES5_PLANTILLA\.SIGLA_JUEGO;/.test(mejorasPage), 'CODIGO_POS usa la tabla única');
  assert.ok(/window\.PES5_PLANTILLA\.SIGLA_JUEGO/.test(mejorasCambio), 'la ficha usa la tabla única');
  const ctxP = { console, Math, Number, String, Object, Array, JSON, Map, Set };
  ctxP.window = ctxP; vm.createContext(ctxP);
  vm.runInContext(leer('pes5-plantilla.js') + '\n', ctxP, { filename: 'pes5-plantilla.js' });
  const tabla = ctxP.window.PES5_PLANTILLA.SIGLA_JUEGO;
  for (const [k, juego] of Object.entries(SIGLAS_JUEGO)){
    assert.equal(tabla[k], juego, 'SIGLA_JUEGO ' + k + ' → ' + juego);
  }
}

/* ---------- 4 · marcaje en la formación por defecto: no se puede ---------- */
{
  // Lo que se publica y se pide por el pedido de defecto (tacticaSlotValido) no
  // lleva marcaje: si alguien lo añade, esta prueba avisa para revisar el flujo.
  const slot = reglas.match(/function tacticaSlotValido\(s\) \{[\s\S]*?hasOnly\(\[([^\]]*)\]\)/);
  assert.ok(slot, 'se encuentra la allowlist de la táctica publicada');
  assert.doesNotMatch(slot[1], /mark|marcaje|rival/i, 'FV28 · la táctica publicada no tiene marcaje');
  // El lector de la formación completa tampoco lo lee.
  assert.doesNotMatch(editor, /tipoMarcaje/, 'FV28 · leerFormacionCompleta no lee el marcaje');
  // La vista de defecto no ofrece el control de marcaje.
  assert.match(vivo, /if \(!esDefecto\(\) && D\.indSlot !== 0\)\{[\s\S]{0,220}?cicloHTML\('MARCAJE'/,
    'FV28/R6 · el control de marcaje sigue solo en vivo y con el rótulo en mayúsculas');
  // El modelo de defecto deja el marcaje en 0 (no lo inventa).
  assert.match(vivo, /mark: 0,\s*rival: null,/, 'FV28 · el modelo de defecto pone marcaje 0');
}

/* ---------- 5 · aviso bloqueante con la formación por defecto ---------- */
{
  const codigo = [
    bloque(vivo, 'function comprobarAvisoVivo(', 'function aplicarCondicionesDefecto('),
    bloque(vivo, 'function aplicarCondicionesDefecto(', 'function claveEstado('),
  ].join('\n');
  const llamadas = [];
  const intervalos = new Map();
  let seq = 0;
  const ctx = {
    D: { abierto: true, fuente: 'defecto', order: [], mio: { cond: [null] }, avisoVivo: false },
    ICONO: { alerta: '<i/>' },
    esc: (v) => String(v),
    MS_SONDEO_BOTON: 5000,
    conectado: true, admin: false,
    esDefecto: () => ctx.D.fuente === 'defecto',
    esProgramado: () => false,
    esBaseDefecto: () => ctx.esDefecto(),
    esAdmin: () => ctx.admin,
    estadoBotonAhora: () => ({ conectado: ctx.conectado, equipos: [] }),
    pintar: () => llamadas.push('pintar'),
    cerrar: () => llamadas.push('cerrar'),
    abrir: (o) => llamadas.push(['abrir', o]),
    consultarBoton: () => llamadas.push('consultarBoton'),
    condicionesDeEquipos: () => null,
    condicionesDefectoDe: () => [1],
    fatigaDeEquipos: () => new Map(),
    setInterval: (fn) => { seq++; intervalos.set(seq, fn); return seq; },
    clearInterval: (id) => intervalos.delete(id),
  };
  vm.createContext(ctx);
  vm.runInContext(codigo + '\nthis.comprobarAvisoVivo = comprobarAvisoVivo; this.avisoVivoHTML = avisoVivoHTML;'
    + ' this.fvAvisoAbrirVivo = fvAvisoAbrirVivo; this.fvAvisoCerrar = fvAvisoCerrar;'
    + ' this.arrancarSondeoBoton = arrancarSondeoBoton; this.pararSondeoBoton = pararSondeoBoton;'
    + ' this.aplicarCondicionesDefecto = aplicarCondicionesDefecto;', ctx);

  // Presidente con la formación por defecto abierta y el equipo en vivo: aparece el aviso.
  ctx.comprobarAvisoVivo();
  assert.equal(ctx.D.avisoVivo, true, 'FV28 · el aviso aparece');
  assert.ok(llamadas.indexOf('pintar') >= 0, 'se repinta para mostrarlo');

  // Mientras está visible no se pisa el modelo defecto (condiciones).
  ctx.D.mio.cond = [7];
  assert.equal(ctx.aplicarCondicionesDefecto(), false, 'FV28 · con el aviso visible no se aplican condiciones');
  assert.deepEqual(Array.from(ctx.D.mio.cond), [7], 'el modelo defecto queda intacto');

  // Ya visible: no vuelve a pintar.
  llamadas.length = 0;
  ctx.comprobarAvisoVivo();
  assert.equal(llamadas.length, 0, 'ya visible: no repinta');

  // Sin partido en vivo o siendo admin: no hay aviso.
  ctx.D.avisoVivo = false; ctx.conectado = false;
  ctx.comprobarAvisoVivo();
  assert.equal(ctx.D.avisoVivo, false, 'sin partido no hay aviso');
  ctx.conectado = true; ctx.admin = true;
  ctx.comprobarAvisoVivo();
  assert.equal(ctx.D.avisoVivo, false, 'el admin no recibe este aviso');
  ctx.admin = false;

  // Texto y botones; con cambios sin enviar, el número.
  ctx.D.avisoVivo = true;
  ctx.D.order = [{ txt: 'a' }, { txt: 'b' }, { txt: 'c' }];
  const h = ctx.avisoVivoHTML();
  assert.match(h, /Los cambios de la formación por defecto no se aplican a este partido\./, 'el texto del aviso');
  assert.doesNotMatch(h, /<p[^>]*>Tu equipo está jugando en vivo\./, 'el párrafo no repite el título');
  assert.match(h, /Se perderán los 3 cambios sin enviar\./, 'con 3 cambios sin enviar se dice cuántos');
  assert.match(h, /data-onclick="fvAvisoAbrirVivo\(\)"[^>]*>Abrir en vivo</, 'botón «Abrir en vivo»');
  assert.match(h, /data-onclick="fvAvisoCerrar\(\)"[^>]*>Cerrar</, 'botón «Cerrar»');
  ctx.D.order = [];
  assert.doesNotMatch(ctx.avisoVivoHTML(), /Se perderán/, 'sin cambios no se menciona la pérdida');
  ctx.D.avisoVivo = false;
  assert.equal(ctx.avisoVivoHTML(), '', 'sin aviso no hay HTML');

  // «Abrir en vivo» cierra la formación por defecto y abre la formación en vivo.
  llamadas.length = 0;
  ctx.fvAvisoAbrirVivo();
  assert.deepEqual(llamadas.map((x) => (Array.isArray(x) ? x[0] : x)), ['cerrar', 'abrir'], 'cierra y luego abre');
  assert.equal(JSON.stringify(llamadas[1][1]), JSON.stringify({ fuente: 'vivo' }), 'abre la fuente vivo');
  llamadas.length = 0;
  ctx.fvAvisoCerrar();
  assert.deepEqual(llamadas, ['cerrar'], '«Cerrar» solo cierra');

  // Sondeo propio de la formación por defecto abierta desde el índice: uno solo.
  ctx.arrancarSondeoBoton(); ctx.arrancarSondeoBoton();
  assert.equal(intervalos.size, 1, 'un solo sondeo');
  assert.equal(Array.from(intervalos.values())[0] !== undefined, true);
  Array.from(intervalos.values())[0]();
  assert.ok(llamadas.indexOf('consultarBoton') >= 0, 'el sondeo consulta el estado del equipo');
  ctx.pararSondeoBoton();
  assert.equal(intervalos.size, 0, 'al cerrar se para el sondeo');

  // Cableado: consultarBoton revisa el aviso, y el aviso se limpia al reiniciar y al cerrar.
  assert.match(vivo, /\/\/ FV28: el equipo entró en vivo con la formación por defecto abierta\.\s*comprobarAvisoVivo\(\);/,
    'consultarBoton llama a comprobarAvisoVivo');
  assert.match(vivo, /function reiniciar\(\)\{\s*D\.fuente = 'vivo';\s*D\.avisoVivo = false;/, 'reiniciar limpia el aviso');
  assert.match(vivo, /D\.avisoVivo = false;\s*D\.fuente = 'vivo';/, 'cerrar limpia el aviso');
  assert.match(vivo, /window\.fvAvisoAbrirVivo = fvAvisoAbrirVivo;/, 'el botón tiene su handler');
}

/* ---------- 6 · acceso «Estrategia» (FV28B: navega a Mejoras con #estrategia=1) ---------- */
{
  // La entrada está dentro de la sección del equipo (sin equipo no aparece).
  const i = profile.indexOf('data-onclick="profileAbrirEstrategia()"');
  assert.ok(i > 0, 'FV28 · la tarjeta tiene el acceso «Estrategia»');
  const ultimoTeam = profile.lastIndexOf('if(team){', i);
  assert.ok(profile.slice(ultimoTeam, i).indexOf('mejoras.html') >= 0, 'el acceso está en la misma sección de equipo que el enlace a Mejoras');
  assert.ok(profile.indexOf("if(AUTH.role==='admin'){", i) > i, 'el acceso va antes de la sección de admin');
  assert.match(profile.slice(i, i + 700), /Estrategia<\/span>/, 'con su texto');
  assert.match(profile.slice(i, i + 900), /circle cx="12" cy="12" r="10"/, 'con ícono Lucide (target)');

  // El manejador cierra la tarjeta y navega a Mejoras con el pedido en el FRAGMENTO
  // (sobrevive al redirect de /mejoras.html a /mejoras); conserva emu=1 si lo hay.
  const codigoPerfil = bloque(profile, 'function profileAbrirEstrategia(', 'function profileToggleDisclosure(');
  const ctxPerfil = { FV_PROBADOR: true, cerrado: [], location: { search: '', href: '' } };
  ctxPerfil.window = ctxPerfil;
  ctxPerfil.closeModal = (id) => ctxPerfil.cerrado.push(id);
  vm.createContext(ctxPerfil);
  vm.runInContext(codigoPerfil + '\nthis.profileAbrirEstrategia = profileAbrirEstrategia;', ctxPerfil);
  ctxPerfil.profileAbrirEstrategia();
  assert.deepEqual(Array.from(ctxPerfil.cerrado), ['profile-modal'], 'cierra la tarjeta primero');
  assert.equal(ctxPerfil.location.href, 'mejoras.html#estrategia=1', 'sin emulador: pedido en el fragmento');
  ctxPerfil.location.search = '?emu=1';
  ctxPerfil.profileAbrirEstrategia();
  assert.equal(ctxPerfil.location.href, 'mejoras.html?emu=1#estrategia=1', 'con emulador: conserva emu=1');
  // La Tool ya no lleva cargador propio para esto (se retiró).
  assert.doesNotMatch(profile, /cargarEstrategiaBajoDemanda|ESTRATEGIA_JS/, 'sin cargador de formación en el perfil');
}
{
  // Mejoras lee el pedido del fragmento (o de la consulta) y no lo confunde con «ir».
  const codigoMej = bloque(mejorasPage, 'function pidioEstrategia(', 'function procesarEnlaceFormacionVivoPresidente(');
  const ctxMej = { location: { hash: '', search: '' }, URLSearchParams };
  ctxMej.window = ctxMej;
  vm.createContext(ctxMej);
  vm.runInContext(codigoMej + '\nthis.pidioEstrategia = pidioEstrategia;', ctxMej);
  ctxMej.location.hash = '#estrategia=1';
  assert.equal(ctxMej.pidioEstrategia(), true, 'el fragmento #estrategia=1 se acepta');
  ctxMej.location.hash = '';
  ctxMej.location.search = '?estrategia=1';
  assert.equal(ctxMej.pidioEstrategia(), true, 'la consulta ?estrategia=1 también');
  ctxMej.location.search = '?ir=formacion-vivo';
  assert.equal(ctxMej.pidioEstrategia(), false, 'ir=formacion-vivo no es estrategia');
  // Mejoras espera la sesión con usuario y la plantilla antes de abrir la formación.
  assert.match(mejorasPage, /const authInicialVivo = pidioEstrategia\(\)\s*\?\s*esperarSesionMejoras\(\)/, 'el enlace espera una sesión con usuario');
  assert.match(mejorasPage, /esperarPlantillaMejoras\(\)\.then\(\(\)=>abrirEstrategia\(\)\)/, 'abre la formación cuando la plantilla está cargada');
  // «Estrategia» de Mejoras espera la primera lectura de la publicación antes de decidir.
  assert.match(mejorasPage, /await window\.FORMACION_VIVO\.prepararEstado\(\);\s*await window\.FORMACION_VIVO\.consultar\(true\)/,
    'abrirEstrategia espera el primer snapshot antes de decidir la fuente');
}
{
  // prepararEstado (FV28C/LECT2 §3d): admin sin espera; presidente no arma
  // onSnapshot con Formación cerrada. Sin partido o desconectado resuelve de
  // inmediato; solo espera si es un partido en curso dentro del margen
  // (máx. MS_ESPERA_LATIDO = 7 s). Detalle completo en test-fv28c-frescura.js.
  const codigoPrep = bloque(vivo, 'function prepararEstado(', 'function pararRemoto(');
  const ctxPrep = {
    REMOTO: { latidoEn: 0, fase: null, existe: false, estado: null, horaServidor: null },
    llamadas: 0, admin: true, esAdmin: () => ctxPrep.admin,
    Date: { now: () => ctxPrep.t }, t: 0, MS_ESPERA_LATIDO: 7000, MS_LECTURA_VIEJA: 45000,
  };
  ctxPrep.publicacionFresca = () => !!ctxPrep.REMOTO.latidoEn;
  ctxPrep.partidoActivo = (st) => !!(st && st.partidoCargado !== false && (st.alineacionAbierta || st.partidoEmpezado));
  ctxPrep.window = ctxPrep;
  ctxPrep.arrancarRemoto = () => { ctxPrep.llamadas++; };
  ctxPrep.setTimeout = (fn) => { ctxPrep.t += 100; setImmediate(fn); };
  vm.createContext(ctxPrep);
  vm.runInContext(codigoPrep + '\nthis.prepararEstado = prepararEstado;', ctxPrep);
  await ctxPrep.prepararEstado();
  assert.equal(ctxPrep.llamadas, 0, 'el admin no arma la escucha de la publicación');
  ctxPrep.admin = false;
  // Sin publicación: de inmediato, sin abrir onSnapshot.
  await ctxPrep.prepararEstado();
  assert.equal(ctxPrep.t, 0, 'sin publicación resuelve de inmediato');
  // Partido en curso dentro del margen pero sin latido local fresco: espera hasta 7 s.
  ctxPrep.REMOTO.existe = true;
  ctxPrep.REMOTO.fase = 'en-vivo';
  ctxPrep.REMOTO.estado = { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true } };
  ctxPrep.REMOTO.horaServidor = String(ctxPrep.t - 30000);
  await ctxPrep.prepararEstado();
  assert.equal(ctxPrep.llamadas, 0, 'el presidente no arma onSnapshot con Formación cerrada');
  assert.ok(ctxPrep.t >= 7000 && ctxPrep.t < 7500, 'la espera máxima es de 7 s');
  // Desconectado o sin-partido: de inmediato.
  ctxPrep.t = 0; ctxPrep.REMOTO.fase = 'desconectado';
  await ctxPrep.prepararEstado();
  assert.equal(ctxPrep.t, 0, 'desconectado resuelve de inmediato');
  ctxPrep.t = 0; ctxPrep.REMOTO.fase = 'sin-partido';
  await ctxPrep.prepararEstado();
  assert.equal(ctxPrep.t, 0, 'sin-partido resuelve de inmediato');
  assert.match(vivo, /prepararEstado: function\(\)\{ return prepararEstado\(\); \}/, 'se expone en FORMACION_VIVO');
}

/* ---------- 7 · vista previa de variantes con estilo de ficha ---------- */
{
  const ctx = {
    D: { prev: null, mio: null }, esc: (v) => String(v),
    esDefecto: () => false, esProgramado: () => false, esBaseDefecto: () => false,
    util: () => ({ pctX: (x) => x, pctY: (x, y) => y }),
    PES5_PLANTILLA: {}, flechaHTML: () => '<f/>', SIGLA_MARCAJE: [], nombreDe: () => '', D_rival: null,
  };
  ctx.D.rival = null;
  vm.createContext(ctx);
  vm.runInContext(bloque(vivo, 'function previewSlot(', 'function puntosCanchaHTML(') + '\n' + bloque(vivo, 'function previewCapaHTML(', 'function refrescarCancha(') + '\nthis.previewCapaHTML = previewCapaHTML;', ctx);
  const m = { slots: [{ x: 1, y: 1 }, { x: 2, y: 2 }] };
  ctx.D.prev = { tipo: 'variante', puntos: [{ casilla: 1, x: 40, y: 30, dorsal: '14' }] };
  const h = ctx.previewCapaHTML(m, false);
  assert.match(h, /<span class="fv-prev-prof fv-prev-ficha" style="left:40%;top:30%"><span class="fv-prev-num">14<\/span><\/span>/,
    'FV28 · la variante se dibuja como ficha con su dorsal dentro');
  assert.doesNotMatch(h, /fv-prev-ghost|fv-ov/, 'sin fantasma ni capa naranja');
  // El número es más grande que el de los puntos normales (dorsal de la cancha).
  const normal = css.match(/\.fv-root \.ep-pitch-dot \.fv-dot-dorsal\{[^}]*font-size:clamp\((\d+)px,([\d.]+)vw,(\d+)px\)/);
  const ficha = css.match(/\.fv-root \.fv-prev-prof\.fv-prev-ficha \.fv-prev-num\{[^}]*font-size:clamp\((\d+)px,([\d.]+)vw,(\d+)px\)/);
  assert.ok(normal && ficha, 'se leen los tamaños de los dos dorsales');
  assert.ok(Number(ficha[3]) > Number(normal[3]), 'FV28 · el número de la ficha es más grande que el de los puntos');
  assert.doesNotMatch(css, /--fv-prev\b|fv-prev-ghost/, 'FV28 · sin la variable ni la clase naranja');
}

console.log('FV28 · actitud sin vista previa · posiciones arriba de la ficha · siglas del juego en ficha, plantel, cancha y editor · marcaje solo en vivo (documentado) · aviso con la formación por defecto · acceso Estrategia · ficha de variante');
})().catch((e) => { console.error(e); process.exit(1); });
