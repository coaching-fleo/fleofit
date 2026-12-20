# Tutorial del coach: grafica «Faro» e mai bloccati — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La guida del coach prende la grafica A «Faro» (foro arrotondato, fumetto compatto in vetro con la punta) e non lascia mai il coach fermo: se il tasto del passo sparisce, «Riportami lì» o «Salta questo passo».

**Architecture:** La grafica sta tutta in `CorniceTutorial.jsx` (velo, foro, contorno, posizione) e `Fumetto.jsx` (il riquadro). Lo stato «perso» lo rileva la cornice e lo risolve il regista `Tutorial.jsx`, che sa le pagine dei passi; i capitoli dichiarano come dati a quale passo tornare (`ritorno`) e fin dove saltare (`saltaFinoA`).

**Tech Stack:** React 19, Tailwind 4 (token in `src/index.css`), lucide-react, Vitest + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-20-tutorial-grafica-design.md`. Riferimento visivo: la variante A nella copia `../fleofit-app-prove-guida` (`src/components/tutorial/Fumetto.jsx`, `FumettoA`, e `CorniceTutorial.jsx`, ramo `variante === 'A'`): misure, ombre e classi si prendono da lì.

## Global Constraints

- Colori: brand `#f1c517` (classe `bg-brand`/`text-brand`), nessun colore nuovo; testi italiani corretti e cordiali; nessuna emoji (CLAUDE.md §0.3, regole del committente).
- Velo: opacità `.78`; raggio del foro `min(18, altezza/2, larghezza/2)`; il foro scorre in `0,4 s` con `cubic-bezier(.2,.8,.2,1)`.
- Fumetto: larghezza `min(300, larghezza schermo − 24)`, angoli 22, vetro `#18181b` al 90% con sfocatura, bordo bianco al 9%, riga di luce gialla in cima; «Tocca qui» (icona `Hand`) nei «fai», «Guarda» (icona `Eye`) nei «guarda».
- Foglio intero: foro più alto del **42%** dello schermo ⇒ niente scuro, solo contorno, fumetto in striscia larga `min(520, schermo − 24)` dal lato opposto al foro, senza punta.
- Perso: subito se la pagina non è quella in cui il tasto del passo è stato trovato; dopo **1,5 s** se è la stessa pagina; dopo **4 s** se il tasto non è mai stato trovato.
- Testi del fumetto perso, esatti: titolo «Torniamo al passo.», testo «Ti sei spostato da dove eravamo.», bottoni «Riportami lì» (giallo) e «Salta questo passo» (quieto).
- «Salta questa tappa» sparisce ovunque.
- Tasto indietro Android: «Salta» in alto resta il solo `data-indietro` (con la conferma aperta, «Continua»).
- `prefers-reduced-motion`: niente scorrimento del foro né pulsazione.
- Avvio sotto i **700 KB** (`sorvegliaAvvio`): cornice e fumetto restano nel chunk pigro del tutorial; nessun file d'avvio li importa.
- Test: solo i file toccati (`npx vitest run <file>`), mai la suite intera; ogni test nuovo visto fallire prima.
- Commit su `app`, file aggiunti per nome, messaggi in italiano con la riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nessun push.

## Review Focus

1. Il tasto arriva tardi (pagina lenta, foglio che sale): non deve comparire «Torniamo al passo» prima dei 4 s se il tasto non è mai stato trovato — test nel Task 3.
2. Il coach in un passo `libero` (settimane, builder) tocca la barra e cambia pagina: «Torniamo al passo» subito, e «Riportami lì» lo riporta alla pagina giusta — test nel Task 3.
3. «Riportami lì» due volte di fila sullo stesso passo con il tasto ancora assente: la seconda torna al passo prima, non gira a vuoto — test nel Task 3.
4. «Salta questo passo» su un passo da cui dipende il seguente (Aggiungi blocco): salta fino al primo passo fattibile, non lascia il coach su un passo impossibile — test nel Task 4.
5. Un foglio grande vicino al fondo (parametri del blocco): la striscia va in alto, mai sopra il foglio — test nel Task 2.

---

### Task 1: Il fumetto «Faro»

**Files:**
- Modify: `src/components/tutorial/Fumetto.jsx`
- Test: `src/components/__tests__/Fumetto.test.jsx` (nuovo)

**Interfaces:**
- Produces: `Fumetto({ passo, contatore, perso, striscia, freccia, stile, onAvanti, onBottone, onRiporta, onSaltaPasso })` — `perso: boolean`, `striscia: boolean`, `freccia: { lato: 'su'|'giu', x: number } | null` (x = centro della punta dal bordo sinistro del fumetto). Esporta anche `TESTO_PERSO = 'Ti sei spostato da dove eravamo.'` e `TITOLO_PERSO = 'Torniamo al passo.'`. Toglie `assente`, `onSaltaTappa` e `TESTO_ASSENTE`.

