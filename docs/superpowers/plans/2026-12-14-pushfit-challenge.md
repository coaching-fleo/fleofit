# PUSHFIT CHALLENGE — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una challenge fissa (500 m SkiErg, 50 Sandbag Lunges, 500 m Rowing, 50 Wall Balls) fatta col timer dell'app, con classifica pubblica Uomini/Donne + ospiti, schermate su telefono, telecomando e TV, tempi sospetti segnalati agli admin e il tempo dell'orologio salvato per confronto.

**Architecture:** la challenge è un **workout Hyrox vero** (un Cash In a un giro con le quattro stazioni) creato e assegnato alla persona da una RPC del database: così arriva all'orologio con i trigger Garmin già accesi. Il workout porta `sections.challenge` e `sections.sesso`; quando c'è, la scheda apre un **cronometro challenge** al posto del timer normale e la TV mostra le **schermate challenge**. I tempi stanno in tabelle nuove, scritte solo da RPC `security definer`; la classifica esce da una RPC che restituisce soltanto nome visibile e tempo.

**Tech Stack:** React 19, Vite 8, Tailwind 4, Supabase (Postgres, RPC, Edge Function Deno), Capacitor 8, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md`

## Global Constraints

- Schema congelato (CLAUDE.md §0-bis): la migrazione si **scrive**, non si applica. La applica a mano il committente dopo un sì esplicito. Senza tabelle l'app **nasconde tutto** (`assente(error)` di `teamDb.js`), mai un alert.
- Interruttore `challenge` in `funzioni_app`, nasce **spento**; rotte dietro `<SoloSeAccesa nome="challenge">`.
- Pesi: uomini **Sandbag Lunges 20 kg**, **Wall Balls 6 kg**; donne **10 kg** e **4 kg**. SkiErg e Rowing **500 m**, lunges e wall ball **50**.
- Il tempo ufficiale è **solo** quello del timer dell'app (`fonte = 'app'`, o `'manuale'` per gli ospiti scritti da un admin). Il tempo dell'orologio non va **mai** in classifica.
- Soglia sospetta: sotto **300 s** (5:00), uguale per uomini e donne, letta dal database (`challenge.soglia_sospetto_s`). **Nessuna soglia massima.**
- Confermato in automatico: un tempo sospetto entra in classifica finché un admin non lo **nasconde**.
- Classifica: miglior tempo **non nascosto** per persona; chi è `fuori_classifica` non compare; ognuno sceglie **nome o iniziali** (anche 14–17 anni).
- STOP: nell'ultima stazione **tutto lo schermo** ferma il tempo. Niente tasti del volume.
- Logo solo da `src/assets/marchio/` e con `<Logo />` (§0 punto 1): mai la parola «FLEOFIT».
- Aptica solo dai verbi di `src/lib/aptica.js`; modali con `createPortal`; niente `alert()`.
- Chunk: la challenge si carica **in modo pigro** (`lazy`), l'avvio resta sotto **700 KB** (`sorvegliaAvvio`).
- Chiavi del dispositivo con prefisso `pushfit_`, lette e scritte con `leggiJson`/`scriviJson`.
- Interfaccia e commenti in italiano.

## Review Focus

1. **Telefono bloccato o app in secondo piano durante la challenge**: il tempo deve restare giusto. Il cronometro si basa su `Date.now()` alla partenza, mai sul conteggio dei tick (test nel Task 2).
2. **Doppio STOP o doppio salvataggio** (tocco ripetuto, rete lenta, coda che riprova): un tentativo = un risultato. `challenge_salva` è idempotente su `athlete_workout_id` (verifica nel Task 1, test nel Task 3).
3. **Rete assente allo STOP**: il tempo non si perde. Resta in `pushfit_challenge_attesa` e riparte alla prossima apertura dell'app o della pagina (test nel Task 3).
4. **TV aperta a challenge già partita**, o telefono e TV con orologi diversi: la TV mostra il tempo che le manda il telefono (`trascorsoMs`) e interpola dal momento in cui lo riceve, mai dal suo orologio (test nel Task 6).
5. **Un'app vecchia sugli Store apre un workout challenge**: lo vede come un Hyrox normale (Cash In) e non salva nessun risultato. Va bene così: niente deve rompersi, compresa la TV vecchia (`/tv-vecchia`) (test nel Task 6).

---

### Task 1: La migrazione (scritta, non applicata)

**Files:**
- Create: `supabase/schema/challenge_2026-12-14.sql`
- Create: `supabase/schema/challenge_2026-12-14_indietro.sql`
- Create: `tools/verifica-challenge.sql`
- Modify: `.github/workflows/db-backup.yml` (lista `TABLES`)

**Interfaces:**
- Produces (nomi che i task dopo usano):
  - tabella `challenge(id uuid pk, nome text, stazioni jsonb, soglia_sospetto_s int not null default 300, attiva bool)`, con una riga inserita: nome `'PUSHFIT CHALLENGE'`, `stazioni` = il jsonb della tabella delle stazioni (uomo/donna).
  - tabella `challenge_persone(utente_id uuid pk → auth.users on delete cascade, ospite bool default false, mostra text check in ('nome','iniziali') default 'nome', fuori_classifica bool default false, aggiornato_il timestamptz)`.
  - tabella `challenge_risultati(id uuid pk, challenge_id → challenge, utente_id uuid null → auth.users on delete cascade, nome_libero text null, sesso text check in ('uomo','donna'), tempo_ms int > 0, parziali jsonb, fonte text check in ('app','manuale'), tempo_orologio_ms int null, fonte_orologio text null, athlete_workout_id uuid null unique, giorno date, sospetto bool, nascosto bool default false, ospite_manuale bool default false, creato_il timestamptz)`; vincolo: `utente_id` **oppure** `nome_libero`, mai tutti e due vuoti. Niente chiave esterna verso `athlete_workouts` (trappola PGRST201, CLAUDE.md §9): unique e basta.
  - RPC `challenge_inizia(p_sesso text) returns table(workout_id uuid, athlete_workout_id uuid)`: richiede una riga in `athletes` per `auth.uid()` (altrimenti `raise exception 'senza_profilo_atleta'`); inserisce in `workouts` (titolo `'PUSHFIT CHALLENGE'`, data di oggi in Europe/Rome, `creato_da = auth.uid()`, `sections` = `{category:'Hyrox', intensity:'9', challenge:<id>, sesso, durataStimata:10, blocks:[{type:'Cash In', params:{rounds:'1'}, exercises:[…]}]}`) e in `athlete_workouts` (status `pending`); fa l'upsert di `challenge_persone`.
  - RPC `challenge_salva(p_athlete_workout uuid, p_tempo_ms int, p_parziali jsonb) returns table(risultato_id uuid, sospetto boolean, nuovo boolean)`: solo sul proprio `athlete_workout` di un workout con `sections.challenge`. **Idempotente**: se il risultato esiste lo restituisce senza cambiarlo, con `nuovo = false`. Calcola `sospetto = p_tempo_ms < soglia_sospetto_s*1000`, imposta l'assegnazione `completed`.
  - RPC `challenge_classifica(p_sesso text) returns table(posizione int, chiave text, nome text, tempo_ms int, ospite bool, mio bool)`: il miglior tempo non nascosto per persona (chiave = `utente_id`, oppure `'m:'||id` per le righe manuali), esclusi i `fuori_classifica`; nome = `athletes.name || ' ' || surname` oppure le iniziali («M. R.»), oppure `nome_libero`; a pari tempo vince il risultato salvato prima; `security definer`, eseguibile da `authenticated`.
  - RPC `challenge_mia_scelta(p_mostra text, p_fuori boolean)`: upsert della propria riga di `challenge_persone` (non tocca `ospite`).
  - Policy: ognuno legge i **propri** risultati e la propria riga persone; gli admin (`e_admin()`) leggono tutto e scrivono `nascosto`, `ospite` e le righe manuali (insert/update/delete con `fonte='manuale'`). Nessun insert diretto per gli altri.
  - Riga `funzioni_app('challenge','spenta')`.

- [ ] **Step 1: Scrivere `tools/verifica-challenge.sql`** sul modello di `tools/verifica-team.sql` (ogni caso stampa `ok` o `FALLITO`), con questi casi:
  1. `challenge_inizia('uomo')` crea un workout con Sandbag Lunges `kg '20'` e Wall Balls `kg '6'`; `'donna'` → `'10'` e `'4'`.
  2. `challenge_inizia` di un utente senza riga in `athletes` → `senza_profilo_atleta`.
  3. `challenge_salva` con 299000 ms → `sospetto = true`; con 300000 → `false`.
  4. `challenge_salva` chiamata due volte sullo stesso `athlete_workout` → una sola riga, stesso id, `nuovo` vero solo la prima volta.
  5. `challenge_salva` sull'`athlete_workout` di un altro → errore.
  6. Classifica: due risultati della stessa persona → una riga col migliore; il migliore nascosto → compare il secondo.
  7. `fuori_classifica = true` → la persona sparisce; `mostra = 'iniziali'` → «M. R.».
  8. Riga manuale di un admin (`nome_libero`, `ospite_manuale`) → compare con `ospite = true`.
  9. Un atleta non admin che prova `update challenge_risultati set nascosto = true` → 0 righe toccate.
  10. Uomini e donne non si mescolano.
- [ ] **Step 2: Scrivere `challenge_2026-12-14.sql`** in `begin … commit`, con l'intestazione come quella di `team_2026-11-06.sql` («PROPOSTA: NON APPLICATA», da dichiarare come **ventiquattresima eccezione**, il «Per tornare indietro»), e `challenge_2026-12-14_indietro.sql`.
- [ ] **Step 3: Aggiungere a `TABLES` di `db-backup.yml`** `challenge challenge_persone:utente_id challenge_risultati`.
- [ ] **Step 4: Controllare la sintassi** senza toccare il database di produzione: `npx --yes pgsql-parser` oppure una lettura attenta riga per riga (il 09/11/2026 il primo tentativo del Team si è fermato su un errore di sintassi). Non eseguire niente su Supabase.
- [ ] **Step 5: Commit**

```bash
git add supabase/schema/challenge_2026-12-14.sql supabase/schema/challenge_2026-12-14_indietro.sql tools/verifica-challenge.sql .github/workflows/db-backup.yml
git commit -m "Challenge: la migrazione, scritta e non applicata"
```

---

### Task 2: La logica pura della challenge

**Files:**
- Create: `src/lib/challenge.js`
- Test: `src/lib/__tests__/challenge.test.js`

**Interfaces:**
- Produces:
  - `STAZIONI_CHALLENGE: { uomo: Stazione[], donna: Stazione[] }`, con `Stazione = { nome, metri?, reps?, kg? }`, nell'ordine SkiErg, Sandbag Lunges, Rowing, Wall Balls.
  - `sectionsChallenge(challengeId: string, sesso: 'uomo'|'donna') -> object`: le stesse `sections` che scrive la RPC (serve all'ambiente di prova e ai test di parità).
  - `eChallenge(workout) -> boolean` (`!!workout?.sections?.challenge`).
  - `formatTempoChallenge(ms: number) -> string`: `'7:05.3'` sotto l'ora, decimi troncati, mai arrotondati per eccesso.
  - `iniziali(nome: string, cognome: string) -> string`: `'Mario','Rossi'` → `'M. R.'`; un solo nome → `'M.'`; vuoti → `'—'`.
  - Il cronometro, una macchina a stati senza tempo proprio:
    - `cronoNuovo() -> Crono` (`{ partenza: null, parziali: [], fine: null, stazione: 0 }`);
    - `cronoParti(c, ora: number) -> Crono`;
    - `cronoAvanti(c, ora) -> Crono` (chiude la stazione in corso, `parziali` in ms; ignorato sull'ultima);
    - `cronoStop(c, ora) -> Crono` (solo sull'ultima stazione; chiude l'ultimo parziale, `fine = ora`; un secondo stop non cambia niente);
    - `cronoTrascorso(c, ora) -> number`;
    - `stopArmato(c, ora) -> boolean`: vero sull'ultima stazione, **3000 ms** dopo il suo inizio (la scelta contro i tocchi involontari, lasciata al builder dalla spec).
- [ ] **Step 1: Test che falliscono**, fra cui:

```js
it('i pesi delle donne', () => {
  const lunges = STAZIONI_CHALLENGE.donna.find(s => s.nome === 'Sandbag Lunges')
  expect(lunges).toEqual({ nome: 'Sandbag Lunges', reps: '50', kg: '10' })
  expect(STAZIONI_CHALLENGE.uomo.find(s => s.nome === 'Wall Balls').kg).toBe('6')
})
it('il tempo non dipende dai tick: telefono bloccato 4 minuti', () => {
  let c = cronoParti(cronoNuovo(), 1_000)
  expect(cronoTrascorso(c, 241_000)).toBe(240_000)
})
it('stop solo sull’ultima stazione e solo una volta', () => {
  let c = cronoParti(cronoNuovo(), 0)
  expect(cronoStop(c, 10).fine).toBeNull()
  c = cronoAvanti(cronoAvanti(cronoAvanti(c, 100), 200), 300)
  c = cronoStop(c, 450)
  expect(c.fine).toBe(450); expect(c.parziali).toEqual([100, 100, 100, 150])
  expect(cronoStop(c, 999)).toBe(c)
})
it('lo STOP a tutto schermo si arma dopo 3 secondi', () => { /* 2999 → false, 3000 → true */ })
it('formatta senza arrotondare per eccesso', () => expect(formatTempoChallenge(425_399)).toBe('7:05.3'))
it('iniziali', () => expect(iniziali('Mario', 'Rossi')).toBe('M. R.'))
```

- [ ] **Step 2: `npx vitest run src/lib/__tests__/challenge.test.js`** → FAIL (modulo assente).
- [ ] **Step 3: Scrivere `src/lib/challenge.js`.**
- [ ] **Step 4: Stesso comando** → PASS. Rompere apposta `cronoTrascorso` (contare tick) e vederlo fallire, poi rimetterlo (CLAUDE.md §9).
- [ ] **Step 5: Un test di parità** che legga `supabase/schema/challenge_2026-12-14.sql` e controlli che kg e nomi delle stazioni scritti nella RPC coincidano con `STAZIONI_CHALLENGE` (come `blocchiHyroxServer.test.js`).
- [ ] **Step 6: Commit** (`git add` dei due file per nome).

---

### Task 3: L'accesso ai dati

**Files:**
- Create: `src/lib/challengeDb.js`
- Test: `src/lib/__tests__/challengeDb.test.js` (con `src/test/fintoSupabase.js`)

**Interfaces:**
- Consumes: le RPC del Task 1; `assente` da `teamDb.js`; `leggiJson`/`scriviJson` da `offlineQueue.js`.
- Produces:
  - `leggiClassifica(sesso) -> { disponibile: boolean, righe: Riga[] }` (righe come la RPC; `disponibile: false` con `assente(error)`).
  - `leggiMiaScelta() -> { disponibile, mostra, fuori, ospite } `.
  - `salvaMiaScelta({ mostra, fuori }) -> void`.
  - `iniziaChallenge(sesso) -> { workoutId, athleteWorkoutId } | { errore: 'senza_profilo_atleta' }`.
  - `salvaRisultato({ athleteWorkoutId, tempoMs, parziali }) -> { risultatoId, sospetto, nuovo } | { inAttesa: true }`: con errore di rete scrive in `pushfit_challenge_attesa` (lista, una voce per `athleteWorkoutId`, senza doppioni) e torna `inAttesa`; con `sospetto && nuovo` chiama `supabase.functions.invoke('send-reminders', { body: { mode: 'challenge_sospetto', risultato_id } })` senza attendere il successo (un errore si logga e basta).
  - `riprovaInAttesa() -> number` (quanti salvati): rimanda le voci in coda, le toglie quando la RPC risponde.
  - Admin: `leggiSospetti() -> Risultato[]`, `nascondi(id, nascosto: boolean)`, `segnaOspite(utenteId, ospite: boolean)`, `aggiungiManuale({ nome, sesso, tempoMs, parziali? })`, `togliManuale(id)`.
- [ ] **Step 1: Test che falliscono**: tabelle assenti → `disponibile: false` e nessuna eccezione; rete giù allo STOP → `inAttesa` e voce in coda; due salvataggi in coda dello stesso tentativo → una voce; `riprovaInAttesa` svuota la coda quando la RPC va; `sospetto: true, nuovo: true` → una chiamata `send-reminders` con `mode: 'challenge_sospetto'`; `sospetto: false` o `nuovo: false` → nessuna.
- [ ] **Step 2: `npx vitest run src/lib/__tests__/challengeDb.test.js`** → FAIL.
- [ ] **Step 3: Scrivere `challengeDb.js`.**
- [ ] **Step 4: Stesso comando** → PASS.
- [ ] **Step 5: Commit.**

---

### Task 4: Il logo PUSHFIT CHALLENGE

**Files:**
- Create: `src/components/LogoChallenge.jsx`
- Create: `tools/logo-challenge.py`
- Create: `src/assets/marchio/pushfit-challenge.png` (trasparente) e `src/assets/marchio/pushfit-challenge-quadrato.png` (fondo `#0B0B0B`, 1024×1024)
- Test: `src/components/__tests__/LogoChallenge.test.jsx`

