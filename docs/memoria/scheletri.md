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

## Un nome solo: «Modelli» (18/12/2026)

Decisione del committente: «modello», «allenamento tipo» e «scheletro» erano tre nomi per cose
simili, e confondevano. Ora c'è **una** voce in Libreria, **Modelli**, con tre schede:

| Scheda | Cosa contiene | Bottone che salva |
|---|---|---|
| **Sezioni** | un blocco Hyrox, una fase Corsa, un gruppo Gym (`modelli_blocco`, `tipo` blocco) | «Salva blocco» / «Salva fase» / «Salva gruppo» (`salvaSezione` di `modelliBlocco.js`) |
| **Allenamenti** | un workout intero (`modelli_blocco`, `tipo` allenamento) | «Salva allenamento» |
| **Settimane** | gli scheletri (`scheletri`), solo con l'interruttore `scheletri` acceso | «Nuovo» apre la guida (`/scheletri/nuovo`) |

- Nell'interfaccia «scheletro» diventa **settimana**, «allenamento tipo» diventa **allenamento**.
  «Parti» è stato scartato dal committente, «Salvati» pure: resta «Modelli».
- **Solo testi e una scheda**: tabelle, rotte (`/scheletri/:id`, `/riproponi/:id`, `?bozza_scheletro=`),
  chiavi del dispositivo e nomi nel codice restano «scheletro» apposta.
- `/scheletri` rimanda a `/modelli?tipo=settimana` (`ROTTA_SETTIMANE` di `scheletri.js`); la lista è
  `ListaSettimane` di `Scheletri.jsx`, montata dentro `Modelli.jsx`. Libreria e `BarraAlta` non
  hanno più la voce «Scheletri»; la riga Modelli dice «Sezioni, allenamenti e settimane».
- Nel builder di una seduta della settimana la **navbar è nascosta** (`html.senza-navbar`, `Navbar.jsx`):
  copriva «Salva workout». La barra delle azioni resta ancorata in fondo.
- Nei fogli di salvataggio il bottone giallo dice solo **«Salva»**: «Salva come allenamento tipo» usciva dal bottone.
- Piano: `docs/superpowers/plans/2026-12-18-nomi-modelli.md`.
- 🔁 **Lo stesso giorno, l'entrata** (richiesta del committente: «troppo caotica»): `/modelli` mostra solo
  **tre card grandi** come le categorie di Crea workout (`CardCategoria`), nell'ordine Allenamenti · Settimane ·
  Sezioni, ognuna con una riga che dice cos'è. Dentro: **ricerca per nome** (`CampoRicerca`, `cercaNome.js`) e
  **pillole** per categoria (`FiltriCorsia` dell'Archivio, con «Corsa» al posto di «Running»; «Tutti» conta le
  cose, non le pillole: una settimana mista sta in più pillole). Sezioni e Allenamenti leggono tutte le categorie
  in una volta (`elencoModelli(null, …)`); «Nuovo» con «Tutti» chiede la categoria in un foglio.

## Review UX di Modelli e della settimana (21/12/2026)

Con i principi UX (`/ux-principles`), su Modelli e sulla creazione della settimana:

- **Eliminare non chiede più «Sei sicuro?»** (principio 19, regola del §8 di CLAUDE.md): allenamenti,
  sezioni e settimane spariscono subito e l'avviso offre «Annulla» («Allenamento eliminato», «Blocco
  eliminato», «Fase eliminata», «Gruppo eliminato», «Settimana eliminata»). La cancellazione vera parte
  con `onScade` di `mostraAvviso`, cioè quando l'avviso se ne va: «Annulla» non tocca il database.
  Un errore rimette la sola card al suo posto (`rimettiInLista`).
- **Card d'attesa** mentre la lista si legge (`SagomeCard` di `ModelliUI.jsx`, principi 29 e 30): alte
  come le card vere, compaiono dopo 300 ms (una lettura veloce non fa lampeggiare niente). Anche la
  settimana in modifica non è più uno schermo nero mentre si apre (`SettimanaInAttesa` di `ScheletroModifica.jsx`).
- **«Duplica»** dice «Creata «<nome> (copia)»»: la copia va in ordine di nome, spesso fuori schermo (principio 36).
- **«Lo faccio dopo»** della guida porta a Modelli → Settimane con «Settimana salvata», non più in Home,
  dove la settimana appena scritta spariva.
