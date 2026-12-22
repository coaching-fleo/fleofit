# Tutorial del coach: la guida a tasto evidenziato e Marco

> Progetto: `docs/superpowers/specs/2026-12-19-tutorial-coach-design.md` · piano:
> `docs/superpowers/plans/2026-12-19-tutorial-coach.md`. Codice: `src/components/tutorial/`
> (`Tutorial.jsx` il regista, `CorniceTutorial`, `Fumetto`, `CartaTutorial` la card in Home,
> `HomeEsempio`, `capitolo1.js`, `capitolo2.js`, `caricaCapitolo.js`), `src/lib/tutorial.js`
> (motore), `tutorialVisto.js` (stato), `tutorialEventi.js` (eventi), `src/useTastoGuida.js`,
> `src/components/GuideAvvio.jsx`, `src/lib/atletaEsempio/`, `PillolaEsempio.jsx`.

## Cos'è (19/12/2026)

Una guida sull'app vera: un velo scuro con un **buco** sul tasto da toccare e un **fumetto** che
spiega. Due capitoli: il **capitolo 1** «Il primo allenamento» (circa 2 minuti: dalla Home a un
workout salvato e assegnato) e il **capitolo 2** «Programmare con i modelli» (circa 5 minuti, a
tappe A-E: i tre modelli, una sezione e un allenamento salvati, la settimana tipo, assegnarla a
Marco, cambiare una seduta assegnata). Per i coach, su telefono e PC.

> ⚠️ **I contenuti dei capitoli sono segnaposto**: titoli, testi, ordine dei passi e le sedute di
> Marco (`atletaEsempio/contenuti.js`) li decide il committente. Il meccanismo sotto no.

## Chi vede cosa

| Chi | Capitolo 1 | Capitolo 2 | Card in Home |
|---|---|---|---|
| Coach **nuovo** (iscritto da solo) | parte da solo su `/` | da solo la prima volta su `/modelli`; o dalla card | sì |
| Coach **già iscritto** (nessuna chiave) | no (stato `saltato`) | da solo su `/modelli`; o dalla card | sì |
| **Admin** | mai da solo, solo da Impostazioni | idem | no |
| **Titolare di centro** (o richiesta Centro salvata) | mai da solo | mai da solo | no; da Impostazioni sì |
| Coach di un centro | conta come coach | idem | sì |

- La regola di apertura è `capitoloDaAprire` (puro, in `tutorial.js`). I centri si leggono con
  `sonoDiUnCentro`: se non si leggono (rete giù) **nel dubbio non parte** e riprova all'avvio dopo.
- Il capitolo 1 aspetta se nello stesso avvio c'è «Collega il tuo orologio» (`GuideAvvio`);
  con il tutorial aperto l'orologio non sale.
- «Guida dell'app» in Impostazioni (tutto lo staff, admin compresi) riapre i due capitoli da capo.
  Il capitolo 1 rigiocato da un coach già iscritto non riparte da solo agli avvii dopo.
- Lo stato sta in `pushfit_tutorial_<uid>` (solo dispositivo): `capitolo1` (`null` | `fatto` |
  `saltato`), `capitolo2 { tappa, stato }`, `cardChiusa`, `workoutCapitolo1`. Senza chiave:
  `statoTutorial` dà capitolo 1 `saltato` e capitolo 2 aperto. Solo l'iscrizione scrive
  `capitolo1: null` (e solo con esito `fatto`: chi rifà l'iscrizione da coach già esistente non
  rivede il capitolo 1).
- Il capitolo 2 salva la tappa entrando in quella nuova: chiusa l'app a metà, riparte da lì.
- La guida automatica «Il tuo primo scheletro» non si apre più da sola (vedi `scheletri.md`).

## Marco, l'atleta di esempio

- Un atleta finto, **solo sul dispositivo**: id `'esempio'`, mai un uuid, **mai una riga su
  Supabase**. I workout hanno id `esempio-w-…`, le assegnazioni `esempio-a-…`. Il riconoscimento
  (`riconosci.js`: `eEsempio`, `ID_ESEMPIO`) è un file minuscolo apposta, perché le pagine lo
  importano staticamente senza portarsi dietro i dati, che stanno in `index.js` e si caricano pigri.
- 🔴 **`separaEsempio(ids)` è la barriera**: ogni punto che prende una selezione di atleti e scrive
  nel database (assegnazione, gruppi, notifiche) la passa da lì, e a Marco dà solo la copia in
  `memoriaEsempio(uid).assegnati` (`aggiungiAssegnatiEsempio`). Chi aggiunge un percorso di
  scrittura nuovo senza `separaEsempio` rischia una chiamata con un id che non è un uuid.
  Con solo Marco selezionato non partono né le notifiche né le statistiche d'uso dell'assegnazione,
  in nessuno dei quattro fogli (scheda del workout, scheda atleta, calendario del team, «Assegna»
  le settimane): nella scheda del workout l'imbuto «assegna» si chiude in silenzio (`annulla` di
  `useImbuto`). Il foglio delle notifiche (`InvitoNotifiche`) non si apre mai a guida aperta, e
  non consuma il turno dell'apertura (20/12/2026).
- La memoria (`pushfit_atleta_esempio_<uid>`) tiene `assegnati` e `nascosto`. «Nascondi l'atleta di
  esempio» sta nella sua scheda (con conferma); in Impostazioni l'interruttore «Atleta di esempio» lo
  rimette o lo toglie.
