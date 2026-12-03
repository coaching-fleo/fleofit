# Apple Watch · gli allenamenti entrano da soli (design)

> 03/12/2026. Richiesta del committente: «collegare anche Apple Watch all'app e in automatico
> quando finisco l'allenamento mi deve prendere i dati come fa Garmin e metterli dentro».
> Decisi in sessione: **all'apertura dell'app** basta (niente lavoro in background); **tabella
> nuova**, con `garmin_attivita` lasciata com'è e separata. **Stessi dati di Garmin** (correzione
> del committente: «sul Garmin lo facciamo»): allenamenti, dettagli della corsa con la forma del
> percorso, e il recupero (sonno, HRV, battito a riposo, la giornata).

## 1. Perché, e cosa vuol dire «fatto»

Chi si allena con l'Apple Watch deve ritrovare l'allenamento in PUSHFIT senza toccare niente,
come chi ha un Garmin. Concretamente, alla prima apertura dell'app dopo l'allenamento:

- se quel giorno c'era un allenamento assegnato compatibile, **si completa da solo** (RPE vuoto,
  push all'atleta «Com'è andata?», notifica al coach), con le **stesse regole** di Garmin;
- se non c'era, diventa un **allenamento libero completato** («Corsa da Apple Watch · mer 3 dic»);
- se è ambiguo, resta una **voce grigia** con «Abbina a…», come per Garmin;
- nella scheda del workout compare la card con durata, distanza, calorie e battiti;
- per le corse, «Vedi la corsa» e le schede del recap (parziali, grafico, forma del percorso),
  come per Garmin;
- nella sezione Recupero della scheda atleta e in «Da guardare» del coach arrivano sonno, HRV e
  battito a riposo anche da chi ha l'Apple Watch.

**Parità con Garmin** è la regola: quello che PUSHFIT legge da Garmin lo legge anche dall'Watch,
con gli stessi limiti (mai coordinate salvate, mai peso né composizione corporea). Ciò che Apple
non misura (Body Battery, stress) resta «—».

## 2. Il vincolo che regge tutto

Apple **non manda i dati a un server** come fa Garmin: gli allenamenti dell'Watch stanno in
**Salute** sull'iPhone, e solo l'app iPhone può leggerli (HealthKit). Quindi:

- niente app per l'orologio: si legge Salute dall'app iPhone;
- funziona **solo sull'app iOS**: sul sito e su Android la riga non esiste;
- 🔴 **App Store**: il 20/09/2026 l'app è stata respinta per HealthKit (2.5.1, «nessuna funzione
  primaria che lo giustifichi»; `docs/memoria/app-store.md` §9-quatertricies). Questa volta è una
  funzione vera e visibile, ma va fatta **per intero**: lettura, abbinamento, card, testo del
  permesso chiaro, nota per il revisore. Mai a metà.

## 3. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Lettura automatica degli allenamenti **registrati dall'Apple Watch** a ogni apertura dell'app
  e a ogni ritorno in primo piano.
- Abbinamento, allenamento libero, voce grigia, «Abbina a…», «Non era questo allenamento»:
  identici a Garmin.
- Card «Da Apple Watch» nella scheda; voci grigie nel calendario; km delle scarpe contati anche
  dall'Watch.
- Dettagli della corsa (§5.6) e recupero (§5.7), alla pari di Garmin.

**Non-obiettivi (per ora)**
- App per watchOS; lettura in background con l'app chiusa.
- Scrivere in Salute; mandare la Corsa all'orologio (la Fase 3 di Garmin non ha un equivalente
  senza un'app per watchOS).
- Peso, composizione corporea (regola del committente, vale anche qui), ciclo, alimentazione e
  ogni altro dato di Salute che Garmin non ci dà.
- Health Connect su Android.

**Anti-obiettivi** (sarebbe un fallimento anche se funzionasse)
- Un altro rifiuto 2.5.1.
- **Lo stesso allenamento due volte**: se l'atleta indossa entrambi gli orologi **nella stessa
  seduta**, oppure se Garmin Connect copia i suoi allenamenti in Salute. ⚠️ Non deve succedere
  il contrario: chi un giorno usa il Garmin e un altro l'Apple Watch riceve **tutti e due i
  giorni**, sempre.
- Una corsa che completa un Hyrox (regola del 26/11/2026, vale anche qui).
- Coordinate nel database: come per Garmin, del percorso si tiene solo la forma.

## 4. Approcci considerati

