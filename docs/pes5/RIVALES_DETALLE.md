# Rivales jugador por jugador

Segunda pasada sobre el save del 8-12-2026 (la última lectura de RIVALES1), solo lectura. Fuente: `datos_wakanda.json`, `datos_ganen.json`, `datos_junior.json` y `datos_fkt.json` (RIVALES1), leídos del save actual. No se escribió el save, ni la memoria del juego, ni se tocó el juego. La Mechita no se incluye: su once del save es el de fábrica. FKT entra solo como comparación.

**Cómo leer las flechas.** Son las flechas de ataque de la pantalla de alineación, no las flechas de condición del partido. Cada diagonal es su propio bit: `↖↘` son dos flechas marcadas en el mismo jugador, no la suma de dos. `↑` apunta al arco rival. La actitud defensiva va de Alto (baja a defender) a Bajo (se queda arriba).

**Cómo leer las mejoras.** En los base 79 se ve exacto: `79 → valor` por atributo. El 80 es el primer nivel y no se cuenta como compra; se listan los 81 o más. En los suscriptores se toma el piso del pack (84 o 85, el valor más bajo que no sea una estadística natural baja) y se listan los atributos por encima de ese piso. En los jugadores reales no se puede separar lo original de lo comprado: se listan sus atributos de 88 o más y se marca aparte una **compra probable** cuando hay un paquete reconocible (varios jugadores con el mismo bloque de valores, o muchos atributos clavados en 90).

**Abreviaturas.** Ata ataque, Def defensa, Equ equilibrio, Res resistencia, VMax velocidad máxima, Acel aceleración, Resp respuesta, Agi agilidad, PCond/VCond precisión/velocidad de conducción, PPC/VPC pase corto, PPL/VPL pase largo, Prec precisión, Pot potencia, TDisp técnica de disparo, Falta precisión de saque de falta, Efe efecto, Cab cabezazo, Tec técnica, Agre agresividad, Ment mentalidad, Port cualidades de portero, TEq trabajo en equipo. Las flechas se escriben con su símbolo; `-` es sin flecha.

## Resumen

- **El 4-3-3 actual de los tres rivales es reciente.** En los backups del 6 al 17 de noviembre los tres tenían otra formación principal, distinta en cada club; el patrón común solo aparece en el save del 8 de diciembre. La formación anterior sigue guardada en las alineaciones A y B, así que se puede comparar jugador por jugador qué cambió.
- **Las flechas actuales no son un capricho jugador por jugador: son el esqueleto del 4-3-3 de fábrica.** De 29 clubes del save que nadie renombró y juegan 4-3-3, las flechas más repetidas por casilla son portero ↙, segundo central ←, lateral derecho ↖ o ↖↘, lateral izquierdo ↑ o ↓, medio defensivo ↗. Los tres rivales repiten ese esqueleto casi entero; Junior le agrega segundas flechas y Wakanda es el único que reescribe la delantera.
- **La actitud defensiva sí se toca a mano.** La regla del juego medida con las 100 variantes de formación es fija por puesto: portero Normal; centrales, laterales y medio defensivo Alto; medios y carrileros Normal; extremos y delanteros Bajo. Quedan cuatro desviaciones confirmadas: una en Wakanda, una en Ganen y dos en Junior (más dos de segundo delantero, puesto que el catálogo de variantes no cubre).
- **El dinero fue al espinazo alto.** Los 10 suscriptores titulares miden 180 cm o más: portero de 205, central de 193, medios de 183-189 y delanteros de 190-197. El único extremo mejorado mide 182; ningún suscriptor titular baja de 180 cm. De los reales con compra probable, el único por debajo es Rooney (178).
- **Lo más comprado son atributos físicos y mentales, no de definición.** Equilibrio y Mentalidad 22, Respuesta y Resistencia 21, Velocidad máxima 19; después Trabajo en equipo, Aceleración, pase corto y Técnica 16. Ataque queda en 11 y Precisión en 10.
- **Por puesto, el medio es el que más se llevó:** Resistencia 13, Equilibrio 12, Respuesta 12, Mentalidad 12, VMax 11, pase corto 11. Los delanteros mejorados suman sobre todo Resistencia, VMax, Agresividad, Mentalidad y Equilibrio (5 cada uno).
- **Junior es el único con paquete evidente en jugadores reales:** Mellberg, Laursen, Delaney, Bouma y Barry comparten Defensa, Equilibrio y Respuesta en 90, y cuatro de los cinco no tienen ninguna habilidad. Rooney tiene 13 atributos clavados exactamente en 90. Se marca como compra probable, no como certeza.
- **FKT está en otro nivel de inversión:** sus titulares son base 79 o suscriptores sin una sola subida, y ninguno tiene habilidades. Solo gana en altura en el delantero (Epstein 205) y tiene un central de 191, en la media de los rivales.

## 1. WAKANDA FC

**4-3-3** · modo Semi-automatico · nivel Normal · línea C · presión B · fuera de juego C · contraataque B · sistema Normal. Botones: □ Sin estrategia · △ Contraataque · ○ Zona de presion · ✕ Ataque derecha.

### Once titular

| # | Puesto | Jugador | Tipo | Altura | Pie / banda | Flechas | Actitud | Marcaje | Habilidades | TEq |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | PT (Portero) | $Peter Rufai | suscriptor | 205 | der / ambas | ↙ | Normal | Zonas | Hab. portero penaltis, Hab. portero 1 a 1 | 88 |
| 1 | CT (Central) | Ismail Mamawave | real | 195 | der / ambas | - | Alto | Zonas | Marcar hombre, Marcaje | 82 |
| 2 | CT (Central) | Taribo West | real | 186 | izq / ambas | ← | Alto | Zonas | Marcaje | 88 |
| 3 | DD (Lateral derecho) | Thuram | real | 185 | der / der | ↖ ↘ | Alto | Zonas | Exterior, Marcar hombre, Hab. deslizandose | 85 |
| 4 | DI (Lateral izquierdo) | Babayaro | real | 185 | izq / izq | ↑ ↓ | Alto | Zonas | Marcaje | 82 |
| 5 | CCD (Medio defensivo) | Vieira | real | 191 | der / ambas | ↗ | Normal | Zonas | Reaccion, Cap. mando, Exterior, Marcar hombre, Hab. deslizandose | 88 |
| 6 | MP (Mediapunta) | T. Babangida | real | 168 | der / ambas | - | Normal | Zonas | Regate, Hab. regate | 83 |
| 7 | MP (Mediapunta) | $Killmonger | suscriptor | 180 | izq / izq | - | Normal | Zonas | Cap. mando, Pase, Disparos medios | 85 |
| 8 | ED (Extremo derecho) | $LuisYuNa | suscriptor | 182 | der / ambas | - | Bajo | Zonas | Regate, Pase, Disparos medios, Exterior | 85 |
| 9 | EI (Extremo izquierdo) | Martins | real | 170 | izq / ambas | ↖ | Bajo | Zonas | Regate, Hab. regate, Hab. goleadora, Hab. gol. 1 a 1, Lado, Exterior | 80 |
| 10 | DC (Delantero centro) | $Nwanko Kanu | suscriptor | 197 | izq / izq | → | Bajo | Zonas | Reaccion, Hab. goleadora, Hab. gol. 1 a 1, Hab. jugador poste, Hab. lanza penaltis, Exterior | 85 |

### Qué le mejoraron

Una fila por titular. En los suscriptores, el piso es el valor más bajo del pack; en los base 79, el 80 es gratis. En los reales, «sin base» significa que no se puede saber el valor original.

