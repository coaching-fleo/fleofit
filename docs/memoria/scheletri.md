# Scheletri: la settimana tipo del coach

> Progetto: `docs/superpowers/specs/2026-12-16-scheletri-design.md` · piano:
> `docs/superpowers/plans/2026-12-16-scheletri.md` · migrazione:
> `supabase/schema/scheletri_2026-12-16.sql` (rollback `…_indietro.sql`) ·
> verifica: `tools/verifica-scheletri.sql`.

## Perché esiste (16/12/2026)

Parole del committente: PUSHFIT deve fare da **segretario** del coach, non **generare** allenamenti
al suo posto; con molti atleti creare e assegnare un workout alla volta non regge, serve andare
più veloci. Lo **scheletro** è una settimana tipo che il coach scrive una volta, con allenamenti
veri e completi (distanze, ripetute, ritmi). Poi la ripropone a una persona o a un gruppo per
1–12 settimane (proposta 4), vede il **mese** già riempito, lo corregge, e solo con **«Assegna»**
i workout arrivano agli atleti. Niente IA, niente scheletri pronti. Dopo il feedback il coach
cambia i workout degli atleti, non lo scheletro.

## Stato

⏳ **Trentunesima eccezione** (§0-bis di CLAUDE.md): scritta, **da applicare a mano**. Branch
`scheletri` (da `app` f3bc78e), non ancora unito. Tabella `scheletri` + riga `scheletri` di
`funzioni_app`, che parte su **`admin`** (la provano prima gli admin; con `registrazione_aperta`
non c'entra). Senza la tabella l'app nasconde tutto. Nel backup notturno (`db-backup.yml`).

## Dove sta ogni pezzo

| Pezzo | File |
|---|---|
| Formato, validazione, sedute vuote, righe di sostanza, deposito della bozza (`DEPOSITO_SCHELETRO`, chiave `pushfit_scheletro_in_modifica_<id>`) | `src/lib/scheletri.js` |
| Lettura e scrittura della tabella (crea, aggiorna, duplica, elimina, elenco) | `src/lib/scheletriDb.js` |
| Il mese della riproposta, limiti, bozza (`pushfit_bozza_scheletro_<id>`), avvisi, conto, `segno` | `src/lib/riproposta.js` |
| «Assegna»: crea i workout, riprende a metà, una notifica per atleta | `src/lib/assegnaRiproposta.js` (usa `creaWorkoutAssegnato` di `bozzaSettimana.js`) |
| Date dell'assegnazione, `primaPerAtleta` | `src/lib/dateAssegnazione.js` |
| Il segno `sections.scheletro` | `src/lib/segnoScheletro.js` |
| «Per tutto il gruppo»: trova e aggiorna le sorelle | `src/lib/sorelle.js`, `components/scheletri/FoglioPerChi.jsx` |
| Parte guidata: regole di apertura e chiave `pushfit_scheletro_guida_<uid>` | `src/lib/guidaScheletri.js`, `src/lib/guidaVista.js`, `components/scheletri/GuidaScheletri.jsx` |
| Pagine: lista, scheletro in modifica, riproponi | `src/pages/Scheletri.jsx`, `ScheletroModifica.jsx`, `Riproponi.jsx` |
| Pezzi grafici | `src/components/scheletri/` (`SettimanaScheletro`, `ScheletriUI`, `MeseRiproposta`, `RiproponiUI`) |
| Una sola seduta da un allenamento tipo | `sedutaDaAllenamentoTipo` in `src/lib/allenamentiTipo.js` |
| Ritocca del builder | tabella `RITOCCHI` e `modoRitocco` in `src/pages/CreateWorkout.jsx` |

Rotte, tutte dentro `SoloSeAccesa nome="scheletri"`: `/scheletri`, `/scheletri/nuovo` (la guida),
`/scheletri/:id` (modifica), `/scheletri/:id/riproponi`. **L'ordine conta**: `nuovo` e
`:id/riproponi` stanno PRIMA di `:id` sia in `App.jsx` sia in `MODELLI_ROTTE` di
`statisticheUso.js`. Voce «Scheletri» nella Libreria (dopo Modelli) e in `BarraAlta` sul desktop.

## Il segno `sections.scheletro`

Ogni workout creato da «Assegna» porta `sections.scheletro = { invio, giorno, seduta, gruppo }`.
Nessuna colonna nuova su `workouts`. Serve a riconoscere le **sorelle** (stesso invio, giorno e
seduta) e a tenere le copie **fuori dall'archivio del coach** (`fuoriDallArchivioCoach` in
`categorie.js`, che vale anche per «Collega TV»). Chi lo toglie e chi lo rimette:

