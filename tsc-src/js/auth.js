'use strict';
/* ============================================================
   AUTENTICACIÓN Y ROLES  (Firebase Auth + colección `users`)
   ------------------------------------------------------------
   Roles: 'public' (sin login) | 'president' | 'admin'
   La colección `users` se indexa por uid (string de Firebase),
   NO por id entero, así que se accede directo a Firestore y no
   por la capa db.js (que asigna ids enteros).
   ============================================================ */

let AUTH = { user: null, role: 'public', teamId: null, profile: null };
let _authMode = 'signin';     // 'signin' | 'signup'
let _pendingSignupName = null; // nombre escrito en el registro (evita carrera con updateProfile)

function _usersCol(){ return firebase.firestore().collection('users'); }
function isAdmin(){ return AUTH.role === 'admin'; }
function isPresident(){ return AUTH.role === 'president'; }

/* ---- Inyecta el modal de login/registro (una sola vez) ---- */
function _injectAuthModal(){
  if (document.getElementById('auth-modal')) return;
  const div = document.createElement('div');
  div.className = 'modal-overlay';
  div.id = 'auth-modal';
  div.innerHTML = `
    <div class="modal" style="max-width:360px;">
      <div class="modal-hdr">
        <div class="modal-title" id="auth-title">Iniciar sesión</div>
        <button class="modal-close" data-onclick="closeModal('auth-modal')">×</button>
      </div>
      <div class="modal-body">
        <div class="form-group" id="auth-name-group" style="display:none;">
          <label>Nombre / Club</label>
          <input type="text" id="auth-name" placeholder="Ej: Retrato Lo Retro">
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" id="auth-email" placeholder="tu@email.com" autocomplete="email">
        </div>
        <div class="form-group" style="margin-bottom:6px;">
          <label>Contraseña</label>
          <div style="position:relative;">
            <input type="password" id="auth-pass" placeholder="••••••••" autocomplete="current-password" style="padding-right:40px;width:100%;box-sizing:border-box;">
            <button type="button" id="auth-eye" data-onclick="toggleAuthPass()" title="Mostrar/ocultar contraseña"
              style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;line-height:1;padding:2px;display:flex;align-items:center;"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
          </div>
        </div>
        <div id="auth-error" style="color:#e74c3c;font-size:13px;min-height:18px;"></div>
        <button type="button" id="auth-forgot" data-onclick="authForgotPassword()"
          style="background:none;border:none;color:var(--txt2);font-size:12px;cursor:pointer;padding:0;text-align:left;">¿Olvidaste tu contraseña?</button>
      </div>
      <div class="modal-footer" style="flex-direction:column;align-items:stretch;gap:8px;">
        <button class="btn btn-primary" id="auth-submit" data-onclick="authSubmit()">Entrar</button>
        <button class="btn" id="auth-toggle" data-onclick="toggleAuthMode()" style="background:none;border:none;">¿No tienes cuenta? Crear una</button>
      </div>
    </div>`;
  document.body.appendChild(div);
  // Enter en cualquier campo envía el formulario (los campos no están dentro de un <form>).
  div.addEventListener('keydown', e=>{
    if (e.key === 'Enter' && ['auth-name','auth-email','auth-pass'].includes(e.target.id)){
      e.preventDefault();
      authSubmit();
    }
  });
}

function openAuthModal(){
  _injectAuthModal();
  _authMode = 'signin';
  _renderAuthModalMode();
  openModal('auth-modal');
}

function toggleAuthMode(){
  _authMode = (_authMode === 'signin') ? 'signup' : 'signin';
  _renderAuthModalMode();
}

