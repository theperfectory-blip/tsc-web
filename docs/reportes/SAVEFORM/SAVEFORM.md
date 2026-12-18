# SAVEFORM · La formación por defecto escrita en el save no coincide con la web

## Resumen

El juego lee el save correcto: `Documents\KONAMI\Pro Evolution Soccer 5\save\folder1\KONAMI-WIN32PES5OPT`. La Tool escribió en ese mismo archivo, pero la táctica parcial del pedido llevaba `prof` viejos de un borrador táctico guardado en `localStorage` (`tsc_ep_formation_1_tactica`) y `aplicarFormacionPedido` los aplicó **después** de las posiciones explícitas de `formacion.slots`. Por eso el save escrito y el juego tienen el esquema 3-4-3 y los laterales buenos, pero 8 de las 10 profundidades de campo son las viejas (los puntos del juego quedan desordenados).

El arreglo aplicado está en `tsc-src/js/pes5-editor.js`: al aplicar un pedido, la táctica parcial ya no pisa `prof`, `lat`, `pos` ni `posNombre` de las casillas; las posiciones mandan solo desde `formacion.slots`. También se agrega `tools/test-saveform.js` con el ida y vuelta modelo → bytes → decodificar y la regresión de este caso. Los parches para la web (borrador viejo y sigla `LIB` del líbero) quedan propuestos en la sección 6 porque viven en archivos que está editando LECT2.

