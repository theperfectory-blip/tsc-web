# LLAVE · Formación en vivo oculta detrás de probadores

Fecha: 2026-12-15 · rama `feat/formacion-vivo`

## Resultado

La llave está integrada en reglas y cliente. `config/fv_probadores` reconoce un máximo de 20 UID; solo un admin puede crear o editar el documento y solo un UID incluido puede leerlo. Si el documento no existe o la lectura falla, el cliente mantiene `window.FV_PROBADOR = false` sin mostrar errores.

La UI selecciona el camino de `origin/main` para cuentas sin llave y las vistas nuevas para probadores. El flag se vuelve a validar al iniciar sesión y al cambiar de cuenta; los accesos directos a Formación en vivo y los handlers de la Tool también se bloquean. El código nuevo sigue viajando en el bundle; la llave controla que se renderice o se pueda usar.

## Acceso verificado

| Pantalla o dato | Probador | No probador |
|---|---|---|
| `/mejoras` | Formación nueva, rediseño y pedidos con táctica | Módulos y CSS restaurados desde `origin/main`; pedido clásico sin `tactica` |
| Tool PES5 | Pestaña En vivo, pedidos en vivo y publicación de `vivo_estado` | Variante de `origin/main`, sin En vivo ni publicación |
| Deep link y handlers | Permitidos tras validar el UID | Rechazados sin mostrar texto nuevo |
| `config/fv_probadores` | Lectura solo si está listado | Permiso denegado |
| `pedidos_vivo` / `vivo_estado` | Lectura, creación y actualización según validaciones existentes | Lectura/escritura denegadas |
| `pedidos_pes5` | Reglas de `origin/main`; pedidos clásicos | Reglas de `origin/main`; pedidos clásicos |
| `pedidos_fv` | Acceso solo con llave y validaciones de formación/táctica | Lectura y escrituras denegadas |

Capturas del sandbox:

- [Presidente sin llave: Formación de main](presidente_main.png)
- [Presidente añadido a probadores: sección Estrategia](presidente_probador.png)
- [Admin no probador: Tool sin pestaña En vivo](admin_no_probador_tool.png)
- [Admin probador: Tool con pestaña En vivo](admin_probador_tool.png)

En el sandbox se verificó la selección visual por rol y las reglas de lectura/escritura en los proyectos aislados del emulador. El flujo operativo completo debe repetirse en producción con Jimbo desde su teléfono y el Chrome admin conectado al puente, esperando su indicación antes de «Enviar al juego».

## LLAVE2 · separación de pedidos con táctica

Fecha: 2026-12-15 · resultado: fuga cerrada en reglas y cliente. Este bloque actualiza y reemplaza la limitación de consultas anotada en LLAVE1: `pedidos_pes5` vuelve al bloque exacto de `origin/main`; los pedidos del rediseño se guardan en `pedidos_fv`, cuya lectura y todas las escrituras requieren `esProbadorFV()`. No se consulta `pedidos_fv` desde la variante `main`.

### Acceso final por colección

| Colección/dato | Probador | No probador |
|---|---|---|
| `pedidos_pes5` | Lecturas propias con `where uid == uid`; el admin conserva sus consultas amplias. Solo pedidos clásicos permitidos por la allowlist de `main`. | Mismo acceso y reglas que `origin/main`; nunca contiene `tactica`. Admin y presidentes mantienen su listado habitual. |
| `pedidos_fv` | Consulta propia con `where uid == uid`; el admin probador lista la colección junto con `pedidos_pes5`. Crear formación con allowlist y validaciones de `tactica`, cancelar el propio pendiente; admin probador puede aplicar/rechazar/borrar según reglas. | Consulta amplia denegada; lecturas directas y escrituras también denegadas. El cliente `main` no emite lecturas a esta colección. |
| `pedidos_vivo` | Acceso según validaciones existentes; las lecturas del presidente incluyen `where uid == uid`. | Lecturas y escrituras denegadas. |
| `vivo_estado` | Lectura y publicación según reglas existentes; los listeners globales solo se usan donde la regla permite lectura. | Lecturas y escrituras denegadas. |
| `config/fv_probadores` | Solo un UID listado puede leer; admin puede crear/actualizar con allowlist de UID. | Lectura denegada; no hay escritura para no admin. |

