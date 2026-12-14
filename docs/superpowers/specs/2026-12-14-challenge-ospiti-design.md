# PUSHFIT CHALLENGE — la prova condotta per un ospite e la classifica sulla TV

Data: 14/12/2026 · Stato: bozza da approvare · Parte da: `docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md`
e `docs/memoria/challenge.md` (la challenge com'è oggi).

## Perché

Il committente, da admin, vuole condurre la prova per chi non ha l'app con sé: l'ospite ufficiale arrivato
all'evento, o un atleta senza telefono. Oggi «Fai la challenge» crea il tentativo per chi lo preme e basta;
un ospite senza account entra solo con un tempo scritto a mano dalla pagina dello staff, e non si può più
legare a una persona. In più, durante l'evento, vuole mostrare sulla TV la classifica intera.

## Cosa vuole (parole sue, in sintesi)

1. Sul telefono, accanto a «Vai al workout» e «Classifica», un tasto che mostra sulla TV la classifica
   completa, in due varianti: **solo ospiti** e **globale**.
2. Da telefono, come admin o come utente abilitato da lui, **impostare l'ospite prima della partenza** e far
   partire il workout. L'ospite è **un nome nuovo scritto al volo o un atleta scelto dalla lista**.
3. Un ospite creato al volo (o un tempo scritto a mano) si **assegna dopo al profilo** della persona,
   anche quando questa si scarica PUSHFIT e si iscrive più avanti.

## Obiettivi · non obiettivi · anti-obiettivi

- Obiettivi: i tre punti sopra.
- Non obiettivi: il tempo dell'orologio per le prove condotte (l'ospite non ha l'orologio collegato); la
  classifica sulla TV vecchia (`/tv-vecchia`, come tutta la challenge).
- 🔴 Anti-obiettivi (paletti del committente):
  - «Fai la challenge» (il tentativo per sé) **non cambia** in niente;
  - **la schermata finale del tempo sulla TV non si tocca** (`FineTV` di `ChallengeTV.jsx`);
  - nessun altro, oltre agli admin e agli abilitati, conduce prove o vede i tasti per farlo;
  - un tempo condotto non deve poter finire sul profilo sbagliato senza che un admin lo scelga.

## Vincoli

- 🔒 Schema congelato (CLAUDE.md §0-bis): serve una **migrazione** (sotto), quindi **un sì esplicito** del
  committente e l'applicazione a mano. Senza la migrazione applicata l'app nasconde i tasti nuovi (come per
  le tabelle assenti), e «Fai la challenge» va come oggi.
- Tutto resta dietro l'interruttore `challenge`. Le scritture admin escludono `demo@fleofit.it`, come oggi.
- Un codice solo per web, iOS e Android; la TV riceve tutto dal telefono sul canale `tv_<codice>`.

## Approcci considerati

1. **La prova condotta è un workout della challenge come oggi, creato da chi conduce per l'ospite**
   (scelto). Una RPC nuova crea il workout con l'ospite dentro `sections`; il telefono di chi conduce apre la
   scheda come oggi, collega la TV come oggi, usa lo stesso cronometro e la stessa fine. Al salvataggio il
   tempo va all'ospite. Pro: riusa scheda, TV, cronometro, coda senza rete; la TV non cambia. Contro: due RPC
   nuove e un ramo nella scheda.
2. Un cronometro a parte dalla pagina della challenge, senza workout. Pro: niente workout nel database. Contro:
   la TV si collega a un workout (`tv_sessions`), quindi servirebbe un secondo modo di collegarla, e il
   cronometro andrebbe duplicato. Scartato.
3. Il tempo condotto salvato come «tempo a mano» (riga `manuale`). Pro: niente RPC nuove. Contro: perde i
   parziali e il controllo del sospetto, e il cronometro dovrebbe scrivere in una tabella che oggi solo gli
   admin scrivono a mano. Scartato.

## Il disegno

### Chi conduce

- **Conduttore** = un admin (meno `demo@fleofit.it`) **oppure** una persona con `challenge_persone.conduce = true`.
- Gli abilitati li sceglie un admin nella pagina dello staff (`/challenge/staff`), sezione nuova «Chi conduce
  le prove»: una lista di persone (atleti e staff) con un interruttore ciascuna, e la ricerca per aggiungerne.
- L'app sa se chi la usa conduce leggendo la propria riga di `challenge_persone` (colonna nuova `conduce`,
  insieme a `mostra`, `fuori_classifica`, `ospite`) o il ruolo admin.

