# FV54B — La selección de intercambio usa el parpadeo normal dorado

Worktree `D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo`, rama `feat/formacion-vivo`, desde `50654a9` (FV54). Sin commit ni push. Los cambios están en `tsc-src/js/formacion-vivo.js`, `tsc-src/css/formacion-vivo.css` y las aserciones mínimas de cuatro tests que comprobaban el estilo naranja que esta tarea elimina. No se tocó el juego, el puente, los emuladores ni el servidor de 3001. `sandbox/site` se sincronizó desde `tsc-src` y `sandbox/dist` se reconstruyó con `node scripts/build-web.mjs --src=sandbox/site --dest=sandbox/dist`.

## Cambio

- **Elegidos con la selección normal, sin naranja.** En todos los flujos —«Cambiar o intercambiar» (`D.modoCambio`), modo «Intercambiar» (`D.modoIntercambio`), comparación (`D.cmp` de intercambio y de cambio) y banca/reserva (`D.banca`)— los jugadores elegidos llevan exactamente las clases de la selección normal:
  - Punto de la cancha: `me sel-vivo` (mismo punto dorado y misma animación `fv-ind-blink`); el chip de condición elegido recibe `sel-vivo` como en la selección normal.
  - Fila del plantel: `armado sel-vivo` (mismo fondo y borde dorados y el mismo parpadeo); `aria-pressed="true"` sale de la misma marca `armado`.
