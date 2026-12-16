import { describe, it, expect } from 'vitest'
import { semi, VERSIONE_SEME } from '../../demoSemi'

// Scheletri (16/12/2026): la demo parte con due scheletri di sette giorni e l'interruttore acceso.

describe('demo degli scheletri', () => {
  it('la demo ha due scheletri di sette giorni', () => {
    const s = semi().scheletri
    expect(s).toHaveLength(2)
    for (const x of s) expect(x.giorni).toHaveLength(7)
  })

  it('«Corsa 6 giorni» ha sette sedute, una domenica lunga e un giorno con due', () => {
    const c = semi().scheletri.find(x => x.nome === 'Corsa 6 giorni')
    const n = c.giorni.map(g => g.sedute.length)
    expect(n.reduce((a, b) => a + b, 0)).toBe(7)
    expect(n.filter(k => k > 0)).toHaveLength(6)
    expect(n.some(k => k === 2)).toBe(true)
    expect(n[6]).toBeGreaterThan(0)
    expect(c.giorni.flatMap(g => g.sedute).every(s => s.sections.category === 'Running')).toBe(true)
  })

  it('«Ibrido 5 giorni» mescola Running, Hyrox e Gym', () => {
    const c = semi().scheletri.find(x => x.nome === 'Ibrido 5 giorni')
    const cat = new Set(c.giorni.flatMap(g => g.sedute).map(s => s.sections.category))
    expect([...cat].sort()).toEqual(['Gym', 'Hyrox', 'Running'])
    expect(c.giorni.filter(g => g.sedute.length).length).toBe(5)
  })

  it('nella demo l\'interruttore scheletri è acceso', () => {
    const r = semi().funzioni_app.find(f => f.nome === 'scheletri')
    expect(r?.stato).toBe('tutti')
  })

  it('il seme è alla versione 44', () => {
    expect(VERSIONE_SEME).toBe(44)
  })
})
