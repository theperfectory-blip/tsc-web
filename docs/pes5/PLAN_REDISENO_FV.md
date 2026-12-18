# Plan del rediseño de UI · Formación (en vivo y por defecto)

Borrador del coordinador, 2026-12-13. Requiere aprobación de Jimbo antes de delegar.

## Objetivo
Llevar a la web el rediseño del prototipo (artefacto `V4z627UNMfDzK5iPqh9pVf`, fuentes en
`tsc.web-yunacoins/sandbox/fvui/project`) a **todos** los menús y submenús de la Formación, sin perder
ninguna función. Además, aprovechar lo que ya mejoramos en la Formación por defecto en `dev`
(FORM-LOTE, ya traído a esta rama en 61fe719).

## Referencias que mandan
1. **Prototipo** (5 tableros: media pantalla oscuro/claro, 1920×1080, celular oscuro/claro):
   - cancha grande (560×361 en media pantalla, 900×580 en 1920, vertical a todo el ancho en celular);
   - capas como control segmentado con ícono pegado a la cancha (+ Intercambiar, FV36/FV39);
   - menú fijo de 6 accesos con ícono y miga «‹ Menú / Alineación» en vez de «Volver»;
   - estado en la cabecera;
   - titulares y suplentes en dos columnas, reservas debajo, filas compactas, flecha de estado en
     cuadrado fijo;
   - solo la lista scrollea (sin barra visible); botón «i» para nombres completos; colores del juego en
     las siglas;
   - pendientes bajo la cancha en escritorio; pedido y Enviar en barra inferior.
2. **Formación por defecto (FORM-LOTE, en producción):** cancha horizontal con dorsal dentro del punto;
   tarjeta del jugador en una línea (‹ nombre · dorsal · chip de posición ›); pie dinámico (reposo /
   selección a medias / comparación); borrador local; toast que no tapa el pie.
3. **Decisiones vigentes de Jimbo** (no se reabren): sin vistas previas fantasma (salvo variantes con los
   11 y «Marca a»); arrastrar no abre la ficha; marcaje solo en vivo; cambios visibles en el juego al entrar
   y salir de Alineación; aviso rojo + Recargar cuando Luis cambia algo; barrita de energía y cruces de
   lesión (FV35).
4. **Admin y presidente, espejo exacto (Jimbo, 2026-12-14):**
   - La vista de Luis (pestaña «En vivo» de la Tool PES5, `montar`) y la del presidente (ventana de
     Mejoras, `abrir`) tienen que verse **iguales**.
   - Hoy difieren: ancho, nombres cortados, «Equipo local» en lugar del nombre del equipo y textos de
     botones distintos. Además, `pes5-tool.css` pisa estilos.
   - Las únicas diferencias permitidas son las de permisos (aprobar pedidos, panel de conexión del
     puente). Cada slice se revisa en las dos vistas.

**Ejecutor:** DeepSeek (OpenCode) en una subsesión, por pedido de Jimbo. Nada de Haiku para el rediseño.

## Inventario: cada pantalla y su destino
| # | Pantalla / submenú (función actual en `formacion-vivo.js`) | Destino en el rediseño |
|---|---|---|
| 1 | Cabecera + estado + aviso de cambio (`panelHTML`, `estadoLineaHTML`, `avisoCambioHTML`) | Cabecera única: título, chips de estado, banner rojo |
| 2 | Cancha + capas + flechas + marcaje (`canchaCardHTML`, `capasHTML`, `capaInteriorHTML`) | Cancha grande, control segmentado; mismo modelo de capas |
| 3 | Tarjeta del jugador bajo la cancha (`posInfoHTML`) | Una línea estilo FORM-LOTE |
| 4 | Menú de 6 (`menuHTML`, `rutaHTML`) | Menú fijo con íconos + miga |
| 5 | Alineación: esquemas, variantes, copiar A/B (`esquemaSubHTML`, `copiarBloquesHTML`) | Rejilla de variantes con vista previa de los 11 |
| 6 | Ajustes equipo (`ajustesHTML`, `cicloHTML`) | Filas compactas con ‹ valor › |
| 7 | Ajustes estrategia (`estrategiaHTML`) | Igual patrón |
| 8 | Config. individual: flechas, actitud, marcaje, «Marca a» (`individualHTML`, `rivalesHTML`) | Cruz de flechas + filas; lista propia de rivales |
| 9 | Lanzador / Capitán (`lanzadoresHTML`) | Filas con selector de jugador |
| 10 | Config. rápida (`rapidaHTML`) | Botones con vista previa |
| 11 | Rival (`rivalCardHTML`) | Cancha mini + lista solo lectura |
| 12 | Lista titulares/suplentes/reservas (`listaHTML`, `filaHTML`, fatiga, lesión) | Dos columnas + reservas, filas compactas |
| 13 | Ficha del jugador / comparación (`fichaHTML`, `mejoras-cambio.js`) | Una lista de stats (FV39), compartida con por defecto |
| 14 | Pedido presidente + pedidos admin (`pedidoHTML`, `pedidosAdminHTML`, `pedidoEstadoHTML`) | Pendientes bajo cancha + barra inferior con Enviar |
| 15 | Alineación auto. (`autoPanelHTML`, `autoCapaHTML`) | Panel con motivos, mismo estilo de fichas |
| 16 | Estados vacíos / conexión / admin técnico (`estadoVacioHTML`, `conexionPanelHTML`) | Tarjetas simples; lo técnico solo admin |
| 17 | Modo Formación por defecto (`esDefecto()`, sin marcaje ni estado en vivo) | Mismo layout, ocultando lo de vivo |

