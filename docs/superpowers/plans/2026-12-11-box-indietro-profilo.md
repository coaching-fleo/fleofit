# Box: indietro, ritorno nella settimana, profilo dell'iscritto — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** tasto indietro del box che torna da dove si è entrati, ritorno alla stessa posizione della settimana dopo un workout, e una pagina profilo dell'iscritto con calendario di presenze e workout.

**Architecture:** tutto lato client, nessuna migrazione: le policy esistenti lasciano leggere allo staff del box `centro_prenotazioni` e le righe `athlete_workouts` con `lezione_id`. Logica pura in `src/lib/profiloIscritto.js`, letture in `centroDb.js`, pagina `src/pages/ProfiloIscritto.jsx`.

**Tech Stack:** React 19, React Router 7, Supabase JS, date-fns, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-11-box-indietro-profilo-design.md`

## Global Constraints
- Schema congelato: nessuna tabella, policy o funzione nuova.
- Interfaccia e commenti in italiano; settimana da lunedì (`weekStartsOn: 1`).
- RPE solo con `rpeDichiarato`, note con `testoNota` (`src/lib/rpe.js`); mai uno zero inventato: dato assente = «—».
- localStorage/sessionStorage solo con `leggiJson`/`scriviJson` dove serve memoria del dispositivo (qui si usa sessionStorage diretto, una chiave sola: `pushfit_settimana_scroll`).
- Ogni test nuovo va visto fallire sul codice di prima.
- Le modali con `createPortal`; il rinnovo riusa `FoglioRinnovo`, la rimozione la conferma esistente di `AtletiCentroUI`.

## Review Focus
- Profilo aperto da un link a un atleta che non è (più) del box → pagina «Iscritto non trovato» con il tasto indietro, mai una pagina vuota.
- Lezione annullata a cui era prenotato → non conta come presenza, si mostra «Annullata».
- Workout segnato fatto su una lezione da cui poi si è tolto (riga `completed` senza prenotazione) → resta verde.
- Ritorno nella settimana quando le lezioni arrivano dopo il primo disegno → lo scorrimento si rimette DOPO la lettura, una volta sola, poi la chiave si cancella.
- Pagina del box aperta come prima pagina (link, ricarica) → l'indietro va in Libreria, non esce dall'app.

---

### Task 1: Indietro dalla pagina del box

**Files:** Modify `src/pages/Centro.jsx` (`PaginaCentro`, `SceltaCentro`). Test: `src/pages/__tests__/CentroIndietro.test.jsx` (nuovo).

**Interfaces:** Consumes `puoTornareIndietro()` di `src/lib/indietroAndroid.js`. Produces `tornaIndietro(navigate, ripiego = '/libreria')` esportata da `Centro.jsx`.

- [ ] Test: `con una schermata prima, «Torna indietro» torna lì` — MemoryRouter `['/athletes', '/centro/c1']` (index 1), click → si vede la pagina di `/athletes`. `aperta da un link, va in Libreria` — entry unica `/centro/c1` → si vede `/libreria`.
- [ ] Vederlo fallire; implementare `tornaIndietro` (`puoTornareIndietro() ? navigate(-1) : navigate(ripiego)`) e usarlo nei due `onIndietro`; test verde.

### Task 2: Settimana — tornare allo stesso punto

**Files:** Modify `src/components/centro/SettimanaCentro.jsx`. Test: `src/components/centro/__tests__/SettimanaCentro.test.jsx`.

**Interfaces:** chiave sessionStorage `pushfit_settimana_scroll` = `{ centroId, y }`.

- [ ] Test `aprendo un workout si salva il punto, e al ritorno si rimette`: `window.scrollY = 640`; apri la lezione `l-18`, «Apri workout» → `sessionStorage` ha `{ centroId:'c1', y:640 }`; rimonta → dopo la lettura `window.scrollTo` chiamato con `0, 640` e la chiave è sparita.
- [ ] Implementare: in `FogliLezione` `onApriWorkout` passa da un callback `prima di uscire` che SettimanaCentro fornisce; in SettimanaCentro un effetto che, quando `lezioni !== null` la prima volta, legge la chiave, se `centroId` coincide fa `requestAnimationFrame(() => window.scrollTo(0, y))` e la cancella.

### Task 3: Dati del profilo (logica pura + lettura)

**Files:** Create `src/lib/profiloIscritto.js`, test `src/lib/__tests__/profiloIscritto.test.js`. Modify `src/lib/centroDb.js` (+ `leggiProfiloIscritto`). Modify `src/supabaseDemo.js` solo se `.in()` su queste tabelle non funziona già.

**Interfaces — Produces:**
- `vociIscritto({ lezioni, prenotate: Set<string>, righe: Map<lezioneId, {status, notes, workout_lezione}>, workout: Map<id,{title}>, oggi: 'yyyy-MM-dd' }) → Voce[]`, `Voce = { lezione, stato: 'fatto'|'prenotato'|'futuro'|'annullata', workout: {id,title}|null, rpe: number|null, note: string }`. Entra una lezione se è prenotata O ha una riga. `fatto` = riga `completed` (anche senza prenotazione); `annullata` se la lezione è annullata e non fatta; `futuro` se `data >= oggi` e non fatta; altrimenti `prenotato`.
- `presenzeUltimoMese(voci, oggi) → number`: voci `fatto` con `data` fra `oggi − 30` e `oggi` compresi.
- `perGiornoIscritto(voci) → Map<'yyyy-MM-dd', Voce[]>`.
- `leggiProfiloIscritto(centroId, atletaId, dal, al) → { atleta|null, voci }` in `centroDb.js`: `leggiAtletiCentro` (trova l'atleta), `leggiLezioni`, poi `centro_prenotazioni` e `athlete_workouts` filtrati per `atleta_id`/`athlete_id` e `.in('lezione_id', ids)`, poi `workoutLezioni` sugli id di `workout_lezione`.

- [ ] Test (valori): con `oggi='2026-12-10'` — riga completed su lezione del 09 senza prenotazione → `fatto`; prenotata il 08 senza riga → `prenotato`; prenotata il 12 → `futuro`; prenotata e annullata il 07 → `annullata`; note `"[RPE: 8/10] dura"` → `rpe 8`, `note 'dura'`; nessuna nota → `rpe null`. `presenzeUltimoMese` conta 1 fatto il 09 e esclude un fatto del 2026-11-09.
- [ ] Vederli fallire, implementare, verdi.

### Task 4: Pagina profilo e collegamento dagli iscritti

**Files:** Create `src/pages/ProfiloIscritto.jsx`, `src/components/centro/ProfiloIscrittoUI.jsx`. Modify `src/App.jsx` (rotta `/centro/:id/atleta/:atletaId` dentro `SoloSeAccesa nome="centro"`), `src/components/centro/AtletiCentroUI.jsx` (ogni riga apre il profilo, per tutto lo staff; rinnovo/rimozione restano). Test `src/pages/__tests__/ProfiloIscritto.test.jsx`.

**Interfaces:** Consumes Task 3 e `tornaIndietro` (Task 1, ripiego `/centro/:id?scheda=atleti`).

- [ ] Test: titolo = nome; «Fino al 9 gen» (scadenza come la lista); «1 presenza nell'ultimo mese»; il giorno 9 ha il pallino `data-stato="fatto"`; tocco sul 9 → «WOD · 18:30», titolo del workout, «Fatica 8/10», «dura»; da titolare c'è «Ha rinnovato», da coach no; atleta non del box → «Iscritto non trovato».
- [ ] UI: testata `Pagina` di `Centro.jsx`; card scadenza; mese con frecce (lun–dom, griglia 7 colonne, pallino verde `bg-green-500` / giallo `bg-brand` / grigio `bg-gray-500`, annullata barrata); sotto il calendario l'elenco del giorno scelto (di default oggi o l'ultimo giorno con una voce).
- [ ] Verde: test, lint dei file toccati, prova nel browser (`demo`, Iscritti → atleta), memoria `docs/memoria/centro.md`.
