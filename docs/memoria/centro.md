# Il Centro: box, palestre e studi

> Spec: `docs/superpowers/specs/2026-12-05-centro-design.md` (approvata il 05/12/2026).
> Piani: `docs/superpowers/plans/2026-12-05-centro-1-database.md` (database e logica pura);
> `docs/superpowers/plans/2026-12-05-centro-2-coach.md` (titolare e coach, fatto il 05/12/2026);
> i piani 3 (atleta) e 4 (ingresso, scadenze, uscita) si scrivono dopo.

## Cos'è

Un terzo tipo di cliente oltre al coach singolo: il **centro** (box, palestra, studio) dà
l'app a tutti i suoi iscritti. Il titolare (un coach che gestisce anche il centro) o un
coach abilitato creano le **classi** a orario fisso, ci attaccano i **workout** del
giorno; gli atleti si **prenotano** (posti massimi) e vedono il workout della lezione,
anche prima di prenotarsi. Un atleta può stare in più centri e avere anche un coach
personal: le due cose restano separate. Nome deciso dal committente: **Centro** (non
«box»). Nelle schermate dell'atleta, dove si può, si legge il nome vero del centro.

## Stato

- ✅ **Migrazione applicata a mano dal committente il 05/12/2026** (sì esplicito in sessione;
  controlli preliminari della sezione 0 puliti: le sei policy attese, nessuna in più):
  `supabase/schema/centro_2026-12-05.sql`, diciassettesima eccezione (CLAUDE.md §0, 0-bis).
- 🔴 **La prima verifica in produzione si è fermata** su `centro_crea`: in produzione
  `workouts.date` è **NOT NULL**, nella copia locale no. Segnaposto e copia nascevano senza
  data. Corretto con `supabase/schema/centro_correzione_2026-12-05.sql` (ridefinisce solo
  `centro_crea` e `centro_assegna`); la copia locale ora ha `date not null` come la produzione.
  Provato in locale: versione applicata + correzione + verifica = PASSATI.
  ✅ Correzione applicata e `tools/verifica-centro.sql` **passata in produzione** il 05/12/2026
  (l'editor di Supabase mostra solo «Success»: un controllo fallito darebbe l'errore `FALLITO: …`).
- ✅ Provata in locale: `tools/prova-centro/prova.sh` monta una copia ridotta del
  database (`tools/prova-centro/base-locale.sql`), applica la migrazione e lancia
  `tools/verifica-centro.sql`. Esito `TUTTI I CONTROLLI DEL CENTRO SONO PASSATI`.
  22 casi; ogni regola qui sotto è stata rotta apposta almeno una volta e il caso
  giusto si è fermato.
- ✅ Lato app: `src/lib/centro.js` (pura) e `src/lib/centroDb.js` (accesso).
- ⏸️ **Sospeso il 14/12/2026** (decisione del committente; ✅ interruttore messo a `spenta` dal committente lo stesso giorno): restano solo Atleta e Coach. Lo stesso
  interruttore `centro` ora nasconde anche la scelta «Centro» dell'iscrizione (`Iscrizione.jsx` →
  `p.centroAcceso`, `IscrizioneGuidata.jsx`) e la voce «Centro» della riga «Vista» in Impostazioni
  (prima restava, grigia). Spegnere e riaccendere: `tools/centro-interruttore.sql`. Le app sugli Store
  prima di questa modifica mostrano ancora «Centro» nell'iscrizione (il server la accetta: per
  chiuderla anche lì servirebbe toccare `iscrivimi_staff`, cioè una migrazione).
- ✅ **Piano 2 fatto il 05/12/2026** (titolare e coach), tutto dietro l'interruttore `centro`
  (spento): vedi «Le schermate del coach» qui sotto.
