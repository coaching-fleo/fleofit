# Registrazione aperta: atleta, coach o centro — design

> Deciso con il committente il 09/12/2026. Esce con la **1.2.8**.
> Tocca: `ProtectedRoute` e `Onboarding` (App.jsx), `Login.jsx`/`LoginUI`, `Invito.jsx`,
> la Home dell'atleta, il profilo atleta, Impostazioni → Coach, le Edge Function
> `ai-workout`, `ricerca-coach`, `estrai-note`, e una **migrazione** (serve il sì
> del committente prima di applicarla, CLAUDE.md §0-bis).

## Perché

Oggi PUSHFIT si usa solo con il codice d'invito di un coach o di un centro. Il
committente vuole che **chiunque scarichi l'app la possa usare subito**: gli atleti
senza essere legati a nessuno, i coach e i centri senza aspettare noi. Il nostro
controllo resta su una cosa sola, l'**IA**, che si abilita a mano oggi e col
pagamento domani.

## Obiettivi

1. Alla prima registrazione si sceglie **Atleta**, **Coach** o **Centro**.
2. **Atleta**: niente codice, nessun coach; entra e vede la sua Home.
3. **Coach**: entra subito come coach e fa **tutto** (invita, crea, assegna, scrive)
   **tranne l'IA**, bloccata finché non lo abilitiamo.
4. **Centro**: come il coach, in più dà il nome del centro e il centro gli viene
   creato subito, con lui titolare.
5. Per ogni coach o centro nuovo arriva un'email a noi; lo abilitiamo da
   Impostazioni → Coach.
6. Un atleta già iscritto si collega a un coach dopo: col **link d'invito** del
   coach o scrivendo il **codice** nel profilo. Se ha già un coach, l'app **si ferma
   e chiede** (decisione C).

## Non obiettivi (per ora)

- Il **paywall** di coach e centri: verrà, e accenderà l'abilitazione al posto nostro.
- Il **cambio di piano** dall'atleta a coach/centro dal profilo: verrà.
- Limiti al numero di atleti di un coach non abilitato: nessuno (deciso).
- Chat, ricerca di un coach dall'app, elenchi pubblici di coach.

## Anti-obiettivi (sarebbe un fallimento anche se funzionasse)

- Chi ha **già un account** (atleti, coach, admin) nota una qualunque differenza,
  o un coach di oggi **perde l'IA**.
- Un coach non abilitato usa l'IA passando sotto all'interfaccia: Gemini gratuito
  ha **20 richieste al giorno in tutto**, condivise.
- Un atleta si ritrova un coach in più, o un coach perde un atleta, senza che
  l'atleta l'abbia scelto.
- Il revisore Apple (`demo@fleofit.it`) trova qualcosa di diverso o di rotto.
- L'atleta senza coach vede promesse false («Il tuo coach ti segue da oggi», «Il
  coach ti assegna gli allenamenti»).

## Come funziona oggi (quello che cambia)

- **Il cancello** è solo nel client: `ProtectedRoute.handleSession` (App.jsx), senza
  riga `athletes` e senza codice valido fa `signOut()` e manda a `/login?serve=invito`.
  `Login.creaProfilo` rifiuta la registrazione con email senza codice.
- **Il database non blocca**: la policy «athletes proprio, del coach, admin»
  permette `insert` con `auth.uid() = id`. Il trigger `athletes_assegna_coach`
  (`assegna_coach`) cerca il codice usato e, se non c'è, non associa nessuno.
- **Il ruolo** viene da `staff` (`leggiRuolo`); l'onboarding crea sempre un atleta
  (`role = 'athlete'` fisso). Anche lo staff ha una riga `athletes` (serve il nome).
- **Tutti i poteri del coach** passano da `e_staff()` (policy di `coach_atleti`,
  `invitation_codes`, `workouts`, `messaggi_coach`…).
