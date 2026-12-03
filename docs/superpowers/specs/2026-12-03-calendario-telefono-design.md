# Calendario del telefono — design

> 03/12/2026 · deciso con il committente in sessione. Taglia: lavoro medio.

## Perché
L'atleta vuole vedere nel calendario del telefono (iPhone o Android) i giorni in cui ha
un allenamento, come succede con Runna: l'app chiede il permesso e scrive lei gli eventi.
È **solo un promemoria del giorno**: per leggere il workout si apre comunque PUSHFIT.

## Obiettivi
- L'atleta accende «Calendario del telefono» e trova i suoi allenamenti nel calendario di sistema.
- Il calendario si tiene in pari da solo: workout spostati o cancellati spariscono o si spostano.
- Spegnendo, tutto quello che abbiamo scritto se ne va in un colpo.

## Non obiettivi
- Niente web: l'atleta usa solo l'app. Sul web la riga non compare.
- Niente coach (avrebbe gli allenamenti di tutti gli atleti).
- Niente dettaglio del workout nell'evento, niente orario.
- Niente aggiornamento con l'app chiusa.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)
- Eventi doppi, o eventi rimasti dopo che il coach ha cancellato il workout.
- Eventi mischiati nel calendario personale dell'atleta, impossibili da togliere tutti insieme.
- Il permesso chiesto a freddo all'avvio.

## Approcci considerati
1. **Libreria `@ebarooni/capacitor-calendar` 8.12 — SCELTA** (dal committente: codice nativo già
   collaudato, meno sorprese su Android). Compatibile con Capacitor 8, mantenuta, sa creare un
   calendario dedicato su iOS e Android e scrivere eventi di tutta la giornata.
2. Plugin nostro (EventKit + CalendarContract): più controllo, più lavoro, da collaudare noi.
3. Link di abbonamento ICS: scartato — non chiede il permesso come Runna, su Android Google
   aggiorna con ore di ritardo.

## Com'è fatto
- **Calendario dedicato «PUSHFIT»**, colore giallo brand `#f1c517`. Su Android come account
  locale. Il suo id si salva sul dispositivo (chiave nuova `pushfit_calendario_<uid>`, da
  aggiungere al §8 di CLAUDE.md); se il calendario non c'è più (cancellato dall'utente) si ricrea.
- **Eventi di tutta la giornata**, titolo = emoji della categoria + nome del workout **senza il
  codice** (`separaCodice`), es. «🏋️ Hyrox · Engine 40'». Note: «Apri PUSHFIT per vederlo».
- **Cosa entra**: i workout assegnati all'atleta da oggi in avanti, più le gare (Event).
  Il passato no. Un completato di oggi resta.
- **Sincronizzazione**: a ogni apertura/ritorno in primo piano dell'app e dopo una modifica fatta
  dall'atleta. Il modo più robusto: si confronta l'elenco voluto con quello già scritto (mappa
  workout → id evento salvata sul dispositivo) e si crea/aggiorna/cancella solo la differenza.
  La logica che decide la differenza è **pura**, in `src/lib/calendarioTelefono.js`, con i test.
- **Dove si accende**: Impostazioni, riga «Calendario del telefono» con interruttore (solo atleta,
  solo nativo). Il permesso si chiede al primo tocco. Permesso negato → la riga lo dice e porta
  alle impostazioni del telefono. Spegnere = cancellare il calendario «PUSHFIT».
- **Database**: nessuna modifica.
- **Rilascio**: serve una versione nuova sugli Store (plugin nativo).

## Scelte mie, da controllare
- **iOS chiede l'accesso completo al calendario, non quello di sola scrittura.** Con la sola
  scrittura iOS non lascia creare un calendario dedicato né ritrovare gli eventi per spostarli o
  cancellarli: si rischierebbero proprio i doppioni dell'anti-obiettivo. Lo fa anche Runna. Il
  testo del permesso in `Info.plist` (`NSCalendarsFullAccessUsageDescription`) dirà che leggiamo
  solo il calendario PUSHFIT.
- Android: permessi `READ_CALENDAR` e `WRITE_CALENDAR` nel Manifest.
- Un invito discreto in Home la prima volta: rimandato, si parte dalla sola riga in Impostazioni.
- Il plugin si chiama sempre con `.catch` e solo se `Capacitor.isNativePlatform()`.

## Lasciato a chi costruisce
- Emoji per categoria, testo esatto delle righe e degli errori.
- Come intercettare il ritorno in primo piano (c'è già `@capacitor/app`).
- Dove scrivere la storia: `docs/memoria/impostazioni.md`.
