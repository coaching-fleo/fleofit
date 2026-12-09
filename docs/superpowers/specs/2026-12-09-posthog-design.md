# PostHog — statistiche d'uso anonime e attrito UX

> Spec del 09/12/2026. Decisioni del committente in sessione: «Uso delle funzioni»,
> «voglio capire se ci sono anche dei problemi a livello UX», «Sì, vai così»
> (strada anonima con percorsi e segnali di attrito; la registrazione delle sessioni
> resta fase 2, con consenso, scritta qui ma **non** da costruire).

## 1. Perché

Il committente vuole sapere due cose:

1. **Quali funzioni si usano e quanto**, da coach o da atleti, su web, iOS o Android.
2. **Dove le persone si bloccano**: in quale passaggio di un flusso si abbandona,
   dove si tocca ripetutamente qualcosa che non risponde, dove compare un errore.

Oggi non c'è nessuno strumento di analisi: c'è solo Sentry, che vede gli errori
del codice, non le persone che si perdono.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Conteggio degli usi delle funzioni principali (§5.1), divisi per ruolo, piattaforma, versione.
- Imbuti dei flussi principali (§5.2) dentro una stessa apertura dell'app.
- Segnali di attrito generici (§5.3).
- Un interruttore per spegnere tutto **senza aggiornare l'app**.

**Non-obiettivi** (in questa fase)
- Contare **persone** distinte, retention, «chi torna».
- Registrazione delle sessioni (session replay): fase 2, §9.
- Heatmap, sondaggi in-app, feature flag di PostHog (gli interruttori restano `funzioni_app`).
- A/B test.

**Anti-obiettivi** (sarebbe un fallimento anche se funzionasse)
- Un dato che identifica una persona esce dal telefono: email, nome, id utente,
  id atleta, id workout, IP, testo scritto dall'utente.
- Un dato di salute esce dal telefono: note, RPE, «Come stai», Garmin, Apple Watch,
  il titolo o il contenuto di un workout.
- L'avvio dell'app rallenta, o `index` supera il limite di 620 KB.
- PostHog che si rompe rompe l'app (deve fallire in silenzio, come Sentry).
- Eventi dall'ambiente di prova, dai test o dallo sviluppo mischiati a quelli veri.

## 3. Vincoli

- **Schema del database congelato** (CLAUDE.md §0, 0-bis): niente tabelle né
  migrazioni. Una **riga** nuova in `funzioni_app` è un dato, non uno schema (come
  le righe `team`, `centro`): la inserisce il committente dal SQL editor.
- **Un codice, tre piattaforme**: `posthog-js` funziona nella WebView di Capacitor,
  quindi un solo SDK per web, iOS e Android. Nessun plugin nativo.
- **Peso**: `index` è a ~612 KB su un limite di 620 (`sorvegliaIndex` in
  `vite.config.ts`). L'SDK va caricato **pigro**, dopo il primo fotogramma, in un
  chunk suo — esattamente come `src/lib/sentry.js`.
- **Privacy policy**: oggi dice, in italiano e in inglese, che PUSHFIT «non usa
  […] strumenti di analisi o di tracciamento». Va cambiata **prima** di accendere
  l'interruttore (§7). Anche le etichette privacy di App Store Connect e la Data
  safety del Play Store.
- **Server UE**: progetto PostHog sulla regione EU (`eu.i.posthog.com`).

## 4. Approcci considerati

| | Cosa vede | Costo privacy | Scelto |
|---|---|---|---|
| **A. Anonimo + percorsi per apertura** | usi per funzione, imbuti dentro un'apertura, segnali di attrito | nessun id di persona, niente salvato sul dispositivo → nessun consenso, solo policy | ✅ |
| B. Per persona con consenso | in più: persone distinte, retention | schermata di consenso; chi dice no sparisce, numeri parziali | no |
| C. Anonimo per tutti + per persona chi accetta | tutto | doppio lavoro, due tipi di dati | no (si può arrivarci da A senza buttare niente) |
| Session replay | il *perché* di un abbandono | dato personale anche mascherato, consenso obbligatorio, peso e batteria | fase 2 (§9) |

Scelto **A**: risponde alle due domande del committente senza chiedere niente agli utenti.

## 5. Cosa si misura

Ogni evento porta **solo** queste proprietà comuni:

