# P1Q · «?» de condición con el mismo chip que las flechas

Fecha: 2026-12-15  
Entorno visual: localhost:3001/mejoras?emu=1, sesión presidente del emulador, MALVINAS JUNIORS CA vs GUARANI AF.

## Cambios

- La condición desconocida reutiliza el chip de condición existente: .fv-dotcond en cancha y fichas, .fv-cond en el plantel, con la variante .fv-cond-desconocida.
- El chip usa --fv-cond-g (#7C8696) en temas oscuro y claro. El signo «?» es un SVG inline blanco con stroke="currentColor".
- Se muestra en el plantel, sobre los puntos de cancha, en las fichas de variantes y Config. rápida, y en las fichas doradas de Alineación.
- Las marcas de cancha conservan data-fvcond, así que siguen al punto durante el arrastre. Las flechas de partidos en vivo y el modo Por defecto conservan su renderizado anterior.
- Se añadió tools/test-p1q-condicion-desconocida.js. Dos stubs de tests existentes ahora declaran esProgramado() para que reflejen el entorno de producción; sus aserciones no se redujeron.

## Verificación

- 80 scripts tools/test-*.js ejecutados, excluyendo test-jugador-completo.js: 80 pasaron, 0 fallaron.
- node scripts/csp.mjs --check: OK.
- node scripts/build-web.mjs: OK.
- node scripts/smoke-parity.mjs: paridad OK, 44 scripts fuente, 14 bundles, 1082 globals, 38 listeners y 0 errores de carga.
- node scripts/audit-wiring.mjs: 0 wiring roto y 0 fuera de gramática; docs/reportes/MS-2.3-cableado.md quedó restaurado sin cambios.
- Se sincronizó tsc-src a sandbox/site. Como localhost:3001 servía sandbox/dist, se regeneró esa copia del sitio para la revisión visual. No se reiniciaron ni limpiaron los emuladores.
- Se revisaron las nueve capturas. En la de arrastre, el punto y el chip siguen moviéndose juntos.

## Capturas · cancha y plantel

| Viewport | Oscuro | Claro |
|---|---|---|
| 1440 | ![Cancha y plantel · 1440 oscuro](p1q_cancha-plantel_1440_oscuro.png) | ![Cancha y plantel · 1440 claro](p1q_cancha-plantel_1440_claro.png) |
| 375 | ![Cancha y plantel · 375 oscuro](p1q_cancha-plantel_375_oscuro.png) | ![Cancha y plantel · 375 claro](p1q_cancha-plantel_375_claro.png) |

## Capturas · Alineación con fichas

| Viewport | Oscuro | Claro |
|---|---|---|
| 1440 | ![Alineación · 1440 oscuro](p1q_alineacion_1440_oscuro.png) | ![Alineación · 1440 claro](p1q_alineacion_1440_claro.png) |
| 375 | ![Alineación · 375 oscuro](p1q_alineacion_375_oscuro.png) | ![Alineación · 375 claro](p1q_alineacion_375_claro.png) |

## Arrastre

![Arrastre del jugador con el chip acompañando el punto](p1q_arrastre_1440_oscuro.png)

LISTO P1Q: condición desconocida integrada, verificada y documentada.
