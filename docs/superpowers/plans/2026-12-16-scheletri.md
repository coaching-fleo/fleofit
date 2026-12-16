# Scheletri — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il coach scrive una o più settimane tipo («scheletri»), le ripropone a una persona o a un
gruppo per 1–12 settimane passando da una vista mese correggibile, e solo con «Assegna» i workout
arrivano agli atleti; una parte guidata glielo fa fare la prima volta.

**Architecture:** tabella nuova `scheletri` (sette giorni in jsonb) dietro l'interruttore
`scheletri`. Scheletro in modifica e mese della riproposta sono **bozze sul dispositivo con
`voci`**, e il builder le ritocca con il meccanismo «Ritocca» che c'è già (`salvaRitocco` +
`deposito`). L'assegnazione generalizza `assegnaSettimana`. Le copie di un gruppo si riconoscono
da `sections.scheletro`.

**Tech Stack:** React 19, React Router 7, Tailwind 4, Supabase (Postgres + RLS), Vitest + jsdom,
date-fns (`weekStartsOn: 1`).

**Spec:** `docs/superpowers/specs/2026-12-16-scheletri-design.md` — leggerlo prima di ogni task.

**Dove si lavora:** worktree `/Users/alessandropatrone/Desktop/FLEOFIT/fleofit-app-scheletri`,
branch `scheletri` (da `app`). Mai commit su `app` o `main` da qui; l'unione la decide il committente.

## Global Constraints

- Schema: solo `scheletri` e la riga `scheletri` di `funzioni_app` (stato **`admin`**). Nessuna
  colonna su `workouts` / `athlete_workouts`. Altro = fermarsi e chiedere.
- Interfaccia e commenti in italiano; niente emoji nei testi dell'app.
- Modali con `createPortal(…, document.body)`; fogli nuovi con lo stile del foglio dei feedback
  (`CorniceFoglio`); X con `aria-label="Chiudi"` o bottone «Annulla» (tasto indietro Android).
- Mai `alert()`/`confirm()`: `CustomAlert` / `CustomConfirm`. Con `CustomConfirm` e un'azione con
  effetti, flag `deciso` (memoria crea-workout, «Allenamenti tipo», trappole).
- localStorage solo con `leggiJson`/`scriviJson`; chiavi `pushfit_*` aggiunte al §8 di CLAUDE.md.
- Settimana da **lunedì**. Date come stringhe `yyyy-MM-dd` locali.
- Pagine nuove **pigre** in `App.jsx`; l'avvio (`sorvegliaAvvio`) resta sotto 700 KB.
- Colori solo dai token (`bg-brand`, `running`, `custom`, `gym`), §6.
- Limiti: nome 1–60 caratteri; **3** sedute al giorno, **15** a settimana; settimane 1–**12**,
  proposta **4**; mai prima della settimana in corso.
- Ogni test nuovo si vede fallire prima (rompendo il codice che copre).
- Le prove sul telefono le fa il committente: non avviare simulatori.

## Review Focus

1. **Il gruppo cambia fra bozza e «Assegna»** (qualcuno entra, esce, o è stato cancellato): conta
   chi c'è al momento di «Assegna»; i cancellati (`deleted_at`) si saltano. → test nel Task 4.
2. **La rete cade a metà di «Assegna»**: riprovando non si duplica niente di già creato; la bozza
   tiene solo le coppie (atleta, voce) non andate. → test nel Task 4.
3. **Lo scheletro viene cancellato mentre c'è una bozza di riproposta**: la bozza è una copia e si
   assegna lo stesso; la pagina lo dice («Lo scheletro non c'è più: puoi ancora assegnare questa
   bozza»). → test nel Task 8.
4. **Ritocco aperto da una bozza che nel frattempo è stata rifatta** («Ricomincia» in un'altra
   scheda): il builder non scrive sulla voce sbagliata (`BOZZA_CAMBIATA`). → test nel Task 6.
5. **Date a cavallo del cambio d'ora e di fine anno** (29/03/2027, 28/12/2026 → 2027): le sette
   date di ogni settimana sono giuste. → test nel Task 3.

---

### Task 1: Migrazione, interruttore e ambiente di prova

