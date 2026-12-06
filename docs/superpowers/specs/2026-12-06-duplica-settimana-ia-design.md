# «Duplica settimana con IA» — design

Data: 06/12/2026 · stato: **da approvare dal committente**
Nessuna migrazione: usa solo `workouts` e `athlete_workouts` (schema congelato, CLAUDE.md §0-bis).

## 1. Perché

Il coach vuole riproporre una settimana già programmata a un atleta nella settimana
successiva, con piccole modifiche dette a parole, senza ricrearla da zero.
Esempio: Sara ha corso lunedì (lungo), mercoledì (ripetute) e domenica (fartlek). Il coach
scrive «+10% di intensità, mercoledì la slitta diventa burpees» e trova la settimana dopo
pronta in bozza.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Copiare i workout di una settimana di un atleta nella settimana dopo, negli stessi giorni.
- Applicare le modifiche chieste a parole dal coach, anche a più workout insieme.
- Mostrare al coach cosa l'atleta ha eseguito nella settimana di partenza, solo per informarlo.

**Non-obiettivi**
- L'IA non decide le modifiche in base all'esecuzione: l'esecuzione serve solo a informare.
- Più atleti in un colpo solo, o più settimane: no (un atleta, una settimana).
- La programmazione automatica del 26/10 (`2026-10-26-programmazione-ia-design.md`) resta
  un lavoro separato. Questo non la contraddice.

**Anti-obiettivi** (fallimento anche se «funziona»)
- L'IA inventa un workout, o cambia cose che il coach non ha chiesto.
- La settimana arriva all'atleta senza che il coach l'abbia confermata.
- Una mossa impossibile viene scartata senza dirlo.

## 3. Approcci considerati

| | Come | Pro | Contro |
|---|---|---|---|
| **A — scelto** | L'app copia i workout. L'IA restituisce solo un **elenco di mosse** che il codice applica e valida | I paletti valgono per costruzione. Se l'IA è giù resta la copia identica. Costa poco | Le mosse vanno previste una per una |
| B | L'IA riscrive l'intera settimana già modificata | Più flessibile | Può perdere o inventare pezzi senza dirlo. Il paletto «niente di nuovo» si controlla solo dopo, con un confronto. Costa di più |

Il committente ha scelto **A** (06/12/2026), con le mosse allargate al §4.

## 4. Le mosse permesse (deciso dal committente)

Ogni mossa punta a un workout della copia (per giorno) e a un elemento al suo interno (per posizione).

1. **cambia valore**: passo, distanza o durata, kg, ripetizioni, tempi, round, intensità.
   In **su o in giù**, in percentuale («+10%», «−20%») o come valore preciso («12 ripetizioni»,
   «4:30 /km»), su un solo elemento o su tutti quelli di un tipo. Il «+10%» dell'esempio è
   solo un esempio (precisazione del committente, 06/12/2026): la frase del coach è libera;
2. **cambia esercizio**: solo verso un esercizio del picker (`trovaEsercizio`). I campi si
   adattano come in «Cambia esercizio» (per esempio: la slitta usa i metri, i burpees le ripetizioni);
3. **cambia tipo** di un blocco (Hyrox, `cambiaTipoBlocco`) o di una fase (Corsa, Gym `spostaInFase`);
4. **aggiungi** un blocco, un esercizio o una fase (validato con `preparaBlocchiIA` / `preparaFasiIA` / `preparaGymIA`);
5. **togli** un blocco, un esercizio o una fase.

Una mossa fuori elenco, su un elemento inesistente o con un esercizio sconosciuto viene
**scartata**, e il coach vede l'elenco delle mosse scartate, ciascuna col suo motivo.
Custom si copia identico (non ha blocchi). Gli eventi (gare) non si copiano.

## 5. Il flusso

1. Scheda atleta → calendario → su una settimana: **«Duplica settimana con IA»**.
2. Il foglio (stile dei fogli esistenti, come quello «Genera con IA») mostra:
   - il **riassunto dell'esecuzione** per ogni workout: fatto o saltato, RPE (`rpeDichiarato`),
     gradimento, note dell'atleta;
   - un campo di testo (anche dettato) per le modifiche. Vuoto = copia identica.
3. L'app copia i workout spostati di 7 giorni: copia pulita come «Salva una copia»
   (§9-quinquagies: senza atleti né note di esecuzione) e titolo con un codice nuovo.
4. `ai-workout`, in una **modalità nuova** («mosse»), riceve i workout copiati (senza `id`,
   come `blocchiPerIA`) e la frase. Restituisce solo le mosse.
5. Il codice applica le mosse e mostra l'**anteprima in bozza**: i workout della settimana,
   le mosse fatte, quelle scartate. Ogni workout si può aprire e ritoccare nel builder.
6. **«Assegna settimana»**: crea `workouts` + `athlete_workouts`, e l'atleta riceve le
   notifiche come per ogni assegnazione. **«Annulla»**: non resta niente sul server.

La bozza vive sul dispositivo (localStorage, `leggiJson`/`scriviJson`) finché non si assegna.

## 6. Vincoli

- Database condiviso con web, iOS e Android, nessuno staging: il deploy di `ai-workout`
  colpisce tutti. La modalità nuova deve essere **additiva**: le richieste vecchie si
  comportano come oggi.
- La quota di Gemini gratuito è di 20 richieste al giorno; c'è la riserva Groq che esiste già.
- Regola 5-bis/5-quater: vale per tutte le categorie con blocchi (Hyrox, Corsa, Gym).
- Desktop: la funzione è del coach, quindi va anche nella versione desktop. Va verificata lì.

## 7. Quando è finito (deciso dal committente)

1. Esempio Sara + «+10% intensità, mercoledì la slitta diventa burpees» → la settimana dopo
   in bozza, con i tre workout nei giorni giusti e i cambi fatti.
2. Le mosse impossibili vengono scartate e segnalate in chiaro.
3. Prima di confermare si vede il riassunto dell'esecuzione.
4. «Assegna settimana» crea i workout e l'atleta riceve le notifiche; «Annulla» non lascia niente.
5. Funziona per Hyrox, Corsa e Gym; Custom si copia identico.
6. Test verdi e `ai-workout` pubblicata.

## 8. Lasciato a chi costruisce (scelte di Claude, correggibili)

- Il formato JSON delle mosse e come si indirizzano gli elementi (giorno + indice).
- Come si applica una percentuale ai ritmi: «più intenso» vuol dire passo più veloce
  (`m:ss` diviso 1,1 per +10%), «meno intenso» più lento. Le zone (`Z3`) non cambiano con
  una percentuale: si segnala. Un cambio di zona va chiesto esplicitamente («Z3 → Z4»).
- I valori si arrotondano a numeri da coach (ripetizioni intere, kg al mezzo chilo, passo al
  secondo) e restano nei limiti del builder (ritmi fra 2:00 e 10:00 /km).
- Se la settimana di arrivo ha già dei workout: si aggiungono, con un avviso nell'anteprima.
- Workout assegnati a più atleti: si copia solo per l'atleta scelto.
