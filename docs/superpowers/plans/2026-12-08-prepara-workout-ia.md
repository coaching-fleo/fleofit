# Prepara più workout con IA — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dalla scheda di un atleta il coach descrive in una frase più workout con i loro giorni; una sola richiesta all'IA li prepara in bozza; il coach li controlla e li assegna.

**Architecture:** nuovo `modo: 'piu'` additivo in `ai-workout` (Gemini, riserva Groq, dietro un punto unico `_shared/iaJson.ts`). Nel client un modulo puro trasforma la risposta in voci di bozza (stesso formato delle voci di Duplica settimana), un altro controlla che quello che il coach ha dettato si ritrovi; il foglio `FoglioPreparaWorkout` riusa cornice, Ritocca e assegnazione di Duplica.

**Tech Stack:** React 19, Vitest, Supabase Edge Functions (Deno/TS), Gemini 2.5 Flash + Groq.

**Spec:** `docs/superpowers/specs/2026-12-08-prepara-workout-ia-design.md`. Leggere anche `docs/memoria/duplica-settimana.md` e `docs/memoria/ricerca.md` (9-duplica-dall-ia).

## Global Constraints

- Schema del database congelato: solo `workouts` e `athlete_workouts`, nessuna migrazione.
- `ai-workout`: senza `modo` (o con `modo: 'mosse'`) risponde **esattamente** come oggi. Il deploy si fa **solo col sì del committente**.
- Massimo **7** workout per richiesta (`MASSIMO_WORKOUT_PIU = 7`); oltre, `troncati` col numero scartato.
- Date: da **oggi** fino a **12 settimane** dopo il lunedì della settimana in corso (`SETTIMANE_MASSIME = 12`, come Duplica). «martedì» = il prossimo martedì da oggi, **oggi escluso**; «oggi» = oggi.
- Il nome dell'atleta **non** va all'IA.
- Chiave della bozza: `pushfit_bozza_workout_<athleteId>`; la frase passata dalla ricerca: `sessionStorage` `pushfit_prepara_frase_<athleteId>`.
- Foglio pigro da `AthleteDetail`, cornice `CorniceFoglio`, X con `aria-label="Chiudi"`; niente `thinking-orbs`/`border-beam`.
- Testi dell'interfaccia in italiano. Titolo del foglio: «Prepara workout». Bottone finale: «Assegna N workout» (1 → «Assegna 1 workout»). Marcatori: «✨ aggiunto dall'IA», «✨ tutto dall'IA», «✨ giorno scelto dall'IA». Avviso di controllo: «Non ritrovo nel workout: <cose>».
- Regola 5-bis: ogni categoria di `CATEGORIE_IA` deve essere accettata dal modo `piu` (test che fallisce finché ne manca una).
- Ogni test nuovo si vede fallire prima (CLAUDE.md §9).

## Review Focus

1. **Oggi è martedì e il coach dice «martedì»** → il martedì della settimana dopo, mai oggi. Test in Task 3.
2. **L'IA restituisce una categoria `Event` o sconosciuta, o un contenuto vuoto** → voce scartata con motivo in `scartate`, mai sparita in silenzio. Test in Task 3.
3. **Risposta illeggibile o IA giù** → il foglio torna in partenza con la frase intatta e un errore; nessuna bozza scritta. Test in Task 5.
4. **Il coach detta 9 workout** → 7 in bozza, avviso «2 workout non preparati: massimo 7 per volta». Test in Task 2 (server) e Task 3 (avviso).
5. **Ritocca dopo che la bozza è stata rifatta** → il builder non riscrive una voce diversa (errore «La bozza è cambiata…»), come per Duplica. Test in Task 4.

---

### Task 1: La bozza di «Prepara workout» e l'assegnazione condivisa

**Files:**
- Create: `src/lib/bozzaWorkout.js`
- Modify: `src/lib/bozzaSettimana.js` (`assegnaSettimana`)
- Test: `src/lib/__tests__/bozzaWorkout.test.js`, `src/lib/__tests__/bozzaSettimana.test.js` (esistente, deve restare verde)