| # | Jugador | Tipo | Altura | Mejoras | Señal |
|---|---|---|---|---|---|
| 0 | $Peter Rufai | suscriptor | 205 | piso 84: Resp 84→90, Salto 84→90, Port 84→90, Def 84→88, Equ 84→88, Ment 84→88, TEq 84→88 | — |
| 1 | Ismail Mamawave | real | 195 | sin base. 88+: ningún atributo de 88 o más | Sin señal de paquete. |
| 2 | Taribo West | real | 186 | sin base. 88+: Def 90, TEq 88 | Sin señal de paquete. |
| 3 | Thuram | real | 185 | sin base. 88+: Def 93, Equ 90, Salto 89, Resp 88 | Sin señal de paquete. |
| 4 | Babayaro | real | 185 | sin base. 88+: ningún atributo de 88 o más | Sin señal de paquete. |
| 5 | Vieira | real | 191 | sin base. 88+: Equ 91, Res 90, VPC 90, TEq 88 | Sin señal de paquete. |
| 6 | T. Babangida | real | 168 | sin base. 88+: VCond 88 | Sin señal de paquete. |
| 7 | $Killmonger | suscriptor | 180 | piso 84: Pot 84→90, Tec 84→90, VCond 84→89, VMax 84→88, VPC 84→88, TDisp 84→88, Ata 84→87, Resp 84→87, PCond 84→87, Equ 84→86, Res 84→86, Agi 84→86, PPC 84→86, VPL 84→86, Agre 84→86, Ment 84→86, Acel 84→85, PPL 84→85, Prec 84→85, Salto 84→85, TEq 84→85 | — |
| 8 | $LuisYuNa | suscriptor | 182 | piso 85: Resp 85→90, Tec 85→90, Ata 85→88, Equ 85→88, Res 85→88, Agre 85→88, VMax 85→86, Acel 85→86 | — |
| 9 | Martins | real | 170 | sin base. 88+: VMax 99, Acel 99, Agi 97, VCond 96, Salto 95, Agre 88 | Sin señal de paquete. |
| 10 | $Nwanko Kanu | suscriptor | 197 | piso 84: Ata 84→90, Resp 84→90, Pot 84→90, TDisp 84→90, Tec 84→90, Agre 84→89, VMax 84→88, Acel 84→88, Agi 84→88, Prec 84→88, Falta 84→88, PCond 84→87, Res 84→86, VCond 84→86, VPC 84→86, Cab 84→86, Ment 84→86, Equ 84→85, PPC 84→85, PPL 84→85, Efe 84→85, Salto 84→85, TEq 84→85 | — |

### Banca (los 12 que pueden entrar)

| # | Jugador | Puesto natural | Tipo | Altura | Pie / banda | Habilidades | TEq | Mejoras |
|---|---|---|---|---|---|---|---|---|
| 11 | Joseph Dosu | Portero | base 79 | 190 | izq / ambas | — | 80 | Resp 79→85, Port 79→84, Equ 79→83, Salto 79→82, Ment 79→82 |
| 12 | Uche Okafor | Central | real | 193 | der / ambas | — | 83 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 13 | Mobi Oparaku | Central | real | 185 | der / der | Marcaje | 85 | sin base. 88+: Def 90 · Sin señal de paquete. |
| 14 | Eze Chukwuemaka | Carrilero | base 79 | 184 | der / ambas | Exterior | 82 | VMax 79→85, Def 79→84, Ment 79→84, Res 79→83, Acel 79→83, Equ 79→82, Resp 79→82, Agi 79→82, VCond 79→82, PPC 79→82, VPC 79→82, TEq 79→82 |
| 15 | Ben Iroha | Carrilero | base 79 | 182 | der / ambas | — | 79 | ninguna (todo en 79-80) |
| 16 | Oliseh | Centrocampista defensivo (MCD) | real | 176 | der / ambas | Pase, Exterior | 85 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 17 | Teslim Fatusi | Centrocampista defensivo (MCD) | base 79 | 179 | izq / ambas | — | 82 | Res 79→84, Def 79→83, PPL 79→83, Ment 79→83, PCond 79→82, PPC 79→82, VPC 79→82, VPL 79→82, TEq 79→82, Resp 79→81 |
| 18 | Enrique Kiprop | Volante | base 79 | 178 | izq / izq | Reaccion, Centro | 80 | VPL 79→84, Tec 79→84, Agre 79→84, Ata 79→83, Equ 79→83, Res 79→83, Acel 79→83, PCond 79→83, Ment 79→83, VMax 79→82, VCond 79→82 |
| 19 | Kike Ramos | Mediapunta | real | 185 | der / ambas | Regate, Reaccion, Hab. pase 1 toque | 83 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 20 | Roger Milla | Delantero centro (DC) | real | 174 | der / ambas | Regate, Hab. goleadora, Hab. gol. 1 a 1, Exterior | 78 | sin base. 88+: Prec 92, Ata 90, Equ 90, Agre 90, PCond 89, Resp 88, Pot 88, Tec 88 · Sin señal de paquete. |
| 21 | Rafael | Delantero centro (DC) | real | 180 | der / ambas | Lineas | 80 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 22 | Mamadou Wanyama | Delantero centro (DC) | base 79 | 178 | der / der | Lado | 80 | Equ 79→85, VMax 79→85, PCond 79→85, VCond 79→85, Tec 79→85, PPL 79→84, Ata 79→83, VPC 79→83, Agre 79→83, Ment 79→83, Res 79→82, Prec 79→82, Pot 79→81 |

Los 12 de la banca no tienen flechas, actitud ni marcaje propios: esos campos solo se guardan para los 11 titulares.

### Alineaciones A y B

**A** (4-4-2) y **B** (4-4-2) son la misma alineación, byte a byte: mismos 11, mismas flechas, misma actitud. Es la formación anterior a la principal actual. Once: PT $Peter Rufai · CT Ismail Mamawave · CT Taribo West · DD Thuram · DI Babayaro · CCD Vieira · CDR T. Babangida · CIZ $Killmonger · MP $LuisYuNa · SD Martins · DC $Nwanko Kanu.

Flechas: $Peter Rufai - · Ismail Mamawave ↗ · Taribo West - · Thuram ↖↘ · Babayaro - · Vieira ↗ · T. Babangida → · $Killmonger ←↘ · $LuisYuNa ↖ · Martins ↖↗ · $Nwanko Kanu ↑→.

Actitud: $Peter Rufai N · Ismail Mamawave A · Taribo West A · Thuram A · Babayaro A · Vieira A · T. Babangida A · $Killmonger A · $LuisYuNa N · Martins B · $Nwanko Kanu N (NAAAAAAANBN). Marcaje: Zonas en los 11. Ajustes: nivel Normal, línea C, presión B, fuera de juego C, contraataque B.

## 2. GANEN O BAN FC

**4-3-3** · modo Manual · nivel Normal · línea A · presión B · fuera de juego B · contraataque B · sistema Normal. Botones: □ Ataque centro · △ Ataque derecha · ○ Ataque izquierda · ✕ Contraataque.

### Once titular

