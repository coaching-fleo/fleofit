# Home atleta — lo stile «Trio» (05/12/2026)

## Perché
Il committente vuole una Home atleta dall'aspetto **minimal ma d'impatto**, come Bevel:
si vede tutto senza confusione e i dati stanno in cerchi con numeri grandi più una
frase che li spiega. Cambia l'aspetto, non la struttura. Fondo scuro e colori PUSHFIT restano.

## Deciso col committente (prove in localhost, copia `../fleofit-app-home-atleta`)
- **Ordine invariato**: 7 giorni, allenamento di oggi, messaggio del coach, poi il resto.
- **Dati = variante 1 «Trio»**: una carta con tre anelli affiancati divisi da linee
  sottili, numero grande dentro, nome sotto; nella stessa carta la frase (titolo in
  grassetto + due righe grigie). **Niente emoji.**
- **Fonte dei dati = Garmin se c'è, altrimenti la settimana** (come oggi `DatiAtleta`).
  - Senza Garmin: **Fatti** `fatti/assegnati` (giallo brand) · **Fatica** RPE media /10
    (magenta custom) · **Di fila** giorni di serie (verde acqua gym).
  - Con Garmin: **Recupero** = Body Battery caricata (giallo) · **Sonno** = punteggio
    (azzurro running) · **Stress** = stress medio (verde acqua). Frase = `riepilogo.frase`.
- **«Solo sotto»**: lo stesso linguaggio (carta `#161618`, raggio 26px, bordo quasi
  invisibile, ombra morbida, etichette non in maiuscolo) va alle card **sotto** i dati:
  invito al risultato, gara in arrivo, «In arrivo». I 7 giorni e la card di oggi restano come sono.

## Vincoli
- Nessun dato inventato: un valore che manca è «—» con l'anello vuoto, mai uno zero
  (la prima settimana mantiene le sue regole: RPE spenta sotto `MINIMO_PRECEDENTI`).
- `DatiAtleta` resta pigro (peso di `index`).
- Nessuna migrazione: si usano solo dati già letti.
- Il riquadro di recupero completo (`CardRecupero`) resta nella scheda atleta del coach.

## Approcci considerati
1. **Trio** (scelto): il più vicino a Bevel, tre dati alla pari.
2. Anelli concentrici (Apple Fitness): compatti ma i numeri si leggono peggio.
3. Numeri con barrette: il più minimal, ma meno impatto.

## Lasciato al costruttore
Animazione d'entrata degli anelli (riusare `anello-progresso`), testi esatti della frase
della settimana, test.
