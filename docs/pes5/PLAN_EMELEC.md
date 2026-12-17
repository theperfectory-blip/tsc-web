# Plan de partido · FK TUPADRE contra CS EMELEC

Análisis de **solo lectura** del save `save_new.bin` (8-12-2026). Se descifró el
option file y se leyó el registro de formación de los clubes 42 (FK TUPADRE) y
117 (CS EMELEC, encontrado por nombre), el plantel de los dos y la cabecera de
estrategia. No se escribió en el save, ni en el juego, ni en la memoria.
Todas las cifras salen de `datos_fkt.json` y `datos_emelec.json` (extraídos con
`rivales/extraer.js`); los efectos de las flechas, de `FLECHAS_Y_QUIMICA.md`.

---

# La página para Jimbo

**Revisión del 8-12, segunda (puestos de banda corregidos).** Se leyó mal el
nombre de los puestos: **Carrilero** es el lateral **defensivo** de la línea de
4 (casillas **DD y DI**) y **Lateral** es el que va por la banda **en el medio
campo** (DLI/DLD). El 4-4-2 A-1 usa **Carrilero** en la línea de atrás y
**Volante (CDR y CIZ)** en las dos bandas del medio; no tiene ninguna casilla de
Lateral. Con eso **Saylor se queda de carrilero derecho** (79,5, medio punto más
que Mr. House), **Mr. House vuelve a la banca**, el único cambio de la defensa es
**Dum por Kurosawa** (0,2 y zurdo por la izquierda) y **ya no se sube a Rolfes**.
Siguen los tres cambios de siempre, y **Nakane** cubre el medio defensivo en
lugar de René Orozco.

## En cinco líneas

1. **Emelec no es un equipo comprado como Wakanda, Ganen o Junior**: gastó
   10.250 YuNaCoins en el once (Junior 19.250, Wakanda 34.500, Ganen 47.750).
   Con los cuatro movimientos de abajo, tu once queda **83,5 de clave media
   contra 83,7 del suyo**: es un partido parejo, y los once juegan en un puesto
   natural suyo.
2. **Donde ganas**: tus dos centrales (84,7 y 83,0) contra los suyos (79,2 y
   79,3), y el juego aéreo (Epstein 205 contra centrales de 79 de cabezazo).
3. **Donde pierdes**: tus dos volantes de banda (79,4 y 80,0) contra Joe Cole
   (88,8) y Abnerdinho (84,4), y la velocidad de Bebeto (90) contra Hyypiä (72
   de aceleración).
4. **Plan**: 4-4-2 para tener cuatro medios, dos delanteros contra sus dos
   centrales y un volante por banda delante de cada carrilero.
5. **Marcaje**: uno solo al hombre, Harureadytoon sobre Pedro Vite. A Bebeto no
   se lo marca: se le pone Yunifantino de su lado.

## El once (4-4-2)

| C. | Puesto | Jugador | Clave | Alt. | Flecha | Actitud def. | Marcaje |
|---|---|---|---|---|---|---|---|
| 0 | Portero | $SergioJaude | 84,6 | 191 | — | Normal | Zonas |
| 1 | Central derecho | $Yunifantino | 84,7 | 186 | — | Alto | Zonas |
| 2 | Central izquierdo | Hyypiä | 83,0 | 192 | — | Alto | Zonas |
| 3 | Carrilero derecho (DD) | Michael Saylor | 79,5 | 182 | ↑ | Alto | Zonas |
| 4 | Carrilero izquierdo (DI) | Dum | 79,2 | 187 | ↑ | Alto | Zonas |
| 5 | Medio defensivo | $Harureadytoon | 84,6 | 186 | — | Alto | **Al hombre normal · rival 7 ($PedroVite)** |
| 6 | Volante derecho | Sasel | 79,4 | 180 | ↑ | Normal | Zonas |
| 7 | Volante izquierdo | Chiqui Tapia | 80,0 | 176 | — | Alto | Zonas |
| 8 | Mediapunta | M. Laudrup | 91,2 | 183 | ↑ | Normal | Zonas |
| 9 | Delantero derecho | Keegan | 88,0 | 169 | ↑ | Bajo | Zonas |
| 10 | Delantero izquierdo | $JeffreyEpstein | 84,5 | 205 | — | Bajo | Zonas |

Los cuatro que se mueven: **Hyypiä, Laudrup y Keegan** entran por Paul Sheaffer,
Chino Rios y Dario Amodei; **Dum** entra por Kurosawa, que también es carrilero,
porque vale 0,2 más y es zurdo por la izquierda. Hyypiä, Laudrup y Keegan suman
**11 habilidades**; el once actual tiene cero. La clave media del once sube de
**81,4 a 83,5** (83,52); el único cambio de la defensa suma 0,2 y **Saylor**, que
ya era titular, se queda porque vale 0,5 más que Mr. House.

**Un ajuste de lado**: pon a **Yunifantino en el central que quede del lado de
Bebeto** (si Bebeto te aparece a la izquierda de la pantalla, Yunifantino al
central izquierdo y Hyypiä al derecho). Hyypiä tiene 72 de aceleración y 70 de
velocidad; Bebeto, 84 y 90.

## El plantel: once, banca y reserva

**Cuántos lugares de banca admite el juego: 12.** El save da 32 casillas por
club: 11 titulares (0-10), 12 de banca (11-22) y el resto, reserva. Los seis
clubes leídos tienen exactamente 12 en la banca —FKT, Emelec, Wakanda, Ganen,
Junior y La Mechita—, sin una sola excepción y ninguno con 13; los que sobran
van a la reserva (Emelec tiene 9 ahí y un plantel de 32). Ese 12 sale de la
estructura del save y de los seis planteles, no de una prueba en el menú del
juego. Con este plan la banca queda igual: salen cuatro de la banca al once
(Hyypiä, Laudrup, Keegan y Dum) y entran los cuatro del once que dejan su puesto
(Paul Sheaffer, Chino Rios, Dario Amodei y Kurosawa), así que vuelve a 12 y nadie
se queda sin nómina.

### Después del plan

**Once.** Con los puestos de banda bien leídos —DD y DI son **Carrilero**, CDR y
CIZ son **Volante**, y el 4-4-2 A-1 no tiene casillas de **Lateral** (DLI/DLD)—
los once juegan en un puesto natural suyo.

