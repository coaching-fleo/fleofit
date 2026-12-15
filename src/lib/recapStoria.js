// recapStoria.js — che cosa dice di sé un allenamento fatto, quando l'atleta
// lo mette sopra una storia.
//
// La forma è quella di Strava: qualcosa di grande e riconoscibile in cima, e
// sotto pochi numeri molto grandi. Dove Strava disegna il percorso, qui c'è
// **l'elenco di quello che si è fatto** — i blocchi con dentro i loro
// esercizi. È una decisione del committente, presa guardando la prima
// versione: quella disegnava un profilo di sforzo (un tratto per esercizio,
// alto quanto duro), era gradevole e **non si leggeva**. Una sagoma dice «è
// stata dura verso la fine»; l'elenco dice *che cosa hai fatto*, ed è la sola
// cosa che qualcuno voglia davvero sapere guardando la storia di qualcun altro.
//
// ⚠️ Il vincolo che governa ogni scelta qui dentro: **l'immagine verrà guardata
// piccola.** Quindi corpo grande. L'elenco però è sempre INTERO (dal
// 26/11/2026): lo sticker si allunga quanto serve, mai «+N esercizi».
//
// 🔴 La regola che governa i numeri: **niente valori inventati.**
// La durata è una STIMA (src/lib/stimaWorkout.js) e lo deve dire; l'RPE è
// quello che l'atleta ha DICHIARATO e se non l'ha dichiarato la cella non
// esiste. Una grafica esce dall'app e finisce sotto gli occhi di terzi: è
// l'ultimo posto in cui un ripiego travestito da misura può passare
// inosservato.
//
// Questo file è LOGICA PURA. Colori, dimensioni e font stanno in
// src/components/StoriaUI.jsx: qui non si decide come appare niente.

import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { categoriaDi, corsia } from './categorie'
import { dataValida, riepilogoCorsa } from './rigaArchivio'
import { getNormalizedBlocks } from './timerSequence'
import { parametriBlocco } from './rigaBlocco'
import { ERGOMETERS } from './constants'
import { nomeRiga, specificheRiga } from './tempoCheResta'
import { riepilogoWorkout, minutiStimati, decimale } from './stimaWorkout'
import { gruppiPerElenco, riepilogoGym } from './gym'
import { fonteVisibile, eCorsa, positivo } from './attivitaGarmin'
import { partiRipetuta, etichettaParte } from './ripetute'
import { nomeFase } from './riscaldamentoCorsa'
import { eChallenge, STAZIONI_CHALLENGE, formatTempoChallenge, quantoStazione, coloriParziali } from './challenge'

// 🔴 NESSUN TETTO di righe (decisione del committente, 26/11/2026). Fino a
// quel giorno l'elenco si fermava a 12 righe e chiudeva con «+N esercizi»; il
// committente non lo voleva: «vorrei vederlo sempre tutto, piuttosto lo
// facciamo molto lungo». Lo sticker si ritaglia sul contenuto, quindi
// cresce; la storia con lo sfondo (9:16 fisso) si rimpicciolisce. Non
// rimettere un «+N».

const isErgo = (nome) => ERGOMETERS.includes(nome)

/** Un valore assente o azzerato dal picker: «-» è il modo in cui si cancella. */
const pieno = (v) => v != null && String(v).trim() !== '' && v !== '-'


/**
 * Blocchi ed esercizi in gruppi, prima di sapere quanti ce ne stanno.
 *
 * ⚠️ Il dettaglio dell'intestazione viene da `parametriBlocco`, non da una
 * formula scritta qui: i ripieghi di un blocco mai aperto (10 giri per un
 * EMOM, 3 per un For Time) vivono in un punto solo, insieme a quelli con cui
 * `durataBlocco` stima la durata che finisce nella cella accanto.
 */
