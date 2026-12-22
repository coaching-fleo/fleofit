// Le curve morbide dei grafici della corsa nel Report. Solo calcoli.
const ok = (v) => typeof v === 'number' && Number.isFinite(v)
/** Media a gruppi: una linea morbida al posto dei denti di sega. */
export function morbida(s, kmMax, n = 46) {
  const out = []
  for (let i = 0; i < n; i++) {
    const k0 = (i / n) * kmMax, k1 = ((i + 1) / n) * kmMax
    const v = s.v.filter((y, j) => ok(y) && s.km[j] >= k0 && s.km[j] < k1)
    if (v.length) out.push([(k0 + k1) / 2, v.reduce((a, b) => a + b, 0) / v.length])
  }
  return out.length > 1 ? out : s.v.flatMap((y, j) => (ok(y) ? [[s.km[j], y]] : []))
}
/** Una curva che passa per tutti i punti `[x, y]`. */
export const curva = (p) => p.map(([x, y], i) => {
  if (!i) return `M${x},${y}`
  const [a, b] = p[i - 1], [c, d] = p[i - 2] || p[i - 1], [e, f] = p[i + 1] || p[i]
  return `C${a + (x - c) / 6},${b + (y - d) / 6} ${x - (e - a) / 6},${y - (f - b) / 6} ${x},${y}`
}).join('')

/** Il valore di una serie al km del cursore. */
export function alKm(s, km) {
  if (!ok(km) || km > s.km.at(-1) + 0.6) return null
  let m = 0
  s.km.forEach((k, i) => { if (Math.abs(k - km) < Math.abs(s.km[m] - km)) m = i })
  return s.v[m]
}
