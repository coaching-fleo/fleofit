# Il report settimanale del coach

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-vicies. Il report settimanale del coach (01/09/2026)

Richiesta del committente: «favorire il più possibile la figura del coach», con un
report settimanale **visionabile unicamente dal coach**. È BACKLOG #27 («Coach
Copilot»), che l'analisi del 24/08 dava come l'unica delle tre idee di prodotto
senza blocchi — e infatti non richiede nessuna migrazione: **tutto il report esce
da due letture su tabelle esistenti**.

### Il problema, in una riga
L'app diceva al coach cosa succede **oggi** (la Home) e com'è andato **un** atleta
(la scheda). Non diceva mai com'è andata **la settimana della squadra**, che è la
domanda su cui si programma quella dopo: chi richiamare, chi scaricare, chi
caricare si ricavavano aprendo una scheda alla volta e tenendo a mente i numeri.

### Cosa c'è, nell'ordine in cui sta in pagina
> ⚠️ **Storia**: dal 29/12/2026 la pagina è quella di «9-squadra», in fondo a questo file. Le regole sui numeri
> qui sotto valgono ancora.

1. **La testata** con il navigatore di settimana (indietro senza limiti, avanti
   fino a quella corrente e non oltre). ⚠️ La riga «Settimana 36 · 31 ago – 6 set»
   sta **sotto** i bottoni e non in mezzo: vedi le due trappole qui sotto.
2. **L'eroe**: l'aderenza della squadra, la barra, e **una frase** che dice cosa
   farne («Aderenza 63%, carico in salita. · 2 da richiamare · 2 da scaricare ·
   3 senza programma la prossima settimana»). È la sola cosa che si legge da
   lontano — Regola dell'Eroe Unico.
3. **Il bento dei tre numeri**: Volume, Carico, RPE medio, ognuno con lo scarto
   sulla settimana precedente **solo quando è confrontabile**.
4. **La fascia «Da fare adesso»**, l'unica cornice colorata della pagina, che
   filtra la lista con un tocco.
5. **Atleta per atleta**: verdetto, il perché, e i numeri su cui verificarlo.
6. **Mix della settimana** per corsia, derivato dai dati.
7. **Settimana prossima**: chi non ha ancora niente, con «Assegna» per riga e
   «Crea workout» — è l'unica sezione che guarda avanti.
8. **Cosa ti hanno detto** (note e vocali della settimana) e **In pausa**.

### 🔴 LE TRE REGOLE CHE TENGONO ONESTI QUESTI NUMERI
Sono in testa a `src/lib/reportSettimanale.js` e sono la ragione per cui quel file
esiste invece di essere quattro righe dentro la pagina.

1. **L'aderenza si misura sulla parte TRASCORSA della settimana.** È la trappola
   già documentata in `rigaAtleta.js`: gli assegnati comprendono i giorni ancora
   da venire, quindi **il lunedì mattina sono tutti a 0/5**. Un verdetto «aderenza
   bassa» legato alla frazione piena accenderebbe un allarme su tutta la squadra
   ogni lunedì, cioè quando non è successo ancora niente — e un allarme che si
   accende sempre smette di essere letto. Ciò che resta in programma si dichiara
   a parte (`daVenire`), e il verdetto di quel caso è **«Da iniziare»**, non
   «Senza programma»: quattro allenamenti da giovedì *sono* un programma.
2. **Il carico esclude le sessioni senza RPE dichiarato, e lo DICE.**
   `parseNotesAndRpe` torna 5 dove il marcatore manca, e quel 5 entrerebbe nel
   prodotto minuti × RPE come se fosse una misura (§9-octies). Si somma solo ciò
   che l'atleta ha davvero segnato, e il totale porta il **`≈`** — lo stesso
   glifo del volume nel calendario (§9-octodecies), per la stessa ragione.
3. **Nessun numero si inventa per riempire una cella.** Rapporto di carico e
   scarto RPE tornano `null` quando i dati sotto non bastano, ed è la pagina a
   scrivere «—». Stessa lezione di `rpeAtteso` e `rpeDichiarato`.