| # | Puesto | Jugador | Tipo | Altura | Pie / banda | Flechas | Actitud | Marcaje | Habilidades | TEq |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | PT (Portero) | Kahn | real | 188 | der / ambas | ↙ | Normal | Zonas | Hab. portero penaltis, Hab. portero 1 a 1 | 90 |
| 1 | CT (Central) | Maldini | real | 186 | der / ambas | - | Alto | Zonas | Pase, Exterior, Marcaje, Control linea defensa | 95 |
| 2 | CT (Central) | $LeoVillafañe | suscriptor | 193 | izq / ambas | ← | Alto | Zonas | Marcar hombre, Marcaje, Control linea defensa | 84 |
| 3 | DD (Lateral derecho) | Sibaria | real | 187 | der / der | ↖ | Alto | Zonas | Lado, Marcaje | 85 |
| 4 | DI (Lateral izquierdo) | Quishpe | real | 194 | izq / ambas | ↑ | Alto | Zonas | Marcaje | 83 |
| 5 | CC (Medio centro) | $LuaQMais | suscriptor | 189 | der / ambas | ↙ | Normal | Zonas | Pase, Disparos medios, Hab. lanza penaltis, Marcaje | 87 |
| 6 | CC (Medio centro) | Frank Kafka | real | 192 | der / ambas | → | Alto | Zonas | Hab. deslizandose, Marcaje | 85 |
| 7 | CC (Medio centro) | $ChamoRuben | suscriptor | 188 | izq / ambas | ← | Normal | Zonas | Regate, Pase, Disparos medios, Hab. pase 1 toque | 87 |
| 8 | DC (Delantero centro) | Tostao | real | 170 | izq / ambas | ↖ ↓ | Bajo | Zonas | Regate, Cap. posic., Pase, Hab. jugador poste, Hab. lanza penaltis, Exterior | 96 |
| 9 | EI (Extremo izquierdo) | Henry | real | 188 | der / ambas | ↑ ↙ | Bajo | Zonas | Regate, Hab. regate, Reaccion, Pase, Hab. goleadora, Hab. gol. 1 a 1, Disparos medios, Lado, Hab. lanza penaltis, Exterior | 82 |
| 10 | DC (Delantero centro) | $GR | suscriptor | 190 | der / ambas | ↗ | Bajo | Zonas | Reaccion, Hab. goleadora, Hab. gol. 1 a 1, Hab. lanza penaltis | 86 |

### Qué le mejoraron

Una fila por titular. En los suscriptores, el piso es el valor más bajo del pack; en los base 79, el 80 es gratis. En los reales, «sin base» significa que no se puede saber el valor original.

| # | Jugador | Tipo | Altura | Mejoras | Señal |
|---|---|---|---|---|---|
| 0 | Kahn | real | 188 | sin base. 88+: Ment 97, Def 96, Equ 95, Resp 93, Port 92, Salto 90, TEq 90 | Sin señal de paquete. |
| 1 | Maldini | real | 186 | sin base. 88+: Def 98, Ment 98, TEq 95, Equ 88 | Sin señal de paquete. |
| 2 | $LeoVillafañe | suscriptor | 193 | piso 84: Def 84→90, Equ 84→90, Cab 84→90, Salto 84→90, Ment 84→90, Resp 84→88, Agi 84→88, Pot 84→87, Res 84→85, VMax 84→85, Acel 84→85, PCond 84→85, VCond 84→85, PPC 84→85, VPC 84→85, PPL 84→85, VPL 84→85, Prec 84→85, TDisp 84→85, Falta 84→85, Tec 84→85 | — |
| 3 | Sibaria | real | 187 | sin base. 88+: ningún atributo de 88 o más | Sin señal de paquete. |
| 4 | Quishpe | real | 194 | sin base. 88+: Def 90 | Sin señal de paquete. |
| 5 | $LuaQMais | suscriptor | 189 | piso 85: Equ 85→90, Res 85→90, Pot 85→88, TDisp 85→88, Ment 85→88, Ata 85→87, Def 85→87, VMax 85→87, Acel 85→87, Resp 85→87, Agi 85→87, PCond 85→87, VCond 85→87, PPC 85→87, VPC 85→87, PPL 85→87, Prec 85→87, Cab 85→87, Salto 85→87, TEq 85→87, VPL 85→86, Falta 85→86 | — |
| 6 | Frank Kafka | real | 192 | sin base. 88+: Def 90, Equ 88, Res 88, Cab 88, Salto 88 | Sin señal de paquete. |
| 7 | $ChamoRuben | suscriptor | 188 | piso 84: Ata 84→90, PCond 84→89, Equ 84→88, Res 84→88, PPC 84→88, VPC 84→88, Tec 84→88, VMax 84→87, Acel 84→87, Resp 84→87, Agi 84→87, VCond 84→87, PPL 84→87, VPL 84→87, Prec 84→87, TDisp 84→87, Efe 84→87, Cab 84→87, Salto 84→87, Ment 84→87, TEq 84→87, Pot 84→86, Falta 84→85, Agre 84→85 | — |
| 8 | Tostao | real | 170 | sin base. 88+: Prec 97, Tec 97, Ment 96, TEq 96, Ata 95, PPC 94, Falta 93, Resp 91, VPC 90, PCond 89, PPL 89, Agre 89, VPL 88, Pot 88 | Sin señal de paquete. |
| 9 | Henry | real | 188 | sin base. 88+: Ata 98, Tec 97, Acel 96, Prec 95, PCond 94, TDisp 93, VMax 92, Pot 88 | Sin señal de paquete. |
| 10 | $GR | suscriptor | 190 | piso 85: Ata 85→90, Equ 85→90, Resp 85→90, Prec 85→90, TDisp 85→90, Pot 85→89, Res 85→88, Cab 85→88, Salto 85→88, Agre 85→88, VMax 85→87, Acel 85→87, Tec 85→87, Ment 85→87, Agi 85→86, PCond 85→86, VCond 85→86, PPC 85→86, TEq 85→86 | — |

### Banca (los 12 que pueden entrar)

| # | Jugador | Puesto natural | Tipo | Altura | Pie / banda | Habilidades | TEq | Mejoras |
|---|---|---|---|---|---|---|---|---|
| 11 | R. Zapata | Portero | real | 192 | der / ambas | Hab. portero penaltis, Hab. portero 1 a 1 | 83 | sin base. 88+: Def 88, Resp 88 · Sin señal de paquete. |
| 12 | Kontermann | Central | real | 187 | der / ambas | Marcaje, Control linea defensa | 83 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 13 | Hageland | Central | real | 188 | der / der | Marcaje | 82 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 14 | Banakken | Central | real | 187 | der / ambas | Marcaje | 79 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 15 | Klahold | Lateral | base 79 | 185 | izq / izq | — | 80 | ninguna (todo en 79-80) |
| 16 | Essermon | Centrocampista central (MC) | real | 179 | der / der | — | 80 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 17 | H. Stranz | Centrocampista defensivo (MCD) | base 79 | 194 | der / der | Pase, Marcaje | 82 | Equ 79→85, Ata 79→83, Res 79→83, PCond 79→83, VCond 79→83, Prec 79→83, TDisp 79→83, Cab 79→83, Salto 79→83, Def 79→82, VMax 79→82, Acel 79→82, Resp 79→82, Agi 79→82, PPC 79→82, VPC 79→82, PPL 79→82, VPL 79→82, Pot 79→82, Tec 79→82, Agre 79→82, Ment 79→82, TEq 79→82 |
| 18 | M. Bozkovic | Centrocampista defensivo (MCD) | base 79 | 186 | der / ambas | — | 80 | ninguna (todo en 79-80) |
| 19 | Y. Anchico | Mediapunta | base 79 | 182 | der / ambas | Pase, Exterior | 82 | Tec 79→83, Ata 79→82, VMax 79→82, Acel 79→82, Resp 79→82, Agi 79→82, PPC 79→82, PPL 79→82, Prec 79→82, TDisp 79→82, Efe 79→82, Ment 79→82, TEq 79→82, Equ 79→81, Res 79→81, VPC 79→81, VPL 79→81, Cab 79→81, Salto 79→81, Agre 79→81 |
| 20 | Akliouche | Segundo delantero (SD) | real | 183 | izq / ambas | Hab. regate, Pase | 79 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 21 | Haedo Valdez | Delantero centro (DC) | real | 178 | der / ambas | Hab. goleadora, Hab. gol. 1 a 1 | 82 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 22 | R. Makarte | Delantero centro (DC) | real | 186 | izq / ambas | Hab. goleadora | 83 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |

Los 12 de la banca no tienen flechas, actitud ni marcaje propios: esos campos solo se guardan para los 11 titulares.

### Alineaciones A y B

**A** (4-4-2) y **B** (4-4-2) son la misma alineación, byte a byte: mismos 11, mismas flechas, misma actitud. Es la formación anterior a la principal actual. Once: PT Kahn · CT Maldini · CT $LeoVillafañe · DD Sibaria · DI Quishpe · CCD $LuaQMais · CDR Frank Kafka · CIZ $ChamoRuben · MP Tostao · DC Henry · DC $GR.