- Marco è in cima alla lista Atleti con la pillola «Esempio». La sua scheda, i report e i suoi
  workout sono **in sola lettura** (niente «Modifica» né «Elimina», nemmeno sulla gara, che è
  autonoma); `/report/esempio` non mostra la squadra né il periodo lungo;
  `/athletes/esempio/programma` rimanda alla scheda. «Guarda come lo vede l'atleta»: `HomeEsempio`
  (il tocco su un giorno dell'anello apre quella seduta; «Chiudi» senza una pagina dell'app dietro
  va alla scheda di Marco, `useIndietro`).
- **Durante il tutorial Marco si vede anche se nascosto**: `tutorialInCorso()` (modulo, non
  localStorage: vale solo per questo avvio) lo dicono al foglio «Assegna» e al «Per chi» delle
  settimane. Il capitolo 1 gli assegna il primo workout.

## Come si scrive un capitolo

Un capitolo è un file di **dati** (`capitolo1.js`: `capitolo1(uid, { iaAbilitata }) => Passo[]`;
`capitolo2.js`: `capitolo2(uid, { workoutId }) => { A: Passo[], …, E }`), caricato da
`caricaCapitolo.js` con `import.meta.glob`: un capitolo assente non rompe la build, non si apre.
Il tipo `Passo` è documentato in `tutorial.js`. Campi:

- `tipo`: **`fai`** (il buco è l'unico punto toccabile, il tocco va al tasto vero; il passo
  finisce quando **la cosa è successa**, non al tocco) o **`guarda`** (niente blocco, «Avanti»).
  Il tipo **`libero`** (campo `libero: true` su un `fai`) è per dove il coach scrive da sé (la
  guida delle settimane, il builder): niente velo che blocca, il tasto ha solo l'anello.
- `guida`: il nome del `data-guida` del tasto; **un array** se ci sono due nomi (telefono e PC,
  o schermate diverse): vince il primo che si vede (`useTastoGuida`), quindi si scrivono
  dall'ultimo schermo al primo. `null` = fumetto al centro.
- `finito(evento)`: per i `fai`. Gli eventi arrivano da `segnalaTutorial(tipo, dati)`
  (`tutorialEventi.js`; senza tutorial aperto non fa niente; l'elenco dei tipi è nel suo JSDoc)
  e da `{ tipo: 'rotta', rotta, pathname }` mandato dal regista a ogni cambio di pagina.
- `rotta`: entrando nel passo, se la pagina è un'altra, il regista ci va.
- `bottoni`: al posto di «Avanti»; il primo è giallo, il secondo quieto. Azioni: `avanti`,
  `salta` (senza conferma, è la scelta del passo), `piu_tardi` (capitolo 1 fatto, la card resta),
  `capitolo2` (fatto, apre il 2 senza chiudere la cornice), `codice` (fatto, Atleti con il
  foglio «Invita» già aperto, `/athletes?invita=1`; fino al 21/12/2026 `/settings?codici=1`).
- I tasti si marcano nel codice con `data-guida="<nome>"`. `Capitolo2.test.js` controlla nel
  sorgente che i nomi usati dai passi esistano.
- 🔴 **Un `fai` già soddisfatto all'ingresso va avanti da solo**: all'avvio di ogni passo il
  regista lo valuta contro la pagina attuale. Senza, chi è già sulla rotta di arrivo (Atleti,
  Crea) resta fermo per un cambio di pagina che non arriva.

## Le uscite: mai un blocco senza uscita

- **«Salta»** c'è sempre (conferma «Vuoi saltare la guida? La ritrovi in Impostazioni.»). Il tasto
  indietro di Android lo trova con `data-indietro` (`indietroAndroid.js`): «Salta», e nella
  conferma «Continua», uno alla volta.
- **«Salta questo passo»** (dal 20/12/2026 al posto di «Salta questa tappa», che non esiste più):
  vedi la sezione «La grafica Faro e la regola mai bloccati». Compare con «Riportami lì» quando il
  coach si è spostato dal passo.
- Un elemento **a dimensione zero conta come assente** (un wrapper senza altezza darebbe un
  buco invisibile e il coach bloccato).
- Un tasto **coperto** non ha buco (20/12/2026): `useTastoGuida` guarda cosa c'è sotto il centro del
  tasto (`elementsFromPoint`, saltando i nodi del tutorial). Se è un foglio dell'app (aperto da solo,
  dal coach in un «guarda», o dal percorso del passo), niente velo che blocca e niente anello: il
  coach lo chiude da sé. Ma **coperto non vuol dire perso**: `useTastoGuida` torna
  `{ rett, coperto, guida }`, e la cornice non conta un tasto coperto per la regola «perso» (sotto),
  in nessun «fai». Il tasto coperto si porta in vista lo stesso (può coprirlo la testata). L'avviso «IA non ancora attiva» (`useIaAbilitata.jsx`) aspetta che la guida finisca
  (`pushfit-tutorial-in-corso`, mandato da `segnaTutorialInCorso` di `tutorialEventi.js`).
- Il velo (z 200) sta sopra le finestre vere: «Bozza Trovata» (z 150) finirebbe sotto. Per questo
  **con la guida aperta il builder non propone, non scrive e non cancella la bozza**
  (`bozzaInPausa` in `CreateWorkout.jsx`): la guida non lascia bozze, e una bozza vera del coach
  resta com'era. Il prezzo: durante la guida il workout a metà non ha la bozza di riserva.
