# PUSHFIT CHALLENGE — progetto

> Scritto il 14/12/2026, dal brainstorming con il committente. Strada scelta: **1** (la challenge è un
> allenamento Hyrox vero, i risultati stanno in una tabella loro).

## Perché
Chi usa l'app prova una challenge fissa, sempre uguale, e finisce in una classifica che vedono tutti.
Serve a far provare l'app e a dare a tutti un tempo con cui confrontarsi, anche con gli **ospiti
ufficiali**. Il tempo deve essere **valido senza che nessuno lo approvi**: lo prende il timer dell'app.
Lo staff guarda solo i tempi sospetti.

## Il workout (fisso)
In ordine, una volta sola:

| Stazione | Uomini | Donne |
|---|---|---|
| SkiErg | 500 m | 500 m |
| Lunges (affondi) | 50, **20 kg** | 50, **10 kg** |
| RowErg | 500 m | 500 m |
| Wall Balls | 50, **6 kg** | 50, **4 kg** |

## Obiettivi
1. **Logo** «PUSHFIT CHALLENGE»: il logo originale di `src/assets/marchio/` (`pushfit-logo.png`, PUSH
   bianco + FIT giallo), sotto la parola **CHALLENGE in bianco**, sul fondo dell'icona dell'app
   (`#0B0B0B`). Generato da noi, in due versioni: il marchio su fondo (immagine quadrata e larga, per
   condivisioni e TV) e il marchio trasparente da mettere sopra le schermate.
2. **Sezione Challenge** nell'app: il logo, la **classifica**, il bottone «Fai la challenge».
3. **Classifica** visibile a **tutti quelli che hanno l'app** (coach e atleti, anche quelli senza
   coach). Due schede: **Uomini** e **Donne**. Gli **ospiti ufficiali** hanno una lista loro in cima
   e compaiono **anche** nella classifica globale del loro sesso, con il segno «Ospite».
4. **Timer in modo «challenge»** sul telefono e sul telecomando della TV.
5. **Schermate TV**: locandina prima del via, cronometro durante, **schermata finale** in stile
   Hyrox con il tempo e «PUSHFIT CHALLENGE» **molto grandi**.
6. **All'orologio**: la challenge è un allenamento nel calendario della persona, quindi arriva al
   Garmin da sola come ogni Hyrox. Pensato per altri orologi.
7. **Tempo sospetto**: sotto i **5:00** il tempo entra lo stesso, ma lo staff riceve una notifica.

## Non obiettivi (per ora)
- Una pagina pubblica sul sito senza accesso.
- Una soglia massima (decisione del committente: **nessuna**).
- Approvazione dei tempi da parte dello staff: il tempo è **confermato in automatico**.
- Il tempo dell'orologio in classifica.
- Contare le ripetizioni in automatico (microfono, sensori).

## Anti-obiettivi (sarebbe un fallimento anche se funziona)
- Una classifica dove un tempo inventato si mette in cima senza che lo staff lo sappia.
- Una persona che perde secondi perché non riesce a fermare il timer da sola.
- Pesi sbagliati per il sesso scelto.
- Toccare la Corsa o gli Hyrox normali già sull'orologio, o la TV degli allenamenti normali.

## Decisioni del committente
- **Il tempo valido è quello del timer dell'app** (strada A). Il tempo dell'orologio, quando arriva,
  si conserva solo come **confronto per lo staff**.
- **Confermato in automatico**.
- **Soglia**: un tempo **sotto i 5:00** (uguale per uomini e donne) manda una notifica allo staff.
  Nessuna soglia massima. È provvisoria: il committente la cambierà dopo aver provato la challenge,
  quindi deve stare nel database e cambiare **senza aggiornare l'app**.
- La challenge viene **salvata come workout e assegnata nella scheda della persona**, così arriva
  all'orologio in automatico.
- Tutto va pensato per **altri orologi oltre al Garmin** (oggi c'è anche l'Apple Watch, in arrivo).
- **Secondi persi quando la si fa da soli**: nell'ultima stazione **tutto lo schermo è STOP**, e così
  anche i tasti del volume (soluzione 1, scelta insieme alla strada A).
- «Aerox» del messaggio iniziale è letto come **stile Hyrox**.

## Approcci considerati
1. **Allenamento Hyrox vero + tabella dei risultati** — ✅ **scelto**. Arriva all'orologio con quello
   che c'è già, i dati della classifica sono chiari e veloci da leggere. Costo: una migrazione.
2. **Risultati nella nota dell'allenamento** (come `[RPE: n/10]`), senza tabelle. Scartato: per una
   classifica pubblica serve comunque una funzione nel database (un atleta non legge gli allenamenti
   degli altri), quindi la migrazione resta; sesso e ospite starebbero in un testo, la classifica
   sarebbe lenta e fragile.
3. **Challenge come schermata a parte, senza workout.** Scartato: non arriverebbe all'orologio.

## Come funziona

### Fare la challenge
1. Sezione Challenge → «Fai la challenge».
2. Prima volta: «Uomo o Donna?» (si ricorda per le volte dopo, cambiabile). Mostra i pesi giusti.
   Avviso: «Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica» (vedi Privacy).