const gruppiBlocchi = (blocchi = []) => blocchi.map(b => ({
  intestazione: {
    genere: 'blocco',
    // Il tipo si scrive come lo scrive la scheda («Cash In», «WarmUp»): un
    // secondo vocabolario per le stesse cose è il modo in cui l'atleta non
    // riconosce più quello che ha appena letto nell'app.
    titolo: b?.type || 'Blocco',
    dettaglio: parametriBlocco(b) || '',
  },
  esercizi: (b?.exercises || []).map(ex => ({
    genere: 'esercizio',
    // «20 Burpees + Max Wall Balls» in EMOM e ON/OFF (src/lib/tempoCheResta.js).
    nome: pieno(ex?.name) ? nomeRiga(ex, b?.type) : 'Esercizio',
    specifiche: specificheRiga(ex, b?.type, isErgo),
  })),
}))

/**
 * Le fasi di una corsa, con la stessa struttura dei blocchi.
 *
 * Una fase semplice è una riga sola e non ha bisogno di un'intestazione: il
 * suo nome («Riscaldamento») è già la riga. Una ripetuta invece è un gruppo —
 * l'intestazione dice quanti giri, sotto ci sono corsa e recupero — ed è
 * l'unico punto della corsa in cui c'è davvero una gerarchia.
 */
const gruppiCorsa = (steps = []) => steps.map(step => {
  const misura = (durata, passo) => [durata, pieno(passo) && passo !== 'Libero' ? passo : '']
    .filter(pieno).join(' · ')

  if (step?.type === 'repeat') {
    const giri = parseInt(step?.rounds, 10)
    const volte = Number.isFinite(giri) && giri > 0 ? giri : 1
    return {
      intestazione: { genere: 'blocco', titolo: nomeFase(step), dettaglio: `${volte}×` },
      esercizi: partiRipetuta(step).map(p => ({
        genere: 'esercizio', nome: etichettaParte(p), specifiche: misura(p.duration, p.pace),
      })),
    }
  }
  return {
    intestazione: null,
    esercizi: [{
      genere: 'esercizio',
      nome: nomeFase(step) || 'Corsa',
      specifiche: misura(step?.duration, step?.pace),
    }],
  }
})

/** I gruppi appiattiti in righe: tutte, intestazione e poi i suoi esercizi. */
const impagina = (gruppi) => gruppi.flatMap(g => g.intestazione ? [g.intestazione, ...g.esercizi] : g.esercizi)

/** Le righe di un testo libero, tutte, senza righe vuote in mezzo. */
const righeNota = (testo) => String(testo || '')
  .split('\n').map(r => r.trim()).filter(Boolean)
  .map(r => ({ genere: 'testo', testo: r }))

/**
 * Che cosa si è fatto, riga per riga.
 *
 * Torna un array **vuoto** quando non c'è niente da elencare (una gara, un
 * allenamento libero senza note): il chiamante deve poter togliere l'intero
 * blocco invece di disegnare una cornice attorno al nulla.
 *
 * ⚠️ Su un allenamento libero si legge **`coach_notes`, mai la nota
 * dell'atleta**. La prima è il contenuto dell'allenamento; la seconda è il
 * riscontro che l'atleta ha lasciato al coach, e può contenere qualunque cosa:
 * pubblicarla su una storia — magari esportata dal coach, dalla scheda di
 * qualcun altro — non è una decisione che spetta a questa funzione.
 */
export const righeAllenamento = (workout) => {
  const sections = workout?.sections || {}
  const categoria = categoriaDi(sections)

  if (categoria === 'Event') return []
  if (categoria === 'Custom') return righeNota(workout?.coach_notes)
  if (categoria === 'Running') return impagina(gruppiCorsa(sections.steps || []))
  if (categoria === 'Gym') return impagina(gruppiPerElenco(sections.gym || []))
  return impagina(gruppiBlocchi(getNormalizedBlocks(workout || {})))
}

// I chilometri come si scrivono in italiano, senza l'unità: la cella la mostra
// a parte, più piccola.
const chilometri = (metri) => {
  const km = metri / 1000
  return decimale(km >= 10 ? Math.round(km) : Math.round(km * 10) / 10)
}

