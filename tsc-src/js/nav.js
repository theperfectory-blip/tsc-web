/* ----------------------------------------------------------
   PUBLIC SIDEBAR — estado y funciones
   ---------------------------------------------------------- */
let _pubSidebarCollapsed = localStorage.getItem('tsc_pub_sidebar') === 'collapsed';
let _pubHoverTimer = null;

const PUBLIC_SCROLL_PAGES = ['palmares', 'panel', 'calendario', 'equipos', 'sorteo', 'historial'];
const _publicMountedPages = new Set();
const _publicMountPromises = new Map();
let _publicFocusedPage = null;
let _publicFocusToken = 0;

function getPublicScrollPages(){
  return PUBLIC_SCROLL_PAGES.slice();
}

function getMountedPublicPages(){
  return PUBLIC_SCROLL_PAGES.filter(page => _publicMountedPages.has(page));
}

function _isPublicScrollPage(page){
  return PUBLIC_SCROLL_PAGES.includes(page);
}

function _syncPublicNavigation(page, navEl){
  document.querySelectorAll('.pub-nav-item').forEach(t=>t.classList.remove('active'));
  if(navEl && navEl.classList.contains('pub-nav-item')) navEl.classList.add('active');
  else{
    document.querySelectorAll('.pub-nav-item').forEach(t=>{
      if(t.dataset.page === page) t.classList.add('active');
    });
  }
  if(typeof syncRedesignTopnav === 'function') syncRedesignTopnav(page);
  if(page !== 'panel') renderPubSidebarComps().catch(()=>{});
  if(page !== 'historial') renderPubSidebarHistorial();
}

function _applyPubSidebar(visible){
  // Sidebar público retirado: la navegación vive solo en el topnav (topbar fijo, lógica del prototipo).
  // Garantizar que no quede ningún resto visible y dejar #main a ancho completo (sin margen lateral).
  const sidebar  = document.getElementById('pub-sidebar');
  const backdrop = document.getElementById('pub-sidebar-backdrop');
  const main     = document.getElementById('main');
  const menuBtn  = document.getElementById('pub-menu-btn');
  if(sidebar)  sidebar.classList.remove('open','hover-expand','collapsed');
  if(backdrop) backdrop.classList.remove('open');
  if(menuBtn)  menuBtn.style.display = 'none';
  if(main){ main.style.marginLeft = ''; main.style.marginTop = '60px'; }
}

function togglePubSidebar(){
  const sidebar  = document.getElementById('pub-sidebar');
  const backdrop = document.getElementById('pub-sidebar-backdrop');
  const main     = document.getElementById('main');
  const toggleEl = document.getElementById('pub-sidebar-toggle');
  if(!sidebar) return;

  const mobile = window.innerWidth <= 768;
  if(mobile){
    // Móvil: abrir/cerrar cajón
    const isOpen = sidebar.classList.contains('open');
    sidebar.classList.toggle('open', !isOpen);
    if(backdrop) backdrop.classList.toggle('open', !isOpen);
    return;
  }

  // Escritorio: colapsar/expandir
  _pubSidebarCollapsed = !_pubSidebarCollapsed;
  localStorage.setItem('tsc_pub_sidebar', _pubSidebarCollapsed ? 'collapsed' : 'expanded');
  sidebar.classList.toggle('collapsed', _pubSidebarCollapsed);
  sidebar.classList.remove('hover-expand');
  if(toggleEl) toggleEl.innerHTML = _pubSidebarCollapsed ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>' : '«';
  if(main) main.style.marginLeft = _pubSidebarCollapsed ? '44px' : '220px';
}

function closePubSidebar(){
  // Solo útil en móvil (backdrop o navegación auto-cierre)
  if(window.innerWidth > 768) return;
  document.getElementById('pub-sidebar')?.classList.remove('open');
  document.getElementById('pub-sidebar-backdrop')?.classList.remove('open');
}

function _syncAdminSidebarToggle(){
  const btn = document.getElementById('admin-drawer-btn');
  if(!btn) return;
  const pinned = document.body.classList.contains('admin-sidebar-pinned');
  btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
  btn.title = pinned ? 'Ocultar menú admin' : 'Menú admin';
  btn.setAttribute('aria-label', btn.title);
}

function toggleAdminSidebar(){
  if(STATE.mode !== 'admin') return;
  document.body.classList.toggle('admin-sidebar-pinned');
  _syncAdminSidebarToggle();
}

/* ----------------------------------------------------------
   LOGO/NOMBRE DEL TOPBAR → volver a inicio (Palmarés público)
   ---------------------------------------------------------- */
