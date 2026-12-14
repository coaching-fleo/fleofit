# La prova condotta per un ospite e la classifica sulla TV — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** chi conduce (admin o abilitato) fa partire la challenge per un ospite (nome nuovo o atleta), il tempo va all'ospite e si collega dopo a un profilo; dal telefono, a fine prova, la TV mostra la classifica completa (solo ospiti o globale).

**Architecture:** la prova condotta è un workout della challenge creato da chi conduce con `sections.per`, **senza** assegnazione per chi conduce; due RPC nuove (`challenge_inizia_per`, `challenge_salva_per`) e una per collegare (`challenge_collega`). La scheda, il cronometro, la fine e la coda senza rete sono quelli di oggi, con un ramo «condotta». La classifica sulla TV è una fase nuova (`classifica`) dello stato che il telefono manda già alla TV; `FineTV` non cambia.

**Tech Stack:** React 19, Vitest + jsdom, Supabase (Postgres plpgsql, RLS, Edge Function Deno `send-reminders`).

**Spec:** `docs/superpowers/specs/2026-12-14-challenge-ospiti-design.md` (approvato il 14/12/2026). Contesto: `docs/memoria/challenge.md`, `supabase/schema/challenge_2026-12-14.sql`.

## Global Constraints

- Si lavora su `app`. Nessun push. Commit con i file **per nome**, messaggio in italiano, chiuso da `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- 🔒 Schema: la migrazione si **scrive** soltanto (`supabase/schema/challenge_ospiti_2026-12-14.sql`); la applica a mano il committente. Senza la migrazione l'app nasconde i tasti nuovi e «Fai la challenge» va come oggi.
- 🔴 «Fai la challenge» (`challenge_inizia`, `challenge_salva`, `FoglioFaiChallenge`) **non cambia**.
- 🔴 `FineTV` di `src/components/challenge/ChallengeTV.jsx` **non cambia** (né markup né testi).
- Conduttore = `e_admin()` e email ≠ `demo@fleofit.it`, **oppure** `challenge_persone.conduce = true`. Nel client: `eAdmin(role) || scelta.conduce`.
- Collegare, nascondere, rimettere: solo admin meno `demo@fleofit.it`.
- Ogni RPC nuova: `security definer set search_path = ''`, `challenge_accesa()` controllata, `revoke … from public, anon` + `grant … to authenticated`.
- Mai una chiave esterna nuova fra tabelle già collegate (CLAUDE.md §9): `challenge_risultati.workout_id` **senza** foreign key.
- Interfaccia in italiano, niente emoji, niente `alert()`/`confirm()`: `CustomConfirm`. Fogli nuovi nello stile di `FoglioFaiChallenge` (`CorniceFoglio`, `Selettore`, `BOTTONE_BRAND`, `LABEL`). Aptica solo dai verbi di `src/lib/aptica.js`.
- La demo (`src/demoChallenge.js`) rispecchia ogni RPC nuova.

## Review Focus

1. **Un ospite col nome nuovo, sotto i 5 minuti**: la push «tempo sospetto» deve arrivare agli admin col **nome scritto al volo** (oggi `notificaSospetto` risponde `non_tuo` perché `utente_id` è null) — Task 3.
2. **«Torna al tempo» dopo la classifica sulla TV**: la TV non deve risuonare il beep finale (oggi `beepChallengeTV` dà `'finale'` passando da qualunque fase non `fine` a `fine`) — Task 4.
3. **Riaprire la scheda di una prova condotta già salvata**: deve dire «Fatta», non riproporre «Inizia la challenge» (chi conduce non legge `challenge_risultati` di altri) — Task 1 (`sections.per.fatta`) e Task 7.
4. **Prova condotta senza rete**: la voce in coda non deve scontrarsi con quelle di «Fai la challenge» (oggi la chiave è `athleteWorkoutId`, che qui non c'è) e va ripresa con `challenge_salva_per` — Task 2.
5. **Atleta condotto con l'orologio collegato**: l'assegnazione nasce già `completed`; il trigger `garmin_invii_assegnazioni` non deve mandargli il workout. L'implementatore del Task 1 legge la funzione del trigger in `supabase/schema/garmin_2026-10-27.sql` e, se manda anche le `completed`, lo scrive nel file della migrazione come caso noto e lo segnala nel report (nessuna modifica al trigger senza un sì).

---

### Task 1: La migrazione, il ritorno indietro e la verifica

**Files:**
- Create: `supabase/schema/challenge_ospiti_2026-12-14.sql`
- Create: `supabase/schema/challenge_ospiti_2026-12-14_indietro.sql`
- Modify: `tools/verifica-challenge.sql` (casi dal 17)

**Interfaces:**
- Produces (SQL, usati dai Task 2, 3, 8):
  - `challenge_persone.conduce boolean not null default false`
  - `challenge_risultati.workout_id uuid` (indice unico parziale `where workout_id is not null`), `challenge_risultati.condotto_da uuid`; `fonte` ammette `'app' | 'manuale' | 'condotta'` (il check va ricreato: prima leggere il nome vero con `select conname from pg_constraint where conrelid = 'public.challenge_risultati'::regclass and contype = 'c'`, poi `drop constraint if exists` col nome letto, nel file scritto come commento-istruzione più `alter table … drop constraint if exists challenge_risultati_fonte_check`).
  - `challenge_conduce() returns boolean` — admin non demo, o `conduce` della propria riga.
  - `challenge_inizia_per(p_sesso text, p_utente uuid, p_nome text, p_ospite boolean) returns table (workout_id uuid)`
  - `challenge_salva_per(p_workout uuid, p_tempo_ms integer, p_parziali jsonb) returns table (risultato_id uuid, sospetto boolean, nuovo boolean, chiave text)`
  - `challenge_collega(p_risultato uuid, p_utente uuid) returns void`
  - Il workout condotto: `sections` come quello di `challenge_inizia` più `per: { nome text, utente uuid|null, ospite boolean, fatta boolean }`; `creato_da` = chi conduce; nessuna riga `athlete_workouts` alla partenza.

- [ ] **Step 1: Scrivere i casi di verifica 17–28 in `tools/verifica-challenge.sql`**, nel formato dei casi esistenti (blocco con `SENTINELLA`, `raise exception 'FALLITO: N. …'`, helper `pg_temp.come`, `pg_temp.deve_fallire_con`, `pg_temp.righe`). Casi:
  17. un atleta qualunque (`m`): `challenge_inizia_per` fallisce con `non autorizzato`;
  18. admin: nome nuovo «Ospite Prova» → un workout con `sections.per.nome = 'Ospite Prova'`, `creato_da = adm`, **zero** righe in `athlete_workouts` per quel workout;
  19. la seconda `challenge_inizia_per` con gli stessi argomenti lo stesso giorno restituisce lo **stesso** `workout_id`;
  20. `challenge_salva_per` (90 s): riga `fonte='condotta'`, `utente_id` null, `nome_libero='Ospite Prova'`, `ospite_manuale = true`, `sospetto = true`, `condotto_da = adm`, `chiave = 'm:'||risultato_id`; `sections.per.fatta = true`; rifatta, `nuovo = false` e nessuna riga in più;
  21. la classifica uomini mostra «Ospite Prova» con `ospite = true`;
  22. abilitato: `update challenge_persone set conduce = true` per `p` (come admin), poi `p` conduce un nome nuovo con successo; `p` che passa `p_utente` o `p_ospite = true` con un atleta: `p_utente` accettato solo se `p` è staff, altrimenti `non autorizzato`;
  23. admin conduce per l'atleta `d` (senza riga in `challenge_persone`): dopo il salvataggio `d` ha un'assegnazione `completed` con `completed_date = oggi`, la riga di `challenge_persone` di `d` ha `mostra = 'iniziali'`, la classifica donne la mostra con le iniziali e `mio = true` vista da `d`;
  24. un admin conduce per `m` con `p_ospite = false` quando `m` è già ospite: `m` resta ospite;
  25. un abilitato non admin con `p_ospite = true` su un atleta: `challenge_persone.ospite` **non** cambia;
  26. `challenge_collega` della riga del caso 20 a `q`: `utente_id = q`, `nome_libero` null, `challenge_persone.ospite` di `q` = true, `q` ha un'assegnazione `completed` con `completed_date` = il giorno della prova e `athlete_workout_id` valorizzato; ricollegarla fallisce con `già collegato`;
  27. `challenge_collega` da `m` (non admin) e da `demo@fleofit.it` falliscono con `non autorizzato`; un `update` diretto di `utente_id` su una riga senza account, come admin, fallisce (il trigger);
  28. una riga `manuale` (inserita come oggi) si collega con `challenge_collega`: resta `fonte = 'manuale'`, niente assegnazione.

- [ ] **Step 2: Scrivere la migrazione `challenge_ospiti_2026-12-14.sql`**, con testata come `challenge_2026-12-14.sql` (cosa fa, venticinquesima eccezione, da applicare a mano, ordine dei passi). Regole che il corpo deve rispettare:
  - `challenge_inizia_per`: `uid` non null, `challenge_accesa()`, `challenge_conduce()`, sesso valido; **esattamente uno** fra `p_utente` e `p_nome` (nome `btrim`, 1–80 caratteri, se no `nome non valido` 22023); `p_utente` solo se `public.e_staff()` (se no `non autorizzato`) e l'atleta esiste e non è cancellato (`senza_profilo_atleta`); `per.nome` = `p_nome`, o `btrim(name||' '||surname)` dell'atleta; `per.ospite` = `coalesce(p_ospite, true)` con un nome nuovo, = `p_ospite` con un atleta solo se `e_admin()` (se no `false`). Riuso: workout di oggi con `creato_da = uid`, stesso sesso, stessa `per.utente` (o stesso `per.nome` senza utente), `per.fatta` non vera, senza riga in `challenge_risultati.workout_id`. Esercizi, titolo e blocchi come `challenge_inizia`. `workouts.athlete_id` resta null.
  - `challenge_salva_per`: workout con `sections.per`, `creato_da = uid`, `challenge_conduce()`; idempotente su `workout_id` (come `challenge_salva` su `athlete_workout_id`, con `on conflict do nothing`); stessi controlli di tempo e parziali di `challenge_salva` (il conteggio **prima** dell'`if`). Con un nome nuovo: riga `fonte='condotta'`, `nome_libero`, `ospite_manuale = per.ospite`, `condotto_da = uid`. Con un atleta: crea l'assegnazione `completed` di oggi e la riga con `utente_id` = l'atleta, `athlete_workout_id` = quella, `condotto_da = uid`; `insert into challenge_persone (utente_id, mostra) values (atleta, 'iniziali') on conflict do nothing`; se `per.ospite` è vero, `ospite = true`. Poi `sections = jsonb_set(sections, '{per,fatta}', 'true')`. `chiave` = `coalesce(md5(utente_id::text), 'm:'||id)`, la stessa formula di `challenge_classifica`.
  - `challenge_collega`: admin non demo; la riga esiste e ha `utente_id` null (se no `già collegato`, 22023); l'atleta esiste e non è cancellato. Imposta `set_config('challenge.collega', 'si', true)`, poi aggiorna `utente_id = p_utente`, `nome_libero = null`; con `fonte = 'condotta'` e `workout_id` crea l'assegnazione `completed` col `completed_date` = `giorno` della riga e la scrive in `athlete_workout_id`; `ospite_manuale` vero → `challenge_persone.ospite = true` (upsert); non tocca `mostra` né `fuori_classifica`; `challenge_persone` creata se manca con i valori di default.
  - `challenge_risultati_regole` ridefinita: le regole di `'app'` valgono anche per `'condotta'`; la regola «una riga manuale non ha account né workout» e il cambio di `utente_id`/`nome_libero`/`athlete_workout_id` su una riga senza account passano **solo** con `current_setting('challenge.collega', true) = 'si'`.
  - `challenge_mia_scelta` non si tocca; la policy di modifica admin su `challenge_persone` copre già `conduce`.
  - Grant come il §5 di `challenge_2026-12-14.sql`.

- [ ] **Step 3: Scrivere `…_indietro.sql`**: drop delle tre RPC e di `challenge_conduce`, `delete from challenge_risultati where fonte = 'condotta'`, ricreazione del check `fonte in ('app','manuale')`, drop delle colonne `workout_id`, `condotto_da`, `conduce`, la funzione delle regole com'era in `challenge_2026-12-14.sql`.

- [ ] **Step 4: Controllo dei file** (il database di produzione non si tocca: niente da eseguire). `grep -c "create or replace function" supabase/schema/challenge_ospiti_2026-12-14.sql` = 5 (le quattro nuove più le regole); ogni funzione nuova compare in una riga `grant execute … to authenticated`; il numero di `$$` in ogni file è pari.

- [ ] **Step 5: Commit** — `git add supabase/schema/challenge_ospiti_2026-12-14.sql supabase/schema/challenge_ospiti_2026-12-14_indietro.sql tools/verifica-challenge.sql` · «Challenge: migrazione della prova condotta per un ospite (da applicare a mano)».

---

### Task 2: Il client dei dati — RPC, coda senza rete, demo

**Files:**
- Modify: `src/lib/challengeDb.js`, `src/lib/codaChallenge.js`, `src/demoChallenge.js`
- Test: `src/lib/__tests__/challengeDb.test.js`, `src/lib/__tests__/codaChallenge.test.js` (quelli che esistono; se mancano, crearli accanto)

**Interfaces:**
- Consumes: le RPC del Task 1.
- Produces:
  - `leggiMiaScelta()` → `{ disponibile, mostra, fuori, ospite, conduce }` (`conduce` false se la colonna non c'è: errore `42703` → `conduce: false`, non un errore).
  - `iniziaPer({ sesso, utenteId = null, nome = null, ospite })` → `{ workoutId }` | `{ errore }` (errori come `iniziaChallenge`; `'non_autorizzato'`, `'nome_non_valido'`, `'senza_profilo_atleta'`, `'non_disponibile'` per funzione assente `PGRST202`/`42883`).
  - `salvaRisultato({ uid, athleteWorkoutId = null, workoutId = null, tempoMs, parziali })`: con `workoutId` e senza `athleteWorkoutId` chiama `challenge_salva_per`; l'esito porta anche `chiave` (null per `challenge_salva`).
  - `collegaRisultato(risultatoId, utenteId)` → `{ ok: true }` | `{ errore }`.
  - `segnaConduce(utenteId, conduce)` (upsert su `challenge_persone`, come `segnaOspite`).
  - `leggiConduttori()` → `[{ utenteId, nome }]` (righe `conduce = true` + `nomiAtleti`).
  - `leggiSenzaAccount()` sostituisce `leggiManuali()` → `[{ id, nome, sesso, tempo_ms, fonte, giorno, ospite }]` per le righe con `utente_id` null (`manuale` e `condotta`). `leggiManuali` resta come alias finché `ChallengeStaff` non passa a quella nuova (Task 8), poi si toglie.
  - Coda: ogni voce ha `chiave = athleteWorkoutId ?? 'w:' + workoutId`; `mettiInCoda`, `togliDallaCoda(chiave)`, `tentativoInCoda(chiave)` usano la chiave. Le voci vecchie (senza `chiave`) si leggono con `athleteWorkoutId`.

- [ ] **Step 1: Test che falliscono**:
  - `salvaRisultato({ uid:'u1', workoutId:'w9', tempoMs:90000, parziali:[] })` chiama `rpc('challenge_salva_per', { p_workout:'w9', p_tempo_ms:90000, p_parziali:[] })` e restituisce `{ risultatoId, sospetto, nuovo, chiave:'m:r9' }`;
  - la stessa con la rete giù mette in coda `{ chiave:'w:w9', workoutId:'w9', … }` e torna `{ inAttesa:true }`; `tentativoInCoda('w:w9')` è vero; una voce `{ athleteWorkoutId:'aw1' }` già in coda non viene scartata come doppione;
  - `riprovaInAttesa('u1')` rimanda la voce condotta con `challenge_salva_per` e quella normale con `challenge_salva`;
  - una voce vecchia senza `chiave` (`{ uid, athleteWorkoutId:'aw1', … }`) è trovata da `tentativoInCoda('aw1')`;
  - `iniziaPer({ sesso:'uomo', nome:'Mario', ospite:true })` → `rpc('challenge_inizia_per', { p_sesso:'uomo', p_utente:null, p_nome:'Mario', p_ospite:true })`; errore `PGRST202` → `{ errore:'non_disponibile' }`;
  - `leggiMiaScelta()` con la select che risponde `42703` riprova senza `conduce` e torna `conduce:false`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/challengeDb.test.js src/lib/__tests__/codaChallenge.test.js` → FAIL.