**Files:**
- Create: `supabase/schema/scheletri_2026-12-16.sql`, `supabase/schema/scheletri_2026-12-16_indietro.sql`, `tools/verifica-scheletri.sql`
- Modify: `src/demoSemi.js` (tabella `scheletri` con due scheletri: «Corsa 6 giorni», «Ibrido 5 giorni» con Running+Hyrox+Gym; riga `funzioni_app` `scheletri` = `tutti` nella demo; `VERSIONE_SEME` 44 con la nota), `src/supabaseDemo.js` se le tabelle vanno dichiarate
- Test: `src/lib/__tests__/scheletri.test.js` (creato qui, cresce nel Task 2)

**Interfaces:**
- Produces: tabella `public.scheletri(id uuid, coach uuid default auth.uid(), nome text 1–60, giorni jsonb, creato_at, modificato_at)`; riga `funzioni_app ('scheletri','admin')`.

- [ ] **Step 1:** Scrivere la migrazione sul modello di `supabase/schema/gruppi_atleti_2026-11-16.sql`: tabella dello spec §1, `check (jsonb_typeof(giorni) = 'array' and jsonb_array_length(giorni) = 7)`, `check (pg_column_size(giorni) < 200000)`, indice `(coach)`, RLS con **una** policy `for all` `using (coach = auth.uid() and e_staff())` `with check` uguale (demo **non** escluso), `insert into funzioni_app (nome, stato) values ('scheletri', 'admin')`. Commento in testa: eccezione n. 31, sì del 16/12/2026, come si applica, come si verifica.
- [ ] **Step 2:** `…_indietro.sql` (drop tabella, delete riga) e `tools/verifica-scheletri.sql` sul modello di `tools/verifica-team.sql`: coach A vede e scrive i suoi; coach B non vede quelli di A; atleta non vede niente; `giorni` di 6 voci rifiutato; dentro una transazione con `rollback`.
- [ ] **Step 3: test che fallisce** in `scheletri.test.js`: `it('la demo ha due scheletri di sette giorni', …)` → `semi().scheletri.length === 2` e ogni `giorni.length === 7`; `it('nella demo l\'interruttore scheletri è acceso', …)`.
- [ ] **Step 4:** `npx vitest run src/lib/__tests__/scheletri.test.js` → FAIL; riempire la demo; → PASS.
- [ ] **Step 5: Commit** — `git add` dei file per nome; messaggio «Scheletri: migrazione, interruttore e demo».

### Task 2: Il formato e la lettura/scrittura

**Files:**
- Create: `src/lib/scheletri.js`, `src/lib/scheletriDb.js`
- Test: `src/lib/__tests__/scheletri.test.js`, `src/lib/__tests__/scheletriDb.test.js`

**Interfaces:**
- Produces (`scheletri.js`):
  - `MAX_NOME_SCHELETRO = 60`, `MAX_SEDUTE_GIORNO = 3`, `MAX_SEDUTE_SETTIMANA = 15`
  - `CATEGORIE_SCHELETRO = ['Hyrox', 'Running', 'Gym', 'Custom']`
  - `giorniVuoti(): Array<{ sedute: [] }>` (7)
  - `sedutaVuota(categoria): { nome: '', sections, coachNotes: '' }` (sections minime della categoria, come il builder nuovo)
  - `erroreScheletro({ nome, giorni }): string | null` (testi: «Dai un nome allo scheletro.», «Il nome può avere al massimo 60 caratteri.», «Al massimo 3 sedute in un giorno.», «Al massimo 15 sedute in una settimana.», «Aggiungi almeno una seduta.»)
  - `disciplineDi(giorni): string[]` (ordine di `CATEGORIE_SCHELETRO`, senza doppioni)
  - `riassunto(giorni): string` → «6 giorni · 7 sedute», «1 giorno · 1 seduta»
  - `senzaId(sections)` / `conIdNuovi(sections)` (riusare `ripulisci` e `conIdNuovi` di `modelliBlocco.js`)
  - `vociDaGiorni(giorni): Voce[]` e `giorniDaVoci(voci): Giorni` — `Voce = { data: 'g<0-6>-<n>', nome, sections, coachNotes }`, l'andata e ritorno è identica