- Se il coach chiude o cambia la guida mentre `apri` aspetta (il capitolo, o il workout del
  capitolo 1: per esempio «Più tardi» dopo «Continua»), il capitolo non si apre (`cambiato` in `apri`).

## La grafica Faro e la regola mai bloccati (20/12/2026)

Il committente ha scelto la grafica il 20/12/2026 fra tre proposte (A Faro, B Pillola, C Barra),
viste sulla copia `../fleofit-app-prove-guida`: **«A, il Faro»**. Spec
`docs/superpowers/specs/2026-12-20-tutorial-grafica-design.md`, piano `…/plans/2026-12-20-tutorial-grafica.md`.
Le vecchie descrizioni (pannelli colorati, «Non trovo il tasto», «4 di 21») non valgono più.

- **Il velo con il foro** (`CorniceTutorial.jsx`): uno strato scuro `data-faro` (nero, opacità .78) con
  il foro arrotondato sul tasto. Raggio = `min(18, metà del lato corto del foro)`; il foro ha 6 px
  d'aria (`AGIO`) per lato, quindi un tasto 30x20 prende 16 px (la metà del foro, non del tasto).
  Intorno al foro quattro **pannelli trasparenti** `data-velo` che prendono il tocco (il coach non
  può toccare altro); il foro lascia passare. Il **contorno** `data-contorno` è l'anello sul foro.
  Con un foro più alto del **42%** dello schermo (`eGrande`: il builder intero) niente scuro, solo il
  contorno.
- **Il fumetto** (`Fumetto.jsx`): largo **300 px** ovunque (meno, `W − 24`, su uno schermo più
  stretto), con la punta (`freccia`) che guarda il foro. Con un foro grande (`eGrande`, più del 42%
  dello schermo) il fumetto va in **striscia** (`striscia`): largo 520 px (o `W − 24` sul telefono),
  dal lato opposto al foro, senza punta. L'avanzamento è la barretta `Avanzamento`, al posto di
  «4 di 21». In alto «Tocca qui» (fai) o «Guarda»; con «perso» quella riga non c'è.
- **Regola «perso»** (solo nei passi `fai` con una guida, anche `libero`, non finiti): se il tasto
  del passo sparisce il fumetto diventa «Torniamo al passo.» con «Riportami lì» e «Salta questo
  passo». Tre attese: **300 ms** se il tasto si è visto e la pagina è un'altra
  (`ATTESA_ALTROVE_MS`; non «subito»: un passo `libero` che la guida porta da una pagina all'altra
  passa per rotte pigre e farebbe lampeggiare), **1,5 s** sulla stessa pagina (`ATTESA_PERSO_MS`: un
  foglio che si chiude e riapre), **4 s** se il tasto non si è mai visto (`ATTESA_TASTO_MS`). Un
  «guarda» non si perde mai: senza il tasto resta il fumetto con «Avanti».
- **Coperto non è perso** (revisione finale, 20/12/2026): «perso» viene solo da un tasto che non
  c'è più nel DOM o non si vede. Un tasto che c'è ma ha un foglio sopra (`coperto`) fa aspettare la
  guida, senza anello, in qualunque «fai». Il caso: c-lunedi, c-mercoledi e c-venerdi vedono il tasto
  su `/scheletri/nuovo`, poi nel builder `salva-workout` (la barra in basso) finisce sotto i fogli a
  tutto schermo del builder («Nuova fase» della corsa, il blocco Hyrox, `fixed inset-0 z-[60]`).
  Contato come sparito, su una pagina diversa da quella salvata, dopo 300 ms il fumetto diceva «Ti
  sei spostato» e «Riportami lì» riportava alla settimana, **buttando la seduta a metà**. Il prezzo: un
  foglio che si apre da solo sopra il tasto non offre «Salta questo passo» (resta «Salta» in alto).
  Test: `CorniceTutorial.test.jsx`, «un passo libero che passa al builder…».
  Finché il tasto è coperto **il fumetto se ne va** (sfuma con `.modal-esce`, poi si smonta), in ogni
  passo, «fai» o «guarda»; «Salta» resta, e chiuso il foglio il fumetto torna: senza anello finiva in
  basso, sopra «Aggiungi …» della «Nuova fase» (prova nel browser, 20/12/2026).
- **«Riportami lì»** (`riporta` in `Tutorial.jsx`): il passo di arrivo è il `ritorno` del passo
  (il più vicino prima) o il passo stesso; un **secondo** tocco sullo stesso passo (`ritornato`)
  torna un passo indietro. La pagina, a catena: dove il tasto si è visto (`corso.pagine`, **con la
  ricerca**, es. `/modelli?tipo=settimana`) -> la `rotta` del passo -> la pagina del passo precedente
  più vicino che ha visto un tasto -> la pagina d'ingresso (`corso.ingresso`). Il penultimo anello
  serve a chi salta da fuori strada (da `/athletes`, con la bozza ancora nel builder): senza,
  «Riportami lì» non si muoveva.
