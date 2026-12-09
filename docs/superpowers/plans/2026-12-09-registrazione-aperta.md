# Registrazione aperta (atleta, coach, centro) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chi scarica PUSHFIT si iscrive da solo come Atleta (senza codice, senza coach), Coach o Centro (subito operativi, IA bloccata finché un admin non li abilita); un atleta già iscritto si collega a un coach dopo, col link o col codice.

**Architecture:** Una migrazione (colonna `staff.abilitato_il`, funzioni di iscrizione/collegamento, chiusura delle policy che si fidavano di `e_staff()`, atleti «liberi» nascosti agli admin) provata in locale prima di tutto; Edge Function che rifiutano l'IA ai non abilitati; client che regge anche senza migrazione (tutto ciò che è nuovo si nasconde se le funzioni mancano) e dietro l'interruttore `registrazione_aperta`.

**Tech Stack:** React 19 + Vite, Capacitor, Supabase (Postgres, RLS, Edge Function Deno), vitest + jsdom, Postgres locale per la prova SQL.

**Spec:** `docs/superpowers/specs/2026-12-09-registrazione-aperta-design.md` — leggerla per intero prima del primo task. Leggere anche `docs/memoria/accesso.md` (login, `ProtectedRoute`), `docs/memoria/centro.md`, `docs/memoria/database.md`, `docs/memoria/home-atleta.md`, `docs/memoria/impostazioni.md` prima dei task che toccano quelle parti (CLAUDE.md §11).

## Global Constraints

- Si lavora su `app`. Niente push su `main`. Commit con i file nominati, mai `git add -A`.
- 🔒 **La migrazione NON si applica a Supabase**: si scrive, si prova in locale, la applica a mano il committente. Prima di dargliela: la lettura di conteggio del Task 1 (atleti «liberi» di oggi) — se il conteggio non è zero ci si ferma e si chiede.
- 🔴 Le app sugli Store (≤ 1.2.7) devono continuare a funzionare: `riscatta_codice_invito` e `codice_invito_valido` restano **identiche**; `staff.abilitato_il` ha `default now()`; `elenco_staff` aggiunge colonne, non ne toglie.
- 🔴 Il client deve reggere **prima** della migrazione: ogni RPC nuova si chiama con il ripiego «funzione assente» (`PGRST202`/`42883`, come `codiceInvitoDb.js`) e la parte nuova si nasconde. `abilitato` si legge con una **query separata**, mai nella `select('ruolo')` di `leggiRuolo`/`ruoloStaff`. Colonna assente = abilitato.
- `demo@fleofit.it`: mai `iscrivimi_staff`, mai `abilita_coach`; non vede atleti liberi.
- Tutto il nuovo (scelta Coach/Centro, «Non ho un codice», Home senza coach, voce «Hai un codice del coach?») è visibile solo con `funzioni_app.registrazione_aperta` = `tutti` (`useFunzione('registrazione_aperta')`). Spento = l'app di oggi.
- Interfaccia e commenti in italiano; nomi come i file vicini.
- Fogli e modali: `createPortal(…, document.body)`, **stesso stile del foglio esistente dei feedback degli atleti** (regola del committente); chiudibili col tasto indietro Android (X `aria-label="Chiudi"` o bottone «Annulla»).
- Mai `alert()`/`confirm()`: `setAlertInfo`/`setConfirmInfo`. Aptica solo da `src/lib/aptica.js`. localStorage solo con `leggiJson`/`scriviJson`.
- Il chunk `index` resta ≤ 620 KB (`sorvegliaIndex`): ogni foglio nuovo e ogni lib usata da un solo ramo si importa **pigro**.
- Ogni test nuovo si vede fallire rompendo apposta il codice che copre (CLAUDE.md §9).
- Testi fissati dalla spec: «Non ho un codice»; «Vuoi farti seguire da **{nome}**?»; «Sei già seguito da **{nomi}**» con bottoni **Tieni tutti e due** · **Passa a {nome}** · **Annulla**; «Hai un coach?» (card Home); «Hai un codice del coach?» (profilo); interruttore admin «IA abilitata».

## Review Focus