Flechas: Kahn - · Maldini - · $LeoVillafañe - · Sibaria - · Quishpe - · $LuaQMais ↗↙ · Frank Kafka → · $ChamoRuben ←↘ · Tostao ↖ · Henry - · $GR ↑→.

Actitud: Kahn N · Maldini N · $LeoVillafañe N · Sibaria N · Quishpe N · $LuaQMais A · Frank Kafka A · $ChamoRuben A · Tostao N · Henry N · $GR N (NNNNNAAANNN). Marcaje: Zonas en los 11. Ajustes: nivel Normal, línea A, presión B, fuera de juego B, contraataque B.

## 3. ATL. JUNIOR YOSHUA

**4-3-3** · modo Semi-automatico · nivel Normal · línea B · presión A · fuera de juego B · contraataque A · sistema Normal · líbero. Botones: □ Sin estrategia · △ Zona de presion · ○ Contraataque · ✕ Ataque centro.

### Once titular

| # | Puesto | Jugador | Tipo | Altura | Pie / banda | Flechas | Actitud | Marcaje | Habilidades | TEq |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | PT (Portero) | Buffon | real | 191 | der / ambas | ↙ | Normal | Zonas | Hab. portero penaltis, Hab. portero 1 a 1 | 85 |
| 1 | CT (Central) | Mellberg | real | 194 | der / der | - | Alto | Zonas | — | 88 |
| 2 | CT (Central) | M. Laursen | real | 188 | der / ambas | ← | Alto | Zonas | — | 90 |
| 3 | DD (Lateral derecho) | Delaney | real | 188 | der / der | ↖ ↘ | Alto | Zonas | — | 87 |
| 4 | DI (Lateral izquierdo) | Bouma | real | 180 | izq / izq | ↑ ↓ | Alto | Zonas | — | 90 |
| 5 | CCD (Medio defensivo) | $Memes | suscriptor | 183 | der / der | ↗ | Alto | Zonas | Marcaje | 90 |
| 6 | CC (Medio centro) | $Messirve | suscriptor | 185 | izq / izq | → | Alto | Zonas | Pase, Centro | 90 |
| 7 | CC (Medio centro) | Barry | real | 183 | izq / izq | ← ↘ | Alto | Zonas | Pase | 90 |
| 8 | SD (Segundo delantero) | Rooney | real | 178 | der / ambas | ↖ ↓ | Normal | Zonas | Regate, Hab. regate, Reaccion, Pase, Hab. goleadora, Hab. gol. 1 a 1, Disparos medios, Exterior, Hab. deslizandose | 85 |
| 9 | SD (Segundo delantero) | Maradona | real | 164 | izq / ambas | ↑ ↙ | Normal | Zonas | Regate, Hab. regate, Pase, Hab. goleadora, Hab. gol. 1 a 1, Disparos medios, Lado, Hab. lanza penaltis, Hab. pase 1 toque, Exterior | 85 |
| 10 | SD (Segundo delantero) | Eusebio | real | 175 | der / ambas | ↗ | Bajo | Zonas | Regate, Hab. goleadora, Hab. gol. 1 a 1, Hab. lanza penaltis, Exterior | 85 |

### Qué le mejoraron

Una fila por titular. En los suscriptores, el piso es el valor más bajo del pack; en los base 79, el 80 es gratis. En los reales, «sin base» significa que no se puede saber el valor original.

| # | Jugador | Tipo | Altura | Mejoras | Señal |
|---|---|---|---|---|---|
| 0 | Buffon | real | 191 | sin base. 88+: Def 97, Resp 97, Port 97, Salto 92, Equ 90 | Sin señal de paquete. |
| 1 | Mellberg | real | 194 | sin base. 88+: Def 90, Equ 90, Resp 90, Ment 90, TEq 88 | Compra probable: bloque Def/Equ/Resp = 90 compartido con otros 4; sin ninguna habilidad. Cinco jugadores distintos con el mismo trío exacto no es un dato de fábrica. |
| 2 | M. Laursen | real | 188 | sin base. 88+: Def 90, Equ 90, Resp 90, TEq 90 | Compra probable: bloque Def/Equ/Resp = 90 compartido con otros 4; sin ninguna habilidad. Cinco jugadores distintos con el mismo trío exacto no es un dato de fábrica. |
| 3 | Delaney | real | 188 | sin base. 88+: Def 90, Equ 90, Resp 90, Ment 88 | Compra probable: bloque Def/Equ/Resp = 90 compartido con otros 4; sin ninguna habilidad. Cinco jugadores distintos con el mismo trío exacto no es un dato de fábrica. |
| 4 | Bouma | real | 180 | sin base. 88+: Def 90, Equ 90, Resp 90, TEq 90 | Compra probable: bloque Def/Equ/Resp = 90 compartido con otros 4; sin ninguna habilidad. Cinco jugadores distintos con el mismo trío exacto no es un dato de fábrica. |
| 5 | $Memes | suscriptor | 183 | piso 85: Def 85→90, Equ 85→90, Res 85→90, VMax 85→90, Resp 85→90, Ment 85→90, TEq 85→90, PPC 85→86 | — |
| 6 | $Messirve | suscriptor | 185 | piso 85: Equ 85→90, Res 85→90, Resp 85→90, PPC 85→90, PPL 85→90, Tec 85→90, Ment 85→90, TEq 85→90, Agre 85→86 | — |
| 7 | Barry | real | 183 | sin base. 88+: Def 90, Equ 90, Resp 90, TEq 90 | Compra probable: bloque Def/Equ/Resp = 90 compartido con otros 4; solo Pase como habilidad. Cinco jugadores distintos con el mismo trío exacto no es un dato de fábrica. |
| 8 | Rooney | real | 178 | sin base. 88+: Equ 90, Res 90, VMax 90, Acel 90, Resp 90, Agi 90, PCond 90, VCond 90, Pot 90, TDisp 90, Tec 90, Agre 90, Ment 90. 13 atributos clavados en 90 | Compra probable: 13 atributos clavados exactamente en 90, de ramas distintas; un real de fábrica no repite el mismo valor en trece ramas. |
| 9 | Maradona | real | 164 | sin base. 88+: Ata 99, PCond 99, Tec 99, Agi 97, Falta 96, Acel 95, VCond 95, Prec 95, TDisp 95, Efe 95, PPC 94, Resp 93, Equ 90, VMax 90, PPL 90, Pot 90, Agre 90, Ment 90 | Sin señal de paquete. |
| 10 | Eusebio | real | 175 | sin base. 88+: Pot 98, Ata 96, PCond 96, Prec 96, VMax 93, VCond 93, Equ 90, Res 90, Acel 90, Resp 90, Tec 90, Ment 90, Cab 88 | Sin señal de paquete. |

### Banca (los 12 que pueden entrar)

