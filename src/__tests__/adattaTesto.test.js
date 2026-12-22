import { describe, it, expect } from 'vitest'
import { adattaTesto } from '../useAdattaTesto'

// Un nodo finto: è largo `larghezza`, e il suo contenuto misura `contenuto(fontSize)`.
function nodo(larghezza, contenuto, figli = []) {
  const el = document.createElement('div')
  figli.forEach(f => el.appendChild(f))
  const misura = (f) => (typeof f === 'function' ? f(parseFloat(el.style.fontSize || el.parentElement?.style.fontSize) || 0) : f)
  Object.defineProperty(el, 'clientWidth', { get: () => larghezza })
  Object.defineProperty(el, 'clientHeight', { get: () => 1000 })
  Object.defineProperty(el, 'scrollHeight', { get: () => 0 })
  Object.defineProperty(el, 'scrollWidth', { get: () => misura(contenuto) })
  return el
}

// La griglia della locandina: ci sta, ma un riquadro dentro trabocca nello
// spazio fra le colonne («Riscaldamento» nella corsa a quattro colonne).
describe('adattaTesto', () => {
  it('rimpicciolisce finché anche ogni pezzo «stretto» sta nella sua larghezza', () => {
    const riquadro = nodo(300, (fs) => fs * 10) // sta fino a 30px
    riquadro.dataset.stretto = ''
    const griglia = nodo(1000, 500, [riquadro])
    const fs = adattaTesto(griglia, 14, 44, true)
    expect(fs).toBeLessThanOrEqual(30)
    expect(fs).toBeGreaterThan(29)
  })

  it('senza controllo dei figli guarda solo il contenitore', () => {
    const riquadro = nodo(300, (fs) => fs * 10)
    riquadro.dataset.stretto = ''
    const griglia = nodo(1000, 500, [riquadro])
    expect(adattaTesto(griglia, 14, 44)).toBeGreaterThan(43)
  })
})
