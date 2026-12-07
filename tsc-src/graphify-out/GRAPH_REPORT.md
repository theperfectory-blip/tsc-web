# Graph Report - .  (2026-12-07)

## Corpus Check
- solo AST

## Summary
- 2170 nodes · 6258 edges · 31 communities detected
- Extraction: 81% EXTRACTED · 19% INFERRED · 0% AMBIGUOUS · INFERRED: 1176 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Alineacion auto. (FV30)|Alineacion auto. (FV30)]]
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_Calendario|Calendario]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_yunacoins-rules.js|yunacoins-rules.js]]
- [[_COMMUNITY_Equipos|Equipos]]
- [[_COMMUNITY_Push y Ajustes y arranque|Push y Ajustes y arranque]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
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
5. `pintar()` - 72 edges
6. `esDefecto()` - 41 edges
7. `aplicarPedidosSeleccionados()` - 41 edges
8. `puedeEditar()` - 38 edges
9. `dbErrorMsg()` - 34 edges
10. `showConfirm()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `aplicarOps()` --calls--> `autoCapaHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\alineacion-auto.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `dbWriteBatch()` --calls--> `_palmPersistOrder()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 16 - "Alineacion auto. (FV30)"
Cohesion: 0.21
Nodes (21): num(), posicionesDe(), aptitud(), hayGk(), pesosDe(), valorDe(), nivelEn(), lesionado() (+13 more)

### Community 19 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 8 - "Perfil del presidente"
Cohesion: 0.04
Nodes (67): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+59 more)

### Community 21 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 0 - "Capa de datos"
Cohesion: 0.02
Nodes (276): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+268 more)

### Community 4 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (164): teamLogoHtml(), _htStatHeadCell(), _histStdRowHTML(), openEditResultModal(), _detallePedidoHTML(), _filaPedidoHTML(), palmaresCompByKey(), getTrophyStyles() (+156 more)

### Community 10 - "Sonido"
Cohesion: 0.06
Nodes (46): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+38 more)

### Community 7 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (74): hexToRgb(), lighten(), renderAdmSorteo(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), effectiveDrawnIds() (+66 more)

### Community 13 - "pedidos-vivo.js"
Cohesion: 0.09
Nodes (41): num(), entero(), texto(), invalido(), fnv1a(), flechasDe(), casillaDe(), equipoDe() (+33 more)

### Community 6 - "Calendario"
Cohesion: 0.04
Nodes (102): _calFormatDay(), _calTodayStr(), _calViewerTodayStr(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calLogo() (+94 more)

### Community 22 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 14 - "YuNaCoins"
Cohesion: 0.13
Nodes (32): _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable(), filterCoinsTable(), _coinsCobroLineaHTML() (+24 more)

### Community 5 - "yunacoins-rules.js"
Cohesion: 0.03
Nodes (143): openColorPicker(), _compPickColor(), _tiempoPedido(), jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), cargarTopeTemporada(), vectorFlechaCancha(), origenFlechaCancha() (+135 more)

### Community 12 - "Equipos"
Cohesion: 0.07
Nodes (39): resize(), frame(), wake(), stop(), setVariant(), init(), reduced(), _settle() (+31 more)

### Community 11 - "Push y Ajustes y arranque"
Cohesion: 0.06
Nodes (48): getVariant(), _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef(), _currentTimezone() (+40 more)

### Community 18 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 23 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 24 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 17 - "Generador de fechas"
Cohesion: 0.18
Nodes (12): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxGroupLockReason(), openFixtureGenModal() (+4 more)

### Community 1 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (292): mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas(), varianteCercana(), reglaRapidaDe(), clavePosicionRapida() (+284 more)

### Community 2 - "mejoras-page.js"
Cohesion: 0.02
Nodes (250): moverACasilla(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido() (+242 more)

### Community 9 - "Historial y H2H"
Cohesion: 0.06
Nodes (66): _histNorm(), _histResolveExactTeam(), _histResolveTeam(), computeResultado(), loadStaticHistory(), seedHistoryIfEmpty(), _histLoadCtx(), _applyFilters() (+58 more)

### Community 15 - "mejoras-cambio.js"
Cohesion: 0.16
Nodes (29): _num(), _valor(), _valores(), promedio(), delta(), htmlDelta(), _txt(), _rangoLesion() (+21 more)

### Community 3 - "pes5-tool.js"
Cohesion: 0.03
Nodes (209): desmontar(), plantillaParaEditor(), debeReescribirPublicacion(), _topeAtributoVigente(), _temporadasArchivadas(), _temporadaCobro(), _nombreTemporadaCobro(), _docPerfiles() (+201 more)

### Community 25 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 20 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 26 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 27 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 28 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 29 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 30 - "Estado global"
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

- **Why does `escHtml()` connect `Palmares (Sala de Trofeos 3D)` to `Capa de datos`, `formacion-vivo.js`, `mejoras-page.js`, `pes5-tool.js`, `yunacoins-rules.js`, `Calendario`, `Sorteo en vivo`, `Perfil del presidente`, `Historial y H2H`, `Push y Ajustes y arranque`, `Equipos`, `pedidos-vivo.js`, `YuNaCoins`, `mejoras-cambio.js`?**
  _High betweenness centrality (0.271) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Capa de datos` to `formacion-vivo.js`, `mejoras-page.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `yunacoins-rules.js`, `Calendario`, `Sorteo en vivo`, `Historial y H2H`, `Equipos`, `pedidos-vivo.js`, `YuNaCoins`, `Generador de fechas`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._
- **Why does `showToast()` connect `pes5-tool.js` to `Capa de datos`, `formacion-vivo.js`, `Palmares (Sala de Trofeos 3D)`, `yunacoins-rules.js`, `Calendario`, `Sorteo en vivo`, `Perfil del presidente`, `Historial y H2H`, `Sonido`, `Push y Ajustes y arranque`, `pedidos-vivo.js`, `YuNaCoins`, `Generador de fechas`?**
  _High betweenness centrality (0.149) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 127 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 127 INFERRED edges - model-reasoned connections that need verification._
- **Are the 115 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 115 INFERRED edges - model-reasoned connections that need verification._
- **Are the 73 inferred relationships involving `dbGet()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGet()` has 73 INFERRED edges - model-reasoned connections that need verification._