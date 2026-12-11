# La TV sui browser vecchi — progetto (11/12/2026)

## Perché
Su una TV LG (browser webOS) `/tv` si è aperta tutta rotta. Il committente vuole che la
schermata TV funzioni su **qualunque** televisore con un browser: LG e Samsung vecchie, TV
Android cinesi senza marca, le prime smart TV. E sulle TV vecchie deve vedersi **tutta** la
TV (locandina, carosello, persone colorate, timer), non una versione ridotta.

La causa: Tailwind 4 e Vite 8 scrivono per Chrome 111+ (`@layer`, `oklch`, `color-mix`,
variabili CSS, JS moderno). Un browser vecchio scarta le regole dentro `@layer` (cioè tutte
le classi) e, più indietro ancora, non legge proprio il JavaScript.

## Obiettivi
- Browser recenti: la TV di oggi, **identica e non toccata**.
- Browser vecchi: la stessa TV, generata in automatico dallo stesso codice.
- Una novità della TV arriva da sola anche nella versione vecchia.

## Non obiettivi
- Riscrivere la TV a mano (scartato dal committente: «non devi rifare da capo la TV»).
- Abbassare il livello di tutta l'app: web, iOS e Android restano come sono.
- I certificati HTTPS: le TV con Android sotto la 7.1 rifiutano i certificati di oggi
  prima di caricare qualsiasi cosa. Non si risolve col codice; si tratta a parte se capita.

## Anti-obiettivi (sarebbe un fallimento anche se «funziona»)
- La TV moderna più pesante o diversa da oggi.
- Due copie della TV da tenere allineate a mano.

## Strade considerate
- **A. Seconda TV scritta a mano in ES5**: arriva ovunque, ma raddoppia il lavoro per sempre
  e le due versioni si separano. Scartata.
- **B. Solo il codice tradotto per tutti** (la modifica provata prima in `vite.config.ts`:
  target `chrome63` e plugin `senzaLayer` su tutta l'app): +22 KB all'avvio per tutti e non
  arriva sotto Chrome 63. Scartata, **da annullare**.
- **C. Scelta dal committente: un controllo all'ingresso più una versione vecchia generata**.

## Come funziona (deciso)
1. **Il controllo.** In `index.html`, prima di caricare l'app, uno script ES5 in linea
   controlla, solo sul percorso `/tv`, se il browser conosce ciò che la TV usa. Deve stare
   lì: un browser vecchio non arriverebbe a leggere il codice dell'app. Se non lo conosce,
   carica lì i file della versione vecchia (elencati in `/tv-vecchia.html`): **l'indirizzo
   resta `/tv`** (decisione del committente, 11/12/2026, dopo la prima versione che lo cambiava).
2. **La versione vecchia.** Una pagina a parte (`/tv-vecchia`) che monta lo **stesso**
   `TVDashboard`, costruita in una seconda build fatta apposta (una configurazione separata
   da `vite.config.ts`, uscita nella stessa `dist`):
   - JavaScript tradotto per i browser vecchi (`@vitejs/plugin-legacy` o equivalente), con i
     pezzi mancanti aggiunti apposta (`Promise`, `fetch`, `Map`/`Set`, `Object.assign`,
     `ResizeObserver`, ecc.);
   - CSS appiattito con PostCSS: niente `@layer`, variabili risolte nei valori, colori
     moderni in `rgb`, prefissi `-webkit-`, e il `gap` delle flexbox sostituito con i margini.
3. **Le differenze solo-vecchie** si correggono nel CSS o negli strumenti di quella build,
   mai nel codice della TV moderna.
4. **Vercel**: `/tv-vecchia` deve servire la sua pagina, non `index.html` (riscrittura in
   `vercel.json`).
5. **Si annulla** la modifica di oggi in `vite.config.ts` (`target`, `cssTarget`,
   `senzaLayer`, limite d'avvio 720 → 700) e la nota relativa in `scheda-workout.md` va
   riscritta.

## Come si verifica
Con versioni vecchie di Chromium scaricate dall'archivio ufficiale (con il permesso del
committente al momento): almeno Chromium **53** (webOS 4, 2018) e una del 2014 circa
(Android 4.4). In ciascuna: `/tv` passa a `/tv-vecchia`, si vede il codice a 4 cifre e il
QR, e un workout mandato dal telefono (ambiente demo) arriva con locandina e timer. Su un
browser moderno `/tv` resta sulla TV di oggi.

## Lasciato a chi costruisce
- Il test esatto del controllo (proposta: `CSS.supports` su `color-mix` o `@layer`, più il
  supporto ai moduli JS); va scelto in modo che nessun browser moderno finisca nella
  versione vecchia.
- Gli strumenti precisi per appiattire il CSS e quali pezzi mancanti aggiungere: si scelgono
  guardando cosa si rompe davvero nei Chromium vecchi.
- Fin dove si scende: l'obiettivo è «tutto», il limite reale è dove manca anche il
  WebSocket (Android 4.0–4.3 col browser di sistema). Va detto al committente con il dato.
