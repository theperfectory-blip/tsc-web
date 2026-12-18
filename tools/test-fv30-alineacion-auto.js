/* FV30 — «Alineación auto.» propia de la web (tsc-src/js/alineacion-auto.js).

   Comprueba: tablas de aptitud contra mejoras-cambio.js; aciertos obvios del
   juego (fixtures medidos en tools/fixtures/fv30); zurdo nunca a la derecha si
   hay alternativa a ≤ 5 puntos; PT siempre arquero; en partido, como máximo
   cambiosRestantes, solo del banco y sin volver el que salió; lesionado nunca;
   mínimos de 2 y 1 puntos; empates; motivos con números; «acomodar» con los
   mismos 11; el Húngaro contra fuerza bruta.

   node tools/test-fv30-alineacion-auto.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const JS = path.join(RAIZ, 'tsc-src', 'js');
const FIXTURES = path.join(__dirname, 'fixtures', 'fv30');

const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS, 'alineacion-auto.js'), 'utf8'), ctx);
const AA = ctx.ALINEACION_AUTO;
assert.ok(AA && typeof AA.mejorOnce === 'function', 'el módulo expone mejorOnce');

/* Tabla de posiciones de mejoras-cambio.js (la tabla de siglas del editor). */
const mc = fs.readFileSync(path.join(JS, 'mejoras-cambio.js'), 'utf8');
const bloque = /const POSICIONES_CASILLA = \{([\s\S]*?)\};/.exec(mc);
assert.ok(bloque, 'mejoras-cambio.js tiene POSICIONES_CASILLA');
const POS = {};
for (const m of bloque[1].matchAll(/(\w+):\s*\[([^\]]*)\]/g)){
  POS[m[1]] = [...m[2].matchAll(/'(\w+)'/g)].map((x) => x[1]);
}

let pruebas = 0;
function prueba(nombre, fn){ fn(); pruebas++; console.log('  ok · ' + nombre); }

const STATS = ['atk','def','equ','res','vm','ace','rsp','agi','pcd','vcd','ppc','vpc','ppl','vpl','pre','pot','ted','psf','efe','cab','sal','tec','agr'];
/* Jugador sintético: todas las stats a `v` (así el nivel en cualquier casilla es v). */
function jugador(nombre, pri, v, o){
  const stats = {};
  STATS.forEach((k) => { stats[k] = v; });
  const op = o || {};
  return { name: nombre, primaryPos: pri, positions: op.positions || { [pri]: true }, stats: stats,
    foot: op.foot || 'Der.', side: op.side || 'A' };
}

/* Equipo sintético: 11 titulares con su posición principal y valor 90 (ninguno
   compite con otro), y un banco de delanteros de 50 que no sirve en el medio. */
const SIGLAS = ['PT','CT','CT','DD','DI','CCD','CCD','CDR','CIZ','DC','DC'];
const PRIN = { PT: 'GK', CT: 'CB', DD: 'SB', DI: 'SB', CCD: 'DMF', CDR: 'SMF', CIZ: 'SMF', DC: 'CF' };
function equipo(sobre, condiciones){
  const jug = {};
  for (let c = 0; c <= 10; c++) jug[c] = jugador('T' + c, PRIN[SIGLAS[c]], 90);
  for (let c = 11; c <= 31; c++) jug[c] = jugador('B' + c, 'CF', 50);
  Object.assign(jug, sobre || {});
  const cond = new Array(32).fill(2);
  Object.assign(cond, condiciones || {});
  const orden = []; for (let c = 0; c < 32; c++) orden.push(c);
  return { jug: jug, modelo: { orden: orden, siglas: SIGLAS, cond: cond, enPartido: false, cambiosRestantes: null, salidos: [] } };
}
function armar(e, extra){
  return AA.mejorOnce(Object.assign({}, e.modelo, extra || {}), e.jug, { modo: 'mejor', nombre: (i) => String(i) });
}