- [ ] **Step 3: Implementare** nei tre file. `avvisaSospetto` resta chiamata per ogni esito `sospetto` (anche condotto). La demo: `challenge_inizia_per`, `challenge_salva_per`, `challenge_collega` in `rpcChallenge`, con le stesse regole del Task 1 (utente demo = conduttore, perché admin), e `conduce` nei semi.
- [ ] **Step 4:** stessi test → PASS; `npx vitest run src/components/challenge src/pages/__tests__/Challenge.test.jsx` → PASS (nessuna regressione).
- [ ] **Step 5: Commit** dei tre file e dei test · «Challenge: client della prova condotta, coda e demo».

---

### Task 3: La push del tempo sospetto per le prove condotte

**Files:**
- Modify: `supabase/functions/send-reminders/challenge.ts`
- Test: il test esistente di `challenge.ts` (cercarlo con `grep -rl "testoSospetto" src supabase`)

**Interfaces:**
- `notificaSospetto(db, risultatoId, chiamanteId, invia)`: autorizzato se `r.utente_id === chiamanteId` **oppure** `r.condotto_da === chiamanteId`; la select legge anche `condotto_da, nome_libero`; nome = `nome_libero` se `utente_id` è null, se no quello dell'atleta.

- [ ] **Step 1: Test che falliscono**: riga `{ utente_id:null, condotto_da:'c1', nome_libero:'Ospite Prova', sospetto:true }` chiamata da `c1` → manda la notifica con «Ospite Prova» nel testo; la stessa chiamata da `x2` → `'non_tuo'`; riga di un atleta condotta da `c1` chiamata da `c1` → notifica col nome dell'atleta.
- [ ] **Step 2:** eseguire il test → FAIL.
- [ ] **Step 3: Implementare.**
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Commit** · «Challenge: la push del tempo sospetto anche per le prove condotte». La funzione va **ripubblicata** (`send-reminders`) dopo che il committente ha applicato la migrazione: scriverlo nel report.

