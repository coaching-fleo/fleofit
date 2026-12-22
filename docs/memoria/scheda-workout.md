# La scheda del workout e la grafica da storia

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-duodecies. Il rework della scheda del workout (28/08/2026)

Stesso progetto Claude Design delle Home e del builder
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Workout Detail.dc.html`,
opzioni **4b** (coach) e **4c** (atleta, allenamento fatto). Come per gli altri
tre schermi la logica di `WorkoutDetail.jsx` non è stata riscritta: sono
cambiati il JSX della pagina, l'ordine in cui le cose stanno, e ciò che la
scheda dice di sé. Nessun campo di Supabase cambia forma.

### Il problema, in una riga
La pagina apriva con il logo FLEOFIT, poi il titolo, poi **cinque bottoncini in
fila** (TV, Cardio, Duplica, Modifica, Elimina) e un avviso arancione alto
quanto una card: l'azione che conta — avviare l'allenamento — arrivava dopo
tutto questo. Non si è mai saputo quanto dura un workout né quanti blocchi
sono. In fondo, quattro bottoni dello stesso peso e uno **schermo intero** di
anteprima dello sticker Instagram.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **La testata** con due sole icone, e sono due **stati**: TV e cardio si
   accendono e si spengono *durante* l'allenamento. Tutto il resto — Duplica,
   Modifica, i tre export, Elimina — è nel menu delle tre puntine, che è un
   bottom sheet come il centro notifiche.
2. **Il titolo**, con la corsia di categoria, la data e l'intensità dichiarata
   come sovrascritta. Il logo è sparito: in una pagina di dettaglio non dice niente.
3. **L'esito**, solo per l'atleta che ha già finito. È la risposta alla domanda
   per cui si riapre la scheda di ieri, e prima era un bottone verde — cioè uno
   stato travestito da comando.
4. **Il riepilogo**: durata, blocchi, RPE. È **lo stesso componente** dello step 2
   del builder (`RiepilogoWorkout` di `CreaWorkoutUI`), barra proporzionale compresa.
5. **L'avviso sul riscaldamento**, con il testo **intero** (vedi sotto).
6. **I blocchi**, con la spina verticale di `TYPE_COLORS` e la durata in testa alla
   riga, come nel builder. Gli esercizi sono righe con nome, specifiche in
   monospazio e intensità in coda, non più testo che scorre.
7. Note del coach, vocale, note dell'atleta.
8. **L'elenco delle assegnazioni** (coach), che erano N card con N ombre.
9. **La barra fissa in basso**, che non dipende più da quanto è lunga la lista.

### ⚠️ Le sette cose da sapere prima di rimetterci mano
1. **La grafica Instagram deve restare RENDERIZZATA.** Esce dalla pagina, ma non
   si spegne: `html-to-image` clona un nodo vero, e con `display:none` o
   `opacity:0` l'export produce un'immagine **vuota**, senza un errore da nessuna
   parte. Si porta fuori schermo (`position:fixed; left:-10000px`), che è l'unico
   modo di nasconderla senza spegnerla. C'è un test che usa `toBeVisible`, ed è
   l'unica asserzione che cade su quella mutazione.
2. **La terza cella del riepilogo cambia significato.** Nel builder è l'**RPE
   atteso** — la stima del coach. Su un allenamento chiuso è l'**RPE dichiarato**
   dall'atleta. Sono due misure diverse, e sotto la stessa etichetta sarebbero la
   bugia peggiore della pagina: per questo `RiepilogoWorkout` ha `terzaCella`, che
   non è un'opzione di stile.
3. **Quel valore viene da `rpeDichiarato`, non da `parseNotesAndRpe`.**
   `parseNotesAndRpe` torna **5** quando il marcatore manca: è il valore giusto per
   il cursore della modale ed è un numero inventato per chiunque lo mostri come un
   dato. `athleteNote.dichiarato` porta il valore vero, o `null` → «—».
   È la stessa lezione di §9-octies.
4. **Il riepilogo non compare su Corsa, Custom ed Evento**, che non hanno blocchi
   da stimare: «0 min · 0 blocchi» sarebbe una bugia con l'aria di un dato — la
   stessa ragione per cui `DurataBlocco` scrive «—» invece di «0:00».
5. **I blocchi nascono APERTI**, e si tiene l'elenco dei *chiusi*. La scheda si
   legge mentre ci si allena: un esercizio dietro un tocco è un esercizio che si
   salta. WarmUp e Rest non si aprono affatto — non hanno niente dentro.
6. **La barra fissa ha l'offset della navbar**, non `bottom-0`: è `BarraAzioni` di
   `CreaWorkoutUI`, quindi vale la stessa nota di §9-undecies punto 7, e sparisce
   con la tastiera aperta per la stessa ragione (punto 8).
7. **`voice_note_url` è UNA colonna per una comunicazione bidirezionale**
   (§9-nonies punto 3): il verso lo dà il **ruolo di chi guarda**, non il dato.
   Il coach legge «Vocale per Marco», l'atleta «Vocale del coach».

### La riga sotto il nome del blocco è cambiata di forma, non di contenuto
`getBlockTitle` impacchettava nome, parametri e durata in una stringa sola
(«EMOM · 1:00 min x 24 rounds · 24 min») che a 393px andava a capo due volte.
Ora: il nome in testa, la didascalia di `BLOCK_HINT` accanto, la **durata a
destra** (da `durataBlocco` di `stimaWorkout`, la stessa del builder) e i soli
parametri nella seconda riga, in `src/lib/rigaBlocco.js`.
⚠️ I ripieghi di `sottotitoloBlocco` sono **gli stessi** di `durataBlocco` e di
`BlockPickerModal`: se qui si scrivesse «10 round» dove il timer ne conta 3, la
scheda mentirebbe senza dare nessun errore. C'è un test per ognuno.
`getBlockTitle` **resta**: la usano ancora il PDF e la story Instagram.

### 🔴 L'avviso sul riscaldamento: il TESTO non si tocca, la forma sì
La prima stesura del redesign lo aveva ridotto a una riga — «5-10 min di
mobilità prima di partire. Mai a freddo.» — con la logica che una card si salta
e una riga si legge. **Il committente lo ha rimesso per intero lo stesso
giorno**, e ha ragione: è l'unico avviso di sicurezza dell'app, e il riassunto
buttava via proprio la parte che spiega il *perché* (la gradualità, la
prevenzione degli infortuni). Il testo è quello, parola per parola, e c'è un
test che lo verifica intero.

Quello che è cambiato è la forma. Non più un rettangolo arancione piatto largo
quanto un blocco di lavoro, ma una carta sollevata con la sua luce, il titolo in
ambra calda e il corpo in grigio: il peso visivo di una **nota**, non di un
allarme. Un avviso che urla quanto il contenuto è un avviso che si impara a
saltare — ed era il difetto vero, non la lunghezza.

⚠️ Resta nascosto su **Evento** e **Custom**, com'era prima del redesign: la
regola è `type !== 'Event' && type !== 'Custom'` in `WorkoutDetail`, non dentro
il componente. Se un giorno lo si vuole ovunque, si cambia lì.

### 🔴 Il menu delle tre puntine: tre difetti che nessun errore segnalava
Segnalati dal committente il 28/08 provandolo sul telefono. Valgono per
**qualunque** bottom sheet futuro, e per questo il meccanismo sta in
`src/useBottomSheet.js` invece che dentro il componente.

1. **Non si apriva con un'animazione**, perché la classe che avrebbe dovuto
   farlo — `animate-in slide-in-from-bottom` — viene da **tw-animate-css, che
   non è installato**: genera zero CSS. È la trappola già annotata in
   `src/index.css` per l'eroe della Home, e si era ripresentata identica.
   Ora è il keyframe `.sheet-in`.
   ⚠️ **Non è un caso isolato**: quelle classi compaiono in **54 punti su 14
   file**, cioè quasi ogni modale del progetto crede di avere un'entrata e non
   ce l'ha. Verifica: `grep -c "animate-in" dist/assets/*.css` → **0**.
   Vedi BACKLOG #34 per le due strade possibili.
2. **La maniglia non faceva niente.** Era uno `span` decorativo. È il gesto che
   chiunque prova per primo su un foglio iOS. Ora è un `<button>` che si
   trascina (oltre `SOGLIA_CHIUSURA = 100` px chiude, sotto torna su) e che
   chiude anche a tocco secco.
3. **La pagina sotto continuava a scorrere.** ⚠️ Il blocco è
   `position: fixed` sul body, **non** `overflow: hidden`: su iOS il secondo
   non ferma il WKWebView. Il prezzo è che `position: fixed` azzera lo
   scorrimento, quindi la posizione va memorizzata e rimessa alla chiusura — o
   chiudendo il menu si torna in cima alla scheda. C'è un test per quello.

> ⚠️ **`.sheet-in` non ha `fill`, ed è deliberato.** Un'animazione con
> `fill: both` **vince sullo stile inline**: il foglio resterebbe fermo sotto il
> dito mentre lo si trascina — è lo stesso difetto documentato in §9-octies
> punto 1 sullo swipe della Home. E la classe va **tolta al primo contatto**:
> l'hook tiene uno stato `toccato` apposta. Senza, un trascinamento annullato
> riportava l'offset a 0, la classe tornava sull'elemento e **il foglio rifaceva
> l'animazione di apertura** invece di risalire al suo posto. Trovato scrivendo
> il test, non leggendo il codice.

### La data nell'elenco delle assegnazioni si stampa solo se diversa
Non è brevità. Su 393px, accanto al nome, alla pillola di stato e al cestino,
una data che ripete il titolo della pagina troncava proprio «RPE 8 · nota», che
è l'unica cosa per cui il coach guarda quella lista. Quando invece l'atleta è
programmato in un altro giorno, quello è il dato che conta — e non c'è nessun
altro posto che lo dica.

### Il codice morto che il rework ha lasciato indietro, ed è stato rimosso
`Section` ed `ExList` (in `WorkoutDetail.jsx`) non avevano più chiamanti:
cancellati invece di restare come la terza copia di qualcosa che nessuno chiama
(§9 punto 2). Nella stessa passata i due punti che scrivevano la coda offline con
un `JSON.parse(localStorage.getItem(...))` nudo sono passati ad
`accodaSuStorage`, che si ripara da sola e deduplica per allenamento (regola 0-bis).

### ⚠️ Un test che era verde per il motivo sbagliato
«L'elenco delle assegnazioni non si vede per l'atleta» **non falliva** rompendo
il codice: la guardia sul ruolo esiste in **due** punti — il fetch e il render —
e toglierne uno solo non cambia niente a schermo. Riscritto per verificare il
fetch (`chiamateA('athlete_workouts', 'select')` deve essere **una** sola),
che è anche la cosa che conta davvero: la scheda dell'atleta non deve scaricare
le assegnazioni di tutti gli altri. §9-sexies, di nuovo.

### Cosa NON è stato ridisegnato
Il corpo **Corsa** (`RunningList`), **Custom** ed **Evento** hanno preso la
cornice condivisa — testata, riepilogo saltato, barra fissa — ma non un nuovo
modo di elencare le fasi: l'artboard non li copre, e il `dv-next` dell'artboard
li dà per il prossimo pezzo di design. Non sono stati toccati nemmeno il
**timer** (`WorkoutTimer`), le modali di assegnazione, TV, eliminazione e RPE,
il **PDF** e la **story Instagram**: la scheda è la cornice, quelli sono i
contenuti, e cambiarli era un'altra decisione.

---

## 9-unetvicies. La grafica da mettere sopra una storia (01/09/2026)

Richiesta del committente: «un tasto di condivisione che esporti una grafica con
il recap del workout eseguito, un po' come fa Strava — uno fa una storia e ci
mette sopra quest'immagine, come Strava fa vedere il percorso e i chilometri in
basso».

### 🔴 Lo sticker si RITAGLIA sul contenuto, la storia con sfondo no
Sono due misure diverse, non due sfondi dello stesso file, e la ragione è
misurabile: **Instagram scala l'immagine intera** per farla entrare dove la si
appoggia, quindi ogni pixel trasparente di margine rimpicciolisce il testo due
volte — una nel file e una nella storia. La prima stesura esportava sempre
9:16 con il contenuto in fondo, e su un allenamento corto metà sticker era
vuoto: il committente l'ha visto subito («sopra la data e sotto FLEOFIT c'è
tutto il riquadro che non è utilizzato»).

Conseguenze pratiche:
- lo **sticker** ha `width: 360` e altezza automatica. Chi esporta deve
  **leggere l'altezza dal nodo** (`offsetHeight`), non darla per scontata: un
  640 scritto a mano rimette esattamente il margine che il ritaglio esiste per
  togliere, e il file sembrerebbe corretto a chiunque lo aprisse.
- la **storia con lo sfondo** resta 360×640, perché si pubblica così com'è, e
  con essa restano `FONDO_SICURO` (la barra della risposta di Instagram) e
  l'alone della corsia.
- il ritaglio ha permesso di **ingrandire tutto il testo**, che era l'altra
  metà della richiesta.

### 🔴 Lo sticker è una CARTA, e ci sono voluti due tentativi
Il primo era un **alone ellittico** che si spegneva dentro il margine, per non
avere l'aria di una scatola. Non funziona su un ritaglio, e **si vede solo
guardandolo**: il testo arriva quasi ai bordi, quindi o l'ellisse smetteva di
coprirlo ai lati, oppure — allargandola — tagliava di netto sui fianchi,
disegnando sulla foto una fascia scura con due spigoli. Le due cose non possono
stare insieme: o si stringe il testo, o si dichiara la carta.

Ora è una carta semitrasparente con angoli tondi e una hairline chiara, cioè
la **Regola della Carta Sollevata** di DESIGN.md — lo sticker somiglia alla
schermata da cui esce. ⚠️ Il fondo **deve restare semitrasparente**: la foto
sotto si intravede, ed è ciò che lo fa leggere come appoggiato invece che
incollato. Un fondo opaco è lo stesso difetto del `backgroundColor` all'export,
commesso un livello più su. C'è un test per l'alfa e uno per il raggio.

### 🔴 La storia 9:16 si ADATTA invece di tagliare
Il riquadro è fisso e il contenuto no: un Hyrox da dodici righe supera i 640px,
e con il contenuto ancorato in basso a uscire dalla **cima** sono il titolo e
l'occhiello — le uniche due righe che dicono di che allenamento si tratta. È
successo appena il testo è stato ingrandito. `StoriaConSfondo` misura lo
`scrollHeight` del contenuto **non scalato** (il `transform` non tocca il
layout, quindi niente ciclo «scalo → rimisuro → riscalo») e lo rimpicciolisce
quanto basta, con l'origine in basso per non mangiare `FONDO_SICURO`.

### 🔴 Il punto è la TRASPARENZA, non la grafica
È la cosa che si perde per prima leggendo il codice. Questa immagine non si
pubblica *al posto* della propria foto: si appoggia *sopra*, con lo sticker
«foto» di Instagram, che conserva il canale alfa. Quindi:

- lo sfondo del nodo è `transparent`, e la modalità «con sfondo» è la **seconda**
  opzione, non la prima;
- **all'esportazione non si passa nessun `backgroundColor`**. html-to-image
  lascia trasparente ciò che il nodo non dipinge; un colore lì dentro — anche
  nero, anche «per sicurezza» — produrrebbe un file perfetto all'apparenza e
  inutile allo scopo, perché sopra la storia coprirebbe il video. C'è un test
  che cade **solo** su quella riga.

Non è la grafica IG che esisteva già: quella è la **scheda**, cioè il programma
blocco per blocco, e serve al coach per mandarla a un atleta *prima*. Questa è
il **recap**, e serve all'atleta *dopo*. Restano tutte e due, e dal 01/09 le
voci di menu lo dicono («Salva la scheda (PNG)», «Invia la scheda»).

### 🔴 Il contenuto sono gli ESERCIZI, e la prima versione sbagliava
La prima stesura, lo stesso giorno, disegnava al posto dell'elenco un **profilo
di sforzo**: un tratto per esercizio, largo quanto durava e alto quanto era
duro, in giallo, con l'idea che fosse l'equivalente del percorso GPS di Strava.
Era gradevole, era corretto, ed era **illeggibile**. Il committente l'ha tolto
guardandolo: «il grafico è carino, però sono più importanti gli esercizi».

La ragione, per chi fosse tentato di rimetterlo: una sagoma racconta
*l'andamento* di una seduta, cioè una cosa che interessa a chi l'ha fatta e che
chi l'ha fatta già sa. L'elenco dice *che cosa* si è fatto, ed è la sola cosa
che qualcuno voglia sapere guardando la storia di qualcun altro. Il profilo era
un grafico su una superficie che non è un cruscotto.

⚠️ **Il vincolo che governa ogni misura di questa grafica**: verrà guardata
**piccola**. Quindi poche righe in corpo grande, mai tutte le righe in corpo
piccolo. Da qui `MASSIMO_RIGHE` e il «+N esercizi» che chiude l'elenco quando
non ci sta: una lista troncata che lo dichiara si legge, una lista intera in
corpo 9 no.

### Com'è fatto l'elenco
Un'intestazione per blocco — il tipo come lo scrive la scheda («Cash In»,
«EMOM») più i suoi parametri — e sotto una riga per esercizio: il nome a
sinistra in corpo grande, le specifiche a destra in colonna. Per la corsa, ogni
fase è una riga; solo le ripetute sono un gruppo, perché sono l'unico punto in
cui c'è davvero una gerarchia.

⚠️ **I parametri dell'intestazione vengono da `parametriBlocco`**, estratta il
01/09 da `sottotitoloBlocco` in `src/lib/rigaBlocco.js`. È lì che vivono i
ripieghi di un blocco mai aperto (10 giri per un EMOM, 3 per un For Time), gli
stessi con cui `durataBlocco` stima la durata che finisce nella cella accanto:
un secondo elenco darebbe un'intestazione che contraddice quel numero, senza
alcun errore. `sottotitoloBlocco` ci aggiunge il conteggio degli esercizi, che
qui non serve perché gli esercizi sono elencati subito sotto.
⚠️ `parametriBlocco` torna **`null`** su un tipo sconosciuto e **`''`** su un
tipo noto senza parametri: chi chiama deve poter distinguere «non ha parametri»
da «non so che blocco sia», e le due cose portano a due righe diverse.

⚠️ **Le specifiche vengono da `specificheEsercizio`**, la stessa funzione della
scheda: l'atleta deve ritrovare sulla storia le parole che ha letto nell'app.

⚠️ **Su un allenamento libero si legge `coach_notes`, MAI la nota dell'atleta.**
La prima è il contenuto dell'allenamento; la seconda è il riscontro lasciato al
coach e può contenere qualunque cosa — e la grafica può essere esportata **dal
coach, dalla scheda di qualcun altro**. C'è un test.

### I numeri: tre celle, e mai una inventata
È l'ultimo posto dell'app in cui un ripiego travestito da misura può passare
inosservato, perché l'immagine **esce dall'app** e finisce sotto gli occhi di
gente che non ha modo di verificare niente. Perciò:

- **`≈` davanti alla durata.** È la stessa stima del builder e della scheda: il
  timer sa quanto dura un EMOM, ma «For Time» e «Cash In» sono cronometri liberi
  e lì il tempo lo fa l'atleta. Su una storia quel numero si legge come un
  cronometro, e il segno che dice «circa» è l'unica cosa che lo separa da una
  bugia.
- **L'RPE è quello DICHIARATO** (`rpeDichiarato`, mai `parseNotesAndRpe`, che
  torna 5 quando il marcatore manca). Se l'atleta non l'ha indicato, la cella
  **non ripiega su 5 né sull'RPE atteso**: passa all'**intensità** scritta dal
  coach, sotto la sua etichetta. Se manca anche quella, le celle diventano due.
  È la stessa lezione di §9-octies, §9-undecies punto 3 e §9-terdecies punto 2,
  alla sua quinta comparsa.
- **La corsa mista non dichiara nessun totale** (§9-sedecies punto 3). Custom ed
  Evento non hanno né durata né blocchi, e lì la grafica dice il titolo, il
  giorno e — sul libero — le note.

### ⚠️ Le sei cose da sapere prima di rimetterci mano
1. **Il nodo rasterizzato è una copia a misura vera, fuori schermo**, non
   l'anteprima. L'anteprima vive dentro un `transform: scale`, e `scale` su un
   antenato cambia il rettangolo che html-to-image misura: l'immagine uscirebbe
   della dimensione sbagliata senza dare alcun errore. `width` e `height` sono
   dichiarati nelle opzioni per la stessa ragione. C'è un test.
2. **Fuori schermo sì, `display:none` no.** Vale parola per parola la regola
   della grafica IG (§9-duodecies punto 1): html-to-image clona un nodo vero, e
   spento produce un'immagine vuota senza errori.
3. **Ogni formato ha UN meccanismo per stare dentro, e sono diversi**: lo
   sticker cresce (si ritaglia), la storia con sfondo si rimpicciolisce (si
   adatta). Non c'è più un tetto d'altezza sull'elenco: era la rete di quando
   entrambi erano incorniciati in 640px, e teneva in vita due meccanismi per lo
   stesso problema.
4. **Il testo ha un'ombra anche sopra la carta.** La carta è semitrasparente di
   proposito, e sotto una riga può capitare il punto più chiaro dello scatto.
   È l'unica difesa che non dipende da quanto è alto il contenuto.
5. **Il titolo si rimpicciolisce quando sotto c'è un elenco e cresce quando non
   c'è.** Su una gara il titolo è tutto il contenuto; su un Hyrox è l'etichetta
   di quello che si legge sotto. Sono due pagine diverse, non due gusti.
6. **`FONDO_SICURO` vale solo per la storia con sfondo**: Instagram copre la
   fascia bassa con la barra della risposta, e un numero che finisce lì sotto
   non si legge — cosa di cui ci si accorge dopo aver pubblicato. Sullo sticker
   non si applica, perché è l'atleta a decidere dove appoggiarlo.

### Logo in cima e anteprima che non taglia (26/11/2026)
Richiesta del committente: «PUSHFIT bello grande in cima» e «se il workout è
troppo lungo viene tagliato in fondo».
- Il logo è passato dalla firma da 13px in fondo a `<Logo altezza={ALTEZZA_LOGO} />`
  (34px, ≈273px di larghezza) **in cima**, in tutti e due i formati.
- Il taglio era dell'**anteprima**: la cornice era fissa a 9:16 con
  `overflow: hidden`, e uno sticker più alto di 640 usciva sopra e sotto. Ora
  `FoglioStoria` misura lo sticker vero (con un ResizeObserver) e la cornice
  cresce con lui. Il PNG già prendeva l'altezza da `offsetHeight`.
- 🔴 **Niente più «+N esercizi»** (stesso giorno): «vorrei vederlo sempre
  tutto, piuttosto lo facciamo molto lungo». Tolti `MASSIMO_RIGHE` e
  `MASSIMO_RIGHE_NOTA`: l'elenco e le note del libero escono interi, lo
  sticker si allunga, la storia con sfondo si rimpicciolisce. I nomi lunghi
  vanno a capo invece di finire in «…». Questo supera quanto scritto sopra su
  `MASSIMO_RIGHE`.

### I numeri dell'orologio sullo sticker (09/12/2026)
Richiesta del committente: su un allenamento con i dati dell'orologio (Garmin o
Apple Watch) lo sticker deve mostrarli. Tre proposte in localhost; scelta la
**B, «Percorso»**, come Strava.
- `datiOrologio(attivita, forma)` in `src/lib/recapStoria.js` → `recap.orologio`:
  distanza, tempo e passo (solo corsa) grandi; FC media, dislivello, calorie in
  piccolo. Senza distanza i piccoli salgono fra i grandi. Un dato che manca non
  compare; senza numeri `null` e lo sticker resta quello di prima.
- Con `recap.orologio` le celle stimate **non** si mostrano (resta il valore
  dell'RPE dichiarato, in piccolo). Vale per ogni categoria, non solo il libero.
- La fonte («Garmin Forerunner 965», «Apple Watch») sta sopra i numeri: le linee
  guida di marchio Garmin la vogliono accanto al dato.
- La forma del percorso (`FormaPercorso`, giallo) arriva solo con «Vedi la corsa»
  acceso (`conDettagliCorsa` in `WorkoutDetail`); senza, i numeri stanno in fila.
- ⚠️ Il PNG non è stato provato qui (vedi sotto): l'SVG del percorso e l'icona
  dell'orologio vanno controllati sul telefono.

### 🔴 html-to-image non si può provare da un browser incorporato
Verificato il 01/09: nella preview integrata `toPng` **resta appeso** anche su un
`div` da 40px — il suo `<img src="data:image/svg+xml…">` interno non emette mai
`load`, e la libreria non ha timeout. Non è un difetto del nostro codice (la
grafica IG usa lo stesso percorso da mesi), ma vuol dire che **la trasparenza
del file non è dimostrabile lì**: la composizione si verifica a schermo, la
proprietà del PNG si blocca con il test sulle opzioni. Chi vorrà una prova sul
file vero deve esportarlo dal dispositivo.

### I file nuovi
`src/lib/recapStoria.js` (logica pura, 20 test) e `src/components/StoriaUI.jsx`
(grafica + foglio di anteprima), più `parametriBlocco` estratta da
`rigaBlocco.js`. `src/pages/__tests__/WorkoutDetailStoria.test.jsx` porta 14
test, tutti verificati per mutazione.

⚠️ `recapStoria` si calcola **solo a foglio aperto**: scandaglia i blocchi
esercizio per esercizio, e la scheda è la pagina più aperta dell'app.

---

---

## 9-quinquadragies. «Modifica» bloccata su un workout già svolto (07/10/2026)

Richiesta del committente: se almeno un atleta ha già completato il workout, il
coach non lo può più modificare. «Modifica» nel menu delle tre puntine apre
«Non si può modificare» con «Un atleta l'ha già svolto» — ⚠️ **volutamente
senza nomi**, l'ha chiesto il committente — e due bottoni: **Annulla** e **Duplica** (`/create?duplicate=<id>`, la stessa
strada della voce «Duplica»).

- Il perché: `workouts` è UNA riga per tutti gli assegnati. Cambiarla dopo
  riscriverebbe a posteriori un allenamento fatto — recap, storia e statistiche
  leggerebbero blocchi mai eseguiti.
- Il controllo sta in `apriModifica` di `WorkoutDetail.jsx` e legge
  `assignments`, che porta **tutte** le assegnazioni anche quando si guarda la
  scheda di un singolo atleta. È l'unico ingresso a `/create?edit=` dell'app;
  chi aggiunge un secondo ingresso deve rifare lo stesso controllo.
- `CustomConfirm` ora accetta `confirmLabel` (default «Conferma»).
- ⚠️ Gli allenamenti autonomi (`isAuto`) non passano di qui: hanno la loro modale.
- Offline il controllo legge la cache `fleofit_cache_all_aw_<id>`, che può essere
  vecchia: un completamento arrivato dopo l'ultima apertura non si vede.

Test: `src/pages/__tests__/WorkoutDetailModificaSvolto.test.jsx` (3). Mutazione
(controllo sempre falso) presa da due test su tre.

## 9-undequinquagies. La nota dell'atleta si salva solo col completamento (12/10/2026)
Richiesta del committente: alcuni atleti scrivevano la nota sul workout senza
segnarlo come fatto, e il coach si ritrovava un allenamento «da fare» con dentro
il racconto di com'era andato. La regola ora: **su un allenamento non completato
la nota non si salva da sola**.

- «Conferma note» (`salvaNoteAtleta` di `WorkoutDetail.jsx`), se `workoutStatus
  !== 'completed'`, non scrive niente e chiede **«Hai completato l'allenamento?»**
  con «Sì, l'ho fatto» / «No» — «No» e non «Non ancora», perché il tasto indietro di Android chiude solo i bottoni che si chiamano esattamente così (`indietroAndroid.js`).
- Il **sì** chiama `toggleStatus`, cioè il completamento di sempre: avviso della
  data futura → modale RPE con la nota già dentro (`setRpeNotes(editingNote)`) →
  `handleRpeSubmit`, che salva nota e stato in UNA scrittura (o nella coda offline)
  → recap. Nessuna seconda strada per completare.
- Il **«No»** non salva niente e lascia il testo nel riquadro.
- Su un allenamento già completato la nota si salva subito, come prima (serve a
  correggerla), e solo lì parte la notifica «nota» al coach: sul completamento
  parte già quella «completed».
- ⚠️ `onConfirm` lancia `toggleStatus` con un `setTimeout(…, 0)`: `CustomConfirm`
  chiama `onClose` subito dopo `onConfirm`, e chiuderebbe nello stesso istante
  l'avviso «data futura» che `toggleStatus` apre. Un test lo copre.
- Solo su `app`: la web app su `main` salva ancora la nota senza chiedere.
- 🔴 **Le strade per scrivere la nota sono DUE**, non una: anche le card del
  profilo dell'atleta (`/profile` = `AthleteDetail.jsx`, card di oggi e dei
  prossimi giorni) hanno un campo nota con il proprio «Conferma». Il primo
  commit copriva solo la scheda del workout, e il committente l'ha provata
  proprio dal profilo: la nota si è salvata senza domande. Dal 12/10/2026 la
  stessa regola sta in `updateWorkoutNote` di `AthleteDetail.jsx` (solo per
  `role === 'athlete'`: il coach che corregge la nota dalla scheda dell'atleta
  salva come prima), e `toggleWorkoutStatus` accetta il testo appena scritto
  come quarto argomento, per metterlo nella modale RPE.
  Test: `src/pages/__tests__/AthleteDetailNotaCompletamento.test.jsx` (5);
  mutazione (domanda tolta) → 4 su 5 rossi.

Test: `src/pages/__tests__/WorkoutDetailNotaCompletamento.test.jsx` (5).
Mutazioni: domanda tolta → 4 test su 5 rossi; `setTimeout` tolto → il test della
data futura rosso. Provato anche nell'ambiente di prova (`demo-atleta` in
`.claude/launch.json`, con `adminRoleOverride = 'athlete'`).

## 9-scheda-desktop. La scheda workout sul desktop (13/10/2026)

Solo coach su web ≥ 1024px (`useDesktop`). Due colonne: a sinistra titolo, esito,
riepilogo, avviso, blocchi e note del coach; a destra (ferma mentre la pagina scorre, con
uno scorrimento suo) le azioni, il vocale, le note dell'atleta e le assegnazioni.
- I pezzi sono costanti JSX (`pTitolo`, `pContenuto`, `pAssegnazioni`…) scritte una volta
  prima del `return`. ⚠️ Una sezione nuova va messa in ENTRAMBE le disposizioni.
- La barra in fondo diventa un riquadro in cima alla colonna destra: è `BarraAzioni` con
  `ancorata={false}`, la variante in flusso che esisteva già.
- Il menu delle tre puntine resta un foglio dal fondo: sul desktop la regola di
  `html.desktop` in `index.css` lo fa diventare una finestra centrata.
- Test: «Scheda workout — versione desktop» in `WorkoutDetailScheda.test.jsx`.
- **Ritocco del 05/12/2026** (richiesta del committente: «sistemala per desktop, il telefono
  resta com'è»). Il telefono non cambia; sul desktop:
  - **niente riga di testata**: era una striscia vuota con la freccia a sinistra e TV e menu
    a destra. La freccia (`BottoneIndietro`) sta accanto al titolo; TV (`pTV`) e menu
    (`BottoneMenu`) in cima alla colonna destra, sopra «Avvia». Sul telefono `TestataScheda`
    usa gli stessi due tasti, identici a prima;
  - **titolo a 34px** (`TitoloScheda grande`), 27 sul telefono;
  - **esercizi su una riga** (`RigaEsercizio inLinea`): nome in una colonna di 16rem, le
    specifiche in una colonna allineata di riga in riga, l'intensità in fondo. Un blocco si
    legge come una tabella e a 1440×900 tutto il workout sta in uno schermo;
  - **colonna destra a misura fissa** (`clamp(340px,30vw,380px)`), non più 4/12: a 1024px
    erano 300px e i nomi di «Assegnato a» uscivano tagliati.

## 9-come-stai. «Come stai oggi» (13/10/2026)

Quattro domande da 1 a 5 che l'atleta riceve prima di allenarsi, una volta al giorno:
sonno, energia, dolori muscolari, stress. Tabella `come_stai` (seconda eccezione al
congelamento dello schema, sì del committente il 13/10). Logica e rete in
`src/lib/comeStai.js`, foglio in `src/components/FoglioComeStai.jsx`.

Dove compare:
- **Atleta**, nella scheda di un allenamento non ancora fatto: un invito «Come stai oggi?
  Rispondi» sotto il titolo, e il foglio che si apre da solo premendo **«Segna come
  completato»**, prima del «Com'è andata?» (RPE). Rispondere o saltare apre l'RPE lo stesso:
  **la domanda non blocca mai**.
  🔴 **Mai all'avvio del timer né del telecomando TV** (richiesta del committente, 27/10/2026:
  fino ad allora si apriva premendo «Avvia allenamento» / «Avvia telecomando TV»).
- **Coach**, nella scheda dell'atleta su quel workout: «Come stava» quel giorno, con la media
  e le quattro risposte. In **Analisi**: la colonna «Come sta» (media del periodo) e il
  grafico settimana per settimana.

⚠️ Le cose da sapere:
1. 🔴 **Tutte le scale vanno nello stesso verso, 5 = la cosa buona** (dolori 5 = nessuno,
   stress 5 = basso). È ciò che permette la media senza girare niente. Una domanda nuova si
   scrive nello stesso verso, o la media mente.
   🔴 **Ma il numero non si MOSTRA mai** (14/10/2026, richiesta del committente): «Dolori 5»
   si legge «tanti dolori». I bottoni del foglio dicono una parola (`scelte` in `DOMANDE`,
   la buona sempre a destra, colore dal rosso al verde) e il coach in «Come stava» legge la
   stessa parola (`parolaRisposta`). Il numero resta solo nel dato e nella media /5.
   Il riepilogo del coach è **una riga per domanda** (nome · cinque tacche · parola), non
   la griglia a due colonne di prima, dove «Sonno Pessimo Energia Poca» non si capiva cosa
   andava con cosa. Le tacche usano `TONI_RISPOSTA`, gli stessi colori dei bottoni.
2. Una risposta saltata è `null` e non entra nella media; un giorno senza risposte non esiste.
   La media del periodo è la media dei GIORNI, non delle singole risposte.
3. `leggiComeStai` torna `undefined` quando non può sapere (tabella assente, rete giù): in quel
   caso **non si chiede**. Un foglio a sproposito davanti al timer è peggio di una risposta persa.
4. «Salta» si ricorda per il giorno in `fleofit_come_stai_saltato` (memoria del dispositivo).
   🔴 «Fatto» chiude e apre l'RPE SUBITO (fino al 27/10 era il timer), e salva dopo, in sottofondo: con il
   segnale scarso un upsert senza risposta terrebbe fermo il timer (trovato dalla revisione
   del 13/10). Se il salvataggio fallisce, il giorno si segna come saltato: chi ha risposto
   non deve rispondere due volte.
5. Si chiede per il giorno di OGGI, non per la data della seduta: è com'è l'atleta quando si
   allena. Il coach invece legge la risposta del giorno della seduta (`workout.date`).
6. La X del foglio ha `aria-label="Chiudi"`: è ciò che fa funzionare il tasto indietro di
   Android. ⚠️ Chiudere NON è saltare: niente RPE, niente «saltato oggi», l'invito resta.
   Chi preme indietro vuole annullare, non partire.
8. La risposta letta si tiene insieme alla sua chiave (atleta + giorno) e vale solo finché la
   chiave è quella: una lettura vecchia non decide se chiedere oggi.
9. In Analisi le risposte si leggono A PAGINE (`leggiComeStaiFra`): il server ne restituisce al
   massimo mille senza dirlo.
7. Nella demo l'upsert con chiave composta (`athlete_id,giorno`) sovrascriveva la prima riga:
   corretto in `supabaseDemo.js`, test in `src/__tests__/demoUpsert.test.js`.

Backup: `come_stai` è nell'esportazione in-app e nel backup notturno (vedi `database.md`).
Non fatto (da decidere): nessun avviso al coach quando qualcuno sta male.

---

## 9-tv-grafica. La TV in linea con il resto dell'app (15/10/2026)

> ⚠️ **Superata il 26/11/2026** dalla 9-tv-carosello (locandina + carosello, pausa, niente
> rotazione). Restano validi il patto «grafica nel file UI» e «niente avviso Prima di iniziare».

`/tv` era l'ultima schermata di prima del redesign: bordi da 4px, `#1e1e1e` piatto, il logo
due volte, il giallo ovunque. Rifatta **solo la grafica**, su richiesta esplicita del
committente: «non toccare il codice per il timer».

- 🔴 **La grafica sta in `src/components/TVDashboardUI.jsx`**, sola presentazione (stesso patto
  degli altri `*UI.jsx`). In `pages/TVDashboard.jsx` restano, **identici byte per byte**, i beep
  WAV, il wake lock, lo sblocco dell'audio, il canale realtime (`tv_sessions`, `timer_state`,
  `timer_close`), la scala del canvas 1920×1080 e la griglia `cols`/`rows`. Verificato col
  diff contro `1d800ac`. Chi rimette mano alla TV per la grafica tocca solo il file UI.
- Il linguaggio è quello della scheda: `CARTA_TV` (la carta sollevata in scala TV), la spina
  colorata del blocco da `TYPE_COLORS`, la sovrascritta con il pallino della corsia
  (`coloreCategoria`), il vetro per audio e rotazione. Il blocco in corso è l'**unica cosa
  ambra della griglia**.
- I dati dei blocchi vengono dalle stesse funzioni della scheda: `sottotitoloBlocco`,
  `specificheEsercizio`, `durataBlocco` + `mmss`. È sparita la `getBlockTitle` della TV, che
  era una copia (le altre stanno ancora in `WorkoutDetail`, BACKLOG del debito).
- La fascia del timer **legge** il `timer_state` che il telefono già manda e non calcola
  niente: colore dal `theme` dello step (stessa mappa dei `SCHEMES` del telefono), «Poi» da
  `nextTask`, barra da `(duration − timeLeft) / duration` (nessuna barra sugli step a
  cronometro, `duration` 0), «In pausa» da `isRunning === false`.
- 🔴 **Sulla TV l'avviso «Prima di iniziare» NON c'è**, per scelta del committente
  (15/10/2026): prima carta della griglia, poi fascia sottile in fondo — «veramente
  invasivo» in entrambe le forme. Resta nella scheda workout (`AvvisoRiscaldamento`, testo
  intero). Non va rimesso sulla TV, né conta più in `totalItems`.
- Il bottone di rotazione **non è una freccia circolare** (sembrava «ricarica la pagina»): è
  `RotateCcwSquare`, il quadrato con la freccia curva di Foto su iOS, scelto dal committente.
  Una pillola con scritta «Verticale» è stata provata e scartata.
- **L'esercizio in corso si accende** dentro EMOM e ON/OFF (richiesta del committente,
  15/10/2026): `src/lib/esercizioInCorso.js` lo ricava dall'id dello step che il telefono
  manda (`blk-<blocco>-<round>` per l'EMOM, convertito con `fasiEmom`, la stessa funzione del
  timer; `blk-<blocco>-<giro>-<k>-on|off` per l'ON/OFF, acceso **solo nell'ON**). 🔴 Se cambia
  il formato degli id in `buildTimerSequence`, la riga accesa sbaglia senza errori:
  `esercizioInCorso.test.js` costruisce la sequenza vera e lo verifica.
- ⚠️ **TV ruotata**: il contenuto deve stare nei 1920px di altezza, o la cornice di scala lo
  sposta e lo taglia a sinistra (succedeva già prima, è la logica di scala, non toccata).
  Per questo con `stretto` testata e timer si compattano (il tempo va sopra il compito, il
  marchio sparisce). Un workout molto lungo può ancora superarli, come prima.
- Provato nell'ambiente di prova iniettando workout e `timer_state` finti nel browser
  (Hyrox con EMOM in corso, corsa in pausa, verticale). **Non provato su una TV vera.**
- Non fatto, come prima: la TV non mostra i gruppi Gym (`crea-workout.md`, 9-gym punto 8).

## 9-tv-persone. Più persone sfasate sulla TV, ognuna col suo colore (30/10/2026)
Richiesta del committente: allenamenti in contemporanea a più persone, in un EMOM o in un
ON/OFF, fatte partire su esercizi diversi. Lo spostamento **lo sceglie il coach** (non lo
calcola l'app).
- **Telefono**: col telecomando TV attivo il timer mostra la pillola «Persone sulla TV»
  (solo se il workout ha un EMOM o un ON/OFF con più di un esercizio). Apre `FoglioPersoneTV`,
  in **due passi, prima le persone e poi la partenza** (terzo disegno, 30/10/2026, voluto così
  dal committente): l'elenco delle persone (pallino col colore e l'iniziale, nome, «Parte da
  SkiErg») con «Aggiungi persona» in fondo; toccando una persona — o appena aggiunta — si apre
  la sua scheda: nome, colore (otto, quelli già presi spenti), **«Parte da»** come elenco degli
  esercizi per nome (quelli dell'EMOM/ON-OFF più lungo, `bloccoPerPersone`) con chi altro parte
  da lì; in fondo «Togli» e **«Fatto»** (giallo: conferma e torna all'elenco — senza, una
  persona appena creata si chiudeva solo con «Indietro», segnalato dal committente). Ogni
  modifica vale subito sulla TV.
  Una persona nuova parte dal primo esercizio ancora libero e prende la lettera del suo posto,
  saltando quelle usate (con «Marco» già in lista la seconda è B, non A).
  🔴 **Due disegni scartati dal committente, non tornarci**: (1) lista di persone con «dal 2°» e
  −/+ e «Aggiungi persona» + «Fatto» (numeri al posto degli esercizi); (2) «tocca l'esercizio
  per metterci una persona» (partiva dagli esercizi, il coach pensa prima alle persone).
- **Memoria**: le persone restano **finché l'app è aperta**, workout per workout
  (`personeRicordate`/`ricordaPersone`, una `Map` in memoria in `personeTV.js`); chiusa l'app
  spariscono (richiesta del committente: un allenamento di gruppo non si ripete la settimana
  dopo con le stesse persone). Per questo **non** stanno in localStorage.
- **Viaggio**: dentro il `timer_state` che il telefono già manda (`persone`). Nessuna tabella,
  nessuna colonna.
- **«In arrivo»** (30/10/2026, segnalato dal committente: «sul riposo spariscono le persone»).
  Nell'OFF di un ON/OFF nessuno lavora, ma spegnere tutto lasciava il gruppo a chiedersi cosa
  fare dopo. Ora nel riposo ogni riga mostra chi ci andrà (`esercizioInArrivo` di
  `esercizioInCorso.js`: l'esercizio dopo, a fine giro il primo, `null` dopo l'ultimo OFF del
  blocco), con il disegno «in arrivo»: bordo **tratteggiato**, niente alone, numero vuoto,
  pillole a contorno e «POI» davanti. Al lavoro torna pieno con l'alone. Stesso disegno prima
  del via (preparazione, riscaldamento, Rest fra i blocchi) sul prossimo EMOM/ON-OFF, così il
  gruppo sa dove mettersi. Dopo l'ultimo OFF le persone passano al prossimo blocco a scaglioni.
- Con le persone, nel blocco a scaglioni la **fascia del timer** non scrive più l'esercizio
  del telefono («Wall Balls» vale per una persona sola): «Ognuno al suo colore» al lavoro,
  «Riposo · poi al tuo colore» nel riposo, e niente «Poi».
- **TV**: leggenda sotto la fascia del timer; nel blocco in corso ogni riga prende il colore
  di chi ci sta sopra (bordo, fondo, numero, pillole con i nomi), al posto dell'ambra. Chi è
  dove lo calcola `personePerEsercizio` di `src/lib/personeTV.js` partendo dall'esercizio che
  accende `esercizioInCorso`: a ogni minuto (EMOM) o a ogni ON tutti avanzano di uno, e il giro
  ricomincia. Nell'OFF nessuna riga è colorata.
- ⚠️ Lo spostamento è **in esercizi**, non in minuti: in un EMOM con stazioni su più minuti
  (`intervals`, 9-stazioni-emom) chi parte su una stazione da due minuti non resta allineato.
  Accettato: con stazioni di lunghezza diversa non si possono far ruotare tutti insieme.
- **Ambiente di prova**: `supabaseDemo.js` ora fa parlare due SCHEDE dello stesso browser
  (BroadcastChannel): `/tv` in una, la scheda workout nell'altra, e il telecomando funziona.
  `tv_sessions` si rilegge sempre da localStorage, perché la scrive l'altra scheda.
- Provato così nell'ambiente di prova (EMOM a 4 esercizi, A dal 1°, B dal 2°, C dal 4°: al
  minuto 2 A su SkiErg, B su Burpees, C torna al primo). **Non provato su una TV vera.**
- ⚠️ La TV gira da `main`: arriva con `app:main`; il bottone sul telefono con la prossima
  versione sugli Store (sul web subito con `app:main`).
- 🔴 **Con le persone l'intensità sparisce** (segnalato dal committente, 16/11/2026): il ramo
  `persone` di `EsercizioTV` era un disegno a parte e non la disegnava. Ora sta prima delle
  pillole dei nomi, al lavoro, «in arrivo» e sulle righe senza nessuno. Test
  `EsercizioTV.test.jsx` (visto fallire senza la correzione). Provato nell'ambiente di prova.

## 9-tv-turni. Da che blocco parte ogni persona (16/12/2026)
Richiesta del committente: due blocchi in fila (due AMRAP), un gruppo fa il primo e l'altro il
secondo nello stesso tempo, poi si scambiano. Spec e piano:
`docs/superpowers/specs/2026-12-16-tv-turni-di-blocco-design.md`.
- **Blocchi a turni** (`bloccoATurni`/`blocchiATurni` di `personeTV.js`): AMRAP, EMOM, ON/OFF, e
  Interval/For Time solo col time cap. Riscaldamento, Rest, Cash In/Out restano di tutti.
- **Telefono**: con almeno due blocchi a turni la scheda della persona ha **«Con quale blocco
  inizia»** sopra la partenza: le voci si chiamano col TIPO («AMRAP», «EMOM»; «1° AMRAP» e «2° AMRAP»
  se il tipo si ripete), sotto durata e «n° 3 sulla TV». La partenza si intitola «Nell'EMOM parte
  da» (solo «Parte da» se gli EMOM/ON-OFF sono più d'uno). Nell'elenco: «Inizia con l'AMRAP ·
  nell'EMOM da SkiErg», «Inizia con l'EMOM, da SkiErg». 🔴 Mai «Blocco 3» da solo: il committente
  l'ha scartato (16/12/2026), non si capisce se è l'AMRAP o l'EMOM. Il tasto «Persone sulla TV»
  compare anche con due AMRAP senza EMOM/ON-OFF (allora niente «Parte da»). Una persona nuova
  prende il blocco dell'ultima e il primo esercizio libero **fra quelle del suo blocco**
  (`nuovaPersona`, usata dal foglio e dal tasto «Aggiungi»).
- **Viaggio**: `blocco` (base 1) in ogni persona del `timer_state`. Senza = 1: app e TV vecchie come
  prima. Nessuna tabella.
- **Rotazione**: il turno è il blocco a turni che il timer sta facendo; chi parte dal blocco s fa
  il (turno + s − 1) mod N (`bloccoDiTurno`). Ruotano TUTTI i blocchi a turni del workout.
- **TV** (`statoTurni` di `schermoTV.js`, `CartaTurnoTV`): nel turno, al posto del carosello, le
  carte dei blocchi a turni affiancate, tutte accese, coi nomi in testa; timer «Turno 1 di 2» /
  «Ognuno al suo blocco». Nella preparazione, nella pausa o nel Rest che precedono un turno, le
  stesse carte con le pillole tratteggiate e «Poi ognuno al suo blocco». Con tutti sul blocco 1
  `statoTurni` è null e la TV è quella di sempre.
- **Durate diverse** (scelta B del committente): il turno dura quanto il blocco del timer. Chi fa
  un blocco più corto vede «Ancora 3:00» e poi «Finito · aspetta il cambio»; chi fa un blocco più
  lungo in un turno corto si ferma al cambio, e la carta lo dice («Questo turno: 8:00»).
- Un EMOM/ON-OFF fatto nel turno di un altro blocco accende la riga dal **tempo passato nel turno**
  (si cammina sui suoi step della sequenza).
- **Beep dei cambi degli altri** (richiesta del committente, 16/12/2026): `beepDegliAltri` di
  `personeTV.js` suona, su telefono E TV, i cambi dei blocchi che un gruppo fa fuori dal timer (il
  minuto dell'EMOM nel turno dell'AMRAP, ON/OFF, la fine di un blocco più corto): tre corti e il
  lungo, come il timer. Solo blocchi dove c'è qualcuno; mai doppi con quelli del timer né sulla
  fine del turno. ⚠️ Nel turno dell'EMOM il suo beep del minuto lo sente anche chi fa l'AMRAP.
- Cambiando blocco, se l'esercizio di partenza è già preso nel gruppo nuovo la persona passa al
  primo libero (`FoglioPersoneTV`, `cambiaBlocco`).
- Provato nell'ambiente di prova (TV in una scheda, `timer_state` mandati a mano e il foglio vero
  sul telefono collegato): due AMRAP 12/8 con Rest, AMRAP + EMOM. Pagina di prova con telefono e TV
  affiancati: `npm run demo`, poi `/tools/demo-tv-turni/index.html` (i beep dell'EMOM nel turno
  dell'AMRAP sentiti sulla TV al minuto giusto). **Non provato su una TV vera.**
- Arriva: TV e sito con `app:main`; il foglio sul telefono con il prossimo aggiornamento Store.

## 9-sposta. «Sposta a un altro giorno» dal menu (26/10/2026)
L'atleta sposta la sua assegnazione da qui (voce del menu ⋯, solo da fare e non gara) o dal
calendario: stesso foglio `FoglioSposta`, stessa logica. `spostaQui` aggiorna `workout.date` sul
posto, perché per l'atleta è già il suo `completed_date`. Tutta la storia: `calendario.md`, 9-sposta.

## 9-tv-orologio. Musica che si fermava e TV ferma col telefono bloccato (29/10/2026)
Due difetti segnalati dal committente, corretti insieme.
1. **Spotify si fermava al primo beep** (anche su una cassa Bluetooth). Causa: l'audio muto in
   loop che `initAudioAndPlay` faceva partire per far ignorare a iOS il tasto Silenzioso. Un audio
   infinito si prende la sessione audio: su iPhone categoria «lettore multimediale», su Android il
   focus audio pieno. **Tolto**. In più, aprendo il timer, `suonaSopraLaMusica`
   (`src/lib/sessioneAudio.js`) chiede a WebKit `navigator.audioSession.type = 'ambient'`, e alla
   chiusura torna `auto`.
   ⚠️ Il prezzo, scelto: in «ambient» **iOS rispetta il tasto Silenzioso**, i beep col telefono in
   silenzioso non si sentono (la vibrazione resta). ⚠️ L'API c'è da iOS **16.4**: sotto, su iPhone
   i beep fermano ancora la musica. Se non bastasse, la strada è nativa: un plugin che metta
   `AVAudioSession` in `.playback` con `.mixWithOthers` (e così anche col Silenzioso si sente).
   **Non provato su un telefono vero** al momento della correzione.
2. **La TV si fermava col telefono bloccato.** La TV mostrava solo i numeri che arrivavano dal
   telefono, e iOS a schermo bloccato sospende la webview: niente più messaggi. Ora la TV
   **conta da sola** (`statoTV` di `src/lib/avanzaTimer.js`) dall'ora in cui ha ricevuto l'ultimo
   stato, sulla sequenza che costruisce con `buildTimerSequence` dallo stesso workout, e i suoi
   beep seguono il suo orologio (`beepTV`). Se il passo all'indice ricevuto non coincide (workout
   cambiato, app vecchia) non scavalca il passo: scende a zero e aspetta.
   Anche il **telefono** al risveglio saltava solo al passo successivo, ripartendo dalla durata
   piena: ora attraversa tutti i passi passati con `avanzaSequenza`, la stessa funzione della TV,
   così i due coincidono. 🔴 Il ritmo è quello del tick: lo zero resta a schermo un secondo.
   ⚠️ La TV gira da `main` (`fleofit.vercel.app/tv`): la correzione della TV arriva solo con
   `app:main`; quella del telefono con la prossima versione sugli Store.
   Il passo dopo — il timer sul blocca schermo e sulla Dynamic Island — è in BACKLOG, da valutare.

## 9-live-activity. Il timer sul blocco schermo e nella Dynamic Island (29/10/2026)
Design A «Anello», scelto dal committente fra tre (prototipi in `tools/design-dynamic-island/`,
`index.html` le tre variazioni, `design-a.html` blocco schermo + Home + widget). Solo iPhone.
- **Dove si accende**: switch «Live Activity» in Impostazioni, nella carta in cima (solo su iPhone
  con un'app che porta il plugin). La **prima volta** che si apre il timer o il telecomando TV
  compare `FoglioLiveActivity` («Attiva» / «Non ora»), poi il timer si apre comunque. Una volta
  sola: poi decide lo switch. Preferenza in `fleofit_live_activity` (memoria del dispositivo).
- **JS**: `src/lib/liveActivity.js`. `statoLiveActivity` traduce lo stato del timer in date
  ASSOLUTE in millisecondi (fine del passo, fine dell'allenamento). In `WorkoutTimer` parte al
  primo «Avvia», si aggiorna **solo** al cambio di passo e di pausa (non al secondo), si chiude
  alla chiusura del timer: «Completato» resta 15 minuti, un timer chiuso a metà sparisce subito.
- **Nativo**: plugin dell'app `LiveActivityPlugin.swift` (registrato in `FleoBridgeViewController`,
  in `LettoreTesto.swift`), struttura condivisa `AttivitaTimer.swift` (🔴 in DUE target: app ed
  estensione), estensione widget `ios/App/FleoTimer/` (`TimerLiveActivity.swift`: blocco schermo,
  compact, minimal, expanded). Target `FleoTimer` aggiunto a mano al `pbxproj` (iOS 16.2, bundle
  `…fleofit.FleoTimer` e `…fleofit.dev.FleoTimer`). L'app resta da iOS 15: ActivityKit è linkato
  debole (`-weak_framework ActivityKit`) e il plugin risponde «non disponibile» sotto la 16.2.
- 🔴 **Col telefono bloccato la webview è sospesa** e il JS non manda niente. Nella prima prova
  sul telefono (29/10) la Live Activity restava sullo zero di «Preparati» finché non si riapriva
  l'app. Ora il JS manda, a ogni avvio/cambio di passo/pausa, anche il **programma**
  (`programmaLiveActivity`): ogni passo che verrà con l'ora in cui comincia, al ritmo di
  `avanzaSequenza` (lo zero resta un secondo, il passo dopo comincia a fine + 1 s; un test
  verifica che i due coincidano). In `LiveActivityPlugin.swift` la classe `Regia` lo mette in
  onda con un orologio nativo da 0,2 s e suona i beep (corti a 3-2-1, lungo allo zero, come
  l'app). Per restare sveglia in background l'app ha `UIBackgroundModes` → `audio` e, solo
  mentre è in background con un programma in corso, una sessione `.playback` +
  `.mixWithOthers` con un silenzio in loop (la musica dell'atleta non si ferma). Tornata davanti,
  la sessione torna `ambient` e il timer lo guida di nuovo la webview; i beep della webview tacciono
  quando la pagina è nascosta, per non sentirli doppi. A cronometro, in pausa e a «Completato» il
  programma finisce e l'app torna a dormire. Toni generati in memoria (WAV), niente file.
  🔴 **Tornando davanti l'audio va RESTITUITO alla webview** (terza prova, 29/10): il primo
  `spegni()` chiedeva `ambient` + `mixWithOthers`, combinazione che iOS rifiuta in silenzio, e
  riaprendo l'app dalla Live Activity la musica dell'atleta si fermava. Ora `setActive(false,
  .notifyOthersOnDeactivation)` e `ambient` senza opzioni; la pagina del timer richiede di nuovo
  «ambient» a ogni `visibilitychange`. Righe `[FLEOFIT audio]` nella console di Xcode per la diagnosi.
  ⚠️ Se iOS chiude l'app comunque, la vista scade e dice «Apri FLEOFIT per il passo successivo».
- 🔴 **Chiudendo l'app dal multitasking la Live Activity restava** (quarta prova, 29/10): il JS non
  arriva a `termina`. `load()` del plugin ora le chiude su `willTerminate` (aspetta al massimo 2 s)
  e all'avvio (dopo un riavvio il timer non riparte mai da solo, quindi sono orfane). ⚠️ Limite:
  `willTerminate` arriva solo se l'app è sveglia, cioè col timer che scorre; chiusa mentre era in
  pausa o a cronometro (app già addormentata) la Live Activity resta fino alla prossima apertura.
- 🔴 **Il tempo ha una cornice di larghezza CALCOLATA** (`Tempo` in `TimerLiveActivity.swift`, 29/10):
  `Text(timerInterval:)` non sa misurarsi. Due tentativi falliti sul telefono: cornice fissa da
  46 pt + `minimumScaleFactor` (con Spotify accanto si leggeva «0:0»), poi modello `.hidden()` +
  `.overlay` + `.fixedSize()` (il tempo spariva del tutto). Ora un testo solo in una
  `frame(width:)` calcolata da cifre possibili × dimensione (cifra 0,6 em, due punti 0,3 em, misurati
  sul Mac) + 25%, senza scala.
  ⚠️ Con un'altra attività nell'isola (Spotify) la compatta finisce tutta a SINISTRA della
  fotocamera e al tempo restano ~30 pt dopo l'anello: tagliato sempre allo stesso punto, a cornice
  46 o 51. Per questo la compatta usa `ViewThatFits` fra 15, 13 e 11 pt, con l'anello a 20 pt.
- 🔴 **Il tocco apre l'app con `fleofit://timer`** (`LINK_TIMER` di `src/lib/linkTimer.js`), e
  `DeeplinkHandler` lo ignora: l'app torna davanti dov'era. Nella prima prova (29/10) il link era
  `fleofit://` e basta: preso per un login fallito, mandava a `/login`, che ricaricava tutto e
  chiudeva il timer. Ogni link nuovo verso l'app deve avere un indirizzo suo, per lo stesso motivo.
- Non fatto nella prima versione: i bottoni Pausa/Passo (App Intents, iOS 17), l'avviso che apre
  l'isola al cambio di passo (`AlertConfiguration` suonerebbe sopra i beep), il widget quadrato.
- Compilato per il simulatore generico il 29/10 senza errori né avvisi; **non provato su un
  iPhone** al momento della scrittura.


## 9-tv-qr. Collegare la TV con il QR (30/10/2026)

Spec e piano: `docs/superpowers/specs/2026-10-30-tv-qr-design.md`, `docs/superpowers/plans/2026-10-30-tv-qr.md`.
La TV (`/tv`) mostra, sotto le quattro cifre, un QR con `fleofit://tv/<codice>` (`contenutoQR` in
`src/lib/codiceTV.js`, libreria `qrcode` 1.5.4, solo nel chunk di `TVDashboard`: tutto quel chunk, pagina TV compresa, pesa ~51 KB). Dal telefono,
«Trasmetti in TV» è ora il foglio `FoglioCollegaTV`: due strade, inquadrare il QR o scrivere il codice.

- 🔴 **Il difetto di prima, la causa.** La vecchia finestra «Trasmetti in TV» saliva di 128 px
  (`-translate-y-32`) finché il campo aveva il fuoco. Toccando fuori la tastiera si chiudeva e la finestra
  **riscendeva sotto il dito**: il tocco mancava «Trasmetti ora». Non era la tastiera in sé, era la
  traslazione. Rimedio doppio: il tocco non serve più (**si collega da solo alla quarta cifra**) e il
  foglio sta in basso senza nessuna traslazione. Chi rimette una finestra che si muove col fuoco rifà
  lo stesso difetto.
- 🔴 **Durante il collegamento il campo è `readOnly`, mai `disabled`**: un campo disabilitato perde il fuoco
  e su iPhone chiude la tastiera, cioè il salto che qui si toglie. Guardia `inCorso` (ref) contro il
  doppio invio (incolla + Invio): il test `WorkoutDetailTV.test.jsx` la copre (provato rompendola).
- **A collegamento riuscito niente alert**: il foglio si chiude e, **solo se il workout ha il timer guidato**
  (`timerDisponibile`, cioè `haTimerGuidato`), se il timer è già aperto lo si porta a tutto schermo
  (`setTimerMinimized(false)`), altrimenti `apriTimer()`. 🔴 `apriTimer()` su un timer già aperto lo
  **rimpicciolisce**: per questo i due rami. Una corsa o una scheda Gym si collega e il foglio si chiude e
  basta (prima apriva un timer vuoto: `timerOpen` vero senza sequenza).
- 🔴 **Foglio chiuso durante «Collegamento…»** (velo, X, tasto indietro): il collegamento al database può
  finire lo stesso, ma l'interfaccia non salta. `giroFoglioTV` (ref in `WorkoutDetail`) cambia a ogni
  apertura e chiusura del foglio; `onCollega` lo legge prima di `collegaTV` e, se dopo è cambiato, non
  apre il timer e non chiude un foglio riaperto nel frattempo. Test in `WorkoutDetailTV.test.jsx`.
- **Il QR si legge solo se è `fleofit://tv/` + quattro cifre** (`codiceDaQR`, regex ancorata e **sensibile
  alle maiuscole**: `FLEOFIT://TV/1234` non passa — la TV scrive sempre in minuscolo). Un QR estraneo dice «Questo non è il codice della TV FLEOFIT» e lascia le due strade.
- **Plugin `LettoreQR`** (`src/lib/lettoreQR.js`: `qrDisponibile`, `leggiQR`, `apriImpostazioni`). Sul web
  non c'è e il foglio parte dal campo del codice. iPhone: `ios/App/App/LettoreQR.swift` (AVFoundation,
  a tutto schermo, registrato in `FleoBridgeViewController` — che sta in `LettoreTesto.swift` —, quattro voci nel `pbxproj`;
  **nessuna vibrazione nativa**: la dà `vibraSuccesso` nel foglio, l'aptica passa dai sei verbi di `aptica.js`). Android:
  `LettoreQRPlugin.java` con **Google Code Scanner** via Play services, **nessun permesso CAMERA**,
  versione in `variables.gradle`. Errore Android diverso da «permesso» → `non_disponibile` (la spec ne
  prevedeva due soli). Un emulatore senza Google Play non ha lo scanner. Nel manifest, dentro
  `<application>`, il meta-data `com.google.mlkit.vision.DEPENDENCIES` = `barcode_ui`: Play scarica il
  modulo dello scanner all'installazione, così il primo «Inquadra il QR» non fallisce mentre arriva (la
  lettura del testo ha il modello dentro l'app e non ne ha bisogno).
- 🔴 **Il QR letto con la fotocamera di SISTEMA.** Il telefono apre FLEOFIT con `fleofit://tv/<codice>`,
  che arriva a `DeeplinkHandler` (`App.jsx`): senza token lo prendeva per un login fallito e mandava a
  `/login` con un errore falso, chiudendo un timer in corso — la stessa trappola del link della Live
  Activity. Rimedio uguale: `eLinkDellaTV` (in `src/lib/linkTimer.js`, accanto a `eLinkDelTimer`, perché
  quel file è già nel chunk d'ingresso e `codiceTV.js` resta fuori da `index`) fa uscire subito
  qualunque `fleofit://tv…`. Dal 02/11/2026 il link **non si limita più a portare l'app davanti**: va a
  `/collega-tv/<codice>` (`rottaDaLinkTV`). 🔴 **Ma se il telefono è su una scheda workout NON la lascia**:
  `rottaDaLinkTV` dà la stessa scheda, con la sua query (`athlete_id` compreso), più `tv=<codice>&chiedi=1`,
  e `DeeplinkHandler` naviga con `replace`. `SchedaWorkout` ha per chiave il solo id: niente rimontaggio,
  il timer in corso resta dov'è. (Fino al giro finale del 02/11 andava a `/collega-tv/…?aperto=<id>`:
  smontava la scheda e **azzerava un timer in corso**.) Nativo: niente da aggiungere, lo schema `fleofit` è già in `Info.plist` e nel filtro del
  manifest, e `SceneDelegate` passa ogni indirizzo a Capacitor.
- **Scegliere il workout da trasmettere (02/11/2026)**. Spec `docs/superpowers/specs/2026-11-02-tv-qr-scelta-workout-design.md`,
  piano `docs/superpowers/plans/2026-11-02-tv-qr-scelta-workout.md`; **come tornare indietro**:
  `docs/superpowers/plans/2026-11-02-tv-qr-scelta-workout-ritorno.md`.
  - La pagina `CollegaTV` (`/collega-tv/:codice`, privata) decide con `sceltaTV` (`src/lib/sceltaTV.js`, pura).
    **Atleta**: con un solo workout oggi lo propone («Vuoi aprire questo?» «Sì» / «No, un altro»); con più
    workout oggi, o dopo «No, un altro» (`forzaLista`), la lista di oggi e degli ultimi 7 giorni; nessun
    workout oggi: il messaggio «Oggi non hai workout assegnati» e gli ultimi 7 giorni.
    Con `?altro=1` (il «No, un altro» della scheda) si parte già dalla lista.
    **Staff**: un foglio corto con i recenti e «Cerca nell'archivio»; la lista esclude ciò che esclude
    l'archivio del coach, con lo stesso predicato `fuoriDallArchivioCoach` (`src/lib/categorie.js`: Event,
    Custom, autonomi).
  - **Il QR inquadrato con una scheda aperta** (`?tv=<codice>&chiedi=1`): la scheda toglie i due parametri
    (replace) e mostra `FoglioChiediTV` — «Vuoi mandare in TV questo?», il titolo (`separaCodice`), «Sì» e
    «No, un altro» — a `z-[250]`, **sopra il timer a tutto schermo** (`z-[200]`). «Sì» = lo stesso percorso
    del `?tv=` (`collegaDaLink`: `collegaTV` + `dopoCollegamentoTV`, o il foglio «Collega TV» con l'errore,
    anch'esso sopra il timer con `sopraIlTimer`); «No, un altro» → `/collega-tv/<codice>?altro=1`; la X chiude
    e basta. La guardia `tvDaLinkTentato` si libera quando `tv` sparisce, così lo stesso QR inquadrato una
    seconda volta richiede di nuovo.
  - 🔴 **Le scelte navigano con `replace`** (`scegli` e «Cerca nell'archivio» in `CollegaTV`, il tocco
    dell'archivio in modalità TV): «indietro» dalla scheda torna dov'era l'app prima del QR, non alla scelta.
  - La scelta porta a `/workout/:id?tv=<codice>`: la scheda **si collega da sola** con `dopoCollegamentoTV`,
    la stessa funzione del foglio «Trasmetti in TV» (timer aperto o portato a tutto schermo solo se guidato),
    poi toglie `tv` dall'indirizzo. Un `tv` che non sono quattro cifre si ignora.
  - **Codice scaduto o sbagliato**: niente pagina bianca, il foglio con il messaggio «Codice TV non trovato o scaduto.».
  - **Archivio con `?tv=`** (`/archive?tv=1234`): una striscia in testata dice che si sta scegliendo per la TV
    (X con `aria-label="Esci dalla scelta per la TV"`, non «Chiudi»: non è una modale) e ogni riga apre
    `/workout/:id?tv=`. Funziona anche per l'atleta (con `athlete_id`).
  - ⚠️ `codiceTV` ora è anche in `index` (via `linkTimer`): pochi byte. `index` è salito a ~605,6 KB (2,0 KB
    nel Task 3 sono di altre sessioni in `App.jsx`, non della pagina); `CollegaTV` è un chunk suo di ~7,4 KB,
    `WorkoutDetail` ~107,7 KB. I testi nuovi non sono in `index` (verificato con grep).
  - **Testi scritti oltre la spec** (da far leggere al committente): «Trasmetti in TV» come titolo del foglio,
    sottotitolo «TV <codice>»; sezioni «Oggi» e «Ultimi 7 giorni»; «Nessun workout negli ultimi 7 giorni.»;
    «Non riesco a leggere i workout. Controlla la connessione.»; «Caricamento…».
  - Piccoli difetti noti, non chiusi: staff `.limit(100)` prima del filtro
    degli autonomi; chiavi doppie se lo stesso workout è assegnato due volte; `athlete_id` dall'indirizzo senza
    controllo (lo protegge la RLS); la guardia `tvDaLinkTentato` contro StrictMode non è coperta da un test
    (è difesa: l'effetto toglie `tv` dall'indirizzo).  
  - ⚠️ **NON provato su un telefono**: (1) **avvio a freddo con l'app chiusa**: se il link non arriva alla
    pagina, la riserva è `App.getLaunchUrl()`; (2) app **in background** che riceve il link; (3) link
    inquadrato mentre si è **su una pagina workout** (`chiedi=1`), **con il timer in corso**: il timer non
    deve azzerarsi.
  ⚠️ **Le app 1.2.2 già sugli Store NON hanno il rimedio**: lì inquadrare il QR della TV con la fotocamera
  di sistema manda a `/login`. Pubblicare `/tv` con il QR (`app:main`) prima che la 1.2.3 sia diffusa
  espone questo difetto a chi usa la fotocamera: **decisione del committente** su quando fare `app:main`.
- **Testi scritti dall'implementatore oltre la spec** (in `FoglioCollegaTV`, da far leggere al
  committente): sottotitolo con `fleofit.vercel.app/tv`; «Si collega da solo alla quarta cifra.»; il
  testo del permesso negato con «Apri Impostazioni»; «La fotocamera non si è aperta: scrivi il codice che
  vedi sulla TV.»; l'errore generico «Collegamento non riuscito. Riprova.» (prima era `error.message`
  grezzo). Tolto «Fire Stick o Smart TV».
- **Il QR sulla TV, leggibile da lontano**: generato **senza margine** a 400 px (il link è sempre un QR da
  25 moduli, quindi 16 px a modulo) e mostrato a 200 px, il doppio esatto, con `[image-rendering:pixelated]`;
  sta in una **carta bianca `p-8`** (32 px = 4 moduli di zona di rispetto) con il raggio di 24 px **sulla
  carta**, mai sull'immagine — sull'immagine, con un solo modulo di margine, il raggio tagliava gli angoli
  vicino ai riquadri di posizione. Test in `TVDashboardQR.test.jsx`.
- Verifica: `npm test` 2704 verdi; build ok; in ambiente di prova (`npm run demo`) il QR stava a 220 px sotto
  le cifre (prima della carta bianca del giro finale) e il foglio sul web apre il codice (9999 → «Codice TV non trovato o scaduto.»).
  `xcodebuild` per iOS generico senza firma: BUILD SUCCEEDED (lo Swift compila).
- ⚠️ **NON provato**: la fotocamera su un telefono vero (iPhone e Android: `npm run ios` / `npm run android`)
  e `./gradlew assembleDebug` (nessun JDK/SDK sul Mac: da fare sul PC, `android.md` §A.1; gli import
  `com.google.mlkit.vision.codescanner.*` sono da confermare in build).
- Piccoli difetti noti, non chiusi: ogni errore di lettura (anche offline) dice «Codice TV non trovato o
  scaduto.»; iOS senza fotocamera mostra uno schermo nero con solo Annulla. (Chiusi nel giro finale del
  30/10: meta-data `barcode_ui`, foglio chiuso durante il collegamento, QR sfocato e senza margine, link
  della fotocamera di sistema, timer aperto su workout senza timer guidato, vibrazione nativa doppia.)

## 9-tv-anonima. «Workout non trovato» sulla TV aperta in un browser con un account (15/12/2026)
- La TV (`TVDashboard.jsx`) usava il client `supabase`, cioè quello con la sessione del browser. Aperta in un browser
  dove qualcuno aveva fatto l'accesso, leggeva il workout con **quell'account**: la RLS non le dava una prova condotta
  o la scheda di un altro, e la TV diceva «Workout non trovato». Senza account funzionava (policy «workouts lettura TV»
  per `anon`, `multi_coach_2026-10-15.sql`).
- 🔴 Ora la TV legge **solo** con `clientTV()` di `src/supabaseClient.js`: senza sessione, creato al primo uso, uno
  per pagina (come `clientVerifica`). In `TVDashboard.jsx` passa da `db()`; mai `supabase`. Lo controlla
  `TVDashboardSessione.test.jsx`, che rompe il client con la sessione se la TV lo tocca. Nella demo `clientTV()` è il
  finto Supabase di sempre (lì il difetto non si vede: non ci sono regole di accesso).

## 9-tv-privata. La TV legge solo il suo workout, con un segreto (20/12/2026)

✅ **Applicata il 20/12/2026** (tempo 1), dopo `app:main`: `tools/verifica-push-tv.sql` passata nella parte TV, TV provata dal telefono dal committente. Il tempo 2 resta in attesa.
- **Perché** (controllo privacy del 19–20/12): `tv_sessions` era leggibile da chiunque, anche senza account, e
  «workouts lettura TV» dava a chi non ha account ogni workout presente in una sessione. Chi conosceva l'id di un
  workout (link, QR, notifiche) lo metteva in una sessione e lo leggeva intero, note del coach comprese. La TV
  riceveva anche `athlete_id`, `creato_da`, `centro_id` del workout (`select('*')`), che non mostra.
- **Come**: `src/lib/sessioneTV.js`. La TV crea un **segreto** (32 caratteri esadecimali) e lo tiene con il codice
  in `pushfit_tv_codice` (`leggiSegretoTV` di `codiceTVSalvato.js`, stesse 6 ore del codice). Apre con `tv_apri`
  (un codice di un'altra TV accesa risponde «occupata»: ne prova un altro, fino a cinque), chiede cosa c'è in onda
  con `tv_stato` ogni `OGNI_MS_STATO_TV` (2,5 s) e subito quando arriva un `timer_state` a TV vuota, chiude con
  `tv_chiudi`. Niente più `postgres_changes` su `tv_sessions`: il canale `tv_<codice>` porta solo il timer.
  `tv_stato` dà solo `id, title, sections, coach_notes`; anche il percorso di prima ora legge solo quelli
  (`COLONNE_WORKOUT_TV`).
- **Telefono**: `collegaTV`/`handleDisconnectTV` di `WorkoutDetail.jsx` passano da `collegaSessioneTV`/
  `scollegaSessioneTV`. `tv_collega` rifiuta (42501) un workout che chi chiama non può leggere: il foglio dice
  «Con questo account non puoi mandare questo workout in TV.». `athlete_id` non si scrive più (la TV non lo usa).
- **Ripiego**: senza le funzioni (migrazione non applicata, demo, test) tutto torna al percorso di prima. Per
  questo l'**ordine** è obbligatorio: prima `app:main`, poi la migrazione. Al contrario la TV del sito vecchio
  resterebbe ferma sul codice.
- **App già sugli Store**: aggiornano `tv_sessions` direttamente con l'account; le tiene in piedi il tempo 1, e il
  trigger `tv_sessions_controllo` rifiuta un workout che non possono leggere. Il tempo 2 toglie anche quello.
- Test: `sessioneTV.test.js`, `TVDashboardPrivata.test.jsx` (la TV non tocca nessuna tabella; visto fallire
  rimettendo il tempo reale sulla tabella), `codiceTVSalvato.test.js`, `WorkoutDetailTV.test.jsx`.
  Verifica nel database: `tools/verifica-push-tv.sql`. **Non provato su una TV vera.**

## 9-tv-riapertura. La TV risultava collegata alla riapertura dell'app (04/11/2026)
Segnalato dal committente: chiusa e riaperta l'app, la scheda diceva ancora «Scollega TV».
Causa: il codice stava in localStorage (`fleofit_tv_code`) e la scheda lo rileggeva alla
riapertura senza alcun controllo, e su **qualunque** workout, non solo su quello mandato in
TV. Ora vive solo in memoria, come le persone (`tvCollegata`/`ricordaTV`/`dimenticaTV` di
`src/lib/codiceTV.js`), legato al workout: chiusa l'app la scheda riparte scollegata. La
vecchia chiave si cancella all'apertura della scheda. Test in `WorkoutDetailTV.test.jsx`
(«alla riapertura»), visti fallire sul codice di prima.
Non provato sul telefono.
- **Stesso giorno, lato TV**: lo smontaggio di `TVDashboard` cancellava la sessione con il
  `code` dello state, che dentro l'effetto restava `null`: la riga di `tv_sessions` non si
  cancellava mai. Ora l'effetto tiene il codice in una variabile sua; se la TV si chiude
  mentre la riga si sta scrivendo, la riga si toglie appena scritta e il canale non si apre
  (`TVDashboardSessione.test.jsx`, visto fallire prima).
  ⚠️ Lo smontaggio parte solo uscendo da `/tv` dentro l'app: **chiudere la scheda o spegnere
  il browser della TV non lo fa partire**, e lì la riga resta. Arriva con `app:main`.

## Ricerca nel foglio «Assegna Workout» (06/11/2026)

Richiesta del committente: nel foglio «Assegna Workout» una barra di ricerca che filtra
gli atleti mentre si scrive. Riusa `CampoRicerca` (`ArchivioUI.jsx`) e `filtraPerNome`
(`rigaAtleta.js`), gli stessi della pagina Atleti: le parole si cercano una per una,
quindi «bianchi sara» trova Sara Bianchi.
- Il filtro cambia solo ciò che si vede: un atleta già scelto resta scelto anche se
  esce dal filtro («Procedi (n)» lo conta).
- «Seleziona tutti» / «Deseleziona tutti» agiscono **sui soli visibili**.
- La ricerca si svuota a ogni apertura del foglio (`apriAssegna`).
- `CampoRicerca` ora porta la classe `campo-ricerca`, che in `index.css` nasconde la X
  nativa di WebKit: se ne vedevano due. ⚠️ Gli altri `type="search"` (gare, Gym, nuovo
  evento) la tengono: non hanno una X loro.
- Test: `WorkoutDetailScheda.test.jsx`, «il foglio «Assegna Workout»» (visti fallire
  togliendo il filtro).

## Template PDF del coach (11/11/2026)

Richiesta del committente: il PDF della scheda («Esporta PDF») non deve più dire «Coach
Federico Leo» a tutti; ogni coach mette **il suo nome** in testa e **note aggiuntive sue**,
uguali in tutti i suoi PDF. Nient'altro si personalizza (né logo, né colori, né sezioni):
lo ha deciso lui. Spec e piano: `docs/superpowers/specs/2026-11-11-template-pdf-design.md`,
`docs/superpowers/plans/2026-11-11-template-pdf.md`.

- **Dati**: tabella `pdf_coach` (undicesima eccezione allo schema, `supabase/schema/pdf_coach_2026-11-11.sql`,
  da applicare a mano). La migrazione semina una riga per ogni membro dello staff col nome
  della sua riga `athletes`: il giorno dopo il PDF di Federico dice ancora il suo nome.
- **Di chi è il template**: del coach che ha **creato** il workout (`workouts.creato_da`),
  chiunque esporti; se quella riga non si legge (un admin che scrive per l'atleta di un altro
  coach: la RLS non la fa leggere all'atleta) o `creato_da` è vuoto, quella di **chi esporta**.
  Senza nessuna: solo «FLEOFIT», nessuna nota. 🔴 Mai un nome scritto nel codice.
- **Tutto passa da `src/lib/templatePdf.js`**: `leggiTemplatePdf` non lancia mai (tabella
  assente, errore, rete giù = niente template: il PDF si esporta sempre), `salvaTemplatePdf`
  traduce la tabella assente in «Funzione non ancora attiva…», `scriviNoteAggiuntive` disegna
  il riquadro e va a una pagina nuova (scura) se finirebbe oltre il glossario a y 240.
- **Si legge all'esportazione**, dentro `buildPDFDoc`, mai all'apertura della scheda: chi non
  esporta non paga una richiesta. `buildPDFDoc` ha tre chiamanti (Esporta PDF e le due
  condivisioni): tutti prendono il template.
- **Impostazioni → Solo coach → «PDF delle schede»** (`FoglioPdf.jsx`, sola presentazione):
  modale centrata come «Salva come modello», non un bottom sheet. Il «Salva» usa
  `BOTTONE_BRAND` e non `CtaPrimaria`, che sta nel chunk condiviso `CreaWorkoutUI`.
- `templatePdf.js` finisce in un chunk condiviso fra scheda e Impostazioni, **non** in `index`
  (misurato: index 627,90 → 627,93 KB; lo sforamento dei 620 c'era già prima).
- Test: `templatePdf.test.js`, `WorkoutDetailPdf.test.jsx` (jsPDF finto che si segna i testi;
  l'emoji dell'intensità non c'è più dal 22/12/2026), `FoglioPdf.test.jsx`
  e due casi in `Impostazioni.test.jsx`. Tutti visti fallire rompendo il codice.
- **Correzioni della revisione finale** (11/11/2026, ognuna con un test visto fallire):
  le note si spezzano a 10 pt (prima con la dimensione lasciata dal corpo, e uscivano dal
  margine) e si troncano a 41 righe con «…» (600 caratteri di a-capo finivano sopra il
  glossario anche sulla pagina nuova); 🔴 le Impostazioni leggono con `leggiMioTemplatePdf`,
  che distingue «nessuna riga» da «lettura fallita», e con la lettura fallita il foglio **non
  si apre** (vuoto, salvare il solo nome cancellava le note); l'errore RLS `42501` (l'account
  demo) diventa un messaggio in italiano; la policy di lettura fa leggere all'atleta anche il
  template di chi gli ha scritto un workout, se no un workout scritto da un admin per
  l'atleta di un altro coach usciva senza nome.

## Il coach sul proprio allenamento (18/11/2026)

Con `athlete_id` = sé stesso (`isOwnProfile`) il coach ha quello che ha l'atleta: scarpe del
completamento, risultato della sfida del team nel foglio RPE, il link «Com'è andata?» (`?rpe=1`) che
aspetta i dati Garmin. Prima questi tre volevano `role === 'athlete'`. **Restano solo per l'atleta**
gli avvisi al coach (`coach_notification` di completato e nota, `avvisaCoachSpostamento`): arriverebbero
a sé stesso. Test: `WorkoutDetailGarmin.test.jsx` (il link per il coach) e
`WorkoutDetailNotaCompletamento.test.jsx` (nessun `send-reminders` quando il coach chiude il suo).

## «Assegnato a»: cinque righe e «Vedi tutti gli atleti» (25/11 → 26/11/2026)

Richiesta del committente: con molti atleti l'elenco «Assegnato a» (solo coach) era lungo quanto la
scheda. Prima versione (25/11): oltre sei righe l'elenco scorreva dentro la sua card, con la ricerca
sopra. **Il 26/11 il committente l'ha cambiata**: anche così era uno scorrimento senza fine. Ora:
- fino a `MAX_RIGHE_ASSEGNAZIONI` (6, in `WorkoutDetailUI.jsx`) si vedono tutti, senza tasto né ricerca;
- oltre, la scheda mostra le prime `RIGHE_ASSEGNAZIONI_ANTEPRIMA` (5: un tasto che svela una riga sola
  non vale il tocco) e sotto `BottoneTuttiAssegnati`, «Vedi tutti gli atleti (N)»;
- il tasto apre `components/FoglioAssegnati.jsx`, foglio dal basso alto 85dvh con l'elenco intero che
  scorre e `CampoRicerca` («Cerca fra gli assegnati», regole di `filtraPerNome` via
  `filtraAssegnazioniPerNome` di `src/lib/rigaAtleta.js`; senza risultati «Nessun atleta con questo nome.»).
  Le righe le disegna la pagina (`rigaAssegnazione`, passata come `rigaDi`): identiche, cestino compreso.
  Toccarne una chiude il foglio e apre quell'atleta (`replace`, come in scheda).
- l'atleta aperto (`athlete_id`) resta sempre fra le righe visibili: se è oltre le prime cinque prende
  il posto della quinta.
- ⚠️ Il foglio sta a `z-[140]`, sotto il `CustomConfirm` (150): il cestino di una riga chiede conferma
  sopra il foglio.
Test: `WorkoutDetailAssegnati.test.jsx` (verificati rompendo il codice), `rigaAtleta.test.js`.

## Corsa: «Outdoor | Tapis roulant» (26/11/2026)
Spec `docs/superpowers/specs/2026-11-26-tapis-roulant-design.md`, piano `docs/superpowers/plans/2026-11-26-tapis-roulant.md`.
Il coach scrive la corsa in min/km come sempre; nella scheda di una Corsa l'atleta (e il coach)
passa a «Tapis roulant» e vede i km/h da impostare (`stepsTapis` di `src/lib/tapisRoulant.js`,
interruttore `components/InterruttoreTapis.jsx`). `km/h = 60 / min al km`, arrotondata a 0,1 con
la virgola; intervallo dal più lento al più veloce, `10,9 – 12,0 km/h`.
- Si convertono **solo** `m:ss /km` e `m:ss - m:ss /km` (anche con `–` o senza spazi): zone,
  «Libero», «Gara», testi misti restano come sono.
- L'interruttore c'è solo se almeno un ritmo si converte (`haRitmiConvertibili`); parte sempre da
  Outdoor, nessun ricordo.
- Solo lo stato della pagina: `sections` non cambia, niente database.
- **Non** lo seguono: il timer guidato (per la Corsa non esiste, `haTimerGuidato`), la **TV** (legge
  il workout dal database: servirebbe cambiare il protocollo), PDF, story e testo condiviso (la
  versione del coach).
- Dal Garmin: un'attività `TREADMILL_RUNNING` abbinata mostra «Su tapis roulant» nella card «Da
  Garmin» (`suTapisRoulant` di `attivitaGarmin.js`), per atleta e coach.
Test: `tapisRoulant.test.js`, `WorkoutDetailTapis.test.jsx`, `WorkoutDetailGarmin.test.jsx`.

## 9-tv-passa-workout. Un altro workout sulla TV già collegata (01/12/2026)
Richiesta del committente: collegato il telefono alla TV con un workout, aprendo un altro workout
si deve poterlo mandare sulla stessa TV **senza ricaricare la TV, riinquadrare il QR o riscrivere il codice**.
- `tvRicordata()` di `src/lib/codiceTV.js`: il codice dell'ultima TV collegata, su **qualunque** workout
  (sempre e solo in memoria, come in 9-tv-riapertura: chiusa l'app si riparte da zero).
- Sulla scheda di un altro workout il bottone «TV» non apre più il foglio del codice ma `FoglioChiediTV`
  («Vuoi mandare in TV questo?», sottotitolo «Il telefono è collegato alla TV <codice>.»): «Sì» →
  `collegaDaLink` (stessa strada del QR: aggiorna `tv_sessions`, apre il telecomando se c'è il timer
  guidato); «Un'altra TV» → il foglio del codice di sempre. La scheda di prima perde «Scollega TV»
  (la TV ricordata è una sola).
- Se la TV ricordata non esiste più («Codice TV non trovato o scaduto.») `collegaTV` la dimentica, e si
  apre il foglio del codice con l'errore.
- Testi scritti dall'implementatore, da far leggere al committente: il sottotitolo e «Un'altra TV».
- Test in `WorkoutDetailTV.test.jsx` («passare un altro workout alla TV già collegata»), visti fallire
  togliendo il ramo. ✅ **Provato dal committente sul telefono con una TV vera il 01/12/2026: funziona.**
  ⚠️ La prima prova era fallita solo perché l'app sul telefono era una copia vecchia (`npm run ios` non
  rifatto): pubblicare il sito non aggiorna l'app installata.
- Limite noto: la TV ricordata vive in memoria, quindi una pagina ricaricata o l'app chiusa la dimenticano
  e si torna a QR o codice.

## 9-tv-piu. Più TV sullo stesso workout, in sincronia (21/12/2026)
Richiesta del committente: lo stesso allenamento su più TV (un box con più schermi), col timer insieme.
Proposta: `docs/superpowers/specs/2026-12-21-piu-tv-in-sincronia.md`.
- **Il telefono fa da regista, le TV non cambiano**: `codiceTV.js` tiene un ELENCO (`tvCollegate`,
  `tvRicordate`, `aggiungiTV`, `togliTV`, massimo `MAX_TV` = 4; `tvCollegata`/`tvRicordata` = la prima).
  `WorkoutTimer` apre un canale `tv_<codice>` per TV (mappa `tvCanali`) e manda lo stesso `timer_state` a
  tutte. Aggiungere o togliere una TV non chiude e riapre le altre (sulla TV si vedrebbe un salto): solo
  la tolta riceve `timer_close`. Una TV che arriva o chiede (`tv_pronta`) riceve l'ultimo stato SOLO lei:
  rimandarlo a tutte le riporterebbe indietro fino a un secondo.
- **Quanto vanno d'accordo**: ogni TV conta da sé dal momento in cui riceve (`statoTV`), e tutte ricevono
  lo stesso messaggio ogni secondo: lo scarto è la differenza di ritardo di rete, di solito sotto i tre
  decimi, e non si accumula. Al cambio di passo i beep possono fare un'eco leggera. Se disturba: ora
  assoluta + scarto dall'orologio del server, che però vuole una migrazione (spec, «sincronia più stretta»).
- **Interfaccia**: il bottone «TV» collegato apre `FoglioTVCollegate` (elenco, «Scollega» per TV, «Aggiungi
  un'altra TV»), al posto della conferma «Scollegare la TV?». Con l'ultima scollegata il telecomando si
  chiude, come prima. Nel timer la pillola con una TV dice ancora «TV 1234 · Ricollega» (Ricollega
  SOSTITUISCE: `sostituisciTV`); con più TV «2 TV · Gestisci» apre l'elenco. Un codice scritto o un QR
  su un workout che ha già TV si AGGIUNGE. «Vuoi mandare in TV questo?» manda il workout a tutte le TV
  ricordate (`collegaDaLink` accetta un elenco); una che non risponde resta fuori, con un avviso.
- **Challenge**: `useCanaleTV` accetta anche un elenco; `telecomandoFine` dà `codici`.
- **Database**: niente. Una riga di `tv_sessions` per TV, `tv_collega` una volta per codice.
- ⚠️ **Nell'ambiente di prova due TV non si provano**: le schede condividono `pushfit_demo_db` e
  `pushfit_tv_codice`, e la seconda TV cancella la prima. Si prova con due TV (o due browser) veri.
- Test: `WorkoutDetailTV.test.jsx` («più TV sullo stesso workout», un canale finto per nome),
  `codiceTV.test.js`; visti fallire rompendo invio a tutte, aggiunta, canali tenuti, passaggio a tutte.
  **Non provato su TV vere.** Testi scritti dall'implementatore, da far leggere al committente: il
  sottotitolo del foglio, «Gestisci», l'avviso della TV che non risponde.

**Correzione dello stesso giorno (segnalata dal committente).** Con una TV sola la pillola del
timer diceva «TV 4202 · Ricollega» e sostituiva la TV: a timer aperto non c'era modo di
aggiungerne una seconda. Ora la pillola dice sempre «Gestisci» e apre l'elenco; con una TV
sola l'elenco ha anche «La TV mostra un codice nuovo? Ricollegala», che fa il vecchio
Ricollega (sostituisce). Test: «con una TV la pillola apre l'elenco…», visto fallire.

**Il codice sulla TV (21/12/2026, richiesta del committente).** Con più TV, per sapere quale
scollegare, ogni TV mostra il suo codice in alto a destra, accanto all'audio («TV 4202»,
`CodiceTV` di `TVDashboardUI.jsx`): sulla locandina, durante il timer e sulla challenge.
Stesso giorno: la coda delle lettere (g, p, q) del compito grande del timer era tagliata da
`truncate` con interlinea 1.05; ora `pb-[.18em] -mb-[.18em]` (e lo stesso sul titolo della locandina).

## 9-tv-carosello. La TV nuova: locandina, carosello e pausa (26/11/2026)
Richiesta del committente: sulla sua TV 4K la TV di prima veniva piccola, e voleva «la sensazione
della lavagna del box» senza confusione. Scelta la **proposta D** fra i prototipi di
`tools/design-tv/` (le altre, scartate, restano lì; storia anche in memoria `tv-redesign`).
Ritorno alla TV di prima: `docs/superpowers/plans/2026-11-26-tv-redesign-ritorno.md`.
- **Due momenti.** Workout caricato ma timer non ancora partito → **locandina** (`LocandinaTV`).
  Dal secondo giro del 26/11 è **come la TV di prima**: PUSHFIT in alto a sinistra, accanto
  categoria, intensità, durata, numero di blocchi e titolo; sotto le note del coach; poi la
  **griglia dei blocchi in ordine** (`BloccoLocandina`, `colonneLocandina`: fino a 4 in una riga,
  poi due righe), ogni esercizio **numerato su una riga sua**, nome e specifiche accanto, la pausa
  come cerchio verde fra due carte. In fondo «Avvia il timer dal telefono». Custom ed Evento: le note.
  🔴 La prima versione (logo a sinistra, workout «in fila» a destra separato da pallini) è stata
  **scartata dal committente**: su uno schermo piccolo non si capiva l'ordine degli esercizi.
  **Profondità** (richiesta del 26/11: «poca profondità, sembrano AI slop»): la carta è sollevata
  (`CARTA_LOCANDINA`: luce sullo spigolo in alto, ombra di contatto e ombra lunga), gli esercizi
  stanno in un **pozzetto incassato** (`POZZETTO`), il numero del blocco è grande e sottile come nel
  carosello; un blocco senza esercizi mette la sua durata nel pozzetto. Il carosello non cambia.
  🔴 Niente `break-words` nelle carte: spezzava «WarmUp» in «WarmU/p» e nascondeva il trabocco a
  `useAdattaTesto`, che così non rimpiccioliva.
  Timer partito → **carosello** (`InCorsoTV`): logo grande in alto (richiesta del committente),
  timer, e il blocco in corso al centro con i vicini rimpiccioliti ai lati.
- 🔴 **«Partito» non è «timer aperto»**: collegando la TV il telefono apre il timer in pausa sulla
  preparazione, e la locandina sparirebbe subito. Partito = `isRunning`, o `currentIdx > 0`, o il
  tempo è già sceso (`avviato` in `TVDashboard.jsx`).
- **Pesi leggeri** (500–700) e aria: le versioni in grassetto («lavagne») sono state scartate perché
  caotiche. Linguetta «4x» sui blocchi a più giri, «2/4» coi pallini sul blocco in corso (`giriTV`,
  `giroInCorso`: il giro si legge dall'id solo in ON/OFF, Interval e For Time vecchi).
- **Riposo e «Poi»** (richiesta del 26/11): nell'OFF la carta diventa verde, chip «Riposo», cifre
  verdi, e il prossimo esercizio ha l'etichetta gialla **«Poi»** col contorno tratteggiato; gli
  altri si abbassano. Prima del via la prima riga è «Poi» e la carta dice «Si parte da qui». Con più
  persone niente «Poi»: le pillole coi nomi, tratteggiate quando dicono dove si andrà, **anche nella
  preparazione e nella pausa** (stessa regola di 9-tv-persone, ora in `statoCarosello`).
- **La pausa** dopo il Cash In e prima del Cash Out (`pausePrima` di `timerSequence.js`; mai davanti
  a un Rest, una sola fra Cash In e Cash Out): uno step `pausa-<blocco>` a **cronometro**, tema
  `rest`, che finisce **solo con Avanti sul telefono** (decisione del committente). Sulla TV ha la
  sua carta: il blocco che viene, chi parte da dove, o l'invito ad aggiungere le persone dal
  telefono. Se dopo un ON/OFF c'è una pausa, il suo ultimo OFF non si fa (come col Rest).
  ⚠️ **Arriva anche nelle app sugli Store**: cambia la sequenza del timer sul telefono.
- 🔴 **Telefoni vecchi**: il telefono nuovo manda `pause: true` nel `timer_state`, e solo allora la
  TV costruisce la sequenza con le pause (`buildTimerSequence(workout, { pause })`). Un'app vecchia
  non le ha: con indici diversi `statoTV` non saprebbe più andare avanti da sola, e il carosello
  mostrerebbe carte di pausa che il telefono non attraversa.
- **5 secondi di preparazione dopo la pausa** (02/12/2026, richiesta del committente): premuto
  Avanti sulla pausa non si parte di colpo. Step `via-<blocco>`, tipo `prep`, durata
  `PREPARAZIONE_DOPO_PAUSA` (5), con un **beep corto a ogni secondo** e il lungo sullo zero —
  la regola è `beepCorto` di `avanzaTimer.js`, la stessa per telefono e TV (la preparazione
  iniziale resta coi beep solo sugli ultimi tre). Sulla TV sta già sulla carta del blocco che viene,
  con «Si parte da qui» (`doveSiamo` → `{ tipo: 'via' }`). Stesso giro delle pause: il telefono
  manda `via: true` e solo allora la TV li mette nella sequenza.
- **Il testo si adatta** (`src/useAdattaTesto.js`): ricerca binaria sulla `font-size` dei nodi con
  `data-adatta` (`griglia` per la locandina, `carta` per il carosello). 🔴 Le righe di una carta stanno in fondo con `mt-auto` e **non**
  `justify-end`: con justify-end ciò che non ci sta esce dall'alto, `scrollHeight` non lo vede, e il
  primo esercizio spariva (successo nella carta di pausa). E niente margini negativi sulle righe:
  facevano traboccare la larghezza e il testo finiva al minimo.
- **«Workout sulla TV»** (telecomando del telefono, 26/11/2026): a timer partito riporta sulla TV
  la locandina, **senza fermare il timer**. Il telefono manda `mostraWorkout` nel `timer_state`
  (stato `workoutSullaTV` in `WorkoutDetail.jsx`); la TV mostra la locandina con il blocco in corso
  cerchiato di giallo e «Adesso» (solo Hyrox: una carta per blocco nello stesso ordine) e nel piede
  fase e tempo che scorre. «Torna al timer sulla TV» riporta il carosello. Un telefono vecchio non
  lo manda: la TV resta com'era.
- **«Indietro» come un lettore musicale** (`tornaIndietro` di `src/lib/avanzaTimer.js`): se il passo
  è avviato da almeno 3 secondi lo ricomincia, altrimenti torna al passo prima; sul primo passo è
  spento solo a tempo pieno. Ricominciare non cambia indice: il timer si riancora con il contatore
  `riavvio`, nelle dipendenze dell'effetto del tick. ⚠️ Vale per **ogni** timer, anche senza TV, e
  arriva sugli Store con la prossima versione.
- **Tolto il bottone per ruotare** lo schermo (richiesta del committente: la verticale avrà un
  disegno suo, BACKLOG). Locandina e carosello sono su 1920×1080 esatti; lo schermo del codice
  resta ad altezza libera e si rimpicciolisce con la scala, come prima.
- Logica in `src/lib/schermoTV.js` (test `schermoTV.test.js`, visti fallire rompendo `pausePrima` e
  la regola della preparazione), presentazione in `TVDashboardUI.jsx` (`RigaCartaTV.test.jsx` al
  posto di `EsercizioTV.test.jsx`, stessi controlli sull'intensità con le persone). Timer, beep,
  audio e canale realtime di `TVDashboard.jsx` non sono cambiati.
- **Il passaggio locandina ↔ carosello** (01/12/2026, richiesta del committente: «un fade brutto,
  vorrei qualcosa di SaaS»). Era una dissolvenza incrociata di 800ms, e lo slide di 160px **non si
  muoveva**: `translate-x-*` di Tailwind 4 scrive la proprietà `translate`, la transizione elencava
  solo `transform`, e la pagina che usciva saltava al primo fotogramma. Ora (classi `.tv-pagina`,
  `.tv-pezzo`, `.tv-pezzo-luce` in `src/index.css`, variabili `--tv-*`): chi esce arretra (scala .97)
  e sfuma in 0,26s; chi entra arriva 0,14s dopo, coi pezzi che salgono di 36px in cascata (70ms
  l'uno), tutto finito in ~0,7s. Transizioni, non keyframe: «Workout sulla TV» premuto due volte
  riparte da dove si trova. Meno movimento = solo dissolvenza.
  🔴 **Dentro un nodo `data-adatta` si sfuma e basta**: un figlio spostato in giù allarga lo
  `scrollHeight`, e `useAdattaTesto` (che misura proprio al cambio) portava i blocchi della
  locandina a 14px. Per questo la griglia sale tutta insieme e i blocchi dentro solo sfumano.
  Misurato nell'ambiente di prova: nessun fotogramma perso, testo a 43,5px (griglia) e 39,7px (carta).
  **Non provato su una TV vera.**
- Provato nell'ambiente di prova (TV in una scheda, telefono nell'altra): locandina, preparazione,
  Cash In, pausa, ON/OFF al lavoro e nel riposo, persone, pausa prima del Cash Out, fine; locandina
  di corsa e Gym. **Non provato su una TV vera né sul telefono vero.**


## Il coach sposta la data dalla scheda (26/11/2026)
La data in testa è il comando («Cambia data»), più la voce nel menu ⋯ e il calendarietto in «Assegnato a». Tutto in `calendario.md` §9-sposta-coach.


## Toccare un atleta di «Assegnato a» apre il suo foglio (26/11/2026)
Richiesta del committente: dalla scheda workout, toccando un atleta, leggere la sua nota se l'ha
completato, ascoltare il vocale, o aprire la sua scheda atleta.
- `components/FoglioAtletaAssegnato.jsx`, con la **cornice del foglio dei feedback della Home**
  (`FoglioListaCoach`: `useBottomSheet`, gradiente, maniglia, X `aria-label="Chiudi"`); pannello a destra sul desktop.
- I dati li prepara `riscontroAssegnazione` di `src/lib/riscontroAtleta.js`: RPE con `rpeDichiarato`
  (mai un 5 di ripiego), gradimento, testo senza marcatori né righe della gara (`senzaRisultato`).
- Il vocale si **ascolta** soltanto (`CustomAudioPlayer` senza `onDelete`): si elimina dalla scheda sull'atleta.
- Il tocco di prima (cambiare la scheda su quell'atleta, `replace`) è diventato «Vedi il suo allenamento»,
  nascosto se la scheda mostra già lui. «Apri la scheda atleta» → `/athletes/:id`; anche la testata ci porta.
- z-[145]: si apre anche sopra `FoglioAssegnati` (140), sotto il `CustomConfirm` (150).
- Il foglio legge l'assegnazione da `assignments` per id: tolta col cestino, sparisce da solo.
- Test: `WorkoutDetailAssegnati.test.jsx`, `riscontroAtleta.test.js`. **Non provato sul telefono vero.**

## 9-tv-bottone. Il bottone TV della testata si capisce (01/12/2026)
Segnalato dal committente: «il tasto non si capisce bene». Era un `IconaStato`: un cerchio
grigio con la sola icona `MonitorUp` (si legge come «carica» o «condividi schermo»), e da collegato
diventava **rosso**, il colore dell'errore, con un tocco che scollegava subito, senza chiedere.
- Ora è `BottoneTV` di `WorkoutDetailUI.jsx`: una pillola **con la parola**. Spenta: icona `Cast` + «TV»
  (nome accessibile «Trasmetti in TV»). Collegata: la stessa icona e «TV», ma verdi (nome «TV collegata: scollega»).
  «In TV» e il puntino scartati dal committente: «brutto», meglio la stessa icona colorata.
- (Fino al 21/12/2026; poi apre l'elenco delle TV, 9-tv-piu.) Il tocco da collegata apre `CustomConfirm` «Scollegare la TV?» («La TV <codice> torna alla schermata
  iniziale.», bottone «Scollega»). Tolto l'alert «Scollegato» dopo: la pillola che torna «TV» basta.
- `IconaStato` è stato tolto: la TV era l'ultimo a usarlo (il cardio in testata non c'è più).
- Test: `WorkoutDetailTV.test.jsx` («il bottone TV della testata»), visto fallire togliendo la conferma.
  Provato nella demo nel browser, nei due stati, a 280, 320, 375, 768 (tablet) e 1280 (desktop, layout a due
  colonne): non va a capo (`whitespace-nowrap`, pensato per il testo ingrandito di Android) e non fa
  scorrere la pagina in orizzontale. **Non provato sul telefono.**

## 9-screenshot-storia. Lo screenshot apre la storia (05/12/2026)

Idea del committente guardando Strava: uno screenshot della scheda apre da solo il foglio
«Condividi come storia» (`FoglioStoria`, lo sticker che c'è già). **Nessuna grafica nuova** e
**nessun incolla-diretto su Instagram** (rifiutato dal committente): restano Salva e Condividi.
Vale per atleta e coach (scelta di Claude: il tasto della storia c'è per entrambi).
Spec e piano: `docs/superpowers/specs|plans/2026-12-05-screenshot-storia*`.

- Plugin dell'app `CatturaSchermo`, solo l'evento `screenshot`: `ios/App/App/CatturaSchermo.swift`
  (`userDidTakeScreenshotNotification`, arriva DOPO che lo screenshot è salvato) e
  `CatturaSchermoPlugin.java` (`ScreenCaptureCallback`, **solo Android 14+**, permesso normale
  `DETECT_SCREEN_CAPTURE`, registrato in resume/pause). Sul web niente.
- `src/lib/catturaSchermo.js`: `ascoltaScreenshot(cb)` → funzione per smettere (no-op senza plugin);
  `apriStoriaDaScreenshot` = scheda caricata, niente timer, nessun altro foglio aperto.
- In `WorkoutDetail` la lista dei fogli che bloccano è scritta a mano (`altroAperto`): **chi aggiunge
  un foglio o modale alla scheda lo aggiunge lì**, se no lo screenshot ci apre sopra la storia.
- ⚠️ Codice nativo: arriva solo con un aggiornamento sugli Store. iOS compilato sul simulatore;
  Android **non compilato** (sul Mac non c'è Java). **Non provato sul telefono.**

## 9-tv-intensita. L'intensità sulla TV si capisce (07/12/2026)

Segnalato al committente: sulla TV «7/10» da solo non diceva cosa fosse. Provate in localhost
(copia `../fleofit-app-prove-intensita`, voce `prove-intensita`) prima tre forme con la parola
«Sforzo» (parola colorata, barra a tacche, «Sforzo 7» con legenda): **scartate tutte, per la
parola «Sforzo»**. Poi tre termini: «RPE», «Zona Z1–Z5», «Intensità» spiegata. **Scelta:
«Intensità» spiegata.**
- In testa alla locandina: «Intensità **7 su 10** · quanto spingere».
- Accanto a ogni esercizio (locandina e carte del carosello): «Intensità **7**», il numero nel
  colore di `getIntensityColor`. Un solo componente, `IntensitaRiga` in `TVDashboardUI.jsx`,
  con `aria-label` «Intensità 7 su 10» (lo usa `RigaCartaTV.test.jsx`).
- 🔴 **Nella locandina l'intensità sta DENTRO il paragrafo di nome e specifiche**, non più
  incollata a destra: con un nome lungo («Burpees Broad Jump») in quattro colonne gli rubava
  spazio (segnalato dal committente). Ora va a capo sotto. Provato con quattro blocchi For Time
  e nomi lunghi, nella copia di prova. Nelle carte del carosello resta a destra (sono larghe 900px).
- ✅ **21/12/2026, committente: sempre «/10» e a destra.** Ovunque «Intensità **7/10**» (anche in
  testa alla locandina, al posto di «7 su 10»; l'`aria-label` resta «… su 10»). Nella locandina
  nome e intensità stanno in un `flex-wrap`: l'intensità va a destra (`ml-auto`) e, se il riquadro
  è stretto, **scende sulla riga sotto, sempre a destra**; il paragrafo del nome ha base `8em`.
  🔴 **Non una colonna fissa a destra** (provata e scartata lo stesso giorno): in quattro colonne
  rubava posto al nome («Sandbag Walking Lunges» su tre righe) e nella corsa «Recupero» finiva
  SOTTO l'intensità; senza `min-w-0` l'intensità usciva invece dal riquadro, nello spazio fra due
  colonne, dove `useAdattaTesto` non lo vede (misura solo il trabocco della griglia intera).
  Provato nell'ambiente di prova con una pagina temporanea (TV in un iframe a 1280×720, 1366×768,
  1920×1080, 3840×2160, 1024×768, 2560×1080; 2, 3, 4, 8, 10 blocchi For Time con nomi lunghi, una
  corsa con ripetute, e il carosello col timer partito). La risoluzione da sola non cambia niente:
  la TV disegna sempre su 1920×1080 e scala; contano numero di colonne e lunghezza dei nomi.
- ✅ **21/12/2026: una parola lunga non tocca più il bordo del riquadro.** «Riscaldamento» e
  «Defaticamento» (corsa, quattro colonne) uscivano dal margine interno: il riquadro intero restava
  nella sua larghezza, quindi `useAdattaTesto` non vedeva niente. Ora nella griglia la misura
  controlla anche ogni nodo `data-stretto` (la testata del blocco e la riga nome + intensità): se
  uno sborda, il testo si rimpicciolisce. Il titolo `h3` non ha più `min-w-0`. Test:
  `src/__tests__/adattaTesto.test.js` (visto fallire senza il controllo).
- ⚠️ La TV gira da `main`: arriva con `app:main`. Carosello col timer acceso **non provato**.

## «Creato da» (solo admin, 11/12/2026)

Sotto il titolo della scheda, solo con `role === 'admin'`, una riga «Creato da …» (`RigaAutore`,
`src/lib/autoreWorkout.js`): chi ha creato il workout (`workouts.creato_da`). Il nome si legge dalla
riga `athletes` dell'autore, se manca da `elenco_staff()` (nome, poi email). Il workout dell'admin stesso
dice «Creato da te»; senza `creato_da` (workout vecchi) o con le letture fallite non compare niente,
mai un nome inventato. Nessuna modifica al database. In «Anteprima come atleta» il ruolo non è admin: la riga sparisce.

## TV sui browser delle Smart TV (11/12/2026)
Su una TV LG (browser webOS) `/tv` si è aperta tutta rotta. Non è il font (l'app non ne
scarica: usa quelli di sistema): Tailwind 4 e Vite 8 scrivono per Chrome 111+, e un browser
vecchio scarta tutto ciò che sta dentro `@layer` (cioè ogni classe) o non legge il JS.
Il committente vuole che la TV funzioni su **qualunque** televisore, tutta e non ridotta.
Scelta: la TV moderna resta com'è; uno script ES5 in `index.html` carica, sui browser vecchi,
la stessa TV costruita da una seconda build per browser vecchi, **restando su `/tv`** (decisione
del committente: «io voglio che si veda sempre /tv»)
(`vite.config.tv-vecchia.ts`, CSS appiattito da `tools/cssVecchio.js`).
Una prima prova (abbassare `target` di tutta l'app) è stata scartata: +22 KB per tutti.
Progetto: `docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md`; piano:
`docs/superpowers/plans/2026-12-11-tv-browser-vecchi.md`.

**Com'è fatta** (11/12/2026):
- Il controllo: script ES5 in testa a `index.html` (`<!-- controllo-tv -->`), solo su `/tv`:
  senza `CSS.supports('color','color-mix(...)')` mette `window.__tvVecchia = true` (e `main.jsx`
  non monta l'app), legge `/tv-vecchia.html` con un XMLHttpRequest, ne prende i file dei polyfill
  e d'ingresso e li carica lì. **L'indirizzo non cambia mai.** `tvVecchia.jsx` toglie il CSS
  dell'app moderna (`/assets/index-*.css`). Test `controlloTv.test.js`.
- `tv-vecchia.html` → `src/tvVecchia.jsx` (monta `TVDashboard`, nient'altro) → build
  `vite.config.tv-vecchia.ts`, lanciata da `npm run build` dopo quella normale, nella stessa `dist`.
  Vercel: regola `/tv-vecchia` prima di `/(.*)`. Pesa ~1 MB, ma solo per chi la apre.
- 🔴 **Trappole trovate**: (1) plugin-legacy mette il CSS **dentro il JS**: un plugin di fine
  build non lo vede, va appiattito come plugin PostCSS (`postcssVecchio`). (2) Togliendo
  `@property` spariscono i valori iniziali delle `--tw-*` (bordi, gradienti, ombre persi anche
  su Chrome moderno): diventano una regola `*,:before,:after` in testa. (3) Con Vite 8 il file
  dei polyfill esce con `=>` (aiutante di rolldown): prima di Chrome 45 si ferma alla prima riga.
  `tools/es5.js` lo ritraduce e **ferma la build** se resta qualcosa di non ES5.
  (4) Supabase usa `AbortController`, `TextEncoder`/`TextDecoder`: core-js non li porta, li
  aggiunge `src/lib/ripieghiTvVecchia.js`.
- Per Chrome < 49 (niente `var()`) ogni dichiarazione con `--tw-*` ha davanti una copia coi
  valori già calcolati; i browser più nuovi usano l'originale.
- ⚠️ **Mai provata su un browser vecchio vero**: Chromium 53 e 39 dell'archivio ufficiale su
  macOS 26 si avviano e si chiudono subito, e sul Mac non c'è Docker. Provata solo su Chrome
  moderno (`/tv-vecchia` uguale alla TV di oggi, nessun errore). Resta da provare su una TV
  vera o su un servizio con browser vecchi.


**Revisione finale (11/12/2026), corretto dopo la prima pubblicazione:**
- Le riserve `var(--x, r)` andavano solo nella copia per Chrome < 49: prima l'originale le
  fissava, e `tabular-nums`, filtri e la cascata `--i` della TV uscivano vuoti anche su Chrome moderno.
- `transform` & co. scritti in linea da React → `webkitTransform` (Chrome < 36: la tela
  1920×1080 non si rimpiccioliva): `prefissaStili` in `ripieghiTvVecchia.js`.
- Su `<html>` le classi `senza-gap`, `senza-translate`, `senza-grid`, solo se mancano davvero
  (`classiMancanti`; il gap delle flexbox si misura). Sotto le prime due `cssVecchio.js` mette
  margini e `transform`; con `senza-grid` (Chrome < 57) la griglia della locandina diventa una
  flexbox (`adattaGriglia`, osservando solo i nodi, mai gli attributi: si riavvierebbe da sola).
- Se `/tv-vecchia.html` o i suoi file non arrivano: «Connessione in corso… riprovo» e nuovo
  tentativo ogni 5 secondi (tempo massimo 20 s), invece del logo sul nero per sempre.
- Lasciati (minori): su Chrome 80–110 si scarica anche l'app moderna prima della guardia
  (banda in più); su Chrome < 49 gradienti e ombre composti da più classi si perdono; i ~1,2 MB
  di `/tv-vecchia` finiscono anche nelle app iOS/Android; il `grep` di `demo@fleofit.it` del §9 di
  CLAUDE.md ora può stampare due file (l'app e la TV vecchia); `pluginEs5` riscrive i file dopo
  l'hash; nessun ErrorBoundary in `tvVecchia.jsx`.

## Assegna su più date e il parametro `aw` (14/12/2026)
Spec `docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md`, piano `docs/superpowers/plans/2026-12-14-assegna-piu-date.md`.
- Il foglio «Assegna Workout» della scheda prende **più giorni**: con una data il selettore la cambia come prima, con più
  date diventano pillole con la X (mai meno di una), «+ Aggiungi un altro giorno» ne aggiunge. Una riga di
  `athlete_workouts` per atleta × data (`righeAssegnazione` di `src/lib/dateAssegnazione.js`). Nessuna migrazione.
- **Una notifica per atleta**, sulla sua prima data (`daNotificare`): il testo di `send-reminders` non è cambiato
  («Il coach ti ha appena assegnato: …»), per non pubblicare la funzione condivisa col sito.
- Gli avvisi di carico si calcolano per ogni data (una `previsioneSquadra` per giorno); con più date portano il giorno.
- 🔴 **Quale assegnazione apre la scheda.** Prima la query prendeva `limit(1)` sulla data più avanti: con lo stesso
  workout su più giorni chi apriva lunedì segnava fatto giovedì. Ora i link portano `&aw=<id assegnazione>`
  (`percorsoSeduta` di `src/lib/assegnazioneScelta.js`) e la scheda sceglie con `scegliAssegnazione`: con `aw` quella,
  senza (notifiche già inviate, link non aggiornati: Home coach, report, ricerca) **oggi → la prossima da fare → la
  più recente**. Le righe «assegnati» della scheda riconoscono la riga aperta per id, non per atleta (`eAperta`).
- Link già con `aw`: Calendario, Home atleta, archivio, scheda atleta (calendario compreso), calendario del team, il
  cambio atleta, le `route` delle notifiche dentro la scheda, il «prossimo» del recap (Home, scheda atleta, scheda
  workout), i feedback e gli scaduti della Home coach, i report (settimanale e atleta), il ritorno dalla modifica
  (`aw_id`). Chi aggiunge un link alla scheda con l'id dell'assegnazione in mano usa `percorsoSeduta`.
- Le notifiche si segnano lette quando la `route` è quella senza `aw` **o** quella con l'`aw` aperto.
- Lasciati (minori, revisione del 14/12/2026): la cache offline tiene solo la riga scelta (un workout aperto da una
  push e poi dalla Home senza rete non trova l'assegnazione); nell'elenco «Assegnato a» due date della stessa persona
  si distinguono solo per la data che non coincide con quella del workout; il selettore «Aggiungi un altro giorno»
  non evidenzia i giorni già scelti; le `route` delle notifiche al coach in `Home`/`AthleteDetail` sono senza `aw`.
- Anche la scheda atleta (scegli i workout, poi i giorni; richiesta del committente, 14/12/2026): righe workout × data
  (`righePerAtleta`), **una notifica per workout** sulla sua prima data (`daNotificare` raggruppa per atleta e
  workout: due workout restano due notifiche, come prima). La scelta dei giorni è un componente solo per i due fogli:
  `src/components/SceltaDate.jsx`.

## TV riaccesa dopo un salto di corrente (15/12/2026)

Richiesta del committente: se salta la corrente, la TV deve tornare al workout senza chiudere il timer sul telefono.

- **La TV ricorda il suo codice** (`src/lib/codiceTVSalvato.js`, chiave `pushfit_tv_codice` nel browser della TV, 6 ore). Riaccesa, riusa lo stesso codice, rilegge `workout_id` dalla riga di `tv_sessions` (l'upsert scrive solo `code` e `updated_at`) e manda `tv_pronta` sul canale. Il telefono (`WorkoutTimer`, `useCanaleTV` della challenge) risponde con il `timer_state`, anche a timer in pausa. Chiusa di proposito, la pagina dimentica il codice.
- **Piano B, «Ricollega» nel timer**: la pillola blu in alto («TV 1234 · Ricollega») apre `FoglioCollegaTV` sopra il timer. Con un codice nuovo `collegaTV` libera la riga della TV vecchia e il timer non si ferma. Serve quando il browser della TV cancella i dati allo spegnimento (anonima, alcune Smart TV, indirizzo diverso). Test: `WorkoutDetailTV.test.jsx`, «Ricollega» dal timer.
- Il rinvio a `tv_pronta` e il «Ricollega» arrivano sui telefoni solo con l'app nuova; la memoria del codice sta nel sito della TV.

## Dalla review UX del 20/12/2026

- **Fine del timer.** Arrivati a «Completato!» con «Avanti» il timer si ferma (`handleNext` fa `setIsRunning(false)`), come quando ci arriva da solo. Prima restava acceso: `avanzaTimer` tratta `done` come un cronometro, e il tempo saliva senza un tasto pausa per fermarlo. Al posto del play c'è «Segna come fatto» (`onCompleta`, solo per l'atleta con l'allenamento da chiudere, mai nella challenge): chiude il timer e apre l'RPE (o prima «Come stai oggi?»). Anche la pillola ridotta, a «Completato!», mostra la spunta invece del play. Test: `WorkoutDetailTimer.test.jsx`.

## Il link del promemoria della sera, `&segna=1` (21/12/2026)

Aperta da «Hai fatto l'allenamento di oggi?» (`database.md`, «Promemoria che chiedono di segnare»), la
scheda apre una volta il giro del tasto «segna come fatto» (`chiediPrimaDiRpe`: «Come stai», poi «Com'è
andata?»), poi toglie il parametro. Solo all'atleta stesso, solo se non è segnato, mai sulla challenge.
⚠️ Diverso da `?rpe=1` (Garmin): lì l'allenamento è già fatto e «Annulla» porta comunque al recap; qui
«Annulla» chiude e basta, niente recap di un allenamento non fatto. Le app vecchie ignorano il parametro e
aprono la scheda. Test: `WorkoutDetailSegna.test.jsx`.

## 9-assegna-avviso (21/12/2026)

- Il foglio «Assegna workout» usa `CorniceFoglio` (dal basso sul telefono, di lato sul PC). Righe degli atleti come «Scelta» delle settimane.
- Niente più finestra «Workout Assegnato!»: l'esito è `mostraAvviso` («Assegnato a Alessio · lun 21 dic») con **Annulla**.
  Le push agli atleti partono in `onScade`, cioè solo quando l'avviso se ne va senza Annulla; Annulla cancella le righe
  appena scritte e le voci di Marco aggiunte (`togliAssegnatiEsempioDa`). Se l'app va in secondo piano con l'avviso aperto,
  `AvvisoHost` compie subito l'azione rimandata (`visibilitychange`), così una push non si perde.
- L'avviso si mette sopra la barra delle azioni ancorata (`data-barra-azioni` in `BarraAzioni`), mai sopra il bottone principale.
- Dal 21/12/2026 anche il foglio «Assegna workout» della **scheda atleta** (`AssignWorkoutModal` di `AthleteDetail.jsx`) è su
  `CorniceFoglio`, con lo stesso avviso «Assegnato <workout> · <giorno>» + Annulla e le push rimandate (`onAssigned({ testo, manda, annulla })`).
- L'avviso entra salendo e crescendo appena (`.avviso-entra`, 340ms) ed esce più svelto (`.avviso-esce`, 170ms, `USCITA_AVVISO`);
  durante l'uscita «Annulla» resta disegnato ma non fa più niente. Con «riduci movimento» solo dissolvenza.

## Le tre letture partono insieme (22/12/2026)

`fetchWorkout` chiede workout, assegnazione e assegnati con un solo `Promise.all`: l'id è già nell'indirizzo. Se il
workout non c'è, le altre due risposte si ignorano. Lo tiene fermo `WorkoutDetailLetture.test.jsx`.

## Il PDF come lo vuole il coach (22/12/2026)

Richiesta del committente: la prima volta che un coach crea un workout da solo gli si propone di
personalizzare il PDF. Supera la decisione dell'11/11 («solo nome e note»): ora anche **contatti** (≤100,
sotto il nome) e **glossario** acceso o spento. Il logo del coach è rimandato. Spec e piano:
`docs/superpowers/specs/2026-12-22-pdf-del-coach-design.md`, `docs/superpowers/plans/2026-12-22-pdf-del-coach.md`.

- **Database**: `supabase/schema/pdf_coach_campi_2026-12-22.sql`, due colonne additive su `pdf_coach`, ✅ **applicata
  a mano dal committente il 22/12/2026**, le due colonne rispondono in produzione. Senza, `leggiRighe` riceve `42703` e rilegge le colonne vecchie; il foglio nasconde i due
  campi (`campiNuovi: false`) e il salvataggio non li manda. L'app può uscire prima della migrazione.
- **La proposta** (`propostaPdf.js`, `PropostaPdf.jsx` pigro nella scheda): il builder segna il workout appena
  creato (`segnaPropostaPdf`), la sua scheda apre `FoglioPdf primaVolta`. Mai durante il tutorial, per il centro,
  in sovrascrittura, per `demo@fleofit.it`. Vale per il builder; non per «Prepara workout con IA» né per gli
  allenamenti liberi. Una volta: `pushfit_proposta_pdf_<uid>`, scritta alla CHIUSURA. Lettura fallita = non si
  apre e non si segna. Chi ha già nota, contatti o glossario spento non la vede (il solo nome non conta: l'ha
  messo la semina).
- **Mai due inviti insieme**: con la proposta in arrivo non parte `segnalaMomentoNotifiche`, e con un foglio
  aperto (`bloccata`) la proposta aspetta. Il fondo scuro non la chiude: si vede una volta sola.
- Il nome parte da nome e cognome del profilo solo se la riga NON esiste: chi l'ha svuotato apposta lo tiene vuoto.
- 🔴 **Helvetica in jsPDF conosce solo Windows-1252**: un carattere fuori (il «′» del codice, un'emoji) rovina
  tutta la riga («40′» usciva «402», lettere distanziate). `buildPDFDoc` avvolge il doc con `conTestoPulito`.
- **Pagine dopo la prima**: Hyrox e corsa andavano a pagina nuova senza fondo scuro (testo chiaro su bianco), e
  il glossario poteva finire sugli esercizi. Ora solo `paginaScura`, e il glossario va a pagina nuova se serve.
- **Note aggiuntive e glossario: una base e il singolo workout** (committente, 22/12/2026). La base sta in `pdf_coach`
  (`note_finali`, `glossario`, `glossario_testo`; quest'ultima ✅ applicata il 22/12/2026: `pdf_coach_glossario_2026-12-22.sql`). Nel
  builder, sotto «Note coach», la card `PdfDelWorkout` la mostra già scritta e la cambia solo lì: in `workouts.sections.pdf`
  va **solo ciò che è diverso** (`scelteWorkout`), così un workout non toccato segue la base anche quando cambia. `note: ''` =
  in quel workout niente note. «Duplica» e «Salva come nuovo» lasciano le note all'originale e tengono il glossario
  (`scelteDellaCopia`), come le note coach. «Note coach» e «Note aggiuntive» sono due riquadri diversi del PDF.
  Il glossario svuotato vale spento. Uno lungo comincia più in alto di 240 mm (`preparaGlossario`), mai fuori pagina.
  Test: `CreateWorkout.notePdf.test.jsx`.
- **Nessuna emoji nel PDF** (committente, 22/12/2026): tolto il braccio accanto all'intensità e la funzione che lo
  disegnava su un canvas; resta «[Int: 8/10]». I test del PDF possono quindi usare `intensity`.
