# Home atleta

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-octies. Il rework della Home atleta (26/08/2026)

Nasce da un design di **Claude Design** (progetto `4a238081-a3ee-4f59-ae34-100f29d55601`,
artboard `Home Atleta.dc.html`, opzione **1b**). La logica di `Home.jsx` — fetch, swipe di
completamento, modale RPE, coda offline, notifiche realtime — **non è stata toccata**: è
cambiato il JSX del ramo atleta e il modo in cui i dati vengono presentati.

### Cosa cambia, e perché
- **Un solo eroe.** L'allenamento di oggi occupa il primo schermo da solo: titolo a 29px, tre
  metadati, CTA piena. Prima arrivava dopo due schermate, con lo stesso peso visivo della card
  «Calendario» — ed è l'unica informazione per cui l'atleta apre l'app.
- **Lo slider a due slide è sparito.** Nascondeva le statistiche settimanali dietro un gesto
  che niente segnalava. Ora sono celle del bento: anello 3/5 + serie di giorni + volume/RPE.
- **Profondità vera.** Ombra proiettata neutra + hairline interna chiara. Vedi *La Regola
  della Carta Sollevata* in DESIGN.md: limita, senza contraddirla, la regola «piatto + glow».
- **Tre destinazioni tolte dalla Home dell'atleta** (Calendario, Profilo, Archivio): le prime
  due sono voci della navbar, la terza si apre dal Calendario. **Per il coach restano**: sono
  la sua unica via verso Atleti e archivio.
- **Il badge delle notifiche è un pallino, non un numero.** Il conteggio esatto lo dà il
  centro notifiche — ma vive anche nell'`aria-label` del bottone, altrimenti sparirebbe per
  chi usa VoiceOver. Il test lo verifica lì.
- **La frase motivazionale è rimasta**, come terza riga piccola dell'header: il design non la
  prevedeva, ma `getDailyMotivation` con anti-ripetizione è una funzione vera e cancellarla
  non era nello scopo del rework. Se si vuole toglierla, è una decisione di prodotto.

### ⚠️ Le tre trappole di questo codice
1. **`HeroOggi` non può avere animazioni CSS sul nodo radice.** È l'elemento su cui lo swipe
   scrive `style.transform` a ogni movimento del dito, e un'animazione con `fill: both`
   **vince sullo stile inline**: la card resterebbe ferma sotto il dito. L'entrata
   `hero-transition` sta sul contenitore, che non viene mai trasformato.
2. **La struttura del wrapper dello swipe è un contratto.** `swipeInizio` cerca il pannello
   verde con `el.parentElement.querySelector('[data-swipe-panel]')`: il pannello e la card
   devono restare fratelli dentro lo stesso `relative overflow-hidden`.
3. **`CARD`, `LABEL` e `corsia` NON sono esportate** da `HomeAtletaUI.jsx`, di proposito:
   esportare qualcosa che non è un componente fa perdere il Fast Refresh all'intero file
   (`react-refresh/only-export-components`).

### La query dell'atleta è stata allargata a 60 giorni
Partiva dal lunedì di questa settimana (`gte weekStartStr`, `limit 30`). Serie di giorni,
sparkline e RPE medio guardano **indietro**: con la vecchia finestra la serie avrebbe letto
zero ogni lunedì mattina. Ora `GIORNI_STORICO = 60` e `limit(400)`. I filtri esistenti
(oggi, prossimi, evento, settimana) sono tutti per data, quindi non cambiano.

### 🔴 Due difetti trovati SCRIVENDO i test, non leggendo il codice
Gli helper di `src/lib/statistiche.js` esistevano già ma non erano coperti. Entrambi
producevano un numero plausibile e sbagliato, cioè il caso peggiore.

1. **La serie non si spezzava mai.** La regola «un giorno di rest programmato non spezza la
   serie» era senza tetto: un atleta che si è allenato **una volta quaranta giorni fa** e mai
   più leggeva «Serie: 1 giorno», perché i trentanove giorni vuoti erano tutti rest
   programmato. Ora si attraversano al massimo `MASSIMO_REST_CONSECUTIVI = 3` giorni di fila.
2. **`mediaRpeCategoria` contava un 5 inventato.** `parseNotesAndRpe` torna `{ rpe: 5 }`
   quando il marcatore `[RPE: n/10]` non c'è — è il valore giusto per il cursore della
   modale, ma è un ripiego travestito da misura. Il guardiano `Number.isFinite(rpe)` non
   proteggeva da niente: 5 è finito. Chi non compila mai l'RPE vedeva «5» presentato come la
   propria media storica. Ora esiste **`rpeDichiarato()`** in `src/lib/rpe.js`, che torna
   `null` quando il dato non c'è.
   ⚠️ **`calcolaStatistiche` ha ancora lo stesso guardiano inerte** (`load` e
   `distribuzioneRpe`): non è stato toccato perché cambierebbe i numeri che il coach vede
   oggi, ed è una decisione di prodotto, non una correzione. Vedi BACKLOG.

## 9-duodetricies. Gli stati senza storico della Home atleta (09/09/2026)

Stesso progetto Claude Design degli altri dieci schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), documento
`codice/ISTRUZIONI-STATI-VUOTI.md`, stati **2a** (giorno 1), **2b** (prima
settimana) e **2c** (giorno di riposo). Come per gli altri: **nessun campo di
Supabase cambia forma**, nessuna query nuova, nessuna dipendenza nuova. La
logica di `Home.jsx` — fetch, swipe di completamento, modale RPE, coda offline,
notifiche realtime — non è stata toccata.

### Il problema, in una riga
La Home era scritta per un atleta che ha già uno storico, e per chi non ce l'ha
mostrava **quattro zeri perfettamente corretti**: anello 0/0, «Serie: 0 giorni»,
«Volume · RPE 0 min», e «In arrivo» vuoto. Cioè quattro numeri veri che dicono a
chi ha appena installato l'app che è **già indietro**.