- **Codice per chi ha già il profilo**: nel ramo `else` di `handleSession` un codice
  dei coach viene **buttato** (solo quello di un centro fa entrare).
  `riscatta_codice_invito` segna il codice usato ma **non** crea `coach_atleti`,
  e `assegna_coach` scatta solo all'`insert` di `athletes`.
- **Centri**: li crea solo un admin (`centro_crea`); tutta la parte Centro è dietro
  l'interruttore `centro`, oggi spento.
- **IA**: `ai-workout`, `ricerca-coach`, `estrai-note` accettano chiunque sia in
  `staff` (`ruoloStaff` di `_shared/staff.ts`).

## Approcci considerati

**Dove si sceglie il tipo** —
- ✅ **Nella schermata «Completiamo il profilo»** (`Onboarding`): la vede chiunque
  non ha ancora un profilo, qualunque sia il modo di entrare (Apple, Google, email).
  Il login resta com'è, col codice che diventa facoltativo.
- ❌ Nella prima schermata del login: con Apple/Google la scelta andrebbe
  trasportata oltre il loro giro, con una consegna fra due caricamenti come
  `pushfit_invito_atteso`, già fonte di guai.

**Dove si segna «abilitato»** —
- ✅ **A — una colonna su `staff`**, `abilitato_il timestamptz`: vuota = non
  abilitato. Il resto dell'app continua a leggere `staff` come oggi; il paywall
  aggiungerà le sue colonne lì. Scelto dal committente.
- ❌ B — una tabella nuova dei piani (piano, stato, scadenza): prepara il paywall,
  ma costruisce oggi una forma che nessuno conosce ancora.

## Il design

### 1. Migrazione `supabase/schema/registrazione_aperta_2026-12-09.sql`

Additiva salvo dove detto; **va proposta e applicata a mano dal committente**.

1. **`staff.abilitato_il timestamptz default now()`**. Il `default now()` è voluto:
   le righe esistenti (tutti i coach e admin di oggi) e quelle che un admin aggiunge
   da Impostazioni (anche dalle app vecchie, `aggiungiCoach`) nascono **abilitate**.
   Solo l'iscrizione da soli scrive `null`.
2. **`e_abilitato()`** (security definer, come `e_staff()`): vero se la riga staff
   dell'utente ha `abilitato_il` non nullo. Gli admin sono sempre abilitati.
3. **`iscrivimi_staff(p_tipo text, p_nome_centro text)`** (security definer):
   - solo per un utente autenticato **senza** riga in `staff`;
   - `p_tipo` in (`coach`, `centro`); per `centro` serve un nome non vuoto (≤ 60);
   - inserisce `staff(email, ruolo='coach', abilitato_il=null)`;
   - per `centro` crea il centro con l'utente titolare, con **lo stesso corpo** di
     `centro_crea` (segnaposto compreso, con `date` non nulla: trappola del
     05/12) — meglio estrarre una funzione interna comune che copiarla;
   - mai su `demo@fleofit.it`.
4. **`collega_coach(p_codice text, p_sostituisci boolean)`**, funzione **nuova**
   (security definer): segna il codice come fa `riscatta_codice_invito` e, se il
   codice è di un coach in `staff` e chi chiama **ha già** la riga `athletes`, crea la
   coppia in `coach_atleti` (`on conflict do nothing`); con `p_sostituisci` prima
   toglie le altre coppie dell'atleta (il «passa a Y» della scelta C).
   ⚠️ **Nome nuovo, non un parametro in più su `riscatta_codice_invito`**: un
   `create or replace` con un argomento in più crea un secondo overload accanto al
   vecchio, e PostgREST rifiuta la chiamata a un argomento delle app vecchie
   (PGRST203). `riscatta_codice_invito` resta **identica**.
5. **`codice_invito_coach(p_codice text)`** (security definer, solo autenticati):
   per la domanda «Vuoi farti seguire da …?» restituisce il **nome del coach** del
   codice (se valido) e i **nomi dei coach attuali** dell'atleta che chiama. Niente
   email, niente altri dati.
