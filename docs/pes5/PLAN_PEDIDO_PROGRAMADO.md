# Plan · Pedido programado para el próximo partido (FV48)

Borrador del coordinador, 2026-12-14, a partir de lo pedido por Jimbo. Se implementa **después del
rediseño (R9)** para no chocar con `formacion-vivo.js`. Ejecutor: DeepSeek.

## Idea
Hoy un presidente solo puede pedir cambios en vivo cuando Luis ya cargó el partido. Con esto, antes del
partido el presidente prepara los cambios en la web, quedan **programados para el próximo partido** y,
cuando Luis abre la alineación de ese partido y la web lo detecta en vivo, se cargan al juego con el
mismo flujo de pedidos de hoy (pausa, escritura ordenada, lectura de vuelta). Nada se escribe en el save.

## Tres modos, bien distinguidos en la UI
| Modo | Cuándo | Qué cambia | Marcaje |
|---|---|---|---|
| Formación por defecto | siempre | el save, para todos los partidos | no |
| **Próximo partido** (nuevo) | sin partido en vivo y con un partido del equipo en el calendario | solo ese partido, al cargarse | **sí** |
| En vivo | partido cargado | al momento | sí |

Cabecera del modo nuevo: «<Equipo> · Próximo partido vs <Rival>» con un chip «PROGRAMADO», distinto del
de en vivo y del borrador por defecto.

## De dónde salen los datos antes del partido
- **Propio:** la plantilla publicada del equipo (formación por defecto del save, como hoy en la fuente
  por defecto) con los pedidos ya aprobados aplicados.
- **Rival:** el próximo partido del equipo sale del calendario de la web (`matches`). La formación del
  rival es **su formación por defecto publicada del save** (`pes5_plantillas/<id>`): esquema, posiciones,
  titulares. La cancha del rival y la lista «Marca a» se dibujan con esa formación, igual que en vivo
  (espejada, zonas desde su lado, mismas casillas).
- **Flechas de condición:** no existen antes del partido (las sortea el juego al cargar). En el modo
  Próximo partido cada jugador muestra, donde va su flecha, un **signo de interrogación gris** (mismo
  tamaño y lugar que la flecha), con el aviso «se conocen al cargar el partido» (Jimbo, 2026-12-15). La Alineación auto. no usa estado hasta
  que el partido esté en vivo.
- **Cansancio y lesiones:** pendiente de investigar si se pueden leer antes del partido (memoria con la
  copa cargada o archivos de copa en `save/folder2`). Si no, igual que las flechas.

## Marcaje personal: por casilla, igual que el juego (Jimbo, 2026-12-14)
- En el juego el rival marcado se guarda **por casilla del rival** (`+153..163`, 255 = ninguno; espejo en
  `rec+265..275` y `c2+60..70`). La marca es de la casilla: si el rival cambia al jugador de esa casilla,
  la marca pasa al que entra; si lo mueve, la marca se queda en la casilla. Solo se deshace si la cambia
  el presidente o Luis.
- El pedido programado guarda **solo la casilla del rival** y el tipo (hombre normal / agresivo), y se
  escribe tal cual al cargar el partido, con las mismas tablas y el mismo orden que el marcaje en vivo de
  hoy (FV28/FV36). El nombre del jugador que hoy ocupa esa casilla se guarda solo para mostrarlo.
- Si al cargar el partido en esa casilla hay otro jugador, se escribe igual y se avisa en el resumen
  («Marca a la casilla DC: ahora es <jugador>»).

## Fuente propia (Jimbo, 2026-12-15)
- Próximo partido lee **siempre la alineación por defecto guardada en el save** (la misma fuente que
  Por defecto: la plantilla publicada del save). Sobre esa base el presidente hace todo lo de antes del
  partido: mover jugadores, cambios, ajustes y **marcas a los rivales**.
- Nada de eso toca el save: queda como pedido y, al cargar el partido, se escribe en la **memoria del
  juego por el puente** (P3), igual que los pedidos en vivo.

## Dónde va en la UI: el mismo botón «Formación»
- El botón sigue siendo uno solo y en el mismo lugar (hoy ya cambia entre por defecto y en vivo).
- Con partido en vivo: abre En vivo, como hoy.
- Sin partido en vivo: abre la Formación con un selector arriba **«Próximo partido vs <Rival> | Por
  defecto»**. Por defecto entra en «Próximo partido» si el calendario tiene uno; si no hay próximo
  partido, solo existe «Por defecto» y el selector no aparece.
- Las dos opciones usan el mismo diseño del rediseño; cambian la cabecera, el chip (PROGRAMADO / BORRADOR)
  y lo disponible (Marcaje y Rival solo en Próximo partido).

## Calendario → rival → datos
- La Formación (presidente y Tool PES5) consulta el **calendario de la web** (`matches` vía `db.js`, la
  misma fuente que usa `calendar.js`): el próximo partido sin resultado del equipo, por fecha/jornada.
  De ahí sale el rival (id de equipo).
- Con el id del rival se lee su plantilla publicada (`pes5_plantillas/<id>`): formación por defecto,
  alineación, posición de cada jugador y sus estadísticas. Con eso se dibuja la cancha del rival y la
  lista «Marca a».
- Si el rival no es un equipo TSC con plantilla publicada, no hay marcaje programado (se avisa).

## Cómo se aplica sin conflictos
- El pedido guarda **cambios** (operaciones), no una foto completa: se aplican sobre lo que haya al cargar.
- Antes de aplicar se valida cada operación contra la lectura en vivo (jugador presente, no lesionado,
  casilla válida, cambios restantes). Lo que no se puede, se salta y se informa; lo demás se aplica.
- Se reutiliza el rechazo de pedidos armados sobre una plantilla vieja (2.0-6.H) para detectar si Luis
  cambió la formación por defecto entre medio, y en ese caso se re-basa sobre la nueva.
- Se aplica con el mismo flujo de los pedidos de Luis: un pedido a la vez, en el orden de llegada.
- El marcaje no necesita re-mapeo: va por casilla, como en el juego.

## Decisiones de Jimbo (2026-12-14)
1. **Siempre lo confirma Luis** con un clic al cargar el partido, viendo el resumen de lo que entra y lo
   que se saltó. Nunca se aplica solo.
2. **Editable mientras el partido no esté en vivo.** Cuando la web detecta el partido en vivo, desaparecen
   «Próximo partido» y «Por defecto»: solo queda En vivo (tampoco se puede editar la formación por
   defecto en ese momento). El pedido programado queda esperando la confirmación de Luis.

## Slices
| Slice | Contenido |
|---|---|
| P1 | Selector «Próximo partido / Por defecto» en el botón Formación; próximo partido desde el calendario; propio + rival desde plantillas publicadas; cabecera y chip |
| P2 | Pedido programado en Firestore (reglas: solo agregar, tests de reglas), edición/cancelación |
| P3 | Aplicación al cargar el partido: validación, resumen y confirmación de Luis |
| P4 | (si la investigación da resultado) cansancio y lesiones antes del partido |