- 🔴 **`giaPortato` e il ramo `dalRitorno`**: `riporta` naviga e cambia passo; la pagina nuova arriva
  un disegno dopo, e l'effetto sul passo vedrebbe ancora `rotta`/`pathname` vecchi. Se mandasse
  `ricevi` (o le `sedute` della pagina vecchia) potrebbe dare per fatto il passo. Perciò
  `giaPortato` segna il passo verso cui si è navigato e il ramo `dalRitorno` esce **senza** mandare
  `ricevi` né sedute: ci pensa l'effetto della pagina quando arriva. Si segna solo se il passo
  cambia (lo stesso passo non rientra nell'effetto). Il primo difetto trovato in revisione era
  proprio questo, più la query persa.
- **«Salta questo passo»** (`saltaPasso`): va a `saltaFinoA` (il primo passo che non dipende da
  questo) o al passo dopo; vale anche nel capitolo 2. **«Salta questa tappa» non esiste più.**
- **Testi**: al massimo **90 caratteri**, senza eccezioni, e nominano il tasto che si vede
  («Tocca Aggiungi seduta…»); i test dei capitoli li controllano, `testoPer` compreso.
- **Un testo per tasto, `testoPer`** (revisione finale, 20/12/2026): un passo con più nomi in
  `guida` che attraversa più schermate dichiara `testoPer: { '<data-guida>': '<testo>' }`.
  `useTastoGuida` dice quale `data-guida` ha trovato (anche coperto), e la cornice passa al fumetto il
  testo di quel tasto; senza una voce, `testo`, che resta il ripiego quando non si trova niente.
  Oggi ce l'hanno c-lunedi, c-mercoledi e c-venerdi: il tasto del giorno («Aggiungi seduta»), il
  foglio («Da un allenamento salvato», «Corsa», la lista delle discipline, «Categorie» se non ci sono
  allenamenti salvati; c-venerdi cerca anche `seduta-modello`, se no dentro «Da un allenamento
  salvato» restava solo il tasto del giorno, coperto) e il builder («Salva workout»). Prima dicevano «Tocca Aggiungi seduta…» anche
  con l'anello su «Salva workout». Il test vuole un testo per ogni nome cercato, e che nomini il tasto.
- 🔴 **Trappola della prova nel browser**: sul dev server di `fleofit-app` i ricaricamenti a caldo
  causati dalle modifiche di **un'altra sessione** rompono la demo (`useAuth` torna null) e la prova
  si perde. La prova (capitolo 1 fino a Salva con due uscite di strada, capitolo 2 fino al lunedì,
  PC a 1280) è stata fatta su un worktree a parte, `../fleofit-app-verifica-guida`, porta **5226**.
  Build ok, `sorveglia-avvio` passa, `Tutorial` pesa 19,76 KB (pigro).

### Quattro correzioni dopo la consegna (21/12/2026)

- **Il foro si sposta con `transform`** (`forma` in `CorniceTutorial.jsx`): `top`/`left` a 0 e
  `translate3d`, con `will-change: transform`; si animano solo `transform`, larghezza e altezza.
  Prima animava top/left/width/height con l'ombra da 200vmax: rischio di scatti sui telefoni Android
  economici. Con `menoMovimento()` niente transizione. Test: «foro e contorno si spostano con transform».
- **Dopo «Riportami lì» l'attesa è 1,5 s, non 4** (`dopoRitorno`, passato da `Tutorial.jsx` quando
  `ritornato === indice`): le catene esercizio → tipo → blocco costavano 4 s per anello. Se la pagina
  pigra arriva dopo, il tasto trovato spegne «perso» da solo.
- **Saltare la settimana o l'assegnazione porta a `e-cambia`** (c-nuova, c-nome, c-giorni, d-assegna,
  d-per-chi, d-da-quando, d-conferma): prima c-* andava a `d-assegna`, che senza una settimana salvata
  non ha il tasto (giro a vuoto e un secondo «Salta»), e d-* a `e-calendario`, che parla delle
  «quattro settimane» mai assegnate. Il test dei salti ora ammette `e-cambia` oltre la tappa dopo.
- **Test instabile** («Salta questo passo con saltaFinoA…», `TutorialApertura.test.jsx`): leggeva il
  fumetto «perso» subito dopo aver mandato avanti l'orologio finto. Ora lo aspetta con `fumettoPerso`
  (che manda avanti ancora se l'attesa è stata armata dopo), e `useRealTimers` sta in `afterEach`, così
  un test fallito non lascia l'orologio finto ai successivi. 6 giri in parallelo: tutti verdi (il
  fallimento originale non si era riprodotto neanche prima).

- **La striscia non copre un foglio che arriva in alto** (`posizioneFumetto`, ramo `striscia`): di
  regola va dal lato opposto al centro del foglio; con l'altezza del fumetto nota, se lì non ci sta
  prova l'altro lato, e se non ci sta da nessuna parte va dove c'è più posto. Sotto si toglie la barra
  in basso, misurata con una sonda (`altezzaNavbar`: `--altezza-navbar` è un calc). Test: «la striscia
  non copre un foglio che arriva in alto».
- **`Avanzamento` è un `progressbar`** (`Fumetto.jsx`): nome «Passo n di m», `aria-valuenow`/`min`/`max`
  e `aria-valuetext` «n di m».

- 🔴 **Il foro non scorreva mai da un passo all'altro** (trovato nella prova nel browser del 21/12/2026):
  al cambio di passo `useTastoGuida` dava `rett: null` per un disegno (il tasto nuovo non ancora
  cercato), la cornice smontava foro e contorno e li rifaceva sul tasto nuovo: un salto, non lo
  scorrimento della spec. Ora in quel disegno il hook dà `precedente` (il tasto del passo prima) e
  `misurato: false`, e la cornice tiene lì il foro. Test: «cambiando passo il foro è lo stesso». Prova:
  Home → Calendario sul telefono (375) e sul PC (1280), stesso elemento, 0,4 s di scorrimento.

