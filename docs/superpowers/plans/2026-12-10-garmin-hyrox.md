# Hyrox all'orologio Garmin — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mandare in automatico all'orologio Garmin gli Hyrox assegnati, come «cronometro guidato», con lo stesso ciclo della Corsa.

**Architecture:** una traduzione pura `hyroxVersoGarmin` accanto a `corsaVersoGarmin` in `supabase/functions/_shared/workoutGarmin.ts`, scelta da `workoutVersoGarmin`; `garmin-training` la usa al posto di `corsaVersoGarmin` e manda gli Hyrox solo agli atleti di prova o con l'interruttore `garmin_hyrox` a `tutti`. Le regole di lettura dei blocchi sono copiate in `_shared/` con test di parità.

**Tech Stack:** Deno/TypeScript (Edge Function), React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-garmin-hyrox-design.md`

## Global Constraints

- **Nessuna migrazione** (CLAUDE.md §0-bis): la riga `garmin_hyrox` di `funzioni_app` è un dato, assente = spenta.
- **La Corsa non cambia**: `corsaVersoGarmin` resta identica, la firma delle Corse già inviate non deve cambiare.
- Le Edge Function non importano da `src/`: copie in `_shared/` + test di parità in `src/lib/__tests__/`.
- Sport `CARDIO_TRAINING`; obiettivo sempre `OPEN`; **niente passi `DISTANCE`** nell'Hyrox; `description` ≤ 100 caratteri, tagliata con «…».
- Nome del workout = titolo intero (codice compreso), tagliato a 100, come la Corsa.
- Ogni punto non documentato da Garmin porta `⚠️ DA VERIFICARE` nel commento.
- Ogni test nuovo va visto fallire rompendo il codice che copre (CLAUDE.md §9).
- Lingua di testi e commenti: italiano.
- Commit su `app`; niente push né deploy delle Edge Function senza richiesta del committente.

## Review Focus

1. **EMOM con round non multipli del giro e stazioni continue** (`intervals: "2"`): la somma dei tempi deve restare `interval × rounds`, l'ultima stazione accorciata — test in Task 2.
2. **Blocchi con parametri mancanti** (EMOM senza `interval`, AMRAP senza `duration`, ON/OFF senza `on`/`off`): stessi ripieghi di `durataBlocco` (1:00, 10:00, 3:00) — test di parità durata in Task 2.
3. **Esercizi con `reps`/`meters` a «-» o vuoti, `kg` vuoto, nome soltanto**: il testo non deve contenere «-», «undefined» né spazi doppi — test in Task 2.
4. **Hyrox spento**: un Hyrox dà `null` e una Corsa dà esattamente lo stesso oggetto di `corsaVersoGarmin` — test in Task 2.
5. **Custom, Event, autonomo e Running senza categoria**: mai tradotti come Hyrox — test in Task 2.

---

### Task 1: Copie server delle regole dei blocchi

**Files:**
- Create: `supabase/functions/_shared/blocchiHyrox.ts`
- Test: `src/lib/__tests__/blocchiHyroxServer.test.js`

**Interfaces:**
- Produces: `getNormalizedBlocks(workout: { sections?: unknown }): Blocco[]`, `parseDuration(val: unknown): number` (secondi), `intervalliDi(ex: unknown): number`, tipo `Blocco = { type: string; params?: Record<string, unknown>; exercises?: Record<string, unknown>[]; notes?: unknown; incremento?: boolean }`. Copie esatte di `src/lib/timerSequence.js` (`getNormalizedBlocks`, `parseDuration`) e `src/lib/stazioniEmom.js` (`intervalliDi`, con `MASSIMO_INTERVALLI = 5`).

- [ ] **Step 1: Write the failing test** — stesso schema di `ripetuteServer.test.js` (commento «Perché questo test esiste» compreso):
  - `getNormalizedBlocks`: `it.each` su `{sections:{blocks:[…]}}`, legacy `{warmup, cashIn, main:{type:'EMOM',params:{on:'1:00'}}, cashOut}`, legacy con `main.type:'Running'`, `{}`, `{sections:null}` → `expect(server(c)).toEqual(app(c))`.
  - `parseDuration`: `'3:00'`, `'30 sec'`, `'1:30:00'`, `'5'`, `''`, `undefined`, `'400m'` → uguali all'app.
  - `intervalliDi`: `{intervals:'2'}`, `{intervals:'9'}`, `{}`, `null`, `{intervals:'x'}` → uguali all'app.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/blocchiHyroxServer.test.js` — Expected: FAIL (modulo mancante).
