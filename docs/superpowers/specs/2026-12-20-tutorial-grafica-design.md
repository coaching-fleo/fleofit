# Tutorial del coach: grafica «Faro» e mai bloccati — design

Data: 20/12/2026. Parte da `2026-12-19-tutorial-coach-design.md` (il tutorial esiste ed è su `main`).

## Perché

Il committente ha provato la guida: «ci siamo come idea, ma graficamente è un pugno in un
occhio». Quattro difetti, con le sue parole:

1. i suggerimenti sono troppo larghi e graficamente piatti;
2. le zone evidenziate sono quadrati, non sinuose;
3. nel crea workout i blocchi evidenziati bloccano la visuale del builder;
4. se clicca qualcosa di sbagliato si blocca e non può procedere nella guida.
   (Più «alcuni passaggi poco chiari»: quali, non l'ha detto.)

Successo = la guida sembra parte dell'app, si capisce sempre cosa toccare, il builder resta
leggibile, e non esiste un punto da cui si possa uscire solo con «Salta».

## Approcci considerati

Tre grafiche provate sulla copia `fleofit-app-prove-guida` (A Faro, B Pillola, C Barra),
tutte con il foro arrotondato e il builder libero. **Scelta del committente: A, il Faro.**
B (più piccola, velo chiaro) e C (sempre striscia lontana dal tasto: disturba meno ma indica meno)
sono scartate. La copia resta come riferimento visivo finché la A non è nell'app.

## Cosa si costruisce

### 1. Il velo e il foro (CorniceTutorial)
- Lo scuro è **un solo strato** con un foro dagli angoli arrotondati (raggio 18, al massimo
  metà del lato corto del foro), opacità .78. Il foro **scorre** da un tasto all'altro
  (0,4 s, curva morbida), non salta.
- Il contorno: anello giallo `#f1c517` di 2 px, bagliore giallo intorno e dentro, la pulsazione
  di sempre (`buco-pulsa`) su uno strato a parte (l'animazione non deve cancellare il bagliore).
- I tocchi fuori dal foro nei «fai» restano bloccati come oggi (pannelli), ma i pannelli sono
  **trasparenti**: il colore lo fa solo lo strato del foro.
- **Foglio intero** (foro più alto del 42% dello schermo: tipi di blocco, parametri, Salva
  blocco…): niente scuro, solo il contorno; il fumetto diventa una **striscia** larga (max 520)
  dal lato opposto al foro, senza punta. È la risposta al punto 3.

### 2. Il fumetto «Faro» (Fumetto)
- Largo 300 (meno su schermi stretti), vetro scuro (`#18181b` al 90%, sfocatura, bordo bianco
  al 9%, ombra profonda), angoli 22, una **riga di luce gialla** sottile in cima.
- La **punta** verso il centro del tasto (sopra o sotto, a seconda del lato).
- In alto, in giallo maiuscolo piccolo: **«Tocca qui»** (mano) nei «fai», **«Guarda»** (occhio)
  nei «guarda». Poi titolo (16, black) e testo (13, grigio), una o due righe.
- «Avanti» è una **freccia tonda gialla** a destra del testo; i `bottoni` dei passi
  (Iniziamo/Salta, Continua/Più tardi…) restano pillole, il primo giallo.
- Sotto, una **barretta di avanzamento** gialla al posto di «4 di 21».
- «Salta» in alto: più piccolo, vetro, testo grigio chiaro.
- Movimento ridotto (`prefers-reduced-motion`): niente scorrimento del foro né pulsazione.

### 3. Mai bloccati
Oggi, se il tasto del passo sparisce (il coach ha chiuso un foglio, è andato su un'altra pagina,
ha scelto una strada diversa), dopo 4 s il fumetto dice «Non trovo il tasto: continua tu, ti
aspetto qui» e offre «Salta questa tappa». Nel capitolo 2 salta la tappa intera.
Nuova regola:
- **Ti sei spostato**: se il tasto non c'è (subito se si è cambiata pagina rispetto a quella
  del passo, dopo 1,5 s altrimenti) il fumetto diventa «Torniamo al passo» con due pulsanti:
  **«Riportami lì»** (giallo) e **«Salta questo passo»** (quieto).
- «Riportami lì» torna alla pagina in cui il passo è cominciato e, se il passo aveva bisogno di
  un foglio aperto dal passo prima (es. «Scegli il tipo» dopo «Aggiungi blocco»), **rifà il
  passo prima**. Ogni passo può dire a quale passo tornare (`ritorno`); senza, si torna al passo
  stesso sulla sua pagina, e se il suo tasto non c'è neanche lì, al passo prima.
- «Salta questo passo» salta **un passo**, anche nel capitolo 2, a meno che il passo dopo
  dipenda da questo: allora salta fino al primo passo che si può fare (chi lo sa è il capitolo:
  un passo può dire `saltaFinoA`). «Salta questa tappa» sparisce.
- Il tocco sbagliato dentro il foro (un altro tipo di blocco, un altro esercizio) non è un
  errore: la guida va avanti lo stesso, come oggi.

### 4. Passi più chiari
- Ogni «fai» dice in parole cosa toccare, col nome che c'è sullo schermo; testi corti (una o
  due righe nel fumetto da 300). Si rileggono i testi dei due capitoli con questa regola.
- I passi segnalati poco chiari dal committente, quando li dirà, si riscrivono qui.

## Non si fa
- Niente cambi ai contenuti dei capitoli (ordine e numero dei passi) oltre ai testi e a
  `ritorno`/`saltaFinoA`.
- Niente database: tutto è nel client. Avvio sotto i 700 KB: la cornice e il fumetto sono già
  pigri (si caricano con la guida), e devono restarlo.

## Vincoli
- Colori della palette (§6 di CLAUDE.md), testi italiani corretti e cordiali, nessuna emoji.
- Tasto indietro Android: «Salta» resta il bottone `data-indietro` (indietroAndroid.js).
- I test della cornice e dei capitoli vanno aggiornati (oggi controllano «4 di 21», i
  pannelli col colore, «Salta questa tappa»).

## Lasciato a chi costruisce
- Le misure esatte (ombre, sfocatura) si prendono dalla variante A della copia di prova
  (`fleofit-app-prove-guida/src/components/tutorial/Fumetto.jsx` e `CorniceTutorial.jsx`).
- Quali passi hanno `ritorno` e `saltaFinoA`: si decide passo per passo leggendo i capitoli.
