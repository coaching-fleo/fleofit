# Home coach e atleta in pausa

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-nonies. Il rework della Home coach (27/08/2026)

Nasce dallo stesso progetto Claude Design della Home atleta
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Home Coach.dc.html`, opzione **2b**.
Come per l'atleta, la logica di `Home.jsx` non è stata riscritta: sono cambiati il JSX del
ramo coach, la query che lo alimenta, e i numeri che quel ramo mostra.

### Il problema, in una riga
La Home coach non conteneva **un solo dato**: era un menù. Logo, CTA «Crea Workout», lista
delle attività di oggi e ieri, due card verso destinazioni che sono **già nella navbar**,
bottone archivio. L'unica informazione presente — chi ha fatto cosa ieri — è la meno utile
la mattina, perché guarda indietro. Quello che il coach non vedeva è **chi sta per sparire**.

### ⚠️ L'eroe è cambiato in corsa, ed è la cosa da sapere prima di tutto
La prima stesura del 27/08 metteva in cima **«richiedono attenzione»**. La revisione dello
stesso giorno dell'artboard `2b` lo ha sostituito con i **feedback**, e la ragione non è
estetica: chi è fermo da nove giorni **lo è ancora fra un'ora**, mentre una nota non letta è
l'unica cosa in pagina che ha già **un mittente in attesa**. Chi è fermo non è sparito — è
sceso sotto la CTA, con lo stesso dato di prima. Se questo documento e il codice dovessero mai
contraddirsi su quale sia l'eroe, la fonte è `src/pages/Home.jsx`, ramo `role !== 'athlete'`.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **L'eroe: «feedback nuovi»** — le note (con RPE) e le note vocali che il coach non ha
   ancora aperto. Ogni riga porta **la citazione**, non solo il nome: un contatore senza il
   testo obbliga ad aprire quattro schermate per sapere se una delle quattro era urgente.
   Tre citazioni in pagina (`FEEDBACK_IN_HOME`), il resto dietro un «+N altri».
   ⚠️ Il numero grande è `elementi.length` (le cose da leggere), **non** `totale`
   (che somma vocali e note, e per una riga con entrambe vale due).
2. **La squadra della giornata** — «5/7 completati», la barra a segmenti, i volti con
   l'anello colorato e l'RPE sotto. Sostituisce la lista «Attività oggi e ieri», che
   elencava gli eventi uno per uno senza mai far vedere l'insieme. Il giorno si cambia in
   fondo alla card: ieri è consultazione, la domanda della mattina è su oggi.
3. **La CTA «Crea workout»**, unica superficie gialla piena della pagina.
4. **Archivio** (e **Profilo** solo per `admin`), in forma di riga.
5. **«Richiedono attenzione»** — nessun allenamento *completato* da 5 giorni o più. Una
   condizione sola, di proposito: è l'unica a cui la risposta è sempre la stessa, una
   telefonata. Massimo quattro nomi (`MASSIMO_FERMI_IN_HOME`): oltre, smette di essere una
   chiamata all'azione e diventa una lista, e una lista non si chiama.
6. **Copertura 3 giorni** — quanti atleti hanno almeno un allenamento assegnato da oggi a
   fra due giorni. Non è vanità: è l'unico numero della Home che dice «devi programmare adesso».
7. **Allenamenti scaduti** — in fondo, in forma di lista: è lavoro da smaltire, non un
   allarme. Accanto all'atleta fermo si mescolavano due problemi di segno opposto.

**La Live Coach Cam** resta una barra sopra l'eroe, non una sezione con un titolo: dura
quanto un allenamento, e per 23 ore al giorno quel titolo stava sopra il vuoto.

### 🔴 «Manda promemoria» NON è stato implementato, ed è una scelta obbligata
L'artboard mette un bottone «Manda promemoria» nella card degli atleti fermi. **Non c'è
nessun modo di farlo funzionare dal client**, e vale la pena scriverlo perché sembra una
dimenticanza:
- la policy RLS di `notifications` è `auth.uid() = user_id`, quindi il coach **non può
  inserire una notifica per un altro utente** (§4-bis: è una delle policy scritte bene);
- `send-reminders` non ha una modalità «promemoria a QUESTO atleta»: `immediate` manda
  «Nuovo Allenamento!», che è un altro messaggio. Aggiungerla è un **deploy** di una
  funzione **condivisa con la web app in produzione** (§1.1), non una modifica di UI.

Al suo posto la **riga intera è il bersaglio** e apre la scheda dell'atleta. È anche più
corretto del design: con più nomi elencati, un «Apri» in fondo alla card non dice quale
atleta apre. La voce sta in BACKLOG.

### ⚠️ Il ramo atleta NON si vede più dalla Home coach (28/08/2026)
Fino al 28/08 il ramo atleta era renderizzato per `role === 'athlete' || role === 'admin'`:
in fondo alla Home coach comparivano quindi l'**allenamento di oggi** (o «Giorno di rest»),
l'**anello della settimana**, **Serie** e **Volume · RPE**. Erano i numeri di *una* persona
in una pagina che parla di dodici, e per il coach dicevano sempre rest — il suo account è
escluso da chi si segue (`COACHING_ID`), quindi non ha allenamenti propri. Il bento
compariva **sempre**, anche senza un dato: `weeklyStatus` nasce già con sette giorni, quindi
`weeklyStatus.length > 0` era vero al primo render.
Ora il ramo atleta è `role === 'athlete'` e basta, **e con esso non parte più la query sullo
storico personale** (due `select` in meno a ogni apertura della Home coach). Chi vuole quella
vista passa da **Impostazioni → «Anteprima come atleta»**, che mette `adminRoleOverride` e
rende la Home atleta intera.
Insieme è uscita la riga **«Profilo»**: era l'unico collegamento a `/profile` per l'admin, e
resta raggiungibile dalla stessa anteprima, dove la navbar ne ha la voce.
✅ **E dal 28/08/2026 nemmeno la testata** (chiuso il giorno stesso). Il corpo era stato
separato, il ramo della **testata** no: guardava anch'esso `role === 'athlete' || role ===
'admin'`, quindi sopra una pagina che parla di dodici persone il coach leggeva il saluto
dell'atleta — «Buongiorno, Federico», la settimana ISO e la frase motivazionale del giorno.
`HeaderCoach` («ven 28 agosto · 9 atleti · 2 in pausa» + «FLEOFIT Coach») **esisteva già ed
era codice irraggiungibile**: l'unico ruolo che lo apriva era `'coach'`, che l'onboarding non
assegna (`App.jsx`). Ora la regola della testata è la stessa del corpo — `role === 'athlete'`
di qua, tutti gli altri di là — ed è la testata dell'artboard `Home Coach.dc.html` 2b.
⚠️ È anche la ragione per cui i **test storici** di questa sezione montano `'coach'` e non si
erano accorti di niente: i tre test nuovi montano `'admin'`, l'unico ruolo che esiste davvero.
Il numero di atleti è `atletiCoach.length`, che **esclude già `COACHING_ID`** (il filtro sta
nel fetch): è quello della rubrica, non uno più grande. Chi è in pausa **resta nel totale** e
si dichiara a parte, altrimenti i numeri delle sezioni sotto — che la pausa la escludono —
sembrerebbero sbagliati.

### Cosa è uscito
Le card **«Calendario»** e **«Atleti»**: sono già due voci della navbar coach (verificato in
`Navbar.jsx`), e vale il corollario della Regola dell'Eroe Unico applicato all'atleta il 26/08.
L'**archivio resta**, come riga sotto la CTA: è materiale di lavoro del coach, non una
destinazione duplicata. Il **Profilo** resta anch'esso come riga, ma **solo per `admin`**:
è l'unico ruolo che non ha quella voce in navbar. Resta una sola superficie gialla piena in
pagina, «Crea workout», come da Regola del Tratto Unico.

### Una query sola al posto di cinque
`Home.jsx` carica ora `athletes` (righe, non solo il conteggio) e **un unico** `athlete_workouts`
sulla finestra `[oggi − 45 giorni, oggi + 2]`, con i join su `athletes` e `workouts`. Fermi,
scaduti, copertura, feedback e squadra della giornata sono tutti `useMemo` su quelle due liste:
cinque `select` sullo stesso intervallo sarebbero stati cinque round trip per gli stessi dati.

### ⚠️ Le cinque trappole di questo codice
1. **`athlete_workouts` non ha `created_at`.** Quindi «feedback nuovo» **non può** voler dire
   «arrivato dopo il tuo ultimo accesso»: vuol dire «che non hai ancora aperto», e l'elenco
   degli id già letti sta in `localStorage.fleofit_feedback_visti_<uid>`. Conseguenza da
   conoscere prima di dire che è un bug: **il "letto" è per dispositivo, non per account**.
   L'alternativa richiederebbe una colonna, e lo schema è congelato (regola 0-bis).
2. **L'elenco dei già letti si legge in un `useMemo`, non in un `useEffect` con `setState`.**
   Non è stile: con l'effetto, scrivere i letti farebbe sparire la lista **sotto le dita del
   coach** nello stesso istante in cui la apre. Così il valore si rilegge solo quando cambiano
   i dati, cioè al prossimo caricamento — che è quando il contatore deve scendere.
3. **`voice_note_url` è UNA colonna per una comunicazione bidirezionale** (CLAUDE.md §4): non
   esiste modo di sapere se l'ha registrata l'atleta o il coach. Si contano perciò solo le
   assegnazioni **completate**, dove la nota accompagna il completamento. È un'approssimazione
   voluta, non una svista.
4. **Aprire un feedback segna letto SOLO quello.** Fino alla revisione il gesto era «apro la
   lista, li leggo tutti», perché la lista era chiusa e il numero era l'unica cosa visibile.
   Ora le citazioni sono in pagina: azzerare l'arretrato al primo tocco cancellerebbe tre
   feedback che il coach non ha ancora guardato. C'è un test che lo prende.
5. **«In corso» viene dalla presenza Realtime, non dal database.** `athlete_workouts` non ha
   uno stato «iniziato»: l'unica fonte che distingua «non ha ancora finito» da «lo sta facendo
   adesso» è il canale `global_live_workouts` della Live Coach Cam. La presenza è indicizzata
   per `athleteWorkoutId` (è la chiave con cui `WorkoutDetail` fa `track`), quindi l'`athlete_id`
   si ricava dall'assegnazione già caricata — nessuna query in più, nessuna modifica a
   `WorkoutDetail`. Conseguenza voluta: **gli atleti che corrono non compaiono mai «in corso»**,
   perché la corsa non ha il timer guidato e quindi non traccia presenza (§7).

### 🔴 Il difetto che il filtro dell'account coach nascondeva
`stats.athletes` contava `athletes` **senza escludere `COACHING_ID`**, mentre `Athletes.jsx` lo
esclude da sempre: la vecchia card «Atleti» diceva quindi un numero diverso da quello della
rubrica. Innocuo finché era solo un'etichetta; con l'eroe non lo è più — il coach sarebbe
comparso **fra i propri atleti fermi** ogni volta che non si allena, e avrebbe falsato anche la
copertura. Ora il filtro è nella Home, ed è coperto da un test.

### Il codice morto che il rework ha lasciato indietro, e che è stato rimosso
`attivitaRecente` (in `statisticheCoach.js`) e i componenti `CellaFeedback`, `CellaCopertura`,
`EsitoAttivita`, `VuotoSezione` (in `HomeCoachUI.jsx`) non avevano più chiamanti dopo la
revisione: sono stati cancellati insieme ai loro test, invece di restare come terza copia di
qualcosa che nessuno chiama (§9 punto 2). `HeroAttenzione`/`HeroTuttiAttivi` sono diventati
`SezioneAttenzione`/`TuttiAttivi`: **il nome dice il rango**, e chiamare «Hero» qualcosa che
sta sotto la CTA è il modo in cui il prossimo lettore rimette l'ordine sbagliato.

---

## 9-decies. «Atleta in pausa» (27/08/2026)

Richiesta del committente: un atleta che avvisa di volersi fermare non deve più comparire fra
quelli che **richiedono attenzione** nella Home coach, ma deve restare nella rubrica con tutto
il suo storico.

### 🔴 Perché NON è una colonna, e cosa comporta
`athletes.is_paused` sarebbe una migrazione, e **lo schema è congelato** fino all'approvazione
su App Store (regola 0-bis): il database è uno solo e serve anche la web app in produzione,
senza staging. Lo stato vive quindi dentro `athletes.notes` — la nota che il coach scrive
per l'atleta — nel
prefisso `[PAUSA: yyyy-MM-dd]`, con **lo stesso meccanismo già usato per l'RPE** dentro
`athlete_workouts.notes` (§4). Tutto passa da `src/lib/pausa.js`.

Le tre conseguenze da conoscere **prima** di dire che è un bug:
1. **La web app su `main` non conosce il marcatore.** Se il coach modifica la nota da
   lì, il prefisso può sparire e l'atleta torna fra quelli da chiamare. È lo stesso rischio
   dell'RPE (§1.1), ma si comporta meglio: il guasto è **visibile** — l'atleta ricompare — e si
   ripara con un tocco. Non perde dati.
2. **Chiunque scriva `athletes.notes` deve passare da `formatNotePausa`.** La modale «Modifica
   profilo» faceva `.update({ notes: form.notes })` con il testo grezzo: senza il round-trip,
   ogni «Salva» avrebbe cancellato la pausa **in silenzio**. C'è un test che lo prende.
3. **Il marcatore vale SOLO in testa alla nota.** Altrimenti bastava che il coach scrivesse
   «ne parliamo, magari [PAUSA] a settembre» perché un atleta sparisse dagli allarmi senza che
   nessuno l'avesse deciso.

### Dove la pausa ha effetto, e dove no
| Superficie | Effetto | Perché |
|---|---|---|
| Home → **Richiedono attenzione** | esce | è la richiesta |
| Home → **denominatore dell'eroe** e **Copertura 3 gg** | esce dal totale | «2 di 7» quando due dei nove si sono fermati. Contarlo fra i «senza allenamento» vorrebbe dire chiedere al coach di programmare per chi ha chiesto di fermarsi |
| Home → **Allenamenti scaduti** | esce | uno scaduto di chi è in pausa non è lavoro da smaltire: è la conseguenza attesa. Resta visibile nella sua scheda |
| Home → **header** | «9 atleti · 2 in pausa» | senza, i numeri sotto contraddicono la rubrica e sembrano sbagliati |
| Home → **Attività oggi e ieri** | **resta** | è consultazione di ciò che è successo davvero. Se un atleta in pausa si allena, il coach deve vederlo — ed è il segnale per riattivarlo |
| **Atleti** (rubrica) | resta, con la pillola «In pausa» | è la lista in cui deve restare, ed è l'unico posto dove il coach si accorge di averne messo in pausa uno e dimenticato |

`atletiFermi`, `allenamentiScaduti` e `copertura` applicano il filtro **da sé** invece di
aspettarsi una lista già ripulita dal chiamante: sono le funzioni che producono un allarme e un
totale, e chi si dimentica il filtro non ottiene un errore — ottiene una telefonata a chi aveva
chiesto di non essere chiamato.

### ⚠️ Due dettagli di interfaccia che non sono estetica
- **La conferma c'è solo per METTERE in pausa, non per toglierla.** Mettere in pausa spegne un
  allarme, e uno spegnimento per errore non si nota. Toglierla riaccende, e un allarme di troppo
  si vede da solo.
- **La pillola «In pausa» è nascosta all'atleta.** `AthleteDetail` è anche `/profile`, cioè la
  scheda che l'atleta vede di sé: la pausa è uno stato interno della programmazione del coach, e
  mostrarla lì vorrebbe dire comunicare «ti ho messo in disparte» con una pillola arancione
  invece che parlandoci.

> ⚠️ **`athletes.notes` è VISIBILE all'atleta, ed è giusto così.** Confermato dal committente il
> 27/08/2026: è una nota che il coach scrive *per* l'atleta, non su di lui, e `AthleteDetail` la
> rende senza guardia di ruolo di proposito. Chi legge «note private» in una vecchia versione di
> questo documento non lo prenda per un difetto da correggere.
> Due conseguenze per la pausa, entrambe già gestite:
> - il marcatore **non si vede mai** — né nella scheda né nel campo della modale di modifica —
>   perché ovunque si mostra `parseNotePausa(...).testo` e mai il valore grezzo;
> - **anche l'atleta può salvare quella nota** (il bottone «Modifica» su `/profile` non è
>   riservato al coach), e il round-trip di `formatNotePausa` nella modale vale per entrambi i
>   ruoli: salvare il proprio profilo **non** annulla la pausa. C'è un test.
>
> Resta vero che il valore grezzo è raggiungibile dall'atleta per altre vie (l'export JSON, una
> chiamata all'API): il marcatore nasconde lo stato dall'interfaccia, non lo cifra.

---

## 9-ultime-sedute. «Ultime sedute chiuse» nella Home desktop (13/10/2026)

Sotto le due colonne della Home coach desktop: le sedute chiuse negli ultimi 7 giorni
(oggi + 6), raggruppate per giorno, con RPE dichiarato, gradimento, nota e vocale.
Logica in `src/lib/ultimeSedute.js`, calcolata DENTRO `HomeCoachDesktop` (chunk pigro) sulle
righe che la Home ha già: nessuna lettura nuova.
- ⚠️ Non è «tempo reale»: `athlete_workouts` non ha un orario, e Realtime su quella tabella
  è configurazione del database condiviso. Dentro un giorno l'ordine non dice chi ha finito prima.
- Sul desktop la Home rilegge quando la finestra torna visibile, al massimo una volta al minuto.

## 9-cruscotto. Il cruscotto della Home coach (14/10/2026)

Il committente non voleva la Home coach «né per i contenuti né per l'aspetto», su
telefono e desktop. Il disegno approvato è la tela Claude Design «Home coach FLEOFIT»
(due tavole, Desktop e Telefono). Al posto dell'eroe dei feedback, della squadra, dei
fermi, della copertura e — sul desktop — di «Ultime sedute chiuse», ora c'è un cruscotto
che risponde alle domande del mattino nell'ordine in cui il coach se le fa:

1. **Il polso del team**: aderenza a 7 giorni (in punti sulla settimana prima), come sta
   il team oggi («Come stai»), RPE medio della settimana accanto all'intensità prevista,
   prossima gara. Sul telefono è una riga che scorre di lato.
2. **Oggi**: chi si allena, con cosa, e le quattro tacche di «Come stai». Un **allarme**
   (riquadro rosso, «Alleggerisci») è un allenamento con intensità prevista ≥ 8 per chi
   stamattina ha risposto 1 o 2 ad almeno una domanda (in pagina: «ha un allenamento intenso oggi: guarda come sta»); con un allenamento leggero è solo
   un avviso arancione. A cose fatte non suona più.
3. **Da rivedere nel programma**: i segnali che si vedono solo su più sedute — RPE
   dichiarato stabilmente sopra (≥ +1,5) o sotto (≤ −2) l'intensità programmata su almeno
   tre sedute, carico (minuti × RPE) della settimana ≥ 30% sopra la media delle quattro
   precedenti, esercizi saltati/ridotti/cambiati almeno due volte secondo «Dalle note».
4. **Da smaltire**: feedback, fermi e scaduti in UNA lista (`cosaGuardare`).
5. **La settimana** (desktop) / **Prossimi 3 giorni** (telefono): la griglia atleti ×
   giorni di `grigliaTeam`; un giorno futuro vuoto è tratteggiato, «da programmare».
6. **Gare in arrivo**: le gare dei prossimi 60 giorni, una per workout con i nomi.

Report e Archivio restano come righe in fondo al telefono (non hanno una voce nella tab
bar); la CTA gialla «Crea workout» è uscita dal telefono (c'è «Workout» nella tab bar).

### Dove sta
- `src/lib/cruscottoCoach.js` — tutti i conti, puri, testati (`cruscottoCoach.test.js`,
  verificati per mutazione). Le soglie sono costanti in testa al file.
- `src/useCruscottoCoach.js` — il hook che li mette insieme.
- `src/components/CruscottoCoachUI.jsx` — le card, `compatto` = telefono.
- `src/components/HomeCoachTelefono.jsx` e `HomeCoachDesktop.jsx` — le due disposizioni,
  **entrambe pigre**.
- `Home.jsx` carica: la finestra di prima allungata fino a domenica, più tre letture
  nuove — `come_stai` di oggi, `note_estratte` delle ultime 4 settimane
  (`leggiEstrattiDal`), le assegnazioni dei prossimi 60 giorni per le gare. Ognuna che
  fallisce lascia `[]`: si spegne la sezione, non la Home.

### ⚠️ Le trappole
1. **Il peso.** `segnaliProgramma` importa `dalleNote.js`, che importa le regole di
   `estrai-note` (con il testo delle istruzioni all'IA). Importato da `Home.jsx`, il chunk
   `index` è salito da 597 a 623 KB: lo scarica anche ogni atleta. Per questo i conti
   stanno nel hook e il corpo del telefono è pigro come il desktop; le due costanti che
   servono alle query (`GIORNI_SEGNALI`, `GIORNI_GARE`) stanno in `statisticheCoach.js`.
   Dopo il lavoro `index` è a 585 KB (è uscito anche il codice morto).
2. **L'aderenza lascia fuori OGGI**: la mattina nessuno ha ancora fatto niente, e contarlo
   farebbe crollare il numero ogni mattina.
3. **«Alleggerisci» non modifica niente**: apre l'allenamento di quell'atleta. Il workout
   può essere assegnato a più atleti, e cambiarlo per tutti non è un tocco.
4. **Il riposo non esiste nei dati**: un giorno passato vuoto è riposo (grigio), uno
   futuro vuoto è «da programmare» (tratteggio). Non c'è modo di distinguere un riposo
   PROGRAMMATO da un buco.
5. **Lo «scarico prima della gara»** della tela non c'è: richiede una regola che il
   committente non ha ancora deciso.
6. L'oggi/ieri della vecchia card squadra è uscito: la domanda del mattino è su oggi.
7. 🔴 **Frasi semplici, sugli allenamenti e non sulla persona** (richiesta del
   committente, 14/10/2026). Erano «Giulia lo sente più duro del previsto», «Marco salta
   i Wall Balls», «Sara non sta bene»: lette con malizia sono un giudizio o una diagnosi.
   Il secondo tentativo, «RPE sopra l'intensità programmata», era giusto ma **troppo
   tecnico per la Home**: il tecnico va nei report e in Analisi. Ora: «allenamenti più
   faticosi del previsto», «ha saltato Wall Balls 2 volte», «ha un allenamento intenso
   oggi: guarda come sta», «1 da tenere d'occhio». Chi aggiunge un segnale scrive così.

Codice uscito: `HeroFeedback`, `HeroNessunFeedback`, `SquadraOggi`, `SezioneAttenzione`,
`TuttiAttivi`, `BarraCopertura`, `CtaCreaWorkout`, `TitoloSezione`, `RigaAttivita`,
`AzioneApri` (`HomeCoachUI.jsx`) e `src/lib/ultimeSedute.js` con il suo test.
Nell'ambiente di prova (`VERSIONE_SEME` 10) quasi tutti rispondono oggi a «Come stai»:
Sara arriva alle ripetute con una notte pessima (riquadro rosso), Giulia ha dormito poco
ma ha un fondo lento (avviso arancione). E c'è una **settimana piena**: `PIANO` in
`demoSemi.js` programma da oggi ai sei giorni dopo ogni atleta seguito, solo sedute da
fare e senza raddoppiare un giorno già assegnato — il passato resta quello degli scenari
delle altre schermate. Hyrox Milano ha quattro atleti, più una mezza maratona per Andrea.

### 06/11/2026 — l'archivio esce dalla Home coach
Su richiesta del committente la riga «Archivio workout» in fondo alla Home coach telefono è
stata tolta: l'archivio ha ora la sua voce nella tab bar (`Navbar.jsx`). Chi ci arrivava da
Home e poi toccava la voce vedeva sparire la freccia indietro (`daBarra`, `WorkoutsArchive.jsx`).
Resta solo «Report settimanale». Le frasi sopra che dicono «l'archivio resta come riga» sono storiche.

## 9-riepilogo. La Home coach «Riepilogo» (10/11/2026)

Proposta B3 (prototipo `tools/design-home/proposta-b3.html`, spec
`docs/superpowers/specs/2026-11-10-home-coach-riepilogo-design.md`). Il
cruscotto del 14/10 elencava le **persone**: con centinaia di atleti la Home
diventava infinita. La Riepilogo mostra **numeri**, e ogni numero apre la lista
delle persone: la pagina ha la stessa lunghezza con 11 o con 500 atleti.

- **Ordine (telefono)**: card gialla «X di Y hanno già finito» con da fare / in
  corso / fatti e la barra per categoria · allarme «stanno male» (stessa regola
  di `oggiConComeSta`) · Feedback da leggere + Da programmare (prossimi 3 giorni,
  da domani) · In allenamento oggi (foto, scorre) · Prossimi giorni (14 card)
  · Da guardare (4 contatori) · Il team (2×2, `PolsoTeam griglia`) · Gare (3,
  con quanti atleti) · Scarpe · Report. Sul desktop gli stessi pezzi in griglia,
  più **Analisi** (sul telefono Analisi rimanda al Report).
- **Il foglio** (`FoglioListaCoach`): dal basso sul telefono, pannello a destra
  sul desktop. Ricerca senza accenti, filtri con i conteggi, **60 righe alla
  volta**. Tocco: oggi/allarme/scaduti → la seduta; feedback → `apriFeedback`;
  da programmare e giorno vuoto → `/create?athlete_id=…&date=…`; fermi e da
  rivedere → la scheda atleta. Niente azioni di massa (fuori da questo lavoro).
- **La fila delle foto** si disegna **20 alla volta**: le altre arrivano
  scorrendo (a 400px dalla fine), in coda «+N · Vedi tutti». Nessuno resta fuori.
- **Le liste sono intere**: la classica taglia i fermi a 4
  (`MASSIMO_FERMI_IN_HOME`) e gli scaduti a 5; la Riepilogo riceve tutto
  (`scadutiTutti` in `Home.jsx`, calcolato solo se serve).
- **Mai uno zero**: contatori, card e giorni a zero dicono ✓ verde.
- **File**: `src/lib/riepilogoCoach.js` (conti puri), `src/useRiepilogoCoach.js`
  (conti + cosa mostra ogni lista, condiviso dalle due disposizioni),
  `RiepilogoCoachUI.jsx`, `FoglioListaCoach.jsx`, `HomeRiepilogoTelefono.jsx`,
  `HomeRiepilogoDesktop.jsx`. Tutto pigro: `useRiepilogoCoach` porta dentro
  `useCruscottoCoach` (e quindi «Dalle note»), **mai** da importare in `Home.jsx`.
- **La Home di prima resta**: interruttore «Home classica» in Impostazioni →
  Solo coach, per dispositivo (`src/lib/homeClassica.js`, chiave
  `fleofit_home_classica`). `CruscottoCoachUI`, `HomeCoachTelefono`,
  `HomeCoachDesktop`, `useCruscottoCoach` non sono cambiati (solo la prop
  opzionale `griglia` di `PolsoTeam`). I test del cruscotto accendono
  l'interruttore nel `beforeEach`.
- **Fuori**: il «+» centrale nella tab bar, Analisi sul telefono, azioni di
  massa, i conti nel database (con molte centinaia di atleti serviranno: è una
  funzione nuova, quindi un sì allo schema).

### La profondità della Riepilogo (11/11/2026)
Il committente: «manca del premium feel, è tutto troppo piatto». Le card erano `#161618` piatte;
ora ogni card di primo livello è la **carta sollevata** (`CARD` di `src/lib/stiliCard.js`, la
stessa della Home atleta), le righe dentro restano piatte. Colore nelle ombre solo sugli stati:
hero gialla (gradiente tonale + luce sul bordo), avviso «sta male» (glow rosso), card «oggi»
della fila giorni (`GIORNO_OGGI`), bottoni Leggi/Programma. «Da guardare» e «Gare» sono UNA
carta con righe divise da hairline (`[&+&]:before`), non più quattro card separate. Numeri in
`tabular-nums`. Anche le tessere del team in modalità `griglia` (`CruscottoCoachUI`) usano `CARD`,
e il foglio lista ha gradiente, ombra verso l'alto e campo di ricerca incassato.
«Da guardare», tre giri lo stesso giorno: icona decorativa nel quadratino = «AI slop» per il
committente; solo numeri grandi senza icone né frecce = «non si capisce che è cliccabile».
Approvata la terza: il **numero dentro il quadratino colorato** (al posto dell'icona) + freccia
in un cerchio a destra. Il quadratino e la freccia restano: sono il segnale del tocco.
Poi, lo stesso giorno: «troppa colorazione in tutta la home». La Riepilogo è ora **in scala di
grigi**: giallo solo per la card di oggi, i link delle sezioni e il giorno di oggi; rosso solo per
«sta male». Categorie (pillole sulle foto, barre dei giorni, barra sul giallo in toni di nero),
conti di «Da guardare», bottoni Leggi/Programma (vetro chiaro) e note del team non si colorano più.
Il verso di una variazione lo dice la freccia ↑↓, non il colore. In «Da guardare» il numero sta in
un quadratino e ogni riga ha la freccia in un cerchio: una prova senza (solo numeri grandi) non si
capiva più che fosse toccabile.
Ancora lo stesso giorno, tutto grigio era «veramente troppo». **La via di mezzo, quella tenuta**:
superfici neutre (card, bottoni secondari in vetro, quadratini) e il colore solo nei segni piccoli —
la cifra di «Da guardare», l'icona e la freccia nel cerchio di Leggi (giallo) e Programma (azzurro),
il pallino della categoria sulle foto, le barre sottili dei giorni e della card gialla, le note del
team. Superfici piene di colore: solo la card di oggi e il rosso di chi sta male.
E ancora (11/11/2026): **niente banner Scarpe nella Riepilogo** (telefono e desktop). Sul desktop
le Scarpe sono una voce della `BarraLaterale` (dal 02/12/2026 `BarraAlta`, voce «Extra»), visibile solo se `useFunzione('scarpe')` è accesa;
sul telefono il coach ci arriva da Impostazioni. La Home classica il banner lo tiene. Sul desktop
le foto di «In allenamento oggi» sono 124×160 (erano 160×214); sul telefono restano 148×196.
E ancora (11/11/2026): **i «Prossimi giorni» sono il calendario della proposta B2**, non più le card
dei giorni (`GiorniProssimi` resta nel file ma la Riepilogo non lo usa). `CalendarioProssimi` in
`RiepilogoCoachUI.jsx`: due settimane (`piano` del cruscotto, `GIORNI_SCORRIMENTO`), nomi fermi a
sinistra («Andrea C.» sul telefono, intero sul desktop), sul telefono colonne da 64px che si scorrono,
sul desktop le due settimane si dividono la riga e c'è la legenda. Le celle sono `Cella` di
`CruscottoCoachUI` (esportata): con `onProgramma` il «+» tratteggiato è un bottone che apre il builder
per quell'atleta e quel giorno. ⚠️ La nota sopra conta come la card «Da programmare»
(`notaCalendario` in `useRiepilogoCoach`, chi ha almeno un giorno vuoto nei prossimi 3), NON come
`notaPiano` della classica (chi non ha niente): insieme dicevano «8 da programmare» e «tutti
programmati». **Oltre 20 atleti** (scelta del committente fra quattro, 11/11/2026: «prima chi è scoperto»):
`righeCalendario` di `riepilogoCoach.js` mette in testa chi ha un giorno vuoto nei prossimi 3 e ne
tiene `MASSIMO_CALENDARIO` (20); sotto c'è «Mostra tutti i N atleti», che apre `FoglioCalendario`
(tutte le righe e la ricerca per nome; dal basso sul telefono, a destra largo sul desktop). Fino a 20
l'ordine resta quello del piano. Scartate: filtri sopra il calendario, gruppi per categoria, le card
dei giorni al posto della griglia. Per provarlo nel demo (10 atleti) si abbassa il tetto a mano.
Il calendario intero sul **desktop** (11/11/2026) è una finestra al centro (max 1180px, 86vh), non
un pannello laterale: in testa titolo, ricerca (300px) e chiudi su una riga, la legenda sotto, e la
riga dei giorni resta ferma (`sticky`) mentre si scorrono gli atleti — per questo lì la griglia non
scorre di lato (`testaFerma` in `CalendarioProssimi`). Il foglio ordina SEMPRE con
`primaGliScoperti`, anche sotto i 20: prima diceva «prima chi è da programmare» senza farlo.

### Il calendario scorre dentro (25/11/2026)
Richiesta del committente: «Prossimi giorni» non allunga più la Home. `CalendarioProssimi` riceve
`righeVisibili` e diventa un riquadro che scorre in verticale (e di lato sul telefono), con la riga
dei giorni ferma in alto e una sfumatura in fondo finché c'è altro sotto. Il tetto si **misura**
sulla prima riga che resta fuori (`[data-riga]`), non si calcola.
- **Telefono: 6 righe** (`RIGHE_CALENDARIO_TELEFONO`): 263px su 812, un terzo dello schermo, così
  sopra e sotto resta Home da scorrere e il dito non resta intrappolato nel riquadro.
- **Desktop: dall'altezza della finestra** (`righeCalendarioDesktop`, metà finestra, fra 8 e 15
  righe; misurato nel demo: carta = 96 + 36·righe px). 1366×768 → 8 righe (carta ~58% della
  finestra) · 1440×900 e 1536×864 → 9 · 1920×1080 → 12 (~55%) · 1920×1200 → 14 · 2560×1440 → 15 (~49%).
  Segue il ridimensionamento della finestra.
