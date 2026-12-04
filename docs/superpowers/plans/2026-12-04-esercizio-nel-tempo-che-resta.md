# «Nel tempo che resta» — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** in EMOM e ON/OFF una riga porta un secondo esercizio che riempie il tempo che resta, mostrato «20 Burpees + Max Wall Balls».

**Architecture:** il secondo esercizio è il campo `poi` dentro l'esercizio (jsonb, nessuna migrazione). Tutta la lettura passa da un file puro nuovo, `src/lib/tempoCheResta.js`; builder, scheda, PDF, TV e timer lo chiamano. Timer, durate e numerazione delle stazioni non cambiano.

**Tech Stack:** React 19, Vitest + Testing Library, Edge Function Deno (`ai-workout`).

**Spec:** `docs/superpowers/specs/2026-12-04-esercizio-nel-tempo-che-resta-design.md`

## Global Constraints
- Vale solo con `block.type` `'EMOM'` o `'ON/OFF'`; altrove `poi` si ignora in lettura e si toglie in scrittura.
- Separatore a schermo: `' + '` (spazio, più, spazio).
- Quantità del secondo esercizio: parte da `'Max'`.
- `poi` NON ha `id` (i Modelli di blocco tolgono gli id e ne ridanno solo agli oggetti negli array).
- Interfaccia e commenti in italiano; ogni test nuovo si vede fallire rompendo il codice (CLAUDE.md §9).
- Nessuna modifica a `durataBlocco`, `fasiEmom`, `etichetteStazioni`.

## Review Focus
1. Un EMOM con `poi` convertito in AMRAP/For Time: il `poi` deve sparire, non restare nascosto nel dato → test in Task 4.
2. `poi` senza nome (o nome di soli spazi) salvato da un'IA o da un dato rovinato: nessun «+» vuoto a schermo → test in Task 1.
3. Stazione EMOM su due minuti (`intervals: "2"`) con `poi`: numerazione «2–3» e una fase sola da 2′ invariate → test in Task 2.
4. Modificare l'esercizio principale (cambio peso) non deve perdere il `poi` → test in Task 3.
5. Secondo esercizio a distanza (Rowing 200 m) e non a ripetizioni: «20 Burpees + 200m Rowing» → test in Task 1.

---

### Task 1: la logica pura

**Files:**
- Create: `src/lib/tempoCheResta.js`
- Modify: `src/lib/rigaBlocco.js` (`specificheEsercizio` prende un terzo argomento `{ senzaMisura }`)
- Test: `src/lib/__tests__/tempoCheResta.test.js`

**Interfaces — Produces:**
- `TIPI_CON_POI: string[]` = `['EMOM', 'ON/OFF']`
- `poiValido(poi) → object | null`: copia con solo `name` (trim), `reps`, `meters`, `exTime`, `kg`, `ergoPace`, `speed` pieni; `null` se il nome manca; se nessuna fra reps/meters/exTime è piena, `reps: 'Max'`.
- `poiDi(ex, tipo) → object | null`: `poiValido(ex?.poi)` se `tipo` è in `TIPI_CON_POI`, altrimenti `null`.
- `quantitaBreve(ex) → string`: exTime › meters › reps (stessa priorità di `specificheEsercizio`), senza la parola «reps»; `''` se `-` o vuoto.
- `nomeRiga(ex, tipo) → string`: senza poi `ex.name`; con poi `"<q> <nome> + <q> <nome poi>"`, quantità omessa se vuota.
- `specificheRiga(ex, tipo, isErgo) → string`: senza poi `specificheEsercizio(ex, isErgo)`; con poi le specifiche senza misura del primo e, se non vuote, `"<nome poi> <specifiche senza misura del poi>"`, unite da `' · '`.
- `senzaPoi(ex) → object`: copia senza la chiave `poi`.

