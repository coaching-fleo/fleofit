// La corsa di Garmin per l'interfaccia: numeri, parziali, confronto col
// programma e disegno del percorso. Logica PURA sul JSON salvato in
// `garmin_attivita.dati.dettagli` (forma prodotta da
// `supabase/functions/_shared/compattaCorsa.ts`; l'app non importa dalle
// Edge Function). Un dato che manca è `null` e non si mostra: mai uno zero.
import { eCorsa, positivo, chilometri, passo } from './attivitaGarmin'

export const FUNZIONE_CORSA = 'corsa_garmin'
/** Secondi al km oltre i limiti del passo chiesto che ancora contano «dentro». */
export const TOLLERANZA_S = 5

const MARGINE = 8

/**
 * I dettagli salvati, se di una corsa e di una versione che conosciamo, e se
 * c'è qualcosa da mostrare: parziali, un grafico disegnabile o una forma. Un
 * pacchetto vuoto (corsa senza campioni) non apre un foglio vuoto.
 */
export function dettagliCorsa(attivita) {
  if (!attivita || !eCorsa(attivita.tipo)) return null
  const d = attivita.dati?.dettagli
  if (!d || d.versione !== 1) return null
  const conParziali = Array.isArray(d.parziali) && d.parziali.length > 0
  const conForma = Array.isArray(d.forma?.punti) && d.forma.punti.length >= 2
  return conParziali || conForma || serieDisegnabile(d.serie) ? d : null
}

/**
 * «Vedi la corsa» si può offrire? Con i dettagli in mano (la scheda workout
 * legge la riga intera), o con la sola versione letta dal calendario
 * (`dettagli_v` di `leggiAttivitaPeriodo`): lì i dettagli si scaricano
 * all'apertura del foglio, uno alla volta.
 */
export function haDettagliCorsa(attivita) {
  if (!attivita || !eCorsa(attivita.tipo)) return false
  return !!dettagliCorsa(attivita) || attivita.dettagli_v === 1
}