---

### Task 4: La classifica sulla TV

**Files:**
- Create: `src/components/challenge/ClassificaTV.jsx`
- Modify: `src/components/challenge/ChallengeTV.jsx` (una riga di smistamento), `src/lib/challenge.js` (`beepChallengeTV`, `paginaClassifica`)
- Test: `src/components/challenge/__tests__/ChallengeTV.test.jsx`, `src/lib/__tests__/challenge.test.js`, `src/pages/__tests__/TVDashboardChallenge.test.jsx`

**Interfaces:**
- Stato che la TV riceve: `{ fase:'classifica', variante:'ospiti'|'globale', sesso:'uomo'|'donna', righe:[{ posizione, chiave, nome, tempo_ms, ospite }], evidenzia: string|null }`.
- `paginaClassifica(righe, evidenzia, perPagina = 10)` → `{ pagine: righe[][], paginaEvidenziata: number }` (la pagina che contiene `evidenzia`, 0 se assente).
- `ClassificaTV({ stato })`: logo, titolo «Classifica · Uomini» / «Ospiti · Donne», righe con posizione, nome, «Ospite» (solo nella variante globale) e tempo (`formatTempoChallenge`), la riga `evidenzia` in giallo brand con `aria-current="true"`. Parte dalla pagina evidenziata e cambia pagina da sola ogni **8 secondi** se le pagine sono più di una; un indicatore «2 / 3».

