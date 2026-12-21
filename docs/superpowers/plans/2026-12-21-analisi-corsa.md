# Analisi della corsa nel Report · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dentro il Report (periodo lungo, categoria Corsa) mostrare l'analisi della corsa di un atleta e la lista di squadra, con confronti fra periodi, fra atleti e fra due corse, e soglie stimate correggibili dal coach.

**Architecture:** Tutti i numeri in una libreria pura (`src/lib/analisiCorsa.js`) che prende righe e restituisce numeri; una lettura dedicata delle corse (`src/lib/analisiCorsaDb.js`); componenti di sola presentazione in `src/components/corsa/analisi/`, caricati pigri da `AnalisiPeriodo` quando `categoria === 'Running'` e l'interruttore `analisi_corsa` è acceso. La tabella `soglie_atleta` arriva per ultima e senza di lei valgono le stime.

**Tech Stack:** React 19, React Router 7, Tailwind 4, date-fns (`weekStartsOn: 1`), Supabase JS, Vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-21-analisi-corsa-design.md`. Riferimento visivo (dati inventati, posti sbagliati: due pagine separate): `../fleofit-app-prove-analisi/src/pages/AnalisiCorsa.jsx` e `ReportCorsa.jsx`.

## Global Constraints

- Si lavora su `app`; commit con i file per nome, mai `git add -A`; mai push su `main`.
- Schema congelato: l'unica migrazione è `soglie_atleta` (Task 8), da **mostrare al committente e applicare a mano** solo dopo il suo sì. Le righe di `funzioni_app` vanno in uno script a parte (Task 4), non nella migrazione.
- Nessuna pagina e nessuna rotta nuova: tutto dentro `/report` e `/report/:id` con `?periodo=` e `&categoria=Running`.
- Interruttore `analisi_corsa` (parte su `admin`); `analisi_corsa_atleta` resta `spenta`, nessuna schermata la legge.
- Tutto pigro: niente della sezione corsa nell'avvio (`sorvegliaAvvio`, limite 700 KB) né nel Report della settimana.
- «Nessun numero si inventa»: un dato che manca è `null` e si mostra «—» o una frase, mai uno zero.
- Colori: Running `#0094C6` (`RUNNING` di `src/lib/colori.js`), confronto in giallo brand `#f1c517`; zone Z1 `#6b7280`, Z2 `#0094C6`, Z3 `#22c55e`, Z4 `#f97316`, Z5 `#ef4444`.
- Testi italiani corretti e cordiali, niente emoji. Aptica solo da `src/lib/aptica.js`; modali con `createPortal` e lo stile di `CARTA_MODALE` di `stiliCard.js`.
- Test: solo i file toccati (`npx vitest run <file>`), mai la suite intera durante il lavoro. Ogni test nuovo si vede fallire prima.
- Dati della demo **dentro funzioni** (regola `sorveglia-demo`).

## Review Focus

1. Atleta con corse senza FC (fascia non indossata): Forma senza quelle corse e la frase «N corse senza frequenza cardiaca non contano», mai Forma a zero — test in Task 1.
2. Atleta con meno di 4 settimane di storico prima del periodo: Forma mostrata con l'avviso «stima poco affidabile» — test in Task 1.
3. Corsa Apple Watch doppione di una Garmin: contata una volta sola — test in Task 3.
4. «Dal… al…» con data di fine prima dell'inizio, o oltre oggi: intervallo corretto (scambiato / tagliato a oggi), mai una pagina vuota — test in Task 5.
5. Confronto con un atleta o con l'anno scorso senza corse: il lato B mostra «—» e una riga che lo dice, il lato A resta intero — test in Task 5 e 6.

---

### Task 1: Zone, soglie stimate, carico e Forma (logica pura)

**Files:**
- Create: `src/lib/analisiCorsa.js`
- Test: `src/lib/__tests__/analisiCorsa.test.js`

