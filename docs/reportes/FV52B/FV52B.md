# FV52B — Previa de variantes con azules visibles y ajustes de Formación en vivo

Rama `feat/formacion-vivo`, sin commit ni push. Todos los cambios están en `tsc-src/`; `sandbox/site` y `sandbox/dist` se sincronizaron y reconstruyeron sin reiniciar el servidor de 3001. No se tocó el juego, el puente ni los servicios.

## Cambios

### 1. Previa de variantes con las fichas azules visibles
- Se eliminó `casillasTapadasPorPrevia()` y todo uso de `.fv-tapado`: `puntosCanchaHTML()` dibuja siempre los 11 puntos azules reales en su posición actual, también durante la previa de una variante, y mantiene sus chips de condición.
- Los chips dorados de la previa se siguen dibujando en el destino (`.fv-prevcapa`, `z-index:6`, por encima de las fichas azules). Se cambió el relleno de `.fv-prev-prof` a un dorado oscuro opaco (`rgba(42,35,14,.94)`) para que, cuando el chip y la ficha azul coinciden o se cruzan, el chip quede encima sin mezclar números ni transparencias.
- Al hacer clic en la variante, las fichas azules se deslizan 600 ms desde la posición que el usuario veía con el bloqueo de FV52 (`inert` + `aria-busy` en modal y raíz); durante la animación solo se ocultan los chips dorados de la previa (`.fv-animando-puntos .fv-capa .fv-prev-prof`) y al terminar se libera el bloqueo.
- La previa de esquema y la de `Alineación auto.` se revisaron: el esquema usa la misma previa de variante y ahora sigue el mismo criterio; `Alineación auto.` nunca usó `.fv-tapado` (dibuja sus fichas encima de los puntos), así que no necesitaba cambios.

### 2. Sin flechas en la comparación de intercambio
- Se quitaron los botones `‹ ›` (`fvCmpSegundo`) de la tarjeta del segundo jugador: HTML en `_lado()`, CSS `.mc-side-pasos/.mc-side-paso`, función `fvCmpSegundo`, helper `segundosIntercambio`, selector de foco y export `window.fvCmpSegundo`; `htmlPanel` ya no recibe `cambiarSegundo`.
- El segundo jugador se sigue cambiando tocando otro punto de la cancha: `fvPunto` → `elegirDestinoIntercambio` reemplaza el segundo y actualiza la comparación en el instante (se conserva el comportamiento).

### 3. Desplegable de «Cambios pendientes»
- Se quitó el texto «Se envía al confirmar» y la línea de estado de la cabecera; queda solo el rótulo «Cambios pendientes» y la X.
- La X es solo el ícono Lucide (`ICONO.cerrar`), sin borde, círculo ni fondo, con área táctil de 44 × 44 px, `aria-label="Cerrar cambios pendientes"` y foco visible para teclado.
- Cada pendiente es una tarjeta pequeña (`.fv-pedido-item`) dentro del panel con el texto del jugador/cambio y la acción **Deshacer** como texto subrayado discreto (`.fv-pedido-undo`, botón sin borde ni caja), sin botón dentro de otra caja. Aplica igual a admin y presidente porque el HTML es compartido.

### 4. Tocar un suplente o un reserva en el plantel
- Tocar una fila de suplente o reserva la deja seleccionada con `.fv-intercambio-sel` (fondo y borde naranja `#f07b28` y parpadeo `fv-ind-blink`, con `prefers-reduced-motion` estático). El panel derecho no cambia: sigue mostrando el plantel, no la ficha del jugador; `D.ver` no se asigna y se retiró la ficha de banca del panel.
- Tocar de nuevo al mismo jugador o pulsar Escape cancela la selección.
- Secuencia de dos toques:
  - titular en la cancha o en la lista: abre la comparación de cambio de siempre (`abrirCmp`), con las reglas de arquero, cambios restantes y salidos;
  - otro suplente o reserva: intercambia sus lugares con `moverBanca()` (reordena la banca o sube un reserva a la banca y baja al suplente a reservas).