### Pedidos pendientes entre colecciones

La formación cuesta cero YuNaCoins, así que no reserva ni descuenta saldo. Al enviar una formación nueva, el cliente probador vuelve a leer los pedidos propios pendientes en ambas colecciones y los cancela en un único batch en su colección de origen antes de crear el nuevo documento en `pedidos_fv`. La Tool probadora combina ambas colecciones, conserva `_coleccion` en cada pedido y aplica o rechaza usando la referencia de su colección; un admin sin llave y todo presidente siguen consultando solo `pedidos_pes5`.

En el sandbox se completó este reemplazo: el presidente de prueba sin llave envió una formación clásica en `pedidos_pes5`; el admin probador la vio en Pedidos. Al agregar el UID de ese presidente a la configuración de prueba, envió una formación nueva con `tactica` a `pedidos_fv`: el documento anterior quedó `cancelado` y el nuevo `pendiente`. El admin abrió la misma Tool, vio el pedido de `pedidos_fv` y lo rechazó desde la interfaz con motivo; terminó `rechazado`. No se abrió ni modificó el juego/save y no se aplicó el pedido.

Capturas del flujo sandbox (`localhost:3001`, servido desde `sandbox/dist`; servicios existentes sin reiniciar):

- [Presidente sin llave: formulario clásico enviado](llave2_presidente_main_pedido.png)
- [Admin probador: pedido clásico visible en Tool](llave2_admin_main_pedido.png)
- [Presidente con llave: formación nueva lista para enviar](llave2_presidente_fv_previo.png)
- [Presidente con llave: formación nueva enviada](llave2_presidente_fv_pedido.png)
- [Admin probador: formación en `pedidos_fv` visible](llave2_admin_fv_pedido.png)
- [Tool: motivo de rechazo](llave2_admin_fv_rechazo.png)
- [Tool: pedido rechazado](llave2_admin_fv_rechazado.png)

### Verificaciones LLAVE2

- `npm run test:rules`, con proyecto demo aislado y Firestore en `:8180`: `rules-teams.js` 33/33; `rules-suite.js` 491/491; `rules-pes5.js` 117/117; `rules-fv-key.js` 50/50. La prueba explícita confirma que la consulta amplia de `pedidos_pes5` como admin no probador funciona y no devuelve documentos con `tactica`; la consulta amplia no probadora a `pedidos_fv` se deniega y la consulta propia del probador con `where uid` funciona. El emulador sandbox existente (`:8080`) no se reinició ni se borraron sus datos.
- Los 81 `tools/test-*.js` aplicables pasaron; se excluyó `test-jugador-completo.js` según el encargo. También pasaron `tools/test-llave-fv.js`, `node scripts/audit-wiring.mjs` (0 rotos), `node scripts/csp.mjs --check`, `node scripts/build-web.mjs` y `node scripts/smoke-parity.mjs` (45 scripts de fuente, 14 bundles, 0 errores de carga). Tras `audit-wiring` se restauró `docs/reportes/MS-2.3-cableado.md`.
- `tsc-src` se sincronizó con `sandbox/site` y se reconstruyó `sandbox/dist`, el destino que sirve el proceso activo en `:3001`.

Caso de base documentado aparte: en la ejecución histórica aislada de `origin/main`, `H-42: renombrar + anterior + los previos (2.º)` esperaba 200 y dio 403 (32/33), sin relación con LLAVE. La ejecución integral actual de `rules-teams.js` dio 33/33; no reprodujo H-42.

### Orden de despliegue

