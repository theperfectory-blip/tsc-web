# Graph Report - .  (2026-12-20)

## Corpus Check
- solo AST

## Summary
- 3086 nodes · 9278 edges · 37 communities detected
- Extraction: 84% EXTRACTED · 16% INFERRED · 0% AMBIGUOUS · INFERRED: 1504 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Alineacion auto. (FV30)|Alineacion auto. (FV30)]]
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Bracket|Bracket]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_Navegacion|Navegacion]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_YuNaCoins|YuNaCoins]]
- [[_COMMUNITY_yunacoins-rules.js|yunacoins-rules.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_fv-llave.js|fv-llave.js]]
- [[_COMMUNITY_mejoras-cambio-main.js|mejoras-cambio-main.js]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
- [[_COMMUNITY_mejoras-page-main.js|mejoras-page-main.js]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
- [[_COMMUNITY_pes5-tool-main.js|pes5-tool-main.js]]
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
- [[_COMMUNITY_vivo-estado.js|vivo-estado.js]]

## God Nodes (most connected - your core abstractions)
1. `escHtml()` - 185 edges
2. `showToast()` - 160 edges
3. `dbGetAll()` - 152 edges
4. `pintar()` - 93 edges
5. `dbGet()` - 79 edges
6. `esc()` - 46 edges
7. `esDefecto()` - 44 edges
8. `puedeEditar()` - 44 edges
9. `aplicarPedidosSeleccionados()` - 43 edges
10. `escAttr()` - 41 edges

## Surprising Connections (you probably didn't know these)
- `aplicarOps()` --calls--> `autoCapaHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\alineacion-auto.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js
- `_calCenterAnchorScroll()` --calls--> `_focusPublicSectionInner()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\nav.js
- `_calInitHeroCountdown()` --calls--> `countdown()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\calendar.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\motion.js
- `rebuildMatchSummaryClick()` --calls--> `showConfirm()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\data.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\ui-utils.js
- `dbArchivedRows()` --calls--> `_histLiveRecords()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\history.js

## Communities

### Community 18 - "Alineacion auto. (FV30)"
Cohesion: 0.21
Nodes (22): num(), posicionesDe(), aptitud(), hayGk(), pesosDe(), valorDe(), nivelEn(), lesionado() (+14 more)

### Community 22 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 8 - "Perfil del presidente"
Cohesion: 0.03
Nodes (87): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authSubmit(), _authErrorMsg(), authSignOut() (+79 more)

### Community 1 - "Bracket"
Cohesion: 0.01
Nodes (353): authForgotPassword(), getWinner(), teamLogoHtml(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket() (+345 more)

### Community 25 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 6 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.02
Nodes (157): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+149 more)

### Community 11 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (71): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), effectiveDrawnIds(), ensureBC() (+63 more)

### Community 10 - "pedidos-vivo.js"
Cohesion: 0.06
Nodes (77): esTeamId(), _relacionLeida(), normalizar(), agregar(), quitar(), marcarActivo(), alAgregar(), estaVinculado() (+69 more)

### Community 12 - "Navegacion"
Cohesion: 0.06
Nodes (67): _calHeroGoComp(), liveStop(), liveSubscribe(), liveRadarStop(), _subscribeAdminMatchesLive(), getPublicScrollPages(), getMountedPublicPages(), _isPublicScrollPage() (+59 more)

### Community 26 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 15 - "YuNaCoins"
Cohesion: 0.13
Nodes (32): _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable(), filterCoinsTable(), _coinsCobroLineaHTML() (+24 more)

### Community 9 - "yunacoins-rules.js"
Cohesion: 0.05
Nodes (91): openColorPicker(), _compPickColor(), cargarTopeTemporada(), cargarTopeTemporada(), _topeAtributoVigente(), _emparejarDe(), _bloqueTopeAtributoHTML(), _bloqueTopeAtributoHTML() (+83 more)

### Community 7 - "Historial y H2H"
Cohesion: 0.03
Nodes (112): resize(), frame(), wake(), stop(), setVariant(), init(), dbIsArchivedSeason(), _histNorm() (+104 more)

### Community 13 - "Capa de datos"
Cohesion: 0.07
Nodes (46): rebuildMatchSummaryClick(), exportFullDB(), downloadJSON(), _dataBackupStores(), _dataTypeOk(), _dataValidateRecord(), _dataValidateStoreItems(), _dataValidateBackup() (+38 more)

### Community 20 - "Delegacion de eventos"
Cohesion: 0.2
Nodes (6): _onTokens(), _onParse(), _onIsNative(), _onEventFor(), _onResolve(), _onRun()

### Community 27 - "Config Firebase (ejemplo)"
Cohesion: 1.0
Nodes (0): 

### Community 28 - "Config Firebase"
Cohesion: 1.0
Nodes (0): 

### Community 19 - "Generador de fechas"
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 0 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (463): marcajeAlHombre(), rivalElegibleParaMarca(), flechasTrasClic(), mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida(), firmaLineas() (+455 more)

### Community 3 - "mejoras-page.js"
Cohesion: 0.02
Nodes (273): alCambiarEstado(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), _coleccionPedidosFormacion(), _coleccionPedido() (+265 more)

### Community 29 - "fv-llave.js"
Cohesion: 1.0
Nodes (0): 

### Community 17 - "mejoras-cambio-main.js"
Cohesion: 0.17
Nodes (28): _num(), _valor(), _valores(), promedio(), delta(), htmlDelta(), _txt(), _rangoLesion() (+20 more)

### Community 14 - "mejoras-cambio.js"
Cohesion: 0.13
Nodes (33): _num(), _valor(), _valores(), promedio(), delta(), htmlDelta(), _txt(), _rangoLesion() (+25 more)

### Community 2 - "mejoras-page-main.js"
Cohesion: 0.02
Nodes (303): jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido(), applyTheme() (+295 more)

### Community 5 - "pes5-tool.js"
Cohesion: 0.02
Nodes (242): _tiempoPedido(), _tiempoPedido(), desmontar(), jugadorParaEditor(), plantillaParaEditor(), msDeFecha(), debeReescribirPublicacion(), _topeAtributoVigente() (+234 more)

### Community 4 - "pes5-tool-main.js"
Cohesion: 0.02
Nodes (254): jugadorDesdePlantillaReal(), jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica(), etiquetaValorTactica(), direccionFlechaCancha() (+246 more)

### Community 30 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 24 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 31 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 32 - "pes5-editor-main.js"
Cohesion: 1.0
Nodes (0): 

### Community 33 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 16 - "pes5-plantilla-main.js"
Cohesion: 0.08
Nodes (15): registroDeId(), atributosDeEditor(), jugadorEmparejarDeEditor(), cambiosDesdeEditor(), aplicarCambiosAlJugador(), canonicoJSON(), contenidoDelEquipo(), cambiosContraSave() (+7 more)

### Community 34 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 35 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 36 - "Estado global"
Cohesion: 1.0
Nodes (0): 

### Community 21 - "Actualizador"
Cohesion: 0.23
Nodes (10): checkForUpdatesSilently(), installUpdate(), openUpdatePermission(), _appPlugin(), _updaterPlugin(), _httpPlugin(), check(), canInstall() (+2 more)

### Community 23 - "vivo-estado.js"
Cohesion: 0.31
Nodes (9): codificar(), decodificar(), faseDeEstado(), crearPublicador(), fsdb(), selloServidor(), escribir(), suscribir() (+1 more)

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

- **Why does `escHtml()` connect `Bracket` to `formacion-vivo.js`, `mejoras-page-main.js`, `mejoras-page.js`, `pes5-tool-main.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `Perfil del presidente`, `yunacoins-rules.js`, `pedidos-vivo.js`, `Navegacion`, `mejoras-cambio.js`, `YuNaCoins`, `mejoras-cambio-main.js`, `Actualizador`?**
  _High betweenness centrality (0.289) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Bracket` to `formacion-vivo.js`, `mejoras-page-main.js`, `mejoras-page.js`, `pes5-tool-main.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `yunacoins-rules.js`, `pedidos-vivo.js`, `Sorteo en vivo`, `Navegacion`, `Capa de datos`, `YuNaCoins`?**
  _High betweenness centrality (0.150) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Bracket` to `formacion-vivo.js`, `pes5-tool-main.js`, `pes5-tool.js`, `Palmares (Sala de Trofeos 3D)`, `Historial y H2H`, `Perfil del presidente`, `yunacoins-rules.js`, `pedidos-vivo.js`, `Sorteo en vivo`, `Navegacion`, `Capa de datos`, `YuNaCoins`, `Generador de fechas`?**
  _High betweenness centrality (0.139) - this node is a cross-community bridge._
- **Are the 183 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 183 INFERRED edges - model-reasoned connections that need verification._
- **Are the 156 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 156 INFERRED edges - model-reasoned connections that need verification._
- **Are the 148 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 148 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `pintar()` (e.g. with `renderAviso()` and `renderAviso()`) actually correct?**
  _`pintar()` has 2 INFERRED edges - model-reasoned connections that need verification._