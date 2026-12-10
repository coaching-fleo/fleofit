# Vista «Centro» per l'admin, centro demo e Atleti test — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `admin@pushfit.it` passa da Impostazioni fra Coach · Atleta · Centro; un centro vero «PUSHFIT Demo Box» si riempie di dati finti con uno script SQL; gli atleti test stanno in una vista a parte e fuori dai numeri.

**Architecture:** Nessuna modifica allo schema. Gli atleti test si riconoscono da un marcatore `[TEST]` in `athletes.notes`, letto e conservato da `src/lib/pausa.js` (l'unico file che legge e scrive quella nota). `escludiDallaRubrica` toglie i test da tutte le rubriche; la lista Atleti li mostra in un chip «Test». Lo switch vive in Impostazioni con la logica pura in `src/lib/vistaAdmin.js`. Lo script è SQL da eseguire a mano, provato prima sul Postgres locale di `tools/prova-centro/`.

**Tech Stack:** React 19, Vitest + jsdom, Supabase (Postgres), Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md`

## Global Constraints

- Schema congelato: niente tabelle, colonne, policy o funzioni nuove (CLAUDE.md §0, 0-bis).
- Il nome dell'app solo con `NOME_APP` (`src/lib/marchio.js`); il centro si chiama `` `${NOME_APP} Demo Box` ``.
- Lo switch a tre voci solo per l'email `admin@pushfit.it`; tutti gli altri staff tengono l'interruttore «Anteprima come atleta» com'è.
- Account test: email che finisce in `@test.pushfit.it`; marcatore `[TEST]` in testa alla nota, prima di un eventuale `[PAUSA…]`.
- Interfaccia e commenti in italiano; nessun `alert()`/`confirm()` nativo (CustomConfirm); aptica solo da `src/lib/aptica.js`.
- Ogni test nuovo va visto fallire rompendo apposta il codice che copre (CLAUDE.md §9).
- Niente commit durante il lavoro: li fa il committente con la fascia «Salva e pubblica». Niente `app:main`.

## Review Focus

1. Un atleta test **in pausa**: la nota `[TEST]\n[PAUSA: d]\ntesto` resta test e in pausa dopo ogni salvataggio (togli pausa, metti pausa, modifica profilo) → test in Task 1 e Task 2.
2. Il coach scrive a mano «[TEST]» in mezzo alla nota: non è un atleta test (il marcatore conta solo in testa) → test in Task 1.
3. `admin@pushfit.it` in anteprima atleta (`role === 'athlete'`): la riga Vista c'è ancora e mostra «Atleta» attiva → test in Task 3.
4. Interruttore `centro` spento: la voce Centro è disattivata e non crea niente → test in Task 3.
5. Script rilanciato due volte: nessuna prenotazione, iscrizione, classe o riga `athlete_workouts` doppia, posti mai superati → controllo in Task 4.

---

### Task 1: Il marcatore `[TEST]` in `pausa.js`

**Files:**
- Modify: `src/lib/pausa.js`
- Test: `src/lib/__tests__/pausa.test.js` (esiste: aggiungere i casi)

**Interfaces:**
- Produces:
  - `parseNotePausa(notes) → { inPausa, dal, testo, test: boolean }` (campo `test` nuovo; gli altri invariati)
  - `componiNota({ test = false, inPausa = false, dal = null, testo = '' }) → string | null` — `null` se non resta niente
  - `formatNotePausa(dal, testo, test = false)` — firma estesa, compatibile
  - `eAtletaTest(atleta) → boolean`

- [ ] **Step 1: Test che falliscono**

```js
it('riconosce [TEST] in testa, anche con la pausa', () => {
  expect(parseNotePausa('[TEST]\nciao')).toEqual({ inPausa: false, dal: null, testo: 'ciao', test: true })
  expect(parseNotePausa('[TEST]\n[PAUSA: 2026-12-01]\nciao')).toEqual({ inPausa: true, dal: '2026-12-01', testo: 'ciao', test: true })
  expect(parseNotePausa('ciao [TEST]').test).toBe(false)
  expect(parseNotePausa(null).test).toBe(false)
})
it('componiNota rimette i marcatori nell\'ordine giusto', () => {
  expect(componiNota({ test: true, inPausa: true, dal: '2026-12-01', testo: 'x' })).toBe('[TEST]\n[PAUSA: 2026-12-01]\nx')
  expect(componiNota({ test: true, testo: '' })).toBe('[TEST]\n')
  expect(componiNota({ testo: '' })).toBeNull()
  // round-trip: salvare due volte non duplica
  const n = componiNota({ test: true, inPausa: true, dal: '2026-12-01', testo: 'x' })
  expect(componiNota({ ...parseNotePausa(n) })).toBe(n)
})
it('formatNotePausa conserva il test', () => {
  expect(formatNotePausa('2026-12-01', 'x', true)).toBe('[TEST]\n[PAUSA: 2026-12-01]\nx')
})
it('eAtletaTest', () => {
  expect(eAtletaTest({ notes: '[TEST]\n' })).toBe(true)
  expect(eAtletaTest({ notes: 'nota' })).toBe(false)
  expect(eAtletaTest(null)).toBe(false)
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/pausa.test.js` → FAIL (`componiNota` non definita, `test` assente).
- [ ] **Step 3:** In `parseNotePausa` togliere prima un `^\[TEST\]\s*\n?` e poi il marcatore pausa; `componiNota` ripulisce `testo` da entrambi (via `parseNotePausa(testo).testo`) e ricompone; aggiornare il commento di testa (perché `[TEST]` sta qui e non in una colonna).
- [ ] **Step 4:** Stesso comando → PASS. Poi rompere apposta (es. togliere lo strip di `[TEST]`) e vedere fallire.

### Task 2: Atleti test fuori dalle rubriche, chip «Test» nella lista, etichetta nella scheda

**Files:**
- Modify: `src/lib/constants.js` (`escludiDallaRubrica`), `src/lib/rigaAtleta.js` (`conteggiStato`), `src/components/AtletiUI.jsx` (`FiltriStato`), `src/pages/Athletes.jsx`, `src/pages/AthleteDetail.jsx` (i due punti che scrivono `notes`: `togglePausa` e il salvataggio della modale profilo; l'etichetta nella testata), `src/components/SchedaAtletaUI.jsx` se l'etichetta va lì
- Test: `src/lib/__tests__/constants.test.js` (o il file che già copre `escludiDallaRubrica`), `src/lib/__tests__/rigaAtleta.test.js`, `src/pages/__tests__/Atleti*.test.jsx` (uno esistente della pagina Atleti, o nuovo con `src/test/montaPagina.jsx`)

**Interfaces:**
- Consumes: `eAtletaTest`, `componiNota`, `parseNotePausa` (Task 1)
- Produces: `escludiDallaRubrica(righe)` toglie anche gli atleti test; `conteggiStato(atleti, eliminati) → { attivi, pausa, eliminati, test }` dove `atleti` NON contiene test e `test` si passa a parte: firma `conteggiStato(atleti = [], eliminati = [], test = [])`; vista nuova `'test'` in Athletes.

- [ ] **Step 1: Test che falliscono**
  - `escludiDallaRubrica([{id:'a',notes:'[TEST]\n'},{id:'b'}])` → solo `b`; `COACHING_ID` ancora tolto.
  - `conteggiStato([...], [], [t1, t2]).test === 2`.
  - Pagina Atleti con un atleta test fra i dati: il chip «Test 1» c'è; con la vista Attivi il test non è in lista; toccato il chip, compare. Senza atleti test il chip non c'è.
  - AthleteDetail: un atleta `[TEST]\n[PAUSA: …]\n` a cui si toglie la pausa salva `'[TEST]\n…'` (la chiamata `update` del finto Supabase riceve il marcatore). Se un test di pagina per AthleteDetail è troppo pesante, coprire la funzione pura che costruisce le note (`componiNota`) e verificare a mano nel browser.
- [ ] **Step 2:** `npx vitest run <i file>` → FAIL.
- [ ] **Step 3:** Implementare.
  - `escludiDallaRubrica`: aggiunge `&& !eAtletaTest(a)` (import da `./pausa`). Commento: «gli atleti test (`@test.pushfit.it`, marcatore dello script `tools/centro-demo.sql`) stanno solo nel chip Test».
  - `Athletes.jsx`: la lettura resta una; `tutti` = `escludiDallaRubrica` per i veri, e a parte `test = righe vive con eAtletaTest` (senza `COACHING_ID`). Vista `'test'`: lista = test, titolo «Atleti test», dettaglio = numero. Righe con `RigaAtleta` normale.
  - `FiltriStato`: chip «Test» dopo «In pausa», solo con `conteggi.test > 0`, `punto="bg-gray-400"`, toggle come «In pausa». Su desktop arriva da sé (`AtletiDesktop` usa `FiltriStato`); controllare che la vista `'test'` sia gestita anche nei rami desktop di `Athletes.jsx` (`statoVista`, `vuoto`).
  - `AthleteDetail.jsx`: `togglePausa` e il salvataggio profilo usano `componiNota({ ...parseNotePausa(notes), inPausa, dal, testo })` invece di `formatNotePausa`/testo grezzo, così `[TEST]` resta. Nella testata della scheda, con `eAtletaTest(athlete)`, una pillola «Test» (stile badge §6, grigia).
- [ ] **Step 4:** Test → PASS; rompere apposta e vedere fallire. Poi `npm test` intero: nessuna regressione (rubriche, ricerca coach, team, calendario team).

### Task 3: La riga «Vista» in Impostazioni

**Files:**
- Create: `src/lib/vistaAdmin.js`, `src/lib/__tests__/vistaAdmin.test.js`
- Modify: `src/pages/Settings.jsx` (sezione Account, `pAccount`), e un componente di riga segmentata se non ne esiste già uno da riusare (guardare `InterruttoreTapis.jsx`, `RecapUI.jsx`, `DalleNoteUI.jsx`: stile toggle segmentato §6)
- Test: `src/pages/__tests__/Impostazioni.test.jsx` (aggiungere i casi)

**Interfaces:**
- Consumes: `creaCentro(nome, emailTitolare)` e `leggiMieiCentri()` di `src/lib/centroDb.js`; `chiaveVisuale(uid)`, `chiaveCentri(uid)` di `src/lib/visualeHome.js`; `leggiJson`/`scriviJson`; `CHIAVE_ANTEPRIMA` di `anteprimaAtleta.js`; `statoFunzione`/`useFunzione('centro')`.
- Produces (in `vistaAdmin.js`):
  - `EMAIL_VISTE = 'admin@pushfit.it'`
  - `NOME_CENTRO_DEMO = \`${NOME_APP} Demo Box\``
  - `haVisteAdmin(email) → boolean` (confronto minuscolo, spazi tolti)
  - `vistaAttiva({ anteprima: boolean, salvata: {visuale, centroId}|null, centri: [{id,nome,ruolo}]|null }) → 'coach'|'atleta'|'centro'`
  - `centroDaAprire(centri) → {id,nome,ruolo}|null` — fra i `ruolo === 'titolare'`, quello col nome `NOME_CENTRO_DEMO`, altrimenti il primo; `null` se nessuno

- [ ] **Step 1: Test che falliscono** (`vistaAdmin.test.js`)
  - `haVisteAdmin(' Admin@PushFit.it ')` vero; `haVisteAdmin('federico_leo@hotmail.it')` falso.
  - `vistaAttiva({ anteprima: true, ... })` → `'atleta'`; `{ anteprima:false, salvata:{visuale:'centro'}, centri:[c] }` → `'centro'`; stessa con `centri: []` → `'coach'`; `salvata: null` e centri → `'centro'` (la prima volta la Home apre il centro, `scegliVisuale`).
  - `centroDaAprire([{nome:'Altro',ruolo:'titolare'},{nome:NOME_CENTRO_DEMO,ruolo:'titolare'}])` → il secondo; solo `ruolo:'coach'` → `null`.
  - Impostazioni: con `user.email = 'admin@pushfit.it'` compaiono le tre voci e non l'interruttore «Anteprima come atleta»; con un altro admin compare l'interruttore e non le voci; con `role: 'athlete'` + anteprima la riga c'è con «Atleta» premuta; con `centro` spento la voce Centro è `disabled`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/vistaAdmin.test.js src/pages/__tests__/Impostazioni.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare `vistaAdmin.js`, poi in `Settings.jsx` al posto dell'interruttore (solo se `haVisteAdmin(user.email)`) una riga «Vista», dettaglio «Cambia solo la navigazione. Non sblocca nulla.», con tre bottoni `aria-pressed`:
  - **Coach**: `localStorage.removeItem(CHIAVE_ANTEPRIMA)`; se ha centri scrive `chiaveVisuale(uid)` = `{ visuale: 'coach', centroId: centro?.id ?? null }`; `window.location.href = '/'`.
  - **Atleta**: come `toggleSimulateAthlete` acceso.
  - **Centro**: legge i centri con `leggiMieiCentri()`; `centroDaAprire`; se `null` → `setConfirmInfo({ title: 'Centro di prova', message: \`Creo il centro di prova «${NOME_CENTRO_DEMO}», con te come titolare?\`, onConfirm })` che chiama `creaCentro(NOME_CENTRO_DEMO, user.email)`; errore → `setAlertInfo` col testo di `FoglioCentri` (`testoErrore`: esportarlo o ripeterlo breve). Poi toglie l'anteprima, scrive `chiaveVisuale(uid)` = `{ visuale: 'centro', centroId }` e `chiaveCentri(uid)` con la lista aggiornata (`{id,nome,ruolo}`), `window.location.href = '/'`.
  - Voce Centro `disabled` se `useFunzione('centro') === false`, e dettaglio della riga «Il Centro è spento: accendilo almeno per gli admin».
  - ⚠️ In anteprima atleta `role === 'athlete'`: la riga si decide dall'email, non da `role`. `staffReale` resta per l'interruttore degli altri.
- [ ] **Step 4:** Test → PASS; rompere apposta e vedere fallire. `npm test` intero.

### Task 4: Gli script del centro demo

**Files:**
- Create: `tools/centro-demo.sql`, `tools/centro-demo-togli.sql`
- Modify (solo se serve per provarli): `tools/prova-centro/prova.sh` (variabile `CON_DEMO=1` che dopo la verifica crea `admin@pushfit.it` e `box1..8@test.pushfit.it` in `auth.users` della copia locale e lancia lo script due volte, poi il togli)

**Interfaces:**
- Consumes: le tabelle di `supabase/schema/centro_2026-12-05.sql` (`centri`, `centro_membri`, `centro_classi`, `centro_lezioni`, `centro_prenotazioni`, `athlete_workouts.lezione_id`/`workout_lezione`), `athletes`, `coach_atleti`, `staff`, `workouts`. Leggere `centro_crea` (versione in `centro_correzione_2026-12-05.sql`) e `centro_assegna` per copiare cosa scrivono.

- [ ] **Step 1:** Scrivere `tools/centro-demo.sql`, una transazione, insert dirette (le funzioni SQL vogliono `auth.uid()`, che nel SQL editor non c'è), tutto `on conflict do nothing` o `where not exists`. In testa: cosa fa, prerequisiti (account creati in Authentication con «Auto Confirm User», `tools/admin-pushfit.sql` già eseguito), «rilanciare prima di ogni demo», le tre cose da sapere della spec (cron delle prenotazioni scadute, notifiche, `box8` senza workout completati). Passi:
  1. `do $$` che fa `raise exception` con un messaggio chiaro se `admin@pushfit.it` manca in `auth.users` o non è `admin` in `staff`.
  2. Il centro `PUSHFIT Demo Box` con titolare l'admin: se manca, stesse righe di `centro_crea` (centro, segnaposto `Allenamento al PUSHFIT Demo Box` con `date = oggi_roma()`, membro titolare).
  3. Profili `athletes` per `box1..box8@test.pushfit.it` (nomi realistici, es. Marco Rinaldi, Giulia Ferri, Luca Bassi, Sara Conti, Davide Greco, Elena Marini, Paolo Riva, Chiara Fontana), `notes = '[TEST]\n'`; se il profilo esiste, rimette `[TEST]` in testa senza perdere il resto. `coach_atleti` con l'admin per `box1..box7`, non per `box8`.
  4. Iscrizioni `centro_membri` ruolo `atleta`: `box1,2,5,6,8` senza scadenza o +60 giorni; `box3` scade fra 3 giorni; `box4` scaduto 5 giorni fa; `box7` +30. Su conflitto aggiorna la scadenza (così il «fra 3 giorni» resta vero a ogni rilancio).
  5. Classi se mancano: WOD lun–ven 07:00 60′ 12 posti; WOD lun–ven 18:30 60′ 12 posti; Hyrox mar e gio 19:30 75′ 8 posti. Il trigger genera le lezioni.
  6. Rinfresca: due workout del centro (`centro_id`, `creato_da` = admin, un WOD Hyrox e una sessione Hyrox, `sections` nel formato §5 con `blocks`, titolo con codice come gli altri — guardare `codiceWorkout.js` per la forma) creati se mancano; attaccati alle lezioni da oggi a oggi+6 senza workout (WOD → primo, Hyrox → secondo); prenotazioni degli atleti attivi (non `box4`) a rotazione, 3–6 per lezione, mai oltre `posti`; per ogni prenotazione a una lezione con workout, la riga `athlete_workouts` come la crea `centro_assegna` (stessi campi, `status 'pending'`, `completed_date` = data lezione). Due lezioni passate degli ultimi 7 giorni con workout e `box1`,`box2` prenotati e `status 'completed'`.
  7. `select` finale leggibile: iscritti, lezioni dei prossimi 7 giorni con workout, prenotazioni, righe `athlete_workouts` del centro.
- [ ] **Step 2:** Scrivere `tools/centro-demo-togli.sql`: toglie (in quest'ordine) righe `athlete_workouts` del centro, prenotazioni, lezioni, classi, membri, workout del centro e segnaposto, il centro, `coach_atleti` e `athletes` dei `@test.pushfit.it`. In testa: gli account in Authentication li cancella a mano il committente.
- [ ] **Step 3:** Provare in locale se c'è un Postgres (`which psql pg_ctl`): `CON_DEMO=1 tools/prova-centro/prova.sh`. Atteso: la verifica del centro passa ancora, lo script gira due volte, i conteggi del secondo giro sono uguali al primo, nessuna prenotazione oltre i posti, poi il togli lascia zero righe. Se `base-locale.sql` non ha `athletes`/`coach_atleti`/`staff` adatti, aggiungerli lì. Se non c'è Postgres, dirlo al committente e far rileggere lo script da un revisore.

### Task 5: Prova nel browser e memoria

**Files:**
- Modify: `docs/memoria/centro.md` (sezione «PUSHFIT Demo Box»: script, quando rilanciarlo, `box8`), `docs/memoria/atleti.md` (atleti test e chip), `docs/memoria/impostazioni.md` (riga Vista), `CLAUDE.md` §8 se una chiave cambia (nessuna prevista), §1.2 nota sull'anteprima dell'admin.

- [ ] **Step 1:** `npm run demo` nel browser (preview): la sessione demo non è `admin@pushfit.it`, quindi per vedere la riga Vista aggiungere al seme demo SOLO in `demoSemi.js` l'email dell'utente demo se serve, o provarla passando un `user.email` finto in un test: scegliere la strada che non tocca l'app pubblicata. Controllare chip Test e scheda con pillola nella demo (un atleta dei semi con `[TEST]` in nota, solo in `demoSemi.js`).
- [ ] **Step 2:** `npm test` e `npx eslint` sui file toccati: nessun problema nuovo.
- [ ] **Step 3:** Aggiornare i tre file di memoria.
