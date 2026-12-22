# La scheda atleta

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-terdecies. Il rework della scheda atleta (28/08/2026)

Stesso progetto Claude Design degli altri quattro schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Scheda Atleta.dc.html`,
opzioni **5b** (coach) e **5c** (atleta, storico aperto). Come per gli altri
la logica non è stata riscritta: **nessun campo di Supabase cambia forma**,
gli stessi calcoli, le stesse note, lo stesso completamento con RPE. Cambia il
JSX e cambia l'ordine.

### Il problema, in una riga
La pagina apriva con il logo, poi una foto da 96px con quattro celle di
anagrafica, poi tre celle di settimana, poi tre tab — e il dato per cui il
coach entra qui, *sta seguendo il programma e con quanto carico*, era nella
**terza** tab, dietro due tocchi e quattro grafici che non si parlavano.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **La testata**, con il solo menu delle tre puntine. ⚠️ Niente «indietro» sul
   proprio profilo: `/profile` è una voce della navbar, non una pagina in cui
   si è entrati da qualche parte. `TestataScheda` accetta perciò un
   `onIndietro` mancante — non è una svista del chiamante.
2. **L'identità**: foto a 56px, nome, i due social come icone da 15px accanto
   al nome, e l'anagrafica in **una riga** («29 anni · 178 cm · 74 kg · 96
   workout»). I campi vuoti spariscono invece di stampare «N/A»: una cella che
   dice «non lo so» occupava lo stesso spazio di una che dice qualcosa.
3. **L'eroe «come sta andando · 30 giorni»**: aderenza nell'anello, carico
   delle ultime quattro settimane accanto, e sotto **una frase** che dice a
   parole cosa dicono i due numeri insieme. È la frase su cui si decide se
   caricare o scaricare, ed è l'unica ragione per cui i due grafici stanno
   nella stessa card invece che uno sotto l'altro.
4. **Il bento**: Volume (minuti della settimana, scarto sulla precedente,
   sparkline a 4 settimane) e Sforzo (RPE medio, distribuzione sulle quattro
   fasce, quanti da 7 in su).
5. **Prossimo obiettivo**, che era un banner alto quanto una card, in una riga.
6. **Oggi**, **Prossimi allenamenti**, poi **Storico** e **Personal record**
   come righe che si aprono in pagina.
7. **La barra fissa** con Assegna e Crea — solo per il coach.

### ⚠️ Le sei cose da sapere prima di rimetterci mano

1. 🔴 **La finestra è la ragione per cui `src/lib/andamento.js` esiste.**
   `calcolaStatistiche` misura le settimane sulle ultime quattro e la
   distribuzione RPE su **tutto lo storico**: due orizzonti diversi sotto
   un'intestazione sola («30 giorni») sarebbero la bugia peggiore della pagina,
   perché **nessuno dei due numeri è sbagliato preso da solo**. `andamento.js`
   ricalcola lo sforzo sulla finestra dichiarata, e c'è un test che lo prende.
2. 🔴 **L'RPE medio viene da `rpeDichiarato`, non da `parseNotesAndRpe`.**
   Il secondo torna **5** quando il marcatore manca — giusto per il cursore
   della modale, un numero inventato per chiunque lo mostri come un dato. Un
   atleta che non compila mai l'RPE leggerebbe «5,0» come la propria media. È
   la stessa lezione di §9-octies e di §9-undecies punto 3.
3. **Il denominatore dell'anello sono gli ASSEGNATI dei 30 giorni**, non i
   workout in pagina. Contare anche quello programmato per dopodomani farebbe
   scendere l'aderenza di ogni atleta ogni volta che il coach gli programma
   qualcosa: un numero che peggiora quando si lavora meglio.
4. **Lo scarto del carico torna `null` quando la settimana prima è vuota.**
   `(5-0)/0` è la strada più breve per stampare «+Infinity%» in pagina, e una
   card che dice Infinity si legge come un guasto dell'app.
5. **«Prossimi allenamenti» NON è nell'artboard, e resta lo stesso.**
   L'artboard disegna una giornata e si ferma a «Oggi». Toglierli vorrebbe dire
   che il coach non vede più cos'ha assegnato senza aprire il calendario, e che
   l'atleta non sa cosa lo aspetta domani. C'è un test.
6. **La pillola «In pausa» resta nascosta all'atleta**, e il marcatore non si
   vede mai come testo: valgono parola per parola le regole di §9-decies. La
   pagina è ancora `/profile`.

### Cosa è uscito, e cosa NON è stato ridisegnato
Le **tre tab** («Diario», «Personal Record», «Statistiche») e le quattro celle
di anagrafica. Nessun dato è andato perso: i quattro grafici della tab
Statistiche sono l'anello, le barre del carico, lo sparkline del volume e la
barra delle fasce RPE. Il **calendario** (solo coach) è dentro «Storico
allenamenti», con il toggle Elenco/Calendario dov'era.
> ⚠️ Dal 27/10/2026 non più: ha una sezione sua (§9-calendario-atleta).

**Non** sono stati ridisegnati `WorkoutEntryCard` e `TodayAthleteWorkoutCard`:
l'artboard disegna righe compatte, ma quelle card portano la modifica della
nota, la nota vocale, l'eliminazione e il completamento con RPE. Sono il
prossimo pezzo di design, non un dettaglio di questo. Idem per le modali
(assegnazione, PR, modifica profilo, allenamento libero).

### Il codice morto che il rework ha lasciato indietro, ed è stato rimosso
`AthleteStatsTab`, `RpeBar` e `StatCard` in `AthleteDetail.jsx`, e
**`statisticheSettimana` in `src/lib/statistiche.js`** con i suoi test: la riga
di tre numeri che alimentava non esiste più, e `settimane.at(-1).time` è
esattamente lo stesso calcolo. Due sorgenti per un numero solo sono il modo in
cui i due si mettono a divergere (§9 punto 1). Il caso che valeva davvero — le
distanze contate come stima e non come minuti — è stato riscritto contro
`calcolaStatistiche`, non buttato.

### ⚠️ `montaPagina` ora accetta una rotta, e serviva
`montaPagina(elemento, { percorso, rotta })`. Senza, `useParams()` torna vuoto,
`AthleteDetail` ricade sull'id dell'utente loggato e **si crede sul proprio
profilo anche montata come coach**: niente barra fissa, niente «Come sta
andando» in terza persona. Un test così passa lo stesso, e verifica un'altra
pagina — §9-sexies, per l'ennesima volta.

---


## 9-dalle-note. «Dalle note»: le note dell'atleta diventano dati (09/10/2026)

Spec: `docs/superpowers/specs/2026-10-09-dati-dalle-note-design.md` · piano:
`docs/superpowers/plans/2026-10-09-dati-dalle-note.md`.

### Il problema, in una riga
Il coach decideva su fatto/non fatto e RPE. Tempi, carichi, «troppo dura»,
«burpees saltati», «settimana pesante al lavoro» stavano nel testo libero delle
note, e per saperli bisognava rileggerle una per una.

### Cosa c'è ora
Sotto il bento, **solo per il coach**, la sezione «Dalle note» con la finestra
30/90/365 giorni (di partenza 90), una riga di copertura («38 note analizzate su
41 · 3 in analisi») e tre card: **Risultati** (una linea per esercizio + misura,
solo da 2 valori), **Sensazioni** (difficoltà per settimana e «Modificati più
spesso», con le citazioni che aprono il workout), **Stato** (stanchezza,
motivazione, viaggio, lavoro, con una tacca sui giorni a RPE ≥ 8).

| Pezzo | Dove |
|---|---|
| Le regole (cosa è un dato e cosa no) | `supabase/functions/estrai-note/regole.ts` |
| L'estrazione, solo admin e solo Groq | Edge Function `estrai-note` |
| Dove si salvano | tabella `note_estratte` — ⚠️ **scritta e NON applicata** (`supabase/schema/note_estratte_2026-10-09.sql`) |
| La lettura e la chiamata | `src/lib/noteEstratte.js` |
| I conti dei grafici | `src/lib/dalleNote.js` |
| La grafica | `src/components/DalleNoteUI.jsx`, caricata pigra da `AthleteDetail` |

### ⚠️ Le cose da sapere prima di rimetterci mano
1. 🔴 **L'IA non è una fonte.** Ogni voce passa da `validaEstrazione`: la
   citazione deve stare nella nota, il numero lo calcola la funzione da `grezzo`
   (come l'atleta l'ha scritto) e `grezzo` deve stare nella citazione. Il
   `valore` che manda l'IA si ignora.
2. 🔴 **Niente dati di salute nello standard v1**: dolori, sonno, stress,
   malattia, ciclo, alimentazione sono fuori per decisione del 09/10 (privacy
   Apple e IA). L'IA riceve comunque il testo intero: per questo `estrai-note`
   usa **solo Groq**, senza riserva Gemini, e all'IA arriva una nota anonima
   (testo ed esercizi, niente id, nome, data).
3. **Un estratto vale finché la nota è quella.** `estrattiValidi` confronta
   l'impronta (FNV-1a del testo ripulito) con la nota di adesso: una nota
   corretta dall'atleta torna «in analisi». `testoPulito` e `impronta` sono UNA
   copia, importata dall'app dal file del server.
4. **L'analisi parte all'apertura della scheda**, una volta, e solo se qualche
   nota aspetta: al massimo 3 gruppi da 15 note per apertura. L'effetto NON
   dipende da `workouts`, di proposito: completare un workout dalla scheda non
   deve far ripartire l'IA.
5. **Per tempo e passo l'asse del grafico è rovesciato**: un miglioramento sale
   sempre. Alla prima prova sul telefono la linea di Elena (0:58 → 0:50) scendeva
   e si leggeva «peggio».
6. 🔴 **Si analizza ogni nota con del testo, QUALUNQUE sia lo stato
   dell'assegnazione** (dal 09/10, sera). La prima versione leggeva solo i
   completati, e alla prima prova su dati veri un atleta con le note risultava
   «senza note in questo periodo»: tutte le sue note stavano su assegnazioni
   `pending`. Succede perché nella scheda workout l'atleta può salvare la nota
   senza chiudere l'allenamento (`salvaNoteAtleta`), e perché riportare un
   allenamento a «da fare» non cancella la nota. La regola è in due punti che
   devono restare uguali: `daAnalizzare` in `regole.ts` e `conTesto` in
   `dalleNote.js`.
7. 🔴 **Le sensazioni sono su DUE livelli** (dal 09/10, `VERSIONE = 3`): la
   **seduta** (il giudizio sull'allenamento intero, con TUTTE le citazioni che lo
   motivano) e le **parti** (il giudizio su un blocco o un esercizio: «cash out
   troppo facile»). Nasce da una nota vera — quasi-svenimento, dolore lombare,
   «finale molto facile il cash out» — che con un solo giudizio per nota era
   diventata «seduta troppo facile».
   - Prima correzione, sbagliata e tolta lo stesso giorno: un filtro a parole
     chiave che scartava ogni giudizio che nominava un blocco. Buttava via anche
     giudizi buoni («AMRAP durissimo» in un workout fatto solo di AMRAP). La
     lettura la fa l'IA, che pesa tutta la nota; il codice controlla solo che
     non inventi (citazioni presenti, parte nominata nella sua citazione).
   - **Decisione del 09/10 (scelta A)**: i segnali di salute possono motivare il
     giudizio sulla seduta ed essere CITATI («sentivo di svenire»), ma non
     diventano mai una categoria né un grafico (BACKLOG #67). La nota intera è
     già visibile al coach: la citazione non aggiunge esposizione.
   - La card mostra «Ultime sedute» (giudizio + citazioni) e «Per blocco»
     (`partiFrequenti`: «Cash out · troppo facile 2 su 3»).
   - **Prima di toccare le istruzioni all'IA**: `tools/prova-estrai-note/prova.mjs`
     le prova su 10 note inventate (`GROQ_API_KEY=... node tools/prova-estrai-note/prova.mjs`).
     Mai metterci note vere.
8. **Nell'ambiente di prova gli estratti nascono nei semi** (`PROPOSTE_DEMO` in
   `src/demoSemi.js`), passati dalla stessa `validaEstrazione`: Elena (tempi sulle
   wall balls), Giulia (sensazioni e burpees saltati), Luca (stanchezza). Una nota
   scritta durante la demo resta «in analisi»: lì non c'è IA.

## 9-coach-dell-atleta. La riga «Coach: <nome>» (multi-coach, 16/10/2026)

Solo per `eAdmin(role)` e solo sulla scheda di un altro (non sul proprio profilo): sotto
l'identità, `RigaCoach` (`SchedaAtletaUI.jsx`) dice di chi è l'atleta e apre `FoglioCoach`
con i membri di `elenco_staff()` che hanno un account. Scegliere un altro coach è uno
**spostamento**: `assegnaAtleta` cancella la coppia vecchia in `coach_atleti` e inserisce la
nuova (la chiave è `(athlete_id, coach_id)`: mai `onConflict: 'athlete_id'`). Se l'inserimento
fallisce rimette il vecchio coach. Prima della migrazione la lettura fallisce e la riga non
compare (nessun errore a schermo).
- **Chi guarda RESTA nella rubrica.** Tutte le rubriche (Athletes, Home coach, Analisi,
  report, calendario team, ricerca, assegnazione) passano da `escludiDallaRubrica(righe)` di
  `src/lib/constants.js`, che toglie **solo** `COACHING_ID`. Una rubrica nuova usa quella.
  🔴 Dal 16 al 28/10/2026 toglieva anche chi stava guardando («un coach non è un atleta da
  seguire»): sbagliato, perché `federico_leo@hotmail.it` è coach **e** si allena (11
  allenamenti assegnati a sé stesso), e la sua scheda era sparita da tutte le liste. Le
  policy erano giuste (`auth.uid() = id`): era solo l'app. L'unico posto che toglie il
  mittente è il conteggio di «Messaggio a tutti» (`NuovoMessaggio.jsx`), perché il
  messaggio a sé stesso non arriva.


## 9-calendario-atleta. Il calendario dell'atleta, una sezione sua (27/10/2026)

Richiesta del committente: «sulla scheda atleta vedere un calendario dedicato
con i workout assegnati al singolo atleta». C'era già, ma **non l'aveva mai
trovato**: stava dentro «Storico allenamenti» (chiuso sul telefono), dietro un
selettore Elenco/Calendario, ed era ancora coi pallini di prima del rework del
calendario (§9-octodecies).

### Cosa c'è ora
- `src/components/CalendarioAtleta.jsx`: una **riga «Calendario» che si apre a
  tendina** (`RigaApribile`, come storico e record), **chiusa all'apertura della
  scheda**. Prima versione sempre aperta, corretta lo stesso giorno dal
  committente: «non lo voglio sempre aperto». La riga porta il mese mostrato
  («Ottobre 2026»), e il mese scelto resta se la si chiude e riapre. Dentro, gli
  stessi pezzi della pagina Calendario (`CalendarioUI.jsx`): corsie per
  categoria, verde quando è fatto, la fascia del mese, il giorno scelto con le
  righe. Sul telefono sta fra «Oggi» e «Prossimi allenamenti»; sul desktop nella
  colonna di sinistra, sotto le note.
- **Qui lo stato c'è**: la fascia dice «Completati 11/16» e le righe «da fare» /
  «fatto», come nel calendario dell'atleta — non «Programmati» come in quello
  del coach, che legge `workouts` e lo stato non ce l'ha.
- In fondo al giorno **«Assegna il 29 ottobre»** apre la finestra Assegna con
  quella data già messa (`dataIniziale` di `AssignWorkoutModal`). Il bottone
  «Assegna» della barra parte ancora da oggi.
- Lo storico è tornato solo elenco: il selettore e il vecchio calendario sono
  usciti da `AthleteDetail.jsx`, con il loro stato (`workoutView`,
  `currentMonth`, `selectedDay`).

### ⚠️ Da sapere prima di rimetterci mano
1. **Nessuna lettura propria**: riceve lo storico che la scheda ha già caricato
   (righe di `athlete_workouts` col workout annidato) e lo traduce nella forma
   del calendario dell'atleta (`aw_id`, `status`, `notes`, `date` =
   `completed_date`). Un'assegnazione col workout cancellato si salta.
2. **L'atleta sul proprio profilo NON la vede**: ha la pagina Calendario nella
   navbar, e due calendari sarebbero uno di troppo. C'è un test.
3. `etichettaCella`, `vociLegenda` e `celleSintesi` sono usciti da
   `Calendar.jsx` e stanno in `src/lib/rigaCalendario.js`: i due calendari li
   condividono. `celleSintesi` vuole lo **stesso** `soloCompletati` passato a
   `riepilogoMese`, o le due celle misurano due orizzonti diversi.
4. Il calendario ripete in pagina testi che stanno anche altrove (il workout di
   oggi, «Volume», «Assegna il …»): in `SchedaAtleta.test.jsx` i test delle
   altre sezioni cercano con `fuoriDalCalendario`.

---

## 9-team-e-gruppi. «Team e gruppi» dalla scheda atleta (16/11/2026)

> Dal 22/12/2026 si chiama **«Gruppi e team»**, e il foglio ha due sezioni con la spiegazione accanto:
> «Gruppi · li vedi solo tu» e «Team · con invito» (`team.md`, «9-gruppi-e-team»).

Richiesta del committente: mettere un atleta in un team o in un gruppo **dalla sua pagina**, non
solo dalle schermate di Team e Atleti.

### Cosa c'è ora
- La voce di menu **«Team e gruppi»** (tre puntine, fra «Modifica scheda» ed «Esporta dati») e,
  **sul desktop**, un bottone quieto accanto a «Crea workout». Aprono `FoglioTeamGruppi`
  (pigro: `teamDb` e `gruppiAtletiDb` non entrano nel chunk della scheda).
- Sotto l'identità, accanto a «Team: …», la riga **«Gruppi: A, B»** (`RigaGruppiCoach`) quando
  l'atleta è in almeno un gruppo; il tocco apre lo stesso foglio. Senza gruppi niente riga.
- **Gruppi**: ogni gruppo del coach è un interruttore — un tocco ce lo mette o lo toglie e
  salva subito (`aggiornaGruppo` con `conAtleta` di `gruppiAtleti.js`). «Nuovo gruppo» lo crea
  con dentro **solo questo atleta**.
- **Team**: i team aperti con lo stato dell'atleta (`teamPerAtleta` di `membriTeam.js`) e
  l'unica azione che il database accetta: **Invita** (nessuna riga, o rifiutato/uscito da 3+
  giorni), **Annulla invito** (in attesa), **Togli** (dentro, con conferma), nessuna (reinvito
  troppo presto, in pausa).
  «Nuovo team» apre `FoglioNuovoTeam` al posto di questo e, creato il team, invita l'atleta.

### ⚠️ Da sapere
1. 🔴 **«Togli» su chi è DENTRO vuole `supabase/schema/team_togli_2026-11-16.sql`** (tredicesima
   eccezione, sì del committente il 16/11/2026, ✅ **applicata a mano dal committente lo stesso giorno**). Cambia una sola policy:
   il coach può cancellare la riga di `team_membri` se è `invitato` **o `dentro`** (prima solo
   `invitato`). Si cancella invece di scrivere «uscito» perché `dentro → uscito` il trigger lo lascia
   solo all'atleta, e «uscito» bloccherebbe il reinvito per 3 giorni: tolto dal coach, l'atleta si
   reinvita subito. I risultati restano («Ex membro»). Le righe rifiutato/uscito NON si cancellano
   (sarebbe scavalcare i 3 giorni). **Prima della migrazione** la RLS non cancella niente e non dà
   errore: `togliDalTeam` chiede la riga indietro e, a zero righe, lancia `NON_TOLTO`; il foglio
   dice «non è ancora attivo». Verifica: casi 11 e 12 di `tools/verifica-team.sql`.
2. **Quando si vede**: la sezione Gruppi se c'è la tabella (`elencoGruppi` → `disponibile`); la
   sezione Team se l'interruttore `team` è acceso **e** le tabelle ci sono (`teamAtleta` non
   null). Con nessuna delle due la voce di menu sparisce. Mai un alert.
3. I team offerti sono solo quelli **di un coach che l'atleta segue** (`coach_atleti`, la stessa
   regola di `atleta_del_coach_del_team`): un admin che guarda l'atleta di un altro coach non
   vede «Invita» sui propri team, perché l'invito verrebbe rifiutato. Un team di un altro coach
   in cui l'atleta è già dentro o invitato compare, senza azione.
4. Dal foglio il gruppo **non si ripulisce** degli id che il coach non vede più (cancellati,
   passati ad altro coach): `conAtleta` tocca solo questo atleta. La pulizia la fa l'editor di
   `FoglioGruppi` (oggi `FoglioModificaGruppo`) quando salva.
5. `leggiMieiTeam` ora porta anche `coach_id`; `leggiMembriAtleta` (teamDb) legge tutte le righe
   dell'atleta in `team_membri`, qualunque stato, per il conto dei 3 giorni.
6. Test: `src/lib/__tests__/teamDiAtleta.test.js` (logica) e
   `src/pages/__tests__/AthleteDetailTeamGruppi.test.jsx` (pagina, interruttore compreso), visti
   fallire rompendo il codice. Nessuna prova sul telefono: la fa il committente.

## 9-testata-con-foto. La testata della scheda è la foto (25/11/2026)

Richiesta del committente: lo stile della testata del foglio veloce di «In allenamento oggi»
(`docs/memoria/home-coach.md`) «mi piace moltissimo», va anche sulla scheda atleta.

### Cosa c'è ora
- `TestataAtleta` (in `SchedaAtletaUI.jsx`) sostituisce `IdentitaAtleta` e, qui, la
  `TestataScheda` (che resta nella scheda workout): monta `TestataFoto` (`src/components/TestataFoto.jsx`), la stessa del foglio.
  La regola grafica è in `DESIGN.md`, «La Testata con Foto».
- **Telefono**: da bordo a bordo, passa sotto la barra di stato (in `AthleteDetail` il wrapper
  `-mx-4 -mt-[calc(env(safe-area-inset-top)+1rem)]`), alta 312px più la safe area. Indietro e
  menu «…» sono bottoni di vetro sulla foto (`BOTTONE_SU_FOTO`).
- **Desktop**: sta nella colonna, alta 300px con raggio 28px; i bottoni della scheda
  (`azioniDesktop`) stanno in basso a destra, sulla foto, in vetro (`VETRO_FOTO`).
- **Il ritaglio**: la foto è *piena* o *ancorata* a seconda di quanto ne resterebbe visibile
  (`modoFoto` di `src/lib/testataFoto.js`): sul desktop una foto verticale a tutta larghezza
  diventava una fascia con naso e bocca — era la segnalazione del committente.
- **Senza foto**: il monogramma giallo (iniziali alte il 78% della testata) e la pillola
  «Aggiungi foto», che apre la modale di modifica atleta (lì c'è il caricamento della foto).
  Una foto rotta (`onErroreFoto`) torna al monogramma.

### ⚠️ Da sapere
- Il nome resta un `<h1>`: i test della scheda lo cercano lì.
- `data-modo-foto` sulla testata dice `piena` / `ancorata` / `monogramma`: serve alle prove.
- Nel demo `af-01…af-50` sono senza ritratto: il posto dove guardare il monogramma
  (es. `/athletes/af-10`).

## 9-scheda-ridisegnata. Tutta la scheda nello stile del foglio veloce (25/11/2026)

Il committente, dopo la testata: «non hai applicato lo stile… voglio proprio cambiare tutta la
scheda». Riferimento: Sara Villa nel demo (`/athletes/at-sara`: gara, Garmin, scarpe, team,
gruppi, coach). Ordine chiesto: obiettivo, dati analitici, oggi, calendario; il resto deciso da
Claude, «lo cambiamo insieme». Regola grafica in `DESIGN.md`, «La scheda atleta».

### Cosa c'è ora
- `CardObiettivo` (al posto di `RigaObiettivo`), `CardAnalisi` (al posto di `CardAndamento` +
  le due `CellaBento` + `Sparkline`), `TitoloSezione`, `RigaProssimo`, `SUPERFICIE`,
  `GRUPPO_RIGHE` in `SchedaAtletaUI.jsx`. `NumeriSeduta` e `SequenzaSeduta` in
  `components/SedutaUI.jsx`, condivisi col foglio veloce della Home.
- La card di oggi (`TodayAthleteWorkoutCard`) mostra numeri e blocchi da `anteprimaSeduta`.
- Il recupero Garmin sta subito sotto «Come sta andando», in una sezione sua a tessere (26/11/2026, `docs/memoria/garmin.md`, «La sezione Recupero»).
- Scarpe, team, gruppi e coach non stanno più sotto la foto: un gruppo solo più in basso.

### ⚠️ Da sapere
- **Le note dei prossimi allenamenti** (rimesse il 25/11/2026 su richiesta del committente): la
  riga ha un bottone «Nota» (`aria-expanded`) che apre sotto la nota vocale e la nota scritta, con
  lo stesso salvataggio di prima (`ProssimoConNota` in `AthleteDetail`). Chiusa, la riga mostra
  l'inizio della nota e il microfono se c'è la vocale. «Segna fatto» non c'è nella riga: si fa
  dalla scheda dell'allenamento. Lo storico tiene `WorkoutEntryCard` com'era.
- La sezione dei prossimi si chiama `region` «In programma», non «Calendario»: un test controlla
  che l'atleta sul proprio profilo NON abbia una regione «Calendario».
- Il titolo «Come sta andando» è un `<h2>` con «30 giorni» a parte (i test lo cercano così).


## Il coach sposta la data dalla scheda atleta (26/11/2026)
«Sposta» su Oggi, In programma e nel calendario dell'atleta. Tutto in `calendario.md` §9-sposta-coach.


## 9-scheda-compatta. Coach a riquadri, profilo dell'atleta basic (02/12/2026)

Il committente: sul telefono la foto in cima (`TestataAtleta`, 312px) «occupa veramente troppo
spazio». Riferimenti: un cruscotto a riquadri per il coach, una pagina profilo «basic» per
l'atleta. Spec `docs/superpowers/specs/2026-12-02-scheda-atleta-e-profilo-design.md`, piano
`docs/superpowers/plans/2026-12-02-scheda-atleta-e-profilo.md`. **Il desktop non è cambiato.**

### Perché il profilo è «basic»
Parole del committente: la Home diventa il vero profilo dell'atleta (dati, note, storico, segna
fatto); `/profile` è la pagina delle **informazioni e dell'account**, dove un domani passerà
l'abbonamento all'app. Le righe con i dati vanno bene «per ora». Chi aggiunge qui pensa account,
non cruscotto.

### Cosa c'è ora
- **Coach, telefono** (`compatta` in `AthleteDetail`): `TestataCompatta` (indietro, tondo 52px,
  nome `<h1>`, anagrafica e social, «…»), poi la **settimana lunedì–domenica** (`SettimanaInVista`
  con `rigaVoce`: ogni workout con lo stato e Segna fatto · Nota · Sposta · Elimina), poi
  `RiquadriAtleta` («Segue il programma» largo, poi Obiettivo, Sforzo, Carico+volume, Come sta oggi),
  la frase, il Recupero Garmin, e sotto tutto come prima. **La sezione «Oggi» non c'è più** sul
  telefono del coach: oggi è il giorno aperto della settimana.
- **«Saltato»** non è nel database: `statoInSettimana` (`src/lib/statoSettimana.js`) = da fare con
  data prima di oggi. Oggi resta «Da fare».
- **Atleta, `/profile`** (`profiloAtleta`): `ProfiloAtletaUI.jsx` — titolo, avatar con la matita,
  nome, «Coach <nome>» (`leggiMioCoach`), «Dal tuo coach» (solo `pausaAtleta.testo`), gruppi
  «Il mio allenamento» e «Account». **Niente menu «…»**, niente fogli dal basso, icone Lucide.
  Social e anagrafica stanno solo in «Modifica profilo».
- **Sotto-pagine** `/profile/:sezione` (`SEZIONI_PROFILO`: `andamento`, `prossimi`, `record`),
  stessa `AthleteDetail`. «Storico» porta a `/storico`, «Le mie scarpe» a `/scarpe`.

### ⚠️ Da sapere
- Il parametro è `sezione`, **mai** `id`: `id = paramId || user?.id` leggerebbe «andamento» come atleta.
- Uno staff o una sezione sconosciuta su `/profile/...` → `<Navigate to="/profile" replace />`.
- L'atleta non chiude più dal profilo un allenamento **passato** (prima: dallo storico in pagina).
  Lo fa dalla Home o dallo Storico. Scelta registrata, da riguardare se il committente lo chiede.
- `SettimanaInVista` sta nel chunk della Home: le righe della scheda arrivano da fuori con
  `rigaVoce`, non si importa niente della scheda lì dentro.
- `index` pesava già **640 KB** prima di questo lavoro (sopra il `chunkSizeWarningLimit` 620):
  il lavoro aggiunge 0,1 KB. Da guardare a parte.


## 9-dispositivi-connessi. «App e dispositivi connessi» in cima al profilo (03/12/2026)

Richiesta del committente, con due schermate di Runna come modello: in cima al
profilo dell'atleta (`/profile`) il gruppo **«Le mie cose»** con la riga **«App e
dispositivi connessi»** (e «Le mie scarpe», spostata lì). La riga apre la
sotto-pagina **`/profile/dispositivi`**: una frase, poi, in quest'ordine (scelto dal
committente), **Applicazioni** (Apple Health, solo su iPhone con l'interruttore),
**Orologi** (Garmin Connect, se `stato_garmin` risponde) e **Calendari** («Connetti
il calendario», «Presto»). Apple Health e Garmin hanno le **icone ufficiali a colori**
(`RigaProfilo` con `immagine`): sono app, e il committente le vuole riconoscibili.
Licenza dell'icona Apple: `docs/memoria/apple-watch.md`.
⚠️ Il primo tentativo metteva le righe direttamente nel profilo: il committente
voleva **una riga che apre una pagina**, come Runna.

- La logica di Garmin e Apple Watch è uscita da `Settings.jsx` ed è in
  **`src/useDispositivi.jsx`**: stato, collega/scollega, interruttore dei workout,
  i due fogli (`FoglioGarmin`, `FoglioAppleWatch`, gli stessi di prima). Lo usano
  il profilo (atleta) e Impostazioni, dove la sezione «Dispositivi» resta **solo per
  il coach che si allena** (ha il profilo atleta, ma non la pagina profilo basic).
- Il ritorno da Garmin arriva sempre a `/settings?garmin=…` (lo scrivono il server,
  `_shared/garminRegole.ts`, e `rottaDaDeepLinkGarmin`): per l'**atleta** Impostazioni
  lo gira a `/profile/dispositivi?garmin=…` e quella pagina mostra l'esito. Non si è toccato il
  server: le app già sugli Store continuano a funzionare.
- Le righe mostrano lo stato sotto il titolo (`RigaProfilo` ha preso `dettaglio`,
  `presto`, `occupato`). Garmin si vede solo se `stato_garmin` risponde, Apple solo
  su iPhone con l'interruttore `apple_watch` acceso: come prima.
- **Calendario**: per ora solo una riga spenta con la pillola «Presto». L'intenzione
  del committente è collegarlo al calendario del telefono — iPhone o Android secondo
  il dispositivo (BACKLOG).
- ⚠️ In Impostazioni la riga Apple, finché Garmin non ha risposto, sta in una sezione
  sua e poi si sposta sotto Garmin (nodo nuovo): i test aspettano prima Garmin.
- L'icona della riga è `MonitorSmartphone`, non `LayoutGrid`: quella è già l'icona di
  «Extra» nella barra in basso.
- I dispositivi si leggono solo sulla sotto-pagina (`attivo` del hook), non a ogni
  apertura del profilo.

### Il flicker fra profilo e sotto-pagine (03/12/2026)

Segnalato dal committente: toccando una riga del profilo, e tornando indietro, tutto
«flickerava». 🔴 Causa: `/profile` e `/profile/:sezione` sono la STESSA pagina
(`AthleteDetail`), e l'effetto che carica l'atleta aveva `navigate` fra le dipendenze.
Con `BrowserRouter` `navigate` cambia identità a ogni cambio d'indirizzo: ogni tocco
ricaricava l'atleta e per un attimo mostrava «Caricamento scheda atleta...». Tolto
`navigate` dalle dipendenze (la stessa trappola era già costata in `DeeplinkHandler`).
Ora il passaggio ha un verso: entrando il contenuto arriva da destra (`passo-entra`),
tornando da sinistra (`ritorno-entra`), con `key` sulla sezione; alla prima apertura
nessuno dei due. Test in `ProfiloAtleta.test.jsx`, «Avanti e indietro nel profilo».

### Tornando da una voce il profilo riprende dov'era (03/12/2026)

Richiesta del committente. Due pezzi, in `AthleteDetail`:
- «Torna indietro» delle sotto-pagine è `useIndietro('/profile')`, cioè un indietro
  nella history: con `navigate('/profile')` era una pagina NUOVA, e `ScrollInCima`
  la portava in cima.
- `useRipresa` qui non serve: è legato al montaggio, e profilo e sotto-pagine sono
  la stessa pagina montata una volta. Si segna `window.scrollY` con un ascoltatore
  mentre si è sul profilo (all'uscita la pagina è già corta e lo scorrimento già
  schiacciato) e lo si rimette in un layout effect al ritorno (`versoProfilo ===
  'indietro'`). Vale anche per il tasto indietro di sistema.

## 9-calendario-completo

**07/12/2026.** Sotto «Questa settimana» (che resta in cima) la scheda del coach ha
`CalendarioCompletoAtleta`: il mese intero nel linguaggio di «Prossimi giorni» della Home
coach — chip a contorno = da fare, piena con ✓ = fatto, rossa con ✕ = saltato, tratteggiata
con «+» = da programmare (apre «Assegna Workout» su quel giorno) — e la riga arancione
«N giorni da programmare nei prossimi 7».

- Scelta del committente fra tre proposte in localhost (copia `../fleofit-app-prove-calendario`):
  **A · Griglia** (sette colonne strette, chip con la sigla HYR/RUN/GYM/LIB/GARA), contro
  «griglia + giorno toccato» e «agenda a due settimane». Prima ancora aveva scartato la
  griglia della Home tale e quale (righe = settimane, colonne da 64px): 🔴 **sul telefono i
  sette giorni devono vedersi tutti senza scorrere di lato.**
- Al massimo due chip per giorno, la seconda porta «+n».
- Non importa niente da `RiepilogoCoachUI`/`CruscottoCoachUI` (chunk della Home): lo stile
  delle chip è copiato da `Cella`, se cambia lì va cambiato anche qui.
- 🔴 **Il vecchio «Calendario» apribile (`CalendarioAtleta`) è TOLTO dalla scheda** (07/12/2026,
  «Toglilo», detto dal committente dopo che gli avevo segnalato cosa conteneva). Sul desktop il suo posto in
  «Prossimi allenamenti» lo prende `CalendarioCompletoAtleta`; sul telefono la card sta già in
  cima. Cosa ne è stato di ciò che c'era dentro:
  - **«Duplica settimana con IA»** → voce del menu ⋯ della scheda (solo staff, non sul proprio
    profilo); parte dalla **settimana in corso** (prima dalla settimana del giorno toccato).
  - **Dopo uno «Sposta»** il mese salta al giorno di arrivo: `giornoDaMostrare` ora lo legge la card nuova.
  - **Le attività Garmin libere da abbinare** («Abbina a…») dalla scheda **non ci sono più**:
    `leggiLibere`/`abbinaAttivita` tolti dalla pagina. Il componente `CalendarioAtleta.jsx` e il
    suo test restano nel progetto, non montati, se servisse riportarle.

## 9-assegna-e-ia

**07/12/2026**, richiesta del committente. La barra fissa della scheda del coach:
- **«Assegna»** resta com'era, ma la finestra «Assegna Workout» ha in cima **«Crea nuovo
  workout»** (tratteggiato giallo): porta al builder con `athlete_id` (e `date`, se Assegna è
  partito da un giorno del calendario). Così da un tasto solo si sceglie un workout dalla lista
  oppure se ne crea uno nuovo.
- Il **«+»** accanto ad Assegna (prima «Crea un workout per questo atleta») è diventato il
  **tasto dell'IA** (`BottoneIA`, viola, stessa forma): apre `RicercaCoach` con
  `atleta={{ id, nome }}` — «Chiedi all'IA, su <nome>», esempi su quell'atleta, l'IA sa di chi
  si parla. Da qui si chiede anche **«Duplica settimana»** (`ricerca.md`, 9-duplica-dall-ia).
- Sul desktop il bottone «Crea workout» sulla foto è diventato «Chiedi all'IA», per lo stesso motivo.
- `?duplica=<lunedì>` sull'indirizzo della scheda apre il foglio «Duplica settimana» su quella
  settimana e si toglie subito dall'indirizzo (stato seguito durante il render, non in un effetto).

## 9-modalita-programmazione — Il programma dell'atleta e la modalità programmazione (18/12/2026)
Richiesta del committente: «quando il coach modifica gli allenamenti, magari l'ordine del calendario,
poi deve dare conferma, così evitiamo di mandare tante notifiche all'atleta». Proposte provate in
`../fleofit-app-prove-programmazione` (porta 5224), poi portate qui il 18/12/2026.
- **Dove**: sul computer la scheda atleta del coach apre con **«Questa settimana»** (il mese in stile
  Runna di Modelli · Settimane, `MeseRiproposta`, una settimana) a tutta larghezza; sotto la riga
  **«Programmazione completa»** porta a `/athletes/:id/programma` (`ProgrammaAtleta.jsx`), il calendario
  **all'infinito**: in fondo si caricano 4 settimane quando ci si arriva, in cima «Settimane precedenti».
  Sotto la settimana, a sinistra: «Come sta andando», note, storico, «Prossimi allenamenti», **Recupero
  per ultimo** (decisione del committente). Il vecchio calendario a quadretti sul computer non c'è più.
  Sul telefono la scheda resta com'era, con la riga «Programmazione completa» sotto il calendario.
- **Il cuore è `components/ProgrammaMese.jsx`**, usato dalla scheda (`incorporato`, `assegnazioni` della
  pagina, `onCambiato` → `fetchAthleteData(true)`) e dalla pagina dedicata (legge da sé).
- 🔴 **Si sposta SOLO a modalità accesa** (richiesta esplicita). Spenta, chi prova a trascinare legge
  «Attiva la modalità programmazione per spostarlo». Non si spostano mai: già fatti, gare, allenamenti
  liberi (`isAutonomous`: hanno il loro «Modifica»), lezioni del centro (`lezione_id`) — lucchetto e
  motivo. ⚠️ Diverso da «Sposta» della scheda (§9-sposta-coach), che sposta anche fatti e gare: qui no,
  il committente l'ha visto e accettato.
- **Ogni spostamento si salva subito** (`spostaAssegnazione`, ottimistico con ritorno indietro se fallisce):
  l'atleta vede la data nuova in app ma **non riceve notifiche**. «Conferma» → **una** notifica
  (`avvisaProgrammazione`, `athlete_moved` con `riepilogo: true`), mai per le date già passate
  (`daAvvisare`). «Annulla» riscrive le date di prima, nessuna notifica. 🔴 **Uscendo dalla pagina con
  modifiche in sospeso la notifica parte da sola**: le date sono già cambiate, l'atleta non deve scoprirlo
  per caso. L'anteprima del riepilogo usa le stesse parole del server (`testoAnteprima`).
- **Server**: `riepilogo: true` raggruppa per atleta (`perAtleta`); con più allenamenti «Programma
  aggiornato» (`testoProgrammaAggiornato`, route `/calendar`), con uno solo il testo di sempre. Un
  `send-reminders` non ancora ripubblicato ignora `riepilogo` e ne manda una per allenamento: peggiora il
  numero, non il funzionamento. ✅ `send-reminders` **ripubblicata dal committente il 18/12/2026**.
- **Interruttore**: sul computer in testata («Modalità programmazione»); sul **telefono è una pillola fissa
  in basso**, sopra la tab bar, perché alla ventesima settimana non si deve tornare in cima (richiesta).
  Con le modifiche la pillola **si allunga** verso sinistra (`max-width` animata) con «N modifiche ·
  Annulla · Conferma»; l'interruttore resta fermo. ⚠️ Il committente ha rifiutato lo scambio a dissolvenza
  di due contenuti («fa un'animazione strana»): si allunga e basta. Su 375px non c'è posto per l'icona in
  «Conferma» né per «in sospeso».
- **Trascinamento col puntatore** (`creaPresa` di `MeseRiproposta`), non il drag nativo HTML: mouse dopo
  6px; **dito con pressione lunga 350 ms** (prima, muovere = scorrere), vibrazione `vibraPresa`; vicino
  ai bordi la pagina **scorre da sola**, più veloce più ci si avvicina (anche col mouse). Scheda presa
  **dritta, senza inclinazione** (richiesta). Il clic dopo il rilascio non apre l'allenamento. Sul
  telefono si trascina solo con `trascinaTelefono` (le Settimane dei Modelli restano col ⋯ → Sposta).
  Prima del 18/12 la griglia dei Modelli usava il drag nativo: ora usa lo stesso puntatore.
- Rifiutati: interruttore in cima alla scheda atleta; avviso «tante modifiche in poco tempo» (inutile
  dopo «solo a modalità accesa»); riga grande della modalità in cima sul telefono.
- Test: `MeseRiproposta.test.jsx` (mouse, clic, bloccate, dito, scorrere), `spostaAllenamento.test.js`
  (`avvisaProgrammazione`), `testiNotifiche.test.js` (`testoProgrammaAggiornato`, `perAtleta`).
  ⚠️ Nessun test di pagina per `ProgrammaMese`: provato nel browser (demo) su computer e telefono.
  Sul telefono vero restano da provare vibrazione, blocco dello scorrimento e scorrimento automatico.

## 9-anteprima-calendario — Il tocco sul calendario apre un'anteprima (21/12/2026)
Richiesta del committente: «se premo non mi deve andare diretto su allenamento ma mostra una piccola anteprima».
- Vale **sul telefono e sul computer**: sul telefono la chip dice solo «HYR», quindi l'anteprima serve ancora di più.
- `AnteprimaGiorno.jsx` (sul computer, nella settimana di `ProgrammaMese`, **di fianco** alla seduta: a destra,
  a sinistra se a destra non c'è posto, allineato in alto con lei — scelto dal committente il 21/12/2026, perché
  sopra copriva le intestazioni dei giorni e sotto non c'entrava; sul telefono sotto ciò che si tocca, sopra se sotto non c'è posto; si chiude con la X,
  Esc, tocco fuori, o se la pagina scorre) mostra **tutte le sedute del giorno**: categoria, stato (Da fare /
  Fatto · RPE / Saltato), durata (stimata con «≈», o quella segnata di un libero), blocchi/fasi/esercizi, la nota
  dell'atleta se è fatto, «Apri allenamento». Nei giorni che verranno «Aggiungi un altro allenamento».
- I dati li prepara `sedutaInAnteprima` di `src/lib/anteprimaCalendario.js` (mai una durata inventata).
- Lo usano `CalendarioCompletoAtleta` (il mese a chip) e `ProgrammaMese` (la settimana del computer e la
  «Programmazione completa»). `MeseRiproposta` passa a `onApri` anche il rettangolo della seduta: senza
  rettangolo (`Riproponi`, scheletri) il tocco fa come prima.

## 9-assegna-entrata — La finestra «Assegna Workout» entrava a scatti (21/12/2026)
Segnalato dal committente sul telefono, toccando il «+» di un giorno nel calendario. Tre cause, tre correzioni
(`AssignWorkoutModal` in `AthleteDetail.jsx`):
- **Altezza fissa al primo passo** (`min(100dvh - 100px, 760px)`): prima si apriva bassa con «Caricamento...» e
  saltava all'altezza piena all'arrivo della lista. Mentre carica, sei righe finte della stessa altezza.
- **12 righe mentre entra** (`RIGHE_DURANTE_ENTRATA`), il resto a fine animazione (`onAnimationEnd`, con riserva
  a 400 ms per «riduci movimento»): con l'account vero i workout sono centinaia, e disegnarli tutti durante
  l'animazione la faceva inceppare.
- **`filtered` memorizzata**: prima ogni tocco su una riga rifaceva la previsione del carico di tutti i workout.
- La lista letta resta in memoria per la sessione (`assegnabiliVisti`, legata all'account): dalla seconda apertura
  compare subito e intanto si rilegge.
Test: `AssegnaEntrata.test.jsx`.

## 9-profilo-riordinato — Il profilo dell'atleta senza voci a caso (21/12/2026)

Il committente: «ci sono voci a caso… aggiungi allenamento libero non ha senso dentro profilo». Il
profilo (`pProfiloBasic` di `AthleteDetail`) ora ha tre gruppi, in quest'ordine:
- **Le mie cose**: App e dispositivi connessi, Le mie scarpe (com'era, in cima per scelta del 03/12).
- **I miei progressi** (era «Il mio allenamento»): Come sto andando, Personal record, Medaglie. Per
  l'atleta **solo centro** anche PUSHFIT CHALLENGE: la sua Home è il centro (`HomeOCentro`), quindi la
  card della Home non la vede. Senza nessuna riga (solo centro, medaglie e challenge spente) il gruppo sparisce.
- **Account**: Modifica profilo, Impostazioni.

Usciti, perché doppioni:
- **Storico**: è una tab della barra in basso (anche per il solo centro).
- **Prossimi allenamenti** e la sotto-pagina `/profile/prossimi` (tolta da `SEZIONI_PROFILO`, ora
  rimanda a `/profile`): c'è la tab Calendario, e in Home «In arrivo» e il banner dell'obiettivo.
- **Aggiungi allenamento libero**: sta in Home, in fondo a «In arrivo» (nel riposo «Ho fatto qualcosa comunque»).
- **PUSHFIT CHALLENGE**: passata in Home (`CardChallengeHome`, `home-atleta.md`).

Con `/profile/prossimi` l'atleta non arriva più a `pOggi`/`pPiano` (il desktop è solo coach): da
`AthleteDetail` l'atleta vede solo il profilo e le sue sotto-pagine. Sempre il 21/12/2026 è stato
**tolto il codice che serviva solo a lui** lì: il recap alla chiusura (`RecapAllenamento`), le notifiche
al coach (`coach_notification` per completato, nota e allenamento libero), la domanda «Hai completato
l'allenamento?» di `updateWorkoutNote`, la scarpa nel foglio RPE (`registra`/`annulla`/`propRiga`), la
modifica dell'allenamento libero (`openEditAutonomous`, la matita nelle card, il ramo «modifica» di
`handleSaveAutonomous`). Restano: la lettura delle scarpe (serve alla riga «Le mie scarpe»), l'aggiunta
di un allenamento libero dello staff che si allena (`isOwnProfile`), l'eliminazione del proprio account.
Tolti anche i loro test (`AthleteDetailNotaCompletamento.test.jsx` e il caso dell'atleta in
`SchedaAtletaRecap.test.jsx`). L'atleta chiude e annota dalla Home e dalla scheda del workout, che
hanno i loro test. Test del profilo: `ProfiloAtleta.test.jsx`.
