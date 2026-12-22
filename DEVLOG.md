# Dev log — prossimo aggiornamento su App Store

Le modifiche fatte dopo la versione **1.2.0**, in vendita sullo Store: build `1.2.0 (3)`, archiviata il
09/10/2026 alle 10:40 dal commit `799b119`. La **1.2.1** è stata inviata il 14/10/2026 dal codice di
`c315006`; la **1.2.2** il 26/10/2026 da `261a8e4`. Poi 1.2.3 e 1.2.4 (approvate) e la 1.2.5; il prossimo aggiornamento è la **1.2.6** (preparata il 05/12/2026 dal codice di `ba43505`).

> ⚠️ Fino al 14/10/2026 questo file contava dalla 1.1.0 e credeva la 1.2.0 mai caricata: era
> stata caricata e approvata. Le voci già uscite con la 1.2.0 stanno in fondo, per storia.

---

## Allenamento
- **Recupero da Garmin rifatto** nella scheda atleta: una sezione a tessere con in testa una frase su cosa non va e da quante notti, il sonno con punteggio e fasi, HRV, frequenza a riposo, Body Battery e stress con le ultime 7 notti, e accanto come l'atleta ha detto di stare stamattina.
- Nuovo **«Come stai oggi?»**: prima di allenarsi, una volta al giorno, quattro risposte da 1 a 5 (sonno, energia, dolori, stress). Si può saltare e non blocca mai il timer; il coach vede le risposte sulla scheda dell'allenamento e nella pagina Analisi.
- Scrivendo la **nota** su un allenamento non ancora segnato come fatto, l'app chiede se l'hai completato: la nota si salva insieme al completamento.

