# FPRED — Formación predeterminada de PES5

## Alcance y método

Se leyeron `tareas/TAREA_FPRED.md`, `docs/pes5/MAPA_ALINEACION_VIVO.md`, las reglas FV12 de `docs/pes5/CONTROL_VIVO.md`, `tools/pes5/pes5-live-map.json` y los lectores/escritores de `tsc-src/js/pes5-editor.js` y `tsc-src/js/mejoras-page.js`.

Se abrió PES5 y se recorrió `Menú principal → Editar → Editar equipo → The Barclaycard Premier League → Arsenal → Alineación`, fuera de partido. Se inspeccionaron sus menús de alineación, ajustes de equipo y ajustes de estrategia. Se hizo una prueba reversible de presión en memoria y se restauró el valor original; no se pulsó «Almacenar».

El option file se leyó sin modificarlo; el descifrado se hizo sobre una copia en memoria. Se leyeron los registros de Arsenal (índice 0), GUARANI AF (GAF, 5) y FK TUPADRE (FKC, 42). En Arsenal, `live-agent leer --lado local` identificó `rec=0x3956f5e`; el orden `rec+4..35`, la cabecera `+100..111` y los tres bloques `+112..624` coincidieron byte a byte con el club 0 de la copia descifrada. Los valores también corresponden a lo mostrado por la ficha del equipo (plantel y 4-4-2). Esta lectura confirma la estructura y sus valores en el editor predeterminado; no se probó cada campo escribiendo y revirtiendo individualmente.

## Tabla de datos

`rec` es el inicio del registro de formación. El option file usa 628 bytes por club: `save = 716932 + índiceClub × 628`. Los offsets relativos del registro coinciden con los del registro en vivo según el mapa documentado.

| Dato | ¿Se edita en la predeterminada? | Offset memoria (¿igual que vivo?) | Offset save y codificación | ¿Web hoy? | Notas |
|---|---|---|---|---|---|
| Orden de titulares, banca y reservas | Sí: `Cambios` en el menú | `rec+4..35`, mismo campo que vivo | Registro `+4..35`: 32 bytes `uint8`, casilla → índice de plantilla | Parcial | `ordenarTitulares` y `ordenarBancaSwaps` escriben el orden. |
| IDs de plantilla | No es control de formación | `rec+36..99` está a cero en save; plantilla aparte | Base `667458`, stride `64`; cada slot `uint16LE`, 0 = vacío | Parcial | `leerPlantillaCompleta` lee la lista separada. |
| Posición declarada | Sí: `Selec. posición` | Principal `rec+133..143`, A `+304..314`, B `+475..485`; mismos relativos que vivo | Por bloque `+21..31`, 11 bytes `uint8`, códigos `codificaciones.posicion` | Sí | `mejoras-page.js`: `setFormationPos` y `formacion.slots[].posNombre`; `pes5-editor.js` aplica códigos. |
| Profundidad | Sí: `Editar posición` | Principal `rec+112..122`, A `+283..293`, B `+454..464`; mismo campo que vivo | Por bloque `+0..10`, 11 bytes `uint8`, rango 1..47 | Sí | El pedido envía `prof`. |
| Lateral | Sí: `Editar posición` | Principal `rec+123..132`, A `+294..303`, B `+465..474`; mismo campo que vivo | Por bloque `+11..20`, 10 bytes `uint8`, rango 6..99 | Sí, parcial | Envía `lat` a jugadores de campo; el arquero lleva `null`. |
| Formaciones principal / A / B | Sí: `Alineación A/B`, copiar a A/B | `rec+112..282`, `+283..453`, `+454..624`; bloques equivalentes a vivo | Tres bloques de 171 bytes dentro del registro de 628 | No | La web tiene un borrador de alineación; no selector/copia A/B. `rec+625..627` sin identificar. |
| Flechas de ataque | Sí: `Config. individual > Actitud atacante` (ayuda del juego) | Relativo a cada bloque `+35..122`, mismo que vivo | Principal `rec+147..234`, A `+318..405`, B `+489..576`; 88 bytes (11×8) `uint8` 0/1 | No | Los ocho bytes siguientes (+123..130 por bloque) quedan sin identificar. |
| Actitud defensiva | Sí: `Config. individual > Actitud defens.` (ayuda del juego) | Cada bloque `+131..141`, mismo que vivo | Principal `rec+243..253`, A `+414..424`, B `+585..595`; 0 alto, 1 normal, 2 bajo | No | Sin selector web. |
| Tipo y objetivo de marcaje | No: `Config. Marcaje` aparece gris en la pantalla predeterminada | Cada bloque `+142..152` tipo y `+153..163` rival; offsets de vivo | Principal `rec+254..275`, A `+425..446`, B `+596..617`; tipo 0..3; rival 255 = ninguno | No | El marcaje al hombre no aplica según Jimbo; la opción completa se ve deshabilitada en ayuda. |
| Sistema defensivo y líbero | Sí: `Sist. defensivo` y `Lista de ajustes` | Principal `rec+276/+277`, equivalentes A/B; mismos relativos que vivo | Por bloque `+164` sistema (0 normal, 1 líbero, 2 línea; 3 observado sin explicar), `+165` casilla líbero | No | No escribir el valor 3 hasta aclararlo. |
| Nivel ataque/defensa | Sí: `Nivel Ataq./Def.` | Principal `rec+278`, A `+449`, B `+620`; mismo relativo que vivo | Por bloque `+166`, uint8: 0 manual, 1 auto defensa, 2 normal, 3 auto ataque | No | No está en pedido web. |
| Línea, presión, fuera de juego, contraataque | Sí: `Estrat. equipo` (valores visibles con flechas izquierda/derecha) | Principal `rec+279..282`, offsets homólogos A/B; mismo relativo que vivo | Por bloque `+167..170`, cuatro bytes `uint8`, cada uno A/B/C = 0/1/2 | No | Captura muestra Línea A, presión B, fuera B y contra B, coincidente con memoria. Prueba reversible: presión B (`rec+280=1`) → A (`0`) al confirmar; luego volvió a B (`1`). |
| Estrategias de botones y modo | Sí: `Ajustes estrategia` muestra Manual, Semi-automático y botones A/B | Cabecera `rec+100..103`, `+105`; mismos offsets que vivo | Cuatro códigos `uint8` 0..12; `+105`: 0 manual, 1 semi-automático | No | En semi-automático los cuatro bytes son L2/AUTO1-3. |
| Córners, tiros libres, penal, capitán | Sí: `Lanzador/Capit` en menú; asignación no cambiada | Cabecera `rec+106..111`, mismo campo que vivo | Seis bytes `uint8`, índices de plantilla 0..31: córner izq./der., TL largo/corto, penal, capitán | No | Siguen al índice de plantilla, no a la casilla. |
| Condición (flecha de estado) | No aplica | No es parte del bloque predeterminado | No está en el registro de formación guardado | No | Dato temporal por jugador, según confirmación de Jimbo. |
| Fatiga / resistencia | No aplica | Estado de partido, fuera del registro de formación | No es campo de estos bloques del option file | No | Evoluciona durante el encuentro. |
| Cola de sustituciones, `partidoEmpezado`, cambios en pausa | No aplica | Estado de partido (p. ej. `rec-20`, `rec-19`, `rec-6` en mapa vivo) | No están en el registro persistente | No | El orden persistente de suplentes es un dato distinto, sí mapeado arriba. |

