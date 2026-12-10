# Home del centro — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** chi è titolare o coach di un centro trova come Home il centro (variante B2 «Carosello») e passa alla Home coach con un selettore [Centro | Coach] che sta sempre nello stesso punto.

**Architecture:** la Home del centro NON è una pagina separata: vive dentro `Home.jsx`, al posto del corpo coach (telefono) o di `HomeRiepilogoDesktop` (desktop), sotto la STESSA testata `HeaderCoach`. Così icone, notifiche e posizione del selettore sono identiche per costruzione. La logica pura sta in `src/lib/homeCentro.js` e `src/lib/visualeHome.js`; il componente è pigro. I fogli della lezione si estraggono da `SettimanaCentro` in `FogliLezione`, usato da tutte e due.

**Tech Stack:** React 19, Vite 8, Tailwind 4, vitest + Testing Library, ambiente di prova `npm run demo`.

**Spec:** `docs/superpowers/specs/2026-12-09-home-centro-design.md`. Prova grafica di riferimento: `../fleofit-app-home-centro/src/components/HomeCentroProve.jsx` (`VarianteB2`, `CardGrande`, `RigaLezione`, `DaFare`, `Scorciatoie`) e `SwitchVisuale.jsx` — **copiare la grafica da lì**, non il resto (la prova ha hack: niente `localStorage` diretto, niente context).

## Global Constraints

- Nessuna migrazione: solo `leggiClassi`, `leggiLezioni`, `leggiAtletiCentro`, `leggiPrenotati`, `assegna`, `aggiornaLezione` di `centroDb.js`.
- Chi: `useMieiCentri()` non vuoto (titolare o coach, interruttore `centro` acceso). Admin non membri: niente. Atleti: niente.
- localStorage solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`. Chiavi nuove: `pushfit_visuale_<uid>` (`{ visuale: 'centro'|'coach', centroId }`) e `pushfit_miei_centri_<uid>` (l'ultima lista di `useMieiCentri`).
- Prima volta (chiave assente): visuale `centro`, primo centro della lista.
- Il chunk `index` non cresce di più di ~1 KB: `HomeCentro` e `FogliLezione` entrano solo con `lazy`. Limite 620 KB controllato da `sorvegliaIndex`.
- Testi italiani, palette invariata (§6 CLAUDE.md), aptica solo da `src/lib/aptica.js`.
- Le modali/fogli restano quelli esistenti (`FoglioLezione`, `FoglioSceltaWorkout`, cornice `CorniceFoglio`).
- Niente commit nel piano: salva il committente dalla fascia «Salva e pubblica».

## Review Focus

1. **Lampeggio all'avvio**: con un centro salvato, la prima schermata è già la Home del centro (non la Home coach per un istante) → `useMieiCentri` parte da `pushfit_miei_centri_<uid>` (Task 2).
2. **Centro salvato che non esiste più** (tolto dal centro): `centroId` in memoria non è nella lista → si usa il primo centro; lista vuota → Home coach senza selettore (Task 2).
3. **Coach del centro, non titolare**: niente scorciatoia «Coach» e niente voce abbonamenti in «Da fare» (Task 1, Task 4).
4. **Oggi senza lezioni / tutte passate / annullate**: «Oggi niente lezioni.»; le passate e le annullate vanno in fondo al carosello, grigie, mai prima di una futura (Task 1).
5. **Dopo un'assegnazione dal foglio** la Home rilegge: la card mostra il workout nuovo e «Da fare» scende (Task 4).

---

### Task 1: logica pura della Home del centro

**Files:**
- Create: `src/lib/homeCentro.js`
- Test: `src/lib/__tests__/homeCentro.test.js`

**Interfaces:**
- Produces:
  - `ordinaCarosello(lezioni: Lezione[], adesso: Date) => Lezione[]` — prima le `assegnabile` (ordine per ora), poi le altre (passate, iniziate, annullate) per ora.
  - `daFare({ lezioni, atleti, oggi, adesso, titolare }) => { senzaWorkout: number, abbonamenti: number }` — `senzaWorkout`: lezioni con `!workout && assegnabile` fra `oggi` e `oggi+6` compresi; `abbonamenti`: solo se `titolare`, atleti con `stato` `scaduto`/`sospeso` oppure `scadenza` entro 7 giorni da `oggi` (compresi); altrimenti 0.
  - `piuGiorni(giorno: 'yyyy-MM-dd', n: number) => 'yyyy-MM-dd'` (UTC, come `centroSettimana.js`).
  - `Lezione` = la forma di `leggiLezioni` (`id, data, ora, posti, annullata, prenotati, workout`).

- [ ] **Step 1: test che falliscono** — in `homeCentro.test.js`, con `adesso = new Date('2026-12-09T15:00:00+01:00')`, `oggi = '2026-12-09'`:
  - `ordinaCarosello`: lezioni 07:00 (passata), 18:30, 19:30 annullata, 20:00 → ordine `['18:30','20:00','07:00','19:30']`.
  - `daFare` titolare: 2 lezioni senza workout future in settimana + 1 senza workout passata + 1 a `oggi+7` → `senzaWorkout === 2`; atleti `[{stato:'scaduto'}, {stato:'attivo', scadenza:'2026-12-14'}, {stato:'attivo', scadenza:'2026-12-30'}, {stato:'sospeso'}]` → `abbonamenti === 3`.
  - `daFare` con `titolare: false` e gli stessi atleti → `abbonamenti === 0`.
  - `piuGiorni('2026-12-31', 1) === '2027-01-01'`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/homeCentro.test.js` → FAIL (modulo assente).