1. **Righe Apple dentro `garmin_attivita`** (id `apple:<uuid>`): nessuna migrazione, tutta la UI
   già pronta. Scartato dal committente: Garmin resta separato.
2. **Tabella `attivita_orologio` per tutti gli orologi, Garmin compreso**: ordinata, ma spostare
   Garmin è grosso e rischioso. Scartato.
3. ✅ **Scelto: tabella nuova `apple_attivita`**, gemella di `garmin_attivita`, che resta
   intatta. Costo accettato: ogni punto dell'app che legge le attività dell'orologio legge due
   tabelle.

Per la lettura di Salute: **plugin nativo nostro** (come `LettoreQR.swift`), non un pacchetto npm.
Il pacchetto `@capgo/capacitor-health` è quello del rifiuto di settembre e chiede più di quanto
serve.

## 5. Come è fatto

### 5.1 Database — 🔒 migrazione additiva, serve il sì esplicito
`supabase/schema/apple_watch_2026-12-03.sql`, da applicare a mano.

```sql
create table public.apple_attivita (
  apple_id           text primary key,          -- UUID dell'HKWorkout
  athlete_id         uuid not null references public.athletes (id) on delete cascade,
  inizio             timestamptz not null,
  giorno             date not null,             -- giorno Europe/Rome dell'inizio
  tipo               text not null,             -- vocabolario di Garmin (§5.3)
  durata_s           integer,
  distanza_m         numeric,
  dati               jsonb not null default '{}', -- calorie, fc media/max, tipo Apple originale, app che l'ha registrato, indoor
  athlete_workout_id uuid references public.athlete_workouts (id) on delete set null,
  abbinamento        text check (abbinamento in ('auto', 'atleta')),
  ricevuto_at        timestamptz not null default now()
);

-- Gemella di garmin_giornate: una riga per atleta per giorno, una colonna per gruppo di dati.
create table public.apple_giornate (
  athlete_id    uuid not null references public.athletes (id) on delete cascade,
  giorno        date not null,
  giornata      jsonb,   -- passi, kcal attive, minuti di esercizio, FC a riposo
  sonno         jsonb,   -- ore, profondo/core/REM/sveglio (fasi da iOS 16)
  hrv           jsonb,   -- media della notte (SDNN di Apple)
  aggiornato_at timestamptz not null default now(),
  primary key (athlete_id, giorno)
);
```
- `apple_giornate`: RLS di sola lettura come `garmin_giornate` (l'atleta o il suo coach), scrive
  solo la Edge Function. Nel backup notturno.
- Indice `(athlete_id, giorno)`.
- RLS come `garmin_attivita`: legge l'atleta o il suo coach (`mio_atleta`); update solo di
  `athlete_workout_id` e `abbinamento` (grant per colonna); **nessun insert dal client**: scrive
  solo la Edge Function.
- Riga `apple_watch` in `funzioni_app`, stato `admin` (§6).
- Nel backup notturno (`db-backup.yml`).
- Il cestino dei workout: il trigger `cestino_copia` e `ripristina_workout` copiano e
  rimettono le righe di `garmin_attivita`. Si ridefiniscono perché facciano lo stesso con
  `apple_attivita`: **la migrazione non è più solo additiva** (tocca due funzioni esistenti).

### 5.2 Plugin iOS `SaluteAllenamenti` (Swift)
- `richiediPermesso()`: HealthKit **sola lettura**, gli stessi dati che diamo a Garmin:
  `HKWorkoutType`, `HKSeriesType.workoutRoute()`, `heartRate`, `activeEnergyBurned`,
  `distanceWalkingRunning`, `distanceCycling`, `distanceSwimming`, `stepCount` (anche per la
  cadenza), `runningSpeed`, `appleExerciseTime`, `restingHeartRate`,
  `heartRateVariabilitySDNN`, `sleepAnalysis`. Nessun permesso di scrittura; niente peso,
  composizione corporea o altri tipi. iOS mostra all'atleta un interruttore per ognuno: chi ne
  spegne uno, quel dato semplicemente non arriva.
- `leggiGiornate(da)`: per ogni giorno dall'ultima lettura (la prima volta 30 giorni, come il
  backfill Garmin) i totali e le medie del giorno (`HKStatisticsCollectionQuery`) e il sonno
  della notte che finisce quel giorno (il giorno è quello del risveglio, come Garmin).
- `leggiCorsa(uuid)`: per le corse, i campioni nel tempo (distanza, battiti, velocità, cadenza,
  quota) e i punti del percorso (`HKWorkoutRouteQuery`), già convertiti nel formato `Campione`
  che `compattaCorsa` di Garmin si aspetta.
