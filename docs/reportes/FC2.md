# FC2 — Pedido táctico de formación, reglas y aplicación en la Tool

## Formato del pedido

El pedido `tipo: 'formacion'` admite el campo opcional `tactica`. El campo contiene solo los cambios frente a `formacionCompleta` publicada; un pedido anterior sin `tactica` conserva su formato y sigue siendo válido.

```js
{
  tipo: 'formacion',
  formacion: { nombre: '4-4-2', slots: [/* formato existente */] },
  tactica: {
    bloques: {
      a: {
        slots: [{ slot: 2, flechas: [1,0,0,0,0,0,0,1] }],
        presion: 0
      }
    },
    estrategia: { botones: [0,1,2,12] },
    lanzadores: { capitan: 1234 }
  }
}
```

- `bloques` puede incluir `principal`, `a` o `b`. Un bloque acepta `slots` (hasta 11 elementos), `sistemaDef`, `liberoSlot`, `nivel`, `linea`, `presion`, `fueraJuego` y `contra`. Cada slot permite `slot`, `prof`, `lat`, `pos`, `posNombre`, `flechas` y `actitudDef`; las flechas son ocho valores 0/1.
- `estrategia` permite `botones` (cuatro códigos de 0 a 12) y `modo` (0 manual, 1 semiautomático).
- `lanzadores` permite `cornerIzq`, `cornerDer`, `tlLargo`, `tlCorto`, `penal` y `capitan`. Sus valores son registros del jugador, nunca índices de casilla.
- `armarTacticaPedido(publicada, editada)` es pura: calcula el parcial y convierte los índices de lanzador editados al registro correspondiente en el plantel publicado. Devuelve `null` si no hay cambios. `confirmFormation(tactica)` acepta el campo opcional y lo agrega al pedido y a la lista local solo cuando se proporciona. La interfaz del presidente sigue pendiente de FC3.

## Reglas de Firestore

En `pedidos_pes5`, la allowlist de la rama `tipo == 'formacion'` ahora admite `tactica`. Las funciones nuevas `tacticaValida`, `tacticaBloqueValido` y `tacticaSlotValido` validan `hasOnly` en el parcial, el mapa de bloques, cada bloque y cada slot. Verifican los tipos y rangos de campos, el máximo de 11 slots, flechas de tamaño 8, cuatro códigos de estrategia y las seis claves de lanzadores. Se mantienen las claves previas y `tactica` es opcional.

## Aplicación y detalle en Pedidos

Antes de llamar a `PES5_EDITOR.aplicarFormacionPedido`, la Tool calcula el orden del roster tras los titulares y `bancaSwaps`, y traduce cada registro de lanzador a su índice final. Si un jugador ya no está en el plantel, el error lleva `codigo: 'lanzador'` y el pedido se rechaza con un motivo en español. El editor modifica un buffer temporal y lo publica solo si el orden, la formación y la táctica completa son válidos, así que no quedan cambios parciales.

El detalle del pedido agrega líneas cortas para bloques y jugadores, ajustes de equipo, botones/modo y los roles de lanzador/capitán. Cuando la Tool conoce el estado guardado, muestra el valor anterior y el nuevo, por ejemplo `Presión: B → A` y `Capitán: X → Y`. Los nombres se envían como texto y pasan por `escHtml` al crear el detalle.

## Pruebas y comprobaciones

- Reglas en el emulador, `npm run test:rules`: `rules-teams.js` 33/33, `rules-suite.js` 426/426 y `rules-pes5.js` 121/121. FC2 cubre una táctica válida, bloque mínimo, estrategia, los seis registros de rol, clave extra, tipo incorrecto, flechas de tamaño 9 y compatibilidad de pedidos viejos sin `tactica`.
- `node tools/test-formacion-pedido.js`: OK; comprueba el parcial diferencial, la resolución de lanzadores tras reordenar titulares/banca y el error si el registro ya no pertenece al plantel.
- Se ejecutaron todos los `tools/test-*.js`. Pasaron, incluidos `test-pes5-formacion.js`; `test-jugador-completo.js` conserva únicamente los dos fallos de datos conocidos: Berbatov y Simunic no aparecen en la copia local del save.
- `node --check` de los JS modificados y del nuevo test: OK. `git diff --check`: OK.
- `node scripts/audit-wiring.mjs`: rotos 0, fuera de gramática 0. El script regeneró `docs/reportes/MS-2.3-cableado.md`; se restauró su contenido anterior.
- `node scripts/build-web.mjs`: OK. `node scripts/smoke-parity.mjs`: `PARIDAD: OK`, cero errores de carga. `node scripts/csp.mjs --check`: OK.
- `node scripts/rules-drift.mjs` se omitió después de informar que no hay token vigente y pedir iniciar sesión con `firebase projects:list`.

No se hizo commit, push ni deploy.

## FC2B — rango de posición y pedido máximo

- `pos` acepta códigos enteros de `0` a `40`; las reglas del emulador aceptan `36` (DC) y rechazan `200`.
- Se agregó un pedido máximo a `rules-pes5.js`: `principal`, `a` y `b`, con 11 slots completos en cada bloque (todas las claves, ocho flechas y actitud defensiva), todos los campos de bloque, estrategia y seis lanzadores. El create fue aceptado.
- La primera versión que ejecutaba `hasOnly` en los 33 mapas de slot superó el presupuesto de expresiones de Firestore. La regla mantiene `hasOnly` en `tactica`, `bloques` y cada bloque, limita cada lista a 11 y conserva `hasOnly` por slot para parciales de hasta tres slots. El rango de `pos` y el tamaño de `flechas` se validan en parciales de un slot. En listas mayores se omite la inspección individual de los mapas de slot y la validación de tipos de campos escalares del bloque para que el pedido máximo pase; la Tool valida el contenido completo al aplicarlo. Esto deja una limitación explícita en la validación del servidor para parciales mayores.
- `npm run test:rules`: `rules-teams.js` 33/33, `rules-suite.js` 426/426 y `rules-pes5.js` 124/124, incluido FC2B máximo.
- Pruebas de herramientas de formación: `test-formacion-pedido.js`, `test-formacion-permutada.js`, `test-pedidos-desde.js` (17/17) y `test-pes5-formacion.js`: todas OK.
- No se hizo commit, push ni deploy.