### 🔴 LA REGOLA, ED È UNA SOLA
*Nessuna cella mostra uno zero. Al posto di un dato che non esiste ancora va la
cosa che lo farà esistere.* È la stessa famiglia di `rpeAtteso` che torna `null`
invece di 5 (§9-octies), del `—` di `DurataBlocco` (§9-undecies punto 2) e del
`—` della rubrica (§9-septdecies punto 3) — ma applicata a **una schermata
intera** invece che a una cella.
**Corollario:** una cella che si sbloccherà dichiara la soglia e il progresso
(«Media RPE · si accende dopo 3 allenamenti · 1/3»), e la soglia si scrive solo
quando c'è un progresso da raccontare: `0/1` è di nuovo lo zero che la regola
toglie, ed è la ragione per cui `soglia` di `CellaBloccata` è **facoltativa**.

### Cosa c'è ora
- **2a · Giorno 1** — blocco giallo «*Federico Leo* ti segue da oggi» con la
  scorciatoia al profilo, la domanda sull'obiettivo, la card per registrare il
  primo allenamento, e le tre righe di «Come funziona».
- **2b · Prima settimana** — l'anello si chiama «Settimana 1 · **iniziata**»
  invece di «completati», e la colonna destra del bento porta «Primo dato»
  (minuti, giorno e RPE di quella seduta) più la cella bloccata della media RPE.
  Sotto, `BannerObiettivoVuoto` al posto del countdown.
- **2c · Riposo** — al posto del tratteggio «Recupera le energie»: la corsia
  Running, i minuti chiusi in settimana, la card del carico con lo scarto sulla
  precedente, cosa arriva dopo, e «Ho fatto qualcosa comunque».

### ⚠️ Le nove cose da sapere prima di rimetterci mano

1. 🔴 **Il ramo del giorno 1 CHIUDE la pagina, non è una card in più.** Se
   restasse sopra l'albero esistente, sotto di esso ci sarebbero ancora i
   quattro zeri — cioè il difetto intero, con un cappello sopra. C'è un test che
   cade solo su questa forma.
2. 🔴 **`{weeklyStatus.length > 0 && …}` non proteggeva da niente**, ed è la
   ragione per cui il difetto è sopravvissuto: `weeklyStatus` nasce **già con
   sette giorni** (`useState` con inizializzatore, in cima a `Home.jsx`), quindi
   quella condizione è sempre vera. È lo stesso difetto trovato sulla Home coach
   il 28/08 (§9-nonies) sullo stesso identico stato.
3. 🔴 **`primaSettimana` si conta sui COMPLETATI, mai su `storicoAtleta.length`.**
   Quelle righe comprendono gli assegnati ancora da fare: un atleta con cinque
   allenamenti in programma e nessuno fatto ha `length === 5`, quindi con quel
   criterio uscirebbe dalla prima settimana e leggerebbe «Serie: 0 giorni» e
   «0 min». È il caso che il conteggio delle righe lascia passare, e c'è un test.
4. 🔴 **`storicoAtleta` è in ordine ASCENDENTE** (`.order('completed_date',
   { ascending: true })` nel fetch), quindi «il primo dato» è `completati[0]`.
   Il documento di design lo dava per discendente e diceva di verificarlo: con
   un solo completato `[0]` e `.at(-1)` coincidono, quindi la mutazione si vede
   solo da due allenamenti in su — il test ne usa due apposta.
5. 🔴 **`CellaPrimoDato` porta i minuti di QUELL'allenamento, non
   `weeklyStats.time`.** Il primo completato può essere della settimana scorsa,
   e allora il totale settimanale vale 0: la cella scriverebbe «0 min» sotto una
   data e un RPE veri. Il test lo prende mettendo il primo completato **fuori**
   dalla settimana in corso — è l'unica configurazione in cui le due letture si
   separano.
6. 🔴 **`minutiSettimana` misura la settimana di CALENDARIO (lunedì-domenica),
   non una finestra mobile di sette giorni.** È la correzione fatta rispetto al
   documento di design: il numero accanto a cui vive — `weeklyStats.time` — è
   calcolato su `startOfWeek(…, { weekStartsOn: 1 })`, e una finestra mobile
   avrebbe prodotto uno scarto che non corrisponde al totale sopra di esso. È la
   regola del LUNEDÌ di §9-septdecies punto 4 e §9-vicies, per la quarta volta.
   Il caso che lo prende è la **domenica precedente**, che una finestra mobile
   conterebbe dentro la settimana in corso.
7. 🔴 **`scartoMinutiSettimana` torna `null`, non lo scarto**, quando la
   settimana precedente è vuota: «+214 min sulla scorsa» su una settimana in cui
   l'atleta non esisteva è un dato finto, e la card lo omette da sé. Vale anche
   quando la settimana scorsa ha solo assegnati **non fatti**: un allenamento
   saltato non è un termine di paragone.
8. ⚠️ **`CardDomani` mostra il PRIMO in arrivo, non «domani».** Se il prossimo
   assegnato è fra tre giorni, l'etichetta «Domani» è una riga che mente e
   nessun errore la segnala: il chiamante calcola `differenceInDays` e passa
   «In arrivo».
9. ⚠️ **Il riposo programmato e «il coach non ha assegnato niente» sono la
   stessa riga nei dati.** `todayWorkouts.length === 0` copre entrambi, e non
   esiste un campo che dica «oggi è rest». La frase «È parte del piano» è vera
   nel primo caso; è la versione onesta possibile finché quel campo non c'è, e
   chi non ha **niente in assoluto** lo intercetta prima il ramo del giorno 1.

### Il nome del coach è una costante, e non poteva essere altro
`src/lib/coach.js`. Dal lato atleta il nome del coach **non è interrogabile**:
lo schema non ha un `coach_id` — i coach sono un elenco di email dentro le
policy RLS (§4-bis), cioè uno studio con un coach solo — e `athletes` si legge
solo per la propria riga o da admin. È lo stesso muro contro cui sbatte già
`CardInvitoValido` in `LoginUI` (§9-septvicies punto 1), che per questo scrive
«Il tuo coach ti ha invitato» invece di un nome. Il giorno in cui esistono più
coach, quella è l'unica riga da sostituire con una lettura vera — e
`BenvenutoCoach` funziona anche senza: senza `coach` scrive «Il tuo coach ti
segue da oggi».

