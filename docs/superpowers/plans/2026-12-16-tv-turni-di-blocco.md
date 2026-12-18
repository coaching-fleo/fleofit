# TV: turni di blocco — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ogni persona sulla TV sceglie anche il blocco da cui parte; i gruppi ruotano sui blocchi a turni e la TV li mostra affiancati.

**Architecture:** la persona porta `blocco` (base 1) nel `timer_state`. La logica pura sta in `personeTV.js` (quali blocchi, rotazione, persona nuova) e in `schermoTV.js` (`statoTurni`, calcolato dal tempo passato nel turno). La TV, quando `statoTurni` non è null, disegna le carte del turno affiancate al posto del carosello.

**Tech Stack:** React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-tv-turni-di-blocco-design.md`

## Global Constraints
- Persona senza `blocco` = blocco 1: TV e app vecchie si comportano come oggi.
- Nessuna tabella, nessuna colonna (schema congelato).
- Blocchi a turni: AMRAP, EMOM, ON/OFF; Interval e For Time solo con `timecap` > 0.
- Testi: «Blocco 3 · AMRAP · 12:00», «Turno 1 di 2», «Ognuno al suo blocco», «Poi ognuno al suo blocco», «Finito · aspetta il cambio», «Questo turno: 8:00».
- Niente emoji nei testi; aptica solo da `aptica.js`.

## Review Focus
- Tutti sul blocco 1 (o `blocco` assente): la TV deve restare identica a oggi (carosello). Test in Task 2.
- Un solo blocco a turni: niente sezione «Blocco», niente turni. Test in Task 1.
- Blocco più corto del turno: dopo la sua durata la carta dice «Finito · aspetta il cambio». Test in Task 2.
- EMOM fatto nel turno di un AMRAP: la riga accesa segue il tempo del turno. Test in Task 2.
- Un `blocco` oltre il numero di blocchi a turni (workout cambiato): fa il giro, non rompe. Test in Task 1.

---

### Task 1: rotazione e persona nuova (`personeTV.js`)

**Files:** Modify `src/lib/personeTV.js`; Test `src/lib/__tests__/personeTV.test.js`

**Interfaces — Produces:**
- `bloccoATurni(block) -> boolean`
- `blocchiATurni(blocks) -> number[]` (indici nel workout)
- `bloccoDiTurno(persona, turno, quanti) -> number` (posizione 0-based fra i blocchi a turni; `turno` 0-based)
- `conTurni(persone, blocks) -> boolean` (≥2 blocchi a turni e qualcuno con `blocco` > 1 dopo il modulo)
- `nuovaPersona(persone, { esercizi = 0, blocchi = 0 }) -> persona` (blocco dell'ultima o 1; partenza = primo esercizio libero fra chi ha lo stesso blocco)

- [ ] Test: `blocchiATurni` su [WarmUp, AMRAP, Rest, AMRAP, For Time senza timecap, Interval timecap 1:00] → [1, 3, 5].
- [ ] Test: `bloccoDiTurno({blocco: 2}, 0, 2)` = 1, `(…, 1, 2)` = 0; `{blocco: 5}` con 2 blocchi = come blocco 1; senza `blocco` = turno.
- [ ] Test: `conTurni` falso con tutti a 1, con un solo blocco a turni; vero con uno a 2.
- [ ] Test: `nuovaPersona` dopo A(blocco 2, partenza 1) → blocco 2, partenza 2; con B(blocco 1, partenza 1) presente la partenza conta solo il blocco 2.
- [ ] Vedere i test fallire, implementare, vederli passare.

### Task 2: `statoTurni` (`schermoTV.js`)

**Files:** Modify `src/lib/schermoTV.js`; Test `src/lib/__tests__/schermoTV.test.js`

**Interfaces — Produces:** `statoTurni({ blocks, sequenza, step, timeLeft, persone }) -> null | { turno, quanti, inArrivo, riposo, carte: [{ k, chi, righe, finito, resta, taglio }] }`
- null se `!conTurni`, o se il passo non è in un turno né nell'attesa subito prima (prep sul primo blocco, `pausa-k`/`via-k`, Rest prima di un blocco a turni).
- `chi`: persone su quel blocco; `righe`: per EMOM/ON-OFF le persone per esercizio (`personePerEsercizio`), se no null; `finito`: il blocco è più corto e il tempo è passato; `resta`: secondi propri se il blocco è più corto del turno, se no null; `taglio`: durata del turno in secondi se il blocco è più lungo, se no null.
- Tempo nel turno = somma delle durate degli step del blocco del timer prima di quello in corso + (durata − `timeLeft`). Per un blocco non del timer si cammina sui suoi step in `sequenza` fino a quel tempo e si usa l'id trovato con `esercizioInCorso`/`esercizioInArrivo`.

- [ ] Test: tutti a blocco 1 → null.
- [ ] Test: due AMRAP 12:00, A blocco 1, B blocco 2: nel primo AMRAP carte [k1: A, k3: B]; nel secondo [k1: B, k3: A]; `turno` 0 e 1, `quanti` 2.
- [ ] Test: nel Rest fra i due → `inArrivo` true, carte del turno 2.
- [ ] Test: AMRAP 12:00 + AMRAP 8:00, turno 1 a 9 minuti: la carta dell'8:00 è `finito`; a 5 minuti `resta` = 180; nel turno 2 la carta del 12:00 ha `taglio` 480.
- [ ] Test: AMRAP 4:00 + EMOM 4 esercizi × 4: nel turno dell'AMRAP a 2:30, chi fa l'EMOM (partenza 1) sta sull'esercizio 3.
- [ ] Vedere i test fallire, implementare, vederli passare.

### Task 3: foglio sul telefono

**Files:** Modify `src/components/FoglioPersoneTV.jsx`, `src/pages/WorkoutDetail.jsx`

- `eserciziPerPersone` diventa `{ nomi, piuBlocchi, blocchi: [{ numero, tipo, durata }] }`, non null se c'è un blocco a scaglioni o almeno due blocchi a turni.
- `FoglioPersoneTV`: sezione «Blocco» (radio, pillole di chi altro ci parte) se `blocchi.length >= 2`; «Parte da» solo se `nomi.length`; «chi altro parte da qui» solo dello stesso blocco; sottotitolo dell'elenco composto; `aggiungi` usa `nuovaPersona`.
- `TastiTelecomando.aggiungi` usa `nuovaPersona`.
- [ ] Test di montaggio del foglio: con due AMRAP compare «Blocco», non «Parte da»; tocco sul secondo blocco → `onCambia` con `blocco: 2`.
- [ ] Vedere fallire, implementare, passare.

### Task 4: TV

**Files:** Modify `src/pages/TVDashboard.jsx`, `src/components/TVDashboardUI.jsx`

- `TVDashboard`: calcola `statoTurni` (con `lastTimerState.timeLeft`); se non null, timer con fase «Turno j di N» (o la fase di riposo/attesa), compito come da Global Constraints, `poi` null; a `InCorsoTV` passa `turni` con le carte (voce del blocco, stato).
- `InCorsoTV`: con `turni` disegna le carte affiancate (larghezza (1776 − 32·(N−1))/N), tutte accese, pillole in testa (tratteggiate se `inArrivo`), righe colorate da `righe`, chip «Finito · aspetta il cambio» / conto alla rovescia / «Questo turno: 8:00».
- [ ] Provare nell'ambiente di prova (`npm run demo`, due schede: scheda workout e `/tv`) con due AMRAP e un EMOM+AMRAP; screenshot.

### Task 5: chiusura
- [ ] `npm test` e `npx eslint` sui file toccati.
- [ ] `docs/memoria/scheda-workout.md`: sezione «9-tv-turni» (cosa, perché, limiti: beep, rotazione su tutti i blocchi a turni, arrivo con `app:main` e Store).
