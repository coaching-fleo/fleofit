# Duplica settimana con IA

> Progetto: `docs/superpowers/specs/2026-12-06-duplica-settimana-ia-design.md` · piano:
> `docs/superpowers/plans/2026-12-06-duplica-settimana-ia.md`. Nessuna migrazione: usa solo
> `workouts` e `athlete_workouts` (schema congelato, CLAUDE.md §0-bis).

## Perché esiste (06/12/2026)

Il coach vuole riproporre a un atleta la settimana appena fatta nella settimana dopo, con
piccole modifiche dette a parole, senza rifarla da zero. L'esempio del committente: Sara ha
corso lunedì (lungo), mercoledì (ripetute) e domenica (fartlek); il coach scrive «+10% di
intensità, mercoledì la slitta diventa burpees» e trova la settimana dopo pronta in bozza.
Il «+10%» è solo un esempio: la frase è libera, in su o in giù, in percentuale o come valore.

Anti-obiettivi (fallimento anche se «funziona»): l'IA inventa un workout o cambia cose non
chieste; la settimana arriva all'atleta senza la conferma del coach; una mossa impossibile
sparisce senza dirlo.

## Stato

✅ Codice su `app` (commit da `6485230` a «Duplica settimana: correzioni della revisione finale»).
✅ **`ai-workout` pubblicata col modo «mosse» il 07/12/2026: versione 48** (sì del committente,
«Sì, pubblica»). Il deploy è additivo: senza `modo` la funzione risponde come la 47 (unica riga
tolta in `index.ts`: un import). Le app già sugli Store e il sito di oggi non mandano mai
`modo: 'mosse'`, quindi per loro non cambia niente. Il foglio arriva al coach solo con il sito
(`app:main`) o con un'app nuova sugli Store.
⚠️ Una versione dell'app che ha il foglio ma parla con una funzione **vecchia** (prima della 48)
riceverebbe un workout Hyrox al posto delle mosse: il foglio lo butta, fa la copia identica con
l'avviso «L'IA non ha risposto», e consuma una delle 20 richieste Gemini del giorno. Non deve più
succedere, ma va ricordato se mai si torna indietro di versione.

## Come funziona

1. **Scheda atleta → menu ⋯ → «Duplica settimana con IA»** (dal 07/12/2026, solo staff, non sul
   proprio profilo): parte dal lunedì della settimana in corso. Fino al 07/12 stava dentro il
   calendario apribile (`CalendarioAtleta`, prop `onDuplica`) e portava la settimana del giorno
   scelto; quel calendario è stato tolto dalla scheda (`scheda-atleta.md`, 9-calendario-completo).
   Dal 07/12/2026 si chiede anche **all'IA** (il tasto viola accanto ad «Assegna», o la ricerca
   della Home): «duplica questa settimana», «rifagli la settimana scorsa» → `?duplica=<lunedì>`
   (`ricerca.md`, 9-duplica-dall-ia).
2. **Il foglio** (`FoglioDuplicaSettimana.jsx`, pigro da `AthleteDetail`, cornice
   `CorniceFoglio`, lo stile del foglio dei feedback) ha tre stati:
   - **partenza**: per ogni seduta della settimana, com'è andata (fatto / saltato, RPE con
     `rpeDichiarato`, gradimento, nota dell'atleta; «Non si copia» sotto un allenamento libero
     dell'atleta) e il campo della frase, anche dettato
     (`useDettatura`, trascrizione da `ricerca-coach`). Frase vuota = copia identica;
   - **attesa**: i `Puntini` e «Annulla» (niente `thinking-orbs`: CLAUDE.md §2, si importano
     solo da `CreateWorkout`);
   - **anteprima**: la bozza giorno per giorno, le mosse fatte, le scartate col motivo, gli
     avvisi (giorni d'arrivo già occupati, IA assente, mosse troncate, «L'IA non ha trovato
     niente da cambiare: copia identica» quando una frase non diventa nessuna mossa). Ogni
     voce ha «Ritocca» e «Togli» (la leva dalla bozza, salvata; tolte tutte, «Assegna
     settimana» è spento); in fondo «Assegna settimana» e «Annulla».
   - **bozza di un'altra settimana**: vedi il punto 6.
