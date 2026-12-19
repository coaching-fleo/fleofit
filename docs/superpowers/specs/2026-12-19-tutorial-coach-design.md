# Tutorial del coach: la guida a tasto evidenziato e l'atleta di esempio

> Progetto del 19/12/2026. Decisioni del committente prese in sessione lo stesso giorno.
>
> ✅ **Nessuna migrazione.** Tutto ciò che è finto (atleta di esempio, suoi allenamenti,
> assegnazioni fatte nel tutorial, avanzamento del tutorial) sta **sul dispositivo**.
> L'unica modifica al database era un dato, non lo schema: l'interruttore `scheletri` di
> `funzioni_app` passato a `tutti`, eseguito a mano dal committente il 19/12/2026.
> Se durante il lavoro servisse una scrittura nel database che non sia un modello del coach,
> ci si ferma e si chiede.

## Perché

Il committente si è iscritto come coach di prova e non ha ricevuto **nessuna** guida: dopo
l'iscrizione l'app porta in Home e basta. L'unica guida esistente, «Il tuo primo scheletro»,
si apriva solo con l'interruttore `scheletri` acceso, che era su `admin`.

Serve una procedura **come nei videogiochi**: lo schermo si scurisce, si accende solo il tasto
da premere, un fumetto dice cosa fa, e il coach impara facendo. Sempre saltabile.

## Decisioni del committente (19/12/2026)

1. **Guida a tasto evidenziato**, che «forza un po'»: dove il coach deve fare qualcosa, il resto
   dello schermo non si tocca. «Salta» sempre visibile.
2. **Modelli spiegati molto bene**, non di corsa: Allenamenti, Settimane, Sezioni. **La creazione
   della settimana tipo è la cosa più importante.**
3. **Via locale**: nessun atleta di prova nel database (con tanti coach sarebbero tante righe
   finte; un atleta condiviso farebbe vedere a ogni coach i workout degli altri).
4. **Atleta di esempio permanente**, solo sul dispositivo, con allenamenti **finti** già dentro.
   Il contenuto lo decide il committente (qui sotto ci sono i segnaposto).
5. **Si può nascondere**, scelta locale; si fa ricomparire da Impostazioni.
6. **«Guarda come lo vede l'atleta»**: sì.
7. **Interruttore `scheletri` a `tutti`**: fatto il 19/12/2026.
8. **Capitoli**: scelta lasciata a Claude → **due**, come al §3.

## 1. Il meccanismo della guida

### 1.1 Come appare
- **Velo** scuro (`bg-black/85`, come le modali) su tutto lo schermo, con un **buco** attorno al
  tasto evidenziato (riquadro arrotondato con un bordo giallo brand che pulsa piano).
- **Fumetto** accanto al buco: titolo corto in `font-black`, una o due righe, in basso a destra il
  contatore della tappa («2 di 6»). Stile delle card dell'app (`#1e1e1e`, `rounded-3xl`).