- [ ] **Step 1: test che falliscono** — `tempoCheResta.test.js`:
  - `nomeRiga({ name:'Burpees', reps:'20', poi:{ name:'Wall Balls', reps:'Max' } }, 'EMOM')` → `'20 Burpees + Max Wall Balls'`
  - stesso esercizio con tipo `'AMRAP'` → `'Burpees'`
  - `poi: { name:'Rowing', meters:'200m' }` → `'20 Burpees + 200m Rowing'`
  - `poi: { name:'  ' }` su EMOM → `nomeRiga` = `'Burpees'`, `poiDi` = `null`
  - `poiValido({ name:'Wall Balls' })` → `{ name:'Wall Balls', reps:'Max' }`
  - `specificheRiga({ name:'Burpees', reps:'20', kg:'', poi:{ name:'Wall Balls', reps:'Max', kg:'9' } }, 'ON/OFF', () => false)` → `'Wall Balls 9 kg'`
  - senza poi `specificheRiga` coincide con `specificheEsercizio`
  - `senzaPoi({ name:'A', poi:{ name:'B' } })` → `{ name:'A' }`
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/tempoCheResta.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** scrivere `tempoCheResta.js` e l'opzione `senzaMisura` di `specificheEsercizio` (default invariato: `rigaBlocco.test.js` deve restare verde).
- [ ] **Step 4:** `npx vitest run src/lib/__tests__/tempoCheResta.test.js src/lib/__tests__/rigaBlocco.test.js` → PASS. Rompere apposta `nomeRiga` (ignorare il tipo) e vedere il rosso.
- [ ] **Step 5:** commit `git add src/lib/tempoCheResta.js src/lib/rigaBlocco.js src/lib/__tests__/tempoCheResta.test.js` — «Nel tempo che resta: la logica».

### Task 2: scheda, PDF, TV e timer mostrano «A + B»

**Files:**
- Modify: `src/lib/timerSequence.js` (`taskDi` diventa `taskDi(ex, tipo)`; nei rami EMOM e ON/OFF passa `b.type`)
- Modify: `src/lib/schermoTV.js` (`righeBlocco`: `nome` = `nomeRiga(ex, b.type)`, `specifiche` parte da `specificheRiga`)
- Modify: `src/pages/WorkoutDetail.jsx` (scheda: `RigaEsercizio` `nome`/`specifiche` da `nomeRiga`/`specificheRiga`; PDF: se `poiDi(ex, block.type)` la stringa base è `${prefix}${nomeRiga}  ${specificheRiga}`)
- Test: `src/lib/__tests__/timerSequence.test.js`, `src/lib/__tests__/schermoTV.test.js`

**Interfaces — Consumes:** `poiDi`, `nomeRiga`, `specificheRiga` (Task 1).
Con poi `taskDi` restituisce `[nomeRiga, specificheRiga].filter(Boolean).join(' · ')`; senza, il testo di oggi.

- [ ] **Step 1: test che falliscono**
  - timer: EMOM `interval '1:00'`, `rounds '2'`, un esercizio `{ name:'Burpees', reps:'20', poi:{ name:'Wall Balls', reps:'Max' } }` → ogni fase EMOM ha `task` che inizia con `'20 Burpees + Max Wall Balls'`; stesso con ON/OFF sulla fase ON.
  - timer: EMOM con `intervals:'2'` e poi, `rounds:'2'` → una fase sola da 120 s, `subtitle` `'Round 1–2/2'`.
  - TV: `righeBlocco` di un ON/OFF con poi → `nome` `'20 Burpees + Max Wall Balls'`; di un AMRAP con lo stesso esercizio → `nome` `'Burpees'`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/timerSequence.test.js src/lib/__tests__/schermoTV.test.js` → FAIL.
- [ ] **Step 3:** modifiche ai tre file sopra.
- [ ] **Step 4:** stessi test → PASS; poi `npm test` intero verde.
- [ ] **Step 5:** commit dei file toccati — «Nel tempo che resta: scheda, PDF, TV e timer».

### Task 3: il builder

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` (`ExercisePicker`, `ExerciseRow`, `HyroxBlock` che passa il tipo alla riga)
- Test: `src/pages/__tests__/CreaWorkoutBuilder.test.jsx` (nuovo `describe('nel tempo che resta')`)

**Interfaces — Consumes:** `TIPI_CON_POI`, `poiValido`, `quantitaBreve`, `nomeRiga`, `specificheRiga` (Task 1).

Comportamento:
- `ExercisePicker` prende `perPoi = false`. Con `perPoi`: ripetizioni e metri partono da `'Max'`, si nascondono le card «Durata della stazione», aumento, intensità e note; la CTA dice «Aggiungi» / «Salva modifiche».
- Con `TIPI_CON_POI.includes(workoutType)` e `!perPoi`, dopo «Durata della stazione» compare una card nello stile `${CARD}` con `LABEL` «Nel tempo che resta»:
  - vuota: bottone tratteggiato «+ Aggiungi un esercizio» (`aria-label="Aggiungi un esercizio nel tempo che resta"`);
  - piena: riga `+ <quantitaBreve> <nome>` (`aria-label="Cambia l'esercizio nel tempo che resta"`) e una X (`aria-label="Togli l'esercizio nel tempo che resta"`).
  - Il tocco apre un secondo `ExercisePicker` con `perPoi`, `initialExercise` = il poi; `onAdd` → `setPoi(poiValido(ex))`.