- L'attesa si vede **sul bottone toccato**: «Salva e assegna» si contrae (`attesa` di `CtaPrimaria`),
  «Salva» e i bottoni della guida dicono «Salvo…».
- Testi al femminile per la settimana («Non sono riuscito a duplicarla / rinominarla / eliminarla»).

Poi, lo stesso giorno, la schermata **«Assegna»** (`Riproponi.jsx`, `RiproponiUI.jsx`):

- **«Togli»** (menu ⋯ di una seduta del mese) toglie subito con «Seduta tolta · Annulla»; **«Sposta»**
  (menu o trascinamento) dice «Spostata a <giorno>» con «Annulla»: il giorno nuovo è spesso fuori vista.
  Con «Assegna» in corso «Annulla» non fa niente (il mese è fermo).
- **«Annulla» in fondo al mese è diventato «Scarta la bozza»**, senza «Annullare la riproposta?»: scarta,
  esce, e l'avviso «Bozza scartata, agli atleti non arriva niente» offre «Annulla», che rimette la bozza e
  riapre il mese (`state.mese`). Due «Annulla» uno sopra l'altro (bottone e avviso) non si capivano.
- **La conferma «Assegnati N workout» si vede dall'inizio** (24/12/2026): prende il posto del mese senza
  cambiare rotta, quindi `ScrollInCima` di `App.jsx` non parte e chi assegnava dal fondo la trovava per metà
  sotto la testata. `Riproponi.jsx` torna in cima quando la vista diventa `esito`.
- **«Assegna» resta in vista** sopra la tab bar (`barra-assegna`, sticky come «Avanti» di «Per chi»): con
  12 settimane era in fondo a una pagina lunghissima. «Scarta la bozza» sta sotto, fuori dalla barra.
- **Avanzamento** mentre assegna (`Avanzamento`, principio 32): barra e «120 di 280 workout», dopo un
  secondo. Legge `fatte` dalla bozza sul dispositivo ogni 400 ms (il giro la salva dopo ogni workout),
  quindi funziona anche tornando sulla pagina a giro partito. Totale = persone × sedute.
- In «Per chi» un **gruppo vuoto non si sceglie** («Nessuno nel gruppo», spento): prima lo si scopriva solo
  in fondo al mese, con «Assegna» spento. Il controllo in fondo resta, per un gruppo svuotato nel frattempo.
- «Carico la settimana…» compare solo dopo 300 ms (`TestoInAttesa`).

Terzo giro, il **builder della seduta** (`CreateWorkout`, Ritocca `bozza_scheletro` e `riproposta`, `ritoccoSeduta`):
- Il bottone dice **«Salva seduta»** (non «Salva workout»: qui non nasce nessun workout). Il tutorial
  (`capitolo2.js`, tappe `c-lunedi`, `c-mercoledi`, `c-venerdi`) nomina il bottone nuovo; `b-allenamento`
  resta su «Salva workout», che è il builder normale.
- Salvando, l'avviso **«Seduta salvata nella settimana»** / **«Seduta aggiornata nel mese»**: tornati alla
  settimana la seduta è una fra tante, e niente diceva che il salvataggio era andato.
- La freccia si chiama **«Torna alla settimana»** / **«Torna al mese»** (`etichettaIndietro` di `TestataCrea`):
  prima diceva «Torna al passo 1», che qui non esiste.
- Una **seduta aggiunta e lasciata vuota si toglie da sola** uscendo senza scriverci niente (`togliSedutaVuota`):
  prima restava «Da completare» e bloccava «Salva» e «Assegna». Solo se la voce era da completare
  all'apertura (`sedutaDaCompletare`) e la bozza è ancora quella aperta. Vale anche per «Esci senza
  salvare»: la seduta era vuota, e le modifiche buttate non contano.
- La riga sotto la testata dice il giorno («Stai scrivendo la seduta di domenica»), e il titolo di una
  seduta senza nome è «Seduta di domenica», non «Allenamento libero» (la data `g6-0` non è una data).

