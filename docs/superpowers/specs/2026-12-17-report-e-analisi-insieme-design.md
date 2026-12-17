# Report e Analisi in una pagina sola: lo zoom nel tempo

17/12/2026 · scelta del committente: «Zoom nel tempo (A)».

## Perché

Oggi sono due pagine: il **Report** (`/report`, `/report/:id`) dice *cosa fare*
guardando una settimana, su telefono e desktop; **Analisi** (`/analisi`) dice
*come sta andando* su 4–26 settimane, solo su desktop. Il coach deve sapere
quale aprire, e dal telefono l'andamento lungo non lo vede. Una pagina sola,
con un selettore del periodo, tiene insieme le due domande.

## Approcci considerati

- **A · Zoom nel tempo (scelto).** Un selettore *Settimana · 4 · 8 · 12 · 26* in
  testa al Report. «Settimana» è il report di oggi; le altre mostrano i grafici
  di Analisi sullo stesso periodo. Squadra e atleta, telefono e desktop.
- B · Due schede «Settimana» / «Andamento»: più semplice, ma restano due mondi
  con due modi di scegliere il periodo.
- C · Analisi in fondo al report: un solo scorrimento, ma il report si allunga
  troppo sul telefono.

## Come funziona

- **Il selettore** sta nella testata del Report, sotto il titolo, sia nel report
  squadra sia in quello atleta: `Settimana · 4 sett · 8 · 12 · 26`. Il periodo
  vive nell'URL (`?periodo=8`), come oggi in Analisi: il browser torna indietro
  e il link si può mandare.
- **Settimana** (predefinito): il Report di oggi, invariato, con le frecce
  della settimana.
- **4–26 settimane**: le frecce spariscono, la testata dice l'intervallo
  («Ultime 8 settimane · 21 ott – 15 dic»). Sotto, i numeri e i grafici di
  Analisi: numeri del periodo col confronto, aderenza per settimana, atleti ×
  settimane, minuti per categoria, come sta, gradimento, ACWR, RPE contro
  previsto, tabella atleti; nel report atleta anche lo storico di un esercizio.
- **Filtro per categoria**: solo nelle viste lunghe.
- **Toccare un atleta** (nella mappa o nella tabella della squadra) apre il suo
  report con lo **stesso periodo** (`/report/:id?periodo=8`), non più un filtro
  dentro Analisi.
- **Telefono**: i riquadri vanno uno sotto l'altro; la mappa atleti × settimane
  scorre di lato; la tabella atleti diventa una lista. Esporta CSV e Stampa solo
  su desktop.
- **`/analisi`** rimanda a `/report?periodo=8` (con `atleta` → `/report/:id`),
  così i link vecchi funzionano. La voce «Analisi» sparisce dalla barra desktop;
  il bottone della Home che apriva Analisi apre `/report?periodo=8`.
- **Peso**: i grafici si caricano solo quando si sceglie un periodo lungo
  (`lazy`), il Report della settimana non si appesantisce (CLAUDE.md §2).

## Non-obiettivi

- Nessun calcolo nuovo: i numeri sono quelli di `src/lib/analisi.js` e del report.
- Nessuna tabella nuova, nessuna migrazione.
- Le indicazioni («Prossima settimana») restano solo nella vista Settimana.

## Lasciato a chi costruisce

- Il disegno esatto del selettore (segmentato come quelli dell'app).
- Come dividere `Analisi.jsx` in una parte riusabile (lettura + contenuto) e il
  rimando.

## Dove

Fase 1 nella copia di prova `../fleofit-app-prove-recap`, insieme al recap e alle
regole del report: nell'app vera solo quando il committente ha scelto.
