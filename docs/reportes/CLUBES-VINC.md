# CLUBES-VINC · otros clubes de un presidente

Feature aprobada por Jimbo (diseño en el artefacto VyGBBdkyb1RS9W1QJvf72j). Worktree `emparejar-80` (dev), sin commit y sin deploy.

## Datos

- `users/{uid}.clubesVinculados = [{ teamId:number, relacion:'ex'|'preside' }]`, máximo 5.
- Solo lo escribe el admin. `teamId` sigue siendo el equipo ACTIVO: permisos, mejoras, pedidos y coins no cambian.
- Reglas (`firebase/firestore.rules`): no se tocaron. El admin ya puede actualizar `users/{uid}` (la regla de update `isAdmin() && adminTeamChangeOk(uid)` no restringe campos y `teamId` no cambia). El presidente puede leer su propio documento, que incluye el campo, y no puede escribirlo (su allowlist no lo incluye). No hay nada que desplegar en reglas.

## Lógica pura

- `tsc-src/js/clubes-vinc.js` (`CLUBES_VINC`, cargado en `index.html` antes de `users-admin.js`):
  - `normalizar(lista)`: descarta entradas inválidas y repetidas (gana la primera), y corta en 5.
  - `agregar(lista, teamId, relacion, teamIdActivo)`: no deja vincular el equipo activo, un club repetido, una relación desconocida ni pasar del máximo. Devuelve `{ ok, lista, motivo }`.
  - `quitar`, `relacionDe`.
  - Etiquetas: admin «Expresidente» / «También preside»; perfil «EXPRESIDENTE» / «TAMBIÉN PRESIDE».
- Tests: `tools/test-clubes-vinc.js` (8 casos).

## Admin › Usuarios (`tsc-src/js/users-admin.js`)

- Columna nueva «Otros clubes» entre «Club vinculado» y «Bloquear edición».
- Chips «<Nombre> · Expresidente» o «<Nombre> · También preside», con × para quitar.
- Botón «+» (Lucide) que abre un selector chico (club y relación) con «Guardar» y «Cancelar». Se oculta al llegar a 5.
- Handlers: `adminAbrirSelectorClub`, `adminAgregarClubVinculado`, `adminQuitarClubVinculado`. Guardan con `update` en `users/{uid}`, muestran toast y vuelven a pintar la tabla. El nombre sale con `escHtml`.

## Perfil (`tsc-src/js/profile.js`)

- Línea «OTROS CLUBES» debajo de «Forma reciente», solo si hay clubes vinculados. Cada chip tiene escudo (o iniciales), nombre y la píldora de relación.
- Tocar un chip abre ese club en solo lectura (`profileVerClub(teamId, relacion)`):
  - Cabecera con el escudo, los colores y el nombre de ese club. La píldora de rol dice «EXPRESIDENTE» o «TAMBIÉN PRESIDE» en lugar de «Presidente».
  - La tarjeta de estadísticas, la Forma reciente y la Vitrina son las de ese `teamId`.
  - «Ver ficha de <club>» abre su ficha.
  - «Mejorar jugadores con YunaCoins» queda deshabilitado con candado y la nota «Solo tu equipo activo».
  - No hay input de escudo ni campo de nombre.
  - «Otros clubes» muestra el club activo como chip «ACTIVO» para volver, y el club que se mira queda marcado.
  - El pie muestra «Volver a <equipo activo>» en lugar de «Guardar cambios».
- Decisiones:
  - En la vista de otro club se ocultan «Club» y «Mi cuenta». Ambas editan el equipo activo (nombre, escudo) o la cuenta, y «Guardar cambios» no aplica a la vista de otro club.
  - Abrir el perfil (`openProfile`) y cerrarlo (`_onProfileClose`) siempre vuelven al club activo.
  - La sección «Admin» (si el usuario es admin) se mantiene: no depende del equipo.

## Verificado en el sandbox

- Como admin, en Usuarios: se vinculan «MALVINAS JUNIORS CA» como Expresidente y «LA BOLSA FC» como También preside al presidente de prueba (equipo activo FK TUPADRE). La base guarda `[{teamId:1,relacion:'ex'},{teamId:10,relacion:'preside'}]` y la tabla muestra los dos chips.
- Como presidente, a 375 px: la línea «Otros clubes» aparece con los dos chips. Tocar Malvinas muestra «EXPRESIDENTE», sin input de escudo ni de nombre, «Mejorar» deshabilitado, el chip ACTIVO y el pie «Volver a FK TUPADRE». Tocar La Bolsa muestra «TAMBIÉN PRESIDE». «Volver» restaura la vista del club activo (Presidente, Mejorar habilitado, Guardar cambios).

## Checks

- Tests `tools/test-*.js` (salvo `test-jugador-completo`) sin fallos, incluido `tools/test-clubes-vinc.js`.
- `audit-wiring` rotos 0 (`MS-2.3-cableado.md` restaurado), `build-web` OK, `smoke-parity` PARIDAD OK, `csp --check` OK.

## Ajuste: sin «También preside» (todos son expresidentes)

- Se eliminó la relación «También preside». Todos los clubes vinculados son de expresidente.
- Datos: cada entrada se guarda como `{ teamId, relacion: 'ex' }`. Al leer, una entrada vieja con `relacion: 'preside'` se trata como expresidente. No hace falta migrar, y el dato de prueba de La Bolsa del sandbox sigue sirviendo.
- Admin › Usuarios: el «+» solo pide el equipo (sin selector de relación). Los chips dicen «<Nombre> · Ex».
- Perfil: la línea «Otros clubes» muestra «Expresidente» en cada chip, y la vista del club muestra la píldora «EXPRESIDENTE».
- Lógica (`tsc-src/js/clubes-vinc.js`): `agregar(lista, teamId, teamIdActivo)` ya no recibe relación. Nuevos `estaVinculado` y `etiquetaCorta`. `RELACION` es `'ex'`.
- Tests: `tools/test-clubes-vinc.js` (9 casos), incluido el caso de la entrada vieja «preside».
- Checks: `tools/test-clubes-vinc.js` sin fallos; `build-web` OK, `smoke-parity` PARIDAD OK, `csp --check` OK, `audit-wiring` con 0 rotos. El resto de la suite no se volvió a correr tras este ajuste.
- No se verificó en el sandbox después de este ajuste.
