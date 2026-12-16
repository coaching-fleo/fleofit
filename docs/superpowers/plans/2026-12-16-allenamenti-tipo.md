# Allenamenti tipo — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il coach salva e riusa modelli con più fasi («Allenamenti tipo») in Hyrox, Corsa e Gym, accanto ai modelli di un pezzo solo («Blocchi»).

**Architecture:** stessa tabella `modelli_blocco`, nessuna migrazione: un allenamento tipo è una riga con `contenuto = { tipo: 'allenamento', pezzi: [...] }`. La logica pura sta in un file nuovo, `src/lib/allenamentiTipo.js`; la lettura filtra per tipo nel client; il builder riusa la modalità modello con l'aggiunta accesa.

**Tech Stack:** React 19, Vite 8, Vitest + Testing Library, Supabase JS.

**Spec:** `docs/superpowers/specs/2026-12-16-allenamenti-tipo-design.md`

## Global Constraints

- Si lavora su `app`. Nessun push su `main`. Commit con i file per nome, mai `git add -A`.
- **Nessuna migrazione, nessuna policy toccata.** Se un passo sembra richiederla, ci si ferma.
- Categorie: `CATEGORIE_MODELLI = ['Hyrox', 'Running', 'Gym']` (id, mai etichette). Custom escluso.
- Contenuto: `{ tipo: 'allenamento', pezzi: [...] }`, `pezzi` da **1 a 40**, senza `id` a nessun livello; Gym **tiene** `fase`.
- Nome: 1–80 caratteri (`MAX_NOME`, `nomeValido`).
- Testi esatti: sezione «Allenamenti tipo»; selettore «Blocchi» | «Allenamenti tipo»; bottoni «Nuovo allenamento tipo», «Salva allenamento tipo», «Salva come allenamento tipo»; foglio di scelta «Aggiungi in coda» · «Sostituisci tutto» · «Annulla»; voce menu «Usa in un workout nuovo»; conferma eliminazione «L'allenamento tipo sparisce. I workout in cui l'hai già usato non cambiano.»; stato vuoto «Nessun allenamento tipo di <categoria>. Creane uno con le sue fasi, o salvalo da un workout.» (categoria: «Hyrox», «corsa», «Gym»).
- Senza rete non si salva: `MESSAGGIO_SENZA_RETE` di `modelliBloccoDb.js`.
- Fogli nuovi: stile di `FoglioModello.jsx` (`CARTA_MODALE`, `createPortal`), X con `aria-label="Chiudi"` o bottone «Annulla» (tasto indietro Android).
- Aptica solo da `src/lib/aptica.js`. Interfaccia e commenti in italiano.
- Ogni test nuovo va visto fallire rompendo il codice che copre (CLAUDE.md §9).
- Peso dell'avvio sotto 700 KB (`sorvegliaAvvio`), `sorveglia-demo` pulito.

## Review Focus

1. **I Blocchi non si mescolano agli allenamenti tipo**: «I miei modelli» nei fogli Aggiungi e la scheda «Blocchi» di `/modelli` mostrano solo Blocchi, anche dopo che `modelloValido` accetta la forma nuova. → test nel Task 2.
2. **«Sostituisci tutto» in Gym** toglie i gruppi di tutte e tre le fasi e usa le fasi del modello, non quella del picker. → test nel Task 6.
3. **Lo stesso allenamento tipo usato due volte** nello stesso workout non condivide `id` né oggetti: cambiare un pezzo non cambia l'altro. → test nel Task 6.
4. **Un allenamento tipo aperto in modifica e salvato** resta un allenamento tipo (non diventa un Blocco col primo pezzo). → test nel Task 4.
5. **`/create?da_tipo=<id>` con un id che non c'è** (cancellato, di un altro coach): avviso e builder vuoto normale, nessuna schermata bianca. → test nel Task 6.

---

### Task 1: Logica pura degli allenamenti tipo

**Files:**
- Create: `src/lib/allenamentiTipo.js`
- Modify: `src/lib/modelliBlocco.js` (esportare `ripulisci`, `conIdNuovi`, `testoCorsa`, `testoHyrox`, `testoGym`, `tronca`; `modelloValido` accetta la forma nuova)
- Test: `src/lib/__tests__/allenamentiTipo.test.js`

