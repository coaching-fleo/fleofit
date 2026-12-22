# Analisi della corsa · design

> Brainstorming del 21/12/2026. Prova approvata in una copia del progetto
> (`../fleofit-app-prove-analisi`, voce `prove-analisi` di `.claude/launch.json`, porta 5251):
> `src/pages/AnalisiCorsa.jsx`, `src/pages/ReportCorsa.jsx`, `src/lib/provaCorsa.js`, con
> dati INVENTATI. La prova è il riferimento per la disposizione, non per il codice.
> Allineata al codice il 22/12/2026, dopo la revisione finale (`docs/memoria/analisi-corsa.md`).

## Perché

Il coach oggi vede una corsa alla volta («Vedi la corsa») e il recupero, ma niente che dica
come va un atleta **nel tempo**: se cresce, se è carico, se corre alle intensità giuste, se
migliora sullo stesso lavoro. Prendiamo il meglio di TrainingPeaks (Forma, carico),
Strava (volume, record) e Garmin Connect (tempo nelle zone).

**Per chi**: il coach. In futuro l'atleta potrà vederla dietro un paywall: i calcoli vanno
scritti in modo che una seconda schermata li possa leggere senza rifarli.

## Obiettivi
1. Nel Report di ogni atleta, sul periodo scelto dal coach e con la categoria Corsa, l'analisi della corsa.
2. Quattro confronti: periodo prima, stesso periodo dell'anno scorso, un altro atleta, due corse.
3. Nel Report di squadra, con la categoria Corsa: tutti gli atleti che corrono, ordinati per chi è più carico,
   da cui si entra nel singolo o se ne scelgono due da confrontare.
4. Soglie dell'atleta (FC massima, FC soglia, passo soglia) stimate dalle corse, correggibili dal coach.

## Fuori (non-obiettivi)
- Hyrox e Gym: dopo, con un design loro (oggi da Garmin arriva solo il riepilogo).
- VO2max e tempi previsti di Garmin: la API non li dà in modo affidabile, e nessun numero si inventa.
- Segmenti alla Strava: servono coordinate, che non salviamo apposta.
- Potenza di corsa.
- Il paywall vero e la pagina dell'atleta: solo l'aggancio (interruttore), non la schermata.

## Anti-obiettivi (fallimento anche se funziona)
- Un numero mostrato come vero quando i dati non bastano (soglia da due corse lente, Forma da
  tre settimane di storico). Meglio «servono più corse» o «—».
- Il sito o le app già sugli Store che si rompono per la tabella nuova.
- Il Report della settimana, la Home o la scheda atleta che si appesantiscono: tutto pigro, i grafici non entrano nell'avvio
  (limite 700 KB di `sorvegliaAvvio`).

## Dove sta: dentro il Report

Nessuna pagina nuova (correzione del committente: «deve essere dentro report»). Il Report ha
già il periodo lungo (`?periodo=4|8|12|26`, `AnalisiPeriodo`) e i filtri per categoria
(`&categoria=`). L'analisi della corsa è **quello che il Report mostra sul periodo lungo con la
categoria Corsa (`Running`)**:

- **Report dell'atleta** (`/report/:id?periodo=8&categoria=Running`): sotto i filtri, al posto
  dei riquadri generici, la sezione corsa descritta qui sotto.
- **Report di squadra** (`/report?periodo=8&categoria=Running`): la lista di chi corre
  (sezione «La lista di squadra»).
- Ci si arriva come oggi: dalla scheda atleta il tasto del Report, poi periodo e «Corsa»; dal
  Report di squadra, periodo e «Corsa». Link diretti con `percorsoReport({ atletaId, periodo,
  categoria: 'Running' })`.
- Desktop coach: la stessa sezione nella disposizione del Report desktop.
- La prova in localhost (`/athletes/:id/corsa`, `/report/corsa`) mostrava contenuti e confronti
  in due pagine separate: il contenuto resta quello, il posto è il Report.

## La sezione corsa del Report dell'atleta

Testata e selettore del periodo sono quelli del Report (`TestataReport`, `SceltaPeriodo`), più
«Dal… al…» (date libere, `?da=&a=`), aggiunto in `periodoReport.js` per tutto il Report.
Il nome in testata diventa «Sara vs Marco» (Marco in giallo) quando confronta un atleta.

**Confronti** (pillole in alto, una sola accesa alla volta, `?con=`):
- `prima`: le N settimane prima; `anno`: lo stesso intervallo un anno fa;
- `<id atleta>`: un altro atleta **dello stesso coach** nello stesso periodo (la RLS già lo
  impone; il selettore elenca solo gli atleti visibili con almeno una corsa);
- «Due corse»: modo scelta sull'elenco in fondo; con due corse scelte compare in cima la
  scheda affiancata (data, distanza, passo, FC media, nel passo chiesto) e, se hanno lo stesso
  numero di giri, il confronto giro per giro con lo scarto in secondi.