- ✅ **Piano 3 fatto il 05/12/2026** (l'atleta): vedi «Le schermate dell'atleta». ✅ `send-reminders` pubblicata il 05/12/2026.
- ✅ **Piano 4 fatto il 05/12/2026** (ingresso col link, scadenze, uscita): vedi «Ingresso, scadenze e uscita».
  ✅ **`send-reminders` pubblicata il 05/12/2026** (versione 81, su richiesta del committente): il giro
  `morning` del 06/12 va controllato nei log.
- ✅ **`supabase/schema/centro_coach_2026-12-05.sql`: applicata a mano dal committente il 05/12/2026**
  («Sì, applico centro_coach», diciottesima eccezione), `tools/verifica-centro.sql` passata col caso 23. È una funzione sola, `centro_coach(p_centro)`, che
  dà allo staff del centro i nomi dei coach; **l'email solo al titolare** (e agli admin): agli
  altri coach arriva `null` (decisione del committente, 05/12/2026). Finché manca, la scheda Coach permette
  di aggiungere e mostra «L'elenco dei coach arriva con il prossimo aggiornamento del database.».
  Provata in locale (`prova.sh` la applica; `SENZA_COACH=1` per saltarla), caso 23 della verifica,
  che finché la funzione manca si salta con «SALTATO: 23.».
- ⏳ **Avvio guidato, lezioni singole, chiusure (11/12/2026)**: l'app è fatta, la migrazione
  `supabase/schema/centro_orario_2026-12-11.sql` ✅ è **applicata a mano dal committente l'11/12/2026**
  (ventitreesima eccezione; ✅ `tools/verifica-centro.sql` passata, casi 25–32 compresi), il modo `lezioni_annullate` di `send-reminders` ✅ **è pubblicato** (11/12/2026, versione 86).
  Vedi «Avvio guidato, lezioni singole, chiusure» in fondo.

## Le schermate del coach (piano 2)

- **Dove si entra**: telefono, Libreria → voce col nome del centro (o «Centri» se sono più
  di uno); desktop, la stessa voce nella `BarraAlta` (sul desktop la Libreria non c'è).
  Tutte e due leggono `useMieiCentri` (titolare o coach, `[]` con l'interruttore spento).
  L'admin crea i centri da Impostazioni → «Centri» (`FoglioCentri`) ed entra in ogni centro
  come titolare. Rotte `/centro` (la scelta) e `/centro/:id`, dentro `SoloSeAccesa nome="centro"`.
- **`Centro.jsx`**: tre schede in `?scheda=` — Settimana, Classi, Coach (Coach solo al
  titolare). La settimana tiene il giorno in `?giorno=`. Su schermo grande la pagina è
  `lg:max-w-6xl` e la settimana diventa sette colonne.
- **Settimana** (`SettimanaCentro` contenitore, `SettimanaUI` presentazione): le quattro
  assegnazioni della spec §6.2 — tocco sulla lezione (`FoglioLezione`: workout, sposta l'ora,
  annulla con i prenotati avvisati nella conferma), «Workout del giorno», «Seleziona» con le
  caselle. Solo sulle lezioni `assegnabile` (`centroSettimana.js`): né passate, né cominciate,
  né annullate. Ogni scrittura passa da `assegnaA` e poi **rilegge**: copie e posti li decide
  il database. La scelta (`FoglioSceltaWorkout`) mostra i workout miei e quelli del centro,
  senza il segnaposto; «Crea nuovo» apre il builder con `?centro=&lezioni=&date=`.
- **Builder** (`CreateWorkout.jsx`): con `?centro=` salva con `centro_id`, assegna alle lezioni
  e torna alla settimana; la riga «Per {centro} · N lezioni». Ignorato in modifica, con
  `aw_id`, `athlete_id` o un modello. Se l'assegnazione fallisce il workout resta salvato e
  lo dice («Workout salvato, ma non assegnato: riprova dalla lezione.»).
- **Classi** (`ClassiUI`, `FoglioClasse`): nuova, modifica, disattiva/riattiva. Cambiare
  una classe non tocca le lezioni con prenotati (lo dice il foglio dopo il salvataggio).
- **Coach** (`CoachUI`, solo titolare): aggiunge per email un account che esiste già, mai un
  atleta seguito in personal; «Togli» lo fa uscire dal centro, la sua riga `staff` resta.
- **Fogli**: tutti in `CorniceFoglio` (la cornice di `FoglioListaCoach`: foglio dal basso sul
  telefono, pannello laterale sul desktop, X «Chiudi»).
- **Demo**: `npm run demo` ha il «CrossFit Demo» (`src/demoCentro.js`): tre classi, lezioni da
  una settimana indietro a 28 giorni avanti, il WOD dei primi due giorni feriali già assegnato,
  quattro iscritti (uno scaduto, uno sospeso). Le funzioni SQL sono simulate in
  `rpcCentro`, semplificate: nella demo si entra da titolare.

- 🔴 **05/12/2026, guasto in produzione dopo la migrazione**: `workout_lezione` era nata con
  una chiave esterna verso `workouts`, la seconda fra le due tabelle. PostgREST rifiuta ogni
  select su `athlete_workouts` che scrive `workouts(...)` (PGRST201, «more than one
  relationship»), cioè quasi tutte le letture dell'app, anche delle versioni sugli Store.
  Trovato preparando il piano 3, con una lettura di prova sulla produzione. La verifica SQL
  non poteva vederlo (non passa da PostgREST). Correzione:
  `supabase/schema/centro_fk_2026-12-05.sql` (toglie la chiave, un trigger fa il
  `set null`), caso 24 della verifica. ✅ Applicata a mano dal committente il 05/12/2026 (diciannovesima eccezione): le letture
  `athlete_workouts → workouts(...)` e `workouts → athlete_workouts(...)` via REST rispondono di nuovo.
  ⚠️ **Dopo ogni migrazione** si prova anche una lettura vera via REST, non solo l'SQL.

## Le schermate dell'atleta (piano 3)

Fatto il 05/12/2026 (`docs/superpowers/plans/2026-12-05-centro-3-atleta.md`), tutto dietro
l'interruttore `centro` (spento = l'app di oggi, senza letture).

- **Chi è** (`useCentroAtleta`, `src/useCentroAtleta.js`): `{ tipo, centri }`, con `tipo` fra
  `solo-centro` · `entrambi` · `personal` · `nessuno` (`tipoAtleta` di `centro.js`: una riga in
  `coach_atleti` = ha il personal). Una lettura per avvio (`leggiCentroAtleta` di `centroDb.js`),
  condivisa da rotta, barra e card; l'ultima risposta in `pushfit_tipo_atleta_<uid>`, così
  la Home del solo centro non lampeggia sulla Home di oggi e l'avvio senza rete funziona.
  `azzeraCentroAtleta()` per i test e per il piano 4 (ingresso in un centro).
- **Solo centro**: `/` è il centro (`HomeOCentro` → `CentroAtleta home`), la barra è
  Centro · Storico · Profilo. Il **Profilo** non nomina un coach e non ha le voci del personal
  (Come sto andando, Prossimi allenamenti, Personal record, Allenamento libero): resta lo
  Storico. ⚠️ È l'anti-obiettivo della spec §4: trovato solo provando la demo nel browser.
- **Centro + personal**: l'app di oggi, più `CardCentro` in cima alla Home («Prossima lezione:
  …» o «Prenota una lezione») che porta a `/mio-centro?centro=<id>`. La card è **pigra**
  (`lazy` in `Home.jsx`) e si monta solo con `tipo === 'entrambi'`: importata in testa pesava
  ~2,4 KB su `index` per tutti. Misura: `index` da **636,40 KB** (prima del piano 3) a
  **639,57 KB** (+1,05 KB compressi): sono barra, hook, `HomeOCentro` e i filtri, che servono
  all'avvio. Il piano chiedeva ≤ 2 KB: superato di poco, accettato.
- **`CentroAtleta.jsx`** (`/mio-centro`, `?centro=` sceglie fra più centri) e `CentroAtletaUI`:
  la prossima lezione prenotata, poi 7 giorni da oggi con posti e workout (anche prima di
  prenotarsi). Un bottone per lezione, deciso da `statoLezione` di `centroAtleta.js`. Prenota e
  cancella (con conferma «Cancella»/«Tienila») chiamano `prenota` / `cancella_prenotazione` e
  poi **rileggono**; gli esiti negativi in italiano con `testoEsito`. Sospeso: il banner
  `testoSospeso`, nessun «Prenota», nessun «Il workout arriva presto».
- **La scheda della lezione**: `WorkoutDetail` con `?lezione=<id>` cerca la riga per
  `lezione_id` (non per `workout_id`, che è il segnaposto); cache
  `pushfit_cache_aw_<id>_<atleta>_<lezione>`. Su una lezione: **nessuna** `coach_notification`
  (il coach personal vede che è stata fatta al centro, non il contenuto), niente «Sposta a un
  altro giorno», niente «Come stai oggi?». Senza `athlete_id` è l'anteprima, senza «Segna come
  completato».
- **Storico**: le righe con `lezione_id` mostrano il workout vero, letto a parte con
  `workoutLezioni` (niente embed: `workout_lezione` non ha chiave esterna), la pillola col nome
  del centro (o «Centro» se non è più fra i suoi) e si aprono con `?lezione=`. Workout
  cancellato → resta la riga del segnaposto.
- **Le lezioni stanno fuori dalle schermate del personal**: `.is('lezione_id', null)` nelle
  letture dell'atleta di Home, Calendario, `sincronizzaCalendario` e nel promemoria del
  mattino di `send-reminders`; in più `saltaPromemoria` (`send-reminders/centro.ts`) non manda il
  promemoria del personal a chi quel giorno ha solo una lezione né a chi ha solo il centro (senza,
  arrivava un falso «Giorno di Rest»). Anche il **proprio profilo** dell'atleta (Oggi, Prossimi,
  Come sto andando) legge senza le lezioni. ✅ **`send-reminders` pubblicata dal committente il 05/12/2026**: il mattino dopo va controllato nei log
  che `morning` sia partito come sempre.
- **Demo**: `at-elisa` (Elisa Conti) è solo centro, `at-sara` anche; Elisa è prenotata al WOD
  18:30 del primo giorno feriale e ha un WOD fatto la settimana scorsa. `rpcCentro` simula
  `prenota` e `cancella_prenotazione`, `righeLezioniDemo` i trigger delle righe. Per vederle:
  `DEMO_ATLETA=at-elisa npm run demo:atleta` (o `demo-elisa-atleta` / `demo-sara-atleta` in
  `.claude/launch.json`) con «Anteprima come atleta». Lo stub di `mio-coach` risponde dal
  `coach_atleti`, come la funzione vera.

