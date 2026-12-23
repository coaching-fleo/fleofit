// La luce sul metallo del telefono della landing (LandingTelefono.jsx).
const rad = (g) => (g * Math.PI) / 180

// La luce sta in alto a sinistra, davanti: ogni parete la prende secondo dove guarda.
const LUCE = [-0.42, -0.62, 0.66]
// Una seconda luce, radente da destra: senza, il fianco che si vede più spesso resta nero.
const BORDO = [0.86, 0.1, 0.5]
const LAMPO = (() => { const v = [LUCE[0], LUCE[1], LUCE[2] + 1], n = Math.hypot(...v); return v.map((c) => c / n) })()

/** Ricalcola la luce sul metallo per le rotazioni date (gradi). `memo` evita di riscrivere ciò che non cambia. */
export function illumina(nodo, { rx, ry, rz }, memo) {
  const cY = Math.cos(rad(ry)), sY = Math.sin(rad(ry)), cX = Math.cos(rad(rx)), sX = Math.sin(rad(rx))
  const pareti = memo.pareti ??= [...nodo.querySelectorAll('[data-a]')].map((el) => ({ el, a: Number(el.dataset.a), prima: -1 }))
  for (const p of pareti) {
    const nx = Math.cos(rad(p.a + rz)), ny = Math.sin(rad(p.a + rz))
    const x = nx * cY, z0 = -nx * sY
    const y = ny * cX - z0 * sX, z = ny * sX + z0 * cX
    if (z < -0.25) continue // guarda dall'altra parte: non si vede
    const diffusa = Math.max(0, x * LUCE[0] + y * LUCE[1] + z * LUCE[2])
    const riflessa = Math.max(0, x * LAMPO[0] + y * LAMPO[1] + z * LAMPO[2]) ** 14
    const radente = Math.max(0, x * BORDO[0] + y * BORDO[1] + z * BORDO[2]) ** 2
    const v = Math.min(235, Math.round(44 + diffusa * 105 + riflessa * 120 + radente * 95))
    if (Math.abs(v - p.prima) < 2) continue
    p.prima = v
    p.el.style.backgroundColor = `rgb(${v}, ${v - 2}, ${Math.max(0, v - 5)})`
  }
}
