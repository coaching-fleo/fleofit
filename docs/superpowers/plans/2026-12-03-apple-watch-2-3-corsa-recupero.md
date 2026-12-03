# Apple Watch · Tappe 2 (corsa nel dettaglio) e 3 (recupero) — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** le corse dell'Apple Watch hanno «Vedi la corsa» (parziali, grafico, forma del percorso) come quelle Garmin, e sonno, HRV e battito a riposo dell'Watch entrano nel Recupero della scheda atleta e in «Da guardare».

**Architecture:** il plugin `SaluteAllenamenti` impara due letture: `leggiCorsa(uuid)` (le serie grezze di UNA corsa) e `leggiGiornate(da)` (i totali per giorno). Il plugin resta stupido: manda serie separate; **l'unione in `Campione[]` la fa il server in TS puro** (`_shared/corsaApple.ts`), così si prova con Vitest, e poi passa per lo **stesso** `compattaCorsa` di Garmin. Tutto viaggia nella stessa Edge Function `apple-attivita` (corpo con `allenamenti`, `corsa` o `giornate`): nessuna funzione nuova da pubblicare. L'app legge `apple_giornate` accanto a `garmin_giornate` e le **fonde in un posto solo** (`unisciGiornate` in `recuperoGarmin.js`), così tutti i consumatori del recupero restano com'erano.