| Proprietà | Valori |
|---|---|
| `ruolo` | `ospite` (solo prima dell'accesso, §5.4) · `coach` · `admin` · `atleta` (il ruolo **effettivo**: un admin che simula l'atleta conta come `atleta`) |
| `piattaforma` | `web` · `ios` · `android` (`Capacitor.getPlatform()`) |
| `desktop` | `true`/`false` (`useDesktop`) |
| `versione` | versione dell'app (quella che già legge `src/lib/aggiornamento.js`) |
| `schermata` | il **modello** della rotta, mai l'indirizzo vero: `/athletes/:id`, `/workout/:id` |

| `staff` | `true` se il ruolo **reale** (tabella `staff`) è coach o admin, anche quando simula l'atleta: così lo staff si filtra via nei grafici |

Più le proprietà dell'evento elencate sotto, **solo** con valori chiusi (categorie,
numeri piccoli, sì/no). Mai stringhe scritte dall'utente.

**Proprietà automatiche di PostHog: si tengono solo quelle ammesse** (*allowlist*,
scelta di Claude). Restano solo quelle che servono a far funzionare gli imbuti
(`distinct_id`, `$session_id`, `$lib`, `$insert_id` e simili tecniche) più `$os` e
`$os_version` grossolana (solo il numero principale). Tutto il resto (user agent,
modello del dispositivo, dimensioni dello schermo, fuso orario, lingua, URL, referrer,
`$initial_*`) si toglie: insieme farebbero un'impronta del dispositivo, e su questo
regge «anonimo, senza consenso». Il filtro lavora per elenco ammesso, non per elenco
vietato, e i suoi test verificano che una proprietà nuova sconosciuta venga tolta.

**Staff e account di prova** (scelta di Claude): lo staff si conta, marcato con
`staff: true`, anche quando simula l'atleta (lì `ruolo` è `atleta` e `staff` è
`true`), così le prove lato atleta sono possibili e si filtrano via dai grafici.
`demo@fleofit.it` (l'account dei revisori Apple) invece non si conta mai: con
quell'account `traccia` non fa niente. Con l'interruttore a `admin` decide il ruolo
**reale**, non quello dell'interfaccia, e conta anche i coach dello staff: la fase di
prova deve poter coprire timer, completamento e «Come stai».

**Fuori dalla misura** (scelta di Claude): la landing `/benvenuto`, la TV `/tv`
(non ha un account) e la pagina ponte `/invito/:codice`.

### 5.1 Uso delle funzioni

Nomi in italiano, `snake_case`. Elenco di partenza (il builder può aggiungerne
dello stesso tipo; toglierne o rinominarli dopo il lancio rompe i grafici):

| Evento | Proprietà |
|---|---|
| `schermata_vista` | — (al cambio di rotta, al posto del `$pageview` automatico) |
| `workout_creato` | `categoria` (Hyrox/Running/Gym/Custom/Event), `da` (`zero`/`ia`/`modello`/`testo_scritto`/`duplica`) |
| `ia_generata` | `categoria`, `esito` (`ok`/`errore`) |
| `workout_assegnato` | `quanti_atleti` (1, 2-5, 6+), `con_gruppo` (sì/no) |
| `timer_avviato` | `categoria` |
| `workout_completato` | `categoria`, `con_rpe`, `con_nota_vocale` (sì/no, mai il contenuto) |
| `pdf_esportato` | — |
| `story_condivisa` | — |
| `tv_collegata` | `come` (`qr`/`codice`) |
| `messaggio_inviato` | — (bacheca «Dal coach») |
| `ricerca_coach` | `esito` |
| `modello_salvato` | `categoria` |
| `come_stai_risposto` | `saltato` (sì/no) — **mai** i valori |
| `report_aperto` | `tipo` (`settimanale`/`atleta`/`analisi`) |
| `orologio_collegato` | `tipo` (`garmin`/`apple_watch`) |

### 5.2 Imbuti (percorsi dentro un'apertura)

Ogni imbuto è una serie di eventi con lo stesso nome base e la proprietà `passo`.
PostHog li lega con l'id di sessione (§6), che vive solo finché l'app è aperta.

| Imbuto | Passi |
|---|---|
| `crea_workout` | `aperto` → `primo_blocco` → `salvato` · oppure `abbandonato` (uscito senza salvare) |
| `timer` | `avviato` → `finito` · oppure `chiuso_a_meta` (con `percentuale` a decine: 10, 20…) |
| `completamento` | `aperto` → `rpe_scelto` → `salvato` · oppure `chiuso` |
| `accesso` | `aperto` → `codice_inserito` → `entrato` · oppure `errore` (con `motivo` da un elenco chiuso: `codice_non_valido`, `rete`, `captcha`, `altro`). Regole a parte: §5.4 |
| `assegna` | `foglio_aperto` → `atleti_scelti` → `assegnato` · oppure `chiuso` |

### 5.3 Segnali di attrito

| Evento | Quando |
|---|---|
| `tocchi_ripetuti` | 3+ tocchi entro 1 s nello stesso punto (il *rage click* di PostHog con il testo mascherato, oppure un rilevatore nostro: §8) |
| `errore_mostrato` | ogni `CustomAlert` di tipo `error`, con `codice` da un elenco chiuso o la `schermata`, **mai** il messaggio |
| `foglio_chiuso_subito` | un foglio/modale chiuso entro 2 s dall'apertura, con il nome del foglio |
| `indietro_subito` | uscita da una schermata entro 3 s dall'ingresso |

### 5.4 Prima dell'accesso (decisione del committente: «vai con la D»)

L'interruttore `analisi_uso` si legge solo dopo il login (la policy di `funzioni_app`
vale per `authenticated`), e aprirla ad `anon` toccherebbe lo schema congelato.
Quindi **l'imbuto `accesso` non dipende dall'interruttore**:

