# Cansancio y resistencia · informe final (QUIMICA3)

Los 10 partidos de la fase 1 (matriz + Trabajo en equipo), leídos de `fatiga_<k>.bin/.idx` (64 fichas de 836 bytes cada 15 s, mientras el balón estaba en juego) y de `Q<k>_pre.json`. Análisis de solo lectura: no se escribió en memoria ni se tocó el juego.

## Conclusión para Jimbo (5 líneas)

1. La resistencia de los 11 titulares baja de **100 % a 59 % en el primer tiempo** (20 puntos por minuto real), el descanso devuelve **+29 puntos** (al 88 %, no al 100 %) y el segundo tiempo cae al **46 %** (22 puntos por minuto real). Cada tiempo duró ~2 min de lecturas reales (velocidad doble); si son los 5 min de reloj configurados, son **~40 puntos por tiempo** y unos **8 puntos por minuto de partido**.
2. **No depende del atributo Resistencia**: la caída en porcentaje es prácticamente la misma con 85 que con 90 (21,6 contra 19,1 %/min; r = +0,08; −0,16 sin porteros). Lo único que cambia es la posición: el portero gasta 12,5 %/min y acaba en 73 %; los jugadores de campo gastan 21 %/min y acaban en 43 %.
3. **Ningún atributo de la tabla baja con el cansancio**: los 24 atributos, en su copia base y en la ajustada, están idénticos al saque y al final del partido (única excepción: una ficha del partido 9, ver §4). Lo único que baja es el campo de resistencia actual (`+144..+146`); el juego aplica el cansancio al vuelo, no reescribe la ficha.
4. **Trabajo en equipo 99 contra 40 no cambia el gasto de resistencia**: +0,29 %/min en el primer tiempo y +0,44 en el segundo (un 3 % del gasto), 9 de 10 partidos en la misma dirección pero sin significación (t pareado p ≈ 0,08). No es un factor a considerar al comprar el atributo.
5. Solo se cansan los titulares: los 22 bajan en todos los partidos y los 42 suplentes se quedan al 100 % (0–2 excepciones aisladas). Por eso la suma de los 32 jugadores de un lado solo baja ~20 %; hay que mirar a los 11 de cancha.

## Cómo se midió

- Cada partido: una lectura cada ~7 s (15 s nominales) de las 64 fichas de la tabla del partido, mientras el balón estaba en juego. En total **600 fichas con datos** (10 partidos × 60 jugadores con serie).
- Resistencia **inicial** en `+116..+118` y **actual** en `+144..+146` (24 bits). La inicial es fija toda la partida; cada jugador se mide como **porcentaje de su propia inicial**, así no molesta que la condición de un lado cambie entre partidos (en el 4 el local arrancó con 313 M de suma contra 296 M del resto).
- Se descartan las lecturas con la tabla vacía (la última del partido 9, con todo a 0 al cargar el siguiente partido) y se separan los dos tiempos por el salto de recuperación del descanso (subida de más de 3 puntos).
- **No hubo sustituciones**: los ids de las 64 entradas son los mismos durante los 10 partidos y los 22 titulares bajan en todos. Los tiempos son **minutos reales de reloj**, no de partido (el reloj del juego no está en una dirección fija); con la velocidad doble, cada tiempo de 5 min de reloj dura ~2 min reales y el informe usa minutos reales.
- Fuente: `fatiga_<k>.bin` (53.504 bytes por lectura, 64 × 836), `fatiga_<k>.idx` (hora y segundos desde el saque), `Q<k>_pre.json` (titulares) y `clubes.json` (nombres). Reproducible con `_quimica3_fatiga.py`.

## 1. La curva, partido por partido

Porcentaje medio de los 11 titulares de cada lado. «1T fin» es la última lectura antes del descanso; «2T ini», la primera después; «recup.» es lo que devuelve el descanso.

