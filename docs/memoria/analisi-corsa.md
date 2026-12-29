# L'analisi della corsa nel Report

> Dal 22/12/2026. Spec `docs/superpowers/specs/2026-12-21-analisi-corsa-design.md`, piano
> `docs/superpowers/plans/2026-12-21-analisi-corsa.md`. Dove la spec e il codice non coincidono
> vale il codice: le differenze sono elencate in fondo a «Decisioni».
> Interruttore `analisi_corsa` di `funzioni_app`, tabella `soglie_atleta`: tutti e due a mano,
> vedi «Passi del committente».

## Cos'è e dove sta
Dice al coach come va un atleta che corre **nel tempo**: se è carico, a che intensità corre, se
migliora. Sta **dentro il Report**, sul periodo lungo con la categoria Corsa (`Running`). Nessuna
pagina e nessuna rotta nuova: la prova in localhost aveva due pagine separate, il committente ha
corretto («deve essere dentro report»). I testi che parlano di `/athletes/:id/corsa` o
`/report/corsa` sono della prova, superati.

- **Un atleta**: `/report/:id?periodo=8&categoria=Running` → `SezioneCorsaAtleta`. In ordine: pillole
  del confronto, quattro caselle, «Quanta fatica ha addosso», km a settimana per zona, «Sta migliorando?»,
  intensità zona per zona, record, riga «Soglie», elenco delle corse.
- **La squadra**: `/report?periodo=8&categoria=Running` → `ListaCorsaSquadra`. Chi ha corso nel
  periodo, prima chi è più carico; tocco = il suo report, «Confronta» = due atleti.
- Parametri dell'URL: `periodo` (4, 8, 12, 26) oppure date libere `da` e `a`, `categoria`, e `con` =
  `prima` | `anno` | `<id atleta>`. Si scrivono solo con `percorsoReport` di `periodoReport.js`.
  `con` sparisce se si cambia categoria; un id sconosciuto, o l'atleta stesso, si ignora.
- «Due corse» non sta nell'URL: si scelgono dall'elenco e si apre un foglio.

Con l'interruttore spento la categoria Corsa mostra il report di sempre, a tre colonne.

## I file
| File | Cosa fa |
|---|---|
| `src/lib/analisiCorsa.js` | tutti i numeri, logica pura: zone, carico, Forma, soglie stimate, record, intensità, stato |
| `src/lib/analisiCorsaDb.js` | le letture (`garmin_attivita`, `apple_attivita`, corse assegnate), a pagine |
| `src/lib/corsaSquadra.js` | la lista di squadra: date, letture a gruppi, righe, `troppeSenzaFc` |
| `src/lib/soglieDb.js` | legge e salva `soglie_atleta` |
| `src/lib/periodoReport.js` | periodo, date libere, confronto nell'URL (per tutto il Report) |
| `src/components/corsa/analisi/lato.js` | `calcolaLato`: un calcolo solo per l'atleta, l'altro periodo e l'altro atleta |
| `src/lib/confrontoCorse.js` | i numeri di due corse a confronto e i metri a battito, logica pura |
| `src/lib/curve.js` | linee morbide dei grafici (`morbida`, `curva`) e il valore al km del cursore |
| `src/components/corsa/analisi/*.jsx` | sola presentazione, tranne `SezioneCorsaAtleta` e `ListaCorsaSquadra` (letture) |
| `…/ConfrontoDueCorse.jsx`, `GraficiConfronto.jsx`, `GiriConfronto.jsx`, `etichette.js` | il foglio delle due corse: pagina, grafici, giri, nomi con la data |
| `…/Andamento.jsx` | «Sta migliorando?» |

La futura schermata dell'atleta deve riusare `analisiCorsa.js` e `lato.js`, non rifare i conti.