- [ ] **Step 1: Write the failing tests** in `Fumetto.test.jsx`:
  - `«fai» dice Tocca qui, «guarda» dice Guarda`: render con `passo.tipo='fai'` → `getByText('Tocca qui')`; con `'guarda'` → `getByText('Guarda')`.
  - `«guarda» senza bottoni ha la freccia Avanti`: `getByRole('button', { name: 'Avanti' })` e il click chiama `onAvanti`.
  - `l'avanzamento è una barretta, non «4 di 21»`: con `contatore={{ n: 4, di: 21 }}` → `getByLabelText('4 di 21')` e `queryByText('4 di 21')` assente.
  - `i bottoni del passo restano pillole, il primo giallo`: `passo.bottoni=[{etichetta:'Iniziamo',azione:'avanti'},{etichetta:'Salta',azione:'salta'}]` → click su «Salta» chiama `onBottone('salta')`; `getByRole('button',{name:'Iniziamo'})` ha classe `bg-brand`.
  - `perso: titolo, testo e i due bottoni`: `perso` → `getByText('Torniamo al passo.')`, `getByText('Ti sei spostato da dove eravamo.')`, click «Riportami lì» → `onRiporta`, click «Salta questo passo» → `onSaltaPasso`; nessun bottone «Avanti».
  - `la punta c'è solo con freccia e non in striscia`: `freccia={{lato:'su',x:40}}` → un elemento `[data-punta]`; con `striscia` → nessuno.
- [ ] **Step 2: Run** `npx vitest run src/components/__tests__/Fumetto.test.jsx` — Expected: FAIL (`Tocca qui` non trovato).
- [ ] **Step 3: Implement** `Fumetto` copiando `FumettoA` della copia di prova (stesse classi), con: punta come `<span data-punta>`, barretta con `aria-label="{n} di {di}"`, ramo `perso` che sostituisce testo e azioni, `striscia` che toglie la punta (la larghezza la decide la cornice). `data-fumetto` e `role="dialog"` restano.
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS.
- [ ] **Step 5: Commit** `src/components/tutorial/Fumetto.jsx` e il test: «Tutorial: il fumetto Faro».

### Task 2: Velo, foro e contorno nella cornice

**Files:**
- Modify: `src/components/tutorial/CorniceTutorial.jsx`, `src/index.css` (solo il blocco `prefers-reduced-motion`)
- Test: `src/components/__tests__/CorniceTutorial.test.jsx`

**Interfaces:**
- Consumes: `Fumetto` del Task 1 (`striscia`, `freccia`).
- Produces: in `CorniceTutorial.jsx` le funzioni esportate per i test `posizioneFumetto(buco, senzaTasto, misure, striscia) → { stile, freccia }` e `eGrande(buco, altezzaSchermo) → boolean`. Il DOM: i pannelli che bloccano hanno `data-velo` e nessuno sfondo; lo strato scuro ha `data-faro` e `boxShadow` `0 0 0 200vmax rgba(0,0,0,.78)`; il contorno ha `data-contorno`.

- [ ] **Step 1: Write the failing tests** (aggiornando quelli che oggi controllano lo sfondo dei pannelli):
  - `il foro è arrotondato`: tasto 120×40 → `[data-faro]` ha `borderRadius` `18px`; tasto 30×20 → `10px`.
  - `i pannelli bloccano ma non colorano`: in un «fai» `[data-velo]` sono 4 e nessuno ha classi `bg-black`.
  - `un foglio intero non scurisce`: tasto alto 400 su finestra 844 → `[data-faro]` ha opacità 0 nell'ombra (`rgba(0,0,0,0)`) e il fumetto è in striscia (nessun `[data-punta]`).
  - `la striscia va dal lato opposto al foglio` (Review Focus 5): `posizioneFumetto({top:420,left:0,width:390,height:400}, false, {fumetto:0,salta:52}, true).stile.top` definito e minore di 420; con foro in alto (`top: 60`) → `stile.bottom` definito.
  - `la punta guarda il tasto`: foro in alto → `freccia.lato === 'su'`; foro in basso con misure note → `'giu'`; `freccia.x` dentro `[22, larghezza − 22]`.