## Ingresso, scadenze e uscita (piano 4)

Piano: `docs/superpowers/plans/2026-12-05-centro-4-ingresso-scadenze.md`. Nessuna migrazione:
le funzioni (`crea_invito_centro`, `info_invito_centro`, `riscatta_invito_centro`,
`centro_rinnova`, `centro_togli_membro`, `centro_atleti`) c'erano già dal piano 1.

- **Il link è lo stesso dei coach**: `/invito/<codice>` (`linkInvito`). Così universal link,
  `fleofit://invito/`, referrer del Play Store e incolla dagli appunti valgono gratis. Il codice
  viaggia in `pushfit_invite_code` come quello dei coach.
- **Chi non ha l'account**: `Login` prova il codice dei coach; se è `rifiutato` chiede
  `infoInvito` (import pigro) → card «{centro} ti ha invitato su PUSHFIT». Link già usato:
  «Questo invito è già stato usato.» + «Chiedi a X un link nuovo.». La pagina ponte `Invito.jsx`
  mostra anche lei il nome del centro.
- **Dopo la registrazione** (`ProtectedRoute` in `App.jsx`): se il riscatto del codice personal
  fallisce prova `entraConCodice` (`src/lib/invitoCentro.js`, non lancia mai); chi è solo del
  centro passa il cancello con `sonoAtletaDiUnCentro`. Chi ha già il profilo e un codice in
  sospeso lo riscatta all'avvio e poi `azzeraCentroAtleta()` fa rileggere la Home.
