# FLEOFIT — Cose da fare

> 🧩 **Dal 02/10/2026 un backlog solo per le app native**, branch `app` (iOS + Android). Le voci
> Android stanno nella sezione 🤖; tutte le altre valgono per il codice condiviso o per iOS.

> 🔒 **Note vocali in un bucket privato (07/12/2026, segnata IMPORTANTE dal committente, in sospeso)**,
> voce 10 della tabella sotto e `docs/memoria/database.md`. `voice-notes` è pubblico: chi ha il link
> ascolta l'audio, senza login e per sempre. Soluzione: bucket privato + URL firmati, salvando nel
> database il percorso e non il link. Serve un sì (congelamento: bucket e policy su `storage.objects`),
> la conversione dei link già salvati in `athlete_workouts.voice_note_url`, e due tempi: prima una
> versione che usa gli URL firmati, poi, quando le app vecchie sono sparite, si chiude il bucket.
> `athlete-photos` può restare pubblico. Non partire finché il committente non la riapre.

> 🏁 **PUSHFIT CHALLENGE (14/12/2026)**, `docs/memoria/challenge.md`. L'app è fatta, la migrazione è **scritta, non applicata**
> (ventiquattresima eccezione). Passi del committente, in ordine: (1) sì esplicito e applicazione a mano di
> `supabase/schema/challenge_2026-12-14.sql` (controllando l'URL del progetto `riyqtcssllupakjtoehj`);
> (2) `tools/verifica-challenge.sql` senza `FALLITO`; (3) pubblicare `send-reminders`, `garmin-webhook`, `apple-attivita`;
> (4) `challenge` a `admin` e prova sul telefono, sulla TV e sull'orologio; (5) Hyrox al Garmin per tutti (`garmin_hyrox`
> a `tutti`), se non già fatto; (6) dopo la prova, la soglia giusta in `challenge.soglia_sospetto_s`; (7) `challenge` a `tutti`.
> La voce sulla classifica è già in `public/privacy-policy.html` (versione del 14/12/2026): arriva sul sito con il prossimo `app:main`.

> 💳 **Dopo la registrazione aperta (09/12/2026)**, `docs/memoria/accesso.md`: (1) un **paywall** per coach e centro
> (oggi l'IA dei coach nuovi la accende a mano un admin con «IA abilitata»); (2) il **«cambio piano»** dal profilo
> dell'atleta (da atleta libero a coach, o a un altro coach) senza passare dal codice. Non partire senza il committente.

> 🏟️ **Centro: box, palestre e studi (05/12/2026)**, `docs/memoria/centro.md`. Fatto il piano 1
> (migrazione, logica pura e accesso ai dati), il piano 2 e il piano 3. Da fare:
> (1) ✅ migrazione applicata e verificata in produzione il 05/12/2026 (con la correzione della data); (2) ✅ piano 2 (titolare e coach) fatto il 05/12/2026;
> (3) ✅ `centro_coach_2026-12-05.sql` (l'elenco dei coach del centro) applicata e verificata il 05/12/2026;
> (4) ✅ piano 3 (atleta) fatto il 05/12/2026; ✅ `send-reminders` pubblicata il 05/12/2026 (controllare nei log il `morning` del 06/12);
> (4-bis) ✅ piano 4 (ingresso col link, scadenze, uscita, atleti e inviti del titolare) fatto il 05/12/2026; ✅ `send-reminders` pubblicata il 05/12/2026 (versione 81, la push «Abbonamento in scadenza» al titolare il giorno stesso; controllare nei log il `morning` del 06/12); ⏳ **provare sul telefono** il link del centro con e senza account;
> (4-ter) ✅ minori della revisione del piano 4 sistemati il 05/12/2026 (`docs/memoria/centro.md`, «Ingresso, scadenze e uscita»);
> (5) prima di accendere `centro` per tutti / prima della release: un centro di prova per `demo@fleofit.it`, così il revisore App Store lo vede. Spec: `docs/superpowers/specs/2026-12-05-centro-design.md`.
> (6) ⏳ **Orario guidato (11/12/2026)**: avvio guidato, lezioni singole, chiusure, annullamento per tutti. L'app è fatta;
> (a) ✅ `supabase/schema/centro_orario_2026-12-11.sql` **applicata a mano dal committente l'11/12/2026** (ventitreesima eccezione);
> ✅ `tools/verifica-centro.sql` passata l'11/12/2026 (casi 25–32 compresi); ⏳ resta da provare l'app sul telefono;
> (b) ✅ `send-reminders` **pubblicata l'11/12/2026** (versione 86, modo `lezioni_annullate`, su richiesta del committente).
> Le classi singole si accumulano senza pulizia, e le app sugli Store le vedono in Classi: da rivedere prima di accendere `centro`.
> (6) prima di accendere `centro`: il coach di un centro **senza atleti personal** non deve vedere «Invita» nella pagina Atleti
> (21/12/2026, `docs/memoria/atleti.md`, «Invita un atleta»), come già non vede «Genera» in Impostazioni (`soloCentro` di `Settings.jsx`).
> Fare il controllo una volta sola, condiviso dalle due pagine (oggi è scritto dentro `Settings.jsx`).

> 📺 **TV nuova (26/11/2026)**, `docs/memoria/scheda-workout.md` (9-tv-carosello). Da fare: (1) provarla
> sulla TV 4K vera e col telefono vero (locandina, pausa dopo il Cash In che finisce con Avanti, persone);
> (2) la pausa cambia il timer sul telefono, quindi arriva con la prossima versione sugli Store; (3) **la
> TV in verticale**: il bottone per ruotare è stato tolto, serve un disegno dedicato. Ritorno alla TV di
> prima: `docs/superpowers/plans/2026-11-26-tv-redesign-ritorno.md`.

> 🔗 **Link d'invito che apre l'app (16/11/2026)**, `docs/memoria/accesso.md`. Restano due gesti
> (l'ID App Store è messo): (1) pubblicare su
> `main` perché il sito serva `/.well-known/apple-app-site-association`; (2) la prossima build iOS
> porta l'entitlement *Associated Domains* (controllare la capability sull'App ID). Su Android,
> `PLAY_STORE_PUBBLICATO = true` quando l'app è sul Play Store.

> Stato al **22 settembre 2026**. `npm test` → **1025** · `npm run lint` → **41**.
> ⭐ Il 22/09 è nato il **recap post-allenamento** (CLAUDE.md §9-quadragies): chiudere un
> allenamento apre quattro schede in stile storie — la seduta appena fatta, la settimana,
> l'andamento a otto settimane, il prossimo passo — con gli stati per il primo allenamento
> di sempre e per chi non ha ancora niente in programma. Le schede **avanzano da sole**
> come in una storia, si tocca a destra e a sinistra e si tiene premuto per fermarle. Ne escono la voce **54** (un
> difetto che il recap ha reso visibile e che non era suo, **chiusa il 23/09**) e la
> voce **55**.
> 🔴 **Il 20/09 App Store ha respinto la 1.0 (5) con TRE rilievi**, e **due si chiudono
> su App Store Connect, non qui**: sono le voci **8**, **9** e **10** della tabella sotto, e
> senza di esse la build successiva viene respinta uguale con il codice perfetto.
> Il terzo — **2.5.1**, HealthKit linkato al binario senza una funzione primaria che lo
> giustifichi — è **chiuso il 21/09**: Apple Health tolto da tutte e cinque le porte
> (CLAUDE.md §9-quatertricies). Ne esce la voce **50**.
> 🔴 Prima della prossima build restano **due gesti a mano**, le voci 4-bis e 6 qui sotto:
> senza codici invito nelle note per App Review, il revisore che prova Sign in with Apple
> — cioè la correzione che gli hai promesso — **non entra**.
> 🔴 Il 02/09 App Store ha respinto la 1.1.0 (3) sulla **4.8 — Login Services**, e il 03/09
> è nato **Sign in with Apple** accanto a Google, che resta (CLAUDE.md §9-sexvicies).
> ⚠️ Restano **due passi da fare a mano** prima della build: sono la voce 5 qui sotto.
> ⭐ Il 02/09 è nato il **modello predittivo del carico** (§9-quatervicies): il builder dice
> quanto pesa la seduta, il foglio di assegnazione cosa fa a chi la riceve. Fasi 1 e 2
> chiuse (27-quinquies), le 3 e 4 aperte. 🔴 Ne è uscita la voce **40**: i due stimatori di
> durata del progetto divergono dell'**89%** su un «For Time».
> ⭐ Il 01/09 è nato il **report settimanale del coach** (`/report`), primo schermo
> riservato al coach e prima volta che l'app dice chi scaricare e chi caricare: #27 chiuso
> nella parte che i dati permettono (CLAUDE.md §9-vicies).
> ⭐ Il 04/09 è stato rifatto l'**accesso** (CLAUDE.md §9-septvicies): via il bivio «Accedi /
> Nuovo Utente», il codice invito diventa il passo 2 e lo si chiede solo a chi serve. 🔴 Il
> vicolo cieco vero stava in `App.jsx`: chi entrava con Apple o Google senza profilo — il caso
> normale di un nuovo invitato — riceveva «Accesso Negato» e il codice non gli veniva **mai**
> chiesto. Ne escono le voci **47**, **48** e **49**.
> Undici schermate rifatte su design di Claude Design: le due Home (atleta il 26/08, coach il
> 27/08), **Crea Workout** il 27/08, la **scheda del workout** e la **scheda atleta** il 28/08,
> l'**archivio**, la **rubrica atleti** e il **calendario** il 31/08, le **impostazioni** il
> 01/09, più il foglio **«Genera con IA»** il 28/08: CLAUDE.md §9-octies, §9-nonies,
> §9-undecies, §9-duodecies, §9-terdecies, §9-quindecies, §9-sedecies, §9-septdecies,
> §9-octodecies e §9-duoetvicies.
> Ultimo commit `5d10ad1` su `ios-version`; il lavoro del 02/09 non è ancora committato. Aggiornare questo file quando una voce si chiude o
> se ne apre una nuova. Ogni voce dice *cosa*, *perché conta* e *cosa la blocca*:
> senza il perché, fra sei mesi nessuno saprà se vale ancora la pena.
>
> Contesto tecnico completo: [CLAUDE.md](CLAUDE.md) · Verità di prodotto:
> [PRODUCT.md](PRODUCT.md) · Design system: [DESIGN.md](DESIGN.md)


## ⏳ Prepara workout con IA — accendere e provare (09/12/2026)

`ai-workout` col modo `piu` è **pubblicata** (09/12/2026, versione 51). Resta l'interruttore
`prepara_workout`, **spento** finché la riga in `funzioni_app` non c'è: metterla a `admin` (SQL in
`docs/memoria/prepara-workout.md`), provare dall'app con 7 workout misurando il tempo, poi `tutti`.
La riserva Groq col prompt lungo non è stata provata (limite di token al minuto del piano gratuito).

## 💡 Passaggio a Claude — unire le catene dell'IA (09/12/2026)

Il committente passerà a Claude a consumo. `_shared/iaJson.ts` è già il punto unico per i modi
nuovi (`piu`), ma `mosse`, il ramo per categoria di `ai-workout` e la trascrizione hanno ancora
la loro catena Gemini → Groq. Al passaggio vanno portate lì (e `daRipiegare`/`messaggioErrore`
spostate in `_shared`). La trascrizione resta a Gemini/Whisper: Claude non ascolta l'audio.

## 💡 Team nel profilo dell'atleta (03/12/2026)

Il committente vuole Team **dentro il profilo** («Le mie cose»), come le Scarpe. Oggi
l'atleta lo apre da Impostazioni → «I miei team» (con l'interruttore `team` acceso).
La voce «Extra» della barra è già stata tolta (`docs/memoria/extra.md`).

## 💡 Calendario del telefono — collegarlo dal profilo (03/12/2026)

Il profilo dell'atleta ha «App e dispositivi connessi» con la riga **Calendario**
spenta («Presto»). Intenzione del committente: collegare gli allenamenti al
calendario del telefono, **iPhone o Android secondo il dispositivo**
(`Capacitor.getPlatform()`).
✅ **Il collegamento c'è** (03/12/2026): riga «Calendario del telefono» nel gruppo
Calendari di `/profile/dispositivi` (tolta da Impostazioni), calendario «PUSHFIT»
scritto dall'app con `@ebarooni/capacitor-calendar`, niente web
(`docs/memoria/impostazioni.md`, «Calendario del telefono»). ✅ Provato su iPhone.
**Manca**: la prova su Android (prima del Play Store) e la prossima versione sugli
Store. L'invito in Home la prima volta è rimandato.
`docs/memoria/scheda-atleta.md`, «9-dispositivi-connessi».

## ⏳ Promemoria notifiche — provare sul telefono (19/11/2026)
Arriva con la 1.2.5. Prove del committente, su iPhone e Android:
1. Account atleta senza notifiche (permesso mai chiesto), con un workout assegnato: apri l'app → compare «Non perderti un allenamento»; «Attiva» → richiesta del sistema → le push arrivano.
2. Permesso negato prima: il bottone dice «Apri Impostazioni», si aprono quelle dell'app; attivate e tornati nell'app, il foglio non torna.
3. Coach: assegna un workout → «Sappi quando si allenano».
4. «Non ora» → non ricompare per 3 giorni; tasto indietro di Android = «Non ora».
Testi da confermare. Dettagli in `docs/memoria/impostazioni.md`.

## ⏳ Scheletri — applicare la migrazione e provare sul telefono (16/12/2026)
Codice, test e migrazione pronti sul branch `scheletri` (non unito ad `app`; `docs/memoria/scheletri.md`).
Restano: (1) controllare l'URL del progetto (`riyqtcssllupakjtoehj`) e applicare a mano
`supabase/schema/scheletri_2026-12-16.sql`; (2) `tools/verifica-scheletri.sql` nel SQL editor; (3) prove sul
telefono: la guida (si apre da sola, «Salta», Android indietro), il mese, «Assegna», «Per tutto il gruppo»;
(4) unire il branch ad `app` e un `app:main` perché il backup notturno salvi `scheletri`; (5) l'interruttore
parte su `admin`: accenderlo per tutti solo dopo le prove. 💡 Minori rimandati (elenco in `scheletri.md`, «Rimandati»):
casi in più in `verifica-scheletri.sql`, `modificato_at` senza trigger, testo della push per più settimane,
sovrascrittura fra pagina e builder da due dispositivi, margine dell'avvio (4,3 KB dai 700).
💡 **Calendario del coach affollato dalle copie**: un invio a un gruppo di 10 mette 10 voci uguali nello stesso
giorno del mese del coach, e la lettura del mese non ha `range` (si ferma a 1000 righe di PostgREST). **Perché**:
con gli scheletri un coach arriva a centinaia di workout al mese. Da raggruppare per `invio`/giorno/seduta del
segno (`segnoScheletro.js`), una voce con «a 10 persone»; da decidere col committente come si apre.