2-bis. **La settimana d'arrivo la sceglie il coach** (07/12/2026, richiesta del committente:
   «non mi fa scegliere in che settimana voglio che sia duplicato»). In partenza, sopra
   «Cosa cambiare», il gruppo «Dove la copio» con ‹ › e la settimana («7 – 13 dic», e sotto
   «questa settimana», «la settimana prossima», «fra 3 settimane», contato da **oggi**).
   Si parte dalla settimana dopo quella copiata; non si va mai **prima della settimana in
   corso** (copiare nel passato non serve: una settimana vecchia parte dalla settimana in
   corso) né sulla settimana di partenza, e al massimo `SETTIMANE_MASSIME` (12) dopo.
3. **La copia** (`copiaVoci(voci, settimane)` di `src/lib/duplicaSettimana.js`): stesse sedute + 7 × `settimane` giorni, id
   nuovi a ogni livello, titolo senza codice (lo rigenera l'assegnazione), `coach_notes` solo
   per i Custom. Gli eventi (gare) e il segnaposto del Centro non si copiano, e nemmeno gli
   **allenamenti liberi dell'atleta** (`siCopia`: `isAutonomous` senza `coach_notes`, vedi
   Trappole): restano solo in «Com'è andata».
4. **L'IA** (`ai-workout` con `{ modo: 'mosse', prompt, settimana }`) riceve i workout copiati
   senza `id` (`blocchiPerIA`, `fasiPerIA`, `gymPerIA`) sotto la chiave `contenuto`, e
   risponde `{ modo: 'mosse', mosse, troncate }`. Gemini, con la riserva Groq che c'era già.
   I Custom non si mandano: si copiano identici. Solo liberi = l'IA non si chiama.
5. **Le mosse** le applica `applicaMosse` di `src/lib/mosseSettimana.js`, che scarta con un
   motivo quelle impossibili. `descriviMossa` le scrive in italiano per l'anteprima, sulla
   copia **prima** delle mosse (gli indici parlano di quella).
6. **La bozza** (`src/lib/bozzaSettimana.js`) sta sul dispositivo, chiave
   `pushfit_bozza_settimana_<athleteId>`: `{ daLunedi, aLunedi, voci, fatte, scartate, troncate, avvisi }`.
   `aLunedi` (dal 07/12/2026) è il lunedì d'arrivo scelto; una bozza salvata prima, senza,
   vale per la settimana dopo `daLunedi` (`arrivoDi` nel foglio).
   Riaprendo il foglio si riparte da lì, e comanda la sua settimana, non quella del calendario.
   Ma se è di **un'altra settimana** (`daLunedi` diverso da quello toccato) o è **scaduta** (la
   domenica della settimana d'arrivo, quella di `aLunedi`, è prima di oggi) non si mostra in silenzio: un avviso
   con «Continua la bozza» e «Ricomincia» (cancella la bozza e riparte dalla settimana
   toccata). Scaduta, solo «Ricomincia»: assegnarla scriverebbe workout nel passato
   (`bozzaDaDire` nel foglio; prop `oggi` facoltativa, per i test). Tornando da «Ritocca» la
   scheda riapre sul `daLunedi` della bozza, quindi l'avviso esce solo se è scaduta.
   La X e il velo chiudono e **tengono** la bozza; solo «Annulla» la cancella.
7. **«Assegna settimana»** (`assegnaSettimana`): per ogni voce un `workouts` + un
   `athlete_workouts` `pending`, la notifica `send-reminders` `immediate` come dal builder.
   Un errore su una voce non ferma le altre.

## Il formato delle mosse (il contratto con `ai-workout`)

```
{ tipo: 'valore',    giorno, blocco, esercizio?, campo, percento?, valore? }
{ tipo: 'esercizio', giorno, blocco, esercizio, nome }
{ tipo: 'tipo',      giorno, blocco, nuovo }
{ tipo: 'aggiungi',  giorno, blocco?, dopo?, elemento }
{ tipo: 'togli',     giorno, blocco, esercizio? }
```

