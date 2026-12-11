# Centro: avvio guidato, lezioni singole, chiusure, annullamento immediato

> Disegno del 11/12/2026, discusso in sessione con il committente.
> Si appoggia a `docs/superpowers/specs/2026-12-05-centro-design.md` e a `docs/memoria/centro.md`.

## Perché

Chi apre un box nell'app deve arrivare a una settimana piena di lezioni senza capire da solo
come funzionano le classi. Ci sono box con un orario fisso (la maggior parte, quasi fisso), e box
che mettono le lezioni di volta in volta: il disegno copre **il caso peggiore**, lezioni tutte
diverse. Poi la vita del box: una lezione salta, un giorno di festa chiude tutto. Quando il box
dice che una lezione non c'è, **tutti lo devono sapere subito**: è un dato del database, mai un
aggiornamento dell'app.

## Obiettivi

1. **Avvio guidato** alla prima apertura del box (titolare, zero classi), sempre **saltabile**.
   Prima domanda: «Hai un orario fisso?».
   - **Sì** → crea le classi passo per passo (nome, giorni, ora, durata, posti), una o più,
     con riepilogo finale; le lezioni dei 28 giorni nascono da sole come oggi.
   - **No** → spiega in una riga che le lezioni si aggiungono dal calendario, giorno per giorno,
     e porta alla settimana.
   - **Salta** → la settimana vuota, come oggi.
2. **Lezione singola**: dalla settimana, «Aggiungi lezione» in un giorno (nome, ora, durata,
   posti). Si vede **solo nel calendario**, nel suo giorno, come le altre: prenotazioni,
   workout, presenze, Home funzionano uguali.
3. **Chiusure**: «Chiudi giorno» per tutto il box o solo per alcune classi, **anche oltre i 28
   giorni** (Pasqua, Ferragosto). Si riapre. Le lezioni di quel giorno risultano annullate.
4. **Annullamento immediato per tutti**: annullare (una lezione o un giorno) si vede subito
   anche a chi ha l'app aperta, e i prenotati ricevono una notifica push.

## Non obiettivi

- Lezioni ricorrenti con regole complicate (ogni due settimane, solo il primo lunedì…).
- Chiusure ripetute ogni anno in automatico (festività nazionali precaricate).
- Cambiare l'avvio per chi non è titolare: i coach del box non vedono la procedura.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Le lezioni singole che compaiono nella lista **Classi**: lì sta solo l'orario fisso.
  (Il committente: «sono nel calendario, mostrate nel giorno».)
- Un annullamento che arriva solo dopo un aggiornamento dell'app, o solo a chi riapre.
- Una procedura che non si può saltare, o che ricompare dopo essere stata saltata.

## Vincoli

- **Schema congelato** (CLAUDE.md §0, 0-bis): serve una migrazione → **ventitreesima eccezione**,
  con un sì esplicito prima di applicarla, **applicata a mano** dal committente. Additiva dove si
  può; ridefinisce `centro_genera_lezioni`.
- Un solo database per web, iOS, Android, **anche le versioni sugli Store**: le app vecchie
  leggono `centro_classi` senza filtro e vedrebbero le classi «singole» nella lista Classi.
  Accettabile solo perché l'interruttore `centro` è ancora **spento** per tutti: va detto nel piano.
- Dopo la migrazione una **lettura vera via REST** (lezione dal guasto PGRST201 del 05/12).
- I giorni si contano in Italia (`oggi_roma()` / `oggiRoma()`).
- Fogli e modali nello stile di quelli del centro (`CorniceFoglio`).
- Tutto dietro l'interruttore `centro`.

## Approcci considerati

- **A. La lezione singola è una classe senza giorni fissi** — ✅ **scelto**. Una classe con
  `singola = true`, giorni vuoti, creata insieme alla sua unica lezione da una funzione.
  Tutto ciò che legge le lezioni (nome dalla classe) resta com'è. La classe non compare mai
  in Classi.
- **B. Lezioni senza classe** (`classe_id` facoltativo, nome nella lezione): toccherebbe ogni
  schermata del centro e le app sugli Store leggerebbero lezioni senza classe. Scartato.
- **C. Senza database** (classe settimanale spenta dopo): genera quattro settimane di lezioni da
  annullare a mano. Scartato.

## Il database (una migrazione)

`supabase/schema/centro_orario_2026-12-11.sql` (+ `…_indietro.sql`, + casi nuovi in
`tools/verifica-centro.sql`, provati con `tools/prova-centro/prova.sh`).

