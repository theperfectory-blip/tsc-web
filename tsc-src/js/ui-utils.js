/* SVG Lucide compartido para advertencias inline (reemplaza el glifo ⚠ —
   regla del repo: nunca emoji en UI). Reusado en matches.js/phases.js. */
const _UI_ALERT_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

function openModal(id){ document.getElementById(id)?.classList.add('open'); }
function closeModal(id){ document.getElementById(id)?.classList.remove('open'); }

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    document.querySelectorAll('.modal-overlay.open,.confirm-overlay.open,.profile-backdrop.open')
      .forEach(m=>m.classList.remove('open'));
  }
});

/* ----------------------------------------------------------
   CONFIRM DIALOG
   ---------------------------------------------------------- */
let _confirmCb = null;
function showConfirm(title, msg, cb){
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent   = msg;
  _confirmCb = cb;
  document.getElementById('confirm-overlay').classList.add('open');
}
function closeConfirm(){ document.getElementById('confirm-overlay').classList.remove('open'); _confirmCb=null; }
function runConfirm(){ const cb=_confirmCb; closeConfirm(); if(cb) cb(); }

/* ----------------------------------------------------------
   TOAST
   ---------------------------------------------------------- */
function showToast(msg, type='success'){
  const el = document.createElement('div');
  el.className = `toast-item ${type}`;
  if(type==='success' || type==='error'){
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', 'toast-icon');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '2.2');
    icon.setAttribute('stroke-linecap', 'round');
    icon.setAttribute('stroke-linejoin', 'round');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', type==='success' ? 'm5 12 4 4L19 6' : 'M18 6 6 18M6 6l12 12');
    icon.appendChild(path);
    el.appendChild(icon);
  }
  const text = document.createElement('span');
  text.textContent = String(msg ?? '');
  el.appendChild(text);
  document.getElementById('toast').appendChild(el);
  setTimeout(()=>el.remove(), 3000);
}

/* ----------------------------------------------------------
   TEMA
   ---------------------------------------------------------- */
function setTheme(theme){
  STATE.theme = theme;
  document.documentElement.setAttribute('data-theme',theme);
  localStorage.setItem('tsc_theme',theme);
  // El pill toggle se actualiza solo vía CSS (data-theme en <html>), no necesita JS extra.
  // Notifica a módulos que cachean colores derivados del tema en inline style
  // (p.ej. palmares.js → --metal-ink) para que se recalculen sin esperar un re-render.
  document.dispatchEvent(new CustomEvent('tsc:theme-changed', { detail: { theme } }));
  // Iconos de status/navigation bar (plugin nativo propio, ver
  // android/.../SystemBarsPlugin.java) — con targetSdk 36 el color de fondo
  // de las barras lo ignora Android, el único control real es el color de
  // los iconos. En web pura Capacitor.Plugins.SystemBars no existe: el
  // try/catch deja esto inerte ahí, nunca rompe el cambio de tema web.
  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      window.Capacitor.Plugins.SystemBars?.setBarsTheme({ theme }).catch(()=>{});
    }
  } catch (_) {}
}
function toggleThemeKey(e){
  if(e.key==='Enter' || e.key===' ') toggleTheme();
}
function toggleTheme(){
  setTheme(STATE.theme === 'light' ? 'dark' : 'light');
}
/* Sincroniza el fill del custom slider de volumen con el valor actual */
function _syncVolGradient(val){
  const fill = document.getElementById('vol-range-fill');
  if (!fill) return;
  fill.style.width = Math.max(0, Math.min(100, parseFloat(val) || 0)) + '%';
}

/* ----------------------------------------------------------
   SETTINGS
   ---------------------------------------------------------- */
/* Estela de cursor (cursor-fx.js): aplica en vivo + persiste (misma lógica que setTheme). */
function pickCursorTrail(v){
  window.CURSOR_FX?.setVariant(v);
  document.querySelectorAll('#trail-picker button').forEach(b=>b.classList.toggle('active', b.dataset.variant===v));
}
function _syncCursorTrailPicker(){
  const current = window.CURSOR_FX?.getVariant ? window.CURSOR_FX.getVariant() : (localStorage.getItem('tsc_cursorfx_variant')||'off');
  document.querySelectorAll('#trail-picker button').forEach(b=>b.classList.toggle('active', b.dataset.variant===current));
}
function openSettings(){
  openModal('settings-modal');
  initVolSlider();
  _syncCursorTrailPicker();
  // Sonido
  const on  = document.getElementById('snd-on');
  const vol = document.getElementById('snd-vol');
  if (on && window.SFX) on.checked = window.SFX.enabled !== false;
  if (window.SFX){
    const v = Math.round((window.SFX.getVolume ? window.SFX.getVolume() : 0.85) * 100);
    if (vol) vol.value = v;
    _syncVolGradient(v);
  }
  // Notificaciones (FCM) — el control entero se oculta fuera de la app
  // Android empaquetada (window.PUSH no existe o isSupported()===false en
  // web de escritorio/PWA): no tiene sentido mostrarlo ahí.
  const pushGroup = document.getElementById('settings-push-group');
  const pushOn = document.getElementById('push-on');
  if (pushGroup){
    const supported = !!(window.PUSH && window.PUSH.isSupported());
    pushGroup.style.display = supported ? '' : 'none';
    if (supported && pushOn) pushOn.checked = window.PUSH.isEnabled();
  }
  // Actualizaciones (auto-updater) — mismo criterio: fuera de la APK
  // Android empaquetada, window.UPDATER.isSupported() da false y la
  // sección entera queda oculta (no tiene sentido en navegador/PWA).
  const updateGroup = document.getElementById('settings-update-group');
  if (updateGroup){
    const supported = !!(window.UPDATER && window.UPDATER.isSupported());
    updateGroup.style.display = supported ? '' : 'none';
    if (supported){
      // Si el aviso automático al arrancar (checkForUpdatesSilently, Slice
      // C2) ya encontró versión nueva, reusa ese resultado en vez de volver
      // a pedir el manifiesto — mismo criterio que installUpdate(). Para
      // cualquier otro caso (todavía no corrió, no encontró nada, o falló)
      // se comporta exactamente como antes: chequeo fresco cada vez que se
      // abre Configuración.
      if (_updLastResult && _updLastResult.ok && _updLastResult.hasUpdate) _updRenderCheckResult(_updLastResult);
      else checkForUpdates();
    }
  }
  // Zona horaria — poblar datalist una sola vez y restaurar valor guardado
  const tzInput = document.getElementById('settings-timezone');
  const tzList  = document.getElementById('settings-tz-list');
  if (tzInput && tzList){
    if (!tzList.children.length){
      try {
        Intl.supportedValuesOf('timeZone').forEach(tz => {
          const opt = document.createElement('option'); opt.value = tz; tzList.appendChild(opt);
        });
      } catch(e){}
    }
    tzInput.value = (typeof AUTH!=='undefined' && AUTH.profile?.timezone)
      || localStorage.getItem('tsc_timezone')
      || Intl.DateTimeFormat().resolvedOptions().timeZone;
    settingsUpdateTzPreview();
  }
}

