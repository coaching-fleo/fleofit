# Medaglie

> Dal 07/12/2026. Spec `docs/superpowers/specs/2026-12-07-medaglie-design.md`, piano
> `docs/superpowers/plans/2026-12-07-medaglie.md`. Interruttore `medaglie` di `funzioni_app`
> (`supabase/schema/funzione_medaglie_2026-12-07.sql`, da eseguire a mano: parte `tutti`, deciso il 07/12/2026).

## Cos'è
Quindici medaglie di progresso dell'atleta. Le **conquistate** stanno in Home (fila da scorrere,
sotto «Prossimo obiettivo»), **tutte** in Profilo → Medaglie (`/profile/medaglie`: «Ci sei quasi»,
«Conquistate», «Da sbloccare»). Il coach vede gli scudi delle conquistate nella scheda atleta.
Il nome è **medaglie**, mai «badge»: `src/lib/badge.js` è il numero sull'icona.

## Perché nessuna tabella
Lo schema è congelato. Le medaglie sono una funzione pura (`calcolaMedaglie` in
`src/lib/medaglie.js`) di `athlete_workouts` e dei giorni di `come_stai`, ricalcolata a ogni apertura.
Non possono «sbagliare» né restare indietro. Conseguenza accettata: se il coach elimina un
completato, un conteggio può scendere.

## Regole di conteggio (decise dal committente)
- Allenamenti e Km: completati, liberi e lezioni del centro compresi, Eventi esclusi.
- Settimana piena: solo settimane **finite**; righe non Evento e senza `lezione_id`; almeno una e tutte
  `completed`. Serie: settimane piene consecutive; una settimana senza niente assegnato non la rompe.
- Sincero: `rpeDichiarato` (mai `parseNotesAndRpe`, il suo 5 è inventato) **e** `testoNota` non vuoto.
- Ore: `durataStimataReale`, **non** `durataWorkout` (che inventa un ripiego per chi non ha tempo).
- Gare: Evento passato con `haRisultato(notes)` (il tempo sta nelle note, `risultatoGara.js`).
- Km e Lungo: `kmAllenamento`; nel calcolo non c'è l'attività dell'orologio, quindi è la stima della scheda.
  ⚠️ Di fatto liberi e lezioni del centro danno **0 km** (il libero non ha step, la lezione punta al
  segnaposto Custom del centro): «contano per i Km» solo sulla carta. Per contarli servirebbe leggere
  `garmin_attivita`/`apple_attivita`.
- Settimana piena e Serie: i liberi **scritti dall'atleta** (`liberoDellAtleta`) non contano, né per
  riempire né per incompletare (revisione del 07/12: una settimana di pausa con un libero era «piena»).
- Categorie con `categoriaDi`: i workout senza `category` (legacy, vecchie corse a soli `steps`) contano.
- Km e Lungo per difetto (`Math.floor`): 20,5 km non è «Lungo 21».

## «Nuova medaglia»
`pushfit_medaglie_viste_<uid>` (dispositivo) = `{ id: livello }` già festeggiati. Assente = prima volta:
si scrive lo stato senza festeggiare. Il foglio aspetta 1,5 s e non sale se nella stessa apertura sono
saliti l'invito alle notifiche o «Collega il tuo orologio»; quando sale, `segnaMedagliaMostrata`
(`promemoriaNotifiche.js`) fa aspettare l'orologio. La chiave si scrive solo alla chiusura.

## Grafica (scelta in prova il 07/12/2026)
Lo scudo (`components/medaglie/Scudo.jsx`) viene dalla reference del committente, in giallo PUSHFIT
(non il lime della reference). Il rilievo è «a metà strada»: la versione piatta e quella molto
metallica sono state scartate tutte e due. Misure: 50 Home, 54 griglia, 64 «Ci sei quasi», 96–110 fogli,
40 riga coach. Troppo grandi «sono un pugno in un occhio»: griglia da 4.

## Memoria e letture
`useMedaglie` tiene le medaglie in memoria **3 minuti per atleta** (la Home si rimonta a ogni cambio di
scheda e la storia intera pesa): una medaglia nuova può arrivare con quel ritardo. Lo stato porta l'id
dell'atleta, così in `/athletes/A → /athletes/B` non si vedono mai le medaglie di A su B.
Una lettura fallita (workout o giorni di «Come stai») → `null`, medaglie nascoste: mai un vuoto falso.

## Pesi
`medaglie.js` e `medaglieDati.js` si importano in modo pigro (da `useMedaglie` e dalla Home): con
l'import diretto `index` cresceva di ~10 KB. Ora +2,4 KB (648,0 → 650,4 KB il 07/12/2026).

## Interruttore: attenzione a `admin`
Con `stato = 'admin'` il lato **atleta** non lo vede nessuno: `funzioneVisibile` guarda il ruolo
dell'interfaccia, e un admin in «Simula atleta» ha `role === 'athlete'`. Si vede solo la riga del coach.
Il lato atleta si prova con `npm run demo:atleta` (lì è acceso). Per questo il committente ha scelto di partire subito da `tutti`.

## Da fare, non ora
- Push «Nuova medaglia» dal server: servirebbe ricordare sul server cosa è già stato festeggiato,
  cioè una tabella → un sì al congelamento.
- Escluse dalla rosa: Mattiniero (l'app non sa l'ora del completamento), Weekend, Mese pieno,
  Ripetute, Gara migliorata, Fedeltà; massimali/peso esclusi dal committente.

## Trappola: niente `foreignObject` nello scudo (07/12/2026)
La prima versione metteva l'icona lucide dentro un `<foreignObject>`. In Chrome andava,
su iPhone no: WebKit non applica il `viewBox` all'HTML dentro, e l'icona usciva a 28px
pieni, spostata in basso a destra sopra il titolo. Ora l'icona è un `<svg>` annidato
(`x`/`y`/`width`/`height` passati al componente lucide) e l'ombra è una sua copia nera.
Una prova in Chrome **non** basta a dire che lo scudo è giusto su iOS.

## L'uscita dei due fogli (07/12/2026)
«La chiusura è troppo secca»: i fogli smontavano al tocco della X. Ora `useUscita`
(`components/medaglie/useUscita.js`) mette `.modal-esce` sulla card (200ms, scende di
8px e rimpicciolisce a .96) e `.velo-esce` sul velo (240ms), e chiama `onChiudi` solo
a dissolvenza finita. Vale per X, velo e «Grande!». Subito con «riduci movimento».