### I due numeri che l'app non aveva mai detto
- **Il rapporto acuto/cronico** (`carico 3,03×`): il carico della settimana
  diviso la media delle ultime quattro. Sopra 1,5 è un salto, sotto 0,8 uno
  scarico. ⚠️ Torna `null` sotto `MINIMO_SESSIONI_CARICO` sessioni **misurate** o
  con meno di due settimane attive: con due sole sessioni saltarne una dimezza il
  riferimento e raddoppia il numero, e un «2,1» costruito così manda a scaricare
  un atleta che sta benissimo. Un atleta appena arrivato ricadeva esattamente lì.
- **Lo scarto fra RPE atteso e dichiarato**: `sections.intensity` — l'intensità
  che il coach ha scritto — contro l'RPE che l'atleta ha segnato dopo. **Nessuna
  altra schermata mette i due numeri uno accanto all'altro**, ed è l'unico
  segnale che dica se la programmazione sta chiedendo più di quanto voleva.

### ⚠️ Le cose da sapere prima di rimetterci mano
1. 🔒 **La guardia sul ruolo sta in DUE punti**: il redirect e il `return` prima
   del fetch. Toglierne uno solo non cambia niente a schermo — e lascia passare
   una versione che rimanda alla Home **dopo** aver scaricato le assegnazioni di
   tutta la squadra sul dispositivo dell'atleta. C'è un test che conta le query.
   ⚠️ È una guardia **di interfaccia**, non di sicurezza: i dati sono già protetti
   dalle policy RLS, e un atleta che chiamasse l'API riceverebbe le sue righe.
2. **Le soglie NON si riscrivono qui.** `GIORNI_FERMO` viene da
   `statisticheCoach.js` (la stessa che alimenta «Richiedono attenzione» nella
   Home) e `SOGLIA_STABILE` da `andamento.js`. Due soglie per lo stesso concetto
   darebbero due numeri diversi in due schermate, e **nessuno dei due sarebbe
   sbagliato da solo**.
3. **Il confronto con la settimana precedente si mostra solo a settimana finita**
   (`delta.confrontabile`): su una in corso confronta tre giorni con sette, e un
   «−58%» al mercoledì è aritmetica giusta e informazione falsa.
4. **«Senza programma» non entra nella fascia delle azioni.** A quella condizione
   risponde la sezione «Settimana prossima», che dice anche come rimediare: due
   allarmi per lo stesso atleta con due risposte diverse sono il modo in cui un
   allarme smette di significare qualcosa.
5. **Una lettura fallita ha uno stato suo.** Senza, zero righe si leggono come
   «questa settimana non si è allenato nessuno»: un guasto travestito da dato, il
   difetto peggiore possibile per una pagina su cui si programma (§9-quater).
6. **Chi è in pausa esce da ogni numero e resta nell'elenco in fondo**, come
   nella rubrica: è l'unico posto in cui il coach si accorge di averne messo in
   pausa uno e dimenticato (§9-decies).

### 🔴 I due difetti che solo la pagina a 375px ha mostrato
Nessun test li avrebbe presi, ed è la stessa lezione del conto alla rovescia del
cestino (§9-septdecies punto 7).
1. **La riga della settimana era troncata**: fra quattro bottoni tondi le
   restavano centoquaranta pixel, e «31 ago – 6 set» diventava «31 ago – …» —
   spariva cioè la data, l'unica cosa che dice quale settimana si sta guardando.
   Ora sta su una riga sua, a tutta larghezza.
2. **La meta della riga troncava il moltiplicatore di carico**: «5/5 · 6h 15 ·
   RPE 9 · carico…», e quel numero è la ragione stessa per cui quella riga porta
   «Da scaricare» ed è in cima alla pagina. Ora va a capo invece di troncare.

### Cosa NON è stato fatto, e perché
- **Nessuna notifica push «è pronto il report»**: sarebbe una modalità nuova di
  `send-reminders`, cioè il **deploy di una Edge Function condivisa con la web
  app in produzione** (§1.1). Stessa ragione per cui «Manda promemoria» non
  esiste (§9-nonies). Voce in BACKLOG.
- **Nessun export PDF del report**: `jspdf` è appena uscito dal chunk della
  scheda (§9-noviesdecies) e rimetterlo qui in testa rifarebbe lo stesso danno su
  un'altra pagina. Se servirà, va importato su richiesta come là.
