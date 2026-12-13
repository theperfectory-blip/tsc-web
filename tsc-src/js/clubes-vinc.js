/* ============================================================
   CLUBES-VINC · otros clubes de un presidente (lógica pura, sin DOM)
   users/{uid}.clubesVinculados = [{ teamId:number, relacion:'ex' }]
   Solo lo escribe el admin (Admin › Usuarios). `teamId` del usuario sigue siendo
   el equipo ACTIVO: permisos, mejoras, pedidos y coins no cambian con esta lista.
   Todos los clubes vinculados son de EXPRESIDENTE (no hay otra relación). Una entrada
   vieja con relacion:'preside' se lee como expresidente (no hace falta migrar).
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
  const RELACION = 'ex';
  // Admin (chips) y perfil (línea y píldora).
  const ETIQUETA_CORTA = 'Ex';
  const ETIQUETA = 'Expresidente';
  const PILL = 'EXPRESIDENTE';

  function esTeamId(v) { return Number.isInteger(v) && v > 0; }
  // Lo que se lee: 'ex' y el 'preside' viejo se tratan como expresidente. Otra cosa no cuenta.
  function _relacionLeida(v) { return (v === 'ex' || v === 'preside') ? RELACION : null; }

  /* Lista limpia: solo entradas válidas, sin repetir teamId (gana la primera), máximo 5.
     Siempre sale con relacion 'ex'. Lo que no sirve se descarta sin error. */
  function normalizar(lista) {
    const out = [];
    const vistos = new Set();
    (Array.isArray(lista) ? lista : []).forEach(function (x) {
      if (!x || !esTeamId(Number(x.teamId)) || !_relacionLeida(x.relacion)) return;
      const id = Number(x.teamId);
      if (vistos.has(id) || out.length >= MAX_VINCULADOS) return;
      vistos.add(id);
      out.push({ teamId: id, relacion: RELACION });
    });
    return out;
  }

  /* Agregar un club como expresidente. Devuelve { ok, lista, motivo }. No deja vincular el equipo
     activo, un club repetido, ni pasar del máximo. */
  function agregar(lista, teamId, teamIdActivo) {
    const actual = normalizar(lista);
    const id = Number(teamId);
    if (!esTeamId(id)) return { ok: false, lista: actual, motivo: 'Elige un club.' };
    if (teamIdActivo != null && Number(teamIdActivo) === id) {
      return { ok: false, lista: actual, motivo: 'Ese es el club activo del usuario.' };
    }
    if (actual.some(x => x.teamId === id)) return { ok: false, lista: actual, motivo: 'Ese club ya está vinculado.' };
    if (actual.length >= MAX_VINCULADOS) {
      return { ok: false, lista: actual, motivo: 'Solo se pueden vincular ' + MAX_VINCULADOS + ' clubes.' };
    }
    return { ok: true, lista: actual.concat([{ teamId: id, relacion: RELACION }]), motivo: null };
  }

  /* Quitar un club por teamId. Devuelve la lista nueva (sin el club). */
  function quitar(lista, teamId) {
    const id = Number(teamId);
    return normalizar(lista).filter(x => x.teamId !== id);
  }

  /* Marcar un club como ACTIVO (la estrella). El club nuevo sale de la lista de expresidentes y el activo
     anterior, si había, entra como expresidente. Devuelve { ok, teamId, clubesVinculados, motivo }. */
  function marcarActivo(lista, nuevoId, activoAnterior) {
    const id = Number(nuevoId);
    if (!esTeamId(id)) return { ok: false, teamId: null, clubesVinculados: normalizar(lista), motivo: 'Elige un club.' };
    const ant = (activoAnterior == null || activoAnterior === '') ? null : Number(activoAnterior);
    let out = normalizar(lista).filter(x => x.teamId !== id);
    if (ant != null && ant !== id && !out.some(x => x.teamId === ant)) {
      if (out.length >= MAX_VINCULADOS) {
        return { ok: false, teamId: null, clubesVinculados: normalizar(lista), motivo: 'Solo se pueden vincular ' + MAX_VINCULADOS + ' clubes.' };
      }
      out = out.concat([{ teamId: ant, relacion: RELACION }]);
    }
    return { ok: true, teamId: id, clubesVinculados: out, motivo: null };
  }

  /* Agregar un club desde «+». Sin club activo, el club pasa a ser el activo (sale de la lista). Con activo,
     entra como expresidente. Devuelve { ok, teamId (activo nuevo o null), clubesVinculados, motivo }. */
  function alAgregar(lista, teamId, activo) {
    const id = Number(teamId);
    if (activo == null || activo === '') {
      if (!esTeamId(id)) return { ok: false, teamId: null, clubesVinculados: normalizar(lista), motivo: 'Elige un club.' };
      return { ok: true, teamId: id, clubesVinculados: normalizar(lista).filter(x => x.teamId !== id), motivo: null };
    }
    const r = agregar(lista, id, Number(activo));
    return { ok: r.ok, teamId: null, clubesVinculados: r.lista, motivo: r.motivo };
  }

  /* El club está vinculado (true/false). */
  function estaVinculado(lista, teamId) {
    const id = Number(teamId);
    return normalizar(lista).some(x => x.teamId === id);
  }

  /* Etiquetas: el admin usa «Ex» en los chips; el perfil, «Expresidente» y la píldora «EXPRESIDENTE».
     Cualquier relación que no sea de expresidente devuelve ''. */
  function etiquetaCorta(relacion) { return _relacionLeida(relacion) ? ETIQUETA_CORTA : ''; }
  function etiquetaRelacion(relacion) { return _relacionLeida(relacion) ? ETIQUETA : ''; }
  function pillRelacion(relacion) { return _relacionLeida(relacion) ? PILL : ''; }

  return {
    MAX_VINCULADOS, RELACION, ETIQUETA_CORTA, ETIQUETA, PILL,
    normalizar, agregar, quitar, estaVinculado, marcarActivo, alAgregar,
    etiquetaCorta, etiquetaRelacion, pillRelacion,
  };
});
