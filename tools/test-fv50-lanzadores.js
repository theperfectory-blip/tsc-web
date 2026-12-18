'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'tsc-src/js/formacion-vivo.js'),'utf8');
const mc=fs.readFileSync(path.join(root,'tsc-src/js/mejoras-cambio.js'),'utf8');
const css=fs.readFileSync(path.join(root,'tsc-src/css/formacion-vivo.css'),'utf8');
function block(start,end){const a=js.indexOf(start),b=js.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return js.slice(a,b);}
function fn(name){const a=js.indexOf('function '+name+'('),b=js.indexOf('\n}\n',a);assert.ok(a>=0&&b>a,name);return js.slice(a,b+3);}
const players=Array.from({length:11},(_,i)=>({name:'Crudo '+i,foot:i%2?'Izq.':'Der.',stats:{psf:60+i,efe:55+i,pot:50+i,ppl:58+i,vpl:57+i,pre:59+i},abilities:{pkKick:i===3}}));
players[3].stats.psf=91; players[2].stats.psf=91;
players[2].stats.efe=81; players[3].stats.efe=89;
players[3].abilities.pkKick=true; players[2].abilities.pkKick=false;
// FV51: el arquero (casilla 0) tiene los mejores números, pero no es candidato a sugerencia.
Object.assign(players[0].stats,{psf:99,efe:99,pot:99,ppl:99,vpl:99,pre:99});
players[0].abilities.pkKick=true;
const statsAntes=JSON.stringify(players.map(p=>p.stats));
const D={mio:null,lanzadorDetalle:null};
let pintados=0;
const ctx={D,LANZADORES:[['cap','capitan','Capitán','C'],['ckl','cornerIzquierdo','Córner izq.','CI'],['ckr','cornerDerecho','Córner der.','CD'],['tll','tiroLibreLargo','Tiro libre largo','TL'],['tlc','tiroLibreCorto','Tiro libre corto','TC'],['pk','penal','Penal','P']],
  esc:v=>String(v==null?'':v),escA:v=>String(v==null?'':v),nombreDe:(m,i)=>'Jugador '+i,jugadorDe:(m,i)=>m.jugadores[i],
  puedeEditar:()=>true,pedir(){},pintar(){pintados++;}};
