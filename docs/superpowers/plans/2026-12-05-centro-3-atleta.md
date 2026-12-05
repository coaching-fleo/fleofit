# Centro — Piano 3: lato atleta

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dare all'atleta del centro la sua parte: vedere le lezioni dei prossimi giorni con i posti e il workout (anche prima di prenotarsi), prenotarsi e cancellare in un tocco, aprire e segnare fatto il workout della lezione con l'RPE, ritrovarlo nello Storico. L'atleta **solo centro** ha il centro come Home e la barra Centro · Storico · Profilo; l'atleta **centro + personal** tiene l'app di oggi con una card del centro in cima alla Home.

**Architecture:** la logica pura nuova sta in `src/lib/centroAtleta.js`; le letture nuove in `src/lib/centroDb.js`; un hook `src/useCentroAtleta.js` dice chi è l'atleta (`tipoAtleta` del piano 1) e quali centri ha, una lettura sola per avvio. Una pagina `/mio-centro` (`CentroAtleta.jsx` + `components/centro/CentroAtletaUI.jsx`) che è anche la Home del solo centro (la sceglie un piccolo `HomeOCentro` sulla rotta `/`). Le righe delle lezioni (`athlete_workouts.lezione_id`) escono dalle schermate personal e restano nello Storico; la scheda le apre con `?lezione=`. Nessuna modifica al database.

**Tech Stack:** React 19, React Router 7, Tailwind 4, Vitest + Testing Library (`montaPagina`, `fintoSupabase`), Supabase JS, Edge Function Deno (`send-reminders`).

**Spec:** `docs/superpowers/specs/2026-12-05-centro-design.md` — §3, §4 (punti 4 e 6, anti-obiettivi), §6.3, §7, §9 (lezioni fuori dalle schermate personal, il workout prima di prenotarsi, il segnaposto, la sospensione). Piani 1 e 2 fatti: `docs/superpowers/plans/2026-12-05-centro-1-database.md`, `…-centro-2-coach.md`. Memoria: `docs/memoria/centro.md`.

## Global Constraints

- 🔒 **Nessuna modifica al database** in questo piano (schema congelato, CLAUDE.md §0, 0-bis). Se un passo sembra chiederne una, ci si ferma e la si propone.
- 🔴 **`athlete_workouts` e `workouts` hanno UN collegamento solo** (`workout_id`): `workout_lezione` è una colonna senza chiave esterna (correzione `centro_fk_2026-12-05.sql`). Quindi **non si può** scrivere `workouts!workout_lezione(...)` in una select: il workout della lezione si legge con una **seconda** query `workouts … .in('id', ids)`. Mai aggiungere una chiave esterna per comodità (CLAUDE.md §9).
- 🔴 Per una riga con `lezione_id`, scheda, Storico, recap e card leggono il workout da **`workout_lezione`**, **mai** da `workout_id` (che è il segnaposto «Allenamento al …»).
- Esiti di `prenota`: `'ok' | 'piena' | 'chiusa' | 'non_attivo'`; di `cancella_prenotazione`: `'ok' | 'chiusa'` (`centro_2026-12-05.sql`). Dopo ogni prenotazione o cancellazione si **rilegge**: posti e righe li decide il database.
- Testi fissi (copiarli così):
  - posti: `1 posto libero` · `N posti liberi` · `Piena`;
  - esito `piena`: «La lezione si è appena riempita.»; `chiusa` (prenota): «La lezione è già cominciata o è stata annullata.»; `chiusa` (cancella): «La lezione è già cominciata: non si può più cancellare.»; errore di rete: «Non sono riuscito a prenotare. Controlla la connessione e riprova.»;
  - `non_attivo` e banner del sospeso: «Il tuo abbonamento risulta scaduto: chiedi a {nome del centro} di aggiornare la data.» (spec §9);
  - lezione senza workout: «Il workout arriva presto»; giorno senza lezioni: «Nessuna lezione»; lezione annullata: «Annullata».