- [ ] **Step 1: Test che falliscono**:
  - `beepChallengeTV({ fase:'fine' }, { fase:'classifica' })` → null; `beepChallengeTV({ fase:'classifica' }, { fase:'fine' })` → null; `beepChallengeTV({ fase:'corsa' }, { fase:'fine' })` → `'finale'` (resta);
  - `paginaClassifica` con 23 righe ed `evidenzia` la 15ª → 3 pagine, `paginaEvidenziata: 1`;
  - `ChallengeTV` con `stato.fase = 'classifica'` mostra «Classifica · Uomini», 10 righe, la riga evidenziata con `aria-current`, e **non** il «Il tuo tempo» di `FineTV`; con `variante:'ospiti'` il titolo «Ospiti · Uomini»; con `fase:'fine'` il rendering di `FineTV` è identico a prima (snapshot del testo di `FineTV` preso prima della modifica);
  - con fake timers, dopo 8 s si vede la pagina successiva.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/challenge.test.js src/components/challenge/__tests__/ChallengeTV.test.jsx` → FAIL.
- [ ] **Step 3: Implementare.** In `ChallengeTV`, subito dopo la riga di `FineTV`: `if (fase === 'classifica') return <ClassificaTV stato={stato} />`. `beepChallengeTV`: `'finale'` solo se `prima.fase` non è né `fine` né `classifica`. Misure in px della tela 1920×1080 come le altre schermate della challenge.
- [ ] **Step 4:** i tre file di test → PASS.
- [ ] **Step 5: Commit** · «Challenge: la classifica completa sulla TV».

---

### Task 5: La fine sul telefono — salvataggio condotto e «Classifica sulla TV»

**Files:**
- Modify: `src/components/challenge/FineChallenge.jsx`, `src/components/challenge/TimerChallenge.jsx` (`SessioneChallenge`)
- Test: `src/components/challenge/__tests__/FineChallenge.test.jsx`

**Interfaces:**
- Consumes: `salvaRisultato` con `workoutId` e `chiave` (Task 2), lo stato TV del Task 4.
- `SessioneChallenge({ sesso, athleteWorkoutId, workoutId = null, per = null, utenteId, tvCode, onChiudi, onSalvato, onClassifica })` passa `workoutId`, `per` e `tv={!!tvCode}` a `FineChallenge`.
- `FineChallenge`: con `per` salva con `{ uid, workoutId, tempoMs, parziali }` (senza `athleteWorkoutId`); trova la propria riga in classifica per `chiave` (quella restituita dal salvataggio) invece che per `mio`; in testa mostra «Prova di <per.nome>»; il ramo «fuori dalla classifica / Rientra in classifica» vale solo **senza** `per`.
- Nuovo tasto «Classifica sulla TV» (`BOTTONE_QUIETO`), terzo accanto a «Vai al workout» e «Classifica», solo con `tv` vero **ed** esito `salvato`. Al tocco mostra due bottoni «Solo ospiti» · «Globale»; la scelta legge `leggiClassifica(sesso)`, per «Solo ospiti» tiene le righe con `ospite` e le rinumera da 1, e manda `onStato({ fase:'classifica', variante, sesso, righe, evidenzia: chiave })`. Il tasto diventa «Torna al tempo», che rimanda l'ultimo stato `fine` mandato (con `nome` e `posizione`).

- [ ] **Step 1: Test che falliscono**:
  - con `per={{ nome:'Ospite Prova' }}` e `workoutId='w9'` chiama `salvaRisultato` con `workoutId:'w9'` e senza `athleteWorkoutId`, mostra «Prova di Ospite Prova» e la posizione della riga con `chiave:'m:r9'`;
  - senza `tv` il tasto «Classifica sulla TV» non c'è; con `tv` e il tempo in attesa (`inAttesa`) non c'è; con `tv` e salvato c'è;
  - «Classifica sulla TV» → «Solo ospiti» manda a `onStato` `fase:'classifica'`, `variante:'ospiti'`, solo le righe ospite rinumerate da 1, `evidenzia` = la chiave; poi «Torna al tempo» rimanda lo stato `fine` con `posizione`;
  - i test esistenti di `FineChallenge` restano verdi.
- [ ] **Step 2:** `npx vitest run src/components/challenge/__tests__/FineChallenge.test.jsx` → FAIL.
- [ ] **Step 3: Implementare.**
- [ ] **Step 4:** `npx vitest run src/components/challenge` → PASS.
- [ ] **Step 5: Commit** · «Challenge: fine della prova condotta e classifica sulla TV dal telefono».

---

### Task 6: «Fai partire per un ospite» nella pagina della challenge

**Files:**
- Create: `src/components/challenge/FoglioPerOspite.jsx`
- Modify: `src/pages/Challenge.jsx`
- Test: `src/pages/__tests__/Challenge.test.jsx`, `src/components/challenge/__tests__/FoglioPerOspite.test.jsx`

**Interfaces:**
- Consumes: `leggiMiaScelta().conduce`, `iniziaPer` (Task 2).
- `FoglioPerOspite({ aperto, onChiudi, onPartito(workoutId), puoScegliereAtleta, eAdmin })`: `Selettore` Uomo/Donna (proposta: `sessoRicordato`); campo «Nome e cognome»; se `puoScegliereAtleta`, «Oppure scegli un atleta» con `CampoRicerca` (`src/components/ArchivioUI.jsx`), la lista da `supabase.from('athletes').select('id, name, surname').is('deleted_at', null).order('name')` passata da `escludiDallaRubrica` e filtrata con `filtraPerNome` (`src/lib/rigaAtleta.js`); scegliere un atleta svuota il nome e viceversa; interruttore «Ospite ufficiale» acceso di base, mostrato con un atleta solo se `eAdmin`; «Fai partire» disabilitato finché non c'è un nome (≥1 carattere dopo `trim`) o un atleta. Errori sotto il bottone, con i testi: `non_autorizzato` «Non puoi condurre prove.», `senza_profilo_atleta` «Questo atleta non ha più il profilo.», rete «Senza rete non si parte: riprova fra poco.».
- In `Challenge.jsx`: conduttore = `eAdmin(role) || scelta?.conduce === true`; sotto «Fai la challenge» (che non cambia) un `BOTTONE_QUIETO` largo «Fai partire per un ospite», solo per il conduttore. `onPartito(w)` → `navigate('/workout/' + w + '?challenge=1')`. `puoScegliereAtleta = eStaff(role)`.

- [ ] **Step 1: Test che falliscono**: un atleta qualunque non vede «Fai partire per un ospite»; un admin sì; un atleta con `conduce:true` sì, e nel foglio non vede «Oppure scegli un atleta»; nome «Mario Rossi» + «Fai partire» chiama `iniziaPer({ sesso:'uomo', utenteId:null, nome:'Mario Rossi', ospite:true })` e naviga a `/workout/w9?challenge=1`; da admin, scegliere un atleta svuota il nome e chiama `iniziaPer` con `utenteId`; «Fai la challenge» chiama ancora `iniziaChallenge` come prima.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/Challenge.test.jsx src/components/challenge/__tests__/FoglioPerOspite.test.jsx` → FAIL.
- [ ] **Step 3: Implementare.**
- [ ] **Step 4:** stessi test → PASS.
- [ ] **Step 5: Commit** · «Challenge: far partire la prova per un ospite».