| k | lado | al saque | 1T fin | min 1T | caída 1T %/min | 2T ini | 2T fin | min 2T | caída 2T %/min | recup. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | local | 100 | 61,5 | 2,17 | 17,8 | 91,1 | 46,9 | 1,98 | 22,4 | +29,7 |
| 1 | visitante | 100 | 62,3 | 2,17 | 17,4 | 91,7 | 47,1 | 1,98 | 22,6 | +29,4 |
| 2 | local | 100 | 58,2 | 1,82 | 23,0 | 87,0 | 47,4 | 1,79 | 22,2 | +28,8 |
| 2 | visitante | 100 | 58,9 | 1,82 | 22,6 | 87,8 | 48,4 | 1,79 | 22,0 | +28,9 |
| 3 | local | 100 | 59,1 | 1,67 | 24,6 | 86,6 | 45,4 | 1,91 | 21,6 | +27,5 |
| 3 | visitante | 100 | 58,8 | 1,67 | 24,8 | 86,1 | 46,4 | 1,91 | 20,8 | +27,4 |
| 4 | local | 100 | 63,8 | 1,79 | 20,2 | 93,8 | 52,9 | 2,39 | 17,1 | +30,0 |
| 4 | visitante | 100 | 60,5 | 1,79 | 22,1 | 88,1 | 42,7 | 2,39 | 19,0 | +27,6 |
| 5 | local | 100 | 56,6 | 2,62 | 16,5 | 84,4 | 45,2 | 1,55 | 25,3 | +27,7 |
| 5 | visitante | 100 | 58,8 | 2,62 | 15,7 | 86,6 | 48,8 | 1,55 | 24,4 | +27,8 |
| 6 | local | 100 | 58,2 | 2,28 | 18,3 | 87,7 | 43,2 | 2,38 | 18,7 | +29,5 |
| 6 | visitante | 100 | 58,5 | 2,28 | 18,2 | 87,2 | 43,1 | 2,38 | 18,5 | +28,7 |
| 7 | local | 100 | 59,7 | 1,74 | 23,2 | 87,0 | 47,2 | 1,55 | 25,7 | +27,3 |
| 7 | visitante | 100 | 61,3 | 1,74 | 22,3 | 89,3 | 50,4 | 1,55 | 25,1 | +28,0 |
| 8 | local | 100 | 55,9 | 2,32 | 19,0 | 85,2 | 39,3 | 2,11 | 21,7 | +29,4 |
| 8 | visitante | 100 | 56,2 | 2,32 | 18,9 | 85,0 | 38,7 | 2,11 | 21,9 | +28,8 |
| 9 | local | 100 | 59,7 | 2,26 | 17,8 | 88,9 | 45,1 | 2,03 | 21,6 | +29,2 |
| 9 | visitante | 100 | 60,3 | 2,26 | 17,5 | 89,7 | 45,7 | 2,03 | 21,7 | +29,4 |
| 10 | local | 100 | 60,1 | 1,79 | 22,3 | 89,6 | 49,3 | 1,91 | 21,1 | +29,5 |
| 10 | visitante | 100 | 60,9 | 1,79 | 21,9 | 89,9 | 48,3 | 1,91 | 21,9 | +29,1 |

Medias: fin del 1T **59,5 %** (desv. 2,0), recuperación **+28,7** (desv. 0,9), inicio del 2T **88,1 %** (desv. 2,4), final **46,1 %** (desv. 3,5). Caída por tiempo: **40,5 puntos** en el 1T y **42,0** en el 2T. Ritmo: **20,2 %/min** en el 1T y **21,8 %/min** en el 2T.

## 2. Curva global (media de los 11 titulares, por tramo de 30 s)

| tramo | 1T | 2T |
|---|---|---|
| 0,0–0,5 min | 96,0 % | 82,4 % |
| 0,5–1,0 min | 85,4 % | 70,3 % |
| 1,0–1,5 min | 74,2 % | 59,3 % |
| 1,5–2,0 min | 65,6 % | 50,5 % |
| 2,0–2,5 min | 61,2 % | 45,6 % |
| 2,5–3,0 min | 57,7 % | — |

