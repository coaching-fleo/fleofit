# Hyrox all'orologio Garmin — design

> 10/12/2026. Riapre la voce «Hyrox e Gym all'orologio: IN PAUSA» (BACKLOG, sezione Garmin) **solo
> per Hyrox**: il Gym resta in pausa. Strada scelta dal committente: **B** (Training API, schermata di
> Garmin) e, fra le tre traduzioni, la **1 · cronometro guidato**.
> Base: `docs/superpowers/specs/2026-10-27-garmin-design.md` §5 e la Fase 3 in `docs/memoria/garmin.md`.

## 1. Perché

Il coach assegna un Hyrox e oggi sull'orologio non arriva niente: l'atleta deve guardare il telefono a
ogni cambio di stazione. La Corsa invece arriva da sola dal 28/10/2026 e funziona. Obiettivo: al polso
l'atleta sa **cosa fare adesso e per quanto** — stazione, ripetizioni, peso, quanto manca al cambio —
senza toccare il telefono. (Proposta di Claude, accettata: «Proponi tu» → strada 1.)

## 2. Obiettivi, non-obiettivi, anti-obiettivi

- **Obiettivi**: ogni Hyrox assegnato a un atleta collegato con «Manda i workout all'orologio» acceso
  arriva in calendario su Garmin, con lo stesso ciclo della Corsa (crea, modifica, sposta, cancella,
  «Riprova»). L'orologio scandisce i tempi e mostra il testo di ogni passo.
- **Non-obiettivi**: contare le ripetizioni; riconoscere gli esercizi con i nomi Garmin (era la strada
  3, possibile miglioramento dopo); il Gym; un'app Connect IQ (strada A); le **lezioni del Centro**
  (puntano al segnaposto Custom, il workout vero è in `workout_lezione`: si valuta quando il Centro si
  accende — scelta di Claude).
- **Anti-obiettivi** (sarebbe un fallimento anche se «funziona»):
  - un workout che l'orologio fa durare diversamente da quanto dice la scheda (stesso tempo di
    `durataBlocco`);
  - un Hyrox che fa fallire l'invio delle Corse, o che arriva a tutti gli atleti prima della prova;
  - toccare lo schema del database (regola 0-bis): **nessuna migrazione**.

## 3. Vincoli

- Le Edge Function non vedono `src/`: le regole che servono (`stazioniEmom`, `incremento`,
  `tempoLimiteCash`, `durataBlocco`, `getNormalizedBlocks`) vanno **copiate** in `_shared/` con un
  **test di parità** contro l'originale, come già `ripetute.ts`.
- Formato Garmin per gli allenamenti cardio **non documentato pubblicamente**: sport, intensità e
  limiti (caratteri, numero di passi) vanno verificati sul portale sviluppatori o alla prima prova
  vera. Ogni punto incerto è marcato ⚠️ DA VERIFICARE nel codice, come in `workoutGarmin.ts`.
- Codice condiviso da web, iOS e Android; database ed Edge Function senza staging.

## 4. Approcci considerati

| | Cosa | Pro | Contro |
|---|---|---|---|
| **1 · Cronometro guidato** ✅ scelto | Passi a tempo col testo dell'esercizio; AMRAP/For Time = un passo lungo il tempo | Sicuro, su ogni orologio, riusa la Corsa | Negli AMRAP non scorre esercizio per esercizio |
| 2 · Passo per passo col tasto | Ogni esercizio un passo «aperto» | L'esercizio giusto sempre a schermo | Un tasto a ogni stazione; il time cap non lo rispetta l'orologio |
| 3 · Esercizi riconosciuti da Garmin | Come 1, con categoria/nome esercizio Garmin, reps e kg nei campi | Il più bello a vedersi | Tabella di ~130 esercizi; non è confermato che Garmin li accetti nel cardio |

Scelta: **1**, perché si appoggia su quel che già funziona; la 3 resta un miglioramento successivo.

## 5. La traduzione — `hyroxVersoGarmin`

Nuova funzione pura in `supabase/functions/_shared/workoutGarmin.ts`, accanto a `corsaVersoGarmin`.
Una funzione d'ingresso `workoutVersoGarmin(w)` sceglie la categoria **con la stessa deduzione
dell'app**: `Running` → corsa; `Hyrox`, oppure **nessuna categoria e niente `steps`** (i workout vecchi,
formato legacy compreso, come li legge `WorkoutDetail`/`timerSequence`) → hyrox; il resto → `null`.
Prende il posto di `corsaVersoGarmin` in `garmin-training`; la traduzione della Corsa **non cambia**
(stessa firma: nessuna Corsa già inviata viene rifatta).

- **Sport**: `CARDIO_TRAINING`. ⚠️ DA VERIFICARE; se rifiutato, il ripiego è quello che il portale indica
  per gli allenamenti a circuito (forse `HIIT`), scelto alla prova.
- **Blocchi** letti con la copia di `getNormalizedBlocks` (anche il formato legacy).
- **Obiettivo** di ogni passo: sempre `OPEN` (niente passo/zona). Ritmi da ergometro (`ergoPace`),
  velocità e note finiscono nel testo.
- **Testo di un esercizio**: «15 Wall Balls 9 kg», «500m SkiErg 2:00 /500m», «Max Burpees» — reps o
  metri, nome, kg con «kg», ritmo. Il testo del passo è `description`, tagliato a 100 caratteri con «…»
  (⚠️ limite da verificare).
