/* ============================================================
   ALINEACIÓN AUTO. (FV30) — la alineación automática propia de la web.

   Puro: sin DOM ni red. formacion-vivo.js lo usa para armar la vista previa
   («Acomodar titulares» y «Mejor once») y los cambios se envían como pedidos
   normales. Las reglas están pensadas para que el presidente las entienda:
   ver ALINEACION_AUTO.REGLAS (son el texto del panel «¿Cómo decide?»).

   Puntaje de un jugador en una casilla:
     Puntaje = Nivel en la posición × Aptitud + Estado + Banda

     - Nivel: promedio ponderado de las estadísticas que importan en esa casilla
       (PESOS). No es el promedio de todas las stats.
     - Aptitud: principal 1.00; posición habilitada (cubre la casilla) 0.96;
       posición afín 0.88; cualquier otra, 0 (no puede ir). Un arquero solo va
       al arco y nunca al campo.
     - Estado: roja +7, naranja +4, verde 0, azul −5, gris −9. Un lesionado
       (flecha ≥ 8) no entra nunca; la flecha de «vuelve de lesión» (5..7)
       cuenta como gris.
     - Fatiga: −0.5 punto cada 10 % de energía perdida sobre 100 (60 % → −2;
       81 % → −0.95). Sin dato, 0.
     - Banda (solo casillas de banda): lado o pie de la banda +2; lado «A» (los
       dos) 0; lado o pie contrario −5.

   Armado del once (mejorOnce): asignación óptima (Húngaro 11 × N). Los
   suplentes entran con ≥ MIN_CAMBIO puntos de ventaja y un intercambio entre
   titulares se hace con ≥ MIN_INTERCAMBIO. En empates se queda el que estaba.
   En partido solo entra alguien del banco (casillas 11–22), como máximo
   `cambiosRestantes`, y el que salió no vuelve.

   Contrato:
     modelo   = { orden: [índices de plantel por posición], siglas: [11 siglas
                 de las casillas 0–10], cond: [estado por índice de plantel],
                 fat: [energía 0–100 por índice de plantel, null si no hay],
                 enPartido, cambiosRestantes, salidos: [índices] }
     jugadores = { [índice de plantel]: { name, primaryPos, positions, stats,
                 side, foot } }   (sin entrada = sin datos: no se elige)
     opciones = { modo: 'acomodar' | 'mejor', nombre: (índice) => texto }
   Salida: { cambios: [...], orden: [orden final simulado], sinCambios }

   Cada cambio: { tipo: 'intercambio', casillaA, casillaB, esperado: {a, b},
     motivo } o { tipo: 'cambio', casilla, entra, sale, esperado: {a: sale},
     motivo }, con `antes` y `despues` (puntajes) para la vista previa.
   ============================================================ */
/* `var` + guarda: formacion-vivo.js puede volver a pedir el archivo al abrir
   la Tool (igual que vivo-estado.js) y la segunda carga conserva el mismo objeto. */