Quarto giro, la **schermata della settimana** (`ScheletroModifica.jsx`, `SettimanaScheletro.jsx`):
- **Uscire con modifiche non chiede più «Uscire senza salvare?»**: la bozza si scarta subito e l'avviso
  «Modifiche scartate» offre «Annulla», che la rimette sul dispositivo e riapre `/scheletri/<id>`.
- «Salva» (non «Salva e assegna», che porta già altrove) dice **«Settimana salvata»** tornando alla lista.
- «Salva» con una seduta «Da completare» **porta quella seduta sotto gli occhi** (scrollIntoView su
  `[data-guida="seduta-vuota"]`) oltre al messaggio: poteva stare a domenica, fuori schermo.
- «Aggiungi seduta» spento **dice perché**: «Al massimo 3 sedute in un giorno.» o «Hai già 15 sedute: è il
  massimo per una settimana.».
- Il foglio «Da una settimana salvata» mostra due sagome (`SagomeCard`) mentre carica, non «Carico…».

## Stato

✅ **Trentaduesima eccezione** (§0-bis di CLAUDE.md; era la trentunesima, rinumerata all'unione perché
`regole_coach` l'aveva presa prima). ✅ **C'è nel database** al controllo del 18/12/2026 (6 colonne, RLS
attiva, policy «scheletri del coach», indice, interruttore su `admin`, 0 righe): rilanciare la migrazione
dà `42P07 relation "scheletri" already exists` e, essendo fra `begin`/`commit`, non tocca niente.
✅ `tools/verifica-scheletri.sql` **passata** il 18/12/2026 nel SQL editor di produzione (risposta del committente: «success»).
Branch `scheletri` unito ad `app` il 18/12/2026. Tabella `scheletri` + riga `scheletri` di
`funzioni_app`, che parte su **`admin`** (la provano prima gli admin; con `registrazione_aperta`
non c'entra). Senza la tabella l'app nasconde tutto. Nel backup notturno (`db-backup.yml`).

## Dove sta ogni pezzo

| Pezzo | File |
|---|---|
| Formato, validazione, sedute vuote, righe di sostanza, deposito della bozza (`DEPOSITO_SCHELETRO`, chiave `pushfit_scheletro_in_modifica_<id>`) | `src/lib/scheletri.js` |
| Lettura e scrittura della tabella (crea, aggiorna, rinomina, duplica, elimina, elenco) | `src/lib/scheletriDb.js` |
| Il mese della riproposta, limiti, bozza (`pushfit_bozza_scheletro_<id>`), avvisi, conto, `segno` | `src/lib/riproposta.js` |
| «Assegna»: crea i workout, riprende a metà, una notifica per atleta, un giro alla volta (`assegnazioneInCorso`) | `src/lib/assegnaRiproposta.js` (usa `creaWorkoutAssegnato` di `bozzaSettimana.js`) |
| Date dell'assegnazione, `primaPerAtleta` (condiviso con «Duplica settimana», `duplica-settimana.md`) | `src/lib/dateAssegnazione.js` |
| Il segno `sections.scheletro`, e `senzaCopie` (il filtro sul server) | `src/lib/segnoScheletro.js` |
| «Per tutto il gruppo»: trova e aggiorna le sorelle | `src/lib/sorelle.js`, `components/scheletri/FoglioPerChi.jsx` |
| Parte guidata: regole di apertura e chiave `pushfit_scheletro_guida_<uid>` | `src/lib/guidaScheletri.js`, `src/lib/guidaVista.js`, `components/scheletri/GuidaScheletri.jsx` |
| Pagine: lista, scheletro in modifica, riproponi | `src/pages/Scheletri.jsx`, `ScheletroModifica.jsx`, `Riproponi.jsx` |
| Pezzi grafici | `src/components/scheletri/` (`SettimanaScheletro`, `ScheletriUI`, `MeseRiproposta`, `RiproponiUI`) |
| Una sola seduta da un allenamento tipo | `sedutaDaAllenamentoTipo` in `src/lib/allenamentiTipo.js` |
| Una sola seduta da un workout dell'archivio («Dall'archivio») | `sedutaDaWorkout` in `src/lib/allenamentiTipo.js`, la lettura in `src/lib/sceltaArchivio.js` |
| Ritocca del builder | tabella `RITOCCHI` e `modoRitocco` in `src/pages/CreateWorkout.jsx` |

Rotte, tutte dentro `SoloSeAccesa nome="scheletri"`: `/scheletri`, `/scheletri/nuovo` (la guida),
`/scheletri/:id` (modifica), `/scheletri/:id/riproponi`. **L'ordine conta**: `nuovo` e
`:id/riproponi` stanno PRIMA di `:id` sia in `App.jsx` sia in `MODELLI_ROTTE` di
`statisticheUso.js`. Voce «Scheletri» nella Libreria (dopo Modelli) e in `BarraAlta` sul desktop.

## Il segno `sections.scheletro`

Ogni workout creato da «Assegna» porta `sections.scheletro = { invio, giorno, seduta, gruppo }`.
Nessuna colonna nuova su `workouts`. Serve a riconoscere le **sorelle** (stesso invio, giorno e
seduta) e a tenere le copie **fuori dall'archivio del coach** (`fuoriDallArchivioCoach` in
`categorie.js`, che vale anche per «Collega TV»).