- Il nome vero del centro dove c'è spazio (titoli, card, Storico); «Centro» solo nella barra in basso (etichetta corta) e quando il nome non si conosce (atleta tolto dal centro). Mai «box».
- Giorni in **Europe/Rome** con `oggiRoma()`; «già cominciata» con `lezioneIniziata()` (piano 1, `src/lib/centro.js`).
- L'interruttore `centro` spento = l'app di oggi per tutti, identica: nessuna lettura del centro parte, `tipo` è `personal` o `nessuno`.
- Fogli e conferme come nei piani 1–2: cornice di `CorniceFoglio`, `CustomConfirm`, `mostraErrore`; aptica solo dai verbi (`vibraScelta`, `vibraSuccesso` dopo prenota/cancella riusciti, `vibraErrore` sugli esiti negativi).
- Pagine con `.cascata`; `CentroAtleta.jsx` si carica **pigro** in `App.jsx`. Il chunk `index` può crescere di **≤ 2 KB** (hook + `HomeOCentro` + Navbar): misurarlo prima e dopo con `npm run build`.
- Chiave locale nuova (CLAUDE.md §8, da aggiungere lì): `pushfit_tipo_atleta_<uid>` — l'ultima risposta di `leggiCentroAtleta`, per l'avvio senza rete e per non far lampeggiare la Home del solo centro.
- Ogni test nuovo si vede **fallire** rompendo apposta il codice che copre.

## Review Focus

1. **Atleta sospeso** (dal 4° giorno dopo la scadenza): il database non gli dà il workout delle lezioni future (`workout` nullo) e `prenota` risponde `non_attivo`. L'interfaccia mostra il banner, **non** offre «Prenota», e non scrive «Il workout arriva presto» come se mancasse solo il coach. Test in Task 1 (`statoLezione`) e Task 3.
2. **La lezione cambia fra il disegno e il tocco** (si riempie, comincia, viene annullata): l'esito `piena`/`chiusa` si dice col suo testo e la lista si rilegge; mai un «Prenotato» ottimistico rimasto lì. Test in Task 3.
3. **Le righe delle lezioni nelle schermate personal**: Home, Calendario e calendario del telefono dell'atleta **centro + personal** non le mostrano (anti-obiettivo e §9); lo Storico sì, col nome del centro. Test in Task 5 e Task 7.
4. **La scheda di una lezione**: aperta con `?lezione=`, legge il workout vero e la riga giusta (`lezione_id`), e «fatto» + RPE scrivono su quella riga. Aperta senza `athlete_id` (anteprima prima di prenotarsi), non offre «Segna come fatto». Test in Task 6.
5. **Il promemoria del mattino** (`send-reminders`, modalità giornaliera) non parte per una riga di lezione (spec §7). Test in Task 8.

---

### Task 1: la logica pura dell'atleta

**Files:**
- Create: `src/lib/centroAtleta.js`
- Test: `src/lib/__tests__/centroAtleta.test.js`

**Interfaces:**
- Consumes: `lezioneIniziata`, `postiLiberi`, `statoAbbonamento`, `oggiRoma` da `src/lib/centro.js`.
- Produces:
  - `statoLezione(lezione, { stato, adesso }) → 'annullata' | 'cominciata' | 'prenotato' | 'piena' | 'sospeso' | 'libera'` — `lezione` ha `{ data, ora, posti, prenotati, prenotato, annullata }`; `stato` è lo stato dell'abbonamento (`'attivo'|'scaduto'|'sospeso'`). Ordine delle regole: annullata → cominciata → prenotato → sospeso → piena → libera (un prenotato sospeso resta «prenotato»: la pulizia notturna lo toglie, non l'interfaccia).
  - `testoPostiLiberi(lezione) → string` — `1 posto libero` · `N posti liberi` · `Piena`.
  - `testoEsito(esito, { azione: 'prenota'|'cancella', centro }) → string | null` — `null` per `'ok'`, altrimenti i testi fissi delle Global Constraints.
  - `prossimaLezione(lezioni, adesso) → lezione | null` — la prima prenotata, non annullata, non cominciata, in ordine di data e ora.
  - `workoutDellaRiga(riga, workoutLezione) → workout | null` — per `riga.lezione_id` torna `workoutLezione` (anche `null`), altrimenti `riga.workouts`.

