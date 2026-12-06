# Graph Report - .  (2026-12-05)

## Corpus Check
- solo AST

## Summary
- 2113 nodes · 6080 edges · 32 communities detected
- Extraction: 81% EXTRACTED · 19% INFERRED · 0% AMBIGUOUS · INFERRED: 1168 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Bracket|Bracket]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_Calendario|Calendario]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_pes5-yunacoins.js|pes5-yunacoins.js]]
- [[_COMMUNITY_Equipos|Equipos]]
- [[_COMMUNITY_Ajustes y arranque y Push|Ajustes y arranque y Push]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
- [[_COMMUNITY_pes5-plantilla.js|pes5-plantilla.js]]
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
3. `showToast()` - 118 edges
4. `dbGet()` - 76 edges
5. `pintar()` - 67 edges
6. `aplicarPedidosSeleccionados()` - 41 edges
7. `esDefecto()` - 38 edges
8. `puedeEditar()` - 35 edges
9. `dbErrorMsg()` - 34 edges
10. `showConfirm()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `deleteBracketMatch()` --calls--> `showConfirm()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\bracket.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\ui-utils.js
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `dbArchivedRows()` --calls--> `_histLiveRecords()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\history.js
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 20 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 9 - "Perfil del presidente"
Cohesion: 0.04
Nodes (64): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+56 more)

### Community 22 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 4 - "Bracket"
Cohesion: 0.03
Nodes (147): getWinner(), teamLogoHtml(), _getAudioCtx(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle (+139 more)

### Community 11 - "Sonido"
Cohesion: 0.08
Nodes (39): resume(), liveRadarStart(), _palmAudio(), _palmSoundOff(), _palmApplyVol(), playPalmZoom(), playPalmZoomOut(), _PalmSmoke (+31 more)

### Community 7 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (76): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), _journalCaptureMatches(), effectiveDrawnIds() (+68 more)

### Community 3 - "Capa de datos"
Cohesion: 0.03
Nodes (174): saveSlotRef(), _bkRefPhaseEditable(), removeSlotRef(), cloudReady(), uploadImageToCloud(), _sortComps(), renderAdmComps(), renderCompsGrid() (+166 more)

### Community 6 - "Calendario"
Cohesion: 0.04
Nodes (111): _calFormatDay(), _calTodayStr(), _calViewerTodayStr(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calLogo() (+103 more)

### Community 23 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 15 - "YuNaCoins"
Cohesion: 0.12
Nodes (32): _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable(), filterCoinsTable(), _coinsCobroLineaHTML() (+24 more)

### Community 14 - "pes5-yunacoins.js"
Cohesion: 0.11
Nodes (39): openColorPicker(), _compPickColor(), R(), esc(), ahora(), haceTexto(), emailActual(), leerSync() (+31 more)

### Community 12 - "Equipos"
Cohesion: 0.07
Nodes (38): resize(), frame(), wake(), stop(), setVariant(), init(), reduced(), _settle() (+30 more)

### Community 10 - "Ajustes y arranque y Push"
Cohesion: 0.06
Nodes (49): getVariant(), _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef(), _currentTimezone() (+41 more)

### Community 8 - "Historial y H2H"
Cohesion: 0.06
Nodes (73): dbIsArchivedSeason(), _histNorm(), _histResolveExactTeam(), _histResolveTeam(), computeResultado(), loadStaticHistory(), seedHistoryIfEmpty(), appendOrUpdateHistory() (+65 more)

### Community 19 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 24 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 25 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 18 - "Generador de fechas"
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 2 - "formacion-vivo.js"
Cohesion: 0.03
Nodes (262): mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas(), varianteCercana(), reglaRapidaDe(), clavePosicionRapida() (+254 more)

### Community 1 - "mejoras-page.js"
Cohesion: 0.02
Nodes (246): moverACasilla(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido() (+238 more)

### Community 17 - "mejoras-cambio.js"
Cohesion: 0.16
Nodes (29): _num(), _valor(), _valores(), promedio(), delta(), htmlDelta(), _txt(), _rangoLesion() (+21 more)

### Community 13 - "pes5-plantilla.js"
Cohesion: 0.06
Nodes (38): _tiempoPedido(), _hayAplicadoSinPublicar(), jugadorDesdePlantillaReal(), _firmaPublicada(), armarLineasTacticaPedido(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica() (+30 more)

### Community 0 - "pes5-tool.js"
Cohesion: 0.02
Nodes (270): cargarReglasFirestore(), cargarTopeExtraEquipo(), cargarTopeTemporada(), desmontar(), plantillaParaEditor(), debeReescribirPublicacion(), _topeAtributoVigente(), _temporadasArchivadas() (+262 more)

### Community 5 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (126): palmaresCompByKey(), getTrophyStyles(), _uid(), trophyClassica(), trophyImperial(), trophyKonami(), trophyOrejona(), trophySobria() (+118 more)

### Community 16 - "pedidos-vivo.js"
Cohesion: 0.13
Nodes (32): num(), entero(), texto(), invalido(), fnv1a(), flechasDe(), casillaDe(), equipoDe() (+24 more)

### Community 26 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 21 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 27 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 28 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 29 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 30 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 31 - "Estado global"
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

- **Why does `escHtml()` connect `Bracket` to `pes5-tool.js`, `mejoras-page.js`, `formacion-vivo.js`, `Capa de datos`, `Palmares (Sala de Trofeos 3D)`, `Calendario`, `Sorteo en vivo`, `Historial y H2H`, `Perfil del presidente`, `Ajustes y arranque y Push`, `Equipos`, `pes5-yunacoins.js`, `YuNaCoins`, `mejoras-cambio.js`?**
  _High betweenness centrality (0.231) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Capa de datos` to `pes5-tool.js`, `mejoras-page.js`, `formacion-vivo.js`, `Bracket`, `Palmares (Sala de Trofeos 3D)`, `Calendario`, `Sorteo en vivo`, `Historial y H2H`, `Equipos`, `pes5-yunacoins.js`, `YuNaCoins`?**
  _High betweenness centrality (0.172) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Capa de datos` to `pes5-tool.js`, `formacion-vivo.js`, `Bracket`, `Palmares (Sala de Trofeos 3D)`, `Calendario`, `Sorteo en vivo`, `Historial y H2H`, `Perfil del presidente`, `Ajustes y arranque y Push`, `Sonido`, `pes5-yunacoins.js`, `YuNaCoins`, `Generador de fechas`?**
  _High betweenness centrality (0.172) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 127 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 127 INFERRED edges - model-reasoned connections that need verification._
- **Are the 114 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 114 INFERRED edges - model-reasoned connections that need verification._
- **Are the 73 inferred relationships involving `dbGet()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGet()` has 73 INFERRED edges - model-reasoned connections that need verification._