function goHome(){
  STATE.publicPage = 'palmares';
  if(STATE.mode !== 'public') setMode('public');
  else goPublicPage('palmares');
}

/* ----------------------------------------------------------
   PERSISTENCIA DE NAVEGACIÓN — para que un reload no vuelva siempre a
   Palmarés/público (restauración en ui-utils.js, window.onload).
   ---------------------------------------------------------- */
function _persistNav(){
  try{
    localStorage.setItem('tsc_mode', STATE.mode);
    localStorage.setItem('tsc_public_page', STATE.publicPage);
    localStorage.setItem('tsc_admin_page', STATE.adminPage);
    localStorage.setItem('tsc_season', String(STATE.season));
  }catch(e){}
}

/* ----------------------------------------------------------
   MODO: PÚBLICO / ADMIN
   ---------------------------------------------------------- */
/* Botón único de la topbar (#btn-mode): alterna al modo contrario del actual. */
function toggleMode(){
  setMode(STATE.mode === 'admin' ? 'public' : 'admin');
}
function setMode(mode){
  if(mode==='admin' && STATE.mode!=='admin'){
    // Modo admin requiere sesión iniciada con rol 'admin'
    if(typeof AUTH === 'undefined' || AUTH.role !== 'admin'){
      if(typeof openAuthModal === 'function') openAuthModal();
      else showToast('Inicia sesión como administrador','error');
      return;
    }
  }
  STATE.mode = mode;
  _persistNav();
  renderAvisoTemporadaVista();
  const isAdmin = mode==='admin';
  document.body.classList.toggle('admin-mode', isAdmin);
  if(!isAdmin) document.body.classList.remove('admin-sidebar-pinned');
  _syncAdminSidebarToggle();
  // Al salir de admin, cerrar el centro de partido en vivo (es solo-gestión).
  if(!isAdmin){ const _lm=document.getElementById('live-match-wrap'); if(_lm) _lm.innerHTML=''; }
  // Al salir de admin, dejar la Tool PES5 (para su observador y libera el bloqueo del equipo).
  if(!isAdmin) window.PES5_ADMIN?.salir?.();

  // Admin sidebar
  document.getElementById('sidebar').classList.toggle('open',isAdmin);

  if(isAdmin){
    // Public sidebar oculto + limpiar inline margin para que .with-sidebar CSS actúe
    _applyPubSidebar(false);
    const main = document.getElementById('main');
    if(main){
      main.classList.add('with-sidebar');
      main.classList.remove('public-scroll');
      main.style.marginLeft='';
      main.style.marginTop='60px';
    }
    if(typeof hidePublicTicker==='function') hidePublicTicker();   // oculta + invalida renders pendientes (anti-race)
  } else {
    const main = document.getElementById('main');
    main?.classList.remove('with-sidebar');
    main?.classList.add('public-scroll');
    _applyPubSidebar(true);
    refreshSorteoTabVisibility().catch(()=>{});
    if(typeof renderPublicTicker==='function') renderPublicTicker();   // llamada defensiva (sin dep. de orden de carga)
  }

  // El botón muestra el DESTINO (a dónde vas), no el modo actual.
  const btnMode = document.getElementById('btn-mode');
  if (btnMode) btnMode.textContent = isAdmin ? 'Público' : 'Admin';
  // Mostrar/ocultar el topnav del rediseño según el modo (oculto en admin) — defensiva
  if(typeof syncRedesignShellMode === 'function') syncRedesignShellMode(mode);
  if(isAdmin){
    _publicFocusedPage = null;
    _publicFocusToken++;
    goAdminPage(STATE.adminPage);
  }
  else { goPublicPage(STATE.publicPage); }
}

/* ----------------------------------------------------------
   NAVEGACIÓN PÚBLICA
   ---------------------------------------------------------- */
function goPublicPage(page, navEl){
  if(page === 'competiciones') page = 'panel';
  if(STATE.mode === 'public' && _isPublicScrollPage(page)){
    closePubSidebar();
    if(typeof scrollToPublicSection === 'function') scrollToPublicSection(page, { navEl });
    else focusPublicSection(page, { navEl });
    return;
  }

  STATE.publicPage = page;
  _persistNav();
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+page)?.classList.add('active');
  // Marcar ítem activo en el pub-sidebar
  document.querySelectorAll('.pub-nav-item').forEach(t=>t.classList.remove('active'));
  if(navEl && navEl.classList.contains('pub-nav-item')) navEl.classList.add('active');
  else{
    document.querySelectorAll('.pub-nav-item').forEach(t=>{
      if(t.dataset.page === page) t.classList.add('active');
    });
  }
  // Sincronizar el topnav del rediseño (llamada defensiva — sin dep. de orden de carga)
  if(typeof syncRedesignTopnav === 'function') syncRedesignTopnav(page);
  // Actualizar/limpiar sub-ítems del sidebar según página
  if(page !== 'panel')    renderPubSidebarComps().catch(()=>{});
  if(page !== 'historial') renderPubSidebarHistorial();
  // En móvil: cerrar el cajón al navegar
  closePubSidebar();
  renderPublicPage(page);
}