const intensitaDichiarata = (v) => {
  const n = parseInt(v, 10)
  return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null
}

/**
 * Le celle grandi sotto l'elenco: al massimo tre, e mai una vuota.
 *
 * 🔴 `≈` davanti alla durata non è un vezzo. È la stessa stima del riepilogo
 * del builder e della scheda: il timer sa quanto dura un EMOM, ma «For Time» e
 * «Cash In» sono cronometri liberi e lì il tempo lo fa l'atleta. Su una story
 * quel numero viene letto come un cronometro, quindi il segno che dice «circa»
 * è l'unica cosa che lo separa da una bugia.
 *
 * 🔴 L'RPE è quello DICHIARATO. Se manca, la cella non ripiega su 5 né sull'RPE
 * atteso: passa all'intensità che il coach ha scritto, che è comunque un valore
 * dichiarato da qualcuno, sotto la sua etichetta. Se manca anche quella, le
 * celle diventano due.
 */
// `minutiVeri`: la durata misurata dall'orologio (Garmin), quando c'è. Prende
// il posto della stima nella cella della durata, senza il `≈`; non aggiunge
// una cella dove la stima non ne aveva una. `fonte` («Garmin Forerunner 265»)
// resta sulla cella: le linee guida di marchio Garmin la vogliono accanto al dato.
export const celleStoria = (workout, { rpe = null, minutiVeri = null, fonte = null } = {}) => {
  const sections = workout?.sections || {}
  const categoria = categoriaDi(sections)
  const celle = []

  if (categoria === 'Running') {
    const r = riepilogoCorsa(sections.steps || [])
    if (r.puroDistanza && r.metri > 0) {
      celle.push({ chiave: 'distanza', valore: chilometri(r.metri), unita: 'km', etichetta: 'Distanza' })
    } else if (r.puroTempo && r.minuti > 0) {
      celle.push({ chiave: 'durata', valore: String(Math.round(r.minuti)), unita: 'min', etichetta: 'Durata' })
    }
    if (r.fasi > 0) celle.push({ chiave: 'fasi', valore: String(r.fasi), etichetta: r.fasi === 1 ? 'Fase' : 'Fasi' })
  } else if (categoria === 'Gym') {
    const r = riepilogoGym(sections.gym || [])
    if (r.esercizi > 0) {
      const minuti = minutiStimati(r.secondi)
      if (minuti > 0) celle.push({ chiave: 'durata', valore: String(minuti), unita: 'min', circa: true, etichetta: 'Durata' })
      celle.push({ chiave: 'serie', valore: String(r.serie), etichetta: 'Serie' })
    }
  } else if (categoria !== 'Custom' && categoria !== 'Event') {
    const blocchi = getNormalizedBlocks(workout || {})
    if (blocchi.length > 0) {
      const minuti = minutiStimati(riepilogoWorkout(blocchi).secondi)
      if (minuti > 0) celle.push({ chiave: 'durata', valore: String(minuti), unita: 'min', circa: true, etichetta: 'Durata' })
      celle.push({ chiave: 'blocchi', valore: String(blocchi.length), etichetta: blocchi.length === 1 ? 'Blocco' : 'Blocchi' })
    }
  }

  const dichiarato = Number.isFinite(rpe) ? rpe : null
  const intensita = intensitaDichiarata(sections.intensity)
  if (dichiarato !== null) {
    celle.push({ chiave: 'rpe', valore: String(dichiarato), unita: '/10', etichetta: 'RPE' })
  } else if (intensita !== null) {
    celle.push({ chiave: 'intensita', valore: String(intensita), unita: '/10', etichetta: 'Intensità' })
  }

  if (Number.isFinite(minutiVeri) && minutiVeri > 0) {
    const i = celle.findIndex(c => c.chiave === 'durata')
    if (i >= 0) celle[i] = { chiave: 'durata', valore: String(minutiVeri), unita: 'min', etichetta: 'Durata', ...(fonte ? { fonte } : {}) }
  }

  return celle.slice(0, 3)
}