var ALINEACION_AUTO = (typeof ALINEACION_AUTO !== 'undefined' && ALINEACION_AUTO) || (function(){
'use strict';

/* Puntaje de quien no puede ir (o lesionado). Cualquier opción válida le gana. */
const NO_PUEDE = -1000;
/* Empate: se queda el que ya estaba en la casilla. */
const EPS_QUEDARSE = 0.001;
/* Mínimos de cambio: un suplente necesita ≥ 2 puntos sobre el titular; un
   intercambio entre titulares, ≥ 1 punto de mejora del total. */
const MIN_CAMBIO = 2;
const MIN_INTERCAMBIO = 1;
/* Estado: índice del estado del juego (0 = la mejor) -> puntos. Calibrado con
   lo medido en el juego: rojo ≈ +9 % de estadísticas, gris ≈ −12 %. */
const ESTADO_PUNTOS = [7, 4, 0, -5, -9];
const TEXTO_ESTADO = ['Excelente', 'Buena', 'Normal', 'Baja', 'Muy baja'];
/* Lado de la banda de cada casilla de banda: I = izquierda, D = derecha. */
const BANDA_DE = { DI: 'I', DLI: 'I', CIZ: 'I', EI: 'I', DD: 'D', DLD: 'D', CDR: 'D', ED: 'D' };

/* Estadísticas que importan en cada casilla y su peso (la clave es la del
   plantel: atk, def, equ, res, vm, ace, rsp, agi, pcd, vcd, ppc, vpc, ppl, vpl,
   pre, pot, ted, psf, efe, cab, sal, tec, agr). */
const PESOS = {
  PT:  { def: 3, rsp: 3, agi: 2, equ: 1, sal: 1 },
  CT:  { def: 3, cab: 2, sal: 2, equ: 1, rsp: 1, vm: 1 },
  LIB: { def: 3, cab: 2, sal: 2, equ: 1, rsp: 1, vm: 1 },
  DI:  { def: 2, vm: 2, ace: 1, res: 1, ppc: 1, efe: 1 },
  DD:  { def: 2, vm: 2, ace: 1, res: 1, ppc: 1, efe: 1 },
  DLI: { def: 2, vm: 2, ace: 1, res: 1, ppc: 1, efe: 1 },
  DLD: { def: 2, vm: 2, ace: 1, res: 1, ppc: 1, efe: 1 },
  CCD: { def: 3, res: 1, ppc: 1, equ: 1, rsp: 1 },
  CC:  { ppc: 2, ppl: 1, res: 1, tec: 1, def: 1, vpc: 1 },
  CIZ: { vm: 2, ace: 1, pcd: 1, efe: 1, res: 1 },
  CDR: { vm: 2, ace: 1, pcd: 1, efe: 1, res: 1 },
  MP:  { ppc: 2, pcd: 2, tec: 2, agi: 1, pre: 1 },
  EI:  { vm: 2, ace: 2, agi: 1, pcd: 2, efe: 1 },
  ED:  { vm: 2, ace: 2, agi: 1, pcd: 2, efe: 1 },
  SD:  { atk: 2, pcd: 1, pre: 1, agi: 1, tec: 1 },
  DC:  { atk: 3, pre: 2, ted: 2, cab: 1, pot: 1 },
};
/* Arquero que trae la habilidad de portero (sec.gk, 1–99): el nivel en PT
   pesa más esa habilidad. Sin ella, PESOS.PT. */
const PESOS_PT_GK = { gk: 4, rsp: 2, def: 2, agi: 1, sal: 1 };
/* Nombres de las estadísticas para los motivos. */
const NOMBRE_STAT = {
  atk: 'Ataque', def: 'Defensa', equ: 'Equilibrio', res: 'Resistencia', vm: 'Vel. máx',
  ace: 'Aceleración', rsp: 'Respuesta', agi: 'Agilidad', pcd: 'Prec. conducción',
  vcd: 'Vel. conducción', ppc: 'Prec. pase corto', vpc: 'Vel. pase corto', ppl: 'Prec. pase largo',
  vpl: 'Vel. pase largo', pre: 'Precisión', pot: 'Potencia', ted: 'Téc. de disparo', psf: 'Prec. saq. falta',
  efe: 'Efecto', cab: 'Cabezazo', sal: 'Salto', tec: 'Técnica', agr: 'Agresividad',
};
/* Posición principal del juego que cubre cada casilla (la de mejor aptitud). */
const PRINCIPAL = {
  PT: 'GK', CT: 'CB', LIB: 'CWP', DI: 'SB', DD: 'SB', DLI: 'WB', DLD: 'WB', CCD: 'DMF',
  CC: 'CMF', CIZ: 'SMF', CDR: 'SMF', MP: 'AMF', EI: 'WG', ED: 'WG', SD: 'SS', DC: 'CF',
};
/* Posiciones habilitadas que cubren la casilla (aptitud 0.96). Mismas siglas que
   POSICIONES_CASILLA (mejoras-cambio.js); lo que allí figura y no está acá como
   cobertura es afín (AFIN). El test lo verifica. */
const COBERTURA = {
  PT: ['GK'], CT: ['CB'], LIB: ['CWP'], DI: ['SB', 'WB'], DD: ['SB', 'WB'], DLI: ['WB', 'SB', 'SMF'],
  DLD: ['WB', 'SB', 'SMF'], CCD: ['DMF'], CC: ['CMF'], CIZ: ['SMF', 'AMF'], CDR: ['SMF', 'AMF'],
  MP: ['AMF', 'SMF', 'CMF'], EI: ['WG', 'SS'], ED: ['WG', 'SS'], SD: ['SS'], DC: ['CF'],
};
/* Posiciones afines (aptitud 0.88): MP↔SD, VOL↔EX, CT↔LIB, CC↔CCD, DC↔SD. */
const AFIN = {
  PT: [], CT: ['CWP'], LIB: ['CB'], DI: [], DD: [], DLI: [], DLD: [],
  CCD: ['CMF'], CC: ['DMF'], CIZ: ['WG'], CDR: ['WG'], MP: ['SS'], EI: ['SMF'], ED: ['SMF'],
  SD: ['AMF', 'CF'], DC: ['SS'],
};
/* Textos del panel «¿Cómo decide?» (en lenguaje de presidente). */
const REGLAS = [
  'Qué tan bueno es en cada puesto: se miran solo las estadísticas que importan en esa posición. Un central vale por defensa, cabezazo y salto; un delantero, por ataque, precisión y técnica de disparo. No se usa el promedio de todo.',
  'Puede ir según su posición: principal 100 %, posición habilitada 96 %, posición afín 88 %. Lo demás no puede ir. El arquero solo juega de arquero y un arquero nunca va al campo.',
  'Estado y banda: el estado es el del partido en vivo (por eso esto solo funciona en la formación en vivo): roja +7, naranja +4, verde 0, azul −5, gris −9. Una flecha de vuelta de lesión cuenta como gris (5..8); un lesionado (9..11 o ≥ 12) nunca entra. La fatiga acumulada resta 0.5 punto cada 10 % de energía perdida (81 % → −0.95; 60 % → −2). En una banda, si el lado o el pie es el de esa banda suma 2; si es el contrario resta 5.',
  'Cuándo cambia: un suplente entra solo si supera al titular por 2 puntos o más, y dos titulares se intercambian solo si el total mejora 1 punto o más. Con el partido empezado solo entra alguien del banco, hasta los cambios que quedan, y el que salió no vuelve. En un empate se queda el que estaba.',
];

function num(v){ const n = Number(v); return v == null || v === '' || !isFinite(n) ? null : n; }

/* Conjunto de posiciones que tiene el jugador: la principal y las marcadas. */
function posicionesDe(j){
  const s = new Set();
  if (j && j.primaryPos) s.add(j.primaryPos);
  const marcadas = (j && j.positions) || {};
  Object.keys(marcadas).forEach(function(k){ if (marcadas[k]) s.add(k); });
  return s;
}

/* Aptitud de un jugador para una casilla (1, 0.96, 0.88 o 0). */
function aptitud(j, sigla){
  if (!j || !PRINCIPAL[sigla]) return 0;
  const pri = j.primaryPos || null;
  const pos = posicionesDe(j);
  if (sigla === 'PT') return pri === 'GK' ? 1 : (pos.has('GK') ? 0.96 : 0);
  if (pri === 'GK') return 0;
  if (pri === PRINCIPAL[sigla]) return 1;
  if (COBERTURA[sigla].some(function(c){ return pos.has(c); })) return 0.96;
  if (AFIN[sigla].some(function(c){ return pos.has(c); })) return 0.88;
  return 0;
}

/* Nivel en la posición: promedio ponderado de las stats de PESOS[sigla]. */
function hayGk(j){
  const g = num(j && j.sec && j.sec.gk);
  return g != null && g > 0;
}
function pesosDe(j, sigla){
  if (sigla === 'PT' && hayGk(j)) return PESOS_PT_GK;
  return PESOS[sigla] || {};
}
/* Valor de una estadística del plantel (gk sale de `sec`). */
function valorDe(j, k){
  if (!j) return null;
  return k === 'gk' ? num((j.sec || {}).gk) : num((j.stats || {})[k]);
}
function nivelEn(j, sigla){
  const pesos = pesosDe(j, sigla);
  let suma = 0, total = 0;
  Object.keys(pesos).forEach(function(k){
    const v = valorDe(j, k);
    suma += pesos[k] * (v == null ? 0 : v);
    total += pesos[k];
  });
  return total ? suma / total : 0;
}

function lesionado(cond){ const n = num(cond); return n != null && n >= 8 && n !== 8; }
function estadoPuntos(cond){
  const n = num(cond);
  if (n == null || n < 0) return 0;
  if (n === 8) return ESTADO_PUNTOS[4];   // vuelve de lesión (diagonal) = gris
  if (n >= 5) return n >= 8 ? 0 : ESTADO_PUNTOS[4];   // 5..7 vuelve de lesión = gris
  return ESTADO_PUNTOS[n];
}
/* FV35/FV47: fatiga acumulada (100 = fresco). −0.5 punto cada 10 % perdido;
   sin dato, 0. 60 → −2, 81 → −0.95, 30 → −3.5. */
function fatigaPuntos(f){
  const n = num(f);
  if (n == null) return 0;
  const v = Math.max(0, Math.min(100, n));
  return v >= 100 ? 0 : -Math.round((100 - v) * 5) / 100;
}
/* Banda: +2 si el lado o el pie es el de la banda, 0 si el lado es «A» (los dos),
   −5 si son los contrarios. Solo en casillas de banda. */
function bandaPuntos(j, sigla){
  const banda = BANDA_DE[sigla];
  if (!banda || !j) return 0;
  const lado = j.side || null;
  if (lado === 'A') return 0;
  const pie = j.foot ? (/^izq/i.test(String(j.foot)) ? 'I' : 'D') : null;
  if (lado === banda || pie === banda) return 2;
  if (lado || pie) return -5;
  return 0;
}

/* Desglose del puntaje de un jugador en una casilla. */
function desglose(j, sigla, cond, fat){
  if (lesionado(cond) || !j) return { nivel: 0, apt: 0, estado: 0, fatiga: 0, banda: 0, total: NO_PUEDE };
  const apt = aptitud(j, sigla);
  if (!apt) return { nivel: 0, apt: 0, estado: 0, fatiga: 0, banda: 0, total: NO_PUEDE };
  const nivel = nivelEn(j, sigla);
  const estado = estadoPuntos(cond);
  const fatiga = fatigaPuntos(fat);
  const banda = bandaPuntos(j, sigla);
  return { nivel: nivel, apt: apt, estado: estado, fatiga: fatiga, banda: banda, total: nivel * apt + estado + fatiga + banda };
}
function puntaje(j, sigla, cond, fat){ return desglose(j, sigla, cond, fat).total; }

/* Asignación de costo mínimo (Húngaro, n filas ≤ m columnas). Devuelve, para
   cada fila, la columna asignada. coste[i][j] es el costo de la fila i en la
   columna j. */
function asignacionOptima(coste, n, m){
  const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0), via = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++){
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(Infinity);
    const usado = new Array(m + 1).fill(false);
    do {
      usado[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++){
        if (usado[j]) continue;
        const cur = coste[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]){ minv[j] = cur; via[j] = j0; }
        if (minv[j] < delta){ delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++){
        if (usado[j]){ u[p[j]] += delta; v[j] -= delta; }
        else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = via[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const col = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) col[p[j] - 1] = j - 1;
  return col;
}

function f1(x){ return (Math.round(x * 10) / 10).toFixed(1); }
/* Lado de la banda que coincide con el pie del jugador (null si no hay dato). */
function bandaDelPie(j){
  if (!j || !j.foot) return null;
  return /^izq/i.test(String(j.foot)) ? 'I' : 'D';
}
function pieTexto(j){ return bandaDelPie(j) === 'I' ? 'zurdo' : 'diestro'; }
function nombreBanda(banda){ return banda === 'I' ? 'izquierda' : 'derecha'; }

/* Nombres de cada estadística en el encabezado («Mejora la defensa: +3.2»). */
const ETIQUETA_GRUPO = {
  atk: 'el ataque', def: 'la defensa', equ: 'el equilibrio', res: 'la resistencia',
  vm: 'la velocidad', ace: 'la aceleración', rsp: 'la respuesta', agi: 'la agilidad',
  pcd: 'el control de balón', vcd: 'el control de balón', efe: 'el control de balón',
  ppc: 'el pase', vpc: 'el pase', ppl: 'el pase', vpl: 'el pase', tec: 'la técnica',
  pre: 'el ataque', pot: 'el ataque', ted: 'el tiro', psf: 'los tiros libres',
  cab: 'el juego aéreo', sal: 'el juego aéreo', agr: 'la agresividad', gk: 'las atajadas',
  estado: 'el estado físico', fatiga: 'la energía', banda: 'la banda',
};

/* Razones de un jugador que entra en lugar de otro, en lenguaje llano. */
function razonesDeEntrada(jN, sigla, dN, dO, fN, fO){
  const r = [];
  if (dN.estado - dO.estado >= 3) r.push('tiene mejor estado (flecha roja)');
  if (fN != null && fO != null && dN.fatiga - dO.fatiga >= 1){
    r.push('más fresco (' + fN + ' % vs ' + fO + ' %)');
  }
  if (dO.banda < 0){
    const banda = BANDA_DE[sigla];
    if (jN && jN.side === 'A') r.push('juega con las dos piernas');
    else if (dN.banda > 0){
      r.push(bandaDelPie(jN) === banda
        ? 'es ' + pieTexto(jN) + ' en la banda ' + nombreBanda(banda)
        : 'juega por la banda ' + nombreBanda(banda));
    }
  }
  return r;
}

/* Explica un grupo de cambios en lenguaje llano: una cabecera corta y una línea
   por cada jugador que se mueve (quien entra o cambia de casilla, y quien va al
   banco). `previo` es el once antes del grupo; `sim`, después.
   El total es la diferencia real del puntaje en las casillas donde el titular
   anterior sí podía jugar (sin centinelas). Si alguien no podía jugar en su
   casilla, la línea lo dice con palabras y la cabecera no lleva número. */
function explicarGrupo(nombreFn, jugOf, previo, sim, sig, cond, fat){
  const cambiadas = [];
  for (let p = 0; p <= 10; p++) if (sim[p] !== previo[p]) cambiadas.push(p);
  const lineas = [];
  const aporte = {};
  const sumar = function(k, v){ aporte[k] = (aporte[k] || 0) + v; };
  let total = 0, forzado = false, antes = 0, despues = 0;
  cambiadas.forEach(function(p){
    const nuevo = sim[p], viejo = previo[p], sg = sig[p];
    const jN = jugOf(nuevo), jO = jugOf(viejo);
    const fN = fat ? num(fat[nuevo]) : null, fO = fat ? num(fat[viejo]) : null;
    const dN = desglose(jN, sg, cond[nuevo], fN), dO = desglose(jO, sg, cond[viejo], fO);
    const okN = dN.total > NO_PUEDE, okO = dO.total > NO_PUEDE;
    const venia = previo.indexOf(nuevo) > 10;
    const nN = nombreFn(nuevo), nO = nombreFn(viejo);
    let cab = (venia ? 'Entra **' + nN + '** a ' : '**' + nN + '** pasa a ') + sg;
    if (okN && okO){
      total += dN.total - dO.total;
      antes += dO.total; despues += dN.total;
      cab += ' (' + f1(dN.total) + ' vs ' + f1(dO.total) + ' de **' + nO + '**)';
      const r = razonesDeEntrada(jN, sg, dN, dO, fN, fO);
      lineas.push(cab + (r.length ? ', porque ' + r.join(' y ') : '') + '.');
      const pesos = pesosDe(jN, sg);
      const W = Object.keys(pesos).reduce(function(t, k){ return t + pesos[k]; }, 0) || 1;
      Object.keys(pesos).forEach(function(k){
        const a = valorDe(jN, k), b = valorDe(jO, k);
        if (a != null && b != null) sumar(k, (pesos[k] / W) * (a - b));
      });
      sumar('estado', dN.estado - dO.estado);
      sumar('fatiga', dN.fatiga - dO.fatiga);
      sumar('banda', dN.banda - dO.banda);
    } else {
      forzado = true;
      if (okN) cab += ' (' + f1(dN.total) + ')';
      const razon = lesionado(cond[viejo])
        ? '**' + nO + '** está lesionado'
        : '**' + nO + '** no juega de ' + sg;
      lineas.push(cab + '. ' + razon + '.');
    }
  });
  // Quien sale del once y va al banco: cada uno, sin excepciones.
  const alBanco = [];
  cambiadas.forEach(function(p){
    const viejo = previo[p];
    if (sim.indexOf(viejo) > 10 && alBanco.indexOf(viejo) < 0) alBanco.push(viejo);
  });
  alBanco.forEach(function(i){ lineas.push('**' + nombreFn(i) + '** va al banco.'); });
  // Encabezado: el aporte más grande. Si alguien no podía ir, la cabecera lo dice.
  let mejor = null, mv = 0;
  Object.keys(aporte).forEach(function(k){ if (aporte[k] > mv + 1e-9){ mv = aporte[k]; mejor = k; } });
  const cabecera = forzado
    ? 'Pone a cada uno en su puesto'
    : 'Mejora ' + (ETIQUETA_GRUPO[mejor] || 'el once') + ': ' + (total > 0 ? '+' : '') + f1(total);
  return {
    cabecera: cabecera,
    lineas: lineas,
    total: total,
    forzado: forzado,
    antes: { total: antes },
    despues: { total: despues },
    casillas: cambiadas,
    motivo: [cabecera].concat(lineas).join(' '),
  };
}

/* Aplica los pasos de un cambio sobre un once (copia). Un intercambio cambia
   dos casillas; un cambio, la casilla y el que entra (que está en el banco). */
function aplicarOps(orden, ops){
  const s = orden.slice();
  (ops || []).forEach(function(o){
    const a = o.tipo === 'intercambio' ? o.casillaA : o.casilla;
    const b = o.tipo === 'intercambio' ? o.casillaB : s.indexOf(o.entra);
    if (b == null || b < 0) return;
    const t = s[a]; s[a] = s[b]; s[b] = t;
  });
  return s;
}


/* Armado del once. Ver la cabecera del archivo. */
function mejorOnce(modelo, jugadores, opciones){
  const modo = opciones && opciones.modo === 'acomodar' ? 'acomodar' : 'mejor';
  const nombreFn = (opciones && typeof opciones.nombre === 'function') ? opciones.nombre : function(i){ return 'Jugador ' + (i + 1); };
  const orden = modelo.orden.slice();
  const sig = modelo.siglas || [];
  const cond = modelo.cond || [];
  const fat = modelo.fat || [];
  const enPartido = !!modelo.enPartido;
  const topeCambios = enPartido ? Math.max(0, num(modelo.cambiosRestantes) || 0) : Infinity;
  const salieron = new Set(modelo.salidos || []);
  const jug = function(i){ return (jugadores && jugadores[i]) ? Object.assign({ indice: i }, jugadores[i]) : null; };
  const sinCambios = { cambios: [], orden: orden, sinCambios: true };

  /* Candidatos: los titulares (acomodar) o titulares + suplentes 11–22. Un
     jugador sin datos, o que ya salió en el partido, no entra. */
  const limite = modo === 'acomodar' ? 11 : 23;
  const pool = [];
  for (let c = 0; c < limite; c++){
    const i = orden[c];
    if (i == null || !jugadores || !jugadores[i]) continue;
    if (enPartido && salieron.has(i)) continue;
    pool.push(i);
  }
  if (pool.length < 11 || sig.length < 11) return sinCambios;

  /* 1) Once ideal: asignación de costo mínimo (Húngaro) con los candidatos. */
  const coste = [];
  for (let r = 0; r < 11; r++){
    const fila = [];
    for (let j = 0; j < pool.length; j++){
      const i = pool[j];
      let s = puntaje(jug(i), sig[r], cond[i], fat[i]);
      if (i === orden[r]) s += EPS_QUEDARSE;
      fila.push(-s);
    }
    coste.push(fila);
  }
  const col = asignacionOptima(coste, 11, pool.length);
  const destino = col.map(function(j){ return pool[j]; });

  /* 2) Pasos de intercambio hasta llegar al once ideal (cada paso es un
     intercambio de dos posiciones, igual que el juego). */
  const estado = orden.slice();
  const pasos = [];
  for (let r = 0; r < 11; r++){
    const want = destino[r];
    if (estado[r] === want || want == null) continue;
    const k = estado.indexOf(want);
    if (k < 0) continue;
    pasos.push({ r: r, k: k });
    const t = estado[r]; estado[r] = estado[k]; estado[k] = t;
  }

  /* 3) Grupos: pasos que comparten posiciones forman una cadena. Cada cadena se
     acepta o se descarta entera (si una pieza no mejora sola, puede ser parte
     de una mejora mayor). Las cadenas son disjuntas: no se pisan entre sí. */
  const padre = new Map();
  const raiz = function(p){ let q = p; while (padre.get(q) !== q) q = padre.get(q); return q; };
  pasos.forEach(function(s){
    [s.r, s.k].forEach(function(p){ if (!padre.has(p)) padre.set(p, p); });
    const a = raiz(s.r), b = raiz(s.k);
    if (a !== b) padre.set(a, b);
  });
  const grupos = new Map();
  pasos.forEach(function(s){
    const g = raiz(s.r);
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(s);
  });

  const cambios = [];
  let usados = 0;
  grupos.forEach(function(pasosGrupo){
    const sim = orden.slice();
    const tocadas = new Set();
    pasosGrupo.forEach(function(s){
      tocadas.add(s.r); tocadas.add(s.k);
      const t = sim[s.r]; sim[s.r] = sim[s.k]; sim[s.k] = t;
    });
    // Titulares que cambian de jugador y los jugadores que entran desde el banco.
    const titularesCambian = [];
    const entran = [];
    tocadas.forEach(function(p){
      if (p > 10) return;
      if (sim[p] === orden[p]) return;
      titularesCambian.push(p);
      if (orden.indexOf(sim[p]) > 10) entran.push(sim[p]);
    });
    if (!titularesCambian.length) return;
    // La decisión usa la ganancia completa (un titular que no podía ir cuenta
    // como arreglo); lo que se muestra sale de explicarGrupo (sin centinelas).
    let ganancia = 0;
    titularesCambian.forEach(function(p){
      const dv = puntaje(jug(sim[p]), sig[p], cond[sim[p]], fat[sim[p]]);
      const av = puntaje(jug(orden[p]), sig[p], cond[orden[p]], fat[orden[p]]);
      ganancia += dv - av;
    });
    const minimo = entran.length ? MIN_CAMBIO : MIN_INTERCAMBIO;
    if (!(ganancia >= minimo)) return;
    if (enPartido){
      // Con el partido empezado: solo entra del banco, con el tope de cambios; el
      // que salió no vuelve; y un cambio no se mezcla con otros pasos en la cadena.
      if (entran.length && pasosGrupo.length > 1) return;
      if (usados + entran.length > topeCambios) return;
      if (entran.some(function(i){ return salieron.has(i); })) return;
    }
    // Aceptar: la cadena se traduce en intercambios y cambios, en orden.
    const previo = orden.slice();
    const ops = [];
    pasosGrupo.forEach(function(s){
      const a = orden[s.r], b = orden[s.k];
      if (s.k <= 10) ops.push({ tipo: 'intercambio', casillaA: s.r, casillaB: s.k, esperado: { a: a, b: b } });
      else ops.push({ tipo: 'cambio', casilla: s.r, entra: b, sale: a, esperado: { a: a } });
      orden[s.r] = b; orden[s.k] = a;
      if (s.k > 10 && enPartido){ salieron.add(a); usados++; }
    });
    const exp = explicarGrupo(nombreFn, jug, previo, sim, sig, cond, fat);
    cambios.push({
      tipo: ops.length === 1 ? ops[0].tipo : 'cadena',
      ops: ops,
      antes: exp.antes, despues: exp.despues,
      total: exp.total, forzado: exp.forzado,
      cabecera: exp.cabecera, lineas: exp.lineas, motivo: exp.motivo,
      casillas: exp.casillas,
    });
  });
  return { cambios: cambios, orden: orden, sinCambios: cambios.length === 0 };
}

return {
  NO_PUEDE: NO_PUEDE,
  MIN_CAMBIO: MIN_CAMBIO,
  MIN_INTERCAMBIO: MIN_INTERCAMBIO,
  PESOS: PESOS,
  PRINCIPAL: PRINCIPAL,
  COBERTURA: COBERTURA,
  AFIN: AFIN,
  BANDA_DE: BANDA_DE,
  REGLAS: REGLAS,
  PESOS_PT_GK: PESOS_PT_GK,
  aptitud: aptitud,
  nivelEn: nivelEn,
  hayGk: hayGk,
  lesionado: lesionado,
  estadoPuntos: estadoPuntos,
  fatigaPuntos: fatigaPuntos,
  aplicarOps: aplicarOps,
  explicarGrupo: explicarGrupo,
  desglose: desglose,
  puntaje: puntaje,
  asignacionOptima: asignacionOptima,
  mejorOnce: mejorOnce,
};
})();