- **Comparación con dos elegidos.** `D.cmp` de intercambio marca los dos titulares (`a` y `b`) con `me sel-vivo` en la cancha y `armado sel-vivo` en la lista. `D.cmp` de cambio marca el titular (`casilla`) y el que entra (`entra`) con la misma selección; en la cancha el titular es `me sel-vivo` y en la lista las dos filas son `armado sel-vivo`.
- **Sin resalte en los demás.** Se eliminaron por completo las clases `fv-intercambio-sel` y `fv-intercambio-destino` del JS y del CSS (y sus reglas de `prefers-reduced-motion`). Los otros titulares, suplentes y reservas quedan con su aspecto normal, sin borde ni animación extra.
- **Punto seleccionado dorado en toda la formación.** El punto con `me` heredaba el naranja `#f07b28` del editor (`mejoras-editor.css`). Para que el elegido se vea igual que la selección normal y en dorado/amarillo en todos los flujos, `formacion-vivo.css` define `.fv-root .ep-pitch-dot.me` (y `.gk.me`) con `background:var(--fv-oro-activo)` (#E2B54A), halo dorado y dorsal oscuro; así la selección normal y la de intercambio comparten el mismo aspecto y no queda naranja.
- **Sin cambios de comportamiento.** Quién puede tocarse, las reglas de arquero, la cola, Deshacer/Confirmar, el modo de comparación y la navegación no se modificaron; solo cambia el aspecto.
- **Regresión FV54 conservada.** `@keyframes fv-ind-blink` sigue con `opacity:1` / `.45` (nunca `0`). Con `prefers-reduced-motion: reduce`, `.sel-vivo` de fila y punto mantiene `animation:none` y el resalte estático `outline:3px solid var(--gold)` (dorado, sin naranja).

## Archivos y líneas

- `tsc-src/js/formacion-vivo.js`
  - `1836-1851`: `claseFichaPrevia` marca con `me sel-vivo` al elegido de intercambio/cambio/comparación (ambos en `D.cmp`); ya no agrega `fv-intercambio-sel` ni `fv-intercambio-destino`.
  - `1892-1930`: `puntosCanchaHTML` calcula `esSwap` con `modoIntercambio`, `modoCambio`, `D.cmp` de intercambio (`a` y `b`) o de cambio (`casilla`) y reutiliza `yo ? 'me sel-vivo'`; el chip de condición sigue `sel-vivo`; se quitó `marcaSwap` y el resalte de destinos, también en solo lectura.
  - `3315-3333`: `filaHTML` amplía `armado` a `bancaSel`, `swapSelTit` (modo/cambio/comparación, ambos del par) y `swapSelBanca` (`D.cmp` de cambio, `entra`); la clase de la fila quita las dos clases naranjas.
- `tsc-src/css/formacion-vivo.css`
  - `788-802`: `@keyframes fv-ind-blink` intacto (1 / .45); regla nueva `.fv-root .ep-pitch-dot.me` / `.gk.me` con dorado `--fv-oro-activo`, halo dorado y dorsal oscuro; se eliminan las reglas de `.fv-intercambio-sel` y `.fv-intercambio-destino`; queda la regla FV22 de `.sel-vivo`.
  - `1128-1132`: bloque `prefers-reduced-motion`: se mantiene el resalte estático dorado de `.sel-vivo` y se quitan las reglas naranjas de `fv-intercambio-sel`.

## Pruebas

- Todos los `tools/test-*.js` excepto `test-jugador-completo.js`: **98/98 OK**.
- `node scripts/csp.mjs --check`: **OK** (2 headers).
- `node scripts/build-web.mjs`: **OK** (7 CSS → 1, 44 JS → 13).
- `node scripts/smoke-parity.mjs`: **PARIDAD: OK** (45 scripts en fuente, 14 en dist, 1089 globales, 0 errores de carga).
- No se crearon archivos de prueba nuevos. Se actualizaron únicamente aserciones que comprobaban el naranja o los destinos que esta tarea elimina explícitamente:
  - `tools/test-r3-lista.js:55-58, 204`: la fila seleccionada usa `.sel-vivo` (mismo parpadeo normal) y no existen clases `fv-intercambio-sel`/`fv-intercambio-destino`.
  - `tools/test-fv53.js:183-184`: `claseFichaPrevia` no usa clases naranjas y mantiene `me sel-vivo`.
  - `tools/test-fv53b1.js:165-176, 240-241, 442-443, 507-510`: el origen mantiene `armado sel-vivo`; los destinos quedan sin resalte ni marca de elegido; el CSS ya no tiene las clases naranjas y conserva el resalte estático dorado con movimiento reducido.
  - `tools/test-fv52.js:280-298, 901-902`: en la comparación los dos elegidos usan `me sel-vivo`; sin clases naranjas; el CSS usa la animación normal y el resalte dorado reducido.
- `python -B -m pytest tools/pes5 -q -p no:cacheprovider` no se corrió en esta tarea porque no se tocó `tools/pes5`; el encargo solo lista los `tools/test-*.js`, CSP, build y paridad (y así se verificó).

## Verificación en el sandbox (Playwright)

Sandbox en `http://localhost:3001/?emu=1`, sin reiniciar servicios, con el puente interceptado por fixtures (solo lecturas al puente; sin escrituras al juego ni al puente real). Sesiones: **admin vivo** (`admin@emu.test`) y **presidente por defecto** (`president@emu.test`), en **1440×900**. Consola y errores de página: `[]`. Capturas: **12** en `docs/reportes/FV54B/`; medidas en `docs/reportes/FV54B/medidas.json` y registro de red en `docs/reportes/FV54B/network-log.json`.

Comprobado en las dos sesiones:

- **«Cambiar o intercambiar»:** 1 fila y 1 punto elegidos (`armado sel-vivo` / `me sel-vivo`), animación `fv-ind-blink`, punto `rgb(226,181,74)` (dorado) y fila con fondo/borde dorados; 31 filas y 10 puntos restantes sin resalte (`outline: none`), 0 clases `fv-intercambio-*`, 0 elementos con naranja de intercambio (`rgb(240,123,40)` / `rgb(255,138,61)`).
- **Modo «Intercambiar»:** 1 punto elegido con `me sel-vivo` y `fv-ind-blink`, 10 puntos sin resalte; en la **comparación** (`D.cmp` intercambio) 2 puntos elegidos con `me sel-vivo` y `fv-ind-blink` (ambos dorados), 9 puntos sin resalte.
- **Banca y reserva:** 1 fila elegida (`armado sel-vivo`, `fv-ind-blink`), 0 puntos elegidos, 31 filas y 11 puntos sin resalte.
- **Comparación de cambio (`D.cmp` cambio):** 2 filas elegidas (`armado sel-vivo`, titular y banca) y 1 punto elegido (`me sel-vivo`, el titular); el resto sin resalte.
- **Ningún elemento queda invisible:** todas las filas y puntos con `opacity >= 0.2`, `visibility` visible y `display` distinto de `none`; los keyframes de `fv-ind-blink` alternan `opacity:1` y `.45`, sin `opacity:0`.
- **Movimiento reducido (presidente, contexto `reducedMotion: 'reduce'`):** elegidos con `animation: none` y `outline: 3px solid rgb(201,168,76)` (dorado), sin naranja; destinos sin outline.

Capturas (admin vivo y presidente por defecto, 1440×900):

- `{admin_vivo,pres_defecto}_1440_cambio_seleccion.png`
- `{admin_vivo,pres_defecto}_1440_intercambiar_campo.png`
- `{admin_vivo,pres_defecto}_1440_intercambiar_par.png`
- `{admin_vivo,pres_defecto}_1440_banca_seleccion.png`
- `{admin_vivo,pres_defecto}_1440_reserva_seleccion.png`
- `{admin_vivo,pres_defecto}_1440_comparacion_cambio.png`

LISTO FV54B: la selección de intercambio, cambio, comparación y banca usa el mismo punto y fila dorados con parpadeo normal (`me sel-vivo` / `armado sel-vivo`), sin resalte naranja en los destinos; 98/98 tests, CSP, build, paridad, sandbox y 12 capturas Playwright OK.
