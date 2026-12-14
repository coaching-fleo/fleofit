import { describe, it, expect, beforeEach } from 'vitest'
import { sessoRicordato, ricordaSesso } from '../challengeSesso'

// Il sesso dell'ultima challenge partita su questo telefono: solo per proporlo.
describe('sesso ricordato', () => {
  beforeEach(() => localStorage.clear())

  it('niente scritto: null (è la prima volta)', () => {
    expect(sessoRicordato()).toBeNull()
  })
  it('ricorda uomo e donna nella chiave pushfit_challenge_sesso', () => {
    ricordaSesso('donna')
    expect(JSON.parse(localStorage.getItem('pushfit_challenge_sesso'))).toBe('donna')
    expect(sessoRicordato()).toBe('donna')
    ricordaSesso('uomo')
    expect(sessoRicordato()).toBe('uomo')
  })
  it('un valore estraneo non vale', () => {
    localStorage.setItem('pushfit_challenge_sesso', JSON.stringify('altro'))
    expect(sessoRicordato()).toBeNull()
    localStorage.setItem('pushfit_challenge_sesso', '{rotto')
    expect(sessoRicordato()).toBeNull()
    ricordaSesso('donna')
    ricordaSesso('altro')
    expect(sessoRicordato()).toBe('donna')
  })
})
