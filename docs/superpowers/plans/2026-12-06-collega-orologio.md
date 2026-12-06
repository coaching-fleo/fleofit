# «Collega il tuo orologio» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una schermata intera sopra la Home che, una volta per account su quel dispositivo, invita a collegare Garmin Connect e Apple Watch.

**Architecture:** logica pura in `src/lib/collegaOrologio.js` (chiave, decisione). `App.jsx` legge la chiave in modo sincrono e monta, **pigro**, `CollegaOrologio.jsx` solo se la chiave manca: il componente usa `useDispositivi` (stato, «Collega», i due fogli già esistenti) e mostra la schermata nello stile di `CorniceFoglio`/`AvvisoAggiornamento`. Il turno con l'invito alle notifiche passa da `promemoriaNotifiche.js`.

**Tech Stack:** React 19, Vitest + Testing Library, localStorage via `leggiJson`/`scriviJson`.

**Spec:** `docs/superpowers/specs/2026-12-06-collega-orologio-design.md`

## Global Constraints
- Chiave: `pushfit_collega_orologio_<uid>`, valore `true`. Solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`.
- Nessuna modifica al database (CLAUDE.md §0-bis).
- `index` ha ~4 KB di margine: in `App.jsx` si importa **solo** `collegaOrologio.js` (pochi byte); `CollegaOrologio.jsx` (che porta `useDispositivi`, i fogli, `@capacitor/browser`) si carica con `lazy`.
- Errori/esiti dei collegamenti con `mostraAlert` di `src/lib/alert.js` (l'`AlertHost` è già montato).
- La X ha `aria-label="Chiudi"` (tasto indietro Android). Il bottone «Più tardi» chiude come la X.
- Tile Garmin ufficiale `TILE_GARMIN_CONNECT` a 88px, nessun ritocco; nome intero «Garmin Connect».
- Nome dell'app solo con `NOME_APP`. Aptica solo da `src/lib/aptica.js` (`battito` all'apertura, come `CorniceFoglio`).
- Testi (fissi):
  - titolo `Collega il tuo orologio`
  - testo `Gli allenamenti che registri con l'orologio si segnano da soli, e il tuo coach vede come sono andati.`
  - bottoni `Garmin Connect`, `Apple Watch`, `Più tardi`
  - nota `Puoi farlo quando vuoi da Profilo → App e dispositivi connessi.`

## Review Focus
1. Rete giù / `stato_garmin` assente e niente Apple Watch: la schermata non compare e la chiave **non** si scrive (test in Task 1 e Task 3).
2. Atleta già collegato a uno dei due: non compare mai, chiave scritta (Task 1, Task 3).
3. Invito notifiche già mostrato in questa apertura: la schermata aspetta la prossima apertura senza scrivere la chiave (Task 1, Task 3).
4. Dopo consenso/profilo (che chiamano `usaApertura()`) la schermata compare lo stesso (Task 3).
5. Fuori dalla Home (`/workout/…`, `/tv`, `/invito/…`) non compare; tornando in Home nella stessa apertura sì (Task 3).

---

### Task 1: Logica pura e turno con le notifiche

**Files:**
- Create: `src/lib/collegaOrologio.js`
- Modify: `src/lib/promemoriaNotifiche.js` (due funzioni nuove accanto a `usaApertura`)
- Modify: `src/components/InvitoNotifiche.jsx` (chiama `segnaInvitoMostrato()` subito prima di `setFoglio({...})`)
- Test: `src/lib/__tests__/collegaOrologio.test.js`, `src/lib/__tests__/promemoriaNotifiche.test.js` (aggiungere), `src/components/__tests__/InvitoNotifiche.test.jsx` (aggiungere)

**Interfaces:**
- Produces:
  - `CHIAVE_COLLEGA_OROLOGIO = 'pushfit_collega_orologio_'`
  - `giaVista(uid: string|undefined, storage?) => boolean` — senza uid: `true` (non si mostra niente)
  - `segnaVista(uid, storage?) => void`
  - `decidi({ garmin: {disponibile:boolean, stato:string|null}, apple: {visibile:boolean, acceso:boolean} }) => 'mostra'|'collegato'|'niente'`
    - `'collegato'` se `garmin.stato === 'attivo'` o `apple.acceso`
    - `'niente'` se `!garmin.disponibile && !apple.visibile`
    - altrimenti `'mostra'` (anche con `stato === 'da_ricollegare'`)
  - in `promemoriaNotifiche.js`: `segnaInvitoMostrato() => void`, `invitoMostrato() => boolean` (flag del modulo, azzerato anche da `_azzeraApertura()`)