🔴 **Il filtro va anche sul server** (17/12/2026): l'archivio legge i workout senza limite, cioè
fino alle 1000 righe di PostgREST, e «Collega TV» con `.limit(100)`. Filtrate solo sul telefono, le
280 copie di un invio occupavano le righe e i workout normali sparivano. Ora le due letture passano
da `senzaCopie` (`.is('sections->scheletro->>invio', null)`: NULL se manca `sections`, manca la
chiave, il segno è `null` o non ha `invio`, le stesse righe per cui `segnoDi` torna null; con `->`
al posto di `->>` un `"scheletro": null` sarebbe un jsonb `null`, non un NULL, e la riga si
perderebbe). `fuoriDallArchivioCoach` resta sul telefono come riserva. Il client della demo capisce
`.is()` lungo un percorso jsonb come `eq`/`neq`. Chi aggiunge un'altra lista del coach con un tetto
che usa `fuoriDallArchivioCoach` deve usare anche `senzaCopie`.

⚠️ **Il filtro non dipende dall'interruttore**: una copia col segno resta fuori dall'archivio del
coach anche con `scheletri` spento o dopo il rollback (`…_indietro.sql` toglie la tabella, non i
segni sui workout). L'atleta le vede sempre: sono workout suoi.

🔴 **Prima di accendere `tutti`: un `app:main`.** Serve per tre motivi: il backup notturno salva
`scheletri` solo dopo; il sito (archivio del coach) filtra le copie solo col codice nuovo; i builder
vecchi di `main` (sito) **perdono il segno** quando modificano una copia, che allora torna
nell'archivio e non è più una sorella.

Chi lo toglie e chi lo rimette:

- `copiaVoci` lo **toglie**, ma vale solo per «Duplica settimana»: una copia della settimana non è
  più della stessa famiglia. Il «Duplica» del builder non lo porta per un'altra via: `performSave`
  ricostruisce `sections` da capo, e il segno lo rimette solo Sovrascrivi (sotto);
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
- 🔴 **Un giro alla volta per scheletro** (17/12/2026): 280 workout sono una quarantina di secondi, e il
  coach può uscire (tasto indietro, barra in basso) e tornare con «Continua la bozza». Il ref della
  pagina contro il doppio tocco non basta (la pagina nuova ne ha uno nuovo): il lucchetto sta nel
  modulo, `Map<scheletroId, Promise>` in `assegnaRiproposta.js`. Una seconda chiamata mentre la prima
  lavora torna **la stessa promessa**, senza scrivere niente. `assegnazioneInCorso(id)` la dà a
  `Riproponi`, che montandosi va dritta al mese con «Assegno…», il mese fermo, e poi mostra l'esito
  di quel giro (`totale` nel risultato: le coppie assegnate in tutti i giri della bozza). Vale per
  una sola app aperta: due telefoni restano due giri (li separa solo `fatte` della bozza, che è del
  dispositivo).
- Rinominare dalla lista scrive **solo il nome** (`rinominaScheletro`, valida solo il nome): i `giorni`
  della lista sono quelli letti all'apertura e riscriverli annullava un salvataggio fatto intanto da un
  altro dispositivo.