/* Toggle "Notificaciones" (FCM, solo Android empaquetado). enable() dispara
   el permission request real de Android 13+ recién acá — nunca al abrir la
   app. Si el usuario niega el permiso del sistema, el checkbox vuelve a
   destildarse (queda igual que si nunca lo hubiera activado). */
async function setPushOn(b){
  const checkbox = document.getElementById('push-on');
  const status = document.getElementById('push-status');
  if (!window.PUSH || !window.PUSH.isSupported()) return;

  if (!b){
    await window.PUSH.disable();
    if (status) status.textContent = '';
    return;
  }

  if (status) status.textContent = 'Activando…';
  const res = await window.PUSH.enable();
  if (res.ok){
    if (status) status.textContent = '';
    showToast('Notificaciones activadas');
  } else {
    if (checkbox) checkbox.checked = false;
    if (status) status.textContent = res.reason === 'permission-denied'
      ? 'Permiso denegado en Android — actívalo desde Ajustes del sistema.'
      : 'No se pudo activar. Intenta de nuevo.';
    showToast('No se pudieron activar las notificaciones','error');
  }
}

/* ----------------------------------------------------------
   ACTUALIZACIONES (auto-updater, solo Android empaquetado)
   ------------------------------------------------------------
   Motor puro (fetch + comparación de versionCode) vive en updater.js
   (window.UPDATER) — acá solo el render de #settings-update-group y
   la orquestación de los distintos estados. `notes` del manifiesto
   viene de la red (GitHub Releases): es dato externo aunque lo
   escriba el propio dev, así que se escapa con escHtml() antes de
   entrar por innerHTML (regla de CLAUDE.md).
   ---------------------------------------------------------- */

let _updLastResult = null;  // último UPDATER.check() — lo reusa installUpdate() sin re-pedir el manifiesto
let _updInstalling = false; // guarda de UI aparte del flag interno de updater.js — evita el doble-tap desde el primer click, antes de que exista una descarga real que bloquear

function _updSetStatus(html){
  const el = document.getElementById('update-status');
  if (el) el.innerHTML = html;
}
function _updSetCheckBtnDisabled(disabled){
  const btn = document.getElementById('update-check-btn');
  if (btn) btn.disabled = !!disabled;
}

/* Render de un resultado de UPDATER.check() en #update-status — extraído de
   checkForUpdates() (Slice C2) para poder reusarlo desde otros llamadores
   que ya tienen un resultado a mano (openSettings() con el cache del aviso
   automático, checkForUpdatesSilently()) sin volver a pedir el manifiesto.
   Mismo render de siempre, sin cambios de comportamiento. */
function _updRenderCheckResult(res){
  if (!res.ok){
    // 404 (update.json todavía no publicado — Slice B) cae acá como
    // 'network-error' igual que un problema de red real: es el estado de
    // hoy, no debe leerse como una falla del feature.
    let msg = 'No se pudo comprobar si hay actualizaciones.';
    if (res.reason === 'network-error') msg = 'No se pudo comprobar si hay actualizaciones — revisa tu conexión.';
    else if (res.reason === 'bad-manifest') msg = 'El servidor devolvió un formato inesperado.';
    else if (res.reason === 'app-info-error') msg = 'No se pudo leer la versión instalada.';
    _updSetStatus(`${msg} <button type="button" class="btn btn-xs" style="margin-top:4px;" data-onclick="checkForUpdates()">Reintentar</button>`);
    return;
  }

  if (!res.hasUpdate){
    _updSetStatus(`Ya tienes la última versión (v${escHtml(res.currentName || res.currentCode)}).`);
    return;
  }

  const notes = res.notes ? `<div style="margin-top:2px;">${escHtml(res.notes)}</div>` : '';
  _updSetStatus(`
    <div>Hay una versión nueva: v${escHtml(res.remoteName || res.remoteCode)}</div>
    ${notes}
    <button type="button" class="btn btn-xs" id="update-install-btn" style="margin-top:6px;display:inline-flex;align-items:center;gap:5px;" data-onclick="installUpdate()">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>
      Descargar e instalar
    </button>
  `);
}

/* Dispara al abrir Configuración y desde el botón "Buscar" (también sirve
   de "Reintentar" en el estado de error — mismo flujo). */
async function checkForUpdates(){
  if (!window.UPDATER || !window.UPDATER.isSupported()) return;
  _updSetCheckBtnDisabled(true);
  _updSetStatus('Buscando actualizaciones…');

  const res = await window.UPDATER.check();
  _updLastResult = res;
  _updSetCheckBtnDisabled(false);
  _updRenderCheckResult(res);
}

/* Aviso automático al arrancar (Slice C2) — corre una sola vez por sesión,
   diferido desde window.onload (ver más abajo), fuera del camino crítico.
   Silencio total si no hay novedad o algo falla: sin toast, sin error
   visible, sin log ruidoso — alguien sin señal no tiene que ver un cartel
   al abrir la app. Si hay versión nueva, guarda el resultado en
   _updLastResult (mismo cache que usa installUpdate()) para que
   openSettings() lo reuse sin volver a pedir el manifiesto, y prende el
   dot sobre el engranaje de Configuración (#settings-update-dot). */
async function checkForUpdatesSilently(){
  if (!window.UPDATER || !window.UPDATER.isSupported()) return;
  let res;
  try { res = await window.UPDATER.check(); }
  catch (_) { return; }
  if (!res || !res.ok || !res.hasUpdate) return;
  _updLastResult = res;
  document.getElementById('settings-update-dot')?.classList.add('show');
}

/* Botón "Descargar e instalar". Chequea permiso primero (el plugin nunca
   pide con diálogo estándar — es "acceso especial", solo se puede abrir la
   pantalla de Ajustes) y recién después dispara la descarga real, que puede
   tardar minutos (~85MB) — el botón queda deshabilitado todo ese tiempo
   para que un segundo tap no choque con el "Ya hay una descarga en curso"
   del plugin nativo. */
