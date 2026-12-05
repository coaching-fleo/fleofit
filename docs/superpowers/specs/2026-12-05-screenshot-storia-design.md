# Screenshot → foglio della storia (05/12/2026)

## Perché
Come su Strava: chi fa uno screenshot della scheda di un allenamento vuole
condividerlo. Invece dello schermo grezzo gli proponiamo subito lo sticker che
abbiamo fatto apposta per le storie (`FoglioStoria`, `StoriaUI.jsx`).

## Cosa
- Screenshot nella scheda workout (`WorkoutDetail.jsx`) → si apre il foglio
  «Condividi come storia» già esistente, con Salva e Condividi. Nient'altro.
- Vale per atleta e coach (il tasto della storia c'è per entrambi). *Scelta di Claude.*
- Non si apre se: la scheda sta caricando, c'è già un foglio/modale aperto,
  il timer è in corso.

## Non-obiettivi
- Nessuna grafica nuova, nessuna griglia di varianti.
- Nessun tasto che incolla direttamente su Instagram (deciso dal committente).
- Sul web niente: il browser non avvisa dello screenshot.

## Come
- Plugin dell'app `CatturaSchermo` (evento `screenshot`):
  - iOS: `UIApplication.userDidTakeScreenshotNotification`, `CatturaSchermo.swift`,
    registrato in `FleoBridgeViewController`.
  - Android 14+ (API 34): `Activity.ScreenCaptureCallback`, permesso
    `DETECT_SCREEN_CAPTURE`; sotto il 34 non fa niente.
- JS: `src/lib/catturaSchermo.js` → `ascoltaScreenshot(cb)` che restituisce la
  funzione per smettere; sul web e senza plugin non fa niente.
- La regola «si apre o no» è logica pura (`apriStoriaDaScreenshot`), con test.

## Vincoli
Codice nativo → serve un aggiornamento sugli Store. Database invariato.
Prove sul telefono a cura del committente.