6. **`elenco_staff`** ridefinita (drop + create: cambia il tipo di ritorno) per dare
   anche `abilitato_il` e la data d'iscrizione; e **`abilita_coach(p_email,
   p_abilitato)`**, solo admin **meno `demo@fleofit.it`** — l'interruttore di
   Impostazioni scrive solo da qui (la policy «staff scrittura admin» oggi lascia
   scrivere anche il demo).
7. **Chiudere la fiducia in `e_staff()`** (⚠️ **non additiva**: cambia policy
   esistenti). Con l'iscrizione aperta «staff» non vuol dire più «persona di
   fiducia». Deciso dal committente il 09/12/2026:
   - **Note vocali** (bucket `voice-notes`): ognuno **modifica e cancella solo le
     sue** (`storage.objects.owner = auth.uid()`), gli admin tutte. Caricare resta
     com'è (i coach registrano i vocali, gli atleti pure). **Vedere**: un coach
     arriva a un vocale solo dalla riga `athletes`/`athlete_workouts` che la RLS gli
     lascia leggere, quindi solo quelli dei suoi atleti. ⚠️ Il bucket resta
     **pubblico** (chi ha l'URL esatto lo ascolta): renderlo privato è un lavoro a
     parte (URL firmati in tutta l'app), fuori da questo.
     ⚠️ La sezione 7 di `multi_coach_2026-10-15.sql` dice che due policy permissive
     su `storage.objects` annullano comunque queste restrizioni: vanno trovate e
     chiuse, se no la modifica non serve a niente. Le cancellazioni dell'app passano
     dal marcatore `#deleted=` sulla riga, non dal file; l'unico `remove` è in
     `Home.jsx` (ripulisce un caricamento appena fallito dell'atleta): va
     controllato che non si rompa.
   - **Catalogo scarpe** (`scarpe_catalogo` e bucket `scarpe`): i modelli **base**
     (quelli con `creato_da` di un admin) li modificano e cancellano **solo gli
     admin**; i modelli **custom** aggiunti da un coach li modifica e cancella **chi
     li ha creati** (`creato_da = auth.uid()`), oltre agli admin. Aggiungere un
     modello custom resta possibile. Le foto del bucket `scarpe` seguono la stessa
     regola (owner o admin).
   - *Approvati il 09/12/2026*: l'`insert` su `athletes` da parte di un coach solo
     con un id che **non** è di un utente registrato (oggi qualunque staff può
     passare l'id di un utente che non ha finito l'iscrizione e diventarne il coach).
     ⚠️ Il coach che crea un atleta a mano da Atleti (`Athletes.jsx`, nessun id
     passato) deve continuare a funzionare; `pdf_coach` leggibile solo dal suo coach,
     dai suoi atleti e dagli admin; `send-reminders` (`immediate`, `voice_note`)
     manda la push solo se il `record_id` è di un atleta del chiamante.
8. ⚠️ **SUPERATO il 10/12/2026 — gli admin vedono tutto.** Decisione del committente:
   «l'admin può vedere sempre tutto». Gli admin vedono anche gli atleti liberi (lista,
   cruscotto, report, workout) e i loro messaggi «tutti» li raggiungono: `mio_atleta`,
   `vedo_workout` e «messaggi_coach lettura» **non** si ridefiniscono. Resta solo la
   parte delle **notifiche**: senza coach, non ripiegano sugli admin per un atleta libero,
   per lo staff non admin e per i membri di un centro il cui titolare non è admin
   (`niente_ripiego_admin`, ri-revisione I-a). `demo@fleofit.it` dal 10/12/2026 è un
   coach. Stato vero: `docs/memoria/accesso.md`, «Registrazione aperta».
   Il testo di prima, per la storia — **Gli admin non vedono gli atleti senza coach** (deciso il 09/12/2026; ⚠️ non
   additiva). Un atleta **libero** (criterio qui sotto) è invisibile agli admin — a
   Federico e a `demo@fleofit.it` — finché un coach non lo collega: niente lista
   Atleti, cruscotto, report, workout (`mio_atleta`, `vedo_workout` ridefinite).
   Le sue notifiche (`coach_notification` in `send-reminders`, `destinatariNotificaCoach`)
   **non** vanno agli admin. Gli atleti di oggi senza coach (creati a mano) restano
   visibili come ora: controllo di finito 6. ⚠️ Il criterio **non** può stare nei
   metadati dell'utente: l'atleta li riscrive con `updateUser`. Proposta: «libero» =
   ha un account (`athletes.id` in `auth.users`) **e** nessuna riga in
   `coach_atleti` **e** nessun codice d'invito usato **e** nessun centro. Prima di
   applicare, una lettura conta quanti atleti di oggi cadono nel criterio: se non
   sono zero, si decide con il committente (*al builder* la forma esatta).
