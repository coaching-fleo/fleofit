# Scheletri: la settimana tipo del coach, riproposta su più settimane e più atleti

> Progetto del 16/12/2026. Decisioni del committente prese in sessione lo stesso giorno;
> strada A scelta in chat («A, tabella nuova»).
>
> ⚠️ **Serve una migrazione** (tabella nuova `scheletri`). La scelta della strada A vale come
> sì a **prepararla**; la si applica a mano dal SQL editor, come le altre (CLAUDE.md §0-bis).
> Nessun'altra modifica al database: se durante il lavoro ne servisse una, ci si ferma e si
> chiede un sì a parte.

## Perché

PUSHFIT deve fare da **segretario** al coach, non generare allenamenti al suo posto. Oggi il
coach crea e assegna un workout alla volta: va bene con pochi atleti, non regge con molti.

Lo **scheletro** è la settimana tipo che il coach si scrive una volta (lunedì ripetute
8 × 400 m, mercoledì Hyrox, domenica lungo 16 km) e poi ripropone a più persone e per più
settimane, ritoccando solo quello che serve: 800 m invece di 400, 18 km invece di 16. Dopo il
feedback dell'atleta il coach cambia i suoi workout, non lo scheletro.

## Decisioni del committente (16/12/2026)

1. **Lo scheletro lo scrive il coach.** Non è un workout generato dall'app. Niente IA in questo
   progetto, niente scheletri pronti di PUSHFIT.
2. **Ogni giorno contiene allenamenti veri e completi** (distanze, ripetute, ritmi), non
   un'etichetta come «qualità».
3. **Tutte le discipline**: Hyrox, Corsa, Gym, Custom, e quelle che verranno. Uno scheletro
   può essere di una disciplina sola o **misto** (atleta ibrido).
4. **Più scheletri** per coach.
5. **Parte guidata**: si apre da sola dopo l'iscrizione del coach e si **riapre quando si vuole**.
6. **Assegnare non è immediato.** Si sceglie lo scheletro, si vede il **mese** già riempito,
   si corregge, e solo con **«Assegna»** i workout arrivano all'atleta.
7. **Più atleti insieme con un gruppo** (la funzione Gruppi che c'è già); senza gruppo, una
   persona alla volta.
8. **Copia per persona**, a meno che il coach non dica che una modifica vale per il gruppo.
9. **Strada A**: una tabella nuova per gli scheletri.
10. **La guida si apre una volta anche ai coach che ci sono già** e non hanno scheletri, al primo
    accesso dopo l'aggiornamento (l'iscrizione aperta non è ancora applicata in produzione).
11. **Interruttore `scheletri` in `funzioni_app`**, nella stessa migrazione, che parte su
    `admin` (lo provano prima gli admin).
12. **Branch separato** (`scheletri`, da `app`): si prova lì e si unisce ad `app` dopo i test.

## Obiettivi

- Il coach crea, modifica, rinomina, duplica ed elimina i suoi scheletri.
- Uno scheletro è una settimana da lunedì a domenica; ogni giorno ha **zero o più sedute**
  (zero = riposo). Ogni seduta è un workout completo di una categoria.
- Riproporre uno scheletro: persona o gruppo → settimana di partenza → quante settimane (1–12)
  → **vista mese** già riempita → ritocchi → «Assegna».
- Dopo l'assegnazione, modificando il workout di una persona arrivato da un gruppo, il coach
  sceglie **«Solo per <nome>»** (proposta) o **«Per tutto il gruppo»**.

## Non obiettivi

- Nessuna generazione con IA dello scheletro o della riproposta (la regola 5-bis vale per le
  **categorie** del builder, che qui si usa com'è: «Genera con IA» resta dov'è già).
