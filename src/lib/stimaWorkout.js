// Quanto dura, quanto pesa e quanti blocchi ha un workout Hyrox in costruzione.
//
// Perché esiste: il builder era cieco. Si aggiungevano blocchi senza sapere se
// il riscaldamento stava mangiando metà seduta, e il coach se ne accorgeva solo
// leggendo la scheda finita. Il riepilogo in cima allo step 2 risponde a quelle
// tre domande, e la risposta va calcolata in un punto solo.
//
// ⚠️ È una STIMA, e l'interfaccia deve dirlo. Il timer guidato
// (`buildTimerSequence`) sa esattamente quanto dura un EMOM, ma per «For Time»,
// «Interval», «Cash In» e «Cash Out» non esiste una durata: sono cronometri
// liberi, il tempo lo fa l'atleta. Qui quei blocchi vengono stimati dagli
// esercizi, con le tre costanti dichiarate sotto. Nessun altro punto dell'app
// deve dedurne un dato "vero".
//
// `parseDuration` arriva da timerSequence e non viene ricopiata: interpreta le
// durate scritte a mano dal coach ("3:00", "30 sec", "5") ed è già coperta da
// test lì.

import { parseDuration } from './timerSequence'
import { intervalliDi } from './stazioniEmom'
import { isSled, isCarry } from './esercizi'

/** Un'esecuzione tranquilla di una ripetizione a corpo libero o con carico. */
export const SECONDI_PER_REP = 3
/** Cento metri di ergometro, sled o corsa dentro un blocco. */
export const SECONDI_PER_100M = 25
/** Un esercizio senza reps né metri ("Max", "-"): non è zero, ma non è misurabile. */
export const SECONDI_ESERCIZIO_IGNOTO = 60

/**
 * Quanto dura UN GIRO di un blocco a cronometro libero.
 *
 * 🔴 Sono i due numeri che il 09/09/2026 hanno chiuso BACKLOG #40, e vanno
 * letti sapendo cosa sostituiscono. Fino a quel giorno «For Time» e «Cash In»
 * erano stimati sommando gli esercizi — a ritmo di gara e con zero transizioni
 * — e lo stesso allenamento leggeva **24 minuti** nella scheda e **58** nella
 * Home, che aveva una formula tutta sua. Non era un arrotondamento: erano due
 * formule diverse, e nessuna delle due era sbagliata presa da sola.
 *
 * A decidere quale fosse quella giusta è stato il committente, che è la sola
 * persona che sa quanto durano davvero le sue sedute: **58**. La somma degli
 * esercizi misura il tempo in cui l'atleta si sta muovendo, non quello che
 * passa nel box — mancano le transizioni, il carico dello sled, il fiato fra
 * un giro e l'altro. Su un «For Time» quel divario è di tre volte.
 *
 * ⚠️ Il prezzo, ed è visibile in scheda: un «For Time» dichiara 15 minuti a
 * giro **qualunque cosa contenga**. Tre burpees e tre giri completi di Hyrox
 * pesano uguale. È il compromesso di una stima a forfait, ed è la ragione per
 * cui l'interfaccia continua a scrivere «≈» davanti a questi numeri.
 */
export const MINUTI_GIRO_FOR_TIME = 15
/**
 * Cash In e Cash Out: il TEMPO LIMITE si calcola dagli esercizi (02/12/2026,
 * richiesta del committente). Prima era un forfait di 5 minuti a giro,
 * qualunque cosa contenesse.
 *
 * 🔴 Ritarato il 16/12/2026 su un workout vero: SkiErg + Row da 1500 m a 3/10
 * dichiaravano 18′. Andando piano il committente li ha fatti a **2:20/500 m**
 * (14′ di lavoro): il Cash In è sempre leggero. I passi qui sotto sono quelli
 * a intensità 3 (`INTENSITA_CASH_BASE`); ergometri, corsa e bike accelerano
 * con l'intensità dell'esercizio (`fattoreIntensitaCash`). Il margine non è
 * più un +15% su tutto: è la pausa fra un esercizio e l'altro
 * (`SECONDI_CAMBIO_CASH`), poi si arrotonda al minuto sopra.
 */
