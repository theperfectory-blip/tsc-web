# PES5 · Flechas de condición y química de equipo (medido en RAM)

Fecha: 2026-12-08. Medido sobre PES5 PC con el save de la Copa del Emperador T1, partidos de exhibición CPU contra CPU (los dos lados en modo DT). Todo leído de la memoria del juego, sin escribir en el save.

## Resumen

1. **La flecha cambia las estadísticas con las que se juega el partido.** Roja hasta +11,4 %, gris hasta −17,6 %, según la estadística. Es determinista (misma flecha y mismo valor dan siempre lo mismo) y queda fija todo el partido.
2. **La flecha también cambia la resistencia del partido:** roja ×1,25, naranja ×1,11, verde ×1, azul ×0,89, gris ×0,76.
3. **Estabilidad y Regularidad no cambian el sorteo de las flechas.** 30 sorteos, 1.770 flechas: la distribución es la misma con 4 que con 8.
4. **La química (Trabajo en equipo + nacionalidad) no cambia ninguna estadística.** Si tiene efecto, es en el comportamiento de la CPU; se está midiendo aparte (QUIMICA1).
5. **La Alineación auto. del juego no elige el mejor once.** Es determinista, pero deja afuera a jugadores mejores con mejor flecha.

## 1. Dónde está en memoria

Tabla del partido en `0x3bd3e00`, 836 bytes por jugador. Entradas 0–31 = local por índice de plantel, 32–63 = visitante.

| Offset | Contenido |
|---|---|
| `+0` | u16 ID del jugador |
| `+3..+34` | matriz de química (un byte por compañero, por índice de plantel; el propio vale 0) |
| `+36..+75` | estadísticas **ajustadas por la flecha** (mismo formato de 7 bits que el registro del save, bit base 304) |
| `+76..+115` | estadísticas **base** (copia de `+52..+91` del registro de 124 B del save, bit base 624) |
| `+116..+118` | resistencia inicial (u24) |
| `+144..+146` | resistencia actual (u24) |

Flechas en el registro del equipo en alineación: `rec − 1678`, 32 bytes por índice de plantel (0 roja, 1 naranja, 2 verde, 3 azul, 4 gris, 10 lesionado). `rec` local `0x3956f5e`, visitante `0x395bbb2`.

## 2. Efecto de la flecha por estadística

17 partidos, valores base entre 60 y 89 (para que el tope de 99 no distorsione). Porcentaje sobre el valor base.

| Grupo | Estadísticas | Roja | Naranja | Azul | Gris |
|---|---|---|---|---|---|
| 1 | Respuesta, Aceleración, Agilidad, Mentalidad | +11,4 | +5,2 | −8,6 | −17,6 |
| 1 | Equilibrio | +11,4 | +5,3 | −11,4 | −17,6 |
| 1 | Ataque, Defensa | +11,4 | +6,2 | −7,5 | −15,3 |
| 2 | Resistencia, Potencia, Salto | +11,4 | +5,2 | −5,3 | −11,4 |
| 3 | Vel. máxima, Vel. conducción, Técnica, Efecto, Prec. saque de falta | +8,7 | +4,0 | −5,2 | −11,4 |
| 4 | Prec. pase corto y largo, Precisión, Téc. de disparo, Cabezazo, Prec. conducción | +8,7 | +3,9 | −3,9 | −8,7 |
| 5 | Vel. pase corto y largo | +5,2 | +2,5 | −2,5 | −5,2 |
| — | Trabajo en equipo, Cualidades de portero | 0 | 0 | 0 | 0 |

Verde: sin cambio. Tope: 99. **Agresividad** es la excepción: baja con todas las flechas (roja −6 %, gris −23 %), varía entre partidos y depende del equipo.

Ejemplo: un 79 con roja juega con 88 de defensa; un 85 con gris, con 72.

## 3. Sorteo de flechas

