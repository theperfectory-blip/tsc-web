# FORM-LOTE · formación: una sola por lote, borrador y cancha más usable

Rama `dev` (worktree `emparejar-80`). Sin commit ni push: lo hace el coordinador.

## Qué cambió, archivo por archivo

- `tsc-src/js/pes5-plantilla.js`: nueva función pura `formacionesDelLote(pedidos)` que devuelve `{ vigente, reemplazados }`. Solo mira pedidos `tipo:'formacion'`; el más nuevo por `creadoEn` vale, los demás son reemplazados. Exportada.
- `tsc-src/js/pes5-tool.js` (aprobación por lote): por equipo se llama a `formacionesDelLote`; los reemplazados salen del lote antes de validar. Al final se cierran en Firestore con `estado:'cancelado'`, `canceladoEn` y `motivo:'reemplazado por un pedido de formación más nuevo'`. No entran en `rechazados` ni cuentan como error. Se usa el mismo estado `cancelado` que ya usa el presidente (no hay estado nuevo).
- `tsc-src/js/mejoras-page.js`:
  - Envío (`confirmFormation`): antes de crear el pedido se relee lo pendiente (`_refrescarPendientes`) y, en un solo batch, se cancelan las formaciones pendientes anteriores del equipo y se crea la nueva (mismo patrón que el carrito de mejoras).
  - Borrador: `FORM_BORRADOR` en memoria y en `localStorage` con clave `tsc_ep_formborr_<uid>_<equipo>`. Se guarda al cerrar el modal sin enviar (`closeFormationModal`), se restaura al abrirlo (`openFormationModal`) y se descarta si cambió la formación publicada o la pendiente (firma en `_firmaFormBase`, que compara solo los puntos).
  - Afuera del modal: bloque `#ep-form-pend` con «Formación sin enviar» y botón «Enviar formación» (`enviarFormacionBorrador`). El texto de Formación pasa a «Sin enviar».
  - Dentro del modal, el botón principal dice «Enviar formación»; «Restablecer» sigue.
  - Cancha: `_pitchSyncOrientation` fuerza `PITCH_VERTICAL = false` en todos los anchos y se quitó el listener de media query. Los puntos muestran el dorsal dentro (`.ep-pitch-num`).
- `tsc-src/css/mejoras-editor.css`: puntos el doble (`width` 3,4 % → 6,8 %), texto del dorsal, etiqueta de jugador más arriba (-34 px), estilos de `#ep-form-pend`.
- `tools/test-form-lote.js` (nuevo): 10 casos: varios pedidos del mismo equipo, un solo pedido, sin formaciones con mejoras, mejoras que no se tocan, equipos distintos, empate de fecha, Timestamp de Firestore, sin fecha, no muta la entrada, `msDe` propio.

## Decisiones

- Empate de fecha: gana el último en llegar a la lista (orden estable de `pedidosEnOrdenDeCreacion`).
- Sin fecha (pedido local recién creado) cuenta como el más nuevo, igual que `formacionPendienteMasReciente`.
- La firma del borrador no incluye el id del pedido: así un pedido recién enviado y el mismo releído del servidor dan la misma firma.
- Con el modal abierto no se guarda nada si el borrador quedó igual a la base.
- `PITCH_VERTICAL` y el CSS `.ep-pitch-field.vertical` quedan sin uso (no se borraron).

## Reglas de Firestore

No se tocaron. Se revisó `firebase/firestore.rules` (`pedidos_pes5`, líneas 251-318):
- El presidente puede crear formaciones (`tipo:'formacion'`).
- Puede cancelar su propio pedido pendiente, tocando solo `estado` y `canceladoEn`. El batch de envío cumple eso.
- La Tool (admin) puede escribir `motivo` en la cancelación de reemplazados.

## Checks

- `node tools/test-*.js` (salvo `test-jugador-completo`): todos en exit 0. `test-form-lote.js`: 10/10.
- `node scripts/audit-wiring.mjs`: rotos 0.
- `node scripts/build-web.mjs`: OK.
- `node scripts/smoke-parity.mjs`: PARIDAD OK.
- `node scripts/csp.mjs --check`: OK.
- `docs/reportes/MS-2.3-cableado.md` cambió con el audit y se restauró (`git checkout --`).
- No se probó en navegador (sandbox a cargo del coordinador).

## Pendientes y dudas

- En el historial del presidente (`mejoras-page.js`, filtro PED1) los pedidos cancelados no se listan. Las formaciones reemplazadas quedan invisibles para él, como cualquier cancelado. Si se quiere verlas, hace falta un cambio de vista.
- Un envío sin cambios sigue mandando un pedido (igual que antes).
- Probar en sandbox: (1) el botón de la barra de Formación con borrador, (2) el envío desde afuera del modal, (3) la cancha horizontal a 375 px, con los dorsales legibles y el arrastre con el dedo.

## Arreglo extra: toast que tapaba el pie del modal

