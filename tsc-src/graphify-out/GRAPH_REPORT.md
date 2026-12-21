# Graph Report - .  (2026-12-21)

## Corpus Check
- solo AST

## Summary
- 3091 nodes · 9294 edges · 33 communities detected
- Extraction: 84% EXTRACTED · 16% INFERRED · 0% AMBIGUOUS · INFERRED: 1504 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Alineacion auto. (FV30)|Alineacion auto. (FV30)]]
- [[_COMMUNITY_Promo APK|Promo APK]]
- [[_COMMUNITY_Perfil del presidente|Perfil del presidente]]
- [[_COMMUNITY_Splash de arranque|Splash de arranque]]
- [[_COMMUNITY_Capa de datos|Capa de datos]]
- [[_COMMUNITY_mejoras-cambio.js|mejoras-cambio.js]]
- [[_COMMUNITY_Palmares (Sala de Trofeos 3D)|Palmares (Sala de Trofeos 3D)]]
- [[_COMMUNITY_Sorteo en vivo|Sorteo en vivo]]
- [[_COMMUNITY_pedidos-vivo.js|pedidos-vivo.js]]
- [[_COMMUNITY_Historial y H2H|Historial y H2H]]
- [[_COMMUNITY_Config Cloudinary (ejemplo)|Config Cloudinary (ejemplo)]]
- [[_COMMUNITY_pes5-tool-main.js|pes5-tool-main.js]]
- [[_COMMUNITY_pes5-yunacoins.js|pes5-yunacoins.js]]
- [[_COMMUNITY_Delegacion de eventos|Delegacion de eventos]]
- [[_COMMUNITY_Config Firebase (ejemplo)|Config Firebase (ejemplo)]]
- [[_COMMUNITY_Config Firebase|Config Firebase]]
- [[_COMMUNITY_Generador de fechas|Generador de fechas]]
- [[_COMMUNITY_formacion-vivo.js|formacion-vivo.js]]
- [[_COMMUNITY_mejoras-page.js|mejoras-page.js]]
- [[_COMMUNITY_fv-llave.js|fv-llave.js]]
- [[_COMMUNITY_mejoras-page-main.js|mejoras-page-main.js]]
- [[_COMMUNITY_pes5-tool.js|pes5-tool.js]]
- [[_COMMUNITY_pes5-plantilla.js|pes5-plantilla.js]]
- [[_COMMUNITY_pes5-bloqueo.js|pes5-bloqueo.js]]
- [[_COMMUNITY_pes5-clubes.js|pes5-clubes.js]]
- [[_COMMUNITY_pes5-crypt.js|pes5-crypt.js]]
- [[_COMMUNITY_pes5-editor-main.js|pes5-editor-main.js]]
- [[_COMMUNITY_pes5-editor.js|pes5-editor.js]]
- [[_COMMUNITY_pes5-plantilla-main.js|pes5-plantilla-main.js]]
- [[_COMMUNITY_pes5-save.js|pes5-save.js]]
- [[_COMMUNITY_Push|Push]]
- [[_COMMUNITY_save-publicado.js|save-publicado.js]]
- [[_COMMUNITY_Estado global|Estado global]]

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
- `dbGetAll()` --calls--> `_palmDuplicate()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\db.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\palmares.js
- `ajustarFlechas()` --calls--> `diametroPuntoCancha()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js
- `individualHTML()` --calls--> `brujulaFlechasHTML()`  [INFERRED]
  D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\formacion-vivo.js → D:\Desktop\tsc.web\.claude\worktrees\formacion-vivo\tsc-src\js\pes5-plantilla.js

## Communities

### Community 16 - "Alineacion auto. (FV30)"
Cohesion: 0.21
Nodes (22): num(), posicionesDe(), aptitud(), hayGk(), pesosDe(), valorDe(), nivelEn(), lesionado() (+14 more)

### Community 19 - "Promo APK"
Cohesion: 0.36
Nodes (9): _apkIsNativeApp(), _apkShouldOffer(), _apkAlreadyDownloaded(), _apkClosedRecently(), openApkPromo(), _apkHideOverlay(), closeApkPromo(), tscApkDownloadClick() (+1 more)