| # | Jugador | Puesto natural | Tipo | Altura | Pie / banda | Habilidades | TEq | Mejoras |
|---|---|---|---|---|---|---|---|---|
| 11 | Sorensen | Portero | real | 195 | der / ambas | — | 85 | sin base. 88+: Port 90 · Sin señal de paquete. |
| 12 | A. Hughes | Central | real | 183 | der / ambas | — | 84 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 13 | Cahill | Central | real | 188 | der / ambas | — | 84 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 14 | De La Cruz | Carrilero | base 79 | 174 | der / der | — | 83 | Equ 79→84, Resp 79→84, Def 79→83, Ment 79→83, TEq 79→83, Res 79→82, VMax 79→82, PPC 79→82, PPL 79→82, Cab 79→82, Salto 79→82, Tec 79→82, Acel 79→81, Agi 79→81 |
| 15 | Samuel | Carrilero | real | 180 | der / izq | — | 84 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 16 | Djemba Djemba | Centrocampista defensivo (MCD) | base 79 | 174 | der / ambas | — | 85 | Def 79→85, Equ 79→85, Resp 79→85, Ment 79→85, TEq 79→85, Res 79→82, VMax 79→82, PPC 79→82, Cab 79→82, Salto 79→82, Tec 79→82, Acel 79→81, Agi 79→81 |
| 17 | Ridgewell | Central | real | 178 | der / der | — | 84 | sin base. 88+: ningún atributo de 88 o más · Sin señal de paquete. |
| 18 | Milner | Volante | base 79 | 170 | der / ambas | — | 84 | Ment 79→84, TEq 79→84, Equ 79→83, Resp 79→83, Res 79→82, VMax 79→82, Acel 79→82, PPC 79→82, PPL 79→82, Tec 79→82, Agi 79→81, PCond 79→81, VCond 79→81 |
| 19 | $TeoGutierrez | Delantero centro (DC) | suscriptor | 184 | der / ambas | — | 85 | piso 85: Equ 85→90, Res 85→90, VMax 85→90, Acel 85→90, Resp 85→90, PCond 85→90, Ment 85→90, Agre 85→89 |
| 20 | $Carlos Bacca | Delantero centro (DC) | suscriptor | 192 | der / ambas | Hab. goleadora | 85 | piso 85: Equ 85→90, Res 85→90, Resp 85→90, Cab 85→90, Salto 85→90, Ment 85→90, Ata 85→88, Agre 85→87, VMax 85→86, Prec 85→86, TDisp 85→86, Tec 85→86 |
| 21 | Hendrie | Centrocampista central (MC) | base 79 | 178 | der / der | — | 83 | Resp 79→84, Equ 79→83, Ment 79→83, TEq 79→83, Res 79→82, VMax 79→82, PPC 79→82, PPL 79→82, Tec 79→82, Acel 79→81, Agi 79→81 |
| 22 | Phillips | Delantero centro (DC) | base 79 | 168 | der / ambas | — | 80 | ninguna (todo en 79-80) |

Los 12 de la banca no tienen flechas, actitud ni marcaje propios: esos campos solo se guardan para los 11 titulares.

### Alineaciones A y B

**A** (4-4-2) y **B** (4-4-2) son la misma alineación, byte a byte: mismos 11, mismas flechas, misma actitud. Es la formación anterior a la principal actual. Once: PT Buffon · CT Mellberg · CT M. Laursen · DD Delaney · DI Bouma · CC $Memes · CC $Messirve · CDR Barry · CIZ Rooney · DC Maradona · DC Eusebio.

Flechas: Buffon - · Mellberg - · M. Laursen - · Delaney ↖↘ · Bouma ↓ · $Memes ↗↙ · $Messirve → · Barry - · Rooney ←↖↙ · Maradona ↑ · Eusebio →.

Actitud: Buffon A · Mellberg A · M. Laursen A · Delaney A · Bouma N · $Memes N · $Messirve N · Barry N · Rooney A · Maradona N · Eusebio B (AAAANNNNANB). Marcaje: Zonas en los 11. Ajustes: nivel Normal, línea C, presión C, fuera de juego C, contraataque A.

## Perfil por tipo de jugador que mejoraron

Solo suscriptores y base 79 con mejoras confirmadas (los reales van aparte, como compra probable). El perfil sale de los diez suscriptores titulares y de la banca base 79.

- **Portero de área, 205 cm.** $Peter Rufai (Wakanda): Respuesta, Salto y Cualidades de portero en 90; Defensa, Equilibrio, Mentalidad y TEq en 88. Habilidades: penaltis y 1 a 1. Es el único portero mejorado con dinero; Kahn (188) y Buffon (191) son reales, sin señal de paquete.
- **Central de área, 193 cm.** $LeoVillafañe (Ganen): Defensa, Equilibrio, Cabezazo, Salto y Mentalidad en 90; Respuesta y Agilidad en 88; Potencia 87. Habilidades: marcar hombre, marcaje y control de línea defensiva. Ningún otro central suscriptor fue mejorado; los otros centrales son reales.
- **Medio central completo y alto, 188-189 cm.** $LuaQMais (189) y $ChamoRuben (188) en Ganen: casi todo entre 85 y 90, con Equilibrio y Resistencia en 90; no son especialistas. $Memes (183) tiene Defensa, Equilibrio, Resistencia, Respuesta, Mentalidad y TEq en 90; $Messirve (185) tiene Equilibrio, Resistencia, Respuesta, pase corto, pase largo, Técnica, Mentalidad y TEq en 90. Son medios de ida y vuelta, no un 5 destructor ni un 10 fino.
- **Mediapunta zurdo, 180 cm.** $Killmonger (Wakanda): todo entre 84 y 90, con Potencia y Técnica en 90, velocidad de conducción 89 y pase corto 86. Habilidades: capitanía, pase y disparos medios. Es el único creativo de 180 cm mejorado.
- **Extremo técnico, 182 cm.** $LuisYuNa (Wakanda): Respuesta y Técnica en 90, Ataque, Equilibrio, Resistencia y Agresividad en 88, velocidad máxima y aceleración 86. Habilidades: regate, pase, disparos medios y exterior. No es un extremo de velocidad pura: el único velocista del equipo es Martins (real, 99).
- **Delantero de área, 197 cm.** $Nwanko Kanu (Wakanda): Ataque, Potencia, Técnica de disparo, Respuesta y Técnica en 90; Precisión y Agresividad 88-89. Habilidades: goleadora, gol 1 a 1, jugador poste, penaltis, exterior y reacción. Es el 9 de referencia del torneo.
- **Delantero completo, 190 cm.** $GR (Ganen): Ataque, Equilibrio, Respuesta, Precisión y Técnica de disparo en 90; Potencia 89; Cabezazo y Salto 88. Habilidades: goleadora, gol 1 a 1, penaltis y reacción.
- **Banca de delanteros, dos perfiles.** $Carlos Bacca (192, Junior): Cabezazo y Salto en 90, Ataque 88, goleadora. $TeoGutierrez (184, Junior): Velocidad máxima, Aceleración, Equilibrio, Resistencia, Respuesta y Mentalidad en 90; es el cambio rápido.
- **Banca base 79, para que el cambio no baje el nivel.** Porteros de 190; carrileros de 174-184; medios defensivos de 174-194; volantes de 170-178; delanteros de 168-178. Suben entre 2 y 6 puntos en casi todos los atributos (por ejemplo H. Stranz, 194 cm: Equilibrio 79→85 y casi todo lo demás 82-83), pero ninguno llega a 86. Habilidades: solo algunos (Eze Chukwuemaka exterior; Kiprop reacción y centro; Wanyama lado; H. Stranz pase y marcaje; Anchico pase y exterior).
- **Lo que no mejoraron.** No hay laterales titulares mejorados en ninguno de los tres: los laterales son reales (Thuram, Babayaro, Sibaria, Quishpe, Delaney, Bouma) o base 79 en la banca. Tampoco hay un segundo extremo mejorado: el otro extremo es Martins o Henry, reales.

## Patrones cruzados

Cuenta sobre los tres rivales, titulares y banca, solo suscriptores y base 79 con mejora confirmada. Un atributo cuenta una vez por jugador, no por punto subido. Los paquetes probables de reales se informan aparte para no mezclar certeza con inferencia.

### Atributos más comprados

