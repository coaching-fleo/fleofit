# Tutorial del coach e atleta di esempio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un coach nuovo trova Marco, l'atleta di esempio che esiste solo sul suo dispositivo, e una
guida a tasto evidenziato in due capitoli: «Il primo allenamento» e «Programmare con i modelli».

**Architecture:** Due pezzi indipendenti. (1) **Marco**: dati finti generati da funzioni pure in
`src/lib/atletaEsempio/`, memoria sul dispositivo, un ramo locale **prima** di ogni lettura o
scrittura Supabase nelle schermate che lo mostrano, e una barriera unica (`separaEsempio`) in ogni
punto che assegna. (2) **Tutorial**: un motore puro (`src/lib/tutorial.js`) con passi dichiarati
come dati, una cornice pigra (`src/components/tutorial/`) che trova i tasti con `data-guida="…"`,
accende un buco nel velo e avanza quando la cosa è successa.

**Tech Stack:** React 19, React Router 7, Tailwind 4, Vitest + jsdom, date-fns (`weekStartsOn: 1`).

**Spec:** `docs/superpowers/specs/2026-12-19-tutorial-coach-design.md`

## Global Constraints

- **Nessuna scrittura nel database per Marco**, e nessuna migrazione (CLAUDE.md §0-bis). I modelli del coach creati nel tutorial invece si salvano davvero.
- ID di Marco: `ID_ESEMPIO = 'esempio'`; id dei suoi workout: prefisso `'esempio-w-'`. Mai uuid validi.
- Memoria: `pushfit_atleta_esempio_<uid>` = `{ nascosto: boolean, assegnati: Assegnazione[] }`; `pushfit_tutorial_<uid>` = `{ capitolo1: 'fatto'|'saltato'|null, capitolo2: { tappa: 'A'|'B'|'C'|'D'|'E'|null, stato: 'in_corso'|'fatto'|'saltato'|null }, cardChiusa: boolean }`. Solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`. Aggiungere le due chiavi all'elenco del §8 di CLAUDE.md.
- Date di Marco **sempre relative a oggi**, settimana da lunedì.
- Dati finti **dentro funzioni**, mai costanti costruite a livello di modulo (lezione di `sorveglia-demo`).
- **Avvio ≤ 700 KB** (`sorvegliaAvvio`, oggi ~695,7): in `App.jsx` entra solo `src/lib/tutorialVisto.js` (poche righe, come `guidaVista.js`); motore, cornice e dati di Marco sono pigri.
- Testi in italiano naturale e cordiale, **niente emoji**. Nome: «Marco», pillola «Esempio».
- Modali e fumetti con `createPortal(…, document.body)`, stile del modal esistente (card `#1e1e1e`, `rounded-3xl`, velo `bg-black/85`, entrata `.modal-transition`; mai `animate-in`).
- Aptica solo dai verbi di `src/lib/aptica.js` (`vibraScelta` al tocco del buco, `vibraSuccesso` a fine capitolo).
- Colori dai token (`bg-brand`, …), mai esadecimali nuovi.
- Tasto indietro Android: ogni foglio nuovo ha un bottone che dice esattamente «Annulla»/«Chiudi»/«Indietro»/«No» o una X con `aria-label="Chiudi"`.
- Chi parte da solo: capitolo 1 solo per i **coach** iscritti dopo l'aggiornamento (né admin, né centro, né coach già iscritti); capitolo 2 per i coach (anche già iscritti), non admin. Gli admin li riaprono da Impostazioni.
- Test: solo quelli dei file toccati (`npx vitest run <file>` o `--related`); la suite intera una volta alla fine.

## Review Focus

- **Marco dentro una selezione di più atleti** in un «Assegna»: i veri si scrivono, Marco va in locale, nessuna riga con `athlete_id: 'esempio'` parte verso Supabase. Test nei Task 4 e 5.
- **Il tasto evidenziato non c'è** (rete lenta, schermata diversa, tasto fuori schermo): dopo 4 s il fumetto offre «Salta questa tappa», mai un blocco senza uscita. Test nel Task 8.
- **App chiusa a metà del capitolo 2**: si riparte dalla tappa salvata, non dall'inizio e non dal capitolo 1. Test nel Task 7.
- **Due guide insieme**: con il tutorial attivo non partono da sole né `GuidaScheletri automatica` né `CollegaOrologio` sopra di esso; con «Collega il tuo orologio» presente nell'avvio, il capitolo 1 aspetta il prossimo. Test nel Task 9.
- **Marco nascosto**: sparisce da lista e selettori, ma il passo «Per chi» del capitolo 2 lo mostra lo stesso. Test nei Task 2 e 10.

