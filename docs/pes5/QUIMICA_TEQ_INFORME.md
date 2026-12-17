# Química de equipo y Trabajo en equipo · informe final (QUIMICA3)

Análisis de los 10 partidos de la fase 1 (matriz de química + atributo **Trabajo en equipo** 99 contra 40), 2026-12-08 de 18:55 a 20:22. Solo lectura: no se tocó el juego ni la memoria. Las capturas se asignaron a cada partido por la hora del archivo contra el inicio y el fin de `q_grabador.log`.

## Conclusión para Jimbo (5 líneas)

1. **Trabajo en equipo 99 contra 40 no cambia el resultado**: en los 7 partidos con pantalla de datos el lado 99 hizo 2 victorias, 3 empates y 2 derrotas, con 3 goles a favor y 4 en contra; los partidos 1, 2 y 9 no tienen pantalla de resultado y quedan «sin datos».
2. **Sí cambia cómo juega**: el lado con TEq 99 tuvo **menos posesión en los 7 partidos** (45,9 % contra 54,1 %, 7 de 7) y disparó **un 43 % menos por cada 10 % de posesión** (3,3 contra 5,7 disparos).
3. La hipótesis de los foros («toca y combina, pero dispara poco») queda **apoyada a medias**: dispara mucho menos (la mitad por unidad de posesión), pero no porque acapare la pelota, sino porque la tiene menos; el grabador no mide pases, así que el «toca» no se puede comprobar. Con 7 partidos la diferencia de disparos todavía puede ser casualidad (p ≈ 0,09–0,13).
4. El lado 99 tampoco defiende mejor ni peor: recibió 4 goles en 7 partidos (0,57 por partido), uno más de los 3 que recibió el lado 40; no hubo ninguna goleada en contra.
5. **Recomendación**: no comprar Trabajo en equipo esperando más goles. Con estos datos no hay evidencia de que haga ganar; si se compra, es para un equipo que ya genere ocasiones y quiera jugar asociado, asumiendo que perderá posesión y remates.

## Qué se midió

- Exhibición Wakanda FC contra Wakanda FC (mismos 32 ids en los dos lados), CPU contra CPU, velocidad doble, tiempos de 5 minutos, flechas de condición verdes.
- En la tabla del partido se escribieron la matriz de química y el atributo Trabajo en equipo en sus dos copias (base y ajustada): 99 en un lado y 40 en el otro, alternando. Impares, alto el local; pares, alto el visitante.
- Comprobación en RAM de las 30 fichas con serie válida de cada lado en los 10 partidos: Trabajo en equipo base = 99/40 y ajustado = 99/40, siempre como se escribió. La química se mantuvo y el grabador solo la reescribió cuando el juego la devolvía a la nativa (contadas veces).
- La fase 2 (equipo M contra equipo R por líneas) **no se hizo** y no entra en este informe.

## 1. Los 10 partidos

«Disparos» es el renglón **Disparos a puerta** de la pantalla «Datos del partido» y «remates» el renglón **Remates al arco** (así los llamó también el análisis anterior). Todas las estadísticas van **99 – 40** (primero el lado alto). «Sin datos» significa que no existe captura de la pantalla de resultado para ese partido; no se completó con estimaciones.

| k | hora | lado 99 | marcador (1er, 2do) | disparos | remates | posesión | córners | faltas | fuera de juego |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 18:55 | local | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos |
| 2 | 19:04 | visitante | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos |
| 3 | 19:08 | local | 0–0 (0–0, 0–0) | 0–3 | 0–1 | 45–55 | 2–2 | 2–2 | 1–0 |
| 4 | 19:26 | visitante | 0–0 (0–0, 0–0) | 7–4 | 2–1 | 48–52 | 1–0 | 4–1 | 0–1 |
| 5 | 19:37 | local | 0–1 (0–1, 0–0) | 1–7 | 0–5 | 46–54 | 0–3 | 3–5 | 0–0 |
| 6 | 19:44 | visitante | 2–1 (1–0, 1–1) | 2–5 | 2–3 | 44–56 | 0–3 | 3–4 | 1–0 |
| 7 | 19:52 | local | 0–0 (0–0, 0–0) | 1–2 | 0–0 | 42–58 | 1–1 | 3–1 | 0–0 |
| 8 | 20:00 | visitante | 0–2 (0–1, 0–1) | 1–6 | 0–3 | 47–53 | 0–2 | 2–6 | 1–1 |
| 9 | 20:12 | local | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos |
| 10 | 20:17 | visitante | 1–0 (1–0, 0–0) | 3–4 | 1–0 | 49–51 | 0–0 | 2–1 | 0–0 |

