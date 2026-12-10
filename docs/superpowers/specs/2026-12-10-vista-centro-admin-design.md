# Vista «Centro» per l'admin, centro demo popolato e Atleti test — design

Data: 10/12/2026. Stato: da approvare.

## Perché

1. Il committente usa `admin@pushfit.it` e vuole vedere da lì le schermate del **titolare
   di un centro**, oltre alla vista atleta che c'è già. Oggi un admin che non è membro di un
   centro la Home del centro non la vede (`docs/memoria/centro.md`).
2. Vuole poi **mostrare il Centro dal vivo** ai box e alle palestre, da telefono e da
   computer, con l'**app vera** (quella degli Store, non un ambiente locale). Il centro di
   prova deve sembrare vivo: iscritti, abbonamenti, lezioni prenotate, workout.
3. Gli atleti finti non devono confondersi con quelli veri: stanno in una cartella a parte,
   **«Atleti test»**, e non entrano nei numeri.

## Obiettivi, non obiettivi, anti-obiettivi

- **Sì**: lo switch Coach · Atleta · Centro per gli admin; un centro vero «PUSHFIT Demo Box»
  pieno di dati finti; la cartella «Atleti test»; uno script da rilanciare prima di ogni demo.
- **No**: nessuna modifica allo schema del database (regola 0-bis). Nessun sito demo a parte
  (scartato). Nessun modo di spostare un atleta vero fra i test dall'app (scartato: servirebbe
  una colonna).
- **Anti-obiettivo**: un dato finto che arriva a una persona vera (push, mail), o che sporca
  i numeri veri di un coach (Home coach, Analisi, report).

## Approcci considerati

- **A. Centro vero in produzione, l'admin titolare, popolato da script** — scelto.
  App vera, telefono e computer. Costo: lo script va rilanciato prima di ogni demo, e gli
  atleti finti stanno nel database di produzione (backup compreso).