## ⏳ Cestino dei workout — applicare la migrazione (serve il sì) (19/11/2026)
Codice, test e migrazione pronti (`docs/memoria/cestino.md`). Restano: (1) il **sì** del
committente e l'applicazione di `supabase/schema/cestino_workout_2026-11-19.sql`; (2)
`tools/verifica-cestino.sql` nel SQL editor; (3) un `app:main` perché il backup notturno salvi
`cestino_workout`. 💡 Dopo: gli audio delle note vocali dei workout eliminati restano orfani
nel bucket (serve l'API Storage, una Edge Function: stesso problema di
`delete_expired_voice_notes`, `database.md`).

## ⏳ Team di atleti — accendere e provare sul telefono (09/11/2026)
✅ Migrazione applicata e `tools/verifica-team.sql` pulita il 09/11/2026 (decima eccezione, CLAUDE.md §0-bis); il
codice è su `app`, nascosto dall'interruttore `team` (spento). **Perché conta**: senza push l'invito non arriva.
✅ `send-reminders` pubblicata il 09/11/2026 (versione 72). Resta, in ordine (`docs/memoria/team.md`): `team` su
`admin` e prova del lato coach (su `admin` niente push e l'atleta non vede i Team) → `tutti` e prova del lato atleta
su iPhone e Android (push dell'invito ad app chiusa, deep link, tasto indietro, campo del tempo).

## 💡 Team — fase B: il risultato dall'orologio
Quando Garmin sarà attivo per tutti, il risultato della sfida (tempo, distanza) si compila dall'attività abbinata
invece che a mano (`fonte` diversa da `manuale` in `team_risultati`). **Perché**: meno passi per l'atleta, valori
più affidabili. **Blocca**: Garmin per tutti (`docs/memoria/garmin.md`).

## 💡 Team — fase C: la classifica cumulativa
Oggi il confronto è per seduta, più testa a testa e vittorie. La classifica sul periodo (punti per posizione,
media dei distacchi, …) va decisa col committente: **i criteri non sono ancora scelti**.

## ⏳ Scarpe da corsa — applicare la migrazione (serve il sì)
`supabase/schema/scarpe_2026-11-02.sql` è scritta e **non applicata** (nona eccezione, CLAUDE.md §0-bis). Dopo il sì,
dal SQL editor, controllare con una lettura: 3 tabelle (`scarpe_catalogo`, `scarpe_atleta`, `scarpe_uso`), 6 policy,
`select count(*) from scarpe_catalogo` = **114**. Poi prova sul telefono (la fa il committente) e ingresso nella 1.2.3.
Da tracciare (`docs/memoria/scarpe.md`): `drop_mm` del catalogo tutti null, da compilare dall'app.
**Prima del sì alla migrazione**: controllare le due policy globali «consenti update a tutti» / «consenti delete a tutti»
su `storage.objects` (multi_coach §7), che annullerebbero le restrizioni del bucket `scarpe`. Dopo il sì caricare le **12 foto**
(9 ancora mancanti) da «Carica foto» o con `tools/scarpe/carica-foto.sh`.

## ⏳ Scarpe — sostituire le foto ufficiali dei marchi
Le 3 foto in `tools/scarpe/foto/` (e le altre da caricare) sono © dei marchi e **provvisorie**: sostituirle prima di mandare
ad App Store la versione che le mostra. Ricontrollare anche i dati dei 6 marchi presi da estratti (`tools/scarpe/LEGGIMI.md`).

---

## 📣 Messaggio a tutti — cosa resta (15/10/2026)

Codice scritto e committato su `app` (`docs/memoria/messaggi.md`). Restano, in ordine:
1. ✅ **Tabella `messaggi_coach` applicata il 15/10/2026** dopo il sì esplicito del committente; verificate le due policy (SELECT e ALL).
2. **Pubblicare `send-reminders`** (modo `broadcast`): colpisce anche la web app, quindi dopo la migrazione.
   🔴 **Cancello di rilascio**: niente `git push origin app:main` e nessun archive della 1.2.2 finché la tabella non è applicata **e** `send-reminders` non è pubblicata. Le entrate del coach sono sempre visibili: prima di quei due passi mostrerebbero una funzione rotta.
   ⚠️ Chi ha la **1.2.1** riceve la push, ma il centro notifiche taglia il messaggio a due righe (`line-clamp-2` in `Home.jsx`) e `/messaggi` lì non esiste: legge solo l'inizio di un messaggio lungo. L'uso vero comincia con la 1.2.2 nei negozi.
3. **Prove sul telefono** (del committente): push vera su iOS e Android, tocco sulla notifica → messaggio evidenziato, badge a zero aprendo la bacheca, foglio chiuso col tasto indietro su Android.
4. **Conferme di lettura**: rimandate di proposito.
5. **Chat con il singolo atleta**: ancora aperta, non è questa funzione.

---

## 👥 Più coach — cosa resta (16/10/2026)

> ✅ Migrazione applicata e le quattro Edge Function pubblicate il 16/10/2026. ⏳ Da fare: app
> nuova (web e Store) e prove sul telefono, **poi** il secondo coach in `staff`.

- 🟡 **Un coach può inserire una riga `athletes` con un `id` arbitrario** (`with check … or e_staff()`): se conoscesse l'id di un utente non ancora registrato, il trigger gli assegnerebbe quell'atleta. Teorico (gli id non sono esposti). Correzione: sul ramo staff, rifiutare un `id` che è in `auth.users`.
- 🟡 **`immediate`/`voice_note` di `send-reminders`** accettano ogni coach su qualunque `record_id`: un coach potrebbe far ripartire una push su un record di un altro coach. Limitare a `mio_atleta`.
- 🟡 **Cache offline non legate all'utente** (`fleofit_cache_all_aw_<id>`, `fleofit_cache_aw_*` in WorkoutDetail): su un telefono condiviso da due coach, il secondo vedrebbe offline le assegnazioni del primo. Chiave con l'uid, o pulizia al logout.
- 🟡 **Messaggi degli admin con l'app di oggi**: nascono `miei` e gli atleti non li vedono in bacheca, finché non esce l'app con la scelta «Tutti gli atleti».

- 🔴 **La Live Coach Cam è filtrata solo nella VISTA.** Il canale di presenza `global_live_workouts` è uno per tutta l'app e ogni client autenticato può entrarci: la Home di un coach mostra solo i suoi atleti (`liveVisibili` in `Home.jsx`), ma un client modificato vedrebbe chi si allena e il titolo della seduta di tutti. La correzione vera sono i **canali privati** con la **Realtime Authorization** di Supabase (policy su `realtime.messages`), da fare insieme a WorkoutDetail, che oggi fa `track` sul canale pubblico anche nelle versioni già sugli Store.

---

## ⌚ Garmin — cosa resta (29/10/2026)

Fasi 0 (collegamento), 1 (attività), 2 (recupero) e 3 (Corsa all'orologio) **attive in prova** e
provate dal committente con l'atleta di prova: `docs/memoria/garmin.md`.
1. **Verifica del recupero** (30/10): sonno e HRV della notte e i 30 giorni di storico in
   `garmin_giornate`; se lo storico non arriva, log di `garmin-auth` al ricollegamento.
2. **Uscire dalla prova**: *Partner Verification* nel portale Garmin. Prima prova il 29/10:
   ✅ Endpoint Setup e HTTP; ❌ Endpoint Coverage (HRV e sonno senza dati nelle 24 ore: appena
   accesi) e ❌ Active User (serve **2 utenti** con dati nelle ultime 24 ore, ce n'è 1) → serve un
   **secondo atleta di prova** con il suo account Garmin, aggiunto a `GARMIN_ATLETI_PROVA` → rifare
   «Refresh Tests» → richiesta di produzione a Garmin → svuotare `GARMIN_ATLETI_PROVA` →
   etichette privacy e note per il revisore nella versione App Store che porta Garmin (la 1.2.3?).
   La policy va su `main` (`app:main`, solo su richiesta) prima di aprire a tutti.
3. ⌚ **Hyrox all'orologio: ripreso il 10/12/2026**, codice scritto (Training API, «cronometro guidato»):
   da pubblicare `garmin-training`, secret `GARMIN_HYROX_PROVA`, prova sull'orologio, poi `garmin_hyrox` a
   `tutti` (`docs/memoria/garmin.md`, «Fase 3-bis»). ⏳ 16/12/2026: deciso per tutti, script
   `tools/garmin-hyrox-interruttore.sql` da eseguire a mano. ⏸️ **Il Gym all'orologio resta IN PAUSA** (decisione
   del 29/10/2026): va pensato come tradurre le serie nei passi di Garmin; si riprende con
   brainstorming → spec → piano.
4. 🏃 **La corsa nel dettaglio (01/12/2026)** — codice scritto, spento (`funzioni_app.corsa_garmin`
   assente). Perché conta: l'atleta rivede la corsa km per km nel recap e il coach vede se le
   ripetute sono state fatte al passo chiesto. Passi del committente, in ordine
   (`docs/memoria/garmin.md`, «La corsa nel dettaglio»): (1) **sì al testo della policy** e
   pubblicarla con `app:main` (solo su sua richiesta) **prima** del portale; (2) deploy di
   `garmin-webhook` e `garmin-auth` (`--no-verify-jwt`); (3) riga `corsa_garmin` in `funzioni_app`
   a `admin`; (4) portale Garmin: «ACTIVITY - Activity Details» sullo stesso indirizzo del webhook;
   (5) una corsa vera, controllo della riga e dei log; (6) `corsa_garmin` a `tutti`; (7) etichetta
   privacy di App Store Connect e dichiarazione Garmin. Con il sì alla policy va allineata anche
   la frase «Non le tracce GPS dei percorsi.» di `FoglioGarmin.jsx`.
5. Piccole: un'attività cancellata su Connect resta da noi (il webhook non gestisce le
   cancellazioni); la push «Registrato da Garmin» non è arrivata sull'app di Xcode (da capire se
   arrivano le altre); «punteggio» del sonno da aggiungere alla policy (testo pubblico: serve un sì).

---

## ⏱️ Timer sul blocca schermo e Dynamic Island — PRIMA VERSIONE FATTA (29/10/2026)

✅ Il 29/10 il committente ha scelto il design A «Anello» e ha chiesto la Live Activity vera:
switch in Impostazioni, domanda la prima volta, estensione `FleoTimer`
(`docs/memoria/scheda-workout.md`, 9-live-activity). **Da provare su iPhone via Xcode.** Resta:
1. ✅ **Il passo successivo col telefono bloccato** (29/10, seconda prova): lo mette in onda il plugin
   nativo da un programma mandato dal JS, con l'app sveglia in background via audio. Da riprovare
   sul telefono. La push ActivityKit dal server (punto 2b qui sotto) resta l'alternativa se la
   revisione App Store rifiutasse l'audio in background.
2. I bottoni **Pausa / Passo** nella Live Activity (App Intents, iOS 17+).
3. Il **widget quadrato** della Home (disegnato in `tools/design-dynamic-island/design-a.html`).
4. **Android**: notifica fissa con cronometro (punto 3 qui sotto).

La valutazione di partenza, per memoria:

Cosa si sa già:
1. **Cosa serve**: un *Widget Extension* nuovo in Xcode (SwiftUI + ActivityKit), la chiave
   `NSSupportsLiveActivities` in `Info.plist` e un plugin dell'app (come `LettoreTesto.swift`) che il
   timer chiama per aprire, aggiornare e chiudere l'attività. iOS **16.1+** (oggi l'app parte dalla
   15.0: sotto la 16.1 semplicemente non c'è); la Dynamic Island solo da iPhone 14 Pro in su, sugli
   altri si vede il riquadro del blocca schermo. È lavoro nativo vero: si prova solo su un iPhone.
2. **Il legame col blocco**: la Live Activity **non tiene sveglia l'app**. Però un conto alla
   rovescia scritto come «finisce alle 10:42:30» (`Text(timerInterval:)`) lo fa scorrere iOS da
   solo, anche con la webview sospesa: il numero sul blocca schermo resta giusto. Il limite è il
   **cambio di passo**: finito il passo, l'attività non sa passare al successivo finché qualcuno non
   la aggiorna. Tre strade: (a) mostrare solo il passo in corso e, scaduto, «riapri l'app»;
   (b) aggiornarla con delle **push ActivityKit** a ogni cambio di passo, mandate da una Edge
   Function che conosce la sequenza (FCM le supporta; serve il token dell'attività, e il cron o
   una coda per i tempi); (c) tenere viva l'app in sottofondo con la modalità `audio` — **da
   scartare**: App Review la respinge se l'app non riproduce audio vero (2.5.4), e riaprirebbe il
   problema della musica fermata.
3. **Android** (regola dei tre bersagli): l'equivalente è una notifica fissa con cronometro alla
   rovescia (`setUsesChronometer` + `setChronometerCountDown`) da un servizio in primo piano; su
   Android 16 le «Live Updates». Stesso limite del cambio di passo.
4. Dopo il 29/10 la **TV conta da sola** (`statoTV`): la Live Activity non serve più a non far
   fermare la TV, serve all'atleta che guarda il telefono bloccato.

---

## 📷 TV con il QR — da provare (30/10/2026)

Fatto e verde nei test (`docs/memoria/scheda-workout.md`, 9-tv-qr), ma **mai provato su un telefono vero**:
1. **Fotocamera su iPhone** (`npm run ios`) e **su Android** (`npm run android`): inquadrare il QR di `/tv`,
   QR estraneo, permesso negato.
2. **`./gradlew assembleDebug` sul PC** (sul Mac non c'è JDK): conferma gli import dello scanner Google e il
   meta-data `com.google.mlkit.vision.DEPENDENCIES` = `barcode_ui` aggiunto al manifest (30/10, mai compilato).
3. Far leggere al committente i testi nuovi di `FoglioCollegaTV` (elencati nel file di memoria).
3-bis. **Scelta del workout dal QR (02/11/2026)**, da provare su un telefono vero: (a) **avvio a freddo con l'app chiusa**
   (se il link non arriva a `/collega-tv/...`, riserva `App.getLaunchUrl()`); (b) app **in background**; (c) link
   inquadrato **su una pagina workout** (`chiedi=1`: compare «Vuoi mandare in TV questo?»); (d) inquadrare il QR
   con il timer in corso: il timer non si azzera. Ritorno: `docs/superpowers/plans/2026-11-02-tv-qr-scelta-workout-ritorno.md`.
4. 🔴 **Decisione del committente: quando fare `app:main`.** Nelle app 1.2.2 già sugli Store il QR della TV
   inquadrato con la **fotocamera di sistema** apre l'app e la manda a `/login` con un errore falso (chiude
   anche un timer in corso): il rimedio (`eLinkDellaTV`) arriva solo con la 1.2.3. Pubblicare `/tv` con il
   QR sul sito prima che la 1.2.3 sia diffusa espone il difetto a chi inquadra con la fotocamera invece che
   dal foglio «Trasmetti in TV».

## ⏸️ In stand-by — da ricordare al prossimo aggiornamento App Store

> **Consenso privacy, policy nuova e mail automatica dei cambi di policy** (14/10/2026).
> Progetto scritto e approvato nella sostanza: `docs/superpowers/specs/2026-10-14-consenso-privacy-design.md`.
> Fermo per decisione del committente finché non sono scelti **nome e dominio** (servono a
> mittente Resend, indirizzo della policy, registrazione Apple per il relay delle email).
> ✍️ **27/10/2026: la policy è scritta** (`public/privacy-policy.html`, anche a `/privacy`; italiano più
> inglese per il Garmin Connect Developer Program, con IA sui dati di salute). Sul sito solo dopo
> `app:main`. Scritta già per la **programmazione automatica con IA** (design del 26/10:
> questionario, infortuni con consenso separato, metodo del coach, allarmi, fornitori Claude /
> Gemini a pagamento / Groq, mai piani gratuiti). Prima di pubblicarla vanno rese vere le
> promesse: niente Gemini gratuito con dati veri (`ai-workout`, riserva di `ricerca-coach`, #62),
> i tre consensi in app — il **primo è fatto il 27/10** (schermata dopo l'accesso, ritiro in
> Impostazioni; nella 1.2.3 e sul sito al prossimo `app:main`), gli altri due arrivano con
> questionario e Garmin. Resta in stand-by la mail automatica dei cambi di policy. (Regione Supabase verificata il 27/10: **Ireland**, UE — la policy è giusta.)
> 📌 **Nella 1.2.3**: App Store Connect → Privacy dell'app → URL dell'informativa →
> `https://fleofit.vercel.app/privacy` (con la 1.2.2 in revisione non si cambia senza una versione nuova).
> 🔴 Motivo per cui conta: linea guida Apple **5.1.2(i)** — note degli atleti mandate a IA di
> terze parti (Groq, Gemini) senza informativa né permesso esplicito. Chiude anche la #47.

## 🔒 Captcha sul login (Cloudflare Turnstile) — da valutare, NON accendere dal pannello (26/11/2026)

> ✅ **09/12/2026: il codice c'è** (registrazione aperta al lancio, per atleti e coach). L'app manda il
> token in tutte le chiamate protette; la checklist di accensione è in `docs/memoria/accesso.md`,
> «Il CAPTCHA all'accesso». Mancano: site key vera, `verifica.html` su `pushfit.it`, prova su
> iPhone e Android, 1.2.8, adozione, e solo dopo l'accensione nel pannello.

> **Cosa**: la protezione captcha di Supabase Auth (Dashboard → Authentication → Attack Protection,
> `https://supabase.com/dashboard/project/riyqtcssllupakjtoehj/auth/protection`) con Cloudflare
> Turnstile. Ferma i bot su registrazione, login con password e reset password.
> 🔴 **Non accenderla dal pannello prima del codice**: da acceso Supabase rifiuta ogni `signUp`,
> `signInWithPassword` e `resetPasswordForEmail` senza `captchaToken`, e oggi l'app non ne manda
> nessuno (`Login.jsx`, più il `signInWithPassword` di `Settings.jsx`). Si bloccherebbe il login con
> email e password sul sito **e su tutte le app già sugli Store**, che non si possono correggere.
> **Perché oggi non serve**: la registrazione è già chiusa dal codice invito, Supabase ha i suoi
> limiti sulle richieste ripetute, e gli utenti sono pochi e conosciuti. Diventa utile se compaiono
> account `auth.users` che nessuno ha creato, mail di reset a raffica o login sospetti.
> **Come si farebbe, in quest'ordine**: (1) widget Turnstile nel login e `captchaToken` passato alle
> tre chiamate; provarlo anche su iOS e Android, dove l'app non gira su un dominio normale
> (`capacitor://localhost`, `https://localhost`) e Turnstile vuole l'elenco dei domini permessi;
> (2) una release su entrambi gli Store; (3) aspettare che quasi tutti abbiano aggiornato;
> (4) solo allora accendere il captcha nel pannello. Da verificare se vale anche per
> `signInWithIdToken` (Apple) e per OAuth (Google).

## ✅ Prima della submission App Store — i tre controlli sono chiusi

> Chiusi il 26/08/2026. Restano qui, barrati, perché **vanno rifatti a ogni build
> nuova**: sono controlli sul binario, non sul sorgente, e il sorgente giusto non
> garantisce il binario giusto. Il comando per rifarli tutti è più sotto.

| # | Cosa | Perché |
|---|---|---|
| ~~1~~ | ✅ **CHIUSO il 26/08/2026.** `aps-environment = production`, `get-task-allow` assente, bundle id senza il suffisso `.dev`. Verificato sull'`.ipa` esportato con `tools/verifica-ipa.sh`, non sul sorgente | L'archivio dichiara `development` ed è **normale**: è firmato col profilo di sviluppo del team, ed è l'*export* che rifirma con quello di distribuzione. Guardare l'archivio non risponde alla domanda |
| ~~2~~ | ✅ **CHIUSO il 26/08/2026.** Tutte e cinque le email di `ADMIN_EMAILS` sono nel binario spedito, `demo@fleofit.it` compresa | È il controllo che è mancato a maggio e che ha causato il rifiuto 2.3.1(a). ⚠️ In un'app Capacitor il bundle sta in `App.app/public/assets`, **non** nella radice del `.app`: cercare nel posto sbagliato dà un falso negativo, ed è successo |
| ~~3~~ | ✅ **CHIUSO il 26/08/2026.** `demo@fleofit.it` assegna un workout, provato dall'app. È il rilievo che ha causato il rifiuto **2.3.1(a)** di maggio: l'account dato ad Apple era inerte | Il gesto attraversa **tre porte distinte**, tutte verificate anche sul database vivo: INSERT su `athlete_workouts` (`with_check`), il `.select('id')` sulle righe inserite (`qual`) e `send-reminders` mode `immediate` (`_shared/admin.ts`). Falliscono in modi diversi: errore a schermo → l'INSERT; workout assegnato ma nessuna push → `send-reminders`; nessun errore ma niente in tabella → il `.select`. Query in `tools/verifica-revisore.sql` |
| 4 | **`npm run ios`** (build + sync) prima di **qualunque** compilazione da Xcode, non solo prima dell'archive | Xcode compila `ios/App/App/public`, che è una copia del bundle: senza sync costruisce con il codice della sincronizzazione precedente. Successo il 26/08/2026 — una funzione appena rimossa continuava a comparire nell'app, e sembrava che la modifica non avesse funzionato. Lo script `npm run ios` esiste per questo |
| 5 | 🔴 **Sign in with Apple: capability sui DUE App ID + Client IDs su Supabase** — Apple Developer → Identifiers → `it.federicoleo.fleofit` **e** `it.federicoleo.fleofit.dev` → spunta *Sign In with Apple*; poi Supabase → Authentication → Providers → Apple → Enable, **Client IDs** = `it.federicoleo.fleofit,it.federicoleo.fleofit.dev`, **Secret Key vuoto**; poi in Xcode → Signing & Capabilities → + Sign in with Apple, su Debug e Release; e **Product → Clean Build Folder** prima di ricompilare | Senza, il bottone c'è e il login non entra — ed è **esattamente il rilievo 4.8 che ha causato il rifiuto del 02/09**, con in più l'aggravante di un percorso che al revisore si rompe in faccia. Il `.dev` serve perché in Debug l'app gira con quel bundle id, e sul nativo il destinatario del token è il bundle id: dimenticarlo dà un errore che sembra di Apple e viene da Supabase. ⚠️ NON servono Services ID né chiave `.p8`: quelli sono per il flusso web (CLAUDE.md §9-sexvicies) |
| 4-bis | ⚠️ **Generare un codice invito attivo** (Impostazioni → Codici invito) | Rilevato `codici_attivi = 0` il 26/08. La registrazione è chiusa per scelta: senza codice valido il `ProtectedRoute` fa signOut verso `/login?error=unauthorized`. Un revisore che provasse a registrarsi come atleta verrebbe espulso senza spiegazione, e "flusso che non funziona" è il genere di rilievo che ha prodotto il 2.3.1(a). Costa un minuto |
| 6 | 🔴 **Note per App Review: quattro o cinque codici invito ATTIVI, elencati** — «To test Sign in with Apple, use invitation code XXXXXXXX. Registration is invite-only.» | Il revisore testerà **esattamente** Sign in with Apple, perché è il rilievo 4.8 del 02/09. Con «Nascondi la mia email» Supabase gli crea un utente **nuovo**: niente riga `athletes`, niente codice, e `ProtectedRoute` lo porta al passo dell'invito. Senza un codice in mano, la correzione che gli hai promesso **non lo fa entrare** — ed è un secondo rilievo 4.8, il peggiore possibile. ⚠️ **Più di uno**: i codici sono monouso, quindi se prova anche Google il secondo tentativo trova il codice bruciato e vede lo stesso errore di un codice inesistente (la RLS non distingue i due casi, CLAUDE.md §9-septvicies) |
| ~~8~~ | ✅ **CHIUSA il 21/09/2026**, verificata sull'anteprima della pagina del prodotto: la sezione **«Dati utilizzati per monitorarti» non esiste più**, zero righe su nove portano «Si utilizzano a scopo di monitoraggio», e le nove tipologie sono tutte ancora dichiarate — **«Salute» compresa**, che era la cosa da non toccare. Era: **Privacy dell'app → Tipologia di dati → Modifica su *Nome* e su *Indirizzo email*** → ultimo passo del flusso, *«utilizzate i nomi/gli indirizzi email a scopo di monitoraggio?»* → **«No»** → **Pubblica**. Poi rispondere nel **Resolution Center** che l'app non traccia su nessuna piattaforma. ⚠️ Il bottone finale si chiama **Pubblica**, non Salva: va sulla scheda pubblica subito. 🔴 **«Salute» non si tocca**: la fascia cardio BLE trasmette `heartRate` nel payload Realtime verso TV e Live Coach Cam, quindi è raccolta vera — toglierla sarebbe una sotto-dichiarazione, cioè un 5.1.2 peggiore | È il rilievo **5.1.2(i)** del 20/09, e nel repository non c'è niente da correggere: l'app **non traccia** — nessun SDK pubblicitario, nessun IDFA (zero `ASIdentifierManager`/`AdSupport` nei plugin), nessun `NSUserTrackingUsageDescription`, Firebase presente solo come `FirebaseMessaging` con `IS_ANALYTICS_ENABLED = false`. A mentire sono le etichette, dove qualcuno ha spuntato *tracking* su Email e Nome. ⚠️ **Aggiungere l'ATT è la correzione sbagliata**: un permesso che non serve a niente è a sua volta un rilievo (CLAUDE.md §9-quatertricies) |
| ~~9~~ | ✅ **CHIUSA il 21/09/2026**, verificata sul pannello: *Verifica dell'età* → **NO**, *Controlli parentali* → NO, e le due righe *Social media* che erano **vuote** ora dicono NO. Classificazione invariata a **16+**, che è la prova che a tenerla alta erano le due voci sotto «Capacità» (voce 51) e non questa. ⚠️ Entra in vigore **con la prossima versione**: lo dice la testata di Informazioni sull'App. Era: **Informazioni sull'App → Età consigliata → Classificazioni per età dell'app → Modifica → Parte 1: caratteristiche → Controlli in-app → «Verifica dell'età» da SÌ a NO** (è il nome italiano di *Age Assurance*; *Controlli parentali* è già su NO), poi Avanti fino in fondo e Salva | È il rilievo **2.3.6** del 20/09. L'app non ha né PIN, né limite di tempo, né verifica dell'età: `athletes.birth_date` scrive «29 anni» nella scheda, non sbarra niente. Un minuto di lavoro, e senza non si passa |
| 10 | ✅ **Descrizione, parole chiave e testo promozionale già puliti** (verificato sul pannello il 21/09/2026: zero «Apple Health» / «Salute») — restano da guardare a occhio i 4 screenshot. ⚠️ Su Apple Developer → Identifiers → `it.federicoleo.fleofit` togliere la capability **HealthKit** | Il 2.5.1 dice *«as well as any references … from the app or its metadata»*: una descrizione che promette una funzione che non c'è più è per giunta un **2.3.1**. La capability sull'App ID non basta a far respingere la build — l'entitlement lo chiede il progetto, e non lo chiede più — ma toglierla è l'unico modo di essere certi che non rientri da una rigenerazione del profilo. ⚠️ Invalida i profili esistenti: con la firma automatica Xcode li rigenera, e serve un **Clean Build Folder** |
| 7 | ⚠️ **`./tools/verifica-ipa.sh` — ora ha i controlli 7, 8 e 10** su Sign in with Apple | Il 7 verifica l'entitlement **sull'ipa esportato**: la capability va abilitata sull'App ID, e se sta solo su `it.federicoleo.fleofit.dev` non sopravvive alla rifirma di distribuzione — il bottone resterebbe in pagina e il login fallirebbe **solo in produzione**, cioè solo per il revisore. L'8 verifica che il codice nativo del plugin sia dentro il binario: il conflitto SPM lo lascia fuori in silenzio (CLAUDE.md §9-sexvicies). Il **10**, aggiunto il 21/09, cerca **quattro** tracce di HealthKit — entitlement, chiavi `NSHealth*`, `otool -L` e la scritta «Apple Health» nel bundle web: un plugin ancora in `Package.swift` linka il framework anche senza una riga di codice che lo chiami, e lì lo vede solo `otool` |

**Come si rifà tutto**, quando ci sarà una build nuova. L'export scrive su disco e
**non carica niente** (`destination = export`):
```bash
xcodebuild -exportArchive -archivePath <archivio.xcarchive> -exportOptionsPlist tools/ExportOptions-AppStore.plist -exportPath /tmp/fleofit-export -allowProvisioningUpdates && ./tools/verifica-ipa.sh /tmp/fleofit-export
```

> ℹ️ **Il build number nel `pbxproj` non è quello spedito, e va bene così.**
> Con `method: app-store-connect`, `manageAppVersionAndBuildNumber` vale YES per
> impostazione predefinita: Xcode alza da solo il numero oltre l'ultimo presente su
> App Store Connect. Misurato il 26/08/2026: `pbxproj` = 3, archivio = 2, ipa = **4**.
> È la spiegazione dell'incremento "misterioso" del 24/08 annotato in CLAUDE.md §9-ter.

---

## 🤖 Android

| # | Cosa | Perché conta / cosa la blocca |
|---|---|---|
| A1 | **Riprovare su iOS le due correzioni di Android che toccano il codice condiviso**: gli ascoltatori nativi di `DeeplinkHandler` registrati una volta sola, e il marchio dell'apertura separato dal fondo ritagliato (CLAUDE.md §A.3 punti 2 e 6) | Provate solo sull'emulatore Android. Su iPhone la prima corregge un difetto vero (il tocco su una notifica gestito tante volte quante pagine si erano aperte); la seconda cambia la struttura dell'apertura, che va riguardata sul simulatore |
| A2 | **La tastiera su Android non è stata provata.** `Keyboard.resize: 'native'` è un'opzione solo iOS, e nel manifest non c'è `windowSoftInputMode` | I campi nelle modali devono restare sopra la tastiera e le barre ancorate in basso sparire mentre si scrive (`useTastiera`). Sull'emulatore la tastiera virtuale non compariva per `hw.keyboard=yes` (CLAUDE.md §A.2), quindi il comportamento vero non è ancora stato visto |
| A3 | **L'icona piccola delle notifiche è quella di default** | Android la vuole monocromatica: una a colori diventa un quadratino bianco nella barra di stato. «FLEOFIT» a 24dp non si legge: serve un simbolo (una «F»?), e la scelta è del committente. Poi `meta-data com.google.firebase.messaging.default_notification_icon` nel manifest |
| A4 | **Le push con l'app chiusa** e il tocco che porta al workout (`route`) | `google-services.json` c'è e il server non va toccato (CLAUDE.md §1.1), ma l'arrivo vero non è ancora stato provato |
| A5 | **Il tasto indietro riconosce solo le modali che si chiudono con il velo, una X «Chiudi» o un bottone «Annulla/Chiudi/Indietro/No»** | Provate «Assegna», la conferma di «Elimina» e il menu della scheda. Le altre ~37 modali (Home, Calendario, builder, Impostazioni) non sono state provate una per una: una che si chiude con un'altra parola resta aperta (ma la pagina non cambia) |
| A6 | **Provare su un telefono vero** | Come si sente la vibrazione (Android traduce tutto in impulsi fissi), qualità del microfono, push dopo giorni di inattività, margini di sicurezza dei fogli dal basso |
| A7 | **Pubblicazione sul Play Store** | Non esiste ancora niente: firma di rilascio (keystore), `versionCode`/`versionName` in `android/app/build.gradle`, scheda dello Store, modulo sulla sicurezza dei dati (l'equivalente delle etichette privacy di Apple: l'app **non traccia**, come verificato per iOS), classificazione dei contenuti. Prima della build di rilascio: il blocco `server` di `capacitor.config.ts` commentato, e il seme dell'ambiente di prova assente dal bundle (CLAUDE.md §9-quinvicies) |

---

## 🧊 Congelati fino all'approvazione App Store

> Regola 0-bis di [CLAUDE.md](CLAUDE.md): lo schema del database non si tocca finché
> l'app non è approvata. Il DB è uno solo e serve anche la web app in produzione,
> senza staging. **Le letture restano permesse.**

| # | Cosa | Gravità | Perché è congelato |
|---|---|---|---|
| 5 | `personal_records` è `ALL / authenticated / true`: qualunque utente loggato legge, modifica e **cancella i PR di tutti** | 🔴 | Restringere una policy è non additivo |
| 6 | `invitation_codes`: un anonimo con la anon key **enumera i codici validi** e si registra. La registrazione chiusa non è chiusa | 🔴 | Serve una funzione `security definer` che risponda sì/no senza esporre la tabella |
| 7 | `push_subscriptions`: la policy `Enable all operations` annulla in OR le due scritte correttamente. Ogni atleta legge **tutti i token push** | 🟠 | ⏳ **20/12/2026: migrazione scritta, da applicare** dopo l'app che usa `push_registra` (`supabase/schema/push_privato_2026-12-20.sql`, verifica `tools/verifica-push-tv.sql`) |
| 8 | `workouts`: `SELECT` pubblica. Chiunque abbia la anon key scarica **l'intera programmazione** | 🟠 | Limitata il 15/10 al workout di una sessione; ma chi ha un account mette in una sessione qualunque `workout_id`. ✅ **20/12/2026: applicata** dopo `app:main` (`supabase/schema/tv_privata_2026-12-20.sql`, verifica passata, TV provata): la TV legge solo il suo workout con un segreto, il telefono manda solo workout che può leggere |
| 9 | `tv_sessions`: `ALL / public / true`. Chiunque può sovrascrivere una sessione e **dirottare un cast** | 🟡 | Ristretta il 19/12 (`tv_sessions_2026-12-19.sql`, applicata). ✅ Tempo 1 del 20/12 applicato (stesso file del #8): niente accesso senza account. Tempo 2 (`tv_privata_tempo2_2026-12-20.sql`): niente accesso diretto nemmeno con l'account, quando le app fino alla 1.2.9 non sono più in giro |
| 9-bis | Tre funzioni mandavano più di quanto l'app mostra: `team_scheda` le date d'invito dei compagni all'atleta, `challenge_classifica` nomi e tempi anche a challenge spenta, con una chiave (`md5` dell'account) che riconosce una persona di cui si conosce l'id; `cestino_voci` tutto il testo delle note per mostrarne l'RPE. Le funzioni dei team erano chiamabili anche senza account | 🟡 | ✅ **Chiusa il 20/12/2026**: `supabase/schema/privacy_funzioni_2026-12-20.sql` applicata a mano dal committente, `tools/verifica-privacy-funzioni.sql` passata |
| 10 | I bucket `athlete-photos` e `voice-notes` sono **pubblici** — ⭐ **importante, in sospeso** (07/12/2026, nota in cima) | 🟠 | Passare a privato + URL firmati richiede di rigenerare gli URL già salvati in `athlete_workouts.voice_note_url` |
| 11 | `delete_expired_voice_notes()` fa `DELETE FROM storage.objects`: rimuove i metadati ma **non i byte**. I file restano orfani per sempre | 🟠 | Va riscritta usando l'API Storage. Conta se un atleta chiede la cancellazione dei propri dati |
| 12 | Il gestore `EXCEPTION WHEN OTHERS` della stessa funzione è **vuoto**: ogni errore sparisce in silenzio | 🟠 | Stessa funzione del punto 11 |
| 13 | Le liste admin sono **tre** (`src/App.jsx`, `supabase/functions/_shared/admin.ts`, policy RLS). Aggiungere un admin richiede tre modifiche coordinate | 🔴 | Il fix è `public.is_admin()` richiamata da tutte le policy: cambia le policy, quindi è congelato. **È il meccanismo che ha causato il rifiuto di maggio** |
| 14-ter | **«Atleta in pausa» è un marcatore in un campo di testo, non una colonna.** Lo stato vive nel prefisso `[PAUSA: yyyy-MM-dd]` di `athletes.notes` (la nota che il coach scrive per l'atleta), come l'RPE dentro `athlete_workouts.notes`. Funziona e si ripara da solo, ma è fragile in un modo preciso: la web app su `main` non conosce il marcatore, quindi **modificare la nota da lì cancella la pausa** e l'atleta ricompare fra quelli da chiamare | 🟡 | Serve `athletes.is_paused boolean default false` (e `paused_at`, se si vuole tenere il «dal»), cioè una migrazione. La conversione è meccanica: `src/lib/pausa.js` è l'unico punto che legge e scrive il marcatore. ⚠️ Il guasto è **visibile e non distruttivo** — l'atleta ricompare, si rimette in pausa con un tocco — al contrario dell'RPE, che invece si perde. Vedi CLAUDE.md §9-decies |
| ~~66~~ | ✅ **ATTIVA dal 09/10/2026**: tabella `note_estratte` applicata (eccezione alla regola 0-bis), Zero Data Retention su Groq, `estrai-note` pubblicata e provata su dati veri. Due correzioni nate dalla prova: note su allenamenti non completati, sensazioni su due livelli (seduta e parti, `VERSIONE 3`). Resta da leggere il DPA di Groq | ✅ | — |
| 67 | **«Dalle note» v2: dolori, sonno, stress.** Fuori dalla v1 per privacy (Apple e IA): sono la card più utile al coach, ma sono dati relativi alla salute | 🟡 | Dopo la #66 e un aggiornamento di informativa privacy ed etichetta App Store. Lo standard ha il campo `versione`: alzarlo fa rianalizzare tutte le note |
| 68 | **«Dalle note» non ascolta le note vocali.** Solo le note scritte vengono analizzate | 🟡 | Serve la trascrizione (Groq Whisper, come la dettatura del builder) prima dell'estrazione. Stessa verifica privacy della #66 |
| 14-bis | **«Feedback letto» è per dispositivo, non per account.** L'eroe «Feedback nuovi» della Home coach elenca le note vocali e le note con RPE che il coach non ha ancora aperto, e l'elenco dei già letti sta in `localStorage.fleofit_feedback_visti_<uid>`. Il coach che apre l'app da iPhone e poi dalla web app rivede lo stesso arretrato | 🟡 | `athlete_workouts` non ha nemmeno un `created_at`, quindi «nuovo» non può voler dire «arrivato dopo il tuo ultimo accesso». Servirebbe **una colonna** (`feedback_letto_at`, o una tabella di letture), cioè una migrazione. Vedi CLAUDE.md §9-nonies |
| 14-quinquies | **La card dell'invito non può dire il nome del coach.** L'artboard `Login.dc.html` 1b scrive «Federico Leo ti ha invitato su FLEOFIT»; il codice scrive «Il tuo coach ti ha invitato» e mostra il codice | 🟡 | `invitation_codes.created_by` è un id di `auth.users`, e chi non è ancora dentro non ha nessuna query che lo risolva in un nome: `athletes` si legge solo per la propria riga o da admin. Serve una funzione `security definer` che, dato un codice valido, torni il nome di chi l'ha generato — cioè una migrazione. ⚠️ Da non «risolvere» scrivendo il nome a mano: sarebbe un dato inventato sulla schermata che deve dimostrare di sapere chi sei, e il nome del coach è anche l'unica cosa che l'artboard mette lì per rassicurare. Vedi CLAUDE.md §9-septvicies |
| 14-sexies | **«Codice già usato» e «codice inesistente» sono lo stesso messaggio.** L'artboard li distingue («Questo codice è già stato usato · Ogni invito vale per un solo profilo»); il codice dice entrambi i rimedi in una frase sola | 🟡 | Non è copy: la policy che serve chi non è dentro filtra `is_active = true and used_by is null`, quindi un codice riscattato torna come risposta **vuota** esattamente come uno mai esistito. Distinguerli richiede una policy nuova o una `security definer`. ⚠️ Finché non si può, due rimedi in una frase sono meglio di uno indovinato: sbagliarlo manda l'utente a rifare una cosa che ha già fatto |
| 14 | Coda offline **last-write-wins**: un'azione accodata ieri sovrascrive un valore aggiornato oggi dalla web app | 🟡 | Risolverlo richiede un confronto lato server, quindi una migrazione |
| 14-quater | **«Manda promemoria» dalla Home coach**, il bottone previsto dall'artboard sugli atleti fermi. Oggi la riga apre la scheda dell'atleta e basta: il promemoria si manda a voce | 🟡 | Non è congelato dallo schema ma da qualcosa di simile. Il client **non può** inserire una riga in `notifications` per un altro utente (la policy è `auth.uid() = user_id`, ed è una di quelle scritte bene: non va allentata), e `send-reminders` non ha una modalità «promemoria a questo atleta». Aggiungerla significa **deployare una Edge Function condivisa con la web app in produzione** (§1.1), non modificare la UI. Va fatto quando c'è margine per verificare il deploy, non insieme a un rework grafico. Vedi CLAUDE.md §9-nonies |

---

## 🟠 Debito tecnico

| # | Cosa | Perché conta |
|---|---|---|
| 41 | **La cancellazione dell'account non tocca `auth.users`** — servirebbe una Edge Function nuova che chiami `supabase.auth.admin.deleteUser` con la service role key | Dal 09/09 il gesto è in Impostazioni, sopra «Esci» (5.1.1(v), CLAUDE.md §9-duoetvicies), e marca il profilo che poi sparisce in cascata dopo 7 giorni. Ma l'**identità** con cui si accedeva resta viva: chi si cancella e rientra con Apple o Google finisce sul passo del codice invito invece che su «questo account non esiste». Non è bloccato dalla regola 0-bis — non è schema — ma è un deploy, e va fatto con la cautela di `send-reminders`. ⚠️ Prima di scriverla, leggere cosa fa già `delete_expired_athletes()`, che **non è nel repository**: `select prosrc from pg_proc where proname = 'delete_expired_athletes';` |
| ~~54~~ | ✅ **La quarta copia dello stimatore di durata è uscita il 23/09/2026.** `weeklyStats.time` è `minutiSettimana`, la stessa funzione su cui è costruito lo scarto stampato accanto — prima erano due scale, e la differenza fra le due era aritmetica giusta su informazione falsa. Misurato a schermo: **4876 → 105**, lo stesso numero del recap. 🔴 Con la copia sono uscite `weeklyStats.distance` e `.reps`, che **non li leggeva nessuno** ed erano l'unica ragione dei due parser locali: 118 righe → 43. ⚠️ Nella stessa passata l'RPE medio della settimana è passato a `rpeDichiarato`, che è ciò che lo rende uguale a quello del recap e della scheda. `calcolaStatistiche` (i numeri del COACH) ha ancora il guardiano inerte e resta la decisione di prodotto di §9-octies. CLAUDE.md §9-quadragies | — |
| 55 | ⚠️ **Il recap post-allenamento non si può riaprire.** Si vede una volta sola, nell'istante del completamento: chi lo salta per sbaglio o chiude l'app non ha nessun gesto per tornarci | Nessun blocco tecnico — `RecapDati` si monta con la sola riga dell'assegnazione e fa da sé le sue letture. Serve decidere **da dove**: la voce più ovvia è il menu della scheda di un allenamento già chiuso, accanto a «Condividi come storia». ⚠️ Non metterlo nella Home: lì sarebbe una destinazione in più su una pagina che ne ha appena tolte tre (§9-octies) |
| 57 | **I workout salvati prima del 05/10/2026 non hanno il codice in coda al titolo** (`EM+FT 55′ @8`, CLAUDE.md §9-terquadragies) | Rimandato dal committente il 05/10/2026. Ognuno prende il codice al primo salvataggio dall'app, ma l'archivio resta a metà finché non lo si fa. È una **scrittura** su `workouts.title`, non schema, quindi la regola 0-bis non la blocca — ma il database è quello di produzione, condiviso con la web app: lanciarla solo con il via del committente. Si fa in due passi: si calcolano i titoli nuovi con `codiceWorkout` + `unisciCodice` **dopo** `separaCodice` e si mostrano al committente, poi si scrive. ⚠️ I titoli scritti a mano si tengono: si aggiunge il codice e basta |
| 42 | **Un test è INSTABILE nella suite intera** — `PrevisioneBuilder › colloca la seduta fra quelle che il coach scrive di solito` | Caduto una volta il 09/09/2026 dentro `npm test` e passato da solo e nelle esecuzioni successive. ⚠️ **Successo di nuovo il 23/09/2026**, e stavolta il nome non è stato catturato — l'output mostrava solo «1 failed | 1020 passed», e tre esecuzioni successive sono tutte verdi. Quindi non è dimostrato che sia lo stesso test: quel che si sa è che **la suite intera fallisce a intermittenza circa una volta su cinque**. Chi ci mette mano parta catturando il nome (`npx vitest run --reporter=verbose 2>&1 | tee`), perché senza quello non c'è niente da riprodurre Un test che fallisce a intermittenza è peggio di uno che manca: la prima volta lo si guarda, la seconda lo si rilancia, la terza si smette di credere alla suite intera. Da riprodurre isolando l'ordine di esecuzione (`--sequence.seed`) prima che diventi rumore di fondo |
| ~~43~~ | ~~**Due modali «Sei sicuro?» scritte a mano non hanno NESSUNA animazione**~~ ✅ **Chiuse il 22/09/2026** — ed erano **dodici**, non due: il conteggio guardava le «Sei sicuro?», ma in `WorkoutDetail.jsx` e `AthleteDetail.jsx` ogni dialogo centrato aveva `animate-in` (zero CSS) e il vocabolario di prima del rework. Tutti e dodici hanno velo che sfuma e carta sollevata; i tre che parlano all'utente anche bolla, tipografia e bottoni. `grep -c "animate-in"` su quei due file → **0**. CLAUDE.md §9-undequadragies | — |
| ~~44~~ | ~~**Restano modali con la stessa entrata morta**~~ ✅ **Chiuso il 22/09/2026** — `Home` (3), `CreateWorkout` (3 + il picker esercizi a schermo intero, che ha preso `sheet-in`), `Settings`, `RpeModal`, `CustomDatePicker`. **Nessuna modale centrata del progetto entra più con una classe che non esiste.** Ne è nato `CARD_BASE` per lo spettatore «LIVE», che ha un bordo rosso di STATO e con `CARD` non lo avrebbe mai sovrascritto (terza comparsa della trappola di `CARTA_RIGA_BASE`). ⚠️ Il cursore di `RpeModal` è stato verificato nel browser — non dedotto: il rettangolo che legge è quello VISIVO, quindi la scala dell'entrata non lo falsa. CLAUDE.md §9-undequadragies | — |


| # | Cosa | Dimensione | Note |
|---|---|---|---|
| ~~15~~ | ✅ **`HyroxBlock` memoizzato il 26/08/2026** | I nove gestori erano arrow inline che catturavano `blocks` e `idx`, quindi `React.memo` da solo non avrebbe saltato nulla. Il contratto ora passa `block.id` e il padre usa `useCallback([])` con aggiornamenti funzionali. ⚠️ Il decimo gestore instabile non era nell'elenco: `onReorder` di `useTouchDrag`, da cui dipende `getTouchHandlers`. Misurato: digitare 8 caratteri nel titolo faceva 8 render sprecati per blocco, ora 0. Coperto da 5 test su `CreateWorkout` **vero**, con 5 mutazioni |
| ~~15-bis~~ | ✅ **`RunningStepRow` memoizzato il 26/08/2026** | Misurato: 7 caratteri nel titolo = 7 render sprecati per fase, ora 0. ⚠️ A differenza di `HyroxBlock` il **contratto non è cambiato**: passava già l'indice a `onMoveUp` e `step.id` a `onRemove`, quindi bastava stabilizzare i gestori. I 16 test sul contratto sono rimasti verdi senza una modifica, ed è la conferma che l'asimmetria fra i due componenti è voluta |
| 16 | **41 problemi di lint** (erano 164 il 25/08) | poco | 15 `no-explicit-any` nelle due Edge Function (le uniche `.ts`: tipizzarle davvero richiede i tipi Deno), 4 `react-refresh/only-export-components` — chiedono di spezzare `App.jsx` e `CreateWorkout.jsx` per separare context e costanti dai componenti — e 23 `react-hooks`, che sono la voce 17 e **non vanno azzerate** |
| 17 | 23 segnalazioni `react-hooks` (erano 26) | **piccola, non grande** | ⚠️ **Voce riclassificata il 26/08/2026 dopo averle esaminate una a una.** Non erano 26 problemi: **3 erano difetti veri e sono chiusi**, gli altri 23 sono il pattern voluto, e "correggerli" scambia un avviso con un altro. La triage sta in CLAUDE.md §9-septies. Non trattarla come un refactor da fare: trattarla come un elenco già letto |
| ~~18~~ | ✅ **I colori di marchio sono in un posto solo** (26/08/2026). Erano 584 occorrenze di giallo, azzurro, magenta e viola sparse nel codice; ora sono **8 righe** — i token di `src/index.css` e le costanti di `src/lib/colori.js`. **Verificato cambiando due righe**: nel bundle prodotto non resta nemmeno un `#f1ba17`, né nel CSS né nel JS | I ~870 hex rimasti sono i grigi delle superfici e dei bordi, che in un rebranding **non cambiano**. Tokenizzarli darebbe leggibilità, non capacità: voce 18-bis |
| 23 | **Lo step 2 della corsa non è ridisegnato.** Il rework di «Crea Workout» del 27/08 copre lo step 1 (tutte e tre le categorie) e lo step 2 Hyrox; il builder Running ha preso la cornice condivisa — testata, card, barra fissa — ma non il modo di comporre le fasi, che usa ancora `ScrollPicker` | mezza giornata, dopo il design | L'artboard lo dice esplicitamente («fammi vedere lo step 2 della corsa», in fondo a `Crea Workout.dc.html`). Non è debito lasciato indietro: è il pezzo successivo, e finché non c'è, `ScrollPicker` resta vivo e usato — non è codice morto da rimuovere |
| ~~41~~ | ✅ **Un ambiente di prova esiste, dal 02/09/2026.** `npm run demo`: l'app intera su un Supabase finto in memoria (`src/supabaseDemo.js`), dati finti con date relative a oggi. Risolve — per lo sviluppo, non per il deploy — il problema che il progetto aveva da sempre: provare qualcosa voleva dire usare i dati veri degli atleti | ⚠️ NON sostituisce uno staging vero: non c'è Postgres, non ci sono le policy RLS, e le Edge Function non partono. Serve a **vedere e usare** l'app, non a validare query o permessi. CLAUDE.md §9-quinvicies |
| ~~40~~ | 🔴 **Due stimatori di durata che divergevano dell'89%.** ✅ **CHIUSO il 09/09/2026**, su decisione del committente e sul numero che ha scelto lui: **58**. `durataWorkout` non ha più una formula propria — per i blocchi Hyrox somma `durataBlocco`, quindi lo stimatore è **uno solo** e il totale in cima alla scheda è la somma dei blocchi che la scheda stampa uno per uno. I forfait dei cronometri liberi vivono in due costanti esportate (`MINUTI_GIRO_FOR_TIME = 15`, `MINUTI_GIRO_CASH = 5`). ⚠️ **La direzione è l'opposta di quella che questa riga proponeva**: la strada scritta qui era «tenere la stima per esercizio e i 15 minuti solo come ripiego», che avrebbe dato **24** minuti. Sommare gli esercizi misura il tempo in cui l'atleta si sta muovendo, non quello che passa nel box. ⚠️ **Prezzo, visibile in scheda**: un «For Time» dichiara 15 minuti a giro qualunque cosa contenga, e la barra proporzionale del riepilogo è quasi tutta sua. ⚠️ **E il carico previsto è salito con lui** (≈211 → ≈516 sullo stesso workout), perché è il prodotto durata × RPE: i numeri del modello predittivo vanno riletti una volta sul campo. CLAUDE.md §9-quatervicies | — |
| 53 | ⚠️ **iOS 27 non lancerà le app senza ciclo di vita a UIScene** compilate con l'SDK più recente (testuale da Apple). FLEOFIT lo ha adottato il 21/09/2026 (CLAUDE.md §9-sextricies) e la build **7** lo porta; la **6**, già in revisione, no — e su iOS 26 parte lo stesso, perché lì è solo una riga di log | Nessun blocco: fatto e verificato sul simulatore. Resta da sapere che il **controllo 12** di  lo protegge sul binario, ed è l'unico posto dove il difetto si vede prima di iOS 27 |
| 52 | **La fascia cardio BLE è uscita il 21/09/2026** (CLAUDE.md §9-quintricies), per decisione del committente: era in prova e costava due permessi di sistema davanti a un'app con tre rifiuti. Se un giorno torna, torna **intera** — plugin, chiavi `NSBluetooth*` in `Info.plist`, e la dichiarazione «Salute» che a quel punto diventa di nuovo obbligatoria perché il battito **viaggia** (payload Realtime verso TV e Live Coach Cam) | 🔴 Non si riattiva a metà: senza le chiavi d'uso iOS **termina il processo**, cioè un crash al primo tocco e non un rilievo. Il controllo **11** di `tools/verifica-ipa.sh` verifica che non ne resti traccia nel binario |
| 51 | ⚠️ **FLEOFIT è classificata 16+**, e non per il suo contenuto: nel questionario dell'età, sotto «Capacità», sono su SÌ *Accesso al web senza limitazioni* (l'app apre solo i link Instagram/Strava del profilo) e *Contenuti generati dagli utenti*, la cui definizione Apple richiede l'«**ampia distribuzione**» di contenuti — mentre qui note e vocali restano fra il coach e quel solo atleta. *Messaggistica e chat* = SÌ invece è corretto | 🔴 **Non si tocca finché il rifiuto non è chiuso.** Dichiarare UGC = NO su un'app con comunicazione fra utenti è il genere di risposta che Apple guarda da vicino: la **1.2** chiede moderazione, segnalazione e blocco a chi dichiara UGC, e FLEOFIT non ne ha. Da rivedere dopo l'approvazione, quando sbagliare costa un ciclo di revisione e non una quarta bocciatura |
| ~~47~~ | ✅ **CHIUSA il 27/10/2026.** Il benvenuto dice «Come usiamo i tuoi dati: informativa privacy» con il link vero (`public/privacy-policy.html`, anche a `/privacy`); «Termini» è uscito perché non esistono. `docs/memoria/accesso.md`, «Il consenso e l'informativa» | — | — |
| 48 | **Il passo 1 dell'accesso con email non è ridisegnato.** Il rework del 04/09 (CLAUDE.md §9-septvicies) copre il benvenuto e il passo 2 del codice; il form email ha preso la cornice condivisa — testata di passo, campi, CTA — ma non un disegno suo | mezza giornata, dopo il design | Il `dv-next` dell'artboard lo dà **esplicitamente** per il pezzo successivo («mostrami il form email (passo 1)»). Stessa scelta già fatta cinque volte: lo step 2 della corsa (voce 23), il pannello filtri dell'archivio (37), il foglio del giorno del calendario (40), la schermata dei codici invito (45), la modale «Nuovo Atleta» (39) |
| 49 | 🟠 **Chi entra con Apple o Google e non ha un profilo deve ritoccare il bottone dopo il codice.** Il passo 2 gli mostra l'invito accettato e gli ripropone lo stesso accesso di prima | mezza giornata, ma è una decisione di architettura | ⚠️ Non è un passaggio dimenticato: il codice si riscatta con una sessione (`Authenticated users can claim an invitation code`), e la sessione l'ha appena chiusa `ProtectedRoute` — che la chiude perché **senza profilo non si entra**, ed è ancora il punto che lo decide. Toglierlo vuol dire tenere la sessione viva e far chiedere il codice **dentro** il cancello, cioè rimettere mano al pezzo più delicato dell'app per risparmiare un Face ID. ⚠️ Da valutare solo dopo l'approvazione App Store, e con dei test sul cancello prima di toccarlo |
| 36 | **Il badge numerico sulla voce «Atleti» della tab bar non c'è.** L'artboard 2b di `Home Coach.dc.html` lo disegna (un `3` giallo in alto a destra dell'icona); il codice no | mezza giornata, ma prima va deciso cosa conta | ⚠️ Non è una dimenticanza. `Navbar` è renderizzata da `App.jsx` **fuori da ogni pagina**: non ha accesso ai dati, e l'unico candidato sensato — gli atleti che richiedono attenzione, cioè quelli fermi da 5+ giorni — costringerebbe a una query su **ogni** pagina dell'app per una decorazione. Le due strade: un context che la Home popola (il numero però resta vecchio finché non si passa dalla Home), o accettare la query. Finché non è deciso, meglio nessun numero che un numero che non significa niente — stessa regola di `rpeAtteso` che torna `null` invece di 5 |
| 35 | **Le card di allenamento della scheda atleta non sono ridisegnate.** Il rework del 28/08 (CLAUDE.md §9-terdecies) copre la cornice — identità, eroe, bento, righe apribili, barra fissa — ma `WorkoutEntryCard` e `TodayAthleteWorkoutCard` sono quelle di prima | mezza giornata, dopo il design | L'artboard `5c` disegna righe compatte (cerchio di stato, titolo, «mer 26 ago · 78 min · RPE 6», icona in coda). Quelle card però portano la modifica della nota, la nota vocale, l'eliminazione e il completamento con RPE: sostituirle con la riga dell'artboard **toglierebbe funzioni**, non solo pixel. È il pezzo successivo, non debito lasciato indietro |
| 37 | **Il pannello «filtri avanzati» dell'archivio non c'è.** L'artboard `1b` di `Archivio Workout.dc.html` disegna un'icona a cursori in alto a destra nella testata; il codice non la mette | mezza giornata, dopo il design | ⚠️ Non è una dimenticanza: il `dv-next` dell'artboard la dà **esplicitamente** per il pezzo di design successivo («aggiungi il pannello filtri avanzati che apre dall'icona in alto a destra»), quindi il pannello non esiste. Un bottone inerte **accanto a chip che filtrano davvero** è peggio che non averlo — si tocca, non succede niente, e i filtri che funzionano perdono credibilità. Stessa regola della voce 36. Da decidere prima: cosa filtrerebbe che i chip non filtrano già — l'intervallo di date e il numero di assegnati sono i due candidati veri |
| 38 | **L'archivio dell'atleta mostra lo stato, non l'esito.** La riga dice se un allenamento è completato con una spunta verde; l'artboard `1b` è disegnato per il coach e il suo `dv-next` chiede la vista atleta come pezzo successivo | 2 ore, ma dipende dalla voce 25 | La spunta è già più di quanto ci fosse (il contatore degli assegnati, che per l'atleta non ha senso ed è un dato che la sua query **non carica** nemmeno). Quello che manca è l'**esito** — RPE dichiarato, durata reale — e la durata reale non esiste in `athlete_workouts`: è esattamente il dato della voce 25, quindi la voce è bloccata dalla stessa migrazione congelata |
| 39 | **La modale «Nuovo Atleta» è rimasta quella di prima.** Il rework della rubrica del 31/08 (CLAUDE.md §9-septdecies) copre la cornice — testata appiccicata, chip di stato, righe con l'aderenza, fascia «Da richiamare», cestino come vista — ma il foglio che aggiunge un atleta ha ancora card centrata, bordo `#333` e bottone pieno in fondo | mezza giornata, dopo il design | ⚠️ È lo stesso caso già visto due volte: le modali della scheda atleta (voce 35) e il foglio «Genera con IA» prima del 28/08 — che è la prova che una superficie lasciata indietro **si nota sul telefono**, non leggendo il codice. Quando ci si mette mano, la forma giusta è il bottom sheet di `src/useBottomSheet.js`, non una nuova modale centrata. ⚠️ Questa modale non ha **nessuna** classe di animazione, quindi non è fra le 42 della voce 34: oggi compare di colpo, e non è un'entrata che non esiste ma un'entrata che non è mai stata scritta |
| 45 | **I codici invito non hanno una schermata propria.** Il rework delle Impostazioni del 01/09 (CLAUDE.md §9-duoetvicies) li fa scendere da card in cima alla pagina a una **riga con il numero** («3 attivi · 11 usati») che apre un bottom sheet; l'artboard `1b` di `Impostazioni.dc.html` disegna invece una schermata dedicata | mezza giornata, dopo il design | ⚠️ Non è una dimenticanza: il `dv-next` dell'artboard la dà **esplicitamente** per il pezzo successivo («mostrami la schermata Codici invito»), quindi la schermata non è disegnata. Stessa scelta già fatta tre volte — il pannello filtri dell'archivio (voce 37), il foglio del giorno del calendario (voce 40), il navbar di `Scheda Atleta.dc.html` (§9-quaterdecies): si implementa ciò che è disegnato, non ciò che è annunciato. ⚠️ Quando ci si mette mano, il numero della riga deve restare: la lettura dei codici avviene all'apertura della **pagina**, non del foglio, ed è quello che rende la riga più informativa della card di prima |
| 46 | **La riga «Ultimo export» sa solo di questo dispositivo.** `fleofit_ultimo_export` è una chiave di localStorage scritta quando l'export riesce: su un telefono nuovo la data non c'è, e la riga ripiega sulla descrizione | 2 ore, ma serve una colonna → congelato | ⚠️ Dire «esiste un backup del 28 ago» è un'affermazione diversa da «l'hai esportato il 28 ago da qui», e la prima richiede di registrare gli export nel database (regola 0-bis). Finché non si può, la memoria locale è la risposta onesta: non promette niente che non possa sapere. ⚠️ Da non confondere con il backup notturno di GitHub Actions, che è un'altra cosa e non passa da qui |
| 40 | **Il foglio del giorno del calendario non è un bottom sheet trascinabile.** Il rework del 31/08 (CLAUDE.md §9-octodecies) lo implementa come sezione sotto la carta del mese, che è **come l'artboard lo disegna**; l'analisi in testa allo stesso artboard lo descrive invece come «un pannello che sale dal bordo inferiore, agganciato alla griglia» | 2 ore | ⚠️ I due pezzi dell'artboard si contraddicono, e il `dv-next` scioglie il dubbio: «mostra il foglio del giorno come bottom sheet trascinabile» è dato **esplicitamente** per il pezzo successivo. Implementato com'è disegnato, non com'è raccontato — stessa scelta già fatta per il navbar di `Scheda Atleta.dc.html` (§9-quaterdecies). Quando ci si mette mano, la forma è `src/useBottomSheet.js`, non una copia (voce 33) |
| 41 | **Il calendario non ha la vista settimana con le ore.** Oggi c'è solo il mese: una giornata con tre sessioni si legge come tre segmenti in una cella da 43px, e a che ora siano non lo dice niente | dopo il design | È il primo dei quattro suggerimenti del `dv-next` di `Calendario.dc.html`. ⚠️ Prima va deciso **da dove verrebbe l'ora**: né `workouts` né `athlete_workouts` hanno un orario — solo una data. Una vista a ore su dati senza ore disporrebbe le sessioni a caso, che è peggio del mese. Richiede una colonna → congelato (regola 0-bis), oppure una vista settimana **senza** ore, che è un'altra cosa e va disegnata |
| 42 | **Il volume del mese non sa contare le corse a distanza.** La fascia del calendario scrive `≈11 h` invece di `11 h` quando qualcosa non è stimabile, e le corse definite in **distanza** («18 km») sono fra queste: non hanno minuti finché non si assume un passo | dipende dalla voce 24 | ⚠️ Non è un difetto del calendario, è lo stesso buco della voce 24 visto da un'altra superficie: `athlete_workouts` non registra quanto è durato davvero un allenamento. Il `≈` è la risposta onesta finché quel dato non c'è — dire «11 h» tondo, con sei corse dentro contate zero, sarebbe un totale parziale spacciato per completo. Un passo di riferimento per atleta lo risolverebbe, ma è un campo nuovo → congelato |
| 43 | **Due funzioni `rpeAtteso` diverse, con lo stesso nome e le stesse parole in pagina.** `src/lib/stimaWorkout.js` calcola la media di potenza delle intensità **dichiarate esercizio per esercizio** (CLAUDE.md §9-undecies punto 3) e alimenta il riepilogo del builder e della scheda. `src/lib/statistiche.js` parte invece da `sections.intensity` — l'intensità che il coach dichiara per il workout intero — e se manca ripiega su una **tabella per tipo di blocco** (`SFORZO_BLOCCO`); alimenta la Home atleta. Lo stesso workout può quindi dire due «RPE atteso» diversi in due schermate | mezza giornata, ma è prima una decisione di prodotto che un refactor | ⚠️ Non è un bug di uno dei due: sono due domande diverse a cui è stata data la stessa etichetta. Quella della Home vuole un numero **anche quando gli esercizi non dichiarano niente** (ha la tabella per tipo), quella del builder vuole dire `—` invece di inventare. Prima di unificarle va deciso **quale delle due vince**, e la risposta non è ovvia: `sections.intensity` è un dato vero scritto dal coach (CLAUDE.md §9-undecies punto 4), la media di potenza è una stima migliore ma resta una stima. ⚠️ Il rischio nel farlo: la Home mostra quel numero su ogni allenamento del giorno, quindi un cambio si vede subito su tutta la base |
| 24 | **La durata del builder è una stima, e i blocchi a cronometro libero non ne hanno una.** «For Time», «Interval», «Cash In» e «Cash Out» sono stimati dagli esercizi con tre costanti (3 s/rep, 25 s/100 m, 60 s per un esercizio senza misura) | 2 ore, ma serve il dato | ⚠️ Il modo giusto di tararle non è indovinare: `athlete_workouts` non registra quanto è durato davvero un allenamento, quindi **non c'è modo di verificarle contro la realtà**. Se un giorno si volesse, servirebbe una colonna → congelato (regola 0-bis). Fino ad allora l'interfaccia dice «stimata» e mostra «—» dove non sa, che è la risposta onesta |
| 34 | 🟠 **11 animazioni che non esistono, e NESSUNA è più una modale.** `animate-in`, `fade-in`, `zoom-in-[…]`, `slide-in-from-*` compaiono in **3 file** (`App.jsx`, `CreateWorkout.jsx`, `TVDashboard.jsx`) e generano **zero CSS**: vengono da `tw-animate-css`, che non è fra le dipendenze. ⚠️ **Rimisurate il 28/08/2026** — erano «54 in 14 file», il conteggio comprendeva commenti e test; il numero qui sono le occorrenze dentro una `className` (`grep -rn 'animate-in' src --include='*.jsx' --include='*.js' \| grep -v __tests__ \| grep className`). ✅ **Il 22/09/2026 sono uscite TUTTE le modali** (§9-undequadragies, voci #43 e #44): erano 41 in 10 file, restano **11 in 3**. Quel che resta non è un'entrata mancante ma una **decorazione morta** — sette contenitori che sfumano al cambio di `key` dentro `CreateWorkout`, l'onboarding di `App.jsx`, la TV — quindi la voce non morde più su niente che l'utente aspetti. Ed è la prova che la voce non è cosmetica: il difetto si è ripresentato identico tre volte, e ogni volta su una superficie che qualcuno stava guardando per altro | un'ora, o due minuti | Due strade opposte, e vanno scelte, non mescolate: **(a)** `npm i -D tw-animate-css` e un `@import` in `index.css` — due minuti, ma aggiunge una dipendenza e accende di colpo undici animazioni che nessuno ha mai visto, quindi va guardata una per una; **(b)** sostituirle con i keyframe di `src/index.css`, come già fatto per `.hero-transition` e `.sheet-in`. ⚠️ Se si sceglie (a), attenzione a `fill-mode-both` su qualunque elemento che riceva uno `style` inline: l'animazione vince sullo stile, ed è il difetto di CLAUDE.md §9-octies punto 1. Verifica dello stato attuale: `grep -c "animate-in" dist/assets/*.css` → 0 |
| 44 | 🟠 **L'attesa all'apertura è molto più corta, ma non è zero.** Il 31/08 sono cadute tre cause misurate (CLAUDE.md §9-noviesdecies): chunk della scheda da 480 a 68 KB, le due `select` di `ProtectedRoute` fuse in una, e la Home che si dipinge dalla cache. Avvio a freddo da ~5 giri di rete a 3, e con la cache i riquadri nascono pieni. Restano: **(a)** prefetch del chunk su `touchstart` delle voci di navbar; **(b)** uno scheletro al posto di `if (loading) return <div className="p-6 text-muted">Caricamento...</div>` in `WorkoutDetail` e `AthleteDetail`, le due pagine più aperte e le uniche due senza; **(c)** la stessa pittura-da-cache per la scheda, dove `fleofit_cache_w_<id>` esiste già e si legge ancora solo offline | (a) 1 ora · (b) 2 ore · (c) 2 ore | ⚠️ **Prima di rimetterci mano, leggere §9-noviesdecies**: leggendo il codice si arriva a due cause che NON esistono — lo splash di avvio fra le pagine e il fallback nero del `Suspense` — ed entrambe sono state escluse **per misura**. Quello che resta dell'attesa è quasi tutto il **cancello di autenticazione**: `getSession()` più la lettura della riga atleta devono finire prima che una qualunque pagina si monti, e accorciare quello vuol dire renderizzare la pagina prima di sapere chi è l'utente — che è una decisione, non un'ottimizzazione |
| 33 | **Il centro notifiche in `Home` ha la propria copia del bottom sheet.** Dal 28/08 esiste `src/useBottomSheet.js` — entrata animata, maniglia trascinabile, scorrimento della pagina bloccato con `position: fixed`, uscita — usato dal menu della scheda workout e coperto da 12 test | 1 ora | Non è pulizia: la copia in `Home` **non blocca lo scorrimento sotto**, che è uno dei tre difetti segnalati sul menu, e la sua entrata è scritta a mano con `transition` + `translate-y-full` (quella funziona). Cioè ha uno dei tre difetti segnalati, e nessuno se n'è accorto perché il foglio delle notifiche si apre e si chiude in fretta. È il caso `VoiceRecorder` in piccolo (CLAUDE.md §9 punto 1): due copie, una correzione, una sola aggiornata |
| 16-bis | **I beep del timer sono duplicati** fra `WorkoutDetail` e `TVDashboard`, e le scale di colore per intensità/RPE sono cinque funzioni in quattro file | 2 ore | Coda dell'estrazione del 26/08, che ha chiuso `VoiceRecorder`, `AudioVisualizer`, `RpeModal` e `CustomAudioPlayer`. Meno grave: i beep sono generati in-memory e non hanno mai avuto un bug, le scale colore sono cosmetiche |
| 18-bis | I grigi (`#2a2a2a`, `#333`, `#1e1e1e`, `#111`, `#222`, `#383838`, `#444`) sono ancora valori arbitrari, ~870 occorrenze | 1-2 giorni, bassa priorità | Non bloccano il rebranding: le superfici scure restano scure con qualunque marchio. Il guadagno sarebbe di leggibilità — `border-bordo` dice più di `border-[#333]` — e la possibilità di un tema chiaro, che però PRODUCT.md non prevede |
| 19 | Test sulle pagine: **le quattro pagine grandi sono coperte** | ✅ in gran parte | Il blocco non erano i finti `supabase` e router: era un **`localStorage` rotto in jsdom** più `registerPlugin` mancante nel finto `@capacitor/core`. Ora ci sono `src/test/fintoSupabase.js` (catena fluente via Proxy) e `montaPagina.jsx` (router + AuthContext veri). `CreateWorkout` e `Home` si montano davvero; da `WorkoutDetail` e `AthleteDetail` è stata **estratta la logica** in `src/lib/timerSequence.js` e `src/lib/statistiche.js`, dov'è testata. Dal 28/08 si montano anche `WorkoutDetail` (20 test, §9-duodecies) e `AthleteDetail` (14 test sulla scheda ridisegnata, §9-terdecies, più i 7 sulla pausa); dal 31/08 `WorkoutsArchive` (21 test, §9-sedecies), `Athletes` (21 test, §9-septdecies) e `Calendar` (21 test, §9-octodecies). Dal 01/09 anche la **grafica da storia** (9 test, §9-unetvicies) e `Settings` (17 test, §9-duoetvicies). **Restano fuori** PDF, la grafica IG della scheda, note vocali, Live Coach Cam, timer, e le modali di `AthleteDetail` (assegnazione, PR, modifica profilo) |
| 22 | **`calcolaStatistiche` conta un RPE inventato.** `parseNotesAndRpe` torna `{ rpe: 5 }` quando la nota non ha il marcatore `[RPE: n/10]`, e il guardiano `Number.isFinite(valore)` non protegge da niente: 5 è finito. Quindi ogni workout completato senza RPE entra nel **carico settimanale** e nella **distribuzione RPE** come se l'atleta avesse dichiarato 5 | 1 ora di codice, la decisione è più lunga | Trovato il 26/08/2026 scrivendo i test della Home. Lì è già corretto: `mediaRpeCategoria` usa il nuovo **`rpeDichiarato()`** di `src/lib/rpe.js`, che torna `null` quando il dato non c'è. Qui **non** è stato toccato di proposito: cambiarlo cambia i numeri su cui il coach decide se caricare o scaricare la settimana, e va deciso — un allenamento senza RPE deve pesare 5 o sparire dalla media? Le due risposte danno grafici diversi. ⚠️ **Dal 28/08 la scheda atleta NON eredita più il difetto**: la cella «Sforzo» passa da `sforzoNellaFinestra` di `src/lib/andamento.js`, che usa `rpeDichiarato`. Resta però nel **carico** (`load`) e nella `distribuzioneRpe` di `calcolaStatistiche`, cioè nelle barre dell'eroe — che quindi contano ancora un 5 inventato. Chiudere la voce vuol dire allineare quelle due, ed è la stessa decisione di prodotto |
| 20 | I due branch divergono di **49 / 70** | cresce in fretta | Erano 49/55 la sera del 25/08: **15 commit in più in un giorno**. Il travaso verso `main` sta avvenendo, ma molto più lentamente di quanto `ios-version` si muova. Vedi CLAUDE.md §1.1 |
| 20-bis | **14 vulnerabilità npm high/critical**, tutte preesistenti | da valutare | Scoperte il 25/08 installando le librerie di test, che non ne hanno introdotta nessuna. Le porta `@capacitor/cli` (`tar`, critical), `@capacitor/assets` (`sharp`), `vite`, `postcss`, `ws`, `tmp`. **Una sola tocca l'app spedita**: `react-router`, che è una dipendenza di runtime; le altre stanno nella catena di build e non finiscono nel bundle. Da guardare prima di alzare le versioni, non durante una revisione App Store |
| ~~21~~ | ✅ **Badge iOS centralizzato il 26/08/2026.** Erano **sette** punti (cinque in `Home`, uno in `App.jsx`, uno in `WorkoutDetail.jsx`), non nove. Ora c'è `src/lib/badge.js` e in `Home` **un solo effetto**: `unreadCount` non è più uno stato tenuto allineato a mano, è derivato da `notifications`, quindi la divergenza è impossibile per costruzione | ⚠️ **Resta da provare con una push reale**, che su build Debug non funziona per via del suffisso `.dev` nel bundle id (CLAUDE.md). I test coprono la logica, non la consegna |

---

## 📋 Su `main` (web app in produzione)

> ⚠️ **`main` NON è congelato**: fra il 24 e il 25 agosto ha ricevuto **8 commit**, cioè le
> correzioni fatte qui e riportate lì a mano una a una (backup del database e dei bucket,
> titolo facoltativo, accessibilità, notifiche di assegnazione, cestino degli atleti).
> Le tre voci qui sotto sono quelle che **non** sono state riportate, verificate su
> `origin/main` il 25/08. Prima di dire che qualcosa manca su `main`, fare `git fetch` e
> controllare: questo documento ha già sbagliato due volte su questo punto (CLAUDE.md §1.1).

| # | Cosa | Conseguenza |
|---|---|---|
| ~~21-bis~~ | ✅ **`processOfflineQueue` coperta il 26/08/2026**, e la copertura ha trovato un guasto: bastava un `null` nella coda — JSON valido, quindi `leggiCoda` lo lasciava passare — perché `action.type` lanciasse. Il ciclo moriva lì: la coda non si svuotava più, il workout valido che seguiva non partiva mai, e il banner «Sincronizzazione in corso…» restava a girare per sempre. Corretto: una voce irrecuperabile si scarta, una valida rifiutata dal server si tiene, e lo spegnimento del banner sta in un `finally` | Resta aperta la voce 14 (last-write-wins), che è congelata |
| 22 | **Zero occorrenze di `parseNotesAndRpe`** (riverificato il 25/08) | Se un atleta modifica una nota dalla web app, **l'RPE scritto dall'app iOS viene distrutto** e le statistiche ricadono in silenzio sul default 5. È l'unica voce di questo elenco che perde dati, e l'unica che si potrebbe chiudere in mezz'ora: basta retroportare `src/lib/rpe.js`, anche solo in lettura |
| 23 | Inter dichiarato e mai caricato (riverificato il 25/08: `src/index.css` di `main` dice ancora `font-family: 'Inter', sans-serif`) | La web app rende con un fallback di sistema arbitrario. Qui è già risolto: font di sistema espliciti |
| 24 | 172 `text-gray-500` a 3.45:1 (riverificato il 25/08: 172 su `main`, **0** qui) | Sotto il minimo AA per il testo |

---

## ✅ Difetti chiusi

| # | Cosa | Come |
|---|---|---|
| ~~31~~ | **Le note vocali registrate dall'app uscivano VUOTE** — un contenitore M4A di 557 byte, zero campioni. L'atleta vedeva la forma d'onda muoversi e alla riproduzione non sentiva niente. Preesistente e intermittente: nel bucket, note da 1-1,9 MB a giugno e luglio, e già il 22/08 un file pieno e uno da zero byte a un secondo di distanza | ✅ **Chiuso il 26/08/2026, confermato sul dispositivo.** I log hanno mostrato che il plugin nativo dichiarava successo e restituiva `{msDuration: 0, uri: ""}`. WebView e recorder nativo si contendono `AVAudioSession`: **su iOS ora si registra con `MediaRecorder`**, e il plugin resta come ripiego. Aggiunta una guardia: un file con `msDuration === 0` non viene più caricato in silenzio |
| ~~30~~ | **Il carico settimanale contava le distanze come minuti.** `parseTime` in `AthleteStatsTab` leggeva `400m` come **400 minuti**: una sessione di 6×400m valeva **40 ore** di allenamento e un carico di 19.272 contro un realistico ~250, schiacciando ogni altra barra del grafico. `5 km` faceva l'opposto, 5 minuti invece di 30. La stima corretta **esisteva già** nel codice, ma era irraggiungibile: veniva provata solo se `parseTime` tornava 0 | ✅ **Corretto il 26/08/2026.** Le distanze si riconoscono prima, così la stima viene usata davvero. È il gemello del #29, ma su un percorso diverso: rimuovere il timer dalla corsa non lo toccava. Trovato scrivendo i test sulle statistiche |
| ~~29~~ | **Il timer guidato sbagliava le fasi di corsa definite a distanza.** `parseDuration` toglie le lettere e legge il numero rimasto come minuti: `400m` → 24.000 secondi, cioè **6h40m**; una sessione di 6×400m produceva un timer che non avanzava mai. `5 km` faceva il danno opposto, 5 minuti | ✅ **Chiuso il 26/08/2026 rimuovendo il timer dagli allenamenti di corsa** (decisione del committente): le fasi si seguono con l'orologio, non con un conto alla rovescia. La regola sta in `haTimerGuidato()` — un punto solo, usato sia dal bottone sia dalla costruzione della sequenza. ⚠️ Due conseguenze volute: la **Live Coach Cam non vede più gli atleti che corrono** (la presenza è tracciata dentro `WorkoutTimer`), e il **cast su TV mostra il piano statico**, senza passo evidenziato |

---

## 💡 Idee di prodotto

> Dettagli e motivazioni nel report di analisi del 24/08/2026.

| # | Cosa | Blocco |
|---|---|---|
| 25 | **«Risultato», non solo «Fatto»** — capire quanto è stato fatto, non solo che è stato fatto: campi generati dalla struttura del workout, PR automatici, «l'ultima volta…». È la fondazione delle altre due | Richiede la tabella `workout_results` → congelato |
| 26 | **Hyrox Race Engine** — tempo di gara previsto e split obiettivo, dai risultati reali dell'atleta. Nessun competitor può copiarlo: nessuno ha insieme la programmazione del coach e il vocabolario Hyrox | Dipende dal 25 |
| ~~27-bis-atleta~~ | **Report del SINGOLO atleta.** ✅ **Fatto il 01/09/2026**: `/report/:id`, con il diario seduta per seduta, i **movimenti e i carichi usati** — che nell'app non esistevano da nessuna parte — le cinque settimane a confronto e le indicazioni per la successiva, ognuna con accanto il numero da cui esce. CLAUDE.md §9-vicies-bis | — |
| ~~27~~ | **Coach Copilot — digest settimanale.** ✅ **Fatto il 01/09/2026**: `/report`, riservato al coach, su due sole letture di tabelle esistenti. Aderenza sulla parte trascorsa della settimana, carico (minuti × RPE dichiarato) con il rapporto **acuto/cronico** sulle 4 settimane, **scarto fra RPE atteso e dichiarato** — i due numeri che l'app non aveva mai detto — verdetti per atleta e copertura della settimana successiva. CLAUDE.md §9-vicies | — |
| 27-bis | **Il report non si fa vivo da solo.** Oggi lo si apre dalla Home: una push del lunedì mattina («Il report della settimana è pronto: 2 da richiamare») lo renderebbe un'abitudine invece di una cosa da ricordarsi | Serve una modalità nuova di `send-reminders`, cioè il **deploy di una Edge Function condivisa con la web app in produzione** (§1.1). Stessa natura di #14-quater, non lo schema |
| ~~27-quinquies~~ | **Modello predittivo del carico — fasi 1 e 2.** ✅ **Fatto il 02/09/2026**: `src/lib/previsione.js`. Il builder dice quanto **pesa** la seduta che si sta scrivendo e dove sta rispetto alle altre del coach; il foglio di assegnazione dice, atleta per atleta, cosa succede al suo carico — rapporto acuto/cronico proiettato, rientro, aderenza, accumulo sul giorno, bias dell'RPE, pausa. Nessuna colonna nuova, **una** lettura in più e solo all'apertura del foglio. CLAUDE.md §9-quatervicies | — |
| 27-sexies | **Modello predittivo — fase 3: previsto contro realizzato.** Quando l'atleta chiude con l'RPE si hanno i due numeri appaiati: lo scarto va mostrato nella scheda e in `/report/:id`, e il termine di correzione per atleta (`biasAtleta`, già scritto e testato) va **applicato** alla proiezione invece di comparire solo come avviso | Nessun blocco: la funzione c'è già ed è coperta da test. Serve decidere dove sta a schermo, e che la correzione resti **ispezionabile** — «storicamente segna +1,4 su 9 sedute» — o diventa un punteggio opaco, che è ciò che questo modello non deve essere |
| 27-septies | **Modello predittivo — fase 4.1: il brief in cima al builder.** All'apertura di `/create`, una fascia che dice di cosa ha bisogno la squadra (o quell'atleta, se si arriva dalla sua scheda): corsia, carico obiettivo, durata, RPE target e i movimenti da rimettere — `movimentiTrascurati` li calcola già. Toccandola precompila il **passo 1**, non i blocchi | Nessun blocco. ⚠️ Precompila categoria e titolo e resta a schermo come promemoria: **non genera i blocchi**, che è il 27-ter ed è bloccato dal 25 |
| 27-ter | **Il builder non si apre precompilato.** `/report/:id` dice quanto volume togliere, quanto è andato più duro del previsto e quali movimenti rimettere — ma poi «Crea workout» apre il builder vuoto | Dipende dal **25**: senza il *risultato* di un allenamento — non solo fatto/non fatto — un generatore produrrebbe programmazione plausibile e cieca, che è ciò che il report esiste per evitare |
| 27-quater | **Il report non si esporta.** Un PDF (o una story) da mandare all'atleta o da archiviare | Nessun blocco, ma `jspdf` è appena uscito dal chunk della scheda (§9-noviesdecies): va importato **su richiesta**, non in testa, o si rifà lo stesso danno su un'altra pagina |
| ~~29-storia~~ | **Grafica da mettere sopra una storia.** ✅ **Fatta il 01/09/2026**: PNG **trasparente** 1080×1920 con l'**elenco degli esercizi** e tre numeri grandi. Nessuna colonna nuova, nessuna query in più. ⚠️ La prima stesura ci metteva un profilo di sforzo a barre: tolto dal committente lo stesso giorno — era gradevole e non si leggeva. CLAUDE.md §9-unetvicies | — |
| 29-bis | **Lo sticker si apre a mano su Instagram.** Oggi si salva in galleria (o si passa al foglio di condivisione) e poi lo si aggiunge alla storia con lo sticker «foto». Instagram ha uno schema apposta (`instagram-stories://share`, con l'immagine sulla pasteboard) che salterebbe due passaggi | Nessun plugin Capacitor in uso lo espone: servirebbe **codice nativo dentro `ios/App`**, e va provato su dispositivo (in simulatore Instagram non c'è). Non è bloccato dallo schema del DB |
| 29-ter | **La durata è ancora una stima, anche nel recap.** Il timer guidato conosce il tempo reale di ogni step ma non lo salva da nessuna parte: sulla grafica esce `≈`, che è onesto ma non è un cronometro. Un tempo vero renderebbe il recap paragonabile a quello di Strava | Servirebbe una colonna su `athlete_workouts` → **congelato** (regola 0-bis). È lo stesso blocco del #25 |
| ~~30-vuoti~~ | **Gli stati senza storico della Home atleta.** ✅ **Fatti il 09/09/2026**: giorno 1, prima settimana e giorno di riposo. Chi installava l'app apriva su quattro zeri corretti (anello 0/0, «Serie: 0 giorni», «0 min», «In arrivo» vuoto). Nessuna colonna nuova, nessuna query in più, nessuna dipendenza nuova. La regola che ne esce è in DESIGN.md e vale per tutta l'app. CLAUDE.md §9-duodetricies | — |
| ~~30-bis~~ | ✅ **Fatto il 12/10/2026**: apre «Nuovo evento» (gara HYROX o a mano), docs/memoria/home-atleta.md. Era: **«Fissa l'obiettivo» non crea davvero un evento.** La card del giorno 1 e il banner della prima settimana aprono il modale dell'**allenamento libero**: chiede una data, quindi non mente, ma l'obiettivo non compare nel calendario né nel `BannerObiettivo` esistente. La strada a costo zero è farlo nascere con `category: 'Event'` e la data scelta — zero schema nuovo | Nessun blocco tecnico. Serve decidere se l'atleta può inserirsi da solo un `Event` (oggi li assegna il coach) e se il coach va avvisato. Una colonna su `athletes` sarebbe l'altra strada ed è **vietata** dalla regola 0-bis |
| 30-ter | **Sul riposo della prima settimana gli stessi due numeri compaiono tre volte.** «Hai chiuso 82 minuti in 2 giorni», poi «82 min · 2 / 3», poi l'anello «2/3». Nessuno dei tre è sbagliato — la frase è il *perché*, la card è il *dato*, l'anello è la *traccia dei sette giorni* — ma su 393px si leggono uno sotto l'altro | Nessun blocco: è una decisione di prodotto. La correzione più piccola è togliere i numeri dalla frase di `HeroRiposo` lasciandole il solo «Il carico regge solo se oggi recuperi» |
| 30-quater | **Il riposo programmato e «il coach non ha assegnato niente» sono la stessa schermata.** Nei dati sono la stessa riga (`todayWorkouts.length === 0`) e non esiste un campo che li distingua, quindi «È parte del piano» è vera solo nel primo caso | Servirebbe un campo che dichiari il giorno di rest → **congelato** (regola 0-bis). Chi non ha *niente in assoluto* lo intercetta già il ramo del giorno 1 |
| 50 | **Apple Health fatto come Apple lo vuole.** Il 21/09 HealthKit è uscito del tutto (rilievo **2.5.1**): era un bottoncino da 11px nella modale RPE che leggeva l'ultimo allenamento da Salute e **appendeva una riga di testo alle note** — niente lo rileggeva, né le statistiche, né il carico, né il report. La forma che Apple accetta è una funzione **primaria**: **scrivere** l'allenamento dentro Salute a fine sessione (`HKWorkout` con durata, calorie e battiti — è la ragione per cui esisteva `NSHealthUpdateUsageDescription`, che l'app dichiarava e non usava) e rileggerne i battiti per il report | Nessun blocco di schema, ma **non è una riga**: è un pezzo di prodotto, e va rimesso solo quando ci sarà davvero — rimetterlo a metà significa il **terzo** rilievo 2.5.1 sulla stessa app. ⚠️ Il carico vero verrebbe dal timer guidato, che il tempo reale non lo salva (voce **29-ter**, congelata) |
| 29-quater | **Il recap non si condivide.** Le quattro schede del 22/09 (§9-quadragies) restano dentro l'app; la grafica da storia esiste già ma è un'altra cosa — si apre dal menu della scheda e mostra l'elenco degli esercizi, non la settimana né l'andamento. Un bottone «Condividi questa scheda» sull'andamento sarebbe la cosa che di Strava si condivide davvero | ⚠️ **Non importando `html-to-image` nell'albero del recap**: lo montano tre pagine, e la libreria finirebbe nel loro chunk condiviso — è il mezzo megabyte tolto dalla scheda il 31/08 (§9-noviesdecies) e i 64 KB del fascio luminoso (§9-duetricies). Va caricata su richiesta, come fa `WorkoutDetail` per `jspdf` |
| 56 | **I grafici del gradimento.** Dal 24/09 il recap chiede «ti è piaciuto?» e la risposta (sì / no / nessuna preferenza) è salvata nella nota dell'assegnazione (§9-unquadragies). Oggi il coach la vede solo sulla scheda del singolo workout. Il passo successivo è dove serve per decidere: gradimento per **categoria** e per **tipo di blocco** nel report settimanale, i workout più e meno graditi nell'archivio, e l'incrocio con l'RPE — un «non mi è piaciuto» a RPE 9 e uno a RPE 4 sono due problemi diversi. `riepilogoGradimento` in `src/lib/gradimento.js` è già la funzione da cui partire | Nessun blocco: tutto su dati che esistono. ⚠️ I pareri partono dal 24/09: un grafico sui mesi prima sarebbe vuoto, e va detto invece di mostrare zeri |
| ~~58~~ | **«Segnala un problema» non spedisceva ancora.** ✅ **Fatto il 08/10/2026**: chiave Resend impostata dal committente e funzione `segnalazione` pubblicata. È una funzione nuova: non tocca `send-reminders` né la web app | — |
| 59 | **Segnalazioni, fase 2: «Segnala» dentro gli avvisi d'errore.** Un link nei `CustomAlert` di tipo `error` che apre il foglio con la schermata e il messaggio già compilati: è dove il problema si vede, quindi la segnalazione più utile | Nessun blocco. Rimandata dal committente il 07/10/2026 |
| 60 | **Le segnalazioni non hanno uno storico nell'app.** Arrivano solo per email; l'atleta non vede le sue, il coach non le ha in un elenco. (Il limite di invio invece è persistente dal 08/10/2026: 3/ora e 10/giorno negli `app_metadata` dell'utente) | Servirebbe una tabella `segnalazioni` → **congelato** (regola 0-bis) |
| ~~61~~ | ✅ **PUBBLICATA il 09/10/2026.** Era: **Pubblicare la Edge Function `ricerca-coach`.** Senza, «Cerca con l'IA» risponde con un errore: `supabase functions deploy ricerca-coach`. Usa il secret `GEMINI_API_KEY`, già configurato per `ai-workout` (docs/memoria/ricerca.md) | Nessun blocco tecnico: la web app su `main` non la chiama, quindi il deploy non la tocca. Lo fa il committente |
| 62 | ⚠️ **Privacy della ricerca: piano Gemini.** La ricerca manda a Gemini nomi degli atleti ed estratti delle note, che possono parlare di salute. Con il piano gratuito Google può usare i dati per migliorare i suoi prodotti | Decisione del committente: passare al piano a pagamento, oppure togliere `cercaNelleNote`. Da decidere prima di usarla con atleti veri |
| ~~62-bis~~ | ✅ **ATTIVATA il 09/10/2026** (secret `GROQ_API_KEY` impostato e funzione ridistribuita). Era: **Attivare Groq come terza IA.** Il codice c'è (docs/memoria/ricerca.md): manca la chiave. Creare l'account su console.groq.com → API Keys, poi `supabase secrets set GROQ_API_KEY=…` e ridistribuire `ricerca-coach`. Nella console verificare limiti e condizioni sui dati del piano gratuito | Lo fa il committente: è un account e una chiave |
| ~~65~~ | ✅ **CHIUSA il 09/10/2026 (da pubblicare: `supabase functions deploy ai-workout`)**: Groq come riserva in `ai-workout` (blocchi e voce), errore breve nel builder (`src/lib/erroreIA.js`). Era: **«Genera con IA» non ha riserva.** `ai-workout` usa solo Gemini 2.5 Flash, e il piano gratuito dà **20 richieste al giorno**: finite quelle, il builder resta senza IA fino al giorno dopo (successo il 09/10/2026, consumate dalle prove della ricerca). Due strade: il **piano a pagamento** di Gemini (risolve anche la voce 62, privacy), oppure il ripiego su Groq come in `ricerca-coach` (Whisper per la voce, `gpt-oss-120b` per i blocchi in JSON) | Verificato il 09/10/2026: la web app su `main` chiama solo `send-reminders`, quindi un deploy di `ai-workout` **non** tocca la produzione web. La ricerca non consuma più questa quota (Groq prima) |
| 63 | **Una dettatura sola.** `src/useDettatura.js` (la ricerca) e il foglio «Genera con IA» di `CreateWorkout` hanno la stessa logica di registrazione in due copie | Da fare **dopo** aver provato la ricerca a voce su un iPhone vero: il foglio IA funziona sul dispositivo, e va toccato solo con un hook già verificato |
| 64 | **Ricerca, fase 2.** Note vocali trascritte (oggi non ascoltate), record personali, la ricerca lato atleta. (I workout mai assegnati ci sono dal 09/10/2026) | Le note vocali senza una colonna per la trascrizione vanno trascritte a ogni domanda (costo e attesa): la colonna è **congelata** (regola 0-bis). Il lato atleta aspetta una decisione del committente |
| 66 | **«Da un testo scritto»: la foto va provata.** Scritte tutte e tre le fasi il 12/10/2026. ⚠️ **Android (fase 3) è scritto ma MAI COMPILATO**: sul Mac non c'è il JDK. Le istruzioni di prova, passo per passo e con la foto di prova già nel repository, sono in docs/memoria/android.md A.4. iOS (fase 2) è provato sul simulatore con un'immagine generata: va riprovato su un **iPhone vero con una lavagna vera** | Serve il PC Windows (Android) e un iPhone (iOS) |
| 67 | **Il lettore va tarato sui workout veri del coach.** Le regole di `src/lib/leggiWorkout.js` sono scritte sul gergo Hyrox generico: `4x`, `x4`, `4 rnd`, `E2MOM`, frecce e abbreviazioni personali cambiano da coach a coach. Servono 20–30 esempi veri (Note, messaggi, foto di lavagne trascritte) da mettere **prima** nei test, poi nelle regole | Serve il materiale dal committente |
| 68 | **Pubblicare la Edge Function `gare-hyrox`.** Scritta il 12/10/2026: la lista delle gare HYROX in «Nuovo evento» (docs/memoria/calendario.md). Senza il deploy la modale dice «Calendario HYROX non disponibile» e porta al campo libero: niente si rompe. `supabase functions deploy gare-hyrox`, nessun secret | Nessun blocco: `main` non la chiama, il deploy non tocca la web app. Lo fa il committente |
| ~~69~~ | ✅ **Fatta il 12/10/2026** (docs/memoria/calendario.md §9-risultato-hyrox): dopo la gara l'app cerca il tempo su results.hyrox.com e chiede «è tuo?»; si salva come record personale e riga nella nota. Era: **Gare HYROX, fase 2: il tempo in automatico** | — |
| 70 | **Pubblicare `risultato-hyrox` e provarla da Supabase** (fase 2 e gare passate). `supabase functions deploy risultato-hyrox`, nessun secret. ⚠️ La ricerca è provata dal Mac, non dai server Supabase: Cloudflare potrebbe bloccare quegli IP. Prova: un evento HYROX già corso con il proprio nome, e la scheda deve proporre il tempo | Lo fa il committente. `main` non la chiama |
| 71 | **Gli split non si salvano.** Si vedono nella conferma e poi resta il link al risultato ufficiale: non c'è una colonna dove metterli (schema congelato), e otto run più otto stazioni in una nota sarebbero rumore. Con il #25 (`workout_results`) diventerebbero il confronto gara su gara e la base del Race Engine (#26) | Congelato (regola 0-bis) |
| ~~72~~ | ✅ **Chiusa il 12/10/2026**: con `search_event` la ricerca per cognome trova anche Doubles e staffette (docs/memoria/calendario.md §9-solo-cognome). Era: **Doubles e staffette non si trovano per nome** | — |
| 28 | **App per Apple Watch** | Progetto a sé, fuori da Capacitor |

---

## ✅ Chiuso il 24-25 agosto 2026

Backup del database (salvava 3 tabelle su 8, senza `personal_records`) · backup dei
bucket Storage · ordine backup/cancellazione invertito · `ai-workout` aperta a
Internet · autorizzazione per modalità su `send-reminders` · `demo@fleofit.it` nelle
policy RLS · safe area · tastiera · navbar · `lang="it"` · pinch-to-zoom · iPad ·
171 `aria-label` · contrasti sotto il 4.5:1 · pavimento tipografico a 11 px ·
16 touch target sotto i 44 pt · timer su orologio assoluto · font di sistema ·
`TYPE_COLORS` unificata · 23 `alert()` nativi · 5 file morti · code splitting
(1.312 → 548 kB) · titolo del workout facoltativo · notifiche mancanti su 3 dei 4
punti di assegnazione · atleti che si auto-ripristinavano · cestino con ripristino ·
**ESLint che non aveva mai analizzato l'app** e i 4 `ReferenceError` che nascondeva ·
18 test verificati per mutazione · liste admin da 4 a 3 · **i tre controlli pre-submission**, verificati sul binario spedito e sul database vivo · **il timer sugli allenamenti di corsa**, tolto perché non serviva · **il badge iOS**, da 7 punti di scrittura a uno · **i 34 catch vuoti**
che inghiottivano errori, e i tre guasti silenziosi che nascondevano (cache e coda
offline corrotte che non si riparavano più, registrazione vocale persa senza
messaggio) · codice morto: `updateWorkoutNote`, `SCHEMES`, `isDistance`,
`MINUTES_OPTIONS`, `timeToSeconds`/`formatTime` e 10 import inutilizzati