> ✅ **Dall'11/11/2026 il nome è quello vero.** Col multi-coach la costante
> `'Federico Leo'` era sbagliata per chi entra col codice di un altro coach. Ora
> `src/lib/coach.js` chiede il nome alla Edge Function **`mio-coach`** (nuova,
> nessuna migrazione: legge col service role il primo coach di `coach_atleti` e
> il suo nome dalla sua riga `athletes`, e risponde solo per chi chiama). La
> risposta resta in `fleofit_coach_<uid>`; senza risposta e senza copia,
> «Il tuo coach ti segue da oggi». Mai un nome inventato. ✅ `mio-coach` (v1) e
> `send-reminders` (v73, con `registered`) **pubblicate l'11/11/2026**; prima del
> deploy la versione in linea di `send-reminders` era identica al commit `90e1bf1`.

### ✅ Dal 12/10/2026 «Fissa l'obiettivo» apre «Nuovo evento»
`CampoObiettivo` e `BannerObiettivoVuoto` aprono `NuovoEvento`, la modale del
calendario (gara HYROX dalla lista ufficiale o evento a mano): l'obiettivo nasce
come workout `Event` assegnato all'atleta stesso, e compare nel calendario e nel
`BannerObiettivo`. Nessuno schema nuovo. Il testo qui sotto è la storia di prima.

### (storia) «Fissa l'obiettivo» apriva il modale dell'allenamento libero
Un obiettivo dell'atleta **non è una tabella**: gli eventi sono workout di
categoria `Event` che assegna il coach, e una colonna nuova su `athletes` è
vietata dal congelamento dello schema (regola 0-bis). `onFissa` punta perciò a
`setAutonomousModalOpen(true)`: la card non mente — chiede una data, e una data
la si può mettere. Farlo nascere direttamente come `Event`, così che compaia nel
calendario e nel `BannerObiettivo` esistente, è la strada a costo zero indicata
dal design ed è **in BACKLOG**, non implementata.

### ⚠️ Le classi dell'entrata sono state SOSTITUITE, non copiate
Il documento di design usa `animate-in fade-in slide-in-from-bottom-2`,
scrivendo che «arriva da tw-animate-css». **In questo progetto tw-animate-css
NON è installato** e quelle classi generano zero CSS (§9-duodecies punto 1 e
§9-quindecies punto 1, verificato sul bundle: `grep -c "animate-in"
dist/assets/*.css` → 0). Sarebbe stata la terza volta che lo stesso difetto
entra da una porta diversa. Qui l'entrata è `hero-transition`, il keyframe vero
di `src/index.css`, che è esattamente «sale di 8px mentre appare».

### 🔴 Il difetto che solo la pagina a 393px ha mostrato
`CardDomani` metteva `capitalize` sull'**intera** riga di meta, e
`text-transform: capitalize` non conosce le frasi: maiuscola **ogni parola**, e
si leggeva «Gio 10 · 2 **B**locchi · 56′». Nessun test lo avrebbe preso — nel
DOM il testo è già quello giusto, a cambiarlo è il foglio di stile. Ora
`capitalize` sta sul solo nome del giorno. È lo stesso genere di difetto del
conto alla rovescia del cestino (§9-septdecies punto 7), delle quattro celle del
builder (§9-quatervicies) e della riga «Non ho un codice» (§9-septvicies).

### Il codice morto che il rework ha lasciato indietro, ed è stato rimosso
**`HeroRest`** in `HomeAtletaUI.jsx` — il tratteggio «Giorno di rest · Recupera
le energie» — non ha più chiamanti: cancellato subito invece di restare
esportato «finché questa versione non è in produzione», che è il modo in cui una
correzione ne raggiunge due su tre (§9 punto 2). Con lui è uscito l'import di
`CalendarDays`, che era suo soltanto.

### I test, e le due mutazioni che erano nate invisibili
`src/lib/__tests__/statistiche-vuoti.test.js` (16) e
`src/pages/__tests__/HomeVuoti.test.jsx` (19), tutti verificati per mutazione:
**tredici mutazioni provate, tredici prese**. Due sono state riscritte perché la
mutazione le superava, ed è la stessa lezione di §9-sexies:
- «mostra il primo allenamento come dato» nasceva con **un solo** completato, e
  lì `completati[0]` e `.at(-1)` sono lo stesso oggetto: l'ordine di
  `storicoAtleta` non era coperto da niente. Ora ne usa due, e il secondo vale
  anche come totale della settimana — così la stessa asserzione prende sia
  l'ordine sia la lettura di `weeklyStats.time`.
- «con soli assegnati e nessun completato resta la prima settimana» non esisteva:
  con il conteggio delle righe il test sarebbe stato verde e l'atleta con cinque
  allenamenti in programma avrebbe letto quattro zeri.

⚠️ **Due test storici sono stati riscritti, e per il motivo giusto.** In
`NavigazioneApp.test.jsx` il marcatore «Giorno di rest» era la prova che la Home
fosse ancora a schermo: quel finto atleta ha `athlete_workouts: []`, quindi ora
vede il **giorno 1**. In `HomeCoach.test.jsx` l'assertion «l'admin non vede il
ramo atleta» sarebbe diventata **trivialmente vera** — quella stringa non esiste
più in tutta l'app — e ora guarda «ti segue da oggi», che è ciò che il coach
vedrebbe davvero rimettendo `role === 'admin'` accanto a `role === 'athlete'`:
il suo account è escluso da chi si segue (`COACHING_ID`), quindi non ha
storico, quindi per la Home è al giorno 1.

### I file nuovi
`src/lib/coach.js`, `src/lib/statistiche.js` (tre funzioni appese:
`senzaStorico`, `minutiSettimana`, `scartoMinutiSettimana`, più
`MINIMO_PRECEDENTI` che diventa esportata — è la stessa soglia con cui
`mediaRpeCategoria` già tace, e due «3» scritti a mano direbbero «si accende
dopo 3 allenamenti» accendendola al quarto) e
`src/components/HomeAtletaVuotiUI.jsx` (sola presentazione).
`AnelloSettimana` prende due prop facoltative, `etichetta` e `stato`: i valori
numerici non cambiano, cambia solo come si chiamano.

