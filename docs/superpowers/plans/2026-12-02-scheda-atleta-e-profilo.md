# Scheda atleta (coach) e profilo (atleta) — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sul telefono la scheda atleta del coach diventa testata compatta + settimana + riquadri, e `/profile` dell'atleta diventa una pagina basic a righe con sotto-pagine.

**Architecture:** `AthleteDetail.jsx` resta l'unico che carica i dati; sceglie fra tre impaginazioni (desktop invariato · coach-telefono · profilo-atleta) e, su `/profile/:sezione`, mostra un pezzo solo. I pezzi visivi nuovi sono di sola presentazione in `SchedaAtletaUI.jsx` e in un file nuovo `ProfiloAtletaUI.jsx`; la regola dello stato della settimana è pura in `src/lib/`.

**Tech Stack:** React 19, React Router 7, Tailwind 4, lucide-react, Vitest + Testing Library (`montaPagina`, `fintoSupabase`).

**Spec:** `docs/superpowers/specs/2026-12-02-scheda-atleta-e-profilo-design.md` (leggerlo prima di ogni task). Memoria: `docs/memoria/scheda-atleta.md`.

## Global Constraints

- Il desktop (`desktop === true`) **non cambia**: ogni ramo nuovo è dietro `!desktop`.
- Nessuna migrazione, nessuna tabella: solo dati già letti (più `leggiMioCoach`).
- Niente fogli dal basso; niente emoji; icone solo `lucide-react`, monocolore.
- Colori del §6 di CLAUDE.md invariati; superfici `SUPERFICIE` (`#18181b`, raggio 24), cerchio icona `#232327`.
- Il nome dell'atleta resta un `<h1>` (i test lo cercano lì).
- `SettimanaInVista` è condivisa con Home e `HomeRiepilogoTelefono`: solo prop **opzionali**, e non importa niente da `AthleteDetail`/`SchedaAtletaUI` (chunk della Home, `HomeChunk.test.jsx`).
- La nota del coach si mostra **solo** da `pausaAtleta.testo`, mai `athlete.notes` grezzo.
- Testi dell'interfaccia in italiano, nomi come nel file che si tocca.
- Ogni test nuovo si vede fallire prima (CLAUDE.md §9, ultima riga).

## Review Focus

1. Atleta senza nessun workout negli ultimi 30 giorni → «Segue il programma» mostra «—» e «niente assegnato», mai «0%» (Task 4).
2. Allenamento **libero** (`sections.isAutonomous`) nella settimana → niente «Sposta»; «Elimina» resta (Task 3).
3. Uno staff (admin che simula o coach) che apre `/profile/andamento` → rimandato a `/profile` con `replace`, nessuna pagina vuota (Task 6).
4. `/profile/qualcosa` sconosciuto → `/profile` con `replace` (Task 6).
5. Atleta senza coach (nessuna risposta da `mio-coach`, niente in cache) → nessuna riga «Coach …» e nessuna scritta «null» (Task 5).

---

### Task 1: lo stato di un workout nella settimana

**Files:**
- Create: `src/lib/statoSettimana.js`
- Test: `src/lib/__tests__/statoSettimana.test.js`

**Interfaces:**
- Produces: `statoInSettimana({ status, completed_date }, oggi: 'yyyy-MM-dd') -> 'Fatto' | 'Saltato' | 'Da fare'`

