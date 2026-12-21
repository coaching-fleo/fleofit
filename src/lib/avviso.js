// L'avviso in basso con «Annulla» (review UX del 20/12/2026), richiamabile da
// qualunque componente come `mostraErrore` di alert.js: un solo host, montato in
// App.jsx, che sopravvive al cambio di pagina.
//
// Serve al posto di «Sei sicuro?» sulle azioni che si possono disfare (principio
// 19 della review): l'azione si fa subito, l'avviso resta qualche secondo, e
// «Annulla» la disfa. Due modi, a scelta di chi chiama:
// - `onAnnulla` soltanto: l'azione è già fatta, «Annulla» la rimette com'era;
// - `onScade` anche: l'azione vera parte solo quando l'avviso se ne va senza
//   «Annulla» (o quando ne arriva un altro), come il «Segna da fare» della Home.
// Senza `onAnnulla` è un avviso e basta, senza bottone.
let ascoltatore = null

export const DURATA_AVVISO = 5000

export function registraAvvisoHost(fn) {
  ascoltatore = fn
  return () => { if (ascoltatore === fn) ascoltatore = null }
}

/** `{ testo, onAnnulla?, onScade?, durata? }`. Senza host (nei test) l'azione si compie subito. */
export function mostraAvviso(avviso) {
  if (ascoltatore) ascoltatore({ durata: DURATA_AVVISO, ...avviso })
  else avviso?.onScade?.()
}

/** Rimette `voce` al posto `indice` di `lista`, se non c'è già (logica pura). */
export function rimettiInLista(lista, voce, indice) {
  if (!voce || lista.some(x => x.id === voce.id)) return lista
  const i = Math.max(0, Math.min(indice, lista.length))
  return [...lista.slice(0, i), voce, ...lista.slice(i)]
}

/**
 * Toglie la voce `id` da una lista di stato (`setLista` di useState) e offre
 * «Annulla», che la rimette dov'era. Per le eliminazioni del builder: blocchi,
 * fasi, gruppi (review UX del 20/12/2026), che prima sparivano senza ritorno.
 */
export function togliConAnnulla(setLista, id, testo) {
  let tolto = null
  let indice = -1
  setLista(prev => {
    const i = prev.findIndex(x => x.id === id)
    if (i === -1) return prev
    tolto = prev[i]
    indice = i
    return prev.filter(x => x.id !== id)
  })
  mostraAvviso({ testo, onAnnulla: () => setLista(prev => rimettiInLista(prev, tolto, indice)) })
}
