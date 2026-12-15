# P1ADM · Admin con save real y partido en PES5

Fecha: 2026-12-15. Ejecutado en el sandbox, sin reiniciar servicios ni borrar datos. No se copiaron credenciales al informe.

## Parte A · Plantilla publicada en admin

Se cargó el save autorizado desde `save/folder1/KONAMI-WIN32PES5OPT` (1.250.304 bytes) en Tool PES5 y se seleccionó MALVINAS JUNIORS CA, equipo TSC 1, club PES5 132. La plantilla publicada de Firestore tiene formación 4-4-2 y plantel completo de 32 jugadores. En temporada 1 el próximo partido del calendario es `991000001` contra GUARANI AF.

La Tool no ofrecía una entrada al editor de formación publicada: intentaba abrir el editor de presidente, que no está montado en esa página. Añadí un botón **Formación** en Plantilla y la ruta de solo lectura `FORMACION_VIVO.abrirPublicado(...)`. Usa el normalizador de la plantilla publicada, conserva posiciones y banca nombrada y no permite escribir ni publicar desde esta vista. `tools/test-fv24-defecto.js` cubre esta integración. La vista resultante muestra el selector «Próximo partido vs GUARANI AF | Por defecto», el 4-4-2 y marcadores grises de condición desconocida.

| Elemento | Admin Tool | Presidente P1 | Resultado |
|---|---|---|---|
| Formación y cancha | [Próximo partido, 1440 oscuro](admin_programado_1440_oscuro.png) | [Próximo partido, 1440 claro](pres_rival_1440_claro.png) | Coincide el esquema y el once publicado |
| Rival | [Panel Rival, 1440 oscuro](admin_programado_rival_1440_oscuro.png) | [Panel Rival, 1440 oscuro](pres_rival_1440_oscuro.png) | GUARANI AF, 4-4-2 y once publicado |
| Por defecto | [1440 oscuro](admin_defecto_1440_oscuro.png), [1440 claro](admin_defecto_1440_claro.png) | [1440 claro](pres_defecto_1440_claro.png) | Mismo modelo publicado; admin de solo lectura |
| Móvil | [Por defecto 375 oscuro](admin_defecto_375_oscuro.png), [375 claro](admin_defecto_375_claro.png) | [Rival 375 oscuro](pres_rival_375_oscuro.png), [375 claro](pres_rival_375_claro.png) | Capturas disponibles |

En el modo publicado de admin, la plantilla es de solo lectura y no abre Config. individual ni «Marca a». Esos controles se revisan en En vivo. La comparación lado a lado publicada por el presidente está en [P1 · comparativa 1440 claro](pres_comparacion_1440_claro.png).

## Parte B · Partido en PES5 y puente

Se dejó PES5 en la alineación previa del amistoso MALVINAS JUNIORS CA (local, mando 1) vs GUARANI AF (visitante). No se inició el partido. `GET /estado` devolvió `partidoCargado=true`, `alineacionAbierta=1`, `partidoEmpezado=0`, `momento=previa` y `puedeEscribir=true`.

`GET /leer?lado=ambos` devolvió 32 espacios por equipo. El valor inicial y final de Nivel fue 2 para ambos lados; local: `sistema=0`, `linea=2`, `presion=0`, `offside=1`, `contra=0`; visitante: `sistema=0`, `linea=1`, `presion=0`, `offside=1`, `contra=2`. Huellas antes y después: local `135eface`, visitante `3436f844`. No se modificó memoria del juego. El puente publica los campos decodificados, no bytes crudos; por eso no atribuyo una dirección ni un byte físico al enum Nivel.

Capturas del panel admin: [inicio 1440 oscuro](admin_live_1440_oscuro.png), [inicio 375 oscuro](admin_live_375_oscuro.png), [Alineación 1440 oscuro](admin_live_alineacion_1440_oscuro.png), [Alineación 375 oscuro](admin_live_alineacion_375_oscuro.png). La lectura sí mostró el estado de previa; la vista admin presentó identificadores genéricos (`Jugador #1323`, etc.) en lugar de los nombres TSC de la plantilla.

No se completó el ciclo de pedido presidente → «Enviar al juego» → restauración: `/mejoras?emu=1` mantuvo la tarjeta «Estrategia · Gratis» y no mostró el panel En vivo aun con el puente en previa. En consecuencia, no se envió un pedido ni se tocó el juego. Tampoco quedaron capturas de Ajustes equipo, Estrategia, Lanzador, Config. rápida, Rival, Config. individual, «Marca a» o comparación en vivo. El sitio activo sirve `sandbox/dist`; la tarea prohíbe reiniciar los servicios y su sync solicitado apunta a `sandbox/site`. No declaré como verificada una prueba que la página activa no permitió ejecutar.

Save al cierre: 1.250.304 bytes, SHA-256 `DEF414DF38E441E4168FBCEE72D13B7E64154E760665124AE8BEBACA6FC83BF4`. El juego continúa en alineación previa.

## Verificaciones y sincronización

- 80 `tools/test-*.js` pasaron (excluido `test-jugador-completo.js`). El primer barrido encontró que la prueba `test-vivo-presidente.js` dependía de que `abrir` y `cerrar` fueran contiguos en el objeto exportado; ajusté el ancla de instrumentación y volvió a pasar.
- `node scripts/csp.mjs --check`: pasó.
- `node scripts/build-web.mjs` y `node scripts/smoke-parity.mjs`: pasaron; 1082 globales, 38 listeners, 0 errores de carga, paridad OK.
- `node scripts/audit-wiring.mjs`: 0 handlers rotos, 0 fuera de gramática; se restauró `docs/reportes/MS-2.3-cableado.md`.
- Se sincronizaron `formacion-vivo.js` y `pes5-tool.js` a `sandbox/site/js/`; los hashes de ambos pares coinciden.
- No se hizo commit, push ni deploy; no se reiniciaron servicios.

LISTO P1ADM: integración de la plantilla publicada en admin y verificaciones completadas; ciclo presidente-admin en vivo pendiente por la página activa sin panel En vivo.