### Community 11 - "Perfil del presidente"
Cohesion: 0.04
Nodes (68): _usersCol(), _injectAuthModal(), openAuthModal(), toggleAuthMode(), _renderAuthModalMode(), authForgotPassword(), authSubmit(), _authErrorMsg() (+60 more)

### Community 21 - "Splash de arranque"
Cohesion: 0.4
Nodes (0): 

### Community 1 - "Capa de datos"
Cohesion: 0.01
Nodes (356): getWinner(), spawnRocket(), loop(), _cleanup(), _onClick(), renderBracket(), buildBracketRounds(), getStandingsForPhase() (+348 more)

### Community 8 - "mejoras-cambio.js"
Cohesion: 0.03
Nodes (121): teamLogoHtml(), _coinsRun(), _coinsTemporadaInfo(), _coinsTemporadaCobro(), _coinsAmount(), renderAdmCoins(), renderCoinsTable(), filterCoinsTable() (+113 more)

### Community 7 - "Palmares (Sala de Trofeos 3D)"
Cohesion: 0.02
Nodes (156): _getAudioCtx(), resume(), _fwSoundOff(), _soundRocketLaunch(), _soundExplosion(), rgbStr(), Particle, Rocket (+148 more)

### Community 9 - "Sorteo en vivo"
Cohesion: 0.06
Nodes (74): hexToRgb(), lighten(), newBomboId(), newBombo(), emptyState(), _journalCapturePhase(), effectiveDrawnIds(), ensureBC() (+66 more)

### Community 10 - "pedidos-vivo.js"
Cohesion: 0.07
Nodes (75): esTeamId(), _relacionLeida(), normalizar(), agregar(), quitar(), marcarActivo(), alAgregar(), estaVinculado() (+67 more)

### Community 6 - "Historial y H2H"
Cohesion: 0.02
Nodes (179): _calHeroGoH2H(), _calHeroGoComp(), resize(), frame(), wake(), stop(), setVariant(), getVariant() (+171 more)

### Community 22 - "Config Cloudinary (ejemplo)"
Cohesion: 1.0
Nodes (2): cloudReady(), uploadImageToCloud()

### Community 3 - "pes5-tool-main.js"
Cohesion: 0.02
Nodes (291): _coinsDatosTope(), cambiosDesdeEditor(), contenidoDelEquipo(), plantillaDesactualizada(), desactualizadas(), vistaDelPedido(), cambiosContraSave(), saveMasViejoQuePublicado() (+283 more)

### Community 12 - "pes5-yunacoins.js"
Cohesion: 0.09
Nodes (44): openColorPicker(), _compPickColor(), R(), esc(), ahora(), haceTexto(), emailActual(), leerSync() (+36 more)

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
Cohesion: 0.19
Nodes (10): _fxScheduledCount(), _fxShuffle(), fxBuildRoundRobin(), fxBuildLuisRoute(), _fxBuildLuisRouteForLegs(), _fxGenerateCalendarAndRoute(), fxShuffleAgain(), renderFixtureGenModal() (+2 more)

### Community 0 - "formacion-vivo.js"
Cohesion: 0.02
Nodes (472): marcajeAlHombre(), rivalElegibleParaMarca(), rivalMasCercanoParaMarca(), flechasTrasClic(), mismasListas(), firmaDeSlots(), firmaRapida(), varianteRapida() (+464 more)

### Community 4 - "mejoras-page.js"
Cohesion: 0.02
Nodes (276): alCambiarEstado(), jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), _coleccionPedidosFormacion(), _coleccionPedido() (+268 more)

### Community 25 - "fv-llave.js"
Cohesion: 1.0
Nodes (0): 

### Community 2 - "mejoras-page-main.js"
Cohesion: 0.02
Nodes (294): jsq(), openModal(), closeModal(), _syncScrollLock(), showToast(), renderAuthUI(), puedeMandarPedido(), applyTheme() (+286 more)

### Community 5 - "pes5-tool.js"
Cohesion: 0.02
Nodes (240): _tiempoPedido(), _tiempoPedido(), desmontar(), jugadorParaEditor(), plantillaParaEditor(), msDeFecha(), debeReescribirPublicacion(), _topeAtributoVigente() (+232 more)

