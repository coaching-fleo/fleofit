import { describe, it, expect, beforeEach } from 'vitest'
import { sessoRicordato, ricordaSesso } from '../challengeSesso'

// Il sesso dell'ultima challenge partita da QUELLA persona su questo telefono:
// solo per proporlo. Per persona (`pushfit_challenge_sesso_<uid>`): un secondo
// account sullo stesso telefono è alla sua prima volta, e vede l'avviso.
describe('sesso ricordato', () => {
  beforeEach(() => localStorage.clear())

  it('niente scritto: null (è la prima volta)', () => {
    expect(sessoRicordato('u1')).toBeNull()
  })
  it('ricorda uomo e donna nella chiave pushfit_challenge_sesso_<uid>', () => {
    ricordaSesso('u1', 'donna')
    expect(JSON.parse(localStorage.getItem('pushfit_challenge_sesso_u1'))).toBe('donna')
    expect(sessoRicordato('u1')).toBe('donna')
    ricordaSesso('u1', 'uomo')
    expect(sessoRicordato('u1')).toBe('uomo')
  })
  it('un\'altra persona sullo stesso telefono non eredita la scelta', () => {
    ricordaSesso('u1', 'donna')
    expect(sessoRicordato('u2')).toBeNull()
  })
  it('senza utente: niente letto, niente scritto', () => {
    ricordaSesso(undefined, 'donna')
    expect(localStorage.length).toBe(0)
    expect(sessoRicordato(undefined)).toBeNull()
  })
  it('un valore estraneo non vale', () => {
    localStorage.setItem('pushfit_challenge_sesso_u1', JSON.stringify('altro'))
    expect(sessoRicordato('u1')).toBeNull()
    localStorage.setItem('pushfit_challenge_sesso_u1', '{rotto')
    expect(sessoRicordato('u1')).toBeNull()
    ricordaSesso('u1', 'donna')
    ricordaSesso('u1', 'altro')
    expect(sessoRicordato('u1')).toBe('donna')
  })
})
