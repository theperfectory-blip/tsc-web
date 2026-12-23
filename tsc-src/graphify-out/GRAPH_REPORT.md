# Graph Report - .  (2026-12-22)

## Corpus Check
- solo AST

## Summary
- 3102 nodes · 9338 edges · 35 communities detected
- Extraction: 84% EXTRACTED · 16% INFERRED · 0% AMBIGUOUS · INFERRED: 1505 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Alineacion auto. (FV30)|Alineacion auto. (FV30)]]
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_Calendario|Calendario]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
- [[_COMMUNITY_pes5-yunacoins.js|pes5-yunacoins.js]]
- [[_COMMUNITY_Equipos|Equipos]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_fv-llave.js|fv-llave.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_mejoras-page-main.js|mejoras-page-main.js]]
- [[_COMMUNITY_pes5-tool-main.js|pes5-tool-main.js]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_pes5-bloqueo.js|pes5-bloqueo.js]]
- [[_COMMUNITY_pes5-clubes.js|pes5-clubes.js]]
- [[_COMMUNITY_pes5-crypt.js|pes5-crypt.js]]
- [[_COMMUNITY_pes5-editor-main.js|pes5-editor-main.js]]
- [[_COMMUNITY_pes5-editor.js|pes5-editor.js]]
- [[_COMMUNITY_pes5-plantilla-main.js|pes5-plantilla-main.js]]
- [[_COMMUNITY_pes5-save.js|pes5-save.js]]
- [[_COMMUNITY_save-publicado.js|save-publicado.js]]
- [[_COMMUNITY_Estado global|Estado global]]
- [[_COMMUNITY_Actualizador|Actualizador]]

## God Nodes (most connected - your core abstractions)
1. `escHtml()` - 185 edges
2. `showToast()` - 160 edges
3. `dbGetAll()` - 152 edges
4. `pintar()` - 94 edges
5. `dbGet()` - 79 edges
6. `esDefecto()` - 48 edges
7. `esc()` - 46 edges
8. `puedeEditar()` - 46 edges
9. `aplicarPedidosSeleccionados()` - 43 edges
10. `escAttr()` - 41 edges