function cargar(archivo){ return JSON.parse(fs.readFileSync(path.join(FIXTURES, archivo), 'utf8')); }
function correr(fx, paso){
  const p = fx.pasos[paso];
  const res = AA.mejorOnce({
    orden: p.antes.orden, siglas: fx.casillas, cond: p.antes.cond,
    enPartido: p.enPartido, cambiosRestantes: p.cambiosRestantes, salidos: p.salidos,
  }, fx.jugadores, { modo: p.modo, nombre: (i) => fx.jugadores[i].name });
  return { res: res, p: p };
}
function indicePorNombre(fx, nombre){
  const e = Object.entries(fx.jugadores).find(([, j]) => j.name === nombre);
  assert.ok(e, 'el fixture tiene a ' + nombre);
  return Number(e[0]);
}

console.log('FV30 · Alineación auto. (módulo, fixtures y reglas)');

/* ---------- tablas ---------- */
prueba('la cobertura es parte de POSICIONES_CASILLA y la afín no se solapa con ella', () => {
  for (const s of Object.keys(AA.COBERTURA)){
    for (const c of AA.COBERTURA[s]) assert.ok(POS[s].includes(c), s + ' cubre ' + c + ' según mejoras-cambio');
    for (const c of AA.AFIN[s]) assert.ok(!AA.COBERTURA[s].includes(c), 'afín ' + c + ' de ' + s + ' no es cobertura');
  }
});
prueba('la principal de cada casilla está entre sus posiciones del editor', () => {
  for (const s of Object.keys(AA.PRINCIPAL)){
    assert.ok(POS[s] && POS[s].includes(AA.PRINCIPAL[s]), s + ' principal ' + AA.PRINCIPAL[s]);
  }
});
prueba('las 4 reglas en texto llano para «¿Cómo decide?»', () => {
  assert.equal(AA.REGLAS.length, 4);
  AA.REGLAS.forEach((r) => assert.ok(r.length > 40 && !/\p{Extended_Pictographic}/u.test(r), 'regla sin emojis'));
});

/* ---------- puntaje ---------- */
prueba('aptitud: principal 1, habilitada 0.96, afín 0.88, otra 0; el arquero solo va al arco', () => {
  const cb = jugador('Central', 'CB', 80);
  assert.equal(AA.aptitud(cb, 'CT'), 1);
  assert.equal(AA.aptitud(jugador('Libero', 'CWP', 80), 'CT'), 0.88);
  assert.equal(AA.aptitud(jugador('Vol', 'SMF', 80, { positions: { SMF: true, AMF: true } }), 'MP'), 0.96);
  assert.equal(AA.aptitud(jugador('Delantero', 'CF', 80), 'CCD'), 0);
  assert.equal(AA.aptitud(jugador('Arquero', 'GK', 80), 'CT'), 0);
  assert.equal(AA.aptitud(jugador('Arquero', 'GK', 80), 'PT'), 1);
  assert.equal(AA.aptitud(cb, 'PT'), 0);
});
prueba('el nivel solo mira las estadísticas de la casilla (con sus pesos)', () => {
  const j = jugador('Puntero', 'SD', 70);
  j.stats.atk = 90;
  // SD: atk 2, pcd 1, pre 1, agi 1, tec 1 → (2·90 + 4·70) / 6 = 76.67.
  assert.ok(Math.abs(AA.nivelEn(j, 'SD') - 460 / 6) < 1e-9);
});
prueba('estado: roja +7, naranja +4, verde 0, azul −5, gris −9; lesionado queda fuera', () => {
  const base = jugador('X', 'CB', 80);
  assert.deepEqual([0, 1, 2, 3, 4].map((c) => AA.desglose(base, 'CT', c).estado), [7, 4, 0, -5, -9]);
  assert.equal(AA.desglose(base, 'CT', 10).total, AA.NO_PUEDE);
});
prueba('banda: lado o pie de la banda +2; lado A 0; contrario −5; solo en casillas de banda', () => {
  const zurdo = jugador('Zurdo', 'SMF', 80, { foot: 'Izq.', side: 'I' });
  assert.equal(AA.desglose(zurdo, 'CIZ', 2).banda, 2);
  assert.equal(AA.desglose(zurdo, 'CDR', 2).banda, -5);
  assert.equal(AA.desglose(jugador('Dos', 'SMF', 80, { side: 'A' }), 'CDR', 2).banda, 0);
  assert.equal(AA.desglose(jugador('Central', 'CB', 80, { foot: 'Izq.', side: 'I' }), 'CT', 2).banda, 0);
});

