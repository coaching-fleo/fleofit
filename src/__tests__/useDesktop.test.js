import { describe, it, expect } from 'vitest'
import { eDesktop, mediaPer, MEDIA_DESKTOP } from '../useDesktop'

// La regola del committente (13/10/2026): il desktop è solo per i coach.
describe('eDesktop', () => {
  it('il coach su schermo largo ha il desktop', () => {
    expect(eDesktop(true, 'admin')).toBe(true)
  })
  it("l'atleta no, nemmeno su schermo largo (anche l'admin che simula l'atleta)", () => {
    expect(eDesktop(true, 'athlete')).toBe(false)
  })
  it('su schermo stretto nessuno', () => {
    expect(eDesktop(false, 'admin')).toBe(false)
  })
  it('finché il ruolo non è noto, niente desktop: non deve lampeggiare', () => {
    expect(eDesktop(true, null)).toBe(false)
  })
})

// Richiesta del committente (10/12/2026): ciò che si prova sul browser deve valere
// anche sull'iPhone Duo aperto, senza riprovarlo lì. Quindi UNA soglia sola.
describe('la soglia del desktop è una per web e iPhone', () => {
  it('il web e l\'app iOS usano la stessa media query', () => {
    expect(mediaPer(true, 'ios')).toBe(mediaPer(false, 'web'))
    expect(mediaPer(false, 'web')).toBe(MEDIA_DESKTOP)
  })
  it('Android non ha la versione desktop', () => {
    expect(mediaPer(true, 'android')).toBe(null)
  })
  it('il Duo aperto (951) passa, il Duo chiuso (466) e l\'iPhone più largo (440) no', () => {
    const soglia = Number(MEDIA_DESKTOP.match(/(\d+)px/)[1])
    expect(951 >= soglia).toBe(true)
    expect(466 >= soglia).toBe(false)
    expect(440 >= soglia).toBe(false)
  })
})