- **Il nome apre la scheda atleta** (`onAtleta` → `onApriAtleta`). Ogni uscita dal riquadro (nome,
  cella, «+») annota pagina e riquadro con `ricordaCalendario` di `useRiepilogoCoach`, nella stessa
  memoria della lista (`listaDaRiprendere`, `lista: null`): al ritorno (POP) tornano la pagina,
  lo scorrimento verticale e quello di lato. Il foglio «Mostra tutti» non è cambiato: oltre 20
  atleti resta lui (il riquadro ne disegna al massimo 20, `MASSIMO_CALENDARIO`).
  Test: `RiepilogoCoachUI.test.jsx`, `HomeRiepilogo.test.jsx`, `riepilogoCoach.test.js`.
- **Anche nel foglio «Mostra tutti»** (`FoglioCalendario`) il nome apre la scheda atleta. Ogni
  uscita dal foglio (nome, cella, «+») annota con `ricordaFoglioCalendario` la ricerca scritta, lo
  scorrimento verticale del corpo (`[data-corpo-foglio]`) e quello di lato; al ritorno (POP) la Home
  riapre il foglio con `ripreso` (`foglioCalendarioRipreso`), sopra la Home dov'era.
- **Il demo ha 50 atleti in più** (`af-01…af-50` in `demoSemi.js`, seme 27), senza ritratto, per
  provare le liste lunghe.

