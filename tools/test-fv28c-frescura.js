/* FV28C/LECT2 — «en vivo» para un presidente solo con publicación fresca.
   Criterio: hubo un latido del servidor en los últimos 45 s (SIN_LATIDO_MS).
   prepararEstado() espera hasta 7 s por un latido fresco, pero LECT2 §3d:
   resuelve de inmediato con sin-partido, desconectado, vencida o sin
   publicación; solo espera si la publicación es de un partido en curso y
   está dentro del margen. No arma onSnapshot con Formación cerrada.
   Con el aviso bloqueante, si la publicación deja de ser fresca, el aviso
   se quita.

   Usa bloques reales de formacion-vivo.js y stubs mínimos (reloj simulado).

   node tools/test-fv28c-frescura.js
*/
'use strict';
(function(){
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');

function bloque(texto, desde, hasta){
  const a = texto.indexOf(desde);
  const b = texto.indexOf(hasta, a + 1);
  assert.ok(a >= 0 && b > a, 'se encuentra el bloque ' + desde);
  return texto.slice(a, b);
}

const CODIGO = [
  bloque(vivo, 'function partidoActivo(st){', '/* Con partido cargado se dibuja'),
  bloque(vivo, 'function publicacionFresca(', '/* FV25B: el presidente no sabe'),
  bloque(vivo, 'function estadoBotonDe(', '/* El admin edita los dos lados.'),
  bloque(vivo, 'function estadoBotonAhora(', '/* FV24D: con la fuente'),
  bloque(vivo, 'function comprobarAvisoVivo(', '/* FV28: la formación por defecto abierta'),
  bloque(vivo, 'function prepararEstado(', 'function pararRemoto('),
].join('\n');

/* Contexto con reloj simulado. `now` avanza solo con las esperas de prepararEstado. */
function ctxNuevo(){
  const ctx = {
    now: 1000000,
    admin: false,
    pintados: 0,
    arrancados: 0,
    MS_LECTURA_VIEJA: 45000,
    MS_ESPERA_LATIDO: 7000,
    REMOTO: { latidoEn: 0, fase: null, existe: false, estado: null, horaServidor: null },
    D: {
      abierto: true, fuente: 'vivo', mio: {}, conexion: 'ok', avisoVivo: false, order: [1],
      equipos: { local: { ids: [1, 2], cond: null } },
      st: { partidoCargado: true }, registrosPropios: [],
    },
    BOTON: { conexion: 'ok', st: { partidoCargado: true }, equipos: { local: { ids: [1], cond: null } } },
  };
  ctx.Date = { now: () => ctx.now };
  ctx.esAdmin = () => ctx.admin;
  ctx.esPresidente = () => !ctx.admin;
  ctx.esDefecto = () => ctx.D.fuente === 'defecto';
  ctx.esProgramado = () => false;
  ctx.esBaseDefecto = () => ctx.esDefecto();
  ctx.esMiEquipoEn = () => true;
  ctx.pintar = () => { ctx.pintados++; };
  ctx.setTimeout = (fn) => { ctx.now += 100; setImmediate(fn); };
  vm.createContext(ctx);
  vm.runInContext(CODIGO
    + '\nthis.publicacionFresca = publicacionFresca;'
    + '\nthis.estadoBotonAhora = estadoBotonAhora;'
    + '\nthis.comprobarAvisoVivo = comprobarAvisoVivo;'
    + '\nthis.prepararEstado = prepararEstado;', ctx);
  return ctx;
}

/* Latido del servidor hecho `haceMs` antes (null = nunca llegó). */
function latido(c, haceMs){ c.REMOTO.latidoEn = haceMs == null ? 0 : c.now - haceMs; }
function publicacionActiva(c, extra){
  c.REMOTO.existe = true;
  c.REMOTO.fase = 'en-vivo';
  c.REMOTO.estado = { ok: true, juego: true, estado: { partidoCargado: true, alineacionAbierta: true, partidoEmpezado: false } };
  Object.assign(c.REMOTO, extra || {});
}

(async function(){
  // 1 · publicacionFresca: criterio de FV25B/LECT2 (45 s desde el último latido).
  {
    const c = ctxNuevo();
    assert.equal(c.MS_LECTURA_VIEJA, 45000, 'lectura vieja a los 45 s');
    assert.match(vivo, /const MS_LECTURA_VIEJA = 45000;/);
    latido(c, null);
    assert.equal(c.publicacionFresca(), false, 'sin latido no es fresca');
    latido(c, 45000);
    assert.equal(c.publicacionFresca(), true, 'a los 45 s todavía es fresca');
    latido(c, 45001);
    assert.equal(c.publicacionFresca(), false, 'pasados los 45 s deja de ser fresca');
  }

  // 2 · presidente, formación en vivo: stale → sin partido; fresca → en vivo.
  {
    const c = ctxNuevo();
    latido(c, null);
    let e = c.estadoBotonAhora();
    assert.equal(e.conectado, false, 'sin latido el presidente no ve «en vivo»');
    assert.equal(JSON.stringify(e.equipos), '[]', 'sin latido no hay equipos en vivo');
    latido(c, 46000);
    assert.equal(c.estadoBotonAhora().conectado, false, 'publicación de hace 46 s: no vivo');
    assert.equal(c.D.conexion, 'ok', 'la fuente no se toca (solo se oculta el estado)');
    latido(c, 5000);
    e = c.estadoBotonAhora();
    assert.equal(e.conectado, true, 'publicación fresca: en vivo');
    assert.equal(e.equipos.length, 1, 'con el equipo en vivo');
  }

  // 3 · administrador: no depende de la frescura de la publicación.
  {
    const c = ctxNuevo();
    c.admin = true;
    latido(c, null);
    assert.equal(c.estadoBotonAhora().conectado, true, 'el admin ve en vivo sin latido');
  }

  // 4 · formación por defecto, presidente: la misma regla de frescura.
  {
    const c = ctxNuevo();
    c.D.fuente = 'defecto';
    latido(c, null);
    assert.equal(c.estadoBotonAhora().conectado, false, 'defecto sin latido: sin partido');
    latido(c, 46000);
    assert.equal(c.estadoBotonAhora().conectado, false, 'defecto con publicación vieja: sin partido');
    latido(c, 4000);
    assert.equal(c.estadoBotonAhora().conectado, true, 'defecto con publicación fresca: en vivo');
  }

  // 5 · aviso bloqueante: stale → no aparece; fresca → aparece; se quita al volverse vieja.
  {
    const c = ctxNuevo();
    c.D.fuente = 'defecto';
    latido(c, null);
    c.comprobarAvisoVivo();
    assert.equal(c.D.avisoVivo, false, 'publicación stale: no hay aviso bloqueante');
    assert.equal(c.pintados, 0, 'y no se repinta');

    latido(c, 3000);
    c.comprobarAvisoVivo();
    assert.equal(c.D.avisoVivo, true, 'publicación fresca: aparece el aviso');
    assert.equal(c.pintados, 1);
    c.comprobarAvisoVivo();
    assert.equal(c.pintados, 1, 'sin cambio no repinta');

    latido(c, 46000);
    c.comprobarAvisoVivo();
    assert.equal(c.D.avisoVivo, false, 'la publicación se vuelve vieja: el aviso se quita');
    assert.equal(c.pintados, 2);
  }
  {
    // Con la fuente vivo abierta el aviso no se toca.
    const c = ctxNuevo();
    latido(c, 3000);
    c.comprobarAvisoVivo();
    assert.equal(c.D.avisoVivo, false, 'con el panel en vivo abierto no hay aviso');
    // El admin no recibe el aviso.
    const a = ctxNuevo();
    a.D.fuente = 'defecto';
    a.admin = true;
    a.comprobarAvisoVivo();
    assert.equal(a.D.avisoVivo, false, 'el admin no recibe el aviso');
  }

  // 6 · prepararEstado (LECT2 §3d).
  {
    // Partido en curso dentro del margen pero sin latido local fresco: espera hasta 7 s.
    const c = ctxNuevo();
    publicacionActiva(c, { latidoEn: 0, horaServidor: String(c.now - 30000) });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.arrancados, 0, 'prepararEstado no arma onSnapshot con Formación cerrada');
    const espera = c.now - t0;
    assert.ok(espera >= 7000 && espera < 7500, 'espera como mucho ~7 s, espero ' + espera);
    assert.equal(c.estadoBotonAhora().conectado, false, 'tras la espera, sin latido fresco');
  }
  {
    // Partido en curso y ya fresco: resuelve al toque.
    const c = ctxNuevo();
    publicacionActiva(c, { latidoEn: c.now - 2000 });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'con latido fresco no espera');
  }
  {
    // sin-partido: resuelve de inmediato.
    const c = ctxNuevo();
    publicacionActiva(c, { fase: 'sin-partido', latidoEn: c.now - 3000 });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'sin-partido resuelve de inmediato');
  }
  {
    // desconectado: resuelve de inmediato aunque la fecha sea reciente.
    const c = ctxNuevo();
    publicacionActiva(c, { fase: 'desconectado', latidoEn: c.now - 1000 });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'desconectado resuelve de inmediato');
  }
  {
    // Publicación de partido en curso con más de SIN_LATIDO_MS: resuelve de inmediato.
    const c = ctxNuevo();
    publicacionActiva(c, { latidoEn: c.now - 46000, horaServidor: String(c.now - 46000) });
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'vencida (>45 s) resuelve de inmediato');
  }
  {
    // Sin publicación: se abre la formación por defecto de inmediato.
    const c = ctxNuevo();
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.now, t0, 'sin publicación no espera');
  }
  {
    const c = ctxNuevo();
    c.admin = true;
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.arrancados, 0, 'el admin no arma la escucha');
    assert.equal(c.now, t0, 'el admin no espera');
  }

  // 7 · el estado del D no se modifica por consultar la frescura.
  {
    const c = ctxNuevo();
    latido(c, null);
    c.estadoBotonAhora();
    assert.equal(c.D.conexion, 'ok', 'estadoBotonAhora no cambia D.conexion');
    assert.equal(c.D.equipos.local.ids.length, 2, 'ni los equipos de D');
  }

  console.log('FV28C/LECT2 · frescura OK (7 bloques)');
})().catch(function(e){
  console.error(e);
  process.exitCode = 1;
});
})();
