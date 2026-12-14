import { describe, it, expect } from 'vitest'
import { scegliAssegnazione, percorsoSeduta } from '../assegnazioneScelta'

const righe = [
  { id: 'r18', completed_date: '2026-12-18', status: 'pending' },
  { id: 'r14', completed_date: '2026-12-14', status: 'pending' },
  { id: 'r10', completed_date: '2026-12-10', status: 'completed' },
]

describe('quale assegnazione apre la scheda', () => {
  it('senza aw: quella di oggi', () => {
    expect(scegliAssegnazione(righe, { oggi: '2026-12-14' }).id).toBe('r14')
  })
  it('senza aw: la prossima da fare', () => {
    expect(scegliAssegnazione(righe, { oggi: '2026-12-16' }).id).toBe('r18')
  })
  it('tutte passate: la più recente', () => {
    expect(scegliAssegnazione(righe, { oggi: '2026-12-30' }).id).toBe('r18')
  })
  it('oggi due righe: prima quella non completata', () => {
    const due = [
      { id: 'fatta', completed_date: '2026-12-14', status: 'completed' },
      { id: 'dafare', completed_date: '2026-12-14', status: 'pending' },
    ]
    expect(scegliAssegnazione(due, { oggi: '2026-12-14' }).id).toBe('dafare')
  })
  it('con aw noto: proprio quella', () => {
    expect(scegliAssegnazione(righe, { awId: 'r10', oggi: '2026-12-14' }).id).toBe('r10')
  })
  it('con aw sconosciuto: come senza', () => {
    expect(scegliAssegnazione(righe, { awId: 'altro', oggi: '2026-12-14' }).id).toBe('r14')
  })
  it('nessuna riga: null', () => {
    expect(scegliAssegnazione([], {})).toBeNull()
    expect(scegliAssegnazione(null, {})).toBeNull()
  })
})

describe('link alla scheda', () => {
  it('con atleta e assegnazione', () => {
    expect(percorsoSeduta('w1', { atletaId: 'a', awId: 'x' })).toBe('/workout/w1?athlete_id=a&aw=x')
  })
  it('senza niente', () => {
    expect(percorsoSeduta('w1')).toBe('/workout/w1')
  })
  it('con un parametro in più', () => {
    expect(percorsoSeduta('w1', { atletaId: 'a', extra: 'lezione=l1' })).toBe('/workout/w1?athlete_id=a&lezione=l1')
  })
})