1. Revisar y desplegar manualmente las reglas: `firebase deploy --only firestore:rules`. Las reglas se publican antes de habilitar usuarios; no se desplegaron en este encargo.
2. En Firebase Auth de producción, obtener el UID real de Jimbo y, con sesión admin, crear `config/fv_probadores` con `{ "uids": ["<UID real de Jimbo>"] }`. No copiar el UID del emulador. Verificar que Jimbo puede leer la llave y que una cuenta fuera de la lista recibe permiso denegado.
3. Mergear la rama; el flujo de Hosting construirá y publicará la web desde `main`.

No se publicaron reglas ni Hosting, ni se hizo merge, commit o push.

## Verificaciones ejecutadas en LLAVE1 (históricas)

Estos resultados corresponden a LLAVE1 y quedan supersedidos donde LLAVE2 los actualiza. Los conteos vigentes y la verificación de que la fuga está cerrada están en «Verificaciones LLAVE2» arriba.

- `tools/test-*.js`, excepto `test-jugador-completo.js`: correctos; `tools/test-llave-fv.js`: correcto.
- `pytest tools/pes5`: 168 pasaron.
- Reglas en proyectos aislados del emulador existente: `rules-fv-key.js` 36/36, `rules-suite.js` 491/491, `rules-pes5.js` 126/126; `rules-teams.js` 32/33 con el fallo de base descrito arriba. No se reinició el emulador ni se borraron sus datos.
- `node scripts/audit-wiring.mjs`: 0 rotos, 0 fuera de gramática; se restauró `docs/reportes/MS-2.3-cableado.md` tras el informe automático.
- `node scripts/csp.mjs --check`: correcto.
- `node scripts/build-web.mjs` y `node scripts/smoke-parity.mjs`: paridad correcta (45 scripts fuente, 14 bundles, 0 errores de carga).
- Sandbox: `tsc-src` sincronizado en `sandbox/site`; se verificó presidente no probador, presidente probador y admin probador/no probador en `localhost:3001`. El servidor existente no se reinició.

## Despliegue de 2.7 en LLAVE1 (histórico)

Este orden anterior queda supersedido por «Orden de despliegue» en LLAVE2. La limitación de consultas que impedía desplegar quedó resuelta al restaurar el bloque de `pedidos_pes5` de `origin/main` y aislar las formaciones con táctica en `pedidos_fv`.

1. Publicar manualmente las reglas revisadas (`firebase deploy --only firestore:rules`). No desplegar hasta resolver o aceptar expresamente la limitación de consulta de `pedidos_pes5`.
2. En producción, identificar el UID real de Jimbo en Firebase Auth y crear `config/fv_probadores` con `{ "uids": ["<UID real de Jimbo>"] }` usando una sesión admin. No reutilizar UID de emulador ni agregar a Luis. Confirmar que Jimbo puede leer el documento y que una cuenta fuera de la lista recibe permiso denegado.
3. Mergear la rama y desplegar Hosting mediante el flujo previsto. La secuencia deja las reglas activas y la lista creada antes de que la nueva web llegue a producción.

No se desplegaron reglas ni hosting, ni se hizo merge/commit/push.

## Estado de PES5 (verificación final intentada)

La petición inicial a `GET /estado` confirmó `momento=previa`, `puedeEscribir=true`, `partidoEmpezado=0`; `GET /leer?lado=ambos` confirmó el amistoso MALVINAS JUNIORS CA–GUARANI AF. Captura: [previa inicial](juego_00_previa_malvinas.png).

La sesión de escritorio no aceptó entradas de navegación por teclado ni clics generados desde el proceso de automatización, así que no se pudo salir del partido y montar FK TUPADRE–GUARANI AF. El juego quedó sin iniciar y sin escrituras por el puente (`/aplicar` no fue invocado). Capturas de los intentos de navegación: [Escape](juego_01_despues_escape.png), [retroceso](juego_02_despues_backspace.png), [flecha](juego_03_down.png), [clic](juego_04_mouse.png) y [entrada por scan code](juego_05_scan_down.png). El estado final verificado permanece en previa del amistoso original; este paso queda pendiente de una sesión que acepte mando 1.