Tutto è pigro (`lazy()` da `AnalisiPeriodo` e, per la squadra, da `WeeklyReport`): niente deve entrare nell'avvio né nel Report della
settimana. Per questo `AnalisiPeriodo` scrive a mano il nome dell'interruttore
(`INTERRUTTORE_ANALISI_CORSA`) invece di importarlo da `analisiCorsa.js`; un test controlla che i due
nomi coincidano. Pesi misurati il 22/12/2026, prima dello «Stile A»: `SezioneCorsaAtleta` 44,4 KB, `ListaCorsaSquadra` 8,7.

## Decisioni e perché

### «Stile A» (22/12/2026, scelto dal committente fra le prove in localhost)
Il primo disegno non gli piaceva: pochi dati nel confronto, e «Forma» non si capiva a cosa servisse.
- **Le parole.** Sulla pagina dell'atleta Forma, Fitness e Fatica non si leggono più: c'è lo stato detto a
  parole («In equilibrio») e una frase su cosa farne; Fatica = «Ultimi 7 giorni», Fitness = «Il suo solito»
  (`GraficoForma.jsx`). Il numero resta solo in `data-forma`, per i test, anche nella
  lista di squadra: lì c'è la pillola dello stato, e «Stato —» o «Stato dal 9 gen» quando manca. «In carico» e «Fresco» sono diventati «Carico alto» e «Carico leggero».
- **«Battito»**, mai «FC» o «frequenza cardiaca», tranne nei nomi delle soglie.
- **Due corse a confronto** è un foglio con i grafici sovrapposti: passo (reale o in piano), battito, cadenza,
  altitudine, km per km, distacco, passo allo stesso battito, zone, due metà, tratti migliori, giri. Grigia la
  più vecchia, azzurra la più recente, **chiamate con la data**: «Prima» e «Dopo» (solo se dello stesso giorno)
  costringevano a ricordare quale fosse quale. 🚫 **Niente disegno del percorso**: tolto su richiesta.
- **Verde e arancione solo se vogliono dire qualcosa**: non sotto il rumore (`POCO`: 3 s di passo, 0,02 metri a
  battito, 1 punto di calo), né se il battito medio cambia di oltre 5 o manca: un medio contro un lento.
- **«Sta migliorando?»** dà un verdetto solo se la pendenza è almeno il doppio del suo errore e il cambio
  almeno il 2%. I metri a battito guardano solo le corse in Z1 e Z2.
- **Elenco corto**: oltre 8 corse si vedono le ultime 5 (un giorno non si spezza), poi «Vedi tutte» le apre mese
  per mese, uno alla volta. Duecento righe di fila erano troppe. Il confronto funziona fra mesi diversi.
- **Il periodo è scritto una volta sola**, con le date (`FiltriAnalisi`). La riga della testata, «Ultime 8
  settimane», ora si vede solo in stampa, dove `FiltriAnalisi` non c'è. Vale per tutto il Report.
- **Intensità**: una riga per zona con la quota e i battiti (`limitiBattito`, gli stessi confini di `zonaDi`). Se
  i due lati del confronto hanno soglie diverse i battiti non si scrivono.

### Carico, Forma e stato
- **Carico = TRIMP di Edwards diviso 2,4** (`EDWARDS_PER_PUNTO`). Edwards è minuti in zona × peso
  1–5: un'ora in zona 4, cioè alla soglia, fa 240. Diviso 2,4 fa **100**, come il TSS di TrainingPeaks.
- **Perché conta**: i limiti dello stato sono quelli di TrainingPeaks, pensati per quella scala. La
  prima versione usava Edwards grezzo: nella demo Giulia era a −158 e Marco a −155, e chiunque si
  allenasse bene risultava «Troppo carico». Se si cambia la scala si cambiano anche i limiti, insieme.
- **Limiti** (`statoForma`): sotto −20 «Troppo carico», sotto −5 «Carico alto», sopra +10 «Carico leggero», in
  mezzo «In equilibrio». Senza Forma lo stato è `null`: nessuna pillola.