- **Nome del workout**: il titolo intero, codice compreso, **come la Corsa oggi** (scelta di Claude:
  pulirlo solo per l'Hyrox darebbe nomi incoerenti, pulirlo anche per la Corsa rifarebbe tutte le Corse
  già sull'orologio).
- **Niente passi a distanza** (scelta di Claude): in un allenamento cardio al chiuso l'orologio non
  misura i metri di un ergometro o di una slitta, e un passo a distanza rischierebbe di non finire mai.
  Metri e ritmo vanno nel testo; dove serve un passo «fino a fatto» si usa un passo aperto (tasto giro).

| Blocco | Passi Garmin |
|---|---|
| WarmUp | un passo a tempo `duration` (3:00 di ripiego), intensità riscaldamento, testo = esercizi |
| Rest | un passo a tempo `duration`, intensità recupero |
| EMOM | stazioni a tempo `interval × intervalliDi(ex)`, nell'ordine; i giri **interi** della lista diventano un gruppo di ripetizione, i minuti che avanzano (round non multipli del giro) passi singoli dopo il gruppo, **l'ultima stazione accorciata** se i round finiscono a metà (come `stazioniEmom`). Totale = `interval × rounds` |
| ON/OFF | gruppo ripetuto `rounds` volte: per ogni esercizio un passo ON (lavoro, testo esercizio) e un passo OFF (recupero). Senza esercizi: un ON + OFF |
| AMRAP | un passo a tempo `duration` (10:00 di ripiego), testo = «AMRAP ·» + elenco esercizi; con `incremento`, «+aumento a giro» accanto all'esercizio |
| For Time a time cap | come AMRAP, durata `timecap`, testo «For Time ·» + esercizi |
| For Time vecchio, a round | un passo aperto (si chiude col tasto giro), testo con i round: la sua durata non è nota |
| Interval | gruppo ripetuto `rounds` volte: un passo a tempo `exTime` per esercizio; un esercizio **senza `exTime`** (o «-») → passo aperto, mai un tempo stimato (scelta di Claude: l'orologio non deve cambiare stazione su un tempo inventato) |
| Cash In / Cash Out | gruppo ripetuto `rounds` volte: un passo aperto (tasto giro) per esercizio, metri e reps nel testo. Con `rounds > 1` un passo di recupero `rest` fra i giri, saltato dopo l'ultimo |
| blocco vuoto o tipo sconosciuto | saltato |

Se non resta nessun passo → `null`: l'Hyrox non si manda (come una Corsa vuota oggi).

⚠️ **Numero massimo di passi** da verificare: se Garmin ne rifiuta troppi, l'invio va `errore` e la
scheda mostra «Non inviato» — il resto delle assegnazioni non ne risente.

## 6. Accensione per gradi

Oggi chi ha l'interruttore acceso riceve solo Corse. Perché l'Hyrox non arrivi a tutti prima della
prova, `garmin-training` manda gli Hyrox solo se:
- l'atleta è nella variabile d'ambiente **`GARMIN_HYROX_PROVA`** (id separati da virgola, stesso schema
  di `GARMIN_ATLETI_PROVA`), **oppure**
- la riga `garmin_hyrox` di `funzioni_app` vale `tutti` (riga assente = spenta; aggiungerla è un dato,
  non una migrazione).

Altrimenti l'Hyrox è trattato come oggi (`null`, non si manda).

## 7. Cosa cambia fuori dalla traduzione

- `garmin-training/index.ts`: usa `workoutVersoGarmin` e il controllo del §6. Anche `futureDellAtleta`
  (accensione dell'interruttore, collegamento) prende gli Hyrox se accesi per quell'atleta.
- **Scheda**: la riga «Sull'orologio» oggi compare solo con `isRunning`; compare anche per gli Hyrox
  (senza riga in `garmin_invii` non mostra niente, quindi è innocua per chi non usa Garmin).
- **Testi**: dove l'interruttore dice «corse», dire «allenamenti» **solo quando la riga `garmin_hyrox`
  vale `tutti`** (letta con `useFunzione`) — `FoglioGarmin.jsx`, `Settings.jsx`. Durante la prova
  l'atleta di prova vede ancora il testo vecchio: accettato (scelta di Claude), il client non può sapere
  chi è in `GARMIN_HYROX_PROVA`.
- **Memoria**: sezione «Fase 3-bis · Hyrox all'orologio» in `docs/memoria/garmin.md`, voce BACKLOG
  aggiornata (Hyrox ripreso, Gym ancora in pausa).

## 8. Prove

- Vitest su `hyroxVersoGarmin`: un caso per tipo di blocco, EMOM con stazioni continue e round non
  multipli, ON/OFF con 0 e più esercizi, Cash con metri e reps, For Time vecchio, legacy, workout vuoto,
  e **la durata totale dei passi a tempo uguale a `durataBlocco`** per WarmUp, Rest, EMOM, ON/OFF,
  AMRAP, For Time a time cap e gli Interval con tutti gli `exTime`.
- Test di parità delle copie in `_shared/` contro `src/lib/`.
- Ogni test visto fallire rompendo il codice (§9 di CLAUDE.md).
- Prova vera (la fa il committente): con l'atleta di prova in `GARMIN_HYROX_PROVA`, un Hyrox con un
  blocco per tipo; si leggono sull'orologio sport, testi, tempi e si annotano i ⚠️ risolti.

## 9. Lasciato a chi costruisce

Formato esatto dei testi entro i 100 caratteri; quale intensità Garmin per OFF e Rest (`RECOVERY` è
quella già usata); come si chiama nel codice il controllo del §6. Tutto il resto è deciso sopra.