/* ---------- reglas de cambio ---------- */
prueba('zurdo nunca a la derecha si hay una alternativa a ≤ 5 puntos', () => {
  // Titular de banda derecha flojo (70). Zurdo de 80 en el banco: 80 − 5 = 75.
  // Diestro de 74 en el banco: 74 + 2 = 76. Gana el diestro.
  // La casilla CIZ queda con un titular de 60 (lado A) para que no compita por CDR.
  const e = equipo({
    7: jugador('Titular', 'SMF', 70, { side: 'D' }),
    8: jugador('Relleno CIZ', 'SMF', 60, { side: 'A' }),
    11: jugador('Zurdo', 'SMF', 80, { foot: 'Izq.', side: 'I' }),
    12: jugador('Diestro', 'SMF', 74, { side: 'D' }),
  });
  const r = armar(e);
  assert.equal(r.orden[7], 12, 'entra el diestro, no el zurdo');
});
prueba('el arquero es el único en PT y nunca va al campo', () => {
  const fx = cargar('malvinas.json');
  const { res } = correr(fx, 1);
  assert.ok(fx.jugadores[res.orden[0]].primaryPos === 'GK' || fx.jugadores[res.orden[0]].positions.GK, 'PT es arquero');
  for (let c = 1; c <= 10; c++) assert.notEqual(fx.jugadores[res.orden[c]].primaryPos, 'GK', 'casilla ' + c + ' sin arquero');
  // Un arquero del banco no entra al campo aunque tenga stats altísimas.
  const e = equipo({ 11: jugador('Portero', 'GK', 99) });
  const r = armar(e);
  for (let c = 1; c <= 10; c++) assert.notEqual(r.orden[c], 11, 'el arquero no va a la casilla ' + c);
});
prueba('lesionado nunca entra y sale del once si hay alternativa', () => {
  const e = equipo({ 1: jugador('Lesionado', 'CB', 99), 11: jugador('Sano', 'CB', 60) }, { 1: 10 });
  const r = armar(e);
  assert.ok(r.orden.slice(0, 11).indexOf(1) < 0, 'el lesionado no queda en el once');
  const fx = cargar('sarnosas.json');
  const { res, p } = correr(fx, 1);
  res.cambios.forEach((c) => c.ops.forEach((o) => {
    if (o.tipo === 'cambio') assert.ok(!(p.antes.cond[o.entra] > 4), 'no entra un lesionado');
  }));
});
prueba('mínimos: suplente +1 no entra; +3 sí; un titular igual se queda (empate)', () => {
  const uno = armar(equipo({ 1: jugador('Titular', 'CB', 80), 11: jugador('Suplente', 'CB', 81) }));
  assert.equal(uno.orden[1], 1, 'un punto no alcanza');
  const tres = armar(equipo({ 1: jugador('Titular', 'CB', 80), 11: jugador('Suplente', 'CB', 83) }));
  assert.equal(tres.orden[1], 11, 'tres puntos sí alcanzan');
  const igual = armar(equipo({ 1: jugador('Igual A', 'CB', 80), 11: jugador('Igual B', 'CB', 80) }));
  assert.equal(igual.orden[1], 1, 'en un empate se queda el que estaba');
});
prueba('en partido: como máximo cambiosRestantes, solo del banco y el que salió no vuelve', () => {
  const sobre = {};
  for (let c = 0; c <= 10; c++) sobre[c] = jugador('Flojo' + c, PRIN[SIGLAS[c]], 40);
  for (let c = 11; c <= 16; c++) sobre[c] = jugador('Bueno' + c, PRIN[SIGLAS[c - 11]] || 'CB', 95);
  const e = equipo(sobre);
  const cuentaCambios = (r) => r.cambios.reduce((n, c) => n + c.ops.filter((o) => o.tipo === 'cambio').length, 0);
  const uno = armar(e, { enPartido: true, cambiosRestantes: 1 });
  assert.ok(cuentaCambios(uno) <= 1, 'como mucho un cambio: ' + cuentaCambios(uno));
  uno.cambios.forEach((c) => c.ops.forEach((o) => { if (o.tipo === 'cambio') assert.ok(o.entra >= 11 && o.entra <= 22, 'solo del banco'); }));
  // Quien ya salió no vuelve.
  const salido = armar(e, { enPartido: true, cambiosRestantes: 5, salidos: [11, 12, 13] });
  salido.cambios.forEach((c) => c.ops.forEach((o) => {
    if (o.tipo === 'cambio') assert.ok([11, 12, 13].indexOf(o.entra) < 0, 'el que salió no vuelve');
  }));
  // Sin cambios restantes no entra nadie del banco.
  const cero = armar(e, { enPartido: true, cambiosRestantes: 0 });
  assert.equal(cuentaCambios(cero), 0, 'sin cambios no hay entradas');
});
prueba('«acomodar» deja los mismos 11 titulares en todos los fixtures', () => {
  for (const archivo of fs.readdirSync(FIXTURES)){
    const fx = cargar(archivo);
    const { res, p } = correr(fx, 0);
    assert.deepEqual([...res.orden.slice(0, 11)].sort((a, b) => a - b), [...p.antes.orden.slice(0, 11)].sort((a, b) => a - b), archivo);
  }
});
prueba('motivos con números: cabecera corta y una línea por movimiento', () => {
  const r = armar(equipo({ 1: jugador('Titular', 'CB', 80), 11: jugador('Suplente', 'CB', 90) }));
  const cambio = r.cambios.find((c) => c.ops.length === 1 && c.ops[0].tipo === 'cambio');
  assert.ok(cambio, 'hay un cambio de suplente');
  assert.ok(/^Mejora .+: \+\d+\.\d$/.test(cambio.cabecera), cambio.cabecera);
  assert.ok(/^Entra \*\*11\*\* a CT \(\d+\.\d vs \d+\.\d de \*\*1\*\*\)/.test(cambio.lineas[0]), cambio.lineas[0]);
  assert.ok(cambio.lineas.some((l) => l === '**1** va al banco.'), 'quien sale va al banco: ' + cambio.lineas.join(' | '));
  assert.equal(cambio.lineas.length, 2, 'una línea por movimiento');
});