- `tsc-src/js/mejoras-page.js`, `showMiniToast`: el `#ep-mini-toast` ahora lleva `pointer-events:none` en el `cssText`. Ya fundido seguía recibiendo clics (z-index 970, centro abajo) y tapaba «Cancelar» / «Enviar formación» en el celular.
- Al terminar el fundido (1600 ms + 400 ms) queda `visibility:hidden`. Un aviso nuevo lo vuelve a `visible` y cancela el temporizador de ocultar (`_toastOcultarTimer`).
- Otros toasts con el mismo patrón: ninguno. El único `opacity='0'` del editor es este; `showToast` del editor delega en `showMiniToast`, y `pes5-tool.js` usa el `showToast` global.
- Checks tras el arreglo: `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Huecos en el pedido de formación que reemplaza a pendientes

- `tsc-src/js/pes5-plantilla.js`: nuevas funciones puras.
  - `armarPedidoFormacion({ publicada, nueva, nombreBase, nombreNueva, nombreDe, registroDe, paresNuevos, pendiente })` devuelve `{ lines, bancaSwaps }`.
  - `lineasDeFormacion(base, nueva, nombreBase, nombreNueva, nombreDe)` es la lógica de líneas que antes vivía en `_lineasFormacion` de mejoras (esa función se quitó de `mejoras-page.js`).
- (1) Líneas y decisión `titularesCambian`: se calculan contra la formación PUBLICADA (`formacionDesdePublicada(FORMACION_PUBLICADA)`), no contra FORM_BASE. Así «Entra X por Y» describe el cambio total, incluido lo que traía el pendiente.
- (2) `bancaSwaps`: el pedido nuevo lleva los bancaSwaps del pendiente más reciente (`formacionPendienteMasReciente`, en orden) seguidos de los pares nuevos. Sus líneas «Banca» salen igual, pendiente primero. Sin pendiente, solo los pares nuevos, como antes. No hay duplicados porque el borrador parte de pares vacíos.
- Orden en `confirmFormation`: el armado se hace después de `_refrescarPendientes()`, para usar el pendiente real y sus ids.
- `tools/test-form-lote.js`: 7 casos nuevos de `armarPedidoFormacion` (sin pendiente, cambio contra la publicada, pendiente + cambio nuevo, bancaSwaps en orden, sin duplicar, herencia de bancaSwaps, no muta). Total 17/17.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Tarjeta del jugador seleccionado en una línea

- `tsc-src/js/mejoras-page.js`, `_montarModalCancha` y `renderFormationModal`: la tarjeta bajo la cancha queda en una sola fila: flecha anterior, nombre con dorsal, posición y flecha siguiente. Se quitaron el chip «PT» duplicado, la etiqueta «Posición», la fila aparte y el texto «Arquero (posición fija)» (`#ep-form-zone`, ya no existe).
- El control de posición sigue siendo el `<select id="ep-form-pos">` con `setFormationPos`, con estilo de chip y sin rótulo visible. Para el arquero queda deshabilitado (se ve atenuado). Los handlers de posición, recorrido de jugadores y teclado no cambiaron.
- `tsc-src/css/mejoras-editor.css`: nombre en 20 px con elipsis; dorsal chico; flechas `ep-pgmini` sin caja (solo chevron SVG Lucide, 18 px); chip de posición de 32 px de alto. En el móvil la fila no envuelve (`flex-wrap:nowrap`).
- El ancho de 375 px se revisó por cuenta (≈ 327 px útiles: 26 + nombre + chip de hasta 110 px + 26 + gaps); no se probó en navegador. Queda para el sandbox.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Pie dinámico del modal de formación («Enviar pedido» / «Hacer cambio»)

- `tsc-src/js/mejoras-page.js`: el pie (`#ep-form-foot`) lo pinta `_formRenderPie()` desde `renderFormationModal`, con tres modos:
  - Comparación abierta (`FORM_CMP`): «Elegir otro» (`mejCmpVolver`) y, en verde, «Hacer cambio» (`mejCmpConfirmar`). Sin «Restablecer», «Cancelar» ni envío. Si hay pausa, «Hacer cambio» queda deshabilitado.
  - Selección a medias (titular o banca marcado, con la barra «Cambiar a X: elige quién entra»): «Restablecer», «Cancelar» y «Enviar pedido» deshabilitado. Decisión simple: no se envía nada a medias.
  - En reposo: «Restablecer», «Cancelar» y «Enviar pedido» (`confirmFormation`).
  - Se repinta solo cuando cambia el modo (`_formPieKey`), que se reinicia al montar el modal.
- Renombres: «Enviar formación» → «Enviar pedido» (pie y aviso de afuera). El aviso de afuera pasa a «Cambios sin enviar». Toasts: «Pedido enviado…», «Seguiste con los cambios sin enviar.», «Se descartaron los cambios sin enviar…».
- Teclado: Enter con la comparación abierta = «Hacer cambio» (no se toma si el foco está en un campo de texto o select). Esc = «Elegir otro», que ya existía.
- Verde: `var(--green,#25A864)`, el mismo de «Hacer el cambio» (clase `ep-btn-verde`).
- `tsc-src/js/mejoras-cambio.js`: `htmlPanel` ya no trae botones ni bloque `mc-actions`. Se quitó `_boton`. Las opciones `onVolver`/`onConfirmar`/`bloqueado` se aceptan pero no se usan.
- `tsc-src/css/mejoras-editor.css`: clase `ep-btn-verde` y estado `:disabled` para `.ep-btn`. Quedó sin uso `.mc-actions` / `.mc-btn-go` en `mejoras-cambio.css`; no lo borré.
- `tools/test-mejoras-cambio.js`: dos casos que exigían los botones dentro del panel se cambiaron por otros que comprueban que el panel no trae botones. Son 23 de 23.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
- No probado en navegador: queda para el sandbox.

## Deseleccionar al tocar fuera, pie sin «Cancelar», vista arriba tras «Hacer cambio»

- (1) Tocar fuera deselecciona (`tsc-src/js/mejoras-page.js`):
  - Cesped vacío de la cancha (lejos de cualquier punto): en `_formPointerDown` llama a `formacionCancelarArmado()`. Un arrastre solo empieza cerca de un punto, así que no hay conflicto.
  - Resto del modal (fondo, cabecera, tarjeta, espacios): listener de `pointerdown` en `document` que actúa solo si el toque cae dentro de `#ep-pitch-wrap`. Excluye la cancha, las filas de la banca (`.ep-form-subbtn`), el select de posición, las flechas ‹ ›, la ayuda (i), los botones del pie, la cruz y la ayuda abierta.
  - No actúa con la comparación cara a cara abierta (`FORM_CMP`).