No se modificó, movió ni sobrescribió ningún save del juego, ni se tocó el juego o el puente. Las copias para analizar están en `C:\Users\Administrator\AppData\Local\Temp\saveform\`.

## 1. Saves localizados (solo lectura)

| Archivo | Fecha local | Tamaño | SHA-256 | Qué es |
|---|---:|---:|---|---|
| `C:\Users\Administrator\Documents\KONAMI\Pro Evolution Soccer 5\save\folder1\KONAMI-WIN32PES5OPT` | 2026-12-16 21:07:12 | 1.250.304 | `90d25466632a96d881f4fb70e512e1b8e95800257f1fb921b607048e455ea33b` | Save actual; lo escribió la Tool y es el que carga PES5 |
| `...\folder1\backups-tsc\KONAMI-WIN32PES5OPT.20261216-210712.bak` | 2026-12-16 21:07:12 | 1.250.304 | `c937bfa77aef95170084cc526a673d36b4b59e8bc646c1c0179beea9eecf1dfe` | Copia previa que hizo la Tool antes de escribir: Malvinas en 4-4-2 |
| `...\respaldo_estab1_20261210\KONAMI-WIN32PES5OPT.20261210-022819.bak` | 2026-12-10 01:09:14 | 1.250.304 | — | Respaldo viejo: Malvinas en 4-4-2 |
| `D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tools\pes5\test-save-copy\KONAMI-WIN32PES5OPT` | 2026-11-26 19:10:32 | 1.250.304 | — | Copia de prueba de noviembre: Malvinas en 4-4-2 |
| `...\folder2\KONAMI-WIN32PES5*` | 2026-12-06 | varios | — | Saves de copa de la carpeta 2; no son el option file de Malvinas |

No hay otro `KONAMI-WIN32PES5OPT` que el juego pueda cargar: la búsqueda en `Documents`, `Program Files`, `Program Files (x86)`, `ProgramData`, `AppData`, `D:`, escritorios y descargas encontró solo las copias de arriba (más una copia vieja de `D:\Users\Jonathan\Documents\KONAMI\...` del 05-11-2026, también 4-4-2). La carpeta de instalación `C:\Program Files (x86)\KONAMI\Pro Evolution Soccer 5` no tiene save propio.

El juego lee `folder1\KONAMI-WIN32PES5OPT`:

- El proceso `PES5.exe` arrancó a las 21:07:18, 6 s después de la escritura del save (21:07:12).
- Al decodificar ese archivo, los puntos y colores del minimapa de la captura del juego coinciden byte a byte con su bloque principal: los tres azules quedan en `prof 7/7/9` (Sosa, Samuel y Mateo), el verde de Fernando Arce en `prof 9, lat 77` pegado al área propia, y los rojos en `prof 34/34/45`. El backup previo es 4-4-2 y no coincide con la captura.

### Save que generó la Tool

La Tool no dejó una descarga aparte ni un save publicado en otro lugar:

- `pes5_config/save` respondió `404` en el emulador (`127.0.0.1:8080`, proyecto `tsc-web-yuna`, `Authorization: Bearer owner`).
- `pedidos_pes5` está vacío (GET de la colección) y no hay documentos de pedidos pendientes.
- No se encontró ningún `KONAMI-WIN32PES5OPT` en `Downloads`.
- La Tool escribió en el lugar elegido con `PES5_SAVE.escribir`: la prueba es `backups-tsc\KONAMI-WIN32PES5OPT.20261216-210712.bak` (copia previa a la escritura, 4-4-2), y a los 2 segundos publicó `pes5_plantillas/1` en el emulador con el contenido leído del save recién escrito (`publicadoEn: 2026-12-17T00:07:14Z`, `publicadoPor: admin@emu.test`).

`pes5_plantillas/1` (GET del emulador) tiene exactamente la misma formación principal que el save actual: `formacion.nombre: "4-5-1"`, `prof [1,7,7,9,9,26,29,29,34,34,45]`, `lat [null,73,53,32,77,61,42,26,73,32,53]`, `sistemaDef: 1`, `liberoSlot: 1`, `nivel: 3`, `linea: 1`, `presion: 0`, `fueraJuego: 1`, `contra: 0`, las mismas flechas, actitudes, estrategia y lanzadores. Es la publicación posterior a la escritura, no una fuente distinta del save.

## 2. Formación de Malvinas decodificada

Decodificado con `tools/pes5/pes5-crypt.js` y `tsc-src/js/pes5-editor.js` en Node con `vm`, club 132 (`MAL`, `MALVINAS JUNIORS CA`), registro en `716932 + 132 × 628 = 799828`.

### Tabla casilla por casilla (bloque principal)

`web` es lo que muestra la captura de la web (`5_juego_vs_web.png`): columnas de profundidad medidas sobre la cancha (9 en la defensa, 26 en el medio, 43 en el ataque; el arquero se dibuja en la columna 2 pero se guarda en 1). Los laterales son los mismos en la web y en el save. `save escrito` son los bytes actuales de `folder1`; `save que lee el juego` es el mismo archivo, confirmado contra los puntos del minimapa del juego (el juego además muestra `LIB` en Sosa y el esquema `3-4-3`, porque `sistemaDef = 1` y `liberoSlot = 1`).

| Casilla | Jugador | Dorsal | Web: prof / lat / sigla | Save escrito: prof / lat / sigla | Save que lee el juego | Coincide |
|---:|---|---:|---|---|---|---|
| 0 | Fillol | 24 | col 2 (guardado 1) / sin lat / PT | 1 / sin lat / PT | 1 / sin lat / PT | Sí |
| 1 | Leonardo Sosa | 6 | 9 / 73 / CT (debe mostrarse LIB) | 7 / 73 / CT | 7 / 73 / CT (muestra LIB) | **No** (prof) |
| 2 | Samuel | 25 | 9 / 53 / CT | 7 / 53 / CT | 7 / 53 / CT | **No** (prof) |
| 3 | Mateo Ibarra | 4 | 9 / 32 / CT | 9 / 32 / CT | 9 / 32 / CT | Sí |
| 4 | Fernando Arce | 8 | 26 / 77 / CC | 9 / 77 / CC | 9 / 77 / CC | **No** (prof) |
| 5 | Redondo | 23 | 26 / 61 / CC | 26 / 61 / CC | 26 / 61 / CC | Sí |
| 6 | $Jaider | 28 | 26 / 42 / CC | 29 / 42 / CC | 29 / 42 / CC | **No** (prof) |
| 7 | Enzo Penlontich | 3 | 26 / 26 / CC | 29 / 26 / CC | 29 / 26 / CC | **No** (prof) |
| 8 | Óscar Ferreira | 10 | 43 / 73 / ED | 34 / 73 / ED | 34 / 73 / ED | **No** (prof) |
| 9 | $Kocmoc | 19 | 43 / 32 / EI | 34 / 32 / EI | 34 / 32 / EI | **No** (prof) |
| 10 | $HechiceroCesar | 26 | 43 / 53 / DC | 45 / 53 / DC | 45 / 53 / DC | **No** (prof) |

### Datos de control del save actual

- **Orden (`rec+4..35`)**: `0,1,2,...,31` (permutación identidad; jugador de la casilla `i` = índice de plantel `i`).
- **Plantel (slots 0..10)**: `1323 Fillol`, `696 Leonardo Sosa`, `979 Samuel`, `4415 Mateo Ibarra`, `76 Fernando Arce`, `1329 Redondo`, `4427 $Jaider`, `465 Enzo Penlontich`, `4428 Óscar Ferreira`, `713 $Kocmoc`, `699 $HechiceroCesar`. Los 11 titulares quedaron en los slots 0..10 tras `ordenarTitulares`.
- **Sistema y líbero**: `sistemaDef = 1` (Líbero), `liberoSlot = 1` (Sosa).
- **Ajustes**: `nivel = 3`, `linea = 1`, `presion = 0`, `fueraJuego = 1`, `contra = 0`.
- **Flechas de ataque (8 bytes por casilla, orden del save)**: `00000000 | 00011000 | 00000000 | 00000000 | 00000000 | 00001000 | 00001000 | 00001000 | 00010010 | 00001000 | 00000000`.
- **Actitud defensiva**: `0,1,0,0,0,1,1,1,2,2,0`.
- **Estrategia**: botones `[9,3,4,5]`, modo `1` (semi-automático).
- **Lanzadores y capitán**: córner izq. `0`, córner der. `6`, TL largo `9`, TL corto `9`, penal `8`, capitán `5`.
- **Bloques A y B**: quedan con la 4-4-2 anterior; no se tocaron.

Backup previo (`backups-tsc\...20261216-210712.bak`), misma estructura: Malvinas 4-4-2, `prof [1,10,10,11,12,17,24,24,32,45,42]`, `lat [null,63,40,85,18,53,73,36,53,61,38]`, `posNombre [PT,CT,CT,DD,DI,CCD,CDR,CC,MP,DC,SD]`, `sistemaDef 0`, `liberoSlot 0`, `nivel 2`, `linea 2`, y `pos` códigos canónicos de 4-4-2.

## 3. Comparación con lo que la web quería escribir

La captura de la web muestra el 3-4-3 limpio: tres defensas en la columna 9, cuatro medios en la columna 26 y tres delanteros en la columna 43; los laterales son los de la tabla anterior y el plantel sale en el mismo orden. Ese modelo coincide con la formación que arma el editor por defecto a partir de `FORM.draft` (posiciones) y cuya parte táctica viaja aparte como `tactica`.

En el emulador, la consulta GET a `pes5_plantillas/1` después de la escritura devuelve el save ya corrupto (no la intención original), así que sirve para confirmar la publicación posterior, no como fuente de la formación deseada. El pedido original ya no está en `pedidos_pes5` (colección vacía). La evidencia de lo que estaba pasando en la sesión de la web quedó en el almacenamiento local del navegador de esa prueba.

## 4. Causa encontrada

La causa es la mezcla de dos cosas:

1. **La web restauró un borrador táctico viejo desde `localStorage`** (`tsc_ep_formation_1_tactica` en el perfil Brave usado en la prueba; ruta del archivo de LevelDB: `C:\Users\Administrator\AppData\Local\BraveSoftware\Brave-Browser\User Data\Default\Local Storage\leveldb\019503.log`). El valor guardado tenía:

   - `prof`: `[1,7,7,9,9,17,29,29,34,34,45]`
   - `lat`: `[null,63,40,85,18,53,73,36,53,61,38]` (las viejas de la 4-4-2)
   - `posNombre`: `[PT,CT,CT,DD,DI,CCD,CDR,CC,MP,DC,SD]` (también viejas)
   - `actitudDef`, `flechas`, `sistemaDef = 1`, `liberoSlot = 1`, `nivel = 3`, `linea = 1`, `presion = 0`, `fueraJuego = 1`, `contra = 0`, estrategia y lanzadores: **exactamente los valores del save actual**.

   Al abrir la formación por defecto, `mejoras-page.js` hace `FORM_TACTICA = recuperarTacticaLocal(FORMACION_PUBLICADA.formacionCompleta)` y devuelve ese borrador casi entero. Los movimientos de jugadores en la cancha generan operaciones `mover`, pero `aplicarOpsTactica` solo procesa operaciones `campo`: **no actualiza las posiciones de `FORM_TACTICA`**. Los ajustes, flechas y actitudes sí se actualizan en `FORM_TACTICA` porque son operaciones `campo`; las posiciones movidas viven solo en `FORM.draft` (`salidaDefecto().slots`).

2. **Al armar el pedido, `armarTacticaPedido` compara `FORMACION_PUBLICADA.formacionCompleta` contra `FORM_TACTICA` e incluye en el parcial los `prof` viejos que difieren de la publicada.** La cuenta cierra exacta: la publicada anterior (backup 4-4-2) tenía `prof [1,10,10,11,12,17,24,24,32,45,42]`; el borrador viejo tenía `[1,7,7,9,9,17,29,29,34,34,45]`. Difieren en las casillas 1, 2, 3, 4, 6, 7, 8, 9 y 10 (no en la 5, donde ambos valen 17). El pedido llevó `formacion.slots` con las posiciones limpias de la web (`prof` 9/26/43 y los laterales nuevos) **y** `tactica.bloques.principal.slots` con esos `prof` viejos. La Tool ejecutó `escribirFormacionEquipo` con las posiciones limpias y acto seguido `_escribirFormacionCompletaMutable` con el parcial táctico, que sobrescribió `prof` en esas nueve casillas; como la casilla 5 no tenía `prof` en el parcial, conservó el 26 limpio. El resultado decodificado es exactamente `[1,7,7,9,9,26,29,29,34,34,45]`, con los laterales, códigos y flechas limpios.

### Causas descartadas

- **Save equivocado**: no. El juego lee `folder1\KONAMI-WIN32PES5OPT`; la captura del minimapa coincide con sus bytes (incluido Fernando Arce en `prof 9, lat 77`) y el archivo se escribió 6 s antes de abrir PES5. El backup es la 4-4-2 anterior.
- **Escala o ejes invertidos (`prof/lat` vs `x/y`)**: no. Los laterales del save coinciden con los de la web; el juego interpreta `prof` como avance y `lat` como lateral igual que la web (`x = prof·157/48`, `y = lat·95/104`). Solo las profundidades cambiaron.
- **Casillas en otro orden que los jugadores**: no. El orden `rec+4..35` es identidad, el plantel 0..10 tiene a los 11 titulares en el orden pedido y las siglas/laterales de cada casilla corresponden a cada jugador.
- **Bloque táctico distinto (principal vs A/B)**: no. La Tool escribe el bloque principal (`rec+112..282`); A y B siguen con la 4-4-2 vieja y el juego usa el principal.
- **Código de posición sin escribir**: no. Los códigos escritos son los canónicos que resultan de las siglas de la web (`PT=0`, `CT=7`, `CC=19`, `ED=30`, `EI=29`, `DC=36`) en las 11 casillas; el juego muestra 3-4-3 y solo falta la visualización `LIB` en la web (sección 6.2).
- **Variante o esquema que pisa coordenadas**: no. El parcial táctico solo pisó `prof`; el esquema de siglas, laterales, orden, flechas, actitudes, líbero y ajustes llegó bien.

## 5. Arreglo aplicado

En `tsc-src/js/pes5-editor.js`, dentro del editor permitido:

- Se agrega `_extraTacticaSinPosiciones(extra)`: clona la táctica parcial y borra `prof`, `lat`, `pos` y `posNombre` de cada slot de cada bloque. Conserva `flechas`, `actitudDef`, ajustes de bloque, estrategia y lanzadores.
- `aplicarFormacionPedido` aplica `_escribirFormacionCompletaMutable` con esa táctica saneada. De este modo `formacion.slots` es la única fuente de las posiciones (profundidad, lateral y código) del pedido, aunque un pedido viejo o un borrador de la web traiga un parcial táctico con posiciones viejas.

Diff aplicado (además del comentario explicativo):

```diff
--- a/tsc-src/js/pes5-editor.js
+++ b/tsc-src/js/pes5-editor.js
@@
+  // SAVEFORM: la posicion de las 11 casillas viaja en `formacion.slots` del
+  // pedido. La tactica parcial puede venir de un borrador viejo (localStorage)
+  // con prof/lat/pos/posNombre de otras casillas: no debe pisar el pedido.
+  function _extraTacticaSinPosiciones(extra) {
+    if (extra == null || typeof extra !== 'object') return extra;
+    const copia = JSON.parse(JSON.stringify(extra));
+    const bloques = copia && copia.bloques;
+    if (!bloques || typeof bloques !== 'object') return copia;
+    for (const nombre of Object.keys(bloques)) {
+      const bloque = bloques[nombre];
+      if (!bloque || !Array.isArray(bloque.slots)) continue;
+      for (const s of bloque.slots) {
+        if (!s || typeof s !== 'object') continue;
+        delete s.prof;
+        delete s.lat;
+        delete s.pos;
+        delete s.posNombre;
+      }
+    }
+    return copia;
+  }
   function aplicarFormacionPedido(bytes, indiceEquipo, registros, slots, bancaSwaps, extra) {
     const trabajo = Uint8Array.from(bytes);
     const cambios = ordenarTitulares(trabajo, indiceEquipo, registros);
     if (bancaSwaps !== undefined && bancaSwaps !== null) ordenarBancaSwaps(trabajo, indiceEquipo, bancaSwaps); // despues de los titulares
     escribirFormacionEquipo(trabajo, indiceEquipo, slots);
-    if (extra != null) _escribirFormacionCompletaMutable(trabajo, indiceEquipo, extra, { preservarL2: true });
+    if (extra != null) _escribirFormacionCompletaMutable(trabajo, indiceEquipo, _extraTacticaSinPosiciones(extra), { preservarL2: true });
     bytes.set(trabajo);
     return cambios;
   }
