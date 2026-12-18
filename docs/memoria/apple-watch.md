# Apple Watch · allenamenti, corse e recupero

> Scritto il 03/12/2026. Spec: `docs/superpowers/specs/2026-12-03-apple-watch-design.md` · piano
> della tappa 1: `docs/superpowers/plans/` (allenamenti) · migrazione:
> `supabase/schema/apple_watch_2026-12-03.sql` (sedicesima eccezione, §0-bis di `CLAUDE.md`) ·
> verifica: `tools/verifica-apple.sql`.
>
> 🔴 **Dal 10/12/2026 (rifiuto 5.1.1(iv) della 1.2.8)** il foglio spento ha **solo «Continua»** e
> **non si chiude** (niente X, velo, maniglia, Esc): porta sempre alla richiesta di Salute.
> Storia in `app-store.md`, in testa.
>
> L'app legge da **Salute** (HealthKit, solo lettura) gli allenamenti registrati dall'Apple Watch e,
> come per Garmin, li usa per segnare come fatto un workout assegnato. Tre tappe: **1** allenamenti
> (fatta nel codice, da provare sul telefono), **2** dettagli della corsa, **3** recupero. 🔴 La
> versione sullo Store esce **solo con tutte e tre**: la privacy policy le copre già tutte.

## Stato
- 06/12/2026: Apple Watch è anche nella schermata «Collega il tuo orologio» sopra la Home, insieme a Garmin (`docs/memoria/garmin.md`, sezione omonima).
- ✅ **Tappa 1 scritta** (commit da `0dc633f` a `b1e2083` più quello di questo file). Test e build verdi.
- ✅ **Tappe 2 e 3 scritte il 03/12/2026** (piano `docs/superpowers/plans/2026-12-03-apple-watch-2-3-corsa-recupero.md`,
  commit da `a690d6f`). Il committente ha chiesto di procedere **prima** della prova della tappa 1: la prova sul
  telefono ora copre tutte e tre.
- ⏳ Niente è ancora provato su un Apple Watch vero, né applicato al database. Nessun SQL nuovo per le tappe 2 e 3.

## Cosa c'è, dove

| File | A cosa serve |
|---|---|
| `supabase/schema/apple_watch_2026-12-03.sql` | tabelle `apple_attivita` e `apple_giornate`, riga `apple_watch` di `funzioni_app`, e le due funzioni del cestino (`cestino_copia`, `ripristina_workout`) ridefinite per copiare anche `apple_attivita`. Da applicare a mano |
| `tools/verifica-apple.sql` | la verifica dopo l'applicazione |
| `.github/workflows/db-backup.yml` | le due tabelle nuove nel backup notturno (attivo dopo il prossimo `app:main`) |
| `supabase/functions/_shared/appleWatch.ts` | regole pure: tipi Apple → vocabolario di Garmin, doppioni, inizio del collegamento, controllo dell'input |
| `supabase/functions/_shared/completaAttivita.ts` | il completamento di un workout **condiviso** fra Garmin e Apple: `decidi`, `FONTE_GARMIN`/`FONTE_APPLE`, `segnaDoppioneApple`, `adottaDaApple` |
| `supabase/functions/apple-attivita/` (`index.ts`, `gestisci.ts`, `deno.json`) | la Edge Function che riceve gli allenamenti. `verify_jwt = true` in `supabase/config.toml` |
| `supabase/functions/garmin-webhook/attivita.ts` | ora usa `completaAttivita.ts` |
| `supabase/functions/send-reminders/index.ts`, `testi.ts` | la notifica dice «da Apple Watch» (`fonte`) |
| `src/lib/attivitaGarmin.js` | legge **le due tabelle** (Garmin e Apple) |
| `ios/App/App/SaluteAllenamenti.swift` | il plugin Swift di lettura da Salute (nel `pbxproj`, entitlement HealthKit, `NSHealthShareUsageDescription`) |
| `src/lib/saluteAllenamenti.js` | il ponte JS verso il plugin |
| `src/lib/appleWatch.js` | interruttore locale e sincronizzazione (lotti, ancora) |
| `src/components/FoglioAppleWatch.jsx` | il foglio «Collega» |
| `src/pages/Settings.jsx`, `src/App.jsx` | la riga Impostazioni → Apple Watch e la sincronizzazione all'apertura |
| `src/components/CardDaGarmin.jsx`, `FoglioAttivitaGarmin.jsx`, `FoglioCorsaGarmin.jsx`, `RecapUI.jsx`, `src/pages/WorkoutDetail.jsx` | dicono «Apple Watch» invece di «Garmin» quando serve |
| `src/demoSemi.js` | dati finti dell'Watch per `npm run demo` |
| `public/privacy-policy.html` | sezione 3-bis (IT) e «Apple Watch (Apple Health)» (EN), versione 03/12/2026 |
| `tools/verifica-ipa.sh` | controllo 10 capovolto: ora HealthKit deve esserci, **solo in lettura** |
| `supabase/functions/_shared/corsaApple.ts` | tappa 2: le serie di una corsa (percorso, distanza, battiti, passi, pause) diventano `Campione[]` per lo stesso `compattaCorsa` di Garmin; `riassuntoCorsa` (velocità in movimento, cadenza) |
| `supabase/functions/apple-attivita/corsa.ts` | tappa 2: `gestisciCorsa` (corpo `{ corsa }`) e `corseSenzaDettagli` (nella risposta di ogni lotto) |
| `supabase/functions/apple-attivita/giornate.ts` | tappa 3: `gestisciGiornate`, upsert in `apple_giornate`; `leggiGiornataApple` in `_shared/appleWatch.ts` |
| `supabase/functions/apple-attivita/errori.ts` | `LottoNonValido` (riesportato da `gestisci.ts`) |
| `src/lib/recuperoGarmin.js` | tappa 3: `unisciGiornate` (Garmin + Apple in una riga per giorno, `fonti`), `nomeFonti`; `leggiGiornate`/`leggiGiornateFra` leggono le due tabelle |