**Tech Stack:** Swift + HealthKit (plugin Capacitor 8 dell'app), Deno Edge Functions, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-apple-watch-design.md` (§5.2, §5.6, §5.7). Memoria: `docs/memoria/apple-watch.md`.

> ⚠️ **Scarto dalla memoria**: le tappe 2 e 3 si dovevano pianificare dopo la prova sul telefono della 1.
> Il committente ha chiesto di procedere il 03/12/2026. La prova della tappa 1 resta da fare, e
> ora copre anche queste due.

## Global Constraints

- 🔒 **Nessuna migrazione nuova.** `apple_giornate` c'è già in `supabase/schema/apple_watch_2026-12-03.sql`; i dettagli della corsa stanno in `apple_attivita.dati.dettagli` (jsonb). Nessun SQL da scrivere.
- HealthKit **solo lettura** (`toShare: nil`). Tipi nuovi ammessi, e solo questi: `HKSeriesType.workoutRoute()`, `stepCount`, `runningSpeed`, `restingHeartRate`, `heartRateVariabilitySDNN`, `appleExerciseTime`, `sleepAnalysis`. Mai peso, composizione corporea, ciclo, alimentazione.
- 🔒 **Coordinate e campioni grezzi passano dal server ma non si salvano mai**: in `dati.dettagli` solo l'uscita di `compattaCorsa` (`versione: 1`, forma normalizzata senza i primi e gli ultimi `ZONA_PRIVACY_M = 200` m).
- Apple non ha i giri del tasto lap: `compattaCorsa(campioni, [], { tapis })` → `giri: []`; «Giri» e «Programma e realtà» restano vuoti (le schermate li saltano già).
- Corse = i tipi di `CORSA_GARMIN` (`RUNNING`, `TREADMILL_RUNNING`, …). `tapis` = `tipo === 'TREADMILL_RUNNING'`.
- Recupero, stesso giorno con dati da tutte e due: **vince Garmin**, metrica per metrica (Garmin se ha il valore, se no Apple).
- 🔴 HRV: Apple (SDNN) e Garmin (RMSSD) non si mescolano. Per ogni atleta si tiene l'HRV **della sola fonte dell'ultimo giorno che ha un HRV**; quella dell'altra fonte si toglie. Sonno e FC a riposo si mescolano.
- Body Battery e stress: Apple non li ha, restano assenti (mai zero).
- Il giorno del sonno è quello del **risveglio** (come Garmin).
- Limiti del server: corpo ≤ 1 MB (`MASSIMO_BYTE`), una corsa ≤ `MASSIMO_PUNTI = 15000` punti per serie, giornate ≤ `MASSIMO_GIORNATE = 31` per chiamata, giorni in `[adesso − 40 g, adesso + 1 g]`.
- Consenso: `VERSIONE_CONSENSO_APPLE` passa da 1 a **2** (dati nuovi = consenso nuovo, e il ricollegamento rimostra il permesso di Salute per i tipi nuovi).
- 🔒 Nei log della Edge Function solo id e conteggi. Ogni chiamata al plugin con `.catch`; su web e Android niente.
- Chiave locale nuova: `pushfit_apple_giornate_<uid>` (l'ultimo giorno mandato, `yyyy-MM-dd`), solo con `leggiJson`/`scriviJson`; va aggiunta al §8 di `CLAUDE.md`.
- Italiano per interfaccia e commenti; nessun colore nuovo.

## Review Focus

1. **Corsa sul tapis roulant** (nessun percorso, nessuna velocità dal GPS): parziali e grafico del passo devono uscire dalla sola distanza; forma `null`. → test in Task 1 (`campioniDaApple` senza percorso).
2. **Corsa con pausa** (l'atleta ferma l'Watch al semaforo per 3′): i parziali contano il tempo in movimento, non quello col semaforo. → test in Task 1 (`timer` che salta la pausa).
3. **Invio dei dettagli fallito**: la corsa deve riproporsi alla prossima apertura, senza che l'atleta faccia niente. → test in Task 2 (`corseSenzaDettagli` la elenca finché `dati.dettagli` manca) e Task 4.
4. **Atleta che cambia orologio a metà mese**: l'HRV di Garmin dei giorni vecchi non deve fare da riferimento all'HRV Apple di oggi (falso «HRV sotto la media»). → test in Task 7 (`unisciGiornate`).
5. **Notte senza Watch al polso** (sonno 0 o assente): niente «Dorme meno di 6 ore». → test in Task 5 (`leggiGiornataApple` non scrive `ore: 0`).

---

## Tappa 2 · La corsa nel dettaglio

### Task 1: Le serie dell'Watch diventano campioni (TS puro)

**Files:**
- Create: `supabase/functions/_shared/corsaApple.ts`
- Test: `src/lib/__tests__/corsaApple.test.js`

**Interfaces:**
- Consumes: `Campione` da `_shared/dettagliGarmin.ts`.
- Produces:
  - `type SerieApple = { apple_id: string; inizio: number /* epoch s */; percorso: [t, lat, lon, alt|null, v|null][]; distanza: [t, metriCumulativi][]; fc: [t, bpm][]; passi: [t, spm][]; pause: [da, a][] }` — tutti i `t` in secondi **dall'inizio** dell'allenamento.
  - `MASSIMO_PUNTI = 15000`
  - `leggiSerieApple(x: unknown): SerieApple | null` — valida il corpo `corsa` mandato dall'app: `uuid` come in `leggiRiepilogoApple`, `inizio` ISO con fuso, ogni serie un array ≤ `MASSIMO_PUNTI` di tuple numeriche finite; tuple storte si scartano una per una; lat ∈ [−90, 90], lon ∈ [−180, 180], bpm ∈ (0, 300], spm ∈ [0, 400], `t` ∈ [0, 86400]; pause con `a > da`. Serie mancante = `[]`. `null` solo se mancano uuid o inizio.
  - `campioniDaApple(s: SerieApple): Campione[]` — una linea del tempo unica.
  - `riassuntoCorsa(campioni: Campione[]): { velocita_media_ms?: number; cadenza_media?: number }`

Algoritmo di `campioniDaApple` (non lo determinano i test da soli):
- Istanti = unione dei `t` di `percorso`, `distanza` e `fc`, arrotondati al secondo, ordinati, senza doppioni; si tolgono quelli **dentro una pausa**.
- `d`: interpolazione lineare della distanza cumulativa (prima del primo punto: `0` se `t ≤` primo `t`, mai estrapolata oltre l'ultimo: l'ultimo valore).
- `v`: la `v` del percorso al punto più vicino entro 3 s se ≥ 0; altrimenti la derivata di `d` su una finestra di ±5 s (tempo in movimento), `null` se non calcolabile.
- `fc`: il campione più vicino entro 15 s, se no `null`. `cad`: il più vicino entro 30 s. `alt`, `lat`, `lon`: il punto del percorso più vicino entro 3 s, se no `null`.
- `timer` = `t` meno i secondi di pausa finiti prima di `t`. `t` del Campione = `inizio + t` (epoch s, come Garmin).

- [ ] **Step 1: Scrivere i test che falliscono**

```js
import { leggiSerieApple, campioniDaApple, riassuntoCorsa, MASSIMO_PUNTI } from '../../../supabase/functions/_shared/corsaApple.ts'
import { compattaCorsa } from '../../../supabase/functions/_shared/compattaCorsa.ts'
const UUID = '5d1a9e3b-7c42-4f08-8b6e-2a9c0e4d7f13'
const base = { uuid: UUID, inizio: '2026-12-03T07:00:00Z' }

it('leggiSerieApple scarta le tuple storte e tiene le buone', ...)        // [[0,45,9,null,3],[1,'x',9,null,3],[2,95,9,null,3]] → percorso di 1
it('leggiSerieApple: null senza uuid o con inizio senza fuso', ...)
it('leggiSerieApple: oltre MASSIMO_PUNTI la serie è rifiutata (null)', ...)
it('campioniDaApple: t assoluto, d interpolata, fc dal campione più vicino', ...)
   // inizio 07:00Z, distanza [[0,0],[100,300]], fc [[48,150]] → al t=50: d=150, fc=150, t = epoch(07:00:50)
it('campioniDaApple: la pausa non entra e il timer la salta', ...)
   // istanti 0..600 ogni 10 s, pause [[200,380]] → nessun campione con t relativo in (200,380); al t=400 timer === 220
it('campioniDaApple: tapis roulant senza percorso → v dalla distanza, lat/lon null', ...)
   // distanza 1 m/s per 1200 s → v ≈ 1 (±0.05), ogni lat === null
it('una corsa di 3 km all\'aperto dà 3 parziali e una forma, senza coordinate nel risultato', ...)
   // percorso rettilineo 3 km a 3 m/s → compattaCorsa(campioniDaApple(s), []).parziali.length === 3,
   // forma.punti.length >= 2, JSON.stringify(dettagli) non contiene la latitudine di partenza
it('riassuntoCorsa: velocità media in movimento e cadenza media; niente chiavi se mancano i dati', ...)
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/corsaApple.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** scrivere `corsaApple.ts` con le firme sopra.
- [ ] **Step 4:** stesso comando → PASS. Poi rompere apposta la gestione delle pause e vedere fallire il test della pausa (`CLAUDE.md` §9), poi rimetterla.
- [ ] **Step 5: Commit** — `git add supabase/functions/_shared/corsaApple.ts src/lib/__tests__/corsaApple.test.js` · «Apple Watch: le serie di una corsa diventano campioni»

### Task 2: La Edge Function riceve la corsa e dice quali mancano

**Files:**
- Modify: `supabase/functions/_shared/appleWatch.ts` (`leggiRiepilogoApple`)
- Create: `supabase/functions/apple-attivita/corsa.ts`
- Modify: `supabase/functions/apple-attivita/gestisci.ts`, `supabase/functions/apple-attivita/index.ts`
- Test: `src/lib/__tests__/appleAttivita.test.js`, `src/lib/__tests__/appleWatch.test.js`

**Interfaces:**
- Consumes: Task 1 (`leggiSerieApple`, `campioniDaApple`, `riassuntoCorsa`); `compattaCorsa`; `unisciDati` (`_shared/unisciDati.ts`); `CORSA_GARMIN` (`_shared/dettagliGarmin.ts`).
- Produces:
  - `gestisciCorsa(admin, athleteId: string, corpo: unknown): Promise<'salvata' | 'saltata'>` in `corsa.ts`. Lancia `LottoNonValido` se `leggiSerieApple` torna `null`. `'saltata'` se la riga (`apple_id` **e** `athlete_id`) non c'è, non è una corsa, ha `dati.doppioneDi`. Altrimenti `dettagli = compattaCorsa(campioni, [], { tapis: tipo === 'TREADMILL_RUNNING' })`, poi **rilegge** `dati` e fa `update({ dati: unisciDati(fresca.dati, { dettagli, ...riassuntoCorsa(campioni) }) })` filtrato per `apple_id` e `athlete_id` (stesso schema di `garmin-webhook/dettagli.ts`).
  - `corseSenzaDettagli(admin, athleteId, adesso): Promise<string[]>`: `apple_id` delle righe dell'atleta con `tipo` in `CORSA_GARMIN`, `inizio ≥ adesso − 7 g`, `dati->dettagli` nullo, senza `doppioneDi`; al massimo `CORSE_PER_VOLTA = 3`, le più recenti prima.
  - `EsitoLotto` guadagna `corseSenzaDettagli: string[]`.
  - `index.ts`: il corpo è valido se ha **uno** fra `allenamenti` (array, anche vuoto) e `corsa` (oggetto). Con `corsa` → `gestisciCorsa` → `200 { corsa: 'salvata'|'saltata' }`.
  - `leggiRiepilogoApple`: per le corse con distanza e durata, `dati.velocita_media_ms = distanza_m / durata_s` (sovrascritta poi da `riassuntoCorsa`, che conta solo il movimento); legge il campo nuovo `dislivello_m` (0–10000) in `dati.dislivello_m`.

- [ ] **Step 1: Test che falliscono** (finto `admin` come già in `appleAttivita.test.js`):
  - `gestisciCorsa salva dettagli versione 1 e la velocità, e non salva coordinate` (il `dati` scritto non contiene `lat`/`lon` né i numeri delle coordinate mandate).
  - `gestisciCorsa salta una riga di un altro atleta, un doppione, una camminata`.
  - `gestisciCorsa tiene i campi di dati già presenti` (calorie e `fc_media` restano).
  - `gestisciCorsa lancia LottoNonValido con un corpo senza uuid`.
  - `gestisciLotto con allenamenti vuoti risponde con corseSenzaDettagli` (due corse senza dettagli + una con → 2 id; una di 8 giorni fa non c'è; mai più di 3).
  - In `appleWatch.test.js`: `leggiRiepilogoApple dà velocita_media_ms alle sole corse` e `dislivello_m fuori scala si scarta`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/appleAttivita.test.js src/lib/__tests__/appleWatch.test.js` → FAIL.
- [ ] **Step 3:** implementare come nelle Interfaces.
- [ ] **Step 4:** stesso comando → PASS; poi `deno check supabase/functions/apple-attivita/index.ts` senza errori (se `deno.lock` cambia: `git checkout -- deno.lock`).
- [ ] **Step 5: Commit** — i file elencati · «Apple Watch: la Edge Function riceve i dettagli della corsa»

### Task 3: Il plugin legge una corsa

**Files:**
- Modify: `ios/App/App/SaluteAllenamenti.swift`, `src/lib/saluteAllenamenti.js`
- Test: `src/lib/__tests__/appleWatchApp.test.js` (solo il ponte JS)

**Interfaces:**
- Produces:
  - Swift `leggiCorsa({ uuid })` → `{ corsa: { uuid, inizio, percorso, distanza, fc, passi, pause } | null }`, nella forma esatta di `SerieApple` (Task 1). Cerca l'`HKWorkout` per `HKQuery.predicateForObject(with: UUID)`; `null` se non c'è, non è `running` o non è `daWatch`.
    - `percorso`: `HKWorkoutRouteQuery` sulle route dell'allenamento (`HKQuery.predicateForObjects(from: workout)`), un punto ogni **≥ 2 s**, coordinate a 6 decimali, `alt` = `altitude` (o `null` se `verticalAccuracy < 0`), `v` = `speed` (o `null` se < 0).
    - `distanza`: campioni `distanceWalkingRunning` dell'intervallo **dello stesso dispositivo dell'allenamento** (`HKQuery.predicateForObjects(from: [workout.device])` se c'è, se no la `sourceRevision.source`), cumulati per `endDate`.
    - `fc`: `heartRate` dell'intervallo, stessa fonte. `passi`: `stepCount`, `spm = count / durata * 60` all'`endDate`.
    - `pause`: dagli `workoutEvents` `.pause`/`.resume` (e `.motionPaused`/`.motionResumed`), coppie `[da, a]`.
    - Il `uuid` torna in minuscolo è indifferente: lo normalizza il server.
  - `HKMetadataKeyElevationAscended` in `riepilogo` come `dislivello_m` (metri).
  - `tipiLettura` guadagna `HKSeriesType.workoutRoute()`, `.stepCount`, `.runningSpeed`.
  - JS `leggiCorsaApple(uuid: string): Promise<object | null>` — `null` fuori da iPhone, con uuid vuoto, o su errore.

- [ ] **Step 1: Test del ponte** (`Capacitor` finto come negli altri test di `appleWatchApp.test.js`): `leggiCorsaApple torna null sul web senza chiamare il plugin`; `su iPhone torna la corsa del plugin`; `un plugin che lancia dà null`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/appleWatchApp.test.js` → FAIL.
- [ ] **Step 3:** scrivere il metodo Swift (aggiunto a `pluginMethods`) e il ponte JS.
- [ ] **Step 4:** test → PASS. `npm run build` verde. (Swift: lo compila il committente con `npm run ios` + Xcode; nessuna prova su simulatore, memoria «Prove sul dispositivo».)
- [ ] **Step 5: Commit** — «Apple Watch: il plugin legge il percorso, i battiti e i passi di una corsa»

### Task 4: L'app manda le corse che mancano

**Files:**
- Modify: `src/lib/appleWatch.js`
- Test: `src/lib/__tests__/appleWatchApp.test.js`

**Interfaces:**
- Consumes: `leggiCorsaApple` (Task 3); risposta `corseSenzaDettagli` (Task 2).
- Produces: `sincronizzaAppleWatch` fa **sempre almeno una** chiamata `apple-attivita` per sincronizzazione (l'ultimo lotto, o `allenamenti: []` se non c'è niente di nuovo), ne legge `data.corseSenzaDettagli`, e per ognuna (al massimo 3) `leggiCorsaApple(id)` → `invoke('apple-attivita', { body: { corsa } })`. Un errore su una corsa non ferma le altre e non cambia il valore di ritorno né l'ancora. La pausa di 60 s resta.

- [ ] **Step 1: Test che falliscono** (salute finta iniettata con `salute`, come oggi):
  - `senza allenamenti nuovi chiama comunque apple-attivita con allenamenti vuoti`;
  - `per ogni corsa senza dettagli legge la corsa e la manda`;
  - `una corsa che il plugin non trova non si manda`;
  - `un invio di corsa fallito non impedisce la conferma dell'ancora`.
- [ ] **Step 2:** test → FAIL. **Step 3:** implementare. **Step 4:** test → PASS (e i test esistenti di `sincronizzaAppleWatch` ancora verdi: quelli che si aspettavano zero chiamate senza allenamenti vanno aggiornati, è il cambio voluto).
- [ ] **Step 5: Commit** — «Apple Watch: all'apertura partono anche i dettagli delle corse»

### Task 5: «Vedi la corsa» anche per l'Watch

**Files:**
- Modify: `src/lib/attivitaGarmin.js` (`SELEZIONE_PERIODO_APPLE`, `leggiDettagliCorsa`), `src/components/FoglioCorsaGarmin.jsx`, `src/pages/Calendar.jsx`, `src/pages/AthleteDetail.jsx`, `src/demoSemi.js`
- Test: `src/lib/__tests__/attivitaGarmin.test.js`, `src/lib/__tests__/demoCorsa.test.js` (o il test dei semi che già controlla `ga-1`)

**Interfaces:**
- Produces:
  - `SELEZIONE_PERIODO_APPLE` legge anche `dettagli_v:dati->dettagli->versione` (e `rigaDelPeriodo` la tiene).
  - `leggiDettagliCorsa(supabase, attivita)` — **cambia firma**: prende la riga, legge dalla tabella giusta (`fonteAttivita`/`idAttivita`). I chiamanti (`Calendar`, `AthleteDetail`, `FoglioCorsaGarmin`) passano la riga; `FoglioCorsaGarmin` decide `daScaricare` con `idAttivita(attivita)` invece di `attivita.garmin_id`.
  - Il titolo del foglio dice già la fonte con `fonteVisibile`: controllare che per Apple non compaia mai il marchio Garmin.
  - `demoSemi.js`: la corsa Apple di Sara (`5d1a9e3b-…`) prende `dati.dettagli` generati come quelli di `ga-1` (stesso generatore, `demoCorsa.genera.js`/`demoCorsa.json`); `VERSIONE_SEME` → 31 con il commento.
- [ ] **Step 1: Test che falliscono:** `leggiAttivitaPeriodo: una corsa Apple con dettagli ha dettagli_v 1`; `leggiDettagliCorsa legge da apple_attivita per una riga Apple e da garmin_attivita per una Garmin`; `la corsa Apple dei semi ha dettagli versione 1`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** `npx vitest run src/lib/__tests__/attivitaGarmin.test.js` → PASS, poi `npm test` intero verde.
- [ ] **Step 5: Verifica nel browser:** `npm run demo:atleta` (Sara) con preview: calendario → la corsa Apple → «Vedi la corsa» mostra parziali, grafico e forma; nessun «Garmin» nel foglio. Screenshot.
- [ ] **Step 6: Commit** — «Apple Watch: "Vedi la corsa" anche per le corse dell'Watch»

---

## Tappa 3 · Recupero

### Task 6: La Edge Function riceve le giornate

**Files:**
- Modify: `supabase/functions/_shared/appleWatch.ts`
- Create: `supabase/functions/apple-attivita/giornate.ts`
- Modify: `supabase/functions/apple-attivita/index.ts`
- Test: `src/lib/__tests__/appleWatch.test.js`, `src/lib/__tests__/appleAttivita.test.js`

**Interfaces:**
- Produces:
  - `MASSIMO_GIORNATE = 31`
  - `leggiGiornataApple(x: unknown, adesso: string): { giorno: string; giornata: Record<string, number> | null; sonno: Record<string, number> | null; hrv: Record<string, number> | null } | null`. Ingresso (dal plugin): `{ giorno, passi, calorie, minuti_esercizio, fc_riposo, sonno: { profondo_min, core_min, rem_min, nonspecificato_min, sveglio_min }, hrv_media }`. Uscita con **gli stessi nomi di `giornateGarmin.ts`** dove esistono:
    - `giornata`: `passi` (0–200000), `calorie` (0–20000), `minuti_esercizio` (0–1440), `fc_riposo` (20–200).
    - `sonno`: `ore` = (profondo + core + rem + nonspecificato) / 60 a due decimali **solo se > 0**; `profondo_min`, `leggero_min` (= `core_min`), `rem_min`, `sveglio_min`. Nessuna fase > 0 → `sonno: null`.
    - `hrv`: `{ media_notte }` (1–300).
    - Una colonna senza nessun valore valido = `null`. `giorno` `yyyy-MM-dd` dentro `[adesso − 40 g, adesso + 1 g]`, se no `null`.
  - `gestisciGiornate(admin, athleteId, lista: unknown): Promise<number>` in `giornate.ts`: valida (array ≤ `MASSIMO_GIORNATE`, se no `LottoNonValido`), scarta le voci `null` e quelle con tutte e tre le colonne `null`, `upsert` su `apple_giornate` con `onConflict: 'athlete_id,giorno'`, `aggiornato_at: adesso`. Torna quante ne ha salvate.
  - `index.ts`/`gestisciLotto`: il corpo può portare `giornate` **insieme** ad `allenamenti`; l'esito guadagna `giornate: number`. Un errore sulle giornate si logga e non fa fallire gli allenamenti.
- [ ] **Step 1: Test che falliscono:** `una notte di 7 h 30′ dà ore 7.5 e leggero_min dal core`; `una notte con tutte le fasi a zero dà sonno null` (Review Focus 5); `fc_riposo 0 si scarta`; `giorno fra 50 giorni o fra 2 giorni → null`; `gestisciGiornate fa upsert per atleta e giorno con l'atleta del JWT, mai quello del corpo`; `32 giornate → LottoNonValido`; `un errore sulle giornate non cambia l'esito degli allenamenti`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS + `deno check supabase/functions/apple-attivita/index.ts`.
- [ ] **Step 5: Commit** — «Apple Watch: la Edge Function riceve sonno, HRV e giornata»

### Task 7: L'app fonde le giornate di Garmin e di Apple

**Files:**
- Modify: `src/lib/recuperoGarmin.js`
- Test: `src/lib/__tests__/recuperoGarmin.test.js`

**Interfaces:**
- Produces:
  - `unisciGiornate(garmin: Riga[], apple: Riga[]): Riga[]` — `Riga = { athlete_id, giorno, giornata, sonno, hrv }`. Una riga per (atleta, giorno). Per ogni colonna e chiave: il valore Garmin se è un numero, se no quello Apple. HRV per atleta: si trova l'ultimo giorno che ha un `hrv.media_notte` (Garmin vince nel giorno doppio); la sua fonte è quella buona; negli altri giorni si toglie l'`hrv` dell'altra fonte (resta quello della fonte buona se c'è). Ordine d'uscita come `leggiAPagine`: giorno, poi atleta.
  - `leggiGiornate` e `leggiGiornateFra` leggono `garmin_giornate` **e** `apple_giornate` in parallelo, ognuna con il suo errore (tabella assente = `[]`), e tornano `unisciGiornate(...)`. Le firme non cambiano: `DatiAtleta`, `AthleteDetail`, `Home`, `riepilogoRecupero.js` restano come sono.
- [ ] **Step 1: Test che falliscono:**
  - `giorno con tutte e due le fonti: vince Garmin, ma il sonno Apple riempie se Garmin non l'ha`;
  - `HRV: ultimo giorno da Apple → le HRV Garmin dei giorni prima spariscono` e, con 20 notti Garmin a 60 ms seguite da 3 notti Apple a 40 ms, `segnaliRecupero(unisciGiornate(...))` **non** contiene `hrv` (Review Focus 4);
  - `sonno e FC a riposo si mescolano fra le fonti`;
  - `leggiGiornate con apple_giornate assente torna le sole Garmin`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** `npx vitest run src/lib/__tests__/recuperoGarmin.test.js` → PASS.
- [ ] **Step 5:** `grep -rn "Garmin" src/components/CardRecupero* src/components/DatiAtleta.jsx src/lib/riepilogoRecupero.js src/lib/cosaGuardare.js`: dove un testo visibile dice che il recupero viene «da Garmin», va reso generico («dall'orologio») — i nomi dei file restano. Test dei testi toccati aggiornati.
- [ ] **Step 6: Commit** — «Apple Watch: il recupero legge Garmin e Apple, l'HRV di una fonte sola»

### Task 8: Il plugin legge le giornate e l'app le manda

**Files:**
- Modify: `ios/App/App/SaluteAllenamenti.swift`, `src/lib/saluteAllenamenti.js`, `src/lib/appleWatch.js`, `src/components/FoglioAppleWatch.jsx` (se mostra il testo del consenso)
- Test: `src/lib/__tests__/appleWatchApp.test.js`

**Interfaces:**
- Produces:
  - Swift `leggiGiornate({ da: 'yyyy-MM-dd' })` → `{ giornate: [...] }` da `da` a oggi (fuso del telefono), nella forma d'ingresso di `leggiGiornataApple` (Task 6):
    - `passi`, `calorie` (`activeEnergyBurned`), `minuti_esercizio` (`appleExerciseTime`): `HKStatisticsCollectionQuery` `.cumulativeSum`, intervallo 1 giorno, ancorata alla mezzanotte locale.
    - `fc_riposo`: `restingHeartRate`, `.discreteAverage`, stesso modo.
    - `sonno`: campioni `sleepAnalysis` **da un Apple Watch** (`daWatch` sulla `sourceRevision`) con `endDate` in `(giorno−1 18:00, giorno 18:00]`; `asleepDeep` → profondo, `asleepCore` → core, `asleepREM` → rem, `asleepUnspecified` → nonspecificato, `awake` → sveglio, `inBed` ignorato; minuti sommati.
    - `hrv_media`: media dei campioni `heartRateVariabilitySDNN` (ms) dentro la finestra del sonno di quella notte (dal primo inizio all'ultima fine fra i campioni di sonno); senza sonno, fra 00:00 e 08:00 del giorno.
    - `tipiLettura` guadagna `restingHeartRate`, `heartRateVariabilitySDNN`, `appleExerciseTime`, `sleepAnalysis`.
  - JS `leggiGiornateApple(da: string): Promise<object[]>` — `[]` fuori da iPhone o su errore.
  - `appleWatch.js`:
    - `VERSIONE_CONSENSO_APPLE = 2`; `TESTO_CONSENSO_APPLE` dice anche: per le corse i parziali e la forma del percorso **senza la posizione**, e il recupero (passi, minuti di esercizio, battito a riposo, sonno, HRV). Stessa sostanza della policy (sezione 3-bis), che non cambia.
    - `daQuandoGiornate(uid, adesso, storage): string` — chiave `pushfit_apple_giornate_<uid>`: senza valore, oggi − 29 giorni; con valore, `max(valore − 2 giorni, oggi − 29)`.
    - `sincronizzaAppleWatch`: legge le giornate e le mette nel corpo **dell'ultima** chiamata `apple-attivita` (quella che c'è sempre, Task 4), al massimo 31 (le più recenti); se la chiamata va bene, salva oggi in `pushfit_apple_giornate_<uid>`.
- [ ] **Step 1: Test che falliscono:** `daQuandoGiornate: prima volta 30 giorni, poi gli ultimi 3, mai oltre 30`; `le giornate viaggiano nell'ultima chiamata`; `chiamata fallita → il giorno salvato non avanza`; `un consenso versione 1 vale spento` (statoAppleWatch); `leggiGiornateApple sul web non chiama il plugin`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare (Swift + JS). **Step 4:** test → PASS; `npm run build` verde.
- [ ] **Step 5: Commit** — «Apple Watch: sonno, HRV e giornata letti da Salute all'apertura»

### Task 9: Dati finti, memoria e controlli finali

**Files:**
- Modify: `src/demoSemi.js` (righe `apple_giornate` per Sara: 30 giorni inventati, così il Recupero della demo mostra l'Watch; `VERSIONE_SEME` → 32), `docs/memoria/apple-watch.md` (Stato, Cosa c'è dove, Decisioni: unione in TS lato server, una sola Edge Function, `unisciGiornate`, consenso v2, chiave nuova; Da fare: tappe 2 e 3 scritte, prova sul telefono comune alle tre), `CLAUDE.md` (§8: `pushfit_apple_giornate_<uid>`), `BACKLOG.md` se ha la voce, memoria `apple-watch-tappe.md`.
- [ ] **Step 1:** semi + test dei semi (`apple_giornate` di Sara ha 30 righe con `sonno.ore > 0`) → FAIL, poi implementare, PASS.
- [ ] **Step 2:** `npm test` intero verde; `npx eslint` sui file toccati senza problemi nuovi; `npm run build` verde, annotare il peso di `index` (`docs/memoria/apple-watch.md`, «Rischi accettati»).
- [ ] **Step 3:** i tre grep del §9 di `CLAUDE.md` (il terzo NON deve stampare niente: niente `NSHealthUpdate`) e `grep -n "toShare: nil" ios/App/App/SaluteAllenamenti.swift`.
- [ ] **Step 4:** verifica nel browser con `npm run demo:atleta` e `npm run demo` (coach): scheda di Sara → Recupero con i dati dell'Watch; «Da guardare» invariato per gli altri. Screenshot.
- [ ] **Step 5: Commit** — «Apple Watch: tappe 2 e 3, dati finti e memoria»

## Passi del committente (dopo il codice)
1. Gli stessi della tappa 1 (`docs/memoria/apple-watch.md`, «Da fare»), con **una sola** differenza: `supabase functions deploy apple-attivita` va ripubblicata (nessun SQL nuovo).
2. Sul telefono: Impostazioni → Apple Watch → **ricollegare** (consenso nuovo) e accettare i permessi nuovi di Salute; una corsa all'aperto con l'Watch → «Vedi la corsa»; la mattina dopo, Recupero nella propria scheda atleta.