- **`data-guida-stretto`** (21/12/2026, il committente: «il rettangolo è troppo largo», su Libreria):
  le voci della barra in basso (`Voce` di `Navbar.jsx`) sono larghe un quinto dello schermo, e il foro
  attorno alla casella intera era largo ~100 px per un'icona con la scritta. Con l'attributo,
  `useTastoGuida` (`forma`) misura l'unione dei figli visibili più 8 px d'aria ai lati (`ARIA_STRETTO`),
  mai oltre la casella: sul solo contenuto (53 px) era «troppo stretto», ora 69 px su un telefono da 375. Il tocco
  nel foro arriva comunque alla voce, che lo contiene. Per un altro tasto troppo largo: si mette lo
  stesso attributo. Test: «`data-guida-stretto`: il foro abbraccia il contenuto».

- **Una pagina nuova si vede prima del velo** (21/12/2026, il committente: toccando Atleti «è tutto
  un po' scuro, non si capisce»): un passo che comincia su una pagina diversa da quella dove era
  cominciato il passo prima aspetta `PAUSA_PAGINA_MS` (700 ms) senza velo, anello né fumetto; resta
  solo «Salta». Poi velo e fumetto entrano con le loro animazioni. Il calcolo (`entrata` in
  `CorniceTutorial.jsx`) si fa nel disegno, non in un effetto, se no il velo lampeggia per un
  fotogramma. Vale per ogni capitolo, anche dopo «Riportami lì» verso un'altra pagina. Nel browser:
  il passo «Vai ai tuoi atleti» resta ~50 ms sulla pagina nuova, poi 670 ms di pagina pulita, poi
  «Questo è Marco.». Test: «una pagina nuova si vede prima del velo».

- **Niente teletrasporti per gli inviti** (21/12/2026, il committente: dopo Marco «magicamente ci si
  teletrasporta nella zona codici d'invito e non si capisce come ci si sia arrivati»): il passo
  `codice` aveva `rotta: '/settings'` e veniva dopo Marco. Ora il capitolo 1 (22 passi) va: barra →
  `impostazioni` (fai, `nav-impostazioni`: l'ingranaggio della Home, `BottoneVetro` con `guida`; sul PC
  il cerchio con le iniziali di `BarraAlta`) → `codice` (guarda, senza `rotta`) → `atleti` (fai, con la
  barra) → `marco` → `crea`. Nessun passo cambia pagina da solo: le pagine le apre il coach. Provato
  nel browser sul telefono; sul PC solo coi test.

- **Il foglio «Scegli esercizio» non si copre più** (21/12/2026, il committente: «l'hint copre troppo»).
  Il tasto del passo è il foglio intero (`data-guida="scegli-esercizio"` sul pannello a tutto schermo):
  la striscia stava in alto su titolo, ricerca e prime stazioni, e «Salta» spostata a sinistra copriva la
  freccia per tornare alla lista. Ora: (1) se la striscia non ci sta né sopra né sotto il foro, va **in
  basso** (in basso un foglio ha la lista, che scorre; in alto titolo e ricerca, fermi); (2) con un foglio
  intero che arriva in cima, «Salta» sta **dentro la striscia**, a destra di «Tocca qui» (`salta` di
  `Fumetto`, con `data-tutorial-salta` e `data-indietro`): sopra la striscia copriva un «+»; (3) il passo
  `esercizio` ha `testoPer` corti per il «+ Esercizio» e per il foglio. Provato nel browser fino a SkiErg
  aggiunto. Poi (4) ancora «copre troppo»: in un «fai» su foglio intero il fumetto è **compatto**
  (`compatto` di `Fumetto`, `data-compatto`): una riga con mano, testo e «Salta», l'avanzamento è un filo
  sul bordo, il titolo resta solo per lo screen reader. 126 → 53 px a 375. Mai compatto se `perso`.
  (5) «Trasparente, per vedere sotto?» No: sopra una lista bianca il testo non si legge più. La riga
  invece **si toglie di mezzo mentre il coach scorre** (`via`: opacità 0,06, giù di 10 px, niente tocchi,
  150 ms) e torna piena `RITORNO_RIGA_MS` (800) dopo l'ultimo `scroll` (ascoltato in cattura sul
  documento). E finché c'è la riga la cornice scrive `--spazio-tutorial` su `<html>`: il corpo del foglio
  «Scegli esercizio» (`CreateWorkout.jsx`) ci lascia posto in fondo con un `div` alto
  `var(--spazio-tutorial, 0px)` messo PRIMA di `SfumaturaSotto`, così anche l'ultimo movimento (Zercher
  Squat) si porta sopra la riga. 🔴 Non col `padding-bottom` del contenitore: un elemento `sticky
  bottom-0` si ferma al bordo interno del padding, e la sfumatura era salita di 181 px, una fascia scura
  a metà lista (trovata dal committente lo stesso giorno). Provato nel browser.
  (6) La riga galleggiava a metà lista: prendeva la posizione della striscia, che si alza per la barra in
  basso, ma il foglio copre la barra. Ora è **agganciata in basso al foglio**: sul fondo (sopra l'area
  sicura) o, se nel foglio c'è un `[data-piede-foglio]` (il piede con «Aggiungi esercizio» in
  `CreateWorkout.jsx`), 8 px sopra di lui (`misure.piede`). L'avanzamento è un filo DENTRO il bordo
  (`inset-x-4 bottom-1`): sul bordo sembrava una riga staccata. `--spazio-tutorial` = riga + 24 px + area sicura.