/* Consume ?ir=formacion-vivo al terminar el arranque. La pestaña admin se
   carga bajo demanda; el presidente usa la página propia de mejoras. */
function procesarEnlaceFormacionVivo(authInicial){
  const url = new URL(window.location.href);
  if(url.searchParams.get('ir') !== 'formacion-vivo') return;
  url.searchParams.delete('ir');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  if (!window.FV_PROBADOR) return;

  const irSegunRol = async (auth)=>{
    if (!window.FV_PROBADOR) return;
    if(auth?.role === 'admin' && auth.user){
      setMode('admin');
      goAdminPage('pes5-admin');
      await window.PES5_ADMIN?.abrirVivo?.();
    } else if(auth?.role === 'president' && auth.user){
      window.location.assign('mejoras.html?ir=formacion-vivo');
    }
  };
  if(authInicial && typeof authInicial.then === 'function'){
    authInicial.then(auth => irSegunRol(auth)).catch(error=>console.error('[enlace formacion-vivo]', error));
  } else if(typeof AUTH !== 'undefined' && AUTH.user){
    irSegunRol(AUTH).catch(error=>console.error('[enlace formacion-vivo]', error));
  } else {
    openAuthModal();
    window.addEventListener('tsc:auth', (event)=>{
      if(event.detail?.user) irSegunRol(event.detail).catch((error)=>console.error('[enlace formacion-vivo]', error));
    }, { once:true });
  }
}

/* ----------------------------------------------------------
   NAVEGACIÓN ADMIN
   ---------------------------------------------------------- */
/* Páginas del panel admin (las del switch de renderAdminPage). Sirve para
   validar la página restaurada desde localStorage: una guardada que ya no
   existe dejaba el panel en blanco, sin ninguna página activa. */
const _ADMIN_PAGES = ['dashboard','equipos-admin','usuarios-admin','competiciones-admin','fases-admin',
  'partidos-admin','sorteo-admin','coins-admin','temporadas-admin','datos-admin','historial-admin',
  'historial-tabla-admin','palmares-admin','calendario-admin','pes5-admin'];
function isAdminPage(page){ return _ADMIN_PAGES.includes(page); }

function goAdminPage(page, navEl){
  if(!isAdminPage(page)) page = 'dashboard';
  // Entrar al panel siempre pasa por setMode, que exige el rol admin y arma
  // el layout (sidebar, topnav oculta). Antes, el acceso «Panel admin» del
  // perfil abría el dashboard dentro del layout público.
  if(STATE.mode !== 'admin'){
    STATE.adminPage = page;
    setMode('admin');
    return;
  }
  // Dejar la Tool PES5 al cambiar de seccion admin (ver pes5-admin.js).
  if(STATE.adminPage === 'pes5-admin' && page !== 'pes5-admin') window.PES5_ADMIN?.salir?.();
  if(typeof liveStop==='function') liveStop();   // sin tiempo real en modo admin
  if(typeof liveRadarStop==='function') liveRadarStop();
  STATE.adminPage = page;
  _persistNav();
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+page)?.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  if(navEl) navEl.classList.add('active');
  else{
    document.querySelectorAll('.nav-item').forEach(n=>{
      if(n.getAttribute('data-onclick')?.includes("'"+page+"'")) n.classList.add('active');
    });
  }
  renderAdminPage(page);
}

/* ----------------------------------------------------------
   RENDER PÁGINAS (stubs — se completan en partes siguientes)
   ---------------------------------------------------------- */
async function renderPublicPage(page){
  switch(page){
    case 'palmares':
      await renderPubPalmares();
      // Palmarés depende de temporadas finalizadas, fases y partidos.
      break;
    case 'panel':
      await renderPubPanel();
      // Panel: partidos (marcadores/vivo) + fases (publicar) + equipos (nombre/logo).
      break;
      break;
    case 'equipos':
      await renderPubTeams();
      break;
    case 'calendario':
      await renderPubCalendar();
      // Calendario: partidos (programación), fases/equipos (nombres) y
      // calDayLabels (texto del cronograma) → días con texto aparecen al instante.
      break;
    case 'sorteo':        await renderPubSorteo();      break; // tiempo real propio (módulo SORTEO)
    case 'historial':
      await renderPubHistory();
      break;
  }
}