- `handleConfirm` scrive `poi` solo se `TIPI_CON_POI.includes(workoutType)` e c'è; altrimenti niente chiave.
- `ExerciseRow` prende `tipo`; titolo = `nomeRiga(ex, tipo)`, sotto `specificheRiga(ex, tipo, isErgo)` (al posto di `dettaglioEsercizio` solo quando c'è il poi).

- [ ] **Step 1: test che falliscono** (con gli aiutanti `alPasso2`/`aggiungiBlocco` del file):
  - «il secondo esercizio si aggiunge e la riga dice A + B»: EMOM, Burpees con ripetizioni 20, «Aggiungi un esercizio nel tempo che resta», Wall Balls, «Aggiungi», «Aggiungi esercizio» → nel blocco c'è il testo `'20 Burpees + Max Wall Balls'`.
  - «c'è solo in EMOM e ON/OFF»: AMRAP, scelto Rowing → nessun bottone «Aggiungi un esercizio nel tempo che resta».
  - «cambiare il primo esercizio tiene il secondo»: dalla riga del test 1, aprire la riga, «Salva modifiche» → il testo `+ Max Wall Balls` c'è ancora.
  - «si toglie dalla X»: riaprire, «Togli l'esercizio nel tempo che resta», «Salva modifiche» → la riga dice solo `Burpees`.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/CreaWorkoutBuilder.test.jsx -t "nel tempo che resta"` → FAIL.
- [ ] **Step 3:** modifiche a `CreateWorkout.jsx`.
- [ ] **Step 4:** stesso comando → PASS; rompere apposta `handleConfirm` (non scrive `poi`) e vedere il rosso; `npm test` intero verde.
- [ ] **Step 5:** commit — «Nel tempo che resta: il builder».

### Task 4: cambio di tipo e «Genera con IA»

**Files:**
- Modify: `src/lib/cambiaTipoBlocco.js` (verso un tipo fuori da `TIPI_CON_POI` toglie `poi` con `senzaPoi`)
- Modify: `src/lib/blocchiIA.js` (`preparaBlocchiIA`: tiene `poi` solo nei `TIPI_CON_POI`, passato da `poiValido` e con `name` da `nomeCanonico`; altrimenti lo toglie)
- Modify: `supabase/functions/ai-workout/regole.ts` (`poi` nella lista dei campi della riga 69; paragrafo «NEL TEMPO CHE RESTA» dopo quello delle stazioni: «20 burpees e nel tempo che resta wall ball» → `{ "name":"Burpees", "reps":"20", "poi": { "name":"Wall Balls", "reps":"Max" } }`, solo in EMOM e ON/OFF, mai una riga in più)
- Test: `src/lib/__tests__/cambiaTipoBlocco.test.js`, `src/lib/__tests__/blocchiIA.test.js`

- [ ] **Step 1: test che falliscono**
  - EMOM con poi → `cambiaTipoBlocco(b, 'AMRAP')`: nessun esercizio ha `poi`; → `'ON/OFF'`: il poi resta.
  - `preparaBlocchiIA` su un EMOM con `poi:{ name:'wall balls' }` → `poi` `{ name:<nome canonico>, reps:'Max' }`; su un For Time con poi → nessun `poi`; su EMOM con `poi:{ name:'' }` → nessun `poi`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/cambiaTipoBlocco.test.js src/lib/__tests__/blocchiIA.test.js` → FAIL.
- [ ] **Step 3:** modifiche ai tre file.
- [ ] **Step 4:** stessi test → PASS; `npm test` verde; `npx eslint` sui file toccati senza problemi nuovi.
- [ ] **Step 5:** commit — «Nel tempo che resta: cambio tipo e IA».

### Task 5: memoria e pubblicazione della funzione IA

**Files:**
- Modify: `docs/memoria/crea-workout.md` (sezione nuova «Nel tempo che resta (04/12/2026)»: il dato, dove si vede, che le app ≤1.2.5 vedono solo il primo esercizio, esclusi `leggiWorkout` e `reportAtleta.movimentiDi`)
- Modify: `DEVLOG.md` (una riga fra le novità)

- [ ] **Step 1:** scrivere le due note.
- [ ] **Step 2:** `npm run build` → nessun errore; chunk `CreaWorkoutUI` ancora intorno ai 12 KB.
- [ ] **Step 3:** commit — «Nel tempo che resta: memoria».
- [ ] **Step 4:** chiedere il sì al committente, poi `npx supabase functions deploy ai-workout --project-ref riyqtcssllupakjtoehj` e annotare la versione in `crea-workout.md`.