prueba('motivos en líneas: cada movimiento tiene su línea y quien va al banco también (todos los fixtures)', () => {
  const lineaCon = (lineas, nombre, sigla) => lineas.some((l) => l.includes('**' + nombre + '**')
    && new RegExp('(^| a | a )' + sigla + '\\b').test(l));
  for (const archivo of fs.readdirSync(FIXTURES)){
    const fx = cargar(archivo);
    fx.pasos.forEach((p, n) => {
      const { res } = correr(fx, n);
      res.cambios.forEach((c) => {
        const tras = AA.aplicarOps(p.antes.orden, c.ops);
        for (let k = 0; k <= 10; k++){
          if (tras[k] === p.antes.orden[k]) continue;
          const quien = fx.jugadores[tras[k]].name;
          assert.ok(lineaCon(c.lineas, quien, fx.casillas[k]), archivo + ' paso ' + p.nombre + ': falta la línea de ' + quien + ' en ' + fx.casillas[k]);
        }
        for (let k = 0; k <= 10; k++){
          const sale = p.antes.orden[k];
          if (tras.indexOf(sale) > 10){
            const quien = fx.jugadores[sale].name;
            assert.ok(c.lineas.includes('**' + quien + '** va al banco.'), archivo + ': falta quién va al banco: ' + quien);
          }
        }
      });
    });
  }
});

prueba('el total de cada cambio es la diferencia real, sin centinelas (-1000 nunca aparece)', () => {
  for (const archivo of fs.readdirSync(FIXTURES)){
    const fx = cargar(archivo);
    fx.pasos.forEach((p, n) => {
      const { res } = correr(fx, n);
      res.cambios.forEach((c) => {
        const tras = AA.aplicarOps(p.antes.orden, c.ops);
        let real = 0;
        for (let k = 0; k <= 10; k++){
          if (tras[k] === p.antes.orden[k]) continue;
          const dN = AA.puntaje(fx.jugadores[tras[k]], fx.casillas[k], p.antes.cond[tras[k]]);
          const dO = AA.puntaje(fx.jugadores[p.antes.orden[k]], fx.casillas[k], p.antes.cond[p.antes.orden[k]]);
          if (dN > AA.NO_PUEDE && dO > AA.NO_PUEDE) real += dN - dO;
        }
        assert.ok(Math.abs(c.total - real) < 1e-6, archivo + ' paso ' + p.nombre + ': total ' + c.total + ' vs real ' + real);
        assert.ok(Math.abs(c.total) < 200, 'un total de ' + c.total + ' indica un centinela');
        c.lineas.forEach((l) => assert.ok(!/1000|no puede ir|NO_PUEDE/.test(l), 'línea con centinela: ' + l));
      });
    });
  }
});

