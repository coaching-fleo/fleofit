# Database: modello dati, cron, backup, Edge Function, RLS

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 4. Modello dati (Supabase)

Progetto Supabase: `riyqtcssllupakjtoehj`.

### Tabelle

**`athletes`** — profilo atleta, `id` = `auth.users.id`
`id, name, surname, birth_date, weight, height, photo_url, notes, instagram_url, strava_url, deleted_at`
- Soft delete via `deleted_at` (le query filtrano `.is('deleted_at', null)`).
- `notes` = la nota che il coach scrive **per** l'atleta.
  ⚠️ **NON è privata, ed è voluto** (confermato dal committente il 27/08/2026): `AthleteDetail`
  è anche `/profile` e la rende senza guardia di ruolo, quindi l'atleta la legge — e la può
  modificare — sulla propria scheda. Versioni precedenti di questo documento la chiamavano
  "nota privata del coach": era sbagliato, non è un difetto da correggere.
  ⚠️ **Dal 27/08/2026 codifica anche lo stato «in pausa»** nel prefisso `[PAUSA: yyyy-MM-dd]`,
  con lo stesso meccanismo dell'RPE dentro `athlete_workouts.notes`: chi legge o scrive questo
  campo passa da `src/lib/pausa.js` (`parseNotePausa` / `formatNotePausa`), mai dal valore
  grezzo. Un `.update({ notes })` diretto **cancella la pausa in silenzio** (§9-decies).
- `instagram_url` contiene solo lo **username** (validato `^[a-zA-Z0-9._]{1,30}$`), `strava_url` una URL completa.

**`workouts`** — il "template" del workout
`id, title, date, sections (jsonb), coach_notes`
- `sections` è il cuore del sistema, vedi §5.
- `date` è la data "nominale" del workout; la data reale per l'atleta sta su `athlete_workouts.completed_date`.

**`athlete_workouts`** — assegnazione atleta↔workout (tabella pivot, è **qui** che sta lo stato)
`id, athlete_id, workout_id, completed_date, status ('pending'|'completed'), notes, voice_note_url`
- `notes` codifica l'RPE nel testo: `[RPE: 7/10]\ntesto libero`
  → helper `parseNotesAndRpe()` / `formatNotesWithRpe()` (⚠️ **duplicati in 3 file**).
- `voice_note_url`: la "cancellazione" è **soft** — si appende `#deleted=<timestamp>` all'URL;
  `isVoiceNoteValid()` filtra quelli marcati.

**`personal_records`** — `id, athlete_id, exercise, value, date`

**`note_estratte`** — ✅ **applicata il 09/10/2026** a mano dal SQL editor (eccezione autorizzata alla regola 0-bis)
`athlete_workout_id (PK, FK → athlete_workouts ON DELETE CASCADE), athlete_id (FK → athletes ON DELETE CASCADE), data, impronta, versione, estrazione jsonb, creato_at`
- I dati ricavati dalle note degli atleti (scheda-atleta.md §9-dalle-note). La scrive SOLO la Edge Function `estrai-note` con la chiave di servizio; la leggono SOLO gli admin (una policy `ALL`, `USING` e `WITH CHECK` con le 5 email). L'atleta non legge i propri estratti.
- File: `supabase/schema/note_estratte_2026-10-09.sql`. Finché non è applicata, `leggiEstratti` riconosce la tabella mancante (`42P01`/`PGRST205`, come i PR) e la sezione **non compare affatto**, né parte l'IA: una build da `app` si può archiviare senza mostrare un errore a ogni coach (revisore App Store compreso).

**`notifications`** — `id, user_id, title, message, route, is_read, created_at`
- Realtime attivo su INSERT/UPDATE in Home (`supabase.channel('public:notifications')`).

**`push_subscriptions`** — `id, user_id, endpoint, auth, p256dh, badge_count`
- `auth === 'capacitor_ios'` distingue i token FCM nativi dalle subscription Web Push.
- `endpoint` è la chiave di upsert (`onConflict: 'endpoint'`).

**`invitation_codes`** — `id, code, is_active, created_by, used_by, used_by_email, used_at, created_at`

**`tv_sessions`** — `code (4 cifre), workout_id, athlete_id, updated_at`

### Storage buckets
- `athlete-photos` — foto profilo (pubbliche)
- `voice-notes` — note vocali coach↔atleta; gli audio "live walkie-talkie" si **auto-eliminano dopo 60s**

### Edge Functions
- **`estrai-note`** (pubblicata il 09/10/2026; Zero Data Retention attiva su Groq) — `POST { athlete_id }`, solo admin. Legge le note dell'atleta, manda le mancanti a **Groq soltanto** (niente riserva Gemini: le note sono parole degli atleti) e salva in `note_estratte`. La web app non la chiama. Secret: `GROQ_API_KEY`, `GROQ_MODELLO` facoltativo.
- **`send-reminders`** — 5 modalità via `body.mode`:
  - `morning` / `evening` (cron): promemoria agli **atleti**, personalizzato per nome. ⚠️ **Dal 21/12/2026 niente più «Giorno di Rest»**
    (vedi «Promemoria che chiedono di segnare», in fondo): testi e scelte in `send-reminders/promemoria.ts`.
    Dal 14/12/2026, prima del promemoria e in un `try/catch` suo: `morning` manda gli **auguri di compleanno** (da `athletes.birth_date`, giorno in Italia, 29/02 → 28/02 negli anni non bisestili, firma del primo coach o «PUSHFIT») e il **31/12** la push «Il tuo <anno> con PUSHFIT è pronto» a chi ha almeno 5 allenamenti completati nell'anno; `evening` avvisa ogni coach dei suoi atleti che compiono gli anni **domani**, una notifica sola. Testi in `send-reminders/compleanno.ts`, spec `docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md`.
    ✅ **Pubblicata il 14/12/2026** (versione 88, su richiesta del committente), dal codice salvato (`fbfb8b0`), non dalla cartella di lavoro: lì c'erano modifiche non salvate di altre sessioni. Con lei è partito anche il modo `challenge_sospetto` (`2b008fa`), fermo finché le tabelle della challenge non ci sono. Da controllare nei log: domattina il giro delle 6 UTC (righe «Compleanni:»), stasera alle 20 UTC «Compleanni di domani».
    ⚠️ **Gli account in `ADMIN_EMAILS` sono esclusi** (28/08/2026): questa modalità parla a chi si
    allena («Oggi ti aspetta…»), e il coach riceveva due push al giorno su allenamenti suoi che non
    esistono. L'esclusione toglie anche la riga in `notifications` e il badge, non solo la push.
    Se `listUsers` fallisce si invia **senza** filtro (con un `console.error`): meglio una push di
    troppo al coach che tutti gli atleti senza promemoria. `coach_notification` non è toccata.
  - `immediate` (`record_id`): "Nuovo Allenamento!" all'atleta appena assegnato. Dal 21/12/2026 anche `record_ids`:
    più righe in un giro = **una notifica per atleta** col conto e il periodo (vedi «Più assegnazioni, una notifica»).
  - `voice_note` (`record_id`): "Nuova Nota Vocale!" all'atleta
  - `coach_notification` (`action: 'note' | 'completed' | 'custom_workout'`): notifica agli **admin**
    > Dall'11/11/2026 c'è anche `action: 'registered'` («Nuovo atleta»; fino al 14/12/2026 «👋 Nuovo atleta», che il controllo dei doppioni riconosce ancora): la manda
    > l'onboarding (`App.jsx`, dopo la riga `athletes`, cioè dopo `assegna_coach`). Solo
    > un atleta per sé; nome e rotta (`/athletes/<id>`) li decide il server; **una volta
    > sola** (se esiste già una notifica con quel titolo e quella rotta, non la rifà).
    > E da quel giorno la notifica in campanella si scrive **prima** delle push: un coach
    > senza dispositivi iscritti prima non la riceveva nemmeno nell'app.
    (lista admin ricavata da `supabase.auth.admin.listUsers()` paginato)
  - Gestisce badge iOS incrementale e cancella le subscription morte (404/410/UNREGISTERED)
