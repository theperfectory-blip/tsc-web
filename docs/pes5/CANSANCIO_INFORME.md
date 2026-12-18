# Cansancio en PES 5 · qué le pasa al jugador cuando baja la resistencia

Generado el 2026-12-09 por `cansancio_analisis3.py` (con `cansancio_base3.py`)
a partir de los 12 partidos de TAREA_CANSANCIO1: los 6 pasivos del paso 2 y los
6 de la prueba controlada del paso 3. Solo lectura de los `.bin/.json`; en el
paso 2 no se escribió memoria y en el paso 3 solo se forzó la resistencia
actual (`+144..146`) de 5 titulares por partido.

## Para Jimbo (5 líneas)

> **Corregido el 2026-12-09** con un reanálisis independiente (Claude) de los
> mismos datos, con controles placebo: ver §8. La primera versión subestimaba
> el efecto en la velocidad punta. Donde este informe y el §8 no coincidan,
> vale el §8.

1. **El cansancio tiene efecto, real y consistente, pero chico.** Un jugador
   fijo al 30 % de resistencia, contra el mismo jugador al ~73 %, corre
   **~4 % menos distancia** (rango −2,5 % a −6 %) y pasa **~4 % menos tiempo
   en sprint**.
2. **También pierde punta:** −1,7 % en su velocidad alta habitual (28 de 30
   pares) y **entre −3 % y −5 % en su tope**. No es cero, como decía la primera
   versión. El juego avanza al jugador como máximo 3 m por lectura, lo que
   achata la punta de los rápidos, así que puede ser algo mayor.
3. **No es ruido:** en los partidos sin nadie forzado, la misma comparación da
   1,00, y los compañeros no forzados del equipo cansado corren igual que sus
   gemelos. La diferencia aparece solo en los cansados.
4. **La gran caída de carrera durante un partido normal** (384 → 147 m/min) es
   del momento del partido, no de la resistencia. El cansancio explica solo
   ~5 % de eso. Afecta parecido a defensas, medios y delanteros.
5. **Para el club:** la Resistencia vale algo, no nada. Un cambio por cansancio
   recupera ~5 % de carrera y algo de punta (más si el que sale está bajo el
   30 % y el que entra al 100 %, que no se midió). No se midieron tiros, pases
   ni control: puede haber más efecto ahí.

## Cómo se midió

- **12 partidos** de Wakanda contra Wakanda (CPU contra CPU, velocidad doble,
  5 min): 16.614 filas en el paso 2 y 16.066 en el paso 3. Cada fila son 274 B:
  hora, marca de juego/pausa/pitazo, las 22 posiciones (x, y en metros) y la
  resistencia actual de los 22.
- Resistencia en % = actual / inicial del mismo jugador (`res_ini` del json).
  Tramo = franja de 10 puntos (100-90, 90-80, … 40-30). Porteros fuera.
- **La tabla de posiciones se escribe a 5 Hz, no a 10**: en los 12 partidos la
  mediana del hueco entre escrituras es **0,201 s** (el grabador lee 10 veces
  por segundo y la mitad de las lecturas repiten el valor). Por eso la
  velocidad de cada salto se divide por 0,201 s, no por el hueco entre lecturas
  (0,1 o 0,2 s); el tiempo y la distancia usan las marcas reales de las filas.
- **Filtros:** fuera las filas con el balón fuera de juego o en pausa/alineación
  (5,3 %), las posteriores al pitazo final con la tabla a 0, las filas
  repetidas (la tabla sin escribir), los saltos de más de **3,5 m** entre dos
  escrituras (1,8 %: saques, cortes de cámara) y el portero.
- **Validación:** en el tramo 100-90 %, la punta de cada jugador correlaciona
  con su atributo **Velocidad máxima** (r = 0,42, n = 60) y con **Aceleración**
  (r = 0,43). La medida distingue jugadores; el techo de 3 m por escritura
  (15 m/s) comprime la punta de los más rápidos.
- **Unidades:** todo está en metros y **segundos reales de grabación**. El
  partido iba a velocidad doble, así que el reloj del partido avanza más rápido
  que el reloj real (entre 1,4 y 2 veces, según el tiempo muerto): «por minuto
  de partido» hay que dividir. Los porcentajes y las comparaciones no cambian.

## 1. Cuánto corre según su resistencia (6 partidos pasivos)

Mediana de 60 series (jugador × partido) por tramo. `v50`, `v90`, `p95` y `p99`
son de la velocidad de cada arranque (m/s); `m/min` es distancia por minuto de
juego real; «sprint» es el porcentaje del tiempo por encima de 8 m/s.

