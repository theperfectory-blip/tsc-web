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
- **Flechas de condición:** no existen antes del partido (las sortea el juego al cargar). Se muestran
  sin color con el aviso «se conocen al cargar el partido». La Alineación auto. no usa estado hasta
  que el partido esté en vivo.
- **Cansancio y lesiones:** pendiente de investigar si se pueden leer antes del partido (memoria con la
  copa cargada o archivos de copa en `save/folder2`). Si no, igual que las flechas.

## Marcaje personal: mapeo exacto
- En el juego el rival marcado se guarda **por casilla del rival** (`+153..163`, 255 = ninguno; espejo en
  `rec+265..275` y `c2+60..70`), no por jugador. El pedido programado guarda las dos cosas:
  `{ casillaRival, registroRival }` (el jugador elegido) y el tipo (hombre normal / agresivo).
- Al cargar el partido, antes de escribir:
  - si en esa casilla del rival está el mismo jugador → se escribe la casilla tal cual;
  - si el rival lo movió a otra casilla de titular → se escribe **la casilla nueva** (la marca sigue al
    jugador elegido);
  - si ya no es titular → esa marca no se escribe, queda marcada como «no aplicada: <jugador> no es
    titular» para el presidente y para Luis.
- Mismas casillas, mismas tablas y mismo orden de escritura que el marcaje en vivo de hoy (FV28/FV36),
  por lo que en el juego queda exactamente igual que si se hubiera hecho en vivo.

## Cómo se aplica sin conflictos
- El pedido guarda **cambios** (operaciones), no una foto completa: se aplican sobre lo que haya al cargar.
- Antes de aplicar se valida cada operación contra la lectura en vivo (jugador presente, no lesionado,
  casilla válida, cambios restantes). Lo que no se puede, se salta y se informa; lo demás se aplica.
- Se reutiliza el rechazo de pedidos armados sobre una plantilla vieja (2.0-6.H) para detectar si Luis
  cambió la formación por defecto entre medio, y en ese caso se re-basa sobre la nueva.
- Se aplica con el mismo flujo de los pedidos de Luis: un pedido a la vez, en el orden de llegada.

## Decisiones pendientes de Jimbo
1. Al detectar el partido en vivo, ¿se aplica solo o Luis lo confirma con un clic? (propuesta: un clic,
   con el resumen de lo que entra y lo que se saltó).
2. ¿El presidente puede editar el pedido programado hasta que Luis lo aplique, o se congela al cargar el
   partido? (propuesta: editable hasta que se aplica).

## Slices
| Slice | Contenido |
|---|---|
| P1 | Modo «Próximo partido»: detección del próximo partido, fuente propia + rival desde plantillas publicadas, cabecera y chip |
| P2 | Pedido programado en Firestore (reglas: solo agregar, tests de reglas), edición/cancelación |
| P3 | Aplicación al cargar el partido: validación, re-mapeo del marcaje, resumen y confirmación de Luis |
| P4 | (si la investigación da resultado) cansancio y lesiones antes del partido |
