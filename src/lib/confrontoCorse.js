// I numeri del confronto fra due corse e di «Sta migliorando?». Solo dati già salvati
// (`dati.dettagli`: serie, parziali). Niente qui scrive.
const ok = (v) => typeof v === 'number' && Number.isFinite(v)
const pos = (v) => ok(v) && v > 0

/** Media mobile che rispetta i buchi. */
export function liscia(valori, raggio = 2) {
  return valori.map((v, i) => {
    if (!ok(v)) return null
    const f = valori.slice(Math.max(0, i - raggio), i + raggio + 1).filter(ok)
    return f.reduce((a, b) => a + b, 0) / f.length
  })
}

/** Quanto costa correre in pendenza rispetto al piano (Minetti 2002), fra −30% e +30%. */
const costo = (i) => {
  const p = Math.max(-0.3, Math.min(0.3, i))
  return (155.4 * p ** 5 - 30.4 * p ** 4 - 43.3 * p ** 3 + 46.3 * p ** 2 + 19.5 * p + 3.6) / 3.6
}

/** Il passo «come se fosse in piano». */
export function passoInPiano(serie) {
  const alt = liscia(serie.alt || [], 3)
  return serie.passo_s.map((p, i) => {
    const a = Math.max(0, i - 2), b = Math.min(serie.km.length - 1, i + 2)
    const metri = (serie.km[b] - serie.km[a]) * 1000
    if (!pos(p) || !ok(alt[a]) || !ok(alt[b]) || metri <= 0) return null
    return p / costo((alt[b] - alt[a]) / metri)
  })
}

const mediaPesata = (righe, k) => {
  const v = righe.filter(p => pos(p[k]) && pos(p.tempo_s))
  const t = v.reduce((s, p) => s + p.tempo_s, 0)
  return t > 0 ? v.reduce((s, p) => s + p[k] * p.tempo_s, 0) / t : null
}
const passoDi = (righe) => {
  const v = righe.filter(p => pos(p.tempo_s) && pos(p.passo_s))
  const km = v.reduce((s, p) => s + p.tempo_s / p.passo_s, 0)
  return km > 0 ? v.reduce((s, p) => s + p.tempo_s, 0) / km : null
}
/** Metri fatti a ogni battito: sale quando lo stesso cuore porta più lontano. */
export const metriPerBattito = (passo, fc) => (pos(passo) && pos(fc) ? 60000 / (passo * fc) : null)

export function numeriCorsa(c, d) {
  const p = d?.parziali || []
  const meta = Math.floor(p.length / 2)
  const [m1, m2] = [p.slice(0, meta), p.slice(-meta || p.length)]
  const [e1, e2] = [m1, m2].map(r => metriPerBattito(passoDi(r), mediaPesata(r, 'fc')))
  const passo = pos(c.distanza_m) && pos(c.durata_s) ? c.durata_s / (c.distanza_m / 1000) : null
  const salita = p.some(x => ok(x.salita_m)) ? p.reduce((s, x) => s + (x.salita_m || 0), 0) : null
  return {
    km: pos(c.distanza_m) ? c.distanza_m / 1000 : null, durata: c.durata_s, passo, fc: c.fc_media, fcMax: c.fc_max, salita,
    cadenza: mediaPesata(p, 'cadenza'), efficienza: metriPerBattito(passo, c.fc_media),
    deriva: pos(e1) && pos(e2) && p.length >= 4 ? (e1 - e2) / e1 : null,
    meta: meta > 0 ? [m1, m2].map(r => ({ passo: passoDi(r), fc: mediaPesata(r, 'fc') })) : null,
  }
}

/** Il distacco al km: secondi di B su A, solo sui km interi fatti da tutte e due. */
export function distacco(a, b) {
  const punti = [{ km: 0, s: 0 }]
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i].km !== i + 1 || b[i].km !== i + 1 || !pos(a[i].tempo_s) || !pos(b[i].tempo_s)) break
    punti.push({ km: i + 1, s: punti.at(-1).s + b[i].tempo_s - a[i].tempo_s })
  }
  return punti.length > 2 ? punti : null
}

/** A ogni fascia di 5 battiti, il passo tenuto: il primo km è fuori, il cuore sta ancora salendo. */
export function passoPerBattito(serie) {
  const fasce = new Map()
  serie.km.forEach((k, i) => {
    const [p, f] = [serie.passo_s[i], serie.fc[i]]
    if (k < 1 || !pos(p) || !pos(f)) return
    const b = Math.round(f / 5) * 5
    fasce.set(b, [...(fasce.get(b) || []), p])
  })
  return [...fasce].filter(([, v]) => v.length >= 6).map(([fc, v]) => ({ fc, passo: v.reduce((x, y) => x + y, 0) / v.length })).sort((x, y) => x.fc - y.fc)
}

/** Minuti nelle zone di passo, in % del passo di soglia (Friel). */
export function zonePasso(parziali, soglia) {
  if (!pos(soglia)) return null
  const m = [0, 0, 0, 0, 0]
  for (const p of parziali) {
    if (!pos(p.passo_s) || !pos(p.tempo_s)) continue
    const q = p.passo_s / soglia
    m[q > 1.29 ? 0 : q > 1.14 ? 1 : q > 1.06 ? 2 : q > 0.99 ? 3 : 4] += p.tempo_s / 60
  }
  return m.some(x => x > 0) ? m : null
}