La caída es **lineal** en el tramo con más lecturas (0–2 min de cada tiempo): ~10–11 puntos cada 30 s. Los últimos tramos tienen pocas lecturas (4–28) porque cada tiempo dura ~2 min reales, así que el aplanamiento final no es concluyente. El descanso no llena el depósito: devuelve ~29 de los ~40 puntos perdidos (el 71 %), por lo que el segundo tiempo se juega con menos margen que el primero y el partido termina con los titulares a menos de la mitad.

## 3. ¿Depende del atributo Resistencia?

Los 22 titulares de cada partido tienen Resistencia base 84–90 (decodificada de la ficha del jugador, campo de 7 bits).

| Resistencia base | jugadores | caída 1T (%/min) | % al final del 1T |
|---|---|---|---|
| 84 | 40 | 16,3 | 67,3 |
| 85 | 80 | 21,6 | 56,7 |
| 86 | 60 | 21,4 | 57,1 |
| 88 | 20 | 20,2 | 59,5 |
| 90 | 20 | 19,1 | 61,7 |

- Correlación entre la caída del 1T y la Resistencia base: **r = +0,08 con todos** y **r = −0,16 sin porteros** (n = 200). No hay relación.
- La banda de 84 sale más baja solo porque ahí caen el portero y un defensa por lado; el portero es el único que gasta la mitad.
- Interpretación: el juego gasta un **porcentaje fijo** de la resistencia inicial. Tener más Resistencia agranda el número (el depósito) y la caída absoluta es proporcional, pero **no alarga la duración**: a los 90 no les queda más porcentaje que a los 84. No sirve como «pulmón» en este modo.

## 4. Qué atributos de la tabla bajan con el cansancio

Medido byte a byte en las 600 fichas: el único offset que cambia de forma monotónica y correlaciona con la resistencia es **`+146` (r = +1,00), dentro del campo de resistencia actual `+144..+146`**. No hay ningún otro con |r| ≥ 0,7.

Prueba directa con los 24 atributos de una ficha (Vieira, partido 1) al saque y al final, con la resistencia al 55 %:

| copia | resultado |
|---|---|
| base (`+78..+104`, 24 campos de 7 bits) | idénticos al saque y al final |
| ajustada (`+38..+64`, 24 campos de 7 bits) | idénticos al saque y al final |

Ejemplos: Resistencia base 90 → 90; Velocidad máxima 80 → 80; Precisión 72 → 72; Técnica 85 → 85; Trabajo en equipo 99 → 99. **Ningún atributo baja ni un punto.**

Otros offsets que cambian en alguna ficha no son atributos ni bajan con el cansancio:

- `+148..+153`: valores que suben y bajan (contadores/estado de la ficha; a veces 0, a veces valores negativos). Sin correlación con la resistencia.
- `+156`, `+158`, `+160`: correlación débil (−0,66 a −0,69) y no monótona; son contadores de la entrada, no atributos.
- `+196..+205` y `+774..+815`: cambian en pocas fichas y en ambos sentidos; son estado del partido (posición/órdenes), no la ficha del jugador.

**Única excepción**: en el partido 9, la ficha del delantero Martins (slot 9) bajó de golpe su copia ajustada ~12–15 % a los ~220 s (85 → 75, 99 → 88, etc.), su resistencia se congeló en el 47 % y la bandera `+143` pasó a 1. Todo apunta a una expulsión o salida de cancha (no cambió el id ni hubo sustitución). No se repitió en ninguna otra ficha de los 10 partidos y el partido 9 no tiene resultado, así que no afecta al resto.

Nota sobre el informe parcial anterior: decía «198 de 220 titulares con +116 fijo» y daba `+796..+798` como correlacionados. Ambas cosas eran artefactos de contar la lectura final vacía del partido 9 (todo a 0) y la suma de los 32 (con los suplentes al 100 %). Con los datos limpios, la inicial es fija en los 220 y no hay ningún offset de atributo que baje.

## 5. ¿Trabajo en equipo 99 contra 40 cambia el gasto de resistencia?

Comparación pareada dentro de cada partido (el 99 menos el 40, en puntos porcentuales por minuto real):