- (2) Pie: sin «Cancelar». En reposo queda «Restablecer» + «Enviar pedido»; con selección a medias, «Restablecer» + «Enviar pedido» deshabilitado. La cruz sigue guardando el borrador (`closeFormationModal`).
- (3) La barra «Cambiar a X: elige quién entra» (y «Entra X: elige a quién reemplaza») queda solo con el texto. Se deselecciona tocando fuera o tocando de nuevo al mismo jugador.
- (4) Tras «Hacer cambio», el scroll de `.ep-modal` y `.ep-modal-body` vuelve a 0 (arriba, a la cancha).
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
- No probado en navegador: queda para el sandbox, sobre todo el arrastre con el dedo y el scroll al volver arriba.

## Intercambio entre dos titulares con comparación cara a cara

- `tsc-src/js/mejoras-page.js`, `formacionTocarTitular` (paso 3): con un titular marcado, tocar otro titular de la cancha que se puede intercambiar abre la comparación (`MEJORAS_CAMBIO.htmlPanel`, SALE a la izquierda y ENTRA a la derecha, mismo pie «Elegir otro» / «Hacer cambio»). El intercambio se aplica solo al confirmar.
- Nueva `_formCmpAbrirIntercambio(a, b)`: guarda `FORM_CMP = { slot: a, entra: id de b, prev, intercambio: b }`. «Elegir otro» vuelve a dejar marcado al primer titular. `mejCmpConfirmar` distingue el intercambio (`intercambio != null`) de la sustitución de banca, y revalida con `_formPuedeIntercambiar` antes de aplicar.
- Arquero: se mantiene la regla de siempre. Solo intercambian dos porteros o dos jugadores de campo; si no se puede, no abre comparación y muestra el aviso de siempre.
- Arrastre con el dedo: sin cambios. Un arrastre de punto no pasa por `formacionTocarTitular` y `_formPointerDown` no arranca arrastre si la comparación quedó abierta.
- Como el panel SALE/ENTRA muestra a los dos titulares, la etiqueta ENTRA aquí significa «el que pasa al lugar del otro», no un suplente.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
- No probado en navegador: queda para el sandbox.

## Comparación de dos titulares en modo neutro («PASA A»)

- `tsc-src/js/mejoras-cambio.js`, `htmlPanel`: nueva opción `opciones.modo = 'intercambio'` con `opciones.pasaA = { sale, entra }`.
  - Rótulos: «PASA A <sigla>» en cada lado (por ejemplo «PASA A DD»).
  - La sección recibe la clase `mc-cmp-neutral`.
  - Sin `pasaA`, el modo cae a SALE / ENTRA.
  - Por defecto (sin `modo`) el panel es igual que antes: SALE / ENTRA en rojo y verde.
- `tsc-src/css/mejoras-cambio.css`: `.mc-cmp-neutral` redefine `--mc-up`, `--mc-down` y `--mc-eq` en `var(--gold)`. Barras, números, etiquetas y la diferencia del promedio pasan a dorado sin tocar cada regla. El mayor de cada fila sigue resaltado con `mc-best`.
- `tsc-src/js/mejoras-page.js`, `_formRenderFicha`: si `FORM_CMP.intercambio` está puesto (dos titulares), pasa `modo: 'intercambio'` con las siglas de cada lugar: lo del que sale lleva la sigla del lugar del otro, y viceversa. El titular↔suplente no cambia.
- `tools/test-mejoras-cambio.js`: 3 casos nuevos (modo neutro con rótulos y mayor resaltado; por defecto igual que antes; modo sin `pasaA`). Total 26/26.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
- No probado en navegador: queda para el sandbox, sobre todo el color dorado en tema claro.

## Lista de titulares desplegable (orden de casilla)

- `tsc-src/js/mejoras-page.js`:
  - `_formRenderBancaYPanel` agrega, antes de «Banca», una sección «Titulares» desplegable. Es un botón con chevron SVG Lucide (`formacionToggleTitulares`). Cerrada por defecto y recordada en `localStorage` (`tsc_ep_form_titulares`).
  - Las 11 filas van en el orden de `FORM.draft`, que es el de `formacion.slots` (casilla 0..10). Cada fila muestra la casilla (1–11), el dorsal, el nombre y el chip con la sigla de la casilla que ocupa (`slot.pos`, o la de `pitchLabelFor`). Si la posición principal del jugador difiere, se muestra en gris al lado.
  - Tocar una fila llama a `formacionTocarTitularLista(i)`, que delega en `formacionTocarTitular(i)`: el mismo camino que el punto de la cancha. Así funcionan la selección, la deselección, el intercambio con comparación «Pasa a» y titular↔suplente. Con la comparación abierta no hace nada.
  - Resalte: `armado` (seleccionado), `ver` (ficha) y `puede`/`no` según lo que se pueda hacer con el jugador marcado, igual que en la banca.
  - Escape con `escHtml` / `escAttr`, `data-onclick` y sin emojis.
  - El botón «Titulares» queda excluido del toque fuera (`.ep-form-tog`), igual que las filas.
- `tsc-src/css/mejoras-editor.css`: estilos del botón plegable, filas de titular (columna de casilla) y sigla gris de la posición principal.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
- No probado en navegador: queda para el sandbox (plegado, recordado tras recargar, y que cada fila se comporte igual que su punto).

## Intercambio por arrastre: los jugadores cambian de casilla, no las coordenadas

Causa (reproducida en el sandbox con la sesión del presidente de prueba):
- Tocar dos puntos o dos filas de titulares ya intercambiaba bien los JUGADORES (`intercambiarTitulares`). La lista «Titulares» se reordenaba y la Tool escribía el mismo orden.
- El fallo era el ARRASTRE de un punto sobre el de otro titular. `moveFormationDotTo` movía las COORDENADAS (y la sigla) de la casilla arrastrada a la celda ocupada. El jugador no se movía: quedaban dos casillas en el mismo lugar y la lista seguía con Chiqui en la 4 y $Yunifantino en la 5, como describió Jimbo.