export const SECONDI_100M_CASH = {
  ergo: 28,     // SkiErg, Row, tapis: 2:20/500 m a 3/10
  run: 28,      // corsa allo stesso passo tranquillo
  bike: 14,     // Assault/Echo Bike: il doppio dei metri nello stesso tempo
  // 50 m di sled = 5′: in gara sono 3′ (il committente, 02/12/2026), e qui
  // si lascia molto più tempo apposta. Non segue l'intensità.
  sled: 600,
  altro: 60,    // carry, lunges, burpees broad jump, bear crawl…
}
/** L'intensità a cui valgono i passi di `SECONDI_100M_CASH`, e quella di chi non la scrive. */
export const INTENSITA_CASH_BASE = 3
/**
 * Quanto più veloce (o lento) va un ergometro rispetto a 3/10: un secondo ogni
 * 100 m per punto di intensità. 1/10 → 2:30/500 m, 8/10 → 1:55, 10/10 → 1:45.
 */
export const fattoreIntensitaCash = (intensita) => {
  const n = parseInt(intensita, 10)
  const i = Number.isFinite(n) ? Math.min(Math.max(n, 1), 10) : INTENSITA_CASH_BASE
  return (31 - i) / (31 - INTENSITA_CASH_BASE)
}
/** La pausa fra un esercizio e l'altro del Cash In/Out: il margine del committente. */
export const SECONDI_CAMBIO_CASH = 60

const BIKE = ['Assault Bike', 'Echo Bike']
const ERGO_LENTI = ['SkiErg', 'Rowing', 'TrueForm Runner', 'Curve Treadmill']

/** I secondi di un esercizio dentro un Cash In/Out, con il metro del coach. */
export const durataEsercizioCash = (ex) => {
  if (!ex) return 0
  if (ex.name === 'Rest' || (ex.exTime && ex.exTime !== '-')) return durataEsercizio(ex)
  const metri = metriDi(ex.meters)
  if (metri === null) return durataEsercizio(ex)
  const nome = ex.name || ''
  const fattore = fattoreIntensitaCash(ex.intensity)
  const passo = BIKE.includes(nome) ? SECONDI_100M_CASH.bike * fattore
    : ERGO_LENTI.includes(nome) ? SECONDI_100M_CASH.ergo * fattore
      : nome === 'Run' || nome === 'Shuttle Run' ? SECONDI_100M_CASH.run * fattore
        : isSled(nome) ? SECONDI_100M_CASH.sled
          : SECONDI_100M_CASH.altro
  return Math.round((metri / 100) * passo)
}

/**
 * Il tempo limite di un Cash In/Out, in secondi: esercizi e pause di cambio ×
 * giri, arrotondato al minuto sopra, più il rest fra i giri. `0` su un
 * blocco vuoto, che non è stimabile.
 */
export const tempoLimiteCash = (block) => {
  const esercizi = block?.exercises || []
  if (esercizi.length === 0) return 0
  const giri = giriBlocco(block)
  const cambi = (esercizi.length - 1) * SECONDI_CAMBIO_CASH
  const lavoro = (esercizi.reduce((t, ex) => t + durataEsercizioCash(ex), 0) + cambi) * giri
  const arrotondato = Math.ceil(lavoro / 60) * 60
  // Il rest esiste solo FRA i round, quindi se ne contano round − 1.
  const rest = giri > 1 ? parseDuration(block.params?.rest) * (giri - 1) : 0
  return arrotondato + rest
}

/** I blocchi che portano il lavoro centrale — quelli che meritano il tratto pieno. */
export const BLOCCHI_DI_LAVORO = new Set(['ON/OFF', 'EMOM', 'AMRAP', 'For Time', 'Interval'])

const interoPositivo = (v, ripiego) => {
  const n = parseInt(v, 10)
  return Number.isFinite(n) && n > 0 ? n : ripiego
}

/**
 * I metri di un valore come "500m". "Max" e "-" non sono una distanza.
 *
 * ⚠️ Esportata il 01/09/2026 per `src/lib/reportAtleta.js`, che somma i metri
 * per movimento: una seconda copia di questa espressione regolare vorrebbe dire
 * che «500 m» con lo spazio conta in una schermata e non nell'altra, senza
 * nessun errore da nessuna parte.
 */
