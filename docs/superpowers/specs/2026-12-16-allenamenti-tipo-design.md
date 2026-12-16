# Allenamenti tipo: modelli con più fasi, creati dal coach

> Progetto del 16/12/2026. Nasce dal feedback di un coach; decisioni del committente prese
> in sessione lo stesso giorno e forma approvata in chat («Sì, scrivi lo spec»).
>
> ✅ **Nessuna migrazione.** Si usa la tabella `modelli_blocco` che c'è già (quinta
> eccezione, CLAUDE.md §0): un allenamento tipo è una riga con un `contenuto` di forma
> nuova. Se durante il lavoro dovesse servire toccare il database, ci si ferma e si chiede
> un sì a parte.

## Perché

Un coach voleva salvare come modello un **progressivo di 10 km**: 8 km easy a ritmo
libero, poi 2 km in Z3–Z4. Non ci è riuscito. Oggi un modello è **un pezzo solo**
(un blocco Hyrox, una fase di corsa, un gruppo Gym: `docs/superpowers/specs/2026-10-16-modelli-blocco-design.md`),
e nella modalità modello del builder l'aggiunta di un secondo pezzo sparisce apposta.

Non è un errore, è il limite di quel progetto: i modelli di blocco sono mattoncini da
mettere dentro un workout. Il coach chiede un'altra cosa, un **allenamento tipo** — lo
scheletro di una seduta che ripete spesso, da cui partire e poi cambiare distanze e ritmi.
Oggi deve rifarlo a mano ogni volta: la fase da 8 km, poi aggiungere i 2 (o 4) km finali.

## Decisioni del committente (16/12/2026)

1. **Due tipi, separati.** I modelli di oggi restano com'erano e si chiamano **«Blocchi»**.
   Si aggiungono gli **«Allenamenti tipo»**, con più fasi. Due liste distinte.
2. **Vale per tutti gli sport con blocchi**: Hyrox, Corsa e Gym (Custom non ha blocchi).
   Le categorie future li avranno nello stesso lavoro in cui nascono, come i Blocchi
   (regola 5-quater).
3. **Le fasi si aggiungono a mano** nel builder dell'allenamento tipo, come in un workout.
4. **Nessun modello pronto di PUSHFIT.** È una scelta voluta: gli allenamenti tipo li crea
   solo il coach. Lo «scheletro di partenza» è quello che il coach si costruisce.
5. **Usarne uno in un workout che ha già dei contenuti lo chiede ogni volta**:
   «Aggiungi in coda» o «Sostituisci tutto». Con il workout vuoto entra e basta.
6. **Si chiude con spec + piano**; il codice parte solo con il via del committente.

## 1. Dati: la stessa tabella, una forma nuova

Nessuna colonna nuova. Un allenamento tipo è una riga di `modelli_blocco` con:

```jsonc
{
  "categoria": "Running",            // come oggi: 'Hyrox' | 'Running' | 'Gym'
  "nome": "Progressivo 10 km",       // come oggi: 1–80 caratteri
  "contenuto": {
    "tipo": "allenamento",           // il segno che lo distingue da un Blocco
    "pezzi": [                       // nel formato di CLAUDE.md §5, SENZA `id`
      { "type": "run", "duration": "8 km", "pace": "Libero", "paceMin": "Libero", "paceMax": "-", "intensity": "5" },
      { "type": "run", "duration": "2 km", "pace": "Z3 - Z4", "paceMin": "Z3", "paceMax": "Z4", "intensity": "7" }
    ]
  }
}
```

- `pezzi` è l'array del workout: `sections.blocks` (Hyrox), `sections.steps` (Corsa),
  `sections.gym` (Gym). Nessun formato inventato.
- **Gym tiene la `fase` di ogni gruppo**: un allenamento tipo è una seduta intera,
  riscaldamento e defaticamento compresi. (Nei Blocchi la fase si toglie, qui no.)
- Almeno un pezzo, al massimo **40** (un limite di buon senso, che impedisce di salvare
  per errore un oggetto enorme).
- Policy, backup notturno e cascata sul coach restano quelli della tabella: niente da fare.

