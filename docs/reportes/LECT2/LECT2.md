# LECT2 · Bajar lecturas y escrituras de Firestore

Fecha: 2026-12-16. Rama `feat/formacion-vivo` (worktree
`formacion-vivo`). Alcance: sandbox (emuladores `:8080` / `:9099`), build y
pruebas locales. No se hizo commit, push, deploy ni se publicaron reglas.

## Resumen

- **Mejoras del presidente (frío): 626 → 199 lecturas (−427, −68 %).** La
  colección `coins` completa (474 documentos) pasa a una consulta por `teamId`
  + `season` (46 lecturas en la misma copia del sandbox).
- **Formación abierta y cerrada 3 veces por el presidente: 9 → 2 lecturas
  (−78 %).** Ya no se lee la colección `pes5_plantillas` entera: solo el
  documento propio y el del rival, y se reutilizan al reabrir.
- **Formación en vivo, 10 minutos de partido: 96 → 38 escrituras del admin y
  96 → 38 lecturas del presidente (−60 %).** El latido pasa de 5 s a 15 s y
  los cambios siguen saliendo con el mínimo de 2 s.
- **Formación sin partido, 5 minutos: 48 → 1 escritura y lectura.** Sin
  partido no hay latido: se publica una vez `fase: 'sin-partido'`.
- **Al cerrar de forma normal se publica una vez `fase: 'desconectado'`**, y
  el presidente ve «Luis se desconectó» al instante en lugar de esperar 45 s.
- **El botón «Estrategia» de Mejoras** hace dos lecturas puntuales (`get`) al
  cargar y al pulsar; el `onSnapshot` vive solo mientras Formación está
  abierta y se corta al cerrarla.
- **La Tool** guarda en memoria `users`, `pes5_perfiles`, `pes5_plantillas` y
  `teams`, comparte la caché de plantillas con Formación en vivo y agrega el
  botón «Actualizar datos» (ícono Lucide `refresh-cw`). Los arreglos 1 y 2 se
  aplicaron también a las copias `*-main.js`.

## 1. Antes y después por pantalla

Método: `scripts/emu-probe.mjs` + `_probe.js` inyectado en
`localhost:3001/probe` y en una copia de medición de `mejoras.html`
(`mejoras-probe`, generada en `sandbox/site` y `sandbox/dist`, no en
`tsc-src`). Cada número es una visita fría o incremento medido con
`window.__PROBE__.report()` (`reset()` antes, `report()` después).

Escenario del sandbox: copia de producción con 2 temporadas, 69 equipos,
474 `coins`, 39 palmarés, 2 `pes5_plantillas`, 2 `pes5_perfiles`, 2 `users`
(admin y presidente de prueba), T3 archivada y T1 activa sin competiciones.
Los datos de `pes5_*` y `users` son el fixture mínimo disponible en el
sandbox; no corresponden a los 38 equipos de la proyección.

| Pantalla / acción | Antes | Después | Diferencia | Detalle |
|---|---:|---:|---:|---|
| Presidente · cargar Mejoras (frío) | 626 | 199 | −427 (−68 %) | `coins` 474 → 46; `pes5_plantillas/1` 3 → 4 por la lectura puntual del botón; resto del arranque público sin cambios |
| Presidente · abrir/cerrar Formación 3 veces (incremento) | 9 | 2 | −7 (−78 %) | `pes5_plantillas` completa 6 + doc propio 3 → solo `vivo_estado/actual` 2; `pes5_plantillas` 0 |
| Presidente · 3 aperturas de Formación con caché | — | 0 lecturas de plantillas | — | reutiliza los documentos ya cargados en la misma página |
| Admin · abrir Tool PES5 (incremento tras el arranque) | 9 | 9 | 0 en el fixture | `users` 2, `pes5_config` varios; la memoria evita releer al reabrir (ver pruebas) |
| Admin · cerrar y volver a abrir Tool | 3 | 3 | 0 en el fixture | `pes5_config/pausa` y `pes5_config/save` son lecturas puntuales fuera de la caché; `users` no se vuelve a pedir |
| Admin · cargar save en la Tool | 2 | 2 | 0 | sigue leyendo las 2 plantillas publicadas una vez para revisar desactualizadas |
| Admin · abrir Formación tras la Tool | 2 | 0 | −2 (−100 %) | reutiliza la caché de `pes5_plantillas` que dejó la Tool |
| Admin · Tool con save y botón «Actualizar datos» | — | — | — | botón presente en ambas versiones; fuerza la recarga de equipos, usuarios, perfiles y plantillas (cubierto por `tools/test-lect2-lecturas.js`) |

