/* FV28C — «en vivo» para un presidente solo con publicación fresca.
   Criterio de FV25B: hubo un latido del servidor en los últimos 15 s. El primer
   snapshot no basta. prepararEstado() espera hasta 7 s por un latido; si no llega,
   la decisión es «sin partido» y se abre la formación por defecto. Con el aviso
   bloqueante, si la publicación deja de ser fresca, el aviso se quita.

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
    llegaLatido: false,
    arrancados: 0,
    REMOTO: { latidoEn: 0 },
    MS_LECTURA_VIEJA: 15000,
    MS_ESPERA_LATIDO: 7000,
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
  ctx.arrancarRemoto = () => {
    ctx.arrancados++;
    setImmediate(() => { if (ctx.llegaLatido) ctx.REMOTO.latidoEn = ctx.now; });
  };
  vm.createContext(ctx);
  vm.runInContext(CODIGO + '\nthis.publicacionFresca = publicacionFresca;'
    + '\nthis.estadoBotonAhora = estadoBotonAhora;'
    + '\nthis.comprobarAvisoVivo = comprobarAvisoVivo;'
    + '\nthis.prepararEstado = prepararEstado;', ctx);
  return ctx;
}

/* Latido del servidor hecho `haceMs` antes (null = nunca llegó). */
function latido(c, haceMs){ c.REMOTO.latidoEn = haceMs == null ? 0 : c.now - haceMs; }

(async function(){
  // 1 · publicacionFresca: criterio de FV25B (15 s desde el último latido).
  {
    const c = ctxNuevo();
    latido(c, null);
    assert.equal(c.publicacionFresca(), false, 'sin latido no es fresca');
    latido(c, 15000);
    assert.equal(c.publicacionFresca(), true, 'a los 15 s todavía es fresca');
    latido(c, 15001);
    assert.equal(c.publicacionFresca(), false, 'pasados los 15 s deja de ser fresca');
  }

  // 2 · presidente, formación en vivo: stale → sin partido; fresca → en vivo.
  {
    const c = ctxNuevo();
    latido(c, null);
    let e = c.estadoBotonAhora();
    assert.equal(e.conectado, false, 'sin latido el presidente no ve «en vivo»');
    assert.equal(JSON.stringify(e.equipos), '[]', 'sin latido no hay equipos en vivo');
    latido(c, 20000);
    assert.equal(c.estadoBotonAhora().conectado, false, 'publicación de hace 20 s: no vivo');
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
    latido(c, 20000);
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

    latido(c, 20000);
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

  // 6 · prepararEstado: espera un latido fresco hasta 7 s; si no llega, sigue (sin partido).
  {
    const c = ctxNuevo();
    c.llegaLatido = true;
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.arrancados, 1, 'el presidente arma la escucha');
    assert.ok(c.publicacionFresca(), 'al terminar hay latido fresco');
    assert.ok(c.now - t0 < 1000, 'con latido rápido no espera de más');
  }
  {
    const c = ctxNuevo();
    c.llegaLatido = false;
    const t0 = c.now;
    await c.prepararEstado();
    assert.equal(c.publicacionFresca(), false, 'sin latido no es fresca');
    const esperado = c.now - t0;
    assert.ok(esperado >= 7000 && esperado < 7500, 'espera como mucho ~7 s, espero ' + esperado);
    assert.equal(c.estadoBotonAhora().conectado, false, 'tras la espera, sin partido');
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

  console.log('FV28C · frescura OK (7 bloques)');
})().catch(function(e){
  console.error(e);
  process.exitCode = 1;
});
})();