30 sorteos de FK TUPADRE y WAKANDA FC (1.770 flechas). Distribución general: ≈13 % roja, 21 % naranja, 46 % verde, 16 % azul, 4 % gris.

| Estabilidad | n | Roja | Naranja | Verde | Azul | Gris |
|---|---|---|---|---|---|---|
| 4 | 990 | 13 % | 22 % | 44 % | 18 % | 4 % |
| 5 | 150 | 13 % | 21 % | 46 % | 15 % | 5 % |
| 6 | 420 | 13 % | 20 % | 50 % | 16 % | 2 % |
| 7 | 150 | 13 % | 15 % | 53 % | 14 % | 4 % |
| 8 | 60 | 23 % | 17 % | 47 % | 10 % | 3 % |

Regularidad da lo mismo (4: 990, 6: 330, 7: 360, 8: 90 muestras). Pendientes de la regresión −0,024 y −0,025 con |z| < 2: no hay efecto. El 8 tiene pocas muestras (60 y 90).

## 4. Química de equipo

- Vínculo entre dos jugadores = piso del promedio de su Trabajo en equipo; si tienen la misma nacionalidad, ×1,05 (piso). Confirmado en 1.044 de 1.044 pares.
- La matriz es estática durante el partido y no depende de la flecha.
- No modifica las estadísticas: con flecha verde, la copia ajustada es idéntica a la base, tenga el equipo la química que tenga.
- Prueba en curso (QUIMICA1): mismo club contra sí mismo, química de un lado en 99 y del otro en 40 escrita en RAM, flechas en verde, 10 partidos de 5 min.

## 5. Alineación auto. del juego

- Los dos «Sí» se aplican juntos al confirmar el segundo; solo cambia el orden del plantel (`rec+4`). Repetida da lo mismo.
- No es «mejor estadística + flecha»: en FKT dejó a $Yunifantino (85, naranja) por Liberty Prime (79–80, verde) y a Akagi (roja) en el banco. La química del XI bajó de 81,2 a 79,5.

## Consecuencias para armar el equipo

- La flecha es azar y no se compra. Lo controlable es la alineación del día: jugar con roja o naranja, sacar azul o gris.
- Los defensas y volantes de marca son los que más pierden con una flecha mala (grupo 1). Los delanteros y pasadores, menos (grupo 4).
- Estabilidad y Regularidad no mejoran las flechas.

## Datos

Scratchpad de la sesión (no versionado): `flechas.csv`, `F<ciclo>.json`, `F<ciclo>_p.json`, `flechas_informe.md`, scripts `muestreo.py`, `pantalla.py`, `mem.py`. Tareas: `tareas/TAREA_FLECHAS1.md`, `tareas/TAREA_QUIMICA1.md`.


## Prueba de Trabajo en equipo (8-12-2026)

- **Diseño:** Wakanda contra Wakanda, CPU contra CPU, velocidad doble, 5 min, flechas verdes.
  - Un lado con química y atributo Trabajo en equipo en 99, en las dos copias de la tabla del partido; el otro lado en 40.
  - El lado alto se alternó en cada partido.
  - Se jugaron 10 partidos, 7 de ellos con pantalla de datos.
  - Una prueba anterior que tocaba solo la matriz se descartó.
- **Resultado:** en goles no hay diferencia (2V 3E 2D, 3 a 4 goles).
- **Con Trabajo en equipo 99 el equipo tiene MENOS posesión:**
  - 45,9 % contra 54,1 %, en 7 de 7 partidos (prueba de signo p = 0,016).
  - Dispara la mitad (15 contra 31; p ≈ 0,09).
  - Lo contrario de la hipótesis de foros de PES4/PES6 («toca mucho»).
- **Conclusión:** no comprar Trabajo en equipo para ganar partidos. Detalle en QUIMICA_TEQ_INFORME.md; cansancio en CANSANCIO_INFORME.md.
