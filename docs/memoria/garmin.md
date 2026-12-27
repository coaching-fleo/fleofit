# Garmin · Fase 0 (collegamento)

> Scritto il 28/10/2026. Piano: `docs/superpowers/plans/2026-10-27-garmin-fase-0-collegamento.md`,
> spec: `docs/superpowers/specs/2026-10-27-garmin-design.md`. Le Fasi 1–3 (dati, abbinamento,
> invio dei workout all'orologio) **non esistono ancora**: oggi l'atleta collega e scollega, e
> il coach vede chi è collegato. Nessun dato Garmin viene usato.

## 🟢 Stato: aperto a tutti gli atleti (18/11/2026)
- ✅ **18/11/2026**: tolto `GARMIN_ATLETI_PROVA` → ogni atleta con l'app dalla 1.2.3 può collegarsi.
  Prima: la scritta «security review» del dominio era sparita e i 403 fermi dal 17/11 alle 16:08,
  i dati arrivano di nuovo (controllato dal committente). Etichette privacy «Salute e fitness»
  pubblicate su App Store Connect. `garmin-auth`, `garmin-webhook` e `garmin-training`
  ripubblicate (nome PUSHFIT, `pushfit.it` fra le origini). ⏳ **`GARMIN_MINUTI_MINIMI` = 1
  lasciato apposta per le prove**: vale per TUTTI, un'attività da 1 minuto completa un
  workout. Da togliere (`secrets unset GARMIN_MINUTI_MINIMI`) quando il committente ha finito.

## Prima: attivo in prova (28/10/2026)
- 🔄 **17/11/2026: Garmin ha cambiato il programma** (pagine del developer portal datate 06/10/2026).
  Non c'è più una «richiesta di produzione»: c'è **Starter Access** (gratis, fino a **1.000** utenti
  collegati, solo push, **niente storico**, nessun supporto, app marcata «unverified») ed
  **Enterprise Access** (a pagamento: onboarding da 1.000 $, canone mensile, contratto commerciale,
  storico, utenti illimitati, supporto). FAQ: con Starter si può «lanciare subito»; quando l'app
  cresce Garmin la mette «under review» e può limitare i nuovi collegamenti finché non ha
  controllato sito pubblico, privacy policy pubblicata e requisiti. FLEOFIT è Starter: in *API
  Configuration* tutte le API risultano «Approved». ✅ **Decisione del committente (17/11/2026): si resta
  su Starter**, Enterprise non si chiede (sotto i 1.000 atleti non serve; si rinuncia allo storico
  del primo collegamento). Non riproporlo, a meno che serva lo storico o si avvicini il tetto. ⚠️ Nello stesso giorno *Endpoint Configuration*
  mostra su ogni riga accesa «The domain riyqtcssllupakjtoehj.supabase.co is currently in security
  review», e la Partner Verification rilanciata dà Coverage rossa (7 domini senza dati in 24 ore)
  e Active User 0 su 2. «Niente storico» in Starter: il recupero dei 30 giorni potrebbe non arrivare.
  🔴 **Dati fermi dal 13/11/2026**: l'ultima riga di `garmin_giornate` è delle 00:28 UTC del 13/11.
  Il 17/11 alle 15:00 il test HTTP mostra 7 push (WELLNESS_DAILY, WELLNESS_SLEEP, HRV) finite in
  **403**, ma il webhook risponde sempre 200, anche con un token sbagliato (provato con `curl`
  lo stesso giorno: 200). Il 403 quindi nasce prima della funzione: con ogni probabilità
  è la «security review» del dominio da parte di Garmin, oppure Cloudflare davanti a Supabase.
  Lato codice non c'è niente da correggere. Da ricontrollare quando la scritta della review sparisce.
- ⏳ **`GARMIN_MINUTI_MINIMI` (30/10/2026), solo per le prove**: secret di Supabase che abbassa i
  10 minuti sotto cui un'attività non completa mai un workout (`minutiMinimi` di
  `_shared/abbinaGarmin.ts`, letto da `garmin-webhook/attivita.ts`). Intero da 1 a 60; assente o
  sbagliato = 10. 🔴 **Da cancellare prima della produzione**, insieme a `GARMIN_ATLETI_PROVA`.
- ✅ **Partner Verification tutta verde il 30/10/2026** (Endpoint Setup, Endpoint Coverage, Active
  User, HTTP), con il secondo atleta di prova `fleofit@proton.me` (account Garmin senza orologio,
  un'attività inserita a mano). Prossimo passo: la mail di richiesta di produzione a
  `connect-support@developer.garmin.com`, che manda il committente.
- ✅ **Linee guida di marchio Garmin applicate il 30/10/2026** (*API Brand Guidelines*, V 6.30.2025:
  `developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf`). Le regole:
  ogni vista con dati dell'orologio dice **«Garmin [modello]»** (solo «Garmin» se il modello non
  c'è) **accanto al titolo**, mai in un tooltip o in una nota in fondo; i dati **derivati** (medie,
  segnali) dicono che vengono da Garmin; export e immagini condivise la ripetono; il collegamento si
  mostra col **nome intero «Garmin Connect» e la tile ufficiale** (non ritoccata; ⚠️ **nessuna misura minima**:
  il «≥ 88px» scritto qui fino al 06/12/2026 era un errore, verificato sul PDF quel giorno — gli 88px del
  `FoglioGarmin` sono una nostra scelta). ⚠️ 23/12/2026: il PDF non la dà, ma la pagina
  *brand-guidelines/connect* sì, **88px** per badge e tile: gli 88px vanno tenuti. Il logo
  non è obbligatorio; se si usa, mai animato, mai in avatar o badge, mai dove non ci sono dati
  Garmin. Garmin può controllare e sospendere l'accesso. Dove sta nel codice:
  `fonteGarmin` di `attivitaGarmin.js` (il titolo della card «Da Garmin», le voci del calendario, il
  foglio dell'attività), `Garmin · …` in testa alle voci di recupero di `cosaGuardare` (in testa
  perché la riga si tronca), «Durata misurata da Garmin …» nel recap (`fonte` sulla cella di
  `celleStoria`), `TILE_GARMIN_CONNECT` di `garmin.js` nel `FoglioGarmin` (⚠️ dal 09/11/2026 una **copia identica**
  in `public/garmin/garmin-connect-tile.png`, il file `gc-app-tile_@240.png` di `static.garmincdn.com` senza
  ritocchi: l'indirizzo dinamico di Garmin mandava a Garmin l'IP dell'atleta prima di ogni consenso. Se Garmin
  cambia la tile va sostituita a mano; da verificare sul PDF delle linee guida che la copia sia ammessa). La story Instagram **non** usa dati Garmin: se un giorno li
  usa, la scritta va nell'immagine. ⚠️ Testi o screenshot di App Store che citano Garmin: badge
  ufficiale (kit `Garmin-Connect-Branding-Assets.zip`, pagina *brand-guidelines/connect*).
  ✅ **22/12/2026, i due punti che mancavano**: la carta «Recupero» della Home atleta («da Garmin», `fonte` di
  `trioGarmin` → `CardTrio`) e l'analisi della corsa nel Report («Dati da Garmin Forerunner 265 e Apple Watch»,
  `fontiCorse` di `analisiCorsaDb.js` → `FonteCorse`; nella lista di squadra solo le marche). Una vista nuova con
  numeri dell'orologio, anche calcolati, nasce con la fonte accanto al titolo.
- **Il contratto che vale è quello del portale** (*Program Docs* → *Garmin Connect Developer Program Agreement*,
  FRM-0952 Rev. H, Garmin International), letto il 22/12/2026. ⚠️ In rete gira una copia vecchia di Garmin Cina
  (Rev. B) con regole diverse: non usarla. Il testo è riservato: qui solo il senso.
  - **Abbonamento**: il divieto riguarda il guadagno dal *fornire l'API* ad altri, non il far pagare la propria app.
    Nessuna clausola trovata vieta un abbonamento o chiede un permesso per farlo (lettura nostra, non un parere legale).
  - **Schermate nuove con dati Garmin** (6.6): avviso scritto almeno 30 giorni prima a
    `connect-support@developer.garmin.com`, con esempi. Vale per l'analisi della corsa.
  - **Fornitori** che trattano i dati (hosting compreso): vanno dichiarati a Garmin.
  - **IA** (15.10–15.11): dati Garmin mai per addestrare o valutare modelli; se un'IA li elabora servono
    consenso esplicito e una voce nella privacy policy. Rileggere le due clausole prima di farlo.
- ✅ **Fase 2 (Recupero) attiva in prova dal 29/10/2026**: sonno, HRV e giornata dell'orologio in
  `garmin_giornate`, tre segnali per il coach in «Da guardare», card «Recupero» nella scheda atleta
  e nel profilo. Prima prova: arrivata la giornata di oggi (`dailies`), card visibile. ⚠️ Sonno, HRV
  e lo storico di 30 giorni non ancora visti arrivare. ⚠️ **Trappola del portale**: le righe
  *HEALTH* erano senza indirizzo e senza «enabled» (si erano accese solo le *ACTIVITY*); senza di
  loro Garmin non manda niente e il webhook non lo sa. Sezione «Fase 2 · Recupero» in fondo.
