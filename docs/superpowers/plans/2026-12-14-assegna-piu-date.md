# Assegna un workout su più date — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dal foglio «Assegna Workout» si scelgono più giorni; ogni giorno è un'assegnazione, e la scheda apre quella giusta.

**Architecture:** logica pura in due file nuovi di `src/lib/` (date del foglio, scelta dell'assegnazione e link); `WorkoutDetail.jsx` li usa nel foglio e nel caricamento; i punti che hanno già l'id dell'assegnazione aggiungono `&aw=` al link.

**Tech Stack:** React 19, Vitest, Supabase JS, date-fns (`it`).

**Spec:** `docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md`

## Global Constraints
- Nessuna migrazione, nessun deploy di Edge Function.
- Interfaccia in italiano; niente `alert()`; date `yyyy-MM-dd`.
- Una notifica `immediate` per atleta, sulla sua prima data.

## Review Focus
- Stessa data aggiunta due volte → resta una sola (test in Task 1).
- Togliere l'ultima data rimasta → non si può, resta almeno una (test in Task 1).
- Link vecchio senza `aw`, atleta con tre date (passata fatta, oggi, futura) → apre oggi (test in Task 2).
- Link con `aw` di un'altra persona o inesistente → ripiega sulla scelta senza `aw` (test in Task 2).
- Più atleti × più date → una notifica per atleta, non per riga (test in Task 1).

---

### Task 1: date del foglio — `src/lib/dateAssegnazione.js`

**Interfaces — Produces:**
- `aggiungiData(date: string[], nuova: string): string[]` — senza doppioni, in ordine, ignora vuoti.
- `togliData(date: string[], data: string): string[]` — mai vuoto (con una sola data la lascia).
- `righeAssegnazione(atletiIds: string[], workoutId: string, date: string[]): object[]` — `{ athlete_id, workout_id, completed_date, status: 'pending' }`, atleta × data.
- `daNotificare(righe: {id, athlete_id, completed_date}[]): string[]` — id della prima data di ogni atleta.

- [ ] Test in `src/lib/__tests__/dateAssegnazione.test.js`: doppione ignorato, ordine `['2026-12-18','2026-12-15'] → ['2026-12-15','2026-12-18']`, `togliData(['2026-12-15'], '2026-12-15')` resta `['2026-12-15']`, 2 atleti × 3 date = 6 righe, `daNotificare` con 2 atleti × 3 date torna 2 id (quelli della data minore).
- [ ] Vederlo fallire, implementare, vederlo passare.

### Task 2: quale assegnazione apre la scheda — `src/lib/assegnazioneScelta.js`

**Interfaces — Produces:**
- `scegliAssegnazione(righe: {id, completed_date, status}[], { awId?: string, oggi?: string }): object|null` — con `awId` presente tra le righe torna quella; se no: la riga di oggi (fra più, una non completata prima), se no la prossima futura non completata più vicina, se no la più recente.
- `percorsoSeduta(workoutId: string, { atletaId?, awId?, extra? }): string` — `/workout/<id>?athlete_id=…&aw=…` + `extra` (stringa già codificata, es. `lezione=…`); senza parametri niente `?`.

- [ ] Test in `src/lib/__tests__/assegnazioneScelta.test.js`: righe 10/12 completata, 14/12, 18/12 con oggi 14/12 → 14/12; oggi 16/12 → 18/12; tutte passate → la più recente; `awId` sconosciuto → scelta senza aw; `awId` noto → quella; `percorsoSeduta('w1', { atletaId: 'a', awId: 'x' })` = `/workout/w1?athlete_id=a&aw=x`; `percorsoSeduta('w1')` = `/workout/w1`.
- [ ] Fallire, implementare, passare.

### Task 3: la scheda legge `aw` — `src/pages/WorkoutDetail.jsx` (`fetchWorkout`)

- [ ] `const queryAw = searchParams.get('aw')`; la query dell'atleta (non lezione) toglie `.limit(1)` e l'ordine resta; il risultato passa da `scegliAssegnazione(righe, { awId: queryAw })` e `awData = scelta ? [scelta] : []`. La lezione resta com'è.
- [ ] Chiave cache `pushfit_cache_aw_…` con `_<aw>` in coda quando c'è; `queryAw` nelle dipendenze dell'effetto che chiama `fetchWorkout`.
- [ ] Link interni con `aw`: le `route` delle notifiche dentro la scheda (`athleteWorkoutId`), il cambio atleta di `assegnatoScelto` (`assegnatoScelto.id`).
- [ ] Test di pagina esistenti verdi: `npx vitest run src/pages/__tests__`.

### Task 4: il foglio a più date — `src/pages/WorkoutDetail.jsx`

- [ ] Stato `assignDates: string[]` (parte da oggi) al posto di `assignDate`. Primo `CustomDatePicker` cambia la prima data; sotto, le pillole (solo se >1 data) «lun 15 dic» con X `aria-label="Togli <data>"`; «+ Aggiungi un altro giorno» apre un secondo `CustomDatePicker` che con `aggiungiData` aggiunge.
- [ ] Bottone: «Conferma» o «Conferma (N date)».
- [ ] `previsione` diventa un elenco per data (`previsioneSquadra` per ciascuna); gli `AvvisoEsteso` con più date portano il giorno nel nome.
- [ ] `handleAssignMultiple`: `righeAssegnazione`, insert con `select('id, athlete_id, completed_date')`, `immediate` solo per `daNotificare`. Reset delle date alla chiusura.
- [ ] Test di pagina nuovo `src/pages/__tests__/AssegnaPiuDate.test.jsx` (con `montaPagina`/`fintoSupabase`, come gli altri test di `WorkoutDetail`): aggiunge una seconda data, conferma, l'insert riceve 2 righe e la funzione `send-reminders` è chiamata una volta.

### Task 5: link con `aw` dove l'id è in mano

- [ ] `Calendar.jsx` (`w.aw_id`), `WorkoutsArchive.jsx` (`w.aw_id`), `Home.jsx` atleta (`todayWorkout`, `prossimo`, liste con `w.id` di `athlete_workouts`), `AthleteDetail.jsx` (`entry.id`, `aw.id`), `CalendarioTeam.jsx` (`chip.id`), `CalendarioAtleta.jsx` se apre la scheda. Usare `percorsoSeduta`.
- [ ] `npm test` intero verde; `npx eslint` sui file toccati senza problemi nuovi.

### Task 6: memoria
- [ ] Nota in `docs/memoria/scheda-workout.md` (parametro `aw`, scelta senza `aw`, foglio a più date) e `aw` fra i parametri della rotta in `CLAUDE.md` §8 (regola che vale ovunque: i link alla scheda).