Arreglo (`tsc-src/js/mejoras-page.js`, `_formPointerDown` / `_formPointerMove` / `_formPointerFin`):
- Cada arrastre guarda la casilla de origen (`orig`).
- Si el punto llega a una casilla ocupada por otro titular (`_formIdxEnCelda`), no se mueve la casilla: se marca el destino.
- Al soltar sobre otro titular, la casilla arrastrada vuelve a su sitio y el intercambio pasa por el mismo camino que el toque: `_formCmpAbrirIntercambio` (comparación «Elegir otro» / «Hacer cambio») o, si no se puede, el aviso de siempre (arquero).
- Soltar en una casilla vacía sigue moviendo la casilla (cambio de la casilla, no del jugador).

Verificado en el sandbox (copia del worktree en otro puerto, sesión del presidente de prueba):
- Arrastrar «Michael Saylor» (casilla 4, DD) sobre «Kurosawa» (casilla 5, DI): abre la comparación, las coordenadas no cambian, y tras «Hacer cambio» la lista queda Kurosawa en la 4 (DD) y Michael en la 5 (DI).
- Tocar dos puntos o dos filas: mismo resultado.
- Arrastrar a una casilla vacía: mueve la casilla y no abre comparación.

Pedido y Tool: el pedido manda `formacion.slots` con el jugador de cada casilla (orden de juego). La Tool lo aplica con `ordenarTitulares` (orden del roster); las coordenadas se escriben por casilla. `tools/test-form-titular-swap.js` lo fija (orden de casillas, arquero fijo, dorsal con el jugador, y que ordenarBancaSwaps no toma titulares). Un swap titular↔titular no va en `bancaSwaps`: lo rechazaría (código `banca`) y se aplicaría dos veces.

Pendiente: la cruz y las flechas del teclado (`moveFormationDot`) todavía pueden llevar una casilla sobre otra. No lo cambié porque es un movimiento de casilla y no un intercambio; si Jimbo quiere, se puede tratar igual que el arrastre.

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Siglas: un solo vocabulario en la lista de titulares y la banca

Dónde nacen los dos vocabularios:
- Siglas de CASILLA (cancha, formación guardada y chip de la lista): `PITCH_POS_ZONAS`, `PITCH_POS_POR_BLOQUE` y `PITCH_POS_LINEA` en `tsc-src/js/mejoras-page.js`. Son PT, CT, DI, DD, CIZ, CDR, CCD, CC, MP, EI, ED, SD, DC.
- Posición PRINCIPAL del jugador (códigos de PES, en el perfil y la plantilla): `GK, CB, CWP, SB, WB, DMF, CMF, AMF, SMF, WG, SS, CF`. Se traducía con `CODIGO_POS` (`mejoras-page.js`, l.1447). Ahí nacía VOL, CAR, EX, LAT, MCD y LI, que no son de casilla. `POSITIONS` (mejoras-page) y `POSICIONES` (mejoras-cambio) usan los mismos códigos PES con sus nombres.

Tabla de equivalencias (`PES5_PLANTILLA.casillasDeJugador`, `siglaDeJugador`, `esCasillaEquivalente` en `pes5-plantilla.js`):

| Principal (PES) | Casilla del juego | Con lado I / D | Sin lado (A o nada) |
|---|---|---|---|
| GK | PT | PT | PT |
| CB, CWP (líbero) | CT | CT | CT |
| DMF | CCD | CCD | CCD |
| CMF | CC | CC | CC |
| AMF | MP | MP | MP |
| SS | SD | SD | SD |
| CF | DC | DC | DC |
| WB (lateral, LA) | DLI / DLD | DLI / DLD | LAT (genérica) |
| SB (carrilero, CA) | DI / DD | DI / DD | CAR (genérica) |
| SMF (volante) | CIZ / CDR | CIZ / CDR | VOL (genérica) |
| WG (extremo) | EI / ED | EI / ED | EX (genérica) |

Decisiones:
- Corrección de Jimbo: DI/DD es el desglose de CA (carrilero, SB); DLI/DLD es el de LA (lateral, WB). WB y SB ya no comparten casillas.
- Una posición SECUNDARIA marcada en el jugador (`positions[k] === true`, la misma regla del editor) también habilita sus casillas. Sin marcar, no.
- Un jugador de banda sin lado conocido se considera equivalente a las dos casillas de su banda. Así no hay avisos falsos.
- Sin lado, la sigla es la genérica del juego (VOL, CAR, EX, LAT). Las mismas siglas genéricas nunca aparecen en la cancha ni en el chip de casilla.
- El gris de «posición principal» en la lista de titulares aparece SOLO si la casilla no es equivalente. Keegan DC en SD sí se marca. Un WB en DI/DD o un SB en DLI/DLD sí se marca. Chiqui (CDR, VOL), Chino (CIZ, VOL) y Haru (CCD, MCD) no.

Qué cambió (`tsc-src/js/mejoras-page.js`):
- `_formFilaTitular`: el gris usa `siglaDeJugador` y se oculta si `esCasillaEquivalente`.
- Chip de banca y reservas (`_formRenderBancaYPanel`): `siglaDeJugador` en lugar de `CODIGO_POS`.
- Lista de plantel (`item()` del sidebar): mismo vocabulario.
- No se tocaron datos guardados ni lo que se escribe en el save.

Pendiente (sin cambiar, mismo vocabulario viejo): `CODIGO_POS` sigue en la tarjeta grande de la posición (`ep-posbig`, ~l.1735) y en la página «Posiciones» del editor (~l.4985). Son etiquetas de la posición principal y no de la formación.

