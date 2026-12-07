/* FV23 — pedidos en vivo: firma de la lectura, armado del documento y
   aprobación del admin con funciones inyectadas (sin navegador ni Firestore).

   node tools/test-pedidos-vivo.js
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const fuente = fs.readFileSync(path.join(RAIZ, 'tsc-src', 'js', 'pedidos-vivo.js'), 'utf8');
const PV = vm.runInNewContext(fuente + '\n;PEDIDOS_VIVO', { console: console, Date: Date, JSON: JSON });

/* Lectura del puente con la forma de /leer: { estado, equipos }. El local es
   el del presidente y el visitante existe para comprobar que la firma es por
   lado. */
function slotsBase(){
  return Array.from({ length: 11 }, (_, i) => ({
    casilla: i,
    indice: i,
    id: 20 + i,
    prof: i === 0 ? 1 : 10 + i,
    lat: i === 0 ? null : 20 + i * 2,
    pos: i === 0 ? 'PT' : 'CT',
    codigo: i === 0 ? 0 : 1,
    flechas: ['4'],
    act: 1,
    mark: 0,
    rival: null,
  }));
}
function lecturaBase(){
  const ids = Array.from({ length: 32 }, (_, i) => 20 + i);
  const orden = Array.from({ length: 32 }, (_, i) => i);
  return {
    estado: { partidoCargado: true, alineacionAbierta: true, minuto: 10 },
    equipos: [
      { lado: 'local', ids: ids.slice(), orden: orden.slice(), slots: slotsBase(), cabecera: { capitan: 21 } },
      { lado: 'visitante', ids: ids.map(v => v + 100), orden: orden.slice(), slots: slotsBase().map(s => ({ ...s, id: s.id + 100 })), cabecera: { capitan: 121 } },
    ],
  };
}

/* ---------- firmaBase ---------- */

const L = lecturaBase();
const firma = PV.firmaBase(L, 'local');
assert.match(firma, /^v1:[0-9a-f]{8}$/, 'la firma tiene versión y hash hex');
assert.equal(PV.firmaBase(lecturaBase(), 'local'), firma, 'es estable entre lecturas idénticas');
assert.notEqual(PV.firmaBase(lecturaBase(), 'visitante'), firma, 'cada lado tiene su firma');
assert.equal(PV.firmaBase({ ...lecturaBase(), estado: { minuto: 80 } }, 'local'), firma, 'el estado del partido no define la alineación');
assert.equal(PV.firmaBase(L.equipos, 'local'), firma, 'acepta un array de equipos');
assert.equal(PV.firmaBase(L.equipos[0], 'local'), firma, 'acepta un solo equipo');
assert.equal(PV.firmaBase(L, 'visitante'), PV.firmaBase(L.equipos[1], 'visitante'), 'acepta el equipo suelto con el mismo lado');
assert.equal(PV.firmaBase(L, 'ambos'), null, 'sin el lado no hay firma');
assert.equal(PV.firmaBase(null, 'local'), null, 'sin lectura no hay firma');

function cambiarLocal(fn){
  const l = lecturaBase();
  fn(l.equipos[0], l);
  return PV.firmaBase(l, 'local');
}
const cambioJugador = cambiarLocal(eq => { eq.slots[3].id = 99; eq.slots[3].indice = 30; });
assert.notEqual(cambioJugador, firma, 'cambiar el jugador de una casilla cambia la firma');
const cambioOrden = cambiarLocal(eq => { eq.orden[3] = 30; eq.orden[30] = 3; });
assert.notEqual(cambioOrden, firma, 'cambiar el orden del plantel cambia la firma');
const cambioLugar = cambiarLocal(eq => { eq.slots[5].prof = 30; });
assert.notEqual(cambioLugar, firma, 'mover una casilla en la cancha cambia la firma');
const cambioLateral = cambiarLocal(eq => { eq.slots[5].lat = 70; });
assert.notEqual(cambioLateral, firma, 'cambiar el lateral de una casilla cambia la firma');
const cambioFlechas = cambiarLocal(eq => { eq.slots[5].flechas = ['2', '4']; });
assert.notEqual(cambioFlechas, firma, 'cambiar las flechas de una casilla cambia la firma');
const cambioForma = cambiarLocal(eq => { delete eq.slots; eq.titulares = slotsBase().map(s => ({ ...s, act: 2 })); });
assert.notEqual(cambioForma, firma, 'detecta el cambio en la forma cruda (titulares)');