### Prima della partenza (telefono di chi conduce)

- Nella pagina `/challenge`, sotto «Fai la challenge» (che resta identico), solo i conduttori vedono
  **«Fai partire per un ospite»**. Apre un foglio, nello stile dei fogli dell'app (`FoglioFaiChallenge`):
  - **Uomo o Donna** (obbligatorio: cambia i pesi);
  - **Chi corre**: un campo «Nome e cognome» per un nome nuovo, **oppure** «Scegli un atleta» con la
    ricerca. Uno dei due, non tutti e due. La lista è quella degli atleti che chi conduce **vede già**
    (l'admin tutti, un coach i suoi; un abilitato che è solo atleta non ha la lista e scrive solo un nome
    nuovo): nessun nome nuovo esce verso chi non lo vedeva (decisione mia, privacy);
  - **«Ospite ufficiale»**, un interruttore acceso di base: con un nome nuovo segna il tempo come ospite
    (`ospite_manuale`). Con un atleta l'interruttore c'è solo per gli admin, e acceso lo segna ospite
    (`challenge_persone.ospite = true`); spento **non** toglie un «ospite» già messo. «Ospite» è della
    persona, non del singolo tempo, come oggi;
  - **«Fai partire»**: chiama la RPC nuova e porta alla scheda come oggi (`/workout/<id>?challenge=1`),
    dove «Inizia la challenge» apre il cronometro di sempre e «Collega TV» funziona come sempre.
- Sulla scheda di una prova condotta, sopra il bottone, una riga dice per chi è: «Prova di Mario Rossi».
- 🔴 «Fai la challenge» non passa da qui e non cambia.

### Il salvataggio

- La fine è la stessa schermata di oggi (tempo enorme, posizione, parziali); salva con la RPC nuova invece
  che con `challenge_salva`, e la posizione mostrata è quella dell'ospite.
- **Con un nome nuovo**: il tempo entra come riga senza account, `nome_libero` = il nome, `ospite_manuale` =
  l'interruttore, con i parziali e il controllo del sospetto (sotto i 5 minuti, push agli admin come oggi).
  Nel calendario di nessuno compare un allenamento.
- **Con un atleta**: il tempo entra a nome dell'atleta, come se l'avesse fatto lui; nel **suo** calendario
  compare la challenge fatta quel giorno. L'assegnazione all'atleta si crea **solo al salvataggio**, già
  fatta: una prova condotta e abbandonata non lascia niente nel calendario di nessuno (e niente parte verso
  il suo orologio). In classifica compare con la sua scelta (nome o iniziali); **se non ha la riga in
  `challenge_persone`** (non ha mai scelto), la RPC la crea con `mostra = 'iniziali'`: compare con le
  iniziali finché non sceglie lui. Le righe che esistono già restano come sono.
- Senza rete: la stessa coda di oggi, con la voce che porta il workout condotto.
- Chi conduce non vede il tempo nel proprio calendario né nei propri risultati.
- La scheda di una prova condotta si apre per chi l'ha creata **senza** un'assegnazione sua: un ramo della
  scheda per `sections.per` + `creato_da = me`, che apre il cronometro e salva con `challenge_salva_per`. Se
  la policy di `workouts` non lascia leggere a un abilitato che è solo atleta il workout che ha creato, si
  aggiunge una RPC di lettura (da verificare nel piano: tocca la migrazione).
- Una seconda «Fai partire» per lo stesso ospite, dallo stesso conduttore, nello stesso giorno, senza un
  tempo salvato, **riusa** la prova aperta (come `challenge_inizia`).
- Le prove condotte valgono come quelle dell'app per il sospetto (push agli admin una volta), per
  «Nascondi/Rimetti» dello staff e per la regola «di un tempo dell'app si cambia solo `nascosto`». Le
  nasconde, rimette e collega solo un admin, non chi conduce.

### Assegnarlo dopo al profilo