- **Nessuna generazione automatica della settimana successiva.** La sezione
  «Settimana prossima» dice **chi** e porta dove si assegna, ma non compone
  niente da sé: farlo richiede di sapere cosa un atleta ha già fatto in termini
  di *risultato*, non solo di *fatto/non fatto* — cioè BACKLOG #25, che è
  congelato perché serve una tabella. Un generatore che non guarda i risultati
  produrrebbe programmazione plausibile e cieca, che è esattamente ciò che questa
  pagina esiste per evitare.

---


## 9-analisi. La pagina Analisi del desktop (13/10/2026)

> ⚠️ **Storia**: dal 29/12/2026 mappa, barre, caselle e tabella dell'Analisi non ci sono più («9-squadra»).
> `analisi.js` tiene periodi, aderenza per settimana e pause. CSV, Stampa e «Come sta» sono nella pagina nuova.

Accanto al report, solo desktop coach (`/analisi`). ⚠️ Prima di toccare una formula di
`reportSettimanale.js` sapere che `src/lib/analisi.js` la RIUSA: `settimanaReport`,
`parteTrascorsa`, `caricoDi`, `rapportoCarico`, `storicoCronico`, `scartoRpeDi`. Il test
«ACWR identico a quello del report settimanale» in `analisi.test.js` lega i due numeri.

Le cose da sapere:
- Le celle della mappa hanno quattro stati: `ok`, `vuota` (niente assegnato), `prima`
  (prima della prima assegnazione caricata), `pausa`. La pausa vale dalla data del
  marcatore in poi: le pause **già finite** non lasciano traccia nel dato, quindi le loro
  settimane contano come normali.
- Il periodo di confronto finisce lo stesso giorno della settimana di oggi
  (`periodoPrecedente`): così una settimana in corso si confronta con una pari.
- «Atleti attivi» al posto di «atleti fermi»: fermo è una fotografia di oggi, e su un
  periodo non si confronta.
- I minuti per categoria sono minuti, non carico: il carico esclude le sedute senza RPE.

### Fase 2 (13/10/2026): storico di un esercizio, CSV, stampa
- **Storico di un esercizio** (solo con un atleta scelto): `src/lib/storicoEsercizio.js`.
  Due colonne che non si mescolano: il PRESCRITTO (dal workout, coi parser di
  `reportAtleta.js`: `numero` è esportato apposta) e il DICHIARATO (i `risultati` di
  `note_estratte`, citati parola per parola). Copre le righe caricate per il periodo.
- **CSV** (`src/lib/esportaCsv.js`): punto e virgola, virgola decimale, BOM — è per Excel
  italiano. ⚠️ Nei test `Blob.text()` toglie il BOM: lo si controlla nei byte.
- **Stampa**: `print:hidden` su barra laterale e bottoni, `print-color-adjust: exact` in
  `index.css` perché il tema è solo scuro. Non verificata a occhio: il browser di prova non
  mostra l'anteprima di stampa.

### Report desktop (13/10/2026)
Sul desktop (solo coach) `WeeklyReport` e `AthleteReport` cambiano disposizione, non
contenuto: testata `TestataReportDesktop` e due colonne (`data-disposizione="desktop"`).
⚠️ I pezzi sono costanti JSX scritte una volta: chi aggiunge una sezione la mette in
ENTRAMBE le disposizioni, o sparisce da una delle due senza errori. I test «versione
desktop» in `ReportSettimanale.test.jsx` e `ReportAtleta.test.jsx` controllano le due strade.

### «Come sta» in Analisi (13/10/2026)
Colonna della tabella, grafico settimanale e colonna del CSV, dalle risposte di «Come stai
oggi» (`come_stai`, vedi `scheda-workout.md` §9-come-stai). Non dipende dal filtro di
categoria: è com'era l'atleta, non la seduta. Senza tabella la lettura torna `[]` e tutto è «—».

## 9-regole-e-periodo. Regole del coach, recap dall'orologio, Analisi dentro il Report (16–18/12/2026)