- **Chi ha già l'account e tocca il link**: `Login` trova la sessione e manda a
  `/entra-centro/<codice>` (`EntraCentro.jsx`, dietro l'interruttore `centro`): «Vuoi entrare in
  X?» → «Entra» / «Non ora». Link già usato da lui → dritto nel centro; da un altro → «Chiedi a X
  un link nuovo». Coach e admin non entrano da atleti: «Gli inviti del centro sono per gli atleti.».
  ⚠️ `Login` legge `?invite=` da un **ref** preso all'apertura: dopo `navigate` l'effetto si
  ripete senza il parametro e mandava alla Home.
- **Il titolare** (scheda **Atleti** di `Centro.jsx`, `AtletiCentroUI`): «Invita un atleta»
  (`FoglioInvito`: nome, scadenza a +1 mese o «Senza scadenza», poi Condividi / Copia link),
  «Scadenze» (scaduti e sospesi, con «Ha rinnovato» → `FoglioRinnovo` e «Rimuovi dal centro»),
  «Tutti gli atleti», «Inviti in attesa» (copia o elimina). I coach del centro vedono la scheda e
  invitano, ma non rinnovano né tolgono.
- **Il coach che ha solo il centro** (nessuna riga in `coach_atleti`): in Impostazioni il foglio
  dei codici non offre «Genera» ma «I tuoi inviti sono del centro…» + «Vai al centro».
- **La scadenza**: 3 giorni di tolleranza (attivo → sospeso → scaduto), contati in Italia.
  `useCentroAtleta` ricalcola lo stato dalla data a ogni lettura (la cache può essere di ieri).
  La card in Home di chi è sospeso dice «L'abbonamento a X è scaduto…» in arancione invece della
  lezione.
- **La push al titolare**: `send-reminders`, modalità `morning`, una per centro per chi
  scade **oggi** («Abbonamento in scadenza», «L'abbonamento di X scade oggi.», «… di X e di altri N
  atleti…»). Il giorno stesso per decisione del committente (05/12/2026; il piano diceva il giorno
  dopo), rotta `/centro/<id>?scheda=atleti`. In un `try` suo: se si rompe, i promemoria
  partono lo stesso. ✅ Pubblicata il 05/12/2026 (versione 81).
- **Dopo la revisione** (05/12/2026): con l'app già aperta `Login` non verifica il codice del link
  (finiva in `pushfit_invite_code` e il cancello lo riscattava anche dopo «Non ora»), e
  `EntraCentro` toglie quello rimasto in sospeso; `/entra-centro` si apre una volta, con `replace`.
  Chi il titolare ha tolto e riapre il suo vecchio link non entra (`sonoAtletaDelCentro`: il database
  risponde col centro anche a lui). Un admin in «Visualizza come atleta» non entra da atleta
  (`inAnteprimaAtleta`; nell'ambiente di prova con `VITE_DEMO_ATLETA` sì, è l'unico modo di provarlo).
  Senza rete: il login dice «Non riusciamo a verificare il codice.», `EntraCentro` dice «Non riesco a
  leggere l'invito.» con «Riprova» (prima la Home in silenzio). `eliminaInvito` fa `.select()`: un
  delete che non tocca righe è un errore, non un successo.
- **Demo**: l'invito `LUCA2345` (Luca, +30 giorni). Per provarlo da atleta:
  `demo-giulia-atleta` + «Anteprima come atleta», poi `/entra-centro/LUCA2345`.
- **Peso**: `index` 641,61 KB dopo il piano 4 (+2 KB: i rami pigri di `Login`, `App`, `Invito`).
  Il chunk era già sopra il `chunkSizeWarningLimit` prima di questo lavoro.
- **Prova sul telefono, da fare**: il link del centro con e senza account (universal link, app
  chiusa, Google/Apple al primo accesso).

## La Home del centro (titolare e coach, 09/12/2026)

Spec `docs/superpowers/specs/2026-12-09-home-centro-design.md`, piano
`docs/superpowers/plans/2026-12-09-home-centro.md`.

- **Chi**: chi è titolare o coach di almeno un centro (`useMieiCentri`, interruttore `centro`
  acceso). Gli admin che non sono membri non la vedono; gli atleti hanno la loro (`CentroAtleta`).
- **Due visuali, «Centro» e «Coach»**, scelte col selettore [Centro | Coach] (`SwitchVisuale`).
  Il committente l'ha voluto **sempre nello stesso punto**: sul telefono sta sotto il logo di
  `HeaderCoach` al posto della scritta «Coach» (prop `selettore`), su desktop in una riga in
  alto a sinistra sopra le due Home. Per questo la Home del centro **non è una pagina**: vive in
  `Home.jsx` al posto del corpo coach (o di `HomeRiepilogoDesktop`), sotto la stessa testata e
  con le stesse icone. Misurato nel browser il 09/12: 18,52 sul telefono, 40,104 su desktop, in
  tutte e due le visuali. ⚠️ Chi aggiunge qualcosa sopra il selettore in una sola delle due
  Home lo fa ballare.
- 🖥️ **Su computer, dal 10/12/2026, le due visuali NON ci sono** (il committente: «non mi piace in
  browser che vedo centro e coach nella pillola»). Il selettore resta solo sul telefono. Su computer
  decide il **ruolo nel box** (decisione del committente, stesso giorno):
  - **Titolare**: la Home È il box (`boxTitolare` in `Home.jsx`): nome del box, campanella e
    `ProgrammaCentro` — sopra «Oggi» (`HomeCentro` con `inPagina`: carosello e «Da fare», senza
    scorciatoie né «Domani»), sotto «Da programmare», la settimana. In `BarraAlta`, subito dopo
    «Home», **Classi · Iscritti · Coach** (`/centro/:id?scheda=…`, `VoceBox` le accende guardando
    anche `?scheda`), poi una lineetta e le voci da personal; Analisi, Messaggi ed Extra vanno in
    «Altro» anche a schermo largo, se no la fila non ci sta. Sulla pagina del box il titolare non ha
    la fila di schede, e `?scheda=settimana` lo rimanda alla Home. «Iscritti» e non «Atleti»: Atleti
    sono i suoi da personal. Il box è quello salvato in `pushfit_visuale_<uid>`, se no il primo di cui è titolare.
  - **Coach del box**: la Home coach, con in cima `TastoBox` («Il tuo box», «Apri il box») per ogni
    box; il nome del box è anche la seconda voce della barra. La pagina `/centro/:id` ha le schede
    **Programma** (lo stesso `ProgrammaCentro`) · Classi · Atleti, senza freccia indietro.
  «Oggi» e la settimana leggono le stesse lezioni: chi scrive avvisa l'altra (`giro`/`onScritto`).
  «Assegna» di «Da fare» scorre alla settimana; «Crea nuovo» non porta `da=home`.
- **«Scegli workout» sulla card** (10/12/2026, telefono e computer): nella settimana una lezione
  senza workout e ancora assegnabile ha il bottone giallo sulla card, che apre subito la scelta del
  workout senza passare dal foglio della lezione. Non c'è con «Seleziona» acceso. Test in
  `SettimanaCentro.test.jsx`.
- **Memoria**: `pushfit_visuale_<uid>` (ultima visuale e centro, `visualeHome.js`; la prima volta
  si apre il centro) e `pushfit_miei_centri_<uid>` (l'ultima lista dei centri: niente lampeggio
  della Home coach all'avvio). Un centro salvato che non c'è più lascia il posto al primo.
- **La Home, variante B2 «Carosello»**, scelta dal committente fra sei proposte (A Agenda, B
  Prossima lezione, B2 Carosello, B3 Conto, B4 Card unica, C Linea del giorno; prova nella copia
  `../fleofit-app-home-centro`, `HomeCentroProve.jsx`, voce `prove-home-centro` in
  `.claude/launch.json`): pillole dei centri (solo con più di uno), scorciatoie alle schede
  (Coach solo al titolare), «Oggi · N lezioni · N prenotati» come card da scorrere — le
  prossime prima, fatte e annullate in fondo e grigie (`ordinaCarosello`) —, «Da fare» (lezioni
  dei prossimi 7 giorni senza workout; abbonamenti scaduti, sospesi o in scadenza entro 7 giorni
  **solo al titolare**, `daFare`), «Domani» a righe.
- **Tocco su una lezione**: `FoglioLezione`, lo stesso della settimana. I due fogli e le
  scritture stanno in `FogliLezione.jsx`, estratto da `SettimanaCentro` per servire tutte e due.
- `HomeCentro` è pigra (`lazy` in `Home.jsx`): la scarica solo chi lavora in un centro.
- ⚠️ **`useMieiCentri({ daMemoria: true })` SOLO in Home.** Gli altri (Centro.jsx, BarraAlta,
  Libreria, Settings) aspettano la risposta del database: Centro.jsx decide i rimandi su quella
  lista, e una lista salvata vecchia rimanderebbe in Libreria un coach appena aggiunto. Gli
  atleti in Home passano `attivo: false` (nessuna lettura). Con l'interruttore spento la lista
  salvata diventa `[]`.
- Su desktop, nella visuale Centro, la campanella sta nella riga del selettore (quella di
  `HomeRiepilogoDesktop` non c'è). Le righe usano `desktop-largo` come `BarraAlta`.
- ✅ I tre rimasti della revisione del 09/12, sistemati il 10/12/2026:
  - **La Home su desktop scorreva di 80 px** anche col contenuto corto. Non era il selettore:
    il contenitore desktop di `Home.jsx` era `min-h-screen` **sotto `BarraAlta`** (80 px). Tolto
    lì e in `HomeRiepilogoDesktop` (lo sfondo pieno lo dà già `App.jsx`). Misurato nel browser a
    1440×2400: altezza della pagina = altezza dello schermo, in tutte e due le visuali.
  - **`adesso` avanza da solo**: in `HomeCentro` è uno state aggiornato ogni minuto da un
    `setInterval`, e da lì viene anche `oggi` (a mezzanotte si rilegge la settimana).
  - **«Crea nuovo» dalla Home torna alla Home**: `FogliLezione` con `daHome` aggiunge `&da=home`
    al link del builder, e `CreateWorkout` dopo il salvataggio va a `/` invece che alla
    settimana. Dalla settimana non cambia niente.
  Tre test nuovi (`HomeCentro.test.jsx`, `CreaWorkoutCentro.test.jsx`), visti fallire sul codice di prima.

## Il centro demo «PUSHFIT Demo Box» (10/12/2026)

Un centro **vero in produzione**, titolare `admin@pushfit.it`, pieno di atleti test, per mostrare il
Centro dal vivo con l'app vera (telefono e computer). Spec
`docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md`.
- **`tools/centro-demo.sql`**, da eseguire a mano, **prima di ogni demo**: crea il centro se manca
  (come `centro_crea`), i profili di `box1…box8@test.pushfit.it` con `[TEST]` in nota (gli account li
  crea a mano il committente in Authentication), le iscrizioni (box3 scade fra 3 giorni, box4 scaduto
  da 5: riportati lì a ogni giro), le classi (WOD 7:00 e 18:30 lun–ven, Hyrox mar e gio 19:30), due
  workout del centro; poi **rinfresca** oggi + 6 giorni: workout sulle lezioni, 3–6 prenotati per
  lezione mai oltre i posti (le righe `athlete_workouts` le fanno i trigger), e due WOD «fatti» nei
  giorni feriali passati. Insert dirette: le funzioni vogliono `auth.uid()`, che nell'editor non c'è.
- **Notifiche** (scelta **a** del committente): box1–box7 hanno `admin@pushfit.it` come coach, così le
  loro notifiche «per il coach» vanno solo a lui; **box8** è «solo centro» e le sue ripiegano su TUTTI
  gli admin: in demo con lui non si completano workout.
- **`tools/centro-demo-togli.sql`** toglie centro, lezioni, righe, workout e profili test (gli account
  restano in Authentication). **Si ferma senza toccare niente** se nel centro c'è un atleta non
  `@test.pushfit.it`. I workout tolti passano dal cestino (il segnaposto resta 14 giorni nel cestino
  degli admin: non va ripristinato). Le prenotazioni si contano con quelle già presenti: rilanciando
  non crescono.
- Provati sul Postgres locale: `CON_DEMO=1 tools/prova-centro/prova.sh` lancia lo script due volte
  (numeri uguali, 0 lezioni oltre i posti) e poi il togli (0 rimasti). Postgres di Homebrew vuole
  `LC_ALL=C` per partire.
- Si entra dal telefono o dal computer con la riga «Vista» di Impostazioni (`impostazioni.md`).
  ⚠️ Su computer il titolare ha **sempre** il box come Home, anche con «Coach» salvato: per
  `admin@pushfit.it` no (11/12/2026), lì «Coach» dà la Home coach senza il tasto del box, perché la
  riga «Vista» è l'unico modo che ha di sceglierla (`vistaCoachAdmin` in `Home.jsx`, test in
  `HomeVisuale.test.jsx`). Prima la vista «Coach» su computer riapriva il box.

## Ordine di applicazione

1. **Backup** (`db-backup.yml` lanciato a mano, o export dalle Impostazioni).
2. I **controlli della sezione 0** del file SQL: le policy di oggi su `workouts` e
   `athlete_workouts`, e la `vedo_workout` di oggi. Una policy permissiva in più si
   somma in OR e riapre quello che la migrazione tiene chiuso: se compare, ci si ferma.
3. La **migrazione** (una transazione).
4. **`tools/verifica-centro.sql`** nell'SQL editor: deve finire con
   `TUTTI I CONTROLLI DEL CENTRO SONO PASSATI`. Serve un admin in `staff` che non sia
   il demo. Non lascia tracce.
5. Il backup notturno conosce già le tabelle (`TABLES` di `db-backup.yml`): finché la
   migrazione manca le salta con un avviso.

## Le tabelle e le funzioni

`centri` · `centro_membri` (titolare/coach/atleta, `scadenza` per l'atleta) ·
`centro_classi` (giorni 1=lun…7=dom, ora, durata, posti, `attiva`) · `centro_lezioni`
(una per classe e giorno, generate 28 giorni avanti; `spostata` = ora cambiata a mano) ·
`centro_prenotazioni` · `centro_inviti` · `athlete_workouts.lezione_id` ·
`workouts.centro_id` · `funzioni_app` `centro` (spenta) · cron `centro-lezioni` 00:20 UTC.

Funzioni per l'app (tutte in `centroDb.js`): `centro_crea` (admin; dal 09/12/2026 anche il demo, `centro_demo_2026-12-09.sql`, applicata a mano il 09/12/2026),
`centro_aggiungi_coach` / `centro_togli_membro` / `centro_rinnova` (titolare),
`centro_atleti`, `centro_prenotati` (staff del centro), `centro_occupati` (membri: solo
numeri), `prenota` / `cancella_prenotazione`, `centro_assegna` (le quattro assegnazioni),
`crea_invito_centro`, `info_invito_centro` (anche senza login), `riscatta_invito_centro`.

## Le regole, e dove stanno

- **Scadenza con 3 giorni di tolleranza**: il giorno della scadenza è attivo, i 3 dopo
  «scaduto», dal 4° «sospeso» (non vede i workout futuri, non prenota, le prenotazioni
  da oggi in poi le toglie la pulizia notturna). Scadenza assente = non scade mai.
  🔴 La regola sta in **due posti**: `atleta_attivo` + lo `stato` di `centro_atleti` in
  SQL, `statoAbbonamento` in `centro.js`. Cambiarne uno solo = l'app dice «attivo» a chi
  il database tratta da sospeso.
- **I giorni si contano in Italia** (`oggi_roma()`, `oggiRoma()`), mai `current_date`
  né il `Date` del telefono.
- **Il coach personal** vede la riga `athlete_workouts` di una lezione al centro del suo
  atleta (data, fatto, RPE) ma **non il workout**: in `vedo_workout` il ramo
  `mio_atleta` vale solo per `lezione_id is null`. Se è anche coach di quel centro, vede tutto.
- **Tolto un atleta**, il centro non vede più la sua storia (`vedo_riga_centro` chiede
  che sia ancora atleta del centro); l'atleta la tiene, contenuto compreso.
- **Il workout di una lezione cambia solo con `centro_assegna`**: la colonna non è
  scrivibile dal client (grant per colonna), così le righe degli atleti restano allineate
  (trigger `centro_lezioni_workout`). Una riga già fatta non cambia mai.
- **Le righe delle lezioni portano il giorno della lezione in `completed_date`**: è il
  giorno programmato, come nelle assegnazioni del coach; senza, calendario e Storico
  non le vedono.
- **Le righe delle lezioni le scrivono solo le funzioni** (trigger
  `athlete_workouts_lezione_valida`, che si applica a `authenticated`/`anon`): dal client
  nessuno crea, stacca (`lezione_id = null`) o si copia la riga di una lezione, nessuno
  si assegna il workout di un centro di cui non è staff, e il coach personal la vede
  soltanto. Una riga «fatta» resta all'atleta solo se la lezione è **già cominciata**:
  segnarla fatta in anticipo non salva il workout dalla pulizia o dall'uscita.
- **Un workout che non è del centro si assegna come COPIA** (`centro_assegna`): l'originale
  può essere assegnato ad atleti personal e non deve diventare modificabile o
  cancellabile (con la loro storia) da tutti i coach del centro. Un workout non cambia
  autore dal client (trigger `workouts_centro_valido`) e si attacca a un centro solo da
  chi ne è staff. ⚠️ La copia porta lo stesso titolo, codice compreso: il piano 2 decide
  se rigenerare il codice.
- **Il titolare non fa coach l'atleta di un coach personal**: diventare coach del centro
  vuol dire entrare in `staff`.
- **Funzioni di servizio chiuse**: `centro_genera_lezioni`, `centro_pulizia_giornaliera` e
  `atleta_attivo(c, u)` non si chiamano dall'app. ⚠️ Su Supabase le funzioni nuove hanno
  EXECUTE **diretto** ad `authenticated` (default privileges): toglierlo a PUBLIC non basta.
  La copia locale lo riproduce.
- **Un titolare può cancellare l'account** (`centri.titolare_id` è `on delete set null`):
  con `restrict` il cron di mezzanotte che cancella gli account si sarebbe fermato.
- 🔴 **Il segnaposto** (decisione del committente del 05/12/2026, «B»: il primo centro
  con atleti in comune arriva subito). Ogni centro ha un workout vuoto «Allenamento al
  <centro>» (`centri.segnaposto_id`, Custom, `segnapostoCentro: true`, senza autore:
  lo cambia solo un admin). La riga di una lezione punta a **lui** in `workout_id`; il
  workout vero sta in **`athlete_workouts.workout_lezione`** (segue la lezione finché la
  riga non è fatta). Perché: le versioni sugli Store leggono `w.workouts.title` senza
  controllo e andavano in errore su una riga senza workout leggibile (il coach personal
  non legge quello del centro). Così il coach personal vede «Allenamento al CrossFit X»,
  fatto e RPE, e il contenuto non esce, anche con le app vecchie.
  ⚠️ **Per i piani 2 e 3**: per una riga con `lezione_id`, scheda, timer, PDF, TV, Storico
  e recap dell'atleta prendono il workout da `workout_lezione`, **mai** da `workout_id`.
  Un atleta con l'app vecchia vede il segnaposto (con la nota «si vede con l'app
  aggiornata»): accettato, il centro è una funzione nuova.
- **Le lezioni non si cancellano** se hanno una storia (`lezione_id` è `on delete
  restrict`): si annullano. Le classi si spengono (`attiva = false`).
- 🔴 **`centro_inviti` è separata da `invitation_codes` apposta**: `App.jsx` legge
  `invitation_codes … eq('used_by', uid).maybeSingle()`, che va in errore con due righe
  dello stesso utente — chi entra in un secondo centro ne avrebbe due. Il piano 4 deve
  far passare il cancello di `ProtectedRoute` anche a chi è atleta di un centro.
- **Prenotare richiede la riga `athletes`** (`centro_prenotazioni.atleta_id` → `athletes`):
  il piano 4 deve garantirla all'ingresso di un atleta solo-centro.
- ⚠️ **Aperto per il piano 4**: lo staff, anche un coach solo-centro, può ancora creare
  codici in `invitation_codes` via API. La regola «i codici del coach del centro sono del
  centro» oggi sta solo nell'interfaccia.
- La concorrenza sull'ultimo posto è risolta dal `for update` in `prenota`, ma la verifica
  la prova solo in sequenza, non con due sessioni insieme.

## Indietro, ritorno nella settimana e profilo dell'iscritto (11/12/2026)

Spec `docs/superpowers/specs/2026-12-11-box-indietro-profilo-design.md`, piano `docs/superpowers/plans/2026-12-11-box-indietro-profilo.md`.

- **Tasto indietro del box** (`PaginaCentro`, `SceltaCentro` in `Centro.jsx`): passa da `useIndietro('/libreria')`.
  Prima andava **sempre** in Libreria, anche entrando dalla Home o da «Vedi»: ora torna da dove si è entrati,
  e la Libreria resta solo il ripiego quando la pagina è la prima (link, notifica, ricarica).
- **Ritorno nella settimana** (`SettimanaCentro`): aprendo un workout da una lezione si salvano in
  **sessionStorage** `pushfit_settimana_scroll` = `{ centroId, y, giorno }`; al ritorno, lette le lezioni,
  si rimettono settimana e scorrimento e la chiave si cancella (vale una volta). Un punto di un altro box
  si ignora. 🔴 **Il punto si prende quando si APRE la lezione**, non quando si esce: col foglio aperto la
  pagina è bloccata e `scrollY` vale 0 (visto nel browser; il test lo simula).
- **Profilo dell'iscritto** `/centro/:id/atleta/:atletaId` (`pages/ProfiloIscritto.jsx`,
  `components/centro/ProfiloIscrittoUI.jsx`, logica in `lib/profiloIscritto.js`, lettura
  `leggiProfiloIscritto` di `centroDb.js`). Nessuna migrazione: bastano le policy di oggi. Lo apre
  **tutto lo staff** dalla scheda Iscritti (ogni riga, anche in «Scadenze»); «Ha rinnovato» e «Rimuovi dal
  centro» solo al titolare, ora anche nel profilo. Mostra scadenza, presenze degli ultimi 30 giorni e il
  calendario del mese (da lunedì): pallino verde = fatto, giallo = prenotato e non segnato, grigio =
  prenotato futuro, barrato = lezione annullata. Toccando un giorno: classe e ora, workout (apribile),
  fatica (`rpeDichiarato`, «—» se manca) e note (`testoNota`).
  ⚠️ «Presente» = **workout della lezione segnato fatto** (dall'11/12/2026 lo può segnare anche lo staff, sotto). Una riga fatta su una
  lezione da cui la prenotazione è sparita resta verde. Chi non è (più) iscritto → «Iscritto non trovato».
- **Lo storico nei dati di prova** (11/12/2026, `VERSIONE_SEME` 39): `centroSemi` crea le lezioni da 35
  giorni indietro e dà a cinque iscritti le loro lezioni fisse (`ABITUDINI`: Marco WOD 18:30 lun/mer/ven,
  Chiara WOD 07:00 mar/gio e Hyrox gio, Sara Hyrox, Elisa WOD 18:30 mar, Andrea WOD 07:00 lun/mer),
  coi workout a rotazione (`w-centro-wod`, `w-centro-chipper`, `w-centro-sim`). In `demoSemi.js` le
  passate risultano fatte con fatica e qualche nota, tranne una su sei lasciata «prenotata e non
  segnata»; un 18:30 di Marco è annullato. ⚠️ Le note delle lezioni hanno anche il loro estratto
  («Dalle note»): senza, `demoNoteEstratte.test.js` le conta «in analisi».

## Presenza segnata dal coach (11/12/2026)

Decisione del committente: a inizio lezione il titolare o un coach del box guarda chi c'è e lo segna;
così anche il workout risulta fatto. Se il coach non lo fa, l'iscritto se lo segna da solo come prima.

- **Dove**: nel foglio della lezione (`FoglioLezione`, anche dalla Home del box), il tasto giallo
  **«Segna presenze»**: i prenotati diventano tasti (`aria-pressed`, «Tocca per segnare»), un tocco segna,
  un altro toglie, «Fatto» chiude. Fuori da quel modo chi è presente ha il cerchio verde e il conto
  «2/3 presenti». Il tasto c'è **da 30 minuti prima dell'inizio** (`presenzeAperte`,
  `ANTICIPO_PRESENZE_MIN` di `lib/centro.js`: lo stesso anticipo sta nella funzione SQL, cambiarli
  insieme); prima il foglio dice «Le presenze si segnano dalle 18:00». Mai su una lezione annullata, e
  solo se la lezione ha un workout (senza, l'iscritto non ha la riga: il foglio lo dice).
  Aggiornamento ottimistico, rollback e «Non sono riuscito a segnare la presenza.» se il database dice di no.
- **Il foglio ridisegnato** (11/12/2026, il committente: «la grafica fa schifo»): pillole di stato (posti,
  Iniziata/Passata, Annullata), il workout come carta con l'anteprima della Home coach (`anteprimaSeduta` +
  `NumeriSeduta`/`SequenzaSeduta` di `SedutaUI`, le sezioni lette con `leggiWorkoutLezione`), prenotati con
  le iniziali, gestione (Sposta · Annulla lezione) in fondo, separata.
- **Database**: ⏳ la funzione `centro_presenza(p_lezione, p_atleta, p_presente)`
  (`supabase/schema/centro_presenza_2026-12-11.sql`, ventiduesima eccezione, **da applicare a mano**).
  Serve perché lo staff del box **legge** le righe delle lezioni ma non le modifica (la policy di modifica è
  dell'atleta, del coach personal e degli admin). Tocca solo `status` e `completed_date` (= data della
  lezione): fatica e note dell'iscritto restano. Togliere riporta `pending`.
  ⚠️ Finché la funzione non c'è, in produzione il tasto mostra l'errore; nella demo funziona (`rpcCentro`).
- Lettura: `leggiPresenze(lezioneId)` di `centroDb.js` (le righe della lezione, `fatti`), scrittura
  `segnaPresenza`. Il profilo dell'iscritto non distingue chi l'ha segnato.
- **Prova con la classe piena** (11/12/2026, `VERSIONE_SEME` 40): la classe `k-wod-10` (WOD alle 10:00,
  lun–ven) e, nel primo giorno feriale, otto prenotati (Luca e Giulia iscritti apposta) col «Chipper».
  Nella Home del box il carosello mette **in testa la lezione in corso** (`lezioneInCorso` e
  `ordinaCarosello` di `lib/homeCentro.js`): è quella in cui si segnano le presenze.

### La schermata «Presenze» (11/12/2026)
Il committente ha bocciato il «Segna presenze» dentro il foglio della lezione («se le persone sono 50 è una
merda»): serve una **schermata dedicata, non una modale**. Fra tre proposte provate in una copia
(A griglia di tondi, B elenco, C appello uno alla volta) ha scelto **B, con le righe ben distinte «per
evitare confusione»**. Provate le carte staccate (8px fra una e l'altra): bocciate, «troppo staccati». Restano
**righe attaccate a fasce alterne**, una più chiara e una più scura (`data-fascia`), in un blocco arrotondato per
lettera; più persone con la stessa lettera stanno nello stesso blocco. Chi è presente ha la spunta verde.
- Rotta `/centro/:id/lezione/:lezioneId?data=…` (`pages/Presenze.jsx`, logica in `lib/presenze.js`): conto
  grande fermo in alto con la barra, ricerca, filtri Tutti · Da segnare · Presenti, elenco alfabetico per
  lettera, «Fatto» in fondo. Un tocco = `centro_presenza`, ottimistico con ritorno indietro.
- Il foglio della lezione non elenca più i nomi: «N su M posti», **un pallino per posto** (verde presente,
  giallo prenotato, vuoto libero), una riga di conti e il tasto «Segna presenze» (da 30 minuti prima) o
  «Vedi chi è prenotato» (prima: la schermata si apre in sola lettura). Uscendo ricorda il punto della settimana.
- `leggiLezioni` legge anche `centro_id` (serve al tasto).
- Tornando dalla schermata (con «Fatto» o con la freccia) il **foglio della lezione si riapre**, dalla Home
  del centro come dalla settimana (richiesta del committente, 11/12/2026): `lib/lezioneRiaperta.js`, chiave
  di sessionStorage `pushfit_lezione_riaperta`, letta e cancellata da `HomeCentro` e `SettimanaCentro` quando
  rileggono le lezioni.
  ⚠️ Nella settimana il foglio si riapre **dopo** aver rimesso la pagina al suo punto: il foglio blocca la
  pagina dove si trova quando si apre (`useBottomSheet`), e aperto prima la settimana restava in cima
  (segnalato dal committente l'11/12/2026; il test controlla `body.style.top`).

## Avvio guidato, lezioni singole, chiusure (11/12/2026)

Spec `docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md`, piano
`docs/superpowers/plans/2026-12-11-centro-orario-guidato.md`. Chi apre un box arriva a una
settimana piena senza capire da solo le classi; poi la vita del box: una lezione in più, un giorno
di festa. Quando il box dice che una lezione non c'è, **tutti lo devono sapere subito**.

- **Avvio guidato** (`components/centro/AvvioGuidato.jsx`, `CampiClasse.jsx` condiviso con
  `FoglioClasse`; quando aprirlo: `useAvvioGuidato.js`): si apre da solo **solo al titolare**, con
  zero classi fisse (`classiFisse` di `lib/centroSettimana.js`: le singole non contano) e
  `centri.avvio_guidato_fatto` falso. «Hai un orario fisso?» → sì: le classi una per volta e il
  riepilogo; no: una riga che spiega e la settimana; «Salta». Tutte e tre lo segnano fatto
  (`centro_avvio_fatto`, solo il titolare), così non ricompare su un altro dispositivo. In Classi
  vuota resta il tasto per rifarla. «Ho finito» salva anche la classe scritta a metà.
  ⚠️ Sul telefono «Salta» resta sulla Home del box (non porta alla settimana).
- **Lezione singola** («Aggiungi lezione» nel giorno della settimana, `FoglioLezioneSingola.jsx`):
  è una **classe `singola`** senza giorni con la sua unica lezione, create insieme da
  `centro_lezione_singola` (approccio A della spec). Il generatore non la tocca, la lista Classi la
  filtra (`classiFisse`). Si può aggiungere anche in un giorno chiuso. Il nome arriva agli altri
  dispositivi con `useClassiMancanti.js` (rilegge le classi quando una lezione ne nomina una che
  non conosce).
  ⚠️ Le classi singole **si accumulano per sempre** (nessuna pulizia), e le **app sugli Store** le
  vedono fra le Classi (leggono `centro_classi` senza filtro): accettato finché l'interruttore
  `centro` è spento per tutti.
- **Chiusure** (tabella `centro_chiusure`, `classe_id` null = tutto il box; `FoglioChiudiGiorno.jsx`
  dal giorno, `FoglioChiusure.jsx` dalla riga «Chiusure» in Classi, anche oltre i 28 giorni). I
  trigger: chiudere annulla le lezioni del giorno non già annullate e **non ancora cominciate** e ci
  scrive `centro_lezioni.chiusura_id`; riaprire riattiva **solo** quelle (le annullate a mano restano
  annullate), o le passa a un'altra chiusura che copre ancora il giorno (il box chiuso resta chiuso),
  poi rigenera il giorno; ripristinare a mano una lezione le toglie `chiusura_id`. Il generatore
  salta i giorni chiusi. `chiusura_id` è **senza chiave esterna**, apposta (PGRST201).
  Nei due fogli le classi si scrivono col nome **e l'ora** (`nomeConOra` di `lib/centroSettimana.js`):
  un box ha spesso tre «WOD», e col solo nome non si distinguevano (visto nella demo, 11/12/2026).
  🔒 Generatore e trigger prendono un lucchetto per centro (`pg_advisory_xact_lock`): due transazioni
  insieme altrimenti non si vedono (provato in locale). Il ragionamento vale in READ COMMITTED, il
  livello di PostgREST.
- **L'atleta** (decisione del committente: «deve vedere che non ci sono lezioni»): non legge
  `centro_chiusure`; le lezioni annullate da una chiusura **spariscono** dalle sue schermate
  (`lezioniVisibiliAtleta` di `lib/centroAtleta.js`, usata da `CentroAtleta.jsx`), quelle annullate
  a mano restano visibili come annullate.
- **Tempo reale** (`useLezioniDalVivo.js`, in settimana, Home del box e `CentroAtleta`): i cambi di
  `centro_lezioni` del centro fanno rileggere, una volta dopo 400 ms di silenzio. Nome del canale
  unico per istanza (su computer Home e settimana stanno insieme). ⚠️ Gli eventi DELETE di Realtime
  **non passano dal filtro** `centro_id` (portano solo la chiave): chi cancella rilegge da sé.
- **La push** «… è annullata» ai prenotati: `avvisaAnnullate` di `centroDb.js` (dal foglio della
  lezione e da «Chiudi giorno»), modo `lezioni_annullate` di `send-reminders` (`avvisiAnnullate` in
  `send-reminders/centro.ts`): una push per persona, mai due volte la stessa. ✅ **Pubblicata l'11/12/2026** (versione 86, su
  richiesta del committente): la push parte appena c'è la migrazione, che crea le lezioni da annullare.
- **App nuova, database vecchio**: `leggiClassi`, `leggiLezioni` e `leggiAvvioGuidato` rifanno la
  lettura senza le colonne nuove se il database dice `42703`; le chiusure con tabella assente danno
  `disponibile: false` e i tasti nuovi non compaiono.
- **Database**: ✅ `supabase/schema/centro_orario_2026-12-11.sql` (+ `…_indietro.sql`), ventitreesima
  eccezione, **applicata a mano dal committente l'11/12/2026**. Non solo additiva: ridefinisce il vincolo dei
  `giorni` e `centro_genera_lezioni`. Mette `centro_lezioni` e `centro_chiusure` in
  `supabase_realtime`. Dopo: `tools/verifica-centro.sql` (casi 25–32) e una lettura vera via REST di
  `centro_lezioni?select=*,workouts(id)`. `centro_chiusure` è già nel backup notturno (`db-backup.yml`).
- **Demo** (`npm run demo`, `VERSIONE_SEME` 41): `rpcCentro` di `demoCentro.js` fa
  `centro_lezione_singola` e `centro_avvio_fatto`; `centro_chiusure` è una tabella in memoria e
  `supabaseDemo.js`, all'insert e al delete, chiama `chiusuraAggiuntaDemo` / `chiusuraToltaDemo`
  (i due trigger); un update che riattiva una lezione le toglie `chiusura_id`. Il «CrossFit Demo» ha
  l'avvio già fatto (la demo non si apre sulla procedura); un centro creato con `centro_crea` parte
  da «non fatto».
- **Dopo la revisione finale** (11/12/2026):
  - l'admin entra in ogni box «da titolare» (ruolo di ripiego): la procedura guidata è **solo del
    titolare vero**, anche nel «Programma» su computer (`avvioGuidato` di `ProgrammaCentro` e
    `HomeCentro`, che Centro.jsx passa a `titolareVero`; la Home non lo passa, lì il box è sempre
    dell'utente). Il tasto «Procedura guidata» compare solo se il database ce l'ha;
  - la push porta a `/mio-centro?centro=<id>&lezione=<id>` (prima solo `?lezione=`, e chi ha due
    centri finiva sul primo); il `like` delle notifiche già mandate (`MODELLO_ROTTA_ANNULLATE`)
    trova le due forme;
  - con il database vecchio `leggiConRipiego` ricorda la colonna assente per la sessione (per
    classi e lezioni): niente più doppia lettura con un 400 a ogni giro. Un database aggiornato a
    metà sessione si vede alla prossima apertura;
  - una chiusura già fatta da un altro dispositivo (vincolo unico, `23505`) dice «Questo giorno è
    già chiuso.» / «Questa classe è già chiusa quel giorno.» e fa rileggere; «Riapri»
    nell'elenco delle chiusure chiede conferma come nella settimana; il conto «Chiusure N in
    programma» si rilegge a ogni ingresso in Classi.
- ⚠️ **Limiti noti, accettati**:
  - la push salta una persona se **una qualsiasi** delle lezioni annullate compare già in una sua
    notifica: chiudere → riaprire → richiudere non avvisa una seconda volta;
  - **nessun client si abbona a `centro_chiusure`** in tempo reale: una chiusura di un giorno
    **senza lezioni** arriva agli altri dispositivi solo alla loro prossima lettura (quella con
    lezioni arriva, perché cambia `centro_lezioni`);
  - su computer la procedura guidata aperta dalla scheda Classi **riparte da capo** se si passa a
    Settimana (sono due istanze: Classi e la parte «Oggi»);
  - lo **Storico** dell'atleta elenca ancora le lezioni passate annullate da una chiusura come «non
    fatte», come quelle annullate a mano;
  - `send-reminders` risponde «Modalità ignorata» a un modo che non conosce (dal 13/05/2026): prima
    della versione 86 (11/12/2026) l'app chiamava `lezioni_annullate` e **non partiva nessuna push**,
    senza errori.

## Il «+» nel giorno e il mese per spostarsi (11/12/2026)

Spec `docs/superpowers/specs/2026-12-11-centro-aggiungi-lezione-design.md`, piano
`docs/superpowers/plans/2026-12-11-centro-aggiungi-lezione.md`. Il committente chiedeva un modo
chiaro per aggiungere lezioni dalla settimana di «Da programmare».

- **Settimana e non mese** (decisione del committente): nel mese non ci stanno il workout né
  «Scegli workout». Il mese c'è solo per saltare lontano.
- **Il «+»**: un giorno vuoto da oggi in poi ha il riquadro tratteggiato «Aggiungi lezione» al posto
  di «Nessuna lezione»; un giorno con lezioni ha un «+» piccolo accanto al nome (su computer
  `lg:w-6`, per non alzare la testata: le lezioni partono alla stessa riga in tutte le colonne).
  Tutti e due hanno l'etichetta `Aggiungi lezione, {giorno}`. C'è anche nei giorni chiusi (una lezione
  aggiunta a mano in un giorno chiuso si crea, decisione dell'orario guidato). Niente nei giorni passati,
  con «Seleziona» acceso o con il database vecchio.
- **Un solo foglio** (`FoglioLezioneSingola`): in fondo «Solo questo giorno» (predefinito, la lezione
  singola) o «Ogni {martedì}» (una classe fissa di quel giorno con `salvaClasse`, come «Nuova
  classe»; l'ora di oggi già passata va bene). `onCreata(id, tipo)`. Con «Ogni …» il bottone dice
  «Aggiungi la classe», un rifiuto della RLS (42501) dice «Non sei più staff di questo centro.», e a
  classe salvata un avviso spiega che le lezioni nascono nei prossimi 28 giorni tranne nei giorni
  chiusi; la settimana chiede comunque di rileggere le classi (`onClassiMancanti`), perché su un
  giorno chiuso o lontano non compare niente e si rischiava di crearla due volte (revisione dell'11/12).
  La scelta è il toggle a indicatore che scorre del §6, come «Sposta l'allenamento».
- **Il mese** (`MeseCentro`): si apre toccando le date della settimana («Scegli la settimana»);
  pallino giallo se ci sono lezioni ancora assegnabili senza workout, grigio se tutto il box è chiuso
  (`pallini` di `centroSettimana.js`). Le letture che falliscono tolgono solo i pallini. Legge con
  `leggiLezioniMese` (giorno, ora, annullata, `workout_id`: niente prenotazioni né posti, si sfoglia
  in fretta). Il pallino è anche nell'etichetta del giorno («…, da programmare» / «…, chiuso»), la
  settimana mostrata è `aria-current`, il mese è `aria-live`. Scegliendo un giorno vibra solo la
  settimana che cambia, non il mese (prima vibrava due volte).
- **Classi**: sotto «Nuova classe» la riga «Le lezioni di un giorno solo le aggiungi dal calendario,
  col +.», solo se il database ha le chiusure (`chiusureFuture` non null: stessa migrazione).
- Provato nel browser con `npm run demo` il 11/12/2026, telefono (375) e computer: classe «Ogni
  sabato» creata dal riquadro, compare nella settimana e nei sabati del mese; salto al 22 dicembre.

## Interruttore spento in produzione e in demo (14/12/2026)

- Il committente ha spento `centro` in produzione (`funzioni_app`, stato `spenta`, dal SQL editor;
  prima era `tutti`). «Ne parleremo più avanti».
- Anche la demo in localhost lo tiene **sempre spento**, a prescindere da `VITE_DEMO_SPENTE`
  (`funzioni_app` in `demoSemi.js`, seme 42). I dati del centro demo restano: per riaccenderlo
  in demo si rimette `centro` nella lista degli accesi, e si aggiorna `demoCentro.test.js`.
