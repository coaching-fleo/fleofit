# Riscaldamento Bike e Pre-run — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** la fase Riscaldamento della Corsa si può fare in tre modi — Corsa, Bike, Pre-run — salvati come campo `modo` su `type: 'warmup'`.

**Architecture:** un file di logica pura, `src/lib/riscaldamentoCorsa.js`, decide il modo, il nome della fase e se contano i km; builder, scheda, PDF, TV, story, anteprima, scarpe, Garmin e IA lo usano invece delle loro mappe locali dei nomi. Nessuna migrazione: tutto vive in `workouts.sections.steps`.

**Tech Stack:** React 19, Vitest, Edge Function Deno (Supabase).

**Spec:** `docs/superpowers/specs/2026-12-07-riscaldamento-bike-prerun-design.md`

## Global Constraints

- Formato: `{ "type": "warmup", "modo": "bike" | "prerun", … }`; `modo` assente = corsa. Mai un `type` nuovo.
- Bike e pre-run: `duration` **solo a tempo** («10 min»). Bike: `pace` fra `Libero`, `Z1`–`Z5` (`paceMax: '-'`). Pre-run: `pace`, `paceMin` vuoti, `paceMax: '-'`.
- Nomi a schermo: «Riscaldamento · Bike», «Riscaldamento · Pre-run» (punto mediano `·`).
- Bike e pre-run **non** contano nei km (scarpe, medaglie); contano nella durata.
- Schema del database congelato: niente SQL. Interfaccia in italiano.
- Prima di toccare il builder leggere `docs/memoria/crea-workout.md`; per Garmin `docs/memoria/garmin.md`.
- Un test nuovo si vede fallire prima di passare (CLAUDE.md §9).

## Review Focus

