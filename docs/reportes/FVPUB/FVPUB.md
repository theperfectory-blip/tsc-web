# FVPUB · Pedidos rechazados justo después de publicar una plantilla

Fecha: 2026-12-17 · Rama: `feat/formacion-vivo` · Sin commit ni push.

## Resumen

Corregido el rechazo de pedidos recién creados después de publicar una plantilla
(«rechazado (no hay plantilla publicada para este equipo)») y la fecha
«desconocida» en la lista de Publicar plantillas. La causa era la entrada que
`_escribirPlantillas` dejaba en la caché en memoria compartida
`window.PES5_PLANTILLAS_CACHE`: guardaba `publicadoEn: new Date()`, pero
`PES5_PLANTILLA.msDeFecha` no reconocía un `Date` plano y devolvía `null`.

Se aplicó el arreglo en las dos variantes (`tsc-src/js/pes5-*.js` y
`tsc-src/js/pes5-*-main.js`). No se tocaron reglas de Firestore ni nada que
escriba en producción.

## Causa confirmada

1. `_escribirPlantillas` (`pes5-tool.js` ~3764-3770, `pes5-tool-main.js`
   ~3573-3579) escribe en Firestore con
   `publicadoEn: firebase.firestore.FieldValue.serverTimestamp()` y justo después
   guarda en `PES5_PLANTILLAS_CACHE` una copia con `publicadoEn: new Date()`.
2. `PES5_PLANTILLA.msDeFecha` (`pes5-plantilla.js` ~479,
   `pes5-plantilla-main.js` ~267) manejaba Timestamps (`toMillis` / `toDate`),
   strings ISO y números, pero no un `Date` plano (`instanceof Date`): caía en
   `NaN` y devolvía `null`.
3. Al aprobar un pedido, `_leerPublicadaDeEquipo` lee de esa caché y calcula
   `ms: PES5_PLANTILLA.msDeFecha(data.publicadoEn)` → `null`;
   `_motivoSinVistaPublicada` → `vistaDelPedido(null, …)` devuelve
   «no hay plantilla publicada para este equipo» y el lote rechaza el pedido
   (`estado: 'rechazado'`).
4. `cargarEstadoPublicacion` (`pes5-tool.js` ~3727, `pes5-tool-main.js` ~3536)
   solo aceptaba `d.publicadoEn.toDate`; con un `Date` plano mostraba
   «fecha desconocida».
5. «Actualizar datos» limpia la caché y la siguiente lectura trae el Timestamp
   real de Firestore, por eso evitaba el fallo: el dato guardado en Firestore
   ya era correcto.

## Archivos cambiados

| Archivo | Cambio |
|---|---|
| `tsc-src/js/pes5-plantilla.js` | `msDeFecha`: acepta `Date` plano (`v instanceof Date` → `getTime()`, `null` si la fecha es inválida). El resto queda igual. |
| `tsc-src/js/pes5-plantilla-main.js` | Mismo cambio de `msDeFecha` en la copia `-main`. |
| `tsc-src/js/pes5-tool.js` | `_escribirPlantillas` cachea `publicadoEn: firebase.firestore.Timestamp.now()` (forma de Timestamp real con `toDate`/`toMillis`). `cargarEstadoPublicacion` formatea con `PES5_PLANTILLA.msDeFecha(d.publicadoEn)` → `new Date(ms).toLocaleString('es-CL')`; «fecha desconocida» solo si da `null`. |
| `tsc-src/js/pes5-tool-main.js` | Mismos dos cambios en la copia `-main`. |
| `tools/test-fvpub.js` (nuevo) | Tests de regresión: `msDeFecha` con `Date`/`Date` inválida/Timestamp-like, flujo simulado de caché recién publicada y pedido posterior, y comprobación de que la Tool (2.0 y `-main`) cachea un Timestamp y usa `msDeFecha` al formatear. |

Resumen del diff en `_escribirPlantillas` (ambas copias):

