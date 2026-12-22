// L'analisi della corsa nel Report: zone, soglie stimate, carico e Forma.
// Logica PURA sulle righe corsa (`{ giorno, durata_s, fc_media, fc_max,
// parziali: [{ km, tempo_s, passo_s, fc }] }`, forma di `compattaCorsa.ts`).
// Un dato che manca è `null`: mai uno zero.
import { format, startOfWeek } from 'date-fns'
import { confrontoGiri } from './corsaGarmin'
import { categoriaDi } from './categorie'

export const FUNZIONE_ANALISI_CORSA = 'analisi_corsa'
export const FUNZIONE_ANALISI_CORSA_ATLETA = 'analisi_corsa_atleta'

const GIORNI_STIMA = 84 // 12 settimane
const FINESTRA_SOGLIA_S = 1200 // 20 minuti
const TOLLERANZA_PICCO = 3 // bpm
const FITNESS_GIORNI = 42
const FATICA_GIORNI = 7
const STORICO_MINIMO = 28
// Un'ora in zona 4 (alla soglia) fa 60 × 4 = 240 di Edwards. I limiti di
// `statoForma` sono quelli di TrainingPeaks, dove la stessa ora vale 100: senza
// questa divisione chi si allena bene risulta sempre «troppo carico».
const EDWARDS_PER_PUNTO = 2.4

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