**Interfaces:**
- Consumes: righe corsa nella forma prodotta dal Task 3: `{ id, giorno: 'yyyy-MM-dd', tipo, durata_s, distanza_m, fc_media: number|null, fc_max: number|null, parziali: Parziale[]|null, athlete_workout_id, programma: boolean }` con `Parziale = { km, tempo_s, passo_s, fc }` (`compattaCorsa.ts`).
- Produces:
  - `FUNZIONE_ANALISI_CORSA = 'analisi_corsa'`, `FUNZIONE_ANALISI_CORSA_ATLETA = 'analisi_corsa_atleta'`
  - `stimaSoglie(corse, oggi: Date) -> { fcMax: {valore, corse}|null, fcSoglia: {valore, corse}|null, passoSoglia_s: {valore, corse}|null }`
  - `soglieValide(stimate, delCoach|null) -> { fcMax, fcSoglia, passoSoglia_s, fonte: { fcMax: 'stima'|'coach'|null, … } }`
  - `zonaDi(fc, soglie) -> 0..4 | null`
  - `minutiInZona(corsa, soglie) -> [m1..m5] | null`
  - `caricoCorsa(corsa, soglie) -> number | null` (TRIMP di Edwards)
  - `serieForma(corse, soglie, da, a) -> { punti: [{ giorno, fitness, fatica, forma }], senzaFc: number, affidabile: boolean }`

- [ ] **Step 1: Scrivere i test che falliscono**

```js
describe('zonaDi', () => {
  test('con FC soglia: Friel in % della soglia (<85, 85-89, 90-94, 95-99, >=100)', () => {
    const s = { fcMax: 190, fcSoglia: 170 }
    expect(zonaDi(140, s)).toBe(0); expect(zonaDi(146, s)).toBe(1)
    expect(zonaDi(155, s)).toBe(2); expect(zonaDi(163, s)).toBe(3); expect(zonaDi(171, s)).toBe(4)
  })
  test('senza soglia: % della FC max (<60, 60-69, 70-79, 80-89, >=90)', () => {
    const s = { fcMax: 200, fcSoglia: null }
    expect(zonaDi(110, s)).toBe(0); expect(zonaDi(130, s)).toBe(1); expect(zonaDi(150, s)).toBe(2)
    expect(zonaDi(170, s)).toBe(3); expect(zonaDi(185, s)).toBe(4)
  })
  test('senza FC o senza soglie: null', () => {
    expect(zonaDi(null, { fcMax: 190 })).toBeNull(); expect(zonaDi(150, { fcMax: null, fcSoglia: null })).toBeNull()
  })
})
test('minutiInZona usa i parziali (tempo_s per la zona della loro fc); senza parziali tutta la durata nella zona di fc_media', () => {
  const s = { fcMax: 200, fcSoglia: null }
  const conParziali = { durata_s: 600, fc_media: 150, parziali: [{ km: 1, tempo_s: 300, fc: 130 }, { km: 2, tempo_s: 300, fc: 185 }] }
  expect(minutiInZona(conParziali, s)).toEqual([0, 5, 0, 0, 5])
  expect(minutiInZona({ durata_s: 1200, fc_media: 150, parziali: null }, s)).toEqual([0, 0, 20, 0, 0])
  expect(minutiInZona({ durata_s: 1200, fc_media: null, parziali: null }, s)).toBeNull()
})
test('caricoCorsa = somma minuti × peso 1..5; null senza FC', () => {
  expect(caricoCorsa({ durata_s: 600, fc_media: 150, parziali: [{ km: 1, tempo_s: 300, fc: 130 }, { km: 2, tempo_s: 300, fc: 185 }] }, { fcMax: 200 })).toBe(5 * 2 + 5 * 5)
  expect(caricoCorsa({ durata_s: 600, fc_media: null, parziali: null }, { fcMax: 200 })).toBeNull()
})
test('serieForma: costanti 42 e 7 giorni, parte 42 giorni prima di da, conta le corse senza FC', () => {
  // una corsa da 60 di carico al giorno per 100 giorni: Fitness sale verso 60 più piano della Fatica
  const r = serieForma(corseGiornaliere(100, 60), { fcMax: 200 }, '2026-03-01', '2026-04-10')
  expect(r.punti[0].giorno).toBe('2026-03-01'); expect(r.punti.at(-1).giorno).toBe('2026-04-10')
  expect(r.punti.at(-1).fatica).toBeGreaterThan(r.punti.at(-1).fitness)
  expect(r.punti.at(-1).forma).toBeCloseTo(r.punti.at(-1).fitness - r.punti.at(-1).fatica)
})
test('serieForma: corse senza FC fuori e contate; storico < 28 giorni prima di da = non affidabile', () => {
  const r = serieForma([corsaSenzaFc('2026-04-02'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.senzaFc).toBe(1); expect(r.affidabile).toBe(false)
})
test('stimaSoglie: fcMax ignora un picco isolato (nessun’altra corsa entro 3 bpm); null con meno di 3 corse', () => { /* fc_max [181,183,182,215] → 183 */ })
test('stimaSoglie: fcSoglia e passo dalla finestra di parziali consecutivi ≥ 20 minuti più intensa (media fc pesata sul tempo)', () => { /* … */ })
test('soglieValide: il valore del coach vince su quello stimato, campo per campo, e lo dice in fonte', () => { /* … */ })
```