| Jugador | Posiciones naturales | Pie / banda | Clave del plan |
|---|---|---|---|
| $SergioJaude | Portero | der / ambas | 84,6 (portero) |
| $Yunifantino | Central | der / ambas | 84,7 (defensa) |
| Hyypiä | Central | der / ambas | 83,0 (defensa) |
| Michael Saylor | Central, Carrilero | der / der | 79,5 (defensa) |
| Dum | Carrilero, Lateral | izq / izq | 79,2 (defensa) |
| $Harureadytoon | Central, Centrocampista defensivo (MCD) | der / ambas | 84,6 (medio) |
| Sasel | Volante, Extremo | der / der | 79,4 (medio) |
| Chiqui Tapia | Carrilero, Lateral, Volante, Mediapunta | der / ambas | 80,0 (medio) |
| M. Laudrup | Mediapunta, Segundo delantero (SD) | der / ambas | 91,2 (medio) |
| Keegan | Mediapunta, Extremo, Segundo delantero (SD), Delantero centro (DC) | der / ambas | 88,0 (ataque) |
| $JeffreyEpstein | Delantero centro (DC) | der / ambas | 84,5 (ataque) |

**Banca (12): pueden entrar en el partido.** Es la nómina completa: no hay un
lugar 13.

| Jugador | Posiciones naturales | Pie / banda | Clave del plan |
|---|---|---|---|
| Pablo Milad | Portero | der / ambas | 79,4 (portero) |
| Liberty Prime | Central | der / ambas | 79,7 (defensa) |
| Mr. House | Carrilero, Lateral, Volante | der / der | 79,0 (defensa) · 79,2 (medio) |
| Nakane | Centrocampista defensivo (MCD), Centrocampista central (MC), Volante | der / ambas | 79,2 (medio) |
| René Orozco | Volante, Mediapunta, Extremo | der / ambas | 79,2 (medio) |
| Chino Rios | Carrilero, MCD, Lateral, Volante, Mediapunta | izq / izq | 79,3 (defensa) · 79,8 (medio) |
| Kurosawa | Carrilero, Mediapunta | izq / izq | 79,0 (defensa) · 80,0 (medio) |
| Kaiji | Extremo, Delantero centro (DC) | der / izq | 79,7 (ataque) |
| Batistuta | Delantero centro (DC) | der / ambas | 87,3 (ataque) |
| Paul Sheaffer | Central | der / ambas | 79,2 (defensa) |
| Dario Amodei | Mediapunta, Segundo delantero (SD), Delantero centro (DC) | der / ambas | 80,0 (ataque) |
| Pepe the Frog | Volante, Extremo | der / ambas | 79,0 (medio) |

**Reserva (6): no pueden entrar salvo que se los suba antes a la banca.**

| Jugador | Posiciones naturales | Pie / banda | Clave del plan |
|---|---|---|---|
| Adler | Portero | der / ambas | 79,4 (portero) |
| Akagi | Central | der / ambas | 79,3 (defensa) |
| Pastor Soto | Central | der / ambas | 79,3 (defensa) |
| Tonegawa | Volante | izq / izq | 79,6 (medio) |
| Rolfes | Carrilero, Lateral, Volante | izq / izq | 79,0 (defensa y medio) |
| Jensen Huang | Segundo delantero (SD), Delantero centro (DC) | der / ambas | 79,0 (ataque) |

**¿Conviene cambiar a alguien de la banca por alguien de la reserva? No.** Con
la correspondencia correcta, en la banca quedan **tres carrileros naturales**
—Mr. House por la derecha; Kurosawa y Chino Rios por la izquierda— además de
Saylor y Dum en el once. **Rolfes** (Carrilero, Lateral, Volante; 79,0 en defensa
y en medio) no aporta nada que no esté ya cubierto y vale lo mismo que Kurosawa
y que Mr. House, así que **se retira la propuesta anterior de subirlo por Pepe
the Frog**: el cambio no mejora nada y todo queda dentro de la nómina sin tocar
la reserva.

## Formación

**4-4-2 variante A-1** (la misma familia que tu Alineación A guardada, que es
una A-1 con retoques). El rival juega un 4-4-2 A-5 exacto:

```
FKT    PT · CT CT · DD DI · CCD · CDR CIZ MP · DC DC
EMELEC PT · CT CT · DD DI · CCD · CC  CC  CC · DC DC
```