| # | Atributo | Jugadores | | # | Atributo | Jugadores |
|---|---|---|---|---|---|---|
| 1 | Equ | 22 | | 14 | Agre | 12 |
| 2 | Ment | 22 | | 15 | Ata | 11 |
| 3 | Resp | 21 | | 16 | VCond | 11 |
| 4 | Res | 21 | | 17 | VPC | 10 |
| 5 | VMax | 19 | | 18 | Prec | 10 |
| 6 | TEq | 16 | | 19 | Cab | 10 |
| 7 | Acel | 16 | | 20 | Def | 9 |
| 8 | PPC | 16 | | 21 | TDisp | 9 |
| 9 | Tec | 16 | | 22 | VPL | 8 |
| 10 | Salto | 13 | | 23 | Pot | 8 |
| 11 | Agi | 13 | | 24 | Falta | 4 |
| 12 | PPL | 13 | | 25 | Efe | 3 |
| 13 | PCond | 12 | | 26 | Port | 2 |

Si se suman los paquetes probables de Junior, Defensa, Equilibrio y Respuesta suben 5 cada uno (los cinco defensas) y Mentalidad, Resistencia, VMax, Acel, Respuesta, Agilidad, PCond, VCond, Potencia, TDisp, Técnica y Agresividad suben 1 (Rooney). Aun así el orden no cambia: Mentalidad, Equilibrio y Respuesta siguen arriba.

### Por puesto

- **Portero:** Equ 2, Resp 2, Salto 2, Ment 2, Port 2, Def 1, TEq 1. Rufai y el base 79 Joseph Dosu.
- **Defensa:** Def 3, Equ 3, Res 3, VMax 3, Acel 3, Resp 3, Agi 3, PPC 3, Ment 3, VCond 2, VPC 2, TEq 2, PPL 2, Cab 2, Salto 2, Tec 2, PCond 1, VPL 1, Prec 1, Pot 1, TDisp 1, Falta 1. Es la línea con menos jugadores mejorados: el central de Ganen y dos carrileros base 79 de banca (Eze Chukwuemaka y De La Cruz).
- **Medio:** Res 13, Equ 12, Resp 12, Ment 12, VMax 11, PPC 11, TEq 11, Acel 10, Tec 10, PPL 9, Agi 8, Ata 7, PCond 7, VPL 7, Agre 7, VCond 6, VPC 6, Salto 6, Prec 5, TDisp 5, Def 5, Cab 5, Pot 4, Falta 2, Efe 2.
- **Delantero:** Equ 5, Res 5, VMax 5, Agre 5, Ment 5, Ata 4, Resp 4, PCond 4, Prec 4, Tec 4, Acel 3, VCond 3, Pot 3, TDisp 3, Cab 3, Salto 3, Agi 2, PPC 2, VPC 2, PPL 2, TEq 2, Falta 1, Efe 1.

### Altura por puesto (once de los tres)

| Puesto | n | Media | Alturas (club) |
|---|---|---|---|
| Portero | 3 | 195 | 205 ($Peter Rufai), 188 (Kahn), 191 (Buffon) |
| Central | 6 | 190 | 195 (Ismail Mamawave), 186 (Taribo West), 186 (Maldini), 193 ($LeoVillafañe), 194 (Mellberg), 188 (M. Laursen) |
| Lateral derecho | 3 | 187 | 185 (Thuram), 187 (Sibaria), 188 (Delaney) |
| Lateral izquierdo | 3 | 186 | 185 (Babayaro), 194 (Quishpe), 180 (Bouma) |
| Medio defensivo | 2 | 187 | 191 (Vieira), 183 ($Memes) |
| Medio | 7 | 184 | 168 (T. Babangida), 180 ($Killmonger), 189 ($LuaQMais), 192 (Frank Kafka), 188 ($ChamoRuben), 185 ($Messirve), 183 (Barry) |
| Extremo | 3 | 180 | 182 ($LuisYuNa), 170 (Martins), 188 (Henry) |
| Delantero | 6 | 179 | 197 ($Nwanko Kanu), 170 (Tostao), 190 ($GR), 178 (Rooney), 164 (Maradona), 175 (Eusebio) |

La media esconde dos cosas: el espinazo es alto (porteros 188-205, centrales 186-195, medio defensivo 183-191) y los bajos son los reales de talento (Babangida 168, Martins 170, Tostao 170, Maradona 164). Los suscriptores mejorados no están en esa lista de bajos.

### Habilidades por puesto

- **Portero:** Hab. portero penaltis 3, Hab. portero 1 a 1 3.
- **Central:** Marcaje 4, Marcar hombre 2, Control linea defensa 2, Pase 1, Exterior 1.
- **Lateral derecho:** Exterior 1, Marcar hombre 1, Hab. deslizandose 1, Lado 1, Marcaje 1.
- **Lateral izquierdo:** Marcaje 2.
- **Medio defensivo:** Reaccion 1, Cap. mando 1, Exterior 1, Marcar hombre 1, Hab. deslizandose 1, Marcaje 1.
- **Medio:** Pase 5, Disparos medios 3, Regate 2, Marcaje 2, Hab. regate 1, Cap. mando 1, Hab. lanza penaltis 1, Hab. deslizandose 1, Hab. pase 1 toque 1, Centro 1.
- **Extremo:** Regate 3, Exterior 3, Pase 2, Disparos medios 2, Hab. regate 2, Hab. goleadora 2, Hab. gol. 1 a 1 2, Lado 2, Reaccion 1, Hab. lanza penaltis 1.
- **Delantero:** Hab. goleadora 5, Hab. gol. 1 a 1 5, Hab. lanza penaltis 5, Exterior 5, Regate 4, Reaccion 3, Pase 3, Hab. jugador poste 2, Hab. regate 2, Disparos medios 2, Cap. posic. 1, Hab. deslizandose 1, Lado 1, Hab. pase 1 toque 1.

Los porteros son los únicos con un paquete fijo: penaltis y 1 a 1 en los tres. Los centrales llevan marcaje (4 de 6) y, en Ganen, control de línea. Los medios llevan pase (5) y disparos medios (3). Los delanteros llevan goleadora, gol 1 a 1, penaltis y exterior (5 de 6 cada una), más regate (4). Los extremos llevan regate y exterior (3 de 3 cada una).

### Flechas por puesto (ahora)

| Puesto | Flechas (n) |
|---|---|
| Portero | ↙ (3) |
| Central | - (3), ← (3) |
| Lateral derecho | ↖↘ (2), ↖ (1) |
| Lateral izquierdo | ↑↓ (2), ↑ (1) |
| Medio defensivo | ↗ (2) |
| Medio | - (2), → (2), ↙ (1), ← (1), ←↘ (1) |
| Extremo | - (1), ↖ (1), ↑↙ (1) |
| Delantero | ↖↓ (2), ↗ (2), → (1), ↑↙ (1) |

### Actitud defensiva por puesto (ahora)

| Puesto | Actitud (n) |
|---|---|
| Portero | Normal (3) |
| Central | Alto (6) |
| Lateral derecho | Alto (3) |
| Lateral izquierdo | Alto (3) |
| Medio defensivo | Normal (1), Alto (1) |
| Medio | Normal (4), Alto (3) |
| Extremo | Bajo (3) |
| Delantero | Bajo (4), Normal (2) |

## Flechas: cuáles son de fábrica y cuáles se tocaron

### El cambio reciente

El save tiene 20 backups del option file entre el 6 y el 17 de noviembre, más el backup más reciente del 8 de diciembre. En los backups de noviembre los tres rivales tenían una formación principal distinta de la actual, y cada uno la suya:

- **Junior (nov):** `- - - ↖↘ ↓ ↗↙ → - ←↖↙ ↑ →`, actitud `AAAANNNNANB`.
- **Wakanda (nov):** `- ↗ - ↖↘ - ↗ → ←↘ ↖ ↖↗ ↑→`, actitud `NAAAAAAANBN`.
- **Ganen (nov):** `- - - - - ↗↙ → ←↘ ↖ - ↑→`, actitud `NNNNNAAANNN`.
- **FKT (nov):** `↙ ↗ ←→ - ↑ ↗ - - ↖ - ↗→`, actitud `AAAANNNAAAA`.

