# Dal sito all'app: la fascia «Apri / Scarica» e il bottone App Store (14/12/2026)

> ⚠️ Superata in parte il 22/12/2026: la fascia ha la forma del banner di Apple, che in Safari è quello vero (`docs/memoria/landing.md`, «Dal sito all'app»).

## Perché
Chi usa pushfit.it dal telefono deve sapere che c'è l'app e arrivarci in un tocco:
nell'app funzionano meglio notifiche, timer e orologio.

## Cosa (approvato dal committente il 14/12/2026)
1. **Fascia** sul sito, solo da telefono, solo **dopo «Entra in PUSHFIT»**:
   - compare su `/registrati`, `/login` e in tutta la web app (anche `/` per chi è
     entrato, che lì vede la Home); **non** sulla landing (`/` senza accesso,
     `/benvenuto`), su `/tv`, `/invito/…`, privacy, termini e le pagine pubbliche
     che non portano dentro; mai dal computer, mai nell'app nativa;
   - iPhone: «Scarica» (App Store) giallo + «Ho già l'app: aprila»;
   - Android: solo «Apri l'app» finché `PLAY_STORE_PUBBLICATO` è `false`;
   - X: non torna per **14 giorni** su quel dispositivo (`pushfit_invito_app_chiuso`).
2. **Bottone App Store** nella landing: il badge **ufficiale** di Apple in italiano
   («Scarica su App Store», `public/apple/scarica-su-app-store.svg`, scaricato
   senza modifiche da toolbox.marketingtools.apple.com il 14/12/2026), sotto
   l'invito d'apertura, nella chiusura e piccolo nel piè di pagina; visibile anche
   da computer. Niente Google Play finché l'app non è pubblicata lì.

## Approcci considerati
- **Smart App Banner di Apple** (`<meta name="apple-itunes-app">`): sa da solo se
  l'app c'è, ma solo in Safari e su ogni pagina, landing compresa → scartato.
- **Fascia nostra** in un componente montato in `App.jsx`, regole pure in
  `src/lib/invitoApp.js` → scelto.

## Decisioni del costruttore
- La fascia sta **in alto** (come il banner dell'aggiornamento), non in fondo: in
  fondo c'è la tab bar della web app.
- «Aprila» usa `fleofit://timer`: è il link della Live Activity, che l'app riconosce
  e ignora da ottobre (`src/lib/linkTimer.js`) — quindi si apre dov'era, su ogni
  versione sopra la minima. Un `fleofit://` qualunque manderebbe al login con
  l'errore «link senza sessione». Su Android passa da un intent di Chrome, che
  senza app resta sul sito senza errori.
- Una pagina web non può sapere se l'app è installata: per questo i due bottoni.