- [ ] **Step 1: Write the failing tests**

```js
// adesso = 2026-12-08T09:00 di Roma; lezione base { data: '2026-12-08', ora: '18:30:00', posti: 12, prenotati: 3, prenotato: false, annullata: false }
it('libera, piena, prenotato, cominciata, annullata', …)      // 5 attese con i cambi minimi
it('il sospeso non può prenotare, ma resta prenotato se lo era', () => {
  expect(statoLezione(base, { stato: 'sospeso', adesso })).toBe('sospeso')
  expect(statoLezione({ ...base, prenotato: true }, { stato: 'sospeso', adesso })).toBe('prenotato')
})
it('lo scaduto (3 giorni di tolleranza) prenota ancora', () =>
  expect(statoLezione(base, { stato: 'scaduto', adesso })).toBe('libera'))
it('i posti', () => {
  expect(testoPostiLiberi({ posti: 12, prenotati: 11 })).toBe('1 posto libero')
  expect(testoPostiLiberi({ posti: 12, prenotati: 3 })).toBe('9 posti liberi')
  expect(testoPostiLiberi({ posti: 12, prenotati: 14 })).toBe('Piena')
})
it('gli esiti', () => {
  expect(testoEsito('ok', { azione: 'prenota', centro: 'X' })).toBeNull()
  expect(testoEsito('non_attivo', { azione: 'prenota', centro: 'CrossFit Torino' }))
    .toBe('Il tuo abbonamento risulta scaduto: chiedi a CrossFit Torino di aggiornare la data.')
  expect(testoEsito('chiusa', { azione: 'cancella', centro: 'X' })).toBe('La lezione è già cominciata: non si può più cancellare.')
})
it('prossimaLezione salta annullate, cominciate e non prenotate', …)
it('workoutDellaRiga: lezione → workout_lezione, mai il segnaposto', () => {
  const seg = { id: 'seg', title: 'Allenamento al X' }
  expect(workoutDellaRiga({ lezione_id: 'l1', workouts: seg }, null)).toBeNull()
  expect(workoutDellaRiga({ lezione_id: null, workouts: seg }, null)).toBe(seg)
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/centroAtleta.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare le cinque funzioni in `src/lib/centroAtleta.js`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** commit «Centro: la logica dell'atleta».

---

### Task 2: chi è l'atleta e le sue righe di lezione

**Files:**
- Modify: `src/lib/centroDb.js`
- Create: `src/useCentroAtleta.js`
- Test: `src/lib/__tests__/centroDbAtleta.test.js`, `src/__tests__/useCentroAtleta.test.jsx`

**Interfaces:**
- Consumes: `tipoAtleta`, `statoAbbonamento`, `oggiRoma` (piano 1); `useFunzione('centro')`; `leggiJson`/`scriviJson`.
- Produces:
  - `leggiCentroAtleta() → { tipo, centri: [{ id, nome, scadenza, stato }] }` in `centroDb.js`: due letture in parallelo — `centro_membri` con `ruolo = 'atleta'` (select `scadenza, centri(id, nome)`) e `coach_atleti` (`select('coach_id').eq('athlete_id', io).limit(1)`); `tipo = tipoAtleta({ haCoach, centri: centri.length })`. Tabelle del centro assenti → `centri: []`.
  - `workoutLezioni(ids) → Map<id, workout>` in `centroDb.js`: `workouts.select('id, title, date, sections, centro_id').in('id', ids)`; con `ids` vuoto non chiama.
  - `useCentroAtleta() → null | { tipo, centri }`: `null` solo al primo avvio senza risposta salvata. Con `centro` spento non legge niente e torna `{ tipo: 'personal', centri: [] }` (l'app di oggi, che fra personal e nessuno non distingue). Una lettura per avvio e per utente (promessa in memoria nel modulo); salva ogni risposta in `pushfit_tipo_atleta_<uid>` e parte da quella. Per il coach (`role !== 'athlete'`) torna subito `{ tipo: 'nessuno', centri: [] }` senza leggere.

- [ ] **Step 1: tests** — `leggiCentroAtleta`: membro di un centro senza coach → `tipo 'solo-centro'`, `stato` calcolato con `oggiRoma()`; con una riga `coach_atleti` → `'entrambi'`; tabella assente (`error.code 'PGRST205'`) → `{ tipo: 'personal' | 'nessuno', centri: [] }`. `workoutLezioni([])` non chiama `workouts`. Hook: con `centro` spento nessuna chiamata a `centro_membri`; con una risposta salvata in `pushfit_tipo_atleta_<uid>` il primo render la usa (niente `null`); due componenti montati insieme = **una** lettura.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS.
- [ ] **Step 5:** aggiungere `pushfit_tipo_atleta_<uid>` all'elenco del §8 di CLAUDE.md; commit «Centro: chi è l'atleta».

---

### Task 3: la pagina del centro dell'atleta

**Files:**
- Create: `src/pages/CentroAtleta.jsx` (contenitore), `src/components/centro/CentroAtletaUI.jsx` (presentazione)
- Modify: `src/App.jsx` (rotta pigra `/mio-centro` dentro `SoloSeAccesa nome="centro"`)
- Test: `src/pages/__tests__/CentroAtleta.test.jsx`

**Interfaces:**
- Consumes: `useCentroAtleta`, `leggiLezioni`, `leggiClassi`, `prenota`, `cancellaPrenotazione` (piano 1), Task 1.
- Produces: `export default function CentroAtleta({ home = false })` — `home` toglie la freccia indietro (è la Home del solo centro, Task 4). Con più centri un controllo segmentato coi nomi, scelto in `?centro=`.

La pagina, per il centro scelto: titolo = nome del centro; se `stato === 'sospeso'` il banner (testo fisso) in cima; poi la card «La tua prossima lezione» (`prossimaLezione`) con data, ora, classe e il titolo del workout (o «Il workout arriva presto»); poi i **7 giorni da oggi** (`leggiLezioni(id, oggi, oggi+6)`), ogni lezione con ora, nome della classe, `testoPostiLiberi`, il titolo del workout se c'è, e **un** bottone secondo `statoLezione`: `libera` → «Prenota»; `prenotato` → pillola «Prenotato» + «Cancella» (con `CustomConfirm` «Cancellare la prenotazione?», confirmLabel «Cancella», cancelLabel «Tienila»); `piena` → «Piena» spento; `annullata` → «Annullata»; `sospeso`/`cominciata` → nessun bottone. Tocco sul corpo della lezione con un workout: prenotato → `/workout/<wid>?athlete_id=<io>&lezione=<lid>`; non prenotato → `/workout/<wid>` (anteprima, spec §9).

- [ ] **Step 1: tests** (con `fintoSupabase`, rpc in `'rpc:prenota'`):
  - «Prenota» chiama `prenota(lid)`, poi rilegge (seconda lettura di `centro_lezioni`) e vibra il successo;
  - esito `'piena'` → `mostraErrore('La lezione si è appena riempita.')`, rilegge, nessun «Prenotato»;
  - esito `'non_attivo'` → il testo col nome del centro;
  - sospeso: banner presente, nessun bottone «Prenota», e una lezione futura senza workout **non** dice «Il workout arriva presto» (dice niente);
  - «Cancella» chiede conferma, poi `cancella_prenotazione`;
  - lezione prenotata con workout → il link porta `?athlete_id=…&lezione=…`;
  - due centri → controllo segmentato; `?centro=` sceglie.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS.
- [ ] **Step 5:** commit «Centro: la pagina dell'atleta».

---

### Task 4: la Home e la barra del solo centro, la card del centro + personal

**Files:**
- Create: `src/components/HomeOCentro.jsx`, `src/components/centro/CardCentro.jsx`
- Modify: `src/App.jsx` (rotta `/` → `HomeOCentro`), `src/components/Navbar.jsx`, `src/pages/Home.jsx` (solo l'inserimento della card)
- Test: `src/components/__tests__/HomeOCentro.test.jsx`, `src/components/__tests__/Navbar.test.jsx` (estendere se c'è), `src/components/centro/__tests__/CardCentro.test.jsx`

**Interfaces:**
- Consumes: `useCentroAtleta` (Task 2), `CentroAtleta` (Task 3, importata pigra in `HomeOCentro`), Task 1.
- Produces: `HomeOCentro` — atleta con `tipo === 'solo-centro'` → `<CentroAtleta home />` (*scelta del piano:* la Home del solo centro non ha il centro notifiche della Home di oggi — nella prima versione il centro non manda notifiche all'atleta, spec §4; la campanella si aggiunge quando arriveranno); altrimenti `<Home />` (anche mentre `useCentroAtleta()` è `null`: meglio la Home di oggi per un istante che una pagina vuota). `CardCentro` — si legge da sé, si mostra **solo** con `tipo === 'entrambi'`.

- La barra dell'atleta solo centro (decisa nella spec §6.3): **Centro** (`/`, icona `Building2`) · **Storico** · **Profilo**. Niente Calendario. Le altre barre restano identiche.
- `CardCentro` (decisione del committente, 05/12/2026: card in Home, barra invariata) in cima alla Home dell'atleta, subito sotto `HeaderHome`: titolo = nome del centro (con più centri: il primo che ha una prossima lezione, se no il primo); con `prossimaLezione` → «Prossima lezione: {Mar 8 dic}, {07:00}» + titolo del workout o «Il workout arriva presto»; senza → «Prenota una lezione». La data come nella settimana del coach: `format(parseISO(data), 'EEE d MMM', { locale: it })` con la sola iniziale maiuscola (`first-letter:uppercase`), l'ora con `oraBreve`. Tocco → `/mio-centro?centro=<id>`. Stile della card Home esistente (`CARD`), filigrana `Building2`.

- [ ] **Step 1: tests** — `HomeOCentro`: solo centro → c'è il titolo del centro, non la Home; personal → Home; `null` → Home. Navbar: solo centro → link «Centro», «Storico», «Profilo», nessun «Calendario»; entrambi → la barra di oggi. `CardCentro`: entrambi con prossima lezione → testo «Prossima lezione: …» e il link; solo personal → niente.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS (e `src/pages/__tests__/Home*` ancora verdi).
- [ ] **Step 5:** commit «Centro: la Home dell'atleta».

---

### Task 5: le lezioni fuori dalle schermate personal

**Files:**
- Modify: `src/pages/Home.jsx`, `src/pages/Calendar.jsx`, `src/lib/sincronizzaCalendario.js`
- Test: estendere i test esistenti di queste tre (cercarli con `grep -rl "Calendar\b\|sincronizzaCalendario\|Home" src/**/__tests__`), o `src/__tests__/lezioniFuoriPersonal.test.jsx`

Ogni lettura **dell'atleta su sé stesso** (`.eq('athlete_id', user.id)` / `uid`) in questi tre file prende `.is('lezione_id', null)` — in `Home.jsx` anche il conteggio `head: true`. Le letture del coach sui suoi atleti **non** cambiano: il coach personal deve vedere «Allenamento al CrossFit X» fatto e RPE (spec §9). Gli altri file con `from('athlete_workouts')` restano come sono (scheda: Task 6; Storico: Task 7; recap, gare, Garmin, TV, ricerca, report, backup lavorano per id o sono del coach) — scriverlo nel commit.

- [ ] **Step 1: test** — montata la Home atleta, tutte le chiamate `athlete_workouts` con `eq('athlete_id', …)` hanno anche `is('lezione_id', null)` (`finto.chiamateA('athlete_workouts', 'is')`); stesso per Calendar e per la lettura di `sincronizzaCalendario`. Una riga del finto database con `lezione_id` non compare nella Home.
- [ ] **Step 2:** run → FAIL. **Step 3:** aggiungere i filtri. **Step 4:** run → PASS.
- [ ] **Step 5:** commit «Centro: le lezioni non entrano nelle schermate personal».

---

### Task 6: la scheda della lezione

**Files:**
- Modify: `src/pages/WorkoutDetail.jsx` (solo `fetchWorkout` e la chiave della cache)
- Test: `src/pages/__tests__/SchedaLezione.test.jsx`

Con `?lezione=<lid>` la riga si cerca con `.eq('lezione_id', lid).eq('athlete_id', queryAthleteId)` invece che con `workout_id` (che per una lezione è il segnaposto); la cache diventa `pushfit_cache_aw_<id>_<athleteId>_<lid>`. Il workout resta quello della rotta (`:id` = `workout_lezione`). «Fatto», RPE, nota vocale aggiornano per `id` della riga: non cambiano. Senza `athlete_id` (anteprima) l'atleta vede il contenuto ma **non** «Segna come fatto»: se oggi lo vede, nasconderlo per `role === 'athlete' && !queryAthleteId`.

- [ ] **Step 1: tests** — `/workout/w-lez?athlete_id=a1&lezione=l1`: la lettura di `athlete_workouts` ha `eq('lezione_id','l1')` e nessun `eq('workout_id', …)`; segnare fatto aggiorna la riga `aw-l1`. `/workout/w-lez` da atleta: c'è il titolo, non c'è «Segna come fatto». Senza `lezione` la scheda di oggi è invariata (`eq('workout_id', …)`).
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS, e `src/pages/__tests__/WorkoutDetail*` verdi.
- [ ] **Step 5:** commit «Centro: la scheda della lezione».

---

### Task 7: le lezioni nello Storico

**Files:**
- Modify: `src/pages/WorkoutsArchive.jsx` (ramo `storico`), `src/components/ArchivioUI.jsx` se la riga è lì
- Test: `src/pages/__tests__/StoricoCentro.test.jsx`

La lettura dello Storico aggiunge `lezione_id, workout_lezione` alla select; per le righe con `lezione_id` il workout si sostituisce con quello di `workoutLezioni(ids)` (Task 2) — se nullo (workout cancellato) la riga resta col titolo del segnaposto. Sulla riga una pillola col **nome del centro**: `centri` di `useCentroAtleta()` cercato per `workout.centro_id`; se non c'è (atleta tolto), «Centro». Il tocco apre la scheda con `?lezione=` (Task 6).

- [ ] **Step 1: tests** — una riga di lezione fatta mostra il titolo del workout vero (non «Allenamento al …») e la pillola «CrossFit Demo»; con il centro non più fra i suoi, la pillola dice «Centro»; il link porta `lezione=`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS.
- [ ] **Step 5:** commit «Centro: le lezioni nello Storico».

---

### Task 8: nessun promemoria per le lezioni

**Files:**
- Modify: `supabase/functions/send-reminders/index.ts` (la lettura dei «workout assegnati per la data target non ancora completati»)
- Test: `tools/prova-centro/` non serve; un test di testo in `src/__tests__/sendRemindersLezioni.test.js` che legge il file e verifica che quella select abbia `.is('lezione_id', null)` (come già fanno altri test sui sorgenti delle Edge Function, se ce ne sono; altrimenti questo è il primo, ed è dichiarato nel commento)

- [ ] **Step 1:** test → FAIL. **Step 2:** aggiungere `.is('lezione_id', null)`. **Step 3:** test → PASS.
- [ ] **Step 4:** commit «Centro: niente promemoria del mattino per le lezioni». ⚠️ **Non pubblicare la funzione**: il deploy di `send-reminders` colpisce anche il sito; si fa solo col sì del committente, alla fine (Task 10).

---

### Task 9: l'atleta nella demo

**Files:**
- Modify: `src/demoCentro.js`, `src/demoSemi.js` (`VERSIONE_SEME` +1), `src/supabaseDemo.js` (dispatch delle due rpc)
- Test: `src/__tests__/demoCentro.test.js`

- Semi: un'atleta nuova **`at-elisa`** (Elisa Conti, nessuna riga `coach_atleti`, nessun allenamento personal) iscritta al CrossFit Demo senza scadenza = **solo centro**; **`at-sara`** (ha il coach finto) iscritta anche lei = **entrambi**; Elisa prenotata al WOD 18:30 del primo giorno feriale (che ha il workout).
- `rpcCentro` aggiunge `prenota` e `cancella_prenotazione` con gli stessi esiti del SQL (`atleta_attivo` = `statoAbbonamento` ≠ `sospeso`; «cominciata» con `lezioneIniziata`; posti contati).
- `righeLezioniDemo(d)`: come i trigger del piano 1 — per ogni prenotazione a una lezione con workout c'è la riga `athlete_workouts` (`lezione_id`, `workout_id` = segnaposto, `workout_lezione`, `status 'pending'`, `completed_date` = data della lezione); lezione senza workout o prenotazione tolta → la riga **non fatta** sparisce; una riga fatta non cambia mai. Si chiama dopo i semi, `prenota`, `cancella_prenotazione` e `centro_assegna`.
- Con `VITE_DEMO_ATLETA` le rpc usano quell'utente.

- [ ] **Step 1: tests** — Elisa è `solo-centro`, Sara `entrambi` (`leggiCentroAtleta` sul client demo con l'utente giusto); `prenota` sull'ultimo posto → `'ok'` poi `'piena'` per un'altra; un sospeso → `'non_attivo'`; prenotare una lezione col workout crea la riga, cancellare la toglie, una riga fatta resta.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** run → PASS.
- [ ] **Step 5:** `DEMO_ATLETA=at-elisa npm run demo:atleta` e `DEMO_ATLETA=at-sara npm run demo:atleta` nel browser: Home del centro, prenota/cancella, scheda della lezione → fatto con RPE → Storico; per Sara la card in Home e la Home di oggi senza la lezione. Il **Profilo di Elisa** non deve parlare di un coach che non ha (anti-obiettivo, spec §3): se lo fa, è un difetto da correggere in questo task, con il suo test. Uno screenshot per caso al committente. Commit «Centro: l'atleta nella demo».

---

### Task 10: chiusura

- [ ] `npm test` intero (il test del builder che va in timeout sotto carico si rilancia da solo e lo si dice); `npx eslint` sui file nuovi e toccati; `npm run build` e il peso di `index` prima/dopo (≤ 2 KB).
- [ ] `docs/memoria/centro.md`: sezione «Le schermate dell'atleta (piano 3)»; CLAUDE.md §11 (riga del centro: i file nuovi); BACKLOG: piano 3 fatto, restano il piano 4 e il **deploy di `send-reminders`** (col sì del committente).
- [ ] Commit «Centro: memoria del piano 3».
- [ ] Al committente: chiedere il sì per pubblicare `send-reminders` (comando nel messaggio, non eseguito senza sì).