Gli helper `corseGiornaliere`, `corsaSenzaFc`, `corsaConFc` stanno nel file di test. I due test con `/* … */` vanno completati con numeri scelti a mano che verifichino esattamente la regola nel titolo.

- [ ] **Step 2: Eseguire e vederli fallire** — `npx vitest run src/lib/__tests__/analisiCorsa.test.js` → FAIL, «zonaDi is not a function».
- [ ] **Step 3: Implementare in `src/lib/analisiCorsa.js`.** Forma: ogni giorno `fitness += (carico − fitness)/42`, `fatica += (carico − fatica)/7`, partendo da 0, dal giorno `da − 42` (lo storico si chiede al Task 3 da lì). `affidabile` = la corsa più vecchia è almeno 28 giorni prima di `da`. FC soglia: per ogni corsa delle ultime 12 settimane, la finestra di parziali interi consecutivi con `Σ tempo_s ≥ 1200` e la media di `fc` pesata su `tempo_s` più alta; il valore è il massimo fra le corse; `passoSoglia_s` è `Σ tempo_s / Σ km` di quella finestra. Le corse da usare per la FC max e per la soglia sono quelle delle 12 settimane prima di `oggi`.
- [ ] **Step 4: Eseguire e vederli passare.**
- [ ] **Step 5: Commit** — `git add src/lib/analisiCorsa.js src/lib/__tests__/analisiCorsa.test.js && git commit -m "Analisi corsa: zone, soglie stimate e Forma"`

### Task 2: Numeri del periodo, settimane, record, corse programmate, stato

**Files:**
- Modify: `src/lib/analisiCorsa.js`
- Test: `src/lib/__tests__/analisiCorsa.test.js`

**Interfaces:**
- Produces:
  - `numeriPeriodo(corse) -> { km: number, ore: number, corse: number, passoMedio_s: number|null }`
  - `variazione(ora, prima) -> number|null` (frazione; `null` se `prima` è 0/null)
  - `settimaneCorsa(corse, soglie, da, a) -> [{ inizio: 'yyyy-MM-dd', km, zone: [m1..m5]|null }]` (lunedì, `weekStartsOn: 1`)
  - `intensita(corse, soglie) -> { zone: [m1..m5], facile, medio, duro } | null` (Z1–Z2, Z3, Z4–Z5)
  - `recordPeriodo(corse) -> [{ nome: '1 km'|'5 km'|'10 km'|'Mezza', tempo_s: number|null, giorno: string|null, corsaId: string|null }]`
  - `corseProgrammate(assegnazioni, oggi) -> { fatte: number, assegnate: number } | null` (righe di `athlete_workouts` di categoria Running con data ≤ oggi; `null` se 0 assegnate)
  - `nelPasso(corse) -> { dentro: number, totale: number } | null` (solo corse con `programma`; `null` sotto 3)
  - `statoForma(forma) -> 'troppo'|'carico'|'equilibrio'|'fresco'` con soglie `< -20`, `< -5`, `> 10`

- [ ] **Step 1: Test che falliscono**

```js
test('recordPeriodo: 1 km = parziale intero più veloce; 5 e 10 = finestra di parziali interi consecutivi più veloce; Mezza = durata × 21097/distanza delle corse ≥ 21097 m; ultimo spezzone decimale escluso', () => {
  const c = corsaConParziali('c1', [300, 290, 280, 295, 300, 310], 6.0) // tempi al km in s
  const r = recordPeriodo([c])
  expect(r.find(x => x.nome === '1 km').tempo_s).toBe(280)
  expect(r.find(x => x.nome === '5 km').tempo_s).toBe(1465) // km 1–5; km 2–6 fa 1475
  expect(r.find(x => x.nome === '10 km').tempo_s).toBeNull()
})
test('nelPasso: null con meno di 3 corse col programma; «dentro» = tutti i giri del confronto con esito dentro (confrontoGiri), quelli senza giudizio non contano', () => { /* … */ })
test('corseProgrammate: conta solo Running con data ≤ oggi; fatte = status completed', () => { /* … */ })
test('statoForma: -21 troppo, -6 carico, 0 equilibrio, 11 fresco', () => {
  expect([-21, -6, 0, 11].map(statoForma)).toEqual(['troppo', 'carico', 'equilibrio', 'fresco'])
})
test('intensita: null se nessuna corsa ha FC', () => { /* … */ })
```