- `giorno` 0..6, lunedì = 0. `seduta` (facoltativo): quale workout, se quel giorno ce n'è più
  d'uno (0 = il primo, nell'ordine delle voci della bozza, liberi compresi).
- `blocco` è l'indice in `blocks` (Hyrox), `steps` (Corsa) o `gym` (Gym). `esercizio` è
  l'indice in `exercises` (Hyrox), in `esercizi` (Gym) o **nei tratti di una ripetuta**
  (Corsa, letti con `partiRipetuta`).
- `aggiungi` con `blocco` mette un esercizio in quel blocco; senza, un blocco (una fase, un
  gruppo). `dopo` = indice dopo cui inserire (-1 in testa, assente in fondo).
- 🔴 **Gli indici sono sempre quelli della copia di partenza.** Giorno per giorno si applicano
  prima **tipo**, poi valore ed esercizio, poi aggiungi, poi togli, e ogni pezzo si ritrova col
  suo indice d'origine: «togli il blocco 0» e «cambia il blocco 2» nella stessa risposta
  cambiano il blocco che ERA il 2. Il tipo va per primo (revisione finale): con l'ordine di
  prima «l'EMOM diventa AMRAP da 20'» controllava la `duration` sull'EMOM e la scartava, e
  «la fase 3 diventa ripetute 6×400» scartava `rounds` e il tratto. Il gruppo Gym che cambia
  fase va in fondo (`spostaInFase`) ma si ritrova lo stesso per il suo `orig`.
- Ogni cambiamento passa dalle stesse funzioni del builder: il picker (`campiPerEsercizio`),
  `cambiaTipoBlocco`, `cambiaEsercizioGym`, `spostaInFase`, `preparaBlocchiIA` /
  `preparaFasiIA` / `preparaGymIA`, `partiRipetuta` / `campiVecchiRipetuta`. Un esercizio nuovo
  deve stare nel picker (`trovaEsercizio`, `trovaEsercizioGym`).

### Numeri

- Il passo è un tempo per una distanza: «+10%» (più intenso) lo divide per 1,1, cioè passo più
  veloce. Resta nei limiti del picker: 2:00–10:00 /km, 1:30–6:30 /500m. Un'unità diversa da
  quella dell'esercizio («4:10 /500m» su un Run) si scarta, non si converte.
- ⚠️ Il Run di un workout Hyrox scrive il passo in `ergoPace` ma in **/km**: l'unità la dice
  l'esercizio, non il campo.
- Le zone (`Z3`) non cambiano con una percentuale: si scarta col motivo. Un cambio di zona va
  chiesto esplicitamente.
- «Almeno ±1» vale solo per gli interi nudi e per l'intensità: con un'unità («1 min») un +10%
  troppo piccolo per cambiare il numero arrotondato si scarta col motivo.
- Arrotondamenti da coach: ripetizioni intere, kg al mezzo chilo, passo al secondo.

## Decisioni prese