/* `forceRefresh`: true cuando la sección YA estaba montada antes de este
   foco (un remount real ya se pintó fresco vía ensurePublicSectionMounted;
   acá NO). `liveSubscribe` ignora a propósito el primer snapshot de cada
   store nueva (evita doble-render del mount inicial) — pero si la sección
   ya estaba montada, ese primer snapshot ignorado puede dejar datos viejos
   en pantalla hasta que ocurra otro cambio ajeno. Por eso, en ese caso,
   forzamos UN render inmediato con la función real de la página ANTES de
   (re)suscribir — sin crear otra suscripción, sigue siendo una sola. */
/* Páginas con un refresh forzado en curso (evita solapar dos renders de la
   MISMA sección si dos focos casi simultáneos la reenfocan). */
const _pubForceRefreshing = new Set();

/* Contenedor-ancla por página: el commit de un refresco (nav.js forzándolo al
   reenfocar, o un cambio en vivo mientras la sección ya está enfocada) puede
   cambiar la altura real del contenido (dato nuevo, más/menos filas). Sección
   02/03/06 ya arman su propio render de forma atómica (sin vaciar mientras
   esperan), pero el alto FINAL puede diferir del anterior — sin compensar,
   ese cambio de altura desplaza el scroll mientras el usuario puede estar
   scrolleando activamente. Solo estas tres páginas lo necesitan; 01/04/05 no
   se tocan (no mostraron el problema medido por Codex). */
const _PUB_SECTION_ANCHOR_ID = { panel:'pub-panel-content', calendario:'pub-calendar-content', historial:'page-historial' };

/* Envuelve `fn` para capturar la posición visual del ancla ANTES de llamarla y
   restaurarla DESPUÉS — usando _pubRestoreScrollAnchor (sin focusPublicSection)
   para no crear un ciclo de foco/render: este wrapper se invoca DESDE un
   refresco que el propio foco/suscripción en vivo ya disparó. */
function _pubWrapWithScrollAnchor(page, fn){
  const anchorId = _PUB_SECTION_ANCHOR_ID[page];
  if(!anchorId) return fn;
  return async ()=>{
    const anchorEl = document.getElementById(anchorId);
    const anchor = (anchorEl && typeof _pubCaptureVisualAnchor==='function') ? _pubCaptureVisualAnchor(anchorEl) : null;
    const scrollYAtCapture = window.scrollY;
    await fn();
    if(!anchor || typeof _pubRestoreScrollAnchor!=='function') return;
    if(typeof _rafOrTimeout==='function') await _rafOrTimeout();
    else await new Promise(resolve=>{
      let done=false; const finish=()=>{ if(!done){ done=true; resolve(); } };
      requestAnimationFrame(finish); setTimeout(finish, 400);
    });
    // Si scrollY se movió durante el render (el usuario siguió scrolleando de
    // forma activa mientras tanto, algo frecuente con foco disparado por
    // scroll-spy), NO corregir: restaurar acá pelearía contra el gesto en
    // curso y saltaría scrollY en contra de su dirección — exactamente lo que
    // está prohibido. Solo se corrige si el usuario está quieto (scrollY
    // idéntico a como estaba al capturar el ancla).
    if(Math.abs(window.scrollY - scrollYAtCapture) > 0.5) return;
    _pubRestoreScrollAnchor(anchor);
  };
}

