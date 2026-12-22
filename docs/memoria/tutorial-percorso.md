# Il percorso del tutorial del coach, passo per passo

> Scritto il 21/12/2026 su richiesta del committente: «fatti una lista scritta e rileggila,
> non rifare tutto il tutorial nel browser per vedere i passaggi». **Si aggiorna insieme a
> `capitolo1.js` e `capitolo2.js`**: un passo cambiato là va cambiato qui, nello stesso lavoro.
> Per la storia delle scelte: `tutorial.md`.

Legenda. **Guarda**: c'è la freccia gialla «Avanti». **Fai**: si va avanti quando il coach fa
la cosa. **Porta lì** (`rotta`): la guida apre da sola quella pagina — da usare il meno
possibile, il committente lo chiama «teletrasporto». **Salta passo** (`saltaFinoA`): dove
arriva «Salta questo passo». Il tasto illuminato è il `data-guida`.

## Capitolo 1 — il primo workout (telefono; sul PC cambiano i testi dove indicato)

| # | id | Pagina | Tipo | Illuminato | Cosa dice / cosa fa il coach | Avanza quando |
|---|---|---|---|---|---|---|
| 1 | benvenuto | Home (porta lì `/`) | guarda | niente | «Benvenuto in PUSHFIT. Pochi minuti: crei il tuo primo allenamento e lo mandi a un atleta di prova.» Iniziamo / Salta (niente pillola «Salta» in alto: c'è nel fumetto) | Iniziamo |
| 2 | barra-home | Home | guarda | Home nella barra | «Home» | Avanti |
| 3 | barra-calendario | Home | guarda | Calendario | «Calendario» | Avanti |
| 4 | barra-libreria | Home | guarda | Libreria (PC: Modelli) | «Libreria» | Avanti |
| 5 | atleti | Home | fai | Atleti nella barra | «Ora vai ai tuoi atleti. Tocca Atleti nella barra in basso.» (PC: in alto) | si apre `/athletes` |
| 6 | invita | Atleti | guarda | Invita (PC: Invita atleta) | «I tuoi atleti veri li inviti da qui.» «Tocca Invita e mandagli il link o il QR: quando si iscrive, compare qui.» | Avanti |
| 7 | marco | Atleti | guarda | Marco | «Questo è Marco. È un atleta di prova, solo su questo telefono (PC: computer): gli manderai il tuo primo workout.» | Avanti |
| 8 | crea | Atleti | fai | + giallo (PC: Crea workout) | «Crea il tuo primo workout.» «Tocca il tasto giallo con il +.» (PC: «Tocca Crea workout, il tasto giallo in alto.») | si apre `/create` |
| 9 | categoria | Crea | fai | Hyrox | «Scegli una disciplina.» | categoria scelta |
| 10 | blocco | Crea | fai | Aggiungi blocco | «Aggiungi un blocco.» | si apre il foglio del blocco |
| 11 | tipo | foglio blocco | fai | parametri / tipi | «Il tuo primo blocco.» Sui tipi «Tocca EMOM, per esempio: un esercizio a ogni minuto.», sui tempi «Regola i tempi, se vuoi, poi tocca Aggiungi blocco.» | blocco aggiunto |
| 12 | esercizio | Crea → foglio movimenti | fai | + Esercizio, poi il foglio intero (riga compatta in basso) | «Aggiungi un esercizio.» | esercizio aggiunto |
| 13 | ia | Crea | guarda | Genera con IA | «L'IA lo scrive per te.» (spenta: si attiva quando ti abilitiamo) | Avanti |
| 14 | salva | Crea | fai | Salva workout | «Salva il workout.» | salvato: si apre la scheda |
| 15 | assegna | Scheda workout | fai | tasto persone (Assegna) | pausa 1,6 s per guardare la scheda, poi «Assegnalo a Marco.» «Tocca Assegna ad atleta, il tasto con le persone.» | si apre il foglio Assegna |
| 16 | assegna-marco | foglio Assegna | fai | Marco, poi Procedi | «Scegli Marco.» (sulla lista «Toccalo nella lista.», su Procedi «Marco è scelto: tocca Procedi.») | si apre «quando» |
| 17 | assegna-oggi | foglio quando | fai | Conferma | «Lo assegni per oggi.» | assegnato (poi l’avviso in basso «Assegnato a Marco · …», dal 21/12/2026 non più una finestra) |
| 18 | marco-apri | Scheda workout | fai | Atleti nella barra | pausa, poi «Fatto: Marco ce l'ha.» «Ora lo ritroviamo nella sua scheda: tocca Atleti.» | si apre `/athletes` |
| 19 | marco-tocca | Atleti | fai | Marco | «Apri Marco.» | si apre `/athletes/esempio` |
| 20 | marco-calendario | Scheda di Marco | guarda | la casella di oggi del calendario (`calendario-oggi`; riserva: il calendario intero) | «Eccolo nel calendario di Marco.» | Avanti |
| 21 | come-atleta | Scheda di Marco | fai | Guarda come lo vede l'atleta | «E Marco, cosa vede?» | si apre la Home di Marco |
| 22 | fine | Home di Marco (senza velo) | guarda | niente | «Il tuo primo workout è arrivato a Marco. Questa è la sua Home: lo trova qui, oggi.» Programma una settimana / Più tardi | un bottone |

Salta passo: 8–14 → 18 (se il workout non c'è, si va comunque da Marco); 15–16 → 18.

## Capitolo 2 — programmare con i modelli

Nessuna pagina si apre da sola: il coach ci arriva dalla barra. Un passo di strada già
fatto (chi è già in Modelli, chi arriva su «Assegna» da «Assegna ora») va avanti da solo,
senza che si veda. Sul PC la barra porta già in Modelli: i passi «Libreria» e
«Allenamenti» non ci sono.

| Tappa | id | Pagina | Tipo | Illuminato | Cosa dice | Avanza quando |
|---|---|---|---|---|---|---|
| A | a-benvenuto | dove si è | guarda | niente | «Programmare con i modelli.» «Salvi una settimana tipo e la assegni a Marco. Prima vediamo dove stanno i modelli.» | Iniziamo / Salta |
| A | a-libreria | dove si è | fai | Libreria (PC: Modelli) | «Apri la Libreria.» | `/libreria` o già in Modelli |
| A | a-modelli | Libreria | fai | card Modelli | «Apri Modelli.» | `/modelli` |
| A | a-tre | Modelli (senza velo) | guarda | niente (PC: il menu a sinistra, `modelli-tipi`) | «Tre modelli, uno dentro l'altro.» (PC: «Qui a sinistra, tre modelli uno dentro l'altro.») «Sezione: un pezzo di seduta. Allenamento: una seduta intera. Settimana: sette giorni.» | Avanti |
| B | b-riapri | Modelli | guarda | niente | «Partiamo da un tuo workout.» «Lo apri e ne salvi dei pezzi come modelli. Il workout non cambia.» bottone **Apri il workout** | il bottone: apre il workout del cap. 1 |
| B | b-crea · b-categoria · b-aggiungi · b-tipo | barra → Crea | fai | +, Hyrox, Aggiungi blocco, tipo (poi i tempi: testo per ognuno) | solo se il cap. 1 non ha lasciato un workout (al posto di b-riapri) | come cap. 1 |
| B | b-blocco | Crea | fai | segnalibro del blocco, poi Salva nel foglio (testo per ognuno) | «Salva un blocco come modello.» | sezione salvata |
| B | b-allenamento | Crea | fai | segnalibro accanto a Salva workout, poi Salva nel foglio | «Ora salva l'allenamento intero.» | allenamento salvato |
| B | b-dai-modelli | Crea | fai | Aggiungi blocco → Blocchi salvati | «Ora il blocco lo trovi in ogni workout.» «Prova…»: il workout non si salva, è una prova | sezione inserita |
| B | b-libreria · b-modelli | Crea → Libreria | fai | Libreria, poi card Modelli | «Ora ritroviamo l'allenamento nei modelli.» (si esce dal builder senza «Uscire senza salvare?») | `/modelli` |
| B | b-allenamenti | Modelli | fai | card Allenamenti (solo telefono) | «Apri Allenamenti.» | `?tipo=allenamento` |
| B | b-trovato | Allenamenti | guarda | la card appena salvata | «Eccolo fra i tuoi allenamenti.» lo apri e con Assegna lo mandi | Avanti |
| C | c-libreria · c-modelli | (già in Modelli: valgono da soli) | fai | Libreria, Modelli | «Ora la settimana tipo.» | già lì, o già nella guida (anche nel builder di una sua seduta) |
| C | c-settimane | Allenamenti | fai | la freccia indietro, poi la card Settimane (PC: Settimane nel menu) | «Apri Settimane.» «Tocca la freccia in alto…» / «Tocca Settimane.» | `?tipo=settimana` |
| C | c-nuova | Settimane | fai | Nuovo (PC: Nuova settimana) | «Creane una nuova.» | `/scheletri/nuovo` (o già nella guida) |
| C | c-nome · c-giorni | guida settimana | fai (libero) | nome / giorni | Nome e discipline · I giorni | Avanti della guida |
| C | c-lunedi · c-mercoledi · c-venerdi | settimana | fai (libero) | Aggiungi seduta → la scelta → (corsa vuota: **Aggiungi la prima fase**, poi **Aggiungi fase** nel foglio) → Salva seduta | da salvato · da zero (Corsa) · due sedute, dagli allenamenti salvati | sedute di quel giorno |
| C | c-da-settimana | settimana | guarda | Da una settimana salvata | | Avanti |
| C | c-avanti | settimana | fai | (una seduta «Da completare»: quella, da togliere con la X) **Avanti** | «Rivedila tutta.» «Tocca Avanti: vedi la settimana intera prima di assegnarla.» | passo 4 della guida (`settimana-passo` ≥ 4) |
| C | c-riepilogo | settimana, passo 4 | guarda | tutta la settimana (`settimana-riepilogo`) | «Ecco la tua settimana.» | Avanti |
| C | c-salva | settimana, passo 4 | fai | **Assegna ora** | «Ora assegnala.» | si apre «Assegna», e la D va dritta a «Per chi?» |
| D | d-libreria · d-modelli · d-settimane · d-assegna | (già su Assegna: valgono da soli) | fai | Libreria, Modelli, Settimane, ⋯ → Assegna | solo per chi riprende la tappa da un'altra pagina | pagina Assegna |
| D | d-per-chi | Assegna | fai | Marco, poi Avanti (testo per ognuno). Con una bozza: **Continua la bozza** se è per Marco, se no **Ricomincia** | «Per chi?» | «Da quando»; la bozza continuata va dritta al mese e fa passare anche d-da-quando |
| D | d-da-quando | Assegna | fai | Prepara il mese | «Scegli l'inizio e la durata.» | il mese |
| D | d-gia | mese | guarda | «Già in calendario» (lunedì, con la seduta nuova ancora lì) | «Già in calendario.» | Avanti |
| D | d-sposta | mese | fai | ⋯ su una seduta → Sposta in un altro giorno → il giorno (testo per ognuno) | «Sposta una seduta.» | spostata |
| D | d-spostata | mese | guarda | la seduta nel giorno nuovo (`seduta-spostata`) | «Eccola nel giorno nuovo.» | Avanti |
| D | d-conferma | mese | fai | Assegna | «Ora assegnalo.» | assegnato: l'app apre la pagina di Marco |
| E | e-atleti · e-marco | (già da Marco: valgono da soli) | fai | Atleti, Marco | solo per chi riprende la tappa | `/athletes/esempio` |
| E | e-calendario | Scheda di Marco | guarda | calendario | «Ecco le sue settimane.» | Avanti |
| E | e-cambia | Scheda di Marco | guarda | niente | «E se una seduta va cambiata?» bottone **Apri una seduta di Marco** | il bottone: apre la seduta col foglio di prova |
| E | e-per-chi | la seduta, foglio di prova | guarda | il foglio «Per chi» intero, titolo compreso | «Solo per lui, o per tutto il gruppo?» | Avanti |
| E | e-fine | la stessa seduta (il foglio si chiude) | guarda | niente | «Adesso sai programmare.» «Ora tocca agli atleti veri…» Invita un atleta / Fatto | un bottone: tutti e due chiudono il capitolo come fatto |

Salta passo: B senza workout e b-allenamento → c-libreria; tutta la C fino a c-giorni e
tutta la D → e-cambia (senza settimana non c'è niente da assegnare).

«Invita un atleta» (azione `codice`) chiude la guida e apre Impostazioni con i codici invito.

## Revisione UX (21/12/2026, principi di `/ux-principles`)

Fatto:
- **Giro della barra da 5 a 3** (#11 Hick, #13): tolti «Crea» e «Atleti», doppioni dei passi 7 e 9 dove si
  toccano davvero. Capitolo 1 da 25 a 23 passi.
- **Benvenuto onesto**: non più «in due minuti» (sono 23 passi), ma «pochi minuti» e cosa si fa.
- **Marco presentato per quello che serve** (#17): «gli manderai il tuo primo workout», non «aprilo quando
  vuoi»; il passo 7 non lo anticipa più.
- **La fine dice il traguardo** (#58): «Il tuo primo workout è arrivato a Marco.»

Capitolo 2, rifatto lo stesso giorno:
- **Niente pagine che si aprono da sole** (#38): A, B, C, D ed E arrivano dove servono dalla barra
  (Libreria → Modelli → la scheda). Restano due aperture, e partono da un bottone che dice dove porta
  (#17): «Apri il workout» e «Apri una seduta di Marco».
- **Introduzione da quattro «Guarda» a uno** (#13): «Tre modelli, uno dentro l'altro».
- **«Assegna ora» al posto di «Lo faccio dopo»**: salva e porta dritti all'assegnazione; prima si
  finiva in Home e la guida riapriva Modelli da sola.
- **«Eccolo fra i tuoi allenamenti» si guarda**: aprirlo e mostrare Assegna erano due passi in più.
- **Uscire dal builder durante il tutorial** non chiede più «Uscire senza salvare?» sulla voce della
  barra che la guida fa toccare (`CreateWorkout`, `handleLinkClick`).
- **La fine resta sulla seduta di Marco** e chiude il foglio di prova, invece di tornare indietro.

Prova nel browser della guida della settimana (21/12/2026, telefono), da Settimane a «Per chi?»:
- **Mercoledì «da zero» finiva in «Dati mancanti»**: il fumetto accendeva subito Salva workout su
  una corsa senza fasi. Ora accende **Aggiungi la prima fase** e, nel foglio «Nuova fase» (che copre
  tutto), **Aggiungi fase**; poi Salva. Gli stessi due tasti valgono per lunedì e venerdì, per chi
  torna a Categorie e sceglie Corsa.
- **Venerdì porta a «Da un allenamento salvato»**, non a una disciplina (builder vuoto).
- **Una seduta lasciata «Da completare»** (uscendo dal builder senza salvare) fermava Avanti, e il
  messaggio «Completa o togli le sedute vuote» finiva sotto il fumetto: ora c-salva mostra prima la
  seduta vuota (`seduta-vuota`) e dice di toglierla con la X o di completarla.
- **Ripreso dentro la guida** (app chiusa a metà, poi «Riprendi») il tutorial restava invisibile su
  «Tocca Libreria»: la strada per Modelli e «Nuovo» valgono già fatti nella guida, e il regista
  riprova anche l'ultima schermata della guida (`settimana-passo`), non solo le sedute. Riparte dal
  giorno da riempire.
- Testi: tolto «Gli altri giorni sono riposo» (la pagina lo dice già sopra), «30 minuti facili»
  diventato «una corsa facile basta» (la fase nuova dura 10 minuti).

Prova nel browser della tappa D e della fine (21/12/2026, telefono), da «Per chi?» a «Invita un atleta»:
- **«Già in calendario» dopo lo spostamento** indicava il lunedì appena svuotato («il nuovo si
  aggiunge», ma lì non c'era più): ora viene prima di d-sposta.
- **Il giorno nuovo restava fuori vista**: dopo lo spostamento si scendeva dritti ad «Assegna». Passo
  nuovo d-spostata, che accende la seduta spostata (`spostata` di `Riproponi` → `MeseRiproposta`).
- **Tornando su Assegna con una bozza** il tutorial la dava per persa («Torniamo al passo»): ora
  d-per-chi accende «Continua la bozza» (bozza per Marco) o «Ricomincia» (per un altro atleta o
  scaduta: mai assegnare a un atleta vero per sbaglio). Il regista riprova anche `riproponi-passo`.
- **Il fumetto copriva il titolo del foglio di prova**: `per-chi-foglio` sta sul foglio intero
  (`guida` di `CorniceFoglio`).
- Testi: «Per chi?» e lo spostamento dicono il tasto acceso; la fine non dice più «mandagli».
- Visto funzionare: dopo «Assegna» i 16 workout arrivano a Marco e la sua pagina si apre su «Ecco le
  sue settimane»; «Invita un atleta» apre i codici e segna il capitolo fatto.
- Nota sulla prova: nel server di prova, copiare file mentre la pagina è aperta può rompere il
  contesto dell'utente («Qualcosa si è rotto», `useAuth` vuoto) o lo stato del tutorial. Non è l'app:
  si riavvia il server.

Prova nel browser delle tappe A e B (21/12/2026, telefono), con e senza il workout del capitolo 1:
- **L'allenamento salvato aveva il blocco due volte**: prima si provava il blocco salvato
  (inserendolo nel workout), poi si salvava l'allenamento, che se lo portava dentro
  («EMOM ogni 1:00 × 10 + EMOM ogni 1:00 × 10»). Ora l'allenamento si salva prima, e la prova
  del blocco viene dopo e non si salva (si esce dalla barra).
- **Testi per tasto** in b-blocco, b-allenamento, b-dai-modelli e b-tipo: col foglio aperto il
  fumetto dice «Il nome è già pronto: cambialo se vuoi, poi tocca Salva.», coi tempi del WarmUp
  aperti «Regola i tempi, se vuoi, poi tocca Aggiungi blocco.» (prima ripeteva «Tocca WarmUp»).
- Benvenuto: «Prima, dove sono.» diventa «Prima vediamo dove stanno i modelli.».
- Visto funzionare: A (Libreria → Modelli → i tre modelli visibili sotto il fumetto); B dal
  workout del capitolo 1 e B da zero (+, Hyrox, WarmUp), fino a «Eccolo fra i tuoi allenamenti.»
  sulla card appena salvata; l'uscita dal builder non chiede niente.

Prova nel browser del capitolo 2 sul PC (21/12/2026, finestra 1440×900), da «Inizia» a «Fatto»:
- **I fogli si aprivano dal basso, larghi quanto lo schermo** (le Settimane, «Aggiungi seduta»,
  «A chi vale la modifica?»): `CorniceFoglio` senza `laterale` ora guarda `html.desktop` e sul PC
  apre il foglio a destra. Chi vuole il foglio dal basso anche sul PC passa `laterale={false}`.
- **«Salta» copriva la X dei fogli laterali** (in alto a destra): va a sinistra anche quando lì c'è
  un `aria-label="Chiudi"` visibile (`chiudiSottoSalta` di `CorniceTutorial`). A sinistra copre
  l'etichetta «PROVA» della demo e un pezzo del logo: lasciato così.
- **e-calendario non accendeva niente**: sul PC la scheda di Marco non aveva il calendario
  (il PC mostra `ProgrammaMese`, che Marco non ha perché scrive nel database). Ora Marco sul PC ha
  `CalendarioCompletoAtleta` in cima, con `calendario-atleta`.
- **«Assegna» e «Annulla» larghi 1400 px** sotto la griglia del mese: sul PC sono larghi 384 px, al centro.
- Visto funzionare: a-benvenuto dalla card della Home; «Modelli» nella barra in alto (niente passi
  Libreria/Allenamenti); B intera fino a «Eccolo fra i tuoi allenamenti.»; C con lunedì, mercoledì
  (Corsa, una fase) e venerdì (due sedute) fino a «Assegna ora»; D con le colonne «Sett. N»,
  «Già in calendario», ⋯ → «Sposta in un altro giorno» nel foglio laterale, «Eccola nel giorno nuovo.»
  sulla seduta di martedì; Assegna porta 16 workout a Marco; E fino a «Adesso sai programmare.» e
  «Fatto», che segna il capitolo fatto.

Prova nel browser del capitolo 1 sul PC (21/12/2026, finestra 1440×900), da «Benvenuto» a «Più tardi»:
- **La striscia del foglio «Scegli esercizio» era larga quanto la finestra** (1.416 px) e, scelto il
  movimento, copriva proprio «Aggiungi esercizio» («gigantesca, tutto sbagliato», il committente).
  Ora la striscia sta dentro il foglio laterale (`latiStriscia` di `CorniceTutorial`) e sopra il suo
  piede anche quando il piede compare dopo (`usePiedeFoglio`: prima la misura restava a zero, perché
  sul PC niente ridisegnava la guida).
- **Testi**: Marco è «solo su questo computer»; sul PC «Tocca Crea workout, il tasto giallo in alto.»;
  coi tempi del blocco aperti il fumetto non ripete più «Tocca EMOM» (`testoPer`, vale anche sul telefono).
- **La pillola «Salta» in alto** non c'è più quando il fumetto ha già un'uscita («Salta» del
  benvenuto, «Più tardi», l'ultimo passo): al benvenuto era un doppione, sulla vista atleta copriva
  il titolo della fascia «Così lo vede il tuo atleta».
- «Eccolo nel calendario di Marco» funziona sul PC grazie al calendario di Marco aggiunto nella prova
  del capitolo 2 (prima sul PC non c'era).
- Visto funzionare: barra in alto (Home, Calendario, Modelli), iniziali → Impostazioni con «Salta» a
  sinistra, Codici invito, Atleti nella barra in alto, Marco, «Crea workout», Hyrox, il builder a due
  colonne, i fogli laterali del blocco e dei movimenti, IA spenta, Salva, Assegna (finestra al centro),
  Marco, Procedi, Conferma, l’avviso «Assegnato a Marco», Atleti, Marco, il calendario, la vista atleta.
- Visto e lasciato: se il capitolo 1 si rifà lo stesso giorno, Marco ha più workout oggi e la sua Home
  mostra il primo, non quello appena assegnato. Nel foglio «quando» il fumetto copre l'avviso sul carico.
- **«Così lo vede il tuo atleta» sul PC era larga quanto la pagina** (576 px, «gigante», il
  committente) e la sua barra fissa copriva quella del PC. Ora sul PC `HomeEsempio` sta in uno
  schermo da telefono di 390 px al centro (`data-schermo-telefono`), con la riga del titolo sopra.
- **La card di Marco sulla sua scheda**: sul PC «Guarda come lo vede l'atleta» era una fascia gialla
  larga quanto la pagina. Ora `CartaEsempio` (prop `desktop`) è una riga: testo a sinistra, «Nascondi
  l'atleta di esempio» e il bottone giallo a destra, alla loro misura.

### Prova nel browser della scheda di Marco sul PC (21/12/2026, 1280×800)

- Giro fatto: testata, card di Marco, calendario completo, «Come sta andando», «Oggi», storico,
  record, prossimi; «Assegna» (foglio al centro), «⋯» → Report settimanale, una casella del
  calendario → la seduta in sola lettura.
- **Il «⋯» sul PC apriva il foglio dal fondo dello schermo**, lontano dal tasto e largo 600 px per
  una voce sola. Ora `MenuScheda` con `ancora` (il rettangolo del tasto) è una tendina sotto il
  tasto, come «Altro» della barra del PC; si chiude con Esc o con un clic fuori. Vale per la
  scheda atleta e per la scheda workout, solo sul PC.
- **La seduta di Marco mostrava «Vocale per Marco · Tocca per registrare»** (anche sul telefono):
  la registrazione sarebbe andata nello storage e su una riga di `athlete_workouts` che non esiste.
  Ora il pannello non c'è per i workout di esempio (`esempioW`).
- Visto e lasciato: «Prossimi allenamenti» sta nella colonna sinistra e lascia vuota la destra per
  molti schermi (39 righe); i doppioni (Zone 2 Run due volte il 30/12) sono le assegnazioni fatte
  rifacendo il capitolo 1, salvate sul dispositivo.
- Nota sulla prova: copiare file nel server di prova a pagina aperta svuota il contesto dell'utente
  (`useAuth` null): il builder esce con la grafica del telefono e il capitolo 1 riparte dal benvenuto.
  Non è l'app: si riavvia il server.

### a-tre sul PC (21/12/2026)

- Il committente: sul PC il passo dei tre modelli non diceva che Allenamenti, Settimane e Sezioni si
  scelgono nel menu a sinistra. Ora il passo accende `[data-guida="modelli-tipi"]` (la `nav` «Tipi di
  modello» di `Modelli.jsx`, solo PC) e il titolo dice «Qui a sinistra». Il testo resta uguale: col
  «a sinistra» dentro passava i 90 caratteri del fumetto.
- Visto nel browser: riquadro giallo sulle tre voci, fumetto sotto; la freccia porta a b-riapri.

### Durante la guida si tocca solo ciò che indica (21/12/2026)

- Il committente: «se clicco dietro posso cliccare, ma dovrei poter cliccare soltanto sui tasti
  indicati». Nei «guarda» la pagina sotto restava viva (anche il tasto in luce). Ora ogni «guarda»,
  anche con `velo: false` (a-tre, fine del capitolo 1), ha un pannello trasparente su tutto lo
  schermo (`[data-blocco]` in `CorniceTutorial.jsx`): si toccano solo il fumetto e «Salta».
- Restano liberi, apposta: i «fai» `libero` (il coach scrive), il tasto che non si trova (lo si
  cerca: mai bloccati), la `pausa` dopo il salvataggio (la guida non è a schermo).
- Visto nel browser: dietro il benvenuto «Atleti» e «Tutti» non fanno niente, «Iniziamo» sì; al passo
  Home «Calendario» non fa niente, «Salta» apre la conferma; al passo delle iniziali il clic fuori non
  fa niente e il cerchio porta a `/settings`.

### Niente «di prima» nel capitolo 2 (21/12/2026)

- Il committente: il capitolo 2 può partire giorni dopo il primo, e «Partiamo dal workout di prima» non
  ha senso. b-riapri ora dice «Partiamo dal tuo primo workout.» / «Quello che hai mandato a Marco…».
- Anche c-lunedi diceva «quello di prima» / «l'allenamento di prima» (la tappa B si può riprendere un
  altro giorno): ora «un tuo allenamento», «un allenamento che hai salvato», «i tuoi allenamenti».
- Un test di `Capitolo2.test.js` controlla che nessun testo del capitolo 2 dica «di prima» o «salvato prima».
- Poi (stesso giorno): il capitolo 2 si apre anche senza aver fatto il primo, quindi né «primo workout» né
  Marco dati per noti. a-benvenuto presenta Marco («…a Marco, l'atleta di esempio. Si parte dai modelli.»),
  b-riapri dice «Partiamo da un tuo workout.» / «Lo apri e ne salvi dei pezzi come modelli. Il workout non cambia.»

### Prova del capitolo 2 senza il capitolo 1, anteprima e riepilogo (21/12/2026)

- Coach nuovo (stato del tutorial e Marco tolti): benvenuto con Marco presentato, a-tre, b-crea → b-tipo
  (workout nuovo), blocco e allenamento salvati, ritrovati in Modelli; C, D ed E come sempre. Marco ha già
  le sue settimane fisse anche senza capitolo 1, e la sua card spiega che è un esempio.
- ⚠️ Per riprovare la C: una bozza vecchia (`pushfit_scheletro_in_modifica_nuovo`) fa ripartire la guida
  dai giorni già riempiti. Va tolta prima della prova.
- Il committente: «voglio sempre vedere un attimino un'anteprima e poi diventa più scuro». Ora ogni passo
  che segue un «fai» (il tocco ha cambiato lo schermo: un foglio, la stessa pagina con altro dentro)
  aspetta PAUSA_PAGINA_MS senza velo né fumetto, poi il velo scende in 700 ms. Dopo un «guarda» (si è
  toccato «Avanti», lo schermo è lo stesso) niente attesa (`dopoUnFai` in `CorniceTutorial.jsx`).
- «Non ho visto il recap completo della settimana prima di Assegna»: c-salva si è diviso in c-avanti,
  c-riepilogo (accende tutta la settimana, `data-guida="settimana-riepilogo"` in `GuidaScheletri.jsx`) e
  c-salva («Assegna ora»). Visto nel browser: dopo Avanti la settimana pulita, poi accesa, poi il bottone.

### Testi riletti con /ux-principles (21/12/2026)

Regole usate: il titolo dice l'azione e il tasto si nomina come è scritto (Riconoscimento, 12); il testo dice
cosa succede dopo il tocco (Feedforward, 17); mai due tasti scambiabili («Salva workout» e il segnalibro);
niente parole che il coach deve decifrare. Cambiati:
- assegna (cap. 1): «Scegli a chi mandarlo.» → «Tocca Assegna: scegli tu a chi mandarlo.» (non diceva il tasto).
- marco-apri: «Fatto: è di Marco.» / «Andiamo a vederlo dal suo lato.» → «Fatto: Marco ce l'ha.» / «Ora lo
  ritroviamo nella sua scheda: tocca Atleti.» («dal suo lato» faceva pensare alla vista atleta, che viene dopo).
- a-benvenuto: «Prima: i modelli.» → «Si parte dai modelli.»
- b-blocco / b-allenamento: «…come modello» nei titoli; «Ora salva tutto l'allenamento» si scambiava con
  «Salva workout», accanto. Il testo del segnalibro dice dove finisce: «lo metti fra i tuoi allenamenti».
- c-settimane: «Apri Settimane.» (era lo stesso titolo di c-libreria, «Ora la settimana tipo.»).
- c-da-settimana: «puoi partire da questa» (quale?) → «con questo tasto riparti da una settimana già fatta».
- c-avanti: «Salva la settimana.» → «Rivedila tutta.» (Avanti non salva: salva «Assegna ora»).
- d-da-quando: «è già impostato così» → «Parte lunedì prossimo, per 4 settimane: va già bene così.»
- d-sposta: «Per esempio lunedì su martedì» → «Prova a spostare il lunedì: tocca ⋯ sulla sua seduta.» e
  «Scegli un giorno, per esempio martedì: la seduta si sposta lì.»
- e-per-chi: «Se la settimana è di un gruppo, quando salvi una modifica scegli: solo lui o tutti.»

- d-sposta: «Sistema il mese, prima di assegnarlo.» → «Sposta una seduta in un altro giorno.» (imperativo come gli altri titoli, dice l'azione e dove porta; «Un giorno non va?» non era italiano naturale).
- d-da-quando: «Da quando, e per quanto.» / «…è già impostato così» → «Scegli l'inizio e la durata.» / «Si parte lunedì prossimo, per 4 settimane. Per ora va bene così: tocca Prepara il mese.» (il titolo era un calco delle due etichette, non una frase). Il fumetto sta sotto il bottone (`fumetto: 'sotto'`): sopra copriva date e settimane.
- d-assegna, menu aperto: «Tocca Assegna: scegli tu a chi darla e da quando.» (prima ripeteva «Tocca ⋯»).
- e-atleti: «Tocca Atleti.» → «Tocca Atleti nella barra in alto.» (PC) / «…in basso.» (telefono), come nel capitolo 1.
- e-per-chi: `pausa: 1500`. Il foglio «A chi vale la modifica?» arriva dopo la seduta: senza attesa il fumetto compariva da solo in fondo alla pagina e poi saltava sul foglio (prova della tappa E sul PC, 21/12/2026).

### Prova del capitolo 2 sul telefono (21/12/2026)

Tutto il capitolo, da coach senza capitolo 1, fino a «Fatto»: funziona. Cambiati:
- c-venerdi: `fumetto: 'sotto'`, perché sopra copriva la prima seduta appena salvata.
- c-settimane: torna il titolo «Ora la settimana tipo.». Sul telefono c-libreria e c-modelli si saltano (si è già
  in Modelli), quindi «Apri Settimane.» apriva la tappa senza dire cosa si fa. Il testo di Settimane ora è
  «Tocca Settimane: lì crei e ritrovi le settimane tipo.» (prima ripeteva il titolo).
- Modelli: «…ci sono sezioni, allenamenti e settimane che salvi.» diventa «…lì trovi sezioni, allenamenti e
  settimane salvati.»
- b-categoria: «Scegli Hyrox.» / «Tocca Hyrox.» (doppione) diventa «Un workout Hyrox con un blocco basta: tocca Hyrox.»
- b-blocco: «il segnalibro su un blocco» diventa «del blocco»: di blocchi ce n'è uno.
- d-per-chi: «Per chi?» diventa «A chi la assegni?». d-da-quando: «Controlla l'inizio e la durata.», perché il
  testo dice «va già bene così» e «Scegli» lo contraddiceva. d-conferma: «Ora assegnalo.» diventa «Ora assegna
  il mese a Marco.». seduta-menu: «Prova con quella del lunedì: tocca ⋯ sulla seduta.»
- c-riepilogo sul telefono non stava tutto nello schermo (sette giorni a schede), e il fumetto copriva il secondo
  venerdì e il sabato. Corretto lo stesso giorno: il passo 4 della guida usa `SettimanaCompatta`
  (`SettimanaScheletro.jsx`), una riga per giorno. Riprovato sul telefono: i sette giorni stanno sotto il fumetto.

### Review UX di Modelli e della settimana, controllata sul tutorial (21/12/2026)

Le modifiche sono in `scheletri.md`. Sul tutorial:
- «Salva seduta» nel builder della seduta è già nei testi di c-lunedi, c-mercoledi e c-venerdi. b-allenamento
  dice «Salva workout», ed è giusto: lì si usa il builder normale.
- Lo spostamento non chiede più conferma: d-sposta finisce allo spostamento, poi c'è l'avviso «Spostata a…».
  Visto sul telefono e sul PC.
- La barra fissa di Assegna: il fumetto di d-conferma sta sopra il bottone, sia sul telefono sia sul PC.
- «Annulla» o «Scarta la bozza» e le conferme «Sei sicuro?» non compaiono in nessun testo del tutorial.
- c-avanti: la seduta vuota ora sparisce da sola; `seduta-vuota` resta solo come rete.
- Giro 4, la settimana in modifica (`ScheletroModifica`, «Modifiche scartate» al posto di «Uscire senza salvare?»):
  il tutorial passa dalla guida e nessun testo cita quella conferma. Controllati anche tutti i `data-guida` usati
  dal capitolo 2: esistono ancora tutti.
- Venerdì sul telefono, riprovato: con il fumetto sotto si vedono la prima seduta salvata e l'avviso «Seduta
  salvata nella settimana». Il fumetto finisce sopra l'avviso, senza toccarlo.

### Testi riletti a schermo sul telefono, tappe A, B e D (21/12/2026)

Ripercorse sul telefono A, B (da Hyrox fino a «Eccolo fra i tuoi allenamenti») e D (fino ad Assegna, senza assegnare).
Cambiati:
- b-categoria: «Un workout Hyrox con un blocco basta: tocca Hyrox.» sotto «Scegli Hyrox.» era ancora un doppione:
  ora «Per questa prova basta un workout Hyrox con un blocco.»
- b-tipo: il titolo «Scegli il tipo.» restava anche sopra i tempi del blocco: ora «Il tuo primo blocco.»
- b-allenamento: «Ora l'allenamento intero, come modello.» → «Ora salva l'allenamento intero.»
- b-libreria: «Ora cerchiamo l'allenamento nei modelli.» → «Ora ritroviamo l'allenamento nei modelli.»
- d-assegna, menu aperto: «Tocca Assegna: scegli tu a chi darla e da quando.» → «Tocca Assegna, poi scegli a chi darla e da quando.»
- d-sposta: «Sposta una seduta in un altro giorno.» → «Sposta una seduta.»: il testo del secondo fumetto è
  «Tocca Sposta in un altro giorno.» e il titolo lo ripeteva.
- Visti e lasciati: «Controlla l'inizio e la durata.» (fumetto sotto, date visibili), «A chi la assegni?», «Prova con
  quella del lunedì», «Ora assegna il mese a Marco.» (il fumetto sta sopra la barra di Assegna).
- Solo nei dati di prova: con molte settimane salvate, il fumetto di d-assegna copre la scheda della settimana in fondo
  alla lista. Un coach vero al tutorial ne ha una sola, in cima.

### Capitolo 1 sul telefono (21/12/2026)

Percorso tutto, dal benvenuto a «Più tardi»: il capitolo risulta fatto, il workout arriva a Marco e si vede nel suo
calendario e nella sua Home. Cambiati:
- tipo: il titolo «Scegli il tipo.» restava sopra i tempi del blocco: ora «Il tuo primo blocco.» (come b-tipo del capitolo 2).
- assegna: «Tocca Assegna: …» nominava una parola che sul telefono non c'è (il tasto è un quadrato con l'icona delle
  persone). Ora «Tocca Assegna ad atleta, il tasto con le persone.»: il nome è quello scritto sul PC.
- assegna-oggi: «Per oggi va bene.» si leggeva come «per oggi può andare»: ora «Lo assegni per oggi.»
- Visti e lasciati: tutti gli altri. Nel foglio dei movimenti, con il movimento già scelto, il fumetto dice ancora
  «Scegli un movimento, poi tocca Aggiungi esercizio.»: è giusto anche lì, perché il secondo pezzo è quello che resta.

### Gli inviti si mostrano in Atleti (21/12/2026)

In Atleti c'è il tasto «Invita» (PC: «Invita atleta»), con il QR e la fascia «In arrivo». Il capitolo 1 non passa
più da Impostazioni → Codici invito: tolti i passi `impostazioni` e `codice`, al loro posto `invita` (guarda, sul
tasto, `data-guida="invita-atleta"` in `AtletiUI` e `AtletiDesktop`) subito dopo `atleti`. Ventidue passi.
Alla fine del capitolo 2 «Invita un atleta» porta a `/athletes?invita=1`, che apre già il foglio «Invita»
(prima `/settings?codici=1`). Il testo di e-fine: «…mandagli il tuo invito e si iscrivono da soli.»


### Dove sta «Salta» (21/12/2026)

Il committente: sul telefono a volte i tasti da premere finivano sotto «Salta». Prima la pillola si spostava a
sinistra solo se in alto a destra c'era il tasto illuminato o una X «Chiudi»; gli altri tasti della pagina (il menù
del blocco nel builder, i tasti della testata) restavano coperti. Ora decide `postoSalta` di `CorniceTutorial`:
in alto a destra se lì non c'è nessun tasto (bottoni, link, campi; il tasto illuminato con 6 px d'aria), se no a
sinistra, se tutti e due gli angoli sono occupati dentro il fumetto (come già nella striscia dei fogli a tutto
schermo). Provato sul telefono il capitolo 1 intero: Home e Atleti a sinistra, builder a destra o a sinistra,
foglio Assegna e scheda di Marco dentro il fumetto; in nessun passo copre un tasto.
