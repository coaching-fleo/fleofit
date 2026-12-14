# Assegna un workout su più date — design breve

Approvato dal committente il 14/12/2026 («Va bene la A, vai avanti»).

## Perché
Il coach vuole che la stessa seduta compaia più volte nel calendario della stessa persona
(un richiamo, un test ripetuto) senza rifare l'assegnazione giorno per giorno.

## Obiettivi
- Nel foglio «Assegna Workout» della scheda del workout (`WorkoutDetail`, passo 2) si
  scelgono **più giorni**. Ogni giorno è un'assegnazione a sé (`athlete_workouts`, una riga
  per data e per atleta), con stato, RPE e note propri.
- La scheda aperta da calendario, Home, archivio o profilo atleta apre **quella** data,
  non un'altra assegnazione dello stesso workout.

## Non obiettivi
- Nessuna migrazione: lo schema resta com'è (§0-bis).
- Niente ripetizione automatica («ogni lunedì per 4 settimane»): scartata (proposta B).
- ~~L'assegnazione dalla scheda dell'atleta resta a una data.~~ Aggiunta lo stesso giorno su richiesta del committente: stessa scelta dei giorni (`SceltaDate`), una notifica per workout.
- Nessun deploy di Edge Function.

## Approcci
- **A. Giorni liberi (scelto):** la data di oggi resta, «+ Aggiungi un altro giorno» ne
  aggiunge altre come pillole con la X. Semplice, regge date sparse.
- B. Ripetizione con regola: più veloce per i piani lunghi, più rigida, più spazio nel foglio.

## Come
- **Foglio:** `assignDate` diventa un elenco di date (almeno una), senza doppioni, in
  ordine. Il primo selettore resta il `CustomDatePicker` di oggi; «+ Aggiungi un altro
  giorno» apre lo stesso selettore e aggiunge la data. Pillole «lun 15 dic» con X (la X non
  c'è quando resta una sola data). Bottone «Conferma» / «Conferma (3 date)».
- **Inserimento:** una riga per atleta × data, in un solo `insert`.
- **Notifiche:** una sola per atleta, sulla **prima** data (`immediate` con quel `record_id`).
  *Scelta mia:* il testo resta quello di oggi («Il coach ti ha appena assegnato: …»), perché
  cambiarlo vorrebbe dire pubblicare `send-reminders`, condivisa con il sito.
- **Avvisi di carico** (`previsioneSquadra`): calcolati per ogni data, uno per data; con più
  date l'avviso porta il giorno davanti. *Scelta mia:* ogni data si valuta da sola, senza
  contare le altre date della stessa assegnazione (la previsione resta quella di oggi).
- **Quale assegnazione apre la scheda:** parametro nuovo `&aw=<id>` nei link a
  `/workout/:id`. Con `aw` la scheda legge quella riga (filtrata anche per atleta). Senza
  `aw` (link vecchi, notifiche già inviate, punti non aggiornati) sceglie con una funzione
  pura: oggi se c'è, se no la prossima da fare, se no la più recente. Oggi prende sempre la
  più avanti nel tempo.
- **Link aggiornati con `aw`:** quelli che hanno già l'id dell'assegnazione in mano —
  Calendario, Home atleta, archivio, profilo atleta, calendario del team, i cambi atleta e
  le notifiche dentro la scheda. Gli altri si affidano alla scelta sensata.
- La cache offline dell'assegnazione (`pushfit_cache_aw_…`) prende `_<aw>` in coda quando c'è.

## Lasciato a chi costruisce
Il dettaglio della grafica delle pillole (stile delle pillole già presenti nel foglio).