- Nella pagina dello staff, sezione «Ospiti senza account»: ogni tempo senza account (quelli condotti con un
  nome nuovo **e** quelli scritti a mano) ha **«Collega a un profilo»**. Collegato, una riga `manuale` resta
  `manuale` (la regola «una riga manuale non ha account» si allarga: l'account lo mette solo
  `challenge_collega`). La scelta della persona su come comparire, o di restare fuori, non cambia. Si sceglie l'atleta dalla lista; dopo
  una conferma il tempo passa a lui: in classifica compare col suo profilo, il nome scritto al volo sparisce,
  e se era «ospite» lo diventa la persona (`challenge_persone.ospite = true`).
- Funziona in qualunque momento, anche mesi dopo, quando la persona si iscrive a PUSHFIT: basta che abbia il
  profilo da atleta.
- Un tempo condotto collegato porta anche l'allenamento nel calendario della persona, nel giorno della prova.
  Un tempo scritto a mano no (non ha un workout).
- Solo gli admin collegano (non gli abilitati): è la scelta che decide di chi è un tempo.
- Se la persona ha già un tempo migliore, in classifica resta il migliore (come oggi).

### La classifica sulla TV

- Nella schermata finale del telefono, accanto a «Vai al workout» e «Classifica», compare **«Classifica sulla
  TV»** solo se la TV è collegata. Apre una scelta: **«Solo ospiti»** · **«Globale»**.
- Il telefono legge la classifica (della categoria della prova, Uomini o Donne) e la manda alla TV nello
  stato `timer_state`: `{ fase: 'classifica', variante: 'ospiti'|'globale', sesso, righe, evidenzia }`.
  La TV non legge il database. «Solo ospiti» usa la stessa regola della lista ospiti di oggi. `evidenzia` è
  la `chiave` della riga del tempo appena fatto; il tasto compare solo quando il tempo è salvato sul
  server (non con il tempo ancora in coda).
- La TV mostra una schermata nuova, `ClassificaTV`: il logo, «Classifica · Uomini» o «Ospiti · Uomini», e le
  righe con posizione, nome, «Ospite» e tempo; il tempo appena fatto evidenziato in giallo. Se le righe non
  stanno in uno schermo, la TV le scorre a pagine da sola.
- Sul telefono, mentre la TV mostra la classifica, il tasto diventa **«Torna al tempo»**: rimanda lo stato
  della fine, e la TV torna alla schermata finale di oggi, identica.
- 🔴 `FineTV` non cambia.

## La migrazione (venticinquesima eccezione, da approvare)

Additiva sulle tabelle, ma ridefinisce una funzione esistente (il trigger delle regole):

- `challenge_persone.conduce boolean not null default false`;
- (forse) una RPC di lettura della prova condotta per chi l'ha creata, se la policy di `workouts` non basta;
- `challenge_risultati.workout_id uuid` (unico quando c'è, senza chiave esterna: la lezione del 05/12/2026,
  CLAUDE.md §9) per rendere idempotente il salvataggio di una prova condotta con un nome nuovo;
- `fonte` ammette anche `'condotta'`;
- RPC `challenge_inizia_per(p_sesso, p_utente, p_nome, p_ospite)` e
  `challenge_salva_per(p_workout, p_tempo_ms, p_parziali)`: solo conduttori, idempotente;
- RPC `challenge_collega(p_risultato, p_utente)`: solo admin meno il demo;
- `challenge_risultati_regole` ridefinita: una riga senza account si lega a un profilo solo da
  `challenge_collega`;
- la policy di `challenge_persone` lascia agli admin anche `conduce`; `challenge_mia_scelta` non la tocca;
- il file `…_indietro.sql` e i casi nuovi in `tools/verifica-challenge.sql`.

## Lasciato a chi costruisce

- La disposizione della `ClassificaTV` (quante righe per pagina, ogni quanti secondi cambia pagina),
  nello stile delle altre schermate della challenge sulla TV.
- Dove sta esattamente, nella scheda, la riga «Prova di …».
- I testi degli errori nuovi (non conduttore, atleta senza profilo, tempo già collegato).
- La demo (`demoChallenge.js`) e i test, come per il resto della challenge.