async function _subscribeFocusedPublicSection(page, forceRefresh){
  if(typeof liveSubscribe !== 'function') return;
  const sub = async (key, stores, fn)=>{
    const wrapped = _pubWrapWithScrollAnchor(page, fn);
    if(forceRefresh && !_pubForceRefreshing.has(page)){
      _pubForceRefreshing.add(page);
      try { await wrapped(); } finally { _pubForceRefreshing.delete(page); }
    }
    liveSubscribe(key+'-'+STATE.season, stores, wrapped);
  };
  switch(page){
    case 'palmares':
      await sub('palmares', ['palmares','palmares-comps','settings','teams'], ()=>renderPubPalmares());
      break;
    case 'panel':
      // renderPubPanel() lee 'competitions' (nombre/color de la comp activa
      // en el carrusel) además de matches/phases/teams — sin suscribirla, un
      // cambio admin ahí (renombrar/recolorear/reactivar) no se veía en vivo.
      await sub('panel', ['matches','phases','teams','competitions'], ()=>renderPubPanel());
      break;
    case 'equipos':
      await sub('equipos', ['teams'], ()=>_refreshPubTeams());
      break;
    case 'calendario':
      // Mismo motivo que panel: renderPubCalendar() resuelve el nombre de
      // competición por fase (compById) para las tarjetas del cronograma.
      await sub('calendario', ['matches','phases','teams','calDayLabels','competitions'], ()=>renderPubCalendar());
      break;
    case 'historial':
      // Respeta la sub-vista que el usuario tiene abierta (Partidos vs Tabla
      // histórica) — antes forzaba siempre renderPubHistory() y un cambio en
      // vivo llegando mientras se veía la Tabla histórica saltaba a Partidos
      // sin que el usuario lo pidiera. La tabla histórica igual solo refleja
      // temporadas finalizadas (_computeHistoricalStandings), así que este
      // refresco no cambia sus datos mientras la temporada actual esté en
      // curso — es a lo sumo trabajo recalculado, nunca un dato incorrecto.
      await sub('historial', ['matches','teams','phases'], ()=>{
        return (typeof _pubHistActiveView==='function' && _pubHistActiveView()===1)
          ? renderPubHistoryStandings()
          : renderPubHistory();
      });
      break;
  }
}

/* Endurecimiento standby largo: no confiamos ciegamente en que onSnapshot
   haya reconectado tras horas en background (posible en un WebView móvil
   suspendido, no solo cerrado) — al volver a foreground, forzamos un
   refresco de la sección pública enfocada. dbGetAll hace un fetch real
   contra Firestore (no relee un caché local), así que esto sirve aunque
   onSnapshot se haya quedado en un estado colgado. No crea una segunda
   suscripción: liveSubscribe no-opea si la key no cambió. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (STATE.mode !== 'public') return;
  const page = _publicFocusedPage;
  if (!page || !_isPublicScrollPage(page)) return;
  _subscribeFocusedPublicSection(page, true).catch(()=>{});
});

async function ensurePublicSectionMounted(page, options){
  const opts = options || {};
  if(!_isPublicScrollPage(page)) return false;
  if(_publicMountedPages.has(page) && !opts.force) return true;
  if(_publicMountPromises.has(page) && !opts.force) return _publicMountPromises.get(page);

  const mount = (async()=>{
    await renderPublicPage(page);
    _publicMountedPages.add(page);
    document.getElementById('page-'+page)?.classList.add('is-mounted');
    document.dispatchEvent(new CustomEvent('tsc:public-section-mounted', { detail:{ page } }));
    return true;
  })().finally(()=>_publicMountPromises.delete(page));

  _publicMountPromises.set(page, mount);
  return mount;
}

/* Serialización de focos: el token (_publicFocusToken) detecta obsolescencia
   solo DESPUÉS de cada await, pero un render pesado ya en curso (p.ej.
   renderPubPanel esperando Firestore) no se puede cancelar a mitad de
   camino. Con scroll rápido, varias llamadas a focusPublicSection podían
   arrancar en paralelo, apilando renders completos de secciones que el
   usuario ya superó — y esa acumulación es la que dejaba el foco trabado.
   Acá se colapsa a la ÚLTIMA página pedida: si llegan varias mientras una
   corre, solo se procesa la más reciente cuando le toca el turno (las
   intermedias se saltan enteras, sin gastar un render). */
let _focusQueue = Promise.resolve();
let _focusLatestRequested = null;

function focusPublicSection(page, options){
  if(page === 'competiciones') page = 'panel';
  _focusLatestRequested = page;
  const myTurn = _focusQueue.then(() => {
    if(_focusLatestRequested !== page) return false; // superada por una solicitud más nueva
    return _focusPublicSectionInner(page, options);
  });
  _focusQueue = myTurn.catch(() => {});
  return myTurn;
}