- B. Centro finto in memoria nell'app. Scartato: i dati finti finirebbero nell'app sugli Store
  (il controllo prima dell'archive lo vieta, CLAUDE.md §9) e le scritture non andrebbero da
  nessuna parte.
- C. L'ambiente di prova (`npm run demo`) pubblicato come sito a parte. Scartato dal committente:
  preferisce l'app vera sul database.

Per riconoscere un atleta test: **dall'email** (`@test.pushfit.it`), scelto, contro
«lo decide il coach dall'app» (scartato: colonna nuova = migrazione). Ma l'app **non legge le
email** degli altri utenti (stanno in `auth.users`, `athletes` non ha l'email): quindi lo script
decide dall'email e scrive un **marcatore `[TEST]`** nella nota dell'atleta (`athletes.notes`),
lo stesso meccanismo di `[PAUSA: …]` (`src/lib/pausa.js`). Proposto e accettato.

## Parte 1 — Lo switch «Vista» (solo admin)

- **Chi**: solo **`admin@pushfit.it`** (decisione mia, dopo la rilettura: un altro admin che
  toccasse «Centro» si creerebbe un secondo «PUSHFIT Demo Box» vuoto), anche mentre è in
  anteprima atleta. Tutti gli altri (admin e coach) restano con l'interruttore «Anteprima come
  atleta» di oggi, che non cambia.
- **Dove**: Impostazioni → Account, al posto dell'interruttore: una riga «Vista» con un
  selettore a tre voci **Coach · Atleta · Centro**, nello stile dei toggle segmentati (§6).
- **Coach**: toglie l'anteprima atleta; se l'admin è in un centro salva la visuale `coach`
  (`pushfit_visuale_<uid>`); torna in Home.
- **Atleta**: come l'interruttore di oggi (`adminRoleOverride = 'athlete'`).
- **Centro**: toglie l'anteprima atleta, cerca fra i centri dell'admin quelli di cui è
  **titolare**: quello che si chiama come il centro demo, altrimenti il primo. Se non ne ha,
  la **prima volta** chiede conferma (CustomConfirm, «Creo il centro di prova «PUSHFIT Demo
  Box», con te come titolare?») e lo crea con `creaCentro(nome, email)` (RPC `centro_crea`,
  che esiste). Salva la visuale `centro` con quel centro, aggiorna `pushfit_miei_centri_<uid>`
  così la Home del centro compare subito, torna in Home.
- **Nome**: `` `${NOME_APP} Demo Box` `` (il nome dell'app solo con `NOME_APP`, §0 punto 1).
- **Voce attiva**: Atleta se c'è l'anteprima; Centro se la visuale salvata è `centro` e
  l'admin ha centri; altrimenti Coach.
- **Interruttore `centro` spento**: la voce Centro c'è ma è disattivata, e la riga dice che il
  Centro è spento. Con lo stato `admin` funziona.
- Già previsto dall'app, nessun lavoro: da titolare compaiono il selettore [Centro | Coach] in
  Home, il centro in Libreria, in `BarraAlta` e nel foglio «Centri».

## Parte 2 — Gli «Atleti test»

- **Il marcatore**: `[TEST]` in `athletes.notes`. Lo scrive solo lo script SQL; l'app lo
  **legge** e lo **conserva**, non lo mostra mai. Un file solo lo legge e lo conserva (come
  `pausa.js`), e **deve convivere con `[PAUSA]`**: chi salva la nota (modale «Modifica profilo»,
  il profilo salvato dall'atleta, «Metti in pausa») non deve mai cancellarlo né mostrarlo.
- **Lista Atleti**: gli atleti test in una cartella «Atleti test» in fondo, chiusa all'apertura,
  col numero. Su telefono e su desktop (`AtletiDesktop`).
- **Esclusi** da: Home coach (atleti fermi, aderenza, cruscotto, riepilogo), Analisi, report
  settimanale, calendario team, e dalle altre rubriche che passano da `escludiDallaRubrica`
  (team, ricerca del coach, assegnazione dalla scheda workout, «Messaggio a tutti»: elenco).
- **Visibili come normali** dentro il centro: iscritti, prenotati, scadenze, Home del centro.
- La scheda di un atleta test si apre normalmente (dalla cartella), con un'etichetta «Test».
- Le versioni già sugli Store non conoscono il marcatore: lì gli atleti test si vedono come
  atleti normali, col marcatore visibile nella nota. Accettato (lo vedono solo gli admin).

## Parte 3 — Lo script del centro demo

Un file `tools/centro-demo.sql`, da eseguire **a mano** nel SQL editor di produzione (URL con
`riyqtcssllupakjtoehj`), solo dati, **rieseguibile senza duplicare niente**. Prima, il
committente crea in Supabase → Authentication gli account `box1@test.pushfit.it` …
`box8@test.pushfit.it` («Auto Confirm User» acceso, password scelte da lui). Lo script:

1. Trova il centro «PUSHFIT Demo Box» con titolare `admin@pushfit.it`; se manca lo crea (stessa
   forma di `centro_crea`: centro, segnaposto, membro titolare).
2. Dà a ogni account `@test.pushfit.it` il profilo atleta (nomi realistici), con `[TEST]` nella
   nota, e lo iscrive al centro con abbonamenti diversi: attivi, uno in scadenza fra pochi
   giorni, uno scaduto, uno senza scadenza.
   **Coach personal = `admin@pushfit.it`** per tutti tranne **uno** (`box8`), che resta «solo
   centro» (scelta **a** del committente, 10/12/2026): un atleta senza coach fa ripiegare le sue
   notifiche su **tutti** gli admin (`destinatariNotificaCoach`, `_shared/staff.ts`), Federico
   compreso; con il coach le riceve solo `admin@pushfit.it`. `box8` serve a mostrare la Home
   «solo centro», e in demo con lui non si completano workout (le sue notifiche ripiegano).
   Nessuna modifica a `send-reminders`.
3. Crea le classi se mancano (WOD 7:00 e 18:30 lun–ven, Hyrox mar e gio 19:30): le lezioni le
   genera il database da solo (trigger sulle classi, poi il cron delle 00:20 UTC).
4. **Rinfresca** (la parte da rilanciare prima di ogni demo): crea o riusa uno o due workout del
   centro e li attacca alle lezioni di oggi e dei sei giorni dopo che non ne hanno; prenota gli
   atleti test attivi su quelle lezioni, senza superare i posti; aggiunge qualche lezione passata
   «fatta» perché lo Storico non sia vuoto.
5. Finisce con un controllo leggibile (quanti iscritti, lezioni prenotate, workout attaccati).

Più `tools/centro-demo-togli.sql`: toglie centro, classi, lezioni, prenotazioni e profili test
(gli account in Authentication li cancella a mano il committente).

Se `admin@pushfit.it` non è ancora in `staff` (`tools/admin-pushfit.sql` non eseguito), lo
script si ferma con un messaggio chiaro (decisione mia): va eseguito dopo quello.

Cose da sapere, scritte in testa allo script:
- Ogni notte il cron cancella le prenotazioni future dell'atleta con abbonamento scaduto: voluto.
- Assegnare un workout a una lezione con prenotati crea righe in `athlete_workouts` (come fa
  `centro_assegna`): lo script deve fare lo stesso, o la scheda dell'atleta resta vuota.
- Push: gli account test non hanno telefoni collegati, quindi a loro non arriva niente. Le
  notifiche «per il coach» degli atleti test vanno a `admin@pushfit.it` (loro coach e titolare),
  tranne quelle di `box8`, che ripiegano su tutti gli admin.
- Rilascio: si lavora su `app`. In quale versione degli Store entra, e quando pubblicarlo sul
  sito (`app:main`, necessario per la demo da computer), lo decide il committente più avanti.

## Lasciato a chi costruisce

- Da dove leggere il ruolo vero dell'admin in anteprima atleta (`App.jsx`).
- Se le scritture dello script passano dalle funzioni SQL esistenti o da insert dirette: le
  funzioni controllano `auth.uid()`, che nel SQL editor non c'è.
- La logica pura in `src/lib/` con i test visti fallire; un test della pagina Impostazioni e
  della lista Atleti.
- Provare lo script sulla copia locale del database (`tools/prova-centro/`) prima di darlo al
  committente.
- Aggiornare `docs/memoria/centro.md`, `atleti.md`, `impostazioni.md`.
