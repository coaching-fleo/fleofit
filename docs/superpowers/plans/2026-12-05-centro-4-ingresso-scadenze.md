# Centro, piano 4: ingresso col link, scadenze, uscita — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Il titolare invita un atleta con un link monouso (account nuovo o esistente),
vede i suoi atleti con le scadenze, segna «Ha rinnovato» o «Rimuovi dal centro», e riceve
una push quando un abbonamento scade.

**Architecture:** Il database c'è già tutto (`centro_2026-12-05.sql`, applicata):
`crea_invito_centro`, `info_invito_centro`, `riscatta_invito_centro`, `centro_rinnova`,
`centro_togli_membro`, `centro_atleti` (con lo stato), `atleta_attivo` e il cron notturno che
toglie le prenotazioni dei sospesi. **Questo piano non scrive SQL.** Il link del centro è lo
STESSO `/invito/<codice>` dei coach (universal link, `fleofit://invito/`, referrer del Play
Store, «Incolla dagli appunti» funzionano già): il codice si riconosce come del centro con
`info_invito_centro`. La push di scadenza la manda `send-reminders` nel giro del mattino.

**Tech Stack:** React 19, React Router 7, Tailwind 4, Vitest + Testing Library, Supabase
(RPC), Edge Function Deno `send-reminders`.

**Spec:** `docs/superpowers/specs/2026-12-05-centro-design.md` (§9 «Uscita dal centro»,
«Ingresso e rientro», «Quando è finito»). Piani precedenti: `2026-12-05-centro-1-database.md`,
`-2-coach.md`, `-3-atleta.md`. Memoria: `docs/memoria/centro.md`.

## Global Constraints

- **Niente migrazioni.** Se un passo sembra chiederne una, ci si ferma: lo schema è congelato
  (CLAUDE.md §0, 0-bis) e ogni migrazione richiede un nuovo sì esplicito.
- Si lavora su `app`; commit dei file **per nome**, mai `git add -A` / `git add .`; mai push su
  `main`.
- Il **deploy** di `send-reminders` lo fa il committente (colpisce anche il sito): il piano
  scrive il codice e lo prova, non lo pubblica.
- Interfaccia in italiano; il nome dell'app solo con `NOME_APP`; mai la parola «box» nel codice.
- Modali e fogli nuovi riusano `CorniceFoglio` (lo stile del foglio dei feedback degli atleti),
  `createPortal`, e si chiudono col tasto indietro (X con `aria-label="Chiudi"`).
- Aptica solo dai verbi di `src/lib/aptica.js`; errori con `mostraErrore`, conferme con
  `CustomConfirm`; mai `alert()`/`confirm()`.
- Un plugin nativo (`@capacitor/share`) si chiama con `.catch`.
- Tolleranza: **3 giorni** (`TOLLERANZA_GIORNI` di `src/lib/centro.js`): attivo fino al giorno
  della scadenza compreso, «scaduto» dal giorno dopo per 3 giorni, «sospeso» dal 4°.
- Nessuna push all'atleta, né alla scadenza né alla sospensione (spec §9).
- Ogni test nuovo si vede fallire rompendo apposta il codice che copre (CLAUDE.md §9).
- Il chunk `index` era 639,57 KB alla fine del piano 3: le pagine e i fogli nuovi si caricano
  pigri, e `index` non cresce di più di ~2 KB in tutto il piano.

## Review Focus

1. **Atleta già dentro l'app che tocca il link del centro** (app aperta, sessione valida): deve
   arrivare su «Vuoi entrare in CrossFit Torino?», non sulla Home a mani vuote — oggi `Login`
   con una sessione fa `navigate('/')` e il codice si perde. Test in Task 4.
2. **Link già usato**: da un altro → messaggio chiaro e nessun ingresso; dallo stesso utente
   (ripassa dal link) → dritto nel centro, senza errore. Test in Task 4.