prueba('un titular que no podía ir: se dice con palabras y la cabecera no lleva número', () => {
  // Titular de SD que es un central (no puede ir de SD): la casilla se arregla.
  const e = equipo({ 9: jugador('Central', 'CB', 90) });
  const r = armar(e);
  const arreglo = r.cambios.find((c) => c.forzado);
  assert.ok(arreglo, 'hay un arreglo de casilla');
  assert.equal(arreglo.cabecera, 'Pone a cada uno en su puesto');
  assert.ok(arreglo.lineas.some((l) => /no juega de DC\./.test(l) || /no juega de/.test(l)), arreglo.lineas.join(' | '));
  assert.ok(arreglo.lineas.every((l) => !/1000/.test(l)));
});

prueba('sin voseo en el texto nuevo (módulo y panel de Alineación auto.)', () => {
  const VOSEO = /(?<![\p{L}])(podés|querés|tenés|sabés|elegís|hacé|mirá|poné|dejá|fijate|tocá|marcá|desmarcá|pulsá|cambiá|mové|elegí|vos|sos)(?![\p{L}])/iu;
  const vivo = fs.readFileSync(path.join(JS, 'formacion-vivo.js'), 'utf8');
  const bloqueVivo = vivo.slice(vivo.indexOf('/* ---------- Alineación auto. (FV30)'), vivo.indexOf('function fvCiclo('));
  assert.ok(bloqueVivo.length > 3000, 'bloque de Alineación auto. en formacion-vivo.js');
  const fuente = fs.readFileSync(path.join(JS, 'alineacion-auto.js'), 'utf8');
  assert.equal(VOSEO.exec(fuente), null, 'módulo: ' + (VOSEO.exec(fuente) || [''])[0]);
  assert.equal(VOSEO.exec(bloqueVivo), null, 'panel: ' + (VOSEO.exec(bloqueVivo) || [''])[0]);
  // R5: la nota de la caja reemplaza al antiguo «puedes desmarcar».
  assert.ok(/Toca una opción para ver los cambios que haría\. Solo una abierta a la vez\./.test(bloqueVivo),
    'el texto de la caja dice «Solo una abierta a la vez»');
});

prueba('arquero: con la habilidad de portero (sec.gk) el nivel en PT usa sus pesos', () => {
  const sinGk = jugador('Arquero', 'GK', 70);
  sinGk.stats.rsp = 90; sinGk.stats.def = 60; sinGk.stats.agi = 80; sinGk.stats.sal = 50;
  // PESOS.PT: def 3, rsp 3, agi 2, equ 1, sal 1 → (3·60 + 3·90 + 2·80 + 1·70 + 1·50) / 10 = 73.0
  assert.ok(Math.abs(AA.nivelEn(sinGk, 'PT') - 73) < 1e-9, 'sin gk: ' + AA.nivelEn(sinGk, 'PT'));
  const conGk = Object.assign({}, sinGk, { sec: { gk: 90 } });
  // PESOS_PT_GK: gk 4, rsp 2, def 2, agi 1, sal 1 → (4·90 + 2·90 + 2·60 + 1·80 + 1·50) / 10 = 79.0
  assert.ok(Math.abs(AA.nivelEn(conGk, 'PT') - 79) < 1e-9, 'con gk: ' + AA.nivelEn(conGk, 'PT'));
  assert.equal(AA.hayGk({ sec: { gk: 0 } }), false, 'gk 0 no cuenta');
  assert.equal(AA.hayGk({}), false, 'sin sec no cuenta');
  assert.equal(AA.nivelEn(conGk, 'CT'), AA.nivelEn(sinGk, 'CT'), 'la habilidad de portero solo cambia PT');
});

