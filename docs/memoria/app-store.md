# App Store: rifiuti, correzioni, controlli prima di un archive

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 1.3.0 inviata in revisione (22/12/2026)

- ✅ **1.3.0 (1)** inviata in revisione il **22/12/2026** (comunicato dal committente alle 15:40), codice di `58cf29c1`.
  Archivio Xcode delle 15:35, confrontato: gli asset sono identici alla copia passata ai controlli. ⏳ Esito da registrare.

- Numero scelto dal committente (21/12/2026) al posto di 1.2.10. Versione in `project.pbxproj` e `versionName`
  Android, build 1, commit `792104e4`. Pagina 1.3.0 già creata su App Store Connect.
- «Novità» e note di revisione in `DEVLOG.md` (1.3.0), con l'elenco di ciò che resta fuori e perché.
- Il revisore (demo, coach) vede partire la guida la prima volta che apre Modelli, e trova «Marco · Esempio»
  accanto ai suoi tre atleti di prova: le note lo dicono.
- Controllato in produzione il 22/12/2026: `send-reminders` v94 (21/12, 16:32) identica al codice; cron di mattina
  e sera già all'ora italiana; tabella `soglie_atleta` presente; `push_registra` assente, com'è giusto.
- ✅ `npm run ios` e controlli pre-archive di CLAUDE.md §9 passati. `tools/verifica-ipa.sh` non eseguito (nessun `.ipa` esportato).
- ⚠️ L'avvio pesa 708,9 KB, oltre i 700 (CLAUDE.md §2): da alleggerire dopo l'invio.
- ⏳ Dopo l'approvazione, non prima: `push_privato_2026-12-20.sql`, poi `tools/verifica-push-tv.sql`; `consigliata`
  1.3.0 in `public/versione.json`.
- 🔴 Prima di mettere `analisi_corsa` a `tutti`: avviso scritto a Garmin almeno 30 giorni prima (`garmin.md`).

## 1.2.9 approvata (registrato il 19/12/2026)

- ✅ **La 1.2.9 (1) è approvata**: comunicato dal committente il 19/12/2026 (rilascio automatico dopo l'approvazione).

### Invio in revisione (18/12/2026)

- **1.2.9 (1)** caricata e inviata in revisione il 18/12/2026, codice da `7d87bd5c` (`npm run ios` delle 14:47);
  versione portata a 1.2.9 in `project.pbxproj` e `versionName` Android.
- Controlli pre-archive di CLAUDE.md §9 passati. Etichette privacy di Sentry già presenti (dalla 1.2.8);
  HealthKit e Associated Domains spuntati su Identifiers.
- Note di revisione aggiornate: registrazione **aperta** (era già a `tutti` in produzione), demo = coach con
  tre atleti, novità 1.2.9 (Modelli, report del coach, Il tuo anno, TV a blocchi, ritocchi del builder).
  Challenge e Settimane restano su `admin`: il revisore non le vede.
- Rilascio automatico dopo l'approvazione. Poi: `minima` in `public/versione.json`, conteggio di chi è su
  ≤1.2.6, e solo alla fine il CAPTCHA in Supabase (`accesso.md`).
- Classificazione per età (posizione e incontri) ancora da aggiornare entro il 15/01/2027.

## 1.2.8 approvata (registrato il 14/12/2026)

- ✅ **La 1.2.8 (build 2) è approvata**: il committente l'ha comunicato il 14/12/2026 e quel
  giorno l'App Store la dava già scaricabile (ricerca dell'App Store per il bundle id: `"version":"1.2.8"`). È
  la build mandata dopo il rifiuto qui sotto, da `8698dce`: CAPTCHA Turnstile all'accesso (riga di
  prova tolta in `28922cf`), Sentry, Vista Centro, margini iPhone Duo.
- `public/versione.json` dal 14/12/2026: `consigliata` **1.2.8** (il banner, commit `1f9f32b`,
  pubblicato sul sito con `app:main` lo stesso giorno), `minima` resta **1.2.6**. Decisione del
  committente: **prima il banner, poi il blocco** (alzare `minima` a 1.2.8 fra qualche giorno).