**Interfaces:**
- Produces:
  - `TIPO_ALLENAMENTO = 'allenamento'`, `MAX_PEZZI = 40`
  - `eAllenamentoTipo(modello) -> boolean`
  - `pezziValidi(categoria, pezzi) -> boolean` (array, 1–40, ogni pezzo valido con la regola del Blocco di oggi)
  - `contenutoDaWorkout(categoria, pezzi) -> { tipo, pezzi } | null` (null se `pezzi` vuoto)
  - `pezziDaAllenamentoTipo(modello) -> any[]` (id nuovi ovunque, Gym con la sua `fase`; se un gruppo Gym non ha fase → `'principale'`)
  - `nomePropostoTipo(categoria, pezzi) -> string` (≤ 80)
  - `anteprimaTipo(modello) -> string`
  - `unisciPezzi(esistenti, nuovi, modo: 'coda' | 'sostituisci') -> any[]`
  - In `modelliBlocco.js`: `modelloValido(m)` = forma Blocco di oggi **oppure** `eAllenamentoTipo(m) && pezziValidi(m.categoria, m.contenuto.pezzi)`.

- [ ] **Step 1: Scrivere i test che falliscono**

In `allenamentiTipo.test.js`:
- `contenutoDaWorkout` su due fasi di corsa con `id` → nessuna chiave `id` a nessun livello (`JSON.stringify` non contiene `"id"`), `tipo === 'allenamento'`, due pezzi.
- Gym: un gruppo con `fase: 'riscaldamento'` → il contenuto la conserva.
- `contenutoDaWorkout('Running', [])` → `null`.
- `pezziDaAllenamentoTipo` chiamato due volte sullo stesso modello → tutti gli `id` diversi fra le due chiamate e dal modello; modificare `a[0].duration` non cambia `b[0].duration` né il modello.
- `modelloValido` vero per il progressivo dello spec (8 km Libero + 2 km Z3–Z4); falso con 0 pezzi, con 41 pezzi, con un pezzo di corsa senza `type`, con categoria `'Custom'`.
- **App vecchie**: copia nel test, letterale, la `modelloValido` del 16/12/2026 (quella attuale, 6 righe) come `modelloValidoVecchio`, e verifica `false` sul progressivo e su un allenamento tipo Gym e Hyrox.
- `nomePropostoTipo('Running', progressivo)` contiene «8 km» e «2 km» e ha lunghezza ≤ 80; con 40 pezzi Hyrox resta ≤ 80.
- `unisciPezzi([a], [b], 'coda')` → `[a, b]`; `unisciPezzi([a], [b], 'sostituisci')` → `[b]`.

- [ ] **Step 2: `npx vitest run src/lib/__tests__/allenamentiTipo.test.js`** → FAIL (modulo mancante).

- [ ] **Step 3: Implementare** le funzioni sopra. `nomePropostoTipo`: Corsa = testi delle fasi uniti da « + » (es. «Corsa 8 km + Corsa 2 km · Z3 - Z4»); Hyrox = `testoHyrox(b, false)` uniti da « + »; Gym = nomi degli esercizi dei gruppi con fase `principale` (se nessuno, tutti) uniti da « + »; sempre `tronca`. `anteprimaTipo`: «N fasi» (Corsa), «N blocchi · ~M′» (Hyrox, `M = minutiStimati(somma di durataBlocco)` di `stimaWorkout.js`, omesso se 0), «N esercizi» (Gym, somma degli esercizi dei gruppi). `anteprimaModello` di `modelliBlocco.js` delega ad `anteprimaTipo` se `eAllenamentoTipo`.

- [ ] **Step 4: `npx vitest run src/lib/__tests__/allenamentiTipo.test.js src/lib/__tests__/modelliBlocco.test.js`** → PASS. Rompere apposta `ripulisci` e `pezziValidi` e vedere fallire i test giusti, poi ripristinare.

- [ ] **Step 5: Commit**
```bash
git add src/lib/allenamentiTipo.js src/lib/modelliBlocco.js src/lib/__tests__/allenamentiTipo.test.js
git commit -m "Allenamenti tipo: la logica pura"
```

### Task 2: Lettura per tipo

**Files:**
- Modify: `src/lib/modelliBloccoDb.js`, `src/useModelliBlocco.js`, `src/components/ModelliUI.jsx` (`SezioneModelli`)
- Test: `src/lib/__tests__/modelliBloccoDb.test.js`, `src/pages/__tests__/ModelliInserisci.test.jsx`