- **Forma = Fitness (42 giorni) − Fatica (7 giorni)**, calcolata da 42 giorni prima del periodo.
  Non parte da zero: la Fitness parte dal carico medio al giorno dei **42 giorni prima ancora**, la
  Fatica da quello degli ultimi **7** di quei giorni. Servono quindi le corse da **84 giorni** prima
  del periodo, e tutte le letture ci arrivano (singolo, confronto, squadra, date libere). La Forma di
  oggi è la stessa su 4, 8, 12 e 26 settimane, a meno di mezzo punto con carichi regolari.
- **Meno di quattro settimane di corse: niente Forma** (`motivo: 'storicoCorto'`), ma il giorno da cui ci
  sarà («Lo vedrai dal 9 gennaio», `disponibileDal`; «Stato dal 9 gen» nella lista). Si misura dalla
  **fine**, il giorno del valore mostrato: la corsa con FC più vecchia deve avere almeno 28 giorni. Prima
  il valore si mostrava con l'avviso «stima poco affidabile»: visto sul primo atleta vero (13 corse in nove
  giorni), un «−15» grande si leggeva come un dato e l'avviso no.
- **La regola del quarto** (`troppeSenzaFc`): le corse senza frequenza cardiaca non entrano nella
  Forma, quindi con troppe chi si allena molto sembrerebbe riposato. Se negli ultimi 42 giorni sono
  **più di un quarto**, la Forma non si mostra («—»), l'atleta va in fondo alla lista e la pagina dice
  perché. Un quarto esatto va bene. È una soglia scelta da noi: un riposo finto è peggio di nessun dato.
- Non si mescola il carico con durata × RPE: le scale sono diverse di 4–5 volte.

### Soglie
- **Stimate dalle 12 settimane che finiscono a `min(a, oggi)`**, cioè alla fine del periodo guardato,
  non sempre oggi. Vale nella lista **e** nel report del singolo, o la stessa persona avrebbe due Forme.
- FC massima: la più alta, con almeno 3 corse e scartando un picco che nessun'altra corsa conferma entro
  3 battiti. FC e passo di soglia: i km interi consecutivi, per almeno 20 minuti, con la FC più alta.
- **Quando una finestra è una soglia** (`stimaSoglie`): almeno **3 corse** con una finestra valida, FC
  fra l'**80%** e il 100% della FC massima (quella del coach, se c'è), e almeno l'**11%** sopra la FC
  solita, cioè la mediana delle FC medie. Se no FC e passo di soglia sono `null`.
- **Perché l'11% e non il 5%** (`PIU_DURA_DEL_SOLITO`): si guarda la finestra migliore di 12 settimane, e
  quella supera del 5% la corsa solita per il solo variare dei giorni. Con l'11% la corsa solita resta
  sotto il 90% della soglia, cioè in Z2 al massimo. Misurato nella revisione su 300 atleti simulati per
  caso, 4 corse facili a settimana e nessuna dura: soglia falsa nel 60, 97 e 98% col 5% (variazione fra
  le corse di 2, 3 e 4 battiti), nello 0, 0 e 8% con l'11%; con la massima del coach a 185 dal 100 al 9%.
  Chi fa uno o due medi ogni quattro corse la tiene sempre. **Il prezzo**: chi corre di solito già forte
  (152 con soglia vicina a 170) la perde in circa metà dei casi, e vede «—» finché il coach non la scrive.
- **La FC massima stimata** vale solo se c'è una soglia, o se la corsa solita sta sotto l'80% del picco
  visto. Chi corre sempre piano non mostra mai la sua massima: con «152» la corsa di tutti i giorni
  (138) finirebbe in Z5, «Duro 100%». Senza stima niente zone e niente Forma: «—», e la pagina dice che
  servono più corse, sia facili sia intense, o la FC massima scritta dal coach.
