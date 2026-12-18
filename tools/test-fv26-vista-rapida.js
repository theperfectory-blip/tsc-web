/* FV26 — Config. rápida: la vista previa dibuja la configuración COMPLETA de la
   opción (todas las casillas con regla, aunque ya coincidan con el estado
   actual, como el juego) y lo APLICADO sigue siendo solo la diferencia.

   Usa la regla medida real (js/pes5/pes5-rapida.json) y el bloque real de
   formacion-vivo.js, en un contexto vm con stubs mínimos.

   node tools/test-fv26-vista-rapida.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PES5_PLANTILLA = require('../tsc-src/js/pes5-plantilla.js');

const RAIZ = path.join(__dirname, '..');
const vivo = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'formacion-vivo.js'), 'utf8');
const regla = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pes5', 'pes5-rapida.json'), 'utf8'));

/* ---------- el bloque real de Config. rápida ---------- */
const inicioRegla = vivo.indexOf('let REGLA_RAPIDA =');
const finRegla = vivo.indexOf('\nconst TEXTO_MOMENTO', inicioRegla);
assert.ok(inicioRegla >= 0 && finRegla > inicioRegla, 'FV26 · se encuentra el bloque de Config. rápida');

const ctx = {
  fetch: async () => ({ ok: true, json: async () => regla }),
  FLECHAS: Array.from(PES5_PLANTILLA.FLECHAS_ATAQUE),
  PES5_PLANTILLA: PES5_PLANTILLA,
  SIGLA_LINEA: {
    PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def',
    DLI: 'mid', DLD: 'mid', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid',
    EI: 'att', ED: 'att', SD: 'att', DC: 'att',
  },
};
vm.createContext(ctx);
vm.runInContext(vivo.slice(inicioRegla, finRegla)
  + '\nthis.cargar=cargarConfiguracionRapida; this.regla=reglaRapidaDe;'
  + ' this.completa=reglaRapidaCompleta; this.aplicado=presetParaFormacion; this.plan=planPresetRapida;'
  + ' this.opciones=function(){return PRESETS;};', ctx);

