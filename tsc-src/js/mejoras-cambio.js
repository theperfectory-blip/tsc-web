/* ============================================================
   Comparar antes de cambiar — componente aparte (slice CMP2).

   Dos vistas, las dos EN LÍNEA (sin position:fixed, sin hoja, sin
   panel lateral y sin velo): la página simplemente se alarga.
     htmlPanel(sale, entra, opts)  comparación en dos mitades: SALE / ENTRA en rojo y verde por defecto;
     con opts.modo = 'intercambio' y opts.pasaA = { sale, entra } dice PASA A <posición>, en dorado
                             (izquierda = sale, roja; derecha = entra,
                             verde), con todos los datos del editor.
     htmlFicha(jugador, { rol })  ficha de un solo jugador, con las MISMAS
                             piezas que la comparación (barras a todo el
                             ancho, valor a la derecha) y el color del rol:
                             'sale' (titular, rojo) o 'entra' (banca o
                             reserva, verde).

   No toca el DOM ni Firestore: solo calcula y arma HTML. Lo conecta la
   página (mejoras-page.js) dentro de #ep-form-stats, debajo de la banca
   y las reservas.

   Se expone:
     window.MEJORAS_CAMBIO = { promedio, delta, htmlDelta, htmlFicha, htmlPanel }

   Forma del jugador (la MISMA que usa js/mejoras-page.js para la formación:
   la que arman mkPlayer() y PES5_PLANTILLA.jugadorParaEditor()). Se leen:
     name, dorsal, tag, primaryPos
     stats       { atk,def,equ,res,vm,ace,rsp,agi,pcd,vcd,ppc,vpc,ppl,vpl,
                   pre,pot,ted,psf,efe,cab,sal,tec,agr }  — 23 atributos 0–99
     sec         { ment,cons,gk,teq,cond,wff,wfa,inj }    — secundarios;
                   ment/gk/teq son 1–99; cons/cond/wff/wfa son 1–8; inj es
                   una letra (C/B/A)
     positions   { CF:true, SS:false, …, GK:false }       — posiciones marcadas
     abilities   { dribbling:true, …, longThrow:false }   — habilidades que tiene
     height, age, foot                                    — si están en los datos

   Las listas de nombres (estadísticas, posiciones y habilidades) replican
   las de js/mejoras-page.js (MAIN_STATS, SEC_NEW, POSITIONS y ALL_ABILITIES)
   porque ese archivo va en IIFE y no las exporta. Si allá cambia un nombre,
   hay que cambiarlo también acá.
   ============================================================ */
