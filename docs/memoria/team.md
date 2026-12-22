# Team di atleti

> Scritto il 09/11/2026. Spec: `docs/superpowers/specs/2026-11-06-team-design.md`, piano:
> `docs/superpowers/plans/2026-11-06-team.md`. Lavoro fatto su `app`, da `343669d`.

## Stato
- ✅ **Migrazione applicata il 09/11/2026** dal committente, a mano dal SQL editor:
  `supabase/schema/team_2026-11-06.sql` (**decima eccezione**, CLAUDE.md §0-bis). Il primo
  tentativo si è fermato su un errore di sintassi (trappole, sotto) e il `begin … commit` ha
  annullato tutto; il secondo è andato. `tools/verifica-team.sql`: **pulita** lo stesso giorno.
  L'interruttore `team` è partito **spento** (acceso per tutti il 22/12/2026, in fondo). Quattro tabelle (`team`, `team_membri`,
  `team_sfide`, `team_risultati`), 14 policy, due trigger, la RPC `team_scheda`, e la riga `team`
  di `funzioni_app` che parte **spenta**.
- Il codice sta su `app` prima del sì: senza tabelle `assente(error)` di `teamDb.js` fa sparire
  tutto, senza alert. Con l'interruttore spento le rotte `/team…` stanno dietro `SoloSeAccesa` e le
  righe in Impostazioni, Atleti e scheda atleta non si vedono.
- ✅ `send-reminders` con la modalità **`team_invito`** **pubblicata il 09/11/2026 (versione 72)**,
  dopo la migrazione. Prova a vuoto: senza accesso risponde 403. La versione di prima (71, 30/10
  ore 10:25) era precedente al testo dei complimenti Garmin (`testi.ts`, 30/10 ore 11:46): con
  la 72 è partito anche quello.
- Nessuna prova sul telefono: la fa il committente.

## Cosa fa
Un coach (o un admin) forma un **team** con alcuni dei suoi atleti: per una gara (Hyrox, una
doppia; `evento_id` facoltativo verso un Event futuro) o perché si allenano insieme. Un coach può
avere più team.
- **Consenso**: il coach invita, l'atleta riceve una notifica (`/team/invito/:id`) e **accetta o
  rifiuta**. Il coach non può forzarlo. Dopo un rifiuto o un'uscita, reinvito solo dopo
  **3 giorni** (`GIORNI_REINVITO`, ripetuto nel trigger).
- **Sfida**: il coach sceglie un workout, un giorno e una metrica (`tempo` vince il minore;
  `ripetizioni`, `kg`, `distanza` il maggiore). L'allenamento viene assegnato a chi è dentro (salta
  chi l'ha già quel giorno). L'atleta inserisce il risultato **a mano** dal foglio RPE o dal
  dettaglio sfida; con Garmin attivo per tutti verrà dall'orologio (fase B).
- ~~**Insieme**~~ (tolto il 22/12/2026, vedi «9-gruppi-e-team»): dal bottone «Assegna» della scheda il coach
  sceglie **Insieme** (predefinito) o **Sfida**. «Insieme» assegna lo stesso workout a chi è dentro,
  senza metrica, senza riga in `team_sfide` e senza classifica (`assegnaInsieme` di `teamDb.js`, che
  con `creaSfida` condivide `chiRiceve` + `assegna`). ⚠️ Un allenamento «Insieme» **non compare nella
  scheda del team**: per l'atleta è un allenamento come gli altri. Elencarlo lì vorrebbe una colonna o
  una tabella nuova, cioè una migrazione.
- **Classifica**: per ogni team il coach sceglie se è **visibile agli atleti**. Spenta: l'atleta
  vede solo il proprio valore. Accenderla con membri dentro chiede conferma.
- **Confronto**: per seduta (dettaglio sfida), più **testa a testa** quando i dentro sono due e
  **vittorie** quando sono di più, solo sulle sfide chiuse. La classifica cumulativa è la fase C.
- **Uscita**: l'atleta esce quando vuole; i suoi risultati restano come «Ex membro», senza nome,
  oppure li cancella con la casella «Cancella anche i miei risultati».

