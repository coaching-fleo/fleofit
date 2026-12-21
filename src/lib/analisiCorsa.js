// L'analisi della corsa nel Report: zone, soglie stimate, carico e Forma.
// Logica PURA sulle righe corsa (`{ giorno, durata_s, fc_media, fc_max,
// parziali: [{ km, tempo_s, passo_s, fc }] }`, forma di `compattaCorsa.ts`).
// Un dato che manca è `null`: mai uno zero.
import { format } from 'date-fns'

export const FUNZIONE_ANALISI_CORSA = 'analisi_corsa'
export const FUNZIONE_ANALISI_CORSA_ATLETA = 'analisi_corsa_atleta'

const GIORNI_STIMA = 84 // 12 settimane
const FINESTRA_SOGLIA_S = 1200 // 20 minuti
const TOLLERANZA_PICCO = 3 // bpm
const FITNESS_GIORNI = 42
const FATICA_GIORNI = 7
const STORICO_MINIMO = 28

const ok = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0

function aggiungiGiorni(giorno, n) {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 0..4 (Z1..Z5) o `null`. Con la FC soglia: Friel; senza: % della FC max. */
export function zonaDi(fc, soglie) {
  if (!ok(fc) || !soglie) return null
  if (ok(soglie.fcSoglia)) {
    const p = (fc / soglie.fcSoglia) * 100
    return p < 85 ? 0 : p < 90 ? 1 : p < 95 ? 2 : p < 100 ? 3 : 4
  }
  if (ok(soglie.fcMax)) {
    const p = (fc / soglie.fcMax) * 100
    return p < 60 ? 0 : p < 70 ? 1 : p < 80 ? 2 : p < 90 ? 3 : 4
  }
  return null
}

/**
 * Minuti in ognuna delle cinque zone, o `null` senza FC. Un parziale senza fc
 * va nella zona della fc media della corsa; senza nemmeno quella resta fuori.
 */
export function minutiInZona(corsa, soglie) {
  const minuti = [0, 0, 0, 0, 0]
  let trovato = false
  const zonaMedia = zonaDi(corsa?.fc_media, soglie)
  for (const p of Array.isArray(corsa?.parziali) ? corsa.parziali : []) {
    const z = zonaDi(p.fc, soglie) ?? zonaMedia
    if (z === null || !ok(p.tempo_s)) continue
    minuti[z] += p.tempo_s / 60
    trovato = true
  }
  if (trovato) return minuti
  if (zonaMedia === null || !ok(corsa?.durata_s)) return null
  minuti[zonaMedia] = corsa.durata_s / 60
  return minuti
}

/** TRIMP di Edwards: minuti per zona × peso 1..5. `null` senza FC. */
export function caricoCorsa(corsa, soglie) {
  const m = minutiInZona(corsa, soglie)
  return m ? m.reduce((somma, min, i) => somma + min * (i + 1), 0) : null
}

const conFc = (c) => ok(c.fc_media) || (Array.isArray(c.parziali) && c.parziali.some(p => ok(p.fc)))

/**
 * Fitness (42 giorni), Fatica (7) e Forma = Fitness − Fatica, un punto al
 * giorno da `da` a `a`; il calcolo parte 42 giorni prima di `da`. Le corse
 * davvero senza FC non contano e si contano a parte (`senzaFc`, nel periodo).
 * `affidabile`: la corsa con FC più vecchia è ad almeno 28 giorni da `da`.
 * Senza una serie vera `punti` è `null` (mai una serie di zeri) e `motivo` dice
 * perché: `'senzaSoglie'` (né FC max né FC soglia) o `'nessunCarico'` (nessuna
 * corsa con carico da `da − 42` ad `a`).
 */
export function serieForma(corse, soglie, da, a) {
  const lista = Array.isArray(corse) ? corse : []
  const dal = aggiungiGiorni(da, -FITNESS_GIORNI)
  const conSoglie = ok(soglie?.fcMax) || ok(soglie?.fcSoglia)
  const carichi = new Map()
  let senzaFc = 0
  let primo = null
  for (const c of lista) {
    if (!conFc(c)) {
      if (c.giorno >= da && c.giorno <= a) senzaFc++
      continue
    }
    if (primo === null || c.giorno < primo) primo = c.giorno
    const carico = conSoglie ? caricoCorsa(c, soglie) : null
    if (carico !== null && c.giorno >= dal && c.giorno <= a) carichi.set(c.giorno, (carichi.get(c.giorno) || 0) + carico)
  }
  const affidabile = primo !== null && primo <= aggiungiGiorni(da, -STORICO_MINIMO)
  if (!conSoglie) return { punti: null, senzaFc, affidabile, motivo: 'senzaSoglie' }
  if (carichi.size === 0) return { punti: null, senzaFc, affidabile, motivo: 'nessunCarico' }
  let fitness = 0
  let fatica = 0
  const punti = []
  for (let g = dal; g <= a; g = aggiungiGiorni(g, 1)) {
    const carico = carichi.get(g) || 0
    fitness += (carico - fitness) / FITNESS_GIORNI
    fatica += (carico - fatica) / FATICA_GIORNI
    if (g >= da) punti.push({ giorno: g, fitness, fatica, forma: fitness - fatica })
  }
  return { punti, senzaFc, affidabile, motivo: null }
}

// La finestra di km interi consecutivi (≥ 20 minuti) con la FC media, pesata sul tempo, più alta.
function finestraPiuIntensa(parziali) {
  const interi = (Array.isArray(parziali) ? parziali : []).filter(p => Number.isInteger(p.km) && ok(p.tempo_s) && ok(p.fc))
  let migliore = null
  for (let i = 0; i < interi.length; i++) {
    let tempo = 0
    let fcPerTempo = 0
    for (let j = i; j < interi.length; j++) {
      if (j > i && interi[j].km !== interi[j - 1].km + 1) break
      tempo += interi[j].tempo_s
      fcPerTempo += interi[j].fc * interi[j].tempo_s
      if (tempo >= FINESTRA_SOGLIA_S) {
        const fc = fcPerTempo / tempo
        if (!migliore || fc > migliore.fc) migliore = { fc, passo_s: tempo / (j - i + 1) }
      }
    }
  }
  return migliore
}

/**
 * Soglie stimate dalle corse delle 12 settimane prima di `oggi`. Ogni campo è
 * `{ valore, corse }` o `null` se i dati non bastano.
 */
export function stimaSoglie(corse, oggi) {
  const fine = format(oggi, 'yyyy-MM-dd')
  const inizio = aggiungiGiorni(fine, -GIORNI_STIMA)
  const recenti = (Array.isArray(corse) ? corse : []).filter(c => c.giorno >= inizio && c.giorno <= fine)

  const massimi = recenti.map(c => c.fc_max).filter(ok)
  // Un picco senza un'altra corsa entro 3 bpm è un errore del sensore.
  const tenuti = massimi.length >= 3
    ? massimi.filter((v, i) => massimi.some((w, k) => k !== i && Math.abs(w - v) <= TOLLERANZA_PICCO))
    : []
  const fcMax = tenuti.length ? { valore: Math.max(...tenuti), corse: tenuti.length } : null

  let migliore = null
  let conFinestra = 0
  for (const c of recenti) {
    const f = finestraPiuIntensa(c.parziali)
    if (!f) continue
    conFinestra++
    if (!migliore || f.fc > migliore.fc) migliore = f
  }
  return {
    fcMax,
    fcSoglia: migliore ? { valore: Math.round(migliore.fc), corse: conFinestra } : null,
    passoSoglia_s: migliore ? { valore: Math.round(migliore.passo_s), corse: conFinestra } : null,
  }
}

/** Il valore del coach vince su quello stimato, campo per campo; `fonte` dice di chi è. */
export function soglieValide(stimate, delCoach) {
  const fonte = {}
  const out = { fonte }
  for (const campo of ['fcMax', 'fcSoglia', 'passoSoglia_s']) {
    if (ok(delCoach?.[campo])) { out[campo] = delCoach[campo]; fonte[campo] = 'coach' }
    else if (ok(stimate?.[campo]?.valore)) { out[campo] = stimate[campo].valore; fonte[campo] = 'stima' }
    else { out[campo] = null; fonte[campo] = null }
  }
  return out
}
