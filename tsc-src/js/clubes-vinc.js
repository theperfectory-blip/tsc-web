/* ============================================================
   CLUBES-VINC · otros clubes de un presidente (lógica pura, sin DOM)
   users/{uid}.clubesVinculados = [{ teamId:number, relacion:'ex'|'preside' }]
   Solo lo escribe el admin (Admin › Usuarios). `teamId` del usuario sigue siendo
   el equipo ACTIVO: permisos, mejoras, pedidos y coins no cambian con esta lista.
   - 'ex'      : Expresidente (ya no preside, se ve su historial).
   - 'preside' : También preside (preside además de su equipo activo).
   Tests: tools/test-clubes-vinc.js.
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CLUBES_VINC = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {

  const MAX_VINCULADOS = 5;
  const RELACIONES = ['ex', 'preside'];
  // Etiqueta corta (admin y chips) y la píldora del perfil en mayúsculas.
  const ETIQUETA = { ex: 'Expresidente', preside: 'También preside' };
  const PILL = { ex: 'EXPRESIDENTE', preside: 'TAMBIÉN PRESIDE' };

  function esTeamId(v) { return Number.isInteger(v) && v > 0; }
  function esRelacion(v) { return RELACIONES.indexOf(v) >= 0; }

  /* Lista limpia: solo entradas válidas, sin repetir teamId (gana la primera), máximo 5.
     Lo que no sirve se descarta sin error (un dato viejo no debe romper el perfil). */
  function normalizar(lista) {
    const out = [];
    const vistos = new Set();
    (Array.isArray(lista) ? lista : []).forEach(function (x) {
      if (!x || !esTeamId(Number(x.teamId)) || !esRelacion(x.relacion)) return;
      const id = Number(x.teamId);
      if (vistos.has(id) || out.length >= MAX_VINCULADOS) return;
      vistos.add(id);
      out.push({ teamId: id, relacion: x.relacion });
    });
    return out;
  }

  /* Agregar un club. Devuelve { ok, lista, motivo }. No deja vincular el equipo activo,
     un club repetido, una relación desconocida, ni pasar del máximo. */
  function agregar(lista, teamId, relacion, teamIdActivo) {
    const actual = normalizar(lista);
    const id = Number(teamId);
    if (!esTeamId(id)) return { ok: false, lista: actual, motivo: 'Elige un club.' };
    if (!esRelacion(relacion)) return { ok: false, lista: actual, motivo: 'Elige la relación con el club.' };
    if (teamIdActivo != null && Number(teamIdActivo) === id) {
      return { ok: false, lista: actual, motivo: 'Ese es el club activo del usuario.' };
    }
    if (actual.some(x => x.teamId === id)) return { ok: false, lista: actual, motivo: 'Ese club ya está vinculado.' };
    if (actual.length >= MAX_VINCULADOS) {
      return { ok: false, lista: actual, motivo: 'Solo se pueden vincular ' + MAX_VINCULADOS + ' clubes.' };
    }
    return { ok: true, lista: actual.concat([{ teamId: id, relacion: relacion }]), motivo: null };
  }

  /* Quitar un club por teamId. Devuelve la lista nueva (sin el club). */
  function quitar(lista, teamId) {
    const id = Number(teamId);
    return normalizar(lista).filter(x => x.teamId !== id);
  }

  /* Relación de un club vinculado: 'ex' o 'preside' (null si no está en la lista). */
  function relacionDe(lista, teamId) {
    const id = Number(teamId);
    const x = normalizar(lista).find(y => y.teamId === id);
    return x ? x.relacion : null;
  }

  function etiquetaRelacion(relacion) { return ETIQUETA[relacion] || ''; }
  function pillRelacion(relacion) { return PILL[relacion] || ''; }

  return {
    MAX_VINCULADOS, RELACIONES, ETIQUETA, PILL,
    normalizar, agregar, quitar, relacionDe, etiquetaRelacion, pillRelacion,
  };
});