window.MEJORAS_CAMBIO = (function(){
'use strict';

/* Atributos principales, en el orden del editor. `d` es la descripción
   oficial del juego, copiada de MAIN_STATS (js/mejoras-page.js). */
const PRINCIPALES = [
  { k:'atk', n:'Ataque', l:'Ataque',              src:'stats', d:'Un valor mas alto favorece las posiciones atacantes.' },
  { k:'def', n:'Defensa', l:'Defensa',             src:'stats', d:'Un valor mas alto favorece las posiciones defensivas.' },
  { k:'equ', n:'Equilibrio', l:'Equilibrio',          src:'stats', d:'Indica la resistencia de un jugador ante las cargas del contrario.' },
  { k:'res', n:'Resistencia', l:'Resistencia',         src:'stats', d:'Si este valor es menor que 1/2, la velocidad y carreras pierden intensidad.' },
  { k:'vm', n:'Velocidad máxima', l:'Vel. máxima',         src:'stats', d:'Un valor mas alto aumenta la velocidad de carrera.' },
  { k:'ace', n:'Aceleración', l:'Aceleración',         src:'stats', d:'Rapidez con la que el jugador alcanza su velocidad maxima.' },
  { k:'rsp', n:'Respuesta', l:'Respuesta',           src:'stats', d:'Un valor mas alto aumenta la sensibilidad hacia balones sueltos y altos.' },
  { k:'agi', n:'Agilidad', l:'Agilidad',            src:'stats', d:'Cuanto mas alto sea este valor, mayor sera la agilidad del jugador.' },
  { k:'pcd', n:'Precisión conducción', l:'Prec. conducción',    src:'stats', d:'Mejora la capacidad de posesion del balon del jugador al regatear.' },
  { k:'vcd', n:'Velocidad conducción', l:'Vel. conducción',     src:'stats', d:'Reduce la diferencia en velocidad entre movimiento normal y regate.' },
  { k:'ppc', n:'Precisión pase corto', l:'Prec. p.c.',          src:'stats', d:'Aumenta la precision y el exito en pases ras del suelo.' },
  { k:'vpc', n:'Velocidad pase corto', l:'Vel. p.c.',           src:'stats', d:'Reduce la posibilidad de que el contrario intercepte el pase corto.' },
  { k:'ppl', n:'Precisión pase largo', l:'Prec. p.l.',          src:'stats', d:'Aumenta la precision y el exito del pase largo.' },
  { k:'vpl', n:'Velocidad pase largo', l:'Vel. p.l.',           src:'stats', d:'Aumenta la velocidad del pase largo y centros.' },
  { k:'pre', n:'Precisión', l:'Precisión',           src:'stats', d:'Un valor mas alto aumenta la precision ante el gol.' },
  { k:'pot', n:'Potencia', l:'Potencia',            src:'stats', d:'Aumenta la potencia del disparo.' },
  { k:'ted', n:'Técnica de disparo', l:'Tec. disp',           src:'stats', d:'Efectivo al tirar a la porteria desde posiciones dificiles.' },
  { k:'psf', n:'Precisión saque de falta', l:'Prec. saq. fta.',     src:'stats', d:'Configura los niveles de precision de los saques de falta.' },
  { k:'efe', n:'Efecto', l:'Efecto',              src:'stats', d:'Un valor mas alto aumenta el efecto curvado de la trayectoria del balon.' },
  { k:'cab', n:'Cabezazo', l:'Cabezazo',            src:'stats', d:'Determina la capacidad de juego aereo del jugador.' },
  { k:'sal', n:'Salto', l:'Salto',               src:'stats', d:'Determina la altura de salto del jugador.' },
  { k:'tec', n:'Técnica', l:'Técnica',             src:'stats', d:'Valores bajos tienden a botar la pelota al atraparla, perdiendo tiempo.' },
  { k:'agr', n:'Agresividad', l:'Agresividad',         src:'stats', d:'Un valor mas alto aumenta la actitud atacante del jugador.' },
];

/* Secundarios del editor (SEC_NEW): los tres de escala 99 y los cuatro
   parámetros 1–8 (regularidad, estabilidad y pie malo), más la resistencia
   a lesiones (letra A/B/C). «max» fija la escala de la barra y del resaltado.
   `d` es la descripción oficial de SEC_NEW (js/mejoras-page.js). */
const SECUNDARIOS = [
  { k:'ment', n:'Mentalidad', l:'Mentalidad',              src:'sec', max:99, d:'A mas alto, menor efecto de la fatiga; mejora cuando el equipo pierde.' },
  { k:'cons', n:'Regularidad en el juego', l:'Regularidad en el juego', src:'sec', max:8, d:'Cuanto mas alto, mayor consistencia del jugador.' },
  { k:'gk', n:'Cualidades de portero', l:'Cualidades de portero',   src:'sec', max:99, d:'Nivel general de las cualidades de guardameta.' },
  { k:'teq', n:'Trabajo en equipo', l:'Trabajo en equipo',       src:'sec', max:99, d:'Un valor mas alto aumenta las posibilidades de exito del pase.' },
  { k:'cond', n:'Estabilidad', l:'Estabilidad',             src:'sec', max:8, d:'Mantiene mejor su condicion jugando partidos consecutivos.' },
  { k:'wff', n:'Frecuencia pie malo', l:'Frec. pie malo',          src:'sec', max:8, d:'Determina cada cuanto usa la pierna no dominante.' },
  { k:'wfa', n:'Precisión pie malo', l:'Prec. pie malo',          src:'sec', max:8, d:'Determina la precision con la pierna no dominante.' },
  { k:'inj', n:'Resistencia a lesiones', l:'Res. lesión',             src:'sec', max:'inj', d:'Determina la resistencia del jugador a sufrir lesiones.' },
];

/* Atributos que entran en el promedio: los 23 principales + ment/gk/teq.
   Los de escala 1–8 y la resistencia a lesiones quedan fuera porque no se
   pueden comparar en la misma escala. */
const ATRIBUTOS = PRINCIPALES.concat(SECUNDARIOS.filter(s => s.max === 99));

/* Posiciones del juego, en el orden de la página «Posiciones» del editor.
   «linea» decide el color del chip: portero amarillo, defensa azul,
   mediocampo verde, ataque rojo. */
/* FV28: `k` es la clave interna del editor (los datos la guardan así: no se
   toca). `j` es la sigla que se MUESTRA, la del juego (pantalla de posiciones
   de PES5). Única fuente de la traducción: ficha, chips y encabezados la usan. */
const POSICIONES = [
  { k:'CF',  j:'DC',  l:'Delantero centro',         linea:'att' },
  { k:'SS',  j:'SD',  l:'Segundo delantero',        linea:'att' },
  { k:'WG',  j:'EX',  l:'Extremo',                  linea:'att' },
  { k:'AMF', j:'MP',  l:'Mediapunta',               linea:'mid' },
  { k:'SMF', j:'VOL', l:'Volante',                  linea:'mid' },
  { k:'CMF', j:'CC',  l:'Centrocampista central',   linea:'mid' },
  { k:'WB',  j:'LA',  l:'Lateral',                  linea:'def' },
  { k:'DMF', j:'CCD', l:'Centrocampista defensivo', linea:'mid' },
  { k:'SB',  j:'CA',  l:'Carrilero',                linea:'def' },
  { k:'CB',  j:'CT',  l:'Central',                  linea:'def' },
  { k:'CWP', j:'LIB', l:'Líbero',                   linea:'def' },
  { k:'GK',  j:'PT',  l:'Portero',                  linea:'gk'  },
];

/* FV24B: qué posiciones del editor cubren cada casilla de la cancha (las
   siglas que devuelve el puente). Si el jugador no tiene ninguna marcada, vale
   su posición principal. Una casilla sin tabla (un código nuevo) no avisa. */
const POSICIONES_CASILLA = {
  PT: ['GK'],
  CT: ['CB', 'CWP'],
  LIB: ['CWP', 'CB'],
  DI: ['SB', 'WB'], DD: ['SB', 'WB'],
  CAR: ['SB', 'WB'], LAT: ['WB', 'SB'],
  CCD: ['DMF', 'CMF'], CC: ['CMF', 'DMF'],
  CIZ: ['SMF', 'AMF'], CDR: ['SMF', 'AMF'], MP: ['AMF', 'SMF', 'CMF'],
  DLI: ['WB', 'SB', 'SMF'], DLD: ['WB', 'SB', 'SMF'],
  EI: ['WG', 'SS'], ED: ['WG', 'SS'], SD: ['SS', 'CF'], DC: ['CF', 'SS'],
};

/* Habilidades especiales, en el orden de bits del juego (igual que
   ALL_ABILITIES en mejoras-page.js). `d` es la descripción oficial del juego
   para el tooltip. */
const HABILIDADES = [
  { k:'dribbling',       l:'Regate', d:'Los jugadores COM favorecen el regate cuando tienen la pelota.' },
  { k:'dribbleKeeping',  l:'Habilidades de regate', d:'Puede proteger el balon con regates dificiles.' },
  { k:'positioning',     l:'Cap. posic.', d:'Posiciona bien al jugador al recibir pases y centros.' },
  { k:'reaction',        l:'Reacción', d:'Mas riesgo de fuera de juego, pero mas oportunidades de gol.' },
  { k:'playmaker',       l:'Cap. mando', d:'Aumenta la percepcion de la formacion de ataque del equipo.' },
  { k:'passing',         l:'Pase', d:'Permite pases atrasados casi infalibles que conducen a goles.' },
  { k:'striker',         l:'Hab. goleadora', d:'Posiciona al jugador en la linea delantera buscando el gol.' },
  { k:'oneVOneShoot',    l:'Hab. gol. 1 a 1', d:'Mejora la precision del disparo mano a mano ante el portero.' },
  { k:'postPlayer',      l:'Hab. jugador poste', d:'Mejora la posesion en la boca de la porteria y el pase directo.' },
  { k:'linePos',         l:'Líneas', d:'Mejora ataque/defensa en la linea de fuera de juego.' },
  { k:'midRange',        l:'Disparos medios', d:'Mejora la precision y el exito de los disparos desde media distancia.' },
  { k:'side',            l:'Lado', d:'Mejora el juego en las areas cerca de la linea de banda.' },
  { k:'center',          l:'Centro', d:'Mejora el juego en las areas centrales.' },
  { k:'pkKick',          l:'Hab. lanza penaltis', d:'Mejora la precision al lanzar penaltis.' },
  { k:'oneTouchPass',    l:'Hab. pase 1 toque', d:'Mejora la precision en el juego directo (paredes).' },
  { k:'outside',         l:'Exterior', d:'Usa la parte externa del pie para golpear el balon.' },
  { k:'manMarkClose',    l:'Marcar hombre', d:'Mejora la capacidad de marcar de cerca a un rival especifico.' },
  { k:'sliding',         l:'Hab. deslizándose', d:'Mejora la precision en los cortes (entradas).' },
  { k:'manMark',         l:'Marcaje', d:'Buena colocacion y capacidad de permanecer con el hombre marcado.' },
  { k:'dfLine',          l:'Ctrl. línea defensa', d:'Ajusta la linea defensiva para atrapar al rival en fuera de juego.' },
  { k:'pkKeeper',        l:'Hab. portero penaltis', d:'Mejora la habilidad para detener penaltis.' },
  { k:'oneVOneKeeper',   l:'Hab. port 1 a 1', d:'Buena respuesta y mayor habilidad para parar 1 contra 1.' },
  { k:'longThrow',       l:'Hab. saque largo', d:'Aumenta la distancia del saque de banda.' },
];

/* ---------- lectura de valores ---------- */

/* Número válido o null (no convierte null/'' en 0). */
function _num(v){
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
/* Valor de un atributo principal (stats) o secundario (sec). */
function _valor(jugador, atr){
  if (!jugador) return null;
  const grupo = jugador[atr.src] || null;
  if (!grupo) return null;
  if (atr.max === 'inj') return grupo.inj == null || grupo.inj === '' ? null : String(grupo.inj);
  return _num(grupo[atr.k]);
}
/* Atributos numéricos 1–99 que sí trae el jugador (para el promedio). */
function _valores(jugador){
  const out = [];
  for (const atr of ATRIBUTOS){
    const v = _valor(jugador, atr);
    if (v != null) out.push(v);
  }
  return out;
}

/* ---------- cálculos ---------- */

/* Promedio entero de los atributos numéricos 1–99 (23 de stats + ment/gk/teq
   de sec). Sin atributos devuelve 0. */
function promedio(jugador){
  const vals = _valores(jugador);
  if (!vals.length) return 0;
  let suma = 0;
  for (const v of vals) suma += v;
  return Math.round(suma / vals.length);
}

/* entra - sale, sobre los promedios. */
function delta(sale, entra){
  return promedio(entra) - promedio(sale);
}

/* Pastilla con el promedio del que entra y la diferencia: «78 (+4)». */
function htmlDelta(sale, entra){
  const d = delta(sale, entra);
  const clase = d > 0 ? 'mc-up' : (d < 0 ? 'mc-down' : 'mc-eq');
  const signo = d > 0 ? '+' + d : (d < 0 ? String(d) : '0');
  return '<span class="mc-delta ' + clase + '">' + promedio(entra) + ' (' + signo + ')</span>';
}

/* ---------- piezas de las tarjetas ---------- */

/* Texto de un valor; «—» si no está. */
function _txt(v){ return v == null || v === '' ? '—' : String(v); }

/* Rango de las lesiones: A (mejor) > B > C. */
function _rangoLesion(v){
  const s = String(v || '').trim().toUpperCase();
  return s === 'A' ? 3 : s === 'B' ? 2 : s === 'C' ? 1 : 0;
}

/* Ancho de una barra según su escala (0–99, 0–8 o A/B/C). */
function _pct(v, max){
  if (v == null) return 0;
  if (max === 'inj'){
    const r = _rangoLesion(v);
    return r === 3 ? 100 : r === 2 ? 62 : r === 1 ? 28 : 0;
  }
  const n = _num(v);
  if (n == null || !max) return 0;
  return Math.max(0, Math.min(100, n / max * 100));
}

/* Barra de un atributo: ancho según su escala y color según el lado.
   «out» = rojo (el que sale), «in» = verde (el que entra). R7: en la
   comparación solo la barra del mejor de la fila lleva el color fuerte. */
function _barra(lado, pct, mejor){
  return '<span class="mc-bar mc-bar-' + lado + (mejor ? ' mc-bar-best' : '') + '" aria-hidden="true">'
    + '<i style="width:' + pct.toFixed(1) + '%"></i></span>';
}

/* Título chico de una sección, igual en la ficha y en la comparación. */
function _grupo(titulo, contenido, clase){
  return '<section class="mc-grp' + (clase ? ' ' + clase : '') + '">'
    + '<h3 class="mc-grp-hd">' + escHtml(titulo) + '</h3>'
    + contenido
    + '</section>';
}

/* Una fila comparada: valor del que sale, barra hacia la izquierda, nombre
   completo al centro, barra hacia la derecha y valor del que entra. Se resalta
   el mejor de la fila (en las lesiones, la letra que protege más): rojo donde
   pierde el que entra y verde donde gana. La barra y el valor del ganador
   llevan el color fuerte; el resto queda apagado. */
function _fila(atr, sale, entra){
  const max = atr.max == null ? 99 : atr.max;
  const a = _valor(sale, atr);
  const b = _valor(entra, atr);
  let bestA = '', bestB = '';
  if (a != null && b != null && a !== b){
    const ganaA = max === 'inj' ? _rangoLesion(a) > _rangoLesion(b) : _num(a) > _num(b);
    const ganaB = max === 'inj' ? _rangoLesion(b) > _rangoLesion(a) : _num(b) > _num(a);
    if (ganaA) bestA = ' mc-best';
    else if (ganaB) bestB = ' mc-best';
  }
  const clase = atr.max == null || atr.max === 99 ? 'mc-row' : 'mc-row mc-row-sm';
  return '<div class="' + clase + '">'
    + '<span class="mc-val mc-val-out' + bestA + '">' + escHtml(_txt(a)) + '</span>'
    + _barra('out', _pct(a, max), !!bestA)
    + _etiquetaEstadistica(atr)
    + _barra('in', _pct(b, max), !!bestB)
    + '<span class="mc-val mc-val-in' + bestB + '">' + escHtml(_txt(b)) + '</span>'
    + '</div>';
}

/* Filas de una sección comparada. */
function _filas(atrs, sale, entra){
  return atrs.map(atr => _fila(atr, sale, entra)).join('');
}

/* FV39: la etiqueta lleva el nombre completo y la abreviatura. La hoja de estilos
   muestra el completo cuando la lista tiene ancho para él (consulta de contenedor)
   y si no, la abreviatura; el título siempre dice el nombre completo. */
function _etiquetaEstadistica(atr){
  const completo = atr.n || atr.l;
  const tip = atr.d ? ' data-mctip="' + escAttr(atr.d) + '"' : '';
  return '<span class="mc-lbl" title="' + escAttr(completo) + '"' + tip + '>'
    + '<span class="mc-n-full">' + escHtml(completo) + '</span>'
    + '<span class="mc-n-abbr">' + escHtml(atr.l) + '</span>'
    + '</span>';
}
/* Fila de la ficha de un solo jugador: etiqueta, barra a todo el ancho y valor a
   la derecha. Usa las mismas clases que la comparación (mc-row, mc-bar, mc-val);
   el lado ('out' | 'in') decide el color. */
function _filaUnica(atr, jugador, lado){
  const max = atr.max == null ? 99 : atr.max;
  const clase = atr.max == null || atr.max === 99 ? 'mc-row' : 'mc-row mc-row-sm';
  return '<div class="' + clase + '">'
    + _etiquetaEstadistica(atr)
    + _barra(lado, _pct(_valor(jugador, atr), max))
    + '<span class="mc-val mc-val-' + lado + '">' + escHtml(_txt(_valor(jugador, atr))) + '</span>'
    + '</div>';
}

/* Fila de datos personales en la ficha (altura, edad, pie, banda): sin barra, con
   las mismas columnas para que todo quede alineado. */
function _filaDato(lbl, v){
  return '<div class="mc-row mc-row-data">'
    + '<span class="mc-lbl">' + escHtml(lbl) + '</span>'
    + '<span class="mc-spacer" aria-hidden="true"></span>'
    + '<span class="mc-val">' + escHtml(_txt(v)) + '</span>'
    + '</div>';
}

/* Posiciones marcadas del jugador (si no hay marcas, la principal). */
function _posiciones(jugador){
  const out = [];
  if (!jugador) return out;
  const marcadas = jugador.positions || null;
  for (const p of POSICIONES){
    if (marcadas && marcadas[p.k]) out.push(p);
  }
  if (!out.length && jugador.primaryPos){
    const principal = POSICIONES.find(p => p.k === jugador.primaryPos);
    if (principal) out.push(principal);
  }
  return out;
}

/* Posiciones en el orden de la ficha: la principal primero y después las
   secundarias marcadas (sin repetir la principal). */
function _posicionesOrdenadas(jugador){
  if (!jugador) return [];
  const principal = POSICIONES.find(p => p.k === jugador.primaryPos) || null;
  const otras = _posiciones(jugador).filter(p => !principal || p.k !== principal.k);
  return (principal ? [principal] : []).concat(otras);
}

/* PLAYERS-CHIPS: chips de TODAS las posiciones habilitadas del jugador para la cabecera del editor: la principal
   primero (marcada como en la ficha) y luego las secundarias, con la misma píldora y la sigla del juego. */
function htmlChipsPosicionesPrincipal(jugador){
  if (!jugador) return '';
  const principal = POSICIONES.find(p => p.k === jugador.primaryPos) || null;
  const otras = _posiciones(jugador).filter(p => !principal || p.k !== principal.k);
  return (principal ? [principal] : []).concat(otras).map(p => {
    const esP = !!principal && p.k === principal.k;
    return '<span class="mc-pos mc-pos-' + p.linea + (esP ? ' mc-pos-main' : '') + '"'
      + ' title="' + escAttr(p.l + (esP ? ' · Principal' : '')) + '">'
      + escHtml(_sigla(p.k)) + (esP ? SVG_ESTRELLA : '') + '</span>';
  }).join('');
}

/* Chips de posiciones, con el color de su línea y la principal marcada. */
const SVG_ESTRELLA = '<svg class="mc-pos-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
  + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="m12 3 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.2l5.9-.9Z"/></svg>';
/* SIGLA-JUEGO: la sigla de posicion que se ve (CT, CA, LA, VOL…) sale de PES5_PLANTILLA.SIGLA_JUEGO
   (fuente unica, en mejoras.html carga antes que este archivo). Sin esa tabla se muestra el codigo de PES. */
function _sigla(codigo){
  const tabla = (typeof window !== 'undefined' && window.PES5_PLANTILLA && window.PES5_PLANTILLA.SIGLA_JUEGO) || null;
  return (tabla && tabla[codigo]) || codigo || '—';
}
/* R7: claves del editor que corresponden a una casilla del titular. Si la
   casilla coincide con una sigla visible (CC, CT…), se marca esa posición; si
   es una casilla compuesta (CIZ, DI…) se usan las posiciones que cubre. */
function _clavesDeCasilla(casilla){
  const c = String(casilla == null ? '' : casilla).trim().toUpperCase();
  if (!c || c === 'BANCA') return [];
  const exactas = POSICIONES.filter(p => p.k === c || p.j === c).map(p => p.k);
  if (exactas.length) return exactas;
  return (POSICIONES_CASILLA[c] || []).slice();
}
function _tienePosicion(jugador, k){
  if (!jugador) return false;
  if (jugador.primaryPos === k) return true;
  return !!(jugador.positions && jugador.positions[k]);
}
/* Si los dos jugadores comparten la posición de la casilla del titular (la que
   ocupa el que entra en un cambio normal), esa posición se resalta en las dos
   tarjetas; si no la comparten, ninguna. */
function _clavesCompartidas(sale, entra, casillas){
  if (!sale || !entra || !casillas) return [];
  const cruda = casillas.entra && String(casillas.entra).toUpperCase() !== 'BANCA'
    ? casillas.entra : casillas.sale;
  const claves = _clavesDeCasilla(cruda);
  if (!claves.length) return [];
  const cubre = j => claves.some(k => _tienePosicion(j, k));
  return (cubre(sale) && cubre(entra)) ? claves : [];
}
function _chipsPosiciones(jugador, op){
  const pos = _posicionesOrdenadas(jugador);
  if (!pos.length) return '<li class="mc-none">—</li>';
  const o = op || {};
  return pos.map(p => {
    const principal = !!jugador && jugador.primaryPos === p.k;
    const comparte = !!(o.compartida && o.clavesComp && o.clavesComp.indexOf(p.k) >= 0);
    let title = p.l + (principal ? ' · Principal' : '');
    if (comparte) title += o.rol === 'entra' ? ' · misma posición que el titular' : ' · la comparte el que entra';
    return '<li class="mc-pos mc-pos-' + p.linea + (principal ? ' mc-pos-main' : '') + (comparte ? ' mc-pos-shared' : '') + '"'
      + ' title="' + escAttr(title) + '">'
      + escHtml(_sigla(p.k)) + (principal ? SVG_ESTRELLA : '')
      + '</li>';
  }).join('');
}

/* Chips de las habilidades que tiene ('' si no tiene ninguna). Cada chip lleva
   la descripción oficial de la habilidad para el tooltip (data-mctip). */
function _chipsHabilidades(jugador){
  const tiene = jugador && jugador.abilities ? jugador.abilities : null;
  if (!tiene) return '';
  return HABILIDADES
    .filter(a => tiene[a.k])
    .map(a => '<li class="mc-hab" data-mctip="' + escAttr(a.d || a.l) + '">' + escHtml(a.l) + '</li>')
    .join('');
}

/* FV24B: ¿el jugador cubre la casilla (sigla del juego)? Sin datos de
   posiciones no se avisa: el aviso es orientativo y no bloquea. */
function _juegaDe(jugador, sigla){
  if (!jugador || !sigla || sigla === 'Banca') return true;
  const validas = POSICIONES_CASILLA[String(sigla).toUpperCase()];
  if (!validas) return true;
  const marcadas = jugador.positions || null;
  if (marcadas && Object.keys(marcadas).some(k => marcadas[k])) {
    return validas.some(k => !!marcadas[k]);
  }
  return !!jugador.primaryPos && validas.indexOf(jugador.primaryPos) >= 0;
}

/* R7: avisos de fuera de posición (sin la antigua fila «Sale de / Entra a»:
   las posiciones viven en las tarjetas de arriba). */
function _avisosFueraDePosicion(sale, entra, casillas){
  if (!casillas) return [];
  const avisos = [];
  if (entra && !_juegaDe(entra, casillas.entra)) {
    avisos.push('Fuera de posición: ' + entra.name + ' no juega de ' + casillas.entra);
  }
  if (casillas.sale !== 'Banca' && sale && !_juegaDe(sale, casillas.sale)) {
    avisos.push('Fuera de posición: ' + sale.name + ' no juega de ' + casillas.sale);
  }
  return avisos;
}

/* Línea de identidad del jugador: #dorsal · sigla · edad · pie. */
function _metaJugador(jugador){
  if (!jugador) return '—';
  const partes = [];
  if (jugador.dorsal != null && jugador.dorsal !== ''){
    partes.push('<span class="mc-fdorsal">#' + escHtml(String(jugador.dorsal)) + '</span>');
  }
  const prin = POSICIONES.find(x => x.k === jugador.primaryPos) || null;
  if (prin){
    partes.push('<span class="mc-fpos mc-pos-' + prin.linea + '">' + escHtml(_sigla(prin.k)) + '</span>');
  }
  if (jugador.age != null && jugador.age !== ''){
    partes.push(escHtml(String(jugador.age)) + ' años');
  }
  if (jugador.foot != null && jugador.foot !== ''){
    partes.push(escHtml(String(jugador.foot)));
  }
  return partes.length ? partes.join(' · ') : '—';
}

/* Tarjeta del encabezado (SALE o ENTRA / PASA A <sigla>). FV52: en el
   intercambio la tarjeta del segundo jugador lleva flechas ‹ › para cambiarlo
   sin cerrar la comparación. */
function _lado(jugador, clase, rotulo, op){
  const nombre = jugador && jugador.name != null ? String(jugador.name) : '—';
  const pasos = op && op.segundo
    ? '<div class="mc-side-pasos" role="group" aria-label="Cambiar segundo jugador">'
      + '<button type="button" class="mc-side-paso" data-onclick="fvCmpSegundo(this)" data-paso="-1" aria-label="Segundo jugador anterior">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg></button>'
      + '<button type="button" class="mc-side-paso" data-onclick="fvCmpSegundo(this)" data-paso="1" aria-label="Segundo jugador siguiente">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg></button>'
      + '</div>'
    : '';
  return '<div class="mc-side mc-side-' + clase + '">'
    + '<span class="mc-tag">' + escHtml(rotulo) + '</span>'
    + '<span class="mc-name">' + escHtml(nombre) + '</span>'
    + '<span class="mc-meta">' + _metaJugador(jugador) + '</span>'
    + '<ul class="mc-list mc-poslist" aria-label="Posiciones">' + _chipsPosiciones(jugador, op) + '</ul>'
    + pasos
    + '</div>';
}

/* Datos personales: altura, edad, pie y banda (solo los que trae el jugador). */
function _datos(jugador){
  const out = [];
  if (!jugador) return out;
  if (jugador.height != null && jugador.height !== '') out.push({ l:'Altura', v: jugador.height + ' cm' });
  if (jugador.age != null && jugador.age !== '') out.push({ l:'Edad', v: jugador.age });
  if (jugador.foot != null && jugador.foot !== '') out.push({ l:'Pie', v: jugador.foot });
  if (jugador.side != null && jugador.side !== '') out.push({ l:'Banda', v: ({ I:'Izq.', D:'Der.', A:'Ambas' })[jugador.side] || '—' });
  return out;
}

/* Frase de ayuda del encabezado de la ficha según el estado del cambio. */
function _ayuda(op){
  if (op && op.ayuda) return String(op.ayuda);
  return '';
}

/* Dos mitades convierten una sección de listas: lo del que sale a la
   izquierda y lo del que entra a la derecha. */
function _dosMitades(titulo, out, entra){
  return '<section class="mc-grp mc-grp-listas">'
    + '<h3 class="mc-grp-hd">' + escHtml(titulo) + '</h3>'
    + '<div class="mc-halves">'
      + '<div class="mc-half mc-half-out">'
        + '<ul class="mc-list">' + (out || '<li class="mc-none">—</li>') + '</ul>'
      + '</div>'
      + '<div class="mc-half mc-half-in">'
        + '<ul class="mc-list">' + (entra || '<li class="mc-none">—</li>') + '</ul>'
      + '</div>'
    + '</div>'
    + '</section>';
}

/* ---------- ficha de un solo jugador ---------- */

/* Encabezado de la ficha de un solo jugador (R7): tarjeta con nombre,
   identidad #dorsal · sigla · edad · pie, chips de posiciones y promedio. */
function _fichaHead(p){
  return '<header class="mc-fhead">'
    + '<div class="mc-fid">'
      + '<span class="mc-fname">' + escHtml(p.name) + '</span>'
      + '<span class="mc-meta">' + _metaJugador(p) + '</span>'
      + '<ul class="mc-list mc-poslist" aria-label="Posiciones">' + _chipsPosiciones(p) + '</ul>'
    + '</div>'
    + '<span class="mc-delta mc-eq" title="Promedio de atributos">' + promedio(p) + '</span>'
    + '</header>';
}

/* HTML de la ficha de un solo jugador: mismo estilo que la comparación en una
   columna (tarjeta arriba, lista de estadísticas con nombre completo y
   deslizamiento interno, datos y habilidades). opciones = { rol, ayuda }.
     rol 'sale'  titular del 11, el que saldría.
     rol 'entra' suplente o reserva, el que entraría. */
function htmlFicha(jugador, opciones){
  const op = opciones || {};
  const p = jugador || null;
  if (!p) return '';
  const lado = op.rol === 'entra' ? 'in' : 'out';
  const rol = lado === 'in' ? 'entra' : 'sale';

  /* FV39: una sola lista de estadísticas (sin Principales / Secundarios). */
  const estadisticas = PRINCIPALES.concat(SECUNDARIOS).map(a => _filaUnica(a, p, lado)).join('');
  const hab = _chipsHabilidades(p);
  const datos = _datos(p);
  const ayuda = _ayuda(op);

  return '<section class="mc-panel mc-ficha mc-ficha-' + rol + '" aria-label="Ficha del jugador">'
    + _fichaHead(p)
    + (ayuda ? '<div class="mc-ayuda">' + escHtml(ayuda) + '</div>' : '')
    + '<div class="mc-scroll">'
      + _grupo('Estadísticas', '<div class="mc-stats mc-stats-ficha">' + estadisticas + '</div>')
      + _grupo('Habilidades especiales',
          '<ul class="mc-list">' + (hab || '<li class="mc-none">Ninguna</li>') + '</ul>', 'mc-grp-listas')
      + (datos.length
          ? _grupo('Datos', '<div class="mc-stats">'
            + datos.map(d => _filaDato(d.l, d.v)).join('') + '</div>')
          : '')
    + '</div>'
    + '</section>';
}

/* ---------- comparación ---------- */

/* HTML de la comparación (R7). Sin botones: «Volver» y «Confirmar» viven en el
   pie fijo de la ventana (formacion-vivo.js). Arriba, fijas, las dos tarjetas
   SALE / ENTRA (o PASA A <sigla> en dorado para intercambio) con nombre,
   identidad, posiciones y estrella en la principal; si comparten la posición
   de la casilla del titular, queda con marco dorado en las dos. Debajo el
   promedio y el aviso de fuera de posición; solo hace scroll la sección
   Estadísticas (23 + 8 seguidas), Datos y Habilidades. */
function htmlPanel(sale, entra, opciones){
  const op = opciones || {};
  const intercambio = op.modo === 'intercambio';
  const rotSale = intercambio && op.pasaA && op.pasaA.sale ? 'PASA A ' + op.pasaA.sale : 'SALE';
  const rotEntra = intercambio && op.pasaA && op.pasaA.entra ? 'PASA A ' + op.pasaA.entra : 'ENTRA';
  if (!sale || !entra){
    const uno = sale || entra;
    return htmlFicha(uno, Object.assign({}, op, { rol: sale ? 'sale' : 'entra' }));
  }

  const clavesComp = _clavesCompartidas(sale, entra, op.casillas);
  const compartida = clavesComp.length > 0;
  const opSale = { clavesComp: clavesComp, compartida: compartida, rol: 'sale' };
  const opEntra = { clavesComp: clavesComp, compartida: compartida, rol: 'entra', segundo: !!op.cambiarSegundo };

  /* R7: una sola lista con las 23 principales y los 8 secundarios seguidos. */
  const estadisticas = PRINCIPALES.concat(SECUNDARIOS).map(a => _fila(a, sale, entra)).join('');
  const habSale = _chipsHabilidades(sale);
  const habEntra = _chipsHabilidades(entra);
  const avisos = _avisosFueraDePosicion(sale, entra, op.casillas);

  /* Filas de datos que no se comparan con barra (altura, edad, pie, banda): el
     valor del que sale queda en la columna izquierda y el del que entra en la
     derecha, alineados con los valores de las estadísticas. Solo las etiquetas
     que trae alguno de los dos. */
  const etiquetasDatos = [];
  for (const j of [sale, entra]){
    for (const d of _datos(j)){
      if (etiquetasDatos.indexOf(d.l) < 0) etiquetasDatos.push(d.l);
    }
  }
  const filasDatos = etiquetasDatos.map(l => {
    const val = j => {
      const d = _datos(j).find(x => x.l === l);
      return d ? d.v : null;
    };
    return '<div class="mc-row mc-row-data">'
      + '<span class="mc-val mc-val-out">' + escHtml(_txt(val(sale))) + '</span>'
      + '<span class="mc-spacer" aria-hidden="true"></span>'
      + '<span class="mc-lbl">' + escHtml(l) + '</span>'
      + '<span class="mc-spacer" aria-hidden="true"></span>'
      + '<span class="mc-val mc-val-in">' + escHtml(_txt(val(entra))) + '</span>'
      + '</div>';
  });

  return '<section class="mc-panel mc-cmp' + (intercambio ? ' mc-cmp-neutral' : '') + '" role="region" aria-label="Comparar antes de cambiar">'
    + '<header class="mc-head">'
      + _lado(sale, 'out', rotSale, opSale)
      + '<div class="mc-swap" aria-hidden="true">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'
        + '<path d="M4 8h13"/><path d="m14 4 4 4-4 4"/><path d="M20 16H7"/><path d="m10 12-4 4 4 4"/>'
        + '</svg>'
      + '</div>'
      + _lado(entra, 'in', rotEntra, opEntra)
    + '</header>'
    + '<div class="mc-deltaline"><span class="mc-deltaline-lbl">Promedio</span>' + htmlDelta(sale, entra) + '</div>'
    + (avisos.length ? '<p class="mc-outpos" role="status">' + avisos.map(escHtml).join(' · ') + '</p>' : '')
    + '<div class="mc-scroll">'
      + _grupo('Estadísticas', '<div class="mc-stats mc-stats-cmp">' + estadisticas + '</div>')
      + _dosMitades('Habilidades especiales',
          habSale || '<li class="mc-none">Ninguna</li>',
          habEntra || '<li class="mc-none">Ninguna</li>')
      + (filasDatos.length
          ? _grupo('Datos', '<div class="mc-stats">' + filasDatos.join('') + '</div>')
          : '')
    + '</div>'
    + '</section>';
}

return {
  promedio, delta, htmlDelta, htmlFicha, htmlPanel, htmlChipsPosicionesPrincipal,
};
})();