async function _focusPublicSectionInner(page, options){
  const opts = options || {};
  if(STATE.mode !== 'public' || !_isPublicScrollPage(page)) return false;
  const section = document.getElementById('page-'+page);
  if(!section || section.hidden) return false;

  const changed = _publicFocusedPage !== page;
  const token = ++_publicFocusToken;
  STATE.publicPage = page;
  _persistNav();
  _publicFocusedPage = page;
  document.querySelectorAll('.page.active').forEach(p=>p.classList.remove('active'));
  section.classList.add('active');
  _syncPublicNavigation(page, opts.navEl);

  if(changed || opts.forceLive){
    if(typeof liveStop === 'function') liveStop();
    if(typeof liveRadarStop === 'function') liveRadarStop();
  }

  const wasAlreadyMounted = _publicMountedPages.has(page);
  await ensurePublicSectionMounted(page);
  if(token !== _publicFocusToken || STATE.mode !== 'public' || _publicFocusedPage !== page) return false;

  if(changed || opts.forceLive){
    // Ya NO es fire-and-forget: si esto refresca una sección ya montada, el
    // render real (renderPubPanel, etc.) debe terminar antes de considerar el
    // foco resuelto — de lo contrario el observer de scroll puede disparar
    // sobre un documento a mitad de colapsar/reconstruirse. Tras el await,
    // se vuelve a validar que este foco sigue vigente antes de instalar la
    // única suscripción live (sin crear una segunda).
    await _subscribeFocusedPublicSection(page, wasAlreadyMounted);
    if(token !== _publicFocusToken || STATE.mode !== 'public' || _publicFocusedPage !== page) return false;
    // Centrado del metro (#5): el ancla (vivo/hoy) se centra en el scroll
    // interno del .metro UNA vez, acá, al MOSTRAR la sección — el render de
    // arriba (mount o forceRefresh) ya terminó y asentó un rAF, así que el
    // layout es real. Ver _calCenterAnchorScroll (calendar.js) para el
    // porqué de NO repetirlo en cada re-render con la sección ya enfocada.
    if(page === 'calendario' && typeof _calCenterAnchorScroll === 'function'){
      _calCenterAnchorScroll();
    }
    // El radar en vivo vive SOLO en el Calendario (junto al hero del partido).
    // Al enfocar la sección con un partido en vivo ya montado, arranca (con fade-in).
    if(page === 'calendario' && window._calHeroLive && typeof liveRadarStart === 'function'){
      liveRadarStart();
    }
  }
  return true;
}

/* Los llamadores no esperan el render (goAdminPage, onSeasonChange…): un
   fallo de lectura (sin red, permiso) quedaba como promesa sin capturar y la
   sección vacía sin aviso. */
async function renderAdminPage(page){
  try { await _renderAdminPage(page); }
  catch(e){
    console.error('[admin] render de '+page+':', e);
    showToast('No se pudo cargar la sección: '+dbErrorMsg(e),'error');
  }
  // Slice 3b: en modo admin la primera vista es esta sección. El montaje público
  // arrancado por el boot se cancela al entrar a admin, así que nunca marca la vista.
  // Se marca también si el render falló: el error ya se muestra y el splash no tapa la app.
  window.markBootStep?.('viewMounted');
}
async function _renderAdminPage(page){
  switch(page){
    case 'dashboard':           await renderAdmDashboard();   break;
    case 'equipos-admin':       await renderAdmTeams();       break;
    case 'usuarios-admin':      await renderAdmUsuarios();    break;
    case 'competiciones-admin': await renderAdmComps();       break;
    case 'fases-admin':         await renderAdmFases();       break;
    case 'partidos-admin':      await renderAdmMatches();     break;
    case 'sorteo-admin':        await renderAdmSorteo();      break;
    case 'coins-admin':         await renderAdmCoins();       break;
    case 'temporadas-admin':    await renderAdmSeasons();     break;
    case 'datos-admin':         await renderAdmData();        break;
    case 'historial-admin':       await renderAdmHistory();           break;
    case 'historial-tabla-admin': await renderAdmHistoryStandings();   break;
    case 'palmares-admin':        await renderAdmPalmares();           break;
    case 'calendario-admin':      await renderAdmCalendar(); await renderAdmCalendarLabels(); break;
    case 'pes5-admin':            await window.PES5_ADMIN?.entrar(); break;   // js/pes5-admin.js (carga bajo demanda)
  }
}

/* Bridges sorteo. El módulo sorteo.js maneja el remount automático si cambia
   el contenedor o el modo readOnly. */
async function renderAdmSorteo(){
  if(!window.SORTEO) return;
  await window.SORTEO.init('#sorteo-content', { readOnly:false });
}
async function renderPubSorteo(){
  if(!window.SORTEO) return;
  await window.SORTEO.init('#sorteo-content-pub', { readOnly:true });
}

/* Muestra u oculta la pestaña pública "Sorteo" según haya contenido en la
   temporada actual (algún bombo con equipos). Llamado por renderPublicPage,
   onSeasonChange y por el propio módulo al recibir mensajes de broadcast. */