### «In allenamento oggi»: il foglio veloce (25/11/2026)
Richiesta del committente: il tocco su una foto della fila non porta più dritto alla seduta, apre
`FoglioSedutaOggi` (dal basso sul telefono, finestra al centro sul desktop): testata con foto e
nome intero (→ scheda atleta), «Come sta oggi» 2×2 se ha risposto, la card dell'allenamento
(categoria, stato, titolo senza codice, ~minuti e intensità, una riga per blocco/tratto/gruppo da
`anteprimaSeduta` di `src/lib/anteprimaSeduta.js`, e se fatto RPE e nota) che porta alla scheda
allenamento. La durata è `durataStimataReale`: niente minuti per Custom e Gara.
- Il foglio si alimenta dai dati già in Home (`assegnazioni`, `comeStai`): nessuna lettura in più.
- **Ritorno**: `vaiAtletaDaSeduta` / `vaiAllenamentoDaSeduta` di `useRiepilogoCoach` annotano in
  `listaDaRiprendere.seduta` quale seduta, la fila (`scrollLeft` e quante card erano disegnate,
  passate da `FilaOggi` col tocco) e lo scorrimento del corpo del foglio; al POP tornano tutti, più la Home.
- **Anche la lista «Tutti»** apre il foglio veloce (`apreFoglio` nel contenuto del foglio: il tocco
  non esce dalla Home e non annota niente). Il foglio veloce sta SOPRA la lista; uscendo da lì si
  annotano tutti e due (`lista` col filtro + `seduta`) e al ritorno tornano entrambi.
  🔴 Due fogli impilati: `useScorrimentoBloccato` non rifà il blocco se il body è già fisso —
  rifarlo scriveva `top: -0px` (scrollY sotto un body fisso è 0) e la Home sotto saltava in cima.