async function installUpdate(){
  if (_updInstalling) return;
  if (!window.UPDATER || !_updLastResult || !_updLastResult.ok || !_updLastResult.hasUpdate) return;

  const apkUrl = _updLastResult.apkUrl;
  if (!apkUrl){ _updSetStatus('El manifiesto no trae la URL del APK.'); return; }

  _updInstalling = true;
  try {
    const perm = await window.UPDATER.canInstall();
    if (!perm.granted){
      _updSetStatus(`
        ${_UI_ALERT_SVG}No puedes instalar actualizaciones todavía — activa el permiso en Ajustes.
        <div style="margin-top:6px;display:flex;gap:6px;">
          <button type="button" class="btn btn-xs" data-onclick="openUpdatePermission()">Habilitar</button>
          <button type="button" class="btn btn-xs" data-onclick="installUpdate()">Ya lo activé — reintentar</button>
        </div>
      `);
      return;
    }

    const btn = document.getElementById('update-install-btn');
    if (btn){ btn.disabled = true; btn.textContent = 'Descargando…'; }
    _updSetStatus('Descargando… puede tardar varios minutos, puedes cerrar esta ventana.');

    const res = await window.UPDATER.downloadAndInstall(apkUrl);
    if (res.ok){
      _updSetStatus('Instalador abierto — sigue los pasos en pantalla.');
      return;
    }

    const detail = (res.error && (res.error.message || String(res.error))) || 'Error desconocido.';
    _updSetStatus(`
      ${_UI_ALERT_SVG}Falló la descarga: ${escHtml(detail)}
      <div style="margin-top:6px;"><button type="button" class="btn btn-xs" data-onclick="installUpdate()">Reintentar</button></div>
    `);
  } finally {
    _updInstalling = false;
  }
}

function openUpdatePermission(){
  window.UPDATER && window.UPDATER.openInstallPermissionSettings();
}

/* Control de sonido GLOBAL (afecta SFX y el palmarés, que lee SFX). */
function setSoundOn(b){
  const enabled = !!b;
  if(!enabled && typeof liveRadarStop==='function') liveRadarStop();
  if(!window.SFX) return;
  window.SFX.unlock();
  window.SFX.setEnabled(enabled);
  window.PALM_THEME?.onGlobalSoundChange(enabled);
  if(!enabled) return;

  const resumeLiveRadar = typeof STATE!=='undefined'
    && STATE.mode==='public'
    && STATE.publicPage==='calendario'
    && !!window._calHeroLive
    && typeof liveRadarStart==='function';
  if(resumeLiveRadar){
    // Reinicio limpio: elimina cualquier timer previo silenciado antes de recrearlo.
    if(typeof liveRadarStop==='function') liveRadarStop();
    liveRadarStart();
  } else {
    window.SFX.radarPing();
  }
}
function setSoundVol(v){
  const vol = Math.max(0, Math.min(1, (parseFloat(v) || 0) / 100));
  if (window.SFX){ window.SFX.unlock(); window.SFX.setVolume(vol); }
  window.PALM_THEME?.onVolumeChange(vol);
}
function sndPreview(){
  if (window.SFX && window.SFX.enabled !== false){ window.SFX.unlock(); window.SFX.radarPing(); }
}

/* ============================================================
   ELASTIC VOLUME SLIDER — vanilla JS (sin framer-motion, sin thumb)
   Replica el comportamiento del componente React/framer-motion original:
   · Row: opacity 0.7→1 + scale 1→1.08 en hover/drag
   · Track: height 6px→12px en hover/drag
   · Overflow elástico (sigmoid decay) al arrastrar más allá de los bordes
   · Icons: translateX + bounce (scale 1→1.4→1) al entrar en overflow
   · Spring-back con overshoot ligero al soltar
   ============================================================ */
let _volSliderInited = false;

