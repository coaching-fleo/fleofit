# Centro — Piano 1: database e logica pura

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** scrivere (NON applicare) la migrazione del Centro con la sua verifica, e la logica pura + l'accesso ai dati che le schermate dei piani 2–4 useranno.

**Architecture:** tabelle `centri`, `centro_membri`, `centro_classi`, `centro_lezioni`, `centro_prenotazioni`, `centro_inviti`; colonne `lezione_id` su `athlete_workouts` e `centro_id` su `workouts`. I permessi stanno tutti nel database (RLS + funzioni `security definer`, come `multi_coach` e `team`); i nomi degli atleti passano solo da RPC (come `team_scheda`). Lato app: `src/lib/centro.js` (pura) e `src/lib/centroDb.js` (accesso, migrazione assente = «non disponibile»).

**Tech Stack:** Postgres/Supabase (RLS, pg_cron), JavaScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-centro-design.md` — leggerla tutta, §9 compreso (le decisioni successive cambiano il §6).

## I quattro piani

Il design copre quattro sottosistemi; ognuno è un piano a sé, scritto quando il precedente è chiuso (i piani 2–4 dipendono dai nomi esatti che questo fissa):
1. **Database e logica pura** — questo.
2. **Lato coach/titolare** — classi, settimana delle lezioni, le quattro assegnazioni, prenotati, `centro_crea` da Impostazioni (admin), coach del centro.
3. **Lato atleta** — le due Home (solo centro / centro + personal), prenota/cancella, più centri, stato «in sospeso», filtro `lezione_id is null` nelle schermate personal, «Allenamento al [centro]» senza contenuto, segno «Centro» nello Storico, `send-reminders` che salta le righe del centro.
4. **Ingresso, scadenze, uscita** — link d'invito a doppia funzione, cancello di `ProtectedRoute`, sezione «Scadenze», push di scadenza al titolare, «Rimuovi», codici del coach solo-centro.

## Global Constraints

- 🔒 **Schema congelato** (CLAUDE.md §0, 0-bis): la migrazione si **scrive** e si mette in attesa; si applica **solo** dopo un sì esplicito del committente, a mano dal SQL editor, con backup prima. In testa al file: «PROPOSTA: NON APPLICATA», come `team_2026-11-06.sql`.
- Tolleranza: **3 giorni** dopo la scadenza (`TOLLERANZA_GIORNI = 3`); sospeso dal **4° giorno**. Scadenza `null` = non scade mai.
- Giorni calcolati in **Europe/Rome**, mai `current_date` (UTC).
- Lezioni generate **28 giorni** in avanti.
- Interruttore `funzioni_app` **`centro`**, inserito **`spenta`**.
- Tutte le tabelle nuove nel backup notturno (`TABLES` di `.github/workflows/db-backup.yml`).
- Le app già sugli Store non conoscono il centro: niente di questa migrazione deve rompere una lettura che fanno oggi.
- Admin vede tutto (`e_admin()`), come oggi.
- Interfaccia e commenti in italiano; mai «box» nei nomi: si dice **centro**.

## Review Focus

1. **Il coach personal di un atleta in comune** legge `athlete_workouts` (sì, la riga: data, fatto, RPE) ma **non** il `workouts` della lezione — a meno che non sia staff di quel centro. Test in Task 2 (casi 7–8).
2. **Ultimo posto conteso**: due `prenota` sulla stessa lezione con 1 posto → una riesce, l'altra «piena». Test in Task 2 (caso 4) + lock in Task 1.
3. **Atleta sospeso o tolto** non vede i workout delle lezioni future, ma continua a vedere quelli delle lezioni che ha **fatto**. Test in Task 2 (casi 10–11).
4. **Cambio del workout di una lezione** con atleti prenotati: le righe non fatte puntano al nuovo, quella già fatta **non si tocca**. Test in Task 2 (caso 6).
5. **Utente con più centri** e scadenza al confine (giorno 3 vs giorno 4, fuso Roma). Test in Task 3 e Task 2 (caso 12).

---

### Task 1: la migrazione

**Files:**
- Create: `supabase/schema/centro_2026-12-05.sql`

**Interfaces — Produces (nomi esatti, li usano Task 2, 4 e i piani 2–4):**

Tabelle
- `centri(id uuid pk, nome text 1–60, titolare_id uuid → auth.users, creato_il timestamptz)`
- `centro_membri(centro_id → centri cascade, utente_id → auth.users cascade, ruolo text in ('titolare','coach','atleta'), scadenza date null, creato_il, pk(centro_id, utente_id))` — indice su `utente_id`. Un atleta può stare in più centri.
- `centro_classi(id, centro_id, nome text 1–40, giorni smallint[] (1=lunedì…7=domenica, non vuoto), ora time, durata_min smallint 15–240, posti smallint 1–500, attiva boolean default true, creato_il)`
- `centro_lezioni(id, classe_id → centro_classi, centro_id, data date, ora time, durata_min, posti, workout_id → workouts on delete set null, annullata boolean default false, unique(classe_id, data))` — mai cancellate se hanno prenotazioni (FK da `athlete_workouts.lezione_id` è `on delete restrict`).
- `centro_prenotazioni(lezione_id → centro_lezioni cascade, atleta_id → auth.users cascade, creato_il, pk(lezione_id, atleta_id))`
- `centro_inviti(codice text pk 8 car. maiuscoli, centro_id cascade, nome_atleta text, scadenza date null, creato_da uuid, creato_il, usato_da uuid null, usato_il timestamptz null)` — ⚠️ **tabella separata da `invitation_codes`**, deviazione voluta dalla spec §6.1: `App.jsx` legge `invitation_codes … eq('used_by', uid).maybeSingle()`, che va in errore con due righe dello stesso utente (chi entra in un secondo centro ne avrebbe due).
- `athlete_workouts.lezione_id uuid null → centro_lezioni on delete restrict` (+ indice)
- `workouts.centro_id uuid null → centri on delete set null` (+ indice)
- riga `funzioni_app ('centro', 'spenta')`

Funzioni (tutte `security definer set search_path = ''`, grant solo `authenticated` salvo dove detto)
- `oggi_roma() returns date` = `(now() at time zone 'Europe/Rome')::date`
- `staff_centro(c uuid) returns boolean` — chi chiama è titolare o coach di `c` (o admin)
- `titolare_centro(c uuid) returns boolean` — titolare di `c` (o admin)
- `atleta_attivo(c uuid, u uuid default auth.uid()) returns boolean` — `u` è atleta di `c` e `scadenza is null or oggi_roma() <= scadenza + 3`
- `vedo_workout(w uuid)` **ridefinita**: tiene i rami di oggi (admin; `federico_leo@hotmail.it`; l'atleta della riga) ma il ramo `mio_atleta(aw.athlete_id)` vale **solo se `aw.lezione_id is null`**; in più: `staff_centro` del centro di una lezione con quel workout, o del `workouts.centro_id`; `atleta_attivo` su una lezione **non passata** (`data >= oggi_roma()`) di quel workout.
- `centro_crea(p_nome text, p_email_titolare text) returns uuid` — solo admin; l'utente deve esistere; inserisce il centro, il membro `titolare`, e `staff` `coach` se non è già staff.
- `centro_aggiungi_coach(p_centro uuid, p_email text) returns boolean` — solo titolare; account esistente, altrimenti `false`; come sopra per `staff`.
- `centro_togli_membro(p_centro uuid, p_utente uuid) returns void` — solo titolare; non toglie il titolare; per un atleta: cancella le sue prenotazioni future (`data >= oggi_roma()`) → il trigger toglie le righe non fatte. `staff` **non** si tocca.
- `centro_rinnova(p_centro uuid, p_atleta uuid, p_scadenza date) returns void` — staff del centro.
- `centro_atleti(p_centro uuid) returns table(utente_id uuid, nome text, cognome text, scadenza date, stato text)` — staff del centro; `stato` in `'attivo'|'scaduto'|'sospeso'` con la stessa regola di `statoAbbonamento` (Task 3).
- `centro_prenotati(p_lezione uuid) returns table(atleta_id uuid, nome text, cognome text)` — staff del centro.
- `prenota(p_lezione uuid) returns text` — `'ok'|'piena'|'chiusa'|'non_attivo'`. `select … for update` sulla lezione prima di contare i posti; `'chiusa'` se annullata o se `data + ora` (Roma) è già iniziata; idempotente se già prenotato.
- `cancella_prenotazione(p_lezione uuid) returns text` — `'ok'|'chiusa'` (dopo l'inizio non si cancella).
- `centro_assegna(p_lezioni uuid[], p_workout uuid) returns int` — staff di **tutti** i centri delle lezioni; `p_workout null` = togli; rifiuta lezioni passate; se `workouts.centro_id` è `null` e chi chiama l'ha creato, lo imposta al centro delle lezioni (così gli altri coach del centro potranno modificarlo); ritorna quante ne ha cambiate. Le quattro assegnazioni della spec §6.2 sono tutte questa chiamata.
- `crea_invito_centro(p_centro uuid, p_nome text, p_scadenza date) returns text` — staff del centro; codice 8 caratteri senza 0/O/1/I.
- `info_invito_centro(p_codice text) returns table(centro text, valido boolean)` — grant anche ad `anon` (la pagina del link prima del login); non dice altro.
- `riscatta_invito_centro(p_codice text) returns uuid` — l'utente loggato diventa atleta del centro con la scadenza dell'invito; segna l'invito usato; idempotente per lo stesso utente; `null` se non valido. **Non** tocca `invitation_codes` né `coach_atleti`.
- `centro_genera_lezioni(p_classe uuid default null) returns int` — crea le lezioni mancanti fino a `oggi_roma() + 28`, per una classe o per tutte le attive; **aggiorna** ora/durata/posti delle lezioni future senza prenotazioni; non tocca le altre.

Trigger
- su `centro_classi` after insert/update → `centro_genera_lezioni(new.id)`
- su `centro_prenotazioni` after insert → se la lezione ha un workout, inserisce `athlete_workouts(athlete_id, workout_id, lezione_id, status 'pending')` se non c'è; after delete → cancella la riga di quella lezione **se non completata**
- su `centro_lezioni` after update of `workout_id` → per ogni prenotato: righe non completate aggiornate al nuovo workout (o cancellate se `null`, o create se prima era `null`); righe completate intatte

Policy (RLS accesa su tutte le tabelle nuove)
- `centri`: select se membro (`exists centro_membri`) o admin; nessuna scrittura dal client (solo `centro_crea`).
- `centro_membri`: select la propria riga, o tutto il centro se `staff_centro`; nessuna scrittura dal client (solo RPC).
- `centro_classi`: select membri; insert/update/delete `staff_centro(centro_id)`.
- `centro_lezioni`: select membri; update solo `annullata` e `ora` via `staff_centro` (il `workout_id` passa da `centro_assegna`).
- `centro_prenotazioni`: select la propria o `staff_centro`; nessuna scrittura dal client (solo `prenota`/`cancella_prenotazione`).
- `centro_inviti`: select/delete `staff_centro`; insert solo via RPC.
- `athlete_workouts`: la policy di oggi **più** un ramo `using`: `lezione_id is not null and staff_centro(<centro della lezione>) and <athlete_id è ancora membro di quel centro>` — solo lettura (policy `for select` separata). Tolto l'atleta, il centro non vede più la sua storia (spec §9).
- `workouts` «modifica staff» e «cancellazione staff» ridefinite: in più `centro_id is not null and staff_centro(centro_id)`.

Cron
- `centro-lezioni`, `'20 0 * * *'`: `select public.centro_genera_lezioni()` e poi cancella le prenotazioni delle lezioni future (`data > oggi_roma()`) degli atleti non più `atleta_attivo`.

- [ ] **Step 1: Scrivere la testata** — stesso schema di `team_2026-11-06.sql`: «PROPOSTA: NON APPLICATA», l'eccezione numero (la diciassettesima), cosa è additivo e cosa no (`vedo_workout`, policy di `athlete_workouts` e `workouts`), il blocco «Per tornare indietro» con i `drop` in ordine e la `vedo_workout` di oggi (copiata da `workout_tutti_hotmail_2026-10-26.sql`) da rimettere, la sezione «0. Controlli» con le `select … from pg_policies` su `athlete_workouts` e `workouts` da confrontare con le `drop policy`.
- [ ] **Step 2: Scrivere tabelle, funzioni, trigger, policy, cron** dentro un `begin; … commit;`, nell'ordine dei blocchi qui sopra. Grant: `revoke … from public, anon` poi `grant … to authenticated` (più `anon` per `info_invito_centro`).
- [ ] **Step 3: Controllo di sintassi locale** — se c'è un Postgres locale: `psql -v ON_ERROR_STOP=1 -f` dentro un database usa e getta con gli schemi `auth`/`cron` finti; se non c'è, rileggere il file contro `team_2026-11-06.sql` per i nomi qualificati (`public.`) e i `search_path = ''`. Annotare nel commit quale dei due.
- [ ] **Step 4: Aggiungere le tabelle al backup** — in `.github/workflows/db-backup.yml`, `TABLES` aggiunge `centri centro_membri:centro_id.asc,utente_id centro_classi centro_lezioni centro_prenotazioni:lezione_id.asc,atleta_id centro_inviti:codice`, con un commento come quello di `gruppi_atleti` (finché la migrazione non c'è, il backup salta le tabelle assenti? verificare come si comporta lo script con una tabella che non esiste e, se fallisce, lasciare la riga commentata con la nota «da scommentare dopo l'applicazione»).
- [ ] **Step 5: Commit**

```bash
git add supabase/schema/centro_2026-12-05.sql .github/workflows/db-backup.yml
git commit -m "Centro: la migrazione (proposta, non applicata)"
```

---

### Task 2: la verifica dei permessi

**Files:**
- Create: `tools/verifica-centro.sql`

**Interfaces:** Consumes tutto il Task 1. Produces: lo script che il committente lancia subito dopo l'applicazione.

Stessa struttura di `tools/verifica-team.sql` (`pg_temp.come`, `pg_temp.deve_fallire`, `pg_temp.righe`, sentinella finale, nessuna traccia). Crea i suoi dati di prova: un centro con titolare T e coach C, una classe da 1 posto, due atleti A1 e A2 del centro, un atleta P seguito in personal da un coach K **non** del centro e iscritto anche al centro, un atleta E di un altro centro.

- [ ] **Step 1: Scrivere i casi**, ognuno con il suo `FALLITO: <caso>`:
  1. C assegna un workout a due lezioni con `centro_assegna` → 2.
  2. E non vede le classi né le lezioni del centro (0 righe).
  3. A1 vede il workout di una lezione futura **prima** di prenotarsi.
  4. A1 `prenota` → `'ok'`; A2 `prenota` la stessa → `'piena'`.
  5. Dopo la prenotazione A1 ha una riga `athlete_workouts` con `lezione_id`.
  6. A1 segna fatta la riga; C cambia il workout della lezione → la riga di A1 resta sul vecchio; una prenotazione non fatta di A2 su un'altra lezione passa al nuovo.
  7. K vede la riga `athlete_workouts` di P con `lezione_id` (data, stato).
  8. K **non** legge il `workouts` della lezione di P (0 righe); se K diventa coach del centro, lo legge.
  9. T con `centro_atleti` vede A1, A2, P; C non può chiamare `centro_togli_membro` (`deve_fallire`); E non può chiamare `centro_atleti` (0 righe o errore).
  10. Scadenza di A1 = `oggi_roma() - 4` → `atleta_attivo` falso, `prenota` → `'non_attivo'`, A1 **non** vede il workout di una lezione futura, ma **vede** quello della lezione fatta (caso 6).
  11. T toglie A1 → prenotazioni future sparite, riga fatta ancora sua e leggibile da lui (workout compreso); A1 non vede più `centro_classi`; T e C non vedono più la riga `athlete_workouts` di A1 (0 righe).
  12. Scadenza = `oggi_roma() - 3` → `atleta_attivo` vero (ultimo giorno di tolleranza).
  13. Un atleta qualunque non può fare `insert` diretto in `centro_prenotazioni` né `update` di `centro_lezioni.workout_id` (`deve_fallire`).
  14. `riscatta_invito_centro` di un codice nuovo da parte di un utente già atleta di un altro centro → entra, con la scadenza dell'invito; un secondo riscatto dello stesso codice da un altro utente → `null`.
  15. Nessuna riga nuova in `invitation_codes` né in `coach_atleti` dopo il caso 14.
- [ ] **Step 2: Commit**

```bash
git add tools/verifica-centro.sql
git commit -m "Centro: la verifica dei permessi"
```

⚠️ La verifica si può eseguire solo dopo l'applicazione: questo task si chiude **scritto**, il «visto fallire» lo fa il committente rompendo apposta un caso (es. togliendo `lezione_id is null` da `vedo_workout`) quando applica.

---

### Task 3: la logica pura

**Files:**
- Create: `src/lib/centro.js`
- Test: `src/lib/__tests__/centro.test.js`

**Interfaces — Produces:**
- `TOLLERANZA_GIORNI = 3`
- `statoAbbonamento(scadenza: string|null /* 'yyyy-MM-dd' */, oggi: string /* 'yyyy-MM-dd', Roma */) => 'attivo'|'scaduto'|'sospeso'` — `null` → `'attivo'`; `oggi <= scadenza` → `'attivo'`; fino a `scadenza + 3` → `'scaduto'`; dopo → `'sospeso'`. Deve coincidere con `atleta_attivo` + `centro_atleti.stato`.
- `oggiRoma(adesso: Date = new Date()) => string` — `'yyyy-MM-dd'` nel fuso Europe/Rome (`Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' })`).
- `tipoAtleta({ haCoach: boolean, centri: number }) => 'nessuno'|'personal'|'solo-centro'|'entrambi'`
- `postiLiberi(lezione: { posti: number, prenotati: number }) => number` (mai < 0)
- `lezioneIniziata(lezione: { data: string, ora: string /* 'HH:mm' o 'HH:mm:ss' */ }, adesso: Date) => boolean` — confronto nel fuso Roma.
- `ordinaScadenze(atleti: Array<{ stato, scadenza, cognome }>) => Array` — prima `'sospeso'`, poi `'scaduto'` (scadenza più vecchia prima), poi gli altri per cognome.