Il confronto si mostra **in giallo accanto** al valore (caselle, record) o **sovrapposto**
(linea tratteggiata nella Forma, barra gialla nei km, seconda barra nell'intensità).
Senza confronto, le caselle mostrano la freccia verde/arancione rispetto al periodo prima.

**Contenuto, in quest'ordine**:
1. Quattro caselle: distanza, tempo, passo medio, **«Corse programmate fatte»** (fatte /
   assegnate di categoria Running nel periodo, es. «14 su 16»). Deciso con /ux-principles
   (21/12/2026): una casella che mostra quasi sempre «—» non dice niente (Signifiers,
   Visibility of system status); TrainingPeaks chiama «compliance» proprio programmato
   contro fatto (Jakob); il dato c'è sempre. **«Nel passo chiesto»** compare solo come riga
   piccola sotto quella casella, e solo quando nel periodo ci sono almeno 3 corse con il
   confronto di «Programma e realtà» (Progressive disclosure): «nel passo: 2 su 3». Il posto
   della riga è sempre riservato, così la casella non cambia altezza (Visual stability).
2. **Forma**: Fitness (42 giorni), Fatica (7 giorni), Forma = Fitness − Fatica, come linee;
   il valore di oggi in testa. Frase di lettura sotto il titolo.
3. **Km a settimana**: barre impilate per zona di FC (Z1–Z5).
4. **Intensità del periodo**: barra unica per zona e la quota facile (Z1–Z2) / medio (Z3) / duro (Z4–Z5).
5. **Record del periodo**: 1 km, 5 km, 10 km, mezza; accanto il record **dell'anno**
   (365 giorni fino alla fine del periodo), o «Migliore dell'anno» in verde se coincide. Non «di
   sempre»: si legge un anno, e il resto sarebbe inventato.
6. **Soglie**: una riga con i tre valori e da dove vengono, tocco = il foglio «Soglie».
7. **Corse del periodo**: elenco con il segno verde/arancione dell'esito, tocco = «Vedi la corsa»
   (il foglio che c'è già), o scelta in modo «Due corse».

Vuoti: atleta senza corse nel periodo → una riga che lo dice, niente grafici a zero.

## La lista di squadra

Nel Report di squadra, periodo lungo e categoria Corsa, con un bottone «Confronta». Lista degli atleti con almeno una corsa nel
periodo, ordinata per Forma crescente («Prima chi è più carico»): iniziale, nome, km · corse ·
passo medio, variazione dei km sul periodo prima, pillola di stato. Tocco = Report di quell'atleta
con lo stesso periodo e categoria. In modo «Confronta» si scelgono due righe e un bottone giallo apre
`/report/<a>?periodo=…&categoria=Running&con=<b>`.

Stati della pillola (soglie da tarare sui dati veri, vedi sotto): Troppo carico (rosso) ·
In carico (arancione) · In equilibrio (grigio) · Fresco (verde).

## I numeri: da dove vengono

Tutti dalle righe `garmin_attivita` di corsa (`CORSA_GARMIN`) già lette da atleta e coach.
- Distanza, tempo, FC media, passo: dal riepilogo.
- Zone: dalla `serie` dei dettagli (FC per tratto, il tempo del tratto dal passo); senza
  dettagli la corsa conta tutta nella zona della FC media.
- Record: dai `parziali` al km (il km più veloce; 5 e 10 km = la finestra di parziali
  consecutivi più veloce; mezza = la corsa intera se ≥ 21,1 km). Senza parziali la corsa non
  entra nei record.
- Carico per la Forma: **TRIMP di Edwards** (minuti in ogni zona × 1…5) **diviso 2,4**, così un'ora in
  zona 4 vale 100 come nel TSS, da cui vengono i limiti degli stati (−20, −5, +10); niente FC di riposo,
  quindi niente lettura di `garmin_giornate`. *(Scelta di chi ha scritto il design.)* Le corse
  senza FC **non entrano** nella Forma, e la sezione dice quante sono: mescolare TRIMP e
  durata × RPE (scale diverse di 4–5 volte) sposterebbe la Forma e l'ordine della lista.
- Fitness e Fatica hanno bisogno di storico: si leggono **84 giorni prima** dell'inizio del
  periodo. Il calcolo parte 42 giorni prima, dal carico medio dei 42 (Fitness) e dei 7 giorni
  (Fatica) precedenti: così la Forma di un giorno non dipende dal periodo scelto. Se alla **fine** del
  periodo la prima corsa con FC ha meno di 4 settimane, niente valore: «Disponibile dal …» (22/12/2026, prima era un avviso).

## Le soglie dell'atleta

- **Stimate**: FC max = la più alta vista in 12 settimane (scartando i picchi isolati della
  serie); FC soglia e passo soglia = la media dei km consecutivi più intensi, per **almeno 20
  minuti**, nelle 12 settimane fino alla fine del periodo. Vale come soglia solo con almeno 3 corse,
  sopra l'80% della FC max (del coach, se c'è) e dell'11% sopra la FC solita dell'atleta (col 5% bastava il
  variare dei giorni: soglia falsa nel 60–98% di chi corre solo piano, simulato). Accanto a ogni
  valore «stimato da N corse». Se no «servono più corse, sia facili sia intense», e le zone usano le
  percentuali classiche della sola FC max. Chi corre sempre piano non mostra nemmeno la FC max:
  niente stima, niente zone né Forma finché non la scrive il coach.
- **Dal coach**: tabella nuova `soglie_atleta` (una riga per atleta: `fc_max`, `fc_soglia`,
  `passo_soglia_s`, `aggiornato_il`, `da` = chi l'ha scritta). Policy: legge e scrive lo staff
  che vede l'atleta (`mio_atleta`); l'atleta legge la sua (per il futuro paywall), non scrive.
  **Solo additiva**: le app sugli Store e il sito non la conoscono. Il committente ha detto
  che va bene toccare il database se l'app continua a funzionare; il file SQL va comunque
  mostrato e approvato prima di applicarlo, come le altre eccezioni (§0-bis), con `…_indietro.sql`
  e un `tools/verifica-soglie.sql`. Senza la tabella valgono le stime.
- Dove si correggono: un foglio «Soglie» dalla sezione corsa del Report (tocco sul valore in testa
  alla Forma o la riga prima dell'elenco delle corse), con stima e valore del coach affiancati.

## Interruttore
*(Scelta di chi ha scritto il design, dopo la revisione.)* Le due righe si inseriscono con uno
script a parte (`tools/analisi-corsa-interruttore.sql`), da eseguire a mano, non dentro la
migrazione delle soglie: i due file sono indipendenti.

Riga `analisi_corsa` di `funzioni_app` (parte su `admin`, poi `tutti`): spenta = con la
categoria Corsa il Report, del singolo e di squadra, mostra i riquadri di oggi. Una seconda riga `analisi_corsa_atleta` resta **spenta**: è
l'aggancio del paywall futuro, nessuna schermata la usa ora.

## Approcci considerati

- **A · Una scheda nella pagina atleta**.
- **B · Una sezione del Report**: lista di squadra, poi il singolo.
- **C · Una pagina a sé dalla Libreria**.

Il committente ha scelto A + B, e vista la prova ha precisato: **tutto dentro il Report**.
Quindi il singolo è il Report dell'atleta e la squadra è il Report di squadra, sul periodo
lungo con la categoria Corsa. Niente pagine nuove né righe nuove nella scheda atleta.

Calcoli: **logica pura in `src/lib/analisiCorsa.js`** (Forma, zone, record, soglie, confronti),
coperta da test, che prende righe e restituisce numeri; le pagine solo presentano. Così la
schermata dell'atleta futura riusa tutto. Scartato: calcolare in una Edge Function o salvare
aggregati nel database (più migrazioni, e i numeri cambiano quando cambiano le soglie).

## Zone, soglie e più coach (scelte di chi ha scritto il design)
- **Zone nostre, non quelle dell'orologio**: l'API non ci dà le zone configurate sul Garmin.
  Con la FC soglia (stimata o del coach) le zone sono alla Friel, in % della soglia; senza, in
  % della FC max. Una nota sotto l'intensità lo dice («le zone possono differire da quelle del
  tuo orologio»).
- `soglie_atleta` ha **una riga per atleta**, condivisa da chi lo segue: le soglie sono
  dell'atleta, non del coach. Vince l'ultimo che scrive; il foglio mostra chi e quando.
  `demo@fleofit.it` non scrive, come per le altre tabelle.
- Atleti visibili nella lista e nel selettore del confronto: gli stessi del Report di squadra di
  oggi (per un admin, tutti). Nessun filtro in più.

## Lasciato a chi costruisce
- Tarare le soglie della pillola di stato sui valori veri (partire da Forma < −20 / < −5 / > 10).
- Quante righe leggere e come: un anno di corse di un atleta, solo le colonne servono
  (`dati` è grosso: valutare di leggere i dettagli solo per zone e record).
- La forma esatta del foglio «Dal… al…» (riusare `CustomDatePicker`).
- Dati della demo: corse di più atleti su più mesi, **dentro funzioni** (regola `sorveglia-demo`).
- La documentazione in `docs/memoria/garmin.md` o un file nuovo `analisi-corsa.md`, con la riga
  nel §11 di `CLAUDE.md`.

## Tappe suggerite
1. `analisiCorsa.js` + sezione corsa nel Report dell'atleta senza confronti, soglie stimate, interruttore.
2. Confronti fra periodi (prima, anno).
3. Lista di squadra nel Report e confronto fra atleti.
4. Due corse a confronto.
5. Tabella `soglie_atleta` e foglio «Soglie» (dopo il sì al file SQL).