- [ ] **Step 1: test** `statoInSettimana`:
  - `{status:'completed', completed_date:'2026-12-01'}`, oggi `'2026-12-02'` → `'Fatto'`
  - `{status:'pending', completed_date:'2026-12-01'}` → `'Saltato'`
  - `{status:'pending', completed_date:'2026-12-02'}` → `'Da fare'` (oggi non è saltato)
  - `{status:'pending', completed_date:'2026-12-05'}` → `'Da fare'`
  - `{status:'completed', completed_date:'2026-12-05'}` → `'Fatto'`
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/statoSettimana.test.js` → FAIL (modulo assente)
- [ ] **Step 3:** implementare; confronto fra stringhe `yyyy-MM-dd`.
- [ ] **Step 4:** stesso comando → PASS
- [ ] **Step 5:** commit `Scheda: lo stato di un workout nella settimana (fatto, saltato, da fare)`

### Task 2: `SettimanaInVista` accetta righe disegnate da fuori

**Files:**
- Modify: `src/components/SettimanaInVista.jsx`
- Test: `src/components/__tests__/SettimanaInVista.test.jsx` (nuovo)

**Interfaces:**
- Produces: prop opzionale `rigaVoce?: (voce) => ReactNode`. Se c'è, ogni voce del giorno scelto è `<li key={voce.id}>{rigaVoce(voce)}</li>` al posto del bottone di default. `massimo` vale come prima (il chiamante passa `Infinity` per vederle tutte).

- [ ] **Step 1: test** (giorno = oggi, due voci):
  - senza `rigaVoce` → due bottoni con i titoli (comportamento di oggi)
  - con `rigaVoce={v => <span data-testid="r">{v.titolo}</span>}` → due `getAllByTestId('r')`, nessun bottone col titolo
  - con `massimo={Infinity}` e 6 voci → 6 righe, nessun «Tutti i 6 del giorno»
- [ ] **Step 2:** `npx vitest run src/components/__tests__/SettimanaInVista.test.jsx` → i casi con `rigaVoce` FAIL
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** stesso comando + `npx vitest run src/pages/__tests__/HomeChunk.test.jsx` → PASS
- [ ] **Step 5:** commit `Settimana: le righe si possono disegnare da fuori (per la scheda atleta)`

### Task 3: la riga della settimana per il coach (nota, sposta, elimina, segna fatto)

**Files:**
- Modify: `src/components/SchedaAtletaUI.jsx` (`RigaProssimo`)
- Modify: `src/pages/AthleteDetail.jsx` (`ProssimoConNota`, `pSettimana`)
- Test: `src/pages/__tests__/SchedaAtletaSettimana.test.jsx` (nuovo; stessa impalcatura di `SchedaAtleta.test.jsx`, `comeCoach()`)

**Interfaces:**
- Consumes: `statoInSettimana` (Task 1), `rigaVoce` (Task 2).
- Produces: `RigaProssimo` con prop nuove opzionali `stato?: string` (testo a destra del titolo, colore: Fatto `text-green-400`, Saltato `text-red-400`, Da fare `text-muted`) e `onFatto?: () => void` + `fatto?: boolean` (bottone `aria-label` «Segna fatto» / «Fatto», icona `CheckCircle2`, a sinistra di Nota). Se `giorno` manca, la colonna del giorno non c'è.
- Produces: in `AthleteDetail`, `pSettimana` passa a `SettimanaInVista` tutte le assegnazioni (anche pending), `massimo={Infinity}` e `rigaVoce` che monta `ProssimoConNota` con `stato={statoInSettimana(aw, oggi)}`, `onFatto={() => toggleWorkoutStatus(...)}` (stessa firma usata da `TodayAthleteWorkoutCard`), `onSposta` solo se `spostabile(sections)`, `onRimuovi`.

- [ ] **Step 1: test** (coach, telefono; workout pending oggi «Hyrox Strength», pending ieri «Lungo», libero oggi):
  - nella regione «Questa settimana», toccando il giorno di ieri: «Lungo» con «Saltato»
  - oggi: «Hyrox Strength» con «Da fare»; click su «Segna fatto» → `athlete_workouts` aggiornato a `completed` (come il test di oggi su `TodayAthleteWorkoutCard`)
  - la riga del libero non ha «Sposta l'allenamento», ha «Elimina l'allenamento»
  - click su «Nota» apre il campo della nota sotto la riga
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/SchedaAtletaSettimana.test.jsx` → FAIL
- [ ] **Step 3:** implementare `RigaProssimo` e `pSettimana`.
- [ ] **Step 4:** stesso comando + `npx vitest run src/pages/__tests__/AthleteDetailSposta.test.jsx` → PASS
- [ ] **Step 5:** commit `Scheda atleta: la settimana del coach con stato e azioni su ogni workout`

### Task 4: coach, telefono — testata compatta, riquadri, niente «Oggi»

**Files:**
- Modify: `src/components/SchedaAtletaUI.jsx` (nuovi `TestataCompatta`, `RiquadriAtleta`; esportare `Tacche`)
- Modify: `src/pages/AthleteDetail.jsx` (ramo `!desktop && !isOwnProfile`)
- Modify: `src/pages/__tests__/SchedaAtleta.test.jsx` (e gli altri `AthleteDetail*.test.jsx` che falliscono: aggiornarli scrivendo nel test il perché)