**Interfaces:**
- Produces:
  - `leggiBozzaWorkout(athleteId) → bozza|null`, `salvaBozzaWorkout(athleteId, bozza)`, `cancellaBozzaWorkout(athleteId)`; bozza = `{ frase: string, creata: string (ISO), voci: Voce[], avvisi: string[], scartate: {frase, motivo}[] }`.
  - `Voce` = `{ data: 'yyyy-MM-dd', nome: string, sections: object, coachNotes: string, frase: string, aggiunte: string[], mancanti: string[], giornoDaIA: boolean }` — compatibile con le voci di Duplica (`data`, `nome`, `sections`, `coachNotes`).
  - `DEPOSITO_WORKOUT = { leggi, salva, cancella }` e, in `bozzaSettimana.js`, `DEPOSITO_SETTIMANA` con le funzioni attuali.
  - `assegnaSettimana(supabase, athleteId, voci, deposito = DEPOSITO_SETTIMANA)`: identica a oggi, ma a fine giro cancella/riscrive tramite `deposito`.

- [ ] **Step 1: test** `bozzaWorkout.test.js`: salva e rilegge una bozza sotto `pushfit_bozza_workout_a1`; `cancellaBozzaWorkout('a1')` la toglie; non tocca `pushfit_bozza_settimana_a1`. Più: `assegnaSettimana(fintoSupabase, 'a1', voci, DEPOSITO_WORKOUT)` con tutto a buon fine cancella la bozza workout e **non** quella settimana (usare `src/test/fintoSupabase.js`).
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/bozzaWorkout.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** scrivere `bozzaWorkout.js` (stessi `leggiJson`/`scriviJson`) e aggiungere il parametro `deposito` ad `assegnaSettimana`.
- [ ] **Step 4:** `npx vitest run src/lib/__tests__/bozzaWorkout.test.js src/lib/__tests__/bozzaSettimana.test.js` → PASS.
- [ ] **Step 5: commit** `git add src/lib/bozzaWorkout.js src/lib/bozzaSettimana.js src/lib/__tests__/bozzaWorkout.test.js` — «Prepara workout: la bozza e l'assegnazione condivisa».

### Task 2: `ai-workout` col modo `piu` e il punto unico dell'IA

**Files:**
- Create: `supabase/functions/_shared/iaJson.ts`
- Modify: `supabase/functions/ai-workout/regole.ts`, `supabase/functions/ai-workout/index.ts`
- Test: `src/lib/__tests__/iaPiu.test.js`

**Interfaces:**
- Produces (in `regole.ts`):
  - `MASSIMO_WORKOUT_PIU = 7`, `LUNGHEZZA_MASSIMA_FRASE = 4000`.
  - `promptPiu(frase: string, oggi: string /* yyyy-MM-dd */): string` — contiene: la data di oggi col giorno della settimana in italiano; le `istruzioni` di **ogni** voce di `CATEGORIE_IA`; le regole «copia alla lettera numeri, esercizi, pesi, tempi detti dal coach; completa solo quello che manca; elenca in `aggiunte` ogni cosa aggiunta; un giorno della settimana nominato = il prossimo da oggi, oggi escluso; senza giorno scegli tu e metti `giornoDaIA: true`; mai più di 7»; il formato di risposta.
  - Formato di risposta: `{"workout":[{"data":"yyyy-MM-dd","categoria":"Hyrox|Running|Gym|Custom","titolo":"","frase":"<pezzo della richiesta>","contenuto":<come la chiave della categoria: array o {"testo":…}>,"aggiunte":["…"],"giornoDaIA":false}],"nonCapito":["…"]}`.
  - `piuDaTesto(testo: unknown): { workout: object[]; nonCapito: string[]; troncati: number } | null` — JSON non valido o senza array `workout` → `null`; tronca a 7.
  - `richiestaPiuGroq(prompt: string, modello: string)` — come `richiestaMosseGroq`.
