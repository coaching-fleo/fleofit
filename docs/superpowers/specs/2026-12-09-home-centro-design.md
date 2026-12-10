# Home del centro per titolare e coach — design (09/12/2026)

## Perché
Chi lavora in un centro (box, palestra) apre PUSHFIT per gestire le lezioni del giorno.
Oggi trova la Home del coach personal e deve passare da Libreria → centro. Il titolare
(e i coach del centro) segue spesso **anche atleti in personal**: servono tutte e due le
visuali, a un tocco l'una dall'altra.

## Cosa si costruisce
- **Chi**: chi è `titolare` o `coach` in almeno un centro (`useMieiCentri`), con
  l'interruttore `centro` acceso. Gli admin che non sono membri del centro **non** la
  ricevono (entrano nei centri come titolari solo dal database, non da `centro_membri`).
- **Due visuali**, «Centro» e «Coach». La rotta `/` (`HomeOCentro`) mostra la Home del
  centro o la Home di oggi secondo l'**ultima scelta**, ricordata sul dispositivo
  (chiave `pushfit_visuale_<uid>`, da aggiungere al §8 di CLAUDE.md). La prima volta: Centro.
- **Passaggio: un selettore [Centro | Coach] nello STESSO punto delle due Home**
  (richiesta del committente: «non si può spostare da una parte all'altra»). Sta sotto il
  logo, al posto della scritta «Coach» di `HeaderCoach`; la voce accesa dice in quale
  visuale si è. Le due Home usano **la stessa testata** (`HeaderCoach`, con le stesse
  icone a destra: messaggio, notifiche, impostazioni), così logo e selettore non si
  spostano di un pixel. Chi non è in un centro vede la testata di oggi, con «Coach».
  Su desktop la voce del centro nella `BarraAlta` resta com'è. Prova:
  `SwitchVisuale.jsx` nella copia (stessa posizione misurata nelle due Home: 18,52).
- **La Home del centro: variante B2 «Carosello»** (scelta del committente; prova in
  `../fleofit-app-home-centro`, `HomeCentroProve.jsx` → `VarianteB2`), dall'alto:
  1. testata: quella della Home coach, col selettore [Centro | Coach] sotto il logo;
  2. scorciatoie a pillole: Settimana, Classi, Atleti, Coach (Coach solo al titolare) →
     `/centro/:id?scheda=…`;
  3. «Oggi · N lezioni · N prenotati»: le lezioni di oggi come card grandi da scorrere
     (ora grande, classe, barra dei prenotati, workout o «Scegli il workout»), le
     prossime prima e quelle già fatte in fondo, in grigio;
  4. «Da fare», solo se c'è qualcosa: lezioni dei prossimi 7 giorni senza workout
     («Assegna» → Settimana); abbonamenti scaduti, sospesi o che scadono entro 7 giorni
     («Vedi» → Atleti) — **solo al titolare**;
  5. «Domani»: le lezioni come righe.
- **Tocco su una lezione** (card o riga): apre `FoglioLezione`, lo stesso della
  Settimana, con le stesse azioni (scegli/togli workout, sposta l'ora, annulla).
- **Più centri**: il nome in testata diventa un menù per cambiare centro; si ricorda
  l'ultimo scelto insieme alla visuale.
- Nessuna migrazione: legge `leggiClassi`, `leggiLezioni`, `leggiAtletiCentro`, `leggiPrenotati`.

## Non obiettivi
- Niente notifiche nuove, niente statistiche del centro, niente modifica della barra in basso.
- La pagina del centro (`Centro.jsx`, quattro schede) resta com'è.

## Anti-obiettivi
- La Home del coach personal non deve cambiare per chi non è in un centro.
- Il chunk `index` non deve crescere: la Home del centro si carica **pigra**
  (`lazy`), come `CentroAtleta` in `HomeOCentro` (limite 620 KB, §2 di CLAUDE.md).
- Nessun lampeggio della Home sbagliata all'avvio: finché `useMieiCentri` è `null`, si
  usa l'ultima risposta salvata, come fa `useCentroAtleta` per l'atleta.

## Approcci considerati
- **A. La Home è la pagina del centro di oggi** (quattro schede): poco lavoro, ma è uno
  strumento, non un riepilogo. Scartata dal committente.
- **B. Home nuova con il riepilogo**: scelta. Fra le varianti (B, B2 Carosello, B3
  Conto, B4 Card unica, più A Agenda e C Linea) il committente ha scelto **B2**.
- Interruttore Centro/Coach nella barra in basso: scartato, due app in una barra.

## Lasciato a chi costruisce
- Il nome dei componenti (`HomeCentro.jsx` + `HomeCentroUI.jsx`, con la logica pura in
  `src/lib/homeCentro.js` coperta da test: «da fare», ordine delle card, scadenze).
- Desktop: stessa Home, larghezza `max-w-3xl`, come la prova.
- Memoria: `docs/memoria/centro.md`, nuova sezione «Home del centro».