vm.createContext(ctx);
vm.runInContext([fn('lanzadoresHTML'),fn('fvLanzadorDetalle'),fn('fvLanzadorComparar'),fn('fvLanzador')].join('\n')+'\nthis.T={lanzadoresHTML,fvLanzadorDetalle,fvLanzadorComparar,fvLanzador};',ctx);
const m={orden:Array.from({length:11},(_,i)=>i),jugadores:players,cab:{capitan:1,lanzadores:{cap:1,ckl:1,ckr:1,tll:1,tlc:1,pk:1}}}; D.mio=m;
let html=ctx.T.lanzadoresHTML();
assert.match(html,/Pie hábil: Izq\./,'pie hábil visible en reposo');
assert.match(html,/Precisión falta 61/,'stats pertinentes visibles en reposo');
assert.match(html,/Sugerencia: Jugador 3 · Mejor efecto · 89 \(desempata tras precisión falta\)/,'explica el dato decisivo del desempate sin inventar ponderaciones');
assert.match(html,/Sugerencia: Jugador 3 · Mejor habilidad de penal · Sí/,'penal usa habilidad de lanzamiento, nunca habilidad de portero ni recomendación No');
assert.doesNotMatch(html,/Mejor habilidad de penal · No/,'no recomienda penal por habilidad ausente');
assert.match(html,/Capitán[^]*Elección manual/,'capitán no recibe ranking inferido');
// FV51: el arquero no se sugiere aunque tenga los mejores datos; sigue en el select.
assert.doesNotMatch(html,/Sugerencia: Jugador 0 /,'el arquero (casilla 0) queda excluido de las sugerencias');
assert.match(html,/Sugerencia: Jugador 10 · Mejor precisión pase largo · 68/,'la sugerencia de córner omite al arquero y usa el siguiente titular');
assert.match(html,/data-k="ckl"[\s\S]*?<option value="0"[^>]*>Jugador 0<\/option>/,'el arquero sigue disponible para elegirlo a mano');
const before=JSON.stringify(m);
ctx.T.fvLanzadorDetalle({dataset:{k:'tlc'}});
html=ctx.T.lanzadoresHTML();
assert.match(html,/aria-expanded="true"/,'comparación se abre');
assert.match(html,/Candidato · Jugador 3/,'candidato inicial distinto del actual y con sugerencia');
assert.match(html,/Actual · Jugador 1/,'comparación muestra la asignación vigente');
assert.doesNotMatch(html,/Crudo/,'la comparación usa nombreDe y no jugador.name');
ctx.T.fvLanzadorComparar({dataset:{k:'tlc'},value:'4'});
assert.match(ctx.T.lanzadoresHTML(),/Candidato · Jugador 4/,'se puede consultar cualquier titular');
ctx.T.fvLanzadorComparar({dataset:{k:'tlc'},value:'12'});
assert.match(ctx.T.lanzadoresHTML(),/Candidato · Jugador 4/,'no se puede comparar con suplente/reserva por llamada directa');
pintados=0;
ctx.T.fvLanzador({dataset:{k:'tlc'},value:'12'});
ctx.T.fvLanzador({dataset:{k:'tlc'},value:''});
assert.equal(pintados,2,'si fvLanzador rechaza el valor vuelve a pintar el select');
assert.equal(m.cab.lanzadores.tlc,1,'no se puede asignar suplente/reserva por llamada directa');
assert.equal(JSON.stringify(m),before,'abrir/cerrar/comparar no altera datos ni genera operaciones');
D.lanzadorDetalle=null;
// FV51: un titular sin datos se excluye solo a sí mismo; el rol sigue sugiriendo.
D.mio.jugadores[8].stats.psf=null;
html=ctx.T.lanzadoresHTML();
let shortStart=html.lastIndexOf('<div class="fv-lanzador-bloque',html.indexOf('data-k="tlc"'));
let shortEnd=html.indexOf('</div></div>',shortStart)+12;
assert.match(html.slice(shortStart,shortEnd),/fv-lanzador-sugerencia/,'sin los datos de un titular el rol no queda bloqueado');
assert.match(html.slice(shortStart,shortEnd),/Sugerencia: Jugador 3/,'la sugerencia se calcula con los titulares con datos completos');
assert.match(html.slice(shortStart,shortEnd),/<option value="8"[^>]*>Jugador 8<\/option>/,'el titular con datos incompletos sigue en el select');
// Si no quedan al menos 2 candidatos completos, no se sugiere.
for(let i=1;i<=10;i++) if(i!==3) D.mio.jugadores[i].stats.psf=null;
html=ctx.T.lanzadoresHTML();
shortStart=html.lastIndexOf('<div class="fv-lanzador-bloque',html.indexOf('data-k="tlc"'));
shortEnd=html.indexOf('</div></div>',shortStart)+12;
assert.doesNotMatch(html.slice(shortStart,shortEnd),/fv-lanzador-sugerencia/,'con menos de dos candidatos completos no hay sugerencia');
D.mio.jugadores.forEach((p,i)=>{ p.stats=JSON.parse(statsAntes)[i]; });
assert.equal(JSON.stringify(players.map(p=>p.stats)),statsAntes,'las pruebas restauran los datos sintéticos');
assert.match(mc,/\(\{ I:'Izq\.', D:'Der\.', A:'Ambas' \}\)\[jugador\.side\]/,'ficha/comparación comparte etiqueta de banda del editor');
assert.match(css,/\.fv-lanzador-comparacion\{display:flex;flex-direction:column/,'comparación compacta sin desbordamiento horizontal');
assert.match(css,/grid-template-columns:minmax\(85px,\.8fr\) repeat\(2,minmax\(0,1fr\)\)/,'columnas se apilan dentro de ancho móvil');
console.log('FV50/FV51 lanzadores: pies, estadísticas, sugerencias sin arquero, datos incompletos, comparaciones y no-mutation OK');