- **`ai-workout`** — riceve `{ prompt, audioBase64?, mimeType? }`; se c'è audio lo trascrive con
  Gemini 2.5 Flash, poi genera un array JSON di blocchi Hyrox. `fetchWithRetry` con backoff
  esponenziale su 429/5xx. Ritorna sempre status 200 (errori in `{ error }`).
  Secret: `GEMINI_API_KEY`.
- **`cloud-sync`** — invocata da `CloudSyncService` (Strava/Garmin), **non presente nel repo** → probabilmente non ancora implementata.

### 🔴 Cancellazione atleti: cosa distrugge davvero, e cosa era rotto
`delete_expired_athletes()` (cron `0 0 * * *`) fa un **DELETE fisico** degli atleti con
`deleted_at` più vecchio di 7 giorni. `deleted_at` è un **bigint in millisecondi** (il client
scrive `Date.now()`), non un timestamp.

**Le chiavi esterne verso `athletes` sono quasi tutte in CASCADE** (verificato il 25/08/2026):
`athlete_workouts`, `personal_records`, `workout_logs`, `athlete_photos`, `tv_sessions`.
Quindi cancellare un atleta **distrugge tutta la sua storia**, record personali inclusi.
Fa eccezione `workouts_athlete_id_fkey`, che è `NO ACTION`: `workouts.athlete_id` è però una
colonna legacy che il client non scrive mai, quindi in pratica non blocca nulla.

🔴 **E il backup gira DOPO**: backup alle 22:30 UTC, pulizia alle 00:00: la copia ora PRECEDE la cancellazione. Un atleta cancellato a
mezzanotte non è nel backup di quella notte né in nessuno dei successivi. **Spostare il backup
alle 23:00 UTC** risolve, ma il file sta su `main`.

> ⚠️ **Bug corretto il 25/08/2026.** `Home.jsx` eseguiva `update({ deleted_at: null })` sul
> proprio id **a ogni caricamento**, senza condizioni. Un atleta eliminato dal coach si
> ripristinava da solo aprendo l'app: tornava nella rubrica e i 7 giorni ripartivano da zero.
> La cancellazione definitiva poteva avvenire solo per chi non apriva l'app per 7 giorni di fila.
> Ora il ripristino è un gesto esplicito del coach: **Atleti → "Eliminati di recente"**, con i
> giorni rimasti e un bottone Ripristina.
> ⚠️ **La stessa riga è ancora su `main`** (`src/pages/Home.jsx`), quindi sulla web app gli
> atleti continuano ad auto-ripristinarsi.

### 🟠 Note vocali: i file non vengono cancellati davvero
`delete_expired_voice_notes()` (cron ogni ora) fa `DELETE FROM storage.objects`. Questo rimuove
**solo la riga di metadati**: l'URL pubblico smette di funzionare (404), ma i byte restano nello
storage per sempre. Non compaiono in nessun elenco, non finiscono nel backup, e non sono
cancellati — cosa che conta se un atleta chiede la cancellazione dei propri dati.
Il modo corretto è l'API Storage (`supabase.storage.from('voice-notes').remove([...])`).

⚠️ Dal 19/11/2026 lo stesso vale per le note vocali dei workout eliminati: il cestino
(`cestino.md`) non le tocca, e dopo 14 giorni restano orfane nel bucket come prima.

⚠️ Il gestore `EXCEPTION WHEN OTHERS THEN` della funzione è **vuoto**: ogni errore su una riga
viene inghiottito in silenzio, senza log né conteggio. Gira ogni ora da mesi e non esiste un
indizio su quante righe abbia saltato.

### 🟠 Entrambi i bucket Storage sono PUBBLICI
Verificato il 25/08/2026: `athlete-photos` e `voice-notes` hanno `public = true`. Le note vocali
sono comunicazioni private fra coach e atleta: chiunque abbia l'URL può scaricarle, per sempre,
senza autenticazione. Gli URL non trapelano dall'API (la RLS su `athlete_workouts` è corretta), ma
un bucket pubblico non ha alcuna autorizzazione sul file in sé. La forma giusta è un bucket
privato con URL firmati a scadenza. Cambiarlo richiede di rigenerare gli URL già salvati in
`athlete_workouts.voice_note_url` → **soggetto al congelamento**.

### ⏰ I quattro cron di pg_cron (scoperti il 25/08/2026, prima non documentati)
Il cron **non** è su GitHub: è `pg_cron` dentro Supabase, che chiama le funzioni via `net.http_post`.
Si ispeziona con `select jobid, jobname, schedule, active, command from cron.job;`

| jobname | schedule (UTC) | cosa fa |
|---|---|---|
| `reminder-mattina` | `0 6 * * *` | `send-reminders` con `{"mode":"morning"}` |
| `reminder-sera` | `0 20 * * *` | `send-reminders` con `{"mode":"evening"}` |
| `cleanup-voice-notes` | `0 * * * *` (ogni ora) | `delete_expired_voice_notes()` |
| `cleanup-expired-athletes` | `0 0 * * *` | `delete_expired_athletes()` |
| `svuota-cestino-workout` | `10 0 * * *` | cancella le righe di `cestino_workout` più vecchie di 14 giorni (dal 19/11/2026, **da applicare**; `cestino.md`) |

I due `cleanup` chiamano funzioni SQL che **non sono nel repository** e che nessuno aveva
registrato: `supabase/schema/` non le contiene perché la fotografia copre solo le policy RLS.
⚠️ **Vanno lette e documentate**: `delete_expired_athletes()` **cancella righe**, e non sappiamo
con quale criterio.

### 🔴 Il backup gira DOPO la cancellazione degli atleti
`cleanup-expired-athletes` gira alle **00:00 UTC**, il backup del database alle **22:30 UTC**.
Un atleta cancellato definitivamente a mezzanotte **non è più nel backup di quella notte**, e
neanche in quelli successivi: la cancellazione precede sempre la copia. Se il criterio di
`delete_expired_athletes()` fosse sbagliato, non ci sarebbe modo di accorgersene né di rimediare.
✅ **Risolto il 25/08/2026**: il backup è stato spostato a `30 22 * * *`, un'ora e mezza prima della pulizia.