function _renderAuthModalMode(){
  const signup = _authMode === 'signup';
  document.getElementById('auth-title').textContent  = signup ? 'Crear cuenta' : 'Iniciar sesión';
  document.getElementById('auth-name-group').style.display = signup ? '' : 'none';
  document.getElementById('auth-submit').textContent = signup ? 'Crear cuenta' : 'Entrar';
  document.getElementById('auth-toggle').textContent = signup
    ? '¿Ya tienes cuenta? Inicia sesión'
    : '¿No tienes cuenta? Crear una';
  const forgot = document.getElementById('auth-forgot');
  if (forgot) forgot.style.display = signup ? 'none' : '';   // recuperar solo en login
  // resetear visibilidad de la contraseña al cambiar de modo
  const pass = document.getElementById('auth-pass');
  const eye  = document.getElementById('auth-eye');
  if (pass) pass.type = 'password';
  if (eye)  eye.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  document.getElementById('auth-error').textContent = '';
}

/* Mostrar / ocultar la contraseña (ojo) */
function toggleAuthPass(){
  const inp = document.getElementById('auth-pass');
  const eye = document.getElementById('auth-eye');
  if (!inp) return;
  if (inp.type === 'password'){ inp.type = 'text';     if (eye) eye.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'; }
  else                        { inp.type = 'password'; if (eye) eye.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'; }
}

/* Recuperar cuenta: envía email de restablecimiento de contraseña */
async function authForgotPassword(){
  const email = document.getElementById('auth-email').value.trim();
  const errEl = document.getElementById('auth-error');
  errEl.style.color = '#e74c3c';
  if (!email){ errEl.textContent = 'Escribe tu email arriba y vuelve a tocar aquí.'; return; }
  try {
    await firebase.auth().sendPasswordResetEmail(email);
    // Aviso persistente con advertencia de SPAM (no se cierra el modal)
    errEl.style.color = '';
    errEl.innerHTML = `<div style="background:rgba(255,193,7,0.15);border:1px solid #FFC107;border-radius:6px;padding:10px;color:var(--txt);text-align:left;line-height:1.45;font-size:13px;">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> Te enviamos un correo a <b>${escHtml(email)}</b>.<br>
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> <b>Revisa tu carpeta de SPAM</b> / correo no deseado si no lo ves en unos minutos.</div>`;
    showToast('Correo enviado · revisa tu carpeta de SPAM');
  } catch(e){
    errEl.style.color = '#e74c3c';
    errEl.textContent = _authErrorMsg(e);
  }
}

async function authSubmit(){
  const email = document.getElementById('auth-email').value.trim();
  const pass  = document.getElementById('auth-pass').value;
  const errEl = document.getElementById('auth-error');
  errEl.textContent = '';
  if (!email || !pass){ errEl.textContent = 'Completa email y contraseña.'; return; }
  const btn = document.getElementById('auth-submit');
  btn.disabled = true;
  try {
    if (_authMode === 'signup'){
      const name = document.getElementById('auth-name').value.trim();
      // Mismo límite que validDisplayName en firestore.rules: si no, el
      // perfil no se crea y la cuenta queda sin documento en `users`.
      if (name.length > 64 || /[<>]/.test(name)){
        errEl.textContent = 'El nombre admite hasta 64 caracteres, sin < ni >.';
        return;
      }
      _pendingSignupName = name || null;   // lo usa _loadProfile al crear el perfil
      const cred = await firebase.auth().createUserWithEmailAndPassword(email, pass);
      if (name) await cred.user.updateProfile({ displayName: name });
      // el perfil en `users` lo crea onAuthStateChanged → _loadProfile
    } else {
      await firebase.auth().signInWithEmailAndPassword(email, pass);
    }
    closeModal('auth-modal');
    document.getElementById('auth-pass').value = '';
  } catch(e){
    // Si el alta falló (p. ej. email ya en uso), el nombre tecleado no debe
    // quedar pendiente para el perfil de OTRA cuenta creada después en esta sesión.
    _pendingSignupName = null;
    errEl.textContent = _authErrorMsg(e);
  } finally {
    btn.disabled = false;
  }
}

function _authErrorMsg(e){
  const map = {
    'auth/invalid-email':         'Email inválido.',
    'auth/user-not-found':        'No existe una cuenta con ese email.',
    'auth/wrong-password':        'Contraseña incorrecta.',
    'auth/invalid-credential':    'Email o contraseña incorrectos.',
    'auth/email-already-in-use':  'Ya existe una cuenta con ese email.',
    'auth/weak-password':         'La contraseña debe tener al menos 6 caracteres.',
    'auth/too-many-requests':     'Demasiados intentos. Espera un momento.',
  };
  return map[e?.code] || ('Error: ' + (e?.message || e));
}

async function authSignOut(){
  // BLOQ-1: soltar los bloqueos de equipo ANTES de cerrar sesion (despues, las reglas ya no dejan liberarlos).
  // Cada pagina que tiene un bloqueo registra su funcion en window (mejoras-page: bloqueoPresidenteSoltar; Tool: bloqueoAdminSoltar).
  for (const nombre of ['bloqueoPresidenteSoltar', 'bloqueoAdminSoltar']){
    const fn = window[nombre];
    if (typeof fn === 'function'){ try { await fn(); } catch(e){} }
  }
  // Antes de perder AUTH.user: si este dispositivo tenía push activado,
  // desasociar el token FCM de la cuenta saliente (no toca el permiso ni
  // el registro nativo — ver tsc-src/js/push.js). Evita que, en un
  // dispositivo compartido, la cuenta que se va siga recibiendo avisos
  // dirigidos a quien loguee después.
  if (typeof window.PUSH?.clearUserToken === 'function'){
    try { await window.PUSH.clearUserToken(); } catch(e){}
  }
  try { await firebase.auth().signOut(); showToast('Sesión cerrada'); }
  catch(e){ showToast('Error al cerrar sesión','error'); }
}

/* ---- Carga (o crea) el perfil del usuario en Firestore ---- */
async function _loadProfile(user){
  const ref = _usersCol().doc(user.uid);
  const snap = await ref.get();
  if (snap.exists) return snap.data();
  const profile = {
    uid: user.uid,
    email: user.email,
    displayName: _pendingSignupName || user.displayName || (user.email||'').split('@')[0],
    username: null,
    photoURL: null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    role: 'president',   // por defecto; admin se asigna a mano (consola/Fase 5)
    teamId: null,
    lockEdits: true,     // el admin desbloquea si el usuario lo solicita
    createdAt: new Date().toISOString(),
  };
  _pendingSignupName = null;
  await ref.set(profile);
  return profile;
}

/* ---- Alinea el perfil con la sesión (slice 3.7) ----
   - emailVerified: el admin no puede ver Auth, así que el propio usuario deja
     escrito en su perfil que verificó el email. La regla de Firestore solo lo
     acepta si el token de la sesión trae email_verified, por eso se refresca
     el usuario y el token antes de escribirlo.
   - email: si lo cambió por verifyBeforeUpdateEmail, el perfil quedaba con el
     viejo. La regla solo deja igualarlo al del token.
   - @usuario: los perfiles anteriores a 3.7 no tienen reserva en
     usernames/{nombre}; se crea acá (si el nombre ya es de otro, no pasa nada).
   Todo es best-effort: si falla, el login sigue igual. */
async function _syncAccountFlags(user, profile){
  try {
    const ref = _usersCol().doc(user.uid);
    const upd = {};
    if (!profile.emailVerified){
      if (!user.emailVerified){ try { await user.reload(); } catch(e){} }
      if (user.emailVerified){
        await user.getIdToken(true);
        upd.emailVerified = true;
      }
    }
    if (user.email && profile.email !== user.email){
      await user.getIdToken(true);
      upd.email = user.email;
    }
    if (Object.keys(upd).length){
      await ref.update(upd);
      Object.assign(profile, upd);
    }
    if (profile.username){
      const claim = firebase.firestore().collection('usernames').doc(profile.username);
      const cur = await claim.get();
      if (!cur.exists) await claim.set({ uid: user.uid });
    }
  } catch(e){ console.warn('[auth] no se pudo sincronizar el perfil:', e.code || e.message); }
}

/* ---- Listener principal del estado de autenticación ---- */
function onAuthInit(){
  if (typeof firebase === 'undefined' || typeof firebase.auth !== 'function') return;
  _injectAuthModal();
  firebase.auth().onAuthStateChanged(async (user) => {
    if (user){
      let profile;
      try { profile = await _loadProfile(user); }
      catch(e){ profile = { role:'president', teamId:null, displayName:user.email }; }
      AUTH = { user, role: profile.role || 'president', teamId: (profile.teamId ?? null), profile };
      if (profile.uid) _syncAccountFlags(user, profile);   // sin esperar: no bloquea el arranque
      // Si este dispositivo ya tenía un token FCM local (registrado como
      // invitado, o de una sesión previa), asociarlo a la cuenta recién
      // logueada. No pide permiso ni toca el plugin nativo — solo Firestore.
      if (typeof window.PUSH?.syncUser === 'function'){
        window.PUSH.syncUser().catch(()=>{});
      }
    } else {
      AUTH = { user: null, role: 'public', teamId: null, profile: null };
    }
    if (window.FV_LLAVE) await window.FV_LLAVE.verificar(user);
    else window.FV_PROBADOR = false;
    renderAuthUI();
    // Rol ya resuelto: el arranque (ui-utils.js) restaura el modo admin con esto.
    window.dispatchEvent(new CustomEvent('tsc:auth', { detail: AUTH }));
  });
}

/* ---- Marca de la topbar: chibi con sesión, texto "Teams Subs Cup" sin ella
   (solo mobile/APK — ver layout.css @media(max-width:520px); en desktop van
   siempre juntos). Solo alterna una clase: nada de `hidden` falso en el DOM
   mientras el elemento sigue visible en desktop por CSS. ---- */
function renderTopbarBrand(){
  const btn = document.querySelector('.topbar-brand-btn');
  if (!btn) return;
  btn.classList.toggle('is-authenticated', !!AUTH.user);
}

/* ---- Refleja el estado de sesión en la topbar ---- */
function renderAuthUI(){
  renderTopbarBrand();
  const area    = document.getElementById('auth-area');
  const btnMode = document.getElementById('btn-mode');
  if (!area) return;
  if (AUTH.user){
    // Solo avatar (sin nombre). Foto de perfil (Firestore) > Firebase Auth photo > SVG genérico.
    const photo  = AUTH.profile?.photoURL || AUTH.user.photoURL;
    const avatar = safeImgUrl(photo)
      ? `<img src="${safeImgUrl(photo)}" alt="" style="width:100%;height:100%;object-fit:cover;">`
      : `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="display:block;"><path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12zm0 2.25c-3.6 0-7.5 1.9-7.5 4.95V20.5h15v-1.3c0-3.05-3.9-4.95-7.5-4.95z"/></svg>`;
    // Botón de perfil con el diseño del rediseño (pill + avatar + chevron),
    // pero conserva el flujo real: onclick → openProfile() (modal completo).
    area.innerHTML =
      `<button class="tp-btn" id="profile-btn" title="Mi perfil" aria-label="Mi perfil" aria-haspopup="dialog" aria-expanded="false" aria-controls="profile-modal" data-onclick="openProfile()">
        <span class="tp-avatar" style="overflow:hidden;">${avatar}</span>
        <svg class="tp-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
      </button>`;
    if (btnMode) btnMode.style.display = (AUTH.role === 'admin') ? '' : 'none';
    // Sesión sin rol admin (otra cuenta, o el perfil no cargó y quedó como
    // presidente): no puede quedar dentro del panel.
    if (AUTH.role !== 'admin' && STATE.mode === 'admin' && typeof setMode === 'function') setMode('public');
  } else {
    area.innerHTML = `<button class="mode-btn" data-onclick="openAuthModal()">Entrar</button>`;
    if (btnMode) btnMode.style.display = 'none';
    if (STATE.mode === 'admin' && typeof setMode === 'function') setMode('public');
  }
}
