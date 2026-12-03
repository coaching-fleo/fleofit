# Calendario del telefono — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** l'atleta accende «Calendario del telefono» in Impostazioni e trova i suoi allenamenti, da oggi in avanti, come eventi di tutta la giornata in un calendario «PUSHFIT» del telefono, tenuto in pari a ogni apertura dell'app.

**Architecture:** una libreria pura decide cosa deve stare nel calendario e la differenza con quanto già scritto; un modulo sottile parla con il plugin `@ebarooni/capacitor-calendar`; un hook montato una volta nel layout protetto sincronizza all'avvio e al ritorno in primo piano; una riga in Impostazioni accende e spegne.

**Tech Stack:** React 19, Capacitor 8, `@ebarooni/capacitor-calendar@8.12.1`, Supabase, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-calendario-telefono-design.md`

## Global Constraints
- Solo app nativa (`Capacitor.isNativePlatform()`), solo `role === 'athlete'` vero (non l'anteprima admin). Sul web la riga non esiste.
- Ogni chiamata al plugin ha `.catch`: un errore del calendario non deve mai rompere l'app.
- Calendario dedicato titolo `NOME_APP` (da `src/lib/marchio.js`), colore `#f1c517`.
- Eventi di tutta la giornata; titolo = emoji categoria + nome **senza codice** (`separaCodice`); descrizione esatta: `Apri PUSHFIT per vederlo` (con `NOME_APP`).
- Entrano i workout dell'atleta con `completed_date >= oggi` (giorno locale, `yyyy-MM-dd`), gare comprese.
- Stato sul dispositivo in **una** chiave: `pushfit_calendario_<uid>` = `{ acceso: bool, calendarioId: string|null, eventi: { [athleteWorkoutId]: { eventoId, firma } } }`, letta e scritta solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`.
- iOS: accesso **completo** (`requestFullCalendarAccess`). Android: `READ_CALENDAR` + `WRITE_CALENDAR`.
- Nessuna modifica al database.
- ⚠️ `Settings.jsx`, `useDispositivi.jsx` e i test di Impostazioni hanno modifiche non salvate di un altro lavoro: toccare solo le righe indicate, non riformattare, non committare file che non sono di questo piano.

## Review Focus
1. **Workout cancellato o spostato dal coach** → alla sincronizzazione successiva l'evento sparisce o cambia giorno (Task 1, test `diffEventi`).
2. **L'atleta cancella a mano il calendario PUSHFIT** dall'app Calendario → alla sincronizzazione si ricrea e si riscrivono tutti gli eventi, senza errori a schermo (Task 2).
3. **Due sincronizzazioni insieme** (avvio + ritorno in primo piano ravvicinati) → nessun evento doppio (Task 3, test del lucchetto).
4. **Permesso revocato dalle impostazioni del telefono** con l'interruttore acceso → la riga dice che è spento da iOS/Android, nessun tentativo di scrittura (Task 4).
5. **Cambio account sullo stesso telefono** → la chiave è per `uid`: il secondo atleta non tocca gli eventi del primo; uscendo non si cancella nulla (Task 3).

---

### Task 1: Logica pura — eventi voluti e differenza

**Files:**
- Create: `src/lib/calendarioTelefono.js`
- Test: `src/lib/__tests__/calendarioTelefono.test.js`

**Interfaces:**
- Produces:
  - `EMOJI_CATEGORIA = { Hyrox: '🏋️', Running: '🏃', Gym: '💪', Custom: '⚡', Event: '🏁' }` (fallback `'⚡'`)
  - `eventiVoluti(righe, oggi: 'yyyy-MM-dd') -> Array<{ chiave: string, giorno: 'yyyy-MM-dd', titolo: string, firma: string }>` — `righe` sono `athlete_workouts` con `{ id, completed_date, workouts: { title, sections } }`; `chiave = String(id)`; `firma = giorno + '|' + titolo`.
  - `diffEventi(voluti, salvati: {[chiave]: {eventoId, firma}}) -> { crea: Evento[], aggiorna: Array<Evento & {eventoId}>, cancella: string[] /* eventoId */ }`
  - `inizioGiornoMs(giorno) -> number` (mezzanotte locale)

- [ ] **Step 1: test che falliscono**, fra cui:
  - `eventiVoluti` scarta `completed_date < oggi` e righe senza `workouts`; tiene oggi.
  - titolo `separaCodice`: `{title:'Engine · EM 24′ @8', sections:{category:'Hyrox'}}` → `'🏋️ Engine'`; categoria `Event` → `'🏁 …'`; categoria assente → `'⚡ …'`.
  - `diffEventi`: voluto nuovo → `crea`; stessa chiave firma diversa → `aggiorna` con l'`eventoId` salvato; salvato non più voluto → `cancella`; firma uguale → niente.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/calendarioTelefono.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare le quattro esportazioni.
- [ ] **Step 4:** stesso comando → PASS; poi rompere apposta una condizione di `diffEventi` e vederlo fallire (regola §9 di CLAUDE.md), rimettere.
- [ ] **Step 5:** commit `Calendario del telefono: cosa scrivere e cosa cambiare`.

### Task 2: Ponte verso il plugin + dipendenza + permessi nativi

**Files:**
- Modify: `package.json` (dipendenza `@ebarooni/capacitor-calendar` `8.12.1`, versione esatta)
- Create: `src/lib/calendarioNativo.js`
- Modify: `ios/App/App/Info.plist` — `NSCalendarsFullAccessUsageDescription` = «PUSHFIT scrive i tuoi allenamenti in un calendario PUSHFIT e legge solo quello.»
- Modify: `android/app/src/main/AndroidManifest.xml` — `READ_CALENDAR`, `WRITE_CALENDAR`
- Test: `src/lib/__tests__/calendarioNativo.test.js` (plugin finto con `vi.mock`)

**Interfaces:**
- Consumes: `eventiVoluti`, `diffEventi`, `inizioGiornoMs` (Task 1)
- Produces:
  - `statoPermesso() -> Promise<'granted'|'denied'|'prompt'>` (`checkPermission` sull'alias del calendario in scrittura)
  - `chiediPermesso() -> Promise<boolean>` (`requestFullCalendarAccess`, `true` se `granted`)
  - `assicuraCalendario(calendarioId|null) -> Promise<string>` — se l'id non è fra `listCalendars()` crea con `createCalendar({ title: NOME_APP, color: '#f1c517', accountName: NOME_APP, ownerAccount: NOME_APP })`; ritorna l'id.
  - `applicaDiff(calendarioId, diff) -> Promise<{[chiave]: {eventoId, firma}}>` — `createEvent({ calendarId, title, startDate: inizioGiornoMs(giorno), endDate: inizioGiornoMs(giorno+1), isAllDay: true, description })`, `modifyEvent` per gli aggiornamenti, `deleteEventsById` per le cancellazioni; ritorna la mappa nuova. Un evento in `aggiorna` che il plugin non trova più va ricreato.
  - `cancellaCalendario(calendarioId) -> Promise<void>`

- [ ] **Step 1:** `npm install @ebarooni/capacitor-calendar@8.12.1 --save-exact`.
- [ ] **Step 2: test che falliscono** con il plugin finto: `assicuraCalendario('vecchio')` quando `listCalendars` non lo contiene chiama `createCalendar` una volta con titolo e colore sopra; `applicaDiff` passa `isAllDay: true` e `endDate - startDate` = un giorno; aggiornamento con evento sparito → `createEvent`.
- [ ] **Step 3:** `npx vitest run src/lib/__tests__/calendarioNativo.test.js` → FAIL.
- [ ] **Step 4:** implementare; aggiungere le righe di Info.plist e Manifest.
- [ ] **Step 5:** test → PASS; `npm run build` senza errori.
- [ ] **Step 6:** commit `Calendario del telefono: la libreria e i permessi` (aggiungere `package-lock.json` per nome).

### Task 3: Sincronizzazione automatica

**Files:**
- Create: `src/lib/calendarioStato.js` (chiave `pushfit_calendario_<uid>`, `leggiStato(uid)`, `scriviStato(uid, stato)`)
- Create: `src/useCalendarioTelefono.js`
- Modify: `src/App.jsx` — montare `useCalendarioTelefono(user?.id, role)` una volta nel layout di `ProtectedRoute` (dove `user` e `role` sono già noti)
- Test: `src/lib/__tests__/calendarioStato.test.js`, `src/__tests__/useCalendarioTelefono.test.jsx`

**Interfaces:**
- Consumes: Task 1 e Task 2.
- Produces: `sincronizzaCalendario(uid) -> Promise<void>` (esportata dall'hook, usata dal Task 4); `useCalendarioTelefono(uid, role)`.

`sincronizzaCalendario`: se stato non `acceso` o permesso ≠ `granted` → esce. Legge `athlete_workouts` `select('id, completed_date, workouts(title, sections)')` con `.eq('athlete_id', uid).gte('completed_date', oggi)`, filtra di nuovo per `athlete_id`; `assicuraCalendario` → se l'id è cambiato azzera `eventi`; `diffEventi` → `applicaDiff` → salva. Un **lucchetto in memoria** (una promessa in corso per `uid`) fa sì che una seconda chiamata aspetti la prima e poi ne parta una sola.

Dopo che l'atleta salva un allenamento libero (il salvataggio della modale «Allenamento Libero» in `Home.jsx`) si chiama `sincronizzaCalendario(user.id).catch(() => {})`: è la «modifica fatta dall'atleta» del design.

L'hook chiama `sincronizzaCalendario` al montaggio e su `appStateChange` con `isActive`, solo se nativo e atleta vero; rimuove il listener allo smontaggio. Errore di rete → niente modifiche.

- [ ] **Step 1: test che falliscono:** stato per uid diversi separato; due `sincronizzaCalendario` contemporanee → `createEvent` una volta per workout; stato spento → nessuna chiamata al plugin; calendario ricreato → tutti gli eventi riscritti; risposta Supabase in errore → stato invariato; ruolo coach → hook non fa niente.
- [ ] **Step 2:** eseguire i due file di test → FAIL.
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** test → PASS; `npm test` intero verde.
- [ ] **Step 5:** commit `Calendario del telefono: si tiene in pari a ogni apertura`.

### Task 4: La riga in Impostazioni

**Files:**
- Modify: `src/pages/Settings.jsx` — in `pCarta`, dopo il blocco Live Activity: `<Separatore />` + `<RigaInterruttore icona={CalendarDays} tono="brand" titolo="Calendario del telefono" …/>`, solo se `atletaVero && Capacitor.isNativePlatform()`
- Test: `src/pages/__tests__/ImpostazioniCalendario.test.jsx` (file nuovo, per non toccare quelli con modifiche in corso)

**Interfaces:**
- Consumes: `chiediPermesso`, `statoPermesso`, `cancellaCalendario` (Task 2), `leggiStato`/`scriviStato` (Task 3), `sincronizzaCalendario` (Task 3).

Comportamento:
- Accendere: `chiediPermesso()`; se `true` → stato `acceso` → `sincronizzaCalendario`; se `false` → resta spento, dettaglio del rifiuto.
- Spegnere: `cancellaCalendario(calendarioId)` → stato `{ acceso:false, calendarioId:null, eventi:{} }`.
- Dettaglio: acceso e permesso ok → «I tuoi allenamenti nel calendario PUSHFIT»; spento → «Spento: i promemoria restano nell'app»; acceso ma permesso `denied` → su iOS `Spento da iOS: Impostazioni → ${NOME_APP} → Calendari`, su Android `Spento da Android: Impostazioni → App → ${NOME_APP} → Autorizzazioni` (stesso schema della riga Live Activity).
- `occupato` mentre lavora.

- [ ] **Step 1: test che falliscono:** atleta nativo vede la riga; coach e web no; tocco con permesso concesso → `createCalendar` chiamato e interruttore acceso; permesso negato → interruttore spento e testo del rifiuto; spegnere → `deleteCalendar`.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/ImpostazioniCalendario.test.jsx` → FAIL.
- [ ] **Step 3:** implementare.
- [ ] **Step 4:** test → PASS; `npm test` intero verde; `npm run build`.
- [ ] **Step 5:** commit `Calendario del telefono: la riga in Impostazioni` (solo i file di questo task, `Settings.jsx` con `git add -p` per non portarsi dietro le modifiche dell'altro lavoro).

### Task 5: Memoria e prova sul telefono

**Files:**
- Modify: `CLAUDE.md` §8 — chiave `pushfit_calendario_<uid>`; §11 — riga per `calendarioTelefono.js`, `calendarioNativo.js`, `calendarioStato.js`, `useCalendarioTelefono.js` → `impostazioni.md`
- Modify: `docs/memoria/impostazioni.md` — sezione «Calendario del telefono»: perché accesso completo su iOS, perché calendario dedicato, il lucchetto
- Modify: `BACKLOG.md` — invito in Home rimandato; la funzione aspetta la prossima versione sugli Store
- Modify: `docs/memoria/app-store.md` — per il prossimo archive: il permesso calendario nuovo e il suo testo

- [ ] **Step 1:** scrivere le note.
- [ ] **Step 2:** `npm run ios` e `npm run android` senza errori (le prove sul telefono le fa il committente: lista per lui — accendere, vedere gli eventi, cancellare un workout dal coach e riaprire, spegnere).
- [ ] **Step 3:** commit `Calendario del telefono: memoria` (CLAUDE.md e BACKLOG.md hanno modifiche in corso: `git add -p`).
