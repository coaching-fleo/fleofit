// lezioneRiaperta.js — al ritorno dalla schermata «Presenze» si riapre il
// foglio della lezione da cui si era partiti (richiesta del committente,
// 11/12/2026: premuto «Fatto» voleva ritrovare la lezione aperta).
// sessionStorage: è un passaggio fra due pagine, vale una volta sola.

const CHIAVE = 'pushfit_lezione_riaperta'

export function segnaRiapertura(lezioneId) {
  try { window.sessionStorage.setItem(CHIAVE, lezioneId) } catch { /* senza, si torna a foglio chiuso */ }
}

/** La lezione da riaprire fra quelle lette, o null. Trovata, la chiave si cancella. */
export function prendiRiapertura(lezioni) {
  let id = null
  try { id = window.sessionStorage.getItem(CHIAVE) } catch { return null }
  if (!id) return null
  const l = (lezioni || []).find(x => x.id === id) || null
  if (l) window.sessionStorage.removeItem(CHIAVE)
  return l
}