9. **Verifica** `tools/verifica-registrazione.sql`, sul modello di
   `tools/verifica-centro.sql`, provata in locale con `tools/prova-centro/` (o una
   copia), con ogni regola rotta apposta almeno una volta. Casi minimi: righe staff
   esistenti abilitate; insert admin abilitato; iscrizione da soli non abilitata;
   doppia iscrizione rifiutata; demo rifiutato; centro creato con titolare;
   riscatto da già iscritto crea la coppia; `p_sostituisci` toglie le altre;
   firma vecchia invariata; `codice_invito_coach` non espone email; un coach non
   cancella il vocale di un altro né un modello base del catalogo, sì il suo custom;
   un coach non crea la riga `athletes` di un utente registrato; `pdf_coach` non si
   legge da un altro coach; ~~l'admin e il demo non vedono un atleta libero~~ (dal
   10/12/2026: l'admin lo vede, il demo, coach, no), sì un atleta senza coach creato a mano.

Fuori dalla migrazione, **dato e non schema**: la riga `centro` di `funzioni_app`
passa a `tutti` **quando esce la 1.2.8** (deciso: Centro acceso per tutti).

**Interruttore `registrazione_aperta`** (riga di `funzioni_app`, *scelta del
builder*): la scelta Coach/Centro e il «Non ho un codice» si vedono solo con
l'interruttore a `tutti`. Serve perché il sito si pubblica con `app:main` quando lo
chiede il committente, non quando Apple approva; e per richiudere in emergenza
senza aggiornare l'app. Si accende insieme a `centro`. Spento = l'app di oggi.

### 2. Login (`Login.jsx`, `LoginUI`)

- Il passo 2 non è più un muro: il codice resta (link del coach, caselle), ma c'è
  **«Non ho un codice»**, che porta avanti senza.
- `creaProfilo` non rifiuta più senza codice; con il codice si comporta come oggi.
- I testi che dicono «al passo 2 ti chiediamo il codice del tuo coach» cambiano: il
  codice è un'opzione.

### 3. Il cancello (`ProtectedRoute.handleSession`)

- Senza riga `athletes`: se c'è un codice lo si riscatta come oggi (coach o centro),
  ma **un codice mancante o rifiutato non fa più uscire**: si va all'onboarding.
  Il ramo `signOut()` + `/login?serve=invito` sparisce (resta capito il parametro,
  per le pagine aperte da app vecchie). Un codice rifiutato si dice all'utente
  (avviso), non si ignora in silenzio.
- Con riga `athletes` e un codice in attesa: se è di un centro, come oggi; se è di
  un **coach**, invece di buttarlo si apre la domanda del punto 6.
- ⚠️ Chi apre il link **con la sessione già aperta** non passa di qui: `Login.jsx`
  lo manda a `/entra-centro/:codice` senza salvare il codice, ed `EntraCentro`, se il
  codice non è di un centro, porta alla Home. La domanda del punto 6 va agganciata
  **anche** lì.