**Interfaces:**
- Produces: `<LogoChallenge altezza={number} />`: il `<Logo altezza />` di oggi e sotto «CHALLENGE» bianco, `font-black italic`, maiuscolo, spaziatura calcolata in modo che la parola sia **larga quanto il logo** (larghezza del logo = `altezza × 8,03`, vedi `Logo.jsx`), distanza fra le due righe ≈ `altezza × 0,25`. `aria-label` «PUSHFIT CHALLENGE» (il nome da `NOME_APP`).
- [ ] **Step 1: Test che fallisce**: monta `<LogoChallenge altezza={40} />`; c'è l'`<img>` del logo con `alt` = `NOME_APP`, c'è il testo `CHALLENGE`, il contenitore ha `aria-label` `` `${NOME_APP} CHALLENGE` ``.
- [ ] **Step 2: Vederlo fallire**, scrivere il componente, vederlo passare.
- [ ] **Step 3: `tools/logo-challenge.py`** (Pillow, come `tools/icone-android.py`): prende `src/assets/marchio/pushfit-logo-grande.png`, scrive sotto «CHALLENGE» bianco con un font corsivo pesante passato da riga di comando (`--font /percorso/font.ttf`; sul Mac per esempio `/System/Library/Fonts/Supplemental/Arial Black.ttf`, inclinato di 12° come il logo), stessa larghezza del logo; produce i due PNG. Eseguirlo, **guardare le immagini** (Read), sistemarle finché la parola non è allineata al logo.
- [ ] **Step 4: Commit** dei cinque file per nome.