- `leggiNuovi()`: `HKAnchoredObjectQuery` sugli allenamenti, con l'ancora salvata in
  `UserDefaults`. La prima volta: ultimi **7 giorni**. Restituisce un riepilogo per allenamento
  (uuid, inizio, fine, durata, tipo Apple, indoor, distanza, calorie, fc media e massima calcolate
  con `HKStatisticsQuery` sull'intervallo, nome dell'app sorgente). L'ancora si avanza **solo dopo**
  che il server ha risposto bene (`confermaAncora()`), così un invio fallito si ritenta.
- **Solo allenamenti registrati da un Apple Watch**: `device?.model == "Watch"` o
  `sourceRevision.productType` che comincia con `Watch`. Quelli scritti da Garmin Connect,
  Strava sull'iPhone o altre app iPhone non entrano: è la prima difesa contro i doppioni.
- Registrato in `FleoBridgeViewController` come gli altri plugin dell'app.
- Su web e Android il wrapper JS risponde «non disponibile» (`.catch`, §A).

### 5.3 Tipi
Il plugin passa il tipo Apple; `src/lib/appleWatch.js` (e la sua copia lato server, controllata
da un test come `TIPI_ATTIVITA`/`NOMI_TIPI`) lo traduce nel **vocabolario Garmin**, così
`CATEGORIE_PER_TIPO`, i nomi in italiano e la card si riusano:

| Apple | tipo salvato |
|---|---|
| `running` (indoor) | `TREADMILL_RUNNING` |
| `running` | `RUNNING` |
| `traditionalStrengthTraining`, `functionalStrengthTraining` | `STRENGTH_TRAINING` |
| `highIntensityIntervalTraining`, `crossTraining`, `mixedCardio` | `HIIT` |
| `rowing` (indoor) | `INDOOR_ROWING` |
| `cycling`, `swimming`, `walking`, `hiking`, `elliptical`, `stairClimbing`, `yoga` | i tipi Garmin corrispondenti (non completano niente → libero) |
| tutto il resto | `OTHER` ⚠️ (vedi §7) |

### 5.4 Edge Function `apple-attivita`
- JWT verificato; l'atleta è `auth.uid()`, mai un id mandato dal client.
- Riceve un lotto di riepiloghi, li valida (date sensate, durata 0–24 h, numeri finiti),
  fa `upsert` per `apple_id` (idempotente: rimandare lo stesso allenamento non fa niente).
- Per ogni riga **nuova e libera** applica le regole di `_shared/abbinaGarmin.ts`
  (`scegliAbbinamento`, `diventaLibero`, `GIORNI_MASSIMI`, minuti minimi) — le regole si
  rendono indipendenti dalla tabella, non si copiano.
- **Seconda difesa contro i doppioni, nei due versi.** Scatta **solo** quando i due orologi
  hanno registrato **la stessa seduta**, cioè due attività dello stesso atleta che cominciano a
  meno di 5 minuti l'una dall'altra. Il criterio è l'orario, **non** il giorno né «ha un
  Garmin collegato». Chi un giorno usa il Garmin e il giorno dopo l'Apple Watch, o
  il Garmin la mattina e l'Watch la sera, riceve **tutto**. Nella stessa seduta
  **vince Garmin** (deciso dal committente):
  - Apple arriva dopo Garmin: se l'atleta ha in `garmin_attivita` un'attività che comincia entro
    5 minuti da questa, la riga Apple si salva con `dati.doppioneDi = <garmin_id>` e non completa
    né crea niente;
  - Garmin arriva dopo Apple (il webhook di Garmin spesso tarda): `garmin-webhook/attivita.ts`
    cerca in `apple_attivita` una riga entro 5 minuti. Se c'è, **la Garmin ne prende il posto**:
    eredita `athlete_workout_id` e `abbinamento`, la Apple si stacca e prende `doppioneDi`. Se
    la Apple aveva creato un allenamento libero, resta quello (niente secondo libero), agganciato
    alla Garmin. Niente notifiche nuove: l'atleta e il coach le hanno già avute.
  - Una riga con `doppioneDi` **non compare da nessuna parte**: niente voce grigia, niente
    «Abbina a…», niente km delle scarpe. Il segno sta in `dati`, quindi non serve una colonna.
  - Costo: il webhook di Garmin si tocca (la tabella no).