La formación actual de los tres aparece entre el 17 de noviembre y el 8 de diciembre. Las alineaciones A y B de los tres conservan la formación de noviembre: en Junior y Ganen son idénticas byte a byte al bloque principal de noviembre; en Wakanda solo cambian cinco bytes de coordenadas, no flechas ni actitudes. Eso permite comparar jugador por jugador qué flecha se movió.

### Comparación con clubes que nadie edita

Hay 29 clubes del save con nombre original (no renombrados) y formación 4-3-3. La flecha más repetida por casilla entre ellos es:

| Casilla | Puesto | Clubes con flecha | Flecha más repetida | Segunda |
|---|---|---|---|---|
| 0 | Portero | 10/29 | ↙ (9) | ↑ (1) |
| 1 | Central | 6/29 | ↗ (4) | ↖↘ (1) |
| 2 | Central | 10/29 | ← (4) | ←→ (4) |
| 3 | Lateral derecho | 10/29 | ↖↘ (4) | ↖ (3) |
| 4 | Lateral izquierdo | 10/29 | ↓ (3) | ↑ (3) |
| 5 | Medio defensivo | 13/29 | ↗ (5) | ↘ (4) |
| 6 | Medio centro | 10/29 | → (6) | ↙ (2) |
| 7 | Medio centro | 11/29 | ← (3) | ↑ (3) |
| 8 | Extremo derecho | 12/29 | ↖ (4) | ↑ (2) |
| 9 | Extremo izquierdo | 22/29 | ↑ (7) | → (5) |
| 10 | Delantero centro | 20/29 | ↗→ (6) | ↗ (5) |

El patrón que sale de ahí es `↙ · - · ← · ↖↘ · ↑ · ↗ · → · ← · ↖ · ↑ · ↗→`: portero ↙, segundo central ←, lateral derecho ↖↘, lateral izquierdo ↑, medio defensivo ↗, medio derecha →, medio izquierda ←, extremo ↖, delanteros ↑ y ↗. En la casilla 4 hay empate entre ↑ y ↓. Los tres rivales lo reproducen casi entero. No hay un club sin editar con el vector completo idéntico, pero sí coincidencias parciales fuertes: 1.FSV Mainz tiene `↙ ↗ ← ↖↘ ↑↓ ↗` en las seis primeras casillas, igual que Wakanda y Junior salvo la casilla 1; FENOMENOS FC y ATLETICO LECHUGUERO tienen `↙ - ← ↖ ↑ ↗`.

### Jugador por jugador

**WAKANDA FC**

| # | Jugador | Puesto ahora | Flecha antes (A/B) | Flecha ahora | ¿Cambió? |
|---|---|---|---|---|---|
| 0 | $Peter Rufai | PT | - | ↙ | sí |
| 1 | Ismail Mamawave | CT | ↗ | - | sí |
| 2 | Taribo West | CT | - | ← | sí |
| 3 | Thuram | DD | ↖↘ | ↖↘ | no |
| 4 | Babayaro | DI | - | ↑↓ | sí |
| 5 | Vieira | CCD | ↗ | ↗ | no |
| 6 | T. Babangida | MP | → | - | sí |
| 7 | $Killmonger | MP | ←↘ | - | sí |
| 8 | $LuisYuNa | ED | ↖ | - | sí |
| 9 | Martins | EI | ↖↗ | ↖ | sí |
| 10 | $Nwanko Kanu | DC | ↑→ | → | sí |

**GANEN O BAN FC**

| # | Jugador | Puesto ahora | Flecha antes (A/B) | Flecha ahora | ¿Cambió? |
|---|---|---|---|---|---|
| 0 | Kahn | PT | - | ↙ | sí |
| 1 | Maldini | CT | - | - | no |
| 2 | $LeoVillafañe | CT | - | ← | sí |
| 3 | Sibaria | DD | - | ↖ | sí |
| 4 | Quishpe | DI | - | ↑ | sí |
| 5 | $LuaQMais | CC | ↗↙ | ↙ | sí |
| 6 | Frank Kafka | CC | → | → | no |
| 7 | $ChamoRuben | CC | ←↘ | ← | sí |
| 8 | Tostao | DC | ↖ | ↖↓ | sí |
| 9 | Henry | EI | - | ↑↙ | sí |
| 10 | $GR | DC | ↑→ | ↗ | sí |

**ATL. JUNIOR YOSHUA**

| # | Jugador | Puesto ahora | Flecha antes (A/B) | Flecha ahora | ¿Cambió? |
|---|---|---|---|---|---|
| 0 | Buffon | PT | - | ↙ | sí |
| 1 | Mellberg | CT | - | - | no |
| 2 | M. Laursen | CT | - | ← | sí |
| 3 | Delaney | DD | ↖↘ | ↖↘ | no |
| 4 | Bouma | DI | ↓ | ↑↓ | sí |
| 5 | $Memes | CCD | ↗↙ | ↗ | sí |
| 6 | $Messirve | CC | → | → | no |
| 7 | Barry | CC | - | ←↘ | sí |
| 8 | Rooney | SD | ←↖↙ | ↖↓ | sí |
| 9 | Maradona | SD | ↑ | ↑↙ | sí |
| 10 | Eusebio | SD | → | ↗ | sí |

### Veredicto

- **De fábrica:** el esqueleto de las casillas 0-5 (portero ↙, segundo central ←, lateral derecho ↖ o ↖↘, lateral izquierdo ↑ o ↓, medio defensivo ↗). Coincide con la flecha más repetida de los 29 clubes 4-3-3 que nadie renombró y con clubes concretos como Mainz, FENOMENOS y ATLETICO. No es una flecha elegida jugador por jugador: es el esqueleto que trae el 4-3-3 del juego y que se aplicó al cambiar la formación.
- **También de fábrica o preset:** las segundas flechas de Junior (↖↘ en Delaney, ↑↓ en Bouma, ←↘ en Barry, ↖↓ en Rooney, ↑↙ en Maradona). No son invento del presidente: aparecen en clubes sin editar (↖↘ en 4 de 29, ↑↓ en 2, ↗→ en 6). Lo que sí es decisión es haberlas marcado en esos jugadores y no en otros.
- **Decisión del presidente:** la delantera de Wakanda. Es la única que se aparta del esqueleto: LuisYuNa sin flecha, Martins ↖ y Kanu →, frente a `↖↓ · ↑↙ · ↗` de Ganen y Junior. También es decisión el medio defensivo de Ganen en ↙ en vez del ↗ del esqueleto (LuaQMais, casilla 5).
- **Decisión del presidente:** la actitud defensiva. La regla de fábrica por puesto deja cuatro desviaciones confirmadas: Wakanda con Vieira (medio defensivo) en Normal en vez de Alto; Ganen con Frank Kafka (medio centro) en Alto en vez de Normal; Junior con Messirve y Barry (medios) en Alto en vez de Normal. En Junior los dos segundos delanteros Maradona y Rooney están en Normal; el catálogo de variantes no cubre SD, pero por vecindad de DC deberían ser Bajo, así que probablemente también se tocaron.
- **No se tocó:** el marcaje. Los 33 titulares de los tres están en Zonas. No hay una sola excepción.
- **FKT:** su principal está sin flechas porque aplicar una variante de formación las borra (está medido: las 100 variantes dejan los 88 bytes de flechas en 0). Las flechas viejas siguen en sus alineaciones A y B. No es que FKT haya elegido jugar sin flechas: es el efecto de cambiar la variante.

## Contra FKT, puesto por puesto

Se compara el once actual de los tres rivales contra el once de FKT. En cada fila, primero el tipo de jugador que ponen los rivales (con la altura y los atributos clave) y después lo que tiene FKT en ese puesto. FKT no tiene ninguna mejora confirmada: sus base 79 están en 79-80 y sus suscriptores en 84-85, sin habilidades.