- Tutto il resto (consenso, avvio senza rete, ruolo da `staff`) resta uguale.

### 4. Onboarding («Completiamo il profilo»)

- In testa, **tre scelte**: Atleta (predefinita) · Coach · Centro, con una riga che
  spiega ciascuna. Chi arriva con un codice valido non vede la scelta: è un atleta.
- Coach e Centro: stesso modulo; Centro aggiunge «Nome del centro».
- Al salvataggio: prima la riga `athletes` (come oggi, serve a tutti), poi per
  Coach/Centro `iscrivimi_staff`, poi l'email a noi, poi `handleSession`, che legge
  il ruolo da `staff` e porta alla Home del coach.
- Se `iscrivimi_staff` fallisce (rete, funzione non ancora applicata) il profilo è
  salvato: si entra da atleta e si dice che la richiesta non è partita, con un modo
  di riprovare. Mai un account a metà senza spiegazione.
- Senza la migrazione applicata, Coach e Centro **non compaiono** (come le altre
  funzioni che si nascondono senza le loro tabelle).

### 5. Email a noi

- Edge Function (nuova, o un modo nuovo di `segnalazione`): via Resend, allo stesso
  destinatario di «Segnala un problema» (`SEGNALAZIONI_DESTINATARIO`, oggi
  `coaching@federicoleo.it`). Contenuto: nome, email, Coach o Centro, nome del centro,
  data. La funzione legge i dati **dal server** (riga staff appena creata), non dal
  corpo della richiesta, e manda **una volta sola** per persona.
- Una mail che non parte non blocca niente.

### 6. Collegarsi a un coach dopo

- **Due ingressi**: il link d'invito (`/invito/:codice`, universal link, referrer
  Play Store: i giri di oggi) e una voce nuova nel **profilo atleta**, «Hai un codice
  del coach?», con le caselle del codice.
- **Il foglio** (stile dei fogli esistenti, CLAUDE.md utente): legge
  `codice_invito_coach` e chiede «Vuoi farti seguire da **Mario Rossi**?».
  - Nessun coach attuale: «Sì» → `riscatta_codice_invito` → fatto.
  - Già seguito (decisione **C**): «Sei già seguito da **X**». Tre bottoni: **Tieni
    tutti e due** · **Passa a Mario Rossi** (`p_sostituisci = true`) · **Annulla**.
  - Codice non valido o già usato: lo si dice, con il modo di riscriverlo.
- Dopo il collegamento: avviso «👋 Nuovo atleta» **al coach nuovo** e la Home si
  aggiorna (`mio-coach` rilegge). ⚠️ Il giro `registered` di oggi non basta: il suo
  controllo dei doppioni (`giaMandate`) guarda tutti i coach dell'atleta, e con
  «Tieni tutti e due» il vecchio ce l'ha già, quindi al nuovo non arriverebbe niente.
  Serve un'azione distinta (es. `collegato`) indirizzata al solo coach del codice.
- «👋 Nuovo atleta» all'onboarding parte **solo** per chi entra da atleta con un
  codice: non per i coach e i centri, non per gli atleti senza codice.

### 7. Home dell'atleta senza coach

- Se l'atleta non ha coach (né personal né centro): niente «Il tuo coach ti segue da
  oggi», niente «Il coach ti assegna gli allenamenti». Al loro posto: l'allenamento
  libero come azione principale e una card **«Hai un coach?»** che apre il foglio del
  codice. Calendario, profilo, medaglie, Garmin/Apple Watch restano come sono.
- **A chi**: solo a chi si è iscritto **senza codice** con la 1.2.8 — l'onboarding lo
  segna nei metadati dell'utente (es. `iscrizione: 'libera'`, *scelta del builder*,
  niente migrazione). Gli atleti di oggi senza righe in `coach_atleti` (creati a mano
  da un admin) **non** vedono la Home nuova: controllo di finito 6.