```diff
-    _cachePlantillaGuardar(t.id, Object.assign({}, publicado, { publicadoEn: new Date() }));
+    // FVPUB: el Timestamp tiene la misma forma que una lectura real (toDate/toMillis),
+    // así todos los lectores de la caché compartida leen la fecha sin distinguir el origen.
+    _cachePlantillaGuardar(t.id, Object.assign({}, publicado, { publicadoEn: firebase.firestore.Timestamp.now() }));
```

Resumen del diff en `cargarEstadoPublicacion` (ambas copias):

```diff
-      const cuando = d.publicadoEn && d.publicadoEn.toDate ? d.publicadoEn.toDate().toLocaleString('es-CL') : 'fecha desconocida';
+      const msPub = PES5_PLANTILLA.msDeFecha(d.publicadoEn);
+      const cuando = msPub != null ? new Date(msPub).toLocaleString('es-CL') : 'fecha desconocida';
```

## Lectores de `publicadoEn` en `tsc-src/js/`

Búsqueda con `rg -n "publicadoEn" tsc-src`: 18 coincidencias en 6 archivos.
Se listan todos los lectores reales y lo que se hizo con cada uno.

| Archivo · función | Cómo lee | Resultado |
|---|---|---|
| `pes5-tool.js` · `_leerPublicadaDeEquipo` (~3265) | `PES5_PLANTILLA.msDeFecha(data.publicadoEn)` sobre `_cachePlantillaDoc(teamId)` | Ya usaba `msDeFecha`. Con `msDeFecha` aceptando `Date` y la caché guardando Timestamp funciona en ambos casos. Sin cambio en esa línea. |
| `pes5-tool-main.js` · `_leerPublicadaDeEquipo` (~3081) | Igual que la 2.0 | Igual. Sin cambio en esa línea. |
| `pes5-tool.js` · `cargarEstadoPublicacion` (~3727) | Antes solo `d.publicadoEn.toDate` | **Cambiado** a `msDeFecha` + `new Date(ms).toLocaleString('es-CL')`. |
| `pes5-tool-main.js` · `cargarEstadoPublicacion` (~3536) | Antes solo `d.publicadoEn.toDate` | **Cambiado** igual que la 2.0. |
| `mejoras-page.js` · `_hayAplicadoSinPublicar` (~1064) | `PES5_PLANTILLA.msDeFecha(pub.data().publicadoEn)` con lectura directa de Firestore (`pub.get()`), no de la caché compartida | Ya usaba `msDeFecha`; sigue correcto para Timestamp y ahora también para `Date`. Sin cambio. |
| `mejoras-page-main.js` · `_hayAplicadoSinPublicar` (~798) | Igual que la 2.0 | Sin cambio. |

Las demás coincidencias son comentarios o usos internos de `msDeFecha`
(`aplicadosDespuesDePublicar`) dentro de `pes5-plantilla.js` y
`pes5-plantilla-main.js`, ya cubiertos. `formacion-vivo.js` no lee
`publicadoEn`: solo usa la caché compartida para jugadores/formación.

## Revisión de escritores de `PES5_PLANTILLAS_CACHE` y flujos de publicación

- Único lugar que escribe entradas con fecha en `PES5_PLANTILLAS_CACHE`:
  `_cachePlantillaGuardar` llamado desde `_escribirPlantillas` (2.0 y `-main`).
  Ambos corregidos a `firebase.firestore.Timestamp.now()`.
- `formacion-vivo.js` define `guardarPlantillaCache`, pero no tiene llamadas
  (búsqueda sin resultados). No escribe fechas en la caché.
- Flujo «Publicar save» (`_prepararPublicarSave` / `ptPublicarSaveClick` /
  `_ejecutarPublicarSave`, alrededor de `pes5-tool.js` ~4200 y
  `pes5-tool-main.js` ~4100) reutiliza `_escribirPlantillas`; ya queda cubierto.
- `vivo-estado.js`: `escribir()` manda
  `firebase.firestore.FieldValue.serverTimestamp()` a Firestore y no copia ese
  sentinel a ninguna caché local. Su lector `claveHora` ya maneja `toMillis`,
  `Date` y string. Sin cambios necesarios.