Tests: `tools/test-siglas-casilla.js` (10 casos: principales sin lado, bandas con y sin lado, WB/SB separados DLI/DLD vs DI/DD, secundarias, equivalencias del caso de Jimbo, jugador fuera de casilla, principal desconocida, cobertura de la tabla).

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Tabla oficial de siglas del juego (fuente única)

Fuente: la tabla medida en la pantalla de posiciones de PES5 (FV28) en la 2.8 (`formacion-vivo.js`, `PPRINCIPAL_SIGLA`). Se trajo a dev sin tocar la 2.8.

| Código PES (interno, no cambia) | Sigla del juego |
|---|---|
| GK | PT |
| CB | CT |
| CWP (líbero) | LIB |
| SB (carrilero) | CA |
| WB (lateral) | LA |
| DMF | CCD |
| CMF | CC |
| AMF | MP |
| SMF (volante) | VOL |
| WG (extremo) | EX |
| SS | SD |
| CF | DC |

Qué cambió:
- `tsc-src/js/pes5-plantilla.js`: `SIGLA_JUEGO` (exportada) es la única tabla. `siglaDeJugador` usa el desglose de casilla solo para las bandas con lado conocido (WB I/D = DLI/DLD, SB = DI/DD, SMF = CIZ/CDR, WG = EI/ED). En los demás casos, y sin lado, muestra la sigla del juego (LA, CA, VOL, EX, LIB…).
- `tsc-src/js/mejoras-page.js`: `CODIGO_POS` es ahora `PES5_PLANTILLA.SIGLA_JUEGO`. La cancha, el chip de banca, el gris de titulares, el plantel y la tarjeta de posición usan la misma tabla. Los nombres largos (Carrilero, Lateral…) no cambian.
- `tsc-src/js/pes5-tool.js`: la columna «Posición natural» del plantel muestra la sigla del juego (`SIGLA_JUEGO[primaryPos]`) y el nombre completo queda en el tooltip. Los códigos internos y lo que se guarda o escribe no cambian. Los nombres de `POSITION_MAP` (p. ej. «Centrocampista defensivo (MCD)») se dejan porque son la clave con la que se lee el save; el MCD que aparece dentro es el nombre guardado, no una sigla mostrada.
- Tests: `tools/test-siglas-casilla.js` (11 casos), incluido un test que compara `SIGLA_JUEGO` con la tabla de la 2.8 palabra por palabra.

Pendiente / para cuando se una la 2.8 a dev:
- `formacion-vivo.js` (2.8) tiene su propia `PPRINCIPAL_SIGLA` con la misma tabla y un mapa inverso. Al unir, conviene que use `PES5_PLANTILLA.SIGLA_JUEGO` (hoy coincide, no hay conflicto de criterio). No se tocó la 2.8.
- `POSITION_MAP` (nombres de posición en el save) sigue con sus paréntesis antiguos (MCD, MC, SD, DC): cambiarlos rompería la lectura del save, así que se dejan.

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Ficha de estadísticas: posiciones en siglas del juego

- `tsc-src/js/mejoras-cambio.js`: los chips de POSICIONES (ficha y comparación) y la sigla del encabezado usan `_sigla()`, que lee `window.PES5_PLANTILLA.SIGLA_JUEGO`. Ejemplo: CB muestra «CT», SB «CA», WB «LA», SMF «VOL», CF «DC». Sin esa tabla cargada se muestra el código de PES (fallback). En `mejoras.html` `pes5-plantilla.js` carga antes que este archivo.
- `tools/test-mejoras-cambio.js`: el entorno de prueba carga `pes5-plantilla.js` y expone la tabla. Se ajustaron 3 casos que esperaban códigos de PES. Se agrega un caso que revisa las 12 posiciones en español. Total 27/27.
- `formacion-vivo` (2.8) usa el mismo componente (`MEJORAS_CAMBIO.htmlFicha`, `formacion-vivo.js` l.2142): al unir, verá las siglas nuevas sin cambios. No se tocó la 2.8. Anotado para la unión: en la 2.8 `PPRINCIPAL_SIGLA` (l.2266) coincide con `SIGLA_JUEGO`; conviene reemplazarla por la de `pes5-plantilla.js`.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Scroll y toques sobre la ficha ya no deseleccionan

Causa: el «tocar fuera» decidía al BAJAR el dedo (pointerdown) y no miraba si el gesto era un scroll. Un toque en la ficha, la tarjeta o la barra tras un scroll contaba como «fuera» y el jugador se deseleccionaba.

Arreglo (`tsc-src/js/mejoras-page.js`):
- La decisión se toma al SOLTAR (pointerup). Un gesto con más de 8 px de movimiento, o cancelado por el navegador (pointercancel, que es lo que pasa al empezar un scroll táctil), nunca deselecciona.
- Solo cuentan como «fuera» el fondo vacío del modal (overlay, contenedor o cuerpo, sin listas ni ficha dentro) y el césped de la cancha lejos de todo punto. La ficha, la tarjeta, la barra, las listas y los controles nunca deseleccionan.
- Tocar de nuevo al mismo jugador (punto o fila) deselecciona del todo: también quita la ficha (`verId`).
- Mouse y touch usan los mismos eventos de puntero, así que no hay click sintético que contar.

Verificado en el sandbox con eventos táctiles simulados (copia del worktree en otro puerto):
- Tocar un punto: selecciona.
- Scroll de 40 px sobre la ficha: sigue seleccionado.
- Toque sin mover dentro de la ficha: sigue seleccionado.
- Toque en la barra «elige quién entra» y arrastre en la tarjeta: siguen seleccionados.
- Tocar de nuevo el mismo punto: deselecciona (la ficha se cierra).
- Tocar el fondo del modal o el césped vacío: deselecciona.