/* El contrato (slots con nombres de flechas) y la lectura cruda
   (titulares + campos con bits) del MISMO estado deben firmar igual: el
   presidente y el admin pueden leer por caminos distintos. */
function lecturaCruda(){
  const l = lecturaBase();
  const eq = l.equipos[0];
  const flechas = eq.slots.map(() => [0, 0, 0, 0, 1, 0, 0, 0, 0]);   // bit 4 = «arriba»
  return {
    equipos: [{
      lado: 'local',
      ids: eq.ids.slice(),
      orden: eq.orden.slice(),
      titulares: eq.slots.map(s => ({ casilla: s.casilla, indice: s.indice, id: s.id })),
      campos: {
        profundidad: eq.slots.map(s => s.prof),
        lateral: eq.slots.map(s => s.lat),
        posicion: eq.slots.map(s => s.codigo),
        flechasAtaque: flechas,
        actitudDefensiva: eq.slots.map(s => s.act),
        marcaje: eq.slots.map(s => s.mark),
        rivalMarcado: eq.slots.map(s => s.rival),
      },
    }],
  };
}
assert.equal(PV.firmaBase(lecturaCruda(), 'local'), firma, 'el contrato y la lectura cruda del mismo estado firman igual');
const crudoCambiado = lecturaCruda();
crudoCambiado.equipos[0].campos.actitudDefensiva[5] = 2;
assert.notEqual(PV.firmaBase(crudoCambiado, 'local'), firma, 'la forma cruda detecta el cambio de actitud');

/* ---------- armar ---------- */

const ahora = Date.now();
const doc = PV.armar({
  uid: 'pres5', teamId: 5, lado: 'local',
  ops: [{ op: 'mover', casilla: 1 }, { op: 'campo', nombre: 'profundidad', casilla: 2, valor: 30 }],
  salieron: [20, 21],
  resumen: ['Casilla 2: entra 20 por 21', 'Casilla 3: profundidad 30'],
  base: firma,
});
assert.equal(doc.uid, 'pres5');
assert.equal(doc.teamId, '5', 'teamId se guarda como texto (igual que en pedidos_pes5)');
assert.equal(doc.lado, 'local');
assert.equal(doc.estado, 'pendiente');
assert.equal(doc.ops.length, 2);
assert.deepEqual(JSON.parse(JSON.stringify(doc.salieron)), [20, 21]);
assert.equal(doc.resumen.length, 2);
assert.equal(doc.base, firma);
assert.ok(doc.venceEn >= ahora + PV.VENCE_MS - 1000 && doc.venceEn <= Date.now() + PV.VENCE_MS + 1000, 'vence a los 10 minutos');
assert.equal(PV.VENCE_MS, 600000, 'VENCE_MS es la constante única de 10 minutos (FV34)');
/* FV23B: la hora que manda es creadoEn (serverTimestamp) + VENCE_MS; el
   venceEn que escribe el cliente no decide nada. */
const creado = Date.now() - 30000;
assert.equal(PV.venceDe({ creadoEn: creado, venceEn: 1 }), creado + PV.VENCE_MS, 'venceDe sale de creadoEn, no de venceEn');
assert.equal(PV.restanteMs({ creadoEn: creado }, creado), PV.VENCE_MS, 'restanteMs = VENCE_MS al crearse');
assert.equal(PV.restanteMs({ creadoEn: creado }, creado + PV.VENCE_MS + 500), 0, 'restanteMs no baja de 0');
assert.equal(PV.restanteMs({ creadoEn: null }), null, 'sin hora del servidor no hay restante');
assert.equal(PV.venceDe({ creadoEn: null }), null, 'sin creadoEn no hay vencimiento calculable');
assert.equal(PV.haVencido({ creadoEn: creado }, creado + 1000), false, 'recién creado no venció');
assert.equal(PV.haVencido({ creadoEn: creado }, creado + PV.VENCE_MS + 1), true, 'a los 10 minutos venció');
assert.equal(PV.haVencido({ creadoEn: null }, Date.now()), false, 'sin hora del servidor no se afirma que venció');
assert.equal(PV.estadoTexto('pendiente'), 'Esperando a Luis');
assert.equal(PV.estadoTexto('enviado'), 'Enviado al juego');
assert.equal(PV.estadoTexto('rechazado'), 'Rechazado');
assert.equal(PV.estadoTexto('cancelado'), 'Cancelado');
assert.equal(PV.estadoTexto('vencido'), 'Vencido');
assert.equal(PV.estadoTexto('error'), 'Error');