## 07/12/2026 · prima prova vera: nessun allenamento arrivato
- 🔴 `apple_attivita.durata_s` è **integer**, `HKWorkout.duration` è un Double (312.734): Postgres rifiutava
  l'upsert (22P02) e ogni invio con almeno un allenamento andava in errore, **giornate comprese** (stanno nella
  stessa chiamata). Le giornate arrivavano solo dalle chiamate senza allenamenti. Corretto in
  `leggiRiepilogoApple` con `Math.round` (test in `appleWatch.test.js`). Pubblicata lo stesso giorno (`apple-attivita` versione 3).
  L'ancora non avanzava, quindi gli allenamenti rimasti indietro arrivano da soli alla prossima apertura.

## Decisioni e scarti dalla spec
- **Tipo Apple sconosciuto → `SPORT_APPLE`, non `OTHER`.** `OTHER` avrebbe potuto completare un
  Hyrox con una partita di tennis; `SPORT_APPLE` è un tipo che non completa niente di specifico.
- **`fonte` nel corpo della notifica**, rispettata **solo** se chi chiama è il servizio (la funzione
  non si fida del client).
- **`inizioCollegamentoApple` lo decide il server**: `min(ricevuto_at)` dell'atleta; se non c'è
  niente, `attivatoAt` dell'app **ristretto a [adesso − 24 h, adesso]**. Serve a non completare
  workout con allenamenti vecchi di settimane trovati al primo collegamento.
- **Doppioni**: stesso atleta, inizi a **meno di 5 minuti**. **Vince Garmin** (`dati.doppioneDi`
  sulla riga Apple); se Garmin arriva dopo, `adottaDaApple` gli passa l'abbinamento.
- **L'ancora di HealthKit si conferma solo dopo che il server ha accettato TUTTI i lotti**: se un
  lotto fallisce, alla riapertura si riparte dallo stesso punto.
- **Lotti da 50** (`LOTTO_APPLE`); limiti del server: 200 allenamenti e 1 MB per chiamata.
- **Pausa di 60 secondi per utente** fra una sincronizzazione e l'altra.
- **Solo l'Watch**: si tengono gli allenamenti con `productType` che comincia per `Watch` o
  `device.model == "Watch"`. Quelli registrati dal telefono o da altre app senza Watch non entrano.
