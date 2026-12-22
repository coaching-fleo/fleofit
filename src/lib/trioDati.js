// I tre anelli e la frase della carta «Trio» nella Home atleta (05/12/2026).
// Spec: docs/superpowers/specs/2026-12-05-home-atleta-stile-design.md
//
// 🔴 Un dato che manca — o che sarebbe uno zero (CLAUDE.md §9) — è `valore: null` (la carta mostra «—» e l'anello vuoto),
// mai uno zero inventato. Niente emoji nei testi.

const numeroValido = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}
const allenamenti = (n) => `${n} allenament${n === 1 ? 'o' : 'i'}`
// Il decimale italiano: «6,5», non «6.5».
const unDecimale = (n) => n.toFixed(1).replace('.', ',')
const limita = (p) => Math.min(Math.max(p, 0), 1)

/** La settimana dell'atleta, per chi non ha un orologio collegato. */
export function trioSettimana({ fatti = 0, totale = 0, rpe = null, serie = 0, minuti = 0, rpeAttiva = true }) {
  const r = numeroValido(rpe)
  const fatica = rpeAttiva && r != null && r > 0 ? r : null
  const chiusa = totale > 0 && fatti >= totale

  let testo = totale > 0
    ? (fatti > 0 ? `${allenamenti(fatti)} su ${totale}` : `${allenamenti(totale)} in programma`)
    : 'Nessun allenamento in programma'
  testo += minuti > 0 ? `, ${minuti} minuti in tutto.` : '.'
  if (fatica != null) {
    testo += ` Fatica media ${unDecimale(fatica)}: ${fatica > 7 ? 'tieni d’occhio il recupero.' : 'carico ben gestito.'}`
  }

  return {
    titolo: 'La tua settimana',
    frase: { forte: chiusa ? 'Settimana chiusa.' : 'Sei sulla buona strada.', testo },
    voci: [
      { chiave: 'fatti', nome: 'Fatti', valore: fatti > 0 && totale > 0 ? String(fatti) : null, unita: fatti > 0 && totale > 0 ? `/${totale}` : '', p: totale > 0 ? limita(fatti / totale) : 0, colore: 'brand' },
      { chiave: 'fatica', nome: 'Fatica', valore: fatica != null ? unDecimale(fatica) : null, unita: fatica != null ? '/10' : '', p: fatica != null ? limita(fatica / 10) : 0, colore: 'custom' },
      { chiave: 'serie', nome: 'Di fila', valore: serie > 0 ? String(serie) : null, unita: serie > 0 ? 'gg' : '', p: limita((serie || 0) / 7), colore: 'gym' },
    ],
  }
}

/** Dal riepilogo dell'orologio (`riepilogoRecupero`): recupero, sonno, stress. */
/** Vero se l'orologio non ha dato nemmeno uno dei tre numeri (es. Apple Watch). */
export const trioVuoto = (trio) => trio.voci.every(v => v.valore == null)

export function trioGarmin(riepilogo) {
  const tessera = (k) => numeroValido(riepilogo?.tessere?.find(t => t.chiave === k)?.valore)
  const su100 = (chiave, nome, v, colore) => ({
    chiave, nome, valore: v != null ? String(Math.round(v)) : null, unita: '', p: v != null ? limita(v / 100) : 0, colore,
  })
  return {
    titolo: 'Recupero',
    fonte: riepilogo?.fonte || 'Garmin', // linee guida di marchio Garmin: accanto al titolo, mai toglierla
    frase: riepilogo?.frase || { forte: '', testo: '' },
    voci: [
      su100('bb', 'Recupero', tessera('bb'), 'brand'),
      su100('sonno', 'Sonno', numeroValido(riepilogo?.sonno?.punteggio), 'running'),
      su100('stress', 'Stress', tessera('stress'), 'gym'),
    ],
  }
}