---

### Task 1: I dati e la memoria di Marco

**Files:**
- Create: `src/lib/atletaEsempio/index.js`, `src/lib/atletaEsempio/contenuti.js`, `src/lib/atletaEsempio/memoria.js`
- Test: `src/lib/__tests__/atletaEsempio.test.js`

**Interfaces:**
- Produces:
  - `ID_ESEMPIO = 'esempio'`, `eEsempio(id: string) => boolean` (vero per `'esempio'` e per gli id `'esempio-w-…'`)
  - `separaEsempio(ids: string[]) => { veri: string[], esempio: boolean }`
  - `atletaEsempio(oggi: Date) => { id, name: 'Marco', surname: '', notes: '', esempio: true }`
  - `assegnazioniEsempio(oggi: Date, uid: string) => Array<{ id, athlete_id: 'esempio', status: 'completed'|'pending', completed_date: 'yyyy-MM-dd', notes, workouts: { id, title, sections } }>` — le sei settimane del §2.3 **più** gli `assegnati` della memoria
  - `workoutEsempio(id: string, oggi: Date, uid: string) => { workout, assegnazione } | null`
  - `comeStaiEsempio(oggi: Date)` → due righe nel formato di `come_stai`
  - `memoriaEsempio(uid)`, `nascondiEsempio(uid, nascosto: boolean)`, `aggiungiAssegnatiEsempio(uid, voci: Array<{ titolo, sections, data: 'yyyy-MM-dd' }>)`
- `contenuti.js` esporta `sedutaEsempio(tipo: 'hyrox'|'ripetute'|'gym'|'lunga', settimana: number)` → `{ title, sections }` nel formato del §5 di CLAUDE.md, con un commento in testa: «SEGNAPOSTO: li riscrive il committente».

- [ ] **Step 1: Write the failing tests**

```js
describe('atletaEsempio', () => {
  const oggi = new Date('2026-12-23T10:00:00') // mercoledì
  it('le date sono relative a oggi, quattro settimane fatte e una dopo', () => {
    const a = assegnazioniEsempio(oggi, 'u1')
    const date = a.map(x => x.completed_date).sort()
    expect(date[0]).toBe('2026-11-23')            // lunedì di 4 settimane fa
    expect(date.at(-1) >= '2026-12-28').toBe(true) // settimana dopo
    expect(a.filter(x => x.completed_date < '2026-12-23').every(x => x.status === 'completed' || x.notes?.includes('saltato'))).toBe(true)
  })
  it('almeno una saltata, una con nota, una con gradimento, una gara', () => { /* asserzioni sui campi */ })
  it('nessun id è un uuid', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/
    assegnazioniEsempio(oggi, 'u1').forEach(x => { expect(uuid.test(x.id)).toBe(false); expect(uuid.test(x.workouts.id)).toBe(false) })
  })
  it('separaEsempio toglie Marco e lo segnala', () => {
    expect(separaEsempio(['a', 'esempio', 'b'])).toEqual({ veri: ['a', 'b'], esempio: true })
    expect(separaEsempio(['a'])).toEqual({ veri: ['a'], esempio: false })
  })
  it('gli assegnati in memoria compaiono e sono per utente', () => {
    aggiungiAssegnatiEsempio('u1', [{ titolo: 'Prova', sections: { category: 'Hyrox', blocks: [] }, data: '2026-12-29' }])
    expect(assegnazioniEsempio(oggi, 'u1').some(x => x.workouts.title === 'Prova')).toBe(true)
    expect(assegnazioniEsempio(oggi, 'u2').some(x => x.workouts.title === 'Prova')).toBe(false)
  })
  it('nascosto si ricorda', () => { nascondiEsempio('u1', true); expect(memoriaEsempio('u1').nascosto).toBe(true) })
})
```

- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/atletaEsempio.test.js` — Expected: FAIL (modulo assente)
- [ ] **Step 3: Implement** i tre file. Le sedute: lunedì `hyrox`, mercoledì `ripetute`, venerdì `gym`, domenica `lunga`; settimana in corso: le prime due fatte, le altre `pending`; settimana +1 `pending`; la seconda sessione di 3 settimane fa saltata (`status: 'pending'`, data passata); RPE e gradimento scritti **con** `formatNotesWithRpe`/`gradimento.js`, mai a mano; la gara: un workout `category: 'Event'` a +6 settimane. Id stabili: `esempio-w-<settimana>-<giorno>`.
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS. Romperne uno apposta (es. date assolute) e vederlo fallire.
- [ ] **Step 5: Commit** `git add src/lib/atletaEsempio src/lib/__tests__/atletaEsempio.test.js && git commit -m "Marco, l'atleta di esempio: dati finti e memoria sul dispositivo"`

### Task 2: Marco nella lista Atleti

**Files:**
- Modify: `src/pages/Athletes.jsx` (dopo il filtro `deleted_at`), `src/components/AtletiUI.jsx`, `src/components/AtletiDesktop.jsx`, `src/lib/rigaAtleta.js`
- Test: `src/pages/__tests__/AtletiEsempio.test.jsx`

**Interfaces:**
- Consumes: `atletaEsempio`, `memoriaEsempio` (Task 1). Import **dinamico** del modulo dentro l'effetto di caricamento.
- Produces: `rigaAtleta` accetta `esempio: true` → pillola «Esempio» (`bg-white/10 text-gray-300 border border-white/20 rounded-full text-xs font-bold`); la riga ha `data-guida="atleta-esempio"`.

- [ ] **Step 1: Failing test** — montata con `montaPagina` e `fintoSupabase` con due atleti veri: `expect(prime righe[0]).toHaveTextContent('Marco')`, `toHaveTextContent('Esempio')`; con `nascondiEsempio(uid, true)` Marco non c'è; Marco **non** entra nel numero di atleti della testata né in ricerca per gruppo; al tocco naviga a `/athletes/esempio`.
- [ ] **Step 2: Run** `npx vitest run src/pages/__tests__/AtletiEsempio.test.jsx` — FAIL
- [ ] **Step 3: Implement** — Marco si aggiunge solo alla lista mostrata, mai allo stato usato per conteggi, gruppi, «ripristina», esportazioni. Ruolo admin: compare lo stesso (riapre il tutorial da Impostazioni, gli serve).
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Atleti: Marco in cima con la pillola Esempio"`

### Task 3: La scheda di Marco e il suo workout in sola lettura

**Files:**
- Modify: `src/pages/AthleteDetail.jsx` (caricamento intorno a `supabase.from('athletes').select('*').eq('id', id)`), `src/components/SchedaAtletaUI.jsx`, `src/pages/WorkoutDetail.jsx` (caricamento), `src/pages/AthleteReport.jsx` (caricamento)
- Test: `src/pages/__tests__/SchedaEsempio.test.jsx`