- [ ] **Step 3:** implementare in `src/lib/homeCentro.js` riusando `assegnabile` di `centroSettimana.js`.
- [ ] **Step 4:** stesso comando → PASS. Verificare ogni test rompendo apposta il codice che copre (regola di CLAUDE.md §9).

### Task 2: la visuale ricordata e i centri senza lampeggio

**Files:**
- Create: `src/lib/visualeHome.js`, `src/useVisualeHome.js`
- Modify: `src/useMieiCentri.js` (parte dall'ultima lista salvata e la salva dopo ogni lettura)
- Test: `src/lib/__tests__/visualeHome.test.js`

**Interfaces:**
- Consumes: `useMieiCentri()` → `null | Array<{ id, nome, ruolo: 'titolare'|'coach' }>`.
- Produces:
  - `scegliVisuale(salvata: { visuale, centroId } | null, centri: Centro[] | null) => { visuale: 'centro'|'coach', centro: Centro | null }` — `centri` vuoto o null → `{ visuale: 'coach', centro: null }`; `centroId` non in lista → primo centro; `salvata` null → `'centro'`.
  - `chiaveVisuale(uid) => 'pushfit_visuale_<uid>'`, `chiaveCentri(uid) => 'pushfit_miei_centri_<uid>'`.
  - `useVisualeHome() => { staffCentro: boolean, centri, centro, visuale, cambiaVisuale(v), cambiaCentro(id) }` — scrive con `scriviJson`; `staffCentro` = `centri?.length > 0`.

- [ ] **Step 1: test** per `scegliVisuale` sui quattro casi sopra (nessuna lista, lista vuota, centro sparito, prima volta) più «salvata coach resta coach».
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/visualeHome.test.js` → FAIL.
- [ ] **Step 3:** implementare `visualeHome.js`, poi `useVisualeHome.js` (uid da `useAuth()`), poi in `useMieiCentri` lo stato iniziale `leggiJson(chiaveCentri(uid), null)` (solo se l'interruttore non è `false`) e `scriviJson` dopo la lettura riuscita. Con l'interruttore spento resta `[]`.
- [ ] **Step 4:** PASS, più `npx vitest run src/components/centro` (i test esistenti che montano `useMieiCentri` restano verdi).

### Task 3: i fogli della lezione in un componente solo

**Files:**
- Create: `src/components/centro/FogliLezione.jsx`
- Modify: `src/components/centro/SettimanaCentro.jsx` (usa `FogliLezione`, perde `assegnaA`, `aggiorna`, `scelto`, `crea`, `testoErrore` e i due fogli)
- Test: `src/components/centro/__tests__/SettimanaCentro.test.jsx` (deve restare verde senza modifiche)

**Interfaces:**
- Produces: `<FogliLezione centro nomeClasse laterale aperta scelta onAperta onScelta onCambiato />`
  - `aperta: Lezione | null`, `scelta: { ids: string[], data: string } | null`;
  - `onAperta(l | null)`, `onScelta(s | null)` aggiornano lo stato del genitore; `onCambiato()` è chiamata dopo ogni scrittura (riuscita o no) per rileggere;
  - contiene il comportamento di oggi: assegna con `assegna` + `vibraSuccesso`, errori con `mostraErrore(testoErrore(e))`, «Crea nuovo» naviga a `/create?centro=…&lezioni=…&date=…`, `onApriWorkout` → `/workout/:id`.
- [ ] **Step 1:** spostare il codice (refactor puro, nessun comportamento nuovo).
- [ ] **Step 2:** `npx vitest run src/components/centro` → PASS come prima.

### Task 4: la Home del centro (B2)

**Files:**
- Create: `src/components/centro/HomeCentroUI.jsx` (sola presentazione), `src/components/centro/HomeCentro.jsx` (letture e fogli)
- Test: `src/components/centro/__tests__/HomeCentro.test.jsx`

**Interfaces:**
- Consumes: Task 1 (`ordinaCarosello`, `daFare`, `piuGiorni`), Task 3 (`FogliLezione`), `oggiRoma`, `testoPosti`, `oraBreve`, `corsia`.
- Produces: `export default function HomeCentro({ centro: { id, nome, ruolo }, laterale: boolean })` — senza testata (la mette `Home.jsx`).
- Contenuto e grafica: come `VarianteB2` della prova — scorciatoie a pillole (Coach solo al titolare) → `/centro/:id?scheda=…`; «OGGI · N LEZIONI · N PRENOTATI» + carosello `snap-x` di card grandi (`CardGrande`), passate/annullate grigie; «Da fare» (solo se una voce > 0; «Assegna» → `?scheda=settimana`, «Vedi» → `?scheda=atleti`); «Domani» a righe (`RigaLezione`). Tocco su card o riga → `onAperta(l)` e si apre `FoglioLezione`. Testi vuoti: «Oggi niente lezioni.», «Domani niente lezioni.». Caricamento: uno scheletro `CARD h-40 animate-pulse`.
- Letture: `leggiClassi`, `leggiLezioni(id, oggi, piuGiorni(oggi, 6))`, `leggiAtletiCentro` solo per il titolare; `onCambiato` rilegge le lezioni.

- [ ] **Step 1: test che falliscono** con `src/test/fintoSupabase.js`/`montaPagina.jsx` come in `SettimanaCentro.test.jsx`:
  - titolare: compaiono «Settimana», «Classi», «Atleti», «Coach»; il testo «2 lezioni senza workout nei prossimi 7 giorni»; «1 abbonamento scaduto o in scadenza».
  - coach: nessun bottone «Coach», nessuna voce abbonamenti, e `centro_atleti` **non** viene chiamata.
  - la prima card del carosello è la lezione futura anche se ce n'è una passata prima.
  - tocco su una card → compare il foglio della lezione (titolo della classe).
  - oggi vuoto → «Oggi niente lezioni.».
- [ ] **Step 2:** `npx vitest run src/components/centro/__tests__/HomeCentro.test.jsx` → FAIL.
- [ ] **Step 3:** implementare `HomeCentroUI` (copiando la grafica della prova) e `HomeCentro`.
- [ ] **Step 4:** PASS; verificare i test rompendo apposta.

### Task 5: dentro `Home.jsx`, con il selettore fisso

**Files:**
- Create: `src/components/SwitchVisuale.jsx` (`{ attiva: 'centro'|'coach', onCambia(v) }`, grafica della prova: `w-[168px]`, cursore giallo che trasla, `vibraScelta` al cambio)
- Modify: `src/components/HomeCoachUI.jsx` (`HeaderCoach({ azioni, selettore })`: con `selettore` lo mette sotto il logo al posto di «Coach», `gap-2`)
- Modify: `src/pages/Home.jsx` (ramo coach, telefono e desktop)
- Test: `src/pages/__tests__/` o `src/components/__tests__/` accanto ai test esistenti della Home coach

**Interfaces:**
- Consumes: Task 2 (`useVisualeHome`), Task 4 (`HomeCentro`, importato con `lazy`).
- Comportamento:
  - telefono: `HeaderCoach` riceve `selettore={staffCentro ? <SwitchVisuale …/> : null}`. Con `visuale === 'centro'` al posto del contenitore del corpo coach (quello con `HomeRiepilogoTelefono`) va `<Suspense><HomeCentro centro={centro} /></Suspense>`; `BarraRicerca` resta in tutte e due.
  - desktop: sopra `HomeRiepilogoDesktop` e sopra `HomeCentro laterale`, una riga con `SwitchVisuale` nello stesso punto in alto a sinistra; con `visuale === 'centro'` `HomeCentro` sostituisce `HomeRiepilogoDesktop`.
  - più centri: accanto al selettore, il nome del centro come bottone che apre un foglio (`CorniceFoglio`) con la lista; `cambiaCentro(id)`.
  - cambio visuale → `window.scrollTo(0, 0)`.
- [ ] **Step 1: test che falliscono**: coach senza centri → nessun gruppo «Visuale», c'è «Coach» sotto il logo; coach con un centro e niente in memoria → gruppo «Visuale» con «Centro» premuto e la sezione «Oggi»; tocco su «Coach» → compare il corpo coach e `pushfit_visuale_<uid>` vale `{ visuale: 'coach', … }`; atleta → niente selettore.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS e `npm test` intero verde.
- [ ] **Step 5: prova nel browser** (`npm run demo`, voce `demo` di `.claude/launch.json`): telefono 375 px e desktop 1400 px; misurare con `getBoundingClientRect` che il gruppo «Visuale» abbia la stessa x/y nelle due visuali; screenshot delle due.
- [ ] **Step 6: peso**: `npm run build` (⚠️ carica le source map su Sentry: farlo una volta sola, a lavoro finito) — `index` resta sotto 620 KB e cresce al massimo di ~1 KB rispetto a prima.

### Task 6: memoria

**Files:**
- Modify: `CLAUDE.md` (§8: le due chiavi nuove; §11: `homeCentro.js`, `visualeHome.js`, `useVisualeHome.js`, `HomeCentro`, `HomeCentroUI`, `FogliLezione`, `SwitchVisuale` → `centro.md`)
- Modify: `docs/memoria/centro.md` (sezione «Home del centro»: chi la vede, la visuale ricordata, il selettore nello stesso punto e perché, la scelta B2 fra le sei varianti, la copia di prova)
- Modify: `BACKLOG.md` solo se resta qualcosa di aperto.

- [ ] **Step 1:** scrivere le note. **Step 2:** `npm test` e `npx eslint` sui file toccati senza problemi nuovi.