Notas de lectura:

- El marcador va **desde el lado 99**: en el 5 y el 8 el 99 perdió, en el 6 y el 10 ganó, y el 3, 4 y 7 empataron.
- Partido 1 (18:55–19:00): finalizó a las 19:00:05 y a las 19:00:13 Jimbo ya estaba en el menú; las 20 capturas `q_fin_1_*_v2` (19:00:46–19:01:44) son menús, no el resultado.
- Partido 2 (19:04–19:08): Jimbo pasó directo al 3 y el grabador solo alcanzó a sacar 2 capturas del descanso; ninguna del marcador.
- Partido 9 (20:12–20:17): el único pitazo fue a los 282 s y 7–11 s después ya estaba en los menús de configuración y de uniforme; las capturas `q_desc_9_*` son menús. Sin datos.
- Fuentes: partido 3, `q_quieto_3_18.png` (19:16); partido 4, `q_fin_4_00_v2.png` (19:34:48) y `q_fin_4_01_v2.png`; partido 5, `q_fin_5_00.png`; partido 6, `q_fin_6_00.png` y `q_fin_6_01.png`; partido 7, `q_fin_7_00.png` y `q_fin_7_01.png`; partido 8, `q_fin_8_01.png`; partido 10, `q_quieto_10_01.png` y `q_fin_10_00.png`.

## 2. Lado 99 contra lado 40 (7 partidos con datos)

| | 99 | 40 |
|---|---|---|
| Partidos | 7 | 7 |
| Victorias / empates / derrotas | 2 / 3 / 2 | 2 / 3 / 2 |
| Goles a favor / en contra | 3 / 4 | 4 / 3 |
| Disparos (suma / media) | 15 / 2,14 | 31 / 4,43 |
| Remates al arco (suma / media) | 5 / 0,71 | 13 / 1,86 |
| Posesión (suma / media) | 321 / 45,9 % | 379 / 54,1 % |
| Córners (suma / media) | 4 / 0,57 | 11 / 1,57 |
| Faltas (suma) | 19 | 20 |
| Fuera de juego (suma) | 3 | 2 |

**Disparos por cada 10 % de posesión** (la pregunta de la hipótesis):

- Lado 99: 15 disparos / 45,9 % → **3,27 por cada 10 %**.
- Lado 40: 31 disparos / 54,1 % → **5,73 por cada 10 %**.
- El lado con TEq 99 dispara un **43 % menos por unidad de posesión** (3,27 / 5,73 = 0,57) y, además, tiene menos posesión. En total, la mitad de disparos (15 contra 31) y menos de la mitad de remates al arco (5 contra 13).

### Por localía

| | 99 local (3 partidos) | 99 visitante (4 partidos) |
|---|---|---|
| Victorias / empates / derrotas | 0 / 2 / 1 | 2 / 1 / 1 |
| Goles 99 – 40 | 0 – 1 | 3 – 3 |
| Disparos 99 – 40 | 2 – 12 | 13 – 19 |
| Remates 99 – 40 | 0 – 6 | 5 – 7 |
| Posesión media 99 – 40 | 44,3 – 55,7 | 47,0 – 53,0 |
| Córners 99 – 40 | 3 – 6 | 1 – 5 |

La localía no ayuda al lado 99 en estos datos: como local hizo 2 disparos en 3 partidos y no marcó; como visitante hizo 13 en 4 y marcó 3. Con 3 y 4 partidos por casilla esto no se puede separar de la casualidad, pero descarta que el efecto de TEq dependa de jugar en casa.

## 3. Ruido: qué se podía detectar con 10 partidos

Diferencias por partido (99 menos 40), n = 7:

| variable | media | desviación | t (n=7) | a favor / en contra / igual | prueba de signo (bilateral) |
|---|---|---|---|---|---|
| Goles | −0,14 | 1,07 | −0,35 (p ≈ 0,74) | 2 / 2 / 3 | p = 1,00 |
| Disparos | −2,29 | 2,98 | −2,03 (p ≈ 0,09) | 1 / 6 / 0 | p = 0,125 |
| Posesión | −8,29 | 4,82 | −4,55 (p ≈ 0,004) | 0 / 7 / 0 | p = 0,016 |

Diferencia mínima detectable con n = 7 (80 % de potencia, alfa 0,05 bilateral): **1,3 goles**, **3,7 disparos** y **6,0 puntos de posesión** por partido. Es decir:

- **Goles**: con 7 partidos solo se habría visto una diferencia de más de un gol por partido. La observada (0,14) es invisible y el signo está 2-2-3: **no hay ninguna evidencia** sobre victorias.
- **Disparos**: la diferencia observada (2,3 por partido) está por debajo del umbral; harían falta unos **18 partidos** como estos para que una brecha así dejara de ser discutible. La prueba de signo da 6 de 7 (p = 0,125): sugerente, no concluyente.
- **Posesión**: es la única diferencia claramente por encima del ruido (8,3 puntos, 7 de 7, p = 0,004). Ahí sí hay evidencia: **el lado con TEq 99 juega con menos posesión**.
- La proporción «disparos por 10 % de posesión» se apoya en 7 partidos y totales de 15 contra 31 disparos; es consistente con la hipótesis, pero su intervalo es ancho. No se puede afirmar el tamaño del efecto, solo la dirección.

## 4. Grupo S (17:3x–18:3x, solo la matriz, sin atributo)

Partidos apartados el 18:5x al reiniciar la numeración. No se mezclan con los 10 de arriba.

| partido | hora | lado 99 | marcador (1er, 2do) | disparos | remates | posesión | córners | faltas | fuera |
|---|---|---|---|---|---|---|---|---|---|
| S1 | 17:32 | local | 1–3 (0–1, 1–2) | 9–4 | 3–3 | 58–42 | 2–0 | 3–4 | 1–1 |
| S2 | 17:57 | visitante | 0–1 (0–0, 0–1) | 5–2 | 3–1 | 52–48 | 2–0 | 3–0 | 0–0 |
| S3 | 18:08 | local | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos | sin datos |

Fuentes: S1, `q_fin_1_manual_a.png`; S2, `q_fin_2_00.png`; S3 no tiene captura del resultado (se jugó el segundo tiempo sin grabador).

**Conclusión del grupo S**: con solo la matriz, el lado 99 tuvo **más** posesión y **más** disparos que el 40 en los dos partidos con datos (14 contra 6 disparos; 58 % y 52 % de posesión) y perdió los dos (1–3 y 0–1). Es lo contrario del patrón de la fase 1 y apunta a que el «dispara poco» lo produce el atributo Trabajo en equipo, no la matriz de química. Son dos partidos: anecdótico, no prueba.

## 5. Lectura y límites

- CPU contra CPU y misma plantilla en los dos lados: la única diferencia entre equipos es la química y Trabajo en equipo, así que las comparaciones son pareadas por partido.
- La muestra útil son 7 partidos (los otros 3 no tienen pantalla de datos). Los goles no alcanzan para decidir nada; la posesión sí; los disparos quedan en «sugerente».
- «Disparos a puerta» contiene a «Remates al arco» (en la muestra siempre es mayor o igual); se usan las dos filas tal como las muestra el juego.
- El lado 99 recibió 31 disparos del lado 40 (4,4 por partido) pero también generó menos: el balance de peligro queda parecido y el marcador global también (3–4).
- El lado 40 ganó el resultado más abultado de la tanda (2–0 en el 8) y en el grupo S ganó 3–1, pero también perdió 1–2 en el 6 y 0–1 en el 10. La alternancia de lado no explica los resultados.

Archivos usados: `q_grabador.log`, `quimica_estado.txt`, `q_partidos.json`, `fatiga_<k>.bin/.idx`, `Q<k>_pre.json` y las capturas citadas. Los números de esta tabla se reproducen con `_quimica3_fatiga.py` y `_quimica3_tabla.py`.