### ⚠️ La service role key è in chiaro dentro `cron.job`
I due `reminder-*` portano la chiave `service_role` scritta a mano nell'header `Authorization`
del comando. Non è esposta via API REST (lo schema `cron` non è fra quelli pubblicati), ma è un
punto di duplicazione che nessuno pensa a ruotare. Se la chiave venisse rigenerata, va aggiornata
in: `cron.job` (2 job), i secret GitHub del backup, e ovunque sia stata incollata.

### 🔐 Autorizzazione delle Edge Function (deployata il 25/08/2026)
Prima erano entrambe aperte. Ora:
- **`ai-workout`**: `verify_jwt = true` + controllo che il chiamante sia in `ADMIN_EMAILS`
  (o il token di servizio). Verificato in produzione: senza auth → 401, con la anon key
  del bundle pubblico → 401 `{"error":"Non autorizzato"}`. Prima entrambe le chiamate
  bruciavano `GEMINI_API_KEY`.
- **`send-reminders`**: controllo **per modalità**, perché i chiamanti sono diversi.
  - `immediate`, `voice_note` → solo admin. Verificato: anon key → 403.
  - `coach_notification` → aperta agli autenticati: la invoca il client **dell'atleta**
    quando completa un workout o lascia una nota. Non stringere qui senza rifare il giro.
  - `morning`, `evening` → **PROTETTE dal 25/08/2026** (`APPLICA_CONTROLLO_CRON = true`).
    Verificato che `pg_cron` invoca con un token `role: service_role`, che la funzione riconosce
    per due vie indipendenti (confronto con `SUPABASE_SERVICE_ROLE_KEY` e claim `role`).
    Esiste anche una terza via, il segreto condiviso `CRON_SECRET` più l'header `x-cron-secret`,
    disattivata perché non serve: si attiva da sola se un giorno il secret viene impostato.
    Verificato dopo il deploy: `morning`, `evening`, `immediate` e `voice_note` con la anon key
    danno tutte 403.
    ~~IN OSSERVAZIONE~~ (`APPLICA_CONTROLLO_CRON = false`).
    Il cron è configurato dentro Supabase, nessun workflow GitHub lo chiama, e il default
    della funzione senza body è `morning`: bloccarlo alla cieca spegnerebbe i promemoria di
    tutti gli atleti. La funzione ora **logga l'origine di ogni esecuzione**.
    ✅ **Fatto il 25/08/2026**: letto `cron.job`, il cron invoca con `role: service_role`.
    `APPLICA_CONTROLLO_CRON = true` deployato e verificato.

⚠️ Il deploy di `send-reminders` colpisce **anche la web app in produzione**: è una sola
funzione per due app.

### 🔴 Su iOS le note vocali si registrano con `MediaRecorder`, non col plugin nativo
Accertato il 26/08/2026, con i log dal dispositivo. Il plugin
`@independo/capacitor-voice-recorder` dichiarava successo e restituiva il nulla:

```
hasAudioRecordingPermission → {"value":true}
startRecording              → {"value":true}
stopRecording               → {"msDuration":0,"uri":"", ...}
```

Il file caricato era un contenitore M4A di **557 byte** — intestazione e zero campioni —
contro gli 1-1,9 MB delle note di giugno e luglio. L'atleta vedeva la forma d'onda muoversi
e non sentiva niente.

**Causa**: WebView e recorder nativo si contendono `AVAudioSession`. Non esiste un ordine che
vada bene a entrambi — togliendo `getUserMedia` dal ramo nativo il plugin **non parte affatto**
(«Impossibile accedere al microfono»), tenendolo registra vuoto.

**Soluzione**: `getUserMedia` funziona, e `MediaRecorder` è disponibile nel WKWebView da
iOS 14.5. Su iOS si registra con quello; il plugin nativo resta come ripiego per WebView
vecchi. La scelta è ricordata in un `ref`, perché allo stop non si può rifare guardando
`isNative`: dipende anche da `MediaRecorder` e dallo stream, che a quel punto potrebbero
non esserci più.

> ⚠️ **La lezione generale**: un plugin nativo che risponde `{"value":true}` non sta dicendo
> che ha funzionato. Qui il difetto è sopravvissuto due mesi perché non c'era nessun errore
> da nessuna parte — solo un file muto. Da qui la guardia su `msDuration === 0`, che rifiuta
> di caricare invece di tacere.

> ℹ️ Dal 23/09/2026 la libreria audio è **una sola** (§9 punto 4), e su iOS è solo il ripiego
> di `MediaRecorder` — sia per le note vocali sia per la dettatura IA in CreateWorkout.

### 🔴 Le push NON funzionano su una build Debug lanciata da Xcode
Accertato il 25/08/2026. Il progetto ha due bundle id:
- **Debug** → `it.federicoleo.fleofit.dev` (serve a far convivere le due app sullo stesso telefono)
- **Release/archive** → `it.federicoleo.fleofit`

`GoogleService-Info.plist` è registrato su `it.federicoleo.fleofit`, e le credenziali APNs su
Firebase valgono **per un bundle id specifico**. Quindi una build Debug produce un token APNs di
un'app che Firebase non conosce, e FCM risponde:
`401 "Invalid APNs credential." · THIRD_PARTY_AUTH_ERROR`.

**Non è un bug: è la conseguenza del suffisso `.dev`.** Sintomo caratteristico: la notifica
**in-app arriva** (è solo una riga in `notifications`) ma **la push no**.