(async function(){
  await ctx.cargar();
  const opciones = ctx.opciones();
  const todoAtaque = opciones.find((o) => o.id === 'todo-ataque');
  assert.ok(todoAtaque, 'existe la opción «Todo ataque»');

  // Una alineación que coincide con la variante 4-5-1 A-1 (firma y laterales exactos).
  const variante = regla.variantes['4-5-1 A-1'];
  assert.ok(variante, 'la variante de la prueba existe en la regla medida');
  const siglaDe = (codigo) => regla.codigoSigla[String(codigo)];
  function alineacion(prof, act, flechas){
    return {
      aj: {},
      slots: variante.firma.map((codigo, i) => ({
        codigo: codigo, pos: siglaDe(codigo), lat: i === 0 ? null : variante.laterales[i],
        prof: prof[i], act: act[i], flechas: flechas[i].slice(), x: 50, y: 50,
      })),
    };
  }
  // Sin nada igual todavía: valores que nunca son los de la regla.
  const vacio = alineacion(
    Array.from({ length: 11 }, () => 1), Array.from({ length: 11 }, () => 99),
    Array.from({ length: 11 }, () => []),
  );

  // ---------- 1. La vista previa dibuja las 11 casillas, aunque no haya diferencias ----------
  const dibujo = ctx.completa(vacio, todoAtaque);
  assert.ok(dibujo, 'la variante de la prueba tiene regla completa');
  assert.equal(Object.keys(dibujo.profundidad).length, 11, 'dibuja la profundidad de los 11');
  assert.equal(Object.keys(dibujo.actitud).length, 11, 'dibuja la actitud defensiva de los 11');
  assert.equal(Object.keys(dibujo.flechas).length, 11, 'dibuja las flechas de los 11');

  // ---------- 2. Lo que ya coincide con el estado actual también se dibuja ----------
  // Las casillas 0..2 ya tienen la profundidad, la actitud y las flechas de la
  // regla; las demás, no. Lo dibujado tiene que incluir las 11, también 0..2.
  const mezcla = alineacion(
    Array.from({ length: 11 }, (_, i) => (i < 3 ? dibujo.profundidad[i] : 1)),
    Array.from({ length: 11 }, (_, i) => (i < 3 ? dibujo.actitud[i] : 99)),
    Array.from({ length: 11 }, (_, i) => (i < 3 ? dibujo.flechas[i] : [])),
  );
  const dibujoMezcla = ctx.completa(mezcla, todoAtaque);
  for (let c = 0; c < 3; c++){
    assert.equal(dibujoMezcla.profundidad[c], mezcla.slots[c].prof, 'casilla ' + c + ': la profundidad que ya coincide se dibuja');
    assert.equal(dibujoMezcla.actitud[c], mezcla.slots[c].act, 'casilla ' + c + ': la actitud que ya coincide se dibuja');
    assert.deepEqual(dibujoMezcla.flechas[c], mezcla.slots[c].flechas, 'casilla ' + c + ': las flechas que ya coinciden se dibujan');
  }
  assert.equal(Object.keys(dibujoMezcla.profundidad).length, 11, 'las 11 casillas van en el dibujo');

  // ---------- 3. Lo APLICADO sigue siendo solo la diferencia ----------
  const aplicado = ctx.aplicado(mezcla, todoAtaque);
  assert.equal(aplicado.profundidad[0], undefined, 'profundidad que ya coincide: no se aplica');
  assert.equal(aplicado.profundidad[1], undefined, 'idem casilla 1');
  assert.equal(aplicado.actitud[0], undefined, 'actitud que ya coincide: no se aplica');
  assert.equal(aplicado.flechas[0], undefined, 'flechas que ya coinciden: no se aplican');
  assert.equal(aplicado.flechas[2], undefined, 'idem casilla 2');
  assert.ok(aplicado.profundidad[5] !== undefined, 'una profundidad distinta sí se aplica');
  assert.ok(aplicado.flechas[5] !== undefined, 'unas flechas distintas sí se aplican');
  // Y lo aplicado es exactamente lo dibujado menos lo que coincide.
  Object.keys(dibujoMezcla.profundidad).forEach((c) => {
    const coincide = dibujoMezcla.profundidad[c] === mezcla.slots[c].prof;
    assert.equal(aplicado.profundidad[c] !== undefined, !coincide, 'profundidad ' + c + ': aplicado = dibujado − coincidente');
  });
  Object.keys(dibujoMezcla.actitud).forEach((c) => {
    const coincide = dibujoMezcla.actitud[c] === mezcla.slots[c].act;
    assert.equal(aplicado.actitud[c] !== undefined, !coincide, 'actitud ' + c + ': aplicado = dibujado − coincidente');
  });

  // ---------- 4. Lo que se escribe en la cola: solo diferencias ----------
  const ops = ctx.plan(mezcla, aplicado).ops;
  assert.ok(ops.length > 0, 'hay cambios que escribir');
  const escritas = (nombre, c) => ops.filter((o) => o.nombre === nombre && o.casilla === c);
  assert.equal(escritas('profundidad', 0).length, 0, 'no se escribe la profundidad que ya coincide');
  assert.equal(escritas('actitudDefensiva', 0).length, 0, 'no se escribe la actitud que ya coincide');
  assert.equal(ops.filter((o) => o.nombre === 'flechasAtaque' && o.casilla === 0).length, 0, 'no se escriben las flechas que ya coinciden');
  assert.ok(ops.some((o) => o.nombre === 'profundidad' && o.casilla === 5), 'sí se escribe lo distinto');

  // ---------- 5. Casillas sin regla: sin flecha ni marcador, nunca inventadas ----------
  // Se quita la regla de la casilla 4 (en las dos tablas que la usan).
  const esq = regla.variantes['4-5-1 A-1'].esquema;
  const claveCasilla4 = siglaDe(variante.firma[4]) + '|' + variante.laterales[4];
  const sinRegla = JSON.parse(JSON.stringify(regla));
  delete sinRegla.esquemas[esq].profundidad[claveCasilla4];
  delete sinRegla.esquemas[esq].actitud[claveCasilla4];
  delete sinRegla.esquemas[esq].flechas.porCasilla['4'];
  Object.keys(sinRegla.esquemas[esq].flechas.porCasillaSigla || {}).forEach((k) => {
    if (k.indexOf('4|') === 0) delete sinRegla.esquemas[esq].flechas.porCasillaSigla[k];
  });
  Object.keys(sinRegla.esquemas[esq].flechas.porCasillaSiglaLat || {}).forEach((k) => {
    if (k.indexOf('4|') === 0) delete sinRegla.esquemas[esq].flechas.porCasillaSiglaLat[k];
  });
  // Contexto nuevo con esa regla (el bloque guarda la regla cargada en su propio contexto).
  const ctx2 = { fetch: async () => ({ ok: true, json: async () => sinRegla }), FLECHAS: ctx.FLECHAS, PES5_PLANTILLA: PES5_PLANTILLA, SIGLA_LINEA: ctx.SIGLA_LINEA };
  vm.createContext(ctx2);
  vm.runInContext(vivo.slice(inicioRegla, finRegla)
    + '\nthis.cargar=cargarConfiguracionRapida; this.completa=reglaRapidaCompleta; this.aplicado=presetParaFormacion;'
    + ' this.opciones=function(){return PRESETS;};', ctx2);
  await ctx2.cargar();
  const opcion2 = ctx2.opciones().find((o) => o.id === 'todo-ataque');
  const sinCuarta = ctx2.completa(vacio, opcion2);
  assert.equal(sinCuarta.profundidad[4], undefined, 'sin regla: no se dibuja profundidad');
  assert.equal(sinCuarta.actitud[4], undefined, 'sin regla: no se dibuja actitud');
  assert.equal(sinCuarta.flechas[4], undefined, 'sin regla: no se dibuja ninguna flecha');
  assert.equal(Object.keys(sinCuarta.flechas).length, 10, 'las otras diez sí');
  assert.equal(ctx2.aplicado(vacio, opcion2).flechas[4], undefined, 'sin regla: tampoco se aplica');

  // ---------- 6. El código que pinta usa el plan completo; el que aplica, el de diferencias ----------
  assert.match(vivo, /const plan = preset \? reglaRapidaCompleta\(D\.mio, preset\) : null;/,
    'FV26 · la vista previa (previewDe) usa el plan completo');
  assert.match(vivo, /const preset = presetParaFormacion\(m, p\);\n  if \(!preset\)/,
    'FV26 · fvPreset (lo que se escribe) sigue usando solo las diferencias');
  assert.match(vivo, /D\.prev = plan \? \{ tipo: 'rapida', plan: plan \} : null;/, 'FV26 · el plan dibujado llega a la capa');

  console.log('FV26 · vista previa completa (11 casillas, también las que ya coinciden) · aplicado = solo diferencias · sin regla no se inventa nada');
})().catch((e) => { console.error(e); process.exit(1); });
