# «Duplica settimana con IA» — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dalla scheda di un atleta, copiare una sua settimana nella settimana dopo, applicare le modifiche dette a parole dal coach (via IA, solo come mosse validate dal codice), mostrarla in bozza e assegnarla con un tocco.

**Architecture:** l'app copia i workout (logica pura in `src/lib/`). `ai-workout` riceve una modalità nuova `modo: 'mosse'` e restituisce **solo** un elenco di mosse; `applicaMosse` le applica sulla copia e scarta quelle non valide. La bozza vive in localStorage finché «Assegna settimana» crea `workouts` + `athlete_workouts` e chiama `send-reminders` come fa oggi il builder.

**Tech Stack:** React 19, Vitest, Supabase Edge Function (Deno), Gemini 2.5 Flash con riserva Groq.

**Spec:** `docs/superpowers/specs/2026-12-06-duplica-settimana-ia-design.md`

## Global Constraints

- Nessuna migrazione, nessuna policy: solo `workouts` e `athlete_workouts` (CLAUDE.md §0-bis).
- `ai-workout` resta compatibile: senza `modo: 'mosse'` risponde esattamente come oggi.
- Le cinque mosse: `valore`, `esercizio`, `tipo`, `aggiungi`, `togli`. Qualsiasi altro `tipo` → scartata.
- Esercizi nuovi solo se esistono: Hyrox `trovaEsercizio` (`src/lib/leggiWorkout.js`), Gym `trovaEsercizioGym` (`src/lib/eserciziGym.js`).
- Valori in su o in giù, in percentuale o assoluti. Arrotondamenti: ripetizioni intere, kg al mezzo chilo, passo al secondo; ritmi fra `2:00` e `10:00 /km`. Le zone (`Z1`–`Z5`, `Libero`, `Gara`, …) non cambiano con una percentuale: la mossa si scarta col motivo «una zona non si cambia in percentuale».
- Copia pulita: niente atleti, niente note di esecuzione, `coach_notes` copiate solo per Custom (dove sono il contenuto). Titolo: nome originale senza codice + codice ricalcolato (`separaCodice`, `codiceWorkout`, `unisciCodice`). Eventi (`sections.isEvent`) esclusi.
- RPE solo con `rpeDichiarato` (`src/lib/rpe.js`), gradimento con `gradimentoDi` (`src/lib/gradimento.js`). Mai uno zero inventato: dato mancante = «—».
- localStorage solo con `leggiJson`/`scriviJson` (`src/lib/offlineQueue.js`). Chiave: `pushfit_bozza_settimana_<athleteId>`.
- Settimana da lunedì (`weekStartsOn: 1`). Modali con `createPortal`, stile dei fogli esistenti (quello di «Genera con IA»), X con `aria-label="Chiudi"`, nessun `alert()`.
- Testi in italiano. Ogni test nuovo va visto fallire rompendo il codice che copre.
- Il deploy di `ai-workout` colpisce web e app: si fa solo dopo il sì del committente.

## Review Focus

1. **L'IA indica un elemento che non c'è** (giorno senza workout, blocco 7 di 3): la mossa va scartata con un motivo, le altre applicate. → test in Task 2.
2. **Due mosse sullo stesso workout, una che toglie un blocco prima di un'altra che lo modifica**: gli indici si riferiscono sempre alla copia **originale**, non a quella già modificata. → test in Task 2 (si applicano prima valore/esercizio/tipo, poi aggiungi, poi togli dall'indice più alto).
3. **Risposta IA illeggibile o vuota**: la bozza resta la copia identica, con l'avviso «L'IA non ha risposto: copia senza modifiche». → test in Task 3 (`mosseDaTesto` → `null`) e Task 5.
4. **Settimana di partenza senza workout** (solo eventi o vuota): il bottone dice «Niente da copiare» e non chiama l'IA. → test in Task 1.
5. **La settimana di arrivo ha già workout**: si aggiungono, e l'anteprima lo dice («Lunedì ha già 1 workout»). → test in Task 1.

---

### Task 1: Leggere e copiare la settimana

