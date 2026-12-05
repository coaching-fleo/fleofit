import { describe, it, expect, vi } from 'vitest'
import { apriStoriaDaScreenshot, ascoltaScreenshot } from '../catturaSchermo'

describe('apriStoriaDaScreenshot', () => {
  it('apre solo a scheda pronta, senza timer e senza altri fogli', () => {
    expect(apriStoriaDaScreenshot({ pronto: true, timer: false, altroAperto: false })).toBe(true)
  })
  it('non apre mentre la scheda carica', () => {
    expect(apriStoriaDaScreenshot({ pronto: false, timer: false, altroAperto: false })).toBe(false)
  })
  it('non apre col timer a schermo', () => {
    expect(apriStoriaDaScreenshot({ pronto: true, timer: true, altroAperto: false })).toBe(false)
  })
  it('non apre sopra un altro foglio (anche la storia stessa)', () => {
    expect(apriStoriaDaScreenshot({ pronto: true, timer: false, altroAperto: true })).toBe(false)
  })
})

describe('ascoltaScreenshot', () => {
  it('sul web non fa niente e restituisce comunque una funzione per smettere', () => {
    const cb = vi.fn()
    const smetti = ascoltaScreenshot(cb)
    expect(typeof smetti).toBe('function')
    expect(() => smetti()).not.toThrow()
    expect(cb).not.toHaveBeenCalled()
  })
})