- Gli avvisi «ha già un workout» sono **una riga per giorno** («Lun 21 dic: Andrea Conti, Alessio Galli
  e altri 6 hanno già un workout, si aggiunge.»), al massimo cinque e poi «Mostra tutti (N)»
  (`avvisiOccupati`, `avvisiVisibili`, `AvvisiOccupati` in `RiproponiUI`). Nella griglia del desktop il
  titolo troncato di una seduta è intero nel `title`.
- Scheletro cancellato con una bozza buona: la pagina lo dice («Lo scheletro non c'è più: puoi
  ancora assegnare questa bozza.») e assegna lo stesso (la bozza è una copia).

## Assegnare dai Modelli e il mese stile Runna (18/12/2026)

Richieste del committente, nell'ordine in cui sono arrivate:

- **Partire da una settimana salvata**: bottone «Parti da una settimana salvata» **sopra** la
  settimana (guida, passo 3, e `ScheletroModifica`), foglio `FoglioSettimanaSalvata`. Prima stava nel
  foglio «Aggiungi seduta» di un giorno: rifiutato («non posso cliccare su lunedì e da una settimana
  salvata, non ha senso»). Con sedute già messe chiede «Sostituire la settimana?». Nella guida, se la
  settimana ha più giorni di quelli scelti, avvisa prima: «Ci sono giorni in più» → «Carica lo stesso»
  (`conSettimanaCopiata` di `scheletri.js`).
- **La guida riparte dall'alto** a ogni passo: «Avanti» dal fondo della settimana apriva il riepilogo
  già in fondo.
- **«Assegna» da una settimana e da un allenamento salvato**, con **«Salva» sempre accanto** (il
  committente: «Devo anche poterlo modificare»). Senza modifiche il bottone giallo è «Assegna», con
  modifiche «Salva e assegna». Settimana → la schermata «Assegna» (`/scheletri/<id>/riproponi`);
  allenamento → `/create?da_tipo=<id>&assegna=1`, il builder dice «Salva e assegna» e dopo il
  salvataggio `/workout/<id>?assegna=1` apre da solo il foglio «Assegna Workout» (`WorkoutDetail`,
  ref `apriAssegnaRef`; nessun test di unità, provato nel browser). Barre ancorate sopra la navbar.
- **La schermata si chiama «Assegna»** (non più «Riproponi»: «non ha senso»), anche nel menu.
  Freccia indietro a sinistra (da «Da quando» torna a «Per chi»), «Avanti» fisso in fondo con
  «Per <nome>» sopra: con mille atleti non si scorre fino in fondo.
- **Il mese** (`MeseRiproposta`), sulle reference di Runna mandate dal committente:
  - telefono: settimane **una sotto l'altra**, mai di lato («scrollare a destra e a sinistra non è
    bello, non è funzionale»); scheda per settimana con date, «SETT. N», «Totale» (solo se c'è una
    durata stimata); giorni in righe, sedute come card tinte del colore della categoria, «+» a destra,
    «Riposo» nei giorni vuoti;
  - PC: griglia con la prima colonna stretta («Sett. 1», date, totale), card più grandi con il titolo
    su due righe, pagina fino a 1400px; le sedute **si trascinano** fra i giorni (dal 18/12/2026 col
    puntatore, `creaPresa`, non più col drag nativo HTML: `scheda-atleta.md`, «9-modalita-programmazione»);
  - telefono e PC: «⋯» → «Sposta in un altro giorno» (`FoglioSpostaSeduta`). Non si sposta su un
    giorno pieno (3 sedute) né una seduta già assegnata da un «Assegna» andato a metà (`voceFatta`):
    verrebbe assegnata due volte (`spostaVoce` di `riproposta.js`).
- **«Ha già un workout» si vede**: il committente voleva poterlo guardare. La lettura prende anche
  `workout_id, workouts(title, sections)`; `avvisiOccupatiDettagli` dà un avviso per giorno con le
  righe. In cima: un giorno solo → la sua riga; più giorni → una riga sola «N giorni hanno già dei
  workout · Vedi» che si apre. Nel mese ogni giorno occupato ha l'etichetta arancione **«Già in
  calendario ›»** (il pallino da solo «non è intuitivo»). Tutti aprono `FoglioGiornoOccupato`: chi, quale
  workout, colore della categoria; un tocco apre il workout. Contati anche i giorni senza sedute
  (lì il testo non dice «si aggiunge»): prima il riassunto diceva «3 giorni» e le etichette erano 5.
