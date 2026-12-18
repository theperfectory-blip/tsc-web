'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'tsc-src/js/formacion-vivo.js'),'utf8');
const css=fs.readFileSync(path.join(root,'tsc-src/css/formacion-vivo.css'),'utf8');
function block(start,end){const a=js.indexOf(start),b=js.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return js.slice(a,b);}
const D={mio:null,rival:null,indSlot:5,sel:5,prev:null,menu:'individual',capa:'marcaje',cmp:null};
const calls=[];
const ctx={D,SIGLA_LINEA:{PT:'gk',CT:'def',CC:'mid',DC:'att'},
  puedeEditar:()=>true,nombreDe:(m,i)=>m.names[i],esc:v=>String(v),escA:v=>String(v),
  pedir:(...args)=>calls.push(args),pintar(){},msg(){},
};
const names=Array.from({length:11},(_,i)=>'Rival '+i);
const rival={names,orden:names.map((_,i)=>i),slots:names.map((_,i)=>({pos:i===0?'PT':i>=9?'DC':'CC',x:i,y:i}))};
const own={names,orden:names.map((_,i)=>i),slots:names.map((_,i)=>({pos:i===0?'PT':'CC',mark:2,rival:1}))};
D.mio=own; D.rival=rival;
vm.createContext(ctx);
vm.runInContext([
  block('function marcajeAlHombre(', 'function flechasTrasClic('),
  block('function rivalesHTML(', 'function individualHTML('),
  block('function fvRival(', 'function fvLanzador('),
  block('function esVariantePrev(', 'function limpiarPreview('),
].join('\n')+'\nthis.T={rivalesHTML,fvRival,previewDe};',ctx);

for(const modo of [2,3]){
  calls.length=0; D.mio.slots[5].mark=modo; D.mio.slots[5].rival=4;
  const before=JSON.stringify(D.mio.slots[5]);
  ctx.T.fvRival('0');
  assert.equal(JSON.stringify(D.mio.slots[5]),before,`HN/HA rechaza cambio directo a casilla 0 (${modo})`);
  assert.equal(calls.length,0,`HN/HA no crea pedido para arquero (${modo})`);
  D.prev=null;
  ctx.T.previewDe({dataset:{fvprev:'rival|5|0'}});
  assert.equal(D.prev,null,`HN/HA no muestra previa del arquero (${modo})`);
  let html=ctx.T.rivalesHTML(D.mio.slots[5]);
  assert.doesNotMatch(html,/data-v="0"/,'HN/HA lista excluye portero');
  assert.match(html,/data-v="1"/,'HN/HA mantiene índice original 1');
  assert.match(html,/data-v="10"/,'HN/HA mantiene índice original 10');
  ctx.T.fvRival('1');
  assert.equal(D.mio.slots[5].rival,1,'casilla 1 sigue resolviendo al jugador correcto');
  assert.equal(calls.at(-1)[2][0].valor,1,'casilla 1 se manda con índice original');
  ctx.T.fvRival('10');
  assert.equal(D.mio.slots[5].rival,10,'casilla 10 sigue resolviendo al jugador correcto');
  assert.equal(calls.at(-1)[2][0].valor,10,'casilla 10 se manda con índice original');
}
D.mio.slots[5].mark=1;
assert.match(ctx.T.rivalesHTML(D.mio.slots[5]),/data-v="0"/,'marcaje por zonas conserva al arquero como opción');
assert.match(css,/\.fv-root \.fv-rdot\.ep-line-def/,'defensas rivales azules');
assert.match(css,/\.fv-root \.fv-rdot\.ep-line-mid/,'mediocampistas rivales verdes');
assert.match(css,/\.fv-root \.fv-rdot\.ep-line-att/,'delanteros rivales rojos');
assert.match(css,/\.fv-root \.fv-rdot\.is-target[^}]*outline:2px solid var\(--fv-oro\)/,'resaltado dorado no borra color de línea');
console.log('FV50 marcaje: HN/HA excluyen arquero y mantienen índices; zonas intactas OK');