- **Il ridisegno (25/11/2026, «troppo spoglio, poco d'impatto»)**: il foglio usa le mosse che la
  Home già possiede. Testata = la foto a tutta larghezza (come le card della fila) che sfuma nel
  fondo `#18181b`, stato in alto, corsia e nome a 30px in basso, pillola «Scheda ›»: tutta la
  testata è il bottone della scheda atleta. Senza foto: iniziali enormi in filigrana su un velo
  del colore della corsia. Poi i numeri grandi (durata in min, intensità con 10 tacche nel colore
  della corsia, RPE se fatto: celle che mancano non si mostrano), «Come sta oggi» a tacche 1–5
  nella scala di `TONI_RISPOSTA` con la fascia (Bene / Così così / Non bene), i blocchi come
  sequenza con puntini uniti da un filo (riscaldamento/recupero neutri, il resto nella corsia),
  la nota in un pozzetto, e il bottone «Apri allenamento» pieno nel colore della corsia col suo
  glow (unica CTA del foglio). I dettagli del blocco vanno a capo sotto il nome: sulla stessa
  riga si mangiavano il nome.
- **La foto (25/11/2026, «sul desktop viene troppo tagliata»)**: la testata è diventata il
  componente condiviso `TestataFoto` (`DESIGN.md`, «La Testata con Foto»), che sceglie fra foto
  *piena* e *ancorata* a destra secondo quanta foto resterebbe visibile (`modoFoto`), e senza foto
  disegna il monogramma alto quanto la testata. La stessa testata ora apre la scheda atleta
  (`scheda-atleta.md`, «9-testata-con-foto»).
- ⚠️ Nel demo un cambio ai hook con la pagina aperta dà «Rendered more hooks» (aggiornamento a
  caldo): si ricarica la pagina, non è un errore del codice.
- Test: `anteprimaSeduta.test.js`, `HomeRiepilogo.test.jsx`.

## Chi si è appena iscritto non è «fermo» (11/11/2026)

Segnalazione del committente: un coach appena registrato apriva la Home e trovava **sé stesso**
in «Da smaltire», «Non si allena da 45+ giorni». Lui resta nella rubrica di proposito (chi guarda
può allenarsi, `scheda-atleta.md`); l'errore era in `atletiFermi`, che dava `giorni = finestra` a
chiunque non avesse completamenti, **anche a chi non aveva mai avuto niente da fare**.
Ora, senza completamenti, si è fermi solo se c'è un allenamento con data già arrivata (nella
finestra) da almeno `GIORNI_FERMO` giorni, e i giorni si contano da quello (tetto: la finestra;
`oltre` resta vero, quindi «Non si allena da 12+ giorni»). Chi non ha niente in programma lo dice
la copertura, non l'allarme. Vale per tutti quelli che usano `atletiFermi`: Home classica e
Riepilogo, fascia della rubrica, previsione, ricerca del coach («inattivi da N giorni»).