- **Interruttore `funzioni_app.apple_watch`**: `admin` durante le prove **e durante la revisione
  App Store** (il revisore `demo@fleofit.it` è admin: la funzione gli resta visibile), `tutti` dopo
  l'approvazione. ⚠️ Mai `spenta` durante la revisione: il revisore non la vedrebbe.
  🔴 **Dal 10/12/2026 il revisore è un COACH**: in revisione l'interruttore deve stare a **`tutti`**, non `admin`
  (con `admin` non la vedrebbe). Al 18/12/2026 è `tutti`.
- **Il completamento è condiviso con Garmin**: il prefisso del log è passato da
  `garmin-webhook:` a **`garmin_attivita:`**. Chi cerca nei log deve saperlo.
- **Disconnessione solo locale**: spegnere Apple Watch in Impostazioni ferma la lettura, **non
  cancella** i dati già arrivati (a differenza di Garmin, dove si cancellano entro 30 giorni). La
  policy lo dice così, per non contraddire il codice.
- **Policy** (decisione del committente, 03/12/2026): si **aggiunge** alla policy attuale. Via la
  frase «non legge Apple Salute» (IT e EN), dentro una sezione gemella di quella Garmin con i dati
  di **tutte e tre le tappe**; facoltativo; mai peso, composizione corporea né altri dati di Salute.
  Health Connect resta escluso.
- Chiave locale: `pushfit_apple_watch_<uid>` (`CLAUDE.md` §8).