### Cosa NON è stato fatto, e perché
- **L'obiettivo non nasce come `Event`** (vedi sopra): è in BACKLOG.
- **`fattiSettimana`/`assegnatiSettimana` non sono passate ad `AnelloSettimana`**,
  che continua a ridurle al suo interno. Sono lo stesso `useMemo` e la stessa
  sorgente, quindi non possono divergere; cambiare il contratto di un componente
  già coperto da test per risparmiare una riduzione su sette elementi è un
  rischio senza guadagno.
- **La ridondanza fra `HeroRiposo` e `CardSettimanaChiusa` è rimasta.** Sul
  riposo della prima settimana lo schermo dice «82 minuti in 2 giorni», poi
  «82 min · 2 / 3», poi l'anello «2/3»: tre volte gli stessi due numeri. Il
  disegno chiede entrambi, e nessuno dei due è sbagliato — la frase è il perché,
  la card è il dato — ma è una decisione di prodotto, non di implementazione:
  voce in BACKLOG.

---

## 9-notifica-letta. Segnare letta una sola notifica (29/10/2026)

Nel centro notifiche (atleta e coach) una notifica non letta si segna come letta **senza
aprirla**: trascinandola a sinistra oltre 80px (`SOGLIA_LETTA`) o con la spunta tonda a
destra, che è l'unico modo sul desktop. Il tocco sulla riga resta quello di prima: segna
letta e apre la rotta.