- Cada movimiento entra como pendiente normal con Deshacer; en vivo viaja como `intercambiar` con las casillas de orden y deshace igual. En la fuente defecto, `salidaDefecto()` calcula `bancaPares` con `bancaParesDesdeOrden()` (pares de ids contra el orden base) y `confirmarDefecto()` los pasa a `FORM.bancaPares`, de modo que `confirmFormation()` los manda como `bancaSwaps` y la Tool los aplica con `ordenarBancaSwaps`/`aplicarFormacionPedido`.
- Se verificó `pes5-editor.js` (`ordenarBancaSwaps` acepta slots 11..31, incluidos reservas, y aplica en orden) y `pes5-tool.js` (aplica `bancaSwaps` en el pedido de formación); se agregó la prueba de ida y vuelta sobre una copia del save en `tools/test-pes5-formacion.js`.
- Reglas del juego: en fuente por defecto y previa se permite todo; con el partido empezado, `tocarBanca`, `moverBanca` y `abrirCmp` bloquean a los reservas con el aviso «Con el partido empezado las reservas no pueden entrar ni subir a la banca.». Los jugadores que ya salieron siguen sin poder volver.

### 5. Sin botón «Ver nombres completos»
- Se eliminó el botón `fvNombres` de la barra PLANTEL, el estado `D.nombres`, el handler/export/selector, el CSS `.fv-btn-info`, `.fv-con-nombres`, `.fv-fila-ener`, `.fv-fat-lista`, `.fv-fresh` y `.fv-fat-num`, y la barrita de energía de la lista que solo aparecía con ese botón. Los nombres se muestran como antes sin el botón; la barra de energía de la ficha del jugador se conserva.

## Archivos y líneas
- `tsc-src/js/formacion-vivo.js`:
  - `1783` `puntosCanchaHTML` (sin tapado; siempre puntos azules);
  - `2313-2359` `MSG_RESERVA_PARTIDO`, `tocarBanca`, `moverBanca`, `abrirCmp`;
  - `3104` `filaHTML` (clase naranja de banca, sin ficha de nombres/energía);
  - `3164` `listaHTML` (sin botón de nombres);
  - `3324` `swapbarHTML` (texto de destino de banca);
  - `3544-3580` `pedidoHTML` (tarjetas y Deshacer discreto; sin estado de cabecera);
  - `4104-4145` `bancaParesDesdeOrden` y `salidaDefecto` (`bancaPares`);
  - `5637` Escape cancela selección de banca;
  - `5910` `fvPunto`; `5923` `fvFila`.
- `tsc-src/css/formacion-vivo.css`: `220` chip dorado opaco; `790` fila de banca naranja parpadeante; `899-913` tarjetas, Deshacer y X del desplegable; `1121` reduced-motion de la fila; `1187-1188` ocultar solo chips de previa durante la animación.
- `tsc-src/js/mejoras-cambio.js`: `462` `_lado` sin flechas; `562` `htmlPanel` sin `cambiarSegundo`.
- `tsc-src/css/mejoras-cambio.css`: eliminadas las reglas `.mc-side-pasos/.mc-side-paso`.
- `tsc-src/js/mejoras-page.js`: `3791-3795` `confirmarDefecto` toma `payload.bancaPares` y lo pasa a `FORM.bancaPares`.
- Pruebas actualizadas/agregadas: `tools/test-fv52.js` (secciones 2 y 10 para flechas quitadas, previa sin `.fv-tapado`, desplegable, banca, `bancaPares` y nombres), `tools/test-pes5-formacion.js` (`267-300`, ida y vuelta de `bancaSwaps` sobre copia del save), `tools/test-r3-lista.js`, `tools/test-fv35-lesion-fatiga.js`, `tools/test-fv36-mejoras.js`, `tools/test-fv41-arrastre-sin-ficha.js`, `tools/test-fv44b-sel-capa.js`, `tools/test-fv46a-rapida-fichas.js`, `tools/test-fv49-ficha-panel.js`, `tools/test-fv49-intercambio.js`, `tools/test-fv24d-estado.js`, `tools/test-fv22-formacion.js`, `tools/test-p1q-condicion-desconocida.js`, `tools/test-r7-ficha.js`, `tools/test-r9-formacion-defecto.js`.