- ⚠️ Tornando dal workout aperto dal foglio si riapre il mese solo se la pagina non è la prima della
  cronologia (`ricordaMese`, come `apriVoce`): aprendo l'indirizzo a mano esce «Continua la bozza».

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

## «Aggiungi seduta»: categoria, allenamento tipo, archivio (17/12/2026)

Richiesta del committente provando la guida: riempiendo un giorno vuole poter **scegliere un workout già
creato**, non solo crearne uno nuovo, e «dall'archivio». Il foglio `FoglioCategoriaSeduta` (`ScheletriUI.jsx`)
è **uno solo** per la guida, la settimana in modifica e il mese della riproposta, e dal 17/12/2026 **fa da sé
la seduta** e la consegna con `onSeduta(seduta)` (categoria → `sedutaVuota`, allenamento tipo →
`sedutaDaAllenamentoTipo`, archivio → `sedutaDaWorkout`); chi lo apre passa solo il suo `aggiungi`, che tiene
i limiti (3 al giorno, 15 a settimana; oltre, «Aggiungi seduta» è spento). Una seduta null chiude il foglio
senza aggiungere. «Dall'archivio» segue le regole dell'archivio del coach (`leggiArchivioCoach`:
`senzaCopie` sul server, `fuoriDallArchivioCoach` sul telefono, quindi niente gare, allenamenti liberi e
Custom), più le prove della challenge (`sections.challenge`: copiate, ogni workout assegnato diventerebbe una
prova), dal più recente, **a pagine da 50** con «Mostra altri», ricerca **nel titolo sul server** (`ilike`, i
`%`/`_` del coach valgono per sé). La seduta: il nome senza il codice (`separaCodice`), `coach_notes`,
`sections` con id nuovi e **senza il segno**; un Hyrox del formato vecchio diventa a blocchi. Il campo di
ricerca non prende il fuoco da solo (la tastiera copriva la lista). Il client della demo ora rispetta
l'inizio di `.range()` (prima ripartiva sempre dalla prima riga) e legge `like`/`ilike` come LIKE, non come
espressione regolare (`src/__tests__/demoRange.test.js`).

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
- Sta nel chunk d'ingresso solo `guidaVista.js` (letto da `App.jsx`); `guidaScheletri.js` e la guida sono pigri. Avvio all'ultima misura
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
`.superpowers/sdd/2026-12-16-scheletri/task-11-demo.md`. Osservazioni: gli avvisi «ha già un workout» erano una riga per
persona e giorno (13 con 10 persone, lunghi) e nella griglia desktop stretta i titoli si troncano: tutti e due sistemati
il 17/12/2026 (una riga per giorno, il titolo intero nel `title`).

## Controlli finali

Vedi in fondo a questo file (numeri di test, build, lint del 16/12/2026).

## Rimandati (minori vagliati dalle revisioni, non bloccanti)

- `verifica-scheletri.sql`: mancano casi su update/delete di un altro coach e sull'admin che vede
  solo i suoi; i casi 7 e 8 saltano in silenzio se non c'è un admin/demo (aggiungere un `raise notice`).
- `modificato_at` non ha un trigger: lo scrive il client (`aggiornaScheletro`).
- `erroreScheletro` non pretende `giorni.length === 7` (lo fa il `check` del database).
- `aggiornaScheletro` su una riga sparita dà un `PGRST116` grezzo: la pagina potrebbe dirlo meglio.
- `Riproponi`: `inviando` non si azzera in `try/finally` se `leggiBozza` lancia; manca un test del
  `replace` di «Torna agli scheletri».
- `riproposta.js` importa `categorie.js` (lucide) solo per `titoloVoce`.
- `assegnaRiproposta`: `salva()` dopo `avvisati` non controllato (rarissimo push doppio);
  `assegnaSettimana` lascia un orfano al riprovo (solo segnalato).