Las copias `mejoras-page-main.js` y `pes5-tool-main.js` tienen los mismos
cambios de `coins` y de memoria de la Tool (no cargan Formación en vivo ni
tienen los arreglos del punto 3, por diseño). Se verificaron por pruebas de
comportamiento y de fuente.

### 1.1 `coins` y tipos de datos

Se revisó `sandbox/backup.json`: los 474 documentos de `coins` tienen
`teamId` y `season` enteros (`int`); no hay mezcla de número y texto en la
copia real. Igual, `dbQuery(store, condiciones)` normaliza un texto numérico
a número para consultar y compara las filas archivadas con la misma
normalización, sin reescribir documentos.

`dbQuery` hace `where(campo, '==', valor)` con `source: 'server'`, suma las
filas de `data/temporadas/*.json` que cumplen las condiciones (ganando el
archivo si se repite el id, igual que `dbGetAll`), no abre el espejo de la
colección y lanza si no hay conexión (nunca devuelve una caché vacía como
dato). Las consultas `coins` usadas son `{ teamId, season }` más filtro local
de `reason`; en el emulador no requirió índice compuesto y no se modificó
`firebase/firestore.indexes.json`.

## 2. Formación en vivo: escrituras y lecturas por hora

Medición con el puente interceptado por fixtures locales (sin el juego):
el admin tiene la Tool en la pestaña «En vivo» publicando en
`vivo_estado/actual`, y un presidente tiene Formación abierta escuchando el
documento con `onSnapshot`. Para cubrir 10 y 5 minutos sin esperar 15
minutos reales se aceleraron los temporizadores de la página 10 veces
(reloj simulado); las escrituras y las lecturas del documento se contaron
con la sonda y un contador sobre `DocumentReference.set`.

| Escenario | Ventana | Admin · escrituras | Admin · escrituras/h | Presidente · lecturas | Presidente · lecturas/h |
|---|---:|---:|---:|---:|---:|
| Con partido (antes) | 10 min | 96 | 576 | 96 | 576 |
| Con partido (después) | 10 min | 38 | 228 | 38 | 228 |
| Sin partido (`juego:false`, antes) | 5 min | 48 | 576 | ≈48 (1 por escritura) | ≈576 |
| Sin partido (`juego:false`, después) | 5 min | 1 | 12 | 1 | 12 |

- Con partido el admin manda un latido cada 15 s (`LATIDO_MS = 15000`); los
  cambios de estado o de lectura se publican en cuanto pasan los 2 s mínimos
  (`MIN_ESCRITURA_MS = 2000`). La lectura vieja del presidente pasa a 45 s
  (`SIN_LATIDO_MS = 45000` y `MS_LECTURA_VIEJA = 45000`).
- Sin partido (`sin-partido` o `juego-cerrado`) se publica una sola vez el
  estado con `fase: 'sin-partido'` y después no se escriben latidos.
- Al cerrar el panel/Tool/pestaña se publica una sola vez
  `fase: 'desconectado'`; en la prueba de cierre la escritura extra apareció
  recién en `PES5_ADMIN.salir()` (2 escrituras totales: `sin-partido` +
  `desconectado`), y el presidente mostró el aviso al instante.
- En la ventana sin partido antes se midieron las escrituras del admin (48
  en 5 min); las lecturas del presidente son 1 por cada escritura por ser un
  `onSnapshot` de un único documento (como se comprobó en el escenario con
  partido: 96 escrituras → 96 lecturas). En la ventana después se midieron
  ambos lados por separado: 1 y 1.

## 3. Proyección mensual y costo

Se usan los supuestos de `docs/reportes/LECTURAS-T5.md` §7 para el escenario
de 38 equipos: 18 días normales (200 visitas públicas, 16 presidentes que
abren Mejoras, 2 sesiones de admin) y 12 días de directo (600 visitas, 20
presidentes, 3 sesiones de admin). Precio: Firestore Standard, 50 000
lecturas gratis por día, USD 0,03 por 100 000 lecturas; cambio referencial
USD 1 = CLP 950.

Base T5 de 38 equipos: 617 lecturas por portada, 1 236 por recorrido
completo, 1 107 por editor de Mejoras y 1 737 por sesión completa de admin.
La reducción del editor es la medida en el sandbox: **427 lecturas por
sesión** (626 → 199). Para la sesión de admin no se descuenta ahorro en la
proyección porque en el fixture medido la Tool ya no releía `users`,
`perfiles` ni `plantillas` al reabrir en la misma página; sí queda el ahorro
medido al abrir Formación tras la Tool y el de los latidos de Formación.

