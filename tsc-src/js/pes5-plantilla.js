'use strict';
/* ============================================================
   PES5_PLANTILLA — formato de jugador para editor + cambios
   ============================================================
   Modulo puro, SIN DOM: se puede cargar tanto en un <script> de
   navegador (define window.PES5_PLANTILLA) como en Node (para el
   test tools/test-pes5-plantilla.js, via module.exports).

   Funciones:
     - jugadorParaEditor(ED, bytes, registro, slot): lee UN jugador
       del save y lo convierte a la forma que espera el editor.
     - plantillaParaEditor(ED, bytes, indiceClub): lista de jugadores
       de UN club.
     - registroDeId(id): extrae el numero de 'r123'.
     - cambiosDesdeEditor(original, draft): solo lo que cambio.
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PES5_PLANTILLA = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {

  /* Los ocho bytes de flechas de una casilla, en el orden del juego (FV20F).
     Índice 0 = atrás, 2 = lado bajo (DLI/EI, lateral 24-32), 4 = adelante,
     6 = lado alto (DLD/ED, lateral 72-80); 1/3/5/7 son las diagonales.
     El juego dibuja el lado bajo a la «dcha» y el alto a la «izq»; la cancha
     de la web pinta el lateral bajo a la izquierda (vertical) o arriba
     (horizontal), así que aquí se traduce a la nomenclatura de la web.
     Mantener este orden sincronizado con pes5-map.json > bloques >
     campos_relativos > flechasAtaque > ordenWeb (lo comprueba
     tools/test-pes5-formacion.js). */
  const FLECHAS_ATAQUE = Object.freeze(['abajo', 'abajo-izq', 'izq', 'arriba-izq', 'arriba', 'arriba-dcha', 'dcha', 'abajo-dcha']);
  const NOMBRES_ESTRATEGIA = Object.freeze(['Sin estrategia','Normal','Ataque centro','Ataque drcha','Ataque izqda','Atq. lado opuesto','Cambio banda','Desborde DC','Zona presión','Contraataque','Fuera de juego','Alineación A','Alineación B']);
  const CAMPOS_TACTICA = Object.freeze({
    sistemaDef: 'Sistema defensivo', liberoSlot: 'Líbero', nivel: 'Nivel ataque/defensa',
    linea: 'Línea', presion: 'Presión', fueraJuego: 'Fuera de juego', contra: 'Contraataque',
    actitudDef: 'Actitud defensiva', modo: 'Modo de estrategia',
    flechasAtaque: 'Flechas de ataque', estrategiasBotones: 'Estrategias de botones',
    cornerIzq: 'Córner izquierdo', cornerDer: 'Córner derecho', tlLargo: 'Tiro libre largo',
    tlCorto: 'Tiro libre corto', penal: 'Penal', capitan: 'Capitán',
  });
  const VALORES_TACTICA = Object.freeze({
    sistemaDef: ['Normal', 'Líbero', 'Defensa en línea'],
    nivel: ['Manual', 'Auto defensa', 'Normal', 'Auto ataque'],
    linea: ['A', 'B', 'C'], presion: ['A', 'B', 'C'],
    fueraJuego: ['A', 'B', 'C'], contra: ['A', 'B', 'C'],
    actitudDef: ['Alta', 'Normal', 'Baja'], modo: ['Manual', 'Semiautomático'],
  });
  const TEXTO_FLECHA = Object.freeze({
    izq: 'izquierda', 'arriba-izq': 'arriba izquierda', arriba: 'arriba',
    'arriba-dcha': 'arriba derecha', dcha: 'derecha',
    'abajo-dcha': 'abajo derecha', abajo: 'abajo', 'abajo-izq': 'abajo izquierda',
  });
  const BRUJULA_FLECHAS = Object.freeze([
    Object.freeze(['arriba-izq', 'M17 17 7 7M7 16V7h9']),
    Object.freeze(['arriba', 'M12 19V5M5 12l7-7 7 7']),
    Object.freeze(['arriba-dcha', 'M7 17 17 7M8 7h9v9']),
    Object.freeze(['izq', 'M19 12H5M12 19l-7-7 7-7']),
    null,
    Object.freeze(['dcha', 'M5 12h14M12 5l7 7-7 7']),
    Object.freeze(['abajo-izq', 'M17 7 7 17M16 17H7V8']),
    Object.freeze(['abajo', 'M12 5v14M19 12l-7 7-7-7']),
    Object.freeze(['abajo-dcha', 'M7 7l10 10M17 8v9H8']),
  ]);

  /* Vectores de la cruz del juego llevados a la cancha y posición del origen
     de la flecha. El origen está en el centro del jugador; el SVG se desplaza
     media longitud más el radio para que el asta empiece en el borde del círculo. */
  const VECTOR_CRUZ = Object.freeze({
    izq: Object.freeze([-1, 0]), 'arriba-izq': Object.freeze([-1, -1]),
    arriba: Object.freeze([0, -1]), 'arriba-dcha': Object.freeze([1, -1]),
    dcha: Object.freeze([1, 0]), 'abajo-dcha': Object.freeze([1, 1]),
    abajo: Object.freeze([0, 1]), 'abajo-izq': Object.freeze([-1, 1]),
  });

  function vectorFlechaCancha(direccion, vertical) {
    const vector = VECTOR_CRUZ[direccion];
    if (!vector) return null;
    return vertical ? vector.slice() : [-vector[1], vector[0]];
  }

  function origenFlechaCancha(diametros) {
    const largo = Math.max(0.9, Number(diametros) || 1.45);
    return Object.freeze({ x: 0, y: 0, desplazamiento: 0.5 + largo / 2, largo });
  }

  function diametroPuntoCancha(ancho) {
    const px = Number(ancho);
    return Number.isFinite(px) && px > 0 ? Number((px * 0.034).toFixed(2)) : 0;
  }

  function etiquetaCampoTactica(campo) {
    return CAMPOS_TACTICA[campo] || campo;
  }

  function etiquetaValorTactica(campo, valor) {
    const valores = VALORES_TACTICA[campo];
    return valores && valores[valor] != null ? valores[valor] : String(valor == null ? '' : valor);
  }

  /* Copia un bloque de formación sin mutar la entrada. Se comparte entre la
     página del presidente y el editor del save para mantener una sola lógica. */
  function copiarBloque(datos, origen, destino) {
    const error = (mensaje) => {
      const e = new Error(mensaje);
      e.codigo = 'bloque';
      return e;
    };
    if (origen !== 'principal' || (destino !== 'a' && destino !== 'b')) {
      throw error('Solo se puede copiar principal a A o B.');
    }
    if (!datos || !datos.bloques || !datos.bloques[origen] || !datos.bloques[destino]) {
      throw error('No existen los bloques para copiar.');
    }
    const copia = JSON.parse(JSON.stringify(datos));
    copia.bloques[destino] = JSON.parse(JSON.stringify(copia.bloques[origen]));
    return copia;
  }

  function direccionFlechaCancha(direccion, vertical) {
    const vector = vectorFlechaCancha(direccion, vertical !== false);
    if (!vector) return direccion;
    return FLECHAS_ATAQUE.find(function(candidato){
      const visible = vectorFlechaCancha(candidato, true);
      return visible[0] === vector[0] && visible[1] === vector[1];
    }) || direccion;
  }

  function resolverPlantillaRival(equipo, equiposTsc, plantillas) {
    if (!equipo) return null;
    const ids = new Set();
    (Array.isArray(equipo.ids) ? equipo.ids : []).forEach(function(v){
      const n = Number(String(v == null ? '' : v).replace(/^r/i, ''));
      if (Number.isInteger(n) && n > 0) ids.add(n);
    });
    (Array.isArray(equipo.slots) ? equipo.slots : []).forEach(function(slot){
      const n = Number(String(slot && slot.id != null ? slot.id : '').replace(/^r/i, ''));
      if (Number.isInteger(n) && n > 0) ids.add(n);
    });
    const docs = new Map();
    (Array.isArray(plantillas) ? plantillas : []).forEach(function(item){
      if (!item || !item.data) return;
      const teamId = item.teamId != null ? item.teamId : item.id;
      if (teamId != null) docs.set(String(teamId), item.data);
    });
    let candidatos = (Array.isArray(equiposTsc) ? equiposTsc : []).filter(function(team){
      if (!team || team.pes5ClubIdx == null) return false;
      const teamId = team.id != null ? team.id : team._id;
      const plantilla = teamId == null ? null : docs.get(String(teamId));
      return !!(plantilla && Number(plantilla.pes5ClubIdx) === Number(team.pes5ClubIdx)
        && Array.isArray(plantilla.jugadores));
    }).map(function(team){
      const teamId = team.id != null ? team.id : team._id;
      const plantilla = docs.get(String(teamId));
      const rosterIds = new Set();
      plantilla.jugadores.forEach(function(jugador){
        const n = Number(String(jugador && jugador.id != null ? jugador.id : '').replace(/^r/i, ''));
        if (Number.isInteger(n) && n > 0) rosterIds.add(n);
      });
      let coincidencias = 0;
      ids.forEach(function(id){ if (rosterIds.has(id)) coincidencias++; });
      return { team: team, teamId: teamId, plantilla: plantilla, coincidencias: coincidencias };
    });
    const clubIdx = equipo.pes5ClubIdx == null ? null : Number(equipo.pes5ClubIdx);
    if (clubIdx != null && Number.isFinite(clubIdx)) {
      candidatos = candidatos.filter(function(c){ return Number(c.team.pes5ClubIdx) === clubIdx; });
      if (candidatos.length === 1) return candidatos[0];
    } else {
      if (ids.size < 11) return null;
      candidatos = candidatos.filter(function(c){ return c.coincidencias > ids.size / 2; });
      if (candidatos.length === 1) return candidatos[0];
      return null;
    }
    if (ids.size < 11) return null;
    candidatos = candidatos.filter(function(c){ return c.coincidencias > ids.size / 2; });
    return candidatos.length === 1 ? candidatos[0] : null;
  }

  function brujulaFlechasHTML(direcciones, centro, handler, vertical) {
    const activas = new Set(direcciones || []);
    const accion = 'data-onclick="fvFlecha(this)"';
    // `centro` lo pasan escHtml/esc desde cada vista; no se duplica el escape aquí.
    const flechaPorDireccion = new Map(BRUJULA_FLECHAS.filter(Boolean).map(d => [d[0], d]));
    const visual = new Map();
    FLECHAS_ATAQUE.forEach(direccion => {
      const vista = direccionFlechaCancha(direccion, vertical !== false);
      visual.set(vista, { direccion, icono: flechaPorDireccion.get(vista) });
    });
    return '<div class="fv-compass" role="group" aria-label="Flechas de ataque">'
      + BRUJULA_FLECHAS.map(d => {
        if (!d) return '<span class="fv-centro">' + (centro || '') + '</span>';
        const item = visual.get(d[0]);
        const direccion = item ? item.direccion : d[0];
        const icono = item && item.icono ? item.icono : d;
        const on = activas.has(direccion);
        return '<button type="button" class="' + (on ? 'on' : '') + '" ' + accion
          + ' data-dir="' + direccion + '" aria-pressed="' + on + '" aria-label="Flecha '
          + TEXTO_FLECHA[d[0]] + '"><svg viewBox="0 0 24 24"><path d="' + icono[1]
          + '"/></svg></button>';
      }).join('') + '</div>';
  }

  function flechaAtaqueHTML(direccion, vertical) {
    const vector = vectorFlechaCancha(direccion, vertical);
    if (!vector) return '';
    return flechaVectorHTML(vector[0], vector[1], '#FFFFFF', 1.1);
  }

  /* Actitud defensiva: dirección al arco propio y correspondencia de color y
     longitud compartidas por En vivo y la formación predeterminada. */
  const COLOR_ACTITUD_DEF = Object.freeze(['#2F7DE1', '#7FD3F7', '#FFFFFF']);
  const LARGO_ACTITUD_DEF = Object.freeze([1.4, 1.1, 0.9]);
  function flechaDefensaHTML(actitud, vertical) {
    const valor = Number(actitud);
    const indice = Number.isFinite(valor) ? Math.max(0, Math.min(2, valor)) : 1;
    const vector = vectorFlechaCancha('abajo', vertical);
    return flechaVectorHTML(vector[0], vector[1], COLOR_ACTITUD_DEF[indice], LARGO_ACTITUD_DEF[indice]);
  }

  function flechaVectorHTML(dx, dy, color, diametros) {
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const origen = origenFlechaCancha(diametros);
    const largo = origen.largo;
    const ancho = Math.round(largo / 1.15 * 100);
    const cabeza = Math.min(48, Math.round(ancho * 0.55));
    const codo = ancho - cabeza;
    const path = 'M2 32H' + codo + 'V0L' + (ancho - 1) + ' 50L' + codo + ' 100V68H2Z';
    return '<svg class="fv-arr" viewBox="0 0 ' + ancho + ' 100" aria-hidden="true" focusable="false"'
      + ' style="color:' + color + ';--fv-ang:' + angle + 'deg;--fv-d:' + largo
      + ';--fv-offset:' + origen.desplazamiento.toFixed(3) + '"><path d="' + path + '"></path></svg>';
  }

  const STAT_MAP = { atk:'Ataque', def:'Defensa', equ:'Equilibrio', res:'Resistencia', vm:'Vel. maxima',
    ace:'Aceleracion', rsp:'Respuesta', agi:'Agilidad', pcd:'Prec. conduccion', vcd:'Vel. conduccion',
    ppc:'Prec. pase corto', vpc:'Vel. pase corto', ppl:'Prec. pase largo', vpl:'Vel. pase largo',
    pre:'Precision', pot:'Potencia', ted:'Tecnica de disparo', psf:'Prec. saq. falta', efe:'Efecto',
    cab:'Cabezazo', sal:'Salto', tec:'Tecnica', agr:'Agresividad' };
  const SEC_MAP = { ment:'Mentalidad', cons:'Regularidad en el juego', gk:'Cualidades de portero',
    teq:'Trabajo en equipo', cond:'Estabilidad', wff:'Frec. pie malo', wfa:'Prec. pie malo' };
  const ABILITY_MAP = { dribbling:'Regate', dribbleKeeping:'Hab. regate', postPlayer:'Hab. jugador poste',
    positioning:'Cap. posic.', reaction:'Reaccion', linePos:'Lineas', striker:'Hab. goleadora',
    playmaker:'Cap. mando', passing:'Pase', midRange:'Disparos medios', oneVOneShoot:'Hab. gol. 1 a 1',
    pkKick:'Hab. lanza penaltis', longThrow:'Hab. saque largo', oneTouchPass:'Hab. pase 1 toque',
    side:'Lado', center:'Centro', outside:'Exterior', manMark:'Marcaje', manMarkClose:'Marcar hombre',
    dfLine:'Control linea defensa', sliding:'Hab. deslizandose',
    pkKeeper:'Hab. portero penaltis', oneVOneKeeper:'Hab. portero 1 a 1' };
  const POSITION_MAP = { CF:'Delantero centro (DC)', SS:'Segundo delantero (SD)', WG:'Extremo',
    AMF:'Mediapunta', SMF:'Volante', CMF:'Centrocampista central (MC)', WB:'Lateral',
    DMF:'Centrocampista defensivo (MCD)', SB:'Carrilero', CB:'Central', CWP:'Libero', PT_GK:'Portero' };
  const BUCKET_BY_POS = { CF:'DC', SS:'DC', WG:'DC', AMF:'ME', SMF:'ME', CMF:'ME', WB:'ME', DMF:'ME', SB:'DE', CB:'DE', CWP:'DE', PT_GK:'PT' };
  const POSITION_LABEL = { CF:'Delantero centro', SS:'Segundo delantero', WG:'Extremo', AMF:'Mediapunta',
    SMF:'Volante', CMF:'Centrocampista central', WB:'Lateral', DMF:'Centrocampista defensivo',
    SB:'Carrilero', CB:'Central', CWP:'Líbero', GK:'Portero' };
  const INJ_BY_RAW = ['C','B','A'];

  function jugadorParaEditor(ED, bytes, registro, slot){
    const nombre = ED.nombreDeRegistro(bytes, registro);
    const stats = {}; for (const [k,campo] of Object.entries(STAT_MAP)) stats[k] = ED.leerCampoJugador(bytes, registro, campo);
    const sec = {}; for (const [k,campo] of Object.entries(SEC_MAP)) sec[k] = ED.leerCampoJugador(bytes, registro, campo);
    sec.inj = INJ_BY_RAW[ED.leerCampoJugador(bytes, registro, 'Resistencia lesiones')] || 'C';

    const marcadas = ED.posicionesMarcadas(bytes, registro);
    const positions = {};
    for (const protoKey of Object.keys(POSITION_MAP)) positions[protoKey === 'PT_GK' ? 'GK' : protoKey] = marcadas.includes(POSITION_MAP[protoKey]);
    const regNombre = ED.posicionRegistrada(bytes, registro);
    const protoKeyRegistrada = Object.keys(POSITION_MAP).find(k => POSITION_MAP[k] === regNombre) || 'CMF';
    const primaryPos = protoKeyRegistrada === 'PT_GK' ? 'GK' : protoKeyRegistrada;

    const abilities = {};
    for (const [k, campo] of Object.entries(ABILITY_MAP)) abilities[k] = !!ED.leerCampoJugador(bytes, registro, campo);

    const pie = ED.leerCampoJugador(bytes, registro, 'Pie dominante');
    const banda = ED.leerBanda(bytes, registro);
    const side = banda === 'ambas' ? 'A' : banda === 'izq' ? 'I' : 'D';

    return {
      id: 'r' + registro,
      slot,
      name: nombre,
      dorsal: '',
      bucket: BUCKET_BY_POS[protoKeyRegistrada] || 'ME',
      height: ED.leerCampoJugador(bytes, registro, 'Altura'),
      age: ED.leerCampoJugador(bytes, registro, 'Edad'),
      foot: pie === 1 ? 'Izq.' : 'Der.',
      favfoot: pie === 1 ? 'I' : 'D',
      primaryPos, tag: POSITION_LABEL[primaryPos] || primaryPos,
      stats, sec, abilities, positions, side,
      subscriber: nombre.startsWith('$'),
    };
  }

  function plantillaParaEditor(ED, bytes, indiceClub){
    // dorsal real del save (casilla a casilla; leerPlantillaEquipo omite las casillas vacias, igual que aqui)
    const dorsales = typeof ED.leerDorsalesEquipo === 'function'
      ? ED.leerDorsalesEquipo(bytes, indiceClub).filter(d => d)
      : [];
    return ED.leerPlantillaEquipo(bytes, indiceClub).map((id, slot) => {
      const j = jugadorParaEditor(ED, bytes, id, slot);
      if (dorsales[slot] != null) j.dorsal = String(dorsales[slot]);
      return j;
    });
  }

  function registroDeId(id){
    if (!id || typeof id !== 'string' || !id.startsWith('r')) return null;
    const num = parseInt(id.substring(1), 10);
    return Number.isInteger(num) ? num : null;
  }

  /* EMP-80-1: atributos 0-99 de un jugador del editor (stats + sec no escala), con los
     nombres del save, para cambiosEmparejar. Es el mismo conjunto que cambiosDesdeEditor
     manda a `atributos` (escala 1-8 y lesiones quedan fuera). Devuelve {campo: numero}. */
  function atributosDeEditor(p) {
    const out = {};
    const ESCALA8 = { cons: true, cond: true, wff: true, wfa: true };
    if (p && p.stats) for (const [k, campo] of Object.entries(STAT_MAP)) {
      if (typeof p.stats[k] === 'number') out[campo] = p.stats[k];
    }
    if (p && p.sec) for (const [k, campo] of Object.entries(SEC_MAP)) {
      if (!ESCALA8[k] && typeof p.sec[k] === 'number') out[campo] = p.sec[k];
    }
    return out;
  }

  /* EMP-80-1: jugador del editor en la forma que lee la regla de emparejar (perfilEmparejar):
     atributos 0-99, habilidades (booleanas), lesiones (A/B/C), parametros 1-8 y fichaje. */
  function jugadorEmparejarDeEditor(p) {
    const q = p || {};
    const hab = {};
    if (q.abilities) for (const [k, v] of Object.entries(q.abilities)) hab[k] = v === true;
    const sec = q.sec || {};
    return {
      atributos: atributosDeEditor(q),
      habilidades: hab,
      lesiones: sec.inj,
      escala8: { cons: sec.cons, cond: sec.cond, wff: sec.wff, wfa: sec.wfa },
      fichaje: q.heightFixed === true,
    };
  }

  function cambiosDesdeEditor(original, draft) {
    const c = { atributos: {}, escala8: {}, habilidades: {} };
    const ESCALA8 = { cons: 'Regularidad en el juego', cond: 'Estabilidad', wff: 'Frec. pie malo', wfa: 'Prec. pie malo' };
    for (const [k, campo] of Object.entries(STAT_MAP)) {
      if (draft.stats && draft.stats[k] !== undefined && draft.stats[k] !== original.stats[k]) c.atributos[campo] = draft.stats[k];
    }
    for (const [k, campo] of Object.entries(SEC_MAP)) {
      if (!draft.sec || draft.sec[k] === undefined || draft.sec[k] === original.sec[k]) continue;
      if (ESCALA8[k]) c.escala8[campo] = draft.sec[k]; else c.atributos[campo] = draft.sec[k];
    }
    if (draft.sec && draft.sec.inj !== undefined && draft.sec.inj !== original.sec.inj) c.lesiones = draft.sec.inj;
    for (const [k, campo] of Object.entries(ABILITY_MAP)) {
      if (draft.abilities && draft.abilities[k] !== undefined && !!draft.abilities[k] !== !!original.abilities[k]) c.habilidades[campo] = !!draft.abilities[k];
    }
    if (draft.height !== undefined && draft.height !== original.height) c.altura = draft.height;
    if (draft.age !== undefined && draft.age !== original.age) c.edad = draft.age;
    if (draft.favfoot !== undefined && draft.favfoot !== original.favfoot) c.pieDominante = draft.favfoot === 'I' ? 'izq' : 'der';
    // Slice P: posiciones, primaryPos y side (banda)
    if (draft.positions && original.positions) {
      const originalesActivos = Object.keys(original.positions).filter(k => original.positions[k]);
      const nuevosActivos = Object.keys(draft.positions).filter(k => draft.positions[k]);
      // Comparar como conjuntos: mismo tamaño Y todos los elementos del uno estan en el otro
      const mismoTamano = originalesActivos.length === nuevosActivos.length;
      const todosEn = originalesActivos.every(k => nuevosActivos.includes(k));
      if (!mismoTamano || !todosEn) {
        // Orden: de las claves de POSITION_MAP, en el orden que esten marcadas
        const posActivas = Object.keys(POSITION_MAP).filter(k => draft.positions[k === 'PT_GK' ? 'GK' : k]);
        c.posiciones = posActivas.map(k => POSITION_MAP[k]);
      }
    }
    if (draft.primaryPos !== undefined && draft.primaryPos !== original.primaryPos) {
      c.posicionRegistrada = POSITION_MAP[draft.primaryPos === 'GK' ? 'PT_GK' : draft.primaryPos];
    }
    if (draft.side !== undefined && draft.side !== original.side) {
      c.banda = draft.side === 'I' ? 'izq' : draft.side === 'A' ? 'ambas' : 'der';
    }
    if (!Object.keys(c.atributos).length) delete c.atributos;
    if (!Object.keys(c.escala8).length) delete c.escala8;
    if (!Object.keys(c.habilidades).length) delete c.habilidades;
    return c;
  }

  // Slice Q2: inversa de cambiosDesdeEditor. Recibe un jugador en formato editor y
  // "cambios" en formato de la tool ({atributos, escala8, habilidades, altura, edad,
  // pieDominante, lesiones, posiciones, posicionRegistrada, banda}) y devuelve una COPIA
  // del jugador con esos cambios aplicados. No muta el original. Con cambios null/undefined
  // devuelve una copia igual.
  function aplicarCambiosAlJugador(jugador, cambios) {
    const j = JSON.parse(JSON.stringify(jugador));
    if (!cambios) return j;
    const ESCALA8 = { cons: 'Regularidad en el juego', cond: 'Estabilidad', wff: 'Frec. pie malo', wfa: 'Prec. pie malo' };
    for (const [k, campo] of Object.entries(STAT_MAP)) {
      if (cambios.atributos && cambios.atributos[campo] !== undefined) j.stats[k] = cambios.atributos[campo];
    }
    for (const [k, campo] of Object.entries(SEC_MAP)) {
      const src = ESCALA8[k] ? cambios.escala8 : cambios.atributos;
      if (src && src[campo] !== undefined) j.sec[k] = src[campo];
    }
    if (cambios.lesiones !== undefined) j.sec.inj = cambios.lesiones;
    for (const [k, campo] of Object.entries(ABILITY_MAP)) {
      if (cambios.habilidades && cambios.habilidades[campo] !== undefined) j.abilities[k] = !!cambios.habilidades[campo];
    }
    if (cambios.altura !== undefined) j.height = cambios.altura;
    if (cambios.edad !== undefined) j.age = cambios.edad;
    if (cambios.pieDominante !== undefined) {
      j.favfoot = cambios.pieDominante === 'izq' ? 'I' : 'D';
      j.foot = cambios.pieDominante === 'izq' ? 'Izq.' : 'Der.';
    }
    // Slice P: aplicar posiciones, primaryPos y side
    if (cambios.posiciones && Array.isArray(cambios.posiciones)) {
      const positions = {};
      Object.keys(POSITION_MAP).forEach(k => positions[k === 'PT_GK' ? 'GK' : k] = false);
      cambios.posiciones.forEach(nombre => {
        const protoKey = Object.keys(POSITION_MAP).find(k => POSITION_MAP[k] === nombre);
        if (protoKey) positions[protoKey === 'PT_GK' ? 'GK' : protoKey] = true;
      });
      j.positions = positions;
    }
    if (cambios.posicionRegistrada !== undefined) {
      const protoKey = Object.keys(POSITION_MAP).find(k => POSITION_MAP[k] === cambios.posicionRegistrada);
      if (protoKey) j.primaryPos = protoKey === 'PT_GK' ? 'GK' : protoKey;
      j.tag = POSITION_LABEL[j.primaryPos] || j.primaryPos;
      j.bucket = BUCKET_BY_POS[protoKey] || 'ME';
    }
    if (cambios.banda !== undefined) {
      j.side = cambios.banda === 'izq' ? 'I' : cambios.banda === 'ambas' ? 'A' : 'D';
    }
    return j;
  }

  /* JSON canonico: claves ordenadas, sin undefined. Mismo contenido, mismo texto, siempre. */
  function canonicoJSON(v) {
    if (Array.isArray(v)) return '[' + v.map(x => canonicoJSON(x === undefined ? null : x)).join(',') + ']';
    if (v !== null && typeof v === 'object') {
      return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
        .map(k => JSON.stringify(k) + ':' + canonicoJSON(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  /* Lo que se publica de UN equipo (jugadores + formacion). Solo depende de los registros de ESE
     club: el teamHash cambia cuando cambia este equipo, no cuando cambia otro. */
  function contenidoDelEquipo(jugadores, formacion, formacionCompleta) {
    const contenido = { jugadores: jugadores || [], formacion: formacion == null ? null : formacion };
    if (formacionCompleta !== undefined) contenido.formacionCompleta = formacionCompleta == null ? null : formacionCompleta;
    return canonicoJSON(contenido);
  }
  /* Plantilla publicada (pes5_plantillas/{teamId}) frente al save abierto. Desactualizada =
     el contenido del equipo cambio (teamHash distinto), o el club vinculado cambio (pes5ClubIdx
     distinto), o la publicacion es vieja y no trae teamHash (cuenta una sola vez: al volver a
     publicar la plantilla queda al dia). saveHash queda como dato informativo. */
  function plantillaDesactualizada(publicada, equipo, teamHashActual) {
    return !publicada.teamHash
      || publicada.teamHash !== teamHashActual
      || publicada.pes5ClubIdx !== equipo.pes5ClubIdx;
  }
  /* equipos: los vinculados y activos (los filtra quien llama). publicadas: { [teamId]: doc }.
     hashes: { [teamId]: teamHash del save actual }. Un equipo sin plantilla publicada no sale aca:
     es «Nunca», no «desactualizada». */
  function desactualizadas(equipos, publicadas, hashes) {
    return (equipos || [])
      .filter(t => publicadas && publicadas[t.id]
        && plantillaDesactualizada(publicadas[t.id], t, (hashes || {})[t.id]))
      .map(t => ({ teamId: t.id, teamName: t.name }));
  }
  /* Suscriptor de un jugador publicado: el flag, o el nombre con $ (la misma regla de
     jugadorParaEditor). Asi un jugador renombrado en el juego cuenta aunque la publicacion sea vieja. */
  function esSuscriptorPublicado(raw) {
    return !!raw.subscriber || String(raw.name || '').startsWith('$');
  }

  /* ---- Pedidos armados sobre una plantilla (slice 2.0-6.H) ----
     `cambios` de un pedido son valores ABSOLUTOS calculados contra la plantilla publicada
     que vio el presidente. Si el save cambio despues, aplicarlo deshace trabajo pagado.
     Para saber que vio el presidente: la publicacion vigente al crear el pedido. Si la
     plantilla se publico despues del pedido, esa vista no se puede reconstruir: se rechaza. */
  // Milisegundos de un Timestamp de Firestore, un Date, un ISO o un numero. null si no hay.
  function msDeFecha(v) {
    if (v == null) return null;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.toDate === 'function') return v.toDate().getTime();
    if (v instanceof Date) { const d = v.getTime(); return Number.isFinite(d) ? d : null; }
    const t = typeof v === 'string' ? Date.parse(v) : (typeof v === 'number' ? v : NaN);
    return Number.isFinite(t) ? t : null;
  }
  // null si el pedido se armo sobre la publicacion vigente; si no, el motivo.
  function vistaDelPedido(publicadoMs, creadoMs) {
    if (publicadoMs == null) return 'no hay plantilla publicada para este equipo';
    if (creadoMs == null) return 'el pedido no tiene fecha de creación';
    if (publicadoMs > creadoMs) return 'la plantilla se publicó después de este pedido: el presidente pidió sobre una versión anterior (tiene que pedir de nuevo)';
    return null;
  }
  // Compara lo que el pedido toca (cambios) con el jugador del save ahora. Ambos en forma de editor.
  // null si el save sigue igual a lo publicado en esos campos; si no, { campo, era, ahora }.
  function cambiosContraSave(publicadoJugador, saveJugador, cambios) {
    const dif = cambiosDesdeEditor(publicadoJugador, saveJugador);   // save vs publicado
    const era = cambiosDesdeEditor(saveJugador, publicadoJugador);   // publicado (lo que vio el presidente)
    const c = cambios || {};
    for (const grupo of Object.keys(c)) {
      const val = c[grupo];
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        for (const campo of Object.keys(val)) {
          if (dif[grupo] && Object.prototype.hasOwnProperty.call(dif[grupo], campo)) {
            return { campo: campo, era: era[grupo] ? era[grupo][campo] : undefined, ahora: dif[grupo][campo] };
          }
        }
      } else if (Object.prototype.hasOwnProperty.call(dif, grupo)) {
        return { campo: grupo, era: era[grupo], ahora: dif[grupo] };
      }
    }
    return null;
  }
  // Formacion del save contra la publicada (slots 0-10). null si son iguales; si no, el primer cambio.
  function formacionContraPublicada(publicadaSlots, saveSlots) {
    const porSlot = (arr) => {
      const m = {};
      (arr || []).forEach(s => { if (s && Number.isInteger(s.slot)) m[s.slot] = s; });
      return m;
    };
    const pub = porSlot(publicadaSlots), ahora = porSlot(saveSlots);
    for (let k = 0; k <= 10; k++) {
      const a = pub[k] || {}, b = ahora[k] || {};
      for (const campo of ['jugador', 'prof', 'lat', 'posNombre']) {
        const va = a[campo] === undefined ? null : a[campo];
        const vb = b[campo] === undefined ? null : b[campo];
        if (va !== vb) return { slot: k, campo: campo, era: va, ahora: vb };
      }
    }
    return null;
  }
  // true si algun pedido aplicado es posterior a la publicacion (Luis aplico lo que aun no publico).
  function aplicadosDespuesDePublicar(aplicados, publicadoMs) {
    const lista = aplicados || [];
    if (publicadoMs == null) return lista.length > 0;
    return lista.some(p => { const t = msDeFecha(p.aplicadoEn); return t != null && t > publicadoMs; });
  }

  /* Republicar (2.0-6.H2): si el doc ya guarda el mismo contenido (teamHash) y club, no se
     reescribe; asi publicadoEn no cambia y los pedidos armados sobre esa vista siguen validos. */
  function debeReescribirPublicacion(previa, teamHash, pes5ClubIdx) {
    if (!previa) return true;
    return !(previa.teamHash === teamHash && previa.pes5ClubIdx === pes5ClubIdx);
  }

  /* SYNC-1: el save abierto es mas viejo que el publicado? Compara la fecha de modificacion del
     archivo local con la que guardo la ultima subida (pes5_config/save.lastModified). Si la subida
     no la trae (anterior a SYNC-1), compara con subidoEn. Sin publicado o sin fecha local, no avisa. */
  function saveMasViejoQuePublicado(localLM, pub) {
    if (localLM == null || !pub) return false;
    let ref = null;
    if (typeof pub.lastModified === 'number') ref = pub.lastModified;
    else if (pub.subidoEn instanceof Date) ref = pub.subidoEn.getTime();
    else if (typeof pub.subidoEn === 'number') ref = pub.subidoEn;
    return ref != null && Number(localLM) < ref;
  }
  /* SYNC-1: los pedidos cuyo equipo esta en teamIds (teamId se compara como texto). */
  function pedidosDeEquipos(pedidos, teamIds) {
    const ids = new Set((teamIds || []).map(String));
    return (pedidos || []).filter(p => p && ids.has(String(p.teamId)));
  }

  /* FIX-CANCEL: el pedido de formacion pendiente mas reciente (o null). Solo manda lo que aun no aplico Luis:
     un pedido cancelado o aplicado no cuenta. Sin fecha (pedido local recien enviado) es el mas nuevo. */
  function formacionPendienteMasReciente(pedidos, msDe) {
    const ms = typeof msDe === 'function' ? msDe : (p => msDeFecha(p.creadoEn));
    const tiempo = p => { const m = ms(p); return m == null ? Number.MAX_SAFE_INTEGER : m; };
    const lista = (pedidos || []).filter(p => p && p.tipo === 'formacion' && p.estado === 'pendiente'
      && p.formacion && Array.isArray(p.formacion.slots));
    if (!lista.length) return null;
    return lista.slice().sort((a, b) => tiempo(a) - tiempo(b)).pop();
  }
  /* FORM-4: que cambio en QUIEN juega, entre dos 11 (ids de jugador en orden de slot 0-10).
     Devuelve textos: "Juan ↔ $Yuni" (dos titulares intercambian lugar) o "Entra X por Y" (quien entra
     toma el lugar de quien sale). nombreDe(id) da el nombre. [] si el 11 es el mismo. */
  function cambiosDeAlineacion(baseIds, nuevaIds, nombreDe) {
    const b = baseIds || [], n = nuevaIds || [];
    const txt = typeof nombreDe === 'function' ? nombreDe : (id => String(id));
    const out = [], hecho = new Set();
    for (let i = 0; i < n.length; i++) {
      if (hecho.has(i) || b[i] === n[i]) continue;
      const j = b.indexOf(n[i]);
      if (j >= 0 && j !== i && n[j] === b[i]) {
        out.push(txt(b[i]) + ' ↔ ' + txt(b[j]));
        hecho.add(i); hecho.add(j);
      } else {
        out.push('Entra ' + txt(n[i]) + ' por ' + txt(b[i]));
        hecho.add(i);
      }
    }
    return out;
  }

  /* ORD-2: el roster (por slot) tal como queda tras aplicar un 11 nuevo. Es el mismo calculo que
     ordenarTitulares de pes5-editor.js: cada titular que entra intercambia su slot con el que sale.
     Mejoras lo usa para ordenar la banca, asi se ve lo que la Tool va a escribir. */
  function rosterTrasTitulares(baseIds, titularesIds) {
    const r = (baseIds || []).slice(), t = titularesIds || [];
    for (let s = 0; s <= 10 && s < t.length; s++) {
      const quiere = t[s];
      if (r[s] === quiere) continue;
      const k = r.indexOf(quiere);
      if (k < 0) continue;
      [r[s], r[k]] = [r[k], r[s]];
    }
    return r;
  }

  /* ============================================================
     PED2 — varios pedidos del MISMO jugador en un mismo lote
     ------------------------------------------------------------
     Un lote (lo que se aplica de una vez en la Tool) puede traer dos o
     mas pedidos del mismo jugador. Se aplican en orden de `creadoEn`
     (el mas viejo primero: ver `pedidosEnOrdenDeCreacion`) y la Tool
     lleva, por jugador, los cambios que el lote ya escribio en la copia
     del save. La validacion de un pedido posterior compara el save
     contra «lo publicado + lo que este lote ya aplico»
     (`publicadoConAplicados`), nunca contra lo publicado solo: un campo
     que movio otro pedido del lote NO es una edicion de Luis. Un save
     con un valor distinto de los dos si lo es (y se rechaza).
     ============================================================ */

  /* Copia de lo publicado por el presidente con los cambios de este lote ya aplicados, en
     orden (misma forma que `publicadoJugador`, la del editor). No muta la entrada. Es contra
     esto que se valida un pedido que llega despues en el mismo lote. */
  function publicadoConAplicados(publicadoJugador, listaDeCambios) {
    if (!publicadoJugador) return null;
    let j = aplicarCambiosAlJugador(publicadoJugador, null);   // copia, sin tocar el original
    for (const cambios of (listaDeCambios || [])) {
      if (cambios) j = aplicarCambiosAlJugador(j, cambios);
    }
    return j;
  }

  /* Jugador publicado (forma del editor) pasado a la forma que lee el costo
     (`leerJugadorCompleto`): atributos / escala8 / habilidades / lesiones / altura / edad /
     pieDominante. Es el mapeo inverso de `cambiosDesdeEditor`, con los mismos mapas, y sirve
     para costear un pedido contra una base que no es el save (la plantilla publicada). */
  function jugadorReglasDeEditor(p) {
    const q = p || {};
    const stats = q.stats || {}, sec = q.sec || {};
    const ESCALA8 = { cons: true, cond: true, wff: true, wfa: true };
    const atributos = {}, escala8 = {}, habilidades = {};
    for (const [k, campo] of Object.entries(STAT_MAP)) {
      if (typeof stats[k] === 'number') atributos[campo] = stats[k];
    }
    for (const [k, campo] of Object.entries(SEC_MAP)) {
      if (typeof sec[k] !== 'number') continue;
      if (ESCALA8[k]) escala8[campo] = sec[k]; else atributos[campo] = sec[k];
    }
    if (q.abilities) for (const [k, campo] of Object.entries(ABILITY_MAP)) habilidades[campo] = q.abilities[k] === true;
    return {
      id: registroDeId(q.id),
      nombre: q.name == null ? '' : String(q.name),
      subscriber: q.subscriber === true || String(q.name || '').startsWith('$'),
      atributos: atributos,
      escala8: escala8,
      habilidades: habilidades,
      lesiones: sec.inj === undefined ? null : sec.inj,
      altura: q.height,
      edad: q.age,
      pieDominante: q.favfoot === 'I' ? 'izq' : 'der',
    };
  }

  /* Pedidos de un equipo en orden de creacion: el mas viejo primero (`creadoEn` ascendente).
     Sin fecha (pedido local recien creado) va al final, igual que formacionPendienteMasReciente.
     Sort estable: dos pedidos con la misma fecha conservan el orden en que llegaron. */
  function pedidosEnOrdenDeCreacion(pedidos) {
    return (pedidos || [])
      .map((p, i) => ({ p: p, i: i, ms: msDeFecha(p && p.creadoEn) }))
      .sort((a, b) => {
        const ta = a.ms == null ? Number.MAX_SAFE_INTEGER : a.ms;
        const tb = b.ms == null ? Number.MAX_SAFE_INTEGER : b.ms;
        return ta === tb ? a.i - b.i : ta - tb;
      })
      .map(x => x.p);
  }

  /* FV18: selector de alineación compartido (Formación en vivo y por defecto).
     catalogo: { esquemas: [{ nombre, variantes: [{ nombre, puestos }] }] }.
     codigos: códigos de posición de las 11 casillas de la alineación actual.
     Devuelve la lista de esquemas; al elegir uno, solo sus variantes y «Volver».
     Las acciones son nombres de funciones globales (data-onclick), no código. */
  function esquemaActualDe(catalogo, codigos, siglas) {
    const esquemas = (catalogo && catalogo.esquemas) || [];
    const porSigla = Array.isArray(siglas) && siglas.length >= 11;
    if (!porSigla && (!Array.isArray(codigos) || codigos.length < 11)) return null;
    for (let e = 0; e < esquemas.length; e++) {
      const vs = esquemas[e].variantes || [];
      for (let v = 0; v < vs.length; v++) {
        const pu = vs[v].puestos || [];
        const igual = porSigla
          ? function (p, i) { return String(p.sigla) === String(siglas[i]); }
          : function (p, i) { return Number(p.codigo) === Number(codigos[i]); };
        if (pu.length === 11 && pu.every(igual)) return { e: e, v: v };
      }
    }
    return null;
  }
  function selectorAlineacionHTML(o) {
    const esc = o.esc, escA = o.escA, ac = o.acciones;
    const E = (o.catalogo && o.catalogo.esquemas) || [];
    if (!o.catalogo) return '<div class="fv-sub"><p class="fv-hint">Cargando el catálogo del juego…</p></div>';
    if (!E.length) return '<div class="fv-sub"><p class="fv-hint">No se pudo cargar el catálogo de esquemas.</p></div>';
    const act = esquemaActualDe(o.catalogo, o.codigos, o.siglas);
    const e = o.esqSel != null ? E[o.esqSel] : null;
    if (!e) {
      return '<div class="fv-sub"><p class="fv-hint">Elige un esquema. Luego verás solo sus variantes; al tocar una se aplica en la cancha.</p>'
        + '<div class="fv-esq-lista" role="group" aria-label="Esquemas">' + E.map(function (x, i) {
          const esta = !!act && act.e === i;
          return '<button type="button" class="fv-mi" ' + ac.esquema + ' data-i="' + i + '" aria-pressed="' + (o.esqSel === i) + '">' + esc(x.nombre) + (esta ? '<small>Actual</small>' : '') + '</button>';
        }).join('') + '</div></div>';
    }
    return '<div class="fv-sub"><button type="button" class="fv-mi fv-esq-volver" ' + ac.volver + ' aria-label="Volver a la lista de esquemas">' + o.icono + '<span>Volver</span></button>'
      + '<p class="fv-hint">' + esc(e.nombre) + ': toca una variante para aplicarla.</p>'
      + '<div class="fv-esq-vars" role="group" aria-label="Variantes ' + escA(e.nombre) + '">' + (e.variantes || []).map(function (v, i) {
        const esta = !!act && act.e === o.esqSel && act.v === i;
        const prevAttr = o.prevVariante ? o.prevVariante(o.esqSel, i) : '';
        return '<button type="button" class="fv-esq-var' + (esta ? ' on' : '') + '" ' + ac.variante + ' data-i="' + i + '" aria-pressed="' + esta + '"' + prevAttr + '>' + esc(v.nombre) + '</button>';
      }).join('') + '</div></div>';
  }
  /* FORM-LOTE: en un lote (los pedidos de UN equipo que la Tool aplica de una vez), solo vale la
     formacion mas reciente. Los demas pedidos `tipo:'formacion'` del lote quedan reemplazados: no se
     aplican ni cuentan como error. «Mas reciente» = `creadoEn` mayor (igual criterio que
     formacionPendienteMasReciente: sin fecha es el mas nuevo). Empate de fecha: gana el ultimo en
     llegar a la lista (el orden de pedidosEnOrdenDeCreacion es estable). Los pedidos que no son de
     formacion no entran en el resultado.
     Devuelve { vigente: pedido|null, reemplazados: [pedido, ...] } (mismos objetos que recibe). */
  function formacionesDelLote(pedidos, msDe) {
    const ms = typeof msDe === 'function' ? msDe : (p => msDeFecha(p.creadoEn));
    const tiempo = p => { const m = ms(p); return m == null ? Number.MAX_SAFE_INTEGER : m; };
    const formas = (pedidos || []).filter(p => p && p.tipo === 'formacion');
    if (!formas.length) return { vigente: null, reemplazados: [] };
    const ordenados = formas.map((p, i) => ({ p: p, i: i, t: tiempo(p) }))
      .sort((a, b) => a.t === b.t ? a.i - b.i : a.t - b.t)
      .map(x => x.p);
    const vigente = ordenados[ordenados.length - 1];
    return { vigente: vigente, reemplazados: ordenados.slice(0, -1) };
  }

  /* FORM-LOTE: lineas del pedido de formacion: cambios de quien juega y de puntos, contra la base dada
     (aqui la PUBLICADA). Misma salida que tenia mejoras-page (_lineasFormacion). */
  function lineasDeFormacion(base, nueva, nombreBase, nombreNueva, nombreDe) {
    const txt = typeof nombreDe === 'function' ? nombreDe : (id => String(id));
    const lineas = cambiosDeAlineacion(base.map(s => s.id), nueva.map(s => s.id), txt)
      .map(t => ({ label: 'Cambio de alineación', from: '', to: t }));
    const puntos = base.some((s, i) => { const n = nueva[i]; return !n || s.x !== n.x || s.y !== n.y || s.pos !== n.pos; });
    if (puntos || !lineas.length) {
      const igual = nombreNueva === nombreBase;
      lineas.push({ label: 'Formación', from: igual ? '' : nombreBase, to: igual && puntos ? nombreNueva + ' (puntos movidos)' : nombreNueva });
    }
    return lineas;
  }

  /* FORM-LOTE: el pedido de formacion que reemplaza a las pendientes del equipo describe el cambio TOTAL
     contra la formacion PUBLICADA (no contra la pendiente). Sus bancaSwaps son los del pendiente mas reciente
     (en orden, porque la Tool los aplica sobre el save tal como queda) seguidos de los pares nuevos.
     o = { publicada: [{id,x,y,pos}], nueva: [{id,x,y,pos}], nombreBase, nombreNueva,
           nombreDe(id), registroDe(id), paresNuevos: [[idA, idB]], pendiente: formacion pendiente o null }
     Devuelve { lines, bancaSwaps }. Sin pendiente, bancaSwaps es solo lo nuevo (como antes). */
  function armarPedidoFormacion(o) {
    const pub = o.publicada || [], nueva = o.nueva || [];
    const nombreDe = typeof o.nombreDe === 'function' ? o.nombreDe : (id => String(id));
    const registroDe = typeof o.registroDe === 'function' ? o.registroDe : (id => id);
    const paresNuevos = o.paresNuevos || [];
    const swPend = o.pendiente && Array.isArray(o.pendiente.bancaSwaps) ? o.pendiente.bancaSwaps : [];
    const paresPend = [];
    for (let k = 0; k + 1 < swPend.length; k += 2) paresPend.push(['r' + swPend[k], 'r' + swPend[k + 1]]);
    const titularesCambian = pub.some((s, i) => !nueva[i] || s.id !== nueva[i].id || s.x !== nueva[i].x || s.y !== nueva[i].y || s.pos !== nueva[i].pos);
    const lines = titularesCambian ? lineasDeFormacion(pub, nueva, o.nombreBase, o.nombreNueva, nombreDe) : [];
    paresPend.concat(paresNuevos).forEach(([a, b]) => lines.push({ label: 'Banca', from: '', to: nombreDe(a) + ' ↔ ' + nombreDe(b) }));
    const bancaSwaps = swPend.slice(0, paresPend.length * 2)
      .concat(paresNuevos.reduce((acc, [a, b]) => acc.concat([registroDe(a), registroDe(b)]), []));
    return { lines: lines, bancaSwaps: bancaSwaps };
  }

  /* SIGLAS-1: un solo vocabulario para la lista y la cancha. Las siglas de CASILLA (PT, CT, DI, DD, CIZ, CDR,
     CCD, CC, MP, EI, ED, SD, DC) son las del juego y las que se guardan en la formacion. La posicion PRINCIPAL del
     jugador usa los codigos de PES (GK, CB, WB, SB, DMF, CMF, AMF, SMF, WG, SS, CF). Con el lado del jugador
     (side: 'I' izq., 'D' der., 'A' o nada = no se sabe) cada principal se traduce a la casilla que le corresponde;
     las de banda (WB, SB, SMF, WG) sin lado no se pueden traducir y quedan con la sigla generica del juego. */
  const CASILLA_DE_PRINCIPAL = { GK: 'PT', CB: 'CT', CWP: 'CT', DMF: 'CCD', CMF: 'CC', AMF: 'MP', SS: 'SD', CF: 'DC' };
  // DI/DD son el desglose de CA (carrilero, codigo SB); DLI/DLD el de LA (lateral, codigo WB).
  const CASILLA_DE_BANDA = {
    WB: { I: 'DLI', D: 'DLD' }, SB: { I: 'DI', D: 'DD' },
    SMF: { I: 'CIZ', D: 'CDR' }, WG: { I: 'EI', D: 'ED' },
  };
  /* SIGLA-JUEGO: fuente unica de las siglas de posicion principal del juego (pantalla de posiciones de PES5, medida
     en la 2.8, FV28). Los codigos de PES (GK, CB…) son los que se guardan; estas siglas son solo para mostrar. */
  const SIGLA_JUEGO = {
    GK: 'PT', CB: 'CT', CWP: 'LIB', SB: 'CA', WB: 'LA', DMF: 'CCD', CMF: 'CC',
    AMF: 'MP', SMF: 'VOL', WG: 'EX', SS: 'SD', CF: 'DC',
  };
  /* Codigo de posicion del save (byte 33 de la formacion, 0..40) -> sigla que se muestra.
     Tabla completa: incluye las variantes que el juego re-canoniza al guardar. */
  const POS_POR_CODIGO_COMPLETA = Object.freeze({
    0: 'PT', 1: 'CT', 2: 'CT', 3: 'CT', 4: 'LIB', 5: 'LIB', 6: 'CT', 7: 'CT',
    8: 'DI', 9: 'DD', 10: 'CCD', 11: 'CCD', 12: 'CCD', 13: 'CCD', 14: 'CCD',
    15: 'DLI', 16: 'DLD', 17: 'CC', 18: 'CC', 19: 'CC', 20: 'CC', 21: 'CC',
    22: 'CIZ', 23: 'CDR', 24: 'MP', 25: 'MP', 26: 'MP', 27: 'MP', 28: 'MP',
    29: 'EI', 30: 'ED', 31: 'SD', 32: 'SD', 33: 'SD', 34: 'SD',
    35: 'SD', 36: 'DC', 37: 'DC', 38: 'DC', 39: 'DC', 40: 'DC',
  });
  /* Casillas que sirven a un jugador (lista vacia si su principal no esta en la tabla). Sin lado, una banda
     sirve a las dos casillas de su banda. */
  function casillasDeJugador(primaryPos, side) {
    if (CASILLA_DE_PRINCIPAL[primaryPos]) return [CASILLA_DE_PRINCIPAL[primaryPos]];
    const banda = CASILLA_DE_BANDA[primaryPos];
    if (!banda) return [];
    if (side === 'I' || side === 'D') return [banda[side]];
    return [banda.I, banda.D];
  }
  /* Sigla que se muestra para la posicion principal. Las bandas con lado conocido muestran su desglose de casilla
     (WB I/D = DLI/DLD, SB = DI/DD, SMF = CIZ/CDR, WG = EI/ED); el resto, la sigla del juego (SIGLA_JUEGO). */
  function siglaDeJugador(primaryPos, side) {
    const banda = CASILLA_DE_BANDA[primaryPos];
    if (banda && (side === 'I' || side === 'D')) return banda[side];
    return SIGLA_JUEGO[primaryPos] || primaryPos || '';
  }
  /* ¿La casilla (sigla de casilla) es equivalente a la posicion principal del jugador? Si lo es, no se
     muestra el gris de «posicion principal» en la lista. Cuentan la principal y las posiciones SECUNDARIAS
     marcadas en el jugador (positions[k] === true, la misma regla del editor: una secundaria la puede jugar). */
  function esCasillaEquivalente(casilla, primaryPos, side, positions) {
    if (casillasDeJugador(primaryPos, side).indexOf(casilla) >= 0) return true;
    if (!positions) return false;
    return Object.keys(positions).some(k => positions[k] === true && k !== primaryPos
      && casillasDeJugador(k, side).indexOf(casilla) >= 0);
  }

  return {
    FLECHAS_ATAQUE,
    esquemaActualDe,
    selectorAlineacionHTML,
    direccionFlechaCancha,
    resolverPlantillaRival,
    vectorFlechaCancha,
    origenFlechaCancha,
    diametroPuntoCancha,
    NOMBRES_ESTRATEGIA,
    CAMPOS_TACTICA,
    VALORES_TACTICA,
    etiquetaCampoTactica,
    etiquetaValorTactica,
    copiarBloque,
    BRUJULA_FLECHAS,
    TEXTO_FLECHA,
    brujulaFlechasHTML,
    flechaAtaqueHTML,
    flechaDefensaHTML,
    flechaVectorHTML,
    publicadoConAplicados: publicadoConAplicados,
    formacionesDelLote: formacionesDelLote,
    casillasDeJugador: casillasDeJugador,
    siglaDeJugador: siglaDeJugador,
    esCasillaEquivalente: esCasillaEquivalente,
    CASILLA_DE_PRINCIPAL: CASILLA_DE_PRINCIPAL,
    SIGLA_JUEGO: SIGLA_JUEGO,
    POS_POR_CODIGO_COMPLETA: POS_POR_CODIGO_COMPLETA,
    CASILLA_DE_BANDA: CASILLA_DE_BANDA,
    armarPedidoFormacion: armarPedidoFormacion,
    lineasDeFormacion: lineasDeFormacion,
    jugadorReglasDeEditor: jugadorReglasDeEditor,
    pedidosEnOrdenDeCreacion: pedidosEnOrdenDeCreacion,
    rosterTrasTitulares: rosterTrasTitulares,
    cambiosDeAlineacion: cambiosDeAlineacion,
    formacionPendienteMasReciente: formacionPendienteMasReciente,
    debeReescribirPublicacion: debeReescribirPublicacion,
    saveMasViejoQuePublicado: saveMasViejoQuePublicado,
    pedidosDeEquipos: pedidosDeEquipos,
    msDeFecha: msDeFecha,
    vistaDelPedido: vistaDelPedido,
    cambiosContraSave: cambiosContraSave,
    formacionContraPublicada: formacionContraPublicada,
    aplicadosDespuesDePublicar: aplicadosDespuesDePublicar,
    STAT_MAP: STAT_MAP,
    SEC_MAP: SEC_MAP,
    ABILITY_MAP: ABILITY_MAP,
    POSITION_MAP: POSITION_MAP,
    BUCKET_BY_POS: BUCKET_BY_POS,
    POSITION_LABEL: POSITION_LABEL,
    INJ_BY_RAW: INJ_BY_RAW,
    jugadorParaEditor: jugadorParaEditor,
    plantillaParaEditor: plantillaParaEditor,
    registroDeId: registroDeId,
    cambiosDesdeEditor: cambiosDesdeEditor,
    atributosDeEditor: atributosDeEditor,
    jugadorEmparejarDeEditor: jugadorEmparejarDeEditor,
    aplicarCambiosAlJugador: aplicarCambiosAlJugador,
    canonicoJSON: canonicoJSON,
    contenidoDelEquipo: contenidoDelEquipo,
    plantillaDesactualizada: plantillaDesactualizada,
    desactualizadas: desactualizadas,
    esSuscriptorPublicado: esSuscriptorPublicado,
  };
});