export const metriDi = (v) => {
  const m = String(v ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*m$/i)
  return m ? parseFloat(m[1].replace(',', '.')) : null
}

/** Le calorie di un valore come "20 cal" (ergometri, dal 14/12/2026), o null. */
export const calorieDi = (v) => {
  const m = String(v ?? '').trim().match(/^(\d+)\s*(?:cal|kcal)$/i)
  return m ? parseInt(m[1], 10) : null
}

/**
 * I secondi di una caloria di ergometro: sulle bike se ne fa una ogni 3″
 * (20 cal ≈ 1′), su remo, SkiErg e tapis una ogni 4″ (20 cal ≈ 1′20″).
 */
export const SECONDI_PER_CAL = { bike: 3, altro: 4 }
const secondiCalorie = (ex, cal) =>
  cal * (['Assault Bike', 'Echo Bike'].includes(ex?.name) ? SECONDI_PER_CAL.bike : SECONDI_PER_CAL.altro)

/**
 * I secondi stimati di un esercizio, una volta sola.
 *
 * ⚠️ L'esercizio "Rest" tiene la propria durata in `meters`, non in `exTime`:
 * è così che ExercisePicker lo salva (REST_TIME_OPTIONS finisce lì dentro).
 * Chi legge `meters` come una distanza su un Rest ottiene un numero enorme.
 */
export const durataEsercizio = (ex) => {
  if (!ex) return 0
  if (ex.name === 'Rest') return parseDuration(ex.meters)
  if (ex.exTime && ex.exTime !== '-') return parseDuration(ex.exTime)

  const metri = metriDi(ex.meters)
  if (metri !== null) return Math.round((metri / 100) * SECONDI_PER_100M)
  const cal = calorieDi(ex.meters)
  if (cal !== null) return secondiCalorie(ex, cal)

  const reps = parseInt(ex.reps, 10)
  if (Number.isFinite(reps) && reps > 0) return reps * SECONDI_PER_REP

  return SECONDI_ESERCIZIO_IGNOTO
}

const sommaEsercizi = (esercizi = []) =>
  esercizi.reduce((totale, ex) => totale + durataEsercizio(ex), 0)

/**
 * Quante volte il blocco ripete i propri esercizi.
 *
 * ⚠️ Su un EMOM i round sono gli INTERVALLI e la lista si ripete; su un ON/OFF
 * sono i GIRI del circuito, e ogni giro fa tutti gli esercizi (`durataBlocco`).
 * ⚠️ I ripieghi (10 per EMOM e ON/OFF, 3 per For Time, 1 per gli altri) sono
 * quelli che BlockPickerModal assegna alla creazione e che la riga di riepilogo
 * del blocco chiuso dichiara: un blocco appena aggiunto e mai aperto deve
 * pesare quanto la riga sotto di esso dice. Sono esportati e non ricopiati
 * perché `src/lib/reportAtleta.js` conta i movimenti giro per giro e deve
 * contarne quanti `durataBlocco` ne ha stimati: due elenchi di ripieghi
 * darebbero due numeri diversi per lo stesso allenamento in due schermate, e
 * nessuno dei due sarebbe sbagliato preso da solo.
 */
export const giriBlocco = (block) => {
  const p = block?.params || {}
  switch (block?.type) {
    case 'EMOM':
    case 'ON/OFF':
      return interoPositivo(p.rounds, 10)
    case 'For Time':
      return interoPositivo(p.rounds, 1)
    case 'Interval':
    case 'Cash In':
    case 'Cash Out':
      return interoPositivo(p.rounds, 1)
    default:
      return 1
  }
}

/**
 * I secondi stimati di un blocco.
 *
 * I default coincidono con quelli che BlockPickerModal assegna alla creazione e
 * con quelli del riepilogo testuale in HyroxBlock: un blocco appena aggiunto e
 * mai aperto deve pesare quanto la riga sotto di esso dichiara.
 */