1. **Onboarding come Coach/Centro senza rete o prima della migrazione**: il profilo atleta si salva, si entra da atleta, si dice che la richiesta non è partita e si può riprovare (dal profilo). Test nel Task 6.
2. **Link del coach che già lo segue** (o codice già usato da lui stesso): nessun foglio «già seguito», nessuna seconda notifica — «Mario Rossi ti segue già». Test nel Task 1 (SQL) e Task 7 (`statoCollegamento`).
3. **Codice inesistente, disattivato o usato da un altro**: si dice chiaramente e si può riscrivere; mai un collegamento a metà. Test nel Task 1 e Task 7.
4. **Uno dello staff che apre il link di un coach** (i coach hanno anche una riga `athletes`): niente collegamento — «I link d'invito sono per gli atleti». Test nel Task 1 (`collega_coach` rifiuta lo staff) e Task 7.
5. **Doppio tocco / richiesta ripetuta** su «Diventa coach» o «Sì»: `iscrivimi_staff` e `collega_coach` sono idempotenti, l'email parte una volta. Test nel Task 1 e Task 2.

---

### Task 1: Migrazione e verifica in locale

**Files:**
- Create: `supabase/schema/registrazione_aperta_2026-12-09.sql`
- Create: `tools/verifica-registrazione.sql`
- Create: `tools/prova-registrazione/prova.sh` (sul modello di `tools/prova-centro/prova.sh`: base locale + migrazioni del centro + questa + verifica; `SENZA_MIGRAZIONE=1` per vederla fallire)
- Modify: `tools/prova-centro/base-locale.sql` solo se mancano tabelle/bucket che la verifica tocca (`scarpe_catalogo`, `pdf_coach`, `storage.objects` con `owner`); se lo si cambia, `tools/prova-centro/prova.sh` deve restare verde.
- Create: `tools/conta-atleti-liberi.sql` (sola lettura, per il committente)

**Interfaces — Produces (usate dai task seguenti, nomi esatti):**
- `staff.abilitato_il timestamptz default now()`
- `e_abilitato() returns boolean` — admin sempre `true`
- `atleta_libero(p_atleta uuid) returns boolean` — ha un account in `auth.users` **e** nessuna riga `coach_atleti` **e** nessun `invitation_codes.used_by` **e** nessuna riga in `centro_membri`
- `iscrivimi_staff(p_tipo text, p_nome_centro text default null) returns jsonb` → `{"stato":"fatto"|"gia_staff", "centro_id": uuid|null}`; errori `42501` (demo/anonimo), `22023` (tipo o nome non validi)
- `codice_invito_coach(p_codice text) returns jsonb` → `{"valido": bool, "coach": text|null, "coach_id": uuid|null, "attuali": text[], "gia_mio": bool, "sono_staff": bool}` (mai email)
- `collega_coach(p_codice text, p_sostituisci boolean default false) returns jsonb` → `{"esito": "collegato"|"gia_seguito"|"non_valido"|"staff"|"senza_profilo", "coach_id": uuid|null}`
- `abilita_coach(p_email text, p_abilitato boolean) returns void` — solo admin meno demo
- `elenco_staff()` ridefinita (drop + create): `table(email text, ruolo text, user_id uuid, nome text, abilitato_il timestamptz, iscritto_il timestamptz)`