## Creazione dei workout (coach)
- **Crea workout parte con un tocco**: il primo schermo chiede solo che tipo di allenamento è, e toccare la categoria apre subito il builder. Nome e data (facoltativi: la data parte da oggi, o dal giorno scelto nel Calendario) si cambiano dalla testata o dalla pillola della data, in un foglio dal basso.
- **Spostare la data è un tocco**: nella scheda dell'allenamento si tocca la data in testa (o «Sposta» accanto a un atleta), nella scheda dell'atleta c'è «Sposta» su ogni allenamento in programma. Si sposta un atleta solo o tutta la seduta: chi l'ha già fatto resta dov'è. L'atleta riceve una notifica.
- **Duplicando o salvando come nuovo**, la copia non è più assegnata agli atleti dell'originale e parte senza le note del coach.
- **«Genera con IA» ora modifica anche**: se ci sono già blocchi (fatti a mano o dall'IA) basta chiedere la modifica — «porta l'EMOM a 16 minuti», «togli il Cash Out» — e l'IA riscrive l'allenamento cambiando solo quello; la modifica si può annullare.
- I blocchi scritti dall'IA arrivano **tutti aperti**, pronti da rileggere.
- **«Genera con IA» anche sulla Corsa e su Custom**: sulla corsa l'IA scrive le fasi (riscaldamento, ripetute con recupero, passi e zone), su Custom la descrizione per l'atleta. Anche qui, se c'è già qualcosa, la richiesta diventa una modifica annullabile.
- Nuovo **«Da un'immagine»** (iPhone e Android): si sceglie la foto di una lavagna, di un foglio o uno screenshot delle Note, e l'app legge il workout da sola, sul telefono e senza IA, e lo divide in blocchi o fasi di corsa. Prima di confermare mostra cosa ha capito riga per riga; il testo letto si può correggere, e quello che non capisce finisce nelle note. Su iPhone si può anche scattare la foto al momento (l'app chiede il permesso della fotocamera la prima volta).
- Da uno **screenshot** legge solo il workout: tastiera, orario e icone del telefono vengono ignorati. Una riga con la sola distanza («300m») prende l'esercizio di prima, e l'anteprima lo segnala.
- Un **blocco nuovo chiede subito i suoi numeri** (tempo, round…) e si aggiunge con un tasto di conferma.
- Un workout già svolto da un atleta **non si può più modificare**: si può duplicare.
- **Tutto si cambia da dentro**: esercizio, tipo di blocco, tipo di fase della corsa e fase della Gym si cambiano aprendoli, senza eliminare e rifare.
- Negli **EMOM** un esercizio può durare **più minuti di fila** come stazione continua («minuti 2–3: vogatore»): il timer non riparte a metà.
- Negli **EMOM** e negli **ON/OFF** una riga può avere un secondo esercizio **«nel tempo che resta»**: «20 Burpees + Max Wall Balls». Si aggiunge aprendo l'esercizio, parte da Max e vale anche a distanza; scheda, PDF, TV e timer lo mostrano sulla stessa riga. Lo capisce anche «Genera con IA».
- Nuova categoria **Gym** per le schede da palestra: oltre 170 esercizi e macchinari generici divisi per gruppo muscolare, serie × ripetizioni × carico × recupero, intervalli di ripetizioni («8–12»), RIR e cadenza, superserie e circuiti, riscaldamento e defaticamento, e se serve le serie una per una (piramidale, riscaldamento, drop set, cedimento). Anche qui c'è «Genera con IA». L'atleta spunta le serie e a ogni spunta parte il **timer di recupero**.

## Archivio (coach)
- **Filtri per esercizio Ski e Row** nell'archivio, anche in negativo: un tocco mostra i workout **con** lo ski, il secondo quelli **senza**, il terzo toglie il filtro.

## Cerca con l'IA (coach)
- Nuova **ricerca con l'IA** in Home, a voce o scritta: atleti fermi, allenamenti non completati, RPE alti, gare in arrivo, note degli atleti, numeri di un atleta, workout da riusare. Sotto la risposta c'è l'elenco dei risultati, e ogni riga apre la sua scheda.
- Si può anche chiedere di **aprire una schermata** o di **creare un workout** per un atleta in una data.

## Calendario e gare
- **«Nuovo evento» sceglie la gara dal calendario HYROX ufficiale**: a tutto schermo, una card per gara con foto, città, bandiera e paese; si cerca per città o paese e si filtra per regione del mondo. Toccata la gara, nome e giorni si compilano da soli; per le gare di più giorni si sceglie il proprio. «Altro evento» resta il campo libero di prima.
- **Dopo una gara HYROX l'app trova da sola il tuo tempo ufficiale**: dal giorno dopo, la Home chiede «Com'è andata?» e la scheda della gara mostra tempo, categoria, posizioni, corsa, Roxzone e split. Scelta la propria riga e confermato, si salva fra i record personali e la gara risulta fatta. Il tempo si può anche scrivere a mano.
- **I tempi delle gare HYROX già corse**: dal calendario, «Nuovo evento» → «Già corsa», si sceglie una gara da tutte le stagioni dal 2018 e, indicato il giorno, la gara entra nel calendario e nei record.
- **La scheda della gara mostra le statistiche**: tempo, posizioni, corsa, stazioni, Roxzone, la stazione migliore e quella dove hai perso di più, e tutti gli split. Per le gare salvate prima, «Aggiungi le statistiche della gara».
- Corretto: aprendo un allenamento dal **calendario** o dall'archivio l'atleta non vedeva le sue note, l'RPE né il tempo di gara.
- Sulla scheda della gara non compare più «Allenamento completato · RPE non indicato», e le note mostrano solo quello che scrive l'atleta: tempo e link al risultato ufficiale stanno nella card della gara.
- Nel calendario **la gara resta bianca** anche quando è segnata come fatta.
- Tornando indietro da un allenamento, **il calendario resta sul mese e sul giorno** da cui lo si era aperto.
- La ricerca del tempo usa **solo il cognome** e mostra la lista di chi l'ha, **coppie dei Doubles comprese**: tocchi la tua riga, vedi tempo e split, e confermi.
- Dalla Home, **«Hai una gara in programma?»** apre la stessa scelta della gara: prima apriva l'allenamento libero, e la gara non compariva né nel calendario né nel conto alla rovescia.
- **«Nuovo evento» sceglie anche le gare di corsa italiane**: un interruttore Hyrox | Corsa; «Corsa» mostra le gare su strada, trail e montagna-trail dal calendario FIDAL (da questo mese a sei mesi avanti), con ricerca, filtro per regione e per distanza. Toccata la gara, nome e giorni si compilano da soli.

## Accesso
- Chi è entrato con **Apple** può scegliere una password da **Impostazioni → «Password per il sito»**, senza che gli si chieda quella attuale (che non ha): così entra anche dal sito, dove Apple non c'è, con l'indirizzo mostrato nel foglio.

---

## Messaggio a tutti (1.2.2)
- Nuova bacheca **«Dal coach»**: il coach scrive un messaggio a tutti gli atleti (con notifica), può fissarlo, correggerlo ed eliminarlo. L'atleta lo trova in Home, anche al primo giorno, e in una pagina Messaggi; toccando la notifica si apre il messaggio evidenziato.
- Chi si iscrive vede i messaggi fissati e quelli scritti da quando è iscritto.
- Il coach può rimandare la notifica di un messaggio dal suo menu («Manda la notifica»): chi l'ha già ricevuta non la riceve due volte. Gli altri account coach non ricevono il messaggio a tutti.
- Chi ha ancora la 1.2.1 riceve la notifica ma, nel centro notifiche, legge solo le prime due righe del messaggio.
- ⏳ Serve prima il sì alla nuova tabella e la pubblicazione di `send-reminders` (BACKLOG): **prima di allora niente `app:main` e niente archive della 1.2.2**.

## For Time a tempo e incremento a ogni giro (1.2.2)
- Il **For Time** ora chiede solo **quanti minuti** si lavora (time cap), niente round. Il timer è un conto alla rovescia lungo il time cap. I For Time già salvati a round restano come prima.
- Nei **For Time** e negli **AMRAP** c'è **«Incremento a ogni giro»**: si lavora per il tempo del blocco e, finito il giro, si riparte dal primo esercizio con più metri o ripetizioni, fino allo scadere. Ogni esercizio ha il suo aumento, scelto toccando la riga dell'esercizio: +5/+10/+20 ripetizioni, +50/+100/+200 m, o qualunque altro con − / +; si può anche scendere. Spegnendo l'incremento gli aumenti restano in memoria, e riaccendendolo tornano. Il builder mostra come sale nei primi giri, e la scheda, il PDF, la TV e il timer dicono l'aumento accanto a ogni esercizio. «Genera con IA» lo conosce (`ai-workout` pubblicata il 15/10/2026).
- Sullo **SkiErg** le distanze rapide sotto il righello sono 200, 400, 500 e 1000 m.
- Chi ha ancora la 1.2.0 o la 1.2.1 vede il primo giro, senza gli aumenti, e un For Time nuovo come «1 round» stimato a 15′ (il time cap non lo legge).

## L'atleta sposta un allenamento (1.2.2)
- Se un giorno non può allenarsi, l'atleta **sposta da solo** l'allenamento a un altro giorno: dal **calendario** (bottone «Sposta» sulla riga di ciò che è ancora da fare) o dalla **scheda** (menu ⋯ → «Sposta a un altro giorno»). Sceglie fra i prossimi sette giorni o un'altra data; non nel passato. Si sposta solo il suo allenamento, non quello degli altri atleti a cui è assegnato. Gli allenamenti già fatti e le gare non si spostano.
- Il coach riceve la notifica «📅 Allenamento spostato» con la nuova data. `send-reminders` con l'azione `moved` ✅ **pubblicata il 26/10/2026** (versione 59).
- Con la 1.2.1 non si sposta; l'allenamento spostato da un'app nuova si vede al giorno nuovo anche lì.

## Modelli di blocco (1.2.3)
- Il coach **salva un blocco come modello** e lo riusa: dall'icona accanto a «Duplica» su un blocco Hyrox, una fase di corsa o un gruppo Gym, con un nome proposto da cambiare se si vuole.
- Nei fogli **«Aggiungi»** del builder compare **«I miei modelli»**: un tocco e il blocco entra nel workout con i suoi numeri (per la Gym nella fase da cui si è aperto il foglio).
- Nuova pagina **Modelli** (icona nella testata di Crea workout, e nella barra laterale sul computer): i modelli per Hyrox, Corsa e Gym, da creare, modificare, rinominare ed eliminare. Per crearli e modificarli si usa il builder stesso, per un blocco solo.
- Ogni coach vede solo i suoi modelli. Servono la connessione per salvarli.
- Chi ha ancora la 1.2.2 non vede i modelli; i workout fatti con un modello si leggono uguale ovunque.

## Gruppi e Team (dopo la 1.3.0)
- **Gruppi** e **Team** hanno ognuno la sua pagina, da Atleti: i gruppi li vede solo il coach, nei team l'atleta entra accettando l'invito.
- Dalla pagina di un gruppo o di un team si **assegna un workout a tutti in un colpo**: chi ce l'ha già quel giorno si salta, e si può annullare.
- Una **settimana** si assegna anche a un team, non solo a un gruppo o a una persona.
- Team: «Assegna workout» e «Crea una sfida» sono due azioni distinte, chi invitare si sceglie già creando il team, e un team archiviato si può riaprire o eliminare.
- Atleta: l'invito in un team compare in Home, l'allenamento di oggi che è una sfida lo dice, e «I miei team» sta nel Profilo.
- I Team sono accesi per tutti dal 22/12/2026 (interruttore `team`): vanno nel testo per lo Store e nelle note di revisione del prossimo aggiornamento.

## Allenamenti tipo (prossima versione)
- Accanto ai Blocchi, il coach salva un **allenamento tipo**: più fasi insieme (un progressivo di corsa, riscaldamento + EMOM + Cash Out, un giorno gambe) per Hyrox, Corsa e Gym. Si salva dal workout con **«Salva come allenamento tipo»** o si crea dalla pagina Modelli (selettore «Blocchi» | «Allenamenti tipo»).
- Nei fogli **«Aggiungi»** compare **«Allenamenti tipo»**: si sceglie se **aggiungerlo in coda** o **sostituire tutto**. Dalla pagina Modelli, **«Usa in un workout nuovo»** apre il builder già compilato.
- Chi ha una versione vecchia dell'app non vede gli allenamenti tipo (e nemmeno li confonde con i Blocchi); i workout fatti con un allenamento tipo si leggono uguale ovunque. Servono la connessione per salvarli.

## Il PDF come lo vuole il coach (dopo la 1.3.0)
- Dopo il **primo workout creato da solo**, il coach può personalizzare il PDF che scaricano gli atleti: nome, **contatti**, note aggiuntive e **glossario** acceso o spento, con un'anteprima che cambia mentre scrive. Può rifiutare; resta in Impostazioni → «PDF delle schede».
- Corretto: nei workout lunghi le pagine dopo la prima erano bianche, e il codice nel titolo usciva storto.
- **Note aggiuntive e glossario li scrive il coach**: una base che esce in tutti i PDF, già pronta in ogni workout e modificabile solo per quello. Database già aggiornato (`supabase/schema/pdf_coach_glossario_2026-12-22.sql`, applicato il 22/12/2026).
- Il PDF non ha più emoji: l'intensità è scritta «[Int: 8/10]».
- Database già aggiornato (`supabase/schema/pdf_coach_campi_2026-12-22.sql`, applicato il 22/12/2026).

## PDF delle schede col nome del coach (prossima versione, dopo la 1.2.4)
- Il PDF della scheda porta in testa **il nome del coach che ha creato il workout** («FLEOFIT - Coach …») e non più «Coach Federico Leo» per tutti.
- Il coach scrive una volta, in Impostazioni → Solo coach → **«PDF delle schede»**, il nome da mostrare e le sue **note aggiuntive** (fino a 600 caratteri): compaiono in fondo a tutti i suoi PDF, prima del glossario.
- Serve la tabella `pdf_coach` (`supabase/schema/pdf_coach_2026-11-11.sql`, da applicare a mano). Senza tabella il PDF esce con il solo «FLEOFIT» e il foglio dice che manca.
- Prove sul telefono, dopo la migrazione: salvare nome e note, esportare il PDF di un proprio workout (nome e riquadro), esportarlo da atleta (stesso nome e note del suo coach); `demo@fleofit.it` non salva.

## Gestire i coach (multi-coach) — prove sul telefono
Da fare DOPO che il committente ha applicato `multi_coach_2026-10-15.sql`; prima il foglio dice che serve l'aggiornamento.
- Impostazioni da admin: la voce «Coach» c'è; da coach non c'è (né il backup).
- «Coach» elenca lo staff con ruolo e numero di atleti; «Aggiungi coach» con un'email valida lo mette in elenco, con una non valida avvisa.
- «Togli» su un coach con atleti avvisa «Ha ancora atleti»; su uno senza atleti chiede conferma e lo toglie.
- Scheda di un atleta da admin: «Coach: <nome>» apre la scelta; sceglierne un altro sposta l'atleta (la riga si aggiorna). Un coach non vede la riga.
- Nessun coach compare fra i propri atleti (Atleti, Home, Analisi, report, messaggi).
- Tasto indietro Android: chiude il foglio.

## Testo per App Store Connect — «Novità di questa versione» (1.3.0)

> Preparato il 22/12/2026 dai commit dopo la 1.2.9 (da `7d87bd5c` a `792104e4`), con gli interruttori letti in
> produzione lo stesso giorno.
> **Fuori**, perché non a `tutti`: analisi della corsa nel Report, PUSHFIT CHALLENGE, Scarpe e «Prepara workout con IA»
> (su `admin`), Team e Centro (`spenta`). Fuori anche ciò che è solo del sito (desktop).
> Settimane e Hyrox su Garmin erano già accesi per tutti (19/12 e 16/12), ma mai annunciati.

```
NOVITÀ PER GLI ATLETI
• Home più chiara, con la sezione «Oggi», profilo riordinato e una nuova barra in basso.
• Hai dimenticato di segnare un allenamento? Te lo ricordiamo la sera, e il giorno dopo lo segni dalla Home.
• Allenamento libero: ora puoi indicare quanto è durato.
• Il tuo anno a schermo intero, da sfogliare come una storia.
• Garmin: anche gli allenamenti Hyrox arrivano sull'orologio.

NOVITÀ PER I COACH
• Guida passo passo, con un atleta di esempio per fare pratica.
• Settimane: prepari la tua settimana tipo e la assegni ai tuoi atleti.
• Programmazione: sposti gli allenamenti trascinandoli e l'atleta riceve un solo avviso.
• Calendario dell'atleta: tocchi un giorno e vedi subito l'anteprima.
• Inviti: aggiungi un atleta con un messaggio o un codice QR.
• TV: lo stesso allenamento su più schermi, fino a quattro, con il timer insieme.

• Notifiche: scegli quali ricevere, da Impostazioni.
• Correzioni e miglioramenti.
```

**Note per la revisione**, il pezzo che cambia (il resto è quello della 1.2.9; in GARMIN «running and Hyrox workouts»):

```
NEW IN THIS VERSION
- Coach guide: the first time the coach opens Library → Modelli, a step-by-step guide starts. "Salta" closes it; Settings → "Guida dell'app" opens it again. It uses a sample athlete, "Marco", marked "Esempio": he exists only on the device, is not a real person, and is not one of the three test athletes.
- Weeks (Library → Modelli → Settimane): coaches build a typical week and assign it to their athletes.
- Athletes: "Invita" sends an invitation message or shows a QR code. In an athlete's page the coach can preview a day and move workouts by dragging them.
- TV mode: the same workout on up to four TVs, with the same timer.
- Athletes: redesigned Home and profile, evening reminder to log a workout, duration of free workouts, "Your year" in full screen.
- Settings → Notifications: users choose which notifications they receive.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.9)

> Copiato il 22/12/2026 da App Store Connect: qui non era stato registrato.

```
NOVITÀ
• Modelli: salva allenamenti interi e blocchi e riusali quando crei un workout.
• Report del coach: le tue soglie, il riepilogo dall'orologio e l'analisi in una pagina sola.
• Il tuo anno: le tue settimane di allenamento in una storia da sfogliare e condividere, e gli auguri di compleanno.
• TV: segue l'allenamento blocco per blocco.
• Crea workout: calorie sugli ergometri, recuperi in minuti e secondi nelle ripetute, lo stesso workout su più date.
• Correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.8)

> Preparato il 10/12/2026 dai commit dopo la 1.2.7 (da `37b4c29` a `81d46bb`).
> **Fuori**: il Centro (interruttore `centro` spento), Team, la versione desktop (solo web) e l'«Avviso
> dell'app» (solo admin). La registrazione aperta parte spenta e si accende dopo l'approvazione: le Novità
> la annunciano perché sarà accesa nel giro di poco.
> **Note per la revisione**: l'account demo è un coach con tre atleti di prova; la registrazione aperta si
> accende dopo l'approvazione, e l'IA dei coach nuovi si attiva dopo l'abilitazione del team PUSHFIT.

```
NOVITÀ
• Iscrizione guidata: un benvenuto alla prima apertura e poi una domanda alla volta.
• Registrazione aperta: iscriviti come atleta, coach o centro, anche senza codice d'invito.
• Atleti: allenati anche senza coach, con una Home pensata per iniziare; il coach lo colleghi quando vuoi con il suo codice.
• Coach: iscrizione da soli; l'IA si attiva dopo l'abilitazione del team PUSHFIT.

• Privacy: puoi opporti alle statistiche d'uso anonime da Impostazioni.
• Accesso più sicuro, correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.7)

> Preparato l'08/12/2026 dai commit dopo la 1.2.6 (da `5359458` a `37b4c29`).
> **Fuori**: il Centro (interruttore `centro` spento) e Team.

```
NOVITÀ PER GLI ATLETI
• Medaglie: quindici traguardi da conquistare allenandoti, nel profilo e in Home.
• Collega il tuo orologio: una schermata sola per Garmin e Apple Watch.
• Corsa: il riscaldamento può essere in bici o pre-run, e non conta nei km.

NOVITÀ PER I COACH
• Duplica settimana con IA: riproponi la settimana di un atleta con le modifiche che scrivi a parole, e la controlli prima di assegnarla.
• «Creami una simulazione Hyrox»: l'IA prepara la gara completa con i pesi giusti.
• «Chiedi all'IA» anche dalla scheda dell'atleta.
• Calendario completo dell'atleta, mese per mese.

• Termini d'uso aggiornati, correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.6)

> Preparato il 05/12/2026 dai commit dopo la 1.2.5 (da `3991a97` a `ba43505`).
> **Fuori**, perché dietro un interruttore o non ancora provati: la corsa Garmin nel dettaglio «Vedi la corsa» (`corsa_garmin`), Scarpe e Team. Fuori
> anche la versione desktop (solo web) e «Centro» (solo progetto, niente nell'app).

```
NOVITÀ PER GLI ATLETI
• Collega il tuo Apple Watch: gli allenamenti registrati arrivano nell'app già completati, con sonno e recupero.
• Home nuova: i giorni della settimana, l'allenamento di oggi, il messaggio del coach e i dati dell'orologio.
• Profilo rinnovato, con «App e dispositivi connessi».
• Calendario del telefono: gli allenamenti compaiono nel calendario dell'iPhone e si aggiornano da soli.
• Corsa sul tapis roulant: un tocco e i ritmi diventano km/h.
• TV rinnovata: locandina prima del via e un altro workout si passa alla TV senza ricollegarla.
• Facendo uno screenshot di un allenamento si apre la storia pronta da condividere.
• Recupero Garmin a tessere, con sonno e notti della settimana.
• Promemoria per attivare le notifiche, senza insistere.

NOVITÀ PER I COACH
• Cestino dei workout: un workout eliminato si recupera per 14 giorni.
• Sposta la data di un allenamento, per un atleta o per tutti: l'atleta riceve un avviso.
• Scheda dell'atleta ridisegnata, con la settimana in cima e lo stato di ogni allenamento.
• EMOM e ON/OFF: «e nel tempo che resta» un secondo esercizio sulla stessa riga.
• Crea workout più veloce: tocchi la categoria e parti.

• Correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.5)

> Preparato il 18/11/2026: ciò che è entrato dopo la 1.2.4 (archiviata dal codice di `3bad724`).
> Garmin c'è perché dal 18/11 il collegamento è aperto a tutti (etichette privacy fatte).
> Scarpe e Team restano fuori: si accendono da `funzioni_app`, non con l'aggiornamento.

```
• Nuovo nome e nuovo aspetto: FLEOFIT diventa PUSHFIT.
• Collega il tuo orologio Garmin: gli allenamenti di corsa arrivano sull'orologio e le attività tornano nell'app.
• Il link d'invito del coach apre direttamente l'app.
• Per i coach: la Libreria con archivio, modelli ed extra, i gruppi di atleti per assegnare in un tocco e il proprio nome sul PDF delle schede.
• Correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.3)

> Preparato il 06/11/2026 dal codice unito con le Scarpe (`355be71` e seguenti): solo ciò che
> non era nella 1.2.2. **Le Scarpe non ci sono**: escono spente (`funzioni_app`) e si accendono
> dal database dopo l'approvazione. **Garmin** va aggiunto solo se, al momento dell'invio, il
> collegamento è aperto a tutti (Garmin ha approvato la produzione e `GARMIN_ATLETI_PROVA` è vuoto).

```
• Timer sulla schermata di blocco: vedi il passo in corso anche col telefono bloccato.
• TV: si collega inquadrando il codice QR.
• Calendario: le gare di corsa italiane, dal calendario FIDAL.
• L'archivio dei workout ha la sua voce nella barra in basso.
• Per i coach: i modelli di blocco, da salvare e riusare.
• Correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.2)

> Inviato il 26/10/2026: solo ciò che non era nella 1.2.1.

```
• Messaggi dal coach: la bacheca «Dal coach» in Home, con notifica.
• Non puoi allenarti oggi? Sposta da solo l'allenamento a un altro giorno.
• For Time a time cap e incremento a ogni giro anche negli AMRAP.
• Corsa: ripetute a tratti liberi e recupero da fermo.
• Per i coach: più coach nella stessa app, ognuno con i suoi atleti.
• Correzioni e miglioramenti.
```

## Testo per App Store Connect — «Novità di questa versione» (1.2.1)

> Scritto il 14/10/2026: solo ciò che non era nella 1.2.0. Limite di Apple: 4000 caratteri.

```
• Nuova categoria Gym per le schede da palestra.
• «Come stai oggi?» prima di ogni allenamento.
• Gare HYROX dal calendario ufficiale, con il tuo tempo e gli split dopo la gara.
• Per il coach: «Genera con IA» su ogni categoria e workout da una foto.
• Correzioni e miglioramenti.
```

---

## Già uscite con la 1.2.0 (09/10/2026)

- Dopo aver segnato un allenamento come fatto si apre un **recap in stile storie**: l'allenamento appena svolto, la settimana, l'andamento delle ultime otto settimane e il prossimo passo.
- Nuova domanda **«Ti è piaciuto?»** con 👍 / 👎 dopo ogni allenamento; il coach vede le risposte sulla scheda del workout.
- Corretti i **minuti della settimana** in Home: le ripetute in metri venivano contate come minuti.
- Corretto l'**RPE medio della settimana**: non conta più gli allenamenti in cui l'RPE non è stato segnato.
- Nuovo **righello** per inserire ripetizioni, metri, chili e ritmi.
- Il **nome del workout è facoltativo**: se manca, ne viene proposto uno in gergo Hyrox/running, sempre diverso; il dado ne propone un altro.
- Ogni titolo porta un **codice** con struttura, durata e intensità del workout.
- **«Duplica» non sovrascrive più l'originale**; il bottone principale è «Salva come nuovo» e «Sovrascrivi» dice quanti atleti riguarda.
- Sovrascrivendo dalla scheda di un atleta non cambia più la data del workout per tutti.
- Tornando indietro dal secondo passo l'app chiede conferma se ci sono già blocchi.
- La barra in basso resta premibile con la tastiera aperta.
- Con la **generazione IA** ogni esercizio ha un'intensità, dettata o stimata.
- **Nuovi filtri per tipo di blocco** nell'archivio: ON/OFF, EMOM, AMRAP, For Time, Interval.
- Tornando da un workout l'archivio **riprende dove l'avevi lasciato**; lo stesso vale per la lista atleti tornando da un atleta.
- Nuova voce **«Segnala un problema»** in Impostazioni: un modulo guidato con screenshot allegabili e bozza salvata, che arriva per email.
- **Nuova animazione d'apertura** dell'app, senza più il lampo bianco all'avvio.
- Le schermate compaiono **a cascata**, i numeri importanti **salgono** fino al valore, i bottoni di salvataggio mostrano l'attesa.
- Tutte le **finestre di dialogo** hanno un'animazione d'entrata e la stessa grafica del resto dell'app.
- Nuovo carattere per date, codici e numeri.
- **Vibrazioni** su scelte, salvataggi, completamenti ed errori, e quando il coach ti richiama durante il timer.
- App pronta per **iOS 27**.
- Corretti link, notifiche e note vocali in alcuni casi in cui potevano comportarsi in modo anomalo.