## Dove sta
| Pezzo | File |
|---|---|
| Calcolo puro (metriche, tetti, ordine, pari, distacchi, vittorie, testa a testa) | `src/lib/sfidaTeam.js` |
| Parole e regole della scheda (stato in parole, invitabili, «Ex membro», esito) | `src/lib/membriTeam.js` |
| Accesso ai dati | `src/lib/teamDb.js` |
| Risultato al completamento | `src/useSfidaCompletamento.js` (solo stati) + `src/lib/sfidaCompletamento.js` (pigro) + `src/components/RigaRisultatoSfida.jsx` (pigra, in `RpeModal`) |
| Pagine | `Team.jsx` (coach) / `MieiTeam.jsx` (atleta) su `/team`, `SchedaTeam.jsx`, `InvitoTeam.jsx`, `DettaglioSfida.jsx` |
| Presentazione e fogli | `TeamUI.jsx` (`Podio`, `Duello`, `RigaClassifica`, `StrisciaMembri`, `RigaSfida`), `FoglioNuovoTeam`, `FoglioInvitaTeam`, `FoglioNuovaSfida` |
| Notifica dell'invito | `supabase/functions/send-reminders/team.ts` + blocco `team_invito` in `index.ts` |
| Verifica del database | `tools/verifica-team.sql` (10 casi, nessun `FALLITO`) |

Rotte: `/team`, `/team/invito/:id`, `/team/:id`, `/team/:id/sfida/:sfidaId`, tutte dietro
`<SoloSeAccesa nome="team">`.

## La scheda del team, com'è disegnata (09/11/2026)
Ridisegnata su richiesta del committente («indecente»), con tre riferimenti: un podio da classifica,
una fila di avatar tipo «Quick Send», una lista di classifica. Palette e linguaggio restano quelli
dell'app. Dall'alto:
- **In due** (classifica visibile e sfide chiuse): `Duello`, due avatar da 64 e il punteggio «1–1»
  in mezzo, poi le sedute con il distacco («+0:10»). Chi è avanti prende corona e anello giallo; a
  pari nessuno.
- **Da tre in su**: `Podio` (ordine 2-1-3, pedane alte 92/66/50) e, dal quarto posto, `RigaClassifica`.
  Pari merito = stesso posto (1, 1, 3). L'**altezza** segue la colonna, il **giallo** segue il posto:
  a pari merito due pedane sono gialle. Sul podio zero vittorie si scrive «—» (non c'è posto per
  «Nessuna vittoria»). Il podio compare solo se almeno uno ha vinto.
- **Membri**: `StrisciaMembri`, chi è dentro in fila con il nome breve («Luca B.», `nomeBreve` in
  `membriTeam.js`); il primo cerchio è «Invita» per il coach. Invitati, rifiutati e usciti stanno
  sotto in righe con lo stato e l'azione (solo coach).
- **Sfide**: un'icona per metrica (cronometro, ripeti, manubrio, percorso), lo stato sulla seconda
  riga così il titolo ha tutta la larghezza; «Assegna» è l'unico bottone giallo pieno della pagina.
- **Il coach tocca un membro** (fila, podio, testa a testa, righe) e va a `/athletes/:id`
  (`Toccabile` in `TeamUI.jsx`, `apriAtleta` in `SchedaTeam`). Da atleta i compagni non si toccano:
  la scheda atleta è del coach. Il dettaglio sfida non apre ancora la scheda.
- ⚠️ Il podio è gamification, che DESIGN.md mette fra gli anti-riferimenti: l'ha chiesto il
  committente. Tenuto sobrio: niente coriandoli, niente medaglie.

## Trappole
- 🔴 **I nomi dei compagni passano SOLO da `team_scheda`**: l'atleta legge solo la propria riga di
  `athletes`. Una pagina che legge `athletes` per mostrare i compagni, da atleta, vede vuoto.
- 🔴 **Le transizioni di stato le decide il trigger `team_membri_regole`**, non l'interfaccia:
  l'atleta può solo invitato→dentro/rifiutato e dentro→uscito; il coach solo inserire `invitato` e
  reinvitare dopo 3 giorni. Il trigger scrive anche `risposto_il`. Senza `auth.uid()` (SQL editor,
  Edge Function) lascia passare.
- 🔴 **`cancellaMieiRisultati` va chiamata PRIMA di uscire**: dopo, la RLS nasconde le sfide.
- Il trigger `team_risultati_regole` rifiuta scritture a sfida chiusa e valori oltre i tetti
  (tempo 86400 s, ripetizioni 10000, kg 100000, distanza 1000000 m), gli stessi di `TETTI`.
- 🔴 **Nel team entra solo chi segue il coach del team in `coach_atleti`, ANCHE se il coach è un
  admin** (`atleta_del_coach_del_team`, `membro_team`). L'admin vede tutti gli atleti, ma il foglio
  «Invita» propone solo i suoi. Un atleta spostato a un altro coach perde inviti e team, e
  «Assegna» (insieme o sfida) lo salta. (Revisione del 09/11/2026: prima un admin bastava, e un atleta spostato
  restava nei team di Federico.)