- [ ] **Step 3: Implement** le tre copie in `blocchiHyrox.ts`, tipizzate, solo import nulli (niente Deno).
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS. Poi rompere apposta una copia (es. `MASSIMO_INTERVALLI = 4`) e vedere il test fallire; rimettere.
- [ ] **Step 5: Commit** `git add supabase/functions/_shared/blocchiHyrox.ts src/lib/__tests__/blocchiHyroxServer.test.js && git commit -m "Garmin Hyrox: copie server delle regole dei blocchi"`

### Task 2: La traduzione Hyrox

**Files:**
- Modify: `supabase/functions/_shared/workoutGarmin.ts`
- Test: `src/lib/__tests__/hyroxGarmin.test.js`

**Interfaces:**
- Consumes: Task 1 (`getNormalizedBlocks`, `parseDuration`, `intervalliDi`).
- Produces:
  - `categoriaGarmin(sections: unknown): 'Running' | 'Hyrox' | null` — stessa deduzione di `WorkoutDetail` (`rawCat = category || (main.type==='Running' || steps ? 'Running' : 'Hyrox')`; `isAutonomous`, `Autonomo`, `Custom`, `Event`, `isEvent` → `null`; categorie sconosciute come `Gym` → `null`).
  - `testoEsercizio(ex: Record<string, unknown>): string` — es. `{reps:'15',name:'Wall Balls',kg:'9'}` → `'15 Wall Balls 9 kg'`; `{meters:'500m',name:'SkiErg',ergoPace:'2:00 /500m'}` → `'500m SkiErg 2:00 /500m'`; `{reps:'Max',name:'Burpees'}` → `'Max Burpees'`; `{reps:'-',meters:'-',name:'Sled Push',kg:''}` → `'Sled Push'`; con `aumento:'10'` in un blocco a incremento aggiunge `'+10 a giro'`.
  - `hyroxVersoGarmin(w: { title: string; sections: unknown }): GarminWorkout | null`.
  - `workoutVersoGarmin(w: { title: string; sections: unknown }, opzioni: { hyrox: boolean }): GarminWorkout | null` — `sections.category === 'Running'` → `corsaVersoGarmin(w)` (invariata, anche nel requisito sulla categoria esplicita); `categoriaGarmin === 'Hyrox' && opzioni.hyrox` → `hyroxVersoGarmin(w)`; altrimenti `null`.
  - `GarminWorkout.sport` diventa `'RUNNING' | 'CARDIO_TRAINING'`; `Durata.durationType` resta `'TIME' | 'DISTANCE' | 'OPEN'`.

Regole di `hyroxVersoGarmin` (spec §5): `stepOrder` crescente anche dentro i gruppi, come la Corsa; `targetType: 'OPEN'` ovunque; `description` = `[etichetta, testo].join(' · ')` tagliata a 100 con «…».

| Blocco | Passi |
|---|---|
| WarmUp | 1 `TIME` = `parseDuration(duration \|\| '3:00')`, `WARMUP`, testo = esercizi uniti da `, ` |
| Rest | 1 `TIME` = `parseDuration(duration \|\| '3:00')`, `RECOVERY` |
| EMOM | stazioni `TIME` = `parseDuration(interval \|\| '1:00') × intervalliDi(ex)`, `INTERVAL`; `rounds` (ripiego 10) = intervalli totali; giro = `Σ intervalliDi`; `floor(rounds/giro)` giri → `WorkoutRepeatStep` (se ≥ 1; se = 1 passi singoli); intervalli avanzati → passi singoli dall'inizio della lista, l'ultimo accorciato. Senza esercizi: 1 `TIME` = `interval × rounds` |
| ON/OFF | `WorkoutRepeatStep` `rounds` (ripiego 10): per esercizio ON `TIME` `INTERVAL` (testo esercizio) + OFF `TIME` `RECOVERY`; ripieghi `on`/`off` `'1:00'`; senza esercizi un ON + OFF |
| AMRAP | 1 `TIME` = `parseDuration(duration \|\| '10:00')`, `ACTIVE`, testo `'AMRAP · '` + esercizi |
| For Time con `timecap` > 0 | 1 `TIME` = timecap, `ACTIVE`, testo `'For Time · '` + esercizi |
| For Time senza `timecap` | 1 `OPEN`, `ACTIVE`, testo `'For Time · N giri · '` + esercizi |
| Interval | `WorkoutRepeatStep` `rounds` (ripiego 1; se 1 passi singoli): per esercizio `TIME` = `parseDuration(exTime)` se > 0, altrimenti `OPEN`; `INTERVAL` |
| Cash In / Cash Out | per esercizio un `OPEN` `ACTIVE`; con `rounds` > 1 `WorkoutRepeatStep` con un `TIME` `RECOVERY` = `parseDuration(rest)` in coda se > 0, `skipLastRestStep: true` |
| vuoto / sconosciuto | saltato |

