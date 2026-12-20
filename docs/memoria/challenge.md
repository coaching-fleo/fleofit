# PUSHFIT CHALLENGE

> Scritto il 14/12/2026. Spec: `docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md`,
> piano: `docs/superpowers/plans/2026-12-14-pushfit-challenge.md`. Lavoro fatto su `app`.

## Stato
- ✅ **Ventiquattresima eccezione** (CLAUDE.md §0-bis): `supabase/schema/challenge_2026-12-14.sql`
  (e `…_indietro.sql`, controllo `tools/verifica-challenge.sql`) **applicata a mano dal committente il 14/12/2026**.
  Edge Function pubblicate lo stesso giorno, dal commit `7f09df1`: `send-reminders` v89,
  `garmin-webhook` v29 (`--no-verify-jwt`), `apple-attivita` v6. Tre tabelle (`challenge`, `challenge_persone`,
  `challenge_risultati`), le RPC `challenge_inizia`, `challenge_salva`, `challenge_classifica`,
  `challenge_mia_scelta`, la funzione `challenge_accesa`, la riga `challenge` di `funzioni_app`
  (nasce **spenta**). Nel backup notturno. Dalla revisione finale (14/12/2026) anche la colonna
  `challenge_risultati.avvisato_il` (verifica, casi 14–16).
- Il codice sta su `app` prima del sì: senza tabelle `assente(error)` (`teamDb.js`) nasconde tutto,
  senza alert. Rotte `/challenge` e `/challenge/staff` dietro `<SoloSeAccesa nome="challenge">`.
- Nessuna prova sul telefono: la fa il committente.

## Cosa fa
Una challenge fissa, uguale per tutti: **SkiErg 500 m, 50 Lunges (prima Sandbag Lunges; il 15/12/2026 messe per sbaglio a corpo libero con `challenge_lunges_2026-12-15.sql`, applicata, e riportate ai chili lo stesso giorno dal committente: «gli affondi sono coi chili», `challenge_lunges_kg_2026-12-15.sql`, ✅ applicata a mano dal committente il 15/12/2026: challenge 20 uomo e 10 donna, i 2 workout di prova con le Lunges tutti a 20, nessuno senza chili), Rowing 500 m, 50 Wall Balls**.
Pesi: lunges 20 kg uomini e 10 kg donne, wall ball 6 kg e 4 kg. Si fa col timer dell'app, finisce
in una classifica **Uomini / Donne** visibile a tutti quelli che hanno l'app, con una lista di **Ospiti
ufficiali** in cima.
- **È un workout Hyrox vero**: `challenge_inizia` crea un Cash In a un giro con le quattro stazioni e lo
  assegna alla persona per oggi. Porta `sections.challenge` (id) e `sections.sesso`. Arriva
  all'orologio come ogni Hyrox, senza codice nuovo. La scheda, vedendo `sections.challenge`, apre il
  **cronometro challenge** (`TimerChallenge`) al posto del timer normale; la TV le **schermate challenge**
  (`ChallengeTV`: locandina, cronometro, schermata finale). `FineChallenge` è la schermata finale del
  telefono.
- **Un'app vecchia** sugli Store lo vede come un Hyrox normale (Cash In) e non salva nessun risultato:
  voluto. Lo stesso la TV vecchia `/tv-vecchia`.
- Chi la fa: atleti, coach e admin (`athlete_id` = sé stessi). Senza riga in `athletes`
  `challenge_inizia` risponde `senza_profilo_atleta` e la sezione mostra solo la classifica.

## Dove sta
- Logica pura: `src/lib/challenge.js` (stazioni, `sectionsChallenge`, formato del tempo, cronometro),
  `challengeSesso.js`, `beepWav.js`. Dati: `src/lib/challengeDb.js`.
- Pagine: `src/pages/Challenge.jsx`, due viste (15/12/2026, variante «Uno schermo» scelta dal committente fra quattro
  proposte in localhost, copia `../fleofit-app-prove-challenge`): l'**apertura** (`IntroChallenge`: cos'è, le quattro
  stazioni in lista piccola, tre regole, «Fai la challenge» e «Guarda la classifica completa»; 🔴 deve stare in UNO
  schermo da 375×812 senza scorrere, ed è alta `100dvh - --altezza-navbar` perché lo spazio della tab bar lo mette già
  `App.jsx`) e la **classifica** (`?vista=classifica`, nella cronologia: indietro torna all'apertura; qui stanno anche
  «Come compari», «Fai partire per un ospite» e «Tempi da controllare»). Prima era tutto in una pagina:
  (classifica, «Fai la challenge», «Come compari»),
  `ChallengeStaff.jsx` (tempi da controllare, ospiti, tempi a mano). Componenti:
  `src/components/challenge/*`, `src/components/LogoChallenge.jsx`.
- Logo: `src/assets/marchio/pushfit-challenge*`. Dal 15/12/2026 è la versione «scritta bianca» del grafico
  (`PushFit/(assets)/Logo challenge/`, CHALLENGE bianco sottile e spaziato), ritagliata al contenuto: 1590×297,
  alta 1,5 volte le lettere PUSHFIT (`ALTO_SU_LETTERE` di `LogoChallenge.jsx`). Scelta dal committente fra
  cinque versioni provate in localhost (copia `../fleofit-app-prove-logo-challenge`, porta 5217); scartate
  rettangolo bianco, rettangolo nero e scritta nera (le ultime due spariscono sul fondo scuro), scritta grande
  e scritta grande sfocata. `tools/logo-challenge.py` faceva quella di prima: rilanciarlo la rimette.
- Edge: `send-reminders` modo `challenge_sospetto` (`send-reminders/challenge.ts`); `_shared/challengeOrologio.ts`,
  `_shared/attivitaLegate.ts` e le modifiche a `_shared/completaAttivita.ts`.