**Nell'altro senso** (29/10/2026, richiesta del committente): una già letta trascinata a
**destra** torna da leggere (fascia «Da leggere» a sinistra). Sul desktop lo fa un bottone
che compare solo al passaggio del mouse (`group-hover`, e `pointer-events-none` finché non
c'è: sul telefono non si tocca per sbaglio). Ogni riga si muove in un senso solo, quello che
cambia il suo stato. In `Home.jsx` è `segnaNotificaLetta(id, false)`. La riga d'istruzioni
dice il gesto che serve: verso sinistra finché c'è qualcosa da leggere, poi verso destra.

- **Dove sta**: `src/components/RigaNotifica.jsx` (la riga e la frase d'istruzioni
  `SuggerimentoSwipe`), `src/lib/accennoNotifiche.js`, test in
  `src/components/__tests__/RigaNotifica.test.jsx`. In `Home.jsx`: `segnaNotificaLetta`.
- **Come si scopre il gesto**: una riga d'istruzioni sopra la lista finché c'è qualcosa
  da leggere, e la prima non letta che **fa da sola un mezzo swipe** (`.notifica-accenno`
  in `index.css`) una volta per avvio dell'app, solo sul telefono. Niente localStorage:
  è una variabile del modulo.
- Aptica: `battito` quando il dito passa la soglia (in tutte e due le direzioni), niente
  al rilascio.

⚠️ Trappole:
- **Finito l'accenno la classe va tolta** (`accennoFinito`): un'animazione CSS vince sullo
  `style` in linea, e col suo `both` teneva la riga ferma a 0 sotto il dito.
- **`touch-action: pan-y`** sulla riga: senza, il primo movimento orizzontale scorre la
  lista invece di muovere la riga.
- Dopo un trascinamento il `click` del dito alzato **si ignora** (`mosso`), altrimenti lo
  swipe aprirebbe anche la notifica.
- **`shrink-0` sul contenitore della riga**: la lista è una colonna flex che scorre, e un
  figlio con `overflow-hidden` perde l'altezza minima. Con più notifiche di quante ne
  stanno nel foglio, le righe venivano schiacciate e i testi si accavallavano (visto sul
  telefono il 29/10/2026, non nel browser con le tre notifiche di prova).

## Il prossimo allenamento è sempre un workout, mai una gara (18/11/2026)

Il committente: «sul prossimo allenamento non voglio che si vedano gli eventi, solo i workout».
La card «Domani / In arrivo» (`CardDomani`) e la lista «In arrivo» (`ListaInArrivo`) leggono
`prossimiWorkout` di `Home.jsx`: i prossimi senza categoria `Event` (`categoriaDi`), i primi tre.
La gara ha già il suo banner («Prossimo obiettivo») e resta un pallino nell'anello della settimana.
⚠️ `upcomingWorkouts` invece tiene **tutto**, gare comprese, e non è più tagliato a tre: lo usa
`senzaStorico` per sapere se c'è qualcosa in programma, e una gara conta. Test: `HomeVuoti.test.jsx`.
Lo stesso vale per la card del coach «Il tuo allenamento» (`mioAllenamento.js`, `home-coach.md`).

## Il nuovo ordine (02/12/2026)

Deciso col committente (spec `docs/superpowers/specs/2026-12-02-home-atleta-ordine-design.md`,
piano `docs/superpowers/plans/2026-12-02-home-atleta-ordine.md`). Dall'alto:
1. **Testata** (`HeaderHome`): logo PUSHFIT (`<Logo altezza={28} />`) e campanella sulla stessa
   riga; sotto «Buongiorno,» (grigio) e il nome (h1) su due righe. **Usciti**: data, settimana ISO,
   frase motivazionale (`getDailyMotivation` non si chiama più dalla Home). Niente foto: si vede
   già nel profilo.
2. **I 7 giorni** (`SettimanaAtleta` → `SettimanaInVista` con `senzaElencoOggi`): con oggi scelto
   sotto i giorni non c'è niente, l'elenco compare solo toccando un altro giorno. Così la seduta
   di oggi non compare più due volte.
3. **Allenamento di oggi**: `HeroOggi` com'era (o le card di riposo).
4. **Messaggio del coach** (`cardDalCoach`), solo se non visto.
5. **Dati** (`DatiAtleta.jsx`, **pigro**): con giornate Garmin la sezione «Recupero»
   (`CardRecupero`, `proprio`); senza dati o con la lettura fallita il bento della settimana,
   che Home passa come `altrimenti`. Mentre legge non mostra niente (evita il salto), ma al
   massimo `attesaMs` (2,5 s): supabase-js non ha un tempo limite e con la rete debole la settimana
   non comparirebbe mai. Chi arriva prima fra lettura e tempo decide. Dati `fermo` (nessuna notte
   da ieri) → la settimana, non «Dati fermi» per sei settimane.
6. Poi, invariati: invito al risultato, gara in arrivo, «In arrivo», Extra.
Il test dell'ordine è in `HomeMessaggi.test.jsx` («ordine: giorni, oggi, coach, dati»).
⚠️ Un `beforeEach(() => fn.mockReset())` senza graffe restituisce il finto, e vitest lo esegue
come pulizia a fine test: con un finto che lancia, il test fallisce con l'errore del finto.

## Lo stile «Trio» (05/12/2026)

Deciso col committente su prove in localhost (spec `docs/superpowers/specs/2026-12-05-home-atleta-stile-design.md`,
piano `docs/superpowers/plans/2026-12-05-home-atleta-stile.md`). Riferimento: Bevel, «minimal ma d'impatto», su fondo scuro.
- I dati sotto l'allenamento di oggi sono la **carta Trio** (`CardTrio`): tre anelli affiancati e la frase
  nella stessa carta. **Niente emoji.** I numeri li prepara `src/lib/trioDati.js`:
  con l'orologio `trioGarmin` (Recupero = Body Battery caricata, Sonno = punteggio, Stress = media),
  senza `trioSettimana` (Fatti/assegnati, Fatica = RPE media, Di fila). Un dato che manca è «—».
- Il bento della settimana (`AnelloSettimana`, `CellaSerie`, `CellaVolume`, `CellaPrimoDato`,
  `CellaBloccata`) **non si usa più** nel ramo atleta; nella prima settimana la Fatica resta spenta
  sotto `MINIMO_PRECEDENTI` (`rpeAttiva`). `CardRecupero` resta solo nella scheda atleta del coach.
- **«Solo sotto»**: le card sotto i dati (`InvitoRisultato`, `BannerObiettivo`, le righe di
  `ListaInArrivo`) usano `CARTA_TRIO` ed `ETICHETTA_TRIO` di `stiliCard.js`. I 7 giorni e `HeroOggi`
  restano come prima, per scelta del committente. Test: `trioDati.test.js`, `DatiAtleta.test.jsx`,
  `HomeAtletaTrio.test.jsx`.

## La Home senza coach: la proposta «D» (10/12/2026)

Chi si iscrive da solo (registrazione aperta) o lo staff in «Anteprima come atleta» non ha un
coach: il giorno 1 di prima (`CardPrimoLibero` + `CampoObiettivo` + «Hai un coach?») per il
committente era «triste». Dopo tre proposte in localhost (A eroe giallo, B primi passi, C cosa
fai oggi) ha chiesto un mix di C e B, meno piatto e con il calendario **identico** a quello della
Home con coach: è la **D**, scelta il 10/12/2026 («scelgo la d»). Passaggio di consegne:
`docs/superpowers/handoff/2026-12-10-home-senza-coach/` (nella cartella di `app`).

Dall'alto (giorno 1, `vuoto && senzaCoach`):
1. `SettimanaAtleta` vera, la stessa della Home con coach.
2. «**Cosa fai oggi?**» (`CosaFaiOggi`): quattro tessere, Hyrox grande, Corsa e Palestra
   quadrate, «Altro allenamento» larga, nei colori di categoria (`coloreCategoria`).
3. «**Si comincia da qui**» (`CardPrimiPassi`): primo allenamento, obiettivo (→ «Nuovo evento»),
   orologio (→ `/profile/dispositivi`); in fondo «A 10 allenamenti arriva la tua prima medaglia».
4. «**Hai un coach?**» tratteggiata (`CardHaiUnCoach compatta`; in anteprima l'avviso «Sei in anteprima»).

**«Hai un coach?» si chiude** (21/12/2026, scelta del committente dopo una proposta basata sui principi UX):
la X (area 44×44) nasconde sia la card piena in cima alla Home sia la riga tratteggiata del giorno 1.
Torna **una volta**, dopo 30 giorni; alla seconda chiusura non torna più e resta la riga «Hai un codice
del coach?» del Profilo (`Settings.jsx`, sezione «Il tuo coach»). Dopo la X l'avviso con «Annulla» dice
dove ritrovarla (`mostraAvviso`): «Nascosta per un mese. Puoi collegarti a un coach anche dal Profilo.»,
la seconda volta «Non la vedrai più. Puoi collegarti a un coach dal Profilo.».
Il movimento (misurato fotogramma per fotogramma nella demo): la card sfuma e si stringe a 0,97 in 120 ms
(ease-in) mentre lo spazio si richiude in 240 ms (ease-in-out), **compresi i 14 px del `gap-3.5`** con un
margine negativo: la card sotto sale di 134 px senza scatto finale. Chiusa resta montata, a altezza zero e
`inert`, così «Annulla» la riapre col movimento al contrario, anche a metà corsa.
🔴 L'opacità sta sul blocco **interno**: quello esterno è figlio di `.cascata`, la cui animazione
d'entrata (`both`) tiene l'opacità ferma a 1 — la prima versione non sfumava per questo.
Regola pura e testata in `src/lib/cardCoach.js`; memoria del dispositivo `pushfit_card_coach_<uid>`
(schema congelato: su un telefono nuovo la card ricompare, ed è voluto). Senza `userId` la card non ha la X.
Scartati: ricomparsa ogni settimana (diventa rumore e si chiude senza leggerla) e «mai più» alla prima
chiusura (chi trova un coach dopo un mese non la rivede).

Le scelte fatte portandola nell'app:
- **La tessera porta la disciplina nel modale del libero**, ma il libero resta
  `{ category: 'Custom', isAutonomous: true }`: tutta l'app legge un libero come Custom
  (`categoriaDi`), e un `category: 'Running'` senza `steps` romperebbe la scheda. La disciplina
  dà la pillola colorata nel modale e il nome al titolo generato («Corsa · gio 10 dic»,
  `etichettaLibero` → `generaTitolo`), come fanno i liberi di Garmin. Niente migrazione.
  ⚠️ Quindi un libero «Corsa» **non** conta per le medaglie Runner/Hyrox/Gym/Ibrido.
- **I passi si leggono dai dati** (`primiPassi` di `src/lib/primiPassi.js`): completati > 0,
  `nextEventHome`, orologio collegato (`decidi` di `collegaOrologio.js` su `leggiStatoGarmin` +
  `statoAppleWatch`; in anteprima Garmin non si legge). 🔴 Il contatore non scrive mai «0 di 3»:
  senza passi fatti dice «**3 passi**» (`contaPassi`, la regola dello zero qui sopra).
- 🔴 **Il primo allenamento o una gara chiudono il giorno 1** (`senzaStorico`): i passi non si
  vedrebbero mai spuntati. Per questo `PrimiPassi` resta anche nella **prima settimana** di chi
  non ha un coach (`senzaCoach && primaSettimana`), finché non sono fatti tutti e tre; lì fa
  anche la domanda dell'obiettivo, e `BannerObiettivoVuoto` non c'è (sarebbe doppia).
  Dopo `MINIMO_PRECEDENTI` completati sparisce comunque: senza orologio non resta per sempre.
- 🔴 **Peso di `index`**: era 625,8 KB, oltre il limite di 620. Il giorno 1 (con e senza coach)
  è diventato **pigro** (`HomeGiornoUno.jsx` → `HomeAtletaVuotiUI.jsx`); la prima settimana e il
  riposo, che servono spesso, sono passati in `HomeAtletaRiposoUI.jsx`. Non bastava: sono pigri
  anche il modale del libero (`ModaleAllenamentoLibero.jsx`) e le righe delle notifiche
  (`RigaNotifica`, solo a foglio aperto). `index` → **616,3 KB**. `HomeChunk.test.jsx` cade se
  `HomeAtletaVuotiUI` o `RigaNotifica` tornano in testa a Home.jsx.
- Test: `HomeSenzaCoach.test.jsx` (tessere, passi veri, prima settimana, anteprima),
  `primiPassi.test.js`. Tutti visti fallire rompendo il codice.

## Compleanno e «Il tuo <anno>» (14/12/2026)
- `FestaAtleta.jsx` (pigro, primo figlio della cascata atleta, mai in «Anteprima come atleta»): nome e
  `birth_date` arrivano dalla prop `scheda`, cioè dalla riga `athletes` che `App.jsx` legge già all'avvio
  (`schedaAtleta` del contesto). 🔴 Dal 15/12/2026: prima la rileggeva da sola, una seconda lettura della stessa
  riga a ogni apertura della Home, presa da `NavigazioneApp.test.jsx`. Legge da sé solo, dal 21/12 (anticipato dal committente il 21/12/2026, prima 28/12) al 07/01, i completati dell'anno. Il giorno del compleanno
  `CardCompleanno` (chiusa = solo per quella apertura); con almeno 5 completati `CardAnno`, che apre
  `ResocontoAnno`: dal 14/12/2026 **a pagine** (proposta C scelta dal committente fra tre, in localhost): un fatto per
  pagina (`pagineAnno`), si tocca per andare avanti, l'ultima è la frase dell'anno (`GraficaFrase`) ed è quella che si
  salva o condivide (`html-to-image` pigro). Stile scelto dopo un secondo giro di proposte: **C1 «disegnata dai dati»**
  (le 53 settimane — dal 14/12 al posto dei pallini, scelta A fra tre —, anello dei mesi, barre, strada, colonne), **animata** (figura e numero crescono da zero in ~1 s, fermi con
  «Riduci movimento» e nell'immagine esportata), su un **gradiente giallo leggero**. I conteggi per mese e per settimana: `resocontoAnno().mesi` e `.settimane`. 🔴 **Il logo PUSHFIT sta in OGNI pagina** (richiesta esplicita, lo controlla
  `PagineAnno.test.jsx`). Compleanno: resta la card piccola (variante A). Le proposte scartate stanno in `../fleofit-app-prove-anno`.
  X → `pushfit_anno_visto_<uid>`. `?anno=<anno>` (la push del 31/12) apre subito il foglio.
- 🔴 **Dal 21/12/2026 `ResocontoAnno` è a SCHERMO INTERO, come una storia di Instagram** (richiesta del committente;
  prima era un foglio dal basso alto 92% con la grafica all'80%). Stessa cornice di `FoglioRecap` (`recap.md`): barre in
  cima che si riempiono e avanzano da sole (`DURATA_PAGINA` 5 s), X sopra la grafica, tocco a destra avanti e a sinistra
  indietro, **tenere premuto ferma**, trascinare giù chiude. La grafica 360×640 si allarga con `transform: scale` fino alla
  larghezza del telefono (o all'altezza libera fra testata e piede, misurata con `ResizeObserver` in `useScala`).
  L'ultima pagina (la frase) **non avanza e non si chiude da sola**: porta Salva e Condividi, sempre esportati a misura
  piena dal nodo fuori schermo. Con «Riduci movimento» niente avanzamento automatico. Test: `ResocontoAnno.test.jsx`.
- L'ultima pagina (la frase) **entra animata** (21/12/2026, il committente: «compare secca»): `GraficaFrase` con `animata`
  — in 2,6 s il titolo, le barre dei mesi che crescono una dopo l'altra, la frase un pezzo alla volta (`entrata`), il logo.
  ⚠️ Solo nella storia: il nodo fuori schermo da esportare non ha `animata`, quindi l'immagine salvata è sempre completa.
  Ferma anche con «Riduci movimento» (`useAvanzamento`). Test in `PagineAnno.test.jsx`.
- **Il passaggio fra le pagine** (21/12/2026, richiesta del committente): avanti la pagina nuova entra da destra
  (`passo-entra`), indietro da sinistra (`ritorno-entra`), le stesse di profilo e archivio (0,38 s, ferme con «Riduci
  movimento»); vale per il tocco, per le barre e per l'avanzamento da solo. Alla prima apertura niente. Il movimento sta su
  un contenitore con `key={pagina}`, la scala sul figlio: due `transform` sullo stesso nodo si pesterebbero. Test in
  `ResocontoAnno.test.jsx`.
- Logica: `src/lib/annoAtleta.js` (`annoDaMostrare`, `resocontoAnno`, `compieOggiLocale`; km e RPE `null`
  se mancano, eventi esclusi). Le push stanno in `send-reminders/compleanno.ts` (`database.md`).
  `MINIMO_ANNO` deve coincidere fra app e server: lo controlla `annoAtleta.test.js`.
- Spec `docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md`, piano `docs/superpowers/plans/2026-12-14-compleanno-e-anno.md`.


## La review UX della Home (20/12/2026)

Dalla review con i principi UX (`ux-principles`), corretti nella stessa sessione:
- **Foglio delle notifiche**: il trascinamento scrive sul nodo (`foglioNotifiche`, `trascinoNotifiche`), non
  più due `useState` a ogni movimento. Si chiude oltre un quarto dell'altezza o con uno strappo > 0,4 px/ms
  (`SOGLIA_NOTIFICHE`, `VELOCITA_NOTIFICHE`); esce in 200 ms, entra in 300. X e «Segna come lette» a 44 px.
- **Offline e sincronizzazione**: una pillola fissa sopra la navbar, non più due blocchi in cima che
  spingevano giù la Home. L'offline non pulsa più.
- **`AttesaTrio`**: la sagoma della carta Trio mentre `DatiAtleta` legge (fino a 2,5 s) e mentre il chunk
  scarica. Prima c'era il vuoto e la carta arrivando spostava «In arrivo». Misure prese dalla demo (347 px).
- **Bottoni a 44 px**: Modifica ed Elimina dell'allenamento libero, nella card e nelle righe di «In arrivo».
- **«Fatto» → «Segna da fare»**: il bottone di un allenamento completato dice cosa fa, ed è neutro. Niente
  più conferma: si torna da fare subito con l'avviso «Allenamento rimesso da fare · Annulla»
  (`DA_FARE_ATTESA_MS`, 5 s). ⚠️ La scrittura parte allo scadere o se si lascia la Home
  (`confermaDaFareRef`), così «Annulla» non deve disfare niente sul server, scarpa compresa.
- **Doppioni**: nel giorno di riposo «Aggiungi allenamento libero» esce da «In arrivo» (c'è già «Ho fatto
  qualcosa comunque»); nella Home coach «Da guardare» non ripete «Feedback da leggere»
  (`ContatoriDaGuardare senzaFeedback`), che sta già in `CoppiaAzioni`.
- **Accenno dello scorrimento**: la prima volta che la card di oggi si può scorrere, fa da sola un mezzo
  passo a destra mostrando il verde (`src/lib/accennoSwipe.js`, chiave `pushfit_accenno_swipe_<uid>`).
  Non con «riduci movimento», non sul desktop.

## La durata dell'allenamento libero (21/12/2026)

Segnalato dal committente: l'allenamento libero «metteva il tempo a caso». Non era a caso: un libero non ha
blocchi da stimare e `durataWorkout` gli dava il ripiego di **45 minuti** (`MINUTI_PREDEFINITI` di
`statistiche.js`), che la card della Home stampava come «Durata 45′», con accanto «Blocchi 0».

- **Ora la segna l'atleta**: riga «Durata (facoltativa)» nei tre modali del libero (Home →
  `ModaleAllenamentoLibero`, la scheda `WorkoutDetail`, la scheda atleta del coach `AthleteDetail`), fra Data
  e Note. Scelta fra tre proposte in localhost (righello, pillole, ruote): **C, le ruote**.
- **Si salva in `workouts.sections.durataMin`** (minuti, 1–779): nessuna migrazione. Si legge e scrive **solo**
  con `src/lib/durataLibera.js` (`durataLibera`, `conDurata`, `sezioniDaSalvare`, `testoDurata`).
  `sezioniDaSalvare` non riscrive sezioni mai lette quando non c'è una durata: perderebbe dei pezzi.
- 🔴 **Regola del committente, seconda decisione dello stesso giorno: senza durata segnata si mostra
  quella INDICATIVA, dichiarata come stima.** Prima aveva chiesto di non mostrare niente; poi, alla domanda
  sui totali, ha deciso così. `durataDaMostrare` dà la durata segnata, oppure `DURATA_INDICATIVA` (45, lo
  stesso numero che `durataWorkout` usa nei totali: card e settimana dicono la stessa cosa) con
  `indicativa: true`. Card della Home: tessera arancione tratteggiata «⚠ Durata stimata ≈45 min · Correggi ›» (non «Segna»: si
  confondeva con «Segna da fare»), che apre la modifica con le ruote già aperte (`apriDurata`, `apriSubito`). Storico/calendario
  (`metaWorkout`): «≈45 min». Esito della scheda: «durata stimata ≈45 min». È un'eccezione voluta alla regola
  «nessun numero si inventa» (CLAUDE.md §9): il numero c'è, ma detto come stima.
- **Un libero nato dall'orologio ha la durata vera** (27/12/2026, segnalato dal committente: una corsa Garmin
  diceva «Durata stimata · Correggi»). `creaLibero` di `_shared/completaAttivita.ts` scrive `durataMin` da
  `durata_s`; la scheda usa il tempo dell'orologio anche se `durataMin` manca (`durataDaMostrare(sections, minuti)`).
  Quelli già salvati: `tools/durata-liberi-orologio.sql`, ✅ eseguito il 27/12/2026 (152 su 152 con la durata). ✅ Pubblicate il 27/12/2026: `garmin-webhook`,
  `garmin-auth`, `apple-attivita`. ⚠️ Se l'attività viene modificata dopo su Garmin Connect, `durataMin` non cambia.
- La stima vale **solo per i liberi dell'atleta** (`eLibero`): un Custom del coach (archivio, settimane tipo,
  assegnato e non fatto) e le gare non hanno una seduta da stimare, lì la durata non compare.
- 🔴 **Le durate si scrivono con «h» e «min», mai con l'apice** (richiesta del committente, 27/12/2026: «durata 26′ non
  si capisce»): «26 min», «1 h 55 min», «2 h», in tutta l'app. Si scrivono **solo** con `testoMinuti` di `durataLibera.js`
  e, dove i numeri sono grandi, con `components/ValoreDurata.jsx` (unità piccole). Resta l'apice nel **codice del titolo**
  («EM 24′ @8», salvato nei workout e riletto da `separaCodice`), nei nomi automatici, nel righello e nelle ripetute.