Nessun passo → `null`. `skipLastRestStep: false` ovunque tranne i Cash.

- [ ] **Step 1: Write the failing tests** in `hyroxGarmin.test.js`:
  - un `it` per riga della tabella, con `toMatchObject` sui passi (tipo, durata, intensità, `repeatValue`, `description`).
  - **parità di durata**: per WarmUp, Rest, EMOM (anche `rounds:'7'` con esercizi `[{intervals:'2'},{},{}]`), ON/OFF, AMRAP, For Time a time cap, Interval con tutti gli `exTime`, e per gli stessi blocchi **senza parametri**: `secondiTempo(hyroxVersoGarmin(...))` === `durataBlocco(block)` importato da `src/lib/stimaWorkout.js` (`secondiTempo` = helper del test che somma i `TIME` moltiplicando per `repeatValue`).
  - `testoEsercizio`: i cinque esempi dell'Interfaces; nessun risultato contiene `'-'` isolato, `'undefined'` o `'  '`.
  - `description` di 140 caratteri → lunghezza 100 e finisce con `'…'`.
  - `categoriaGarmin`: `{category:'Hyrox'}`→Hyrox, `{blocks:[…]}`→Hyrox, legacy `{warmup:{}}`→Hyrox, `{steps:[]}`→Running, `{category:'Custom'}`, `{isAutonomous:true}`, `{category:'Event'}`, `{isEvent:true}`, `{category:'Gym'}` → `null`.
  - `workoutVersoGarmin`: Hyrox con `{hyrox:false}` → `null`; Corsa con `{hyrox:true}` e `{hyrox:false}` → `toEqual(corsaVersoGarmin(w))`; Hyrox con `{hyrox:true}` → `sport: 'CARDIO_TRAINING'`, `workoutName` = titolo intero.
  - Hyrox con soli blocchi vuoti → `null`.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/hyroxGarmin.test.js` — Expected: FAIL (export mancanti).
- [ ] **Step 3: Implement** in `workoutGarmin.ts` le quattro funzioni e il tipo `sport` allargato; aggiornare il commento in testa (`⚠️ DA VERIFICARE`: sport `CARDIO_TRAINING`, passi `OPEN` nel cardio, limite passi, `skipLastRestStep`). `corsaVersoGarmin` non si tocca.
- [ ] **Step 4: Run** `npx vitest run src/lib/__tests__/hyroxGarmin.test.js src/lib/__tests__/workoutGarmin.test.js` — Expected: PASS (il secondo prova che la Corsa non è cambiata). Rompere apposta l'accorciamento dell'ultima stazione EMOM e un ripiego, vedere fallire, rimettere.
- [ ] **Step 5: Commit** `git add supabase/functions/_shared/workoutGarmin.ts src/lib/__tests__/hyroxGarmin.test.js && git commit -m "Garmin Hyrox: traduzione a cronometro guidato"`

### Task 3: Accensione per gradi in `garmin-training`

**Files:**
- Modify: `supabase/functions/_shared/garminTraining.ts`, `supabase/functions/garmin-training/index.ts`
- Test: `src/lib/__tests__/garminTraining.test.js`

**Interfaces:**
- Consumes: Task 2 (`workoutVersoGarmin`).
- Produces: `hyroxAcceso(athleteId: string, prova: string | undefined, statoRiga: string | null): boolean` in `garminTraining.ts` — vero se `athleteId` è fra gli id di `prova` (separati da virgola, spazi ignorati) **o** `statoRiga === 'tutti'`.

- [ ] **Step 1: Write the failing test** in `garminTraining.test.js`: `hyroxAcceso('a', 'a, b', null)` → true; `('c','a,b',null)` → false; `('c', undefined, 'tutti')` → true; `('c', '', 'admin')` → false; `('c', undefined, null)` → false; `('', ',', null)` → false.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/garminTraining.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** `hyroxAcceso`; in `index.ts`, dentro `sincronizza`, leggere `funzioni_app.stato` con `nome = 'garmin_hyrox'` (`maybeSingle`; errore o riga assente = `null`, mai un'eccezione: la Corsa non deve fermarsi) e sostituire `corsaVersoGarmin(...)` con `workoutVersoGarmin(..., { hyrox: hyroxAcceso(athleteId, Deno.env.get('GARMIN_HYROX_PROVA'), stato) })`. La lettura si fa dopo aver deciso che l'atleta è collegato o ha un invio (dopo l'uscita «Né collegato né mai inviato»), così chi non usa Garmin non paga una query in più.
- [ ] **Step 4: Run** `npx vitest run src/lib/__tests__/garminTraining.test.js src/lib/__tests__/garminServer.test.js` e `deno check supabase/functions/garmin-training/index.ts` (se `deno` c'è; se no annotarlo nel report) — Expected: PASS, nessun errore di tipo.
- [ ] **Step 5: Commit** `git add supabase/functions/_shared/garminTraining.ts supabase/functions/garmin-training/index.ts src/lib/__tests__/garminTraining.test.js && git commit -m "Garmin Hyrox: invio solo agli atleti di prova o con garmin_hyrox acceso"`

### Task 4: Scheda, testi e memoria

**Files:**
- Modify: `src/pages/WorkoutDetail.jsx` (la riga con `isRunning && athleteWorkoutId && <RigaOrologio`), `src/components/FoglioGarmin.jsx`, `docs/memoria/garmin.md`, `BACKLOG.md`
- Test: `src/components/__tests__/FoglioGarmin.test.jsx` (nuovo; impostazione come `FoglioCorsaGarmin.test.jsx`, con `vi.mock('../../useFunzione')`)

**Interfaces:**
- Consumes: `useFunzione(nome)` di `src/useFunzione.js` (`null`/`true`/`false`).

- [ ] **Step 1: Write the failing test**: con `useFunzione('garmin_hyrox')` → `true` e interruttore acceso, il foglio mostra `'Gli allenamenti che ti assegna il coach compaiono nel calendario di Garmin'`; con `false` o `null` mostra il testo di oggi `'Le corse che ti assegna il coach compaiono nel calendario di Garmin'`.
- [ ] **Step 2: Run** `npx vitest run src/components/__tests__/FoglioGarmin.test.jsx` — Expected: FAIL.
- [ ] **Step 3: Implement** il testo in `FoglioGarmin.jsx`; in `WorkoutDetail.jsx` la condizione diventa `(isRunning || category === 'Hyrox') && athleteWorkoutId` (senza riga in `garmin_invii` `RigaOrologio` non mostra niente).
- [ ] **Step 4: Run** `npm test` — Expected: tutto verde (annotare il nuovo totale).
- [ ] **Step 5: Memoria**: in `docs/memoria/garmin.md` una sezione «Fase 3-bis · Hyrox all'orologio» (tabella cosa/dove come la Fase 3, le scelte della spec, i `⚠️ DA VERIFICARE`, e i passi del committente: deploy di `garmin-training`, secret `GARMIN_HYROX_PROVA` = id dell'atleta di prova, prova con un Hyrox che ha un blocco per tipo, poi riga `garmin_hyrox` a `tutti`); in `BACKLOG.md` la voce 3 della sezione Garmin diventa «Hyrox ripreso (10/12/2026, codice scritto, da provare); Gym ancora in pausa»; in `CLAUDE.md` §11, riga Garmin, aggiungere `blocchiHyrox.ts` all'elenco dei file.
- [ ] **Step 6: Commit** `git add src/pages/WorkoutDetail.jsx src/components/FoglioGarmin.jsx src/components/__tests__/FoglioGarmin.test.jsx docs/memoria/garmin.md BACKLOG.md CLAUDE.md && git commit -m "Garmin Hyrox: riga nella scheda, testi e memoria"`
