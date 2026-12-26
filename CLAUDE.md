# CLAUDE.md — Memoria globale progetto PUSHFIT (prima FLEOFIT) · app iOS + Android

> Documento di memoria persistente per Claude. Leggere **sempre** questo file prima di
> toccare il codice o proporre modifiche grafiche.
> Ultimo aggiornamento: **14 ottobre 2026**.

> 📚 **Dal 07/10/2026 questo file tiene solo ciò che serve in OGNI sessione.** La storia —
> perché ogni schermata è fatta così, le trappole trovate, i rifiuti di App Store, le
> misure — sta in **`docs/memoria/`**, un file per argomento, spostata parola per parola.
> **Prima di toccare una parte, si legge il suo file**: l'indice è al §11, ed è legato ai
> nomi dei file del codice. Non è facoltativo: lì dentro ci sono gli errori già fatti.
>
> ✍️ **Le note nuove vanno nel file dell'argomento, MAI qui.** Qui si scrive solo quando
> cambia una regola che vale ovunque (§0, §9). Senza questa regola il file torna a 400 KB
> in due mesi: era a 436 KB, cioè oltre centomila unità di contesto lette a ogni avvio.

### Stato, in dieci righe
- **Un codice solo, tre destinazioni** (dal 13/10/2026): si lavora su `app`, e lo stesso
  codice React fa la web app (Vercel, pubblicata da `main`) e le app native iOS **e**
  Android, cartella `C:\Users\FEDE\Desktop\FLEOFIT` (§1.1). L'ultimo commit si legge con `git log -1`, **mai scritto qui** (è stato sbagliato
  tre volte).
- **Schema del database congelato** (§0, regola 0-bis): l'approvazione è arrivata, ma lo
  sblocco resta una decisione del committente. **Un'eccezione**, il 09/10/2026: la tabella
  `note_estratte` («Dalle note», `docs/memoria/scheda-atleta.md`).
- **App Store**: ✅ **la 1.2.3 è approvata** (registrato l'11/11/2026; caricata il 06/11/2026, codice di `55fd947`,
  Scarpe spente, Garmin ancora in beta quindi non nelle novità; esito da registrare in
  `docs/memoria/app-store.md`). ✅ **La 1.2.2 è approvata e rilasciata** (registrato il 28/10/2026; inviata il
  26/10, codice di `261a8e4` + versione 1.2.2, build 1 nel `pbxproj`; il task 4 dei Modelli di
  blocco era fuori, nello stash). ⚠️ Contiene l'errore della rubrica (chi guarda spariva dalle
  liste atleti, `escludiDallaRubrica`, corretto il 28/10): la correzione arriva con la 1.2.3. Prima
  c'erano la 1.2.0 (`799b119`, 09/10) e la 1.2.1 (`c315006`, inviata il 14/10: il suo esito non è
  stato registrato qui, da confermare su App Store Connect). Novità in [DEVLOG.md](DEVLOG.md),
  contate da `c315006`. ✅ **La 1.2.4 è approvata** (registrato il 16/11/2026). Il prossimo aggiornamento
  sarà la **1.2.5**: porta gli universal link del link d'invito, controlli in `docs/memoria/app-store.md`.
  🏷️ **Nome sullo Store: «PUSHFIT: Training»** (deciso dal committente il 18/11/2026, con la 1.2.5;
  niente «Hyrox», marchio registrato). Vale anche per il Play Store.
  ✅ **Dal 10/12/2026 `demo@fleofit.it` NON è più admin**: è un **coach** (l'account del revisore Apple)
  con tre atleti di prova; l'admin nuovo è `admin@pushfit.it` (`tools/admin-pushfit.sql`,
  `tools/atleti-demo.sql`): ✅ **eseguiti**, controllati con una lettura il 18/12/2026. Note di revisione da aggiornare:
  `docs/memoria/app-store.md`, in testa.
  ⚠️ Prima di archiviare si controlla lo stato della versione su App Store Connect
  (`docs/memoria/app-store.md`). 🔒 Privacy (27/10/2026): policy nuova pubblicata a
  `/privacy`, schermata del consenso fatta (nella 1.2.3); con la 1.2.3 va cambiato l'URL
  privacy su App Store Connect. Resta in stand-by la mail dei cambi di policy (BACKLOG, in cima).
- **Android**: funziona sull'emulatore; restano tastiera, push con app chiusa, icona delle
  notifiche e tutta la pubblicazione sul Play Store (`docs/memoria/android.md` §A.4).