- Chiavi del dispositivo: `pushfit_challenge_sesso_<uid>` (l'ultimo sesso scelto, solo per proporlo),
  `pushfit_challenge_attesa` (la coda dei tempi non ancora salvati, `src/lib/codaChallenge.js`: ogni voce
  porta `uid`, chi ha fatto il tempo).
- Ambiente di prova: `src/demoChallenge.js` (specchio semplificato delle funzioni, dati inventati: due
  ospiti, un tempo sospetto già nascosto). `npm run demo`, poi `/challenge`. ⚠️ Una demo già aperta tiene il
  suo database nel `localStorage` (`pushfit_demo_db`): senza «AZZERA» non vede le tabelle nuove.

## Decisioni
- **Conta solo il tempo del telefono** (`fonte = 'app'`, o `'manuale'` per un ospite scritto da un admin).
  Il tempo dell'orologio (Garmin, poi Apple) si salva su `tempo_orologio_ms` + `fonte_orologio`
  (`'garmin'`/`'apple'`) **solo per il confronto dello staff**, mai in classifica.
- **Soglia sospetta: sotto 300 s (5:00)**, uguale per uomini e donne, letta dal database
  (`challenge.soglia_sospetto_s`: si cambia senza aggiornare l'app). **Nessuna soglia massima.**
- **Un tempo sospetto resta in classifica** (confermato in automatico); gli admin ricevono una push e
  possono **nasconderlo** e rimetterlo (`nascosto`, senza cancellare). Se il miglior tempo di una persona
  è nascosto vale il migliore non nascosto.
- **Ospiti, due strade**: un admin segna «Ospite» una persona con l'app (tutti i suoi tempi sono da
  ospite), oppure scrive un tempo a mano per chi non ha l'app (nome libero, `fonte = 'manuale'`).
  Compaiono nella lista in cima **e** nella classifica globale con il segno «Ospite».
- **Privacy**: ognuno sceglie **nome o iniziali**, anche chi ha 14–17 anni (nessuna regola per età), e
  può **uscire dalla classifica** (i tempi restano, non si mostrano). La scelta sta nel database
  (`challenge_persone`), non sul telefono. Informativa aggiornata il 14/12/2026
  (`public/privacy-policy.html`, voce «Classifica della PUSHFIT CHALLENGE» e sezione 7).
- **Tentativi illimitati**, in classifica il **miglior tempo**; ogni tentativo è un allenamento vero nel
  calendario (conta per completamento, carico, statistiche, medaglie).
- **Tasti del volume: tolti** (App Store 2.5.9, servirebbe un plugin nativo). Nell'ultima stazione **tutto
  lo schermo è STOP**, armato dopo `ARMO_STOP_MS` (3 s); «Avanti» vale dopo `AVANTI_MIN_MS` (1,5 s).
- Il sesso sta su ogni risultato: cambiarlo vale dai tentativi dopo.
- La notifica va agli **admin** (tabella `staff`), non al coach della persona. **Una volta sola**: il
  client la chiede a ogni salvataggio sospetto (anche non `nuovo`: la risposta del primo può perdersi),
  e `send-reminders/challenge.ts` prima di mandarla segna `avvisato_il` con un update
  `where avvisato_il is null` (service role; il trigger lo lascia passare, al client no). Nessuna riga
  tornata = l'ha già segnata un'altra richiesta (`gia_avvisato`). Senza la colonna avvisa lo stesso.
- **Un tentativo da fare si riusa**: `challenge_inizia` restituisce il tentativo di oggi (Europe/Rome)
  dello stesso sesso, ancora `pending`, senza risultato e creato da chi chiama, invece di crearne un
  altro. Chi tocca «Fai la challenge» e chiude non lascia workout da fare nel calendario e all'orologio.
- **Solo il proprio workout**: `challenge_salva` vuole `workouts.creato_da = auth.uid()` (lo scrive solo
  `challenge_inizia`). Nella scheda una challenge non si **assegna**, non si **duplica** e non si
  **modifica** (il builder toglierebbe `sections.challenge`/`sesso`); fatta, al posto di «Segna come da
  fare» c'è **«Nuovo tentativo»**, che porta a `/challenge`.

- **Dopo la prima prova del committente (14/12/2026)**:
  - la TV ora suona: gli stessi beep del telefono (ultimi tre secondi della preparazione, via, fine) da
    `beepChallengeTV` di `src/lib/challenge.js`, in un effetto di `TVDashboard` sul campo `challenge`.
    Prima la challenge non aveva beep sulla TV, e le sue schermate non mostravano nemmeno l'avviso
    «Premi OK per attivare l'audio» (ora sì, `AvvisoAudio` di `TVDashboardUI`). Senza quel tocco il
    browser della TV non suona, come per il timer guidato;
  - fine challenge: la posizione ha il suo posto da subito («…» mentre la classifica arriva) e al posto
    di «Chiudi» ci sono **«Vai al workout»** (la scheda) e **«Classifica»** (`/challenge`).
  - una challenge non fatta non si segna a mano: niente «Segna come completato» nella scheda, e nella
    card «Oggi» della Home niente «Completa» né scorrimento (il bottone dice «Fai la challenge» e apre la
    scheda). È fatta solo dallo STOP del suo cronometro.
  - ⏱ Dal 15/12/2026 (committente) il conto alla rovescia dopo «Via» è di **5 secondi** (`PREPARAZIONE_MS` di
    `TimerChallenge.jsx`; erano 10): la TV resta sulla locandina per i primi 2 e passa alla stazione a 3
    (`PASSA_ALLA_STAZIONE`). Le righe qui sotto coi 10 secondi sono la storia.
  - TV: dopo «Via» i primi 4 secondi restano sulla locandina, poi (a 6 secondi dal via,
    `PASSA_ALLA_STAZIONE` di `ChallengeTV.jsx`) una dissolvenza porta alla schermata dell'esercizio con
    la prima stazione e il conto alla rovescia al posto del tempo; al via il cronometro parte lì, senza
    una seconda transizione;
  - posizione che non usciva: il committente era «fuori dalla classifica» (`challenge_persone`) e la fine
    non lo diceva. Ora «Accetto e inizia» (la prima volta, il sì a comparire) rimette in classifica; le
    volte dopo l'uscita scelta resta, e la fine dice «Sei fuori dalla classifica» con «Rientra in
    classifica», che rilegge e mostra la posizione.

## La prova condotta per un ospite e la classifica sulla TV (14/12/2026)
> ✅ **Venticinquesima eccezione** (CLAUDE.md §0-bis), **applicata a mano dal committente il 14/12/2026**, verifica passata (casi 17–30 compresi). `send-reminders` ripubblicata lo stesso giorno.
> `supabase/schema/challenge_ospiti_2026-12-14.sql` (e `…_indietro.sql`). Spec:
> `docs/superpowers/specs/2026-12-14-challenge-ospiti-design.md`. Controllo: `tools/verifica-challenge.sql`, ora fino al caso 30.
> Senza la migrazione l'app nasconde i tasti nuovi e «Fai la challenge» va come prima.

**Cosa fa.** Chi conduce (un admin che non sia `demo@fleofit.it`, o chi ha `challenge_persone.conduce`)
fa partire la challenge **per un ospite**: un nome scritto al volo o un atleta. Il cronometro, la scheda e
la fine sono quelli di oggi; il tempo va all'ospite, e si **collega dopo a un profilo**. Dal telefono, a
fine prova, la TV può mostrare la **classifica completa**.

**Come è fatta.**
- La prova condotta è un workout della challenge creato da chi conduce con `sections.per`, **senza**
  assegnazione per chi conduce. Colonne nuove: `challenge_persone.conduce`, `challenge_risultati.workout_id`
  (indice unico parziale, **senza chiave esterna**, CLAUDE.md §9) e `condotto_da`; `fonte` ammette anche `'condotta'`.
- RPC nuove: `challenge_conduce`, `challenge_inizia_per`, `challenge_salva_per`, `challenge_collega`. Il trigger
  delle regole è ridefinito: l'identità di un risultato cambia **solo** con `challenge_collega`.
- Client: `challengeDb` (`iniziaPer`, `salvaRisultato` con `workoutId` → `challenge_salva_per`, `collegaRisultato`,
  `segnaConduce`, `leggiConduttori`, `leggiSenzaAccount`); la voce in coda senza rete ha chiave `'w:'+workoutId`,
  così non si scontra con quelle di «Fai la challenge». Fogli: `FoglioPerOspite` + `ScegliAtleta` («Fai partire per
  un ospite» in `/challenge`), `FoglioCollega` («Collega a un profilo»). `ChallengeStaff`: «Chi conduce le prove»
  e «Ospiti senza account».
- Classifica sulla TV: fase nuova `fase: 'classifica'` dello stato che il telefono manda già (`ClassificaTV`).
  `FineTV` **non cambia** e non risuona un secondo beep finale. `FineChallenge` mostra «Prova di …» e
  «Classifica sulla TV» («Solo ospiti» / «Globale», «Torna al tempo»). «Solo ospiti» riparte da 1.
- 📺 **Dopo la fine la TV resta sul tempo** (committente, 15/12/2026: prima «Classifica» o «Vai al workout»
  riportavano la TV alla locandina, perché uscendo il canale mandava `timer_close`). Il canale sta in
  `components/challenge/useCanaleTV.js`: `timer_close` parte solo se l'ultimo stato non è `fine` né `classifica`
  (`chiudeAllUscita`), quindi una prova annullata a metà chiude ancora la TV. «Classifica» della fine apre
  `/challenge?vista=classifica`, non più l'apertura.
- 📺 **Il telecomando di dopo** (`TelecomandoTV`, «Sulla TV»: Tempo · Solo ospiti · Globale): in cima alla classifica
  e nella scheda del workout della prova, sotto l'esito. C'è finché la TV è collegata a QUEL workout
  (`telecomandoFine` di `src/lib/fineChallengeTV.js`, in memoria come `codiceTV.js`: chiusa l'app sparisce, mandato
  un altro workout sulla TV sparisce). La fine, la chiave della propria riga e cosa c'è sulla TV le scrive
  `FineChallenge` (solo con `tv` e `schedaId`); la classifica si rilegge a ogni tocco. Il suo canale non chiude mai la TV.

**Scelte.**
- 🔴 **Dal 15/12/2026 le prove per un ospite le fa partire SOLO un admin** (decisione del committente: «l'ospite lo può
  gestire soltanto l'admin; atleti e coach fanno solo le prove per loro stessi»). Nell'app «Fai partire per un ospite»
  compare solo con `eAdmin(role)`, e `ChallengeStaff` non ha più «Abilita qualcuno»: chi era abilitato resta in
  «Chi conduce le prove» solo per toglierlo. ✅ Per il server, la **ventisettesima eccezione**, **applicata a mano dal
  committente il 15/12/2026** (funzione controllata, nessuno con `conduce`, verifica passata fino al caso 34): `supabase/schema/challenge_solo_admin_2026-12-15.sql` ridefinisce `challenge_conduce` (solo admin
  meno il demo) e spegne `conduce` a tutti; `…_indietro.sql` rimette la funzione ma non gli abilitati. Verifica: casi
  19, 22, 25, 30 riscritti per la regola nuova e caso 34. Le righe qui sotto sul coach e sugli abilitati sono la storia.
- **Dal 15/12/2026 «Fai partire per un ospite» c'è anche dentro «Fai la challenge»** (committente: un admin che fa la
  challenge deve avere da lì l'opzione). Sotto «Inizia» di `FoglioFaiChallenge` (prop `onPerOspite`, solo se `conduce`
  in `Challenge.jsx`): chiude il foglio e apre `FoglioPerOspite`. Un admin **senza profilo atleta** (dopo
  `senza_profilo_atleta`) all'apertura ha «Fai partire per un ospite» al posto di «Fai la challenge» (`IntroChallenge`).
  Il tasto nella classifica resta.
- Un coach conduce **solo per i suoi atleti**; `demo@fleofit.it` non conduce mai; solo un admin non demo segna un
  atleta come ospite o collega un risultato. I conduttori si abilitano **solo dalla lista atleti**.
- Una scheda condotta riaperta dice «Fatta» (chi conduce non legge i risultati degli altri: `sections.per.fatta`).
- `send-reminders` `notificaSospetto` autorizza anche chi conduce e per un ospite usa `nome_libero`: la push
  «tempo sospetto» arriva agli admin col nome scritto al volo.
- **Richiesta del committente durante il lavoro**: `challenge_inizia` è ridefinita, il blocco della challenge è un
  **For Time con time cap 30:00** (niente round). ⏱ Da fare l'app la conta **30 minuti** (il time cap). ✅ **Fatta conta il tempo vero** (committente, 15/12/2026, cambia la decisione del 14/12): il trigger `challenge_tempo_sul_workout` scrive il tempo del timer in `sections.blocks[0].fatto_ms` e `durataBlocco` lo usa al posto del time cap, quindi scheda, calendario, archivio, minuti della settimana, medaglie e carico del coach. Dopo lo STOP la scheda lo mette subito (`tempoChallengeSulWorkout`, `onSalvato(ms)`; un tentativo già salvato passa `null`). Le app vecchie restano a 30. `durataStimata` 15 serve solo al server, per abbinare l'attività dell'orologio e il titolo del workout è solo **PUSHFIT
  CHALLENGE**. Un `UPDATE` della migrazione converte i workout della challenge già esistenti (titolo e blocco).

**Effetti noti (da sapere prima di applicare).**
- ⚠️ L'`UPDATE` fa scattare `garmin_invii_workout`: i tentativi della challenge di oggi **ancora da fare**
  rivengono rimandati agli orologi nella forma nuova.
- ⚠️ Le copie duplicate dai coach vengono rinominate anch'esse.
- Salvare o collegare una prova condotta crea un'assegnazione già `completed`: il trigger Garmin risponde `niente`.

**Passi del committente, in ordine.**
1. **Controllare che l'URL di Supabase sia il progetto di produzione `riyqtcssllupakjtoehj`** (esistono due progetti).
2. Applicare a mano `supabase/schema/challenge_ospiti_2026-12-14.sql` dal SQL editor.
3. Eseguire `tools/verifica-challenge.sql` (tutti i casi, fino al 30): nessuna riga `FALLITO`.
4. **Ripubblicare `send-reminders`** (la nuova `notificaSospetto`), dopo la migrazione.
5. Provare sul telefono e sulla TV: far partire per un ospite, fine con «Prova di …», classifica sulla TV, «Collega a un profilo».

## Eliminare i tempi di prova (14/12/2026)

> ✅ **Ventiseiesima eccezione** (CLAUDE.md §0-bis), **applicata a mano dal committente il 14/12/2026**, verifica passata (casi 31–33 compresi): `supabase/schema/challenge_elimina_2026-12-14.sql`
> (e `…_indietro.sql`), poi `tools/verifica-challenge.sql` (casi 31–33). Senza la migrazione il tasto non compare.

- **Perché**: il committente prova la challenge col suo account admin, e i tempi di prova (veloci, quindi sospetti) restano in
  «Da controllare» e in classifica. La RLS lascia cancellare solo le righe manuali: le altre si potevano solo nascondere.
- **Cosa**: in «Da controllare» (`ChallengeStaff.jsx`), sotto «Nascondi», compare **«Elimina»** solo sui tempi che
  `challenge_eliminabili()` dà: quelli **scritti a mano**, quelli **di un account admin** e quelli **condotti da un admin**. Conferma
  con `CustomConfirm` («… sparisce dalla classifica, e con lui la sua prova nel calendario. Non si torna indietro.»).
- `challenge_elimina(risultato)`: solo un admin meno `demo@fleofit.it`, anche a interruttore spento. Toglie il tempo e il workout
  della prova (quello condotto, o quello del tentativo dall'app) **solo se** è un workout della challenge (`sections ? 'challenge'`);
  l'assegnazione va via per cascata. Passa dal trigger del cestino e dai trigger Garmin come ogni workout eliminato.
- I tempi degli atleti (fatti da loro o condotti da un coach) **non** si eliminano: si nascondono soltanto. Lo prova il caso 33.
- Il menu della scheda **non ha «Elimina»** su una challenge **altrui** (il coach sulla scheda dell'atleta, la prova
  condotta): il tempo non ha chiave esterna verso il workout. I tempi si tolgono solo da qui.
- ✅ **Il proprio tentativo sì** (15/12/2026, richiesta del committente: chi la prova per curiosità non deve tenersela
  nel calendario). «Elimina» compare quando `mioTentativo` (la scheda è la propria, con l'assegnazione), fatto o no;
  **mai col tempo ancora in coda** sul telefono (`tentativoInCoda`): `challenge_salva` non troverebbe più il tentativo
  e il tempo andrebbe perso. `handleDeleteWorkout` fa come sempre: l'atleta toglie la **sua assegnazione** (il workout
  resta, orfano e invisibile, come per l'allenamento libero), staff e admin il **workout** che hanno creato (va nel
  cestino). Nessuna migrazione.
- 🔴 **Il tempo resta in classifica** (decisione del committente, 15/12/2026, «Resta in classifica»): la conferma, su
  un tentativo fatto, lo dice e rimanda a «Esci dalla classifica», con il bottone «Vai alla classifica» (`/challenge`).
  Su uno non fatto dice solo che sparisce dal calendario. Test: `WorkoutDetailChallenge.test.jsx`, «eliminare il
  proprio tentativo».
- Client: `leggiEliminabili()` (`{ disponibile, ids }`, funzione assente = niente tasto) ed `eliminaTempo(id)` in `challengeDb.js`;
  la demo le imita in `demoChallenge.js` (l'unico admin è chi la usa).

## Trappole (dal piano)
- 🔴 Il cronometro si calcola **sempre da `Date.now()` alla partenza**, mai dai tick: con il telefono
  bloccato i tick si fermano, il tempo no.
- 🔴 `challenge_salva` è idempotente su `athlete_workout_id`: un tentativo = un risultato, anche con doppio
  STOP o coda che riprova. Niente chiave esterna verso `athlete_workouts` (PGRST201, CLAUDE.md §9).
- Allo STOP senza rete il tempo non si perde: va in `pushfit_challenge_attesa` **prima** della chiamata e
  riparte con `riprovaInAttesa(uid)`. In coda va solo un errore di rete, mai un errore del database.
  Chi la rimanda: l'avvio dell'app e il ritorno della rete (`useRiprovaChallenge` in `ProtectedRoute`,
  che carica `challengeDb` solo se c'è qualcosa in coda), l'apertura di `/challenge` e della scheda
  (`riprovaChallenge`), e `iniziaChallenge` prima di cominciare. Solo le voci di chi è entrato: la coda è
  del telefono. Lo stesso tentativo due volte resta il **primo** tempo, come sul server. La scheda dà per
  fatto un tentativo col tempo in coda (niente cronometro di nuovo).
- Il cronometro non dà mai parziali o tempi negativi (`Math.max(0, …)`): con l'orologio del telefono che
  torna indietro `challenge_salva` rifiuterebbe tutto il tempo.
- L'orologio si lega al tentativo con due fini attese, vale la più vicina: inizio del workout
  (`workouts.created_at`) + tempo, e `creato_il` (il salvataggio). La seconda serve al tentativo riusato,
  nato ore prima. ⚠️ L'«aspetta» (telefono offline) guarda ancora solo `created_at`: un tentativo riusato
  e fatto offline molte ore dopo può non aspettare.
- La TV mostra il tempo che le manda il telefono (`trascorsoMs`) e interpola dal momento in cui lo
  riceve, mai dal suo orologio.
- ⚠️ Chi tocca `completaAttivita.ts` ridistribuisce anche `garmin-webhook` e `apple-attivita`.
- `ClassificaTV` senza righe (per esempio «Solo ospiti» e nessun ospite) mostra un testo al centro, «Nessun
  ospite in classifica, per ora» o «Nessun tempo…» per la globale, mai uno schermo vuoto (15/12/2026).
- Il finto Supabase della demo (`src/supabaseDemo.js`) ha `.not(colonna, operatore, valore)` dal 15/12/2026: senza,
  «Ospiti ufficiali» (che chiama `.not('utente_id', 'is', null)`) nella demo non si caricava (`demoNot.test.js`).
- «Fai partire» (`FoglioPerOspite`) si blocca con un **ref**, non con lo stato `partendo`: due tocchi rapidi
  arrivano prima del ridisegno e leggevano tutti e due `partendo` a false, creando due prove (corretto il
  15/12/2026, test «due tocchi di fila»).

## I centesimi (15/12/2026)
- Dal 15/12/2026 (committente) ogni tempo della challenge ha i **centesimi**: `7:05.39`, non più `7:05.3`
  (`formatTempoChallenge` di `src/lib/challenge.js`, e la sua copia `formatTempo` in `send-reminders/challenge.ts`, che
  un test confronta). Si troncano, mai per eccesso. I tempi nel database erano già in millisecondi: nessuna migrazione.
- Il cronometro del telefono si ridisegna ogni 25 ms, la TV ogni 50 (non più spesso, per le Smart TV vecchie): con
  100 ms i centesimi salterebbero di dieci in dieci.
- Il tempo grande del telefono è `min(84px, 20vw)` (la fine `min(80px, 19vw)`): «18:58.88» a 84px non sta in 375 px.
- Il tempo scritto a mano dallo staff accetta decimi o centesimi (`leggiTempoScritto`: `4:41.2` e `4:41.25`).
- ⏳ La push «tempo sospetto» passa ai centesimi solo quando si ripubblica `send-reminders`; fino ad allora dice i decimi.

## Il fucsia «più veloce del primo» e il filtro della classifica (15/12/2026)

**Cosa fa.**
- 🟣 Durante la prova, a ogni «Avanti», la stazione appena chiusa che batte (strettamente) la stessa stazione del
  **primo in classifica** (Uomini o Donne) compare in **fucsia** (`COLORE_PIU_VELOCE` `#C125C0`, era `#ff1ec6` fino al 15/12/2026, di
  `src/lib/challenge.js`, il settore viola della F1, richiesta del committente): per 5 s (`LAMPO_MS`) «Più veloce
  del primo · SkiErg 1:30.0» sotto il tempo del telefono e in alto al centro sulla TV, e il parziale resta fucsia
  in fondo, nella fine del telefono e nella fine della TV. Regole pure: `piuVelociDelPrimo`, `lampoVeloce` (calcolato
  dal tempo che c'è già, senza timer: una TV aperta a metà prova non fa lampeggiare una stazione vecchia).
- I parziali del primo li legge `SessioneChallenge` all'apertura con `leggiParzialiPrimo` (`challengeDb.js`, mai
  lancia: funzione assente, rete giù, classifica vuota o primo senza parziali = `null` = niente fucsia). Vanno alla
  TV nel campo `primo` dello stato (`corsa` e `fine`); una TV vecchia lo ignora.
- ⚠️ Le righe manuali (scritte a mano da un admin) non hanno parziali: se il primo è una di quelle, niente fucsia.
- Anche entrando nell'**ultima stazione** (il Rowing che batte il primo, visto alle Wall Balls; committente,
  15/12/2026: prima nell'ultima stazione non c'era): sul telefono resta finché lo STOP non si arma, poi sparisce
  prima che lo schermo diventi giallo (`!armato`), anche se i 5 s non sono finiti. Sulla TV c'era già, per 5 s.
- ⚠️ Il confronto è col primo **all'apertura del cronometro**: se durante la prova qualcun altro diventa primo,
  non cambia.
- **Filtro della classifica** (`/challenge?vista=classifica`): Globale | Solo ospiti sotto Uomini | Donne. Globale
  è la classifica intera (la lista degli ospiti in cima non c'è più); Solo ospiti li rinumera da 1, come sulla TV.

**Per il server**: la **ventottesima eccezione**, ✅ **applicata a mano dal committente il 15/12/2026** (verifica passata fino al caso 36) — `supabase/schema/challenge_primo_2026-12-15.sql`
(funzione `challenge_parziali_primo(sesso)`, additiva, stessi filtri di `challenge_classifica`, solo numeri, niente nomi;
`authenticated` sì, `anon` no), `…_indietro.sql`, caso 35 di `tools/verifica-challenge.sql`. Senza la funzione l'app
funziona come prima, solo senza fucsia. Demo: `rpcChallenge` risponde, e i primi hanno parziali inventati (se la demo
non colora, i suoi dati sono vecchi: `localStorage.removeItem('pushfit_demo_db')`).

**Passi del committente.**
1. **Controllare che l'URL di Supabase sia il progetto di produzione `riyqtcssllupakjtoehj`** (esistono due progetti).
2. Applicare a mano `supabase/schema/challenge_primo_2026-12-15.sql` dal SQL editor.
3. Eseguire `tools/verifica-challenge.sql` (fino al caso 35): alla fine `TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI`.
4. Nessuna Edge Function da ripubblicare. Provare sul telefono e sulla TV una stazione più veloce del primo.

## Passi del committente per le prove solo admin (15/12/2026) — ✅ fatti il 15/12/2026
1. **Controllare che l'URL di Supabase sia il progetto di produzione `riyqtcssllupakjtoehj`** (esistono due progetti).
2. Facoltativo: eseguire la `select` che sta in testa a `challenge_solo_admin_2026-12-15.sql`, che elenca le prove
   condotte da un non admin non ancora salvate. Se ce ne sono, dopo la migrazione non si salvano più.
3. Applicare a mano `supabase/schema/challenge_solo_admin_2026-12-15.sql` dal SQL editor.
4. Eseguire `tools/verifica-challenge.sql` (tutti i casi, fino al 34): alla fine `TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI`.
5. Nessuna Edge Function da ripubblicare.

## Passi del committente, in ordine
1. ✅ (14/12/2026) **Sì esplicito** e applicazione a mano di `supabase/schema/challenge_2026-12-14.sql` dal SQL editor,
   **controllando prima l'URL del progetto: `riyqtcssllupakjtoehj`** (esistono due progetti).
2. ✅ (14/12/2026, nessun `FALLITO`) Eseguire `tools/verifica-challenge.sql`: nessuna riga `FALLITO`.
3. ✅ (14/12/2026, v89 / v29 / v6) Pubblicare le Edge Function: `send-reminders` (modo `challenge_sospetto`), `garmin-webhook` e
   `apple-attivita` (importano `_shared/completaAttivita.ts`, cambiato).
4. Mettere `challenge` a `admin` in `funzioni_app` e **provarla** (telefono, TV, orologio).
5. Hyrox al Garmin per tutti (`garmin_hyrox` a `tutti`, `docs/memoria/garmin.md`), se non già fatto.
6. Dopo la prova, la soglia giusta in `challenge.soglia_sospetto_s`.
7. `challenge` a `tutti`.

## Il tempo vero sul workout (15/12/2026)
**Per il server**: la **ventinovesima eccezione** (sì esplicito in sessione, «Sì, preparala»), ✅ **applicata a mano dal committente il 15/12/2026** (trigger attivo, nessuna prova senza tempo, tutti i tempi uguali alla classifica; caso 36 passato) —
`supabase/schema/challenge_tempo_2026-12-15.sql`: funzione e trigger `challenge_tempo_sul_workout` su `challenge_risultati`
(insert e update di `tempo_ms`, `athlete_workout_id`, `workout_id`), più l'aggiornamento delle prove già fatte. Additiva, nessuna
tabella, colonna o policy. `…_indietro.sql` toglie tutto e `fatto_ms`. Caso 36 di `tools/verifica-challenge.sql`. Senza la
migrazione l'app funziona come prima (30 minuti). ⚠️ Gli update dei workout fanno scattare `garmin_invii_workout` solo su prove fatte.

**Passi del committente.**
1. **Controllare che l'URL di Supabase sia il progetto di produzione `riyqtcssllupakjtoehj`** (esistono due progetti).
2. Applicare a mano `supabase/schema/challenge_tempo_2026-12-15.sql` dal SQL editor.
3. Eseguire le due query di controllo in fondo al file (trigger attivo; 0 prove senza tempo), poi `tools/verifica-challenge.sql`
   (il caso 36 vuole anche la migrazione del caso 35).

## Nascondere un tempo dalla classifica (15/12/2026)
Richiesta del committente: un **admin** (mai `demo@fleofit.it`) fa sparire un tempo qualsiasi direttamente dalla classifica
(scelto «Dalla classifica», non una lista nella pagina staff). Ogni riga ha l'icona `EyeOff` («Nascondi il tempo di …»), con
conferma; il tempo resta salvato con `nascosto = true` e si rimette da «Tempi da controllare» → sezione **Nascosti**
(`leggiNascosti`, «Rimetti»). **Nessuna migrazione**: usa la policy «challenge_risultati admin modifica» che c'era già.
- La classifica non dà gli id: `idRisultatoDellaRiga` (challengeDb.js) usa `m:<id>` per le righe a mano, e per una persona
  legge i suoi risultati non nascosti di quel sesso a quel tempo e confronta `md5(utente_id)` con la chiave (`src/lib/md5.js`,
  uguale a `md5()` di Postgres; il browser non ha l'MD5). Nella demo la chiave è l'id stesso, e vale anche quello.
- ⚠️ Si nasconde il tempo **mostrato**, non la persona: se ne ha altri, compare il suo tempo successivo. Per togliere la persona
  c'è «Esci dalla classifica» (la sua scelta).

## Lo sticker della storia (15/12/2026)

«Condividi come storia» su un workout della challenge non mostra lo sticker di un Hyrox qualsiasi: `ContenutoChallenge`
di `StoriaUI.jsx` mette il logo della challenge, Uomini/Donne e il giorno, il **tempo del timer al centesimo** in giallo
(da `fatto_ms`), la posizione «N° in classifica» (senza quanti sono: committente, 15/12/2026) e le quattro stazioni coi carichi del sesso e i parziali (dalla riga mia di `challenge_risultati`, `leggiMioTentativo`, solo se sono di questo tempo). I dati li prepara
`datiChallenge` di `recapStoria.js` (test in `recapStoria.test.js`). Senza `fatto_ms` niente tempo; la posizione viene
dalla riga `mio` di `challenge_classifica` (letta in `WorkoutDetail` solo a foglio aperto, `challengeDb` pigro) e compare
**solo se il tempo della riga è quello di questo tentativo**: la classifica tiene il migliore. Il coach che apre la
scheda di un atleta non vede la posizione (la riga `mio` è la sua).

**Il fucsia sullo sticker** (15/12/2026, richiesta del committente): il parziale di una stazione è fucsia
(`COLORE_PIU_VELOCE`) se batte strettamente quello del primo in classifica (`piuVelociDelPrimo`, come cronometro e TV).
🔴 Il primo è quello di **prima della prova**: `FineChallenge` lo ricorda per tentativo (`ricordaPrimo`,
`src/lib/primoDelTentativo.js`, chiave `pushfit_challenge_primo`). Col primo di adesso, chi ha appena fatto il record
si confronterebbe con sé stesso: niente fucsia sullo sticker e tutto fucsia nella schermata di fine. Su un altro
telefono la memoria non c'è e si ripiega sul primo di adesso (`leggiParzialiPrimo`). Sullo sticker non c'è più il
«su N»: solo «N° in classifica» (committente, 15/12/2026).

**Fucsia, verde e giallo, ovunque** (15/12/2026, committente): il fucsia è `#C125C0` (era `#ff1ec6`; anche la striscia
«Più veloce del primo» della TV, che aveva il vecchio scritto a mano, ora passa da `conVelo(COLORE_PIU_VELOCE, …)`).
Ogni parziale prende il colore da **una sola regola**, `coloriParziali(parziali, primo, record)` di `src/lib/challenge.js`:
fucsia se batte strettamente il primo in classifica; se no **verde** `#33D635` (`COLORE_MEGLIO`) se batte strettamente la
stessa stazione del **mio record** (il mio tentativo migliore, scelto dal committente fra «record» e «tentativo prima»),
**giallo** `#f1c517` (`COLORE_PEGGIO`) se no; senza riferimento (primo tentativo, record senza parziali) nessun colore.
Vale per cronometro, schermata di fine, TV (in corsa e alla fine) e sticker. Il record lo legge `leggiMioRecord` di
`challengeDb.js` dalle mie righe di `challenge_risultati` (filtro `utente_id` obbligatorio: a un admin la RLS le fa leggere
tutte; nascosti esclusi), all'apertura del cronometro; va alla TV nello stato (`record`) come il `primo`. Niente per una
prova condotta (è di un ospite). Sullo sticker il record è quello di **prima** della prova: ricordato dal telefono con il
primo (`ricordaPrimo(aw, primo, record)`), se no `leggiMioRecord({ primaDi: aw })`, che conta solo i tentativi creati prima.
⚠️ Sulla TV il giallo non è più solo il tempo finale.

## Il nome in classifica scelto dall'admin (15/12/2026) — ✅ applicata il 15/12/2026

**Richiesta del committente**: per alcuni ospiti un nome tipo username finto, che resta in classifica anche dopo
averli collegati al loro account con nome e cognome. Prima `challenge_collega` cancellava `nome_libero` e in
classifica usciva il nome del profilo.

- **Trentesima eccezione** (sì esplicito in sessione, «Sì, preparala»), ✅ **applicata a mano dal committente il 15/12/2026** (verifica passata fino al caso 37):
  `supabase/schema/challenge_nome_2026-12-15.sql`, indietro `…_indietro.sql`. ⚠️ Non solo additiva: colonna nuova
  `challenge_persone.nome_classifica` (1–80 caratteri, null di base), `challenge_collega` e `challenge_classifica` ridefinite.
- `challenge_collega` non tocca più `nome_libero`, e lo copia in `nome_classifica` **solo se è vuoto** (un secondo
  collegamento non cambia il primo nome). Vale anche per le righe scritte a mano.
- `challenge_classifica`: `nome_classifica` vince su nome e cognome **e** sulle iniziali, per tutti i tempi della persona
  (anche le prove fatte dopo col suo account). La TV usa la stessa classifica.
- La persona non lo cambia: `challenge_mia_scelta` tocca solo `mostra`/`fuori_classifica`, e la policy di modifica di
  `challenge_persone` è dei soli admin meno il demo. Un admin lo cambia o toglie **dall'app** (vedi sotto).
- ⚠️ Gli ospiti collegati **prima** della migrazione hanno perso il nome scritto: si rimette dall'app.
- **Dall'app (15/12/2026, committente: «SESPO» nome d'arte di Edoardo Esposito)**: `ChallengeStaff` ha la sezione
  «Nomi in classifica» — chi ha un tempo con l'account, il nome scelto sopra e il profilo sotto, «Scegli»/«Cambia» apre
  `FoglioNomeClassifica` (campo «Come compare», «Salva», «Usa il nome del profilo» che lo toglie). Dati:
  `leggiNomiClassifica` e `salvaNomeClassifica` di `challengeDb.js` (upsert su `challenge_persone`, nessuna migrazione:
  la policy admin c'era già). Senza la colonna la sezione non c'è. La conferma di «Collega a un profilo» dice che il
  nome scritto resta quello in classifica. Il percorso intero: «Fai partire per un ospite» con «SESPO» → «Tempi da
  controllare» → «Ospiti senza account» → «Collega a un profilo» → Edoardo Esposito.
- App: il campo di `FoglioPerOspite` e di `FoglioTempoManuale` si chiama «Nome in classifica» (segnaposto «Nome e
  cognome, o un nickname»). Nessun altro cambio nell'app: il nome arriva già da `challenge_classifica`. La demo
  (`demoChallenge.js`) fa lo stesso. ⚠️ Finché la migrazione non è applicata, collegando il nome si perde come prima.
- Verifica: `tools/verifica-challenge.sql`, casi 26 e 28 riscritti (dopo il collegamento la riga tiene «Ospite Prova» e
  Quinto, con le iniziali scelte, compare come «Ospite Prova») e caso 37. Senza la migrazione si ferma al caso 26.

**Passi del committente:** controllare che l'URL del SQL editor sia `riyqtcssllupakjtoehj`; eseguire
`challenge_nome_2026-12-15.sql`; eseguire `tools/verifica-challenge.sql` (deve arrivare a «TUTTI I CONTROLLI…»);
rimettere a mano i nomi degli ospiti già collegati, se servono.

## La classifica a podio (15/12/2026)

Il committente ha mandato una «leaderboard» di riferimento (podio coi primi tre, avatar, lista sotto) e ha chiesto
di riadattarla allo stile dell'app. In `ChallengeUI.jsx`:
- `SezioneClassifica`: i primi tre su tre pedane (`GradinoPodio`; a schermo 2-1-3 con `order-*`, nel DOM 1-2-3, lista
  `aria-label="Podio"`), avatar con la medaglia col numero (oro = giallo del marchio, argento `#C9CDD3`, bronzo `#CB8A5C`,
  solo per le medaglie), nome, tempo in una pillola di vetro, pedana col numero grande e tenue; dietro un bagliore
  giallo appena accennato. Dal quarto in giù `RigaLista` in un pannello unico con i filetti; la propria riga col fondo
  giallo e «Tu»; `⋯` e la propria riga in fondo come prima. Il tasto Nascondi dell'admin c'è sia sul podio sia in lista.
- Le **foto non ci sono**: `challenge_classifica` non dà l'id della persona apposta, quindi l'avatar è la sigla del nome
  che si vede (`siglaClassifica` di `src/lib/challenge.js`: «Mario R.» → «MR», «SESPO» → «SE»). Le foto vorrebbero una
  migrazione (la classifica dovrebbe restituire l'URL della foto).
- I filtri: i chip non sono piaciuti; fra quattro alternative provate nella copia `fleofit-app-prove-classifica` (porta
  5219) il committente ha scelto la **A**, «con animazioni più smooth»: `FiltriClassifica` — «Uomini» e «Donne» come due
  parole grandi (radio), la barretta gialla sotto che scorre misurata sul bottone attivo (curva `cubic-bezier(.32,.72,0,1)`,
  la prima misura non si anima), a destra l'interruttore «Solo ospiti» (`role="switch"`, prima era il radio «Globale/Solo
  ospiti»). Al cambio la classifica entra di lato (Donne da destra, Uomini da sinistra) o dal basso (ospiti): `entrata`
  in `Challenge.jsx`, classi `.classifica-cambia`/`.classifica-da-*` in `index.css`, ridotte a una dissolvenza con
  prefers-reduced-motion.
- «Fai partire per un ospite» **non c'è più in classifica** (committente, 15/12/2026: «è ridondante»): resta dentro «Fai la
  challenge» e nell'apertura di chi non ha il profilo atleta.
- La TV (`ChallengeTV`) non è cambiata.

## «Come compari» nella testata (15/12/2026)

La card «Come compari» (Nome/Iniziali + «Esci dalla classifica») in fondo alla classifica il committente l'ha trovata
«bruttissima». Provate tre posizioni nella copia `fleofit-app-prove-classifica` (A icona in testata, B riga quieta in fondo,
C toccare la propria riga): scelta la **A**. Ora in classifica, a destra della freccia indietro, ci sono due icone tonde:
`ShieldAlert` → «Tempi da controllare» (solo admin; il link in fondo non c'è più) e `UserRoundPen` → il foglio
`FoglioComeCompari` (CorniceFoglio): anteprima della propria riga com'è in classifica («Il nome che tutti vedono in
classifica»; fuori: «Non sei in classifica» / «Nessuno vede i tuoi tempi»), Nome/Iniziali,
e in fondo «Esci dalla classifica» in rosso tenue (chiude il foglio e apre la conferma) o «Rientra in classifica» in giallo.
Il committente ha bocciato «Così ti vedono gli altri» («non è italiano»).
- L'anteprima c'è **anche senza un tempo** (il committente l'aveva provata e vedeva solo Nome/Iniziali): `leggiMioNome` di
  `challengeDb.js` legge, alla prima apertura del foglio, nome e cognome da `athletes` e il proprio `nome_classifica`; un errore
  dà null e si ripiega sulla propria riga in classifica. `anteprimaCompari` di `lib/challenge.js` scrive il nome come
  `challenge_classifica` (nome scelto dallo staff > nome e cognome > iniziali «E. E.») e cambia subito con Nome/Iniziali.
  Col nome scelto dallo staff Nome/Iniziali non c'è («Il nome che lo staff ha scelto per te»).

## La ricerca in classifica (15/12/2026)

Il committente: «una ricerca della classifica per trovare velocemente una persona». In testata, prima delle altre icone, la
lente (`aria-label="Cerca in classifica"`, gialla quando è aperta) apre sotto i filtri `CampoCerca` (searchbox, autofocus, la X
o Esc svuotano e chiudono). Con un nome scritto `RisultatiRicerca` prende il posto del podio: le righe trovate con la loro
**posizione vera**, nella lista del quarto posto in giù, più «N persone trovate» / «Nessuno con questo nome in questa
classifica». Cerca nella classifica che si sta guardando (sesso e «Solo ospiti»), su tutte le righe, non solo le prime 50.
`cercaInClassifica` di `lib/challenge.js`: senza maiuscole né accenti, ogni parola scritta deve esserci nel nome.
- Chiusura morbida (committente: «chiudere la ricerca non è smooth»): il campo sta in una griglia che va da `1fr` a `0fr` con
  margine −24px (mangia il `gap-6`), opacità e 6px di salita, 320 ms sulla curva dei filtri (`DURATA_CAMPO`, `CURVA` in
  `Challenge.jsx`); si apre due fotogrammi dopo il montaggio e si smonta solo a chiusura finita (`campoAperto` ≠ `cerca`).
  Inline `animation: none`: la cascata della pagina col suo riempimento lo terrebbe visibile. I risultati valgono solo a campo
  aperto (`cercando`): chiudendo il podio torna subito ed entra dal basso, mentre il campo finisce di richiudersi.

## 9-classifica-privata

(20/12/2026, controllo privacy) Due cose di `challenge_classifica`, cambiate da `supabase/schema/privacy_funzioni_2026-12-20.sql`:
- non guardava l'interruttore: chiunque avesse un account leggeva nomi e tempi anche a challenge spenta. Ora risponde vuota,
  salvo agli admin (che la leggono sempre, come prima);
- la `chiave` di una persona era `md5(id dell'account)`, uguale per tutti: chi conosce l'id di qualcuno (i compagni di team lo
  ricevono da `team_scheda`) lo riconosceva in classifica anche con le iniziali. Per chi non è admin ora è l'md5 con un sale
  segreto (`challenge_sale`, una riga, nessuna policy). Agli admin resta `md5(id)`: serve a «nascondi» (`idRisultatoDellaRiga` di
  `challengeDb.js`) ed è quella che restituisce `challenge_salva_per`, con cui `FineChallenge` ritrova la riga dell'ospite.
  L'atleta trova la propria riga col campo `mio`, mai con la chiave: l'app non cambia.
  ⚠️ `challenge_salva` (l'atleta) non restituisce una chiave; se un giorno la restituisse, va salata come qui.
✅ Applicata a mano dal committente il 20/12/2026; verifica `tools/verifica-privacy-funzioni.sql` passata, caso 2.
