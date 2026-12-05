# Centro — Piano 2: lato titolare e coach

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dare al titolare e ai coach del centro le loro schermate: classi a orario fisso, la settimana delle lezioni con i posti, chi è prenotato, le quattro assegnazioni del workout (anche creandolo al volo nel builder), annullare e spostare una lezione, i coach del centro; e all'admin la creazione del centro da Impostazioni.

**Architecture:** tutto passa da `src/lib/centroDb.js` (piano 1), che si estende di poche funzioni; la logica pura nuova sta in `src/lib/centroSettimana.js`. Una pagina `/centro/:id` (`Centro.jsx` + `CentroUI.jsx`) con tre schede — Settimana · Classi · Coach — e i fogli con la cornice del foglio dei feedback (`FoglioListaCoach`), estratta in `CorniceFoglio.jsx`. L'ingresso è una voce della Libreria, visibile solo con l'interruttore `centro` acceso **e** se chi guarda è titolare o coach di almeno un centro. Il builder accetta `?lezioni=…&centro=…`: salva il workout come workout del centro, lo assegna e torna alla settimana.

**Tech Stack:** React 19, React Router 7, Tailwind 4, Vitest + Testing Library (`montaPagina`, `fintoSupabase`), Supabase JS.

**Spec:** `docs/superpowers/specs/2026-12-05-centro-design.md` — §2, §4, §6.2, §6.4, §7 e tutto il §9. Piano 1 (fatto e applicato): `docs/superpowers/plans/2026-12-05-centro-1-database.md`. Memoria: `docs/memoria/centro.md`.

## Global Constraints