1. Un workout salvato prima (nessun `modo`) deve apparire identico ovunque — test in Task 1 e Task 3.
2. Un `modo` su una fase che non è `warmup` (l'IA o un testo lo inventano) si ignora — test in Task 1 e Task 5.
3. Nel builder, passare un riscaldamento a distanza («2 km @ 5:30 /km») a Bike lo porta a tempo e a zona, e tornare a Corsa non lascia `modo` nel salvataggio — test in Task 1 (`conModo`).
4. `SedutaUI` riconosce i passaggi leggeri dal nome esatto «Riscaldamento» (`LEGGERI`): l'anteprima deve tenere quel nome e mettere il modo nel dettaglio — test in Task 3.
5. Duplicare una fase o salvarla come modello conserva `modo` — test in Task 3 (`modelliBlocco`).

---

### Task 1: La logica del modo

**Files:**
- Create: `src/lib/riscaldamentoCorsa.js`
- Test: `src/lib/__tests__/riscaldamentoCorsa.test.js`

**Interfaces:**
- Produces:
  - `MODI_RISCALDAMENTO: Array<{ id: 'corsa'|'bike'|'prerun', nome: string }>` — nomi `Corsa`, `Bike`, `Pre-run`.
  - `modoRiscaldamento(step) → 'corsa'|'bike'|'prerun'` — `'corsa'` se `type !== 'warmup'` o `modo` non valido.
  - `NOMI_FASE: Record<'warmup'|'run'|'recover'|'cooldown'|'repeat', string>` — Riscaldamento, Corsa, Recupero, Defaticamento, Ripetute.
  - `nomeFase(step) → string` — `NOMI_FASE[type]` più `' · Bike'` / `' · Pre-run'`; `''` per un tipo sconosciuto.
  - `contaKm(step) → boolean` — falso per bike e pre-run.
  - `conModo(step, modo) → step` — normalizza i campi per il modo scelto (vedi test); con `'corsa'` toglie la chiave `modo`.

- [ ] **Step 1: Test che falliscono**

```js
expect(modoRiscaldamento({ type: 'warmup' })).toBe('corsa')
expect(modoRiscaldamento({ type: 'warmup', modo: 'bike' })).toBe('bike')
expect(modoRiscaldamento({ type: 'run', modo: 'bike' })).toBe('corsa')
expect(modoRiscaldamento({ type: 'warmup', modo: 'nuoto' })).toBe('corsa')
expect(nomeFase({ type: 'warmup' })).toBe('Riscaldamento')
expect(nomeFase({ type: 'warmup', modo: 'prerun' })).toBe('Riscaldamento · Pre-run')
expect(nomeFase({ type: 'cooldown', modo: 'bike' })).toBe('Defaticamento')
expect(nomeFase({ type: 'boh' })).toBe('')
expect(contaKm({ type: 'warmup', modo: 'bike' })).toBe(false)
expect(contaKm({ type: 'warmup' })).toBe(true)
// conModo
const corsa = { type: 'warmup', duration: '2 km', pace: '5:30 /km', paceMin: '5:30 /km', paceMax: '-' }
expect(conModo(corsa, 'bike')).toMatchObject({ modo: 'bike', duration: '10 min', pace: 'Libero', paceMin: 'Libero', paceMax: '-' })
expect(conModo({ ...corsa, duration: '15 min', pace: 'Z2', paceMin: 'Z2' }, 'bike')).toMatchObject({ duration: '15 min', pace: 'Z2' })
expect(conModo(corsa, 'prerun')).toMatchObject({ modo: 'prerun', duration: '10 min', pace: '', paceMin: '', paceMax: '-' })
expect('modo' in conModo({ ...corsa, modo: 'bike' }, 'corsa')).toBe(false)
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/riscaldamentoCorsa.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** Implementare. Bike accetta come zona solo `Libero`, `Z1`–`Z5`; qualunque altro passo diventa `Libero`. Una durata che non finisce in `min`/`sec` diventa `'10 min'`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `Corsa: la logica del riscaldamento Bike e Pre-run`.

---

### Task 2: Il builder

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` — `RunningStepPicker`, `tratto`, `RunningStepRow` (`getTypeLabel`)

**Interfaces:**
- Consumes: `MODI_RISCALDAMENTO`, `modoRiscaldamento`, `conModo`, `nomeFase` (Task 1).

- [ ] **Step 1:** In `RunningStepPicker` stato `modo` da `modoRiscaldamento(initialStep ?? {})`. Quando `type === 'warmup'`, sotto i tipi di fase, una fila di pillole **Corsa · Bike · Pre-run** con lo stesso stile delle pillole dei tipi (`aria-label="Modo del riscaldamento"`). Cambiare modo applica `conModo` a durata e passo nello stato.
- [ ] **Step 2:** `tratto()` prende un'opzione `modo`: con `'bike'` la misura «quanto» ha solo la pillola Tempo e la misura «passo» solo le zone (`Libero`, `Z1`–`Z5`), senza la pillola Ritmo; con `'prerun'` la misura «passo» non c'è e resta solo «quanto» a tempo. Icona `Bike` di lucide sulla pillola Bike se si allinea allo stile.
- [ ] **Step 3:** `handleAdd`: per `warmup` salvare `conModo(base, modo)`; per gli altri tipi nessun `modo`. Passare da Riscaldamento a un altro tipo e ritorno tiene i numeri (comportamento attuale di `cambiaTipo`).
- [ ] **Step 4:** Placeholder delle note per pre-run: `Es: skip A, calciata, mobilità anche…`.
- [ ] **Step 5:** `RunningStepRow`: l'etichetta usa `nomeFase(step)`.
- [ ] **Step 6:** Verifica nel preview demo (`npm run demo`): nuova fase → Riscaldamento → Bike → salva; la riga dice «Riscaldamento · Bike»; riaprendola il modo è Bike; Pre-run non mostra il passo. `npm test` verde.
- [ ] **Step 7:** Commit `Corsa: nel builder il riscaldamento Bike e Pre-run`.

---

### Task 3: I nomi dove si legge la seduta

**Files:**
- Modify: `src/pages/WorkoutDetail.jsx` (`RunningList` `getTypeLabel`; `typeLabels` del PDF; i titoli `WARM UP` della story), `src/lib/schermoTV.js` (`PASSI_CORSA`), `src/lib/recapStoria.js` (`ETICHETTA_FASE`), `src/lib/modelliBlocco.js` (`NOME_FASE`), `src/lib/anteprimaSeduta.js`
- Test: `src/lib/__tests__/schermoTV.test.js`, `recapStoria.test.js`, `anteprimaSeduta.test.js`, `modelliBlocco.test.js`

**Interfaces:**
- Consumes: `nomeFase`, `modoRiscaldamento`, `MODI_RISCALDAMENTO` (Task 1).

- [ ] **Step 1: Test che falliscono** — uno per file, sullo stesso step `{ type: 'warmup', modo: 'bike', duration: '10 min', pace: 'Z2' }`:
  - `schermoTV`: la voce ha nome `Riscaldamento · Bike`.
  - `recapStoria`: la riga dice `Riscaldamento · Bike`.
  - `modelliBlocco`: `anteprimaModello` contiene `Riscaldamento · Bike`; `bloccoDaModello(contenutoDaBlocco('Running', step))` ha `modo: 'bike'`.
  - `anteprimaSeduta`: il nome resta **`Riscaldamento`** (serve a `LEGGERI` di `SedutaUI`) e il dettaglio comincia con `Bike`.
  - Per ognuno, lo stesso step senza `modo` dà il testo di oggi.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/{schermoTV,recapStoria,anteprimaSeduta,modelliBlocco}.test.js` → FAIL.
- [ ] **Step 3:** Sostituire le mappe locali con `nomeFase(step)` (anteprimaSeduta: nome invariato, modo in testa al dettaglio). In `WorkoutDetail` la story scrive `WARM UP BIKE` / `WARM UP PRE-RUN` al posto di `WARM UP`.
- [ ] **Step 4:** stesso comando → PASS; `npm test` verde.
- [ ] **Step 5:** Commit `Corsa: il nome del riscaldamento Bike e Pre-run in scheda, PDF, TV e story`.

---

### Task 4: Niente km per bike e pre-run

**Files:**
- Modify: `src/lib/kmScarpe.js` (`kmFasi`)
- Test: `src/lib/__tests__/kmScarpe.test.js`

**Interfaces:**
- Consumes: `contaKm` (Task 1).

- [ ] **Step 1: Test** — `kmAllenamento({ category: 'Running', steps: [{ type: 'warmup', modo: 'bike', duration: '20 min', pace: 'Z2' }, { type: 'run', duration: '5 km' }] })` → `{ km: 5, fonte: 'stima' }`; con solo la fase bike → `null`; `haCorsa` della sola fase pre-run → `false`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/kmScarpe.test.js` → FAIL.
- [ ] **Step 3:** `kmFasi` salta le fasi con `!contaKm(step)`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `Corsa: bike e pre-run non contano nei km`.

---

### Task 5: Garmin, IA e «Da un testo scritto»

**Files:**
- Modify: `supabase/functions/_shared/workoutGarmin.ts` (`passoSemplice`/`corsaVersoGarmin`), `supabase/functions/ai-workout/regole.ts` (testo delle fasi), `src/lib/blocchiIA.js`, `src/lib/leggiWorkout.js` (riconoscimento del tipo, riga con `riscald|warm up`)
- Test: `src/lib/__tests__/workoutGarmin.test.js`, `blocchiIA.test.js`, `leggiWorkout.test.js`

**Interfaces:**
- Consumes: `conModo`, `modoRiscaldamento` (Task 1). ⚠️ `workoutGarmin.ts` gira in Deno: **non** importa da `src/`; riscrive la sola regola che serve (`modo` valido solo su `warmup`) con un commento che rimanda a `src/lib/riscaldamentoCorsa.js`.

- [ ] **Step 1: Test che falliscono**
  - Garmin: un warmup bike `10 min @ Z2` → passo `intensity: 'WARMUP'`, durata 600 s, `targetType: 'OPEN'`, `description` che comincia con `Bike`; pre-run → `description` che comincia con `Pre-run`.
  - `blocchiIA`: `{ type: 'warmup', modo: 'bike', duration: '10 minuti', pace: 'Z2' }` → `modo: 'bike'`, `duration: '10 min'`; `{ type: 'run', modo: 'bike' }` → nessun `modo`.
  - `leggiWorkout`: «10' cyclette Z2» e «riscaldamento 10 min bike» → warmup `modo: 'bike'`; «10 min andature e mobilità» e «pre-run 8'» → warmup `modo: 'prerun'`; «riscaldamento 2 km 5:30» resta warmup senza `modo`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/{workoutGarmin,blocchiIA,leggiWorkout}.test.js` → FAIL.
- [ ] **Step 3:** Implementare. `leggiWorkout`: `bike|cyclette|spinning|bici` → bike; `pre-?run|andature|drills|mobilit` → prerun; entrambe forzano `type: 'warmup'` e passano da `conModo`. `regole.ts`: nella FASE SEMPLICE, una riga che spiega `"modo": "bike"` (solo tempo, zona Z1–Z5) e `"modo": "prerun"` (solo tempo, attivazione nelle note), ammessi solo su `warmup`.
- [ ] **Step 4:** stesso comando → PASS; `npm test` verde.
- [ ] **Step 5:** Commit `Corsa: riscaldamento Bike e Pre-run per Garmin, IA e testo scritto`.
- [ ] **Step 6:** Dire al committente che servono i deploy di `ai-workout` e `garmin-training` (toccano produzione, li fa lui o li chiede).

---

### Task 6: Memoria

**Files:**
- Modify: `docs/memoria/crea-workout.md` (una sezione corta: perché `modo` e non un `type`, le app vecchie, i km), `CLAUDE.md` §5 blocco Running (una riga di commento: `"modo": "bike"|"prerun"` solo su `warmup`, si legge con `src/lib/riscaldamentoCorsa.js`), `BACKLOG.md` se c'era la voce.

- [ ] **Step 1:** Scrivere le note.
- [ ] **Step 2:** `npm test` e `npx eslint src/lib/riscaldamentoCorsa.js src/pages/CreateWorkout.jsx` senza errori nuovi.
- [ ] **Step 3:** Commit `Corsa: memoria del riscaldamento Bike e Pre-run`.