---

### Task 5: La sezione Challenge (classifica, scelta, ingresso)

**Files:**
- Create: `src/pages/Challenge.jsx`, `src/components/challenge/ChallengeUI.jsx`, `src/components/challenge/FoglioFaiChallenge.jsx`
- Modify: `src/App.jsx` (rotta `/challenge`, `lazy`, dietro `SoloSeAccesa nome="challenge"`), `src/pages/Libreria.jsx` (voce per il coach), `src/pages/Settings.jsx` o il profilo dell'atleta (voce «PUSHFIT CHALLENGE»; dove, lo decide chi costruisce leggendo `docs/memoria/extra.md` e `impostazioni.md`)
- Test: `src/pages/__tests__/Challenge.test.jsx` (con `montaPagina.jsx`)

**Interfaces:**
- Consumes: Task 2 (`formatTempoChallenge`, `STAZIONI_CHALLENGE`), Task 3 (letture, `iniziaChallenge`, `salvaMiaScelta`), Task 4 (`LogoChallenge`).
- Produces: la pagina; `FoglioFaiChallenge({ aperto, onChiudi, onPartito(athleteWorkoutId, workoutId) })`.

Comportamento:
- In alto `LogoChallenge`, sotto lo switch segmentato **Uomini | Donne** (stile «Toggle segmentati» del §6 di CLAUDE.md), aperto sul sesso dell'ultima scelta del telefono (`pushfit_challenge_sesso`), altrimenti Uomini.
- **Ospiti ufficiali** in cima (le righe con `ospite`), poi **Classifica** con tutti, ospiti compresi, che hanno la pillola «Ospite». Riga: posizione, nome, tempo `formatTempoChallenge`. La propria riga evidenziata (`mio`); se non è fra le visibili, ripetuta in fondo.
- Vuoto: empty state con bordo tratteggiato, «Nessuno ancora. Sii il primo».
- Bottone giallo «Fai la challenge» → `FoglioFaiChallenge`, stile del foglio dei feedback degli atleti (CLAUDE.md dell'utente): Uomo/Donna, le quattro stazioni con i pesi, la prima volta l'avviso «Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica», la scelta **Nome | Iniziali**, «Inizia». Poi `iniziaChallenge` e `navigate('/workout/<workoutId>?athlete_id=<uid>&challenge=1')`. Con `senza_profilo_atleta`: il bottone non c'è e la pagina mostra solo la classifica.
- Riga «Come compari» (Nome / Iniziali) e «Esci dalla classifica» / «Rientra in classifica» (`salvaMiaScelta`).
- Admin: link «Tempi da controllare» → `/challenge/staff` (Task 8).
- Tabelle assenti: la pagina non c'è (rimanda alla Home), come le Scarpe.
- [ ] **Step 1: Test che falliscono**: righe Uomini mostrate e Donne no; ospite in cima e anche nella classifica con «Ospite»; propria riga ripetuta in fondo se fuori dalle prime; «Fai la challenge» assente con `senza_profilo_atleta`; la scelta del sesso mostra 10 kg / 4 kg per Donna.
- [ ] **Step 2: Vederli fallire.** Step 3: scrivere pagina e componenti. Step 4: vederli passare.
- [ ] **Step 5: Commit.**

---

### Task 6: Il cronometro challenge su telefono e telecomando, e la TV

**Files:**
- Create: `src/components/challenge/TimerChallenge.jsx` (telefono e telecomando), `src/components/challenge/ChallengeTV.jsx` (le tre schermate della TV), `src/components/challenge/FineChallenge.jsx` (la schermata finale, formato telefono)
- Modify: `src/pages/WorkoutDetail.jsx` (`apriTimer`: se `eChallenge(workout)` apre `TimerChallenge` invece del timer normale; il `timer_state` verso la TV porta `challenge`), `src/pages/TVDashboard.jsx` (se il workout caricato è una challenge, monta `ChallengeTV`)
- Test: `src/components/challenge/__tests__/TimerChallenge.test.jsx`, `src/components/challenge/__tests__/ChallengeTV.test.jsx`, `src/pages/__tests__/WorkoutDetailChallenge.test.jsx`

**Interfaces:**
- Consumes: Task 2 (il cronometro, `STAZIONI_CHALLENGE`, `formatTempoChallenge`, `stopArmato`), Task 3 (`salvaRisultato`, `leggiClassifica`), Task 4 (`LogoChallenge`).
- Produces:
  - `TimerChallenge({ sesso, onStato(statoTV), onFine({ tempoMs, parziali }), onAnnulla })`.
  - Il campo `challenge` del `timer_state` verso la TV: `{ fase: 'pronto'|'corsa'|'fine', stazione: number, trascorsoMs: number, parziali: number[], tempoMs?: number, posizione?: number, nome?: string, sesso }`, mandato a ogni cambio e **una volta al secondo** durante la corsa.
  - `ChallengeTV({ workout, stato })`.

Comportamento:
- Preparazione di 10 s con i beep di sempre (`beepCorto` di `avanzaTimer.js`), poi `cronoParti`. Cronometro che sale, grande; la stazione in corso con i pesi; «Avanti» grande per le prime tre (`vibraScelta`).
- Ultima stazione: dopo `stopArmato` **tutto lo schermo** è un bottone «STOP» (`aria-label="Ferma il tempo"`); prima dice «Lo STOP si attiva fra un attimo». `vibraSuccesso` allo stop.
- Allo stop: `salvaRisultato`, poi `leggiClassifica(sesso)` per la posizione; `FineChallenge` con `LogoChallenge`, il tempo enorme, la posizione e i parziali. Se `inAttesa`: «Tempo salvato sul telefono, lo mandiamo appena c'è rete».
- «Annulla» (con `CustomConfirm`) chiude senza salvare. Niente pausa.
- **TV** (`ChallengeTV`): `pronto` → `LogoChallenge` grande e le quattro stazioni coi pesi del sesso; `corsa` → cronometro molto grande, stazione in corso al centro con le vicine ridotte ai lati, i parziali fatti; `fine` → stile Hyrox, fondo `#0B0B0B`: «PUSHFIT CHALLENGE» enorme (`LogoChallenge` alto almeno ~12vh), **il tempo ad almeno ~25vh**, nome, «Uomini»/«Donne», posizione, parziali piccoli. Il tempo in corsa si interpola dal `trascorsoMs` ricevuto + il tempo passato **dalla ricezione** (`performance.now()`), mai dall'orologio della TV.
- `WorkoutDetail`: il bottone del timer dice «Inizia la challenge»; con la TV collegata il telecomando è lo stesso `TimerChallenge`.
- [ ] **Step 1: Test che falliscono**: Avanti 3 volte e poi un tocco sullo schermo prima di 3 s non ferma, dopo 3 s ferma e chiama `onFine` con 4 parziali (finti timer di Vitest + `Date.now` finto); `ChallengeTV` con `fase:'corsa', trascorsoMs: 60000` ricevuto 2 s fa mostra `1:02`; `fase:'fine'` mostra il tempo e il logo; `WorkoutDetail` con `sections.challenge` apre `TimerChallenge` e non il timer normale; un workout Hyrox senza `challenge` apre il timer di sempre.
- [ ] **Step 2: Vederli fallire.** Step 3: scrivere. Step 4: vederli passare, più `npx vitest run src/pages/__tests__/WorkoutDetailTV.test.jsx` invariato.
- [ ] **Step 5: TV vecchia**: `npm run build` (costruisce anche `/tv-vecchia`) senza errori, e il test ES5 della TV vecchia passa (`npx vitest run` sui test di `tvVecchia`). Un workout challenge sulla TV vecchia mostra la locandina Hyrox normale.
- [ ] **Step 6: Commit.**

---

### Task 7: La notifica del tempo sospetto

**Files:**
- Create: `supabase/functions/send-reminders/challenge.ts`
- Modify: `supabase/functions/send-reminders/index.ts` (modalità `challenge_sospetto`)
- Test: `src/lib/__tests__/challengeSospettoServer.test.js` (come gli altri test che importano i `.ts` del server)

**Interfaces:**
- Consumes: `challenge_risultati`, tabella `staff` (`ruolo = 'admin'`), l'invio push già usato da `broadcast.ts`.
- Produces: `testoSospetto({ nome, tempoMs, sesso }) -> { titolo, corpo }` (titolo «Tempo da controllare», corpo «<nome>: 4:41.2 alla PUSHFIT CHALLENGE (Uomini)») e `async notificaSospetto(db, risultatoId, chiamanteId) -> 'inviata'|'non_sospetto'|'non_tuo'`.

Regole: la funzione rilegge il risultato con il service role; manda **solo** se `sospetto = true` e il chiamante è il proprietario del risultato. Una volta sola: l'app la chiede solo quando `challenge_salva` risponde `nuovo` (Task 3). Destinatari: gli **admin** di `staff`, route `/challenge/staff`. Non va al coach della persona.
- [ ] **Step 1: Test che falliscono** su `testoSospetto` e sulle tre risposte di `notificaSospetto` con un `db` finto.
- [ ] **Step 2–4: Fallire, scrivere, passare.**
- [ ] **Step 5: Commit.** Il deploy di `send-reminders` lo fa il committente (va nei passi finali, Task 10).

---

### Task 8: La schermata dello staff (sospetti e ospiti)

**Files:**
- Create: `src/pages/ChallengeStaff.jsx`, `src/components/challenge/FoglioTempoManuale.jsx`
- Modify: `src/App.jsx` (rotta `/challenge/staff`, solo admin, dietro `SoloSeAccesa`)
- Test: `src/pages/__tests__/ChallengeStaff.test.jsx`

**Interfaces:**
- Consumes: Task 3 (`leggiSospetti`, `nascondi`, `segnaOspite`, `aggiungiManuale`, `togliManuale`), Task 2 (`formatTempoChallenge`).

Comportamento: tre parti. **Da controllare**: i risultati con `sospetto` (i più recenti in alto), con nome, tempo, parziali, tempo dell'orologio se c'è («Garmin: 7:12»), e il bottone **Nascondi / Rimetti**. **Ospiti ufficiali**: chi è ospite, con «Togli», e «Segna come ospite» scegliendo una persona che ha già fatto la challenge. **Tempo a mano**: `FoglioTempoManuale` (nome, Uomo/Donna, tempo `m:ss` o `m:ss.d`, parziali facoltativi) → riga manuale ospite; la lista delle righe manuali con «Togli» (`CustomConfirm`). Un non admin che apre la rotta torna a `/challenge`.
- [ ] **Step 1: Test che falliscono**: «Nascondi» chiama `nascondi(id, true)` e la riga diventa «Rimetti»; tempo `4:41.2` scritto a mano → `aggiungiManuale` con `tempoMs: 281200`; tempo illeggibile → il bottone resta spento; un coach non admin viene rimandato.
- [ ] **Step 2–4: Fallire, scrivere, passare.**
- [ ] **Step 5: Commit.**

---

### Task 9: Il tempo dell'orologio, per il confronto

**Files:**
- Create: `supabase/functions/_shared/challengeOrologio.ts`
- Modify: `supabase/functions/_shared/completaAttivita.ts` (`decidi`: prima di tutto il resto, `abbinaChallenge`)
- Test: `src/lib/__tests__/challengeOrologio.test.js`

**Interfaces:**
- Consumes: `fonte` di `completaAttivita.ts` (`fonte.tabella`, `fonte.chiave`, `fonte.nome`: vale per Garmin, Apple e gli orologi che verranno), la riga dell'attività (`giorno`, `durata_s`).
- Produces: `async abbinaChallenge(admin, fonte, athleteId, id, riga) -> boolean`: cerca, quel giorno, un `athlete_workout` dell'atleta con `workouts.sections.challenge`, un risultato senza `tempo_orologio_ms`, e nessuna attività già legata (`conAttivitaLegata`); se c'è, lega l'attività (`athlete_workout_id`, `abbinamento: 'auto'`), scrive `tempo_orologio_ms = durata_s*1000` e `fonte_orologio = fonte.nome` sul risultato, e torna `true`: `decidi` si ferma lì, **senza notifiche** e senza toccare lo stato (è già completata). Il tempo ufficiale non cambia mai. Tabelle della challenge assenti → `false` senza errore.
- [ ] **Step 1: Test che falliscono** con un `admin` finto: challenge del giorno con risultato → lega e scrive `fonte_orologio: 'garmin'`, `tempo_ms` invariato; con `fonte.nome = 'apple'` scrive `'apple'`; nessuna challenge → `false` e `decidi` prosegue come prima; tabella assente → `false`.
- [ ] **Step 2–4: Fallire, scrivere, passare**, e i test di `completaAttivita` esistenti restano verdi (`npx vitest run src/lib/__tests__ -t "abbina"` e l'intera suite del Task 10).
- [ ] **Step 5: Commit.** Il deploy di `garmin-webhook` e `apple-attivita` lo fa il committente.

---

### Task 10: Privacy, ambiente di prova, memoria e verifica finale

**Files:**
- Modify: `public/privacy-policy.html` e `src/lib/informativa.js` (voce «Classifica della PUSHFIT CHALLENGE»: cosa si mostra, nome o iniziali, come uscirne)
- Modify: `src/supabaseDemo.js` / `src/demoSemi.js` (una classifica finta con ospiti, così `npm run demo` la mostra)
- Create: `docs/memoria/challenge.md`
- Modify: `CLAUDE.md` (§0-bis la ventiquattresima eccezione «scritta, da applicare a mano»; §4 riga delle tre tabelle; §8 le chiavi `pushfit_challenge_sesso` e `pushfit_challenge_attesa`; §11 la riga della challenge), `BACKLOG.md`

- [ ] **Step 1: Privacy e ambiente di prova**, poi `npm run demo` e controllo nel browser: classifica Uomini/Donne, ospite in cima, «Fai la challenge», cronometro, schermata finale.
- [ ] **Step 2: `docs/memoria/challenge.md`** con stato, dove sta, decisioni e i **passi del committente**, in ordine: (1) sì esplicito e applicazione a mano di `challenge_2026-12-14.sql` controllando prima l'URL del progetto (`riyqtcssllupakjtoehj`); (2) `tools/verifica-challenge.sql` senza `FALLITO`; (3) deploy di `send-reminders`, `garmin-webhook`, `apple-attivita`; (4) `challenge` a `admin` e prova; (5) Hyrox al Garmin per tutti (`garmin_hyrox` a `tutti`, `garmin.md`), se non già fatto; (6) dopo la prova del committente, la soglia giusta in `challenge.soglia_sospetto_s`; (7) `challenge` a `tutti`.
- [ ] **Step 3: Verifica**: `npm test` (tutti verdi; annotare il numero), `npx eslint src` sui file nuovi senza problemi, `npm run build` con l'avvio **sotto 700 KB** (annotare quanto pesa) e il chunk della challenge separato da `index`.
- [ ] **Step 4: Commit** dei file per nome.
