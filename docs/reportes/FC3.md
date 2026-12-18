# FC3B/FC3C — Formación completa: revisión del editor del presidente

## Cambios por punto

1. Las funciones de FC3 quedaron en bloques legibles y con nombres claros. Copiar Principal a A/B usa un diálogo propio de `mejoras-page.js`, sin depender de `ui-utils.js`.
2. El orden de flechas comparte `PES5_PLANTILLA.FLECHAS_ATAQUE`, fijado como izquierda, diagonales y arriba/abajo en el orden de los ocho bytes. La brújula SVG también es común a FC3 y Formación en vivo.
3. Las flechas y la actitud siguen ligadas a `slot.slot`. El nombre de cada casilla se lee de `FORM.draft[slot]`; al cambiar al titular, cambia el nombre sin mover la táctica.
4. La cancha dibuja las flechas de la alineación elegida. El botón «Táctica en cancha» activa la selección de casilla con toque y mantiene disponibles los gestos habituales fuera de ese modo.
5. `jugadorDesdePlantillaReal` asigna `PLAYERS[].slot` desde `raw.slot`, que es el índice 0–31 del plantel. Los selectores guardan ese número; el pedido lo convierte al registro de jugador. Se migran borradores FC3 anteriores que guardaban posiciones del arreglo.
6. Los cuatro botones aparecen como «Cuadrado», «Triángulo», «Círculo» y «Equis» (o L2/Auto en semiautomático), sin glifos sueltos.
7. `armarLineasTacticaPedido` genera el resumen por bloque y casilla. Etiquetas y valores de táctica, roles y botones se comparten con Pedidos de la Tool mediante `PES5_PLANTILLA`.
8. Nombres de jugadores pasan por `escHtml`/`esc`; los atributos pasan por `escAttr`. Los handlers FC3 están publicados en `window` y auditados.
9. El editor usa superficies y controles con variables del tema, radios del modal, indicadores propios para desplegar detalles y acentos dorados en `.fc3-editor`; mantiene los campos dentro del ancho en móvil y habilita dos columnas en escritorio.

## FC3D — ajustes del sandbox

- Los estilos de `.fv-sel` y `.fv-mi` se aplican con selectores bajo `.ep-root .fc3-editor`, sin alterar `.fv-root` ni la Formación en vivo de la Tool.
- Selectores, botones y controles de la brújula tienen 44 px mínimos, fondos y bordes de las variables del tema, foco visible y texto legible en modo claro y oscuro.
- Los `<details>` muestran una flecha de apertura propia y las secciones usan la superficie y los radios del modal.
- La barra de alineación, modo táctico y copia usa dos columnas en móvil; en escritorio pasa a cuatro. Las columnas tienen mínimo cero para conservar el ancho en 375 px.

## Dónde se ve

El modal «Formación» del presidente incluye el editor plegable debajo de la cancha y la banca: selector Principal/A/B, copia confirmable, flechas y actitud por casilla, estrategia de equipo, estrategias de botones y los seis roles del plantel. Las flechas se ven también sobre los titulares en cancha. Las plantillas anteriores sin `formacionCompleta` conservan el aviso de disponibilidad. `mejoras.html` no carga el editor pesado del save ni el arranque general de `ui-utils.js`.

## Archivos

- `tsc-src/js/mejoras-page.js`: FC3, selección en cancha, migración de borrador, resumen y envío.
- `tsc-src/css/mejoras-editor.css`: brújula y flechas de cancha, con controles tácticos, estados y responsive FC3D.
- `tsc-src/js/pes5-plantilla.js`: orden, componente SVG, etiquetas compartidas y copia pura de bloques.
- `tsc-src/js/pes5-editor.js`: `PES5_EDITOR.copiarBloque` delega en la función compartida.
- `tsc-src/js/pes5-admin.js`: carga `pes5-plantilla.js` antes de `pes5-editor.js`.
- `tsc-src/js/formacion-vivo.js`: consume el orden y componente visual compartidos.
- `tsc-src/js/pes5-tool.js`: etiquetas FC2 reutilizadas en Pedidos.
- `tsc-src/mejoras.html`: sin `ui-utils.js`, `pes5-editor.js` ni overlay global de confirmación.
- `tools/test-pes5-formacion.js`: carga la función pura compartida y verifica la copia profunda y sus errores FC1.
- `tools/test-formacion-pedido.js`: orden contra mapa/docs, slots de plantilla, migración, diálogo local y auditoría de scripts HTML.
- `docs/reportes/FC3.md`: este reporte.

## Comprobaciones

- `node --check` en los JS modificados y tests: OK.
- `node tools/test-pes5-formacion.js`: TODO OK; incluye FC1 `copiarBloque` puro y profundo con delegación.
- `node tools/test-formacion-pedido.js`: OK, incluidos los casos FC3B/FC3C y la lectura de scripts en `mejoras.html`.
- La misma prueba comprueba los selectores FC3 locales, 44 px mínimos, el indicador de `<details>` y las dos columnas móviles.
- `node scripts/audit-wiring.mjs`: rotos 0, fuera de gramática 0. Se restauró `docs/reportes/MS-2.3-cableado.md` después del comando.
- `node scripts/build-web.mjs`: OK.
- `node scripts/smoke-parity.mjs`: PARIDAD: OK; cero errores de carga.
- `node scripts/csp.mjs --check`: OK.
- `git diff --check`: OK.
- FC3D: el cambio de CSS queda limitado a `.ep-root .fc3-editor`; se mantienen sin cambios las reglas de `.fv-root` de la Tool.
- No se abrió navegador ni se usó el sandbox; los pasos visuales quedan para la verificación del coordinador.

## Prueba manual

1. En el sandbox, entrar como presidente de un equipo con plantilla publicada tras FC1 y abrir Formación.
2. En 375 px, revisar tema claro y oscuro, ausencia de scroll horizontal, selects y botones de 44 px, flechas de `<details>` y grilla de dos columnas; repetir en escritorio.
3. Activar «Táctica en cancha», tocar varias casillas y comprobar que el selector y la cancha siguen la casilla elegida. Salir del modo y probar arrastre e intercambio con dos toques.
4. Cambiar las flechas y actitud de una casilla; cambiar su titular y confirmar que las flechas permanecen mientras el nombre se actualiza.
5. Cambiar entre Principal, A y B; copiar Principal a ambos bloques y confirmar el modal.
6. Recorrer sistema, líbero, nivel y valores A/B/C; probar modo y estrategias de botones.
7. Elegir los seis lanzadores entre titulares, banca y reservas. Cambiar el orden titular/banca en el borrador y revisar que cada rol siga apuntando al mismo jugador.
8. Enviar solo táctica y luego táctica más cambios de titulares/banca; revisar las frases del resumen.
9. Restablecer y reabrir. Repetir con una plantilla anterior a FC1 para confirmar el aviso de disponibilidad.