- 🔒 **Schema congelato** (CLAUDE.md §0, 0-bis). Questo piano ha **una sola** aggiunta SQL, la funzione `centro_coach` (Task 7): si **scrive** con «PROPOSTA: NON APPLICATA» in testa e si applica solo dopo un **nuovo sì esplicito** del committente, a mano, dopo che lui ha controllato che l'URL del SQL editor sia `riyqtcssllupakjtoehj`. Finché manca, la scheda Coach funziona senza i nomi (vedi Task 7). Nessun'altra modifica al database.
- I permessi veri li impone il database: l'interfaccia nasconde, non protegge.
- Giorni in **Europe/Rome** con `oggiRoma()` di `src/lib/centro.js`; settimana da **lunedì** (`weekStartsOn: 1`); `giorni` della classe: **1 = lunedì … 7 = domenica**.
- Limiti delle classi (dal `check` SQL): nome 1–40 caratteri, giorni 1–7 elementi, durata **15–240** minuti, posti **1–500**.
- Il workout di una lezione si legge da `lezione.workout` (il join su `centro_lezioni.workout_id`), **mai** dal segnaposto.
- La copia che `centro_assegna` fa di un workout personal **tiene lo stesso titolo, codice compreso**: il codice descrive il contenuto, che è identico (decisione di questo piano).
- Interfaccia e commenti in italiano; mai «box» nel codice o nei testi. Il nome del centro nei titoli, «Centro» solo dove non c'è.
- Nuovi fogli: **la cornice del foglio dei feedback** (regola globale del committente) — dal basso sul telefono con `useBottomSheet`, a destra (`laterale`) sul desktop, X con `aria-label="Chiudi"`, `createPortal` su `document.body`.
- Conferme con `CustomConfirm`/`CustomAlert`, mai `alert()`/`confirm()`. Aptica solo dai verbi di `src/lib/aptica.js` (`vibraScelta` sulle scelte, `vibraSuccesso` dopo un'assegnazione o un salvataggio, `vibraErrore` sugli errori).
- Pagine con `.cascata` sul contenitore; testata sticky = cornice, non entra.
- Desktop solo coach: la stessa pagina, larga, con i fogli `laterale` (`useSchermoLargo`/`eDesktop` di `src/useDesktop.js`).
- Niente `jspdf`, `html-to-image` o librerie d'effetti negli import; `Centro.jsx` si carica **pigro** in `App.jsx` (il chunk `index` non deve crescere più di ~1 KB: misurarlo prima e dopo con `npm run build`).
- Ogni test nuovo si vede **fallire** rompendo apposta il codice che copre (CLAUDE.md §9).

## Review Focus

1. **Lezioni passate e già cominciate**: il database rifiuta `data < oggi` (`lezione passata`) ma **accetta** una lezione di oggi già cominciata. L'interfaccia non deve offrire l'assegnazione né su una né sull'altra (`lezioneIniziata`), e se il database risponde `lezione passata` lo dice in italiano. Test in Task 1 (`assegnabile`) e Task 5.
2. **Cambiare una classe con prenotati**: il database aggiorna solo le lezioni future **senza prenotazioni**; il coach deve leggerlo dopo il salvataggio, o crederà di aver spostato tutti. Test in Task 4.
3. **Annullare una lezione con prenotati**: le prenotazioni restano (l'atleta vedrà «Annullata», piano 3); la conferma dice quanti sono. Test in Task 5.
4. **Chi apre `/centro/<id>` di un centro non suo** (link inoltrato, coach tolto): niente errore, torna alla Libreria. L'admin invece entra in ogni centro. Test in Task 3.
5. **Il builder aperto per una lezione**: se il salvataggio del workout riesce e l'assegnazione fallisce, il workout resta (nell'archivio) e il coach lo legge; mai un'assegnazione silenziosamente persa. Test in Task 6.

---

### Task 1: la logica pura della settimana

**Files:**
- Create: `src/lib/centroSettimana.js`
- Test: `src/lib/__tests__/centroSettimana.test.js`

**Interfaces:**
- Consumes: `oggiRoma`, `lezioneIniziata`, `postiLiberi` da `src/lib/centro.js`.
- Produces:
  - `giorniSettimana(giorno: 'yyyy-MM-dd') → string[7]` — da lunedì a domenica della settimana che contiene `giorno`.
  - `perGiorno(lezioni) → Map<'yyyy-MM-dd', lezione[]>` — ordinate per `ora`.
  - `testoGiorni(giorni: number[]) → string` — `[1,3,5]` → `'Lun · Mer · Ven'`; `[1..7]` → `'Tutti i giorni'`; `[1..5]` → `'Lun–Ven'`.
  - `testoPosti(lezione) → string` — `'8/12'`; piena → `'Piena'`.
  - `assegnabile(lezione, adesso?: Date) → boolean` — false se annullata, se `data < oggiRoma(adesso)` o se `lezioneIniziata`.
  - `lezioniDelGiorno(lezioni, giorno, adesso?) → uuid[]` — gli id assegnabili di quel giorno (l'assegnazione 2 della spec).
  - `validaClasse({ nome, giorni, ora, durata_min, posti }) → { campo: messaggio } ` — vuoto se valida; limiti dei Global Constraints; `ora` `HH:MM` 00:00–23:59.
  - `oraBreve('07:00:00') → '07:00'`.

- [ ] **Step 1: i test**

```js
expect(giorniSettimana('2026-12-10')).toEqual(['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13'])
expect(giorniSettimana('2026-12-07')[0]).toBe('2026-12-07')          // il lunedì è già il primo
expect(giorniSettimana('2026-03-29')).toContain('2026-03-23')        // settimana del cambio d'ora
expect(testoGiorni([5,1,3])).toBe('Lun · Mer · Ven')
expect(testoGiorni([1,2,3,4,5])).toBe('Lun–Ven')
expect(testoGiorni([1,2,3,4,5,6,7])).toBe('Tutti i giorni')
expect(testoPosti({ posti: 12, prenotati: 8 })).toBe('8/12')
expect(testoPosti({ posti: 12, prenotati: 12 })).toBe('Piena')
// adesso = 2026-12-10T09:30:00+01:00
expect(assegnabile({ data: '2026-12-09', ora: '18:00:00', annullata: false }, adesso)).toBe(false)
expect(assegnabile({ data: '2026-12-10', ora: '07:00:00', annullata: false }, adesso)).toBe(false) // già cominciata
expect(assegnabile({ data: '2026-12-10', ora: '18:00:00', annullata: false }, adesso)).toBe(true)
expect(assegnabile({ data: '2026-12-11', ora: '18:00:00', annullata: true }, adesso)).toBe(false)
expect(lezioniDelGiorno(lezioni, '2026-12-10', adesso)).toEqual(['l-18'])   // non 'l-07', non l'annullata
expect(validaClasse({ nome: ' ', giorni: [], ora: '25:00', durata_min: 10, posti: 0 }))
  .toEqual({ nome: expect.any(String), giorni: expect.any(String), ora: expect.any(String), durata_min: expect.any(String), posti: expect.any(String) })
expect(validaClasse({ nome: 'WOD', giorni: [1], ora: '07:00', durata_min: 60, posti: 12 })).toEqual({})
expect(Object.keys(validaClasse({ nome: 'x'.repeat(41), giorni: [1], ora: '07:00', durata_min: 240, posti: 500 }))).toEqual(['nome'])
expect([...perGiorno([{ id: 'b', data: '2026-12-10', ora: '18:00:00' }, { id: 'a', data: '2026-12-10', ora: '07:00:00' }]).get('2026-12-10')].map(l => l.id)).toEqual(['a', 'b'])
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/centroSettimana.test.js` → FAIL (modulo assente).
- [ ] **Step 3:** scrivere `centroSettimana.js`. Le date si contano come stringhe con `Date.UTC` (come `giorno()` di `centro.js`), mai con il `Date` locale: un telefono all'estero sposterebbe il lunedì.
- [ ] **Step 4:** stessi test → PASS; rompere `assegnabile` (togliere il controllo `lezioneIniziata`) e vederne fallire uno.
- [ ] **Step 5:** commit `Centro: la logica della settimana` (file per nome).

---

### Task 2: la cornice dei fogli e le letture che mancano

**Files:**
- Create: `src/components/CorniceFoglio.jsx`, `src/components/__tests__/CorniceFoglio.test.jsx`
- Modify: `src/lib/centroDb.js`, `src/lib/__tests__/centroDb.test.js`

**Interfaces:**
- Produces:
  - `<CorniceFoglio titolo sottotitolo? laterale? onChiudi z?='z-[100]'>{children}</CorniceFoglio>` — la cornice di `FoglioListaCoach` (velo, maniglia, testata con X `aria-label="Chiudi"`, `role="dialog"` con `aria-label={titolo}`, `useBottomSheet`), con il corpo che scorre. **Non** si riscrivono i fogli esistenti.
  - `centroDb.leggiCentro(id) → { disponibile, centro: { id, nome, titolare_id } | null }`
  - `centroDb.leggiCentriAdmin() → { disponibile, centri: [{ id, nome, titolare_id }] }` (la policy `centri dei membri` passa da `membro_centro`, che per l'admin è vera).
  - `centroDb.aggiornaLezione(id, { annullata?, ora? })` — con `ora` scrive anche `spostata: true`; lancia l'errore.
  - `centroDb.workoutDaScegliere(centroId, testo?) → [{ id, title, date, sections, centro_id }]` — i workout dello staff: i propri (`creato_da = io`) e quelli del centro (`centro_id = centroId`), senza i segnaposto (`sections->>segnapostoCentro`), i più recenti prima, massimo 60, filtro `ilike` sul titolo se c'è testo.

- [ ] **Step 1:** test della cornice: si monta con titolo e figli; il tocco sulla X chiama `onChiudi` (dopo l'uscita: usare i timer finti come `FoglioListaCoach.test.jsx`); con `laterale` niente maniglia. Test di `centroDb` con `fintoSupabase` per le quattro funzioni: tabella assente → `disponibile: false`; `aggiornaLezione(id, { ora: '19:00' })` manda `{ ora: '19:00', spostata: true }`; `workoutDaScegliere` esclude il segnaposto.
- [ ] **Step 2:** i test → FAIL.
- [ ] **Step 3:** la cornice copiando il markup di `FoglioListaCoach` (non importandolo); le funzioni in `centroDb.js` con lo stesso stile delle letture esistenti.
- [ ] **Step 4:** PASS; vedere fallire il test della X togliendo `aria-label`.
- [ ] **Step 5:** commit `Centro: la cornice dei fogli e le letture del coach`.

---

### Task 3: l'ingresso — Libreria, rotte, scelta del centro

**Files:**
- Create: `src/useMieiCentri.js`, `src/pages/Centro.jsx` (per ora: guardia + testata), `src/pages/__tests__/Centro.test.jsx`
- Modify: `src/pages/Libreria.jsx`, `src/pages/__tests__/Libreria.test.jsx`, `src/App.jsx`

**Interfaces:**
- Consumes: `leggiMieiCentri`, `leggiCentro` (Task 2), `useFunzione('centro')`, `SoloSeAccesa`.
- Produces:
  - `useMieiCentri() → null | [{ id, nome, ruolo }]` — solo `ruolo` `titolare`|`coach`; `null` finché non si sa; `[]` con la migrazione assente o la funzione spenta. Letto una volta per montaggio.
  - Rotte (pigre) dentro `<SoloSeAccesa nome="centro">`: `/centro` (con un centro solo → `Navigate` a `/centro/<id>`; con più centri → elenco da toccare; con nessuno → `/libreria`) e `/centro/:id` (query `?giorno=yyyy-MM-dd&scheda=settimana|classi|coach`).
  - In `Centro.jsx`: `ruolo` del visitatore = quello di `useMieiCentri`; admin senza riga = `'titolare'` (vede tutto, come `staff_centro`).

- [ ] **Step 1:** test della Libreria: con `useMieiCentri` → `[{ nome: 'CrossFit Torino' }]` compare la voce **«CrossFit Torino»** con dettaglio «Classi e lezioni del centro», dopo Modelli e prima del Cestino; con due centri la voce è «Centri» e porta a `/centro`; con `[]` o `null` niente voce. Test di `Centro`: id non mio da coach → finisce su `/libreria`; da admin entra; mentre `useMieiCentri` è `null` non disegna niente.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** il hook (prima `useFunzione('centro')`, poi `leggiMieiCentri` solo se accesa), la voce della Libreria (icona `Building2` di lucide), le rotte in `App.jsx` accanto a quelle dei Team, `Centro.jsx` con la testata sticky (nome del centro, «‹» indietro alla Libreria).
- [ ] **Step 4:** PASS; misura del chunk `index` prima e dopo (`npm run build`, segnarle nel commit).
- [ ] **Step 5:** commit `Centro: l'ingresso dalla Libreria`.

---

### Task 4: la scheda Classi

**Files:**
- Create: `src/components/centro/ClassiUI.jsx`, `src/components/centro/FoglioClasse.jsx`, `src/components/centro/__tests__/FoglioClasse.test.jsx`
- Modify: `src/pages/Centro.jsx`, `src/pages/__tests__/Centro.test.jsx`

**Interfaces:**
- Consumes: `leggiClassi`, `salvaClasse`, `disattivaClasse`, `validaClasse`, `testoGiorni`, `oraBreve`, `CorniceFoglio`.
- Produces: `<FoglioClasse classe? centroId laterale onSalvata(classe) onChiudi />`.

Ogni classe è una riga: nome, `testoGiorni`, ora, durata, posti; le disattivate in fondo, grigie, con «Riattiva». In cima «Nuova classe». Il foglio: nome; sette pillole Lun…Dom; ora; durata (stepper a passi di 15); posti (stepper); «Salva»; per una classe esistente «Disattiva» con `CustomConfirm` («Le lezioni già prenotate restano; non se ne creano di nuove»).

- [ ] **Step 1:** test del foglio: i messaggi di `validaClasse` sotto i campi e «Salva» che non chiama `salvaClasse` finché non è valida; una classe valida chiama `salvaClasse({ centro_id, nome, giorni, ora, durata_min, posti })` con `giorni` **ordinati**; in modifica, dopo il salvataggio, compare il testo **«Le lezioni che hanno già dei prenotati restano come erano.»** (Review Focus 2). Test della pagina: la scheda Classi elenca le attive prima delle disattivate.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS (vederne fallire uno). **Step 5:** commit `Centro: le classi`.

---

### Task 5: la settimana, la lezione, i prenotati, le quattro assegnazioni

**Files:**
- Create: `src/components/centro/SettimanaUI.jsx`, `src/components/centro/FoglioLezione.jsx`, `src/components/centro/FoglioSceltaWorkout.jsx`, test per i tre in `src/components/centro/__tests__/`
- Modify: `src/pages/Centro.jsx`, `src/pages/__tests__/Centro.test.jsx`

**Interfaces:**
- Consumes: `leggiLezioni`, `leggiPrenotati`, `assegna`, `aggiornaLezione`, `workoutDaScegliere`, tutto il Task 1.
- Produces: `assegnaA(ids: uuid[], workoutId: uuid | null)` in `Centro.jsx`, usata dai fogli; rilegge la settimana dopo ogni scrittura.

La settimana: frecce ‹ › e «Oggi»; sette giorni in colonna (sul desktop in griglia); per ogni lezione ora, nome della classe (da `classe_id` → classi lette nel Task 4), `testoPosti`, il titolo del workout o «Nessun workout». Annullata: barrata, «Annullata».
Le quattro assegnazioni (spec §6.2):
1. tocco su una lezione → `FoglioLezione` → «Scegli workout»;
2. su ogni giorno con lezioni assegnabili il bottone **«Workout del giorno»** → `FoglioSceltaWorkout` per `lezioniDelGiorno`;
3. **«Seleziona»** in testata → caselle sulle lezioni assegnabili, poi «Assegna a N lezioni»;
4. = la 1 ripetuta.
`FoglioLezione`: data e ora, posti, i prenotati per nome (`leggiPrenotati`, «Nessuno prenotato»), il workout (tocco → `/workout/<id>`), «Scegli workout» / «Cambia» / «Togli» (`assegna([id], null)` con conferma), «Crea nuovo» (→ builder, Task 6), «Sposta» (solo ora, stesso giorno), «Annulla lezione» / «Ripristina». Le azioni di scrittura spariscono se la lezione non è `assegnabile`; «Ripristina» resta finché la lezione non è cominciata.
`FoglioSceltaWorkout`: ricerca, elenco da `workoutDaScegliere` con la corsia del colore di categoria, «Crea nuovo» in cima.

- [ ] **Step 1:** test:
  - `SettimanaUI`: una lezione di ieri e una di oggi già cominciata **non** hanno la casella in selezione né «Workout del giorno» le conta (Review Focus 1);
  - «Workout del giorno» → scelta → `assegna(['l-18', 'l-19'], 'w1')`, poi `vibraSuccesso`;
  - selezione di due lezioni di giorni diversi → `assegna` con entrambe;
  - `assegna` che lancia `{ message: 'lezione passata' }` → `CustomAlert` «Questa lezione è già passata: aggiorna la settimana.»;
  - «Annulla lezione» con 3 prenotati → la conferma dice **«3 prenotati la vedranno annullata.»** e poi `aggiornaLezione(id, { annullata: true })` (Review Focus 3);
  - «Sposta» → `aggiornaLezione(id, { ora: '19:00' })`;
  - `FoglioLezione` elenca i prenotati per «Nome Cognome»;
  - `FoglioSceltaWorkout` filtra per testo e non mostra il segnaposto.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS (vedere fallire il test di Review Focus 1 togliendo il filtro). **Step 5:** commit `Centro: la settimana e le assegnazioni`.

---

### Task 6: il builder per una lezione

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` (solo `Costruttore`, parametri e `salva`), `src/components/centro/FoglioLezione.jsx`, `src/components/centro/FoglioSceltaWorkout.jsx`
- Test: `src/pages/__tests__/CreaWorkoutCentro.test.jsx`

**Interfaces:**
- Consumes: `assegna` (centroDb).
- Produces: `/create?centro=<id>&lezioni=<id1,id2>&date=<yyyy-MM-dd>` — chi apre il builder da una lezione (`date` = il giorno della prima lezione).

Con `centro` e `lezioni`: il nuovo workout si salva con `centro_id` nel `payload`; poi `assegna(lezioni, nuovoId)`; poi si torna a `/centro/<id>?giorno=<date>` (replace) invece che alla scheda. Con `edit`, `aw_id` o `athlete_id` presenti i due parametri del centro si **ignorano** (un workout non è di un atleta e di una lezione insieme). In testata del builder una riga «Per: CrossFit Torino · gio 10 dic, 2 lezioni».

- [ ] **Step 1:** test: con i parametri, l'insert porta `centro_id` e poi parte `assegna(['l1','l2'], id)` e la navigazione va a `/centro/c1?giorno=2026-12-10`; se `assegna` fallisce il workout è già salvato: si va comunque alla settimana, con `CustomAlert` «Workout salvato, ma non assegnato: riprova dalla lezione.» (Review Focus 5); con `athlete_id` presente `centro_id` non c'è.
- [ ] **Step 2:** FAIL. **Step 3:** implementare (leggere prima `docs/memoria/crea-workout.md`, «salvataggio e bozza»: la bozza locale non deve tenere i parametri del centro). **Step 4:** PASS + `npx vitest run src/pages/__tests__` per i test del builder esistenti. **Step 5:** commit `Centro: il builder crea per una lezione`.

---

### Task 7: i coach del centro (titolare)

**Files:**
- Create: `supabase/schema/centro_coach_2026-12-05.sql` (PROPOSTA: NON APPLICATA), `src/components/centro/CoachUI.jsx`, test in `src/components/centro/__tests__/CoachUI.test.jsx`
- Modify: `src/lib/centroDb.js` (+ test), `src/pages/Centro.jsx`, `tools/verifica-centro.sql`, `tools/prova-centro/prova.sh` se serve

**Interfaces:**
- Consumes: `aggiungiCoach`, `togliMembro`.
- Produces: `centroDb.leggiCoachCentro(centroId) → { disponibile, coach: [{ utente_id, ruolo, nome, cognome, email }] }`.

Oggi lo staff del centro legge le righe di `centro_membri` ma **non i nomi** dei coach (la loro riga di `athletes` non è sua). Serve una funzione, additiva: `centro_coach(p_centro uuid) returns table(utente_id uuid, ruolo text, nome text, cognome text, email text)`, `security definer`, `set search_path = ''`, righe con ruolo `titolare`|`coach` di quel centro, vuota se non `staff_centro(p_centro)`; `revoke execute … from public, anon`. Si prova sul Postgres locale (`tools/prova-centro/prova.sh`) con un caso nuovo in `verifica-centro.sql` (un coach di un altro centro riceve zero righe).
⚠️ **Si applica solo dopo un nuovo sì esplicito** (Global Constraints). Fino ad allora `leggiCoachCentro` torna `disponibile: false` (`PGRST202`) e la scheda mostra solo «Aggiungi un coach» e la frase «L'elenco dei coach arriva con il prossimo aggiornamento del database.»

La scheda (solo titolare; un coach non la vede): l'elenco (titolare in cima, «Tu» accanto a sé), «Togli» su ogni coach con `CustomConfirm` («Esce dal centro; i suoi atleti personal restano suoi»), «Aggiungi un coach» con un campo email → `aggiungiCoach`; `false` → «Nessun account con questa email: deve prima registrarsi a PUSHFIT.»; l'errore «è un atleta» del database → «Questa email è di un atleta seguito in personal: non può diventare coach del centro.»

- [ ] **Step 1:** test SQL (caso nuovo) e test di `CoachUI`/`centroDb` per i tre esiti di «Aggiungi» e per l'elenco assente.
- [ ] **Step 2:** FAIL (Postgres locale: `prova.sh` deve stampare `FALLITO` prima della funzione). **Step 3:** implementare. **Step 4:** `prova.sh` pulito + vitest PASS. **Step 5:** commit `Centro: i coach del centro (funzione centro_coach da applicare)`.

---

### Task 8: l'admin crea un centro

**Files:**
- Create: `src/components/centro/FoglioCentri.jsx`, test in `src/components/centro/__tests__/FoglioCentri.test.jsx`
- Modify: `src/pages/Settings.jsx` (accanto a «Coach», solo `eAdmin(role)`), `src/components/ImpostazioniUI.jsx` se la riga sta lì

**Interfaces:**
- Consumes: `leggiCentriAdmin`, `creaCentro`, `useFunzione('centro')`.

Una riga «Centri» nella sezione dell'admin (visibile anche con l'interruttore spento, così si prepara un centro prima di accenderlo: dirlo nel sottotitolo, «Spenti per gli altri»). Il foglio: l'elenco dei centri (tocco → `/centro/<id>`) e «Nuovo centro»: nome (1–60) ed email del titolare → `creaCentro`. Gli errori del database in italiano: `account non trovato` → «Nessun account con questa email: il titolare deve prima registrarsi a PUSHFIT.»; `non autorizzato` (anche `demo@fleofit.it`) → «Solo un admin può creare un centro.» La riga si mostra anche a `demo@fleofit.it`: è il database che rifiuta.

- [ ] **Step 1:** test: la riga c'è per l'admin e non per il coach; «Nuovo centro» con nome vuoto non chiama `creaCentro`; successo → il centro compare nell'elenco e `vibraSuccesso`; i due errori con il loro testo.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS. **Step 5:** commit `Centro: l'admin crea i centri`.

---

### Task 9: l'ambiente di prova

**Files:**
- Create: `src/demoCentro.js` (come `src/demoCestino.js`)
- Modify: `src/demoSemi.js`, `src/supabaseDemo.js`

Semi: un centro «CrossFit Demo» con il coach della demo **titolare**, un secondo coach, tre classi (WOD lun–ven 07:00 e 18:30 da 12 posti, Hyrox mar/gio 19:30 da 8), lezioni da oggi a 28 giorni generate nel seme, tre atleti dei semi come membri (uno scaduto da 2 giorni, uno sospeso), qualche prenotazione e un workout del centro assegnato a oggi; riga `centro` in `funzioni_app` come le altre. RPC finte in `demoCentro.js`: `centro_occupati`, `centro_prenotati`, `centro_atleti`, `centro_coach`, `centro_assegna` (con la copia e `lezione passata`), `centro_crea`, `centro_aggiungi_coach`, `centro_togli_membro`.

- [ ] **Step 1:** test di `demoCentro.js` (le RPC rispondono come quelle vere sui semi: occupati per lezione, copia di un workout non del centro, errore sul passato).
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS, poi `npm run demo` e un giro vero nel browser (Libreria → centro → assegna «Workout del giorno» → Classi → Coach), con uno screenshot per il committente.
- [ ] **Step 5:** commit `Centro: il centro nella demo`.

---

### Task 10: la memoria e il controllo finale

**Files:**
- Modify: `docs/memoria/centro.md` (le schermate del coach, le decisioni di questo piano), `CLAUDE.md` §11 (i file nuovi nella riga del centro; §0-bis solo se `centro_coach` viene applicata), `BACKLOG.md`

- [ ] **Step 1:** `npm test` (tutta la suite; il test `CreaWorkoutBuilder` «un esercizio già nel blocco resta nella lista» è noto per andare in timeout sotto carico: se fallisce, rilanciarlo da solo e dirlo), `npx eslint src/lib/centroSettimana.js src/components/centro src/pages/Centro.jsx src/useMieiCentri.js`, `npm run build` con il peso di `index`.
- [ ] **Step 2:** aggiornare memoria, CLAUDE.md e backlog (nel backlog: «Atleti del centro» e inviti → piano 4; il centro di prova di `demo@fleofit.it` in produzione → prima della release che accende il centro); commit `Centro: memoria del piano 2`.
