import { describe, it, expect } from 'vitest'
import {
  cardCoachVisibile, chiudiCardCoach, testoChiusuraCardCoach, chiaveCardCoach, GIORNI_RITORNO,
} from '../cardCoach'

const GIORNO = 24 * 60 * 60 * 1000
const ORA = Date.UTC(2026, 11, 21, 10)

describe('card «Hai un coach?»', () => {
  it('la chiave è per utente', () => {
    expect(chiaveCardCoach('u1')).toBe('pushfit_card_coach_u1')
  })

  it('mai chiusa: si vede', () => {
    expect(cardCoachVisibile(null, ORA)).toBe(true)
    expect(cardCoachVisibile({ chiusure: 0 }, ORA)).toBe(true)
  })

  it('chiusa una volta: nascosta fino a 30 giorni, poi torna', () => {
    const stato = chiudiCardCoach(null, ORA)
    expect(stato).toEqual({ chiusure: 1, chiusaIl: ORA })
    expect(cardCoachVisibile(stato, ORA)).toBe(false)
    expect(cardCoachVisibile(stato, ORA + (GIORNI_RITORNO - 1) * GIORNO)).toBe(false)
    expect(cardCoachVisibile(stato, ORA + GIORNI_RITORNO * GIORNO)).toBe(true)
  })

  it('chiusa due volte: non torna più', () => {
    const stato = chiudiCardCoach(chiudiCardCoach(null, ORA), ORA + 40 * GIORNO)
    expect(stato.chiusure).toBe(2)
    expect(cardCoachVisibile(stato, ORA + 400 * GIORNO)).toBe(false)
  })

  it('una data illeggibile non la nasconde per sempre', () => {
    expect(cardCoachVisibile({ chiusure: 1, chiusaIl: 'boh' }, ORA)).toBe(true)
  })

  it("l'avviso dice dove ritrovarla, e la seconda volta che non torna", () => {
    expect(testoChiusuraCardCoach({ chiusure: 1 })).toBe('Nascosta per un mese. Puoi collegarti a un coach anche dal Profilo.')
    expect(testoChiusuraCardCoach({ chiusure: 2 })).toBe('Non la vedrai più. Puoi collegarti a un coach dal Profilo.')
  })
})