- Notifiche: le stesse di Garmin con «· da Apple Watch» (`send-reminders/testi.ts`).
- Il collegamento parte «da oggi»: allenamenti precedenti all'attivazione restano voce grigia,
  come lo storico Garmin (niente 7 allenamenti e 7 notifiche in un colpo). **Lo decide il
  server** (mia scelta, niente colonna in più): conta da quando è arrivata la **prima** riga di
  quell'atleta in `apple_attivita` (`min(ricevuto_at)`). Una reinstallazione o un secondo iPhone
  non spostano quella data; il primo lotto in assoluto è tutto «storico».

### 5.5 App
- **Impostazioni → «Apple Watch»**, sotto Garmin, solo su iOS nativo, per chi può collegare
  Garmin (`puoCollegareGarmin`: atleti e staff, non chi simula). Apre un foglio nello stile di
  `FoglioGarmin`: cosa leggiamo (gli stessi dati di Garmin), cosa no (coordinate, peso), il consenso, poi il permesso di Salute.
  iOS non dice se l'utente ha negato la lettura: il foglio lo spiega («se non arriva niente:
  Salute → Condivisione → PUSHFIT»).
- Stato acceso/spento **nel dispositivo** (`pushfit_apple_watch`: data di attivazione e versione
  del consenso): il permesso di Salute è per dispositivo.
- **Quando legge**: accanto a `recuperaAttivitaGarmin` in `ProtectedRoute`, a ogni apertura e
  ritorno in primo piano (`visibilitychange`), non una volta al giorno (è locale e costa poco),
  con un intervallo minimo di 1 minuto fra due letture.
- Lettura e abbinamento a mano: `src/lib/attivitaApple.js`, gemello di `attivitaGarmin.js`
  (`abbinaA`, `annullaAbbinamento`, `leggiAttivitaPeriodo`, `vociLibere`), e **ogni punto che
  oggi legge `garmin_attivita` legge anche `apple_attivita`**: scheda (`WorkoutDetail`),
  calendario, scheda atleta, `scarpeDb.js`, `demoSemi.js`.
- Card: `CardDaGarmin` diventa generica sulla fonte (titolo «Da Apple Watch», niente marchio
  Garmin); le righe del riepilogo riusano `righeDaGarmin`.
- Il coach vede «Apple Watch» come fonte nella card; non vede chi l'ha acceso (è nel dispositivo).

### 5.6 La corsa nel dettaglio
- Per ogni corsa nuova l'app chiama `leggiCorsa` e manda i campioni alla Edge Function insieme al
  riepilogo. Il server li riduce con **lo stesso `compattaCorsa`** di Garmin: parziali al km,
  serie per il grafico, la forma del percorso senza i primi e gli ultimi 200 m. Il risultato va in
  `apple_attivita.dati.dettagli`, con lo stesso formato (`versione: 1`). **Le coordinate e i
  campioni grezzi passano dal server ma non si salvano mai**, come per Garmin.
- I giri: Apple non ha i giri del tasto lap come Garmin. «Giri» e «Programma e realtà» restano
  vuoti per l'Watch (le schermate li saltano già quando mancano).
- Tutto il resto si riusa: `corsaGarmin.js`, `components/corsa/`, `FoglioCorsaGarmin`, le schede
  del recap, l'interruttore `corsa_garmin`.

