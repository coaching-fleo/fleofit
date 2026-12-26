# Report a capitoli

> **SUPERATO il 26/12/2026.** Il committente ha bocciato i capitoli e poi una copia dello stile di un reel.
> Ha scelto **«Riquadri»**: una pagina sola, uguale da «Settimana» a 26 settimane e per «Dal… al…». In cima
> cosa fare, poi dodici quadrati sempre allo stesso posto (senza dato: «—» e il perché), «Come sta»,
> «Stazioni Hyrox» e «Seduta per seduta». Un tocco apre il dettaglio; l'analisi della corsa si apre da
> «Corse» e «Chilometri». Niente emoji né disegni. **Portati nell'app il 26/12/2026**:
> `components/report/`, `lib/riquadri/`, `docs/memoria/report.md` («9-riquadri»).
> Quanto segue vale solo per i calcoli dei capitoli, che i riquadri riusano.

25/12/2026. Versione B scelta dal committente, partendo dall'atleta. Stato: **prova in localhost**
(`../fleofit-app-prove-report`, voce `prove-report` di `.claude/launch.json`, porta 5261). L'app non è
stata toccata: si porta dentro solo ciò che il committente approva dopo averlo visto.

## Perché
Il coach vuole molte più informazioni nel Report. Quasi tutte sono già raccolte (sonno, HRV, «Come stai
oggi», note analizzate, gradimento, movimenti), ma il Report non le mostra o le riduce a una media. Tutte su
una pagina sola renderebbero il telefono illeggibile: si divide per domanda.

## Approcci valutati
- **A. Pagina unica**: la più semplice, ma lunghissima sul telefono.
- **B. Capitoli, «In breve» per primo**: scelta. Una domanda alla volta.
- **C. Riquadri scelti dal coach**: va configurata e vuole una tabella nuova.

## I capitoli dell'atleta
Stanno in `/report/:id`, sotto il periodo, con `&capitolo=` nell'URL.

| Capitolo | Risponde a | Contenuto |
|---|---|---|
| In breve | Come sta andando? | Tre conclusioni al massimo, ognuna col suo numero; numeri del periodo; gara in arrivo |
| Carico | Sta facendo troppo o poco? | Carico settimanale con la fascia normale, giorni duri di fila, RPE previsto e dichiarato |
| Recupero | Recupera? | Sonno, HRV e battito a riposo contro la sua media; le quattro risposte di «Come stai» separate |
| Hyrox e forza | Cosa allena e cosa trascura? | Le otto stazioni (volume, ultima volta), chili nel tempo |
| Corsa | Sta migliorando? | La sezione che c'è già, se `analisi_corsa` è acceso |
| Abitudini | Cosa salta e cosa gli piace? | Giorni e tipi di seduta saltati, gradimento, le parole delle note |

## Regole
- I grafici raccontano un andamento: un capitolo aperto dalla vista «Settimana» passa alle ultime 8 settimane.
- La vista «Settimana» resta com'è ed è il suo «In breve».
- 🔴 Una settimana in corso non si confronta mai con settimane intere: si dice «in corso» e resta fuori da medie,
  tendenze e consigli. Vale anche per il report di oggi, che oggi lo sbaglia (frase della squadra e
  «Ripeti la struttura di questa settimana»): si corregge quando si porta dentro.
- Dati assenti: si dice perché mancano. Mai uno zero, mai una media su pochi casi senza dire quanti sono.
- Volumi e chili sono quelli **prescritti** nelle sedute chiuse, e la pagina lo scrive.
- Le note sono parole dell'atleta: si citano, non si interpretano. Niente diagnosi dai dati del recupero.
- Le formule esistenti non si riscrivono (`caricoDi`, `rapportoCarico`, `parteTrascorsa`, `movimentiDi`,
  `riferimentoPrima`).

## Fuori
Massimali, peso, misure (decisione del 13/10/2026). Nessuna tabella nuova, nessuna scrittura.

## Dopo l'atleta
Squadra (tendenze, filtro gruppi, lista raccolta), gare e confronto dei tempi, PDF e notifica del lunedì.
