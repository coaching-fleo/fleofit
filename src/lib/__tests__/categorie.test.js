import { describe, it, expect } from 'vitest'
import { fuoriDallArchivioCoach } from '../categorie'

describe('fuoriDallArchivioCoach', () => {
  it('gare e liberi restano fuori, un workout normale no', () => {
    expect(fuoriDallArchivioCoach({ category: 'Event' })).toBe(true)
    expect(fuoriDallArchivioCoach({ category: 'Custom' })).toBe(true)
    expect(fuoriDallArchivioCoach({ category: 'Running' })).toBe(false)
  })
  it('una copia di uno scheletro sta fuori, qualunque categoria', () => {
    const scheletro = { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: 'g1' }
    expect(fuoriDallArchivioCoach({ category: 'Running', scheletro })).toBe(true)
    expect(fuoriDallArchivioCoach({ category: 'Hyrox', scheletro })).toBe(true)
  })
})
