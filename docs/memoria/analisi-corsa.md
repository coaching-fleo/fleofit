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
  del confronto, quattro caselle, Forma, km a settimana per zona, intensità, record, riga «Soglie»,
  elenco delle corse.
- **La squadra**: `/report?periodo=8&categoria=Running` → `ListaCorsaSquadra`. Chi ha corso nel
  periodo, prima chi è più carico; tocco = il suo report, «Confronta» = due atleti.
- Parametri dell'URL: `periodo` (4, 8, 12, 26) oppure date libere `da` e `a`, `categoria`, e `con` =
  `prima` | `anno` | `<id atleta>`. Si scrivono solo con `percorsoReport` di `periodoReport.js`.
  `con` sparisce se si cambia categoria; un id sconosciuto, o l'atleta stesso, si ignora.
- «Due corse» non sta nell'URL: si scelgono dall'elenco e la card compare in alto.

Con l'interruttore spento la categoria Corsa mostra i riquadri di sempre di `AnalisiPeriodo`.

## I file
| File | Cosa fa |
|---|---|
| `src/lib/analisiCorsa.js` | tutti i numeri, logica pura: zone, carico, Forma, soglie stimate, record, intensità, stato |
| `src/lib/analisiCorsaDb.js` | le letture (`garmin_attivita`, `apple_attivita`, corse assegnate), a pagine |
| `src/lib/corsaSquadra.js` | la lista di squadra: date, letture a gruppi, righe, `troppeSenzaFc` |
| `src/lib/soglieDb.js` | legge e salva `soglie_atleta` |
| `src/lib/periodoReport.js` | periodo, date libere, confronto nell'URL (per tutto il Report) |
| `src/components/corsa/analisi/lato.js` | `calcolaLato`: un calcolo solo per l'atleta, l'altro periodo e l'altro atleta |
| `src/components/corsa/analisi/*.jsx` | sola presentazione, tranne `SezioneCorsaAtleta` e `ListaCorsaSquadra` (letture) |

La futura schermata dell'atleta deve riusare `analisiCorsa.js` e `lato.js`, non rifare i conti.

Tutto è pigro (`lazy()` da `AnalisiPeriodo`): niente deve entrare nell'avvio né nel Report della
settimana. Per questo `AnalisiPeriodo` scrive a mano il nome dell'interruttore
(`INTERRUTTORE_ANALISI_CORSA`) invece di importarlo da `analisiCorsa.js`; un test controlla che i due
nomi coincidano. Pesi misurati il 22/12/2026: `SezioneCorsaAtleta` 44,4 KB, `ListaCorsaSquadra` 8,7.

## Decisioni e perché

### Carico, Forma e stato
- **Carico = TRIMP di Edwards diviso 2,4** (`EDWARDS_PER_PUNTO`). Edwards è minuti in zona × peso
  1–5: un'ora in zona 4, cioè alla soglia, fa 240. Diviso 2,4 fa **100**, come il TSS di TrainingPeaks.
- **Perché conta**: i limiti dello stato sono quelli di TrainingPeaks, pensati per quella scala. La
  prima versione usava Edwards grezzo: nella demo Giulia era a −158 e Marco a −155, e chiunque si
  allenasse bene risultava «Troppo carico». Se si cambia la scala si cambiano anche i limiti, insieme.
- **Limiti** (`statoForma`): sotto −20 «Troppo carico», sotto −5 «In carico», sopra +10 «Fresco», in
  mezzo «In equilibrio». Senza Forma lo stato è `null`: nessuna pillola.
- **Forma = Fitness (42 giorni) − Fatica (7 giorni)**, calcolata da 42 giorni prima del periodo.
  «Poco storico» se la corsa con FC più vecchia non è ad almeno 28 giorni prima dell'inizio.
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
- Lista: al massimo 3 atleti letti insieme (6 richieste, Garmin e Apple).
- **Record «dell'anno», non «di sempre»**: si leggono 365 giorni fino alla fine del periodo, e un «di
  sempre» da un anno di dati sarebbe inventato.
- **Corse programmate fatte**: si giudicano sul giorno dell'assegnazione, `completed_date`
  (`workouts.date` solo se manca). Spostando un allenamento cambia solo il primo.
