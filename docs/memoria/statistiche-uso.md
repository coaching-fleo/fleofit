# Statistiche d'uso anonime (PostHog)

> Spec: `docs/superpowers/specs/2026-12-09-posthog-design.md` (§5 eventi, §7 privacy e Store).
> Scritto il 09/12/2026. **Stato: costruito, spento.** Dal 09/12/2026 `CHIAVE_PROGETTO` porta la chiave del
> progetto EU 391650, ma senza la riga `analisi_uso` in `funzioni_app` e con
> `ACCESSO_MISURATO` a `false` non parte niente e `posthog-js` non si scarica.

## Cosa si misura e perché è anonimo

Quali funzioni si usano e dove l'app è difficile da usare (imbuti e attrito). **Mai** un id
(nemmeno quello dell'utente), un'email, un testo scritto, un valore di salute (RPE, Come stai,
note), un URL, un uuid.

- **Un solo cancello**: `traccia(nome, proprieta, percorso?)` di `src/lib/avvioStatistiche.js`.
  Sincrono, non lancia mai. I nomi e le proprietà passano dall'**elenco chiuso** `EVENTI` di
  `src/lib/statisticheUso.js` (fuori elenco = non parte), poi di nuovo da `filtraInvio`
  (il `before_send` di PostHog, ultima porta prima della rete).
- **Eventi**: uso delle funzioni (`schermata_vista`, `workout_creato`, `ia_generata`,
  `workout_assegnato`, `timer_avviato`, `workout_completato`, `pdf_esportato`,
  `story_condivisa`, `tv_collegata`, `messaggio_inviato`, `ricerca_coach`, `modello_salvato`,
  `come_stai_risposto`, `report_aperto`, `orologio_collegato`), imbuti (`accesso`,
  `crea_workout`, `assegna`, `timer`, `completamento`; hook `src/useImbuto.js`) e attrito
  (`tocchi_ripetuti`, `errore_mostrato`, `foglio_chiuso_subito`, `indietro_subito`;
  `src/lib/attrito.js`). La `schermata` è il **modello** della rotta (`modelloRotta`), mai
  l'indirizzo. Proprietà comuni: `ruolo`, `staff`, `piattaforma`, `desktop`, `versione`.
- **Tre file, tre ruoli**: `avvioStatistiche.js` (nel chunk `index`: solo cancello e coda,
  nessun import di `posthog-js`, di `statisticheUso` né del motore — lo controlla un test),
  `motoreStatistiche.js` (pigro: opzioni di PostHog, `prepara`), `statisticheUso.js` (elenco
  e filtro). `posthog-js` si importa solo con `import()` dentro `avvioStatistiche.js`, build
  `module.slim.no-external`.
- `categoriaStatistiche.js` traduce la categoria del workout nei valori dell'elenco.

## Come resta anonimo

**Per costruzione** (le opzioni in `motoreStatistiche.js`, i filtri in `statisticheUso.js`):

- `persistence: 'memory'`: un id nuovo a ogni apertura dell'app, e `posthog.reset()` a ogni
  cambio di persona. Mai `identify`/`alias`/`group`.
- `$process_person_profile: false` è **forzato** da `filtraInvio` su ogni evento (posthog-js
  lo mette falso solo finché non c'è un identify), e `$set`/`$set_once` sono tolti: il server
  non crea profili persona.

**Osservato in jsdom** (sonda del 09/12/2026 con `posthog-js` **1.458.0**, build
`module.slim.no-external`, le nostre opzioni, rete e storage spiati):

- partono **solo** richieste a `/e/` (gli eventi): **nessuna** richiesta di configurazione
  remota (`/flags`, `/decide`, `/array/…/config`);
- **una** lettura di `document.cookie`, nessuna scrittura; **nessun** accesso a
  `localStorage` né a `sessionStorage`.
- 🔴 È jsdom, non un telefono: **prima di accendere** (checklist, passo 5) va ricontrollato
  sul dispositivo e sul web, col pannello di rete (Safari → Sviluppo per iOS, `chrome://inspect`
  per Android, DevTools per il web): solo `eu.i.posthog.com/e/`, niente cookie né storage
  scritti. Se compare altro, si ferma tutto e si torna qui.
- 🔴 La richiesta `/e/` porta comunque **IP e user agent** (è una richiesta HTTP): per questo
  nel progetto PostHog serve «Discard client IP data» (checklist, passo 2), ed è la ragione per
  cui la policy, che dice «l'IP non viene conservato», si pubblica solo dopo.
- **Quando si scarica PostHog**: solo se l'interruttore `analisi_uso` di `funzioni_app` è
  acceso per l'utente che sta usando l'app, oppure per l'imbuto `accesso` se
  `ACCESSO_MISURATO`. Interruttore spento = nessun contatto con PostHog. Con l'interruttore a
  `admin` decide il ruolo **vero** (`ruoloReale`): conta tutto lo staff, e lo staff è marcato
  `staff: true`. Prima che l'interruttore sia letto gli eventi aspettano in coda (max 50).
- `demo@fleofit.it` non conta mai. Spento nei test, nell'ambiente di prova (`VITE_DEMO`) e
  fuori da `PROD` (`sentryAcceso`).

## Cosa conta davvero (le trappole di lettura dei numeri)

- `indietro_subito`: solo navigazioni **POP** (tasto indietro / gesto), non i link.
- `tocchi_ripetuti`: tocchi `pointerup` entro 10 px, almeno 3 in 1 secondo. Si esclude un
  elemento con `data-tocchi-ok` (es. un contatore che si tocca di proposito).
- Imbuto del timer: **ignora lo sfondo** (app in background non è abbandono).
- Gli altri imbuti contano l'uscita dall'app (`appStateChange`) **solo sul nativo**: sul web
  quell'evento è `visibilitychange`, e ogni cambio di scheda sarebbe un abbandono. Lì
  bastano `pagehide` e lo smontaggio. Un esito che non è l'abbandono (RPE con «Fatto!»
  premuto) parte anche dopo un background; un salvataggio fallito toglie il «Fatto!»
  (`RpeModal`), così un'uscita dopo non conta come `salvato`.
- La **prima** `schermata_vista` di ogni apertura (e quella dopo il login) parte quando
  l'utente non è ancora noto: la rimanda `impostaUtenteStatistiche` appena lo sa, per la
  schermata di adesso, senza doppioni. Le rotte fuori misura (`/benvenuto`, `/tv`,
  `/invito/:codice`) stanno in `src/lib/fuoriMisura.js`.
- `desktop` è vero solo sul **web** (come `useDesktop`): un iPad largo nell'app non conta.
- Una `<Route>` nuova va anche in `MODELLI_ROTTE` di `statisticheUso.js`, o la sua schermata
  è «altro»: lo controlla un test che legge `App.jsx`.
- `workout_completato.con_rpe` è **sempre `true`**: non porta informazione, non leggerlo.
- `timer_avviato` parte anche alla riapertura e dal telecomando della TV.
- L'accesso con Google rientra nell'app: l'evento `entrato` si riconosce dal segno
  `pushfit_accesso_google` in **sessionStorage** (§8 di CLAUDE.md). Il segno si scrive
  **solo** con `ACCESSO_MISURATO` vero (`misuraAccesso()`): spento, niente in sessionStorage.
- `captcha_mostrato` **non** si manda.

## Modo «a secco» (solo sviluppo)

`localStorage.setItem('pushfit_statistiche_secco', '1')` in `npm run dev`: ogni evento,
**già filtrato** da `prepara` + `filtraInvio`, finisce in `console.info`
(`[statistiche a secco] <nome> {…}`) e `posthog-js` non si importa. Funziona anche con la
chiave vuota e a prescindere dall'interruttore. Il controllo è dietro `import.meta.env.DEV`
letto diretto, così Vite lo toglie dal bundle di produzione (verificato con grep sul build:
la chiave non compare in `dist/`). In produzione la chiave locale non fa niente.
Comando e risultato (09/12/2026, dopo `npm run build`):
`grep -l "statistiche a secco\|pushfit_statistiche_secco" dist/assets/*.js` → nessun file (exit 1).

## Peso sul bundle

Misurato il 09/12/2026 con `npm run build`, a lavoro finito:

- `index`: **617,76 KB** a fine lavoro (era **614,62** prima): +3,1 KB per cancello, coda e
  segnali d'attrito. Margine dal limite di 620 (`sorvegliaIndex` di `vite.config.ts`):
  **~2,2 KB**. Dopo le correzioni della revisione finale (prima `schermata_vista`,
  `fuoriMisura.js`, `misuraAccesso`) è **618,04 KB**: margine **~1,96 KB**. Il prossimo che
  aggiunge qualcosa all'avvio lo deve sapere.
- `posthog-js` sta in un chunk suo, pigro: `module.slim.no-external` **175 KB** (56,6 KB gzip),
  scaricato solo quando c'è qualcosa da mandare. In `index-*.js` la parola «posthog» non
  compare (grep).
- Il numero di §2 di CLAUDE.md **non** è aggiornato qui (lo tocca un'altra sessione): va
  riportato quando si fa il merge.

## Checklist per il committente (in ordine)

1. ✅ (09/12/2026) Progetto PostHog **EU** creato (id 391650), chiave in `CHIAVE_PROGETTO` di
   `src/lib/avvioStatistiche.js`. All'avvio: solo Product Analytics, Session Replay e AI
   observability scelti ma **spenti** (niente wizard, niente sorgenti dati collegate),
   autocapture, heatmap e web vitals spenti.
2. ✅ (09/12/2026) «Discard client IP data» acceso, trasformazione **GeoIP in pausa**,
   conservazione degli eventi **3 mesi** (scelta del committente: 1 mese non permette di
   confrontare un mese col precedente).
3. 🔴 **Solo dopo il passo 2, fatto e verificato** (la policy dice che l'IP non viene
   conservato): approvare la **bozza** della policy,
   `docs/memoria/statistiche-uso-policy-bozza.html` (IT + EN, **non pubblicata**: la
   `public/privacy-policy.html` di oggi non parla di PostHog), poi copiarla in
   `public/privacy-policy.html` togliendo il commento «BOZZA» in cima, e aggiornare la data
   «Versione del … · in vigore dal …» (l'«ultimo aggiornamento» della policy). Si pubblica con
   `git push origin app:main`, **solo su richiesta esplicita**. Non si tocca
   `src/lib/consenso.js` (la versione del consenso non cambia: le statistiche sono anonime,
   base giuridica legittimo interesse).
4. App Store Connect **e Google Play (Data safety)**, **insieme alle dichiarazioni di Sentry**: Dati di utilizzo → Interazione con
   il prodotto (app interactions), **non collegati all'identità**, nessun tracciamento.
5. Inserire la riga `analisi_uso` in `funzioni_app` a `admin` (SQL nel progetto
   `riyqtcssllupakjtoehj` — controllare l'URL prima), provare con `npm run dev` a secco e poi
   sul telefono **col pannello di rete** (vedi «Come resta anonimo»: solo `/e/`, niente
   cookie né storage scritti), quindi portarla a `tutti`:
   ```sql
   insert into public.funzioni_app (nome, stato) values ('analisi_uso', 'admin')
   on conflict (nome) do nothing;
   -- poi: update public.funzioni_app set stato = 'tutti', aggiornato_at = now() where nome = 'analisi_uso';
   ```
   (È un inserimento di dati, non una migrazione: la tabella c'è già. Ma lo schema è
   congelato, CLAUDE.md §0-bis: se si vuole una conferma esplicita, chiederla.)
6. Nella versione che esce **dopo** la pubblicazione della policy: `ACCESSO_MISURATO = true`
   (l'imbuto d'accesso parte prima del login e senza interruttore).