- [ ] **Step 1: test che falliscono** — `collegaOrologio.test.js`:
  - `giaVista('u1', s)` è false su storage vuoto, true dopo `segnaVista('u1', s)`; `giaVista('u2', s)` resta false (chiave per uid).
  - `giaVista(undefined, s) === true`.
  - `decidi`: `{garmin:{disponibile:true,stato:null},apple:{visibile:false,acceso:false}}` → `'mostra'`; `stato:'attivo'` → `'collegato'`; `apple.acceso:true` → `'collegato'`; `{disponibile:false}` + `apple.visibile:false` → `'niente'`; `{disponibile:false}` + `apple.visibile:true` → `'mostra'`; `stato:'da_ricollegare'` → `'mostra'`.
  - `promemoriaNotifiche.test.js`: `invitoMostrato()` false dopo `_azzeraApertura()`, true dopo `segnaInvitoMostrato()`.
  - `InvitoNotifiche.test.jsx`: dopo che il foglio compare, `invitoMostrato() === true`; con permesso `'attive'` resta false.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/collegaOrologio.test.js src/lib/__tests__/promemoriaNotifiche.test.js src/components/__tests__/InvitoNotifiche.test.jsx` → FAIL.
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** stesso comando → PASS; rompere apposta `decidi` (togliere il ramo `apple.acceso`) e vedere il test fallire, poi rimettere.
- [ ] **Step 5:** commit `Collega orologio: la logica` (file per nome).

### Task 2: `useDispositivi` dice quando ha finito di leggere

**Files:**
- Modify: `src/useDispositivi.jsx`

**Interfaces:**
- Produces (nel valore di ritorno): `pronto: boolean`, `garmin: { disponibile, stato }`, `apple: { visibile: boolean, acceso: boolean }`.
  - `pronto` è true quando: la lettura di `leggiStatoGarmin` è tornata (anche con `disponibile:false`) **oppure** `garminVisibile` è false per un atleta (ruolo `athlete`), **e** `saluteDisponibile()` ha risposto, **e**, se Salute c'è, `useFunzione(FUNZIONE_APPLE) !== null`. Per lo staff resta false finché `haProfilo` non è letto; staff senza profilo → mai pronto (la schermata non compare, chiave non scritta: voluto).
  - Si aggiunge un'opzione `riceviEsito: false` già esistente: nessun cambio.
- Nessun comportamento cambia per Profilo e Impostazioni (leggono solo i campi di prima).

- [ ] **Step 1:** aggiungere gli stati `garminLetto`, `saluteLetta`, `staffLetto` e calcolare `pronto`; esporre `garmin` e `apple`.
- [ ] **Step 2:** `npx vitest run src/pages` (Settings e profilo montano l'hook) → PASS come prima. I test del comportamento nuovo stanno nel Task 3.
- [ ] **Step 3:** commit `Collega orologio: useDispositivi dice quando è pronto`.

### Task 3: La schermata e il montaggio in App

**Files:**
- Create: `src/components/CollegaOrologio.jsx`
- Modify: `src/App.jsx` (accanto a `<InvitoNotifiche …/>`)
- Test: `src/components/__tests__/CollegaOrologio.test.jsx`

**Interfaces:**
- Consumes: Task 1 (`decidi`, `segnaVista`, `invitoMostrato`, `usaApertura`), Task 2 (`pronto`, `garmin`, `apple`, `mostraGarmin`, `mostraApple`, `apriGarmin`, `apriApple`, `fogli`, `occupato`).
- Produces: `export default function CollegaOrologio({ user, role })`.

Comportamento:
- Chiama `useDispositivi({ user, role, percorso: '/profile/dispositivi', riceviEsito: false, setAlertInfo: mostraAlert, setConfirmInfo: () => {} })`.
- Mostra la schermata solo se: `pronto`, `useLocation().pathname === '/'`, `decidi(...) === 'mostra'`, `!invitoMostrato()`. Al primo render visibile chiama `usaApertura()` (così l'invito notifiche non parte in questa apertura) e `battito()`.
- `decidi === 'collegato'` → `segnaVista(uid)`, niente a schermo. `'niente'` o `invitoMostrato()` → niente, chiave non scritta.
- Una volta mostrata, la decisione è presa: resta su finché non si chiude anche se si cambia pagina sotto (non succede: copre tutto).
- Chiusura (X, «Più tardi», tasto indietro) → `segnaVista(uid)` e sparisce.
- «Garmin Connect» (solo se `mostraGarmin`) / «Apple Watch» (solo se `mostraApple`) → `segnaVista(uid)`, la schermata sparisce e si apre il foglio con `apriGarmin()`/`apriApple()`. I `fogli` del hook restano renderizzati dal componente anche dopo che la schermata è sparita.
- Aspetto: portale a tutto schermo `z-[110]` (sopra la Home e la tab bar, sotto gli alert `z-[150]`), velo `bg-black/85 velo-in`, carta centrata con il vestito di `AvvisoAggiornamento`/`CorniceFoglio` (`rounded-3xl border-white/[.08] bg-gradient-to-b from-[#1b1b1e] to-[#141416]` + ombra), `modal-transition`. Opzione Garmin: riga-bottone con la tile 88px e «Garmin Connect»; Apple Watch: riga-bottone con icona `Watch` di lucide. «Più tardi» come `BOTTONE_QUIETO` di `stiliCard`. Safe area in alto e in basso.
- In `App.jsx`: `const CollegaOrologio = lazy(() => import('./components/CollegaOrologio'))`; si monta dentro `<Suspense fallback={null}>` **solo se** `!giaVista(session.user.id)`, con `user={session.user} role={role}`. Non dipende da `desktop`.

- [ ] **Step 1: test che falliscono** (`useDispositivi` mockato con `vi.mock('../../useDispositivi')`, `MemoryRouter`):
  - con `pronto:true`, garmin `{disponibile:true,stato:null}`, path `/` → compaiono `Collega il tuo orologio` e `Garmin Connect`; `Apple Watch` assente con `mostraApple:false`, presente con `true`.
  - «Più tardi» → schermata sparita e `giaVista('u1') === true`; stesso con il bottone `aria-label="Chiudi"`.
  - «Garmin Connect» → `apriGarmin` chiamato una volta, chiave scritta.
  - `pronto:false` → niente a schermo, chiave non scritta.
  - garmin `stato:'attivo'` → niente a schermo, chiave scritta.
  - garmin `disponibile:false`, `apple.visibile:false` → niente, chiave non scritta.
  - path `/workout/abc` → niente, chiave non scritta.
  - `segnaInvitoMostrato()` prima del render → niente, chiave non scritta.
  - dopo `usaApertura()` già chiamato (come fa il consenso) → la schermata compare lo stesso; e dopo che è comparsa `usaApertura()` torna false.
- [ ] **Step 2:** `npx vitest run src/components/__tests__/CollegaOrologio.test.jsx` → FAIL.
- [ ] **Step 3:** implementare componente e montaggio.
- [ ] **Step 4:** stesso comando → PASS; rompere apposta il controllo del path e vedere fallire, poi rimettere. Poi `npm test` → tutto verde.
- [ ] **Step 5:** `npm run build`: il chunk `index` non deve crescere più di ~0,5 KB rispetto a prima (annotare i due numeri); deve comparire un chunk `CollegaOrologio-*.js`.
- [ ] **Step 6:** commit `Collega orologio: la schermata`.

### Task 4: Prova nell'ambiente di prova e memoria

**Files:**
- Modify: `docs/memoria/garmin.md` (sezione nuova «La schermata Collega il tuo orologio (06/12/2026)»), `docs/memoria/apple-watch.md` (una riga di rimando), `CLAUDE.md` §8 (la chiave nella lista) e §11 (`collegaOrologio.js`, `CollegaOrologio` nella riga di `garmin.md`).

- [ ] **Step 1:** `npm run demo:atleta` tramite la preview, Home: la schermata compare; «Più tardi» la chiude; ricarica → non torna. Cancellare la chiave dal localStorage, aprire `/workout/<id>` → non compare; tornare in Home → compare. Screenshot.
- [ ] **Step 2:** scrivere la memoria (cosa fa, la chiave, il turno con le notifiche, che lo staff senza profilo non la vede, che Apple Watch compare solo con l'interruttore acceso).
- [ ] **Step 3:** commit `Collega orologio: la memoria`.
