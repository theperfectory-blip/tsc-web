# Graph Report - .  (2026-12-06)

## Corpus Check
- solo AST

## Summary
- 2130 nodes · 6138 edges · 29 communities detected
- Extraction: 81% EXTRACTED · 19% INFERRED · 0% AMBIGUOUS · INFERRED: 1174 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Ajustes y arranque y Push|Ajustes y arranque y Push]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Bracket|Bracket]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_Calendario|Calendario]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_yunacoins-rules.js|yunacoins-rules.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_pes5-bloqueo.js|pes5-bloqueo.js]]
- [[_COMMUNITY_pes5-clubes.js|pes5-clubes.js]]
- [[_COMMUNITY_pes5-crypt.js|pes5-crypt.js]]
- [[_COMMUNITY_pes5-editor.js|pes5-editor.js]]
- [[_COMMUNITY_pes5-save.js|pes5-save.js]]
- [[_COMMUNITY_save-publicado.js|save-publicado.js]]
- [[_COMMUNITY_Estado global|Estado global]]

## God Nodes (most connected - your core abstractions)
1. `dbGetAll()` - 141 edges
2. `escHtml()` - 129 edges
3. `showToast()` - 119 edges
4. `dbGet()` - 76 edges
5. `pintar()` - 68 edges
6. `esDefecto()` - 41 edges
7. `aplicarPedidosSeleccionados()` - 41 edges
8. `puedeEditar()` - 35 edges
9. `dbErrorMsg()` - 34 edges
10. `showConfirm()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `rebuildMatchSummaryClick()` --calls--> `showConfirm()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\data.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\ui-utils.js
- `dbArchivedRows()` --calls--> `_histLiveRecords()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\history.js
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 17 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 10 - "Perfil del presidente"
Cohesion: 0.05
Nodes (63): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+55 more)

### Community 12 - "Ajustes y arranque y Push"
Cohesion: 0.06
Nodes (50): authSignOut(), getVariant(), _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef() (+42 more)

### Community 19 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 0 - "Bracket"
Cohesion: 0.02
Nodes (255): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+247 more)

### Community 8 - "YuNaCoins"
Cohesion: 0.05
Nodes (83): teamLogoHtml(), _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable(), filterCoinsTable() (+75 more)

### Community 11 - "Sonido"
Cohesion: 0.06
Nodes (46): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+38 more)

### Community 9 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (74): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), effectiveDrawnIds(), ensureBC() (+66 more)

### Community 6 - "Calendario"
Cohesion: 0.04
Nodes (101): _calFormatDay(), _calTodayStr(), _calViewerTodayStr(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calLogo() (+93 more)

### Community 20 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 7 - "yunacoins-rules.js"
Cohesion: 0.05
Nodes (91): openColorPicker(), _compPickColor(), cargarTemporadaCobro(), cargarTopeTemporada(), _bloqueTopeAtributoHTML(), R(), esc(), ahora() (+83 more)

### Community 5 - "Historial y H2H"
Cohesion: 0.03
Nodes (112): resize(), frame(), wake(), stop(), setVariant(), init(), dbIsArchivedSeason(), _histNorm() (+104 more)

### Community 13 - "Capa de datos"
Cohesion: 0.07
Nodes (48): rebuildMatchSummaryClick(), exportFullDB(), exportSeason(), downloadJSON(), _dataBackupStores(), _dataTypeOk(), _dataValidateRecord(), _dataValidateStoreItems() (+40 more)

### Community 16 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 21 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 22 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 15 - "Generador de fechas"
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 1 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (280): mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas(), varianteCercana(), reglaRapidaDe(), clavePosicionRapida() (+272 more)

### Community 2 - "mejoras-page.js"
Cohesion: 0.02
Nodes (251): jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido(), applyTheme() (+243 more)

### Community 3 - "pes5-tool.js"
Cohesion: 0.02
Nodes (257): jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), desmontar(), vectorFlechaCancha(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica(), etiquetaValorTactica() (+249 more)

### Community 4 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (118): getTrophyStyles(), _uid(), trophyClassica(), trophyImperial(), trophyKonami(), trophyOrejona(), trophySobria(), trophyModerno() (+110 more)

### Community 14 - "pedidos-vivo.js"
Cohesion: 0.13
Nodes (32): num(), entero(), texto(), invalido(), fnv1a(), flechasDe(), casillaDe(), equipoDe() (+24 more)

### Community 23 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 18 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 24 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 25 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 26 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 27 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 28 - "Estado global"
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

- **Why does `dbGetAll()` connect `Bracket` to `formacion-vivo.js`, `mejoras-page.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `Calendario`, `yunacoins-rules.js`, `YuNaCoins`, `Sorteo en vivo`, `Ajustes y arranque y Push`, `Capa de datos`?**
  _High betweenness centrality (0.212) - this node is a cross-community bridge._
- **Why does `escHtml()` connect `YuNaCoins` to `Bracket`, `formacion-vivo.js`, `mejoras-page.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `Calendario`, `yunacoins-rules.js`, `Sorteo en vivo`, `Perfil del presidente`, `Ajustes y arranque y Push`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **Why does `showToast()` connect `pes5-tool.js` to `Bracket`, `formacion-vivo.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `Calendario`, `yunacoins-rules.js`, `YuNaCoins`, `Sorteo en vivo`, `Perfil del presidente`, `Sonido`, `Ajustes y arranque y Push`, `Capa de datos`, `Generador de fechas`?**
  _High betweenness centrality (0.147) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 127 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 127 INFERRED edges - model-reasoned connections that need verification._
- **Are the 115 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 115 INFERRED edges - model-reasoned connections that need verification._
- **Are the 73 inferred relationships involving `dbGet()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGet()` has 73 INFERRED edges - model-reasoned connections that need verification._