- [ ] **Step 1: Scrivere `tools/verifica-registrazione.sql`** con i casi numerati (stile `verifica-centro.sql`: ogni caso `raise exception 'FALLITO: n. …'`, fine `TUTTI I CONTROLLI DELLA REGISTRAZIONE SONO PASSATI`), impersonando con `set local request.jwt.claims`:
  1. le righe `staff` esistenti hanno `abilitato_il` non nullo; un insert admin nasce abilitato;
  2. `iscrivimi_staff('coach')` da utente nuovo → riga `coach` con `abilitato_il` null; seconda chiamata → `gia_staff`, nessuna riga in più;
  3. `iscrivimi_staff('centro','Box Test')` → centro con titolare = chiamante e segnaposto con `date` non nulla; nome vuoto o > 60 → `22023`;
  4. `demo@fleofit.it` → `42501`; anonimo → `42501`;
  5. `e_abilitato()` falso per il coach nuovo, vero dopo `abilita_coach(email,true)` da admin; `abilita_coach` dal demo e da un coach → `42501`;
  6. `collega_coach` da atleta con profilo e senza coach → `collegato` + riga `coach_atleti`; di nuovo → `collegato`, nessun doppione, codice dello stesso coach già suo → `gia_mio` in `codice_invito_coach`;
  7. atleta con un coach + codice di un secondo: `p_sostituisci=false` → due righe; `true` → solo il nuovo;
  8. codice inesistente / disattivato / usato da altri → `non_valido`, nessuna riga;
  9. chiamante in `staff` → `staff`; chiamante senza riga `athletes` → `senza_profilo` e il codice resta segnato (ci pensa il trigger all'insert);
  10. `riscatta_codice_invito` e `codice_invito_valido` rispondono come prima (stessa firma, un solo overload ciascuna: `select count(*) from pg_proc where proname = …` = 1);
  11. `codice_invito_coach` non contiene `@` in nessun campo;
  12. un coach non aggiorna né cancella un oggetto `voice-notes` di un altro owner; sì il suo; l'admin sì;
  13. un coach non aggiorna né cancella un modello `scarpe_catalogo` creato da un admin; sì il suo; inserisce un modello suo;
  14. un coach non inserisce `athletes` con l'id di un utente di `auth.users`; inserisce un atleta a mano senza account;
  15. un coach non legge la riga `pdf_coach` di un altro coach; il suo atleta sì;
  16. admin e demo non vedono (select su `athletes`, `athlete_workouts`) un atleta libero; vedono un atleta senza coach **senza account**; il coach lo vede dopo `collega_coach`;
  17. `elenco_staff()` ha le colonne `abilitato_il` e `iscritto_il`.
- [ ] **Step 2:** `SENZA_MIGRAZIONE=1 PGHOST=… PGPORT=… tools/prova-registrazione/prova.sh` → atteso `FALLITO: 1.` (o il primo caso).
- [ ] **Step 3: Scrivere la migrazione** in una transazione, con in testa: cosa fa, perché non è solo additiva, il rollback commentato in fondo (come `multi_coach_2026-10-15.sql`). Punti non ovvi:
  - `iscrivimi_staff` e `centro_crea` condividono una funzione interna `centro_crea_interno(p_nome text, p_titolare uuid) returns uuid` (il corpo di oggi di `centro_crea`, segnaposto compreso); `centro_crea` diventa un guscio con il suo controllo admin.
  - Note vocali: trovare con `pg_policies` le due policy permissive su `storage.objects` citate al §7 di `multi_coach_2026-10-15.sql` e restringerle al loro bucket; update/delete di `voice-notes` = `owner = auth.uid() or e_admin()`.
  - `scarpe_catalogo` update/delete = `e_admin() or (creato_da = auth.uid() and not utente_admin(creato_da))`; bucket `scarpe` update/delete = `owner = auth.uid() or e_admin()`.
  - `athletes` with check: `auth.uid() = id or mio_atleta(id) or (e_staff() and not exists (select 1 from auth.users where id = athletes.id))`.
  - `mio_atleta` e `vedo_workout`: il ramo `e_admin()` diventa `e_admin() and not atleta_libero(…)`.
  - `pdf_coach` lettura: il coach della riga, i suoi atleti (`e_mio_coach`), chi ha un suo workout (come oggi), gli admin — non più ogni staff.
  - `grant execute` solo ad `authenticated` per tutte le funzioni nuove; `atleta_libero` anche a `service_role`.
- [ ] **Step 4:** `tools/prova-registrazione/prova.sh` → atteso `TUTTI I CONTROLLI DELLA REGISTRAZIONE SONO PASSATI`; e `tools/prova-centro/prova.sh` ancora verde.
- [ ] **Step 5: Rompere apposta** tre regole (es. togliere `not atleta_libero`, il controllo demo, la restrizione dei vocali) una alla volta e vedere fallire il caso giusto; rimettere.
- [ ] **Step 6:** Scrivere `tools/conta-atleti-liberi.sql` (sola lettura: quanti atleti di oggi cadrebbero in `atleta_libero`, con nome e data di creazione) e la nota per il committente in `docs/memoria/accesso.md` (sezione «Registrazione aperta»: ordine di applicazione — prima la lettura, poi la migrazione, poi la verifica).
- [ ] **Step 7: Commit**
```bash
git add supabase/schema/registrazione_aperta_2026-12-09.sql tools/verifica-registrazione.sql tools/prova-registrazione/prova.sh tools/conta-atleti-liberi.sql docs/memoria/accesso.md
git commit -m "Registrazione aperta: migrazione e verifica in locale (da applicare a mano)"
```

---

### Task 2: Edge Function — IA ai soli abilitati, notifiche, mio-coach, email di richiesta

**Files:**
- Modify: `supabase/functions/_shared/staff.ts` (+ test vicino, come quelli che vitest già carica per `_shared`)
- Modify: `supabase/functions/ai-workout/index.ts`, `ricerca-coach/index.ts`, `estrai-note/index.ts`
- Modify: `supabase/functions/send-reminders/index.ts`
- Modify: `supabase/functions/mio-coach/index.ts`
- Create: `supabase/functions/richiesta-staff/index.ts`

**Interfaces — Produces:**
- `staffAbilitato(db, email: string|null): Promise<boolean>` in `_shared/staff.ts`: admin → `true`; non staff → `false`; colonna assente (`42703`/`PGRST204`) o errore → `true` (riserva: mai togliere l'IA ai coach veri per un guasto)
- `destinatariNotificaCoach(coachIds, adminIds, atletaId, libero = false)`: con `libero` e nessun coach → `[]`
- Risposta IA rifiutata: HTTP **403** `{ "error": "ia_non_abilitata" }`
- `mio-coach` risponde `{ haCoach: boolean, nome: string|null }`; su errore HTTP 500 `{ error }` (mai `haCoach:false` per un guasto)
- `send-reminders` `coach_notification` accetta l'azione **`collegato`**: la manda l'atleta per sé, il server legge il coach da `body.coach_id` **verificando** che la coppia esista in `coach_atleti`, una volta sola per coppia, solo a quel coach
- `richiesta-staff`: POST autenticato senza corpo utile; legge `staff` + `athletes` + `centri` dal server; manda via Resend a `SEGNALAZIONI_DESTINATARIO` (stesso mittente/secret di `segnalazione`); una volta sola per email (segna l'invio in `notifications` dell'admin o simile già esistente — nessuna tabella nuova); risponde `{inviata: bool}`

- [ ] **Step 1: Test** di `staffAbilitato` (admin → true; coach con `abilitato_il` null → false; colonna assente → true; staff assente → false) e di `destinatariNotificaCoach(..., libero=true)` → `[]`, `libero=false` invariato.
- [ ] **Step 2:** vederli fallire.
- [ ] **Step 3:** implementare in `_shared/staff.ts`; nelle tre funzioni IA, dopo il controllo staff di oggi, `staffAbilitato` falso → 403 `ia_non_abilitata` (le chiamate di servizio restano ammesse).
- [ ] **Step 4:** `send-reminders`: (a) in `coach_notification` chiedere `rpc('atleta_libero')` (errore = `false`) e passarlo a `destinatariNotificaCoach`; `registered` non parte per un atleta libero; (b) `immediate` e `voice_note`: se il chiamante è un coach (non admin, non servizio), il `record_id` deve essere di un suo atleta (`atletiDi`), se no 403; (c) azione `collegato`.
- [ ] **Step 5:** `mio-coach` col nuovo contratto; `richiesta-staff` nuova.
- [ ] **Step 6:** `npm test` verde sui test toccati.
- [ ] **Step 7: Commit** (non si pubblicano le funzioni: lo fa il committente, dopo la migrazione — scriverlo in `docs/memoria/accesso.md` con l'ordine: migrazione → `mio-coach` → `send-reminders` → IA → `richiesta-staff`).

---

### Task 3: Libreria client dell'iscrizione e del collegamento

**Files:**
- Create: `src/lib/iscrizione.js`, `src/lib/__tests__/iscrizione.test.js`
- Modify: `src/lib/coach.js` (+ `coach.test.js`)
- Modify: `src/lib/ruoli.js` (+ `ruoli.test.js`)

**Interfaces — Produces:**
- `iscrivimiStaff(supabase, tipo: 'coach'|'centro', nomeCentro?: string) → Promise<{esito:'fatto'|'gia_staff'|'assente'|'errore', centroId?:string}>` (`'assente'` = funzione non applicata)
- `leggiCodiceCoach(supabase, codice) → Promise<{stato:'assente'|'errore'|'non_valido'|'staff'|'gia_mio'|'libero'|'gia_seguito', coach?:string, coachId?:string, attuali?:string[]}>` — `statoCollegamento(rispostaRpc)` è la parte pura che decide lo `stato`
- `collegaCoach(supabase, codice, sostituisci=false) → Promise<{esito, coachId?}>` + dopo `collegato` invoca `send-reminders` `{mode:'coach_notification', action:'collegato', coach_id}` senza aspettare
- `mandaRichiestaStaff(supabase) → Promise<boolean>`
- `leggiMioCoach` (coach.js) torna `{haCoach: boolean|null, nome: string|null}`; `null` = non si sa (rete/errore/funzione vecchia che risponde solo `{nome}`: `nome` presente → `haCoach:true`, `nome:null` → `null`); salva l'ultima risposta certa in `pushfit_coach_<uid>` (stessa chiave, ora oggetto; leggere anche la stringa vecchia)
- `leggiAbilitato(supabase, email) → Promise<boolean>` in `ruoli.js`: query separata `select('abilitato_il')`; errore o colonna assente → `true`; riga assente → `false`
- `iscrizioneLibera(user) → boolean`: `user.user_metadata.iscrizione === 'libera'` (serve solo all'interfaccia, Task 8)

- [ ] **Step 1: Test** (con `src/test/fintoSupabase.js`): `statoCollegamento` per ognuno dei sette stati (incluso `gia_mio` e `staff` dal Review Focus); `iscrivimiStaff` → `'assente'` su `PGRST202`; `leggiMioCoach` → `null` su errore e su `{nome:null}` vecchio, `true`/`false` sul contratto nuovo; `leggiAbilitato` → `true` su errore `42703`.
- [ ] **Step 2:** fallire. **Step 3:** implementare. **Step 4:** verdi.
- [ ] **Step 5:** aggiornare chi usa `leggiMioCoach` (`BenvenutoCoach` in `HomeAtletaVuotiUI` e il chiamante in `Home.jsx`) al nuovo ritorno, comportamento invariato.
- [ ] **Step 6: Commit.**

---

### Task 4: Login — il codice diventa facoltativo

**Files:**
- Modify: `src/pages/Login.jsx` (`creaProfilo`, passo 2), `src/components/LoginUI.jsx`
- Test: `src/pages/__tests__/Login*.test.jsx` (quelli esistenti, più i nuovi)

- [ ] **Step 1: Test** (con `montaPagina`, interruttore `registrazione_aperta` = `tutti`): al passo 2 c'è il bottone «Non ho un codice»; toccandolo, la registrazione con email chiama `signUp` **senza** `inviteCode` nell'`emailRedirectTo`; con Apple/Google porta ai modi per entrare senza codice. Con l'interruttore spento: tutto come oggi (il test esistente «Accesso Negato» resta verde).
- [ ] **Step 2:** fallire. **Step 3:** implementare (i testi «al passo 2 ti chiediamo il codice» diventano facoltativi solo con l'interruttore acceso). **Step 4:** verdi. **Step 5: Commit.**

---

### Task 5: Il cancello — niente più uscita per chi non ha codice

**Files:**
- Modify: `src/App.jsx` (`ProtectedRoute.handleSession`)
- Test: i test esistenti di `ProtectedRoute` / `App` (cercarli con `grep -rl "serve=invito" src/**/__tests__`)

**Interfaces — Consumes:** `leggiCodiceCoach`, `funzioneAttiva('registrazione_aperta')`.
**Produces:** stato `codiceCoachInAttesa` (stringa|null) esposto al contesto dell'app per il Task 7.

- [ ] **Step 1: Test:** interruttore acceso, utente senza riga `athletes`, nessun codice → **niente** `signOut`, si va all'onboarding; codice rifiutato → onboarding + avviso «Il codice … non è valido: puoi inserirlo più tardi dal profilo»; interruttore spento → `signOut` + `/login?serve=invito` come oggi. Utente con profilo + codice in attesa di un **coach** → `codiceCoachInAttesa` valorizzato (non buttato); di un centro → come oggi.
- [ ] **Step 2:** fallire. **Step 3:** implementare (import pigri come oggi). **Step 4:** verdi. **Step 5: Commit.**

---

### Task 6: Onboarding — Atleta, Coach o Centro

**Files:**
- Modify: `src/App.jsx` (`Onboarding`); se cresce, estrarre `src/components/SceltaProfilo.jsx` (sola presentazione)
- Test: `src/components/__tests__/SceltaProfilo.test.jsx` (o dell'Onboarding)

**Interfaces — Consumes:** `iscrivimiStaff`, `mandaRichiestaStaff`, `useFunzione('registrazione_aperta')`.

- [ ] **Step 1: Test:** con l'interruttore acceso e **senza** codice: tre scelte, Atleta predefinita; Centro mostra «Nome del centro» (obbligatorio, ≤ 60); con un codice in `pushfit_invite_code`: nessuna scelta. Salvataggio Coach: `athletes.upsert` **prima** di `iscrivimi_staff`, poi `richiesta-staff`, poi `onComplete`; `registered` **non** parte (parte solo per Atleta con codice); al salvataggio Atleta senza codice: `updateUser` con `iscrizione: 'libera'`. `iscrivimiStaff` → `'assente'`/`'errore'`: si entra da atleta e compare l'avviso «La richiesta da coach non è partita: puoi riprovare dal profilo» (Review Focus 1). Interruttore spento: nessuna scelta.
- [ ] **Step 2:** fallire. **Step 3:** implementare. **Step 4:** verdi.
- [ ] **Step 5:** nel profilo (Settings, ramo atleta) una riga «Diventa coach» che compare **solo** se la richiesta è fallita (memoria del dispositivo `pushfit_richiesta_staff_<uid>` via `scriviJson`, aggiunta a CLAUDE.md §8) e richiama `iscrivimiStaff`. Test: la riga c'è solo con la chiave, sparisce dopo `fatto`.
- [ ] **Step 6: Commit.**

---

### Task 7: Collegarsi a un coach dopo — foglio e ingressi

**Files:**
- Create: `src/components/FoglioCollegaCoach.jsx` (pigro), test vicino
- Modify: `src/pages/EntraCentro.jsx` (codice non di un centro → apre il foglio invece di andare in Home), `src/App.jsx` (apre il foglio su `codiceCoachInAttesa`), `src/pages/Settings.jsx` (ramo atleta: riga «Hai un codice del coach?» con `CaselleCodice` riusate da `LoginUI`)

**Interfaces — Consumes:** `leggiCodiceCoach`, `collegaCoach`, `azzeraCentroAtleta`/rilettura di `leggiMioCoach` dopo il collegamento.
**Produces:** `<FoglioCollegaCoach codice onChiudi onCollegato />`

- [ ] **Step 1: Test** del foglio per stato: `libero` → «Vuoi farti seguire da **Mario Rossi**?» + «Sì» chiama `collegaCoach(…, false)`; `gia_seguito` → «Sei già seguito da **Anna Bianchi**» e i tre bottoni (**Tieni tutti e due** → `sostituisci=false`, **Passa a Mario Rossi** → `true`, **Annulla** → nessuna chiamata); `gia_mio` → «Mario Rossi ti segue già», nessuna chiamata; `non_valido` → messaggio + modo di riscriverlo; `staff` → «I link d'invito sono per gli atleti»; doppio tocco su «Sì» → una sola chiamata (Review Focus 5).
- [ ] **Step 2:** fallire. **Step 3:** implementare (stile del foglio dei feedback degli atleti; aptica `vibraSuccesso` al collegamento). **Step 4:** verdi.
- [ ] **Step 5:** ingressi: test che `EntraCentro` con un codice di coach apre il foglio; che la riga del profilo c'è solo per atleti e con l'interruttore acceso.
- [ ] **Step 6: Commit.**

---

### Task 8: Home dell'atleta senza coach

**Files:**
- Modify: `src/components/HomeAtletaVuotiUI.jsx`, `src/pages/Home.jsx` (ramo atleta)
- Test: i test di `HomeAtletaVuotiUI` / Home atleta

**Interfaces — Consumes:** `leggiMioCoach` (`haCoach`), `iscrizioneLibera(user)`, `useCentroAtleta`.
**Produces:** `senzaCoach = interruttore acceso && iscrizioneLibera(user) && haCoach === false && nessun centro` (funzione pura `eSenzaCoach({...})` in `src/lib/iscrizione.js`, testata).

- [ ] **Step 1: Test:** `eSenzaCoach` falso con `haCoach === null` (rete giù), falso senza `iscrizione:'libera'` (atleti di oggi), falso con un centro; con `senzaCoach` la Home non mostra «ti segue da oggi» né «Il coach ti assegna gli allenamenti sul calendario.», mostra l'allenamento libero come azione principale e la card **«Hai un coach?»** che apre `FoglioCollegaCoach` con le caselle.
- [ ] **Step 2:** fallire. **Step 3:** implementare (leggere prima `docs/memoria/home-atleta.md`: niente zeri, niente numeri inventati). **Step 4:** verdi. **Step 5: Commit.**

---

### Task 9: Blocco dell'IA nell'interfaccia

**Files:**
- Create: `src/useIaAbilitata.js`, `src/components/FoglioIaBloccata.jsx` (pigro)
- Modify: `src/lib/erroreIA.js` (+ test): `ia_non_abilitata` → «L'IA si attiva quando il tuo profilo è abilitato. Ti scriviamo noi.»
- Modify i punti d'ingresso: `CreateWorkout.jsx` (Genera con IA, tutte le categorie), `FoglioPreparaWorkout.jsx`, `FoglioDuplicaSettimana.jsx`, `RicercaCoach.jsx`, `DalleNoteUI.jsx` / `AthleteDetail.jsx`, `useCruscottoCoach.js` (se chiama l'IA da solo: con IA bloccata non chiama)

**Interfaces — Produces:** `useIaAbilitata() → { abilitata: boolean|null }` (legge `leggiAbilitato` una volta per sessione; `null` mentre carica = si comporta da abilitata, il server resta il vero cancello).

- [ ] **Step 1: Test:** `messaggioErroreIA('ia_non_abilitata')`; con `abilitata === false` il bottone «Genera con IA» resta visibile con il lucchetto e il tocco apre `FoglioIaBloccata` **senza** chiamare `functions.invoke('ai-workout')`; idem per Prepara e Chiedi all'IA (un test per ingresso); il cruscotto non chiama l'IA.
- [ ] **Step 2:** fallire. **Step 3:** implementare (lucchetto `lucide-react` `Lock`; `border-beam`/`thinking-orbs` restano importati solo da `CreateWorkout.jsx`). **Step 4:** verdi; `npm run build` e controllare che `index` resti ≤ 620 KB e `CreaWorkoutUI` ~12 KB. **Step 5: Commit.**

---

### Task 10: Impostazioni → Coach, interruttore «IA abilitata»

**Files:**
- Modify: `src/components/FoglioCoach.jsx`, `src/pages/Settings.jsx`, `src/lib/coachAtleti.js` (+ test)

**Interfaces — Produces:** `abilitaCoach(supabase, email, abilitato: boolean) → {error}` in `coachAtleti.js` (RPC `abilita_coach`).

- [ ] **Step 1: Test:** con righe di `elenco_staff` che portano `abilitato_il`, i coach non abilitati stanno in cima con la data d'iscrizione e l'interruttore spento; il tocco chiama `abilita_coach`; ottimistico con rollback all'errore; righe senza la colonna (migrazione non applicata) → nessun interruttore; per `demo@fleofit.it` l'interruttore è disabilitato.
- [ ] **Step 2:** fallire. **Step 3:** implementare. **Step 4:** verdi. **Step 5: Commit.**

---

### Task 11: Ambiente di prova, documentazione, uscita

**Files:**
- Modify: `src/supabaseDemo.js` (le RPC nuove: `iscrivimi_staff`, `codice_invito_coach`, `collega_coach`, `abilita_coach`; `elenco_staff` con le colonne nuove; `richiesta-staff`/`mio-coach` nuovo contratto) e `src/demoSemi.js` (un coach non abilitato, un atleta libero)
- Modify: `docs/memoria/accesso.md`, `CLAUDE.md` §1.2 (riga `athlete` e `coach`: come si ottengono ora) e §8 (chiave `pushfit_richiesta_staff_<uid>`), `BACKLOG.md` (paywall e «cambio piano» dal profilo come voci future), `DEVLOG.md` (novità 1.2.8)

- [ ] **Step 1:** `npm run demo` e `npm run demo:atleta`: percorrere a mano iscrizione Coach, Centro, Atleta, il foglio di collegamento nei tre casi, la Home senza coach, l'IA bloccata e l'interruttore admin; nessun errore in console.
- [ ] **Step 2:** `npm test` tutto verde; `npx eslint src` senza problemi nuovi nei file toccati; `npm run build` con `index` ≤ 620 KB.
- [ ] **Step 3:** in `docs/memoria/accesso.md` la lista d'uscita per il committente: (1) `tools/conta-atleti-liberi.sql`; (2) applicare la migrazione e `tools/verifica-registrazione.sql`; (3) pubblicare le Edge Function nell'ordine del Task 2; (4) 1.2.8 su App Store e Play Store, note di revisione «registrazione aperta, IA dei coach nuovi soggetta ad abilitazione»; (5) all'approvazione, `registrazione_aperta` e `centro` a `tutti`; (6) `app:main` solo su sua richiesta.
- [ ] **Step 4: Commit.**