- Nessuna progressione automatica («+2 km a settimana»): il coach ritocca a mano nel mese.
- Lo scheletro **non** si associa in modo permanente a una persona né si riassegna da solo ogni
  settimana: «associare» = riproporlo a quella persona per N settimane. (Vedi «Lasciato al
  costruttore» per il ricordo dell'ultimo uso.)
- Nessuna modifica alla vista atleta: l'atleta vede workout normali.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- L'atleta riceve qualcosa **prima** di «Assegna» (un workout, una notifica).
- Una correzione allo scheletro **cambia di nascosto** i calendari di chi si sta già allenando.
- «Per tutto il gruppo» tocca un workout che un atleta ha **già completato**.
- Riproporre 4 settimane a 10 persone costa più tempo di prima.
- Un'assegnazione da 24 workout manda **24 notifiche** a un atleta.

## Criteri di verifica

Quelli del committente, più questi (decisi da Claude su sua delega):

1. **Il caso reale**: scheletro di corsa da 6 giorni, gruppo di 10, 4 settimane, una modifica
   alla settimana 2 → tutto assegnato in **meno di 2 minuti** dall'apertura.
2. Prima di «Assegna» l'atleta **non vede niente**; dopo, **una notifica per atleta**.
3. «Per tutto il gruppo» cambia le copie degli altri, **non** quelle completate, e lo dice.
4. Chi esce a metà della riproposta **ritrova il mese** con le modifiche.
5. Funziona per Hyrox, Corsa, Gym, Custom e misto.
6. La parte guidata compare dopo l'iscrizione del coach e si riapre dalla Libreria.

## Approcci considerati

- **A. Tabella nuova `scheletri` (scelta).** Una riga per scheletro con i sette giorni dentro.
  Uno scheletro misto sta al suo posto; le liste restano pulite. Costo: una migrazione.
- **B. Dentro `modelli_blocco`, senza migrazione.** Come gli Allenamenti tipo. Scartata: la
  colonna `categoria` accetta una sola disciplina, uno scheletro misto andrebbe archiviato sotto
  un'etichetta falsa e ogni filtro dovrebbe saperlo.
- **C. Giorni che rimandano agli Allenamenti tipo.** Scartata: cambiare o cancellare l'allenamento
  tipo cambierebbe o romperebbe lo scheletro di nascosto. Un allenamento tipo resta usabile come
  **punto di partenza** di una seduta: si copia dentro.

## 1. Dati

### La tabella `scheletri` (migrazione nuova, additiva)

```sql
create table public.scheletri (
  id            uuid primary key default gen_random_uuid(),
  coach         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome          text not null check (char_length(trim(nome)) between 1 and 60),
  giorni        jsonb not null,           -- vedi sotto
  creato_at     timestamptz not null default now(),
  modificato_at timestamptz not null default now()
);
```

- **Policy unica come `modelli_blocco` e `gruppi_atleti`**: solo il coach proprietario, se è
  staff (`e_staff()`), in lettura e scrittura. Anche un admin vede solo i suoi.
  `demo@fleofit.it` **scrive** come gli altri coach: è l'account del revisore Apple e deve
  poterli provare. Va nel backup notturno.
- Un file `supabase/schema/scheletri_2026-12-16.sql`, il suo `…_indietro.sql` e
  `tools/verifica-scheletri.sql` (policy: il coach vede i suoi, un altro coach no, l'atleta no).
- **Interruttore** (decisione 11): riga `scheletri` di `funzioni_app`, inserita dalla stessa
  migrazione con stato `admin`; si legge con `funzioniApp.js` / `SoloSeAccesa`. Spenta = niente
  voce in Libreria, niente guida, niente rotta.
- **Senza la tabella l'app nasconde tutto** (42P01 / PGRST205 = `disponibile: false`, come
  `gruppiAtletiDb.js`). La parte guidata non parte.

### Il formato di `giorni`

```jsonc
[                                    // sempre 7 voci, indice 0 = lunedì
  { "sedute": [
      { "nome": "Ripetute 400",          // facoltativo
        "sections": { "category": "Running", "intensity": "8", "steps": [ … ] }, // CLAUDE.md §5, SENZA id
        "coachNotes": "" }                // il contenuto dei Custom
  ] },
  { "sedute": [] },                  // riposo
  …
]
```

- `sections` è esattamente quella di un workout (§5), senza `id` interni (si rigenerano a ogni
  uso, come gli Allenamenti tipo). Niente formato inventato.
- Al massimo **3 sedute al giorno** e **15 alla settimana** (buon senso; un check JSON nel client
  e un limite di dimensione nel SQL).
- Le discipline dello scheletro **non si salvano**: si ricavano dalle sedute (per le etichette
  «Corsa», «Corsa + Hyrox» nella lista).

### Il legame fra le copie di un gruppo (nessuna colonna nuova)

Ogni workout creato da «Assegna» porta in `sections` un segno:

```jsonc
"scheletro": { "invio": "<uuid dell'assegnazione>", "giorno": "2026-12-21", "seduta": 0, "gruppo": true }
```

- `invio` è uno per pressione di «Assegna». `gruppo: true` solo se si è assegnato a un gruppo.
- Le copie «sorelle» di un workout sono quelle con lo stesso `invio`, `giorno` e `seduta`.
- 🔴 **Il builder deve conservare `sections.scheletro` quando salva una modifica** (oggi
  ricostruisce `sections` dai suoi stati): se lo perde, «Per tutto il gruppo» non trova più le
  sorelle. Coperto da test.
- Le app vecchie ignorano la chiave.
- 🔴 **Il segno si toglie in ogni copia** e resta solo quando si sovrascrive: «Salva come nuovo»
  del builder, Duplica settimana (`copiaVoci`, che copia `sections` così com'è) e ogni altro
  percorso che crea un workout da un altro. Se no le copie di una settimana duplicata
  risulterebbero «sorelle» di quelle originali. Coperto da test. *(Scelta di Claude, dalla revisione.)*
- **Le copie non affollano l'archivio del coach**: un workout con `sections.scheletro` sta
  fuori da `fuoriDallArchivioCoach` (`categorie.js`), come già i segnaposto. Si trovano dal
  calendario dell'atleta e dalla sua scheda. Con 10 persone × 24 sedute sarebbero 240 righe
  uguali in un archivio che oggi ne ha 171 in tutto. *(Scelta di Claude.)*

## 2. Le schermate

Stile: quello che c'è (fogli `CorniceFoglio`, il modale dei feedback per i fogli nuovi, colori
delle categorie del §6). Il mese e la settimana su telefono e sul desktop del coach.

### 2.1 La parte guidata («Il tuo primo scheletro»)

Quattro schermate, una cosa per volta, come l'iscrizione guidata:

1. **Nome e discipline**: «Corsa 6 giorni»; si toccano una o più discipline (servono solo a
   proporre la categoria della prima seduta di ogni giorno, non sono vincoli).
2. **Quali giorni**: si toccano i giorni di allenamento, gli altri sono riposo.
3. **Riempi ogni giorno**: la settimana in colonna; ogni giorno scelto ha «Aggiungi seduta», che
   apre il builder di sempre in una modalità «seduta di scheletro» (salva nello scheletro, non
   crea un workout). Dal foglio di aggiunta si può partire da un **Allenamento tipo** salvato.
   Un giorno può avere più sedute.
4. **Fatto**: la settimana intera, con **«Assegna ora»** (porta alla riproposta, §2.3) e
   **«Lo faccio dopo»** (porta alla Home).

- **Quando si apre da sola**: la prima volta che un coach entra **dopo essersi iscritto da solo**
  (registrazione aperta), dopo eventuali schermate che già seguono l'iscrizione; e **una volta**
  per ogni coach che c'è già e non ha nessuno scheletro, al primo accesso con la funzione accesa
  (decisione 10). Si può saltare
  («Salta per ora») e non riparte da sola. **Non** parte da sola per chi si iscrive come
  **Centro** (lavora a classi e lezioni): lo trova in Libreria. *(Scelta di Claude.)* Memoria per utente sul dispositivo
  (`pushfit_scheletro_guida_<uid>`), più: se il coach ha già almeno uno scheletro non parte.
- **Dove si riapre**: **Libreria → «Scheletri»** (voce nuova, con «Nuovo scheletro» che riapre
  la guida). I coach aggiunti da un admin la trovano solo lì.
- Lasciata a metà, la guida tiene la bozza sul dispositivo e la propone alla riapertura.

### 2.2 La lista «Scheletri» (`/scheletri`)

Una riga per scheletro: nome, discipline ricavate, giorni di allenamento («6 giorni · 7 sedute»),
la mini-settimana a pallini colorati per categoria. Menu: **Riproponi**, Modifica, Duplica,
Rinomina, Elimina (conferma). Modifica riapre la settimana del passo 3 della guida.

### 2.3 Riproporre (assegnare)

1. **Per chi**: un gruppo (la lista dei Gruppi del coach) **oppure** una persona. Una sola
   scelta per volta.
2. **Da quando e per quanto**: la settimana di partenza (‹ ›, mai prima della settimana in
   corso) e quante settimane, 1–12, proposta **4**.
3. **Il mese**: tutte le settimane già riempite con lo scheletro, una riga per settimana, sette
   colonne. Ogni casella mostra le sedute in breve («Ripetute · 8×400 m», «Lungo · 16 km») col
   colore della categoria; il riposo è vuoto. Sopra, le date vere.
   - **Tocco su una seduta** → il builder in modalità ritocco («Stai ritoccando la settimana 2»,
     come il «Ritocca» di Duplica settimana). La modifica vale **solo per quella casella**.
   - **Tocco su un giorno vuoto** → «Aggiungi seduta»; su una seduta, anche **Togli**.
   - **Avvisi** sui giorni dove la persona (o qualcuno del gruppo) ha **già** un workout:
     un pallino e la riga «Lunedì 21 Marco ha già un workout: si aggiunge, non si sostituisce».
   - Su telefono il mese scorre per settimane; sul desktop sta tutto in una schermata.
4. **«Assegna»** in fondo, con il conto: «24 workout a 10 persone».

- **Niente arriva all'atleta prima di «Assegna».** Il mese è una **bozza sul dispositivo**
  (`pushfit_bozza_scheletro_<id scheletro>`): uscendo la si ritrova; riaprendo la riproposta di
  quello scheletro «Continua la bozza» o «Ricomincia». Bozza scaduta (la prima settimana è
  passata) = solo «Ricomincia».
- Con un gruppo, le modifiche nel mese valgono **per tutto il gruppo** (è la stessa bozza).
  Chi vuole un ritocco per una persona lo fa dopo, dal suo workout (§2.4), o ripropone a lei sola.

### 2.4 Dopo: «Solo per Marco» o «Per tutto il gruppo»

Quando il coach salva la modifica di un workout con `sections.scheletro.gruppo === true` e
almeno una sorella esiste. Il foglio arriva **dopo «Sovrascrivi»** della finestra di
salvataggio che c'è già (con «Salva come nuovo» non compare, e il segno si toglie); se quel
workout nel frattempo è stato assegnato anche ad altri dalla scheda, il foglio non compare e
vale la finestra di oggi. *(Scelte di Claude.)*

- un foglio chiede **«Solo per Marco»** (prima, proposta) o **«Per tutto il gruppo»**;
- «Per tutto il gruppo» scrive lo stesso contenuto (titolo, `sections` meno il segno,
  `coach_notes`) sui workout sorelle **non completati**, tenendo il loro segno; poi dice
  «Aggiornati 8 workout. Giulia e Paolo l'avevano già fatto: i loro restano com'erano.»
- Niente notifica per una modifica (come oggi).

## 3. L'assegnazione

- Per ogni persona e ogni seduta del mese: un `workouts` + un `athlete_workouts` `pending`
  (il percorso di `assegnaSettimana` in `bozzaSettimana.js`, che va **riusato o generalizzato**,
  non copiato). Titolo: il nome della seduta col codice, o quello generato dalla data.
- **Una notifica per atleta**, sulla sua prima seduta. ⚠️ `daNotificare` di oggi raggruppa per
  (atleta, workout), non per atleta: qui serve una regola nuova (la prima seduta di ogni atleta).
  Oggi `assegnaSettimana` ne manda una per voce: va cambiato lì, e vale anche per Duplica
  settimana (miglioramento voluto).
- **Il testo resta quello di oggi** («Il coach ti ha appena assegnato: <titolo>»), senza toccare
  `send-reminders`: è condivisa da sito e app sugli Store, e un testo «4 settimane, 24
  allenamenti» vorrebbe un deploy. L'atleta vede il resto nel calendario. *(Scelta di Claude.)*
- Un errore su una seduta non ferma le altre; la bozza tiene solo quelle non andate, con il
  messaggio. Riprovare non duplica le andate.
- Il gruppo si legge **al momento di «Assegna»**: chi è nel gruppo in quel momento.
- Statistiche d'uso: `scheletro_assegnato` con fasce (persone, settimane), come
  `workout_assegnato`.

## 4. Vincoli

- Schema congelato: solo la tabella `scheletri` e la riga `scheletri` di `funzioni_app`
  (sì per la strada A e per l'interruttore, 16/12/2026). Nessuna colonna su
  `workouts` o `athlete_workouts`.
- Tre piattaforme (web, iOS, Android): tasto indietro di Android su ogni foglio nuovo (X con
  `aria-label="Chiudi"` o «Annulla»).
- Pesi: le pagine nuove sono **pigre**; l'avvio non deve salire (`sorvegliaAvvio`, 700 KB).
- Regola 5-quater: le categorie future con blocchi entrano anche negli scheletri nello stesso
  lavoro (un test come `modelliBlocco.test.js`).
- Le prove sul telefono le fa il committente.

## 5. Lasciato al costruttore

- Il nome delle rotte e dei file, l'ordine dei passi del piano.
- Come il builder entra in «modalità seduta di scheletro» e «modalità ritocco del mese»
  (parametro nell'URL come `?modello=` e `?bozza_settimana=`).
- Il disegno esatto della casella del mese, purché si legga a colpo d'occhio categoria e
  sostanza della seduta.
- Se ricordare sullo scheletro a chi è stato riproposto l'ultima volta («Ultimo uso: Gruppo
  Maratona, 14 dic»): utile ma facoltativo, solo nel client se non serve un'altra colonna.