| Escenario | Lecturas día normal | Lecturas día directo | Lecturas/mes | USD/mes | CLP/mes |
|---|---:|---:|---:|---:|---:|
| Base T5 · 38 equipos | 181 726 | 546 111 | 9 824 400 | 2,50 | 2 372 |
| LECT2 · solo editor de Mejoras | 174 894 | 537 571 | 9 598 944 | 2,43 | 2 308 |
| LECT2 · editor + Formación en vivo | 174 894 | 526 191 | 9 462 384 | 2,39 | 2 269 |

Cálculo del editor: 18 × 16 + 12 × 20 = 528 sesiones de presidente al mes;
528 × 427 = 225 456 lecturas menos al mes.

Formación incluida en la última fila (supuesto explícito: 12 directos/mes,
90 minutos de partido por directo con 20 presidentes escuchando y 5 minutos
sin partido con 20 presidentes escuchando):

- Con partido: 20 × (576 − 228) × 1,5 h = 10 440 lecturas menos por directo;
  125 280 al mes. Escrituras del admin: 864 → 342 por directo; 6 264
  escrituras menos al mes.
- Sin partido: 20 × (48 − 1) = 940 lecturas menos por directo; 11 280 al
  mes. Escrituras: 48 → 1 por directo; 564 menos al mes.
- El ahorro total de Formación es 136 560 lecturas y 6 828 escrituras al mes;
  se suma a las 225 456 del editor.

El costo baja poco en porcentaje porque la mayor parte de la proyección base
de T5 son lecturas públicas (`resumenes`, `teams`, `palmares`, etc.) que
LECT2 no cambia. El ahorro relativo de las pantallas tocadas es mucho mayor:
Mejoras −68 % por visita fría y Formación con partido −60 % en lecturas y
escrituras.

## 4. Archivos y líneas cambiados

Solo se listan los archivos modificados por LECT2. `dist/` se regeneró con
`node scripts/build-web.mjs`; no se editó a mano, igual que `www/`.

| Archivo | Líneas |
|---|---:|
| `firebase/firestore.rules` | +1 / −1 (`fase` en allowlist de `vivo_estado`) |
| `functions/test/rules-fv-key.js` | +3 / −0 |
| `tsc-src/js/db.js` | +60 / −0 (`dbQuery`) |
| `tsc-src/js/mejoras-page.js` | +20 / −13 (`coins`, lectura puntual de Estrategia) |
| `tsc-src/js/mejoras-page-main.js` | +4 / −5 (`coins`) |
| `tsc-src/js/pes5-tool.js` | +119 / −32 (`coins`, memoria, «Actualizar datos», plantillas) |
| `tsc-src/js/pes5-tool-main.js` | +116 / −29 (mismos arreglos 1 y 2) |
| `tsc-src/js/formacion-vivo.js` | +228 / −62 (plantillas, latido 15/45 s, cierre, Estrategia) |
| `tsc-src/js/vivo-estado.js` | +65 / −14 (`fase`, 15/45 s, `desconectar`) |
| `tsc-src/js/users-admin.js` | +12 / −0 (actualizar caché de usuarios al asignar rol/equipo) |
| `tsc-src/css/pes5-tool.css` | +1 / −0 (estilo del botón) |
| `tools/test-lect2-lecturas.js` | nuevo, 420 líneas |
| `tools/test-vivo-estado.js` | +32 / −6 |
| `tools/test-vivo-presidente.js` | +7 / −6 |
| `tools/test-fv28c-frescura.js` | +71 / −33 |
| `tools/test-fv31-boton-estrategia.js` | +101 / −82 |
| `tools/test-fv28-detalles.js` | +26 / −13 |
| `docs/reportes/LECT2/LECT2.md` | este informe |

## 5. Pruebas y verificación

- `tools/test-*.js` (todos salvo `test-jugador-completo.js`): **OK**,
  incluido `tools/test-lect2-lecturas.js` con:
  - `dbQuery` filtra en Firestore y suma lo archivado;
  - Mejoras y la Tool ya no llaman `dbGetAll('coins', …)`;
  - la Tool reutiliza memoria al reabrir y «Actualizar datos» recarga;
  - el presidente no pide `pes5_plantillas` entera; el admin la pide una vez
    por sesión y reutiliza la de la Tool; el rival en vivo usa
    `where('pes5ClubIdx', '==', idx)`;
  - el publicador no manda latido sin partido, publica el cambio y respeta
    15 s con partido;
  - `prepararEstado` resuelve de inmediato con `sin-partido` o
    `desconectado`;
  - el presidente no tiene `onSnapshot` abierto con Formación cerrada y
    cerrar Formación corta el listener;
  - al cerrar Formación el admin publica `fase: 'desconectado'`.
