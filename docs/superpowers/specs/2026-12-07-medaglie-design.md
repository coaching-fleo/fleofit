# Medaglie · i badge dei progressi dell'atleta

> 07/12/2026. Design (brainstorming in sessione). Decisione del committente: la rosa di **8 medaglie**
> proposta in sessione, «Sì, scrivi la spec»; poi portate a **15** e grafica scelta in prova (07/12).

## Perché
L'atleta oggi vede cosa ha fatto (storico, statistiche), ma niente gli dice «sei a un passo da
qualcosa». Le medaglie premiano **l'abitudine**, non il talento: chi è costante le prende tutte,
anche se è lento. Danno sempre un **prossimo passo** visibile, ed è quello che stimola.

## Il nome: «Medaglie», non «badge»
In codice `badge` è già il numero sull'icona dell'app (`src/lib/badge.js`, `sincronizzaBadge`).
Per non confonderli, in codice e interfaccia si chiamano **medaglie** (`src/lib/medaglie.js`).

## Regola di fondo: si calcolano, non si salvano
Lo schema è congelato (CLAUDE.md §0-bis). Le medaglie sono una **funzione pura** dei dati che
l'app già legge: `athlete_workouts` (con `workouts.sections`), `come_stai`, i risultati gara.
- Nessuna tabella, nessuna migrazione.
- Una medaglia non si «perde» e non si «sbaglia»: si ricalcola ogni volta.
- Conseguenza accettata: se il coach elimina un workout completato, il conteggio può scendere.
  Le medaglie a **serie** (una volta raggiunte) si considerano prese guardando la storia intera,
  quindi non si perdono quando la serie corrente si interrompe.

## Le 15 medaglie

> 07/12/2026: erano 8; il committente ne ha aggiunte 7 («Le 8 consigliate», con Gare al posto di Prima gara).
> Escluse dalla rosa: Mattiniero (l'app non sa a che ora è stato fatto l'allenamento), Weekend, Mese pieno, Ripetute, Gara migliorata, Fedeltà.

| # | Medaglia | Livelli | Come si calcola |
|---|---|---|---|
| 1 | **Settimana piena** | una (si conta quante) | settimana lun–dom (`weekStartsOn: 1`) già **finita**, con almeno 1 workout assegnato e **tutti** `completed`. Gli allenamenti liberi contano solo come completati, mai come «assegnati mancanti» |
| 2 | **Serie** | 2 · 4 · 8 · 12 settimane | la più lunga sequenza di Settimane piene **consecutive** nella storia. Una settimana senza nulla assegnato (pausa, `pausa.js`) **non rompe** la serie e non la allunga |
| 3 | **Allenamenti** | 10 · 50 · 100 (poi 250) | numero di `athlete_workouts` `completed`, liberi compresi, Eventi esclusi |
| 4 | **Km di corsa** | 50 · 100 · 500 km | somma di `kmAllenamento` (`kmScarpe.js`) sui completati: usa i km dell'orologio se ci sono, se no la stima dagli step. Niente nuovo stimatore |
| 5 | **Ibrido** | una (si conta quante) | in uno stesso mese di calendario: almeno un completato Hyrox, uno Running e uno Gym |
| 6 | **Sincero** | 20 · 50 · 100 | completati con RPE dichiarato (**`rpeDichiarato`**, mai `parseNotesAndRpe`: il 5 di default non conta) **e** una nota scritta |
| 7 | **Check-in** | 7 · 30 giorni di fila | la più lunga serie di giorni consecutivi con una riga in `come_stai` |
| 8 | **Gare** | 1 · 3 · 5 | Eventi (`category: 'Event'`) passati con il risultato inserito (`risultatoGara.js`). Sostituisce «Prima gara» |
| 9 | **Hyrox** | 10 · 25 · 50 | completati con `category: 'Hyrox'` |
| 10 | **Runner** | 10 · 25 · 50 | completati con `category: 'Running'` |
| 11 | **Gym** | 10 · 25 · 50 | completati con `category: 'Gym'` |
| 12 | **Ore** | 10 · 50 · 100 ore | somma di `durataWorkout` (`stimaWorkout.js`) sui completati: è la durata **della scheda**, non quella reale (accettato) |
| 13 | **Doppietta** | una (si conta quante) | giorni con almeno due completati (Eventi esclusi) |
| 14 | **Dare tutto** | 10 · 25 · 50 | completati con `rpeDichiarato` ≥ 9 |
| 15 | **Lungo** | 15 · 21 · 30 km | la corsa singola con più km (`kmAllenamento`) fra i completati |

Ogni medaglia restituisce: `{ id, livello, prossimo, mancano, presaIl }`.
- `livello`: il più alto raggiunto (o `null`).
- `prossimo` / `mancano`: il livello successivo e quanto manca, per la barra di avanzamento
  («Ancora 3 allenamenti»). Per le medaglie senza livelli, `mancano` è `null`.
- `presaIl`: la data dell'evento che ha fatto scattare il livello attuale (ultimo workout che ha
  superato la soglia), quando si sa; se no `null` (mai una data inventata, §9).

### Escluse, apposta
- Massimali, peso, misure (escluse per ora dal committente).
- Velocità, tempi, classifiche fra atleti: demotivano chi è indietro; le sfide stanno nei Team.
- «Gara migliorata» (tempo HYROX più basso): rimandata, serve uno storico di risultati affidabile.