- Gli eventi `accesso` (e solo quelli) partono sempre, con `ruolo: 'ospite'` e lo
  stesso filtro per elenco ammesso. Sono anonimi per natura: prima del login l'app
  non sa chi sei.
- Sono **al massimo cinque** in tutto: `aperto`, `codice_inserito`, `entrato`,
  `errore` (con `motivo` chiuso) e, se serve, `captcha_mostrato`. `entrato` porta
  anche `metodo` (`email`/`apple`/`google`/`registrazione`), perché chi rientra non
  inserisce un codice: l'imbuto per chi si registra e quello per chi rientra si
  leggono separati.
- Per spegnerli serve un aggiornamento dell'app: è il prezzo accettato.
- **Guardia**: partono solo se una costante nel codice (`ACCESSO_MISURATO`, nome a
  scelta del builder) è `true`. La si mette a `true` **solo** nella versione che
  esce dopo la pubblicazione della policy (§7). Finché è `false` non parte niente.
- Il captcha (Turnstile) è nell'iframe di `verifica.html`: si misura solo l'esito
  visto dall'app (mostrato, passato, fallito), mai dentro l'iframe.

## 6. Come è fatto

Il modello è `src/lib/sentry.js`: un file gemello **`src/lib/statisticheUso.js`**
(nome: scelta del builder, purché non si confonda con `statistiche.js`, che è
un'altra cosa).

- **Quando è acceso**: solo `PROD`, mai con `VITE_DEMO=1`, mai in `MODE === 'test'`
  (stessa funzione di `sentryAcceso`) **e** solo se l'interruttore `analisi_uso` di
  `funzioni_app` è a `tutti` (o `admin` per una prova sugli account dello staff).
  Riga assente o spenta = niente, come per le altre funzioni.
- **Caricamento**: `import('posthog-js')` dopo il primo fotogramma. Gli eventi
  chiamati prima che sia pronto si tengono in una coda in memoria (massimo ~50) e
  partono dopo; se l'interruttore è spento la coda si butta.
- **Configurazione PostHog** (il senso, i nomi esatti delle opzioni li verifica il
  builder sulla versione installata):
  - `api_host` UE.
  - `persistence: 'memory'` — **niente** cookie, niente localStorage: a ogni apertura
    dell'app un id anonimo nuovo. È questo che rende l'approccio anonimo.
  - **Mai** `identify()`, `alias()`, `group()`. Niente profili persona.
  - `autocapture` spento, oppure acceso solo per il rage click con testo e attributi
    mascherati (§8).
  - `capture_pageview` spento: le schermate le manda il codice con il modello della rotta.
  - `disable_session_recording: true`, niente sondaggi, niente heatmap, niente feature flag.
  - Un filtro prima dell'invio (`before_send` o equivalente) che toglie o riscrive
    `$current_url`, `$pathname`, `$referrer`, `$referring_domain`, `$initial_*` e
    qualunque uuid trovato in qualunque proprietà. Il filtro è logica pura e ha i suoi test.
- **Lato progetto PostHog** (lo fa il committente, va nella checklist del piano):
  «Discard client IP data» acceso, GeoIP spento, conservazione dei dati la più breve
  disponibile sul piano gratuito.
- **Un solo verbo** per il resto del codice, per esempio `traccia(nome, proprieta)`,
  che accetta solo nomi dell'elenco (§5) e scarta proprietà fuori dall'elenco. Un test
  fallisce se qualcuno passa una stringa libera. Le pagine non importano mai `posthog-js`.
- **Fallire in silenzio**: ogni chiamata dentro `.catch(() => {})`; rete giù = eventi persi, va bene.
- La chiave di progetto PostHog (`phc_…`) non è un segreto (come il DSN di Sentry): sta nel codice.

## 7. Privacy, Store e documenti

Da fare **prima** di accendere `analisi_uso`, nello stesso lavoro o subito dopo:

- **`public/privacy-policy.html`** (italiano e inglese): togliere «non usa strumenti
  di analisi»; aggiungere PostHog fra i fornitori (PostHog Inc., server UE) e un
  paragrafo: statistiche d'uso anonime, quali dati (§5), nessun id, niente salvato sul
  dispositivo, a cosa servono (capire quali funzioni si usano e dove l'app è difficile).
  Base giuridica: legittimo interesse. ⚠️ **Il testo lo approva il committente**; è
  consigliabile una lettura di chi segue la privacy, perché l'esenzione dal consenso
  regge solo se davvero niente si salva o si legge sul dispositivo per seguire la persona.
- Non cambia `VERSIONE_CONSENSO` (`src/lib/consenso.js`): non è un trattamento che l'atleta accetta.
- **App Store Connect**: «Dati di utilizzo → Interazione con il prodotto», **non
  collegati all'identità**, **non** usati per tracciamento. Da fare insieme alle
  etichette di Sentry già in attesa (memoria «Sentry su App Store Connect»).
  Nessuna richiesta ATT: non c'è tracciamento fra app.
- **Play Store** Data safety: stessa dichiarazione, quando si pubblicherà.
- **`docs/memoria/`**: un file `statistiche-uso.md` e la riga nell'indice del §11 di CLAUDE.md.

## 8. Lasciato al builder

- Versione di `posthog-js` (fissata esatta, come Sentry) e quale build importare per
  pesare meno (esiste una variante senza i moduli esterni).
- Rage click: usare quello di PostHog con il testo mascherato, se il filtro può
  garantire che non escano testi, oppure un rilevatore nostro di 20 righe. Scegliere
  il secondo se c'è il minimo dubbio.
- Dove agganciare ogni evento (pagine e componenti). Gli imbuti si chiudono anche
  quando l'app va in background (`App.addListener('appStateChange')`) e alla chiusura della pagina sul web.
- Come si legge il ruolo effettivo in un punto solo.
- Il nome esatto dell'interruttore (proposta: `analisi_uso`).
- Come verificare senza mandare dati veri: un modo «a secco» che stampa in console
  gli eventi invece di spedirli, acceso a mano in sviluppo.

## 9. Fase 2 — registrazione delle sessioni (NON da costruire ora)

Per capire il *perché* di un abbandono. Solo:
- con **consenso esplicito** separato, revocabile da Impostazioni, registrato nei
  metadati dell'utente come l'attuale consenso;
- con tutti i testi e i campi mascherati, `WorkoutDetail`, note, «Come stai» e le
  schermate di Salute escluse del tutto;
- forse solo per i coach;
- dopo aver misurato peso e batteria su iOS e Android.
Richiede una spec sua.

## 10. Come si capisce che è fatto

- Con l'interruttore a `admin`, un account staff sul web, su iOS e su Android produce
  in PostHog gli eventi del §5 e nessun altro.
- Esaminando a mano 50 eventi a caso: nessuna email, nome, uuid, IP, indirizzo con id,
  testo scritto.
- `npm test` verde, con test nuovi su filtro, elenco degli eventi e «spento in demo/test».
- `index` resta sotto 620 KB; PostHog in un chunk suo.
- Con l'interruttore spento non parte nessuna richiesta verso PostHog.
- Policy pubblicata ed etichette aggiornate prima di passare l'interruttore a `tutti`.
