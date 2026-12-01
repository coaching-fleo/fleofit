# La corsa di Garmin, come su Garmin Connect — design

> 01/12/2026. Richiesta del committente: «nella scheda recap del workout dopo che è stato
> completato voglio che se l'atleta ha usato il Garmin per la corsa si vedano i dati del passo e
> tutto come sull'app ufficiale Garmin». Per chi: **l'atleta e il coach** (risposta «entrambi»).
> Mappa: **sì**, ma nella forma **A** (solo la forma del percorso, nessuna mappa di strade).
> Le scelte segnate *(scelta di Claude)* non sono state discusse: vanno controllate.

## 1. Perché

Oggi, quando un atleta corre col Garmin, PUSHFIT sa solo il **riepilogo**: durata, distanza,
passo medio, FC media e max, dislivello, calorie (card «Da Garmin» della scheda workout). Il
recap ne usa solo la durata. Ciò che rende utile l'app Garmin — **come è andata km per km,
come si è mosso il passo, dove il battito è salito, che giro hai fatto** — manca.

- L'**atleta** vuole rivedere la sua corsa nel momento in cui ha appena finito (il recap).
- Il **coach** vuole controllare se la corsa è stata fatta come l'aveva scritta: le ripetute al
  passo giusto, il recupero davvero lento.

Successo: un atleta che chiude una corsa registrata col Garmin vede nel recap la sua corsa
(forma del percorso, passo, battito, km per km) e il coach, aprendo la scheda, vede gli stessi
dati e — se la corsa era stata mandata all'orologio — il passo chiesto accanto a quello fatto,
ripetuta per ripetuta.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Ricevere da Garmin i **dettagli dell'attività** (i campioni nel tempo e i giri), non solo il
  riepilogo.
- Ricavarne, sul server, un pacchetto **compatto**: parziali al km, giri, serie per i grafici
  (passo, FC, altitudine), la **forma** del percorso.
- Mostrarli all'atleta nel **recap** e ad atleta e coach nella **scheda workout** (e nel foglio
  della voce grigia del calendario).
- Confronto **programma ↔ realtà** per le Corse mandate all'orologio.

