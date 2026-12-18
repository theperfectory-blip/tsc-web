'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'tsc-src/js/formacion-vivo.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'tsc-src/css/formacion-vivo.css'), 'utf8');
function block(start, end){
  const a=js.indexOf(start), b=js.indexOf(end,a+start.length);
  assert.ok(a>=0 && b>a, 'bloque '+start);
  return js.slice(a,b);
}
const FLECHAS = ['arriba','arriba-dcha','derecha','abajo-dcha','abajo','abajo-izq','izquierda','arriba-izq'];
const D = { mio:null, rival:null, capa:'ataque', sel:4, menu:'individual', indSlot:4, prev:null,
  auto:null, cmp:null, rivalAbierta:false, fuente:'vivo', menuNivel:null, order:[],
  variantes:{ esquemas:[], reglaActitud:{ MP:0, CC:2 } } };
const llamadas = { pedir:[], pintar:0 };
const ctx = {
  D, esc:String, escA:String,
  util:()=>({pctX:x=>x,pctY:(x,y)=>y,opcionesPosicion:()=>[{pos:'CC',disponible:true}]}),
  SIGLA_LINEA:{PT:'gk',CT:'def',CC:'mid',DC:'att',MP:'mid'}, SIGLA_MARCAJE:['MR','ZN','HN','HA'],
  nombreDe:(m,i)=>(m.names&&m.names[i])||('J'+i), jugadorDe:(m,i)=>({dorsal:i+1}),
  dorsalTexto:j=>j&&j.dorsal?String(j.dorsal):'', esProgramado:()=>D.fuente==='programado',
  esDefecto:()=>D.fuente==='defecto',
  condMini:(c)=>'<i class="cond" data-c="'+c+'"></i>',
  condDesconocidaHTML:()=>'<i class="unknown"></i>',
  flechaHTML:(dx,dy,color)=>'<svg class="fv-arr" data-dx="'+dx+'" data-color="'+(color||'')+'"></svg>',
  muestra:(v)=>'<svg class="fv-def" data-act="'+v+'"></svg>',
  PES5_PLANTILLA:{vectorFlechaCancha:(f)=>[FLECHAS.indexOf(f),0],
    flechaDefensaHTML:function(act){ return ctx.muestra(act); }},
  num:function(v){ if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; },
  puedeEditar:()=>true,
  instantaneaSlots:(m)=>m.slots.map(s=>Object.assign({},s)),
  varianteSel:()=>D.varianteActual ? { esquema:{nombre:'4-4-2'}, variante:D.varianteActual } : null,
  pedir:(txt)=>{ llamadas.pedir.push(txt); },
  guardarBorradorDefecto:()=>{},
  pintar:()=>{ llamadas.pintar++; },
};
vm.createContext(ctx);
vm.runInContext([
  block('function num(', 'function reg('),
  block('function filaLateral(', 'function latDeFila('),
  block('function destinosVariante(', 'function movimientosVariante('),
  block('function fichasVariante(', 'function fichasFormacion('),
  block('function fichasFormacion(', 'function previewFormacionVigente('),
  block('function previewFormacionVigente(', 'function aplicarVariante('),
  block('function aplicarVariante(', 'function miniPitch('),
  block('function marcajeAlHombre(', 'function flechasTrasClic('),
  block('function flechasTrasClic(', 'const ESTRATEGIAS'),
  block('function previewSlot(', 'function puntosCanchaHTML('),
  block('function capaOcultaPorPrevia(', 'function capaInteriorHTML('),
  block('function capaInteriorHTML(', 'function previewCapaHTML('),
  block('function previewCapaHTML(', 'function refrescarCancha('),
  block('function posInfoHTML(', 'function moverACasilla('),
  'const FLECHAS = ' + JSON.stringify(FLECHAS) + ';',
  'const FLECHA_TXT = {};',
  block('function fvFlecha(', 'function fvIndAjuste('),
].join('\n')+'\nthis.T={capaInteriorHTML,previewCapaHTML,posInfoHTML,resultadoVariante,fichasVariante,aplicarVariante,fvFlecha,flechasTrasClic};',ctx);
function model(){
  const slots=Array.from({length:11},(_,i)=>({x:10+i,y:20+i,pos:i?'CC':'PT',prof:10+i,lat:null,act:1,mark:0,rival:null,flechas:[]}));
  return {slots,orden:slots.map((_,i)=>i),names:slots.map((_,i)=>'Jugador '+i),cond:{4:2},sem:{},aj:{},cab:{lanzadores:{}}};
}
function varianteDePrueba(){
  return { puestos: Array.from({length:11},(_,i)=>({ prof: 30+i, lat: null, sigla: i===4 ? 'MP' : (i===0 ? 'PT' : 'CC') })) };
}
function dirsDe(html){
  return Array.from(html.matchAll(/class="fv-arr" data-dx="(\d+)"/g), m => FLECHAS[Number(m[1])]).sort();
}
function modeloConFlechas(flechas, act){
  const m = model();
  m.slots[4].flechas = flechas.slice();
  if (act != null) m.slots[4].act = act;
  return m;
}
/* ---------- 1. previa de variante según fuente: coincide con aplicarVariante ---------- */
for (const fuente of ['defecto','vivo','programado']){
  D.fuente = fuente;
  const m = modeloConFlechas(['arriba-dcha','abajo'], 2);
  D.mio = m;
  D.capa = 'ataque';
  D.sel = 4;
  D.varianteActual = varianteDePrueba();
  D.prev = { tipo:'variante', puntos: ctx.T.fichasVariante(m, D.varianteActual) };
  const pt = D.prev.puntos.find(p => p.casilla === 4);
  D.mio.slots[4].flechas = ['arriba-dcha','abajo'];
  const htmlAtaque = ctx.T.capaInteriorHTML(m, false);
  D.capa = 'defensa';
  const defHtml = ctx.T.capaInteriorHTML(m, false);
  D.capa = 'ataque';
  const capaVariante = ctx.T.previewCapaHTML(m, false);
  const arranque = m.slots[4].flechas.slice();
  m.slots[4].flechas = arranque.slice();
  ctx.T.aplicarVariante();
  assert.deepEqual(Array.from(pt.flechas), Array.from(m.slots[4].flechas), `previa y aplicación coinciden en flechas (${fuente})`);
  assert.equal(m.slots[4].act, pt.act, `previa y aplicación coinciden en actitud (${fuente})`);
  assert.equal(m.slots[4].x, pt.x, `previa y aplicación coinciden en x (${fuente})`);
  assert.equal(m.slots[4].y, pt.y, `previa y aplicación coinciden en y (${fuente})`);
  assert.equal(m.slots[4].pos, pt.pos, `previa y aplicación coinciden en posición (${fuente})`);
  const cuentaAtaque = (htmlAtaque.match(/class="fv-arr"/g)||[]).length;
  assert.equal(cuentaAtaque, pt.flechas.length, `la capa de ataque dibuja las flechas del resultado (${fuente})`);
  assert.equal(dirsDe(htmlAtaque).join(','), pt.flechas.slice().sort().join(','), `direcciones del ataque coinciden (${fuente})`);
  assert.match(defHtml, new RegExp('data-act="' + pt.act + '"'), `la capa de defensa usa la actitud del resultado (${fuente})`);
  assert.match(capaVariante, /fv-prev-ficha[^>]*left:34%;top:24%/, 'las fichas de la variante usan sus coordenadas');
  if (fuente === 'programado') assert.match(capaVariante, /class="unknown"/, 'en programado la condición se muestra desconocida');
  else assert.match(capaVariante, /data-c="2"/, 'la condición de la ficha sigue al jugador en la previa de variante');
  if (pt.flechas.length) assert.match(htmlAtaque, /left:34%;top:24%/, 'los overlays de ataque usan coordenadas de la variante');
  if (fuente === 'defecto'){
    assert.deepEqual(Array.from(pt.flechas), ['arriba-dcha','abajo'], 'Por defecto la previa conserva las flechas activas');
    assert.equal(pt.act, 2, 'Por defecto la previa conserva la actitud defensiva');
  } else {
    assert.deepEqual(Array.from(pt.flechas), [], `En ${fuente} la previa queda sin flechas`);
    assert.equal(pt.act, 0, `En ${fuente} la previa usa la actitud de la regla`);
  }
}
D.fuente = 'vivo';
D.varianteActual = null;
/* ---------- 2. previa de flechas FV52: refleja exactamente lo que deja fvFlecha ---------- */
function probarFlecha0o1(inicial, dir){
  const m = modeloConFlechas(inicial);
  D.mio = m; D.capa = 'ataque'; D.sel = 4; D.indSlot = 4; D.prev = null; D.flechaMarca = null;
  const res = ctx.T.flechasTrasClic(inicial, dir, null);
  const clic = modeloConFlechas(inicial);
  D.mio = clic;
  ctx.T.fvFlecha({ dataset:{ dir } });
  const resultadoClic = Array.from(clic.slots[4].flechas);
  assert.deepEqual(Array.from(res.flechas), resultadoClic, 'flechasTrasClic coincide con fvFlecha');
  const preview = modeloConFlechas(inicial);
  D.mio = preview;
  D.prev = { tipo:'flecha', casilla:4, dir };
  const html = ctx.T.capaInteriorHTML(preview, false) + ctx.T.previewCapaHTML(preview, false);
  const mostradas = dirsDe(html);
  assert.deepEqual(mostradas, resultadoClic.slice().sort(), `previa de flecha con [${inicial.join(',')}] y cursor ${dir}`);
  assert.ok(mostradas.length <= 2, 'la previa nunca muestra más de dos flechas');
  const candidata = /<span class="fv-ov is-sel[^"]*fv-flecha-candidata" data-fvprev-slot="4"/.test(html);
  const seAgrega = inicial.indexOf(dir) < 0 && resultadoClic.indexOf(dir) >= 0;
  assert.equal(candidata, seAgrega, 'la flecha candidata aparece solo cuando se agrega');
  if (inicial.indexOf(dir) >= 0){
    assert.ok(!mostradas.includes(dir), 'sobre una flecha activa la previa anticipa que se quita');
  }
}
probarFlecha0o1([], 'arriba');
probarFlecha0o1(['arriba-dcha'], 'abajo');
probarFlecha0o1(['arriba-dcha'], 'arriba-dcha');
/* Con 2 activas: las otras 6 son inertes sin marca; tocar una activa marca; la
   marca reemplaza con otra o cancela al tocarla de nuevo. */
{
  const activas = ['arriba-dcha','abajo'];
  const dirs = ['arriba','derecha','abajo-dcha','abajo-izq','izquierda','arriba-izq'];
  for (const dir of dirs){
    const res = ctx.T.flechasTrasClic(activas, dir, null);
    assert.equal(res.accion, 'inerte', 'sin marca, ' + dir + ' no hace nada');
    assert.deepEqual(Array.from(res.flechas), activas, 'sin marca las flechas no cambian');
    assert.equal(res.candidata, null);
    const m = modeloConFlechas(activas);
    D.mio = m; D.capa = 'ataque'; D.sel = 4; D.indSlot = 4; D.prev = null; D.flechaMarca = null;
    let pedidos = 0; const pedirOrig = ctx.pedir;
    ctx.pedir = (txt, undo, ops, clave, valor, original) => { pedidos++; pedirOrig(txt, undo, ops, clave, valor, original); };
    ctx.T.fvFlecha({ dataset:{ dir } });
    ctx.pedir = pedirOrig;
    assert.deepEqual(Array.from(m.slots[4].flechas), activas, 'clic inerte no cambia las flechas');
    assert.equal(D.flechaMarca, null, 'clic inerte no marca');
    assert.equal(pedidos, 0, 'clic inerte no encola pedido');
    D.prev = { tipo:'flecha', casilla:4, dir };
    const html = ctx.T.capaInteriorHTML(m, false) + ctx.T.previewCapaHTML(m, false);
    assert.deepEqual(dirsDe(html), activas.slice().sort(), 'la previa inerte deja las dos flechas activas');
    assert.doesNotMatch(html, /fv-flecha-candidata/, 'sin marca no se dibuja flecha candidata');
  }
  // Tocar una activa la marca; la marcada parpadea en cuadrícula y cancha.
  const m1 = modeloConFlechas(activas);
  D.mio = m1; D.capa = 'ataque'; D.sel = 4; D.indSlot = 4; D.prev = null; D.flechaMarca = null;
  ctx.T.fvFlecha({ dataset:{ dir:'arriba-dcha' } });
  assert.deepEqual(JSON.parse(JSON.stringify(D.flechaMarca)), { casilla:4, dir:'arriba-dcha' }, 'tocar una activa la marca para cambiar');
  assert.deepEqual(Array.from(m1.slots[4].flechas), activas, 'marcar no cambia las flechas');
  const marcadaHtml = ctx.T.capaInteriorHTML(m1, false);
  assert.match(marcadaHtml, /class="fv-ov is-sel is-marcada" data-slot="4" data-flecha-marcada="true"/, 'la marcada se distingue en la cancha');
  const compas = ctx.T.fvFlecha; // (el estado de la cuadrícula se prueba en test-fv52 con individualHTML)
  assert.equal(typeof compas, 'function');
  // Con marca, la candidata se dibuja en naranja y reemplaza a la marcada.
  const preview = modeloConFlechas(activas);
  D.mio = preview; D.prev = { tipo:'flecha', casilla:4, dir:'derecha' };
  const htmlPrev = ctx.T.capaInteriorHTML(preview, false) + ctx.T.previewCapaHTML(preview, false);
  assert.deepEqual(dirsDe(htmlPrev), ['abajo','derecha'].sort(), 'la previa con marca muestra las dos resultantes');
  assert.match(htmlPrev, /data-color="#FF8A3D"/, 'la candidata se dibuja en naranja');
  assert.match(htmlPrev, /fv-flecha-candidata/, 'la candidata conserva su clase');
  ctx.T.fvFlecha({ dataset:{ dir:'derecha' } });
  assert.deepEqual(Array.from(preview.slots[4].flechas).sort(), ['abajo','derecha'].sort(), 'clic en otra reemplaza a la marcada');
  assert.equal(D.flechaMarca, null, 'al reemplazar se limpia la marca');
  // Cancelar: tocar otra vez la marcada limpia la marca.
  D.mio = m1; D.prev = null;
  ctx.T.fvFlecha({ dataset:{ dir:'arriba-dcha' } });
  assert.equal(D.flechaMarca && D.flechaMarca.dir, 'arriba-dcha');
  ctx.T.fvFlecha({ dataset:{ dir:'arriba-dcha' } });
  assert.equal(D.flechaMarca, null, 'tocar otra vez la marcada cancela la marca');
  assert.deepEqual(Array.from(m1.slots[4].flechas), activas, 'cancelar la marca no cambia las flechas');
}
/* ---------- 3. flecha candidata: spans, naranja, is-sel y reduced-motion ---------- */
{
  const m = modeloConFlechas([]);
  D.mio = m; D.capa = 'ataque'; D.sel = 4; D.indSlot = 4; D.flechaMarca = null;
  D.prev = { tipo:'flecha', casilla:4, dir:'arriba' };
  const html = ctx.T.previewCapaHTML(m, false);
  assert.match(html, /<span class="fv-ov is-sel fv-flecha-candidata" data-fvprev-slot="4"/, 'la flecha candidata parpadea con el jugador (is-sel)');
  assert.match(html, /data-color="#FF8A3D"/, 'la candidata es naranja');
  assert.match(css, /\.fv-root \.fv-ov\.is-sel,[\s\S]{0,160}?\{animation:fv-ind-blink 1s steps\(1,end\) infinite;\}/, 'la candidata usa la misma animación');
  const reducido = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reducido, /\.fv-root \.fv-ov\.is-sel,[\s\S]{0,160}?\{animation:none;\}/, 'la candidata respeta prefers-reduced-motion');
}
/* ---------- 4. marcaje y posición en la previa de variante ---------- */
D.fuente = 'vivo';
{
  const m = model();
  D.mio = m;
  const variante = varianteDePrueba();
  D.prev = { tipo:'variante', puntos: ctx.T.fichasVariante(m, variante) };
  D.capa = 'pos';
  let html = ctx.T.capaInteriorHTML(m, false);
  assert.match(html, /fv-sig l-mid is-sel[^>]*left:34%;top:24%"[^>]*>MP/, 'la sigla propuesta ocupa el destino');
  D.capa = 'marcaje'; m.slots[4].mark = 2; m.slots[4].rival = 1;
  D.rival={slots:Array.from({length:11},(_,i)=>({x:5+i,y:2+i,pos:i===0?'PT':i===9?'DC':'CT'})),orden:Array.from({length:11},(_,i)=>i),names:[]};
  html = ctx.T.capaInteriorHTML(m, false);
  assert.match(html, /line data-slot="4" class="is-sel" x1="34" y1="24"/, 'extremo propio de la línea sigue la previa');
  assert.match(html, /fv-rdot ep-line-def[^>]*is-target|fv-rdot ep-line-def is-target/, 'el objetivo conserva color y realce');
  assert.match(html, /fv-rdot ep-line-def/,'el punto rival usa su línea posicional');
  D.capa = 'estado';
}
/* ---------- 5. barra del jugador FV52: Nombre … ‹ #dorsal [pos ▾] › ---------- */
D.prev=null; D.capa='estado'; D.sel=4; D.flechaMarca=null;
const card=ctx.T.posInfoHTML();
assert.ok(card.indexOf('fv-jugador-nombre')<card.indexOf('fv-jugador-prev'),'nombre va antes de ‹');
assert.ok(card.indexOf('fv-jugador-prev')<card.indexOf('fv-jugador-dorsal'),'‹ queda pegada a la izquierda del dorsal');
assert.ok(card.indexOf('fv-jugador-dorsal')<card.indexOf('fv-possel'),'el dorsal queda antes del selector de posición');
assert.ok(card.indexOf('fv-possel')<card.indexOf('fv-jugador-next'),'› va después del selector de posición');
assert.equal((card.match(/class="fv-jugador-paso /g)||[]).length,2,'las dos flechas de navegación existen separadas');
assert.doesNotMatch(card, /fv-jugador-nav/, 'sin contenedor que junte ‹ y ›');
assert.match(card, /<\/details><div class="fv-pos-lista"[\s\S]*<\/div><button type="button" class="fv-jugador-paso fv-jugador-next"/, '› al final, después de la lista');
assert.doesNotMatch(block('function individualHTML(', 'function lanzadoresHTML('),/fvIndSlot\(this\.value\)|fv-ind-jugador/,'se quitó el selector duplicado del jugador');
assert.match(css,/\.fv-root \.fv-pos-lista\{position:static;/,'opciones de posición ocupan flujo y no cubren cancha');
assert.doesNotMatch(css,/\.fv-root \.fv-pos-lista\{position:absolute;/,'la lista no se superpone ni queda detrás del pie fijo');
assert.doesNotMatch(css,/margin-right:78px/,'sin margen fijo para el dorsal');
assert.doesNotMatch(css,/\.fv-root \.fv-possel\[open\] summary\{position:absolute/,'sin summary absoluto al abrir posiciones');
assert.match(css,/\.fv-root \.fv-jugador-par\{display:inline-flex;align-items:center;gap:2px;flex:none;/, '‹ y dorsal agrupados sin separación extra');
assert.match(css,/\.fv-root \.fv-jugador-linea \.fv-jugador-dorsal\{[^}]*min-width:2\.4ch;[^}]*font-variant-numeric:tabular-nums;/, 'dorsal de ancho fijo de dos dígitos con cifras tabulares');
assert.match(css,/\.fv-root \.fv-jugador-nombre\{flex:1 1 auto;min-width:0;/, 'el nombre empuja las flechas a los extremos sin moverse');
assert.match(css,/\.fv-root \.fv-ov\.is-sel,[\s\S]{0,160}\.fv-mkline line\.is-sel\{animation:fv-ind-blink 1s steps\(1,end\) infinite;/,'flechas seleccionadas parpadean en fase con la selección');
assert.match(css,/\.fv-root \.fv-ficha-cerrar\{[^}]*border:0;[^}]*background:transparent;/,'X sin borde ni fondo permanente');
assert.match(css,/\.fv-root \.fv-ficha-cerrar:focus-visible\{[^}]*outline:2px solid/,'X conserva foco visible');
assert.match(css,/\.fv-root \.fv-rdot\.ep-line-att[^}]*border-color:#F5B17A/,'puntos atacantes rojos diferenciados');
assert.match(css,/\.fv-root \.fv-rdot\.ep-line-gk[^}]*border-color:#F2D24A/,'arquero rival con color propio distinto del rojo');
console.log('FV50/FV51 visual: previa por fuente, flechas, navegación, posiciones, X y colores OK');
