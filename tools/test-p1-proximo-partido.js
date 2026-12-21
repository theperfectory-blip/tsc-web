/* P1 Â· siguiente partido de calendario y UI de programaciÃ³n (sin escrituras). */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync('tsc-src/js/formacion-vivo.js', 'utf8');
const start = source.indexOf('function proximoPartidoEquipo(');
const end = source.indexOf('\nfunction ', start + 10);
assert.ok(start >= 0 && end > start, 'helper puro proximoPartidoEquipo existe');
const ahora = Date.now();
const fechaLima = (dias) => new Date(ahora + dias * 86400000 - 5 * 3600 * 1000).toISOString().slice(0, 10);
const hoy = fechaLima(0);
const fn = vm.runInNewContext(source.slice(start, end) + '\nproximoPartidoEquipo', {});
const match = (o) => Object.assign({ goalsA: null, goalsB: null, scheduledDate: fechaLima(5), scheduledTime: '18:00' }, o);

assert.equal(fn(1, [match({ id: 4, teamA: 1, teamB: 2 })], hoy).rivalId, 2, 'local devuelve visitante');
assert.equal(fn('1', [match({ id: 4, teamA: 2, teamB: 1 })], hoy).rivalId, 2, 'visitante devuelve local');
assert.equal(fn(1, [match({ teamA: 1, teamB: 9, goalsA: 2, goalsB: 0 })], hoy), null, 'partido con resultado se omite');
assert.equal(fn(1, [], hoy), null, 'sin partidos devuelve null');
const pendiente = fn(1, [match({ teamA: 1, teamB: null })], hoy);
assert.equal(pendiente.rivalId, null, 'slot sin equipo devuelve rival null');
assert.equal(pendiente.motivo, 'por_definir', 'slot sin equipo explica el motivo');
assert.equal(fn(1, [match({ teamA: 1, teamB: 2, scheduledDate: fechaLima(-1) })], hoy), null, 'partido anterior sin resultado no es el prÃ³ximo');

const publishedStart = source.indexOf('function datosPublicadosPlantilla(');
const publishedEnd = source.indexOf('\nfunction ', publishedStart + 10);
const published = vm.runInNewContext(source.slice(publishedStart, publishedEnd) + '\ndatosPublicadosPlantilla', {
  num: (v) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v),
});
const legacy = published({
  teamName: 'Guarani AF',
  formacion: { slots: [{ slot: 0, jugador: 1000, prof: 2, lat: null, pos: 0, posNombre: 'PT' }] },
  jugadores: [{ id: 'r1000', slot: 0, name: 'Arquero' }],
}, { name: 'Guarani AF' });
assert.ok(legacy && legacy.tactica.bloques.principal.slots.length === 1, 'published legacy template reconstructs its formation slots');
assert.equal(legacy.draft[0].id, 'r1000', 'legacy template keeps its starting player');
assert.equal(legacy.draft[0].y, 24, 'legacy goalkeeper stays centered in the formation grid');
assert.equal(legacy.equipo.name, 'Guarani AF', 'legacy template keeps opponent name');
assert.equal(published({ formacion: { slots: [] }, jugadores: [] }, null), null, 'template without published slots is absent');

// Construye Por defecto con la misma API que usa mejoras-page.js: plantilla
// publicada completa, borrador en filas 1..47 y los 32 nombres del plantel.
const latitudes = [null, 12, 20, 29, 38, 47, 56, 65, 74, 84, 96];
const profs = [2, 7, 13, 18, 23, 27, 31, 36, 40, 43, 46];
const positions = ['PT', 'CT', 'CT', 'DD', 'DI', 'CCD', 'CC', 'CDR', 'CIZ', 'DC', 'DC'];
const players = Array.from({ length: 32 }, (_, slot) => ({
  id: 'r' + (1000 + slot), slot, name: 'Nombre real ' + slot, dorsal: slot + 1,
  primaryPos: slot < 11 ? 'GK' : 'CM',
}));
const defaultData = {
  tactica: { bloques: { principal: { slots: Array.from({ length: 11 }, (_, slot) => ({
    slot, pos: slot, posNombre: positions[slot], prof: profs[slot], lat: latitudes[slot],
    flechas: [], actitudDef: 1,
  })), nivel: 0, sistemaDef: 0, linea: 0, presion: 0, fueraJuego: 0, contra: 0, liberoSlot: 255 } },
  estrategia: { modo: 0, botones: [0, 0, 0, 0] }, lanzadores: {} },
  draft: Array.from({ length: 11 }, (_, slot) => ({
    id: players[slot].id, x: profs[slot],
    y: slot === 0 ? 24 : Math.round(1 + (latitudes[slot] - 6) * 46 / 93),
    pos: positions[slot],
  })),
  banca: players.slice(11).map(p => p.id), players,
  equipo: { name: 'MALVINAS JUNIORS CA' },
};
const modelStart = source.indexOf('function slotDefecto(');
const modelEnd = source.indexOf('\nfunction datosPublicadosPlantilla(', modelStart);
const construirModelo = vm.runInNewContext(source.slice(modelStart, modelEnd)
  + '\nmodeloDefectoDe', {
    num: (v) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v),
    reg: (v) => { if (v == null) return null; const n = Number(String(v).replace(/^r/, '')); return Number.isInteger(n) ? n : null; },
    flechasDeBytes: () => [], CODIGO_SIGLA: {}, jugadorPublicado: (p) => p.name,
    util: () => ({ modoBandas: () => null }),
    filaLateral: (lat) => Math.max(1, Math.min(47, Math.round(1 + (Number(lat) - 6) * 46 / 93))),
    latDeFila: (fila) => Math.max(6, Math.min(99, Math.round(6 + (fila - 1) * 93 / 46))),
  });