/** TRIMP di Edwards (minuti per zona × peso 1..5) nella scala in cui un'ora in zona 4 vale 100. `null` senza FC. */
export function caricoCorsa(corsa, soglie) {
  const m = minutiInZona(corsa, soglie)
  return m ? m.reduce((somma, min, i) => somma + min * (i + 1), 0) / EDWARDS_PER_PUNTO : null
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

const FINESTRE_RECORD = [['5 km', 5], ['10 km', 10]]
const MEZZA_M = 21097
const COPPIA_CORSE_MINIME = 3

/** Km, ore, numero di corse e passo medio (sulle sole corse con distanza). */
export function numeriPeriodo(corse) {
  const lista = Array.isArray(corse) ? corse : []
  let metri = 0
  let secondiConDistanza = 0
  let secondi = 0
  for (const c of lista) {
    if (ok(c.durata_s)) secondi += c.durata_s
    if (ok(c.distanza_m)) {
      metri += c.distanza_m
      if (ok(c.durata_s)) secondiConDistanza += c.durata_s
    }
  }
  return {
    km: metri / 1000,
    ore: secondi / 3600,
    corse: lista.length,
    passoMedio_s: metri > 0 && secondiConDistanza > 0 ? secondiConDistanza / (metri / 1000) : null,
  }
}

/** Variazione come frazione; `null` se manca uno dei due numeri o `prima` è 0. */
export function variazione(ora, prima) {
  if (typeof ora !== 'number' || !Number.isFinite(ora) || !ok(prima)) return null
  return (ora - prima) / prima
}

/** Una riga per settimana (da lunedì) da `da` ad `a`: km e minuti per zona (`null` senza FC). */
export function settimaneCorsa(corse, soglie, da, a) {
  const lista = (Array.isArray(corse) ? corse : []).filter(c => c.giorno >= da && c.giorno <= a)
  const lunedi = (g) => format(startOfWeek(new Date(`${g}T12:00:00`), { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const righe = []
  for (let w = lunedi(da); w <= a; w = aggiungiGiorni(w, 7)) {
    const fine = aggiungiGiorni(w, 6)
    const sue = lista.filter(c => c.giorno >= w && c.giorno <= fine)
    let zone = null
    for (const c of sue) {
      const m = minutiInZona(c, soglie)
      if (!m) continue
      zone = zone ? zone.map((v, i) => v + m[i]) : m
    }
    righe.push({ inizio: w, km: sue.reduce((k, c) => k + (ok(c.distanza_m) ? c.distanza_m / 1000 : 0), 0), zone })
  }
  return righe
}

/** Minuti per zona sul periodo e il riassunto facile (Z1-Z2) / medio (Z3) / duro (Z4-Z5); `null` senza FC. */
export function intensita(corse, soglie) {
  let zone = null
  for (const c of Array.isArray(corse) ? corse : []) {
    const m = minutiInZona(c, soglie)
    if (!m) continue
    zone = zone ? zone.map((v, i) => v + m[i]) : m
  }
  if (!zone) return null
  return { zone, facile: zone[0] + zone[1], medio: zone[2], duro: zone[3] + zone[4] }
}

/** 1 km, 5 km, 10 km (sui parziali interi) e Mezza (proporzione, corse ≥ 21097 m). */
export function recordPeriodo(corse) {
  const lista = Array.isArray(corse) ? corse : []
  const migliori = { '1 km': null, '5 km': null, '10 km': null, Mezza: null }
  const prova = (nome, tempo_s, c) => {
    if (!ok(tempo_s)) return
    if (!migliori[nome] || tempo_s < migliori[nome].tempo_s) migliori[nome] = { tempo_s, giorno: c.giorno ?? null, corsaId: c.id ?? null }
  }
  for (const c of lista) {
    const interi = (Array.isArray(c.parziali) ? c.parziali : []).filter(p => Number.isInteger(p.km) && ok(p.tempo_s))
    for (const p of interi) prova('1 km', p.tempo_s, c)
    for (const [nome, n] of FINESTRE_RECORD) {
      for (let i = 0; i + n <= interi.length; i++) {
        const finestra = interi.slice(i, i + n)
        if (finestra.every((p, k) => k === 0 || p.km === finestra[k - 1].km + 1)) prova(nome, finestra.reduce((t, p) => t + p.tempo_s, 0), c)
      }
    }
    if (ok(c.distanza_m) && c.distanza_m >= MEZZA_M && ok(c.durata_s)) prova('Mezza', (c.durata_s * MEZZA_M) / c.distanza_m, c)
  }
  return Object.entries(migliori).map(([nome, r]) => ({ nome, tempo_s: r?.tempo_s ?? null, giorno: r?.giorno ?? null, corsaId: r?.corsaId ?? null }))
}

/** Corse col programma chiesto: quante hanno tutti i giri giudicati «dentro». `null` sotto 3. */
export function nelPasso(corse) {
  let totale = 0
  let dentro = 0
  for (const c of Array.isArray(corse) ? corse : []) {
    const righe = confrontoGiri({ programma: c.programma, giri: c.giri })
    const esiti = (righe || []).map(r => r.esito).filter(e => e !== null && e !== undefined)
    if (esiti.length === 0) continue
    totale++
    if (esiti.every(e => e === 'dentro')) dentro++
  }
  return totale >= COPPIA_CORSE_MINIME ? { dentro, totale } : null
}

/**
 * Quante delle corse assegnate (Running) fino a `fine` compreso (yyyy-MM-dd, mai
 * dopo oggi) sono state fatte; `null` se nessuna. Il giorno è quello
 * dell'assegnazione (`completed_date`): spostandola cambia solo lui, e la data
 * del workout resta quella vecchia. Vale solo se il primo manca.
 */
export function corseProgrammate(assegnazioni, fine) {
  let assegnate = 0
  let fatte = 0
  for (const r of Array.isArray(assegnazioni) ? assegnazioni : []) {
    if (categoriaDi(r?.workouts?.sections) !== 'Running') continue
    const giorno = r.completed_date ?? r.workouts?.date
    if (giorno && giorno > fine) continue
    assegnate++
    if (r.status === 'completed') fatte++
  }
  return assegnate > 0 ? { fatte, assegnate } : null
}

/** `null` senza una Forma vera. Come sta l'atleta dalla Forma: troppo (< -20), carico (< -5), fresco (> 10), se no equilibrio. */
export function statoForma(forma) {
  if (typeof forma !== 'number' || !Number.isFinite(forma)) return null
  if (forma < -20) return 'troppo'
  if (forma < -5) return 'carico'
  if (forma > 10) return 'fresco'
  return 'equilibrio'
}