No hay test de node para este gesto (la lógica está en el DOM del modal). Se verificó en el sandbox.

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Comparación cara a cara también dentro de la banca y reservas

- `tsc-src/js/mejoras-page.js`:
  - Un intercambio dentro de la banca (suplente↔suplente, reserva↔reserva, suplente↔reserva) abre la misma comparación con el pie «Elegir otro» / «Hacer cambio». Antes se aplicaba al tocar el segundo jugador. Nada se aplica sin «Hacer cambio».
  - `_formCmpAbrirBanca(a, b)` guarda `FORM_CMP.banca = [a, b]`. Tocar otro jugador de la banca mientras está abierta cambia solo el que se compara. «Elegir otro» deja marcado al primero.
  - Modo neutral dorado, porque ninguno entra al 11 ni sale. Rótulos con el destino: «PASA A BANCA (casilla N)» o «PASA A RESERVAS (casilla N)» (`_destinoEnBanca`, casilla = 12 + posición en la banca, según el grupo de la posición de destino).
  - Titular↔suplente y titular↔reserva no cambian: siguen con SALE/ENTRA rojo y verde, y la misma regla del arquero.
  - Al confirmar, `_formSwapBanca` reordena la banca y registra el par en `bancaPares`. Ese par viaja como `bancaSwaps` del pedido, igual que antes, y la Tool lo aplica con `ordenarBancaSwaps` (cualquier par dentro de la banca es válido).
- Tests: `tools/test-mejoras-cambio.js` (rótulos «PASA A BANCA / RESERVAS (casilla N)») y `tools/test-form-lote.js` (par banca↔reserva en `bancaSwaps` y líneas «Banca»).
- Verificado en el sandbox: suplente↔reserva abre la comparación neutra con los dos rótulos; «Hacer cambio» reordena la lista y el pie vuelve a «Restablecer / Enviar pedido».
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Línea «Puedes gastar hasta», descripciones que se cortan y punto elegido

- (1) Quitada la línea «Puedes gastar hasta X YC: te limita el tope de la temporada» (`#ep-disp`). Se quitaron el elemento, su CSS y el cálculo que solo servía para ella en `renderHero` (`topeJugador`, `disponible`). Las dos barras (bono y tope general) no cambian. El cálculo de tope del aviso de la Tool (`resumenAviso`) es otro bloque y no se tocó. No había tests que lo esperaran.
- (2) Descripciones de habilidades: la descripción sale en la línea fija de abajo (`#ep-hint`), y era la única que se cortaba (la lista y la tarjeta muestran solo el nombre).
  - Si el texto no cabe, se desplaza solo en ida y vuelta, con pausa al inicio y al final. Velocidad de 36 px/s aprox. y duración según el largo.
  - La distancia (`--marq-dist`) y la duración (`--marq-dur`) las calcula `_marqueeAjustar` al mostrar el texto y al cambiar el ancho (resize). La animación es solo CSS.
  - Si cabe, queda estática.
  - Con `prefers-reduced-motion`, el texto hace wrap en varias líneas y no se mueve.
  - Vale también para la línea de «Hacer principal» (posición secundaria).
- (3) Punto elegido: un punto queda «seleccionado» solo mientras el jugador está marcado (o con su ficha abierta). Al deseleccionar vuelve a su color habitual. La fila de la lista ya seguía la misma regla.
  - Parpadea como en la 2.8 (`fv-ind-blink`: 1 s, paso a paso, opacidad 1/0), copiado como `ep-sel-blink`.
  - Con `prefers-reduced-motion` no parpadea y queda con contorno dorado (como la 2.8).

Verificación:
- En el sandbox a 375 px, la descripción larga de una habilidad quedó con 520 px de desplazamiento y 18,4 s de duración; la animación corre.
- El parpadeo del punto se verificó solo en CSS (clase `sel-blink` → animación `ep-sel-blink` 1 s steps). No pude abrir el modal de formación en el sandbox: el equipo mostró «Formación no disponible» (sin formación publicada en el emulador en esta sesión). Hay que repetir la prueba de selección a 375 px cuando el sandbox tenga formación publicada.

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Fila de «Res. lesión»: mismos botones y anchos que las demás filas

Causa: la fila de lesiones (`renderRows`, página 2) tenía otra estructura. Valor, barra y botones iban directo dentro de la fila, sin `.ep-rmain` / `.ep-rnum` / `.ep-rstep` como las demás. Al cambiar C→B→A, el valor (una letra) cambiaba el flujo de la fila y los botones se corrían hacia el centro.

Arreglo:
- `tsc-src/js/mejoras-page.js`: la fila de lesiones usa la misma estructura que `numericRowHTML` (encabezado con nombre y costo, barra, valor en `.ep-rnum`, botones en `.ep-rstep`, con `aria-label`).
- El botón «−» queda deshabilitado al llegar al nivel original del jugador (como el resto de filas). En la Tool (admin) sigue bajando hasta C.
- `tsc-src/css/mejoras-editor.css`: `.ep-rnum` tiene ancho fijo de 84 px (antes `min-width` 52 px) y cifras tabulares. El valor no empuja los botones aunque cambie de C a A, ni aunque aparezca el valor viejo tachado.

Verificado en el sandbox (`getBoundingClientRect` de los botones):
- 375 px: lesiones y una fila numérica dan los mismos botones (254–298 / 304–348). Lesiones B→A→B: los botones quedan en 254–298 / 304–348 en los tres estados. El valor queda en 218–244.
- Escritorio: lesiones B→A→B: botones en 901–941 / 947–987 en los tres estados.
- Pie dominante y banda son botones de selección (sin +/−) y no cambian de ancho al tocarlos. Altura y edad no son editables en el editor, así que no hay fila para revisar.

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Cabecera de la tarjeta: sin nombre de equipo, etiqueta SUSCRIPTOR en altura fija