| k | lado 99 | caída 1T 99 | caída 2T 99 | lado 40 | caída 1T 40 | caída 2T 40 | dif. 1T | dif. total |
|---|---|---|---|---|---|---|---|---|
| 1 | local | 17,77 | 22,35 | visitante | 17,39 | 22,57 | +0,38 | +0,03 |
| 2 | visitante | 22,59 | 22,01 | local | 22,98 | 22,15 | −0,38 | −0,29 |
| 3 | local | 24,57 | 21,63 | visitante | 24,77 | 20,84 | −0,20 | +0,30 |
| 4 | visitante | 22,06 | 19,00 | local | 20,24 | 17,14 | +1,83 | +2,45 |
| 5 | local | 16,52 | 25,29 | visitante | 15,68 | 24,39 | +0,83 | +0,87 |
| 6 | visitante | 18,19 | 18,49 | local | 18,34 | 18,66 | −0,15 | +0,01 |
| 7 | local | 23,20 | 25,65 | visitante | 22,29 | 25,06 | +0,91 | +0,98 |
| 8 | visitante | 18,89 | 21,92 | local | 19,04 | 21,72 | −0,16 | +0,14 |
| 9 | local | 17,81 | 21,60 | visitante | 17,54 | 21,74 | +0,26 | +0,13 |
| 10 | visitante | 21,86 | 21,85 | local | 22,31 | 21,13 | −0,45 | +0,26 |

- 1T: diferencia media **+0,29 %/min** (desv. 0,72; 5 partidos a favor del 99 y 5 en contra).
- 2T: **+0,44 %/min** (desv. 0,67; 6 a favor y 4 en contra).
- Total del partido: **+0,49 %/min** (desv. 0,79; 9 de 10 a favor del 99), t pareado = 1,96 con 9 grados de libertad → **p ≈ 0,08**.
- El caso que más pesa es el partido 4 (+2,45), donde el lado 99 arrancó con la condición más alta (313 M de suma contra 296 M) y el local cambió de lado; quitándolo, la diferencia total baja a +0,27 %/min.

En términos prácticos: si el lado 99 gasta ~13,5 %/min y la diferencia es de medio punto, hablamos de un **3–4 % más de gasto**, sin significación estadística y sin efecto visible en el resultado (el 99 ganó 2, empató 3 y perdió 2). **Trabajo en equipo no cambia el cansancio** de forma aprovechable.

## 6. Límites

- Los tiempos son reales; para pasarlos a minutos de partido hay que multiplicar por ~2,4 (tiempos de 5 min de reloj en ~2 min reales). Las conclusiones no cambian: ~40 puntos por tiempo en ambos casos.
- Las cifras de «fin de tiempo» son la **última lectura tomada**, que puede quedar unos segundos antes del pitazo (el grabador no muestrea cuando la tabla se queda quieta). Por eso el valor final varía entre partidos (56–64 %) más que el ritmo de caída, que es estable (15,7–24,8 %/min).
- El partido 4 tuvo una pausa larga entre tiempos (la tabla estuvo quieta ~3,5 min y el grabador no muestreó); las tasas se calculan con las lecturas de cada tiempo, no con el reloj de pared, así que la pausa no las contamina.
- La lectura final del partido 9 (tabla vacía al cargar el partido 10) se excluyó; sin eso, la resistencia «final» de ese partido aparecía a 0 y arruinaba las medias.
- No hay sustituciones en la muestra, así que no se puede decir nada sobre cómo entra un suplente. Los suplentes están al 100 % todo el partido y no se cansan.
- El partido 11 (20:25, 13 lecturas) quedó fuera: Jimbo cerró la prueba en 10 partidos.
- Misma plantilla en los dos lados y CPU contra CPU: la única diferencia es la química/TEq y el lado, por lo que las comparaciones pareadas son válidas.

Archivos: `fatiga_<k>.bin/.idx` (k = 1…10), `Q<k>_pre.json`, `clubes.json`, `q_partidos.json`; análisis reproducible con `_quimica3_fatiga.py`.