- **Con la sola FC massima il carico regge, la fascia meno.** Misurato sulla demo: 85–92 punti all'ora
  invece di 48–60, la Forma cambia di pochi punti ma può passare un limite (Marco da −16 a −20). Una
  corsa facile al 73% della massima è però Z3: «Medio 100%». Una riga sotto l'intensità lo dice, anche se
  la soglia manca solo all'altro lato del confronto. Le percentuali restano quelle classiche, scelta della
  spec: da riguardare sui dati veri.
- **Il valore del coach vince**, campo per campo (`soglieValide`); un campo vuoto lascia la stima.
- **La stima avverte, non blocca**: se il valore del coach non torna con la stima dell'altra FC il foglio
  lo dice ma salva. La FC massima stimata è bassa per chi corre piano, e può avere ragione il coach.
- Zone: con la FC di soglia le percentuali di Friel (85, 90, 95, 100), senza quelle della FC massima
  (60, 70, 80, 90). Sono **zone nostre**: Garmin non ci dà quelle dell'orologio, e una nota lo dice.
- Una riga per atleta, non per coach: vince l'ultimo che scrive, e il foglio dice chi e quando.

### Periodi e confronti
- **Date libere: massimo 52 settimane.** Oltre, è l'inizio che viene avanti. Invertite si scambiano, dopo
  oggi si tagliano. La regola è una sola (`intervalloLibero`) per l'URL e per il foglio «Dal… al…».
- La fine è sempre tagliata a oggi: i giorni futuri non sono zeri. «Periodo prima» e le frecce contano
  gli stessi giorni passati, e la didascalia ne dice il numero.
- **Lista di squadra: la variazione dei km si nasconde oltre 12 settimane**, con una riga che lo dice.
  Si leggono 84 giorni prima del periodo: con più settimane il «prima» sarebbe a metà. Leggere di più
  per ogni atleta peserebbe; nel report del singolo il confronto c'è.
- Lista: prima due letture leggere dicono chi ha corso nel periodo (`leggiChiHaCorso`), poi si leggono
  solo le corse di quegli atleti, 3 alla volta. Con 60 atleti e 5 che corrono: 12 richieste, non 120.
  Con 3 atleti o meno si salta; se la prima lettura fallisce si leggono tutti, o qualcuno sparirebbe.
- Per un periodo già finito la lista dice di che giorno è lo stato.
- **Il giallo è sempre e solo l'altro lato del confronto**: nella fatica il solito
  dell'atleta è grigio, quello dell'altro è giallo tratteggiato.
- **Il report di un atleta legge solo le sue righe** (`leggiAssegnazioni`, `leggiComeStaiFra` con l'id).
  Vale per ogni coach, anche a interruttore spento. Un atleta che non è in rubrica ha una frase sua:
  prima, al suo posto, i riquadri mostravano la squadra intera.
- **Record «dell'anno», non «di sempre»**: si leggono 365 giorni fino alla fine del periodo, e un «di
  sempre» da un anno di dati sarebbe inventato.
- **Corse programmate fatte**: si giudicano sul giorno dell'assegnazione, `completed_date`
  (`workouts.date` solo se manca). Spostando un allenamento cambia solo il primo.
- «Nel passo chiesto» compare solo con almeno 3 corse giudicate.
- L'ACWR della tabella generica, con le date libere, si conta sull'ultima settimana **intera**: due
  giorni contro quattro settimane piene direbbero «scarico».

### Quando l'orologio è collegato da poco (22/12/2026, dai dati veri)
Prima della prima corsa registrata non è «non ha corso»: non si sa (`primaCorsaDopo` di `lato.js`).
- Il grafico della Forma comincia dalla prima corsa con FC (`saltati`), non da una linea a zero.
- «Km a settimana» comincia dalla settimana della prima corsa e dice «Corse registrate dal 12 dicembre». Con un
  confronto le settimane restano tutte: l'altro lato può averne.
- I record sono «Migliore dal 12 dic», non «dell'anno», se all'anno manca più di un mese (`storicoDal`).
- Le frecce, e la variazione nella lista, ci sono solo se il periodo prima è conosciuto dall'inizio (una
  settimana di margine): se no l'aumento sarebbe finto. Senza frecce spariscono la frase e il posto vuoto.

