# La corsa di Garmin come su Garmin Connect — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dai «dettagli dell'attività» di Garmin ricavare sul server un pacchetto compatto (parziali, giri, serie, forma senza coordinate, programma) e mostrarlo nel recap dell'atleta e nel foglio «Vedi la corsa» della scheda workout, dietro l'interruttore `corsa_garmin`.

**Architecture:** Il webhook legge un terzo tipo di Push (`activityDetails`), lo riduce con funzioni pure in `supabase/functions/_shared/` e lo unisce dentro `garmin_attivita.dati.dettagli` (nessuna migrazione). L'app legge `dati.dettagli` con le letture che già fa; la logica di presentazione sta in `src/lib/corsaGarmin.js`, i disegni in SVG a mano in `src/components/corsa/`, il foglio è pigro, le schede del recap vivono nel chunk già pigro di `RecapUI`.

**Tech Stack:** Deno Edge Functions (TypeScript), React 19, Tailwind 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-corsa-garmin-dettagli-design.md`

## Global Constraints

- Schema congelato: nessuna migrazione, nessuna tabella, nessuna policy. Tutto sta in `garmin_attivita.dati` (jsonb). La riga dell'interruttore è un dato, la inserisce il committente.
- Le Edge Function non vedono `src/`: le regole del server stanno in `supabase/functions/_shared/*.ts`, provate da Vitest in `src/lib/__tests__/` importando il `.ts` (come `attivitaGarmin.test.js`).
- **Latitudine e longitudine non arrivano mai al database**: nessuna chiave `lat`, `lon`, `latitude*`, `longitude*` dentro `dettagli`; i primi e gli ultimi **200 m** non compaiono nella forma.
- I campioni grezzi non si salvano mai. `JSON.stringify(dettagli).length` < **25 000** per una corsa di 2 ore.
- Solo le corse: `RUNNING`, `TREADMILL_RUNNING`, `TRAIL_RUNNING`, `TRACK_RUNNING`. Gli altri `activityDetails` si scartano.
- Nessuna cella con uno zero, nessun numero inventato: un dato mancante è `null` e non si mostra; un buco in una serie interrompe la linea.
- Interruttore `funzioni_app.nome = 'corsa_garmin'`, letto con `useFunzione('corsa_garmin')`. Spento (o assente) = nessuna scheda nel recap, nessun «Vedi la corsa». Il server salva comunque.
- Nessuna libreria nuova. Grafici SVG a mano. `index` non deve crescere (CLAUDE.md §2: ≈616 KB, limite 620); `FoglioCorsaGarmin` è un `lazy()`.
- La fonte «Garmin [modello]» (`fonteGarmin`) sta attaccata ai dati in ogni vista nuova.
- Colore della corsa: `RUNNING` di `src/lib/colori.js` (`#0094C6`); niente esadecimali nuovi nei componenti.
- Tolleranza del confronto programma ↔ giro: **±5 s/km** oltre i limiti del passo chiesto.
- Interfaccia e commenti in italiano; i numeri di riga non si citano, si nominano le funzioni.
- Ogni test nuovo si vede fallire prima di vederlo passare (CLAUDE.md §9).

## Review Focus

1. **Riepilogo rimandato dopo i dettagli** (doppio Push, Summary Resender): i `dettagli` devono restare. → test di `unisciDati` (Task 4) e `salva` che unisce invece di sostituire.
2. **Corsa con soste** (semaforo, orologio in pausa: velocità 0 o assente): il passo diventa `null`, non un picco a 50:00/km, e il parziale non conta il tempo fermo se `timerDurationInSeconds` lo esclude. → test in Task 2.
3. **Tapis roulant, corsa senza GPS, corsa sotto i 600 m**: niente `forma`, tutto il resto sì; le viste saltano la forma senza lasciare un riquadro vuoto. → test in Task 2 e Task 5.
4. **Workout mandato all'orologio ma con un giro manuale in più** (o cambiato dopo l'invio): niente `programma`, solo i giri. → test in Task 3 e Task 4 (`programmaPerGiri`).
5. **Dettagli che arrivano prima del riepilogo** di una corsa che completa un workout: una riga sola, un solo completamento. → test di `idRiepilogo` / `riepilogoDaDettagli` (Task 1).

---

### Task 1: Leggere il Push `activityDetails`

**Files:**
- Create: `supabase/functions/_shared/dettagliGarmin.ts`
- Modify: `supabase/functions/_shared/attivitaGarmin.ts` (esportare la lettura di una voce; campi nuovi del riepilogo)
- Create: `src/lib/__tests__/fixtures/garminDettagli.json` (INVENTATO: 2 voci, una corsa di 3,2 km con GPS, soste e 4 giri; una `CYCLING`)
- Test: `src/lib/__tests__/dettagliGarmin.test.js`, `src/lib/__tests__/attivitaGarmin.test.js`

**Interfaces:**
- Produces:
  - `export function leggiVoce(v: unknown): AttivitaGarmin | null` (oggi privata in `attivitaGarmin.ts`: solo `export`).
  - `CAMPI_DATI` aggiunge: `['activity_id','activityId']` (come stringa, via `testo`), `['cadenza_media','averageRunCadenceInStepsPerMinute']`, `['cadenza_max','maxRunCadenceInStepsPerMinute']`, `['velocita_max_ms','maxSpeedInMetersPerSecond']`, `['passi','steps']`.
  - `export const CORSA_GARMIN: Set<string>` (i quattro tipi di corsa).
  - `export type Campione = { t: number; d: number | null; v: number | null; fc: number | null; alt: number | null; cad: number | null; lat: number | null; lon: number | null; timer: number | null }` (t = `startTimeInSeconds`, d = `totalDistanceInMeters`, v = `speedMetersPerSecond`, cad = `stepsPerMinute`, timer = `timerDurationInSeconds`).
  - `export type DettagliGrezzi = { riepilogo: AttivitaGarmin; campioni: Campione[]; giri: number[] /* startTimeInSeconds */ }`
  - `export function idRiepilogo(voce: Record<string, unknown>): string | null` — `summary.summaryId` se c'è, altrimenti `summaryId` senza il suffisso `-detail`.
  - `export function leggiDettagli(corpo: unknown): DettagliGrezzi[]` — solo dalla chiave `activityDetails`; voci malformate o non di corsa scartate senza lanciare. `riepilogo` = `leggiVoce({ ...voce.summary, userId: voce.userId, summaryId: idRiepilogo(voce), activityId: voce.activityId })`.

- [ ] **Step 1: Test che falliscono**

```js
describe('leggiDettagli', () => {
  it('prende solo le corse', () => {
    const v = leggiDettagli(fixture)
    expect(v).toHaveLength(1)
    expect(v[0].riepilogo.tipo).toBe('RUNNING')
  })
  it('il garmin_id è quello del riepilogo, senza «-detail»', () => {
    expect(idRiepilogo({ summaryId: '123-detail' })).toBe('123')
    expect(idRiepilogo({ summaryId: '123-detail', summary: { summaryId: '999' } })).toBe('999')
    expect(leggiDettagli(fixture)[0].riepilogo.garmin_id).toBe(fixture.activityDetails[0].summaryId.replace(/-detail$/, ''))
  })
  it('campioni e giri', () => {
    const [c] = leggiDettagli(fixture)
    expect(c.campioni.length).toBe(fixture.activityDetails[0].samples.length)
    expect(c.giri).toEqual(fixture.activityDetails[0].laps.map(l => l.startTimeInSeconds))
  })
  it('corpi sbagliati → []', () => {
    expect(leggiDettagli(null)).toEqual([])
    expect(leggiDettagli({ activities: [] })).toEqual([])
    expect(leggiDettagli({ activityDetails: [{}] })).toEqual([])
  })
})
// in attivitaGarmin.test.js
it('il riepilogo salva activity_id e cadenza', () => {
  const a = leggiVoce({ ...base, activityId: 42, averageRunCadenceInStepsPerMinute: 172 })
  expect(a.dati.activity_id).toBe('42'); expect(a.dati.cadenza_media).toBe(172)
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/dettagliGarmin.test.js src/lib/__tests__/attivitaGarmin.test.js` → FAIL (modulo/export mancanti).
- [ ] **Step 3:** Implementare quanto in *Interfaces*. In testa al file la nota «⚠️ DA VERIFICARE al primo Push vero: nomi dei campi di `samples`/`laps` e suffisso `-detail`» con il rimando allo Swagger (`docs/memoria/garmin.md`, «Fase 1 · formato verificato»).
- [ ] **Step 4:** Stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add supabase/functions/_shared/dettagliGarmin.ts supabase/functions/_shared/attivitaGarmin.ts src/lib/__tests__/fixtures/garminDettagli.json src/lib/__tests__/dettagliGarmin.test.js src/lib/__tests__/attivitaGarmin.test.js` · «Garmin: si leggono i dettagli delle corse».

### Task 2: Il pacchetto compatto (parziali, giri, serie, forma)

**Files:**
- Create: `supabase/functions/_shared/compattaCorsa.ts`
- Test: `src/lib/__tests__/compattaCorsa.test.js` (con un generatore di campioni INVENTATI nel test: corsa di 2 h a 1 Hz, giro attorno a un punto, una sosta di 60 s a velocità 0)

**Interfaces:**
- Consumes: `Campione` (Task 1).
- Produces:
  - `export const ZONA_PRIVACY_M = 200`, `export const PUNTI_FORMA = 300`, `export const PUNTI_SERIE = 200`, `export const VERSIONE_DETTAGLI = 1`.
  - `export type Parziale = { km: number /* 1,2,…; l'ultimo spezzone ha il decimale, es. 3.2 */; tempo_s: number; passo_s: number | null; fc: number | null; salita_m: number | null; discesa_m: number | null; cadenza: number | null }`
  - `export type Giro = { n: number; distanza_m: number | null; tempo_s: number; passo_s: number | null; fc: number | null }`
  - `export type Serie = { km: number[]; passo_s: (number|null)[]; fc: (number|null)[]; alt: (number|null)[] }`
  - `export type Forma = { punti: [number, number, number][] /* x, y in 0–1 a 3 decimali; fascia di passo 0 (lento) – 4 (veloce) */ }`
  - `export type DettagliCorsa = { versione: 1; parziali: Parziale[]; giri: Giro[]; serie: Serie | null; forma: Forma | null; programma?: PassoProgramma[] }` (`PassoProgramma` dal Task 3)
  - `export function compattaCorsa(campioni: Campione[], giri: number[], opz?: { tapis?: boolean }): DettagliCorsa`

Regole che test e firma non fissano da soli:
- Passo = `1000 / v` arrotondato al secondo; `v` nulla o < 0,5 m/s → `null`.
- Tempo di un parziale/giro: differenza di `timer` se presente (esclude le pause dell'orologio), altrimenti di `t`. Confine del km per interpolazione lineare su `d`. Ultimo spezzone solo se ≥ 100 m.
- Serie ricampionata sulla distanza, ≤ `PUNTI_SERIE` punti, media dei campioni nella finestra; finestra senza valori → `null`.
- Forma: solo campioni con `lat`/`lon`; scartati quelli con `d` < `ZONA_PRIVACY_M` o > `d_finale - ZONA_PRIVACY_M`; se il tratto rimasto è < 200 m, o `opz.tapis`, → `null`. Proiezione equirettangolare in metri attorno al centro, Douglas-Peucker con tolleranza crescente finché ≤ `PUNTI_FORMA`, normalizzazione nel quadrato 0–1 **mantenendo le proporzioni** (il lato lungo va da 0 a 1, l'altro centrato), arrotondamento a 3 decimali. Fascia di passo per quintili dei passi non nulli della corsa.

- [ ] **Step 1: Test che falliscono**

```js
it('parziali al km: 3 interi + lo spezzone da 0,2', () => {
  const p = compattaCorsa(corsa(3200), []).parziali
  expect(p.map(x => x.km)).toEqual([1, 2, 3, 3.2])
})
it('lo spezzone sotto i 100 m non c\'è', () => {
  expect(compattaCorsa(corsa(3050), []).parziali.map(x => x.km)).toEqual([1, 2, 3])
})
it('la sosta a velocità 0 è un buco, non un picco', () => {
  const s = compattaCorsa(conSosta(), []).serie
  expect(s.passo_s.some(x => x === null)).toBe(true)
  expect(Math.max(...s.passo_s.filter(x => x != null))).toBeLessThan(600)
})
it('il tempo del parziale esclude la pausa dell\'orologio (timer)', () => { /* tempo_s == differenza di timer */ })
it('giri dai laps', () => {
  const g = compattaCorsa(corsa(3200), [t0, t0 + 300, t0 + 600, t0 + 900]).giri
  expect(g).toHaveLength(4); expect(g[0].n).toBe(1)
})
it('privacy: nessuna coordinata e niente entro 200 m da inizio e fine', () => {
  const c = compattaCorsa(giroAttorno(5000), [])
  expect(JSON.stringify(c)).not.toMatch(/lat|lon/i)
  c.forma.punti.forEach(([x, y]) => { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1) })
  // il primo punto della forma corrisponde a un campione con d >= 200
})
it('tapis, senza GPS o sotto i 600 m → forma null, il resto c\'è', () => {
  expect(compattaCorsa(corsa(3200), [], { tapis: true }).forma).toBeNull()
  expect(compattaCorsa(senzaGps(3200), []).forma).toBeNull()
  expect(compattaCorsa(giroAttorno(550), []).forma).toBeNull()
  expect(compattaCorsa(senzaGps(3200), []).parziali.length).toBe(4)
})
it('≤ 300 punti di forma, ≤ 200 di serie, < 25 000 caratteri per 2 ore', () => {
  const c = compattaCorsa(dueOre(), [])
  expect(c.forma.punti.length).toBeLessThanOrEqual(300)
  expect(c.serie.km.length).toBeLessThanOrEqual(200)
  expect(JSON.stringify(c).length).toBeLessThan(25000)
})
it('nessun campione → parziali e giri vuoti, serie e forma null', () => {
  expect(compattaCorsa([], [])).toEqual({ versione: 1, parziali: [], giri: [], serie: null, forma: null })
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/compattaCorsa.test.js` → FAIL.
- [ ] **Step 3:** Implementare `compattaCorsa` con le regole sopra (pura, nessun import Deno).
- [ ] **Step 4:** Stesso comando → PASS. Rompere apposta il taglio dei 200 m e vedere fallire il test della privacy, poi rimetterlo.
- [ ] **Step 5: Commit** — `git add supabase/functions/_shared/compattaCorsa.ts src/lib/__tests__/compattaCorsa.test.js` · «Garmin: la corsa ridotta a parziali, giri, serie e forma senza coordinate».

### Task 3: Il programma che l'orologio ha eseguito

**Files:**
- Create: `supabase/functions/_shared/programmaCorsa.ts`
- Test: `src/lib/__tests__/programmaCorsa.test.js`

**Interfaces:**
- Consumes: `GarminWorkout`, `GarminStep`, `corsaVersoGarmin` (da `_shared/workoutGarmin.ts`).
- Produces:
  - `export type PassoProgramma = { tipo: 'riscaldamento' | 'corsa' | 'recupero' | 'defaticamento'; obiettivo: 'passo' | 'zona' | 'libero'; lento_s?: number; veloce_s?: number /* s/km */; zona?: number }`
  - `export function programmaDaGarmin(w: GarminWorkout): PassoProgramma[]` — un elemento per **ogni** passo che l'orologio eseguirà: le ripetute espanse `repeatValue` volte (con `skipLastRestStep: false`, come le manda oggi `corsaVersoGarmin`). `WARMUP`→riscaldamento, `ACTIVE`/`INTERVAL`→corsa, `RECOVERY`→recupero, `COOLDOWN`→defaticamento. `PACE`: `lento_s = round(1000/targetValueLow)`, `veloce_s = round(1000/targetValueHigh)`; `HEART_RATE`: `zona = targetValue`; `OPEN`: `libero`.
  - `export function programmaPerGiri(programma: PassoProgramma[], giri: number): PassoProgramma[] | null` — il programma se ha esattamente `giri` elementi, altrimenti `null`.

- [ ] **Step 1: Test che falliscono**

```js
it('warmup + 3×(400 m + 1′ rec) + cooldown → 8 passi', () => {
  const w = corsaVersoGarmin({ title: 'x', sections: { category: 'Running', steps: [
    { type: 'warmup', duration: '10 min', paceMin: 'Z2' },
    { type: 'repeat', rounds: '3', runDuration: '400m', runPaceMin: '4:00', runPaceMax: '4:10', recDuration: '1 min', recPaceMin: 'Libero' },
    { type: 'cooldown', duration: '5 min' } ] } })
  const p = programmaDaGarmin(w)
  expect(p.map(x => x.tipo)).toEqual(['riscaldamento','corsa','recupero','corsa','recupero','corsa','recupero','defaticamento'])
  expect(p[0]).toMatchObject({ obiettivo: 'zona', zona: 2 })
  expect(p[1]).toMatchObject({ obiettivo: 'passo', veloce_s: 240, lento_s: 250 })
  expect(p[2].obiettivo).toBe('libero')
})
it('programmaPerGiri: 8 passi e 9 giri → null', () => {
  expect(programmaPerGiri(Array(8).fill({}), 9)).toBeNull()
  expect(programmaPerGiri(Array(8).fill({}), 8)).toHaveLength(8)
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/programmaCorsa.test.js` → FAIL.
- [ ] **Step 3:** Implementare.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** — `git add supabase/functions/_shared/programmaCorsa.ts src/lib/__tests__/programmaCorsa.test.js` · «Garmin: il programma della corsa passo per passo, come l'orologio lo esegue».

### Task 4: Il webhook salva i dettagli (e il riepilogo non li cancella)

**Files:**
- Create: `supabase/functions/garmin-webhook/dettagli.ts`
- Modify: `supabase/functions/garmin-webhook/attivita.ts` (`salva` unisce `dati`; `gestisci` esportata), `supabase/functions/garmin-webhook/index.ts` (smista `leggiDettagli`), `supabase/functions/_shared/garminRegole.ts` (`TipoBackfill` + `'activityDetails'`), `supabase/functions/garmin-auth/index.ts` (backfill al collegamento e in `sincronizza`)
- Create: `supabase/functions/_shared/unisciDati.ts`
- Test: `src/lib/__tests__/unisciDati.test.js`

**Interfaces:**
- Consumes: `leggiDettagli`, `DettagliGrezzi`, `CORSA_GARMIN` (Task 1); `compattaCorsa` (Task 2); `programmaDaGarmin`, `programmaPerGiri` (Task 3); `corsaVersoGarmin`; `firmaWorkout` (`_shared/garminTraining.ts`).
- Produces:
  - `export function unisciDati(vecchi: Record<string, unknown> | null, nuovi: Record<string, unknown>): Record<string, unknown>` — `{ ...vecchi, ...nuovi }`; se `nuovi` non ha `dettagli`, quelli vecchi restano.
  - `export async function gestisci(admin, a: AttivitaGarmin)` (già esistente, ora esportata).
  - `export async function gestisciDettagli(admin, voci: DettagliGrezzi[]): Promise<void>` — non lancia; un log finale con soli conteggi.

Flusso di `gestisciDettagli`, per voce:
1. Collegamento dell'utente Garmin (`collegamentoDi`, da esportare): sconosciuto o non `attivo` → saltata.
2. Riga con `garmin_id = riepilogo.garmin_id` e `athlete_id` del collegamento; se manca → `await gestisci(admin, riepilogo)` (stesso percorso del riepilogo: completamento, libero o voce grigia), poi rilettura.
3. `dettagli = compattaCorsa(campioni, giri, { tapis: tipo === 'TREADMILL_RUNNING' })`.
4. Se la riga ha `athlete_workout_id`: leggere `garmin_invii` (`stato, firma`) di quell'assegnazione e il workout (`title, sections`); se `stato === 'inviato'` e `firma === await firmaWorkout(corsaVersoGarmin(workout))`, `dettagli.programma = programmaPerGiri(programmaDaGarmin(...), dettagli.giri.length)` (omesso se `null`).
5. Update di `dati = unisciDati(riga.dati, { dettagli })`, filtrato per `garmin_id` **e** `athlete_id`.

`salva` di `attivita.ts`: prima dell'update legge `dati` della riga e scrive `unisciDati(vecchi, a.dati)`. Commento con la corsa nota: due Push simultanei possono ancora perdere l'uno l'altro (lettura-modifica-scrittura senza `jsonb ||`, che vorrebbe una RPC = migrazione); rimedio: il backfill `activityDetails` di `sincronizza` li rimanda.

- [ ] **Step 1: Test che falliscono**

```js
it('il riepilogo rimandato non cancella i dettagli', () => {
  const d = { versione: 1, parziali: [] }
  expect(unisciDati({ fc_media: 150, dettagli: d }, { fc_media: 152 })).toEqual({ fc_media: 152, dettagli: d })
})
it('i dettagli si aggiungono al riepilogo', () => {
  expect(unisciDati({ fc_media: 150 }, { dettagli: { versione: 1 } })).toEqual({ fc_media: 150, dettagli: { versione: 1 } })
})
it('nessun dato vecchio', () => { expect(unisciDati(null, { a: 1 })).toEqual({ a: 1 }) })
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/unisciDati.test.js` → FAIL.
- [ ] **Step 3:** Implementare `unisciDati`, poi `dettagli.ts`, le modifiche a `salva`/`index.ts`/`garmin-auth` come descritto. In `index.ts`: `const dettagli = leggiDettagli(corpo)` accanto a `leggiAttivita`, e `if (dettagli.length) await gestisciDettagli(admin, dettagli)` **dopo** `gestisciAttivita` nello stesso lavoro in sottofondo.
- [ ] **Step 4:** `npx vitest run src/lib/__tests__/` (tutti i test Garmin) → PASS; `deno check supabase/functions/garmin-webhook/index.ts supabase/functions/garmin-auth/index.ts` se `deno` c'è, altrimenti segnalarlo nel commit.
- [ ] **Step 5: Commit** — i file elencati · «Garmin: il webhook salva i dettagli della corsa senza perderli al riepilogo successivo».

### Task 5: La logica di presentazione nell'app

**Files:**
- Create: `src/lib/corsaGarmin.js`
- Test: `src/lib/__tests__/corsaGarmin.test.js`

**Interfaces:**
- Produces:
  - `export const FUNZIONE_CORSA = 'corsa_garmin'`
  - `export const TOLLERANZA_S = 5`
  - `export function dettagliCorsa(attivita): object | null` — `attivita.dati.dettagli` se `versione === 1` e il tipo è una corsa (`CORSA` di `attivitaGarmin.js`), altrimenti `null`.
  - `export function numeriCorsa(attivita): { chiave, valore, unita, etichetta }[]` — al massimo quattro, nell'ordine distanza (`km`), passo medio (`/km`), FC media (`bpm`), cadenza media (`spm`), saltando quelli mancanti o ≤ 0.
  - `export function righeParziali(dettagli): { km: string, passo: string, fc: string|null, dislivello: string|null, piuVeloce: boolean }[]` — `km` «1», «2», «0,2» per lo spezzone; `piuVeloce` sul parziale intero col passo minore (mai sullo spezzone).
  - `export function confrontoGiri(dettagli): { n, tipo, chiesto: string|null, fatto: string, esito: 'dentro'|'fuori'|null }[] | null` — `null` senza `programma`. `esito` solo per `obiettivo === 'passo'`: dentro se `veloce_s - 5 ≤ passo_s ≤ lento_s + 5`. `chiesto`: «4:00–4:10 /km», «Z2», «Libero».
  - `export function tracciaForma(forma, lato): { d: string, fascia: number }[]` — segmenti SVG `M x y L …` raggruppati per fascia consecutiva, in un quadrato di `lato` px con 8 px di margine.
  - `export function formattaPasso(s: number|null): string|null` — «5:07».

- [ ] **Step 1: Test che falliscono** — uno per funzione, con le stringhe esatte sopra; più:

```js
it('senza dettagli o di versione ignota → null', () => {
  expect(dettagliCorsa({ tipo: 'RUNNING', dati: {} })).toBeNull()
  expect(dettagliCorsa({ tipo: 'RUNNING', dati: { dettagli: { versione: 2 } } })).toBeNull()
  expect(dettagliCorsa({ tipo: 'CYCLING', dati: { dettagli: { versione: 1 } } })).toBeNull()
})
it('numeriCorsa salta la cadenza che manca e non mostra zeri', () => {
  const n = numeriCorsa({ tipo: 'RUNNING', distanza_m: 8400, dati: { velocita_media_ms: 3.11, fc_media: 0 } })
  expect(n.map(x => x.chiave)).toEqual(['distanza', 'passo'])
})
it('confronto: 4:13 con chiesto 4:00–4:10 è dentro (±5), 4:16 è fuori, Z2 senza esito', () => { /* … */ })
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/corsaGarmin.test.js` → FAIL.
- [ ] **Step 3:** Implementare (riusare `passo`/`chilometri` di `attivitaGarmin.js` se già esportati, altrimenti esportarli lì).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** — «Corsa Garmin: numeri, parziali, confronto e forma per l'interfaccia».

### Task 6: I disegni e il foglio «Vedi la corsa»

**Files:**
- Create: `src/components/corsa/FormaPercorso.jsx`, `src/components/corsa/GraficoCorsa.jsx`, `src/components/corsa/TabellaParziali.jsx`, `src/components/corsa/TabellaGiri.jsx`, `src/components/FoglioCorsaGarmin.jsx`
- Modify: `src/components/CardDaGarmin.jsx` (prop `onVediCorsa`), `src/components/FoglioAttivitaGarmin.jsx` (stessa voce), `src/pages/WorkoutDetail.jsx` e la pagina che monta `FoglioAttivitaGarmin` (stato del foglio, `lazy()`, `useFunzione(FUNZIONE_CORSA)`)
- Test: `src/components/__tests__/FoglioCorsaGarmin.test.jsx`, `src/components/__tests__/CardDaGarmin.test.jsx` (crearlo se non c'è)

**Interfaces:**
- Consumes: tutto il Task 5; `useBottomSheet`; `fonteGarmin`, `nomeTipoAttivita`.
- Produces:
  - `<FormaPercorso forma lato />` — SVG, fasce dal `RUNNING` velato (lento, `conVelo(RUNNING, .35)`) al bianco (veloce); un pallino all'inizio e un quadratino alla fine; `role="img"` con `aria-label` «Forma del percorso». Con `forma` nulla → `null`.
  - `<GraficoCorsa serie mostra={['passo','fc','alt']} />` — SVG a mano come `grafici/Linea.jsx`: passo con l'asse **rovesciato** (più veloce = più in alto), FC in grigio sovrapposta, altitudine come area sotto; `null` interrompe la linea; asse x in km.
  - `<TabellaParziali dettagli />`, `<TabellaGiri dettagli />` — la seconda mostra la colonna «Chiesto» e il pallino verde/arancione solo se `confrontoGiri` non è `null`.
  - `<FoglioCorsaGarmin attivita onChiudi />` — bottom sheet: titolo `nomeTipoAttivita`, sottotitolo `fonteGarmin`, poi in quest'ordine: «Programma e realtà» (se c'è), forma, numeri, grafico, parziali, giri (se > 1 e non già mostrati nel confronto). X con `aria-label="Chiudi"` (tasto indietro Android).
  - `CardDaGarmin({ attivita, onNonEraQuesto, inCorso, onVediCorsa })` — bottone «Vedi la corsa» solo se `onVediCorsa`.

- [ ] **Step 1: Test che falliscono**

```jsx
it('il foglio mostra forma, parziali e la fonte Garmin', () => { /* render con attività INVENTATA con dettagli: getByLabelText('Forma del percorso'), getByText('Garmin Forerunner 265'), 4 righe di parziali */ })
it('tapis roulant: niente forma, nessun riquadro vuoto', () => { /* queryByLabelText('Forma del percorso') === null */ })
it('con programma: colonna «Chiesto» ed esiti', () => { /* getByText('4:00–4:10 /km') */ })
it('la card senza onVediCorsa non ha il bottone', () => { /* queryByText('Vedi la corsa') === null */ })
```

- [ ] **Step 2:** `npx vitest run src/components/__tests__/FoglioCorsaGarmin.test.jsx src/components/__tests__/CardDaGarmin.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare i componenti. In `WorkoutDetail`: `const corsaAccesa = useFunzione(FUNZIONE_CORSA)`; `onVediCorsa` passato solo se `corsaAccesa && dettagliCorsa(attivitaGarmin)`; `FoglioCorsaGarmin` con `lazy()` e `Suspense fallback={null}`. Stesso schema dove si monta `FoglioAttivitaGarmin`.
- [ ] **Step 4:** → PASS; poi `npm test` intero → nessuna regressione.
- [ ] **Step 5: Commit** — «Scheda workout: “Vedi la corsa” con forma, grafici, parziali e programma».

### Task 7: Le due schede del recap

**Files:**
- Modify: `src/lib/recapAllenamento.js` (`costruisciRecap`), `src/components/RecapUI.jsx` (`SchedaCorsa`, `SchedaKm`, voci in `SCHEDE`), `src/pages/WorkoutDetail.jsx` (`apriRecap` passa `corsaGarmin`)
- Test: il file di test esistente di `recapAllenamento` (`src/lib/__tests__/recapAllenamento.test.js`), `src/components/__tests__/RecapCorsa.test.jsx`

**Interfaces:**
- Consumes: `dettagliCorsa`, `numeriCorsa`, `righeParziali` (Task 5); `FormaPercorso`, `GraficoCorsa`, `TabellaParziali` (Task 6).
- Produces:
  - `aw.corsaGarmin`: `{ attivita } | null` — `apriRecap` lo mette solo se `corsaAccesa && dettagliCorsa(attivitaGarmin)`.
  - In `costruisciRecap`, subito dopo `fatto` e **prima** di `gradimento`: `{ tipo: 'corsa', attivita }` se `aw.corsaGarmin`; poi `{ tipo: 'kmPerKm', attivita }` se i parziali interi sono ≥ 2.
  - `SchedaCorsa`: `Testata` occhiello «La tua corsa», forma (se c'è), i numeri di `numeriCorsa` con `Cella`, `GraficoCorsa mostra={['passo','fc']}`, la riga «Misurata da {fonteGarmin}».
  - `SchedaKm`: `Testata` «Km per km», `TabellaParziali` (il più veloce evidenziato col colore della corsia).

- [ ] **Step 1: Test che falliscono**

```js
it('con la corsa di Garmin: fatto, corsa, kmPerKm, gradimento…', () => {
  const r = costruisciRecap({ aw: { ...awCorsa, corsaGarmin: { attivita: conDettagli } } })
  expect(r.slide.slice(0, 4).map(s => s.tipo)).toEqual(['fatto', 'corsa', 'kmPerKm', 'gradimento'])
})
it('un solo km intero: niente kmPerKm', () => { /* … */ })
it('senza corsaGarmin il recap è quello di prima', () => {
  expect(costruisciRecap({ aw: awCorsa }).slide.map(s => s.tipo)).not.toContain('corsa')
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/recapAllenamento.test.js src/components/__tests__/RecapCorsa.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare. Tempo di avanzamento automatico: le due schede nuove hanno un grafico o una tabella da leggere — dar loro almeno il tempo della scheda più lunga di oggi (vedi la logica di avanzamento in `RecapUI`), e scriverne il perché in un commento.
- [ ] **Step 4:** → PASS; `npm test` intero.
- [ ] **Step 5: Commit** — «Recap: “La tua corsa” e “Km per km” dai dati dell'orologio».

### Task 8: Ambiente di prova, policy, pesi e memoria

**Files:**
- Modify: `src/demoSemi.js` (dettagli INVENTATI su `ga-1`; una Corsa a ripetute di Sara con `garmin_invii` coerente e `programma`; `funzioni_app` + `'corsa_garmin'`), `public/privacy-policy.html`, `docs/memoria/garmin.md` (sezione nuova «La corsa nel dettaglio (01/12/2026)»), `CLAUDE.md` §11 (i file nuovi nella riga di `garmin.md`), `BACKLOG.md`
- Test: `src/__tests__/demoGarmin.test.jsx` (la demo mostra «Vedi la corsa» e la scheda «La tua corsa»)

- [ ] **Step 1:** Test della demo che fallisce → `npx vitest run src/__tests__/demoGarmin.test.jsx` FAIL.
- [ ] **Step 2:** Semi in `demoSemi.js`, costruiti con `compattaCorsa` su campioni generati (nessun numero scritto a mano che non torni con la funzione). → PASS.
- [ ] **Step 3: Policy** — in `public/privacy-policy.html` sostituire nella voce «Attività» (IT) la frase «Non riceviamo le tracce GPS dei percorsi.» con:
  «Delle corse riceviamo anche la traccia GPS, ma non la salviamo: ne ricaviamo solo la forma del giro, senza coordinate e senza il primo e l'ultimo tratto di 200 metri, per disegnarla nell'app.»
  e nella voce inglese «— no GPS tracks» con:
  «— for runs we also receive the GPS track but do not store it: we keep only the shape of the route, without coordinates and without the first and last 200 metres, to draw it in the app».
  Aggiornare la data di ultima modifica della policy. ⚠️ Il testo lo approva il committente prima di `app:main`.
- [ ] **Step 4: Pesi** — `npm run build`; annotare in `garmin.md` i KB di `index`, `WorkoutDetail`, del chunk di `RecapUI` e di `FoglioCorsaGarmin`. `index` deve restare ≈616 KB (sotto 620). Se sale, qualcosa di nuovo è importato non pigro: correggere prima del commit.
- [ ] **Step 5: Memoria** — in `garmin.md`: cosa c'è e dove, le decisioni dello spec, la corsa nota di `unisciDati`, i ⚠️ DA VERIFICARE (campi di `samples`/`laps`, suffisso `-detail`, limite del backfill `activityDetails`, tempo fra i due Push), e i **passi del committente**:
  1. approvare il testo della policy e pubblicarlo (`git push origin app:main`, solo su sua richiesta);
  2. `supabase functions deploy garmin-webhook --no-verify-jwt` e `supabase functions deploy garmin-auth --no-verify-jwt`;
  3. `insert into funzioni_app (nome, stato) values ('corsa_garmin', 'admin') on conflict (nome) do nothing;` (dato, non migrazione);
  4. portale Garmin, *Endpoint Configuration*: «ACTIVITY - Activity Details» con lo stesso indirizzo del webhook;
  5. corsa vera; `select garmin_id, length(dati::text), dati->'dettagli'->'parziali' from garmin_attivita order by ricevuto_at desc limit 3;` e i log (tempo fra riepilogo e dettagli);
  6. `update funzioni_app set stato = 'tutti' where nome = 'corsa_garmin';`
  7. valutare etichetta privacy di App Store Connect e dichiarazione Garmin.
- [ ] **Step 6:** `npm test` e `npx eslint src` (nessun problema nuovo nei file toccati).
- [ ] **Step 7: Commit** — i file elencati · «Corsa Garmin: demo, policy, pesi e memoria».