Spec: `docs/superpowers/specs/2026-12-16-regole-report-e-recap-design.md` e
`docs/superpowers/specs/2026-12-17-report-e-analisi-insieme-design.md`. Provato prima
nella copia `fleofit-app-prove-recap`, portato in `app` il 18/12/2026.

### Le regole del report le decide il coach
- Le soglie del blocco «Prossima settimana» (ACWR alto/basso, aumento massimo, aderenza
  alta/bassa, scarto RPE, giorni per «trascurato») e le indicazioni spente sono **del
  coach**, non costanti. Logica in `src/lib/regoleReport.js` (`normalizzaRegole`,
  valori iniziali uguali a quelli di prima), lettura e scrittura in `regoleReportDb.js`,
  hook `src/useRegoleReport.js` (copia sul dispositivo `pushfit_regole_report_<uid>`).
- Stanno nella tabella `regole_coach` (trentunesima eccezione, ✅ **applicata a mano il
  18/12/2026**; ✅ `tools/verifica-regole.sql` passata il 18/12/2026; `supabase/schema/regole_coach_2026-12-16.sql` e `…_indietro.sql`). Senza la
  tabella (`manca`) l'app usa i valori iniziali e il foglio lo dice; non salva niente
  sul server. Nel backup notturno (`regole_coach:coach`).
- Il foglio `FoglioRegoleReport` si apre **solo dal report**: il tondo «Regole» nel
  blocco e nella testata (telefono e desktop). Decisione del committente: non in
  Impostazioni. Blocca lo scorrimento sotto (`useScorrimentoBloccato`).
- ⚠️ Dal 21/12/2026 il foglio è la **versione col righello** (v3 di `ProveRegole.jsx`,
  scelta il 18/12 nella copia `fleofit-app-prove-recap` ma rimasta lì: in app era entrato
  il foglio a stepper). Elenco di sei voci → dettaglio con interruttore, un `Righello` per
  numero, valore scrivibile a mano, esempio che cambia. Passi più fini di `LIMITI`
  (`PASSO`), compatibili con le colonne (`numeric(3,2)`, `scarto_rpe` un decimale).
  Provato sul telefono dal committente il 21/12/2026.
- `reportSettimanale.js` e `reportAtleta.js` prendono `regole`. Se il coach ha spento
  l'indicazione che sarebbe scattata, compare una card neutra «Nessuna indicazione
  accesa», mai un complimento al posto dell'avviso.
- Il blocco «Prossima settimana» (`ProposteSettimana`) è la versione C compatta scelta
  dal committente: gradiente giallo, icona nel colore del tono, motivo **sempre
  visibile** (niente «Perché?»: «meglio che si veda tutto subito»), le altre indicazioni
  sotto un filo.

### Il recap dall'orologio
- (dal 26/12/2026 `RecapOrologioUI` non c'è più: «9-riquadri».) `src/lib/recapOrologio.js`: nel report atleta, recap di Garmin e
  Apple Watch per settimana, giorni scelti o allenamenti scelti. Un'attività abbinata a
  un workout (`athlete_workout_id`) non è mai «fuori programma»; il passo esce solo dalle
  corse con una durata; totale a zero = «—».
- In modalità Allenamenti c'è una card per allenamento con **tutti** i numeri (richiesta:
  «non voglio solo media»), cadenza compresa, e «Grafico, giri e parziali» che carica
  pigro `components/corsa/DettagliCorsa.jsx` (estratto da `FoglioCorsaGarmin`).

### Analisi sta dentro il Report: lo zoom nel tempo (17/12/2026)
> Dal 29/12/2026 valgono ancora scelta del periodo, indirizzi e rimandi; i grafici diversi sui periodi lunghi no,
> e «Regole» c'è per ogni periodo («9-squadra»).

- In testata al report c'è `SceltaPeriodo` (`ReportUI.jsx`): **Settimana · 4 · 8 · 12 ·
  26 sett**. Il periodo sta nell'URL: `/report?periodo=8`, `/report/:id?periodo=8`,
  più `&categoria=`. Percorsi solo con `src/lib/periodoReport.js` (`percorsoReport`).