async function refreshSorteoTabVisibility(){
  const tabs = [document.getElementById('rdp-nav-sorteo'), document.getElementById('pub-nav-sorteo')].filter(Boolean);
  const section = document.getElementById('page-sorteo');
  let show = false;
  try{
    if(window.SORTEO?.hasContentForSeason){
      show = await window.SORTEO.hasContentForSeason(STATE.season);
    }
  }catch(e){ show = false; }
  tabs.forEach(t=> t.style.display = show ? '' : 'none');
  if(section) section.hidden = !show;
  if(typeof refreshPublicScrollSections === 'function') refreshPublicScrollSections();
  if(!show && STATE.publicPage==='sorteo'){
    if(STATE.mode === 'public' && document.getElementById('main')?.classList.contains('public-scroll')){
      if(typeof scrollToPublicSection === 'function') scrollToPublicSection('panel');
      else focusPublicSection('panel');
    }else{
      STATE.publicPage = 'panel';
      _persistNav();
      document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
      document.getElementById('page-panel')?.classList.add('active');
      if(typeof syncRedesignTopnav==='function') syncRedesignTopnav('panel');
    }
  }
  // Slice 3b (segunda causa del splash colgado): al arrancar en público con Sorteo como
  // sección guardada, el foco de arranque puede correr mientras la sección sigue oculta
  // (hidden hasta esta comprobación), sale sin montar y nadie lo reintenta. Acá ya está
  // visible: se reintenta el foco una vez. Si el foco ya se resolvió, no hace nada.
  if(show && STATE.mode==='public' && STATE.publicPage==='sorteo' && _publicFocusedPage!=='sorteo'
     && document.getElementById('main')?.classList.contains('public-scroll')){
    focusPublicSection('sorteo');
  }
  return show;
}

/* Renderiza sub-ítems de Historial (Partidos | Tabla histórica) */
function renderPubSidebarHistorial(activeTab){
  const container = document.getElementById('pub-sidebar-historial');
  if(!container) return;
  if(STATE.publicPage !== 'historial'){
    container.innerHTML = '';
    return;
  }
  const tab = activeTab || 'partidos';
  container.innerHTML = `
    <div class="pub-sub-comp${tab==='partidos'?' active':''}"
      data-onclick="renderPubHistory()" title="Partidos">
      Partidos
    </div>
    <div class="pub-sub-comp${tab==='tabla'?' active':''}"
      data-onclick="renderPubHistoryStandings(true)" title="Tabla histórica">
      Tabla histórica
    </div>`;
}

/* Renderiza competiciones y fases como sub-ítems del sidebar público */
async function renderPubSidebarComps(){
  const container = document.getElementById('pub-sidebar-comps');
  if(!container) return;
  if(STATE.publicPage !== 'panel'){
    container.innerHTML = '';
    return;
  }
  window._pubState = window._pubState || {};
  const comps = _sortComps(await getForSeason('competitions').catch(()=>[]));
  const isActiveSt = s => {
    if(s==null) return true;
    const n = String(s).trim().toLowerCase();
    return n==='active'||n==='activa'||n==='';
  };
  const active = comps.filter(c=>isActiveSt(c.status));
  if(!active.length){ container.innerHTML=''; return; }

  const selCompId = window._pubState.compId || active[0].id;
  const selComp   = active.find(c=>c.id===selCompId) || active[0];

  const allPhases = await dbGetAll('phases', p=>p.compId===selComp.id).catch(()=>[]);
  const phases = allPhases.filter(p=>{
    if(p.status==null) return true;
    const n = String(p.status).trim().toLowerCase();
    return n==='active'||n==='activa'||n==='';
  }).sort((a,b)=>(a.order||0)-(b.order||0));
  const selPhaseId = window._pubState.phaseId || phases[0]?.id;

  let html = '';
  for(const c of active){
    const isSel = c.id===selComp.id;
    const col   = c.color || 'var(--gold)';
    html += `<div class="pub-sub-comp${isSel?' active':''}"
      data-onclick="pubSelectComp(${Number(c.id)})"
      title="${escAttr(c.name)}"
      ${isSel?`style="color:${escAttr(col)};border-left-color:${escAttr(col)};"`:''}>
      ${escHtml(c.name)}
    </div>`;
    if(isSel){
      for(const p of phases){
        const isPSel = p.id===selPhaseId;
        html += `<div class="pub-sub-phase${isPSel?' active':''}"
          data-onclick="pubSelectPhase(${Number(p.id)})"
          title="${escAttr(p.name)}">
          <span class="pub-sub-dot"></span>${escHtml(p.name)}
        </div>`;
      }
    }
  }
  container.innerHTML = html;
}