### Community 15 - "pes5-plantilla.js"
Cohesion: 0.09
Nodes (28): jugadorDesdePlantillaReal(), jugadorDesdePlantillaReal(), armarLineasTacticaPedido(), vectorFlechaCancha(), origenFlechaCancha(), diametroPuntoCancha(), etiquetaCampoTactica(), etiquetaValorTactica() (+20 more)

### Community 26 - "pes5-bloqueo.js"
Cohesion: 1.0
Nodes (0): 

### Community 20 - "pes5-clubes.js"
Cohesion: 0.62
Nodes (6): activos(), vinculado(), duenosDeClub(), otroEquipoConClub(), repetidoDe(), opcionesClub()

### Community 27 - "pes5-crypt.js"
Cohesion: 1.0
Nodes (0): 

### Community 28 - "pes5-editor-main.js"
Cohesion: 1.0
Nodes (0): 

### Community 29 - "pes5-editor.js"
Cohesion: 1.0
Nodes (0): 

### Community 14 - "pes5-plantilla-main.js"
Cohesion: 0.08
Nodes (15): registroDeId(), atributosDeEditor(), jugadorEmparejarDeEditor(), cambiosDesdeEditor(), aplicarCambiosAlJugador(), canonicoJSON(), contenidoDelEquipo(), cambiosContraSave() (+7 more)

### Community 30 - "pes5-save.js"
Cohesion: 1.0
Nodes (0): 

### Community 13 - "Push"
Cohesion: 0.08
Nodes (39): _plugin(), isEnabled(), _clearToken(), _setPendingTokenRemoval(), _clearPendingTokenRemoval(), _pushDocRef(), _currentTimezone(), _syncTokenToFirestore() (+31 more)

### Community 31 - "save-publicado.js"
Cohesion: 1.0
Nodes (0): 

### Community 32 - "Estado global"
Cohesion: 1.0
Nodes (0): 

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

- **Why does `escHtml()` connect `mejoras-cambio.js` to `formacion-vivo.js`, `Capa de datos`, `mejoras-page-main.js`, `pes5-tool-main.js`, `mejoras-page.js`, `pes5-tool.js`, `Historial y H2H`, `Palmares (Sala de Trofeos 3D)`, `Sorteo en vivo`, `pedidos-vivo.js`, `Perfil del presidente`, `pes5-yunacoins.js`, `Push`?**
  _High betweenness centrality (0.285) - this node is a cross-community bridge._
- **Why does `dbGetAll()` connect `Capa de datos` to `formacion-vivo.js`, `mejoras-page-main.js`, `pes5-tool-main.js`, `mejoras-page.js`, `pes5-tool.js`, `Historial y H2H`, `Palmares (Sala de Trofeos 3D)`, `mejoras-cambio.js`, `Sorteo en vivo`, `pedidos-vivo.js`, `pes5-yunacoins.js`?**
  _High betweenness centrality (0.165) - this node is a cross-community bridge._
- **Why does `showToast()` connect `Capa de datos` to `formacion-vivo.js`, `pes5-tool-main.js`, `pes5-tool.js`, `Historial y H2H`, `Palmares (Sala de Trofeos 3D)`, `mejoras-cambio.js`, `Sorteo en vivo`, `pedidos-vivo.js`, `Perfil del presidente`, `pes5-yunacoins.js`, `Push`, `Generador de fechas`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Are the 183 inferred relationships involving `escHtml()` (e.g. with `authForgotPassword()` and `teamLogoHtml()`) actually correct?**
  _`escHtml()` has 183 INFERRED edges - model-reasoned connections that need verification._
- **Are the 156 inferred relationships involving `showToast()` (e.g. with `authForgotPassword()` and `authSignOut()`) actually correct?**
  _`showToast()` has 156 INFERRED edges - model-reasoned connections that need verification._
- **Are the 148 inferred relationships involving `dbGetAll()` (e.g. with `renderBracket()` and `getStandingsForPhase()`) actually correct?**
  _`dbGetAll()` has 148 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `pintar()` (e.g. with `renderAviso()` and `renderAviso()`) actually correct?**
  _`pintar()` has 2 INFERRED edges - model-reasoned connections that need verification._