- [ ] **Step 2: Run** `npx vitest run src/components/__tests__/CorniceTutorial.test.jsx` — Expected: FAIL sui test nuovi.
- [ ] **Step 3: Implement** dalla variante A della copia: strato `[data-faro]` con il foro e la transizione, contorno `[data-contorno]` con anello e bagliore e un `<span className="... buco-pulsa">` dentro, pannelli trasparenti, `eGrande` al 42%, striscia per i fogli interi, «Salta» con lo stile vetro della copia. Nessun selettore di varianti. In `index.css`, dentro `prefers-reduced-motion`, `[data-faro], [data-contorno] { transition: none !important; }`.
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS (anche i test vecchi della cornice).
- [ ] **Step 5: Commit** i tre file: «Tutorial: il velo con il foro arrotondato e la striscia sui fogli interi».

### Task 3: Mai bloccati — rilevare e risolvere «perso»

**Files:**
- Modify: `src/components/tutorial/CorniceTutorial.jsx`, `src/components/tutorial/Tutorial.jsx`, `src/lib/tutorial.js` (solo il typedef `Passo`)
- Test: `src/components/__tests__/CorniceTutorial.test.jsx`, `src/components/__tests__/TutorialApertura.test.jsx`

**Interfaces:**
- Consumes: `Fumetto` (`perso`, `onRiporta`, `onSaltaPasso`).
- Produces:
  - `CorniceTutorial` props: tolto `onSaltaTappa`; nuovi `onRiporta()`, `onSaltaPasso()`, `onTasto(pathname: string)` (chiamato la prima volta che il tasto del passo si trova). Costanti esportate `ATTESA_TASTO_MS = 4000` (esiste già) e la nuova `ATTESA_PERSO_MS = 1500`.
  - `Passo` (typedef): `ritorno?: string` (id del passo a cui «Riportami lì» torna), `saltaFinoA?: string` (id del passo a cui «Salta questo passo» arriva).
  - `Tutorial.jsx`: `corso` guadagna `pagine: Record<number, string>` (dove il tasto di ogni passo è stato trovato), `giro: number` (cambia per far ripartire lo stesso passo) e `ritornato: number | null`; nuove `riporta()` e `saltaPasso()`; tolta `saltaTappa`.

Regole (dalla spec):
- Perso solo nei «fai» con un tasto da cercare: tasto trovato e poi assente → perso subito se `pathname` ≠ pagina in cui era stato trovato, altrimenti dopo `ATTESA_PERSO_MS`; tasto mai trovato → perso dopo `ATTESA_TASTO_MS`. Con il tasto di nuovo presente, perso si spegne.
- `riporta()`: `i` = indice del passo `ritorno` se c'è, altrimenti il passo corrente; se `corso.ritornato === i` (secondo tentativo sullo stesso passo) → `i = max(0, i − 1)`. Pagina = `pagine[i] ?? passi[i].rotta`; se diversa da quella attuale, `navigate`. Poi lo stesso `passaA(i)` ma con `giro + 1` e `ritornato = i` (la cornice riparte: chiave del fumetto e timer includono `giro`).
- `saltaPasso()`: `passaA(indice del passo saltaFinoA)` se c'è, altrimenti `passaA(indice + 1)`. Un passo nuovo azzera `ritornato`.

- [ ] **Step 1: Write the failing tests**
  - Cornice, `tasto arrivato tardi non è perso` (Review Focus 1): tasto assente per 3 s, poi presente → mai `Torniamo al passo.`; a 4 s senza tasto → presente.
  - Cornice, `tasto sparito sulla stessa pagina: perso dopo 1,5 s`: tasto presente, poi tolto → a 1,4 s assente, a 1,6 s `Torniamo al passo.`; rimesso → sparisce.
  - Cornice, `onTasto riceve la pagina la prima volta`: chiamato una volta con il pathname del `MemoryRouter`.
  - Regista (`TutorialApertura.test.jsx`), `passo libero, cambio pagina: perso subito e Riportami lì torna` (Review Focus 2): capitolo con passo `libero` su `/scheletri/nuovo` (usare le fixture del file), navigare a `/`, `Torniamo al passo.` senza avanzare i timer; click «Riportami lì» → pathname `/scheletri/nuovo`.
  - Regista, `due Riportami lì di fila tornano al passo prima` (Review Focus 3): passi `[p0 guarda, p1 fai con tasto mai presente]`; dopo 4 s click «Riportami lì» → ancora su p1; dopo altri 4 s click → su p0 (testo di p0).
  - Regista, `Salta questo passo salta un passo, anche nel capitolo 2`: sostituisce il test «Salta questa tappa del capitolo 2 passa alla tappa dopo»: si arriva al passo seguente della stessa tappa.
