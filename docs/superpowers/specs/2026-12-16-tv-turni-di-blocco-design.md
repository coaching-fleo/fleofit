# TV: da che blocco parte ogni persona (turni di blocco) — design

Data: 16/12/2026. Approvato in sessione dal committente («B, va bene così, parti»).

## Perché
Allenamento di gruppo con due (o più) blocchi in fila, per esempio due AMRAP: un gruppo fa il
primo e l'altro il secondo nello stesso tempo, poi si scambiano. Serve quando gli attrezzi non
bastano per tutti sullo stesso blocco. Oggi sulla TV si sceglie solo l'esercizio di partenza, e
solo se il workout ha un EMOM o un ON/OFF (`bloccoAScaglioni` di `src/lib/personeTV.js`): con due
AMRAP il tasto «Persone sulla TV» non compare nemmeno.

## Cosa si costruisce
- **Blocchi a turni**: AMRAP, EMOM, ON/OFF, e Interval/For Time solo con un tempo fisso
  (time cap > 0). Riscaldamento, Rest, Cash In e Cash Out restano di tutti, insieme.
- **Telefono, scheda della persona**: sopra «Parte da» la sezione **«Blocco»**, se il workout ha
  almeno due blocchi a turni: i blocchi a turni per nome e numero («Blocco 3 · AMRAP · 12:00»), con
  le pillole di chi altro parte da lì. «Parte da» (l'esercizio) resta com'è e compare solo se c'è un
  EMOM o un ON/OFF; i «chi altro parte da qui» contano solo le persone dello stesso blocco.
  Una persona nuova prende il blocco dell'ultima aggiunta (si aggiungono a gruppi) e il primo
  esercizio libero **fra le persone del suo blocco**. Nell'elenco: «Blocco 3 · AMRAP · Parte da SkiErg».
- **Il tasto «Persone sulla TV»** compare anche con due o più blocchi a turni, senza EMOM/ON-OFF.
- **Rotazione**: con N blocchi a turni, nel turno j (il blocco a turni che il timer sta facendo) chi
  è partito dal blocco s fa il blocco a turni (j + s − 1) mod N. Con due: si scambiano. Con tre:
  ruotano.
- **Durate diverse (scelta B del committente)**: si permette. Il tempo del turno è quello del
  blocco che il timer sta facendo. Chi fa un blocco più corto lo finisce prima: la sua carta lo
  dice con un conto alla rovescia suo, poi «Finito · aspetta il cambio». Chi fa un blocco più lungo
  in un turno più corto si ferma al cambio: la sua carta dice «Questo turno: 8:00».
- **TV**: nel turno, al posto del carosello, le carte dei blocchi a turni **una accanto all'altra**,
  tutte accese, ognuna con le pillole di chi la sta facendo in testa. Negli EMOM e ON/OFF le righe
  si colorano come oggi, calcolate dal tempo passato nel turno quando il blocco non è quello del
  timer. Il timer scrive «Turno 1 di 2» e «Ognuno al suo blocco»; il riposo di un ON/OFF vale per un
  gruppo solo, quindi lo dice la sua carta e non il timer. Prima del via, nella pausa, in un Rest o nella preparazione che precedono un turno, le
  stesse carte con le pillole tratteggiate («dove andrà ognuno»).
- **Viaggio**: il campo `blocco` (in base 1) di ogni persona, dentro il `timer_state` che il
  telefono già manda. Nessuna tabella, nessuna colonna. Persona senza `blocco` = blocco 1: le app e
  le TV vecchie si comportano come oggi.

## Non obiettivi
- I beep restano quelli del timer: chi fa un EMOM in un turno di AMRAP non sente il «nuovo minuto»
  (la TV glielo mostra).
- Non si sceglie quali blocchi a turni ruotano: ruotano tutti quelli del workout. Chi lascia tutti
  sul blocco 1 non vede nessuna differenza da oggi.
- La sequenza del timer sul telefono non cambia (nessun turno allungato).

## Approcci considerati
1. **Solo blocchi di uguale durata** (A): semplice, mai sbagliato, ma il committente vuole
   anche durate diverse. Scartato dal committente.
2. **Durate diverse permesse, turno = blocco del timer** (B, scelto): un solo timer, la TV calcola
   tutto dal tempo passato nel turno; il prezzo è il blocco lungo tagliato nel turno corto, scritto
   sulla carta.
3. **Turno lungo quanto il blocco più lungo**: cambierebbe la sequenza del timer sul telefono
   (e quella che la TV ricostruisce), con app vecchie sugli Store che non la conoscono. Scartato.

## Dove
- Logica pura: `src/lib/personeTV.js` (blocchi a turni, rotazione, persona nuova) e
  `src/lib/schermoTV.js` (`statoTurni`: quali carte, chi, tempo nel turno), con test.
- Telefono: `FoglioPersoneTV.jsx`, `WorkoutDetail.jsx` (`eserciziPerPersone`, `TastiTelecomando`).
- TV: `TVDashboard.jsx`, `TVDashboardUI.jsx` (le carte del turno affiancate).
- Memoria: `docs/memoria/scheda-workout.md`, sezione nuova «9-tv-turni».
- Arriva: TV e sito con `app:main`; il foglio sul telefono con il prossimo aggiornamento Store.