**Interfaces:**
- Consumes: `eAllenamentoTipo` (Task 1).
- Produces:
  - `elencoModelli(categoria, { tipo = 'blocco' } = {})` — `tipo: 'blocco' | 'allenamento'`; filtro nel client dopo `modelloValido`. Il default tiene identici i chiamanti di oggi.
  - `useModelliBlocco(categoria, tipo = 'blocco')`.
  - `SezioneModelli({ categoria, onScegli, tipo = 'blocco' })`: con `'allenamento'` titolo e `aria-label` «Allenamenti tipo», link «Gestisci» a `/modelli?tipo=allenamento&categoria=…`.

- [ ] **Step 1: Test che falliscono**: in `modelliBloccoDb.test.js`, con una riga Blocco e una allenamento tipo della stessa categoria: `elencoModelli('Running')` → solo il Blocco; `elencoModelli('Running', { tipo: 'allenamento' })` → solo l'allenamento tipo. In `ModelliInserisci.test.jsx` (Review Focus 1): con entrambi nel finto database, il foglio della fase di corsa mostra il nome del Blocco sotto «I miei modelli» e **non** quello dell'allenamento tipo dentro quella sezione.
- [ ] **Step 2: `npx vitest run src/lib/__tests__/modelliBloccoDb.test.js src/pages/__tests__/ModelliInserisci.test.jsx`** → FAIL.
- [ ] **Step 3: Implementare** i parametri sopra; lo stato di `useModelliBlocco` si chiave su `categoria + tipo`.
- [ ] **Step 4: Stessi test** → PASS; poi `npx vitest run src/pages/__tests__/Modelli*.test.jsx src/pages/__tests__/CreaModello.test.jsx` → PASS (nessuna regressione).
- [ ] **Step 5: Commit** (`git add` dei file sopra) — «Modelli: lettura separata di Blocchi e Allenamenti tipo».

### Task 3: La pagina `/modelli`

**Files:**
- Modify: `src/pages/Modelli.jsx`, `src/components/ModelliUI.jsx` (`MenuModello` con voce opzionale «Usa in un workout nuovo»)
- Test: `src/pages/__tests__/Modelli.test.jsx`

**Interfaces:**
- Consumes: `elencoModelli(categoria, { tipo })` (Task 2), `anteprimaModello` (Task 1).
- Produces: URL `/modelli?tipo=allenamento&categoria=<c>` (senza `tipo` = Blocchi); «Nuovo allenamento tipo» → `/create?modello=nuovo&categoria=<c>&tipo=allenamento`; «Modifica» → `/create?modello=<id>`; «Usa in un workout nuovo» → `/create?da_tipo=<id>`.