prueba('caso Frey (Prometeus): con el peso de portero el nivel sube, pero el estado naranja de Ismael David sigue por delante', () => {
  const fx = cargar('prometeus.json');
  const p = fx.pasos[1];
  const idx = (nombre) => indicePorNombre(fx, nombre);
  const frey = idx('Frey'), ismael = idx('Ismael David');
  assert.ok(Math.abs(AA.nivelEn(fx.jugadores[frey], 'PT') - 90.4) < 0.05, 'nivel Frey ' + AA.nivelEn(fx.jugadores[frey], 'PT'));
  assert.ok(Math.abs(AA.nivelEn(fx.jugadores[ismael], 'PT') - 87.9) < 0.05, 'nivel Ismael ' + AA.nivelEn(fx.jugadores[ismael], 'PT'));
  // Estado: Ismael naranja (+4), Frey verde (0). Con esto Ismael queda en 91.9 y Frey en 90.4.
  const tot = (i) => AA.puntaje(fx.jugadores[i], 'PT', p.antes.cond[i]);
  assert.ok(tot(ismael) > tot(frey), 'Ismael sigue por delante con el estado');
  // Antes de FV30B, Frey iba +1.3 por delante (90.6 frente a 89.3). Con el peso de portero queda −1.5 (FV47).
  assert.ok(Math.abs((tot(frey) - tot(ismael)) - (-1.5)) < 0.05, 'diferencia Frey − Ismael: ' + (tot(frey) - tot(ismael)));
  assert.ok(!(tot(ismael) - tot(frey) >= 2), 'no alcanza el mínimo de 2 puntos para un cambio (y el juego lo puso)');
});

/* ---------- aciertos del juego (fixtures medidos) ---------- */
const ACIERTOS = [
  ['chapulines.json', 1, 'Di Stefano', 'DC'],
  ['chapulines.json', 1, '$Pirlo', 'CDR'],
  ['dep-siesta.json', 1, 'Trezeguet', 'DC'],
  ['dep-siesta.json', 1, 'Caniggia', 'ED'],
  ['sarnosas.json', 1, 'Casimire', 'DI'],
  ['malvinas.json', 1, 'Lukas Ferreyra', 'CC'],
  ['prometeus.json', 1, 'Scholes', 'CC'],
];
prueba('aciertos obvios del juego: el mismo jugador en la misma sigla', () => {
  for (const [archivo, paso, nombre, sigla] of ACIERTOS){
    const fx = cargar(archivo);
    const { res } = correr(fx, paso);
    const idx = indicePorNombre(fx, nombre);
    const c = res.orden.indexOf(idx);
    assert.ok(c >= 0 && c <= 10, nombre + ' entra al once');
    assert.equal(fx.casillas[c], sigla, nombre + ' en ' + fx.casillas[c] + ', se esperaba ' + sigla);
  }
});
prueba('el once de la web suma igual o más que el del juego en cada paso (mismas reglas)', () => {
  for (const archivo of fs.readdirSync(FIXTURES)){
    const fx = cargar(archivo);
    fx.pasos.forEach((p, n) => {
      const { res } = correr(fx, n);
      const suma = (orden) => orden.slice(0, 11).reduce((t, i, c) => t + AA.puntaje(fx.jugadores[i], fx.casillas[c], p.antes.cond[i]), 0);
      assert.ok(suma(res.orden) >= suma(p.despues.orden) - 1e-9, archivo + ' paso ' + p.nombre);
    });
  }
});

/* ---------- Húngaro ---------- */
prueba('el Húngaro da el mínimo costo (igual que fuerza bruta en matrices pequeñas)', () => {
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  for (let t = 0; t < 200; t++){
    const n = 2 + (t % 3), m = n + (t % 4);
    const c = [];
    for (let i = 0; i < n; i++){ c.push([]); for (let j = 0; j < m; j++) c[i].push(Math.round(azar() * 40 - 20)); }
    const col = AA.asignacionOptima(c, n, m);
    const got = col.reduce((s, j, i) => s + c[i][j], 0);
    let best = Infinity;
    const usado = new Array(m).fill(false);
    (function rec(r, acc){
      if (r === n){ best = Math.min(best, acc); return; }
      for (let j = 0; j < m; j++) if (!usado[j]){ usado[j] = true; rec(r + 1, acc + c[r][j]); usado[j] = false; }
    })(0, 0);
    assert.equal(got, best, 'caso ' + t);
  }
});

console.log('FV30 · ' + pruebas + ' pruebas en verde');