- Produces (`scheletriDb.js`, sul modello di `gruppiAtletiDb.js`): `elencoScheletri(): Promise<{ disponibile, scheletri }>` (per nome), `leggiScheletro(id)`, `salvaScheletro({ coach, nome, giorni })`, `aggiornaScheletro(id, { nome, giorni })`, `eliminaScheletro(id)`, `duplicaScheletro(scheletro, coach)` (nome «<nome> (copia)», troncato a 60). Validano con `erroreScheletro` prima di scrivere; `giorni` salvati **senza id**.

- [ ] **Step 1: test che falliscono**: `erroreScheletro` per ognuno dei cinque testi esatti e `null` su uno valido; `disciplineDi` su un misto → `['Hyrox','Running','Gym']`; `riassunto` dei due casi; `giorniDaVoci(vociDaGiorni(g))` uguale a `g`; `CATEGORIE_SCHELETRO` contiene ogni `id` di `CATEGORIE` letto da `CreateWorkout.jsx?raw` (come `modelliBlocco.test.js`), così una categoria nuova fa fallire il test; Db: tabella assente (`42P01`) → `{ disponibile: false, scheletri: [] }`, `salvaScheletro` con nome vuoto lancia senza chiamare `insert`, i `giorni` scritti non hanno `id` (con `src/test/fintoSupabase.js`).
- [ ] **Step 2:** eseguire → FAIL. **Step 3:** implementare. **Step 4:** `npx vitest run src/lib/__tests__/scheletri*` → PASS.
- [ ] **Step 5: Commit** «Scheletri: formato e lettura/scrittura».

### Task 3: Il mese della riproposta (logica pura)

**Files:**
- Create: `src/lib/riproposta.js`
- Test: `src/lib/__tests__/riproposta.test.js`

**Interfaces:**
- Consumes: `conIdNuovi`, `Voce` del Task 2.
- Produces:
  - `SETTIMANE_MAX = 12`, `SETTIMANE_PROPOSTE = 4`
  - `meseDaScheletro(scheletro, lunedi: 'yyyy-MM-dd', settimane): VoceMese[]` — `VoceMese = { data: 'yyyy-MM-dd', settimana: 0..n-1, giorno: 0..6, seduta: n, nome, sections, coachNotes }`, id nuovi per voce
  - `chiaveVoce(v) = \`${v.data}|${v.seduta}\``
  - `primoLunediPossibile(oggi: Date): string`; `lunediValido(lunedi, oggi): boolean` (non prima della settimana in corso, non oltre 12 settimane)
  - `nuovaBozza({ scheletro, perChi: { tipo: 'gruppo'|'persona', id, nome }, lunedi, settimane, oggi }): Bozza` — `Bozza = { scheletroId, nomeScheletro, perChi, lunedi, settimane, creata: ISO, voci: VoceMese[], fatte: string[] }`
  - `bozzaScaduta(bozza, oggi): boolean` (la prima settimana è finita: domenica < oggi)
  - `DEPOSITO_RIPROPOSTA = { leggi(scheletroId), salva(scheletroId, bozza), cancella(scheletroId) }`, chiave `pushfit_bozza_scheletro_<scheletroId>`
  - `avvisiOccupati(voci, assegnazioni: {athlete_id, completed_date}[], nomi: Map<id,string>): string[]` → «Lun 21 dic: Marco ha già un workout, si aggiunge.»
  - `contoAssegna(voci, persone): string` → «24 workout a 10 persone», «6 workout a Marco»
  - `segno({ invio, data, seduta, gruppo }): { invio, giorno, seduta, gruppo }`