- Il testo della push per più settimane è quello del primo workout (prodotto da decidere).
- `ScheletroModifica`: scrittura da due schede/dispositivi (la pagina e il builder) può sovrascriversi.
- **Calendario del coach**: il mese mostra una voce per ogni copia (un invio a 10 persone = 10 voci uguali
  nello stesso giorno), e la sua lettura dei workout non ha `range`, quindi si ferma alle 1000 righe di
  PostgREST. Da raggruppare per `invio`/giorno/seduta (BACKLOG, voce degli Scheletri).
- `nomiGiaUsati` (`nomeCasuale.js`) legge i titoli di tutti i workout senza `range`: oltre le 1000 righe
  (con le copie ci si arriva prima) i nomi più vecchi non contano e un nome casuale si può ripetere. Solo
  un fastidio: il salvataggio non si ferma.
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
- `eslint` sui file cambiati dal branch: `CreateWorkout.jsx` 22 problemi (come su f3bc78e), nessun problema nuovo.

**Desktop e card (18/12/2026).** Sul desktop Modelli non ha l'entrata con le tre card: a sinistra «Modelli», i tre
tipi come menu con quanti sono, sotto ricerca e categorie; a destra la griglia del tipo scelto con «Nuovo …» in testa
(proposta A delle tre in `tools/proposte-modelli/desktop.html`, scelta del committente; lo stesso schema dell'Archivio).
Si apre sugli Allenamenti; il tipo si cambia con `replace`. Le pillole delle settimane le calcola `ListaSettimane` e le
passa su con `suCorsie`. Le card di Archivio e Modelli sono le stesse sul telefono e sul desktop, dove sono
`compatta` (misure in `src/lib/misureCard.js`): l'Archivio desktop aveva una sua scheda, ed è rimasta indietro
quando quella del telefono è cambiata. Nell'Archivio i cinque tipi di blocco ci sono sempre, quelli assenti spenti.

## Interruttore a `tutti` (19/12/2026)

Il committente ha eseguito a mano `update funzioni_app set stato = 'tutti' where nome = 'scheletri';`:
le Settimane sono aperte a tutti i coach. Scoperto provando l'iscrizione come coach: su `admin` un
coach nuovo non vedeva né le Settimane né la guida. Da qui l'apertura automatica di «Il tuo primo
scheletro» vale per tutti i coach senza scheletri; il tutorial del coach la sostituirà
(`docs/superpowers/specs/2026-12-19-tutorial-coach-design.md`, capitolo 2).

**Aggiornamento (19/12/2026).** La guida «Il tuo primo scheletro» **non si apre più da sola**: la sostituisce il capitolo 2 del tutorial del coach (`docs/memoria/tutorial.md`), di cui è il cuore della tappa C. «Nuovo» in Settimane la apre ancora, senza tutorial.

### Il riepilogo della guida, una riga per giorno (21/12/2026)

Il passo 4 di `GuidaScheletri` («Ecco la tua settimana») mostrava la settimana con le schede del passo 3
(`SettimanaScheletro`): sul telefono i sette giorni non stavano in uno schermo, e nel tutorial il fumetto
copriva venerdì e sabato senza che la pagina potesse scorrere. Ora usa `SettimanaCompatta`, nello stesso file:
una riga per giorno (sigla, pallino del colore della categoria, nome della seduta, «Riposo», «Da completare»).
Il passo 3 e `ScheletroModifica` restano a schede. Test: `GuidaScheletri.test.jsx`, «il riepilogo è una riga per giorno».

## Assegnare a un team (22/12/2026)

«Per chi» ha una sezione **Team** sotto i Gruppi, con l'interruttore `team` acceso. Riceve solo chi ha
accettato e segue ancora il coach: `teamDaScegliere` per il conto, `idDelTeam` di `assegnaRiproposta.js`
(che usa `dentroDelTeam`) al momento di «Assegna». Un team dove nessuno ha accettato non si sceglie; uno
archiviato o eliminato dopo la bozza dà un errore e nessun workout. Team non letti = «Team non caricato:
riprova» e «Assegna» spento, ma i gruppi restano.
Il segno porta `team: true` **oltre** a `gruppo: true`: `gruppo` vuol dire «ha delle sorelle», e chi lo
legge (`sorelle.js`, «A chi vale la modifica?») non cambia; `team` cambia solo la parola («Per tutto il team»).
«Gruppo o team» si chiede con `eInsieme` di `riproposta.js`, mai con `tipo === 'gruppo'`.