3. L'app crea il workout (Hyrox, titolo «PUSHFIT CHALLENGE» + codice come ogni titolo, i pesi del
   sesso scelto) e lo assegna **alla persona, per oggi**, poi apre la sua scheda. Da lì: timer sul
   telefono o «Trasmetti in TV» come sempre. Arriva all'orologio come ogni Hyrox.
4. Chi vuole farla un altro giorno la trova nel calendario; il risultato vale il giorno in cui è fatta.

### Il timer «challenge»
- Un **cronometro che sale** dal via (dopo la preparazione), con **una stazione per volta** e
  «Avanti» per passare alla successiva: restano i **parziali** di ogni stazione.
- Nell'**ultima stazione** (Wall Balls) **tutto lo schermo è STOP**, e così i tasti del volume. Il
  tocco che ferma deve essere difficile da dare per sbaglio prima (la decisione di come è del builder:
  per esempio attivo solo dopo qualche secondo dall'inizio della stazione).
- Allo STOP il tempo si salva subito (con la coda offline se manca la rete) e compare la schermata
  finale. Il tempo è **quello del timer**, al decimo di secondo o al secondo (vedi «Al builder»).
- Niente pause: la challenge non si mette in pausa. Si può **annullare** (nessun tempo salvato).

### TV e telecomando
- **Locandina** (prima del via): il logo PUSHFIT CHALLENGE grande, le quattro stazioni con i pesi
  del sesso della persona, «Avvia dal telefono».
- **Durante**: il cronometro grande, la stazione in corso al centro con i vicini (come il carosello
  di oggi), i parziali delle stazioni già fatte.
- **Schermata finale**, stile Hyrox: fondo nero, «PUSHFIT CHALLENGE» enorme, **il tempo enorme**, il
  nome, uomini/donne, la **posizione in classifica**, i parziali più piccoli sotto.
- **Telecomando** (il timer sul telefono collegato alla TV): una schermata sua con la stazione, il
  cronometro, «Avanti» e, nell'ultima, lo STOP a tutto schermo. Alla fine la stessa schermata finale
  in formato telefono.
- La TV riconosce la challenge da un campo nel workout (vedi «Dati»), così una TV aperta prima non
  sbaglia e gli allenamenti normali non cambiano.

### Classifica
- Una riga per persona: **il miglior tempo**. Tutti i tentativi restano salvati.
- Schede **Uomini** / **Donne**. In cima a ciascuna, la lista **Ospiti ufficiali** di quel sesso; poi
  la classifica globale, dove gli ospiti stanno al loro posto con il segno «Ospite».
- Ogni riga: posizione, nome, tempo, segno «Ospite» se lo è. La propria riga è evidenziata e, se si
  è fuori dalla parte visibile, compare in fondo.
- I tempi sospetti **restano in classifica** (decisione: confermati in automatico); lo staff decide
  cosa fare dopo la notifica: può nascondere il tempo (vedi «Risposte del committente»).

### Ospiti ufficiali
Li indica un admin, oppure un admin scrive il loro tempo a mano (vedi «Risposte del committente»).

### Tempo sospetto
- Sotto la soglia (oggi **5:00**) il risultato si salva **segnato come sospetto** e parte una
  notifica push agli admin (nuova modalità di `send-reminders`), con nome, tempo e un link alla
  classifica.
- La soglia sta nel database (una riga di configurazione della challenge), si cambia senza
  aggiornare l'app.

### Orologi
- La challenge sul Garmin è un Hyrox: **Cash In a un giro**, quattro passi aperti, si passa col tasto
  giro (`hyroxVersoGarmin`, Fase 3-bis di `docs/memoria/garmin.md`). Nessun codice Garmin nuovo per
  mandarla.
- ⚠️ Oggi l'Hyrox al Garmin è acceso solo per l'atleta di prova (`GARMIN_HYROX_PROVA`); per tutti va
  messa a `tutti` la riga `garmin_hyrox`. È un passo del committente, già in `garmin.md`.
- Quando l'attività dell'orologio torna e si abbina alla challenge, la sua durata si salva sul
  risultato come **tempo dell'orologio**, con la **fonte** (`garmin`, domani `apple` e gli altri):
  solo per confronto dello staff, mai in classifica. Il risultato ha una colonna `fonte` del tempo
  ufficiale (oggi sempre `app`), così un orologio futuro non richiede di rifare la tabella.

## Dati (migrazione: serve il sì esplicito del committente, CLAUDE.md §0-bis)
Proposta, additiva:
- **`challenge`**: una riga per challenge (oggi una sola: «PUSHFIT CHALLENGE»), con nome, stazioni e
  pesi per sesso, **soglia sospetta in secondi** (300), attiva sì/no. Così una seconda challenge un
  domani non chiede una tabella nuova.
- **`challenge_risultati`**: chi, quale challenge, sesso, tempo ufficiale (ms), parziali (jsonb),
  fonte del tempo (`app`), tempo dell'orologio e sua fonte (facoltativi), `athlete_workout_id`, giorno,
  sospetto sì/no, ospite sì/no.
- **`challenge_persone`**: per ogni persona, ospite sì/no (lo scrive un admin), nome o iniziali, fuori dalla classifica sì/no. Più `nascosto` su `challenge_risultati` (solo admin) e le righe manuali senza account (nome libero).
- Una **funzione** (RPC) che restituisce la classifica con i **soli** nomi e tempi, leggibile da
  chiunque abbia l'app, senza aprire la lettura delle tabelle.
- Riga `challenge` in `funzioni_app` (spenta all'inizio), per accenderla senza aggiornare l'app.
- Il workout porta in `sections` un segno della challenge (per esempio `challenge: '<id>'` e `sesso`),
  come gli altri campi facoltativi di `sections`.
- Nel backup notturno.

Senza le tabelle l'app nasconde la sezione, come per Team e Scarpe.

## Privacy
Nome e tempo diventano visibili a tutti: lo si dice prima del primo tentativo e serve un «Sì» esplicito
(con la scelta fra nome e iniziali). La policy sulla privacy va
aggiornata con questa voce.

## Vincoli
- Schema congelato: niente tabelle prima del sì (§0-bis).
- Tre piattaforme: web, iOS, Android. I tasti del volume come STOP esistono solo nell'app nativa
  (sul web non si leggono): lì basta lo schermo.
- La TV per le Smart TV vecchie (`/tv-vecchia`) deve almeno non rompersi con un workout challenge.
- Pesi dei chunk (§2 di CLAUDE.md): la challenge si carica in modo pigro, l'avvio resta sotto i 700 KB.
- Logo solo con `<Logo />` e gli asset di `src/assets/marchio/` (§0 punto 1).
- Un sì nuovo vale anche per la policy: va aggiornata la pagina `/privacy`.

## Al builder
- La grafica precisa di classifica, timer e TV, dentro il linguaggio visivo dell'app e lo stile Hyrox.
- Precisione del tempo mostrato (secondi o decimi).
- Come rendere lo STOP a tutto schermo sicuro contro i tocchi involontari.
- Dove si apre la sezione per atleti e coach (Profilo, Libreria, Home).
- Come si genera il logo (immagine composta da `pushfit-logo.png` + testo, o SVG).

## Decisioni prese scrivendo il progetto (da controllare dal committente)
- **Tasti del volume: tolti.** Le regole di App Store (2.5.9) rifiutano le app che cambiano la
  funzione dei tasti fisici, e servirebbe un plugin nativo nuovo, cioè una versione nuova sugli Store.
  Resta **solo lo schermo intero come STOP**, su tutte e tre le piattaforme.
- **Tentativi illimitati**; in classifica il **miglior tempo**. Ogni tentativo è un workout nel
  calendario e **conta come un allenamento normale** (completamento, carico, statistiche, medaglie):
  è un allenamento vero, ed escluderlo vorrebbe filtri in molti file di `src/lib/`.
- **Il sesso sta su ogni risultato.** Cambiarlo vale dai tentativi successivi; i risultati vecchi
  restano nella classifica in cui sono stati fatti. Il telefono ricorda l'ultima scelta solo per
  proporla.
- **Anche coach e admin possono farla**, come fanno già i loro allenamenti (`athlete_id` = sé stessi,
  «Il coach sul proprio allenamento», `docs/memoria/scheda-workout.md`). Da verificare nel piano che
  abbiano la riga in `athletes`; se manca, per loro la sezione mostra solo la classifica.
- La notifica del tempo sospetto va agli **admin** (tabella `staff`), non al coach della persona.

## Risposte del committente (14/12/2026)
1. **Ospiti ufficiali: tutte e due le strade.**
   - Fanno la challenge nell'app come tutti e un admin li segna «Ospite» (l'ospite è una proprietà
     della **persona**: tutti i suoi tempi sono da ospite).
   - Oppure un **admin scrive il tempo a mano**, anche per chi non ha l'app: nome libero, sesso, tempo,
     parziali facoltativi, `fonte = 'manuale'`. `challenge_risultati` accetta quindi righe **senza**
     account e senza workout (nome libero al loro posto). Serve una schermata admin per inserirli,
     correggerli e toglierli; la RPC della classifica unisce i due tipi di riga.
2. **Tempo sospetto: lo staff può nasconderlo** dalla classifica, senza cancellarlo, e rimetterlo con
   un tocco. Colonna `nascosto` sul risultato, scritta solo dagli admin; la RPC salta i nascosti. Se il
   miglior tempo è nascosto, in classifica va il miglior tempo **non** nascosto della persona. La
   notifica porta a una schermata admin dei risultati sospetti con «Nascondi» / «Rimetti».
3. **Privacy: ognuno sceglie** se comparire col nome o con le **iniziali**, anche chi ha 14–17 anni
   (nessuna regola diversa per l'età). La scelta sta nel database (sulla persona), non sul telefono,
   e si cambia dalla sezione Challenge. La RPC restituisce il nome o le iniziali secondo la scelta.
   - Decisione nostra (il committente non l'ha esclusa): si può **uscire dalla classifica** dalla
     sezione Challenge; i tempi restano salvati ma non si mostrano, e si può rientrare.