- Test e lint: `npm test` → **3070 test** (06/11/2026, con le Scarpe; erano 2704 al 30/10); al 27/10/2026 `npx eslint src` → **26 problemi** (nessuno nei file di «Dalle note», di «Da un testo scritto» né dei Modelli di blocco) (il lint del progetto intero oggi si ferma su una cartella di build Android senza permessi; l'ultimo conteggio completo era 42).
- Le cose da fare stanno in **[BACKLOG.md](BACKLOG.md)**.

---

## 0. Regole operative per Claude

> 📋 **Le cose da fare stanno in [BACKLOG.md](BACKLOG.md)**, non qui. Questo file spiega
> *com'è fatto* il progetto; il backlog elenca *cosa manca*, con il perché di ognuna e
> cosa la blocca. Aggiornare il backlog quando una voce si chiude.

0. 🔴 **SI LAVORA E SI FA PUSH SU `app`. `main` = CIÒ CHE È PUBBLICATO SUL WEB** (dal
   13/10/2026). `git push origin app` è un salvataggio (Vercel fa solo una preview
   protetta); `git push origin app:main` **pubblica il sito per tutti**, e si fa solo su
   richiesta esplicita del committente. Mai commit diretti su `main`. Dettagli al §1.1.
   ⚠️ Su `app` una modifica al codice React vale per **tre piattaforme** (web, iOS, Android): chi tocca qualcosa di
   nativo (un plugin, un permesso, un gesto di sistema) deve sapere su quale esiste, e provarlo
   su quella (§A.2 per Android). Un plugin che su una piattaforma non c'è va chiamato con un
   `.catch`, o si porta via il codice che lo segue (§A.3 punto 7).
0-bis. 🔒 **LO SCHEMA DEL DATABASE È CONGELATO** fino all'approvazione su App Store (decisione del
   committente, 24/08/2026). ⚠️ L'app è stata **approvata il 29/09/2026**, ma PRODUCT.md lega lo
   sblocco anche al passaggio definitivo alla sola app: **il congelamento resta finché il
   committente non dice esplicitamente che è tolto**. Niente migrazioni, niente tabelle nuove, nessuna modifica alle policy
   RLS: l'unico database serve anche la web app in produzione e non c'è staging. **Le letture sono
   permesse** (verifica policy, conteggi, export). Se una funzione richiede una migrazione, va
   proposta e messa in attesa, non implementata. Vedi PRODUCT.md → Capabilities and Constraints.
   ✅ **Unica eccezione autorizzata finora** (09/10/2026, sì esplicito in sessione): la tabella
   `note_estratte`, migrazione **additiva** applicata a mano dal SQL editor
   (`supabase/schema/note_estratte_2026-10-09.sql`). Non è uno sblocco generale: **ogni
   migrazione successiva richiede un nuovo sì esplicito**.
   ✅ **Seconda eccezione** (13/10/2026, sì esplicito in sessione): la tabella `come_stai`
   («Come stai oggi»), additiva, ✅ **applicata il 14/10/2026** (`supabase/schema/come_stai_2026-10-13.sql`).
   ✅ **Terza eccezione** (15/10/2026, sì esplicito in sessione): la tabella `messaggi_coach`
   («Messaggio a tutti»), additiva, ✅ **applicata il 15/10/2026** (`supabase/schema/messaggi_coach_2026-10-15.sql`).
   ✅ **Quarta eccezione** (16/10/2026, sì esplicito in sessione): **più coach**
   (`supabase/schema/multi_coach_2026-10-15.sql`), ✅ **applicata il 16/10/2026**. ⚠️ La prima
   **non additiva**: riscrive le policy di quasi tutte le tabelle. Edge Function multi-coach
   pubblicate lo stesso giorno (`docs/memoria/database.md`, «Multi-coach»).
   ✅ **Quinta eccezione** (16/10/2026, sì esplicito in sessione): la tabella `modelli_blocco`
   («Modelli di blocco»), additiva, ✅ **applicata** — c'è nel database al controllo del 26/10/2026
   (`supabase/schema/modelli_blocco_2026-10-16.sql`).
   ✅ **Sesta eccezione** (26/10/2026, sì esplicito in sessione): `federico_leo@hotmail.it` legge
   **tutti** i workout, solo in lettura (ridefinisce la funzione `vedo_workout`, nessuna tabella).
   ✅ **Applicata** — controllata il 26/10/2026 (`supabase/schema/workout_tutti_hotmail_2026-10-26.sql`,
   `docs/memoria/database.md`).
   ✅ **Settima eccezione** (28/10/2026, sì esplicito in sessione): le quattro tabelle **Garmin**,
   additive, ✅ **applicate il 28/10/2026** (`supabase/schema/garmin_2026-10-27.sql`,
   `docs/memoria/garmin.md`).
   ✅ **Ottava eccezione** (28/10/2026, applicata dal committente): `garmin_fase3_2026-10-28.sql` — colonna `firma` su `garmin_invii`, tolta la chiave esterna verso `athlete_workouts`, accesi i due trigger della Fase 3 (`docs/memoria/garmin.md`).
   ✅ **Nona eccezione** (06/11/2026, applicata a mano dal committente): le tre tabelle «Scarpe da corsa»
   (`scarpe_catalogo`, `scarpe_atleta`, `scarpe_uso`), il bucket `scarpe` e `funzioni_app` (gli interruttori),
   additive (`supabase/schema/scarpe_2026-11-02.sql`, `docs/memoria/scarpe.md`). Le Scarpe restano **spente**.
   ✅ **Decima eccezione** (09/11/2026, sì esplicito in sessione, ✅ **applicata a mano dal committente il 09/11/2026**, `tools/verifica-team.sql` pulita): i **Team**
   (`team`, `team_membri`, `team_sfide`, `team_risultati`, due trigger, la RPC `team_scheda`, la riga
   `team` di `funzioni_app` spenta), additiva (`supabase/schema/team_2026-11-06.sql`, `docs/memoria/team.md`).
   ✅ **Undicesima eccezione** (11/11/2026, sì esplicito in sessione, ✅ **c'è nel database** al controllo del 22/12/2026): la tabella
   `pdf_coach` (il nome e le note aggiuntive del coach sul PDF della scheda), additiva
   (`supabase/schema/pdf_coach_2026-11-11.sql`, `docs/memoria/scheda-workout.md`).
   ✅ **Dodicesima eccezione** (16/11/2026, sì esplicito in sessione, «A, nel database»; ✅ **c'è nel database** al controllo del 16/11/2026):
   la tabella `gruppi_atleti` (i gruppi di comodo del coach per assegnare in un tocco), additiva
   (`supabase/schema/gruppi_atleti_2026-11-16.sql`, `docs/memoria/atleti.md`).
   ✅ **Tredicesima eccezione** (16/11/2026, sì esplicito in sessione, «Sì, prepara la migrazione»;
   ✅ **applicata a mano dal committente il 16/11/2026**, «Success», verifica senza errori): una policy di `team_membri` —
   il coach toglie anche chi è `dentro` (`supabase/schema/team_togli_2026-11-16.sql`,
   `docs/memoria/scheda-atleta.md`, «9-team-e-gruppi»).
   ✅ **Quattordicesima eccezione** (19/11/2026, ✅ **applicata a mano dal committente il 19/11/2026**, cron job 6): il
   **cestino dei workout** — tabella `cestino_workout`, trigger `before delete` su `workouts`, RPC
   `cestino_voci` e `ripristina_workout`, cron `svuota-cestino-workout`; additiva
   (`supabase/schema/cestino_workout_2026-11-19.sql`, `docs/memoria/cestino.md`).
   ✅ **Quindicesima eccezione** (19/11/2026, sì esplicito in sessione, «Sì, prepara la modifica»;
   ✅ **applicata a mano dal committente il 19/11/2026**, verifica con 13 casi passata): gli admin vedono e ripristinano il cestino di **tutti** i coach
   (ridefinisce la funzione `cestino_mio`, nessuna tabella; `supabase/schema/cestino_admin_2026-11-19.sql`,
   `docs/memoria/cestino.md`). Anche `demo@fleofit.it`, rischio accettato (finché era admin: coach dal 10/12/2026).
   ⏳ **Sedicesima eccezione** (03/12/2026, sì esplicito in sessione, «Sì, approvo tutto»; **da scrivere e
   applicare a mano**): **Apple Watch** — tabelle `apple_attivita` e `apple_giornate`, riga
   `apple_watch` di `funzioni_app`, e le due funzioni del cestino (`cestino_copia`,
   `ripristina_workout`) ridefinite per copiare anche `apple_attivita`. ⚠️ **Non solo additiva**
   (`docs/superpowers/specs/2026-12-03-apple-watch-design.md`).
   ⏳ **Diciassettesima eccezione** (05/12/2026, sì esplicito in sessione, «Sì, applico»; ✅ **applicata a mano
   dal committente il 05/12/2026**, con `centro_correzione_2026-12-05.sql`; `tools/verifica-centro.sql` passata): il **Centro** — sei tabelle `centri`/`centro_*`, colonne `athlete_workouts.lezione_id` e
   `workouts.centro_id`, cron `centro-lezioni`; ⚠️ **non solo additiva** (ridefinisce `vedo_workout` e le
   policy di modifica di `workouts`) (`supabase/schema/centro_2026-12-05.sql`, `docs/memoria/centro.md`).
   ✅ **Diciottesima eccezione** (05/12/2026, sì esplicito in sessione, «Sì, applico centro_coach»; ✅ **applicata a
   mano dal committente il 05/12/2026**, `tools/verifica-centro.sql` passata): la funzione `centro_coach` (i coach del centro col nome, l'email solo al titolare),
   additiva, nessuna tabella (`supabase/schema/centro_coach_2026-12-05.sql`, `docs/memoria/centro.md`).
   ✅ **Diciannovesima eccezione** (05/12/2026, sì esplicito in sessione, «Sì, la applico»; ✅ **applicata a mano dal
   committente il 05/12/2026**, letture REST di nuovo senza errore): la correzione urgente `centro_fk_2026-12-05.sql` — toglie la chiave esterna di `workout_lezione`
   (PGRST201 in produzione) e la sostituisce con un trigger; nessuna tabella né policy (`docs/memoria/centro.md`).
   ✅ **Ventesima eccezione** (09/12/2026, richiesta in sessione, «voglio farlo anche con demo@fleofit.it»; ✅ **applicata
   a mano dal committente il 09/12/2026**): `centro_crea` non esclude più `demo@fleofit.it` — anche il demo crea i centri, rischio accettato
   (dal 10/12/2026 il demo è un coach, e `centro_crea` vuole un admin: non li crea più).
   Solo la funzione, nessuna tabella (`supabase/schema/centro_demo_2026-12-09.sql`, `docs/memoria/centro.md`).
   ✅ **Ventunesima eccezione** (09/12/2026, sì esplicito in sessione; ✅ **applicata**, trovata in produzione il 18/12/2026, con `registrazione_aperta` già a `tutti`): la **registrazione
   aperta** (atleta, coach o centro si iscrivono da soli). ⚠️ **Non solo additiva**: colonna `staff.abilitato_il`,
   funzioni nuove (`iscrivimi_staff`, `collega_coach`, `codice_invito_coach`, `abilita_coach`, `atleta_libero`…), e riscrive
   le policy di `athletes`, `pdf_coach`, `scarpe_catalogo`, `storage.objects` e `funzioni_app` (lettura
   anonima della riga `registrazione_aperta`), e ridefinisce `elenco_staff` e `centro_crea`
   (`supabase/schema/registrazione_aperta_2026-12-09.sql`, `…_indietro.sql`, `tools/verifica-registrazione.sql`,
   `docs/memoria/accesso.md`). 👁️ Dal 10/12/2026 (decisione del committente, «l'admin può vedere sempre tutto»)
   **non** tocca più `mio_atleta`, `vedo_workout` né `messaggi_coach`: gli admin vedono anche gli atleti liberi;
   `niente_ripiego_admin` (con `atleta_libero`) serve solo a non mandare agli admin le notifiche di chi non ha un coach
   e non è «degli admin»: libero, staff non admin, membro di un centro di un titolare non admin (10/12/2026).
   🔴 Prima di accendere `registrazione_aperta` va eseguito `tools/admin-pushfit.sql` (demo → coach): `accesso.md`.
   ⏳ **Ventiduesima eccezione** (11/12/2026, sì esplicito in sessione, «Sì, preparali»; ⏳ **scritta, da applicare a mano**):
   la funzione `centro_presenza` — lo staff del box segna chi è presente (da 30 minuti prima dell'inizio) e il suo workout
   risulta fatto. Additiva, solo la funzione (`supabase/schema/centro_presenza_2026-12-11.sql`, `docs/memoria/centro.md`).
   ✅ **Ventitreesima eccezione** (11/12/2026; ✅ **applicata a mano dal committente l'11/12/2026**, ✅ `tools/verifica-centro.sql` passata l'11/12/2026, casi 25–32 compresi): l'**orario guidato**
   del centro — colonne `centro_classi.singola`, `centro_lezioni.chiusura_id` (senza chiave esterna), `centri.avvio_guidato_fatto`,
   tabella `centro_chiusure` con i suoi trigger, funzioni `centro_lezione_singola` e `centro_avvio_fatto`, `centro_lezioni` e
   `centro_chiusure` nel tempo reale. ⚠️ **Non solo additiva**: ridefinisce il vincolo dei `giorni` e `centro_genera_lezioni`
   (`supabase/schema/centro_orario_2026-12-11.sql`, `…_indietro.sql`, `tools/verifica-centro.sql` casi 25–32, `docs/memoria/centro.md`).
   ✅ **Ventiquattresima eccezione** (14/12/2026; ✅ **applicata a mano dal committente il 14/12/2026**, Edge Function pubblicate lo stesso giorno): la
   **PUSHFIT CHALLENGE** — tabelle `challenge`, `challenge_persone`, `challenge_risultati`, le RPC `challenge_inizia`,
   `challenge_salva`, `challenge_classifica`, `challenge_mia_scelta`, la funzione `challenge_accesa` e la riga `challenge` di
   `funzioni_app` (spenta). Additiva (`supabase/schema/challenge_2026-12-14.sql`, `…_indietro.sql`, `tools/verifica-challenge.sql`,
   `docs/memoria/challenge.md`, che ha i passi del committente).
   ✅ **Venticinquesima eccezione** (14/12/2026, sì esplicito in sessione; ✅ **applicata a mano dal committente il 14/12/2026**, `tools/verifica-challenge.sql` passata, casi 17–30 compresi): la **prova condotta per un ospite** della
   challenge — colonne `challenge_persone.conduce`, `challenge_risultati.workout_id` (senza chiave esterna) e `condotto_da`, `fonte` anche `'condotta'`,
   le RPC `challenge_conduce`, `challenge_inizia_per`, `challenge_salva_per`, `challenge_collega`, e `challenge_inizia` ridefinita (For Time a time cap 30:00, titolo
   «PUSHFIT CHALLENGE», con un `UPDATE` dei workout esistenti). ⚠️ **Non solo additiva** (`supabase/schema/challenge_ospiti_2026-12-14.sql`, `…_indietro.sql`,
   `tools/verifica-challenge.sql`, `docs/memoria/challenge.md`, che ha i passi del committente; dopo averla applicata si ripubblica `send-reminders`).
   ✅ **Ventiseiesima eccezione** (14/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 14/12/2026**, `tools/verifica-challenge.sql` passata, casi 31–33 compresi): eliminare i
   **tempi di prova** della challenge fatti con un account admin — le funzioni `challenge_eliminabili` e `challenge_elimina` (più `challenge_utente_admin`
   d'appoggio), che tolgono il tempo e il workout della sua prova. Additiva, solo funzioni (`supabase/schema/challenge_elimina_2026-12-14.sql`,
   `…_indietro.sql`, `tools/verifica-challenge.sql` casi 31–33, `docs/memoria/challenge.md`).
   ✅ **Ventisettesima eccezione** (15/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 15/12/2026**, `conduce` a zero, `tools/verifica-challenge.sql` passata fino al caso 34): le prove
   per un ospite della challenge le fa partire **solo un admin** (meno `demo@fleofit.it`) — ridefinisce `challenge_conduce`, che non legge
   più `challenge_persone.conduce`, e spegne `conduce` a tutti. Nessuna tabella, colonna né policy (`supabase/schema/challenge_solo_admin_2026-12-15.sql`,
   `…_indietro.sql`, `tools/verifica-challenge.sql` casi 19, 22, 25, 30 riscritti e caso 34, `docs/memoria/challenge.md`).
   ✅ **Ventottesima eccezione** (15/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 15/12/2026**, `tools/verifica-challenge.sql` passata fino al caso 36): la funzione
   `challenge_parziali_primo` — tempo e parziali del primo in classifica, per il **fucsia** delle stazioni più veloci del primo. Additiva,
   solo la funzione (`supabase/schema/challenge_primo_2026-12-15.sql`, `…_indietro.sql`, `tools/verifica-challenge.sql` caso 35,
   `docs/memoria/challenge.md`).
   ✅ **Ventinovesima eccezione** (15/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 15/12/2026**): il
   **tempo vero sul workout** della challenge — funzione e trigger `challenge_tempo_sul_workout` su `challenge_risultati`, che scrive il
   tempo in `sections.blocks[0].fatto_ms`, più l'aggiornamento delle prove fatte. Additiva (`supabase/schema/challenge_tempo_2026-12-15.sql`,
   `…_indietro.sql`, `tools/verifica-challenge.sql` caso 36, `docs/memoria/challenge.md`).
   ✅ **Trentesima eccezione** (15/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 15/12/2026**, `tools/verifica-challenge.sql` passata fino al caso 37): il
   **nome in classifica scelto dall'admin** — colonna `challenge_persone.nome_classifica`, `challenge_collega` non cancella più il nome
   scritto al volo e lo copia lì, `challenge_classifica` lo mostra prima di nome e cognome o iniziali. ⚠️ **Non solo additiva**
   (`supabase/schema/challenge_nome_2026-12-15.sql`, `…_indietro.sql`, `tools/verifica-challenge.sql` casi 26 e 28 riscritti e caso 37,
   `docs/memoria/challenge.md`).
   ✅ **Trentunesima eccezione** (16/12/2026, sì esplicito in sessione, «Nel database» e «Sì, approvo»; ✅ **applicata a mano dal committente il 18/12/2026**, la REST la legge; ✅ `tools/verifica-regole.sql` passata il 18/12/2026): la tabella
   `regole_coach` — le soglie del report decise dal coach, una riga per coach, policy unica come `modelli_blocco`. Additiva
   (`supabase/schema/regole_coach_2026-12-16.sql`, `…_indietro.sql`, `docs/memoria/report.md`, «9-regole-e-periodo»). Senza la tabella l'app usa i valori iniziali.
   ✅ **Trentaduesima eccezione** (16/12/2026, sì esplicito in sessione; ✅ **c'è nel database** al controllo del 18/12/2026: tabella, RLS, policy, indice, interruttore su `admin`; ✅ `tools/verifica-scheletri.sql` passata il 18/12/2026; unita ad `app` il 18/12/2026): la tabella
   `scheletri` (le settimane tipo del coach, sette giorni in jsonb) e la riga `scheletri` di `funzioni_app` (parte su `admin`). Additiva
   (`supabase/schema/scheletri_2026-12-16.sql`, `…_indietro.sql`, `tools/verifica-scheletri.sql`, `docs/memoria/scheletri.md`).
   ✅ **Trentatreesima eccezione** (20/12/2026, sì esplicito in sessione, «Sì, registrala»; ✅ **applicata a mano dal committente il 20/12/2026**, riverifica con la sola chiave anon passata il 20/12/2026): chiude il
   «🟡 buco» di `tv_sessions` — toglie la policy unica `for all to public using(true)` e la divide per comando, togliendo
   all'anon la colonna `athlete_id` (grant per colonna) e la possibilità di piazzare o dirottare un cast (`workout_id`/`athlete_id`
   solo da autenticato); la TV senza login prenota, legge `workout_id`, rinfresca e cancella la propria riga come prima.
   ⚠️ **Non additiva** (riscrive le policy di `tv_sessions`). Limite residuo: l'anon può ancora elencare i codici e cancellare righe
   altrui (disturbo, non furto) — per chiuderlo servono due funzioni `security definer` + modifica a `TVDashboard.jsx`, descritta
   in fondo al file (`supabase/schema/tv_sessions_2026-12-19.sql`, `…_indietro.sql`).
   ⏳ **Trentaquattresima eccezione** (20/12/2026, sì esplicito in sessione al controllo privacy, «Sì, procedi»; ⏳ **scritta, da applicare a mano**
   DOPO l'app che la usa): i **token push** li legge solo chi li possiede — toglie «Enable all operations for authenticated users» e
   «Admins can view all subscriptions» da `push_subscriptions`, aggiunge la RPC `push_registra` (l'app la usa con il ripiego sull'upsert,
   `registraTokenPush` di `src/lib/pushToken.js`). ⚠️ **Non additiva** (`supabase/schema/push_privato_2026-12-20.sql`, `…_indietro.sql`,
   `tools/verifica-push-tv.sql`, `docs/memoria/database.md`).
   ✅ **Trentacinquesima eccezione** (20/12/2026, stesso sì; ✅ **applicata a mano dal committente il 20/12/2026** dopo `app:main`, `tools/verifica-push-tv.sql` parte TV passata, TV provata dal telefono): la **TV senza accesso
   diretto** — tabella `tv_segreti`, RPC `tv_apri`/`tv_stato`/`tv_chiudi` (TV, col segreto) e `tv_collega`/`tv_scollega` (telefono), trigger
   `tv_sessions_controllo`, via le policy «anon» del 19/12 e «workouts lettura TV». ⚠️ **Non additiva**, tempo 1 di 2: il tempo 2
   (`tv_privata_tempo2_2026-12-20.sql`) toglie l'accesso diretto con l'account, quando le app fino alla 1.2.9 non sono più in giro, e vuole un
   altro sì (`supabase/schema/tv_privata_2026-12-20.sql`, `…_indietro.sql`, `src/lib/sessioneTV.js`, `docs/memoria/scheda-workout.md`, «9-tv-privata»).
   ✅ **Trentaseiesima eccezione** (20/12/2026, sì esplicito in sessione al controllo privacy, «Sì, preparala»; ✅ **applicata a mano dal committente il 20/12/2026**,
   `tools/verifica-privacy-funzioni.sql` passata): tre funzioni mandano meno — `team_scheda` dà `invitato_il`/`risposto_il` solo al coach, `challenge_classifica` risponde
   vuota a challenge spenta (non agli admin) e per chi non è admin la `chiave` è un md5 con sale (tabella nuova `challenge_sale`, nessuno la legge),
   `cestino_voci` manda delle note solo `[RPE: n/10]`; le funzioni dei team non si chiamano senza account. ⚠️ **Non additiva** (ridefinisce tre
   funzioni; `supabase/schema/privacy_funzioni_2026-12-20.sql`, `…_indietro.sql`, `tools/verifica-privacy-funzioni.sql`, `docs/memoria/team.md`,
   `challenge.md`, `cestino.md`).
   ⏳ **Trentasettesima eccezione** (21/12/2026, sì esplicito in sessione, «Sì, approvo»; ⏳ **scritta, da applicare a mano**): la tabella
   `soglie_atleta` — FC massima, FC e passo di soglia scritti dal coach per l'analisi della corsa nel Report, una riga per atleta, più il trigger
   che firma chi e quando. Additiva (`supabase/schema/soglie_atleta_2026-12-21.sql`, `…_indietro.sql`, `tools/verifica-soglie.sql`,
   `docs/memoria/analisi-corsa.md`, che ha i passi del committente). Senza la tabella l'app usa le stime.
   ✅ **Trentottesima eccezione** (22/12/2026, sì esplicito in sessione, «Sì, procedi»; ✅ **applicata a mano dal committente il 22/12/2026**, la REST legge le colonne): due colonne su
   `pdf_coach`, `contatti` e `glossario`, per il PDF personalizzato dal coach. Additiva, nessuna policy (`supabase/schema/pdf_coach_campi_2026-12-22.sql`,
   `…_indietro.sql`, `docs/memoria/scheda-workout.md`). Senza le colonne l'app nasconde i due campi.
   ✅ **Trentanovesima eccezione** (22/12/2026, sì esplicito in sessione, «Anche il testo»; ✅ **applicata a mano dal committente il 22/12/2026**, la REST legge la colonna): la colonna
   `pdf_coach.glossario_testo` (≤1500, null = le spiegazioni di sempre), il glossario del PDF scritto dal coach. Additiva, nessuna policy
   (`supabase/schema/pdf_coach_glossario_2026-12-22.sql`, `…_indietro.sql`, `docs/memoria/scheda-workout.md`). Senza la colonna resta il solo
   interruttore nella base; nel singolo workout il testo si cambia lo stesso (`sections.pdf`).
   ✅ **Quarantesima eccezione** (24/12/2026, sì esplicito in sessione, «Sì, preparala»; ✅ **applicata a mano dal committente il 24/12/2026**, `tools/verifica-liberi.sql` passata): l'atleta
   **corregge i suoi allenamenti liberi** — una policy UPDATE in più su `workouts`, «workouts modifica liberi propri» (creati da lui, autonomi, non di un
   centro; comprese le sue gare). Additiva (`supabase/schema/workouts_liberi_atleta_2026-12-24.sql`, `…_indietro.sql`, `tools/verifica-liberi.sql`,
   `docs/memoria/home-atleta.md`). Senza, titolo e durata non cambiano e l'app lo dice.
1. 🏷️ **Dal 17/11/2026 l'app si chiama PUSHFIT** (prima FLEOFIT; dominio comprato `pushfit.it`,
   da collegare più avanti). Il nome si scrive **solo** con `NOME_APP` di `src/lib/marchio.js`, il logo
   è l'immagine di `src/assets/marchio/` e si mostra **solo** con `<Logo altezza={…} />`
   (`components/Logo.jsx`): `marchio.test.js` fallisce se «FLEOFIT» o una chiave `fleofit_` tornano.
   Restano `fleofit` **apposta**: il bundle id `it.federicoleo.fleofit` (cambiarlo = app nuova sugli
   Store), il dominio `fleofit.vercel.app`, `demo@fleofit.it`. Le chiavi del dispositivo sono `pushfit_*`
   e quelle vecchie le trasloca `src/lib/chiaviLocali.js`, PRIMO import di `main.jsx`. Lo schema
   `fleofit://` passa a `pushfit://` in tre tempi (`src/lib/schema.js`): oggi l'app li riconosce
   tutti e due ma scrive ancora `fleofit://`. Piano: `docs/superpowers/plans/2026-11-17-rinomina-pushfit.md`.
2. **La grafica attuale è la baseline, non un vincolo eterno.** Modifiche di layout/UI sono attese
   e benvenute.
3. **I COLORI SONO CORRETTI E VANNO MANTENUTI COME DEFAULT.** Non proporre palette alternative se
   non esplicitamente richiesto. La palette è definita al §6.
4. Lingua dell'interfaccia e dei commenti: **italiano**. Nomi di variabili/funzioni: inglese misto
   a italiano (convenzione già esistente, mantenerla coerente per file).
5. ⚠️ **I numeri di riga scadono in fretta, i nomi no.** Quando citi un punto del codice —
   qui, in un commit o parlando con il committente — nomina la funzione o la costante, non la
   riga. Il 25/08/2026 tutti e cinque i riferimenti `file:riga` presenti in questo documento
   puntavano a righe scorrelate.
5-bis. 🤖 **OGNI CATEGORIA DI WORKOUT HA «GENERA CON IA»** (regola del committente, 12/10/2026):
   Hyrox, Corsa, Custom **e tutte quelle che verranno**. Chi aggiunge una categoria in
   `CATEGORIE` di `CreateWorkout.jsx` le dà anche la generazione con IA, nello stesso lavoro:
   `src/lib/iaCategorie.js`, `CATEGORIE_IA` in `supabase/functions/ai-workout/regole.ts`,
   `contenutoIA` nel builder (`docs/memoria/crea-workout.md`, 9-ai-categorie). Un test
   (`iaCategorie.test.js`) fallisce finché manca.
5-ter. 🔁 **TUTTO CIÒ CHE SI METTE IN UN WORKOUT SI CAMBIA DA DENTRO** (regola del committente,
   14/10/2026): esercizi, tipo di blocco, tipo di fase, fase Gym — in **ogni** categoria, anche
   in quelle che verranno. Mai «elimina, rifai e trascina al suo posto»: si apre la cosa e si
   cambia, tenendo posizione e numeri finché hanno senso. Serve soprattutto dopo «Genera con
   IA». Oggi: «Cambia esercizio» (Hyrox e Gym), «Cambia tipo di blocco» (`cambiaTipoBlocco.js`),
   tipo di fase della corsa, «Fase» Gym (`spostaInFase`) — `docs/memoria/crea-workout.md`.
5-quater. 📐 **OGNI CATEGORIA CON BLOCCHI HA I MODELLI, Blocchi E Allenamenti tipo** (decisione del committente, 16/10/2026; Allenamenti tipo 16/12/2026):
   Hyrox, Corsa, Gym **e quelle che verranno** (Custom no: non ha blocchi). Chi aggiunge una
   categoria con blocchi la mette in `CATEGORIE_MODELLI` di `src/lib/modelliBlocco.js` e le dà
   «Salva come modello», «I miei modelli» nel foglio di aggiunta e la modalità modello del
   builder, **più «Salva come allenamento tipo», «Allenamenti tipo» nel foglio di aggiunta e
   `?da_tipo=`** (`src/lib/allenamentiTipo.js`), nello stesso lavoro. Un test (`modelliBlocco.test.js`) fallisce finché manca.
   ⚠️ Servirebbe anche cambiare il `check` della colonna `categoria`: una migrazione, quindi un sì.
6. Prima di modificare un file grande (`WorkoutDetail.jsx` 2.938 righe, `AthleteDetail.jsx` 2.553,
   `CreateWorkout.jsx` 2.348, `Home.jsx` 2.010 — contate il 26/08/2026) leggere le sezioni
   rilevanti: c'è molta logica duplicata tra i file (vedi `docs/memoria/qualita-e-test.md`, §9 Debito tecnico).
   > I primi tre si sono alleggeriti fra il 25 e il 26/08 estraendo la logica pura in
   > `src/lib/` (`offlineQueue`, `timerSequence`, `statistiche`, `badge`): è la direzione,
   > non un'eccezione. `CreateWorkout` invece è **cresciuto**, per i `useCallback` che la
   > memoizzazione richiede (§9-quinquies).

---

## 1. Cos'è il progetto

**PUSHFIT** (fino al 17/11/2026 FLEOFIT) è l'app di coaching personale di **Federico Leo**, specializzata su **Hyrox** e
**Running**. Serve a seguire gli atleti passo per passo: il coach crea e assegna workout, l'atleta
li esegue con un timer guidato, li segna come completati con RPE e note, e il coach vede tutto in
tempo reale.

- **Repo**: `https://github.com/coaching-fleo/fleofit`
- **Cartella locale**: `C:\Users\FEDE\Desktop\FLEOFIT` (Windows, Android) — ⚠️ mai su un
  disco di rete: fino all'08/10/2026 stava su `Z:`, e lì la suite di test non partiva
  (worker in timeout dopo 10 minuti; in locale gira in poco più di un minuto) —
  sul Mac la copia per Xcode
- **App bundle iOS**: `it.federicoleo.fleofit` (resta, §0 punto 1) — display name `PUSHFIT` (dal 17/11/2026)
- **Deploy web**: Vercel, **`https://pushfit.it`** (dal 18/11/2026; `www.pushfit.it` rimanda lì).
  `https://fleofit.vercel.app` resta acceso come alias **senza rimando** finché le app vecchie
  (universal link) sono in giro. SPA rewrite in `vercel.json`
- **Deep link scheme**: `fleofit://`, e dalla 1.2.5 anche `pushfit://` in lettura (OAuth callback,
  reset password, Garmin); il passaggio in tre tempi è in `src/lib/schema.js`

---

## 1.1 I branch — DOVE SI FA PUSH

> ✅ **Passaggio fatto il 13/10/2026** (commit `4a9fc61`, «Il sito prende il codice
> dell'app»): `main` ha preso il codice di `app` con un merge `-s ours` più un
> fast-forward. Il sito di prima è salvato nel tag **`web-legacy-2026-10`** (`d7d53cd`).

| Branch | Cos'è | Push |
|---|---|---|
| **`app`** | **Il branch di lavoro**: l'unico codice, per web, iOS e Android | `git push origin app` — salvataggio. Vercel ne fa una **preview** protetta, non tocca il sito |
| **`main`** (default su GitHub) | **Ciò che è pubblicato sul web**: Vercel lo pubblica su `https://pushfit.it` a ogni push | `git push origin app:main` — **pubblica il sito per tutti**. Solo su richiesta esplicita del committente |
| ~~`ios-version`~~ · ~~`android-version`~~ | storia, non ci si lavora più. ⚠️ `ios-version` **non va cancellato**: GitHub Pages lo pubblica, privacy policy compresa | — |

- 🔴 **Mai commit diretti su `main`**: `main` si muove solo in avanti, portato a `app`. Se un
  giorno `git push origin app:main` venisse rifiutato (non fast-forward), qualcuno ha scritto
  su `main`: fermarsi e guardare, **mai** forzare.
- La fascia «Salva e pubblica» pubblica il branch corrente, cioè `app`: **non** è un rilascio
  del sito.
- Le app native arrivano agli Store da Xcode e da Gradle, non da un push.
- `main` resta il **branch di default** su GitHub di proposito: lì girano i cron (il backup
  notturno `db-backup.yml`), Vercel ha `main` come *Production Branch*. Un workflow
  cambiato su `app` diventa attivo solo dopo il prossimo `app:main`.
- 🔴 **Database ed Edge Function sono condivisi** da web, iOS e Android, senza staging.
- Tornare indietro: *Instant Rollback* su Vercel (immediato). Solo se serve davvero,
  `git push --force-with-lease origin web-legacy-2026-10:main`.
- `git fetch` prima di qualunque affermazione sui branch.

La storia della divergenza fino al 13/10/2026 è in `docs/memoria/branch.md`.

---

## A. ANDROID — leggere prima di toccare qualcosa di nativo

- **Costruire**: `npm run android` (build + `npx cap sync android`), poi
  `cd android && ./gradlew installDebug`. 🔴 `npm run build` **non basta**: Gradle
  impacchetta la copia in `android/app/src/main/assets/public`, e senza sync l'app
  installata ha il codice della volta prima. JDK e variabili: `docs/memoria/android.md` §A.1.
- **Le differenze fra piattaforme stanno nel codice**, dietro `Capacitor.getPlatform()`,
  mai in due copie dello stesso file.
- 🔴 **Un plugin che su una piattaforma non c'è va chiamato con un `.catch`**, o si porta via
  il codice che lo segue (è successo con `Keyboard.setAccessoryBarVisible`).
- **Tasto indietro di sistema**: `src/lib/indietroAndroid.js`. Una modale nuova si chiude
  col tasto indietro **solo** se ha una X con `aria-label="Chiudi"` o un bottone che dice
  esattamente «Annulla», «Chiudi», «Indietro» o «No».
- **Galleria**: sempre `salvaInGalleria` di `src/lib/galleria.js`, mai `Media.savePhoto`.
- **Permessi** (microfono, notifiche, deep link `fleofit://`) stanno in
  `android/app/src/main/AndroidManifest.xml`.
- **Icone e splash**: `python tools/icone-android.py`, **mai** `npx capacitor-assets generate`.
- ⚠️ Una correzione al codice condiviso che tocca anche iOS va **riprovata sul simulatore**.

Come si verifica senza telefono (vibrazione, microfono, console, tasto indietro) e le dieci
differenze da iOS una per una: `docs/memoria/android.md`.

---

## 1.2 Ruoli
| Ruolo | Come si ottiene | Cosa vede |
|---|---|---|
| `admin` | riga `ruolo='admin'` nella tabella **`staff`** (dal 16/10/2026; `ADMIN_EMAILS` in `src/lib/ruoli.js` resta solo come riserva se la tabella non risponde) | Tutto, di tutti i coach: in più gestione coach, Backup/Ripristino, codici invito di tutti |
| `coach` | riga `ruolo='coach'` in `staff`: la aggiunge un admin, oppure — con l'interruttore `registrazione_aperta` — ci si iscrive da soli (`iscrivimi_staff`), **senza IA** finché un admin non accende «IA abilitata» (`staff.abilitato_il`). Gli atleti suoi stanno in **`coach_atleti`** (dal codice invito che hanno usato, o assegnati da un admin) | Solo i suoi atleti, i suoi workout, i suoi codici; «Messaggio a tutti» solo ai suoi. Lo impone la RLS, non l'interfaccia |
| `athlete` | con `registrazione_aperta` acceso ci si iscrive da soli, senza codice, e si resta «liberi» (nessun coach: Home dedicata) finché non ci si collega a un coach con il suo codice (`collega_coach`); con l'interruttore spento serve un codice invito valido | Home personale, calendario, profilo, archivio; la bacheca del suo coach e i messaggi `tutti` degli admin (anche l'atleta «libero», dal 10/12/2026). Gli admin vedono anche l'atleta libero, ma le sue notifiche non arrivano a loro |

- Admin **e coach** (dal 09/12/2026) possono **simulare l'atleta**: `localStorage.adminRoleOverride = 'athlete'` (toggle «Anteprima come atleta» in Settings, `src/lib/anteprimaAtleta.js`). Il coach vede i soli dati suoi: li limita la RLS, non l'interruttore. Solo `admin@pushfit.it` ha al suo posto la riga «Vista» (Coach · Atleta · Centro, `src/lib/vistaAdmin.js`): «Centro» apre il centro demo «PUSHFIT Demo Box», che `tools/centro-demo.sql` riempie di atleti test (`[TEST]` in nota, fuori dalle rubriche: `atleti.md`, `centro.md`).
- L'account `coaching@federicoleo.it` ha ID `0118e43f-8791-4fd6-8032-bee028334c99` ed è **nascosto**
  dalla lista atleti (filtro hardcodato in `Athletes.jsx` e `WorkoutDetail.jsx`).
- **Registrazione**: con l'interruttore `registrazione_aperta` (`funzioni_app`) a `tutti` chi non ha
  profilo sceglie Atleta, Coach o Centro e si iscrive da solo (`docs/memoria/accesso.md`, «Registrazione
  aperta»). Con l'interruttore spento (o riga assente, o rete giù) la registrazione è **chiusa** come prima:
  senza `invitation_code` valido il `ProtectedRoute` fa signOut e rimanda a `/login?error=unauthorized`.

---

## 2. Stack tecnologico

| Livello | Tecnologia |
|---|---|
| Frontend | React **19**, Vite **8**, React Router **7** (`BrowserRouter`) |
| Styling | **Tailwind CSS 4** via `@tailwindcss/vite` (niente `tailwind.config.js`: i token stanno in `@theme` dentro `src/index.css`) |
| Icone | `lucide-react` |
| Date | `date-fns` + locale `it` |
| Backend | **Supabase** (Postgres + Auth + Storage + Realtime + Edge Functions) |
| Mobile | **Capacitor 8.5.2** → target **iOS** (`ios/App`) **e Android** (`android/`, Gradle, `minSdk 24`/`targetSdk 36`, §A). ⚠️ Ciclo di vita a **UIScene** dal 21/09/2026 (§9-sextricies) |
| Export | `jspdf` (PDF scheda), `html-to-image` (`toPng`/`toBlob`) per la story Instagram |
| Superficie IA | `thinking-orbs` — l'orb dell'attesa (§9-untricies) · `border-beam` — il fascio su card e foglio (§9-duetricies). ⚠️ Entrambe MIT e senza dipendenze, ed **entrambe si importano solo da `CreateWorkout.jsx`**: mai da un file condiviso |
| Push | FCM (iOS nativo, via `@capacitor-community/fcm` + Firebase Admin lato Edge Function) + Web Push VAPID (browser) |
| IA | Google **Gemini 2.5 Flash** (generazione workout + trascrizione audio) · **Groq** (`openai/gpt-oss-120b`): riserva di `ai-workout`, prima scelta di `ricerca-coach`, **unica** IA di `estrai-note` (le note degli atleti non vanno a Gemini gratuito, che può usarle) |

### Plugin Capacitor in uso
`@capacitor/app`, `browser`, `filesystem`, `haptics`, `keyboard`, `network`,
`push-notifications`, `screen-orientation`, `share`, `status-bar`,
`keep-awake` (TV), `media` (salva in galleria),
`apple-sign-in` (Sign in with Apple, §9-sexvicies),
`fcm`, `@capawesome/capacitor-badge` (badge icona),
`@independo/capacitor-voice-recorder` (note vocali **e** dettatura IA — una sola libreria audio
dal 23/09/2026, §9 punto 4).

### Comandi
```bash
npm run dev      # vite --host (porta 5173, host 0.0.0.0)
npm run build    # vite build (tsc tolto il 07/12/2026: 801 file JS, nessun controllo, un minuto perso)
                 #   + la seconda build di /tv-vecchia, la TV per le Smart TV vecchie (11/12/2026)
npm run lint     # eslint .
npm test         # vitest run
npm run demo     # AMBIENTE DI PROVA: l'app su dati finti in memoria (§9-quinvicies)
npm run demo:atleta  # lo stesso, ma la sessione È un atleta finto — l'unico modo di
                 #   vedere il LATO ATLETA con dei dati dentro (§9-quinvicies).
                 #   DEMO_ATLETA=at-sofia npm run demo:atleta per cambiarlo
npm run ios      # build + cap sync — USARE QUESTO prima di compilare da Xcode
npm run android  # build + cap sync android — prima di ogni installazione Android (§A.1)
npx cap sync ios # solo la sincronizzazione, se il build è già fatto
```

> 🔴 **`npm run build` NON basta per vedere una modifica in Xcode.**
> Xcode compila `ios/App/App/public`, che è una **copia** del bundle depositata da
> `npx cap sync ios`. Senza sync, Xcode costruisce con il codice della sincronizzazione
> precedente e la modifica sembra non aver funzionato.
> Successo il 26/08/2026: la copia in Xcode era ferma al giorno prima, e una funzione
> appena rimossa continuava a comparire nell'app. Non è un passo solo pre-archive:
> serve **a ogni** compilazione da Xcode. Per questo esiste `npm run ios`.
>
> ⚠️ Il build stampa anche il peso dei chunk: `CreateWorkout` sta a **178 KB**
> (erano 76 fino al 15/09: **+15** di `thinking-orbs`, che porta tutti e nove i
> modi anche usandone due — §9-untricies — **+64** di `border-beam`,
> §9-duetricies, e **+22** del righello il 07/10, §9-sexquadragies).
> (Dal 26/10 è a **190 KB**: +3 dei Modelli di blocco.)
> `CreaWorkoutUI` deve restare intorno ai **12 KB** (18 fino al 26/10, quando Vite ha
> messo `previsione` in un chunk suo; 24 fino al 07/10, quando ne
> sono usciti Stepper e ruota del passo): è un chunk
> **condiviso con `WorkoutDetail`**, e una libreria di effetti importata lì
> dentro la fa scaricare a ogni apertura di una scheda. E `WorkoutDetail` deve
> restare intorno ai **79 KB** (dal 28/10/2026 è a **89 KB**: la riga «Sull'orologio» ne pesa circa 1, il resto era già cresciuto prima, non misurato; dal 30/10/2026 è a **107 KB**, misurato dopo il foglio «Collega TV» con il QR, ma la crescita da 89 non è stata misurata passo per passo) — 83 fino al 22/09, quando il chunk del recap si è
> portato via un po' di logica condivisa (erano 68 fino al 01/09, poi 82 con `StoriaUI` + `recapStoria`
> §9-unetvicies, e 84 dal 02/09 con `previsione` + `PrevisioneUI` §9-quatervicies). Se risale sopra i 400, qualcuno ha rimesso `jspdf` o `html-to-image`
> fra gli import in testa (§9-noviesdecies).
>
> ✅ **Dal 07/12/2026 `index` è a 612 KB** (era salito a 650): in Home sono pigri `NuovoEvento`, `VoiceRecorder`, `RpeModal`, `CustomDatePicker` e `risultatoGara`. Il limite generico di Vite è a 900 per `Scarpa3D` (three.js, 886 KB, pigro).
>
> 🔴 **Dall'11/12/2026 si misura l'AVVIO, non `index`**: il plugin `sorvegliaAvvio` di `vite.config.ts` somma `index` e tutti i chunk che importa in modo statico (`tools/pesoAvvio.js`), limite **700 KB**; all'11/12/2026 l'avvio pesa **685,2 KB** (index 630,1 + 15 file). Al **15/12/2026 690,8 KB** (era salito a 701): tolti i dati della demo finiti nel bundle e resi pigri `AvvisoAggiornamento`, `InvitoApp`, `InvitoNotifiche` in `App.jsx`. Il bundler ha spostato React in un file a parte (`index` ≈429 KB): conta il totale. Al **20/12/2026 ≈693 KB** (era arrivato a 699,99, sei byte dal limite, col tutorial del coach): la Home importa `eChallenge` da `segnoChallenge.js` invece che da `challenge.js` (−6,7 KB) e legge «Come stai» con un import pigro di `comeStai.js`. Per vedere cosa pesa: i `modules` dei chunk dell'avvio, ordinati per `renderedLength`.
>
> 🔴 **Dal 15/12/2026 c'è anche `sorveglia-demo`** (`moduliDemo` di `tools/pesoAvvio.js`): in una build vera nessun file `src/demo*.js` o `src/supabaseDemo.js` deve lasciare codice. Una costante costruita con una chiamata a livello di modulo (`new Date()`, `Array.from`, `new BroadcastChannel`) il bundler non la butta: i 50 atleti finti, notifiche e codici di prova e un BroadcastChannel della demo erano nel sito e nell'app. I dati della demo stanno **dentro funzioni**, o con `/* @__PURE__ */`. Perché: il bundler (Rolldown) sposta da solo i moduli condivisi dentro e fuori da `index`. Fra il 07 e l'11/12 la logica dei workout (`stimaWorkout`, `timerSequence`, `esercizi`, 17 KB) è passata da un file a parte, caricato comunque all'avvio, a dentro `index`: `index` 612 → 630 KB, avvio vero +2 KB. I pesi di `index` qui sotto sono la storia; per confrontare oggi si guarda l'avvio.
>
> ⚠️ Dal 03/11/2026, dopo il banner delle scarpe, `index` è ≈**616,77 KB** (misura finale, `docs/memoria/scarpe.md`).
>
> ⚠️ E `index` deve restare intorno ai **594 KB** (**616,18 KB al 03/11/2026**, scarpe: il locale `it` di date-fns è passato da un chunk già caricato all'avvio a `index`, carico reale all'avvio +0,5 KB misurato, più ~1,2 KB del hook pigro delle scarpe; margine dal `chunkSizeWarningLimit` 620 ora ~4 KB, `docs/memoria/scarpe.md`) (≈598 KB dal 29/10/2026, recupero Garmin; **602,78 KB al 30/10/2026**, già prima del QR della TV, che sta in `WorkoutDetail`/`TVDashboard`): è il chunk d'ingresso, quello
> che gatekeepa il primo fotogramma. Se sale di colpo di qualche decina di KB,
> qualcuno ha importato in modo NON pigro un pezzo montato da più pagine — è
> esattamente quello che il recap avrebbe fatto (§9-quadragies punto 6).
>
> Come si verifica se la copia è vecchia:
> ```bash
> diff -q dist/assets/index-*.js ios/App/App/public/assets/index-*.js
> ```

### Due configurazioni, non una
`vite.config.ts` costruisce l'app · `vitest.config.js` la testa (jsdom,
`src/test/setup.js`, che finge `Capacitor.isNativePlatform() === false` così i test
prendono sempre il ramo web). Tenerle separate evita che il build di produzione carichi jsdom.
> ⚠️ `src/test/setup.js` sostituisce anche `localStorage` con uno in memoria: **jsdom, in
> questa versione di Node, ne espone uno rotto** (`getItem is not a function`, è l'origine del
> warning `--localstorage-file`). Senza quel rimpiazzo nessuna pagina si monta, perché quasi
> tutte leggono localStorage in un effetto. Era il vero ostacolo ai test sulle pagine.
> ⚠️ **Non creare mai un `vite.config.js`**: Vite risolve `.js` prima di `.ts` e
> maschererebbe `vite.config.ts` senza dire niente. È già successo il 25/08/2026.
Per testare su iPhone in dev live: scommentare `server.url` in `capacitor.config.ts` con l'IP locale.

---

## 3. Struttura dei file

> Versione corta. Quella con la nota su ogni file: `docs/memoria/struttura.md`.

```
vite.config.ts · vitest.config.js   # ⚠️ MAI creare un vite.config.js (§9)
src/
├─ main.jsx · index.css             # @theme con i token, animazioni globali
├─ App.jsx                          # routing, AuthContext, ProtectedRoute (route di LAYOUT),
│                                   #   DeeplinkHandler, ⚠️ ADMIN_EMAILS
├─ supabaseClient.js                # ⚠️ con VITE_DEMO usa supabaseDemo.js + demoSemi.js
├─ use*.js                          # hook: useTouchDrag, useTastiera, useBottomSheet,
│                                   #   useIndietro, useNumeroCheSale, useRipresa
├─ lib/                             # logica PURA, coperta da test: statistiche, stimaWorkout,
│                                   #   previsione, rpe, gradimento, pausa, offlineQueue, badge,
│                                   #   aptica, colori, stiliCard, riga*.js, report*, recap*,
│                                   #   codiceWorkout, galleria, indietroAndroid, …
├─ components/                      # *UI.jsx = sola presentazione di una schermata;
│                                   #   CustomModals, Navbar, Apertura, AudioVisualizer, Recap*
├─ pages/                           # Home, Login, Calendar, CreateWorkout, WorkoutDetail,
│                                   #   Athletes, AthleteDetail, WorkoutsArchive, WeeklyReport,
│                                   #   AthleteReport, Settings, TVDashboard
└─ test/                            # setup.js, fintoSupabase.js, montaPagina.jsx
tools/                              # icone-android.py, verifica-ipa.sh, verifica-revisore.sql,
                                    #   prova-estrai-note/ (istruzioni IA su note INVENTATE, prima del deploy)
                                    #   prova-foto/ (la lavagna di prova di «Da un testo scritto»)
ios/ · android/                     # progetti nativi: a mano solo Info.plist, entitlements, i due plugin
                                    #   dell'app (LettoreTesto.swift, LettoreTestoPlugin.java + MainActivity),
                                    #   AndroidManifest.xml, styles.xml
supabase/functions/                 # send-reminders, ai-workout, ricerca-coach, estrai-note,
                                    #   segnalazione, gare-hyrox, risultato-hyrox, _shared/admin.ts + groq.ts
supabase/schema/                    # fotografia delle policy RLS — NON una migrazione
docs/memoria/                       # la storia, un file per argomento (§11)
```

---

## 4. Modello dati (Supabase) — l'essenziale

> Policy RLS, cron, backup, bucket, Edge Function e push in dettaglio:
> `docs/memoria/database.md`. **Leggerlo prima di toccare uno di questi.**

Progetto `riyqtcssllupakjtoehj`: **uno solo**, condiviso da web, iOS e Android, nessuno
staging, **schema congelato** (§0, 0-bis).

| Tabella | Da sapere |
|---|---|
| `athletes` | `id` = `auth.users.id`. Soft delete con `deleted_at` (**bigint in ms**). `notes` è la nota del coach **per** l'atleta (l'atleta la vede, ed è voluto) e porta il marcatore `[PAUSA: yyyy-MM-dd]`: si legge e scrive **solo** con `src/lib/pausa.js` |
| `workouts` | `title` (mai vuoto, con il codice in coda), `date`, `sections` jsonb (§5), `coach_notes` |
| `athlete_workouts` | qui sta lo **stato** (`status`, `completed_date`). `notes` porta `[RPE: n/10]` e `[GRADIMENTO: …]`: solo con `src/lib/rpe.js` e `gradimento.js`. `voice_note_url` si cancella con `#deleted=`. **Nessun `created_at`** |
| `come_stai` | «Come stai oggi»: una riga per atleta per GIORNO, quattro risposte 1–5 tutte con **5 = la cosa buona** (sonno, energia, dolori, stress). Policy come `athlete_workouts` (l'atleta le sue, gli admin tutte). ✅ **applicata il 14/10/2026** (`supabase/schema/come_stai_2026-10-13.sql`), nel backup notturno |
| `messaggi_coach` | «Messaggio a tutti»: la bacheca «Dal coach». Dal 16/10 con `destinatari` (`miei`/`tutti`, `tutti` solo admin): l'atleta legge quelli dei suoi coach e i `tutti` degli admin. Scrive lo staff **senza `demo@fleofit.it`**. `docs/memoria/messaggi.md` |
| `staff` · `coach_atleti` | **Più coach** (16/10/2026, `supabase/schema/multi_coach_2026-10-15.sql`): chi è admin/coach (chiave email) e quale coach segue quale atleta (chiave la coppia). Scrivono solo gli admin e il trigger `athletes_assegna_coach`. Tutte le policy passano da `e_admin()`, `e_staff()`, `mio_atleta()`, `vedo_workout()` |
| `note_estratte` | ✅ **applicata il 09/10/2026**: i dati ricavati dalle note degli atleti (standard `VERSIONE` in `estrai-note/regole.ts`). Policy **solo admin** (`USING` e `WITH CHECK`), l'atleta non la legge. La scrive solo `estrai-note`. `main` non la conosce |
| `modelli_blocco` | ✅ **applicata** (`supabase/schema/modelli_blocco_2026-10-16.sql`): i blocchi (Hyrox), le fasi (Running) e i gruppi (Gym) salvati dal coach per riusarli, nel formato del §5 senza `id` interni. Policy unica: solo il coach proprietario, se è staff — **anche un admin vede solo i suoi**. Nel backup notturno. `main` non la conosce |
| `garmin_collegamenti` · `garmin_attivita` · `garmin_giornate` · `garmin_invii` | ✅ **applicata il 28/10/2026** (`supabase/schema/garmin_2026-10-27.sql`; `docs/memoria/garmin.md`): il collegamento Garmin dell'atleta e i dati dell'orologio. `garmin_collegamenti` porta i token cifrati, **senza policy** e **fuori dal backup**; le altre tre le legge l'atleta o il suo coach. Le scrivono solo le Edge Function. `main` non le conosce |
| `apple_attivita` · `apple_giornate` | ⏳ **scritta il 03/12/2026, da applicare a mano** (`supabase/schema/apple_watch_2026-12-03.sql`; `docs/memoria/apple-watch.md`): gli allenamenti e le giornate letti da Salute (Apple Watch). Le legge l'atleta o il suo coach, le scrive solo la Edge Function `apple-attivita`. Nel backup notturno. Senza le tabelle l'app nasconde tutto; interruttore `apple_watch` |
| `scarpe_catalogo` · `scarpe_atleta` · `scarpe_uso` | ✅ **applicata il 06/11/2026** (`supabase/schema/scarpe_2026-11-02.sql`; `docs/memoria/scarpe.md`): catalogo dei modelli (dal 03/11 con le colonne `livello`, `ammortizzamento`, `stabilita`, `piastra`, `peso_g`, `stack_mm`, `uso`, `vita_km`, `url_ufficiale`, `foto_url` e il bucket `scarpe`, pubblico, 4 policy su `storage.objects`), le scarpe dell'atleta, con quale scarpa è stato fatto un allenamento. I km **non si salvano**, si calcolano. Senza le tabelle l'app nasconde tutto. `main` non le conosce |
| `funzioni_app` | ✅ **applicata il 06/11/2026**, nella stessa migrazione: gli interruttori per accendere una funzione **senza aggiornare l'app** (`nome`, `stato` fra `spenta`/`admin`/`tutti`). La legge chiunque, la scrivono gli admin meno `demo@fleofit.it`. Si legge con `src/lib/funzioniApp.js` (una volta per avvio); riga assente o rete giù = ultima risposta salvata, se no **spenta**. Le Scarpe partono spente (`docs/memoria/scarpe.md`) |
| `team` · `team_membri` · `team_sfide` · `team_risultati` | ✅ **applicata il 09/11/2026** (`supabase/schema/team_2026-11-06.sql`; `docs/memoria/team.md`): i team di atleti con la sfida interna. Stati e reinvito (3 giorni) li impone il trigger; i nomi dei compagni passano **solo** dalla RPC `team_scheda`. Senza le tabelle l'app nasconde tutto; interruttore `team` su **`tutti`** dal 22/12/2026. Nel backup notturno |
| `pdf_coach` | ✅ **c'è nel database** (controllo del 22/12/2026, con le colonne `contatti` ≤100, `glossario` e `glossario_testo` ≤1500, `pdf_coach_campi_2026-12-22.sql` e `pdf_coach_glossario_2026-12-22.sql`) (`supabase/schema/pdf_coach_2026-11-11.sql`; `docs/memoria/scheda-workout.md`): una riga per coach, `nome_firma` (≤60) in testa al PDF della scheda e `note_finali` (≤600) nel riquadro «NOTE AGGIUNTIVE». Il PDF usa la riga di `workouts.creato_da`, se no quella di chi esporta. Legge il coach, lo staff, i suoi atleti e chi ha un suo workout; scrive solo il coach sulla sua riga, mai `demo@fleofit.it`. Si legge e scrive **solo** con `src/lib/templatePdf.js`. Nel backup notturno |
| `gruppi_atleti` | ✅ **c'è nel database** (controllo del 16/11/2026) (`supabase/schema/gruppi_atleti_2026-11-16.sql`; `docs/memoria/atleti.md`): i gruppi del coach (`nome` ≤40, `atleti` uuid[]), solo una scorciatoia del foglio «Assegna Workout». Policy unica come `modelli_blocco`: solo il coach proprietario, anche un admin vede solo i suoi. L'atleta non li vede. Gli id nell'array che il coach non vede più si ignorano (`src/lib/gruppiAtleti.js`). Senza la tabella l'app nasconde tutto. Nel backup notturno |
| `cestino_workout` | ✅ **applicata il 19/11/2026** (con l'admin che vede tutto: `cestino_admin_2026-11-19.sql`) (`supabase/schema/cestino_workout_2026-11-19.sql`; `docs/memoria/cestino.md`): una riga per workout eliminato, con la `copia` jsonb di tutto ciò che aveva attaccato. La scrive SOLO il trigger `cestino_copia` (prima di ogni delete su `workouts`, anche dalle app vecchie); fuori gli allenamenti liberi (autore = un atleta). Il coach vede le sue, gli admin tutte. Nessun delete dal client: la svuota il cron dopo 14 giorni. Si ripristina solo con `ripristina_workout`. Senza la tabella l'app nasconde tutto. Nel backup notturno |
| `scheletri` | ✅ **c'è nel database** (controllo del 18/12/2026, verifica dei permessi passata) (`supabase/schema/scheletri_2026-12-16.sql`; `docs/memoria/scheletri.md`): le settimane tipo del coach (`nome` ≤60, `giorni` jsonb con 7 giorni di sedute senza id). Policy unica: solo il coach proprietario, anche un admin vede solo i suoi. Le copie assegnate non portano colonne nuove: il legame è `workouts.sections.scheletro`. Riga `scheletri` di `funzioni_app` su **`tutti`** dal 19/12/2026 (eseguito a mano dal committente; prima `admin`). Nell'app si chiamano **Settimane**, dentro **Modelli** (Allenamenti · Settimane · Sezioni; `/scheletri` rimanda a `/modelli?tipo=settimana`). Senza la tabella l'app nasconde tutto. Nel backup notturno |
| `centri` · `centro_membri` · `centro_classi` · `centro_lezioni` · `centro_prenotazioni` · `centro_inviti` | ✅ **applicata e verificata il 05/12/2026** (con `centro_correzione_2026-12-05.sql`) (`supabase/schema/centro_2026-12-05.sql`; `docs/memoria/centro.md`): box, palestre e studi — classi a orario fisso, lezioni generate 28 giorni avanti, prenotazioni con posti massimi, inviti monouso (separati da `invitation_codes` apposta). Scadenza con **3 giorni** di tolleranza, contata in Italia. Il coach personal vede che un suo atleta è stato al centro, **non** il workout: la riga punta al **segnaposto** del centro, il workout vero sta in `athlete_workouts.workout_lezione`. Interruttore `centro` spento. Nel backup notturno |
| `centro_chiusure` | ✅ **applicata a mano l'11/12/2026** (`supabase/schema/centro_orario_2026-12-11.sql`; `docs/memoria/centro.md`): i giorni chiusi del box (`classe_id` null = tutto il box). I trigger annullano le lezioni del giorno non ancora cominciate scrivendo `centro_lezioni.chiusura_id`, e riaprendo riattivano solo quelle. Legge e scrive solo lo staff del centro, l'atleta no (le lezioni chiuse gli spariscono). Nel backup notturno |
| `challenge` · `challenge_persone` · `challenge_risultati` | ✅ **applicata il 14/12/2026** (`supabase/schema/challenge_2026-12-14.sql`; `docs/memoria/challenge.md`): la PUSHFIT CHALLENGE, quattro stazioni fisse con la classifica Uomini/Donne e gli ospiti. Il tempo che conta è **solo quello del timer dell'app**; quello dell'orologio resta per il confronto dello staff. Le tabelle le scrivono solo le RPC `security definer` (e gli admin per nascondere o inserire a mano); la classifica esce da `challenge_classifica` con nome o iniziali e tempo. Soglia sospetta (300 s) in `challenge.soglia_sospetto_s`. Senza le tabelle l'app nasconde tutto; interruttore `challenge` spento. ✅ Prova condotta per un ospite (applicata il 14/12/2026): `challenge_persone.conduce`, `challenge_risultati.workout_id` e `condotto_da`, `fonte 'condotta'` (`challenge_ospiti_2026-12-14.sql`). Nel backup notturno |
| `regole_coach` | ✅ **applicata il 18/12/2026** (`supabase/schema/regole_coach_2026-12-16.sql`; `docs/memoria/report.md`): le regole del report del coach (soglie ACWR, aumento massimo, aderenza, scarto RPE, giorni per «trascurato», indicazioni spente). Chiave `coach`, policy unica: solo il coach proprietario, se è staff. Si legge e scrive **solo** con `src/lib/regoleReportDb.js` e `useRegoleReport`. Senza la tabella valgono i valori iniziali. Nel backup notturno |
| `soglie_atleta` | ⏳ **scritta il 21/12/2026, da applicare a mano** (`supabase/schema/soglie_atleta_2026-12-21.sql`; `docs/memoria/analisi-corsa.md`): `fc_max`, `fc_soglia` e `passo_soglia_s` scritti dal coach, una riga per atleta (condivisa da chi lo segue, vince l'ultimo che scrive); un campo `null` = vale la stima. Legge l'atleta la sua e chi lo segue (`mio_atleta`), scrive solo lo staff che lo segue, mai `demo@fleofit.it`; nessun delete dal client. `da` (un id) e `aggiornato_il` li mette il trigger. Si legge e scrive **solo** con `src/lib/soglieDb.js`. Senza la tabella valgono le stime. Nel backup notturno |
| `personal_records` · `notifications` · `push_subscriptions` · `invitation_codes` · `tv_sessions` | `push_subscriptions.badge_count` è riletto da `send-reminders`: il badge si scrive solo con `sincronizzaBadge` (§8) |

- 🔴 **Dal 16/10/2026 lo staff si cambia in UN posto: la tabella `staff`** (admin e coach).
  Le policy la leggono con `e_admin()`/`e_staff()`; app e Edge Function pure. `ADMIN_EMAILS`
  (`src/lib/ruoli.js`, `supabase/functions/_shared/admin.ts`) resta solo come riserva se la tabella
  non risponde — ma un admin nuovo va comunque aggiunto anche lì finché ci sono app vecchie sugli
  Store, che decidono l'interfaccia da quella lista (rifiuto App Store 2.3.1(a)).
- 🔴 **Cancellare un atleta distrugge tutta la sua storia** (chiavi in CASCADE), col cron
  delle 00:00 UTC; il backup gira prima, alle 22:30.
- **Edge Function**: `send-reminders` (5 modalità, più `broadcast` per «Messaggio a tutti»; dal 16/10/2026 tutte filtrano per coach con `_shared/staff.ts`), `ai-workout` (Gemini, riserva Groq), `ricerca-coach` (Groq, riserva Gemini: la ricerca del coach) ed `estrai-note` (**solo Groq**, con Zero Data Retention: le note degli atleti diventano dati, `docs/memoria/scheda-atleta.md`). ⚠️ Gemini gratuito = **20 richieste al giorno**, condivise da tutte le funzioni con la stessa chiave. `main` chiama solo `send-reminders`. Un deploy
  colpisce anche la web app. Più `segnalazione` (la mail «Segnala un problema» via Resend):
  la usa solo l'app, quindi pubblicarla non tocca la web app. E `gare-hyrox` (il calendario delle
  gare HYROX, letto da hyrox.com) e `risultato-hyrox` (il tempo dopo la gara, da
  results.hyrox.com), anche queste solo dell'app. E `gare-corsa` (le gare di corsa, dal calendario FIDAL): la chiama solo l'app, il deploy non tocca il sito.
- Entrambi i bucket (`athlete-photos`, `voice-notes`) sono **pubblici**.

---

## 5. Il formato `workouts.sections` (jsonb) — struttura chiave

Quattro categorie principali (Hyrox, Running, Gym, Custom) + l'Evento.

### Comune
```jsonc
{ "intensity": "7", "category": "Hyrox" | "Running" | "Custom" | "Event", "isAutonomous": true? }
```
Dal 22/12/2026 anche `"pdf": { note?, glossario?, glossarioTesto? }`: le note aggiuntive e il glossario del PDF cambiati **solo** per quel workout.
Ci sono solo le chiavi diverse dalla base di `pdf_coach`; si legge e scrive **solo** con `conScelteWorkout` e `scelteWorkout` di `src/lib/templatePdf.js`.

### Hyrox → `sections.blocks[]`
```jsonc
{
  "id": 0.123,                     // Math.random(), solo client-side
  "type": "WarmUp"|"Cash In"|"ON/OFF"|"EMOM"|"AMRAP"|"For Time"|"Interval"|"Rest"|"Cash Out",
  "params": {                      // dipende dal type
    "duration": "3:00",            // WarmUp, Rest, AMRAP
    "on": "1:00", "off": "1:00",   // ON/OFF
    "interval": "1:00",            // EMOM
    "rounds": "10",                // ON/OFF, EMOM, For Time, Interval, Cash In/Out
    "rest": "1:00",                // Cash In/Out con rounds > 1
    "timecap": "20:00"             // For Time: dal 15/10/2026 è SOLO a time cap, niente round (i vecchi
                                   //   a `rounds` restano leggibili e stimati a giri)
  },
  "notes": "…",
  "exercises": [{
    "id": 0.456, "name": "Wall Balls",
    "reps": "15" | "Max" | "-",    // esercizi a ripetizioni
    "meters": "500m" | "Max" | "-",// ergometri, sled, carry, run
    "exTime": "1:30",              // solo blocchi Interval
    "ergoPace": "2:00 /500m" | "Z2" | "45 RPM",
    "speed": "12.0 km/h",          // solo Run in modalità velocità
    "kg": "9",                     // stringa senza unità
    "intensity": "8", "notes": "…",
    "intervals": "2"               // solo EMOM: stazione continua su 2 intervalli (dal 09/10/2026,
                                   //   src/lib/stazioniEmom.js, uguale su app e main)
    "aumento": "10"                // solo con "incremento": di quanto sale a ogni giro (src/lib/incremento.js)
  }],
  "incremento": true               // For Time/AMRAP (dal 15/10/2026): finito il giro si riparte aumentando,
                                   //   fino allo scadere (src/lib/incremento.js)
}
```
Tassonomie esercizi in `src/lib/esercizi.js` (dal 12/10/2026, le legge anche `leggiWorkout.js`; `ERGOMETERS` in `src/lib/constants.js`): `SLED_EXERCISES`, `CARRY_EXERCISES`,
`DISTANCE_EXERCISES`, `HYBRID_EXERCISES` (reps **o** distanza) + `HYROX_EXERCISES` (~130 esercizi,
ordinati alfabeticamente). Si possono aggiungere esercizi **custom** scrivendoli a mano nel picker.

### Running → `sections.steps[]`
```jsonc
{
  "id": 0.789,
  "type": "warmup"|"run"|"recover"|"cooldown"|"repeat",
  // step semplice:
  "duration": "10 min" | "5 km", "pace": "5:00 - 5:30 /km", "paceMin": "…", "paceMax": "…",
  "intensity": "6", "notes": "…",
  // step "repeat" (ripetute):
  "rounds": "8",
  "runDuration": "400m", "runPace": "…", "runPaceMin/Max": "…", "runIntensity": "8",
  "recDuration": "1 min", "recPace": "…", "recPaceMin/Max": "…", "recIntensity": "3",
  // dal 26/10/2026: la sequenza libera di una ripetizione, «3 × (4′ Z3 + 3′ Z2)»
  "parti": [{ "id": 0.1, "tipo": "run"|"recover", "duration": "4 min", "pace": "Z3", "paceMin": "Z3", "paceMax": "-", "intensity": "7" }],
  // dal 07/12/2026, SOLO su "warmup": riscaldamento in bici o pre-run, a tempo (src/lib/riscaldamentoCorsa.js)
  "modo": "bike"|"prerun"
}
```
🔴 Le ripetute si leggono **solo** con `partiRipetuta` di `src/lib/ripetute.js` (capisce i due
formati); chi salva riscrive anche `run*`/`rec*` dalle prime due parti, per le app già sugli Store.
Ritmi ammessi: `Libero`, `Camminata`, `Da fermo`, `Z1`–`Z5`, `All out`, `Gara`, oppure `m:ss /km` da 2:00 a 10:00.

### Gym → `sections.gym[]` (dal 13/10/2026)
```jsonc
{ "id": 0.1, "fase": "riscaldamento"|"principale"|"defaticamento",
  "serie": "4", "recupero": "1:30", "note": "",
  "esercizi": [{ "id": 0.2, "name": "Panca piana con bilanciere",
    "reps": "10" | "8-12" | "Max", "durata": "0:30" /* solo esercizi a tempo */,
    "kg": "60 kg" | "", "rir": "2", "cadenza": "3-1-1-0", "notes": "…",
    "dettaglio": [{ "tipo": "normale"|"riscaldamento"|"drop"|"cedimento", "reps": "12", "kg": "60 kg" }] }] }
```
Più esercizi in un gruppo = superserie/circuito (il tipo non si salva). Con `dettaglio`
il campo `serie` è ignorato: si legge con `serieDi` di `src/lib/gym.js`. Libreria in
`src/lib/eserciziGym.js`. Storia e trappole: `docs/memoria/crea-workout.md` (9-gym).

### Custom / Autonomo
`{ "category": "Custom", "isAutonomous": true }` — nessun blocco, il contenuto vive in
`workouts.coach_notes` (creato dal coach) o in `athlete_workouts.notes` (allenamento libero
inserito dall'atleta). L'atleta lo crea dal bottone "Aggiungi allenamento libero" in Home.
Dal 21/12/2026 può portare `"durataMin": 70`, la durata segnata con le ruote: si legge **solo** con
`src/lib/durataLibera.js`; senza, si mostra 45′ **come stima**, con l'avviso arancione (`docs/memoria/home-atleta.md`).

### ⚠️ Titolo automatico (dal 24/08/2026, su ENTRAMBI i branch)
`workouts.title` **non può mai essere vuoto**: è letto in 57 punti su `main` e 66 su `ios-version`
(scheda, archivio, PDF, story IG, TV, testo delle push) e il DB è condiviso. Quando l'utente non
scrive un titolo, `src/lib/workoutTitle.js` ne **genera e salva** uno nel formato
`Allenamento libero · mar 25 ago`, con suffisso `(2)`, `(3)`… se quel giorno ne esiste già uno uguale.
- Il campo Titolo è **facoltativo** solo nel flusso Custom/autonomo (modale "Allenamento Libero" in
  Home/AthleteDetail/WorkoutDetail) e nel builder **quando `category === 'Custom'`**. Per Hyrox e
  Running resta obbligatorio: un titolo generato dalla data non direbbe nulla di una programmazione.
- Il placeholder del campo mostra in anticipo il titolo che verrà salvato, così l'utente sa cosa ottiene.
- Nessuna modifica di schema: `title` resta una stringa normale, quindi le due app restano compatibili.

> ⚠️ **Dal 05/10/2026 il titolo porta anche un CODICE in coda** e il nome è facoltativo
> per **tutte** le categorie, non più solo per Custom: §9-terquadragies. Dal 07/10/2026
> Hyrox e Corsa senza nome prendono un nome **dai blocchi, in gergo Hyrox/running**,
> scelto a caso fra quelli pertinenti e mai ripetuto (`src/lib/nomeCasuale.js`, §9-quinquadragies).

### Event (gara)
`{ "category": "Event", "isEvent": true, "isAutonomous": true }` — creato dal Calendario.
Genera il banner countdown "Prossimo Obiettivo" in Home e in AthleteDetail.

### ⚠️ Formato legacy
Esistono workout vecchi con `sections.warmup / cashIn / main / cashOut` invece di `blocks`.
La migrazione **runtime** avviene in `getNormalizedBlocks()` (ora in `src/lib/timerSequence.js`)
e nel `useEffect` di edit di CreateWorkout. **Non rimuovere questa logica di fallback.**
✅ Dal 26/08/2026 è coperta da test, inclusa la conversione storica «EMOM con parametro `on`
era in realtà un ON/OFF»: perderla trasformerebbe l'allenamento senza errori a schermo.

---

## 6. Design system — COLORI DA MANTENERE

### Palette (fonte di verità: `src/index.css` `@theme` + costanti nei file)

| Token | Hex | Uso |
|---|---|---|
| **Brand / giallo PUSHFIT** | `#f1c517` (dal 18/11/2026; prima `#f1ba17`) | accento primario, categoria **Hyrox**, CTA principali, stato attivo navbar, logo "FIT" |
| **Background** | `#0B0B0B` | sfondo pagina |
| **Surface card** | `#1e1e1e` | card, modali, header |
| **Surface alt** | `#222222` | navbar, input, blocchi builder |
| **Surface 2** | `#2a2a2a` | bottoni secondari, avatar placeholder |
| **Input / pozzetto** | `#111111` | campi input dentro le card, scroll picker |
| **Bordi** | `#2a2a2a` / `#333` / `#383838` / `#444` | in scala crescente di contrasto |
| **Running** | `#0094C6` (azzurro) | categoria Running, picker corsa |
| **Custom / Autonomo** | `#D11149` (rosso magenta) | categoria Custom |
| **Gym** | `#14B8A6` (verde acqua) | categoria Gym, dal 13/10/2026 (`--color-gym`, scelto dal committente) |
| **Event / Gara** | `#ffffff` | categoria Evento |
| **IA / voce** | `#a855f7` (viola) | modale "Genera con IA" |
| **Successo** | `green-500` Tailwind | workout completato |
| **Live / errore** | `red-500/600` | Live Coach Cam, cardio BLE, eliminazioni |
| **Offline** | `orange-500` | banner "Modalità Offline" |
| Testi | `white` → `gray-300` → `gray-400` → `gray-500` → `gray-600` | gerarchia discendente |

> ✅ **Dal 26/08/2026 i colori di marchio passano dai token.** `bg-[#f1ba17]` è diventato
> `bg-brand`, e così azzurro (`running`), magenta (`custom`) e viola (`ia`): 584 occorrenze
> ridotte a 8 righe, i token di `src/index.css` più le costanti di `src/lib/colori.js`.
> **I VALORI NON SONO CAMBIATI** — la regola 3 vale sempre.
>
> Perché due elenchi e non uno: classi Tailwind e valori JS vivono in due mondi, e dove il
> colore finisce in un canvas, in un SVG o in uno `style` inline rasterizzato da
> html-to-image, una variabile CSS non viene risolta. `src/lib/__tests__/colori.test.js`
> verifica che i due elenchi coincidano — è l'unica ragione per cui averne due è accettabile.
>
> ⚠️ I grigi delle superfici sono ancora valori arbitrari (~870 occorrenze). Non è una
> dimenticanza: in un rebranding non cambiano (BACKLOG #18-bis).
>
> 🔴 **Trappola trovata il 26/08**: Tailwind cerca le classi in TUTTO il progetto, file `.md`
> compresi. `CLAUDE.md` e `DESIGN.md` contengono `bg-[#f1ba17]` come esempi, e Tailwind ci
> generava sopra regole vere che finivano nel CSS di produzione — tenendo in vita il vecchio
> giallo anche dopo la migrazione. Per questo `src/index.css` ora usa
> `@import "tailwindcss" source(none)` e dichiara `@source "../src"`: senza, la
> documentazione influenza il prodotto.

### Codifica colore per intensità/RPE
- Slider **intensità** in CreateWorkout (`getIntensityColor`): grigi → bianco → giallo brand a 10.
- **RPE** in WorkoutDetail/Home (`getRpeColor`): ≤3 verde · ≤6 giallo · ≤8 arancione · >8 rosso.
  (⚠️ due scale diverse per lo stesso concetto, vedi §9.)

### Linguaggio visivo
- **Dark mode only.** Nessun tema chiaro previsto.
- Font: **Inter**, `sans-serif` di sistema come fallback. Titoli in `font-black` (900) con
  `tracking-tight`. Logo: dal 17/11/2026 è l'immagine PUSHFIT (`PUSH` bianco + `FIT` giallo, corsivo), sempre con `<Logo />`.
- **Raggi**: `rounded-3xl` (24px) per card e modali · `rounded-2xl` (16px) per card interne e
  bottoni larghi · `rounded-xl` (12px) per input e bottoni piccoli · `rounded-full` per icon-button
  (11×11 o 10×10) e pillole di stato.
- **Pattern card**: `bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-5/p-6`, hover
  `hover:border-[#f1ba17]` (o il colore della categoria).
- **Badge/pillole**: `bg-<colore>/10 text-<colore> border border-<colore>/30 rounded-full text-xs font-bold`.
- **CTA primaria**: `bg-[#f1ba17] text-black font-bold rounded-xl hover:brightness-110`.
- **Icona grande in filigrana**: molte card hanno un'icona lucide `size={64-80}` in
  `absolute top-0 right-0 opacity-10 -rotate-12`, che va a `opacity-20` in hover.
- **Empty state**: bordo `border-dashed`, icona in cerchio grigio, testo grigio + emoji.
- **Skeleton loading**: `bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-N animate-pulse`.
- **Toggle segmentati**: contenitore `bg-[#111] p-1.5 rounded-2xl border border-[#333]` con
  indicatore assoluto che trasla (`translate-x-full`) in 300ms `ease-out`.
- **Modali**: overlay `bg-black/85`, contenuto via `createPortal(…, document.body)`,
  z-index `[60]` builder · `[100]` Home · `[150]` alert/RPE. Animazione
  `animate-in fade-in zoom-in-[0.96] duration-300 ease-out` (o la classe `.modal-transition`).
- **Bottom sheet**: `rounded-t-3xl`, maniglia grigia, **chiude trascinato oltre un quarto (max 100px) o con uno strappo**, esce più svelto di come entra (dal 20/12/2026, `movimento-e-aptica.md`).
  Il meccanismo sta in `src/useBottomSheet.js` (entrata, trascinamento, uscita, blocco dello
  scorrimento sotto) e lo usa il menu della scheda workout. ⚠️ Il centro notifiche in `Home`
  ha ancora la **propria copia**, scritta a mano: BACKLOG #33.
- **Entrata di una pagina**: **`.cascata` sul contenitore**, non `.page-transition` sulla
  radice (§9-septtricies). I figli entrano sfasati di 75ms invece che tutti insieme; i
  quattro parametri sono variabili su `:root` in `src/index.css` e valgono per tutta l'app.
  ⚠️ **Una testata `sticky` è CORNICE e non entra**; una testata che scorre via è contenuto
  e entra (`.cascata-voce`).
- `.page-transition` **resta** per le schermate fuori dalle nove del rework (login, TV):
  slide-up 15px + fade, 0.3s `cubic-bezier(0.16,1,0.3,1)`. ⚠️ Non va rimesso *insieme* a
  una cascata: la pagina che sale mentre i figli salgono è movimento doppio.
- **Scrollbar sempre nascoste** (regola globale in `index.css` + classe `.hide-scrollbar`).
- **Safe area iOS**: ogni pagina apre con `pt-[calc(var(--margine-alto)+1rem)]` (dal 10/12/2026
  `--margine-alto` di `src/index.css`, almeno 20px: mai più `env(safe-area-inset-top)` diretto, l'iPhone
  Duo ha inset 0 in alto — `docs/piano-web-desktop.md`) e
  chiude con `pb-[var(--fondo-pagina)]` (o `pb-[var(--altezza-navbar)]` dove finisce
  con una barra fissa) per non finire sotto la tab bar.
  🔴 **L'altezza della navbar si scrive in UN posto solo**: `--altezza-navbar` in
  `src/index.css`. Era `pb-16` in `App.jsx` più `pb-[calc(6rem+…)]` in cinque pagine
  più l'offset di `BarraAzioni` — **sette copie a mano**, che hanno coinciso per caso
  finché la barra è stata alta 4rem. Il 28/08, diventata la capsula galleggiante
  dell'artboard 2b (99px + safe area), sarebbero servite sette modifiche coordinate e
  la prima dimenticata avrebbe nascosto contenuto sotto la barra **senza dare errore**.
- **Tab bar**: non è una barra piena attaccata al fondo, è una **capsula galleggiante**
  (`rounded-full`, dal 21/12/2026 in **Liquid Glass**: `.vetro-liquido` di `src/index.css`, vetro chiaro e trasparente con bordo di luce e riflesso) con
  10px d'aria sopra e 16px sotto. La voce attiva prende la **lente**: ferma è una pillola scura, col dito sopra si solleva,
  ingrandisce e segue il dito come la tab bar di iOS 26 (`Lente` di `Navbar.jsx`, `movimento-e-aptica.md`).
  Dall'11/11/2026 quella del **coach** è Home · Calendario · **«+» giallo al centro** (Crea
  workout, 58px con l'alone) · Atleti · **Libreria** (proposta A della Home; dal 16/11/2026 Libreria apre il menù
  `/libreria`, `docs/memoria/extra.md`); quella dell'atleta è Home · Storico · Calendario · Profilo (dal 03/12/2026 senza **Extra**: le Scarpe stanno nel profilo, `extra.md`).
- **Feedback aptico**: si passa SOLO dai sei verbi di `src/lib/aptica.js` (`battito`,
  `vibraScelta`, `vibraPresa`, `vibraSuccesso`, `vibraErrore`, `vibraRichiamo`), mai da
  `Haptics` o `navigator.vibrate` diretti — il secondo su iPhone non esiste. Dove vibrare e
  dove NO: §9-duoquadragies. Il timer guidato resta a parte (`Heavy` a fine round).
- **Testo non selezionabile** globalmente tranne input/textarea (regola inline in `App.jsx`).

---

## 8. Convenzioni da rispettare

- **Chiavi localStorage** (tutte con prefisso `pushfit_`, tranne `adminRoleOverride`):
  `pushfit_name_<uid>`, `pushfit_invite_code`, `pushfit_motivation`, `pushfit_workout_draft`,
  `pushfit_offline_queue`, `pushfit_cache_workouts_<uid>`, `pushfit_cache_w_<id>`,
  `pushfit_cache_aw_<id>_<athleteId>` (con `_<lezione>` in coda per una lezione del centro), `pushfit_cache_all_aw_<id>`, ~~`pushfit_tv_code`~~ (dal 04/11/2026 la TV collegata sta solo in memoria, `codiceTV.js`; la scheda la cancella se la trova),
  `pushfit_ultimo_export`, `pushfit_invito_atteso`, `pushfit_segnalazione_bozza`,
  `pushfit_invito_app_chiuso` (quando è stata chiusa la fascia «Apri / Scarica l'app» del sito da telefono; torna dopo 14 giorni, `src/lib/invitoApp.js`),
  `pushfit_cache_gare_hyrox`, `pushfit_cache_gare_corsa`, `pushfit_corsa_regione`, `pushfit_gare_senza_risultato`, `pushfit_cache_gare_passate`,
  `pushfit_cache_risultato_<stagione>_<idp>`,
  `pushfit_come_stai_saltato` (il giorno in cui l'atleta ha scelto «Salta»: memoria del dispositivo),
  `pushfit_come_stai_risposto` (l'ultimo giorno in cui l'atleta risulta aver risposto a «Come stai»: serve solo a non tenere il posto all'invito mentre si legge, `src/lib/comeStai.js`),
  `pushfit_filtri_archivio_<uid>` / `pushfit_filtri_storico_<uid>` (quali righe di filtri aveva l'archivio l'ultima volta, `{ corsie, tipi, esercizi }`: mentre si legge se ne tiene il posto, `PostoFiltri` di `ArchivioUI`),
  `pushfit_live_activity` (true/false: la Live Activity del timer; assente = la domanda non è ancora stata fatta),
  `pushfit_messaggio_bozza`, `pushfit_messaggi_visto_fino` (bacheca «Dal coach»),
  `pushfit_apple_watch_<uid>` (l'interruttore Apple Watch di quell'utente su questo dispositivo: quando l'ha acceso e la versione del consenso, `src/lib/appleWatch.js`),
  `pushfit_apple_giornate_<uid>` (l'ultimo giorno di recupero dell'Apple Watch mandato al server, fuso del telefono, `src/lib/appleWatch.js`),
  `pushfit_garmin_recupero_<uid>` (giorno e login dell'ultimo recupero delle attività Garmin, `docs/memoria/garmin.md`),
  `pushfit_richiesta_staff_<uid>` (la richiesta Coach/Centro dell'iscrizione che non è partita: `{ tipo, nomeCentro? }`; c'è finché la riga «Diventa coach» del profilo non la rifà con successo, `src/App.jsx` `Onboarding`, `Settings.jsx`),
  `pushfit_mail_staff_<uid>` (true: la mail «nuovo coach/centro» a noi non ha avuto risposta dal server; si riprova in silenzio all'avvio, `inviaRichiestaStaff` di `src/lib/iscrizione.js`),
  `pushfit_coach_<uid>` (il nome del coach dell'ultima risposta di `mio-coach`: «… ti segue da oggi» senza rete, `src/lib/coach.js`),
  `pushfit_tipo_atleta_<uid>` (l'ultima risposta di `leggiCentroAtleta`: solo centro / centro + personal e i suoi centri, per l'avvio senza rete e per non far lampeggiare la Home del solo centro, `src/useCentroAtleta.js`),
  `pushfit_visuale_<uid>` (la Home di chi è titolare o coach di un centro: `{ visuale: 'centro'|'coach', centroId }`, l'ultima scelta col selettore [Centro | Coach]; assente = si apre il centro, `src/lib/visualeHome.js`),
  `pushfit_miei_centri_<uid>` (l'ultima lista di `useMieiCentri`: la Home del centro compare subito all'avvio, senza passare dalla Home coach, `src/useMieiCentri.js`),
  `pushfit_ruolo_<uid>` (il ruolo dell'ultimo accesso con la rete: serve all'avvio senza rete, `src/lib/avvioSenzaRete.js`),
  `pushfit_funzioni` (l'ultimo stato letto degli interruttori di `funzioni_app`: serve all'avvio senza rete, `src/lib/funzioniApp.js`),
  `pushfit_extra_visti_<uid>` (gli avvisi degli Extra chiusi con la X da quell'utente su questo dispositivo, `id:chiave`, massimo 50: `src/lib/avvisiExtra.js`),
  `pushfit_referrer_letto` (Android: il codice d'invito del Play Store è già stato letto, una volta per installazione, `src/lib/referrerInvito.js`),
  ~~`pushfit_home_classica`~~ (la «Home classica», tolta il 05/12/2026: una chiave rimasta sul dispositivo non fa più niente),
  `pushfit_aggiornamento` (l'ultimo `versione.json` buono letto dal sito: serve senza rete) e `pushfit_aggiornamento_visto` (la versione consigliata per cui il banner è stato chiuso), `src/lib/aggiornamento.js`,
  `pushfit_statistiche_secco` (solo sviluppo: `'1'` stampa in console gli eventi delle statistiche d'uso già filtrati, senza caricare PostHog; in produzione non fa niente, `docs/memoria/statistiche-uso.md`),
  `pushfit_benvenuto_visto` (true: il benvenuto della prima apertura è già passato su questo telefono — «Iniziamo», o una sessione; solo app nativa, `src/lib/benvenuto.js`),
  `pushfit_avviso_ia_<uid>` (1: l'avviso «IA non ancora attiva» del coach non abilitato è già stato chiuso su questo dispositivo, `src/useIaAbilitata.jsx`),
  `pushfit_collega_orologio_<uid>` (true: la schermata «Collega il tuo orologio» è già stata vista o decisa da quell'utente su questo dispositivo, `src/lib/collegaOrologio.js`),
  `pushfit_atleta_esempio_<uid>` (Marco, l'atleta di esempio del coach, solo sul dispositivo: `{ nascosto, assegnati }`, `src/lib/atletaEsempio/memoria.js`),
  `pushfit_tutorial_<uid>` (a che punto è il tutorial del coach: capitolo 1, tappa del capitolo 2, card chiusa, `workoutCapitolo1` = il workout salvato nel capitolo 1, da cui riparte la tappa B),
  `pushfit_scheletro_guida_<uid>` (true: la guida «La tua prima settimana» si è già aperta per quell'utente su questo dispositivo; segnata all'apertura, `src/lib/guidaScheletri.js`. Dal 19/12/2026 la guida non si apre più da sola, solo da «Nuovo» in Modelli → Settimane o dal tutorial: la chiave si scrive ancora ma non decide più niente),
  `pushfit_scheletro_in_modifica_<id>` (la bozza di uno scheletro in modifica, `<id>` = `nuovo` per la guida, finché non si salva o si lascia: `src/lib/scheletri.js`),
  `pushfit_bozza_scheletro_<id>` (la bozza della riproposta di quello scheletro: il mese da assegnare, finché il coach non assegna o cancella; `src/lib/riproposta.js`),
  `pushfit_promemoria_notifiche` (quante volte ha detto «Non ora» al foglio delle notifiche, l'ultima data, «Non chiedermelo più»: memoria del dispositivo, `src/lib/promemoriaNotifiche.js`),
  `pushfit_proposta_pdf_<uid>` (true: la proposta di personalizzare il PDF, dopo il primo workout creato, è già stata chiusa o salvata da quell'utente su questo dispositivo, `src/lib/propostaPdf.js`),
  `pushfit_calendario_<uid>` (il calendario del telefono di quell'utente su questo dispositivo: acceso, id del calendario «PUSHFIT», mappa workout → evento, `src/lib/calendarioStato.js`),
  `pushfit_card_coach_<uid>` (la card «Hai un coach?» chiusa con la X da quell'utente su questo dispositivo: `{ chiusure, chiusaIl }`, torna una volta dopo 30 giorni, `src/lib/cardCoach.js`),
  `pushfit_notifiche_spente_<uid>` (true: quell'utente ha spento le notifiche su questo telefono da Impostazioni; all'avvio il token non si rimette finché non le riaccende, `src/lib/pushToken.js`),
  `pushfit_nomi_inviti_<uid>` (i nomi scritti in «Invita un atleta» da quell'utente su questo dispositivo, `{ codice: nome }`, massimo 100: il database non li ha, `src/lib/invitiAtleti.js`),
  `pushfit_ieri_nascosti_<uid>` (le assegnazioni di ieri a cui quell'utente ha risposto «Non l'ho fatto» nella card «Ieri avevi…» della Home, ultime 20, `src/lib/segnaIeri.js`),
  `pushfit_accenno_swipe_<uid>` (true: la card di oggi ha già fatto da sola l'accenno dello scorrimento per quell'utente su questo dispositivo, `src/lib/accennoSwipe.js`),
  `pushfit_medaglie_viste_<uid>` (le medaglie già festeggiate da quell'utente su questo dispositivo, `{ id: livello }`; assente = non festeggiare niente, `src/lib/medaglie.js`),
  `pushfit_anno_visto_<uid>` (l'ultimo anno per cui quell'utente ha chiuso con la X la card «Il tuo <anno>» su questo dispositivo; la push del 31/12 la riapre lo stesso, `src/components/FestaAtleta.jsx`),
  `pushfit_bozza_settimana_<athleteId>` (la bozza di «Duplica settimana con IA» per quell'atleta, finché il coach non la assegna o la annulla: `src/lib/bozzaSettimana.js`),
  `pushfit_bozza_workout_<athleteId>` (la bozza di «Prepara workout con IA» per quell'atleta, finché il coach non la assegna o la annulla: `src/lib/bozzaWorkout.js`; la frase che «Chiedi all'IA» le passa sta in **sessionStorage**, `pushfit_prepara_frase_<athleteId>`, `ricercaCoach.js`),
  `pushfit_codice_coach_<uid>` (il codice di un coach arrivato da un link, in attesa del foglio «Collega coach»: per utente, mai nella chiave generica `pushfit_invite_code`, `src/App.jsx`),
  `pushfit_statistiche_no` (true: la persona si è opposta alle statistiche d'uso su questo dispositivo, Impostazioni → Privacy; dal 10/12/2026 il segno di Google in sessionStorage non c'è più, `docs/memoria/statistiche-uso.md`),
  `pushfit_challenge_sesso_<uid>` (l'ultimo sesso scelto nella PUSHFIT CHALLENGE da quell'utente su questo dispositivo, solo per proporlo, `src/lib/challengeSesso.js`),
  `pushfit_challenge_attesa` (la coda dei tempi della challenge non ancora salvati per la rete assente; una voce per tentativo, `src/lib/challengeDb.js`),
  `pushfit_regole_report_<uid>` (l'ultima copia delle regole del report di quel coach: serve senza rete e mentre si legge, `src/useRegoleReport.js`),
  `pushfit_challenge_primo` (i parziali del primo in classifica e del mio record con cui il cronometro ha confrontato un tentativo, per fucsia, verde e giallo dello sticker della storia; ultimi 20 tentativi, memoria del dispositivo, `src/lib/primoDelTentativo.js`),
  ⏳ `pushfit_messaggi_prova` (TEMPORANEO: le «Prova su di me» nella bacheca del coach),
  `adminRoleOverride`.
  ⚠️ `pushfit_ultimo_export` è una memoria **del dispositivo**, non un registro dei backup:
  dice «l'hai esportato da qui», e su un telefono nuovo semplicemente non c'è (§9-duoetvicies).
  ⚠️ `pushfit_invito_atteso` è un passaggio di consegne fra due caricamenti della pagina —
  `ProtectedRoute` lo scrive prima del `signOut()`, il passo 2 del login lo legge e lo
  **cancella subito** (§9-septvicies). Non è una preferenza: lasciarlo lì vorrebbe dire
  mostrare l'indirizzo di qualcun altro in testa alla schermata dell'invito.
- **Un'azione che si può disfare non chiede «Sei sicuro?»**: si fa subito e `mostraAvviso({ testo, onAnnulla })` di `src/lib/avviso.js` offre «Annulla» (dal 20/12/2026). Le conferme che buttano via qualcosa sono rosse da sole (`CustomConfirm`, `movimento-e-aptica.md`).
- **Mai `alert()` / `confirm()` nativi** nella UI: usare `CustomAlert` / `CustomConfirm` via
  `setAlertInfo({ title, message, type: 'error'|'success' })` / `setConfirmInfo({ title, message, onConfirm })`.
  (Restano alcune `alert()` legacy in Home e CreateWorkout — quando le tocchi, convertile.)
- **Ogni modale** va renderizzata con `createPortal(…, document.body)`.
- **Parametri di `/login`**: `?invite=<codice>` (il link del coach, salta le caselle),
  `?serve=invito` (ci manda `ProtectedRoute` a chi è autenticato senza profilo) e
  `?error=unauthorized` (la vecchia uscita, che nessuno produce più — §9-septvicies).
- **Rotte**: `/`, `/login`, `/tv` (pubblica), `/invito/:codice` (pubblica: la pagina ponte del link d'invito, `src/lib/linkInvito.js`), `/registrati` (pubblica: «Crea il tuo account», solo con `registrazione_aperta`, se no rimanda a `/login`; `?passo=account`, `?modo=accedi`), `/collega-tv/:codice` (privata; `?altro=1` = parte dalla lista), `/calendar`, `/create`, `/athletes`, `/athletes/:id`, `/gruppi` e `/gruppi/:id` (**solo coach**),
  `/profile`, `/workout/:id` (con `&aw=<id assegnazione>` apre quella data, dal 14/12/2026: link con `percorsoSeduta`, `scheda-workout.md`; con `?tv=<4 cifre>` collega la TV da sola; con `&chiedi=1` prima chiede — il QR inquadrato a scheda aperta; con `&segna=1` apre all'atleta «Com'è andata?» se non è segnato — il promemoria della sera, dal 21/12/2026), `/archive` (con `?tv=` sceglie soltanto: il tocco porta alla scheda con `?tv=`), `/report` e `/report/:id` (**solo coach**, §9-vicies e §9-vicies-bis; `?periodo=4|8|12|26` e `&categoria=` per le settimane lunghe, dal 17/12/2026: `percorsoReport` di `periodoReport.js`; `/analisi` rimanda lì), `/libreria` (**solo coach**: il menù di Archivio, Modelli, Report ed Extra), `/settings`. Deep link workout:
  `/workout/<workoutId>?athlete_id=<uid>` — è il formato usato anche in `notifications.route`.
- **Aggiornamenti ottimistici**: si aggiorna lo state prima della chiamata Supabase e si fa rollback
  in caso di errore (pattern in `toggleTodayWorkout`, `toggleStatus`).
- **Native check**: sempre `Capacitor.isNativePlatform()` prima di usare un plugin, con
  `.catch(() => {})` sui plugin non critici.
- **Badge iOS**: si scrive **solo** con `sincronizzaBadge()` di `src/lib/badge.js`. Aggiorna
  insieme il badge nativo e `push_subscriptions.badge_count`, che non sono equivalenti: il primo
  è cosmetico, il secondo viene **riletto da `send-reminders`** per calcolare il badge della push
  successiva, quindi se salta ogni notifica futura porta il numero sbagliato.
  In `Home` non si chiama nemmeno a mano: c'è **un solo effetto** su `unreadCount`, che a sua
  volta è **derivato** da `notifications` con `useMemo`. Chi cambia le notifiche non deve pensare
  al badge — ed è il motivo per cui non possono più divergere (erano 7 punti da allineare a mano).

---

## 9. Trappole che valgono ovunque

Ognuna è già costata almeno una volta; la storia di ciascuna è nel file indicato.

- 🔴 **`npm run build` non basta** per vedere una modifica in Xcode o sull'emulatore: serve
  `npm run ios` / `npm run android`, che sincronizzano la copia del bundle (§2, §A).
- 🔴 **Mai creare un `vite.config.js`**: Vite lo preferisce al `.ts` e lo maschera in silenzio.
- 🔴 **`animate-in`, `fade-in`, `zoom-in`, `slide-in-from-*` generano ZERO CSS**:
  tw-animate-css non è installato. Le entrate vere sono i keyframe di `src/index.css`
  (`.modal-transition`, `.sheet-in`, `velo-in`, `.cascata`) — `movimento-e-aptica.md`.
- 🔴 **L'RPE si legge con `rpeDichiarato`, mai con `parseNotesAndRpe`**: il secondo torna 5
  quando il dato manca, e quel 5 diventa una media falsa.
- 🔴 **Nessuna cella mostra uno zero, e nessun numero si inventa**: al posto di un dato che
  non esiste ancora va «—», `null`, o la cosa che lo farà esistere — `home-atleta.md`.
- 🔴 **Mai una seconda chiave esterna fra due tabelle già collegate** (es. `athlete_workouts` → `workouts`):
  PostgREST rifiuta ogni `workouts(...)` nelle select (PGRST201) e si rompono web e app sugli Store.
  È successo il 05/12/2026 con `workout_lezione` (`supabase/schema/centro_fk_2026-12-05.sql`) — `centro.md`.
- **localStorage solo con `leggiJson`/`scriviJson`** di `src/lib/offlineQueue.js`.
- 🔴 **Due utility Tailwind della stessa proprietà non si sovrascrivono** (bordo, raggio,
  peso del carattere): vince l'ordine nel foglio di stile. Chi vuole un bordo suo parte da
  `CARD_BASE` / `CARTA_RIGA_BASE` e lo dichiara — `calendario.md`.
- **La settimana comincia di LUNEDÌ** (`weekStartsOn: 1`), ovunque.
- 🔴 **Mai `jspdf`, `html-to-image` o una libreria di effetti in testa a un file condiviso**:
  finiscono nel chunk di chi passa di lì. I pesi da tenere d'occhio sono al §2.
- **html-to-image clona un nodo VERO**: per nasconderlo si porta fuori schermo, mai
  `display:none` (l'immagine esce vuota senza errori).
- **Un plugin nativo che risponde `{"value":true}` non dice che ha funzionato** (note
  vocali da 557 byte per due mesi) — `database.md`.
- **Aptica solo dai sei verbi di `src/lib/aptica.js`**; `navigator.vibrate` su iPhone non esiste.
- **Durata dei blocchi: uno stimatore solo** (`durataBlocco` di `stimaWorkout.js`) —
  `carico-e-durata.md`.
- **Il titolo del workout porta un codice in coda**: si separa con `separaCodice` —
  `crea-workout.md`.
- 🔴 **Un test verde non dice niente finché non lo si è visto fallire**: ogni test nuovo si
  verifica rompendo apposta il codice che copre — `qualita-e-test.md`.

### Controlli obbligatori prima di ogni archive per App Store
Il primo è quello mancato a maggio; storia e motivi in `docs/memoria/app-store.md`.
```bash
grep -l "demo@fleofit.it" dist/assets/*.js; grep -l "admin@pushfit.it" dist/assets/*.js   # DEVONO stampare un file ciascuno: il demo (dal 10/12/2026 COACH, riserva COACH_RISERVA) e l'admin nuovo (ADMIN_EMAILS)
grep -l "AMBIENTE DI PROVA\|at-sara\|pushfit_demo_\|Beatrice\|PUSH-2026" ios/App/App/public/assets/*.js   # NON deve stampare niente (e la build non deve dire «dati della demo nel codice pubblicato»)
grep -rl "capacitor-health" ios/App/CapApp-SPM/Package.swift; grep -n "toShare:" ios/App/App/SaluteAllenamenti.swift   # il primo NIENTE, il secondo solo `toShare: nil` (dal 05/12/2026 NSHealthUpdateUsageDescription c'è: Apple la pretende, `apple-watch.md`)
grep -l "captcha: " ios/App/App/public/assets/*.js; grep -l "1x00000000000000000000AA" public/verifica.html   # NON devono stampare niente: la riga di prova del captcha e la chiave di prova di Turnstile (`accesso.md`)
```
Poi `tools/verifica-ipa.sh` sull'`.ipa` esportato.

---

## 10. Idee/direzioni note per il futuro

- ✅ **Rebranding fatto**: FLEOFIT → PUSHFIT il 17/11/2026 (§0 punto 1).
- Modifiche grafiche/UI attese, palette invariata.
- Integrazione **Strava/Garmin** via `cloud-sync` già predisposta lato client (`CloudSyncService`).
- Ruolo `coach` separato da `admin`, già abbozzato ma disattivato.

---

## 11. Dove leggere prima di toccare cosa

> I rimandi «§9-…» nei file portano il nome della sezione originale:
> `grep -rn '^## 9-<nome>' docs/memoria` dice in quale file sta.

| Prima di toccare… | Leggi `docs/memoria/…` |
|---|---|
| `Home.jsx` (ramo atleta), `HomeAtletaUI`, `HomeAtletaVuotiUI`, `HomeAtletaRiposoUI`, `HomeGiornoUno`, `primiPassi.js`, `ModaleAllenamentoLibero`, `statistiche.js` | `home-atleta.md` |
| `Home.jsx` (ramo coach), `HomeCoachUI`, `CruscottoCoachUI`, `cruscottoCoach.js`, `useCruscottoCoach.js`, `statisticheCoach.js`, `pausa.js`, `riepilogoCoach.js`, `useRiepilogoCoach.js`, `RiepilogoCoachUI`, `FoglioListaCoach`, `HomeRiepilogoTelefono`, `HomeRiepilogoDesktop` | `home-coach.md` |
| `CreateWorkout.jsx`, `CreaWorkoutUI`, `CreaGym`, `SchedaGymUI`, `gym.js`, `eserciziGym.js`, `iaCategorie.js`, `blocchiIA.js`, Edge Function `ai-workout`, `HyroxBlock`, `RunningStepRow`, `Righello`, `FoglioMisure`, `scaleMisura.js`, foglio IA, `codiceWorkout.js`, `nomeCasuale.js`, `stazioniEmom.js`, `incremento.js`, `esercizi.js`, `leggiWorkout.js`, `testoDaFoto.js`, `lettoreTesto.js`, `FoglioDaTesto`, `LettoreTesto.swift`, `LettoreTestoPlugin.java`, salvataggio e bozza, `modelliBlocco.js`, `modelliBloccoDb.js`, `useModelliBlocco.js`, `Modelli.jsx`, `ModelliUI`, `FoglioModello` | `crea-workout.md` |
| `WorkoutDetail.jsx`, `WorkoutDetailUI`, `rigaBlocco.js`, `StoriaUI`, `recapStoria.js`, timer, PDF, `comeStai.js`, `FoglioComeStai`, `TVDashboard.jsx`, `TVDashboardUI`, `schermoTV.js`, `useAdattaTesto.js`, `personeTV.js`, `FoglioPersoneTV`, `codiceTV.js`, `tv-vecchia.html`, `tvVecchia.jsx`, `vite.config.tv-vecchia.ts`, `tools/cssVecchio.js`, `tools/es5.js`, `ripieghiTvVecchia.js`, `lettoreQR.js`, `FoglioCollegaTV`, `FoglioChiediTV`, `sceltaTV.js`, `CollegaTV`, `LettoreQR.swift`, `LettoreQRPlugin.java`, `avanzaTimer.js`, `sessioneAudio.js`, `liveActivity.js`, `FoglioLiveActivity`, `LiveActivityPlugin.swift`, `AttivitaTimer.swift`, `ios/App/FleoTimer/`, `templatePdf.js`, `FoglioPdf`, `propostaPdf.js`, `PropostaPdf`, `PdfDelWorkout`, `tapisRoulant.js`, `InterruttoreTapis` | `scheda-workout.md` |
| `AthleteDetail.jsx`, `ProgrammaMese`, `AnteprimaGiorno`, `anteprimaCalendario.js`, `ProgrammaAtleta.jsx` (modalità programmazione), `SchedaAtletaUI`, `ProfiloAtletaUI`, `statoSettimana.js`, `FoglioTeamGruppi`, `CalendarioAtleta`, `andamento.js`, `DalleNoteUI`, `dalleNote.js`, `noteEstratte.js`, Edge Function `estrai-note` | `scheda-atleta.md` |
| `WorkoutsArchive.jsx`, `ArchivioUI`, `rigaArchivio.js`, `useRipresa` | `archivio.md` |
| `Athletes.jsx`, `AtletiUI`, `rigaAtleta.js`, `gruppiAtleti.js`, `gruppiAtletiDb.js`, `GruppiUI`, `Gruppi.jsx`, `Gruppo.jsx`, `FoglioModificaGruppo` | `atleti.md` |
| `Calendar.jsx`, `CalendarioUI`, `useSwipeOrizzontale.js`, `rigaCalendario.js`, `NuovoEvento`, `GareCorsa`, `gareCorsa.js`, `gare.js`, `gareHyrox.js`, `RisultatoGara`, `InvitoRisultato`, `GarePassate`, `risultatoGara.js`, Edge Function `gare-hyrox`, `gare-corsa` e `risultato-hyrox` | `calendario.md` |
| `Messaggi.jsx`, `NuovoMessaggio.jsx`, `MessaggiUI`, `FoglioMessaggio`, `messaggiCoach.js`, Edge Function `send-reminders/broadcast.ts` | `messaggi.md` |
| `WeeklyReport.jsx`, `AthleteReport.jsx`, `report*.js`, `periodoReport.js`, `AnalisiPeriodo`, `regoleReport*.js`, `useRegoleReport.js`, `FoglioRegoleReport`, `recapOrologio.js`, `components/report/` e `lib/riquadri/` (i riquadri del report atleta), `Analisi.jsx` (solo rimando), `AnalisiUI.jsx`, `analisi.js`, `components/grafici/`, `storicoEsercizio.js`, `StoricoEsercizio.jsx`, `esportaCsv.js`, `ReportDesktop.jsx` | `report.md` |
| `analisiCorsa.js`, `analisiCorsaDb.js`, `corsaSquadra.js`, `confrontoCorse.js`, `curve.js`, `soglieDb.js`, `components/corsa/analisi/` (`SezioneCorsaAtleta`, `ListaCorsaSquadra`, `FoglioSoglie`, `ConfrontoDueCorse`, `lato.js`), la categoria Corsa del Report lungo, gli interruttori `analisi_corsa` e `analisi_corsa_atleta`, `tools/verifica-soglie.sql`, `tools/analisi-corsa-interruttore.sql` | `analisi-corsa.md` |
| `Settings.jsx`, `ImpostazioniUI`, `rigaImpostazioni.js`, `vistaAdmin.js`, `FoglioSegnalazione`, `segnalazione.js`, Edge Function `segnalazione`, `promemoriaNotifiche.js`, `permessoNotifiche.js`, `InvitoNotifiche`, `FoglioNotifiche`, `calendarioTelefono.js`, `calendarioNativo.js`, `calendarioStato.js`, `sincronizzaCalendario.js`, `useCalendarioTelefono.js`, `RigaCalendarioTelefono` | `impostazioni.md` |
| `Login.jsx`, `LoginUI`, `Registrati.jsx`, `accessoAzioni.js` (le chiamate di accesso, comuni a login e registrazione), `codiceInvito.js`, `components/onboarding/` (benvenuto e iscrizione guidata), `benvenuto.js`, `iscrizioneGuidata.js`, `appleLogin.js`, `captcha.js`, `Verifica.jsx`, `public/verifica.html`, `ProtectedRoute`, `consenso.js`, `Consenso.jsx`, `informativa.js`, `public/privacy-policy.html` | `accesso.md` |
| `RicercaCoach.jsx`, `ricercaCoach.js`, `dialogoRicerca.js`, `useDettatura.js`, Edge Function `ricerca-coach` | `ricerca.md` |
| `extra.js`, `extra/*.js`, `useExtra.js`, `avvisiExtra.js`, `useAvvisiExtra.js`, `Extra.jsx`, `ExtraUI`, `DagliExtra`, `Libreria.jsx` (il menù del coach), le voci Extra e Libreria della `Navbar` | `extra.md` |
| `kmScarpe.js`, `scarpeDb.js`, `scarpaCompletamento.js`, `useScarpaCompletamento.js`, `Scarpe.jsx`, `DettaglioScarpa.jsx`, `ScarpeUI`, `RigaScarpa`, `RigaScarpeCoach`, `caratteristicheScarpa.js`, `fotoScarpa.js`, `FotoScarpa`, `ModelloScarpa.jsx`, `ModelloScarpaUI`, `FoglioModelloCatalogo`, `Scarpa3D`, `funzioniApp.js`, `useFunzione.js`, `SoloSeAccesa`, `tools/scarpe/` | `scarpe.md` |
| `sfidaTeam.js`, `membriTeam.js`, `teamDb.js`, `useSfidaCompletamento.js`, `sfidaCompletamento.js`, `RigaRisultatoSfida`, `gruppiTeam.js`, `GruppoUI`, `ElencoGruppi`, `FoglioAssegnaGruppo`, `SceltaWorkout`, `FoglioModificaTeam`, `CardInvitoTeam`, `useSfideAtleta.js`, `Team.jsx`, `MieiTeam.jsx`, `SchedaTeam.jsx`, `InvitoTeam.jsx`, `DettaglioSfida.jsx`, `TeamUI`, `FoglioNuovoTeam`, `FoglioInvitaTeam`, `FoglioNuovaSfida`, `send-reminders/team.ts`, `tools/verifica-team.sql` | `team.md` |
| `useDispositivi.jsx` (Garmin e Apple Watch nel profilo e in Impostazioni), `collegaOrologio.js`, `CollegaOrologio` (la schermata «Collega il tuo orologio»), `garmin.js`, `FoglioGarmin`, Edge Function `garmin-auth` e `garmin-webhook`, `_shared/garmin*.ts`, `workoutGarmin.ts`, `blocchiHyrox.ts`, `garminTraining.ts`, Edge Function `garmin-training`, `rigaOrologio.js`, `RigaOrologio`, `attivitaGarmin.ts`, `abbinaGarmin.ts`, `garmin-webhook/attivita.ts`, `attivitaGarmin.js`, `CardDaGarmin`, `RigheGarmin`, `FoglioAttivitaGarmin`, `giornateGarmin.ts`, `garmin-webhook/giornate.ts`, `recuperoGarmin.js`, `CardRecupero`, `send-reminders/testi.ts`, il ramo `fleofit://garmin` di `DeeplinkHandler`, `dettagliGarmin.ts`, `compattaCorsa.ts`, `programmaCorsa.ts`, `unisciDati.ts`, `garmin-webhook/dettagli.ts`, `corsaGarmin.js`, `components/corsa/`, `FoglioCorsaGarmin`, `demoCorsa.json` | `garmin.md` |
| `SaluteAllenamenti.swift`, `saluteAllenamenti.js`, `appleWatch.js`, `FoglioAppleWatch`, Edge Function `apple-attivita`, `_shared/appleWatch.ts`, `_shared/completaAttivita.ts`, `apple_attivita`, `apple_giornate`, la sezione Apple Watch della policy | `apple-watch.md` |
| `previsione.js`, `stimaWorkout.js`, ogni durata o carico | `carico-e-durata.md` |
| `Recap*.jsx`, `recapAllenamento.js`, `gradimento.js` | `recap.md` |
| animazioni, `index.css`, `Apertura.jsx`, modali, `Navbar.jsx`, `aptica.js` | `movimento-e-aptica.md` |
| policy, cron, backup, bucket, Edge Function, push, note vocali | `database.md` |
| `android/`, plugin nativi, emulatore, `MainActivity.java` | `android.md` |
| `SceneDelegate.swift`, `FleoBridgeViewController`, plugin dell'app iOS | `app-store.md` (§9-foto-ocr) |
| un archive o una risposta ad App Store, `ios/`, `Info.plist`, entitlements | `app-store.md` |
| test, lint, `src/test/`, ambiente di prova, navigazione e tasto indietro | `qualita-e-test.md` |
| `useDesktop.js`, `BarraAlta` (era `BarraLaterale`), `HomeCoachDesktop`, `CalendarioTeam`, `calendarioTeam.js`, `cosaGuardare.js`, `CreaWorkoutDesktop`, `AtletiDesktop`, `ArchivioDesktop`, `tabellaAtleti.js`, ogni cosa della versione desktop (solo coach) | `../piano-web-desktop.md` |
| `Landing.jsx` (due versioni dei testi, dietro `registrazione_aperta`), `Landing.css`, `LandingApp.jsx`, `ETICHETTA_ENTRA` di `testiBenvenuto.js`, `landingDati.js`, `src/assets/landing/`, `tools/landing-schermate/` | `landing.md` |
| `cestino.js`, `cestinoDb.js`, `Cestino.jsx`, `CestinoUI`, `FoglioRipristino`, il trigger `cestino_copia`, `tools/verifica-cestino.sql`, il testo della conferma di eliminazione nella scheda | `cestino.md` |
| `centro.js`, `centroDb.js`, `centroSettimana.js`, `centroAtleta.js`, le tabelle `centro_*`, `tools/verifica-centro.sql`, `tools/prova-centro/`, `Centro.jsx`, `CentroAtleta.jsx`, `components/centro/`, `HomeOCentro`, `CorniceFoglio`, `useMieiCentri.js`, `useCentroAtleta.js`, `demoCentro.js`, `invitoCentro.js`, `EntraCentro.jsx`, `send-reminders/centro.ts`, la voce del centro in Libreria e `BarraAlta`, il ramo `?lezione=` di `WorkoutDetail`, la Home del centro (`homeCentro.js`, `visualeHome.js`, `useVisualeHome.js`, `HomeCentro`, `HomeCentroUI`, `FogliLezione`, `SwitchVisuale`, il selettore in `HeaderCoach`) | `centro.md` |
| `duplicaSettimana.js`, `mosseSettimana.js`, `bozzaSettimana.js`, `dateAssegnazione.js` (anche degli Scheletri), `FoglioDuplicaSettimana`, la modalità «Ritocca» di `CreateWorkout` (`?bozza_settimana=`), il modo `mosse` di `ai-workout` (`eserciziAmmessi.ts`) | `duplica-settimana.md` |
| `preparaWorkout.js`, `controlloFrase.js`, `bozzaWorkout.js`, `trascrizioneCoach.js`, `FoglioPreparaWorkout`, `_shared/iaJson.ts`, il modo `piu` di `ai-workout` | `prepara-workout.md` |
| `statisticheUso.js`, `avvioStatistiche.js`, `motoreStatistiche.js`, `attrito.js`, `useImbuto.js`, `categoriaStatistiche.js`, il modo a secco, la bozza della policy sulle statistiche | `statistiche-uso.md` |
| `medaglie.js`, `medaglieDati.js`, `useMedaglie.js`, `components/medaglie/`, la voce Medaglie del profilo, la fila in Home | `medaglie.md` |
| `challenge.js`, `challengeDb.js`, `challengeSesso.js`, `Challenge.jsx`, `ChallengeStaff.jsx`, `components/challenge/`, `LogoChallenge`, `TimerChallenge`, `ChallengeTV`, `FineChallenge`, `demoChallenge.js`, `tools/logo-challenge.py`, `tools/verifica-challenge.sql`, `send-reminders/challenge.ts`, `_shared/challengeOrologio.ts`, il ramo challenge di `completaAttivita.ts` | `challenge.md` |
| `scheletri.js`, `scheletriDb.js`, `riproposta.js`, `assegnaRiproposta.js`, `segnoScheletro.js`, `sorelle.js`, `guidaScheletri.js`, `guidaVista.js`, `Scheletri.jsx`, `ScheletroModifica.jsx`, `Riproponi.jsx` (la schermata «Assegna»), `MeseRiproposta` (il mese: lista sul telefono, colonne «Sett. N» e trascinamento sul PC), `components/scheletri/`, `Modelli.jsx`, `ModelliUI`, `strutturaAllenamento.js`, la tabella `RITOCCHI` di `CreateWorkout`, `tools/verifica-scheletri.sql` | `scheletri.md` |
| `Tutorial.jsx`, `CorniceTutorial`, `Fumetto`, `CartaTutorial`, `HomeEsempio`, `capitolo1.js`, `capitolo2.js`, `caricaCapitolo.js`, `tutorial.js`, `tutorialVisto.js`, `tutorialEventi.js`, `useTastoGuida.js`, `GuideAvvio.jsx`, `atletaEsempio/` (Marco), `PillolaEsempio`, ogni `data-guida` | `tutorial.md` |
| merge, `main`, Vercel | `branch.md` |
| dove sta un file e a cosa serve | `struttura.md` |
| le funzionalità per sommi capi | `funzionalita.md` |
| le novità che aprivano questo file fino al 07/10/2026 | `novita.md` |