- `python -B -m pytest tools/pes5 -q -p no:cacheprovider`: **168 passed,
  24 subtests passed**.
- `node scripts/csp.mjs --check`: **OK**.
- `node scripts/build-web.mjs`: **OK** (13 bundles, 44 JS, 7 CSS).
- `node scripts/smoke-parity.mjs`: **PARIDAD: OK** (0 globales/listeners de
  diferencia entre `tsc-src` y `dist`).
- `node scripts/audit-wiring.mjs`: **rotos 0**; se restauró el informe
  `docs/reportes/MS-2.3-cableado.md` que genera.
- Reglas: el comando
  `firebase emulators:exec --config ../firebase.rules-test.json --project demo-tsc-lect2 --only firestore ...`
  no pudo levantar un segundo emulador en este entorno Windows (`java ...
  UnixDomainSockets.connect0: Invalid argument` al abrir el selector de
  Netty); el emulador del sandbox recargó `firebase/firestore.rules` en
  caliente y se comprobó por REST que `vivo_estado` acepta `fase`
  (HTTP 200) y sigue rechazando un campo fuera de la allowlist (HTTP 403).
  Se agregó el test correspondiente en `functions/test/rules-fv-key.js`.
- Sandbox `http://localhost:3001/?emu=1` con el puente interceptado por
  fixtures (escrituras reales al juego prohibidas):
  - Mejoras del presidente: saldo visible `7.000 YC`, plantel con nombres
    reales (`Fillol`, `Leonardo Sosa`, …), historial de movimientos con
    cobros (`74.000 YC`), botón «Estrategia» en estado `en vivo`.
  - Tool: pestaña «En vivo» montada y botón «Actualizar datos» presente
    (`ptActualizarDatosClick`).
  - Formación: el panel abre con nombres de jugadores y, al cerrar la Tool
    del admin, el presidente muestra el aviso «Luis se desconectó» de
    inmediato.
- `tsc-src` quedó sincronizado en `sandbox/site` y `sandbox/dist` quedó
  reconstruido como `emu-dist.mjs` sin reiniciar el servidor de `:3001`.

## 6. Límites

- Las mediciones del sandbox usan el fixture mínimo (`pes5_plantillas` = 2,
  `pes5_perfiles` = 2, `users` = 2) y 474 `coins` reales; la proyección
  mensual parte de la base de 38 equipos de LECTURAS-T5 y aplica solo el
  ahorro medido por sesión/pantalla, de forma explícita. En particular, la
  Tool medía 0 lecturas de las colecciones cacheadas al reabrir en este
  fixture porque `initApp` ya se ejecutaba una sola vez; la memoria explícita
  y la recarga forzada quedan cubiertas por pruebas.
- Las ventanas de Formación de 10 y 5 minutos se midieron con reloj simulado
  acelerado 10×; las escrituras coinciden con la cadencia teórica
  (15 s / sin latencia de partido) y las lecturas del presidente son 1 por
  publicación. Con el reloj acelerado, el SDK de Firestore puede hacer
  alguna resincronización extra del listener; se repitió la medición limpia
  de las ventanas afectadas (38/38 con partido y 1/1 sin partido) para
  eliminar ese ruido.
- Las consultas `coins` de igualdad por `teamId` + `season` funcionaron en
  el emulador sin índice compuesto; no se agregó ninguno a
  `firebase/firestore.indexes.json`. Si producción exigiera uno, solo haría
  falta declararlo para `coins(teamId, season)`.
- No se tocaron las reglas existentes: solo se agregó `'fase'` a la
  allowlist de `vivo_estado` y su test; no se publicaron reglas.
- En el arnés de Mejoras del sandbox aparece el error preexistente de carga
  duplicada `SyntaxError: Identifier 'SAVE_PUBLICADO' has already been
  declared`; ya ocurría antes de LECT2 y no impide que el editor y la
  Formación funcionen (se ve igual en las mediciones antes/después).
- No se modificó el juego, el puente real ni los servicios de `:8080`,
  `:9099`, `:8765` o `:3001`. No hubo commit, push ni deploy.