3. **Account nuovo col link, entrando con Apple/Google/email**: il codice viaggia in
   `pushfit_invite_code` come quello dei coach; il cancello di `ProtectedRoute` deve lasciarlo
   entrare (e ricordarlo se chiude l'app prima di finire il profilo) senza dargli un coach
   personal. Test in Task 3.
4. **«Ha rinnovato» con una data passata** (o vuota): non si salva — altrimenti l'atleta
   «rinnovato» resta sospeso e il titolare non capisce perché. Test in Task 5.
5. **Push di scadenza**: due atleti scaduti lo stesso giorno nello stesso centro = UNA push;
   tabelle del centro illeggibili = il giro del mattino degli atleti parte uguale. Test in Task 8.

---

### Task 1: Dati — inviti in lettura, ingresso, centro dell'atleta che si rilegge

**Files:**
- Modify: `src/lib/centroDb.js`
- Create: `src/lib/invitoCentro.js`
- Modify: `src/useCentroAtleta.js`
- Test: `src/lib/__tests__/centroDb.test.js`, `src/lib/__tests__/invitoCentro.test.js`,
  `src/__tests__/useCentroAtleta.test.jsx`

**Interfaces:**
- Produces:
  - `leggiInviti(centroId) → Promise<{ disponibile, inviti: [{ codice, nome_atleta, scadenza, creato_il }] }>`
    — `centro_inviti` con `usato_da is null`, i più recenti prima; tabella assente →
    `{ disponibile:false, inviti:[] }`.
  - `eliminaInvito(codice) → Promise<void>` — delete per codice (la policy lo permette allo
    staff); lancia l'errore.
  - `invitoCentro.js`:
    - `entraConCodice(codice) → Promise<string|null>` — `riscattaInvito`; un errore (rete,
      funzione assente) vale `null`, mai un'eccezione.
    - `sonoAtletaDiUnCentro(supabase, uid) → Promise<boolean>` — una riga di `centro_membri`
      con `ruolo='atleta'` per `uid`; errore o tabella assente → `false`.
  - `useCentroAtleta`: `azzeraCentroAtleta()` ora, oltre a svuotare le letture, avvisa i hook
    montati (evento `window` `'pushfit-centro-cambiato'`), che rileggono. E la risposta salvata
    in `pushfit_tipo_atleta_<uid>` si mostra con lo `stato` **ricalcolato** da `scadenza` con
    `statoAbbonamento(scadenza, oggiRoma())` (minore rimandato dal piano 3: la copia di ieri
    poteva dire «attivo» a un sospeso).

- [ ] **Step 1: Test che falliscono**
  - `centroDb.test.js`: `leggiInviti('c1')` chiama `from('centro_inviti')` con
    `.eq('centro_id','c1')`, `.is('usato_da', null)` e ordine `creato_il` discendente; con
    errore `42P01` torna `{ disponibile:false, inviti:[] }`. `eliminaInvito('ABCD2345')` fa
    `.delete().eq('codice','ABCD2345')` e lancia se c'è un errore.
  - `invitoCentro.test.js`: `entraConCodice` torna l'id quando la RPC risponde `'c1'`, `null`
    quando risponde `null`, `null` (senza lanciare) quando la RPC dà errore.
    `sonoAtletaDiUnCentro` → `true` con una riga, `false` con zero righe, `false` con errore
    `PGRST205`.
  - hook: con in cache `{ tipo:'solo-centro', centri:[{ id:'c1', nome:'X', scadenza:<oggi-10>, stato:'attivo' }] }`
    e la lettura ancora in corso, il primo render dà `stato:'sospeso'`. Dopo
    `azzeraCentroAtleta()` un hook già montato rilegge (`leggiCentroAtleta` chiamata due volte)
    e mostra la risposta nuova.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/centroDb.test.js src/lib/__tests__/invitoCentro.test.js src/__tests__/useCentroAtleta.test.jsx` → FAIL (funzioni assenti, stato non ricalcolato).
- [ ] **Step 3:** Implementare quanto in Interfaces. Il ricalcolo dello stato si applica a ogni
  risposta mostrata (cache e rete), in un `useMemo` sulla risposta.
- [ ] **Step 4:** Stesso comando → PASS. Rompere apposta: togliere il ricalcolo → il test del
  sospeso fallisce; togliere il `dispatchEvent` → il test della rilettura fallisce.
- [ ] **Step 5: Commit** — `git add src/lib/centroDb.js src/lib/invitoCentro.js src/useCentroAtleta.js src/lib/__tests__/centroDb.test.js src/lib/__tests__/invitoCentro.test.js src/__tests__/useCentroAtleta.test.jsx` ·
  «Centro: inviti, ingresso e centro dell'atleta che si rilegge»

---

### Task 2: Ambiente di prova — inviti, rinnovo, uno scaduto e un sospeso

**Files:**
- Modify: `src/demoCentro.js`, `src/demoSemi.js` (`VERSIONE_SEME` 34 → 35)
- Test: `src/__tests__/demoCentro.test.js`

**Interfaces:**
- Consumes: le RPC come le chiama `centroDb.js` (`crea_invito_centro`, `info_invito_centro`,
  `riscatta_invito_centro`, `centro_rinnova`; `centro_togli_membro` c'è già).
- Produces: in `rpcCentro`:
  - `crea_invito_centro` → un codice di 8 caratteri dall'alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, riga in `d.centro_inviti`;
  - `info_invito_centro` → `[{ centro, valido }]` o `[]`;
  - `riscatta_invito_centro` → come la SQL (stesso utente ripassa = id; altro utente = `null`; entra con la scadenza dell'invito);
  - `centro_rinnova` → aggiorna la scadenza solo se chi chiama è il titolare (altrimenti lancia, come la SQL).
  - Semi: nel centro demo un atleta **scaduto** (scadenza = oggi − 2) e uno **sospeso**
    (scadenza = oggi − 6), presi fra gli atleti finti già esistenti che non hanno altri ruoli
    nei test; un invito in attesa «Luca» con scadenza fra 30 giorni.

- [ ] **Step 1: Test che falliscono** in `demoCentro.test.js`: crea → info `valido:true` →
  riscatta da `at-x` torna l'id del centro e `at-x` diventa membro con la scadenza dell'invito →
  info `valido:false` → riscatta da `at-y` `null` → riscatta di nuovo da `at-x` torna l'id.
  `centro_rinnova` dal titolare cambia la scadenza; da un coach del centro lancia.
  `centro_atleti` sui semi ha esattamente un `scaduto` e un `sospeso` (si aggiorna
  l'aspettativa «4 attivi» del piano 3 al nuovo conteggio).
- [ ] **Step 2:** `npx vitest run src/__tests__/demoCentro.test.js` → FAIL.
- [ ] **Step 3:** Implementare; `VERSIONE_SEME` a 35 perché i semi cambiano.
- [ ] **Step 4:** Stesso comando → PASS; poi `npx vitest run src/__tests__` per i test che
  contano gli atleti dei semi (ritratti, «in analisi», ecc.) → PASS.
- [ ] **Step 5: Commit** — `git add src/demoCentro.js src/demoSemi.js src/__tests__/demoCentro.test.js` ·
  «Centro: inviti e scadenze nella demo»

---

### Task 3: Ingresso senza account e dal login (Login, cancello, pagina ponte)

**Files:**
- Modify: `src/pages/Login.jsx`, `src/components/LoginUI.jsx` (`CardInvitoValido`),
  `src/App.jsx` (`ProtectedRoute`), `src/pages/Invito.jsx`
- Test: `src/pages/__tests__/LoginCentro.test.jsx`, `src/__tests__/CancelloCentro.test.jsx`
  (nuovi; la preparazione si copia dai test esistenti di Login e del cancello:
  `grep -rl "serve=invito" src | grep test`)

**Interfaces:**
- Consumes: `infoInvito(codice)` (centroDb, esiste), `entraConCodice`,
  `sonoAtletaDiUnCentro`, `azzeraCentroAtleta` (Task 1).
- Produces:
  - `verificaCodice` di Login: se `verificaCodiceInvito` dice `'rifiutato'`, chiede
    `infoInvito`. `{ valido:true }` → il codice è accettato come oggi (va in
    `pushfit_invite_code`, stessa strada per email/Apple/Google) e la card mostra il centro;
    `{ valido:false }` → avviso «Questo invito è già stato usato. Chiedi a <centro> un link
    nuovo.»; `null` → l'avviso di oggi (`AVVISO_CODICE_RIFIUTATO`).
  - `CardInvitoValido({ codice, centro })`: con `centro` il titolo è
    «<centro> ti ha invitato su <NOME_APP>» e la riga «Codice invito» resta; senza, com'è.
  - `ProtectedRoute`, ramo non-admin:
    - **senza riga `athletes`**: autorizzato se il riscatto personal riesce, **oppure**
      `entraConCodice(inviteCode)` torna un id, **oppure** (codice assente) c'è già un
      `invitation_codes` usato da lui **o** `sonoAtletaDiUnCentro` (chi ha chiuso l'app prima
      di finire il profilo). Il codice in `localStorage` si toglie solo quando c'è la riga.
    - **con la riga `athletes`** e un `pushfit_invite_code` in attesa: prima di toglierlo,
      `await entraConCodice(inviteCode)`; se torna un id, `azzeraCentroAtleta()`. (Chi è entrato
      dalla card «<centro> ti ha invitato» ha già detto sì.)
    - Il riscatto del centro non scrive `coach_atleti`: nessun coach personal (lo garantisce la
      SQL, il test lo controlla sulle chiamate).
  - `Invito.jsx` (pagina ponte sul telefono): legge `infoInvito`; con un centro il titolo è
    «<centro> ti ha invitato» invece di «Il tuo coach ti ha invitato». Errore o `null` = il
    testo di oggi.

- [ ] **Step 1: Test che falliscono**
  - Login: `?invite=ABCD2345` con `verificaCodiceInvito` → `'rifiutato'` e `infoInvito` →
    `{ centro:'CrossFit Demo', valido:true }` → compare «CrossFit Demo ti ha invitato» e
    `localStorage.pushfit_invite_code === 'ABCD2345'`. Con `valido:false` → compare «Questo
    invito è già stato usato. Chiedi a CrossFit Demo un link nuovo.» e niente in
    `pushfit_invite_code`. Con `null` → l'avviso di oggi.
  - Cancello: utente senza riga `athletes`, `pushfit_invite_code='ABCD2345'`, riscatto personal
    `false`, `riscatta_invito_centro` → `'c1'` → entra (onboarding, non `/login?serve=invito`),
    nessuna scrittura su `coach_atleti`. Stesso utente senza codice ma con una riga in
    `centro_membri` → entra. Senza codice e senza righe → `/login?serve=invito` come oggi.
    Utente con riga `athletes` e codice in attesa → `riscatta_invito_centro` chiamata una volta,
    poi il codice sparisce da `localStorage`.
  - Invito.jsx: con `infoInvito` → centro, user agent iPhone → «CrossFit Demo ti ha invitato».
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/LoginCentro.test.jsx src/__tests__/CancelloCentro.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare. Nel cancello le chiamate in più partono **solo** quando c'è un
  codice in attesa o manca la riga `athletes`: l'avvio normale non aggiunge giri di rete.
- [ ] **Step 4:** Stesso comando → PASS; poi i test esistenti di Login e del cancello
  (`npx vitest run src/pages/__tests__ src/__tests__`) → PASS. Rompere apposta: togliere il ramo
  `entraConCodice` del cancello → il test dell'account nuovo fallisce.
- [ ] **Step 5: Commit** — `git add src/pages/Login.jsx src/components/LoginUI.jsx src/App.jsx src/pages/Invito.jsx <i due test>` ·
  «Centro: il link d'invito crea l'account»

---

### Task 4: «Vuoi entrare in …?» per chi ha già l'account

**Files:**
- Create: `src/pages/EntraCentro.jsx`
- Modify: `src/App.jsx` (rotta privata `/entra-centro/:codice`, pigra, dentro
  `SoloSeAccesa nome="centro"`), `src/pages/Login.jsx` (redirect con sessione)
- Test: `src/pages/__tests__/EntraCentro.test.jsx`, e un caso in `LoginCentro.test.jsx`

**Interfaces:**
- Consumes: `infoInvito`, `entraConCodice`, `azzeraCentroAtleta`.
- Produces:
  - `EntraCentro`: legge `infoInvito(codice)`.
    - `null` (non è un invito del centro, o un codice personal) → `<Navigate to="/" replace />`.
    - `valido:true` → card (stile `CardInvitoValido`, verde) «Vuoi entrare in <centro>?»,
      sotto «Vedrai le sue lezioni e potrai prenotarti.»; bottoni «Entra» (giallo) e «Non ora»
      (→ `/`). «Entra» → `entraConCodice`; id → `vibraSuccesso`, `azzeraCentroAtleta()`,
      `navigate('/mio-centro?centro=<id>', { replace:true })`; `null` → `mostraErrore('Non sono
      riuscito a farti entrare. Controlla la connessione e riprova.')`.
    - `valido:false` → prova comunque `entraConCodice` (se l'ha usato lui torna l'id → dritto
      in `/mio-centro?centro=<id>`); altrimenti il testo «Questo invito è già stato usato.
      Chiedi a <centro> un link nuovo.» con «Torna alla Home».
    - Chi è staff (coach/admin): «Gli inviti del centro sono per gli atleti.» e «Torna alla
      Home», senza chiamare il riscatto (scelta mia: un coach che entra da atleta nel proprio
      account confonderebbe ruoli e liste).
  - `Login`: se c'è una sessione **e** la pagina è stata aperta con `?invite=<codice>`, va a
    `/entra-centro/<codice>` invece che a `/` (in tutti e due i punti dove oggi fa
    `navigate('/')` con una sessione). È la strada del link aperto con l'app già dentro
    (universal link, `fleofit://invito/`, pagina ponte dal PC).

- [ ] **Step 1: Test che falliscono** (`EntraCentro.test.jsx`, con `centroDb` finto come in
  `CentroAtleta.test.jsx`): i cinque esiti sopra, uno per test; «Entra» chiama il riscatto
  **una** volta e porta a `qui /mio-centro?centro=c1`; «Non ora» porta a `/` senza riscatto.
  In `LoginCentro.test.jsx`: sessione presente + `?invite=ABCD2345` → `qui /entra-centro/ABCD2345`.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/EntraCentro.test.jsx src/pages/__tests__/LoginCentro.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare.
- [ ] **Step 4:** Stesso comando → PASS. `npm run build` e confronto del peso di `index` col
  valore annotato nel piano 3 (639,57 KB): la pagina è pigra, quindi ≤ +1 KB.
- [ ] **Step 5: Commit** — `git add src/pages/EntraCentro.jsx src/App.jsx src/pages/Login.jsx <i test>` ·
  «Centro: chi ha l'account entra col link»

---

### Task 5: Scheda «Atleti» — Scadenze, «Ha rinnovato», «Rimuovi dal centro»

**Files:**
- Create: `src/components/centro/AtletiCentroUI.jsx` (presentazione),
  `src/components/centro/FoglioRinnovo.jsx`
- Modify: `src/pages/Centro.jsx` (schede: titolare `settimana · classi · atleti · coach`,
  coach del centro `settimana · classi · atleti`; `NOMI_SCHEDE.atleti = 'Atleti'`),
  `src/lib/centro.js` (`validaRinnovo`)
- Test: `src/lib/__tests__/centro.test.js`, `src/components/centro/__tests__/AtletiCentro.test.jsx`

**Interfaces:**
- Consumes: `leggiAtletiCentro` (già ordinata da `ordinaScadenze`), `rinnova`, `togliMembro`.
- Produces:
  - `validaRinnovo(data, oggi) → string|null` — `null` se `data` è `yyyy-MM-dd` e ≥ `oggi`;
    altrimenti «Scegli una data da oggi in avanti.».
  - `AtletiCentroUI({ atleti, titolare, onRinnova, onRimuovi, inviti… })` (gli inviti li
    aggiunge il Task 6):
    - sezione **«Scadenze»** solo se c'è almeno uno `scaduto` o `sospeso`: per ognuno nome,
      «Scaduto il 3 dic» e la pillola «In sospeso» (arancione) per i sospesi; per il titolare i
      bottoni «Ha rinnovato» e «Rimuovi dal centro»; per un coach solo la riga.
    - sezione **«Tutti gli atleti»**: nome e «Fino al 31 gen» / «Senza scadenza»; il titolare
      tocca la riga e apre lo stesso foglio di «Ha rinnovato» (per cambiare la data prima che
      scada) con in fondo «Rimuovi dal centro».
    - vuoto: «Ancora nessun atleta. Invita il primo col link.» (bordo tratteggiato).
  - `FoglioRinnovo({ atleta, oggi, onSalva(data), onRimuovi, onChiudi })` su `CorniceFoglio`:
    campo data (`type="date"`, `min=oggi`), scorciatoie «+1 mese» «+3 mesi» «+1 anno» dalla
    scadenza vecchia se è futura, se no da oggi; «Salva» disabilitato finché `validaRinnovo` dà
    errore (il testo dell'errore sotto il campo).
  - `Centro.jsx`: «Rimuovi dal centro» passa da `CustomConfirm` con titolo «Rimuovere <nome>?»
    e messaggio «Perde le prenotazioni future e non vede più le lezioni. La sua storia resta a
    lui.»; conferma «Rimuovi», annulla «Lascia così». Dopo rinnovo o rimozione si rilegge.
  - La push di scadenza apre `/centro/<id>?scheda=atleti` (Task 8): la scheda deve esistere con
    quel nome.

- [ ] **Step 1: Test che falliscono**
  - `centro.test.js`: `validaRinnovo('2026-12-05','2026-12-05') === null`;
    `validaRinnovo('2026-12-04','2026-12-05')` e `validaRinnovo('','2026-12-05')` → il testo.
  - `AtletiCentro.test.jsx` (con `centroDb` finto): un sospeso e uno scaduto finiscono in
    «Scadenze», il sospeso con «In sospeso»; un attivo no. «Ha rinnovato» → foglio → data di
    ieri → «Salva» disabilitato; data di oggi + 30 → `rinnova('c1','a1','<data>')` e
    rilettura. «Rimuovi dal centro» → conferma → `togliMembro('c1','a1')`. Da coach del centro:
    nessun «Ha rinnovato» né «Rimuovi». `?scheda=atleti` apre la scheda.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/centro.test.js src/components/centro/__tests__/AtletiCentro.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare.
- [ ] **Step 4:** Stesso comando → PASS. Rompere apposta: togliere il `disabled` da «Salva» → il
  test della data di ieri fallisce.
- [ ] **Step 5: Commit** — `git add src/components/centro/AtletiCentroUI.jsx src/components/centro/FoglioRinnovo.jsx src/pages/Centro.jsx src/lib/centro.js <i test>` ·
  «Centro: atleti e scadenze per il titolare»

---

### Task 6: Inviti — «Invita un atleta», link da mandare, inviti in attesa

**Files:**
- Create: `src/components/centro/FoglioInvito.jsx`
- Modify: `src/components/centro/AtletiCentroUI.jsx`, `src/pages/Centro.jsx`
- Test: `src/components/centro/__tests__/InvitiCentro.test.jsx`

**Interfaces:**
- Consumes: `creaInvito(centroId, nome, scadenza)`, `leggiInviti`, `eliminaInvito` (Task 1),
  `linkInvito(codice)` di `src/lib/linkInvito.js`.
- Produces:
  - In cima alla scheda «Atleti», per titolare **e** coach del centro (la SQL lo permette allo
    staff del centro; spec: i codici dei coach del centro sono del centro): bottone giallo
    «Invita un atleta».
  - `FoglioInvito({ centro, oggi, onCreato, onChiudi })` su `CorniceFoglio`, due passi:
    1. «Nome» (obbligatorio, ≤ 80 caratteri) e «Scadenza dell'abbonamento» (data ≥ oggi,
       oppure l'interruttore «Senza scadenza»); «Crea il link».
    2. Il link `linkInvito(codice)` a schermo, «Condividi» (nativo: `Share.share({ title, text,
       url })` con `.catch`; web: `navigator.share` se c'è, se no copia) e «Copia link»
       (`navigator.clipboard.writeText`, poi «Link copiato»). Testo del messaggio:
       «<nome>, ecco il tuo invito a <centro> su <NOME_APP>: <link>». Sotto: «Vale una volta
       sola, solo per <nome>.»
  - Sezione **«Inviti in attesa»** (se ce ne sono): nome, «creato il 5 dic», scadenza;
    «Copia link» e «Elimina» (con `CustomConfirm`: «Eliminare l'invito di <nome>?» / «Il link
    non funzionerà più.»).

- [ ] **Step 1: Test che falliscono**: «Invita un atleta» → nome vuoto = «Crea il link»
  disabilitato; nome «Luca» + «Senza scadenza» → `creaInvito('c1','Luca',null)`; risposta
  `'ABCD2345'` → a schermo `https://pushfit.it/invito/ABCD2345`; «Copia link» scrive quel
  testo negli appunti (mock di `navigator.clipboard`). La lista mostra l'invito in attesa di
  «Luca»; «Elimina» → conferma → `eliminaInvito('ABCD2345')` e rilettura. Da coach del centro
  «Invita un atleta» c'è.
- [ ] **Step 2:** `npx vitest run src/components/centro/__tests__/InvitiCentro.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare.
- [ ] **Step 4:** Stesso comando → PASS, più `AtletiCentro.test.jsx` → PASS.
- [ ] **Step 5: Commit** — `git add src/components/centro/FoglioInvito.jsx src/components/centro/AtletiCentroUI.jsx src/pages/Centro.jsx src/components/centro/__tests__/InvitiCentro.test.jsx` ·
  «Centro: il link d'invito per un atleta»

---

### Task 7: Codici invito del coach del centro (Impostazioni)

**Files:**
- Modify: `src/pages/Settings.jsx`, `src/components/ImpostazioniUI.jsx` (`FoglioCodici`)
- Test: `src/pages/__tests__/CodiciCentro.test.jsx`

**Interfaces:**
- Consumes: `useMieiCentri()` (titolare o coach), una lettura
  `coach_atleti.select('athlete_id').eq('coach_id', <io>).limit(1)`.
- Produces: spec §9, «Decise dal committente»: chi è coach o titolare di un centro **e non ha
  atleti personal** (nessuna riga in `coach_atleti` col suo `coach_id`), e non è admin, non
  genera codici personal: in `FoglioCodici` al posto di «Genera codice» c'è «I tuoi inviti sono
  del centro: si creano dalla scheda Atleti.» con il bottone «Vai al centro»
  (`/centro/<id>?scheda=atleti`, il primo dei suoi centri). Chi ha atleti personal vede tutti e
  due (i codici personal qui, quelli del centro nel centro): è la scelta «personal o centro».
  Lettura di `coach_atleti` fallita → si mostra «Genera codice» come oggi (non si toglie una
  funzione per un errore di rete). Con l'interruttore `centro` spento `useMieiCentri` dà `[]`:
  niente cambia.

- [ ] **Step 1: Test che falliscono**: coach con un centro e zero `coach_atleti` → nessun
  «Genera codice», c'è «Vai al centro» che porta a `qui /centro/c1?scheda=atleti`; coach con un
  centro e una riga `coach_atleti` → «Genera codice» c'è; admin → c'è; coach senza centri → c'è.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/CodiciCentro.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare (la lettura di `coach_atleti` parte solo se `useMieiCentri()`
  non è vuoto).
- [ ] **Step 4:** Stesso comando → PASS, più i test esistenti di Impostazioni
  (`npx vitest run src/pages/__tests__ -t Impostazioni` o il file che li contiene) → PASS.
- [ ] **Step 5: Commit** — `git add src/pages/Settings.jsx src/components/ImpostazioniUI.jsx src/pages/__tests__/CodiciCentro.test.jsx` ·
  «Centro: i coach del centro invitano dal centro»

---

### Task 8: La push di scadenza al titolare (`send-reminders`, giro del mattino)

**Files:**
- Modify: `supabase/functions/send-reminders/centro.ts`, `supabase/functions/send-reminders/index.ts`
- Test: `src/lib/__tests__/promemoriaCentro.test.js` (importa già `centro.ts`),
  `src/__tests__/sendRemindersLezioni.test.js` (testo del sorgente)

**Interfaces:**
- Produces in `centro.ts` (puro, senza Deno):
  - `giornoPrima(giorno: string): string` — `yyyy-MM-dd` meno un giorno.
  - `avvisiScadenza(righe: { centro_id, utente_id, scadenza }[], centri: Map<string, { nome, titolare }>, nomi: Map<string, string>, oggi: string): { utente: string, titolo: string, corpo: string, route: string }[]`
    — prende le righe con `scadenza === giornoPrima(oggi)` (il primo giorno in cui risulta
    «scaduto»: il giorno della scadenza l'atleta è ancora attivo, e la push direbbe il falso —
    scelta mia, la spec dice «giorno della scadenza»), **una push per centro**:
    - titolo «Abbonamento scaduto»;
    - un atleta: «L'abbonamento di Marco Rossi è scaduto.»; due: «L'abbonamento di Marco Rossi
      e di un altro atleta è scaduto.»; tre o più: «L'abbonamento di Marco Rossi e di altri 2
      atleti è scaduto.» (nome mancante → «un atleta»);
    - `route: '/centro/<id>?scheda=atleti'`; destinatario il titolare.
- `index.ts`, solo `mode === 'morning'`, **prima** del filtro che toglie i dispositivi dello
  staff (il titolare è staff): oggi in Italia (`Intl`, `Europe/Rome`); legge
  `centro_membri` (`ruolo='atleta'`, `scadenza = giornoPrima(oggi)`), `centri` (id, nome,
  titolare) e i nomi in `athletes`; inserisce le righe in `notifications` e manda la push ai
  dispositivi del titolare con `sendPush`. Tutto dentro un `try/catch` che **scrive nei log e
  prosegue**: un guasto qui non ferma mai i promemoria degli atleti.

- [ ] **Step 1: Test che falliscono** (`promemoriaCentro.test.js`): `giornoPrima('2026-03-01')
  === '2026-02-28'`; un atleta scaduto ieri → «L'abbonamento di Marco Rossi è scaduto.»; due
  dello stesso centro → UNA voce «… e di un altro atleta è scaduto.»; tre → «… e di altri 2
  atleti è scaduto.»; scadenza oggi o tre giorni fa → nessuna voce;
  due centri → due voci con i titolari giusti e le route giuste.
  `sendRemindersLezioni.test.js`: il sorgente di `index.ts` importa `avvisiScadenza` e lo
  chiama dentro un `try` prima di `idStaff(`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/promemoriaCentro.test.js src/__tests__/sendRemindersLezioni.test.js` → FAIL.
- [ ] **Step 3:** Implementare (il testo con uno, due, tre o più come sopra).
- [ ] **Step 4:** Stesso comando → PASS; `cd supabase/functions/send-reminders && /opt/homebrew/bin/deno check index.ts` → nessun errore (cancellare il `deno.lock` che crea).
- [ ] **Step 5: Commit** — `git add supabase/functions/send-reminders/centro.ts supabase/functions/send-reminders/index.ts src/lib/__tests__/promemoriaCentro.test.js src/__tests__/sendRemindersLezioni.test.js` ·
  «Centro: la push di scadenza al titolare (da pubblicare)»

---

### Task 9: Rifiniture dell'atleta rimandate dal piano 3

**Files:**
- Modify: `src/components/centro/CardCentro.jsx`, `src/pages/CentroAtleta.jsx`
- Test: `src/components/centro/__tests__/CardCentro.test.jsx`, `src/pages/__tests__/CentroAtleta.test.jsx`

**Interfaces:**
- `CardCentro`: con lo stato del centro `sospeso` non mostra la prossima lezione né «Prenota»,
  ma una riga arancione col testo di `testoSospeso(nome)` (`src/lib/centroAtleta.js`).
- `CentroAtleta.leggi`: una rilettura fallita (dopo una prenotazione) **tiene** le lezioni che
  c'erano e mostra l'errore; solo la prima lettura fallita mette `[]`.

- [ ] **Step 1: Test che falliscono**: CardCentro con centro sospeso → c'è «Il tuo abbonamento
  risulta scaduto…», nessun «Prenota». CentroAtleta: prima lettura ok, prenota, la rilettura
  lancia → «WOD del centro» è ancora a schermo e c'è l'errore.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/CentroAtleta.test.jsx src/components/centro/__tests__` → FAIL.
- [ ] **Step 3:** Implementare.
- [ ] **Step 4:** Stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add src/components/centro/CardCentro.jsx src/pages/CentroAtleta.jsx <i test>` ·
  «Centro: sospeso nella card, rilettura che non svuota»

---

### Task 10: Prova nella demo, memoria e backlog

**Files:**
- Modify: `docs/memoria/centro.md` (sezione nuova «Ingresso, scadenze e uscita (piano 4)»),
  `CLAUDE.md` (§8: la chiave `pushfit_cache_aw_<id>_<atleta>_<lezione>` rimandata dal piano 3;
  §11: i file nuovi nella riga del centro), `BACKLOG.md`

- [ ] **Step 1:** Suite intera: `npm test > .superpowers/sdd/<piano>/suite.txt 2>&1; tail -20` →
  tutti verdi (il timeout noto di `CreaWorkoutBuilder` sotto carico si riprova da solo).
- [ ] **Step 2:** Demo coach (`preview_start` «demo»): `/centro/<id>?scheda=atleti` → in
  «Scadenze» lo scaduto e il sospeso; «Ha rinnovato» con +1 mese → il sospeso torna attivo e
  sparisce da «Scadenze»; «Invita un atleta» → link a schermo; «Rimuovi dal centro» → sparisce.
  Screenshot.
- [ ] **Step 3:** Demo atleta (`demo-elisa-atleta`): `/entra-centro/<codice creato al passo 2>`
  → «Vuoi entrare in …?» → «Entra» → la pagina del centro. Screenshot.
- [ ] **Step 4:** `npm run build`: annotare il peso di `index` in `centro.md`.
- [ ] **Step 5:** Scrivere la memoria (cosa fa ogni pezzo, le scelte mie: push il giorno dopo la
  scadenza, una push per centro, il coach non entra da atleta, data di rinnovo ≥ oggi) e nel
  BACKLOG: «Pubblicare `send-reminders` (push di scadenza) — serve il sì del committente»,
  «Prova sul telefono: link del centro con l'app installata, con e senza account (universal
  link e Android)». Commit:
  `git add docs/memoria/centro.md CLAUDE.md BACKLOG.md` · «Centro: memoria del piano 4»