**Interfaces:**
- Consumes: `eEsempio`, `atletaEsempio`, `assegnazioniEsempio`, `workoutEsempio`, `comeStaiEsempio`, `nascondiEsempio` (Task 1).
- Produces: in `AthleteDetail` una costante `esempio = eEsempio(id)` passata ai figli; bottoni `data-guida="guarda-come-atleta"` («Guarda come lo vede l'atleta») e «Nascondi l'atleta di esempio». La rotta `/athletes/esempio/come-atleta` è del Task 6.

- [ ] **Step 1: Failing test** — `/athletes/esempio`: si vedono «Marco», workout passati con RPE, il banner della gara; `fintoSupabase` registra **zero** chiamate con `'esempio'` in un filtro; non ci sono: note vocali, «Dalle note», codice invito, Garmin, team e gruppi, «Elimina», messaggi, TV, «Allenamento libero»; «Nascondi l'atleta di esempio» → conferma `CustomConfirm` → `memoriaEsempio(uid).nascosto === true` e navigazione a `/athletes`. `/workout/esempio-w-1-1?athlete_id=esempio`: titolo visibile, nessun «Completa», nessun «Modifica», nessun «Elimina», zero chiamate Supabase con quell'id. `/report/esempio`: grafici dai dati finti.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement** — ramo locale **prima** delle letture; le azioni che scrivono nascoste con `esempio` (non disabilitate: nascoste, la scheda resta pulita). Ogni gestore che scrive ha in testa `if (esempio) return`, come seconda barriera.
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Scheda e workout di Marco in sola lettura"`

### Task 4: Assegnare a Marco dai fogli di assegnazione

**Files:**
- Modify: `src/pages/WorkoutDetail.jsx` (gestore con `righeAssegnazione(selectedAthletes…)`), `src/pages/AthleteDetail.jsx` (gestore con `righePerAtleta(athleteId…)`), `src/pages/CalendarioTeam.jsx` (`assegna` e la copia della settimana), `src/pages/CreateWorkout.jsx` (assegnazione al salvataggio, intorno alla select su `athlete_workouts` con `righe`)
- Test: `src/pages/__tests__/AssegnaEsempio.test.jsx`

**Interfaces:**
- Consumes: `separaEsempio`, `aggiungiAssegnatiEsempio` (Task 1).
- Produces: Marco compare nei selettori di atleti di questi fogli (in cima, pillola «Esempio», anche se nascosto **solo** durante il tutorial: prop `conEsempio`).

- [ ] **Step 1: Failing test**, uno per punto: selezione `['a', 'esempio']` → l'insert su `athlete_workouts` ha righe **solo** per `a`; `assegnazioniEsempio(oggi, uid)` contiene il workout con titolo e data; selezione solo `['esempio']` → **nessuna** chiamata insert; il messaggio di riuscita conta 2 persone. Con Marco nascosto e tutorial spento non è nel selettore.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement** — in ogni gestore, prima di costruire le righe: `const { veri, esempio } = separaEsempio(ids)`; se `esempio`, `aggiungiAssegnatiEsempio(uid, date.map(d => ({ titolo, sections, data: d })))`; l'insert solo con `veri.length > 0`. Nessuna notifica per Marco.
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Assegnare a Marco resta sul dispositivo"`

### Task 5: La schermata «Assegna» di una settimana per Marco

**Files:**
- Modify: `src/pages/Riproponi.jsx` (`assegna`), `src/components/scheletri/RiproponiUI.jsx` (passo «Per chi»), `src/components/scheletri/MeseRiproposta.jsx` («Già in calendario» letto anche dagli assegnati di Marco), `src/components/scheletri/FoglioPerChi.jsx` (prop `esempio`: mostra il foglio, la scelta non scrive)
- Test: `src/pages/__tests__/RiproponiEsempio.test.jsx`

**Interfaces:**
- Consumes: `ID_ESEMPIO`, `aggiungiAssegnatiEsempio`, `assegnazioniEsempio` (Task 1); `nuovaBozza({ perChi })`, `assegnaRiproposta` di `src/lib/assegnaRiproposta.js` (esistenti).
- Produces: `perChi = { tipo: 'atleta', id: 'esempio', nome: 'Marco' }` è valido; con quel `perChi` «Assegna» chiama `aggiungiAssegnatiEsempio` con le voci della bozza e **non** `assegnaRiproposta`; poi naviga a `/athletes/esempio?vista=calendario`. Il passo «Per chi» ha `data-guida="per-chi-esempio"`.

- [ ] **Step 1: Failing test** — con Marco scelto: zero insert su `workouts` e `athlete_workouts`, quattro settimane di voci in `assegnazioniEsempio`; con un gruppo che contiene `'esempio'` (impossibile nel database, ma lo si prova) `atletiDi` non lo restituisce mai fra quelli da scrivere; «Già in calendario» compare su un giorno dove Marco ha già una seduta.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Settimane: assegnare a Marco resta sul dispositivo"`

### Task 6: «Così lo vede il tuo atleta»

**Files:**
- Create: `src/components/tutorial/HomeEsempio.jsx`
- Modify: `src/App.jsx` (rotta `/athletes/esempio/come-atleta`, pigra, solo staff)
- Test: `src/components/__tests__/HomeEsempio.test.jsx`

**Interfaces:**
- Consumes: `HeaderHome`, `HeroOggi`, `AnelloSettimana`, `BannerObiettivo`, `ListaInArrivo` di `src/components/HomeAtletaUI.jsx`; `assegnazioniEsempio` (Task 1).
- Produces: pagina con una fascia fissa in alto «Così lo vede il tuo atleta» e «Chiudi» (`aria-label="Chiudi"`, torna indietro); niente navbar atleta.

- [ ] **Step 1: Failing test** — saluto «Ciao Marco», workout di oggi nell'eroe, anello della settimana con i fatti, banner della gara; il tocco su un workout apre `/workout/esempio-w-…?athlete_id=esempio`; il segno di spunta dell'eroe mostra l'avviso «È un esempio: qui il tuo atleta segna l'allenamento come fatto.» e non scrive.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Marco: la sua Home, come la vede l'atleta"`

### Task 7: Il motore del tutorial

**Files:**
- Create: `src/lib/tutorial.js`, `src/lib/tutorialVisto.js`
- Test: `src/lib/__tests__/tutorial.test.js`

**Interfaces:**
- Produces:
  - `tutorialVisto.js` (l'unico che `App.jsx` importa): `CHIAVE_TUTORIAL = 'pushfit_tutorial_'`, `statoTutorial(uid) => Stato` (con i valori vuoti se manca).
  - `tutorial.js`:
    - `type Passo = { id: string, tipo: 'fai'|'guarda', guida: string|string[]|null, titolo: string, testo: string, finito?: (evento) => boolean, rotta?: string }` — `guida` è il valore di `data-guida`, un array quando telefono e PC hanno tasti diversi; `null` = fumetto al centro.
    - `capitoloDaAprire({ ruolo, iscrittoComeCentro, stato, rotta }) => 'capitolo1'|'capitolo2'|null` — capitolo 1: ruolo `coach`, non centro, `stato.capitolo1 === null`, rotta `/`; capitolo 2: ruolo `coach`, rotta che inizia con `/modelli`, `capitolo2.stato` né `fatto` né `saltato`. Admin: sempre `null`.
    - `mostraCard(stato, ruolo) => boolean` — coach, `capitolo2.stato` non `fatto`/`saltato`, `!cardChiusa`.
    - `avanza(stato, capitolo, tappa) => Stato`, `salta(stato, capitolo) => Stato`, `ricomincia(stato, capitolo) => Stato`, `segnaFatto(stato, capitolo) => Stato` — pure, restituiscono uno stato nuovo.
    - `tappaDiPartenza(stato) => 'A'|…|'E'` — la tappa salvata, o `'A'`.
    - `salvaStato(uid, stato)`.
  - **Chi è nuovo** lo dice la chiave: la scrive `Iscrizione.jsx` all'iscrizione riuscita come coach, con `capitolo1: null`. Un coach già iscritto non ha la chiave, e `statoTutorial` gli restituisce `capitolo1: 'saltato'` (capitolo 2 e card restano aperti).

- [ ] **Step 1: Failing tests** — capitolo 1 si apre per un coach nuovo su `/` e non per: admin, centro, coach già iscritto, rotta `/athletes`; capitolo 2 si apre su `/modelli` per un coach già iscritto e non dopo `salta`; `tappaDiPartenza` dopo `avanza(…, 'C')` è `'C'`; `ricomincia` riporta a `'A'`; `mostraCard` falso dopo `segnaFatto` o con `cardChiusa`; admin: `capitoloDaAprire` sempre `null`, `mostraCard` falso.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/tutorial.test.js` — FAIL
- [ ] **Step 3: Implement**; in `src/components/onboarding/Iscrizione.jsx`, all'iscrizione riuscita come coach, `salvaStato(uid, { capitolo1: null, capitolo2: { tappa: null, stato: null }, cardChiusa: false })`.
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Tutorial: il motore e le regole di apertura"`

### Task 8: La cornice: velo, buco e fumetto

**Files:**
- Create: `src/components/tutorial/CorniceTutorial.jsx`, `src/components/tutorial/Fumetto.jsx`, `src/useTastoGuida.js`
- Modify: `src/lib/indietroAndroid.js` (se serve: «Salta» del tutorial apre la conferma)
- Test: `src/components/__tests__/CorniceTutorial.test.jsx`

**Interfaces:**
- Consumes: `Passo` (Task 7).
- Produces: `<CorniceTutorial passi={Passo[]} indice={number} onAvanti={() => void} onSalta={() => void} onSaltaTappa={() => void} contatore={{ n, di }} />`; `useTastoGuida(guida) => DOMRect|null` (cerca `[data-guida="…"]`, rilegge a `scroll`, `resize`, `visualViewport` e con un `MutationObserver` sul body; `scrollIntoView({ block: 'center', behavior: 'smooth' })` alla prima apparizione).

- [ ] **Step 1: Failing tests** — passo `fai`: il velo intercetta i tocchi fuori dal buco (il bottone sotto non riceve il click), dentro il buco il click arriva al tasto vero; passo `guarda`: il bottone sotto riceve il click, la guida non avanza finché non si preme «Avanti»; «Salta» → conferma «Vuoi saltare la guida? La ritrovi in Impostazioni.» con «Salta» e «Continua»; tasto assente per 4 s (timer finti) → testo «Non trovo il tasto: continua tu, ti aspetto qui» e «Salta questa tappa»; contatore «2 di 6»; il fumetto ha `role="dialog"` e il titolo come `aria-labelledby`.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement** — il buco: quattro pannelli del velo attorno al rettangolo (non `clip-path`: i pannelli bloccano i tocchi da soli), bordo `ring-2 ring-brand` che pulsa con un keyframe nuovo in `src/index.css` (spento con `prefers-reduced-motion`); fumetto sopra o sotto il buco, dove c'è più spazio; z-index `[200]`, sopra alle modali `[150]`, così il buco può stare su un tasto dentro un foglio.
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Tutorial: velo, buco e fumetto"`

### Task 9: Montaggio in App, Impostazioni e card in Home

**Files:**
- Modify: `src/App.jsx` (`TutorialSeServe` accanto a `GuidaScheletriSeServe`; quest'ultima non parte se `statoTutorial(uid)` esiste), `src/pages/Settings.jsx` + `src/components/ImpostazioniUI.jsx` (sezione «Guida dell'app»), `src/pages/Home.jsx` (ramo coach) + `src/components/HomeCoachUI.jsx` (card)
- Create: `src/components/tutorial/Tutorial.jsx` (il regista: legge lo stato, sceglie il capitolo, ascolta gli eventi, salva)
- Test: `src/components/__tests__/TutorialApertura.test.jsx`, `src/pages/__tests__/ImpostazioniGuida.test.jsx`

**Interfaces:**
- Consumes: `statoTutorial` (Task 7) in `App.jsx`; tutto il resto pigro.
- Produces: l'evento `window.dispatchEvent(new CustomEvent('pushfit-tutorial', { detail: { tipo: string } }))`, che i passi `fai` usano in `finito` (tipi: `rotta`, `foglio-aperto`, `salvato`, `assegnato`, `modello-salvato`, `settimana-salvata`); il regista ascolta anche i cambi di rotta. `apriTutorial(capitolo)` esportata da `Tutorial.jsx` per Impostazioni e card.
  - Impostazioni: `RigaAzione` «Il primo allenamento» e «Programmare con i modelli» (ricominciano dall'inizio), `RigaInterruttore` «Atleta di esempio» (Mostra/Nascondi).
  - Card in Home coach: titolo «Impara a programmare la tua settimana», riga «Cinque minuti, una cosa alla volta.», bottone «Inizia», X `aria-label="Chiudi"` → `cardChiusa: true`.

- [ ] **Step 1: Failing tests** — coach nuovo su `/`: il capitolo 1 si apre e `GuidaScheletri automatica` no; nativo con «Collega il tuo orologio» da vedere: il capitolo 1 non si apre in quell'avvio; admin: nessuna apertura, nessuna card, ma le righe in Impostazioni ci sono e aprono il capitolo; coach già iscritto: card visibile, la X la toglie per sempre; «Atleta di esempio» spento → Marco sparisce dalla lista.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** i due test + `npm run build`: la build non deve dire che l'avvio supera 700 KB né «dati della demo nel codice pubblicato». Annotare il peso nuovo dell'avvio.
- [ ] **Step 5: Commit** `"Tutorial: apertura, Impostazioni e card in Home"`

### Task 10: Capitolo 1 «Il primo allenamento»

**Files:**
- Create: `src/components/tutorial/capitolo1.js` (i passi come dati)
- Modify (solo `data-guida` e un `dispatchEvent` dove serve): `src/components/Navbar.jsx`, `BarraAlta`, `src/pages/Athletes.jsx` (tasto del codice d'invito), `src/pages/CreateWorkout.jsx` (card categoria, aggiungi blocco, tipo, esercizio, «Genera con IA», «Salva»), `src/pages/WorkoutDetail.jsx` («Assegna», selettore)
- Test: `src/components/__tests__/Capitolo1.test.js`

**Interfaces:**
- Consumes: `Passo` (Task 7), eventi (Task 9).
- Produces: `capitolo1(uid) => Passo[]`, nell'ordine e con i testi della tabella del §3 della spec (13 righe; la riga 8 diventa tre passi). Nomi `data-guida`: `nav-home`, `nav-calendario`, `nav-crea`, `nav-atleti`, `nav-libreria`, `codice-invito`, `atleta-esempio`, `categoria-hyrox`, `aggiungi-blocco`, `tipo-blocco`, `aggiungi-esercizio`, `genera-ia`, `salva-workout`, `assegna`, `assegna-esempio`, `assegna-oggi`, `guarda-come-atleta`. Il passo 9 cambia testo con `useIaAbilitata`: «L'IA lo scrive per te.» / «L'IA si attiva quando ti abilitiamo.»

- [ ] **Step 1: Failing test** — ogni `guida` del capitolo esiste come `data-guida` nel sorgente (test che legge i file con `fs` e cerca la stringa: se qualcuno rinomina un tasto, fallisce); ogni passo `fai` ha `finito`; il passo finale ha «Più tardi» e «Continua»; nessun testo contiene emoji (`/\p{Extended_Pictographic}/u`).
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Tutorial: capitolo 1, il primo allenamento"`

### Task 11: Capitolo 2 «Programmare con i modelli»

**Files:**
- Create: `src/components/tutorial/capitolo2.js`
- Modify (`data-guida` ed eventi): `src/pages/Modelli.jsx` (le tre card, «Nuovo», card dell'allenamento, «Assegna»), `src/pages/CreateWorkout.jsx` (menu del blocco, «Salva blocco», «I miei modelli», «Salva allenamento»), `src/components/scheletri/GuidaScheletri.jsx` e `SettimanaScheletro.jsx` (nome, discipline, giorni, «Aggiungi seduta», «Dai modelli», secondo «+», «Parti da una settimana salvata», «Salva»), `RiproponiUI.jsx` e `MeseRiproposta.jsx` («Per chi», «Da quando», «⋯», «Sposta in un altro giorno», «Già in calendario», «Assegna»), `FoglioPerChi.jsx`
- Test: `src/components/__tests__/Capitolo2.test.js`

**Interfaces:**
- Consumes: `Passo`, `avanza`, `tappaDiPartenza` (Task 7); `perChi` di Marco (Task 5); `FoglioPerChi` con `esempio` (Task 5).
- Produces: `capitolo2(uid) => Record<'A'|'B'|'C'|'D'|'E', Passo[]>`, con i testi del §3 della spec, tappe A–E; tappa E solo `guarda` (spec §6). Fine: «Adesso sai programmare.» con «Manda il codice a un atleta», che apre la condivisione del codice (lo stesso gestore del tasto in Atleti). Il passo B.1, se il coach ha saltato il capitolo 1 e non ha workout, porta a `/create` invece di aprire il suo workout.

- [ ] **Step 1: Failing test** — stesse verifiche del Task 10 (ogni `guida` esiste nel sorgente, nessuna emoji); la tappa C ha otto passi nell'ordine della spec; `avanza` a fine tappa salva la tappa dopo; la tappa D sceglie `per-chi-esempio` anche con Marco nascosto.
- [ ] **Step 2: Run** — FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** — PASS
- [ ] **Step 5: Commit** `"Tutorial: capitolo 2, programmare con i modelli"`

### Task 12: Prova nel browser, memoria, suite

**Files:**
- Create: `docs/memoria/tutorial.md` (com'è fatto, le trappole trovate, il peso dell'avvio)
- Modify: `CLAUDE.md` (§8 le due chiavi; §11 una riga per `tutorial.js`, `atletaEsempio/`, `components/tutorial/` → `tutorial.md`), `docs/memoria/scheletri.md` (l'apertura automatica è passata al capitolo 2)

- [ ] **Step 1:** `npm run demo` con un coach finto: capitolo 1 dall'inizio alla fine, al telefono (`resize_window` mobile) e al PC; capitolo 2 interrotto alla tappa C, ricaricata la pagina, ripreso dalla C; Marco nascosto e ricomparso. Nessun errore in console; `read_network_requests` senza `esempio` in nessuna richiesta.
- [ ] **Step 2:** `npm test` una volta — Expected: tutti verdi (annotare il numero).
- [ ] **Step 3:** `npm run build` — avvio sotto 700 KB, nessun avviso di `sorveglia-demo`.
- [ ] **Step 4: Commit** `"Tutorial del coach: memoria e prova nel browser"`

Le prove sul telefono le fa il committente (iOS e Android: tasto indietro durante il tutorial, tastiera aperta su un passo).