- `copiaVoci` lo **toglie**: una copia fatta da un workout (duplica, ritocca, bozze) non è più
  della stessa famiglia;
- il builder, con **Sovrascrivi**, lo **rimette**: rilegge `sections` dal database subito prima di
  scrivere (non da uno stato in memoria, perché con la bozza ripristinata «Bozza trovata» non si
  passa dal caricamento) e usa `conSegno`; **Salva come nuovo** non lo porta;
- `aggiornaSorelle` lascia a ognuna il **suo** segno.

## Una notifica per atleta

`assegnaRiproposta` e, da questo lavoro, anche `assegnaSettimana` («Duplica settimana») e «Prepara
workout»: una sola push per atleta, sulla riga con la data più vecchia (`primaPerAtleta`), non una
per workout. Il testo è «Il coach ti ha appena assegnato: <primo titolo>» anche per 12 settimane
(scelta di prodotto). Per non perdere la push se la rete cade, la bozza tiene `primaRiga` (la riga
più vecchia per atleta) e `avvisati` (solo dopo una `invoke` senza errore): a fine giro si avvisa
chi ha `primaRiga` e non è in `avvisati`. Se i workout sono tutti fatti ma la push fallisce, la
bozza si cancella lo stesso: la push è best-effort, l'atleta i workout li vede.

## Assegna a metà, riprese

- Il gruppo si legge **al momento di «Assegna»**, non prima: conta chi c'è adesso, i cancellati
  (`deleted_at`) si saltano; gruppo sparito o vuoto = errore e nessun workout.
- `invio` (un id, `randomUUID` o `getRandomValues`) si salva nella bozza **prima** del primo workout:
  riprovare non crea doppioni. `fatte` tiene le coppie (atleta, voce) andate.
- Un workout creato la cui assegnazione fallisce si cancella (`creaWorkoutAssegnato`); se anche la
  cancellazione fallisce l'id va in `orfani` nella bozza e si toglie a inizio del giro dopo
  (`assegnaSettimana` lo dice solo in `errori`).
- Mentre «Assegna» gira il mese è fermo (non si modifica), altrimenti i salvataggi del deposito
  sovrascrivono le correzioni.
- Scheletro cancellato con una bozza buona: la pagina lo dice («Lo scheletro non c'è più: puoi
  ancora assegnare questa bozza.») e assegna lo stesso (la bozza è una copia).

## Le quattro modalità Ritocca del builder

`/create?bozza_settimana=`, `?bozza_workout=`, `?bozza_scheletro=<id|nuovo>&voce=<i>`,
`?riproposta=<id>&voce=<i>`; precedenza in quest'ordine. Le prime due c'erano già (Duplica
settimana, Prepara workout). Le due nuove usano lo stesso `salvaRitocco` + `deposito`; la tabella
`RITOCCHI` dice per ognuna il deposito, la chiave (le due vecchie `daLunedi`, le nuove `creata`) e
dove tornare quando dietro non c'è una pagina (`/scheletri/<id>`, `/scheletri/nuovo`,
`/scheletri/<id>/riproponi`). Trappole:

- **`creata` nuova** ogni volta che una bozza si crea o si rifà («Ricomincia», «Togli»): è con
  quella che il builder si accorge che la bozza è cambiata (`BOZZA_CAMBIATA`, testo diverso per
  modo) e non scrive sulla voce sbagliata. Mai un `oggi` stabile.
- Le voci di uno scheletro sono `data = 'g<giorno>-<n>'` (0 = lunedì): non si rinumerano mentre
  un builder può essere aperto, solo `senzaSeduta` le rifà (con `creata` nuova). Le voci del mese
  hanno `seduta` = massimo del giorno + 1: `togliVoce` **non** rinumera, per non spezzare le chiavi
  di `fatte`.
