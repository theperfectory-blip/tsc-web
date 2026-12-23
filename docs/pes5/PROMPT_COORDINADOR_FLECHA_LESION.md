Coordinador: para la 2.8 (Formación en vivo) hay dos datos nuevos de PES5, medidos en la RAM el 2026-12-10 en una Copa Konami con FK TUPADRE. Las dos lecturas son solo de lectura y están confirmadas contra la pantalla del juego.

## 1. Flecha de "vuelta de lesión" (nueva, no estaba mapeada)

En el arreglo de flechas de condición del registro de equipo en alineación (32 × u8, en el orden de la lista de 32 ids del plantel):

| código | flecha en pantalla |
|---|---|
| 0 | roja (arriba) |
| 1 | naranja (diagonal arriba) |
| 2 | verde (horizontal) |
| 3 | azul (diagonal abajo) |
| 4 | gris (abajo) |
| **5** | **vuelta de lesión, flecha gris hacia arriba (forma de roja)** (nuevo; caso real: Chiqui Tapia) |
| 6 | vuelta de lesión, gris diagonal arriba (forma de naranja): **inferido, no visto aún** |
| **7** | **vuelta de lesión, gris horizontal (forma de verde)** (nuevo; caso real: Kurosawa) |
| 8 | vuelta de lesión, gris diagonal abajo (forma de azul): **inferido, no visto aún** |
| 9 | vuelta de lesión, gris abajo (forma de gris): **inferido, no visto aún** |
| **10** | **lesionado: cruz amarilla «+»** (nuevo) |
| **11** | **lesión larga: cruz roja «+»** (nuevo; caso real: Amodei, 6 semanas) |

- Caso real: Kurosawa (id 2388) tenía 2 (verde) antes de las fechas 1-3, se lesionó en la fecha 3, apareció con **10** antes de la fecha 4 y con **7** antes de la fecha 5. Los demás códigos (5, 6, 8, 9) no aparecieron todavía.
- Patrón: **código de vuelta de lesión = 5 + flecha normal** (0-4). La forma de la flecha es la condición de fondo del jugador, y el gris indica que viene de una lesión. Para mostrarla: la misma flecha que `código − 5`, pintada en gris.
- **Todas las flechas se espejan según el lado:** apuntan hacia la derecha si el equipo juega de local y hacia la izquierda si juega de visitante (horizontal, diagonales arriba y abajo; la de arriba y la de abajo se ven iguales). Es solo cómo se dibuja: el código es el mismo. Para imitar al juego, espejar horizontalmente el ícono cuando el equipo es visitante.
- Hasta saber cuánto modifica las stats y la resistencia, la flecha 7 se trata como gris (la más baja) y la 10 como no disponible.
- En la UI: ícono SVG inline estilo Lucide (stroke, currentColor), sin emojis, igual que las otras flechas.

## 2. Fatiga acumulada entre partidos (ligas y copas)

- Un byte por jugador, **0x40 bytes antes del arreglo de flechas**, en el mismo orden de 32 ids. **100 = fresco**, baja con cada partido jugado. Es exactamente el % que multiplica la resistencia inicial del partido (después de la flecha y del ×0,90 del visitante). En pantalla es la barrita de abajo, que se llena de marrón.
- Ubicación: con `ids` = inicio de la lista de 32 ids (u16) del registro: **flechas = `ids − 0x224`**, **fatiga = `ids − 0x264`**. Local: ids `0x3956AF4`, fatiga `0x3956890`, flechas `0x39568D0`. Visitante: ids `0x395B748`, fatiga `0x395B4E4`, flechas `0x395B524`. Registro del equipo: local `0x3956f5e`, visitante `0x395bbb2`; ids = `rec − 0x46A`.
- Medido: un partido completo cuesta entre 5 y 17 puntos (menos cuanto más gastado está). Un partido entero sin jugar, en la banca o sin convocar, recupera entre 17 y 21 puntos (banca y reserva, igual). Medio partido jugado gasta la mitad y no recupera nada. El arquero casi no se cansa.
- **Piso en 60 del byte visible F:** tras 4-5 partidos seguidos, los titulares quedaron todos entre 60 y 62 y no bajan más. Esto vale para `F` (energía visible), no para la fatiga oculta `H`.
- **Escala de la barra marrón (corregida 2026-12-22):** la barra y el anillo marrón miden la fatiga oculta `H` (0..94, mayor = más cansado) como `llenado = H / 100`. La escala anterior de 40 puntos (`min(1, (100 − F) / 40)`, confirmada a ojo) queda descartada: Liberty (F 89) y Yunifantino (F 92) tienen la misma barra con H 10, y Hyypiä (F 90, H 15) tiene una más larga.
- Propuesta para la 2.8: mostrar la fatiga al lado de la flecha en Formación en vivo (por ejemplo, una barra de 0 a 100 o el %) y tenerla en cuenta en la sugerencia de XI. En amistosos siempre vale 100.

Revalida las direcciones en tu entorno antes de cablearlas, sin escribir memoria. Detalle técnico completo: `docs/pes5/` (worktree yunacoins) y `fatiga_ram.md` en el scratchpad de pes5.