- In alto a destra, sempre: **«Salta»**. Su Android il tasto indietro di sistema vale «Salta»
  dopo una conferma (`indietroAndroid.js`: il bottone deve dire esattamente «Salta» → serve un
  `aria-label="Chiudi"` o un'aggiunta alla lista; da decidere nel piano).
- Conferma di «Salta»: «Vuoi saltare la guida? La ritrovi in Impostazioni.» → «Salta» / «Continua».

### 1.2 Due tipi di passo
- **Passo «fai»**: il buco è l'unico punto toccabile; il tocco passa al tasto vero dell'app e la
  guida va avanti quando succede la cosa (la rotta cambia, il foglio si apre, il salvataggio
  riesce). Non quando si tocca il buco: quando **la cosa è successa**.
- **Passo «guarda»**: niente blocco. Il fumetto ha «Avanti», il resto dello schermo resta
  toccabile ma la guida non si muove finché non si preme «Avanti». Si usa per le spiegazioni
  e per i tasti da conoscere ma non da premere ora (es. «Parti da una settimana salvata»).
- **Passo «libero»** (aggiunto in corso d'opera, 19/12/2026): un «fai» dove il coach scrive da sé (la
  guida delle settimane, il builder): niente velo che blocca, il tasto ha solo l'anello; il passo
  finisce come gli altri «fai», quando la cosa è successa.

### 1.3 Come si trova il tasto
Ogni tasto coinvolto riceve un attributo **`data-guida="<nome>"`** (es. `data-guida="nav-crea"`).
La guida legge la posizione con `getBoundingClientRect`, la rilegge a scorrimento, ridimensionamento
e cambio di tastiera, e porta il tasto in vista (`scrollIntoView` morbido) prima di accendere il buco.
- Se il tasto non c'è entro qualche secondo (schermata cambiata, rete lenta): il fumetto dice
  «Non trovo il tasto: continua tu, ti aspetto qui» con «Salta questa tappa». Mai bloccare il coach.
- Telefono **e** desktop: i passi indicano il nome del tasto, non la posizione, quindi valgono per
  tutte e due. Dove un tasto c'è solo su una delle due (navbar del telefono, `BarraAlta` sul PC)
  il passo ha due nomi.

### 1.4 Dove vive il codice
- Un motore piccolo e puro in `src/lib/tutorial.js` (passi, stato, regole di apertura, avanzamento),
  coperto da test.
- La presentazione in `src/components/tutorial/` (velo, buco, fumetto). Montata **pigra** da
  `App.jsx`: all'avvio entra solo un controllo di poche righe (stesso schema di `guidaVista.js`).
  ⚠️ L'avvio è a ~695,7 KB su un limite di 700: il motore e i dati finti non devono finirci.
- Avanzamento sul dispositivo: `pushfit_tutorial_<uid>` = `{ capitolo1: 'fatto'|'saltato'|null,
  capitolo2: { tappa, stato } }`.

## 2. L'atleta di esempio

### 2.1 Cos'è
- Una persona finta, **Marco**, sempre **in cima** alla lista
  Atleti con la pillola **«Esempio»** (grigia, non un colore di categoria).
- Esiste **solo sul dispositivo**, per ogni coach (`uid`). Non sta in nessuna tabella: non entra in
  conteggi, report di gruppo, «Messaggio a tutti», notifiche, Gruppi, statistiche, admin.
- Un id riconoscibile e non valido come uuid (es. `esempio`), così nessuna lettura verso il database
  può partire per sbaglio con il suo id: le schermate che lo mostrano passano dal ramo locale **prima**
  di chiamare Supabase.

### 2.2 Cosa si vede e cosa si fa
| Dove | Cosa |
|---|---|
| Lista Atleti (`Athletes.jsx`, `AtletiDesktop`) | la riga in cima, «Esempio» |
| Scheda atleta (`AthleteDetail.jsx`) | profilo, calendario, workout passati con RPE, note e gradimento, prossimi workout, il banner di una gara finta |
| Report dell'atleta (`AthleteReport.jsx`) | i suoi grafici dai dati finti |
| Scheda workout (`WorkoutDetail.jsx`) | i suoi workout fatti, **solo lettura** |
| «Guarda come lo vede l'atleta» | la sua Home finta (§2.4) |
| Assegnare | sì: workout e settimane assegnati a lui si aggiungono al suo calendario **locale** |

Cose che **non** si fanno su di lui (il tasto non c'è o dice perché): messaggi, gruppi e team,
Garmin e orologi, «Dalle note», cancellazione, codice invito, TV.

⚠️ Il rischio vero è un'azione che parte verso il database con l'atleta di esempio dentro una
selezione di più atleti (es. «Assegna» a tre persone). Regola: **l'atleta di esempio non entra mai
in una scrittura**. Le scritture si dividono prima di partire: la parte vera al database, la parte
d'esempio in locale. Un test lo controlla per ogni punto che assegna.

### 2.3 I suoi allenamenti (segnaposto, li decide il committente)
Sei settimane: le quattro passate fatte, quella in corso a metà, la prossima già assegnata. Date
calcolate **da oggi** a ogni apertura (mai date fisse: invecchierebbero).

| Settimana | Lunedì | Mercoledì | Venerdì | Sabato/Domenica |
|---|---|---|---|---|
| −4 … −1 | [Hyrox: segnaposto] fatto, RPE 6–8 | [Corsa: ripetute, segnaposto] fatto | [Gym: segnaposto] fatto | [Corsa lunga, segnaposto] fatto |
| in corso | fatto | fatto | da fare | da fare |
| +1 | assegnato | assegnato | assegnato | assegnato |

- Almeno uno **saltato**, una **nota** dell'atleta, un **gradimento**, una **nota vocale** finta no
  (servirebbe un file audio: si mostra senza).
- Una **gara** (evento) fra ~6 settimane, per il banner «Prossimo Obiettivo».
- Due risposte «Come stai oggi», una buona e una con un dolore, per far vedere il segnale al coach.
- Dati in `src/lib/atletaEsempio/` come **funzioni** (non costanti a livello di modulo: lezione di
  `sorveglia-demo`), in un chunk pigro. I contenuti finali: file a parte che il committente compila,
  nel formato del §5 di CLAUDE.md.

### 2.4 «Guarda come lo vede l'atleta»
Bottone nella scheda dell'atleta di esempio. Apre la **Home atleta vera** (`HomeAtletaUI`) con i suoi
dati finti, in una cornice con una fascia in alto «Così lo vede il tuo atleta · Chiudi». Si possono
aprire i workout; il timer si può guardare ma «Completa» non salva niente (dice «È un esempio»).
Non è l'«Anteprima come atleta» di Impostazioni: quella mostra i dati veri del coach.

### 2.5 Nascondere
- Nella scheda: «Nascondi l'atleta di esempio» → conferma → sparisce dalla lista.
- In Impostazioni, riga **«Atleta di esempio»** con l'interruttore Mostra/Nascondi.
- Memoria: `pushfit_atleta_esempio_<uid>` = `{ nascosto, assegnati: [...] }`. **Per dispositivo**:
  nascosto sul telefono, sul PC resta (accettato dal committente il 19/12/2026).
- Il capitolo 2, se l'atleta è nascosto, lo mostra lo stesso solo dentro il passo «Per chi».

## 3. I capitoli

Perché due: un tutorial bloccante di sette minuti di fila si salta, e chi salta perde proprio le
settimane. Il primo è corto e parte da solo; il secondo parte **quando il coach ha l'intenzione**.

### Capitolo 1 · «Il primo allenamento» (~2 minuti)
**Quando parte**: alla prima apertura di `/` da coach (admin no, centro no: stesse regole di
`deveAprirsi` di `guidaScheletri.js`), dopo «Collega il tuo orologio» se in quell'avvio c'è.
Anche ai coach già iscritti? **Da decidere** (§6).

| # | Tipo | Dove | Fumetto (bozza) |
|---|---|---|---|
| 1 | guarda | Home | **Benvenuto in PUSHFIT.** In due minuti crei e assegni il tuo primo allenamento. · Iniziamo / Salta |
| 2 | guarda | barra: Home, Calendario, «+», Atleti, Libreria (una alla volta) | una riga per voce |
| 3 | fai | Atleti | **Ecco i tuoi atleti.** Per ora c'è un atleta di esempio: ti serve per provare. |
| 4 | guarda | riga dell'atleta di esempio | **Toccalo quando vuoi**: ha già qualche settimana di allenamenti. |
| 5 | guarda | tasto del codice d'invito | **Così inviti i tuoi atleti veri.** Mandagli il codice o il link. |
| 6 | fai | «+» | **Crea il tuo primo workout.** |
| 7 | fai | card Hyrox | Scegli una disciplina. |
| 8 | fai | aggiungi blocco → un tipo → un esercizio | (tre passi, uno per tocco) |
| 9 | guarda | «Genera con IA» | **L'IA lo scrive per te.** Se non è ancora attiva: «Si attiva quando ti abilitiamo.» |
| 10 | fai | «Salva» | |
| 11 | fai | «Assegna» → atleta di esempio → oggi | **Assegnalo all'atleta di esempio.** |
| 12 | fai | «Guarda come lo vede l'atleta» | **Ecco cosa riceve il tuo atleta.** |
| 13 | guarda | fine | **Fatto.** Prossimo passo: programmare una settimana intera. · Più tardi / Continua |

«Continua» apre il capitolo 2; «Più tardi» lascia la card in Home.

### Capitolo 2 · «Programmare con i modelli» (~5 minuti, a tappe)
**Quando parte**: la prima volta che il coach apre Libreria → Modelli; oppure dalla card in Home
**«Impara a programmare la tua settimana»**, che resta finché il capitolo non è fatto o la card chiusa
con la X; oppure da Impostazioni.

Sostituisce l'**apertura automatica** di «Il tuo primo scheletro» (`GuidaScheletri`, da `/`): due
guide che partono da sole si pestano i piedi. La guida degli scheletri resta, ed è **il cuore della
tappa C**, con il velo sopra. «Nuovo» in Settimane continua ad aprirla senza tutorial.

Ogni tappa si salva: chiudendo a metà, si riparte dalla tappa, non dall'inizio.

**Tappa A · Cosa sono i modelli** (guarda)
Una schermata con le tre card di `/modelli`, accese una alla volta, dalla più piccola alla più grande:
- **Sezione**: un pezzo di allenamento che riusi. «Il tuo riscaldamento Hyrox.»
- **Allenamento**: una seduta intera. «Il tuo lunedì forza.»
- **Settimana**: sette giorni di sedute. «La tua settimana base.»
Riga finale: **«Le sezioni compongono gli allenamenti, gli allenamenti compongono la settimana.»**

**Tappa B · Salva una sezione e un allenamento** (fai)
1. Apre il workout del capitolo 1 (o ne crea uno, se lo ha saltato) → menu del blocco → «Salva blocco» → nome → «Salva».
2. Aggiunge un blocco → «I miei modelli» → la sezione è lì. «Pronta per qualsiasi workout.»
3. «Salva allenamento» → nome → «Salva».
4. Modelli → Allenamenti → la card appena salvata, con «Assegna» e «Salva» (guarda): «Da qui lo
   assegni senza rifarlo. Se lo cambi prima, diventa Salva e assegna.»

**Tappa C · La settimana tipo** (fai, la più guidata: una cosa per schermata)
1. Modelli → Settimane → «Nuovo».
2. **Nome e discipline**: «Settimana base», Hyrox e Corsa. «Un nome che riconosci fra sei mesi.»
3. **Giorni**: lunedì, mercoledì, venerdì. «I giorni che non scegli sono di riposo.»
4. **Lunedì da un allenamento salvato**: «Aggiungi seduta» → dai modelli → quello della tappa B.
   «Ecco a cosa serviva salvarlo.»
5. **Mercoledì da zero**: «Aggiungi seduta» → Corsa → una seduta breve. «Puoi anche scriverla qui.»
6. **Venerdì, due sedute**: il secondo «+». «Fino a tre sedute al giorno.»
7. (guarda) «Parti da una settimana salvata»: «La prossima volta parti da questa, non da zero.»
8. **Riepilogo** → «Salva». La settimana compare in Modelli → Settimane.

**Tappa D · Assegna la settimana** (fai)
1. «Assegna» sulla settimana salvata.
2. **Per chi**: l'atleta di esempio. (guarda) «Puoi sceglierne tanti insieme, o un gruppo.»
3. **Da quando**: lunedì prossimo, 4 settimane.
4. **Il mese**: una seduta → «⋯» → «Sposta in un altro giorno». «Prima di confermare sistemi
   ogni settimana.»
5. (guarda) «Già in calendario», se c'è (all'atleta di esempio lo mettiamo apposta su un giorno).
6. «Assegna» → **in locale** → il calendario dell'atleta di esempio con le quattro settimane.

**Tappa E · Cambiare una seduta assegnata** (guarda: vedi §6)
Apre una seduta dal calendario dell'atleta di esempio → cambia un esercizio → «Salva» → compare
«Solo per <nome>» / «Per tutto il gruppo» (guarda): «Così cambi un atleta senza toccare gli altri.»
Con l'atleta di esempio non si scrive niente: il foglio è mostrato, la scelta resta locale.

**Fine**: **«Adesso sai programmare.»** Primo passo vero: «Manda il codice a un atleta» (apre la
condivisione).

## 4. Riaprire e chiudere
- **Impostazioni → «Guida dell'app»**: «Il primo allenamento» e «Programmare con i modelli», ognuno
  riapribile dall'inizio. Più la riga «Atleta di esempio» (§2.5).
- Il tutorial **non parte** in anteprima come atleta, nella vista admin «Centro» e sulla TV.
  Telefono e PC sono coperti tutti e due (§1.3).
- I modelli salvati nel tutorial sono **veri** e restano. Alla fine del capitolo 2: «I modelli che hai
  creato restano tuoi.» Niente domanda «tenerli o cancellarli» (meno attrito; si cancellano da Modelli).

## 5. Test e prove
- `tutorial.js`: regole di apertura, avanzamento, ripresa a tappa, salto.
- Atleta di esempio: date sempre relative a oggi; **mai** in una scrittura (un test per punto che assegna).
- `sorveglia-demo` e il limite dei 700 KB d'avvio: i dati finti non entrano.
- Prova nel browser con `npm run demo` (coach), telefono e desktop; poi il committente sul telefono
  (memoria «Prove sul dispositivo»).

## 6. Decisioni del 19/12/2026, seconda parte
1. **Coach già iscritti**: il capitolo 1 **no**; vedono solo la card del capitolo 2 in Home.
2. **Nome** dell'atleta di esempio: **Marco** (con la pillola «Esempio»).
3. **Contenuti** dei suoi allenamenti: segnaposto nel codice (`src/lib/atletaEsempio/contenuti.js`),
   li riscrive il committente.
4. **Admin**: il tutorial non parte da solo; si riapre da Impostazioni.

### Tappa B: da dove parte (19/12/2026)
La tappa B apre **solo il workout salvato nel capitolo 1** (il suo id sta in `workoutCapitolo1` nello
stato) **oppure un workout nuovo**; mai un altro workout vero del coach. Il workout non si salva e la
bozza del builder si toglie all'uscita dalla tappa.

### Semplificazione della tappa E (decisa scrivendo il piano)
Il builder salva sempre nel database: farlo girare «per finta» sulle sedute di Marco vorrebbe una
seconda strada di salvataggio dentro `CreateWorkout.jsx`. La tappa E diventa **da guardare**: si apre
una seduta di Marco, il fumetto spiega «Cambi l'esercizio e salvi», poi compare il foglio «Solo per
Marco / Per tutto il gruppo» in modalità esempio, che non scrive niente. Da rivedere col committente.
