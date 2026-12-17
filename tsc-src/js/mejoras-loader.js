/* Carga el editor solo despu?s de conocer el resultado de la llave. */
(function(){
  let _cargadaFV = null;
  window.addEventListener('tsc:auth', () => {
    if (_cargadaFV !== null && _cargadaFV !== !!window.FV_PROBADOR) window.location.reload();
  });
  const esperarEvento = (nombre) => new Promise(resolve => window.addEventListener(nombre, e => resolve(e.detail), {once:true}));
  const cargar = (url, tipo) => new Promise((resolve, reject) => {
    const el = document.createElement(tipo === 'css' ? 'link' : 'script');
    if (tipo === 'css') { el.rel = 'stylesheet'; el.href = url; } else { el.src = url; el.async = false; }
    el.onload = resolve; el.onerror = () => reject(new Error('No se pudo cargar ' + url)); document.head.appendChild(el);
  });
  async function iniciar(){
    try {
      await initDB();
      const auth = esperarEvento('tsc:auth');
      onAuthInit();
      await auth;
      const nuevo = !!window.FV_PROBADOR;
      _cargadaFV = nuevo;
      const css = nuevo ? ['css/mejoras-editor.css','css/mejoras-cambio.css','css/formacion-vivo.css'] : ['css/mejoras-editor-main.css','css/mejoras-cambio-main.css'];
      // El save publicado ya se carga una vez en mejoras.html; no repetirlo acá.
      const js = nuevo ? ['js/mejoras-cambio.js','js/mejoras-page.js','js/pedidos-vivo.js','js/vivo-estado.js','js/alineacion-auto.js','js/formacion-vivo.js'] : ['js/mejoras-cambio-main.js','js/mejoras-page-main.js'];
      for (const url of css) await cargar(url, 'css');
      for (const url of js) await cargar(url, 'js');
    } catch (error) { if (window.FV_PROBADOR) document.getElementById('mej-host').textContent = 'No se pudo cargar Formaci?n.'; console.warn('[mejoras]', error); }
  }
  if (document.readyState === 'complete') iniciar(); else window.addEventListener('load', iniciar, {once:true});
})();