**Files:**
- Create: `src/lib/duplicaSettimana.js`
- Test: `src/lib/__tests__/duplicaSettimana.test.js`

**Interfaces:**
- Consumes: righe come quelle di `AthleteDetail` (`{ id, completed_date, notes, status, workouts: { id, title, sections, coach_notes } }`).
- Produces:
  - `vociSettimana(assegnazioni, lunedi: Date) -> Voce[]` con `Voce = { giorno: 0..6, data: 'yyyy-MM-dd', workoutId, titolo, sections, coachNotes, esecuzione: { stato: 'fatto'|'saltato'|'da fare', rpe: number|null, gradimento, note: string } }`, ordinate per data; eventi esclusi.
  - `copiaVoci(voci) -> VoceBozza[]` con `VoceBozza = { giorno, data /* +7 giorni */, nome /* senza codice */, sections /* clone profondo con id nuovi */, coachNotes /* solo Custom */ }`.
  - `giaOccupati(assegnazioni, lunediArrivo) -> Record<giorno, number>`.

- [ ] **Step 1: test che falliscono** — `vociSettimana` con l'esempio di Sara (lun lungo fatto RPE 7, mer ripetute fatte RPE 9 con nota, dom fartlek saltato, più un evento) → 3 voci, evento escluso, `rpe` null dove manca; settimana vuota → `[]`; `copiaVoci` sposta le date di 7 giorni anche a cavallo di mese, toglie il codice dal titolo, dà `id` nuovi a blocchi/esercizi/step/gruppi e non tocca l'oggetto di partenza; `giaOccupati` conta i workout già presenti nella settimana d'arrivo.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/duplicaSettimana.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare con `date-fns` (`addDays`, `format`, `startOfWeek` con `weekStartsOn: 1`), `rpeDichiarato`, `gradimentoDi`, `separaCodice`, e il testo delle note senza i marcatori (`senzaGradimento` e la pulizia RPE di `rpe.js`).
- [ ] **Step 4:** test verdi; rompere a mano lo spostamento di 7 giorni e vedere il test fallire.
- [ ] **Step 5:** commit «Duplica settimana: leggere e copiare la settimana».

### Task 2: Applicare le mosse

**Files:**
- Create: `src/lib/mosseSettimana.js`
- Test: `src/lib/__tests__/mosseSettimana.test.js`