- Da fare, in ordine (`accesso.md`, «Il CAPTCHA all'accesso»): alzare `minima`; contare su App
  Store Connect chi è ancora su ≤1.2.6 (resterà fuori dal login con email); **solo alla fine**
  accendere il CAPTCHA in Supabase e provare login, registrazione, password dimenticata e Apple su
  web, iPhone e Android. La prova del captcha su Android è rimandata al Play Store.
- Etichette privacy per Sentry su App Store Connect (Arresti anomali, Diagnostica; non collegati
  all'identità): da controllare se non già fatte.

## Rifiuto della 1.2.8 (10/12/2026): 5.1.1(iv), 2.1 widget, 2.1(b) modello di business

- **5.1.1(iv) — il messaggio prima del permesso di Salute.** Il foglio `FoglioAppleWatch` (spento)
  aveva il bottone «Collega Apple Watch» e si poteva chiudere (X, velo, maniglia, Esc). Apple vuole
  «Continua»/«Avanti» e che il messaggio porti **sempre** alla richiesta di sistema. ✅ Corretto lo
  stesso giorno: spento il foglio ha solo «Continua», nessuna uscita (`bloccato` di `useBottomSheet`);
  se la richiesta non parte lo chiude `collegaApple`. Acceso («Collegato dal…», «Scollega») si chiude
  come prima. 🔴 **Regola per sempre**: nessun messaggio nostro prima di un permesso di sistema
  (Salute, e per prudenza anche gli altri) può avere un'uscita o un bottone diverso da «Continua».
  ⚠️ Resta un messaggio che si chiude: la schermata «Collega il tuo orologio» (`CollegaOrologio`, X e
  «Più tardi»). È una scelta fra Garmin e Apple Health, non il messaggio del permesso; se Apple la
  contesta, la riga Apple Health va tolta da lì o la schermata va resa senza uscita.
- **2.1 — widget.** L'estensione `FleoTimer` è **solo** la Live Activity del timer (blocco schermo e
  Dynamic Island), nessun widget della Home: si risponde con i passi per vederla (sezione
  9-live-activity-target).
- **2.1(b) — modello di business.** Risposta: app gratuita, niente contenuti digitali a pagamento;
  il coaching si paga al coach fuori dall'app (servizio persona a persona, 3.1.3(d)), l'abbonamento
  del centro è quello della palestra fisica, pagato lì (3.1.3(e)). «Abbonamento in scadenza» del
  Centro è probabilmente ciò che ha fatto nascere la domanda. ✅ Confermato dal committente il
  10/12/2026: **i coach non pagano niente** per usare l'app (risposta 5: «No»).
- **Build 1.2.8 (2)** caricata il 10/12/2026 alle 17:17, da `8698dce` (contiene anche Vista Centro e
  margini iPhone Duo). Note di revisione aggiornate (Apple Watch «Continua», LIVE ACTIVITY, BUSINESS
  MODEL). Alle 17:22 risposta inviata ad Apple, build 2 al posto della 1 e versione **rimandata in
  revisione** («In attesa di verifica»). Il revisore usava un **iPad Air**: lì la Live
  Activity non c'è, ed è per questo che non trovava il widget.
- Classificazione per età (posizione e incontri): Apple chiede di aggiornarla **entro il 15/01/2027**.

## Il revisore dal 10/12/2026: `demo@fleofit.it` è un COACH

> ⚠️ Decisione del committente del 10/12/2026: `demo@fleofit.it` **non è più admin**. È un
> **coach semplice** con **tre atleti di prova** (`atleta1/2/3@pushfit.it`: Marco, Giulia e Luca
> Prova); l'admin nuovo è `admin@pushfit.it`. Si fa con `tools/admin-pushfit.sql` e
> `tools/atleti-demo.sql` (prima si creano a mano i quattro account in Authentication), passo a sé
> della lista d'uscita in `accesso.md` («Registrazione aperta»). In codice: `ADMIN_EMAILS` di
> `src/lib/ruoli.js` e `supabase/functions/_shared/admin.ts`.
> - **Le note di revisione su App Store Connect vanno aggiornate**: il revisore entra con
>   `demo@fleofit.it` e vede l'app di un **coach con tre atleti** (assegna un workout a uno di loro),
>   non più le schermate da admin (niente Impostazioni → Coach, niente centri, niente cestino di tutti).
> - 🔴 **Rovesciato quanto scritto più sotto** («il revisore è admin»): una funzione con la riga di
>   `funzioni_app` ad **`admin`** il revisore **non la vede più**. Ciò che deve vedere in revisione va
>   a `tutti`; ciò che non deve vedere resta `spenta` o `admin`.
> - Le esclusioni del demo nel codice (sola lettura del catalogo scarpe, niente broadcast, niente
>   `iscrivimi_staff`/`abilita_coach`) restano: valgono anche da coach.
> - Il controllo «`grep -l "demo@fleofit.it" dist/assets/*.js` DEVE stampare un file» (CLAUDE.md §9)
>   resta valido: l'email è ancora nel codice, per quelle esclusioni e per `COACH_RISERVA` di
>   `src/lib/ruoli.js` (se `staff` non risponde il demo resta **coach**, non atleta: ri-revisione M-b).
>   Accanto, dal 10/12/2026, `grep -l "admin@pushfit.it"` (ADMIN_EMAILS). `tools/verifica-ipa.sh`
>   controlla le cinque email di ADMIN_EMAILS e, a parte, il demo; il ruolo coach del revisore però
>   sta nella riga `staff`, che lo script non vede.

## 9-ter. App Store — rifiuto del 1.1.0 (2) e ri-sottomissione del 1.1.0 (3)

### Cronologia
- **22 mag 2026** — caricata `1.1.0 (2)`. **Respinta** con **2.3.1(a) Hidden features** e
  **3.2.1(viii) Financial Services**.
- **24 ago 2026** — correzioni applicate nel commit `fc81404`, caricata `1.1.0 (3)`.
- **02 set 2026** — 🔴 **respinta di nuovo, ma per un'altra cosa**: linea guida **4.8
  Login Services**, cioè Google senza un'alternativa che permetta di nascondere la
  propria email. Non è una ricaduta del 2.3.1(a). Chiuso il 03/09 con Sign in with
  Apple (§9-sexvicies), **senza togliere Google**.
- **20 set 2026** — 🔴 **respinta una terza volta, con TRE rilievi insieme** sulla
  build `1.0 (5)`: **2.5.1** (HealthKit linkato senza una funzione primaria che lo
  giustifichi), **5.1.2(i)** (le etichette privacy dichiarano *tracking* su email e
  nome, e l'app non chiede l'ATT) e **2.3.6** (l'age rating dichiara *In-App
  Controls* inesistenti). Solo il primo è codice, ed è chiuso il 21/09; gli altri
  due si correggono su App Store Connect. Tutto in §9-quatertricies.
- **21 set 2026** — ✅ **build `1.1.0 (6)` archiviata, esportata e verificata.**
  `xcodebuild archive` con `-derivedDataPath` su una cartella nuova (il *Clean
  Build Folder* fatto in modo da non toccare la DerivedData di Xcode), poi
  `-exportArchive` e `tools/verifica-ipa.sh`: **11 controlli su 11 verdi**,
  compresi i due nuovi — nessuna traccia di HealthKit e nessuna di Bluetooth,
  verificate con `otool -L` sul binario. ⚠️ Il `pbxproj` dichiarava
  `CURRENT_PROJECT_VERSION = 3` e l'ipa è uscito **6**: è la rinumerazione
  automatica descritta qui sotto, che ha funzionato per la terza volta.
  Commit `8d9a398`, 21/09/2026 alle 10:58: è il punto da cui contare le novità.
- **29 set 2026** — ✅✅ **APPROVATA.** La build in vendita è la `1.1.0 (6)`. Quello che
  è stato fatto dopo `8d9a398` (UIScene e Capacitor 8.5.2 del pomeriggio del 21/09
  compresi, e con loro la build 7, esportata ma che nei commit non risulta caricata) arriva con il prossimo
  aggiornamento: l'elenco per la scheda «Novità» è in `DEVLOG.md`, alla radice.
- **09 ott 2026** — **build per l'aggiornamento `1.2.0` archiviata ed esportata in
  locale** (`MARKETING_VERSION` 1.1.0 → **1.2.0**: la 1.1.0 è approvata, un
  aggiornamento deve portare un numero più alto). Test 1315/1315, i tre grep
  pre-archive puliti, `tools/verifica-ipa.sh` tutto verde, ipa `1.2.0 (3)` — il
  build number riparte perché la versione è nuova. ⚠️ Le etichette privacy vanno
  **integrate** per «Segnala un problema»: *Assistenza clienti* (testo e screenshot)
  e *Altri dati diagnostici* (versione, dispositivo, lingua che partono con la
  segnalazione via Resend). Si aggiunge, non si toglie niente. Testo «Novità» in
  `DEVLOG.md`.
  ⚠️ **Correzione del 14/10/2026**: quella build `1.2.0 (3)` era stata **caricata e approvata**
  — su App Store Connect la 1.2.0 risulta «Pronta per la distribuzione», in vendita. Questo
  file non l'aveva registrato, e il 14/10 un archivio nuovo è stato quasi caricato sulla 1.2.0.
  Contiene il codice fino al commit `799b119` (09/10 10:44). Prima di ogni archive si guarda
  lo **stato della versione** su App Store Connect, non solo questo file.
- **14 ott 2026** — `MARKETING_VERSION` 1.2.0 → **1.2.1**. Archiviata 1.2.1, `verifica-ipa.sh`
  tutto verde (sul primo archivio dello stesso codice, uscito 1.2.0 (4)). ⚠️ Lo script è
  **zsh**: con `bash` dà un errore di sintassi. Novità in `DEVLOG.md`, contate da `799b119`.
  ✅ **Inviata in revisione il 14/10/2026.** Su App Store Connect: versione **1.2.1** creata,
  «Novità» nella forma BREVE di `DEVLOG.md` (cinque righe: il committente non vuole il papiro).
  Note per il revisore riscritte rispetto alla 1.2.0, in quattro punti: riferimento alla 1.2.0
  approvata; «What's new» con dove trovare Gym, «Come stai oggi», gare HYROX, IA nel builder,
  «Da un'immagine» (lettura sul dispositivo, nessuna IA) e ricerca IA; una sezione nuova
  **«AI and data»** che dichiara che le funzioni IA del coach (generazione, ricerca, «Dalle
  note») mandano testo a **Groq e Google Gemini**; permessi da tre a **quattro** (fotocamera).
  Account del revisore invariati; i tre codici invito delle note (`DNCEGH89`, `O4URK2ZX`,
  `2XHDHI14`) verificati il 14/10 ancora attivi e mai usati.
  ⚠️ **Rischio noto, accettato**: la sezione «AI and data» è onesta ma può far chiedere ad
  Apple un permesso esplicito (linea guida **5.1.2(i)**, dati personali a IA di terze parti).
  Se arriva quel rilievo la risposta è già progettata: `docs/superpowers/specs/2026-10-14-consenso-privacy-design.md`,
  in stand-by finché non sono scelti nome e dominio. Nascondere l'IA nelle note sarebbe stato
  peggio: il revisore la vede comunque con l'account coach.
- **26 ott 2026** — `MARKETING_VERSION` 1.2.1 → **1.2.2**, `CURRENT_PROJECT_VERSION` → 1.
  Archiviata dal codice di `261a8e4` (il task 4 dei Modelli di blocco, a metà, era nello stash) e
  ✅ **inviata in revisione il 26/10/2026**. Prerequisiti verificati nel database lo stesso giorno:
  `demo@fleofit.it` admin in `staff`, `messaggi_coach` e `come_stai` presenti, `send-reminders`
  versione 59 (con `broadcast` e `moved`), i tre codici invito delle note attivi e mai usati.
  «Novità» brevi in `DEVLOG.md`. Note per il revisore in quattro punti: bacheca «Dal coach» (il
  demo legge ma non scrive), «Sposta» dell'atleta, For Time a time cap e incremento, più coach;
  «AI and data», permessi e codici invariati dalla 1.2.1.
  ⚠️ **Rischio noto, accettato**: il demo è admin e può togliere coach o spostare atleti dalla
  voce «Coach» di Impostazioni. Se servisse chiuderlo: solo interfaccia, o policy con un nuovo sì.
  ✅ **Approvata e rilasciata** (registrato il 28/10/2026). ⚠️ Porta l'errore della rubrica:
  chi guarda sparisce dalle liste atleti, quindi Federico (coach che si allena) non vede la sua
  scheda. Corretto il 28/10 (`escludiDallaRubrica`, `scheda-atleta.md`), arriva con la **1.2.3**.
- **30 ott 2026** — `MARKETING_VERSION` 1.2.2 → **1.2.3** (quattro posti, `App` e `FleoTimer`).
  Build **caricata su TestFlight** (non in revisione) per provare le push di Garmin: una build
  lanciata da Xcode, anche in Release, registra un token sandbox e FCM risponde
  `THIRD_PARTY_AUTH_ERROR`. Codice: `a764231` **più le modifiche non ancora salvate** di quel giorno
  (marchio Garmin, push dei complimenti, soglia `GARMIN_MINUTI_MINIMI`). Il numero di build lo
  assegna App Store Connect. `verifica-ipa.sh`: tutto verde tranne «Apple Health» nel bundle, che è
  la frase della policy «we do not read Apple Health or Health Connect» (`public/privacy-policy.html`):
  falso positivo del controllo, ma ⚠️ **da decidere prima dell'invio in revisione** (riformulare la
  frase o accettarla). Estensione `FleoTimer` 1.2.3 (1), allineata.