- [ ] **Step 2: Vederli fallire.**
- [ ] **Step 3: Implementare.** `nelPasso` usa `confrontoGiri` di `src/lib/corsaGarmin.js` sui dettagli; una corsa è «dentro» se ogni riga con esito non nullo è `'dentro'` e ce n'è almeno una.
- [ ] **Step 4: Vederli passare.**
- [ ] **Step 5: Commit** «Analisi corsa: numeri, record e stato».

### Task 3: Lettura delle corse e dati della demo

**Files:**
- Create: `src/lib/analisiCorsaDb.js`
- Modify: `src/demoSemi.js` (corse di 7 atleti su 60 settimane, generate **dentro una funzione**, con `dati.dettagli.parziali` e `fc_*`; Sara con alcune corse `programma`)
- Test: `src/lib/__tests__/analisiCorsaDb.test.js` (con `src/test/fintoSupabase.js`)

**Interfaces:**
- Consumes: `eCorsa` di `attivitaGarmin.js`.
- Produces: `leggiCorseAnalisi(supabase, athleteId, da, a) -> Promise<{ corse: Riga[], guasto: boolean }>` con `Riga` come nel Task 1 (`id` = `garmin_id` o `apple_id`, `programma` = vero se `dati->dettagli->programma` non è vuoto, `giri` e `programmaDettagli` per `nelPasso`).

- [ ] **Step 1: Test che falliscono** — legge `garmin_attivita` e `apple_attivita` filtrando `athlete_id`, `giorno` fra `da` e `a`, solo `tipo` di corsa; esclude le righe Apple con `dati.doppioneDi`; una tabella che manca (`42P01`/`PGRST205`) non è guasto, un altro errore sì. Selezione **senza** `dati` intero: solo `fc_media:dati->fc_media, fc_max:dati->fc_max, parziali:dati->dettagli->parziali, giri:dati->dettagli->giri, programma:dati->dettagli->programma`.
- [ ] **Step 2: Vederli fallire.**
- [ ] **Step 3: Implementare** sul modello di `leggiAttivitaPeriodoEsito`.
- [ ] **Step 4: Vederli passare;** poi `npx vitest run src/__tests__/demoGarmin.test.jsx src/lib/__tests__/demoCorsa.test.js` (i semi esistenti non devono cambiare).
- [ ] **Step 5: Commit** «Analisi corsa: lettura delle corse e dati della demo».

### Task 4: Interruttore e sezione corsa del Report dell'atleta (senza confronti)

**Files:**
- Create: `tools/analisi-corsa-interruttore.sql` (sul modello di `tools/garmin-hyrox-interruttore.sql`: insert `analisi_corsa` = `admin`, `analisi_corsa_atleta` = `spenta`, `on conflict` e select di controllo)
- Create: `src/components/corsa/analisi/SezioneCorsaAtleta.jsx`, `CaselleCorsa.jsx`, `GraficoForma.jsx`, `VolumeZone.jsx`, `IntensitaPeriodo.jsx`, `RecordPeriodo.jsx`, `ElencoCorse.jsx`
- Modify: `src/components/AnalisiPeriodo.jsx` (con `categoria === 'Running'`, `atletaId` e `useFunzione(FUNZIONE_ANALISI_CORSA)` acceso: `lazy` di `SezioneCorsaAtleta` sotto `FiltriAnalisi` al posto dei riquadri)
- Test: `src/components/__tests__/SezioneCorsaAtleta.test.jsx`

**Interfaces:**
- Consumes: Task 1–3; le `assegnazioni` già lette da `AnalisiPeriodo` (`filtraRighe`) passate come prop.
- Produces: `<SezioneCorsaAtleta atletaId periodo={{ da, a, settimane }} assegnazioni confronto={null} />` (il prop `confronto` lo usano i Task 5–7).