- **Le ruote** (`RuotaInfinita.jsx`, conti in `src/lib/ruotaInfinita.js`) imitano il timer dell'iPhone:
  minuto per minuto, ore 0–12, girano all'infinito (l'elenco è ripetuto 21 volte e a ruota FERMA si
  riporta al giro di mezzo, mai durante l'inerzia), righe su un cilindro 3D che sbiadiscono, una fascia
  grigia sola per le due ruote con «ora/ore» e «min» fermi, uno scatto (`battito`) per riga, tocco su una
  riga = ci va. Scorrimento nativo con aggancio, come il Righello. 0 ore 0 min = nessuna durata.
- ⚠️ L'altezza della ruota è il diametro del cilindro (`ALTEZZA_RUOTA`): più alta lasciava una striscia
  vuota sopra e sotto.

### Un modale solo, e quello che le ruote avevano rotto (23/12/2026)

Il modale del libero era in tre copie (Home, `WorkoutDetail`, `AthleteDetail`). Ora è **uno**,
`ModaleAllenamentoLibero`, che tiene modulo e salvataggio; i conti stanno in `src/lib/allenamentoLibero.js`
(`formLibero`, `statoLibero`, `notaDaSalvare`, `salvaLibero`, `avvisaCoachLibero`). Lo usa anche il calendario
(`calendario.md`, «Il «+» dell'atleta»). Difetti trovati, con e senza coach:

- 🔴 **Con le ruote aperte il foglio era alto 770px e non scorreva**: su uno schermo da 667 la X finiva fuori in alto
  e «Conferma» era tagliato in basso. Ora testata e «Conferma» stanno ferme e scorre solo il corpo (`data-corpo`).
- 🔴 **Un libero programmato per oggi diventava «fatto» appena lo si modificava.** Lo stato cambia solo se cambia
  la **data** (`statoLibero`): stesso giorno = non si tocca. Una data futura resta «da fare», anche dalla scheda atleta del coach.
- 🔴 **La modifica dalla scheda cancellava RPE e gradimento** dalla nota: ora li conserva `notaDaSalvare`.
- La card «Domani» della Home mostra la durata segnata di un libero programmato (`metaProssimo`).
- **Fino al 24/12/2026 l'atleta non poteva cambiare titolo e durata di un libero già creato.** Stanno in `workouts`, e la policy
  «workouts modifica staff» lasciava modificare solo lo staff: la RLS non dà errore, aggiorna **zero righe**. Letto dai file
  SQL del progetto, non provato in produzione. `salvaLibero` se ne accorge (`.select('id')` → `nonCambiati`) e il modale lo dice.
  Data e note (`athlete_workouts`) si salvano. ⚠️ La demo non ha la RLS: lì sembra funzionare.
  ✅ **Corretto: migrazione applicata a mano dal committente il 24/12/2026, verifica passata**: `supabase/schema/workouts_liberi_atleta_2026-12-24.sql`, una policy
  in più, poi `tools/verifica-liberi.sql`. Provata su un Postgres locale (base di `tools/prova-centro`). Vale subito anche per le
  app già installate. Restano non correggibili i liberi inseriti dal coach al posto suo e quelli senza autore (`creato_da` nullo:
  creati prima del 16/10/2026): lì il messaggio dell'app serve ancora.
- Test: `allenamentoLibero.test.js`, `ModaleAllenamentoLibero.test.jsx`.

## «Ieri avevi…»: l'allenamento di ieri da segnare (21/12/2026)

Il seguito del promemoria della sera (`database.md`, «Promemoria che chiedono di segnare»): la push
chiede una volta sola, poi c'è questa card, dopo la card di oggi e prima di «Dal coach».
- `src/lib/segnaIeri.js` sceglie il primo allenamento di **ieri** (solo ieri: più indietro il ricordo non
  è affidabile e diventerebbe un registro di arretrati) non segnato, né gara né challenge.
- `InvitoSegnaIeri` (stile di `InvitoRisultato`) è **pigra e decide da sé** se mostrarsi: la Home è nel
  peso d'avvio, la logica no. «Sì, segnalo» passa da `toggleTodayWorkout` (lo stesso «Com'è andata?» e
  recap di oggi); «Non l'ho fatto» la nasconde solo sul dispositivo (`pushfit_ieri_nascosti_<uid>`), senza
  scrivere niente: l'allenamento resta da fare. Il titolo apre la scheda.
