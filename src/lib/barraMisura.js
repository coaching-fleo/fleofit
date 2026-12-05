// La barra del desktop (src/components/BarraMisura.jsx): da indice di una scala
// a posizione sulla barra, e ritorno.
//
// ⚠️ Sopra le 120 voci la posizione è la RADICE della frazione: il tempo ha
// 1440 voci (fino a 120 minuti) e in linea 5:00 finirebbe nel primo 4% della
// barra. Le scale corte (ripetizioni, round) restano lineari.

export const SOGLIA_RADICE = 120

/** Da indice a frazione della barra (0…1), e ritorno. */
export function mappa(quante) {
  const ultimo = Math.max(1, quante - 1)
  const radice = quante > SOGLIA_RADICE
  return {
    pos: (i) => (radice ? Math.sqrt(i / ultimo) : i / ultimo),
    indice: (f) => {
      const t = Math.min(1, Math.max(0, f))
      return Math.round((radice ? t * t : t) * ultimo)
    },
  }
}


/**
 * Dove cade un clic: l'indice sotto il puntatore, ma se entro `tolleranza`
 * (frazione di barra, ~4px) c'è una voce «tonda» — una con il numero sulla
 * scala, come 20:00 — si prende quella. Senza, un clic vicino a 20:00 dava
 * 19:55: il valore che nessuno sceglierebbe. I valori in mezzo restano a un
 * passo di − / +, delle frecce o del numero scritto.
 */
export function indiceDaClic(voci, f, tolleranza) {
  const { pos, indice } = mappa(voci.length)
  const i = indice(f)
  let meglio = i
  let distanza = Infinity
  const da = indice(f - tolleranza)
  const a = indice(f + tolleranza)
  for (let j = da; j <= a; j++) {
    if (!voci[j]?.tacca) continue
    const d = Math.abs(pos(j) - f)
    if (d <= tolleranza && d < distanza) { meglio = j; distanza = d }
  }
  return meglio
}
