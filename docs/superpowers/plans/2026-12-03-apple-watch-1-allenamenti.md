# Apple Watch · Tappa 1 (allenamenti) — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** gli allenamenti registrati dall'Apple Watch entrano in PUSHFIT all'apertura dell'app e completano un workout, diventano un allenamento libero o restano voce grigia, con le regole di Garmin.

**Architecture:** un plugin Swift nostro (`SaluteAllenamenti`) legge da HealthKit gli allenamenti nuovi (ancora `HKAnchoredObjectQuery`); l'app li manda alla Edge Function `apple-attivita`, che li salva in `apple_attivita` e li passa alla **stessa** logica di completamento di Garmin, estratta da `garmin-webhook/attivita.ts` in `_shared/completaAttivita.ts` e resa indipendente dalla tabella. L'app legge le due tabelle dove oggi legge solo `garmin_attivita`.

**Tech Stack:** Swift + HealthKit (Capacitor 8 plugin), Deno Edge Functions (Supabase), React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-apple-watch-design.md`. Le tappe 2 (corsa nel dettaglio) e 3 (recupero) avranno i loro piani dopo la prova di questa; la migrazione però crea già **anche** `apple_giornate` (una sola migrazione da applicare a mano).

## Global Constraints

- 🔒 Schema: solo la migrazione di Task 1 (sedicesima eccezione, `CLAUDE.md` §0). Si applica **a mano** dal committente; nessun altro SQL.
- HealthKit **solo lettura**. Mai `NSHealthUpdateUsageDescription`, mai `@capgo/capacitor-health` o altri pacchetti npm di Salute.
- Solo allenamenti **registrati da un Apple Watch**: `sourceRevision.productType` che comincia con `Watch`, oppure `device?.model == "Watch"`.
- Doppione = stesso atleta, `|inizio Apple − inizio Garmin| < 5 minuti` (`MINUTI_DOPPIONE = 5`). Mai per giorno, mai per «ha Garmin collegato». Nella stessa seduta **vince Garmin**.
- Regole di completamento: quelle di `_shared/abbinaGarmin.ts` senza copie (`scegliAbbinamento`, `diventaLibero`, `GIORNI_MASSIMI = 7`, `minutiMinimi`).
- Titolo libero: «Corsa da Apple Watch · mer 3 dic» (stesso formato di `titoloLibero`).
- Notifiche: coach «… ha completato: X · da Apple Watch»; atleta «Complimenti! X · registrato da Apple Watch. Com'è andata?».
- Interruttore `funzioni_app.apple_watch`, `admin` alla migrazione. Riga assente = spenta.
- Solo iOS nativo: su web e Android niente riga in Impostazioni, nessuna chiamata al plugin; ogni chiamata al plugin con `.catch`.
- 🔒 Nei log della Edge Function solo id e conteggi, mai tipi, durate o numeri.
- Lingua dell'interfaccia e dei commenti: italiano. Colori: nessuno nuovo.
- Chiave locale: `pushfit_apple_watch_<uid>` (`{ attivatoAt, consenso }`), solo con `leggiJson`/`scriviJson`.

## Review Focus

1. **Primo invio vuoto**: l'atleta accende l'Apple Watch e non ha allenamenti negli ultimi 7 giorni; il primo allenamento dopo deve completare/creare, non finire come «storico». → test in Task 2 (`inizioCollegamentoApple`).
2. **Garmin arriva DOPO Apple per la stessa seduta** (webhook in ritardo): nessun secondo allenamento libero, nessuna seconda notifica, la riga Garmin eredita l'abbinamento. → test in Task 4.
3. **Due orologi in giorni o orari diversi** (Garmin 7:00, Apple 19:00 dello stesso giorno): entrambi arrivano e decidono da soli. → test in Task 2 (`stessaSeduta`) e Task 4.
4. **Invio fallito o app chiusa a metà**: l'ancora HealthKit avanza solo dopo la risposta buona; rimandare lo stesso allenamento non crea doppioni (upsert idempotente). → test in Task 5 e Task 8.
5. **Allenamento di un tipo non previsto** (tennis, ballo): non deve completare un Hyrox. → test in Task 2 (`tipoDaApple`).

---

### Task 1: Migrazione, verifica e backup

**Files:**
- Create: `supabase/schema/apple_watch_2026-12-03.sql`
- Create: `tools/verifica-apple.sql`
- Modify: `.github/workflows/db-backup.yml` (accanto alle righe `garmin_attivita, garmin_giornate`)

**Interfaces:**
- Produces: tabelle `apple_attivita` (chiave `apple_id`) e `apple_giornate`, colonne come nella spec §5.1; riga `funzioni_app ('apple_watch','admin')`; nel cestino la chiave `apple` per assegnazione (array di `apple_id`).

- [ ] **Step 1: Scrivere `apple_watch_2026-12-03.sql`** in una transazione, nell'ordine:
  1. `apple_attivita` e `apple_giornate` con le colonne della spec §5.1, indice `apple_attivita_atleta_giorno (athlete_id, giorno)`;
  2. RLS e grant **copiati** da `garmin_attivita`/`garmin_giornate` in `supabase/schema/garmin_2026-10-27.sql` (lettura `athlete_id = auth.uid() or public.mio_atleta(athlete_id)`; su `apple_attivita` `revoke update` + `grant update (athlete_workout_id, abbinamento)` e policy «abbinamento»; nessuna policy insert/delete);
  3. `insert into public.funzioni_app (nome, stato) values ('apple_watch', 'admin') on conflict (nome) do nothing`;
  4. `create or replace function public.cestino_copia()` e `public.ripristina_workout(...)`: **copia integrale** delle definizioni in `supabase/schema/cestino_workout_2026-11-19.sql`, con due sole aggiunte — in `cestino_copia`, accanto a `'garmin'`, la chiave `'apple', coalesce((select jsonb_agg(aa.apple_id) from public.apple_attivita aa where aa.athlete_workout_id = aw.id), '[]'::jsonb)`; in `ripristina_workout`, dopo l'update di `garmin_attivita`, lo stesso update su `apple_attivita` con `a -> 'apple'`. Firma, `security definer`, `search_path` e grant identici all'originale.
- [ ] **Step 2: Scrivere `tools/verifica-apple.sql`**: query di sola lettura che falliscono (`raise exception` in un `do $$`) se manca una tabella, se RLS è spenta, se `authenticated` ha update su colonne diverse dalle due, se manca la riga `apple_watch`, se `pg_get_functiondef` di `cestino_copia` non contiene `apple_attivita`.
- [ ] **Step 3: Aggiungere `apple_attivita` e `apple_giornate` al backup** in `db-backup.yml`, con un commento come quello di Garmin (chiavi: `apple_id`; `athlete_id,giorno`).
- [ ] **Step 4: Verifica**: `grep -c "apple_attivita" supabase/schema/apple_watch_2026-12-03.sql` ≥ 6; `diff` a occhio fra le due funzioni del cestino e l'originale: devono cambiare solo le righe aggiunte (`diff <(sed -n '/create function public.cestino_copia/,/^\$\$;/p' supabase/schema/cestino_workout_2026-11-19.sql) <(sed -n '/function public.cestino_copia/,/^\$\$;/p' supabase/schema/apple_watch_2026-12-03.sql)` mostra la sola chiave `apple` e la riga `create or replace`).
- [ ] **Step 5: Commit** `git add supabase/schema/apple_watch_2026-12-03.sql tools/verifica-apple.sql .github/workflows/db-backup.yml && git commit -m "Apple Watch: migrazione (da applicare a mano)"`

### Task 2: Regole pure di Apple

**Files:**
- Create: `supabase/functions/_shared/appleWatch.ts`
- Modify: `supabase/functions/_shared/abbinaGarmin.ts` (`titoloLibero`)
- Test: `src/lib/__tests__/appleWatch.test.js`, `src/lib/__tests__/abbinaGarmin.test.js`

**Interfaces:**
- Produces (tutte pure, senza Deno):
  - `MINUTI_DOPPIONE = 5`, `MASSIMO_LOTTO = 200`
  - `tipoDaApple(tipoApple: string, indoor: boolean): string`
  - `giornoRoma(iso: string): string` (`yyyy-MM-dd` in `Europe/Rome`, con `Intl.DateTimeFormat`)
  - `stessaSeduta(inizioA: string, inizioB: string): boolean`
  - `inizioCollegamentoApple(primaRicevuta: string | null, attivatoAt: string | null, adesso: string): string`
  - `leggiRiepilogoApple(x: unknown): RiepilogoApple | null` con `type RiepilogoApple = { apple_id: string; inizio: string; giorno: string; tipo: string; durata_s: number; distanza_m: number | null; dati: { calorie?: number; fc_media?: number; fc_max?: number; tipoApple: string; indoor: boolean; app?: string; dispositivo?: string } }`
  - `titoloLibero(tipo, giorno, esistenti = [], fonte = 'Garmin')`

- [ ] **Step 1: Test che falliscono** in `appleWatch.test.js` (import con percorso non letterale come `garminWebhookDettagli.test.js`):
  - `tipoDaApple`: `('running', true)` → `'TREADMILL_RUNNING'`; `('running', false)` → `'RUNNING'`; `traditionalStrengthTraining`, `functionalStrengthTraining`, `coreTraining` → `'STRENGTH_TRAINING'`; `highIntensityIntervalTraining`, `crossTraining`, `mixedCardio` → `'HIIT'`; `('rowing', true)` → `'INDOOR_ROWING'`; `('cycling', true)` → `'INDOOR_CYCLING'`; `('cycling', false)` → `'CYCLING'`; `('swimming', true)` → `'LAP_SWIMMING'`; `('swimming', false)` → `'OPEN_WATER_SWIMMING'`; `walking`→`WALKING`, `hiking`→`HIKING`, `elliptical`→`ELLIPTICAL`, `stairClimbing`→`STAIR_CLIMBING`, `yoga`→`YOGA`, `other`→`OTHER`; **`tennis` → `'SPORT_APPLE'`** e `CATEGORIE_PER_TIPO['SPORT_APPLE']` è `undefined` (Review Focus 5).
  - `stessaSeduta('2026-12-03T07:00:00Z','2026-12-03T07:04:59Z')` → `true`; `…07:05:00Z` → `false`; `('…T07:00:00Z','…T19:00:00Z')` → `false` (Review Focus 3).
  - `inizioCollegamentoApple('2026-11-20T10:00:00Z', '2026-12-01T00:00:00Z', adesso)` → `'2026-11-20T10:00:00Z'` (vince la prima riga, anche dopo una reinstallazione); `(null, '2026-12-03T08:00:00Z', '2026-12-03T09:00:00Z')` → `'2026-12-03T08:00:00Z'`; `(null, '2026-11-25T08:00:00Z', '2026-12-03T09:00:00Z')` → `'2026-12-02T09:00:00.000Z'` (non più indietro di 24 h, Review Focus 1); `(null, null, adesso)` → `adesso`; `attivatoAt` nel futuro → `adesso`.
  - `giornoRoma('2026-12-02T23:30:00Z')` → `'2026-12-03'`; `giornoRoma('2026-07-01T21:59:00Z')` → `'2026-07-01'`.
  - `leggiRiepilogoApple`: un riepilogo valido (`{ uuid, inizio, fine, durata_s: 2700, tipoApple: 'running', indoor: false, distanza_m: 8000, calorie: 600, fc_media: 152, fc_max: 178, app: 'Allenamento', dispositivo: 'Apple Watch', daWatch: true }`) → `apple_id === uuid`, `tipo === 'RUNNING'`, `giorno` da `giornoRoma(inizio)`; → `null` se `daWatch !== true`, se `uuid` non è un UUID, se `fine <= inizio`, se `durata_s` ≤ 0 o > 86400, se `inizio` è oltre `adesso + 10 min` o più vecchio di 400 giorni; un numero non finito o negativo (`fc_media: -1`, `NaN`) si scarta solo quel campo; nessun altro campo del corpo finisce in `dati`.
- [ ] **Step 2: Test in `abbinaGarmin.test.js`**: `titoloLibero('RUNNING','2026-12-03',[],'Apple Watch')` → `'Corsa da Apple Watch · mer 3 dic'`; senza quarto argomento resta `'… da Garmin · …'`.
- [ ] **Step 3: Verificare che falliscono**: `npx vitest run src/lib/__tests__/appleWatch.test.js src/lib/__tests__/abbinaGarmin.test.js` → FAIL (modulo assente / titolo sbagliato).
- [ ] **Step 4: Implementare** `appleWatch.ts` e il parametro `fonte` di `titoloLibero`. `leggiRiepilogoApple(x, adesso = new Date().toISOString())`. Tabella di `tipoDaApple` come nei test; un tipo non elencato → `'SPORT_APPLE'` (deviazione dalla spec §5.3, che diceva `OTHER`: un tennis non deve completare un Hyrox).
- [ ] **Step 5: Verificare che passano** (stesso comando) → PASS. Rompere apposta `MINUTI_DOPPIONE` a 6 e vedere fallire `stessaSeduta`, poi rimetterlo (`CLAUDE.md` §9).
- [ ] **Step 6: Commit** `git commit -m "Apple Watch: regole pure (tipi, doppione, collegamento)"` con i quattro file.

### Task 3: Il completamento indipendente dalla tabella

**Files:**
- Create: `supabase/functions/_shared/completaAttivita.ts`
- Modify: `supabase/functions/garmin-webhook/attivita.ts`
- Test: `src/lib/__tests__/completaAttivita.test.js` + i test Garmin esistenti

**Interfaces:**
- Produces:
  - `type Fonte = { tabella: 'garmin_attivita' | 'apple_attivita'; chiave: 'garmin_id' | 'apple_id'; nome: 'Garmin' | 'Apple Watch'; segno: 'daGarmin' | 'daApple'; modoAtleta: 'garmin_registrato' }`
  - `FONTE_GARMIN`, `FONTE_APPLE` (costanti)
  - `decidi(admin, fonte: Fonte, coll: { athleteId: string; collegatoAt: string | null }, atleta: { name?: string; surname?: string }, id: string, inizio: string): Promise<'salvata' | 'completata' | 'creata'>`
- Consumes: `titoloLibero(…, fonte.nome)` (Task 2).

- [ ] **Step 1: Test che falliscono** in `completaAttivita.test.js`, con un finto admin che registra `from(tabella)` e i payload (sul modello di `garminWebhookDettagli.test.js`):
  - con `FONTE_APPLE` e una Corsa da fare quel giorno: l'update di stato va su `athlete_workouts`, l'abbinamento su **`apple_attivita`** filtrato per `apple_id`, la notifica al coach ha `fonte: 'Apple Watch'`, quella all'atleta `{ mode: 'garmin_registrato', athlete_workout_id, fonte: 'Apple Watch' }`;
  - con `FONTE_APPLE` e nessun candidato: il workout creato ha `sections: { category: 'Custom', isAutonomous: true, daApple: true }` e titolo `'… da Apple Watch · …'`;
  - `haAttivita` legge **entrambe** le tabelle: un'assegnazione completata con un'attività Apple impedisce che una Garmin dello stesso giorno resti grigia per «doppione» (cioè `diventaLibero` la vede `haAttivita: true`).
- [ ] **Step 2: Verificare che falliscono**: `npx vitest run src/lib/__tests__/completaAttivita.test.js` → FAIL.
- [ ] **Step 3: Spostare** `durataStimata`, `avvisa`, `decidi`, `creaLibero` da `garmin-webhook/attivita.ts` in `completaAttivita.ts`, sostituendo `'garmin_attivita'`/`garmin_id`/`daGarmin`/«da Garmin» con i campi di `fonte`. Il corpo di `avvisa` porta `fonte: fonte.nome` (e `daGarmin: true` **solo** per Garmin, per le app di `send-reminders` vecchie). La lettura «assegnazioni con attività» fa due `select ... in('athlete_workout_id', ids)`, una per tabella; un errore `42P01`/`PGRST205` su `apple_attivita` vale «nessuna» (migrazione non applicata). `garmin-webhook/attivita.ts` chiama `decidi(admin, FONTE_GARMIN, …)` e non cambia comportamento.
- [ ] **Step 4: Verificare**: `npx vitest run src/lib/__tests__/completaAttivita.test.js src/lib/__tests__/garminWebhookDettagli.test.js src/lib/__tests__/abbinaGarmin.test.js` → PASS; poi `npm test` intero → stesso numero di test verdi di prima più i nuovi.
- [ ] **Step 5: Commit** `git commit -m "Garmin e Apple: il completamento non dipende dalla tabella"`.

### Task 4: Doppioni nei due versi

**Files:**
- Modify: `supabase/functions/_shared/completaAttivita.ts`, `supabase/functions/garmin-webhook/attivita.ts`
- Test: `src/lib/__tests__/completaAttivita.test.js`

**Interfaces:**
- Produces:
  - `segnaDoppioneApple(admin, athleteId: string, appleId: string, inizio: string): Promise<boolean>` — vero se in `garmin_attivita` c'è un'attività dello stesso atleta con `stessaSeduta`; allora scrive su quella riga Apple `dati.doppioneDi = <garmin_id>` e `abbinamento = 'atleta'` (così `decidi` non la tocca mai più).
  - `adottaDaApple(admin, athleteId: string, garminId: string, inizio: string): Promise<'adottata' | 'segnata' | 'nessuna'>` — la usa `gestisci` di Garmin dopo `salva` e prima di `decidi`.

- [ ] **Step 1: Test che falliscono**:
  - Apple dopo Garmin: riga Garmin alle 07:00, Apple alle 07:02 → `segnaDoppioneApple` vero, update su `apple_attivita` con `doppioneDi: 'g1'` e `abbinamento: 'atleta'`, nessuna scrittura su `athlete_workouts`.
  - Garmin dopo Apple con la Apple già abbinata (`athlete_workout_id: 'aw1', abbinamento: 'auto'`): `adottaDaApple` → `'adottata'`; la Garmin riceve `{ athlete_workout_id: 'aw1', abbinamento: 'auto' }` solo se ancora libera; la Apple `{ athlete_workout_id: null, abbinamento: 'atleta' }` e `doppioneDi: 'g1'`; **nessuna** chiamata a `send-reminders`; `gestisci` ritorna `'salvata'` senza chiamare `decidi` (Review Focus 2).
  - Garmin dopo Apple libera: `'segnata'`, la Apple prende `doppioneDi`, e `decidi` di Garmin corre normalmente.
  - Apple alle 19:00 e Garmin alle 07:00: `'nessuna'`, nessuna scrittura sulla Apple (Review Focus 3).
- [ ] **Step 2: Verificare che falliscono** → FAIL.
- [ ] **Step 3: Implementare.** `doppioneDi` si scrive unendo `dati` (`unisciDati` di `_shared/unisciDati.ts`) — la colonna `dati` si scrive solo dal server con la service role. Ricerca: `.from(tabella).select(chiave, inizio, athlete_workout_id, abbinamento, dati).eq('athlete_id', …).gte('inizio', inizio − 5 min).lte('inizio', inizio + 5 min)`, poi `stessaSeduta` per sicurezza; esclusa una riga che ha già `doppioneDi`. Tabella Apple assente (`42P01`/`PGRST205`) → `'nessuna'`.
- [ ] **Step 4: Verificare**: `npx vitest run src/lib/__tests__/completaAttivita.test.js` → PASS; `npm test` → verde.
- [ ] **Step 5: Commit** `git commit -m "Apple Watch e Garmin: la stessa seduta una volta sola, vince Garmin"`.

### Task 5: Edge Function `apple-attivita`

**Files:**
- Create: `supabase/functions/apple-attivita/index.ts`, `supabase/functions/apple-attivita/gestisci.ts`, `supabase/functions/apple-attivita/deno.json` (copia di quello di `garmin-auth`)
- Test: `src/lib/__tests__/appleAttivita.test.js`

**Interfaces:**
- Consumes: `leggiRiepilogoApple`, `inizioCollegamentoApple`, `MASSIMO_LOTTO` (Task 2); `decidi`, `FONTE_APPLE`, `segnaDoppioneApple` (Task 3–4).
- Produces: `POST /functions/v1/apple-attivita` con JWT dell'utente, corpo `{ allenamenti: unknown[], attivatoAt: string | null }`, risposta `200 { salvate: number, completate: number, create: number, scartate: number }`; `401` senza utente; `403` se l'utente non ha una riga `athletes` o ha `deleted_at`; `400` se `allenamenti` non è un array o supera `MASSIMO_LOTTO`.
  - `gestisciLotto(admin, athleteId: string, corpo, adesso: string): Promise<{ salvate; completate; create; scartate }>` (testabile senza HTTP).

- [ ] **Step 1: Test che falliscono** su `gestisciLotto` con finto admin:
  - un riepilogo valido → `upsert` su `apple_attivita` con `onConflict: 'apple_id', ignoreDuplicates: true` e `athlete_id` = quello passato (mai dal corpo); uno con `daWatch: false` → `scartate: 1`, nessuna scrittura;
  - lo stesso lotto mandato due volte → la seconda volta nessun nuovo `decidi` su righe già abbinate (Review Focus 4);
  - `collegatoAt` passato a `decidi` = `inizioCollegamentoApple(min(ricevuto_at), attivatoAt, adesso)`, letto **prima** dell'upsert;
  - dopo l'upsert, `decidi` corre su **tutte** le righe Apple dell'atleta degli ultimi `GIORNI_MASSIMI` giorni con `athlete_workout_id` e `abbinamento` nulli (così un `decidi` fallito la volta prima si riprova), dopo `segnaDoppioneApple` su ciascuna;
  - un `decidi` che lancia su una riga non ferma le altre e non cambia la risposta 200.
- [ ] **Step 2: Verificare che falliscono** → FAIL.
- [ ] **Step 3: Implementare.** `index.ts`: CORS come `garmin-auth`, utente da `supabase.auth.getUser(jwt)`, admin con la service role, `gestisciLotto`. Atleta da `athletes` (`name, surname, deleted_at`). Log solo conteggi.
- [ ] **Step 4: Verificare**: `npx vitest run src/lib/__tests__/appleAttivita.test.js` → PASS; `npm test` → verde.
- [ ] **Step 5: Commit** `git commit -m "Apple Watch: Edge Function apple-attivita"`.

### Task 6: Testi delle notifiche

**Files:**
- Modify: `supabase/functions/send-reminders/testi.ts`, `supabase/functions/send-reminders/index.ts` (rami `garmin_registrato` e `coach_notification`)
- Test: il test esistente di `testi.ts` (`grep -l testoGarminRegistrato src/**/__tests__/*`)

**Interfaces:**
- Produces: `testoNotificaCoach(body)` accetta `body.fonte` (`'Garmin' | 'Apple Watch'`); `testoGarminRegistrato(titolo, workoutId, athleteId, fonte = 'Garmin')`.

- [ ] **Step 1: Test che falliscono**: `testoNotificaCoach({ action: 'completed', athleteName: 'Sara', workoutTitle: 'Lungo', fonte: 'Apple Watch' }).bodyMsg` → `'Sara ha completato: Lungo · da Apple Watch'`; con `daGarmin: true` e senza `fonte` → `'… · da Garmin'` (app vecchie); `testoGarminRegistrato('Lungo','w1','a1','Apple Watch').bodyMsg` → `"Complimenti! Lungo · registrato da Apple Watch. Com'è andata?"`.
- [ ] **Step 2: FAIL**, **Step 3: implementare**: in `index.ts` la `fonte` si accetta **solo** dal chiamante di servizio, come oggi `daGarmin`; valori diversi dai due ammessi → nessun suffisso. **Step 4: PASS** + `npm test`.
- [ ] **Step 5: Commit** `git commit -m "Notifiche: «da Apple Watch»"`.

### Task 7: L'app legge le due tabelle

**Files:**
- Modify: `src/lib/attivitaGarmin.js`, `src/pages/WorkoutDetail.jsx` (`leggiAttivitaGarmin`, il test `s.daGarmin === true`), `src/lib/scarpeDb.js`, `src/components/CardDaGarmin.jsx`, `src/components/FoglioAttivitaGarmin.jsx`, `src/components/RecapUI.jsx`, `src/demoSemi.js`, `src/supabaseDemo.js` se serve
- Test: `src/lib/__tests__/attivitaGarminApp.test.js`, `src/__tests__/demoGarmin.test.jsx`, `src/components/__tests__/CardDaGarmin.test.jsx` (dove stanno oggi)

**Interfaces:**
- Produces (in `attivitaGarmin.js`):
  - `fonteAttivita(attivita): 'apple' | 'garmin'` (`attivita.apple_id ? 'apple' : 'garmin'`)
  - `idAttivita(attivita): string`
  - `fonteVisibile(attivita): string` — `'Apple Watch'` per Apple, `fonteGarmin(attivita)` per Garmin; sostituisce `fonteGarmin` nei punti che mostrano la fonte (card, foglio, voci grigie, recap). `fonteGarmin` resta per Garmin.
  - `leggiAttivitaPeriodo` legge anche `apple_attivita` (stessi `CAMPI_RIEPILOGO`, più `doppione:dati->doppioneDi`), unisce, **toglie le righe con `doppione`**; un errore sulla tabella Apple vale «nessuna», le Garmin restano.
  - `abbinaA`, `annullaAbbinamento` scrivono sulla tabella e sulla chiave giuste per `fonteAttivita`.
  - `vociLibere`: `id: idAttivita(a)`, testo con `fonteVisibile`.

- [ ] **Step 1: Test che falliscono** in `attivitaGarminApp.test.js`: `leggiAttivitaPeriodo` con un finto client che risponde per `garmin_attivita` e `apple_attivita` → righe di tutte e due, senza quella con `doppione: 'g1'`; client che dà errore `PGRST205` su Apple → solo le Garmin; `abbinaA(sb, { apple_id: 'x' }, 'aw1')` → update su `apple_attivita` `.eq('apple_id','x')`; `vociLibere` di una Apple → testo `'Apple Watch · Corsa 42′'`.
- [ ] **Step 2: FAIL**.
- [ ] **Step 3: Implementare** le funzioni; in `WorkoutDetail` `leggiAttivitaGarmin` legge le due tabelle per `athlete_workout_id` e tiene la più recente per `ricevuto_at`; «Non era questo allenamento» si nasconde se `s.daGarmin === true || s.daApple === true`; in `scarpeDb.js` i km di un allenamento vengono dalla Garmin o, se non c'è, dalla Apple (mai sommate). `CardDaGarmin`: niente marchio Garmin per una Apple, titolo «Da Apple Watch». Demo: una attività Apple INVENTATA per Sara (`apple_attivita`, corsa di 3 giorni fa, abbinata), così `npm run demo:atleta` la mostra.
- [ ] **Step 4: Verificare**: `npx vitest run src/lib/__tests__/attivitaGarminApp.test.js src/__tests__/demoGarmin.test.jsx` → PASS; `npm test` → verde; `npm run build` → nessun errore, `index` non sale più di 2 KB (`CLAUDE.md` §2).
- [ ] **Step 5: Verifica a occhio** con `preview_start` sul server `npm run demo:atleta` (`.claude/launch.json`): calendario e scheda della corsa Apple di Sara mostrano «Apple Watch» e la card; screenshot.
- [ ] **Step 6: Commit** `git commit -m "Apple Watch: l'app legge e corregge anche le attività dell'Watch"`.

### Task 8: Plugin iOS `SaluteAllenamenti`

**Files:**
- Create: `ios/App/App/SaluteAllenamenti.swift`, `src/lib/saluteAllenamenti.js`
- Modify: `ios/App/App/LettoreTesto.swift` (registrazione, accanto a `LettoreQRPlugin`), `ios/App/App/App.entitlements`, `ios/App/App/Info.plist`, `ios/App/App.xcodeproj/project.pbxproj` (il file nel target, come `LettoreQR.swift`)
- Test: `src/lib/__tests__/saluteAllenamenti.test.js`

**Interfaces:**
- Produces (JS, `saluteAllenamenti.js`, tutto `async`, mai lancia):
  - `saluteDisponibile(): Promise<boolean>` — `false` se non `Capacitor.isNativePlatform()` o `getPlatform() !== 'ios'`, o se il plugin dice `HKHealthStore.isHealthDataAvailable() == false`
  - `chiediPermessoSalute(): Promise<boolean>` — vero se la richiesta è stata mostrata (iOS non dice se la lettura è negata)
  - `leggiAllenamentiNuovi(): Promise<{ allenamenti: object[]; ancora: string | null }>`
  - `confermaAncora(ancora: string): Promise<void>`
- Swift: `@objc(SaluteAllenamentiPlugin)`, `jsName = "SaluteAllenamenti"`, metodi `disponibile`, `richiediPermesso`, `leggiNuovi`, `confermaAncora`.

- [ ] **Step 1: Test che falliscono** (`Capacitor` finto come in `src/test/setup.js`): su web `saluteDisponibile()` → `false` e il plugin non è chiamato; plugin che rifiuta → `leggiAllenamentiNuovi()` → `{ allenamenti: [], ancora: null }`.
- [ ] **Step 2: FAIL**, **Step 3: implementare il wrapper** (`registerPlugin('SaluteAllenamenti')`, `.catch` su ogni chiamata). **Step 4: PASS**.
- [ ] **Step 5: Scrivere `SaluteAllenamenti.swift`**:
  - permessi di lettura della **tappa 1**: `HKObjectType.workoutType()`, `heartRate`, `activeEnergyBurned`, `distanceWalkingRunning`, `distanceCycling`, `distanceSwimming` (le tappe 2 e 3 aggiungeranno i loro tipi; ⚠️ iOS ripropone la schermata solo per i tipi nuovi);
  - `leggiNuovi`: `HKAnchoredObjectQuery` su `workoutType`, ancora letta da `UserDefaults` (`pushfit_salute_ancora`, `NSKeyedArchiver` → base64); senza ancora, predicato `startDate >= adesso − 7 giorni`. Per ogni `HKWorkout` registrato da un Watch (Global Constraints): `uuid`, `inizio`/`fine` ISO 8601 UTC, `durata_s`, `tipoApple` (nome del caso di `HKWorkoutActivityType`: `running`, `walking`, `hiking`, `cycling`, `swimming`, `rowing`, `elliptical`, `stairClimbing`, `yoga`, `traditionalStrengthTraining`, `functionalStrengthTraining`, `coreTraining`, `highIntensityIntervalTraining`, `crossTraining`, `mixedCardio`, `other`; ogni altro → `"altro_<rawValue>"`), `indoor` (`HKMetadataKeyIndoorWorkout`; per il nuoto `HKMetadataKeySwimmingLocationType == .pool`), `distanza_m`, `calorie` (statistiche di `activeEnergyBurned` del workout), `fc_media` e `fc_max` (`HKStatisticsQuery` su `heartRate` fra inizio e fine, `.discreteAverage`/`.discreteMax`, in bpm), `app` (`sourceRevision.source.name`), `dispositivo` (`device?.name`), `daWatch: true`. Ritorna anche la nuova ancora in base64 **senza salvarla**.
  - `confermaAncora`: salva in `UserDefaults` l'ancora ricevuta.
  - Registrazione in `FleoBridgeViewController` (`LettoreTesto.swift`), entitlement `com.apple.developer.healthkit` = true, `NSHealthShareUsageDescription` = «PUSHFIT legge gli allenamenti, il sonno e il recupero registrati dal tuo Apple Watch per segnare gli allenamenti come fatti e mostrarli al tuo coach.»
- [ ] **Step 6: Verifica di compilazione**: `npm run ios`, poi `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator -configuration Debug build CODE_SIGNING_ALLOWED=NO | tail -3` → `** BUILD SUCCEEDED **`. (La prova vera la fa il committente sul telefono: memoria «prove sul dispositivo».)
- [ ] **Step 7: Commit** `git commit -m "Apple Watch: plugin di lettura da Salute"` con i file per nome.

### Task 9: Sincronizzazione all'apertura

**Files:**
- Create: `src/lib/appleWatch.js`
- Modify: `src/App.jsx` (accanto all'effetto di `recuperaAttivitaGarmin`)
- Test: `src/lib/__tests__/appleWatchApp.test.js`

**Interfaces:**
- Consumes: Task 8 (`saluteDisponibile`, `leggiAllenamentiNuovi`, `confermaAncora`); `funzioneAttiva('apple_watch')` di `src/lib/funzioniApp.js`.
- Produces:
  - `FUNZIONE_APPLE = 'apple_watch'`, `VERSIONE_CONSENSO_APPLE = 1`, `TESTO_CONSENSO_APPLE` (Task 10)
  - `statoAppleWatch(uid, storage?): { acceso: boolean; attivatoAt: string | null }`
  - `accendiAppleWatch(uid, adesso: Date, storage?)`, `spegniAppleWatch(uid, storage?)`
  - `sincronizzaAppleWatch(supabase, utente, { adesso = new Date(), storage, salute } = {}): Promise<number | false>` — numero di allenamenti mandati, `false` se non ha fatto niente

- [ ] **Step 1: Test che falliscono** (con `salute` finto iniettato):
  - spento in locale, o funzione spenta, o `saluteDisponibile` falso → `false`, nessuna `invoke`;
  - acceso, 2 allenamenti → `supabase.functions.invoke('apple-attivita', { body: { allenamenti, attivatoAt } })` e **poi** `confermaAncora(ancora)`; risultato `2`;
  - `invoke` con errore → `confermaAncora` **non** chiamata (Review Focus 4);
  - nessun allenamento nuovo → nessuna `invoke`, `confermaAncora` sì (l'ancora avanza comunque);
  - due chiamate a meno di 60 s → la seconda `false` senza leggere.
- [ ] **Step 2: FAIL**, **Step 3: implementare**; in `App.jsx` la stessa condizione di Garmin (`recuperoPerRuolo(role)`), all'avvio e su `visibilitychange` visibile. **Step 4: PASS** + `npm test`.
- [ ] **Step 5: Commit** `git commit -m "Apple Watch: gli allenamenti nuovi partono all'apertura"`.

### Task 10: Impostazioni → «Apple Watch»

**Files:**
- Create: `src/components/FoglioAppleWatch.jsx`
- Modify: `src/pages/Settings.jsx`, `src/components/ImpostazioniUI.jsx` (la riga, sotto Garmin), `src/lib/appleWatch.js` (testo del consenso)
- Test: `src/components/__tests__/FoglioAppleWatch.test.jsx`

**Interfaces:**
- Consumes: Task 8–9; `puoCollegareGarmin` di `src/lib/garmin.js`; `useFunzione(FUNZIONE_APPLE)`.
- Produces: `FoglioAppleWatch({ acceso, occupato, onAccendi, onSpegni, onInformativa, onChiudi })`.

- [ ] **Step 1: Test che falliscono**: spento → si vedono il testo del consenso e «Collega Apple Watch»; il tocco chiama `onAccendi`; acceso → «Collegato dal …» e «Scollega»; c'è una X con `aria-label="Chiudi"` (tasto indietro Android, anche se la riga lì non compare).
- [ ] **Step 2: FAIL**, **Step 3: implementare.** Stile di `FoglioGarmin` (portale, `rounded-t-3xl`, maniglia, swipe-down). Testo fisso in `TESTO_CONSENSO_APPLE`: «Con il tuo consenso PUSHFIT legge da Salute gli allenamenti registrati dal tuo Apple Watch: tipo, durata, distanza, calorie e battiti. Li usa per segnare come fatti i tuoi allenamenti e li mostra a te e al tuo coach. Non salviamo la tua posizione. Puoi scollegare quando vuoi, da qui o da Salute.» Sotto, piccolo: «Se dopo un allenamento non arriva niente: Salute → Condivisione → App → PUSHFIT, e accendi tutto.» `onAccendi` in `Settings`: `chiediPermessoSalute()`, poi `accendiAppleWatch`, poi `sincronizzaAppleWatch` subito. La riga appare solo se `saluteDisponibile()`, `useFunzione(FUNZIONE_APPLE) === true` e `puoCollegareGarmin(...)`. Scollegare spegne solo il locale; i dati già arrivati restano (come Garmin).
- [ ] **Step 4: PASS** + `npm test`.
- [ ] **Step 5: Commit** `git commit -m "Apple Watch: collegamento da Impostazioni"`.

### Task 11: Privacy, controlli App Store, memoria

**Files:**
- Modify: `public/privacy-policy.html`, `tools/verifica-ipa.sh` (controllo 10), `CLAUDE.md` (§9 terzo grep, §8 chiave `pushfit_apple_watch_<uid>`, §11 riga dell'indice, §4 righe delle due tabelle), `docs/memoria/app-store.md` (grep e nota per il revisore)
- Create: `docs/memoria/apple-watch.md`

- [ ] **Step 1: Policy.** Togliere «e non legge Apple Salute o Health Connect» (IT, riga «L'app non raccoglie…») e «and we do not read Apple Health or Health Connect» (EN). Aggiungere la sezione «Apple Watch (Salute)» e «Apple Watch (Apple Health)», gemella di quella Garmin, con i dati di **tutte e tre le tappe** (spec §5.8): facoltativo, cosa leggiamo, cosa no (posizione salvata, peso, composizione corporea, altri dati di Salute), come si spegne, chi lo vede, stessa elaborazione IA dei dati Garmin. Aggiornare la data di versione della policy. Health Connect resta escluso nel testo.
- [ ] **Step 2: Controllo 10 riscritto**: ❌ se manca l'entitlement HealthKit o `NSHealthShareUsageDescription` (ora servono); ❌ se c'è `NSHealthUpdateUsageDescription`; ❌ se `grep -rqs "capacitor-health"` nel bundle o in `ios/App/CapApp-SPM/Package.swift`; il link a `HealthKit.framework` ora è atteso. Stesso cambio al terzo grep obbligatorio di `CLAUDE.md` §9 e in `app-store.md`: `grep -rl "NSHealthUpdate\|capacitor-health" ios/App/App/*.plist ios/App/CapApp-SPM/Package.swift` NON deve stampare niente.
- [ ] **Step 3: `docs/memoria/apple-watch.md`**: «Cosa c'è, dove» (tabella dei file di questo piano), decisioni (le deviazioni: `SPORT_APPLE`, `fonte` nelle notifiche, `inizioCollegamentoApple`), trappole, passi del committente (spec §8) con la nota per il revisore: «Impostazioni → Apple Watch → Collega. Un allenamento registrato sull'Apple Watch compare, alla riapertura di PUSHFIT, come allenamento completato con durata, distanza, calorie e battiti.»
- [ ] **Step 4: Verifica**: `npm test` → verde; `npm run build` → ok; `grep -n "non legge Apple Salute\|do not read Apple Health" public/privacy-policy.html` → niente.
- [ ] **Step 5: Commit** `git commit -m "Apple Watch: privacy, controlli App Store, memoria"`.

---

## Dopo il piano (passi del committente)
1. Applicare `supabase/schema/apple_watch_2026-12-03.sql` dal SQL editor, poi `tools/verifica-apple.sql`.
2. Capability **HealthKit** sull'App ID `it.federicoleo.fleofit` (Apple Developer → Identifiers).
3. Le quattro funzioni in quest'ordine, un comando per riga (`send-reminders` prima, o i completamenti Apple escono col testo «Garmin»; `garmin-auth` perché importa `rivalutaSalvate` da `garmin-webhook`):
   `supabase functions deploy send-reminders`
   `supabase functions deploy garmin-webhook --no-verify-jwt`
   `supabase functions deploy garmin-auth --no-verify-jwt`
   `supabase functions deploy apple-attivita`
4. `npm run ios`, compilare sul telefono, Impostazioni → Apple Watch → Collega; un allenamento di 10′ con l'Watch in un giorno con una Corsa assegnata, poi uno in un giorno vuoto; riaprire l'app.
5. `select tipo, dati->>'tipoApple', count(*) from apple_attivita group by 1, 2;` per correggere la tabella dei tipi.