- La stessa voce si riconosce con `chiaveVoce` (data + seduta).
- Una seduta «Da completare» (`sedutaVuota` mai salvata) blocca «Salva» e «Assegna» con «Completa o
  togli le sedute vuote.»

## La parte guidata

«Il tuo primo scheletro»: quattro schermate (nome e discipline; giorni; la settimana; riepilogo con
«Assegna ora» / «Lo faccio dopo»), stato tutto nella bozza `'nuovo'` (riprende dal `passo`).

- **Quando si apre da sola** (`deveAprirsi`): staff (coach o admin), interruttore acceso, chiave
  `pushfit_scheletro_guida_<uid>` assente, nessuno scheletro, e **non** chi si è iscritto come
  centro (richiesta `pushfit_richiesta_staff_<uid>` di tipo `centro`, o titolare di un centro; il
  coach di un centro conta come coach). Vale anche per i coach già iscritti, al primo accesso dopo
  l'aggiornamento (decisione 10 del committente). Tabella assente o rete giù: non apre e **non
  segna**, riprova al prossimo avvio. Si segna vista **all'apertura**, non alla fine.
- **Aspetta la schermata «Collega il tuo orologio»**: se in quell'avvio c'è (nativo e orologio non
  visto) non parte, riprova al prossimo.
- **Si apre solo da `/`**, con `navigate('/scheletri/nuovo')` una volta sola (ref): un deep link
  non viene dirottato. Non si coordina con l'invito alle notifiche né con le medaglie.
- Si riapre quando si vuole da «Nuovo» in `/scheletri` (stessa rotta).
- 🔴 **Trappola del tasto indietro Android** (`indietroAndroid.js`): sceglie il primo bottone che
  sembra «chiudi». Una X **solo icona** (`lucide-x` senza testo) di «Togli» veniva presa prima di
  «Indietro» e cancellava una seduta. Ora sulla prima schermata c'è una X `aria-label="Chiudi"`
  (= salta), sulle altre `TastoIndietro` («Indietro»), mai le due insieme, e le X di «Togli» hanno
  un'etichetta propria. Stessa regola per il foglio «Resta» → il tasto del foglio deve dire
  esattamente «Annulla»/«Chiudi»/«Indietro»/«No».
- «Salta per ora»: segna vista, cancella la bozza, nessuna scrittura; se ci sono sedute scritte
  chiede prima («Lasciare la guida?», flag `deciso`).
- Sta nel chunk d'ingresso solo `guidaScheletri.js`; la guida è pigra. Avvio all'ultima misura
  **695,7 KB** (limite 700).

## «Solo per Marco» / «Per tutto il gruppo»

Dopo aver sovrascritto un workout che porta il segno, `FoglioPerChi` chiede se vale anche per le
sorelle. Regole:

- `trovaSorelle` legge i workout con lo stesso `invio`/`giorno`/`seduta` (meno il proprio) e poi, in
  una **seconda** lettura (il client della demo non annida), le `athlete_workouts`: una sorella con
  una assegnazione `completed` va in `fatte` e **non si tocca**; una senza nessuna assegnazione
  (orfana) si salta.
- **Le completate si ricontrollano**: `aggiornaSorelle` rilegge gli stati subito prima di scrivere
  (fra il foglio e il tocco qualcuno può aver finito). Se la rilettura fallisce **non scrive niente**
  e lancia.
- **Gli update a 0 righe sono errori** (`.update().select('id')`, `data` vuoto = errore): la RLS
  filtra senza dare errore. Un errore non ferma le altre; l'esito dice quante non si sono
  aggiornate («riprova dal loro workout»).
- **Il titolo generato resta per ognuna**: se il nome non l'ha scritto il coach (nome casuale dai
  blocchi o `generaTitolo`), ogni sorella tiene il suo con il codice nuovo (`nomeGenerato`); un nome
  scritto si copia a tutte. Nessuna `date` si scrive.
- Il workout del coach si salva **prima** della domanda: «Solo per <nome>» chiude, la X vale come
  «Solo per». Se l'aggiornamento del gruppo fallisce il messaggio dice che il suo è salvato e
  quelli del gruppo no.