**Interfaces:**
- Consumes: `VoceBozza[]` (Task 1).
- Produces:
  - Formato della mossa (lo stesso che l'IA scrive al Task 3):
    `{ tipo: 'valore', giorno, blocco, esercizio?, campo, percento? , valore? }` ·
    `{ tipo: 'esercizio', giorno, blocco, esercizio, nome }` ·
    `{ tipo: 'tipo', giorno, blocco, nuovo }` ·
    `{ tipo: 'aggiungi', giorno, blocco?, dopo?: number, elemento: object }` (con `blocco` aggiunge un esercizio a quel blocco, senza aggiunge un blocco/fase/gruppo) ·
    `{ tipo: 'togli', giorno, blocco, esercizio? }`.
    `blocco` è l'indice in `blocks` (Hyrox), `steps` (Running) o `gym` (Gym); `esercizio` l'indice in `exercises`/`esercizi`.
  - `cambiaNumero(valore: string, campo: string, { percento?, valore? }) -> { ok: true, valore } | { ok: false, motivo }`
  - `applicaMosse(bozza: VoceBozza[], mosse: object[]) -> { bozza: VoceBozza[], fatte: Mossa[], scartate: { mossa, motivo }[] }`
  - `descriviMossa(mossa, bozza) -> string` (es. «Mer · Blocco 2: Sled Push → Burpees»).

- [ ] **Step 1: test che falliscono**, con questi casi esatti:
  - `cambiaNumero('4:30 /km', 'pace', { percento: 10 })` → `'4:05 /km'` (più intenso = più veloce, al secondo); `{ percento: -10 }` → `'5:00 /km'` (sempre secondi ÷ (1 + percento/100)); un ritmo che andrebbe sotto `2:00` → `ok: false`.
  - `cambiaNumero('Z3', 'pace', { percento: 10 })` → `ok: false`, motivo «una zona non si cambia in percentuale»; `{ valore: 'Z4' }` → `'Z4'`.
  - `cambiaNumero('15', 'reps', { percento: 10 })` → `'17'` (arrotondato all'intero, almeno +1); `cambiaNumero('9', 'kg', { percento: 10 })` → `'10'` (mezzo chilo: 9,9 → 10); `'500m'`/`'10 min'`/`'5 km'`/`'1:30'` conservano l'unità.
  - Hyrox: `esercizio` Sled Push (500m) → Burpees: il campo passa da `meters` a `reps` (Burpees senza numero prende quello predefinito del picker), `intensity` e `notes` restano; nome inesistente → scartata «esercizio non nel picker».
  - Gym: `esercizio` usa `cambiaEsercizioGym` (`src/lib/gym.js`); `tipo` su un gruppo usa `spostaInFase`.
  - Hyrox `tipo` usa `cambiaTipoBlocco` (`src/lib/cambiaTipoBlocco.js`); tipo non ammesso → scartata.
  - `aggiungi` blocco Hyrox passa da `preparaBlocchiIA`, fase da `preparaFasiIA` (`src/lib/blocchiIA.js`), gruppo da `preparaGymIA` (`src/lib/gym.js`); se la preparazione lo svuota → scartata.
  - Indici fuori range, giorno senza voce, Custom con mosse su blocchi, `tipo` sconosciuto → scartate col motivo; le altre applicate.
  - Review Focus 2: `togli` blocco 0 e `valore` sul blocco 2 nello stesso giorno → il valore finisce sul blocco che **era** il 2.
  - `applicaMosse` non muta la bozza ricevuta.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/mosseSettimana.test.js` → FAIL.
- [ ] **Step 3:** implementare. Ordine d'applicazione per giorno: prima `valore`/`esercizio`/`tipo` (indici originali), poi `aggiungi`, poi `togli` dall'indice più alto. Per l'adattamento dei campi Hyrox estrarre da `CreateWorkout.jsx` (funzione `quantita` dentro il picker) una funzione pura `campiPerEsercizio(nome, { meters, reps })` in `src/lib/esercizi.js` che usa `isDistance`/`isHybrid`/`isTimed`, e farla usare anche al picker (stesso comportamento, test esistenti verdi). Le ripetute della corsa si leggono con `partiRipetuta` (`src/lib/ripetute.js`) e, se toccate, si riscrivono anche `run*`/`rec*`.
- [ ] **Step 4:** `npm test` verde; rompere l'ordine d'applicazione e vedere fallire il test del Review Focus 2.
- [ ] **Step 5:** commit «Duplica settimana: le mosse applicate e controllate».

### Task 3: `ai-workout` in modalità «mosse»

**Files:**
- Modify: `supabase/functions/ai-workout/regole.ts` (nuove `promptMosse`, `mosseDaTesto`, `MASSIMO_MOSSE = 60`)
- Modify: `supabase/functions/ai-workout/index.ts` (ramo `body.modo === 'mosse'` prima della generazione)
- Test: `src/lib/__tests__/iaMosse.test.js` (importa `regole.ts` come fanno già `iaCategorie.test.js` ed `erroreIA.test.js`)

**Interfaces:**
- Richiesta: `{ modo: 'mosse', prompt: string, settimana: { giorno, categoria, contenuto }[] }`, dove `contenuto` è `blocchiPerIA`/`fasiPerIA`/l'equivalente Gym (senza `id`).
- Risposta: `{ modo: 'mosse', mosse: Mossa[] }` oppure `{ error }` come oggi.
- `promptMosse(settimana, frase) -> string`; `mosseDaTesto(testo) -> Mossa[] | null` (accetta `{ "mosse": [...] }` o un array; scarta voci non oggetto; tronca a `MASSIMO_MOSSE`; testo illeggibile → `null`).

- [ ] **Step 1: test che falliscono** — `promptMosse` contiene il formato delle cinque mosse, la regola «non inventare workout né giorni», la regola sulle percentuali («restituisci `percento`, non calcolare tu il numero») e i nomi degli esercizi ammessi; `mosseDaTesto` sui casi: oggetto, array, JSON rotto → `null`, 80 mosse → 60.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/iaMosse.test.js` → FAIL.
- [ ] **Step 3:** implementare; in `index.ts` il ramo usa la stessa catena Gemini → riserva Groq (`richiestaGroq` con risposta JSON) e la stessa trascrizione audio già presente sopra. Senza `modo` nulla cambia.
- [ ] **Step 4:** test verdi; `deno check supabase/functions/ai-workout/index.ts` senza errori.
- [ ] **Step 5:** commit «ai-workout: la modalità mosse» (**non** pubblicare).

### Task 4: Bozza e assegnazione

**Files:**
- Create: `src/lib/bozzaSettimana.js`
- Test: `src/lib/__tests__/bozzaSettimana.test.js` (con `src/test/fintoSupabase.js`)

**Interfaces:**
- Produces:
  - `leggiBozza(athleteId)`, `salvaBozza(athleteId, { daLunedi, voci, fatte, scartate })`, `cancellaBozza(athleteId)`; chiave `pushfit_bozza_settimana_<athleteId>`.
  - `assegnaSettimana(supabase, athleteId, voci) -> { creati: number, errori: string[] }`: per ogni voce inserisce `workouts` (`{ title: unisciCodice(nome, codiceWorkout(sections)), date, sections: { ...sections, durataStimata: durataStimataReale(sections) }, coach_notes }`), poi `athlete_workouts` (`status: 'pending'`, `completed_date: data`), poi `send-reminders` `{ mode: 'immediate', record_id }` come in `CreateWorkout`. Titolo vuoto → `generaTitolo(data, await titoliDelGiorno(...))`.

- [ ] **Step 1: test che falliscono** — tre voci → tre `workouts`, tre `athlete_workouts`, tre chiamate `send-reminders`; un insert che fallisce non ferma gli altri ed è in `errori`; la bozza si cancella solo se `errori` è vuoto; `salvaBozza`/`leggiBozza` vanno e tornano.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** verde, rompere l'invio della notifica e vederlo fallire. **Step 5:** commit «Duplica settimana: bozza e assegnazione».

### Task 5: Il foglio «Duplica settimana con IA»

**Files:**
- Create: `src/components/FoglioDuplicaSettimana.jsx`
- Modify: `src/components/CalendarioAtleta.jsx` (prop nuova `onDuplica(lunedi: Date)`, bottone «Duplica settimana con IA» nella testata della settimana mostrata, solo se la prop c'è)
- Modify: `src/pages/AthleteDetail.jsx` (passa `onDuplica` solo per lo staff; aprire il foglio; dopo l'assegnazione rilegge `workouts`)
- Test: `src/components/__tests__/FoglioDuplicaSettimana.test.jsx` (con `src/test/montaPagina.jsx`)

**Interfaces:**
- `<FoglioDuplicaSettimana athleteId nome assegnazioni lunedi onChiudi onAssegnata />`
- Consumes: Task 1, 2, 4; chiama `supabase.functions.invoke('ai-workout', { body: { modo: 'mosse', prompt, settimana } })`.

Stati del foglio, in ordine:
1. **Partenza**: titolo «Duplica settimana», sottotitolo «dal {lun} al {dom} → settimana dopo»; per ogni voce una riga con giorno, nome, categoria (colore della categoria) ed esecuzione («Fatto · RPE 7 · "ultime due a fatica"», «Saltato», «—» dove manca); campo testo + dettatura (`useDettatura`) con segnaposto «Es. +10% di intensità, mercoledì la slitta diventa burpees». Bottone «Prepara la bozza» (con frase vuota = copia identica, senza IA). Senza voci: «Niente da copiare in questa settimana» e nessun bottone.
2. **Attesa**: l'orb dell'attesa IA **non** si importa qui (CLAUDE.md §2: `thinking-orbs` solo da `CreateWorkout`); si usa lo stesso indicatore del foglio IA leggero già condiviso, o uno spinner con «Sto preparando la settimana…» e «Annulla».
3. **Anteprima**: le voci della bozza per giorno, le mosse fatte (`descriviMossa`), le scartate con motivo in un riquadro a parte, gli avvisi `giaOccupati`. Ogni voce ha «Ritocca» (Task 6). Bottoni «Assegna settimana» (giallo brand) e «Annulla» (cancella la bozza).
4. Dopo l'assegnazione: `vibraSuccesso`, chiusura, `onAssegnata()`. Errori via `CustomAlert`.

Riaprendo il foglio con una bozza salvata per quell'atleta si riparte dall'anteprima.

- [ ] **Step 1: test che falliscono** — partenza con l'esempio di Sara mostra «Saltato» sul fartlek; frase vuota → nessuna chiamata a `ai-workout` e anteprima identica; risposta con una mossa valida e una scartata → entrambe visibili; risposta con `error` → anteprima identica con l'avviso «L'IA non ha risposto: copia senza modifiche»; «Assegna settimana» chiama `assegnaSettimana`; settimana vuota → nessun bottone.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementare. **Step 4:** `npm test` verde. **Step 5:** commit «Duplica settimana: il foglio».

### Task 6: «Ritocca» nel builder

**Files:**
- Modify: `src/pages/CreateWorkout.jsx`
- Test: `src/pages/__tests__/` (il file di test del builder già presente, o nuovo `CreateWorkout.bozza.test.jsx`)

**Interfaces:**
- Rotta: `/create?bozza_settimana=<athleteId>&voce=<indice>`. Il builder carica `sections`, nome e data dalla bozza (Task 4 `leggiBozza`) invece che dal database. «Salva workout» riscrive quella voce nella bozza con `salvaBozza` e torna indietro (`navigate(-1)`), **senza** scrivere su Supabase, senza assegnare, senza toccare `pushfit_workout_draft`.

- [ ] **Step 1: test che falliscono** — aperto con quei parametri mostra i blocchi della voce; salvare non chiama `supabase.from('workouts')` e aggiorna la bozza; voce inesistente → torna indietro con un avviso.
- [ ] **Step 2–4:** FAIL → implementare (leggere prima `docs/memoria/crea-workout.md`, «salvataggio e bozza») → `npm test` verde.
- [ ] **Step 5:** commit «Duplica settimana: ritocca una voce nel builder».

### Task 7: Prova, memoria, pubblicazione della funzione

**Files:**
- Create: `docs/memoria/duplica-settimana.md`
- Modify: `CLAUDE.md` (§8 la chiave `pushfit_bozza_settimana_<athleteId>`; §11 la riga dei file nuovi), `BACKLOG.md` se serve.

- [ ] **Step 1:** `npm test` e `npx eslint src/lib/duplicaSettimana.js src/lib/mosseSettimana.js src/lib/bozzaSettimana.js src/components/FoglioDuplicaSettimana.jsx` senza errori nuovi; `npm run build` e controllare i pesi del §2 (`index` vicino a 616 KB, `CreaWorkoutUI` ~12 KB, `WorkoutDetail` invariato).
- [ ] **Step 2:** `npm run demo`, scheda di un atleta con una settimana piena, provare: copia identica, frase con le mosse (con la funzione non pubblicata deve comparire l'avviso e la copia identica), «Ritocca», «Annulla». Ripetere a larghezza desktop. Screenshot.
- [ ] **Step 3:** scrivere `docs/memoria/duplica-settimana.md` (cosa fa, formato delle mosse, perché A e non B, trappole trovate) e aggiornare `CLAUDE.md`.
- [ ] **Step 4:** commit «Duplica settimana: memoria».
- [ ] **Step 5:** **chiedere al committente** il sì per `supabase functions deploy ai-workout` (colpisce web e app); solo dopo il sì, pubblicare e provare la frase dell'esempio di Sara sulla demo collegata o su un atleta di prova.