const defaultModel = construirModelo(defaultData);
const modeScope = {
  D: { fuente: 'defecto', conexion: null, siguientePartido: { match: { id: 88 } }, nombresPropios: new Map(), nombresRival: new Map(), registrosPropios: new Set() },
  apiDefecto: () => ({ datos: () => defaultData }),
  modeloDefectoDe: construirModelo,
  reg: (v) => Number(String(v).replace(/^r/, '')),
  jugadorPublicado: (p) => p.name,
};
const installStart = source.indexOf('function instalarModeloProgramado(');
const prepStart = source.indexOf('\nasync function prepararProximoPartido(', installStart);
const modeFns = vm.runInNewContext(source.slice(installStart, prepStart)
  + '\n({ cargarModeloDefecto, instalarModeloProgramado })', modeScope);
modeScope.cargarModeloDefecto = modeFns.cargarModeloDefecto;
modeScope.instalarModeloProgramado = modeFns.instalarModeloProgramado;
assert.equal(modeScope.cargarModeloDefecto(), true, 'default path loads the published formation');
const modelFromDefaultPath = modeScope.D.mio;
assert.ok(modeScope.instalarModeloProgramado(null, { id: 88 }), 'scheduled mode installs around the default model');
assert.equal(modeScope.D.mio, modelFromDefaultPath, 'scheduled mode reuses the exact default model object');
assert.deepEqual(Array.from(modeScope.D.mio.slots, s => [s.prof, s.lat]), Array.from(defaultModel.slots, s => [s.prof, s.lat]), 'all 11 slots keep the saved prof/lat');
assert.equal(modeScope.D.mio.orden.length, 32, 'scheduled mode keeps the full 32-player roster and bench order');

// Render the real pitch and roster HTML functions in both modes. The only
// intentional difference is the neutral unknown-condition marker in scheduled.
const extract = (a, b) => source.slice(source.indexOf(a), source.indexOf(b, source.indexOf(a)));
const renderScope = {
  D: modeScope.D, window: {},
  util: () => ({ pctX: (x) => x, pctY: (_x, y) => y }),
  esProgramado: () => renderScope.D.fuente === 'programado',
  esDefecto: () => renderScope.D.fuente === 'defecto',
  enPartido: () => false, puedeEditar: () => true,
  casillasTapadasPorPrevia: () => [], cambiosDe: () => null,
  esc: (v) => String(v == null ? '' : v).replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  escA: (v) => String(v == null ? '' : v).replaceAll('&', '&amp;').replaceAll('"', '&quot;'),
  SIGLA_LINEA: {}, PPRINCIPAL_SIGLA: {}, PPRINCIPAL_LINEA: {},
  dorsalTexto: (p) => p && p.dorsal ? String(p.dorsal) : '',
  dorsalHTML: (p) => '<span class="fv-dorsal">' + (p && p.dorsal || '—') + '</span>',
  condMini: () => '', condIcono: () => '', deltaHTML: () => '', fatigaListaHTML: () => '',
  nombreDe: (m, idx) => {
    const id = m.ids[idx];
    const p = modeScope.D.nombresPropios.get(id);
    return p ? p.name : 'Jugador ' + (idx + 1);
  },
  jugadorDe: (m, idx) => {
    const id = m.ids[idx];
    return modeScope.D.nombresPropios.get(id) || null;
  },
};
Object.assign(renderScope.D, { capa: 'estado', sel: null, banca: null, salidos: [], ver: null, nombres: false, order: [], menu: null, indSlot: null, prev: null });
const htmlFns = extract('function condDesconocidaHTML(', '\n/* FV24D: flechas de estado.')
  + extract('function tieneCondiciones(', '\n/* Resistencia:')
  + extract('function previewSlot(', 'function puntosCanchaHTML(')
  + extract('function puntosCanchaHTML(', '\nfunction canchaHTML(')
  + extract('function filaHTML(', '\n/* FV18: el dorsal')
  + extract('function listaHTML(', '\n/* FV29/FV35D:');
