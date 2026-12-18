'use strict';
/* ============================================================
   ADMIN · GESTIÓN DE USUARIOS
   El admin ve a todos los registrados y les asigna rol + club.
   (Los presidentes se auto-registran; aquí el admin los vincula.)
   ============================================================ */

async function renderAdmUsuarios(){
  const el = document.getElementById('adm-usuarios-content');
  if(!el) return;
  el.innerHTML = `<div style="color:var(--txt3);padding:14px;">Cargando usuarios...</div>`;

  if(typeof firebase === 'undefined' || typeof firebase.firestore !== 'function'){
    el.innerHTML = `<div style="color:var(--red);padding:14px;">Firebase no está disponible.</div>`;
    return;
  }

  let users, teams;
  try {
    const [snap, teamsRaw] = await Promise.all([
      firebase.firestore().collection('users').get(),
      dbGetAll('teams'),
    ]);
    // uid sale del id del documento y va al final: un campo `uid` dentro del
    // perfil (lo escribe el propio usuario al registrarse) no puede pisarlo.
    users = snap.docs.map(d => ({ ...d.data(), uid: d.id }));
    window._uaUsers = users;   // para las acciones de Clubes (quién tiene ya cada club)
    _uaBackfillUsernames(users);   // sin esperar
    teams = teamsRaw;
    window._uaTeams = teamsRaw;
  } catch(e){
    el.innerHTML = `<div style="color:var(--red);padding:14px;">Error al cargar usuarios: ${escHtml(dbErrorMsg(e))}</div>`;
    return;
  }

  // Admins primero, luego por nombre
  users.sort((a,b)=>{
    if((a.role==='admin')!==(b.role==='admin')) return a.role==='admin' ? -1 : 1;
    return String(a.displayName||a.email||'').localeCompare(String(b.displayName||b.email||''));
  });

  const teamsSorted = teams.filter(t=>t.name).sort((a,b)=>a.name.localeCompare(b.name));
  const myUid = (typeof AUTH!=='undefined' && AUTH.user) ? AUTH.user.uid : null;

  if(!users.length){
    el.innerHTML = `<div style="color:var(--txt3);font-size:14px;padding:20px;text-align:center;">
      Aún no hay usuarios registrados.<br>
      <span style="font-size:13px;">Cuando un presidente cree su cuenta desde "Entrar → Crear una", aparecerá aquí para vincularlo a su club.</span>
    </div>`;
    return;
  }

  const selStyle = "padding:5px 8px;background:var(--card2);border:1px solid var(--brd);border-radius:var(--r);color:var(--txt);font-size:13px;min-width:130px;";
  // Solo se asigna club a cuentas con el email verificado (slice 3.7, D7;
  // lo exigen también las reglas). Se puede seguir quitando el club.
  el.innerHTML = `
    <div style="color:var(--txt3);font-size:13px;margin-bottom:12px;">
      ${users.length} usuario${users.length===1?'':'s'} · asigna el <b>rol</b> y los <b>clubes</b> de cada uno.
      La estrella marca el club que preside hoy; los demás quedan como expresidente.
      Un admin controla todo; un presidente solo edita su club.
    </div>
    <div class="card" style="overflow:auto;">
      <table class="tbl" style="width:100%;font-size:13px;">
        <thead><tr>
          <th style="padding:8px 10px;">Usuario</th>
          <th style="padding:8px 10px;">Email</th>
          <th style="padding:8px 10px;">Rol</th>
          <th style="padding:8px 10px;">Clubes</th>
          <th style="padding:8px 10px;text-align:center;">Bloquear edición</th>
        </tr></thead>
        <tbody>
          ${users.map((u, i)=>{
            const isMe = u.uid===myUid;
            return `<tr>
              <td style="padding:8px 10px;font-weight:600;">${escHtml(u.displayName||'(sin nombre)')}${isMe?' <span style="color:var(--gold);font-size:11px;">(tú)</span>':''}</td>
              <td style="padding:8px 10px;color:var(--txt2);">${escHtml(u.email||'')}
                ${u.emailVerified===true
                  ? '<span title="Email verificado" style="margin-left:6px;font-size:11px;color:var(--green);">verificado</span>'
                  : '<span title="Esta cuenta aún no verificó su email (o no inició sesión desde que existe la verificación): no se le puede asignar club" style="margin-left:6px;font-size:11px;color:var(--gold);">sin verificar</span>'}
              </td>
              <td style="padding:8px 10px;">
                <select style="${selStyle}" ${isMe?'disabled title="No puedes cambiar tu propio rol (evita quedar sin acceso)"':''} data-onchange="adminSetUserRole(${escAttr(JSON.stringify(u.uid))}, this.value)">
                  <option value="president" ${u.role==='president'?'selected':''}>Presidente</option>
                  <option value="admin" ${u.role==='admin'?'selected':''}>Admin</option>
                </select>
              </td>
              <td style="padding:8px 10px;">${_uaClubesHTML(u, i, isMe)}
                ${(u.emailVerified!==true && !isMe)
                  ? '<div style="margin-top:4px;font-size:11px;color:var(--gold);">Email sin verificar: el usuario debe confirmar el correo y volver a iniciar sesión</div>'
                  : ''}
              </td>
              <td style="padding:8px 10px;text-align:center;">
                <input type="checkbox" ${u.lockEdits?'checked':''} title="Marcado = este usuario NO puede editar nombre/logo de su club" data-onchange="adminSetUserLock(${escAttr(JSON.stringify(u.uid))}, this.checked)">
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

/* CLUBES: columna «Clubes». El club activo (users.teamId) lleva la estrella rellena; los expresidentes
   (clubesVinculados) la llevan vacía (tocarla los hace activos). Todo se escribe con la misma ruta de siempre
   (_uaApplyTeam: un batch, y la confirmación si otra cuenta ya tiene ese club). */
function _uaNombreClub(teamId){
  const t = (window._uaTeams || []).find(x => Number(x.id) === Number(teamId));
  return t ? t.name : ('Club ' + teamId);
}
/* Mismo criterio que el select de antes: solo se asigna club a cuentas con email verificado (o a uno mismo). */
function _uaPuedeAsignar(u){
  const yo = (typeof AUTH !== 'undefined' && AUTH.user) ? AUTH.user.uid : null;
  return u.emailVerified===true || u.uid===yo;
}
function _uaEstrellaSVG(rellena){
  return `<svg class="icn" viewBox="0 0 24 24" width="14" height="14" fill="${rellena ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>`;
}
function _uaXSVG(){
  return `<svg class="icn" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
}
function _uaClubesHTML(u, idx, isMe){
  const lista = CLUBES_VINC.normalizar(u.clubesVinculados);
  const activo = (u.teamId != null && u.teamId !== '') ? Number(u.teamId) : null;
  const chipBase = 'display:inline-flex;align-items:center;gap:6px;padding:3px 4px 3px 4px;border-radius:999px;font-size:12px;color:var(--txt);';
  const chipActivo = activo != null
    ? `<span class="ua-chip ua-chip-act" style="${chipBase}padding-left:4px;border:1px solid var(--gold);background:rgba(201,168,76,0.14);">
        <span aria-label="Club activo" title="Club activo" style="display:inline-flex;color:var(--gold);padding:0 2px;">${_uaEstrellaSVG(true)}</span>
        <span style="font-weight:600;">${escHtml(_uaNombreClub(activo))}</span>
        <button type="button" title="Quitar club activo" aria-label="Quitar club activo" style="width:20px;height:20px;border:none;border-radius:50%;background:transparent;color:var(--txt3);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminQuitarClubActivo(${idx})">${_uaXSVG()}</button>
      </span>` : '';
  const chipsEx = lista.map(x => {
    const nombre = _uaNombreClub(x.teamId);
    return `<span class="ua-chip ua-chip-ex" style="${chipBase}padding-left:2px;border:1px solid var(--brd2);background:var(--card2);">
        <button type="button" title="Marcar como club activo" aria-label="Marcar como club activo" style="width:24px;height:24px;border:none;border-radius:50%;background:transparent;color:var(--txt3);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminMarcarClubActivo(${idx}, ${Number(x.teamId)})">${_uaEstrellaSVG(false)}</button>
        <span>${escHtml(nombre)}</span>
        <span style="font-family:'Barlow Condensed',sans-serif;font-size:10.5px;letter-spacing:.6px;color:var(--txt3);text-transform:uppercase;">ex</span>
        <button type="button" title="Quitar ${escAttr(nombre)}" aria-label="Quitar ${escAttr(nombre)}" style="width:20px;height:20px;border:none;border-radius:50%;background:transparent;color:var(--txt3);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminQuitarClubVinculado(${idx}, ${Number(x.teamId)})">${_uaXSVG()}</button>
      </span>`;
  }).join('');
  const sinClub = (activo == null && lista.length === 0)
    ? '<span style="color:var(--txt3);font-size:12px;">Sin club</span>' : '';
  const ocupados = new Set(lista.map(x => x.teamId).concat(activo != null ? [activo] : []));
  const opts = (window._uaTeams || []).filter(t => t.name && !ocupados.has(Number(t.id)))
    .sort((a,b)=>a.name.localeCompare(b.name))
    .map(t => `<option value="${Number(t.id)}">${escHtml(t.name)}</option>`).join('');
  const puedeMas = lista.length < CLUBES_VINC.MAX_VINCULADOS && opts !== '';
  const plus = puedeMas
    ? `<button type="button" id="ua-plus-${idx}" title="Agregar club" aria-label="Agregar club" style="width:28px;height:28px;border-radius:50%;border:1px dashed var(--brd2);background:transparent;color:var(--txt2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminAbrirAgregarClub(${idx})"><svg class="icn" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg></button>`
    : '';
  const mini = puedeMas
    ? `<span id="ua-add-${idx}" style="display:none;align-items:center;gap:4px;">
        <select id="ua-club-${idx}" style="padding:4px 6px;background:var(--card2);border:1px solid var(--brd);border-radius:var(--r);color:var(--txt);font-size:12.5px;max-width:200px;">
          <option value="">Elegir club…</option>${opts}
        </select>
        <button type="button" title="Confirmar" aria-label="Confirmar" style="width:28px;height:28px;border-radius:50%;border:none;background:var(--gold);color:#1a1a1a;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminConfirmarAgregarClub(${idx})"><svg class="icn" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></button>
        <button type="button" title="Cancelar" aria-label="Cancelar" style="width:28px;height:28px;border-radius:50%;border:1px solid var(--brd2);background:transparent;color:var(--txt3);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;" data-onclick="adminCerrarAgregarClub(${idx})">${_uaXSVG()}</button>
      </span>`
    : '';
  return `<div class="ua-clubes" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end;">
    ${chipActivo}${chipsEx}${sinClub}${mini}${plus}
  </div>`;
}
function adminAbrirAgregarClub(idx){
  const g = document.getElementById('ua-add-' + idx);
  const p = document.getElementById('ua-plus-' + idx);
  if (g) g.style.display = 'inline-flex';
  if (p) p.style.display = 'none';
  const s = document.getElementById('ua-club-' + idx);
  if (s) s.focus();
}
function adminCerrarAgregarClub(idx){
  const g = document.getElementById('ua-add-' + idx);
  const p = document.getElementById('ua-plus-' + idx);
  if (g) g.style.display = 'none';
  if (p) p.style.display = '';
}
/* Guarda solo la lista de expresidentes (no cambia el club activo). */
async function _uaGuardarClubes(idx, lista){
  const u = (window._uaUsers || [])[idx];
  if (!u || !u.uid) return false;
  try {
    await firebase.firestore().collection('users').doc(u.uid).update({ clubesVinculados: lista });
    u.clubesVinculados = lista;
    return true;
  } catch(e){
    showToast('No se pudo guardar los clubes: ' + dbErrorMsg(e), 'error');
    return false;
  }
}
/* «+»: sin club activo, el club agregado pasa a ser el activo; con uno, entra como expresidente. */
async function adminConfirmarAgregarClub(idx){
  const u = (window._uaUsers || [])[idx];
  if (!u) return;
  const teamId = Number(document.getElementById('ua-club-' + idx)?.value);
  const activo = (u.teamId != null && u.teamId !== '') ? Number(u.teamId) : null;
  const r = CLUBES_VINC.alAgregar(u.clubesVinculados, teamId, activo);
  if (!r.ok){ showToast(r.motivo, 'error'); return; }
  if (r.teamId != null){
    await _uaCambiarActivo(idx, r.teamId, r.clubesVinculados);
  } else if (await _uaGuardarClubes(idx, r.clubesVinculados)){
    showToast('Club agregado: ' + _uaNombreClub(teamId));
    renderAdmUsuarios();
  }
}
/* La estrella: ese club pasa a ser el activo y el activo anterior entra como expresidente. */
async function adminMarcarClubActivo(idx, teamId){
  const u = (window._uaUsers || [])[idx];
  if (!u) return;
  const activo = (u.teamId != null && u.teamId !== '') ? Number(u.teamId) : null;
  const r = CLUBES_VINC.marcarActivo(u.clubesVinculados, teamId, activo);
  if (!r.ok){ showToast(r.motivo, 'error'); return; }
  await _uaCambiarActivo(idx, r.teamId, r.clubesVinculados);
}
/* × en el activo: sin club activo; sus expresidentes se mantienen. */
async function adminQuitarClubActivo(idx){
  const u = (window._uaUsers || [])[idx];
  if (!u) return;
  await _uaApplyTeam(u.uid, null, null, { clubesVinculados: CLUBES_VINC.normalizar(u.clubesVinculados) });
}
/* Cambia el club activo de un usuario por la misma ruta de siempre: confirmación si otra cuenta ya lo tiene. */
async function _uaCambiarActivo(idx, teamId, lista){
  const u = (window._uaUsers || [])[idx];
  if (!u) return;
  if (!_uaPuedeAsignar(u)){
    showToast('Email sin verificar: no se puede asignar club', 'error');
    return;
  }
  const other = (window._uaUsers || []).find(x => x.uid !== u.uid && Number(x.teamId) === Number(teamId));
  if (other){
    showConfirm(
      '¿Mover el club a esta cuenta?',
      `${_uaNombreClub(teamId)} ya está vinculado a ${other.displayName||other.email||'otra cuenta'}. Esa cuenta quedará sin club.`,
      async()=>{ await _uaApplyTeam(u.uid, teamId, other.uid, { clubesVinculados: lista }); }
    );
    return;
  }
  await _uaApplyTeam(u.uid, teamId, null, { clubesVinculados: lista });
}
async function adminQuitarClubVinculado(idx, teamId){
  const u = (window._uaUsers || [])[idx];
  if (!u) return;
  const lista = CLUBES_VINC.quitar(u.clubesVinculados, teamId);
  if (await _uaGuardarClubes(idx, lista)){
    showToast('Club quitado: ' + _uaNombreClub(teamId));
    renderAdmUsuarios();
  }
}

/* Reserva en usernames/{nombre} el @usuario de las cuentas anteriores a 3.7
   (idempotente: solo crea las que faltan; solo admin, la regla le deja crear
   a nombre de otro). Si dos cuentas tuvieran el mismo, gana la primera. */
async function _uaBackfillUsernames(users){
  try {
    const col = firebase.firestore().collection('usernames');
    for(const u of users){
      if(!u.username || !/^[a-z0-9_]{1,30}$/.test(u.username)) continue;
      const ref = col.doc(u.username);
      if(!(await ref.get()).exists) await ref.set({ uid: u.uid });
    }
  } catch(e){ console.warn('[usuarios] reserva de @usuario:', e.code||e.message); }
}

async function adminSetUserLock(uid, locked){
  try {
    await firebase.firestore().collection('users').doc(uid).update({ lockEdits: locked });
    showToast(locked ? 'Edición de club bloqueada para este usuario' : 'Edición de club habilitada');
  } catch(e){
    showToast('Error: '+dbErrorMsg(e), 'error');
    renderAdmUsuarios();
  }
}

/* LECT2 §2: si la Tool PES5 ya cargó usuarios en memoria, refleja el cambio
   sin obligarla a releer la colección completa. */
function _uaAvisarCacheTool(uid, cambios){
  try {
    if (window.PES5_TOOL && typeof window.PES5_TOOL.actualizarCacheUsuario === 'function') {
      window.PES5_TOOL.actualizarCacheUsuario(uid, cambios);
    }
  } catch(_){}
}
async function adminSetUserRole(uid, role){
  if(role!=='president' && role!=='admin'){ renderAdmUsuarios(); return; }
  try {
    await firebase.firestore().collection('users').doc(uid).update({ role });
    _uaAvisarCacheTool(uid, { role });
    showToast('Rol actualizado');
  } catch(e){
    showToast('Error al actualizar rol: '+dbErrorMsg(e), 'error');
    renderAdmUsuarios();
  }
}

/* Un club tiene un solo presidente (lo mismo que hace el selector del modal
   de equipo, updatePresidentLink). Antes, asignar desde esta tabla un club
   que ya tenía cuenta dejaba a las dos vinculadas al mismo club. */
async function _uaApplyTeam(uid, teamId, unlinkUid, extra){
  try {
    const fs = firebase.firestore();
    const batch = fs.batch();   // las dos cuentas o ninguna
    if(unlinkUid) batch.update(fs.collection('users').doc(unlinkUid), { teamId: null });
    const datos = { teamId };
    if(extra && Array.isArray(extra.clubesVinculados)) datos.clubesVinculados = extra.clubesVinculados;
    batch.update(fs.collection('users').doc(uid), datos);
    await batch.commit();
    _uaAvisarCacheTool(uid, datos);
    if (unlinkUid) _uaAvisarCacheTool(unlinkUid, { teamId: null });
    showToast(teamId ? 'Club activo actualizado' : 'Sin club activo');
  } catch(e){
    showToast('Error al vincular club: '+dbErrorMsg(e), 'error');
  }
  renderAdmUsuarios();
}

/* Lista de cuentas para el selector de presidente en el modal de equipo.
   Devuelve [] si no hay Firestore o no hay permiso (no admin). */
async function loadUsersForSelect(){
  if(typeof USE_FIRESTORE==='undefined' || !USE_FIRESTORE) return [];
  if(typeof firebase==='undefined' || typeof firebase.firestore!=='function') return [];
  try {
    const snap = await firebase.firestore().collection('users').get();
    return snap.docs.map(d=>({
      uid: d.id,
      name: d.data().displayName || d.data().email || '(sin nombre)',
      teamId: d.data().teamId ?? null,
      role: d.data().role,
      emailVerified: d.data().emailVerified === true,
    }));
  } catch(e){ console.warn('[users] no se pudo cargar:', e.code||e.message); return []; }
}

/* Vincula un equipo a una cuenta (users.teamId). Quita el vínculo previo
   de quien tuviera este equipo, y asigna el nuevo presidente. Solo admin.
   En un solo lote: antes, si la cuenta nueva no se podía vincular (p. ej.
   email sin verificar), la anterior ya había quedado desvinculada.
   `strict`: relanza el error en vez de avisar (lo usa deleteTeam). */
async function updatePresidentLink(teamId, newUid, opts = {}){
  if(typeof USE_FIRESTORE==='undefined' || !USE_FIRESTORE) return;
  if(typeof firebase==='undefined' || typeof firebase.firestore!=='function') return;
  try {
    const fs = firebase.firestore();
    const snap = await fs.collection('users').where('teamId', '==', teamId).get();
    const batch = fs.batch();
    let n = 0;
    snap.docs.forEach(d=>{
      if(d.id!==newUid){ batch.update(d.ref, { teamId: null }); n++; }
    });
    if(newUid && !snap.docs.some(d=>d.id===newUid)){
      batch.update(fs.collection('users').doc(newUid), { teamId }); n++;
    }
    if(n) await batch.commit();
  } catch(e){
    if(opts.strict) throw e;
    console.warn('[pres-link]', e.code||e.message);
    showToast('No se pudo vincular el presidente: '+dbErrorMsg(e),'error');
  }
}

/* Mapa { teamId: nombre del presidente } a partir de las cuentas vinculadas
   (users.teamId). Prioriza el rol 'president'; si no, cualquier cuenta
   vinculada (p.ej. un admin dueño de su club). Solo en backend Firestore. */
async function buildPresidentByTeam(){
  const map = {};
  if(typeof USE_FIRESTORE==='undefined' || !USE_FIRESTORE) return map;
  if(typeof firebase==='undefined' || typeof firebase.firestore!=='function') return map;
  try {
    const snap = await firebase.firestore().collection('users').get();
    snap.docs.forEach(d=>{
      const u = d.data();
      if(u.teamId==null) return;
      const name = u.displayName || u.email || 'Presidente';
      // Un presidente "real" pisa a cualquier otra cuenta vinculada al mismo club.
      if(map[u.teamId]==null || u.role==='president') map[u.teamId] = name;
    });
  } catch(e){ console.warn('[pres] no se pudo cargar users:', e.code||e.message); }
  return map;
}