En esa línea, **DD y DI son Carrilero** (el lateral defensivo) y **CDR y CIZ son
Volante** (la banda del medio): son los puestos que pide cada casilla del A-1.
Cuatro medios contra cuatro medios, dos delanteros contra sus dos centrales y un
volante por banda delante de cada carrilero. El porqué, con números, en
[§3](#3-formación-y-estrategia).

## Estrategia

| Ajuste | Valor |
|---|---|
| Modo | Manual |
| Nivel Ataq./Def. | Normal |
| Sistema defensivo | Normal (sin líbero) |
| Línea defensiva | B |
| Zona de presión | A |
| Fuera de juego | C |
| Contraataque | B |
| Botón □ | Contraataque |
| Botón △ | Ataque centro |
| Botón ○ | Ataque por la banda de Guagua (izquierda o derecha, ver abajo) |
| Botón ✕ | Zona de presión |

Del resto **no toques nada**: nivel Normal lo usan todos los equipos leídos y no hay
una sola medición que justifique cambiar línea, presión, fuera de juego ni
contraataque. Solo cambian los botones: hoy tienes cuatro variantes de ataque
y ninguna herramienta para aguantar.

**El botón ○**: Jorge Guagua es su carrilero izquierdo, el puesto más flojo de su
línea (79,2 de clave, 0 habilidades, 176 cm). Si te aparece a la derecha de la
pantalla, pon **Ataque derecha**; si a la izquierda, **Ataque izquierda**.

## Lanzadores y capitán

| Rol | Jugador | Por qué |
|---|---|---|
| Córner izquierdo | M. Laudrup | Mejor pasador del once: pase largo 89, técnica 93, efecto 84 |
| Córner derecho | M. Laudrup | idem (Sasel y los carrileros están en 79-80) |
| Tiro libre largo | M. Laudrup | 89 de pase largo, 84 de efecto |
| Tiro libre corto | M. Laudrup | 95 de pase corto |
| Penales | Keegan | 88 de precisión, 84 de potencia: la mejor precisión del once |
| Capitán | M. Laudrup | Único del once con «Cap. mando» |

Con Batistuta en cancha, los penales pasan a él (93 de precisión, 98 de
potencia). El capitán no tiene efecto medido: si prefieres no tocarlo,
$Harureadytoon sigue de capitán.

## La tabla del día: flechas de condición

La flecha es azar y se sortea al cargar el partido. Lo medido
(`FLECHAS_Y_QUIMICA.md`): roja **+11 %**, naranja **+5 %**, azul **−7 %**,
gris **−15 %** en las claves de defensa; en las de medio, −10 % / +9 %; en las
de ataque, −13 % / +10 %; en el portero, −14 % / +9 %. Y el aguante: roja
×1,25, azul ×0,89, gris ×0,76.

| Si sale... | Qué haces |
|---|---|
| Gris en un central (Yunifantino, Hyypiä) | Entra **Liberty Prime** (79,7). Un 84,7 en gris juega como 72. |
| Gris o azul en un carrilero (Saylor, Dum) | Por la derecha entra **Mr. House** (79,0, carrilero derecho natural y diestro); por la izquierda entra **Chino Rios** (79,3 en defensa, zurdo, carrilero y lateral) o **Kurosawa** (79,0, carrilero y zurdo). Un 79,0 en gris juega como 67. |
| Gris en el portero ($SergioJaude) | Entra **Pablo Milad** (79,4). Con azul (79,0) se queda. |
| Gris en $Harureadytoon | Entra **Nakane** (79,2, medio defensivo natural). Con azul (81,0) se queda. René Orozco vale lo mismo (79,2) pero es volante y mediapunta, no medio defensivo. |
| Gris o azul en Sasel o Chiqui Tapia | Entra **Chino Rios** (79,8, volante natural); si ya entró por un carrilero, **René Orozco** (79,2, volante). |
| Laudrup, gris o azul | **Se queda siempre**: en gris sigue valiendo 82,4, más que cualquier suplente. |
| Gris o azul en Keegan o Epstein | Entra **Batistuta** (87,3). |
| Roja en un suplente | Un base 79 en roja vale 86-88: entra por cualquier titular de 79-80. |
| Naranja en un suplente | Vale 82-83: solo entra si el titular está gris o azul. |
| Batistuta en naranja o roja | Es titular (91,7 / 95,2) por Epstein, aunque Epstein esté verde. |

**Prioridad si hay que elegir**: central y medio defensivo primero (pierden
hasta 17,6 % en respuesta, aceleración y equilibrio), después los de banda y
los delanteros, y el medio, al final (pierde 9,8 %). Un gris se cansa además
un 24 % más rápido: cámbialo antes del minuto 60.

### Chequeo de los reemplazos: que estén en la banca y que sea su puesto

Los dos chequeos, uno por fila. «En la banca» es después de aplicar el plan
entero (los cuatro movimientos); «puesto natural» sale del campo `posiciones`
del save, traducido a la casilla que pide el 4-4-2 A-1 (DD/DI = Carrilero,
CDR/CIZ = Volante).

| Reemplazo | Cubre | ¿En la banca? | ¿Puesto natural? | Veredicto |
|---|---|---|---|---|
| Liberty Prime (79,7) | Central | Sí | Sí, central | Vale |
| Pablo Milad (79,4) | Portero | Sí | Sí, portero | Vale |
| Mr. House (79,0) | Carrilero derecho | Sí | Sí, carrilero | Vale: recambio directo de Saylor |
| Chino Rios (79,3 def) | Carrilero izquierdo | Sí | Sí, carrilero y lateral | Vale |
| Kurosawa (79,0) | Carrilero izquierdo | Sí | Sí, carrilero | Vale: segundo recambio por la izquierda |
| Nakane (79,2) | Medio defensivo | Sí | Sí, medio defensivo | Vale: reemplaza a René Orozco |
| René Orozco (79,2) | Volante | Sí | Sí, volante | Vale |
| Chino Rios (79,8) | Volante | Sí | Sí, volante | Vale |
| Batistuta (87,3) | Delantero | Sí | Sí, delantero centro | Vale |
| Dum (79,2) | Carrilero izquierdo | **No**: pasa al once | Sí, carrilero | **Marcado**: ya no es recambio; la izquierda la cubren Chino Rios y Kurosawa |

De acá sale una sola corrección de la revisión anterior: **René Orozco → Nakane**
en el medio defensivo (misma clave, puesto natural). Los dos carrileros titulares
salen del mismo plantel y los dos recambios de la banca son de oficio.

### Los carrileros: qué puesto pide cada casilla

La correspondencia, confirmada en el juego y en el mapa del editor:

- **Carrilero (CA)** es el lateral **defensivo** de la línea de 4. En el 4-4-2 A-1
  son las casillas **3 y 4**, siglas **DD y DI** (códigos 9 y 8).
- **Lateral (DLI/DLD)** es el que va por la banda **en el medio campo** (códigos
  15 y 16). **El 4-4-2 A-1 no tiene ninguna casilla DLI/DLD.**
- Las bandas del medio del A-1 son **CDR (código 23, casilla 6)** y **CIZ
  (código 22, casilla 7)**, que piden **Volante**.

El reparto sale del catálogo de variantes del editor
(`tools/pes5/pes5-variantes.json`): el 4-4-2 A-1 es
`PT CT CT DD DI CCD CDR CIZ MP DC DC`, sin ninguna casilla DLI/DLD.

Los nombres de `rivales/lib.js` (`PT`, `CT`, `DD`, `DI`, `CCD`, `DLI`, `DLD`,
`CC`, `CIZ`, `CDR`, `MP`, `EI`, `ED`, `SD`, `DC`) son las siglas de la tabla de
códigos de puesto del juego, las mismas que se ven en «Selec. posición». La
posición natural del jugador se guarda aparte y el juego la muestra con su
nombre: Portero, Central, Carrilero, Lateral, Volante, Mediapunta… No es la
misma lista, y ahí estuvo el error: **DD y DI son Carrilero, no Lateral**.

Con eso, los cuatro candidatos a las dos casillas de la línea de atrás:

| Puesto | Jugador | Clave | Pie / banda | Posiciones naturales | Diferencia | Quién juega |
|---|---|---|---|---|---|---|
| Carrilero derecho (DD) | Michael Saylor | 79,5 | der / der | Central, Carrilero | +0,5 | **Saylor** |
| Carrilero derecho (DD) | Mr. House | 79,0 | der / der | Carrilero, Lateral, Volante | — | Banca |
| Carrilero izquierdo (DI) | Dum | 79,2 | izq / izq | Carrilero, Lateral | +0,2 | **Dum** |
| Carrilero izquierdo (DI) | Kurosawa | 79,0 | izq / izq | Carrilero, Mediapunta | — | Banca |

Los cuatro son carrileros de oficio, así que la regla del puesto natural no
separa a nadie y mandan el número y el pie. **Saylor** gana 0,5 a Mr. House por
la derecha (los dos diestros y de banda derecha) y **Dum** gana 0,2 a Kurosawa
por la izquierda (los dos zurdos y de banda izquierda; Dum además tiene Lateral).
La media del once queda en **83,52**, 0,05 más que con Mr. House. El costo es
ninguno: la banca conserva dos recambios de carrilero, uno por banda.

### El volante izquierdo: diestro por la izquierda

Chiqui Tapia (80,0) es **diestro** y juega por la izquierda; Chino Rios (79,8)
y Rolfes (79,0) son **zurdos de banda izquierda**. La casilla CIZ del A-1 pide
**Volante**, y Chiqui, Chino y Rolfes lo son, así que la regla del puesto natural
no separa entre ellos: quedan 0,2 de diferencia y gana Chiqui. Rolfes está en la
reserva, vale 1,0 menos y ya no hace falta subirlo. Si prefieres un zurdo en la
izquierda, Chino Rios cuesta 0,2 de clave y libera a Chiqui para el banco; el
plan no lo hace porque Chino es el recambio zurdo de las dos bandas —carrilero y
volante— y Chiqui juega de banda «ambas» (el pie no lo deja fuera de banda).

### El costo de jugar fuera de puesto no está medido

En PES5 no hay una medición del costo de jugar fuera de puesto, ni del de jugar
con el pie cambiado; lo que está medido son las flechas y la química. Con la
correspondencia correcta **no hace falta recurrir a esa regla en la defensa**:
los cuatro laterales de atrás del plantel son carrileros de oficio y los dos que
juegan son los de más clave en su banda. Lo único que se puede afirmar con los
datos es el margen: Dum rinde 0,2 más que Kurosawa y Saylor 0,5 más que Mr.
House; si el juego penalizara el puesto, el margen a favor de los titulares
sería mayor, nunca menor.

## Los tres cambios

| Minuto | Qué |
|---|---|
| 45 (entretiempo) | Solo si hay un gris o un azul en el once: cámbialo ya. Si no, no toques nada: el descanso devuelve unos 30 puntos de aguante. |
| 60-65 | Primer cambio: el de menos aguante (Hyypiä, 77, es el primero; después Dum, 79, y luego Saylor, Sasel y Chiqui, 80) o el de peor flecha. |
| 70-75 | Segundo: el volante del lado que más te está atacando, o Laudrup (83) si está fundido. |
| 78-85 | Tercero: **Batistuta por Epstein** (o por Keegan). Entra fresco, con 98 de ataque y 96 de técnica de disparo, contra dos centrales de 79 con 80 minutos encima. |

Los tres cambios salen de la banca, comprobado: Batistuta, Chino Rios, Nakane,
Liberty Prime, Pablo Milad y René Orozco están los seis en la nómina de 12
después del plan; ninguno depende de un jugador de la reserva. De los nombres de
la tabla del día, **Dum ya no es recambio** (es el carrilero izquierdo titular) y
**Mr. House sí lo es**: es el carrilero derecho de la banca, el recambio directo
de Saylor.

Los titulares terminan cerca del 46 % de aguante: un cambio al 80 mete a uno
al 100 % contra gente al 55 %. Si vas perdiendo, adelanta cada ventana 5-10
minutos; si vas ganando, atrasa la tercera hasta el 85.

## Cómo se aplica (editor 2.8)

1. En el juego, entra al partido hasta la **pantalla de alineación** (la previa)
   y déjala abierta.
2. En la web 2.8: **Tool PES5 → FK TUPADRE → Formación**. Arriba debe decir
   «Formación en vivo · FK TUPADRE».
3. Comprueba en el juego que **no tienes puesta la Alineación A ni la B**
   (Ajustes estrategia): la web siempre escribe el bloque principal.
4. **Plantel**: intercambia Paul Sheaffer por **Hyypiä**, Chino Rios por
   **Laudrup**, Dario Amodei por **Keegan** y Kurosawa por **Dum**. No muevas a
   Saylor ni a Mr. House: Saylor es el carrilero derecho titular y Mr. House, el
   recambio.
5. **Alineación → Cambio → 4-4-2 · A-1**. Esto reinicia flechas y actitudes;
   se ponen en el paso 7.
6. Ordena la línea de cuatro: los dos centrales quedan con **Yunifantino e
   Hyypiä en los CT** y **Saylor al DD** y **Dum al DI** (con los cuatro
   intercambios del paso 4 ya caen ahí); arriba, **Sasel al CDR**, **Chiqui
   Tapia al CIZ** y **Laudrup al MP** (dos intercambios: Sasel con Chiqui, y
   después Chiqui con Laudrup).
7. **Config. individual**, casilla por casilla: las flechas, la actitud
   defensiva y el marcaje de la tabla del once.
8. **Lanzador / Capitán**: córners y tiros libres a Laudrup, penales a Keegan,
   capitán Laudrup.
9. **Ajustes estrategia**: los cuatro botones.
10. **Ajustes equipo**: nivel Normal, sistema Normal, línea B, presión A, fuera
    C, contra B (si ya están así, no toques nada).
11. **Confirmar** (o «Enviar al juego»). En el juego confirma la alineación y
    **no toques «Almacenar»**.

El mismo plan se puede hacer a mano en el menú del juego, uno por uno: Cambios
(los cuatro jugadores), Alineación → Cambio (4-4-2 A-1), Config. individual,
Lanzador/Capitán y Ajustes. Es más lento y se presta a errores; el editor lo
manda de una vez.

---

# Detalle

## 1. Emelec, jugador por jugador

**CS EMELEC**, club 117, `rec` 790408. Plantel completo: 32 jugadores (4
suscriptores, 22 base 79, 6 reales). Media de clave del once **83,7**; top-8,
84,3; trabajo en equipo medio, 81,5; química, 82,18; altura media, 180,4 cm;
12 habilidades en el once.

**4-4-2 A-5** · modo Manual · nivel Normal · sistema Normal · línea B ·
presión B · fuera de juego B · contraataque B.

Botones: □ Ataque izquierda · △ Ataque derecha · ○ Ataque centro · ✕
Contraataque. Capitán $Madridista. Córners $PedroVite; tiros libres $OreyPele;
penales $PedroVite.

### Once titular

| # | Puesto | Jugador | Tipo | Alt. | Pie / banda | Flechas | Act. def. | Marcaje | Habilidades | TEq | Clave |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | Portero | Esteban Dreer | real | 185 | der / ambas | — | Normal | Zonas | — | 79 | 84,6 |
| 1 | Central (derecha) | John Narvaez | base 79 | 186 | der / ambas | — | Alto | Zonas | — | 79 | 79,2 |
| 2 | Central (izquierda) | Emre Asik | base 79 | 185 | der / ambas | — | Alto | Zonas | — | 79 | 79,3 |
| 3 | Carrilero derecho (DD) | Oscar Bagui | base 79 | 176 | der / ambas | — | Alto | Zonas | Regate, Pase | 85 | 81,7 |
| 4 | Carrilero izquierdo (DI) | Jorge Guagua | base 79 | 176 | izq / izq | — | Alto | Zonas | — | 79 | 79,2 |
| 5 | Medio defensivo | $Madridista | suscriptor | 185 | der / ambas | — | Alto | Zonas | — | 84 | 84,2 |
| 6 | Medio derecho | $Abnerdinho | suscriptor | 167 | der / ambas | — | Normal | Zonas | — | 84 | 84,4 |
| 7 | Medio centro | $PedroVite | suscriptor | 188 | der / der | — | Normal | Zonas | Pase, Marcaje | 87 | 87,2 |
| 8 | Medio izquierdo | Joe Cole | real | 175 | der / ambas | — | Normal | Zonas | Regate, Hab. regate, Pase, Disparos medios, Exterior | 75 | 88,8 |
| 9 | Delantero (derecha) | Bebeto | real | 173 | der / ambas | — | Bajo | Zonas | Hab. goleadora, Líneas, Exterior | 82 | 86,7 |
| 10 | Delantero (izquierda) | $OreyPele | suscriptor | 188 | izq / ambas | — | Bajo | Zonas | — | 84 | 85,0 |

Clave del puesto: defensa, respuesta, equilibrio, cabezazo, salto y
aceleración en la defensa; pase corto, pase largo, técnica, resistencia y
precisión de conducción en el medio; ataque, precisión, técnica de disparo,
aceleración, velocidad máxima y agilidad en el ataque; cualidades de portero,
respuesta, agilidad, mentalidad y equilibrio en el arco.

**Flechas de ataque: ninguna en el bloque principal.** Las cuatro que tiene
están en las alineaciones A y B, que son idénticas entre sí y distintas de la
principal en 36 bytes: **Guagua ↓, Joe Cole ↖↑, Bebeto ↑↗, OreyPele ↑→**.
Actitud defensiva: Alto en los dos centrales, los dos carrileros y el medio
defensivo; Normal en el portero y en los tres medios restantes; Bajo en los dos
delanteros. **Marcaje: los once en Zonas, rival 255 (ninguno).**

### Qué le mejoraron

Gasto total del plantel: **10.250 YuNaCoins, todos en el once**.

| # | Jugador | Tipo | Qué le mejoraron | Costo |
|---|---|---|---|---|
| 3 | Oscar Bagui | base 79 | Ocho atributos de 79 a 85: ataque, equilibrio, resistencia, velocidad máxima, aceleración, técnica, mentalidad y trabajo en equipo | 4.000 |
| 7 | $PedroVite | suscriptor | Diez atributos por encima de 85 (base libre de suscriptor): equilibrio 90, defensa 88, precisión de conducción 88, pase corto, pase largo, técnica, resistencia, mentalidad y trabajo en equipo 87, ataque 87 | 6.250 |
| 5 | $Madridista | suscriptor | Ninguna: todo en 84-85, el tramo gratis | 0 |
| 6 | $Abnerdinho | suscriptor | Ninguna: 84-85 | 0 |
| 10 | $OreyPele | suscriptor | Ninguna: 85 plano | 0 |
| 0, 1, 2, 4, 8, 9 | Dreer, Narvaez, Asik, Guagua, Joe Cole, Bebeto | reales / base 79 | Sin gasto atribuible: los reales traen sus atributos; los base 79 están en 79-80 | 0 |

Es el cuarto más gastador de los seis equipos leídos: Ganen 47.750, Wakanda
34.500, Junior 19.250, Emelec 10.250, y con cero La Mechita y FKT. Si compró
más después del 8-12, no está en este save.

### Banca (los 12 que pueden entrar)

| # | Jugador | Puesto | Tipo | Alt. | Pie / banda | Habilidades | TEq | Clave | Nota |
|---|---|---|---|---|---|---|---|---|---|
| 11 | Kursunlu | Portero | base 79 | 185 | der / ambas | — | 79 | 79,6 | |
| 12 | Bergomi | Central | real | 184 | der / der | Marcar hombre, Hab. deslizándose | 85 | 87,5 | **96 de defensa y 95 de salto: su mejor central, y no es titular** |
| 13 | F. Pinillo | Central | base 79 | 183 | der / ambas | — | 79 | 79,5 | |
| 14 | Ashley Cole | Carrilero | real | 173 | izq / izq | Regate, Exterior, Marcar hombre, Hab. deslizándose | 77 | 81,7 | 94 de aceleración, 90 de velocidad: no es titular |
| 15 | C. Nasuti | Carrilero | base 79 | 177 | izq / izq | — | 79 | 79,2 | |
| 16 | Osbaldo Lastra | Medio defensivo | base 79 | 176 | der / ambas | — | 79 | 79,2 | |
| 17 | Enner Valencia | Volante | base 79 | 174 | der / der | — | 79 | 79,2 | |
| 18 | Angel Mena | Mediapunta | base 79 | 181 | izq / ambas | — | 79 | 79,8 | |
| 19 | Miler Bolaños | Segundo delantero | base 79 | 187 | der / der | — | 79 | 79,7 | |
| 20 | M. Mondaini | Segundo delantero | base 79 | 183 | der / ambas | — | 79 | 79,3 | |
| 21 | Emanuel Herrera | Delantero centro | base 79 | 180 | der / ambas | — | 79 | 79,7 | |
| 22 | Stracqualursi | Delantero centro | base 79 | 186 | der / ambas | — | 79 | 79,0 | |

Reservas (23-31, **no pueden entrar**): dos porteros base 79 (Escalada 190,
Klimowicz 184), Edison Méndez (central, 180), Matamoros (medio defensivo, 182),
Quiñónez (volante, 182), Giménez y Gaibor (mediapunta), Burbano (mediapunta,
176) y **G. Achilier** (central real, 194 cm, 90 de defensa, 85 de cabezazo),
que es el más alto del plantel y no está disponible.

### Los tres más peligrosos

1. **Bebeto** (86,7). 90 de velocidad máxima, 90 de agilidad, 87 de ataque, 85
   de técnica de disparo; «Hab. goleadora», «Líneas» y «Exterior». Es el único
   que te puede ganar una espalda en campo abierto, y «Líneas» es justamente la
   habilidad de atacar la línea defensiva. 173 cm: no gana de arriba.
2. **Joe Cole** (88,8, la clave más alta del once). 93 de técnica, 94 de
   precisión de conducción, 92 de agilidad, 88 de pase corto y cinco
   habilidades (Regate, Hab. regate, Pase, Disparos medios, Exterior). Es el
   que fabrica. Sus dos agujeros: 52 de defensa y 72 de mentalidad, más 175 cm
   y 64 de cabezazo.
3. **$PedroVite** (87,2). 90 de equilibrio, 88 de defensa, 87 de pase corto y
   largo, 87 de mentalidad, 88 de precisión de conducción, con «Pase» y
   «Marcaje». Es el motor: llega de segunda línea y además tira córners y
   penales.

Mención aparte: **Esteban Dreer**, 90 de cualidades de portero y 87 de
respuesta, pero 80 de agilidad, 79 de mentalidad y ninguna habilidad.

### Por dónde ataca

- **En el bloque principal no tiene flechas**: ataca por posición, con los tres
  medios a la misma altura (derecha 77, centro 52, izquierda 27) y dos
  delanteros a 43 (Bebeto sesgado a la derecha, 66; OreyPele a la izquierda,
  38).
- **En las alineaciones A y B sí hay un plan**: Joe Cole se mete hacia dentro y
  arriba (↖↑) desde la izquierda, Bebeto (↑↗) y OreyPele (↑→) atacan los dos
  hacia la derecha, y Guagua (↓) se queda. Es decir: **todo el ataque se carga
  a la derecha de su dibujo** (Bagui, Abnerdinho, Bebeto).
- El peso ofensivo está en dos: Bebeto (86,7) y OreyPele (85,0). El resto de
  los goles depende de Joe Cole y Pedro Vite.

**Consecuencia**: el carrilero tuyo que quede enfrente de su derecha es el que va
a sufrir. Ese lado lleva al volante con actitud defensiva **Alto** y **sin
flecha de ataque** (Chiqui Tapia, por defecto).

### Puntos débiles

1. **Los dos centrales.** 79,2 y 79,3 de clave; todo en 79-80; 79 de cabezazo;
   79 y 80 de salto; aceleración 79; ninguna habilidad. Y su mejor central
   (Bergomi: 96 de defensa, 95 de salto) está en el banco.
2. **Su banda izquierda es la puerta de entrada.** Guagua (79,2) es carrilero de
   oficio, pero todo en 79-80, 176 cm, 79 de defensa y 79 de cabezazo, y no
   tiene ninguna habilidad. Bagui (81,7) está mejor por la derecha y es el único
   de los dos con habilidades (Regate, Pase).
3. **El portero es su mejor atributo, no su punto débil**: 90 en cualidades y
   87 en respuesta. Pero 80 de agilidad y 79 de mentalidad son las más bajas, y
   no tiene ninguna habilidad de portero (ni penaltis ni 1 a 1).
4. **Poca altura**: 180,4 de media, y su ataque es la línea más baja (180,5;
   Abnerdinho 167, Bebeto 173, Joe Cole 175).
5. **No marca al hombre**: los once en Zonas, rival 255. Nadie te sigue.
6. **Pierde su mejor banca**: los dos reales que mejorarían el equipo (Bergomi,
   Ashley Cole) no son titulares, y el resto de la banca es base 79.

## 2. FKT: el mejor once con lo que hay

### La propuesta de RIVALES.md, verificada

Los tres cambios gratis que ya estaban propuestos se confirman con el JSON, y
se les suma Dum por Kurosawa en el carrilero izquierdo (los dos son carrileros;
Dum vale 0,2 más y es zurdo por la izquierda):

| Entra | Sale | Clave del que entra | Clave del que sale | Ganancia |
|---|---|---|---|---|
| M. Laudrup (medio) | Chino Rios (medio) | 91,2 | 79,8 | +11,4 |
| Keegan (delantero) | Dario Amodei (delantero) | 88,0 | 80,0 | +8,0 |
| Hyypiä (central) | Paul Sheaffer (central) | 83,0 | 79,2 | +3,8 |
| Dum (carrilero izquierdo) | Kurosawa (carrilero izquierdo) | 79,2 | 79,0 | +0,2 |

Efecto en el once: clave media **81,4 → 83,5** (83,52); top-8 **81,7 → 84,0**;
trabajo en equipo **81,0 → 82,1**; química **81,16 → 81,96**; habilidades
**0 → 11**; y **los once juegan en un puesto natural suyo**.

**Batistuta sigue siendo suplente.** Tiene 87,3 de clave (98 de ataque, 93 de
precisión, 96 de técnica de disparo), más que Epstein (84,5), pero su trabajo
en equipo es 71 y es un nueve de área puro. En este plan es el tercer cambio
del minuto 80, donde su 98 de ataque contra centrales cansados vale más que
sus 90 minutos.

### El once, con el reparto del 4-4-2 A-1

| # | Puesto | Jugador | Tipo | Alt. | Clave | Clave defensa | Clave medio | Clave ataque | Hab. |
|---|---|---|---|---|---|---|---|---|---|
| 0 | Portero | $SergioJaude | suscriptor | 191 | 84,6 | — | — | — | 0 |
| 1 | Central | $Yunifantino | suscriptor | 186 | 84,7 | 84,7 | — | — | 0 |
| 2 | Central | Hyypiä | real | 192 | 83,0 | 83,0 | — | — | 2 |
| 3 | Carrilero derecho (DD) | Michael Saylor | base 79 | 182 | 79,5 | 79,5 | — | — | 0 |
| 4 | Carrilero izquierdo (DI) | Dum | base 79 | 187 | 79,2 | 79,2 | — | — | 0 |
| 5 | Medio defensivo | $Harureadytoon | suscriptor | 186 | 84,6 | 84,5 | 84,6 | — | 0 |
| 6 | Volante derecho | Sasel | base 79 | 180 | 79,4 | — | 79,4 | 79,5 | 0 |
| 7 | Volante izquierdo | Chiqui Tapia | base 79 | 176 | 80,0 | — | 80,0 | 80,0 | 0 |
| 8 | Mediapunta | M. Laudrup | real | 183 | 91,2 | — | 91,2 | 88,0 | 3 |
| 9 | Delantero | Keegan | real | 169 | 88,0 | — | — | 88,0 | 6 |
| 10 | Delantero | $JeffreyEpstein | suscriptor | 205 | 84,5 | — | — | 84,5 | 0 |

Niveles por línea: portero 84,6 · defensa **81,6** · medio **83,8** · ataque
**86,3**. Altura: defensa 186,8, medio 181,3, ataque 187,0.

### Puesto por puesto contra Emelec

| Puesto | FKT | Clave | Emelec | Clave | Diferencia |
|---|---|---|---|---|---|
| Portero | $SergioJaude | 84,6 | Esteban Dreer | 84,6 | 0,0 |
| Central 1 | $Yunifantino | 84,7 | John Narvaez | 79,2 | **+5,5** |
| Central 2 | Hyypiä | 83,0 | Emre Asik | 79,3 | **+3,7** |
| Carrilero derecho | Michael Saylor | 79,5 | Oscar Bagui | 81,7 | −2,2 |
| Carrilero izquierdo | Dum | 79,2 | Jorge Guagua | 79,2 | 0,0 |
| Medio defensivo | $Harureadytoon | 84,6 | $Madridista | 84,2 | +0,4 |
| Volante derecho | Sasel | 79,4 | $Abnerdinho | 84,4 | **−5,0** |
| Volante izquierdo | Chiqui Tapia | 80,0 | Joe Cole | 88,8 | **−8,8** |
| Mediapunta | M. Laudrup | 91,2 | $PedroVite | 87,2 | **+4,0** |
| Delantero 1 | Keegan | 88,0 | Bebeto | 86,7 | +1,3 |
| Delantero 2 | $JeffreyEpstein | 84,5 | $OreyPele | 85,0 | −0,5 |

La cuenta no es el once entero (83,5 contra 83,7: empate), sino dónde. Ganas
**+9,2 entre los dos centrales** y **+4,0 en el mediapunta**; pierdes **−13,8
entre los dos volantes de banda** (−5,0 y −8,8) y **−2,2 en el carrilero
derecho**. Por eso el plan no es atacar por las bandas: es colgar balones al
área y buscar la espalda de los centrales.

## 3. Formación y estrategia

### Por qué 4-4-2 y no el 4-3-3 que tienes guardado

1. **Cuatro medios contra cuatro.** Emelec pone cuatro (79,2 en el medio
   defensivo y tres medios a la misma altura). Con el 4-3-3 tu tercer medio es
   Chiqui Tapia (80,0) contra Pedro Vite (87,2) y Joe Cole (88,8): dos contra
   tres por dentro.
2. **Un volante por banda delante de cada carrilero.** Tus dos carrileros son
   los puestos más flojos de la defensa (79,5 y 79,2, los dos de oficio) y
   Emelec ataca con Joe Cole (88,8) y Abnerdinho (84,4) por fuera. Es la única
   forma de que no queden 1 contra 1 todo el partido.
3. **Los dos delanteros contra los dos centrales.** Keegan (88,0) y Epstein
   (84,5) contra Narvaez (79,2) y Asik (79,3) es la diferencia más grande de la
   cancha: hasta +8,8. En el 4-3-3, Sasel (79,5) se lleva uno de esos tres
   puestos de ataque y el emparejamiento se diluye.
4. **No cuesta nada**: tu Alineación A guardada ya es ese 4-4-2 (una A-1 con
   retoques tuyos). En el editor es un solo paso.

Lo que se pierde: los cuatro puestos de banda son los más flojos del once (los
carrileros 79,5 y 79,2; los volantes 79,4 y 80,0) y el ataque queda con dos
puntas en vez de tres. Es el precio de aguantar.

### El resto de los ajustes, uno por uno

| Ajuste | Valor | Motivo |
|---|---|---|
| Nivel Ataq./Def. | Normal | Todos los equipos leídos juegan en Normal; «Auto ataque» o «Auto defensa» no están medidos. |
| Sistema defensivo | Normal | Cambiar a líbero recalcula los códigos de posición de los once y no hay medición que lo respalde. |
| Línea defensiva | B | Es la que ya tienes y la que usa el rival; el significado de A/B/C no está medido. |
| Zona de presión | A | Idem: no hay medición. No lo toques. |
| Fuera de juego | C | Es el ajuste más conservador de los tres, y Bebeto tiene «Líneas», la habilidad de atacar la línea. Una trampa del offside contra él es regalar la espalda. |
| Contraataque | B | Es el plan: robar y salir rápido a la espalda de dos centrales de 79 de aceleración. |
| □ Contraataque | — | La herramienta para aguantar; hoy no la tienes. |
| △ Ataque centro | — | Es por donde se ataca: dos delanteros contra dos centrales. |
| ○ Ataque por la banda de Guagua | — | Su carrilero izquierdo es el puesto más flojo de su línea (79,2; 0 habilidades; 176 cm). |
| ✕ Zona de presión | — | Para los últimos 15 minutos si vas perdiendo; no para todo el partido. |

**Los códigos de los botones no están medidos** (solo las flechas y la química
lo están). Lo que sí está medido es que las variantes de ataque que tienes hoy
no te sirven para aguantar: los cuatro botones actuales son ataque centro,
ataque izquierda, ataque derecha y desborde.

### Marcaje: uno al hombre, y no al que parece

- **$Harureadytoon marca al hombre a $PedroVite (casilla 7 del rival).** Es su
  medio centro, el que llega de segunda línea y el que tira los córners y los
  penales. El emparejamiento es casi perfecto (84,6 contra 87,2) y, al ser
  medio defensivo contra medio centro, no desarma la línea.
- **A Bebeto no se lo marca al hombre.** Si un central lo sigue, lo saca de la
  línea y el hueco queda para OreyPele. Se controla por zona, con
  **Yunifantino de su lado** (84 de aceleración contra los 90 de Bebeto; Hyypiä
  tiene 72 y no puede).
- **Joe Cole tampoco se marca al hombre**: obligaría a Saylor (79,5) a salir
  a la banda y dejaría el pasillo libre. Se defiende con el volante de ese lado,
  en actitud Alta y sin flecha de ataque.

Ojo: **el marcaje al hombre no está medido** en este juego (los 44 titulares de
los cuatro rivales analizados van en Zonas). Esto es emparejamiento por
atributos, no una medición.

### Cómo atacar sus debilidades

1. **Balón al área.** Epstein mide 205 cm (85 de salto, 85 de cabezazo) y
   Keegan 88 de cabezazo con 86 de salto, contra dos centrales de 79 de
   cabezazo y 79-80 de salto, y un portero de 80 de agilidad. Cada córner y
   cada falta lateral es una ocasión: los tira Laudrup (89 de pase largo, 84 de
   efecto), y al área suben Epstein, Hyypiä (88 de cabezazo, 82 de salto),
   Yunifantino y Keegan.
2. **Pase a la espalda de los centrales.** Keegan tiene 90 de aceleración, 96
   de ataque, 88 de precisión y las habilidades «Lado» y «Hab. regate». Sus dos
   centrales tienen 79 de aceleración y 79 de velocidad. Un pase de Laudrup
   (95 de pase corto, 89 de largo) entre central y carrilero es el otro camino.
3. **Segunda jugada al borde del área.** Laudrup (96 de precisión de
   conducción, 93 de técnica) contra Pedro Vite y Madridista, que son fuertes
   pero no rápidos.
4. **Faltas cerca del área**: Pedro Vite y OreyPele son sus lanzadores; los
   tuyos, Laudrup y Keegan.

**Lo que no hay que hacer**: no jugar por dentro con Chiqui Tapia (80,0) contra
Pedro Vite (87,2) y Joe Cole (88,8); no subir los dos carrileros a la vez; no
dejar a Hyypiä solo contra Bebeto en campo abierto.

## 4. La flecha de condición, con números

Medido en `FLECHAS_Y_QUIMICA.md` (17 partidos, valores base 60-89). El
porcentaje es sobre el valor base, y la flecha queda fija todo el partido.

| Línea | Roja | Naranja | Azul | Gris |
|---|---|---|---|---|
| Portero | +9,1 % | +4,2 % | −6,9 % | −14,1 % |
| Defensa | +11,0 % | +5,2 % | −7,5 % | −14,7 % |
| Medio | +9,2 % | +4,2 % | −4,4 % | −9,8 % |
| Ataque | +10,1 % | +4,7 % | −6,3 % | −13,2 % |

Aguante: roja ×1,25, naranja ×1,11, verde ×1, azul ×0,89, gris ×0,76.
Estabilidad y regularidad no cambian el sorteo.

Lo que eso vale para tu once (clave del puesto con cada flecha):

| Jugador | Verde | Roja | Naranja | Azul | Gris |
|---|---|---|---|---|---|
| $SergioJaude | 84,6 | 92,6 | 87,8 | 79,0 | 72,6 |
| $Yunifantino | 84,7 | 94,2 | 88,8 | 78,3 | 72,2 |
| Hyypiä | 83,0 | 91,3 | 87,2 | 76,8 | 71,0 |
| Michael Saylor | 79,5 | 88,2 | 83,6 | 73,5 | 67,8 |
| Dum | 79,2 | 87,9 | 83,3 | 73,3 | 67,6 |
| $Harureadytoon | 84,6 | 92,2 | 87,8 | 81,0 | 76,4 |
| Sasel | 79,4 | 86,8 | 82,6 | 76,0 | 71,6 |
| Chiqui Tapia | 80,0 | 87,4 | 83,2 | 76,6 | 72,2 |
| M. Laudrup | 91,2 | 97,2 | 94,8 | 87,2 | 82,4 |
| Keegan | 88,0 | 95,2 | 91,7 | 82,5 | 76,2 |
| $JeffreyEpstein | 84,5 | 93,0 | 88,2 | 79,5 | 73,3 |

De donde salen los umbrales de la tabla del día: un base 79 con roja juega como
un 87 (mejor que cualquiera de tus titulares de 79-80 en verde) y con gris como
un 68 (peor que cualquier suplente). Laudrup en gris sigue en 82,4: por eso no
se toca nunca.

Mr. House (79,0) y Kurosawa (79,0) quedan en la banca: con los mismos porcentajes
valen 87,7 / 83,1 / 73,1 / 67,4 en defensa, o sea los mismos números que tenían
de titulares. Son los dos recambios de carrilero, uno por banda, y Chino Rios
(79,3) es el tercero por la izquierda.

**Orden de prioridad para reemplazar**: defensa (pierde 14,7 % de media) y
portero (14,1 %) primero; ataque (13,2 %) después; medio (9,8 %) al final. Y el
gris, además, se cansa antes.

## 5. Los cambios y el cansancio

Datos de `FLECHAS_Y_QUIMICA.md` y `CANSANCIO_INFORME.md`: los titulares
terminan cerca del 46 % de aguante, el descanso devuelve unos 30 puntos, y la
flecha multiplica el gasto (roja 1,25; gris 0,76).

- **Resistencia del once**: Hyypiä 77 es el que menos tiene; después Dum 79;
  luego Saylor, Sasel y Chiqui (80); Laudrup 83; SergioJaude y Epstein 84;
  Yunifantino y Harureadytoon 85; Keegan 87.
- **45'**: si hay un gris o un azul en el once, cámbialo en el descanso: el
  descanso devuelve unos 30 puntos, pero un gris vuelve a caer más rápido
  (×0,76 de aguante). Si todos están en verde o mejor, no gastes un cambio.
- **60-65'**: el primero. Hyypiä, si sigue en cancha, o el de peor flecha.
- **70-75'**: el segundo. El volante del lado que más te ataca, o el que esté
  por debajo del 55 %.
- **78-85'**: el tercero, Batistuta por Epstein o por Keegan. Un cambio al 80
  entra al 100 % contra gente al 55 %: es la ventaja más grande del final del
  partido.

## 6. Cómo se aplica en el editor 2.8

La Formación en vivo trabaja sobre **el bloque principal** de la memoria (es el
que lee el puente para que la web vea lo mismo que el juego). Por eso el paso 3
de la lista: no tener puesta la A ni la B.

Orden correcto en el editor:

1. Pantalla de alineación del juego abierta (previa del partido).
2. Tool PES5 → FK TUPADRE → Formación.
3. Bloque principal activo (sin Alineación A ni B marcada).
4. Los cuatro jugadores del banco a la cancha.
5. La variante 4-4-2 A-1 (reinicia flechas y actitudes: van después).
6. El reparto de la línea de cuatro (Saylor al DD, Dum al DI; arriba Sasel,
   Chiqui y Laudrup).
7. Flechas de ataque, actitud defensiva y marcaje, casilla por casilla.
8. Lanzadores y capitán.
9. Ajustes estrategia: los cuatro botones.
10. Ajustes equipo: lo que ya está (nivel, sistema, línea, presión, fuera,
    contra) no se toca.
11. Confirmar. En el juego, confirmar la alineación y **no tocar «Almacenar»**.

## 7. Lo que no está medido

- **El significado de A/B/C** en línea defensiva, zona de presión, fuera de
  juego y contraataque. No hay medición; el plan solo cambia lo que puede
  justificar con números y deja el resto como está.
- **El efecto de los códigos de los cuatro botones.** Los nombres salen del
  mapa del editor; su efecto en el partido no está medido.
- **Las flechas de ataque (actitud atacante).** Se sabe que cada diagonal es un
  bit propio y que no cuestan nada, pero no cómo las lee la CPU. Por eso el
  plan usa direcciones simples (↑) y ninguna diagonal.
- **El marcaje al hombre.** Los 44 titulares de los cuatro rivales analizados
  van en Zonas; no hay una prueba de marcaje como la de las flechas.
- **El costo de jugar fuera de puesto.** No hay una medición: ni de rendir en un
  puesto que no es el registrado, ni de jugar con el pie cambiado. Por eso la
  elección de carrileros se apoya en el registro del save (los cuatro son
  carrileros de oficio) y en el número, no en una pérdida cuantificada.
- **Los nombres de los puestos.** Las siglas de la casilla (`DD`, `DI`, `DLI`,
  `DLD`, `CDR`, `CIZ`…) y el nombre de la posición natural del jugador
  (Carrilero, Lateral, Volante…) son dos listas distintas: la equivalencia
  DD/DI = Carrilero y DLI/DLD = Lateral está confirmada en el juego por Jimbo, y
  CDR/CIZ = Volante sale del reparto del 4-4-2 A-1.
- **La química.** Medida y sin efecto sobre las estadísticas; con Trabajo en
  equipo 99 contra 40 el equipo alto tuvo menos posesión y la mitad de disparos.
  Por eso el plan no la optimiza: con los tres cambios queda en 82,0.
