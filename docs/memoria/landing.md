# Landing `/benvenuto` (dal 02/11/2026)

Pagina pubblica, **solo web**: nessuno ci arriva dall'app nativa.

> **Dal 18/11/2026 è la pagina principale del sito** (richiesta del committente): chi apre
> `/` dal browser senza essere entrato vede la landing, senza redirect (l'indirizzo resta `/`).
> La decide `mostraLandingAllaRadice` di `src/lib/landingRadice.js`, chiamata da
> `ProtectedRoute`: solo radice **nuda** (un `?` o un `#` possono portare il ritorno del
> login o un invito, e vanno al login come prima) e **mai nell'app nativa**. Le altre pagine
> private senza sessione vanno ancora a `/login`. `/benvenuto` resta valida; il canonical
> ora è la radice. Chi è entrato, su `/`, vede la Home come sempre. Rotta in `App.jsx`,
codice in `src/pages/Landing.jsx` + `Landing.css` (classi tutte `lp-`) + `landingDati.js`.

## A chi parla
> ⚠️ Dal 10/12/2026 **dipende da `registrazione_aperta`**: questa sezione vale a interruttore
> spento (oggi in produzione); accesa, vedi «Registrazione aperta» in fondo.

Ai **coach** (Hyrox, running, palestra), non agli atleti — decisione del committente.
- Unica azione: **Accedi** (più «Schermata TV»). Nessuna richiesta d'accesso via mail:
  l'accesso è su invito.
- **Non si nomina Federico Leo** nei testi (decisione del committente).
- Niente numeri, recensioni o prezzi inventati. Non dire che c'è su Android: non è sul
  Play Store. Si dice «iPhone e browser».

## Il telefono che si muove, e si tocca
Ispirato ad aster.video: lo scroll lo muove e lo porta di capitolo in capitolo, e intanto
la persona lo **usa** (decisione del committente, 02/11/2026: gli screenshot fermi non
bastavano). `POSE.largo` e `POSE.stretto` (sotto gli 860 px) hanno **una posa in più dei
capitoli** (l'apertura): chi aggiunge un capitolo aggiunge una posa a entrambe.
- Dentro gira **un'app finta**, `src/pages/LandingApp.jsx` + `LandingApp.css` (classi
  `lm-`): Home coach, builder (apri blocco, cambia tipo, aggiungi, elimina, «Genera con IA»
  con Annulla, Assegna), calendario, atleti e scheda atleta. 🔴 **Non tocca il database né
  la rete**: stato in memoria e dati di esempio inventati. Non importare mai
  `supabaseClient` lì dentro.
- È disegnata in **pixel a 402×874** e scalata da un `ResizeObserver` sulla larghezza dello
  schermo del telefono: si scrive come una pagina normale, senza le unità `em` del telefono.
- Ogni capitolo porta l'app a una `scena` (`SCENE` in LandingApp) e mostra «cosa provare».
  Il cambio scena tocca solo dove si è (tab, foglio, blocco aperto): i blocchi modificati restano.
- **Si deve vedere che è un oggetto in 3D e che si tocca** (committente, 02/11/2026):
  - 30 lastre `lp-spessore` (≈ 72 pt: più spesso di un iPhone vero, lo ha chiesto il
    committente), tasti sui fianchi
    (`lp-tasto`, lastrine girate di 90°), riflesso sul vetro che segue la rotazione (`--luce`),
    prospettiva 1200 px (900 su telefono), rotazioni fino a 46°. Sul computer `ry` resta
    sempre negativo: con il telefono a destra, un `ry` positivo nasconde il fianco;
  - la posa disegnata **insegue** quella voluta (lerp 0,12 a ogni fotogramma) con un leggero
    ondeggiare continuo; il giro di `requestAnimationFrame` si ferma fuori schermo;
  - col mouse sopra si raddrizza (× 0,3), si avvicina e si piega verso il puntatore;
  - l'etichetta gialla «Toccalo, funziona» galleggia davanti al telefono finché nessuno lo
    tocca; dentro l'app un cerchio pulsa sul punto da provare (`QUI` in LandingApp), una
    volta per capitolo, finché la persona non tocca.
- Palco e apertura hanno `pointer-events: none`; il telefono e il testo attivo `auto`.
- 🔴 **I testi dei capitoli NON scorrono** (correzione del committente, 02/11/2026, guardando
  aster.video da telefono): stanno dentro la vista appiccicata (`.lp-testi`), impilati nella
  stessa cella, e si danno il cambio con dissolvenza e 12 px di salita. I `.lp-capitolo`
  sono solo spazio da scorrere. Così il telefono resta al suo posto e nessuna scritta ci
  passa sopra. Su telefono: dispositivo in alto, testo nella fascia sotto.
- `attivo` vale 0 finché il telefono non è salito al suo posto (`p < 0.85`): niente testo di
  capitolo sopra l'apertura.
- ⚠️ L'app finta imita quella vera a mano: se l'app cambia aspetto, va riallineata.

### Zoom, testo che sale, indice (03/11/2026, richiesta del committente)
- **Linea del tempo**: apertura alta A, ogni capitolo `.lp-capitolo` 150vh, coda 50vh.
  `p = sc < A ? sc/A : 1 + (sc-A)/C`; capitolo `floor(p)`, frazione `f`. La posa cambia
  fra f 0,6 e 1.
- **Zoom sui dettagli**: `avvicina(f)` sale fra f 0,1 e 0,26, tiene, scende fra 0,42 e
  0,58. Il punto da ingrandire è `CAPITOLI[i].zoom` (`fx`, `fy` in frazioni dello schermo,
  `s` ingrandimento; su telefono × 0,7). Durante lo zoom le rotazioni calano del 65%.
  La traslazione è `-(f-0,5) × lato × Z × scala`: con `(Z-1)` il dettaglio restava in alto.
- **Il testo sale con lo scroll** (`--g` sul contenitore, `--corsa-testo` 240 px, 64 su
  telefono): serve a far capire che la pagina scorre. Il testo non attivo esce verso l'alto.
- **Apertura**: la posa 0 sul computer si calcola dal fondo di `.lp-nota`, così il telefono
  sta sotto i testi e non ci passa sopra. Bottone «Scorri» → primo capitolo.
- **Su telefono** la vista misura la fascia del testo (`--fascia`) e una `mask-image` sfuma il
  telefono sopra: lo zoom non copre le scritte.
- **Indice** (`Indice`, a sinistra, fisso): `VOCI` elenca capitoli e sezioni; `posizione(id)`
  porta i capitoli all'inizio del loro spazio (+2 px) e le sezioni 72 px sotto il bordo;
  `vaiA` scorre liscio (subito con movimento ridotto). Chi aggiunge un capitolo o una sezione
  aggiunge una voce.

## La schermata da computer
`src/assets/landing/builder-desktop.webp` è una cattura vera dall'ambiente di prova
(`npm run demo`) fatta con `tools/landing-schermate/cattura.mjs` (puppeteer-core + Chrome
installato), convertita con `cwebp`. Tagliata in modo da **escludere** il nome del coach.
Trappole della cattura: `networkidle0` non arriva mai (si aspetta a tempo); il builder apre
un `beforeunload` che blocca il secondo `goto` (pagina nuova per ogni cattura e
`dialog.accept()`); `sips -c` taglia dal centro, si usa `clip` di puppeteer.

## SEO
`useTestaPagina` mette titolo, description, canonical, Open Graph e JSON-LD (`WebPage`,
`SoftwareApplication` **senza offers né valutazioni**, `FAQPage`) e li toglie all'uscita.
La FAQ del JSON-LD è la stessa lista `faq(aperta)` mostrata a schermo: devono coincidere.
Titolo e description sono due coppie (`seo(aperta)`): quella su invito e quella aperta.
⚠️ È una SPA: i crawler che non eseguono JavaScript vedono solo `index.html`.

## Anteprima dei link (07/12/2026)

Il link `pushfit.it` mandato su WhatsApp arrivava **senza immagine**: i meta `og:` li metteva
solo `useTestaPagina` di `Landing.jsx`, cioè JavaScript, e chi genera le anteprime (WhatsApp,
iMessage, Telegram, Facebook) legge l'HTML senza eseguirlo. Ora i tag stanno scritti in
`index.html` e valgono per **ogni** link del sito (anche `/invito/…`); la landing li ritocca
come prima. Immagine `public/anteprima.jpg`, 1200×630, ~80 KB (WhatsApp scarta le immagini
grosse): si rifà aprendo `tools/anteprima-link/anteprima.html` con Chrome headless
(`--window-size=1200,630 --screenshot`) e convertendo in JPEG con `sips`.
⚠️ Si vede solo dopo la pubblicazione su `main`. WhatsApp tiene in cache l'anteprima vecchia
dello stesso indirizzo: per provarla subito si manda `https://pushfit.it/?v=2`.

## Registrazione aperta (10/12/2026)
La proposta approvata dal committente (copia `fleofit-app-prove-onboarding`), portata in `Landing.jsx`
**dietro l'interruttore**: `useFunzione('registrazione_aperta') === true`, lo stesso controllo del login.
- **Spento, o finché non si sa** (`null`): la pagina di sempre, **identica** — per i coach, «su invito»,
  «Accedi» → `/login`, titolo «App per coach Hyrox e running», la FAQ «L'accesso è su invito…».
  Perché: in produzione la registrazione resta chiusa fino all'approvazione della 1.2.8, e una pagina che
  dice «registrati» a chi poi trova il codice obbligatorio sarebbe una promessa falsa.
- **Accesa**: la pagina parla a tutti. Apertura «Hyrox, corsa e palestra. / Allenati con un piano, non a
  caso.», un solo invito: il bottone grande **«Entra in PUSHFIT»** (`ETICHETTA_ENTRA` di
  `src/components/onboarding/testiBenvenuto.js`, **una costante**) con sotto la riga «Registrati o accedi»
  (`<Entra />`, classi `.lp-entra`, `.lp-btn-grande`, `.lp-entra-sotto`). Porta a **`/registrati`**, che
  fa sia creare l'account sia accedere: per questo «Accedi» a parte non c'è più, nemmeno in alto (lì
  `ETICHETTA_ENTRA`) né in chiusura. «Schermata TV» resta in alto. Cambiano anche SEO (titolo «Allenamenti
  Hyrox, corsa e palestra»), la FAQ «Come si accede?» e la riga del piede.
- Il telefono finto della scena resta com'è (dati di esempio): la nota sotto perde solo «su invito».
- La parte **solo demo** della proposta (`?fuori=1`, `entraDemo` in `supabaseDemo.js`) **non** è stata
  portata: era facoltativa, e serviva solo a provare la proposta senza sessione.
- Test: `src/pages/__tests__/LandingRegistrazione.test.jsx` (spenta = testi di sempre e `/login`; accesa =
  tre bottoni verso `/registrati`, titolo SEO, FAQ, piede). Ferma `requestAnimationFrame`: in jsdom il giro
  dello scroll della scena calcola un capitolo che non esiste.

## Dal sito all'app (14/12/2026)
- **Badge App Store** nella landing: il file **ufficiale** di Apple in italiano
  (`public/apple/scarica-su-app-store.svg`, da toolbox.marketingtools.apple.com, **non modificato**:
  le regole di Apple chiedono di non ridisegnarlo), sotto l'invito d'apertura, nella chiusura e
  piccolo nel piè di pagina (`BadgeAppStore` in `Landing.jsx`). Niente Google Play finché l'app non è lì.
- **Fascia «Apri / Scarica l'app»** (`src/components/InvitoApp.jsx`, regole in `src/lib/invitoApp.js`):
  solo da telefono e solo **dopo «Entra in PUSHFIT»** (decisione del committente) — mai sulla landing,
  `/tv`, `/invito`, privacy e termini. Android solo «Apri». X = 14 giorni.
- **Dal 22/12/2026 ha la forma dello Smart App Banner** (richiesta del committente, con uno screen di
  Wizz Air). In **Safari** su iPhone e iPad è quello **vero** di Apple: lo script `banner-apple` in testa a
  `index.html` mette il meta `apple-itunes-app` solo dove `mostraInvitoApp` direbbe sì (regole copiate,
  confrontate da `bannerApple.test.js`), quindi non sulla landing — il motivo per cui il 14/12 era stato scartato.
  Aspetto, testi, «Apri»/«Ottieni» e lingua li decide iOS.
- Dove quello di Apple non c'è (Chrome su iPhone, browser dentro Instagram, Android, e chi arriva dalla landing
  **senza ricaricare la pagina**: Safari legge il meta solo al caricamento) c'è `FasciaApp`, stessa forma: nel
  flusso della pagina, la spinge giù e scorre via. `window.__bannerApple` evita di averne due.
  Le pagine `min-h-screen`/`min-h-[100dvh]` si accorciano di 77px con la regola `[data-fascia-app]` di
  `index.css`: senza, «Iniziamo» finiva sotto il bordo. Chi cambia l'altezza della fascia cambia anche quella.
  Un solo bottone, «Ottieni»: App Store a chi ha già l'app mostra «Apri».
- ⚠️ Il banner di Apple si vede solo su un iPhone vero, non in navigazione privata né nel browser del Mac; chi lo chiude
  con la X lo dice a Safari, non a noi (i 14 giorni valgono solo per la nostra fascia).
- 🔴 Il banner (`app-argument`) e «Apri» di Android usano `fleofit://timer`, il link della Live Activity che l'app ignora: un `fleofit://`
  qualunque porterebbe al login con l'errore «link senza sessione».
- Spec: `docs/superpowers/specs/2026-12-14-invito-app-dal-sito-design.md`.