### L'elenco delle corse
- Un giorno con più corse sta in un riquadro suo, con il totale, e dentro le corse vanno in ordine di ora
  (riscaldamento, lavoro, defaticamento). Se a una manca la distanza il totale è «—».
- La riga porta il nome dell'allenamento assegnato, senza codice. I nomi automatici («Corsa da Garmin · dom
  20 dic») no: ripetono il giorno, e troncati nascondono il resto.

### Due corse, giro per giro
- Un giro si confronta con l'altro solo se è lo stesso lavoro (`confrontabili`): tipo non diverso e
  distanza entro il **5%** (mai meno di **20 m**), **oppure** durata entro **3 s**. La durata serve alle
  ripetute a tempo: chi migliora fa più metri. Altrimenti «—»; 6×400 contro 6×1000 ingannerebbe.
- Con un numero di giri diverso la tabella non c'è, e una frase dice perché.
- **Giri più lenti di 15:00 /km**: l'atleta è quasi fermo, quindi si mostra la durata al posto del passo.
- Riscaldamento, recuperi e defaticamento hanno lo scarto in grigio: più svelti non vuol dire meglio.
- I giri sono quelli già letti da `leggiCorseAnalisi`. I punti dei grafici no: li scarica il foglio quando si apre
  (`leggiDettagliCorsa`). Se mancano restano numeri e giri, e una frase dice di quale corsa mancano.

### Dove il codice è diverso dalla prima versione della spec
La spec è stata allineata il 22/12/2026; resta qui perché piano e resoconti citano la prima versione.
- Record «dell'anno» invece di «di sempre».
- Si leggono 84 giorni prima del periodo, non 42: servono alle soglie stimate e alla partenza della Forma.
- La finestra della soglia è di almeno 20 minuti, senza il tetto dei 30.
- La riga «Soglie» sta prima dell'elenco delle corse, non in fondo: sotto un anno di corse non la
  troverebbe nessuno.
- I due interruttori stanno in uno script a parte, non nel file della tabella.

## Trappole trovate
- 🔴 **Una soglia da corse facili ribalta tutto** (revisione finale). Bastava una corsa sola: chi correva
  sempre a 138 aveva «soglia 141», quindi ogni corsa facile in Z4–Z5, carico quadruplo e «Duro 100%».
  La FC massima scritta dal coach non cambiava niente, perché la soglia stimata vince sulle zone.
- 🔴 **La Forma partiva da zero** 42 giorni prima del periodo: a carico costante la Fitness saliva sempre,
  e la stessa atleta lo stesso giorno aveva una Forma diversa su 4 e su 26 settimane.
- 🔴 **«Poco storico» misurato dall'inizio del periodo**: su 26 settimane l'avviso compariva con cinque
  mesi di corse. Conta il giorno del valore mostrato, la fine.
- **I metri di una corsa senza durata** entravano nel passo medio e lo facevano più veloce del vero. Ora
  restano nel totale dei km e fuori dal passo.
- **Una verifica SQL deve reggere le righe vere**: appena un coach scrive una soglia, gli inserimenti di
  `verifica-soglie.sql` si fermerebbero sulla chiave doppia. Ogni caso toglie prima la riga del suo atleta,
  dentro la parte annullata.
- **«Più corse intense» è un consiglio sbagliato** per chi fa quasi solo ripetute: anche a lui manca la stima,
  perché la corsa solita è già dura. I testi dicono «sia facili sia intense».
- **Un filtro in lettura vale anche per l'esportazione**: sull'atleta non in rubrica «Esporta CSV» restava, e
  avrebbe scaricato la squadra intera con zero sedute. Ora il bottone non c'è.