| Puesto | Rivales | FKT | Lectura |
|---|---|---|---|
| Portero | $Peter Rufai 205 cm (Resp 90, Salto 90, Port 90, Def 88); flecha ↙ · Kahn 188 cm (Ment 97, Def 96, Equ 95, Resp 93); flecha ↙ · Buffon 191 cm (Def 97, Resp 97, Port 97, Salto 92); flecha ↙ | $SergioJaude 191 cm (suscriptor; Def 85, Equ 85, Resp 85, Pot 85; hab: ninguna; flecha -) | Rufai 205 con Resp/Salto/Port 90; Kahn 188 y Buffon 191 con 92-97 de portero. FKT: un suscriptor de 191 sin subidas ni habilidades; su flecha también está vacía. |
| Central | Ismail Mamawave 195 cm; flecha - · Taribo West 186 cm (Def 90, TEq 88); flecha ← · Maldini 186 cm (Def 98, Ment 98, TEq 95, Equ 88); flecha - · $LeoVillafañe 193 cm (Def 90, Equ 90, Cab 90, Salto 90); flecha ← · Mellberg 194 cm (Def 90, Equ 90, Resp 90, Ment 90); flecha - · M. Laursen 188 cm (Def 90, Equ 90, Resp 90, TEq 90); flecha ← | $Yunifantino 186 cm (suscriptor; Def 85, Equ 85, Res 85, Cab 85; hab: ninguna; flecha -) · Paul Sheaffer 191 cm (base 79; hab: ninguna; flecha -) | Rivales de 186-195, con Def/Equ/Resp en 90 (Leo, Laursen, Mellberg) o reales de 186-195. FKT: un suscriptor de 186 y un base 79 de 191, en 79-85. |
| Lateral derecho | Thuram 185 cm (Def 93, Equ 90, Salto 89, Resp 88); flecha ↖↘ · Sibaria 187 cm; flecha ↖ · Delaney 188 cm (Def 90, Equ 90, Resp 90, Ment 88); flecha ↖↘ | Michael Saylor 182 cm (base 79; hab: ninguna; flecha -) | Thuram 185 (Def 93), Sibaria 187, Delaney 188 (Def/Equ/Resp 90). FKT: Saylor 182 base 79. |
| Lateral izquierdo | Babayaro 185 cm; flecha ↑↓ · Quishpe 194 cm (Def 90); flecha ↑ · Bouma 180 cm (Def 90, Equ 90, Resp 90, TEq 90); flecha ↑↓ | Kurosawa 177 cm (base 79; hab: ninguna; flecha -) | Babayaro 185, Quishpe 194 (Def 90), Bouma 180 (Def/Equ/Resp 90). FKT: Kurosawa 177 base 79, el más bajo de la comparación. |
| Medio defensivo | Vieira 191 cm (Equ 91, Res 90, VPC 90, TEq 88); flecha ↗ · $LuaQMais 189 cm (Equ 90, Res 90, Pot 88, TDisp 88); flecha ↙ · $Memes 183 cm (Def 90, Equ 90, Res 90, VMax 90); flecha ↗ | $Harureadytoon 186 cm (suscriptor; Def 85, Equ 85, Res 85, Resp 85; hab: ninguna; flecha -) | Vieira 191 (Equ 91, Res 90, VPC 90), LuaQMais 189 (87-90 en todo), Memes 183 (90 en seis atributos). FKT: Harureadytoon 186, suscriptor sin subidas. |
| Medios centrales | T. Babangida 168 cm (VCond 88); flecha - · $Killmonger 180 cm (Pot 90, Tec 90, VCond 89, VMax 88); flecha - · Frank Kafka 192 cm (Def 90, Equ 88, Res 88, Cab 88); flecha → · $ChamoRuben 188 cm (Ata 90, PCond 89, Equ 88, Res 88); flecha ← · $Messirve 185 cm (Equ 90, Res 90, Resp 90, PPC 90); flecha → · Barry 183 cm (Def 90, Equ 90, Resp 90, TEq 90); flecha ←↘ | Chiqui Tapia 176 cm (base 79; hab: ninguna; flecha -) · Chino Rios 186 cm (base 79; hab: ninguna; flecha -) | Medios de 168-192; Killmonger, Kafka, ChamoRuben, Messirve y Barry tienen 87-90 en casi todo, Babangida solo VCond 88. FKT: Chiqui Tapia 176 y Chino Rios 186, base 79. |
| Extremos | $LuisYuNa 182 cm (Resp 90, Tec 90, Ata 88, Equ 88); flecha - · Martins 170 cm (VMax 99, Acel 99, Agi 97, VCond 96); flecha ↖ · Henry 188 cm (Ata 98, Tec 97, Acel 96, Prec 95); flecha ↑↙ | Sasel 180 cm (base 79; hab: ninguna; flecha -) · Dario Amodei 179 cm (base 79; hab: ninguna; flecha -) | LuisYuNa 182 (Resp/Tec 90), Martins 170 (VMax y Acel 99), Henry 188 (Ata 98). FKT: Sasel 180 y Amodei 179, base 79. |
| Delanteros | $Nwanko Kanu 197 cm (Ata 90, Resp 90, Pot 90, TDisp 90); flecha → · Tostao 170 cm (Prec 97, Tec 97, Ment 96, TEq 96); flecha ↖↓ · $GR 190 cm (Ata 90, Equ 90, Resp 90, Prec 90); flecha ↗ · Rooney 178 cm (Equ 90, Res 90, VMax 90, Acel 90); flecha ↖↓ · Maradona 164 cm (Ata 99, PCond 99, Tec 99, Agi 97); flecha ↑↙ · Eusebio 175 cm (Pot 98, Ata 96, PCond 96, Prec 96); flecha ↗ | $JeffreyEpstein 205 cm (suscriptor; Ata 85, Equ 85, Acel 85, Resp 85; hab: ninguna; flecha -) | Kanu 197 (Ata/Pot/TDisp/Resp/Tec 90, poste), GR 190 (90 en cinco), Tostao 170 (97), Rooney 178 (13×90), Maradona 164 (99), Eusebio 175 (98). FKT: Epstein 205, suscriptor sin subidas; es el único puesto donde FKT tiene más altura. |

**Lectura de conjunto.** La diferencia no está en un puesto suelto: FKT tiene a sus once titulares en el piso del juego (79-85) y los rivales tienen al menos un atributo de 88-90 en casi todos los puestos, más habilidades que FKT no tiene. La única ventaja física de FKT es Epstein (205) contra delanteros rivales de 164-197 y, en menor medida, el central de 191. En los laterales la altura es parecida (FKT 177-182, rivales 180-194), pero los atributos no: varios rivales tienen Def 90-93 (Thuram 93; Delaney, Quishpe y Bouma 90) y FKT 79.

## Lo que no se puede saber

- **El valor original de un jugador real.** El save no guarda un historial de stats. La compra se infiere por el patrón (bloque idéntico, muchos 90 exactos), no se prueba. Un jugador real con 93-98 puede ser de fábrica o comprado; no hay forma de distinguirlo sin un save limpio.
- **El piso exacto del pack de un suscriptor.** Los hay de 84 y de 85. Se toma el valor más bajo no natural, pero no se puede saber si un 85 en un jugador de piso 84 fue una compra de un punto o parte del pack.
- **Quién eligió el 4-3-3 actual.** El save muestra que la formación cambió entre el 17 de noviembre y el 8 de diciembre, y que la anterior quedó en A/B. No muestra si la eligió el presidente en el juego o si la aplicó la organización del torneo. Las flechas y actitudes sí se pueden atribuir a preset o a decisión por las comparaciones de arriba.
- **El efecto exacto de estas flechas de ataque en el partido.** Lo medido en `FLECHAS_Y_QUIMICA.md` es la flecha de condición (roja/gris), que cambia estadísticas; estas flechas de formación son de movimiento y no se midieron aquí.
- **El marcaje de la banca.** El registro solo guarda marcaje para los 11 titulares; la banca no tiene ese campo.