function initVolSlider(){
  if (_volSliderInited) return;
  const wrap       = document.getElementById('vol-wrap');
  const trackOuter = document.getElementById('vol-track-outer');
  const track      = document.getElementById('vol-track');
  const fill       = document.getElementById('vol-range-fill');
  const iconL      = document.getElementById('vol-icon-left');
  const iconR      = document.getElementById('vol-icon-right');
  const hiddenIn   = document.getElementById('snd-vol');
  if (!wrap || !trackOuter || !track || !fill) return;
  _volSliderInited = true;

  const MAX_OVF = 50;          // px máximos de overflow visual
  let dragging   = false;
  let lastRegion = 'mid';      // 'mid' | 'left' | 'right'
  let springId   = null;

  /* Sigmoid decay: entrada raw px → overflow visual acotado */
  function decay(raw, max){
    const sigmoid = 2 * (1 / (1 + Math.exp(-raw / max)) - 0.5);
    return sigmoid * max;
  }

  /* Escribe valor en fill + input oculto + audio */
  function commitVal(pct){
    const v = Math.max(0, Math.min(100, pct));
    fill.style.width = v + '%';
    if (hiddenIn) hiddenIn.value = Math.round(v);
    setSoundVol(v);
  }

  /* Calcula % desde posición X del pointer vs bounding box del track */
  function pctFromX(clientX){
    const r = track.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * 100;
  }

  /* Aplica distorsión elástica: track scaleX/scaleY + desplazamiento iconos */
  function applyOvf(ovf, region){
    const w      = track.getBoundingClientRect().width || 200;
    const scaleX = 1 + ovf / w;
    const scaleY = 1 - (ovf / MAX_OVF) * 0.2;           // 1 → 0.8
    const origin = region === 'left' ? 'right center' : 'left center';
    track.style.transformOrigin = origin;
    track.style.transform = `scaleX(${scaleX}) scaleY(${scaleY})`;
    const shift = ovf * 0.9;
    if (iconL) iconL.style.transform = region === 'left'  ? `translateX(${-shift}px)` : '';
    if (iconR) iconR.style.transform = region === 'right' ? `translateX(${shift}px)`  : '';
  }

  /* Limpia distorsión inmediatamente (cancel / reset) */
  function clearOvfImmediate(){
    track.style.transform      = '';
    track.style.transformOrigin = '';
    if (iconL) iconL.style.transform = '';
    if (iconR) iconR.style.transform = '';
  }

  /* Animación spring-back con leve overshoot al soltar */
  function springBack(){
    cancelAnimationFrame(springId);
    const reduced = window.MOTION?.reduced() || matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (reduced) { clearOvfImmediate(); return; }
    const m  = track.style.transform || '';
    const sx = parseFloat(m.match(/scaleX\(([^)]+)\)/)?.[1] ?? 1);
    const sy = parseFloat(m.match(/scaleY\(([^)]+)\)/)?.[1] ?? 1);
    const il = parseFloat(iconL?.style.transform?.match(/translateX\((-?[\d.]+)px\)/)?.[1] ?? 0);
    const ir = parseFloat(iconR?.style.transform?.match(/translateX\((-?[\d.]+)px\)/)?.[1] ?? 0);
    if (Math.abs(sx - 1) < 0.001 && Math.abs(sy - 1) < 0.001) return;

    const DUR = 430;
    let t0 = null;

    function step(ts){
      if (!t0) t0 = ts;
      const t    = Math.min((ts - t0) / DUR, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      /* Pequeño overshoot: seno con envolvente exponencial */
      const spring = ease + Math.sin(t * Math.PI * 2.8) * Math.exp(-t * 6) * 0.07;
      const inv    = 1 - Math.min(spring, 1);

      track.style.transform = `scaleX(${1 + (sx - 1) * inv}) scaleY(${1 + (sy - 1) * inv})`;
      if (iconL && il !== 0) iconL.style.transform = `translateX(${il * inv}px)`;
      if (iconR && ir !== 0) iconR.style.transform = `translateX(${ir * inv}px)`;

      if (t < 1) springId = requestAnimationFrame(step);
      else       clearOvfImmediate();
    }
    springId = requestAnimationFrame(step);
  }

  /* ---- Hover state ---- */
  wrap.addEventListener('mouseenter', () => wrap.classList.add('vol-active'));
  wrap.addEventListener('mouseleave', () => { if (!dragging) wrap.classList.remove('vol-active'); });

  /* ---- Pointer down — inicia arrastre ---- */
  trackOuter.addEventListener('pointerdown', e => {
    e.preventDefault();
    trackOuter.setPointerCapture(e.pointerId);
    cancelAnimationFrame(springId);
    dragging = true;
    wrap.classList.add('vol-active');
    commitVal(pctFromX(e.clientX));
  });

  /* ---- Pointer move — arrastra + overflow elástico ---- */
  trackOuter.addEventListener('pointermove', e => {
    if (!dragging) return;
    const rect = track.getBoundingClientRect();
    let ovf = 0, region = 'mid';

    if (e.clientX < rect.left) {
      region = 'left';
      ovf    = decay(rect.left - e.clientX, MAX_OVF);
    } else if (e.clientX > rect.right) {
      region = 'right';
      ovf    = decay(e.clientX - rect.right, MAX_OVF);
    }

    /* Bounce del icono al entrar por primera vez en zona overflow */
    if (region !== 'mid' && region !== lastRegion) {
      const icon = region === 'left' ? iconL : iconR;
      if (icon){ icon.classList.remove('vol-pulse'); void icon.offsetWidth; icon.classList.add('vol-pulse'); }
    }
    lastRegion = region;

    if (ovf > 0) {
      applyOvf(ovf, region);
      commitVal(region === 'left' ? 0 : 100);   // valor pinned al límite
    } else {
      clearOvfImmediate();
      commitVal(pctFromX(e.clientX));
    }
  });

  /* ---- Pointer up — suelta, spring-back, preview ---- */
  trackOuter.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging   = false;
    lastRegion = 'mid';
    springBack();
    if (!wrap.matches(':hover')) wrap.classList.remove('vol-active');
    try { sndPreview(); } catch(_){}
  });

  trackOuter.addEventListener('pointercancel', () => {
    dragging   = false;
    lastRegion = 'mid';
    clearOvfImmediate();
    wrap.classList.remove('vol-active');
  });
}

function settingsUseDeviceTz(){
  const i = document.getElementById('settings-timezone');
  i.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
  settingsUpdateTzPreview();
}
function settingsUpdateTzPreview(){
  const tz = document.getElementById('settings-timezone')?.value.trim();
  const el = document.getElementById('settings-tz-preview');
  if (!el) return;
  if (!tz){ el.textContent = ''; return; }
  try {
    el.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' + new Intl.DateTimeFormat('es',{
      timeZone:tz, weekday:'short', day:'numeric', month:'short',
      hour:'2-digit', minute:'2-digit', timeZoneName:'short'
    }).format(new Date());
    el.style.color = 'var(--txt3)';
  } catch(e){
    el.innerHTML = _UI_ALERT_SVG + 'Zona horaria no válida';
    el.style.color = '#e74c3c';
  }
}

function saveSettings(){
  // Zona horaria
  const newTz = document.getElementById('settings-timezone')?.value.trim();
  if (newTz){
    try {
      new Intl.DateTimeFormat('es', { timeZone: newTz }); // valida
      localStorage.setItem('tsc_timezone', newTz);
      if (typeof AUTH !== 'undefined' && AUTH.user && AUTH.profile){
        firebase.firestore().collection('users').doc(AUTH.user.uid)
          .update({ timezone: newTz }).catch(()=>{});
        AUTH.profile.timezone = newTz;
      }
    } catch(e){ showToast('Zona horaria no válida','error'); return; }
  }
  closeModal('settings-modal');
  showToast('Configuración guardada');
}

/* ----------------------------------------------------------
   ORDEN DE EQUIPOS (compartido por YuNaCoins y Equipos)
   ----------------------------------------------------------
   Arriba los activos, alfabético por nombre (localeCompare en español, sin
   distinguir mayúsculas ni tildes); abajo los inactivos, por ID. Un equipo
   sin `status` cuenta como activo (mismo criterio que teams.js y bracket.js).
   Devuelve los dos grupos ya ordenados para que cada lista decida cómo
   pintarlos: quien se ordena a propósito por otra columna (el ranking de
   saldos) re-ordena cada grupo, pero los inactivos siguen al final.
   Vive acá (YCORDEN la tenía en coins.js) porque teams.js se carga después y
   en otro bundle: ui-utils.js entra antes que los dos.
   ---------------------------------------------------------- */
function _equipoOrdenActivo(t){
  return ((t && t.status) || 'ACTIVO') === 'ACTIVO';
}
function _equipoOrdenNombre(t){
  return String((t && t.name) || '');
}
function _equipoOrdenId(t){
  return Number(t && t.id) || 0;
}
function ordenarEquiposActivosPrimero(teams){
  const activos = [];
  const inactivos = [];
  (Array.isArray(teams) ? teams : []).forEach(t=>{
    if(!t) return;
    (_equipoOrdenActivo(t) ? activos : inactivos).push(t);
  });
  activos.sort((a,b)=>_equipoOrdenNombre(a).localeCompare(_equipoOrdenNombre(b),'es',{sensitivity:'base',numeric:true})
    || _equipoOrdenId(a)-_equipoOrdenId(b));
  inactivos.sort((a,b)=>_equipoOrdenId(a)-_equipoOrdenId(b));
  return { activos, inactivos, todos: activos.concat(inactivos) };
}

