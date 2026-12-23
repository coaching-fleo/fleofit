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

## Cosa dice (23/12/2026, richiesta del committente) — vince sulle note più vecchie
**Il coach decide, PUSHFIT fa il lavoro intorno**: compila i calendari, avvisa, raccoglie, mette in fila.
- 🔴 **Mai la parola «segretario»** nei testi: il concetto sì, la parola no (richiesta sua).
- 🔴 **Hyrox non è in primo piano**: la base è ibrida, ma senza insistere. «Hyrox» compare solo dove lo scrive
  l'app (la categoria, le gare in calendario); i titoli del telefono finto dicono «Ibrido».
- Non promettere che l'app decide gli allenamenti: l'IA compila quello che il coach detta.
- Apertura uguale nelle due versioni («Tu alleni. / Al resto pensa PUSHFIT.»); cambiano la riga sotto, i
  bottoni, la nota e la FAQ dell'accesso.
- 🔴 **I modelli non sono tabelle uguali per tutti** (richiesta del committente, 23/12/2026: è contrario a chi vende
  schede già fatte). Mai «scrivi una volta sola», «riproponi a tutti», «assegna in blocco»: un modello è uno
  **scheletro di partenza** che si adatta a ogni atleta. Il guadagno da raccontare è il flusso più veloce: il
  coach segue più persone, e ognuna ha il suo allenamento.
- Capitolo **settimana** («Parti da un modello. Adattalo a chi alleni.»): componente `SettimanaTipo` di
  `LandingApp.jsx`, scena aperta su «Per Sara» con due sedute già adattate; si tocca una seduta per adattarla.
- Sezioni nuove: `#lp-lavoro` («Chi fa cosa», `CHI_FA_COSA`) e `#lp-tutto` («Tutte le funzioni», `FUNZIONI`).
  ⚠️ In `FUNZIONI` vanno **solo le funzioni accese per tutti**: fuori Centro, Challenge, Scarpe, «Prepara workout».
  Quando se ne accende una, si aggiunge lì.

## A chi parla
> ⚠️ Dal 10/12/2026 **dipende da `registrazione_aperta`**: questa sezione vale a interruttore
> spento (oggi in produzione); accesa, vedi «Registrazione aperta» in fondo.

Ai **coach** (corsa, palestra, ibrido), non agli atleti — decisione del committente.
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
- **Si deve vedere che è un oggetto in 3D e che si tocca** (committente, 02/11/2026; **rifatto il
  23/12/2026**: «il telefono non mi piace come si muove, è poco 3D»):
  - `LandingTelefono.jsx` è un **volume chiuso**, non più 30 lastre impilate: vetro, retro (logo e
    fotocamere in rilievo), quattro fianchi e otto spicchi per angolo, tasti. Lo spessore è `--t` in
    `Landing.css` (58 em, più di un iPhone vero apposta). Le facce hanno `backface-visibility: hidden`;
  - `illumina` (`landingLuce.js`) ricalcola a ogni fotogramma il grigio di ogni parete da due luci
    fisse: è ciò che fa sembrare vero il metallo. La seconda, da destra, serve al fianco che si vede di più;
  - **coreografia** (`POSE`): `ry` è **cumulativa**, fra due pose lontane 360° c'è un giro intero, e si
    alterna con `arco`, l'oscillazione che mostra l'altro fianco. Nei passaggi il telefono si allontana
    (`z` −240). La schermata cambia a f 0,8, cioè mentre si vede il retro. `scarto()` riporta ogni
    angolo al giro più vicino: ogni conto che «raddrizza» passa da lì, se no il telefono si srotola;
  - la posa disegnata **insegue** quella voluta con **molle** (`MOLLA_SPOSTA` senza rimbalzo,
    `MOLLA_GIRA` con un poco), a passi di 1/120 s: niente più lerp. Lo scroll veloce lo inclina
    (`spinta`), il puntatore lo fa girare anche da lontano, `.lp-alone` si muove meno e dà distanza;
  - col mouse sopra si raddrizza (× 0,35), si avvicina e si piega verso il puntatore;
  - movimento ridotto: pose piatte, nessuna rotazione. Fuori schermo il giro si ferma;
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
- ⚠️ L'app finta imita quella vera a mano: se l'app cambia aspetto, va riallineata. **Riallineata il
  23/12/2026** alla 1.3.0 (Home con «Oggi», builder con «Salva workout», tipi di blocco al centro, foglio IA,
  mese, scheda atleta, tab bar con il «+»), e con lei la sezione TV (attesa e carosello di `TVDashboardUI`).
  «Oggi» della Home e il 23 del calendario leggono gli stessi `ATLETI`: non devono contraddirsi.

### Zoom, testo che sale, indice (03/11/2026, richiesta del committente)
- **Linea del tempo**: apertura alta A, ogni capitolo `.lp-capitolo` 150vh, coda 50vh.
  `p = sc < A ? sc/A : 1 + (sc-A)/C`; capitolo `floor(p)`, frazione `f`. La posa cambia
  fra f 0,6 e 1.
- **Zoom sui dettagli**: `avvicina(f)` sale fra f 0,1 e 0,26, tiene, scende fra 0,42 e
  0,58. Il punto da ingrandire è `CAPITOLI[i].zoom` (`fx`, `fy` in frazioni dello schermo,
  `s` ingrandimento; su telefono × 0,7). Durante lo zoom le rotazioni calano del 55%.
  La traslazione è `-(f-0,5) × lato × Z × scala`: con `(Z-1)` il dettaglio restava in alto.
- **Il testo sale con lo scroll** (`--g` sul contenitore, `--corsa-testo` 240 px, 64 su
  telefono): serve a far capire che la pagina scorre. Il testo non attivo esce verso l'alto.
- **Apertura**: la posa 0 sul computer si calcola dal fondo di «Scorri», così il telefono
  sta sotto i testi e non ci passa sopra. Bottone «Scorri» → primo capitolo.
- **Su telefono** la vista misura la fascia del testo (`--fascia`) e una `mask-image` sfuma il
  telefono sopra: lo zoom non copre le scritte.
- **Indice** (`Indice`, a sinistra, fisso): `VOCI` elenca capitoli e sezioni; `posizione(id)`
  porta i capitoli all'inizio del loro spazio (+2 px) e le sezioni 72 px sotto il bordo;
  `vaiA` scorre liscio (subito con movimento ridotto). Chi aggiunge un capitolo o una sezione
  aggiunge una voce.

## La schermata da computer
> Dal 23/12/2026 l'immagine viene da `tools/video-promo/catture/desktop/builder.png`, tagliata e ridotta a
> 2160 px con `cwebp`. Il For Time che si vede è uno vecchio, a giri: alla prossima cattura usarne uno a time cap.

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
Dal 23/12/2026 il titolo è **uno solo** (`TITOLO_SEO`); la description resta doppia (su invito e aperta).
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
> ⚠️ I testi citati qui sotto (aperture, titoli) sono quelli di allora: dal 23/12/2026 vale «Cosa dice».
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

