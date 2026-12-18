/* FV30 — compara, paso a paso, lo que hizo el juego («Alineación auto.» de PES5)
   con lo que propone la web (js/alineacion-auto.js) sobre los mismos fixtures.
   Lo usa docs/reportes/FV30.md.

   node tools/fv30-comparar.js
*/
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures', 'fv30');
const fuente = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'alineacion-auto.js'), 'utf8');
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fuente + '\nthis.AA = ALINEACION_AUTO;', ctx);
const AA = ctx.AA;

const nombreDe = (jug) => (i) => (jug[i] && jug[i].name) || ('Jugador ' + (i + 1));
const titulares = (orden) => orden.slice(0, 11);

function resumenCambios(cambios, nombre){
  return cambios.map((c) => '  · ' + c.motivo).join('\n') || '  (sin cambios)';
}

const archivos = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort();
let totalCasillas = 0, totalIguales = 0;
for (const archivo of archivos){
  const fx = JSON.parse(fs.readFileSync(path.join(FIXTURES, archivo), 'utf8'));
  const nombre = nombreDe(fx.jugadores);
  console.log('\n== ' + fx.equipo + ' (club ' + fx.club + ', lado ' + fx.lado + ') · casillas ' + fx.casillas.join(' '));
  for (const paso of fx.pasos){
    const modelo = {
      orden: paso.antes.orden, siglas: fx.casillas, cond: paso.antes.cond,
      enPartido: paso.enPartido, cambiosRestantes: paso.cambiosRestantes, salidos: paso.salidos,
    };
    const res = AA.mejorOnce(modelo, fx.jugadores, { modo: paso.modo, nombre: nombre });
    const juego = titulares(paso.despues.orden), web = titulares(res.orden);
    const iguales = juego.filter((x, i) => x === web[i]).length;
    totalCasillas += 11; totalIguales += iguales;
    // Mismo criterio que la web: suma de puntajes del once con las reglas del módulo.
    const suma = (orden) => orden.slice(0, 11).reduce((t, i, c) => t + AA.puntaje(fx.jugadores[i], fx.casillas[c], paso.antes.cond[i]), 0);
    console.log('-- paso ' + paso.nombre + ' · juego: ' + juego.map((i) => nombre(i)).join(', ') + ' · puntaje total ' + suma(paso.despues.orden).toFixed(1));
    console.log('   web:  ' + web.map((i) => nombre(i)).join(', ') + ' · puntaje total ' + suma(res.orden).toFixed(1) + '  (casillas iguales al juego: ' + iguales + '/11)');
    console.log(resumenCambios(res.cambios, nombre));
  }
}
console.log('\nTotal de casillas que coinciden con el juego: ' + totalIguales + ' de ' + totalCasillas);