## Dove si vedono (scelto in prova il 07/12/2026, copia `../fleofit-app-medaglie`)

### Lo scudo
Ogni medaglia è uno **scudo** SVG (reference del committente): fondo scuro con una luce dall'alto,
bordo **giallo PUSHFIT** sfumato (non il lime della reference), contorno interno, **sigla grande in
monospace** (`10`, `50K`, `10h`, `×6`) e icona lucide piccola sotto, con ombre leggere.
Da sbloccare: stesso scudo in grigio metallico, contorno **tratteggiato**, sigla = il prossimo livello.
Rilievo «a metà strada»: provate sia la versione piatta sia quella molto metallica, scartate entrambe.
Il riferimento esatto è `Scudo` in `src/components/ProposteMedaglie.jsx` della copia di prova.
Misure: 50px in Home, 54px nella griglia del profilo, 64px nella card «Ci sei quasi», 96–110px nei fogli.

### Atleta
- **Home**: sotto «Prossimo obiettivo», sezione «Le tue medaglie» con **solo le conquistate**, una fila
  orizzontale da scorrere, e «Tutte» → `/profile/medaglie`. Nessuna conquistata = niente sezione.
- **Profilo**: riga «Medaglie» nel gruppo «Il mio allenamento», sotto «Personal record», con il
  dettaglio «N conquistate · M da sbloccare». Apre la sotto-pagina **`/profile/medaglie`**
  (`SEZIONI_PROFILO`):
  1. card «**Ci sei quasi**»: la medaglia con la barra più piena, scudo grigio, «Ancora N …»;
  2. «**Conquistate**» con «N di 15», griglia da 4;
  3. «**Da sbloccare**»: il prossimo livello di ogni medaglia a livelli, griglia da 4, con barra e
     «Ancora N …» (singolare/plurale giusti); le medaglie a conteggio non ci stanno.
- Un tocco su uno scudo apre il foglio (stile dei modali esistenti, X con `aria-label="Chiudi"`):
  scudo grande, cosa vuol dire, i livelli a pillole, «Presa il …» o «Ancora N …».

### Coach
- **Scheda atleta**: una riga compatta «Medaglie» con gli scudi piccoli delle conquistate (solo lettura).
  Serve al coach per complimentarsi; nessun confronto fra atleti.

## «Nuova medaglia»
Quando l'atleta apre la Home e c'è una medaglia (o un livello) **nuova** rispetto all'ultima volta:
un foglio festoso una volta sola (`vibraSuccesso` di `aptica.js`, animazione dai keyframe di
`index.css`, mai `animate-in`). Più medaglie insieme = un foglio solo con l'elenco.
- Memoria **del dispositivo**: `pushfit_medaglie_viste_<uid>` = `{ [id]: livello }`, con
  `leggiJson`/`scriviJson`. Su un telefono nuovo non c'è: la **prima** lettura scrive lo stato
  attuale **senza** festeggiare (niente pioggia di medaglie a chi ha già l'app).
- Mai durante il timer, mai insieme a «Come stai oggi», all'invito notifiche o a «Collega il tuo
  orologio» nella stessa apertura: aspetta la prossima.
- **Niente push** per ora: la notifica dal server richiederebbe di ricordare lato server cosa è già
  stato festeggiato, cioè una tabella. Si può aggiungere più avanti con un sì.

## Interruttore
Riga `medaglie` in `funzioni_app` (`spenta`/`admin`/`tutti`), letta con `useFunzione`, così si
prova prima da admin. ⚠️ Inserire una riga in `funzioni_app` è un dato, non uno schema: va
comunque fatto a mano dal committente nel SQL editor (controllare l'URL di produzione). Senza la
riga la funzione resta spenta.

## File
- `src/lib/medaglie.js` — **pura**: `calcolaMedaglie({ workouts, comeStai, oggi })` e
  `nuoveMedaglie(attuali, viste)`. Riusa `kmAllenamento`, `rpeDichiarato`, `durataWorkout`, `startOfWeek`.
- `src/lib/__tests__/medaglie.test.js` — ogni soglia, la pausa che non rompe la serie, la
  settimana in corso che non conta, RPE mancante, telefono nuovo che non festeggia. Ogni test
  visto fallire rompendo il codice (§9).
- `src/useMedaglie.js` — legge i dati (gli stessi del profilo, nessuna query in più dove possibile)
  e chiama la funzione pura.
- `src/components/medaglie/Scudo.jsx`, `MedaglieHome.jsx`, `MedagliePagina.jsx`, `FoglioMedaglia.jsx`,
  `FoglioNuovaMedaglia.jsx` — import pigro dal profilo e dalla Home, per non far crescere il chunk `index` (§2).
- Icone `lucide-react` dentro lo scudo SVG; nessuna immagine nuova.
- Demo: medaglie visibili in `npm run demo:atleta`.
- Memoria: `docs/memoria/medaglie.md` + riga nell'indice §11 di CLAUDE.md; chiave nuova al §8.

## Decisioni (confermate dal committente il 07/12/2026, «Sì, confermo»)
1. Il coach **vede** le medaglie nella scheda atleta, in sola lettura.
2. Gli allenamenti **liberi** contano per «Allenamenti» e «Km».
3. Le lezioni del **centro** (`athlete_workouts.lezione_id` valorizzato) contano per «Allenamenti»
   e «Km», **non** per «Settimana piena» (non sono assegnate dal coach: non la riempiono né la
   lasciano incompleta).