async function renderAdmDashboard(){
  const el = document.getElementById('adm-dashboard-content');
  const [teams,comps,matches] = await Promise.all([
    getForSeason('teams'),
    getForSeason('competitions'),
    getForSeason('matches'),
  ]);
  const currentSeason = (await dbGetAll('seasons')).find(s=>s.number===STATE.season);
  const seasonName = currentSeason ? getSeasonName(currentSeason) : '—';
  // Es la temporada seleccionada, que puede estar finalizada.
  const seasonLbl = currentSeason?.status==='finished' ? 'Temporada (finalizada)' : 'Temporada activa';
  el.innerHTML = `
  <div class="grid-4" style="margin-bottom:20px;">
    <div class="stat-card"><div class="stat-num">${teams.length}</div><div class="stat-lbl">Equipos</div></div>
    <div class="stat-card"><div class="stat-num">${comps.length}</div><div class="stat-lbl">Competiciones</div></div>
    <div class="stat-card"><div class="stat-num">${matches.length}</div><div class="stat-lbl">Partidos</div></div>
    <div class="stat-card"><div class="stat-num">${escHtml(seasonName)}</div><div class="stat-lbl">${seasonLbl}</div></div>
  </div>
  <div class="section-lbl">Acciones rápidas</div>
  <div style="display:flex;gap:10px;flex-wrap:wrap;">
    <button class="btn btn-primary" data-onclick="goAdminPage('equipos-admin')"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> Gestionar equipos</button>
    <button class="btn btn-primary" data-onclick="goAdminPage('competiciones-admin')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg> Nueva competición</button>
    <button class="btn btn-primary" data-onclick="goAdminPage('partidos-admin')"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> Registrar partido</button>
    <button class="btn btn-primary" data-onclick="goAdminPage('coins-admin')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> YuNaCoins</button>
  </div>`;
}

async function loadSeasons(){
  const seasons = await dbGetAll('seasons');
  const sel = document.getElementById('season-sel');
  sel.innerHTML = '<option value="">Temporada...</option>' +
    seasons.map(s=>`<option value="${s.number}" ${s.number===STATE.season?'selected':''}>${escHtml(getSeasonName(s))} ${s.status==='active'?'●':''}</option>`).join('');
  renderAvisoTemporadaVista();
}

/* TEMP-ACTUAL-1: aviso en el panel admin cuando la temporada que se ve no es la activa.
   La temporada actual ES la activa; si se está viendo otra (p. ej. una finalizada), se
   avisa y se ofrece volver a la activa. Solo en modo admin. */
async function renderAvisoTemporadaVista(){
  const el = document.getElementById('admin-season-aviso');
  if(!el) return;
  if(STATE.mode !== 'admin'){ el.innerHTML = ''; return; }
  const seasons = await dbGetAll('seasons');
  const activa = seasons.find(s=>s.status==='active' && !dbIsArchivedSeason(s.number));
  const vista = seasons.find(s=>s.number===STATE.season);
  if(!activa || activa.number===STATE.season){ el.innerHTML = ''; return; }
  const nVista = vista ? getSeasonName(vista) : ('T'+STATE.season);
  const estado = vista && vista.status==='finished' ? 'finalizada' : 'no activa';
  const nActiva = getSeasonName(activa);
  el.innerHTML = `<div class="admin-season-aviso-box" role="status">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
    <span>Estás viendo <strong>${escHtml(nVista)}</strong> (${estado}). La temporada activa es <strong>${escHtml(nActiva)}</strong>.</span>
    <button class="btn btn-sm" data-onclick="switchToSeason(${activa.number})">Ir a ${escHtml(nActiva)}</button>
  </div>`;
}

async function onSeasonChange(val){
  if(!val) return;
  STATE.season = parseInt(val);
  _persistNav();
  renderAvisoTemporadaVista();
  window._fwLaunched = {}; // resetear fuegos al cambiar temporada
  await refreshSorteoTabVisibility();
  const page = STATE.mode==='admin' ? STATE.adminPage : STATE.publicPage;
  if(STATE.mode==='admin') renderAdminPage(page);
  else {
    if(typeof liveStop === 'function') liveStop();
    if(typeof liveRadarStop === 'function') liveRadarStop();
    const mounted = getMountedPublicPages();
    for(const mountedPage of mounted){
      const section = document.getElementById('page-'+mountedPage);
      if(section && !section.hidden) await ensurePublicSectionMounted(mountedPage, { force:true });
    }
    await focusPublicSection(STATE.publicPage, { forceLive:true });
    if(typeof renderPublicTicker==='function') renderPublicTicker();
  }
}

window.getPublicScrollPages = getPublicScrollPages;
window.getMountedPublicPages = getMountedPublicPages;
window.ensurePublicSectionMounted = ensurePublicSectionMounted;
window.focusPublicSection = focusPublicSection;

/* ----------------------------------------------------------
   MODALES
   ---------------------------------------------------------- */
