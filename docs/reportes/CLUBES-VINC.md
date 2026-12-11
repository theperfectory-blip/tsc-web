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

## Rediseño: columna «Clubes» en Admin › Usuarios

- Se reemplazaron las columnas «Club vinculado» (select) y «Otros clubes» por una sola columna «Clubes». El resto de la tabla no cambió. La cabecera explica que la estrella marca el club que preside hoy.
- El club activo (`users.teamId`) es un chip con borde y fondo dorados, estrella rellena dorada (aria «Club activo»), nombre y × para quitarlo.
- Los expresidentes (`clubesVinculados`) son chips grises con estrella vacía a la izquierda (title y aria «Marcar como club activo»), nombre, la marca «ex» y ×.
- Estrella vacía: ese club pasa a `teamId` y el activo anterior entra como expresidente. Usa la ruta de escritura de siempre (`_uaApplyTeam`, un batch), ahora con la lista de expresidentes en el mismo batch. Si otra cuenta ya tiene ese club, se mantiene la confirmación «¿Mover el club a esta cuenta?». Se mantiene el criterio de email verificado (o uno mismo): si no se cumple, toast y nada se escribe.
- × en el activo: equivale a «sin club» (`teamId` null). Los expresidentes se mantienen. × en un expresidente: lo saca de `clubesVinculados`.
- «+»: botón redondo de borde punteado. Se abre en línea en la misma fila: select «Elegir club…» (sin los clubes que ya tiene), check dorado para confirmar y × para cancelar. Sin club activo, el club agregado pasa a activo; con uno, entra como expresidente. Sin botones GUARDAR/CANCELAR grandes.
- Sin clubes: texto gris «Sin club» y el «+».
- Lógica nueva en `tsc-src/js/clubes-vinc.js`: `marcarActivo(lista, nuevoId, activoAnterior)` y `alAgregar(lista, teamId, activo)`, con sus validaciones (máximo de 5, sin repetidos, sin el activo). `tools/test-clubes-vinc.js` pasa 16 casos.
- Verificado en el sandbox como admin, sobre la propia fila del admin (que sí puede asignarse), con los flujos reales:
  - agregar sin activo: el club queda activo;
  - marcar un expresidente como activo: el activo anterior pasa a expresidente;
  - quitar el activo: queda sin club, y los expresidentes se mantienen;
  - quitar un expresidente: sale de la lista.
  - La fila del presidente (email sin verificar) no permite marcar activo: el cambio queda bloqueado y la base no cambia.
  - La tabla muestra la columna «Clubes» con el chip dorado, los expresidentes y el «+».
- Dato de prueba: la fila del admin en el sandbox quedó con el expresidente 72, como estaba.
- Checks: `tools/test-clubes-vinc.js` sin fallos; `build-web` OK, `smoke-parity` PARIDAD OK, `csp --check` OK, `audit-wiring` con 0 rotos e IDs 3 (`MS-2.3-cableado.md` restaurado).