/* ----------------------------------------------------------
   DATOS INICIALES
   ---------------------------------------------------------- */
const EQUIPOS_INICIALES = [
  {name:'MALVINAS JR',ini:'MJR',status:'ACTIVO',color:'#1A4A7A'},
  {name:'STAR',ini:'STR',status:'INACTIVO',color:'#888',previousNames:['STAR FC']},
  {name:'REAL MAIZ FC',ini:'RMZ',status:'INACTIVO',color:'#888'},
  {name:'XENEIZES FC',ini:'XEN',status:'ACTIVO',color:'#003087'},
  {name:'RETRATO LO RETRO',ini:'RLR',status:'ACTIVO',color:'#8B1A1A'},
  {name:'SOY TRONCO FC',ini:'STF',status:'INACTIVO',color:'#888'},
  {name:'METALEROS',ini:'MET',status:'INACTIVO',color:'#888'},
  {name:'MIRASOL FC',ini:'MIR',status:'INACTIVO',color:'#888'},
  {name:'GANEN O BAN',ini:'GOB',status:'ACTIVO',color:'#1A5E3A'},
  {name:'LA BOLSA FC',ini:'LBF',status:'INACTIVO',color:'#888'},
  {name:'MOTILONES HH',ini:'MOT',status:'INACTIVO',color:'#888'},
  {name:'AC DORMIDOS',ini:'ACD',status:'INACTIVO',color:'#888'},
  {name:'EXPRESO ROJO',ini:'EXR',status:'INACTIVO',color:'#888'},
  {name:'COMANDO THRASH',ini:'CTH',status:'INACTIVO',color:'#888'},
  {name:'CENTINELA LIMA',ini:'CLM',status:'ACTIVO',color:'#5A1A8B'},
  {name:'PYRAMIDS',ini:'PYR',status:'ACTIVO',color:'#B8860B'},
  {name:'AC ANGELES ROJOS',ini:'AAR',status:'ACTIVO',color:'#C0392B',previousNames:['AC. ANGELES ROJOS','DIABLOS ROJOS','AC DIABLOS ROJOS','AC. DIABLOS ROJOS']},
  {name:'FC PROMETEUS',ini:'FCP',status:'ACTIVO',color:'#2C3E50'},
  {name:'NEW GRANADE',ini:'NGR',status:'INACTIVO',color:'#888'},
  {name:'U DE CHILE',ini:'UDC',status:'INACTIVO',color:'#888'},
  {name:'INDEP. CORDERO',ini:'IND',status:'ACTIVO',color:'#7B241C'},
  {name:'WAKANDA FC',ini:'WAK',status:'ACTIVO',color:'#1A3A5C'},
  {name:'GUERREROS Z',ini:'GUZ',status:'INACTIVO',color:'#888'},
  {name:'PARAGUAYOS FC',ini:'PAR',status:'INACTIVO',color:'#888'},
  {name:'VENDEHUESOS FC',ini:'VEN',status:'INACTIVO',color:'#888'},
  {name:'FENOMENOS FC',ini:'FEN',status:'ACTIVO',color:'#1A5C1A'},
  {name:'D. SIESTA',ini:'DSI',status:'ACTIVO',color:'#4A235A'},
  {name:'SARNOSAS FC',ini:'SAR',status:'ACTIVO',color:'#784212'},
  {name:'ESCARLATAS FC',ini:'ESC',status:'ACTIVO',color:'#922B21'},
  {name:'SS FACCIO',ini:'SSF',status:'INACTIVO',color:'#888'},
  {name:'JUAN CARLOS FC',ini:'JCF',status:'INACTIVO',color:'#888'},
  {name:'LOS NHUPIS',ini:'NHU',status:'ACTIVO',color:'#1A3A1A'},
  {name:'REAL A OCANHA',ini:'RAO',status:'INACTIVO',color:'#888'},
  {name:'AL ASATIR',ini:'ALA',status:'INACTIVO',color:'#888'},
  {name:'FARIA FC',ini:'FAR',status:'INACTIVO',color:'#888'},
  {name:'ATL. JUNIOR YOSHUA',ini:'AJY',status:'ACTIVO',color:'#1F618D'},
  {name:'GUARANI AF',ini:'GUA',status:'INACTIVO',color:'#888'},
  {name:'TROTA MUNDOS FC',ini:'TRO',status:'ACTIVO',color:'#1A4A2E'},
  {name:'ATL. LECHUGUERO',ini:'ALE',status:'ACTIVO',color:'#2E4A1A'},
  {name:'LA TOCATA AS',ini:'LTA',status:'ACTIVO',color:'#4A4A1A'},
  {name:'FC PREHISTORICOS',ini:'PRE',status:'ACTIVO',color:'#3D2B1F'},
  {name:'YUNAITED FC',ini:'YUN',status:'ACTIVO',color:'#1A1A4A'},
  {name:'CHAPULINES FC',ini:'CHA',status:'ACTIVO',color:'#2E7D32'},
  {name:'WOLFES',ini:'WOL',status:'INACTIVO',color:'#888'},
  {name:'BULLDOGS FC',ini:'BUL',status:'ACTIVO',color:'#4A1A1A'},
  {name:'NEOHALCONES SOLARES FC',ini:'NHS',status:'ACTIVO',color:'#1A3A4A',previousNames:['HALCONES SOLARES CF']},
  {name:'REDS LFC',ini:'RED',status:'ACTIVO',color:'#C0392B'},
  {name:'CARBONEROS FC',ini:'CAR',status:'INACTIVO',color:'#888'},
  {name:'CD SAN JUAN',ini:'CSJ',status:'INACTIVO',color:'#888'},
  {name:'JAOZ FC',ini:'JAO',status:'INACTIVO',color:'#888'},
  {name:'SHOHOKU',ini:'SHO',status:'INACTIVO',color:'#888'},
  {name:'COSA NOSTRA',ini:'CNO',status:'INACTIVO',color:'#888'},
  {name:'CESAR FC',ini:'CES',status:'ACTIVO',color:'#1A4A4A'},
  {name:'RIVER PLATE 96',ini:'RIV',status:'ACTIVO',color:'#922B21'},
  {name:'ALBERDI 23',ini:'ALB',status:'ACTIVO',color:'#1A1A3A'},
  {name:'BOCA JR 98',ini:'BOC',status:'INACTIVO',color:'#888'},
  {name:'SAN MARTIN DE MENDOZA',ini:'SMM',status:'ACTIVO',color:'#1A3A1A'},
  {name:'SOLEB CS FC',ini:'SOL',status:'ACTIVO',color:'#3A1A4A'},
  {name:'BLUES FC',ini:'BLU',status:'ACTIVO',color:'#1A2A4A'},
  {name:'FK TUPADRE',ini:'FKT',status:'ACTIVO',color:'#3A3A1A'},
];