1. **`centro_classi.singola boolean not null default false`**; il check su `giorni` diventa:
   `singola` → `giorni` vuoto; altrimenti 1–7 giorni come oggi.
2. **`centro_genera_lezioni`** ignora le classi `singola` in tutti e tre i passi (oggi il primo
   passo cancellerebbe la lezione singola, perché il suo giorno non è fra i `giorni`), e **non crea
   lezioni nei giorni chiusi** (punto 4).
3. **Funzione `centro_lezione_singola(p_centro, p_data, p_ora, p_nome, p_durata, p_posti)`**,
   staff del centro: crea la classe `singola` e la lezione in una transazione, restituisce l'id
   della lezione. Data da oggi in poi. Cancellare una lezione singola = annullarla (come le altre).
4. **Tabella `centro_chiusure`** (`id`, `centro_id`, `data`, `classe_id` null = tutto il box,
   `nota` facoltativa, `creato_da`, `creato_il`; unica per centro+data+classe). Legge e scrive solo
   lo staff del centro (l'atleta no). Un trigger su insert **annulla** le lezioni già
   esistenti di quel giorno (tutte o della classe); su delete le **riattiva** se non sono ancora
   cominciate. Il generatore salta i giorni chiusi. Nel backup notturno (`TABLES` di `db-backup.yml`).
   *Scelta del costruttore*: `centro_lezioni.chiusura_id` (null = non annullata da una chiusura).
   Chiudere annulla solo le lezioni non già annullate e ci scrive la chiusura; riaprire riattiva
   **solo** le lezioni con quella `chiusura_id` (non le annullate a mano). Se sullo stesso giorno resta
   un'altra chiusura che le copre, passano a quella invece di riattivarsi.
5. **`centri.avvio_guidato_fatto boolean not null default false`** (*scelta del costruttore*): la
   procedura non ricompare su un altro dispositivo né dopo una reinstallazione. «Salta», «No» e la
   fine della procedura la segnano fatta.
6. **Realtime**: `centro_lezioni` (e `centro_chiusure`) nella pubblicazione `supabase_realtime`.
   La RLS vale anche sul canale: ognuno riceve solo le lezioni che può leggere.

## La notifica

Quando una lezione passa ad annullata (a mano o per una chiusura), i prenotati ricevono una push
«{classe} di {giorno} alle {ora} è annullata». Si appoggia a `send-reminders` (che già conosce il
centro, `send-reminders/centro.ts`) e alla tabella `notifications`, così compare anche nel centro
notifiche. Riaprire non manda niente. Una chiusura di un giorno con più lezioni manda **una**
push per persona.

## L'app

- **Avvio guidato** (`components/centro/`, nuovo): si apre in `Centro.jsx`/Home del box quando
  il titolare ha zero classi fisse e `centri.avvio_guidato_fatto` è falso; resta comunque il
  bottone in Classi vuota per rifarla.
  Passi: domanda → (sì) classi una per volta con «Aggiungi un'altra» → riepilogo «Ecco la tua
  settimana» → settimana.
- **Settimana**: per ogni giorno «Aggiungi lezione» (foglio nuovo) e «Chiudi giorno» (foglio:
  tutto il box o alcune classi, nota facoltativa); un giorno chiuso si vede come tale, con
  «Riapri». Per le chiusure oltre la settimana visibile: una voce «Chiusure» (elenco + nuova
  con scelta della data), in Classi.
- **Lista Classi**: filtra `singola = false`.
- **Tempo reale**: settimana del box, Home del box e schermate dell'atleta del centro si
  abbonano ai cambi di `centro_lezioni` del centro e rileggono.
- **Atleta** (decisione del committente, 11/12/2026: «deve vedere che non ci sono lezioni»):
  nessun «Box chiuso». In un giorno chiuso l'atleta non vede lezioni: quelle annullate da una
  chiusura (`chiusura_id` non null) **spariscono** dalle sue schermate; quelle annullate a mano
  restano visibili come annullate, come oggi. L'atleta **non legge** `centro_chiusure` (la policy di
  lettura è solo dello staff del centro); il tempo reale sulle lezioni gli basta.
- **Demo** (`npm run demo`): `rpcCentro` simula le funzioni nuove.

## Lasciato al costruttore

- Testi esatti, ordine dei campi nei fogli, se la procedura riusa `FoglioClasse` per ogni passo.
- Come raggruppare la push di una chiusura (lato database o in `send-reminders`).
- Dove sta esattamente la voce «Chiusure».