/**
 * Tutto quello che la grafica deve mostrare, in un oggetto solo.
 *
 * `data` arriva dal chiamante e non si legge da `workout.date` e basta: per
 * l'atleta la scheda porta già `completed_date` in quel campo, ma per il coach
 * che condivide la scheda di qualcun altro no — e la data di un recap è il
 * giorno in cui l'allenamento è stato FATTO, non quello in cui era in
 * programma.
 */
export const recapStoria = (workout, { rpe = null, fatto = false, data = null, attivita = null, forma = null, classifica = null, tentativo = null, primo = null, record = null } = {}) => {
  const categoria = categoriaDi(workout?.sections)
  const giorno = dataValida(data) || dataValida(workout?.date)

  return {
    categoria,
    etichettaCategoria: corsia(categoria).etichetta,
    // ⚠️ `title` può essere `null` sui workout anteriori al titolo automatico
    // del 24/08/2026 (CLAUDE.md §5), e una grafica con un buco al posto del
    // titolo è peggio di una che dice che il titolo non c'è.
    titolo: (workout?.title || '').trim() || 'Senza titolo',
    data: giorno ? format(giorno, 'd MMMM yyyy', { locale: it }) : '',
    // ⚠️ Il giorno abbreviato: «domenica 30 ago» occupava mezza riga
    // dell'occhiello e rimandava a capo la corsia. Il giorno della settimana
    // serve a collocare l'allenamento, non a essere letto per intero.
    giornoBreve: giorno ? format(giorno, 'EEE d MMM', { locale: it }) : '',
    fatto: !!fatto,
    celle: celleStoria(workout, { rpe }),
    righe: righeAllenamento(workout),
    orologio: datiOrologio(attivita, forma),
    challenge: datiChallenge(workout, classifica, tentativo, primo, record),
  }
}

// ── La PUSHFIT CHALLENGE (15/12/2026) ──

/**
 * Lo sticker della challenge: il tempo del timer al centesimo, le quattro
 * stazioni del sesso scelto e, se c'è, la posizione in classifica.
 *
 * 🔴 Niente inventato. Il tempo è `fatto_ms` (lo scrive il server dal timer
 * dell'app, challenge_tempo_2026-12-15.sql): senza, nessun tempo. La posizione
 * passa da `classifica` (`{ posizione, tempoMs }`, la riga `mio` di
 * challenge_classifica) e vale solo se è QUESTO tentativo: la classifica tiene
 * il tempo migliore, e mettere «3°» sotto un tentativo più lento sarebbe falso.
 * Quanti sono in classifica NO (committente, 15/12/2026): solo la posizione.
 * I parziali (`tentativo`, la riga mia di challenge_risultati) solo se sono di
 * questo tempo, uno per stazione.
 * Un workout che non è della challenge dà `null`, e lo sticker resta quello di sempre.
 */
export const datiChallenge = (workout, classifica = null, tentativo = null, primo = null, record = null) => {
  if (!eChallenge(workout)) return null
  const sesso = workout.sections.sesso === 'donna' ? 'donna' : 'uomo'
  const ms = Number(workout.sections.blocks?.[0]?.fatto_ms)
  const tempoMs = Number.isFinite(ms) && ms > 0 ? ms : null
  const pos = Number(classifica?.posizione)
  const posizione = tempoMs && Number.isInteger(pos) && pos > 0 && Number(classifica?.tempoMs) === tempoMs
    ? { valore: pos }
    : null
  // I parziali solo se sono di QUESTO tempo: uno per stazione, tutti positivi,
  // e la somma uguale al totale (il cronometro li fa così: cronoStop).
  const elenco = STAZIONI_CHALLENGE[sesso]
  const p = Array.isArray(tentativo?.parziali) ? tentativo.parziali.map(Number) : []
  const parzialiBuoni = tempoMs && Number(tentativo?.tempoMs) === tempoMs && p.length === elenco.length
    && p.every(x => Number.isFinite(x) && x > 0) && Math.abs(p.reduce((a, b) => a + b, 0) - tempoMs) <= 50
  // Il colore di ogni parziale, come nel cronometro e sulla TV (`coloriParziali`):
  // fucsia se batte il primo in classifica, se no verde o giallo contro il mio
  // `record` di prima della prova. Senza riferimenti, nessun colore.
  const colori = parzialiBuoni ? coloriParziali(p, primo, record) : []
  return {
    sesso,
    etichettaSesso: sesso === 'donna' ? 'Donne' : 'Uomini',
    tempo: tempoMs ? formatTempoChallenge(tempoMs) : null,
    posizione,
    stazioni: elenco.map((st, i) => ({
      nome: st.nome, specifiche: quantoStazione(st),
      parziale: parzialiBuoni ? formatTempoChallenge(p[i]) : null,
      colore: colori[i] || null,
    })),
  }
}