- [ ] **Step 1: Test che falliscono** — con l'interruttore spento la categoria Running mostra i riquadri di oggi; acceso, in ordine: caselle (Distanza, Tempo, Passo medio, «Corse programmate fatte» come «14 su 16»; riga «nel passo: 2 su 3» solo se `nelPasso` non è null, spazio riservato sempre), Forma, Km a settimana, Intensità (con la nota «Le zone possono non coincidere con quelle del tuo orologio»), Record, Corse. Senza corse nel periodo: una frase, nessun grafico. Con `senzaFc > 0`: «N corse senza frequenza cardiaca non contano nella Forma». Con `affidabile === false`: «Stima poco affidabile: servono più settimane di corse». Tocco su una corsa apre `FoglioCorsaGarmin`.
- [ ] **Step 2: Vederli fallire.**
- [ ] **Step 3: Implementare** prendendo la disposizione dalla prova (`../fleofit-app-prove-analisi/src/pages/AnalisiCorsa.jsx`): `CARD` di `stiliCard.js`, SVG a mano come `GraficoCorsa`. Frecce delle caselle: verde/arancione rispetto alle stesse settimane prima (`variazione`; per il passo meglio = scende).
- [ ] **Step 4: Vederli passare;** `npm run build` e controllare che `sorveglia-avvio` resti sotto 700 KB e che `SezioneCorsaAtleta` sia un chunk a sé.
- [ ] **Step 5: Verifica nel browser** con `npm run demo` (coach): `/report/at-sara?periodo=8&categoria=Running`, screenshot.
- [ ] **Step 6: Commit** «Analisi corsa nel Report dell'atleta».

### Task 5: «Dal… al…» e confronti fra periodi

**Files:**
- Modify: `src/lib/periodoReport.js`, `src/components/ReportUI.jsx` (`SceltaPeriodo` con la voce «Dal… al…» che apre `CustomDatePicker` due volte), `SezioneCorsaAtleta.jsx` e figli
- Create: `src/components/corsa/analisi/PilloleConfronto.jsx`
- Test: `src/lib/__tests__/periodoReport.test.js`, `SezioneCorsaAtleta.test.jsx`

**Interfaces:**
- Produces:
  - `leggiIntervallo(params, oggi) -> { da, a, settimane } | null` (da `?da=&a=`; scambia se invertite, taglia `a` a oggi, null se mancano)
  - `percorsoReport({ atletaId, periodo, categoria, da, a, con })` — aggiunge `da`, `a`, `con` all'URL
  - `intervalloConfronto(intervallo, 'prima'|'anno') -> { da, a }` (`prima` = stessa lunghezza subito prima; `anno` = stesso intervallo −1 anno)

- [ ] **Step 1: Test che falliscono** — i casi dei due Review Focus 4 e 5; `percorsoReport` con `da/a` senza `periodo`; pillola «Periodo prima» accesa ⇒ caselle con il valore B in giallo, linea tratteggiata della Fitness B, barre gialle accanto; B senza corse ⇒ «Nessuna corsa nel periodo di confronto» e il lato A intero.
- [ ] **Step 2–4:** fallire, implementare, passare.
- [ ] **Step 5: Commit** «Report: periodo libero e confronto fra periodi della corsa».

### Task 6: Lista di squadra e confronto fra atleti

**Files:**
- Create: `src/components/corsa/analisi/ListaCorsaSquadra.jsx`, `SceltaAtletaConfronto.jsx`
- Modify: `src/components/AnalisiPeriodo.jsx` (senza `atletaId`, categoria Running e interruttore acceso: `ListaCorsaSquadra`), `SezioneCorsaAtleta.jsx` (`con=<id>`)
- Test: `src/components/__tests__/ListaCorsaSquadra.test.jsx`

**Interfaces:**
- Consumes: `atleti` già letti da `AnalisiPeriodo` (gli stessi del Report di squadra: un admin li vede tutti); `leggiCorseAnalisi` per ognuno, in parallelo.
- Produces: `<ListaCorsaSquadra atleti periodo />`; pillole di stato con testi «Troppo carico», «In carico», «In equilibrio», «Fresco».

- [ ] **Step 1: Test che falliscono** — solo atleti con almeno una corsa nel periodo; ordine per Forma crescente con il titolo «Prima chi è più carico»; tocco ⇒ `percorsoReport({ atletaId, periodo, categoria: 'Running' })`; «Confronta» ⇒ due scelte e un bottone «Confronta Sara e Marco» ⇒ `…&con=<b>`; nel Report dell'atleta la pillola «Con un atleta» elenca solo atleti con corse e il nome in testata diventa «Sara vs Marco».
- [ ] **Step 2–4:** fallire, implementare, passare. Lettura di molti atleti: massimo 6 richieste insieme.
- [ ] **Step 5: Verifica nel browser** `/report?periodo=8&categoria=Running` nella demo.
- [ ] **Step 6: Commit** «Report: corsa di squadra e confronto fra atleti».