- `tsc-src/js/mejoras-page.js` (`renderCard`): se quitó el nombre del equipo de la línea de abajo de la tarjeta. La etiqueta SUSCRIPTOR (o REAL en fichajes reales, con la misma regla de la lista del plantel) pasó de la línea del nombre a la línea de abajo, en el lugar que ocupaba el equipo.
- `tsc-src/css/mejoras-editor.css`: la línea de la etiqueta tiene altura fija (20 px) y no envuelve. Sin etiqueta queda vacía con la misma altura, así que la cabecera no salta al pasar entre jugadores.
- Verificado en el sandbox (`getBoundingClientRect`), pasando con las flechas:
  - 375 px: suscriptor ($SergioJaude, $Yunifantino) y no suscriptor (Paul Sheaffer): cabecera 64 px, nombre 38 px y etiqueta 20 px en los tres.
  - Escritorio: no suscriptores (Paul Sheaffer, Michael Saylor, Kurosawa) y suscriptor ($Yunifantino): cabecera 64 px y etiqueta 20 px en todos.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Cabecera de Mejoras: BETA y el save en una sola fila

- `tsc-src/mejoras.html`: se quitó la tarjeta con el texto de BETA. La etiqueta BETA queda a la izquierda y el botón del save (`#mej-save-pub`) a la derecha, en una fila (`.mej-topbar`). El texto de la explicación pasó al `title` y al `aria-label` de la etiqueta (la etiqueta tiene `tabindex="0"` para verlo también con teclado).
- El comportamiento del save no cambió: sigue oculto sin sesión; con sesión muestra el botón «Save del dd/mm» o «Aún no hay save publicado». Su lógica está en `save-publicado.js`, que no se tocó.
- Verificado en el sandbox con `getBoundingClientRect`:
  - 375 px: la fila mide 30 px de alto, BETA en 10–68 px, el texto de estado en 230–365 px, sin desborde horizontal.
  - Escritorio (1024 px): fila de 36 px, BETA en 14–82 px, el estado en 875–1010 px, en la misma fila.
  - El sandbox no tiene un save publicado, así que el botón «Save del dd/mm» no se vio con datos reales. Solo cambió su contenedor.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Bono de «$»: ahora descuenta los pedidos pendientes (2.5.3 en producción)

Causa: `bonoRestanteDeJugador` (mejoras-page.js) llamaba `YUNACOINS_RULES.bonoRestanteJugador(APP.coinTx, [], …)` con la lista de pendientes VACÍA. Así, el bono de un «$» solo bajaba con lo que ya estaba en el libro `coins`; los pedidos pagados pendientes no contaban. Por eso el tope general bajaba bien (ese cálculo sí cuenta los pendientes) y la barra del bono no («queda 10.000 de 10.000»).

Qué cambió:
- `yunacoins-rules.js`: nueva función pura `bonoRestanteConPedidos(transacciones, pedidos, playerId, porJugador, esSuscriptor, opciones)`. Cuenta los pedidos de mejora pendientes del jugador (`registro`, `fromSub`). Ignora los que no son mejoras, los que no están pendientes y los de otro jugador. Con `opciones.reemplazado` no cuenta los pendientes de ese jugador (su pedido nuevo los reemplaza).
- `mejoras-page.js`: `bonoRestanteDeJugador(p, opts)` usa esa función con `APP.pendientes`. Con `{reemplazado: true}` en: el envío de un jugador, cada fila del carrito (`_repartoCarrito`, margen, `_cabeEnvioJugador`, topes del carrito). La barra del bono (jugador «$» abierto y total de bonos del equipo) muestra el bono «antes» con pendientes y, si el carrito trae ese jugador, la base «queda» sin su pendiente. Así no se cuenta dos veces.
- `pes5-tool.js`: `_bonoRestanteJugadorTool` también cuenta los pedidos pendientes del equipo para ese registro. El aplicador del lote (`pendientesFuera`) ya los descontaba y no cambió.

Doble gasto:
- Antes, un segundo pedido del mismo jugador ignoraba el bono ya reservado por el primero. Con el fix, el mismo caso reparte: pendiente 7.000 de bono + pedido nuevo de 5.000 → 3.000 de bono y 2.000 del general (test en `tools/test-bono-pendientes.js`).
- El carrito usaba el mismo bono sin pendientes; ahora `margenJugadorCarrito` y `cabeCarrito` también descuentan.
- El aplicador de la Tool recalcula el bono con los pendientes de OTROS pedidos, así que un pedido aplicado no debería haber sacado más bono del permitido. El exceso que el presidente veía en la pantalla iba a salir del general, con sus controles de tope y saldo.

Cómo detectar pedidos ya enviados que se pasaron (solo lectura, no escribe nada): en Firestore, colección `coins` con `reason` que empieza con «mejora PES5», agrupar por `pes5.playerId` y sumar `pes5.fromSub` por temporada y equipo. Si la suma de un jugador supera la cuota de bono del equipo (por defecto 10.000), ese jugador se pasó. Hacer lo mismo con los pedidos `pedidos_pes5` con `estado` `pendiente` o `aplicado` y su `fromSub`.