- Se confirmó en el bundle oficial `firebase-firestore-compat.js` 12.14.0 que
  `firebase.firestore.Timestamp` está expuesto en el namespace compat.

## Tests

Nuevo `tools/test-fvpub.js`:

- `msDeFecha(new Date(x)) === x`, `new Date('fecha inválida')` → `null`,
  `new Date(NaN)` → `null`; Timestamp-like (`toMillis` y `toDate`), ISO y número
  siguen funcionando. Para la copia 2.0 y para `-main`.
- Flujo simulado: entrada de caché escrita como la escribe ahora la Tool
  (`publicadoEn` Timestamp) → `msDeFecha` da el ms correcto y
  `vistaDelPedido(ms, msDeFecha(pedido.creadoEn))` con un pedido posterior
  devuelve `null` (no rechaza). Para 2.0 y `-main`.
- Comprobación estática de `pes5-tool.js` y `pes5-tool-main.js`:
  `_escribirPlantillas` guarda `firebase.firestore.Timestamp.now()` (y ya no
  `new Date()`), y `cargarEstadoPublicacion` usa
  `PES5_PLANTILLA.msDeFecha(d.publicadoEn)` sin depender solo de `.toDate`.

Resultados (todo ejecutado el 2026-12-17):

| Comando | Resultado |
|---|---|
| `node --test tools/test-fvpub.js` | 5 tests: 5 pass, 0 fail |
| `node --test tools/test-pedidos-desde.js` | 17 tests: 17 pass, 0 fail |
| Todos los `tools/test-*.js` excepto `test-jugador-completo.js` | 95 archivos: 95 OK, 0 FAIL |
| `python -B -m pytest tools/pes5 -q -p no:cacheprovider` | 168 passed, 24 subtests passed |
| `node scripts/csp.mjs --check` | `[csp] firebase.json OK` |
| `node scripts/smoke-parity.mjs` | `PARIDAD: OK` (0 diferencias tsc-src/dist) |
| `node scripts/audit-wiring.mjs` | 0 handlers rotos |

## Verificación en sandbox

- Servicios ya levantados comprobados sin reiniciar ni resembrar: sitio en
  `localhost:3001`, Firestore `:8080` y Auth `:9099` respondieron 200. No se
  abrió ni cerró el juego. No se usó `localhost:3000`.
- Verificación en Node con `vm` usando el código real de las dos copias de la
  Tool (funciones extraídas: caché, `_escribirPlantillas`,
  `_leerPublicadaDeEquipo`, `_motivoSinVistaPublicada` y
  `cargarEstadoPublicacion`), con stubs de Firestore/DOM y sin escribir al
  emulador:
  1. Publicar plantilla de Malvinas Juniors (id 7) → la entrada de
     `PES5_PLANTILLAS_CACHE` queda con un objeto que tiene `toDate` y
     `toMillis`.
  2. Pedido del presidente creado después → `_leerPublicadaDeEquipo` obtiene
     `ms` igual al `toMillis()` cacheado y `_motivoSinVistaPublicada` devuelve
     `null` (no lo rechaza).
  3. `cargarEstadoPublicacion` pinta la fecha real con `toLocaleString('es-CL')`
     y «al día»; no aparece «fecha desconocida».
  4. El script pasó para 2.0 y para `-main` (`FVPUB sandbox check: OK`).

## Pasos para Jimbo

1. En el sandbox, abrir la Tool, cargar el save y publicar con **Publicar
   plantillas** o **«Publicar save»**. **No** pulsar «Actualizar datos» después.
2. Con el presidente (en otra pestaña o dispositivo) enviar un pedido de
   formación por defecto u otro pedido de un equipo recién publicado.
3. El admin aprueba en **Tool → Pedidos** sin pulsar «Actualizar datos».
   El pedido debe quedar `aplicado` (no `rechazado`), y la lista de **Publicar
   plantillas** debe mostrar la fecha/hora real con «al día», no «fecha
   desconocida».
4. Nota: el pedido que Jimbo ya vio como `rechazado` en Firestore antes de este
   arreglo no vuelve a quedar pendiente por sí solo; para probar, el presidente
   debe enviar un pedido nuevo después de publicar.