- **Approccio A, non B** (committente, 06/12/2026): l'app copia, l'IA restituisce solo mosse
  che il codice applica e valida. Con B (l'IA riscrive la settimana) poteva perdere o inventare
  pezzi senza dirlo, il paletto «niente di nuovo» si controllava solo dopo, costava di più, e
  senza IA non restava niente. Con A i paletti valgono per costruzione e, se l'IA è giù, resta
  la copia identica.
- **«Saltato» = `pending` con la data già passata.** Nel database non esiste uno stato
  saltato, solo `completed` e `pending` (stessa logica di `statistiche.js`). `vociSettimana`
  ha un terzo parametro `oggi`, facoltativo, per i test.
- **Massimo 200 mosse**, e la risposta porta `troncate` (quante ne ha tagliate), che il foglio
  mostra come avviso. Il piano diceva 60 e un taglio muto: il design vieta modifiche scartate in
  silenzio, quindi ha prevalso.
- **Workout orfano**: se `athlete_workouts` fallisce dopo che `workouts` è riuscito, il workout
  si cancella (finisce nel cestino, via trigger: una riga in più nel cestino del coach,
  accettata). La bozza tiene solo le voci non riuscite, così un nuovo tentativo non duplica le
  altre.
- **Il segno nella cronologia.** «Ritocca» scrive `state.duplicaSettimana = athleteId` sulla
  voce della scheda e apre il builder; al ritorno (`navigate(-1)`) la scheda riapre il foglio e
  **consuma subito** il segno con un `replace`. Senza consumarlo, ogni ritorno alla scheda
  (aprire un workout e tornare, ricaricare) riapriva il foglio finché c'era la bozza. Sulla
  prima voce della sessione (`key === 'default'`) il segno non si scrive: il `replace` le darebbe
  una chiave e `useIndietro` uscirebbe dall'app.
- **«Ritocca» è una modalità del builder**: `/create?bozza_settimana=<athleteId>&voce=<i>`.
  Legge la voce una volta all'apertura, la data non si cambia, salvare riscrive **solo** quella
  voce nella bozza e torna indietro. Niente Supabase, niente assegnazione, e la bozza del
  builder (`pushfit_workout_draft`) non si legge, non si scrive e non si cancella, come nella
  modalità modello. Il builder ha una chiave per voce: passando da una voce all'altra si
  rimonta.
- Una **frase vuota** è una copia identica senza chiamare l'IA. Durante l'assegnazione la X e il
  velo sono bloccati.

## Trappole trovate

- **Il titolo automatico** («Allenamento libero · lun 23 nov», `generaTitolo`) copiato tale e
  quale portava la data vecchia nella settimana nuova. `copiaVoci` lo riconosce (solo la forma
  esatta, giorno e mese abbreviati, con «(2)» o il codice in coda) e lo lascia **vuoto**:
  `assegnaSettimana` lo rigenera con la data nuova e il suffisso giusto per quel giorno. Nel
  foglio una voce senza nome si legge «Titolo automatico». ⚠️ In «Ritocca» un nome vuoto di
  Hyrox o Corsa prende il nome casuale che il builder propone (comportamento del builder).
- **`voce` nel link**: `Number('')` e `Number(null)` fanno 0, e un link senza `voce` apriva
  (e al salvataggio riscriveva) la prima voce. Ora vale solo un intero non negativo scritto;
  il resto avvisa «Questo allenamento non è più nella bozza della settimana» e torna indietro.
- **La bozza cambiata a builder aperto** (rifatta da un'altra scheda o le voci spostate): il
  salvataggio rilegge la bozza ma l'indice è quello dell'apertura. Se `daLunedi` non è più
  quello dell'apertura o la voce in quella posizione ha un'altra data, avvisa «La bozza è
  cambiata: riapri dalla scheda dell'atleta.» e non scrive. ⚠️ Due voci dello stesso giorno
  scambiate di posto hanno la stessa data: quel caso non si vede.
- **StrictMode** esegue due volte l'effetto d'apertura del builder: la voce persa faceva due
  avvisi e due passi indietro (si usciva dalla scheda). C'è una guardia con un `ref`.
- **La funzione vecchia risponde 200** anche al modo «mosse»: per questo il foglio accetta solo
  una risposta con `modo: 'mosse'` e un array `mosse`; il resto vale come un errore.
- **`eserciziAmmessi.ts`** è una copia dei nomi del picker (la Edge Function non può importare
  da `src/`): `iaMosse.test.js` fallisce se diverge. Dopo un esercizio nuovo nel picker si
  rigenera.
- Il **prompt** indicizza `contenuto`, non `blocks`/`steps`/`gym`: deve dire all'IA gli stessi
  nomi del JSON che riceve (trovato in revisione).
- «Aggiungi» su Corsa o Gym con un elemento del tipo sbagliato cambiava il tipo in silenzio:
  ora si scarta col motivo. Un `null` nei campi facoltativi di una mossa non la invalida.
- **Gli allenamenti liberi dell'atleta** (revisione finale): segnati da lui, o dal coach per
  lui, hanno `sections: { category: 'Custom', isAutonomous: true }` e il contenuto nella nota
  di `athlete_workouts`, con `coach_notes` vuoto. Copiati arrivavano all'atleta come
  «Allenamento libero · <data nuova>» senza descrizione. Ora `copiaVoci` li lascia fuori
  (`siCopia`), e `vociSettimana` li tiene col flag `siCopia: false`. ⚠️ Un Custom del coach
  con il solo titolo (descrizione vuota) ha la stessa forma e non si copia neanche lui.
- **Una frase che non diventa nessuna mossa** (0 fatte, 0 scartate) era una copia identica
  muta: ora l'anteprima lo dice.
- Il prompt dice esplicitamente di **copiare `seduta`** dal JSON quando c'è (e di ometterla
  quando no): senza, in un giorno con due workout la mossa senza `seduta` si scarta.

## Lasciato aperto (minori, rimandati)

- Le lezioni del Centro **contano** fra i giorni d'arrivo già occupati: `giaOccupati` scarta solo
  gli eventi (gare). Così fa anche «Prepara workout» (`occupatiPerData`, `prepara-workout.md`).
- Mosse in «fatte» senza traccia (aggiungi e togli lo stesso blocco); un blocco di lavoro
  lasciato senza esercizi; due mosse sullo stesso campo si sommano; `descriviMossa` usa il nome
  scritto dall'IA, non quello del picker.
- Copie di piccole regole del picker in `mosseSettimana.js` (`esercizioCambiato`,
  `parse/formatPace`, `cambiaTipoFase`) possono divergere dal builder.
- Gemini con candidati bloccati non passa a Groq; `candidates[0].content` mancante dà un
  `TypeError` grezzo (anche nel ramo vecchio).
- L'esito del `delete` dell'orfano non si controlla; `cancellaBozza` usa `removeItem` diretto.
- Senza cronologia (builder aperto da un link) il ritorno da «Ritocca» non riapre il foglio.

## Pesi (misurati il 06/12/2026, build pulite di `git archive`)

Niente in `index`: il foglio (con le mosse e il builder dell'IA) è un chunk pigro suo,
`FoglioDuplicaSettimana` ≈36 KB, e la bozza un altro piccolo (`bozzaSettimana`).
`AthleteDetail` +1,9 KB (85,7 → 87,6: la voce nel calendario e il foglio pigro),
`CreaWorkoutUI` 13,3 KB (+0,03), `WorkoutDetail` invariato (128,2). ⚠️ `index` era già a
≈646 KB prima di questo lavoro, sopra il `chunkSizeWarningLimit` 620: il salto da 641,7 a
646,5 è dell'«Aggiornamento obbligatorio» (`f6148f6`…`1a1f6c5`), non di questa funzione.

## Come si verifica

- Test: `src/lib/__tests__/duplicaSettimana.test.js`, `mosseSettimana.test.js`,
  `iaMosse.test.js` (prompt, risposta e lista degli esercizi ammessi), `bozzaSettimana.test.js`,
  `src/components/__tests__/FoglioDuplicaSettimana.test.jsx`, `CalendarioAtleta.test.jsx`,
  `src/pages/__tests__/AthleteDetailDuplica.test.jsx`, `CreateWorkout.bozza.test.jsx`.
- A mano, dopo il deploy di `ai-workout`: l'esempio di Sara (§7 del design) → tre workout nei
  giorni giusti, l'intensità su, la slitta del mercoledì diventata burpees; una mossa
  impossibile compare fra le scartate col motivo; «Annulla» non lascia niente sul server.
  Anche a larghezza desktop (il foglio è `laterale`).

## Una notifica per atleta (16/12/2026, Scheletri)

`assegnaSettimana` non manda più una push per workout: ne manda una sola, sulla riga con la data più vecchia (`primaPerAtleta` di `dateAssegnazione.js`). La creazione di un workout sta in `creaWorkoutAssegnato` (`bozzaSettimana.js`), condivisa con `assegnaRiproposta.js`.