export const durataBlocco = (block) => {
  if (!block) return 0
  const p = block.params || {}
  const esercizi = block.exercises || []
  const giri = giriBlocco(block)

  switch (block.type) {
    case 'WarmUp':
    case 'Rest':
      return parseDuration(p.duration || '3:00')
    case 'AMRAP':
      return parseDuration(p.duration || '10:00')
    case 'EMOM':
      return parseDuration(p.interval || '1:00') * giri
    case 'ON/OFF':
      // ⚠️ «Round» qui sono i GIRI DEL CIRCUITO (dal 13/10/2026), non gli
      // intervalli: ogni esercizio è un ON + OFF, e il giro li fa tutti. Con
      // 50/10, 7 esercizi e 4 round sono 28 intervalli, cioè 28′ — prima ne
      // venivano 4, e il timer si fermava al quarto esercizio. Senza
      // esercizi il giro vale un intervallo solo.
      return (parseDuration(p.on || '1:00') + parseDuration(p.off || '1:00')) *
        giri * Math.max(esercizi.length, 1)
    // ⚠️ «For Time» è un cronometro libero, stimato a forfait per giro (vedi
    // MINUTI_GIRO_FOR_TIME). «Cash In/Out» ha il suo tempo limite dagli
    // esercizi (`tempoLimiteCash`).
    // «Interval» no — lì ogni esercizio dichiara il proprio `exTime`, quindi
    // la somma è un dato e non una stima.
    case 'For Time':
      // La PUSHFIT CHALLENGE già fatta (15/12/2026, richiesta del committente):
      // il server scrive il tempo vero del timer in `fatto_ms`
      // (challenge_tempo_2026-12-15.sql), e quello vale al posto del time cap.
      if (Number(block.fatto_ms) > 0) return Math.round(Number(block.fatto_ms) / 1000)
      // Dal 15/10/2026 il For Time è a time cap: dura il suo tempo, come un
      // AMRAP. Il forfait qui sotto resta per i For Time vecchi, a round.
      if (p.timecap && parseDuration(p.timecap) > 0) return parseDuration(p.timecap)
      // ⚠️ Il forfait vale solo su un blocco che contiene qualcosa. Un «For
      // Time» ancora vuoto NON dura 45 minuti: non è stimabile, e la scheda
      // deve poter scrivere «—» invece di «0:00» (CLAUDE.md §9-undecies
      // punto 2). C'è un test, ed è quello che ha preso questa svista.
      return esercizi.length === 0 ? 0 : MINUTI_GIRO_FOR_TIME * 60 * giri
    case 'Interval':
      return sommaEsercizi(esercizi) * giri
    case 'Cash In':
    case 'Cash Out':
      return tempoLimiteCash(block)
    default:
      return sommaEsercizi(esercizi)
  }
}

/**
 * Quanto la scala RPE va "decompressa" prima di poterla mediare.
 *
 * ⚠️ Non è una costante di comodo. Una media aritmetica sottostima sempre uno
 * sforzo variabile: un Cash In tranquillo davanti a un AMRAP durissimo produce
 * un numero che nessuno dei due blocchi ha mai visto, e la scheda dichiara un
 * allenamento più leggero di quello che sarà. È lo stesso problema per cui nel
 * ciclismo esiste la Normalized Power invece della potenza media.
 *
 * Il rimedio è mediare le intensità elevate a potenza e poi tornare indietro
 * con la radice: i tratti duri pesano più di quanto durano, che è esattamente
 * come li ricorda chi si allena.
 *
 * Perché 3 e non 4 (l'esponente di Coggan): 4 è calibrato sui **watt**, una
 * grandezza fisica. L'RPE è già una scala percettiva compressa, quindi 4
 * sovracorregge — una seduta con metà lavoro davvero facile finirebbe per
 * leggersi quasi massimale. Con 3 i casi onesti salgono di mezzo punto o poco
 * più, e quelli sbagliati davvero (5,8 su un ON/OFF a 10) salgono di due.
 */
export const ESPONENTE_SFORZO = 3