const invalido = fn => assert.throws(fn, e => e && e.codigo === 'pedido_invalido', 'lanza pedido_invalido');
invalido(() => PV.armar({ ...doc, uid: '' }));
invalido(() => PV.armar({ ...doc, teamId: null }));
invalido(() => PV.armar({ ...doc, lado: 'ambos' }));
invalido(() => PV.armar({ ...doc, ops: [] }));
invalido(() => PV.armar({ ...doc, ops: 'x' }));
invalido(() => PV.armar({ ...doc, ops: Array.from({ length: 401 }, () => ({ op: 'mover', casilla: 1 })) }));
invalido(() => PV.armar({ ...doc, ops: [{ op: 'x', relleno: 'a'.repeat(3000) }] }));
invalido(() => PV.armar({ ...doc, salieron: 'x' }));
invalido(() => PV.armar({ ...doc, salieron: [1.5] }));
invalido(() => PV.armar({ ...doc, resumen: Array.from({ length: 61 }, () => 'x') }));
invalido(() => PV.armar({ ...doc, resumen: ['a'.repeat(201)] }));
invalido(() => PV.armar({ ...doc, base: '' }));

/* ---------- aprobar (funciones falsas) ---------- */

function pedido(over = {}){
  return {
    _id: 'pv1', uid: 'pres5', teamId: '5', lado: 'local',
    ops: [{ op: 'mover', casilla: 1 }], salieron: [20],
    resumen: ['Casilla 2'], base: firma,
    creadoEn: Date.now(), venceEn: Date.now() + 60000, estado: 'pendiente', ...over,
  };
}
function banco(){
  const estado = { marcados: [], lecturas: 0, aplicados: [] };
  return {
    estado: estado,
    marcar: async (id, est, extra) => { estado.marcados.push({ id: id, estado: est, extra: extra }); },
    leerActual: async () => { estado.lecturas++; return lecturaBase(); },
    aplicar: async (cuerpo) => { estado.aplicados.push(cuerpo); return { ok: true }; },
  };
}