- **06 nov 2026** — **preparazione della 1.2.3 per la revisione**, dal codice unito con le Scarpe
  (`355be71` e seguenti). `MARKETING_VERSION` era già 1.2.3 nei quattro posti; il numero di build
  lo alza App Store Connect (c'è già la build di TestFlight del 30/10). `npm run ios` fatto, copia
  di Xcode allineata a `dist`, i tre grep obbligatori a posto, `LettoreQR.swift` nel target.
  🔒 **Le Scarpe escono spente**: si leggono da `funzioni_app` (`docs/memoria/scarpe.md`), e
  senza la tabella o con la riga a `spenta` nessuno le vede. ⚠️ **Durante la revisione la riga
  NON va messa ad `admin`**: `demo@fleofit.it` è admin, il revisore le vedrebbe (fino al 10/12/2026: ora è un coach, e `admin` gliele nasconde — sezione in testa). Prima `spenta`,
  `tutti` (o `admin`) solo dopo l'approvazione. Restano da fare a mano: decidere la frase
  «Apple Health» della policy (sopra, 30 ott), l'URL privacy `https://fleofit.vercel.app/privacy`,
  le etichette privacy di Garmin se il collegamento è aperto a tutti (`garmin.md`, passo 8).
  «Novità» in `DEVLOG.md`.
  ✅ **Stesso giorno: migrazione delle Scarpe applicata, archiviata da Xcode e caricata su App Store
  Connect** (dal codice di `55fd947`). Garmin è ancora in beta (produzione non approvata): niente
  Garmin nelle novità né nelle etichette. ✅ **Approvata** (detto dal committente l'11/11/2026).
- **11 nov 2026** — `MARKETING_VERSION` 1.2.3 → **1.2.4** (quattro posti). Test 3242/3242, `npm run ios`
  fatto, tre grep a posto. ✅ **Inviata in revisione l'11/11/2026** (archivio e invio fatti dal committente
  con Xcode/Organizer, dal codice di `3bad724`). Novità: Team, Home coach «Riepilogo» e «+» nella barra,
  notifica «Nuovo atleta», «Storico» nella barra dell'atleta, box jump, Plank/Hollow Body/L-Sit a tempo,
  segnalazione di un contenuto. Scarpe e Team escono **spente** (`funzioni_app`): ⚠️ durante la revisione
  **non vanno messe ad `admin`**. Migrazione `codici_invito_2026-11-11.sql` **non applicata**; il tempo 2
  non va applicato finché ci sono 1.2.3 e precedenti in uso. ✅ **Approvata** (detto dal committente il
  16/11/2026). Da qui Scarpe e Team si possono accendere (prima `admin`, poi `tutti`).
- **Per la 1.2.5** (la prossima): 🔗 porta l'entitlement **Associated Domains**
  (`applinks:fleofit.vercel.app` in `ios/App/App/App.entitlements`, 16/11/2026), cioè l'universal link
  del link d'invito (`docs/memoria/accesso.md`). Prima dell'archive: (1) su developer.apple.com →
  Identifiers → `it.federicoleo.fleofit` la capability *Associated Domains* dev'essere accesa (con la
  firma automatica Xcode di solito lo fa da sé; se l'archive dà un errore di profilo, è questo);
  (2) il sito su `main` deve già servire `https://fleofit.vercel.app/.well-known/apple-app-site-association`
  (JSON, `appIDs` `584SHG94SM.it.federicoleo.fleofit`, percorso `/invito/*`): se no, l'app installata non
  si apre dal link e resta la pagina ponte; (3) dopo l'installazione, provare da WhatsApp un link
  `/invito/<codice>`: deve aprire l'app sulla card dell'invito. Novità per `DEVLOG.md`: «Il link d'invito
  apre l'app, o App Store se manca».
- **26 ago 2026** — ✅ **la causa del rifiuto è chiusa e verificata dai due lati.**
  Punti 1 e 2 sul binario spedito (`tools/verifica-ipa.sh`), punto 3 provato dall'app:
  `demo@fleofit.it` **assegna un workout**. Era esattamente ciò che a maggio non
  funzionava, e che nessuno aveva provato.

> 🔴 **«1.0» e «1.1.0 (3)» sono DUE numeri diversi, e la lettera di Apple li mescola.**
> Su App Store Connect il record della versione dice **`1.0`** — è il numero metadati, quello
> che gli utenti vedranno sullo Store. Il **build** dice **`1.1.0 (3)`**, cioè
> `CFBundleShortVersionString` + `CFBundleVersion`, che vengono da `MARKETING_VERSION` e
> `CURRENT_PROJECT_VERSION` nel `pbxproj`. La lettera del 02/09/2026 scriveva «Version
> reviewed: 1.0 (3)», cioè la versione del record accanto al numero di build — e a chi legge
> solo quella sembra che il progetto dichiari la versione sbagliata. **Non è così, e
> `MARKETING_VERSION` non va riportato a 1.0**: il build precedente portava 1.1.0 e si è
> agganciato al record 1.0 senza problemi. Verificato il 09/09/2026 sul pannello.
> ⚠️ Conseguenza cosmetica da conoscere: ad approvazione avvenuta lo Store dirà **1.0** e
> Impostazioni dirà **1.1.0**, perché quella riga viene da `App.getInfo()`, cioè dal build
> (§9-duoetvicies punto 6). Si allinea dopo, scegliendo quale dei due è il numero vero.
>
> ℹ️ **Il build number del `pbxproj` NON è quello spedito, ed è normale.** Con
> `method: app-store-connect`, `manageAppVersionAndBuildNumber` vale YES per impostazione
> predefinita: Xcode alza da solo il numero oltre l'ultimo presente su App Store Connect.
> Misurato il 26/08/2026 sullo stesso archivio: `pbxproj` = 3, archivio = **2**, ipa esportato
> = **4**. È la spiegazione dell'incremento "misterioso" del 24/08, che questo documento
> attribuiva a una svista. Non serve riallineare il pbxproj a mano.

> 🔴 **AGGIORNAMENTO 24/08/2026 — la causa del rifiuto NON è stata rimossa del tutto.**
> `demo@fleofit.it` è stata aggiunta al bundle e a `send-reminders`, ma **non alle policy RLS**
> (§4-bis). Nel database il revisore non è admin: vede l'interfaccia coach completamente vuota.
> La build 1.1.0 (3) attualmente in revisione è quindi esposta a un **secondo rifiuto 2.3.1(a)**.
> Il fix è un `ALTER POLICY` additivo su 5 policy, senza rischio per la web app.

### 2.3.1(a) — causa accertata: l'account admin dato ad Apple era inerte
Il ruolo coach non viene dal DB ma da `ADMIN_EMAILS` **hardcoded nel JS compilato**; nel bundle
spedito a maggio c'erano solo le 4 email personali. Al login del revisore `isAdmin` era `false` →
o vedeva solo il lato atleta, o veniva espulso da `signOut()` a `/login?error=unauthorized`
(`App.jsx:185-223`). **Il ruolo coach in sé non è una violazione**: gli accessi per ruolo sono
leciti, devono solo essere raggiungibili.

> ⚠️ Corollario da ricordare: **che l'account esista su Supabase non significa nulla.** Può avere
> tutti i permessi del mondo sul DB ed essere comunque `isAdmin = false`. E vale anche il
> contrario: può essere `isAdmin = true` nel bundle e non poter fare niente, perché le policy
> RLS hanno una **terza** lista di admin (§4-bis). Servono tutti e tre gli allineamenti.
>
> ✅ **Verificati tutti e tre il 26/08/2026**, e non per lettura ma per prova:
> `src/App.jsx` e `_shared/admin.ts` hanno le stesse 5 email; `pg_policies` sul database vivo
> coincide riga per riga con `supabase/schema/`; le 5 email sono nell'`.ipa` esportato; e
> `demo@fleofit.it` **ha davvero assegnato un workout dall'app**.
> È il primo giro in cui il percorso del revisore è stato percorso invece che dedotto.

### 3.2.1(viii) — falso positivo su "Cash In" / "Cash Out"
46 occorrenze letterali nel bundle. Sono termini Hyrox (blocco di apertura e di chiusura), ma per
lo scanner sono movimenti di denaro; il segnale è rinforzato da `push_subscriptions` e
`invitation_codes`.
**DECISIONE DEL COMMITTENTE (24/08/2026): la terminologia NON si tocca.** Strategia scelta:
**non rinominare, disambiguare**. `block.type` resta `'Cash In'` ovunque.
⚠️ **Mai fare find&replace**: sono valori persistiti in `workouts.sections.blocks[].type` (jsonb) e,
nel legacy, chiavi `sections.cashIn`/`cashOut`; il DB è condiviso con la web app in produzione.

### Correzioni applicate (commit `fc81404`)
- `demo@fleofit.it` aggiunta a `ADMIN_EMAILS` (`src/App.jsx`) **e** alla lista gemella in
  `send-reminders/index.ts` (§9 punto 7: sono due liste).
- Nuovo `src/lib/blockHints.js` (`BLOCK_HINT`), didascalie affiancate al termine nel picker blocchi
  e nell'intestazione blocco (`CreateWorkout.jsx`), nella scheda workout e nel PDF
  (`WorkoutDetail.jsx`), e sulla TV (`TVDashboard.jsx`).
- Rimossi: `NSSpeechRecognitionUsageDescription` (funzione inesistente su iOS), `CloudSyncService`
  (codice dormiente), blocco `server`/`cleartext` da `capacitor.config.ts`, blocchi commentati
  "OPZIONE COACH DISATTIVATA" (`App.jsx`, `Login.jsx`).
- `UIRequiredDeviceCapabilities` da `armv7` ad `arm64`.
- Toggle Settings → "Anteprima come atleta"; "Modalità Bunker" → "Modalità Offline".

### Verifiche fatte sul binario spedito (24/08/2026)
Fatte **dentro `App.app` dell'archivio caricato**, non sul sorgente: `demo@fleofit.it` presente nel
bundle JS, didascalie presenti, zero occorrenze di `cloud-sync` e "Modalità Bunker", zero
`cleartext` in `capacitor.config.json`, `arm64`, bundle id `it.federicoleo.fleofit` (non il `.dev`
della configurazione Debug).

> **Controlli obbligatori prima di ogni archive.** Il primo è quello che è mancato a maggio;
> il secondo è stato aggiunto il 09/09/2026, dopo che il seme dell'ambiente di prova è
> arrivato fino a una build in preparazione senza che niente lo segnalasse (§9-quinvicies);
> il terzo il 21/09/2026, dopo il rilievo **2.5.1** (§9-quatertricies).
> ```bash
> grep -l "demo@fleofit.it" dist/assets/*.js                                  # DEVE stampare un file
> grep -l "AMBIENTE DI PROVA\|at-sara\|fleofit_demo_db" ios/App/App/public/assets/*.js   # NON deve stampare niente
> grep -rl "NSHealthUpdate\|capacitor-health" ios/App/App/*.plist ios/App/CapApp-SPM/Package.swift   # NON deve stampare niente
> ```
> 🍎 **Dal 03/12/2026 il terzo è capovolto** (Apple Watch, `apple-watch.md`): HealthKit **c'è**, in sola lettura (entitlement, `NSHealthShareUsageDescription`, link a `HealthKit.framework`), quindi non si cercano più «Apple Health» né l'entitlement. Restano vietati la **scrittura** nel codice (`toShare:` diverso da `nil`) e il vecchio plugin `capacitor-health`. ⚠️ Dal 05/12/2026 `NSHealthUpdateUsageDescription` **c'è**: senza, Apple rifiuta il caricamento (ITMS-90683, 1.2.6), anche per un'app che legge soltanto. Il controllo 10 di `verifica-ipa.sh` fa lo stesso sul binario.
> **Nota per il revisore** (campo «Note» di App Store Connect, con la versione che porta l'Apple Watch): «Impostazioni → Apple Watch → Collega. Un allenamento registrato sull'Apple Watch compare, alla riapertura di PUSHFIT, come allenamento completato con durata, distanza, calorie e battiti.» ⚠️ `funzioni_app.apple_watch` resta `admin` durante la revisione (il revisore `demo@fleofit.it` è admin — ⚠️ fino al 10/12/2026: ora è un coach, e con `admin` non la vedrebbe; sezione in testa) e passa a `tutti` dopo l'approvazione; la policy aggiornata va pubblicata (`app:main`) **prima** dell'invio.
> ⚠️ Il terzo cerca i **marcatori**, non la parola «health»: `@supabase/realtime-js`
> porta nel bundle un `primaryPassedHealthCheck` che con un grep generico fa scattare
> l'allarme a ogni build — e un controllo che grida sempre è un controllo che si smette
> di leggere. ⚠️ Ed è solo un'anticipazione: i marcatori del binario li vede davvero solo
> `otool -L` sull'`.ipa` esportato — è il controllo **10** di `tools/verifica-ipa.sh`, che dal
> 03/12/2026 (HealthKit ora c'è, in lettura) cerca l'accesso in **scrittura** e `capacitor-health`.
> ⚠️ Il secondo si fa su `ios/App/App/public`, non su `dist`: è quella la copia che Xcode
> compila, e le due divergono ogni volta che si salta `npx cap sync ios` (§2).
> Attenzione a `grep -c` su più file: stampa una riga per file (quasi tutte `:0`) ed esce con
> codice 1 quando non trova nulla — si legge come un fallimento e non lo è.

### Cosa non sta nel repo e va fatto a mano
Account `demo@fleofit.it` su Supabase Auth **con riga `athletes` pre-creata** (senza, il revisore
finisce in onboarding), dati demo perché la dashboard coach non si apra vuota, secondo account
atleta, redeploy di `send-reminders`, note per il revisore, risposta nel **Resolution Center**.

✅ **Stato al 26/08/2026** (query in `tools/verifica-revisore.sql`): l'account esiste, ha l'email
confermata e la riga `athletes`; la dashboard coach non è vuota (12 atleti, 171 workout, 180
assegnazioni).
⚠️ **Aperto**: `codici_attivi = 0`. La registrazione è chiusa per scelta, ma con zero codici un
revisore che provasse a registrarsi come atleta verrebbe espulso senza spiegazione. Generarne uno
da Impostazioni → Codici invito.
⚠️ Nota sulle verifiche: `athlete_workouts` **non ha `created_at`** e `id` è un UUID casuale,
quindi non esiste modo di ordinarla per "più recente". Per controllare che un'assegnazione sia
arrivata: contare le righe prima e dopo, oppure cercare per atleta e `completed_date`.

### Verificato non problematico
`hidden`/`unlock` sono classi Tailwind e `unlockAudio`; i file morti non vengono bundlati (Vite li
esclude); nessuna eccezione ATS; nessun codice di pagamento/IAP; `ITSAppUsesNonExemptEncryption`
già a `false`.

### Se il rifiuto su 3.2.1(viii) si ripete
**Non ricaricare una terza build in silenzio** — rispondere in Resolution Center e chiedere una
chiamata con App Review.

Documento operativo completo (reperti, note revisore, checklist):
artifact "Riammissione FLEOFIT" — https://claude.ai/code/artifact/b2b8e586-a617-4172-98dc-f06e2b34ce6a

---

## 9-quatertricies. Il rifiuto del 20/09/2026: HealthKit, ATT e il rating (21/09/2026)

Terza bocciatura della stessa versione — build **1.0 (5)** — e per la prima
volta con **tre rilievi insieme**. La cosa da sapere prima di aprire un file:
**uno solo è codice.**

| rilievo | cosa dice | dove si corregge |
|---|---|---|
| **2.5.1** | il binario contiene riferimenti a HealthKit e l'app non ha una funzione primaria che li giustifichi | **codice** |
| **5.1.2(i)** | le etichette privacy dichiarano *tracking* su Email e Nome, e l'app non chiede il permesso ATT | **App Store Connect** |
| **2.3.6** | l'age rating dichiara *In-App Controls* che nell'app non si trovano | **App Store Connect** |

⚠️ La lettera scrive «Version reviewed: 1.0 (5)»: è il **record** 1.0 con il
**build** 5, non un declassamento, e `MARKETING_VERSION` non va riportato a 1.0.
È la stessa confusione già annotata in §9-ter, alla seconda comparsa.

### 🔴 2.5.1 — Apple Health è uscito del tutto, e non è una perdita
Il rilievo è letterale, e aveva ragione. Apple Health era **un bottoncino da
11px dentro la modale RPE**: premuto, leggeva l'ultimo allenamento della
giornata da Salute e **appendeva una riga di testo alle note**
(`🍏 [Apple Health] Durata: … | Calorie: … | Battiti Medi: …`). Nient'altro
nell'app lo leggeva: non le statistiche, non il carico, non il report. Quella
riga finiva in `athlete_workouts.notes` come testo libero accanto al marcatore
`[RPE: n/10]`, e da lì non tornava mai indietro.

Cioè: il permesso più delicato che iOS conceda, chiesto per scrivere una frase.

Non è stato disattivato, è stato **rimosso da tutte e cinque le porte** da cui
HealthKit entra in un'app Capacitor. Servono tutte e cinque, perché Apple guarda
il **binario** e ne basta una aperta:
1. `src/pages/health.js` (`HealthService`) — cancellato;
2. il bottone «🍏 Apple Health» e `handleHealthSync` in `RpeModal.jsx` (con
   loro se n'è andato l'import di `mostraErrore`, che serviva solo a quello);
3. `NSHealthShareUsageDescription` e `NSHealthUpdateUsageDescription` in
   `ios/App/App/Info.plist`;
4. `com.apple.developer.healthkit` in `ios/App/App/App.entitlements`;
5. il plugin **`@capgo/capacitor-health`** — `npm uninstall`, poi
   `npx cap sync ios` riscrive `CapApp-SPM/Package.swift` da sé: **19 plugin
   → 18**.

🔴 **Il punto 5 è quello che si dimentica, ed è l'unico che da solo fa respingere
la build.** Senza codice, senza entitlement e senza chiavi d'uso, un plugin
ancora elencato in `Package.swift` **linka comunque `HealthKit.framework`** al
binario, e `otool -L` lo dichiara. Il rilievo parla di *riferimenti nel binario*,
non di codice raggiungibile: un `if (false)` non salva nessuno.
⚠️ **`Package.swift` non si modifica a mano** — porta scritto «DO NOT MODIFY —
managed by Capacitor CLI». Si toglie il pacchetto npm e si sincronizza, o la
prossima `cap sync` lo rimette.

**Cosa NON è stato toccato da QUESTO rilievo, e per buone ragioni:**
- la **fascia cardio BLE** (`src/pages/bluetooth.js`) è **Core Bluetooth**, non
  HealthKit: legge i battiti dal dispositivo in tempo reale, non dall'archivio
  Salute, quindi il 2.5.1 non la riguardava. ⚠️ È uscita **lo stesso giorno**,
  per decisione del committente e non per un rilievo: §9-quintricies;
- `LSApplicationCategoryType = public.app-category.healthcare-fitness` nel
  `pbxproj` resta: è la **categoria dello Store** di un'app di allenamento, non
  un riferimento a HealthKit. Toglierla non risponde a niente e sposta l'app
  in uno scaffale sbagliato.

**Il controllo 10 di `tools/verifica-ipa.sh`** guarda ora **quattro** tracce
sull'`.ipa` esportato — entitlement, chiavi `NSHealth*`, `otool -L` e la scritta
«Apple Health» nel bundle web — perché escono in momenti diversi e ognuna da
sola è mezza verità. È la stessa lezione del seme dell'ambiente di prova
(§9-quinvicies), che il controllo di allora lasciava passare proprio così.

### 🔴 5.1.2(i) — l'app NON traccia: a mentire sono le etichette
Il rilievo si legge male, e la lettura sbagliata costa una funzione inutile:
sembra chiedere di **aggiungere** l'App Tracking Transparency. Non è così. Apple
confronta due cose — cosa dichiari su App Store Connect e cosa fa il binario — e
qui a essere sbagliata è la **dichiarazione**: qualcuno ha spuntato
*Used for Tracking* su **Email Address** e **Name**.

«Tracking», per Apple, ha una definizione stretta: collegare i dati dell'app con
dati di **terze parti** a fini pubblicitari, oppure cederli a un **data broker**.
Verificato in questa sessione, ed è no su tutta la linea:
- **nessun SDK pubblicitario o di attribuzione** fra le dipendenze;
- **nessun IDFA**: zero occorrenze di `ASIdentifierManager` / `AdSupport` /
  `advertisingIdentifier` nei plugin nativi, e nessun
  `NSUserTrackingUsageDescription` in `Info.plist` — l'app non ha mai avuto
  nemmeno il modo di chiedere quel permesso;
- **Firebase c'è solo come `FirebaseMessaging`**, e lo dichiara il
  `Package.swift` del plugin `@capacitor-community/fcm` (un solo `.product`).
  `GoogleService-Info.plist` ha `IS_ANALYTICS_ENABLED = false` e
  `IS_ADS_ENABLED = false`.

Email e nome servono a far entrare l'atleta e a chiamarlo per nome. Sono
**Linked to You** — vero, e va dichiarato — ma **non** *Used for Tracking*.

**Il gesto**, con le diciture lette sul pannello vero il 21/09/2026 — che è **in
italiano**, mentre la guida Apple esiste solo in inglese, quindi le sue stringhe
a schermo non si trovano. Barra laterale → **Privacy dell'app** → sezione
**Tipologia di dati** → **Modifica** sulla riga del dato. Il flusso ha cinque
passi e conta l'ultimo: *«Tu o i tuoi partner di terze parti utilizzate i nomi a
scopo di monitoraggio?»* → **«No, non utilizziamo i nomi a scopo di
monitoraggio»**. 🔴 Il bottone finale si chiama **«Pubblica»**, non «Salva»: va
sulla scheda pubblica all'istante. Poi rispondere nel **Resolution Center** che
l'app non traccia su nessuna piattaforma — Apple lo chiede esplicitamente nella
seconda delle tre vie d'uscita che elenca.

**Lo stato trovato il 21/09/2026.** Nove tipologie dichiarate, tutte con utilizzo
«Funzionalità dell'app» e tutte collegate all'identità; **solo Nome e Indirizzo
email** portano «*Si utilizzano a scopo di monitoraggio*», cioè esattamente i due
della lettera e nessun altro. Le altre sette: Salute, Fitness, Informazioni
sensibili, Email o messaggi, Foto o video, Dati audio, ID utente.

🔴 **«Salute» NON si toglie, anche se HealthKit è uscito**, ed è il contrario
di quello che sembra. ⚠️ **La ragione è cambiata lo stesso giorno**: la mattina
era la **fascia cardio BLE**, che metteva `heartRate` nel payload Realtime del
timer verso la TV e la Live Coach Cam — un dato sanitario che lasciava il
dispositivo. Il pomeriggio il BLE è uscito del tutto (§9-quintricies), e
«Salute» resta per `athletes.weight`, `height` e `birth_date`, che nella
tassonomia di Apple ricadono sotto *«any other user provided health or medical
data»*. In entrambi i casi vale la stessa regola: togliere una dichiarazione è il
verso che produce un 5.1.2 per **sotto**-dichiarazione.
⚠️ «**Informazioni sensibili**» sembra invece dichiarata di troppo — per Apple
significa origine etnica, orientamento sessuale, convinzioni religiose, dati
biometrici o genetici — ma non è nel rilievo, e non si tocca mentre si risponde
a un rifiuto.

⚠️ **Aggiungere l'ATT sarebbe la correzione sbagliata**, e va detto perché è la
prima che viene in mente: chiedere un permesso che non serve a niente è a sua
volta un rilievo, e regala all'utente una schermata di sistema che non ha nessun
effetto su nessun comportamento dell'app.

### 🔴 2.3.6 — «In-App Controls» spuntato per sbaglio
Stessa forma del precedente: una casella del **nuovo age rating** dichiara che
l'app offre controlli parentali o un meccanismo di verifica dell'età. Non ne ha —
niente PIN, niente limite di tempo, niente age gate. `athletes.birth_date` serve
a scrivere «29 anni» nella scheda, non a sbarrare l'accesso a qualcosa.

**Il gesto**, in italiano: **Informazioni sull'App** → sezione **Età consigliata**
→ **Classificazioni per età dell'app** → **Modifica** → **Parte 1:
caratteristiche** → blocco **Controlli in-app**, due righe con interruttori
**NO / SÌ**: *Controlli parentali* (già su NO il 21/09) e **«Verifica
dell'età»** — che è il nome italiano di *Age Assurance*, ed era su **SÌ**. Va
messa su **NO**, poi **Avanti** fino in fondo e **Salva**.

⚠️ **Sotto, nel blocco «Capacità», altre due voci erano su SÌ e quasi certamente
sono la ragione del 16+** (17+ sui sistemi precedenti alla 26): *Accesso al web
senza limitazioni* — l'app apre solo i link Instagram/Strava del profilo — e
*Contenuti generati dagli utenti*, la cui definizione Apple richiede l'«**ampia
distribuzione**» di contenuti, mentre qui note e vocali restano fra il coach e
quel solo atleta. *Messaggistica e chat* = SÌ è invece corretto: sono le note
vocali. 🔴 **Non si cambiano nella stessa passata**: dichiarare UGC = NO su
un'app con comunicazione fra utenti è il genere di risposta che Apple guarda da
vicino (la **1.2** chiede moderazione, segnalazione e blocco a chi dichiara UGC),
e qui si sta rispondendo a un rifiuto. Il 16+ si sistema dopo l'approvazione,
quando sbagliare costa un ciclo di revisione e non una quarta bocciatura.

### ⚠️ Due cose che stanno fuori dal repository e vanno controllate
1. ✅ **La descrizione sullo Store è già pulita**, verificato sul pannello il
   21/09/2026: né la descrizione, né le parole chiave, né il testo promozionale
   citano «Apple Health» o «Salute». Andava controllato perché il 2.5.1 dice
   *«as well as any references … from the app or its metadata»*, e una descrizione
   che promette una funzione che non c'è è per giunta un **2.3.1**. Restano da
   guardare a occhio i **4 screenshot**.
2. **L'App ID su Apple Developer** ha ancora la capability *HealthKit* spuntata.
   Non basta a far respingere la build — l'entitlement lo chiede il progetto, e
   non lo chiede più — ma toglierla è l'unico modo di essere certi che non
   rientri da una rigenerazione del provisioning profile. ⚠️ Toglierla invalida i
   profili esistenti: con la firma automatica Xcode li rigenera, e serve comunque
   un **Product → Clean Build Folder**, esattamente come per Sign in with Apple
   (§9-sexvicies).

### Cosa cambia per l'atleta, e cosa succederebbe rimettendolo
Una riga in meno nella modale RPE, e nient'altro: le note già scritte che
contengono `🍏 [Apple Health] …` restano testo e continuano a leggersi ovunque.

Se un giorno quei numeri dovranno tornare, **la forma che Apple accetta non è il
bottoncino**. Il 2.5.1 chiede una funzione *primaria*: scrivere l'allenamento
**dentro** Salute a fine sessione — cioè `HKWorkout` con durata, calorie e
battiti, che è la ragione per cui esiste `NSHealthUpdateUsageDescription`, quella
che l'app dichiarava e non usava — e rileggerne i battiti per il report. È un
pezzo di prodotto, non una scorciatoia dentro una modale. Voce in BACKLOG.

---

## 9-quintricies. La fascia cardio è uscita (21/09/2026)

Decisione del committente, il giorno dopo il terzo rifiuto: *«disabilitiamo la
funzione della fascia cardio — intanto era una funzionalità in fase di test.
Facciamo contenti i revisori Apple.»* È la stessa aritmetica di HealthKit
(§9-quatertricies): una funzione in prova che costa **due permessi di sistema**
davanti a un'app con tre rifiuti alle spalle è tutto costo e nessun beneficio.

### 🔴 Rimossa, non disabilitata — e qui il motivo è più duro di quello di HealthKit
Con HealthKit un residuo era un **rilievo**. Qui è un **crash**: le chiavi
`NSBluetoothAlwaysUsageDescription` e `NSBluetoothPeripheralUsageDescription`
non ci sono più, e su iOS un accesso al Bluetooth senza la sua stringa d'uso non
dà un errore da gestire — il sistema **termina il processo**. Quindi un
`if (false)` attorno al codice BLE sarebbe la peggiore delle tre opzioni: lascia
il framework linkato *e* una mina sotto il primo ramo che qualcuno riattiva.

Le cinque porte, come per HealthKit:
1. `src/pages/bluetooth.js` (`BluetoothService`, il singleton) — cancellato;
2. i quattro chiamanti: l'interruttore e le 90 parole sul Garmin in `Settings`,
   l'icona di stato «Cardio» in `WorkoutDetail`, la pillola BPM nella testata
   della Home e nello spettatore della Live Coach Cam, il riquadro sulla TV;
3. le due chiavi `NSBluetooth*` in `Info.plist`;
4. il plugin `@capacitor-community/bluetooth-le` — `npm uninstall` più
   `npx cap sync ios`: **18 plugin → 17**;
5. il controllo **11** di `tools/verifica-ipa.sh`, che cerca le chiavi,
   `CoreBluetooth.framework` in `otool -L` e `BleClient` nel bundle web.

### 🔴 La conseguenza che non si vede: il battito non viaggia più
`heartRate` viaggiava nel payload Realtime del timer (dentro `WorkoutTimer`),
verso la TV **e** verso la Live Coach Cam. Era l'unico dato sanitario che
lasciasse il dispositivo, ed era la ragione per cui «**Salute**» doveva restare
sull'etichetta privacy la mattina dello stesso giorno (§9-quatertricies).
⚠️ **«Salute» non si toglie comunque, ma ora per un'altra ragione**: restano
`athletes.weight`, `height` e `birth_date`, che nella tassonomia di Apple
ricadono sotto *«any other user provided health or medical data»*. Togliere una
dichiarazione è il verso che produce un 5.1.2 per **sotto**-dichiarazione, e su
un'app con tre rifiuti non si scommette per guadagnare una riga in meno su una
scheda che già non mostra tracciamento.

### Cosa NON è stato toccato
Il **timer guidato**, la **Live Coach Cam** e il **cast su TV** restano interi:
perdono una pillola rossa, non una funzione. Resta anche `@capacitor/network`,
che col Bluetooth non c'entra.

### ⚠️ L'errore che ho commesso, perché è istruttivo
La prima passata su `Settings.jsx` ha tagliato per **indici** (`s.index(...)`
fino al blocco successivo) invece che per stringhe esatte, e si è portata via
anche `toggleNotifiche`, `generaCodice`, `copiaTesto` ed `eliminaCodice`, che
stavano in mezzo. Il file compilava; a cadere sono stati **tutti e venti** i test
della pagina, con un `toggleNotifiche is not defined` che non nominava niente di
BLE. ✅ In un file da 700 righe si cancella per **sostituzione esatta**, mai per
intervallo — e quando serve un intervallo, si rilegge il diff prima dei test.

### I test: da quattro a uno, e l'uno protegge l'ASSENZA
I quattro test sulla fascia cardio in `Impostazioni.test.jsx` sono diventati
**uno**, che verifica che l'interruttore, la riga «Come si collega» e le 90
parole sul Garmin **non ci siano**. ⚠️ Aspetta prima l'interruttore delle
notifiche: senza, le `queryBy` girerebbero su una pagina ancora vuota e
passerebbero anche con il cardio al suo posto (§9-sexies, ancora).
Verificato per mutazione, e **due volte**: la prima rimetteva un
`RigaInterruttore` senza `icona`, che fa crashare `Pastiglia` — cadevano tutti e
venti i test, cioè il test era rosso **per il motivo sbagliato**, che vale quanto
un verde per il motivo sbagliato. Con l'icona valida: **1 caduto su 20**.
932 test in tutto (erano 935: quattro tolti, uno aggiunto).

---

## 9-sextricies. Il ciclo di vita a UIScene (21/09/2026)

Migrazione fatta il 21/09 dopo il caricamento della build 6, e Capacitor portato
da 8.3.4 a **8.5.2** (è la versione che porta `CAPSceneDelegateProxy`).

### 🔴 LA SCADENZA È iOS 27, NON iOS 26 — e questa riga esiste per un falso allarme
Testuale da Apple, *Transitioning to the UIKit scene-based life cycle*:

> «Adopting the scene-based life cycle is required. **Beginning in iOS 27**,
> iPadOS 27, Mac Catalyst 27, tvOS 27, and visionOS 27, apps built with the
> latest SDK **must adopt** the scene-based life cycle **or they fail to
> launch**.»

E su iOS 26 il sistema scrive soltanto nel log: «UIScene lifecycle will soon be
required. Failure to adopt will result in an assert in the future.»

⚠️ **Un `EXC_BREAKPOINT` su
`__UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption` non è il
crash di produzione**: è il *runtime issue breakpoint* di Xcode, che scatta solo
col debugger attaccato. Il 21/09/2026 quella lettura ha quasi fatto ritirare
dalla revisione una build sana — la **6**, che non ha la migrazione e su iOS 26
parte normalmente.

### Le quattro porte della migrazione
1. **`SceneDelegate.swift`** (nuovo) — template di Capacitor 8.5.x, più la
   sessione audio `AVAudioSession` che prima stava in `applicationDidBecomeActive`.
   🔴 Senza quello spostamento i **beep del timer guidato** non suonerebbero col
   silenzioso inserito, e nessun errore lo direbbe.
2. **`AppDelegate.swift`** — perde i metodi di ciclo di vita e
   `application(_:open:)`. ⚠️ I deep link `fleofit://` (callback OAuth, reset
   password) e gli universal link **non passano più di lì**: arrivano a
   `scene(_:openURLContexts:)` e `scene(_:continue:)`, che li girano a
   `SceneDelegateProxy`. Le **push restano** sull'AppDelegate, perché sono
   dell'applicazione e non di una scena. Rimettere i vecchi metodi non dà errore:
   semplicemente non li chiama più nessuno, in silenzio.
3. **`Info.plist`** — `UIApplicationSceneManifest` con
   `UISceneDelegateClassName = $(PRODUCT_MODULE_NAME).SceneDelegate`. Il nome
   deve coincidere con la classe, o la scena non si aggancia.
4. **`pbxproj`** — `SceneDelegate.swift` va referenziato a mano in **quattro**
   punti (PBXFileReference, PBXBuildFile, il gruppo, la fase Sources): quel
   progetto **non usa i gruppi sincronizzati col filesystem**, quindi un file
   nuovo che non si aggiunge al target non viene compilato affatto — è la stessa
   trappola di §9-sexvicies con Sign in with Apple.

### Come si verifica, sul binario e non sul sorgente
```bash
/usr/libexec/PlistBuddy -c 'Print :UIApplicationSceneManifest' <App.app>/Info.plist
strings <App.app>/App | grep -c '3App13SceneDelegate'   # 1 = la classe c'è
```
⚠️ `nm` su una build Release **non la trova**: i simboli sono strippati e il nome
sopravvive solo nei metadati di reflection di Swift. E `strings | grep
SceneDelegate` senza il modulo dà **19 occorrenze anche su una build NON
migrata**, perché sono quelle di `CAPSceneDelegateProxy` dentro Capacitor: il
mangled `3App13SceneDelegate` è l'unico che distingue la nostra classe.

---

---

## 9-foto-ocr. Fotocamera e radice nativa nuova (12/10/2026)

Arrivati con la fase 2 di «Da un testo scritto» (docs/memoria/crea-workout.md):

- 🔴 **`NSCameraUsageDescription` è nuovo in `Info.plist`.** Senza, la webview NON
  offre «Scatta foto» nei campi `<input type="file">` (solo galleria e file):
  WebKit la toglie da sé. Con la chiave compare anche nei campi della foto
  profilo, ed è per questo che il testo nomina tutte e due le cose. Il revisore
  può chiedere a cosa serve: la risposta è nel testo stesso.
- **La radice della webview non è più `CAPBridgeViewController`** ma
  `FleoBridgeViewController` (in `LettoreTesto.swift`), che registra il plugin
  dell'app in `capacitorDidLoad`. ⚠️ `SceneDelegate` la crea per nome: se un
  aggiornamento di Capacitor rigenera il file e rimette la classe di Capacitor,
  la foto sparisce **senza errori** (il bottone non compare).
- Vision lavora sul telefono: nessun dato esce, quindi niente da dichiarare nella
  privacy dell'App Store per questa funzione.
- Verificato sul simulatore (iPhone 18 Pro, iOS 26) con una foto di prova
  aggiunta via `xcrun simctl addmedia`. Da riprovare su un iPhone vero, con una
  lavagna vera, prima del rilascio.

## 9-live-activity-target. Il secondo target: l'estensione FleoTimer (29/10/2026)
Dal 29/10/2026 il progetto ha **due target**: `App` e `FleoTimer` (estensione widget, la Live
Activity del timer, `docs/memoria/scheda-workout.md` 9-live-activity). Cosa cambia per un archive:
- 🔴 **`MARKETING_VERSION` va cambiato in QUATTRO posti, non due**: Debug e Release di `App` e di
  `FleoTimer`. App Store rifiuta un'estensione con una versione diversa dall'app.
- Firma automatica: Xcode crea da solo l'App ID `it.federicoleo.fleofit.FleoTimer` (e `.dev.` in
  Debug) al primo build sul telefono, col team `584SHG94SM`.
- `Info.plist` dell'app porta `NSSupportsLiveActivities = YES`.
- `UIBackgroundModes` porta anche `audio` (dal 29/10/2026): tiene sveglio il timer col telefono
  bloccato, che cambia passo sulla Live Activity e suona i beep. ⚠️ Rischio di revisione, linea
  guida **2.5.4** (audio in background solo per il suo scopo): la difesa è che l'app suona
  davvero, i beep del timer a ogni passo, come le app di interval timer. Se il revisore chiede,
  si risponde con questo; la sessione è accesa solo mentre un timer scorre in background.
- `tools/verifica-ipa.sh` controlla l'app, non l'estensione: guardare anche `PlugIns/FleoTimer.appex`.


## 9-camera-qr. Testo della fotocamera cambiato (30/10/2026)

`NSCameraUsageDescription` in `ios/App/App/Info.plist` ora dice: «FLEOFIT usa la fotocamera per
fotografare un workout scritto, su una lavagna o un foglio, e trasformarlo in blocchi, per la foto del
profilo e per inquadrare il codice QR della TV.» (prima nominava solo le prime due cose). Il testo
nuovo **arriva con la prossima versione sullo Store**: il revisore, se chiede a cosa serve, trova il
QR della TV nel testo. Android non chiede nessun permesso (Google Code Scanner). Dettagli:
`scheda-workout.md`, 9-tv-qr. Prima di archiviare, controllare che `LettoreQR.swift` sia fra i file del
target (quattro voci nel `pbxproj`).

### Il dominio pushfit.it negli universal link (18/11/2026)
`App.entitlements` ora ha `applinks:pushfit.it`, `applinks:www.pushfit.it` e
`applinks:fleofit.vercel.app` (per i link già mandati). Il file
`/.well-known/apple-app-site-association` è servito da tutti e tre (stesso progetto
Vercel). I domini che l'app riconosce sono in `HOST_SITO` di `src/lib/linkInvito.js`:
chi ne aggiunge uno lo mette in tutti e due i posti. 🔴 `fleofit.vercel.app` **non va
rimandato** a pushfit.it finché ci sono app con quel dominio negli entitlements: Apple
non segue i rimandi quando legge il file. Con la 1.2.5 va cambiato su App Store
Connect anche l'URL della privacy: `https://pushfit.it/privacy`.

## Screenshot dello Store (18/11/2026, 1.2.5, logo PUSHFIT)
`tools/app-store-schermate/cattura.mjs` fa 10 catture iPhone 6,3″ (1206×2622, quella che il pannello ha accettato il 18/11: la 6,9″ 1320×2868 è stata RIFIUTATA; `MISURA=69` la rifà comunque), senza alfa, in
`tools/app-store-schermate/out/` (fuori da git), dall'ambiente di prova: server `store-coach`
(5192) e `store-atleta` (5193, Sara) di `.claude/launch.json`. `VITE_DEMO_SPENTE=1` tiene spente
Scarpe e Team come nell'app inviata: **uno screenshot non deve mostrare una funzione che il revisore
non trova** (2.3.1). Le foto degli atleti finti sono foto Unsplash a licenza libera
(`tools/demo-foto/fonti.txt`); i disegni `.svg` di prima restano lì. puppeteer-core non è fra le
dipendenze: si installa in una cartella a parte e la si passa come primo argomento.
Con titolo sopra (le «intestazioni» delle linee guida Apple): `tools/app-store-schermate/intestazioni.mjs`
prende le catture e scrive `out/1206x2622-titoli/` alla stessa misura. Logo, etichetta ATLETA/COACH,
titolo con la parola chiave in giallo (`TITOLI` nello script), telefono che esce dal fondo.
Niente «Hyrox» nei titoli.
**Intestazione della pagina prodotto + risultati di ricerca** (creative asset di iOS 27): si usa
UN asset «Universal» per entrambi, 16:9 **5244×2950 PNG senza alfa**, area sicura 1402×962 a
(1921, 660) — testo e telefono solo lì, il resto è sfondo che viene tagliato (21:9 nell'intestazione,
3:2 nella ricerca). Specifiche: developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications.
`tools/app-store-schermate/universale.mjs` lo fa dalle catture 1206×2622 (`--guide` disegna l'area
sicura) e fa anche l'intestazione sola 21:9 **3840×1646** (area sicura 1646×661 a (1097, 493)). Come
Apple taglia davvero lo si vede solo con l'anteprima di App Store Connect. Scelte del committente
del 18/11, dopo una prima versione bocciata: **logo molto grande** al centro (riempie l'area sicura),
«Allenati. Migliora.», Home coach e Home atleta ai lati, **niente persone** (le foto degli atleti sullo
sfondo erano «oscene»), **niente timer**.

## Permesso del calendario (03/12/2026)

Con il «Calendario del telefono» (`docs/memoria/impostazioni.md`) l'app chiede l'accesso
**completo** al calendario: `NSCalendarsFullAccessUsageDescription` (e
`NSCalendarsUsageDescription` per iOS 16 e precedenti) in `Info.plist`, testo «PUSHFIT scrive
i tuoi allenamenti in un calendario PUSHFIT e legge solo quello.». Se il revisore chiede
perché non basta la sola scrittura: serve a ritrovare gli eventi già scritti e spostarli
quando il coach cambia un workout. Il permesso si chiede solo al tocco sulla riga
(profilo → «App e dispositivi connessi» → Calendari), mai all'avvio.

## 9-aggiornamento-obbligatorio. Blocco e banner dell'aggiornamento (06/12/2026)

> 🔴 **Corretto il 09/12/2026: il controllo NON è nella 1.2.6.** È stato scritto il 06/12 (`c89a653`),
> il giorno dopo la build della 1.2.6 (`5359458`, 05/12). La prima versione che lo ha è la **1.2.7**.
> Provato quel giorno: con `minima` 1.2.7 una 1.2.6 dello Store non si è bloccata. Quindi oggi si
> possono obbligare ad aggiornare solo le app dalla 1.2.7 in poi; chi ha la 1.2.6 o meno non vede né
> banner né blocco.

Dalla **1.2.7** l'app (solo iPhone e Android, mai il web) legge `https://pushfit.it/versione.json`
all'avvio e a ogni rientro in primo piano:

```json
{ "minima": "1.2.6", "consigliata": "1.2.6", "messaggio": "" }
```

- Sotto `minima` → schermata di **blocco** a tutto schermo, solo «Aggiorna» (nessuna X: il tasto
  indietro di Android non la chiude).
- Sotto `consigliata` → **banner** in alto con la X; chiuso, torna solo con una `consigliata` più nuova.
- `messaggio` non vuoto sostituisce il testo standard.
- Il file salvato decide subito all'avvio (il blocco non aspetta la rete), poi decide il sito.
- Il file salvato vale **solo se il sito non risponde** (rete giù, 5 s scaduti). Se il sito risponde
  con un file vuoto, sbagliato, un 404 o una pagina HTML, il file salvato **si cancella** e non
  compare niente: è così che un blocco messo per errore si spegne.
- **Per spegnere un blocco**: `"minima": "0"` (o un file vuoto) e pubblicare il sito.
- ⚠️ `messaggio` vale per blocco **e** banner: un testo pensato per il banner lo legge anche chi è bloccato.
- ⚠️ Sotto il blocco l'app vecchia **continua a girare** (coda offline, Garmin, Salute, push): il
  blocco ferma la persona, non il codice. Se un giorno serve fermare anche le scritture al
  database, va deciso a parte.
- Su iOS «Aggiorna» apre la pagina dell'App Store in un foglio Safari dentro l'app (`Browser.open`):
  da provare sul telefono.
- Le versioni **1.2.6 e precedenti** non hanno il controllo: non vedranno mai l'avviso.

**Come si usa il giorno di un aggiornamento**
1. La versione nuova (es. 1.3.0) è uscita ed è **scaricabile** sugli Store.
2. In `public/versione.json` si alza `consigliata` (banner) o `minima` (blocco).
3. Commit su `app`, poi `git push origin app:main`: il file vale solo dal sito pubblicato.

🔴 **Mai alzare `minima` prima che la versione sia scaricabile su ENTRAMBI gli Store.** Finché
`PLAY_STORE_PUBBLICATO` (`src/lib/linkInvito.js`) è `false`, su Android il blocco non ha il
bottone «Aggiorna»: alzare `minima` chiude fuori gli Android senza via d'uscita.

🔴 **La versione Android (`versionName` in `android/app/build.gradle`) va tenuta uguale a
`MARKETING_VERSION` di iOS.** Era rimasta a «1.0»: con `minima` 1.2.6 l'app Android si sarebbe
bloccata da sola. Portata a 1.2.6 il 06/12/2026.

`vercel.json` dà a `/versione.json` `Access-Control-Allow-Origin: *` (le app caricano da
`capacitor://localhost` / `https://localhost`) e `Cache-Control: no-cache`.
Codice: `src/lib/aggiornamento.js`, `src/useAggiornamento.js`, `src/components/AvvisoAggiornamento.jsx`
(montato in `App.jsx` accanto ad `AlertHost`). Spec e piano in `docs/superpowers/`.

## 1.2.7 approvata (09/12/2026)

- ✅ **La 1.2.7 (build 1) è approvata** il 09/12/2026, lo stesso giorno dell'invio. Codice da
  `37b4c29` (versione) + `a84daf6` (Novità nel DEVLOG): Medaglie, Collega orologio, Duplica
  settimana con IA, simulazione Hyrox, riscaldamento bike/pre-run; Centro e Team fuori,
  interruttori spenti.
- `public/versione.json` è ancora a 1.2.6: alzare `consigliata` (banner) e/o `minima` (blocco)
  è una decisione del committente, da prendere quando la 1.2.7 è davvero disponibile sullo Store.
- La prossima è la **1.2.8**: porta il CAPTCHA all'accesso (`accesso.md`, «Il CAPTCHA
  all'accesso»), da togliere prima la riga di prova `PROVA_CAPTCHA` dopo la prova sul telefono.

## iPhone Duo: la chiave `UIRequiresFullScreenIgnoredStartingWithVersion` (10/12/2026)
L'Info.plist ha `UIRequiresFullScreen = true`. Su iOS 27 nel Duo aperto questo metteva l'app in una cornice con le bande nere. Il 10/12/2026 il committente ha chiesto la grafica desktop sul Duo aperto (`docs/piano-web-desktop.md`, «iPhone Duo aperto = desktop»), e accanto è stata aggiunta `UIRequiresFullScreenIgnoredStartingWithVersion` = `27.0`: da iOS 27 l'app riempie lo schermo e si ridimensiona. `UIRequiresFullScreen` **resta** (le versioni prima della 27 non cambiano). Riferimento Apple: TN3192.
- Provato sul simulatore (iOS 27.2): niente più bande.
- ⚠️ Da iOS 27 l'app è ridimensionabile: ogni schermata deve reggere un cambio di larghezza mentre è aperta (Duo che si apre e si chiude). Da riprovare prima dell'archive che la porta.