- [ ] **Step 2: Run** `npx vitest run src/components/__tests__/CorniceTutorial.test.jsx src/components/__tests__/TutorialApertura.test.jsx` — Expected: FAIL sui test nuovi.
- [ ] **Step 3: Implement** le regole sopra: nella cornice il timer «perso» al posto di `assentePer` (usa `useLocation` per il pathname), `onTasto` alla prima comparsa per chiave di passo; nel regista `pagine`, `giro`, `ritornato`, `riporta`, `saltaPasso`; typedef aggiornato; via `saltaTappa` e ogni «Salta questa tappa».
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS.
- [ ] **Step 5: Commit** i file: «Tutorial: mai bloccati, Riportami lì e Salta questo passo».

### Task 4: I capitoli — dove tornare, fin dove saltare, testi chiari

**Files:**
- Modify: `src/components/tutorial/capitolo1.js`, `src/components/tutorial/capitolo2.js`
- Test: `src/components/__tests__/Capitolo1.test.js`, `src/components/__tests__/Capitolo2.test.js`

**Interfaces:**
- Consumes: `ritorno`, `saltaFinoA` del typedef (Task 3).

Regole per scegliere i valori:
- `ritorno` = il passo che apre il foglio o la pagina in cui sta il tasto di questo passo. Capitolo 1, fissati: `tipo → blocco`, `assegna-marco → assegna`, `assegna-oggi → assegna`. Capitolo 2: la stessa regola, passo per passo.
- `saltaFinoA` = il primo passo dopo la catena che dipende da questo. Capitolo 1, fissati: `blocco → ia`, `tipo → ia`, `esercizio → ia`, `salva → come-atleta`, `assegna → come-atleta`, `assegna-marco → come-atleta`. Capitolo 2: la stessa regola.
- Testi: ogni «fai» nomina il tasto con la parola che c'è sullo schermo; titolo + testo stanno in due righe del fumetto da 300 (indicativamente testo ≤ 90 caratteri). Italiano corretto e cordiale; si riletta ogni testo dei due capitoli.

- [ ] **Step 1: Write the failing tests**
  - `ritorno e saltaFinoA puntano a passi esistenti, in avanti o indietro come si deve` (entrambi i file): per ogni passo, `ritorno` è l'id di un passo con indice ≤ al suo; `saltaFinoA` di uno con indice >; nel capitolo 2 dentro la stessa tappa o la prima della tappa dopo.
  - Capitolo 1, `i valori fissati dal piano`: le nove coppie sopra, una per una.
  - `Salta su Aggiungi blocco non lascia un passo impossibile` (Review Focus 4): `saltaFinoA` di `blocco` è `ia`.
  - `i testi dei «fai» stanno nel fumetto`: ogni `testo` ≤ 90 caratteri (con la lista delle eccezioni motivate, se servono).
- [ ] **Step 2: Run** `npx vitest run src/components/__tests__/Capitolo1.test.js src/components/__tests__/Capitolo2.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** i campi e la riscrittura dei testi.
- [ ] **Step 4: Run** lo stesso comando — Expected: PASS.
- [ ] **Step 5: Commit** i quattro file: «Tutorial: dove tornare e fin dove saltare, testi più chiari».

### Task 5: Prova nel browser, memoria, peso

**Files:**
- Modify: `docs/memoria/tutorial.md`

- [ ] **Step 1:** Demo (`preview_start` `demo`), 390×844: capitolo 1 da Impostazioni fino a «Fatto.», capitolo 2 tappe A–E. Controllare: foro arrotondato che scorre, punta verso il tasto, striscia sui fogli interi (tipi di blocco, parametri EMOM, Salva blocco), nessun errore in console. Provare tre uscite di strada: chiudere il foglio dei tipi di blocco, toccare la barra durante la guida delle settimane, cambiare pagina dall'URL; ogni volta «Riportami lì» deve riportare a un passo fattibile. Poi 1280×800 per il PC; finire con `resize_window` preset `desktop`.
- [ ] **Step 2:** `npm run build`: nessun avviso `sorveglia-avvio` né `sorveglia-demo`.
- [ ] **Step 3:** In `docs/memoria/tutorial.md`: la grafica Faro (scelta il 20/12/2026 fra tre proposte, copia `fleofit-app-prove-guida`), la regola «perso» con i tre tempi, `ritorno`/`saltaFinoA`, la fine di «Salta questa tappa». Togliere le righe ormai false (pannelli colorati, «Non trovo il tasto»).
- [ ] **Step 4: Commit** `docs/memoria/tutorial.md`: «Tutorial: memoria della grafica Faro e della regola mai bloccati».