async function seedInitialData(){
  const seasons = await dbGetAll('seasons');
  if(seasons.length>0) return; // ya inicializado
  // Se confirma con el SERVIDOR antes de sembrar: una lectura sin conexión
  // puede volver vacía desde la caché y sembraría una temporada y 60 equipos
  // duplicados (MS-2.4). Sin conexión, esto lanza y no siembra.
  const snap = await db.collection('seasons').limit(1).get({source:'server'});
  if(!snap.empty) return;
  // Temporada 1
  await dbAdd('seasons',{number:1,status:'active',createdAt:new Date().toISOString()});
  // 60 equipos
  for(const eq of EQUIPOS_INICIALES){
    await dbAdd('teams',{...eq,yunacoin:0,logo:null,season:1,pres:'',createdAt:new Date().toISOString()});
  }
  showToast('Base de datos inicializada con 60 equipos');
}


/* ----------------------------------------------------------
   MIGRACIÓN: Convertir nombres de equipos a IDs
   ----------------------------------------------------------
   Corre una sola vez y deja la bandera `teamNamesMigratedToIds` en `settings`
   (mismo patrón que syncTeamPreviousNames / migrateTeamsV3MergeDiablos). Sin
   la bandera, cada arranque leía `matches` entera (cientos de documentos) en
   todos los roles y en todas las páginas (LECT §1).
   - La bandera se escribe SOLO si la migración termina bien.
   - Solo la corre un admin: es la única que puede escribir en `matches` y
     `phases`, y la que puede dejar la bandera. Un visitante anónimo o un
     presidente no lee nada (antes leía `matches` y encima fallaba al escribir).
   - Si algo falla, el arranque sigue (la llama _bootStep) y se reintenta en la
     próxima visita. */
async function migrateTeamNamesToIds(){
  const flag = await dbGetAll('settings', s=>s.key==='teamNamesMigratedToIds');
  if(flag.length>0) return;
  // ¿Hay sesión? Sin sesión no hay permiso de escritura: no se intenta.
  let user = null;
  try{
    const auth = firebase.auth();
    if(typeof auth.authStateReady === 'function') await auth.authStateReady();
    user = auth.currentUser || null;
  }catch(_){ user = null; }
  if(!user) return;
  // Solo el admin puede escribir partidos y la bandera.
  let role = null;
  try{ const me = await db.collection('users').doc(user.uid).get(); role = me.exists ? me.data().role : null; }
  catch(_){ return; }
  if(role !== 'admin') return;

  const teams = await dbGetAll('teams');
  const nameToId = {};
  teams.forEach(t=>nameToId[t.name]=t.id);

  // Migrar fases (grupos)
  const phases = await dbGetAll('phases');
  for(const phase of phases){
    if(phase.groups){
      let needsUpdate = false;
      const newGroups = {};
      Object.entries(phase.groups).forEach(([idx, teamList])=>{
        if(Array.isArray(teamList)){
          const converted = teamList.map(item=>{
            // Si es un número, ya es ID
            if(typeof item === 'number' || Number.isFinite(parseInt(item))) return parseInt(item);
            // Si es string, buscar el ID del equipo
            if(nameToId[item]) { needsUpdate=true; return nameToId[item]; }
            // Si no encuentra, mantener como está
            return item;
          });
          newGroups[idx] = converted;
        }
      });
      if(needsUpdate) await dbPut('phases', {...phase, groups:newGroups});
    }
  }

  // Migrar partidos (teamA, teamB)
  const matches = await dbGetAll('matches');
  for(const match of matches){
    let needsUpdate = false;
    const updated = {...match};
    if(match.teamA && typeof match.teamA === 'string' && nameToId[match.teamA]){
      updated.teamA = nameToId[match.teamA];
      needsUpdate = true;
    }
    if(match.teamB && typeof match.teamB === 'string' && nameToId[match.teamB]){
      updated.teamB = nameToId[match.teamB];
      needsUpdate = true;
    }
    if(needsUpdate) await dbPut('matches', updated);
  }
  await dbAdd('settings', {key:'teamNamesMigratedToIds', value:true, at:new Date().toISOString()});
}

/* ----------------------------------------------------------
   MIGRACIÓN: Sincronizar previousNames del seed con teams en IDB
   Si el seed agregó variantes de nombres (ej. "AC. ANGELES ROJOS" como
   previousName de "AC ANGELES ROJOS"), aseguramos que los equipos ya
   creados las tengan también. Sin esto la tabla histórica sigue contando
   esas variantes como equipos separados.
   ---------------------------------------------------------- */
async function syncTeamPreviousNames(){
  const flag = await dbGetAll('settings', s=>s.key==='teamsSyncedPrevNames_v1');
  if(flag.length>0) return;
  const teams = await dbGetAll('teams');
  const seedByName = {};
  EQUIPOS_INICIALES.forEach(eq => { seedByName[eq.name] = eq; });
  let updated = 0;
  for(const t of teams){
    const seed = seedByName[t.name];
    if(!seed?.previousNames?.length) continue;
    const existing = Array.isArray(t.previousNames) ? t.previousNames : [];
    const merged = [...new Set([...existing, ...seed.previousNames])];
    if(merged.length !== existing.length){
      await dbPut('teams', {...t, previousNames: merged});
      updated++;
    }
  }
  await dbAdd('settings', {key:'teamsSyncedPrevNames_v1', value:true});
  if(updated > 0) console.log(`[teams] previousNames sincronizados en ${updated} equipos`);
}

/* ----------------------------------------------------------
   MIGRACIÓN v3: DIABLOS ROJOS es el nombre ANTIGUO de AC ANGELES ROJOS
   (corrige la v2, que erróneamente los había separado).
   - Elimina el equipo independiente DIABLOS ROJOS si existe
   - Agrega "DIABLOS ROJOS" (y variantes) a previousNames de AC ANGELES ROJOS
   Así los partidos históricos jugados como DIABLOS ROJOS cuentan para
   AC ANGELES ROJOS en la tabla histórica. Auto-corrige datos existentes.
   ---------------------------------------------------------- */