// ── I dati dell'orologio (09/12/2026, variante B scelta dal committente) ──

/** `45` min, oppure `1:12` h oltre l'ora: la cella mostra l'unità a parte. */
const tempoOrologio = (secondi) => {
  const minuti = Math.round(secondi / 60)
  return minuti < 60
    ? { valore: String(minuti), unita: 'min' }
    : { valore: `${Math.floor(minuti / 60)}:${String(minuti % 60).padStart(2, '0')}`, unita: 'h' }
}

const passoOrologio = (velocitaMs) => {
  const sec = Math.round(1000 / velocitaMs)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/**
 * Quello che l'orologio (Garmin o Apple Watch) ha misurato, per lo sticker:
 * `principali` accanto al percorso, `secondarie` in piccolo sotto.
 *
 * 🔴 Mai un dato inventato: ciò che l'orologio non ha mandato (o che vale zero)
 * non compare. Senza distanza (palestra, funzionale) i numeri secondari salgono
 * fra i principali, così la fila non resta con un buco. Nessun numero = `null`,
 * e lo sticker resta quello di sempre.
 * `fonte` sta sopra i numeri: le linee guida di marchio Garmin vogliono
 * «Garmin [modello]» accanto al dato.
 * `forma` (i punti del percorso, `dettagliCorsa(...).forma`) arriva solo da chi
 * può mostrarla: la scheda la passa con l'interruttore della corsa acceso.
 */
export const datiOrologio = (attivita, forma = null) => {
  if (!attivita) return null
  const d = attivita.dati || {}
  const principali = []
  if (positivo(attivita.distanza_m)) principali.push({ chiave: 'distanza', valore: chilometri(attivita.distanza_m), unita: 'km', etichetta: 'Distanza' })
  if (positivo(attivita.durata_s)) principali.push({ chiave: 'tempo', ...tempoOrologio(attivita.durata_s), etichetta: 'Tempo' })
  if (eCorsa(attivita.tipo) && positivo(d.velocita_media_ms)) principali.push({ chiave: 'passo', valore: passoOrologio(d.velocita_media_ms), unita: '/km', etichetta: 'Passo' })
  const secondarie = []
  if (positivo(d.fc_media)) secondarie.push({ chiave: 'fc', valore: String(Math.round(d.fc_media)), unita: 'bpm', etichetta: 'FC media' })
  if (positivo(d.dislivello_m)) secondarie.push({ chiave: 'dislivello', valore: `+${Math.round(d.dislivello_m)}`, unita: 'm', etichetta: 'Dislivello' })
  if (positivo(d.calorie)) secondarie.push({ chiave: 'calorie', valore: String(Math.round(d.calorie)), unita: 'kcal', etichetta: 'Calorie' })
  while (principali.length < 3 && secondarie.length > 0) principali.push(secondarie.shift())
  if (principali.length === 0) return null
  const conForma = Array.isArray(forma?.punti) && forma.punti.length >= 2
  return { fonte: fonteVisibile(attivita), principali, secondarie, forma: conForma ? forma : null }
}