- Produces (in `_shared/iaJson.ts`): `chiediJson({ prompt, richiestaGroq }): Promise<{ testo: string }>` — Gemini 2.5 Flash con `responseMimeType: application/json`, se `daRipiegare(stato)` passa a Groq (`chatGroq`), altrimenti lancia `Error(messaggioErrore(stato))`. Unico posto da cambiare per passare a Claude (commento in testa).
- `index.ts`: con `body.modo === 'piu'` → controlla `prompt` (≤ `LUNGHEZZA_MASSIMA_FRASE`) e `body.oggi` (formato data, se no la data UTC), chiama `chiediJson`, risponde `{ modo: 'piu', workout, nonCapito, troncati }`; `piuDaTesto` null → errore «L'IA ha risposto in un formato illeggibile: riprova.». Il ramo sta **prima** della categoria, accanto a `mosse`; i rami esistenti non cambiano.

- [ ] **Step 1: test** `iaPiu.test.js`:
  - `promptPiu('martedì SkiErg 1000 m', '2026-12-08')` contiene la frase, `2026-12-08`, «martedì», e per ogni chiave di `CATEGORIE_IA` le sue `istruzioni` (regola 5-bis);
  - `piuDaTesto` su un JSON con 9 workout → 7 e `troncati: 2`; su `'non json'` → `null`; su `{"workout":"x"}` → `null`; senza `nonCapito` → `[]`;
  - `richiestaPiuGroq(p, 'm')` ha `model: 'm'` e `response_format: { type: 'json_object' }`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/iaPiu.test.js` → FAIL.
- [ ] **Step 3:** implementare in `regole.ts`, `_shared/iaJson.ts`, ramo in `index.ts`.
- [ ] **Step 4:** `npx vitest run src/lib/__tests__/iaPiu.test.js src/lib/__tests__/iaMosse.test.js src/lib/__tests__/iaCategorie.test.js` → PASS; `deno check supabase/functions/ai-workout/index.ts` (se `deno` c'è) senza errori.
- [ ] **Step 5: commit** — «ai-workout: il modo piu (non pubblicato)». ⚠️ **Nessun deploy** in questo task.

### Task 3: Dalla risposta dell'IA alle voci, e il controllo di ciò che è stato dettato

**Files:**
- Create: `src/lib/preparaWorkout.js`, `src/lib/controlloFrase.js`
- Test: `src/lib/__tests__/preparaWorkout.test.js`, `src/lib/__tests__/controlloFrase.test.js`

**Interfaces:**
- Consumes: `IA_PER_CATEGORIA` (`src/lib/iaCategorie.js`: `prepara`), `trovaEsercizio` (`leggiWorkout.js`), `trovaEsercizioGym` (`eserciziGym.js` o dov'è), `Voce` del Task 1.
- Produces:
  - `dataDelGiorno(nome: string, oggi: Date) → 'yyyy-MM-dd'|null` — «lunedì»…«domenica» = prossimo, oggi escluso; «oggi», «domani», «dopodomani». (Usata dal controllo delle date dell'IA: se la frase nomina un giorno e la data dell'IA non coincide, vince il giorno nominato e si aggiunge l'avviso «Data corretta: <giorno>».)
  - `vociDaRisposta(risposta, oggi: Date) → { voci: Voce[], scartate: {frase, motivo}[], avvisi: string[] }`:
    - categoria non in `IA_PER_CATEGORIA` (anche `Event`) → scartata, motivo «Categoria non preparabile: X»;
    - `prepara(contenuto)` vuoto → scartata, «L'IA non ha scritto il contenuto»;
    - data non valida, nel passato o oltre 12 settimane → scartata con motivo;
    - Custom: `sections = { category: 'Custom', isAutonomous: true, intensity: '5' }`, testo in `coachNotes`; le altre: `sections = { category, intensity: '5', [chiave]: preparato }`;
    - `mancanti = mancantiNelWorkout(frase, sections, coachNotes)`;
    - voci ordinate per data; `troncati > 0` → avviso «N workout non preparati: massimo 7 per volta»; ogni `nonCapito` → avviso «Non ho capito: …».
  - `mancantiNelWorkout(frase: string, sections: object, coachNotes: string) → string[]` — estrae dalla frase i numeri con unità (`\d+(?:[.,]\d+)?\s*(m|km|kg|min|′|'|sec|s|round|giri|×|x|cal)`) normalizzati («1.000 m» = «1000 m»), e gli esercizi riconosciuti dal picker; restituisce quelli che non compaiono nel contenuto serializzato. Numeri senza unità si ignorano (troppi falsi allarmi).

- [ ] **Step 1: test** `controlloFrase.test.js`: frase «4 round di 1000 m SkiErg, 20 wall ball da 6 kg» su blocchi che hanno SkiErg 1000m, Wall Balls 20 reps, kg '9' → `['6 kg']`; tutto presente → `[]`; «1.000 m» trovato come `1000m`; esercizio assente («Sled Push» non nei blocchi) → contiene `'Sled Push'`; Custom: cerca in `coachNotes`.
- [ ] **Step 2: test** `preparaWorkout.test.js` (oggi = martedì 2026-12-08): `dataDelGiorno('martedì', oggi)` → `'2026-12-15'`; `'oggi'` → `'2026-12-08'`; `'domani'` → `'2026-12-09'`; risposta con Hyrox + Running + Event → 2 voci ordinate e 1 scartata «Categoria non preparabile: Event»; data `2026-12-01` → scartata; `troncati: 2` → avviso esatto; Custom finisce in `coachNotes` con `isAutonomous: true`; `giornoDaIA` portato nella voce.
- [ ] **Step 3:** `npx vitest run src/lib/__tests__/controlloFrase.test.js src/lib/__tests__/preparaWorkout.test.js` → FAIL.
- [ ] **Step 4:** implementare i due moduli.
- [ ] **Step 5:** stessi test → PASS. Romperne uno apposta (es. togliere il filtro `Event`) e vederlo fallire, poi ripristinare.
- [ ] **Step 6: commit** — «Prepara workout: dalle risposte dell'IA alle voci, col controllo del dettato».

### Task 4: «Ritocca» anche sulla bozza di Prepara workout

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` (`CreateWorkout`, `Costruttore`, `salvaRitocco`)
- Test: `src/pages/__tests__/` — aggiungere al test esistente della Ritocca di Duplica (cercarlo con `grep -rl bozza_settimana src/**/__tests__`) i casi nuovi.

**Interfaces:**
- Consumes: `DEPOSITO_WORKOUT`, `DEPOSITO_SETTIMANA` (Task 1).
- Produces: rotta `/create?bozza_workout=<athleteId>&voce=<i>`. Il builder sceglie il deposito dal parametro (`bozza_settimana` → settimana, `bozza_workout` → workout). Il controllo «bozza cambiata» confronta `daLunedi` per la settimana e `creata` per la bozza workout, più la `data` della voce come oggi. Uscita: `indietro()` verso `/athletes/<id>` come oggi.

- [ ] **Step 1: test**: aperta con `bozza_workout=a1&voce=1`, salvare riscrive solo la voce 1 di `pushfit_bozza_workout_a1` e non tocca `pushfit_bozza_settimana_a1`; se nel frattempo `creata` è cambiata → messaggio «La bozza è cambiata: riapri dalla scheda dell'atleta.» e nessuna scrittura (Review Focus 5); i casi esistenti di `bozza_settimana` restano verdi.
- [ ] **Step 2:** eseguire il test → FAIL.
- [ ] **Step 3:** introdurre in cima a `Costruttore` un `depositoRitocco` (`{ deposito, athleteId, chiaveConfronto }`) e usarlo nei punti che oggi chiamano `leggiBozza`/`salvaBozza` per la Ritocca; la `key` di `CreateWorkout` considera anche `bozza_workout`.
- [ ] **Step 4:** test → PASS; `npx vitest run src/pages` → nessuna regressione.
- [ ] **Step 5: commit** — «Ritocca anche sulla bozza di Prepara workout».

### Task 5: Il foglio «Prepara workout»

**Files:**
- Create: `src/components/FoglioPreparaWorkout.jsx`
- Test: `src/components/__tests__/FoglioPreparaWorkout.test.jsx`

**Interfaces:**
- Consumes: Task 1 (bozza, `assegnaSettimana(..., DEPOSITO_WORKOUT)`), Task 3 (`vociDaRisposta`), `CorniceFoglio`, `useDettatura`, `Puntini`, `CustomDatePicker`, `giaOccupati`-style conteggio per giorno (scrivere `occupatiPerData(assegnazioni) → { 'yyyy-MM-dd': n }` dentro `preparaWorkout.js` se serve, con un test).
- Produces: `export default function FoglioPreparaWorkout({ athleteId, nome, assegnazioni = [], fraseIniziale = '', onChiudi, onAssegnata, laterale = false, oggi, servizi })` — `servizi.invoca(body)` iniettabile per i test (default: `supabase.functions.invoke('ai-workout', { body })`).

Comportamento (stati come `FoglioDuplicaSettimana`, da tenere accanto come riferimento):
- **partenza**: textarea (riempita con `fraseIniziale`), microfono, nota «Quello che dici si copia com'è, il resto lo completa l'IA», «Prepara» (spento a frase vuota). Con una bozza salvata si apre in **anteprima**; se tutte le sue date sono passate, avviso con solo «Ricomincia».
- **attesa**: `Puntini` + «Annulla» (la risposta in volo poi non conta, come `giro` in Duplica). Corpo: `{ modo: 'piu', prompt: frase, oggi: 'yyyy-MM-dd' }`.
- **errore** (rete, formato illeggibile, zero voci): torna a partenza con la frase intatta e `CustomAlert` col messaggio; nessuna bozza (Review Focus 3).
- **anteprima**: per voce, ordinate per data: data come bottone → `CustomDatePicker` (oggi … +12 settimane; cambiare data salva la bozza e azzera `giornoDaIA`), pillola categoria coi colori di `src/lib/colori.js`, nome, riassunto (riusare la riga del contenuto che usa l'anteprima di Duplica), «✨ aggiunto dall'IA: …» per ogni `aggiunta` («✨ tutto dall'IA» se il contenuto non ha niente dalla frase, cioè la frase della voce ha meno di 4 parole oltre al giorno e alla categoria — scelta del builder se serve un criterio migliore), «✨ giorno scelto dall'IA» se `giornoDaIA`, riquadro d'avviso «Non ritrovo nel workout: …» se `mancanti`, «Già N workout quel giorno» se occupato, «Ritocca» (salva la bozza, segna la voce di cronologia come fa Duplica con `state.preparaWorkout: athleteId`, poi `/create?bozza_workout=…&voce=i`) e «Togli». In alto gli `avvisi` e le `scartate` col motivo. In fondo «Annulla» (cancella la bozza) e «Assegna N workout» (spento a zero voci); a fine assegnazione `onAssegnata({ creati, errori })`.
- La X e il velo chiudono e **tengono** la bozza.

- [ ] **Step 1: test** con `servizi.invoca` finto: frase → «Prepara» → anteprima con 2 voci e la scartata col motivo; «Togli» lascia «Assegna 1 workout»; «Annulla» cancella `pushfit_bozza_workout_<id>`; `invoca` che lancia → torna a partenza con la frase intatta e nessuna bozza; bozza salvata con date passate → solo «Ricomincia»; voce con `mancanti: ['6 kg']` mostra «Non ritrovo nel workout: 6 kg».
- [ ] **Step 2:** `npx vitest run src/components/__tests__/FoglioPreparaWorkout.test.jsx` → FAIL.
- [ ] **Step 3:** implementare il foglio.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: commit** — «Prepara workout: il foglio».

### Task 6: Le due porte — menu della scheda e «Chiedi all'IA»

**Files:**
- Modify: `src/pages/AthleteDetail.jsx` (`vociMenu`, stato del foglio, `?prepara=`, ritorno da Ritocca), `src/lib/ricercaCoach.js` (`SCHERMATE`, `apri`), `src/lib/dialogoRicerca.js` (dichiarazione di `apri`, istruzioni), `src/lib/rigaRicerca.js` (`esempiAtleta`)
- Test: `src/lib/__tests__/ricercaCoach.test.js` (esistente), test della scheda atleta esistente che copre `?duplica=` (estenderlo)

**Interfaces:**
- Consumes: `FoglioPreparaWorkout` (Task 5).
- Produces:
  - `apri(dati, { schermata: 'prepara_workout', atleta, testo })` → scrive `testo` in `sessionStorage['pushfit_prepara_frase_<id>']` e torna il percorso `/athletes/<id>?prepara=1`; serve l'atleta (altrimenti l'errore «Serve il nome dell'atleta.»).
  - Dichiarazione: `testo` = «la richiesta del coach su cosa preparare, con giorni e contenuti, copiata senza riassumere». Istruzioni: «Se il coach chiede di creare/preparare più workout, o un workout con contenuto e giorno, usa apri con schermata=prepara_workout; crea_workout solo per aprire il builder vuoto».
  - `AthleteDetail`: voce di menu «Prepara workout con IA» (icona `Sparkles`) sotto «Duplica settimana con IA», stessa condizione (`eStaff(role) && !isOwnProfile`); `?prepara=1` apre il foglio con `fraseIniziale` letta e **cancellata** da `sessionStorage`, poi toglie il parametro (stesso schema di `?duplica=`); torna aperto dopo Ritocca se `location.state.preparaWorkout === id` e la bozza c'è. Il foglio è `lazy`.
  - `esempiAtleta(nome)`: aggiungere in seconda posizione «Preparagli martedì un Hyrox e giovedì una corsa facile».

- [ ] **Step 1: test** `ricercaCoach.test.js`: `apri(dati, { schermata: 'prepara_workout', atleta: 'Sara', testo: 'martedì …' })` → percorso `/athletes/<id>?prepara=1` e la frase in `sessionStorage`; senza atleta → errore. Test della scheda: `?prepara=1` apre «Prepara workout» con la frase, e il parametro sparisce.
- [ ] **Step 2:** eseguire i test → FAIL.
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** `npm test` → tutto verde (contare i test e confrontare con il numero prima del lavoro).
- [ ] **Step 5: commit** — «Prepara workout: dal menu della scheda e da Chiedi all'IA».

### Task 7: Ambiente di prova, memoria e controllo finale

**Files:**
- Modify: il finto `ai-workout` dell'ambiente di prova (cercare dove `supabaseDemo.js` risponde a `functions.invoke('ai-workout'`) — risposta fissa al modo `piu` con tre workout (Hyrox dettagliato, Corsa con aggiunte, Gym «tutto dall'IA») e un `nonCapito`.
- Create: `docs/memoria/prepara-workout.md` (perché, come funziona, contratto `piu`, chiavi, stato del deploy).
- Modify: `CLAUDE.md` §8 (chiave `pushfit_bozza_workout_<athleteId>`) e §11 (riga per `preparaWorkout.js`, `controlloFrase.js`, `bozzaWorkout.js`, `FoglioPreparaWorkout`, `_shared/iaJson.ts` → `prepara-workout.md`); `docs/memoria/ricerca.md` (schermata `prepara_workout`).

- [ ] **Step 1:** risposta finta nel demo; `npm run demo`, scheda di un atleta → menu ⋯ → «Prepara workout con IA» → «Prepara» → anteprima con tre voci, Ritocca e ritorno, «Assegna 3 workout»: verificato nel browser di anteprima (`preview_start`), screenshot.
- [ ] **Step 2:** `npm run build` → nessun errore; `index` sotto 620 KB (il plugin `sorvegliaIndex` lo controlla) e il foglio in un chunk suo.
- [ ] **Step 3:** `npx eslint` sui file toccati → nessun problema nuovo.
- [ ] **Step 4:** scrivere la memoria e aggiornare CLAUDE.md.
- [ ] **Step 5: commit** — «Prepara workout: ambiente di prova e memoria».
- [ ] **Step 6:** chiedere al committente il sì per pubblicare `ai-workout` (`supabase functions deploy ai-workout`). Solo dopo il sì: deploy, poi una richiesta vera dal sito di preview, e annotare la versione in `prepara-workout.md`.