### 5.7 Recupero
- A ogni apertura l'app manda le giornate nuove (§5.2) alla Edge Function, che le salva in
  `apple_giornate` (upsert per atleta e giorno; vince l'ultimo invio, come Garmin).
- `recuperoGarmin.js`, `CardRecupero`, la voce `recupero` di «Da guardare» leggono **le due
  tabelle**. Se nello stesso giorno ci sono dati da tutti e due, per quel giorno **vince Garmin**
  (stessa regola delle sedute). Gli altri giorni si prendono da dove ci sono.
- ⚠️ L'HRV di Apple (SDNN) e quello di Garmin (media notturna, RMSSD) **non sono la stessa
  misura**. Il segnale confronta l'atleta con la sua media di 28 giorni: chi cambia orologio a
  metà avrebbe un riferimento misto. Regola: il riferimento dell'HRV si calcola solo sui giorni
  della **stessa fonte** dell'ultimo giorno. Sonno e battito a riposo si possono mescolare.
- Body Battery e stress Apple non li ha: «—».

### 5.8 App Store e privacy
- Capability HealthKit sull'App ID, `com.apple.developer.healthkit` in `App.entitlements`,
  `NSHealthShareUsageDescription` in `Info.plist` (italiano, chiaro: «PUSHFIT legge gli
  allenamenti, il sonno e il recupero registrati dal tuo Apple Watch per segnare gli allenamenti
  come fatti e mostrarli al tuo coach»).
  Niente `NSHealthUpdateUsageDescription`.
- 🔴 Il terzo grep obbligatorio del §9 di `CLAUDE.md` e il controllo 10 di `tools/verifica-ipa.sh`
  oggi **vietano** HealthKit: si riscrivono per controllare che ci sia **solo la lettura**
  (nessuna chiave di scrittura) e che il plugin vecchio non rientri.
- Privacy policy (`public/privacy-policy.html`, IT e EN): oggi dice «non legge Apple Salute».
  **Deciso dal committente (03/12/2026): si aggiunge alla policy attuale**, conformandola ai dati:
  leggiamo anche dall'app Salute **se la persona decide di condividerli**. Cioè: si toglie la
  frase «non legge Apple Salute» (anche in inglese) e si aggiunge una sezione Apple Watch, gemella
  di quella Garmin, con **gli stessi dati**: allenamenti registrati dall'Watch (durata, distanza,
  calorie, battiti, cadenza), per le corse parziali e la forma del percorso senza coordinate né
  primi e ultimi 200 m, e il recupero (passi, minuti di esercizio, battito a riposo, sonno,
  HRV). Cosa no: posizione salvata, peso, composizione corporea, qualunque altro dato di Salute.
  Che è facoltativo e si
  spegne da Impostazioni o da Salute, chi lo vede (l'atleta e il suo coach), e che entra nella
  stessa elaborazione IA già dichiarata per i dati Garmin. Il consenso è facoltativo, come quello
  Garmin. La policy va pubblicata (`app:main`) **prima** dell'invio in revisione.
- Etichette privacy: «Salute e fitness» è già dichiarata per Garmin.
- Nota per il revisore: dove si trova la funzione e come provarla.

## 6. Interruttore
`funzioni_app.apple_watch`: `admin` durante prove e revisione (`demo@fleofit.it` è admin, quindi
il revisore la vede — **qui serve che la veda**, al contrario delle Scarpe), `tutti` dopo
l'approvazione. Riga assente = spenta.

**Prova e revisione** (mia scelta): la nota per il revisore mostra la strada che non richiede
niente di preparato — un allenamento dall'Watch in un giorno vuoto diventa un allenamento libero
con la card. Il completamento di un assegnato si prova sul committente, che si assegna una Corsa.

## 6-bis. Ordine di costruzione
Tre tappe, ognuna provabile da sola sul telefono del committente, **ma la versione per App Store
esce solo con tutte e tre** (una funzione HealthKit a metà è il rischio 2.5.1):
1. allenamenti: tabella, plugin, Edge Function, abbinamento, doppioni nei due versi, card, calendario, scarpe;
2. corsa nel dettaglio;
3. recupero.

## 7. Lasciato a chi costruisce
- I nomi esatti delle costanti `HKWorkoutActivityType` da mappare e i casi limite (allenamenti
  multisport, nuoto in piscina).
- ⚠️ **Da decidere alla prima prova vera**: gli Hyrox registrati sull'Watch con «Altro» o
  «Allenamento funzionale» — oggi la tabella li manda rispettivamente a `OTHER` (Hyrox) e
  `STRENGTH_TRAINING` (Gym poi Hyrox). Si corregge guardando `select tipo, dati->>'tipoApple'`.
- La forma esatta del refactor di `abbinaGarmin.ts` per servire due tabelle.
- Test: regole pure (mappa dei tipi, doppioni, validazione) con Vitest come quelle di Garmin;
  il plugin si prova sul telefono del committente.

## 8. Passi del committente (quando il codice c'è)
1. Sì alla migrazione (tabella, riga di `funzioni_app` e le due funzioni del cestino) e applicarla a mano.
2. Capability HealthKit sull'App ID `it.federicoleo.fleofit`.
3. Le quattro funzioni in quest'ordine, un comando per riga: `supabase functions deploy send-reminders`,
   `supabase functions deploy garmin-webhook --no-verify-jwt`, `supabase functions deploy garmin-auth --no-verify-jwt`
   (importa `rivalutaSalvate` da `garmin-webhook`), `supabase functions deploy apple-attivita`.
4. Prova sul telefono con un Apple Watch: un allenamento da 10′ in un giorno con una Corsa
   assegnata, poi uno in un giorno vuoto.
5. Privacy policy e nota per il revisore prima dell'invio della versione che lo porta.