async function migrateTeamsV3MergeDiablos(){
  const flag = await dbGetAll('settings', s=>s.key==='teamsMergedV3Diablos');
  if(flag.length>0) return;
  const teams = await dbGetAll('teams');

  // 1. Agregar los nombres de DIABLOS a previousNames de AC ANGELES ROJOS
  const angeles = teams.find(t => t.name === 'AC ANGELES ROJOS');
  if (angeles) {
    const namesToAdd = ['DIABLOS ROJOS','AC DIABLOS ROJOS','AC. DIABLOS ROJOS'];
    const existing = Array.isArray(angeles.previousNames) ? angeles.previousNames : [];
    const merged = [...new Set([...existing, ...namesToAdd])];
    if (merged.length !== existing.length) {
      await dbPut('teams', {...angeles, previousNames: merged});
    }
  }

  // 2. Eliminar el equipo independiente DIABLOS ROJOS (es el mismo club)
  const diablos = teams.find(t => t.name === 'DIABLOS ROJOS');
  if (diablos) {
    await dbDelete('teams', diablos.id);
  }

  await dbAdd('settings', {key:'teamsMergedV3Diablos', value:true, at:new Date().toISOString()});
  console.log('[teams] migración v3: DIABLOS ROJOS fusionado en AC ANGELES ROJOS');
}

/* ----------------------------------------------------------
   MIGRACIÓN v4: re-asignar títulos huérfanos a AC ANGELES ROJOS
   Al fusionar DIABLOS ROJOS (v3) se borró el equipo, dejando registros
   de palmarés apuntando a un teamId que ya no existe. Los re-apunta a
   AC ANGELES ROJOS (el mismo club). En instalaciones nuevas no hay
   huérfanos (el seed mapea por previousNames), así que es no-op.
   ---------------------------------------------------------- */
async function migratePalmaresV4DiablosToAngeles(){
  const flag = await dbGetAll('settings', s=>s.key==='palmaresDiablosV4');
  if(flag.length>0) return;
  const teams = await dbGetAll('teams');
  const angeles = teams.find(t => t.name === 'AC ANGELES ROJOS');
  if (angeles) {
    const teamIds = new Set(teams.map(t => t.id));
    const pal = await dbGetAll('palmares');
    let fixed = 0;
    for (const p of pal) {
      if (p.pending || p.teamId == null) continue; // pendiente "¿?" — sin equipo a propósito, no es huérfano
      if (!teamIds.has(p.teamId)) {           // teamId huérfano (era DIABLOS)
        await dbPut('palmares', {...p, teamId: angeles.id});
        fixed++;
      }
    }
    if (fixed) console.log(`[palmares] migración v4: ${fixed} títulos huérfanos re-asignados a AC ANGELES ROJOS`);
  }
  await dbAdd('settings', {key:'palmaresDiablosV4', value:true, at:new Date().toISOString()});
}

/* ----------------------------------------------------------
   ARRANQUE
   ---------------------------------------------------------- */
/* Un paso que falla no corta el arranque. Antes, cualquier excepción (p. ej.
   permission-denied de un seed para un visitante anónimo) dejaba la app en el
   splash para siempre: sin setMode, sin render y sin botón de login (MS-2.4). */
async function _bootStep(name, fn){
  try { await fn(); return true; }
  catch(e){ console.error(`[arranque] ${name} falló:`, e); return false; }
}

/* Sin SDK de Firebase no hay datos que mostrar (D6): el splash queda con el
   aviso y un botón para reintentar, en vez de un sitio vacío o inventado. */
function _bootOffline(){
  window.__TSC_BOOT_OFFLINE__ = true;
  const st = document.getElementById('boot-splash-status');
  if(!st) return;
  st.textContent = 'Sin conexión con el servidor. Revisa tu conexión e intenta de nuevo.';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Reintentar';
  btn.style.cssText = 'display:block;margin:14px auto 0;padding:8px 22px;border:1px solid #C9A84C;border-radius:8px;background:transparent;color:#C9A84C;font:inherit;cursor:pointer;pointer-events:auto;';
  btn.addEventListener('click', ()=>location.reload());
  st.appendChild(btn);
  const splash = document.getElementById('boot-splash');
  if(splash) splash.removeAttribute('aria-hidden');
}