- [ ] **Step 1: Scrivere i test**

```js
describe('statoAbbonamento', () => {
  it('senza scadenza non scade mai', () => expect(statoAbbonamento(null, '2026-12-05')).toBe('attivo'))
  it('il giorno della scadenza è ancora attivo', () => expect(statoAbbonamento('2026-12-05', '2026-12-05')).toBe('attivo'))
  it('dal giorno dopo è scaduto', () => expect(statoAbbonamento('2026-12-05', '2026-12-06')).toBe('scaduto'))
  it('il 3° giorno è ancora tolleranza', () => expect(statoAbbonamento('2026-12-05', '2026-12-08')).toBe('scaduto'))
  it('dal 4° giorno è sospeso', () => expect(statoAbbonamento('2026-12-05', '2026-12-09')).toBe('sospeso'))
  it('attraversa il mese', () => expect(statoAbbonamento('2026-11-29', '2026-12-03')).toBe('sospeso'))
})
describe('oggiRoma', () => {
  it('alle 23:30 UTC del 5 dicembre a Roma è già il 6', () =>
    expect(oggiRoma(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06'))
  it('in estate (UTC+2) le 22:30 UTC sono già il giorno dopo', () =>
    expect(oggiRoma(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02'))
})
describe('tipoAtleta', () => {
  it.each([
    [{ haCoach: false, centri: 0 }, 'nessuno'], [{ haCoach: true, centri: 0 }, 'personal'],
    [{ haCoach: false, centri: 2 }, 'solo-centro'], [{ haCoach: true, centri: 1 }, 'entrambi'],
  ])('%o → %s', (input, atteso) => expect(tipoAtleta(input)).toBe(atteso))
})
describe('postiLiberi', () => {
  it('mai negativo', () => expect(postiLiberi({ posti: 10, prenotati: 12 })).toBe(0))
})
describe('lezioneIniziata', () => {
  it('la lezione delle 9 a Roma è iniziata alle 8:00 UTC d\'inverno', () =>
    expect(lezioneIniziata({ data: '2026-12-05', ora: '09:00:00' }, new Date('2026-12-05T08:00:00Z'))).toBe(true))
  it('non ancora alle 7:59 UTC', () =>
    expect(lezioneIniziata({ data: '2026-12-05', ora: '09:00' }, new Date('2026-12-05T07:59:00Z'))).toBe(false))
})
describe('ordinaScadenze', () => {
  it('sospesi, poi scaduti dal più vecchio, poi gli altri per cognome', () => {
    const r = ordinaScadenze([
      { stato: 'attivo', cognome: 'Bianchi' }, { stato: 'scaduto', scadenza: '2026-12-04', cognome: 'Z' },
      { stato: 'sospeso', scadenza: '2026-11-20', cognome: 'Rossi' }, { stato: 'scaduto', scadenza: '2026-12-02', cognome: 'A' },
    ])
    expect(r.map(a => a.cognome)).toEqual(['Rossi', 'A', 'Z', 'Bianchi'])
  })
})
```

