'use strict';

/* ============================================================
   TOOL PES5 — carga bajo demanda de la seccion "Tool PES5" del panel admin
   (slice 2.0-1). Los modulos NO van como <script> en index.html: entrarian al
   bundle que baja todo visitante. Se piden la primera vez que se entra a la
   seccion, en orden y una sola vez (guard). Volver a entrar solo re-renderiza
   (PES5_TOOL.montar), no vuelve a cargar nada.
   nav.js llama a entrar() al abrir la seccion y a salir() al dejarla.
   ============================================================ */
// window.PES5_ADMIN (no const): nav.js lo llama como window.PES5_ADMIN?.entrar()
window.PES5_ADMIN = (() => {
  const CSS_FV = ['css/pes5-tool.css', 'css/mejoras-editor.css', 'css/mejoras-cambio.css', 'css/formacion-vivo.css', 'css/pes5-yunacoins.css'];
  const CSS_MAIN = ['css/pes5-tool-main.css', 'css/mejoras-editor-main.css', 'css/mejoras-cambio-main.css', 'css/pes5-yunacoins.css'];
  const JS = [
    'js/pes5-crypt.js',
    // yunacoins-rules.js ya va en index.html (antes de coins.js): no se vuelve a cargar aca.
    'js/pes5-plantilla.js',
    'js/pes5-editor.js',
    'js/pes5-save.js',
    'js/pes5-bloqueo.js',
    'js/pes5-yunacoins.js',   // pestana YunaCoins (slice 2.0-4), antes de pes5-tool.js
    'js/mejoras-cambio.js',   // INTEG: panel «comparar antes de cambiar», antes de mejoras-page.js
    'js/mejoras-page.js',   // editor de mejoras (MEJORAS_EDITOR), se monta en el modal del jugador
    'js/pedidos-vivo.js',     // FV23B: pedidos en vivo (datos puros), antes de formacion-vivo.js
    'js/vivo-estado.js',      // FV25: lectura publicada para presidentes remotos, antes de formacion-vivo.js
    'js/alineacion-auto.js',  // FV30: Alineación auto. (puro, sin DOM), antes de formacion-vivo.js
    'js/formacion-vivo.js',  // FV2: pestaña «En vivo» (usa MEJORAS_EDITOR.vivo), antes de pes5-tool.js
    'js/pes5-clubes.js',      // club PES5 repetido (2.0-4): logica pura, antes de pes5-tool.js
    'js/save-publicado.js',   // SAVE-1: subir/bajar el save publicado (Storage + pes5_config/save), antes de pes5-tool.js
    'js/pes5-tool.js',
  ];
  const JS_MAIN = JS.map(src => ({'js/pes5-tool.js':'js/pes5-tool-main.js','js/pes5-editor.js':'js/pes5-editor-main.js','js/pes5-plantilla.js':'js/pes5-plantilla-main.js','js/mejoras-cambio.js':'js/mejoras-cambio-main.js','js/mejoras-page.js':'js/mejoras-page-main.js'})[src] || src).filter(src => !['js/pedidos-vivo.js','js/vivo-estado.js','js/alineacion-auto.js','js/formacion-vivo.js'].includes(src));
  let _activaFV = false;
  let _cargando = null;   // promesa de la carga; si falla se reintenta al volver a entrar
  let _cargadaFV = null;
  let _entrando = null;

  function _cargarCss(href){
    return new Promise((res, rej) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = () => res();
      l.onerror = () => rej(new Error('no se pudo cargar ' + href));
      document.head.appendChild(l);
    });
  }

  function _cargarJs(src){
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;   // dinamico: se ejecuta en orden
      s.onload = () => res();
      s.onerror = () => rej(new Error('no se pudo cargar ' + src));
      document.head.appendChild(s);
    });
  }

  function _cargar(){
    if (!_cargando){
      _cargando = (async () => {
        for (const href of (_activaFV ? CSS_FV : CSS_MAIN)) await _cargarCss(href);
        for (const src of (_activaFV ? JS : JS_MAIN)) await _cargarJs(src);   // secuencial: cada modulo ve al anterior
      })().catch(e => { _cargando = null; throw e; });
    }
    return _cargando;
  }

  // Mientras la seccion esta abierta no debe sonar la pagina principal (palmares,
  // sorteo, cuadro). Usa el corte de runtime de sounds.js: no toca la preferencia
  // de sonido. _audioPausado marca que lo pausamos, para reanudar solo en ese caso
  // (salir() corre tambien al pasar a publico sin haber entrado a la seccion).
  let _audioPausado = false;

  window.addEventListener('tsc:auth', () => {
    if (_cargadaFV !== null && _cargadaFV !== !!window.FV_PROBADOR && STATE.adminPage === 'pes5-admin') window.location.reload();
  });

  async function entrar(){
    if (_entrando) return _entrando;
    _entrando = _entrar();
    try { await _entrando; } finally { _entrando = null; }
  }

  async function _entrar(){
    const cont = document.getElementById('pes5-admin-content');
    if (!cont) return;
    if (typeof window.pauseAllAppAudio === 'function'){
      window.pauseAllAppAudio('pes5');
      _audioPausado = true;
    }
    try {
      if (window.FV_LLAVE) await window.FV_LLAVE.verificar(AUTH.user);
      _activaFV = !!window.FV_PROBADOR;
      if (_cargadaFV !== null && _cargadaFV !== _activaFV){ window.location.reload(); return; }
      await _cargar();
      _cargadaFV = _activaFV;
    } catch (e) {
      console.error('[pes5-admin]', e);
      cont.textContent = 'No se pudo abrir la Tool PES5 (' + e.message + '). Recargá la página para reintentar.';
      showToast('No se pudo abrir la Tool PES5', 'error');
      return;
    }
    window.PES5_TOOL?.montar(cont);
  }

  async function abrirVivo(){
    if (window.FV_LLAVE) await window.FV_LLAVE.verificar(AUTH.user);
    if (!window.FV_PROBADOR) return;
    await entrar();
    if (!_activaFV) return;
    window.PES5_TOOL?.abrirVivo?.();
  }

  function salir(){
    window.PES5_TOOL?.salir();
    if (_audioPausado){
      _audioPausado = false;
      if (typeof window.resumeAudioOnForeground === 'function') window.resumeAudioOnForeground();
    }
  }

  return { entrar: entrar, salir: salir, abrirVivo: abrirVivo };
})();
