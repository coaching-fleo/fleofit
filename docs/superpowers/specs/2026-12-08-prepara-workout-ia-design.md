# Prepara più workout con l'IA — design

> 08/12/2026. Strada scelta dal committente: **A** (una sola richiesta all'IA per tutti i workout).
> Nessuna migrazione: usa solo `workouts` e `athlete_workouts` (schema congelato, CLAUDE.md §0-bis).
> Da leggere prima: `docs/memoria/duplica-settimana.md`, `docs/memoria/ricerca.md`,
> `docs/memoria/crea-workout.md` (9-ai-categorie).

## Perché

Il coach vuole preparare a un atleta **più workout in una frase sola**, ognuno col suo giorno,
senza aprire il builder una volta per ciascuno. Esempio del committente: «Creami un workout con
dentro questo e daglielo martedì, e poi un workout con dentro questo e daglielo mercoledì».

Le descrizioni sono **a volte precise, a volte vaghe** (risposta del committente: «entrambe»):
«4 round di 1000 m SkiErg, 20 wall ball da 6 kg…» accanto a «venerdì gambe in palestra».

## Obiettivi

- Dalla scheda di un atleta, «Chiedi all'IA» riconosce la richiesta e apre il foglio
  **«Prepara workout»** con la frase già scritta.
- **Una sola** chiamata a `ai-workout` restituisce tutti i workout, ognuno con giorno e categoria
  (Hyrox, Corsa, Gym, Custom).
- Quello che il coach ha detto si copia **com'è**; l'IA completa solo ciò che è lasciato aperto, e
  l'anteprima dice **cosa ha aggiunto lei**.
- L'IA vede i workout insieme: frasi come «mercoledì più leggero di martedì» funzionano.
- Anteprima, «Ritocca», «Togli», bozza sul dispositivo e «Assegna N workout» come in Duplica
  settimana.

## Non-obiettivi

- Più atleti in una frase (resta un atleta: quello della scheda).
- Piani di più settimane, o ripetizioni («ogni martedì per un mese»).
- Eventi/gare, lezioni del Centro.
- Lato atleta.

## Anti-obiettivi (fallimento anche se «funziona»)

- Un workout arriva all'atleta senza il «Assegna» del coach.
- L'IA cambia o «migliora» una cosa detta con precisione (numeri, esercizi, pesi).
- Un giorno detto dal coach finisce su un altro giorno, o un workout chiesto sparisce senza avviso.
- Un'aggiunta dell'IA non si distingue da ciò che il coach ha dettato.

## Vincoli

- Gemini gratuito: 20 richieste al giorno condivise. Una richiesta qualunque sia il numero di workout.
- `ai-workout` è condivisa con web e app sugli Store: il modo nuovo è **additivo** (senza `modo`
  risponde come oggi). Il deploy richiede il sì del committente.
- Regola 5-bis: ogni categoria con «Genera con IA» deve funzionare qui; una categoria nuova in
  `CATEGORIE_IA` deve entrare anche in questo modo (test che fallisce finché manca).
- Chunk: il foglio è pigro da `AthleteDetail`, niente `thinking-orbs`/`border-beam` (CLAUDE.md §2).
- Modali: stile del foglio dei feedback (`CorniceFoglio`), X con `aria-label="Chiudi"`.

## Approcci considerati

| | Come | Costo IA | Pro / contro |
|---|---|---|---|
| **A (scelta)** | Nuovo `modo: 'piu'` in `ai-workout`: una richiesta, risposta `[{ giorno, categoria, contenuto, aggiunte }]` | 1 | Vede i giorni insieme; serve un deploy additivo di `ai-workout` |
| B | La ricerca divide la frase, poi una «Genera con IA» normale per pezzo | 1 + N | Nessun deploy; esaurisce la quota, ogni workout ignora gli altri, può fermarsi a metà |
| C | Divide e apre il builder in fila, vuoto | 1 | Risparmia poco: non è ciò che è stato chiesto |

Il committente ha scelto **A** dopo gli esempi pratici delle due.

## Il giro

1. **Entrata.** In `ricercaCoach.js` una schermata nuova di `apri`: **`prepara_workout`**
   (serve l'atleta; parametro `testo` = la richiesta del coach, ripulita del superfluo ma senza
   riassumere). Porta a `/athletes/<id>?prepara=1` e il testo passa in `sessionStorage`
   (non nell'URL: può essere lungo e contiene note sul programma). Vale anche dalla ricerca della
   Home («preparami tre workout per Marco»). Come per `duplica_settimana`, nessun deploy di
   `ricerca-coach`: istruzioni e dichiarazioni stanno nel client.
   Seconda porta, senza IA di mezzo: voce **«Prepara workout con IA»** nel menu ⋯ della scheda,
   sotto «Duplica settimana con IA» (stessa condizione: staff, non il proprio profilo).
2. **Il foglio** `FoglioPreparaWorkout.jsx` (pigro, `CorniceFoglio`), tre stati come Duplica:
   - **partenza**: il campo della frase (anche dettato, `useDettatura`), già riempito se arriva
     dalla ricerca, e «Prepara». Sotto, in piccolo: «Quello che dici si copia com'è, il resto lo
     completa l'IA».
   - **attesa**: `Puntini` e «Annulla».
   - **anteprima**: un riquadro per workout, ordinati per data: data, categoria (pillola col colore
     della categoria), riassunto del contenuto, le **aggiunte dell'IA** marcate «✨ aggiunto
     dall'IA» (o «✨ tutto dall'IA» quando il coach ha detto solo la categoria), «Ritocca» e
     «Togli». Avvisi: giorno già occupato da un altro workout, giorno nel passato, richieste non
     capite. In fondo «Annulla» e **«Assegna N workout»**.
3. **I giorni.** L'IA riceve la data di oggi e risponde con una **data** (`yyyy-MM-dd`), non con un
   nome di giorno: «martedì» = il prossimo martedì da oggi (oggi compreso se è martedì? no: il
   prossimo; se il coach dice «oggi» è oggi). Una data nel passato o oltre 12 settimane si scarta
   con avviso. Più workout nello stesso giorno sono ammessi.
4. **La richiesta** `ai-workout` `{ modo: 'piu', prompt, oggi }` → Gemini, riserva
   Groq come gli altri modi. Il prompt riusa le regole di ogni categoria di `CATEGORIE_IA`
   (stesso formato di «Genera con IA»), più: copiare alla lettera ciò che è specificato, completare
   il resto, elencare le aggiunte, mai più di **7** workout (oltre: `troncati`).
   Risposta: `{ modo: 'piu', workout: [{ data, categoria, titolo?, frase, contenuto, aggiunte: [testo] }], nonCapito: [testo], troncati }`.
5. **Pulizia nel client.** Ogni `contenuto` passa dal `prepara` della sua categoria in
   `IA_PER_CATEGORIA` (`preparaBlocchiIA`, `preparaFasiIA`, `preparaGymIA`, descrizione Custom):
   così esce uguale a uno fatto a mano. Un workout che non si prepara (categoria sconosciuta,
   contenuto vuoto) si scarta con un motivo, mai in silenzio.
6. **La bozza** sul dispositivo, chiave nuova `pushfit_bozza_workout_<athleteId>`
   (da aggiungere al §8 di CLAUDE.md): `{ frase, voci, avvisi, creata }`. La X tiene la bozza,
   «Annulla» la cancella; riaprendo si riparte da lì. Scaduta (tutte le date passate) → solo
   «Ricomincia».
7. **«Ritocca»** apre il builder sulla voce, con lo stesso meccanismo della modalità Ritocca di
   Duplica (`?bozza_settimana=`), generalizzato per leggere anche questa bozza; al salvataggio
   torna al foglio.
8. **«Assegna N workout»**: come `assegnaSettimana` — per ogni voce un `workouts` (titolo con
   codice, generato se l'IA non ne dà uno) + un `athlete_workouts` `pending`, la notifica
   `send-reminders` `immediate`. Un errore su una voce non ferma le altre e si dice quale.

## Decisioni dopo la revisione (scelte di Claude, da confermare leggendo)

- **Controllo del «copiato com'è».** Non basta la parola dell'IA (è il rischio per cui Duplica
  aveva scartato la riscrittura intera). Ogni workout della risposta porta anche `frase`: il pezzo
  della richiesta da cui nasce. Un modulo puro (`controlloFrase.js`) estrae da quel pezzo numeri
  con unità (m, km, kg, round, ′, ×) ed esercizi riconosciuti dal picker (`trovaEsercizio`,
  `trovaEsercizioGym`), e controlla che si ritrovino nel contenuto preparato. Se ne manca uno
  compare l'avviso «Non ritrovo nel workout: 6 kg», e il riquadro si colora come un avviso. Non
  blocca l'assegnazione: il coach decide.
- **Aggiunte: elenco per workout, non segno su ogni pezzo.** Le frasi di `aggiunte` stanno sotto
  il riassunto. Il controllo qui sopra copre il caso grave, cioè quello che il coach ha detto e
  che è cambiato. Un segno su ogni blocco costringerebbe a cambiare i tre `prepara*`, che il
  builder condivide.
- **Il giorno si cambia nel foglio.** Nell'anteprima la data di ogni voce è un bottone che apre
  `CustomDatePicker`, dalla settimana in corso fino a 12 settimane dopo. Non serve una nuova
  richiesta all'IA. Una richiesta senza giorno («preparami tre workout») riceve una data
  proposta dall'IA, distribuita dal giorno dopo, con l'aggiunta «✨ giorno scelto dall'IA».
- **Il nome dell'atleta non va all'IA.** Non serve: l'IA parla di «l'atleta».
- **Fornitore: Gemini per primo, Groq di riserva** (scelta del committente, 08/12/2026), come
  «Genera con IA». Rischio accettato: la frase può contenere note sull'atleta (dolori) e Gemini
  gratuito può usarle. La chiamata sta dietro **un punto unico** del server («chiedi e ricevi
  JSON», in `_shared/`), non in un'altra copia del `fetch` a Gemini: a breve il committente passa
  a **Claude a consumo**, e il cambio di questo modo deve toccare solo quel punto. Il passaggio
  delle altre funzioni a Claude è un lavoro a parte.

## Riuso

Da `FoglioDuplicaSettimana` / `duplicaSettimana.js` / `bozzaSettimana.js`: cornice, anteprima,
Ritocca, Togli, assegnazione. Il builder li porta in un pezzo comune invece di copiarli
(`docs/memoria/qualita-e-test.md`, logica duplicata).

## Lasciato al builder

- Nome esatto del modo (`piu` è una proposta) e struttura interna del prompt in `regole.ts`.
- Come generalizzare la Ritocca (un parametro con il tipo di bozza, o due parametri).
- Il testo esatto del riassunto di ogni workout nell'anteprima (riusare le righe già esistenti
  della scheda/archivio se adatte).
- Demo: dati finti per `npm run demo` che mostrino il foglio senza chiamare l'IA.
- Test: ogni modulo puro nuovo con i suoi test, visti fallire (CLAUDE.md §9).

## Rilascio

1. Codice su `app`.
2. Deploy di `ai-workout` col modo nuovo — **solo col sì del committente**.
3. Arriva al coach con il sito (`app:main`, su richiesta) o con la prossima app sugli Store.