## Riepilogo: indietro riapre la lista (16/11/2026)

Dalla Home «Riepilogo» un tocco su una riga di un foglio (Feedback da leggere,
Fermi, Scaduti, Da rivedere, In allenamento oggi…) porta a un'altra pagina; la
Home si smontava e, tornando indietro, il foglio era chiuso: per leggere il
secondo feedback bisognava riaprire la lista. Ora `useRiepilogoCoach` annota,
prima di uscire, quale lista era aperta e con che filtro, legata alla voce di
history (`location.key`), e la riapre solo su un ritorno (POP) a quella voce.
Memoria di modulo consumata a ogni montaggio: la Home aperta dalla barra parte
chiusa. La ricerca scritta nel foglio non si riprende. Test in
`HomeRiepilogo.test.jsx`.

Anche la Home SOTTO il foglio torna dov'era. Col foglio aperto il body è
`position: fixed` e `window.scrollY` vale 0: la posizione vera sta in
`body.style.top`, ed è quella che si salva. Al ritorno, a dati caricati, si
riscrive in `body.style.top` (in un `useEffect`, che gira DOPO il blocco del
foglio figlio), e `useScorrimentoBloccato` alla chiusura rilegge `top` invece
della `y` dell'apertura (che era la pagina corta, cioè 0).