/** «5:07» da secondi al km; `null` se il dato manca. */
export function formattaPasso(s) {
  if (!positivo(s)) return null
  const sec = Math.round(s)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/**
 * La distanza di un giro o di un passo con due decimali, come Garmin Connect:
 * «0,14 km», «2,00 km». Con un decimale solo i recuperi da 130–140 m
 * diventavano tutti «0,1 km» (09/12/2026). `null` se il dato manca.
 */
export function kmGiro(m) {
  if (!positivo(m)) return null
  return `${(m / 1000).toFixed(2).replace('.', ',')} km`
}

/**
 * Il tempo di un giro o di un passo: «3:44» per i giri ricostruiti dai
 * campioni (secondi interi), «3:43.7» e «1:30.0» per quelli del file FIT
 * (`decimi`), come Garmin Connect. `null` se il dato manca.
 */
export function tempoGiro(s, decimi = false) {
  if (!positivo(s)) return null
  const dieci = decimi ? Math.round(s * 10) : Math.round(s) * 10
  const sec = Math.floor(dieci / 10)
  const testo = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  return decimi ? `${testo}.${dieci % 10}` : testo
}

/** I (massimo) quattro numeri grandi della scheda: distanza, passo, FC, cadenza. */
export function numeriCorsa(attivita) {
  if (!attivita || !eCorsa(attivita.tipo)) return []
  const d = attivita.dati || {}
  const n = []
  if (positivo(attivita.distanza_m)) {
    n.push({ chiave: 'distanza', valore: chilometri(attivita.distanza_m).replace(' km', ''), unita: 'km', etichetta: 'Distanza' })
  }
  if (positivo(d.velocita_media_ms)) {
    n.push({ chiave: 'passo', valore: passo(d.velocita_media_ms).replace(' /km', ''), unita: '/km', etichetta: 'Passo medio' })
  }
  if (positivo(d.fc_media)) n.push({ chiave: 'fc', valore: String(Math.round(d.fc_media)), unita: 'bpm', etichetta: 'FC media' })
  if (positivo(d.cadenza_media)) n.push({ chiave: 'cadenza', valore: String(Math.round(d.cadenza_media)), unita: 'spm', etichetta: 'Cadenza' })
  return n
}

const kmTesto = (km) => String(km).replace('.', ',')

// Solo le parti che ci sono: «+7», «−5» o «+7 −5», mai «+0».
function dislivelloTesto(p) {
  const su = positivo(p.salita_m) ? Math.round(p.salita_m) : 0
  const giu = positivo(p.discesa_m) ? Math.round(p.discesa_m) : 0
  const parti = []
  if (su) parti.push(`+${su}`)
  if (giu) parti.push(`−${giu}`)
  return parti.length ? parti.join(' ') : null
}

/** Una riga per parziale al km (l'ultimo spezzone con il decimale). */
export function righeParziali(dettagli) {
  const parziali = Array.isArray(dettagli?.parziali) ? dettagli.parziali : []
  // Il più veloce solo fra i km interi: lo spezzone non fa classifica.
  let migliore = null
  for (const p of parziali) {
    if (Number.isInteger(p.km) && positivo(p.passo_s) && (migliore === null || p.passo_s < migliore)) migliore = p.passo_s
  }
  return parziali.map(p => ({
    km: kmTesto(p.km),
    passo: formattaPasso(p.passo_s) || '—',
    fc: positivo(p.fc) ? String(Math.round(p.fc)) : null,
    dislivello: dislivelloTesto(p),
    piuVeloce: Number.isInteger(p.km) && migliore !== null && p.passo_s === migliore,
  }))
}

/**
 * I parziali per uno spazio che non scorre (la scheda «Km per km» del recap):
 * al più `massimo` righe. I primi km, poi sempre il più veloce e l'ultimo se
 * stanno oltre, con una riga `{ salto: true }` dove si saltano dei km.
 * `nascosti` = quante righe restano fuori (si vedono in «Vedi la corsa»).
 */
export function parzialiInBreve(dettagli, massimo = 10) {
  const tutte = righeParziali(dettagli)
  if (tutte.length <= massimo) return { righe: tutte, nascosti: 0 }
  const veloce = tutte.findIndex(r => r.piuVeloce)
  const ultima = tutte.length - 1
  // Quanti km «di testa» restano dopo aver fatto posto a più veloce e ultimo.
  let testa = massimo
  for (let giro = 0; giro < 2; giro++) {
    const extra = new Set([veloce, ultima].filter(i => i >= testa))
    testa = massimo - extra.size
  }
  const tenute = [...tutte.keys()].filter(i => i < testa || i === veloce || i === ultima)
  const righe = []
  tenute.forEach((i, k) => {
    if (k > 0 && i - tenute[k - 1] > 1) righe.push({ salto: true })
    righe.push(tutte[i])
  })
  return { righe, nascosti: tutte.length - tenute.length }
}

// Il riscaldamento in bici o pre-run (src/lib/riscaldamentoCorsa.js), dal programma di Garmin.
const MODI_GIRO = { bike: 'Bike', prerun: 'Pre-run' }

const TIPI_PROGRAMMA = {
  riscaldamento: 'Riscaldamento',
  corsa: 'Corsa',
  recupero: 'Recupero',
  defaticamento: 'Defaticamento',
}

function chiestoDi(p) {
  if (p.obiettivo === 'zona') return positivo(p.zona) ? `Z${p.zona}` : null
  if (p.obiettivo === 'libero') return p.etichetta || 'Libero'
  const veloce = formattaPasso(p.veloce_s)
  const lento = formattaPasso(p.lento_s)
  if (veloce && lento) return `${veloce}–${lento} /km`
  const uno = veloce || lento
  return uno ? `${uno} /km` : null
}

function esitoDi(p, passo_s) {
  if (p.obiettivo !== 'passo' || !positivo(passo_s)) return null
  const minimo = positivo(p.veloce_s) ? p.veloce_s - TOLLERANZA_S : -Infinity
  const massimo = positivo(p.lento_s) ? p.lento_s + TOLLERANZA_S : Infinity
  if (minimo === -Infinity && massimo === Infinity) return null
  return passo_s >= minimo && passo_s <= massimo ? 'dentro' : 'fuori'
}

/** Il programma chiesto accanto al fatto, giro per giro; `null` senza programma. */
export function confrontoGiri(dettagli) {
  const programma = dettagli?.programma
  if (!Array.isArray(programma) || programma.length === 0) return null
  const giri = Array.isArray(dettagli.giri) ? dettagli.giri : []
  const righe = []
  programma.forEach((p, i) => {
    const g = giri[i]
    if (!g) return
    const fatto = formattaPasso(g.passo_s)
    righe.push({
      n: g.n,
      tipo: (TIPI_PROGRAMMA[p.tipo] || 'Corsa') + (p.tipo === 'riscaldamento' && MODI_GIRO[p.modo] ? ` · ${MODI_GIRO[p.modo]}` : ''),
      chiesto: chiestoDi(p),
      fatto: fatto ? `${fatto} /km` : '—',
      esito: esitoDi(p, g.passo_s),
    })
  })
  return righe
}

const num = (v) => Math.round(v * 10) / 10

/** La chiave della serie salvata per ogni linea del grafico. */
const CHIAVE_SERIE = { passo: 'passo_s', fc: 'fc', alt: 'alt' }

/**
 * Il grafico della corsa ha qualcosa da disegnare? Servono almeno due km
 * validi e diversi, e una delle serie MOSTRATE con due punti di fila (passo e
 * FC solo se > 0: uno zero è un buco, non una misura). La usano `GraficoCorsa`
 * per tornare `null` e chi lo incornicia per non lasciare un riquadro vuoto.
 */
export function serieDisegnabile(serie, mostra = ['passo', 'fc', 'alt']) {
  const km = Array.isArray(serie?.km) ? serie.km : []
  const kmValidi = km.filter(Number.isFinite)
  if (kmValidi.length < 2 || Math.max(...kmValidi) <= Math.min(...kmValidi)) return false
  return mostra.some(chiave => {
    const valori = serie[CHIAVE_SERIE[chiave]]
    if (!Array.isArray(valori)) return false
    const buono = (v) => Number.isFinite(v) && (chiave === 'alt' || v > 0)
    return valori.some((v, i) => i > 0 && buono(v) && buono(valori[i - 1]) && Number.isFinite(km[i]) && Number.isFinite(km[i - 1]))
  })
}

/**
 * Il percorso come segmenti SVG, uno per fascia di passo consecutiva, in un
 * quadrato di `lato` px con 8 px di margine. Ogni segmento riparte dall'ultimo
 * punto del precedente, così la linea non ha buchi.
 */
export function tracciaForma(forma, lato) {
  const punti = Array.isArray(forma?.punti) ? forma.punti : []
  if (punti.length < 2) return []
  const area = lato - 2 * MARGINE
  const xy = (p) => `${num(MARGINE + p[0] * area)} ${num(MARGINE + p[1] * area)}`
  const gruppi = []
  let corrente = null
  punti.forEach((p, i) => {
    if (!corrente || corrente.fascia !== p[2]) {
      corrente = { fascia: p[2], punti: i > 0 ? [punti[i - 1]] : [] }
      gruppi.push(corrente)
    }
    corrente.punti.push(p)
  })
  return gruppi
    .filter(g => g.punti.length >= 2)
    .map(g => ({ d: `M ${xy(g.punti[0])}${g.punti.slice(1).map(p => ` L ${xy(p)}`).join('')}`, fascia: g.fascia }))
}