- Su un periodo lungo spariscono frecce, Regole e «Prossima settimana» (parlano di una
  settimana), e al posto della settimana c'è `components/AnalisiPeriodo.jsx`, **pigro**:
  i grafici che erano della pagina Analisi. Funziona anche **sul telefono** (prima
  Analisi era solo desktop): riquadri in colonna, mappa che scorre di lato, tabella che
  diventa `ListaAnalisi`; CSV e Stampa solo desktop.
- Toccare un atleta apre `/report/<id>?periodo=<stesso>`. Nel report di un atleta la
  casella «Atleti attivi» non c'è (direbbe «1 su 1»).
- `/analisi` resta solo come rimando (`percorsoDaAnalisi`), per segnalibri e app già
  sugli Store. «Analisi» è uscita dalla barra in alto; il riquadro della Home si chiama
  «Andamento» e apre `/report?periodo=8`.
- Altri accessi al report: la voce **Report** in Libreria e il bottone **Report** nella
  scheda atleta, sotto «Come sta andando» (`BottoneReport` in `SchedaAtletaUI`).

### I tre minori della revisione, corretti il 18/12/2026
- **Regole non lette**: `useRegoleReport` dà `lettura` ('ok' dal database o dalla copia
  sul dispositivo, 'in_corso', 'fallita'). Con 'fallita' il foglio non mostra Salva e
  lo dice; mentre legge, Salva è spento. Il foglio ha `key={lettura}`: se le regole
  arrivano a foglio aperto, riparte da quelle vere. Prima partiva dai valori iniziali
  e Salva li scriveva sopra quelli veri.
- **Orologio non letto**: `leggiAttivitaPeriodoEsito` dà anche `guasto` (una lettura
  fallita, non la tabella che non c'è ancora). Il recap lo dice in arancio invece di
  «Nessun dato dall'orologio».
- **Seduta fatta in un altro giorno**: resta nella settimana in cui era programmata
  (come aderenza e carico), ma il recap legge l'orologio anche 14 giorni prima e dopo
  (`finestraAttivita`), così la sua attività abbinata c'è; la card dice «fatto <giorno>»
  (`fattoIl`). Le attività libere restano solo quelle dentro la settimana.

## 9-analisi-corsa. La corsa nel Report, date libere e confronto (22/12/2026)

Tutto in `analisi-corsa.md`: leggerlo prima di toccare `components/corsa/analisi/`. Qui solo ciò
che riguarda il Report intero.
- Sul periodo lungo con la categoria Corsa (`&categoria=Running`) il report mostra
  `SezioneCorsaAtleta` (un atleta, da `AnalisiPeriodo`) o `ListaCorsaSquadra` (la squadra, da
  `WeeklyReport`), se l'interruttore `analisi_corsa` è acceso. Spento: le tre colonne.
- **Date libere per tutto il Report**: «Dal… al…» in `SceltaPeriodo`, `?da=&a=` nell'URL, al massimo 52
  settimane. Vincono su `periodo`. Si leggono solo con `leggiIntervallo` di `periodoReport.js`.
- **Testata sul telefono** (22/12/2026): sui periodi lunghi in cima resta fermo solo il nome; periodo e
  scelta scorrono via, perché fermi occupavano un quarto dello schermo. `SceltaPeriodo` sta su una riga sola:
  «4 · 8 · 12 · 26 sett · Dal… al…»; le date scelte le scrive la testata, il bottone le dice solo a voce.
- Con le date libere la prima e l'ultima settimana sono tagliate alle date scelte
  (`settimaneIntervallo`), ma l'ACWR si conta sull'ultima settimana intera.
- `?con=` (il confronto) è solo della corsa di un atleta: cambiando categoria sparisce.

## 9-riquadri. Il report di un atleta (26/12/2026, a tre colonne dal 29/12/2026)

`/report/:id` è **una pagina sola, uguale per ogni periodo** (settimana, 4–26 settimane, date libere).
Scelta del committente fra tre proposte, dopo due bocciature: i capitoli a pillole («confusionario») e
la copia di un reel con oggetti disegnati (per lui sono emoji). Prima la settimana e i periodi lunghi
avevano due grafiche diverse, e gli sembrava un errore. Il report della **squadra** è uguale dal 29/12/2026 («9-squadra»).
- **Dal 29/12/2026 i quadrati non ci sono più**: sul computer erano dodici riquadri tutti uguali, senza niente
  che guidasse l'occhio («questi quadratoni non si possono vedere»). Scelta fra tre proposte (elenco e
  grafico, linea del tempo): **tre colonne**, `TreColonne.jsx`, una sotto l'altra sul telefono.