## Il coach si allena anche lui: «Il tuo allenamento» (18/11/2026)

Richiesta del committente: il coach si assegna i workout e li fa come un atleta. Nessuna migrazione:
6 account su 8 dello staff hanno già una riga `athletes` e le policy ammettono `auth.uid() = athlete_id`.
- **Card «Il tuo allenamento»** (`CartaMioAllenamento.jsx`) in testa a TUTTE le Home del coach:
  telefono (primo figlio della `cascata`, prima dei banner Live) e desktop (prop `mio` di
  `HomeRiepilogoDesktop` e `HomeCoachDesktop`, subito dopo l'`<header>`). Riepilogo e classica uguali.
- **Una lettura sua** in `Home.jsx` (`athlete_workouts` con `athlete_id = user.id`, da oggi, 20 righe),
  indipendente dai conti del cruscotto (scelta del committente: quelli sono pigri e arrivano a 14 giorni).
  Il filtro su `athlete_id` si ripete in JS: la card non deve mai mostrare l'allenamento di un altro.
- **Quale riga**: `scegliMioAllenamento` di `src/lib/mioAllenamento.js` — oggi quello da fare, se no
  quello di oggi fatto (con la spunta), se no il prossimo da fare. Niente → niente card.
  **Mai le gare** (categoria `Event`, committente 18/11/2026): solo workout, come per l'atleta.
- **La card è pigra** (`lazy` in `Home.jsx`): porta `codiceWorkout` (stima, archivio…) e importata
  in testa aggiungeva 8 kB a `index` anche per l'atleta. Dopo: `index` 635,59 kB (era 634,11).
  Test: `HomeChunk.test.jsx`. Il coach compare anche in «In allenamento oggi»: è nella rubrica.
- ⚠️ Limite noto: se lo stesso workout è assegnato a sé due volte (oggi e un altro giorno), la scheda
  apre l'assegnazione più lontana (`fetchWorkout` prende la più recente per data), come per gli atleti.
- Tocco → `/workout/<id>?athlete_id=<me>`: lì `isOwnProfile` dà timer, «Fatto» e foglio RPE
  (`scheda-workout.md`). Test: `HomeMioAllenamento.test.jsx`, `mioAllenamento.test.js`.
- Spec e piano: `docs/superpowers/specs/2026-11-18-coach-si-allena-design.md`,
  `docs/superpowers/plans/2026-11-18-coach-si-allena.md`.

## La testata è solo marchio (02/12/2026)

Su richiesta del committente `HeaderCoach` (telefono) ha perso la riga sopra il logo
(«mer 2 dicembre · 9 atleti · 2 in pausa»): resta il logo grande (`altezza={26}`, era 15)
con «Coach» piccolo accanto (13px, era 19), allineato in basso. Il desktop
(`HomeRiepilogoDesktop`, `HomeCoachDesktop`) tiene ancora data e conteggio nella sua
intestazione: la richiesta era per la homepage dell'app.

### La card «Oggi» come la carta della TV (02/12/2026)

Il committente ha chiesto che il blocco giallo pieno della Home coach («X di Y hanno già finito»,
`CartaOggi` di `RiepilogoCoachUI.jsx`) prendesse l'aspetto della carta della PUSHFIT TV
(`CartaTV` di `TVDashboardUI.jsx`), **in giallo PUSHFIT e non in verde**. Ora: fondo scuro caldo
`170deg,#26241b → #18170f → #161618` con il filo giallo in alto (`inset 0 3px 0 #f1c517`), pillola
«Oggi» gialla su `brand/12` in alto a sinistra, «N in programma» grigio a destra (come «Prossimo
blocco»), titolo bianco, sottotitolo grigio, i tre stati come le righe degli esercizi della TV
(indice grigio, nome bianco, cifra gialla a destra) e la barra delle categorie nel piede sotto un
filo, con Hyrox tornato giallo. Lo zero resta ✓ / «—». Lo scheletro di caricamento in
`HomeRiepilogoTelefono` non è più giallo. La «card gialla» citata sopra è questa.

## Desktop: voci in alto e calendario grande (02/12/2026)

Richiesta del committente, su una tavola di dashboard di riferimento: **solo l'impostazione**,
non lo stile a vetro (colori e carte restano i nostri, §6).
- **`BarraAlta`** (`src/components/BarraAlta.jsx`) prende il posto di `BarraLaterale` in
  `App.jsx`, per **tutte** le pagine desktop: logo a sinistra, le voci in una capsula di
  pillole al centro (la voce attiva è la pillola bianca), a destra ricerca (⌘K resta qui),
  «Crea workout» giallo (solo «+» sotto `xl`) e il tondo con le iniziali che porta alle
  Impostazioni. Il logo sta libero, senza capsula intorno. Il bagliore caldo dello sfondo sta sul
  contenitore del desktop in `App.jsx`, dietro barra e pagina: se lo disegna la Home comincia
  sotto la barra e fa un taglio netto. **Non è `sticky`**: Archivio e builder hanno già i pannelli fermi in alto.
  Sotto `xl` le pillole si stringono; se non bastano, la capsula scorre di lato.
- **`HomeRiepilogoDesktop`**: testata su UNA riga — il saluto con la data sotto a sinistra (il tondo
  col numero del giorno è stato tolto: ripeteva la data e non si capiva), «Nuovo workout» + calendario + notifiche a destra («Messaggi» è una voce della
  barra). Su due righe, come nella tavola, spingeva il resto sotto la piega.
  Sotto, in quest'ordine (secondo giro del committente, lo stesso giorno): **i volti di chi
  si allena oggi** in una riga lunga che scorre (card `piccola`, 100×128, più piccole di quelle del telefono), poi (dal disegno del committente,
  terzo giro) **il calendario a sinistra** e a destra, in linea con lui (stesso inizio e
  stessa fine, il titolo sta sopra tutti e due), l'avviso rosso di chi sta male, Feedback e
  Da programmare affiancati e la carta Oggi. Le righe del calendario non vengono più dalla
  finestra ma dall'altezza della colonna destra (ResizeObserver in `HomeRiepilogoDesktop`):
  la colonna è `self-start`, se no stirata non calerebbe mai, poi Da guardare · Il team · Gare, Analisi e Report. La prima prova, il
  calendario grande in cima con le schede in colonna accanto, è stata scartata: «troppo
  grande, devo poter vedere le informazioni sotto».
- `righeCalendarioDesktop` è `(altezza × 0,45 − 60) / 36`, fra 6 e 10 righe. Prima prova
  `(altezza − 300) / 36` (8–18): il committente l'ha bocciata subito, «troppo grande, devo
  poter vedere le informazioni sotto». Il riquadro scorre, non serve vedere tutti gli atleti.
- Il calendario desktop ha colonne `150px + 48px` (erano 176 + 56), scelte quando divideva
  la riga con una colonna da 360px; restano. 🔴 E `scrollPaddingLeft: 156` sul riquadro: quando scorreva di
  lato, lo snap allineava il primo giorno al bordo, **sotto** la colonna ferma dei nomi, e
  spostava da solo il riquadro di un giorno — «oggi» spariva senza che nessuno avesse scorso.
- La Home classica desktop (`HomeCoachDesktop`) non è cambiata, se non per la barra.


## «Home classica» tolta (05/12/2026)

Decisione del committente: «non serve più». Tolti l'interruttore in Impostazioni,
`src/lib/homeClassica.js`, `HomeCoachDesktop.jsx` e `HomeCoachTelefono.jsx` (il cruscotto
di prima). La Home coach è solo la «Riepilogo» (`HomeRiepilogoDesktop`,
`HomeRiepilogoTelefono`), che riceve le liste intere di fermi e scaduti. Una chiave
`pushfit_home_classica` rimasta su un dispositivo non fa più niente (test in
`HomeRiepilogo.test.jsx`). I test del cruscotto sono usciti da `HomeCoach.test.jsx`;
quelli che aspettavano «Da smaltire» solo come segno di pagina carica ora aspettano
«In allenamento oggi». Restano `CruscottoCoachUI`, `useCruscottoCoach` e `cosaGuardare`:
li usa anche la Riepilogo.
Stesso giorno: tolto «Nuovo workout» dalla testata della Home desktop, ripeteva «Crea
workout» della barra in alto.

## 9-diretta-pubblica. Il canale «chi si sta allenando» è pubblico (20/12/2026, controllo privacy)
- `global_live_workouts` è uno solo per tutta l'app e non è privato: ogni atleta che avvia il timer pubblica nome,
  titolo del workout e ora, e li riceve chiunque entri nel canale (ogni coach, anche per gli atleti degli altri;
  ogni atleta col timer aperto; chiunque abbia la chiave pubblica). La Home li filtra solo a schermo
  (`liveVisibili`). Anche `live_coach_<id>` (le reazioni) è aperto.
- Fatto il 20/12: senza nome, `athleteName` non ripiega più sulla parte prima della @ dell'email (`WorkoutDetail.jsx`).
- ⏳ **Da fare, non fatto**: canali privati (Realtime Authorization, policy su `realtime.messages`, `private: true`
  nel client) e un canale per coach. È una migrazione, e cambia il canale: le app già sugli Store continuerebbero
  a pubblicare su quello pubblico finché non si aggiornano. Va provata su un progetto di prova, perché non si
  verifica dal SQL editor.

## Prova della Home del coach sul PC (21/12/2026, 1280×800)

Provati: calendario e campanella in testata, le card di «In allenamento oggi» (foglio veloce) e
«Tutti», la griglia «Prossimi giorni» (casella piena → seduta, vuota → `/create` con atleta e
giorno, nome → scheda atleta, «Mostra tutti»), «Leggi», «Programma», le tre righe di «Oggi», «Da
guardare», le gare, «Andamento» (`/report?periodo=8`) e «Report settimanale». Tre correzioni:

- **Una casella con due allenamenti nello stesso giorno («H… +1») apriva sempre il primo**: il
  secondo non si raggiungeva. Ora `Cella` di `CruscottoCoachUI.jsx`, con più di un allenamento,
  apre una tendina «Quale allenamento?» sotto la casella (`CellaMultipla`, Esc o clic fuori chiude).
  Vale anche sul telefono.
- **I fogli contavano «atleti» anche dove le righe sono sedute**: «Feedback da leggere · 113 atleti»
  con Luca Bianchi due volte. `FoglioListaCoach` ha la prop `parole` (`['feedback','feedback']`,
  `['allenamento','allenamenti']`); `useRiepilogoCoach` la passa a feedback, «In allenamento oggi»
  e «Allenamenti scaduti». Gli altri fogli (fermi, da programmare, da rivedere) sono davvero atleti.
- **Nel Calendario del team Marco si leggeva «M…»**: la pillola «Esempio» accanto al nome lasciava
  17 px nella colonna stretta. Ora sta sotto il nome (`CalendarioTeam.jsx`).

Visto e lasciato: nelle caselle della griglia il titolo è tagliato a quattro lettere («Hyro…»,
«Fond…»): il colore dice già la corsia, il titolo intero è nell'`aria-label` e nella seduta.