- **Con un tasto in luce la pagina non scorre** (21/12/2026, il committente: scorrendo un poco il riquadro
  «balla», scorrendo tanto la guida si perde). La cornice blocca `wheel`, `touchmove` (non passivi, in
  cattura) e i tasti che scorrono (frecce, PagSu/Giù, Home/Fine, spazio; non dentro campi, bottoni e
  cursori) finché c'è il tasto (`ferma`). Scorre lo stesso: dentro il riquadro, se è un foglio intero
  (`eGrande`) o se sotto il dito c'è un contenitore che scorre da sé (`scorreDaSe`: un foglio su un
  telefono basso); nei passi `libero`; con `velo: false`; nella pausa della pagina nuova; quando il tasto
  non c'è (lo si cerca). Lo `scrollIntoView` della guida non è toccato. E il riquadro anima `transform`
  solo per `DURATA_VOLO_MS` (700) dopo un cambio di passo o di tasto: dopo sta attaccato al tasto, senza
  rincorrerlo con 0,4 s di ritardo. E anche dentro quei 700 ms, appena arriva uno `scroll` (in cattura sul
  documento: lo `scrollIntoView` della guida, o il coach in un foglio) l'animazione si spegne per 150 ms
  dall'ultimo (`scorrePagina`): il volo che partiva insieme allo scorrimento arrivava sempre in ritardo (il
  committente, 21/12/2026). Misurato nel browser: 204 px di scorrimento morbido, il contorno resta a −6 px. ⚠️ Nei test il movimento ridotto è acceso (`src/test/setup.js`): il
  test della transizione finge `matchMedia`. Provato nel browser (rotella); il dito sul telefono no.

- **Dopo «Salva workout» si guarda la scheda, poi il velo sfuma** (21/12/2026, il committente: «voglio
  vederlo un attimo e poi il fade to black»). Un passo può avere `pausa` (ms): aspetta sempre, anche
  sulla stessa pagina (prima il passo `assegna` partiva ancora su `/create`, quindi senza la pausa della
  pagina nuova, e il velo arrivava insieme alla scheda); se la pagina cambia durante la pausa, la pausa
  riparte da lì. Finita, il velo scende in 700 ms invece di 300 (`animationDuration` sul faro). `assegna`
  ha `pausa: 1600`: nel browser la scheda resta pulita circa 1,7 s, poi «Assegnalo a Marco.».

- **Il percorso passo per passo è scritto in `tutorial-percorso.md`** (21/12/2026, regola del committente:
  si rilegge quello, non si rifà il tutorial nel browser per ritrovare i passaggi; nel browser solo il passo
  che si sta correggendo). Si aggiorna insieme a `capitolo1.js`/`capitolo2.js`.
- **La fine del capitolo 1 rifatta** (21/12/2026, il committente: dopo l'assegnazione «non ho capito che
  cosa stai mostrando»). Prima: `come-atleta` portava da solo alla scheda di Marco (teletrasporto) e la
  fine diceva «Fatto. Prossimo passo…» sulla Home di Marco senza dire cos'era. Ora: `marco-apri` (pausa
  1,2 s, poi «Fatto: Marco ce l'ha.», tocca Atleti) → `marco-tocca` → `marco-calendario` (la casella di oggi,
  `data-guida="calendario-oggi"` in `CalendarioCompletoAtleta`) → `come-atleta` (senza `rotta`) → `fine`
  «Questa è la Home di Marco.» con «Programma una settimana» / «Più tardi». I `saltaFinoA` che andavano a
  `come-atleta` ora vanno a `marco-apri`. E la fine del capitolo 2 spiega il codice: «Ora gli atleti veri:
  mandagli il codice invito e si iscrivono da soli.», bottone «Invita un atleta».

- **Revisione UX del capitolo 1** (21/12/2026, con `/ux-principles`, su richiesta del committente): il giro
  della barra passa da cinque «Guarda» a tre (via `barra-crea` e `barra-atleti`, doppioni dei passi in cui
  Crea e Atleti si toccano davvero); il benvenuto non promette più «due minuti»; Marco si presenta come
  «atleta di prova, solo su questo telefono: gli manderai il tuo primo workout» e il passo `atleti` non lo
  anticipa; la fine dice il traguardo, «Il tuo primo workout è arrivato a Marco.». Capitolo 1 da 25 a 23
  passi. I punti ancora aperti del capitolo 2 (teletrasporti, introduzione lunga) sono in fondo a
  `tutorial-percorso.md`.

- **Capitolo 2 senza teletrasporti** (21/12/2026, revisione UX chiesta dal committente): la strada
  dalla barra (`versoModelli`, `versoSettimane` in `capitolo2.js`), con i passi già fatti che vanno avanti
  da soli; data-guida nuovi `libreria-modelli` (Libreria), `modelli-indietro` (freccia di un elenco in
  Modelli, telefono), `settimana-assegna` («Assegna ora» della guida delle settimane). Nel builder, col
  tutorial aperto, una voce con `data-guida` esce senza «Uscire senza salvare?» (il workout del cap. 1 si
  riapre solo per salvarne dei modelli). Tabella passo per passo in `tutorial-percorso.md`.

- **Guida della settimana provata nel browser** (21/12/2026): data-guida nuovi `prima-fase` («Aggiungi la
  prima fase» del builder Corsa) e `aggiungi-fase` («Aggiungi fase» del foglio «Nuova fase»), perché
  Salva workout acceso su una corsa vuota dava «Dati mancanti»; `seduta-vuota` (una seduta «Da
  completare» nella guida, `SettimanaScheletro`), mostrata in c-salva prima di Avanti, che con una
  seduta vuota non va avanti. Ripresa dentro la guida: `inGuida` in `capitolo2.js`. Dettagli in
  fondo a `tutorial-percorso.md`.