- `handleRpeSubmitHome` aggiorna ora anche `storicoAtleta` e il giorno giusto della settimana (prima solo
  oggi): senza, la card restava lì dopo «Fatto!».
- Test: `segnaIeri.test.js`, `HomeSegnaIeri.test.jsx`.

## Dal profilo alla Home: Challenge e «Dettagli» (21/12/2026)

Con il riordino del profilo (`scheda-atleta.md`, «9-profilo-riordinato»):
- **`CardChallengeHome`** (`src/components/challenge/`, pigra come `MedaglieHome`): il marchio
  `LogoChallenge`, «Quattro stazioni, una classifica», apre `/challenge`. Sta sotto «Le tue medaglie»,
  sopra «In arrivo», solo per l'atleta e con l'interruttore `challenge` acceso. Prima l'atleta la
  trovava solo in fondo al profilo.
- **«Dettagli»** accanto al titolo della carta Trio (`CardTrio` con `onApri`, passato da `DatiAtleta`):
  apre `/profile/andamento`, come «Tutte» delle medaglie. Senza `onApri` il titolo resta da solo.
- Test: `HomeChallenge.test.jsx`, `HomeAtletaTrio.test.jsx`.

## «Oggi» è una sezione con il titolo (21/12/2026)

Il committente: gli allenamenti di oggi «non si capisce che è una sezione a parte» (la card grande
sembrava un pezzo dei sette giorni). Ora stanno in `<section aria-label="Oggi">` con
`TitoloSezioneHome` (`HomeAtletaUI.jsx`, h2): «Oggi» a sinistra, a destra la data («Lunedì 21
dicembre») e, con più di uno, quanti sono («3 allenamenti · …», `dettaglioOggi` di `Home.jsx`). Vale
anche nel giorno di riposo. «In arrivo» usa lo stesso titolo (h3), così le due sezioni si leggono uguali.
Test: `HomeMessaggi.test.jsx` («gli allenamenti di oggi stanno nella sezione «Oggi»…»).