- Fra quelli, la Home «senza coach» compare solo se la risposta dice **con certezza**
  che non c'è coach. ⚠️ Oggi `mio-coach` risponde `{nome: null}` anche quando la
  lettura fallisce o il coach non ha nome: va cambiata (es. `haCoach: true|false`,
  ed errore distinto). Più il centro da `useCentroAtleta`. Senza rete o con errore
  vale l'ultima risposta salvata; **mai** la Home «senza coach» per un guasto.

### 8. Blocco dell'IA

- **Client**: ogni ingresso all'IA del coach (Genera con IA in tutte le categorie,
  Prepara workout, Duplica settimana, Chiedi all'IA/ricerca, «Dalle note») per un
  coach non abilitato mostra lo stato bloccato: il bottone resta visibile, con un
  lucchetto, e il tocco apre un foglio «L'IA si attiva quando il tuo profilo è
  abilitato. Ti scriviamo noi». ⚠️ `abilitato` si legge con una **lettura separata**,
  mai aggiungendo la colonna alla `select('ruolo')` di `leggiRuolo`/`ruoloStaff`:
  prima della migrazione quella lettura fallirebbe, scatterebbe la riserva
  `ADMIN_EMAILS` e i coach veri diventerebbero atleti. Colonna assente = abilitato.
- **Server**: `ai-workout`, `ricerca-coach`, `estrai-note` rifiutano (403) chi è
  staff ma non abilitato. Il controllo va in `_shared/staff.ts` (una funzione sola),
  con la stessa riserva di oggi: se la colonna non esiste ancora, tutti abilitati.

### 9. Impostazioni → Coach (solo admin)

- Accanto a ogni coach, l'interruttore **«IA abilitata»** (scrive `abilitato_il`:
  `now()` o `null`). I coach non abilitati in cima, con la data d'iscrizione.
- `demo@fleofit.it` **non** può cambiarlo (come per gli altri strumenti che scrivono
  sui dati veri).

### 10. Revisore Apple e app vecchie

- `demo@fleofit.it` è admin: abilitato, nessuna scelta da fare, tutto come oggi.
- Le app vecchie continuano a chiedere il codice; le funzioni del database
  rispondono loro come prima (firma vecchia di `riscatta_codice_invito`, `default
  now()` su `staff`). Un coach iscritto da solo che apre un'app vecchia vede la sua
  Home del coach (il ruolo viene da `staff`) con l'IA che il server rifiuta.
- Le note per la revisione della 1.2.8 dicono che la registrazione è aperta e che
  l'IA dei coach nuovi è soggetta ad abilitazione.

## Lasciato al builder

- Testi esatti di schermate, fogli ed email (italiano, tono dell'app).
- Se l'email è una funzione nuova o un modo di `segnalazione`.
- La forma esatta dei test (logica pura in `src/lib/`, pagine con `montaPagina`).
- L'ordine dei lavori, con la migrazione **prima** e l'app che regge anche senza.

## Controlli di «finito» (dal committente, 09/12/2026)

1. Atleta: sceglie «Atleta», si registra senza codice, vede la sua Home per chi non
   ha coach.
2. Atleta già iscritto: link del coach o codice nel profilo → il coach lo trova fra
   i suoi atleti; se ha già un coach, l'app chiede.
3. Coach: sceglie «Coach» e usa subito tutto; IA bloccata nell'interfaccia **e** dal
   server.
4. Centro: sceglie «Centro», dà il nome, si ritrova il centro creato con lui titolare.
5. Per ogni coach/centro nuovo arriva l'email; da Impostazioni → Coach si accende l'IA.
6. Chi ha già un account non nota differenze.
7. Migrazione provata in locale con `tools/verifica-registrazione.sql`; test verdi.
8. Il revisore Apple con `demo@fleofit.it` vede tutto come prima.
