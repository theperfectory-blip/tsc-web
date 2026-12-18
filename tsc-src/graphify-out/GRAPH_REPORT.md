# Graph Report - .  (2026-12-15)

## Corpus Check
- solo AST

## Summary
- 2285 nodes · 6638 edges · 32 communities detected
- Extraction: 82% EXTRACTED · 18% INFERRED · 0% AMBIGUOUS · INFERRED: 1214 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Alineacion auto. (FV30)|Alineacion auto. (FV30)]]
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Ajustes y arranque y Push|Ajustes y arranque y Push]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Bracket|Bracket]]
- [[_COMMUNITY_Sonido|Sonido]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_Calendario|Calendario]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_yunacoins-rules.js|yunacoins-rules.js]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_Equipos|Equipos]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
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
2. `escHtml()` - 132 edges
3. `showToast()` - 124 edges
4. `pintar()` - 79 edges
5. `dbGet()` - 76 edges
6. `esc()` - 42 edges
7. `aplicarPedidosSeleccionados()` - 42 edges
8. `puedeEditar()` - 40 edges
9. `esDefecto()` - 38 edges
10. `consultar()` - 38 edges

## Surprising Connections (you probably didn't know these)
- `aplicarOps()` --calls--> `autoCapaHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\alineacion-auto.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js
- `rebuildMatchSummaryClick()` --calls--> `showConfirm()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\data.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\ui-utils.js
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js
- `individualHTML()` --calls--> `brujulaFlechasHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 17 - "Alineacion auto. (FV30)"
Cohesion: 0.21
Nodes (22): num(), posicionesDe(), aptitud(), hayGk(), pesosDe(), valorDe(), nivelEn(), lesionado() (+14 more)

### Community 20 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 5 - "Perfil del presidente"
Cohesion: 0.03
Nodes (98): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+90 more)

### Community 12 - "Ajustes y arranque y Push"
Cohesion: 0.06
Nodes (50): authSignOut(), getVariant(), _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef() (+42 more)

### Community 22 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 1 - "Bracket"
Cohesion: 0.02
Nodes (270): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+262 more)

### Community 10 - "Sonido"
Cohesion: 0.06
Nodes (46): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+38 more)

### Community 8 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (77): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), _journalCaptureMatches(), effectiveDrawnIds() (+69 more)

### Community 6 - "Calendario"
Cohesion: 0.04
Nodes (98): _calFormatDay(), _calMatchInstant(), _calMatchTimeLocal(), _calLocalDateStr(), _calJornadaViewerDate(), _calLogo(), _calWhenError(), _calSave() (+90 more)

### Community 9 - "Historial y H2H"
Cohesion: 0.06
Nodes (68): _calHeroGoH2H(), _histNorm(), _histResolveExactTeam(), _histResolveTeam(), computeResultado(), loadStaticHistory(), seedHistoryIfEmpty(), _histLoadCtx() (+60 more)

### Community 23 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 16 - "YuNaCoins"
Cohesion: 0.13
Nodes (29): _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderCoinsTable(), filterCoinsTable(), _coinsCobroLineaHTML(), _coinsDatosTope() (+21 more)

### Community 7 - "yunacoins-rules.js"
Cohesion: 0.05
Nodes (93): openColorPicker(), _compPickColor(), cargarTemporadaCobro(), R(), esc(), ahora(), haceTexto(), emailActual() (+85 more)

### Community 11 - "Capa de datos"
Cohesion: 0.06
Nodes (59): _deletePhaseCascade(), rebuildMatchSummaryClick(), exportFullDB(), downloadJSON(), _dataBackupStores(), _dataTypeOk(), _dataValidateRecord(), _dataValidateStoreItems() (+51 more)

### Community 13 - "Equipos"
Cohesion: 0.07
Nodes (39): resize(), frame(), wake(), stop(), setVariant(), init(), reduced(), _settle() (+31 more)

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

### Community 0 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (351): mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas(), varianteCercana(), reglaRapidaDe(), clavePosicionRapida() (+343 more)

### Community 2 - "mejoras-page.js"
Cohesion: 0.02
Nodes (271): latDeFila(), moverACasilla(), alCambiarEstado(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast() (+263 more)

### Community 14 - "mejoras-cambio.js"
Cohesion: 0.13
Nodes (33): _num(), _valor(), _valores(), promedio(), delta(), htmlDelta(), _txt(), _rangoLesion() (+25 more)

### Community 3 - "pes5-tool.js"
Cohesion: 0.02
Nodes (263): jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), desmontar(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica(), etiquetaValorTactica(), direccionFlechaCancha() (+255 more)

### Community 4 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.03
Nodes (109): getTrophyStyles(), _uid(), trophyClassica(), trophyImperial(), trophyKonami(), trophyOrejona(), trophySobria(), trophyModerno() (+101 more)

### Community 15 - "pedidos-vivo.js"
Cohesion: 0.12
Nodes (33): num(), entero(), texto(), invalido(), traeBloquesAB(), fnv1a(), flechasDe(), casillaDe() (+25 more)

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

- **Why does `escHtml()` connect `pes5-tool.js` to `formacion-vivo.js`, `Bracket`, `mejoras-page.js`, `Palmares (Sala de Trofeos 3D)`, `Perfil del presidente`, `Calendario`, `yunacoins-rules.js`, `Sorteo en vivo`, `Historial y H2H`, `Ajustes y arranque y Push`, `Equipos`, `mejoras-cambio.js`, `YuNaCoins`?**
  _High betweenness centrality (0.232) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Bracket` to `formacion-vivo.js`, `mejoras-page.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Perfil del presidente`, `Calendario`, `yunacoins-rules.js`, `Sorteo en vivo`, `Historial y H2H`, `Capa de datos`, `Equipos`, `YuNaCoins`?**
  _High betweenness centrality (0.174) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Bracket` to `formacion-vivo.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Perfil del presidente`, `Calendario`, `yunacoins-rules.js`, `Sorteo en vivo`, `Historial y H2H`, `Sonido`, `Capa de datos`, `Ajustes y arranque y Push`, `YuNaCoins`, `Generador de fechas`?**
  _High betweenness centrality (0.172) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 130 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 130 INFERRED edges - model-reasoned connections that need verification._
- **Are the 120 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 120 INFERRED edges - model-reasoned connections that need verification._
- **Are the 73 inferred relationships involving `dbGet()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGet()` has 73 INFERRED edges - model-reasoned connections that need verification._