- **Tappa D e fine provate nel browser** (21/12/2026): data-guida nuovi `seduta-spostata` (la seduta appena
  spostata nel mese, prop `spostata` di `MeseRiproposta`), `bozza-continua` / `bozza-ricomincia`
  (`AvvisoBozzaRiproposta`, secondo `perMarco`); `guida` di `CorniceFoglio` mette il data-guida sul foglio
  intero (lo usa `FoglioPerChi`). `riproponi-passo` è fra gli `STATI` che il regista riprova. Passo nuovo
  d-spostata, d-gia prima di d-sposta. Dettagli in fondo a `tutorial-percorso.md`.

- **Tappe A e B provate nel browser** (21/12/2026): in B l'allenamento si salva PRIMA della prova del
  blocco salvato (b-blocco → b-allenamento → b-dai-modelli), se no il blocco inserito finiva
  nell'allenamento due volte. Un test di `Capitolo2.test.js` tiene l'ordine. Dettagli in fondo a
  `tutorial-percorso.md`.

- **Test «Salta questo passo» instabili, sistemati** (21/12/2026). In `TutorialApertura.test.jsx` due test
  fallivano circa una volta su sei, già all'ultimo commit. Causa: il disegno con il tasto mancante arrivava,
  ma il suo effetto (quello di `CorniceTutorial` che arma l'attesa di 4 s, `setPersoPer`) restava in coda a
  React per tutto il `waitFor` e partiva solo allo smontaggio del test. `act(() => vi.advanceTimersByTime())`
  sincrono non svuota quella coda. Ora `fumettoPerso` avanza con `await act(async () => { await
  vi.advanceTimersByTimeAsync(4100) })` in un ciclo: 10 giri su 10 verdi, e con l'attesa rotta apposta
  i due test falliscono con «non è arrivato». Il codice del tutorial non aveva niente: era il test.

## Il budget d'avvio

L'avvio pesa **699 KB su 700** (`sorvegliaAvvio`, `docs/memoria` e CLAUDE.md §2): non c'è margine.
- `App.jsx` monta solo `GuideAvvio`, pigro; questo importa `tutorialVisto.js` (poche righe) e
  carica `Tutorial` solo se il coach ha un capitolo da fare o lo chiede (`apriTutorial`).
- 🔴 **Mai importare codice del tutorial in modo statico da `App.jsx`** né da un file del chunk
  d'ingresso: `tutorialVisto.js` (stato) e `tutorialEventi.js` (eventi, importato dalle pagine
  pigre) sono due file separati **apposta**; motore, cornice e capitoli restano pigri.
- Una nuova pagina che segnala un evento importa `tutorialEventi.js`, mai `Tutorial.jsx`.
- Dopo ogni modifica si rimisura l'avvio (`npm run build`).

## La tappa B e il workout del capitolo 1