- [ ] **Step 1: test che falliscono**: 4 settimane × scheletro da 7 sedute → 28 voci con date dal lunedì giusto; scheletro con giorno da due sedute → `seduta` 0 e 1 nella stessa data; **fine anno** (`lunedi '2026-12-28'`, 2 settimane → ultima data `'2027-01-10'`); **cambio d'ora** (`'2027-03-22'`, 2 settimane → domenica `'2027-04-04'`); `lunediValido` rifiuta la settimana scorsa e la 13ª; `bozzaScaduta` vero il lunedì dopo la prima domenica; `contoAssegna` dei due testi; due voci della stessa seduta in due settimane hanno id diversi.
- [ ] **Step 2–4:** FAIL → implementare (date-fns `addDays`, `startOfWeek(..., { weekStartsOn: 1 })`, `format`) → `npx vitest run src/lib/__tests__/riproposta.test.js` PASS.
- [ ] **Step 5: Commit** «Scheletri: il mese della riproposta».

### Task 4: Assegnare (con una notifica per atleta)

**Files:**
- Modify: `src/lib/bozzaSettimana.js` (generalizzare), `src/lib/dateAssegnazione.js`
- Create: `src/lib/assegnaRiproposta.js`
- Test: `src/lib/__tests__/assegnaRiproposta.test.js`, `src/lib/__tests__/bozzaSettimana.test.js` (esistente: aggiornare l'attesa delle notifiche)

**Interfaces:**
- Consumes: `Bozza`, `chiaveVoce`, `segno`, `DEPOSITO_RIPROPOSTA` (Task 3).
- Produces:
  - `primaPerAtleta(righe): id[]` in `dateAssegnazione.js` — una riga per atleta, la data più vecchia
  - `creaWorkoutAssegnato(supabase, { atletaId, voce, titoliUsati, sectionsExtra }): Promise<{ awId, data } | { errore }>` — estratta dal corpo di `assegnaSettimana` (titolo, durata stimata, insert `workouts` + `athlete_workouts`, delete se l'assegnazione fallisce); **nessuna notifica dentro**
  - `assegnaSettimana` resta con la stessa firma ma notifica con `primaPerAtleta` (una sola push)
  - `atletiDi(supabase, perChi): Promise<{ id, nome }[]>` — gruppo letto **adesso** (`gruppi_atleti`) e filtrato su `athletes.deleted_at is null`; persona = lei
  - `assegnaRiproposta(supabase, bozza, { deposito = DEPOSITO_RIPROPOSTA, invio = crypto.randomUUID() }): Promise<{ creati, errori: string[], persone }>` — per ogni atleta × voce non in `bozza.fatte` (`\`${atletaId}|${chiaveVoce(v)}\``) crea con `sectionsExtra = { scheletro: segno(...) }` (`gruppo: perChi.tipo === 'gruppo'`); aggiorna `fatte` dopo **ogni** riuscita; tutto ok → `deposito.cancella`; poi una notifica `send-reminders` `immediate` per atleta (`primaPerAtleta`); `traccia('scheletro_assegnato', { persone: '1'|'2-5'|'6+', settimane: '1'|'2-4'|'5+' })`. L'`invio` si salva nella bozza al primo tentativo e si riusa nei successivi.

- [ ] **Step 1: test che falliscono** (con `fintoSupabase`): 2 atleti × 3 voci → 6 `workouts`, 6 `athlete_workouts`, **2** invocazioni `send-reminders`, ognuna sulla prima data del suo atleta; ogni `sections.scheletro.invio` uguale e `gruppo: true`; **rete che cade** alla 4ª insert → `errori.length === 1`, la bozza ha 5 `fatte`; il secondo tentativo crea **solo** la mancante e riusa lo stesso `invio`; **gruppo cambiato**: un membro con `deleted_at` non riceve niente, uno aggiunto dopo la bozza sì; `assegnaSettimana` con 3 voci → **1** notifica.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/lib/__tests__/assegnaRiproposta.test.js src/lib/__tests__/bozzaSettimana.test.js src/lib/__tests__/dateAssegnazione.test.js` PASS.
- [ ] **Step 5: Commit** «Scheletri: assegnare, una notifica per atleta».

### Task 5: Il segno fra le copie, l'archivio

**Files:**
- Modify: `src/lib/categorie.js`, `src/lib/duplicaSettimana.js` (`copiaVoci`), `src/pages/CreateWorkout.jsx` (`performSave`)
- Create: `src/lib/segnoScheletro.js`
- Test: `src/lib/__tests__/segnoScheletro.test.js`, `src/lib/__tests__/categorie.test.js`, `src/lib/__tests__/duplicaSettimana.test.js`

**Interfaces:**
- Produces: `segnoDi(sections): Segno | null`, `senzaSegno(sections)`, `conSegno(sections, segno)`, `sonoSorelle(a, b): boolean` (stessi `invio`, `giorno`, `seduta`).
- `performSave`: in **sovrascrittura** (`targetId` = `editId`) il nuovo `sections` riceve il segno di quello caricato (tenerlo in un `useRef` al caricamento); in **Salva come nuovo** e in creazione no.
- `fuoriDallArchivioCoach(sections)` → vero anche con `segnoDi(sections)`.

- [ ] **Step 1: test che falliscono**: `fuoriDallArchivioCoach({ category: 'Running', scheletro: {...} }) === true`; `copiaVoci` toglie `scheletro` da ogni voce; test sorgente in `segnoScheletro.test.js` che legge `CreateWorkout.jsx?raw` e verifica che `performSave` usi `conSegno` solo sul ramo di sovrascrittura (asserzione sul testo, come fanno altri test del builder), più un test con `montaPagina` se il setup lo regge: aprire `/create?edit=<id>` di un workout con segno, «Sovrascrivi» → l'`update` porta `sections.scheletro`; «Salva come nuovo» → l'`insert` no.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/lib/__tests__/segnoScheletro.test.js src/lib/__tests__/categorie.test.js src/lib/__tests__/duplicaSettimana.test.js` PASS.
- [ ] **Step 5: Commit** «Scheletri: il segno resta solo sulle copie vere».

### Task 6: Il builder ritocca scheletri e mese

**Files:**
- Modify: `src/pages/CreateWorkout.jsx` (parametri del Ritocca), `src/lib/scheletri.js` (`DEPOSITO_SCHELETRO`)
- Test: `src/pages/__tests__/CreateWorkoutScheletri.test.jsx`

**Interfaces:**
- Consumes: `Voce`, `vociDaGiorni` (Task 2), `DEPOSITO_RIPROPOSTA` (Task 3).
- Produces:
  - `DEPOSITO_SCHELETRO` in `scheletri.js`: chiave `pushfit_scheletro_in_modifica_<id|'nuovo'>`, bozza `{ id, nome, creata, voci }`
  - URL: `/create?bozza_scheletro=<id|nuovo>&voce=<indice>` e `/create?riproposta=<scheletroId>&voce=<indice>`. Precedenza: `bozza_settimana` > `bozza_workout` > `bozza_scheletro` > `riproposta`. Entrambi passano da `salvaRitocco` con `chiaveDi = b => b?.creata`.
  - Testata: «Stai scrivendo una seduta dello scheletro» / «Stai ritoccando la settimana <n> · <giorno>» (da `voce.settimana`, `format(data, 'EEEE d', { locale: it })`).
  - In questi due modi la categoria **si può cambiare** (la seduta di un giorno può essere di qualsiasi disciplina); la bozza del builder (`pushfit_workout_draft`) non si tocca; «Genera con IA» resta com'è.
  - La `key` di `<Costruttore>` include i due parametri e `voce`.

- [ ] **Step 1: test che falliscono** (`montaPagina`): con una bozza scheletro di 2 voci, aprire `voce=1`, cambiare la distanza, salvare → la bozza ha la voce 1 nuova e la 0 identica; con `riproposta`, rifare la bozza (`creata` diversa) mentre il builder è aperto → salvataggio rifiutato con il testo di `BOZZA_CAMBIATA` e bozza intatta; la testata mostra «Stai ritoccando la settimana 2 · lunedì 28».
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/pages/__tests__/CreateWorkoutScheletri.test.jsx` PASS, più i test già esistenti del builder: `npx vitest run src/pages/__tests__/CreateWorkout*`.
- [ ] **Step 5: Commit** «Scheletri: il builder ritocca sedute e mese».

### Task 7: Lista e settimana dello scheletro, voce in Libreria

**Files:**
- Create: `src/pages/Scheletri.jsx`, `src/components/scheletri/ScheletriUI.jsx`, `src/components/scheletri/SettimanaScheletro.jsx`, `src/pages/ScheletroModifica.jsx`
- Modify: `src/App.jsx` (rotte pigre `/scheletri`, `/scheletri/:id` con `SoloSeAccesa nome="scheletri"`, solo staff), `src/pages/Libreria.jsx` (voce «Scheletri», icona `CalendarRange`, dettaglio = «Le tue settimane tipo» o «3 scheletri», solo con la funzione accesa), `BarraAlta` desktop se elenca le voci della Libreria
- Test: `src/pages/__tests__/Scheletri.test.jsx`

**Interfaces:**
- Consumes: `scheletriDb` (Task 2), `DEPOSITO_SCHELETRO` (Task 6).
- `SettimanaScheletro({ voci, onApri(indice), onAggiungi(giorno), onTogli(indice), modifica: boolean })`: sette righe Lun…Dom, ogni seduta col colore della categoria (`corsia`) e una riga di sostanza (riusare `anteprimaTipo`/`testoCorsa`/`testoGym` di `modelliBlocco.js`), «Riposo» sui giorni vuoti, «Aggiungi seduta» spento oltre i limiti. Aggiungere = scrivere `sedutaVuota(categoria)` nella bozza e navigare al Ritocca (Task 6); la categoria si sceglie da un piccolo foglio con le `CATEGORIE_SCHELETRO` (più «Da un allenamento tipo», che copia i pezzi con `pezziDaAllenamentoTipo`).
- Lista: riga = nome, `riassunto`, discipline, mini-settimana a pallini; menu ⋯ Riproponi (`/scheletri/:id/riproponi`), Modifica, Duplica, Rinomina, Elimina (`CustomConfirm` con `deciso`). Vuota: stato vuoto tratteggiato con «Crea il tuo primo scheletro» → la guida (Task 9).
- `ScheletroModifica`: carica nella bozza `DEPOSITO_SCHELETRO` al primo ingresso (o la riprende se `id` combacia), mostra `SettimanaScheletro`, «Salva» valida con `erroreScheletro` e scrive con `aggiornaScheletro`, poi cancella la bozza.

- [ ] **Step 1: test che falliscono**: con la funzione spenta `/scheletri` non mostra la lista e la Libreria non ha la voce; accesa, la lista mostra «Corsa 6 giorni · 6 giorni · 7 sedute» (dati della demo/finto); Elimina chiede conferma e toglie la riga; in modifica, «Aggiungi seduta» porta a `/create?bozza_scheletro=<id>&voce=<n>`; la quarta seduta di un giorno non si può aggiungere.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/pages/__tests__/Scheletri.test.jsx src/pages/__tests__/Libreria*` PASS.
- [ ] **Step 5: Commit** «Scheletri: lista, settimana e Libreria».

### Task 8: Riproporre — per chi, da quando, il mese, «Assegna»

**Files:**
- Create: `src/pages/Riproponi.jsx`, `src/components/scheletri/MeseRiproposta.jsx`, `src/components/scheletri/RiproponiUI.jsx`
- Modify: `src/App.jsx` (rotta `/scheletri/:id/riproponi`)
- Test: `src/pages/__tests__/Riproponi.test.jsx`

**Interfaces:**
- Consumes: `nuovaBozza`, `meseDaScheletro`, `DEPOSITO_RIPROPOSTA`, `bozzaScaduta`, `avvisiOccupati`, `contoAssegna` (Task 3); `atletiDi`, `assegnaRiproposta` (Task 4); `elencoGruppi` (`gruppiAtletiDb.js`); il Ritocca `riproposta` (Task 6).
- Passi: **Per chi** (due liste: Gruppi, Persone; una scelta) → **Da quando** (‹ settimana › con «questa settimana», «la settimana prossima», «fra 3 settimane»; contatore 1–12, proposta 4) → **Il mese** (`MeseRiproposta`: una riga per settimana × 7 colonne su desktop, una settimana per schermata scorrevole su telefono; tocco su seduta = Ritocca, ⋯ = Togli; giorno vuoto = Aggiungi seduta; sopra gli avvisi di `avvisiOccupati`) → **Assegna** con `contoAssegna`. Esito: «Assegnati 24 workout a 10 persone.» oppure l'elenco degli errori e «Riprova».
- Bozza esistente: «Continua la bozza» / «Ricomincia»; scaduta: solo «Ricomincia». Uscire con la X tiene la bozza; «Annulla» la cancella (conferma).
- Scheletro cancellato e bozza presente: si mostra la bozza con la riga del Review Focus 3; senza bozza: «Questo scheletro non c'è più» e ritorno a `/scheletri`.

- [ ] **Step 1: test che falliscono**: scelto un gruppo di 2, 2 settimane, uno scheletro da 3 sedute → il mese mostra 6 sedute e «12 workout a 2 persone» (il conto è voci × persone); **prima di «Assegna» il finto Supabase non ha ricevuto nessuna insert né `functions.invoke`**; dopo «Assegna» 12 insert in `athlete_workouts` e 2 notifiche; una bozza di una settimana già passata offre solo «Ricomincia»; scheletro cancellato con bozza → la riga del Review Focus 3 e «Assegna» attivo.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/pages/__tests__/Riproponi.test.jsx` PASS.
- [ ] **Step 5: Commit** «Scheletri: riproporre su più settimane e più atleti».

### Task 9: La parte guidata

**Files:**
- Create: `src/lib/guidaScheletri.js`, `src/components/scheletri/GuidaScheletri.jsx`
- Modify: `src/App.jsx` (`GuidaScheletriSeServe`, montata accanto a `OrologioSeServe`, solo per staff; rotta `/scheletri/nuovo` che apre la guida), `src/pages/Scheletri.jsx` («Nuovo scheletro»)
- Test: `src/lib/__tests__/guidaScheletri.test.js`, `src/components/__tests__/GuidaScheletri.test.jsx`

**Interfaces:**
- Produces:
  - `CHIAVE_GUIDA = 'pushfit_scheletro_guida_'`; `guidaVista(uid, storage)`, `segnaGuidaVista(uid, storage)`
  - `deveAprirsi({ ruolo, accesa, iscrittoComeCentro, haScheletri, vista }): boolean` — vero solo se `ruolo` è `coach` o `admin`, funzione accesa, **non** iscritto come centro (la richiesta salvata in `pushfit_richiesta_staff_<uid>` o la riga `staff`/`centri` di titolare: usare ciò che `useMieiCentri` già sa), nessuno scheletro, mai vista. Vale per i coach nuovi **e** per quelli che ci sono già (decisione 10).
  - `GuidaScheletri({ onFine(scheletroId | null) })`: quattro schermate con barra di avanzamento come `IscrizioneGuidata`: 1 nome e discipline (pillole `CATEGORIE_SCHELETRO`); 2 quali giorni (sette pillole, almeno uno); 3 la settimana (`SettimanaScheletro` in modifica, la bozza `DEPOSITO_SCHELETRO` con id `'nuovo'`, la categoria di «Aggiungi seduta» proposta dalle discipline scelte); 4 riepilogo con «Assegna ora» (salva e va a `/scheletri/<id>/riproponi`) e «Lo faccio dopo» (salva e va a `/`). «Salta per ora» su ogni schermata: segna vista, nessun salvataggio. Tornando dal builder si riapre sulla schermata 3 (lo stato dei passi 1–2 sta nella bozza).
  - Segnata vista all'apertura, così un'uscita a metà non la fa ripartire da sola (la bozza resta e `/scheletri/nuovo` la riprende).

- [ ] **Step 1: test che falliscono**: `deveAprirsi` vero per un coach senza scheletri e mai vista; falso con funzione spenta, per un atleta, per un iscritto come centro, con uno scheletro, già vista; la guida: «Avanti» spento senza nome e senza giorni; ai giorni non scelti la schermata 3 mostra «Riposo»; «Lo faccio dopo» chiama `salvaScheletro` con 7 giorni; «Salta per ora» non scrive niente e segna vista.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/lib/__tests__/guidaScheletri.test.js src/components/__tests__/GuidaScheletri.test.jsx` PASS.
- [ ] **Step 5: Commit** «Scheletri: la parte guidata».

### Task 10: «Solo per Marco» o «Per tutto il gruppo»

**Files:**
- Create: `src/lib/sorelle.js`, `src/components/scheletri/FoglioPerChi.jsx`
- Modify: `src/pages/CreateWorkout.jsx` (dopo la sovrascrittura riuscita)
- Test: `src/lib/__tests__/sorelle.test.js`, `src/pages/__tests__/CreateWorkoutScheletri.test.jsx`

**Interfaces:**
- Consumes: `segnoDi`, `conSegno` (Task 5).
- Produces:
  - `trovaSorelle(supabase, workoutId, segno): Promise<{ daAggiornare: { workoutId, nome }[], fatte: { nome }[] }>` — `workouts` con `sections->scheletro->>invio = invio`, stesso `giorno` e `seduta`, `id ≠ workoutId`, con `athlete_workouts(status, athletes(name))`; `status === 'completed'` va in `fatte`
  - `aggiornaSorelle(supabase, sorelle, { title, sections, coach_notes }): Promise<{ aggiornati, errori }>` — ogni sorella tiene **il proprio** segno (`conSegno(sections senza segno, segnoDellaSorella)`)
  - `testoEsito(aggiornati, fatte): string` → «Aggiornati 8 workout. Giulia e Paolo l'avevano già fatto: i loro restano com'erano.» / «Aggiornati 9 workout.»
  - Il foglio compare **dopo «Sovrascrivi»** riuscito, solo se `segno.gruppo`, il workout ha **una sola** assegnazione e `trovaSorelle` trova almeno una sorella. «Solo per <nome>» (bottone pieno, sopra) chiude; «Per tutto il gruppo» chiama `aggiornaSorelle` e mostra `testoEsito`. Nessuna notifica.

- [ ] **Step 1: test che falliscono**: tre sorelle di cui una completata → `daAggiornare` 2, `fatte` 1; `aggiornaSorelle` scrive il contenuto nuovo e lascia a ognuna il suo segno; i due testi di `testoEsito`; nel builder, workout con `gruppo: false` → nessun foglio; con «Salva come nuovo» → nessun foglio; con due assegnazioni sullo stesso workout → nessun foglio.
- [ ] **Step 2–4:** FAIL → implementare → `npx vitest run src/lib/__tests__/sorelle.test.js src/pages/__tests__/CreateWorkoutScheletri.test.jsx` PASS.
- [ ] **Step 5: Commit** «Scheletri: la modifica vale per uno o per tutto il gruppo».

### Task 11: Memoria, controlli finali

**Files:**
- Create: `docs/memoria/scheletri.md` (perché, dove sta ogni pezzo, trappole: il segno, la notifica unica, il Ritocca condiviso, la guida per i coach già iscritti)
- Modify: `CLAUDE.md` (§0-bis eccezione n. 31 «scritta, da applicare a mano»; §4 riga `scheletri`; §8 le chiavi `pushfit_scheletro_guida_<uid>`, `pushfit_scheletro_in_modifica_<id>`, `pushfit_bozza_scheletro_<id>`; §11 la riga dei file), `BACKLOG.md`, `docs/memoria/duplica-settimana.md` (una notifica per atleta), `docs/memoria/crea-workout.md` (i due modi nuovi del Ritocca)

- [ ] **Step 1:** `npm test` → tutti verdi (annotare il numero).
- [ ] **Step 2:** `npx eslint` sui file toccati → nessun problema nuovo.
- [ ] **Step 3:** `npm run build` → passa, `sorvegliaAvvio` sotto 700 KB e `sorveglia-demo` pulito; annotare il peso dell'avvio prima e dopo.
- [ ] **Step 4:** `npm run demo`, provare nel browser il caso reale (gruppo, 4 settimane, ritocco della settimana 2, «Assegna») e misurare il tempo; screenshot del mese.
- [ ] **Step 5:** scrivere la memoria e aggiornare CLAUDE.md; **Commit** «Scheletri: memoria e controlli».
- [ ] **Step 6:** elenco per il committente: la migrazione da applicare a mano (con l'URL del progetto da controllare: `riyqtcssllupakjtoehj`), poi `tools/verifica-scheletri.sql`, poi le prove sul telefono (guida, mese, tasto indietro Android).