- **Ordine**: «Cosa fare» con la gara; Allenamento (guida: Carico), Recupero (Sonno), Corsa e forza (Chilometri),
  ognuna col suo grafico grande e gli altri numeri in righe; «Seduta per seduta». Tutto **sempre allo stesso
  posto**: un dato che manca è «—» col perché, la riga non sparisce.
- **`GraficoGrande`**: scala tonda (`scala.js`) e il valore toccato in una riga fissa. Col dito il valore resta
  quando si alza, col mouse torna all'ultimo dato.
- Sotto i 1100px a tre colonne (iPhone Duo aperto) la frase va sotto il numero e le righe perdono il disegno:
  affiancata, tagliava l'unità («6,9 o…»).
- 🔴 **Sonno, battito e variabilità**: una settimana con meno di tre giorni di orologio non fa media, quindi a inizio
  settimana il numero grande è della **scorsa**, e la frase lo dice (`fraseOrologio` in `quadro.js`). Il grafico invece
  mostra anche la settimana in corso: senza la frase i due numeri sembravano contraddirsi.
- **File**: `components/report/` (`ReportUnico`, `TreColonne`, `GraficoGrande`, `Pezzi`, `Grafici`, `useQuadroAtleta`,
  `useGara`), conti puri in `lib/riquadri/` (`quadro.js` li mette insieme).
- 🔴 **«Cosa fare» è `consiglioDi` (`consiglio.js`): una cosa sola, la più urgente**, e rispetta le Regole
  del coach, soglie e interruttori. Una regola spenta che scatterebbe dà «Nessuna indicazione accesa»,
  mai una lode. Una regola nuova va aggiunta in `scattate` e nella tabella di `consiglio.test.js`.
- **Un tocco apre il dettaglio** (`CorniceFoglio`). In «Tempo» le attività dell'orologio una per una con
  tutti i numeri, anche fuori programma (richiesta: «non voglio solo media»), e «Grafico, giri e
  parziali» delle corse; in «Chili» lo storico di un esercizio. Entrambi pigri.
- 🔴 **La fonte resta in pagina** (`Fonte` in `TreColonne.jsx`): la vogliono le linee guida di Garmin.
- La corsa (`&categoria=Running`) si apre da «Corse» e «Chilometri»; con `analisi_corsa` spento il link
  mostra le tre colonne.
- **Tolti**: l'elenco di tutti i movimenti con ripetizioni e metri, le altre indicazioni oltre la prima, il
  recap a giorni scelti; sui periodi lunghi le categorie, «Esporta CSV» e «Stampa» (restano nella corsa).

## 9-squadra. Il report della squadra a tre colonne (29/12/2026)

Richiesta del committente: «ora fai il report della squadra nello stesso stile». `/report` è **una pagina sola per
ogni periodo** (`SquadraUnica.jsx`), come quella dell'atleta: prima la settimana erano sessanta righe alte e i
periodi lunghi una grafica tutta diversa.
- **Ordine**: «Cosa guardare» (quanti, e il bottone che filtra l'elenco); tre colonne — Allenamento (guida:
  allenamenti fatti), Atleti (si sono allenati, poi da richiamare, da scaricare, aderenza bassa, puoi caricare),
  Tempo (ore, poi le quattro categorie); Settimana prossima, Come sta la squadra, Cosa ti hanno detto; in fondo
  gli atleti uno per uno: tabella ordinabile sul computer, righe sul telefono, venti alla volta.
- 🔴 **Due specie di numeri, non si mescolano** (in testa a `lib/riquadri/squadra.js`): quello che è successo nel
  periodo segue la categoria scelta; **chi guardare** è il verdetto di `reportSettimanale` sull'**ultima settimana**
  e guarda sempre tutti gli allenamenti. Filtrando Hyrox, chi corre soltanto non diventa «da richiamare».