## Surprising Connections (you probably didn't know these)
- `aplicarOps()` --calls--> `autoCapaHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\alineacion-auto.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js
- `individualHTML()` --calls--> `brujulaFlechasHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js
- `estadoPedido()` --calls--> `estadoTexto()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pedidos-vivo.js

## Communities

### Community 17 - "Alineacion auto. (FV30)"
Cohesion: 0.21
Nodes (22): num(), posicionesDe(), aptitud(), hayGk(), pesosDe(), valorDe(), nivelEn(), lesionado() (+14 more)

### Community 21 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 9 - "Perfil del presidente"
Cohesion: 0.03
Nodes (98): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+90 more)

### Community 23 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 2 - "Capa de datos"
Cohesion: 0.02
Nodes (322): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+314 more)

### Community 7 - "mejoras-cambio.js"
Cohesion: 0.04
Nodes (122): teamLogoHtml(), _calLogo(), _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable() (+114 more)

### Community 12 - "Sonido"
Cohesion: 0.06
Nodes (46): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+38 more)

### Community 10 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (77): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), _journalCaptureMatches(), effectiveDrawnIds() (+69 more)

### Community 14 - "pedidos-vivo.js"
Cohesion: 0.13
Nodes (46): num(), entero(), texto(), idTexto(), registroDeId(), invalido(), traeBloquesAB(), fnv1a() (+38 more)

### Community 8 - "Calendario"
Cohesion: 0.04
Nodes (110): _calFormatDay(), _calTodayStr(), _calViewerTodayStr(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calWhenError() (+102 more)

### Community 24 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 1 - "pes5-tool.js"
Cohesion: 0.01
Nodes (373): _coinsDatosTope(), _tiempoPedido(), perfilPres(), costoStatDe(), gratisStatDe(), jugadorDesdePlantillaReal(), emparejarCfgPres(), hayPerfilEmparejarPres() (+365 more)

### Community 15 - "pes5-yunacoins.js"
Cohesion: 0.09
Nodes (44): openColorPicker(), _compPickColor(), R(), esc(), ahora(), haceTexto(), emailActual(), leerSync() (+36 more)

### Community 13 - "Equipos"
Cohesion: 0.07
Nodes (40): resize(), frame(), wake(), stop(), setVariant(), init(), reduced(), _settle() (+32 more)

### Community 19 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 25 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 26 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 18 - "Generador de fechas"
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 0 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (479): marcajeAlHombre(), rivalElegibleParaMarca(), rivalMasCercanoParaMarca(), flechasTrasClic(), mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida() (+471 more)

### Community 4 - "mejoras-page.js"
Cohesion: 0.02
Nodes (267): alCambiarEstado(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), _coleccionPedidosFormacion(), _coleccionPedido() (+259 more)

### Community 27 - "fv-llave.js"
Cohesion: 1.0
Nodes (0): 

### Community 11 - "Historial y H2H"
Cohesion: 0.06
Nodes (64): _histNorm(), _histResolveExactTeam(), _histResolveTeam(), computeResultado(), loadStaticHistory(), seedHistoryIfEmpty(), _histLoadCtx(), _applyFilters() (+56 more)

### Community 3 - "mejoras-page-main.js"
Cohesion: 0.02
Nodes (289): jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido(), applyTheme() (+281 more)

### Community 5 - "pes5-tool-main.js"
Cohesion: 0.02
Nodes (208): desmontar(), plantillaParaEditor(), debeReescribirPublicacion(), _topeAtributoVigente(), _temporadasArchivadas(), _temporadaCobro(), _nombreTemporadaCobro(), _cachePlantillas() (+200 more)

### Community 6 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (129): palmaresCompByKey(), getTrophyStyles(), _uid(), trophyClassica(), trophyImperial(), trophyKonami(), trophyOrejona(), trophySobria() (+121 more)

### Community 28 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 22 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 29 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 30 - "pes5-editor-main.js"
Cohesion: 1.0
Nodes (0): 

### Community 31 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 16 - "pes5-plantilla-main.js"
Cohesion: 0.08
Nodes (15): registroDeId(), atributosDeEditor(), jugadorEmparejarDeEditor(), cambiosDesdeEditor(), aplicarCambiosAlJugador(), canonicoJSON(), contenidoDelEquipo(), cambiosContraSave() (+7 more)

### Community 32 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 33 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 34 - "Estado global"
Cohesion: 1.0
Nodes (0): 

### Community 20 - "Actualizador"
Cohesion: 0.23
Nodes (10): checkForUpdatesSilently(), installUpdate(), openUpdatePermission(), _appPlugin(), _updaterPlugin(), _httpPlugin(), check(), canInstall() (+2 more)

## Knowledge Gaps
- **Thin community `Config Firebase (ejemplo)`** (1 nodes): `firebase-config.example.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Config Firebase`** (1 nodes): `firebase-config.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `fv-llave.js`** (1 nodes): `fv-llave.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-bloqueo.js`** (1 nodes): `pes5-bloqueo.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-crypt.js`** (1 nodes): `pes5-crypt.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-editor-main.js`** (1 nodes): `pes5-editor-main.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-editor.js`** (1 nodes): `pes5-editor.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-save.js`** (1 nodes): `pes5-save.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `save-publicado.js`** (1 nodes): `save-publicado.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Estado global`** (1 nodes): `state.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `escHtml()` connect `mejoras-cambio.js` to `formacion-vivo.js`, `pes5-tool.js`, `Capa de datos`, `mejoras-page-main.js`, `mejoras-page.js`, `pes5-tool-main.js`, `Palmares (Sala de Trofeos 3D)`, `Calendario`, `Perfil del presidente`, `Sorteo en vivo`, `Historial y H2H`, `Equipos`, `pes5-yunacoins.js`, `Actualizador`?**
  _High betweenness centrality (0.277) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Capa de datos` to `formacion-vivo.js`, `pes5-tool.js`, `pes5-tool-main.js`, `Palmares (Sala de Trofeos 3D)`, `mejoras-cambio.js`, `Calendario`, `Perfil del presidente`, `Sorteo en vivo`, `Historial y H2H`, `Sonido`, `pes5-yunacoins.js`, `Generador de fechas`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Capa de datos` to `formacion-vivo.js`, `pes5-tool.js`, `mejoras-page-main.js`, `mejoras-page.js`, `pes5-tool-main.js`, `Palmares (Sala de Trofeos 3D)`, `mejoras-cambio.js`, `Calendario`, `Sorteo en vivo`, `Historial y H2H`, `Equipos`, `pes5-yunacoins.js`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Are the 183 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 183 INFERRED edges - model-reasoned connections that need verification._
- **Are the 156 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 156 INFERRED edges - model-reasoned connections that need verification._
- **Are the 148 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 148 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `pintar()` (e.g. with `renderAviso()` and `renderAviso()`) actually correct?**
  _`pintar()` has 2 INFERRED edges - model-reasoned connections that need verification._