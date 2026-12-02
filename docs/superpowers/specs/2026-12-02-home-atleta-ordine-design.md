# Home atleta: nuovo ordine e testata con il logo — design (corto)

Data: 02/12/2026 · Deciso con il committente in sessione, bozze in `.superpowers/brainstorm/` (A rivista).

## Perché
L'atleta apre l'app per sapere cosa fare oggi e come sta. La Home deve leggersi dall'alto
in basso in quest'ordine, con una testata di marca ma bassa.

## Cosa si vede, dall'alto
1. **Testata**: logo PUSHFIT grande (`<Logo />`) a sinistra, campanella delle notifiche a
   destra sulla stessa riga. Sotto, due righe strette: «Buongiorno,» (grigio, ~17px, bold)
   e il nome (~26px, black). **Tolte**: la data, la settimana ISO, la frase motivazionale.
   Niente foto (si vede già nel profilo).
2. **I 7 giorni** (`SettimanaAtleta`, già in prova da stamattina). L'elenco delle sedute
   sotto i giorni compare **solo** se si tocca un giorno diverso da oggi: oggi ha già la card.
3. **Allenamento di oggi**: `HeroOggi` **identica a oggi** (swipe, Completa, Apri scheda).
   Nel giorno di riposo restano le card di riposo di adesso.
4. **Messaggio del coach**: `CardDalCoach`, solo se c'è un messaggio non visto (già così).
5. **Dati dell'atleta**: con il Garmin collegato e dati presenti, `CardRecupero` in modalità
   `proprio` (sonno, Body Battery, HRV, FC a riposo), caricata pigra come in `AthleteDetail`.
   Senza Garmin (o senza dati), il riquadro della settimana di oggi (anello, serie, minuti/RPE).
6. **Poi, come adesso**: invito al risultato gara, gara in arrivo, «In arrivo», Extra.

Il ramo del giorno 1 (`vuoto`) non cambia, salvo la nuova testata.

## Approcci considerati
- **Scelto — riordinare `Home.jsx` riusando i pezzi esistenti**: nessun dato nuovo, nessuna
  migrazione (le giornate Garmin le legge già l'atleta, `leggiGiornate`).
- Scartato: una Home atleta nuova da zero — rifarebbe swipe, coda offline e modali che
  funzionano.
- Scartato: tessere Garmin nuove disegnate per la Home — `CardRecupero` ha già la modalità
  `proprio` e le regole «mai uno zero inventato».

## Vincoli
- `CardRecupero` e la lettura Garmin vanno **pigre**: `index` è a ridosso del limite (§2).
- Struttura dello swipe di `HeroOggi` intoccata (le tre trappole in `home-atleta.md`).
- Il titolo di oggi non deve più comparire due volte; i test che cercano il `heading` vanno
  ricontrollati.

## Lasciato a chi costruisce
Spaziature esatte, altezza del logo, come la testata si comporta su schermi stretti, dove
mettere la frase motivazionale se un giorno tornasse (oggi esce).