| tramo | n | v50 | v90 | p95 | p99 | vel. media | m/min | sprint |
|---|---|---|---|---|---|---|---|---|
| 100-90 % | 60 | 7,5 | 11,0 | **12,29** | **13,22** | 6,40 | **384** | 41,1 % |
| 90-80 % | 60 | 7,9 | 11,6 | 12,74 | 14,01 | 5,31 | 319 | 33,9 % |
| 80-70 % | 60 | 7,9 | 11,7 | 12,80 | 13,95 | 5,54 | 332 | 37,4 % |
| 70-60 % | 60 | 8,0 | 11,9 | 12,60 | 13,95 | 4,21 | 253 | 27,6 % |
| 60-50 % | 55 | 8,3 | 11,3 | 12,40 | 13,79 | 3,91 | 235 | 24,7 % |
| 50-40 % | 36 | 7,3 | 12,2 | 12,49 | 13,69 | 3,29 | 198 | 19,7 % |
| 40-30 % | 13 | 8,6 | 11,5 | 12,29 | 12,97 | 2,45 | 147 | 14,8 % |

Y la misma cosa como razón contra el tramo 100-90 % del **mismo** jugador:

| tramo | n | punta p95 | punta p99 | vel. media | m/min |
|---|---|---|---|---|---|
| 90-80 % | 60 | 1,047 | 1,010 | 0,918 | 0,918 |
| 80-70 % | 60 | 1,071 | 1,012 | 0,871 | 0,871 |
| 70-60 % | 60 | 1,050 | 1,008 | 0,686 | 0,686 |
| 60-50 % | 55 | 1,001 | 1,000 | 0,640 | 0,640 |
| 50-40 % | 36 | 0,970 | 0,996 | 0,540 | 0,540 |
| 40-30 % | 13 | 0,927 | 0,930 | 0,332 | 0,332 |

Dos lecturas de la tabla:

- **La punta casi no se mueve** (entre 1,05 y 0,93; en p99, entre 1,01 y 0,93).
  Ni siquiera en el último tramo la velocidad máxima cae más de un 7 %.
- **La carrera se desploma:** 384 → 147 m/min (−62 %) y los arranques fuertes
  pasan de ocupar el 41 % del tiempo al 15 %.

## 2. Por qué esa tabla no es «el efecto del cansancio»

Los tramos no son un experimento: son el **paso del tiempo**. El 100-90 % dura
los primeros 20 s de cada partido y el 40-30 % cae en los últimos:

| tramo | en qué minuto de la grabación ocurre (mediana) |
|---|---|
| 100-90 % | 17 s |
| 90-80 % | 74 s |
| 80-70 % | 110 s |
| 70-60 % | 146 s |
| 60-50 % | 201 s |
| 50-40 % | 243 s |
| 40-30 % | 247 s |

Y la resistencia no es una causa sino una **consecuencia**: el que más corre es
el que más se gasta. En 48 ventanas de 30 s comparando a los 10 jugadores de
campo del mismo partido, la correlación entre resistencia y distancia recorrida
en esa ventana es **r = −0,32**: el más cansado corre **más**, no menos. En las
9 ventanas con 15 puntos o más de diferencia entre el más y el menos gastado,
el más gastado corrió más las 9 veces.

Conclusión: la caída de m/min en la tabla del §1 no se puede cobrar a la
resistencia. Para separar las dos cosas está el paso 3.

## 3. La prueba controlada (5 cansados al 30 % contra sus gemelos)

Seis partidos más, con 5 titulares de un lado (un defensa, dos medios, un
extremo y el 9: slots 1, 5, 6, 8 y 9) mantenidos al **30 % de su resistencia
inicial** desde el saque, reescribiéndola cada 2 s. El lado cansado alterna
(impar local, par visitante) y los 5 gemelos del otro lado juegan normales (su
resistencia baja sola del 100 % al 70-75 %).

| k | lado cansado | punta p95 cansados | punta p95 gemelos | m/min cansados | m/min gemelos |
|---|---|---|---|---|---|
| 1 | local | 12,39 | 12,66 | 239 | 248 |
| 2 | visitante | 12,27 | 13,05 | 295 | 296 |
| 3 | local | 12,37 | 12,74 | 261 | 271 |
| 4 | visitante | 12,25 | 12,89 | 293 | 317 |
| 5 | local | 12,26 | 12,54 | 264 | 272 |
| 6 | visitante | 12,45 | 12,78 | 276 | 299 |

Comparación pareada por (partido, slot), 30 pares:

| medida | razón cansado / gemelo | rango (q25-q75) | pares con el cansado por debajo |
|---|---|---|---|
| punta p95 | **0,983** | 0,911-0,989 | 24 de 30 |
| punta p99 | **0,985** | 0,980-0,985 | 28 de 30 |
| velocidad media | **0,948** | 0,927-0,993 | 23 de 30 |
| distancia/min | **0,948** | 0,927-0,993 | 23 de 30 |