- [ ] **Step 1: Test che falliscono**: selettore con due `role="tab"` «Blocchi» e «Allenamenti tipo»; toccando «Allenamenti tipo» l'URL prende `tipo=allenamento` e la lista mostra solo gli allenamenti tipo; stato vuoto Corsa con il testo esatto dei Global Constraints e il bottone «Nuovo allenamento tipo» che naviga alla rotta sopra; il menu di un allenamento tipo ha «Usa in un workout nuovo» (assente sul menu di un Blocco) e naviga a `/create?da_tipo=<id>`; Elimina mostra il testo esatto della conferma.
- [ ] **Step 2: `npx vitest run src/pages/__tests__/Modelli.test.jsx`** → FAIL.
- [ ] **Step 3: Implementare**: toggle segmentato (stile §6 di CLAUDE.md, come quello delle schede che già c'è) sopra le schede di categoria; `tipo` letto da `params` e conservato da `scegliScheda`; testi di vuoto, Nuovo ed Elimina scelti da `tipo`.
- [ ] **Step 4: Test** → PASS.
- [ ] **Step 5: Commit** — «Modelli: la pagina con Blocchi e Allenamenti tipo».

### Task 4: Il builder in modalità allenamento tipo

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` (`Costruttore`: lettura del modello, `bloccoModello`, `nomeDelModello`, `modelloCambiato`, `salvaQuestoModello`, rendering dei bottoni di aggiunta), `src/components/CreaGym.jsx` (prop `modello` → distinguere `modello` e `tipoAllenamento`)
- Test: `src/pages/__tests__/CreaModello.test.jsx`

**Interfaces:**
- Consumes: `eAllenamentoTipo`, `pezziDaAllenamentoTipo`, `contenutoDaWorkout`, `nomePropostoTipo` (Task 1); `leggiModello`, `salvaModello`, `aggiornaModello`.
- Produces: in `Costruttore` la costante `tipoAllenamento` = (`modello === 'nuovo' && searchParams.get('tipo') === 'allenamento'`) oppure modello letto con `eAllenamentoTipo`. `CreaGym` riceve `modello={!!modello && !tipoAllenamento}` (oggi: blocco unico) e mostra tutte e tre le fasi con l'aggiunta quando `tipoAllenamento`.

- [ ] **Step 1: Test che falliscono** in `CreaModello.test.jsx`:
  - `/create?modello=nuovo&categoria=Running&tipo=allenamento`: c'è il bottone di aggiunta fase anche dopo averne aggiunta una; si aggiungono due fasi; «Salva allenamento tipo» chiama `salvaModello` con `contenuto.tipo === 'allenamento'` e due pezzi, poi naviga a `/modelli?tipo=allenamento&categoria=Running`.
  - Review Focus 4: `/create?modello=<id>` di un allenamento tipo con due fasi → si vedono entrambe; salvando, `aggiornaModello` riceve `contenuto.tipo === 'allenamento'` con due pezzi.
  - Gym: con `tipo=allenamento` si vedono le tre fasi con «Aggiungi».
  - Non ci sono «Genera con IA», «Da un testo scritto», data, atleti, né «Salva come modello» sui pezzi.
  - La bozza del workout (`pushfit_workout_draft`) resta identica (come il test che c'è per i Blocchi).
  - I test dei Blocchi esistenti restano verdi (un Blocco resta a un pezzo).
- [ ] **Step 2: `npx vitest run src/pages/__tests__/CreaModello.test.jsx`** → FAIL.
- [ ] **Step 3: Implementare**: con `tipoAllenamento` i pezzi sono l'intero array della categoria (`blocks` / `runningSteps` / `gymGroups`), il caricamento usa `pezziDaAllenamentoTipo` e apre solo il primo (`apriSolo`), il nome proposto è `nomePropostoTipo`, il salvataggio usa `contenutoDaWorkout`, il ritorno porta `tipo=allenamento`, l'etichetta è «Salva allenamento tipo» e il campo nome dice «Nome dell'allenamento tipo». I bottoni di aggiunta, Duplica e il riordino restano; «Salva come modello» sui pezzi no. Durata stimata (`RiepilogoWorkout` per Hyrox) visibile. Desktop invariato (colonna del telefono).
- [ ] **Step 4: Test** → PASS; rompere apposta il ramo `tipoAllenamento` di `salvaQuestoModello` e vederlo fallire.
- [ ] **Step 5: Commit** — «Allenamenti tipo: il builder».

### Task 5: «Salva come allenamento tipo» da un workout

**Files:**
- Modify: `src/components/FoglioModello.jsx` (nuovo `FoglioSalvaAllenamentoTipo`), `src/pages/CreateWorkout.jsx` (la voce nelle azioni del workout, accanto alle azioni esistenti della testata/menu del builder)
- Test: `src/pages/__tests__/ModelliSalva.test.jsx`

**Interfaces:**
- Consumes: `contenutoDaWorkout`, `nomePropostoTipo` (Task 1), `salvaModello`.
- Produces: `FoglioSalvaAllenamentoTipo({ categoria, pezzi, onChiudi })` — stesso stile e stesse uscite di `FoglioSalvaModello`; successo: `vibraSuccesso()`, `mostraSuccesso('Lo trovi in «Aggiungi» e in Modelli.', 'Allenamento tipo salvato')`; errore: `MESSAGGIO_SENZA_RETE`.

- [ ] **Step 1: Test che falliscono**: in un workout Corsa normale con due fasi, la voce «Salva come allenamento tipo» apre il foglio con il nome proposto; «Salva» chiama `salvaModello` con `{ categoria: 'Running', contenuto: { tipo: 'allenamento', pezzi: <2> } }`; le fasi del workout non cambiano. Workout senza pezzi → voce assente. Categoria Custom → voce assente. In modalità modello → voce assente.
- [ ] **Step 2: `npx vitest run src/pages/__tests__/ModelliSalva.test.jsx`** → FAIL.
- [ ] **Step 3: Implementare** foglio e voce (`haContenuto && CATEGORIE_MODELLI.includes(category) && !modello`).
- [ ] **Step 4: Test** → PASS.
- [ ] **Step 5: Commit** — «Allenamenti tipo: salvarne uno da un workout».

### Task 6: Usarlo in un workout (fogli Aggiungi, scelta, `?da_tipo=`)

**Files:**
- Create: `src/components/FoglioUsaTipo.jsx` (il foglio «Aggiungi in coda / Sostituisci tutto»)
- Modify: `src/pages/CreateWorkout.jsx` (`BlockPickerModal`, `RunningStepPicker`, lettura di `da_tipo`), `src/components/CreaGym.jsx` (`PickerGym`)
- Test: `src/pages/__tests__/ModelliInserisci.test.jsx`

**Interfaces:**
- Consumes: `SezioneModelli` con `tipo='allenamento'` (Task 2), `pezziDaAllenamentoTipo`, `unisciPezzi` (Task 1), `leggiModello`.
- Produces:
  - `FoglioUsaTipo({ nome, onScegli: (modo: 'coda'|'sostituisci') => void, onChiudi })`.
  - In `Costruttore` la funzione `usaAllenamentoTipo(modello)`: se `haContenuto` è falso unisce in `'coda'` subito, altrimenti apre `FoglioUsaTipo`; dopo l'unione `apriSolo([primo nuovo id])`, `bloccoDaMostrare.current = primo id`, `segnaOrigine('modello')`, `vibraScelta()`. Per Gym `unisciPezzi` agisce su tutto `gymGroups`.
  - `/create?da_tipo=<id>`: builder normale, categoria del modello, pezzi dentro. Modello assente → `mostraErrore('Questo allenamento tipo non c\'è più.')` e builder vuoto Hyrox. Non entra se ci sono `editId`, `awId`, `modello` o ritocco.

- [ ] **Step 1: Test che falliscono**:
  - Foglio fase di corsa in un workout **vuoto**: la sezione «Allenamenti tipo» c'è; toccare il progressivo aggiunge due fasi senza chiedere niente.
  - Workout con una fase: il tocco apre il foglio con «Aggiungi in coda», «Sostituisci tutto», «Annulla»; «Aggiungi in coda» → tre fasi, la prima è quella di prima; «Sostituisci tutto» → due fasi; «Annulla» → una fase.
  - Review Focus 3: usato due volte in coda → quattro fasi, `id` tutti diversi.
  - Review Focus 2 (Gym): con un gruppo in `principale`, «Sostituisci tutto» con un allenamento tipo di riscaldamento + principale → restano solo i gruppi del modello, ciascuno nella sua fase.
  - La sezione non compare nel «Cambia tipo di blocco», nella modifica di una fase, dentro una superserie, in modalità modello.
  - Review Focus 5: `/create?da_tipo=nonesiste` → avviso col testo sopra, builder vuoto; `/create?da_tipo=<id>` valido → categoria Corsa, due fasi.
- [ ] **Step 2: `npx vitest run src/pages/__tests__/ModelliInserisci.test.jsx`** → FAIL.
- [ ] **Step 3: Implementare.** Nei picker la seconda `SezioneModelli tipo="allenamento"` sta sotto la prima, con le stesse condizioni di visibilità; al tocco chiude il picker e chiama `usaAllenamentoTipo`. I pezzi non passano dalla richiesta dei numeri (9-blocco-confermato).
- [ ] **Step 4: Test** → PASS; rompere apposta `unisciPezzi('sostituisci')` e vedere fallire.
- [ ] **Step 5: Commit** — «Allenamenti tipo: usarli in un workout».

### Task 7: Demo, documentazione, verifica finale

**Files:**
- Modify: `src/demoSemi.js` (dentro `modelli_blocco()`: un allenamento tipo per categoria, il progressivo 10 km per la Corsa), `docs/memoria/crea-workout.md` (sezione «Modelli di blocco» → «Allenamenti tipo»), `CLAUDE.md` §0 regola 5-quater (Blocchi **e** Allenamenti tipo), `DEVLOG.md` (novità + «le app vecchie non li vedono finché non si aggiorna»), `src/lib/__tests__/modelliBlocco.test.js` (il controllo delle categorie copre anche gli allenamenti tipo)

- [ ] **Step 1:** aggiornare i file sopra.
- [ ] **Step 2: `npm test`** → tutti verdi (annotare il numero nuovo di test).
- [ ] **Step 3: `npm run build`** → nessun avviso di `sorvegliaAvvio` (< 700 KB) né di `sorveglia-demo`.
- [ ] **Step 4: `npm run demo`** e prova nel browser: creare il progressivo 10 km, usarlo in un workout vuoto e in uno con una fase (entrambe le scelte), «Usa in un workout nuovo», modificarlo, eliminarlo — Corsa, Hyrox, Gym. Screenshot del foglio di scelta.
- [ ] **Step 5: Commit** — «Allenamenti tipo: demo e documentazione». La prova sul telefono la fa il committente.
