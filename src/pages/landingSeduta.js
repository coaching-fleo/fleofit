/* La corsa di esempio della landing, secondo per secondo: 12′, poi 3 volte 4′ Z3 + 3′ Z2,
   poi 6′ (la stessa di PROFILO_CORSA). La leggono gli orologi in 3D e il grafico del report,
   così raccontano la stessa seduta. Dati inventati. */

// [nome, minuti, passo in secondi al km, battito a regime, zona]
export const FASI = [
  ['Riscaldamento', 12, 345, 145, 2],
  ['Corsa 1 di 3', 4, 291, 161, 3], ['Recupero 1 di 3', 3, 330, 149, 2],
  ['Corsa 2 di 3', 4, 289, 163, 3], ['Recupero 2 di 3', 3, 332, 150, 2],
  ['Corsa 3 di 3', 4, 286, 166, 3], ['Recupero 3 di 3', 3, 334, 151, 2],
  ['Defaticamento', 6, 372, 128, 1],
].map(([nome, min, passo, fc, zona]) => ({ nome, min, passo, fc, zona }))

// Dove comincia ogni zona, in battiti (l'ultimo è il massimo).
const LIMITI = [105, 136, 155, 169, 181, 195]
// Il battito sull'arco delle zone: 0 = inizio Z1, 5 = fine Z5.
export const sullArco = (fc) => {
  const z = Math.max(0, Math.min(4, LIMITI.findIndex((l) => fc < l) - 1))
  return fc >= LIMITI[5] ? 5 : z + Math.max(0, (fc - LIMITI[z]) / (LIMITI[z + 1] - LIMITI[z]))
}

export const SEDUTA = (() => {
  const s = { passo: [], fc: [], km: [], fase: [], resto: [] }
  let km = 0, fc = 108, passo = FASI[0].passo
  FASI.forEach((f, n) => {
    for (let i = 0; i < f.min * 60; i++) {
      const k = s.km.length
      fc += (f.fc - fc) * 0.0136 // il cuore arriva dopo le gambe
      passo += (f.passo - passo) * 0.12
      const p = passo + Math.sin(k * 0.085) * 4 + Math.sin(k / 60) * 3
      km += 1 / p
      s.passo.push(p); s.fc.push(fc + Math.sin(k * 0.045)); s.km.push(km); s.fase.push(n); s.resto.push(f.min * 60 - i)
    }
  })
  return s
})()
export const DURATA = SEDUTA.km.length