**Non-obiettivi** (per ora)
- Una mappa con le strade (strada B/C scartate dal committente).
- Hyrox e Gym (all'orologio sono in pausa, memoria «Garmin Hyrox/Gym in pausa»): le loro attività
  continuano a mostrare solo il riepilogo.
- Potenza, dinamiche di corsa (oscillazione, tempo di contatto), Training Effect, VO2max.
- Confronto con le corse passate, record, esportazione GPX.

**Anti-obiettivi** (sarebbe un fallimento anche se funziona)
- Salvare le **coordinate GPS** dell'atleta: la forma deve bastare a disegnare il giro, non a
  ritrovare la casa.
- Un recap più lento o più pesante all'avvio: nessuna libreria di grafici o mappe, nessun peso
  nuovo in `index` (CLAUDE.md §2).
- Uno zero o un numero inventato in una cella (CLAUDE.md §9): un dato che non c'è non si mostra.
- Una scheda di recap vuota che aspetta: se i dettagli non sono ancora arrivati, la scheda non c'è.

## 3. Vincoli

- **Schema congelato** (CLAUDE.md §0-bis): niente migrazioni. I dettagli vanno dentro
  `garmin_attivita.dati` (jsonb), che atleta e suo coach già leggono con la RLS di oggi.
- Le Edge Function **non vedono `src/`**: le regole del server stanno in `supabase/functions/_shared/`
  e Vitest le prova lo stesso (come `abbinaGarmin.ts`).
- Peso: tutto ciò che è nuovo nell'interfaccia vive in chunk pigri; grafici **SVG a mano**, come
  `src/components/grafici/Linea.jsx`.
- **Linee guida di marchio Garmin**: la fonte («Garmin [modello]») sta attaccata ai dati, come
  in `CardDaGarmin` e nel recap di oggi.
- **Privacy**: la policy pubblicata dice «Non riceviamo le tracce GPS dei percorsi» (IT, riga
  ~188 di `public/privacy-policy.html`) e «no GPS tracks» (EN, ~365). Va cambiata **prima** che
  il webhook cominci a ricevere i dettagli in produzione.
- Il webhook risponde sempre 200 subito e lavora in sottofondo (`inSottofondo`): resta così.

## 4. Strade considerate

| | Cosa | Pro | Contro |
|---|---|---|---|
| **A** ✅ scelta | Solo la **forma** del percorso, colorata per passo, su fondo scuro, senza strade | Nessun servizio esterno, nessuna libreria, si può salvare **senza coordinate** | Si vede il giro, non dove si è passati |
| B | Mappa vera (libreria + fornitore di mappe), caricata all'apertura | La più simile a Garmin | Il fornitore riceve la zona a ogni apertura; libreria; chiave; policy più larga |
| C | Immagine della mappa fatta dal server | Leggera da guardare | Il percorso intero a un terzo, costo a immagine, niente zoom |

Il committente ha scelto **A**.

## 5. Il disegno

### 5.1 I dati da Garmin

- Si accende nel portale Garmin, *Endpoint Configuration*, **«ACTIVITY - Activity Details»** con
  lo stesso indirizzo del webhook (passo del committente).
- Il Push arriva come `{ "activityDetails": [ … ] }`. Ogni voce (schema `ClientActivityDetail`
  dello Swagger) porta `summaryId`, `activityId`, un `summary` con gli stessi campi del
  riepilogo, `samples[]` (per campione: `startTimeInSeconds`, `latitudeInDegree`,
  `longitudeInDegree`, `elevationInMeters`, `heartRate`, `speedMetersPerSecond`,
  `stepsPerMinute`, `totalDistanceInMeters`, `timerDurationInSeconds`, …) e `laps[]`
  (`startTimeInSeconds`). ⚠️ **DA VERIFICARE sullo Swagger e al primo Push vero**: nomi esatti,
  e se il `summaryId` dei dettagli coincide con quello del riepilogo (spesso ha un suffisso
  `-detail`). Per questo si lega per **`activityId`**.
- Il riepilogo comincia a salvare anche `activityId` (in `dati.activity_id`) e i campi in più
  già presenti nel riepilogo: cadenza media e max (`averageRunCadenceInStepsPerMinute`,
  `maxRunCadenceInStepsPerMinute`), velocità max, passi.
- **Ordine d'arrivo** *(scelta di Claude, dopo la revisione)*: i dettagli possono arrivare prima,
  dopo o insieme al riepilogo. Se la riga non c'è ancora, il `summary` contenuto nei dettagli passa
  **dallo stesso percorso del riepilogo** (`gestisci` di `garmin-webhook/attivita.ts`) con lo
  **stesso `garmin_id`** del riepilogo, così l'upsert su `garmin_id` e la protezione dal doppio Push
  valgono anche qui: una riga sola, un solo completamento, una sola notifica. Il `garmin_id` si
  ricava dal `summaryId` del `summary` interno (o togliendo l'eventuale suffisso `-detail`):
  ⚠️ DA VERIFICARE al primo Push vero, con un test che fissa il caso. Il riepilogo che arriva dopo
  trova la riga e non riabbina.
- 🔴 **Trappola già nel codice**: `salva()` in `garmin-webhook/attivita.ts` riscrive `dati`
  intero a ogni riepilogo. Un secondo Push del riepilogo **cancellerebbe i dettagli**. Riepilogo e
  dettagli devono **unirsi** in `dati`, mai sostituirsi (lettura + unione, o un `jsonb ||` lato
  database con una RPC… ma una RPC è una migrazione: quindi unione nel codice).
- Solo per le corse (`RUNNING`, `TREADMILL_RUNNING`, `TRAIL_RUNNING`, `TRACK_RUNNING`): i
  dettagli degli altri tipi si scartano *(scelta di Claude: niente dati che nessuna schermata
  mostra)*.
- Il recupero al login (`sincronizza` di `garmin-auth`) chiede anche il backfill
  `activityDetails` degli ultimi 7 giorni. ⚠️ DA VERIFICARE il limite di Garmin sulla finestra
  di quel backfill.

### 5.2 Il pacchetto compatto (`dati.dettagli`)

Una funzione pura nuova in `supabase/functions/_shared/` (nome lasciato al costruttore) prende i
campioni e restituisce, con `versione: 1`:

- **`parziali`**: uno per km intero, più l'ultimo spezzone se ≥ 100 m. Per ognuno: tempo, passo,
  FC media, dislivello (+/−), cadenza media.
- **`giri`**: dai `laps` (inizio di ciascuno), con distanza, tempo, passo, FC media.
- **`serie`**: per i grafici, ricampionate sulla **distanza** (≤ 200 punti): passo, FC,
  altitudine. Un buco nei dati resta un buco (`null`), mai uno zero.
- **`forma`**: il percorso **senza coordinate** — vedi 5.3.
- **`zone_fc`**: *(scelta di Claude, facoltativa)* tempo nelle cinque zone, solo se si ha la FC max
  dell'atleta; altrimenti non c'è. Il costruttore può lasciarla fuori dalla prima versione.

Budget: il pacchetto deve stare sotto ~25 KB per una corsa di 2 ore *(scelta di Claude)*. I
campioni grezzi **non si salvano mai**.

### 5.3 La forma, e la privacy

✅ **Approvata dal committente** (01/12/2026, «Sì»).

1. Dai campioni con posizione si tolgono i **primi e gli ultimi 200 m** (zona privacy, proposta
   in sessione e non contestata).
2. Si proietta in metri attorno al centro, si semplifica (≤ 300 punti), poi si **normalizza** in
   un quadrato 0–1 e si arrotonda: si salvano solo `x`, `y` e, per ogni punto, il passo (per il
   colore). **Latitudine e longitudine non arrivano mai al database.**
3. Corsa su tapis roulant, o senza GPS: niente `forma`. Le schermate la saltano.

Effetto: la forma si disegna, ma non dice in quale città sei. La policy cambia da «non riceviamo
le tracce GPS» a «riceviamo la traccia, la usiamo solo per disegnare la forma del giro e non
salviamo le coordinate; il primo e l'ultimo tratto si tagliano». Il testo esatto, IT ed EN, è
parte del lavoro; va pubblicato su `main` **prima** di accendere l'endpoint nel portale.
⚠️ Da verificare col committente: l'etichetta privacy di App Store Connect (con le coordinate non
salvate, probabilmente «Posizione» non serve) e la dichiarazione al programma sviluppatori Garmin.

### 5.4 Recap (atleta)

- Scheda nuova **«La tua corsa»**, subito dopo «Fatto» (prima del gradimento), solo se
  l'attività è una corsa e ha `dettagli`. In alto la **forma** colorata per passo (più chiaro =
  più veloce, nell'azzurro Running; inizio e fine segnati), sotto quattro numeri grandi
  (distanza, passo medio, FC media, cadenza — quelli che esistono), sotto il **grafico del passo**
  con la FC sovrapposta in grigio. «Garmin [modello]» attaccato ai numeri.
- Scheda **«Km per km»** se la corsa ha almeno 2 parziali: le righe dei parziali, il più veloce
  evidenziato *(scelta di Claude: due schede, perché una sola non ci sta su un telefono piccolo)*.
- Il confronto col programma **non** va nel recap: è una schermata di festa.
- **Quando ci sono i dettagli** *(scelta di Claude, dopo la revisione)*: il recap legge
  l'attività **quando si apre**, non quando parte la push. Nel completamento automatico la push
  parte dal riepilogo, ma l'atleta la tocca minuti dopo, e Garmin di solito manda riepilogo e
  dettagli insieme: in quel caso i dettagli ci sono. Niente push trattenute. Se i dettagli non sono
  ancora arrivati (l'atleta ha spuntato «fatto» prima che l'orologio sincronizzasse), le schede
  non ci sono: nessuna attesa, nessun «in arrivo». La corsa resta comunque in «Vedi la corsa»
  nella scheda workout (5.5). Alla prima prova vera si misura quanto passa fra i due Push; se i
  dettagli arrivano spesso dopo, si riparla di trattenere la push.
- Il ritmo delle storie (avanzamento automatico) va rivisto per una scheda con un grafico: il
  tempo lo decide il costruttore guardando `RecapUI`.

### 5.5 Scheda workout (atleta e coach) e voce grigia del calendario

- La card «Da Garmin» resta com'è, con in più **«Vedi la corsa»** quando ci sono i dettagli. Apre
  un foglio (bottom sheet, pigro) con: forma, grafici di passo / FC / altitudine, parziali, giri.
- **Programma ↔ realtà** (in testa al foglio, quando si può): se la Corsa era stata mandata
  all'orologio (`garmin_invii`) e il numero di giri coincide con i passi del programma espansi
  (ripetute comprese, letti con `partiRipetuta`), ogni riga mostra il passo chiesto e quello fatto.
  Si confronta con la versione **mandata all'orologio**: se il workout è stato cambiato dopo
  l'invio (la `firma` di `garmin_invii` non corrisponde più al workout di oggi), niente confronto,
  solo i giri *(scelta di Claude, dopo la revisione)*.
  Ritmo `m:ss /km` o intervallo → verde dentro, arancione fuori *(scelta di Claude: tolleranza
  ±5 s/km)*. Zone (`Z1`–`Z5`), `Libero`, `Gara`, `All out` → si mostra il fatto senza giudizio.
  Se i giri non coincidono, nessun confronto (meglio niente che un abbinamento sbagliato), solo
  i giri.
- Lo stesso foglio si apre da `FoglioAttivitaGarmin` (la voce grigia), senza confronto.

### 5.6 Interruttore

✅ **Deciso dal committente** (01/12/2026): una riga in `funzioni_app` (nome lasciato al
costruttore, es. `corsa_garmin`), **spenta** all'inizio, letta con `useFunzione` /
`src/lib/funzioniApp.js` come Scarpe e Team. Spenta = nessuna scheda nel recap e nessun «Vedi la
corsa»: si vede solo il riepilogo di oggi. Il server salva comunque i `dettagli` (servono per la
prova). Aggiungere la riga è un dato, non una migrazione. Si accende dopo il passo 4 del §7.

### 5.7 Ambiente di prova e test

- Semi **inventati** in `src/demoSemi.js`: una corsa di Sara con `dettagli` (forma, parziali,
  giri) e una Corsa a ripetute mandata all'orologio con giri coerenti, per vedere il confronto.
- Un fixture inventato di `activityDetails` per i test del server.
- Test puri su: lettura del Push, calcolo dei parziali e dei giri, ricampionamento con buchi,
  zona privacy (nessun punto entro 200 m da inizio e fine; nessuna coordinata nel pacchetto),
  unione riepilogo ↔ dettagli nei due ordini, confronto programma ↔ giri. Ogni test visto fallire.

## 6. Cosa resta al costruttore

- Nomi dei file e delle funzioni, divisione fra `_shared/` e `src/lib/`.
- La forma esatta del jsonb sotto `dettagli` (rispettando i punti di 5.2 e il budget).
- Algoritmo di semplificazione e di ricampionamento.
- Disposizione fine delle due schede del recap e del foglio, dentro le regole di CLAUDE.md §6.
- Se tenere `zone_fc` nella prima versione.

## 7. Passi del committente (attesi)

1. Approvare il testo nuovo della policy (IT/EN) e pubblicarlo su `main`.
2. Deploy di `garmin-webhook` (e `garmin-auth` per il backfill), `--no-verify-jwt`.
3. Portale Garmin: accendere «ACTIVITY - Activity Details».
4. Prova con una corsa vera (come admin, interruttore su `admin`); leggere `dati.dettagli`, la
   dimensione della riga e quanto passa fra il Push del riepilogo e quello dei dettagli.
5. Accendere l'interruttore per `tutti`.
6. Valutare etichetta privacy App Store e dichiarazione Garmin.