- **Fixture sempre uguali nascondono gli errori**: i test usavano corse tutte a 150 con massima 175, cioè
  l'atleta che non deve avere una soglia. Per provarla serve un medio vero ogni tanto.
- **Mai una serie di zeri.** `serieForma` torna `punti: null` con un `motivo` (`senzaSoglie`,
  `nessunCarico`), e `lato.js` aggiunge `troppeSenzaFc`. La prima versione dava Forma 0 a chi non aveva dati.
- **«Senza FC» e «senza soglie» sono due cose.** Con la FC ma senza soglie mancano le zone, non la
  fascia (`zoneNonStimate`): la frase deve dirlo.
- **La fascia che si stacca a metà corsa**: un km senza FC va nella zona della FC media. Prima quei
  minuti si perdevano e il carico era una frazione del vero.
- **Un confronto con `null` è sempre falso**: `statoForma(null)` rispondeva «In equilibrio».
- **Le 1000 righe di Supabase**: la risposta è tagliata senza dirlo. Tutte le letture vanno a pagine con
  un ordine stabile (giorno e poi la chiave), se no due pagine si pestano.
- **Lettura fallita non è «nessuna corsa»**: `guasto` è vero solo per un errore, non per la tabella che
  non c'è. La pagina lo dice e offre «Riprova».
- **Soglie non lette**: il foglio spegne i campi e non offre «Salva», o il coach cancellerebbe valori che
  non ha visto. Senza modifiche non si salva: il database rifirmerebbe la riga a suo nome.
- **Lista e singolo devono dare la stessa Forma**: `lato.js` guarda solo da 84 giorni prima anche se ha
  letto un anno. Un test confronta i due (`latoCorsa.test.js`).
- **La corsa Apple doppione di una Garmin** (`dati.doppioneDi`) si conta una volta sola.
- **Due corse dello stesso giorno** si ordinano con `inizio`, dalla prima all'ultima.
- **`da` è un id, non un'email**: l'atleta può leggere la sua riga, e l'email del coach sarebbe uscita.
  Il nome si cerca all'apertura del foglio (`leggiAutore`); per sé si legge «te». `da` e `aggiornato_il`
  li scrive il trigger, il client non li manda mai.
- **Nella verifica SQL** un rifiuto vale solo se è lo stato 42501: la prima versione scambiava la chiave
  doppia per un rifiuto della policy.
- **Demo** (`src/demoSemi.js`): le corse sono di Sara, Marco, Luca, Giulia ed Elena; Sofia e Paolo no,
  hanno un'altra storia. Una corsa su quattro è un medio e le altre sono facili: senza corse dure non c'è
  soglia, né stato. Un test controlla stati, quota facile e Forma per ogni giorno della settimana. Chi cambia i semi alza `VERSIONE_SEME`, o si vede la demo vecchia. Per
  guardarla: `npm run demo`, poi `/report/at-sara?periodo=8&categoria=Running`.

## Gli interruttori
Due righe di `funzioni_app`, scritte da `tools/analisi-corsa-interruttore.sql`:
- `analisi_corsa`: parte su `admin` (i coach vedono i riquadri di sempre), poi `tutti`, con la riga
  commentata nello stesso file. Riga assente = spenta. L'app la legge una volta per avvio.
- `analisi_corsa_atleta`: **spenta**, e nessuna schermata la legge. È solo l'aggancio per far vedere
  l'analisi all'atleta, in futuro, dietro un paywall. Accenderla oggi non fa niente.

## Senza la tabella `soglie_atleta`
Il resto funziona: valgono le stime, senza errori né avvisi. Il foglio «Soglie» si apre, ma salvando
dice «Le soglie non si possono ancora salvare: manca la tabella nel database.»

