# Centro (box, palestre, studi) — design

> Brainstorming del 05/12/2026 con il committente. Stato: ✅ **approvato dal committente il 05/12/2026**.
> ⚠️ Richiede una migrazione: lo schema è congelato (CLAUDE.md §0, 0-bis), quindi
> **serve un sì esplicito** prima di applicarla. Il design è approvato a parte.

## 1. Intento e perché

PUSHFIT oggi è il canale fra **un coach e i suoi atleti**. Si vuole proporlo anche a
**box, palestre e centri** (un prezzo più alto del coach singolo, venduto fuori dall'app):
il centro dà l'app a tutti i suoi clienti, crea le sue **classi** a orario fisso, ci attacca
i **workout del giorno**, e gli atleti **si prenotano** e vedono il workout della loro classe.

Il perché, nelle parole del committente: gestire classi, prenotazioni e workout del giorno
**in un posto solo**, **senza passaggi inutili** e **senza sezioni che all'atleta non
interessano**.

## 2. Ruoli

| Ruolo | Chi è | Cosa fa |
|---|---|---|
| **Titolare** | un coach (allena anche lui) che possiede il centro | tutto ciò che fa il coach abilitato, **più**: abilita e toglie coach, invita e toglie atleti del centro, vede tutto il centro. **Solo il suo centro** |
| **Coach abilitato** | un coach che il titolare ha messo nel centro | crea e modifica le classi, crea workout e li assegna alle lezioni, vede chi è prenotato |
| **Atleta del centro** | invitato o affiliato al centro | vede le classi, si prenota/cancella, vede il workout della sua lezione, lo segna come fatto con RPE |
| **Admin** (oggi) | come oggi | sopra tutti; crea il centro e ne nomina il titolare |

Un coach del centro può **anche** seguire atleti in personal, esattamente come oggi
(`coach_atleti`): le due cose sono indipendenti.

## 3. I due atleti

- **Solo centro** (nessun coach personal su PushFit): vede **solo** la parte centro. Nessuna
  sezione «dal coach», nessun calendario di workout assegnati vuoto, nessuno stato vuoto
  che parla di un coach che non ha.
- **Centro + personal**: l'app di oggi resta identica, notifiche comprese; in più ha una
  **sezione dedicata al centro** (prenota, workout del giorno).

Come si decide in quale caso siamo: **ha almeno una riga in `coach_atleti`?** sì → centro +
personal; no, ma è atleta di un centro → solo centro. (Un atleta senza centro e senza coach è il caso
di oggi, resta com'è.)

## 4. Obiettivi, non-obiettivi, anti-obiettivi

**Prima versione = finita quando** (accordato col committente):
1. un centro esiste; il titolare abilita coach e invita atleti;
2. classi ricorrenti con **posti massimi** («classe piena» blocca la prenotazione);
3. assegnazione dei workout nei quattro modi (§6);
4. l'atleta si prenota e cancella, vede classe e workout, lo segna fatto con RPE;
5. il coach vede chi è prenotato a ogni lezione;
6. le due Home (solo centro / centro + personal) funzionano.

**Fuori (dopo):** lista d'attesa, pagamenti/abbonamenti/ingressi, limiti di prenotazioni per
atleta, WOD sulla TV del centro, notifiche nuove del centro (tranne la push di scadenza al titolare).

**Anti-obiettivi** — è un fallimento anche se funziona se:
- l'atleta solo centro vede sezioni vuote pensate per il personal;
- il titolare o un coach del centro vede atleti, workout o dati **fuori dal suo centro**
  (gli atleti personal di Federico, un altro centro);
- per mettere il WOD a 150 iscritti servono 150 gesti;
- per creare una settimana di classi bisogna crearle giorno per giorno.

## 5. Approcci considerati

- **A. Il centro come struttura a sé che riusa i workout** — ✅ **scelto dal committente.**
  Tabelle nuove per centro, membri, classi, lezioni, prenotazioni; i workout restano quelli di
  oggi (stesso builder) e la lezione li punta. RPE, fatto, storico, timer, PDF riusati.
  Prezzo: la migrazione più grande dopo il multi-coach, e la regola «chi vede un workout»
  va estesa.
- **B. Il centro come un coach con dei gruppi** — scartato: prenotazioni e posti non ci
  stanno, l'atleta solo centro diventerebbe un atleta con coach e vedrebbe le sezioni da
  evitare, il titolare si mescolerebbe agli altri coach.
- **C. Come A ma lezioni calcolate al volo dalla ricorrenza** — scartato: prenotazioni e
  workout devono comunque attaccarsi a una lezione datata, e spostamenti/festivi diventano
  eccezioni scomode. Dentro A le lezioni si **salvano**, generate in anticipo.

## 6. Il design

### 6.1 Dati (migrazione additiva, tranne dove detto)
- **`centro`**: id, nome, titolare (utente), creato_at.
- **`centro_membri`**: (centro, utente) → ruolo `titolare` | `coach` | `atleta`, creato_at.
  **Un atleta può stare in più centri insieme** (deciso dal committente: chi è iscritto a due
  palestre). La sezione Centro dell'atleta mostra tutti i suoi centri; scadenza per coppia
  atleta–centro.
- **`centro_classi`** — l'orario fisso: centro, nome (es. «WOD», «Hyrox»), giorni della settimana,
  ora di inizio, durata, posti massimi, attiva sì/no.
- **`centro_lezioni`** — la classe in una data: classe, data, ora (copiate dalla classe ma
  modificabili per lo spostamento singolo), posti, **workout** (nullable, riferimento a
  `workouts`), annullata sì/no.
  Generate **per 4 settimane in avanti** (cron giornaliero o al salvataggio della classe:
  scelta del builder). Cambiare la classe aggiorna solo le lezioni future **senza
  prenotazioni**; le altre restano come sono.
- **`centro_prenotazioni`**: (lezione, atleta), creato_at. Si scrive **solo** con RPC
  (`prenota`, `cancella_prenotazione`) che contano i posti con un lock: due atleti
  sull'ultimo posto, ne entra uno.
- **`athlete_workouts`**: colonna nuova **`lezione_id`** (nullable). Quando l'atleta è
  prenotato a una lezione che ha un workout, esiste la sua riga `athlete_workouts` con
  `lezione_id`: così «fatto», RPE, storico, timer e scheda funzionano come oggi.
  Creata/aggiornata/tolta da trigger (prenotazione, cambio workout della lezione,
  cancellazione); una riga **già completata non si tocca mai**.
- **Codici invito**: colonna nuova **`centro_id`** su `invitation_codes`. Un codice del centro
  rende l'utente atleta del centro e **non** lo mette in `coach_atleti` (`assegna_coach` va
  ridefinita per saltare i codici centro). Un atleta già registrato entra nel centro inserendo
  il codice dal profilo.
- **Funzioni ridefinite (non additivo)**: `vedo_workout` (vede anche chi è prenotato a una
  lezione con quel workout, e i coach di quel centro); policy di `athlete_workouts`
  (i coach del centro vedono le righe con `lezione_id` del loro centro); `assegna_coach`.
- **Staff**: titolare e coach abilitati sono `coach` in `staff` (serve per creare workout).
  Il titolare li aggiunge con una RPC (`centro_aggiungi_coach`), perché `staff` lo scrive
  solo un admin.
- Interruttore **`centro`** in `funzioni_app`, **spento** finché non è provato.
- Tutte le tabelle nuove nel **backup notturno**.

### 6.2 Le quattro assegnazioni
Dalla vista di una giornata (o di una settimana) del centro, scelto un workout:
1. **a una lezione** — tocchi la lezione, scegli il workout;
2. **a tutte le lezioni del giorno** — un gesto;
3. **alle lezioni che scegli** — selezione multipla, poi il workout;
4. **uno diverso per lezione** — è il caso 1 ripetuto.
Il workout si sceglie dalla libreria o si crea al volo col builder di oggi (che torna alla
lezione). Si può cambiare o togliere finché la lezione non è passata.

### 6.3 Cosa vede l'atleta
- **Solo centro**: la Home è il centro — la prossima lezione prenotata con il suo workout in
  cima, poi i giorni con le classi e i posti liberi, prenota/cancella in un tocco. La
  navbar porta solo ciò che serve (proposta: Centro · Storico · Profilo).
- **Centro + personal**: tutto come oggi più la sezione centro (voce in navbar o card in Home:
  scelta di disegno da fare col committente nella fase grafica).
- Prenotare e cancellare: fino all'**inizio della lezione** (scelta del builder, vedi §8).
- Il workout della lezione si vede **anche prima di prenotarsi**? → §9.

### 6.4 Cosa vede il centro
- **Coach abilitato**: le classi (crea/modifica l'orario fisso), la settimana delle
  lezioni con posti occupati/totali, l'elenco dei prenotati per lezione, le assegnazioni.
- **Titolare**: in più «Coach del centro» e «Atleti del centro» (invita con codice/link, togli).
- Sono sezioni **dentro** l'app del coach (Libreria o una voce «Centro»): il coach senza centro
  non le vede.

## 7. Vincoli
- Database **unico** senza staging, condiviso da web, iOS, Android: migrazione in una
  transazione, backup prima, verifica impersonando titolare, coach del centro, atleta solo
  centro, atleta centro+personal, Federico, un coach senza centro (stile multi-coach,
  `docs/memoria/database.md`).
- Le app già sugli Store non conoscono il centro: un atleta solo centro con l'app vecchia deve
  vedere qualcosa di sensato (al peggio la Home vuota di oggi), mai un errore.
- `send-reminders` legge `athlete_workouts`: le righe con `lezione_id` **non** devono far
  partire i promemoria del coach personal (§6.1 le crea in automatico).
- Regola 5-bis/5-ter/5-quater: il centro usa i workout esistenti, nessuna categoria nuova.
- Ambiente di prova (`npm run demo`): semi con un centro, classi, lezioni e i due atleti.
- Account demo `demo@fleofit.it`: deve poter vedere un centro di prova per la revisione App Store.

## 8. Lasciato al builder
- Generazione delle lezioni (cron o al salvataggio) e orizzonte esatto (≥ 4 settimane).
- Limite per prenotare/cancellare (proposta: fino all'inizio della lezione).
- Nomi delle RPC e dei trigger, indici.
- Struttura dei file (`src/lib/centro*.js` logica pura con test, `*UI.jsx` presentazione).

## 9. Decisioni prese dopo il controllo del revisore

Scelte mie (marcate così perché il committente le possa correggere leggendo):
- **Le lezioni del centro non entrano nelle schermate personal di oggi** (Home, calendario,
  «dal coach»): stanno solo nella sezione centro. Lo **Storico** le mostra tutte, con un segno
  «Centro». Ogni lettura di oggi su `athlete_workouts` filtra `lezione_id is null` dove serve.
- **Il workout di una lezione lo può cambiare o togliere qualunque coach del centro**, non solo
  chi l'ha creato: i workout nati per il centro portano il `centro_id` (colonna nuova su
  `workouts`) e le policy di modifica lo riconoscono.
- **Atleta tolto dal centro**: le prenotazioni future e le righe non fatte spariscono; la sua
  storia resta a lui; il centro non la vede più.
  **Coach tolto dal centro**: esce dal centro, la riga `staff` resta (può avere atleti personal);
  la toglie un admin se serve. Il titolare aggiunge **solo account già esistenti** (email).
- **Il centro lo crea un admin** da una schermata piccola in Impostazioni (nome + email del
  titolare), non a mano in SQL.
- **`demo@fleofit.it`** è titolare di un centro di prova con atleti finti: rischio già accettato
  per l'admin demo, nessuna eccezione di policy in più.

Decise dal committente (05/12/2026):
- **Il coach del centro ha tutta l'app del coach**, ma **i suoi codici d'invito sono del centro**,
  non personal: chi entra col suo codice diventa atleta del centro (`centro_id` sul codice), mai
  suo atleta personal. Il coach del centro quindi non apre rapporti personal da solo.
  *Scelta mia:* un coach che è **già** coach personal (riga in `coach_atleti`, o staff prima
  di entrare nel centro) quando crea un codice sceglie «personal» o «centro»; gli altri
  creano solo codici del centro.
- **L'atleta del centro vede il workout della lezione prima di prenotarsi**: `vedo_workout`
  vale per ogni atleta del centro sulle lezioni del suo centro.

Proposte tenute (il committente non le ha corrette, 05/12/2026 — da confermare leggendo):
- **Il centro vede di un suo atleta** nome, prenotazioni e i workout del centro con fatto e
  RPE, **nient'altro** (no «Come stai», orologio, record, schede del personal).
- ~~Il coach personal vede anche le lezioni del centro~~ → **sostituita**, vedi «Uscita dal
  centro» qui sotto.

Uscita dal centro (decise dal committente, 05/12/2026 — in corso di definizione):
- Inserendo un atleta nel centro si imposta la **data di scadenza** dell'abbonamento.
- Alla scadenza parte un **promemoria** «abbonamento al centro scaduto» **al titolare**
  (deciso), non all'atleta; **nient'altro** cambia: l'atleta non perde l'accesso in automatico.
- *Scelta mia:* dopo la rimozione l'atleta vede **anche il contenuto** dei workout fatti al
  centro (è la sua storia).
- L'accesso al centro lo toglie **solo il titolare**, rimuovendo l'atleta.
- **La storia resta all'atleta, per sempre**: nessuna cancellazione a tempo (i 90 giorni
  proposti all'inizio sono stati scartati). Il centro, dopo la rimozione, non la vede più.
- **Il coach personal vede che un allenamento è stato fatto al centro, non il contenuto**
  (il centro può non voler diffondere la sua programmazione; il contenuto l'atleta lo
  racconta fuori da PushFit). **Eccezione:** se il coach personal è anche coach di quel
  centro, vede tutto.
- **Nome**: «Centro» (deciso dal committente). Nelle schermate dell'atleta, dove possibile,
  si mostra il nome vero del centro («CrossFit Torino») al posto della parola generica.

Ingresso e rientro (05/12/2026, in corso di definizione):
- **Perché** (committente): chi non è più iscritto **non deve vedere i workout futuri** del
  centro, per non farli a casa o portarli altrove. Scadenze e rimozione servono a questo.
- **Un link d'invito con doppia funzione**: senza account lo crea, con un account esistente
  lo collega al centro («Vuoi entrare in CrossFit Torino?» → Entra). Il link **collega**
  l'account al centro, **non** fa entrare nell'account senza login. Il codice resta dentro
  il link, l'atleta non lo scrive mai.
- **Un link per atleta, monouso** (consigliato, coerente col perché), generato dal titolare inserendo nome e scadenza
  (un link unico del centro, inoltrato, farebbe entrare chiunque).
- La push di scadenza apre la sezione **«Scadenze»** del centro: per ogni scaduto «Ha
  rinnovato» (nuova data) o «Rimuovi dal centro».
- **Scadenza con 3 giorni di tolleranza** (deciso dal committente, strada C):
  - giorno della scadenza: **una** push al titolare («L'abbonamento di Marco Rossi è
    scaduto»), che apre «Scadenze»; l'atleta non vede nulla di diverso;
  - dal **4° giorno** l'atleta è **in sospeso, in automatico**: non vede i workout futuri del
    centro e non può prenotare (le prenotazioni già fatte per dopo la sospensione si
    tolgono). Resta membro, vede la sua storia, e nella sezione del centro legge
    «Il tuo abbonamento risulta scaduto: chiedi a [centro] di aggiornare la data» — così va
    lui a chiederlo (spesso ha rinnovato nel gestionale del centro e manca solo la data qui);
  - «Ha rinnovato» con la nuova data lo riattiva **subito**;
  - **togliere l'accesso è solo del titolare** («Rimuovi»): la sospensione non è mai una
    rimozione.
- *Scelta mia:* nessuna push all'atleta, né alla scadenza né alla sospensione: lo scopre
  aprendo il centro. Nessuna seconda push al titolare alla sospensione (resta in cima a
  «Scadenze» col segno «In sospeso»).
- *Scelta mia:* l'atleta senza data di scadenza (il titolare non l'ha messa) non scade mai.

Quando è finito (questa parte):
- dalla sezione «Scadenze» il titolare segna la nuova data a chi ha rinnovato;
- dalla stessa sezione rimuove dal centro chi non ha rinnovato;
- un atleta con account entra in un altro centro col link, senza codice e senza account nuovo;
- una persona senza account usa lo stesso link e lo crea;
- dopo 3 giorni dalla scadenza l'atleta non vede i workout futuri né prenota, finché il
  titolare non aggiorna la data.

Il segnaposto (decisione del committente, 05/12/2026, strada «B», dopo la revisione del piano 1):
- Le app già sugli Store vanno in errore se il coach personal apre un atleta che ha una
  riga di lezione senza workout leggibile. Il primo centro con atleti in comune arriva
  subito, quindi niente regola temporanea: ogni centro ha un **segnaposto**, un workout
  vuoto «Allenamento al <centro>» che tutti leggono. La riga della lezione punta a lui;
  il workout vero sta in una colonna a parte (`workout_lezione`) che leggono solo
  l'atleta e lo staff del centro.
- Il coach personal vede «Allenamento al CrossFit X», fatto e RPE, anche con le app
  vecchie. L'atleta con l'app vecchia vede il segnaposto invece del WOD (accettato).
- Nell'app nuova scheda, timer, PDF, TV e Storico della lezione leggono il workout vero.