Pendiente: la lista `PEDIDOS_PENDIENTES` de la Tool solo se carga al abrir la pestaña Pedidos. Si el editor de la Tool se usa sin abrir esa pestaña, el bono que muestra no incluye pendientes (igual que antes).

Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos, incluido el nuevo `tools/test-bono-pendientes.js` (10 casos); `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Cabecera de la tarjeta: chips de posiciones en lugar del nombre largo

- `tsc-src/js/mejoras-cambio.js`: nueva `htmlChipsPosicionesPrincipal(jugador)`. Devuelve las píldoras (las mismas de la ficha «POSICIONES», con la sigla del juego) de TODAS las posiciones habilitadas: la principal primero, marcada con la estrella, y luego las secundarias.
- `tsc-src/js/mejoras-page.js` (`renderCard`): bajo el nombre, la línea muestra «#dorsal» y esos chips. El nombre largo de la posición (p. ej. «Centrocampista defensivo») ya no aparece. Si el jugador tiene una sola posición, muestra un solo chip.
- `tsc-src/css/mejoras-editor.css`: la línea del dorsal y los chips va en una sola fila sin cambiar su altura (24 px). Si no caben, se desplazan en horizontal, sin scrollbar, y la etiqueta SUSCRIPTOR/REAL queda fija a la derecha. Decidí esto en lugar de «+N» para no ocultar posiciones.
- Verificado en el sandbox con `getBoundingClientRect`:
  - 375 px: cabecera 64 px y línea de etiqueta 24 px con 1 chip (PT, CT) y con 2 chips (CT CA, CA MP, CCD CT). Sin desborde.
  - Escritorio: cabecera 64 px y línea 24 px con 1, 2, 4 y 5 chips (VOL MP LA CCD CA).
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Pedidos en una sola entrada, y racha reciente del perfil

- Pedidos (`tsc-src/js/mejoras-page.js`):
  - Se quitó el bloque grande «En revisión» de la portada (`#ep-pend`). La tarjeta «Pedidos» es la única entrada: muestra el contador, el total («N en revisión · X YC», en una línea) y el estado «Esperando publicación» si Luis aplicó y aún no publicó.
  - Un punto (`#ep-pedidos-dot`) en la tarjeta indica que hay cambios sin enviar (carrito o formación en borrador).
  - Dentro de la vista de pedidos (la que abría «Ver»), arriba: el aviso de bloqueo, los cambios sin enviar del carrito con su botón «Enviar pedido» (`commitCarrito`) y la formación sin enviar con su botón (`enviarFormacionBorrador`).
  - Lo que ya estaba en la vista no cambió: pestañas en revisión, aplicados y rechazados (con el motivo), detalle de cada pedido, «Cancelar pedido» en los pendientes, y los cobros de la temporada.
  - Editar un pedido no aprobado no existe como acción en la vista; el bloque grande tampoco lo tenía. Para cambiarlo se vuelve al jugador en el editor y se envía de nuevo (el pedido nuevo reemplaza al pendiente).
  - El aviso «Cambios sin enviar» de la portada (`#ep-form-pend`) se dejó, porque es el botón para enviar la formación. Si se quiere una sola entrada también ahí, falta decidirlo.
- Racha «Forma reciente» (`tsc-src/js/profile.js`):
  - Causa revisada: no es CSS. En el sandbox, a 375 px los 5 chips caben (241–357 px), con y sin scroll. El render tampoco corta por ancho.
  - La consulta toma los partidos de la temporada con goles y los ordena por la fecha programada. Si un partido se jugó después de su fecha (reprogramado), puede quedar fuera de los últimos 5, que es lo que describe Jimbo.
  - Cambio: el orden pasa a ser la hora real del resultado (`playedAt`), con la fecha programada como respaldo. En el sandbox ningún equipo cambia sus últimos 5 con este orden (los datos de prueba no reproducen el caso de Jimbo), así que el efecto en producción no está verificado.
  - Para confirmar la causa en producción (solo lectura): buscar el último partido del club en `matches` con `goalsA`/`goalsB` y comparar su `scheduledDate` con su `playedAt`. Si el partido de la victoria no tiene goles guardados, o está en otra temporada, la racha tampoco lo puede mostrar.
- Verificado en el sandbox:
  - La tarjeta Pedidos muestra «1 en revisión · 300 YC», el bloque grande no existe, y la vista abre con sus pestañas y pedidos (375 px).
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.

## Portada sin barras de cambios sin enviar

- Quitados de la portada: la barra «Cambios sin enviar» con «Enviar pedido» (`#ep-form-pend`, debajo de Formación y Pedidos) y el bloque «Cambios en espera» con «Descartar» y «Revisar todo» (`#ep-cart-panel`).
- La única señal en la portada es el punto amarillo de la tarjeta Pedidos (`#ep-pedidos-dot`), que aparece si hay carrito o formación sin enviar. La tarjeta Formación sigue diciendo «Sin enviar».
- Dentro de la vista de Pedidos (`_accionesPedidosHTML`), arriba:
  - Carrito sin enviar: resumen (jugador y cambios, o cantidad de jugadores y total), «Descartar» (`descartarCarrito`) y «Enviar pedido», que cierra la vista y abre la revisión del carrito (`_revisarCarritoDesdePedidos` → `openReviewAll`). La revisión sigue siendo el paso de confirmación («Enviar todo» y «Servir editando»).
  - Formación sin enviar: su botón «Enviar pedido» (`enviarFormacionBorrador`).
  - Aviso de bloqueo de Luis, si aplica.
- No se perdió ninguna acción: «Descartar», «Revisar» y el envío siguen en un solo lugar (la vista de Pedidos).
- Verificado en el sandbox a 375 px con un carrito cargado (un jugador, un cambio): la portada no tiene barras ni bloques, el punto aparece en Pedidos, y la vista muestra «Descartar» y «Enviar pedido». «Enviar pedido» abre la revisión del carrito.
- Quitado también el bloque «Cambios en espera» (`#ep-cart-panel`, con «Descartar» y «Revisar todo») y su renderer `renderCarritoPanel`. «Descartar» y la revisión viven en la vista de Pedidos.
- Checks: tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos; `audit-wiring` rotos 0 y IDs 3 (`MS-2.3-cableado.md` restaurado); `build-web` OK; `smoke-parity` PARIDAD OK; `csp --check` OK.
