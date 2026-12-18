// Funciones de alto nivel para leer/escribir un option file de PES5 ya
// descifrado (Uint8Array), usando pes5-map.json como fuente de verdad de
// offsets. Puerto a browser de la logica validada en
// tools/pes5/write-test-full.js y tools/pes5/write-team-test.js (slice 5.A).

const PES5_EDITOR = (() => {
  const BASE = 36872, STRIDE = 124; // tabla de jugadores (bloque 4)
  const TEAM_BASE = 803608, TEAM_STRIDE = 140, TOTAL_TEAMS = 138; // bloque 6
  const ROSTER_BASE = 667458, ROSTER_STRIDE = 64, SLOTS = 32; // bloque 5

  let MAPA = null;
  async function cargarMapa(baseUrl = '') {
    if (MAPA) return MAPA;
    const res = await fetch(baseUrl + 'pes5-map.json');
    MAPA = await res.json();
    return MAPA;
  }

  // nombres de los 138 clubes (datos estaticos del juego, no cambian entre
  // saves) — para poblar selectores sin necesitar subir un option file.
  let NOMBRES_EQUIPOS = null;
  async function cargarNombresEquipos(baseUrl = '') {
    if (NOMBRES_EQUIPOS) return NOMBRES_EQUIPOS;
    const res = await fetch(baseUrl + 'pes5-teams.json');
    NOMBRES_EQUIPOS = await res.json();
    return NOMBRES_EQUIPOS;
  }

  // ---------- lectura/escritura de bits (LSB-first, igual que las calibraciones) ----------
  function bitsOf(bytes, off, len) {
    const bits = new Uint8Array(len * 8);
    for (let b = 0; b < len; b++) {
      const v = bytes[off + b];
      for (let k = 0; k < 8; k++) bits[b * 8 + k] = (v >> k) & 1;
    }
    return bits;
  }
  function writeBits(bytes, off, bits) {
    for (let b = 0; b < bits.length / 8; b++) {
      let v = 0;
      for (let k = 0; k < 8; k++) v |= bits[b * 8 + k] << k;
      bytes[off + b] = v;
    }
  }
  function getField(bytes, registro, bitStart, width) {
    const off = BASE + registro * STRIDE;
    const bits = bitsOf(bytes, off, STRIDE);
    let v = 0;
    for (let i = 0; i < width; i++) v |= bits[bitStart + i] << i;
    return v;
  }
  function setField(bytes, registro, bitStart, width, valor) {
    const off = BASE + registro * STRIDE;
    const bits = bitsOf(bytes, off, STRIDE);
    for (let i = 0; i < width; i++) bits[bitStart + i] = (valor >> i) & 1;
    writeBits(bytes, off, bits);
  }

  // ---------- jugadores: nombre <-> registro ----------
  function nombreDeRegistro(bytes, registro) {
    const off = BASE + registro * STRIDE;
    let s = '';
    for (let i = 0; i < 30; i += 2) {
      const code = bytes[off + i] | (bytes[off + i + 1] << 8);
      if (code === 0) break;
      s += String.fromCharCode(code);
    }
    return s.trim();
  }
  function buscarJugadorPorNombre(bytes, nombre) {
    for (let i = 0; i < 5000; i++) if (nombreDeRegistro(bytes, i) === nombre) return i;
    return -1;
  }

  // ---------- campos de jugador (busca el campo en cualquier categoria del mapa) ----------
  function _buscarDefCampo(mapa, nombreCampo) {
    const categorias = [
      ['atributos_0_99', mapa.atributos_0_99, 7, 'directo'],
      ['atributos_1_8', mapa.atributos_1_8, 3, 'menos1'],
      ['habilidades', mapa.habilidades, 1, 'directo'],
      ['posiciones', mapa.posiciones, 1, 'directo'],
    ];
    for (const [, obj, ancho, enc] of categorias) {
      if (obj && obj[nombreCampo]) return { bit: obj[nombreCampo].bit, ancho, enc, offset: 0 };
    }
    if (mapa.ajustes_basicos && mapa.ajustes_basicos[nombreCampo]) {
      const c = mapa.ajustes_basicos[nombreCampo];
      const offsetNum = nombreCampo === 'Edad' ? 15 : nombreCampo === 'Altura' ? 148 : 0;
      return { bit: c.bit, ancho: c.ancho_bits, enc: offsetNum ? 'suma' : 'directo', offset: offsetNum };
    }
    if (nombreCampo === 'Posicion registrada' && mapa.posicion_registrada) {
      return { bit: mapa.posicion_registrada.bit, ancho: mapa.posicion_registrada.ancho_bits, enc: 'directo', offset: 0 };
    }
    return null;
  }
  function leerCampoJugador(bytes, registro, nombreCampo) {
    const def = _buscarDefCampo(MAPA, nombreCampo);
    if (!def) throw new Error('campo no encontrado en el mapa: ' + nombreCampo);
    const crudo = getField(bytes, registro, def.bit, def.ancho);
    if (def.enc === 'menos1') return crudo + 1;
    if (def.enc === 'suma') return crudo + def.offset;
    return crudo;
  }
  function escribirCampoJugador(bytes, registro, nombreCampo, valor) {
    const def = _buscarDefCampo(MAPA, nombreCampo);
    if (!def) throw new Error('campo no encontrado en el mapa: ' + nombreCampo);
    let crudo = valor;
    if (def.enc === 'menos1') crudo = valor - 1;
    if (def.enc === 'suma') crudo = valor - def.offset;
    setField(bytes, registro, def.bit, def.ancho, crudo);
  }

  // ---------- posiciones de un jugador ----------
  // Devuelve los nombres de las posiciones marcadas (estrella), en el mismo
  // orden que la pantalla (de arriba/DC hacia abajo/Portero).
  function posicionesMarcadas(bytes, registro) {
    const marcadas = [];
    for (const [nombre, campo] of Object.entries(MAPA.posiciones)) {
      if (nombre.startsWith('_')) continue;
      if (getField(bytes, registro, campo.bit, 1)) marcadas.push({ nombre, bit: campo.bit });
    }
    marcadas.sort((a, b) => a.bit - b.bit); // ascendente = de abajo hacia arriba en pantalla
    return marcadas.map(m => m.nombre);
  }
  // Resuelve el nombre de la posicion registrada (circulo O) — lee el codigo
  // fijo de 4 bits (bits 428-431, LSB-first) y devuelve el nombre que
  // coincida en pes5-map.json > posicion_registrada > codigos, o null si no
  // hay coincidencia o no es uno de los codigos validos (1 o >=13 no existen).
  function posicionRegistrada(bytes, registro) {
    const codigoRaw = getField(bytes, registro, MAPA.posicion_registrada.bit, MAPA.posicion_registrada.ancho_bits);
    const codigos = MAPA.posicion_registrada.codigos || {};
    for (const [nombre, codigo] of Object.entries(codigos)) {
      if (codigo === codigoRaw) return nombre;
    }
    return null;
  }

  // ---------- banda/pie ----------
  // Lee la banda/pie del jugador (bits 542-543, relativo al pie actual en el
  // save) y devuelve el lado ABSOLUTO: 'der'|'izq'|'ambas'. Ver
  // pes5-map.json > ajustes_basicos > Banda (la nota explica la conversion).
  function leerBanda(bytes, registro) {
    const pieRaw = getField(bytes, registro, MAPA.ajustes_basicos['Pie dominante'].bit, 1);
    const pie = pieRaw === 1 ? 'izq' : 'der';
    const bandaRaw = getField(bytes, registro, MAPA.ajustes_basicos['Banda'].bit, 2);
    if (bandaRaw === 2) return 'ambas';
    if (bandaRaw === 0) return pie;
    if (bandaRaw === 1) return pie === 'der' ? 'izq' : 'der';
    return 'ambas';
  }
  // Escribe la banda/pie del jugador (bits 542-543). Recibe el lado ABSOLUTO
  // ('der'|'izq'|'ambas') y convierte a relativo segun el pie ACTUAL del save
  // (que ya puede haber cambiado en esta misma escritura). Valida que el lado
  // sea valido.
  function escribirBanda(bytes, registro, lado) {
    if (lado !== 'der' && lado !== 'izq' && lado !== 'ambas') {
      throw new Error('banda debe ser "der", "izq" o "ambas": ' + lado);
    }
    const pieRaw = getField(bytes, registro, MAPA.ajustes_basicos['Pie dominante'].bit, 1);
    const pie = pieRaw === 1 ? 'izq' : 'der';
    let bandaRaw = 0;
    if (lado === 'ambas') {
      bandaRaw = 2;
    } else if (lado === pie) {
      bandaRaw = 0;
    } else {
      bandaRaw = 1;
    }
    setField(bytes, registro, MAPA.ajustes_basicos['Banda'].bit, 2, bandaRaw);
  }

  // ---------- equipos (bloque 6 nombres + bloque 5 plantillas) ----------
  function nombreEquipo(bytes, indice) {
    const off = TEAM_BASE + indice * TEAM_STRIDE;
    let fin = off;
    while (fin < off + 24 && bytes[fin] !== 0) fin++;
    return new TextDecoder('utf-8').decode(bytes.slice(off, fin)).trim();
  }
  function buscarEquipoPorNombre(bytes, nombre) {
    for (let i = 0; i < TOTAL_TEAMS; i++) if (nombreEquipo(bytes, i) === nombre) return i;
    return -1;
  }
  function _rosterOffset(indiceEquipo) { return ROSTER_BASE + indiceEquipo * ROSTER_STRIDE; }
  function leerPlantillaEquipo(bytes, indiceEquipo) {
    const off = _rosterOffset(indiceEquipo);
    const ids = [];
    for (let s = 0; s < SLOTS; s++) {
      const id = bytes[off + s * 2] | (bytes[off + s * 2 + 1] << 8);
      if (id) ids.push(id);
    }
    return ids;
  }
  function _leerSlots(bytes, indiceEquipo) {
    const off = _rosterOffset(indiceEquipo);
    const slots = [];
    for (let s = 0; s < SLOTS; s++) slots.push(bytes[off + s * 2] | (bytes[off + s * 2 + 1] << 8));
    return slots;
  }
  function _escribirSlots(bytes, indiceEquipo, slots) {
    const off = _rosterOffset(indiceEquipo);
    for (let s = 0; s < SLOTS; s++) {
      const v = slots[s] || 0;
      bytes[off + s * 2] = v & 0xFF;
      bytes[off + s * 2 + 1] = (v >> 8) & 0xFF;
    }
  }
  function _mapaFormacion() {
    const f = MAPA && MAPA.formacionPredeterminada;
    if (!f) return {
      base: 716932, stride: 628, total: 138, cabecera: 100, bloques: { principal: 112, a: 283, b: 454 },
      campos: { profundidad: 0, lateral: 11, posicion: 21, flechasAtaque: 33, flechasStride: 9, flechasBytes: 8, actitudDefensiva: 131,
        sistemaDefensivo: 164, libero: 165, nivelAtaqueDefensa: 166, lineaPresionFueraContra: 167 },
      estrategiaBoton: 100, modoEstrategia: 105, lanzadores: 106,
    };
    const c = f.bloques.campos_relativos;
    return {
      base: f.registro.base, stride: f.registro.stride, total: f.registro.total_clubes,
      bloques: { principal: f.bloques.principal, a: f.bloques.A, b: f.bloques.B },
      cabecera: f.cabecera.offset,
      campos: {
        profundidad: c.profundidad.offset, lateral: c.lateral.offset, posicion: c.posicion.offset,
        flechasAtaque: c.flechasAtaque.offset, flechasStride: c.flechasAtaque.stride || 9,
        flechasBytes: c.flechasAtaque.bytes || 8, actitudDefensiva: c.actitudDefensiva.offset,
        sistemaDefensivo: c.sistemaDefensivo.offset, libero: c.libero.offset,
        nivelAtaqueDefensa: c.nivelAtaqueDefensa.offset, lineaPresionFueraContra: c.lineaPresionFueraContra.offset,
      },
      estrategiaBoton: f.cabecera.campos.estrategiaBoton.offset,
      modoEstrategia: f.cabecera.campos.modoEstrategia.offset,
      lanzadores: f.cabecera.campos.lanzadoresCapitan.offset,
    };
  }
  function _ajustarReferenciaLanzadores(bytes, indiceEquipo, mapeo) {
    const f = _mapaFormacion();
    const rec = f.base + indiceEquipo * f.stride;
    for (let i = 0; i < 6; i++) {
      const off = rec + f.cabecera + (f.lanzadores - f.cabecera) + i;
      if (Object.prototype.hasOwnProperty.call(mapeo, bytes[off])) bytes[off] = mapeo[bytes[off]];
    }
  }
  function _intercambiarSlotsRoster(bytes, indiceEquipo, slots, a, b) {
    [slots[a], slots[b]] = [slots[b], slots[a]];
    _ajustarReferenciaLanzadores(bytes, indiceEquipo, { [a]: b, [b]: a });
  }
  // DORSALES (bloque 5, uno por club). 32 bytes por club, en el mismo orden de casillas que el
  // roster (byte s = casilla s). Se guarda dorsal - 1: el #1 es 0, el #99 es 98. Verificado
  // contra el save real el 2026-11-28: los 138 clubes tienen sus 32 valores en 0..98 y el caso de
  // Santiago (Toldo #1 en la banca, Vivaldo #12 de titular) encaja: Vivaldo en la casilla 0 con 11,
  // Toldo en la casilla 11 con 0. Detalle en pes5-map.json > equipos.dorsales.
  const DORSAL_BASE = 659414, DORSAL_STRIDE = 32, DORSAL_MAX_RAW = 98;
  function _dorsalOffset(indiceEquipo) { return DORSAL_BASE + indiceEquipo * DORSAL_STRIDE; }
  function _leerDorsales(bytes, indiceEquipo) {
    const off = _dorsalOffset(indiceEquipo);
    const out = [];
    for (let s = 0; s < SLOTS; s++) out.push((bytes[off + s] || 0) & 0xFF);
    return out;
  }
  function _escribirDorsales(bytes, indiceEquipo, dorsales) {
    const off = _dorsalOffset(indiceEquipo);
    for (let s = 0; s < SLOTS; s++) bytes[off + s] = (dorsales[s] || 0) & 0xFF;
  }
  // Dorsales (numero real, 1..99) de cada casilla del roster. 0 = casilla vacia.
  function leerDorsalesEquipo(bytes, indiceEquipo) {
    const slots = _leerSlots(bytes, indiceEquipo);
    const dors = _leerDorsales(bytes, indiceEquipo);
    return slots.map((id, s) => (id ? dors[s] + 1 : 0));
  }
  // Numeros (raw) ya usados por las casillas ocupadas del equipo.
  function _dorsalesUsados(slots, dors) {
    const usados = new Set();
    for (let s = 0; s < SLOTS; s++) if (slots[s] !== 0) usados.add(dors[s]);
    return usados;
  }
  function _primerDorsalLibre(slots, dors) {
    const usados = _dorsalesUsados(slots, dors);
    for (let r = 0; r <= DORSAL_MAX_RAW; r++) if (!usados.has(r)) return r;
    return -1;
  }
  // Baja: el ultimo del roster ocupa la casilla que deja el que se va (como antes) y el dorsal
  // viaja con cada jugador. Devuelve el dorsal (1..99) que tenia el jugador que se fue.
  function darDeBajaJugador(bytes, indiceEquipo, idJugador) {
    const slots = _leerSlots(bytes, indiceEquipo);
    const dors = _leerDorsales(bytes, indiceEquipo);
    const idx = slots.indexOf(idJugador);
    if (idx < 0) throw new Error('jugador ' + idJugador + ' no esta en el equipo ' + indiceEquipo);
    let ultimoActivo = -1;
    for (let s = 0; s < SLOTS; s++) if (slots[s] !== 0) ultimoActivo = s;
    const liberado = dors[idx] + 1;
    if (idx !== ultimoActivo) {
      slots[idx] = slots[ultimoActivo]; dors[idx] = dors[ultimoActivo];
      // El jugador dado de baja no tiene ya un slot; sus roles pasan al portero
      // (slot 0), mientras que el jugador que se compacta conserva los suyos.
      _ajustarReferenciaLanzadores(bytes, indiceEquipo, { [idx]: 0, [ultimoActivo]: idx });
    } else _ajustarReferenciaLanzadores(bytes, indiceEquipo, { [idx]: 0 });
    slots[ultimoActivo] = 0; dors[ultimoActivo] = 0;
    _escribirSlots(bytes, indiceEquipo, slots);
    _escribirDorsales(bytes, indiceEquipo, dors);
    return liberado;
  }
  // Alta: el jugador ocupa la primera casilla libre. Conserva su dorsal (dorsalPrevio, 1..99) si
  // esta libre en el equipo destino; si no, toma el primer numero libre (1 en adelante).
  // Devuelve el dorsal asignado (1..99).
  function darDeAltaJugador(bytes, indiceEquipo, idJugador, dorsalPrevio) {
    const slots = _leerSlots(bytes, indiceEquipo);
    const dors = _leerDorsales(bytes, indiceEquipo);
    const libre = slots.indexOf(0);
    if (libre < 0) throw new Error('equipo ' + indiceEquipo + ' sin cupo (32/32)');
    const usados = _dorsalesUsados(slots, dors);
    let raw = -1;
    if (Number.isInteger(dorsalPrevio) && dorsalPrevio >= 1 && dorsalPrevio <= DORSAL_MAX_RAW + 1 && !usados.has(dorsalPrevio - 1)) {
      raw = dorsalPrevio - 1;
    } else {
      raw = _primerDorsalLibre(slots, dors);
      if (raw < 0) throw new Error('equipo ' + indiceEquipo + ' sin dorsal libre');
    }
    slots[libre] = idJugador;
    dors[libre] = raw;
    _escribirSlots(bytes, indiceEquipo, slots);
    _escribirDorsales(bytes, indiceEquipo, dors);
    return raw + 1;
  }
  // Devuelve el dorsal (1..99) que tiene el jugador en el equipo destino.
  function transferirJugador(bytes, indiceEquipoOrigen, indiceEquipoDestino, idJugador) {
    const dorsal = darDeBajaJugador(bytes, indiceEquipoOrigen, idJugador);
    return darDeAltaJugador(bytes, indiceEquipoDestino, idJugador, dorsal);
  }

  // ---------- formacion (bloque 5, registro de equipos editados) ----------
  // Cada club tiene un registro en el bloque 5 que empieza con su codigo (2 o 3
  // letras, ej. BIR) en un campo de 4 bytes y sigue con 32 bytes que son una
  // permutacion de 0..31 (el juego los reordena al cambiar titulares y
  // suplentes; ver FORMFIX mas abajo).
  // La formacion arranca 100 bytes despues del codigo:
  //   +12 .. +22  11 bytes = profundidad (defensa<->ataque), slots 0..10, 1..47
  //   +23 .. +32  10 bytes = lateral, slots 1..10 (el arquero va fijo al centro), 6..99
  // Verificado 2026-11-06 con cuatro cambios aislados in-game (Cunningham,
  // Upson, Melchiot, Jarosik, Heskey) contra el save real.
  const FORM_BUSCAR_DESDE = 657712, FORM_BUSCAR_HASTA = 803591; // bloque 5
  // FORMFIX: los 138 clubes tienen un registro de formacion en orden, uno por
  // club: 716932 + club * 628. El codigo de 3 letras del registro NO se
  // actualiza cuando el club se renombra (HECHICEROS FC conserva FCN, el de
  // FC Nantes; ATLETICO LECHUGUERO conserva WBA), asi que la posicion es la
  // forma segura de encontrar el registro propio. Ademas, cuando dos clubes
  // comparten codigo (FC Nantes y Nurnberg = FCN, Arsenal y AS Nancy = ASN)
  // la busqueda por codigo devolvia el registro del primero para los dos.
  const FORM_REL_DEPTH = 12, FORM_REL_LATERAL = 23, FORM_OFF_REGISTRO = 100;
  //   +33 .. +43  11 bytes = posicion declarada de cada slot (codigo interno
  //   del juego), independiente de la ubicacion en la cancha.
  // Verificado 2026-11-06: escribiendo 12 a mano el juego muestra CCD, y la
  // lista del juego coincide con estos codigos en los 11 titulares.
  // El juego re-canoniza algunos al guardar (CCD 12->14, DC 36<->40), por eso
  // se aceptan variantes al leer.
  const FORM_REL_POS = 33;
  const POS_CODIGO = {
    PT: 0, CT: 7, DI: 8, DD: 9, CCD: 12, DLI: 15, DLD: 16, CC: 19, CIZ: 22, CDR: 23,
    MP: 26, EI: 29, ED: 30, SD: 35, DC: 36,
  };
  const POS_POR_CODIGO = {
    0: 'PT', 1: 'CT', 7: 'CT', 8: 'DI', 9: 'DD',
    12: 'CCD', 14: 'CCD', 15: 'DLI', 16: 'DLD', 19: 'CC', 22: 'CIZ', 23: 'CDR',
    26: 'MP', 29: 'EI', 30: 'ED', 35: 'SD', 36: 'DC', 40: 'DC',
  };
  // La codificación canónica es limitada para conservar el editor anterior;
  // el lector completo reconoce también todas las variantes observadas en vivo.
  // La tabla completa vive en PES5_PLANTILLA (también la usa la web al leer
  // una plantilla publicada sin posNombre).
  const POS_POR_CODIGO_COMPLETA = (typeof PES5_PLANTILLA !== 'undefined' && PES5_PLANTILLA.POS_POR_CODIGO_COMPLETA) || {
    ...POS_POR_CODIGO,
    2: 'CT', 3: 'CT', 4: 'LIB', 5: 'LIB', 6: 'CT', 10: 'CCD', 11: 'CCD', 13: 'CCD',
    17: 'CC', 18: 'CC', 20: 'CC', 21: 'CC', 24: 'MP', 25: 'MP', 27: 'MP', 28: 'MP',
    31: 'SD', 32: 'SD', 33: 'SD', 34: 'SD', 37: 'DC', 38: 'DC', 39: 'DC',
  };
  function nomPosicion(codigo) { return POS_POR_CODIGO[codigo] || null; }
  function nomPosicionCompleta(codigo) { return POS_POR_CODIGO_COMPLETA[codigo] || null; }
  function codPosicion(nombre) { return POS_CODIGO[nombre] != null ? POS_CODIGO[nombre] : null; }

  function codigoCortoEquipo(bytes, indiceEquipo) {
    const off = TEAM_BASE + indiceEquipo * TEAM_STRIDE + 0x49;
    let fin = off;
    while (fin < off + 8 && bytes[fin] !== 0) fin++;
    return new TextDecoder('ascii').decode(bytes.slice(off, fin)).trim();
  }
  // El registro usa el codigo de 3 letras del nombre (Chelsea = CHE) que a
  // veces no coincide con el codigo corto del bloque 6 (CLS). Se prueban los
  // dos: el del bloque 6 y las 3 primeras letras del nombre.
  function _codigosEquipo(bytes, indiceEquipo) {
    const out = [];
    const c = codigoCortoEquipo(bytes, indiceEquipo);
    if (c) out.push(c.toUpperCase());
    const n = nombreEquipo(bytes, indiceEquipo).toUpperCase().replace(/[^A-Z]/g, '');
    if (n.length >= 3) out.push(n.slice(0, 3));
    return out.filter((v, i) => v && out.indexOf(v) === i);
  }
  function _esPermutacion32(bytes, off) {
    const visto = new Uint8Array(32);
    for (let k = 0; k < 32; k++) {
      const v = bytes[off + k];
      if (v >= 32 || visto[v]) return false;
      visto[v] = 1;
    }
    return true;
  }
  // Un registro de formacion empieza con el codigo (2 o 3 letras) y un 0, y
  // sigue con 32 bytes que son una permutacion de 0..31. El juego reordena esa
  // permutacion cuando cambian titulares/suplentes (no es siempre 0,1,2,...).
  function _registroValidoEn(bytes, i, codigos) {
    for (const cod of codigos) {
      if (!cod || cod.length > 3 || i + 4 + 32 > FORM_BUSCAR_HASTA) continue;
      let ok = true;
      for (let j = 0; ok && j < cod.length; j++) if (bytes[i + j] !== cod.charCodeAt(j)) ok = false;
      // el codigo ocupa 4 bytes: las letras y relleno con 0 (los codigos de 2
      // letras, como AZ, llevan dos 0 antes de la secuencia).
      for (let j = cod.length; ok && j < 4; j++) if (bytes[i + j] !== 0) ok = false;
      if (ok && _esPermutacion32(bytes, i + 4)) return true;
    }
    return false;
  }
  // FORMFIX: registro propio por posicion (no depende de que el codigo del
  // registro coincida con el nombre/codigo actual del club).
  function _registroPropioValido(bytes, i) {
    const f = _mapaFormacion(), fin = f.base + f.stride * f.total;
    if (!Number.isInteger(i) || i < f.base || i + f.stride > fin || i + f.stride > bytes.length) return false;
    // dos o tres letras y relleno con 0 hasta el byte 4
    if (bytes[i] < 65 || bytes[i] > 90 || bytes[i + 1] < 65 || bytes[i + 1] > 90) return false;
    for (let k = 2; k < 4; k++) {
      const v = bytes[i + k];
      if (k === 2 && v >= 65 && v <= 90) continue;
      if (v !== 0) return false;
    }
    return _esPermutacion32(bytes, i + 4);
  }
  function _buscarRegistroFormacion(bytes, codigos, indiceEquipo) {
    const f = _mapaFormacion();
    // 1) el registro del propio club (posicion fija en el bloque 5). Es el
    //    unico criterio que distingue clubes con el mismo codigo y el que
    //    sigue funcionando cuando el club se renombro y el registro conserva
    //    el codigo viejo.
    if (Number.isInteger(indiceEquipo) && indiceEquipo >= 0 && indiceEquipo < f.total) {
      const propio = f.base + indiceEquipo * f.stride;
      if (_registroPropioValido(bytes, propio)) return propio;
    }
    // 2) respaldo: buscar por codigo dentro del rango, aceptando cualquier
    //    permutacion de 0..31 (asi se encuentran los registros que el juego
    //    reordeno y los buffers sin la posicion del club).
    const desde = FORM_BUSCAR_DESDE, hasta = Math.min(FORM_BUSCAR_HASTA, f.base + f.stride * f.total);
    for (let i = desde; i + 40 <= hasta; i++) {
      if (_registroValidoEn(bytes, i, codigos)) return i;
    }
    return -1;
  }
  function leerFormacionEquipo(bytes, indiceEquipo) {
    const codigos = _codigosEquipo(bytes, indiceEquipo);
    const rec = _buscarRegistroFormacion(bytes, codigos, indiceEquipo);
    if (rec < 0) return null;
    const base = rec + FORM_OFF_REGISTRO;
    const ids = leerPlantillaEquipo(bytes, indiceEquipo);
    const slots = [];
    for (let s = 0; s < 11; s++) {
      const posCodigo = bytes[base + FORM_REL_POS + s];
      slots.push({
        slot: s,
        jugador: ids[s] != null ? ids[s] : null,
        prof: bytes[base + FORM_REL_DEPTH + s],
        lat: s === 0 ? null : bytes[base + FORM_REL_LATERAL + (s - 1)],
        pos: posCodigo,
        posNombre: nomPosicionCompleta(posCodigo),
      });
    }
    return { codigo: codigos[0] || null, offset: rec, nombre: nombreFormacion(slots), slots };
  }
  function _errorFormacion(codigo, mensaje) { const e = new Error(mensaje); e.codigo = codigo; return e; }
  function _validarNumero(codigo, valor, min, max, campo) {
    if (!Number.isInteger(valor) || valor < min || valor > max) throw _errorFormacion(codigo, `${campo}: valor fuera de rango (${min}..${max})`);
  }
  function leerFormacionCompleta(bytes, indiceEquipo) {
    const codigos = _codigosEquipo(bytes, indiceEquipo), rec = _buscarRegistroFormacion(bytes, codigos, indiceEquipo);
    if (rec < 0) return null;
    const f = _mapaFormacion(), b = f.campos, cab = rec + f.cabecera;
    const nombres = ['principal', 'a', 'b'], bases = nombres.map(n => f.bloques[n]);
    const bloques = {};
    for (let bi = 0; bi < 3; bi++) {
      const nombre = nombres[bi], base = rec + bases[bi], slots = [];
      for (let s = 0; s < 11; s++) slots.push({
        slot: s, prof: bytes[base + b.profundidad + s],
        lat: s === 0 ? null : bytes[base + b.lateral + s - 1],
        pos: bytes[base + b.posicion + s], posNombre: POS_POR_CODIGO_COMPLETA[bytes[base + b.posicion + s]] || null,
        flechas: Array.from(bytes.slice(base + b.flechasAtaque + s * b.flechasStride,
          base + b.flechasAtaque + s * b.flechasStride + b.flechasBytes)),
        actitudDef: bytes[base + b.actitudDefensiva + s],
      });
      const estrategia = Array.from(bytes.slice(base + b.lineaPresionFueraContra, base + b.lineaPresionFueraContra + 4));
      bloques[nombre] = {
        slots, sistemaDef: bytes[base + b.sistemaDefensivo], liberoSlot: bytes[base + b.libero],
        nivel: bytes[base + b.nivelAtaqueDefensa], linea: estrategia[0], presion: estrategia[1],
        fueraJuego: estrategia[2], contra: estrategia[3],
      };
    }
    return {
      codigo: codigos[0] || null, offset: rec, bloques,
      estrategia: { botones: Array.from(bytes.slice(cab + (f.estrategiaBoton - f.cabecera), cab + (f.estrategiaBoton - f.cabecera) + 4)), modo: bytes[cab + (f.modoEstrategia - f.cabecera)] },
      lanzadores: { cornerIzq: bytes[cab + 6], cornerDer: bytes[cab + 7], tlLargo: bytes[cab + 8], tlCorto: bytes[cab + 9], penal: bytes[cab + 10], capitan: bytes[cab + 11] },
    };
  }
  function _escribirFormacionCompletaMutable(bytes, indiceEquipo, datos, opciones) {
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw _errorFormacion('formacion', 'Los datos de formación deben ser un objeto.');
    const codigos = _codigosEquipo(bytes, indiceEquipo), rec = _buscarRegistroFormacion(bytes, codigos, indiceEquipo);
    if (rec < 0) throw _errorFormacion('registro', `No hay registro de formación para el club ${indiceEquipo}.`);
    const f = _mapaFormacion(), b = f.campos;
    const bases = { principal: rec + f.bloques.principal, a: rec + f.bloques.a, b: rec + f.bloques.b };
    const cambios = [];
    const add = (off, valor) => cambios.push([off, valor]);
    if (datos.bloques != null) {
      if (!datos.bloques || typeof datos.bloques !== 'object' || Array.isArray(datos.bloques)) throw _errorFormacion('bloques', 'bloques debe ser un objeto.');
      for (const nombre of Object.keys(datos.bloques)) {
        if (!Object.prototype.hasOwnProperty.call(bases, nombre)) throw _errorFormacion('bloque', `Bloque desconocido: ${nombre}.`);
        const x = datos.bloques[nombre]; if (!x || typeof x !== 'object') throw _errorFormacion('bloque', `El bloque ${nombre} no es válido.`);
        const base = bases[nombre];
        if (x.slots != null) {
          if (!Array.isArray(x.slots) || x.slots.length > 11) throw _errorFormacion('slots', `Los slots de ${nombre} deben ser una lista de hasta 11 elementos.`);
          for (const s of x.slots) {
            if (!s || !Number.isInteger(s.slot) || s.slot < 0 || s.slot > 10) throw _errorFormacion('slot', 'El slot debe ser un entero entre 0 y 10.');
            const k = s.slot;
            for (const [prop, rel, min, max, label] of [['prof', b.profundidad, 1, 47, 'prof'], ['lat', b.lateral, 6, 99, 'lat']]) if (s[prop] != null) {
              if (prop === 'lat' && k === 0) throw _errorFormacion('lat', 'El arquero no tiene lateral.');
              _validarNumero(prop, s[prop], min, max, label); add(base + rel + (prop === 'lat' ? k - 1 : k), s[prop]);
            }
            let pos = null;
            if (s.pos != null) pos = s.pos;
            else if (s.posNombre != null) {
              pos = codPosicion(s.posNombre);
              if (pos == null) throw _errorFormacion('pos', 'El nombre de posición no es válido.');
            }
            if (pos != null) { if (!Number.isInteger(pos) || !Object.prototype.hasOwnProperty.call(POS_POR_CODIGO_COMPLETA, pos)) throw _errorFormacion('pos', 'El código de posición no es válido.'); add(base + b.posicion + k, pos); }
            if (s.flechas != null) {
              if (!Array.isArray(s.flechas) || s.flechas.length !== b.flechasBytes) throw _errorFormacion('flechas', `Cada slot debe tener exactamente ${b.flechasBytes} flechas.`);
              s.flechas.forEach((v, i) => { _validarNumero('flechas', v, 0, 1, 'flechas'); add(base + b.flechasAtaque + k * b.flechasStride + i, v); });
            }
            if (s.actitudDef != null) { _validarNumero('actitudDef', s.actitudDef, 0, 2, 'actitud defensiva'); add(base + b.actitudDefensiva + k, s.actitudDef); }
          }
        }
        if (x.sistemaDef != null) { _validarNumero('sistemaDef', x.sistemaDef, 0, 2, 'sistema defensivo'); add(base + b.sistemaDefensivo, x.sistemaDef); }
        if (x.liberoSlot != null) {
          const preservarSinCambio = x.liberoSlot === 0 && bytes[base + b.libero] === 0 && bytes[base + b.sistemaDefensivo] !== 1;
          if (x.liberoSlot !== 255 && !preservarSinCambio) _validarNumero('liberoSlot', x.liberoSlot, 1, 10, 'casilla del líbero');
          add(base + b.libero, x.liberoSlot);
        }
        if (x.nivel != null) { _validarNumero('nivel', x.nivel, 0, 3, 'nivel'); add(base + b.nivelAtaqueDefensa, x.nivel); }
        for (const [prop, idx] of [['linea', 0], ['presion', 1], ['fueraJuego', 2], ['contra', 3]]) if (x[prop] != null) { _validarNumero(prop, x[prop], 0, 2, prop); add(base + b.lineaPresionFueraContra + idx, x[prop]); }
      }
    }
    if (datos.estrategia != null) {
      const x = datos.estrategia; if (!x || typeof x !== 'object') throw _errorFormacion('estrategia', 'estrategia debe ser un objeto.');
      if (x.botones != null) {
        if (!Array.isArray(x.botones) || x.botones.length !== 4) throw _errorFormacion('botones', 'La estrategia requiere cuatro botones.');
        x.botones.forEach((v, i) => {
          _validarNumero('botones', v, 0, 12, 'botón de estrategia');
          // Solo la aplicación de pedidos semi-automáticos preserva L2. La
          // escritura completa mantiene su contrato y escribe los cuatro bytes.
          if (i === 0 && opciones && opciones.preservarL2 && x.modo === 1) return;
          add(rec + f.estrategiaBoton + i, v);
        });
      }
      if (x.modo != null) { _validarNumero('modo', x.modo, 0, 1, 'modo de estrategia'); add(rec + f.modoEstrategia, x.modo); }
    }
    if (datos.lanzadores != null) {
      const x = datos.lanzadores; if (!x || typeof x !== 'object') throw _errorFormacion('lanzadores', 'lanzadores debe ser un objeto.');
      const props = ['cornerIzq', 'cornerDer', 'tlLargo', 'tlCorto', 'penal', 'capitan'], roster = _leerSlots(bytes, indiceEquipo);
      for (let i = 0; i < props.length; i++) if (x[props[i]] != null) {
        const v = x[props[i]]; _validarNumero('lanzadores', v, 0, 31, props[i]);
        if (!roster[v]) throw _errorFormacion('lanzadores', `${props[i]} apunta a una casilla vacía (${v}).`);
        add(rec + f.lanzadores + i, v);
      }
    }
    for (const [off, v] of cambios) bytes[off] = v;
    return rec;
  }
  function escribirFormacionCompleta(bytes, indiceEquipo, datos) {
    const trabajo = Uint8Array.from(bytes);
    const rec = _escribirFormacionCompletaMutable(trabajo, indiceEquipo, datos);
    bytes.set(trabajo);
    return rec;
  }
  function copiarBloque(datos, origen, destino) {
    return PES5_PLANTILLA.copiarBloque(datos, origen, destino);
  }
  function escribirFormacionEquipo(bytes, indiceEquipo, slots) {
    const codigos = _codigosEquipo(bytes, indiceEquipo);
    const rec = _buscarRegistroFormacion(bytes, codigos, indiceEquipo);
    if (rec < 0) throw new Error('no hay registro de formacion para el club ' + indiceEquipo);
    const base = rec + FORM_OFF_REGISTRO;
    for (const s of slots || []) {
      if (!s || !Number.isInteger(s.slot) || s.slot < 0 || s.slot > 10) continue;
      if (Number.isFinite(s.prof)) bytes[base + FORM_REL_DEPTH + s.slot] = Math.max(1, Math.min(47, s.prof | 0));
      if (s.slot > 0 && Number.isFinite(s.lat)) bytes[base + FORM_REL_LATERAL + (s.slot - 1)] = Math.max(6, Math.min(99, s.lat | 0));
      const codigoPos = Number.isFinite(s.pos) ? s.pos : codPosicion(s.posNombre);
      if (codigoPos != null) bytes[base + FORM_REL_POS + s.slot] = codigoPos & 0xFF;
    }
    return rec;
  }
  // FORM-1: pone los 11 titulares (slots 0-10 del roster) en el orden pedido. Quien entra de
  // suplente ocupa el slot del titular que sale, y ese titular pasa al lugar que dejó el
  // suplente (intercambio de slots: el resto del plantel no cambia). El arquero (slot 0) no se
  // mueve: registros[0] tiene que ser el del slot 0. Devuelve cuantos intercambios hizo (0 = ya estaba).
  function ordenarTitulares(bytes, indiceEquipo, registros) {
    if (!Array.isArray(registros) || registros.length !== 11) throw new Error('hacen falta 11 titulares');
    if (new Set(registros).size !== 11) throw new Error('hay titulares repetidos');
    const slots = _leerSlots(bytes, indiceEquipo);
    const dors = _leerDorsales(bytes, indiceEquipo);
    for (const r of registros) if (!slots.includes(r)) throw new Error('el jugador ' + r + ' no esta en el plantel');
    let cambios = 0;
    for (let s = 0; s <= 10; s++) {
      const quiere = registros[s];
      if (slots[s] === quiere) continue;
      const k = slots.indexOf(quiere); // k > s: los slots 0..s-1 ya tienen su titular
      _intercambiarSlotsRoster(bytes, indiceEquipo, slots, s, k);
      [dors[s], dors[k]] = [dors[k], dors[s]]; // el dorsal viaja con el jugador
      cambios++;
    }
    if (cambios) { _escribirSlots(bytes, indiceEquipo, slots); _escribirDorsales(bytes, indiceEquipo, dors); }
    return cambios;
  }
  // FORM-1 (atomico): aplica el orden de titulares y la formacion de un pedido sobre una COPIA
  // del buffer. Solo si los dos pasos salen bien se pasa el resultado a `bytes`. Si cualquiera
  // lanza, `bytes` queda intacto (la tanda comparte un solo buffer: un roster reordenado a medias
  // se escribiria al save junto con el resto). Devuelve los intercambios de titulares.
  /* ORD-4: la banca viaja como intercambios: pares [a1,b1,a2,b2,...] en el orden en que los hizo el presidente.
     Cada par es un swap exacto de sus dos slots. Si alguno de los dos ya no esta en la banca (slots 11 en
     adelante, despues de los titulares) lanza con codigo 'banca' y el registro en e.registro; un formato
     invalido lanza con codigo 'banca-formato'. Los demas cambios de la banca (fichajes, bajas) no lo impiden.
     Trabaja sobre `bytes`: quien llama usa una copia, asi que si lanza no queda nada a medias. */
  function ordenarBancaSwaps(bytes, indiceEquipo, pares) {
    const fallo = (codigo, m, registro) => { const e = new Error(m); e.codigo = codigo; if (registro != null) e.registro = registro; return e; };
    if (!Array.isArray(pares) || pares.length % 2 !== 0 || pares.length > 32) throw fallo('banca-formato', 'formato invalido');
    for (let k = 0; k < pares.length; k += 2) {
      if (!Number.isInteger(pares[k]) || !Number.isInteger(pares[k + 1]) || pares[k] <= 0 || pares[k + 1] <= 0) throw fallo('banca-formato', 'valor invalido');
      if (pares[k] === pares[k + 1]) throw fallo('banca-formato', 'un par repite al mismo jugador');
    }
    const slots = _leerSlots(bytes, indiceEquipo);
    const dors = _leerDorsales(bytes, indiceEquipo);
    const banca = slots.slice(11);
    for (const r of pares) if (!banca.includes(r)) throw fallo('banca', 'ya no esta en la banca', r);
    for (let k = 0; k < pares.length; k += 2) {
      const a = slots.indexOf(pares[k]), b = slots.indexOf(pares[k + 1]);
      _intercambiarSlotsRoster(bytes, indiceEquipo, slots, a, b);
      [dors[a], dors[b]] = [dors[b], dors[a]]; // el dorsal viaja con el jugador
    }
    _escribirSlots(bytes, indiceEquipo, slots);
    _escribirDorsales(bytes, indiceEquipo, dors);
    return pares.length / 2;
  }
  // SAVEFORM: la posicion de las 11 casillas viaja en `formacion.slots` del
  // pedido. La tactica parcial puede venir de un borrador viejo (localStorage)
  // con prof/lat/pos/posNombre de otras casillas: no debe pisar el pedido.
  function _extraTacticaSinPosiciones(extra) {
    if (extra == null || typeof extra !== 'object') return extra;
    const copia = JSON.parse(JSON.stringify(extra));
    const bloques = copia && copia.bloques;
    if (!bloques || typeof bloques !== 'object') return copia;
    for (const nombre of Object.keys(bloques)) {
      const bloque = bloques[nombre];
      if (!bloque || !Array.isArray(bloque.slots)) continue;
      for (const s of bloque.slots) {
        if (!s || typeof s !== 'object') continue;
        delete s.prof;
        delete s.lat;
        delete s.pos;
        delete s.posNombre;
      }
    }
    return copia;
  }
  function aplicarFormacionPedido(bytes, indiceEquipo, registros, slots, bancaSwaps, extra) {
    const trabajo = Uint8Array.from(bytes);
    const cambios = ordenarTitulares(trabajo, indiceEquipo, registros);
    if (bancaSwaps !== undefined && bancaSwaps !== null) ordenarBancaSwaps(trabajo, indiceEquipo, bancaSwaps); // despues de los titulares
    escribirFormacionEquipo(trabajo, indiceEquipo, slots);
    if (extra != null) _escribirFormacionCompletaMutable(trabajo, indiceEquipo, _extraTacticaSinPosiciones(extra), { preservarL2: true });
    bytes.set(trabajo);
    return cambios;
  }
  // 4-4-2 / 4-3-3 / etc. contando los 10 jugadores de campo por franja de
  // profundidad (mismas franjas que la grilla: defensa 1-15, medio 16-34, ataque 35-47).
  function nombreFormacion(slots) {
    const campo = (slots || []).filter(s => s && s.slot > 0);
    const def = campo.filter(s => s.prof <= 15).length;
    const med = campo.filter(s => s.prof >= 16 && s.prof <= 34).length;
    const att = campo.filter(s => s.prof >= 35).length;
    return `${def}-${med}-${att}`;
  }

  // ---------- nombre de camiseta (+0x20, ascii, 16 bytes) ----------
  function nombreCamisetaDeRegistro(bytes, registro) {
    const off = BASE + registro * STRIDE + 0x20;
    let fin = off;
    while (fin < off + 16 && bytes[fin] !== 0) fin++;
    return new TextDecoder('utf-8').decode(bytes.slice(off, fin)).trim();
  }

  // ---------- contador de ediciones (+0x32, uint16LE — el hueco exacto
  // entre camiseta (+0x20..+0x2f) y el primer campo de ajustes_basicos
  // (Pie dominante, +0x34.0) ----------
  function _offContador(registro) { return BASE + registro * STRIDE + 0x32; }
  function _leerContador(bytes, registro) {
    const off = _offContador(registro);
    return bytes[off] | (bytes[off + 1] << 8);
  }
  function _incrementarContador(bytes, registro) {
    const off = _offContador(registro);
    const v = (_leerContador(bytes, registro) + 1) & 0xFFFF;
    bytes[off] = v & 0xFF;
    bytes[off + 1] = (v >> 8) & 0xFF;
    return v;
  }

  const LESIONES_POR_RAW = ['C', 'B', 'A']; // ver pes5-map.json > ajustes_basicos['Resistencia lesiones']

  // ---------- jugador completo: todos los campos de un registro en un objeto ----------
  // Las claves de atributos/escala8/habilidades son EXACTAMENTE las de
  // pes5-map.json (mismo nombre, sin traducir/renombrar) — es la unica
  // fuente de verdad, para que el mapa siga sirviendo de referencia unica.
  function leerJugadorCompleto(bytes, id) {
    const atributos = {};
    for (const nombre of Object.keys(MAPA.atributos_0_99)) {
      if (nombre.startsWith('_')) continue;
      atributos[nombre] = leerCampoJugador(bytes, id, nombre);
    }
    const escala8 = {};
    for (const nombre of Object.keys(MAPA.atributos_1_8)) {
      if (nombre.startsWith('_')) continue;
      escala8[nombre] = leerCampoJugador(bytes, id, nombre);
    }
    const habilidades = {};
    for (const nombre of Object.keys(MAPA.habilidades)) {
      if (nombre.startsWith('_')) continue;
      habilidades[nombre] = !!leerCampoJugador(bytes, id, nombre);
    }
    const pieRaw = leerCampoJugador(bytes, id, 'Pie dominante');
    const lesionesRaw = leerCampoJugador(bytes, id, 'Resistencia lesiones');
    const nombre = nombreDeRegistro(bytes, id);

    return {
      id,
      nombre,
      nombreCamiseta: nombreCamisetaDeRegistro(bytes, id),
      atributos,
      escala8,
      habilidades,
      edad: leerCampoJugador(bytes, id, 'Edad'),
      pieDominante: pieRaw === 1 ? 'izq' : 'der',
      // Un valor crudo fuera de 0-2 queda en null (desconocido), nunca se lee como C.
      lesiones: LESIONES_POR_RAW[lesionesRaw] !== undefined ? LESIONES_POR_RAW[lesionesRaw] : null,
      altura: leerCampoJugador(bytes, id, 'Altura'),
      posiciones: posicionesMarcadas(bytes, id),
      posicionRegistrada: posicionRegistrada(bytes, id),
      banda: leerBanda(bytes, id),
      contadorEdiciones: _leerContador(bytes, id),
      // Slice D.R, punto 5e (dato del usuario, 15/09): un jugador es
      // suscriptor si su nombre en el save empieza con "$" (convencion que
      // Luis ya usa dentro del juego, ej. "$TheRationalUser"). Flag de
      // SOLO LECTURA: el "$" se muestra tal cual en `nombre`, nunca se
      // recorta ni se escribe de vuelta modificado.
      subscriber: nombre.startsWith('$'),
    };
  }

  // Aplica solo las claves presentes en `cambios` (parcial). Valida rangos
  // (atributos 0-99, escala8 1-8, altura 148-205cm — el campo permite hasta
  // 211 en los 6 bits crudos, pero el editor de PES5 solo admite hasta 205
  // y ese es el tope real del juego (slice C2.2 bis, dato del usuario
  // 15/09) —, edad 15-46), incrementa
  // el contador de ediciones (+0x32) una sola vez si escribio algo, y
  // devuelve la lista de campos escritos.
  //
  // Slice P: edita ahora posiciones (bits 0/1 de cada una de las 12) y
  // posicionRegistrada (codigo fijo de 4 bits). La banda se escribe ANTES del
  // pie para conservar el lado absoluto si el pie cambia pero la banda no.
  // Slice C1.4: saltea (no escribe) los campos cuyo valor nuevo es igual al
  // valor actual en el save, y no incrementa el contador de ediciones si al
  // final no escribio ningun campo real (ver macro-slice, C1.4).
  function escribirJugadorCompleto(bytes, id, cambios) {
    const escritos = [];
    const codigos = MAPA.posicion_registrada.codigos || {};

    // Guardar el lado absoluto ANTES de cambiar nada
    let lado0 = leerBanda(bytes, id);

    if (cambios && cambios.atributos) {
      for (const [nombre, valor] of Object.entries(cambios.atributos)) {
        if (!MAPA.atributos_0_99[nombre]) throw new Error('atributo no encontrado en el mapa: ' + nombre);
        if (!Number.isInteger(valor) || valor < 0 || valor > 99) throw new Error(`${nombre}: valor fuera de rango (0-99): ${valor}`);
        if (leerCampoJugador(bytes, id, nombre) === valor) continue;
        escribirCampoJugador(bytes, id, nombre, valor);
        escritos.push('atributos.' + nombre);
      }
    }
    if (cambios && cambios.escala8) {
      for (const [nombre, valor] of Object.entries(cambios.escala8)) {
        if (!MAPA.atributos_1_8[nombre]) throw new Error('campo de escala 1-8 no encontrado en el mapa: ' + nombre);
        if (!Number.isInteger(valor) || valor < 1 || valor > 8) throw new Error(`${nombre}: valor fuera de rango (1-8): ${valor}`);
        if (leerCampoJugador(bytes, id, nombre) === valor) continue;
        escribirCampoJugador(bytes, id, nombre, valor);
        escritos.push('escala8.' + nombre);
      }
    }
    if (cambios && cambios.habilidades) {
      for (const [nombre, valor] of Object.entries(cambios.habilidades)) {
        if (!MAPA.habilidades[nombre]) throw new Error('habilidad no encontrada en el mapa: ' + nombre);
        const nuevo = valor ? 1 : 0;
        if (leerCampoJugador(bytes, id, nombre) === nuevo) continue;
        escribirCampoJugador(bytes, id, nombre, nuevo);
        escritos.push('habilidades.' + nombre);
      }
    }
    if (cambios && cambios.edad !== undefined) {
      if (!Number.isInteger(cambios.edad) || cambios.edad < 15 || cambios.edad > 46) throw new Error('edad fuera de rango (15-46): ' + cambios.edad);
      if (leerCampoJugador(bytes, id, 'Edad') !== cambios.edad) {
        escribirCampoJugador(bytes, id, 'Edad', cambios.edad);
        escritos.push('edad');
      }
    }
    if (cambios && cambios.altura !== undefined) {
      if (!Number.isInteger(cambios.altura) || cambios.altura < 148 || cambios.altura > 205) throw new Error('altura fuera de rango (148-205): ' + cambios.altura);
      if (leerCampoJugador(bytes, id, 'Altura') !== cambios.altura) {
        escribirCampoJugador(bytes, id, 'Altura', cambios.altura);
        escritos.push('altura');
      }
    }

    // Bloque pieDominante (ANTES de banda)
    if (cambios && cambios.pieDominante !== undefined) {
      if (cambios.pieDominante !== 'der' && cambios.pieDominante !== 'izq') throw new Error('pieDominante debe ser "der" o "izq": ' + cambios.pieDominante);
      const actual = leerCampoJugador(bytes, id, 'Pie dominante') === 1 ? 'izq' : 'der';
      if (actual !== cambios.pieDominante) {
        escribirCampoJugador(bytes, id, 'Pie dominante', cambios.pieDominante === 'izq' ? 1 : 0);
        escritos.push('pieDominante');
        // Si el pie cambio y no viene banda explicita, reescribir la banda para conservar el lado absoluto
        if (!cambios.banda) {
          const bandaRawActual = getField(bytes, id, MAPA.ajustes_basicos['Banda'].bit, 2);
          escribirBanda(bytes, id, lado0);
          const bandaRawNueva = getField(bytes, id, MAPA.ajustes_basicos['Banda'].bit, 2);
          if (bandaRawNueva !== bandaRawActual) {
            escritos.push('banda');
          }
        }
      }
    }

    // Bloque banda (DESPUES del pie, para que el pie sea el final)
    if (cambios && cambios.banda !== undefined) {
      const bandaRawActual = getField(bytes, id, MAPA.ajustes_basicos['Banda'].bit, 2);
      escribirBanda(bytes, id, cambios.banda);
      const bandaRawNueva = getField(bytes, id, MAPA.ajustes_basicos['Banda'].bit, 2);
      if (bandaRawNueva !== bandaRawActual) {
        escritos.push('banda');
      }
    }

    // Bloque lesiones (DESPUES de banda y pie, antes de posiciones)
    if (cambios && cambios.lesiones !== undefined) {
      const idx = LESIONES_POR_RAW.indexOf(cambios.lesiones);
      if (idx < 0) throw new Error('lesiones debe ser "A", "B" o "C": ' + cambios.lesiones);
      const actual = LESIONES_POR_RAW[leerCampoJugador(bytes, id, 'Resistencia lesiones')] || 'C';
      if (actual !== cambios.lesiones) {
        escribirCampoJugador(bytes, id, 'Resistencia lesiones', idx);
        escritos.push('lesiones');
      }
    }

    // Bloque posiciones y posicionRegistrada
    if (cambios && cambios.posiciones !== undefined && cambios.posiciones !== null) {
      const posiciones = cambios.posiciones;
      if (!Array.isArray(posiciones) || posiciones.length === 0) {
        throw new Error('posiciones debe ser un array no vacio');
      }
      // Validar que todos los nombres existen en el mapa
      for (const nombre of posiciones) {
        if (!MAPA.posiciones[nombre]) {
          throw new Error('posicion no encontrada en el mapa: ' + nombre);
        }
      }
      // Si viene posicionRegistrada, validar que este en el conjunto final
      if (cambios.posicionRegistrada !== undefined && cambios.posicionRegistrada !== null) {
        if (!posiciones.includes(cambios.posicionRegistrada)) {
          throw new Error('posicionRegistrada no esta en el conjunto de posiciones marcadas: ' + cambios.posicionRegistrada);
        }
      } else {
        // NO viene posicionRegistrada: verificar que la actual pertenece al conjunto final
        const registradaActual = posicionRegistrada(bytes, id);
        if (registradaActual && !posiciones.includes(registradaActual)) {
          throw new Error('la posicion registrada actual no pertenece al conjunto final, debe elegir una nueva posicionRegistrada');
        }
      }

      // Escribir los bits de posiciones (1 si esta en el conjunto, 0 si no)
      const posicionesPrevias = posicionesMarcadas(bytes, id);
      let posicionesChanged = false;
      for (const [nombre, campo] of Object.entries(MAPA.posiciones)) {
        if (nombre.startsWith('_')) continue;
        const estaba = posicionesPrevias.includes(nombre);
        const esta = posiciones.includes(nombre);
        if (estaba !== esta) {
          setField(bytes, id, campo.bit, 1, esta ? 1 : 0);
          posicionesChanged = true;
        }
      }
      if (posicionesChanged) escritos.push('posiciones');

      // Escribir la posicionRegistrada (codigo fijo)
      const registradaNueva = cambios.posicionRegistrada || posicionRegistrada(bytes, id);
      if (registradaNueva && codigos[registradaNueva] !== undefined) {
        const codigoViejo = getField(bytes, id, MAPA.posicion_registrada.bit, MAPA.posicion_registrada.ancho_bits);
        const codigoNuevo = codigos[registradaNueva];
        if (codigoViejo !== codigoNuevo) {
          setField(bytes, id, MAPA.posicion_registrada.bit, MAPA.posicion_registrada.ancho_bits, codigoNuevo);
          escritos.push('posicionRegistrada');
        }
      }
    } else if (cambios && cambios.posicionRegistrada !== undefined && cambios.posicionRegistrada !== null) {
      // Solo viene posicionRegistrada (sin posiciones): validar que pertenece a las marcadas actuales
      const marcadas = posicionesMarcadas(bytes, id);
      if (!marcadas.includes(cambios.posicionRegistrada)) {
        throw new Error('posicionRegistrada debe estar en el conjunto de posiciones marcadas actualmente');
      }
      const codigoViejo = getField(bytes, id, MAPA.posicion_registrada.bit, MAPA.posicion_registrada.ancho_bits);
      const codigoNuevo = codigos[cambios.posicionRegistrada];
      if (codigoViejo !== codigoNuevo) {
        setField(bytes, id, MAPA.posicion_registrada.bit, MAPA.posicion_registrada.ancho_bits, codigoNuevo);
        escritos.push('posicionRegistrada');
      }
    }

    if (escritos.length) _incrementarContador(bytes, id);
    return escritos;
  }

  // Plantilla completa de un club: leerJugadorCompleto(...) para cada slot
  // ocupado, en el orden del roster (mismo orden que leerPlantillaEquipo).
  // Cada jugador lleva `dorsal` (1..99, el del save de su casilla) y `slot` (casilla del roster).
  function leerPlantillaCompleta(bytes, indiceClub) {
    const slots = _leerSlots(bytes, indiceClub);
    const dorsales = leerDorsalesEquipo(bytes, indiceClub);
    const out = [];
    for (let s = 0; s < SLOTS; s++) {
      if (!slots[s]) continue;
      const j = leerJugadorCompleto(bytes, slots[s]);
      j.dorsal = dorsales[s];
      j.slot = s;
      out.push(j);
    }
    return out;
  }

  // Indices de TODOS los clubes que tienen a este jugador en su roster (un
  // jugador puede estar en su club Y en su seleccion a la vez — ver gotcha
  // en pes5-map.json > equipos.seleccion_vs_club / README 1.3).
  function equiposDelJugador(bytes, id) {
    const equipos = [];
    for (let i = 0; i < TOTAL_TEAMS; i++) {
      if (leerPlantillaEquipo(bytes, i).includes(id)) equipos.push(i);
    }
    return equipos;
  }

  return {
    cargarMapa, cargarNombresEquipos,
    buscarJugadorPorNombre, nombreDeRegistro,
    leerCampoJugador, escribirCampoJugador,
    posicionesMarcadas, posicionRegistrada,
    leerBanda, escribirBanda,
    buscarEquipoPorNombre, nombreEquipo, leerPlantillaEquipo,
    darDeBajaJugador, darDeAltaJugador, transferirJugador,
    leerDorsalesEquipo,
    codigoCortoEquipo, leerFormacionEquipo, escribirFormacionEquipo, leerFormacionCompleta, escribirFormacionCompleta, copiarBloque, nombreFormacion, ordenarTitulares, ordenarBancaSwaps, aplicarFormacionPedido,
    POS_CODIGO, POS_POR_CODIGO, POS_POR_CODIGO_COMPLETA, nomPosicion, nomPosicionCompleta, codPosicion,
    leerJugadorCompleto, escribirJugadorCompleto,
    leerPlantillaCompleta, equiposDelJugador,
  };
})();