/**
 * L'RPE che ci si aspetta dal workout: la media di potenza delle intensità
 * dichiarate, pesata sul tempo che l'atleta ci passa dentro.
 *
 *     RPE = ( Σ dᵢ·rᵢ³ / Σ dᵢ ) ^ (1/3)
 *
 * Tre proprietà che valgono la formula, e che vanno mantenute se un giorno la
 * si cambia:
 *  - non è mai sotto la media aritmetica né sopra il massimo dichiarato, e su
 *    un workout a intensità uniforme torna **esattamente** quel valore: i
 *    workout già corretti non cambiano di un decimo;
 *  - non ha bisogno di sapere quali tipi di blocco "contano". Un Cash In fatto
 *    duro — in Hyrox capita — continua a pesare duro, perché a decidere è
 *    l'intensità che il coach ha dichiarato, non l'etichetta del blocco;
 *  - è continua e monotona: nessuna soglia che fa saltare il numero quando si
 *    sposta un round.
 *
 * Il peso è la durata stimata del blocco, distribuita fra i suoi esercizi in
 * proporzione a quanto durano: dentro lo stesso blocco 1000m di ski e 10
 * burpees non valgono uguale.
 *
 * ⚠️ Torna `null`, non 5, quando nessun esercizio dichiara un'intensità. È la
 * lezione di `rpeDichiarato()` in src/lib/rpe.js (CLAUDE.md §9-octies): un
 * ripiego travestito da misura è peggio di un trattino, perché il coach lo
 * legge come un dato.
 */
export const rpeAtteso = (blocks = []) => {
  let peso = 0
  let somma = 0

  for (const b of blocks) {
    // Solo gli esercizi che un'intensità la dichiarano davvero. Gli altri non
    // hanno un valore da mediare, e gli si darebbe un numero inventato.
    const dichiarati = (b?.exercises || [])
      // In un EMOM una stazione su più intervalli (src/lib/stazioniEmom.js)
      // occupa più tempo del blocco: pesa per quanti intervalli dura.
      .map(ex => ({
        rpe: parseInt(ex?.intensity, 10),
        secondi: durataEsercizio(ex) * (b?.type === 'EMOM' ? intervalliDi(ex) : 1),
      }))
      .filter(e => Number.isFinite(e.rpe) && e.rpe >= 1 && e.rpe <= 10)
    if (dichiarati.length === 0) continue

    // Un blocco stimato a zero pesa comunque uno: esiste, e la sua intensità è
    // stata dichiarata. Escluderlo lo renderebbe invisibile alla media.
    const durata = Math.max(durataBlocco(b), 1)
    const lavoro = dichiarati.reduce((t, e) => t + e.secondi, 0)

    for (const e of dichiarati) {
      // Se nessuno degli esercizi dichiarati ha una durata leggibile si divide
      // in parti uguali: meglio un peso piatto che perdere il blocco.
      const quota = lavoro > 0 ? e.secondi / lavoro : 1 / dichiarati.length
      const suo = durata * quota
      somma += Math.pow(e.rpe, ESPONENTE_SFORZO) * suo
      peso += suo
    }
  }

  if (peso === 0) return null
  return Math.round(Math.pow(somma / peso, 1 / ESPONENTE_SFORZO) * 10) / 10
}

/**
 * Il riepilogo completo dello step 2: i tre numeri in cima e i segmenti della
 * barra proporzionale sotto di essi.
 *
 * I segmenti conservano il tipo del blocco perché la barra li colora per tipo
 * (la tabella dei toni sta nel componente, non qui: è aspetto, non aritmetica).
 */
export const riepilogoWorkout = (blocks = []) => {
  const segmenti = blocks.map(b => ({
    id: b.id,
    tipo: b.type,
    secondi: durataBlocco(b),
    lavoro: BLOCCHI_DI_LAVORO.has(b.type),
  }))
  return {
    secondi: segmenti.reduce((t, s) => t + s.secondi, 0),
    blocchi: blocks.length,
    rpe: rpeAtteso(blocks),
    segmenti,
  }
}

/** I minuti da mostrare nel riepilogo: interi, perché è una stima. */
export const minutiStimati = (secondi) => Math.round((secondi || 0) / 60)

/** La durata di un blocco, nel formato con cui il coach scrive i tempi. */
export const mmss = (secondi) => {
  const s = Math.max(0, Math.round(secondi || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Il numero con la virgola, come si scrive in italiano. */
export const decimale = (n) => String(n).replace('.', ',')