### Task 7: Due corse a confronto

**Files:**
- Create: `src/components/corsa/analisi/ConfrontoDueCorse.jsx`
- Modify: `ElencoCorse.jsx` (modo scelta), `SezioneCorsaAtleta.jsx`
- Test: `src/components/__tests__/ConfrontoDueCorse.test.jsx`

**Interfaces:**
- Produces: `<ConfrontoDueCorse a b onChiudi />`; i dettagli si scaricano con `leggiDettagliCorsa` all'apertura.

- [ ] **Step 1: Test che falliscono** — righe Data, Distanza, Passo medio, FC media, Nel passo chiesto («—» senza programma); giro per giro solo se le due corse hanno lo stesso numero di giri, con lo scarto in secondi verde se più veloce; la prima scelta è «Prima», la seconda «Dopo» in ordine di data; con la X il modo si chiude.
- [ ] **Step 2–4:** fallire, implementare, passare.
- [ ] **Step 5: Commit** «Analisi corsa: due corse a confronto».

### Task 8: Soglie del coach (tabella `soglie_atleta`) — dopo il sì del committente

**Files:**
- Create: `supabase/schema/soglie_atleta_2026-12-21.sql`, `…_indietro.sql`, `tools/verifica-soglie.sql`
- Create: `src/lib/soglieDb.js`, `src/components/corsa/analisi/FoglioSoglie.jsx`
- Modify: `SezioneCorsaAtleta.jsx` (riga «Soglie» e tocco sul valore della Forma)
- Test: `src/lib/__tests__/soglieDb.test.js`, `src/components/__tests__/FoglioSoglie.test.jsx`

**Interfaces:**
- Produces: tabella `soglie_atleta(athlete_id uuid primary key references athletes on delete cascade, fc_max int check 120–230, fc_soglia int check 100–220, passo_soglia_s int check 150–600, da text, aggiornato_il timestamptz default now())`; policy: select per `mio_atleta(athlete_id)` o `athlete_id = auth.uid()`; insert/update per `mio_atleta(athlete_id)` e non `demo@fleofit.it`; nel backup notturno. `leggiSoglie(supabase, athleteId) -> {…}|null` (tabella assente = null, nessun errore), `salvaSoglie(supabase, athleteId, valori) -> { ok, errore }`.

- [ ] **Step 1: Scrivere SQL, indietro e verifica** (casi: coach del suo atleta scrive; coach di un altro atleta no; atleta legge la sua e non scrive; demo non scrive; anon niente). **Fermarsi e mostrare il file al committente**; si prosegue solo col suo sì e dopo che l'ha applicato a mano (controllare l'URL del progetto `riyqtcssllupakjtoehj`).
- [ ] **Step 2: Test che falliscono** di `soglieDb` e del foglio (stima e valore del coach affiancati, «Stimato da N corse», «Scritto da … il …», campo vuoto = torna la stima).
- [ ] **Step 3–4:** implementare, passare. `soglieValide` del Task 1 riceve il valore del coach.
- [ ] **Step 5: Commit** «Analisi corsa: soglie scritte dal coach».

### Task 9: Memoria del progetto

**Files:**
- Create: `docs/memoria/analisi-corsa.md` (cosa c'è e dove, decisioni, script dell'interruttore e passi del committente)
- Modify: `CLAUDE.md` §11 (riga con `analisiCorsa.js`, `analisiCorsaDb.js`, `soglieDb.js`, `components/corsa/analisi/`), §4 (riga `soglie_atleta` e la nuova eccezione al §0-bis solo dopo l'applicazione), §8 se si aggiungono chiavi locali.

- [ ] **Step 1:** scrivere; **Step 2:** `npx vitest run src/lib/__tests__/analisiCorsa.test.js src/lib/__tests__/analisiCorsaDb.test.js src/lib/__tests__/periodoReport.test.js src/components/__tests__/SezioneCorsaAtleta.test.jsx src/components/__tests__/ListaCorsaSquadra.test.jsx src/components/__tests__/ConfrontoDueCorse.test.jsx` tutto verde; **Step 3:** commit «Memoria: analisi della corsa».