(async () => {
  // Vencido: no se lee ni se aplica. La hora es la del servidor (creadoEn).
  {
    const b = banco();
    const r = await PV.aprobar(pedido({ creadoEn: Date.now() - PV.VENCE_MS - 1000 }), b);
    assert.equal(r.ok, false);
    assert.equal(r.estado, 'vencido');
    assert.equal(b.estado.lecturas, 0, 'un pedido vencido no se lee del juego');
    assert.equal(b.estado.aplicados.length, 0, 'un pedido vencido no se aplica');
    assert.equal(b.estado.marcados[0].estado, 'vencido');
  }
  // El venceEn del cliente no decide: futuro con creadoEn viejo → vencido.
  {
    const b = banco();
    const r = await PV.aprobar(pedido({ creadoEn: Date.now() - PV.VENCE_MS - 1000, venceEn: Date.now() + 3600000 }), b);
    assert.equal(r.ok, false);
    assert.equal(r.estado, 'vencido', 'un venceEn lejano del cliente no alarga el pedido');
    assert.equal(b.estado.aplicados.length, 0);
  }
  // Y al revés: venceEn pasado con creadoEn reciente → se aplica.
  {
    const b = banco();
    const r = await PV.aprobar(pedido({ creadoEn: Date.now(), venceEn: Date.now() - 3600000 }), b);
    assert.equal(r.ok, true, 'un venceEn viejo del cliente no acorta el pedido');
    assert.equal(r.estado, 'enviado');
  }
  // Sin hora del servidor no se puede aprobar.
  {
    const b = banco();
    const r = await PV.aprobar(pedido({ creadoEn: null }), b);
    assert.equal(r.ok, false);
    assert.equal(r.estado, 'error');
    assert.match(r.motivo, /hora del servidor/);
    assert.equal(b.estado.aplicados.length, 0);
  }
  // Base cambiada: no se aplica y queda en error con el texto acordado.
  {
    const b = banco();
    const otra = lecturaBase();
    otra.equipos[0].slots[4].id = 77;
    const baseVieja = PV.firmaBase(otra, 'local');
    const r = await PV.aprobar(pedido({ base: baseVieja }), b);
    assert.equal(r.ok, false);
    assert.equal(r.estado, 'error');
    assert.equal(r.motivo, 'La alineación cambió en el juego; vuelve a armar el pedido');
    assert.equal(b.estado.aplicados.length, 0, 'con la alineación cambiada no se aplica');
    assert.equal(b.estado.marcados[0].estado, 'error');
    assert.equal(b.estado.marcados[0].extra.resultado, r.motivo);
  }
  // Éxito: aplica con lado, ops y salieron, y marca enviado.
  {
    const b = banco();
    const p = pedido();
    const r = await PV.aprobar(p, b);
    assert.equal(r.ok, true);
    assert.equal(r.estado, 'enviado');
    assert.deepEqual(JSON.parse(JSON.stringify(b.estado.aplicados[0])), { lado: 'local', ops: p.ops, salieron: [20] });
    assert.equal(b.estado.marcados[0].estado, 'enviado');
  }
  // Error del puente: queda error con el detalle de los errores.
  {
    const b = banco();
    b.aplicar = async () => ({ ok: false, errores: ['La pantalla de alineación está cerrada'] });
    const r = await PV.aprobar(pedido(), b);
    assert.equal(r.ok, false);
    assert.equal(r.estado, 'error');
    assert.equal(r.motivo, 'La pantalla de alineación está cerrada');
    assert.equal(b.estado.marcados[0].estado, 'error');
  }
  // El puente lanza: también queda en error.
  {
    const b = banco();
    b.aplicar = async () => { throw new Error('sin conexión'); };
    const r = await PV.aprobar(pedido(), b);
    assert.equal(r.estado, 'error');
    assert.match(r.motivo, /sin conexión/);
    assert.equal(b.estado.marcados[0].estado, 'error');
  }
  // La lectura falla: no se aplica.
  {
    const b = banco();
    b.leerActual = async () => { throw new Error('juego cerrado'); };
    const r = await PV.aprobar(pedido(), b);
    assert.equal(r.estado, 'error');
    assert.match(r.motivo, /juego cerrado/);
    assert.equal(b.estado.aplicados.length, 0);
  }
  // Un pedido ya resuelto no se vuelve a aprobar.
  {
    const b = banco();
    const r = await PV.aprobar(pedido({ estado: 'enviado' }), b);
    assert.equal(r.ok, false);
    assert.equal(b.estado.lecturas, 0);
    assert.equal(b.estado.marcados.length, 0);
  }
  // Sin las funciones inyectadas, aprobar avisa.
  await assert.rejects(() => PV.aprobar(pedido(), {}), e => e && e.codigo === 'pedido_invalido');

  // El módulo se registra en index.html y la Tool lo vuelve a pedir al abrirse:
  // la segunda carga no puede redeclarar nada (revienta con const).
  {
    const ctx2 = vm.createContext({ console: console, Date: Date, JSON: JSON });
    vm.runInContext(fuente, ctx2);
    const primero = vm.runInContext('PEDIDOS_VIVO', ctx2);
    vm.runInContext(fuente, ctx2);
    const segundo = vm.runInContext('PEDIDOS_VIVO', ctx2);
    assert.equal(segundo, primero, 'la segunda carga conserva el mismo módulo');
    assert.equal(typeof segundo.firmaBase, 'function', 'sigue siendo utilizable');
  }

  console.log('test-pedidos-vivo: OK (firma, armado, hora del servidor y aprobación con funciones falsas)');
})().catch(e => { console.error(e); process.exit(1); });