vm.runInNewContext(htmlFns + '\nthis.renderHTML = { puntosCanchaHTML, listaHTML };', renderScope);
const rendered = () => ({
  pitch: renderScope.renderHTML.puntosCanchaHTML(renderScope.D.mio, { vertical: false }),
  roster: renderScope.renderHTML.listaHTML(renderScope.D.mio, false),
});
const signatures = (html) => Array.from(html.matchAll(/<button[^>]*data-slot="(\d+)"[^>]*style="([^"]+)"/g), m => [m[1], m[2]]);
const rows = (html) => Array.from(html.matchAll(/<button[^>]*data-idx="(\d+)"[^>]*>[\s\S]*?ep-form-subname">([^<]+)</g), m => [m[1], m[2]]);
const porDefectoHTML = rendered();
assert.equal(modeScope.instalarModeloProgramado(null, { id: 88 }), true, 'scheduled mode keeps the default model before rendering');
const proximoHTML = rendered();
assert.deepEqual(signatures(proximoHTML.pitch), signatures(porDefectoHTML.pitch), 'rendered pitch HTML has the same 11 slots and coordinates in both modes');
assert.deepEqual(rows(proximoHTML.roster), rows(porDefectoHTML.roster), 'rendered roster HTML has the same 32 ordered names in both modes');
assert.equal((proximoHTML.pitch.match(/fv-cond-desconocida/g) || []).length, 11, 'scheduled pitch shows one grey unknown-condition icon per starter');
assert.equal((proximoHTML.roster.match(/fv-cond-desconocida/g) || []).length, 32, 'scheduled roster shows one grey unknown-condition icon per player');
assert.ok(!proximoHTML.roster.includes('Jugador 12'), 'scheduled roster does not fall back to generic player labels');

const bloque = (a, b) => source.slice(source.indexOf(a), source.indexOf(b, source.indexOf(a)));
const panel = source;
const chip = bloque('function estadoChipHTML(){', 'function accionesHTML(){');
const pedido = bloque('function pedidoHTML(){', '/* R6');
const esquema = bloque('function esquemaSubHTML(){', 'function selectorFocoDe');
assert.match(panel, /D\.siguientePartido && !esVivoActivo\(\)/, 'selector se ofrece solo con prÃ³ximo partido y sin vivo');
assert.match(panel, /Pr\u00f3ximo partido vs /, 'selector muestra rival');
assert.match(panel, /Por defecto/, 'selector conserva modo por defecto');
assert.match(panel, /Pr\u00f3ximo partido vs /, 'selector muestra rival');
assert.match(chip, /fv-chip-programado/, 'chip propio PROGRAMADO');
assert.match(panel, /Sin datos de esta competici\u00f3n todav\u00eda/, 'aviso de competici\u00f3n sin datos en el subt\u00edtulo programado');
assert.match(esquema, /D\.fuente === 'defecto' \|\| D\.fuente === 'programado'/, 'auto alignment omitted in base modes');
assert.match(pedido, /D\.fuente === 'programado'[\s\S]{0,140}D\.order\.length && !D\.aplicando && !bloq && !enVivoAhora\(\)/, 'Programar queda habilitado en modo programado');
assert.doesNotMatch(pedido, /Disponible en la pr\u00f3xima versi\u00f3n/, 'Programar ya no anuncia disponibilidad futura');
assert.match(source, /D\.fuente === 'programado' && !D\.rival[\s\S]*no tiene plantilla publicada: no se puede programar marcaje/, 'Rival y Marcaje avisan si falta plantilla publicada');
assert.match(source, /no tiene plantilla publicada: no se puede programar marcaje/, 'aviso de plantilla ausente en Rival');
assert.match(source, /function cambiarModoFormacion\([\s\S]*Se descartan /, 'cambiar de modo confirma y descarta pendientes');
assert.match(source, /if \(D\.fuente === 'programado'\)\{ await enviarProgramado\(\); return; \}[\s\S]*if \(esDefecto\(\)\)\{ await enviarDefecto\(\);/, 'programmed mode saves a programmed request');
assert.match(source, /window\.fvModo = fvModo;/, 'handler nuevo queda exportado para data-on*');
assert.match(source, /if \(D\.abierto && !esBaseDefecto\(\)\)\{\s*vigilarFrescura\(\);\s*consultar\(false\);/, 'scheduled mode does not let live snapshots replace the calendar rival');
assert.match(source, /if \(esBaseDefecto\(\)\) return consultarBoton\(!!forzar\);/, 'scheduled mode does not start a live match read');
assert.match(source, /else if \(pendientes\)\{ D\.confirmModo = \{ modo: modo, cantidad: pendientes \}; pintar\(\); \}/, 'pages without the shared confirm overlay still ask before switching');
assert.match(source, /function confirmModoHTML\(\)[\s\S]*Se descartan /, 'fallback dialog names the pending changes');
assert.match(source, /window\.fvModoCancelar = cancelarConfirmModo;[\s\S]*window\.fvModoConfirmar = aceptarConfirmModo;/, 'fallback dialog uses named data-on* handlers');

console.log('OK P1 Â· prÃ³ximo partido local/visitante, resultado, vacÃ­o, slot por definir y UI programada sin escrituras');