### Perché le app sugli Store non si rompono
Le versioni già pubblicate leggono `modelli_blocco` solo attraverso `modelloValido`, che
vuole un `contenuto.type` (Hyrox, Corsa) o un `contenuto.esercizi` (Gym). Un allenamento
tipo non ha né l'uno né l'altro: **le app vecchie lo scartano** — non lo vedono, né in
`/modelli` né nei fogli «Aggiungi». Si verifica con un test che fa leggere un allenamento
tipo alla `modelloValido` di oggi (copiata nel test così com'è al 16/12/2026) e si aspetta
`false`.

⚠️ Conseguenza da sapere: un coach con l'app vecchia non vede i suoi allenamenti tipo
finché non aggiorna. Lo si scrive nelle novità della versione.

## 2. Logica pura

In `src/lib/modelliBlocco.js` (o in un file accanto, `allenamentiTipo.js`, se il primo
cresce troppo):

- `eAllenamentoTipo(modello)` → `contenuto.tipo === 'allenamento'`.
- `modelloValido` accetta **anche** la forma nuova: categoria fra le tre, `pezzi` array
  da 1 a 40, e **ogni pezzo valido** secondo la regola del Blocco della sua categoria.
  Un allenamento tipo con un pezzo rotto non si offre.
- `contenutoDaWorkout(categoria, pezzi)` → `{ tipo: 'allenamento', pezzi }` senza `id` a
  nessun livello (riusa `ripulisci`), Gym **con** la fase.
- `pezziDaAllenamentoTipo(modello)` → copia profonda con **`id` nuovi ovunque** (riusa
  `conIdNuovi`): due usi dello stesso allenamento tipo non condividono un `id` né un oggetto.
- `nomePropostoTipo(categoria, pezzi)` → il nome già scritto quando si salva. Corsa: la
  distanza o il tempo totale e le fasi («10 km · 8 km + 2 km Z3–Z4»); Hyrox: i tipi di
  blocco («WarmUp + EMOM 10′ + For Time 20′»); Gym: i primi esercizi del principale.
  Tagliato a 80. Riusa `testoCorsa`, `testoHyrox`, `testoGym`.
- `anteprimaTipo(modello)` → la riga sotto il nome: numero di fasi/blocchi/esercizi e la
  durata stimata con `stimaWorkout` (lo stimatore unico, CLAUDE.md §9), se c'è.
- `unisciPezzi(esistenti, nuovi, modo)` → `'coda'` = esistenti + nuovi; `'sostituisci'` =
  solo i nuovi. Pura, così il foglio della scelta non ha logica.

Test (`modelliBlocco.test.js` o `allenamentiTipo.test.js`): niente `id` salvati, `id`
nuovi a ogni uso, Gym con la fase, limite 40, pezzo rotto = non valido, la `modelloValido`
vecchia che scarta la forma nuova, `unisciPezzi` nei due modi. Ogni test visto fallire
rompendo il codice che copre (CLAUDE.md §9).

## 3. Lettura e scrittura

`src/lib/modelliBloccoDb.js` resta lo stesso; cambia solo il filtro:

- `elencoModelli(categoria, { tipo })` con `tipo` = `'blocco'` o `'allenamento'`: la
  lettura è una sola, il filtro lo fa il client con `eAllenamentoTipo` (le righe di un
  coach sono poche; non serve una query diversa).
- Salvare, rinominare, eliminare: le funzioni di oggi, invariate. **Senza rete non si
  salva**, con lo stesso messaggio (`MESSAGGIO_SENZA_RETE`).
- **Ambiente di prova**: `src/demoSemi.js` porta un allenamento tipo per categoria (il
  progressivo 10 km per la Corsa), dentro la funzione `modelli_blocco()` come gli altri
  dati della demo (regola del §2 sul peso dell'avvio).

## 4. La pagina `/modelli`

- In cima, sotto la testata, un **selettore a due voci: «Blocchi» | «Allenamenti tipo»**
  (toggle segmentato del design system §6), sopra le schede Hyrox / Corsa / Gym che già ci
  sono. Il selettore sta nell'URL (`?tipo=allenamento`) come la scheda (`?categoria=`),
  così il tasto indietro e il ritorno dal builder lo ritrovano.
- Elenco degli allenamenti tipo: card con nome, anteprima (§2) e data dell'ultima modifica,
  come le card dei Blocchi.
- Menu della card: **Usa in un workout nuovo**, **Modifica**, **Rinomina**, **Elimina**.
  - **Usa in un workout nuovo** apre `/create?da_tipo=<id>`: il builder normale, categoria
    fissata, con tutti i pezzi dentro. È il percorso del coach del feedback.
  - L'Elimina dice: «L'allenamento tipo sparisce. I workout in cui l'hai già usato non
    cambiano.»
- **Stato vuoto** (bordo tratteggiato, §6): «Nessun allenamento tipo di corsa. Creane uno
  con le sue fasi, o salvalo da un workout.» con il bottone **Nuovo allenamento tipo**.
- I fogli nuovi riusano lo stile dei fogli che ci sono (`FoglioModello.jsx`, `CorniceFoglio`),
  e si chiudono col tasto indietro di Android (X con `aria-label="Chiudi"` o «Annulla»).

## 5. Il builder

### Creare e modificare un allenamento tipo
- Rotte: `/create?modello=nuovo&categoria=Running&tipo=allenamento` e
  `/create?modello=<id>` (il tipo lo dice il contenuto letto).
- È la **modalità modello di oggi con l'aggiunta accesa**: i bottoni «Aggiungi blocco /
  fase / esercizi» restano, si riordina, si duplica, si cambia da dentro (5-ter). Per Gym
  tutte e tre le fasi.
- Come per i Blocchi **spariscono**: passo della categoria, titolo e codice, data, atleti
  e assegnazione, note del coach, «Salva workout», «Genera con IA», «Da un testo scritto»,
  «Salva come modello» sui singoli pezzi. **Resta** la durata stimata, utile per uno
  scheletro di seduta.
- In cima il campo **Nome dell'allenamento tipo**, riempito da `nomePropostoTipo` finché
  il coach non lo tocca. In fondo **«Salva allenamento tipo»** → ritorno a
  `/modelli?tipo=allenamento&categoria=…`.
- **Non tocca la bozza del workout** (`pushfit_workout_draft`), come la modalità modello di
  oggi; la `key` sul parametro `modello` continua a far ripartire la schermata da capo.
- Sul desktop: la colonna del telefono, come i Blocchi (`desktop = !modello && …`).

### Salvare da un workout
- Nel builder di un workout normale (Hyrox, Corsa, Gym), una voce **«Salva come
  allenamento tipo»** accanto alle azioni del workout. Apre il foglio del nome (come
  `FoglioSalvaModello`), salva tutti i pezzi del workout così come sono. Il workout non
  cambia. Senza pezzi la voce non c'è.

### Usarlo in un workout
- Nel foglio «Aggiungi» di ogni categoria (`BlockPickerModal`, `RunningStepPicker`,
  `PickerGym` in aggiunta), sotto «I miei modelli» (i Blocchi), una sezione
  **«Allenamenti tipo»** con quelli della categoria. Se non ce ne sono, la sezione non c'è.
  Nel «Cambia» e dentro una superserie non compare, come i Blocchi.
- Al tocco:
  - workout **vuoto** → i pezzi entrano;
  - workout **con contenuti** → un foglio chiede **«Aggiungi in coda»** o **«Sostituisci
    tutto»** (più «Annulla»). «Sostituisci tutto» toglie solo i blocchi/fasi/gruppi: titolo,
    data, atleti e note restano. Per Gym si usano le fasi del modello, non quella da cui si è
    aperto il picker.
- I pezzi entrano **chiusi tranne il primo nuovo**, che si apre e scorre in vista: il coach
  vede subito dove sono finiti. Nessun pezzo chiede i numeri (9-blocco-confermato): li ha.
- `vibraScelta()` al tocco, come i Blocchi.

## 6. Cosa resta fuori

- Modelli pronti di PUSHFIT (decisione 4).
- Allenamenti tipo condivisi fra coach o con gli atleti.
- «Genera con IA» dentro il builder di un allenamento tipo (come per i Blocchi). Si può
  sempre generare un workout normale e poi salvarlo come allenamento tipo.
- Un allenamento tipo che mescola categorie (Corsa + Gym): ogni allenamento tipo ha la
  sua categoria, come ogni workout.

## 7. Da aggiornare con il lavoro

- `docs/memoria/crea-workout.md`, sezione «Modelli di blocco»: gli Allenamenti tipo.
- `CLAUDE.md` §0 regola 5-quater: le categorie con blocchi hanno **Blocchi e Allenamenti
  tipo**; il test di `modelliBlocco.test.js` lo controlla.
- `DEVLOG.md` / novità della versione: «Allenamenti tipo» e la nota che le app vecchie
  non li vedono.
- `BACKLOG.md`, se ci sono voci legate al feedback del coach.

## Verifica

- `npm test` verde, test nuovi visti fallire.
- `npm run demo`: creare il progressivo 10 km, usarlo in un workout vuoto, poi in uno con
  una fase (entrambe le scelte), modificarlo, eliminarlo — in Corsa, Hyrox e Gym.
- Il peso dell'avvio (`sorvegliaAvvio`) e `sorveglia-demo` restano sotto i limiti.
- La prova sul telefono la fa il committente.