## Pruebas y verificación
- Todos los `tools/test-*.js` salvo `test-jugador-completo.js`: **94/94 OK**.
- `node scripts/csp.mjs --check`: OK.
- `node scripts/build-web.mjs`: OK (7 CSS → 1, 44 JS → 13).
- `node scripts/smoke-parity.mjs`: **PARIDAD: OK** (45 scripts en fuente, 14 en dist, 1089 globales, 39 listeners, 0 errores de carga).
- `sandbox/site` sincronizado desde `tsc-src` y `sandbox/dist` reconstruido con `node scripts/build-web.mjs --src=sandbox/site --dest=sandbox/dist`, sin reiniciar el servidor de 3001.
- Playwright en `http://localhost:3001/?emu=1` (admin vivo y presidente por defecto real, 1440; pendientes también a 375), puente interceptado con fixtures (0 escrituras al juego, sin errores de consola):
  - Previa de variante: `prev:'variante'`, 11 chips dorados, 11 puntos azules, 0 `.fv-tapado`, `allVisible:true` con `getComputedStyle` (`visible|flex|1`) en la previa y también a mitad de la animación; 10 animaciones WAAPI de 600 ms, `fv-animando-puntos`, `inert` y `aria-busy` activos durante, liberados al terminar (`waapi:0`, `tapados:0`, `allVisible:true`).
  - Intercambio: antes `a:1,b:2` y después de tocar el punto 3 `a:1,b:3`, `flechas:0` en ambos casos, nombres actualizados en la comparación.
  - Banca: fila seleccionada con `animationName:"fv-ind-blink"`, fondo `rgba(240,123,40,0.18)`, borde `rgb(240,123,40)`, panel con plantel y sin ficha; banca reordenada y reserva subido a la banca con dos pendientes `Banca: ...`.
  - Pendientes: cabecera solo «CAMBIOS PENDIENTES», sin «Se envía al confirmar» ni estado; X de 44×44, `border:0px`, `radius:0px`, fondo transparente, `aria-label` correcto y foco visible solo con teclado; tarjetas `.fv-pedido-item` con Deshacer `.fv-pedido-undo` sin borde ni fondo. Igual en admin y presidente, 1440 y 375.
  - Medidas completas en `docs/reportes/FV52B/medidas.json` y registro de red en `docs/reportes/FV52B/network-log.json`.

## Capturas (en `docs/reportes/FV52B/`)
- **Antes / después del desplegable de pendientes** (1440 y 375; antes con el código previo, después con FV52B):
  - `antes_admin_vivo_1440_pendientes.png`, `antes_admin_vivo_375_pendientes.png`, `antes_pres_defecto_1440_pendientes.png`, `antes_pres_defecto_375_pendientes.png`
  - `admin_vivo_1440_pendientes_1440.png`, `admin_vivo_1440_pendientes_375.png`, `pres_defecto_1440_pendientes_1440.png`, `pres_defecto_1440_pendientes_375.png`
- **Previa de variante** (admin vivo y presidente por defecto, 1440): `admin_vivo_1440_previa_antes.png`, `admin_vivo_1440_previa_durante.png`, `admin_vivo_1440_previa_despues.png`; `pres_defecto_1440_previa_antes.png`, `pres_defecto_1440_previa_durante.png`, `pres_defecto_1440_previa_despues.png`
- **Comparación de intercambio sin flechas** (antes y después de tocar otro jugador, 1440): `admin_vivo_1440_intercambio_antes.png`, `admin_vivo_1440_intercambio_despues.png`; `pres_defecto_1440_intercambio_antes.png`, `pres_defecto_1440_intercambio_despues.png`
- **Suplente/reserva** (1440, admin y presidente): `admin_vivo_1440_suplente_parpadeando.png`, `admin_vivo_1440_banca_reordenada.png`, `admin_vivo_1440_reserva_subido_banca.png`; `pres_defecto_1440_suplente_parpadeando.png`, `pres_defecto_1440_banca_reordenada.png`, `pres_defecto_1440_reserva_subido_banca.png`

LISTO FV52B: previa de variantes con azules visibles y chips encima, sin flechas en intercambio, desplegable de pendientes rediseñado, selección/reordenamiento de banca y reservas con bancaSwaps y bloqueo en partido, y fuera el botón de nombres completos; 94/94 pruebas, CSP, build-web y paridad OK.
