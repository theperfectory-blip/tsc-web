/* ============================================================
   FORMACIÓN (FV24) — un solo componente para las dos pantallas.

   La misma UI (cancha, menús del juego, Config. rápida, Config. individual,
   Lanzador/Capitán, Ajustes, plantel, cola y ficha) se usa con dos fuentes:

     - fuente «vivo» (FV2): lee del puente local (/estado y /leer) y envía con
       POST /aplicar. La Tool PES5 la monta en su pestaña «En vivo»
       (window.FORMACION_VIVO.montar(contenedor)) y Mejoras la abre con el
       botón «En vivo» (window.FORMACION_VIVO.abrir()).
     - fuente «defecto»: lee la formación publicada del equipo
       (FORMACION_PUBLICADA.formacionCompleta + pes5_plantillas/{teamId}) y al
       confirmar arma el mismo pedido de formación de antes
       (pedidos_pes5 + armarTacticaPedido + bancaSwaps), que la Tool aplica con
       aplicarFormacionPedido. La abre abrirEstrategia()/openFormationModal().

   La geometría de la cancha, el HTML del campo y las reglas de posición vienen
   de window.MEJORAS_EDITOR.vivo (js/mejoras-page.js): acá no hay copias de esa
   lógica. Los handlers de data-on* se exponen como window.fv*.
   ============================================================ */
window.FORMACION_VIVO = (function(){
'use strict';

/* ---------- tablas fijas ---------- */

const URL_POR_DEFECTO = 'http://127.0.0.1:8765';
const CLAVE_URL = 'tsc_fv_url';
const CLAVE_CANCHA_GRANDE = 'fv_cancha_grande';
const MQ_TELEFONO_FORMACION = '(max-width: 899.98px) and (orientation: portrait), (max-width: 699.98px)';
const MS_SONDEO = 1500;
const MS_SONDEO_BOTON = 5000;   // FV28: sondeo del estado del equipo con la formación por defecto abierta
const MS_RECONEXION = 3000;
const FALLOS_PARA_REINTENTAR = 3;

const MS_ANIMACION_PUNTOS = 600;   // FV52: deslizamiento de las fichas azules
const TEXTO_COND = ['Excelente', 'Buena', 'Normal', 'Baja', 'Muy baja', 'Lesionado', 'Vuelve de lesión', 'Lesión larga', 'Vuelve de lesión'];
const SVG_COND = [
  '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  '<path d="M7 7l10 10"/><path d="M17 8v9H8"/>',
  '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  '<path d="M12 5v14"/><path d="M5 12h14"/>',
  '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  '<path d="M12 5v14"/><path d="M5 12h14"/>',
  '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
];
/* Las 8 flechas de ataque, en el orden de los bytes del juego (FV20F):
   0 atrás, 2 lado bajo, 4 adelante, 6 lado alto. El índice es el bit de
   `flechasAtaque`. */
const FLECHAS = PES5_PLANTILLA.FLECHAS_ATAQUE;
const FLECHA_TXT = PES5_PLANTILLA.TEXTO_FLECHA;
/* Brújula de Config. individual: 3x3 (el centro es el nombre del jugador). */
const BRUJULA = PES5_PLANTILLA.BRUJULA_FLECHAS;
const SIGLA_MARCAJE = ['MR', 'ZN', 'HN', 'HA'];
function marcajeAlHombre(s){ return !!(s && (s.mark === 2 || s.mark === 3)); }
/* FV51: en marcaje al hombre el arquero rival no es destino. Se excluye por
   casilla 0 o porque la posición actual del rival en esa casilla sea PT, sin
   mover los índices originales. En marcaje por zonas sigue permitido. */
function rivalElegibleParaMarca(s, casilla, rival){
  const n = Number(casilla);
  if (!Number.isInteger(n) || n < 0 || n > 10) return false;
  if (!marcajeAlHombre(s)) return true;
  if (n === 0) return false;
  const R = rival !== undefined ? rival : (typeof D !== 'undefined' && D ? D.rival : null);
  const slot = R && R.slots ? R.slots[n] : null;
  if (slot && String(slot.pos || '').toUpperCase() === 'PT') return false;
  return true;
}
/* MARCAJE: rival más cercano a la casilla propia con las mismas coordenadas
   con las que se dibuja la línea de marcaje (el rival se espeja: 49 - x,
   48 - y). Solo entre rivales elegibles para el tipo de marcaje; empate ->
   casilla más baja. Si el rival no trae coordenadas, cae a la primera casilla
   elegible para no dejar un marcaje al hombre sin rival. */
function rivalMasCercanoParaMarca(m, casilla, rival, s){
  if (!m || !m.slots || !rival || !Array.isArray(rival.slots)) return null;
  const propio = m.slots[casilla];
  if (!propio) return null;
  const marca = s || propio;
  const posPropia = (typeof puntoCapaPrevio === 'function') ? puntoCapaPrevio(m, casilla) : { x: propio.x, y: propio.y };
  const ox = Number(posPropia && posPropia.x), oy = Number(posPropia && posPropia.y);
  let mejor = null, mejorDist = Infinity;
  if (Number.isFinite(ox) && Number.isFinite(oy)){
    for (let i = 0; i <= 10; i++){
      if (!rivalElegibleParaMarca(marca, i, rival) || !rival.slots[i]) continue;
      const posR = (typeof puntoCapaPrevio === 'function') ? puntoCapaPrevio(rival, i) : rival.slots[i];
      const rx = Number(posR && posR.x), ry = Number(posR && posR.y);
      if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;
      const dx = ox - (49 - rx), dy = oy - (48 - ry);
      const d = dx * dx + dy * dy;
      if (d < mejorDist - 1e-9){
        mejorDist = d;
        mejor = i;
      }
    }
  }
  if (mejor == null){
    for (let i = 0; i <= 10; i++){
      if (rivalElegibleParaMarca(marca, i, rival) && rival.slots[i]){ mejor = i; break; }
    }
  }
  if (mejor == null) return null;
  return { casilla: mejor, distancia: mejorDist === Infinity ? null : Math.sqrt(mejorDist) };
}
/* FV52: regla única de las flechas de ataque (clic y vista previa).
   - Con 0 o 1 activas, tocar agrega (o quita si ya estaba activa).
   - Con 2 activas solo se puede tocar una activa: queda marcada para cambiar.
     Tocar otra vez la marcada cancela. Mientras haya una marcada, una
     dirección inactiva reemplaza a la marcada; sin marca, las otras 6 son
     inertes (ni previa ni clic).
   Devuelve { flechas, marcada, accion, candidata }. */
function flechasTrasClic(actuales, dir, marcada){
  const arr = Array.isArray(actuales) ? actuales.slice(0, 2) : [];
  const activa = arr.indexOf(dir) >= 0;
  const m = marcada && arr.indexOf(marcada) >= 0 ? marcada : null;
  if (arr.length < 2){
    if (activa) return { flechas: arr.filter(function(f){ return f !== dir; }), marcada: null, accion: 'quita', candidata: null };
    return { flechas: arr.concat([dir]), marcada: null, accion: 'agrega', candidata: dir };
  }
  if (activa){
    if (m === dir) return { flechas: arr.slice(), marcada: null, accion: 'cancela', candidata: null };
    return { flechas: arr.slice(), marcada: dir, accion: 'marca', candidata: null };
  }
  if (!m) return { flechas: arr.slice(), marcada: null, accion: 'inerte', candidata: null };
  return {
    flechas: arr.map(function(f){ return f === m ? dir : f; }),
    marcada: null, accion: 'reemplaza', candidata: dir,
  };
}

const ESTRATEGIAS = PES5_PLANTILLA.NOMBRES_ESTRATEGIA.slice(0, 11);
const NIVEL = ['Manual', 'Auto def.', 'Normal', 'Auto atq.'];
const SISTEMA = ['Normal', 'Líbero', 'Defensa en línea'];
const ABC = ['A', 'B', 'C'];
const ACTITUD = ['Alto', 'Normal', 'Bajo'];
const MARCAJE = ['Marcaje', 'Zonas', 'Al hombre normal', 'Al hombre agresivo'];
const BOTONES_AUTO = ['AUTO 1', 'AUTO 2', 'AUTO 3'];

/* Ajustes de equipo: clave local -> campo del mapa del puente, etiqueta y lista. */
const AJUSTES = [
  ['nivel', 'nivelAtaqueDefensa', 'Nivel', NIVEL],
  ['sistema', 'sistemaDefensivo', 'Sistema defensivo', SISTEMA],
  ['linea', 'lineaDefensiva', 'Línea', ABC],
  ['presion', 'zonaPresion', 'Presión', ABC],
  ['offside', 'fueraDeJuego', 'Fuera de juego', ABC],
  ['contra', 'contraataque', 'Contraataque', ABC],
];
/* Lanzadores y capitán: clave local -> campo de la cabecera, etiqueta y marca
   corta del prototipo (C, CI, CD, TL, TC, P). */
const LANZADORES = [
  ['cap', 'capitan', 'Capitán', 'C'],
  ['ckl', 'cornerIzquierdo', 'Córner izq.', 'CI'],
  ['ckr', 'cornerDerecho', 'Córner der.', 'CD'],
  ['tll', 'tiroLibreLargo', 'Tiro libre largo', 'TL'],
  ['tlc', 'tiroLibreCorto', 'Tiro libre corto', 'TC'],
  ['pk', 'penal', 'Penal', 'P'],
];
/* Códigos de posición del juego (tabla del mapa) -> sigla. */
const CODIGO_SIGLA = {
  0: 'PT', 1: 'CT', 2: 'CT', 3: 'CT', 4: 'LIB', 5: 'LIB', 6: 'CT', 7: 'CT', 8: 'DI', 9: 'DD',
  10: 'CCD', 11: 'CCD', 12: 'CCD', 13: 'CCD', 14: 'CCD', 15: 'DLI', 16: 'DLD', 17: 'CC', 18: 'CC',
  19: 'CC', 20: 'CC', 21: 'CC', 22: 'CIZ', 23: 'CDR', 24: 'MP', 25: 'MP', 26: 'MP', 27: 'MP',
  28: 'MP', 29: 'EI', 30: 'ED', 31: 'SD', 32: 'SD', 33: 'SD', 34: 'SD', 35: 'SD', 36: 'DC',
  37: 'DC', 38: 'DC', 39: 'DC', 40: 'DC',
};
/* Línea de cada sigla, para los colores de la lista y de la cancha. FV8:
   DLI/DLD son MEDIOCAMPO (carrileros), no defensa. */
const SIGLA_LINEA = {
  PT: 'gk', CT: 'def', LIB: 'def', DI: 'def', DD: 'def',
  DLI: 'mid', DLD: 'mid', CCD: 'mid', CC: 'mid', CIZ: 'mid', CDR: 'mid', MP: 'mid',
  EI: 'att', ED: 'att', SD: 'att', DC: 'att',
};
/* Posición natural publicada -> sigla de la cancha (las mismas siglas del
   editor para un jugador que no está entre los 11). */
const PPRINCIPAL_SIGLA = {
  // FV28: siglas de posición del juego (la pantalla de posiciones de PES5).
  GK: 'PT', CB: 'CT', CWP: 'LIB', SB: 'CA', WB: 'LA', DMF: 'CCD', CMF: 'CC',
  AMF: 'MP', SMF: 'VOL', WG: 'EX', SS: 'SD', CF: 'DC',
};
const PPRINCIPAL_LINEA = { GK: 'gk', CB: 'def', CWP: 'def', SB: 'def', WB: 'def', DMF: 'mid', CMF: 'mid', SMF: 'mid', AMF: 'mid', WG: 'att', SS: 'att', CF: 'att' };

/* Menús del juego (el mismo árbol de la pantalla de alineación de PES5).
   FV24B: «Config. individual» ya no es un menú de la fila: se abre tocando el
   punto del jugador en la cancha o su fila del plantel. */
const MENUS = [
  ['alineacion', 'Alineación'],
  ['equipo', 'Ajustes equipo'],
  ['estrategia', 'Ajustes estrategia'],
  ['lanzador', 'Lanzador / Cap.'],
  ['rapida', 'Config. rápida'],
];
/* FV24B: sustituciones del partido en vivo. El total se puede pisar con el
   máximo que informe el puente (`maxCambios`). */
const MAX_CAMBIOS = 3;
/* FV20F: la regla general medida vive en js/pes5/pes5-rapida.json (100
   variantes x 7 opciones). Aquí solo se identifica la variante por su firma
   (11 siglas + 10 laterales) y se deriva el plan disperso que escribe lo que
   realmente cambia. */
let REGLA_RAPIDA = null;
let FIRMAS_RAPIDA = new Map();
let PRESETS = [];
let RAPIDA_ERROR = false;
let RAPIDA_CARGA = null;
const AJUSTE_PUENTE_RAPIDA = {
  nivel: 'nivelAtaqueDefensa', linea: 'lineaDefensiva', presion: 'zonaPresion',
  offside: 'fueraDeJuego', contra: 'contraataque',
};
const AJUSTE_RAPIDA_MODELO = { nivel: 'nivel', linea: 'linea', presion: 'presion', fueraDeJuego: 'offside', contraataque: 'contra' };
function mismasListas(a, b){
  const aa = Array.isArray(a) ? a.slice().sort() : [], bb = Array.isArray(b) ? b.slice().sort() : [];
  return aa.length === bb.length && aa.every(function(v, i){ return v === bb[i]; });
}
function firmaDeSlots(m){
  if (!m || !Array.isArray(m.slots) || m.slots.length !== 11) return null;
  const siglas = [], laterales = [];
  for (let i = 0; i < 11; i++){
    const s = m.slots[i];
    if (!s) return null;
    const pos = String(s.pos || '').toUpperCase();
    const sigla = pos && !/^\d+$/.test(pos) ? pos
      : (REGLA_RAPIDA && REGLA_RAPIDA.codigoSigla[String(s.codigo)]) || '';
    if (!sigla) return null;
    siglas.push(sigla);
    laterales.push(i === 0 || s.lat == null ? '' : Math.round(Number(s.lat)));
  }
  return { siglas: siglas, laterales: laterales, firma: siglas.join(',') + '|' + laterales.join(',') };
}
function firmaRapida(m){
  const f = firmaDeSlots(m);
  return f ? f.firma : null;
}
function varianteRapida(m){
  if (!REGLA_RAPIDA) return null;
  const firma = firmaRapida(m);
  return firma ? (FIRMAS_RAPIDA.get(firma) || null) : null;
}
/* FV22: la firma exacta incluye los laterales tal como los devolvió el juego.
   El juego (y el propio panel al mover) redondea el lateral, así que una
   alineación que era 4-4-2 A-1 pasa a CDR 88 / CIZ 26 en vez de 80 / 24 y deja
   de coincidir. La regla cae entonces en la variante más cercana del MISMO
   esquema (misma cantidad por línea: 4-4-2, 3-4-3…). Solo si no hay ninguna se
   queda sin regla. */
function firmaLineas(siglas){
  const n = { def: 0, mid: 0, att: 0 };
  for (let i = 1; i < siglas.length && i < 11; i++) n[SIGLA_LINEA[siglas[i]] || 'mid']++;
  return n.def + '-' + n.mid + '-' + n.att;
}
function varianteCercana(m){
  if (!REGLA_RAPIDA) return null;
  const exacta = varianteRapida(m);
  if (exacta) return exacta;
  const f = firmaDeSlots(m);
  if (!f) return null;
  const lineas = firmaLineas(f.siglas);
  let mejor = null, distancia = Infinity;
  Object.keys(REGLA_RAPIDA.variantes).forEach(function(k){
    const v = REGLA_RAPIDA.variantes[k];
    if (!v || !Array.isArray(v.firma) || !Array.isArray(v.laterales)) return;
    const siglas = v.firma.map(function(codigo){ return REGLA_RAPIDA.codigoSigla[String(codigo)] || ''; });
    if (siglas.length !== 11 || siglas.indexOf('') >= 0) return;
    if (firmaLineas(siglas) !== lineas) return;
    let d = 0;
    for (let i = 0; i < 11; i++){
      // Una sigla distinta pesa mucho más que un lateral redondeado distinto:
      // primero se conserva la forma (PT/CT/CCD/DC…) y después la posición.
      if (siglas[i] !== f.siglas[i]) d += 24;
      const a = i === 0 || f.laterales[i] === '' ? 48 : Number(f.laterales[i]);
      const b = i === 0 || v.laterales[i] == null ? 48 : Number(v.laterales[i]);
      d += Math.abs(a - b);
    }
    if (d < distancia){ distancia = d; mejor = k; }
  });
  return mejor;
}
function reglaRapidaDe(m){
  return varianteRapida(m) || varianteCercana(m);
}
function clavePosicionRapida(sigla, lat){
  return sigla + (lat == null ? '' : '|' + Math.round(Number(lat)));
}
/* FV22B: lateral de la misma casilla en la variante elegida. Cuando el juego
   devuelve un lateral movido (CDR 88 en vez de 80) la clave real no existe en
   las tablas; la variante cercana sí sabe cuál era el lateral medido. Solo se
   usa para leer la regla: el jugador nunca cambia de lateral. */
function lateralRapidoDeVariante(variante, casilla){
  const v = REGLA_RAPIDA.variantes[variante] || {};
  const lats = v.laterales;
  if (!Array.isArray(lats) || casilla >= lats.length) return null;
  const lat = lats[casilla];
  return lat == null ? null : Math.round(Number(lat));
}
function flechasDeRegla(esq, variante, casilla, sigla, lat, oi){
  const f = (REGLA_RAPIDA.esquemas[esq] || {}).flechas || {};
  const claves = [
    [f.porCasilla, String(casilla)],
    [f.porCasillaSigla, casilla + '|' + sigla],
    [f.porCasillaSiglaLat, casilla + '|' + sigla + '|' + lat],
  ];
  for (let i = 0; i < claves.length; i++){
    const mapa = claves[i][0], valor = mapa && mapa[claves[i][1]] ? mapa[claves[i][1]][String(oi)] : null;
    if (valor !== undefined && valor !== null) return valor.slice();
  }
  const propio = REGLA_RAPIDA.variantes[variante] || {};
  const porVariante = (propio.flechas || {})[String(casilla)] || {};
  return porVariante[String(oi)] ? porVariante[String(oi)].slice() : null;
}
/* FV26: plan COMPLETO de una opción de Config. rápida sobre la alineación:
   profundidad, actitud y flechas de TODAS las casillas que tienen regla, aunque
   ya coincidan con el estado actual. Es lo que se DIBUJA al pasar el cursor (la
   vista previa muestra la configuración completa, como el juego). Las casillas
   sin regla no aparecen: nada se inventa. No escribe nada. */
function reglaRapidaCompleta(m, opcion){
  const variante = reglaRapidaDe(m);
  if (!variante || !REGLA_RAPIDA || !opcion) return null;
  const oi = REGLA_RAPIDA.opciones.findIndex(function(o){ return o.id === opcion.id; });
  if (oi < 0) return null;
  const varianteDatos = REGLA_RAPIDA.variantes[variante] || {};
  const esq = varianteDatos.esquema;
  const tablas = REGLA_RAPIDA.esquemas[esq];
  if (!tablas) return null;
  const profundidad = {}, flechas = {}, actitud = {}, ajustes = {};
  for (let c = 0; c < 11; c++){
    const s = m.slots[c];
    const pos = String(s.pos || '').toUpperCase();
    const sigla = pos && !/^\d+$/.test(pos) ? pos : REGLA_RAPIDA.codigoSigla[String(s.codigo)];
    if (!sigla) continue;
    /* FV22B: si la clave con el lateral real no existe en las tablas, se lee la
       regla con el lateral que la variante elegida midió para esa misma casilla.
       El lateral del jugador no se toca: Config. rápida no mueve a lo ancho. */
    const latReal = c === 0 || s.lat == null ? null : Math.round(Number(s.lat));
    const claveReal = clavePosicionRapida(sigla, latReal);
    const latVariante = c === 0 ? null : lateralRapidoDeVariante(variante, c);
    let lat = latReal;
    if (!tablas.profundidad[claveReal] && !tablas.actitud[claveReal] && latVariante != null) lat = latVariante;
    const clave = clavePosicionRapida(sigla, lat);
    /* FV53: en una variante cercana la sigla de la casilla también puede no
       coincidir (p. ej. CT donde la variante medida tiene DD/DI). Las flechas
       (por casilla) y la actitud defensiva se leen también con la sigla de la
       variante en esa casilla: el jugador no cambia de puesto, pero el preajuste
       sí le asigna la flecha que el juego midió para su casilla. */
    const firmaVar = Array.isArray(varianteDatos.firma) ? varianteDatos.firma : [];
    const codVariante = firmaVar.length > c ? firmaVar[c] : null;
    const siglaVariante = codVariante != null && REGLA_RAPIDA.codigoSigla[String(codVariante)]
      ? REGLA_RAPIDA.codigoSigla[String(codVariante)] : null;
    const claveVariante = siglaVariante ? clavePosicionRapida(siglaVariante, latVariante) : null;
    const hayBase = !!(tablas.profundidad[clave] || tablas.actitud[clave]);
    const prof = tablas.profundidad[clave] ? tablas.profundidad[clave][oi] : null;
    let act = tablas.actitud[clave] ? tablas.actitud[clave][oi] : null;
    if (act == null && claveVariante && claveVariante !== clave && tablas.actitud[claveVariante]){
      act = tablas.actitud[claveVariante][oi];
    }
    let dirs = flechasDeRegla(esq, variante, c, sigla, lat, oi);
    if (dirs == null && claveVariante && (siglaVariante !== sigla || latVariante !== lat)){
      dirs = flechasDeRegla(esq, variante, c, siglaVariante, latVariante, oi);
    }
    /* Sin ninguna regla (ni profundidad, ni actitud, ni flechas) no se toca
       nada: no se borran las flechas de un jugador por falta de datos. */
    if (!hayBase && act == null && dirs == null) continue;
    if (prof != null) profundidad[c] = prof;
    if (act != null) actitud[c] = act;
    if (dirs != null) flechas[c] = dirs;
    else if (hayBase || act != null) flechas[c] = [];
  }
  const a = opcion.ajustes || {};
  Object.keys(AJUSTE_RAPIDA_MODELO).forEach(function(k){
    if (a[k] != null) ajustes[AJUSTE_RAPIDA_MODELO[k]] = a[k];
  });
  return { id: opcion.id, nombre: opcion.nombre, profundidad: profundidad, flechas: flechas, actitud: actitud, ajustes: ajustes };
}
/* FV26: lo que se APLICA con Config. rápida: solo las diferencias con el estado
   actual (lo que ya coincide no se escribe ni se cuenta). Sale del plan completo
   y es la misma cola de siempre (planPresetRapida / fvPreset). */
function presetParaFormacion(m, opcion){
  const completo = reglaRapidaCompleta(m, opcion);
  if (!completo) return null;
  const profundidad = {}, flechas = {}, actitud = {}, ajustes = {};
  Object.keys(completo.profundidad).forEach(function(c){
    const s = m.slots[c];
    if (completo.profundidad[c] !== s.prof) profundidad[c] = completo.profundidad[c];
  });
  Object.keys(completo.actitud).forEach(function(c){
    const s = m.slots[c];
    if (completo.actitud[c] !== s.act) actitud[c] = completo.actitud[c];
  });
  Object.keys(completo.flechas).forEach(function(c){
    const s = m.slots[c];
    if (!mismasListas(s.flechas || [], completo.flechas[c])) flechas[c] = completo.flechas[c];
  });
  const a = opcion.ajustes || {};
  const aj = m.aj || {};
  Object.keys(AJUSTE_RAPIDA_MODELO).forEach(function(k){
    if (a[k] != null && a[k] !== aj[AJUSTE_RAPIDA_MODELO[k]]) ajustes[AJUSTE_RAPIDA_MODELO[k]] = a[k];
  });
  return { id: completo.id, nombre: completo.nombre, profundidad: profundidad, flechas: flechas, actitud: actitud, ajustes: ajustes };
}
function crearOpcionesRapida(regla){
  return regla.opciones.map(function(o){
    return { id: o.id, nombre: o.nombre, ajustes: Object.assign({}, o.ajustes) };
  });
}
async function cargarConfiguracionRapida(){
  if (RAPIDA_CARGA) return RAPIDA_CARGA;
  RAPIDA_CARGA = (async function(){
    try {
      const r = await fetch('js/pes5/pes5-rapida.json');
      if (!r.ok) throw new Error('regla');
      const regla = await r.json();
      if (!regla || regla.formato !== 'pes5-rapida/1' || !Array.isArray(regla.opciones) || !regla.variantes) {
        throw new Error('regla');
      }
      REGLA_RAPIDA = regla;
      FIRMAS_RAPIDA = new Map();
      Object.keys(regla.variantes).forEach(function(k){
        const v = regla.variantes[k];
        const siglas = v.firma.map(function(codigo){ return regla.codigoSigla[String(codigo)] || ''; });
        const firma = siglas.join(',') + '|' +
          v.laterales.map(function(lat){ return lat == null ? '' : Math.round(Number(lat)); }).join(',');
        FIRMAS_RAPIDA.set(firma, k);
      });
      PRESETS = crearOpcionesRapida(regla);
    } catch(e){ RAPIDA_ERROR = true; }
  })();
  return RAPIDA_CARGA;
}
function formacionRapidaCompatible(m){
  return !!reglaRapidaDe(m);
}
function planPresetRapida(m, p){
  const cambios = [], grupos = [], ops = [];
  function agregar(obj, clave, valor, op, grupo, claveCampo, extras){
    const antes = obj[clave];
    const iguales = Array.isArray(antes) && Array.isArray(valor)
      ? antes.length === valor.length && antes.slice().sort().every(function(v, i){ return v === valor.slice().sort()[i]; })
      : antes === valor;
    if (iguales) return;
    const previo = Array.isArray(antes) ? antes.slice() : antes, nuevo = Array.isArray(valor) ? valor.slice() : valor;
    const extrasCambio = (extras || []).map(function(x){ return { obj: x.obj, clave: x.clave, antes: x.obj[x.clave], valor: x.valor }; });
    cambios.push({ obj: obj, clave: clave, antes: previo, valor: nuevo, extras: extrasCambio });
    grupos.push({ obj: obj, campo: clave, clave: claveCampo, valor: nuevo, original: previo,
      extras: extrasCambio.map(function(x){ return { clave: x.clave, valor: x.antes }; }), ops: grupo || [op] });
    ops.push(op);
  }
  Object.keys(p.profundidad).forEach(function(k){
    const casilla = Number(k), valor = p.profundidad[k], s = m.slots[casilla];
    agregar(s, 'prof', valor, { op: 'campo', nombre: 'profundidad', casilla: casilla, valor: valor }, null, 'preset-prof:' + casilla,
      [{ obj: s, clave: 'x', valor: valor }]);
  });
  Object.keys(p.flechas).forEach(function(k){
    const casilla = Number(k), s = m.slots[casilla], valor = p.flechas[k];
    const antes = Array.isArray(s.flechas) ? s.flechas : [];
    const mismos = antes.length === valor.length && antes.slice().sort().every(function(v, i){ return v === valor.slice().sort()[i]; });
    if (mismos) return;
    cambios.push({ obj: s, clave: 'flechas', antes: antes.slice(), valor: valor.slice() });
    const opsFlechas = [];
    FLECHAS.forEach(function(dir, indice){
      const op = { op: 'campo', nombre: 'flechasAtaque', casilla: casilla, indice: indice, valor: valor.indexOf(dir) >= 0 ? 1 : 0 };
      ops.push(op); opsFlechas.push(op);
    });
    grupos.push({ obj: s, campo: 'flechas', clave: 'flechas:' + casilla, valor: valor.slice().sort(), original: antes.slice().sort(), ops: opsFlechas });
  });
  Object.keys(p.actitud).forEach(function(k){
    const casilla = Number(k), valor = p.actitud[k], s = m.slots[casilla];
    agregar(s, 'act', valor, { op: 'campo', nombre: 'actitudDefensiva', casilla: casilla, valor: valor }, null, 'ind:' + casilla + ':act');
  });
  Object.keys(p.ajustes).forEach(function(k){
    const campo = AJUSTE_PUENTE_RAPIDA[k], valor = p.ajustes[k];
    if (!campo) return;
    agregar(m.aj, k, valor, { op: 'campo', nombre: campo, valor: valor }, null, 'ajuste:' + k);
  });
  return {
    ops: ops,
    grupos: grupos,
    cambios: cambios,
    aplicar: function(){
      cambios.forEach(function(c){
        c.obj[c.clave] = Array.isArray(c.valor) ? c.valor.slice() : c.valor;
        (c.extras || []).forEach(function(x){ x.obj[x.clave] = x.valor; });
      });
    },
    deshacer: function(){
      cambios.slice().reverse().forEach(function(c){
        c.obj[c.clave] = Array.isArray(c.antes) ? c.antes.slice() : c.antes;
        (c.extras || []).forEach(function(x){ x.obj[x.clave] = x.antes; });
      });
    },
  };
}
const MSG_PAUSA_DEFECTO = 'Mejoras pausadas: la estrategia por defecto no se puede cambiar ahora. La del partido sí.';
const TEXTO_MOMENTO = {
  previa: {
    reloj: 'Previa',
    txt: 'Antes del partido. Si la pantalla de alineación está abierta, lo que envíes se aplica al instante. Se ven titulares, banca y reservas.',
  },
  jugando: {
    reloj: 'Jugando',
    txt: 'Balón en juego. Puedes armar y enviar: queda en espera hasta que se abra la pantalla de alineación, y se puede cancelar mientras tanto.',
  },
  pausa: {
    reloj: 'Pausa',
    txt: 'Pausa. Si la pantalla de alineación está abierta se aplica ahora; las sustituciones entran cuando se reanude el juego.',
  },
  entretiempo: {
    reloj: 'Entretiempo',
    txt: 'Entretiempo. Si la pantalla de alineación está abierta se aplica ahora; las sustituciones entran al empezar el segundo tiempo.',
  },
  menu: {
    reloj: 'Menú del juego',
    txt: 'El juego no está en un partido en curso. Abre la pantalla de alineación para poder escribir.',
  },
};
const ICONO = {
  cerrar: '<svg class="icn" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  check: '<svg class="icn" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  shield: '<svg class="icn" viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 8.7 8 9 4.6-.3 8-4 8-9V5l-8-3Z"/></svg>',
  engranaje: '<svg class="icn" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  sinConexion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2.01-1.52"/><path d="M2 8.82a15 15 0 0 1 4.18-2.64"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/></svg>',
  cerrado: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59c-.01.05-.01.1-.02.15C2.6 9.42 2 14.46 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.41-1.41A2 2 0 0 1 9.83 16h4.34a2 2 0 0 1 1.41.59L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.55-.6-6.58-.69-7.26a4 4 0 0 0-3.99-3.74Z"/></svg>',
  sinPartido: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>',
  cargando: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.22-8.56"/></svg>',
  alerta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
  calendarioReloj: '<svg class="icn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 2v3"/><path d="M17 15.5v1.7l1 .625"/><path d="M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935"/><path d="M3 9h9.873"/><path d="M8 2v3"/><circle cx="17" cy="17" r="5"/></svg>',
  recargar: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
  swap: '<svg class="icn" viewBox="0 0 24 24"><path d="M4 8h13"/><path d="m14 4 4 4-4 4"/><path d="M20 16H7"/><path d="m10 12-4 4 4 4"/></svg>',
  lista: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 2 2 4-4"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>',
  agrandar: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/></svg>',
  achicar: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/></svg>',
};

/* ---------- estado del panel ---------- */
const D = {
  abierto: false,
  inline: false,
  canchaGrande: false,     // CANCHAMOVIL: cancha a todo el ancho en el teléfono
  host: null,
  fuente: 'vivo',          // vivo | defecto
  url: URL_POR_DEFECTO,
  conexion: 'iniciando',   // iniciando | ok | juego-cerrado | sin-partido | sin-conexion
  error: null,
  fallos: 0,               // intentos fallidos seguidos contra el puente
  probado: false,          // el admin ya tocó «Probar» en el panel Conexión
  panelConexion: false,    // panel de URL del puente (solo admin)
  avisoVivo: false,        // FV28: aviso bloqueante (presidente, defecto, equipo en vivo)
  confirmModo: null,       // P1: confirmación dentro del panel en páginas sin confirm global
  st: null,                // estado que informa el puente
  firma: null,             // JSON del estado, para releer solo cuando cambia algo
  equipos: {},             // {local: modelo, visitante: modelo}
  mio: null, rival: null,
  lado: 'local',
  ladoMio: 'local',
  eleccionManual: false,   // solo la Tool deja elegir el lado a editar
  nombresPropios: new Map(), // registro -> jugador del propio equipo
  nombresRival: new Map(),  // registro -> jugador del rival TSC resuelto
  plantillasPublicadas: [],
  equiposTsc: [],
  partidoProgramado: null,
  datosProgramados: null,
  siguientePartido: false,
  teamIdProgramado: null,
  plantillaPropia: null,
  plantillaRival: null,
  pedidoProgramado: null,
  programadosAdmin: [],
  progModeloBase: null,     // PROG_UX: copia del modelo por defecto para reiniciar el programado
  progAplicado: null,       // PROG_UX: huella del pedido programado ya reflejado en la cancha
  cambiosBase: null,        // PROG_UX: estado editable antes de los cambios pendientes
  enviadoAbierto: false,
  defectoExterno: false,
  datosDefectoExterno: null,
  nombresSeq: 0,
  registrosPropios: new Set(),
  equipoPropio: '',
  nombrePropio: '',
  capa: 'estado',
  sel: null, banca: null, ver: null, cmp: null,
  menu: null, indSlot: null, menuNivel: null,
  flechaMarca: null,        // FV52: { casilla, dir } con dos activas, marcada para cambiar
  prev: null,               // vista previa de una opción sobre la cancha
  lanzadorDetalle: null,
  modoIntercambio: null,    // FV24B: { casilla } mientras se elige el otro titular
  modoCambio: null,         // FV53B1: { casilla } desde «Cambiar o intercambiar», espera destino
  rivalAbierta: false,      // FV36: la lista «Marca a» del jugador está desplegada
  pedidoAbierto: false,
  pedido: null,             // FV23B: pedido propio enviado (presidente)
  pedidosAdmin: [],         // FV23B: pedidos pendientes (admin)
  pedidosListo: false,      // FV23B: ya llegó la primera lista de pendientes
  pedidoVer: null,          // FV23B: pedido con «Ver cambios» abierto
  pedidoAplicando: null,    // FV23B: id que se está aprobando
  pedidoMsg: null,          // FV23B: resultado de aprobar/rechazar
  lectura: null,            // FV23B: última lectura cruda del puente (firma base)
  modoAutoPrevio: null,
  esqSel: null, varSel: null, variantes: null,
  order: [], sent: [], msg: null,
  salidos: [],
  aplicando: false,
  arrastrado: false,
  autoPausa: false,
  releerPendiente: false,
  huellaLectura: null,      // FV38: huella (/estado) de la lectura que muestra el panel
  avisoCambio: false,       // FV38: el juego cambió y el panel no relee solo
  relecturaPropia: false,   // FV38: relectura que pedimos nosotros (no avisa)
  canchaFirma: null,        // FV24C: posiciones de los puntos en el último pintado
  ordenBase: null,          // FV52B: orden del plantel al abrir la fuente defecto (base de bancaSwaps)
  estadoCrudo: null,        // FV25: cuerpo de /estado de la última lectura (lo publica el admin)
  lecturaCruda: null,       // FV25: cuerpo de /leer?lado=ambos de la última lectura
  lecturaPublicar: null,    // FV40: lectura que publica el admin (sigue al juego, no al panel)
  esperandoPublicacion: false, // FV40: el presidente espera la alineación nueva de Luis
  firmasPublicadas: null,   // FV25: firmas publicadas junto con esa lectura (el pedido las usa)
  ultimaConsultaEn: 0,      // R1: hora local de la última respuesta válida del puente (solo para el texto de edad del admin)
};
let _timer = 0;
let _consultando = false;
let _oyentes = false;
let _arrastre = null;
/* FV36: tras arrastrar un jugador, el clic que llega después no abre su ficha.
   La marca vence sola: un clic fuera de la ventana no se suprime. */
const MS_CLIC_TRAS_ARRASTRE = 500;
let _clicPendiente = 0;
function clicTrasArrastreSuprimido(ahora){
  if (!_clicPendiente) return false;
  const dentro = ahora <= _clicPendiente;
  _clicPendiente = 0;
  return dentro;
}
let _pedidoFocus = null;
let _enviadoFocus = null;
let _progSyncSeq = 0;
let _propios = null;       // promesa de carga del plantel propio (FV21)
let _propiosTeam = null;   // teamId con el que se cargaron los registros propios
let _propiosListo = false; // ya se intentó cargar (aunque el plantel venga vacío)
let _pedidosPropiosStop = null;   // FV23B: suscripción a los pedidos propios
let _pedidosAdminStop = null;     // FV23B: suscripción a los pedidos pendientes
let _pedidoTick = 0;              // FV23B: cuenta atrás del pedido pendiente
let _pedidoProgStop = null;       // FV48: suscripción al pedido programado propio
let _progAdminStop = null;        // FV48: suscripción a los pedidos programados activos (admin)
let _progAdminClave = null;
let _progAdminSeq = 0;

/* ---------- ayudas ---------- */
function util(){ return (window.MEJORAS_EDITOR && window.MEJORAS_EDITOR.vivo) || null; }
function esc(v){ return escHtml(v); }
function escA(v){ return escAttr(v); }
function num(v){ if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function reg(v){ const n = Number(String(v == null ? '' : v).replace(/^r/i, '')); return Number.isFinite(n) ? n : null; }
function baseUrl(){ return String(D.url || URL_POR_DEFECTO).replace(/\/+$/, ''); }
function esDefecto(){ return D.fuente === 'defecto'; }
function esProgramado(){ return D.fuente === 'programado'; }
function esBaseDefecto(){ return esDefecto() || esProgramado(); }
/* PAUSA_VIVO: con la pausa de mejoras solo se bloquea la edición y la confirmación del modo
   Por defecto. Próximo partido y la vista en vivo siguen disponibles. */
function defectoPausado(){
  if (!esDefecto()) return false;
  if (typeof esAdmin === 'function' && esAdmin()) return false;
  try {
    const m = (typeof window !== 'undefined' && window) ? window.MEJORAS_EDITOR : null;
    return !!(m && m.pausa && typeof m.pausa.activa === 'function' && m.pausa.activa());
  } catch(e){ return false; }
}
function enPartido(){ return !esDefecto() && !!(D.st && D.st.partidoEmpezado); }
function esVivoActivo(){ return !esBaseDefecto() && !!(D.conexion === 'ok' && partidoActivo(D.st)); }

/* Próximo partido del calendario. Pura: recibe datos ya leídos por db.js y
   devuelve el rival TSC. Los cruces sin equipo todavía son un resultado
   explícito para que la UI pueda explicar por qué no ofrece programación.
   Sin `today`, usa la fecha de Lima (UTC-5): `scheduledDate` está en esa zona,
   no en la del visor ni en UTC (desde las 19:00 de Lima UTC ya es mañana). */
function proximoPartidoEquipo(teamId, matches, today){
  const id = String(teamId == null ? '' : teamId);
  const lista = Array.isArray(matches) ? matches : [];
  const hoy = String(today || new Date(Date.now() - 5*3600*1000).toISOString().slice(0,10));
  const propios = lista.filter(function(m){
    if (!m || m.goalsA != null || m.goalsB != null) return false;
    if (m.live) return false;
    const local = m.teamA != null && String(m.teamA) === id;
    const visita = m.teamB != null && String(m.teamB) === id;
    return local || visita;
  }).sort(function(a,b){
    const ka = String(a.scheduledDate || '9999-99-99') + 'T' + String(a.scheduledTime || '00:00').slice(0,5);
    const kb = String(b.scheduledDate || '9999-99-99') + 'T' + String(b.scheduledTime || '00:00').slice(0,5);
    return ka < kb ? -1 : ka > kb ? 1 : Number(a.roundIdx || 0) - Number(b.roundIdx || 0);
  });
  const m = propios.find(function(x){ return !x.scheduledDate || String(x.scheduledDate) >= hoy; });
  if (!m) return null;
  const esLocal = String(m.teamA) === id;
  const rivalId = esLocal ? m.teamB : m.teamA;
  if (rivalId == null || rivalId === '') return { match: m, rivalId: null, motivo: 'por_definir' };
  return { match: m, rivalId: rivalId, motivo: null };
}
/* FV32: el puente deja `partidoCargado: true` aunque el juego ya esté en el menú
   (los registros de los equipos siguen en memoria). Un partido está ACTIVO si
   está cargado y hay alineación abierta (previa, pausa o entretiempo) o partido
   empezado (jugando o pausa). Sin esos campos (datos viejos o fixtures) queda el
   criterio anterior: solo partidoCargado. Función única: todo lo que decide «en
   vivo» / «sin partido» la usa. */
function partidoActivo(st){
  if (!st || st.partidoCargado === false) return false;
  if (st.alineacionAbierta === undefined && st.partidoEmpezado === undefined) return true;
  return !!(st.alineacionAbierta || st.partidoEmpezado);
}
/* Con partido cargado se dibuja la cancha, la lista y el pedido. En los demás
   estados (sin puente, juego cerrado o juego abierto sin partido) no hay
   alineación real: el panel muestra solo la tarjeta del estado. Con la fuente
   «defecto» el modelo viene de la formación publicada y siempre hay cancha. */
function hayPartido(){
  if (esDefecto()) return !!D.mio;
  if (esProgramado()) return !!D.mio;
  return !!(D.conexion === 'ok' && partidoActivo(D.st) && D.mio);
}
/* «AUTH» es un `let` de nivel superior de js/auth.js: no es propiedad de
   window (igual que en el resto de la app, se consulta con typeof). */
function esAdmin(){
  return typeof AUTH !== 'undefined' && !!AUTH && AUTH.role === 'admin';
}
function esPresidente(){
  return typeof AUTH !== 'undefined' && !!AUTH && AUTH.role === 'president';
}
function esLogueado(){
  return typeof AUTH !== 'undefined' && !!AUTH && !!AUTH.user;
}
/* Jugadores del lado que están en el plantel publicado del usuario. Se mira
   sobre los 11 titulares: con 5 o más el lado es el suyo (el plantel del
   presidente puede estar desactualizado y faltar algún titular, pero no la
   mitad del equipo). */
function idDeCasilla(m, casilla){
  const s = m && m.slots ? m.slots[casilla] : null;
  if (s && s.id != null) return num(s.id);
  const idx = (m && m.orden) ? m.orden[casilla] : null;
  return (m && m.ids && idx != null && m.ids[idx] != null) ? num(m.ids[idx]) : null;
}
function jugadoresPropiosEn(m, registros){
  if (!m || !registros || !registros.size) return 0;
  let n = 0;
  for (let i = 0; i < 11; i++){
    const id = idDeCasilla(m, i);
    if (id != null && registros.has(id)) n++;
  }
  return n;
}
function jugadoresPropiosDe(m){
  return jugadoresPropiosEn(m, D.registrosPropios);
}
function esMiEquipoEn(m, registros){
  return jugadoresPropiosEn(m, registros) >= 5;
}
function esMiEquipo(m){
  return esMiEquipoEn(m, D.registrosPropios);
}
/* FV21: estado del botón «Formación» de Mejoras. Abre en vivo solo con el
   partido cargado; el presidente además necesita que uno de los dos lados sea
   su equipo (no basta `D.mio`: `asignarLados` cae en el lado con más jugadores
   suyos aunque el partido no sea suyo). Sin partido, juego cerrado, sin puente
   o partido ajeno → no conectado y sin equipos (no se marcan condiciones).
   El admin edita cualquier partido cargado. Función pura: la prueban los tests
   de tools con un D de mentira. */
function estadoBotonDe(d, admin, presidente){
  const equipos = (d && d.equipos) || {};
  const lados = Object.keys(equipos);
  const conectado = !!(d && d.conexion === 'ok' && d.mio && d.st
    && partidoActivo(d.st) && lados.length
    && (admin || (presidente && lados.some(function(l){ return esMiEquipoEn(equipos[l], d.registrosPropios); }))));
  return {
    conectado: conectado,
    equipos: conectado ? lados.map(function(l){
      const eq = equipos[l] || {};
      return {
        ids: Array.isArray(eq.ids) ? eq.ids.slice() : [],
        condiciones: Array.isArray(eq.cond) ? eq.cond.slice() : null,
        semanas: Array.isArray(eq.sem) ? eq.sem.slice() : null,
        // FV35: energía acumulada por índice de plantel (100 = fresco).
        fatiga: Array.isArray(eq.fat) ? eq.fat.slice() : null,
        // BARRA_FATIGA: fatiga oculta H por índice de plantel (0 = fresco).
        fatigaOculta: Array.isArray(eq.fatOculta) ? eq.fatOculta.slice() : null,
      };
    }) : [],
  };
}
/* El admin edita los dos lados. El presidente, solo el lado que coincide con
   su plantel publicado; cualquier otro caso queda en solo lectura. FV23B: con
   un pedido pendiente la cola queda bloqueada (solo se puede cancelar). */
function puedeEditar(){
  if (esBaseDefecto()){
    if (esDefecto() && defectoPausado()) return false;
    return !!D.mio && (!D.defectoExterno || (esProgramado() && esAdmin()));
  }
  if (bloqueadoPorPedido()) return false;
  if (!hayPartido()) return false;
  if (esAdmin()) return true;
  return esPresidente() && esMiEquipo(D.mio);
}
/* El panel de conexión (URL del puente) es solo para admin. */
function puedeConfigurarConexion(){
  return esAdmin();
}
function olvidarEquipos(){
  D.equipos = {}; D.mio = null; D.rival = null;
  D.sel = null; D.banca = null; D.ver = null; D.cmp = null; D.menu = null;
  D.esqSel = null; D.varSel = null; D.indSlot = null; D.menuNivel = null; D.prev = null;
  D.modoIntercambio = null;
  D.modoCambio = null;
  D.nombresRival = new Map();
  D.ordenBase = null;
  D.nombrePropio = '';
  D.lectura = null;
  D.lecturaCruda = null; D.firmasPublicadas = null;
  D.huellaLectura = null; D.avisoCambio = false;   // FV38
  D.lecturaPublicar = null; D.esperandoPublicacion = false;   // FV40
  if (typeof pararProgramadosAdmin === 'function') pararProgramadosAdmin();
}
function puedeEscribir(){
  if (D.defectoExterno) return false;
  if (esProgramado()) return false;
  if (esDefecto()) return true;
  const st = D.st || {};
  if (typeof st.puedeEscribir === 'boolean') return st.puedeEscribir;
  return !!st.alineacionAbierta;
}
function momentoActual(){
  const st = D.st; if (!st) return null;
  const m = String(st.momento || '').toLowerCase();
  if (TEXTO_MOMENTO[m]) return m;
  if (!st.partidoEmpezado) return 'previa';
  if (st.pausa) return 'pausa';
  return 'jugando';
}
function msg(texto, aviso){ D.msg = { t: String(texto == null ? '' : texto), w: !!aviso }; }
function esVertical(){
  try { return !!(window.matchMedia && window.matchMedia('(max-width:859.98px)').matches); }
  catch(e){ return false; }
}
/* CANCHAMOVIL: el mismo corte del bloque FV33 de formacion-vivo.css. */
function esTelefonoFormacion(){
  try { return !!(window.matchMedia && window.matchMedia(MQ_TELEFONO_FORMACION).matches); }
  catch(e){ return false; }
}
function leerCanchaGrande(){
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(CLAVE_CANCHA_GRANDE) === '1'; }
  catch(e){ return false; }
}
function guardarCanchaGrande(v){
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(CLAVE_CANCHA_GRANDE, v ? '1' : '0'); }
  catch(e){}
}
function filaLateral(lat){
  const u = util();
  if (u && u.filaLateral) return u.filaLateral(lat);
  return Math.max(1, Math.min(47, Math.round(1 + (Number(lat) - 6) * 46 / 93)));
}
function latDeFila(fila){
  const u = util();
  if (u && u.latDeFila) return u.latDeFila(fila);
  return Math.max(6, Math.min(99, Math.round(6 + (fila - 1) * 93 / 46)));
}

/* ---------- puente ---------- */

/* Petición al puente con tope de tiempo. Los errores del puente se muestran
   tal cual: si el cuerpo trae `error` o `errores`, ese texto se propaga. */
async function pedirJson(ruta, opciones){
  const op = opciones || {};
  const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
  const temporizador = ctrl ? setTimeout(function(){ try { ctrl.abort(); } catch(e){} }, op.tope || 8000) : 0;
  const cabeceras = {};
  if (op.body != null) cabeceras['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(baseUrl() + ruta, {
      method: op.method || 'GET',
      cache: 'no-store',
      headers: cabeceras,
      body: op.body != null ? JSON.stringify(op.body) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
    });
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
  const texto = await res.text();
  let json = null;
  try { json = texto ? JSON.parse(texto) : null; } catch(e){ json = null; }
  if (!res.ok){
    const detalle = json
      ? (Array.isArray(json.errores) ? json.errores.join(' · ') : (json.errores || json.error || ''))
      : '';
    throw new Error(detalle || ('El puente respondió HTTP ' + res.status + (texto ? ': ' + texto.slice(0, 240) : '')));
  }
  if (!json) throw new Error('El puente respondió algo que no es JSON.');
  return json;
}

/* EQUIPO del contrato -> modelo del panel. Acepta también la forma cruda de
   pes5_vivo.leer_equipo (titulares + campos) para no depender de detalles. */
function modeloDe(eq, lado){
  if (!eq) return null;
  const campos = eq.campos || {};
  const ids = Array.isArray(eq.ids) ? eq.ids.slice(0, 32).map(function(v){ return num(v); }) : [];
  const orden = [];
  if (Array.isArray(eq.orden) && eq.orden.length >= 32){
    for (let i = 0; i < 32; i++) orden.push(num(eq.orden[i]) || 0);
  }
  /* FV5: las 11 casillas siempre salen del puente. Se acepta `slots` (forma
     del contrato) o `titulares` (forma cruda) y, si falta alguna, se completa
     con la otra lista o con los campos sueltos del registro: nunca se descarta
     una casilla por no tener nombre ni por no ser del plantel del presidente. */
  const crudos = [];
  for (let i = 0; i < 11; i++){
    const deSlot = Array.isArray(eq.slots) ? eq.slots[i] : null;
    const deTitular = Array.isArray(eq.titulares) ? eq.titulares[i] : null;
    crudos.push(deSlot || deTitular || {});
  }
  if (!orden.length){
    // sin orden utilizable: cada casilla es su propio índice
    for (let i = 0; i < 32; i++) orden.push(i);
    crudos.forEach(function(c, i){
      const ind = num(c && c.indice);
      if (i < 32 && ind != null) orden[i] = ind;
    });
  }
  const slots = [];
  for (let i = 0; i < 11; i++){
    const c = crudos[i] || {};
    let prof = num(c.prof);
    if (prof == null && campos.profundidad) prof = num(campos.profundidad[i]);
    let lat = num(c.lat);
    if (lat == null && campos.lateral) lat = num(campos.lateral[i]);
    const codigo = num(c.codigo) != null ? num(c.codigo) : (campos.posicion ? num(campos.posicion[i]) : null);
    const posCrudo = c.pos == null ? '' : String(c.pos).trim().toUpperCase();
    let sigla = posCrudo && posCrudo !== 'NULL' && posCrudo !== 'UNDEFINED' ? posCrudo : '';
    if (!sigla && codigo != null) sigla = CODIGO_SIGLA[codigo] || '';
    const flechas = Array.isArray(c.flechas)
      ? c.flechas.filter(function(f){ return typeof f === 'string'; })
      : flechasDeBytes(campos.flechasAtaque && campos.flechasAtaque[i]);
    let act = num(c.act);
    if (act == null && campos.actitudDefensiva) act = num(campos.actitudDefensiva[i]);
    let mark = num(c.mark);
    if (mark == null && campos.marcaje) mark = num(campos.marcaje[i]);
    let rival = num(c.rival);
    if (rival == null && campos.rivalMarcado) rival = num(campos.rivalMarcado[i]);
    if (rival === 255) rival = null;
    if (prof == null) prof = i === 0 ? 1 : 8;
    const profFinal = Math.max(2, Math.min(47, Math.round(prof) || (i === 0 ? 1 : 2)));
    const indice = orden[i] == null ? i : orden[i];
    // El id del slot manda; si el puente no lo trae en `slots`, sale del
    // registro (`ids`) por el índice de plantel de la casilla.
    let id = num(c.id);
    if (id == null && ids[indice] != null) id = num(ids[indice]);
    const s = {
      casilla: i,
      indice: indice,
      id: id,
      prof: profFinal,
      lat: lat == null ? null : Math.max(6, Math.min(99, Math.round(lat))),
      pos: sigla || (i === 0 ? 'PT' : 'CC'),
      codigo: codigo,
      flechas: flechas.slice(0, 2),
      act: act == null ? 1 : Math.max(0, Math.min(2, act)),
      mark: mark == null ? 0 : Math.max(0, Math.min(3, mark)),
      rival: rival,
    };
    s.x = s.prof;
    s.y = (i === 0 || s.lat == null) ? 24 : filaLateral(s.lat);
    slots.push(s);
  }
  /* FV8: familia de medio por banda de la formación de partida. Se lee del
     puente (`eq.bandas`) o de las posiciones, y una banda sin medio declarado
     vale `ci`: DLI/DLD solo si la formación de partida los traía. Queda fijada
     en la lista de casillas para que el selector no la cambie al pasar un
     medio a otra posición (solo la recalcula otra variante o esta lectura). */
  const bandasEq = (eq.bandas && typeof eq.bandas === 'object') ? eq.bandas : null;
  const u = util();
  const bandasVivas = (u && u.modoBandas) ? u.modoBandas(slots) : null;
  slots.bandasBase = {
    izq: (bandasEq ? bandasEq.izq : (bandasVivas && bandasVivas.izq)) === 'dl' ? 'dl' : 'ci',
    der: (bandasEq ? bandasEq.der : (bandasVivas && bandasVivas.der)) === 'dl' ? 'dl' : 'ci',
  };
  /* FV10: familia que la lectura vio en los códigos del juego. Si la familia de
     partida (`bandasBase`) ya no coincide porque el panel pasó el DLI a otra
     posición, la petición la declara al puente para poder volver atrás. */
  slots.bandasVivas = {
    izq: (bandasVivas && bandasVivas.izq) === 'dl' ? 'dl' : 'ci',
    der: (bandasVivas && bandasVivas.der) === 'dl' ? 'dl' : 'ci',
  };
  const cab = eq.cabecera || {};
  const lanz = cab.lanzadores || {};
  const aj = eq.ajustes || {};
  /* El contrato del puente da los lanzadores como {ckl, ckr, tll, tlc, pk} y la
     forma cruda de pes5_vivo como {cornerIzquierdo, cornerDerecho, …}; se aceptan
     las dos, con números (índice de plantel) o con {indice}. */
  const lanzador = function(corto, largo){
    const v = lanz[corto] != null ? lanz[corto] : lanz[largo];
    return indiceDe(v, cab[largo]);
  };
  const ajustes = {};
  AJUSTES.forEach(function(a){
    let v = num(aj[a[0]]);
    if (v == null && campos[a[1]] != null) v = num(campos[a[1]]);
    ajustes[a[0]] = v == null ? 0 : v;
  });
  ajustes.libero = num(aj.libero) != null ? num(aj.libero) : (num(campos.libero) != null ? num(campos.libero) : 1);
  const modo = num(cab.modo && cab.modo.codigo != null ? cab.modo.codigo : cab.modo) || 0;
  ajustes.modo = num(aj.modo) != null ? num(aj.modo) : modo;
  const capitan = indiceDe(cab.capitan, null);
  return {
    lado: String(eq.lado || lado || 'local').toLowerCase(),
    pes5ClubIdx: num(eq.pes5ClubIdx),
    ids: ids,
    orden: orden,
    slots: slots,
    cambiosRestantes: num(eq.cambiosRestantes),
    maxCambios: num(eq.maxCambios),
    cola: Array.isArray(eq.cola) ? eq.cola.slice(0, 7).map(function(q){ return { entra: num(q.entra), sale: num(q.sale) }; }) : [],
    cab: {
      botones: Array.isArray(cab.botones)
        ? cab.botones.slice(0, 4).map(function(b){ return num(b && b.codigo != null ? b.codigo : b) || 0; })
        : [0, 0, 0, 0],
      modo: num(cab.modo && cab.modo.codigo != null ? cab.modo.codigo : cab.modo) || 0,
      lanzadores: {
        ckl: lanzador('ckl', 'cornerIzquierdo'),
        ckr: lanzador('ckr', 'cornerDerecho'),
        tll: lanzador('tll', 'tiroLibreLargo'),
        tlc: lanzador('tlc', 'tiroLibreCorto'),
        pk: lanzador('pk', 'penal'),
        cap: indiceDe(lanz.cap, capitan),
      },
      capitan: indiceDe(lanz.cap, capitan),
    },
    aj: ajustes,
    cond: Array.isArray(eq.estadoJugador) ? eq.estadoJugador.map(function(v){ return num(v); }) : null,
    /* FV29: semanas de baja por índice de plantel (0 = sano). Si el puente no las
       trae (versión anterior), queda null y todo sigue igual, sin semanas. */
    sem: Array.isArray(eq.semanasLesion)
      ? eq.semanasLesion.map(function(v){ const n = num(v); return n != null && n > 0 ? n : 0; })
      : null,
    /* FV35: energía acumulada entre partidos por índice de plantel (100 =
       fresco). Si el puente no la trae, queda null y no se muestra nada. */
    fat: Array.isArray(eq.fatiga)
      ? eq.fatiga.map(function(v){ const n = num(v); return n == null ? null : Math.max(0, Math.min(100, n)); })
      : null,
    /* FATIGA_FIN: fatiga oculta H (0 = fresco, mayor = más cansado). */
    fatOculta: Array.isArray(eq.fatigaOculta)
      ? eq.fatigaOculta.map(function(v){ const n = num(v); return n == null ? null : Math.max(0, n); })
      : null,
    /* FATIGA_WEB: la resistencia del partido conserva los campos históricos
       y añade ini24/act24 (u24) y attr327. */
    res: Array.isArray(eq.resistencia) ? eq.resistencia.map(function(r){
      return r ? {
        actual: num(r.actual),
        max: num(r.maxSaque),
        ini24: num(r.ini24),
        act24: num(r.act24),
        attr327: num(r.attr327),
      } : null;
    }) : null,
  };
}
/* FV10: la familia de partida sobrevive a la relectura que sigue a un cambio
   hecho desde acá. El puente informa `bandas` con los códigos que el juego
   tiene AHORA: si un DLI se pasó a CC, esa banda deja de declarar DLI y
   `bandas` pasa a `ci`. Eso no es una formación nueva, así que la web conserva
   la familia que traía mientras la alineación siga siendo la misma (mismos
   jugadores en las mismas casillas) y el cambio sea de una sola casilla. Una
   variante reescribe las 11 y un partido nuevo cambia el orden: ahí se
   recalcula. */
function mismaAlineacion(prev, hoy){
  if (!prev || !hoy || !prev.orden || !hoy.orden) return false;
  if (prev.orden.length !== hoy.orden.length) return false;
  for (let i = 0; i < prev.orden.length; i++) if (prev.orden[i] !== hoy.orden[i]) return false;
  return true;
}
function casillasCambiadas(prev, hoy){
  let n = 0;
  for (let i = 0; i < 11; i++){
    const a = prev.slots[i], b = hoy.slots[i];
    if (!a || !b || a.prof !== b.prof || a.lat !== b.lat || a.codigo !== b.codigo) n++;
  }
  return n;
}
function conservarBandasBase(prev, hoy){
  if (!prev || !hoy || !prev.slots.bandasBase) return;
  if (!mismaAlineacion(prev, hoy)) return;
  if (casillasCambiadas(prev, hoy) > 1) return;
  hoy.slots.bandasBase = { izq: prev.slots.bandasBase.izq, der: prev.slots.bandasBase.der };
}
/* Capitán y lanzadores: el contrato los da como índice de plantel; la forma
   cruda los da como {indice, id, casilla}. */
function indiceDe(a, b){
  let v = a != null ? a : b;
  if (v && typeof v === 'object') v = v.indice != null ? v.indice : v.indicePlantel;
  const n = num(v);
  return n == null ? null : n;
}
function flechasDeBytes(bytes){
  if (!Array.isArray(bytes) || !bytes.length) return [];
  const out = [];
  for (let j = 0; j < bytes.length && j < FLECHAS.length; j++) if (num(bytes[j])) out.push(FLECHAS[j]);
  return out;
}
function bytesDeFlechas(dirs){
  const activas = Array.isArray(dirs) ? dirs : [];
  return FLECHAS.map(function(dir){ return activas.indexOf(dir) >= 0 ? 1 : 0; });
}

/* ---------- fuente «defecto» ----------
   La formación por defecto sale de la formación publicada por la Tool
   (FORMACION_PUBLICADA.formacionCompleta.bloques.principal) y del borrador que
   abre Mejoras (FORM.draft + banca). Acá se arma el mismo modelo que devuelve
   el puente para que cancha, menús, plantel, cola y ficha sean el mismo código.
   Al confirmar, el modelo vuelve al borrador y a la táctica publicada; el
   pedido lo arma js/mejoras-page.js con armarTacticaPedido y confirmFormation,
   igual que antes. */
function apiDefecto(){
  const e = window.MEJORAS_EDITOR;
  return (e && e.defecto) ? e.defecto : null;
}
function slotDefecto(bloque, casilla){
  if (!bloque || !Array.isArray(bloque.slots)) return null;
  return bloque.slots.find(function(s){ return Number(s && s.slot) === casilla; }) || null;
}
function modeloDefectoDe(datos){
  if (!datos || !datos.tactica || !datos.tactica.bloques) return null;
  const bloque = datos.tactica.bloques.principal;
  if (!bloque || !Array.isArray(bloque.slots)) return null;
  const players = Array.isArray(datos.players) ? datos.players : [];
  const ids = new Array(32).fill(null);
  const porRegistro = new Map();
  players.forEach(function(p){
    const slot = Number(p && p.slot);
    const registro = reg(p && p.id);
    if (registro == null || !Number.isInteger(slot) || slot < 0 || slot > 31) return;
    ids[slot] = registro;
    porRegistro.set(registro, slot);
  });
  const indiceDeId = function(id){ const r = reg(id); return r != null && porRegistro.has(r) ? porRegistro.get(r) : -1; };
  const orden = [];
  const push = function(i){ if (i != null && i >= 0 && i < 32 && orden.indexOf(i) < 0) orden.push(i); };
  (Array.isArray(datos.draft) ? datos.draft : []).slice(0, 11).forEach(function(s){ push(indiceDeId(s && s.id)); });
  (Array.isArray(datos.banca) ? datos.banca : []).forEach(function(id){ push(indiceDeId(id)); });
  for (let i = 0; i < 32; i++) push(i);
  while (orden.length < 32){ orden.push(orden.length); }
  const slots = [];
  for (let i = 0; i < 11; i++){
    const ts = slotDefecto(bloque, i) || {};
    const draftSlot = (Array.isArray(datos.draft) ? datos.draft[i] : null) || {};
    const prof = Math.max(2, Math.min(47, Math.round(num(draftSlot.x) != null ? num(draftSlot.x) : (num(ts.prof) || 2))));
    const lat = i === 0 ? null : Math.max(6, Math.min(99, Math.round(num(draftSlot.y) != null
      ? latDeFila(num(draftSlot.y))
      : (num(ts.lat) != null ? num(ts.lat) : 48))));
    const posDraft = draftSlot.pos == null ? '' : String(draftSlot.pos).trim().toUpperCase();
    const posTs = ts.posNombre == null ? '' : String(ts.posNombre).trim().toUpperCase();
    const posVal = v => v && v !== 'NULL' && v !== 'UNDEFINED' ? v : '';
    const pos = posVal(posDraft) || posVal(posTs) || CODIGO_SIGLA[ts.pos] || (i === 0 ? 'PT' : 'CC');
    const s = {
      casilla: i,
      indice: orden[i],
      id: ids[orden[i]],
      prof: prof,
      lat: lat,
      pos: pos,
      codigo: num(ts.pos),
      flechas: flechasDeBytes(ts.flechas),
      act: num(ts.actitudDef) == null ? 1 : Math.max(0, Math.min(2, num(ts.actitudDef))),
      mark: 0,
      rival: null,
    };
    s.x = s.prof;
    s.y = (i === 0 || s.lat == null) ? 24 : filaLateral(s.lat);
    slots.push(s);
  }
  const u = util();
  const bandasVivas = (u && u.modoBandas) ? u.modoBandas(slots) : null;
  slots.bandasBase = { izq: bandasVivas && bandasVivas.izq === 'dl' ? 'dl' : 'ci', der: bandasVivas && bandasVivas.der === 'dl' ? 'dl' : 'ci' };
  slots.bandasVivas = { izq: slots.bandasBase.izq, der: slots.bandasBase.der };
  const liberoBase = num(bloque.liberoSlot);
  const aj = {
    nivel: num(bloque.nivel) || 0,
    sistema: num(bloque.sistemaDef) || 0,
    linea: num(bloque.linea) || 0,
    presion: num(bloque.presion) || 0,
    offside: num(bloque.fueraJuego) || 0,
    contra: num(bloque.contra) || 0,
    libero: liberoBase == null || liberoBase === 255 ? 1 : liberoBase,
    modo: num(datos.tactica.estrategia && datos.tactica.estrategia.modo) || 0,
  };
  const botones = datos.tactica.estrategia && Array.isArray(datos.tactica.estrategia.botones)
    ? datos.tactica.estrategia.botones.slice(0, 4).map(function(v){ return num(v) || 0; })
    : [0, 0, 0, 0];
  while (botones.length < 4) botones.push(0);
  const lanzadoresBase = (datos.tactica && datos.tactica.lanzadores) || {};
  /* FV28 (lanzadores): la formación publicada guarda cada lanzador como CASILLA
     DE PLANTEL (0..31, la de pes5-editor), no como ID de registro. El índice del
     modelo es ese mismo número (ids[slot] = registro, orden usa slots), así que
     se toma tal cual, validando que haya jugador en esa casilla. Un valor fuera
     de 0..31 (p. ej. 255 = ninguno) queda sin lanzador. */
  const aIndice = function(casilla){
    const n = num(casilla);
    if (n == null || !Number.isInteger(n) || n < 0 || n > 31) return null;
    return ids[n] != null ? n : null;
  };
  const lanzadores = {};
  [['ckl', 'cornerIzq'], ['ckr', 'cornerDer'], ['tll', 'tlLargo'], ['tlc', 'tlCorto'], ['pk', 'penal'], ['cap', 'capitan']].forEach(function(par){
    lanzadores[par[0]] = aIndice(lanzadoresBase[par[1]]);
  });
  const nombres = new Map();
  players.forEach(function(p){
    const r = reg(p && p.id);
    if (r != null && p && String(p.name || '').trim()) nombres.set(r, jugadorPublicado(p));
  });
  return {
    lado: 'local',
    pes5ClubIdx: null,
    ids: ids,
    orden: orden,
    slots: slots,
    cambiosRestantes: null,
    cola: [],
    cab: { botones: botones, modo: aj.modo, lanzadores: lanzadores, capitan: lanzadores.cap },
    aj: aj,
    cond: null,
    res: null,
  };
}
function datosPublicadosPlantilla(plantilla, equipo){
  if (!plantilla) return null;
  const f = plantilla.formacion || {};
  const slots = (Array.isArray(f.slots) ? f.slots : []).slice().sort(function(a,b){ return Number(a.slot)-Number(b.slot); });
  if (!plantilla || !plantilla.formacionCompleta || !plantilla.formacionCompleta.bloques){
    // Plantillas publicadas anteriores a formacionCompleta conservan los
    // titulares y sus coordenadas en formacion.slots. Para la tarjeta Rival
    // alcanza con sintetizar los campos tácticos de solo lectura.
    if (!plantilla || !slots.length || !Array.isArray(plantilla.jugadores)) return null;
    const tacticalSlots = slots.map(function(s){
      return { slot: Number(s.slot), pos: s.pos, posNombre: s.posNombre, prof: s.prof, lat: s.lat, flechas: [], actitudDef: 1 };
    });
    plantilla = Object.assign({}, plantilla, { formacionCompleta: {
      bloques: { principal: { slots: tacticalSlots, nivel: 0, sistemaDef: 0, linea: 0, presion: 0, fueraJuego: 0, contra: 0, liberoSlot: 255 } },
      estrategia: { modo: 0, botones: [0, 0, 0, 0] }, lanzadores: {},
    }});
  }
  const draft = slots.map(function(s){
    // formacion.slots guarda `lat` en coordenadas PES5 (6..99), mientras que
    // el borrador que consume modeloDefectoDe espera la fila de la grilla
    // (1..47). `datosDefecto()` ya entrega esa fila; mantener aquí el mismo
    // formato evita empujar casi todos los titulares al borde al programar.
    const lateral = num(s.lat);
    const fila = lateral == null ? 24 : Math.max(1, Math.min(47, Math.round(1 + (lateral - 6) * 46 / 93)));
    // POSVAR: si la plantilla publicada no trae posNombre, la sigla sale del
    // codigo crudo pos con la tabla completa (nunca de la posicion natural/zonas).
    const posNombre = s.posNombre == null ? '' : String(s.posNombre).trim().toUpperCase();
    const posValida = posNombre && posNombre !== 'NULL' && posNombre !== 'UNDEFINED' ? posNombre : null;
    const posCodigo = num(s.pos);
    const pos = posValida || (posCodigo != null && typeof CODIGO_SIGLA !== 'undefined' ? CODIGO_SIGLA[posCodigo] : null) || null;
    return { id: 'r' + s.jugador, x: s.prof, y: fila, pos: pos };
  });
  return { tactica: plantilla.formacionCompleta, draft: draft, banca: [], players: plantilla.jugadores || [], equipo: equipo || { name: plantilla.teamName || plantilla.nombre || '' }, nombre: plantilla.teamName || plantilla.nombre || '' };
}
function instalarModeloProgramado(datosRival, partido){
  // El equipo propio conserva exactamente el modelo que cargó Por defecto.
  // No se vuelve a leer ni adaptar pes5_plantillas acá: ese único camino ya
  // armó D.mio, sus 32 jugadores, el orden de banca y las coordenadas.
  if (!D.mio) return false;
  D.fuente = 'programado'; D.conexion = 'programado';
  D.st = { partidoCargado: true, partidoEmpezado: false, alineacionAbierta: true, puedeEscribir: false };
  D.partidoProgramado = partido || null;
  D.equipos = { local: D.mio }; D.rival = null;
  D.lado = 'local'; D.ladoMio = 'local';
  D.nombresRival = new Map(); D.nombreRival = '';
  // FATIGA_COMP: condición y último partido guardados por competición en
  // pes5_plantillas. La competición sale del partido del calendario resuelto
  // por prepararProximoPartido; si no hay, no se lee ninguna (nunca se cae a
  // datos de otra competición).
  const compProg = (D.siguientePartido && D.siguientePartido.compId != null)
    ? String(D.siguientePartido.compId)
    : (partido && partido.compId != null ? String(partido.compId) : null);
  const compNomProg = (D.siguientePartido && D.siguientePartido.compName)
    ? String(D.siguientePartido.compName)
    : (partido && partido.compName ? String(partido.compName) : '');
  const matchProg = partido && partido.id != null
    ? String(partido.id)
    : (D.siguientePartido && D.siguientePartido.match && D.siguientePartido.match.id != null
      ? String(D.siguientePartido.match.id) : null);
  if (typeof aplicarDatosGuardados === 'function' && D.plantillaPropia){
    aplicarDatosGuardados(D.mio, D.plantillaPropia, compProg, compNomProg, matchProg);
  }
  if (datosRival){
    const rival = modeloDefectoDe(datosRival);
    if (rival){
      rival.lado = 'visitante'; D.rival = rival;
      D.nombreRival = datosRival.equipo && datosRival.equipo.name ? String(datosRival.equipo.name) : 'Equipo rival';
      (datosRival.players || []).forEach(function(p){ const id=reg(p && p.id); if(id!=null) D.nombresRival.set(id,jugadorPublicado(p)); });
      if (typeof aplicarDatosGuardados === 'function' && D.plantillaRival){
        aplicarDatosGuardados(rival, D.plantillaRival, compProg, compNomProg, matchProg);
      }
    }
  }
  if (!D.rival && D.datosProgramados && D.datosProgramados.rivalName) D.nombreRival = D.datosProgramados.rivalName;
  D.progModeloBase = clonarModeloBase(D.mio);
  D.progAplicado = null;
  return true;
}
/* FATIGA_COMP: vuelca la condición guardada por la Tool para la competición
   `compId` y el último partido (sEnd/jugo) de esa misma competición en un
   modelo de la formación programada. Lee `condicionPorComp[compId]` y
   `ultimoPartidoPorComp[compId]`; los campos planos legados se ignoran y
   nunca se cae a datos de otra competición. Devuelve false si no hay entrada
   para esa competición. Se asocia por id de jugador, nunca por índice de
   plantel: un save nuevo puede reordenar la plantilla.
   FATIGA_WEB_B: condición y último partido sólo forman pareja si
   `ultimoPartido.capturadoEn` es posterior a `condicion.capturadoEn` (en la
   semana real: previa N escribe condicion -> pitido final N escribe
   ultimoPartido). Si no hay ultimoPartido, es más viejo, o el jugador no está
   en `ultimoPartido.ids`, se conserva la F guardada como valor real (sin
   estimar, `fatEstimada = false`). */
/* Tres casos para cada jugador (BARRA_FATIGA, correcciones del coordinador):
     1. Hay pareja válida: `ultimoPartido` más nuevo que la condición, con el
        mismo matchId (si ambos lo traen), con al menos un jugo = true y con el
        jugador dentro -> F/H estimadas con estimarFatigaSiguiente (estimada).
     2. Si no, y el partido que se muestra es el de `condicion.matchId` (la
        previa todavía no jugada) -> F0/H0 reales (fatEstimada = false).
     3. Si no -> «sin dato» (F y H null).
   `matchId` es el partido programado que se muestra (partido.id). */
function aplicarDatosGuardados(m, doc, compId, compName, matchId){
  if (!m || !Array.isArray(m.ids) || !doc || typeof doc !== 'object') return false;
  const clave = compId == null ? '' : String(compId);
  if (!clave) return false;
  const mapaCond = doc.condicionPorComp && typeof doc.condicionPorComp === 'object'
    ? doc.condicionPorComp : null;
  const cond = mapaCond ? mapaCond[clave] : null;
  if (!cond || !Array.isArray(cond.ids)) return false;
  function millisDeSello(v){
    if (v == null) return null;
    try {
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (typeof v === 'string'){ const p = Date.parse(v); return Number.isFinite(p) ? p : null; }
      if (typeof v.toMillis === 'function'){
        const p = Number(v.toMillis());
        return Number.isFinite(p) ? p : null;
      }
      if (v instanceof Date){ const p = v.getTime(); return Number.isFinite(p) ? p : null; }
      if (typeof v.toDate === 'function'){
        const d = v.toDate();
        const p = d && typeof d.getTime === 'function' ? d.getTime() : null;
        return Number.isFinite(p) ? p : null;
      }
      const sec = typeof v.seconds === 'number' ? v.seconds
        : (typeof v._seconds === 'number' ? v._seconds : null);
      if (sec != null){
        const ns = typeof v.nanoseconds === 'number' ? v.nanoseconds
          : (typeof v._nanoseconds === 'number' ? v._nanoseconds : 0);
        return sec * 1000 + Math.floor(ns / 1e6);
      }
    } catch(e){}
    return null;
  }
  const idxCond = new Map();
  cond.ids.forEach(function(id, k){ const n = num(id); if (n != null && !idxCond.has(n)) idxCond.set(n, k); });
  const mapaUlt = doc.ultimoPartidoPorComp && typeof doc.ultimoPartidoPorComp === 'object'
    ? doc.ultimoPartidoPorComp : null;
  const ult = mapaUlt ? mapaUlt[clave] : null;
  const condMs = millisDeSello(cond.capturadoEn);
  const ultMs = ult ? millisDeSello(ult.capturadoEn) : null;
  // Un último partido sin ningún jugo = true es un partido abandonado (no
  // jugado): no cuenta como pareja. Si ambos traen matchId, deben coincidir.
  const ultimoConJugo = !!(ult && Array.isArray(ult.jugo) && ult.jugo.some(function(v){ return v === true; }));
  const mismoPartido = !(ult && cond.matchId != null && ult.matchId != null)
    || String(cond.matchId) === String(ult.matchId);
  const ultimoValido = !!(ult && Array.isArray(ult.ids) && condMs != null && ultMs != null && ultMs > condMs
    && ultimoConJugo && mismoPartido);
  const partidoMostrado = matchId != null && cond.matchId != null && String(cond.matchId) === String(matchId);
  const idxUlt = new Map();
  if (ultimoValido) ult.ids.forEach(function(id, k){
    const n = num(id); if (n != null && !idxUlt.has(n)) idxUlt.set(n, k);
  });
  const resPorId = new Map();
  if (Array.isArray(doc.jugadores)) doc.jugadores.forEach(function(j){
    const id = reg(j && j.id);
    const r = num(j && j.stats ? j.stats.res : null);
    if (id != null && r != null) resPorId.set(id, r);
  });
  const condArr = new Array(32).fill(null);
  const semArr = new Array(32).fill(null);
  const fatArr = new Array(32).fill(null);
  const fatEstArr = new Array(32).fill(false);
  const hArr = new Array(32).fill(null);
  const estIniArr = new Array(32).fill(null);
  let alguno = false;
  for (let i = 0; i < 32 && i < m.ids.length; i++){
    const id = num(m.ids[i]);
    if (id == null || !idxCond.has(id)) continue;
    const k = idxCond.get(id);
    const crudo = num(cond.estado ? cond.estado[k] : null);
    const sm = num(cond.semanasLesion ? cond.semanasLesion[k] : null);
    const F0 = num(cond.fatiga ? cond.fatiga[k] : null);
    const H0 = num(cond.fatigaOculta ? cond.fatigaOculta[k] : null);
    condArr[i] = crudo;
    semArr[i] = sm != null && sm > 0 ? sm : 0;
    alguno = true;
    // BARRA_FATIGA: sin lectura final de esta competición no hay estimación
    // (fatiga «sin dato»), igual que una lectura sin pitido final.
    let est = null;
    if (ultimoValido && idxUlt.has(id)){
      const ku = idxUlt.get(id);
      const jugo = ult && ult.jugo ? !!ult.jugo[ku] : false;
      const sEnd = ult && Array.isArray(ult.sEnd) ? num(ult.sEnd[ku]) : null;
      est = estimarFatigaSiguiente(F0, H0, jugo, sEnd, typeof esPortero === 'function' && esPortero(m, i));
    } else if (partidoMostrado){
      // Caso 2: la previa de este partido todavía no se jugó: F0/H0 son reales.
      est = {
        fatiga: F0 == null ? null : Math.max(0, Math.min(100, F0)),
        fatigaOculta: H0 == null ? null : Math.max(0, Math.min(100, H0)),
        estimada: false,
      };
    }
    fatArr[i] = est ? est.fatiga : null;
    hArr[i] = est ? est.fatigaOculta : null;
    fatEstArr[i] = est ? est.estimada : false;
    let attr = resPorId.has(id) ? resPorId.get(id) : null;
    if (attr == null){
      const jug = (typeof jugadorDe === 'function') ? jugadorDe(m, i) : null;
      attr = num(jug && jug.stats ? jug.stats.res : null);
    }
    // FATIGA_COMP_B: la flecha se sortea en cada partido, así que la estamina
    // inicial estimada usa siempre la flecha neutra (delta 0, código 2).
    estIniArr[i] = staminaInicialRelativa(attr, 2, fatArr[i]);
  }
  if (!alguno) return false;
  m.cond = condArr;
  m.sem = semArr;
  m.fat = fatArr;
  m.fatOculta = hArr;
  m.fatEstimada = fatEstArr;
  m.estInicial = estIniArr;
  m.condGuardada = true;
  m.condCompNombre = compName ? String(compName) : '';
  return true;
}
function subtituloProgramado(m){
  if (!m || !m.condGuardada) return 'Sin datos de esta competición todavía';
  const comp = m.condCompNombre ? ' de ' + m.condCompNombre : '';
  const hay = Array.isArray(m.fatEstimada) && m.fatEstimada.some(function(v){ return v === true; });
  return 'Condición del último partido' + comp + (hay ? ' · fatiga estimada' : '');
}
function clonarModeloBase(m){
  if (!m) return null;
  const slots = (m.slots || []).map(function(s){
    const c = Object.assign({}, s);
    c.flechas = Array.isArray(s.flechas) ? s.flechas.slice() : [];
    return c;
  });
  if (m.slots && m.slots.bandasBase) slots.bandasBase = Object.assign({}, m.slots.bandasBase);
  if (m.slots && m.slots.bandasVivas) slots.bandasVivas = Object.assign({}, m.slots.bandasVivas);
  return {
    lado: m.lado,
    pes5ClubIdx: m.pes5ClubIdx,
    ids: Array.isArray(m.ids) ? m.ids.slice() : [],
    orden: Array.isArray(m.orden) ? m.orden.slice() : [],
    slots: slots,
    cambiosRestantes: m.cambiosRestantes,
    maxCambios: m.maxCambios,
    cola: Array.isArray(m.cola) ? m.cola.map(function(q){ return Object.assign({}, q); }) : [],
    cab: m.cab ? {
      botones: Array.isArray(m.cab.botones) ? m.cab.botones.slice() : [],
      modo: m.cab.modo,
      lanzadores: Object.assign({}, m.cab.lanzadores || {}),
      capitan: m.cab.capitan,
    } : null,
    aj: m.aj ? Object.assign({}, m.aj) : {},
    cond: Array.isArray(m.cond) ? m.cond.slice() : (m.cond || null),
    sem: Array.isArray(m.sem) ? m.sem.slice() : (m.sem || null),
    fat: Array.isArray(m.fat) ? m.fat.slice() : (m.fat || null),
    fatOculta: Array.isArray(m.fatOculta) ? m.fatOculta.slice() : (m.fatOculta || null),
    fatEstimada: Array.isArray(m.fatEstimada) ? m.fatEstimada.slice() : null,
    estInicial: Array.isArray(m.estInicial) ? m.estInicial.slice() : null,
    condGuardada: !!m.condGuardada,
    condCompNombre: m.condCompNombre || '',
    res: Array.isArray(m.res) ? m.res.map(function(r){ return r ? Object.assign({}, r) : r; }) : (m.res || null),
  };
}
function cargarModeloDefecto(datosExternos){
  const api = apiDefecto();
  const datosPublicados = datosExternos || D.datosDefectoExterno;
  const externo = !!datosPublicados;
  if (!externo && (!api || typeof api.datos !== 'function')) return false;
  const datos = externo ? datosPublicados : api.datos();
  const modelo = modeloDefectoDe(datos);
  if (!modelo) return false;
  D.defectoExterno = externo;
  D.datosDefectoExterno = externo ? datos : null;
  D.ordenBase = modelo.orden.slice();
  D.fuente = 'defecto';
  D.conexion = 'defecto';
  D.st = { partidoCargado: true, partidoEmpezado: false, alineacionAbierta: true, puedeEscribir: true };
  D.firma = null;
  D.error = null;
  D.equipos = { local: modelo };
  D.mio = modelo;
  D.rival = null;
  D.lado = 'local';
  D.ladoMio = 'local';
  D.nombrePropio = datos.equipo && datos.equipo.name ? String(datos.equipo.name) : '';
  D.equipoPropio = D.nombrePropio;
  D.nombresPropios = new Map();
  (Array.isArray(datos.players) ? datos.players : []).forEach(function(p){
    const r = reg(p && p.id);
    if (r != null) D.nombresPropios.set(r, jugadorPublicado(p));
  });
  D.registrosPropios = new Set(D.nombresPropios.keys());
  D.plantillasPublicadas = [];
  D.equiposTsc = [];
  return true;
}
/* LECT2 §3a — caché en memoria de pes5_plantillas compartida entre Formación
   en vivo y la Tool PES5 (misma página). docs: teamId -> datos | null;
   all: true cuando se leyó la colección completa (admin/Tool); clubQueries:
   índice del club PES5 -> teamIds ya consultados por where('pes5ClubIdx'). */
function cachePlantillas(){
  if (!window.PES5_PLANTILLAS_CACHE || typeof window.PES5_PLANTILLAS_CACHE !== 'object') {
    window.PES5_PLANTILLAS_CACHE = { docs:{}, all:false, clubQueries:{} };
  }
  const c = window.PES5_PLANTILLAS_CACHE;
  if (!c.docs || typeof c.docs !== 'object') c.docs = {};
  if (!c.clubQueries || typeof c.clubQueries !== 'object') c.clubQueries = {};
  return c;
}
function guardarPlantillaCache(teamId, data){
  if (teamId == null) return;
  cachePlantillas().docs[String(teamId)] = data || null;
}
function _fsPlantillas(){
  try { return (window.firebase && typeof firebase.firestore === 'function') ? firebase.firestore() : null; }
  catch(e){ return null; }
}
async function leerPlantillaCache(teamId){
  const id = String(teamId);
  const c = cachePlantillas();
  if (Object.prototype.hasOwnProperty.call(c.docs, id)) return c.docs[id];
  if (c.all) return null;
  const fs = _fsPlantillas();
  if (!fs) return null;
  try {
    const snap = await fs.collection('pes5_plantillas').doc(id).get();
    const data = snap.exists ? (snap.data() || {}) : null;
    c.docs[id] = data;
    return data;
  } catch(e){ return null; }
}
async function leerTodasPlantillasCache(){
  const c = cachePlantillas();
  if (c.all) return c.docs;
  const fs = _fsPlantillas();
  if (!fs) return {};
  try {
    const snap = await fs.collection('pes5_plantillas').get();
    const docs = {};
    snap.docs.forEach(function(d){ const data = d.data() || {}; docs[String(d.id)] = data; });
    c.docs = docs;
    c.all = true;
    c.clubQueries = {};
    return docs;
  } catch(e){ return {}; }
}
async function leerPlantillaPorClubIdx(idx){
  const c = cachePlantillas();
  const key = String(idx);
  if (c.all){
    const out = [];
    Object.keys(c.docs).forEach(function(id){
      const d = c.docs[id];
      if (d && Number(d.pes5ClubIdx) === Number(idx)) out.push({ teamId:id, data:d });
    });
    return out;
  }
  if (Object.prototype.hasOwnProperty.call(c.clubQueries, key)){
    return (c.clubQueries[key] || []).map(function(id){
      return { teamId:String(id), data:c.docs[String(id)] };
    }).filter(function(x){ return !!x.data; });
  }
  const fs = _fsPlantillas();
  if (!fs) return [];
  try {
    const snap = await fs.collection('pes5_plantillas').where('pes5ClubIdx', '==', idx).get();
    const ids = [];
    snap.docs.forEach(function(d){
      const data = d.data() || {};
      c.docs[String(d.id)] = data;
      ids.push(String(d.id));
    });
    c.clubQueries[key] = ids;
    return ids.map(function(id){ return { teamId:id, data:c.docs[id] }; });
  } catch(e){ return []; }
}
/* FATIGA_WEB / FATIGA_COMP: captura de la condición del equipo en
   pes5_plantillas/{teamId}. Cada competición TSC guarda lo suyo:
     - condicionPorComp[compId] en la previa con el partido cargado (momento
       previa, partidoCargado true, partidoEmpezado 0): ids, fatiga,
       fatigaOculta, estado, semanasLesion, capturadoEn, capturadoPor, matchId;
     - ultimoPartidoPorComp[compId] en el pitido final (partidoEmpezado 1 -> 0)
       con las muestras congeladas de la tabla: ids, sEnd, jugo, capturadoEn y
       matchId.
   Sólo se escribe si el contenido cambió, con update por field path
   (condicionPorComp.<compId> / ultimoPartidoPorComp.<compId>) para no tocar
   las otras competiciones. Los lados se asocian a su equipo TSC con la misma
   resolución que el resto de Formación en vivo (plantilla publicada /
   pes5ClubIdx). */
const _capturaAdmin = {
  prevEmpezado: null, prevPrevia: false, cola: Promise.resolve(),
  resolucion: null,       // { cruce, compId, compName, matchId, sinPartido, manual, equipoA, equipoB, comps }
  previaRes: null,        // { cruce, compId, compName, matchId, manual } de la previa en curso
  manualPorCruce: {},     // cruce -> compId elegido a mano (sólo esta sesión de página)
};
function selloServidorCaptura(){
  try {
    if (typeof firebase !== 'undefined' && firebase && firebase.firestore && firebase.firestore.FieldValue){
      return firebase.firestore.FieldValue.serverTimestamp();
    }
  } catch(e){}
  return new Date();
}
function emailCaptura(){
  try {
    if (typeof AUTH !== 'undefined' && AUTH){
      if (AUTH.user && AUTH.user.email) return String(AUTH.user.email);
      if (AUTH.email) return String(AUTH.email);
    }
  } catch(e){}
  return '';
}
function arreglo32(val, fn, porDefecto){
  const arr = Array.isArray(val) ? val : [];
  const out = new Array(32);
  for (let i = 0; i < 32; i++){
    const n = num(arr[i]);
    out[i] = n == null ? (porDefecto !== undefined ? porDefecto : null) : fn(n);
  }
  return out;
}
function mismoContenidoCondicion(a, b){
  if (!a || !b) return false;
  const midA = a.matchId == null ? '' : String(a.matchId);
  const midB = b.matchId == null ? '' : String(b.matchId);
  return igualLista(a.ids, b.ids) && igualLista(a.fatiga, b.fatiga)
    && igualLista(a.fatigaOculta, b.fatigaOculta) && igualLista(a.estado, b.estado)
    && igualLista(a.semanasLesion, b.semanasLesion) && midA === midB;
}
function mismoContenidoUltimoPartido(a, b){
  if (!a || !b) return false;
  const midA = a.matchId == null ? '' : String(a.matchId);
  const midB = b.matchId == null ? '' : String(b.matchId);
  return igualLista(a.ids, b.ids) && igualLista(a.sEnd, b.sEnd)
    && igualLista(a.jugo, b.jugo) && midA === midB;
}
async function equipoTscParaCaptura(eq){
  if (!eq) return null;
  try {
    if (typeof equipoTscDeLectura === 'function'){
      const r = equipoTscDeLectura(eq);
      if (r && r.teamId != null) return r;
    }
  } catch(e){}
  try {
    if ((!Array.isArray(D.equiposTsc) || !D.equiposTsc.length) && typeof dbGetAll === 'function'){
      const teams = await dbGetAll('teams');
      if (Array.isArray(teams)) D.equiposTsc = teams;
    }
    if (typeof leerTodasPlantillasCache === 'function'){
      const docs = await leerTodasPlantillasCache();
      if (docs && typeof docs === 'object'){
        const mapa = new Map((D.plantillasPublicadas || []).map(function(p){ return [String(p.teamId), p]; }));
        Object.keys(docs).forEach(function(id){
          if (docs[id]) mapa.set(String(id), { teamId: String(id), data: docs[id] });
        });
        D.plantillasPublicadas = Array.from(mapa.values());
      }
    }
    if (typeof equipoTscDeLectura === 'function'){
      const r2 = equipoTscDeLectura(eq);
      if (r2 && r2.teamId != null) return r2;
    }
  } catch(e){}
  return null;
}
async function ladosMapeadosDeLectura(lectura){
  const out = [];
  if (!lectura || !Array.isArray(lectura.equipos)) return out;
  for (let i = 0; i < lectura.equipos.length; i++){
    const eq = lectura.equipos[i];
    if (!eq) continue;
    const r = await equipoTscParaCaptura(eq);
    if (!r || r.teamId == null) continue;
    const teamId = String(r.teamId);
    if (out.some(function(x){ return x.teamId === teamId; })) continue;
    out.push({
      lado: String(eq.lado || '').toLowerCase(),
      teamId: teamId,
      team: r.team || null,
      eq: eq,
    });
  }
  return out;
}
function nombreEquipoCaptura(teamId, team){
  if (team && team.name) return String(team.name);
  const lista = Array.isArray(D.equiposTsc) ? D.equiposTsc : [];
  for (let i = 0; i < lista.length; i++){
    const t = lista[i];
    if (t && String(t.id) === String(teamId) && t.name) return String(t.name);
  }
  return teamId == null ? '' : ('Equipo #' + String(teamId));
}
/* Partido del calendario entre los dos equipos TSC cargados en el juego:
   lado a lado (local/visitante da igual), sin resultado (o EN VIVO), de hoy
   (fecha de Lima, como proximoPartidoEquipo) o el pendiente más cercano. */
function partidoDelCruceEnCalendario(lados, matches, today){
  const ids = Array.from(new Set((lados || []).map(function(x){ return String(x.teamId); }).filter(Boolean)));
  if (ids.length < 2) return null;
  const a = ids[0], b = ids[1];
  const lista = Array.isArray(matches) ? matches : [];
  const hoy = String(today || new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10));
  function clave(m){
    return String(m && m.scheduledDate ? m.scheduledDate : '9999-99-99')
      + 'T' + String(m && m.scheduledTime ? m.scheduledTime : '00:00').slice(0, 5);
  }
  function orden(x, y){
    const kx = clave(x), ky = clave(y);
    if (kx < ky) return -1;
    if (kx > ky) return 1;
    const r = Number((x && x.roundIdx) || 0) - Number((y && y.roundIdx) || 0);
    if (r) return r;
    return Number((x && x.id) || 0) - Number((y && y.id) || 0);
  }
  const pendientes = lista.filter(function(m){
    if (!m) return false;
    const ta = m.teamA == null ? '' : String(m.teamA);
    const tb = m.teamB == null ? '' : String(m.teamB);
    const cruza = (ta === a && tb === b) || (ta === b && tb === a);
    if (!cruza) return false;
    return m.live === true || (m.goalsA == null && m.goalsB == null);
  });
  if (!pendientes.length) return null;
  const deHoy = pendientes.filter(function(m){ return String(m.scheduledDate || '') === hoy; }).sort(orden);
  if (deHoy.length) return deHoy[0];
  const futuros = pendientes.filter(function(m){ return !m.scheduledDate || String(m.scheduledDate) >= hoy; }).sort(orden);
  if (futuros.length) return futuros[0];
  return pendientes.slice().sort(orden)[0];
}
async function competicionesTemporadaActiva(){
  if (typeof dbGetAll !== 'function') return [];
  let lista = [];
  try {
    const seasons = await dbGetAll('seasons');
    const activa = (Array.isArray(seasons) ? seasons : []).find(function(s){ return s && s.status === 'active' && !s.archived; });
    if (activa){
      const todas = await dbGetAll('competitions');
      lista = (Array.isArray(todas) ? todas : []).filter(function(c){ return c && Number(c.season) === Number(activa.number); });
    } else if (typeof getForSeason === 'function'){
      const todas = await getForSeason('competitions');
      lista = Array.isArray(todas) ? todas : [];
    }
  } catch(e){ return []; }
  return lista.filter(function(c){ return c && c.id != null; }).map(function(c){
    return { id: String(c.id), name: c.name ? String(c.name) : ('Competición #' + String(c.id)) };
  }).sort(function(x, y){ return Number(x.id) - Number(y.id); });
}
async function leerCompeticionCaptura(compId){
  if (compId == null) return null;
  try {
    if (typeof dbGet === 'function'){
      const c = await dbGet('competitions', compId);
      if (c) return c;
    }
  } catch(e){}
  try {
    if (typeof dbGetAll === 'function'){
      const cs = await dbGetAll('competitions');
      return (Array.isArray(cs) ? cs : []).find(function(c){ return c && String(c.id) === String(compId); }) || null;
    }
  } catch(e){}
  return null;
}
/* phaseId del partido -> fase -> compId; devuelve también el nombre de la
   competición y el matchId. Se lee una vez por captura / apertura de la
   formación programada y se reutiliza el espejo de db.js. */
async function resolverCompDePartido(match){
  if (!match) return null;
  let fase = null;
  try {
    if (typeof dbGet === 'function' && match.phaseId != null) fase = await dbGet('phases', match.phaseId);
  } catch(e){}
  if (!fase && typeof dbGetAll === 'function'){
    try {
      const ps = await dbGetAll('phases');
      fase = (Array.isArray(ps) ? ps : []).find(function(p){ return p && String(p.id) === String(match.phaseId); }) || null;
    } catch(e){}
  }
  const compId = fase && fase.compId != null ? String(fase.compId)
    : (match.compId != null ? String(match.compId) : null);
  if (compId == null || compId === '') return null;
  const comp = await leerCompeticionCaptura(compId);
  return {
    compId: compId,
    compName: comp && comp.name ? String(comp.name) : '',
    matchId: match.id != null ? String(match.id) : null,
    match: match,
  };
}
function claveResolucionCaptura(r){
  if (!r) return '';
  const comps = Array.isArray(r.comps) ? r.comps.map(function(c){
    return String(c && c.id != null ? c.id : '') + ':' + String(c && c.name ? c.name : '');
  }).join(',') : '';
  return [
    String(r.cruce || ''),
    r.compId == null ? '' : String(r.compId),
    r.matchId == null ? '' : String(r.matchId),
    r.compName || '',
    r.sinPartido ? '1' : '0',
    r.manual ? '1' : '0',
    r.equipoA || '', r.equipoB || '', comps,
  ].join('|');
}
function actualizarResolucionCaptura(res){
  const antes = claveResolucionCaptura(_capturaAdmin.resolucion);
  const ahora = claveResolucionCaptura(res);
  _capturaAdmin.resolucion = res || null;
  if (antes !== ahora && typeof D !== 'undefined' && D && D.abierto && typeof pintar === 'function'
      && typeof esAdmin === 'function' && esAdmin()
      && typeof esBaseDefecto === 'function' && !esBaseDefecto()){
    try { pintar(); } catch(e){}
  }
  return res;
}
async function resolverResolucionCaptura(lados, forzar){
  if (!lados || !lados.length) return null;
  const ids = Array.from(new Set(lados.map(function(x){ return String(x.teamId); }).filter(Boolean)));
  const cruce = ids.slice().sort().join('|');
  const prev = _capturaAdmin.resolucion;
  if (!forzar && prev && prev.cruce === cruce && Array.isArray(prev.lados) && prev.lados.length){
    actualizarResolucionCaptura(prev);
    return prev;
  }
  let match = null;
  if (ids.length >= 2){
    let matches = [];
    try { matches = typeof partidosTemporadaActiva === 'function' ? await partidosTemporadaActiva() : []; }
    catch(e){ matches = []; }
    match = partidoDelCruceEnCalendario(lados, matches);
  }
  let compInfo = null;
  if (match){
    try { compInfo = await resolverCompDePartido(match); } catch(e){ compInfo = null; }
  }
  let compId = compInfo && compInfo.compId != null ? String(compInfo.compId) : null;
  let compName = compInfo && compInfo.compName ? String(compInfo.compName) : '';
  let matchId = compInfo && compInfo.matchId != null ? String(compInfo.matchId) : null;
  const manualRaw = _capturaAdmin.manualPorCruce && _capturaAdmin.manualPorCruce[cruce];
  const manualId = manualRaw != null && manualRaw !== '' ? String(manualRaw) : null;
  let manual = false;
  if (manualId){
    const compManual = await leerCompeticionCaptura(manualId);
    if (compId !== manualId) matchId = null;
    compId = manualId;
    compName = compManual && compManual.name ? String(compManual.name) : ('Competición #' + manualId);
    manual = true;
  }
  let equipoA = lados[0] ? nombreEquipoCaptura(lados[0].teamId, lados[0].team) : '';
  let equipoB = lados[1] ? nombreEquipoCaptura(lados[1].teamId, lados[1].team) : '';
  if (match && match.teamA != null && match.teamB != null){
    equipoA = nombreEquipoCaptura(String(match.teamA), null);
    equipoB = nombreEquipoCaptura(String(match.teamB), null);
  }
  let comps = null;
  if (!compId) comps = await competicionesTemporadaActiva();
  const res = {
    cruce: cruce,
    lados: lados.map(function(x){ return { lado: x.lado, teamId: x.teamId, team: x.team || null }; }),
    compId: compId,
    compName: compName,
    matchId: matchId,
    sinPartido: !compId,
    manual: !!manual && !!compId,
    equipoA: equipoA,
    equipoB: equipoB,
    comps: comps,
  };
  actualizarResolucionCaptura(res);
  return res;
}
async function obtenerResolucionCaptura(lectura, modo, forzar){
  const lados = await ladosMapeadosDeLectura(lectura);
  if (!lados.length) return null;
  const ids = Array.from(new Set(lados.map(function(x){ return String(x.teamId); }).filter(Boolean)));
  const cruce = ids.slice().sort().join('|');
  const ladosMin = lados.map(function(x){ return { lado: x.lado, teamId: x.teamId, team: x.team || null }; });
  if (modo === 'final'){
    const prev = _capturaAdmin.previaRes;
    const base = _capturaAdmin.resolucion && _capturaAdmin.resolucion.cruce === cruce ? _capturaAdmin.resolucion : null;
    if (prev && prev.cruce === cruce && prev.compId != null){
      const res = {
        cruce: cruce, lados: ladosMin,
        compId: String(prev.compId),
        compName: prev.compName || (base && base.compName) || '',
        matchId: prev.matchId != null ? String(prev.matchId) : null,
        sinPartido: false,
        manual: !!prev.manual,
        equipoA: prev.equipoA || (base && base.equipoA) || (lados[0] ? nombreEquipoCaptura(lados[0].teamId, lados[0].team) : ''),
        equipoB: prev.equipoB || (base && base.equipoB) || (lados[1] ? nombreEquipoCaptura(lados[1].teamId, lados[1].team) : ''),
        comps: base ? base.comps : null,
      };
      actualizarResolucionCaptura(res);
      return res;
    }
    if (prev && prev.cruce === cruce && base && base.sinPartido){
      const manualId = _capturaAdmin.manualPorCruce && _capturaAdmin.manualPorCruce[cruce];
      if (manualId) return await resolverResolucionCaptura(lados, true);
      actualizarResolucionCaptura(base);
      return base;
    }
    // La página se recargó entre la previa y el pitido final: se resuelve de nuevo.
    return await resolverResolucionCaptura(lados, true);
  }
  const prev = _capturaAdmin.resolucion;
  if (!forzar && prev && prev.cruce === cruce && Array.isArray(prev.lados) && prev.lados.length){
    _capturaAdmin.previaRes = {
      cruce: prev.cruce, compId: prev.compId, compName: prev.compName,
      matchId: prev.matchId, manual: prev.manual, equipoA: prev.equipoA, equipoB: prev.equipoB,
    };
    return prev;
  }
  const res = await resolverResolucionCaptura(lados, true);
  if (res){
    _capturaAdmin.previaRes = {
      cruce: res.cruce, compId: res.compId, compName: res.compName,
      matchId: res.matchId, manual: res.manual, equipoA: res.equipoA, equipoB: res.equipoB,
    };
  }
  return res;
}
function capturaAdminHTML(){
  if (!esAdmin() || esDefecto() || esProgramado()) return '';
  const r = _capturaAdmin.resolucion;
  if (!r) return '';
  const st = D.st;
  if (!st || !st.partidoCargado) return '';
  if (r.compId != null && !r.sinPartido){
    const comp = r.compName ? String(r.compName) : ('Competición #' + String(r.compId));
    const a = r.equipoA ? String(r.equipoA) : 'Local';
    const b = r.equipoB ? String(r.equipoB) : 'Visitante';
    return '<section class="fv-card fv-captura-admin" aria-live="polite">'
      + '<p class="fv-captura-txt"><span class="fv-captura-ic" aria-hidden="true">'
      + '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>'
      + '</span>Guardando condición en: <b>' + esc(comp) + '</b> · ' + esc(a) + ' vs ' + esc(b) + '</p>'
      + '</section>';
  }
  const comps = Array.isArray(r.comps) ? r.comps : [];
  const sel = r.compId != null ? String(r.compId) : '';
  const opts = '<option value="">— Elegir competición —</option>' + comps.map(function(c){
    const id = c && c.id != null ? String(c.id) : '';
    const name = c && c.name ? String(c.name) : ('Competición #' + id);
    return '<option value="' + escA(id) + '"' + (id === sel ? ' selected' : '') + '>' + esc(name) + '</option>';
  }).join('');
  return '<section class="fv-card fv-captura-admin fv-captura-sin" aria-live="polite">'
    + '<p class="fv-captura-txt"><span class="fv-captura-ic" aria-hidden="true">' + ICONO.alerta + '</span>'
    + 'Sin partido del calendario para este cruce: no se guarda la condición</p>'
    + '<label class="fv-captura-sel"><span>Competición de este partido</span>'
    + '<select class="fv-sel" data-onchange="fvCapturaComp(this.value)">' + opts + '</select></label>'
    + '</section>';
}
function fvCapturaComp(val){
  const id = val == null ? '' : String(val).trim();
  if (!id) return;
  const res = _capturaAdmin.resolucion;
  if (!res || !res.cruce) return;
  (async function(){
    const comps = Array.isArray(res.comps) && res.comps.length ? res.comps : await competicionesTemporadaActiva();
    const comp = (comps || []).find(function(c){ return String(c.id) === id; });
    _capturaAdmin.manualPorCruce[res.cruce] = id;
    const nueva = Object.assign({}, res, {
      compId: id,
      compName: comp && comp.name ? String(comp.name) : ('Competición #' + id),
      matchId: null,
      manual: true,
      sinPartido: false,
      comps: comps,
    });
    actualizarResolucionCaptura(nueva);
    if (_capturaAdmin.previaRes && _capturaAdmin.previaRes.cruce === res.cruce){
      _capturaAdmin.previaRes = Object.assign({}, _capturaAdmin.previaRes, {
        compId: id, compName: nueva.compName, matchId: null, manual: true,
      });
    }
    const st = D.st;
    const previa = !!(st && st.partidoCargado && !st.partidoEmpezado
      && (String(st.momento || '').toLowerCase() === 'previa' || st.alineacionAbierta));
    if (!previa) return;
    const lect = D.lecturaPublicar || D.lecturaCruda || D.lectura;
    encolarCapturaAdmin(async function(){
      let l = lect;
      if (!l || !Array.isArray(l.equipos) || !l.equipos.length) l = await leerFrescoParaCaptura();
      if (!l) return;
      const cur = await obtenerResolucionCaptura(l, 'previa', false);
      if (cur && cur.compId != null && !cur.sinPartido) await capturarEquiposDeLectura(l, capturarCondicionAdmin, cur);
    });
  })().catch(function(e){
    console.warn('[formacion-vivo] captura comp:', e && e.message ? e.message : e);
  });
}
async function escribirCampoPlantillaCaptura(teamId, campo, compId, dato){
  const fs = _fsPlantillas();
  if (!fs || compId == null) return false;
  const id = String(teamId);
  const clave = String(compId);
  const ref = fs.collection('pes5_plantillas').doc(id);
  // Field path: sólo se toca campo.<compId>; las otras competiciones quedan intactas.
  try {
    await ref.update({ [campo + '.' + clave]: dato });
  } catch(e){
    const code = String((e && e.code) || '');
    const msg = String((e && e.message) || '');
    if (code === 'not-found' || /NOT_FOUND|No document to update/i.test(msg)){
      await ref.set({ [campo]: { [clave]: dato } }, { merge: true });
    } else throw e;
  }
  const c = cachePlantillas();
  if (!c.all && !Object.prototype.hasOwnProperty.call(c.docs || {}, id)) return true;
  const prev = c.docs[id] && typeof c.docs[id] === 'object' ? c.docs[id] : {};
  // La caché compartida no puede guardar el sentinel de serverTimestamp: se
  // sustituye por Timestamp.now() (misma forma que una lectura de Firestore),
  // como ya hace la publicación de plantillas (FVPUB).
  let datoCache = dato;
  try {
    if (dato && typeof dato === 'object' && typeof firebase !== 'undefined' && firebase
        && firebase.firestore && firebase.firestore.Timestamp
        && typeof firebase.firestore.Timestamp.now === 'function'){
      datoCache = Object.assign({}, dato, { capturadoEn: firebase.firestore.Timestamp.now() });
    }
  } catch(e){}
  const mapaPrev = (prev[campo] && typeof prev[campo] === 'object') ? prev[campo] : {};
  const mapaNuevo = Object.assign({}, mapaPrev);
  mapaNuevo[clave] = datoCache;
  c.docs[id] = Object.assign({}, prev, { [campo]: mapaNuevo });
  if (Array.isArray(D.plantillasPublicadas)){
    let encontrado = false;
    D.plantillasPublicadas.forEach(function(p){
      if (p && String(p.teamId) === id){ p.data = c.docs[id]; encontrado = true; }
    });
    if (!encontrado) D.plantillasPublicadas.push({ teamId: id, data: c.docs[id] });
  }
  return true;
}
/* CAPTURA_FINAL: una previa real tiene la tabla de resistencia fresca
   (act24 == ini24 en toda entrada con datos). Tras el pitido final el juego
   sigue en momento 'previa' con partidoCargado y la tabla ya gastada. */
function tablaResistenciaPostPartido(resistencia){
  const arr = Array.isArray(resistencia) ? resistencia : [];
  for (let i = 0; i < arr.length; i++){
    const r = arr[i];
    const ini = num(r && r.ini24), act = num(r && r.act24);
    if (ini == null || !(ini > 0) || act == null) continue;
    if (Math.abs(act - ini) > 1e-6) return true;
  }
  return false;
}
function tablaResistenciaFrescaPrevia(resistencia){
  const arr = Array.isArray(resistencia) ? resistencia : [];
  let con = 0;
  for (let i = 0; i < arr.length; i++){
    const r = arr[i];
    const ini = num(r && r.ini24), act = num(r && r.act24);
    if (ini == null || !(ini > 0) || act == null) continue;
    if (Math.abs(act - ini) > 1e-6) return false;
    con++;
  }
  return con > 0;
}
function condicionDesdeLectura(eq, res){
  return {
    ids: arreglo32(eq.ids, function(v){ return v; }),
    fatiga: arreglo32(eq.fatiga, function(v){ return Math.max(0, Math.min(100, v)); }),
    fatigaOculta: arreglo32(eq.fatigaOculta, function(v){ return Math.max(0, v); }),
    estado: arreglo32(eq.estadoJugador, function(v){ return v; }),
    semanasLesion: arreglo32(eq.semanasLesion, function(v){ return Math.max(0, v); }, 0),
    capturadoEn: selloServidorCaptura(),
    capturadoPor: emailCaptura(),
    matchId: res && res.matchId != null ? String(res.matchId) : null,
  };
}
function ultimoPartidoDesdeLectura(eq, res){
  const ids = arreglo32(eq.ids, function(v){ return v; });
  const sEnd = new Array(32).fill(null);
  const jugo = new Array(32).fill(false);
  const resArr = Array.isArray(eq.resistencia) ? eq.resistencia : [];
  for (let i = 0; i < 32; i++){
    const r = resArr[i];
    const ini = num(r && r.ini24), act = num(r && r.act24);
    if (ini != null && ini > 0 && act != null){
      sEnd[i] = Math.round((100 * act / ini) * 100) / 100;
      jugo[i] = act < ini;
    } else {
      sEnd[i] = null;
      jugo[i] = false;
    }
  }
  return {
    ids: ids, sEnd: sEnd, jugo: jugo,
    capturadoEn: selloServidorCaptura(),
    matchId: res && res.matchId != null ? String(res.matchId) : null,
  };
}
function encolarCapturaAdmin(fn){
  _capturaAdmin.cola = _capturaAdmin.cola.then(fn, fn).catch(function(e){
    console.warn('[formacion-vivo] captura admin:', e && e.message ? e.message : e);
  });
  return _capturaAdmin.cola;
}
async function capturarCondicionAdmin(eq, lado, res){
  if (!eq || !res || res.compId == null || res.sinPartido) return;
  const r = await equipoTscParaCaptura(eq);
  if (!r || r.teamId == null){
    console.warn('[formacion-vivo] condicion: no se pudo mapear el lado ' + (lado || eq.lado || '?') + ' a un equipo TSC');
    return;
  }
  const teamId = String(r.teamId);
  const compId = String(res.compId);
  const doc = await leerPlantillaCache(teamId);
  const prev = doc && doc.condicionPorComp && typeof doc.condicionPorComp === 'object'
    ? doc.condicionPorComp[compId] : null;
  // CAPTURA_FINAL: sólo una previa real (tabla fresca) puede escribir la condición.
  if (!tablaResistenciaFrescaPrevia(eq.resistencia)) return;
  const dato = condicionDesdeLectura(eq, res);
  if (prev && mismoContenidoCondicion(prev, dato)) return;
  await escribirCampoPlantillaCaptura(teamId, 'condicionPorComp', compId, dato);
}
async function capturarUltimoPartidoAdmin(eq, lado, res){
  if (!eq || !res || res.compId == null || res.sinPartido) return;
  const r = await equipoTscParaCaptura(eq);
  if (!r || r.teamId == null){
    console.warn('[formacion-vivo] ultimoPartido: no se pudo mapear el lado ' + (lado || eq.lado || '?') + ' a un equipo TSC');
    return;
  }
  const teamId = String(r.teamId);
  const compId = String(res.compId);
  const doc = await leerPlantillaCache(teamId);
  const prev = doc && doc.ultimoPartidoPorComp && typeof doc.ultimoPartidoPorComp === 'object'
    ? doc.ultimoPartidoPorComp[compId] : null;
  const dato = ultimoPartidoDesdeLectura(eq, res);
  // Partido abandonado (nadie jugó): no se guarda como «todos descansaron».
  if (!dato.jugo.some(function(v){ return v === true; })) return;
  if (prev && mismoContenidoUltimoPartido(prev, dato)) return;
  await escribirCampoPlantillaCaptura(teamId, 'ultimoPartidoPorComp', compId, dato);
}
async function capturarEquiposDeLectura(lectura, fn, res){
  if (!lectura || !Array.isArray(lectura.equipos)) return;
  for (let i = 0; i < lectura.equipos.length; i++){
    const eq = lectura.equipos[i];
    if (eq) await fn(eq, eq.lado, res);
  }
}
async function leerFrescoParaCaptura(){
  try {
    const r = await pedirJson('/leer?lado=ambos');
    if (r && r.ok !== false && Array.isArray(r.equipos) && r.equipos.length) return r;
  } catch(e){}
  return null;
}
/* Observa el estado que sondea la Tool (admin, fuente vivo). Detecta la
   entrada en previa y el pitido final (1 -> 0) y encola una única captura
   por equipo; el contenido repetido no se vuelve a escribir. La competición
   del partido del calendario se resuelve una vez por captura (previa) y se
   reutiliza en el pitido final; si no hay partido, no se escribe nada. */
function observarCapturaAdmin(estado, lectura){
  if (!esAdmin() || esDefecto() || esProgramado()) return;
  const stBody = estado || (lectura && lectura.estado) || null;
  const st = stBody && stBody.estado ? stBody.estado : stBody;
  if (!st || typeof st !== 'object') return;
  if (!st.partidoCargado){
    _capturaAdmin.prevEmpezado = false; _capturaAdmin.prevPrevia = false;
    _capturaAdmin.previaRes = null;
    if (_capturaAdmin.resolucion) actualizarResolucionCaptura(null);
    return;
  }
  const empezado = !!st.partidoEmpezado;
  const prev = _capturaAdmin.prevEmpezado;
  _capturaAdmin.prevEmpezado = empezado;
  const previa = !empezado && (String(st.momento || '').toLowerCase() === 'previa' || !!st.alineacionAbierta);
  const entroPrevia = previa && !_capturaAdmin.prevPrevia;
  _capturaAdmin.prevPrevia = previa;
  if (empezado) return;
  if (prev === true){
    encolarCapturaAdmin(async function(){
      let lect = lectura;
      if (!lect || !Array.isArray(lect.equipos) || !lect.equipos.length) lect = await leerFrescoParaCaptura();
      if (!lect) return;
      const res = await obtenerResolucionCaptura(lect, 'final', true);
      if (res && res.compId != null && !res.sinPartido){
        await capturarEquiposDeLectura(lect, capturarUltimoPartidoAdmin, res);
      }
    });
  }
  if (previa){
    const lectActual = lectura || D.lecturaPublicar || D.lecturaCruda;
    const conEquipos = !!(lectActual && Array.isArray(lectActual.equipos) && lectActual.equipos.length);
    if (conEquipos && !entroPrevia){
      // Una lectura nueva durante la previa (cambio de alineación, relectura).
      encolarCapturaAdmin(async function(){
        const res = await obtenerResolucionCaptura(lectActual, 'previa', false);
        if (res && res.compId != null && !res.sinPartido){
          await capturarEquiposDeLectura(lectActual, capturarCondicionAdmin, res);
        }
      });
    } else if (entroPrevia || !conEquipos){
      encolarCapturaAdmin(async function(){
        const lect = (entroPrevia || !conEquipos)
          ? ((await leerFrescoParaCaptura()) || lectActual)
          : lectActual;
        if (!lect) return;
        const res = await obtenerResolucionCaptura(lect, 'previa', entroPrevia);
        if (res && res.compId != null && !res.sinPartido){
          await capturarEquiposDeLectura(lect, capturarCondicionAdmin, res);
        }
      });
    }
  }
}
async function cargarPlantillaRivalVivo(){
  if (esAdmin() || !D.rival || D.rival.pes5ClubIdx == null) return false;
  const docs = await leerPlantillaPorClubIdx(Number(D.rival.pes5ClubIdx));
  if (!docs.length) return false;
  const mapa = new Map((D.plantillasPublicadas || []).map(function(p){ return [String(p.teamId), p]; }));
  docs.forEach(function(x){
    if (x.data && Array.isArray(x.data.jugadores)) mapa.set(String(x.teamId), { teamId:String(x.teamId), data:x.data });
  });
  const antes = mapa.size;
  D.plantillasPublicadas = Array.from(mapa.values());
  return D.plantillasPublicadas.length >= antes;
}
/* Lee los partidos de la temporada activa (no de STATE.season: mejoras.html
   no carga temporadas y STATE.season queda en 1). Si no hay temporada activa,
   cae a getForSeason('matches'). */
async function prepararProximoPartido(teamId){
  const id = teamId == null ? null : String(teamId);
  if (!id || typeof getForSeason !== 'function') return null;
  let matches = [], equipos = [];
  try {
    const leePartidos = async function(){
      if (typeof dbGetAll !== 'function') return getForSeason('matches');
      const seasons = await dbGetAll('seasons');
      const activa = (Array.isArray(seasons) ? seasons : []).find(function(s){ return s && s.status === 'active' && !s.archived; });
      if (!activa) return getForSeason('matches');
      const todos = await dbGetAll('matches');
      return (Array.isArray(todos) ? todos : []).filter(function(m){ return m && Number(m.season) === Number(activa.number); });
    };
    [matches, equipos] = await Promise.all([leePartidos(), getForSeason('teams')]);
  }
  catch(e){ return null; }
  const siguiente = proximoPartidoEquipo(id, matches);
  if (!siguiente || siguiente.rivalId == null) return null;
  // FATIGA_COMP: la condición guardada se lee por competición; se resuelve
  // una vez al abrir el próximo partido (mismo phaseId -> fase -> compId que
  // la captura), nunca en cada sondeo.
  let compInfo = null;
  try { compInfo = await resolverCompDePartido(siguiente.match); } catch(e){ compInfo = null; }
  siguiente.compId = compInfo && compInfo.compId != null ? String(compInfo.compId) : null;
  siguiente.compName = compInfo && compInfo.compName ? String(compInfo.compName) : '';
  const rivalTeam = equipos.find(function(t){ return String(t.id) === String(siguiente.rivalId); }) || null;
  let datosRival = null;
  let plantillaRival = null;
  try {
    plantillaRival = await leerPlantillaCache(String(siguiente.rivalId));
    if (plantillaRival) datosRival = datosPublicadosPlantilla(plantillaRival, rivalTeam);
  } catch(e) {}
  let plantillaPropia = null;
  try { plantillaPropia = await leerPlantillaCache(id); } catch(e){}
  if (!plantillaPropia){
    try {
      const api = apiDefecto();
      const datos = api && typeof api.datos === 'function' ? api.datos() : null;
      if (datos && datos.publicada) plantillaPropia = datos.publicada;
    } catch(e){}
  }
  D.siguientePartido = siguiente;
  D.teamIdProgramado = id;
  D.plantillaRival = plantillaRival;
  if (plantillaPropia) D.plantillaPropia = plantillaPropia;
  D.datosProgramados = { rival: datosRival, rivalName: rivalTeam && rivalTeam.name ? String(rivalTeam.name) : (datosRival && datosRival.equipo && datosRival.equipo.name ? String(datosRival.equipo.name) : 'Equipo rival') };
  D.nombreRival = D.datosProgramados.rivalName;
  return D.datosProgramados;
}
/* Partidos de la temporada activa, igual que prepararProximoPartido. */
async function partidosTemporadaActiva(){
  if (typeof getForSeason !== 'function') return [];
  if (typeof dbGetAll !== 'function') return getForSeason('matches');
  try {
    const seasons = await dbGetAll('seasons');
    const activa = (Array.isArray(seasons) ? seasons : []).find(function(s){
      return s && s.status === 'active' && !s.archived;
    });
    if (!activa) return getForSeason('matches');
    const todos = await dbGetAll('matches');
    return (Array.isArray(todos) ? todos : []).filter(function(m){
      return m && Number(m.season) === Number(activa.number);
    });
  } catch(e){ return []; }
}
function aplicarModoFormacion(modo){
  D.confirmModo = null;
  D.order = []; D.sent = []; D.msg = null; D.menu = null; D.indSlot = null; D.menuNivel = null; D.flechaMarca = null;
  D.capa = 'estado'; D.sel = null; D.banca = null; D.cmp = null; D.enviadoAbierto = false;
  D.cambiosBase = null; D.progAplicado = null; D.progModeloBase = null;
  pararProgramadoPropio();
  if (modo === 'programado'){
    if (!D.datosProgramados || !cargarModeloDefecto() || !instalarModeloProgramado(D.datosProgramados.rival, D.siguientePartido.match)) return;
    escucharProgramadoPropio();
  } else {
    D.pedidoProgramado = null;
    if (!cargarModeloDefecto()) return;
  }
  pintar();
}
function cambiarModoFormacion(modo){
  if (modo !== 'defecto' && modo !== 'programado') return;
  if ((modo === 'programado') === esProgramado()) return;
  const aplicar = function(){ aplicarModoFormacion(modo); };
  const pendientes = D.order.length + D.sent.length;
  if (pendientes && typeof showConfirm === 'function') showConfirm('Cambiar modo', 'Se descartan ' + pendientes + (pendientes === 1 ? ' cambio' : ' cambios'), aplicar);
  else if (pendientes){ D.confirmModo = { modo: modo, cantidad: pendientes }; pintar(); }
  else aplicar();
}
function cancelarConfirmModo(){ if (!D.confirmModo) return; D.confirmModo = null; pintar(); }
function aceptarConfirmModo(){ if (!D.confirmModo) return; aplicarModoFormacion(D.confirmModo.modo); }
function confirmModoHTML(){
  if (!D.confirmModo) return '';
  const n = D.confirmModo.cantidad;
  const destino = D.confirmModo.modo === 'programado' ? 'Próximo partido' : 'Por defecto';
  return '<div class="fv-confirm-modo" role="alertdialog" aria-modal="true" aria-labelledby="fv-confirm-modo-t" aria-describedby="fv-confirm-modo-d">'
    + '<section class="fv-confirm-modo-box"><h3 id="fv-confirm-modo-t">Cambiar modo</h3>'
    + '<p id="fv-confirm-modo-d">Se descartan ' + n + (n === 1 ? ' cambio' : ' cambios') + ' sin enviar.</p>'
    + '<div class="fv-confirm-modo-acts"><button type="button" class="ep-btn" data-onclick="fvModoCancelar()">Seguir editando</button>'
    + '<button type="button" class="ep-btn primary" data-onclick="fvModoConfirmar()">Cambiar a ' + esc(destino) + '</button></div></section></div>';
}

/* ---------- nombres ----------
   Los jugadores del juego se reconocen por su registro (u16) en cualquiera de
   los planteles publicados de la web (`pes5_plantillas/${teamId}`), la misma
   fuente que usa el editor de mejoras para el equipo del presidente y la Tool
   para todos. El plantel propio se carga siempre (el editor ya lo tiene en
   memoria); la colección completa se pide además cuando las reglas dejan
   (admin) para que el rival y cualquier otro equipo TSC salgan con nombre.
   Si un id no aparece en ningún plantel, se muestra «Jugador #id». */
function jugadorPublicado(raw){
  if (!raw) return null;
  return {
    id: raw.id, name: raw.name, dorsal: raw.dorsal, tag: raw.tag, primaryPos: raw.primaryPos,
    stats: raw.stats || null, sec: raw.sec || {}, abilities: raw.abilities || {}, positions: raw.positions || {},
    height: raw.height, age: raw.age, foot: raw.foot, side: raw.side,
  };
}
function equipoDeAjustes(){
  const u = util();
  return (u && u.equipo) ? u.equipo() : null;
}
async function cargarNombres(){
  const seq = ++D.nombresSeq;
  const u = util();
  const propiosMapa = new Map();
  const propios = new Set();
  const plantillas = new Map();
  const agregarPropio = function(raw){
    const id = reg(raw && raw.id);
    if (id == null) return;
    propios.add(id);
    propiosMapa.set(id, jugadorPublicado(raw));
  };
  const guardarPlantilla = function(teamId, data){
    if (teamId == null || !data || !Array.isArray(data.jugadores)) return;
    plantillas.set(String(teamId), { teamId: String(teamId), data: data });
  };
  if (u && u.jugadores) u.jugadores().forEach(agregarPropio);
  let fs = null;
  try { fs = (window.firebase && typeof firebase.firestore === 'function') ? firebase.firestore() : null; }
  catch(e){ fs = null; }
  const auth = (typeof AUTH !== 'undefined' && AUTH) ? AUTH : null;
  const teamId = auth && auth.teamId != null ? String(auth.teamId) : null;
  const admin = esAdmin();
  const pedidos = [];
  if (fs && teamId){
    pedidos.push(leerPlantillaCache(teamId).then(function(data){
      if (!data) return;
      guardarPlantilla(teamId, data);
      (data.jugadores || []).forEach(agregarPropio);
    }).catch(function(){}));
  }
  if (fs && admin){
    // Admin: colección completa una vez por sesión (compartida con la Tool).
    pedidos.push(leerTodasPlantillasCache().then(function(docs){
      Object.keys(docs || {}).forEach(function(id){
        const data = docs[id] || {};
        guardarPlantilla(id, data);
        if (teamId != null && String(id) === teamId) (data.jugadores || []).forEach(agregarPropio);
      });
    }).catch(function(){}));
  } else if (fs && teamId){
    // Presidente: solo su documento y el del rival. Con próximo partido, por
    // su teamId; en vivo, el rival se completa luego con where('pes5ClubIdx').
    pedidos.push((async function(){
      let rivalId = (D.siguientePartido && D.siguientePartido.rivalId != null) ? D.siguientePartido.rivalId : null;
      if (rivalId == null){
        try {
          const datos = await prepararProximoPartido(teamId);
          if (datos && D.siguientePartido && D.siguientePartido.rivalId != null) rivalId = D.siguientePartido.rivalId;
        } catch(e){}
      }
      if (rivalId != null){
        const data = await leerPlantillaCache(String(rivalId));
        if (data) guardarPlantilla(rivalId, data);
      }
      const modelos = Object.keys(D.equipos || {}).map(function(l){ return D.equipos[l]; });
      const rivales = modelos.filter(function(m){ return m && !esMiEquipo(m) && m.pes5ClubIdx != null; });
      for (const m of rivales){
        const lista = await leerPlantillaPorClubIdx(Number(m.pes5ClubIdx));
        lista.forEach(function(x){ if (x.data) guardarPlantilla(x.teamId, x.data); });
      }
    })().catch(function(){}));
  }
  let equiposTsc = [];
  pedidos.push(dbGetAll('teams').then(function(items){ equiposTsc = Array.isArray(items) ? items : []; }).catch(function(){}));
  await Promise.all(pedidos);
  if (!nombresCargaVigente(seq)) return;
  D.nombresPropios = propiosMapa;
  D.plantillasPublicadas = Array.from(plantillas.values());
  D.equiposTsc = equiposTsc;
  D.registrosPropios = propios;
  _propiosTeam = teamId;
  _propiosListo = true;
  const propio = equipoDeAjustes();
  D.equipoPropio = propio && propio.name ? String(propio.name) : '';
  if (Object.keys(D.equipos || {}).length) asignarLados();
  if (esAdmin() && D.lectura && D.abierto && !esBaseDefecto()) actualizarProgramadosAdmin();
}
function nombresCargaVigente(seq){ return D.abierto && seq === D.nombresSeq; }
/* FV21: el botón de Mejoras se evalúa antes de abrir el panel, cuando
   cargarNombres() todavía no corrió (y no puede: exige D.abierto). Para saber
   si el partido es del presidente se piden solo los registros de su plantel:
   los que el editor ya tiene en memoria y, si falta, el documento publicado
   de su equipo. Se cachea por teamId para no repetirlo en cada sondeo. */
function cargarRegistrosPropios(){
  const auth = (typeof AUTH !== 'undefined' && AUTH) ? AUTH : null;
  const teamId = auth && auth.teamId != null ? String(auth.teamId) : null;
  if (!teamId) return Promise.resolve(D.registrosPropios);
  if (_propiosTeam === teamId && _propiosListo) return Promise.resolve(D.registrosPropios);
  if (_propios && _propiosTeam === teamId) return _propios;
  const propios = new Set();
  const u = util();
  if (u && u.jugadores){
    u.jugadores().forEach(function(raw){
      const id = reg(raw && raw.id);
      if (id != null) propios.add(id);
    });
  }
  const pedido = leerPlantillaCache(teamId).then(function(data){
    if (!data) return;
    (data.jugadores || []).forEach(function(raw){
      const id = reg(raw && raw.id);
      if (id != null) propios.add(id);
    });
  }).catch(function(){});
  _propiosTeam = teamId;
  _propios = pedido.then(function(){
    _propios = null;
    _propiosListo = true;
    if (propios.size) D.registrosPropios = propios;
    return D.registrosPropios;
  });
  return _propios;
}
function jugadorDe(m, indice){
  if (!m || indice == null || indice < 0) return null;
  let r = (m.ids && indice < m.ids.length) ? m.ids[indice] : null;
  if (r == null){
    // El puente puede no traer `ids` completos: el slot guarda el id del juego.
    const casilla = m.orden.indexOf(indice);
    if (casilla >= 0 && m.slots[casilla]) r = m.slots[casilla].id;
  }
  const nombres = m.lado === D.ladoMio ? D.nombresPropios : D.nombresRival;
  const j = r != null ? nombres.get(Number(r)) : null;
  if (j) return j;
  const nombre = r != null ? ('Jugador #' + r) : ('Jugador ' + (indice + 1));
  const casilla = m.orden.indexOf(indice);
  const sigla = (casilla >= 0 && casilla <= 10) ? m.slots[casilla].pos : 'CC';
  return { id: 'r' + r, name: nombre, primaryPos: SIGLA_PPRINCIPAL_REV[sigla] || 'CMF', stats: null, sec: null, positions: {} };
}
const SIGLA_PPRINCIPAL_REV = (function(){
  const out = {};
  Object.keys(PPRINCIPAL_SIGLA).forEach(function(k){ out[PPRINCIPAL_SIGLA[k]] = k; });
  return out;
})();
function nombreDe(m, indice){
  const j = jugadorDe(m, indice);
  return j ? j.name : '—';
}
function esPortero(m, indice){
  const j = jugadorDe(m, indice);
  if (j && j.primaryPos) return j.primaryPos === 'GK';
  const casilla = m.orden.indexOf(indice);
  return casilla === 0 || (casilla > 0 && m.slots[casilla].pos === 'PT');
}
function casillaDe(m, indice){ return m ? m.orden.indexOf(indice) : -1; }

/* ---------- pedido ----------
   FV5: cada cambio lleva una clave (jugador/casilla + campo, el campo para los
   ajustes, el rol para lanzadores, la casilla para mover y «esquema» para las
   variantes). Si la clave se repite, la línea se REEMPLAZA en su mismo lugar
   con el último valor y conserva el «Deshacer» de ANTES del primer cambio. Si
   el último valor vuelve al original, la línea desaparece y se restaura ese
   estado. Intercambios y cambios de jugador no llevan clave: se listan uno a
   uno. */
function mismoValor(a, b){
  if (a === b) return true;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch(e){ return false; }
}
function pedir(txt, undo, ops, clave, valor, original){
  if (bloqueadoPorPedido()) return;   // FV23B: solo se puede cancelar
  if (D.pedido && D.pedido.estado !== 'pendiente'){ D.pedido = null; pararTickPedido(); }
  D.msg = null;
  D.autoPausa = false;
  const it = { txt: txt, undo: undo, ops: ops || [], clave: clave || null, valor: valor };
  if (!clave){ D.order.push(it); guardarBorradorDefecto(); return; }
  let k = -1;
  for (let i = 0; i < D.order.length; i++){
    if (D.order[i].clave === clave){ k = i; break; }
  }
  if (k >= 0){
    const prev = D.order[k];
    const origen = prev.valorOriginal !== undefined ? prev.valorOriginal : original;
    it.undo = prev.undo;          // deshacer hasta ANTES del primer cambio
    it.valorOriginal = origen;
    if (mismoValor(valor, origen)){
      if (typeof prev.undo === 'function') prev.undo();
      D.order.splice(k, 1);
      guardarBorradorDefecto();
      return;
    }
    D.order[k] = it;
    guardarBorradorDefecto();
    return;
  }
  if (original !== undefined && mismoValor(valor, original)) return;
  it.valorOriginal = original;
  D.order.push(it);
  guardarBorradorDefecto();
}
function deshacer(k){
  if (bloqueadoPorPedido()) return;
  const it = D.order[k];
  if (!it) return;
  const posicion = String(it.clave || '').match(/^(preset-prof|mover):(\d+)$/);
  const indiceOtra = posicion && D.order.findIndex(function(otro, indice){
    const m = String(otro.clave || '').match(/^(preset-prof|mover):(\d+)$/);
    return indice !== k && m && m[2] === posicion[2] && m[1] !== posicion[1];
  });
  const otra = typeof indiceOtra === 'number' && indiceOtra >= 0 ? D.order[indiceOtra] : null;
  const slot = otra && D.mio && D.mio.slots[Number(posicion[2])];
  const profVigente = slot ? (indiceOtra > k
    ? { prof: slot.prof, x: slot.x }
    : otra.posicion && otra.posicion.valor) : null;
  if (typeof it.undo === 'function') it.undo();
  // Una edición de campo solo modifica profundidad; un movimiento posterior
  // también la lleva. Al deshacer una acción anterior se mantiene la más nueva.
  if (slot && profVigente){ slot.prof = profVigente.prof; slot.x = profVigente.x; }
  D.order.splice(k, 1);
  if (it.posicion){
    const claveRestante = it.posicion.tipo === 'preset'
      ? 'mover:' + it.posicion.casilla
      : 'preset-prof:' + it.posicion.casilla;
    const restante = D.order.find(function(otro){ return otro.clave === claveRestante; });
    if (restante && restante.posicion){
      restante.posicion.antes.prof = it.posicion.origen.prof;
      restante.posicion.antes.x = it.posicion.origen.x;
      restante.posicion.origen = it.posicion.origen;
    }
  }
  sincronizarModoAuto(D.mio);
  D.msg = null;
  guardarBorradorDefecto();
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente(D.mio);
  pintar();
  if (!esBaseDefecto() && !D.order.length && !D.sent.length && D.releerPendiente) consultar(true);
}
/* FV10: familia de partida de la banda del jugador, solo cuando el juego ya no
   la declara (el panel pasó su DLI a otra posición). Se manda en la op para
   que el puente deje volver a DLI/DLD; si coincide con lo leído, no se manda y
   el puente aplica su regla normal. */
function familiaDelMovimiento(m, s){
  const u = util();
  if (!u || !u.SIGLA_BANDA || !u.FAMILIA_BANDA || !m || !m.slots) return null;
  const banda = u.SIGLA_BANDA[s.pos];
  const familia = u.FAMILIA_BANDA[s.pos];
  if (!banda || !familia) return null;
  const base = m.slots.bandasBase ? m.slots.bandasBase[banda] : null;
  if (!base) return null;
  // FV54: al mover una sigla de banda (por ejemplo DLI → DLD al cruzar al
  // carril derecho) se declara la familia de partida aunque la última lectura
  // todavía la viera: el puente acepta la declaración si la banda ya no tiene
  // familia y, si coincide, aplica su regla normal. Así el lote de varios
  // movimientos seguidos no falla al quitar y reponer el medio de esa banda.
  return base;
}
/* Movimientos del mismo jugador = un solo renglón (se deshacen juntos). */
function registrarMovimiento(casilla, antes){
  const m = D.mio;
  if (!m) return;
  const s = m.slots[casilla];
  if (antes.prof === s.prof && antes.lat === s.lat && antes.pos === s.pos) return;
  const nombre = nombreDe(m, m.orden[casilla]);
  const txt = 'Posición: ' + nombre + ' ' + antes.pos + ' → ' + s.pos + ' (col ' + s.prof + ', fila ' + s.y + ')';
  const op = { op: 'mover', casilla: casilla, prof: s.prof, lat: s.lat, pos: s.pos };
  const familia = familiaDelMovimiento(m, s);
  if (familia) op.familia = familia;
  const ops = [op];
  const ahora = { prof: s.prof, lat: s.lat, pos: s.pos, x: s.x, y: s.y };
  const clave = 'mover:' + casilla;
  const pendiente = D.order.find(function(it){ return it.clave === clave; });
  const posicion = pendiente && pendiente.posicion || {
    tipo: 'mover', casilla: casilla,
    antes: { prof: antes.prof, x: antes.x, lat: antes.lat, pos: antes.pos, y: antes.y },
    origen: { prof: antes.prof, x: antes.x },
  };
  const yaEstaba = D.order.some(function(it){ return it.clave === clave; });
  pedir(txt, function(){ Object.assign(s, posicion.antes); }, ops, clave, ahora, antes);
  const item = D.order.find(function(it){ return it.clave === clave; });
  if (item){
    if (!item.posicion) item.posicion = posicion;
    item.posicion.valor = { prof: ahora.prof, x: ahora.x };
    const preset = D.order.find(function(otro){ return otro.clave === 'preset-prof:' + casilla; });
    if (preset && preset.posicion){
      item.posicion.origen = preset.posicion.origen;
      preset.posicion.origen = item.posicion.origen;
    }
  }
  // Si un movimiento ya pendiente se actualiza después de un preset, su op
  // debe viajar después del campo profundidad que ahora deja atrás.
  if (yaEstaba){
    const i = D.order.findIndex(function(it){ return it.clave === clave; });
    if (i >= 0) D.order.push(D.order.splice(i, 1)[0]);
  }
}
function instantaneaSlots(m){
  return m.slots.map(function(s){
    return { prof: s.prof, lat: s.lat, pos: s.pos, x: s.x, y: s.y, flechas: (s.flechas || []).slice(), act: s.act };
  });
}

/* ---------- cancha ---------- */
function condIcono(c, semanas){
  const i = condicionDe(c);
  if (i == null) return '';
  const texto = textoCondicion(i, semanas);
  return '<span class="fv-cond c' + i + '" role="img" aria-label="Estado: ' + escA(texto) + '" title="Estado: ' + escA(texto) + '">'
    + '<svg viewBox="0 0 24 24" aria-hidden="true">' + SVG_COND[i] + '</svg></span>';
}
/* FV29/FV35/FV35D/FATIGA_WEB: el juego marca lesión y vuelta así:
   11 = lesión larga (cruz roja); 10, 9 y ≥ 12 = lesionado (cruz amarilla);
   8 = vuelve de lesión con flecha gris diagonal arriba; 5..7 = vuelve de
   lesión con flecha gris horizontal; 0..4 = flechas. Se añadió el índice 8 a
   TEXTO_COND/SVG_COND para conservar la flecha diagonal también en los mapas
   que pasan sólo el índice (por ejemplo la fuente «defecto»).
   COND_LESIONADO, COND_VUELTA, COND_VUELVE_LESION y COND_LESION_LARGA son los
   índices de TEXTO_COND y SVG_COND que se dibujan. */
const COND_LESIONADO = 5;
const COND_VUELTA = 6;
const COND_LESION_LARGA = 7;
const COND_VUELVE_LESION = 8;
function condicionDe(c){
  const n = num(c);
  if (n == null) return null;
  if (n === 11) return COND_LESION_LARGA;
  if (n === 8) return COND_VUELVE_LESION;
  if (n >= 8) return COND_LESIONADO;
  if (n >= 5) return COND_VUELTA;
  return Math.max(0, n);
}
/* FV35D: las dos lesiones comparten el tratamiento (semanas de baja, ficha, XI). */
function esLesion(i){
  return i === COND_LESIONADO || i === COND_LESION_LARGA;
}
/* FV29: «Lesionado · N semana(s)» / «Lesión larga · N semana(s)» con semanas > 0
   (singular con 1). Sin semanas o sin dato queda solo el texto de la condición.
   Las semanas solo cuentan con la lesión. */
function textoCondicion(i, semanas){
  const base = TEXTO_COND[i];
  if (!esLesion(i)) return base;
  const n = num(semanas);
  if (n == null || n <= 0) return base;
  return base + ' · ' + n + (n === 1 ? ' semana' : ' semanas');
}
function etiquetaCondicion(c){
  const i = condicionDe(c);
  return i == null ? '' : TEXTO_COND[i];
}
function condMini(c, pos, semanas, casilla, extra){
  const i = condicionDe(c);
  if (i == null) return '';
  const texto = textoCondicion(i, semanas);
  // FV42: la marca de estado sobre la cancha lleva la casilla para que el
  // arrastre la pueda mover junto con el punto (data-fvcond).
  const marca = casilla == null ? '' : ' data-fvcond="' + escA(casilla) + '"';
  const clase = 'fv-dotcond c' + i + (extra ? ' ' + extra : '');
  return '<span class="' + clase + '"' + marca + ' style="' + pos + '" title="Estado: ' + escA(texto) + '">'
    + '<svg viewBox="0 0 24 24" aria-hidden="true">' + SVG_COND[i] + '</svg></span>';
}
function condDesconocidaHTML(pos, casilla, cancha, extra){
  const marca = casilla == null ? '' : ' data-fvcond="' + escA(casilla) + '"';
  const clase = (cancha ? 'fv-dotcond fv-cond-desconocida' : 'fv-cond fv-cond-desconocida') + (cancha && extra ? ' ' + extra : '');
  const estilo = cancha ? ' style="' + pos + '"' : '';
  const icono = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.4-1.8 3.2"/><path d="M12 17.5h.01"/></svg>';
  return '<span class="' + clase + '"' + marca + estilo + ' role="img" aria-label="Condición desconocida hasta cargar el partido" title="Condición desconocida hasta cargar el partido">' + icono + '</span>';
}
/* FV24D: flechas de estado. El puente las da por índice de plantel
   (`estadoJugador`), así que en la fuente «defecto» se rearman con el mismo
   mecanismo de FC3_CONDICIONES: mapa registro → condición desde los equipos que
   informa estadoBoton() y, después, una condición por índice del plantel. */
function condicionesDeEquipos(equipos){
  const mapa = new Map();
  (equipos || []).forEach(function(eq){
    const ids = eq && Array.isArray(eq.ids) ? eq.ids : [];
    const condiciones = eq && Array.isArray(eq.condiciones) ? eq.condiciones : null;
    if (!condiciones) return;
    ids.forEach(function(id, i){
      const registro = num(id);
      const condicion = condicionDe(condiciones[i]);
      if (registro == null || condicion == null) return;
      mapa.set(registro, condicion);
    });
  });
  return mapa;
}
function condicionesDefectoDe(modelo, mapa){
  if (!modelo || !Array.isArray(modelo.ids) || !mapa || !mapa.size) return null;
  let hay = false;
  const cond = modelo.ids.map(function(id){
    const registro = num(id);
    const condicion = registro != null && mapa.has(registro) ? mapa.get(registro) : null;
    if (condicion != null) hay = true;
    return condicion;
  });
  return hay ? cond : null;
}
/* FV29: semanas de baja por registro, con el mismo mecanismo que
   condicionesDeEquipos (estadoBoton() las informa como `semanas`). El resultado
   se arma con condicionesDefectoDe, igual que las condiciones. */
function semanasDeEquipos(equipos){
  const mapa = new Map();
  (equipos || []).forEach(function(eq){
    const ids = eq && Array.isArray(eq.ids) ? eq.ids : [];
    const semanas = eq && Array.isArray(eq.semanas) ? eq.semanas : null;
    if (!semanas) return;
    ids.forEach(function(id, i){
      const registro = num(id);
      const n = num(semanas[i]);
      if (registro == null || n == null) return;
      mapa.set(registro, Math.max(0, n));
    });
  });
  return mapa;
}
/* FV35: energía por registro, con el mismo mecanismo que las semanas
   (estadoBoton() la informa como `fatiga`, 100 = fresco). El resultado
   se arma con condicionesDefectoDe, igual que las condiciones. */
function fatigaOcultaDeEquipos(equipos){
  const mapa = new Map();
  (equipos || []).forEach(function(eq){
    const ids = eq && Array.isArray(eq.ids) ? eq.ids : [];
    const oculta = eq && Array.isArray(eq.fatigaOculta) ? eq.fatigaOculta : null;
    if (!oculta) return;
    ids.forEach(function(id, i){
      const registro = num(id);
      const n = num(oculta[i]);
      if (registro == null || n == null) return;
      mapa.set(registro, Math.max(0, Math.min(100, n)));
    });
  });
  return mapa;
}
function fatigaDeEquipos(equipos){
  const mapa = new Map();
  (equipos || []).forEach(function(eq){
    const ids = eq && Array.isArray(eq.ids) ? eq.ids : [];
    const fatiga = eq && Array.isArray(eq.fatiga) ? eq.fatiga : null;
    if (!fatiga) return;
    ids.forEach(function(id, i){
      const registro = num(id);
      const n = num(fatiga[i]);
      if (registro == null || n == null) return;
      mapa.set(registro, Math.max(0, Math.min(100, n)));
    });
  });
  return mapa;
}
/* Dos listas por índice iguales (null cuenta como igual a null). */
function igualLista(a, b){
  const x = Array.isArray(a) ? a : null;
  const y = Array.isArray(b) ? b : null;
  if (x == null || y == null) return x == null && y == null;
  return x.length === y.length && x.every(function(v, i){ return v === y[i]; });
}
function tieneCondiciones(m){
  return esProgramado() || !!(m && Array.isArray(m.cond) && m.cond.some(function(v){ return v != null; }));
}
/* Resistencia: línea fina al pie de la tarjeta (no ocupa una celda de la
   rejilla), para que la fila quede en una sola línea. */
function staminaHTML(m, indice){
  if (esDefecto()) return '';
  const enP = enPartido();
  const r = m.res ? m.res[indice] : null;
  let v = 100;
  if (enP && r && r.actual != null){
    const tope = r.max && r.max > 0 ? r.max : 100;
    v = Math.max(0, Math.min(100, Math.round(r.actual / tope * 100)));
  }
  const clase = v >= 75 ? 'hi' : (v >= 50 ? 'md' : 'lo');
  const etiqueta = enP && r && r.actual != null
    ? ('Resistencia ' + r.actual + (r.max ? ' de ' + r.max : ''))
    : 'Resistencia (el juego la carga al saque inicial)';
  return '<span class="fv-st ' + clase + '" role="img" aria-label="' + escA(etiqueta) + '" title="' + escA(etiqueta) + '"><i style="width:' + v + '%"></i></span>';
}
/* FV53: estado de una casilla en la vista previa activa (variante, Config.
   rápida o la formación vigente en Alineación). No toca el modelo.
   - mueve: el jugador cambia de posición (la casilla vieja se muestra
     translúcida y la dorada en el destino).
   - chip: hay ficha dorada previa para su casilla (en variante las 11; en
     Config. rápida solo los que se mueven).
   - x/y: posición donde termina el jugador. */
function previewSlot(m, i){
  const p = D.prev;
  if (!p || !m || !m.slots || !m.slots[i]) return null;
  const s = m.slots[i];
  if (p.tipo === 'variante'){
    if (!Array.isArray(p.puntos)) return null;
    const pt = p.puntos.find(function(x){ return x && x.casilla === i; });
    if (!pt) return null;
    const px = Number(pt.x), py = Number(pt.y);
    const mueve = Math.abs(Number(s.x) - px) >= 0.5 || Math.abs(Number(s.y) - py) >= 0.5;
    return { tipo: 'variante', chip: true, mueve: mueve, x: px, y: py, pos: pt.pos,
      flechas: pt.flechas, act: pt.act, pt: pt };
  }
  if (p.tipo === 'rapida' && p.plan){
    const prof = p.plan.profundidad ? p.plan.profundidad[i] : null;
    const actualProf = s.prof != null ? Number(s.prof) : Number(s.x);
    const mueve = prof != null && Math.abs(Number(prof) - actualProf) >= 0.5;
    const dirs = p.plan.flechas && Array.isArray(p.plan.flechas[i]) ? p.plan.flechas[i] : null;
    const act = p.plan.actitud && p.plan.actitud[i] != null ? p.plan.actitud[i] : null;
    return { tipo: 'rapida', chip: mueve, mueve: mueve,
      x: mueve ? Number(prof) : Number(s.x), y: Number(s.y), pos: s.pos,
      flechas: dirs, act: act, pt: null };
  }
  return null;
}
/* Clases de la ficha dorada que "pertenecen al jugador" cuando su punto real
   se queda como marca vieja (elegido, par de intercambio, foco). FV54B: el
   elegido en intercambio, cambio o comparación usa la misma marca visible que
   la selección normal; no hay resalte naranja de destinos. */
function claseFichaPrevia(m, i, pv){
  if (!m || m !== D.mio || !pv || !pv.chip) return '';
  const yo = D.sel === i;
  const cmpInt = D.cmp && D.cmp.tipo === 'intercambio' ? D.cmp : null;
  const cmpCam = D.cmp && D.cmp.tipo === 'cambio' ? D.cmp : null;
  const swapSel = !!((cmpInt && (i === cmpInt.a || i === cmpInt.b))
    || (cmpCam && i === cmpCam.casilla)
    || (D.modoIntercambio && D.modoIntercambio.casilla === i)
    || (D.modoCambio && D.modoCambio.casilla != null && D.modoCambio.casilla === i));
  const focoIndividual = (D.menu === 'individual' && D.indSlot === i) || (!!D.menu && D.sel === i);
  return [(yo || swapSel) ? 'me sel-vivo' : '', focoIndividual ? 'fv-ind-focus' : ''].filter(Boolean).join(' ');
}
/* FV53: separación perpendicular entre dos flechas que apuntan casi igual. */
const FLECHA_LADO_D = 0.62;
const FLECHAS_CERCA_COS = Math.cos(30 * Math.PI / 180);
function flechasMismaDireccion(dirA, dirB, v){
  const va = PES5_PLANTILLA.vectorFlechaCancha(dirA, v);
  const vb = PES5_PLANTILLA.vectorFlechaCancha(dirB, v);
  if (!va || !vb) return false;
  const la = Math.hypot(va[0], va[1]), lb = Math.hypot(vb[0], vb[1]);
  if (!la || !lb) return false;
  return (va[0] * vb[0] + va[1] * vb[1]) / (la * lb) >= FLECHAS_CERCA_COS;
}
function previaFlechaCandidata(m, i){
  const p = D.prev;
  if (!p || p.tipo !== 'flecha' || p.casilla !== i || !m || m !== D.mio) return null;
  const s = m.slots[i];
  if (!s) return null;
  const actuales = Array.isArray(s.flechas) ? s.flechas : [];
  const marcada = (D.flechaMarca && D.flechaMarca.casilla === i) ? D.flechaMarca.dir : null;
  const res = flechasTrasClic(actuales, p.dir, marcada);
  if (res.accion !== 'agrega' && res.accion !== 'reemplaza') return null;
  return { dir: p.dir };
}
function puntosCanchaHTML(m, o){
  const u = util();
  if (!u || !m) return '';
  const tipAnillos = function(k){
    if (typeof tituloAnillos === 'function') return tituloAnillos(m, k);
    const r = Array.isArray(m.res) ? m.res[k] : null;
    const rv = r ? r.actual : null;
    let st = null;
    if (rv !== '' && rv != null){
      const n = Number(rv);
      if (Number.isFinite(n) && n >= 0 && n <= 100) st = n;
    }
    const hv = typeof fatigaOcultaValor === 'function' ? fatigaOcultaValor(m, k) : null;
    const pct = hv == null ? null : Math.round(hv);
    return (st == null ? 'Estamina sin dato' : 'Estamina ' + st + ' %')
      + ' · ' + (pct == null ? 'Fatiga sin dato' : 'Fatiga ' + pct + ' %');
  };
  const v = !!o.vertical;
  if (o.rival){
    return m.slots.map(function(s, i){
      const x = u.pctX(s.x, s.y, v), y = u.pctY(s.x, s.y, v);
      const nombre = nombreDe(m, m.orden[i]);
      const pos = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) ? 'LIB' : s.pos;
      return '<span class="ep-pitch-dot rv' + (i === 0 ? ' gk' : '') + '" style="left:' + x + '%;top:' + y + '%;" title="' + escA(nombre + ', ' + pos) + '"></span>';
    }).join('');
  }
  if (o.mini) return '';
  // FV52B: las fichas azules reales quedan siempre visibles, también durante
  // la previa de una variante; los chips dorados de la previa se dibujan encima.
  // FV53: el punto real de quien se mueve queda como marca vieja con la MISMA
  // clase compartida (is-dim-prev) en variante y Config. rápida; su chip de
  // condición y sus marcas pasan a la ficha dorada del destino.
  const cmpInt = D.cmp && D.cmp.tipo === 'intercambio' ? D.cmp : null;
  const cmpCam = D.cmp && D.cmp.tipo === 'cambio' ? D.cmp : null;
  /* FV54B: en modo Intercambiar, «Cambiar o intercambiar» o comparación el
     elegido se ve exactamente como una selección normal (me sel-vivo): mismo
     punto dorado y mismo parpadeo. Los demás titulares quedan como siempre,
     sin resalte de destino. En la comparación se marcan los dos elegidos. */
  const selectorSwap = D.modoIntercambio ? D.modoIntercambio.casilla
    : (D.modoCambio && D.modoCambio.casilla != null ? D.modoCambio.casilla
      : (cmpInt ? cmpInt.a : (cmpCam ? cmpCam.casilla : null)));
  const compCambio = typeof posicionCompatibleCambio === 'function' ? posicionCompatibleCambio(m) : null;
  return m.slots.map(function(s, i){
    const x = u.pctX(s.x, s.y, v), y = u.pctY(s.x, s.y, v);
    const idx = m.orden[i];
    const pv = previewSlot(m, i);
    const viejo = !!(pv && pv.mueve);
    const enChip = !!(pv && pv.chip);
    const esSwap = !enChip && (
      (selectorSwap != null && i === selectorSwap)
      || (!!cmpInt && (i === cmpInt.a || i === cmpInt.b))
      || (!!cmpCam && i === cmpCam.casilla));
    const yo = (D.sel === i && !enChip) || esSwap;
    const nombre = nombreDe(m, idx);
    const pos = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) ? 'LIB' : s.pos;
    // COMPATIBLES: titular que puede jugar de la casilla elegida para cambio.
    const compat = !yo && !esSwap && !enChip && !!compCambio && typeof jugaCompatibleCambio === 'function' && jugaCompatibleCambio(m, idx, compCambio);
    const etiqueta = nombre + ', ' + pos + (compat ? ', puede jugar de ' + compCambio.sigla : '');
    const dorsal = dorsalTexto(jugadorDe(m, idx));
    const anillos = (typeof anillosDorsalHTML === 'function') ? anillosDorsalHTML(m, idx, 'punto') : '';
    const dorsalHTMLPunto = dorsal ? '<span class="fv-dot-dorsal" aria-hidden="true">' + esc(dorsal) + '</span>' : '';
    let numero = dorsalHTMLPunto;
    if (anillos){
      const tip = tipAnillos(idx);
      numero = '<span class="fv-anillo-dorsal fv-anillo-dorsal-punto"' + (tip ? ' title="' + escA(tip) + '"' : '') + '>'
        + anillos + dorsalHTMLPunto + '</span>';
    }
    const posCond = 'left:' + x + '%;top:' + y + '%';
    const focoIndividual = ((D.menu === 'individual' && D.indSlot === i) || (!!D.menu && D.sel === i)) && !enChip;
    // FV49: el chip de condición (flecha o «?») parpadea con el círculo elegido.
    const selCond = [yo ? 'sel-vivo' : '', focoIndividual ? 'fv-ind-focus' : ''].filter(Boolean).join(' ');
    const cond = D.capa === 'estado'
      ? (esProgramado() ? condDesconocidaHTML(posCond, i, true, selCond) : condMini(m.cond ? m.cond[idx] : null, posCond, m.sem ? m.sem[idx] : null, i, selCond))
      : '';
    const condVisible = enChip ? '' : cond;
    if (o.soloLectura){
      return '<span class="ep-pitch-dot ro' + (i === 0 ? ' gk' : '') + (viejo ? ' is-dim-prev' : '') + '" style="left:' + x + '%;top:' + y + '%;" data-fvslot="' + i + '">' + numero + '</span>' + condVisible;
    }
    const clase = ['ep-pitch-dot', yo ? 'me sel-vivo' : '', focoIndividual ? 'fv-ind-focus' : '', i === 0 ? 'gk' : '', viejo ? 'is-dim-prev' : '', compat ? 'compatible' : ''].filter(Boolean).join(' ');
    return '<button type="button" class="' + clase + '" style="left:' + x + '%;top:' + y + '%;padding:0" data-onclick="fvPunto(this)" data-slot="' + i + '" aria-label="' + escA(etiqueta) + '">' + numero + '</button>' + condVisible;
  }).join('');
}
function canchaHTML(m, opciones){
  const u = util();
  if (!m || !u) return '';
  const o = opciones || {};
  const v = !!o.vertical;
  const puntos = puntosCanchaHTML(m, o);
  const capas = (o.mini || o.rival) ? ''
    : '<div class="fv-capa">' + capaInteriorHTML(m, v) + previewCapaHTML(m, v) + '</div>';
  return u.cancha({
    vertical: v, pref: o.pref || 'fv', dots: puntos, capas: capas, prev: o.prev || '',
    pos: !(o.mini || o.rival), posHTML: (o.mini || o.rival) ? '' : zonaNaturalHTML(m, v),
    clase: o.mini ? 'fv-mini' : '', alto: o.alto,
  });
}
/* FV9: flecha del minimapa del juego, proporcional al punto del jugador.
   `diametros` es el largo total en diámetros del punto. El trazo oscuro del borde va en el mismo
   path (stroke), así se ve nítido en tema claro y oscuro. El tamaño real lo
   pone el CSS con `--fv-diam` (lo mide `ajustarFlechas`) y `--fv-d`, que
   viaja acá. */
function flechaHTML(dx, dy, color, diametros){
  return PES5_PLANTILLA.flechaVectorHTML(dx, dy, color, diametros);
}
/* FV9: la flecha se mide en diámetros del punto, así que cada capa recibe el
   diámetro real del punto de su cancha (3,4 % del ancho del campo, el mismo
   que `.ep-pitch-dot`). Escala con la cancha en escritorio grande, escritorio
   chico y teléfono, horizontal y vertical. Se recalcula en cada pintar()
   (incluido el resize/girar la pantalla) y durante el arrastre. */
function ajustarFlechas(raiz){
  const host = raiz || D.host;
  if (!host || !host.querySelectorAll) return;
  const telefono = esTelefonoFormacion();
  host.querySelectorAll('.fv-capa').forEach(function(capa){
    const campo = capa.closest ? capa.closest('.ep-pitch-field') : null;
    if (!campo) return;
    const ancho = campo.clientWidth;
    let diametro = PES5_PLANTILLA.diametroPuntoCancha(ancho);
    // CANCHAMOVIL: en el teléfono el chip es proporcional al ancho de la
    // cancha (con tope); las flechas, la sigla y la línea de marcaje toman
    // su radio real para guardar la misma proporción que en escritorio.
    if (telefono && campo.querySelector){
      const punto = campo.querySelector('#fv-pitch-dots .ep-pitch-dot');
      const caja = punto && punto.getBoundingClientRect ? punto.getBoundingClientRect() : null;
      if (caja && caja.width > 0) diametro = Math.round(caja.width * 50) / 100;
    }
    if (diametro) capa.style.setProperty('--fv-diam', diametro + 'px');
  });
}
/* Durante el arrastre no se repinta (se perdería el punto): se mueve también
   la capa del jugador. FV9: la flecha ya no se achica al llegar al borde; se
   sigue dibujando por fuera de la cancha, como en el juego. */
function moverOverlay(casilla, x, y){
  const host = D.host;
  if (!host || !host.querySelectorAll) return;
  host.querySelectorAll('.fv-capa .fv-ov[data-slot="' + casilla + '"]').forEach(function(ov){
    ov.style.left = x + '%';
    ov.style.top = y + '%';
  });
  // FV42: la flecha de estado (y la cruz de lesión, que usa el mismo
  // .fv-dotcond) acompaña al punto durante el arrastre; la sigla y las demás
  // marcas .fv-ov ya se mueven arriba.
  host.querySelectorAll('.fv-dotcond[data-fvcond="' + casilla + '"]').forEach(function(marca){
    marca.style.left = x + '%';
    marca.style.top = y + '%';
  });
  ajustarFlechas(host);
}
/* FV54 · zona natural del jugador seleccionado. El rectángulo sale de
   PITCH_POS_ZONAS (la misma tabla de la grilla que usa el editor) y de
   pitchRectGrillaEn para respetar la cancha horizontal y la vertical. Va en
   la capa inferior (#fv-pitch-pos, z-index 2) debajo de los puntos y sin
   capturar clics. Las posiciones centrales también muestran su zona; el
   portero (PT) no tiene rectángulo en la tabla y no dibuja nada. */
function zonaNaturalHTML(m, v, casilla){
  const u = util();
  if (!u || !u.POS_ZONAS || !u.rect || !m || m !== D.mio) return '';
  const i = casilla != null ? casilla : D.sel;
  if (i == null || !m.slots || !m.slots[i]) return '';
  const pos = String(m.slots[i].pos || '').toUpperCase();
  const z = u.POS_ZONAS[pos];
  if (!z) return '';
  const r = u.rect(z.d[0], z.d[1], z.l[0], z.l[1], v);
  const linea = SIGLA_LINEA[pos] || 'mid';
  const familia = linea === 'def' ? 'def' : (linea === 'att' ? 'att' : 'mid');
  return '<div class="fv-zona-nat zn-' + familia + '" aria-hidden="true" data-fvzona="' + escA(pos) + '"'
    + ' style="left:' + r.left + '%;top:' + r.top + '%;width:' + r.width + '%;height:' + r.height + '%;"></div>';
}
function refrescarZonaNatural(){
  const host = D.host;
  if (!host || !host.querySelector || !D.mio) return;
  const cont = host.querySelector('#fv-pitch-pos');
  if (cont) cont.innerHTML = zonaNaturalHTML(D.mio, esVertical());
}
/* Capas que dibuja el juego sobre la cancha según el submenú. Devuelve el
   contenido (sin el contenedor .fv-capa) para poder refrescar solo la cancha
   durante la vista previa sin repintar el panel ni perder el foco. */
/* FV34: con una vista previa sobre una casilla, la capa real de esa casilla
   (sigla de marcaje, flechas de ataque, actitud defensiva, línea de marca) no
   se dibuja: la vista previa ocupa su lugar y no parpadean dos marcas. */
function capaOcultaPorPrevia(i, capa){
  const p = D.prev;
  if (!p) return false;
  // En una variante todos los indicadores del jugador viajan a su destino;
  // la capa base ya los dibuja allí y la ficha previa sustituye al punto.
  if (p.tipo === 'variante') return false;
  // FV36: la vista previa de marcaje ya no dibuja sigla: no oculta la real.
  if (p.tipo === 'flecha') return false;
  if (p.tipo === 'rival') return capa === 'marcaje' && p.casilla === i;
  if (p.tipo === 'rapida' && p.plan){
    if (capa === 'defensa') return p.plan.actitud[i] != null;
    if (capa === 'ataque') return Array.isArray(p.plan.flechas[i]);
  }
  return false;
}
function puntoCapaPrevio(m, i){
  const pv = previewSlot(m, i);
  if (pv) return { x: pv.x, y: pv.y };
  const s = m.slots[i];
  return { x: s.x, y: s.y };
}
function posicionCapaPrevia(m, i){
  // La sigla visible del líbero sale de los ajustes; el código guardado no se toca.
  if (m && m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) return 'LIB';
  const pv = previewSlot(m, i);
  if (pv && pv.tipo === 'variante' && pv.pos) return pv.pos;
  const s = m.slots[i];
  // POSVAR: si la casilla no trae sigla, sale del codigo crudo del juego.
  return s.pos || (typeof CODIGO_SIGLA !== 'undefined' && s.codigo != null ? CODIGO_SIGLA[s.codigo] : '') || '';
}
function capaInteriorHTML(m, v){
  const u = util();
  const c = D.capa;
  if (c === 'estado' || !u) return '';
  let h = '';
  // FV44B: la marca del jugador elegido (D.sel) en la capa activa parpadea
  // igual que su punto. Las fichas de la vista previa no llevan is-sel.
  const sel = function(i){ return i === D.sel ? ' is-sel' : ''; };
  m.slots.forEach(function(s, i){
    const destino = puntoCapaPrevio(m, i);
    const x = u.pctX(destino.x, destino.y, v), y = u.pctY(destino.x, destino.y, v);
    const pos = 'left:' + x + '%;top:' + y + '%';
    // FV51: la previa de variante usa el resultado real del clic (flechas y
    // actitud según la fuente), no los valores actuales del modelo.
    const ptVar = (m === D.mio && D.prev && D.prev.tipo === 'variante' && Array.isArray(D.prev.puntos))
      ? D.prev.puntos.find(function(pt){ return pt.casilla === i; }) : null;
    if (c === 'ataque' && !capaOcultaPorPrevia(i, 'ataque')){
      let flechas = ptVar && Array.isArray(ptVar.flechas) ? ptVar.flechas : (s.flechas || []);
      const marcada = (m === D.mio && D.flechaMarca && D.flechaMarca.casilla === i) ? D.flechaMarca.dir : null;
      if (m === D.mio && D.prev && D.prev.tipo === 'flecha' && D.prev.casilla === i){
        const res = flechasTrasClic(flechas, D.prev.dir, marcada);
        if (res.accion === 'quita') flechas = res.flechas;
        else if (res.accion === 'reemplaza') flechas = flechas.filter(function(f){ return f !== marcada; });
      }
      flechas.forEach(function(f){
        const r = PES5_PLANTILLA.vectorFlechaCancha(f, v); if (!r) return;
        const esMarcada = !!(marcada && f === marcada);
        h += '<span class="fv-ov' + sel(i) + (esMarcada ? ' is-marcada' : '') + '" data-slot="' + i + '"' + (esMarcada ? ' data-flecha-marcada="true"' : '') + ' style="' + pos + '">' + flechaHTML(r[0], r[1], esMarcada ? '#FF8A3D' : '#FFFFFF', 1.45) + '</span>';
      });
    }
    if (c === 'defensa' && !capaOcultaPorPrevia(i, 'defensa')){
      // FV5: también el arquero tiene su flecha defensiva (Normal = celeste).
      // FV6: apunta al arco propio: izquierda en horizontal, abajo en vertical.
      // FV9: el largo (Alto/Normal/Bajo) va en diámetros del punto, igual que
      // la flecha de ataque; ya no se acorta en la cancha vertical.
      // FV53: si la candidata atacante coincide con la defensiva, se separan.
      const act = ptVar && ptVar.act !== undefined ? ptVar.act : s.act;
      const cand = previaFlechaCandidata(m, i);
      const ladoDef = cand && flechasMismaDireccion(cand.dir, 'abajo', v) ? -FLECHA_LADO_D : 0;
      h += '<span class="fv-ov' + sel(i) + '" data-slot="' + i + '" style="' + pos + (ladoDef ? ';--fv-lado:' + ladoDef : '') + '">' + PES5_PLANTILLA.flechaDefensaHTML(act, v) + '</span>';
    }
    if (c === 'pos'){
      const posActual = posicionCapaPrevia(m, i);
      const linea = SIGLA_LINEA[posActual] || 'mid';
      h += '<span class="fv-ov fv-sig l-' + linea + sel(i) + '" data-slot="' + i + '" style="' + pos + '">' + esc(posActual) + '</span>';
    }
    if (c === 'marcaje' && i > 0 && !capaOcultaPorPrevia(i, 'marcaje')){
      const mk = Math.max(0, Math.min(3, s.mark));
      h += '<span class="fv-ov fv-sig m' + mk + sel(i) + '" data-slot="' + i + '" style="' + pos + '">' + SIGLA_MARCAJE[mk] + '</span>';
    }
  });
  if (c === 'marcaje' && D.rival){
    const R = D.rival;
    const espejo = function(i){ const s = puntoCapaPrevio(R, i); return { x: 49 - s.x, y: 48 - s.y }; };
    let svg = '';
    m.slots.forEach(function(s, i){
      if (s.mark < 2 || s.rival == null || !rivalElegibleParaMarca(s, s.rival, R) || !R.slots[s.rival]) return;
      if (D.prev && D.prev.tipo === 'rival' && D.prev.casilla === i) return;   // FV34
      const r = espejo(s.rival);
      const propia = puntoCapaPrevio(m, i);
      svg += '<line data-slot="' + i + '"' + (i === D.sel ? ' class="is-sel"' : '') + ' x1="' + u.pctX(propia.x, propia.y, v) + '" y1="' + u.pctY(propia.x, propia.y, v) + '" x2="' + u.pctX(r.x, r.y, v) + '" y2="' + u.pctY(r.x, r.y, v) + '"/>';
    });
    h += '<svg class="fv-mkline" viewBox="0 0 100 100" preserveAspectRatio="none">' + svg + '</svg>';
    R.slots.forEach(function(s, i){
      const r = espejo(i);
      const linea = SIGLA_LINEA[s.pos] || 'mid';
      const objetivo = m.slots.some(function(j){ return j.mark >= 2 && j.rival === i && rivalElegibleParaMarca(j, i, R); });
      const siglaRival = s.pos || '—';
      const dorsalR = (typeof jugadorDe === 'function' && typeof dorsalTexto === 'function')
        ? dorsalTexto(jugadorDe(R, R.orden[i])) : '';
      h += '<span class="fv-rdot ep-line-' + linea + (objetivo ? ' is-target' : '') + '" style="left:' + u.pctX(r.x, r.y, v) + '%;top:' + u.pctY(r.x, r.y, v) + '%" role="img" aria-label="' + escA(nombreDe(R, R.orden[i]) + ', ' + siglaRival) + '" title="' + escA(nombreDe(R, R.orden[i]) + ' · ' + siglaRival) + '">'
        + (dorsalR ? '<span class="fv-dot-dorsal" aria-hidden="true">' + esc(dorsalR) + '</span>' : '') + '</span>';
    });
  }
  return h;
}
/* FV24: vista previa sobre la cancha de la opción que tiene el cursor o el
   foco. No toca el modelo ni la cola: solo dibuja. */
function previewCapaHTML(m, v){
  const u = util();
  const p = D.prev;
  // R5: en Alineación la propuesta abierta de Alineación auto. se dibuja sobre
  // las fichas vigentes (siempre fichas doradas, FV42).
  if (u && m && m === D.mio && D.auto && D.auto.fase === 'vista' && (D.menu === 'alineacion' || !p)) return autoCapaHTML(m, v);
  if (!u || !p || !m) return '';
  let h = '';
  const punto = function(s){ return { x: u.pctX(s.x, s.y, v), y: u.pctY(s.x, s.y, v) }; };
  // FV46A: misma ficha que FV42 (Alineación): círculo del tamaño del punto con
  // dorsal dentro y la flecha de condición de su jugador.
  const ficha = function(pt, x, y, clases){
    const pos = 'left:' + x + '%;top:' + y + '%';
    let out = '<span class="fv-prev-prof fv-prev-ficha' + (clases ? ' ' + clases : '') + '" style="' + pos + '">'
      + '<span class="fv-prev-num">' + esc(pt.dorsal || '') + '</span></span>';
    // FV53B2: la condición lleva su casilla (data-fvcond) para viajar con la ficha.
    if (esProgramado()) out += condDesconocidaHTML(pos, pt.casilla, true);
    else if (pt.cond != null && typeof condMini === 'function') out += condMini(pt.cond, pos, pt.sem, pt.casilla);
    return out;
  };
  if (p.tipo === 'flecha' && m.slots[p.casilla] && m === D.mio){
    // FV52: la candidata solo se dibuja si la regla pura agrega o reemplaza;
    // con dos activas y sin marca, las otras seis son inertes. La candidata va
    // en naranja y parpadeando en fase con el jugador (is-sel).
    const s = m.slots[p.casilla];
    const actuales = Array.isArray(s.flechas) ? s.flechas : [];
    const marcada = (D.flechaMarca && D.flechaMarca.casilla === p.casilla) ? D.flechaMarca.dir : null;
    const res = flechasTrasClic(actuales, p.dir, marcada);
    if (res.accion !== 'agrega' && res.accion !== 'reemplaza') return '';
    const r = PES5_PLANTILLA.vectorFlechaCancha(p.dir, v);
    const c = punto(s);
    // FV53: si la defensiva de la vista defensa coincide, se separan las dos.
    const ladoCand = (D.capa === 'defensa' && flechasMismaDireccion(p.dir, 'abajo', v)) ? FLECHA_LADO_D : 0;
    if (r) h += '<span class="fv-ov is-sel fv-flecha-candidata" data-fvprev-slot="' + p.casilla + '" style="left:' + c.x + '%;top:' + c.y + '%' + (ladoCand ? ';--fv-lado:' + ladoCand : '') + '">' + flechaHTML(r[0], r[1], '#FF8A3D', 1.45) + '</span>';
  } else if (p.tipo === 'rival' && m.slots[p.casilla] && D.rival && D.rival.slots[p.rival]){
    const c = punto(m.slots[p.casilla]);
    const rs = D.rival.slots[p.rival];
    const r = { x: u.pctX(49 - rs.x, 48 - rs.y, v), y: u.pctY(49 - rs.x, 48 - rs.y, v) };
    const lineaRival = SIGLA_LINEA[rs.pos] || 'mid';
    const dorsalPrev = (typeof jugadorDe === 'function' && typeof dorsalTexto === 'function')
      ? dorsalTexto(jugadorDe(D.rival, D.rival.orden[p.rival])) : '';
    h += '<svg class="fv-mkline" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="' + c.x + '" y1="' + c.y + '" x2="' + r.x + '" y2="' + r.y + '"/></svg>'
      + '<span class="fv-rdot fv-prev-op ep-line-' + lineaRival + '" style="left:' + r.x + '%;top:' + r.y + '%" role="img" aria-label="' + escA(nombreDe(D.rival, D.rival.orden[p.rival]) + ', ' + rs.pos) + '">'
      + (dorsalPrev ? '<span class="fv-dot-dorsal" aria-hidden="true">' + esc(dorsalPrev) + '</span>' : '') + '</span>';
  } else if (p.tipo === 'variante'){
    // FV28: la misma ficha que Config. rápida (.fv-prev-prof: círculo amarillo
    // punteado) con el dorsal dentro. FV36: los 11 titulares.
    // FV42: cada ficha lleva la flecha de estado de su jugador, con la misma
    // marca .fv-dotcond (color, giro y tamaño) que el punto real.
    // FV53: las marcas del jugador (elegido, intercambio, foco) pasan a la ficha.
    (p.puntos || []).forEach(function(pt){
      const pv = previewSlot(m, pt.casilla);
      h += ficha(pt, u.pctX(pt.x, pt.y, v), u.pctY(pt.x, pt.y, v), claseFichaPrevia(m, pt.casilla, pv));
    });
  } else if (p.tipo === 'rapida' && p.plan){
    m.slots.forEach(function(s, i){
      const pv = previewSlot(m, i);
      const ax = pv ? pv.x : s.x, ay = pv ? pv.y : s.y;
      const c = { x: u.pctX(ax, ay, v), y: u.pctY(ax, ay, v) };
      if (pv && pv.chip){
        const idx = m.orden && m.orden[i] != null ? m.orden[i] : null;
        const pt = {
          casilla: i,
          dorsal: dorsalTexto(jugadorDe(m, idx)),
          cond: idx != null && m.cond ? m.cond[idx] : null,
          sem: idx != null && m.sem ? m.sem[idx] : null,
        };
        h += ficha(pt, c.x, c.y, claseFichaPrevia(m, i, pv));
      }
      const act = pv && pv.act != null ? pv.act : (p.plan.actitud ? p.plan.actitud[i] : null);
      const dirs = pv && Array.isArray(pv.flechas) ? pv.flechas : (Array.isArray(p.plan.flechas && p.plan.flechas[i]) ? p.plan.flechas[i] : null);
      // FV53: todo lo del jugador (ataque y defensa) va donde termina, no en su
      // punto viejo. Si ambas flechas apuntan casi igual, se separan en paralelo.
      const ladosAtaque = [];
      let ladoDef = 0, cerca = 0;
      (dirs || []).forEach(function(dir, k){
        if (act != null && flechasMismaDireccion(dir, 'abajo', v)){
          cerca++;
          ladosAtaque[k] = FLECHA_LADO_D * cerca;
        } else ladosAtaque[k] = 0;
      });
      if (cerca) ladoDef = -FLECHA_LADO_D;
      if (act != null){
        h += '<span class="fv-ov" data-slot="' + i + '" style="left:' + c.x + '%;top:' + c.y + '%' + (ladoDef ? ';--fv-lado:' + ladoDef : '') + '">'
          + PES5_PLANTILLA.flechaDefensaHTML(act, v) + '</span>';
      }
      if (dirs) dirs.forEach(function(dir, k){
        const r = PES5_PLANTILLA.vectorFlechaCancha(dir, v);
        if (!r) return;
        const lado = ladosAtaque[k] || 0;
        h += '<span class="fv-ov" data-slot="' + i + '" style="left:' + c.x + '%;top:' + c.y + '%' + (lado ? ';--fv-lado:' + lado : '') + '">' + flechaHTML(r[0], r[1], '#FFD45A', 1.45) + '</span>';
      });
    });
  }
  return h ? '<div class="fv-prevcapa">' + h + '</div>' : '';
}
function refrescarCancha(){
  const host = D.host;
  if (!host || !D.mio) return;
  const v = esVertical();
  const dots = host.querySelector('#fv-pitch-dots');
  if (dots) dots.innerHTML = puntosCanchaHTML(D.mio, { vertical: v, soloLectura: !puedeEditar() });
  const capa = host.querySelector('.fv-capa');
  if (capa) capa.innerHTML = capaInteriorHTML(D.mio, v) + previewCapaHTML(D.mio, v);
  refrescarZonaNatural();
  ajustarFlechas(host);
}
const CAPAS = [['pos', 'Posición'], ['ataque', 'Ataque'], ['defensa', 'Defensa'], ['marcaje', 'Marcaje']];
function capasHTML(){
  // FV36: «Intercambiar» es el 5.º chip; no es una capa, así que va aparte.
  const puede = D.sel != null || enModoIntercambio();
  const enDefecto = typeof esDefecto === 'function' && esDefecto();
  const iconos = {
    pos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>',
    ataque: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M9 5h10v10"/></svg>',
    defensa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    marcaje: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>',
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>'
  };
  return '<div class="fv-capas" role="group" aria-label="Qué dibujar en la cancha (por defecto, el estado)">'
    + CAPAS.filter(function(c){ return !(enDefecto && c[0] === 'marcaje'); }).map(function(c){
      return '<button type="button" data-onclick="fvCapa(this)" data-c="' + c[0] + '" aria-pressed="' + (D.capa === c[0]) + '">' + iconos[c[0]] + c[1] + '</button>';
    }).join('')
    + '<button type="button" class="fv-capa-swap" data-onclick="fvIntercambiar()" aria-pressed="' + enModoIntercambio() + '"'
    + (puede ? '' : ' disabled') + '>' + iconos.swap + 'Intercambiar</button>'
    + '</div>';
}
function esquemaTexto(m){
  const cuenta = { def: 0, mid: 0, att: 0 };
  m.slots.forEach(function(s, i){
    if (!i) return;
    cuenta[SIGLA_LINEA[s.pos] || 'mid']++;
  });
  return cuenta.def + '-' + cuenta.mid + '-' + cuenta.att;
}

/* ---------- selección y cambios ---------- */
function posInfoHTML(){
  const m = D.mio;
  const u = util();
  if (!m) return '';
  // FV22: la ficha de la cancha vive en un espacio de alto fijo. Al elegir un
  // jugador no se inserta ni corre el contenido: el bloque vacío ya ocupa ese
  // alto y solo cambia su contenido.
  if (D.cmp){
    return '<div class="fv-info-slot"><p class="fv-hint fv-info-vacio fv-info-aviso">' + (D.cmp.tipo === 'intercambio' ? 'Confirma el intercambio o toca otro punto.' : 'Confirma el cambio o toca otro jugador.') + '</p></div>';
  }
  if (D.sel == null){
    return '<div class="fv-info-slot"><p class="fv-hint fv-info-vacio fv-info-aviso">Toca un punto para configurar al jugador.</p></div>';
  }
  const i = D.sel, s = m.slots[i];
  const posVisible = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i)
    ? 'LIB'
    : (s.pos || (typeof CODIGO_SIGLA !== 'undefined' && s.codigo != null ? CODIGO_SIGLA[s.codigo] : '') || '');
  const opciones = u ? u.opcionesPosicion(m.slots, i, i === 0) : [];
  const dorsal = dorsalTexto(jugadorDe(m, m.orden[i]));
  const anterior = m.orden[i === 0 ? Math.min(10, m.orden.length - 1) : i - 1];
  const siguiente = m.orden[i === 10 ? 0 : i + 1];
  const chevronIzq = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const chevronDer = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const chevronAbajo = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const posiciones = '<div class="fv-pos-lista" role="listbox" aria-label="Posiciones posibles">'
    + opciones.map(function(o){
      const actual = o.pos === s.pos;
      const motivo = o.motivo === 'formacion' ? 'No en esta formación' : (o.motivo === 'ocupada' ? 'Ocupada' : '');
      return '<button type="button" class="fv-pos-op' + (actual ? ' on' : '') + '" role="option" aria-selected="' + actual + '"'
        + (o.disponible ? '' : ' disabled')
        + (motivo ? ' title="' + escA(motivo) + '"' : '')
        + ' data-onclick="fvSelPos(this.dataset.pos)" data-pos="' + escA(o.pos) + '">' + esc(o.pos) + '</button>';
    }).join('') + '</div>';
  return '<div class="fv-info-slot fv-info-jugador"><div class="ep-pitch-info fv-info-sel fv-jugador-linea">'
    + '<span class="fv-jugador-nombre">' + esc(nombreDe(m, m.orden[i])) + '</span>'
    // FV52: ‹ queda pegada a la izquierda del dorsal y › al borde derecho de la tarjeta.
    + '<span class="fv-jugador-par">'
    + '<button type="button" class="fv-jugador-paso fv-jugador-prev" data-onclick="fvFila(this)" data-idx="' + escA(anterior) + '" aria-label="Jugador anterior">' + chevronIzq + '</button>'
    + (dorsal ? '<span class="fv-jugador-dorsal fv-info-dorsal">#' + esc(dorsal) + '</span>' : '')
    + '</span>'
    + '<details class="fv-possel" aria-label="Posición"><summary class="fv-poschip" aria-label="Posición">' + esc(posVisible) + chevronAbajo + '</summary></details>'
    // FV51: la lista va como hermano en el flujo, debajo de la fila; se ve
    // solo con el details abierto (CSS :has). Sin posiciones absolutas.
    + posiciones
    + '<button type="button" class="fv-jugador-paso fv-jugador-next" data-onclick="fvFila(this)" data-idx="' + escA(siguiente) + '" aria-label="Jugador siguiente">' + chevronDer + '</button>'
    + '</div></div>';
}
function moverACasilla(casilla, x, y){
  const u = util(), m = D.mio;
  if (!u || !m || casilla === 0) return false;
  const s = m.slots[casilla];
  if (!s) return false;
  const nx = Math.max(2, Math.min(47, Math.round(x)));
  const ny = Math.max(1, Math.min(47, Math.round(y)));
  /* FV54: la regla de zona (rectángulo de la sigla actual; las centrales sin
     restricción; las de banda toman la sigla del rectángulo donde caen) vive
     en posicionAlMover. Si el cambio de sigla no se puede asignar (duplicado
     de banda, línea completa o familia de banda), se conserva la sigla actual
     y se avisa; nunca se elige otra posición por geometría a escondidas. */
  const arrastrando = typeof _arrastre !== 'undefined' && _arrastre && _arrastre.activo;
  const codigoPrevio = (arrastrando && _arrastre.antes && _arrastre.antes.pos) ? _arrastre.antes.pos : s.pos;
  /* En un arrastre la regla de zona se calcula SIEMPRE desde la sigla con la
     que empezó el jugador: si no, al pasar por el centro un DLI se volvería CC
     (las centrales conservan su sigla) y ya no llegaría a DLD en la otra banda. */
  const slotOrigen = (arrastrando && codigoPrevio && codigoPrevio !== s.pos)
    ? Object.assign({}, s, { pos: codigoPrevio }) : s;
  const pos = (u.posicionAlMover ? u.posicionAlMover(m.slots, slotOrigen, nx, ny) : (u.posicionEn(nx, ny) || codigoPrevio));
  let elegida = (pos || codigoPrevio || '').toUpperCase();
  let aviso = null;
  if (elegida !== s.pos){
    const puede = !u.puedeAsignar || u.puedeAsignar(m.slots, elegida, s);
    if (!puede){
      const esBanda = !!(u.BANDA && u.BANDA.has && u.BANDA.has(elegida));
      aviso = esBanda
        ? 'Ya hay un ' + elegida + ' en la formación: se mantiene ' + codigoPrevio + '.'
        : 'Esa posición no cabe en la formación: se mantiene ' + codigoPrevio + '.';
      elegida = codigoPrevio;
    }
  }
  s.x = nx; s.y = ny; s.prof = nx; s.lat = latDeFila(ny); s.pos = elegida;
  // Durante el arrastre el aviso se muestra al soltar (evita repetirlo en
  // cada pointermove); en teclado o llamadas directas se muestra al instante.
  if (arrastrando) _arrastre.aviso = aviso;
  else {
    D.avisoMov = aviso;
    if (aviso) msg(aviso, true);
  }
  return true;
}
/* FV24B: tocar un punto (o su fila del plantel) abre la configuración
   individual de ESE jugador en el panel. Tocar otro punto cambia de jugador;
   no intercambia (el intercambio tiene su botón dentro del panel). */
function abrirIndividual(casilla){
  const m = D.mio;
  if (!m || D.indSlot != null && D.menu === 'individual' && D.indSlot === casilla && D.sel === casilla) return;
  if (!(casilla >= 0 && casilla <= 10)) return;
  D.menu = 'individual';
  D.indSlot = casilla;
  D.menuNivel = null;
  D.rivalAbierta = false;
  D.sel = casilla;
  D.ver = null;
  D.banca = null;
  D.cmp = null;
  D.prev = null;
  D.flechaMarca = null;
  D.modoCambio = null;
}
function cerrarIndividual(){
  D.menu = null;
  D.indSlot = null;
  D.menuNivel = null;
  D.sel = null;
  D.ver = null;
  D.prev = null;
  D.flechaMarca = null;
  D.modoCambio = null;
}
function enModoIntercambio(){ return !!(D.modoIntercambio && D.mio); }
/* FV53B1: el flujo de «Cambiar o intercambiar» deja un titular elegido
   esperando destino. Un suplente/reserva abre el cambio de siempre; otro
   titular pasa al mismo intercambio del botón «Intercambiar» (misma
   comparación, reglas, Deshacer/Confirmar y animación FV52). Tocar al mismo
   titular cancela la selección. */
function elegirTitularSwap(casilla){
  const modo = D.modoCambio;
  const m = D.mio;
  if (!modo || !m) return false;
  if (casilla === modo.casilla){
    D.modoCambio = null; D.sel = null; D.cmp = null; D.ver = null;
    return true;
  }
  if (casilla === 0 && modo.casilla !== 0){
    msg('En el intercambio elige un jugador de campo: el arquero no se cambia.', true);
    return true;
  }
  if ((enPartido() || esDefecto()) && (modo.casilla === 0 || casilla === 0)){
    const otro = modo.casilla === 0 ? casilla : modo.casilla;
    if (!esPortero(m, m.orden[otro])){ msg('Al arquero solo lo reemplaza otro portero.', true); return true; }
  }
  const origen = modo.casilla;
  D.modoCambio = null;
  entrarIntercambio(origen);
  elegirDestinoIntercambio(casilla);
  return true;
}
function tocarTitular(casilla){
  const m = D.mio;
  if (!m || D.cmp) return;
  if (D.banca != null){ abrirCmp(casilla, D.banca); return; }
  if (D.modoIntercambio){ elegirDestinoIntercambio(casilla); return; }
  if (D.modoCambio){ elegirTitularSwap(casilla); return; }
  if (D.menu === 'individual' && D.indSlot === casilla){ cerrarIndividual(); return; }
  abrirIndividual(casilla);
}
/* FV24B: el intercambio solo mueve a los dos titulares de casilla (entra a la
   cola y se deshace como siempre). Devuelve false si la regla del arquero lo
   impide, para que el modo intercambio siga esperando otro destino. */
function intercambiar(a, b){
  const m = D.mio, o = m.orden;
  if (a === b) return false;
  // La misma regla que el cambio desde la lista. Con el partido empezado al
  // arquero solo lo reemplaza otro portero. En la formación por defecto vale
  // igual (es la regla del plantel, no la del partido).
  if ((enPartido() || esDefecto()) && (a === 0 || b === 0)){
    const otro = a === 0 ? b : a;
    if (!esPortero(m, o[otro])){ msg('Al arquero solo lo reemplaza otro portero.', true); return false; }
  }
  const ia = o[a], ib = o[b];
  o[a] = ib; o[b] = ia;
  pedir('Intercambio de posición: ' + nombreDe(m, ib) + ' ↔ ' + nombreDe(m, ia),
    function(){ o[a] = ia; o[b] = ib; },
    [{ op: 'intercambiar', casillaA: a, casillaB: b }]);
  return true;
}
/* FV24B: «Intercambiar» desde el panel del jugador. Cierra el panel, deja la
   cancha libre y pide el otro titular. Nunca ofrece banca ni reservas. */
function entrarIntercambio(casilla){
  const m = D.mio;
  if (!m || !(casilla >= 0 && casilla <= 10)) return;
  D.modoIntercambio = { casilla: casilla };
  D.modoCambio = null;
  D.menu = null; D.indSlot = null; D.menuNivel = null;
  // FV36: el jugador elegido sigue marcado en la cancha mientras se busca el otro.
  D.sel = casilla; D.ver = null; D.banca = null; D.cmp = null; D.prev = null;
  D.flechaMarca = null;
  D.capa = 'estado';
}
/* FV36: sale del modo intercambio y vuelve a tener elegido al jugador de origen
   (no abre el panel: el botón vive en la fila de modos de la cancha). */
function salirIntercambio(){
  const modo = D.modoIntercambio;
  D.modoIntercambio = null;
  D.modoCambio = null;
  D.cmp = null;
  if (modo && D.mio) abrirIndividual(modo.casilla);
}
function elegirDestinoIntercambio(casilla){
  const modo = D.modoIntercambio;
  const m = D.mio;
  if (!modo || !m) return;
  if (!(casilla >= 0 && casilla <= 10)) return;
  if (casilla === modo.casilla){
    if (D.cmp && D.cmp.tipo === 'intercambio'){ D.cmp = null; D.ver = null; return; }
    salirIntercambio();
    return;
  }
  // FV52: el segundo se puede cambiar en caliente desde la comparación.
  const cambiando = !!(D.cmp && D.cmp.tipo === 'intercambio');
  if (cambiando && D.cmp.b === casilla) return;
  // FV49: al tocar el segundo titular se muestra la comparación en el panel
  // (con Confirmar abajo). La regla del arquero se valida antes de abrirla.
  if (casilla === 0 && modo.casilla !== 0){
    msg('En el intercambio elige un jugador de campo: el arquero no se cambia.', true);
    return;
  }
  if ((enPartido() || esDefecto()) && (modo.casilla === 0 || casilla === 0)){
    const otro = modo.casilla === 0 ? casilla : modo.casilla;
    if (!esPortero(m, m.orden[otro])){ msg('Al arquero solo lo reemplaza otro portero.', true); return; }
  }
  D.cmp = { tipo: 'intercambio', a: modo.casilla, b: casilla };
  D.ver = null;
}
function confirmarIntercambio(){
  const c = D.cmp;
  if (!c || c.tipo !== 'intercambio') return false;
  const destino = c.b;
  if (!intercambiar(c.a, c.b)) { D.cmp = null; return false; }
  D.cmp = null;
  D.modoIntercambio = null;
  abrirIndividual(destino);
  return true;
}
/* Foco al primer destino posible del modo intercambio (accesibilidad). */
function enfocarPrimerDestino(){
  const host = D.host, modo = D.modoIntercambio;
  if (!host || !modo || !host.querySelectorAll) return;
  const puntos = host.querySelectorAll('#fv-pitch-dots .ep-pitch-dot[data-slot]');
  for (let i = 0; i < puntos.length; i++){
    const el = puntos[i];
    const c = Number(el.dataset ? el.dataset.slot : NaN);
    if (c >= 0 && c <= 10 && c !== modo.casilla){ try { el.focus(); } catch(e){} return; }
  }
}
/* FV36: el botón «Intercambiar» de la fila de modos. Con un jugador elegido
   entra al modo; pulsarlo otra vez (o tocar al mismo jugador) cancela. */
function fvIntercambiar(){
  if (!puedeEditar() || !D.mio) return;
  if (enModoIntercambio()){ salirIntercambio(); pintar(); return; }
  if (D.sel == null) return;
  entrarIntercambio(D.sel);
  pintar();
  enfocarPrimerDestino();
}
function fvIntercambioCancelar(){
  if (!D.modoIntercambio) return;
  salirIntercambio();
  pintar();
}
const MSG_RESERVA_PARTIDO = 'Con el partido empezado las reservas no pueden entrar ni subir a la banca.';
/* FV52B: tocar un suplente o reserva lo deja seleccionado (fila naranja que
   parpadea) sin cambiar el panel derecho. El segundo toque decide el destino:
   un titular abre la comparación de cambio; otro jugador de banca/reservas
   intercambia sus lugares. Tocar al mismo jugador cancela. */
function tocarBanca(indice){
  const m = D.mio;
  if (!m || D.cmp || D.modoIntercambio) return;
  if (D.sel != null){ abrirCmp(D.sel, indice); return; }
  if (D.salidos.indexOf(indice) >= 0){ msg('Ese jugador ya salió: no puede volver a entrar.', true); return; }
  const casilla = m.orden.indexOf(indice);
  if (!(casilla >= 11)) return;
  if (enPartido() && casilla > 22){ msg(MSG_RESERVA_PARTIDO, true); return; }
  if (D.banca === indice){ D.banca = null; D.ver = null; return; }
  if (D.banca != null){ moverBanca(D.banca, indice); return; }
  D.banca = indice; D.ver = null; D.cmp = null; D.prev = null;
}
/* FV52B: reordena la banca (suplente↔suplente, reserva↔reserva) o sube un
   reserva a la banca y baja el suplente a reservas. Es un pendiente normal con
   deshacer; viaja como op «intercambiar» en vivo y como bancaSwaps en el
   pedido de la fuente defecto. Con el partido empezado los reservas no
   participan y los que ya salieron no vuelven. */
function moverBanca(a, b){
  const m = D.mio;
  if (!m || a === b) return false;
  const o = m.orden;
  const ca = o.indexOf(a), cb = o.indexOf(b);
  if (!(ca >= 11 && cb >= 11)) return false;
  if (D.salidos.indexOf(a) >= 0 || D.salidos.indexOf(b) >= 0){
    msg('Ese jugador ya salió: no puede volver a entrar.', true);
    return false;
  }
  if (enPartido() && (ca > 22 || cb > 22)){ msg(MSG_RESERVA_PARTIDO, true); return false; }
  const va = o[ca], vb = o[cb];
  o[ca] = vb; o[cb] = va;
  pedir('Banca: ' + nombreDe(m, a) + ' ↔ ' + nombreDe(m, b),
    function(){ o[ca] = va; o[cb] = vb; },
    [{ op: 'intercambiar', casillaA: ca, casillaB: cb }]);
  D.banca = null; D.ver = null; D.cmp = null;
  return true;
}
function abrirCmp(casilla, entra){
  const m = D.mio;
  if (!m) return;
  if (D.salidos.indexOf(entra) >= 0){ msg('Ese jugador ya salió: no puede volver a entrar.', true); return; }
  if (enPartido() && m.cambiosRestantes != null && m.cambiosRestantes <= 0){ msg('Sin cambios disponibles: no quedan sustituciones.', true); return; }
  if (enPartido() && casillaDe(m, entra) > 22){ msg(MSG_RESERVA_PARTIDO, true); return; }
  if ((enPartido() || esDefecto()) && m.slots[casilla].pos === 'PT' && !esPortero(m, entra)){ msg('Al arquero solo lo reemplaza otro portero.', true); return; }
  D.cmp = { tipo: 'cambio', casilla: casilla, entra: entra };
}
function pasarRoles(m, sale, entra){
  // El juego le pasa el rol del que sale al que entra (capitán y lanzadores).
  Object.keys(m.cab.lanzadores).forEach(function(k){ if (m.cab.lanzadores[k] === sale) m.cab.lanzadores[k] = entra; });
  if (m.cab.capitan === sale) m.cab.capitan = entra;
}
function aplicarCambio(casilla, entra){
  const m = D.mio;
  if (!m) return;
  const o = m.orden;
  const sale = o[casilla];
  if (sale === entra) return;
  if (casilla === 0 && !esPortero(m, entra)){ msg('Al arquero solo lo reemplaza otro portero.', true); return; }
  if (!enPartido()){
    const ce = o.indexOf(entra);
    if (ce < 0) return;
    o[casilla] = entra; o[ce] = sale;
    const rolesAntes = JSON.parse(JSON.stringify(m.cab));
    pasarRoles(m, sale, entra);
    pedir('Cambio: entra ' + nombreDe(m, entra) + ' por ' + nombreDe(m, sale),
      function(){ o[casilla] = sale; o[ce] = entra; m.cab = rolesAntes; },
      [{ op: 'cambio', entra: entra, sale: sale }]);
    return;
  }
  if (m.cambiosRestantes != null && m.cambiosRestantes <= 0){ msg('Sin cambios disponibles: no quedan sustituciones.', true); return; }
  const c = casillaDe(m, entra);
  if (c < 11 || c > 22){ msg('Con el partido empezado solo entra un jugador de la banca.', true); return; }
  const q = { entra: entra, sale: sale };
  m.cola.push(q);
  // FV24B: si el puente no informa el restante, se arranca del total conocido
  // (3) para que el contador baje en el acto con cada cambio de la cola.
  if (m.cambiosRestantes == null) m.cambiosRestantes = totalCambiosDe(m);
  m.cambiosRestantes--;
  pedir('Sustitución: entra ' + nombreDe(m, entra) + ' por ' + nombreDe(m, sale),
    function(){
      const k = m.cola.indexOf(q);
      if (k >= 0) m.cola.splice(k, 1);
      if (m.cambiosRestantes != null) m.cambiosRestantes++;
    },
    [{ op: 'cambio', entra: entra, sale: sale }]);
}
function confirmarCmp(){
  if (!D.cmp) return;
  const c = D.cmp;
  D.cmp = null; D.sel = null; D.banca = null; D.ver = null; D.modoCambio = null;
  aplicarCambio(c.casilla, c.entra);
  pintar();
}

/* ---------- esquema y variante ---------- */
async function cargarVariantes(){
  if (D.variantes) return D.variantes;
  try {
    const res = await fetch('js/pes5/pes5-variantes.json', { cache: 'force-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    D.variantes = await res.json();
  } catch(e){
    D.variantes = { esquemas: [], reglaActitud: {} };
    msg('No se pudo cargar el catálogo de esquemas (' + ((e && e.message) || 'error') + ').', true);
  }
  return D.variantes;
}
function varianteSel(){
  const cat = D.variantes;
  if (!cat || !cat.esquemas || D.esqSel == null) return null;
  const e = cat.esquemas[D.esqSel];
  if (!e || D.varSel == null) return null;
  const v = e.variantes[D.varSel];
  if (!v) return null;
  return { esquema: e, variante: v };
}
function lineasDeVariante(v){
  const n = { def: 0, mid: 0, att: 0 };
  (v.puestos || []).forEach(function(p, i){
    if (!i) return;
    n[SIGLA_LINEA[p.sigla] || 'mid']++;
  });
  return n;
}
/* FV27: dónde queda cada una de las 11 casillas con la variante. Es el cálculo
   ÚNICO: lo usan aplicarVariante (escribe el modelo) y la vista previa del menú
   (solo dibuja). Función pura: no toca el modelo. */
function destinosVariante(variante){
  return (variante && variante.puestos ? variante.puestos : []).map(function(p, i){
    const prof = Math.max(2, Math.min(47, Math.round(num(p.prof) || 2)));
    const lat = num(p.lat);
    const latF = lat == null ? null : Math.max(6, Math.min(99, Math.round(lat)));
    return {
      prof: prof,
      lat: latF,
      pos: String(p.sigla || '').toUpperCase(),
      x: prof,
      y: (i === 0 || latF == null) ? 24 : filaLateral(latF),
    };
  });
}
/* FV51: resultado único de aplicar una variante, por casilla:
   { x, y, prof, lat, pos, flechas, act }. En vivo y programado la variante
   deja sin flechas y con la actitud de la regla; en la fuente defecto solo
   mueve posiciones y conserva flechas y actitud. Lo comparten aplicarVariante
   y todas las capas de la vista previa. Función pura: no toca el modelo. */
function resultadoVariante(m, variante, regla, defecto){
  const reglaAct = regla || (typeof D !== 'undefined' && D.variantes && D.variantes.reglaActitud) || {};
  const fuenteDefecto = defecto == null ? (typeof esDefecto === 'function' && esDefecto()) : !!defecto;
  const destinos = destinosVariante(variante);
  const out = [];
  for (let i = 0; i <= 10; i++){
    const s = m && m.slots ? m.slots[i] : null;
    const d = destinos[i];
    if (!s || !d) continue;
    const pos = d.pos || s.pos;
    let flechas, act;
    if (i === 0){
      flechas = Array.isArray(s.flechas) ? s.flechas.slice() : [];
      act = s.act;
    } else if (fuenteDefecto){
      act = num(s.act) == null ? 1 : s.act;
      flechas = Array.isArray(s.flechas) ? s.flechas.slice() : [];
    } else {
      flechas = [];
      act = num(reglaAct[pos]) == null ? 1 : num(reglaAct[pos]);
    }
    out[i] = { casilla: i, x: d.x, y: d.y, prof: d.prof, lat: d.lat, pos: pos, flechas: flechas, act: act };
  }
  return out;
}
/* FV27: solo los jugadores que se MUEVEN con la variante (los que ya están en
   su sitio no aparecen). Para la vista previa; no escribe nada. */
function movimientosVariante(m, variante){
  if (!m || !m.slots) return [];
  const destinos = destinosVariante(variante);
  const puntos = [];
  destinos.forEach(function(d, i){
    const s = m.slots[i];
    if (!s) return;
    const igual = Math.abs(Number(s.x) - d.x) < 0.5 && Math.abs(Number(s.y) - d.y) < 0.5;
    if (igual) return;
    const indice = m.orden && m.orden[i] != null ? m.orden[i] : null;
    puntos.push({ casilla: i, x: d.x, y: d.y, dorsal: dorsalTexto(jugadorDe(m, indice)) });
  });
  return puntos;
}
/* FV36: los 11 titulares para la vista previa, cada uno con su dorsal en el
   puesto que ocupa con la variante (los que no se mueven quedan en su sitio).
   No escribe nada. */
function fichasVariante(m, variante){
  if (!m || !m.slots) return [];
  const resultado = resultadoVariante(m, variante);
  const fichas = [];
  for (let i = 0; i <= 10; i++){
    const r = resultado[i];
    if (!r || !m.slots[i]) continue;
    const indice = m.orden && m.orden[i] != null ? m.orden[i] : null;
    fichas.push({
      casilla: i, x: r.x, y: r.y, dorsal: dorsalTexto(jugadorDe(m, indice)), pos: r.pos,
      flechas: Array.isArray(r.flechas) ? r.flechas.slice() : [],
      act: r.act,
      cond: indice != null && m.cond ? m.cond[indice] : null,
      sem: indice != null && m.sem ? m.sem[indice] : null,
    });
  }
  return fichas;
}
/* FV42: los 11 titulares en las casillas de la formación vigente (sin variante
   de por medio). Misma forma que fichasVariante para reutilizar la vista previa. */
function fichasFormacion(m){
  if (!m || !m.slots) return [];
  const fichas = [];
  for (let i = 0; i <= 10 && i < m.slots.length; i++){
    const s = m.slots[i];
    if (!s) continue;
    const indice = m.orden && m.orden[i] != null ? m.orden[i] : null;
    fichas.push({
      casilla: i, x: s.x, y: s.y, dorsal: dorsalTexto(jugadorDe(m, indice)),
      pos: s.pos, flechas: Array.isArray(s.flechas) ? s.flechas.slice() : [], act: s.act,
      cond: indice != null && m.cond ? m.cond[indice] : null,
      sem: indice != null && m.sem ? m.sem[indice] : null,
    });
  }
  return fichas;
}
/* FV42: vista previa de la formación vigente con fichas (la que se ve en
   Alineación cuando el cursor no está sobre una variante). */
function previewFormacionVigente(m){
  const modelo = m || D.mio;
  if (!modelo || !modelo.slots) return null;
  return { tipo: 'variante', puntos: fichasFormacion(modelo) };
}
function aplicarVariante(){
  const cur = varianteSel();
  const m = D.mio;
  const u = util();
  if (!cur || !m) return;
  const antes = instantaneaSlots(m);
  const antesBase = Object.assign({}, m.slots.bandasBase || {});
  const resultado = resultadoVariante(m, cur.variante);
  cur.variante.puestos.forEach(function(p, i){
    const s = m.slots[i];
    const r = resultado[i];
    if (!s || !r) return;
    s.prof = r.prof;
    s.lat = r.lat;
    s.pos = r.pos || s.pos;
    s.x = r.x;
    s.y = r.y;
    // i === 0: el arquero conserva flechas y actitud; el resto sigue la misma
    // regla que resultadoVariante (una sola fuente de verdad).
    if (i > 0){
      s.flechas = r.flechas.slice();
      s.act = r.act;
    }
  });
  // FV8: la variante es la que fija la familia de medio por banda de partida.
  if (u && u.fijarBandasBase) u.fijarBandasBase(m.slots);
  // FV34: se queda en Alineación, en el mismo esquema y con la variante elegida.
  D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
  // FV42: en Alineación las fichas siguen a la vista, ya en las casillas nuevas;
  // fuera de Alineación se limpia la vista previa como antes (FV27/FV34).
  D.prev = D.menu === 'alineacion' ? previewFormacionVigente(m) : null;
  // La variante reescribe posiciones, flechas y actitud de los 11: las líneas
  // individuales de esos datos ya no representan la alineación que se ve.
  D.order = D.order.filter(function(it){
    const clave = String(it.clave || '');
    if (esDefecto()) return !/^(mover:|preset-prof:)/.test(clave);
    return !/^(mover:|flechas:|ind:|rival:)/.test(clave);
  });
  pedir('Esquema: ' + cur.esquema.nombre + ' ' + cur.variante.nombre,
    function(){
      m.slots.forEach(function(s, i){ Object.assign(s, antes[i]); });
      m.slots.bandasBase = Object.assign({}, antesBase);
    },
    [{ op: 'variante', esquema: cur.esquema.nombre, variante: cur.variante.nombre }],
    'esquema', instantaneaSlots(m), antes);
}
function miniPitch(prev){
  const u = util();
  if (!u) return '';
  let puntos = '';
  if (prev && prev.puestos){
    puntos = '<div class="fv-prev" aria-hidden="true">' + prev.puestos.map(function(p, i){
      const prof = Math.max(2, Math.min(47, Math.round(num(p.prof) || 2)));
      const lat = num(p.lat);
      const y = (i === 0 || lat == null) ? 24 : filaLateral(lat);
      const x = u.pctX(prof, y, false), yy = u.pctY(prof, y, false);
      return '<span class="fv-prev-dot' + (i === 0 ? ' gk' : '') + '" style="left:' + x + '%;top:' + yy + '%">' + esc(p.sigla) + '</span>';
    }).join('') + '</div>';
  }
  return u.cancha({ vertical: false, pref: 'fvp', dots: '', capas: '', prev: puntos, clase: 'fv-mini', alto: 210 });
}
/* ---------- menús ---------- */
/* Los dos botones de cada ajuste. El handler es uno solo (fvCiclo) y el grupo
   y la clave viajan en data-*: así el marcado que arma este módulo es siempre
   una llamada literal (js/events.js y el auditor de cableado lo leen igual).
   R4: fila compacta del prototipo — etiqueta · guía punteada · [‹ valor ›]. */
function cicloHTML(etiqueta, valores, actual, grupo, clave){
  const k = clave == null ? '' : ' data-k="' + escA(clave) + '"';
  // FV28: sin vista previa en la actitud defensiva (dos flechas encima una de la
  // otra confundían). El marcaje sí conserva su vista previa.
  const previo = grupo === 'ind' && clave === 'mark'
    ? (actual + valores.length - 1) % valores.length : null;
  const siguiente = grupo === 'ind' && clave === 'mark'
    ? (actual + 1) % valores.length : null;
  const prevAttr = previo == null ? '' : ' data-fvprev="campo|' + clave + '|' + previo + '"';
  const nextAttr = siguiente == null ? '' : ' data-fvprev="campo|' + clave + '|' + siguiente + '"';
  return '<div class="fv-linea fv-fila-ajuste"><span class="fv-etq">' + esc(etiqueta) + '</span>'
    + '<span class="fv-leader" aria-hidden="true"></span>'
    + '<span class="fv-ciclo">'
    + '<button type="button" aria-label="Anterior" data-onclick="fvCiclo(this)" data-g="' + grupo + '"' + k + ' data-d="-1"' + prevAttr + '>' + ICONO.prev + '</button>'
    + '<output>' + esc(valores[actual] == null ? '—' : valores[actual]) + '</output>'
    + '<button type="button" aria-label="Siguiente" data-onclick="fvCiclo(this)" data-g="' + grupo + '"' + k + ' data-d="1"' + nextAttr + '>' + ICONO.next + '</button>'
    + '</span></div>';
}
function ajustesHTML(){
  const m = D.mio;
  if (!m) return '';
  const A = m.aj;
  let h = AJUSTES.map(function(a){
    return cicloHTML(a[2], a[3], A[a[0]] || 0, 'ajuste', a[0]);
  }).join('');
  if ((A.sistema || 0) === 1){
    const cts = m.slots.map(function(s, i){ return { s: s, i: i }; })
      .filter(function(o){ return o.i > 0 && (o.s.pos === 'CT' || o.s.pos === 'LIB'); });
    const pos = cts.findIndex(function(o){ return o.i === A.libero; });
    const actual = pos >= 0 ? pos : 0;
    const hay = cts.length > 0;
    const texto = hay ? nombreDe(m, m.orden[cts[actual].i]) : 'Sin CT titular';
    h += '<div class="fv-linea fv-fila-ajuste fv-fila-libero"><span class="fv-etq">Líbero</span>'
      + '<span class="fv-leader" aria-hidden="true"></span>'
      + '<span class="fv-ciclo">'
      + '<button type="button" aria-label="Líbero anterior" data-onclick="fvCiclo(this)" data-g="libero" data-d="-1"' + (hay ? '' : ' disabled') + '>' + ICONO.prev + '</button>'
      + '<output>' + esc(texto) + '</output>'
      + '<button type="button" aria-label="Líbero siguiente" data-onclick="fvCiclo(this)" data-g="libero" data-d="1"' + (hay ? '' : ' disabled') + '>' + ICONO.next + '</button>'
      + '</span></div><p class="fv-hint">Solo con sistema Líbero. Tiene que ser un CT titular.</p>';
  }
  return '<div class="fv-sub">' + h + '</div>';
}
function estrategiaHTML(){
  const m = D.mio;
  if (!m) return '';
  let h = '<div class="ep-form-grp">Estrategias automáticas</div>';
  h += BOTONES_AUTO.map(function(etiqueta, offset){
    const k = offset + 1;
    const codigo = (m.cab.botones || [0, 0, 0, 0])[k] || 0;
    // FV46B: los códigos 11 y 12 (bloques A/B del juego) no se ofrecen como
    // opción; si el juego ya los traía, quedan visibles como valor actual de
    // solo lectura. R4: las flechas ‹ › recorren solo los 11 códigos válidos.
    const fuera = codigo >= ESTRATEGIAS.length;
    const texto = fuera
      ? (PES5_PLANTILLA.NOMBRES_ESTRATEGIA[codigo] || ('Código ' + codigo))
      : ESTRATEGIAS[codigo];
    const kAttr = ' data-k="' + k + '"';
    return '<div class="fv-linea fv-fila-ajuste"><span class="fv-etq">' + esc(etiqueta) + '</span>'
      + '<span class="fv-leader" aria-hidden="true"></span>'
      + '<span class="fv-ciclo">'
      + '<button type="button" aria-label="Anterior" data-onclick="fvCiclo(this)" data-g="estrategia"' + kAttr + ' data-d="-1">' + ICONO.prev + '</button>'
      + '<output>' + esc(texto == null ? '—' : texto) + '</output>'
      + '<button type="button" aria-label="Siguiente" data-onclick="fvCiclo(this)" data-g="estrategia"' + kAttr + ' data-d="1">' + ICONO.next + '</button>'
      + '</span></div>';
  }).join('');
  return '<div class="fv-sub">' + h + '</div>';
}
function rivalTexto(rival, i){
  return nombreDe(rival, rival.orden[i]) + ' · ' + rival.slots[i].pos;
}
/* R6 · FV36 «Marca a» como lista propia, ahora siempre visible bajo MARCAJE:
   nombre del rival + sigla con color de línea y la elegida en dorado. Conserva
   la vista previa de cada rival (data-fvprev) y el clic que elige
   (fvRivalElegir). MARCAJE: sin «Ninguno»; al hombre siempre hay un rival. */
function rivalesHTML(s){
  const rival = D.rival;
  const rivalElegible = function(i){ return !!(rival && rival.slots[i] && rivalElegibleParaMarca(s, i, rival)); };
  const tiene = !!(rival && s && s.rival != null && rivalElegible(s.rival) && rival.orden[s.rival] != null);
  const items = [];
  if (rival) rival.orden.slice(0, 11).forEach(function(idx, i){
    if (!rivalElegible(i)) return;
    const pos = rival.slots[i] && rival.slots[i].pos ? rival.slots[i].pos : '';
    const linea = SIGLA_LINEA[pos] || 'mid';
    const on = tiene && s.rival === i;
    items.push('<li><button type="button" class="fv-marca-row' + (on ? ' on' : '') + '" role="option" aria-selected="' + on + '"'
      + ' data-fvprev="rival|' + D.indSlot + '|' + i + '" data-onclick="fvRivalElegir(this)" data-v="' + i + '">'
      + '<span class="fv-marca-nombre">' + esc(nombreDe(rival, idx)) + '</span>'
      + '<span class="fv-sigla-linea ep-line-' + linea + '">' + esc(pos) + '</span></button></li>');
  });
  return '<div class="fv-marca-a" role="listbox" aria-label="Marca a"><ul class="fv-marca-lista">' + items.join('') + '</ul></div>';
}
function individualHTML(){
  const m = D.mio;
  if (!m) return '';
  let h = '';
  if (D.indSlot == null || !m.slots[D.indSlot]){
    h += '<p class="fv-hint">Elige un titular para ver su actitud atacante, su actitud defensiva y su marcaje.</p>';
  } else {
    const casilla = D.indSlot;
    const s = m.slots[casilla];
    const idx = m.orden[casilla];
    const jugador = jugadorDe(m, idx);
    const dorsal = dorsalTexto(jugador);
    const posVisible = (m.aj && Number(m.aj.sistema) === 1 && casilla > 0 && Number(m.aj.libero) === casilla) ? 'LIB' : s.pos;
    const lineaInd = SIGLA_LINEA[posVisible] || 'mid';
    const seccion = function(capa){ return D.capa === capa ? ' is-capa' : ''; };
    /* R6 · cabecera del prototipo: nombre, dorsal dorado y sigla con el color
       de su línea. */
    h += '<div class="fv-ind-cab">'
      + '<span class="fv-ind-nombre">' + esc(nombreDe(m, idx)) + '</span>'
      + '<span class="fv-ind-dorsal" aria-label="Dorsal ' + escA(dorsal || 'sin dato') + '">#' + esc(dorsal || '—') + '</span>'
      + '<span class="fv-sigla-linea ep-line-' + lineaInd + '">' + esc(posVisible) + '</span>'
      + '</div>';
    /* FV49: desde la Config. individual del titular se puede elegir un
       suplente/reserva y pasar a la comparación con Confirmar. */
    h += '<div class="fv-ind-acciones"><button type="button" class="ep-btn fv-ind-cambiar" data-onclick="fvCambiarPorSuplente()">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>'
      + 'Cambiar o intercambiar</button></div>';
    const flechasActuales = Array.isArray(s.flechas) ? s.flechas.slice(0, 2) : [];
    const marcada = (D.flechaMarca && D.flechaMarca.casilla === casilla) ? D.flechaMarca.dir : null;
    let compas = PES5_PLANTILLA.brujulaFlechasHTML(flechasActuales, '', 'fvFlecha', esVertical());
    /* R6 · el centro de la cruz no es un botón: es el punto del jugador, un
       círculo dorado con su dorsal, sin clic y fuera del árbol accesible. */
    compas = compas.replace(/<span class="fv-centro">[\s\S]*?<\/span>/,
      '<span class="fv-centro" aria-hidden="true">' + esc(dorsal || '—') + '</span>');
    // FV52: con dos activas, las otras seis quedan deshabilitadas mientras no
    // haya una marcada; la marcada parpadea en la cuadrícula.
    compas = compas.replace(/<button\b([^>]*)>/g, function(tag, attrs){
      const md = String(attrs).match(/data-dir="([^"]+)"/);
      if (!md) return tag;
      const dir = md[1];
      const on = flechasActuales.indexOf(dir) >= 0;
      const res = flechasTrasClic(flechasActuales, dir, marcada);
      const inerte = res.accion === 'inerte';
      const esMarcada = !!marcada && marcada === dir && on;
      const mc = String(attrs).match(/\bclass="([^"]*)"/);
      const clases = (mc ? mc[1] : '').split(/\s+/).filter(function(c){ return c && c !== 'fv-flecha-inerte' && c !== 'fv-flecha-marcada'; });
      if (inerte) clases.push('fv-flecha-inerte');
      if (esMarcada) clases.push('fv-flecha-marcada');
      let next = mc ? String(attrs).replace(mc[0], 'class="' + clases.join(' ') + '"') : ' class="' + clases.join(' ') + '"' + attrs;
      if (inerte) next += ' disabled aria-disabled="true"';
      else next += ' data-fvprev="flecha|' + casilla + '|' + dir + '"';
      return '<button' + next + '>';
    });
    h += '<section class="fv-seccion' + seccion('ataque') + '" data-fvcapa="ataque">'
      + '<span class="fv-rotulo">ACTITUD ATACANTE</span>' + compas + '</section>';
    h += '<section class="fv-seccion' + seccion('defensa') + '" data-fvcapa="defensa">'
      + cicloHTML('ACTITUD DEFENSIVA', ACTITUD, s.act || 0, 'ind', 'act') + '</section>';
    if (!esDefecto() && D.indSlot !== 0){
      h += '<section class="fv-seccion' + seccion('marcaje') + '" data-fvcapa="marcaje">'
        + cicloHTML('MARCAJE', MARCAJE, s.mark || 0, 'ind', 'mark');
      if (D.fuente === 'programado' && !D.rival){
        h += '<p class="fv-aviso-programado" role="status">' + esc((D.nombreRival || 'El rival') + ' no tiene plantilla publicada: no se puede programar marcaje') + '</p>';
      } else if ((s.mark || 0) >= 2){
        h += '<span class="fv-rotulo">MARCA A</span>';
        if (s.rival != null && !rivalElegibleParaMarca(s, s.rival, D.rival))
          h += '<p class="fv-hint fv-aviso-objetivo" role="status">El objetivo guardado era el arquero; elige otro</p>';
        h += rivalesHTML(s);
        h += '<p class="fv-hint">Se guarda por puesto del rival: si el rival cambia a ese jugador, marca al que entra en su lugar.</p>';
      }
      h += '</section>';
    }
    /* FV24B: la ficha del jugador (estadísticas, datos, posiciones y
       habilidades) vive dentro de su configuración, no en un popover. */
    const MC = window.MEJORAS_CAMBIO;
    if (MC && jugador && jugador.stats) h += '<div class="fv-ind-ficha">'
      + lesionFichaHTML(m, idx) + fatigaFichaHTML(m, idx)
      + MC.htmlFicha(jugador, { rol: 'sale' }) + '</div>';
  }
  return '<div class="fv-sub">' + h + '</div>';
}
function lanzadoresHTML(){
  const m = D.mio;
  if (!m) return '';
  const titulares = m.orden.slice(0, 11);
  const especificacion = {
    tlc: { campos:[['psf','Precisión falta'],['efe','Efecto'],['pot','Potencia']], titulo:'Tiro libre corto' },
    tll: { campos:[['psf','Precisión falta'],['pot','Potencia'],['efe','Efecto']], titulo:'Tiro libre largo' },
    ckl: { campos:[['ppl','Precisión pase largo'],['efe','Efecto'],['vpl','Velocidad pase largo y centros']], titulo:'Córner' },
    ckr: { campos:[['ppl','Precisión pase largo'],['efe','Efecto'],['vpl','Velocidad pase largo y centros']], titulo:'Córner' },
    pk: { campos:[['pkKick','Habilidad de penal'],['pre','Precisión de tiro'],['pot','Potencia']], titulo:'Penal' },
    cap: { campos:[], titulo:'Capitán' },
  };
  function statsValor(j, clave){
    if (!j) return null;
    if (clave === 'pkKick') return j.abilities && typeof j.abilities.pkKick === 'boolean' ? (j.abilities.pkKick ? 1 : 0) : null;
    const val = j.stats && j.stats[clave];
    return val == null || val === '' || !Number.isFinite(Number(val)) ? null : Number(val);
  }
  function valorVisible(j, clave){
    const n = statsValor(j, clave);
    return n == null ? '—' : (clave === 'pkKick' ? (n ? 'Sí' : 'No') : String(n));
  }
  function pieVisible(j){
    const pie = j && (j.foot || j.favfoot);
    if (pie === 'Izq.' || pie === 'I') return 'Izq.';
    if (pie === 'Der.' || pie === 'D') return 'Der.';
    return 'Pie —';
  }
  function candidatosRol(rol){
    const cfg = especificacion[rol];
    if (!cfg || !cfg.campos.length) return [];
    const rows = [];
    // FV51: el arquero (casilla 0) no se sugiere, pero sigue en el select para
    // elegirlo a mano. Un titular con datos incompletos solo se excluye a sí
    // mismo; con menos de 2 candidatos completos no se sugiere nada.
    titulares.forEach(function(idx, casilla){
      if (casilla === 0) return;
      const j = jugadorDe(m, idx);
      const vals = cfg.campos.map(function(c){ return statsValor(j, c[0]); });
      if (vals.some(function(v){ return v == null; })) return;
      rows.push({ idx:idx, j:j, vals:vals });
    });
    rows.sort(function(a,b){
      for (let i=0;i<a.vals.length;i++) if (a.vals[i] !== b.vals[i]) return b.vals[i]-a.vals[i];
      return 0;
    });
    return rows;
  }
  function ordenRol(rol){
    const rows = candidatosRol(rol);
    if (rows.length < 2 || rows[0].vals.every(function(v,i){ return v === rows[1].vals[i]; })) return null;
    return { fila: rows[0], filas: rows };
  }
  const filas = LANZADORES.map(function(c){
    const actual = m.cab.lanzadores ? m.cab.lanzadores[c[0]] : null;
    const enOnce = titulares.indexOf(actual) >= 0;
    const fuera = !enOnce && actual != null && actual !== ''
      ? '<option value="' + escA(actual) + '" selected disabled>' + esc(nombreDe(m, actual)) + '</option>'
      : '';
    const opciones = titulares.map(function(idx){
      return '<option value="' + idx + '"' + (actual === idx ? ' selected' : '') + '>' + esc(nombreDe(m, idx)) + '</option>';
    }).join('') + fuera;
    const cfg = especificacion[c[0]];
    const sugerencia = c[0] === 'cap' ? null : ordenRol(c[0]);
    const sugerido = sugerencia ? sugerencia.fila : null;
    let motivoSugerencia = '';
    if (sugerido && sugerido.idx !== actual){
      const comparados = sugerencia.filas;
      let decisivo = 0;
      while (decisivo < cfg.campos.length && comparados[0].vals[decisivo] === comparados[1].vals[decisivo]) decisivo++;
      if (decisivo < cfg.campos.length){
        const campo = cfg.campos[decisivo];
        const valor = statsValor(sugerido.j, campo[0]);
        if (campo[0] !== 'pkKick' || valor === 1)
          motivoSugerencia = 'Sugerencia: ' + esc(nombreDe(m, sugerido.idx)) + ' · Mejor ' + esc(campo[1].toLowerCase()) + ' · ' + esc(valorVisible(sugerido.j, campo[0])
            + (decisivo ? ' (desempata tras ' + cfg.campos.slice(0, decisivo).map(function(x){return x[1].toLowerCase();}).join(', ') + ')' : ''));
      }
    }
    const abierto = D.lanzadorDetalle && D.lanzadorDetalle.rol === c[0];
    const candidatoInicial = sugerido && sugerido.idx !== actual ? sugerido.idx : (titulares.find(function(idx){return idx !== actual;}) ?? actual);
    const candidato = abierto && D.lanzadorDetalle.candidato != null ? Number(D.lanzadorDetalle.candidato) : candidatoInicial;
    const actualJugador = jugadorDe(m, actual);
    const candidatoJugador = jugadorDe(m, candidato);
    const nombreActual = actual != null && actual !== '' ? nombreDe(m, actual) : '—';
    const nombreCandidato = candidato != null ? nombreDe(m, candidato) : '—';
    const comparar = abierto ? '<div class="fv-lanzador-comparacion">'
      + '<label>Comparar con <select data-onchange="fvLanzadorComparar(this)" data-k="' + escA(c[0]) + '" aria-label="Candidato para comparar">' + titulares.map(function(idx){ return '<option value="' + idx + '"' + (idx === candidato ? ' selected' : '') + '>' + esc(nombreDe(m, idx)) + '</option>'; }).join('') + '</select></label>'
      + '<div class="fv-lanzador-comp-head"><span></span><b>Actual · ' + esc(nombreActual) + '</b><b>Candidato · ' + esc(nombreCandidato) + '</b></div>'
      + '<div class="fv-lanzador-comp-row"><span>Pie hábil</span><span>' + esc(pieVisible(actualJugador)) + '</span><span>' + esc(pieVisible(candidatoJugador)) + '</span></div>'
      + cfg.campos.map(function(campo){ return '<div class="fv-lanzador-comp-row"><span>' + esc(campo[1]) + '</span><span>' + esc(valorVisible(actualJugador,campo[0])) + '</span><span>' + esc(valorVisible(candidatoJugador,campo[0])) + '</span></div>'; }).join('')
      + '</div>' : '';
    return '<div class="fv-lanzador-bloque' + (abierto ? ' is-open' : '') + '"><div class="fv-linea fv-fila-ajuste fv-fila-lanzador">'
      + '<span class="fv-marca" aria-hidden="true">' + esc(c[3]) + '</span>'
      + '<span class="fv-etq">' + esc(c[2]) + '</span>'
      + '<span class="fv-leader" aria-hidden="true"></span>'
      + '<span class="fv-lanzador-meta">Pie hábil: ' + esc(pieVisible(actualJugador)) + (cfg.campos.length ? ' · ' + cfg.campos.map(function(campo){return esc(campo[1]) + ' ' + esc(valorVisible(actualJugador,campo[0]));}).join(' · ') : ' · Elección manual') + (motivoSugerencia ? '<span class="fv-lanzador-sugerencia">' + motivoSugerencia + '</span>' : '') + '</span>'
      + '<button type="button" class="fv-lanzador-ver" data-onclick="fvLanzadorDetalle(this)" data-k="' + escA(c[0]) + '" aria-expanded="' + !!abierto + '">' + (abierto ? 'Cerrar' : 'Comparar') + '</button>'
      + '<select class="fv-sel fv-selector fv-lanzador-sel" data-onchange="fvLanzador(this)" data-k="' + escA(c[0]) + '" aria-label="' + escA(c[2]) + '">'
      + opciones + '</select></div>' + comparar + '</div>';
  }).join('');
  return '<div class="fv-sub">' + filas
    + '<p class="fv-hint">Solo titulares. Si sale por cambio, el juego le pasa el rol al que entra.</p></div>';
}
function fvLanzadorDetalle(el){
  if (!el || !el.dataset || !LANZADORES.some(function(x){ return x[0] === el.dataset.k; })) return;
  const rol = el.dataset.k;
  D.lanzadorDetalle = D.lanzadorDetalle && D.lanzadorDetalle.rol === rol ? null : { rol:rol, candidato:null };
  pintar();
}
function fvLanzadorComparar(el){
  if (!el || !el.dataset || !D.mio || !D.lanzadorDetalle || D.lanzadorDetalle.rol !== el.dataset.k) return;
  const candidato = Number(el.value);
  if (!Number.isInteger(candidato) || D.mio.orden.slice(0, 11).indexOf(candidato) < 0) return;
  D.lanzadorDetalle.candidato = candidato;
  pintar();
}
function presetTexto(p){
  const partes = [];
  // FV34: el nivel usa NIVEL (0 Manual, 1 Auto def., 2 Normal, 3 Auto atq.); antes
  // solo había 3 textos y el 3 salía «Nivel undefined». Las claves del plan
  // (offside, contra) y las de la regla (fueraDeJuego, contraataque) tienen nombre.
  const etiquetas = { nivel: NIVEL, linea: ABC, contra: ABC, presion: ABC, offside: ABC, fueraDeJuego: ABC, contraataque: ABC };
  const nombres = { nivel: 'Nivel', linea: 'Línea', contra: 'Contraataque', presion: 'Presión',
    offside: 'Fuera de juego', fueraDeJuego: 'Fuera de juego', contraataque: 'Contraataque' };
  Object.keys(p.ajustes).forEach(function(k){
    const valores = etiquetas[k];
    const valor = valores ? valores[p.ajustes[k]] : undefined;
    if (valor !== undefined && nombres[k]) partes.push(nombres[k] + ' ' + valor);
  });
  const cantidades = [Object.keys(p.profundidad || {}).length, Object.keys(p.flechas || {}).length, Object.keys(p.actitud || {}).length];
  const labels = ['profundidades', 'flechas', 'actitudes'];
  cantidades.forEach(function(n, i){ if (n) partes.push(n + ' ' + labels[i]); });
  return partes.join(' · ') || 'Sin cambios desde la base';
}
/* R5 · Config. rápida: rejilla de 2 columnas, activo en dorado y caja de
   resumen «<preset> CAMBIA» con los datos reales del plan (ni inventados). */
function rapidaResumenInterior(m, p){
  if (!m || !p || RAPIDA_ERROR || typeof presetParaFormacion !== 'function') return '';
  const plan = presetParaFormacion(m, p);
  if (!plan) return '';
  const lineas = [];
  const prof = Object.keys(plan.profundidad || {}).length;
  if (prof) lineas.push(prof + (prof === 1 ? ' jugador de posición' : ' jugadores de posición') + ' (fichas doradas)');
  const fl = Object.keys(plan.flechas || {}).length;
  if (fl) lineas.push(fl + (fl === 1 ? ' flecha de actitud atacante' : ' flechas de actitud atacante'));
  const act = Object.keys(plan.actitud || {}).length;
  if (act) lineas.push(act + (act === 1 ? ' actitud defensiva' : ' actitudes defensivas'));
  const etiquetas = {
    nivel: ['Nivel', NIVEL, 'nivel'], linea: ['Línea', ABC, 'linea'], presion: ['Presión', ABC, 'presion'],
    offside: ['Fuera de juego', ABC, 'offside'], contra: ['Contraataque', ABC, 'contra'],
    fueraDeJuego: ['Fuera de juego', ABC, 'offside'], contraataque: ['Contraataque', ABC, 'contra'],
  };
  Object.keys(plan.ajustes || {}).forEach(function(k){
    const def = etiquetas[k];
    if (!def) return;
    const despues = def[1][plan.ajustes[k]];
    if (despues == null) return;
    const antes = m.aj ? def[1][m.aj[def[2]]] : null;
    lineas.push(def[0] + (antes != null && antes !== despues ? ' ' + antes + ' → ' : ' ') + despues);
  });
  if (!lineas.length) return '';
  return lineas.map(function(l){ return '<span class="fv-rapida-linea">' + esc(l) + '</span>'; }).join('');
}
function rapidaPresetActivo(){
  if (D.prev && D.prev.tipo === 'rapida' && D.prev.plan && D.prev.plan.id) return D.prev.plan.id;
  for (let i = D.order.length - 1; i >= 0; i--){
    const it = D.order[i];
    if (it && it.clave === 'rapida' && it.valor) return it.valor;
  }
  return null;
}
function rapidaPresetDe(id, plan){
  if (!id) return null;
  const p = PRESETS.find(function(x){ return x.id === id; });
  if (p) return p;
  if (plan && plan.id === id) return { id: plan.id, nombre: plan.nombre || plan.id, ajustes: plan.ajustes || {} };
  return null;
}
function rapidaResumenDe(m, id, plan){
  const p = rapidaPresetDe(id, plan);
  return { p: p, interior: p ? rapidaResumenInterior(m, p) : '' };
}
function rapidaResumenBoxHTML(m, id, plan){
  const r = rapidaResumenDe(m, id, plan);
  if (!r.p || !r.interior) return '<section class="fv-rapida-resumen" aria-label="Resumen de Config. rápida" hidden></section>';
  return '<section class="fv-rapida-resumen" aria-label="Resumen de Config. rápida">'
    + '<span class="fv-rotulo">' + esc(String(r.p.nombre).toUpperCase()) + ' CAMBIA</span>'
    + '<div class="fv-rapida-resumen-lineas">' + r.interior + '</div></section>';
}
function actualizarRapidaDOM(){
  if (typeof D === 'undefined' || D.menu !== 'rapida' || !D.host || !D.host.querySelector) return;
  const plan = D.prev && D.prev.tipo === 'rapida' ? D.prev.plan : null;
  const id = rapidaPresetActivo();
  const r = rapidaResumenDe(D.mio, id, plan);
  const box = D.host.querySelector('.fv-rapida-resumen');
  if (box){
    box.hidden = !(r.p && r.interior);
    box.innerHTML = r.p && r.interior
      ? '<span class="fv-rotulo">' + esc(String(r.p.nombre).toUpperCase()) + ' CAMBIA</span>'
        + '<div class="fv-rapida-resumen-lineas">' + r.interior + '</div>'
      : '';
  }
  const botones = D.host.querySelectorAll ? D.host.querySelectorAll('.fv-rapida-btn') : [];
  Array.prototype.forEach.call(botones || [], function(b){
    const activo = !!(id && b && b.dataset && b.dataset.p === id);
    if (b.classList) b.classList.toggle('on', activo);
    if (b.setAttribute) b.setAttribute('aria-pressed', String(activo));
  });
}
function rapidaHTML(){
  const m = D.mio;
  const exacta = varianteRapida(m);
  const variante = reglaRapidaDe(m);
  let texto;
  if (RAPIDA_ERROR) texto = 'No se pudo cargar la regla de Config. rápida.';
  else if (!variante) texto = 'Esta alineación no conserva la firma (códigos y laterales) de ninguna de las 100 variantes medidas ni de una del mismo esquema (misma cantidad por línea). Alinea los 11 o elige una variante.';
  else if (exacta) texto = 'Preajustes de PES5 medidos en las 100 variantes (8 esquemas). Se aplican a esta alineación por (esquema, sigla, lateral) y flechas por casilla.';
  else texto = 'La alineación se movió de su sitio exacto. Se aplica la variante más cercana del mismo esquema (misma cantidad por línea: ' + esc(variante) + ').';
  const aviso = D.msg ? '<p class="fv-msg' + (D.msg.w ? ' wait' : '') + ' fv-rapida-msg">' + esc(D.msg.t) + '</p>' : '';
  // FV22: si no hay regla, el aviso se ve junto al menú (no solo al final del
  // panel). Los botones quedan activos cuando hay variante cercana; el handler
  // vuelve a comprobar y muestra el mensaje ahí mismo.
  const sinRegla = !RAPIDA_ERROR && !variante
    ? '<p class="fv-aviso-rapida" role="status">' + ICONO.alerta + 'Config. rápida no tiene regla para esta alineación. Mueve a los jugadores a su sitio o elige una variante en Alineación.</p>'
    : '';
  const activoId = rapidaPresetActivo();
  const planPrev = D.prev && D.prev.tipo === 'rapida' ? D.prev.plan : null;
  const botones = PRESETS.map(function(p){
    const activo = activoId === p.id;
    return '<button type="button" class="fv-mi fv-rapida-btn' + (activo ? ' on' : '') + '" data-onclick="fvPreset(this)" data-p="' + escA(p.id) + '" data-fvprev="rapida|' + escA(p.id) + '" aria-pressed="' + activo + '"' + (RAPIDA_ERROR || !variante ? ' disabled' : '') + '>'
      + esc(p.nombre) + '</button>';
  }).join('');
  return '<div class="fv-sub"><p class="fv-hint">' + esc(texto) + '</p>' + sinRegla + aviso
    + '<div class="fv-rapida-grid" role="group" aria-label="Config. rápida">' + botones + '</div>'
    + rapidaResumenBoxHTML(m, activoId, planPrev)
    + '<p class="fv-hint">Solo se escriben los campos observados que expone el puente.</p></div>';
}
function nombreConDorsal(m, indice){
  const jug = jugadorDe(m, indice);
  const dorsal = dorsalTexto(jug);
  return (dorsal ? '#' + dorsal + ' ' : '') + nombreDe(m, indice);
}
/* FV24E: el rival ya no es una tarjeta suelta de la columna. En vivo se suma
   como un sexto acceso al menú (R4: rejilla 3×2) y su cancha y lista se abren
   en el mismo panel, con la miga «‹ Menú / Rival» como cualquier otro menú. */
function menusDe(){
  const lista = MENUS.slice();
  // R4: en vivo el menú tiene siempre seis accesos; en la formación por
  // defecto no se ofrece Rival. Si el puente todavía no devolvió el rival, el
  // menú muestra el aviso de su tarjeta en vez de desaparecer.
  if (!esDefecto()) lista.push(['rival', 'Rival']);
  return lista;
}
function rutaHTML(){
  if (!D.menu) return '';
  const titulos = { lanzador: 'Lanzador / Capitán' };
  const partes = [];
  if (D.menu === 'individual' && D.indSlot != null && D.mio && D.mio.slots[D.indSlot]){
    // FV24B: la ruta arranca por el jugador; «Config. individual» ya no es un
    // menú de la fila. Los submenús (Flechas, Actitud… ) se agregan detrás.
    partes.push(nombreConDorsal(D.mio, D.mio.orden[D.indSlot]));
    if (D.menuNivel) partes.push(D.menuNivel);
  } else {
    const menu = menusDe().find(function(x){ return x[0] === D.menu; }) || [null, 'Config. individual'];
    partes.push(titulos[menu[0]] || menu[1]);
    if (D.menuNivel) partes.push(D.menuNivel);
  }
  // R4: miga del prototipo en vez de «Volver»: «‹ Menú / Alineación». El botón
  // conserva el mismo handler de siempre (fvVolver).
  return '<nav class="fv-ruta" aria-label="Ruta del menú">'
    + '<button type="button" class="fv-miga-btn" data-onclick="fvVolver()" aria-label="Volver al menú">' + ICONO.prev + 'Menú</button>'
    + '<span class="fv-ruta-sep" aria-hidden="true">/</span>'
    + '<span class="fv-ruta-txt">' + partes.map(esc).join(' <i aria-hidden="true">/</i> ') + '</span>'
    + '</nav>';
}
function menuHTML(soloRival){
  const menu = soloRival ? (D.menu === 'rival' ? 'rival' : null) : D.menu;
  // R4: iconos Lucide del prototipo (trazo, no relleno). Van acá dentro para que
  // menuHTML se pueda renderizar aislado en los tests con un contexto mínimo.
  const iconos = {
    alineacion: 'M3 3h18v18H3zM3 12h18M12 3v18',
    equipo: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
    estrategia: 'M4 19l5-5 4 4 7-9M14 9h6v6',
    lanzador: 'M12 2l3 6.5 7 .9-5 4.8 1.3 7L12 18l-6.3 3.2L7 14.2 2 9.4l7-.9z',
    rapida: 'M13 2 3 14h9l-1 8 10-12h-9z',
    rival: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  };
  const items = (soloRival ? menusDe().filter(function(m){ return m[0] === 'rival'; }) : menusDe()).map(function(m){
    const activo = menu === m[0];
    const icono = iconos[m[0]]
      ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + iconos[m[0]] + '"/></svg>'
      : '';
    return '<button type="button" class="fv-mi fv-mi-menu' + (activo ? ' on' : '') + '" data-onclick="fvMenu(this)" data-m="' + m[0] + '" aria-expanded="' + activo + '"'
      + (activo ? ' aria-current="true"' : '') + '>' + icono + '<span class="fv-mi-txt">' + esc(m[1]) + '</span></button>';
  }).join('');
  let sub = '';
  if (menu === 'alineacion') sub = esquemaSubHTML();
  else if (menu && D.mio){
    if (menu === 'equipo') sub = ajustesHTML();
    else if (menu === 'estrategia') sub = estrategiaHTML();
    else if (menu === 'individual') sub = individualHTML();
    else if (menu === 'lanzador') sub = lanzadoresHTML();
    else if (menu === 'rapida') sub = rapidaHTML();
    else if (menu === 'rival') sub = rivalCardHTML();
  }
  // FV24: el inicio del panel es el plantel (titulares a la izquierda,
  // suplentes a la derecha y reservas aparte); un menú reemplaza ese contenido
  // en el mismo espacio y la cancha no se mueve.
  const cuerpo = menu
    ? '<div class="fv-sub">' + sub + '</div>'
    : listaHTML(D.mio, !puedeEditar());
  // R4: el menú de 6 es el inicio; al entrar en un submenú queda solo la miga
  // (que arma rutaHTML) y su contenido, como el prototipo.
  const barra = menu ? '' : '<div class="fv-menu-bar" role="group" aria-label="Menú del juego">' + items + '</div>';
  return barra + '<div class="fv-panel-scroll">' + cuerpo + '</div>';
}

/* ---------- lista ---------- */
/* COMPATIBLES: al elegir a quién cambiar (barra «Cambiar a X») se marca a los
   demás jugadores que pueden jugar de la posición de la casilla elegida, como
   principal o secundaria. La posición es la de la casilla de la cancha (CCD,
   CC…), no la natural del jugador elegido. Solo marca: no reordena, no oculta
   y no bloquea. Sin datos de plantilla no hay marca. */
function posicionCompatibleCambio(m){
  if (!m || m !== D.mio || D.sel == null || D.banca != null || D.cmp || D.menu) return null;
  if (!(D.modoCambio && D.modoCambio.casilla != null && D.sel === D.modoCambio.casilla)) return null;
  const s = m.slots ? m.slots[D.sel] : null;
  const MC = window.MEJORAS_CAMBIO;
  if (!s || !MC || typeof MC.clavesDeCasilla !== 'function') return null;
  const sigla = String(s.pos || (typeof CODIGO_SIGLA !== 'undefined' && s.codigo != null ? CODIGO_SIGLA[s.codigo] : '') || '').toUpperCase();
  const claves = sigla ? MC.clavesDeCasilla(sigla) : [];
  if (!claves.length) return null;
  return { sigla: sigla, claves: claves, indice: m.orden[D.sel] };
}
function jugaCompatibleCambio(m, indice, comp){
  if (!comp || indice == null || indice === comp.indice) return false;
  const j = jugadorDe(m, indice);
  // jugadorDe arma un jugador de respaldo sin plantilla (sin stats ni posiciones).
  if (!j || (!j.stats && !(j.positions && Object.keys(j.positions).length))) return false;
  const MC = window.MEJORAS_CAMBIO;
  if (!MC || typeof MC.tienePosicion !== 'function') return false;
  return comp.claves.some(function(k){ return MC.tienePosicion(j, k); });
}
function filaHTML(m, casilla, indice, seccion, soloLectura){
  const nombre = nombreDe(m, indice);
  const enOnce = casilla <= 10;
  const jugador = jugadorDe(m, indice);
  const esLibero = enOnce && m.aj && Number(m.aj.sistema) === 1 && casilla > 0 && Number(m.aj.libero) === casilla;
  const slotOnce = enOnce ? m.slots[casilla] : null;
  const posOnce = slotOnce
    ? (esLibero ? 'LIB' : (slotOnce.pos || (typeof CODIGO_SIGLA !== 'undefined' && slotOnce.codigo != null ? CODIGO_SIGLA[slotOnce.codigo] : '') || ''))
    : '';
  const pos = enOnce ? posOnce : (PPRINCIPAL_SIGLA[jugador && jugador.primaryPos] || (jugador && jugador.primaryPos) || '—');
  const linea = enOnce ? (SIGLA_LINEA[pos] || 'mid') : (PPRINCIPAL_LINEA[jugador && jugador.primaryPos] || 'mid');
  const enCola = (m.cola || []).some(function(q){ return q.entra === indice || q.sale === indice; });
  const salio = D.salidos.indexOf(indice) >= 0;
  const bancaSel = !soloLectura && !enOnce && D.banca === indice;
  /* FV54B: los elegidos de intercambio, «Cambiar o intercambiar», banca o
     comparación se ven exactamente como una fila seleccionada normal (armado
     sel-vivo); los demás no llevan resalte de destino. En la comparación se
     marcan los dos elegidos. */
  const cmpInt = D.cmp && D.cmp.tipo === 'intercambio' ? D.cmp : null;
  const cmpCam = D.cmp && D.cmp.tipo === 'cambio' ? D.cmp : null;
  const swapSelTit = !soloLectura && enOnce && (
    (D.modoIntercambio && D.modoIntercambio.casilla === casilla)
    || (D.modoCambio && D.modoCambio.casilla != null && D.modoCambio.casilla === casilla)
    || (!!cmpInt && (casilla === cmpInt.a || casilla === cmpInt.b))
    || (!!cmpCam && casilla === cmpCam.casilla));
  const swapSelBanca = !soloLectura && !!cmpCam && cmpCam.entra === indice;
  const armado = !soloLectura && (
    (D.sel != null && enOnce && casilla === D.sel)
    || bancaSel || swapSelTit || swapSelBanca);
  const comp = !soloLectura && !armado && typeof posicionCompatibleCambio === 'function' ? posicionCompatibleCambio(m) : null;
  const compatible = !!comp && typeof jugaCompatibleCambio === 'function' && jugaCompatibleCambio(m, indice, comp);
  const clase = ['ep-form-subbtn', 'fv-fila', 'es-' + seccion, armado ? 'armado sel-vivo' : '',
    compatible ? 'compatible' : '',
    D.ver === indice ? 'ver' : '',
    enCola ? 'queued' : '', salio ? 'salio' : '', soloLectura ? 'ro' : ''].filter(Boolean).join(' ');
  const delta = (!soloLectura && D.sel != null && seccion !== 'titular' && !salio) ? deltaHTML(m, D.sel, indice) : '';
  const cond = m.cond ? m.cond[indice] : null;
  const semanas = m.sem ? m.sem[indice] : null;
  /* FV24B: sin sustituciones disponibles la banca queda deshabilitada con el
     motivo a la vista (la reserva también, si el partido empezó). */
  const sinCambios = enPartido() && seccion === 'suplente' && (function(){
    const c = cambiosDe(m); return !!(c && c.restantes <= 0);
  })();
  const deshabilitado = (soloLectura || salio || sinCambios) ? ' disabled' : '';
  const titulo = sinCambios ? ' title="Sin cambios disponibles"' : '';
  const accion = soloLectura ? '' : ' data-onclick="fvFila(this)" data-idx="' + indice + '"';
  /* R3: fila compacta del prototipo — número (gris, a la derecha) · cuadrado
     de condición · nombre · sigla con el color de su línea. La resistencia y
     la lesión siguen como antes (la lesión es la cruz del cuadrado de
     condición). */
  return '<button type="button" class="' + clase + '"' + accion + deshabilitado + titulo + ' aria-pressed="' + (!!armado) + '">'
    + dorsalHTML(jugador, m, indice)
    /* FV24D: si ningún jugador del plantel trae condición, la fila no reserva
       la celda de la flecha (sin hueco); si alguna trae, las demás mantienen el
       hueco para que los nombres sigan alineados. */
    + (esProgramado()
      ? '<span class="fv-condbox">' + condDesconocidaHTML('', null, false) + '</span>'
      : (cond != null ? '<span class="fv-condbox">' + condIcono(cond, semanas) + '</span>' : (tieneCondiciones(m) ? '<span class="fv-sincond" aria-hidden="true"></span>' : '')))
    + '<span class="fv-fila-txt"><span class="ep-form-subname">' + esc(nombre) + '</span></span>'
    + '<span class="ep-form-cod ep-line-' + linea + '">' + esc(pos) + '</span>'
    + delta
    + (compatible ? '<span class="fv-solo-sr">Puede jugar de ' + esc(comp.sigla) + '</span>' : '')
    + '</button>';
}
/* FV18: el dorsal va antes de la flecha de estado y del nombre; si el plantel no lo
   trae (o es «?»), se muestra un guion. FV22: dorsalTexto devuelve '' para los
   círculos de la cancha, que no dibujan nada cuando falta el dato. */
function dorsalTexto(jugador){
  const d = jugador && jugador.dorsal != null ? String(jugador.dorsal).trim() : '';
  return d && d !== '?' ? d : '';
}
/* ANILLOS (diseño B): dos anillos concéntricos alrededor del dorsal, en la
   ficha de la cancha y en la lista de titulares, suplentes y reservas.
   - Exterior: stamina (resistencia del partido). El arco visible mide
     `res[indice].actual` % y se vacía al bajar; verde >= 75, amarillo >= 50,
     rojo < 50. Sin dato (null o fuera de 0..100) queda solo la pista tenue del
     anillo, sin arco ni número inventado.
   - Interior marrón: fatiga oculta H (`fatOculta[indice]`, 0 = fresca,
     100 = agotada). Se llena con H / 100 (BARRA_FATIGA). Sin H, no se dibuja. */
/* FATIGA_WEB: fórmulas medidas en tareas/REPORTE_FATIGA_FIN.md (stamina).
   - g(a): Resistencia ajustada (attr327 en la tabla del partido; en la
     formación programada se usa stats.res de la plantilla como aproximación).
   - delta de flecha 0..4 = [+72000, +36000, 0, -36000, -72000].
   - stamina inicial relativa al mismo jugador fresco con flecha neutra:
     100 · (g(a) + delta) · F / 100 / g(a) = (g(a)+delta)·F/g(a).
   - S_end = 100 · act24 / ini24 (stamina al final del partido). */
const DELTA_CONDICION = [72000, 36000, 0, -36000, -72000];
function gResistencia(a){
  const n = Number(a);
  if (!Number.isFinite(n)) return 0;
  return n <= 70 ? 44000 * n + 270000 : 300 * n * n + 64000 * n - 2600000;
}
function staminaInicialRelativa(attr, code, fatiga){
  const a = num(attr), c = num(code), f = num(fatiga);
  if (a == null || c == null || f == null) return null;
  if (c < 0 || c > 4) return null;
  const g = gResistencia(a);
  if (!(g > 0)) return null;
  return (g + DELTA_CONDICION[Math.round(c)]) * f / g;
}
/* Factor de partido k = ini24 / ((g + delta)·F/100) calculado con los
   compañeros de flecha 0..4; sirve para derivar la stamina inicial guardada
   de los códigos 8/10/11 (que no tienen un delta único). */
function factorPartido(m){
  if (!m || !Array.isArray(m.res)) return null;
  let suma = 0, n = 0;
  for (let i = 0; i < m.res.length; i++){
    const c = num(m.cond ? m.cond[i] : null);
    if (c == null || c < 0 || c > 4) continue;
    const r = m.res[i];
    if (!r) continue;
    const ini = num(r.ini24), a = num(r.attr327), f = num(m.fat ? m.fat[i] : null);
    if (!(ini > 0) || a == null || f == null || !(f > 0)) continue;
    const g = gResistencia(a);
    if (!(g > 0)) continue;
    const den = (g + DELTA_CONDICION[Math.round(c)]) * f / 100;
    if (!(den > 0)) continue;
    suma += ini / den; n++;
  }
  return n ? suma / n : null;
}
/* BARRA_FATIGA: estimación de la fatiga del próximo partido. Coeficientes
   medidos por el coordinador (tareas/fatiga/fit_h.py, fit_fh.py, fit_send.py;
   leave-one-match-out). Un jugador que no jugó sigue la regla de descanso;
   uno que jugó (jugo + sEnd del pitido final) usa las dos fórmulas de abajo.
   Se marca como estimada: la lectura del juego, cuando existe, la reemplaza. */
const FATIGA_DESCANSO_H = 40;        // H0 <= 40 -> 0 (exacto, 31/31)
const FATIGA_DESCANSO_RESTA = 44;    // H0 > 40 -> H0 - 44 (error hasta ~5)
const FATIGA_DESCANSO_F_MIN = 72;    // F >= 72 -> 100 (exacto, 203/203)
const FATIGA_JUGO_H = [1.3838, -0.5007, 0.1407, -0.5672, -0.7812, 33.0187];
const FATIGA_JUGO_F = [-0.2324, -0.6292, 0.1399, 0.0826, -0.0985, 0.3464, 104.921];
const FATIGA_PORTERO_H = [1.22, 1.6];
const FATIGA_PORTERO_F = [99.055, -0.6559, 0.2786];
const FATIGA_H_MAX_JUGO = 94;
function estimarFatigaSiguiente(F0, H0, jugo, sEnd, portero){
  const F = num(F0), H0n = num(H0), se = num(sEnd);
  const acotar = function(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); };
  if (jugo){
    if (se == null || F == null || H0n == null) return { fatiga: null, fatigaOculta: null, estimada: true };
    const E = se * F / 100;
    let H1, F1;
    if (portero){
      const [ha, hb] = FATIGA_PORTERO_H;
      const [fa, fb, fc] = FATIGA_PORTERO_F;
      H1 = acotar(Math.round(ha * H0n + hb), 0, FATIGA_H_MAX_JUGO);
      F1 = acotar(Math.round(fa + fb * H1 + fc * H1 * H1 / 100), 60, 100);
    } else {
      const [a, b, c, d, e, f] = FATIGA_JUGO_H;
      H1 = acotar(Math.round(a * H0n + b * E + c * E * E / 100 + d * H0n * E / 100 + e * H0n * H0n / 100 + f), 0, FATIGA_H_MAX_JUGO);
      const [ga, gb, gc, gd, ge, gf, gg] = FATIGA_JUGO_F;
      F1 = acotar(Math.round(ga * F + gb * H0n + gc * E + gd * E * E / 100 + ge * H0n * E / 100 + gf * H0n * H0n / 100 + gg), 60, 100);
    }
    return { fatiga: F1, fatigaOculta: H1, estimada: true };
  }
  const H1 = H0n == null ? null : (H0n <= FATIGA_DESCANSO_H ? 0 : Math.max(0, H0n - FATIGA_DESCANSO_RESTA));
  let F1 = null;
  if (F != null){
    const f = acotar(F, 0, 100);
    if (f >= FATIGA_DESCANSO_F_MIN) F1 = 100;
    else if (H0n != null) F1 = Math.min(100, Math.round(123.59 - 0.532 * H0n));
    else F1 = Math.min(100, Math.round(f + 15));
  }
  return { fatiga: F1, fatigaOculta: H1, estimada: true };
}
/* Fase de la stamina en vivo: antes del saque la tabla está llena con
   act24 == ini24 y se muestra la stamina inicial relativa; en el partido y
   después (tabla congelada) se usa 100·act24/ini24. */
function esPreviaVivo(m){
  if (typeof esProgramado === 'function' && esProgramado()) return false;
  if (typeof esDefecto === 'function' && esDefecto()) return false;
  if (typeof enPartido === 'function' && enPartido()) return false;
  const st = (typeof D !== 'undefined' && D) ? D.st : null;
  if (!st) return false;
  if (st.partidoEmpezado) return false;
  // CAPTURA_FINAL: tras el pitido final la tabla ya no es la de la previa.
  if (m && tablaResistenciaPostPartido(m.res)) return false;
  return String(st.momento || '').toLowerCase() === 'previa' || !!st.alineacionAbierta;
}
function infoStamina(m, indice){
  const i = Number(indice);
  if (!m || !Number.isFinite(i) || i < 0) return { pct: null, real: null, tipo: null };
  if (typeof esProgramado === 'function' && esProgramado()){
    if (!m.condGuardada) return { pct: null, real: null, tipo: null };
    // FATIGA_COMP_B: con lesión o vuelta de lesión no se estima estamina
    // (el arco exterior queda solo con la pista) y el hover lo explica.
    const crudo = m.cond ? num(m.cond[i]) : null;
    if (crudo != null && (crudo === 8 || crudo === 5 || crudo === 6 || crudo === 7)){
      return { pct: null, real: null, tipo: 'sinDatoSaliendo' };
    }
    if (crudo != null && (crudo === 9 || crudo === 10 || crudo === 11 || crudo >= 12)){
      return { pct: null, real: null, tipo: 'sinDatoLesionado' };
    }
    const arr = Array.isArray(m.estInicial) ? m.estInicial : null;
    const raw = arr ? num(arr[i]) : null;
    if (raw == null) return { pct: null, real: null, tipo: 'inicialEstimada' };
    return { pct: Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10, real: raw, tipo: 'inicialEstimada' };
  }
  const previa = typeof esPreviaVivo === 'function' && esPreviaVivo(m);
  const r = (Array.isArray(m.res) ? m.res[i] : null);
  if (!r) return { pct: null, real: null, tipo: previa ? 'inicial' : null };
  const ini = num(r.ini24), act = num(r.act24), a = num(r.attr327);
  if (ini != null && ini > 0 && act != null){
    if (previa){
      const c = num(m.cond ? m.cond[i] : null);
      const f = num(m.fat ? m.fat[i] : null);
      let raw = null;
      if (c != null && c >= 0 && c <= 4){
        raw = staminaInicialRelativa(a, c, f);
      } else if (c === 8 || c === 10 || c === 11){
        const k = factorPartido(m);
        const g = a != null ? gResistencia(a) : 0;
        if (k != null && k > 0 && g > 0) raw = 100 * ini / (k * g);
      }
      if (raw == null) return { pct: null, real: null, tipo: 'inicial' };
      return { pct: Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10, real: raw, tipo: 'inicial' };
    }
    const raw = 100 * act / ini;
    return { pct: Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10, real: raw, tipo: 'actual' };
  }
  // Forma histórica del puente (sólo actual/max, sin u24).
  if (ini == null && act == null){
    const rv = num(r.actual);
    if (rv != null && rv >= 0 && rv <= 100) return { pct: rv, real: rv, tipo: 'actual' };
  }
  return { pct: null, real: null, tipo: previa ? 'inicial' : null };
}
function valorStamina(m, indice){
  return infoStamina(m, indice).pct;
}
function tituloAnillos(m, indice){
  const i = Number(indice);
  if (!m || !Number.isFinite(i) || i < 0) return '';
  const info = typeof infoStamina === 'function' ? infoStamina(m, i) : { pct: null, real: null, tipo: null };
  let stam = info.pct;
  if (typeof valorStamina === 'function' && info.tipo == null){
    const v = valorStamina(m, i);
    if (v != null) { stam = v; info.real = v; }
  }
  const hOc = typeof fatigaOcultaValor === 'function' ? fatigaOcultaValor(m, i) : null;
  const pctFat = hOc == null ? 0 : anchoFatiga(hOc);
  let estTxt;
  if (info.tipo === 'inicial'){
    estTxt = 'Estamina inicial ' + (info.real == null ? 'sin dato' : Math.round(info.real) + ' %');
  } else if (info.tipo === 'inicialEstimada'){
    estTxt = 'Estamina inicial estimada (sin flecha) ' + (info.real == null ? 'sin dato' : Math.round(info.real) + ' %');
  } else if (info.tipo === 'sinDatoSaliendo'){
    estTxt = 'Estamina sin dato (saliendo de lesión)';
  } else if (info.tipo === 'sinDatoLesionado'){
    estTxt = 'Estamina sin dato (lesionado)';
  } else {
    estTxt = 'Estamina ' + (stam == null ? 'sin dato' : Math.round(info.real != null ? info.real : stam) + ' %');
  }
  const programado = typeof esProgramado === 'function' && esProgramado();
  const conGuard = programado && !!m.condGuardada;
  let fatTxt;
  if (conGuard){
    const estimada = Array.isArray(m.fatEstimada) ? m.fatEstimada[i] !== false : true;
    if (estimada) fatTxt = hOc == null ? 'Fatiga estimada sin dato' : 'Fatiga estimada ' + Math.round(hOc) + ' %';
    else fatTxt = hOc == null ? 'Fatiga sin dato' : 'Fatiga ' + Math.round(hOc) + ' %';
  } else {
    fatTxt = hOc == null ? 'Fatiga sin dato' : 'Fatiga ' + Math.round(hOc) + ' %';
  }
  return estTxt + ' · ' + fatTxt;
}
function anillosDorsalHTML(m, indice, modo){
  const i = Number(indice);
  if (!m || !Number.isFinite(i) || i < 0) return '';
  const stam = valorStamina(m, i);
  const hOc = typeof fatigaOcultaValor === 'function' ? fatigaOcultaValor(m, i) : null;
  const pctFat = hOc == null ? 0 : anchoFatiga(hOc);
  const nivel = stam == null ? '' : (stam >= 75 ? 'hi' : (stam >= 50 ? 'md' : 'lo'));
  const clase = 'fv-anillos' + (modo === 'punto' ? ' fv-anillos-punto' : (modo === 'lista' ? ' fv-anillos-lista' : ''));
  let h = '<svg class="' + clase + '" viewBox="0 0 36 36" fill="none" aria-hidden="true" focusable="false">';
  h += '<circle class="fv-anillo-pista" cx="18" cy="18" r="16.2" stroke-width="2"></circle>';
  if (stam != null && stam > 0){
    h += '<circle class="fv-anillo-st ' + nivel + '" cx="18" cy="18" r="16.2" stroke-width="2.4" pathLength="100" stroke-dasharray="' + stam + ' 100" transform="rotate(-90 18 18)"></circle>';
  }
  h += '<circle class="fv-anillo-pista fv-anillo-fat-pista" cx="18" cy="18" r="11.6" stroke-width="2"></circle>';
  if (pctFat > 0){
    h += '<circle class="fv-anillo-fat" cx="18" cy="18" r="11.6" stroke-width="2.4" pathLength="100" stroke-dasharray="' + pctFat + ' 100" transform="rotate(-90 18 18)"></circle>';
  }
  h += '</svg>';
  return h;
}
function dorsalHTML(jugador, m, indice){
  const d = dorsalTexto(jugador);
  const texto = '<span class="fv-dorsal" aria-label="Dorsal ' + escA(d || 'sin dato') + '">' + esc(d || '—') + '</span>';
  const anillos = (m && indice != null && typeof anillosDorsalHTML === 'function')
    ? anillosDorsalHTML(m, indice, 'lista') : '';
  if (!anillos) return texto;
  let tip = '';
  if (typeof tituloAnillos === 'function'){
    tip = tituloAnillos(m, indice);
  } else {
    const k = Number(indice);
    const r = Array.isArray(m.res) ? m.res[k] : null;
    const rv = r ? r.actual : null;
    let st = null;
    if (rv !== '' && rv != null){
      const n = Number(rv);
      if (Number.isFinite(n) && n >= 0 && n <= 100) st = n;
    }
    const hv = typeof fatigaOcultaValor === 'function' ? fatigaOcultaValor(m, k) : null;
    const pct = hv == null ? null : Math.round(hv);
    tip = (st == null ? 'Estamina sin dato' : 'Estamina ' + st + ' %')
      + ' · ' + (pct == null ? 'Fatiga sin dato' : 'Fatiga ' + pct + ' %');
  }
  const attr = tip ? ' title="' + escA(tip) + '"' : '';
  return '<span class="fv-anillo-dorsal"' + attr + '>' + anillos + texto + '</span>';
}
function deltaHTML(m, casilla, indice){
  const MC = window.MEJORAS_CAMBIO;
  if (!MC || D.sel == null) return '';
  const sale = jugadorDe(m, m.orden[casilla]);
  const entra = jugadorDe(m, indice);
  if (!sale || !entra || !sale.stats || !entra.stats) return '';
  return '<span class="ep-form-cmpd">' + MC.htmlDelta(sale, entra) + '</span>';
}
function listaHTML(m, soloLectura){
  // FV22: como en PES, titulares en una columna a la izquierda (casillas 1..11)
  // y suplentes a la derecha (orden de banca). Las reservas van en un bloque
  // aparte debajo, con su propio fondo y borde. A 375 px las dos columnas
  // siguen lado a lado; solo se apilan en pantallas más angostas.
  const titulares = m.orden.slice(0, 11).map(function(idx, casilla){ return filaHTML(m, casilla, idx, 'titular', soloLectura); }).join('');
  const suplentes = m.orden.slice(11, 23).map(function(idx, k){ return filaHTML(m, 11 + k, idx, 'suplente', soloLectura); }).join('');
  const reservas = m.orden.slice(23).map(function(idx, k){ return filaHTML(m, 23 + k, idx, 'reserva', soloLectura); }).join('');
  const barra = '<div class="fv-plantel-barra">'
    + '<span class="fv-rotulo">PLANTEL</span>'
    + '</div>';
  let h = barra + '<div class="fv-plantel">'
    + '<div class="fv-plantel-col fv-plantel-tit"><div class="ep-form-grp">TITULARES</div>' + titulares + '</div>'
    + '<div class="fv-plantel-col fv-plantel-sup"><div class="ep-form-grp">SUPLENTES</div>' + suplentes + '</div>'
    + '</div>';
  h += '<div class="fv-bloque-reservas"><div class="ep-form-grp">RESERVAS</div>'
    + (enPartido()
      ? '<p class="fv-hint">Reservas ocultas durante el partido, como en el juego.</p>'
      : reservas || '<p class="fv-hint">El plantel no trae reservas.</p>')
    + '</div>';
  return '<div class="ep-form-bench fv-bench' + (tieneCondiciones(m) ? '' : ' fv-sin-estado') + '" role="group" aria-label="Titulares, suplentes y reservas">' + h + '</div>';
}
/* FV29/FV35D: en la ficha, un jugador lesionado (cruz amarilla o roja) muestra
   su flecha con «Lesionado · N semana(s)» / «Lesión larga · N semana(s)». Sin
   lesión no aporta nada. */
function lesionFichaHTML(m, indice){
  const crudo = m && m.cond ? m.cond[indice] : null;
  const i = condicionDe(crudo);
  if (!esLesion(i)) return '';
  const semanas = m.sem ? m.sem[indice] : null;
  const prog = typeof esProgramado === 'function' && esProgramado();
  let aviso = '';
  if (prog && esLesion(i)){
    aviso = '<p class="fv-lesion-nota">Si descansa este partido, vuelve recuperado</p>';
  }
  const icono = (prog && typeof condDesconocidaHTML === 'function')
    ? condDesconocidaHTML('', null, false)
    : condIcono(crudo, semanas);
  return '<p class="fv-lesion">' + icono + '<span>' + esc(textoCondicion(i, semanas)) + '</span></p>' + aviso;
}
/* BARRA_FATIGA: la barra y el anillo marrón miden la fatiga oculta H
   (0 = fresco, 100 = agotado): llenado = H / 100. El verde (F, energía
   visible, 100 = fresco) no cambia. Sin H (puente o publicación anterior) no
   se dibuja nada y el texto dice «Fatiga sin dato»; no se vuelve a la escala
   vieja de 40 puntos. */
function llenadoFatiga(h){
  const n = num(h);
  if (n == null) return 0;
  return Math.min(1, Math.max(0, n / 100));
}
/* Ancho del relleno en % con un decimal: 0 → 0 · 10 → 10 · 100 → 100. */
function anchoFatiga(h){
  return Math.round(llenadoFatiga(h) * 1000) / 10;
}
/* CAPTURA_FINAL: en vivo, tras el pitido final el juego sigue en «previa» con
   la tabla gastada. Ahí F y H son del partido que terminó, no de la previa:
   no se muestran como fatiga de la previa. */
function fatigaVivaTerminada(m){
  if (!m || !Array.isArray(m.res)) return false;
  if (typeof esProgramado === 'function' && esProgramado()) return false;
  if (typeof esDefecto === 'function' && esDefecto()) return false;
  const st = typeof D !== 'undefined' && D ? D.st : null;
  if (!st || st.partidoEmpezado) return false;
  if (String(st.momento || '').toLowerCase() !== 'previa') return false;
  return tablaResistenciaPostPartido(m.res);
}
function fatigaValor(m, indice){
  if (fatigaVivaTerminada(m)) return null;
  const n = num(m && m.fat ? m.fat[indice] : null);
  return n == null ? null : Math.max(0, Math.min(100, n));
}
function fatigaOcultaValor(m, indice){
  if (fatigaVivaTerminada(m)) return null;
  const n = num(m && m.fatOculta ? m.fatOculta[indice] : null);
  return n == null ? null : Math.max(0, Math.min(100, n));
}
function fatigaFichaHTML(m, indice){
  const f = fatigaValor(m, indice);
  const h = fatigaOcultaValor(m, indice);
  const muestra = (f != null && f < 100) || (h != null && h > 0);
  if (!muestra) return '';
  const titulo = h == null ? 'Fatiga sin dato' : 'Fatiga ' + Math.round(h) + ' %';
  const energia = f == null ? 'Energía sin dato' : 'Energía ' + f + ' %';
  return '<p class="fv-fat"><span>' + esc(energia) + '</span>'
    + '<span class="fv-fat-bar" role="img" aria-label="' + escA(titulo) + '" title="' + escA(titulo) + '"><i style="width:' + anchoFatiga(h) + '%"></i></span></p>';
}
function fichaJugadorHTML(m, indice, ayuda){
  const p = jugadorDe(m, indice);
  if (!p) return '';
  const c = casillaDe(m, indice);
  const rol = (c >= 0 && c <= 10) ? 'sale' : 'entra';
  const MC = window.MEJORAS_CAMBIO;
  if (MC && p.stats) return lesionFichaHTML(m, indice) + fatigaFichaHTML(m, indice) + MC.htmlFicha(p, { ayuda: ayuda || '', rol: rol });
  return lesionFichaHTML(m, indice) + fatigaFichaHTML(m, indice) + '<p class="fv-hint">' + esc(p.name) + '</p>';
}
/* FV49: panel derecho del modo Intercambiar: primero las estadísticas del
   jugador elegido; al tocar el segundo titular, la comparación en el mismo
   panel con Volver / Confirmar abajo. */
function intercambioPanelHTML(){
  const m = D.mio;
  const modo = D.modoIntercambio;
  if (!m || !modo) return '';
  const MC = window.MEJORAS_CAMBIO;
  const a = modo.casilla;
  if (D.cmp && D.cmp.tipo === 'intercambio'){
    const b = D.cmp.b;
    const sale = jugadorDe(m, m.orden[a]);
    const entra = jugadorDe(m, m.orden[b]);
    const casillas = { sale: m.slots[b].pos, entra: m.slots[a].pos };
    let contenido = '';
    if (MC && sale && entra && sale.stats && entra.stats){
      contenido = MC.htmlPanel(sale, entra, { bloqueado: false, casillas: casillas, modo: 'intercambio', pasaA: casillas });
    } else {
      contenido = '<p class="fv-hint">Intercambia <b>' + esc(sale ? sale.name : '—') + '</b> con <b>' + esc(entra ? entra.name : '—') + '</b>.</p>';
    }
    return '<div class="fv-intercambio-panel">' + contenido + '</div>';
  }
  const p = jugadorDe(m, m.orden[a]);
  if (MC && p && p.stats){
    return '<div class="fv-sub fv-intercambio-panel fv-intercambio-ficha">'
      + MC.htmlFicha(p, { rol: 'sale', ayuda: 'Elige en la cancha con quién intercambiar. Esc o «Cancelar» para salir sin cambios.' })
      + '</div>';
  }
  return '<div class="fv-sub fv-intercambio-panel"><p class="fv-hint">'
    + esc(p ? p.name : 'Elige en la cancha con quién intercambiar.') + '</p></div>';
}
/* FV49: pie fijo del panel en modo Intercambiar cuando hay comparación abierta. */
function intercambioAccionesHTML(){
  if (!(D.cmp && D.cmp.tipo === 'intercambio')) return '';
  return '<div class="fv-ficha-acciones fv-intercambio-acciones">'
    + '<button type="button" class="ep-btn" data-onclick="fvCmpVolver()">Volver</button>'
    + '<button type="button" class="ep-btn primary" data-onclick="fvCmpConfirmar()">Confirmar</button>'
    + '</div>';
}
function fichaHTML(){
  const m = D.mio;
  if (!m) return '';
  const MC = window.MEJORAS_CAMBIO;
  let contenido = '';
  let acciones = '';
  let esComparacion = false;
  let simple = false;
  const botonesCmp = '<button type="button" class="ep-btn" data-onclick="fvCmpVolver()">Volver</button>'
    + '<button type="button" class="ep-btn primary" data-onclick="fvCmpConfirmar()">Confirmar</button>';
  if (D.cmp && D.cmp.tipo === 'intercambio'){
    // FV49: en el modo Intercambiar la comparación vive en el panel derecho.
    if (typeof enModoIntercambio === 'function' && enModoIntercambio()) return '';
    esComparacion = true;
    const a = D.cmp.a, b = D.cmp.b;
    const sale = jugadorDe(m, m.orden[a]);
    const entra = jugadorDe(m, m.orden[b]);
    /* FV24B: los dos son titulares; cada uno ocupa la casilla del otro.
       R7: se conserva el modo neutro en dorado con «PASA A <sigla>». */
    const casillas = { sale: m.slots[b].pos, entra: m.slots[a].pos };
    if (MC && sale && entra && sale.stats && entra.stats){
      contenido = MC.htmlPanel(sale, entra, { onVolver: 'fvCmpVolver', onConfirmar: 'fvCmpConfirmar', bloqueado: false, casillas: casillas, modo: 'intercambio', pasaA: casillas });
      acciones = botonesCmp;
    } else {
      simple = true;
      contenido = '<p class="fv-hint">Intercambia <b>' + esc(sale ? sale.name : '—') + '</b> con <b>' + esc(entra ? entra.name : '—') + '</b>.</p>';
      acciones = botonesCmp;
    }
  } else if (D.cmp){
    esComparacion = true;
    const sale = jugadorDe(m, m.orden[D.cmp.casilla]);
    const entra = jugadorDe(m, D.cmp.entra);
    const casillas = { sale: 'Banca', entra: m.slots[D.cmp.casilla].pos };
    if (MC && sale && entra && sale.stats && entra.stats){
      contenido = MC.htmlPanel(sale, entra, { onVolver: 'fvCmpVolver', onConfirmar: 'fvCmpConfirmar', bloqueado: false, casillas: casillas });
      acciones = botonesCmp;
    } else {
      simple = true;
      contenido = '<p class="fv-hint">Entra <b>' + esc(entra ? entra.name : '—') + '</b> por <b>' + esc(sale ? sale.name : '—') + '</b>.</p>';
      acciones = botonesCmp;
    }
  }
  if (!contenido) return '';
  // FV22/R7: ventana centrada sobre toda la Formación con velo oscuro (en
  // celular, a pantalla completa). Cabecera y promedio fijos; solo la lista
  // central hace scroll; el pie Volver / Confirmar queda fijo abajo. Se cierra
  // con la X, con Escape o eligiendo otro jugador. (FV49: la ficha de un
  // suplente/reserva ya no es una ventana: se muestra en el panel derecho.)
  return '<div class="fv-ficha-velo" aria-hidden="true"></div>'
    + '<div class="fv-ficha-pop' + (esComparacion ? ' fv-ficha-cmp' : '') + '" role="dialog" aria-label="' + (esComparacion ? 'Comparar antes de cambiar' : 'Ficha del jugador') + '">'
    + '<button type="button" class="fv-ficha-cerrar" data-onclick="fvFichaCerrar()" aria-label="Cerrar ficha">' + ICONO.cerrar + '</button>'
    + '<div class="fv-ficha' + (simple ? ' fv-ficha-simple' : '') + '">' + contenido + '</div>'
    + (acciones ? '<div class="fv-ficha-acciones">' + acciones + '</div>' : '')
    + '</div>';
}
function swapbarHTML(){
  if (D.cmp || D.menu) return '';
  const m = D.mio;
  if (!m) return '';
  if (D.banca != null) return '<div class="fv-swapbar"><span>' + esc(nombreDe(m, D.banca)) + ': elige titular o compañero de banca</span><button type="button" class="ep-btn" data-onclick="fvCancelarSeleccion()">Cancelar</button></div>';
  // FV54: la barra de «Cambiar a …» pertenece solo al flujo de «Cambiar o
  // intercambiar» (D.modoCambio). Un jugador seleccionado normal (Config.
  // individual o recién soltado tras un arrastre) no es una espera de cambio.
  if (D.modoCambio && D.modoCambio.casilla != null && D.sel === D.modoCambio.casilla)
    return '<div class="fv-swapbar"><span>Cambiar a ' + esc(nombreDe(m, m.orden[D.sel])) + ': elige quién entra o un titular para intercambiar</span><button type="button" class="ep-btn" data-onclick="fvCancelarSeleccion()">Cancelar</button></div>';
  return '';
}

/* ---------- panel ---------- */
function estadoVacioDatos(){
  // FV25B: el presidente no ve nada del puente: los textos hablan de Luis y de
  // la publicación. Juego cerrado y sin partido son iguales para todos.
  if (usaLecturaPublicada() && !esDefecto()){
    if (D.conexion === 'sin-conexion'){
      return { tono: 'off', icono: 'sinConexion', gira: false,
        titulo: 'Sin alineación de Luis',
        txt: 'Luis todavía no publicó la alineación. Aparece en cuanto la publique.' };
    }
    if (D.conexion === 'iniciando'){
      return { tono: 'info', icono: 'cargando', gira: true,
        titulo: 'Conectando con Luis', txt: 'Leyendo la alineación publicada.' };
    }
    if (D.conexion !== 'juego-cerrado' && D.conexion !== 'sin-partido'){
      return { tono: 'warn', icono: 'alerta', gira: false,
        titulo: 'No hay alineación para mostrar',
        txt: 'Luis todavía no publicó la alineación de este partido.' };
    }
  }
  if (D.conexion === 'sin-conexion'){
    return { tono: 'off', icono: 'sinConexion', gira: false,
      titulo: 'No hay conexión con el juego',
      txt: 'En el PC del juego tiene que estar corriendo el puente.' };
  }
  if (D.conexion === 'juego-cerrado'){
    return { tono: 'warn', icono: 'cerrado', gira: false,
      titulo: 'PES5 está cerrado',
      txt: 'Abre PES5 y entra a la pantalla de alineación para ver la alineación del juego.' };
  }
  if (D.conexion === 'sin-partido'){
    return { tono: 'warn', icono: 'sinPartido', gira: false,
      titulo: 'PES5 está abierto, pero no hay un partido cargado',
      txt: 'Elige los equipos y entra a la pantalla de alineación.' };
  }
  if (D.conexion === 'iniciando'){
    return { tono: 'info', icono: 'cargando', gira: true,
      titulo: 'Conectando con el juego',
      txt: 'Buscando el puente local en este PC.' };
  }
  return { tono: 'warn', icono: 'alerta', gira: false,
    titulo: 'No se pudo leer la alineación',
    txt: 'El puente respondió, pero no devolvió la alineación del juego.' };
}
function estadoVacioHTML(){
  const d = estadoVacioDatos();
  const admin = puedeConfigurarConexion();
  let h = '<section class="fv-card fv-vacio-estado fv-tono-' + d.tono + '">'
    + '<div class="fv-vacio-ic' + (d.gira ? ' gira' : '') + '">' + ICONO[d.icono] + '</div>'
    + '<h3>' + esc(d.titulo) + '</h3>'
    + '<p class="fv-txt">' + esc(d.txt) + '</p>';
  if (D.conexion === 'sin-conexion'){
    h += '<div class="fv-vacio-pie"><span class="fv-reconectando">' + ICONO.cargando + 'Reconectando…</span>'
      + (admin && D.fallos >= FALLOS_PARA_REINTENTAR
        ? '<button type="button" class="ep-btn fv-btn-mini" data-onclick="fvReintentar()">Reintentar ahora</button>'
        : '')
      + '</div>';
  }
  if (D.conexion === 'juego-cerrado' || D.conexion === 'sin-partido'){
    h += '<span class="fv-vacio-nota">Se conecta solo en cuanto el juego lo permita.</span>';
  }
  if (admin){
    if (D.error) h += '<span class="fv-error">' + esc(D.error) + '</span>';
    h += '<p class="fv-hint">La dirección del puente está en «Conexión» (el engranaje).</p>';
  }
  h += '<p class="fv-nota">Solo lee y escribe la alineación del juego: nunca el save.</p>'
    + '</section>';
  return h;
}
function resultadoPruebaHTML(){
  if (D.conexion === 'ok') return '<span class="fv-msg">Responde: hay un partido cargado.</span>';
  if (D.conexion === 'sin-partido') return '<span class="fv-msg wait">Responde: PES5 está abierto, pero no hay un partido cargado.</span>';
  if (D.conexion === 'juego-cerrado') return '<span class="fv-msg wait">Responde: PES5 está cerrado.</span>';
  if (D.conexion === 'sin-conexion'){
    return '<span class="fv-error">No responde' + (D.error ? ': ' + esc(D.error) : '.') + '</span>';
  }
  return '<span class="fv-msg wait">Conectando…</span>';
}
function conexionPanelHTML(){
  return '<section class="fv-card fv-panel-conexion" aria-label="Conexión con el juego">'
    + '<h3><span class="fv-h3-t">' + ICONO.engranaje + 'Conexión</span><span class="fv-sum">Admin</span></h3>'
    + '<label class="fv-url-lbl">URL del puente <input class="fv-url" type="url" value="' + escA(D.url) + '" data-onchange="fvUrl(this.value)" aria-label="URL del puente local" spellcheck="false" autocomplete="off"></label>'
    + '<p class="fv-hint">El puente corre en el PC del juego (<code>python tools/pes5/live-bridge.py</code>) y solo escucha en 127.0.0.1.</p>'
    + (D.probado ? resultadoPruebaHTML() : '')
    + '<div class="fv-acts">'
    + '<button type="button" class="ep-btn" data-onclick="fvProbar()">Probar</button>'
    + '<button type="button" class="fv-x" data-onclick="fvCerrarConexion()">Cerrar</button>'
    + '</div></section>';
}
function detalleEstado(){
  if (!D.st) return 'sin datos del juego';
  const partes = [];
  if (D.st.alineacionAbierta) partes.push('alineación abierta');
  if (D.st.partidoEmpezado) partes.push('partido empezado');
  if (D.st.pausa) partes.push('pausa');
  if (D.st.balonEnJuego) partes.push('balón en juego');
  return partes.length ? partes.join(' · ') : 'sin indicadores activos';
}
/* FV24E/R1: una sola línea de estado bajo el título de la cabecera:
   punto de conexión + momento + indicadores + frescura. El chip de estado
   (SE APLICA YA, En espera, Solo lectura…) vive aparte a la derecha de la
   cabecera (estadoChipHTML). El texto largo (qué significa el momento) queda
   en el `title`. */
function estadoLineaHTML(){
  const mom = momentoActual();
  const t = TEXTO_MOMENTO[mom] || null;
  const clase = vivoDesactualizada() ? 'warn' : (D.conexion === 'ok' ? 'ok' : (D.conexion === 'sin-conexion' ? 'off' : 'warn'));
  const conTxt = D.conexion === 'ok' ? 'Conectado al juego'
    : D.conexion === 'sin-conexion' ? 'Sin conexión con el juego' : 'Conectando con el juego';
  const detalle = detalleEstado();
  const largo = conTxt + '. ' + (t ? t.txt : 'Conéctate al puente para ver el estado.')
    + (detalle ? ' ' + detalle + '.' : '');
  let lectura = '';
  if (usaLecturaPublicada() && !esDefecto()){
    lectura = lecturaPublicadaHTML();
  } else if (!esDefecto() && D.conexion === 'ok'){
    const base = Number(D.ultimaConsultaEn || 0);
    if (base > 0){
      const s = Math.max(0, Math.floor((Date.now() - base) / 1000));
      lectura = '<span class="fv-estado-edad">Actualizado hace ' + s + ' s</span>';
    }
  }
  return '<div class="fv-estado-linea" title="' + escA(largo) + '">'
    + '<span class="fv-dot ' + clase + '" aria-hidden="true"></span>'
    + '<b class="fv-estado-mom">' + esc(t ? t.reloj : '—') + '</b>'
    + (detalle ? '<span class="fv-estado-sep" aria-hidden="true">·</span><span class="fv-estado-det">' + esc(detalle) + '</span>' : '')
    + (lectura ? '<span class="fv-estado-sep" aria-hidden="true">·</span>' + lectura : '')
    + (D.conexion === 'sin-conexion' && D.error ? '<span class="fv-error">' + esc(D.error) + '</span>' : '')
    + '</div>';
}
/* R1: chip único de estado a la derecha de la cabecera. Mismo estilo de chip
   para todos los estados; el texto se conserva del diseño anterior. */
function estadoChipHTML(){
  const conPartido = hayPartido();
  if (D.fuente === 'programado' && conPartido) return '<span class="fv-chip fv-chip-estado fv-chip-programado">PROGRAMADO</span>';
  if (esDefecto()){
    if (!conPartido) return '';
    // R9: la formación por defecto no se aplica al partido: su chip dice qué es.
    return '<span class="fv-chip fv-chip-estado wait">Por defecto</span>';
  }
  if (!conPartido) return '';
  const editable = puedeEditar();
  const bloqueado = bloqueadoPorPedido();
  if (editable){
    const chip = puedeEscribir() ? 'ok' : 'wait';
    return '<span class="fv-chip fv-chip-estado ' + chip + '">' + (puedeEscribir() ? 'Se aplica ya' : 'En espera') + '</span>';
  }
  if (bloqueado) return '<span class="fv-chip fv-chip-estado wait">Esperando a Luis</span>';
  return '<span class="fv-chip fv-chip-estado ro">Solo lectura</span>';
}
/* FV5: aviso de solo lectura cuando el partido no es del equipo del
   presidente (o no hay sesión). No se dibuja el pedido ni los botones de
   edición, y la cancha y la lista quedan de lectura. */
function avisoEquipoHTML(){
  if (D.defectoExterno && esAdmin()){
    return '<section class="fv-card fv-vacio-estado fv-aviso-equipo fv-tono-info">'
      + '<div class="fv-vacio-ic fv-aviso-ic" aria-hidden="true">' + ICONO.shield + '</div>'
      + '<div class="fv-aviso-t"><h3>Formación publicada</h3><p class="fv-txt">Vista de solo lectura. Para editar el juego, abre En vivo.</p></div>'
      + '</section>';
  }
  const presidente = esPresidente();
  const titulo = presidente ? 'Este partido no es de tu equipo' : 'Solo lectura';
  const txt = presidente
    ? 'Puedes mirar la alineación que está cargada en el juego, pero no editarla: los cambios los hace el equipo dueño de este lado o el admin.'
    : (esLogueado()
      ? 'Esta cuenta no edita la alineación en vivo: solo la ven los presidentes en el partido de su equipo y el admin.'
      : 'Inicia sesión con una cuenta de presidente para editar la alineación de tu equipo.');
  return '<section class="fv-card fv-vacio-estado fv-aviso-equipo fv-tono-info">'
    + '<div class="fv-vacio-ic fv-aviso-ic" aria-hidden="true">' + ICONO.shield + '</div>'
    + '<div class="fv-aviso-t"><h3>' + esc(titulo) + '</h3><p class="fv-txt">' + esc(txt) + '</p></div>'
    + '</section>';
}
/* FV39: sin tarjeta de aviso: el chip «Intercambiar» (con su X) es el estado. */
/* FV24B: cambios de banca restantes, siempre a la vista junto a la cancha.
   Solo en vivo: la formación por defecto no juega un partido. */
function totalCambiosDe(m){
  return m && m.maxCambios != null && m.maxCambios > 0 ? m.maxCambios : MAX_CAMBIOS;
}
function cambiosDe(m){
  if ((esDefecto() || D.fuente === 'programado') || !m) return null;
  const total = totalCambiosDe(m);
  const restantes = m.cambiosRestantes == null ? total : Math.max(0, m.cambiosRestantes);
  return { total: total, restantes: restantes };
}
function cambiosPitchHTML(){
  const m = D.mio;
  if ((esDefecto() || D.fuente === 'programado') || !m) return '';
  if (!enPartido()) return '<span class="fv-cambios libre">Cambios libres antes del partido</span>';
  const c = cambiosDe(m);
  if (!c) return '';
  if (c.restantes <= 0) return '<span class="fv-cambios sin" role="status">Sin cambios disponibles</span>';
  return '<span class="fv-cambios" role="status">Cambios: ' + c.restantes + ' de ' + c.total + '</span>';
}
/* CANCHAMOVIL: tamaño de chip proporcional al ancho de la cancha en el
   teléfono (12,8 % = ~36 px en 288 px y tope 40 px en CSS). Si una línea muy
   junta quedaría solapada, se achica sólo en esa formación dejando 0,6 % de
   ancho de cancha libre entre bordes. Se devuelven porcentajes para las dos
   variables CSS del chip y del chip de condición. */
function medidasChipCancha(m, vertical){
  const tope = 12.8;
  const u = util();
  let min = Infinity;
  if (u && m && Array.isArray(m.slots) && m.slots.length > 1
      && typeof u.pctX === 'function' && typeof u.pctY === 'function'){
    const pts = m.slots.map(function(s){
      return { x: u.pctX(s.x, s.y, vertical), y: u.pctY(s.x, s.y, vertical) };
    });
    const aspecto = vertical ? 560 / 361 : 361 / 560;
    for (let i = 0; i < pts.length; i++){
      for (let j = i + 1; j < pts.length; j++){
        const dx = pts[i].x - pts[j].x;
        const dy = (pts[i].y - pts[j].y) * aspecto;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < min) min = d;
      }
    }
  }
  const chip = Number.isFinite(min) ? Math.min(tope, Math.max(9, min - 0.6)) : tope;
  const red = function(v){ return Math.round(v * 100) / 100; };
  return { chip: red(chip), cond: red(chip * 0.58) };
}
function canchaCardHTML(editable){
  const m = D.mio;
  if (!m) return '<section class="fv-card"><p class="fv-hint">Todavía no hay una alineación.</p></section>';
  const vertical = esVertical();
  const ed = editable !== false;
  const grande = !!D.canchaGrande;
  const chip = medidasChipCancha(m, vertical);
  const etiquetaCancha = grande ? 'Achicar cancha' : 'Agrandar cancha';
  return '<section class="fv-card fv-card-cancha' + (grande ? ' fv-cancha-grande' : '') + '">'
    + '<div class="fv-crest"><span>' + esc(nombreDeEquipo(m)) + ' · ALINEACIÓN</span>'
    + '<span class="fv-lineup">' + esc(esquemaTexto(m)) + '</span>'
    + '<button type="button" class="fv-cancha-toggle" data-onclick="fvCanchaToggle()" aria-label="' + etiquetaCancha + '" title="' + etiquetaCancha + '" aria-pressed="' + grande + '">'
    + (grande ? ICONO.achicar : ICONO.agrandar) + '</button>'
    + '</div>'
    + capasHTML()
    + '<div class="fv-cancha' + (vertical ? ' vert' : '') + '" style="--fv-chip-w:' + chip.chip + '%;--fv-cond-w:' + chip.cond + '%">'
    // FV24C: en el teléfono la cancha vertical ocupa el ancho de la columna y
    // un 45 % del alto visible (el CSS lo ajusta con `--campo-h`).
    + canchaHTML(m, { vertical: vertical, soloLectura: !ed, alto: vertical ? Math.max(240, Math.min(440, Math.round((window.innerHeight || 640) * 0.45))) : null })
    + '</div>'
    + (ed && !enModoIntercambio() ? posInfoHTML() : '')
    + '</section>';
}
function pedidoHTML(){
  const total = D.order.length + D.sent.length;
  const bloq = bloqueadoPorPedido();
  // FV23B/R1: mismo texto de envío para admin y presidente. El admin manda
  // directo al juego y el presidente manda el pedido a Luis; la diferencia
  // de permisos está en lo que pasa al enviar, no en la etiqueta del botón.
  const accion = D.fuente === 'programado' ? 'Programar' : (esDefecto() ? 'Confirmar' : 'Enviar');
  const estadoLinea = (esDefecto() || D.fuente === 'programado') ? '' : pedidoEstadoHTML();
  const pendientes = D.order.length
    ? '<ol class="fv-ol fv-pedido-lista">' + D.order.map(function(it, k){
      return '<li class="fv-pedido-item"><span class="fv-pedido-item-txt">' + esc(it.txt) + '</span><button type="button" class="fv-pedido-undo" data-onclick="fvDeshacer(this)" data-k="' + k + '"' + (bloq ? ' disabled' : '') + '>Deshacer</button></li>';
    }).join('') + '</ol>'
    : '';
  const enviados = D.sent.length
    ? '<div class="fv-pedido-bloque"><div class="fv-pedido-sub">En espera de que se abra la alineación</div><ol class="fv-ol fv-pedido-lista">' + D.sent.map(function(it, k){
      return '<li class="fv-pedido-item wait"><span class="fv-pedido-item-txt">' + esc(it.txt) + '</span><button type="button" class="fv-pedido-undo" data-onclick="fvCancelarEnviado(this)" data-k="' + k + '"' + (bloq ? ' disabled' : '') + '>Deshacer</button></li>';
    }).join('') + '</ol></div>'
    : '';
  const aviso = D.msg ? '<span class="fv-msg' + (D.msg.w ? ' wait' : '') + '">' + esc(D.msg.t) + '</span>' : '';
  const ultimo = D.order.length ? String(D.order[D.order.length - 1].txt || '')
    : (D.sent.length ? String(D.sent[D.sent.length - 1].txt || '') : '');
  const cuenta = total + ' ' + (total === 1 ? 'cambio pendiente' : 'cambios pendientes');
  const contador = '<button type="button" class="fv-pedido-contador" id="fv-pedido-contador" data-onclick="fvPedidoAbrir(this)"'
    + ' aria-haspopup="dialog" aria-controls="fv-pedido-pop" aria-expanded="' + D.pedidoAbierto + '"'
    + ' aria-label="Ver cambios pendientes: ' + escA(cuenta) + '"' + (total ? '' : ' disabled') + '>'
    + '<span class="fv-pedido-contador-ico" aria-hidden="true">' + ICONO.lista + '</span>'
    + '<span class="fv-pedido-contador-txt"><b class="fv-pedido-n">' + total + '</b> ' + (total === 1 ? 'cambio pendiente' : 'cambios pendientes') + '</span>'
    + (ultimo ? '<span class="fv-pedido-ultimo" title="Último: ' + escA(ultimo) + '">Último: ' + esc(ultimo) + '</span>' : '')
    + '<svg class="fv-pedido-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>'
    + '</button>';
  // R8: el detalle de cambios vive como popover del pie (oculto con `hidden`
  // hasta tocar el contador). Se mantiene en el DOM para conservar sus
  // handlers y el foco de teclado.
  const detalle = '<div class="fv-pedido-fondo" data-onclick="fvPedidoFondo(event)"' + (D.pedidoAbierto ? '' : ' hidden') + ' aria-hidden="true"></div>'
    + '<section class="fv-pedido-pop" id="fv-pedido-pop" role="dialog" aria-label="Cambios pendientes"' + (D.pedidoAbierto ? '' : ' hidden') + '>'
    + '<div class="fv-pedido-pop-cab"><span class="fv-pedido-pop-rotulo">Cambios pendientes</span>'
    + '<button type="button" class="fv-pedido-cerrar" data-onclick="fvPedidoCerrar()" aria-label="Cerrar cambios pendientes">' + ICONO.cerrar + '</button></div>'
    + (total ? pendientes + enviados : '<p class="fv-hint">No hay cambios en el pedido.</p>')
    + '</section>';
  // FV52: aria-disabled en vez de disabled para que el foco pueda quedarse en
  // Deshacer aun cuando la cola quede vacía tras deshacer el último cambio.
  const deshacer = '<button type="button" class="ep-btn fv-pedido-deshacer" data-onclick="fvRestablecer()"' + ((D.order.length && !bloq) ? '' : ' aria-disabled="true"') + '>Deshacer</button>';
  const puedeCancelar = !bloq && (!!total || D.sel != null || D.banca != null || D.cmp || !!(D.modoIntercambio && D.mio));
  const cancelar = '<button type="button" class="ep-btn fv-pedido-cancelar" data-onclick="fvCancelar()"' + (puedeCancelar ? '' : ' disabled') + '>Cancelar</button>';
  const puedeEnviar = D.fuente === 'programado'
    ? (D.order.length && !D.aplicando && !bloq && !enVivoAhora())
    : (D.order.length && !D.aplicando && !bloq && !vivoDesactualizada() && !D.avisoCambio);
  const enviar = '<button type="button" class="ep-btn primary fv-pedido-enviar" data-onclick="fvEnviar()"' + (puedeEnviar ? '' : ' disabled') + '>' + ICONO.check + (D.aplicando ? 'Enviando…' : accion) + '</button>';
  const enviado = pedidoEnviadoHTML();
  const cambios = cambiosPitchHTML();
  const meta = (aviso || estadoLinea || cambios)
    ? '<div class="fv-foot-meta">' + (cambios ? '<span class="fv-cambios-linea">' + cambios + '</span>' : '') + aviso + estadoLinea + '</div>'
    : '';
  return detalle + enviado.detalle
    + '<div class="fv-pie-fila">' + contador + enviado.boton + deshacer + cancelar + enviar + '</div>'
    + meta;
}
/* PROG_UX: «Pedido enviado (N)» en el mismo pie que los cambios pendientes.
   El pedido programado se muestra en un desplegable (cerrado por defecto) con
   el resumen, el estado y «Cancelar programación». Mismo componente para
   admin y presidente. */
function pedidoEnviadoHTML(){
  const vacio = { boton: '', detalle: '' };
  const p = D.pedidoProgramado;
  if (!p) return vacio;
  const estado = String(p.estado || '');
  if (estado !== 'programado' && estado !== 'enviado' && estado !== 'error' && estado !== 'rechazado') return vacio;
  const resumen = Array.isArray(p.resumen) ? p.resumen : [];
  const n = resumen.length || (Array.isArray(p.ops) ? p.ops.length : 0);
  const abierto = !!D.enviadoAbierto;
  const vivo = (typeof enVivoAhora === 'function') ? !!enVivoAhora() : false;
  let texto = '';
  let clase = 'ok';
  let detalleResultado = '';
  if (estado === 'programado'){
    texto = 'Programado'; clase = 'wait';
  } else if (estado === 'enviado'){
    texto = 'Aplicada en el juego'; clase = 'ok';
    if (p.resultado && p.resultado !== 'Aplicado en el juego.') detalleResultado = String(p.resultado);
  } else if (estado === 'error'){
    texto = 'No se aplicó: ' + String(p.resultado || 'sin detalle'); clase = 'bad';
  } else if (estado === 'rechazado'){
    texto = 'Rechazada'; clase = 'bad';
  }
  const lista = resumen.length
    ? '<ol class="fv-ol fv-ol-compacta fv-programado-lista">' + resumen.map(function(t){
      const linea = (typeof resumenCambioHTML === 'function') ? resumenCambioHTML(t) : esc(t);
      return '<li><span>' + linea + '</span></li>';
    }).join('') + '</ol>'
    : '';
  const cancelar = estado === 'programado'
    ? '<div class="fv-acts fv-programado-acciones">'
      + '<button type="button" class="ep-btn fv-enviado-cancelar" data-onclick="fvCancelarProgramacion()"' + (vivo || D.aplicando ? ' disabled' : '') + '>Cancelar programación</button>'
      + '</div>'
    : '';
  const detalle = detalleResultado ? '<p class="fv-hint">' + esc(detalleResultado) + '</p>' : '';
  const avisoVivo = (estado === 'programado' && vivo)
    ? '<p class="fv-hint">El partido ya está en vivo: espera la confirmación de Luis.</p>'
    : '';
  const cambiosTxt = n === 1 ? '1 cambio' : (n + ' cambios');
  const boton = '<button type="button" class="fv-pedido-enviado" id="fv-enviado-contador" data-onclick="fvEnviadoAbrir(this)"'
    + ' aria-haspopup="dialog" aria-controls="fv-enviado-pop" aria-expanded="' + abierto + '"'
    + ' aria-label="Ver pedido enviado: ' + escA(cambiosTxt) + '">'
    + '<span class="fv-pedido-enviado-txt">Pedido enviado (' + n + ')</span>'
    + '<svg class="fv-pedido-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>'
    + '</button>';
  const fondo = '<div class="fv-pedido-fondo" data-onclick="fvEnviadoFondo(event)"' + (abierto ? '' : ' hidden') + ' aria-hidden="true"></div>';
  const pop = '<section class="fv-pedido-pop fv-enviado-pop" id="fv-enviado-pop" role="dialog" aria-label="Pedido enviado"' + (abierto ? '' : ' hidden') + '>'
    + '<div class="fv-pedido-pop-cab"><span class="fv-pedido-pop-rotulo">Pedido enviado</span>'
    + '<button type="button" class="fv-pedido-cerrar" data-onclick="fvEnviadoCerrar()" aria-label="Cerrar pedido enviado">' + ICONO.cerrar + '</button></div>'
    + '<span class="fv-pedido-estado ' + clase + '" role="status">' + esc(texto) + '</span>'
    + detalle + avisoVivo + lista + cancelar
    + '</section>';
  return { boton: boton, detalle: fondo + pop };
}
/* R6 · contenido del menú «Rival», solo lectura: nombre + chip del esquema,
   cancha mini espejada (su arquero a la derecha, ataca hacia la izquierda) con
   sus tres zonas desde su lado, líneas de cancha y puntos rojos con dorsal; y
   debajo la lista dorsal · nombre · sigla con color · quién lo marca. */
function rivalCardHTML(){
  const R = D.rival;
  if (!R) return '<p class="fv-aviso-programado" role="status">' + esc((D.nombreRival || 'El rival') + ' no tiene plantilla publicada: no se puede programar marcaje') + '</p>';
  const u = (typeof util === 'function') ? util() : null;
  const esquema = (typeof esquemaTexto === 'function') ? esquemaTexto(R) : '';
  const slots = Array.isArray(R.slots) ? R.slots : [];
  const ordenR = Array.isArray(R.orden) ? R.orden : [];
  let puntos = '';
  let filas = '';
  slots.forEach(function(s, i){
    if (!s) return;
    const idx = ordenR[i] != null ? ordenR[i] : i;
    const sx = s.x != null ? Number(s.x) : (s.prof != null ? Number(s.prof) : 24);
    const sy = s.y != null ? Number(s.y) : 24;
    const mx = 49 - sx, my = 48 - sy;
    const sinClamp = (u ? u.pctX(mx, my, false) : (1.7 + (Math.max(0, Math.min(49, mx)) - 2) / 45 * 96.6));
    const synClamp = (u ? u.pctY(mx, my, false) : (3.8 + (Math.max(0, Math.min(49, my)) - 1) / 46 * 92.4));
    const left = Math.max(5, Math.min(95, sinClamp));
    const top = Math.max(6, Math.min(94, synClamp));
    const jugador = jugadorDe(R, idx);
    const dorsal = dorsalTexto(jugador) || '—';
    puntos += '<span class="fv-rm-dot' + (i === 0 ? ' gk' : '') + '" style="left:' + left + '%;top:' + top + '%;">' + esc(dorsal) + '</span>';
    const pos = s.pos || '';
    const linea = SIGLA_LINEA[pos] || 'mid';
    const progR = typeof esProgramado === 'function' && esProgramado();
    const condR = (R.condGuardada && R.cond) ? R.cond[idx] : null;
    const semR = (R.condGuardada && R.sem) ? R.sem[idx] : null;
    const icoCondR = progR
      ? (typeof condDesconocidaHTML === 'function' ? condDesconocidaHTML('', null, false) : '')
      : (condR != null && typeof condIcono === 'function' ? condIcono(condR, semR) : '');
    const numR = (R.condGuardada && typeof dorsalHTML === 'function') ? dorsalHTML(jugador, R, idx) : esc(dorsal);
    let por = '—';
    const mio = D.mio;
    if (mio && Array.isArray(mio.slots) && Array.isArray(mio.orden)){
      for (let k = 0; k < 11; k++){
        const ms = mio.slots[k];
        if (!ms) continue;
        if ((ms.mark || 0) >= 2 && ms.rival != null && Number(ms.rival) === i){
          por = nombreDe(mio, mio.orden[k]) || '—';
          break;
        }
      }
    }
    const jugadorR = (progR || R.condGuardada)
      ? '<span class="fv-rival-jugador">' + icoCondR + '<span class="fv-rival-nombre-txt">' + esc(nombreDe(R, idx)) + '</span></span>'
      : '<span class="fv-rival-jugador">' + esc(nombreDe(R, idx)) + '</span>';
    filas += '<div class="fv-rival-fila">'
      + '<span class="fv-rival-num">' + numR + '</span>'
      + jugadorR
      + '<span class="fv-sigla-linea ep-line-' + linea + '">' + esc(pos) + '</span>'
      + '<span class="fv-rival-por' + (por === '—' ? ' sin' : '') + '">' + esc(por) + '</span>'
      + '</div>';
  });
  /* R7: se recuperan los cambios restantes del rival que R6 dejó fuera. */
  const cambiosRival = (typeof enPartido === 'function' ? enPartido() : true)
    ? (R.cambiosRestantes == null ? '—' : R.cambiosRestantes)
    : '—';
  return '<div class="fv-rival">'
    + '<div class="fv-rival-cab">'
    + '<span class="fv-rival-nombre">' + esc(D.nombreRival || 'Equipo rival') + '</span>'
    + '<span class="fv-rival-esquema" aria-label="Esquema">' + esc(esquema) + '</span>'
    + '<span class="fv-rival-cambios" title="Cambios restantes del rival">Cambios: <b>' + esc(cambiosRival) + '</b></span>'
    + '</div>'
    + '<div class="fv-rival-mini" role="img" aria-label="Cancha del rival">'
    + '<span class="fv-rm-z fv-rm-def" aria-hidden="true"></span>'
    + '<span class="fv-rm-z fv-rm-mid" aria-hidden="true"></span>'
    + '<span class="fv-rm-z fv-rm-att" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-midline" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-circle" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-box fv-rm-box-l" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-box fv-rm-box-r" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-goal fv-rm-goal-l" aria-hidden="true"></span>'
    + '<span class="fv-rm-line fv-rm-goal fv-rm-goal-r" aria-hidden="true"></span>'
    + puntos
    + '</div>'
    + '<div class="fv-rival-lista">' + filas + '</div>'
    + '<p class="fv-hint">Solo lectura. La última columna dice quién lo marca.</p>'
    + '</div>';
}
function nombreDeEquipo(m){
  if (!m) return 'Equipo';
  if (D.mio === m && esMiEquipo(m) && D.nombrePropio) return D.nombrePropio;
  if (D.rival === m && D.nombreRival) return D.nombreRival;
  // R1: el nombre real también para el admin (que no tiene plantel propio
  // cargado en Mejoras): se resuelve por la plantilla publicada o por el club
  // PES5 vinculado en `teams`. Nunca se muestra «Equipo local/visitante».
  const resolver = (typeof PES5_PLANTILLA !== 'undefined' && PES5_PLANTILLA && typeof PES5_PLANTILLA.resolverPlantillaRival === 'function')
    ? PES5_PLANTILLA.resolverPlantillaRival(m, D.equiposTsc, D.plantillasPublicadas)
    : null;
  if (resolver && resolver.team && resolver.team.name) return String(resolver.team.name);
  if (m.pes5ClubIdx != null){
    const lista = Array.isArray(D.equiposTsc) ? D.equiposTsc : [];
    const club = lista.filter(function(t){
      return t && t.pes5ClubIdx != null && Number(t.pes5ClubIdx) === Number(m.pes5ClubIdx);
    });
    if (club.length === 1 && club[0].name) return String(club[0].name);
  }
  const propio = D.equipoPropio || D.nombrePropio;
  if (D.mio === m && propio) return propio;
  return 'Equipo';
}
/* El plantel propio reconoce su lado aunque el partido sea local o visitante.
   Para el presidente, si ninguno de los dos lados coincide con su plantel, se
   queda en el lado con más jugadores suyos (normalmente el local) y el panel
   queda en solo lectura con el aviso «Este partido no es de tu equipo». */
function asignarLados(){
  const lados = Object.keys(D.equipos || {});
  if (!lados.length){ D.mio = null; D.rival = null; D.nombrePropio = ''; return; }
  let lado = D.lado;
  if (!D.eleccionManual){
    let mejor = lados[0], puntaje = -1, propio = null;
    lados.forEach(function(l){
      const m = D.equipos[l];
      const n = (m.ids || []).filter(function(id){ return id != null && D.registrosPropios.has(Number(id)); }).length;
      if (n > puntaje){ puntaje = n; mejor = l; }
      if (!propio && esMiEquipo(m)) propio = l;
    });
    lado = propio || mejor;
  }
  if (!D.equipos[lado]) lado = lados[0];
  D.lado = lado; D.ladoMio = lado;
  D.mio = D.equipos[lado];
  D.rival = D.equipos[lado === 'local' ? 'visitante' : 'local'] || null;
  const coincidencia = PES5_PLANTILLA.resolverPlantillaRival(D.rival, D.equiposTsc, D.plantillasPublicadas);
  const nombres = new Map();
  if (coincidencia && coincidencia.plantilla && Array.isArray(coincidencia.plantilla.jugadores)){
    coincidencia.plantilla.jugadores.forEach(function(raw){
      const id = reg(raw && raw.id);
      if (id != null && raw && String(raw.name || '').trim()) nombres.set(id, jugadorPublicado(raw));
    });
  }
  D.nombresRival = nombres;
  /* R3: el admin no tiene plantel propio en el editor; sus jugadores se
     reconocen con la misma plantilla publicada que resuelve el nombre del
     equipo, para que la lista se vea igual que la del presidente. */
  const idsMio = Array.isArray(D.mio && D.mio.ids) ? D.mio.ids : [];
  const cubreMio = !!D.nombresPropios && idsMio.some(function(id){
    const r = reg(id);
    return r != null && D.nombresPropios.has(r);
  });
  if (!cubreMio){
    const propia = PES5_PLANTILLA.resolverPlantillaRival(D.mio, D.equiposTsc, D.plantillasPublicadas);
    if (propia && propia.plantilla && Array.isArray(propia.plantilla.jugadores)){
      const propios = new Map();
      propia.plantilla.jugadores.forEach(function(raw){
        const id = reg(raw && raw.id);
        if (id != null && raw && String(raw.name || '').trim()) propios.set(id, jugadorPublicado(raw));
      });
      if (propios.size) D.nombresPropios = propios;
    }
  }
  // FV18: el nombre del rival sale de su plantilla publicada (equipo TSC que coincide con el partido).
  D.nombreRival = coincidencia && coincidencia.team && coincidencia.team.name ? String(coincidencia.team.name) : '';
  D.nombrePropio = esMiEquipo(D.mio) && D.equipoPropio ? D.equipoPropio : '';
}
function panelHTML(){
  const m = D.mio;
  const conPartido = hayPartido();
  const editable = conPartido && puedeEditar();
  const bloqueado = conPartido && bloqueadoPorPedido();
  const pausadoDefecto = esDefecto() && defectoPausado();
  const avisoPausaDefecto = pausadoDefecto
    ? '<p class="fv-aviso-pausa" role="status">' + esc(MSG_PAUSA_DEFECTO) + '</p>' : '';
  const titulo = esProgramado()
    ? esc(nombreDeEquipo(m)) + ' · Próximo partido vs ' + esc(D.nombreRival || 'Rival')
    : (m ? esc(nombreDeEquipo(m)) + ' · ' : '') + (esDefecto() ? 'Formación' : 'Formación en vivo');
  const selectorModo = D.siguientePartido && !esVivoActivo() && !enVivoAhora()
    ? '<div class="fv-modo" role="group" aria-label="Modo de formación">'
      + '<button type="button" class="' + (esProgramado() ? 'on' : '') + '" aria-pressed="' + esProgramado() + '" data-onclick="fvModo(\'programado\')">Próximo partido vs ' + esc(D.nombreRival || 'Rival') + '</button>'
      + '<button type="button" class="' + (esDefecto() ? 'on' : '') + '" aria-pressed="' + esDefecto() + '" data-onclick="fvModo(\'defecto\')">Por defecto</button></div>' : '';
  let cabecera = '<div class="fv-hd">'
    + '<div class="fv-hd-t">' + ICONO.shield
    + '<div class="fv-hd-txt"><h2>' + titulo + '</h2>'
    + (esBaseDefecto() ? '' : estadoLineaHTML())
    + (esProgramado() ? '<p class="fv-hd-sub">' + esc(typeof subtituloProgramado === 'function' ? subtituloProgramado(m) : 'Sin datos de esta competición todavía') + '</p>' : (esDefecto() ? '<p class="fv-hd-sub">Sin partido: se guarda como borrador y se publica con el save</p>' : ''))
    + '</div></div>'
    + '<div class="fv-hd-chips">'
    + estadoChipHTML()
    + (conPartido && !esDefecto() && D.inline ? '<label class="fv-lado">Edito <select class="fv-sel" data-onchange="fvLado(this.value)">'
      + '<option value="local"' + (D.lado === 'local' ? ' selected' : '') + '>Local</option>'
      + '<option value="visitante"' + (D.lado === 'visitante' ? ' selected' : '') + '>Visitante</option></select></label>' : '')
    + (!esDefecto() && puedeConfigurarConexion() ? '<button type="button" class="fv-gear" data-onclick="fvConexionPanel()" aria-label="Conexión con el puente" title="Conexión con el puente" aria-expanded="' + (!!D.panelConexion) + '">' + ICONO.engranaje + '</button>' : '')
    + '</div>'
    + '<button type="button" class="fv-cerrar" data-onclick="fvCerrar()" aria-label="Cerrar">' + ICONO.cerrar + '</button>'
    + '</div>';
  const panel = (!esDefecto() && D.panelConexion && puedeConfigurarConexion()) ? conexionPanelHTML() : '';
  const intercambiando = enModoIntercambio();
  let cuerpo, pie = '';
  if (conPartido){
    // FV24: pantalla fija. La cancha y la cola a la izquierda; el panel de
    // menús a la derecha en PC. En el teléfono la cancha y la línea de la cola
    // quedan arriba y el panel ocupa el resto del alto y es lo único que se
    // desplaza por dentro.
    const soloRival = !editable && !esDefecto() && !!D.rival;
    // R5: Alineación auto. vive dentro del submenú Alineación (esquemaSubHTML),
    // ya no reemplaza al panel de menús.
    const columnaPanel = intercambiando
      ? '<section class="fv-card fv-menu-card fv-menu-libre fv-menu-intercambio"><div class="fv-panel-scroll">' + intercambioPanelHTML() + '</div>' + intercambioAccionesHTML() + '</section>'
      : ((editable || soloRival)
        ? '<section class="fv-card fv-menu-card">'
          + ((editable || D.menu) ? rutaHTML() : '')
          + (editable ? swapbarHTML() : '')
          + menuHTML(!editable)
          + '</section>'
        : '');
    cuerpo = '<div class="fv-body">'
      + panel
      + avisoPausaDefecto
      + (editable || bloqueado || (esDefecto() && !D.defectoExterno) ? '' : avisoEquipoHTML())
    + (esBaseDefecto() ? '' : pedidosAdminHTML())
    + (esBaseDefecto() ? '' : capturaAdminHTML())
      + '<div class="fv-work' + (intercambiando ? ' fv-work-libre' : '') + (D.menu ? ' fv-work-menu' : '') + '">'
        + '<div class="fv-pitchcol">' + canchaCardHTML(editable) + '</div>'
        + '<div class="fv-panelcol' + (intercambiando ? ' fv-panelcol-libre' : '') + '">'
          + columnaPanel
        + '</div>'
      + '</div></div>';
    // R8: el pie fijo concentra el contador de cambios pendientes (con su
    // detalle desplegable) y los botones de siempre; ya no hay tarjeta de
    // pedido bajo la cancha. Es el mismo pie en admin y presidente.
    pie = editable ? '<div class="fv-foot">' + pedidoHTML() + '</div>'
      : bloqueado ? '<div class="fv-foot">' + pedidoHTML() + '</div>' : '';
  } else {
    // Sin partido cargado no se dibuja cancha, lista, menú ni pedido: solo el
    // estado claro (y el panel de conexión, si el admin lo abrió).
    cuerpo = '<div class="fv-body fv-body-vacio">' + panel + estadoVacioHTML() + '</div>';
  }
  /* R7: la ficha/comparación ya no vive dentro del panel angosto: se abre como
     ventana centrada con velo sobre toda la Formación. */
  const contenido = '<div class="fv-modal' + (D.inline ? ' fv-modal-inline' : '') + (pausadoDefecto ? ' fv-pausado-defecto' : '') + '" role="dialog" aria-label="' + (esProgramado() ? 'Formación para el próximo partido' : (esDefecto() ? 'Formación' : 'Formación en vivo')) + '">'
    + selectorModo + cabecera
    + (esBaseDefecto() ? '' : avisoCambioHTML())
    + cuerpo + pie + '</div>' + fichaHTML() + avisoVivoHTML() + confirmModoHTML();
  if (D.inline) return '<div class="ep-root fv-root fv-inline">' + contenido + '</div>';
  return '<div class="ep-overlay fv-velo" data-onclick="fvFondo(event)">' + contenido + '</div>';
}
/* Alineación dentro del menú del juego (FV19; R5: rejilla de esquemas y
   variantes del prototipo + Alineación auto. dentro del submenú).
   R9/FV30D: en la formación por defecto «Alineación auto.» no abre, no calcula
   y no aplica; no se muestra una caja que no responde. */
function esquemaSubHTML(){
  const m = D.mio;
  const cat = D.variantes;
  const E = (cat && cat.esquemas) || [];
  const codigos = m && m.slots ? m.slots.slice(0, 11).map(function(s){ return Number(s.codigo); }) : [];
  const siglas = (m && m.slots) ? m.slots.slice(0, 11).map(function(s){ return s.pos; }) : [];
  let h = '<div class="fv-sub fv-esq">';
  if (!cat){
    h += '<p class="fv-hint">Cargando el catálogo del juego…</p>';
  } else if (!E.length){
    h += '<p class="fv-hint">No se pudo cargar el catálogo de esquemas.</p>';
  } else {
    const act = PES5_PLANTILLA.esquemaActualDe(cat, codigos, siglas);
    // R5: siempre hay un esquema activo (el actual o el primero) para mostrar
    // «VARIANTES DE <esquema>» y su rejilla, como el prototipo.
    let selIdx = D.esqSel != null ? D.esqSel : (act ? act.e : 0);
    if (!E[selIdx]) selIdx = 0;
    const e = E[selIdx] || null;
    h += '<span class="fv-rotulo">ESQUEMA</span>'
      + '<div class="fv-esq-grid" role="group" aria-label="Esquemas">'
      + E.map(function(x, i){
        const esta = selIdx === i;
        return '<button type="button" class="fv-esq-btn' + (esta ? ' on' : '') + '" data-onclick="fvEsqEsquema(this)" data-i="' + i + '" aria-pressed="' + esta + '">' + esc(x.nombre) + '</button>';
      }).join('') + '</div>';
    if (e){
      h += '<span class="fv-rotulo">VARIANTES DE ' + esc(e.nombre) + '</span>'
        + '<div class="fv-esq-vars" role="group" aria-label="Variantes ' + escA(e.nombre) + '">'
        + (e.variantes || []).map(function(v, i){
          const esta = !!act && act.e === selIdx && act.v === i;
          // FV27: cada variante lleva su vista previa (cursor, foco o toque largo).
          return '<button type="button" class="fv-esq-var' + (esta ? ' on' : '') + '" data-onclick="fvEsqVariante(this)" data-i="' + i + '" aria-pressed="' + esta + '" data-fvprev="variante|' + selIdx + '|' + i + '">' + esc(v.nombre) + '</button>';
        }).join('') + '</div>'
        + '<p class="fv-hint">Con el cursor encima, la cancha muestra la variante en fichas. Clic para aplicarla.</p>';
    } else {
      h += '<span class="fv-rotulo">VARIANTES</span><p class="fv-hint">Elige un esquema para ver sus variantes.</p>';
    }
  }
  h += ((D.fuente === 'defecto' || D.fuente === 'programado') ? '' : autoPanelHTML()) + '</div>';
  return h;
}
function selectorFocoDe(el){
  if (!el || !el.dataset) return null;
  const d = el.dataset;
  if (d.onclick === 'fvMenu(this)' && d.m) return '[data-onclick="fvMenu(this)"][data-m="' + d.m + '"]';
  if (d.onclick === 'fvCiclo(this)' && d.g && d.k && d.d) return '[data-onclick="fvCiclo(this)"][data-g="' + d.g + '"][data-k="' + d.k + '"][data-d="' + d.d + '"]';
  if (d.onclick === 'fvPreset(this)' && d.p) return '[data-onclick="fvPreset(this)"][data-p="' + d.p + '"]';
  if (d.onclick === 'fvPunto(this)' && d.slot != null) return '[data-onclick="fvPunto(this)"][data-slot="' + d.slot + '"]';
  if (d.onclick === 'fvFila(this)' && d.idx != null) return '[data-onclick="fvFila(this)"][data-idx="' + d.idx + '"]';
  if (d.onclick === 'fvRestablecer()') return '[data-onclick="fvRestablecer()"]';
  if (d.onclick === 'fvCanchaToggle()') return '[data-onclick="fvCanchaToggle()"]';
  if (d.dir) return '[data-dir="' + d.dir + '"]';
  return null;
}
/* FV24C: al cambiar la posición de los puntos (esquema, variante, Config.
   rápida, intercambio, deshacer o relectura del juego) los círculos se deslizan
   a su nuevo lugar en vez de saltar, como en el juego. Se mide antes y después
   del repintado (FLIP) y se anima solo `transform`: el modelo y el arrastre no
   cambian. Con `prefers-reduced-motion` no hay animación. */
function firmaCancha(){
  const m = D.mio;
  if (!m || !m.slots) return '';
  return (esVertical() ? 'v' : 'h') + '|' + m.slots.map(function(s){ return s.x + ',' + s.y; }).join(';');
}
function movimientoReducido(){
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch(e){ return false; }
}
function capturarPuntos(){
  const host = D.host;
  const mapa = new Map();
  if (!host || !host.querySelectorAll) return mapa;
  host.querySelectorAll('#fv-pitch-dots .ep-pitch-dot').forEach(function(el){
    const clave = slotDeDot(el);
    if (clave == null) return;
    const r = el.getBoundingClientRect();
    mapa.set(clave, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  });
  return mapa;
}
/* FV27: casilla de un punto de la cancha. Los puntos editables llevan data-slot;
   los de solo lectura (rival, presidente sin su equipo) llevan data-fvslot. */
function slotDeDot(el){
  const d = el && el.dataset ? el.dataset : {};
  return d.slot != null ? String(d.slot) : (d.fvslot != null ? String(d.fvslot) : null);
}
function raizFormacion(host){
  const h = host || D.host;
  if (!h) return null;
  if (h.classList && h.classList.contains('fv-root')) return h;
  return (h.querySelector && h.querySelector('.fv-root')) || h;
}
let _bloqueoAnimacion = null;
function liberarBloqueoAnimacion(){
  const b = _bloqueoAnimacion;
  if (!b) return;
  _bloqueoAnimacion = null;
  if (b.timer && typeof clearTimeout === 'function'){ try { clearTimeout(b.timer); } catch(e){} }
  if (b.modal && b.modal.removeAttribute){
    b.modal.removeAttribute('inert');
    b.modal.removeAttribute('aria-busy');
  }
  if (b.root){
    if (b.root.classList) b.root.classList.remove('fv-animando-puntos');
    if (b.root.removeAttribute) b.root.removeAttribute('aria-busy');
  }
}
function bloquearAnimacionPuntos(duracion, soloClase){
  liberarBloqueoAnimacion();
  const host = D.host;
  const root = raizFormacion(host);
  const modal = root && root.querySelector ? root.querySelector('.fv-modal') : null;
  if (root && root.classList) root.classList.add('fv-animando-puntos');
  if (!soloClase){
    if (root && root.setAttribute) root.setAttribute('aria-busy', 'true');
    if (modal && modal.setAttribute){
      modal.setAttribute('inert', '');
      modal.setAttribute('aria-busy', 'true');
    }
  }
  let timer = 0;
  if (typeof setTimeout === 'function'){
    timer = setTimeout(liberarBloqueoAnimacion, Math.max(0, Number(duracion) || 0) + 80);
  }
  _bloqueoAnimacion = { root: root, modal: modal, timer: timer };
}
function animarPuntos(antes, opts){
  const o = opts || {};
  if (!antes || !antes.size || movimientoReducido()) return [];
  const host = D.host;
  if (!host || !host.querySelectorAll) return [];
  const duracion = typeof MS_ANIMACION_PUNTOS === 'number' ? MS_ANIMACION_PUNTOS : 600;
  const easing = 'cubic-bezier(.22,.61,.36,1)';
  const intercambio = o.intercambio || null;
  const animaciones = [];
  const movidos = new Map();
  host.querySelectorAll('#fv-pitch-dots .ep-pitch-dot').forEach(function(el){
    const clave = slotDeDot(el);
    let prev = null;
    if (intercambio && clave != null){
      const ia = String(intercambio.a), ib = String(intercambio.b);
      if (clave === ia) prev = antes.get(ib);
      else if (clave === ib) prev = antes.get(ia);
    } else if (clave != null){
      prev = antes.get(clave);
    }
    if (!prev || typeof el.animate !== 'function') return;
    const r = el.getBoundingClientRect();
    const dx = prev.x - (r.left + r.width / 2);
    const dy = prev.y - (r.top + r.height / 2);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    if (clave != null) movidos.set(clave, { dx: dx, dy: dy });   // FV53B2: sus marcadores viajan con la ficha
    const anim = el.animate([
      { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))' },
      { transform: 'translate(-50%, -50%)' },
    ], { duration: duracion, easing: easing });
    animaciones.push(anim);
  });
  // FV53B2: cada marcador atado a una casilla que se movió hace el mismo FLIP.
  // Se anima la propiedad individual `translate` para no pisar el `transform`
  // propio de flechas (.fv-arr), siglas y chips de condición (.fv-dotcond).
  if (movidos.size && typeof host.querySelectorAll === 'function'){
    host.querySelectorAll('.fv-capa .fv-ov[data-slot], .fv-capa .fv-ov[data-fvprev-slot], .fv-dotcond[data-fvcond]').forEach(function(el){
      if (!el || !el.dataset || typeof el.animate !== 'function') return;
      // En los dobles de prueba viejos querySelectorAll devuelve los puntos:
      // solo se animan marcadores reales (clases .fv-ov o .fv-dotcond).
      if (!el.classList || !(el.classList.contains('fv-ov') || el.classList.contains('fv-dotcond'))) return;
      const clave = el.dataset.fvcond != null ? String(el.dataset.fvcond)
        : (el.dataset.slot != null ? String(el.dataset.slot)
          : (el.dataset.fvprevSlot != null ? String(el.dataset.fvprevSlot) : null));
      if (clave == null) return;
      const mv = movidos.get(clave);
      if (!mv) return;
      const anim = el.animate([
        { translate: mv.dx.toFixed(1) + 'px ' + mv.dy.toFixed(1) + 'px' },
        { translate: '0px 0px' },
      ], { duration: duracion, easing: easing });
      if (anim) animaciones.push(anim);
    });
  }
  if (animaciones.length){
    // FV52: siempre se muestra la ficha azul real durante el deslizamiento;
    // solo las acciones con bloqueo marcan inert/aria-busy en el modal.
    bloquearAnimacionPuntos(duracion, !o.bloquear);
    let pendientes = 0;
    animaciones.forEach(function(a){
      if (a && a.finished && typeof a.finished.then === 'function'){
        pendientes++;
        const fin = function(){
          pendientes--;
          if (pendientes <= 0) liberarBloqueoAnimacion();
        };
        a.finished.then(fin, fin);
      }
    });
  }
  return animaciones;
}
/* opts.antes: posiciones de los puntos tomadas ANTES de cambiar el modelo (las
   pasan las acciones que aplican una variante o una Config. rápida). Con ellas
   el FLIP no depende de lo que haya en el DOM en ese momento. */
function pintar(opts){
  notificarEstado();   // FV31
  const host = D.host;
  if (!host) return;
  // FV30D: en la formación predeterminada no hay «Alineación auto.»: si quedó abierto, se cierra.
  if ((esDefecto() || D.fuente === 'programado') && D.auto) D.auto = null;
  // FV25B: el valor de frescura con el que se pinta; el vigía repinta cuando cambia.
  REMOTO.staleVisto = vivoDesactualizada();
  // FV24D: en la fuente «defecto» las condiciones del juego llegan por el
  // sondeo del botón; se aplican al modelo antes de dibujar cancha y plantel.
  aplicarCondicionesDefecto();
  capturarCambiosBase();
  const firma = firmaCancha();
  // Solo se anima cuando los puntos cambiaron de casilla: abrir un menú o
  // redimensionar no mueve los jugadores y no debe deslizar nada.
  const deslizar = !!(D.canchaFirma && D.canchaFirma !== firma && !D.arrastrado);
  const puntosAntes = (opts && opts.antes) ? opts.antes : (deslizar ? capturarPuntos() : null);
  const prev = host.querySelector('.fv-body');
  const scroll = prev ? prev.scrollTop : 0;
  const panelPrev = host.querySelector('.fv-panel-scroll');
  const scrollPanel = panelPrev ? panelPrev.scrollTop : 0;
  const activo = document.activeElement;
  const focoSel = (activo && host.contains(activo)) ? selectorFocoDe(activo) : null;
  host.innerHTML = panelHTML();
  D.canchaFirma = firma;
  if (typeof tipOcultar === 'function' && _tipTarget && !_tipTarget.isConnected) tipOcultar();
  const ahora = host.querySelector('.fv-body');
  if (ahora && scroll) ahora.scrollTop = scroll;
  const panelAhora = host.querySelector('.fv-panel-scroll');
  if (panelAhora && scrollPanel) panelAhora.scrollTop = scrollPanel;
  if (focoSel){
    const destino = host.querySelector(focoSel);
    // FV34: el foco que devuelve pintar() no es una acción del usuario: no abre
    // la vista previa de la opción (la que se acaba de aplicar).
    if (destino){
      _restaurandoFoco = true;
      try { destino.focus(); } finally { _restaurandoFoco = false; }
    }
  }
  animarPuntos(puntosAntes, {
    bloquear: !!(opts && opts.bloquear),
    intercambio: (opts && opts.intercambio) || null,
  });
  ajustarFlechas(host);
}

/* ---------- envío ---------- */
/* Clave de una op para el POST: lo que escribe el mismo dato se pisa. Los
   intercambios y cambios de jugador no llevan clave (cada uno cuenta). */
function claveOp(o){
  if (!o || !o.op) return null;
  if (o.op === 'campo'){
    return 'campo:' + (o.bloque || 'principal') + ':' + o.nombre
      + ':' + (o.casilla == null ? '' : o.casilla)
      + ':' + (o.indice == null ? '' : o.indice);
  }
  if (o.op === 'mover') return 'mover:' + o.casilla;
  if (o.op === 'variante') return 'variante';
  return null;
}
/* Última línea de cada clave, en su mismo lugar (intercambios y cambios se
   conservan todos). */
function itemsUnicos(items){
  const out = [];
  const pos = new Map();
  (items || []).forEach(function(it){
    if (!it.clave){ out.push(it); return; }
    if (pos.has(it.clave)) out[pos.get(it.clave)] = it;
    else { pos.set(it.clave, out.length); out.push(it); }
  });
  return out;
}
/* FV5: el POST manda una sola op por dato (la última). Las 8 flechas de
   ataque de un jugador son 8 datos distintos y viajan las 8. */
function opsDe(items){
  const pares = [];
  (items || []).forEach(function(it){
    (it.ops || []).forEach(function(o){ pares.push({ o: o, k: claveOp(o) }); });
  });
  const ultima = new Map();
  pares.forEach(function(p, i){ if (p.k) ultima.set(p.k, i); });
  return pares.filter(function(p, i){ return !p.k || ultima.get(p.k) === i; }).map(function(p){ return p.o; });
}
/* Quita de una lista las líneas enviadas y las que comparten clave con ellas
   (la última es la que se aplicó): así no queda una línea vieja «en espera». */
function quitarItems(lista, items){
  const claves = new Set();
  (items || []).forEach(function(it){ if (it.clave) claves.add(it.clave); });
  return (lista || []).filter(function(x){
    if ((items || []).indexOf(x) >= 0) return false;
    if (x.clave && claves.has(x.clave)) return false;
    return true;
  });
}
function guardarEnEspera(items){
  items.forEach(function(it){
    if (!it.clave){ D.sent.push(it); return; }
    const k = D.sent.findIndex(function(x){ return x.clave === it.clave; });
    if (k >= 0) D.sent[k] = it; else D.sent.push(it);
  });
  D.order = quitarItems(D.order, items);
}
/* FV52B: pares [idA, idB] que llevan la banca y las reservas de `base` (tras
   colocar los 11 titulares finales, como hace ordenarTitulares) al orden final
   de la plantilla. Así el pedido viaja como `bancaSwaps` y la Tool lo aplica
   con ordenarBancaSwaps, también tras reordenar la banca o subir un reserva. */
function bancaParesDesdeOrden(base, final, idDe){
  if (!Array.isArray(base) || !Array.isArray(final) || base.length < 32 || final.length < 32) return [];
  const o = base.slice();
  for (let s = 0; s < 11; s++){
    const quiere = final[s];
    if (o[s] === quiere) continue;
    const k = o.indexOf(quiere);
    if (k < 0) return [];
    const t = o[s]; o[s] = o[k]; o[k] = t;
  }
  const pares = [];
  for (let i = 11; i < 32; i++){
    if (o[i] === final[i]) continue;
    let j = -1;
    for (let k = i + 1; k < 32; k++) if (o[k] === final[i]){ j = k; break; }
    if (j < 0) return [];
    const a = o[i], b = o[j];
    pares.push([idDe(a), idDe(b)]);
    o[i] = b; o[j] = a;
  }
  return pares;
}
/* FV24: salida de la fuente «defecto». Lleva el 11 final, el orden del plantel
   y las operaciones de la cola: js/mejoras-page.js las pasa a la táctica
   publicada con las mismas reglas que usaba _fc3 y arma el pedido de siempre. */
function salidaDefecto(){
  const m = D.mio;
  if (!m) return null;
  const idDe = function(val){
    const jug = jugadorDe(m, val);
    if (jug && jug.id && /^r\d+$/i.test(String(jug.id))) return String(jug.id);
    const registro = m.ids && m.ids[val] != null ? m.ids[val] : val;
    return 'r' + registro;
  };
  const base = Array.isArray(D.ordenBase) && D.ordenBase.length === m.orden.length ? D.ordenBase : m.orden.slice();
  return {
    ids: m.ids.slice(),
    orden: m.orden.slice(),
    bancaPares: bancaParesDesdeOrden(base, m.orden, idDe),
    slots: m.slots.map(function(s, i){
      return { slot: i, jugador: m.ids[m.orden[i]], prof: s.prof, lat: s.lat, x: s.x, y: s.y, pos: s.pos };
    }),
    items: D.order.map(function(it){
      return { txt: it.txt, ops: (it.ops || []).map(function(o){ return Object.assign({}, o); }) };
    }),
  };
}
/* FV24B: guarda el borrador de táctica para no perderlo al recargar (defecto). */
function guardarBorradorDefecto(){
  if (!esDefecto()) return;
  const api = apiDefecto();
  if (!api || typeof api.guardar !== 'function') return;
  try { api.guardar(salidaDefecto()); } catch(e){}
}
/* ---------- pedidos en vivo (FV23B) ----------
   El presidente ya no escribe el juego: arma un pedido en `pedidos_vivo` y
   espera. El admin lo ve en su panel y lo manda al puente. Todo el estado vive
   acá (D.pedido / D.pedidosAdmin); los datos puros están en pedidos-vivo.js. */
function pedidosApi(){
  return (typeof PEDIDOS_VIVO !== 'undefined' && PEDIDOS_VIVO) ? PEDIDOS_VIVO : null;
}
function sesionActual(){
  const a = (typeof AUTH !== 'undefined' && AUTH) ? AUTH : null;
  return {
    uid: a && a.user ? a.user.uid : null,
    teamId: a && a.teamId != null ? String(a.teamId) : null,
    admin: !!(a && a.role === 'admin'),
    presidente: !!(a && a.role === 'president'),
  };
}
/* ---------- pedido programado (FV48) ---------- */
function teamIdProgramacion(){
  if (D.teamIdProgramado != null) return String(D.teamIdProgramado);
  const ses = sesionActual();
  return ses.teamId != null ? String(ses.teamId) : null;
}
function matchIdProgramacion(){
  const m = D.siguientePartido && D.siguientePartido.match;
  return (m && m.id != null) ? String(m.id) : null;
}
function rivalIdProgramacion(){
  return (D.siguientePartido && D.siguientePartido.rivalId != null) ? String(D.siguientePartido.rivalId) : null;
}
function plantillaPropiaActual(){
  if (D.plantillaPropia) return D.plantillaPropia;
  const api = apiDefecto();
  if (api && typeof api.datos === 'function' && !D.defectoExterno){
    try {
      const d = api.datos();
      if (d && d.publicada) return d.publicada;
    } catch(e){}
  }
  return null;
}
function pedidosProgramadosHuella(p){
  if (!p) return '';
  const ops = Array.isArray(p.ops) ? p.ops : [];
  const salieron = Array.isArray(p.salieron) ? p.salieron : [];
  return String(p.estado || '') + '|' + String(p.base || '') + '|' + JSON.stringify(ops) + '|' + JSON.stringify(salieron);
}
function pararProgramadoPropio(){
  _progSyncSeq++;
  if (_pedidoProgStop){ try { _pedidoProgStop(); } catch(e){} _pedidoProgStop = null; }
}
function escucharProgramadoPropio(){
  pararProgramadoPropio();
  D.pedidoProgramado = null;
  D.progAplicado = null;
  const api = pedidosApi();
  const ses = sesionActual();
  const teamId = teamIdProgramacion();
  const matchId = matchIdProgramacion();
  if (!api || !api.programados || !matchId || !teamId || !ses.uid) return;
  try {
    _pedidoProgStop = api.programados.suscribirPropio(matchId, teamId, function(doc){
      D.pedidoProgramado = doc;
      if (!D.abierto || !esProgramado()) return;
      sincronizarModeloProgramado(doc).then(function(cambiado){
        if (!cambiado && D.abierto && esProgramado()) pintar();
      });
    });
  } catch(e){
    console.warn('[formacion-vivo] programado propio:', e && e.message ? e.message : e);
  }
}
/* PROG_UX: estado editable de la cancha antes de los cambios pendientes.
   Permite que «Cancelar» devuelva la formación completa al instante aunque
   los cambios sean de tipos distintos (esquema, flechas, ajustes, roles…). */
function instantaneaEditable(m){
  if (!m) return null;
  return {
    orden: Array.isArray(m.orden) ? m.orden.slice() : [],
    slots: (m.slots || []).map(function(s){
      return {
        prof: s.prof, lat: s.lat, pos: s.pos, codigo: s.codigo,
        flechas: Array.isArray(s.flechas) ? s.flechas.slice() : [],
        act: s.act, mark: s.mark, rival: s.rival, x: s.x, y: s.y,
      };
    }),
    bandasBase: m.slots && m.slots.bandasBase ? Object.assign({}, m.slots.bandasBase) : null,
    bandasVivas: m.slots && m.slots.bandasVivas ? Object.assign({}, m.slots.bandasVivas) : null,
    cab: m.cab ? {
      botones: Array.isArray(m.cab.botones) ? m.cab.botones.slice() : [],
      modo: m.cab.modo,
      lanzadores: Object.assign({}, m.cab.lanzadores || {}),
      capitan: m.cab.capitan,
    } : null,
    aj: m.aj ? Object.assign({}, m.aj) : null,
    cola: Array.isArray(m.cola) ? m.cola.map(function(q){ return Object.assign({}, q); }) : [],
    cambiosRestantes: m.cambiosRestantes,
  };
}
function restaurarEditable(m, snap){
  if (!m || !snap) return false;
  if (Array.isArray(snap.orden)) m.orden = snap.orden.slice();
  if (Array.isArray(m.slots) && Array.isArray(snap.slots)){
    snap.slots.forEach(function(v, i){
      const s = m.slots[i];
      if (!s) return;
      s.prof = v.prof; s.lat = v.lat; s.pos = v.pos;
      if (v.codigo !== undefined) s.codigo = v.codigo;
      s.flechas = Array.isArray(v.flechas) ? v.flechas.slice() : [];
      s.act = v.act; s.mark = v.mark; s.rival = v.rival; s.x = v.x; s.y = v.y;
    });
    if (snap.bandasBase) m.slots.bandasBase = Object.assign({}, snap.bandasBase);
    if (snap.bandasVivas) m.slots.bandasVivas = Object.assign({}, snap.bandasVivas);
  }
  if (m.cab && snap.cab){
    m.cab.botones = Array.isArray(snap.cab.botones) ? snap.cab.botones.slice() : m.cab.botones;
    m.cab.modo = snap.cab.modo;
    m.cab.lanzadores = Object.assign({}, snap.cab.lanzadores);
    m.cab.capitan = snap.cab.capitan;
  }
  if (m.aj && snap.aj) m.aj = Object.assign({}, snap.aj);
  m.cola = Array.isArray(snap.cola) ? snap.cola.map(function(q){ return Object.assign({}, q); }) : [];
  m.cambiosRestantes = snap.cambiosRestantes;
  return true;
}
function capturarCambiosBase(){
  if (D.order.length || D.sent.length) return;
  D.cambiosBase = { modelo: instantaneaEditable(D.mio), modoAutoPrevio: D.modoAutoPrevio };
}
function cancelarCambiosPendientes(){
  if (bloqueadoPorPedido()) return false;
  if (!D.order.length && !D.sent.length) return false;
  const base = D.cambiosBase;
  if (base && base.modelo && D.mio) restaurarEditable(D.mio, base.modelo);
  else {
    for (let i = D.order.length - 1; i >= 0; i--){
      const it = D.order[i];
      if (it && typeof it.undo === 'function'){ try { it.undo(); } catch(e){} }
    }
    for (let i = D.sent.length - 1; i >= 0; i--){
      const it = D.sent[i];
      if (it && typeof it.undo === 'function'){ try { it.undo(); } catch(e){} }
    }
  }
  D.order = []; D.sent = [];
  D.modoAutoPrevio = base ? base.modoAutoPrevio : null;
  D.flechaMarca = null; D.prev = null; D.esqSel = null; D.varSel = null; D.msg = null; D.autoPausa = false;
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente(D.mio);
  guardarBorradorDefecto();
  return true;
}
function resetPanelEstadoFormacion(){
  D.menu = null; D.indSlot = null; D.menuNivel = null;
  D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
  D.esqSel = null; D.varSel = null; D.prev = null;
  D.flechaMarca = null; D.modoIntercambio = null; D.modoCambio = null;
  D.capa = 'estado'; D.auto = null; D.lanzadorDetalle = null; D.rivalAbierta = false;
  D.pedidoAbierto = false; D.enviadoAbierto = false; D.autoPausa = false;
  D.lado = 'local'; D.ladoMio = 'local';
}
async function aplicarVarianteModeloProgramado(m, op){
  const cat = await cargarVariantes();
  const esqNom = String(op && op.esquema != null ? op.esquema : '').trim().toUpperCase();
  const varNom = String(op && op.variante != null ? op.variante : '').trim().toUpperCase();
  let variante = null;
  ((cat && cat.esquemas) || []).forEach(function(e){
    if (variante || String(e && e.nombre || '').trim().toUpperCase() !== esqNom) return;
    ((e && e.variantes) || []).forEach(function(v){
      if (!variante && String(v && v.nombre || '').trim().toUpperCase() === varNom) variante = v;
    });
  });
  if (!variante) return;
  const resultado = resultadoVariante(m, variante, cat && cat.reglaActitud, false);
  (variante.puestos || []).forEach(function(p, i){
    const s = m.slots && m.slots[i];
    const r = resultado[i];
    if (!s || !r) return;
    s.prof = r.prof; s.lat = r.lat; s.pos = r.pos || s.pos; s.x = r.x; s.y = r.y;
    if (i > 0){ s.flechas = r.flechas.slice(); s.act = r.act; }
  });
  const u = util();
  if (u && typeof u.fijarBandasBase === 'function') u.fijarBandasBase(m.slots);
}
/* Aplica la cola de ops acumuladas de un pedido programado sobre una copia
   limpia del modelo por defecto. Las ops posteriores del mismo campo pisan a
   las anteriores en el mismo orden en que las aplicaría el puente. */
async function aplicarOpsModeloProgramado(m, ops){
  if (!m || !Array.isArray(ops)) return;
  for (let idx = 0; idx < ops.length; idx++){
    const op = ops[idx];
    if (!op || typeof op !== 'object') continue;
    const tipo = String(op.op || '');
    if (tipo === 'mover'){
      const c = num(op.casilla);
      const s = (c != null && c >= 0 && c <= 10 && m.slots) ? m.slots[c] : null;
      if (!s) continue;
      if (num(op.prof) != null) s.prof = num(op.prof);
      if (c === 0) s.lat = null;
      else if (num(op.lat) != null) s.lat = num(op.lat);
      if (typeof op.pos === 'string' && op.pos) s.pos = op.pos;
      s.x = s.prof;
      s.y = (c === 0 || s.lat == null) ? 24 : filaLateral(s.lat);
      continue;
    }
    if (tipo === 'intercambiar'){
      const a = num(op.casillaA), b = num(op.casillaB);
      if (a == null || b == null || !Array.isArray(m.orden)) continue;
      if (a < 0 || a >= m.orden.length || b < 0 || b >= m.orden.length) continue;
      const t = m.orden[a]; m.orden[a] = m.orden[b]; m.orden[b] = t;
      continue;
    }
    if (tipo === 'cambio'){
      const entra = num(op.entra), sale = num(op.sale);
      if (entra == null || sale == null || !Array.isArray(m.orden)) continue;
      const ca = m.orden.indexOf(entra), cb = m.orden.indexOf(sale);
      if (ca >= 0 && cb >= 0){
        m.orden[ca] = sale; m.orden[cb] = entra;
        if (m.cab && m.cab.lanzadores){
          Object.keys(m.cab.lanzadores).forEach(function(k){
            if (m.cab.lanzadores[k] === sale) m.cab.lanzadores[k] = entra;
          });
          if (m.cab.capitan === sale) m.cab.capitan = entra;
        }
      }
      continue;
    }
    if (tipo === 'variante'){
      await aplicarVarianteModeloProgramado(m, op);
      continue;
    }
    if (tipo !== 'campo') continue;
    const nombre = String(op.nombre || '');
    const valor = num(op.valor);
    if (!nombre || valor == null) continue;
    const c = num(op.casilla);
    const s = (c != null && c >= 0 && c <= 10 && m.slots) ? m.slots[c] : null;
    if (nombre === 'profundidad'){
      if (!s) continue;
      s.prof = valor; s.x = valor;
    } else if (nombre === 'lateral'){
      if (!s) continue;
      s.lat = valor;
      if (c > 0) s.y = filaLateral(valor);
    } else if (nombre === 'posicion'){
      if (!s) continue;
      s.codigo = valor;
      if (CODIGO_SIGLA[valor]) s.pos = CODIGO_SIGLA[valor];
    } else if (nombre === 'flechasAtaque'){
      if (!s) continue;
      const dir = FLECHAS[num(op.indice)];
      if (!dir) continue;
      const activas = (Array.isArray(s.flechas) ? s.flechas : []).slice();
      const k = activas.indexOf(dir);
      if (valor && k < 0) activas.push(dir);
      else if (!valor && k >= 0) activas.splice(k, 1);
      s.flechas = FLECHAS.filter(function(f){ return activas.indexOf(f) >= 0; });
    } else if (nombre === 'actitudDefensiva'){
      if (s) s.act = valor;
    } else if (nombre === 'marcaje'){
      if (s) s.mark = valor;
    } else if (nombre === 'rivalMarcado'){
      if (s) s.rival = valor === 255 ? null : valor;
    } else if (nombre === 'libero'){
      if (!m.aj) m.aj = {};
      m.aj.libero = valor;
    } else if (nombre === 'modoEstrategia'){
      if (!m.aj) m.aj = {};
      m.aj.modo = valor;
      if (m.cab) m.cab.modo = valor;
    } else if (nombre === 'estrategiaBoton'){
      if (!m.cab) m.cab = { botones: [0, 0, 0, 0], modo: 0, lanzadores: {}, capitan: null };
      if (!Array.isArray(m.cab.botones)) m.cab.botones = [0, 0, 0, 0];
      const k = entero(num(op.indice), 0, 3);
      if (k != null) m.cab.botones[k] = valor;
    } else {
      const ajuste = AJUSTES.find(function(a){ return a[1] === nombre; });
      if (ajuste){
        if (!m.aj) m.aj = {};
        m.aj[ajuste[0]] = valor;
        continue;
      }
      const lanz = LANZADORES.find(function(l){ return l[1] === nombre; });
      if (lanz){
        if (!m.cab) m.cab = { botones: [0, 0, 0, 0], modo: 0, lanzadores: {}, capitan: null };
        if (!m.cab.lanzadores) m.cab.lanzadores = {};
        m.cab.lanzadores[lanz[0]] = valor;
        if (lanz[0] === 'cap') m.cab.capitan = valor;
      }
    }
  }
}
function entero(v, min, max){
  const n = num(v);
  return (n != null && Math.round(n) === n && n >= min && n <= max) ? n : null;
}
async function sincronizarModeloProgramado(doc, opciones){
  const forzar = !!(opciones && opciones.forzar);
  if (!esProgramado()) return false;
  const huella = pedidosProgramadosHuella(doc);
  if (!forzar && huella === D.progAplicado) return false;
  const estado = doc ? String(doc.estado || '') : '';
  const cancelado = estado === 'cancelado';
  if (!forzar && !cancelado && (D.order.length || D.sent.length)) return false;
  if (!D.progModeloBase) return false;
  const seq = ++_progSyncSeq;
  const m = clonarModeloBase(D.progModeloBase);
  if (doc && !cancelado && Array.isArray(doc.ops)){
    try { await aplicarOpsModeloProgramado(m, doc.ops); }
    catch(e){ console.warn('[formacion-vivo] aplicar programado:', e && e.message ? e.message : e); }
  }
  if (seq !== _progSyncSeq || !D.abierto || !esProgramado()) return false;
  D.order = []; D.sent = []; D.salidos = []; D.msg = null;
  D.autoPausa = false; D.modoAutoPrevio = null;
  D.equipos = { local: m };
  D.mio = m;
  D.lado = 'local'; D.ladoMio = 'local';
  D.progAplicado = huella;
  if (cancelado) resetPanelEstadoFormacion();
  D.cambiosBase = { modelo: instantaneaEditable(m), modoAutoPrevio: null };
  pintar();
  return true;
}
/* Con el partido ya en vivo no se edita ni se cancela la programación: el
   pedido queda esperando la confirmación del admin. */
function enVivoAhora(){
  try {
    if (typeof estadoBotonAhora === 'function') return !!estadoBotonAhora().conectado;
  } catch(e){}
  return false;
}
async function fvCancelarProgramacion(){
  const api = pedidosApi();
  const p = D.pedidoProgramado;
  const teamId = teamIdProgramacion();
  const matchId = matchIdProgramacion();
  if (!api || !api.programados || !p || !teamId || !matchId || enVivoAhora()) return;
  try {
    await api.programados.cancelar(matchId, teamId);
    const cancelado = Object.assign({}, p, { estado: 'cancelado' });
    D.pedidoProgramado = cancelado;
    D.enviadoAbierto = false;
    if (esProgramado()) await sincronizarModeloProgramado(cancelado, { forzar: true });
    resetPanelEstadoFormacion();
    D.msg = { t: 'Programación cancelada. Puedes volver a programar.', w: false };
  } catch(e){
    msg((e && e.message) || 'No se pudo cancelar la programación.', true);
  }
  pintar();
}
async function enviarProgramado(){
  const api = pedidosApi();
  const ses = sesionActual();
  if (!api || !api.programados){ msg('Los pedidos programados no están disponibles en esta página.', true); pintar(); return; }
  if (D.aplicando) return;
  if (!D.order.length) return;
  if (!puedeEditar()){ msg('Solo lectura: este partido no es de tu equipo.', true); pintar(); return; }
  if (!D.siguientePartido || !D.siguientePartido.match || rivalIdProgramacion() == null){
    msg('No hay un próximo partido para programar.', true); pintar(); return;
  }
  const teamId = teamIdProgramacion();
  const matchId = matchIdProgramacion();
  if (!ses.uid || !teamId || !matchId){
    msg('Inicia sesión con tu cuenta de presidente para programar la formación.', true);
    pintar(); return;
  }
  const items = itemsUnicos(D.order.slice());
  const opsNuevas = opsDe(items);
  if (!opsNuevas.length){ msg('Esos cambios todavía no se pueden escribir en el juego.', true); pintar(); return; }
  const resumenNuevo = items.slice(0, 60).map(function(it){ return String(it.txt || 'Cambio').slice(0, 200); });
  const p = D.pedidoProgramado;
  const acumula = !!(p && (p.estado === 'programado' || p.estado === 'error' || p.estado === 'rechazado'));
  const base = (acumula && p.base) ? p.base : api.firmaPlantilla(plantillaPropiaActual());
  if (!base){ msg('No se pudo leer la plantilla publicada de tu equipo.', true); pintar(); return; }
  let ops = opsNuevas;
  let resumen = resumenNuevo;
  let salieron = [];
  const vistos = new Set();
  const sumarSalieron = function(v){
    const n = num(v);
    if (n != null && !vistos.has(n)){ vistos.add(n); salieron.push(n); }
  };
  if (acumula){
    ops = (Array.isArray(p.ops) ? p.ops : []).concat(opsNuevas);
    resumen = (Array.isArray(p.resumen) ? p.resumen : []).concat(resumenNuevo);
    (Array.isArray(p.salieron) ? p.salieron : []).forEach(sumarSalieron);
  }
  (Array.isArray(D.salidos) ? D.salidos : []).forEach(sumarSalieron);
  let doc;
  try {
    doc = api.programados.armar({
      uid: ses.uid, teamId: teamId, matchId: matchId, rivalId: rivalIdProgramacion(),
      ops: ops, salieron: salieron, resumen: resumen, base: base,
    });
  } catch(e){
    msg((e && e.message) || 'No se pudo armar el pedido programado.', true);
    pintar();
    return;
  }
  D.aplicando = true; D.msg = null;
  pintar();
  try {
    const id = await api.programados.guardar(doc);
    D.pedidoProgramado = Object.assign({}, doc, { _id: id, estado: 'programado' });
    D.progAplicado = pedidosProgramadosHuella(D.pedidoProgramado);
    D.order = []; D.sent = []; D.salidos = [];
    D.aplicando = false;
    msg('Formación programada para el partido vs ' + (D.nombreRival || 'Rival') + '.');
    pintar();
  } catch(e){
    D.aplicando = false;
    msg((e && e.message) || 'No se pudo programar la formación.', true);
    pintar();
  }
}
/* Mientras hay un pedido pendiente la cola queda bloqueada: solo se puede
   cancelar (nada de agregar, deshacer ni volver a enviar). */
function esperandoPedido(){
  if (esDefecto() || !D.pedido || D.pedido.estado !== 'pendiente') return false;
  const api = pedidosApi();
  return !(api && api.haVencido(D.pedido));
}
function bloqueadoPorPedido(){ return esperandoPedido(); }
function estadoPedido(){
  const p = D.pedido;
  if (!p) return null;
  const api = pedidosApi();
  let estado = p.estado || 'pendiente';
  if (estado === 'pendiente' && api && api.haVencido(p)) estado = 'vencido';
  return { estado: estado, texto: api ? api.estadoTexto(estado) : estado, resultado: p.resultado || '' };
}
function restanteTexto(p){
  const api = pedidosApi();
  let ms = api ? api.restanteMs(p) : null;
  if (ms === null && p && p.localEn && api) ms = Math.max(0, Number(p.localEn) + api.VENCE_MS - Date.now());
  if (ms === null) return '';
  const s = Math.ceil(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function horaDe(v){
  let ms = 0;
  if (v && typeof v.toMillis === 'function') ms = v.toMillis();
  else if (typeof v === 'number') ms = v;
  else ms = Date.parse(String(v == null ? '' : v));
  if (!isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function nombreEquipoDe(teamId){
  const id = String(teamId == null ? '' : teamId);
  const lista = Array.isArray(D.equiposTsc) ? D.equiposTsc : [];
  const t = lista.filter(function(x){ return x && String(x.id) === id; })[0];
  return (t && t.name) ? String(t.name) : ('Equipo #' + (id || '—'));
}
/* Lectura de respaldo si el puente todavía no devolvió la cruda. */
function lecturaLocal(){
  const lados = Object.keys(D.equipos || {});
  if (!lados.length) return null;
  return { equipos: lados.map(function(l){
    const m = D.equipos[l];
    return { lado: l, ids: m.ids, orden: m.orden, slots: m.slots.slice(0, 11) };
  }) };
}
function avisarPedido(txt){
  try {
    if (typeof window.showToast === 'function'){ window.showToast(txt); return; }
    if (typeof window.showMiniToast === 'function'){ window.showMiniToast(txt); return; }
  } catch(e){ /* sin toasts en esta página */ }
}
function pararTickPedido(){ if (_pedidoTick){ clearInterval(_pedidoTick); _pedidoTick = 0; } }
function iniciarTickPedido(){
  pararTickPedido();
  if (esDefecto() || !D.pedido || D.pedido.estado !== 'pendiente') return;
  _pedidoTick = setInterval(function(){
    if (!D.abierto || !D.pedido || D.pedido.estado !== 'pendiente'){ pararTickPedido(); return; }
    const api = pedidosApi();
    if (api && api.haVencido(D.pedido)){ pararTickPedido(); pintar(); return; }
    const resta = D.host ? D.host.querySelectorAll('[data-pv-resta]') : [];
    const txt = restanteTexto(D.pedido);
    Array.prototype.forEach.call(resta, function(el){ el.textContent = txt; });
  }, 1000);
}
/* Estado en vivo del pedido propio, en la línea de la cola. */
function pedidoEstadoHTML(){
  const e = estadoPedido();
  if (!e) return '';
  const clase = e.estado === 'enviado' ? 'ok' : (e.estado === 'pendiente' ? 'wait' : 'bad');
  let txt = esc(e.texto);
  if (e.estado === 'error') txt += ': ' + esc(String(e.resultado || 'sin detalle'));
  else if (e.estado === 'rechazado' && e.resultado) txt += ': ' + esc(String(e.resultado));
  const resta = e.estado === 'pendiente'
    ? ' <b class="fv-pedido-resta" data-pv-resta>' + esc(restanteTexto(D.pedido)) + '</b>'
    : '';
  const cancelar = (e.estado === 'pendiente' && sesionActual().presidente)
    ? '<button type="button" class="fv-x" data-onclick="fvCancelarPedido()">Cancelar</button>'
    : '';
  return '<span class="fv-pedido-estado ' + clase + '" role="status" aria-live="polite">' + txt + resta + cancelar + '</span>';
}
/* R8: resumen de un pedido con las siglas de posición pintadas con el color de
   su línea (tokens --fv-sig-*). Todo lo demás va escapado. */
function resumenCambioHTML(t){
  const texto = String(t == null ? '' : t);
  const re = /(^|[^A-Za-z0-9])(PT|LIB|CT|DI|DD|DLI|DLD|CCD|CIZ|CDR|CC|MP|EI|ED|SD|DC|CA|VOL|EX)(?=$|[^A-Za-z0-9])/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(texto))){
    const ini = m.index + m[1].length;
    const sigla = m[2];
    out += esc(texto.slice(last, ini));
    const linea = SIGLA_LINEA[sigla] || 'mid';
    out += '<span class="fv-sigla-linea ep-line-' + linea + ' fv-cambio-sigla">' + esc(sigla) + '</span>';
    last = ini + sigla.length;
  }
  out += esc(texto.slice(last));
  return out;
}
/* ---------- cola del admin: pedidos programados activos (FV48) ---------- */
let _nombresMapa = null;
let _nombresMapaRef = null;
function nombresJugadoresMapa(){
  if (_nombresMapa && _nombresMapaRef === D.plantillasPublicadas) return _nombresMapa;
  const m = {};
  (D.plantillasPublicadas || []).forEach(function(item){
    const data = item && item.data ? item.data : item;
    if (!data || !Array.isArray(data.jugadores)) return;
    data.jugadores.forEach(function(j){
      const r = reg(j && j.id);
      if (r != null && j && j.name) m[r] = String(j.name);
    });
  });
  _nombresMapa = m;
  _nombresMapaRef = D.plantillasPublicadas;
  return m;
}
function lecturaConNombres(lectura){
  if (!lectura) return lectura;
  return Object.assign({}, lectura, { nombres: nombresJugadoresMapa() });
}
function equipoTscDeLectura(eq){
  if (!eq || typeof PES5_PLANTILLA === 'undefined' || !PES5_PLANTILLA
      || typeof PES5_PLANTILLA.resolverPlantillaRival !== 'function') return null;
  try {
    const r = PES5_PLANTILLA.resolverPlantillaRival(eq, D.equiposTsc, D.plantillasPublicadas);
    if (r && r.teamId != null) return { teamId: String(r.teamId), team: r.team || null };
  } catch(e){}
  return null;
}
function ladoDeEquipoEnLectura(lectura, teamId){
  if (!lectura || teamId == null) return null;
  const eqs = Array.isArray(lectura.equipos) ? lectura.equipos : (Array.isArray(lectura) ? lectura : []);
  const lados = ['local', 'visitante'];
  for (let i = 0; i < lados.length; i++){
    const side = lados[i];
    let eq = eqs.filter(function(e){ return e && String(e.lado || '').toLowerCase() === side; })[0];
    if (!eq && eqs.length === 1 && !eqs[0].lado) eq = eqs[0];
    if (!eq) continue;
    const r = equipoTscDeLectura(eq);
    if (r && r.teamId === String(teamId)) return side;
  }
  return null;
}
function pararProgramadosAdmin(){
  _progAdminSeq++;
  if (_progAdminStop){ try { _progAdminStop(); } catch(e){} _progAdminStop = null; }
  _progAdminClave = null;
  if (Array.isArray(D.programadosAdmin) && D.programadosAdmin.length) D.programadosAdmin = [];
  else D.programadosAdmin = [];
}
async function actualizarProgramadosAdmin(){
  if (!esAdmin() || esBaseDefecto()) return;
  const seq = ++_progAdminSeq;
  const lectura = D.lectura;
  if (!lectura || !Array.isArray(lectura.equipos) || !lectura.equipos.length){
    if (_progAdminStop){ try { _progAdminStop(); } catch(e){} _progAdminStop = null; }
    _progAdminClave = null;
    if (D.programadosAdmin && D.programadosAdmin.length){ D.programadosAdmin = []; if (D.abierto) pintar(); }
    return;
  }
  let matches = [];
  try { matches = await partidosTemporadaActiva(); } catch(e){ matches = []; }
  if (seq !== _progAdminSeq || !D.abierto || esBaseDefecto() || !esAdmin()) return;
  const mapa = {};
  ['local', 'visitante'].forEach(function(side){
    const eq = lectura.equipos.filter(function(e){ return e && String(e.lado || '').toLowerCase() === side; })[0];
    if (!eq) return;
    const r = equipoTscDeLectura(eq);
    if (r) mapa[side] = r;
  });
  const conds = [];
  ['local', 'visitante'].forEach(function(side){
    const otro = side === 'local' ? 'visitante' : 'local';
    if (!mapa[side] || !mapa[otro]) return;
    const next = proximoPartidoEquipo(mapa[side].teamId, matches);
    if (!next || next.rivalId == null) return;
    if (String(next.rivalId) !== String(mapa[otro].teamId)) return;
    conds.push({ teamId: mapa[side].teamId, matchId: String(next.match.id), rivalId: String(next.rivalId), lado: side });
  });
  const teamIds = Array.from(new Set(conds.map(function(c){ return c.teamId; })));
  const clave = JSON.stringify(conds.map(function(c){
    return [c.lado, c.teamId, c.matchId, c.rivalId];
  }).sort());
  if (clave === _progAdminClave && (_progAdminStop || !teamIds.length)) return;
  if (_progAdminStop){ try { _progAdminStop(); } catch(e){} _progAdminStop = null; }
  _progAdminClave = clave;
  D.programadosAdmin = [];
  const api = pedidosApi();
  if (!teamIds.length || !api || !api.programados || typeof api.programados.suscribirActivos !== 'function'){
    if (D.abierto) pintar();
    return;
  }
  _progAdminStop = api.programados.suscribirActivos(teamIds, function(lista){
    const filtrados = (lista || []).filter(function(p){
      return conds.some(function(c){
        return String(p.teamId) === c.teamId && String(p.matchId) === c.matchId && String(p.rivalId) === c.rivalId;
      });
    });
    D.programadosAdmin = filtrados;
    if (D.abierto && esAdmin() && !esBaseDefecto()) pintar();
  });
}
/* Etiqueta legible de una op programada con las mismas palabras que ve el
   presidente (nunca nombres crudos de campo ni valores numéricos). */
function etiquetaProgramadaDe(op){
  if (!op || typeof op !== 'object') return 'Cambio';
  if (op.op === 'mover') return 'Posición';
  if (op.op === 'intercambiar') return 'Intercambio de posición';
  if (op.op === 'cambio') return 'Cambio';
  if (op.op === 'variante'){
    const partes = ['Esquema'];
    if (op.esquema) partes.push(String(op.esquema));
    if (op.variante) partes.push(String(op.variante));
    return partes.join(' ');
  }
  if (op.op === 'campo'){
    const nombre = String(op.nombre || '');
    const ajuste = AJUSTES.find(function(a){ return a[1] === nombre; });
    if (ajuste){
      const valor = ajuste[3][Number(op.valor)];
      return ajuste[2] + (valor != null ? ' ' + valor : '');
    }
    if (nombre === 'libero') return Number(op.valor) === 255 ? 'Sin líbero' : 'Líbero';
    if (nombre === 'modoEstrategia') return 'Estrategia';
    if (nombre === 'estrategiaBoton'){
      const k = Number(op.indice);
      const nom = ESTRATEGIAS[Number(op.valor)];
      return 'Estrategia del botón ' + (Number.isInteger(k) ? String(k + 1) : '') + (nom ? ': ' + nom : '');
    }
    const lanz = LANZADORES.find(function(l){ return l[1] === nombre; });
    if (lanz) return lanz[2];
    if (nombre === 'profundidad') return 'Profundidad';
    if (nombre === 'lateral') return 'Lateral';
    if (nombre === 'posicion') return 'Posición';
    if (nombre === 'flechasAtaque') return 'Actitud atacante';
    if (nombre === 'actitudDefensiva'){
      const v = ACTITUD[Number(op.valor)];
      return 'Actitud defensiva' + (v ? ' ' + v : '');
    }
    if (nombre === 'marcaje'){
      const v = MARCAJE[Number(op.valor)];
      return 'Marcaje' + (v ? ' ' + v : '');
    }
    if (nombre === 'rivalMarcado') return Number(op.valor) === 255 ? 'Sin marca fija' : 'Marca a rival';
  }
  return 'Cambio';
}
/* El resumen guardado trae los nombres de jugador que la op sola no tiene
   (posiciones, cambios, lanzadores, actitudes…). Se usa una sola vez por
   línea y solo para ops que no traen ya su texto completo. */
function buscarResumenProgramado(op, etiqueta, resumen, usados){
  const e = String(etiqueta || '').toLowerCase();
  for (let i = 0; i < resumen.length; i++){
    if (usados[i]) continue;
    const l = String(resumen[i] == null ? '' : resumen[i]).toLowerCase();
    let si = false;
    if (op && op.op === 'mover') si = l.indexOf('posición:') === 0 || l.indexOf('posición ') === 0;
    else if (op && op.op === 'intercambiar') si = l.indexOf('intercambio de posición') === 0;
    else if (op && op.op === 'cambio') si = l.indexOf('cambio:') === 0 || l.indexOf('sustitución:') === 0;
    else if (op && op.op === 'campo'){
      const n = String(op.nombre || '');
      if (n === 'flechasAtaque') si = l.indexOf('actitud atacante') >= 0;
      else if (n === 'marcaje') si = l.indexOf('marcaje') >= 0;
      else if (n === 'rivalMarcado') si = l.indexOf('marca a') >= 0 || l.indexOf('sin marca fija') >= 0;
      else if (n === 'actitudDefensiva') si = l.indexOf('actitud defensiva') >= 0;
      else if (n === 'profundidad' || n === 'lateral' || n === 'posicion') si = l.indexOf('config. rápida') === 0;
    }
    if (!si && e) si = l.indexOf(e + ':') === 0 || l.indexOf(e + ' ') === 0 || l === e;
    if (!si) continue;
    usados[i] = true;
    return String(resumen[i]).trim().replace(/^([^:]{1,48}):\s*/, '$1 ');
  }
  return null;
}
function textoProgramadoLegible(op, saltado, resumen, usados){
  const etiqueta = etiquetaProgramadaDe(op);
  if (saltado || !op) return etiqueta;
  if (op.op === 'variante') return etiqueta;
  if (op.op === 'campo'){
    const n = String(op.nombre || '');
    if (AJUSTES.some(function(a){ return a[1] === n; })) return etiqueta;
    if (n === 'estrategiaBoton') return etiqueta;
  }
  return buscarResumenProgramado(op, etiqueta, resumen, usados) || etiqueta;
}
function validacionProgramadoAdminHTML(p, api, lectura, lado){
  let val = null;
  if (api && api.programados && typeof api.programados.validar === 'function' && lectura && lado){
    try { val = api.programados.validar(p, lecturaConNombres(lectura), lado); } catch(e){ val = null; }
  }
  const resumen = Array.isArray(p.resumen) ? p.resumen : [];
  if (!val){
    return '<p class="fv-hint">No hay lectura actual para validar; se valida al aprobar.</p>'
      + (resumen.length
        ? '<ul class="fv-ol fv-ol-compacta fv-pedidos-cambios abierto">' + resumen.map(function(t){
          return '<li><span>' + resumenCambioHTML(t) + '</span></li>';
        }).join('') + '</ul>'
        : '');
  }
  const total = Array.isArray(p.ops) ? p.ops.length : 0;
  const usados = [];
  const entra = (val.aplicables || []).map(function(o){
    return '<li><span>Entra: ' + esc(textoProgramadoLegible(o, false, resumen, usados)) + '</span></li>';
  }).join('');
  const salta = (val.saltados || []).map(function(s){
    return '<li><span>Se salta: ' + esc(textoProgramadoLegible(s.op, true, resumen, usados)) + ' (' + esc(s.motivo) + ')</span></li>';
  }).join('');
  const avisos = (val.avisos || []).map(function(a){
    return '<li><span>' + esc(a) + '</span></li>';
  }).join('');
  return '<div class="fv-pedido-admin-validacion">'
    + '<p class="fv-pedido-admin-resumen">Entran ' + (val.aplicables || []).length + ' de ' + total
      + (total === 1 ? ' cambio.' : ' cambios.') + '</p>'
    + ((entra || salta || avisos)
      ? '<ul class="fv-ol fv-ol-compacta fv-pedidos-cambios abierto">' + entra + salta + avisos + '</ul>'
      : '')
    + '</div>';
}
function pedidosAdminHTML(){
  if (esDefecto() || !esAdmin()) return '';
  const lista = D.pedidosAdmin || [];
  const prog = D.programadosAdmin || [];
  const total = lista.length + prog.length;
  const aviso = D.pedidoMsg
    ? '<span class="fv-msg' + (D.pedidoMsg.w ? ' wait' : '') + '" role="status">' + esc(D.pedidoMsg.t) + '</span>'
    : '';
  if (!total) {
    return aviso
      ? '<section class="fv-card fv-pedidos-admin" aria-live="polite">' + aviso + '</section>'
      : '';
  }
  const api = pedidosApi();
  const filas = lista.map(function(p){
    const id = String(p._id || '');
    const vencido = !!(api && api.haVencido(p));
    const resumen = Array.isArray(p.resumen) ? p.resumen : [];
    const n = resumen.length || (Array.isArray(p.ops) ? p.ops.length : 0);
    const abierto = D.pedidoVer === id;
    const detalle = '<ul class="fv-ol fv-ol-compacta fv-pedidos-cambios' + (abierto ? ' abierto' : '') + '">' + (resumen.length
      ? resumen.map(function(t){ return '<li><span>' + resumenCambioHTML(t) + '</span></li>'; }).join('')
      : '<li><span>El pedido no trae el resumen de los cambios.</span></li>') + '</ul>';
    const avisoVencido = vencido
      ? '<p class="fv-pedido-admin-aviso" role="status">' + ICONO.alerta + 'Vencido: ya no se puede enviar. Pídele al presidente que lo envíe de nuevo.</p>'
      : '';
    return '<div class="fv-pedido-admin' + (vencido ? ' vencido' : '') + (abierto ? ' abierto' : '') + '">'
      + '<div class="fv-pedido-admin-cab">'
        + '<b class="fv-pedido-admin-eq">' + esc(nombreEquipoDe(p.teamId)) + '</b>'
        + '<span class="fv-pedido-admin-hora">' + esc(horaDe(p.creadoEn)) + ' · ' + n + (n === 1 ? ' cambio' : ' cambios') + '</span>'
        + '<span class="fv-pedido-resta">' + esc(vencido ? 'Vencido' : restanteTexto(p)) + '</span>'
      + '</div>'
      + avisoVencido + detalle
      + '<div class="fv-acts fv-pedido-admin-acciones">'
        + '<button type="button" class="ep-btn" data-onclick="fvRechazarPedido(this)" data-p="' + escA(id) + '"' + (D.pedidoAplicando ? ' disabled' : '') + '>Rechazar</button>'
        + '<button type="button" class="ep-btn" data-onclick="fvVerPedido(this)" data-p="' + escA(id) + '" aria-expanded="' + abierto + '">Ver cambios</button>'
        + '<button type="button" class="ep-btn primary" data-onclick="fvAprobarPedido(this)" data-p="' + escA(id) + '"' + ((vencido || D.pedidoAplicando) ? ' disabled' : '') + '>'
        + (D.pedidoAplicando === id ? 'Enviando…' : 'Enviar al juego') + '</button>'
      + '</div>'
    + '</div>';
  }).join('');
  const filasProg = prog.map(function(p){
    const id = String(p._id || '');
    const resumen = Array.isArray(p.resumen) ? p.resumen : [];
    const n = resumen.length || (Array.isArray(p.ops) ? p.ops.length : 0);
    const abierto = D.pedidoVer === id;
    const lado = ladoDeEquipoEnLectura(D.lectura, p.teamId);
    return '<div class="fv-pedido-admin fv-pedido-admin-prog' + (abierto ? ' abierto' : '') + '">'
      + '<div class="fv-pedido-admin-cab">'
        + '<span class="fv-chip fv-chip-programado">PROGRAMADO</span>'
        + '<b class="fv-pedido-admin-eq">' + esc(nombreEquipoDe(p.teamId)) + '</b>'
        + '<span class="fv-pedido-admin-hora">' + esc(horaDe(p.creadoEn)) + ' · ' + n + (n === 1 ? ' cambio' : ' cambios') + '</span>'
      + '</div>'
      + validacionProgramadoAdminHTML(p, api, D.lectura, lado)
      + '<div class="fv-acts fv-pedido-admin-acciones">'
        + '<button type="button" class="ep-btn" data-onclick="fvRechazarPedido(this)" data-p="' + escA(id) + '" data-prog="1"' + (D.pedidoAplicando ? ' disabled' : '') + '>Rechazar</button>'
        + '<button type="button" class="ep-btn" data-onclick="fvVerPedido(this)" data-p="' + escA(id) + '" aria-expanded="' + abierto + '">Ver cambios</button>'
        + '<button type="button" class="ep-btn primary" data-onclick="fvAprobarPedido(this)" data-p="' + escA(id) + '" data-prog="1"' + (D.pedidoAplicando ? ' disabled' : '') + '>'
        + (D.pedidoAplicando === id ? 'Enviando…' : 'Aprobar') + '</button>'
      + '</div>'
    + '</div>';
  }).join('');
  return '<section class="fv-card fv-pedidos-admin" aria-live="polite">'
    + '<h3>Pedidos pendientes <span class="fv-chip wait">' + total + '</span></h3>'
    + '<p class="fv-hint">Un presidente envió cambios. No entran al juego hasta que los envíes.</p>'
    + filas + filasProg + aviso + '</section>';
}
/* Envío del presidente: arma el pedido y espera la aprobación de Luis. */
async function enviarPedido(items){
  const api = pedidosApi();
  const ses = sesionActual();
  if (!api){ msg('Los pedidos en vivo no están disponibles en esta página.', true); pintar(); return; }
  if (!ses.uid || !ses.teamId){ msg('Inicia sesión con tu cuenta de presidente para enviar el pedido.', true); pintar(); return; }
  // FV37: si la lectura quedó aplazada, se relee antes de tomar la firma.
  if (D.releerPendiente){
    try { await leer(true); } catch(e){ msg('No se pudo releer el juego: ' + pistaReconectar() + '.', true); pintar(); return; }
  }
  const lectura = (D.lectura && Array.isArray(D.lectura.equipos)) ? D.lectura : lecturaLocal();
  // FV25: la firma es la publicada junto con la lectura que el presidente vio.
  // FV37: sale de la última lectura (leer() la guarda junto con los equipos).
  const publicada = D.firmasPublicadas ? D.firmasPublicadas[D.ladoMio] : null;
  const base = publicada || api.firmaBase(lectura, D.ladoMio);
  if (!base){ msg('No se pudo leer la alineación del juego: ' + pistaReconectar() + '.', true); pintar(); return; }
  const unicos = itemsUnicos(items);
  const ops = opsDe(unicos);
  if (!ops.length){ msg('Esos cambios todavía no se pueden escribir en el juego.', true); pintar(); return; }
  const resumen = unicos.slice(0, 60).map(function(it){ return String(it.txt || 'Cambio').slice(0, 200); });
  let doc;
  try {
    doc = api.armar({ uid: ses.uid, teamId: ses.teamId, lado: D.ladoMio, ops: ops, salieron: D.salidos, resumen: resumen, base: base });
  } catch(e){
    msg((e && e.message) || 'No se pudo armar el pedido.', true);
    pintar();
    return;
  }
  D.aplicando = true; D.msg = null;
  pintar();
  try {
    const id = await api.enviar(doc);
    D.pedido = Object.assign({}, doc, { _id: id, estado: 'pendiente', localEn: Date.now() });
    D.order = []; D.sent = [];
    D.aplicando = false;
    // FV52: la ventana sigue abierta en el mismo submenú y avisa que el pedido se envió.
    D.msg = { t: 'Pedido enviado a Luis. Esperando su aprobación.', w: false };
    iniciarTickPedido();
    pintar();
  } catch(e){
    D.aplicando = false;
    msg((e && e.message) || 'No se pudo enviar el pedido a Luis.', true);
    pintar();
  }
}
async function fvCancelarPedido(){
  const api = pedidosApi();
  if (!api || !D.pedido || D.pedido.estado !== 'pendiente') return;
  try {
    await api.cancelar(D.pedido._id);
    D.pedido = null;
    pararTickPedido();
    releerTrasPedido();   // FV37: el pedido cancelado deja la firma al día
    msg('Pedido cancelado. Puedes seguir armando cambios.');
  } catch(e){
    msg((e && e.message) || 'No se pudo cancelar el pedido.', true);
  }
  pintar();
}
/* FV40: dos huellas coinciden si ningún lado con dato difiere. Sin huella no hay con qué comparar. */
function huellasCoinciden(a, b){
  if (!a || !b) return true;
  return ['local', 'visitante'].every(function(lado){ return !a[lado] || !b[lado] || a[lado] === b[lado]; });
}
let _lecturaPublicarEnVuelo = false;
/* FV40: el admin pide /leer cuando la huella de /estado no coincide con la de la
   lectura que publica. Solo cambia D.lecturaPublicar: el panel del admin (equipos,
   huellaLectura, pedidos) no se toca. Como mucho una petición en vuelo. */
function pedirLecturaPublicar(huella){
  if (_lecturaPublicarEnVuelo || !huella) return Promise.resolve(false);
  const actual = D.lecturaPublicar || D.lecturaCruda;
  if (actual && huellasCoinciden(huella, actual.huella)) return Promise.resolve(false);
  _lecturaPublicarEnVuelo = true;
  return pedirJson('/leer?lado=ambos').then(function(r){
    if (r && r.ok !== false){
      D.lecturaPublicar = r;
      if (typeof observarCapturaAdmin === 'function') observarCapturaAdmin(r.estado || D.estadoCrudo, r);
    }
    return true;
  }, function(){
    return false;   // se reintenta en el próximo sondeo
  }).then(function(ok){
    _lecturaPublicarEnVuelo = false;
    if (ok) publicarVivo();
    return ok;
  });
}
/* FV38: compara la huella de /estado (o la publicada) con la de la lectura
   que muestra el panel. Solo avisa: no relee. No avisa por relecturas propias
   ni mientras se aplica un pedido propio. */
function comprobarHuella(huella){
  if (!huella || !D.huellaLectura || D.aplicando || D.relecturaPropia) return;
  if (D.pedido && D.pedido.estado === 'enviado') return;
  const cambio = ['local', 'visitante'].some(function(lado){
    return !!huella[lado] && !!D.huellaLectura[lado] && huella[lado] !== D.huellaLectura[lado];
  });
  if (cambio && !D.avisoCambio){ D.avisoCambio = true; if (D.abierto) pintar(); }
}
/* FV38: banner rojo ancho sobre la línea de estado. No bloquea la cancha. */
function avisoCambioHTML(){
  if (!D.avisoCambio) return '';
  return '<div class="fv-aviso-cambio" role="alert">'
    + '<span class="fv-aviso-cambio-ico" aria-hidden="true">' + ICONO.alerta + '</span>'
    + '<span class="fv-aviso-cambio-txt">' + (D.esperandoPublicacion ? 'Esperando la alineación nueva de Luis…' : 'Luis cambió la formación en el juego') + '</span>'
    + '<button type="button" class="fv-aviso-cambio-btn" data-onclick="fvRecargarCambio()">' + ICONO.recargar + 'Recargar</button>'
    + '</div>';
}
/* FV38: «Recargar» descarta los cambios pendientes no enviados (D.order; los
   que ya salieron no) y relee el juego. Si la relectura falla, el aviso sigue. */
async function fvRecargarCambio(){
  if (!D.avisoCambio) return;
  D.order = [];
  D.msg = null;
  D.relecturaPropia = true;
  try {
    await leer(true);
    if (usaLecturaPublicada() && !huellasCoinciden(D.huellaLectura, D.estadoCrudo && D.estadoCrudo.huella)){
      // FV40: la publicación de Luis todavía no trae la lectura nueva: se espera sin decir «recargada».
      D.esperandoPublicacion = true;
      D.avisoCambio = true;
      D.releerPendiente = true;
    } else {
      D.esperandoPublicacion = false;
      D.avisoCambio = false;
      msg('Formación recargada desde el juego.');
    }
  } catch(e){
    msg('No se pudo recargar: ' + ((e && e.message) || pistaReconectar()) + '.', true);
  } finally {
    D.relecturaPropia = false;
  }
  pintar();
}
/* FV37: al terminar un pedido (aplicado, rechazado, vencido, con error o
   cancelado) el panel relee el juego: la firma del próximo pedido sale de esa
   lectura. leer(true) no quita los cambios pendientes (D.order / D.sent). Si la
   relectura falla, queda marcada para el sondeo (D.releerPendiente). */
function releerTrasPedido(){
  D.relecturaPropia = true;   // FV38: nuestra relectura no dispara el aviso
  return leer(true).then(function(){
    if (D.abierto) pintar();
  }).catch(function(){ D.releerPendiente = true; }).then(function(){ D.relecturaPropia = false; });
}
/* FV37: el puente rechaza con «La alineación cambió» cuando la firma del pedido
   ya no es la del juego. */
function esCambioDeAlineacion(texto){
  return /alineaci[oó]n cambi/i.test(String(texto || ''));
}
function aplicarPedidoPropio(p){
  const antes = D.pedido && D.pedido.estado;
  const ahora = p.estado;
  D.pedido = p;
  if (ahora === 'pendiente'){ iniciarTickPedido(); if (D.abierto) pintar(); return; }
  pararTickPedido();
  if (ahora === 'enviado' && antes !== 'enviado'){
    D.order = []; D.sent = []; D.salidos = []; D.aplicando = false;
    msg('Luis aprobó el pedido: aplicado en el juego.');
    releerTrasPedido();
  } else if (ahora === 'rechazado'){
    msg('Luis rechazó el pedido. Puedes armar otro.', true);
    releerTrasPedido();
  } else if (ahora === 'vencido'){
    msg('El pedido venció sin aprobarse. Vuelve a enviarlo.', true);
    releerTrasPedido();
  } else if (ahora === 'error'){
    if (esCambioDeAlineacion(p.resultado)){
      // FV37: se relee ya y los cambios pendientes siguen en la lista: basta con Enviar.
      msg('La alineación cambió en el juego: la releí. Revisa tus cambios y pulsa Enviar otra vez.', true);
      releerTrasPedido();
    } else {
      msg('Error: ' + (p.resultado || 'no se pudo aplicar') + '. Vuelve a armar el pedido.', true);
      releerTrasPedido();
    }
  }
  if (D.abierto) pintar();
}
function escucharPedidosPropios(){
  const api = pedidosApi();
  const ses = sesionActual();
  if (!api || _pedidosPropiosStop || !ses.presidente || !ses.uid) return;
  _pedidosPropiosStop = api.suscribirPropios(ses.uid, function(lista){
    if (!D.abierto) return;
    const mio = D.pedido;
    if (mio && mio._id){
      const act = (lista || []).filter(function(p){ return p._id === mio._id; })[0];
      if (act) aplicarPedidoPropio(act);
      return;
    }
    const pend = (lista || []).filter(function(p){ return p.estado === 'pendiente'; }).pop();
    if (pend){ D.pedido = pend; iniciarTickPedido(); pintar(); }
  });
}
function escucharPedidosAdmin(){
  const api = pedidosApi();
  if (!api || _pedidosAdminStop || !esAdmin()) return;
  _pedidosAdminStop = api.suscribirPendientes(function(lista){
    const previos = (D.pedidosAdmin || []).map(function(p){ return p._id; });
    const nuevos = (lista || []).filter(function(p){ return previos.indexOf(p._id) < 0; });
    const inicial = !D.pedidosListo;
    D.pedidosListo = true;
    D.pedidosAdmin = lista || [];
    if (!inicial && nuevos.length && !esDefecto() && !D.inline){
      const nombre = nombreEquipoDe(nuevos[0].teamId);
      avisarPedido('Pedido de ' + nombre + (nuevos.length > 1 ? ' y ' + (nuevos.length - 1) + ' más' : '') + '. Revisa «En vivo».');
    }
    if (D.abierto) pintar();
  });
}
function cerrarPedidos(){
  pararTickPedido();
  if (_pedidosPropiosStop){ try { _pedidosPropiosStop(); } catch(e){} _pedidosPropiosStop = null; }
  if (_pedidosAdminStop){ try { _pedidosAdminStop(); } catch(e){} _pedidosAdminStop = null; }
  pararProgramadoPropio(); pararProgramadosAdmin();
  D.pedidosAdmin = []; D.pedidoVer = null; D.pedidoAplicando = null; D.pedidoMsg = null;
  D.pedidosListo = false;
  D.programadosAdmin = []; D.pedidoProgramado = null;
  D.progAplicado = null; D.progModeloBase = null; D.cambiosBase = null; D.enviadoAbierto = false;
}
function fvVerPedido(el){
  const id = el && el.dataset ? el.dataset.p : '';
  if (!id) return;
  D.pedidoVer = D.pedidoVer === id ? null : id;
  pintar();
}
async function fvAprobarPedido(el){
  const api = pedidosApi();
  const id = el && el.dataset ? el.dataset.p : '';
  const esProg = !!(el && el.dataset && el.dataset.prog === '1')
    || (D.programadosAdmin || []).some(function(x){ return x._id === id; });
  if (esProg){
    const p = (D.programadosAdmin || []).filter(function(x){ return x._id === id; })[0];
    const prog = api && api.programados;
    if (!api || !prog || !p || D.pedidoAplicando) return;
    D.pedidoAplicando = id; D.pedidoMsg = null;
    pintar();
    let lectura = null;
    try { lectura = await pedirJson('/leer?lado=ambos'); }
    catch(e){
      D.pedidoMsg = { t: (e && e.message) || 'No se pudo leer el juego.', w: true };
      D.pedidoAplicando = null;
      if (D.abierto) pintar();
      return;
    }
    const lado = ladoDeEquipoEnLectura(lectura, p.teamId);
    if (!lado){
      D.pedidoMsg = { t: 'No se pudo determinar el lado del equipo en el juego.', w: true };
      D.pedidoAplicando = null;
      if (D.abierto) pintar();
      return;
    }
    const lecturaEnriquecida = lecturaConNombres(lectura);
    let r = null;
    try {
      r = await prog.aprobar(p, {
        lado: lado,
        leerActual: function(){ return lecturaEnriquecida; },
        aplicar: function(cuerpo){ return pedirJson('/aplicar', { method: 'POST', body: cuerpo }); },
      });
    } catch(e){
      D.pedidoMsg = { t: (e && e.message) || 'No se pudo enviar el pedido al juego.', w: true };
    }
    D.pedidoAplicando = null;
    if (r){
      D.pedidoMsg = r.ok
        ? { t: r.resultado || 'Pedido programado enviado al juego.', w: false }
        : { t: 'No se pudo enviar: ' + (r.motivo || r.estado || 'error'), w: true };
    }
    if (D.abierto) pintar();
    return;
  }
  const p = (D.pedidosAdmin || []).filter(function(x){ return x._id === id; })[0];
  if (!api || !p || D.pedidoAplicando) return;
  D.pedidoAplicando = id; D.pedidoMsg = null;
  pintar();
  let r = null;
  try {
    r = await api.aprobar(p, {
      leerActual: function(){ return pedirJson('/leer?lado=ambos'); },
      aplicar: function(cuerpo){ return pedirJson('/aplicar', { method: 'POST', body: cuerpo }); },
    });
  } catch(e){
    D.pedidoMsg = { t: (e && e.message) || 'No se pudo enviar el pedido al juego.', w: true };
  }
  D.pedidoAplicando = null;
  if (r){
    D.pedidoMsg = r.ok
      ? { t: 'Pedido enviado al juego.', w: false }
      : { t: 'No se pudo enviar: ' + (r.motivo || r.estado || 'error'), w: true };
    if (r.ok){
      if (!D.order.length && !D.sent.length){
        try { await leer(true); } catch(e){ D.releerPendiente = true; }
      } else {
        D.releerPendiente = true;
      }
    }
  }
  if (D.abierto) pintar();
}
async function fvRechazarPedido(el){
  const api = pedidosApi();
  const id = el && el.dataset ? el.dataset.p : '';
  if (!api || !id || D.pedidoAplicando) return;
  const esProg = !!(el && el.dataset && el.dataset.prog === '1')
    || (D.programadosAdmin || []).some(function(x){ return x._id === id; });
  D.pedidoAplicando = id; D.pedidoMsg = null;
  pintar();
  try {
    if (esProg){
      if (!api.programados || typeof api.programados.marcar !== 'function') throw new Error('Los pedidos programados no están disponibles.');
      await api.programados.marcar(id, 'rechazado', { resultado: 'Rechazado por el admin' });
      D.pedidoMsg = { t: 'Pedido programado rechazado.', w: false };
    } else {
      await api.marcar(id, 'rechazado', { resultado: 'Rechazado por el admin' });
      D.pedidoMsg = { t: 'Pedido rechazado.', w: false };
    }
  } catch(e){
    D.pedidoMsg = { t: (e && e.message) || 'No se pudo rechazar el pedido.', w: true };
  }
  D.pedidoAplicando = null;
  if (D.abierto) pintar();
}

async function enviarDefecto(){
  if (D.aplicando) return;
  // PAUSA_VIVO: se lee la pausa en el momento de confirmar, no solo al abrir el panel.
  if (typeof defectoPausado === 'function' && defectoPausado()){
    msg(MSG_PAUSA_DEFECTO, true);
    pintar();
    return;
  }
  const api = apiDefecto();
  if (!api || typeof api.confirmar !== 'function'){
    msg('La formación por defecto todavía no está disponible en esta página.', true);
    pintar();
    return;
  }
  const salida = salidaDefecto();
  if (!salida) return;
  D.aplicando = true;
  pintar();
  try {
    const r = await api.confirmar(salida);
    if (r && r.ok === false){
      msg((r && r.error) || 'No se pudo enviar la formación.', true);
      D.aplicando = false;
      pintar();
      return;
    }
    // FV52: Confirmar ya no cierra Formación; limpia pendientes, avisa y
    // conserva el submenú y la selección actuales.
    D.order = []; D.sent = [];
    D.flechaMarca = null;
    D.pedidoAbierto = false;
    D.msg = { t: 'Formación enviada. La Tool la aplica al save.', w: false };
    D.aplicando = false;
    if (D.abierto) pintar();
  } catch(e){
    msg((e && e.message) ? e.message : 'No se pudo enviar la formación.', true);
    D.aplicando = false;
    if (D.abierto) pintar();
  }
}
async function enviar(){
  if (D.fuente === 'programado'){ await enviarProgramado(); return; }
  if (esDefecto()){ await enviarDefecto(); return; }
  if (D.aplicando) return;
  if (D.avisoCambio){   // FV38: hay que recargar antes de enviar
    msg('Luis cambió la formación en el juego: pulsa Recargar antes de enviar.', true);
    pintar();
    return;
  }
  if (bloqueadoPorPedido()){
    msg('Esperando a Luis: la cola está bloqueada. Solo puedes cancelar el pedido.', true);
    pintar();
    return;
  }
  if (!D.order.length) return;
  if (!hayPartido()){
    msg('No hay un partido cargado en el juego.', true);
    pintar();
    return;
  }
  if (!puedeEditar()){
    msg('Solo lectura: este partido no es de tu equipo.', true);
    pintar();
    return;
  }
  // FV25: sin latido de Luis en 15 s la alineación que ve el presidente no es
  // la del juego: no se envía nada hasta que vuelva a publicarse.
  if (vivoDesactualizada()){
    msg('Lectura desactualizada: Luis no ha publicado la alineación en los últimos 45 s.', true);
    pintar();
    return;
  }
  const items = itemsUnicos(D.order.slice());
  const ops = opsDe(items);
  if (!ops.length){ msg('Esos cambios todavía no se pueden escribir en el juego.', true); pintar(); return; }
  if (!D.mio){ msg('No hay datos del juego: ' + pistaReconectar() + '.', true); pintar(); return; }
  // El admin sigue escribiendo el juego directo con «Enviar al juego».
  if (!esAdmin()){
    if (!esPresidente()){
      msg('Solo el presidente del equipo o el admin pueden escribir la alineación.', true);
      pintar();
      return;
    }
    await enviarPedido(items);
    return;
  }
  if (!puedeEscribir()){
    guardarEnEspera(items);
    msg('En espera: se envía solo cuando se abra la pantalla de alineación del juego. Lo puedes cancelar mientras tanto.', true);
    pintar();
    return;
  }
  await aplicar(items);
}
async function aplicar(items){
  // FV25: POST /aplicar es del admin (el puente solo lo alcanza el PC del juego).
  if (!esAdmin()) return;
  if (D.avisoCambio) return;   // FV38: con el aviso no se aplica nada
  if (D.aplicando || !items.length) return;
  if (!puedeEditar()) return;
  const ops = opsDe(itemsUnicos(items));
  if (!ops.length) return;
  D.aplicando = true;
  pintar();
  try {
    const r = await pedirJson('/aplicar', { method: 'POST', body: { lado: D.ladoMio, ops: ops, salieron: D.salidos } });
    if (r && r.ok){
      D.order = quitarItems(D.order, items);
      D.sent = quitarItems(D.sent, items);
      D.flechaMarca = null;
      if (items.some(function(it){ return it.modoAuto; })) D.modoAutoPrevio = null;
      if (Array.isArray(r.salieron)) D.salidos = r.salieron.map(function(v){ return num(v); }).filter(function(v){ return v != null; });
      // FV52: la ventana queda abierta en el mismo submenú con el aviso del envío.
      msg('Aplicado en el juego. Luis ve los cambios en su pantalla.');
      D.aplicando = false;
      D.relecturaPropia = true;   // FV38
      try { await leer(true); } catch(e){ /* si falla la relectura, el mensaje de aplicado se mantiene */ } finally { D.relecturaPropia = false; }
      return;
    }
    const errores = (r && Array.isArray(r.errores)) ? r.errores : [];
    msg(errores.length ? errores.join(' · ') : 'El puente no aplicó los cambios.', true);
    if (r && r.cerrada){
      guardarEnEspera(D.order.filter(function(x){ return items.indexOf(x) >= 0; }));
    } else {
      D.autoPausa = true;   // no reintentar lo mismo cada 1,5 s
    }
  } catch(e){
    msg((e && e.message) ? e.message : 'No se pudo enviar al juego.', true);
  } finally {
    D.aplicando = false;
    pintar();
  }
}

/* ---------- conexión ----------
   FV23B: con la fuente «defecto» el panel vive de la formación publicada y el
   sondeo que hace Mejoras cada 5 s solo puede actualizar el estado del botón
   «En vivo». Si escribiera en D.conexion (p. ej. 'juego-cerrado'), el panel
   abierto pasaba a mostrar «PES5 está cerrado». Por eso el sondeo de la fuente
   defecto guarda su resultado aparte, en BOTON, y nunca toca el modelo ni
   repinta. */
/* ---------- lectura publicada (FV25) ----------
   Los presidentes remotos no alcanzan el puente (127.0.0.1 del PC del juego).
   Mientras el admin tiene el puente conectado, publica en vivo_estado/actual
   los mismos cuerpos de /estado y /leer (js/vivo-estado.js). El presidente los
   lee con un onSnapshot mientras tiene la pantalla abierta: pedirFuente() los
   entrega a consultar()/leer()/consultarBoton() en vez de pedir el puente. El
   admin sigue leyendo el puente directo. */
const MS_LECTURA_VIEJA = 45000;   // LECT2 §3b: sin latido en 45 s: «Lectura desactualizada»
const MS_ESPERA_LATIDO = 7000;    // FV28C: cuánto espera prepararEstado() un latido fresco
/* FV31: margen del PRIMER snapshot del servidor. Si su actualizadoEn está a ≤ 20 s
   del reloj local, cuenta como latido fresco de inmediato (no hace falta esperar
   un segundo snapshot). Más viejo, se sigue esperando un latido como antes. */
const MS_PRIMER_SNAPSHOT_FRESCO = 20000;
const REMOTO = {
  stop: null,        // corta el onSnapshot
  recibido: false,   // llegó algún snapshot (de caché o del servidor)
  horaServidor: null,// actualizadoEn del último snapshot del SERVIDOR (clave, no reloj)
  latidoEn: 0,       // hora local del último latido fresco (0 = todavía no hay)
  staleVisto: null,  // último valor de vivoDesactualizada() pintado
  vigia: 0,          // temporizador que detecta el cambio de frescura
  existe: false,     // el doc vivo_estado/actual existe
  estado: null,      // cuerpo de /estado publicado
  lectura: null,     // cuerpo de /leer?lado=ambos publicado
  firmas: {},        // firmaBase por lado, de la misma publicación
  fase: null,        // LECT2 §3b: en-vivo | sin-partido | desconectado
  version: 0,        // sube cuando cambia el contenido (no con el latido)
  clave: null,
  error: null,
};
/* Quien no es admin lee la publicación; el admin lee el puente. */
function usaLecturaPublicada(){ return !esAdmin(); }
function pedirFuente(ruta){
  if (!usaLecturaPublicada()) return pedirJson(ruta);
  if (!REMOTO.recibido){
    return Promise.reject(new Error(REMOTO.error ? 'No se pudo leer la alineación publicada.' : 'Esperando la alineación que publica Luis.'));
  }
  if (ruta === '/estado'){
    return REMOTO.existe && REMOTO.estado
      ? Promise.resolve(REMOTO.estado)
      : Promise.reject(new Error('Luis todavía no publicó el estado del juego.'));
  }
  if (ruta.indexOf('/leer') === 0){
    return REMOTO.lectura
      ? Promise.resolve(REMOTO.lectura)
      : Promise.reject(new Error('Luis todavía no publicó la alineación.'));
  }
  return Promise.reject(new Error('Esa lectura no está publicada.'));
}
/* Lectura vieja: solo en la fuente «vivo» (la de defecto no lee el juego).
   Sin latido fresco (todavía no llegó un segundo snapshot del servidor) o con
   más de 15 s desde el último latido, la lectura no vale para enviar. */
function luisDesconectado(){
  return REMOTO.recibido && REMOTO.fase === 'desconectado';
}
function vivoDesactualizada(){
  if (!usaLecturaPublicada() || esDefecto()) return false;
  if (REMOTO.fase === 'desconectado') return true;
  return !REMOTO.latidoEn || (Date.now() - REMOTO.latidoEn) > MS_LECTURA_VIEJA;
}
/* FV28C: solo cuenta como «en vivo» para un presidente una publicación fresca,
   con el mismo criterio de FV25B: hubo un latido del servidor en los últimos
   MS_LECTURA_VIEJA (45 s). El primer snapshot no basta. El admin no usa la
   publicación. */
function publicacionFresca(){
  if (REMOTO.fase === 'desconectado') return false;
  return !!REMOTO.latidoEn && (Date.now() - REMOTO.latidoEn) <= MS_LECTURA_VIEJA;
}
function remotoEsPartidoEnCurso(){
  if (!REMOTO.existe || !REMOTO.estado || typeof REMOTO.estado !== 'object') return false;
  if (REMOTO.estado.ok === false || REMOTO.estado.juego === false) return false;
  const st = (REMOTO.estado.estado && typeof REMOTO.estado.estado === 'object') ? REMOTO.estado.estado : REMOTO.estado;
  return partidoActivo(st);
}
/* FV25B: el presidente no sabe la hora del reloj de Luis, así que la edad se
   cuenta desde el último latido recibido aquí (no desde actualizadoEn). */
function edadLecturaSeg(){
  return REMOTO.latidoEn ? Math.floor((Date.now() - REMOTO.latidoEn) / 1000) : null;
}
/* FV25B: un snapshot aporta contenido siempre, pero la frescura solo sale de
   snapshots del SERVIDOR (no de caché) cuyo actualizadoEn cambia respecto del
   anterior del servidor. El primero no cuenta: un doc viejo al abrir se queda en
   «Esperando a Luis…» hasta que llegue un latido real. */
function aplicarPublicado(data, meta, opciones){
  const dec = (typeof VIVO_ESTADO !== 'undefined') ? VIVO_ESTADO.decodificar(data) : null;
  REMOTO.recibido = true;
  const delServidor = !(meta && meta.fromCache);
  if (delServidor && typeof VIVO_ESTADO !== 'undefined'){
    const hora = data ? VIVO_ESTADO.claveHora(data.actualizadoEn) : null;
    if (hora !== null){
      if (REMOTO.horaServidor !== null && hora !== REMOTO.horaServidor) REMOTO.latidoEn = Date.now();
      // FV31: el primer snapshot del servidor cuenta si su hora está al día.
      else if (REMOTO.horaServidor === null && horaFresca(hora)) REMOTO.latidoEn = Date.now();
      REMOTO.horaServidor = hora;
    }
  }
  REMOTO.error = null;
  REMOTO.existe = !!dec;
  REMOTO.fase = (data && typeof data.fase === 'string' && data.fase) ? data.fase : (dec ? dec.fase : null);
  const clave = dec ? dec.clave : '';
  if (clave !== REMOTO.clave){
    REMOTO.clave = clave;
    REMOTO.version++;
    REMOTO.estado = dec ? dec.estado : null;
    REMOTO.lectura = dec ? dec.lectura : null;
    REMOTO.firmas = dec ? dec.firmas : {};
  }
  // Un latido que cambia la frescura se pinta de inmediato (consultar compara
  // contra lo que ya quedó actualizado y no lo vería como cambio).
  if (D.abierto && !esBaseDefecto()){
    vigilarFrescura();
    consultar(false);
  } else if (!D.abierto){
    // FV31: con el panel cerrado (Mejoras) el botón sale de BOTON; lo refresca el latido.
    // LECT2 §3c: en lectura puntual con Formación cerrada no se dispara otra consulta.
    if (!(opciones && opciones.puntual)) consultarBoton(false);
  }
  notificarEstado();
}
/* FV31: la hora del servidor (clave de claveHora, en ms) está al día si queda a
   ≤ MS_PRIMER_SNAPSHOT_FRESCO del reloj local. */
function horaFresca(hora){
  const ms = Number(hora);
  return Number.isFinite(ms) && Math.abs(Date.now() - ms) <= MS_PRIMER_SNAPSHOT_FRESCO;
}
function arrancarRemoto(){
  if (!usaLecturaPublicada() || REMOTO.stop || typeof VIVO_ESTADO === 'undefined') return;
  try {
    REMOTO.stop = VIVO_ESTADO.suscribir(aplicarPublicado, function(err){
      // Un listener que murió no se reintenta solo: lo vuelve a abrir la
      // próxima entrada a la pantalla (abrir/montar).
      REMOTO.error = (err && err.code) || 'sin permiso o sin conexión';
    });
  } catch(e){
    REMOTO.error = (e && e.message) || 'Firestore no está disponible';
  }
  // FV25B: el temporizador vigila la frescura para repintar cuando cambia sin
  // esperar otro evento (el latido, un toque o el sondeo).
  if (!REMOTO.vigia) REMOTO.vigia = setInterval(vigilarFrescura, 1000);
}
/* LECT2 §3c: lectura puntual (get) de la publicación para el botón «Estrategia»
   de Mejoras, sin abrir onSnapshot. El onSnapshot vive solo mientras Formación
   está abierta. */
async function leerEstadoPuntual(){
  if (esAdmin() || typeof VIVO_ESTADO === 'undefined') return false;
  let fs = null;
  try { fs = (window.firebase && typeof firebase.firestore === 'function') ? firebase.firestore() : null; }
  catch(e){ fs = null; }
  if (!fs) return false;
  try {
    const snap = await fs.collection(VIVO_ESTADO.COL).doc(VIVO_ESTADO.DOC).get({ source: 'server' });
    const data = snap && snap.exists ? snap.data() : null;
    const meta = { fromCache: !!(snap && snap.metadata && snap.metadata.fromCache) };
    aplicarPublicado(data, meta, { puntual: true });
    await consultarBoton(true);
    return true;
  } catch(e){
    REMOTO.error = (e && (e.code || e.message)) || 'sin conexión';
    notificarEstado();
    return false;
  }
}
/* LECT2 §3d: prepararEstado ya no arma onSnapshot con Formación cerrada.
   Si la última publicación dice sin-partido o desconectado, o venció
   SIN_LATIDO_MS, resuelve de inmediato (se abre la formación por defecto).
   Solo espera si es de un partido en curso y está dentro del margen. */
function prepararEstado(){
  if (esAdmin()) return Promise.resolve();
  return new Promise(function(resolve){
    const t0 = Date.now();
    const mirar = function(){
      const fase = REMOTO.fase;
      if (fase === 'sin-partido' || fase === 'desconectado') return resolve();
      const est = REMOTO.estado;
      const st = (est && est.estado && typeof est.estado === 'object') ? est.estado : est;
      const enCurso = !!(REMOTO.existe && est && typeof est === 'object' && est.ok !== false && est.juego !== false
        && st && typeof st === 'object' && partidoActivo(st));
      if (!enCurso) return resolve();
      let edad = null;
      if (REMOTO.latidoEn) edad = Date.now() - REMOTO.latidoEn;
      else if (REMOTO.horaServidor != null && Number.isFinite(Number(REMOTO.horaServidor))) edad = Math.abs(Date.now() - Number(REMOTO.horaServidor));
      if (edad == null || edad > MS_LECTURA_VIEJA) return resolve();
      if (publicacionFresca() || Date.now() - t0 > MS_ESPERA_LATIDO) return resolve();
      setTimeout(mirar, 100);
    };
    mirar();
  });
}
function pararRemoto(){
  if (REMOTO.stop){ try { REMOTO.stop(); } catch(e){ /* ya cerrado */ } }
  REMOTO.stop = null;
  if (REMOTO.vigia){ clearInterval(REMOTO.vigia); REMOTO.vigia = 0; }
  REMOTO.recibido = false; REMOTO.horaServidor = null; REMOTO.latidoEn = 0; REMOTO.staleVisto = null;
  REMOTO.existe = false; REMOTO.estado = null; REMOTO.lectura = null; REMOTO.fase = null;
  REMOTO.firmas = {}; REMOTO.clave = null; REMOTO.error = null;
  notificarEstado();
}
/* FV25B: «Esperando a Luis…» antes del primer latido fresco; luego «Actualizado
   hace N s», y «Lectura desactualizada» a partir de los 45 s sin latido.
   LECT2 §3b: «Luis se desconectó» en cuanto llega fase:'desconectado'. */
function lecturaPublicadaHTML(){
  if (luisDesconectado()) return '<span class="fv-chip wait fv-lectura-desconectado">Luis se desconectó</span>';
  if (!REMOTO.latidoEn) return '<span class="fv-chip wait fv-lectura-espera">Esperando a Luis…</span>';
  if (vivoDesactualizada()) return '<span class="fv-chip wait fv-lectura-vieja">Lectura desactualizada</span>';
  return '<span class="fv-estado-edad">' + textoEdad() + '</span>';
}
function textoEdad(){
  const s = edadLecturaSeg();
  return 'Actualizado hace ' + (s == null ? '—' : s) + ' s';
}
/* Refresca solo el texto «Actualizado hace N s» sin repintar el panel. */
function refrescarEdad(){
  if (!D.host || !D.host.querySelectorAll || esBaseDefecto()) return;
  if (usaLecturaPublicada()){
    D.host.querySelectorAll('.fv-estado-edad').forEach(function(n){ n.textContent = textoEdad(); });
    return;
  }
  // R1: el admin también muestra «Actualizado hace N s» con su última
  // respuesta válida del puente (se refresca en cada sondeo).
  const base = Number(D.ultimaConsultaEn || 0);
  if (!base) return;
  const s = Math.max(0, Math.floor((Date.now() - base) / 1000));
  const txt = 'Actualizado hace ' + s + ' s';
  D.host.querySelectorAll('.fv-estado-edad').forEach(function(n){ n.textContent = txt; });
}
/* FV25B: lo llama el temporizador cada segundo. Si vivoDesactualizada() cambió
   de valor (p. ej. a los 45 s sin latido), repinta: el chip y el bloqueo de
   Enviar aparecen sin esperar otro evento. Si no cambió, solo refresca la edad. */
function vigilarFrescura(){
  // FV31: el vencimiento de los 45 s avisa aunque el panel esté cerrado (Mejoras).
  notificarEstado();
  if (!D.abierto || esBaseDefecto() || !usaLecturaPublicada()) return;
  if (vivoDesactualizada() !== REMOTO.staleVisto){
    pintar();   // pintar() guarda el valor nuevo en staleVisto
    return;
  }
  refrescarEdad();
}
/* FV31: quien muestra el botón «Estrategia» (Mejoras) se suscribe a los cambios
   de estadoBotonAhora(). Solo avisa cuando el resultado cambia (por latido, por
   vencimiento de los 15 s, o por cambio de partido). */
const ESTADO_OYENTES = [];
let _claveEstadoAvisada = null;
function notificarEstado(){
  if (!ESTADO_OYENTES.length) return;
  const estado = estadoBotonAhora();
  const clave = JSON.stringify(estado);
  if (clave === _claveEstadoAvisada) return;
  _claveEstadoAvisada = clave;
  ESTADO_OYENTES.slice().forEach(function(fn){
    try { fn(estado); } catch(e){ console.error('[formacion-vivo] alCambiarEstado', e); }
  });
}
function alCambiarEstado(fn){
  if (typeof fn !== 'function') return function(){};
  ESTADO_OYENTES.push(fn);
  return function(){
    const i = ESTADO_OYENTES.indexOf(fn);
    if (i >= 0) ESTADO_OYENTES.splice(i, 1);
  };
}
/* LECT2 §3c: Mejoras ya no retiene la escucha del presidente. El onSnapshot
   vive solo mientras Formación está abierta; cerrar() lo corta siempre.
   escucharEstado queda como lectura puntual (get) sin listener, por si otra
   pantalla lo llama; Mejoras usa leerEstadoPuntual() al cargar y al pulsar. */
function escucharEstado(){
  const ses = sesionActual();
  if (!ses.presidente || !ses.teamId){ soltarEscucha(); return Promise.resolve(false); }
  return leerEstadoPuntual();
}
function soltarEscucha(){
  if (!D.abierto) pararRemoto();
  notificarEstado();
}
/* LECT2 §3b: al cerrar de forma normal (panel, Tool o pestaña) se publica una
   vez fase:'desconectado', en el mejor esfuerzo y sin bloquear el cierre. */
function publicarDesconectado(){
  if (typeof VIVO_ESTADO === 'undefined' || !esAdmin() || esDefecto() || !PUBLICADOR) return;
  try { PUBLICADOR.desconectar(); } catch(e){ /* mejor esfuerzo */ }
}
function soltarAlSalir(){
  if (esAdmin()) publicarDesconectado();
  pararRemoto();
}

/* Publicador (solo el admin, con la fuente «vivo» y el puente conectado). */
let PUBLICADOR = null;
function publicarVivo(){
  if (typeof VIVO_ESTADO === 'undefined' || !esAdmin() || esDefecto()) return;
  if (!PUBLICADOR){
    PUBLICADOR = VIVO_ESTADO.crearPublicador({
      escribir: VIVO_ESTADO.escribir,
      firmaBase: function(lectura, lado){ return pedidosApi() ? pedidosApi().firmaBase(lectura, lado) : null; },
      ahora: function(){ return Date.now(); },
      uid: function(){ return sesionActual().uid; },
    });
  }
  if (D.conexion === 'ok' && D.estadoCrudo && (D.lecturaPublicar || D.lecturaCruda)){
    PUBLICADOR.ver(D.estadoCrudo, D.lecturaPublicar || D.lecturaCruda, 'en-vivo');   // FV40
  } else if ((D.conexion === 'sin-partido' || D.conexion === 'juego-cerrado') && D.estadoCrudo){
    PUBLICADOR.ver(D.estadoCrudo, null, 'sin-partido');
  }
  // Con el puente caído no se publica nada: el latido se corta y el presidente
  // ve «Lectura desactualizada» a los 45 s.
}
/* Texto de la pista para reconectar: el presidente no ve el puente ni Reintentar. */
function pistaReconectar(){
  return esAdmin() ? 'reconecta con «Reintentar»' : 'espera a que Luis vuelva a publicar la alineación';
}

const BOTON = {
  conexion: null,   // ok | juego-cerrado | sin-partido | sin-conexion
  st: null,         // último estado del puente (solo para el botón)
  firma: null,
  equipos: {},      // {local: {ids, cond}, visitante: {…}} para estadoBotonDe
  listo: false,
};
let _consultandoBoton = false;
function claveBoton(){ return (BOTON.conexion || '') + '|' + (BOTON.firma || '') + '|' + (BOTON.listo ? 1 : 0); }
function equiposDeBoton(lectura){
  const out = {};
  const equipos = lectura && Array.isArray(lectura.equipos) ? lectura.equipos : [];
  equipos.forEach(function(eq){
    if (!eq) return;
    const lado = String(eq.lado || '').toLowerCase();
    const m = modeloDe(eq, lado);
    // FV25: el modelo completo (slots y orden). estadoBotonDe necesita las
    // casillas para reconocer al equipo del presidente; con solo ids no lo veía.
    if (m) out[lado] = m;
  });
  return out;
}
async function consultarBoton(forzar){
  if (_consultandoBoton) return;
  _consultandoBoton = true;
  // FV25: el presidente no alcanza el puente; el botón lee la publicación del admin.
  // LECT2 §3c: el onSnapshot vive solo mientras Formación está abierta.
  if (D.abierto) arrancarRemoto();
  try {
    const r = await pedirFuente('/estado');
    if (r.ok === false){
      BOTON.conexion = 'sin-conexion';
      BOTON.st = null; BOTON.firma = null; BOTON.equipos = {}; BOTON.listo = false;
      return;
    }
    if (r.juego === false){
      BOTON.conexion = 'juego-cerrado';
      BOTON.st = null; BOTON.firma = null; BOTON.equipos = {}; BOTON.listo = false;
      return;
    }
    const estado = r.estado || {};
    const firma = JSON.stringify(estado) + (usaLecturaPublicada() ? '|v' + REMOTO.version : '');
    BOTON.st = estado;
    if (!partidoActivo(estado)){
      BOTON.conexion = 'sin-partido';
      BOTON.firma = firma;
      BOTON.equipos = {}; BOTON.listo = false;
      return;
    }
    BOTON.conexion = 'ok';
    // El botón necesita saber si algún lado es el equipo del presidente. La
    // lectura se guarda SOLO acá (ids y condiciones), nunca en D.equipos.
    if (forzar || firma !== BOTON.firma || !BOTON.listo){
      let lectura = null;
      try { lectura = await pedirFuente('/leer?lado=ambos'); } catch(e){ lectura = null; }
      BOTON.equipos = equiposDeBoton(lectura);
      BOTON.listo = !!lectura;
    }
    BOTON.firma = firma;
  } catch(e){
    BOTON.conexion = 'sin-conexion';
    BOTON.st = null; BOTON.firma = null; BOTON.equipos = {}; BOTON.listo = false;
  } finally {
    _consultandoBoton = false;
    notificarEstado();   // FV31: cualquier salida (también las tempranas) avisa el cambio
  }
  // El plantel propio ya lo dejó cargado la fuente defecto; si no, el botón
  // no puede decidir y se pide una sola vez por equipo.
  if (BOTON.conexion === 'ok' && esPresidente() && !D.registrosPropios.size){
    try { await cargarRegistrosPropios(); } catch(e){ /* sin red: queda sin equipo */ }
  }
  // FV28: el equipo entró en vivo con la formación por defecto abierta.
  comprobarAvisoVivo();
}
/* FV31: consulta para Mejoras. Con el panel de formación abierta (fuente vivo)
   usa consultar(); con el panel cerrado, o con la fuente por defecto, refresca
   BOTON (consultarBoton), que es lo que lee el botón «Estrategia» al cerrarse el panel. */
function consultarPublico(forzar){
  const p = (D.abierto && !esBaseDefecto()) ? consultar(!!forzar) : consultarBoton(!!forzar);
  return Promise.resolve(p).then(function(r){ notificarEstado(); return r; });
}
/* Estado del botón «Formación» de Mejoras con las dos fuentes. */
/* FV28C: un presidente solo ve «en vivo» con publicación fresca (latido del
   servidor en los últimos 15 s). Sin frescura el estado es «sin partido». */
function estadoBotonAhora(){
  const sinFrescura = !esAdmin() && !publicacionFresca();
  // FV31: con el panel de formación en vivo abierto, el estado sale de D. Con el
  // panel cerrado (botón de Mejoras) D.mio ya no existe: sale de BOTON.
  if (!esBaseDefecto() && D.abierto) return estadoBotonDe(sinFrescura ? Object.assign({}, D, { conexion: null }) : D, esAdmin(), esPresidente());
  const conexion = sinFrescura ? null : BOTON.conexion;
  return estadoBotonDe({
    conexion: conexion,
    st: BOTON.st,
    mio: conexion === 'ok' ? {} : null,
    equipos: BOTON.equipos || {},
    registrosPropios: D.registrosPropios,
  }, esAdmin(), esPresidente());
}
/* FV24D: con la fuente «defecto» las condiciones del juego solo existen si el
   puente tiene un partido del equipo. Se leen del mismo estado que el botón
   «Formación» y se escriben en el modelo por índice de plantel. Sin
   condiciones, `cond` queda en null y el plantel no reserva el hueco. */
/* FV28: aviso bloqueante. Un presidente con la formación por defecto abierta
   cuyo equipo está jugando en vivo (misma condición de FV21 que el botón «En
   vivo»): los cambios de la formación por defecto no se aplican a ese partido.
   Tapa el panel y no toca el modelo defecto (FV23B) mientras está visible.
   FV28C: sigue la condición de «en vivo» con frescura; si la publicación deja de
   ser fresca, el aviso se quita. */
function comprobarAvisoVivo(){
  const baseModo = esDefecto() || (typeof esProgramado === 'function' && esProgramado());
  if (!D.abierto || !baseModo || esAdmin()) return;
  const enVivo = !!estadoBotonAhora().conectado;
  if (enVivo === !!D.avisoVivo) return;
  D.avisoVivo = enVivo;
  pintar();
}
/* FV28: la formación por defecto abierta desde el índice (sin Mejoras) necesita
   su propio sondeo del estado del equipo; con Mejoras abierta, el sondeo de
   Mejoras ya lo hace y consultarBoton no se pisa (tiene guarda). */
let _sondeoBoton = 0;
function arrancarSondeoBoton(){
  if (_sondeoBoton) return;
  _sondeoBoton = setInterval(function(){
    if (D.abierto && esBaseDefecto()) consultarBoton(false);
  }, MS_SONDEO_BOTON);
}
function pararSondeoBoton(){
  if (_sondeoBoton){ clearInterval(_sondeoBoton); _sondeoBoton = 0; }
}
function avisoVivoHTML(){
  const esProg = typeof esProgramado === 'function' && esProgramado();
  if (!D.avisoVivo || !(esDefecto() || esProg)) return '';
  const n = D.order.length;
  return '<div class="fv-aviso-vivo" role="alertdialog" aria-modal="true" aria-labelledby="fv-aviso-vivo-t" aria-describedby="fv-aviso-vivo-d">'
    + '<section class="fv-aviso-vivo-box">'
    + '<h3 id="fv-aviso-vivo-t">' + ICONO.alerta + 'Tu equipo está jugando en vivo</h3>'
    + '<p id="fv-aviso-vivo-d">Los cambios de la formación por defecto no se aplican a este partido.</p>'
    + (n ? '<p class="fv-aviso-vivo-n">Se perderán los ' + n + ' cambios sin enviar.</p>' : '')
    + '<div class="fv-acts"><button type="button" class="ep-btn" data-onclick="fvAvisoCerrar()">Cerrar</button>'
    + '<button type="button" class="ep-btn primary" data-onclick="fvAvisoAbrirVivo()">Abrir en vivo</button></div>'
    + '</section></div>';
}
/* «Abrir en vivo»: cierra la formación por defecto (su cola se descarta, como
   dice el aviso) y abre la formación en vivo. */
function fvAvisoAbrirVivo(){
  cerrar();
  abrir({ fuente: 'vivo' });
}
function fvAvisoCerrar(){ cerrar(); }
function aplicarCondicionesDefecto(){
  const m = D.mio;
  if (!esDefecto() || !m || D.avisoVivo) return false;
  const estado = estadoBotonAhora();
  const equipos = estado && estado.equipos;
  const cond = condicionesDefectoDe(m, condicionesDeEquipos(equipos));
  const sem = condicionesDefectoDe(m, semanasDeEquipos(equipos));
  const fat = condicionesDefectoDe(m, fatigaDeEquipos(equipos));
  const hOculta = condicionesDefectoDe(m, fatigaOcultaDeEquipos(equipos));
  if (igualLista(m.cond, cond) && igualLista(m.sem, sem) && igualLista(m.fat, fat)
    && igualLista(m.fatOculta, hOculta)) return false;
  m.cond = cond;
  m.sem = sem;
  m.fat = fat;
  m.fatOculta = hOculta;
  return true;
}
function claveEstado(){ return D.conexion + '|' + D.fallos + '|' + (D.error || '') + '|' + (D.firma || '') + '|' + (vivoDesactualizada() ? 1 : 0) + '|' + (D.avisoCambio ? 1 : 0) + '|' + (D.esperandoPublicacion ? 1 : 0); }
async function consultar(forzar, soloEstado){
  if (esBaseDefecto()) return consultarBoton(!!forzar);
  if (_consultando) return;
  _consultando = true;
  const antes = claveEstado();
  let releer = !!forzar;
  let releyo = false;
  let respuesta = false;
  try {
    const r = await pedirFuente('/estado');
    if (r.ok !== false){
      D.estadoCrudo = r;   // FV25: lo que publica el admin
      D.ultimaConsultaEn = Date.now();   // R1: solo para «Actualizado hace N s» del admin
    }
    if (r.ok === false){
      D.conexion = 'sin-conexion';
      D.error = (r.errores || []).join(' · ') || 'el puente devolvió un error';
      D.st = null;
      D.firma = null;
      olvidarEquipos();
      releer = false;
    } else if (r.juego === false){
      D.conexion = 'juego-cerrado';
      D.error = null;
      D.st = null;
      D.firma = null;
      olvidarEquipos();
      releer = false;
      if (!D.sent.length) D.autoPausa = false;
      respuesta = true;
    } else {
      respuesta = true;
      const estado = r.estado || {};
      // FV25: con la publicación, un cambio de contenido (sin cambio de estado)
      // también fuerza la relectura: la versión sube solo cuando cambia.
      const firma = JSON.stringify(estado) + (usaLecturaPublicada() ? '|v' + REMOTO.version : '');
      const abiertaAntes = !!(D.st && D.st.alineacionAbierta);
      const teniaEquipos = !!D.mio;
      D.st = estado;
      if (!partidoActivo(estado)){
        D.conexion = 'sin-partido';
        D.error = null;
        D.firma = firma;
        if (teniaEquipos) olvidarEquipos();
        D.releerPendiente = false;
        releer = false;
      } else {
        D.conexion = 'ok';
        D.error = null;
        if (firma !== D.firma) releer = true;
        if (D.releerPendiente && !D.esperandoPublicacion) releer = true;   // FV37: aplazada; FV40: el presidente espera la publicación
        comprobarHuella(r.huella);               // FV38: solo avisa, no relee
        if (esAdmin() && !esDefecto()) pedirLecturaPublicar(r.huella);   // FV40
        if (!teniaEquipos) releer = true;   // falta la alineación: se reintenta solo
        if (!abiertaAntes && !!estado.alineacionAbierta){
          releer = true;
          D.autoPausa = false;   // se abrió la alineación: vale reintentar lo enviado
        }
        D.firma = firma;
      }
    }
  } catch(e){
    D.conexion = 'sin-conexion';
    D.error = (e && e.message) || 'no se pudo conectar con el puente';
    D.st = null;
    D.firma = null;
    olvidarEquipos();
    releer = false;
  } finally {
    _consultando = false;
  }
  D.fallos = respuesta ? 0 : D.fallos + 1;
  // FV21: para encender el botón «en vivo» de Mejoras hay que saber si algún
  // lado es el equipo del presidente. Ese dato (registrosPropios) lo carga el
  // panel al abrirse, así que se pide acá también, una sola vez por equipo.
  if (D.conexion === 'ok' && esPresidente() && !D.registrosPropios.size) await cargarRegistrosPropios();
  if (!soloEstado && D.conexion === 'ok' && releer){
    if (!D.order.length && !D.sent.length){
      try { await leer(); releyo = true; } catch(e){ D.error = (e && e.message) || D.error; }
    } else {
      D.releerPendiente = true;
    }
  }
  // FV40: el presidente espera la publicación nueva: el aviso se quita cuando la lectura coincide.
  if (D.esperandoPublicacion && D.conexion === 'ok' && usaLecturaPublicada()){
    if (huellasCoinciden(D.huellaLectura, D.estadoCrudo && D.estadoCrudo.huella)){
      D.esperandoPublicacion = false; D.avisoCambio = false; D.releerPendiente = false;
    } else {
      D.avisoCambio = true;
    }
  }
  // No se repinta si el sondeo no trajo nada nuevo: así no se pierde el foco ni
  // lo que se está escribiendo en la URL del puente (panel de admin).
  const escribiendo = D.panelConexion && focoEnCampo();
  if ((releyo || claveEstado() !== antes) && !escribiendo) pintar();
  refrescarEdad();
  publicarVivo();   // FV25: el admin publica lo que acaba de leer del puente
  if (typeof observarCapturaAdmin === 'function') observarCapturaAdmin(D.estadoCrudo, D.lecturaPublicar || D.lecturaCruda);
  if (D.abierto && hayPartido() && puedeEditar() && D.sent.length && puedeEscribir() && !D.aplicando && !D.autoPausa) await aplicar(D.sent.slice());
}
async function leer(forzar){
  if (!forzar && (D.order.length || D.sent.length)){ D.releerPendiente = true; return; }
  const r = await pedirFuente('/leer?lado=ambos');
  if (r.ok === false) throw new Error((r.errores || []).join(' · ') || 'el puente no devolvió la alineación');
  if (r.estado) D.st = r.estado;
  if (r.estado && !partidoActivo(r.estado)){
    // El juego quedó en el menú (o cambiando de equipos): no hay alineación.
    D.conexion = 'sin-partido';
    D.error = null;
    olvidarEquipos();
    D.releerPendiente = false;
    return;
  }
  const equipos = Array.isArray(r.equipos) ? r.equipos : [];
  const mapa = {};
  equipos.forEach(function(eq){
    const m = modeloDe(eq, eq && eq.lado);
    if (m) mapa[m.lado] = m;
  });
  /* FV10: antes de reemplazar los modelos, la familia de partida del panel se
     conserva si la relectura solo trae el cambio que se acaba de escribir. */
  Object.keys(mapa).forEach(function(l){ conservarBandasBase(D.equipos[l], mapa[l]); });
  if (!Object.keys(mapa).length){
    olvidarEquipos();
    throw new Error('el puente no devolvió equipos');
  }
  D.equipos = mapa;
  // FV23B: la firma del pedido se calcula sobre la lectura cruda del puente
  // (la misma que va a ver el admin al aprobar).
  D.lectura = { estado: r.estado || null, equipos: equipos };
  // FV25: la lectura cruda la publica el admin; el presidente arma el pedido
  // con las firmas que venían en la misma publicación que esta lectura.
  D.lecturaCruda = r;
  D.lecturaPublicar = r;   // FV40: se publica la lectura nueva del juego
  D.huellaLectura = r.huella || null;   // FV38: el panel ya muestra esta lectura
  D.avisoCambio = false;
  if (typeof observarCapturaAdmin === 'function') observarCapturaAdmin({ ok: true, juego: true, estado: r.estado || D.st }, r);
  D.firmasPublicadas = usaLecturaPublicada() ? Object.assign({}, REMOTO.firmas) : null;
  asignarLados();
  if (!esAdmin()){
    try { if (await cargarPlantillaRivalVivo()) asignarLados(); } catch(e){}
  } else {
    actualizarProgramadosAdmin();
  }
  D.releerPendiente = false;
  if (!puedeEditar()){
    D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
    D.menu = null; D.esqSel = null; D.varSel = null; D.indSlot = null;
    D.modoIntercambio = null; D.modoCambio = null;
  } else if (D.sel != null && D.mio && D.sel > 10) D.sel = null;
}
function intervalo(){
  return D.conexion === 'sin-conexion' ? MS_RECONEXION : MS_SONDEO;
}
function programar(){
  pararSondeo();
  if (!D.abierto) return;
  _timer = setTimeout(function(){
    if (!D.abierto) return;
    consultar(false).then(programar, programar);
  }, intervalo());
}
function arrancarSondeo(){
  pararSondeo();
  consultar(true).then(programar, programar);
}
function pararSondeo(){
  if (_timer){ clearTimeout(_timer); _timer = 0; }
}

/* ---------- ciclo de vida ---------- */
function reiniciar(){
  D.fuente = 'vivo';
  D.avisoVivo = false;
  D.conexion = 'iniciando'; D.error = null; D.st = null; D.firma = null;
  D.fallos = 0; D.probado = false; D.panelConexion = false;
  D.equipos = {}; D.mio = null; D.rival = null; D.lado = 'local'; D.ladoMio = 'local'; D.eleccionManual = false;
  D.confirmModo = null; D.capa = 'estado'; D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
  D.menu = null; D.indSlot = null; D.menuNivel = null; D.flechaMarca = null; D.prev = null; D.esqSel = null; D.varSel = null;
  D.pedidoAbierto = false; D.enviadoAbierto = false; D.nombresSeq++;
  D.modoIntercambio = null;
  D.modoCambio = null;
  D.pedido = null; D.pedidosAdmin = []; D.pedidoVer = null; D.pedidoAplicando = null; D.pedidoMsg = null;
  D.pedidosListo = false;
  D.pedidoProgramado = null; D.programadosAdmin = []; D.progAplicado = null; D.progModeloBase = null; D.cambiosBase = null;
  D.teamIdProgramado = null; D.plantillaPropia = null; D.plantillaRival = null;
  pararProgramadoPropio(); pararProgramadosAdmin();
  D.lectura = null;
  D.estadoCrudo = null; D.lecturaCruda = null; D.firmasPublicadas = null;
  D.lecturaPublicar = null; D.esperandoPublicacion = false;   // FV40
  _propiosListo = false; _propiosTeam = null;
  D.nombresPropios = new Map(); D.nombresRival = new Map(); D.nombreRival = ''; D.plantillasPublicadas = []; D.equiposTsc = []; D.registrosPropios = new Set();
  D.modoAutoPrevio = null;
  D.order = []; D.sent = []; D.msg = null; D.salidos = []; D.aplicando = false; D.releerPendiente = false;
  D.arrastrado = false; D.autoPausa = false;
  D.canchaFirma = null;
  D.ordenBase = null;
  D.canchaGrande = false;
  D.nombrePropio = ''; D.equipoPropio = '';
  D.partidoProgramado = null; D.datosProgramados = null; D.siguientePartido = false;
  D.defectoExterno = false;
  D.datosDefectoExterno = null;
  // Captura admin: se re-resuelve al primer sondeo; la elección manual por
  // cruce (manualPorCruce) se conserva durante toda la página.
  _capturaAdmin.resolucion = null;
  _capturaAdmin.previaRes = null;
  _capturaAdmin.prevEmpezado = null;
  _capturaAdmin.prevPrevia = false;
}
async function prepararProgramadoDeEquipo(opciones){
  const auth = typeof AUTH !== 'undefined' ? AUTH : null;
  if (opciones.teamId != null) D.teamIdProgramado = String(opciones.teamId);
  else if (auth && auth.teamId != null) D.teamIdProgramado = String(auth.teamId);
  if (opciones.plantillaCruda) D.plantillaPropia = opciones.plantillaCruda;
  const datos = await prepararProximoPartido(opciones.teamId != null ? opciones.teamId : (auth && auth.teamId));
  if (datos) instalarModeloProgramado(datos.rival, D.siguientePartido.match);
  if (esProgramado()) escucharProgramadoPropio();
  return datos;
}
async function prepararDefecto(opciones, host){
  if (!cargarModeloDefecto(opciones.datosDefecto || null)){
    D.abierto = false; document.documentElement.classList.remove('ep-lock'); host.innerHTML = ''; D.host = null;
    const api = apiDefecto(); if (!opciones.datosDefecto && api && typeof api.cerrar === 'function') api.cerrar();
    return false;
  }
  await prepararProgramadoDeEquipo(opciones);
  return true;
}
async function abrir(opciones){
  if (D.abierto) return;
  D.abierto = true;
  D.inline = false;
  try { D.url = localStorage.getItem(CLAVE_URL) || URL_POR_DEFECTO; } catch(e){ D.url = URL_POR_DEFECTO; }
  reiniciar();
  D.canchaGrande = leerCanchaGrande();
  await cargarConfiguracionRapida();
  let host = document.getElementById('fv-host');
  if (!host){
    host = document.createElement('div');
    host.id = 'fv-host';
    document.body.appendChild(host);
  }
  host.className = 'ep-root fv-root';
  D.host = host;
  document.documentElement.classList.add('ep-lock');
  enganchar();
  if (opciones && opciones.fuente === 'defecto'){
    if (!(await prepararDefecto(opciones, host))) return;
    pintar();
    // FV28: sondeo del estado del equipo (aviso «jugando en vivo»).
    arrancarSondeoBoton();
    consultarBoton(true);
    return;
  }
  pintar();
  await cargarNombres();
  pintar();
  arrancarRemoto();   // FV25: el presidente lee la publicación mientras tiene la pantalla
  arrancarSondeo();
  escucharPedidosPropios();
  escucharPedidosAdmin();
}
function cerrar(){
  if (!D.abierto) return;
  const eraDefecto = esDefecto();
  if (typeof tipOcultar === 'function') tipOcultar();
  D.abierto = false;
  pararSondeo();
  pararSondeoBoton();   // FV28
  // LECT2 §3b: al cerrar de forma normal el admin avisa «desconectado».
  publicarDesconectado();
  // LECT2 §3c: el onSnapshot vive solo mientras Formación está abierta.
  pararRemoto();
  cerrarPedidos();
  if (D.host) D.host.innerHTML = '';
  if (!D.inline) document.documentElement.classList.remove('ep-lock');
  D.host = null;
  D.equipos = {}; D.mio = null; D.rival = null; D.order = []; D.sent = []; D.cmp = null;
  D.menu = null; D.indSlot = null; D.menuNivel = null; D.prev = null; D.pedidoAbierto = false; D.enviadoAbierto = false; D.flechaMarca = null;
  D.modoIntercambio = null;
  D.modoCambio = null;
  D.ordenBase = null;
  D.nombresSeq++; D.nombresPropios = new Map(); D.nombresRival = new Map();
  D.plantillasPublicadas = []; D.equiposTsc = []; D.registrosPropios = new Set(); D.modoAutoPrevio = null;
  _propiosListo = false; _propiosTeam = null;
  D.nombrePropio = ''; D.equipoPropio = '';
  D.arrastrado = false; D.autoPausa = false;
  D.avisoVivo = false;
  D.fuente = 'vivo';
  D.partidoProgramado = null; D.datosProgramados = null; D.siguientePartido = false;
  D.pedidoProgramado = null; D.programadosAdmin = []; D.progAplicado = null; D.progModeloBase = null; D.cambiosBase = null;
  D.teamIdProgramado = null; D.plantillaPropia = null; D.plantillaRival = null;
  if (eraDefecto && !D.defectoExterno){
    const api = apiDefecto();
    if (api && typeof api.cerrar === 'function') api.cerrar();
  }
  notificarEstado();   // FV31
}
async function montarPanel(contenedor, opciones){
  if (!contenedor) return;
  if (D.abierto) cerrar();
  D.abierto = true;
  D.inline = true;
  D.host = contenedor;
  try { D.url = localStorage.getItem(CLAVE_URL) || URL_POR_DEFECTO; } catch(e){ D.url = URL_POR_DEFECTO; }
  reiniciar();
  D.canchaGrande = leerCanchaGrande();
  await cargarConfiguracionRapida();
  enganchar();
  if (opciones && opciones.fuente === 'defecto'){
    if (!cargarModeloDefecto()){ D.abierto = false; D.host = null; return; }
    await prepararProgramadoDeEquipo(opciones);
    pintar();
    return;
  }
  pintar();
  await cargarNombres();
  pintar();
  arrancarRemoto();   // FV25: el presidente lee la publicación mientras tiene la pantalla
  arrancarSondeo();
  escucharPedidosPropios();
  escucharPedidosAdmin();
}
function desmontarPanel(){ if (D.inline) cerrar(); }
/* PAUSA_VIVO: si la pausa empieza o termina con la Formación abierta, el modo Por defecto
   se bloquea o desbloquea sin recargar. En vivo y Próximo partido no se repintan ni se
   cierran: su borrador y su pedido quedan intactos. */
function alCambiarPausa(){
  if (!D.abierto) return;
  if (!esDefecto()) return;
  pintar();
}

/* ---------- oyentes ---------- */
function focoEnCampo(){
  const el = document.activeElement;
  return !!(el && el.closest && el.closest('input,select,textarea'));
}
/* FV24: vista previa de una opción sobre la cancha (cursor o foco). No cambia
   el modelo: al elegir, el cambio entra a la cola como siempre. */
/* FV27: toque largo de la vista previa de variantes (móvil). */
const MS_TOQUE_LARGO = 450;
const TOQUE_LARGO = { timer: 0, activo: false, x0: 0, y0: 0 };
function esVariantePrev(el){
  return !!(el && el.dataset && /^variante\|/.test(el.dataset.fvprev || ''));
}
/* MARCAJE: las filas de «Marca a» son la única fuente de la línea de vista
   previa. Se limpia al salir de la fila (pointerleave/pointerout o blur) y
   solo se mantiene la del rival que está debajo del cursor o del foco. */
function esFilaRivalPrev(el){
  return !!(el && el.dataset && /^rival\|/.test(el.dataset.fvprev || ''));
}
function rivalFilaDe(el){
  const p = String(el && el.dataset ? el.dataset.fvprev : '').split('|');
  if (p[0] !== 'rival') return null;
  return { casilla: Number(p[1]), rival: Number(p[2]) };
}
function previewRivalActivo(el){
  if (!D.prev || D.prev.tipo !== 'rival') return false;
  const r = rivalFilaDe(el);
  return !!r && D.prev.casilla === r.casilla && D.prev.rival === r.rival;
}
function limpiarPreviewRival(el){
  if (!esFilaRivalPrev(el)) return;
  if (previewRivalActivo(el)) limpiarPreview();
}
function previewDe(el){
  const dato = el && el.dataset ? el.dataset.fvprev : null;
  if (!dato || !D.mio || D.cmp) return;
  const p = dato.split('|');
  if (p[0] === 'flecha'){
    const casillaF = Number(p[1]);
    const sF = D.mio.slots[casillaF];
    const marcadaF = (D.flechaMarca && D.flechaMarca.casilla === casillaF) ? D.flechaMarca.dir : null;
    const resF = flechasTrasClic(sF && sF.flechas, p[2], marcadaF);
    if (resF.accion === 'inerte'){ D.prev = null; refrescarCancha(); return; }
    D.prev = { tipo: 'flecha', casilla: casillaF, dir: p[2] };
  } else if (p[0] === 'campo' && p[1] === 'mark'){
    D.prev = { tipo: p[1], casilla: D.indSlot, valor: Number(p[2]) };
  } else if (p[0] === 'rival'){
    const slot = Number(p[1]), rivalSlot = Number(p[2]);
    if (D.mio.slots[slot] && rivalElegibleParaMarca(D.mio.slots[slot], rivalSlot, D.rival))
      D.prev = { tipo: 'rival', casilla: slot, rival: rivalSlot };
    else return;
  } else if (p[0] === 'variante'){
    // FV27: vista previa de una variante del menú Alineación: solo los que se
    // mueven. Mismo cálculo que aplica la variante (destinosVariante); no escribe.
    const esq = D.variantes && D.variantes.esquemas ? D.variantes.esquemas[Number(p[1])] : null;
    const v = esq && esq.variantes ? esq.variantes[Number(p[2])] : null;
    D.prev = v && D.mio ? { tipo: 'variante', puntos: fichasVariante(D.mio, v) } : null;
  } else if (p[0] === 'rapida'){
    const preset = PRESETS.find(function(x){ return x.id === p[1]; });
    // FV26: se dibuja la configuración completa (no solo las diferencias).
    const plan = preset ? reglaRapidaCompleta(D.mio, preset) : null;
    D.prev = plan ? { tipo: 'rapida', plan: plan } : null;
  } else {
    D.prev = null;
  }
  refrescarCancha();
  if (typeof actualizarRapidaDOM === 'function') actualizarRapidaDOM();
}
function limpiarPreview(){
  // FV42: en Alineación limpiar la vista previa de una variante deja las fichas
  // de la formación vigente, no los puntos normales.
  if (D.menu === 'alineacion' && D.mio && D.mio.slots){
    D.prev = previewFormacionVigente();
    refrescarCancha();
    if (typeof actualizarRapidaDOM === 'function') actualizarRapidaDOM();
    return;
  }
  if (!D.prev) return;
  D.prev = null;
  refrescarCancha();
  if (typeof actualizarRapidaDOM === 'function') actualizarRapidaDOM();
}
let _restaurandoFoco = false;
function esFocoVisible(el){
  try { return !!(el && el.matches && el.matches(':focus-visible')); } catch(e){ return false; }
}
/* FV49: tooltip de la descripción oficial de estadísticas y habilidades.
   Se muestra con el cursor (escritorio) o manteniendo presionado (táctil) y
   lee el texto de data-mctip (que arma mejoras-cambio.js). */
let _tipEl = null;
let _tipTarget = null;
const TIP = { timer: 0, activo: false, x0: 0, y0: 0 };
function tipEl(){
  if (_tipEl && _tipEl.isConnected) return _tipEl;
  const el = document.createElement('div');
  el.className = 'fv-mctip';
  el.setAttribute('role', 'tooltip');
  el.hidden = true;
  document.body.appendChild(el);
  _tipEl = el;
  return el;
}
function tipOcultar(){
  if (TIP.timer){ clearTimeout(TIP.timer); TIP.timer = 0; }
  TIP.activo = false;
  _tipTarget = null;
  if (_tipEl) _tipEl.hidden = true;
}
function tipMostrar(target){
  const txt = target && target.dataset ? target.dataset.mctip : '';
  if (!txt) return;
  const el = tipEl();
  el.textContent = txt;
  el.hidden = false;
  _tipTarget = target;
  const r = target.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight;
  let left = r.left + r.width / 2 - w / 2;
  let top = r.top - h - 8;
  if (top < 8) top = r.bottom + 8;
  const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
  if (vw) left = Math.max(8, Math.min(vw - w - 8, left));
  if (vh && top + h > vh - 8) top = Math.max(8, r.top - h - 8);
  el.style.left = Math.max(0, Math.round(left)) + 'px';
  el.style.top = Math.max(0, Math.round(top)) + 'px';
}
function enganchar(){
  if (_oyentes) return;
  _oyentes = true;
  document.addEventListener('pointerup', function(e){
    if (e.pointerType === 'touch' && D.auto && D.auto.resalta != null) fvAutoResaltar(null);
  });
  /* FV39: en modo intercambio, cualquier clic que no sea otro punto de titular
     (cancha vacía, resto del panel o de la pantalla) cancela el modo. El punto del
     mismo jugador y otro punto los maneja fvPunto; el chip «Intercambiar», su
     propio handler. Se mira la ruta del evento: el re-render puede sacar el nodo del DOM. */
  document.addEventListener('click', function(e){
    if (!D.abierto || !enModoIntercambio()) return;
    const ruta = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
    const enRuta = function(pred){ return ruta.some(function(el){ return el && el.nodeType === 1 && pred(el); }); };
    if (enRuta(function(el){ return el.matches && el.matches('#fv-pitch-dots .ep-pitch-dot[data-slot]'); })) return;
    if (enRuta(function(el){ return el.classList && el.classList.contains('fv-capa-swap'); })) return;
    // FV49: el panel derecho del modo muestra la ficha y la comparación con
    // sus botones: interactuar ahí no cancela el modo.
    if (enRuta(function(el){ return el.closest && el.closest('.fv-panelcol-libre'); })) return;
    // FV53B1: el titular de la lista que acaba de ser destino sigue en la ruta
    // del clic aunque el repintado haya reemplazado el nodo; no debe cancelar
    // el intercambio recién abierto.
    if (enRuta(function(el){ return el.closest && el.closest('.fv-plantel-tit .fv-fila'); })) return;
    salirIntercambio();
    pintar();
  });
  document.addEventListener('keydown', function(e){
    if (!D.abierto) return;
    if (e.key === 'Escape'){
      tipOcultar();
      if (D.flechaMarca){
        D.flechaMarca = null; D.prev = null; pintar(); e.preventDefault(); return;
      }
      const posiciones = D.host && D.host.querySelector('.fv-possel[open]');
      if (posiciones && !D.cmp && !D.pedidoAbierto && !D.panelConexion){
        posiciones.open = false;
        posiciones.querySelector('summary').focus();
        e.preventDefault();
        return;
      }
      if (D.pedidoAbierto){ fvPedidoCerrar(); e.preventDefault(); return; }
      if (D.enviadoAbierto){ fvEnviadoCerrar(); e.preventDefault(); return; }
      if (D.panelConexion){ D.panelConexion = false; pintar(); e.preventDefault(); return; }
      /* FV24B/FV49: en modo intercambio, Esc cierra la comparación y sigue
         esperando destino; otro Esc (o sin comparación) sale sin cambios. */
      if (D.cmp && D.cmp.tipo === 'intercambio'){
        D.cmp = null; pintar(); e.preventDefault(); return;
      }
      if (enModoIntercambio()){ fvIntercambioCancelar(); e.preventDefault(); return; }
      if (D.banca != null){ D.banca = null; D.cmp = null; D.ver = null; pintar(); e.preventDefault(); return; }
      if (D.cmp || D.ver != null){ D.cmp = null; D.ver = null; pintar(); e.preventDefault(); return; }
      // FV53B1: Escape cancela la selección de «Cambiar o intercambiar».
      if (D.modoCambio){
        D.modoCambio = null; D.sel = null; D.banca = null; D.cmp = null; D.ver = null;
        pintar(); e.preventDefault(); return;
      }
      if (D.menu){ D.menu = null; D.esqSel = null; D.varSel = null; D.indSlot = null; D.menuNivel = null; D.prev = null; D.auto = null; pintar(); e.preventDefault(); return; }
      if (!D.inline){ cerrar(); e.preventDefault(); }
      return;
    }
    if ((D.pedidoAbierto || D.enviadoAbierto) && e.key === 'Tab'){
      const focos = D.host ? Array.from(D.host.querySelectorAll('.fv-pedido-pop button:not([disabled])')) : [];
      if (!focos.length) return;
      const primero = focos[0], ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero){ ultimo.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === ultimo){ primero.focus(); e.preventDefault(); }
      return;
    }
    if (D.sel == null || D.sel === 0 || D.cmp || D.menu === 'alineacion' || focoEnCampo()) return;
    const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!paso) return;
    e.preventDefault();
    const m = D.mio;
    if (!m) return;
    const s = m.slots[D.sel];
    const v = esVertical();
    const dx = v ? -paso[1] : paso[0];
    const dy = v ? paso[0] : paso[1];
    const antes = { prof: s.prof, lat: s.lat, pos: s.pos, x: s.x, y: s.y };
    const casilla = D.sel;
    if (!moverACasilla(casilla, s.x + dx, s.y + dy)) return;
    D.modoCambio = null; D.modoIntercambio = null; D.banca = null;
    registrarMovimiento(casilla, antes);
    const avisoMov = D.avisoMov; D.avisoMov = null;
    if (avisoMov) msg(avisoMov, true);
    abrirIndividual(casilla);
    pintar();
  });
  document.addEventListener('pointerdown', function(e){
    if (!D.abierto || D.cmp || D.menu === 'alineacion' || D.modoIntercambio) return;
    const dot = (e.target && e.target.closest) ? e.target.closest('#fv-pitch-dots .ep-pitch-dot[data-slot]') : null;
    if (!dot || !D.mio) return;
    const casilla = Number(dot.dataset.slot);
    if (!(casilla > 0)) return;
    // Sin repintar: el clic (que llega después) elige el punto y el arrastre
    // mueve este mismo nodo. Repintar acá soltaría el punto que se arrastra.
    const s = D.mio.slots[casilla];
    _arrastre = {
      id: e.pointerId,
      casilla: casilla, campo: dot.closest('.ep-pitch-field'), punto: dot, slot: s,
      x0: e.clientX, y0: e.clientY, activo: false,
      antes: { prof: s.prof, lat: s.lat, pos: s.pos, x: s.x, y: s.y },
      prevSel: D.sel, prevVer: D.ver,
      prevModoCambio: D.modoCambio, prevModoIntercambio: D.modoIntercambio, prevBanca: D.banca,
    };
  });
  document.addEventListener('pointermove', function(e){
    if (!_arrastre) return;
    if (_arrastre.id != null && e.pointerId != null && e.pointerId !== _arrastre.id) return;
    if (!_arrastre.activo){
      if (Math.hypot(e.clientX - _arrastre.x0, e.clientY - _arrastre.y0) < 5) return;
      _arrastre.activo = true;
      D.sel = _arrastre.casilla;
      D.ver = null;
      // FV54: arrastrar cancela cualquier espera de cambio/intercambio/banca.
      D.modoCambio = null; D.modoIntercambio = null; D.banca = null;
      _arrastre.punto.classList.add('me', 'dragging');
    }
    if (e.cancelable) e.preventDefault();
    const u = util();
    if (!u) return;
    const v = esVertical();
    const celda = u.celdaDesdeCampo(_arrastre.campo, e.clientX, e.clientY, v);
    if (!celda) return;
    if (!moverACasilla(_arrastre.casilla, celda.x, celda.y)) return;
    const s = D.mio.slots[_arrastre.casilla];
    const px = u.pctX(s.x, s.y, v), py = u.pctY(s.x, s.y, v);
    _arrastre.punto.style.left = px + '%';
    _arrastre.punto.style.top = py + '%';
    moverOverlay(_arrastre.casilla, px, py);
    refrescarZonaNatural();
  });
  const soltar = function(){
    if (!_arrastre) return;
    const a = _arrastre;
    _arrastre = null;
    if (!a.activo) return;
    D.arrastrado = true;              // el clic que sigue no vuelve a elegir
    setTimeout(function(){ D.arrastrado = false; }, 0);
    _clicPendiente = Date.now() + MS_CLIC_TRAS_ARRASTRE;   // FV36: y no abre la ficha
    D.modoCambio = null; D.modoIntercambio = null; D.banca = null;
    registrarMovimiento(a.casilla, a.antes);
    if (a.aviso) msg(a.aviso, true);
    // FV54: al soltar se abre la Config. individual del jugador movido; el
    // aviso de cambiar/intercambiar solo existe con D.modoCambio.
    abrirIndividual(a.casilla);
    pintar();
  };
  /* SCROLLCANCHA: si el navegador cancela el gesto (p. ej. lo toma como scroll),
     no se registra el movimiento: se devuelve el jugador a su casilla y la
     seleccion/estado anterior. Sin jugador a medias ni seleccion colgada. */
  const cancelar = function(e){
    if (!_arrastre) return;
    if (e && e.pointerId != null && _arrastre.id != null && e.pointerId !== _arrastre.id) return;
    const a = _arrastre;
    _arrastre = null;
    if (!a.activo) return;
    if (a.slot && a.antes) Object.assign(a.slot, a.antes);
    D.sel = a.prevSel; D.ver = a.prevVer;
    D.modoCambio = a.prevModoCambio; D.modoIntercambio = a.prevModoIntercambio; D.banca = a.prevBanca;
    pintar();
  };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', cancelar);
  // FV36: en fase de captura, para que el clic no llegue a los data-onclick.
  document.addEventListener('click', function(e){
    if (clicTrasArrastreSuprimido(Date.now())){ e.preventDefault(); e.stopPropagation(); }
  }, true);
  // FV44: cada sección de la Config. individual es también zona de capa.
  // Un clic en cualquier punto de [data-fvcapa] cambia D.capa sin cortar la
  // propagación, así el control de adentro (cruz, ciclo, Marca a) hace lo suyo.
  // Solo se repinta acá si el clic fue en el fondo y la capa cambió.
  document.addEventListener('click', function(e){
    if (!D.abierto) return;
    const ruta = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
    const nodos = ruta.filter(function(el){ return el && el.nodeType === 1; });
    const seccion = nodos.find(function(el){ return el.matches && el.matches('[data-fvcapa]'); });
    if (!seccion) return;
    const capa = seccion.getAttribute('data-fvcapa');
    if (!capa || D.capa === capa) return;
    D.capa = capa;
    // Solo los controles de DENTRO de la sección hacen su propio repintado;
    // los ancestros (el velo del modal tiene data-onclick) no cuentan.
    const dentro = nodos.slice(0, nodos.indexOf(seccion));
    const enControl = dentro.some(function(el){
      return el.matches && el.matches('button,select,input,textarea,a,label,[data-onclick],[data-onchange],[data-oninput]');
    });
    if (!enControl) pintar();
  }, true);
  window.addEventListener('resize', function(){ if (D.abierto) pintar(); });
  // FV24: vista previa con el cursor o el foco sobre una opción.
  document.addEventListener('pointerover', function(e){
    if (!D.abierto) return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    // FV27: en el teléfono, una variante muestra su vista previa con toque largo
    // (el toque corto la aplica): el toque que empieza no la abre.
    // MARCAJE: en táctil la lista «Marca a» no deja línea de previa colgada:
    // el toque elige el rival y el clic la limpia.
    if (el && !(e.pointerType === 'touch' && (esVariantePrev(el) || esFilaRivalPrev(el)))) previewDe(el);
  });
  /* FV49: tooltip de estadísticas/habilidades con el cursor en escritorio. */
  document.addEventListener('pointerover', function(e){
    if (!D.abierto || e.pointerType === 'touch') return;
    const tip = e.target && e.target.closest ? e.target.closest('[data-mctip]') : null;
    if (tip){ tipMostrar(tip); return; }
    if (_tipTarget) tipOcultar();
  });
  document.addEventListener('pointerout', function(e){
    if (!D.abierto || e.pointerType === 'touch') return;
    const tip = e.target && e.target.closest ? e.target.closest('[data-mctip]') : null;
    if (!tip || _tipTarget !== tip) return;
    const dentro = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-mctip]') : null;
    if (dentro === tip) return;
    tipOcultar();
  });
  // FV27: toque largo sobre una variante → vista previa. Si el dedo se mueve
  // (desplazamiento) o se suelta antes, no hay vista previa y el toque corto aplica.
  document.addEventListener('pointerdown', function(e){
    if (!D.abierto) return;
    TOQUE_LARGO.activo = false;
    if (TOQUE_LARGO.timer){ clearTimeout(TOQUE_LARGO.timer); TOQUE_LARGO.timer = 0; }
    if (e.pointerType !== 'touch') return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    if (!esVariantePrev(el)) return;
    TOQUE_LARGO.x0 = e.clientX; TOQUE_LARGO.y0 = e.clientY;
    TOQUE_LARGO.timer = setTimeout(function(){
      TOQUE_LARGO.timer = 0;
      TOQUE_LARGO.activo = true;
      previewDe(el);
    }, MS_TOQUE_LARGO);
  });
  /* FV49: tooltip en táctil al mantener presionado (se cancela si el dedo se
     mueve o se suelta). */
  document.addEventListener('pointerdown', function(e){
    if (!D.abierto || e.pointerType !== 'touch') return;
    if (TIP.timer){ clearTimeout(TIP.timer); TIP.timer = 0; }
    TIP.activo = false;
    const tip = e.target && e.target.closest ? e.target.closest('[data-mctip]') : null;
    if (!tip) return;
    TIP.x0 = e.clientX; TIP.y0 = e.clientY;
    TIP.timer = setTimeout(function(){
      TIP.timer = 0;
      TIP.activo = true;
      tipMostrar(tip);
    }, MS_TOQUE_LARGO);
  });
  document.addEventListener('pointermove', function(e){
    if (!TIP.timer && !TIP.activo) return;
    if (e.pointerType === 'touch' && Math.hypot(e.clientX - TIP.x0, e.clientY - TIP.y0) > 10) tipOcultar();
  });
  const soltarTip = function(){
    if (TIP.timer){ clearTimeout(TIP.timer); TIP.timer = 0; }
    if (TIP.activo) tipOcultar();
  };
  document.addEventListener('pointerup', soltarTip);
  document.addEventListener('pointercancel', soltarTip);
  document.addEventListener('contextmenu', function(e){
    if ((TIP.timer || TIP.activo) && e.target && e.target.closest && e.target.closest('[data-mctip]')) e.preventDefault();
  });
  document.addEventListener('scroll', function(){ if (_tipTarget) tipOcultar(); }, true);
  document.addEventListener('pointermove', function(e){
    if (!TOQUE_LARGO.timer || e.pointerType !== 'touch') return;
    if (Math.hypot(e.clientX - TOQUE_LARGO.x0, e.clientY - TOQUE_LARGO.y0) > 10){
      clearTimeout(TOQUE_LARGO.timer); TOQUE_LARGO.timer = 0;
    }
  });
  const soltarToque = function(){
    if (TOQUE_LARGO.timer){ clearTimeout(TOQUE_LARGO.timer); TOQUE_LARGO.timer = 0; }
    // Al soltar el dedo tras el toque largo se quita la vista previa. El clic
    // que llega después no aplica nada (fvEsqVariante revisa TOQUE_LARGO.activo).
    if (TOQUE_LARGO.activo) limpiarPreview();
  };
  document.addEventListener('pointerup', soltarToque);
  document.addEventListener('pointercancel', soltarToque);
  document.addEventListener('pointerout', function(e){
    if (!D.abierto) return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    if (!el) return;
    const destino = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget : null;
    if (esFilaRivalPrev(el)){
      // Salir de una fila de «Marca a» limpia su previa al instante; si se
      // entra en otra, el pointerover siguiente dibuja la nueva (sin arrastrar
      // la anterior). Moverse entre los hijos de la misma fila no cuenta.
      if (destino && el.contains && el.contains(destino)) return;
      limpiarPreviewRival(el);
      return;
    }
    const dentro = destino ? destino.closest('[data-fvprev]') : null;
    // FV42: pasar de una variante a otra no limpia nada (sin parpadeo); si el
    // cursor sale del todo, limpiarPreview deja las fichas de la formación vigente.
    if (dentro && esVariantePrev(dentro)) return;
    // FV49: el hueco entre dos botones de la misma rejilla (relatedTarget es el
    // contenedor, p. ej. .fv-esq-vars) no es una salida: se conserva la última
    // vista previa en vez de volver a la formación por defecto.
    if (destino && el.parentElement && el.parentElement.contains(destino)) return;
    if (!dentro) limpiarPreview();
  });
  /* MARCAJE: pointerleave (sin propagación) equivalente al pointerout de la
     fila: al salir de la fila se limpia la línea de su rival. */
  document.addEventListener('pointerleave', function(e){
    if (!D.abierto) return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev^="rival|"]') : null;
    if (!el) return;
    const destino = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget : null;
    if (destino && el.contains && el.contains(destino)) return;
    limpiarPreviewRival(el);
  }, true);
  // FV34: el foco solo abre la vista previa con teclado (:focus-visible). Un
  // clic de puntero enfoca el botón sin mostrar nada, y el foco que pintar()
  // devuelve tras aplicar una opción tampoco.
  document.addEventListener('focusin', function(e){
    if (!D.abierto || _restaurandoFoco) return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    if (el && esFocoVisible(el)) previewDe(el);
  });
  document.addEventListener('focusout', function(e){
    if (!D.abierto) return;
    const el = e.target && e.target.closest ? e.target.closest('[data-fvprev]') : null;
    if (!el) return;
    if (esFilaRivalPrev(el)){
      // blur/leave de una fila de «Marca a»: se borra en el acto. Si el foco
      // pasa a otra fila, su focusin dibuja la previa nueva.
      const otra = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-fvprev^="rival|"]') : null;
      if (otra && el.contains && el.contains(otra)) return;
      limpiarPreviewRival(el);
      return;
    }
    const dentro = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-fvprev]') : null;
    if (!dentro) limpiarPreview();
  });
}

/* ---------- handlers (data-on*) ---------- */
function fvFondo(e){ if (e && e.target === e.currentTarget) cerrar(); }
function fvPedidoAbrir(el){
  if (D.pedidoAbierto){ fvPedidoCerrar(); return; }
  _pedidoFocus = el || document.activeElement;
  D.pedidoAbierto = true;
  D.enviadoAbierto = false;
  pintar();
  const cerrarBtn = D.host && D.host.querySelector('.fv-pedido-pop .fv-pedido-cerrar');
  if (cerrarBtn) cerrarBtn.focus();
  else {
    const contador = D.host && D.host.querySelector('.fv-pedido-contador');
    if (contador) contador.focus();
  }
}
function fvPedidoCerrar(){
  const origen = _pedidoFocus;
  D.pedidoAbierto = false;
  pintar();
  const foco = origen && origen.isConnected ? origen : (D.host && D.host.querySelector('.fv-pedido-contador'));
  if (foco) foco.focus();
  _pedidoFocus = null;
}
function fvPedidoFondo(e){ if (e && e.target === e.currentTarget) fvPedidoCerrar(); }
function fvEnviadoAbrir(el){
  if (D.enviadoAbierto){ fvEnviadoCerrar(); return; }
  _enviadoFocus = el || document.activeElement;
  D.enviadoAbierto = true;
  D.pedidoAbierto = false;
  pintar();
  const cerrarBtn = D.host && D.host.querySelector('.fv-enviado-pop .fv-pedido-cerrar');
  if (cerrarBtn) cerrarBtn.focus();
  else {
    const contador = D.host && D.host.querySelector('.fv-pedido-enviado');
    if (contador) contador.focus();
  }
}
function fvEnviadoCerrar(){
  const origen = _enviadoFocus;
  D.enviadoAbierto = false;
  pintar();
  const foco = origen && origen.isConnected ? origen : (D.host && D.host.querySelector('.fv-pedido-enviado'));
  if (foco) foco.focus();
  _enviadoFocus = null;
}
function fvEnviadoFondo(e){ if (e && e.target === e.currentTarget) fvEnviadoCerrar(); }
function fvCerrar(){ D.auto = null; cerrar(); }
function fvReintentar(){
  D.error = null; D.firma = null; D.fallos = 0;
  consultar(true).then(programar, programar);
}
function fvConexionPanel(){
  if (!puedeConfigurarConexion()) return;
  D.panelConexion = !D.panelConexion;
  D.probado = false;
  pintar();
}
function fvCerrarConexion(){ D.panelConexion = false; pintar(); }
/* CANCHAMOVIL: alterna la cancha compacta / a todo el ancho en el teléfono.
   Solo cambia la vista: no toca selección, borrador ni la cola de cambios. */
function fvCanchaToggle(){
  D.canchaGrande = !D.canchaGrande;
  guardarCanchaGrande(D.canchaGrande);
  pintar();
}
async function fvProbar(){
  D.probado = true;
  await consultar(true);
  programar();
  pintar();
}
function fvUrl(valor){
  const v = String(valor || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(v)){
    msg('La URL del puente tiene que empezar con http:// (por ejemplo http://127.0.0.1:8765).', true);
    pintar();
    return;
  }
  D.url = v;
  try { localStorage.setItem(CLAVE_URL, v); } catch(e){}
  D.error = null; D.firma = null;
  D.probado = false;
  consultar(true).then(programar, programar);
}
function fvPunto(el){
  if (!puedeEditar() || !el || !el.dataset || D.arrastrado) return;
  const casilla = Number(el.dataset.slot);
  if (D.modoIntercambio){
    if (D.cmp && D.cmp.tipo !== 'intercambio') return;
    elegirDestinoIntercambio(casilla);
    pintar();
    return;
  }
  if (D.cmp) return;
  tocarTitular(casilla);
  pintar();
}
function fvFila(el){
  if (!puedeEditar() || !el || !el.dataset || !D.mio) return;
  // FV53B1: en modo Intercambiar la comparación abierta deja cambiar al
  // segundo tocando otro titular; el resto de comparaciones bloquea la lista.
  const comparandoInt = !!(D.cmp && D.cmp.tipo === 'intercambio' && D.modoIntercambio);
  if (D.cmp && !comparandoInt) return;
  const indice = Number(el.dataset.idx);
  const casilla = casillaDe(D.mio, indice);
  if (casilla >= 0 && casilla <= 10){
    // FV24B: tocar un titular del plantel hace lo mismo que su punto.
    if (D.banca != null){ abrirCmp(casilla, D.banca); pintar(); return; }
    // FV53B1: con un titular elegido, otro titular de la lista es destino del
    // mismo intercambio que el botón «Intercambiar».
    if (D.modoIntercambio){ elegirDestinoIntercambio(casilla); pintar(); return; }
    if (D.modoCambio){ elegirTitularSwap(casilla); pintar(); return; }
    if (D.menu === 'individual' && D.indSlot === casilla) cerrarIndividual();
    else abrirIndividual(casilla);
  } else {
    // En modo Intercambiar solo valen los titulares; la banca no participa.
    if (D.modoIntercambio) return;
    if (enPartido() && D.mio.cambiosRestantes != null && D.mio.cambiosRestantes <= 0){
      msg('Sin cambios disponibles: no quedan sustituciones.', true);
      pintar();
      return;
    }
    tocarBanca(indice);
  }
  pintar();
}
function fvSelPos(valor){
  const m = D.mio;
  if (!puedeEditar() || !m || D.sel == null || D.sel === 0 || !valor) return;
  const s = m.slots[D.sel];
  if (s.pos === valor) return;
  const u = util();
  if (u && !u.puedeAsignar(m.slots, valor, s)){
    // FV8: la otra familia de medio por banda sale gris en el juego y tampoco
    // se puede elegir acá.
    const familia = u.FAMILIA_BANDA ? u.FAMILIA_BANDA[valor] : null;
    const banda = u.SIGLA_BANDA ? u.SIGLA_BANDA[valor] : null;
    const modo = (u.bandasBaseDe && banda) ? u.bandasBaseDe(m.slots)[banda] : null;
    if (familia && modo && modo !== familia){
      msg('Esta formación usa ' + (modo === 'dl' ? 'DLI/DLD' : 'CIZ/CDR') + ' en esa banda: ' + valor + ' no se puede elegir.', true);
    } else {
      msg('Esa posición no se puede usar: la línea ya está completa.', true);
    }
    pintar();
    return;
  }
  const antes = { prof: s.prof, lat: s.lat, pos: s.pos, x: s.x, y: s.y };
  s.pos = valor;
  registrarMovimiento(D.sel, antes);
  pintar();
}
function fvCancelarSeleccion(){
  if (enModoIntercambio()){ fvIntercambioCancelar(); return; }
  if (D.menu === 'individual' && D.indSlot != null && D.cmp == null && D.banca == null){
    cerrarIndividual();
    pintar();
    return;
  }
  D.sel = null; D.banca = null; D.cmp = null; D.ver = null;
  D.indSlot = null;
  D.modoCambio = null;
  pintar();
}
function fvCancelar(){
  if (D.order.length || D.sent.length){
    if (bloqueadoPorPedido()) return;
    cancelarCambiosPendientes();
    D.sel = null; D.banca = null; D.cmp = null; D.ver = null;
    D.modoCambio = null; D.modoIntercambio = null; D.indSlot = null;
    D.flechaMarca = null; D.auto = null; D.esqSel = null; D.varSel = null;
    if (D.menu === 'individual'){ D.menu = null; D.menuNivel = null; }
    D.prev = D.menu === 'alineacion' && D.mio ? previewFormacionVigente(D.mio) : null;
    guardarBorradorDefecto();
    pintar();
    if (!esBaseDefecto() && !D.order.length && !D.sent.length && D.releerPendiente) consultar(true);
    return;
  }
  fvCancelarSeleccion();
}
function fvFichaCerrar(){
  D.cmp = null; D.ver = null;
  pintar();
  if (enModoIntercambio()) enfocarPrimerDestino();
}
function fvCmpVolver(){
  D.cmp = null;
  pintar();
  if (enModoIntercambio()) enfocarPrimerDestino();
}
function fvCmpConfirmar(){
  if (!puedeEditar()) return;
  if (D.cmp && D.cmp.tipo === 'intercambio'){
    const a = D.cmp.a, b = D.cmp.b;
    const antes = capturarPuntos();
    const ok = confirmarIntercambio();
    pintar({ antes: antes, bloquear: !!ok, intercambio: ok ? { a: a, b: b } : null });
    if (enModoIntercambio()) enfocarPrimerDestino();
    return;
  }
  confirmarCmp();
}
function fvCapa(el){
  const cual = el && el.dataset ? el.dataset.c : null;
  if (!cual) return;
  D.capa = D.capa === cual ? 'estado' : cual;
  pintar();
}
function fvMenu(el){
  const clave = el && el.dataset ? el.dataset.m : null;
  if (!clave) return;
  // FV24E: el rival se puede consultar en solo lectura; el resto de menús edita.
  if (!puedeEditar() && clave !== 'rival') return;
  D.menu = D.menu === clave ? null : clave;
  if (D.menu !== 'individual') D.indSlot = null;
  // R5: la propuesta de Alineación auto. solo vive dentro de Alineación; al
  // cambiar de submenú se cierra y descarta.
  if (D.menu !== 'alineacion') D.auto = null;
  D.menuNivel = null; D.prev = null; D.flechaMarca = null;
  D.esqSel = null; D.varSel = null;
  D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
  D.modoCambio = null;
  // FV42: Alineación abre siempre con las fichas de la formación vigente.
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente();
  pintar();
  if (D.menu === 'alineacion') cargarVariantes().then(function(){
    if (D.menu === 'alineacion'){
      if (!D.prev) D.prev = previewFormacionVigente();
      pintar();
    }
  });
}
function fvModo(modo){ cambiarModoFormacion(modo); }
function fvVolver(){
  if (!puedeEditar() && D.menu !== 'rival') return;
  D.flechaMarca = null;
  if (D.menuNivel){ D.menuNivel = null; D.prev = null; pintar(); return; }
  if (D.menu === 'individual' && D.indSlot != null){ cerrarIndividual(); pintar(); return; }
  D.menu = null; D.esqSel = null; D.varSel = null; D.prev = null;
  D.auto = null;
  pintar();
}
function enfocarDeshacer(){
  const btn = D.host && D.host.querySelector ? D.host.querySelector('.fv-pedido-deshacer') : null;
  if (btn && !btn.disabled){ try { btn.focus({ preventScroll: true }); } catch(e){ try { btn.focus(); } catch(e2){} } }
}
function fvDeshacer(el){
  if (!el || !el.dataset) return;
  deshacer(Number(el.dataset.k));
  enfocarDeshacer();
}
function fvCancelarEnviado(el){
  if (!el || !el.dataset || bloqueadoPorPedido()) return;
  const it = D.sent.splice(Number(el.dataset.k), 1)[0];
  if (it && typeof it.undo === 'function') it.undo();
  sincronizarModoAuto(D.mio);
  msg('Cancelado: no se aplicará en el juego.');
  pintar();
  if (!esDefecto() && !D.order.length && !D.sent.length && D.releerPendiente) consultar(true);
}
function fvRestablecer(){
  if (!puedeEditar()) return;
  if (!D.order.length) return;
  // FV52: Deshacer revierte el último cambio y conserva submenú, jugador y
  // scroll; el foco vuelve al propio botón Deshacer tras el repintado.
  const k = D.order.length - 1;
  deshacer(k);
  enfocarDeshacer();
}
function fvEsqEsquema(el){
  if (!el || !el.dataset || !puedeEditar()) return;
  D.esqSel = Number(el.dataset.i); D.varSel = null;
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente();
  pintar();
}
function fvEsqVolver(){
  if (!puedeEditar()) return;
  D.esqSel = null; D.varSel = null;
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente();
  pintar();
}
function fvEsqVariante(el){
  // FV27: el toque largo solo abre la vista previa; no aplica la variante.
  if (TOQUE_LARGO.activo){ TOQUE_LARGO.activo = false; return; }
  if (!el || !el.dataset || !puedeEditar()) return;
  /* R9: al abrir Alineación el esquema activo se deduce del catálogo pero
     D.esqSel puede estar vacío; clicar una variante sin haber tocado antes un
     esquema tiene que aplicar esa variante igual que si se hubiera elegido. */
  const cat = D.variantes;
  if (D.esqSel == null){
    let sel = null;
    const p = String(el.dataset.fvprev || '').split('|');
    if (p[0] === 'variante' && p[1] != null && p[1] !== ''){
      const i = Number(p[1]);
      if (cat && cat.esquemas && cat.esquemas[i]) sel = i;
    }
    if (sel == null && cat && cat.esquemas && D.mio && D.mio.slots && PES5_PLANTILLA.esquemaActualDe){
      const codigos = D.mio.slots.slice(0, 11).map(function(s){ return Number(s && s.codigo); });
      const siglas = D.mio.slots.slice(0, 11).map(function(s){ return s && s.pos; });
      const act = PES5_PLANTILLA.esquemaActualDe(cat, codigos, siglas);
      if (act && cat.esquemas[act.e]) sel = act.e;
    }
    D.esqSel = sel == null ? 0 : sel;
  }
  D.varSel = Number(el.dataset.i);
  // R5: aplicar una variante cambia la formación: la propuesta auto abierta se
  // cierra y se descarta.
  D.auto = null;
  // FV27/FV52: posiciones reales de ANTES del cambio (la previa no mueve los
  // puntos): el FLIP parte de ellas y bloquea la ventana mientras dura.
  const antesPuntos = capturarPuntos();
  aplicarVariante();
  pintar({ antes: antesPuntos, bloquear: true });
}
/* ---------- Alineación auto. (FV30) ----------
   El cálculo vive en js/alineacion-auto.js (puro). Acá se arma el modelo con
   los datos de la formación, se muestra la vista previa con el motivo de cada
   cambio y se aplica: cada cambio entra al pedido como uno normal
   (intercambiar / aplicarCambio), así se puede deshacer uno por uno. */
function autoJugadores(m){
  const out = {};
  for (let i = 0; i < 32; i++){
    const j = jugadorDe(m, i);
    if (j && j.stats) out[i] = { name: j.name, dorsal: j.dorsal, primaryPos: j.primaryPos, positions: j.positions || {}, stats: j.stats, sec: j.sec || {}, foot: j.foot, side: j.side };
  }
  return out;
}
function autoRestantes(m){ return m.cambiosRestantes != null ? m.cambiosRestantes : totalCambiosDe(m); }
function fvAutoAbrir(){
  if ((esDefecto() || D.fuente === 'programado') || !puedeEditar() || !D.mio) return;
  D.auto = { fase: 'menu', modo: null, cambios: [], marcados: [], como: false };
  D.msg = null;
  pintar();
}
function fvAutoCerrar(){
  D.auto = null;
  pintar();
}
function fvAutoComo(){
  if (!D.auto) D.auto = { fase: 'menu', modo: null, cambios: [], marcados: [], como: false };
  D.auto.como = !D.auto.como;
  pintar();
}
function fvAutoCalcular(modo){
  const m = D.mio;
  if ((esDefecto() || D.fuente === 'programado') || !puedeEditar() || !m || !window.ALINEACION_AUTO) return;
  if (modo !== 'acomodar' && modo !== 'mejor') return;
  // R5: solo una abierta a la vez. Pulsar la abierta la cierra y descarta sus
  // propuestas; pulsar la otra reemplaza el estado (no se acumulan).
  if (D.auto && D.auto.modo === modo && (D.auto.fase === 'vista' || D.auto.fase === 'vacio')){
    D.auto = null;
    D.msg = null;
    pintar();
    return;
  }
  const como = !!(D.auto && D.auto.como);
  const jugadores = autoJugadores(m);
  let faltan = 0;
  for (let c = 0; c < 11; c++) if (!jugadores[m.orden[c]]) faltan++;
  if (faltan){
    D.auto = null;
    msg('Faltan datos de algún titular en el plantel: no puedo armar la alineación.', true);
    pintar();
    return;
  }
  const partido = enPartido();
  const res = window.ALINEACION_AUTO.mejorOnce({
    orden: m.orden.slice(),
    siglas: m.slots.slice(0, 11).map(function(s){ return s.pos; }),
    cond: m.cond || [],
    fat: m.fat || [],
    enPartido: partido,
    cambiosRestantes: partido ? autoRestantes(m) : null,
    salidos: (m.cola || []).map(function(q){ return q.sale; }),
  }, jugadores, { modo: modo, nombre: function(i){ return nombreDe(m, i); } });
  D.auto = {
    fase: res.cambios.length ? 'vista' : 'vacio',
    modo: modo, cambios: res.cambios,
    marcados: res.cambios.map(function(){ return true; }),
    como: como, resalta: null,
  };
  D.msg = null;
  pintar();
}
function fvAutoMarcar(el){
  if (!D.auto || !el || !el.dataset) return;
  const i = Number(el.dataset.i);
  if (!(i >= 0) || i >= D.auto.marcados.length) return;
  D.auto.marcados[i] = !!el.checked;
  const n = D.auto.marcados.filter(Boolean).length;
  const boton = D.host ? D.host.querySelector('.fv-auto-aplicar') : null;
  if (boton){
    boton.disabled = n === 0;
    boton.textContent = 'Aplicar ' + n + (n === 1 ? ' cambio' : ' cambios');
  }
  refrescarCancha();
}
/* FV30B: al pasar el cursor (o mantener pulsado en el celular) sobre un ítem,
   se resaltan solo sus casillas en la cancha. */
function fvAutoResaltar(el){
  if (!D.auto || D.auto.fase !== 'vista') return;
  const i = el && el.dataset ? Number(el.dataset.i) : NaN;
  const nuevo = (i >= 0 && i < D.auto.cambios.length) ? i : null;
  if (D.auto.resalta === nuevo) return;
  D.auto.resalta = nuevo;
  refrescarCancha();
}
/* Salir de un ítem solo cuenta si el cursor deja también al ítem entero. */
function fvAutoSalir(el, ev){
  const hasta = ev && ev.relatedTarget;
  if (el && hasta && el.contains && el.contains(hasta)) return;
  fvAutoResaltar(null);
}
/* FV30B: la cancha muestra el once propuesto solo con los cambios marcados
   (ficha con el dorsal, como las variantes). Los que no están marcados no se
   dibujan; el resaltado atenúa lo que no es del ítem en foco. */
function autoCapaHTML(m, v){
  const u = util();
  const a = D.auto;
  if (!u || !m || !a || a.fase !== 'vista') return '';
  const partido = enPartido();
  let sim = m.orden.slice();
  a.cambios.forEach(function(c, i){
    if (!a.marcados[i]) return;
    if (!autoEncaja(sim, c, partido)) return;
    sim = window.ALINEACION_AUTO.aplicarOps(sim, c.ops);
  });
  const enFoco = (a.resalta != null && a.cambios[a.resalta]) ? a.cambios[a.resalta].casillas : null;
  let h = '';
  // R5: en Alineación la cancha lleva siempre las fichas doradas (FV42); con
  // una propuesta abierta se dibujan las 11 fichas del once propuesto.
  if (D.menu === 'alineacion'){
    for (let c = 0; c <= 10; c++){
      const s = m.slots[c];
      if (!s) continue;
      const idx = sim[c];
      const j = jugadorDe(m, idx);
      const dorsal = j && j.dorsal != null ? j.dorsal : '';
      const pos = 'left:' + u.pctX(s.x, s.y, v) + '%;top:' + u.pctY(s.x, s.y, v) + '%';
      const clase = 'fv-prev-prof fv-prev-ficha' + (enFoco ? (enFoco.indexOf(c) >= 0 ? ' is-hl' : ' is-dim') : '');
      h += '<span class="' + clase + '" style="' + pos + '">'
        + '<span class="fv-prev-num">' + esc(dorsal) + '</span></span>';
      if (esProgramado()) h += condDesconocidaHTML(pos, null, true);
      else if (typeof condMini === 'function' && idx != null && m.cond){
        const cond = m.cond[idx];
        if (cond != null) h += condMini(cond, pos, m.sem ? m.sem[idx] : null);
      }
    }
    return h ? '<div class="fv-prevcapa">' + h + '</div>' : '';
  }
  for (let c = 0; c <= 10; c++){
    if (sim[c] === m.orden[c]) continue;
    const s = m.slots[c];
    if (!s) continue;
    const j = jugadorDe(m, sim[c]);
    const dorsal = j && j.dorsal != null ? j.dorsal : '';
    const clase = 'fv-prev-prof fv-prev-ficha' + (enFoco ? (enFoco.indexOf(c) >= 0 ? ' is-hl' : ' is-dim') : '');
    h += '<span class="' + clase + '" style="left:' + u.pctX(s.x, s.y, v) + '%;top:' + u.pctY(s.x, s.y, v) + '%">'
      + '<span class="fv-prev-num">' + esc(dorsal) + '</span></span>';
  }
  return h ? '<div class="fv-prevcapa">' + h + '</div>' : '';
}
/* Texto de una línea del motivo: lo escapado, con **nombre** en negrita. */
function autoLineaHTML(texto){
  return esc(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
/* Un cambio se aplica solo si la formación sigue como cuando se calculó: las
   casillas tienen los mismos jugadores. Devuelve la formación después del
   cambio, o null si ya no encaja (entonces no se toca nada). */
function autoEncaja(sim, c, partido){
  const s = sim.slice();
  for (let k = 0; k < c.ops.length; k++){
    const o = c.ops[k];
    if (o.tipo === 'intercambio'){
      if (s[o.casillaA] !== o.esperado.a || s[o.casillaB] !== o.esperado.b) return null;
      const t = s[o.casillaA]; s[o.casillaA] = s[o.casillaB]; s[o.casillaB] = t;
    } else {
      if (s[o.casilla] !== o.esperado.a) return null;
      if (!partido){
        const pos = s.indexOf(o.entra);
        if (pos <= 10) return null;
        s[o.casilla] = o.entra; s[pos] = o.esperado.a;
      }
    }
  }
  return s;
}
function fvAutoAplicar(){
  const a = D.auto, m = D.mio;
  if ((esDefecto() || D.fuente === 'programado') || !a || a.fase !== 'vista' || !m || !puedeEditar()) return;
  const antes = capturarPuntos();
  const partido = enPartido();
  let sim = m.orden.slice();
  let aplicados = 0, omitidos = 0;
  a.cambios.forEach(function(c, i){
    if (!a.marcados[i]) return;
    const nuevo = autoEncaja(sim, c, partido);
    if (!nuevo){ omitidos++; return; }
    const n0 = D.order.length;
    c.ops.forEach(function(o){
      if (o.tipo === 'intercambio') intercambiar(o.casillaA, o.casillaB);
      else aplicarCambio(o.casilla, o.entra);
    });
    if (D.order.length > n0){ aplicados++; sim = nuevo; }
    else omitidos++;
  });
  D.auto = null;
  if (D.menu === 'alineacion' && D.mio) D.prev = previewFormacionVigente();
  pintar({ antes: antes });
  if (!aplicados && !omitidos) msg('No marcaste ningún cambio.', true);
  else {
    let txt = aplicados ? ('Se agregaron ' + aplicados + (aplicados === 1 ? ' cambio' : ' cambios') + ' al pedido. Se deshacen uno por uno.') : 'No se agregó ningún cambio.';
    if (omitidos) txt += ' ' + omitidos + (omitidos === 1 ? ' no se aplicó' : ' no se aplicaron') + ' porque la formación cambió.';
    msg(txt, !aplicados || omitidos > 0);
  }
  pintar();
}
/* R5: Alineación auto. dentro del submenú Alineación, en una caja con dos
   desplegables (solo una abierta a la vez). Cerrados no calculan vista previa. */
function autoOpcionHTML(num, modo, nombre, resumen){
  const a = D.auto;
  const abierto = !!(a && a.modo === modo && (a.fase === 'vista' || a.fase === 'vacio'));
  const m = D.mio;
  let cuerpo = '';
  if (abierto){
    if (a.fase === 'vacio'){
      cuerpo = '<div class="fv-auto-body"><p class="fv-hint">Tu alineación ya es la mejor según estas reglas.</p>'
        + '<div class="fv-auto-acciones"><button type="button" class="ep-btn" data-onclick="fvAutoCerrar()">Cancelar</button></div></div>';
    } else {
      const n = a.marcados.filter(Boolean).length;
      cuerpo = '<div class="fv-auto-body">'
        + '<p class="fv-hint">' + esc(nombre) + ': ' + a.cambios.length + (a.cambios.length === 1 ? ' cambio propuesto.' : ' cambios propuestos.') + '</p>'
        + '<ul class="fv-auto-lista">'
        + a.cambios.map(function(c, i){
          const op = c.ops[0];
          const idx = op.tipo === 'cambio' ? op.entra : op.esperado.b;
          const j = m ? jugadorDe(m, idx) : null;
          const dorsal = j && j.dorsal != null ? j.dorsal : '';
          return '<li class="fv-auto-item' + (a.resalta === i ? ' is-hl' : '') + '" data-i="' + i + '"'
            + ' data-onmouseover="fvAutoResaltar(this)" data-onmouseout="fvAutoSalir(this, event)" data-onpointerdown="fvAutoResaltar(this)">'
            + '<label><input type="checkbox" data-onchange="fvAutoMarcar(this)" data-i="' + i + '"' + (a.marcados[i] ? ' checked' : '') + '>'
            + '<span class="fv-auto-dorsal">' + esc(dorsal) + '</span>'
            + '<span class="fv-auto-motivo"><strong class="fv-auto-cab">' + esc(c.cabecera) + '</strong>'
            + '<ul class="fv-auto-lineas">' + c.lineas.map(function(l){ return '<li>' + autoLineaHTML(l) + '</li>'; }).join('') + '</ul></span></label></li>';
        }).join('')
        + '</ul>'
        + '<div class="fv-auto-acciones">'
        + '<button type="button" class="ep-btn" data-onclick="fvAutoCerrar()">Cancelar</button>'
        + '<button type="button" class="ep-btn fv-auto-aplicar" data-onclick="fvAutoAplicar()"' + (n ? '' : ' disabled') + '>Aplicar ' + n + (n === 1 ? ' cambio' : ' cambios') + '</button>'
        + '</div></div>';
    }
  }
  const res = abierto && a.fase === 'vista' && a.cambios
    ? a.cambios.length + (a.cambios.length === 1 ? ' cambio' : ' cambios')
    : resumen;
  const boton = modo === 'acomodar'
    ? '<button type="button" class="fv-auto-toggle" data-onclick="fvAutoCalcular(\'acomodar\')" aria-expanded="' + abierto + '">'
    : '<button type="button" class="fv-auto-toggle" data-onclick="fvAutoCalcular(\'mejor\')" aria-expanded="' + abierto + '">';
  return '<div class="fv-auto-drop' + (abierto ? ' is-abierto' : '') + '">' + boton
    + '<span class="fv-auto-num">' + num + '</span>'
    + '<span class="fv-auto-toggle-nombre">' + esc(nombre) + '</span>'
    + '<span class="fv-auto-toggle-res">' + esc(res) + '</span>'
    + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>'
    + '</button>' + cuerpo + '</div>';
}
function autoPanelHTML(){
  const a = D.auto;
  const icono = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>';
  const comoAbierto = !!(a && a.como);
  const reglas = (typeof window !== 'undefined' && window.ALINEACION_AUTO && window.ALINEACION_AUTO.REGLAS) || [];
  let h = '<section class="fv-auto-box" aria-label="Alineación auto.">'
    + '<div class="fv-auto-box-head">' + icono + '<span>Alineación auto.</span></div>'
    + '<p class="fv-hint">Toca una opción para ver los cambios que haría. Solo una abierta a la vez.</p>'
    + autoOpcionHTML('1', 'acomodar', 'Acomodar titulares', 'mismos 11')
    + autoOpcionHTML('2', 'mejor', 'Mejor once', 'con suplentes')
    + '<button type="button" class="ep-btn fv-auto-como" data-onclick="fvAutoComo()" aria-expanded="' + comoAbierto + '">¿Cómo decide?</button>';
  if (comoAbierto) h += '<ol class="fv-auto-reglas">' + reglas.map(function(r){ return '<li>' + esc(r) + '</li>'; }).join('') + '</ol>';
  h += '</section>';
  return h;
}
/* Un solo handler para los botones ‹ › de los ajustes: el grupo (equipo,
   config. individual o modo) y la clave viajan en data-*. */
function fvCiclo(el){
  if (!el || !el.dataset) return;
  const grupo = el.dataset.g, clave = el.dataset.k, delta = Number(el.dataset.d);
  if (grupo === 'ajuste') fvAjuste(clave, delta);
  else if (grupo === 'ind') fvIndAjuste(clave, delta);
  else if (grupo === 'estrategia') fvEstrategiaCiclo(clave, delta);
  else if (grupo === 'libero') fvLiberoCiclo(delta);
}
function fvAjuste(clave, delta){
  const m = D.mio;
  if (!puedeEditar() || !m) return;
  const def = AJUSTES.find(function(a){ return a[0] === clave; });
  if (!def) return;
  const lista = def[3];
  const antes = m.aj[def[0]] || 0;
  const liberoAntes = m.aj.libero;
  const nuevo = (antes + (Number(delta) >= 0 ? 1 : -1) + lista.length) % lista.length;
  m.aj[def[0]] = nuevo;
  const ops = [{ op: 'campo', nombre: def[1], valor: nuevo }];
  let extra = '';
  if (def[0] === 'sistema' && nuevo === 1){
    const libre = m.aj.libero;
    const valido = libre >= 1 && libre <= 10 && m.slots[libre] && ['CT', 'LIB'].indexOf(m.slots[libre].pos) >= 0;
    if (!valido){
      const ct = m.slots.findIndex(function(s, i){ return i > 0 && (s.pos === 'CT' || s.pos === 'LIB'); });
      if (ct > 0){
        m.aj.libero = ct;
        ops.push({ op: 'campo', nombre: 'libero', valor: ct });
        extra = ' · líbero: ' + nombreDe(m, m.orden[ct]);
      }
    }
  }
  pedir(def[2] + ': ' + lista[nuevo] + extra,
    function(){ m.aj[def[0]] = antes; m.aj.libero = liberoAntes; },
    ops, 'ajuste:' + def[0], nuevo, antes);
  pintar();
}
function fvLibero(valor){
  const m = D.mio;
  if (!puedeEditar() || !m) return;
  const casilla = Number(valor);
  if (!(casilla >= 1 && casilla <= 10)) return;
  const antes = m.aj.libero;
  m.aj.libero = casilla;
  pedir('Líbero: ' + nombreDe(m, m.orden[casilla]),
    function(){ m.aj.libero = antes; },
    [{ op: 'campo', nombre: 'libero', valor: casilla }], 'libero', casilla, antes);
  pintar();
}
/* FV49: Líbero con el mismo control ‹ valor › que las demás filas; recorre
   solo las casillas CT/LIB titulares habilitadas del equipo. */
function fvLiberoCiclo(delta){
  const m = D.mio;
  if (!puedeEditar() || !m) return;
  const cts = m.slots.map(function(s, i){ return { s: s, i: i }; })
    .filter(function(o){ return o.i > 0 && (o.s.pos === 'CT' || o.s.pos === 'LIB'); });
  if (!cts.length) return;
  const paso = Number(delta) >= 0 ? 1 : -1;
  const actual = cts.findIndex(function(o){ return o.i === m.aj.libero; });
  const siguiente = actual < 0
    ? (paso > 0 ? 0 : cts.length - 1)
    : (actual + paso + cts.length) % cts.length;
  fvLibero(cts[siguiente].i);
}
/* FV49: desde la Config. individual del titular, elegir un suplente/reserva
   para ir a la comparación con Confirmar. Mismas reglas que la banca. */
function fvCambiarPorSuplente(){
  const m = D.mio;
  if (!puedeEditar() || !m) return;
  if (D.menu !== 'individual' || D.indSlot == null) return;
  if (enPartido() && m.cambiosRestantes != null && m.cambiosRestantes <= 0){
    msg('Sin cambios disponibles: no quedan sustituciones.', true);
    pintar();
    return;
  }
  const casilla = D.indSlot;
  D.menu = null; D.indSlot = null; D.menuNivel = null;
  D.ver = null; D.banca = null; D.cmp = null; D.prev = null; D.flechaMarca = null;
  D.sel = casilla;
  // FV53B1: el flujo acepta suplente/reserva (cambio) u otro titular (intercambio).
  D.modoCambio = { casilla: casilla };
  pintar();
}
/* R4: las flechas ‹ › de AUTO 1/2/3 recorren los 11 códigos válidos y delegan
   en fvEstrategia (mismo pedido, mismo pendiente y mismo deshacer). Si el juego
   traía un código A/B (11 o 12), el valor se muestra de solo lectura y la
   primera flecha entra por el extremo válido correspondiente. */
function fvEstrategiaCiclo(clave, delta){
  const m = D.mio;
  if (!puedeEditar() || !m) return;
  const k = Number(clave);
  if (!(k >= 1 && k <= 3)) return;
  const codigo = (m.cab.botones || [])[k] || 0;
  const fuera = codigo >= ESTRATEGIAS.length;
  const paso = Number(delta) >= 0 ? 1 : -1;
  const base = fuera ? (paso > 0 ? -1 : 0) : codigo;
  const siguiente = (base + paso + ESTRATEGIAS.length) % ESTRATEGIAS.length;
  fvEstrategia({ dataset: { i: String(k) }, value: String(siguiente) });
}
function fvEstrategia(el){
  const m = D.mio;
  if (!puedeEditar() || !m || !el || !el.dataset) return;
  const k = Number(el.dataset.i);
  if (!(k >= 1 && k <= 3)) return;
  const codigo = Number(el.value);
  const antes = m.cab.botones[k] || 0;
  if (codigo === antes) return;
  const modoAntes = m.aj.modo || 0;
  if (modoAntes === 0 && D.modoAutoPrevio == null) D.modoAutoPrevio = modoAntes;
  m.aj.modo = 1;
  m.cab.botones[k] = codigo;
  const ops = [{ op: 'campo', nombre: 'modoEstrategia', valor: 1, bloque: 'cabecera' }];
  ops.push({ op: 'campo', nombre: 'estrategiaBoton', valor: codigo, indice: k, bloque: 'cabecera' });
  pedir('Estrategia del botón ' + (k + 1) + ': ' + ESTRATEGIAS[codigo],
    function(){ m.cab.botones[k] = antes; },
    ops,
    'estrategia:' + k, codigo, antes);
  if (D.modoAutoPrevio != null){
    D.order.filter(function(it){ return /^estrategia:[1-3]$/.test(it.clave || ''); }).forEach(function(it){ it.modoAuto = true; });
  }
  sincronizarModoAuto(m);
  pintar();
}
function sincronizarModoAuto(m){
  if (!m) return;
  const pendientes = D.order.concat(D.sent).filter(function(it){ return it && it.modoAuto; });
  if (pendientes.length){
    m.aj.modo = 1;
    pendientes.forEach(function(it){
      it.ops = (it.ops || []).filter(function(op){ return op.nombre !== 'modoEstrategia'; });
      it.ops.unshift({ op: 'campo', nombre: 'modoEstrategia', valor: 1, bloque: 'cabecera' });
    });
    return;
  }
  if (D.modoAutoPrevio != null){
    m.aj.modo = D.modoAutoPrevio;
    D.modoAutoPrevio = null;
  }
}
function fvIndSlot(valor){
  if (!puedeEditar()) return;
  if (valor === '' || valor == null){ cerrarIndividual(); pintar(); return; }
  const casilla = Number(valor);
  if (!(casilla >= 0 && casilla <= 10)) return;
  D.menu = 'individual';
  D.indSlot = casilla;
  D.menuNivel = null;
  D.rivalAbierta = false;
  D.sel = casilla;
  D.ver = null;
  D.banca = null;
  D.modoCambio = null;
  D.prev = null;
  D.flechaMarca = null;
  pintar();
}
function fvFlecha(el){
  const m = D.mio;
  if (!puedeEditar() || !m || D.indSlot == null || !el || !el.dataset) return;
  const dir = el.dataset.dir;
  if (!dir) return;
  const casilla = D.indSlot;
  const s = m.slots[casilla];
  const actuales = (s.flechas || []).slice();
  const marcada = (D.flechaMarca && D.flechaMarca.casilla === casilla) ? D.flechaMarca.dir : null;
  const res = flechasTrasClic(actuales, dir, marcada);
  if (res.accion === 'inerte') return;
  D.capa = 'ataque';
  D.menuNivel = 'Actitud atacante';
  D.prev = null;
  if (res.accion === 'marca'){
    D.flechaMarca = { casilla: casilla, dir: dir };
    pintar();
    return;
  }
  if (res.accion === 'cancela'){
    D.flechaMarca = null;
    pintar();
    return;
  }
  D.flechaMarca = null;
  const antes = actuales;
  s.flechas = res.flechas.slice();
  const ops = FLECHAS.map(function(f, j){
    return { op: 'campo', nombre: 'flechasAtaque', casilla: casilla, indice: j, valor: s.flechas.indexOf(f) >= 0 ? 1 : 0 };
  });
  const nombres = s.flechas.map(function(f){ return FLECHA_TXT[f] || f; }).join(', ') || 'ninguna';
  pedir(nombreDe(m, m.orden[casilla]) + ': actitud atacante ' + nombres,
    function(){ s.flechas = antes.slice(); }, ops,
    'flechas:' + casilla, s.flechas.slice().sort(), antes.slice().sort());
  pintar();
}
/* FV48: datos mínimos del rival para un marcaje programado: casilla rival,
   nombre del jugador que la ocupa hoy (solo para mostrar) y su registro para
   detectar en la validación si ahora hay otro jugador. No se guarda ninguna
   firma ni alineación del rival. */
function datosMarcaRival(casilla){
  if (casilla == null || !D.rival) return null;
  const c = Number(casilla);
  if (!(c >= 0 && c <= 10)) return null;
  const s = D.rival.slots && D.rival.slots[c];
  const idx = D.rival.orden && D.rival.orden[c] != null ? D.rival.orden[c] : c;
  let id = s && s.id != null ? num(s.id) : null;
  if (id == null && D.rival.ids) id = num(D.rival.ids[idx]);
  let nombre = '';
  try { nombre = nombreDe(D.rival, idx) || ''; } catch(e){}
  if (!nombre && s && s.nombre) nombre = String(s.nombre);
  if (!nombre){
    const jug = jugadorDe(D.rival, idx);
    if (jug && jug.name) nombre = String(jug.name);
    if (id == null && jug) id = reg(jug.id);
  }
  return { casilla: c, jugador: id, nombre: nombre };
}
function anotarMarcaRival(op, casilla){
  const d = datosMarcaRival(casilla);
  if (!d) return op;
  op.rivalCasilla = d.casilla;
  if (d.nombre) op.rivalNombre = d.nombre;
  return op;
}
function fvIndAjuste(clave, delta){
  const m = D.mio;
  if (!puedeEditar() || !m || D.indSlot == null) return;
  if (clave !== 'act' && clave !== 'mark') return;
  if (clave === 'mark' && D.indSlot === 0) return;
  const s = m.slots[D.indSlot];
  const lista = clave === 'act' ? ACTITUD : MARCAJE;
  const antes = s[clave] || 0;
  const rivalAntes = s.rival;
  const nuevo = (antes + (Number(delta) >= 0 ? 1 : -1) + lista.length) % lista.length;
  s[clave] = nuevo;
  const ops = [{ op: 'campo', nombre: clave === 'act' ? 'actitudDefensiva' : 'marcaje', casilla: D.indSlot, valor: nuevo }];
  if (clave === 'mark' && nuevo >= 2 && D.rival && (s.rival == null || !rivalElegibleParaMarca(s, s.rival, D.rival))){
    const cercano = rivalMasCercanoParaMarca(m, D.indSlot, D.rival, s);
    if (cercano && cercano.casilla != null){
      s.rival = cercano.casilla;
      ops.push(anotarMarcaRival({ op: 'campo', nombre: 'rivalMarcado', casilla: D.indSlot, valor: cercano.casilla }, cercano.casilla));
    }
  }
  if (clave === 'mark' && nuevo >= 2 && s.rival != null && D.rival && rivalElegibleParaMarca(s, s.rival, D.rival)){
    ops.forEach(function(o){
      if (o.nombre === 'marcaje' || o.nombre === 'rivalMarcado') anotarMarcaRival(o, s.rival);
    });
  }
  D.capa = clave === 'act' ? 'defensa' : 'marcaje';
  D.menuNivel = clave === 'act' ? 'Actitud defensiva' : 'Marcaje';
  D.prev = null;
  const etiqueta = clave === 'act' ? 'Actitud defensiva' : 'Marcaje';
  pedir(nombreDe(m, m.orden[D.indSlot]) + ': ' + etiqueta + ' ' + lista[nuevo],
    function(){ s[clave] = antes; s.rival = rivalAntes; }, ops,
    'ind:' + D.indSlot + ':' + clave, nuevo, antes);
  pintar();
}
/* FV36: abre o cierra la lista «Marca a». */
function fvRivalLista(){
  if (!puedeEditar() || !D.mio || D.indSlot == null || D.indSlot === 0) return;
  D.rivalAbierta = !D.rivalAbierta;
  D.prev = null;
  pintar();
}
/* FV36: elige un rival de la lista (tocar = elegir). La vista previa se quita
   en fvRival; el valor '' es «Ninguno». */
function fvRivalElegir(el){
  const valor = el && el.dataset ? el.dataset.v : null;
  if (valor == null) return;
  D.rivalAbierta = false;
  fvRival(valor);
  pintar();
}
function fvRival(valor){
  const m = D.mio;
  if (!puedeEditar() || !m || D.indSlot == null) return;
  if (D.indSlot === 0) return;
  const s = m.slots[D.indSlot];
  const antes = s.rival;
  const clave = 'rival:' + D.indSlot;
  if (valor === ''){
    s.rival = null;
    pedir(nombreDe(m, m.orden[D.indSlot]) + ': sin marca fija',
      function(){ s.rival = antes; },
      [{ op: 'campo', nombre: 'rivalMarcado', casilla: D.indSlot, valor: 255 }], clave, null, antes);
  } else {
    const casilla = Number(valor);
    if (!D.rival || !rivalElegibleParaMarca(s, casilla, D.rival) || !D.rival.slots[casilla]) return;
    s.rival = casilla;
    const opMarca = { op: 'campo', nombre: 'rivalMarcado', casilla: D.indSlot, valor: casilla };
    pedir(nombreDe(m, m.orden[D.indSlot]) + ': marca a ' + (D.rival ? nombreDe(D.rival, D.rival.orden[casilla]) : ('rival ' + (casilla + 1))),
      function(){ s.rival = antes; },
      [typeof anotarMarcaRival === 'function' ? anotarMarcaRival(opMarca, casilla) : opMarca], clave, casilla, antes);
  }
  D.capa = 'marcaje';
  D.menuNivel = 'Marca';
  D.prev = null;
  pintar();
}
function fvLanzador(el){
  const m = D.mio;
  if (!puedeEditar() || !m || !el || !el.dataset) return;
  const clave = el.dataset.k;
  const def = LANZADORES.find(function(l){ return l[0] === clave; });
  if (!def){ pintar(); return; }
  const indice = Number(el.value);
  if (el.value === '' || el.value == null || !Number.isInteger(indice) || m.orden.slice(0, 11).indexOf(indice) < 0){ pintar(); return; }
  const antes = m.cab.lanzadores[clave];
  const capAntes = m.cab.capitan;
  m.cab.lanzadores[clave] = indice;
  if (clave === 'cap') m.cab.capitan = indice;
  pedir(def[2] + ': ' + nombreDe(m, indice),
    function(){ m.cab.lanzadores[clave] = antes; if (clave === 'cap') m.cab.capitan = capAntes; },
    [{ op: 'campo', nombre: def[1], valor: indice, bloque: 'cabecera' }],
    'lanzador:' + clave, indice, antes);
  pintar();
}
function fvPreset(el){
  const m = D.mio;
  const nombre = el && el.dataset ? el.dataset.p : null;
  const p = PRESETS.find(function(x){ return x.id === nombre; });
  if (!puedeEditar() || !m || !p) return;
  const preset = presetParaFormacion(m, p);
  if (!preset){
    msg('Config. rápida: esta alineación no coincide con ninguna de las 100 variantes medidas ni con el mismo esquema (misma cantidad por línea). Elige una variante en Alineación.', true);
    pintar();
    return;
  }
  const plan = planPresetRapida(m, preset);
  if (!plan.ops.length){ msg('Config. rápida: la alineación ya tiene los valores de ' + p.nombre + '.', false); pintar(); return; }
  // FV22: toda la opción entra en la cola como UN cambio (una línea) y se
  // deshace en bloque. Si se elige otra Config. rápida encima, se conserva el
  // «antes» del primer cambio y se acumulan las ops, para que Deshacer devuelva
  // la alineación completa al punto de partida.
  const copiar = function(v){ return Array.isArray(v) ? v.slice() : v; };
  const previo = D.order.find(function(it){ return it.clave === 'rapida'; });
  const mapa = previo && Array.isArray(previo.rapidaMapa) ? previo.rapidaMapa.slice() : [];
  const entrada = function(obj, clave){
    return mapa.find(function(x){ return x.obj === obj && x.clave === clave; }) || null;
  };
  const tocados = [];
  plan.cambios.forEach(function(c){
    if (!entrada(c.obj, c.clave)){
      mapa.push({ obj: c.obj, clave: c.clave, antes: copiar(c.antes), aplicado: null });
    }
    tocados.push([c.obj, c.clave]);
    (c.extras || []).forEach(function(x){
      if (!entrada(x.obj, x.clave)){
        mapa.push({ obj: x.obj, clave: x.clave, antes: copiar(x.antes), aplicado: null });
      }
      tocados.push([x.obj, x.clave]);
    });
  });
  // FV27/FV52: posiciones de ANTES de aplicar la Config. rápida: el FLIP parte
  // de ellas y bloquea la ventana mientras dura.
  const antesPuntos = capturarPuntos();
  plan.aplicar();
  mapa.forEach(function(e){
    const tocado = tocados.some(function(t){ return t[0] === e.obj && t[1] === e.clave; });
    if (tocado) e.aplicado = copiar(e.obj[e.clave]);
  });
  const opsPrevias = previo && Array.isArray(previo.ops) ? previo.ops : [];
  const ops = opsDe([{ ops: opsPrevias.concat(plan.ops) }]);
  const item = {
    txt: 'Config. rápida: ' + p.nombre + ' · ' + presetTexto(preset),
    undo: function(){
      mapa.forEach(function(e){
        if (mismoValor(e.obj[e.clave], e.aplicado)) e.obj[e.clave] = copiar(e.antes);
      });
      D.msg = null;
      pintar();
      if (!D.order.length && !D.sent.length && D.releerPendiente) consultar(true);
    },
    ops: ops,
    clave: 'rapida',
    valor: p.id,
    valorOriginal: previo ? previo.valorOriginal : null,
    rapidaMapa: mapa,
  };
  const k = D.order.findIndex(function(it){ return it.clave === 'rapida'; });
  if (k >= 0) D.order[k] = item; else D.order.push(item);
  D.msg = null;
  D.autoPausa = false;
  D.prev = null;   // FV34: la vista previa de la opción aplicada no queda dibujada
  guardarBorradorDefecto();
  pintar({ antes: antesPuntos, bloquear: true });
}
function fvLado(valor){
  if (!esAdmin()) return;
  D.eleccionManual = true;
  D.lado = valor === 'visitante' ? 'visitante' : 'local';
  D.sel = null; D.banca = null; D.ver = null; D.cmp = null;
  D.modoIntercambio = null;
  D.modoCambio = null;
  asignarLados();
  pintar();
}
async function fvEnviar(){ await enviar(); }

/* Los handlers de data-on* tienen que existir como propiedad de window
   (js/events.js resuelve window[nombre]). */
window.fvFondo = fvFondo;
window.fvCapturaComp = fvCapturaComp;
window.fvPedidoAbrir = fvPedidoAbrir;
window.fvPedidoCerrar = fvPedidoCerrar;
window.fvPedidoFondo = fvPedidoFondo;
window.fvEnviadoAbrir = fvEnviadoAbrir;
window.fvEnviadoCerrar = fvEnviadoCerrar;
window.fvEnviadoFondo = fvEnviadoFondo;
window.fvCerrar = fvCerrar;
window.fvAvisoAbrirVivo = fvAvisoAbrirVivo;
window.fvAvisoCerrar = fvAvisoCerrar;
window.fvReintentar = fvReintentar;
window.fvConexionPanel = fvConexionPanel;
window.fvCerrarConexion = fvCerrarConexion;
window.fvCanchaToggle = fvCanchaToggle;
window.fvProbar = fvProbar;
window.fvUrl = fvUrl;
window.fvPunto = fvPunto;
window.fvFila = fvFila;
window.fvSelPos = fvSelPos;
window.fvIntercambiar = fvIntercambiar;
window.fvRecargarCambio = fvRecargarCambio;
window.fvIntercambioCancelar = fvIntercambioCancelar;
window.fvCancelar = fvCancelar;
window.fvCancelarSeleccion = fvCancelarSeleccion;
window.fvFichaCerrar = fvFichaCerrar;
window.fvCmpVolver = fvCmpVolver;
window.fvCmpConfirmar = fvCmpConfirmar;
window.fvCapa = fvCapa;
window.fvMenu = fvMenu;
window.fvVolver = fvVolver;
window.fvDeshacer = fvDeshacer;
window.fvCancelarEnviado = fvCancelarEnviado;
window.fvRestablecer = fvRestablecer;
window.fvEsqEsquema = fvEsqEsquema;
window.fvEsqVariante = fvEsqVariante;
window.fvEsqVolver = fvEsqVolver;
window.fvAutoAbrir = fvAutoAbrir;
window.fvAutoCerrar = fvAutoCerrar;
window.fvAutoComo = fvAutoComo;
window.fvAutoCalcular = fvAutoCalcular;
window.fvAutoMarcar = fvAutoMarcar;
window.fvAutoAplicar = fvAutoAplicar;
window.fvAutoResaltar = fvAutoResaltar;
window.fvAutoSalir = fvAutoSalir;
window.fvCiclo = fvCiclo;
window.fvLibero = fvLibero;
window.fvCambiarPorSuplente = fvCambiarPorSuplente;
window.fvEstrategiaCiclo = fvEstrategiaCiclo;
window.fvEstrategia = fvEstrategia;
window.fvIndSlot = fvIndSlot;
window.fvFlecha = fvFlecha;
window.fvRival = fvRival;
window.fvRivalLista = fvRivalLista;
window.fvRivalElegir = fvRivalElegir;
window.fvLanzador = fvLanzador;
window.fvLanzadorDetalle = fvLanzadorDetalle;
window.fvLanzadorComparar = fvLanzadorComparar;
window.fvPreset = fvPreset;
window.fvLado = fvLado;
window.fvEnviar = fvEnviar;
window.fvModo = fvModo;
window.fvModoCancelar = cancelarConfirmModo;
window.fvModoConfirmar = aceptarConfirmModo;
window.fvCancelarPedido = fvCancelarPedido;
window.fvVerPedido = fvVerPedido;
window.fvAprobarPedido = fvAprobarPedido;
window.fvRechazarPedido = fvRechazarPedido;
window.fvCancelarProgramacion = fvCancelarProgramacion;

/* FV31: al salir de la página se corta la escucha (no quedan listeners). */
if (typeof window !== 'undefined' && window.addEventListener){
  window.addEventListener('pagehide', soltarAlSalir);
  window.addEventListener('beforeunload', soltarAlSalir);
}

return {
  abrir: abrir,
  abrirPublicado: async function(plantilla, equipo, teamId){
    const datos = datosPublicadosPlantilla(plantilla, equipo);
    if (!datos) return false;
    await abrir({ fuente: 'defecto', teamId: teamId, datosDefecto: datos, plantillaCruda: plantilla });
    return true;
  },
  cerrar: cerrar,
  montar: montarPanel,
  desmontar: desmontarPanel,
  alCambiarPausa: alCambiarPausa,
  consultar: function(forzar){ return consultarPublico(!!forzar); },
  sondearEstado: function(){ return consultarPublico(false); },
  /* FV28B: espera a que la lectura publicada (presidente) tenga su primer snapshot.
     FV31: si ya hay latido fresco, vuelve al toque. LECT2 §3d: sin-partido,
     desconectado o vencida resuelven de inmediato. */
  prepararEstado: function(){ return prepararEstado(); },
  /* LECT2 §3c: lectura puntual (get) sin abrir onSnapshot. */
  leerEstadoPuntual: leerEstadoPuntual,
  condicionHTML: condIcono,
  marcaCondicionHTML: function(c, pos){ return condMini(c, pos); },
  etiquetaCondicion: etiquetaCondicion,
  /* FV35B: escala de la barra de fatiga (cansancio 0..1, llena a los 40 puntos),
     expuesta para las pruebas igual que el resto de los helpers. */
  llenadoFatiga: llenadoFatiga,
  proximoPartidoEquipo: proximoPartidoEquipo,
  estadoBoton: function(){
    return estadoBotonAhora();
  },
  /* FV31: suscripción al resultado de estadoBoton(). Devuelve la función para soltarla. */
  alCambiarEstado: alCambiarEstado,
  /* LECT2 §3c: sin escucha retenida; se conserva la API como lectura puntual. */
  escucharEstado: escucharEstado,
  soltarEscucha: soltarEscucha,
};
})();
