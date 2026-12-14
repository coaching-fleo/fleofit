# PUSHFIT CHALLENGE

> Scritto il 14/12/2026. Spec: `docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md`,
> piano: `docs/superpowers/plans/2026-12-14-pushfit-challenge.md`. Lavoro fatto su `app`.

## Stato
- ⏳ **Ventiquattresima eccezione** (CLAUDE.md §0-bis): `supabase/schema/challenge_2026-12-14.sql`
  (e `…_indietro.sql`, controllo `tools/verifica-challenge.sql`) **scritta, da applicare a mano**,
  col sì esplicito del committente. Tre tabelle (`challenge`, `challenge_persone`,
  `challenge_risultati`), le RPC `challenge_inizia`, `challenge_salva`, `challenge_classifica`,
  `challenge_mia_scelta`, la funzione `challenge_accesa`, la riga `challenge` di `funzioni_app`
  (nasce **spenta**). Nel backup notturno.
- Il codice sta su `app` prima del sì: senza tabelle `assente(error)` (`teamDb.js`) nasconde tutto,
  senza alert. Rotte `/challenge` e `/challenge/staff` dietro `<SoloSeAccesa nome="challenge">`.
- Nessuna prova sul telefono: la fa il committente.

## Cosa fa
Una challenge fissa, uguale per tutti: **SkiErg 500 m, 50 Sandbag Lunges, Rowing 500 m, 50 Wall Balls**.
Pesi: uomini 20 kg (lunges) e 6 kg (wall ball), donne 10 kg e 4 kg. Si fa col timer dell'app, finisce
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
- Pagine: `src/pages/Challenge.jsx` (classifica, «Fai la challenge», «Come compari»),
  `ChallengeStaff.jsx` (tempi da controllare, ospiti, tempi a mano). Componenti:
  `src/components/challenge/*`, `src/components/LogoChallenge.jsx`.
- Logo: `src/assets/marchio/pushfit-challenge*`, generato da `tools/logo-challenge.py` (PUSHFIT del logo
  originale + CHALLENGE bianco su `#0B0B0B`).
- Edge: `send-reminders` modo `challenge_sospetto` (`send-reminders/challenge.ts`); `_shared/challengeOrologio.ts`,
  `_shared/attivitaLegate.ts` e le modifiche a `_shared/completaAttivita.ts`.
- Chiavi del dispositivo: `pushfit_challenge_sesso_<uid>` (l'ultimo sesso scelto, solo per proporlo),
  `pushfit_challenge_attesa` (la coda dei tempi non ancora salvati).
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
- La notifica va agli **admin** (tabella `staff`), non al coach della persona.

## Trappole (dal piano)
- 🔴 Il cronometro si calcola **sempre da `Date.now()` alla partenza**, mai dai tick: con il telefono
  bloccato i tick si fermano, il tempo no.
- 🔴 `challenge_salva` è idempotente su `athlete_workout_id`: un tentativo = un risultato, anche con doppio
  STOP o coda che riprova. Niente chiave esterna verso `athlete_workouts` (PGRST201, CLAUDE.md §9).
- Allo STOP senza rete il tempo non si perde: va in `pushfit_challenge_attesa` **prima** della chiamata e
  riparte con `riprovaInAttesa`. In coda va solo un errore di rete, mai un errore del database.
- La TV mostra il tempo che le manda il telefono (`trascorsoMs`) e interpola dal momento in cui lo
  riceve, mai dal suo orologio.
- ⚠️ Chi tocca `completaAttivita.ts` ridistribuisce anche `garmin-webhook` e `apple-attivita`.

## Passi del committente, in ordine
1. **Sì esplicito** e applicazione a mano di `supabase/schema/challenge_2026-12-14.sql` dal SQL editor,
   **controllando prima l'URL del progetto: `riyqtcssllupakjtoehj`** (esistono due progetti).
2. Eseguire `tools/verifica-challenge.sql`: nessuna riga `FALLITO`.
3. Pubblicare le Edge Function: `send-reminders` (modo `challenge_sospetto`), `garmin-webhook` e
   `apple-attivita` (importano `_shared/completaAttivita.ts`, cambiato).
4. Mettere `challenge` a `admin` in `funzioni_app` e **provarla** (telefono, TV, orologio).
5. Hyrox al Garmin per tutti (`garmin_hyrox` a `tutti`, `docs/memoria/garmin.md`), se non già fatto.
6. Dopo la prova, la soglia giusta in `challenge.soglia_sospetto_s`.
7. `challenge` a `tutti`.