### Ejemplos de offsets confirmados en la copia del save

| Club | Índice | Registro de formación | Plantilla separada |
|---|---:|---:|---:|
| Arsenal | 0 | `716932` | `667458` |
| GUARANI AF (GAF) | 5 | `716932 + 5×628 = 720072` (`0xAFCC8`) | `667458 + 5×64 = 667778` |
| FK TUPADRE (FKC) | 42 | `716932 + 42×628 = 743308` (`0xB578C`) | `667458 + 42×64 = 670146` |

Los offsets confirman ubicación/codificación en el option file. Los menús predeterminados muestran los controles; la prueba de presión confirma además el cambio visible y su escritura a `rec+280` en memoria. `rec+104` queda aparte: el mapa documenta `0` en save y `1` en capturas de vivo; su valor en esta pantalla de edición no se identificó.

No apareció un campo de formación predeterminada que no estuviera ya en el mapa en vivo. La formación predeterminada mostró las mismas tres alineaciones, cabecera y campos de equipo; las diferencias de estado de partido (condición, resistencia, cola) siguen siendo «No aplica».

## Qué falta para la Formación completa

1. Añadir selector de bloques A/B y copia de principal → A/B; el editor web hoy manda una sola alineación.
2. Incluir flechas de ataque, actitud defensiva, sistema/líbero, nivel ataque/defensa y línea/presión/fuera/contraataque.
3. Incluir los cuatro botones de estrategia y modo manual/semi-automático, manteniendo su distinta semántica.
4. Incluir lanzadores y capitán, como índices de plantilla y no posiciones de cancha.
5. Verificar `rec+104`, la cola final de tres bytes, los tres bytes `+32..34` y los ocho bytes `+123..130` de cada bloque antes de intentar escribirlos.
6. Revisar que el aplicador de pedidos distinga la plantilla de 32 slots de los 11 jugadores dibujados.

## No aplica

- **Condición/flecha de estado:** temporal por jugador; no es formación predeterminada.
- **Fatiga/resistencia:** evoluciona durante el partido; no es ajuste persistente de alineación.
- **Marcaje al hombre:** botones grises en la formación predeterminada, según Jimbo. No ofrecerlo como opción aunque exista campo en el registro.
- **Cola de sustituciones, `partidoEmpezado` y aplicación en pausa:** pertenecen al encuentro. El orden persistente de suplentes es otro dato.

## Capturas y estado final

- [`02_main.png`](FPRED/02_main.png): menú principal.
- [`03_editar.png`](FPRED/03_editar.png): entrada a Editar.
- [`35_alineacion_screen.png`](FPRED/35_alineacion_screen.png): Arsenal en el editor predeterminado, con `Alineación` abierta.
- [`37_editar_posicion.png`](FPRED/37_editar_posicion.png) y [`39_pos_select_player.png`](FPRED/39_pos_select_player.png): controles de editar posición y seleccionar posición.
- [`43_ajustes_equipo.png`](FPRED/43_ajustes_equipo.png) y [`44_estrat_equipo.png`](FPRED/44_estrat_equipo.png): nivel/sistema/equipo y estrategia por línea, presión, fuera de juego y contraataque.
- [`53_pressure_changed.png`](FPRED/53_pressure_changed.png), [`54_pressure_committed.png`](FPRED/54_pressure_committed.png) y [`55_pressure_restored.png`](FPRED/55_pressure_restored.png): previsualización, confirmación en memoria y restauración del valor B original.
- [`47_estrategias.png`](FPRED/47_estrategias.png): Manual, Semi-automático, A/B y copiar a A/B.
- [`48_config_individual.png`](FPRED/48_config_individual.png): ayuda del juego con actitud atacante/defensiva y marcaje gris.
- [`67_main_menu_final.png`](FPRED/67_main_menu_final.png): estado final en el menú principal.

No se pulsó «Almacenar» ni se guardó ningún archivo. La presión se devolvió al valor inicial en memoria (`B`, `1`). El juego quedó en el menú principal.
