# Screenshot → foglio della storia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** uno screenshot nella scheda workout apre il foglio «Condividi come storia» già esistente.

**Architecture:** un plugin dell'app `CatturaSchermo` (iOS + Android 14+) emette l'evento `screenshot`; `src/lib/catturaSchermo.js` lo espone; `WorkoutDetail` apre `FoglioStoria` se la regola pura lo permette.

**Tech Stack:** Capacitor 8, Swift, Java, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-screenshot-storia-design.md`

## Global Constraints
- Nessuna modifica al database; nessuna grafica nuova; nessun incolla-diretto su Instagram.
- Web: nessun comportamento. Plugin assente → nessun errore (`.catch`, §A.3 punto 7).
- Android: solo API ≥ 34, permesso `android.permission.DETECT_SCREEN_CAPTURE`.
- Commenti e testi in italiano.

## Review Focus
- Screenshot mentre il foglio storia è già aperto → non si riapre/non lampeggia.
- Screenshot col timer a schermo → niente foglio.
- Screenshot durante il caricamento (workout `null`) → niente foglio.
- Uscita dalla scheda → l'ascolto si stacca (nessun foglio su altre pagine).
- App in background/altre pagine: l'evento arriva solo ai listener attivi.

---

### Task 1: regola pura + modulo JS

**Files:** Create `src/lib/catturaSchermo.js`, Test `src/lib/__tests__/catturaSchermo.test.js`

**Interfaces — Produces:**
- `apriStoriaDaScreenshot({ pronto: boolean, timer: boolean, altroAperto: boolean }) => boolean` — true solo se `pronto && !timer && !altroAperto`.
- `ascoltaScreenshot(cb: () => void) => () => void` — se `Capacitor.isPluginAvailable('CatturaSchermo')`, `addListener('screenshot', cb)`; ritorna la funzione che rimuove; altrimenti ritorna una no-op.

- [ ] Test: casi della tabella (pronto/timer/altroAperto) e `ascoltaScreenshot` sul web ritorna una funzione e non chiama `cb`.
- [ ] Vederli fallire, implementare, `npx vitest run src/lib/__tests__/catturaSchermo.test.js` verde.

### Task 2: plugin iOS

**Files:** Create `ios/App/App/CatturaSchermo.swift`; Modify `ios/App/App/LettoreTesto.swift` (`FleoBridgeViewController.capacitorDidLoad`), `ios/App/App.xcodeproj/project.pbxproj` (4 voci come `LettoreQR.swift`).
- [ ] `CatturaSchermoPlugin` (`jsName = "CatturaSchermo"`, nessun metodo): in `load()` osserva `UIApplication.userDidTakeScreenshotNotification` e fa `notifyListeners("screenshot", data: [:])`.
- [ ] Registrarlo; `xcodebuild` per simulatore compila.

### Task 3: plugin Android

**Files:** Create `android/.../CatturaSchermoPlugin.java`; Modify `MainActivity.java`, `AndroidManifest.xml`.
- [ ] `@CapacitorPlugin(name = "CatturaSchermo")`: se `SDK_INT >= 34`, `registerScreenCaptureCallback` in `handleOnResume`, `unregister…` in `handleOnPause`; il callback fa `notifyListeners("screenshot", new JSObject())`.
- [ ] Permesso nel manifest; registrazione in `MainActivity`; `./gradlew compileDebugJavaWithJavac` verde.

### Task 4: WorkoutDetail

**Files:** Modify `src/pages/WorkoutDetail.jsx`.
- [ ] Un `useEffect` che chiama `ascoltaScreenshot` e alla cleanup stacca; il callback legge lo stato attuale da un ref e chiama `apriStoria()` se `apriStoriaDaScreenshot` dice sì. `altroAperto` = storiaAperta, menuOpen, showRpeModal, assignModalOpen, tvModalOpen, alertInfo, confirmInfo, showDeleteConfirm, autonomousModalOpen, spostaAperto, foglioComeStai, corsaAperta, showSuccessModal, domandaLiveActivity. `timer` = timerOpen. `pronto` = !loading && workout.
- [ ] `npm test` e `npm run build` verdi; `npm run ios`.
- [ ] Memoria in `docs/memoria/scheda-workout.md`; commit.