- [ ] **Step 2: Lanciarli e vederli fallire** — `npx vitest run src/lib/__tests__/centro.test.js` → FAIL (modulo assente).
- [ ] **Step 3: Implementare `src/lib/centro.js`** con le firme sopra, solo date in stringa `yyyy-MM-dd` (nessun `Date` locale del dispositivo per i giorni).
- [ ] **Step 4: Lanciarli e vederli passare**; poi rompere apposta `TOLLERANZA_GIORNI` (a 2) e vedere fallire «il 3° giorno» (CLAUDE.md §9, ultimo punto); rimettere 3.
- [ ] **Step 5: Commit**

```bash
git add src/lib/centro.js src/lib/__tests__/centro.test.js
git commit -m "Centro: la logica pura (scadenze, fuso di Roma, tipo di atleta)"
```

---

### Task 4: l'accesso ai dati

**Files:**
- Create: `src/lib/centroDb.js`
- Test: `src/lib/__tests__/centroDb.test.js`

**Interfaces:**
- Consumes: le RPC e tabelle del Task 1; `fintoSupabase` di `src/test/fintoSupabase.js`; il pattern di `teamDb.js` (`assente(error)` su `42P01`, `PGRST205`, `PGRST202`).
- Produces (tutte `async`; le letture tornano `{ disponibile: boolean, … }`, le scritture lanciano l'errore se non è «assente»):
  - `leggiMieiCentri() => { disponibile, centri: Array<{ id, nome, ruolo, scadenza }> }` — da `centro_membri` + `centri` dell'utente
  - `leggiClassi(centroId) => { disponibile, classi }`
  - `salvaClasse(classe) => classe` · `disattivaClasse(id) => void`
  - `leggiLezioni(centroId, dal: string, al: string) => { disponibile, lezioni: Array<{ …lezione, prenotati: number, prenotato: boolean, workout: { id, title } | null }> }`
  - `assegna(lezioniIds: string[], workoutId: string|null) => number` — `rpc('centro_assegna')`
  - `prenota(lezioneId) => 'ok'|'piena'|'chiusa'|'non_attivo'` · `cancellaPrenotazione(lezioneId) => 'ok'|'chiusa'`
  - `leggiPrenotati(lezioneId) => Array<{ atleta_id, nome, cognome }>`
  - `leggiAtletiCentro(centroId) => { disponibile, atleti }` — `rpc('centro_atleti')`, già passati per `ordinaScadenze`
  - `rinnova(centroId, atletaId, scadenza) => void` · `togliMembro(centroId, utenteId) => void` · `aggiungiCoach(centroId, email) => boolean`
  - `creaInvito(centroId, nome, scadenza) => string` · `infoInvito(codice) => { centro, valido } | null` · `riscattaInvito(codice) => string|null`
  - `creaCentro(nome, emailTitolare) => string`

- [ ] **Step 1: Scrivere i test**, come `teamDb.test.js`:
  - `leggiMieiCentri` con `PGRST205` → `{ disponibile: false, centri: [] }`, nessun lancio;
  - `prenota` passa il risultato della RPC così com'è (`'piena'`);
  - `assegna(['l1','l2'], null)` chiama `rpc('centro_assegna', { p_lezioni: ['l1','l2'], p_workout: null })`;
  - `leggiAtletiCentro` restituisce gli atleti nell'ordine di `ordinaScadenze`;
  - `riscattaInvito` normalizza il codice (maiuscole, senza spazi) prima della RPC;
  - un errore diverso da «assente» (es. `42501`) **si propaga**.
- [ ] **Step 2: Lanciarli e vederli fallire** — `npx vitest run src/lib/__tests__/centroDb.test.js`.
- [ ] **Step 3: Implementare `src/lib/centroDb.js`** (nessun nome di colonna fuori da questo file).
- [ ] **Step 4: Lanciarli e vederli passare**; rompere apposta `assente` (togliere `PGRST205`) e vedere fallire il primo test; rimettere.
- [ ] **Step 5: `npm test`** — tutta la suite verde (oggi ~3070+ test).
- [ ] **Step 6: Commit**

```bash
git add src/lib/centroDb.js src/lib/__tests__/centroDb.test.js
git commit -m "Centro: l'accesso ai dati"
```

---

### Task 5: la memoria

**Files:**
- Create: `docs/memoria/centro.md`
- Modify: `CLAUDE.md` (§0 0-bis: la diciassettesima eccezione «scritta, da applicare a mano, in attesa del sì»; §4: una riga per le tabelle del centro; §11: una riga «`centro.js`, `centroDb.js`, `centro_*` → `centro.md`»)
- Modify: `BACKLOG.md` (una voce: «Centro — applicare `centro_2026-12-05.sql` dopo il sì, poi `tools/verifica-centro.sql`; poi piani 2–4»)

- [ ] **Step 1: Scrivere `docs/memoria/centro.md`**: cos'è, rimando alla spec, le tabelle e le RPC, le trappole già note (la tabella `centro_inviti` separata e perché; il ramo `mio_atleta` di `vedo_workout` limitato a `lezione_id is null`; il fuso di Roma; le lezioni mai cancellate), l'ordine di applicazione (backup → controlli §0 → migrazione → `verifica-centro.sql` → backup.yml).
- [ ] **Step 2: Aggiornare CLAUDE.md e BACKLOG.md** come sopra (note nuove nel file dell'argomento, in CLAUDE.md solo le righe di indice e dello stato dello schema).
- [ ] **Step 3: Commit**

```bash
git add docs/memoria/centro.md CLAUDE.md BACKLOG.md
git commit -m "Centro: la memoria del database"
```