**Interfaces:**
- Produces: `TestataCompatta({ foto, nome, anagrafica, social, pillola, onErroreFoto, onIndietro, onMenu, onAggiungiFoto })`: bottone vetro «Torna indietro» · avatar 52px bordo `brand` (monogramma senza foto; tocco sul tondo vuoto → `onAggiungiFoto`) · `<h1>` nome + riga anagrafica/social · bottone vetro «Altre azioni». Pillola sotto il nome.
- Produces: `RiquadriAtleta({ aderenza, sforzo, carico: { delta, settimane }, volume, obiettivo?, comeStai?, frase, dettaglio })`:
  - riquadro largo «Segue il programma»: `aderenza.percentuale` + `%`, `Tacche`, «{fatti} su {assegnati} fatti · ultimi 30 giorni»; se `aderenza.assegnati === 0` → «—» e «niente assegnato»
  - griglia 2 colonne: Obiettivo (se c'è; `onClick` apre la gara), Sforzo (`BarraFasce`), Carico (delta + 4 barre, volume in riga sotto: «{minuti} min»), Come sta oggi (se `comeStai`: `fasciaComeStai(punteggio(r)).etichetta` + le quattro `parolaRisposta`)
  - un riquadro assente non lascia buchi (griglia `grid-cols-2`, l'ultimo dispari va `col-span-2`)
  - sotto, la frase + dettaglio
  - titolo sezione `<h2>` «Come sta andando» con dettaglio «30 giorni» (i test lo cercano così)
- Ordine telefono-coach in `AthleteDetail`: `TestataCompatta` → testo pausa → `pSettimana` → `RiquadriAtleta` → `pRecupero` (la card Garmin, larga, solo se c'è) → `pPiano` → `pProfilo` → `pNote` → `pStoricoRecord` → `pBarra`. **`pOggi` e `pObiettivo` non sono più montati sul telefono-coach** (l'obiettivo è un riquadro). Il wrapper a margini negativi della foto sparisce su questo ramo.

- [ ] **Step 1: test** (in `SchedaAtleta.test.jsx`, coach):
  - c'è `heading level 1` «Marco Ferrero» e nessun elemento con `data-modo-foto`
  - «Segue il programma» mostra «67%» e «2 su 3 fatti» con 2 fatti su 3 negli ultimi 30 giorni
  - senza assegnazioni: «—» e «niente assegnato», nessun «0%»
  - con un evento futuro: riquadro con il numero dei giorni; senza: nessun «Obiettivo»
  - nessuna regione «Oggi» (`queryByRole('region', { name: 'Oggi' })` null)
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/SchedaAtleta.test.jsx` → FAIL
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** `npx vitest run src/pages/__tests__/` → PASS (aggiornare i test vecchi che descrivono la testata con la foto o «Oggi» sul telefono-coach, col perché in un commento)
- [ ] **Step 5:** commit `Scheda atleta, coach su telefono: testata compatta e riquadri al posto della foto grande`

### Task 5: profilo dell'atleta basic

**Files:**
- Create: `src/components/ProfiloAtletaUI.jsx`
- Modify: `src/pages/AthleteDetail.jsx` (ramo `isOwnProfile && role === 'athlete' && !desktop`; stato `nomeCoach`)
- Test: `src/pages/__tests__/ProfiloAtleta.test.jsx` (nuovo, `comeAtleta()`); aggiornare i test `/profile` di `SchedaAtleta*.test.jsx`, `AthleteDetailPausa`, `AthleteDetailRecupero`, `AthleteDetailNotaCompletamento`, `SchedaAtletaRecap`, `SchedaAtletaDalleNote`, `NavigazioneApp` che cercano sezioni in pagina: spostarli sulla sotto-pagina giusta (Task 6) o sulla riga.

**Interfaces:**
- Produces (in `ProfiloAtletaUI.jsx`): `TestaProfilo({ foto, nome, coach, onModifica, onErroreFoto })` — titolo `<h2>` «Profilo», avatar 96px con bollino `brand` `Pencil` (`aria-label` «Modifica profilo»), `<h1>` nome, riga grigia «Coach {coach}» solo se `coach`; `NotaCoach({ testo })` — riquadro «Dal tuo coach», `null` se `!testo`; `GruppoProfilo({ titolo, children })`; `RigaProfilo({ icona, titolo, onClick })` — cerchio 38px `#232327` con icona Lucide grigio chiaro, titolo, `ChevronRight`.
- `AthleteDetail`: `const [nomeCoach, setNomeCoach] = useState(() => coachSalvato(user?.id))` + effetto `leggiMioCoach(supabase, user.id).then(setNomeCoach)` **solo** sul ramo profilo-atleta.
- Righe: gruppo «Il mio allenamento»: Come sto andando (`TrendingUp`) → `/profile/andamento` · Prossimi allenamenti (`CalendarDays`) → `/profile/prossimi` · Storico (`FolderArchive`) → `/storico` · Personal record (`Trophy`) → `/profile/record` · Le mie scarpe (`Footprints`) → `/scarpe`, solo se `conScarpe` · Aggiungi allenamento libero (`Plus`) → apre la modale di oggi. Gruppo «Account»: Modifica profilo (`Pencil`) → `setShowEditModal(true)` · Impostazioni (`Settings`) → `/settings`.
- Niente «Altre azioni» sul profilo atleta.

- [ ] **Step 1: test** (`ProfiloAtleta.test.jsx`):
  - `<h1>` «Marco Ferrero»; bottoni «Come sto andando», «Prossimi allenamenti», «Storico», «Personal record», «Modifica profilo», «Impostazioni»
  - nessun «Altre azioni», nessun «Come stai andando» in pagina
  - con `notes: '[PAUSA: 2026-11-01]\nRiposo questa settimana'` → «Dal tuo coach» e «Riposo questa settimana», mai «[PAUSA»
  - `functions.invoke('mio-coach')` → `{ nome: 'Federico' }` → «Coach Federico»; risposta d'errore e cache vuota → nessun testo «Coach» e nessun «null»
  - click «Come sto andando» → percorso `/profile/andamento` (rotta di prova che stampa il percorso)
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/ProfiloAtleta.test.jsx` → FAIL
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** `npx vitest run src/pages/__tests__/ src/__tests__/NavigazioneApp.test.jsx` → PASS (dopo Task 6 per i test spostati sulle sotto-pagine: se questo task si fa prima, quei test si aggiornano nel Task 6)
- [ ] **Step 5:** commit `Profilo dell'atleta: pagina basic a righe, nota del coach sotto il nome`

### Task 6: le sotto-pagine `/profile/:sezione`

**Files:**
- Modify: `src/App.jsx` (rotta `/profile/:sezione` → `<AthleteDetail />`)
- Modify: `src/pages/AthleteDetail.jsx` (`const { id: paramId, sezione } = useParams()`)
- Modify: `src/components/Navbar.jsx` (voce Profilo con `anche={['/profile']}`)
- Test: `src/pages/__tests__/ProfiloAtleta.test.jsx`

**Interfaces:**
- Consumes: i pezzi esistenti `pDati` (andamento + recupero), `pObiettivo` + `pOggi` + `pPiano` (prossimi), il blocco record di `pStoricoRecord` già aperto (record).
- `SEZIONI_PROFILO = { andamento: 'Come sto andando', prossimi: 'Prossimi allenamenti', record: 'Personal record' }`.
- Con `sezione`: se `role !== 'athlete'` o la sezione non è in `SEZIONI_PROFILO` → `<Navigate to="/profile" replace />`. Altrimenti: riga in testa con bottone vetro «Torna indietro» (`navigate('/profile')`) e `<h1>` col titolo della sezione, poi solo quel pezzo.

- [ ] **Step 1: test** (montaggio con `percorso`/`rotta` `/profile/:sezione`, più una rotta `/profile` che stampa «PROFILO»):
  - atleta su `/profile/andamento` → `<h2>` «Come stai andando» e «30 giorni»
  - atleta su `/profile/record` → «Aggiungi personal record»
  - atleta su `/profile/prossimi` → regione «In programma», nessuna regione «Calendario»
  - atleta su `/profile/boh` → «PROFILO»
  - admin su `/profile/andamento` → «PROFILO»
  - «Torna indietro» → «PROFILO»
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/ProfiloAtleta.test.jsx` → i nuovi FAIL
- [ ] **Step 3:** implementare; spostare qui i vecchi test `/profile` rimasti rossi dal Task 5.
- [ ] **Step 4:** `npm test` → PASS tutto; `npx eslint src/pages/AthleteDetail.jsx src/components/SchedaAtletaUI.jsx src/components/ProfiloAtletaUI.jsx src/components/SettimanaInVista.jsx` senza problemi nuovi
- [ ] **Step 5:** commit `Profilo dell'atleta: andamento, prossimi e record in pagine loro`

### Task 7: prova a occhio e memoria

**Files:**
- Modify: `docs/memoria/scheda-atleta.md` (sezione nuova «9-scheda-compatta», 02/12/2026: cosa c'è, perché, le scelte dello spec), `DESIGN.md` («La scheda atleta»: testata compatta e profilo basic), `CLAUDE.md` §11 (riga di `scheda-atleta.md`: aggiungere `ProfiloAtletaUI`, `statoSettimana.js`)

- [ ] **Step 1:** `npm run demo` (preview), 375×812: `/athletes/at-sara` come coach — prima schermata = testata, settimana, «Segue il programma»; nessuna foto grande. `npm run demo:atleta` → `/profile` e le tre sotto-pagine; screenshot di tutte e due.
- [ ] **Step 2:** desktop (1440): `/athletes/at-sara` identica a prima.
- [ ] **Step 3:** `npm run build`: `index` resta sotto il `chunkSizeWarningLimit` (620 KB).
- [ ] **Step 4:** aggiornare la memoria; commit `Memoria: scheda atleta compatta e profilo basic`
