import { describe, it, expect } from 'vitest'
import { segnoDi, senzaSegno, conSegno, sonoSorelle } from '../segnoScheletro'

const SEGNO = { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: 'g1' }

describe('segnoScheletro', () => {
  it('segnoDi legge il segno, null se manca o è vuoto', () => {
    expect(segnoDi({ category: 'Running', scheletro: SEGNO })).toEqual(SEGNO)
    expect(segnoDi({ category: 'Running' })).toBeNull()
    expect(segnoDi(null)).toBeNull()
    expect(segnoDi({ scheletro: {} })).toBeNull()
    expect(segnoDi({ scheletro: 'x' })).toBeNull()
  })
  it('senzaSegno toglie la chiave e non tocca il resto né l\'originale', () => {
    const s = { category: 'Gym', gym: [1], scheletro: SEGNO }
    expect(senzaSegno(s)).toEqual({ category: 'Gym', gym: [1] })
    expect(s.scheletro).toEqual(SEGNO)
  })
  it('conSegno aggiunge il segno; senza segno lo toglie', () => {
    expect(conSegno({ category: 'Gym' }, SEGNO)).toEqual({ category: 'Gym', scheletro: SEGNO })
    expect(conSegno({ category: 'Gym', scheletro: SEGNO }, null)).toEqual({ category: 'Gym' })
  })
  it('sonoSorelle: stesso invio, giorno e seduta', () => {
    const w = (extra) => ({ sections: { scheletro: { ...SEGNO, ...extra } } })
    expect(sonoSorelle(w({}), w({ gruppo: 'altro' }))).toBe(true)
    expect(sonoSorelle(w({}), w({ invio: 'i2' }))).toBe(false)
    expect(sonoSorelle(w({}), w({ giorno: '2026-12-22' }))).toBe(false)
    expect(sonoSorelle(w({}), w({ seduta: 1 }))).toBe(false)
    expect(sonoSorelle(w({}), { sections: {} })).toBe(false)
  })
})