Per testare le push: o si toglie temporaneamente il `.dev` dal bundle id in Debug (disinstallando
prima l'app dal telefono), o si registra su Firebase una seconda app iOS `…​.dev` con il proprio
`GoogleService-Info.plist` usato solo in Debug.

⚠️ **Da verificare comunque prima di pubblicare**: `THIRD_PARTY_AUTH_ERROR` nasce anche da una
credenziale APNs mancante o scaduta. Su Firebase Console → Cloud Messaging deve esserci una
**APNs Authentication Key `.p8`** (copre sandbox e produzione, non scade) e non un certificato
`.p12`. Se manca, le push non funzionano **per nessuno**, neanche dall'App Store.

✅ **Verificato il 26/08/2026 sul binario spedito**: `aps-environment = production`.
`App.entitlements` dichiara `development` ed è usato in entrambe le configurazioni, ma questo
**non è un problema**: l'archivio è firmato col profilo di sviluppo del team
("iOS Team Provisioning Profile", `get-task-allow = true`) ed è l'**export** che rifirma con il
profilo di distribuzione sostituendo `production`. Quindi **ispezionare l'archivio non risponde
alla domanda**: serve l'`.ipa` esportato.
Si rifà così, senza caricare niente (`destination = export` nel plist):
```bash
xcodebuild -exportArchive -archivePath <archivio.xcarchive> \
  -exportOptionsPlist tools/ExportOptions-AppStore.plist \
  -exportPath /tmp/fleofit-export -allowProvisioningUpdates
./tools/verifica-ipa.sh /tmp/fleofit-export
```

### Secrets attesi (Supabase)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
`FIREBASE_SERVICE_ACCOUNT` (JSON), `GEMINI_API_KEY`.
VAPID public key duplicata client-side in `Settings.jsx` (costante `publicVapidKey`).

### Backup
GitHub Action `.github/workflows/db-backup.yml` — cron `30 22 * * *` (22:30 UTC, **prima** della pulizia di mezzanotte), export REST in zip
caricato come artifact (retention 90 giorni). **Riscritto il 24/08/2026**: tabelle corrette,
paginazione a 1000 righe, validazione della risposta, fallimento esplicito se una tabella critica
(`athletes`, `workouts`, `athlete_workouts`) è vuota o mancante, manifest con i conteggi e riepilogo
nella pagina del run. Le tabelle da salvare stanno in `env.TABLES`: **se aggiungi una tabella al DB,
aggiungila anche lì.**
- ✅ **COSA SALVA DAVVERO IL BACKUP DI STANOTTE** (riletto su `origin/main` il 25/08/2026, è il
  file che il cron esegue):
  `TABLES='athletes workouts athlete_workouts personal_records invitation_codes notifications'`.
  ✅ **13/10/2026: aggiunta `come_stai`** («Come stai oggi») a `TABLES`, ora su `main`.
  La tabella è stata **applicata il 14/10/2026** (`supabase db query --linked -f
  supabase/schema/come_stai_2026-10-13.sql`, verificata: una policy, comando ALL), quindi da
  quella notte il cron la salva davvero.
  ✅ Lo stesso giorno anche **`note_estratte`**, scritta `note_estratte:athlete_workout_id`.
  🔴 Le pagine si ordinano per `id`, e `note_estratte` non ha una colonna `id`: ordinare per una
  colonna che non esiste fa rispondere HTTP 400, e il job fallisce **intero**, non solo su quella
  tabella. Per questo `TABLES` accetta `tabella:colonna`. Chi aggiunge una tabella senza `id`
  usa quella forma.
- ⏳ **15/10/2026: aggiunta `messaggi_coach`** a `TABLES` («Messaggio a tutti»). Tabella **applicata il
  15/10/2026** (sì esplicito del committente in sessione); la salva dal primo `app:main`.
  Policy: lettura per tutti gli autenticati; scrittura `ALL` con la lista admin **senza
  `demo@fleofit.it`** (USING e WITH CHECK allineati) — l'unica tabella dove la lista di scrittura
  differisce. Dettagli in `messaggi.md`.
- ⏳ **`send-reminders`, modo `broadcast`** (15/10/2026, non ancora pubblicato): il coach invia un
  messaggio a tutti gli atleti (notifiche in `notifications` col testo intero + push), 403 al demo,
  dedup per `notifications.route`.
- ✅ **L'esportazione dalle Impostazioni** (`src/lib/backup.js`, 13/10/2026) salva
  `athletes workouts athlete_workouts come_stai` e legge **a pagine**: prima usava
  `.limit(10000)`, ma il server restituisce al massimo 1000 righe e il file usciva troncato senza
  dirlo. Il ripristino scrive nello stesso ordine, a blocchi da 500, e salta (dicendolo) le tabelle
  che il database non ha. L'esportazione di un atleta dalla sua scheda porta anche le sue risposte.
  **`personal_records` è dentro**: era il dato meno ricostruibile del sistema e non era mai stato
  salvato — aggravato dal fatto che ha una policy RLS `ALL/{authenticated}/true`, cioè è
  cancellabile da qualunque utente loggato (§4-bis).
  Restano fuori di proposito: `push_subscriptions` e `tv_sessions` (effimere, si rigenerano) e
  `workout_logs`/`athlete_photos` (legacy, 0 occorrenze nel client).
  `REQUIRED_TABLES='athletes workouts athlete_workouts'`: se una di queste è vuota, il job fallisce
  invece di caricare un backup inutile.
  ⚠️ Correzione del 24/08/2026: una versione precedente di questa nota affermava che
  `athlete_photos` e `workout_logs` "non esistono". **È falso**: `pg_tables` le elenca entrambe nello
  schema `public`. Sono tabelle **legacy mai referenziate dal client** (0 occorrenze in `src/` e
  `supabase/`), quindi il backup attivo spende due delle cinque voci su tabelle morte.
- ✅ **Il file corretto è su `main` dal 25/08/2026 ed è identico a questo** (verificato con
  `diff`). Conta perché gli scheduled workflow girano **solo dal branch di default**: fino ad
  allora il cron notturno eseguiva la versione rotta. Se rimetti mano al workflow, riporta
  **solo quel file**: `git checkout main && git checkout ios-version -- .github/workflows/db-backup.yml`
- Il backup copre l'unico database, che è **condiviso** fra web app e app iOS (§1.1).
- ✅ **I bucket Storage sono nel backup dal 25/08/2026** (`athlete-photos`, `voice-notes`):
  inventario sempre, file scaricati se `STORAGE_SCARICA = si` e finché si resta sotto
  `STORAGE_MAX_MB` (1 GB). ⚠️ **Privacy**: le note vocali sono comunicazioni private fra coach e
  atleta e finiscono in un artifact GitHub. Se il repository diventa pubblico, mettere
  `STORAGE_SCARICA` a `no` e conservare solo l'inventario.
  ⚠️ Come per le tabelle, **vale solo quando il file è su `main`**: i cron girano dal branch di default.
In-app: Settings ha export/import JSON completo e per singolo atleta.

---

---

## 4-bis. Stato reale della RLS (verificato sul DB il 24/08/2026)

> 📄 **Le policy sono ora sotto controllo di versione**: `supabase/schema/rls_snapshot_2026-08-25.sql`
> (fotografia leggibile, **non** una migrazione: non applicarla). Prima il database non aveva
> nessuna rappresentazione nel repository, quindi le policy non erano né revisionabili né
> ricostruibili. Il `README.md` accanto spiega come sostituirla con un dump vero quando hai la
> password del database. Aggiornala ogni volta che cambi una policy.

RLS **attiva su tutte e 10 le tabelle**. Ma le policy hanno buchi verificati, elencati per gravità.
Fonte: `pg_policies` interrogata dal committente. ⚠️ Manca ancora l'ispezione di `with_check`
(le policy INSERT mostrano `qual = null`): finché non è letta, non si conosce il controllo su
`Admins can create invitation codes` né su `Permetti creazione workout autonomi`.

### 🔴 `demo@fleofit.it` NON è nelle policy RLS — TERZA lista di admin
Le policy di `athletes`, `athlete_workouts`, `workout_logs`, `invitation_codes`, `push_subscriptions`
e `workouts` controllano l'admin contro un array di **4 email** che **non contiene
`demo@fleofit.it`**, mentre il bundle spedito ad Apple e `send-reminders` la contengono.
Conseguenza: **l'account del revisore ha `isAdmin = true` nel client e `admin = false` nel
database** → rubrica atleti vuota, workout assegnati vuoti, codici invito vuoti, modifica workout
negata. È di nuovo la condizione che ha prodotto il rifiuto **2.3.1(a)** di maggio.

> ⚠️ **Correzione a §9 punto 7 e a §9-ter.** Le liste di admin hardcodate non sono due, sono **TRE**:
> `src/App.jsx`, `supabase/functions/_shared/admin.ts` (condivisa dalle due Edge Function dal
> 25/08, prima erano due copie separate) e **le policy RLS**.
> Il corollario di §9-ter ("conta solo l'elenco compilato dentro il bundle") è **incompleto**:
> contano entrambi gli elenchi, e quello nel database è quello che decide cosa il revisore vede.

Il fix è `ALTER POLICY` con l'email aggiunta all'array: **puramente additivo**, non toglie accesso a
nessuno, non può rompere la web app. È l'unica eccezione raccomandata al congelamento (regola 0-bis).

> ⚠️ **TRAPPOLA VERIFICATA IL 24/08/2026 — `USING` e `WITH CHECK` sono due clausole distinte.**
> Su una policy `ALL`: `USING` governa SELECT/UPDATE/DELETE (cosa vedi e cosa tocchi),
> `WITH CHECK` governa INSERT e le righe risultanti di UPDATE (cosa scrivi).
> **`ALTER POLICY ... USING (...)` NON modifica `WITH CHECK`**: resta quello di prima, in silenzio.
> È successo davvero: dopo il primo giro di `ALTER POLICY` sul solo `USING`, `demo@fleofit.it`
> vedeva la rubrica atleti piena ma **non poteva creare un atleta né assegnare un workout**, perché
> `athletes.with_check` e `athlete_workouts.with_check` contenevano ancora 4 email.
> **Regola**: quando allinei una lista admin, scrivi sempre entrambe le clausole nella stessa
> `ALTER POLICY`, e verifica con:
> ```sql
> select tablename, policyname, cmd,
>        qual::text like '%demo@fleofit.it%'       as using_ok,
>        with_check::text like '%demo@fleofit.it%' as check_ok
> from pg_policies where schemaname = 'public'
>   and (qual::text like '%federico.leo88%' or with_check::text like '%federico.leo88%');
> ```
> `check_ok = null` è accettabile: quella policy non ha `WITH CHECK` ed eredita `USING`
> (è il caso di `workouts` → "Solo gli admin possono modificare i workout").
>
> **Il fix strutturale**, da fare dopo l'approvazione App Store: sostituire i 6 array copiati con
> un'unica funzione `public.is_admin()` richiamata da tutte le policy, così la lista vive in un posto
> solo invece che in tre (§9 punto 7). È un cambiamento di policy non additivo → soggetto al
> congelamento (regola 0-bis).

### 🔴 `personal_records`: `ALL | {authenticated} | true` — sia `qual` sia `with_check`
Qualunque utente loggato legge, modifica, inserisce e **cancella i PR di tutti gli atleti**. Ed è la
tabella che il backup non salva (§4). Combinazione peggiore del sistema: scrittura libera + nessuna
copia di sicurezza.

### 🔴 `invitation_codes`: la registrazione chiusa non è chiusa
`Anonymous users can validate a code | SELECT | {anon} | (is_active AND used_by IS NULL)`:
un anonimo con la anon key (in chiaro nel bundle) **enumera tutti i codici validi**, poi si registra.
Il `signOut()` di `App.jsx` (ramo `/login?error=unauthorized`) è cosmetico. Forma corretta: funzione `security definer` che
risponde sì/no senza esporre la tabella. **Non additivo → dopo l'approvazione App Store.**

> **11/11/2026 — trovato anche da un coach, e preparata la correzione.** La policy gemella
> `Authenticated users can select codes` (codici liberi a **qualunque** utente con login) si somma
> in OR a `codici lettura staff` del multi-coach: un coach nuovo vedeva in Impostazioni i codici
> liberi degli altri coach, e un atleta iscritto con uno di quelli finiva assegnato all'altro coach
> (`assegna_coach` legge `created_by`). Correzioni:
> - **nell'app, subito**: `caricaCodici` di `Settings.jsx` chiede solo `created_by = me` se non sei
>   admin (test in `Impostazioni.test.jsx`);
> - **nel database, ⛔ non applicata**: `supabase/schema/codici_invito_2026-11-11.sql`, in **due
>   tempi**. Tempo 1, additivo: le funzioni `codice_invito_valido` (sì/no, anche per anon) e
>   `riscatta_codice_invito`, che l'app usa da `src/lib/codiceInvitoDb.js` con il ripiego sul
>   percorso di prima se non esistono. Tempo 2, restrittivo: toglie le tre policy aperte e lascia
>   all'atleta solo il codice che ha usato. 🔴 Il tempo 2 impedisce l'iscrizione da 1.2.3 e
>   precedenti: va dopo che quelle versioni non sono più in uso, o con il costo accettato.

### 🟠 `push_subscriptions`: `Enable all operations for authenticated users | ALL | true`
Le policy si sommano in OR: questa annulla le due scritte correttamente accanto a lei. Qualunque
atleta legge **tutti i token push**. Rimuoverla è restrittivo → dopo l'approvazione.
> ⏳ **20/12/2026, controllo privacy**: migrazione scritta, da applicare a mano
> (`supabase/schema/push_privato_2026-12-20.sql`). Toglie la policy aperta e quella con le quattro email,
> e aggiunge `push_registra`, che passa a chi entra il token di un telefono prima usato da un altro account
> (con la sola policy «own» quell'upsert fallirebbe, e il telefono riceverebbe le notifiche dell'altro).
> 🔴 **Ordine**: prima l'app (sito e Store) con `registraTokenPush` di `src/lib/pushToken.js`, che usa la
> funzione o ripiega sull'upsert; poi la migrazione; poi `tools/verifica-push-tv.sql`. Le app fino alla
> 1.2.9, cambiando account sullo stesso telefono, non spostano più il token: costo accettato.

### 🟠 `workouts`: `Permetti alla TV di leggere i workout | SELECT | {public} | true`
Chiunque abbia la anon key scarica **l'intera programmazione**. Serve alla TV, ma dovrebbe essere
limitata al workout referenziato da una `tv_sessions` attiva.

### 🟡 `tv_sessions`: `ALL | {public} | true` — chiunque può sovrascrivere una sessione e dirottare un cast.
> ✅ 19/12/2026 ristretta per comando (`tv_sessions_2026-12-19.sql`, applicata il 20/12). ⏳ **20/12/2026**:
> `tv_privata_2026-12-20.sql` (tempo 1, ✅ applicata il 20/12/2026 dopo `app:main`, verifica passata, TV provata) toglie all'anon ogni accesso
> diretto e «workouts lettura TV»: la TV passa da `tv_apri`/`tv_stato`/`tv_chiudi` con un segreto suo,
> il telefono da `tv_collega`/`tv_scollega`. Dettagli in `scheda-workout.md`, «9-tv-privata».
### 🟡 `athlete_photos`: `ALL | {authenticated} | true` — tabella legacy non usata dal client.

### ✅ Scritte bene
`athletes`, `athlete_workouts`, `workout_logs` (`auth.uid()` + admin) e `notifications`
(`auth.uid() = user_id`). Due `with_check` particolarmente ben fatte, da non toccare:
`workouts → Permetti creazione workout autonomi` limita l'INSERT libero a
`(sections->>'isAutonomous')::boolean = true` (un utente non può inserirsi programmazione
arbitraria), e `invitation_codes → Admins can create invitation codes` lega `created_by = auth.uid()`
(nessuno può falsificare l'autore di un codice).

### ⚠️ esm.sh non serve più `@supabase/supabase-js@2.39.3` (15/10/2026)
Ripubblicando `send-reminders` il bundler ha risposto 400: `https://esm.sh/@supabase/supabase-js@2.39.3`
chiede `@supabase/storage-js@^2.5.4`, che esm.sh oggi restituisce **404**. La versione già pubblicata
continua a girare, ma **non si può più ripubblicare** una funzione con quell'import. In
`send-reminders` è diventato `npm:@supabase/supabase-js@2.39.3` (stessa versione, come già `web-push`).
🔴 `ai-workout`, `ricerca-coach`, `estrai-note` e `segnalazione` hanno ancora l'import da esm.sh:
al prossimo deploy di una di loro va fatta la stessa sostituzione, o il deploy fallisce.
✅ Il 16/10/2026 la sostituzione è fatta in `ai-workout`, `ricerca-coach` ed `estrai-note` (vanno
ripubblicate col multi-coach, sezione sotto). Resta **`segnalazione`**.

### 👥 Multi-coach: l'ordine di applicazione (`supabase/schema/multi_coach_2026-10-15.sql`)
✅ **Applicata il 16/10/2026** (sì esplicito del committente in sessione), passi 1–4 fatti:
backup manuale riuscito; nessuna policy in più rispetto alle `drop`; migrazione passata in una
transazione; verifica impersonando gli utenti dentro un blocco `do $$` che finisce con
`raise exception` (così ogni scrittura di prova si annulla). Risultati: coach nuovo → 0 atleti,
assegnazioni, record, workout; `federico_leo` → 12 atleti più la sua scheda, e
`insert … returning` del workout funziona; atleta → 1 atleta e 1 coach; admin → 16 atleti; TV
anonima → solo i 6 workout in onda, 0 atleti. ✅ **Passo 5 fatto il 16/10/2026**: pubblicate
`ai-workout`, `ricerca-coach`, `estrai-note`, `send-reminders` (sì del committente); tutte e quattro
partono e rifiutano una chiamata con la sola anon key («Non autorizzato», 401/403).
⚠️ Fino all'app nuova: un messaggio scritto da un **admin** con l'app di oggi nasce `miei`, e gli
atleti (tutti di `federico_leo`) **non lo vedono in bacheca** (la push parte lo stesso dalla funzione
vecchia). I messaggi agli atleti, per ora, vanno scritti dall'account `federico_leo@hotmail.it`.
ℹ️ Un messaggio `tutti` di un admin lo leggono tutti gli autenticati, coach compresi: voluto, è un avviso generale.

L'ordine seguito (è scritto anche in testa al file SQL):
1. **backup** (`db-backup.yml` lanciato a mano, o export dalle Impostazioni);
2. i **controlli della sezione 0** (letture): gli account dello staff, e l'elenco di `pg_policies`
   sulle tabelle toccate da confrontare con le `drop policy`. Una policy permissiva in più, che la
   migrazione non toglie, si somma in OR e **riapre** l'accesso senza errori;
3. la **migrazione** (una transazione; si ferma da sola se `federico_leo@hotmail.it` non c'è o è doppio);
4. i **conteggi della sezione 6**, impersonando coach, coach nuovo e atleta;
5. il **deploy di `ai-workout`, `ricerca-coach`, `estrai-note` e `send-reminders`**, uno dopo l'altro,
   subito: le versioni pubblicate prima leggono ancora la lista email e non conoscono `coach_atleti`;
6. le **prove sul telefono** (del committente), da coach e da atleta;
7. solo allora si aggiunge un **secondo coach** in `staff`.

La web app (`app:main`) si può pubblicare anche **prima** della migrazione: il ruolo ricade su
`ADMIN_EMAILS` e le letture su `coach_atleti`/`staff` assenti non rompono niente. L'unica cosa che
fallirebbe è l'insert di un messaggio con `destinatari`, e per questo in «Messaggio a tutti» la scelta
«Tutti gli atleti» compare **solo** quando la lettura di `coach_atleti` risponde (cioè a migrazione fatta).

### 👁️ Eccezione: `federico_leo@hotmail.it` legge tutti i workout (`supabase/schema/workout_tutti_hotmail_2026-10-26.sql`)
✅ **Scritta il 26/10/2026 (sì esplicito del committente in sessione) e applicata**: al controllo
del 26/10/2026 la `vedo_workout` nel database contiene la riga dell'email. ⏳ Non ancora provata
dall'app (vedi «Da fare dopo l'applicazione» qui sotto).
Un coach vede solo i workout che ha creato o assegnati ai suoi atleti, giustamente; questo account
li vede **tutti**, come un admin, ma **solo in lettura**. Si ridefinisce `vedo_workout(uuid)` con una riga
in più (`email_corrente() = 'federico_leo@hotmail.it'`): nessuna tabella e nessuna policy toccate, e
l'app non filtra per `creato_da`, quindi non cambia niente lato client. L'account resta `coach` in
`staff`: i suoi atleti sono quelli di `coach_atleti`, e modifica/cancella solo i workout con
`creato_da` suo. ⚠️ L'email è scritta nella funzione, non in `staff`: se l'account cambia indirizzo va
rifatta la funzione. Per annullare: rieseguire `vedo_workout` da `multi_coach_2026-10-15.sql`.
**Da fare dopo l'applicazione:** entrare con quell'account e controllare che nella libreria compaiano
anche i workout degli altri coach.

### 📐 `modelli_blocco` — i modelli di blocco del coach (`supabase/schema/modelli_blocco_2026-10-16.sql`)
✅ **Quinta eccezione** al congelamento (sì esplicito del 16/10/2026), **additiva**, applicata (al
controllo del 26/10/2026 la tabella c'è). Un modello è un blocco Hyrox, una fase Corsa o un gruppo
Gym nel formato di CLAUDE.md §5, **senza `id` interni**. Colonne: `coach` (default `auth.uid()`,
`on delete cascade`), `categoria` (`Hyrox`/`Running`/`Gym`, gli `id` di `CATEGORIE`), `nome`
(1–80 caratteri dopo il trim, lo stesso limite di `MAX_NOME`), `contenuto` jsonb, `creato_at`,
`modificato_at`.
- **Una policy sola**, `ALL`, uguale in `USING` e `WITH CHECK`: `coach = auth.uid() and e_staff()`.
  Anche un admin vede solo i suoi. L'account demo è staff e può crearne: restano suoi e non
  arrivano a nessun atleta, quindi non è escluso (a differenza di `messaggi_coach`).
- **Backup**: in `TABLES` di `.github/workflows/db-backup.yml`. ⚠️ Diventa attivo al prossimo
  `app:main`, come ogni workflow cambiato su `app`.
- `main` non la conosce. Rollback: `drop table public.modelli_blocco` (cancella tutti i modelli).

## Promemoria che chiedono di segnare (21/12/2026)

Richiesta del committente: «in tanti si dimenticano di segnare il workout». Misura del 21/12/2026
(lettura dalla CLI, `supabase db query --remote --read-only`), esclusi staff, gare, challenge e lezioni:
negli ultimi 60 giorni **87 su 252** assegnati risultavano non segnati (15 atleti su 18); negli ultimi
14 giorni **22 su 106** (10 su 16). Rifare la stessa misura a fine gennaio per vedere se è servito.

Scelta (dopo un confronto sulle buone pratiche delle notifiche): **non una terza push**, ma la sera
trasformata. Prima ogni atleta riceveva due push al giorno, tutti i giorni, anche per dire «Giorno di Rest».
- `promemoria.ts` (puro, provato da `promemoriaSera.test.js`): il **mattino** parte solo se oggi c'è
  qualcosa da fare (testo di sempre). La **sera**: un allenamento di oggi non segnato → «Hai fatto
  l'allenamento di oggi?», link `/workout/<id>?athlete_id=…&aw=…&segna=1` (apre «Com'è andata?»,
  `scheda-workout.md`); più d'uno → il conto e la Home; già segnato → il testo di sempre su domani;
  niente da dire → **nessuna push**. «Domani ti aspetta…» si aggiunge in coda: una push sola per giro.
  Gare e challenge non si chiedono di segnare. Chi non ha un coach non si sente nominare il coach.
- Se l'atleta ignora la push, il giorno dopo non arriva un'altra notifica: c'è la card «Ieri avevi…»
  in Home (`home-atleta.md`).
- Gli allenamenti presi dall'orologio sono già segnati: non ricevono il promemoria (se l'attività
  arriva dopo le 21, il promemoria parte lo stesso).
- **Ora italiana**: il cron gira in UTC (21 d'inverno, 22 d'estate). `oraGiusta` lascia passare solo la
  chiamata con `ora` uguale all'ora di Roma, **prima** di scadenze del centro e compleanni. Il cron va
  cambiato a mano con `tools/promemoria-ora-italiana.sql` (5 e 6 UTC con `"ora":7`, 19 e 20 UTC con
  `"ora":21`). 🔴 **Prima si pubblica la funzione, poi lo script**: la funzione vecchia non conosce
  `ora` e manderebbe tutto due volte. Senza `ora` (prove da Impostazioni) si va avanti come prima.
  ⏳ Al 21/12/2026: funzione **non pubblicata**, script **non eseguito**.
- I testi nuovi non hanno emoji; quelli di sempre (mattino, domani) restano identici.
- Il tocco porta all'allenamento di cui parla la notifica (`&aw=`), non alla Home: mattino e «domani»
  con un allenamento solo aprono quella scheda; con due o più, la Home. Anche il foglio che propone le
  notifiche all'atleta (`FoglioNotifiche`) dice ora «la mattina … e la sera se ti sei dimenticato di segnarlo».

### Quante notifiche arrivano (misura del 21/12/2026, ultimi 30 giorni, tabella `notifications`)
- Atleti: 666 notifiche a 13 persone, 1,7 al giorno a testa. **344 (52%) erano «Giorno di Rest»** e ne è
  stata aperta il 2%: le toglie il cambio qui sopra. «Nuovo Allenamento!» è la più aperta (89%).
- Picco: un atleta ha ricevuto **16 notifiche il 13/12**, 11 delle quali «Nuovo Allenamento!»: assegnare
  una settimana (`assegnaRiproposta.js`, `bozzaSettimana.js`, `CalendarioTeam.jsx`) manda una push per
  allenamento. Lo spostamento ha già il riepilogo per atleta (`riepilogo`), l'assegnazione no.
- Staff: 284 a 9 persone. «Nuovo allenamento libero» 107 (aperte 27%), «Workout completato» 65 (26%),
  «Tempo da controllare» 24 (0%). Picco 9 in un giorno.
- «Aperta» = segnata letta nell'app o toccata nella push: chi legge solo il banner non conta.

## Più assegnazioni, una notifica (21/12/2026)

Il 13/12 un atleta ha ricevuto 11 «Nuovo Allenamento!» in un giorno (vedi «Quante notifiche arrivano»). Dal
16/12 Settimane e «Duplica settimana» mandavano già una push per atleta, ma col titolo del **solo primo**
allenamento; la scheda atleta (più workout insieme) e «Copia settimana» del calendario del team ne mandavano
ancora una per riga.
- **Server**, modo `immediate` con `record_ids` (più di uno, massimo 200): legge le righe, un coach solo
  sui suoi atleti (`coachPuoSuAtleta`, gli altri si scartano; nessuno suo = 403), e per ogni atleta UNA
  notifica. Una riga: il testo di sempre (`testoNuovoSingolo`, identico byte per byte). Più righe:
  `testoNuoviAllenamenti` di `testi.ts` — «Nuovi allenamenti», «Il coach ti ha caricato 8 allenamenti e una
  gara, dal 14 al 20 dicembre.» (solo gare: «Nuove gare in calendario»), senza emoji, verso `/calendar`.
- **App**: tutti i punti passano da `notifichePerAtleta` di `src/lib/dateAssegnazione.js` (scheda atleta, scheda
  workout, Duplica settimana, Copia settimana del calendario team); le Settimane (`assegnaRiproposta.js`) tengono
  `righe` per atleta nella bozza, così anche un giro ripreso dopo un errore manda tutte le righe.
- `record_id` (la prima data) resta sempre nel corpo: un server di prima lo legge e manda almeno la notifica di
  sempre. ⚠️ Quindi l'ordine di pubblicazione non rompe niente, ma il riepilogo arriva solo con la funzione nuova.
- `daNotificare` e `primaPerAtleta` restano in `dateAssegnazione.js` solo per i loro test: nessuno le chiama più.
- Test: `nuoviAllenamenti.test.js`, `dateAssegnazione.test.js`, `assegnaRiproposta.test.js`, `bozzaSettimana.test.js`.

## Il riepilogo della sera del coach (21/12/2026)

In 30 giorni lo staff ha ricevuto 65 «Workout completato» e 107 «Nuovo allenamento libero», aperte una su quattro:
ogni allenamento suonava, e la nota di un atleta con un dolore non si distingueva dal resto.
- **Subito** (come prima): note, atleti nuovi e collegati, spostamenti, messaggi, «Tempo da controllare» della challenge.
- **Senza push**: `coach_notification` con `action` `completed` o `custom_workout` (`AZIONI_NEL_RIEPILOGO` di
  `send-reminders/riepilogoCoach.ts`) scrive la riga nella campanella e si ferma prima delle push. È sul server: vale
  anche per le app già sugli Store, per Garmin e per Apple Watch.
- **La sera**, nel giro `evening` (prima dei promemoria degli atleti, con lo stesso controllo dell'ora): per ogni coach,
  le righe NON LETTE delle ultime 24 ore con quei due titoli diventano una notifica «Il riepilogo della giornata» —
  «Marco Rossi e Sara Bianchi hanno fatto 3 allenamenti, di cui uno libero. Hai una nota da leggere.». Un allenamento
  solo: apre la sua scheda; più di uno: la Home. Chi ha già letto tutto nella campanella non riceve niente; solo note = niente.
- Il riepilogo rilegge i **titoli** (`TITOLO_COMPLETATO`, `TITOLO_LIBERO`, `PREFISSO_NOTA` di `testi.ts`) e il nome
  dal testo («… ha completato: », «… ha aggiunto: »): 🔴 chi cambia quei testi (review del 21/12, punto 5) cambia
  anche `riepilogoCoach.ts`. L'atleta si riconosce dall'`athlete_id` della rotta.
- Il badge del riepilogo conta anche le righe che non hanno suonato, così combacia con la campanella.
- Prova sui dati veri (ultimi 7 giorni, in sola lettura): 64 push ai coach sarebbero state 19.
- ⚠️ Nessun interruttore per chi vuole ogni completamento subito: servirebbe una colonna (review, punto 3), cioè un sì.
- Il foglio «Attiva le notifiche» del coach lo dice: `FoglioNotifiche.jsx`. Test: `riepilogoCoach.test.js`.

## I testi delle notifiche riscritti (21/12/2026)

Review delle notifiche, punto 5: maiuscole all'inglese, troppi «!», emoji a caso. Ora nessun titolo ha emoji
(un test lo controlla in `testi.ts`, `promemoria.ts` e `index.ts`: `testiNotifiche.test.js`).

| Prima | Dopo |
|---|---|
| Nuovo Allenamento! 🏋️‍♂️ · «Il coach ti ha appena assegnato: X. Dai un'occhiata!» | Nuovo allenamento · «Il coach ti ha assegnato X.» |
| Nuovo Obiettivo in Calendario 🏁 · «…al tuo calendario: X. Preparati!» | Nuova gara in calendario · «Il coach ha aggiunto X al tuo calendario.» |
| Nuova Nota Vocale! 🎙️ · «…messaggio vocale per l'allenamento: X. Ascoltalo subito!» | Nuova nota vocale · «Il coach ti ha lasciato una nota vocale su X.» |
| Buongiorno, Sara! ☀️ · «Oggi ti aspetta: X. Dai il massimo!» | Buongiorno, Sara · «Oggi ti aspetta X. Buon allenamento!» (con più: «Oggi ti aspettano 2 allenamenti.») |
| Preparati per domani! 🌙 · «Domani in programma: X. Riposa bene!» | Domani si riparte · «Domani ti aspetta X. Riposa bene.» |
| 📅 Allenamento spostato · «X ora è ven 4 dic» | Allenamento spostato · «Il coach ha spostato X a ven 4 dic.» |
| 📅 Programma aggiornato · «…: dai un'occhiata al calendario» | Programma aggiornato · «Il coach ha spostato 3 allenamenti. Le date nuove sono nel calendario.» |
| 🎉 Allenamento completato! · «Complimenti! X · registrato da Garmin. …» | Allenamento registrato · «Complimenti, X è registrato da Garmin. Com'è andata?» |
| ✅ Workout completato! · 🏃‍♂️ Nuovo allenamento libero · 📝 Nota da Sara · 📅 Allenamento spostato (al coach) | Allenamento completato · Nuovo allenamento libero · Nota da Sara (la nota fra «») · Allenamento spostato |

- Chi rilegge i titoli: solo il server. Il riepilogo della sera conta **anche i titoli vecchi** (`*_VECCHIO` di
  `testi.ts`), perché nella campanella ci sono righe di prima; le note si cercano con una query per prefisso.
  Il controllo dei doppioni di «Nuovo atleta» non cambia. L'app i titoli li mostra soltanto.
- Non toccati: «Hai fatto l'allenamento di oggi?», «Nuovi allenamenti», riepilogo del coach, centro, team,
  compleanni, messaggi, challenge, «PUSHFIT» degli avvisi: erano già scritti bene.

## Notifiche per categoria (21/12/2026)

La scelta sta nei **metadati dell'account**, `user_metadata.notifiche = { promemoria, dal_coach, allenamenti }`, come
il consenso: **nessuna tabella né colonna nuova**, quindi niente migrazione. La scrive la persona (`updateUser`, solo
la sua), la legge il server con `auth.admin.getUserById`. Senza scelta, o con un valore strano: tutto acceso, riepilogo.
- **App**: `src/lib/preferenzeNotifiche.js`; in Impostazioni, sotto «Notifiche push» quando è accesa, l'intestazione
  «Su tutti i tuoi dispositivi» e: per l'atleta «Promemoria» e «Dal coach»; per lo staff (non in anteprima atleta)
  «Allenamenti degli atleti», La sera / Subito.
- **Server**: `send-reminders/preferenze.ts` (copia, un test confronta le due) e `conPreferenza` in `index.ts`.
  - `promemoria` spenti: mattina e sera saltati del tutto, nemmeno la riga nella campanella.
  - `dal_coach` spenti: niente push per assegnazioni (una o più), spostamenti, note vocali, messaggi a tutti; la riga
    nella campanella resta.
  - `allenamenti: 'subito'`: `coach_notification` completed/custom_workout manda la push a quei coach come prima del
    21/12, e il riepilogo della sera li salta.
  - Una lettura dell'Auth che fallisce = preferenze iniziali: un guasto non deve zittire le notifiche.
  - ⚠️ Il giro della sera e del mattino legge le preferenze di ogni dispositivo iscritto (a gruppi di 20): con molti
    utenti è la parte lenta. Oltre qualche migliaio conviene `listUsers` a pagine.
- Non toccati: compleanni, team, centro, challenge, «Nuovo atleta», avvisi dell'admin.
- Test: `preferenzeNotifiche.test.js`, `ImpostazioniCategorie.test.jsx`.


## Chiamate esterne con un tempo massimo, push più svelte (22/12/2026)

- **`_shared/rete.ts`**: ogni chiamata a un servizio esterno ha una scadenza. IA 45 s, Garmin 20 s, Resend,
  Google e Firebase 10 s. Una chiamata nuova usa `fetchEntro`, mai `fetch` nudo.
- Per le IA c'è `fetchIA`: a tempo scaduto **non lancia**, torna un 504, e chi chiama passa alla riserva come per
  ogni 5xx. `fetchWithRetry` di `ai-workout` non ritenta dopo una scadenza. Nei log va solo il nome
  dell'host: l'indirizzo di Gemini porta la chiave.
- ⚠️ Garmin e Resend non si ritentano: potrebbero aver ricevuto la richiesta, e uscirebbe un doppione.
- **`send-reminders/invio.ts`**: `memoriaToken` tiene il token di Google (prima uno per OGNI push) e lo dimentica
  dopo un 401; `aGruppi` avvisa cinque atleti insieme, e un errore su uno non ferma gli altri.
- 🔴 Le notifiche dello **stesso** atleta restano in fila (`athlete_moved`): `badge_count` si legge e si riscrive a
  ogni push, in parallelo uscirebbe lo stesso numero due volte.
- Funzioni da ripubblicare: `send-reminders`, `ai-workout`, `ricerca-coach`, `estrai-note`, `segnalazione`,
  `richiesta-staff`, `garmin-auth`, `garmin-training`, `garmin-webhook`.

## Foto profilo ridotte prima del caricamento (22/12/2026)

`riduciFotoProfilo` (`src/lib/fotoProfilo.js`), dall'iscrizione e dalla scheda atleta: JPEG, lato lungo 1200 px (la
testata con foto la mostra a tutta larghezza). ⚠️ Non webp: il canvas di iPhone non lo scrive e darebbe un PNG più
pesante. Se non si riesce a ridurre si carica l'originale. Le foto caricate prima restano com'erano.
Gli avatar delle liste hanno `loading="lazy"`, scritto **prima** di `src`.
