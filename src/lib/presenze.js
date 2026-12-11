// presenze.js — la logica della schermata «Presenze» di una lezione del box
// (11/12/2026, pages/Presenze.jsx). Logica pura.

export const nomePresenza = (p) => `${p?.nome || ''} ${p?.cognome || ''}`.trim() || 'Senza nome'
export const inizialiPresenza = (p) => `${(p?.nome || '?')[0]}${(p?.cognome || '')[0] || ''}`.toUpperCase()

const perNome = (a, b) => nomePresenza(a).localeCompare(nomePresenza(b), 'it')

/**
 * I prenotati da mostrare, in ordine alfabetico: `filtro` 'tutti' | 'mancano' |
 * 'presenti', e la ricerca sul nome (senza badare a maiuscole). I conti sono
 * quelli dei filtri, prima della ricerca.
 */
export function filtraPresenze(persone, fatti, { filtro = 'tutti', testo = '' } = {}) {
  const ordinate = [...persone].sort(perNome)
  const presenti = ordinate.filter(p => fatti.has(p.atleta_id))
  const mancano = ordinate.filter(p => !fatti.has(p.atleta_id))
  const base = filtro === 'mancano' ? mancano : filtro === 'presenti' ? presenti : ordinate
  const t = testo.trim().toLowerCase()
  const lista = t ? base.filter(p => nomePresenza(p).toLowerCase().includes(t)) : base
  return { lista, conti: { tutti: ordinate.length, mancano: mancano.length, presenti: presenti.length } }
}

/** Divisi per la prima lettera del nome: [{ lettera, persone }]. */
export function perLettera(lista) {
  const gruppi = []
  for (const p of lista) {
    const lettera = (nomePresenza(p)[0] || '#').toUpperCase()
    if (gruppi.at(-1)?.lettera !== lettera) gruppi.push({ lettera, persone: [] })
    gruppi.at(-1).persone.push(p)
  }
  return gruppi
}
