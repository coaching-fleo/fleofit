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
