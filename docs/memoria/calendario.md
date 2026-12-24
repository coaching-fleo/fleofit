# Il calendario

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-octodecies. Il rework del calendario (31/08/2026)

Stesso progetto Claude Design degli altri sette schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Calendario.dc.html`,
opzione **1b**. Come per gli altri: **nessun campo di Supabase cambia forma**.
Cambia il JSX, cambia l'ordine, e per la prima volta la pagina dice dei numeri
— con la cautela che quei numeri richiedono.

### Il problema, in una riga
La griglia occupava metà schermo e trasmetteva **un solo bit per giorno**: ci
sono pallini o non ce ne sono. Non distingueva il fatto dal programmato, non
diceva il carico, e i tre pallini da 6px si perdevano. Sopra di essa c'erano
due titoli (il logo `FLEOFIT` e il mese) e **cinque bottoni tutti uguali** —
precedente, Oggi, successivo, cerca, aggiungi — di cui l'unico irreversibile
era l'unico giallo, ma in fila con gli altri come se pesasse uguale. E le card
del giorno riempivano lo spazio con i **nomi degli esercizi** («Air Squat»,
«4 blocchi»), cioè con il contenuto — che è la ragione per cui si apre una
scheda, non quella per cui si decide di aprirla.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **La testata**: l'anno nell'occhiello in mono, il mese in grande, e due soli
   comandi — cerca e aggiungi. Il logo è sparito: in una pagina raggiunta da
   una voce di navbar chiamata «Calendario» non dice niente.
2. **La carta del mese**, che tiene insieme navigazione, legenda, griglia e
   sintesi: prima erano quattro blocchi slegati sulla pagina nuda.
3. **Celle a due livelli**: il numero e, sotto, una barra-corsia colorata per
   categoria e verde se l'allenamento è chiuso. Il mese si legge come un
   pattern di carico invece che come puntini.
4. **La fascia di sintesi**: tre numeri che dicono com'è andato il mese prima
   di doverlo leggere giorno per giorno.
5. **Il giorno scelto**: la data, quante sessioni e quanti minuti, e le righe —
   con i dati della decisione (durata, blocchi, stato, RPE) invece dei nomi
   degli esercizi.

### ⚠️ Le sette cose da sapere prima di rimetterci mano

1. 🔴 **Le prime due celle della fascia misurano lo STESSO insieme.** Per
   l'atleta la coppia dice «14 di 18 fatti, 11 ore di lavoro» — e le ore sono
   quelle dei 14. Per il coach **non esiste nessun «fatto» nei suoi dati**: la
   sua query legge `workouts`, che non ha una colonna di stato, quindi un
   «Completati» per lui leggerebbe 0 su 18 per sempre. La sua coppia dice
   «18 programmati» e le ore di quei 18. `soloCompletati` è il parametro che
   tiene i due orizzonti allineati: due orizzonti sotto un'intestazione sola
   sarebbero la bugia peggiore della fascia, perché **nessuno dei due numeri
   sarebbe sbagliato preso da solo** (è la lezione di `andamento.js`,
   §9-terdecies punto 1).
2. 🔴 **Il volume dice `≈` quando ha dovuto lasciare fuori qualcosa, e `—`
   quando non c'è niente da misurare.** `minutiWorkout` torna **`null`, non
   zero**, su Custom, Evento e sulle corse misurate in **distanza**: «18 km»
   non ha minuti finché non si assume un passo, e assumerlo vorrebbe dire
   inventarlo. Se tornasse zero, quella corsa sparirebbe dentro un «11 h» che
   ha tutta l'aria di essere completo. Il `≈` è un glifo solo, ed è l'unico
   modo di dire «questo totale è parziale» in una cella larga quanto un numero.
3. 🔴 **«Oggi» e «selezionato» sono due stati distinti e devono restarlo.** Nel
   calendario di prima erano quasi lo stesso — un riempimento pieno contro un
   grigio appena più chiaro — e all'apertura il giorno corrente spariva sotto
   la selezione. Ora oggi è un **anello**, il selezionato il riempimento giallo
   con l'ombra: coesistono sulla stessa cella senza annullarsi.
   ⚠️ L'anello non è un colore di categoria, ed è deliberato: il **bianco è già
   la corsia «Gara»**, e usarlo come riempimento della barra renderebbe
   indistinguibili «oggi» e «oggi c'è una gara».
4. 🔴 **Il bordo ambra di una riga vuol dire «DA FARE», non «riga».** Legato al
   semplice «non è chiuso», la lista del coach diventava tutta ambra — un
   allenamento di corsa incorniciato di giallo, contro la Regola della Corsia —
   e con essa spariva l'unica cosa che quel bordo doveva distinguere. Dove
   nessuno stato esiste, nessuna riga si distingue: è la risposta giusta, non
   l'assenza di una risposta.
5. **La barra si ferma a `MASSIMO_SEGMENTI = 3`, il conteggio no.** Tre
   segmenti in una cella da 43px sono già schegge, ma il numero vero finisce
   nell'`aria-label`: senza, un giorno da cinque e uno da tre sarebbero la
   stessa cella anche per chi la barra non la vede affatto.
6. **Il velo verde vale per il giorno intero, quindi pretende `every`.** Con
   una sessione su due chiusa il giorno **non** è andato, e tingerlo di verde
   direbbe il contrario. Il singolo segmento resta verde da sé.
7. **La legenda si deriva dai dati**, come i chip dell'archivio (§9-sedecies
   punto 2): una voce «Gara» in un mese senza gare è la chiave di lettura di un
   colore che non compare in nessuna cella. Sotto le due voci non compare
   affatto — con un colore solo non c'è niente da distinguere. La regola è sui
   **dati e non sul ruolo**: un `isAtleta &&` in più sulla voce «Fatto» sarebbe
   ridondante, e un guardiano che nessun caso può giustificare è il modo in cui
   la regola vera smette di essere leggibile (§9-quinquies, sul controllo di
   bordo tolto da `faseMoveUp`).

### 🔴 `border-brand/20` accanto a `CARTA_RIGA` NON fa niente — e vale ovunque
Il difetto peggiore della sessione, e **lo screenshot non lo mostrava**.
`CARTA_RIGA` porta già `border border-white/[.07]`; affiancargli
`border-brand/20` non sovrascrive nulla, perché sono **due utility della stessa
specificità** e a decidere è l'ordine nel foglio di stile. La riga «da fare»
credeva di avere il contorno ambra e aveva quello neutro.

È esattamente la trappola che `stiliCard.js` annotava già **per il raggio**
(`rounded-2xl` contro `rounded-[22px]`, §9-sedecies), ripresentata identica su
un'altra proprietà. Da qui **`CARTA_RIGA_BASE`**: l'impasto — gradiente,
hairline chiara, ombra — **senza** il bordo, così il contorno lo dichiara il
chiamante una volta sola invece di provare a sovrascriverlo.
`CARTA_RIGA = CARTA_RIGA_BASE + border-white/[.07]`, quindi nessun chiamante
esistente cambia.

> ⚠️ **E il primo test era verde per il motivo sbagliato**, per la terza volta
> in questo progetto (§9-sexies). Verificava `toHaveClass('border-brand/25')`,
> che era vero — la classe c'era, semplicemente non vinceva. Il caso che prende
> il difetto è l'**assenza** del bordo neutro, non la presenza di quello ambra.
> Trovato leggendo lo stile **calcolato** nel browser, non il DOM e non il
> codice.

### Una lettura in più, e nessuna colonna
La query dell'atleta aggiunge **`notes`**: è lì che sta il marcatore
`[RPE: n/10]`, sull'assegnazione e non sul workout. Senza, la riga di un
allenamento chiuso non può dire com'è andato — e non lo direbbe nessun errore,
si limiterebbe a non mostrarlo mai.
⚠️ L'RPE si legge con **`rpeDichiarato`**, non con `parseNotesAndRpe`: il
secondo torna **5** quando il marcatore manca, ed è il valore giusto per il
cursore della modale ma un numero inventato per chiunque lo mostri come un
dato. È la stessa lezione di §9-octies, §9-undecies punto 3 e §9-terdecies
punto 2.

### `metaWorkout` ha un'opzione, e non una seconda copia
`metaWorkout(w, { giorno: false })`. Ogni riga del calendario sta già sotto
l'intestazione della propria data: ripeterla lì dentro toglierebbe larghezza —
su 393px — proprio ai blocchi e ai minuti, che sono l'unica cosa per cui si
guarda quella riga. È un'opzione e non una funzione nuova perché «come un
workout descrive sé stesso» deve restare un punto solo (§9 punto 1).

### Cosa NON è stato implementato, e perché
- **Il foglio del giorno come bottom sheet trascinabile.** L'analisi
  dell'artboard lo descrive come «un pannello che sale dal bordo inferiore», ma
  il render di 1b lo disegna come una sezione sotto la carta, e il `dv-next`
  dello stesso artboard lo dà fra i **prossimi** pezzi di design. Implementato
  com'è disegnato, non com'è raccontato.
- **La vista settimana con le ore**, per la stessa ragione: è il primo
  suggerimento del `dv-next`.
- La modale **«Nuovo Evento / Gara»** è rimasta com'era, come le modali della
  scheda atleta e della scheda workout: la pagina è la cornice, quelle sono i
  contenuti. ⚠️ Una cosa è cambiata: la data parte da quella **selezionata** e
  non da oggi — si apre quella modale dopo aver scelto un giorno, e ripartire
  da oggi obbligava a rifare la scelta appena fatta.

### Cosa è tornato, contro l'artboard
Il bottone **«Oggi»**, che l'artboard toglie insieme agli altri quattro.
Toglierlo del tutto è una regressione: da tre mesi avanti si torna al giorno
corrente in tre tocchi invece che in uno. Qui compare **solo quando il mese
mostrato non è quello corrente** — cioè esattamente quando serve, e senza
occupare posto nell'unico caso in cui non servirebbe a niente.

### I file nuovi
`src/lib/rigaCalendario.js` (logica pura, 35 test) e
`src/components/CalendarioUI.jsx` (sola presentazione), più `CARTA_RIGA_BASE`
in `lib/stiliCard.js`. Il vecchio `COLORI_PALLINI` — una tabella di colori
locale a `Calendar.jsx` che mescolava tipi di blocco e categorie — è sparito:
il colore di una sessione è quello della sua **corsia**, e viene da
`coloreCategoria` come ovunque (§9 punto 1).

---

## 9-gare-hyrox — «Nuovo evento» sceglie la gara dal calendario HYROX (12/10/2026)

La modale «Nuovo Evento / Gara» è uscita da `Calendar.jsx` ed è diventata
`src/components/NuovoEvento.jsx`, con due modi: **Gara HYROX** (predefinito) e
**Altro evento** (il campo libero di prima, identico).

### Da dove arrivano le gare
- **Edge Function `gare-hyrox`** (`supabase/functions/gare-hyrox/`): legge
  https://hyrox.com/find-my-race/ e torna `[{ id, nome, codice, dal, al, url, continente }]`.
  Copia in memoria per 6 ore. **Nessun secret, nessuna tabella.** `main` non la chiama.
- ⚠️ **Non c'è un'interfaccia ufficiale.** L'API JSON di WordPress del sito
  (`/wp-json/wp/v2/event`) elenca gli eventi ma **senza date** (campi ACF vuoti):
  per questo si legge la pagina. La lettura sta in `regole.ts` ed è provata su
  una copia vera della pagina (`src/lib/__tests__/fixtures/find-my-race.html`).
  Se un giorno si rompe: salvare la pagina nuova al posto della copia e guardare
  quale test cade.
- Il 12/10/2026 la pagina aveva **100 gare in una sola pagina** (fino a giugno 2027):
  87 adulte con data. Escono le **Youngstars**, i riquadri dei **partner** (stessa
  griglia) e le gare **senza data** (es. «HYROX New York»).
- Serve un User-Agent da browser: il sito sta dietro Cloudflare.
- **Il paese** (dal 12/10/2026, sera): la pagina generale dice solo il
  continente (classe `continent-*`), ma il filtro «Region/Country» del sito
  risponde **lato server** con `?filter_region=<slug>`. La funzione chiede una
  pagina per ognuno dei 36 paesi (8 alla volta, ~2,5 s in tutto, solo quando la
  copia di 6 ore è scaduta) e incrocia gli id. Lo slug diventa un codice ISO con
  `ISO_PAESI` in `regole.ts`: un test fallisce se il sito aggiunge un paese che
  lì manca. Un paese che non risponde lascia le sue gare senza bandiera, non
  fa sparire la lista. ⚠️ L'API JSON di WordPress non espone la tassonomia `region`.
- **La foto** è quella del riquadro su hyrox.com, caricata direttamente dal loro
  sito (non copiata). In **bianco e nero** (`grayscale`): a colori le foto di
  città diverse litigherebbero con la palette.

### Nel telefono
- **A tutto schermo** (dal 12/10/2026, sera). La prima stesura copiava da
  vicino la card di un'altra app indicata dal committente (foto sopra, testo
  sotto, menu «Tutte le regioni»): il committente l'ha giudicata «copiatissima»
  e lo stesso giorno è diventata `CardGara`, una cosa nostra:
  · la **foto riempie la card**, in bianco e nero e scurita da sinistra, con il
    testo sopra;
  · a sinistra il **blocchetto della data** («15–18 / OTT», `blocchettoData`),
    a destra il **codice città in giallo** — il segno FLEOFIT;
  · in basso città, bandiera, paese in italiano (`Intl.DisplayNames`) e
    continente in una riga, e **quanto manca** («Tra 10 giorni», «In corso»,
    `quandoGara`);
  · le gare sono **raggruppate per mese** (`perMese`), come nel calendario;
  · il filtro per regione è una **fila di pillole** scorrevoli, non un menu.
  ⚠️ Non tornare alla card «foto sopra + corpo sotto con pillola del
  continente»: è quella dell'altra app.
- La copia locale porta `versione`: una copia di forma vecchia si butta.
- ⚠️ **App e funzione si aggiornano in momenti diversi.** Il 12/10/2026 l'app
  nuova ha ricevuto la lista dalla `gare-hyrox` non ancora ripubblicata (senza
  foto né paese) e l'ha salvata per 12 ore: le foto non sarebbero comparse
  nemmeno dopo il deploy. Ora una lista di forma vecchia si mostra ma **non si
  salva** (`formaAttuale`), e la versione della copia è salita a 3.
- `src/lib/gareHyrox.js`: copia locale in `fleofit_cache_gare_hyrox` per 12 ore;
  se il server non risponde si usa la copia **anche vecchia**; senza copia la
  modale dice che la lista non c'è e porta al campo libero. Mai una lista vuota
  spacciata per vera.
- Si vedono solo le gare **non ancora finite** (una gara di quattro giorni
  iniziata ieri si può ancora scegliere). Ricerca su nome e codice città, senza
  accenti («sao» trova São Paulo, «vlc» Valencia).
- Le gare durano più giorni: l'atleta sceglie **il suo** giorno. Si propone
  quello selezionato nel calendario se cade dentro la gara, altrimenti il primo.

### La Home
«Hai una gara in programma?» e il banner «Prossimo obiettivo» della prima
settimana aprono questa stessa schermata (home-atleta.md).

### Cosa si salva
Lo stesso evento di sempre (`category: 'Event'`, `isEvent`, `isAutonomous`) più
`sections.hyrox = { id, codice, url, dal, al, paese, immagine }`. Nessuna migrazione; `main` e
tutte le schermate che leggono gli eventi lo trattano come prima. `sections.hyrox`
serve alla **fase 2** (il tempo da results.hyrox.com dopo la gara, BACKLOG #69).

### Demo
`npm run demo` / `demo:atleta`: tre gare finte con date relative a oggi
(`gareFinte` in `src/supabaseDemo.js`).

## 9-risultato-hyrox — Fase 2: il tempo dopo la gara (12/10/2026)

Dopo una gara HYROX scelta dalla lista (quindi con `sections.hyrox`), l'app
cerca da sola il tempo dell'atleta su **results.hyrox.com** e chiede «è tuo?»
prima di salvarlo.

### Dove compare
- **Scheda della gara** (`WorkoutDetail`, evento): dal giorno DOPO quello di
  gara e per 60 giorni, se un tempo non c'è già. `RisultatoGara` (caricato
  pigro, chunk a sé di 8 KB) parte da solo: «Com'è andata? HYROX Turin».
  Funziona anche per il coach dalla scheda dell'atleta.
- **Home atleta**: `InvitoRisultato`, «Com'è andata? — Trova il tuo tempo
  ufficiale», che porta alla scheda. ⚠️ **La Home non cerca**: ogni ricerca
  costa ~20 richieste al sito, e la Home si apre molte volte al giorno.
- Quando il tempo è salvato, la scheda mostra **il tempo grande** al posto di
  «Vai e spacca tutto» (`tempoDallaNota`).

### La Edge Function `risultato-hyrox`
Riceve `{ citta, data, cognome, nome }`, non scrive niente. Come funziona il
sito (mika:timing, dietro Cloudflare, nessuna API), verificato il 12/10/2026:
- `/` porta all'ultima stagione (`/season-9/` = «Season 26/27»). Le stagioni
  cominciano ad **agosto** (`etichettaStagione`); si cerca nella stagione della
  data e poi in quella accanto.
- Ogni stagione ha un menu `event_main_group`: «2026 Valencia», «2026 Sao
  Paulo». ⚠️ **Una gara compare solo quando è vicina o già corsa**: oggi una
  gara di dicembre non c'è, ed è normale (`gara-non-trovata`).
- 🔴 **La ricerca per nome funziona UNA CATEGORIA ALLA VOLTA** (`event=H_…`,
  `HPRO_…`, `HD_…`, una per giorno). Senza `event` cerca solo nella prima
  (Pro del venerdì): un atleta Open non verrebbe mai trovato. Si cerca in
  tutte, tranne le «Overall» (doppioni) e le Youngstars, 5 alla volta.
- Il sito cerca per **prefisso**: «Rossi» trova anche «Rossin».
  ⚠️ Superato la sera stessa (§9-solo-cognome): solo cognome, lista, scegli tu;
  e i Doubles si trovano.
- Il dettaglio dà categoria, posizioni, tempo, 8 run (`f-time_01…08`), 8
  stazioni (`f-time_11…18`), Roxzone (`f-time_60`), totale corsa (`f-time_49`).
- Prova completa dal Mac: Torino 2026, «Rossi Alessandro», 13 categorie,
  3,9 secondi. Copia in memoria 30 minuti; 12 ricerche l'ora per utente.
- ⚠️ **Non provata da Supabase prima del deploy**: Cloudflare potrebbe trattare
  diversamente gli IP dei server. Se risponde 403, il telefono mostra «I
  risultati HYROX non rispondono» e il tempo a mano resta disponibile.

### Dove si salva, e perché non in `workouts`
Le policy lasciano modificare `workouts` **solo agli admin** (rls_snapshot):
l'atleta non può scriverci. Schema congelato, quindi niente colonne. Il tempo
va in due posti che l'atleta scrive già (`salvaRisultato`):
- un **record personale**: «HYROX Turin 2026» → «1:12:38», con la data della
  gara (aggiornato, non duplicato, se c'è già);
- una **riga leggibile in testa alla nota** dell'assegnazione, che passa a
  «completato»: «🏁 Tempo HYROX: 1:12:38 · Pro · 79° assoluto · 31° di
  categoria (30-34)». Testo normale e non un marcatore: la legge anche `main`.
  ⚠️ Va DOPO `[RPE: …]` e `[GRADIMENTO: …]`, mai prima (`conRisultato`).
- Gli **split** si vedono nella conferma, non si salvano (non c'è dove);
  resta il link «Risultato ufficiale».
- «Non ho partecipato» → `fleofit_gare_senza_risultato` (memoria del
  dispositivo, come `fleofit_ultimo_export`).
- `sections.hyrox.citta` dal 13/10/2026; per gli eventi di prima la città si
  ricava dal titolo o dal link (`cittaGara`).

### Demo
Sara (`at-sara`) ha «HYROX Turin» tre giorni fa senza tempo; `risultatoFinto`
in `supabaseDemo.js` risponde con un tempo e gli split veri di Torino 2026.

## 9-gare-passate — I tempi delle gare HYROX già corse (12/10/2026)

«Vorrei poter mettere anche i tempi passati dei miei vecchi HYROX.» ⚠️ Nato
nei Personal record della scheda atleta; spostato la sera stessa nel
**calendario**, «Nuovo evento» → «Già corsa» (§9-solo-cognome).

### Perché si sceglie la gara da un elenco
🔴 **results.hyrox.com non cerca un nome su tutte le gare**: solo una gara e
una categoria alla volta (provato il 12/10/2026: `event_main_group` vuoto o
`all` non trova niente). Cercare in tutte vorrebbe dire 355 gare × ~15
categorie = migliaia di richieste. Quindi l'atleta sceglie la gara da un
elenco di **tutte le stagioni** (`{ azione: 'gare' }` alla stessa Edge Function
`risultato-hyrox`: una pagina per stagione, 355 gare in 9 stagioni, 1,6 s dal
Mac, copia di 12 ore sul server e in `fleofit_cache_gare_passate`), e l'app
cerca il nome lì (`{ gruppo, stagione, cognome, nome }`).
- Provato anche sulle stagioni vecchie: Milano 2023 (stagione 6) e Amburgo
  2019 (stagione 2) hanno le stesse pagine, split compresi. Lì la categoria
  non porta il giorno («HYROX PRO», non «HYROX PRO - Friday»).
- L'elenco della stagione in corso contiene anche gare non ancora corse:
  cercandole risponde «non trovo il tuo nome», ed è vero.
- hyresult.com ha lo storico per atleta già pronto, ma è un servizio di altri:
  scelto di non leggerlo.

### 🔴 La data la sceglie l'atleta
Il sito **non dà la data** di una gara: né nell'elenco («2026 Turin»), né
nella classifica, né nel dettaglio. E hyrox.com toglie le gare finite (la sua
API ha solo le 100 future). Quindi dopo «Sì, è il mio tempo» l'app chiede
«In che giorno era?»:
- il calendario si apre su **gennaio dell'anno della gara** (`meseIniziale`,
  prop nuova di `CustomDatePicker`): per una gara del 2023 ripartire da oggi
  voleva dire scorrere trenta mesi;
- se la categoria dice il giorno («HYROX PRO - Saturday», `giornoSettimana`),
  lo suggerisce, e avvisa se la data scelta cade un altro giorno o in un altro
  anno. Avvisa, **non blocca**: chi ha corso di venerdì sera può aver
  sbagliato categoria nel ricordo, non nella data;
- **senza giorno non si salva**: una data inventata finirebbe nel calendario
  come vera.

### Cosa si salva (`salvaGaraPassata`)
- un **evento già chiuso** nel calendario: workout `Event` con
  `isAutonomous: true` — l'unico tipo che un atleta può inserire, per la
  policy «Permetti creazione workout autonomi» — e `sections.hyrox =
  { citta, gruppo, stagione, passata: true }`; più l'assegnazione
  `completed` con la riga «🏁 Tempo HYROX: …» nella nota;
- il **record personale** «HYROX Turin 2026», aggiornato se c'è già. Se c'è,
  la schermata lo dice prima («È già nei tuoi record: confermando lo
  aggiorni»). ⚠️ L'evento invece si crea comunque: chi importa una gara già
  chiusa con la fase 2 se la ritrova due volte in calendario. Raro (la fase 2
  copre solo le gare scelte dalla lista dell'app), e il record resta uno.

## 9-solo-cognome — Solo il cognome, la lista, e scegli tu (12/10/2026, sera)

Due correzioni del committente sul giro precedente:

1. **Le gare passate stanno nel calendario, non nei Personal record.** «Nuovo
   evento» ha ora tre scelte: **Prossima gara · Già corsa · Altro**.
   (Dal 04/11/2026 «Già corsa» è una levetta sotto la scheda **Hyrox**: 9-gare-corsa.)
   `GarePassate` è il corpo della scelta «Già corsa» (caricato pigro dentro
   `NuovoEvento`, che si apre anche dalla Home). Se ne salvano più di una di
   fila; alla chiusura il calendario si ricarica (`onSaved`). Il bottone nei
   Personal record è stato tolto.
2. **«Se è Doubles non voglio scriverla a mano: legga solo il cognome, mi dà
   la lista e seleziono io chi sono.»** Quindi:
   - si cerca **solo il cognome** (il nome resta solo per l'ordine della lista:
     `corrispondenza`, che ora capisce anche le squadre «Anna Bianchi, Luca
     Rossi»). Il cognome del profilo è precompilato e si può correggere;
   - la Edge Function torna **la lista intera** (fino a 60 righe, individuali e
     squadre) con categoria, giorno, fascia d'età e tempo; l'app **non propone
     più nessuno come «tuo»**: si tocca la propria riga, e solo allora arriva il
     dettaglio (`{ azione: 'dettaglio', stagione, idp, evento }`) con posizioni
     e split, e il «Sì, sono io».
   - 🔴 **Perché prima i Doubles non si trovavano**: la ricerca del sito vuole
     `search_event=<categoria>` oltre a `event=<categoria>`. Senza, nelle
     categorie a squadre torna zero righe; con, trova la coppia dal cognome di
     uno dei due. In più, le squadre stanno nel campo `type-relay_member` e non
     in `type-fullname`, e il sito ripete ogni componente due volte
     (`nomeSquadra` le toglie). Verificato su Torino 2026: «Remonato» → la
     coppia in HYROX DOUBLES; «Rossi» → 31 righe, 23 in coppia.
   - Il dettaglio di una coppia si legge come quello di un individuale (tempo,
     posizioni, 8+8 split); solo il nome è vuoto, e si tiene quello della riga.

## 9-statistiche-gara — La scheda della gara mostra le statistiche (13/10/2026)

«Quando vado sull'evento dopo averlo salvato con il mio tempo dal calendario
non mi dice né tempi né nulla.» Due cause:

1. 🔴 **Il calendario (e l'archivio) aprivano gli allenamenti dell'atleta senza
   `athlete_id`**: `/workout/<id>`. Senza, `WorkoutDetail` non carica
   l'assegnazione — nota, stato, RPE, tempo di gara — e mostra il workout nudo.
   Valeva per OGNI allenamento aperto da lì, non solo per le gare. Ora l'atleta
   apre `/workout/<id>?athlete_id=<suo id>`; il coach continua ad aprire la
   programmazione (`CalendarioApri.test.jsx`).
2. **Gli split non erano salvati da nessuna parte.** Dal 13/10 sotto la riga
   del tempo c'è il **link al risultato ufficiale** («🔗 Risultato ufficiale:
   https://results.hyrox.com/season-8/?content=detail&idp=…&event=…»):
   `riferimentoDallaNota` ne ricava stagione, idp ed evento, e
   `StatisticheGara` carica il dettaglio — tempo, posizioni, corsa, stazioni
   (somma delle otto), Roxzone, la stazione migliore e quella dove si è perso
   di più (per posizione), tutti gli split. Un risultato ufficiale non cambia:
   la prima lettura resta nel telefono (`fleofit_cache_risultato_<stagione>_<idp>`)
   e la scheda si apre anche offline.
   - Link e non marcatore: la web app lo mostra come un link vero, e se
     l'atleta lo cancella dalla nota si perdono solo gli split.
   - Un tempo salvato **senza link** (a mano, o prima del 13/10) mostra il tempo
     e «Aggiungi le statistiche della gara», che rifà la ricerca (per le gare
     passate direttamente nel loro gruppo, `sections.hyrox.gruppo`) e riscrive
     tempo e link.

## 9-gara-bianca — La gara resta bianca, le note restano dell'atleta (13/10/2026)

«C'è scritto allenamento completato, RPE non indicato: non lo voglio. Rimuovi
le note, c'è già il tasto risultato ufficiale in fondo. Lascialo sempre bianco,
anche se viene segnato come completato.»

- **Niente «Allenamento completato · RPE non indicato» su una gara**:
  `EsitoCompletato` in `WorkoutDetail` non compare quando `type === 'Event'`.
  L'esito di una gara è la sua card (`StatisticheGara`).
- **Le righe del risultato non stanno più nel riquadro delle note.** Tempo e
  link restano nel database (sono l'unico posto dove il risultato è salvato,
  schema congelato), ma `senzaRisultato` li toglie da ciò che l'atleta legge e
  scrive, e dalla nota mostrata al coach; salvando, `conRisultatoDi` li rimette
  in testa dalla nota di prima. 🔴 Chi tocca il salvataggio delle note
  (`salvaNoteAtleta`, `handleRpeSubmit`) deve passare da lì: salvare il testo del
  riquadro così com'è **cancellerebbe il risultato**, senza errori.
  ⚠️ Di conseguenza dall'app l'atleta non può più cancellare il link a mano;
  dalla web app su `main` sì, e la nota lì mostra ancora le due righe.
- **Bianca nel calendario anche chiusa** (`eEvento` di `rigaCalendario.js`): il
  segmento della griglia non diventa verde, un giorno con la sola gara non
  prende il velo verde, la riga non porta né «Fatto» né «Da fare», e la voce
  «Fatto» della legenda la accendono solo gli allenamenti. La gara conta
  comunque fra i completati del mese: è solo aspetto.

## 9-ripresa-calendario — Tornando indietro il calendario riprende dov'era (13/10/2026)

Aprire una sessione e tornare indietro riportava al mese e al giorno di oggi.
Ora `Calendar.jsx` usa `useRipresa`/`useRicorda` (`src/useRipresa.js`, come
archivio e rubrica): al ritorno riprende mese, giorno scelto, lista e
scorrimento, senza scheletro e senza rifare la cascata (`ritorno-entra`); la
ricarica del mese è silenziosa. Le date si memorizzano come numeri.

## 9-copia-settimana. «Copia settimana» nel calendario team (13/10/2026)

Desktop, solo coach. Il bottone con l'icona di copia compare passando sul nome di un
atleta. Copia **tutte** le sedute della settimana mostrata (anche quelle nascoste dal
filtro di categoria) a lui nella settimana dopo, o a un altro atleta negli stessi giorni.
Logica in `copiaSettimana` di `src/lib/calendarioTeam.js`, con test.
- Le copie nascono `pending` e usano lo stesso `workout_id`: sono assegnazioni nuove.
- ⚠️ Per «settimana dopo» la pagina legge PRIMA le righe del destinatario in quei giorni:
  la settimana dopo non è caricata, e senza quelle righe i doppioni non si vedrebbero.
- Una push `immediate` per ogni riga creata, come quando si trascina dalla libreria. ⚠️ Dal 21/12/2026 la copia
  della settimana manda UNA notifica per atleta col conto (`notifichePerAtleta`, `database.md`); il trascinamento resta una per riga.
- 🔴 **Gli allenamenti liberi dell'atleta NON si copiano** (`liberoDellAtleta`): sono un
  workout Custom autonomo senza `coach_notes`, con il contenuto nelle note dell'atleta.
  Copiato sarebbe un allenamento vuoto con la sua push. Per riconoscerli la lettura della
  settimana prende anche `workouts.coach_notes`.
- 🔴 **Una copia alla volta** (`copiaInCorso`): la finestra si chiude prima della scrittura,
  e un secondo clic nel frattempo raddoppierebbe la settimana.

## 9-sposta — L'atleta sposta da solo un allenamento (26/10/2026)
Richiesta del committente: «un giorno non può fare l'allenamento, sceglie una nuova data, sia da
calendario che da scheda del workout».
- 🔴 **Si sposta l'ASSEGNAZIONE, mai il workout**: si scrive solo `athlete_workouts.completed_date`
  (`spostaAssegnazione` di `src/lib/spostaAllenamento.js`). `workouts.date` è condiviso con tutti
  gli atleti a cui è assegnato. La policy di `athlete_workouts` lo lascia già scrivere all'atleta
  sulle righe sue: **nessuna migrazione**.
- Si sposta solo ciò che è **da fare** e **non è una gara** (`puoSpostare`). Solo da oggi in avanti:
  un recupero nel passato non è un recupero (`eNelPassato`).
- Un foglio solo, `FoglioSposta`, aperto dal calendario (bottone «Sposta» in `RigaSessione`,
  prop `onSposta`) e dalla scheda (voce del menu). ⚠️ Il bottone è un **fratello** del bottone della
  riga, non un figlio: con `onSposta` la superficie (bordo ambra del «da fare») passa al contenitore.
- Niente «Domani» fra i sette giorni proposti: in 375px si tronca in «DOM…», che si legge domenica.
- Dopo lo spostamento il calendario va al giorno nuovo (anche cambiando mese).
- Il coach riceve una push: `send-reminders`, `coach_notification` con `action: 'moved'` e `newDate`
  già scritta («gio 29 ott»). ✅ **Pubblicata il 26/10/2026** (versione 59). Se la push non
  parte, lo spostamento resta fatto lo stesso.


## 9-sposta-coach — Il coach sposta la data (26/11/2026)
Richiesta del committente: «cambiare data workout ad un atleta non facile», dalla scheda del
workout e dalla scheda dell'atleta, sia per un atleta solo sia per tutta la seduta.
Spec: `docs/superpowers/specs/2026-11-26-coach-sposta-data-design.md`.
- **Un foglio solo**, `FoglioSposta`, con `modo="coach"`. Senza quella prop resta il foglio dell'atleta
  (§9-sposta), identico: `onConferma(data)` con un solo argomento. In modo coach: `onConferma(data, portata)`.
- **Due portate**: «Solo {nome}» scrive solo `athlete_workouts.completed_date` di quella riga, **mai**
  `workouts.date`; «Tutti (n)» sposta la seduta (`spostaDalCoach` di `src/lib/spostaAllenamento.js`).
- 🔴 **«Tutti» è la seduta di QUEL giorno**, non tutte le assegnazioni del workout: il coach riusa lo
  stesso workout in giorni diversi (in demo uno ne aveva 124, trovato in prova il 26/11). `n` = chi ha
  la seduta quel giorno; il toggle compare solo con un atleta in mano e almeno un altro quel giorno.
  `workouts.date` cambia **solo** se era quel giorno. Chi l'ha già svolto resta, e il foglio lo dice
  («1 resta dove sta: già svolto»). Ordine: prima `workouts.date`, poi le assegnazioni; se la seconda
  fallisce rimette la data del workout (`spostaPerTutti`).
  ⚠️ Non si distingue più «spostato da sé»: un'assegnazione su un altro giorno è un'altra seduta.
- Il coach può scegliere **anche il passato** (correggere un giorno registrato male) e spostare un
  allenamento **già svolto**, uno alla volta. Le gare si spostano anche loro.
- **Dove**: scheda workout — la data in testa è un bottone «Cambia data» (`TitoloScheda`, prop `onData`),
  la voce nel menu ⋯, il calendarietto accanto al cestino in «Assegnato a» (solo quell'atleta).
  ⚠️ Con un atleta aperto `workout.date` è già il SUO giorno: la data vera della seduta è lo stato
  `dataWorkout`. Scheda atleta — «Sposta» su Oggi (`TodayAthleteWorkoutCard`), In programma
  (`RigaProssimo`, `onSposta`) e nel suo calendario (`CalendarioAtleta`, `onSposta`); il foglio si apre
  subito con la sola assegnazione e legge le altre della seduta dopo. Dopo lo spostamento il calendario
  va al giorno nuovo (`giornoDaMostrare`).
- **Mai sugli allenamenti liberi**: hanno il loro «Modifica» con data e testo. Nel calendario
  dell'atleta la riga del libero non ha il bottone (`puoSpostare` di `CalendarioAtleta`).
- ⚠️ **Più coach**: con «Tutti» un coach sposta solo i suoi atleti (RLS), e `workouts.date` la
  cambia solo chi ha creato il workout (`creato_da`): per gli altri l'update tocca 0 righe senza
  errore. Gli atleti si spostano lo stesso; resta vecchia solo la data in testa senza atleta. Accettato.
- **Push all'atleta**: `send-reminders`, modo `athlete_moved` (`record_ids`, `newDate` già scritta);
  testo e destinatari in `send-reminders/testi.ts` (`testoSpostatoDalCoach`, `daAvvisareSpostamento`):
  un coach avvisa solo i suoi, mai chi l'ha svolto, niente push per una data passata.
  🔴 **La data della push la scrive il server dalla riga** (`completed_date`), mai dal corpo: con
  `newDate` dal client si poteva mandare testo libero a molti atleti. Il demo è escluso
  (`puoInviareBroadcast`, come la bacheca); al massimo 200 `record_ids` (`idsSpostamento`).
  ✅ **Pubblicata il 26/11/2026** (versione 78, dal commit `c4d1dcb`). Verificato: con la chiave anonima
  `athlete_moved` risponde 403. Se la push non parte, lo spostamento resta fatto lo stesso.
- Garmin: i trigger degli invii reagiscono già a ogni modifica di assegnazione e workout.
- 18/12/2026: `athlete_moved` accetta anche `riepilogo: true` (una notifica per atleta), usato dalla
  modalità programmazione: `scheda-atleta.md`, «9-modalita-programmazione».
- Test: `spostaAllenamento.test.js`, `FoglioSposta.test.jsx`, `WorkoutDetailSposta.test.jsx`,
  `AthleteDetailSposta.test.jsx`, `CalendarioAtleta.test.jsx`, `testiNotifiche.test.js`.

## 9-swipe-mese — Lo swipe cambia mese (27/10/2026)

Richiesta del committente: «su mobile se faccio swipe voglio che cambi mese»,
nel calendario generale **e** in quello della scheda atleta.

- Il gesto è di **`CardMese`** (`CalendarioUI.jsx`): con `onPrecedente` /
  `onSuccessivo` la carta ascolta il dito. Un posto solo, e i due calendari lo
  hanno insieme. Dito **a sinistra = mese dopo**, a destra = mese prima, come si
  sfoglia. Le frecce restano.
- Il riconoscimento sta in **`src/useSwipeOrizzontale.js`**, che non sa niente
  di mesi. Si decide **a dito alzato**: almeno `SOGLIA_SWIPE` (50px) in
  orizzontale e |dx| > 1,5 × |dy|. Sotto la soglia è un tocco (sceglie il
  giorno), un gesto storto è lo scorrimento della pagina.
- La carta ha `touch-action: pan-y`: lo scorrimento verticale resta al browser.
- **Niente vibrazione**: è navigazione (`movimento-e-aptica.md`).
- Niente animazione di scorrimento della griglia: il mese cambia di colpo, come
  con le frecce. Se servirà, è il prossimo pezzo.
- ⚠️ Sul telefono vero non è ancora provato (prove in jsdom e con eventi touch
  sintetici nel browser): su Android il gesto «indietro» dal bordo dello
  schermo resta del sistema, e la carta parte a 16px dal bordo.
- Test: `CardMeseSwipe.test.jsx` (il gesto), più un caso in
  `CalendarioMese.test.jsx` e uno in `CalendarioAtleta.test.jsx` (il
  collegamento).


## 9-gare-corsa — «Nuovo evento» sceglie anche le gare di corsa FIDAL (04/11/2026)

In `NuovoEvento.jsx` le schede in alto sono gli sport: **Hyrox · Corsa · Altro**
(all'apertura Hyrox → Prossima gara). «Corsa» apre `src/components/GareCorsa.jsx`
(caricato pigro, chunk suo): le gare su strada, trail e montagna-trail d'Italia, dal mese
in corso a sei mesi avanti. «Altro» resta il campo libero di prima.

> **Menu invertiti (04/11/2026, chiesto dal committente).** La prima stesura aveva in alto
> **Prossima gara · Già corsa · Altro** e la levetta Hyrox | Corsa dentro «Prossima gara»:
> ma «Già corsa» esiste solo per HYROX (i risultati vengono da results.hyrox.com), e stava
> sopra la corsa come se valesse per entrambe. Ora la levetta **Prossima gara | Già corsa**
> sta **solo sotto Hyrox**; Corsa va dritta alla lista FIDAL. Stato: `modo`
> (`hyrox`/`corsa`/`altro`) più `fase` (`prossima`/`passata`, solo Hyrox). Ogni sport tiene
> la sua gara scelta: tornando sulla scheda la si ritrova con nome e giorno. Test:
> `NuovoEvento.test.jsx` («Già corsa» sta sotto Hyrox, e Corsa non ha la levetta) e
> `CalendarioEventoHyrox.test.jsx`, dove «Già corsa» ora è un bottone, non una scheda.

### Da dove arrivano
- **Edge Function `gare-corsa`** (`supabase/functions/gare-corsa/`: `regole.ts` pura e
  provata, `index.ts` la rete). Legge il **calendario FIDAL**: per ogni mese le pagine
  nazionali (COD) e regionali (REG), 4 alla volta. Torna le gare già ripulite.
  **Nessun secret, nessuna tabella.** `main` non la chiama.
- ⚠️ **Non c'è un'interfaccia ufficiale**: si legge l'HTML delle pagine, come per HYROX.
  Se un giorno si rompe: salvare la pagina nuova al posto della copia in
  `src/lib/__tests__/fixtures/fidal-cod.html` / `fidal-reg.html` e guardare quale test
  cade. Le copie sono **ridotte** (novembre 2026); l'unica riga MONTAGNA/TRAIL è di giugno
  2026 (COD), spostata a Trento dentro il test.
- **Si tiene**: STRADA, TRAIL, MONTAGNA-TRAIL. **Si scarta**: le gare annullate, le
  categorie ragazzi (compreso «junior»), le sedi all'estero, le date impossibili («31/11»,
  «30-02/12»). ⚠️ **Annullata ha più forme** e le prende tutte: «Annullata - …» in testa,
  «ANN: …» in testa, «… - ANNULLATA» in coda o scritto sotto il nome (`/\bannullat[ao]\b/`:
  «Annunziata» resta). **Dedup per id e basta**: la stessa gara con lo stesso id su più pagine
  è una sola, ma se FIDAL la elenca sia fra le nazionali sia fra le regionali con id diversi
  (COD… e REG…) può comparire **due volte** — nessuna euristica fra livelli, per ora. Se una pagina non risponde le altre bastano; se tutte falliscono si serve la copia
  vecchia, se non c'è risponde **502**.
- **La distanza si ricava dal nome**, perché il calendario non la dà: **vince il numero**
  («Maratona 42 km», «10K», «21,097») sulle parole («maratona», «mezza»). Senza numeri né
  parole la gara prende `'altre'` ed esce sotto il filtro «Altre».
- **La regione si ricava dalla sigla di provincia** (`PROVINCE` in `regole.ts`; gli slug
  sono quelli di `REGIONI` in `src/lib/gareCorsa.js`). ⚠️ **San Marino (SM) ha regione
  `''`**: compare nella lista ma non sotto nessuna regione.
- **Copie**: 6 ore in memoria nella funzione (**15 minuti** se qualche pagina FIDAL non ha
  risposto: la risposta porta `completa: false`, e il telefono la mostra ma **non la salva**),
  **12 ore nel telefono**
  (`fleofit_cache_gare_corsa`, con una `VERSIONE_CACHE` che sale se cambia la forma di una
  gara). La regione scelta si ricorda in `fleofit_corsa_regione`.

### Cosa si salva: `sections.corsa`, mai `sections.hyrox`
`sectionsEventoCorsa(gara)` (`src/lib/gare.js`) scrive il workout Evento come sempre
(`category: 'Event'`, `isEvent`, `isAutonomous`) più `corsa: { id, distanza, tipo, citta,
provincia, regione, url, dal, al }`. 🔴 **Non si usa `hyrox`**: `RisultatoGara`,
`InvitoRisultato` e `risultatoGara.js` leggono `sections.hyrox` per cercare il tempo su
results.hyrox.com, e una corsa lì dentro farebbe chiedere «Com'è andata?» di una gara
che HYROX non ha.

### Il codice
- `src/lib/gare.js`: le funzioni comuni a HYROX e corsa (`normalizza`, `gareFuture`,
  `giorniGara`, `periodoGara`, `blocchettoData`, `quandoGara`, `perMese`, `giornoProposto`),
  uscite da `gareHyrox.js`, che le **ri-esporta** (nessun import esistente è cambiato).
- `src/lib/gareCorsa.js`: copia nel telefono, filtri (regione, distanza, ricerca).
  `sectionsEventoCorsa` vive in `gare.js` (gareCorsa.js lo ri-esporta): NuovoEvento è nel
  chunk d'ingresso e importarlo da gareCorsa.js costava +4 kB a `index`.
- Demo (`npm run demo`): `gareCorsaFinte()` dà una lista finta, senza rete.
- ✅ **Pubblicata il 04/11/2026** (`supabase functions deploy gare-corsa`, con
  `verify_jwt = true` in `supabase/config.toml`, come gare-hyrox). Non tocca il sito: la
  chiama solo l'app. Prova dopo il deploy: 280 gare (167 regionali, 113 nazionali,
  novembre–dicembre 2026: il 2027 FIDAL non l'aveva ancora pubblicato), `completa: true`,
  senza regione solo le due di San Marino; senza chiave risponde 401. Distanze: 109
  «Altre», 72 10 km, 52 mezze, 18 trail, 16 maratone, 13 5 km.
- Test: `gareCorsaServer.test.js` (la lettura di `regole.ts` sulle copie in `fixtures/`),
  `gareCorsa.test.js` (copia, filtri, `sectionsEventoCorsa`), più i casi in
  `NuovoEvento.test.jsx`.

## Dalla review UX del 20/12/2026

- **Cambio mese.** `vaiAlMese` in `Calendar.jsx` sceglie anche il giorno: oggi se è il mese corrente, se no il primo. Prima restava il giorno del mese di prima, con i dati già del mese nuovo: sotto la griglia «Nessun allenamento» per un giorno che ne aveva, e «Aggiungi al …» puntava a un giorno fuori schermo. Test: `CalendarioMese.test.jsx`.

## Il «+» dell'atleta: allenamento libero o evento (23/12/2026)

Il «+» apriva solo «Nuovo evento». Per l'**atleta** ora apre `FoglioAggiungi` («Cosa vuoi aggiungere?») con «Allenamento
libero» e «Evento o gara»; il libero parte dal **giorno scelto** nella griglia e usa lo stesso `ModaleAllenamentoLibero` della Home
(`home-atleta.md`, «Un modale solo»). Un giorno futuro nasce «da fare», oggi o prima «fatto». Salvato, il calendario va a quel
giorno e rilegge. Il coach si avvisa solo se c'è (non in anteprima dello staff, non per un iscritto libero).
Per il **coach** il «+» resta l'evento. Test: `CalendarioLibero.test.jsx`, `CalendarioEventoHyrox.test.jsx`.