```

No hizo falta tocar `pes5-editor-main.js`: esa copia (la de no probadores) tiene la firma antigua de `aplicarFormacionPedido` sin parámetro `extra` y ya escribe solo `formacion.slots`; su `pes5-tool-main.js` no arma táctica parcial. `pes5-plantilla.js` y `pes5-plantilla-main.js` no participan del problema.

## 6. Parches propuestos para archivos de LECT2 (no aplicados)

### 6.1. `tsc-src/js/mejoras-page.js`: que la táctica no mande posiciones ni restaure posiciones viejas

Dos cambios chicos, independientes del arreglo de la Tool:

1. En `armarTacticaPedido`, el parcial táctico solo debe comparar `flechas` y `actitudDef` de cada casilla; `prof/lat/pos/posNombre` ya viajan en `formacion.slots` (el borrador `FORM.draft`).

```diff
--- a/tsc-src/js/mejoras-page.js
+++ b/tsc-src/js/mejoras-page.js
@@ -737,7 +737,11 @@ function armarTacticaPedido(publicada, editada) {
       const cambio = { slot: slot.slot };
       let tieneCambios = false;
-      for (const campo of ['prof', 'lat', 'pos', 'posNombre', 'flechas', 'actitudDef']) {
+      // La posición de las 11 casillas viaja en formacion.slots (FORM.draft).
+      // La táctica parcial solo manda lo táctico: si viene de un borrador
+      // viejo de localStorage, sus prof/lat/pos/posNombre no deben pisar
+      // las posiciones limpias del pedido.
+      for (const campo of ['flechas', 'actitudDef']) {
         const existeCampo = Object.prototype.hasOwnProperty.call(slot, campo);
         if (existeCampo && !igual(slotAnterior[campo], slot[campo])) {
           cambio[campo] = slot[campo];
```

2. En `recuperarTacticaLocal(base)`, al restaurar el borrador local, las posiciones de cada bloque se toman de `base` (la formación publicada actual) y del borrador local solo se conservan `flechas` y `actitudDef` por casilla. Así un borrador de una sesión anterior no deja `prof/lat/pos` viejos en `FORM_TACTICA` al abrir.

```diff
--- a/tsc-src/js/mejoras-page.js
+++ b/tsc-src/js/mejoras-page.js
@@ -709,6 +709,24 @@ function recuperarTacticaLocal(base){
     guardada.formatoTactica = FORMATO_TACTICA;
   }
+  // SAVEFORM: el borrador local solo conserva lo táctico. Las posiciones
+  // (prof/lat/pos/posNombre) salen siempre de la formación publicada actual.
+  Object.keys(guardada.bloques || {}).forEach(function(nombre){
+    const bloque = guardada.bloques[nombre];
+    const baseBloque = base.bloques && base.bloques[nombre];
+    if (!bloque || !baseBloque || !Array.isArray(bloque.slots)) return;
+    bloque.slots = bloque.slots.map(function(s){
+      const deBase = (baseBloque.slots || []).find(function(x){ return Number(x && x.slot) === Number(s && s.slot); });
+      if (!deBase) return s;
+      return Object.assign({}, deBase, {
+        flechas: Array.isArray(s.flechas) ? s.flechas.slice() : (deBase.flechas || []).slice(),
+        actitudDef: s.actitudDef != null ? s.actitudDef : deBase.actitudDef,
+      });
+    });
+  });
   guardada.formatoTactica = FORMATO_TACTICA;
   return guardada;
 }
```

Con el arreglo de la sección 5 ya alcanza para que un pedido con parcial viejo no rompa el save; estos dos cambios además limpian el borrador en el origen y evitan que la próxima vez se sigan mandando posiciones viejas.

### 6.2. `tsc-src/js/formacion-vivo.js`: mostrar `LIB` al líbero en la web

Dónde se calcula la sigla mostrada hoy:

- **Plantel**: `filaHTML(m, casilla, ...)` toma `const pos = enOnce ? m.slots[casilla].pos : ...` y `const linea = ... SIGLA_LINEA[m.slots[casilla].pos]`. Ese `pos` sale directo del bloque guardado (`CT`), sin mirar `m.aj.sistema` ni `m.aj.libero`.
- **Cancha**: la capa de siglas llama `posicionCapaPrevia(m, i)`, que devuelve `m.slots[i].pos` (o el `pos` de la vista previa de variante); `capaInteriorHTML` dibuja ese texto en `.fv-sig`. Los `title`/`aria-label` de los puntos y la cabecera de Config. individual también usan `s.pos`.
- **Cambio instantáneo**: `fvAjuste` (sistema defensivo) y `fvLibero` (lista de líbero) actualizan `m.aj.sistema`/`m.aj.libero` antes de llamar a `pintar()`, y `pintar()` vuelve a armar el plantel y la cancha. Por eso, si la sigla mostrada se calcula con esos dos campos, cambia al instante al cambiar el sistema o el líbero.

Regla propuesta: para una casilla `casilla > 0`, si `m.aj && Number(m.aj.sistema) === 1 && Number(m.aj.libero) === casilla`, la sigla visible es `LIB` (también en las capas/títulos que muestran sigla); el `s.pos` guardado no se toca y sigue siendo el código de posición del save. El azul de línea corresponde a `SIGLA_LINEA.LIB = 'def'`, que ya existe en el mapa de líneas.

Parche propuesto (se usa una expresión por casilla en vez de un helper nuevo para no romper los tests que recortan funciones por bloques con `vm`):

```diff
--- a/tsc-src/js/formacion-vivo.js
+++ b/tsc-src/js/formacion-vivo.js
@@ -1766,9 +1766,10 @@ function puntosCanchaHTML(m, o){
   const v = !!o.vertical;
   if (o.rival){
     return m.slots.map(function(s, i){
       const x = u.pctX(s.x, s.y, v), y = u.pctY(s.x, s.y, v);
       const nombre = nombreDe(m, m.orden[i]);
-      return '<span class="ep-pitch-dot rv' + (i === 0 ? ' gk' : '') + '" style="left:' + x + '%;top:' + y + '%;" title="' + escA(nombre + ', ' + s.pos) + '"></span>';
+      const pos = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) ? 'LIB' : s.pos;
+      return '<span class="ep-pitch-dot rv' + (i === 0 ? ' gk' : '') + '" style="left:' + x + '%;top:' + y + '%;" title="' + escA(nombre + ', ' + pos) + '"></span>';
     }).join('');
   }
@@ -1787,8 +1788,9 @@ function puntosCanchaHTML(m, o){
     const actualProf = s.prof != null ? Number(s.prof) : Number(s.x);
     const cambiaRapida = profRapida != null && Math.abs(Number(profRapida) - actualProf) >= 0.5;
     const nombre = nombreDe(m, idx);
-    const etiqueta = nombre + ', ' + s.pos;
+    const pos = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) ? 'LIB' : s.pos;
+    const etiqueta = nombre + ', ' + pos;
     const dorsal = dorsalTexto(jugadorDe(m, idx));
@@ -1893,6 +1895,9 @@ function posicionCapaPrevia(m, i){
+  // La sigla visible del líbero sale de los ajustes; el código guardado no se toca.
+  if (m && m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) return 'LIB';
   const p = D.prev;
   if (m === D.mio && p && p.tipo === 'variante' && Array.isArray(p.puntos)){
     const pt = p.puntos.find(function(x){ return x.casilla === i; });
     if (pt && pt.pos) return pt.pos;
   }
   return m.slots[i].pos;
 }
@@ -2118,6 +2123,7 @@ function posInfoHTML(){
+  const posVisible = (m.aj && Number(m.aj.sistema) === 1 && i > 0 && Number(m.aj.libero) === i) ? 'LIB' : s.pos;
   return '<div class="fv-info-slot fv-info-jugador"><div class="ep-pitch-info fv-info-sel fv-jugador-linea">'
@@
-    + '<details class="fv-possel" aria-label="Posición"><summary class="fv-poschip" aria-label="Posición">' + esc(s.pos) + chevronAbajo + '</summary></details>'
+    + '<details class="fv-possel" aria-label="Posición"><summary class="fv-poschip" aria-label="Posición">' + esc(posVisible) + chevronAbajo + '</summary></details>'
@@ -2643,8 +2649,9 @@ function individualHTML(){
     const idx = m.orden[casilla];
     const jugador = jugadorDe(m, idx);
     const dorsal = dorsalTexto(jugador);
-    const lineaInd = SIGLA_LINEA[s.pos] || 'mid';
+    const posVisible = (m.aj && Number(m.aj.sistema) === 1 && casilla > 0 && Number(m.aj.libero) === casilla) ? 'LIB' : s.pos;
+    const lineaInd = SIGLA_LINEA[posVisible] || 'mid';
@@
-      + '<span class="fv-sigla-linea ep-line-' + lineaInd + '">' + esc(s.pos) + '</span>'
+      + '<span class="fv-sigla-linea ep-line-' + lineaInd + '">' + esc(posVisible) + '</span>'
@@ -3020,8 +3027,10 @@ function filaHTML(m, casilla, indice, seccion, soloLectura){
   const nombre = nombreDe(m, indice);
   const enOnce = casilla <= 10;
   const jugador = jugadorDe(m, indice);
-  const pos = enOnce ? m.slots[casilla].pos : (PPRINCIPAL_SIGLA[jugador && jugador.primaryPos] || (jugador && jugador.primaryPos) || '—');
-  const linea = enOnce ? (SIGLA_LINEA[m.slots[casilla].pos] || 'mid') : (PPRINCIPAL_LINEA[jugador && jugador.primaryPos] || 'mid');
+  const esLibero = enOnce && m.aj && Number(m.aj.sistema) === 1 && casilla > 0 && Number(m.aj.libero) === casilla;
+  const pos = enOnce ? (esLibero ? 'LIB' : m.slots[casilla].pos) : (PPRINCIPAL_SIGLA[jugador && jugador.primaryPos] || (jugador && jugador.primaryPos) || '—');
+  const linea = enOnce ? (SIGLA_LINEA[pos] || 'mid') : (PPRINCIPAL_LINEA[jugador && jugador.primaryPos] || 'mid');
```

Nota: si en el futuro se prefiere un helper único (`siglaVisible(m, casilla, s)`), conviene agregarlo junto a `esPortero` y actualizar los recortes de tests que cargan esas funciones en `vm`; la versión de arriba con la condición repetida mantiene compatibles los tests actuales que aíslan `filaHTML`, `capaInteriorHTML`, `posicionCapaPrevia`, `individualHTML` y `posInfoHTML`.

No hace falta cambiar `mejoras-page.js` para esta sigla: la pantalla de formación por defecto usa `formacion-vivo.js` para la cancha y el plantel. Si se quisiera cubrir también la tarjeta vieja de Mejoras, habría que reemplazar `sp.pos` por la misma regla en `captura`/`etiqueta`, pero no es el camino de esta pantalla.

## 7. Pruebas

Nuevo `tools/test-saveform.js`:

- Lee `tools/pes5/test-save-copy/KONAMI-WIN32PES5OPT` (no el save real), lo descifra en memoria con `tools/pes5/pes5-crypt.js` y carga `pes5-plantilla.js` + `pes5-editor.js` en Node con `vm`.
- Arma el 3-4-3 de Malvinas (jugadores, `prof 9/26/43`, laterales, siglas, flechas, actitudes, `sistemaDef=1`, `liberoSlot=1`, ajustes, estrategia y lanzadores), lo guarda con `aplicarFormacionPedido` pasando **una táctica parcial con `prof/lat/pos` viejos de la 4-4-2** (el caso que falló), y decodifica con `leerFormacionCompleta` y `leerFormacionEquipo`.
- Comprueba que las 11 casillas decodificadas coinciden en `prof`, `lat`, `pos`, `posNombre`, `flechas` y `actitudDef`; sistema, casilla del líbero, ajustes, estrategia y lanzadores; que el orden de 32 casillas sigue siendo permutación; que los 11 titulares quedan en slots 0..10 y que el jugador de cada casilla 0..10 es el pedido; que A y B no se tocan; y el ida y vuelta literal `modelo` → `escribirFormacionCompleta` → `decodificarFormacionCompleta` = `modelo`.

Resultado: `SAVEFORM: OK`.

Verificación completa pedida:

- `node --check tsc-src/js/pes5-editor.js` y `node --check tools/test-saveform.js`: OK.
- Todos los `tools/test-*.js` salvo `test-jugador-completo.js`: **93/93 OK**, incluido `test-saveform.js`.
- `node scripts/csp.mjs --check`: `[csp] firebase.json OK (2 headers, Content-Security-Policy)`.

No se reconstruyó el sandbox ni se tocaron archivos de LECT2, el juego, el puente o los saves reales.

## 8. Pasos para que Jimbo lo verifique en el juego

1. Aplicar los parches propuestos de la sección 6 (o esperar a que LECT2 cierre). Mientras tanto, el arreglo de `pes5-editor.js` ya protege el save aunque el navegador conserve el borrador viejo.
2. En el navegador de prueba, borrar el borrador viejo de localStorage para ver el flujo limpio: `localStorage.removeItem('tsc_ep_formation_1_tactica')`, y recargar Mejoras. Si no se borra, con los parches de la sección 6 las posiciones de la táctica no se mandan y la web muestra igual las posiciones limpias de `formacion.slots`.
3. Abrir Malvinas Juniors en **Formación por defecto**, revisar que el 3-4-3 muestre los puntos en las columnas 9 (defensas), 26 (medios) y 43 (delanteros), y que en Ajustes equipo → Sistema defensivo esté Líbero con Leonardo Sosa como líbero. La lista del plantel y la cancha deben mostrar **LIB** en Sosa; cambiar el líbero en Ajustes debe cambiar la sigla al instante.
4. Enviar/confirmar la formación y aplicarla en la Tool del admin (o usar el pedido pendiente). La Tool debe dejar la formación principal con `prof` de las casillas 1..10 `[9,9,9,26,26,26,26,43,43,43]`, laterales nuevos, códigos `PT,CT,CT,CT,CC,CC,CC,CC,ED,EI,DC`, `sistemaDef=1`, `liberoSlot=1`, y la posición `LIB` visible en el juego para Sosa.
5. Abrir PES5 y revisar la previa de Malvinas: el minimapa debe mostrar 3 azules en la defensa, 4 verdes en el mediocampo (incluido Fernando Arce en el medio y no atrasado) y 3 rojos en el ataque, con Sosa como LIB en la lista. La captura de control anterior se puede comparar contra `docs/reportes/SAVEFORM/jimbo/5_juego_vs_web.png`.

LISTO SAVEFORM: se confirmó que el juego lee folder1 y que el save escrito coincide, se corrigió en pes5-editor.js para que la táctica parcial no pise las posiciones del pedido, se agregó test-saveform.js y quedaron propuestos los parches de localStorage y LIB para formacion-vivo.js/mejoras-page.js.