## Provato nella demo il 16/12/2026

Gruppo di 10 atleti, «Corsa 6 giorni», 4 settimane dal 21 dicembre, un ritocco (ripetute 400 → 600 il 29/12),
«Assegna»: **280 workout a 10 persone** (28 a testa, un solo `invio`, tutti col segno) in **42 secondi** dalla lista
(il limite era 2 minuti). Esattamente **10 notifiche**, tutte dopo «Assegna», nessuna prima. «Per tutto il gruppo» con
una copia già fatta: aggiornati 8 workout, la copia fatta intatta, date invariate, nessuna notifica. Resoconto in
`.superpowers/sdd/2026-12-16-scheletri/task-11-demo.md`. Osservazioni: gli avvisi «ha già un workout» sono una riga per
persona e giorno (13 con 10 persone, lunghi) e nella griglia desktop stretta i titoli si troncano.

## Controlli finali

Vedi in fondo a questo file (numeri di test, build, lint del 16/12/2026).

## Rimandati (minori vagliati dalle revisioni, non bloccanti)

- `verifica-scheletri.sql`: mancano casi su update/delete di un altro coach e sull'admin che vede
  solo i suoi; i casi 7 e 8 saltano in silenzio se non c'è un admin/demo (aggiungere un `raise notice`).
- `modificato_at` non ha un trigger: lo scrive il client (`aggiornaScheletro`).
- `erroreScheletro` non pretende `giorni.length === 7` (lo fa il `check` del database).
- `aggiornaScheletro` su una riga sparita dà un `PGRST116` grezzo: la pagina potrebbe dirlo meglio.
- `meseDaScheletro` si fida di sections senza id: usare `conIdNuovi(senzaId(...))` sempre.
- `Riproponi`: `inviando` non si azzera in `try/finally` se `leggiBozza` lancia; manca un test del
  `replace` di «Torna agli scheletri».
- `riproposta.js` importa `categorie.js` (lucide) solo per `titoloVoce`.
- `assegnaRiproposta`: `salva()` dopo `avvisati` non controllato (rarissimo push doppio);
  `assegnaSettimana` lascia un orfano al riprovo (solo segnalato).
- Il testo della push per più settimane è quello del primo workout (prodotto da decidere).
- `ScheletroModifica`: scrittura da due schede/dispositivi (la pagina e il builder) può sovrascriversi;
  rinominare manda lo snapshot dei `giorni` della lista e può annullare un salvataggio di un altro
  dispositivo.
- `GuidaScheletri`: se `CollegaOrologio` non segna mai «visto» (nativo) la guida non si apre finché
  non si torna a `/` in un avvio senza quella schermata; «Lasciare la guida?» con sole sedute vuote.
- Test con attese a tempo in `BarraAlta` e Libreria («spento»); `CreaWorkoutBuilder` e
  `CalendarioMese` «volume parziale» vanno in timeout sotto carico (passano da soli).
- La sovrascrittura principale del builder ha ancora il punto cieco dei 0 righe della RLS (vecchio).
- Fra la rilettura delle completate e l'update delle sorelle resta una finestra di millisecondi.

## Controlli finali (16/12/2026)

- `npm test`: 515 file, **6688 test, 6680 passati**, 8 falliti, tutti in `CreaWorkoutBuilder.test.jsx` (timeout). Quel file
  fallisce anche da solo e anche sul checkout principale senza Scheletri (14 falliti su `app`, 10 qui con 30 s di
  timeout): è la macchina sotto carico (media di carico 14–27), non il codice nuovo. Nella sessione dei task passava 97/97.
- `npm run build`: passa (`sorvegliaAvvio` e `sorveglia-demo` non hanno protestato). L'ultima misura dell'avvio, del
  Task 9, era **695,7 KB** (limite 700): margine di 4 KB, il prossimo pezzo nel chunk d'ingresso può sforare.
- `eslint` sui file cambiati dal branch: `CreateWorkout.jsx` 22 problemi (come su f3bc78e), nessun problema nuovo tranne
  uno in `segnoScheletro.js`: `_tolto` inutilizzato in `senzaSegno` (da sistemare con un commento `eslint-disable` o
  togliendo la chiave in altro modo).
