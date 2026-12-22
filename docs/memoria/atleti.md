# La rubrica atleti

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-septdecies. Il rework della rubrica atleti (31/08/2026)

Stesso progetto Claude Design degli altri sei schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Atleti.dc.html`, opzione
**1b**. Come per gli altri: **nessun campo di Supabase cambia forma**. Cambia il
JSX, cambia l'ordine, e la pagina fa **una lettura in più** — una sola — per
poter dire un numero.

### Il problema, in una riga
Era una rubrica, non uno strumento di lavoro. Ogni riga mostrava nome, peso,
altezza ed età: dati anagrafici, che si consultano una volta al mese. Il coach
apre questa schermata per sapere **chi sta seguendo il piano e chi si è
fermato**, e quella informazione non c'era — bisognava entrare in ogni scheda,
una per una. Chi era in pausa restava mescolato agli attivi, distinto da un chip
arancione, e la lista non era divisibile: con venti atleti si scorreva tutto per
trovare i tre fermi. Il cestino era un accordion in fondo alla pagina, con il
conteggio fra parentesi nel testo del bottone.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **La testata appiccicata**, con «Atleti», la scala in monospazio
   («14 attivi · 2 in pausa») e la CTA «Nuovo». Sotto di essa la ricerca e i
   **chip di stato** — Attivi · In pausa · Eliminati, con il conteggio dentro —
   che restano fermi mentre la lista scorre. Niente «indietro»: è una voce
   della navbar, non una pagina in cui si è entrati.
2. **La fascia «Da richiamare»**, l'unico blocco con bordo colorato della
   pagina. Porta alla lista già filtrata, e un secondo tocco la richiude.
3. **«Settimana in corso»**, con le righe degli attivi: avatar, nome, meta
   anagrafico compresso in monospazio, e a destra **completati / assegnati**
   della settimana più una tacca per allenamento previsto — piena se fatto,
   vuota se manca.
4. **«In pausa»**, in fondo e senza peso visivo.

### ⚠️ Le sette cose da sapere prima di rimetterci mano

1. 🔴 **Gli atleti fermi NON si calcolano qui.** Li dà `atletiFermi` di
   `statisticheCoach.js`, la stessa funzione con la stessa `GIORNI_FERMO` che
   alimenta «Richiedono attenzione» nella Home coach — e anche il testo della
   fascia si compone da quella costante, invece di scrivere «7 giorni» a mano
   come faceva l'artboard. Due soglie darebbero due numeri diversi per lo stesso
   concetto in due schermate della stessa app, e **nessuno dei due sarebbe
   sbagliato da solo**: è il difetto impossibile da notare.
2. 🔴 **L'allarme della riga viene da `atletiFermi`, non dalla frazione.** Gli
   assegnati comprendono i giorni **ancora da venire** della settimana — il
   martedì, il workout di venerdì è già programmato e fa parte del piano —
   quindi il lunedì mattina sono tutti a 0/N. Legare il colore alla frazione
   dipingerebbe di arancione l'intera rubrica ogni lunedì: un allarme che si
   accende quando non è successo ancora niente.
   ⚠️ L'allarme sta anche nell'`aria-label` («· da richiamare»), non solo nel
   colore: chi legge con VoiceOver non ha modo di sapere che la frazione è
   arancione, ed è l'unica informazione della riga che chiede un'azione.
3. 🔴 **Chi non ha niente in programma scrive «—», non «0/0».** Un atleta senza
   assegnazioni non è a zero di aderenza: non c'è ancora niente da misurare, e
   «0/0» con la barra vuota si legge come un fallimento — cioè un allarme per
   qualcuno a cui il coach semplicemente non ha ancora dato niente. È la stessa
   regola di `DurataBlocco` («—» invece di «0:00») e di `rpeAtteso` (`null`
   invece di 5).
4. 🔴 **La settimana comincia di LUNEDÌ** (`weekStartsOn: 1`). Con il default di
   `date-fns` la **domenica** cadrebbe nella settimana successiva, e l'atleta si
   vedrebbe azzerare la frazione la sera della domenica — l'unico momento in cui
   il piano della settimana è finalmente completo. È anche la settimana con cui
   il coach programma e quella su cui la Home atleta disegna l'anello: due
   settimane diverse darebbero due «3 su 5» che non coincidono.
5. **Gli atleti in pausa RESTANO nella lista principale**, in una sezione loro
   sotto gli attivi. Non è una svista dei chip: CLAUDE.md §9-decies dice che la
   rubrica è **l'unico posto** in cui il coach si accorge di averne messo in
   pausa uno e dimenticato. Sparisce dagli allarmi, non dalla lista. Il chip
   «In pausa» serve a vedere solo loro.
6. **La riga in pausa dice DA QUANDO, mai «rientro previsto».** `[PAUSA: …]`
   registra il giorno in cui la pausa è cominciata; una data di rientro non
   esiste da nessuna parte nei dati, e l'artboard la disegna. Stamparla sarebbe
   un dato plausibile e inventato. Quando la data manca, `etichettaPausa` torna
   `null` e la seconda riga sparisce: la pillola accanto dice già «Pausa».
7. **Il conto alla rovescia del cestino è corto di proposito.** «Cancellazione
   fra 5 giorni», accanto al bottone Ripristina su 393px, finiva troncato in
   «Cancellazione fra 5…» — e il numero tagliato è l'unica cosa per cui si apre
   quella vista: «fra 1…» e «fra 10…» diventavano la stessa riga. Ora è
   «Fra 5 giorni» / «Stanotte», e cosa sia il conto lo dice l'intestazione
   della sezione. **Trovato guardando la pagina a 393px, non leggendo il
   codice**: nessun test lo avrebbe preso.

### Una query in meno, non una in più
La pagina faceva **due** `select` su `athletes` — una con `deleted_at is null`,
una con il filtro complementare — cioè due round trip per una lista di dodici
righe che si divide in due con un `filter`. Ora è una sola, più **una** su
`athlete_workouts` sulla finestra `[oggi − 45, fine settimana]`, senza join sui
`workouts`: qui non serve nemmeno un titolo, e `sections` è la colonna più
pesante del database. Quella finestra serve due domande insieme — chi è fermo
guarda indietro, l'aderenza guarda la settimana in corso, che finisce nel futuro.

⚠️ `caricatoIl` si fissa **quando i dati arrivano**, e da lì dipendono l'età,
la settimana in corso, chi è fermo e il conto alla rovescia del cestino: cioè
quasi tutta la pagina. `Date.now()` durante il render darebbe conteggi diversi a
due render consecutivi. Era già la correzione fatta il 26/08 sul solo cestino
(§9-septies); ora vale per tutto.

### Cosa NON è stato ridisegnato, e perché
La modale **«Nuovo Atleta»** (tolta il 21/12/2026, vedi «Invita un atleta» in fondo) è rimasta com'era: l'artboard non la copre, e il
suo `dv-next` la dà fra i prossimi pezzi di design. Vale la stessa scelta fatta
per le modali della scheda atleta e della scheda workout — la pagina è la
cornice, quelle sono i contenuti.
Non è stato implementato il **pannello dei filtri avanzati** né alcun bottone
che non faccia niente: stessa regola del badge numerico sulla navbar
(§9-quaterdecies).

### I file nuovi, e i due riusati
`src/lib/rigaAtleta.js` (logica pura, 33 test) e `src/components/AtletiUI.jsx`
(sola presentazione). Da `ArchivioUI` arrivano **`CampoRicerca`** — reso
parametrico su placeholder ed etichetta, con i default dell'archivio, così il
suo chiamante non cambia — e **`IntestazioneSezione`**, che si chiamava
`IntestazioneMese`: nell'archivio raggruppa per mese, nella rubrica per stato,
ed è la stessa riga in entrambi i casi. Una seconda copia sarebbe stata il modo
in cui le due cominciano a divergere di un raggio (§9 punto 1).

---

## Gruppi di atleti (16/11/2026)

Richiesta del committente: «gruppi di atleti che loro non devono accettare, una cosa comoda per il
coach per assegnare lo stesso allenamento a più persone». Disegno e piano:
`docs/superpowers/specs/2026-11-16-gruppi-atleti-design.md`, `docs/superpowers/plans/2026-11-16-gruppi-atleti.md`.

- **Stato**: ✅ tabella `gruppi_atleti` **c'è nel database** (controllo del 16/11/2026: la REST
  risponde 200, non PGRST205) — `supabase/schema/gruppi_atleti_2026-11-16.sql`, dodicesima eccezione
  di CLAUDE.md §0-bis. Se mancasse, `elencoGruppi()` risponde `disponibile: false` e bottone, chip e «Salva come gruppo»
  **non compaiono**, senza alert. Nessun interruttore in `funzioni_app`: è accesa appena c'è la tabella.
- **Non sono i Team**: niente invito, niente consenso, niente notifica. L'atleta non sa di essere in
  un gruppo e non li legge (policy: solo il coach proprietario, anche un admin vede solo i suoi).
  Si scrive anche da `demo@fleofit.it`: i gruppi sono suoi e non toccano nessuno.
- **Dove**: nel foglio «Assegna Workout» di `WorkoutDetail`, sopra «Seleziona atleti:», la riga di
  chip (`ChipGruppi` di `GruppiUI.jsx`). Un tocco **aggiunge** i membri che mancano; se erano già
  tutti scelti li **toglie**; chi è stato scelto a mano fuori dal gruppo resta (`alternaGruppo`).
  Con 2+ scelti che non sono già un gruppo compare «Salva come gruppo». La gestione (crea, rinomina,
  cambia atleti, elimina) è, dal 22/12/2026, nelle pagine `/gruppi` e `/gruppi/:id` (prima era il foglio
  `FoglioGruppi`, tolto), dal bottone «Gruppi / Li vedi solo tu» della pagina Atleti
  (accanto a «Team»; sul desktop accanto a «Invita atleta»). Dalla pagina del gruppo si assegna un
  workout a tutti (`team.md`, «9-gruppi-e-team»). In «Assegna Workout» i team hanno una riga di chip loro.
- 🔴 **`atleti` è un array di id, non una tabella di collegamento**: un atleta cancellato o passato a
  un altro coach RESTA nell'array. Si contano e si assegnano solo i `membriVisibili` (la lista già
  filtrata da RLS e `deleted_at`); l'editor, salvando, riscrive l'array senza di loro.
- Un gruppo non lega niente: le assegnazioni sono le solite, una per atleta. Aggiungere qualcuno a un
  gruppo non gli dà i workout già assegnati.
- Peso: il chunk `WorkoutDetail` è salito di 4,8 KB (111,35 → 116,11 KB, misurato il 16/11/2026).
- **Anche dalla scheda atleta** (16/11/2026): voce «Gruppi e team» (fino al 22/12 «Team e gruppi») e riga «Gruppi: …», il foglio
  `FoglioTeamGruppi` mette o toglie quell'atleta e crea un gruppo con dentro lui
  (`docs/memoria/scheda-atleta.md`, «9-team-e-gruppi»).

## «Tu» in cima (18/11/2026)

Il coach si allena anche lui (`home-coach.md`, «Il tuo allenamento»): nella lista Atleti (telefono e
desktop) e nel foglio «Assegna Workout» di `WorkoutDetail` chi guarda va **in cima** con la pillola
«Tu» (`PillolaTu.jsx`, badge giallo del §6). L'ordine lo fa `primaIo(atleti, ioId)` di
`src/lib/rigaAtleta.js` (gli altri restano nel loro ordine). Vale anche con la ricerca. Chi non ha una
riga `athletes` (2 account dello staff al 18/11/2026) semplicemente non compare.

## Gli atleti test (10/12/2026)
Gli account `@test.pushfit.it` del centro demo (`tools/centro-demo.sql`). L'app le email degli altri
non le legge, quindi lo script scrive **`[TEST]` in testa a `athletes.notes`**, prima di un eventuale
`[PAUSA…]`. Lo legge e lo conserva solo `src/lib/pausa.js` (`parseNotePausa(...).test`,
`componiNota`, `eAtletaTest`); in `AthleteDetail` «Metti/togli pausa» e «Modifica profilo» passano da
`componiNota`, così il marcatore non si perde. `[TEST]` in mezzo alla nota è testo.
- **Lista Atleti**: chip «Test» (dopo «In pausa», solo se ce ne sono), vista `'test'`; gli attivi, i
  conteggi della testata e «Da richiamare» non li contano.
- **Fuori da tutte le rubriche**: `escludiDallaRubrica` (`constants.js`) li toglie, quindi Home coach,
  Analisi, report settimanale, calendario team, team, ricerca del coach, assegnazione dalla scheda
  workout, «Messaggio a tutti». Dentro il centro (RPC del centro) restano atleti normali.
- **Home coach**: anche le loro righe di `athlete_workouts` escono (`setAssegnazioniCoach` in `Home.jsx`),
  o i loro feedback finirebbero nella Home di tutti gli admin.
- Il sito su `main` e le app vecchie mettono la pausa DAVANTI: `[PAUSA: d]\n[TEST]\n…`. `parseNotePausa`
  lo riconosce lo stesso, e chi risalva rimette l'ordine giusto.
- **Scheda**: pillola «Test» grigia (`PillolaTest`, `SchedaAtletaUI`), solo allo staff.
- Le app già sugli Store non conoscono il marcatore: lì sono atleti qualsiasi col `[TEST]` visibile in nota.
- Nell'ambiente di prova c'è `at-test` (Tommaso Prova) in `demoSemi.js`.

## 9-colonne-rubrica. La rubrica chiede solo le colonne che usa (20/12/2026)
- Controllo privacy: `fetchAthletes` di `Athletes.jsx` faceva `select('*')` su tutti gli atleti visibili (per
  l'admin: tutti), quindi Instagram, Strava e data d'iscrizione partivano per ogni atleta senza essere mostrati.
- Ora `COLONNE_RUBRICA`: `id, name, surname, photo_url, birth_date, weight, height, notes, deleted_at`. `notes`
  resta perché porta `[PAUSA: …]` e `[TEST]` (`pausa.js`), `birth_date` perché la riga mostra l'età.
- ⚠️ La nota intera del coach arriva comunque, qui e in Home, Report, calendario, ricerca e «Assegna», che ne
  leggono solo il segno della pausa: per non mandarla serve una colonna `is_paused` (BACKLOG 14-ter).

## Invita un atleta (21/12/2026)

Richiesta del committente: invitare senza passare da Impostazioni → Codici invito. Scelta fra sei
prove in localhost (copia `fleofit-app-prove-invito`): **versione E + il QR della F**.

- **Via la modale «Nuovo Atleta»** e il tasto «Nuovo» (telefono) / «Nuovo atleta» (desktop): inseriva in
  `athletes` una riga senza account e senza `id` (che è `auth.users.id`), cioè nessuno poteva usarla e
  quasi certamente falliva. Al suo posto **«Invita»** / «Invita atleta», anche nello stato vuoto.
- **Il foglio** `FoglioInvitaAtleta.jsx` (CorniceFoglio, pigro): «Come si chiama?» facoltativo, il
  messaggio che l'atleta riceverà visto PRIMA di mandarlo, «Manda l'invito a <nome>» (menu di
  condivisione; dal browser del computer il messaggio va negli appunti, con l'avviso) e «È qui con te?
  Mostra il QR» (il link `/invito/<codice>` in QR, `qrcode` importato solo lì). Ogni tocco crea un
  codice nuovo: un codice vale per una persona.
- **«In arrivo»** è **una fascia sola** (`FasciaArrivo` di `AtletiUI.jsx`), sotto «Da richiamare» e con la
  sua stessa forma, in giallo: tre iniziali, «In arrivo · N», «Luca, Sara e altri 18»
  (`riassuntoInviti`). Alta uguale con 2 inviti o con 50: la prima versione (tre righe più «Mostra altri»)
  con venti inviti spingeva gli atleti sotto la piega. Scelta fra tre prove (fascia, fila che scorre, chip
  nei filtri). Il tocco apre `FoglioArrivo.jsx` (pigro) con tutte le righe `RigaInvitato`: i codici di
  QUESTO coach non ancora usati (`elencoInviti`, anche per un admin solo i suoi), prima quelli con il nome.
  Ogni riga: «Manda di nuovo» e la X, che annulla **senza «Sei sicuro?»**: la riga sparisce, il codice si
  cancella quando l'avviso scade, «Annulla» la rimette (`mostraAvviso` con `onScade`). Sul desktop la
  stessa fascia sopra la tabella, il foglio a destra. Solo nella vista Attivi e senza ricerca.
- 🔴 **Il nome non è nel database** (schema congelato): sta sul dispositivo in
  `pushfit_nomi_inviti_<uid>` (`src/lib/invitiAtleti.js`, massimo 100 nomi). Su un altro telefono la
  riga mostra il codice. Per salvarlo davvero serve una colonna in `invitation_codes`: migrazione, un sì.
- `is_active: true` si scrive esplicito all'inserimento: il database lo mette da sé, la demo no (senza,
  nella demo l'invito appena creato non compariva fra gli «In arrivo»).
- ⏳ Non fatto: il coach di un centro **senza** atleti personal in Impostazioni non vede «Genera»
  (invita dal centro, `soloCentro` di Settings.jsx); qui «Invita» c'è per tutti i coach. Con `centro` spento il caso non esiste: in BACKLOG, voce del Centro, punto (6).
- File: `src/lib/invitiAtleti.js` (logica pura, test), `invitiAtletiDb.js`, `condividiInvito.js`,
  `components/FoglioInvitaAtleta.jsx`, `FoglioArrivo.jsx`, `FasciaArrivo` e `RigaInvitato` di `AtletiUI.jsx`, `inArrivo` di `AtletiDesktop`.