## Cómo se evita que algo quede roto
1. **Inventario de handlers congelado:** antes de tocar nada, un test (`tools/test-rediseno-inventario.js`)
   renderiza cada pantalla (1–17) con modelos de prueba y guarda la lista de `data-on*` y de
   funciones que dispara. Cada slice debe conservarlas o declarar el reemplazo en una tabla del test.
   Si un botón desaparece sin estar en la tabla, el test falla.
2. **Fixture sin juego:** captura real de memoria (Malvinas vs Guaraní, en pausa) guardada en
   `sandbox/fixtures/mal-gaf-pausa.bin`; el puente la sirve con `--desde-bin ... --base 0x3940000`. Así
   cada slice se revisa en el sandbox sin depender de que Jimbo tenga el juego abierto. La prueba final de
   cada bloque, con el juego.
3. **Un slice por pantalla o grupo chico**, verificado en el sandbox a 375 px, media pantalla (960) y
   1920, en oscuro (y claro desde R7), con capturas para Jimbo. Mismos checks de siempre + el inventario.
4. **CSS en capa propia** (`formacion-vivo.css` con tokens del prototipo; nada de estilos sueltos en JS).
   Los componentes compartidos con la por defecto (cancha, tarjeta, ficha) se tocan una sola vez.
5. **Sin cambiar la lógica:** el rediseño solo cambia las funciones `*HTML` y el CSS. Pedidos, puente,
   firma y aplicar no se tocan; si un slice necesita tocarlos, se separa en su propia tarea.

6. **Se conserva todo el comportamiento actual (pedido de Jimbo, 2026-12-14).** El rediseño es una piel
   nueva: no se pierde nada de lo hecho en FV1–FV46. Lista mínima que cada slice revisa en el navegador:
   - arrastre de puntos sin abrir ficha (FV41), animación de `capturarPuntos` → `pintar({antes})`;
   - parpadeo del jugador elegido y de la marca de la capa activa (FV44), con `prefers-reduced-motion`;
   - capas Posición/Ataque/Defensa/Marcaje/Intercambiar, el chip Intercambiar sale del modo (FV43);
   - clic en cada sección de la Config. individual cambia la capa (FV44);
   - fichas doradas en Alineación (siempre, sin parpadeo, FV42) y en Config. rápida con puntos atenuados (FV46);
   - flechas de condición pegadas al punto también al arrastrar (FV42);
   - lista del plantel: «i» con nombres completos, energía, lesión, dorsales;
   - banner rojo de Recargar con huella (FV38/FV40), «Esperando la alineación nueva de Luis…»;
   - sin Alineación A/B (FV46).
   Los tests existentes no bajan aserciones salvo reemplazo declarado.
7. **Celular:** el prototipo solo dibuja la vista de celular del menú (`Movil.dc.html`). Las demás pantallas
   siguen la misma regla: debajo de 768 px la cancha va arriba a todo el ancho y el panel abajo, con los
   mismos componentes (los mismos que hoy funcionan a 375 px). Cada slice se verifica a 375 px.

## Slices propuestos
| Slice | Contenido | Depende de |
|---|---|---|
| R0 | Inventario de handlers + fixture + tokens/CSS base + esqueleto de layout (3 tamaños) | — |
| R1 | Cabecera y estado (1) | R0 |
| R2 | Cancha grande + capas segmentadas + tarjeta en una línea (2, 3) | R0 |
| R3 | Lista titulares/suplentes/reservas (12) + botón «i» | R0 |
| R4 | Menú de 6 + miga (4) y submenús simples: Ajustes equipo, Estrategia, Lanzadores (6, 7, 9) | R0 |
| R5 | Alineación/variantes/copiar A-B y Config. rápida (5, 10) | R2, R4 |
| R6 | Config. individual y «Marca a» (8) + Rival (11) | R2, R4 |
| R7 | Ficha/comparación (13) + tema claro de todo lo hecho | R3 |
| R8 | Pedido, barra inferior, pedidos admin, Alineación auto., estados vacíos (14–16) | R1–R6 |
| R9 | Modo por defecto con el mismo layout (17) + pulido general y prueba completa con el juego | todo |

## Preguntas para Jimbo
1. ¿El prototipo tal como está (con los últimos ajustes que no alcanzaste a aprobar) es la base, o
   quieres revisarlo antes de R0?
2. ¿El tema claro entra en esta etapa (R7) o queda para después?
3. ¿La Formación por defecto (la que está en producción) también pasa al diseño nuevo en esta etapa
   (R9), o solo la en vivo?