La tappa B del capitolo 2 (una sezione e un allenamento salvati come modelli) apre **solo**
il workout salvato nel capitolo 1 (`workoutCapitolo1`, ricordato dall'evento `salvato`) **oppure
uno nuovo**. Mai un altro workout vero del coach. `workoutDelCapitolo1` lo ricontrolla: esiste
ancora, è del coach, è Hyrox con dei blocchi; la lettura ha un **limite di 3 s** e, se fallisce
(rete giù), vale «nuovo». Il workout **non si salva mai** nella tappa: si apre per salvarne un
blocco e la seduta come modelli, che restano suoi.

## Le trappole trovate in revisione

- **Il «fai» già soddisfatto** (Atleti, Crea): fermo per sempre. Corretto nel motore, vale per tutti i capitoli.
- **Tappa B su un workout vero**: la prima versione apriva il primo workout del coach e lasciava una
  bozza. Perciò solo capitolo 1 o nuovo, e con la guida aperta il builder non scrive bozze.
- **Wrapper a altezza zero**: un contenitore senza altezza dava un buco invisibile (e un margine a
  tutti). Da qui «dimensione zero = assente».
- **Bozza sotto il velo**: «Bozza Trovata» (z 150) finiva sotto il velo (z 200) e il coach restava
  bloccato, anche nel capitolo 1. Con la guida aperta la bozza non si propone più.
- **c-lunedi senza allenamenti salvati**: il buco tornava su «Da un allenamento salvato» in un giro
  senza fine. Il passo è `libero`, e il segno passa a «Categorie».
- **«Continua» che chiude e riapre**: rimontava `OrologioSeServe` (e chiudeva un foglio). Il passaggio
  1 → 2 non chiude la cornice (`chiudiSeNo`).
- **Riapertura sulla pagina sbagliata** dopo `sonoDiUnCentro`: si ricontrolla la pagina (`seAncora`).
- **Capitolo 1 rigiocato** da un coach iscritto da prima non deve riaprirsi da solo agli avvii.
- **Iscrizione**: l'import dinamico del tutorial in `Iscrizione.jsx` senza `.catch` poteva rompere
  l'iscrizione; si usa `tutorialVisto` in modo sincrono.
- **`/report/esempio?periodo=…`** leggeva con l'id di Marco tutta la squadra; il nome «PUSHFIT» va da `NOME_APP`.
- **Il tutorial al posto delle settimane**: `scheletri` è a `tutti` dal 19/12/2026, non solo `admin`
  (un revisore aveva letto la riga vecchia): se tornasse a `admin`, le tappe C-D salterebbero.
- **Titolari di centro** esclusi anche dal capitolo 2 automatico e dalla card, come la vecchia guida.

## La prova nel browser (19-20/12/2026)

Tutti e due i capitoli percorsi nel demo (`npm run demo`) sul telefono (375×812), il capitolo 1
anche sul PC fino al builder. Corretto strada facendo:

- **Il buco misurato a metà animazione**: un foglio che sale dal fondo (EMOM) lasciava il buco fuori
  schermo. `useTastoGuida` rilegge anche a `animationend` e `transitionend`.
- **Il tasto portato in vista**: non solo al primo ritrovamento ma anche quando la pagina lo sposta
  sotto i bordi (il builder che scorre sul blocco nuovo), max 3 volte per tasto, una ogni 700 ms; un
  tasto nuovo nello stesso passo conta da capo. Una schermata `fixed` che **scorre dentro** (la guida
  delle settimane, il riepilogo) non rende fisso il suo tasto: si guarda prima lo scorrimento.
  Con il buco ancora fuori schermo il fumetto sta in basso, intero.
- **`velo: false`**: per i passi che fanno GUARDARE una pagina intera (fine del capitolo 1, `e-cambia`,
  `e-fine`); il fumetto va in basso. `e-calendario` accende il calendario di Marco (`calendario-atleta`).
- **Le fasce in alto** (`data-via-col-tutorial`, la fascia «Apri l'app» del sito) si nascondono con la
  guida aperta: coprivano il tasto e nel buco prendevano il tocco (`html.tutorial-aperto`).
- **«Salta» a sinistra** quando il buco cade dove sta (in alto a destra: «Nuovo» delle Settimane, il + sul PC).
- **Gli alert** (`CustomModals`): a guida aperta le conferme positive non si mostrano (lo dice il
  fumetto), gli errori salgono a z 210 sopra il velo. «Blocco salvato» bloccava la tappa B.
- **I fogli Salva blocco / Salva allenamento**: `data-guida="salva-modello"` sul foglio intero, non sul
  solo «Salva»: il fumetto copriva il nome.
- **Settimana riaperta a metà**: `settimana-sedute` arriva una volta, al montaggio; il regista lo ricorda
  (con la pagina) e lo riprova entrando in ogni passo, così mercoledì e venerdì già pieni avanzano.
  Dal 21/12/2026 lo stesso vale per `settimana-passo` (la schermata della guida): `STATI` e
  `ultimiStati` in `Tutorial.jsx`. Senza, il tutorial ripreso a guida aperta restava su «Nome e discipline».
- **Marco senza utente**: con la sessione persa per un attimo (un ricaricamento a caldo) gli assegnati
  finivano in `pushfit_atleta_esempio_undefined`. Ora senza uid non si legge né si scrive.
- La demo riempie `workouts.creato_da` come il default del database (la tappa B lo controlla).

Visto e lasciato così: sui `libero` lunghi (c-lunedi, c-mercoledi) il fumetto copre parte del
foglio sotto (si scorre); in D il fumetto copre il nome della settimana e il giorno di arrivo della
seduta spostata; la guida delle settimane ha il suo «Salta per ora» accanto al «Salta» della guida.

Il capitolo 2 sul PC (21/12/2026, 1440×900), percorso intero: tre cose erano rotte solo lì — i
fogli dal basso a tutta larghezza (ora `CorniceFoglio` è laterale da solo sul PC), Marco senza
calendario (e-calendario non accendeva niente) e «Assegna» stirato a 1400 px. Dettagli in
`tutorial-percorso.md`, in fondo.

Il capitolo 1 sul PC (21/12/2026, 1440×900), percorso intero: la striscia dei fogli a tutto schermo
ora sta dentro il foglio laterale e sopra il suo piede anche quando compare dopo; la pillola «Salta» in
alto sparisce quando il fumetto ha già un'uscita; tre testi (computer, Crea workout, tempi del blocco);
la Home di Marco («Così lo vede il tuo atleta») sul PC sta in uno schermo da telefono di 390 px.
`HomeEsempio.test.jsx` «il segno di spunta» falliva perché l'allenamento di oggi di Marco può essere
già fatto (tasto «Segna da fare»): ora accetta tutti e tre i nomi del tasto.
Prova della scheda di Marco sul PC (21/12/2026): la card di Marco è una riga; il «⋯» della scheda
atleta e della scheda workout sul PC è una tendina sotto il tasto (`MenuScheda` con `ancora`); la
seduta di Marco non offre più la nota vocale, che avrebbe scritto nel database.
Dal 21/12/2026 nei passi «guarda» la pagina dietro non si tocca più (pannello `[data-blocco]`): si
tocca solo ciò che la guida indica, più fumetto e «Salta» (`tutorial-percorso.md`).
Dettagli in `tutorial-percorso.md`, in fondo.

## Da fare / da vedere

- Sul telefono (memoria «Prove sul dispositivo»): velo sopra i fogli Codici invito e «Workout
  Assegnato!», blocco dello scorrimento dopo un `navigate` con dialogo aperto, tasto indietro Android.
- Il titolo Libreria/Modelli non si aggiorna se la finestra passa i 900 px a guida aperta.
- Il testo del `FoglioPerChi` con Marco stride dopo «Cambiarlo anche a loro?» (regola dei testi).