- La settimana in corso si confronta con quella prima **ferma allo stesso giorno** (`settimanaPrima`); il carico
  (ACWR) si conta sull'ultima settimana intera, anche con le date libere.
- **Una lettura sola** (`useQuadroSquadra`): indietro almeno `FINESTRA_STORICO` giorni, avanti una settimana (quella da
  programmare), a pagine da mille (`lib/assegnazioniPeriodo.js`). L'atleta non legge niente: la guardia è in
  `WeeklyReport`, che non monta `Pagina`.
- La **categoria** sta nell'URL anche sulla settimana (`/report?categoria=Gym`); `percorsoReport` la toglierebbe, la
  rimette `vai` in `WeeklyReport`. Corsa su un periodo lungo apre `ListaCorsaSquadra` se `analisi_corsa` è acceso; dalla
  settimana ci si va dalla riga «Corsa», «Apri l'analisi della corsa» (diventano date libere).
- «Settimana prossima» sparisce sulle settimane lontane: programmare il passato non è un'azione.
- Statistiche d'uso: `report_aperto` «settimanale» a ogni apertura, più «analisi» quando il periodo è lungo.
- **File**: `components/report/` (`SquadraUnica`, `ElencoSquadra`, `useQuadroSquadra`, e in comune con l'atleta
  `TreColonne`, `Pezzi`, `Grafici`), conti in `lib/riquadri/squadra.js`, CSV in `lib/esportaTabella.js`.
- **Tolti**: mappa atleti per settimane (ora è la striscia «Andamento» di ogni riga), mix per categoria a barre
  impilate, e `BarreImpilate`, `Mappa`, `Striscia` di `components/grafici/`. `AnalisiPeriodo` è solo la corsa di un atleta.

## 9-lista-atleti. Tutti gli atleti accanto al report (29/12/2026)

Richiesta del committente: «voglio vedere sulla sinistra anche la lista di tutti gli atleti, però se fossero troppi
metti una ricerca per non fare una lista infinita»; «per il mobile vedi tu, più o meno la stessa cosa».
- `components/report/AtletiReport.jsx` è una **route di layout** (in `App.jsx`) intorno a `/report` e `/report/:id`: cambiando
  atleta la lista resta montata, con la ricerca e lo scorrimento. Dentro `AthleteReport` si rimonterebbe a ogni tocco
  (`key={id}`).
- **Da 1200px** colonna a sinistra, ferma mentre la pagina scorre, alta al massimo quanto la finestra: scorre solo
  l'elenco. **Sotto** (telefono, iPhone Duo aperto) il tasto «Scegli un atleta» apre la stessa lista in un foglio.
- La ricerca c'è da nove atleti in su (`SENZA_RICERCA` in `listaAtleti.js`): parole in qualunque ordine, senza accenti.
- Si passa all'altro atleta con lo **stesso periodo** (`percorsoStessoPeriodo`) e la **stessa settimana**: le settimane indietro
  stanno nella cornice (`useScartoReport`), non più nelle due pagine. Fra un atleta e l'altro la storia si sostituisce,
  così «indietro» torna alla squadra.
- 🔴 Nel foglio **prima si chiude, poi si naviga**: chiudendosi `useBottomSheet` rimette lo scorrimento di prima.
- 🔴 `TreColonne` ed `ElencoSquadra` guardano la larghezza del **contenitore** (`@container`, `@max-[…]`), non della finestra:
  con la lista di fianco la finestra è larga e lo spazio no.
- 🔴 **Allineamento sul computer** (prima versione bocciata il 29/12/2026: «è tutto allineato sbagliato», la lista partiva
  all'altezza del titolo e i bordi non erano quelli della barra). Ora una griglia sola in `AtletiReport`, con gli stessi bordi
  di `BarraAlta` (1320px, `desktop-largo`): prima riga la testata a tutta larghezza, seconda riga lista e riquadri, che
  cominciano alla stessa altezza. Le pagine sul computer sono `contents`: testata e corpo sono celle della griglia.
- `TestataReportDesktop` ha **due righe sempre alte uguali**, così passando dalla squadra a un atleta niente si sposta: nome,
  date e azioni; poi periodo, frecce e, a destra, i filtri (`strumenti`). Sotto non deve restare nessuna barra di filtri.