- **Punta: −1,5 %.** Muy consistente (28 de 30 pares, sin excepciones grandes).
- **Carrera: −5 %.** Algo más disperso pero también en la misma dirección.
- **Tiempo fuerte:** los cansados pasan el 28,9 % del tiempo por encima de 8 m/s
  y sus gemelos el 31,3 % (−7,7 % de arranques fuertes).
- **En los primeros 25 s**, con el contraste máximo (30 % contra ~95 % de
  resistencia), sale lo mismo: punta p95 11,75 contra 12,29 (razón 0,978) y
  distancia 382 contra 392 m/min (razón 0,947). No es un efecto que crezca con
  el partido: ya está desde el saque.

**Desde qué porcentaje se nota.** En los partidos normales la punta se mueve
entre 1,05 y 0,93 sin una tendencia limpia (va arriba al principio, baja al
final, y esa bajada está mezclada con el momento del partido). La prueba
controlada fija el número en el único nivel probado, el 30 %: **−1,5 % de punta
y −5 % de carrera, y aparece ya en los primeros segundos**, no al final. Por
debajo del 30 % no hay datos: entre el 30 % y el 20 % solo quedaron 9 arranques
en total.

## 4. ¿Afecta igual a todos los puestos?

En la prueba controlada, los cinco puestos elegidos pierden lo mismo:

| puesto | slot | punta p95 (cansado/gemelo) | m/min (cansado/gemelo) |
|---|---|---|---|
| defensa | 1 | 12,08 / 12,28 → 0,983 | 270 / 274 → 0,987 |
| medio | 5 | 12,16 / 13,19 → 0,922 | 294 / 308 → 0,953 |
| medio | 6 | 12,08 / 12,87 → 0,939 | 282 / 287 → 0,983 |
| extremo | 8 | 12,20 / 12,42 → 0,983 | 257 / 270 → 0,952 |
| delantero | 9 | 12,64 / 12,86 → 0,983 | 258 / 272 → 0,947 |
| **defensas** | 1 | **0,983** | **0,987** |
| **medios** | 5, 6, 8 | **0,971** | **0,975** |
| **delanteros** | 9 | **0,983** | **0,947** |

La diferencia entre puestos está dentro del ruido: los tres pierden ~2 % de
punta y entre 1 % y 5 % de carrera. **No hay un puesto al que el cansancio le
pegue distinto.**

## 5. Aceleración

No sale limpia. Con una escritura cada 0,2 s y posiciones cuantizadas a 1/256
m, la diferencia de velocidad entre dos arranques consecutivos da valores
imposibles (p90 de +22 a +23 m/s², cuando el máximo real de un jugador ronda
8-10), porque cualquier giro o frenada entra como aceleración. Lo único que se
puede decir es la dirección: los 5 cansados dan p90 +21,6 contra +23,4 de sus
gemelos (−7,7 %), en línea con la menor cantidad de arranques fuertes, pero el
número no es publicable como aceleración.

## 6. Qué significa para el club

*(Corregido, ver §8.)*

- **Comprar Resistencia** (el atributo) tiene un efecto chico pero real: un
  jugador que llega al final con la barra baja corre ~4-5 % menos y pierde
  algo de punta (−2 % a −5 %). No es la compra prioritaria, pero tampoco es
  dinero tirado, sobre todo para jugadores que hacen mucho recorrido.
- **Hacer cambios por cansancio** recupera ~5 % de carrera y algo de punta en
  ese puesto, probablemente más si el que sale está por debajo del 30 % (no
  medido). Vale la pena en puestos de mucho ida y vuelta (carrileros, medios,
  extremos) en los últimos minutos.
- **Lo que sí cambia en un partido** es la cantidad de carrera (384 → 147
  m/min), pero el experimento controlado dice que esa caída no la produce la
  resistencia: es cómo se juega el final del partido (menos arranques, más
  posesión, más tiempo muerto con el balón en juego). No se arregla comprando
  Resistencia.

## 7. Límites y calidad de los datos

- 32.680 filas leídas; 30.937 (94,7 %) son filas en juego con resistencia viva.
  Se descartó 1,8 % de saltos por encima de 3,5 m (teletransportes de cámara y
  saques) y el portero de los dos lados.
- 98.142 saltos de posición usados; el histograma corta en seco a los 3 m
  (el máximo físico de una escritura), así que la punta medida se satura cerca
  de 15 m/s y las diferencias de punta se ven mejor en el p99 y en la
  frecuencia de arranques fuertes que en el p95.
- La prueba controlada solo fuerza un nivel (30 %). Entre el 40 % y el 100 % no
  hay prueba controlada: la tabla del §1 es todo lo que hay, y está confundida
  con el momento del partido.
- La prueba controlada escribe `+144..146`, el único campo de la ficha del
  partido que cambia con el cansancio (QUIMICA3). Si el juego usara además otra
  variable oculta que no está en esa ficha, la prueba no la mediría; con los
  datos disponibles no hay forma de descartarlo.
