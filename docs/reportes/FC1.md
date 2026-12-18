# FC1 — Formación completa: datos y publicación

## Cambios

- `PES5_EDITOR.leerFormacionCompleta(bytes, indiceEquipo)` devuelve `null` si no encuentra el registro. Si lo encuentra, devuelve `{ codigo, offset, bloques, estrategia, lanzadores }`. Cada bloque `principal`, `a`, `b` incluye 11 slots (`slot`, `prof`, `lat`, `pos`, `posNombre`, 8 `flechas` y `actitudDef`), además de `sistemaDef`, `liberoSlot`, `nivel`, `linea`, `presion`, `fueraJuego` y `contra`.
- La cabecera se devuelve como `estrategia.botones` (cuatro códigos) y `estrategia.modo`; `lanzadores` contiene `cornerIzq`, `cornerDer`, `tlLargo`, `tlCorto`, `penal` y `capitan`, todos índices de roster.
- `PES5_EDITOR.escribirFormacionCompleta(bytes, indiceEquipo, datos)` acepta cambios parciales. Valida todos los datos antes de copiar los bytes a destino; un error no deja escrituras parciales y expone `error.codigo` junto con un mensaje en español.
- Los offsets y la cantidad de clubes de la formación completa se leen de `pes5-map.json` tras `cargarMapa`; los valores de respaldo mantienen usable la biblioteca antes de cargar el mapa. La forma previa `leerFormacionEquipo` / `escribirFormacionEquipo` conserva su contrato.
- `PES5_EDITOR.copiarBloque(datos, 'principal', 'a'|'b')` devuelve una copia profunda sin mutar el objeto recibido.
- `aplicarFormacionPedido(..., bancaSwaps, extra)` procesa `extra` opcional en el mismo buffer temporal y publica el buffer solo si todo es válido. Sin `extra` mantiene el resultado del código de `HEAD` en la prueba de regresión.

## Validación y alcance de escritura

Se validan `prof` 1–47, `lat` 6–99, posiciones conocidas, ocho flechas 0/1, actitud 0–2, sistema defensivo 0–2 (se rechaza 3), líbero 1–10 o 255, nivel 0–3, ajustes de equipo 0–2, botones 0–12, modo 0–1 y lanzadores/capitán 0–31. Cada índice de lanzador debe tener jugador en el roster.

La escritura solo toca los bytes explícitos en `datos`. No modifica el tipo/objetivo de marcaje, `+104`, `+32..34`, `+123..130` de los bloques ni `+625..627` del registro. El mapa marca líbero como 0..11, pero el contrato de escritura pedido limita cambios a 1..10 o 255; para que leer y reescribir el FKC conserve sus bytes, se permite preservar 0 solo si ya está guardado en 0 y el sistema no es líbero. Ese caso es un no-op del campo.

## Referencias de lanzadores al mover jugadores

Los seis bytes de lanzadores son índices de casilla de la plantilla, así que `ordenarTitulares` y `ordenarBancaSwaps` intercambian también las referencias en cada movimiento de roster. Al dar de baja un jugador, el jugador compactado desde la última casilla conserva su referencia en la nueva casilla. Como el jugador dado de baja deja de existir en el roster, sus referencias pasan al portero (índice 0), evitando que queden asignadas por accidente al jugador que ocupó su antigua casilla. `transferirJugador` hereda este ajuste de la baja en el equipo de origen; el alta en destino no hereda roles del jugador anterior de esa casilla.

## Publicación y reglas

La Tool publica ahora `formacionCompleta` junto con `formacion`, que mantiene exactamente su formato anterior para `mejoras-page.js`. El hash canónico del equipo incorpora el campo completo, por lo que un cambio solo en estrategia, flechas o lanzadores marca la publicación como desactualizada.

`pes5_plantillas/{teamId}` permite escritura únicamente a admin, sin allowlist de campos en Firestore; no requiere cambios de reglas para este campo. En cambio, las reglas de `pedidos_pes5` sí allowlistean el pedido de formación y la forma interior `formacion: {nombre, slots}`. FC2 deberá ampliar esa allowlist y validar ahí el parcial de `bloques`, `estrategia` y `lanzadores`. No se modificaron reglas en FC1. Storage no participa en esta publicación.

## Pruebas y comprobaciones

- `tools/test-pes5-formacion.js`: lectura sintética de índices 0, 5 y 42, ida/vuelta byte a byte, cambios de campos en los tres bloques y comprobación de que no se alteran otros bytes, rangos inválidos y atomicidad, copia profunda, seguimiento de lanzadores al cambiar titulares/banca/baja/transferencia y comparación de `aplicarFormacionPedido` sin `extra` con `HEAD`.
- La carpeta de prueba no existía inicialmente. Para completar la comprobación, se copió el option file local `C:/Users/Administrator/Documents/KONAMI/Pro Evolution Soccer 5/save/folder1/KONAMI-WIN32PES5OPT` a `tools/pes5/test-save-copy/KONAMI-WIN32PES5OPT` (ignorada por Git). Los tests leen y descifran esa copia en memoria; no abren PES5 ni escriben el save original o la copia.
- `test-pes5-formacion.js` contrasta los clubes 0, 5 y 42 con los offsets y formaciones indicados en FPRED (`716932 / 4-4-2`, `720072 / 4-3-3`, `743308 / 4-3-3`) y verifica que leer y reescribir los tres registros reales conserve cada byte del buffer.
- `node --check`: `pes5-editor.js`, `pes5-tool.js`, `pes5-plantilla.js` y `test-pes5-formacion.js`: OK.
- Tests PES5 ejecutados sobre buffers o la copia: `test-pes5-formacion.js`, `test-pes5-orden.js`, `test-pes5-plantilla.js`, `test-pes5-plantilla-publicadas.js`, `test-pes5-clubes.js`, `test-pes5-bloqueo.js`, `test-pes5-live-map.js`, `test-formacion-permutada.js` y `test-posiciones-banda.js`: OK. `test-pes5-live-map.js` omite la parte de captura en vivo porque no existe `k_l5.bin` en la carpeta de prueba.
- `test-jugador-completo.js` conserva 2 fallos de datos esperados: este option file no contiene a Berbatov ni a Simunic con esos nombres. La búsqueda/código de jugadores no fue modificada por FC1; los demás casos del test pasan.
- No se abrió PES5 ni se escribió el save original o la copia.
- `node scripts/audit-wiring.mjs`: rotos 0. `docs/reportes/MS-2.3-cableado.md` fue restaurado a su contenido anterior al comando.
- `node scripts/build-web.mjs`: OK. `node scripts/smoke-parity.mjs`: `PARIDAD: OK`, cero errores de carga. `node scripts/csp.mjs --check`: OK.