- **La push dell'invito parte solo con l'interruttore `team` su `tutti`** (`invitiAccesi`): su
  `admin` l'atleta non vede i Team e la notifica lo porterebbe alla Home. Gli inviti fatti su `admin`
  restano validi ma **muti**: accendere `tutti` prima di invitare atleti veri.
- Un invito, una notifica: il dedup vale per **l'invito corrente** (notifiche dopo `invitato_il`),
  così il reinvito dopo un rifiuto arriva anche se la notifica vecchia è ancora lì.
- Il tempo si scrive anche `4.07` o `4,07` (il tastierino di iPhone non ha «:»). Sole cifre =
  secondi, e sotto il campo compare come vengono lette («= 6:47»).
- «Assegna» legge chi l'ha già **prima** di creare la sfida, e la cancella se le assegnazioni
  falliscono: mai una sfida orfana.
- Il risultato dal foglio RPE si scrive **solo online**, come la scarpa; offline si inserisce dal
  dettaglio sfida. Un errore dà un avviso e non tocca il completamento.
- A sfida **chiusa** la classifica elenca solo chi ha un risultato (chi è entrato dopo non c'era);
  a sfida aperta anche chi non ha ancora inserito («—», mai uno zero).
- **Peso di `index`**: in Home c'è solo `useSfidaCompletamento` (gli stati). Logica, riga e pagine
  sono chunk propri. Il Team ha portato `index` da 621,80 a 624,44 KB (09/11/2026).
- **Ambiente di prova**: per il lato atleta serve `adminRoleOverride=athlete` oltre a
  `VITE_DEMO_ATLETA` (la sessione resta admin). Giulia (`at-giulia`) ha l'invito, Sara (`at-sara`)
  è dentro con la sfida aperta di oggi da fare. La demo **non** esegue i trigger (`risposto_il`
  resta null). Le relazioni annidate del Team sono in `RELAZIONI` di `supabaseDemo.js`.

- 🔴 **In plpgsql la condizione di un `if` finisce al primo `then`**: un `case … when … then`
  dentro la condizione la tronca («syntax error at end of input»). Il primo tentativo di applicare
  la migrazione (09/11/2026) si è fermato lì, e il `begin … commit` ha annullato tutto. Le SQL
  nuove si controllano prima con il parser vero di Postgres (`@libpg-query/parser`,
  `parseSync` + `parsePlPgSQLSync`), che quell'errore lo trova.

## Dopo il sì, in ordine (col committente)
1. Applicare `team_2026-11-06.sql` dal SQL editor.
2. Eseguire `tools/verifica-team.sql`: nessuna riga `FALLITO`.
3. Pubblicare `send-reminders` (porta `team_invito`).
4. Accendere `team` su `admin` in `funzioni_app` (⚠️ `demo@fleofit.it` è admin) e provare il lato
   coach. ⚠️ Su `admin` gli inviti non mandano push e l'atleta non vede i Team.
5. Poi `tutti`, e prove su iPhone e Android dal lato atleta: push dell'invito ad app chiusa, deep link
   `/team/invito/:id`, tasto indietro, il campo del tempo col tastierino.

## Dalla scheda atleta (16/11/2026)
Il foglio «Gruppi e team» della scheda atleta (fino al 22/12 «Team e gruppi») invita l'atleta in un team aperto, annulla un invito,
**toglie chi è dentro** (`togliDalTeam`, con conferma) o crea un team nuovo e lo invita.
✅ Il «togli» vuole `supabase/schema/team_togli_2026-11-16.sql` (una policy: il coach cancella la
riga anche se è `dentro`), **applicata a mano dal committente il 16/11/2026**; verifica in
`tools/verifica-team.sql` (casi 11-12). Senza, il foglio direbbe «non è ancora attivo». Anche dalla **scheda del team**
(16/11/2026): accanto a «Membri» il coach ha **«Modifica»** (non a team chiuso, non senza membri
dentro), che mostra chi è dentro in righe con **«Togli»**, sempre con conferma (`chiediTogli` in
`SchedaTeam`). La fila degli avatar resta com'era: il tocco apre la scheda atleta.
Rispetta l'interruttore `team` e sparisce senza tabelle. Dettagli: `docs/memoria/scheda-atleta.md`,
«9-team-e-gruppi».

## 9-date-solo-al-coach

(20/12/2026, controllo privacy) `team_scheda` mandava a ogni membro le date d'invito e di risposta dei compagni,
che servono solo al coach (`testoStato`, `giorniAlReinvito`, `invitabili` di `membriTeam.js`, usati solo nella
parte dello staff di `SchedaTeam`). Con `supabase/schema/privacy_funzioni_2026-12-20.sql` all'atleta arrivano
`null`; le chiavi restano, così le app già sugli Store leggono come prima. La stessa migrazione toglie ad `anon`
le funzioni dei team (`team_scheda`, `team_mio`, `membro_team`, `atleta_del_coach_del_team`, `team_di_sfida`,
`classifica_aperta`). La demo fa lo stesso (`schedaTeamFinta` di `supabaseDemo.js`, test in `demoSemiTeam.test.js`).
✅ Applicata a mano dal committente il 20/12/2026; verifica `tools/verifica-privacy-funzioni.sql` passata, caso 1.

## 9-gruppi-e-team. Gruppi e Team, separati e in ordine (22/12/2026)

Il committente: «voglio sistemare in modo che funzioni bene la questione team e gruppi». Progetto:
`docs/superpowers/specs/2026-12-22-gruppi-e-team-design.md`. Nessuna modifica al database.

🔴 **Bocciata la proposta che li univa** sotto «Gruppi» (un gruppo che diventava una sfida): «i team
sono quelli con l'invito, i gruppi sono quelli soltanto per il coach e devono essere separati, se no
il coach come fa a capire?». Mai una lista unica, mai un gruppo che «diventa» un team.

- **Atleti** ha due bottoni con la loro spiegazione: «Gruppi / Li vedi solo tu» e «Team / Con invito
  e sfide». Pagine `/gruppi`, `/gruppi/:id` (`Gruppi.jsx`, `Gruppo.jsx`) e `/team`, `/team/:id`. Le
  parti comuni sono `ElencoGruppi`, `GruppoUI`, `FoglioAssegnaGruppo`, `SceltaWorkout`.
- **Scheda del team**: «Assegna workout» e «Crea una sfida» sono due bottoni. Il primo prende il posto
  di «Insieme»; la sfida è spenta con meno di due dentro, e la pagina dice perché. «Modifica»
  (`FoglioModificaTeam`) ha nome, classifica visibile, chi togliere, «Archivia»; da archiviato si
  **riapre** (`riapriTeam`) o si **elimina** con sfide e risultati (`eliminaTeam`).
- **«Nuovo team»** sceglie subito chi invitare. Se il team nasce ma gli inviti no, lo dice e lo apre:
  riprovando il coach leggerebbe «hai già un team con questo nome».
- **Assegnare in un colpo**: `assegnaInsieme` sta in `src/lib/gruppiTeam.js` (non più in `teamDb.js`).
  Salta chi ha già il workout quel giorno e lo dice («Assegnato a 2 atleti, 1 ce l'aveva già»); le
  notifiche partono solo quando «Annulla» non si può più toccare.
- 🔴 **Chi riceve si rilegge al momento** (`dentroDelTeam`): dentro **e** ancora in `coach_atleti` del
  coach del team. Con uno solo passato a un altro coach la RLS fa fallire l'insert di tutti.
- 🔴 **Un delete fermato dalla RLS non dà errore**, tocca zero righe: `eliminaTeam` chiede la riga
  indietro e lancia se non torna.
- **Atleta**: in Home la card «Il coach ti invita in un team» (`CardInvitoTeam`) e la pillola «Sfida»
  sull'allenamento di oggi, tutte e due da `useSfideAtleta` (pigro: `teamDb` resta fuori dall'avvio).
  La pillola guarda workout **e giorno** (`sfidaDi`). «I miei team» sta nel Profilo, non più in
  Impostazioni; per il coach «Team» è solo in Atleti.
- **Una settimana intera a un team**: `scheletri.md`, «Assegnare a un team».
- Provato nella demo il 22/12/2026 (telefono e PC), mai su un telefono vero. I Gruppi non hanno
  interruttore.
- ✅ **Accesi per tutti il 22/12/2026**: il committente ha eseguito a mano `tools/team-interruttore.sql`
  (`team` su `tutti`; comunicato da lui, non riletto: la riga la legge solo chi ha fatto l'accesso). Per
  spegnerli, la riga commentata nello stesso file. ⚠️ Le app sugli Store fino alla 1.3.0 mostrano le
  schermate dei Team **di prima**, e la 1.3.0 era in revisione quando sono stati accesi: se Apple chiede,
  non erano nelle note di revisione.