- ✅ **Fase 1 (Attività dall'orologio) attiva in prova dal 29/10/2026**: endpoint *ACTIVITY* nel
  portale, `garmin-webhook`, `garmin-auth` e `send-reminders` pubblicate. Provata dal committente con
  l'atleta di prova: una corsa da 1 minuto dall'orologio salvata e **non** abbinata (sotto i 10
  minuti, giusto); una corsa da 31 minuti inserita a mano su Connect arrivata in 37 s, abbinata
  `auto`, workout completato, card «Da Garmin» nella scheda, le due righe in `notifications`
  («· da Garmin» al coach, «Registrato da Garmin» all'atleta). La push sul telefono non era ancora
  arrivata, con l'app compilata da Xcode: da riguardare (consegna, non server).
  ⚠️ **Un'attività cancellata su Connect resta da noi** (il webhook non gestisce le cancellazioni).
  Sezione «Fase 1 · Attività» più sotto.
- ✅ **Fase 3 (Corsa all'orologio) attiva in prova dal 28/10/2026**: `garmin-training` e
  `garmin-auth` pubblicate, `garmin_fase3_2026-10-28.sql` **applicato dal committente** (prima del
  SQL i due trigger erano `D` e la colonna `firma` mancava: la corsa assegnata non partiva).
  **Prima corsa arrivata sul Garmin del committente** con l'atleta di prova, spegnendo e
  riaccendendo l'interruttore. ✅ Provati dal committente il 28/10, tutti a posto: cambio di
  ritmo, spostamento del giorno, assegnazione tolta, «assegna e sposta subito». `net._http_response` al 28/10: le ultime cinque
  chiamate dei trigger tutte `200`, nessun timeout (la risposta subito con `waitUntil` funziona).
  Sezione «Fase 3 · Corsa all'orologio» in fondo.
- ✅ La migrazione è **applicata il 28/10/2026** (sì esplicito in sessione, CLAUDE.md §0-bis):
  4 policy, 3 trigger (`garmin_atleta_eliminato` attivo, gli altri due spenti) e il segreto del
  Vault controllati con le query in fondo al file.
- Le Edge Function le ha pubblicate il committente; Claude non esegue comandi `supabase` sul
  progetto remoto.
- Si collega **solo** l'atleta di `GARMIN_ATLETI_PROVA`; gli altri atleti con una build che contiene
  questo codice vedono la riga «Dispositivi» con «Garmin in arrivo».
- ✅ **Passo 0 fatto il 28/10/2026** nel portale (`apis.garmin.com/tools`, app «FLEOFIT» creata
  lo stesso giorno, prodotto Starter, API Health + Activity + Training): i **cinque URL** e i
  parametri dell'autorizzazione (PKCE S256) coincidono; `user/id` risponde `{ userId }`.
  🔴 **Trovato un errore**: `user/permissions` risponde con un **oggetto** `{ userId, permissions }`,
  non con una lista — il codice avrebbe letto sempre zero permessi. Corretto con
  `permessiDaRisposta` (test in `garminServer.test.js`).
- ✅ **Primo collegamento vero riuscito il 28/10/2026** (atleta di prova, da `localhost:5173`):
  `stato_garmin` torna `attivo` con i tre permessi `ACTIVITY_EXPORT`, `HEALTH_EXPORT`,
  `WORKOUT_IMPORT` — quindi lo scambio del codice, `access_token`, `user/id` e la correzione dei
  permessi funzionano. L'atleta che legge `garmin_collegamenti` direttamente riceve 403 (42501),
  come voluto. Durante l'autorizzazione Garmin mostra **«unverified app»**: è normale finché
  l'app non ha l'approvazione di produzione (passo 7).
- ✅ **Revoca da Garmin Connect riuscita il 28/10/2026**, al secondo tentativo (il primo era
  fallito per la query tolta, vedi «Limiti»): log «1 revoche, 0 cambi di permessi», atleta
  scollegato e dati cancellati. Il campo `deregistrations[].userId` è quindi giusto.
  ⚠️ Non ancora visti all'opera: il **rinnovo** del token (`refresh_token`, `expires_in`) e la
  notifica **`userPermissionsChange`** (si prova togliendo un permesso da Garmin Connect).
- ⚠️ **Restano da vedere alla prima prova vera** (il portale non li documenta): i nomi dei campi
  della risposta dei token (`access_token`, `refresh_token`, `expires_in`,
  `refresh_token_expires_in`, segnati `⚠️ DA VERIFICARE` in `garmin.ts`) e quelli delle notifiche
  `deregistrations` / `userPermissionsChange` del webhook (in `garminRegole.ts`). Se il collegamento
  fallisce con «risposta senza access token», o una revoca da Garmin Connect non scollega
  l'atleta, si guarda qui per primo.
- ✅ **Passi 1–3 fatti il 28/10/2026** dal committente: secret e Vault, deploy di `garmin-auth` e
  `garmin-webhook` (rispondono 302 e 200), webhook di Deregistrations e User Permissions Change nel
  portale. `GARMIN_ATLETI_PROVA` = l'atleta di prova `015215b7-f93f-4bc0-a0d5-9e5db6c0c3f8`
  (account dedicato, non staff): da togliere quando Garmin approva.
- Nel portale, «Endpoint Configuration» (gli indirizzi delle notifiche) **non si compila ora**:
  è il passo 3, dopo il deploy.
- Il codice funziona anche prima della migrazione: senza `stato_garmin` (`PGRST202`) la riga
  Garmin non compare, senza errori.

## Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Quattro tabelle (`garmin_collegamenti`, `garmin_attivita`, `garmin_giornate`, `garmin_invii`), funzione `stato_garmin(atleta)`, funzione `garmin_avvisa()` (`pg_net` + segreto Vault `garmin_interno`), trigger `garmin_atleta_eliminato` **attivo**, i due trigger della Fase 3 creati e **disattivati** | `supabase/schema/garmin_2026-10-27.sql` |
| Regole pure (niente Deno né rete), provate da Vitest | `supabase/functions/_shared/garminRegole.ts`, `src/lib/__tests__/garminServer.test.js` |
| HTTP verso Garmin, `accessValido`, `scollegaAtleta` | `supabase/functions/_shared/garmin.ts` |
| OAuth 2.0 + PKCE tutto lato server (inizia → Garmin → callback → ritorno all'app) | `supabase/functions/garmin-auth/index.ts` |
| Revoche e cambi di permessi che arrivano da Garmin | `supabase/functions/garmin-webhook/index.ts` |
| Entrambe senza JWT (le chiama Garmin o il database) | `supabase/config.toml`, `verify_jwt = false` |
| Lato app: client, foglio del consenso, riga «Dispositivi» (solo atleta vero), ritorno dal collegamento, «Garmin dal …» per lo staff | `src/lib/garmin.js`, `src/components/FoglioGarmin.jsx`, `Settings.jsx`, `App.jsx` (`DeeplinkHandler`), `AthleteDetail.jsx` |
| Backup notturno: le tre tabelle dei dati, **non** `garmin_collegamenti` | `.github/workflows/db-backup.yml` |

I token stanno cifrati (AES-GCM) in `garmin_collegamenti`, tabella con RLS attiva e **nessuna
policy**: l'app non li vede mai, legge solo `stato_garmin`.

## Deviazioni dalla spec (decise scrivendo il piano)
1. **Il backfill dei 30 giorni non parte in Fase 0**: i dati non avrebbero dove finire. Lo
   chiedono le Fasi 1 e 2, anche per chi si è collegato prima.
2. **L'interruttore «Manda i workout all'orologio» non c'è ancora**: la colonna `invia_workout`
   nasce ora, l'interruttore compare con la Fase 3 (oggi non farebbe niente). ⚠️ La policy
   però già lo nomina: vale dalla Fase 3.
3. **I webhook di database usano `net.http_post` con un token letto dal Vault**, non la service
   role scritta nel trigger (stesso problema di `cron.job`, `database.md`). I trigger della
   Fase 3 nascono **disattivati**.

## Trappole
- 🔴 **Il ramo `fleofit://garmin` di `DeeplinkHandler` va PRIMA del ramo login.** Senza token
  nell'hash, ogni `fleofit://` portava a `/login` con un errore: il ritorno da Garmin deve
  arrivare in Impostazioni.
- 🔴 **Il deep link si riconosce sulla stringa grezza, non su `URL.hostname`**: le WebView
  Android vecchie lo leggono con hostname vuoto.
- 🔴 **I metadati dell'utente si rileggono prima di riscriverli**: il consenso Garmin sta
  accanto agli altri; riscrivere da una copia vecchia cancella quelli messi nel frattempo.
- 🔴 **`pkce_*` si svuotano con un update condizionato PRIMA dello scambio del codice**: lo
  `state` è monouso. Un doppio tocco o un link riaperto dalla cronologia dà `motivo=scaduto` e
  non scambia il codice due volte.
- 🔴 **I token non vanno mai nel backup**: `garmin_collegamenti` non è in `TABLES`, e il
  backup finisce in un artifact.
- ⚠️ **Lo stesso account Garmin su due atleti** (genitore e figlio): il secondo riceve
  `esito=errore&motivo=altro_account`, senza rubare il collegamento al primo.
- ⚠️ **Garmin non risponde allo scollegamento**: i dati locali si cancellano lo stesso, perché
  la promessa della policy è nostra (`pianoScollegamento`).
- ⚠️ **Lo stato Garmin nella scheda atleta è legato all'id dell'atleta**: senza, cambiando
  scheda restava per un attimo la scritta dell'atleta di prima.
- ⚠️ **Prima della migrazione** `stato_garmin` non esiste: niente errori né riga rotta.

## Secret
`GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET`, `GARMIN_WEBHOOK_TOKEN`, `GARMIN_INTERNO_TOKEN`,
`GARMIN_TOKEN_KEY` (**base64 standard di 32 byte**, per AES-GCM), `GARMIN_ATLETI_PROVA` (id
degli atleti che possono collegarsi prima dell'approvazione di Garmin, separati da virgola;
**vuoto = tutti**, gli altri ricevono 403 `non_ancora` → «Garmin in arrivo») e, facoltativo,
`GARMIN_ORIGINI_EXTRA` (origini web ammesse oltre a `https://fleofit.vercel.app` e
`http://localhost:5173`, separate da virgola). Solo nei secret di Supabase e nel Vault, mai nel
bundle. Il ritorno nativo è `fleofit://garmin`.

## Passi del committente, in ordine
> Riscritti il 28/10/2026 dopo la revisione dell'intero ramo. L'ordine conta: **il SQL è
> l'interruttore** e viene quasi in fondo.

0. ✅ **Verifica nel portale fatta il 28/10/2026** (vedi «Stato»): restano solo i campi dei token
   e del webhook, da guardare alla prima prova.
1. **Segreto del Vault e secret delle Edge Function.**
   - Vault: `select vault.create_secret('<GARMIN_INTERNO_TOKEN>', 'garmin_interno');` (stesso
     valore del secret `GARMIN_INTERNO_TOKEN`, mai scritto in un file).
   - Secret delle Edge Function: `GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET`,
     `GARMIN_WEBHOOK_TOKEN`, `GARMIN_INTERNO_TOKEN`, `GARMIN_TOKEN_KEY` e
     **`GARMIN_ATLETI_PROVA` = l'id (UUID) dell'atleta di prova** (più di uno: separati da
     virgola). Facoltativo: `GARMIN_ORIGINI_EXTRA`.
2. **Pubblicare le funzioni**: `garmin-auth` e `garmin-webhook`.
3. **Portale Garmin**: redirect URI (la funzione `garmin-auth`) e indirizzo del webhook per
   deregistrazioni e cambi di permessi.
4. **Pubblicare la policy** con `git push origin app:main` — **solo su richiesta esplicita del
   committente** (CLAUDE.md §0, regola 0). Ricordare la mail dei cambi di policy, in stand-by
   nel BACKLOG.
5. ✅ (28/10/2026) **Sì esplicito sul file `supabase/schema/garmin_2026-10-27.sql`**, poi applicarlo dal SQL
   editor e lanciare le query di verifica in fondo al file.
   ⚠️ **Applicare il SQL è l'interruttore**: da quel momento ogni atleta con una build che
   contiene questo codice vede la riga «Dispositivi». Finché `GARMIN_ATLETI_PROVA` non si
   svuota, possono collegarsi davvero solo gli atleti elencati; gli altri ricevono
   «Garmin in arrivo» (403 `non_ancora` da `garmin-auth`).
6. **Prova sul telefono con un account ATLETA DEDICATO** — non staff, non `demo@fleofit.it`:
   lo staff non vede la riga e `garmin-auth` lo rifiuta con 403.
7. **Approvazione di Garmin in produzione** → svuotare `GARMIN_ATLETI_PROVA`: il collegamento
   si apre a tutti.
   Il primo gradino è *Partner Verification* nel portale («Run Tests», poi «Refresh Tests»), con
   quattro prove: **Endpoint Setup**, **HTTP**, **Endpoint Coverage** (ogni tipo di dato acceso
   deve aver ricevuto dati nelle ultime 24 ore) e **Active User** (almeno **2** utenti con dati
   nelle ultime 24 ore). Al 29/10/2026: le prime due verdi; Coverage rossa per HRV e sonno (righe
   *HEALTH* accese da poche ore); Active User rossa (1 utente su 2) → serve un secondo atleta di
   prova con un account Garmin suo.
8. Nella versione App Store che porta Garmin agli atleti: etichette privacy (salute e
   fitness) e note per il revisore (`demo@fleofit.it` è staff e non vede la riga).

## Limiti accettati per la Fase 0 (da chiudere prima della Fase 1)
- ⚠️ **Le modifiche a `db-backup.yml` sono attive solo dopo `app:main`**: il backup notturno
  gira da `main` (CLAUDE.md §1.1).
- ⚠️ **Nessun nuovo tentativo se l'avviso del trigger di soft delete fallisce**: `pg_net` è
  fire-and-forget (timeout 5 s). Accettato per la Fase 0; **prima della Fase 1 serve un giro
  di recupero** (collegamenti di atleti eliminati ancora presenti).
- 🔴 **Il token del webhook sta nel PERCORSO dell'indirizzo, non nella query**:
  `…/functions/v1/garmin-webhook/<GARMIN_WEBHOOK_TOKEN>`. Il 28/10/2026 la prima revoca vera è
  stata ignorata col log «t assente»: **Garmin chiama togliendo la query**. Lo legge
  `tokenWebhook` di `garminRegole.ts` (il vecchio `?t=` resta accettato). Il percorso compare
  nei log delle Edge Function di Supabase: se quei log si condividono, **ruotarlo**
  (`GARMIN_WEBHOOK_TOKEN` e le due righe del portale).
- ⚠️ **Ricollegarsi con un ALTRO account Garmin lascia orfana la registrazione vecchia**
  presso Garmin (non viene cancellata). Da sistemare prima della Fase 1.
- Il trigger manda solo identificatori (`{ id }`, più `athlete_id` per `athlete_workouts`),
  mai la riga intera: la Fase 3 rileggerà le righe lato server.

La policy (`public/privacy-policy.html`, sezione 3, versione del 28/10/2026) ha già: tolti
peso e composizione corporea, aggiunta la voce «Cosa mandiamo a Garmin», in italiano e inglese.

---

## Fase 1 · formato verificato (28/10/2026)

Letto dalla documentazione Swagger del portale (`apis.garmin.com/tools/apiDocs`, Wellness API,
server `https://apis.garmin.com/wellness-api`), con la sessione del committente.

- **Riepilogo di un'attività** = schema `ClientActivity`. Campi che usiamo: `userId`,
  `summaryId` (stringa, è l'id che salviamo in `garmin_id`), `activityId`, `activityType`,
  `startTimeInSeconds` (epoch UTC), `startTimeOffsetInSeconds` (scostamento locale),
  `durationInSeconds`, `distanceInMeters`, `averageHeartRateInBeatsPerMinute`,
  `maxHeartRateInBeatsPerMinute`, `averageSpeedInMetersPerSecond`,
  `averagePaceInMinutesPerKilometer`, `totalElevationGainInMeters`, `activeKilocalories`,
  `deviceName`, `manual`. **Non** salviamo `startingLatitude/LongitudeInDegree` (posizione)
  né `activityName`/`activityDescription` (testo libero dell'atleta).
- **Due tipi di riepilogo**: `activities` (dall'orologio) e `manuallyUpdatedActivities`
  (create o modificate a mano su Connect, `manual = true`). Nel portale, *Endpoint
  Configuration*, ci sono «ACTIVITY - Activities» e «ACTIVITY - Manually Updated Activities».
  ⚠️ DA VERIFICARE al primo Push vero: che il corpo sia `{ "activities": [...] }` /
  `{ "manuallyUpdatedActivities": [...] }` (formato standard dei Push Garmin, non scritto nello
  Swagger).
- ⚠️ DA VERIFICARE: **l'elenco dei valori di `activityType`** non è nello Swagger (è una
  stringa senza enum). I valori della tabella di `abbinaGarmin.ts` sono quelli noti di Garmin
  (`RUNNING`, `TREADMILL_RUNNING`, `TRAIL_RUNNING`, `TRACK_RUNNING`, `INDOOR_CARDIO`, `HIIT`,
  `STRENGTH_TRAINING`, `INDOOR_ROWING`, `OTHER`): al primo test si legge `tipo` in
  `garmin_attivita` e si corregge la tabella. Lo strumento *Data Viewer* del portale mostra i
  riepiloghi arrivati; *Data Generator* e *Summary Resender* servono per le prove.
- **Backfill**: `GET /rest/backfill/activities?summaryStartTimeInSeconds=…&summaryEndTimeInSeconds=…`
  (epoch UTC, tutti e due obbligatori), risposta **202**: i dati arrivano poi col Push, non
  nella risposta. Esistono gli stessi backfill per `dailies`, `sleeps`, `hrv` (Fase 2).
- Payload di esempio **inventato** (nessun dato vero) per i test:
  `src/lib/__tests__/fixtures/garminAttivita.json`.

## Fase 1 · le attività libere nel calendario (28/10/2026)

- Un'attività con `athlete_workout_id` nullo è una **voce grigia** «Garmin · Corsa 42′»
  (`vociLibere` di `src/lib/attivitaGarmin.js`, `RigaGarmin` di `CalendarioUI.jsx`): nel
  giorno della pagina Calendario **solo per l'atleta** (quella del coach è la programmazione)
  e nel calendario della scheda atleta. Non compare nella griglia del mese, solo nella lista
  del giorno; e un giorno con la sola voce non dice più «Nessun allenamento».
- **Una lettura per mese**, `leggiAttivitaLibere`, insieme alle assegnazioni; un errore vale
  come nessuna attività. In `CalendarioAtleta` la lettura parte solo a calendario aperto, e
  la funzione arriva dalla scheda (`leggiLibere`, in `useCallback`: una funzione nuova a ogni
  render rileggerebbe a ogni render). È l'unica eccezione al suo «nessuna lettura propria».
- Toccando la voce, `FoglioAttivitaGarmin` (pigro: ~3,5 KB): le righe di `RigheGarmin` — le
  stesse della card «Da Garmin» — e **«Abbina a…»** con `candidatiAbbina`: le assegnazioni
  non completate del giorno e dei due vicini, quello stesso giorno per primo. Abbinando,
  `abbinaA` e poi la ricarica del mese (o dello storico, nella scheda).
- ⚠️ Nella pagina Calendario i candidati vengono dal mese caricato: un'attività del 1° non
  vede un allenamento del 31 del mese prima. Nella scheda atleta sì (lo storico è intero).

## Fase 1 · Attività
> Scritta il 28/10/2026. Piano: `docs/superpowers/plans/2026-10-28-garmin-fase-1-attivita.md`,
> spec: `docs/superpowers/specs/2026-10-27-garmin-design.md`. ✍️ **Codice scritto, in attesa del
> portale e del deploy.** Le attività dell'orologio arrivano al webhook, si salvano in
> `garmin_attivita` e, se c'è un solo allenamento compatibile quel giorno, lo completano da sole.
> Niente migrazioni: i campi nuovi stanno dentro `dati` (jsonb).

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Lettura di un riepilogo Garmin (`leggiAttivita`): solo i campi che usiamo, mai posizione né nome/descrizione | `supabase/functions/_shared/attivitaGarmin.ts` |
| Regole dell'abbinamento (`scegliAbbinamento`, `TIPI_PER_CATEGORIA`, `GIORNI_MASSIMI`) | `supabase/functions/_shared/abbinaGarmin.ts` |
| Salvataggio, abbinamento, completamento, notifiche, backfill | `supabase/functions/garmin-webhook/attivita.ts` (chiamata da `index.ts`) |
| Testi delle notifiche («· da Garmin» al coach, la push all'atleta che apre l'RPE) | `supabase/functions/send-reminders/testi.ts` |
| Lato app: tipi in italiano, righe della card, `annullaAbbinamento`, `abbinaA`, `leggiAttivitaLibere`, `vociLibere`, `candidatiAbbina` | `src/lib/attivitaGarmin.js` |
| Card «Da Garmin» nella scheda, con «Non era questo allenamento» | `src/components/CardDaGarmin.jsx`, `WorkoutDetail.jsx` |
| Le righe (card e foglio) e il foglio della voce grigia con «Abbina a…» | `RigheGarmin.jsx`, `FoglioAttivitaGarmin.jsx`; la voce in `CalendarioUI.jsx` |
| Durata stimata del workout, scritta dal builder | `sections.durataStimata` (minuti), in `CreateWorkout.jsx` |
| Semi dell'ambiente di prova (due attività INVENTATE per Sara) | `src/demoSemi.js` (`garmin_attivita`), `src/__tests__/demoGarmin.test.jsx` |

### Decisioni e costi
- **Le regole stanno in `_shared/abbinaGarmin.ts`, non in `src/lib/`** (deviazione dal piano
  iniziale): le Edge Function non vedono `src/`. Vitest le prova lo stesso, come `garminRegole.ts`.
- **`sections.durataStimata` la scrive il builder** (decisione del committente, 28/10/2026): il
  server non ha lo stimatore (`durataBlocco` sta in `src/lib`). Costo: i workout vecchi non ce
  l'hanno e l'abbinamento li tratta come senza durata attesa.
- **Un solo candidato, contato dopo i filtri di tipo e durata**: una Corsa e una Gym lo stesso
  giorno, l'attività di corsa completa la Corsa. Due Corse compatibili → nessun abbinamento
  (voluto): si sceglie a mano con «Abbina a…».
- **`GIORNI_MASSIMI = 7`**: un'attività che arriva più di 7 giorni dopo il suo inizio non completa
  mai niente da sola. Perché: al **ricollegamento** `collegato_at` conserva la data vecchia, e il
  backfill di 30 giorni avrebbe completato allenamenti saltati da settimane, con notifiche.
  Costo: una sincronizzazione ritardata di oltre 7 giorni chiede «Abbina a…».
- **Dopo un completamento automatico l'RPE resta vuoto** e `athlete_workouts.completed_date` NON
  si tocca (è il giorno programmato). La push all'atleta apre l'RPE (`?rpe=1`, senza «Come stai
  oggi» prima). Dal 30/10/2026 la push fa i complimenti («🎉 Allenamento completato!», «Complimenti!
  … · registrato da Garmin. Com'è andata?», `testoGarminRegistrato`) e il link finisce **sempre sul
  recap**: dritto se l'RPE c'è già, altrimenti dopo «Fatto!» o anche dopo «Annulla» (`apriRecap` e
  `annullaRpe` in WorkoutDetail). Il recap parte dalle note vere del database (`noteAw`), perché
  le riscrive col gradimento.
- **La push all'atleta tiene il titolo intero, con il codice in coda**, come le altre push
  all'atleta: un solo contratto per la regex del codice. Costo: un suffisso nel testo.
- **`abbinaA` e `annullaAbbinamento` scrivono due volte** (prima l'attività, poi il workout) e
  non sono atomiche. Se la seconda scrittura fallisce:
  - annullamento: l'attività è staccata ma il workout non torna da fare, e l'app dice «L'attività
    è staccata, ma l'allenamento non è tornato da fare: riprova dal tasto dello stato»; se fallisce
    la prima, «Impossibile staccare l'attività di Garmin» e il workout non è toccato;
  - abbinamento: l'attività risulta abbinata ma il workout resta «da fare»; la pagina mostra
    l'errore e ricarica, quindi la voce grigia sparisce e il completamento va fatto a mano.
- **Un'attività che arriva mentre il collegamento non è `attivo` NON si salva** (voluto, privacy:
  un collegamento in pausa o revocato vuol dire che non vogliamo i dati). Il backfill di 30 giorni
  al ricollegamento li recupera, come attività precedenti al collegamento (non completano niente).
- **«Abbina a…» offre anche i workout già completati** senza un'attività (ruling 28/10/2026): l'atleta
  spunta «fatto» e l'orologio sincronizza dopo. Abbinare a uno completato non cambia lo stato.
  `abbinaA` prende solo un'attività ancora libera (`athlete_workout_id` nullo). Il webhook filtra
  per `athlete_id` quando aggiorna e rilegge una riga (un vecchio account Garmin passato ad un altro
  atleta non tocca le righe del primo). Il «da Garmin» della notifica al coach conta solo se il
  chiamante è di servizio.
- **«Non era questo allenamento»** libera l'attività con `abbinamento: 'atleta'`: il webhook non
  riabbina MAI una riga con `abbinamento` non nullo. Il workout torna da fare solo se l'aveva
  completato Garmin (`'auto'`).
- **Un «Segna come da fare» a mano NON stacca l'attività** (parcheggiato): la card resta su un
  workout da fare, e il suo tasto «Non era questo allenamento» copre il caso.
- **«Abbina a…» nella pagina Calendario è limitato al mese caricato**: un'attività del 1° non vede
  un allenamento del 31 del mese prima. Nella scheda atleta sì (lo storico è intero).
  Il calendario del team (desktop) non mostra le voci grigie.
- Un Event non è escluso dai candidati manuali (una gara si può abbinare a mano).
- **Limiti della Fase 0 chiusi**: un'attività di un atleta **eliminato** non si salva e chiude il
  collegamento (origine `'eliminato'`, deregistra anche presso Garmin); **ricollegandosi con un
  altro account Garmin** la registrazione vecchia viene cancellata presso Garmin
  (`togliRegistrazioneVecchia` in `garmin-auth`). Al collegamento parte un backfill di 30 giorni.

### Verificato alla prima prova (29/10/2026)
- ✅ `activityType` della corsa = `RUNNING`, sia dall'orologio sia inserita a mano. ⚠️ Restano da
  vedere gli altri valori di `TIPI_PER_CATEGORIA` (Hyrox, Gym) alla prima attività di quel tipo.
- ✅ Le chiavi del Push funzionano: arrivano sia l'attività dell'orologio sia quella manuale (`manual = true`).
- ✅ `athlete_workouts.completed_date` è un `date`.
- ✅ `send-reminders` accetta il webhook come «service»: la notifica «· da Garmin» è uscita.

### Passi del committente, in ordine
1. Nel portale Garmin, *Endpoint Configuration*: attivare **«ACTIVITY - Activities»** e
   **«ACTIVITY - Manually Updated Activities»**, con lo **stesso indirizzo** del webhook delle
   Deregistrations (token nel percorso).
2. Deploy, con `--no-verify-jwt` per `garmin-webhook` e `garmin-auth` e nulla di speciale per
   `send-reminders`:
   - `supabase functions deploy garmin-webhook --no-verify-jwt`
   - `supabase functions deploy garmin-auth --no-verify-jwt`
   - `supabase functions deploy send-reminders`

   ⚠️ `send-reminders` serve **anche la web app**: le modifiche sono solo additive (modi nuovi e
   testi nuovi), ma è un deploy che la tocca.
3. Controlli di sola lettura:
   - `select data_type from information_schema.columns where table_name='athlete_workouts' and column_name='completed_date';`
     deve dare `date` (o un testo `yyyy-MM-dd`);
   - dopo la prima push, nei log di `send-reminders` le chiamate del webhook risultano accettate
     come service.
4. Prova vera con l'atleta di prova (collegato, `attivo`). Usare *Data Generator* / *Summary
   Resender* del portale, o `curl` sull'indirizzo del webhook con un corpo `{ "activities": [ … ] }`
   costruito sul fixture `src/lib/__tests__/fixtures/garminAttivita.json`:
   1. **Completamento**: una Corsa assegnata per oggi, non completata; si corre con l'orologio (o
      si manda una `RUNNING` di 30 minuti con inizio dopo `collegato_at`). Atteso: riga in
      `garmin_attivita` con `abbinamento = 'auto'` e l'id dell'assegnazione; workout completato,
      note e RPE vuoti, `completed_date` invariato; notifica al coach «· da Garmin»; push
      all'atleta che apre l'RPE; card «Da Garmin» nella scheda.
   2. **Doppio Push**: rimandare la stessa attività (stesso `summaryId`, durata cambiata). Atteso:
      `durata_s` aggiornata, abbinamento invariato, nessuna seconda notifica.
   3. **Annullato**: sulla riga `athlete_workout_id = null`, `abbinamento` valorizzato, workout
      riportato a `pending`; rimandare. Atteso: non si riabbina.
   4. **Già segnato a mano**: segnare la Corsa completata dall'app, poi mandare un'attività nuova.
      Atteso: attività salvata senza abbinamento; RPE e note dell'atleta intatti; nessuna notifica.
   5. **Atleta eliminato**: su un atleta di prova soft-deleted con collegamento ancora presente,
      mandare un'attività. Atteso: niente in `garmin_attivita`, collegamento cancellato.
   6. **Revoche e permessi** ancora funzionanti: un corpo `{ "deregistrations": [...] }` scollega.
   7. **«Non era questo allenamento»** dalla card su un completamento automatico → l'attività si
      libera, il workout **torna da fare** e non si riabbina al prossimo aggiornamento. ⚠️ Il
      coach che lo preme scrive `athlete_workouts.status`: stessa RLS di «Segna come da fare»,
      da confermare nella prova.
   8. **Attività in un giorno senza workout** → voce grigia nel calendario (atleta e scheda
      atleta); toccandola, «Abbina a…» sceglie un allenamento non completato e lo completa.
   9. **Ricollegamento**: collegarsi con un altro account Garmin toglie la registrazione vecchia, e
      parte il backfill dei 30 giorni (le attività più vecchie di 7 giorni NON completano niente).
   10. In ogni caso il webhook risponde 200 subito; nei log solo id e conteggi.
5. Dopo la prima attività vera, leggere `tipo`:
   `select tipo, count(*) from garmin_attivita group by tipo;` e, se i nomi differiscono,
   correggere `TIPI_PER_CATEGORIA` in `abbinaGarmin.ts` e ripubblicare `garmin-webhook`.
6. Strumenti del portale per le prove: *Data Viewer* (i riepiloghi arrivati), *Data Generator*
   (ne crea di finti) e *Summary Resender* (rimanda quelli già arrivati).

## Fase 1 · allenamenti liberi da Garmin e recupero al login (04/11/2026)
> Richiesta del committente: un'attività dell'orologio senza un workout assegnato diventa da sola
> un allenamento **Custom completato**; e al login (o all'apertura) si recuperano le attività perse.
> Decisioni prese in sessione, tutte quelle consigliate. ✅ **`garmin-webhook` e `garmin-auth`
> pubblicate dal committente il 04/11/2026**; ⏳ prova vera ancora da fare. Niente migrazioni.

- **Quando nasce** (`diventaLibero` di `_shared/abbinaGarmin.ts`): l'attività non ha completato un
  workout (`scegliAbbinamento` nullo), è **dal collegamento in poi** (lo storico dei 30 giorni resta
  voce grigia: niente 30 allenamenti e 30 notifiche in un colpo), arrivata entro **7 giorni**, dura
  almeno **10 minuti** (o `GARMIN_MINUTI_MINIMI`), e quel giorno **nessuna assegnazione potrebbe
  essere lei**: una da fare di tipo compatibile (anche se la durata non torna o sono due), una già
  segnata a mano senza attività (sarebbe un doppione), un Custom o una gara. Quelle restano voce
  grigia con «Abbina a…». Un'assegnazione che ha già la sua attività non blocca (corsa del mattino
  abbinata, bici della sera → libero).
- **Com'è fatto**: `workouts` con `sections: { category: 'Custom', isAutonomous: true, daGarmin: true, durataMin }`
  (`durataMin` dal 27/12/2026, il tempo dell'orologio in minuti: `home-atleta.md`),
  `creato_da` = l'atleta (come l'«Aggiungi allenamento libero» della Home), titolo
  **«Corsa da Garmin · mer 28 ott»** (`titoloLibero`, stesso giorno di `generaTitolo`; (2), (3)… se
  quel giorno c'è già). Niente durata nel titolo: « · 42′» sembrerebbe un codice a `separaCodice`.
  `athlete_workouts` completato, note vuote, RPE vuoto. L'attività prende `abbinamento = 'auto'`.
- **Doppio Push**: prima si PRENDE l'attività (update condizionato a `abbinamento` nullo), poi si
  crea; se workout o assegnazione falliscono si torna indietro e l'attività resta voce grigia.
- **Notifiche**: al coach `custom_workout` («ha aggiunto: Corsa da Garmin · …»), all'atleta
  `garmin_registrato` (apre l'RPE). Nessuna modifica a `send-reminders`.
- **Nella scheda** un libero `daGarmin` non mostra «Non era questo allenamento» (lo lascerebbe vuoto
  e da fare): si cancella come ogni libero. L'attività resta `auto` con id nullo → voce grigia, mai
  ricreata.
- **Tipi nuovi** in italiano (bici, nuoto, camminata, escursione, ellittica, scale, yoga):
  `TIPI_ATTIVITA` dell'app e la sua copia `NOMI_TIPI` del server, controllate dal test. ⚠️ I nomi
  Garmin di questi tipi sono quelli noti, non visti arrivare: un tipo sconosciuto dà «Attività da
  Garmin».
- **Login e logout non c'entrano col server**: Garmin manda al webhook app chiusa o no. Il rischio
  vero è un Push perso. Per questo **`sincronizza`** (azione di `garmin-auth`): Garmin rimanda le
  attività degli ultimi **7 giorni** (backfill `activities`; 409 = già chiesto, va bene). L'app la
  chiede da `ProtectedRoute` (solo atleta) al **login nuovo** (`last_sign_in_at` cambiato) e alla
  **prima apertura del giorno**, anche al ritorno in primo piano (`visibilitychange`):
  `recuperaAttivitaGarmin` di `src/lib/garmin.js`, memoria in `fleofit_garmin_recupero_<uid>`. Si
  segna solo se è andata (o 403, lo staff in «Simula atleta»). Effetto voluto: le attività degli
  ultimi 7 giorni già salvate come voce grigia, al primo recupero diventano allenamenti liberi se
  rispettano le regole.

- 🔴 **Trovato il 04/11/2026, subito dopo il deploy**: un'attività di lunedì 2/11, già salvata come
  voce grigia **prima** del codice nuovo, non diventava allenamento. Il webhook decide solo quando
  un'attività arriva, e Garmin **può non rimandare** un periodo già chiesto (al collegamento si
  chiedono 30 giorni). Corretto: `sincronizza` prima **riesamina le attività già salvate** degli
  ultimi 7 giorni, libere e mai rifiutate (`rivalutaSalvate` di `garmin-webhook/attivita.ts`, che
  `garmin-auth` importa), poi chiede a Garmin. Risponde `{ nuovi }`; se Garmin non risponde, ok lo
  stesso (`garmin: false`). ✅ Ripubblicate `garmin-auth` e `garmin-webhook` il 04/11/2026.

### Passi del committente
1. ✅ (04/11/2026) `supabase functions deploy garmin-webhook --no-verify-jwt`
2. ✅ (04/11/2026) `supabase functions deploy garmin-auth --no-verify-jwt`
3. Prova con l'atleta di prova: un'attività (anche bici o camminata) da 10 minuti in un giorno
   senza workout → allenamento «… da Garmin · …» completato nel calendario, notifica al coach, push
   all'atleta. Poi: uscire dall'app, fare un'attività, rientrare col login → nei log di
   `garmin-auth` «recupero di 7 giorni chiesto», e l'attività compare.
4. `select tipo, count(*) from garmin_attivita group by tipo;` per correggere i nomi dei tipi nuovi.

## Che cosa è stato fatto decide dove va (26/11/2026)
> Richiesta del committente: «se faccio una corsa non ha senso che me l'assegni a un allenamento
> Hyrox». Prima `TIPI_PER_CATEGORIA` metteva la corsa anche fra i tipi Hyrox: con solo un Hyrox
> quel giorno, la corsa lo completava. ✅ `garmin-webhook` e `garmin-auth` **pubblicate il
> 26/11/2026**. ⏳ Prova vera ancora da fare. Niente migrazioni.

- La tabella ora è **`CATEGORIE_PER_TIPO`** (tipo Garmin → categorie, in ordine di preferenza);
  `TIPI_PER_CATEGORIA` ne è derivata. Corsa (tutti e quattro i tipi) → solo Running · `HYROX`,
  `INDOOR_ROWING`, `OTHER` → Hyrox · `HIIT`, `INDOOR_CARDIO` → Hyrox poi Gym ·
  `STRENGTH_TRAINING` → Gym poi Hyrox. Tutto il resto (bici, nuoto, camminata, yoga…) non
  completa niente.
- **La prima categoria con qualcosa da fare quel giorno decide**: se lì ce n'è più d'uno o la
  durata non torna, nessun abbinamento e voce grigia; **non** si scende alla categoria dopo (sarebbe
  un allenamento diverso da quello voluto). Se la preferita è già fatta, si passa alla seconda.
- **Altrimenti diventa allenamento libero (Custom)**: `diventaLibero` guarda solo le assegnazioni
  delle categorie del tipo. Una corsa con solo un Hyrox da fare → corsa libera, l'Hyrox resta da
  fare. ⚠️ **Cambiato**: un Custom o una gara di quel giorno **non bloccano più** la creazione del
  libero (prima restava voce grigia). Costo: se il coach ha assegnato un Custom «corsa 40′», la
  corsa diventa un libero in più e il Custom resta da fare.
- ⚠️ `HYROX` (il profilo Hyrox degli orologi recenti, «Hyrox» in `TIPI_ATTIVITA`/`NOMI_TIPI`) è un
  nome **non visto arrivare**: da controllare con `select tipo, count(*) from garmin_attivita group by tipo;`.
- «Abbina a…» a mano non cambia: offre qualunque allenamento del giorno.

## Fase 3 · Corsa all'orologio
> Scritta il 28/10/2026. Piano: `docs/superpowers/plans/2026-10-28-garmin-fase-3-corsa.md`,
> spec: `docs/superpowers/specs/2026-10-27-garmin-design.md` §5, §7, §9. ✍️ **Codice scritto, in
> attesa di deploy e SQL** (⏳ il file SQL NON è applicato). Si manda solo la Corsa
> (`sections.category === 'Running'`), da oggi in avanti (giorno `Europe/Rome`), se
> l'assegnazione non è completata e il collegamento è `attivo` con `invia_workout` vero e il
> permesso `WORKOUT_IMPORT`. Hyrox, Gym, Custom ed Event non si mandano.

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Copia server di `partiRipetuta` (le ripetute si leggono solo da qui o dall'originale) | `supabase/functions/_shared/ripetute.ts`, con test di parità in `src/lib/__tests__/` |
| Traduzione di una Corsa nel workout Garmin (`corsaVersoGarmin`, tipo `GarminWorkout`) | `supabase/functions/_shared/workoutGarmin.ts` |
| Regole pure dell'invio: `decidiInvio`, `firmaWorkout`, `oggiItalia`, `idDaRisposta`, indirizzi `GARMIN_TRAINING` | `supabase/functions/_shared/garminTraining.ts` |
| Chiamate di rete: `creaWorkoutGarmin`, `programmaGarmin`, `spostaProgrammaGarmin`, `cancellaWorkoutGarmin` | `supabase/functions/_shared/garmin.ts` |
| Edge Function `garmin-training`, **tre ingressi**: (1) i trigger, con l'header `x-garmin-interno`; (2) `{azione:'riprova', athlete_workout_id}` col JWT di atleta o coach (la RLS decide); (3) `{azione:'invia_workout', acceso}` col JWT dell'atleta, l'interruttore | `supabase/functions/garmin-training/index.ts` |
| Colonna `firma`, via la chiave esterna di `garmin_invii`, trigger `garmin_invii_assegnazioni` e `garmin_invii_workout` accesi. ⏳ **NON applicato** | `supabase/schema/garmin_fase3_2026-10-28.sql` |
| Interruttore «Manda i workout all'orologio» | `Settings.jsx`, `FoglioGarmin.jsx` |
| Riga «Sull'orologio» nella scheda, con «Riprova» | `src/lib/rigaOrologio.js` (`rigaOrologio`), `src/components/RigaOrologio.jsx` |

### Decisioni e costi
- **`partiRipetuta` è copiata, non importata**: le Edge Function non vedono `src/`. Il test di
  parità fa fallire la copia se l'originale cambia. Costo: due file da tenere uguali; il test
  toglie gli `id` interni, quindi non copre gli id fissi `corsa`/`recupero` (nessun codice server
  li usa oggi).
- ✅ **Corse già assegnate** (decisione del committente, 28/10/2026: «Sì, mandale»): accendere
  l'interruttore, o collegarsi a Garmin, manda all'orologio le Corse assegnate **da oggi in
  avanti** (`futureDellAtleta` in `garmin-training`). Al collegamento è `garmin-auth`
  (`avvisaTraining`) a chiamare `garmin-training` con `{ tipo:'collegato', athlete_id }` e il
  segreto interno; il lavoro gira in sottofondo (`inSottofondo`), quindi né l'interruttore né il
  ritorno da Garmin aspettano. Se l'avviso non parte, il collegamento resta valido e le Corse
  arrivano al primo cambio o con «Riprova». ⚠️ Dopo il deploy di `garmin-training` va
  ripubblicata anche `garmin-auth`. Nella prova: assegnare una Corsa **prima** di collegare (o
  con l'interruttore spento), poi collegare o accendere, e controllare che arrivi.
- **Righe orfane in `errore`**: tolta un'assegnazione, la riga di `garmin_invii` resta (via la
  cascata, serve per sapere cosa cancellare su Garmin). Se la cancellazione su Garmin fallisce,
  la riga resta in `errore` e il workout resta sull'orologio; nessuna scheda la mostra e
  «Riprova» risponde 403. Si pulisce spegnendo l'interruttore, altrimenti a mano.
- **Finestra breve prima di `rifai`**: tra la prenotazione dell'invio e la cancellazione del
  vecchio workout un crash può lasciare un doppione sull'orologio. Raro, accettato (un workout
  creato ma non programmato si toglie al prossimo `rifai`).
- **Nessun feedback dopo un «Riprova» che non cambia nulla**: la riga resta com'è. Costo: tocchi
  senza capire. Parcheggiato.
- Un coach non può spegnere `invia_workout` per l'atleta: lo cambia solo l'atleta (lo staff
  riceve 403, come in `garmin-auth`).
- Regola 3 di `decidiInvio`: il workout si toglie se è passata la data dell'invio **o**
  quella dell'assegnazione. Un workout spostato indietro a ieri resta quindi sull'orologio.
- **Due cambi a 100 ms** (il builder salva workout e poi assegnazione; «assegna e sposta
  subito»): chi arriva secondo trova l'invio «in corso» e non fa niente. Per questo, dopo un
  `crea`/`rifai`/`sposta` riusciti, `sincronizza` ripassa **una** volta e si riallinea.
- **Ripristino di un backup**: i trigger accesi mandano una chiamata per riga ripristinata;
  tutte finiscono in `niente` (atleti senza Garmin, giorni passati), ma sono tante.
- Altri minori parcheggiati: unità come «min.»/«minuti» finiscono come obiettivo aperto;
  `.slice(0,100)` può spezzare una emoji; una ripetuta senza parti dà un figlio aperto.

### ⚠️ DA VERIFICARE alla prima prova (28/10/2026)
- Gli **URL della Training API** (`GARMIN_TRAINING.workout` e `.schedule` in `garminTraining.ts`).
- Il **corpo del PUT** di `spostaProgrammaGarmin` (qui `scheduleId`, `workoutId`, `date`).
- Unità `PACE` (m/s), zona e descrizione in `workoutGarmin.ts`; permessi in `garminRegole.ts` e
  `garmin.ts` (note già presenti dalla Fase 0).
Se la prima prova risponde 404: correggere `GARMIN_TRAINING` e ripubblicare.

### Passi del committente, in ordine
1. `supabase functions deploy garmin-training --no-verify-jwt`, poi `supabase functions deploy garmin-auth --no-verify-jwt` (al collegamento avvisa `garmin-training`).
   Tra il deploy e il SQL non si rompe niente: l'interruttore funziona (le Corse future non partono finché manca la colonna `firma`: solo un errore nei log), e «Riprova» non compare
   perché righe in `garmin_invii` non ce ne sono ancora (i trigger sono spenti). L'ordine
   deploy → SQL è sicuro.
2. **Sì esplicito** su `supabase/schema/garmin_fase3_2026-10-28.sql` (CLAUDE.md §0-bis), poi la
   query del nome del vincolo (in cima al file: deve stampare `garmin_invii_athlete_workout_id_fkey`),
   poi il file nel SQL editor, poi le tre verifiche in fondo (trigger attivi, colonna `firma`,
   vincolo assente).
3. Prova con l'atleta di prova: assegnargli una Corsa per **oggi o domani** con riscaldamento,
   ripetute e defaticamento, e controllare in Garmin Connect (Allenamenti e Calendario) e
   sull'orologio dopo la sincronizzazione. Poi: cambiare un ritmo (deve rifarlo); spostare il
   giorno (deve spostarlo); **togliere l'assegnazione** (deve sparire); **assegnare e spostare
   subito il giorno** (deve restare un solo workout su Garmin, e nel giorno NUOVO).
   Guardare anche `net._http_response` dopo aver cambiato un workout assegnato a più atleti:
   non devono esserci timeout (la funzione risponde subito e lavora in sottofondo).
4. Se la prima prova risponde 404: correggere `GARMIN_TRAINING` e ripubblicare.

### Tapis roulant (26/11/2026)
Sull'orologio non cambia niente: lo stesso allenamento di corsa si avvia con il profilo Tapis
roulant. L'attività arriva come `TREADMILL_RUNNING`, che completa già la Corsa, e la card «Da
Garmin» mostra «Su tapis roulant» (`suTapisRoulant` di `src/lib/attivitaGarmin.js`). Nessuna
Edge Function toccata. La versione in km/h della scheda: `scheda-workout.md`, «Outdoor | Tapis roulant».

## Fase 3-bis · Hyrox all'orologio (10/12/2026)
> Spec: `docs/superpowers/specs/2026-12-10-garmin-hyrox-design.md`; piano:
> `docs/superpowers/plans/2026-12-10-garmin-hyrox.md`. ✅ **Pubblicato e acceso per tutti dal 16/12/2026.**
> Riapre la pausa del 29/10 **solo per l'Hyrox**: il Gym resta in pausa. Strada scelta dal committente:
> Training API con la schermata di Garmin (non un'app Connect IQ), traduzione «cronometro guidato».

L'orologio scandisce i tempi e mostra il testo di ogni passo («15 Wall Balls 9 kg»); le ripetizioni le
conta l'atleta. Sport `CARDIO_TRAINING`, obiettivo sempre aperto, **mai passi a distanza** (al chiuso un
ergometro o una slitta non danno metri all'orologio: il passo non finirebbe più).

| Blocco | Sull'orologio |
|---|---|
| WarmUp, Rest | un passo a tempo |
| EMOM | una stazione a tempo per esercizio (`interval × intervals`); i giri interi in un gruppo, i minuti che avanzano dopo, l'ultima stazione accorciata |
| ON/OFF | gruppo: lavoro + pausa per esercizio |
| AMRAP, For Time a time cap | un passo lungo il tempo, esercizi (e «+N ogni giro») nel testo |
| For Time vecchio a round | un passo aperto (tasto giro) |
| Interval | gruppo: un passo a tempo `exTime` per esercizio, aperto se manca; un «Rest» dai suoi `meters` |
| Cash In/Out | un passo aperto per esercizio (un «Rest» è un recupero a tempo dai suoi `meters`, come nell'Interval); recupero `rest` fra i giri, non dopo l'ultimo |

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Copie server di `getNormalizedBlocks`, `parseDuration`, `intervalliDi`, `testoAumento`, con test di parità | `supabase/functions/_shared/blocchiHyrox.ts`, `src/lib/__tests__/blocchiHyroxServer.test.js` |
| `hyroxVersoGarmin`, `testoEsercizio`, `categoriaGarmin` (la stessa deduzione dell'app: senza categoria e senza `steps` è Hyrox), `workoutVersoGarmin(w, { hyrox })` | `supabase/functions/_shared/workoutGarmin.ts`, `src/lib/__tests__/hyroxGarmin.test.js` (anche: durata sull'orologio = `durataBlocco`) |
| `hyroxAcceso(athleteId, prova, statoRiga)` e la lettura di `funzioni_app.garmin_hyrox` in `sincronizza` | `_shared/garminTraining.ts`, `garmin-training/index.ts` |
| Riga «Sull'orologio» anche sugli Hyrox | `WorkoutDetail.jsx` |
| «Gli allenamenti…» invece di «Le corse…» nel foglio, solo con `garmin_hyrox` a `tutti` | `FoglioGarmin.jsx` (prop `hyroxAcceso`), `useDispositivi.jsx` |

### Decisioni e costi
- **La Corsa non cambia**: `workoutVersoGarmin` la manda a `corsaVersoGarmin` com'era, quindi nessuna
  Corsa già sull'orologio viene rifatta. Il nome del workout resta il titolo intero (codice compreso)
  anche per l'Hyrox, per coerenza.
- **Accensione per gradi**: l'Hyrox parte solo per gli id nel secret **`GARMIN_HYROX_PROVA`** (separati da
  virgola, maiuscole e minuscole indifferenti) o per tutti con la riga `garmin_hyrox` di `funzioni_app` a `tutti` (riga assente = spenta: un
  dato, non una migrazione). La riga si legge **solo per un Hyrox** di un atleta non di prova: le Corse
  non ne dipendono mai. 🔴 Se la lettura non va, l'invio **si ferma con un errore** (`statoRigaHyrox`
  lancia) invece di trattare l'Hyrox da spento: un workout `null` farebbe cancellare da `decidiInvio`
  un Hyrox già sull'orologio (trovato dalla revisione finale, 10/12/2026).
- Accendendo l'Hyrox, gli Hyrox **già assegnati** partono al primo cambiamento del workout o
  dell'assegnazione, oppure spegnendo e riaccendendo l'interruttore dell'atleta (che rimanda tutto il
  futuro). ⚠️ Non con «Riprova»: senza riga in `garmin_invii` la scheda non la mostra.
- Spegnendo l'Hyrox (riga non più `tutti`, o atleta tolto da `GARMIN_HYROX_PROVA`), gli Hyrox futuri
  restano sull'orologio fino al loro primo cambiamento, che li **cancella**.
- Le note dell'esercizio vanno in coda al suo testo; quelle del blocco in coda al passo unico di
  WarmUp, AMRAP e For Time (un WarmUp con sole note, anche del formato vecchio, ha le note come testo).
- Correzioni dell'11/12/2026 (difetti minori della revisione): un esercizio senza nome dà solo le sue
  note (mai un «10» orfano), `kg` a 0 non si scrive, una durata illeggibile («1:xx») dà un passo aperto
  col suo testo (mai `NaN`), un `blocks` che non è una lista dà `null` senza eccezioni. Il testo del
  foglio guarda lo stato **grezzo** della riga (`hyroxPerTutti` di `src/lib/garmin.js`): con «admin»
  un admin vedrebbe la funzione, ma il server non gli manda l'Hyrox.
- **L'a capo in fondo** (11/12/2026, prima prova sull'orologio): allo scadere del «successivo» l'orologio
  attacca «Vai» al testo senza spazio («BurpeesVai», Forerunner del committente). Ogni testo di un passo
  Hyrox finisce con un a capo (`chiudi` di `workoutGarmin.ts`, testo tagliato a 99 perché stia nei 100).
  Prima si era provato il punto: sulla prima prova non si vedeva (forse workout non rimandato) e al
  committente non piaceva. ✅ **Provato sull'orologio l'11/12/2026: funziona**, «Vai» va sulla riga
  sotto. Non togliere l'a capo. Corsa invariata.
- Fuori: lezioni del Centro (puntano al segnaposto Custom), Gym, esercizi coi nomi Garmin (strada 3,
  possibile miglioramento).
- ⚠️ **DA VERIFICARE alla prima prova**: lo sport `CARDIO_TRAINING` (se rifiutato, il ripiego che indica
  il portale, forse `HIIT`), i passi aperti in un cardio, il limite di 100 caratteri, il numero massimo
  di passi (troppi → invio `errore`, «Non inviato» nella scheda), `skipLastRestStep` dei Cash.

### Passi del committente
1. Pubblicare `garmin-training` (`supabase functions deploy garmin-training`).
2. Secret `GARMIN_HYROX_PROVA` = l'id dell'atleta di prova.
3. Assegnargli un Hyrox con un blocco per tipo, guardarlo sull'orologio (sport, testi, tempi, gruppi) e
   annotare qui i ⚠️ risolti.
4. Quando va: riga `garmin_hyrox` a `tutti` in `funzioni_app` (anche il testo del foglio cambia).
   ✅ **Acceso per tutti dal 16/12/2026** (`tools/garmin-hyrox-interruttore.sql`, eseguito a mano). Controllato con una
   lettura il 22/12/2026: riga a `tutti`, `garmin-training` pubblicata il 14/12 (dopo l'ultima modifica al codice Hyrox),
   11 collegamenti attivi, tutti con permesso e invio accesi; un Hyrox inviato senza errori (18/12) e nessuno rimasto indietro.

## Fase 2 · Recupero
> Scritta il 29/10/2026. Piano: `docs/superpowers/plans/2026-10-29-garmin-fase-2-recupero.md`,
> spec: `docs/superpowers/specs/2026-10-27-garmin-design.md` §4. ✍️ **Codice scritto, in attesa del
> portale e del deploy.** Niente migrazioni: la tabella `garmin_giornate` c'era già.

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Lettura dei Push `dailies` / `sleeps` / `hrv` (`leggiGiornate`, `CHIAVI_GIORNATE`): solo i campi che usiamo | `supabase/functions/_shared/giornateGarmin.ts` |
| Il webhook salva UNA colonna per invio (upsert su `athlete_id,giorno`) | `supabase/functions/garmin-webhook/giornate.ts` (`gestisciGiornate`, chiamata da `index.ts`) |
| Backfill di 30 giorni dei quattro tipi al collegamento | `chiediBackfillGarmin` in `_shared/garmin.ts`, `urlBackfill` e `TipoBackfill` in `_shared/garminRegole.ts`, `chiediBackfill` di `garmin-auth` |
| Segnali, serie a 28 giorni, letture | `src/lib/recuperoGarmin.js` |
| Card «Recupero» (pigra, con `lazy()`) | `src/components/CardRecupero.jsx` |
| I segnali in «Da guardare» | voce `recupero` di `cosaGuardare`; ⚠️ ogni `tipo` di voce vuole la sua pillola in `PILLOLA` di `CruscottoCoachUI` (senza, la Home coach andava in bianco: corretto il 29/10, ora c'è un ripiego neutro) |
| Il cablaggio nelle pagine | `Home.jsx` (`leggiGiornateFra` 31 giorni + `segnaliTeam`) · `AthleteDetail.jsx` (28 giorni, `pRecupero`; `giornate` si svuota al cambio di atleta) |
| Semi dell'ambiente di prova (38 giorni INVENTATI per Sara, ultime 3 notti storte fino a ieri) | `src/demoSemi.js` (`garmin_giornate`), `src/__tests__/demoGarmin.test.jsx` |

### Formato verificato (Swagger del portale, 29/10/2026)
- `ClientDaily`: `userId`, `summaryId`, `calendarDate` (`yyyy-MM-dd`), `steps`, `activeKilocalories`, `moderateIntensityDurationInSeconds`, `vigorousIntensityDurationInSeconds`, `restingHeartRateInBeatsPerMinute`, `averageStressLevel`, `bodyBatteryChargedValue`, `bodyBatteryDrainedValue`, `durationInSeconds`.
- `ClientSleep`: `userId`, `summaryId`, `calendarDate`, `durationInSeconds`, `deepSleepDurationInSeconds`, `lightSleepDurationInSeconds`, `remSleepInSeconds`, `awakeDurationInSeconds`, `overallSleepScore` (`{ value, qualifierKey }`), `validation`.
- `ClientHRVSummary`: `userId`, `summaryId`, `calendarDate`, `lastNightAvg`, `lastNight5MinHigh`. ⚠️ **Non c'è uno «stato HRV» di Garmin** (la spec lo nominava): non si salva.
- Il **livello** di Body Battery sta solo in `ClientStress` (endpoint *Stress*): non lo prendiamo. Della giornata salviamo `carica`/`scarica` di `ClientDaily`.
- Backfill: `GET /rest/backfill/dailies|sleeps|hrv?summaryStartTimeInSeconds=…&summaryEndTimeInSeconds=…`, risposta 202 (come `activities`).
- Portale, *Endpoint Configuration*: «HEALTH - Dailies», «HEALTH - Sleeps», «HEALTH - HRV Summary».

### Decisioni (rulings del piano)
- **Giorno** = `calendarDate` di Garmin, così com'è (è già il giorno locale dell'atleta; per il sonno è il giorno del risveglio).
- **Ore di sonno** = `deep + light + rem` (secondi → ore); se sono tutti assenti, `durationInSeconds`. Il sonno sveglio non conta.
- **Più invii dello stesso giorno**: vince l'ultimo arrivato per quella colonna (Garmin rimanda la giornata man mano che si riempie); ogni invio tocca solo la sua colonna.
- **Finestra del riferimento**: i 28 giorni **prima della fila** di giorni storti (il calo non abbassa la sua stessa media). Con meno di 14 valori: niente segnale e «—». ⚠️ La «media 4 sett.» della card è invece sui 28 giorni mostrati, notti storte comprese: è un po' più bassa del riferimento del segnale (1–2% per un calo di 3 giorni). In Home la lettura è di 31 giorni: per file lunghe il riferimento si accorcia (ne servono comunque 14).
- **Voce vuota**: un riepilogo senza nessun campo che teniamo (`{}`) non riscrive la colonna, è «saltata».
- **«Di fila»**: 3 giorni consecutivi che finiscono nell'ultimo giorno con un dato, e quell'ultimo giorno è **oggi o ieri**; un giorno senza dato rompe la fila. Se la fila è più lunga, il testo dice quanti giorni (fino a 14).
- **Soglie**: HRV oltre il 10% sotto la media; FC a riposo oltre 5 battiti sopra; sonno sotto 6 ore (soglia fissa, senza riferimento).
- **Si salva solo** con collegamento `attivo` e permesso `HEALTH_EXPORT`. Atleta eliminato → `scollegaAtleta`. Solo i campi elencati, nient'altro dal payload.
- 🔴 **Mai peso né composizione corporea** (regola del committente): nessun Push `bodyComps`, nessun backfill `bodyComps`.
- Nessuna push per i segnali: si leggono in «Da guardare». Il foglio «Come stai» non mostra numeri Garmin. Colori: nessuno nuovo, le voci Garmin sono grigie.

### Trappole
- 🔴 I test che importano file Deno usano un `import(/* @vite-ignore */ percorso)` con percorso **non letterale**, così `tsc -b` non li segue: una volta ha rotto `npm run build` (29/10/2026).
- Il chunk `index` è ora ~598 KB (+4 KB): `recuperoGarmin` è importato in modo statico in `Home`. Accettato; la card, invece, è pigra.

### ⚠️ DA VERIFICARE al primo Push vero
- Le **chiavi del corpo**: ✅ `dailies` verificata il 29/10/2026; `sleeps` e `hrv` ancora da vedere. Se `garmin_giornate` resta vuota, guardare **prima** il portale (*Endpoint Configuration*: indirizzo ed «enabled» sulle righe *HEALTH*), poi i log di `garmin-webhook` («N di recupero»).

### Passi del committente, in ordine
1. Portale, *Endpoint Configuration*: attivare «HEALTH - Dailies», «HEALTH - Sleeps», «HEALTH - HRV Summary», stesso indirizzo del webhook.
2. `supabase functions deploy garmin-webhook --no-verify-jwt` e `supabase functions deploy garmin-auth --no-verify-jwt`.
3. Scollegare e ricollegare Garmin sull'atleta di prova (parte il backfill di 30 giorni), poi: `select giorno, giornata is not null as g, sonno is not null as s, hrv is not null as h from garmin_giornate order by giorno desc limit 10;`
4. Aprire la scheda dell'atleta di prova e il suo profilo: card «Recupero».

- **18/11/2026 — portale aggiornato a PUSHFIT**: icona `https://pushfit.it/web-app-manifest-192x192.png`,
  sito e privacy su `pushfit.it`. Redirect URI e webhook **non toccati** (sono di Supabase).

## La sezione Recupero della scheda atleta (26/11/2026)

Richiesta del committente: rifare la card nello stile della scheda ridisegnata e mostrare più
dati («in base a quello che propongono le altre app e a quello che vogliono i coach»). Spec
`docs/superpowers/specs/2026-11-26-recupero-garmin-scheda-design.md`, piano
`docs/superpowers/plans/2026-11-26-recupero-garmin-scheda.md`, lavagna
`tools/design-garmin-scheda/index.html` (proposta 1). Niente migrazioni.

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Tutto ciò che la sezione mostra, già calcolato (`riepilogoRecupero`, `etichettaGiorno`, `segno`, `GIORNI_LETTURA`) | `src/lib/riepilogoRecupero.js` |
| La sezione a tessere | `src/components/CardRecupero.jsx` (pigra) |
| Lettura di 42 giorni + «Come stai» di oggi | `AthleteDetail.jsx` (`riepilogo`, `pRecupero` fuori da `pDati`) |
| Test | `riepilogoRecupero` in `recuperoGarmin.test.js`, `CardRecupero.test.jsx`, `AthleteDetailRecupero.test.jsx` |

### Decisioni
- **La frase, non un punteggio 0–100** (scelta del committente): dice cosa non va e da quante notti.
- **Tinta e colonnine arancioni solo per HRV, FC, sonno con un segnale** di `segnaliRecupero`.
  Body Battery (carica della notte) e stress non hanno una soglia: mai tinti, niente soglie inventate.
- **La media** di una tessera: i 28 giorni prima della fila del suo segnale; senza segnale, i 28
  prima dell'ultimo giorno con un dato (notti basse comprese). Meno di 14 valori: niente media,
  e la frase dice «Servono 15 notti… ne ha N» (14 valori PRIMA dell'ultima notte: 15 in tutto;
  N è la metrica più avanti, contata come la conta la media).
- **Dati fermi**: se l'ultimo dato di tutta la sezione è più vecchio di ieri, la frase dice «Nessun
  dato dall'orologio dopo lun 19» e non «nella norma». Ogni tessera col dato non di stanotte dice il giorno.
- **HRV più vecchio di 7 giorni: niente tessera** (decisione del committente, 07/12/2026,
  `HRV_GIORNI_MAX` di `riepilogoRecupero.js`). Vale per Garmin e Apple Watch. Nato con Giovanni
  (Apple Watch): un solo HRV, del 13/11, stava in grande il 07/12 e si leggeva come attuale. Le altre
  tessere restano col loro giorno; se l'HRV vecchio era l'unico dato, la sezione sparisce.
- **Zero = manca**: 0 ore di sonno (orologio tolto) e Body Battery 0 sono dati assenti, anche per i
  segnali della Home (`METRICHE` di `recuperoGarmin.js`); una fase del sonno a 0 non compare.
- **«Come ha detto di stare»**: solo la risposta di oggi, **a parole** (regola di `comeStai.js`).
- Il cursore sulla normalità è stato provato e scartato («poco intuitivo»), la linea dei 28 giorni pure.
- Garmin non manda la sequenza delle fasi del sonno, solo i totali: niente grafico a scalini.

### ⚠️ Trappole
- 🔴 `riepilogoRecupero` sta in un file suo **apposta**: `recuperoGarmin.js` è importato in modo
  statico dalla Home e finisce nel chunk `index`. Messo lì, `index` cresceva di 3 KB (misurato:
  639,87 → 643,06 KB). Nel file a parte `index` resta a 639,7 KB.
- La scheda legge **42 giorni** (`GIORNI_LETTURA`), non 28: con 28 la media non avrebbe abbastanza
  giorni prima di una fila di notti storte.
- Nel demo le giornate di Sara finiscono ieri: la colonnina di oggi è vuota, ed è giusto così.

## Il coach collega il suo Garmin (18/11/2026)

Il coach si allena anche lui (`home-coach.md`). Prima lo staff era rifiutato apposta in tre punti;
ora vale la regola «**staff solo con una riga attiva in `athletes`**» (lì sono legati collegamento,
attività e invii), senza toccare schema né policy (`stato_garmin` ammette già `atleta = auth.uid()`).
- **App**: `puoCollegareGarmin({ role, simulando, haProfilo })` di `src/lib/garmin.js`. In Impostazioni
  lo staff legge la propria riga `athletes`; l'atleta no. L'admin in «Simula atleta» resta senza riga
  Garmin. Il consenso privacy resta su `atletaVero`.
- **Server**: `haProfiloAtleta(client, id)` in `_shared/garminRegole.ts`. `garmin-auth` e
  `garmin-training` (`invia_workout`) rifiutano lo staff **solo se non ha il profilo atleta**
  (403 «… da un account con il profilo atleta»); l'atleta non fa letture in più.
- ✅ **Pubblicate il 18/11/2026** (sì del committente): `garmin-training` e `garmin-auth`
  (`--no-verify-jwt`), `send-reminders`; senza accesso rispondono 401. Sul telefono la riga arriva
  con l'aggiornamento dell'app che contiene questo lavoro (sul web dopo `app:main`).
- **Recupero giornaliero** (`recuperaAttivitaGarmin` in `App.jsx`): ora per tutti i ruoli
  (`recuperoPerRuolo`), altrimenti al coach un invio perso di Garmin non tornava mai. Lo staff
  senza profilo riceve 403 e il giorno si segna fatto.
- **Mai un avviso a sé stesso**: quando Garmin completa da solo l'allenamento del coach,
  `garmin-webhook` chiama `coach_notification`; `destinatariNotificaCoach` (`_shared/staff.ts`)
  ora toglie dai destinatari chi si è allenato (`send-reminders` pubblicata il 18/11/2026).
- ⚠️ Rimasto aperto (minore): `scollega` di uno staff la cui riga `athletes` è nel cestino dà 403;
  i token restano finché non passa la cancellazione.
- Test: `garmin.test.js`, `garminServer.test.js`, `staffServer.test.js`, `ImpostazioniGarmin.test.jsx`.

## La corsa nel dettaglio (01/12/2026)
> Spec: `docs/superpowers/specs/2026-12-01-corsa-garmin-dettagli-design.md`; piano:
> `docs/superpowers/plans/2026-12-01-corsa-garmin-dettagli.md`. ✍️ **Codice scritto, in attesa
> di policy, deploy e interruttore** (passi sotto). Schema **non toccato**: tutto sta in
> `garmin_attivita.dati.dettagli` (jsonb), che atleta e suo coach già leggono. Interruttore
> `funzioni_app.nome = 'corsa_garmin'`, **spento** (riga assente = spento).

Il webhook riceve anche il Push `activityDetails` (i campioni nel tempo e i giri) e, **solo per le
corse** (`RUNNING`, `TREADMILL_RUNNING`, `TRAIL_RUNNING`, `TRACK_RUNNING`), li riduce a un
pacchetto piccolo: parziali al km, giri, tre serie per il grafico e la **forma** del percorso,
**senza coordinate**. L'atleta lo vede nel recap («La tua corsa», «Km per km»), atleta e coach
nella scheda workout e nella voce grigia del calendario («Vedi la corsa»), con «Programma e
realtà» quando la corsa era stata mandata all'orologio.

### Cosa c'è, dove
| Cosa | Dove |
|---|---|
| Lettura del Push `activityDetails` (`leggiDettagli`, tipo `Campione`, `CORSA_GARMIN`) | `supabase/functions/_shared/dettagliGarmin.ts` |
| I campioni ridotti a `{ versione: 1, parziali, giri, serie, forma }` (`compattaCorsa`, `ZONA_PRIVACY_M` = 200, `PUNTI_FORMA` = 300, `PUNTI_SERIE` = 200) | `supabase/functions/_shared/compattaCorsa.ts` |
| Il programma mandato all'orologio, un passo per giro (`programmaDaGarmin`, `programmaPerGiri`) | `supabase/functions/_shared/programmaCorsa.ts` |
| Riepilogo e dettagli si **uniscono** in `dati` (`unisciDati`) | `supabase/functions/_shared/unisciDati.ts`, usata da `salva` in `garmin-webhook/attivita.ts` e da `dettagli.ts` |
| Il Push dei dettagli: riga, programma, salvataggio (`gestisciDettagli`) | `supabase/functions/garmin-webhook/dettagli.ts`, chiamata da `garmin-webhook/index.ts` **dopo** i riepiloghi |
| Il riepilogo salva anche `activity_id`, `cadenza_media`, `cadenza_max`, `velocita_max_ms`, `passi` | `supabase/functions/_shared/attivitaGarmin.ts` |
| Backfill `activityDetails` (al collegamento, 30 giorni; al recupero di `sincronizza`, 7 giorni) | `TipoBackfill` in `_shared/garminRegole.ts`, `TIPI_BACKFILL` e `azioneAtleta` in `garmin-auth/index.ts` |
| Logica dell'app: `FUNZIONE_CORSA`, `dettagliCorsa`, `haDettagliCorsa`, `numeriCorsa`, `righeParziali`, `parzialiInBreve`, `confrontoGiri`, `tracciaForma`, `serieDisegnabile` | `src/lib/corsaGarmin.js` |
| Forma, grafico (passo/FC/quota, SVG a mano), parziali, giri | `src/components/corsa/` (`FormaPercorso`, `GraficoCorsa`, `TabellaParziali`, `TabellaGiri`) |
| Il foglio «Vedi la corsa» (pigro) | `src/components/FoglioCorsaGarmin.jsx`; il bottone in `CardDaGarmin` e `FoglioAttivitaGarmin` (da `WorkoutDetail`, `Calendar`, `CalendarioAtleta`) |
| Schede del recap `corsa` e `kmPerKm` | `costruisciRecap`/`recapMinimo` di `src/lib/recapAllenamento.js`, `RecapUI.jsx`, `apriRecap` in `WorkoutDetail` |
| Ambiente di prova: dettagli INVENTATI di `ga-1` (corsa di ieri di Sara, con programma) e `ga-2` (libera, senza), riga `garmin_invii`, interruttore acceso | `src/demoSemi.js` + `src/demoCorsa.json` (generato da `src/lib/__tests__/demoCorsa.genera.js`, confrontato da `demoCorsa.test.js`) |
| Policy: la voce «Attività» (IT) e «Garmin Connect data» (EN) | `public/privacy-policy.html` (versione 2026-12-01) |
| Test | `dettagliGarmin.test.js`, `compattaCorsa.test.js`, `programmaCorsa.test.js`, `unisciDati.test.js`, `corsaGarmin.test.js`, `recapAllenamento.test.js`, `demoCorsa.test.js`, `CardDaGarmin.test.jsx`, `FoglioCorsaGarmin.test.jsx`, `RecapCorsa.test.jsx`, `WorkoutDetailGarmin.test.jsx`, `CalendarioGarmin.test.jsx`, `demoGarmin.test.jsx`, `garminWebhookDettagli.test.js`, `attivitaGarminApp.test.js` |

### Decisioni e costi
- **Forma A** (decisa dal committente): solo la forma del giro, colorata per passo in cinque
  fasce, nessuna mappa di strade. Si tolgono i primi e gli ultimi **200 m**, si proietta in
  metri, si semplifica (≤ 300 punti) e si normalizza in 0–1: **latitudine e longitudine non
  arrivano mai al database**. Tapis roulant o niente GPS: niente forma, le schermate la saltano.
- **I campioni grezzi non si salvano mai.** Il pacchetto sta sotto i 25 000 caratteri per una
  corsa di 2 ore (provato in `compattaCorsa.test.js`).
- **Ordine d'arrivo**: se i dettagli arrivano prima del riepilogo, la riga nasce dal `summary` che
  portano dentro, per lo stesso `gestisci` del riepilogo (una riga, un completamento, una
  notifica). Il riepilogo che arriva dopo trova la riga e non riabbina.
- **Programma e realtà** solo se: l'assegnazione abbinata ha una riga `garmin_invii` in stato
  `inviato`, la `firma` coincide con quella del workout di **oggi** (cambiato dopo l'invio =
  l'orologio ha eseguito un'altra cosa, niente confronto), e i giri sono **esattamente** quanti i
  passi del programma espanso (ripetute comprese). Se no, solo i giri: meglio niente che un
  abbinamento sbagliato. Tolleranza: ±5 s/km oltre i limiti del passo chiesto; zone, «Libero»,
  «Gara», «All out» si mostrano senza giudizio. Il confronto non va nel recap (è una festa).
  Dal 02/12/2026 (scelta del committente): l'esito **colora il passo fatto** (verde dentro,
  arancione fuori) con una riga di legenda sotto, **niente pallino** — stava solo su alcune
  righe e sbilanciava la colonna. E i passi senza obiettivo mostrano la parola del coach
  («Camminata», «Da fermo»…): all'orologio vanno come `OPEN` e la parola resta solo in testa
  alla `description`, da cui `programmaDaGarmin` la ripesca (`etichetta`, solo fra le parole
  ammesse dal builder, mai le note).
- **Interruttore** `corsa_garmin` come Scarpe e Team (`useFunzione`). Spento = nessuna scheda nel
  recap, nessun «Vedi la corsa»; **il server salva comunque** i dettagli (servono alla prova).
- Il recap legge l'attività **quando si apre**: se i dettagli non sono ancora arrivati, le due
  schede non ci sono (nessun «in arrivo»), e la corsa resta in «Vedi la corsa».
- **Demo**: i dettagli stanno in un JSON statico perché `demoSemi.js` non deve importare da
  `supabase/functions/` per la corsa (codice del server nel bundle). Il JSON non è scritto a mano:
  lo produce `compattaCorsa` su campioni inventati, e il test lo rigenera e lo confronta
  (`RIGENERA_DEMO_CORSA=1 npx vitest run src/lib/__tests__/demoCorsa.test.js` per riscriverlo).
  Il JSON non finisce in `dist` (verificato il 01/12 cercando la `firma` nei chunk).
- **Il calendario legge i dettagli solo all'apertura** (revisione finale, 02/12/2026):
  `leggiAttivitaPeriodo` non scarica `dati` intero, solo i numeri del riepilogo
  (`CAMPI_RIEPILOGO`, colonne JSON `fc_media:dati->fc_media`…) più
  `dettagli_v:dati->dettagli->versione`, che decide «Vedi la corsa» (`haDettagliCorsa`).
  `FoglioCorsaGarmin` scarica `dati->dettagli` di quella corsa sola (`leggiDettagliCorsa`), con
  «Carico la corsa…» e un messaggio se fallisce. La scheda workout legge la riga intera, come
  prima. ⚠️ Un campo di `dati` nuovo letto da un foglio del calendario va aggiunto a
  `CAMPI_RIEPILOGO`. La demo (`src/supabaseDemo.js`, `colonnaJson`) capisce le stesse colonne.
- **L'altitudine della serie è RELATIVA** al punto più basso (0,1 m, `calcolaSerie`): al grafico
  basta il profilo, la quota vera direbbe dove si corre. Il dislivello dei parziali viene dai
  campioni, non dalla serie.
- «Km per km» del recap mostra al più 10 righe (`parzialiInBreve`): la scheda non scorre. I primi
  km, poi sempre il più veloce e l'ultimo, con «⋯» fra i salti e «Altri N km in “Vedi la corsa”».
- `dettagliCorsa` rifiuta un pacchetto vuoto: servono parziali, un grafico disegnabile o una
  forma. Dal calendario la versione non basta a saperlo: il foglio lo scopre all'apertura e dice
  che non riesce a caricare i dettagli.

### I passi riconosciuti dal ritmo (09/12/2026)
Primo Push vero letto il 09/12: **nessuna** delle 8 corse con i dettagli ha il `programma` (nessuna
partita da «Invia all'orologio», o arrivata prima del codice). E l'orologio chiude un giro **a ogni
km anche dentro un passo** (riscaldamento di 2 km = 2 giri; una ripetuta di 3,5 km = 4 giri), più un
giro di pochi secondi in coda allo stop: giri ≠ passi quasi sempre. Garmin Connect sa a quale passo
appartiene ogni giro (scheda «Ripetute»); a noi arrivano solo tempo, distanza, passo e FC del giro.

Quindi `passiDaGiri` (`src/lib/passiCorsa.js`) **indovina i passi dal ritmo**: giri entro il 12% del
più veloce = ripetute (di fila = una sola), lenti in mezzo = recuperi, in testa e in coda
riscaldamento e defaticamento; un giro < 30 s si attacca al precedente; il recupero attaccato al
riscaldamento o al defaticamento si stacca se ha la stessa durata (±3 s) dei recuperi in mezzo o un
salto di passo del 30%. `null` (resta la lista dei giri) se: meno di due ripetute, recupero meno del
15% più lento della ripetuta più lenta, recupero più lungo di 1,5 × la ripetuta più lunga.
Provato sulle 8 corse vere: le 2 a ripetute raggruppate come Garmin, le 6 facili restano lista
(il primo tentativo ne scambiava 2 per ripetute: sono nei test).
`TabellaPassi` (`src/components/corsa/`) le mostra in «Vedi la corsa», sezione «Ripetute», dopo i
numeri, al posto di «Giri»; un passo di più giri si apre (freccia) e mostra i giri. Con il
`programma` resta «Programma e realtà» come prima. Tutto dietro l'interruttore `corsa_garmin`.

### I giri esatti dal file FIT (09/12/2026)
> Piano: `docs/superpowers/plans/2026-12-09-giri-fit-garmin.md`. ✅ **Attivo dal 09/12/2026**:
> `garmin-webhook` pubblicato; nel portale (Endpoint Configuration) **ACTIVITY - Activity Files**
> acceso con lo stesso indirizzo di Activity Details (nessuna scelta del formato: arriva FIT).
> Provato dal vivo col **Summary Resender** del portale (ActivityFile + User ID Garmin dell'atleta):
> la corsa del 09/12 (`25341515278`) ha dato, passo per passo, gli stessi numeri di Garmin Connect.
> Schema non toccato.

Perché: i giri ricostruiti dai campioni sbagliano di ~1,5 s i confini (3:45 contro 3:43.7 di Garmin
Connect, recuperi 1:29 contro 1:30.0), e i passi si devono indovinare dal ritmo. Il FIT ha, per giro,
`totalTimerTime` e `totalDistance` esatti, `intensity` e `wktStepIndex`.

| Cosa | Dove |
|---|---|
| Giri dal `lap` del FIT (`giriDaLap`: `tempo_s` col decimale, `tipo` da `intensity`, `step` = `wktStepIndex`), la notifica (`leggiFileAttivita`, `urlFileValido`), le fusioni (`tieniGiriFit`, `conGiriFit`) | `supabase/functions/_shared/giriFit.ts` |
| La decodifica con `npm:@garmin/fitsdk@21.223.0` (`decodificaGiri`) — unico file che importa l'SDK | `supabase/functions/_shared/fitGarmin.ts` |
| Download col token (`scaricaFile`) | `supabase/functions/_shared/garmin.ts` |
| La voce: collegamento attivo, riga di una corsa già esistente, token, download, giri in `dati.dettagli.giri` con `giri_fonte: 'fit'` | `supabase/functions/garmin-webhook/fileFit.ts`, chiamata da `index.ts` DOPO riepiloghi e dettagli |
| `activityDetails` che arriva dopo non rimette i giri ricostruiti | `tieniGiriFit` in `garmin-webhook/dettagli.ts` |
| L'app: giri con `step` → passi esatti (`passiDalFit` in `passiDaGiri`, `esatto: true`), tempi coi decimi (`tempoGiro(s, decimi)`), nota «Passi dell'allenamento eseguito sull'orologio» | `src/lib/passiCorsa.js`, `src/lib/corsaGarmin.js`, `TabellaPassi`, `TabellaGiri` |
| Test (con un FIT vero scritto e riletto dall'SDK, devDependency; alias `npm:` in `vitest.config.js`) | `giriFit.test.js`, `passiCorsa.test.js`, `FoglioCorsaGarmin.test.jsx` |

- 🔒 Il token dell'atleta va solo a `https://*.garmin.com` (`urlFileValido`): un Push falso con un
  indirizzo nostro non se lo porta via. Il `callbackURL` non va mai nei log.
- Dal FIT si tengono SOLO i giri: niente coordinate, niente campioni, il file non si salva.
- La versione dell'SDK sta in DUE posti (`fitGarmin.ts` e l'alias di `vitest.config.js`, più `package.json`).
- ⚠️ Limiti: il FIT che arriva PRIMA della riga del riepilogo si salta (restano i giri ricostruiti);
  stessa corsa lettura-scrittura di `dati` dei dettagli. Le corse già arrivate non hanno il FIT:
  nessun backfill chiesto (da vedere se Garmin lo offre per `activityFiles`).
- ✅ Verificato il 09/12/2026: nomi dei campi della notifica, `garmin_id` = la riga giusta, download
  col Bearer, `lapMesgs` con `intensity` e `wktStepIndex` dal Forerunner 965.
- **Precisione** (scoperta confrontando con Garmin Connect): si salvano millisecondi e centimetri,
  e il passo del giro viene da `enhancedAvgSpeed` (come Garmin Connect), non da tempo/distanza.
  Arrotondare ogni giro ai decimi o al metro dava 9:49.5 invece di 9:49.4 e passi dei recuperi
  sbagliati di 1–3 s. Resta un decimo sul defaticamento (7:56.6 contro 7:56.5: 299,424 + 177,128 =
  476,552): Garmin calcola il passo intero per conto suo. Accettato.
- **Per rimandare un FIT** (dopo una correzione): portale → Summary Resender → ActivityFile + User ID
  Garmin (`garmin_collegamenti.garmin_user_id`), ultime 24 ore.
- Corsa libera (nessun allenamento sull'orologio): giri esatti, passi ancora dal ritmo.

### ⚠️ Limiti noti (dalle revisioni)
- 🔴 **Corsa fra riepilogo e dettagli**: `salva` (attivita.ts) e `dettagli.ts` fanno
  lettura → unione → scrittura di `dati`, non un `dati || nuovi` atomico: servirebbe una RPC,
  cioè una migrazione (schema congelato). Due Push della stessa attività **nello stesso istante**
  possono perdere l'uno l'altro. Rimedio, best-effort: il recupero di `sincronizza` (garmin-auth)
  chiede anche il backfill `activityDetails` degli ultimi 7 giorni, che li rimette; se Garmin
  rifiuta quel backfill (finestra, 409) i dettagli persi restano persi.
- `dettagli.ts` non ricontrolla `athletes.deleted_at` quando la riga di `garmin_attivita` esiste
  già: aggiorna i dettagli anche di un atleta nel cestino (la riga sparisce con la cancellazione
  vera). Quando la riga non c'è passa da `gestisci`, che il controllo lo fa.
- Il programma si confronta solo se il workout **non è stato cambiato dopo l'invio** (firma) e se
  i giri sono **uguali** ai passi: un giro in più premuto a mano, o un passo saltato
  sull'orologio, e il confronto non c'è.
- La forma è disegnata da campioni ogni pochi secondi: su una pista o un anello ripetuto le
  linee si sovrappongono (è il giro vero, non un errore).

### ⚠️ DA VERIFICARE al primo Push vero
- I **nomi dei campi** di `samples` e `laps` (`dettagliGarmin.ts`, presi dallo Swagger
  `ClientActivityDetail`): `startTimeInSeconds`, `totalDistanceInMeters`, `speedMetersPerSecond`,
  `heartRate`, `elevationInMeters`, `stepsPerMinute`, `latitudeInDegree`, `longitudeInDegree`,
  `timerDurationInSeconds`.
- Il **suffisso `-detail`** del `summaryId` dei dettagli: il `garmin_id` si ricava dal `summary`
  interno o togliendo il suffisso. Se è diverso, due righe per la stessa corsa.
- Il **limite del backfill `activityDetails`** (finestra massima, 409 per i doppioni).
- **Quanto passa fra i due Push** (riepilogo e dettagli), dai log di `garmin-webhook`: se i
  dettagli arrivano spesso minuti dopo, l'atleta che tocca subito la push vede il recap senza le
  due schede, e si riparla di trattenere la push.
- **Giri contro passi del programma**: il confronto vuole giri **==** passi. Al primo Push vero
  va loggato il numero di giri accanto alla lunghezza del programma, e il tempo fra il Push del
  riepilogo e quello dei dettagli. Garmin registra spesso un **giro in più in coda** (il tratto
  dopo l'ultimo passo, fino allo stop): se succede, il confronto non c'è mai, e va deciso se
  ignorare l'ultimo giro corto.
- ✅ Il foglio `FoglioGarmin.jsx` non dice più «Non le tracce GPS dei percorsi.» (02/12/2026):
  ora «Del percorso solo la forma, senza partenza e arrivo: nessuna coordinata salvata.», e la
  policy non si contraddice più («non raccoglie la posizione del tuo telefono», rimando alla
  sezione 3). Testo pubblico nell'app: va col sì alla policy.

### Pesi (build del 01/12/2026)
| Chunk | Prima del piano (`da6d9e5`) | Dopo | Δ |
|---|---|---|---|
| `index` | 639,94 KB | 640,02 KB | +0,08 |
| `WorkoutDetail` | 127,00 KB | 127,60 KB | +0,60 |
| `RecapDati` (il chunk di `RecapUI`) | 25,27 KB | 26,99 KB | +1,72 |
| `FoglioCorsaGarmin` (pigro, nuovo) | — | 6,33 KB | — |
| `TabellaParziali` · `corsaGarmin` (pigri, nuovi, condivisi con il recap) | — | 5,14 · 3,03 KB | — |

⚠️ `index` era **già sopra il limite di 620 KB prima di questo piano** (639,94 KB a `da6d9e5`, e
lo stesso a `2ba5cb1`): non l'ha portato su questo lavoro, che aggiunge 0,08 KB. Va ritrovato
chi l'ha fatto salire dai ≈616 KB del 03/11 (CLAUDE.md §2): è un debito a parte.

### Passi del committente, in ordine
1. Approvare il testo della policy (`public/privacy-policy.html`, voce «Attività» e la voce
   inglese «Garmin Connect data», versione 2026-12-01) e pubblicarlo (`git push origin app:main`,
   **solo su sua richiesta**). Va pubblicata **prima** del passo 4.
2. `supabase functions deploy garmin-webhook --no-verify-jwt` e
   `supabase functions deploy garmin-auth --no-verify-jwt`.
3. `insert into funzioni_app (nome, stato) values ('corsa_garmin', 'admin') on conflict (nome) do nothing;`
   (un dato, non una migrazione): accesa solo per gli admin.
4. Portale Garmin, *Endpoint Configuration*: accendere **«ACTIVITY - Activity Details»** con lo
   stesso indirizzo del webhook.
5. Una corsa vera; poi
   `select garmin_id, length(dati::text), dati->'dettagli'->'parziali' from garmin_attivita order by ricevuto_at desc limit 3;`
   e i log di `garmin-webhook` (tempo fra riepilogo e dettagli, «dettagli di corsa N salvati»).
6. `update funzioni_app set stato = 'tutti' where nome = 'corsa_garmin';`
7. Valutare l'etichetta privacy di App Store Connect (con le coordinate non salvate,
   probabilmente «Posizione» non serve) e la dichiarazione al programma sviluppatori Garmin.

## La schermata «Collega il tuo orologio» (06/12/2026)
> Spec `docs/superpowers/specs/2026-12-06-collega-orologio-design.md`, piano
> `docs/superpowers/plans/2026-12-06-collega-orologio.md`. Chiesta dal committente: Garmin e Apple
> Watch insieme (B), sopra la Home (A).

- Una schermata intera sopra la Home invita a collegare **Garmin Connect** e **Apple Watch**
  (questo solo dove `useDispositivi` lo mostra già: iPhone, Salute, interruttore `apple_watch`).
  «Garmin Connect» / «Apple Watch» aprono i fogli del consenso di sempre; «Più tardi» e la X
  («Chiudi», tasto indietro Android) chiudono.
- **Una volta per account su quel dispositivo**: `pushfit_collega_orologio_<uid>` (`src/lib/collegaOrologio.js`).
  Chi aveva già l'app non ha la chiave → la vede alla prima apertura aggiornata; chi si iscrive la vede
  appena arriva in Home dopo consenso e profilo. Su un telefono nuovo la rivede (accettato).
- Non compare: fuori da `/`; a chi è già collegato a uno dei due, Garmin «da ricollegare» compreso
  (chiave scritta); in «Simula atleta» e al coach senza profilo atleta; se lo stato Garmin non si legge,
  anche con Apple Watch disponibile (chiave **non** scritta, si riprova alla prossima apertura; dal 10/12/2026).
- **Turno con le notifiche**: mai nella stessa apertura dell'invito alle notifiche. Il foglio delle
  notifiche, quando compare, chiama `segnaInvitoMostrato()`; la schermata dell'orologio, quando
  compare, prende `usaApertura()`. Non basta `usaApertura` da solo: consenso e profilo lo prendono,
  e dopo la registrazione l'orologio va mostrato lo stesso.
- `useDispositivi` restituisce ora anche `pronto` (ha letto Garmin, Salute e l'interruttore Apple),
  `garmin` e `apple`: la schermata decide una volta, senza comparire e sparire.
- `App.jsx` monta `CollegaOrologio` **pigra** dentro `OrologioSeServe`, che legge la chiave **una
  volta** per utente: rileggerla a ogni render smonterebbe il foglio di Garmin appena aperto dalla
  schermata (che scrive la chiave). Peso su `index`: +0,8 KB (646,67 → 647,47 KB, 06/12/2026).
- Testo: all'atleta «… e il tuo coach vede come sono andati»; allo staff solo la prima metà.
- Correzioni della revisione (06/12/2026): uscendo dalla Home la schermata chiude i fogli aperti da lei
  (`chiudiFogli` di `useDispositivi`): sul telefono il ritorno da Garmin porta a `/profile/dispositivi`,
  e il foglio della sua copia, fermo a «Non collegato», restava sopra. Le conferme dei fogli («Scollegare
  Apple Watch?») le mostra la schermata stessa con `CustomConfirm`. Il turno con le notifiche vale nei due
  sensi: `segnaOrologioMostrato`/`orologioMostrato`, guardato dal foglio delle notifiche DOPO l'attesa del
  permesso. Test di `pronto` in `src/__tests__/useDispositiviPronto.test.jsx`.
- **Toccare una riga non la segna vista** (richiesta del committente, 06/12/2026: «ho cliccato su Apple
  Watch, volevo Garmin, premo X e mi sparisce l'avviso»). La riga apre il foglio e la schermata si fa da
  parte (`foglioAperto` di `useDispositivi`); chiuso il foglio con la X, ricompare. La chiave si scrive con
  «Più tardi», con la X della schermata, o quando parte davvero il collegamento: `useDispositivi` chiama
  `onCollegaAvviato` all'inizio di `collegaGarmin` e `collegaApple`. ⚠️ Serve anche perché lo stato
  Garmin di questa copia non si rilegge dopo il ritorno: senza la chiave, tornati in Home, la schermata
  ricomparirebbe a chi si è appena collegato.
- 🔴 **Dal 09/12/2026 la chiave si scrive APPENA la schermata compare** (segnalazione: «continua ad
  arrivare l'avviso per abilitare l'orologio»). Prima si scriveva solo con «Più tardi», la X o «Collega»:
  chi toccava una riga e poi chiudeva l'app (o la lasciava in un altro modo) la ritrovava a ogni apertura.
  Il ritorno dopo la X di un foglio resta, ma solo in quella apertura: lo decide lo stato `chiusa` del
  componente, e `OrologioSeServe` legge la chiave una volta sola.
- **Dal 09/12/2026 solo nell'app nativa**: nel browser (sito, anche da telefono) non compare. Lo decide
  `OrologioSeServe` in `App.jsx` con `Capacitor.isNativePlatform()`, così il chunk non si scarica nemmeno.
- I bottoni «Collega» dei due fogli sono **scuri con filo d'oro** (`.bottone-filo-oro` in `src/index.css`,
  06/12/2026, variante C di `tools/design-bottone-apple/`): il giallo pieno era «un pugno in un occhio».
- ⚠️ **La correzione del 09/12 NON è nella 1.2.7**: la build è `37b4c29` (08/12 sera), `f313abd` è del
  09/12 alle 12:25. Chi ha la 1.2.7 e lascia la schermata senza «Più tardi», la X o «Collega» la ritrova a
  ogni apertura finché non arriva la **1.2.8** (verificato con `git merge-base`, 10/12/2026).
- 🔴 **Dal 10/12/2026 non compare a chi ha Garmin collegato** (segnalazione: «continua ad apparire anche
  se l'orologio è stato collegato»). Due buchi in `decidi`: Garmin **«da ricollegare»** (token scaduti:
  l'atleta l'ha collegato) dava «mostra», ora «collegato»; e con lo stato Garmin **non leggibile** (rete
  giù) su iPhone con Apple Watch proponeva solo Apple Watch e, dal 09/12, si segnava vista: ora «niente»,
  si riprova alla prossima apertura. Il «Da ricollegare» resta nel profilo.
- Lasciato com'è (minore): chi non avrà mai la chiave (coach senza profilo, «Simula atleta») carica la
  schermata pigra a ogni avvio senza vederla.
- ⚠️ Nell'ambiente di prova `demo:atleta` la sessione ha `adminRoleOverride = athlete` («Simula
  atleta»), quindi la schermata non compare: per vederla si toglie il flag dal localStorage.

## 9-segnali-leggeri. La Home coach legge solo i tre valori dei segnali (20/12/2026)
- Controllo privacy: `leggiGiornateFra` di `recuperoGarmin.js` scaricava un mese di `giornata`, `sonno` e `hrv`
  interi di tutti gli atleti (passi, calorie, stress, Body Battery, fasi del sonno) per mostrare tre segnali.
- Ora `COLONNE_SEGNALI` chiede `giornata->fc_riposo`, `sonno->ore`, `hrv->media_notte` (PostgREST legge dentro il
  jsonb) e `rimontaSegnali` li rimette nella forma di sempre per `unisciGiornate` e `METRICHE`. Una riga intera
  (l'ambiente di prova) passa com'è. `leggiGiornate` (un atleta, scheda e report) resta com'era.
- Test in `recuperoGarmin.test.js`, visto fallire rimettendo le colonne intere. Non provato sul database vero.