---

### Task 7: La scheda di una prova condotta

**Files:**
- Modify: `src/pages/WorkoutDetail.jsx`
- Test: `src/pages/__tests__/WorkoutDetailChallenge.test.jsx`

**Interfaces:**
- Consumes: `sections.per` (Task 1), `SessioneChallenge` con `workoutId`/`per` (Task 5), `tentativoInCoda('w:'+id)` (Task 2).
- Nel ramo challenge (dove oggi ci sono `inChallenge` e `mioTentativo`): `const per = workout?.sections?.per`, `const condotta = inChallenge && !!per && workout?.creato_da === user?.id`. `timerDisponibile` vale anche con `condotta`; il blocco «La challenge si fa dal telefono di chi la prova» non vale con `condotta`; `apriTimer` apre la sessione con `condotta`. Fatta = `per.fatta === true || tentativoInCoda('w:' + workout.id)`: al posto del bottone, «Fatta» e «Nuova prova per un ospite» che porta a `/challenge`. Sopra il bottone la riga «Prova di <per.nome>». `onSalvato` per la condotta segna fatta in locale (stato) finché la scheda non si ricarica. `SessioneChallenge` riceve `workoutId={workout.id}` e `per`.
- Per chi non ha creato la prova (l'atleta condotto, che la vede dal calendario dopo il salvataggio) resta il comportamento di oggi: assegnazione `completed`, nessun «Segna come completato».

- [ ] **Step 1: Test che falliscono**: workout `{ sections:{ challenge:'c1', sesso:'uomo', per:{ nome:'Ospite Prova', fatta:false } }, creato_da:'u1' }` aperto da `u1` senza assegnazione → «Prova di Ospite Prova» e «Inizia la challenge», **non** «La challenge si fa dal telefono di chi la prova»; con `per.fatta:true` → «Fatta» e niente «Inizia la challenge»; lo stesso workout aperto da `u2` (non creatore) senza assegnazione → il messaggio di blocco di oggi; i test esistenti della challenge nella scheda restano verdi.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/WorkoutDetailChallenge.test.jsx` → FAIL.
- [ ] **Step 3: Implementare.**
- [ ] **Step 4:** stesso test → PASS; `npx eslint src/pages/WorkoutDetail.jsx` non ha più problemi di prima (contarli prima della modifica).
- [ ] **Step 5: Commit** · «Challenge: la scheda della prova condotta».

---

### Task 8: La pagina dello staff — chi conduce e collegare un tempo

**Files:**
- Create: `src/components/challenge/FoglioCollega.jsx`
- Modify: `src/pages/ChallengeStaff.jsx`, `src/lib/challengeDb.js` (togliere l'alias `leggiManuali`)
- Test: `src/pages/__tests__/ChallengeStaff.test.jsx` (se non esiste, crearlo con `montaPagina` di `src/test/montaPagina.jsx`)

**Interfaces:**
- Consumes: `leggiConduttori`, `segnaConduce`, `leggiSenzaAccount`, `collegaRisultato` (Task 2).
- Sezione nuova «Chi conduce le prove»: le persone con `conduce`, ognuna con «Togli»; «Abilita qualcuno» apre la scelta di un atleta (stessa lista e ricerca del Task 6, estratta in un componente comune `ScegliAtleta({ onScelto })` in `src/components/challenge/ScegliAtleta.jsx` e usata da tutti e due i fogli).
- La sezione «Tempi a mano» diventa «Ospiti senza account»: le righe di `leggiSenzaAccount`, con «a mano» o «al volo» accanto, e due tasti: «Collega a un profilo» (tutte) e «Togli» (solo `manuale`, come oggi). «Collega a un profilo» apre `FoglioCollega` (lo stile di `FoglioTempoManuale`, con `ScegliAtleta`) e, scelto l'atleta, un `CustomConfirm` «Il tempo di <nome> passa a <atleta>. Non si torna indietro da qui.»; confermato chiama `collegaRisultato` e ricarica.
- «Aggiungi un tempo a mano» resta com'è.

- [ ] **Step 1: Test che falliscono**: la pagina mostra «Chi conduce le prove» con i conduttori letti; «Togli» chiama `segnaConduce(id, false)`; «Ospiti senza account» elenca una riga `condotta` con «al volo» e senza «Togli», una `manuale` con «a mano» e «Togli»; «Collega a un profilo» → scelta atleta → conferma → `collegaRisultato('r9', 'a1')` e la lista si ricarica; un errore di `collegaRisultato` mostra l'avviso calmo, non chiude il foglio.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/ChallengeStaff.test.jsx` → FAIL.
- [ ] **Step 3: Implementare** (`FoglioPerOspite` del Task 6 passa a `ScegliAtleta`).
- [ ] **Step 4:** `npx vitest run src/pages/__tests__/ChallengeStaff.test.jsx src/components/challenge src/pages/__tests__/Challenge.test.jsx` → PASS.
- [ ] **Step 5: Commit** · «Challenge: chi conduce le prove e collegare un tempo a un profilo».

---

### Task 9: Memoria, prova nella demo, suite intera

**Files:**
- Modify: `docs/memoria/challenge.md`, `CLAUDE.md` (§0-bis: la venticinquesima eccezione, «scritta, da applicare a mano»; §4: una riga sotto la challenge per `conduce`, `workout_id`, `condotto_da`, `fonte 'condotta'`)

- [ ] **Step 1:** In `docs/memoria/challenge.md` una sezione «La prova condotta per un ospite» (cosa fa, le scelte del progetto, i passi del committente: applicare `challenge_ospiti_2026-12-14.sql`, eseguire `tools/verifica-challenge.sql` fino al caso 28, ripubblicare `send-reminders`), e la classifica sulla TV.
- [ ] **Step 2:** `npm test` → tutti verdi (riportare il numero). `npm run build` → riuscito, e il plugin `sorvegliaAvvio` sotto i 700 KB.
- [ ] **Step 3:** Prova nella demo (`challenge-atleta` di `.claude/launch.json`, o `npm run demo` per l'admin): «Fai partire per un ospite» con un nome → cronometro → fine con «Prova di …» e posizione; scheda riaperta → «Fatta»; staff → «Collega a un profilo». Screenshot della fine e della pagina dello staff.
- [ ] **Step 4: Commit** di `docs/memoria/challenge.md` e `CLAUDE.md` (solo i pezzi di questo lavoro) · «Memoria: la prova condotta per un ospite e la classifica sulla TV».
