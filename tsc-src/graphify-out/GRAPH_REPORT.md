# Graph Report - .  (2026-12-05)

## Corpus Check
- solo AST

## Summary
- 2118 nodes · 6098 edges · 30 communities detected
- Extraction: 81% EXTRACTED · 19% INFERRED · 0% AMBIGUOUS · INFERRED: 1168 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_Tablas de posiciones|Tablas de posiciones]]
- [[_COMMUNITY_Navegacion|Navegacion]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_yunacoins-rules.js|yunacoins-rules.js]]
- [[_COMMUNITY_Equipos|Equipos]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_pes5-bloqueo.js|pes5-bloqueo.js]]
- [[_COMMUNITY_pes5-clubes.js|pes5-clubes.js]]
- [[_COMMUNITY_pes5-crypt.js|pes5-crypt.js]]
- [[_COMMUNITY_pes5-editor.js|pes5-editor.js]]
- [[_COMMUNITY_pes5-save.js|pes5-save.js]]
- [[_COMMUNITY_Push|Push]]
- [[_COMMUNITY_save-publicado.js|save-publicado.js]]
- [[_COMMUNITY_Estado global|Estado global]]

## God Nodes (most connected - your core abstractions)
1. `dbGetAll()` - 141 edges
2. `escHtml()` - 129 edges
3. `showToast()` - 118 edges
4. `dbGet()` - 76 edges
5. `pintar()` - 67 edges
6. `aplicarPedidosSeleccionados()` - 41 edges
7. `esDefecto()` - 38 edges
8. `puedeEditar()` - 35 edges
9. `dbErrorMsg()` - 34 edges
10. `showConfirm()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `dbWriteBatch()` --calls--> `_palmPersistOrder()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `getForSeason()` --calls--> `resolveTeamData()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\standings.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 18 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 9 - "Perfil del presidente"
Cohesion: 0.04
Nodes (65): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+57 more)

### Community 20 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 0 - "Capa de datos"
Cohesion: 0.02
Nodes (288): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+280 more)

### Community 7 - "YuNaCoins"
Cohesion: 0.05
Nodes (87): teamLogoHtml(), _calLogo(), _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable() (+79 more)

### Community 11 - "Sonido"
Cohesion: 0.06
Nodes (45): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+37 more)

### Community 8 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (74): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), effectiveDrawnIds(), ensureBC() (+66 more)

### Community 15 - "Tablas de posiciones"
Cohesion: 0.13
Nodes (22): refBadgeHTML(), openCriteriaModal(), closeCriteriaModal(), criteriaDragEnd(), criteriaDrop(), criteriaDropOnContainer(), criteriaDisable(), criteriaRestore() (+14 more)

### Community 5 - "Navegacion"
Cohesion: 0.04
Nodes (96): _calFormatDay(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calWhenError(), _calSave(), _calSaveSlot() (+88 more)

### Community 21 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 6 - "yunacoins-rules.js"
Cohesion: 0.04
Nodes (94): openColorPicker(), _compPickColor(), guardarReglas(), R(), esc(), ahora(), haceTexto(), emailActual() (+86 more)

### Community 12 - "Equipos"
Cohesion: 0.06
Nodes (42): resize(), frame(), wake(), stop(), setVariant(), getVariant(), init(), reduced() (+34 more)

### Community 17 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 22 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 23 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 16 - "Generador de fechas"
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 2 - "formacion-vivo.js"
Cohesion: 0.03
Nodes (271): mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas(), varianteCercana(), reglaRapidaDe(), clavePosicionRapida() (+263 more)

### Community 10 - "Historial y H2H"
Cohesion: 0.06
Nodes (65): _histNorm(), _histResolveExactTeam(), _histResolveTeam(), computeResultado(), loadStaticHistory(), seedHistoryIfEmpty(), _histLoadCtx(), _applyFilters() (+57 more)

### Community 1 - "mejoras-page.js"
Cohesion: 0.02
Nodes (250): jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido(), applyTheme() (+242 more)

### Community 3 - "pes5-tool.js"
Cohesion: 0.02
Nodes (252): jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), desmontar(), vectorFlechaCancha(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica(), etiquetaValorTactica() (+244 more)

### Community 4 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (128): palmaresCompByKey(), getTrophyStyles(), _uid(), trophyClassica(), trophyImperial(), trophyKonami(), trophyOrejona(), trophySobria() (+120 more)

### Community 14 - "pedidos-vivo.js"
Cohesion: 0.13
Nodes (32): num(), entero(), texto(), invalido(), fnv1a(), flechasDe(), casillaDe(), equipoDe() (+24 more)

### Community 24 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 19 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 25 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 26 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 27 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 13 - "Push"
Cohesion: 0.08
Nodes (39): _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef(), _currentTimezone(), _syncTokenToFirestore() (+31 more)

### Community 28 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 29 - "Estado global"
Cohesion: 1.0
Nodes (0): 

## Knowledge Gaps
- **Thin community `Config Firebase (ejemplo)`** (1 nodes): `firebase-config.example.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Config Firebase`** (1 nodes): `firebase-config.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-bloqueo.js`** (1 nodes): `pes5-bloqueo.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `pes5-crypt.js`** (1 nodes): `pes5-crypt.js`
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

- **Why does `escHtml()` connect `YuNaCoins` to `Capa de datos`, `mejoras-page.js`, `formacion-vivo.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Navegacion`, `yunacoins-rules.js`, `Sorteo en vivo`, `Perfil del presidente`, `Historial y H2H`, `Equipos`, `Push`, `Tablas de posiciones`?**
  _High betweenness centrality (0.231) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Capa de datos` to `mejoras-page.js`, `formacion-vivo.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Navegacion`, `yunacoins-rules.js`, `YuNaCoins`, `Sorteo en vivo`, `Historial y H2H`, `Equipos`, `Tablas de posiciones`?**
  _High betweenness centrality (0.191) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Capa de datos` to `formacion-vivo.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Navegacion`, `yunacoins-rules.js`, `YuNaCoins`, `Sorteo en vivo`, `Perfil del presidente`, `Historial y H2H`, `Sonido`, `Push`, `Tablas de posiciones`, `Generador de fechas`?**
  _High betweenness centrality (0.183) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 127 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 127 INFERRED edges - model-reasoned connections that need verification._
- **Are the 114 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 114 INFERRED edges - model-reasoned connections that need verification._
- **Are the 73 inferred relationships involving `dbGet()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGet()` has 73 INFERRED edges - model-reasoned connections that need verification._