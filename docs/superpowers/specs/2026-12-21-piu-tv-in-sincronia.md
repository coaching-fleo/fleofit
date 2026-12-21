# Più TV in sincronia — proposta (21/12/2026)

Richiesta del committente: avere lo stesso allenamento su più TV, col timer che va in
contemporanea (per esempio un box con due o tre schermi).

## Com'è oggi (letto nel codice il 21/12/2026)

- **La TV** apre la sua sessione con `tv_apri` (codice a 4 cifre e segreto), chiede cosa c'è in
  onda con `tv_stato` ogni 2,5 secondi (`OGNI_MS_STATO_TV`, `src/lib/sessioneTV.js`) e ascolta il
  canale broadcast `tv_<codice>` (`apriCanale` di `TVDashboard.jsx`).
- **Il telefono** manda il workout con `tv_collega(codice, workout)`, poi apre lo stesso canale
  `tv_<codice>` e trasmette un `timer_state` a **ogni secondo** (l'effetto su `currentIdx`,
  `timeLeft` e `isRunning` di `WorkoutDetail.jsx`), più `timer_close` quando si chiude.
- **La TV conta da sola** (`statoTV` di `src/lib/avanzaTimer.js`) a partire dall'ora in cui ha
  ricevuto l'ultimo stato, e si riallinea a ogni messaggio. Non confronta mai il suo orologio con
  quello del telefono.
- **Il telefono ricorda una sola TV** (`collegata` in `src/lib/codiceTV.js`, solo in memoria), e
  `tvCode` in `WorkoutDetail` è un solo codice.

## Cosa cambia

Il telefono diventa il regista di **più TV**: tiene un elenco di codici invece di uno, e
trasmette lo stesso `timer_state` su ogni canale `tv_<codice>`.

1. **`codiceTV.js`**: `collegata` passa da `{ workoutId, codice }` a `{ workoutId, codici: [] }`
   (massimo 4). `tvCollegata()` restituisce l'elenco, e servono `aggiungiTV` e `togliTV`.
2. **`WorkoutDetail.jsx`**: un canale per codice. L'invio di `timer_state` diventa un ciclo sui
   canali. Un `tv_pronta` da una TV fa rimandare lo stato a tutte (costa poco ed è più semplice).
3. **Foglio «Collega TV»**: se una TV è già collegata compaiono l'elenco delle TV («TV 4821»,
   «TV 1307», ognuna con «Scollega») e il bottone «Aggiungi un'altra TV», che apre il QR o il
   codice di sempre. `FoglioChiediTV` (passare un altro workout) lo manda a tutte le TV ricordate.
4. **Le TV non cambiano**: ognuna ascolta il suo canale come oggi. Funziona anche con
   `/tv-vecchia` e con il sito già pubblicato.
5. **Il database non cambia**: ogni TV ha la sua riga in `tv_sessions`, e `tv_collega` si chiama
   una volta per codice. `tv_collega` e il trigger `tv_sessions_controllo` non vietano due
   sessioni con lo stesso workout. Lo schema congelato non viene toccato.

## Quanto vanno d'accordo

Ogni secondo tutte le TV ricevono lo stesso messaggio, partito nello stesso istante. Lo scarto
fra due TV è quindi solo la differenza di **ritardo di rete** fra le due, di solito 50–300 ms,
e non si accumula: al secondo dopo si riallineano. Gli orologi interni delle TV non entrano in
gioco, perché ognuna conta dal momento in cui *lei* ha ricevuto il messaggio.

- **Al cambio di passo** può capitare che una TV cambi schermata e suoni il beep qualche decimo
  di secondo prima dell'altra. In una stanza si sente come un'eco leggera. Se dà fastidio, c'è
  la strada sotto.
- **Se il telefono si blocca**, ogni TV continua a contare da sola (come oggi). Tutte partono
  dall'ultimo messaggio, quindi restano allineate.
- **Le persone sfasate** (`persone`, `personeTV.js`) viaggiano nello stesso `timer_state`, e tutte
  le TV le mostrano uguali.

### Se servisse una sincronia più stretta (non nella prima versione)

Il telefono manderebbe l'**ora assoluta** di fine passo invece dei secondi rimasti, e ogni TV
misurerebbe all'avvio lo scarto fra il suo orologio e quello del server. Si arriverebbe sotto i
50 ms, ma serve una funzione «che ora è» nel database (una migrazione, quindi un sì) e si cambia
il modo in cui conta la TV, compresa quella vecchia. Lo propongo solo se l'eco della prima
versione si sente davvero.

## Variante scartata: un canale condiviso

Tutte le TV potrebbero ascoltare un canale comune (per esempio `tvgruppo_<id>`). Il telefono
manderebbe un messaggio solo, ma le TV dovrebbero sapere a quale gruppo appartengono: per
questo servono una colonna nuova o una RPC, quindi una migrazione, e le TV già pubblicate non lo
capirebbero. Con quattro TV al massimo, quattro messaggi al secondo sono pochi per Realtime.

## Limiti

- **Solo in memoria**, come oggi: chiudendo l'app si ricollegano tutte le TV. Si può valutare
  di ricordarle per qualche ora.
- **Batteria e rete del telefono**: con 4 TV i messaggi al secondo sono 4 invece di 1. È poco, ma
  il tetto a 4 serve anche a questo.
- **Challenge**: lo stato `challenge` del `timer_state` va a tutte le TV allo stesso modo. Da
  provare, perché `fineChallengeTV.js` mostra la fine su ogni TV.

## Test

- `codiceTV.test.js`: aggiungi, togli, tetto di 4, nessun doppione, nessun ricordo di un altro
  workout.
- `WorkoutDetailTV.test.jsx`: con due TV collegate, un `timer_state` parte su entrambi i canali;
  scollegarne una non chiude l'altra; `tv_pronta` da una TV fa rimandare lo stato.
- Ogni test nuovo va visto fallire rompendo il codice che copre (regola del §9).
- Prova vera: due TV (o due browser su `/tv`) e un telefono. Si controlla a occhio il cambio di
  passo e si guarda il ritardo nella console di ognuna.

## Dove arriva

- **Telefono**: con la prossima versione sugli Store (ed è disponibile subito sul sito, da
  telefono, dopo `app:main`).
- **TV**: non cambia, quindi nessuna attesa.