## Passi del committente, in ordine
La migrazione è **approvata** (21/12/2026, «Sì, approvo») e **da applicare a mano**: al 22/12/2026
non risulta applicata.
1. Aprire l'SQL editor di Supabase e controllare che l'indirizzo contenga `riyqtcssllupakjtoehj`: i
   progetti sono due, e questo è quello di produzione.
2. Eseguire `supabase/schema/soglie_atleta_2026-12-21.sql`.
3. Eseguire `tools/verifica-soglie.sql`. Deve finire con «TUTTI I CONTROLLI DELLE SOGLIE SONO PASSATI» e
   non lascia tracce. «Dati mancanti» non è un guasto della tabella: servono due coach non admin (oltre
   al demo) e un atleta che non sia staff, e se mancano la verifica non prova niente.
4. Più avanti, quando si vuole provare la funzione: `tools/analisi-corsa-interruttore.sql` (accende per
   gli admin). Non dipende dalla tabella. Si vede solo dove c'è già il codice: il sito dopo `app:main`,
   le app con il prossimo aggiornamento.

**Tornare indietro**: `supabase/schema/soglie_atleta_2026-12-21_indietro.sql` cancella la tabella, il
trigger e le soglie scritte dai coach; l'app torna da sola alle stime. Per spegnere solo la funzione
basta la riga «SPEGNERE» dello script dell'interruttore.

Backup notturno: `soglie_atleta:athlete_id` è già nell'elenco di `db-backup.yml` e diventa attivo con il
prossimo `app:main`; finché la tabella non c'è il job la salta con un avviso.

## Il dito sul foglio delle due corse (23/12/2026)
Segnalato dal committente: il foglio ballava a destra e sinistra e sui grafici il dito non scorreva.
- **Corpo del foglio solo in verticale**: `overflow-x-hidden overscroll-y-contain touch-pan-y`. Con
  `overflow-y-auto overscroll-contain` l'asse orizzontale diventa `auto` con `contain`, e iOS può farlo
  rimbalzare di lato anche se niente sborda (nel browser del Mac non si vede: da confermare sul telefono).
- **`src/useCursoreTocco.js`** muove il punto col dito: il verso si decide nei primi 6 px, in orizzontale
  il gesto resta al grafico, in verticale scorre la pagina. Gli eventi pointer servono solo a mouse e penna.
- 🔴 **Niente che compaia sopra un grafico mentre lo si tocca**: «Torna alla media» era una riga nuova
  sopra ognuno e al primo tocco li spostava di 5, 49, 93 e 137 px. Ora sta in `SottoTraccia`, che tiene il posto.

## Rimasto da fare (minori rinviati)
Numeri:
- La finestra delle stime è di 85 giorni, non 84. Due picchi sbagliati ma vicini si confermano a vicenda.
- Limiti dello stato, quarto senza FC, scala del carico, 80% e 11% della soglia, zone sulla sola FC
  massima: da riguardare sui dati veri.

Schermata:
- «Vedi la corsa» aperto da qui mostra «Garmin» senza il modello dell'orologio.
- Due corse: scarti di 2–3 s su giri corti possono essere solo errore di misura.
- Foglio «Dal… al…»: Esc con il calendario aperto chiude tutto il foglio.
- Foglio «Soglie»: unità non dette dallo screen reader, e una sessione scaduta sembra un problema di rete.
- Cambiando periodo le letture della sezione partono due volte (nessun numero sbagliato).
- Cambiando confronto la pagina torna in cima.
- Due periodi liberi con lo stesso numero di settimane danno lo stesso nome al CSV.

Verifiche:
- Test che mancano: confini esatti delle zone, media pesata sul tempo della FC di soglia, colore e verso
  delle frecce, un secondo salvataggio delle soglie dopo un errore.
- `tools/verifica-soglie.sql` non prova l'admin che scrive senza seguire l'atleta.
- Mai visti nel browser, solo nei test: un giro oltre 15:00 /km, troppe corse senza
  FC, il confronto senza corse, il foglio delle due corse quando mancano i punti dei grafici.