- «Nel passo chiesto» compare solo con almeno 3 corse giudicate.
- L'ACWR della tabella generica, con le date libere, si conta sull'ultima settimana **intera**: due
  giorni contro quattro settimane piene direbbero «scarico».

### Due corse, giro per giro
- Un giro si confronta con l'altro solo se è lo stesso lavoro (`confrontabili`): tipo non diverso e
  distanza entro il **5%** (mai meno di **20 m**), **oppure** durata entro **3 s**. La durata serve alle
  ripetute a tempo: chi migliora fa più metri. Altrimenti «—»; 6×400 contro 6×1000 ingannerebbe.
- Con un numero di giri diverso la tabella non c'è, e una frase dice perché.
- **Giri più lenti di 15:00 /km**: l'atleta è quasi fermo, quindi si mostra la durata al posto del passo.
- Riscaldamento, recuperi e defaticamento hanno lo scarto in grigio: più svelti non vuol dire meglio.
- I giri sono quelli già letti da `leggiCorseAnalisi`: nessuna seconda lettura.

### Dove il codice è diverso dalla spec
- Record «dell'anno» invece di «di sempre».
- Si leggono 84 giorni prima del periodo, non 42: servono alle soglie stimate.
- La finestra della soglia è di almeno 20 minuti, senza il tetto dei 30.
- La riga «Soglie» sta prima dell'elenco delle corse, non in fondo: sotto un anno di corse non la
  troverebbe nessuno.
- I due interruttori stanno in uno script a parte, non nel file della tabella.

## Trappole trovate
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
- **Due corse dello stesso giorno** si ordinano con `inizio`.
- **`da` è un id, non un'email**: l'atleta può leggere la sua riga, e l'email del coach sarebbe uscita.
  Il nome si cerca all'apertura del foglio (`leggiAutore`); per sé si legge «te». `da` e `aggiornato_il`
  li scrive il trigger, il client non li manda mai.
- **Nella verifica SQL** un rifiuto vale solo se è lo stato 42501: la prima versione scambiava la chiave
  doppia per un rifiuto della policy.
- **Demo** (`src/demoSemi.js`): le corse sono di Sara, Marco, Luca, Giulia ed Elena; Sofia e Paolo no,
  hanno un'altra storia. Chi cambia i semi alza `VERSIONE_SEME`, o si vede la demo vecchia. Per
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

## Rimasto da fare (minori rinviati)
Numeri:
- `numeriPeriodo`: una corsa con la distanza ma senza durata rende il passo medio più veloce del vero.
- «Poco storico» si misura dall'**inizio** del periodo: su 26 settimane può comparire anche con mesi di corse.
- La finestra delle stime è di 85 giorni, non 84. Due picchi sbagliati ma vicini si confermano a vicenda.
- Limiti dello stato, quarto senza FC e scala del carico: da riguardare sui dati veri.

Schermata:
- La freccia delle caselle non dice «in aumento» o «in calo» a chi usa lo screen reader.
- Nella lista: nomi lunghi tagliati a 375 px; per un periodo passato non è scritto che lo stato è
  quello di fine periodo.
- «Vedi la corsa» aperto da qui mostra «Garmin» senza il modello dell'orologio.
- Due corse: scarti di 2–3 s su giri corti possono essere solo errore di misura.
- Foglio «Dal… al…»: Esc con il calendario aperto chiude tutto il foglio, e il bottone non dice allo
  screen reader la data scelta.
- Foglio «Soglie»: unità non dette dallo screen reader, e una sessione scaduta sembra un problema di rete.
- Cambiando periodo le letture della sezione partono due volte (nessun numero sbagliato).
- Cambiando confronto la pagina torna in cima.
- Due periodi liberi con lo stesso numero di settimane danno lo stesso nome al CSV.

Verifiche:
- Test che mancano: confini esatti delle zone, media pesata sul tempo della FC di soglia, colore e verso
  delle frecce, un secondo salvataggio delle soglie dopo un errore.
- `tools/verifica-soglie.sql` non prova l'admin che scrive senza seguire l'atleta.
- Mai visti nel browser, solo nei test: un giro oltre 15:00 /km, la tabella dei giri con la colonna
  «Scarto», troppe corse senza FC, il confronto senza corse.