### Tappe 2 e 3 (03/12/2026)
- **Una sola Edge Function**: `apple-attivita` riceve allenamenti, `giornate` (insieme all'ultimo lotto) e,
  in chiamate a parte, `{ corsa }`. Si ripubblica, niente funzioni nuove.
- **Il plugin manda le serie separate, l'unione la fa il server in TS** (`corsaApple.ts`): si prova con
  Vitest, il Swift resta semplice. Coordinate e campioni passano dal server e **non si salvano**.
- **Ogni sincronizzazione fa almeno una chiamata** (anche con `allenamenti: []`): la risposta porta
  `corseSenzaDettagli` (le corse **arrivate** negli ultimi 2 giorni, `ricevuto_at`, senza `dati.dettagli`,
  massimo 3), così un invio di dettagli fallito si riprova da solo, e uno che non riesce mai smette.
- Corse senza distanza né battiti (permessi negati) o con un pacchetto vuoto: **non si scrive niente**,
  la corsa si ripropone. Un pacchetto vuoto salvato resterebbe per sempre e romperebbe «Vedi la corsa».
- Il plugin sfoltisce ogni serie sopra i **7000 punti** (primo e ultimo sempre): il server ne rifiuta
  oltre 15000, e una corsa rifiutata non avrebbe mai i dettagli.
- Apple non ha i giri: `giri: []`, «Giri» e «Programma e realtà» non compaiono.
- **Recupero**: `unisciGiornate` è l'unico punto che mescola le fonti. Stesso giorno: vince Garmin chiave
  per chiave. 🔴 L'HRV si tiene della **sola fonte dell'ultimo giorno con un HRV**, per atleta (SDNN e
  RMSSD non si confrontano). Le righe portano `fonti`; card «Recupero» e «Da guardare» dicono «Garmin»,
  «Apple Watch» o «Garmin e Apple Watch» (`nomeFonti`). La fonte resta sempre: le linee guida Garmin la vogliono.
- 🔴 **Lo 0 di Garmin su ore di sonno e passi è «orologio non al polso»**, non una misura: nella fusione
  conta come assente (un sonno Garmin a 0 ore si toglie tutto), così non copre il sonno vero di Apple.
- L'HRV entra solo se misurata da un Watch (`daWatch`), come il sonno: le altre app in Salute no.
- La chiave delle giornate avanza solo se il server risponde `giornate > 0`.
- Le ore di sonno contano anche `asleepUnspecified` (Watch senza fasi); zero ore = niente riga di sonno.
  Il sonno conta solo se registrato da un Watch; il giorno è quello del risveglio (risvegli fra le 18 di
  ieri e le 18 di oggi). HRV = media dei campioni SDNN dentro la finestra del sonno (senza sonno, 0–8).
- `minuti_esercizio` (gli «Esercizio» di Apple) **non** è `minuti_intensi` di Garmin: chiave diversa.
- **Consenso versione 2**: chi aveva collegato con la tappa 1 risulta scollegato e deve ricollegare; il
  ricollegamento rimostra il permesso di Salute per i tipi nuovi.
- Chiave locale `pushfit_apple_giornate_<uid>`: l'ultimo giorno mandato (fuso del telefono). Si rilegge
  da lì meno 2 giorni, la prima volta 30 giorni.
- Demo: la corsa Apple di Sara ha i dettagli (da `demoCorsa.libera`, senza giri); Giulia ha 30 giornate
  solo Apple (il Recupero «da Apple Watch»).

## Trappole
- 🔴 **iOS non dice all'app se il permesso di lettura è stato concesso**: per una lettura negata
  la query torna semplicemente vuota. Sul telefono va provato «negato, poi concesso dopo»: gli
  allenamenti già esistenti arrivano comunque? (Se l'ancora è avanzata a vuoto, no.)
- 🔴 **L'HRV di Apple (SDNN) non è confrontabile con quello di Garmin** (RMSSD). Nella tappa 3 il
  riferimento dell'HRV si calcola **solo sui giorni della stessa fonte** dell'ultimo giorno; sonno e
  battito a riposo si possono mescolare.
- 🔴 `npm run ios` prima di Xcode, come sempre (§2): la copia in `ios/App/App/public` non si
  aggiorna da sola.
- Controllo 10 di `tools/verifica-ipa.sh` e terzo grep del §9: ora HealthKit **deve** esserci in
  lettura. Se un giorno ricompare `capacitor-health`, o `toShare:` diverso da `nil`, è un errore.
  ⚠️ **05/12/2026, caricamento della 1.2.6 rifiutato (ITMS-90683)**: con l'entitlement HealthKit Apple
  pretende ANCHE `NSHealthUpdateUsageDescription`, pur leggendo soltanto. Aggiunta con una frase che
  dice che l'app non scrive nulla; la sola lettura la garantisce `toShare: nil`.
- Se `deno.lock` cambia dopo un `deno check`, `git checkout -- deno.lock`.
- La policy si modifica su `app` ma **si pubblica con `app:main`**: va pubblicata **prima** di
  inviare la versione in revisione.

## Rischi accettati
- **Apple e Garmin negli stessi secondi**: una sincronizzazione Apple e un push Garmin della stessa
  seduta che corrono insieme possono completare due volte (raro, accettato).
- Dopo che Garmin ha preso il posto di un allenamento libero creato da Apple, il titolo dice ancora
  «da Apple Watch» (solo estetica); se la Apple staccata aveva un libero, resta lì e si segnala nei log.
- I battiti nella finestra dell'allenamento possono mescolare le fonti: lo si risolve nella tappa 2.
- **L'ancora di HealthKit è per utente** (`pushfit_salute_ancora_<uid>`, sul telefono) e **resta dopo
  «Scollega»**: gli allenamenti registrati da scollegati arrivano al ricollegamento (decisione presa).
  Il collegamento nuovo ricomincia però da `attivatoAt`: quelli più vecchi di 7 giorni non contano.
- **`index` misura 641,37 KB dopo queste correzioni** (641,29 prima: +0,08), già sopra i 620 del
  `chunkSizeWarningLimit` e ai ~616 annotati nel `CLAUDE.md`: la crescita non viene da qui.
- **`index` misura 643,63 KB dopo le tappe 2 e 3** (+2,26 KB: la fusione delle giornate e la doppia
  lettura stanno in moduli caricati all'avvio). `WorkoutDetail` 127,25 KB.
- Rimandati dalla revisione finale (ritocchi o casi rari): fasi del sonno scritte da più app sul Watch
  sommate senza togliere le sovrapposizioni; una pausa manuale dentro una automatica chiusa dal primo
  `motionResumed`; il fuso di `formatoGiorno` in Swift letto una volta sola (viaggi ad app aperta); la
  velocità del grafico sfumata a cavallo di una pausa (i parziali sono giusti).
- `runningSpeed` **non** si chiede a Salute: esiste solo da iOS 16 e l'app parte da iOS 15 (la build
  Xcode falliva); la velocità viene dal GPS o dalla distanza.
- Il Swift delle tappe 2 e 3 è compilato con Xcode (simulatore generico, senza firma) il 03/12/2026, ma
  **non provato** su un telefono vero: le letture di Salute si vedono solo lì.
- 🔴 **Rilievo 2.5.1** (HealthKit senza funzione primaria, `app-store.md`, «2.5.1 — Apple Health è
  uscito del tutto»): la nota per il revisore deve mostrare il **percorso visibile** all'utente
  (Impostazioni → Apple Watch → Collega, e l'allenamento che compare completato), non solo dire che
  HealthKit c'è.

## Da fare
1. ~~Tappe 2 e 3~~: scritte il 03/12/2026. Sul telefono: **ricollegare** (consenso 2), una corsa
   all'aperto → «Vedi la corsa»; la mattina dopo, Recupero nella propria scheda atleta.
2. **Passi del committente** (spec §8):
   1. Applicare `supabase/schema/apple_watch_2026-12-03.sql` dal SQL editor, poi `tools/verifica-apple.sql`.
   2. Capability **HealthKit** sull'App ID `it.federicoleo.fleofit` (Apple Developer → Identifiers).
   3. Le quattro funzioni, **in quest'ordine**, un comando per riga:
      ```bash
      supabase functions deploy send-reminders
      supabase functions deploy garmin-webhook --no-verify-jwt
      supabase functions deploy garmin-auth --no-verify-jwt
      supabase functions deploy apple-attivita
      ```
      `send-reminders` va per prima, altrimenti i completamenti dell'Apple Watch escono col vecchio
      testo «registrato da Garmin»; `garmin-auth` va ripubblicata perché importa `rivalutaSalvate` da
      `garmin-webhook/attivita.ts`, che qui è cambiato.
   4. `npm run ios`, compilare sul telefono, Impostazioni → Apple Watch → Collega; un allenamento
      di 10′ con l'Watch in un giorno con una Corsa assegnata, poi uno in un giorno vuoto; riaprire l'app.
   5. `select tipo, dati->>'tipoApple', count(*) from apple_attivita group by 1, 2;` per correggere
      la tabella dei tipi.
   6. Pubblicare la policy (`app:main`) prima dell'invio in revisione. Etichette privacy:
      «Salute e fitness» è già dichiarata per Garmin.
3. **Nota per il revisore** (App Store Connect): «Impostazioni → Apple Watch → Collega. Un
   allenamento registrato sull'Apple Watch compare, alla riapertura di PUSHFIT, come allenamento
   completato con durata, distanza, calorie e battiti.»


## L'icona ufficiale di Apple Health nel profilo (03/12/2026)

- Nel profilo dell'atleta (`/profile/dispositivi`, gruppo «Applicazioni») la riga si
  chiama **«Apple Health»** (non «Apple Salute»: è il nome che Apple chiede) e ha
  l'**icona ufficiale** dell'app Salute, a colori.
- File: `public/apple/apple-health.png`, costante `ICONA_APPLE_HEALTH` in
  `src/lib/appleWatch.js`. È `Icon - Apple Health.png` (1920×1920, angoli già
  trasparenti) dal disco `Icon-Apple-Health.dmg` di Apple Design Resources
  (`https://devimages-cdn.apple.com/design/resources/download/Icon-Apple-Health.dmg`),
  copiato identico (`cmp`), **mai ritoccato**: niente maschere, filtri o versioni nostre.
- 🔒 **Licenza**: il disco si apre solo accettando il «Developer Artwork License
  Agreement for HealthKit»; **il committente l'ha accettata il 03/12/2026** in sessione.
  Permette l'uso **solo nell'interfaccia dell'app iOS** (e negli screenshot dell'app),
  per chi è nell'Apple Developer Program. **Vietato**: sito, landing, social, materiale
  promozionale, e qualunque modifica. La riga c'è solo su iPhone, quindi il sito non
  la mostra mai (il PNG sta comunque in `public/`, come la tile di Garmin).
- Se Apple cambia l'icona, si riscarica il disco e si sostituisce il file così com'è.