- Repetir el paso 3 con otro nivel (por ejemplo 50 %) exige otros 6 partidos:
  el experimento se hizo dentro de los partidos de Jimbo.
- Los tiempos son reales de grabación; para pasarlos a minutos de partido hay
  que dividir por el factor de velocidad doble (entre 1,4 y 2). Los porcentajes
  y las comparaciones no dependen de eso.

## 8. Reanálisis independiente (Claude, 2026-12-09)

Hecho desde cero con los mismos 12 `.bin`, sin reutilizar los scripts de
arriba (`yo_cansancio.py` en el scratchpad). Diferencias de método: solo se
usan las filas donde las posiciones cambian, con su hueco de tiempo real;
fuera los saltos de más de 3,5 m, las filas sin balón en juego y las de
resistencia 0. Las velocidades quedan en unidades del juego por segundo real
(no se comparan con las de arriba en valor absoluto, solo como razones). Cada
razón es la media geométrica de 30 pares (6 partidos × 5 puestos), con
intervalo de confianza al 95 % por bootstrap.

**Prueba controlada: 5 cansados al 30 % contra sus gemelos (~73 %)**

| medida | razón cansado / gemelo | IC 95 % | cansado por debajo |
|---|---|---|---|
| distancia por minuto | **0,957** | 0,938-0,975 | 23 de 30 |
| velocidad p90 | **0,983** | 0,979-0,987 | 28 de 30 |
| velocidad p95 | **0,954** | 0,932-0,977 | 25 de 30 |
| velocidad p99 | **0,971** | 0,956-0,986 | 23 de 30 |
| tiempo en sprint (vel. alta) | **0,956** | 0,928-0,985 | 23 de 30 |

**Controles**

| comparación | distancia | p95 | p99 |
|---|---|---|---|
| Placebo: paso 2, nadie forzado, mismos puestos y misma alternancia de lado | 0,990 (0,962-1,018) | 1,004 | 1,006 |
| Paso 3, los 5 puestos **no** forzados del lado cansado contra sus gemelos | 0,982 (0,963-1,003) | 0,998 | 0,995 |

El placebo da 1,00: el lado y el puesto no generan diferencia por sí solos.
Los compañeros no forzados casi no cambian (−1,8 %, dentro del margen). El
efecto está en los jugadores cansados.

**Por tercio del partido** (el gemelo baja del 86 % al 59 %): distancia 0,963,
0,960 y 0,948; p99 0,963, 0,979 y 0,960. El efecto ya está desde el saque y no
crece mucho.

**Qué cambia respecto de la primera versión**

- Distancia: −4,3 % (la primera versión decía −5 %): coinciden.
- Punta: la primera versión dio −1,5 % (p95 0,983). Aquí la velocidad alta
  habitual (p90) da lo mismo (−1,7 %), pero el tope (p95/p99) baja entre 3 %
  y 5 %. Decir que «la resistencia no le quita velocidad punta» era demasiado
  optimista.
- Las posiciones avanzan como máximo ~3 m por lectura (de 2,8 a 3,0 m hay 200
  saltos; de 3,0 a 3,2, solo 3). Ese tope achata la punta de los más rápidos,
  así que la pérdida real de punta puede ser mayor que la medida.

**Fatiga acumulada (no medida aquí):** según lo que Jimbo comprobó con Luis,
en ligas y copas la fatiga se acumula de un partido a otro y el jugador arranca
con la barra más baja. Solo se recupera un poco si pasa un partido completo
fuera de la cancha, en la banca o sin convocar; medio tiempo en la banca no
alcanza. Las 12 pruebas fueron amistosos, sin acumulación. En la Copa, el
efecto de este informe se suma a esa fatiga: un jugador gastado llega antes a
la zona del 30 %.

**Límites que siguen:** solo se probó el 30 % contra ~73 % (no contra 100 % ni
bajo 30 %); no se midieron tiros, pases ni control del balón.

## Archivos

- Informe: `cansancio_informe.md` (este archivo), copia en
  `docs/pes5/CANSANCIO_INFORME.md`.
- Análisis reproducible: `cansancio_base3.py` (lectura, filtros y tramos) y
  `cansancio_analisis3.py` (tablas, control y prueba controlada). Resultados en
  `cansancio_res3.json`; diagnósticos en `cansancio_diag3.py`,
  `cansancio_frames3.py`, `cansancio_saltos.py`, `cansancio_cadencia.py`,
  `cansancio_ventanas.py` y `cansancio_sprint.py`.
- Datos: `cansancio_p2_1..6.bin/.json` (pasivo) y `cansancio_p3_1..6.bin/.json`
  (controlado), con `cansancio_stats.json` (atributos) y `cansancio_mapa.md`.