window.addEventListener('load', async ()=>{
  if(!_isFS()){ console.error('[arranque] sin Firebase: no hay conexión con el servidor'); _bootOffline(); return; }
  const dbOk = await _bootStep('initDB', initDB);
  if(!dbOk) showToast('No se pudo abrir la base de datos','error');
  // Base local de la rama IndexedDB retirada (D6): tenía datos sembrados
  // inventados. Se borra de los navegadores que la llegaron a crear.
  try { indexedDB.deleteDatabase('TSC_v4'); } catch(_){}
  // Temporadas archivadas que no cargaron: faltarían datos, no se calla (MS-5.15).
  if(dbOk && typeof dbArchiveInfo==='function' && dbArchiveInfo().error) showToast('No se pudieron cargar las temporadas archivadas: faltan datos de temporadas pasadas. Recarga la página.','error');
  await _bootStep('setTheme', ()=>setTheme(localStorage.getItem('tsc_theme')||'dark'));
  if(dbOk){
    await _bootStep('seedInitialData', seedInitialData);
    if(typeof seedHistoryIfEmpty==='function') await _bootStep('seedHistoryIfEmpty', seedHistoryIfEmpty);
    // Migrar datos antiguos con nombres a IDs
    await _bootStep('migrateTeamNamesToIds', migrateTeamNamesToIds);
    // Sincronizar previousNames (resuelve duplicados en tabla histórica)
    await _bootStep('syncTeamPreviousNames', syncTeamPreviousNames);
    // v3: DIABLOS ROJOS es el nombre antiguo de AC ANGELES ROJOS (fusionar)
    await _bootStep('migrateTeamsV3MergeDiablos', migrateTeamsV3MergeDiablos);
    // Sembrar palmarés histórico si la colección está vacía
    if(typeof seedPalmaresIfEmpty==='function') await _bootStep('seedPalmaresIfEmpty', seedPalmaresIfEmpty);
    // v4: re-asignar títulos huérfanos de DIABLOS ROJOS a AC ANGELES ROJOS
    await _bootStep('migratePalmaresV4DiablosToAngeles', migratePalmaresV4DiablosToAngeles);
  }

  // Restaurar navegación (temporada/página/modo) para que un reload no
  // vuelva siempre a Palmarés en público. Dos cosas deben pasar ANTES de lo
  // que las invalidaría: `savedMode` se captura ANTES de setMode('public')
  // (que persiste tsc_mode=public de inmediato — leerlo después de eso
  // siempre daría 'public', nunca 'admin'), y STATE.season se ajusta ANTES
  // de loadSeasons() (que arma el <select> marcando la temporada según
  // STATE.season en ese momento — ajustarlo después deja el dropdown
  // mostrando la temporada equivocada aunque STATE.season ya sea correcto).
  const savedMode = localStorage.getItem('tsc_mode');
  try{
    const savedSeasons = await dbGetAll('seasons');
    const savedSeason = parseInt(localStorage.getItem('tsc_season'));
    // TEMP-ACTUAL-1: la temporada actual ES la activa (no archivada). Gana siempre sobre
    // tsc_season, que puede apuntar a una finalizada (p. ej. la T3). Solo sin activa se
    // respeta lo guardado, como antes.
    const activaArranque = savedSeasons.find(s=>s.status==='active' && !(typeof dbIsArchivedSeason==='function' && dbIsArchivedSeason(s.number)));
    if(activaArranque){
      STATE.season = activaArranque.number;
    } else if(Number.isFinite(savedSeason) && savedSeasons.some(s=>s.number===savedSeason)){
      STATE.season = savedSeason;
    } else if(savedSeasons.length && !savedSeasons.some(s=>s.number===STATE.season)){
      // Temporada guardada borrada (o sin guardar) y la por defecto (1) no
      // existe: ir a la activa, o a la más reciente. Antes quedaba STATE.season
      // apuntando a una temporada inexistente y el sitio se veía vacío.
      const active = savedSeasons.find(s=>s.status==='active');
      STATE.season = (active || savedSeasons.reduce((a,b)=>(b.number>a.number?b:a))).number;
    }
    const savedPublicPage = localStorage.getItem('tsc_public_page');
    const validPublicPages = typeof getPublicScrollPages === 'function' ? getPublicScrollPages() : [];
    if(savedPublicPage && validPublicPages.includes(savedPublicPage)){
      STATE.publicPage = savedPublicPage;
    }
    const savedAdminPage = localStorage.getItem('tsc_admin_page');
    if(savedAdminPage && (typeof isAdminPage!=='function' || isAdminPage(savedAdminPage))) STATE.adminPage = savedAdminPage;
  }catch(e){}

  await _bootStep('loadSeasons', loadSeasons);
  await _bootStep('setMode', ()=>setMode('public'));

  // Si la última sesión estaba en modo admin, subir a admin en cuanto la
  // sesión se confirme. Usa `savedMode` (capturado arriba, ANTES de que
  // setMode('public') sobrescribiera tsc_mode) — no se puede re-leer
  // localStorage acá. Espera el evento 'tsc:auth' que emite onAuthInit
  // (auth.js) cuando AUTH ya tiene el rol: antes se sondeaba AUTH.role
  // 1,5 s y, si el perfil tardaba más (red lenta), el admin quedaba en
  // público sin aviso (MS-2.4). Se registra ANTES de onAuthInit para no
  // perder el primer evento. Si no es admin (o no hay sesión), no hace nada.
  if(savedMode==='admin'){
    window.addEventListener('tsc:auth', (e)=>{
      if(e.detail?.role==='admin' && STATE.mode!=='admin') setMode('admin');
    }, { once:true });
  }
  // Inicializar autenticación (Firebase Auth + roles)
  const urlInicial = new URL(window.location.href);
  const requiereRutaVivo = urlInicial.searchParams.get('ir') === 'formacion-vivo';
  const authInicialVivo = requiereRutaVivo
    ? new Promise(resolve => window.addEventListener('tsc:auth', event => resolve(event.detail), { once: true }))
    : null;
  if(typeof onAuthInit === 'function') await _bootStep('onAuthInit', onAuthInit);

  // Enlace del puente local: se consume después de resolver el arranque y el rol.
  await _bootStep('enlaceFormacionVivo', ()=>procesarEnlaceFormacionVivo(authInicialVivo));

  // Aviso automático de actualización (Slice C2) — la app ya está usable acá
  // (initDB/migraciones/seeds/loadSeasons ya terminaron arriba). setTimeout
  // lo saca del stack de este handler para que no le agregue ni un ms al
  // arranque; UPDATER.check() en sí mismo es una llamada de red que puede
  // tardar, así que además de diferido tiene que quedar sin await acá.
  // checkForUpdatesSilently() ya es no-op fuera de la APK y nunca muestra
  // nada si no hay novedad o algo falla — no hace falta guardarlo detrás de
  // ningún chequeo extra.
  setTimeout(() => { checkForUpdatesSilently(); }, 0);
});

/* ----------------------------------------------------------
   SINCRONIZACIÓN DINÁMICA DE EQUIPOS
   Cuando cambia un equipo, recarga las vistas que lo muestran
   ---------------------------------------------------------- */
async function notifyTeamChanged(teamId){
  // Limpiar cachés de datos resueltos
  if(typeof _resolveCache !== 'undefined'){
    Object.keys(_resolveCache).forEach(key => delete _resolveCache[key]);
  }
  if(typeof _standingsCache !== 'undefined'){
    Object.keys(_standingsCache).forEach(key => delete _standingsCache[key]);
  }

  // Regenerar registros de historial para la temporada actual si el equipo cambió de nombre
  if(typeof refreshHistoryForSeason === 'function'){
    await refreshHistoryForSeason(STATE.season);
  }

  // Recargar la vista actual si es relevante
  const currentMode = STATE.mode;
  const currentPage = currentMode === 'admin' ? STATE.adminPage : STATE.publicPage;

  // Si estamos en historial, recargar
  if(currentPage === 'historial-admin' || currentPage === 'historial'){
    if(currentMode === 'admin' && typeof renderAdmHistory === 'function'){
      await renderAdmHistory();
    } else if(typeof renderPubHistory === 'function'){
      await renderPubHistory();
    }
  }

  // Si estamos en grupos, recargar tabla de posiciones
  if(currentPage === 'standings' && typeof renderAdmFases === 'function'){
    await renderAdmFases();
  }

  // Si estamos viendo una fase con grupos, recargar
  if(window._matchPhaseId && typeof showMatchGroupTable === 'function'){
    await showMatchGroupTable(window._matchPhaseId, window._matchGroupIdx || 0);
  }

  // Si estamos en brackets, recargar
  if(window._bracketPhaseId && typeof renderBracket === 'function'){
    await renderBracket(window._bracketPhaseId, 'pub-bracket-content', false);
  }

  // Si estamos en panel público, recargar
  if(currentPage === 'panel' && typeof renderPubPanel === 'function'){
    await renderPubPanel();
  }

  // Si estamos en vista de equipos, recargar
  if((currentPage === 'equipos' || currentPage === 'teams') && typeof renderAdmTeams === 'function'){
    await renderAdmTeams();
  }
}
