import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'

// La lettura vera di «Dall'archivio», sul client della demo (`npm run demo`).
vi.mock('../supabaseClient', async () => ({ supabase: (await import('../supabaseDemo')).clientDemo() }))
const { leggiArchivioCoach } = await import('../lib/sceltaArchivio')

// `.range(da, a)` e `.ilike()` del finto Supabase della demo (17/12/2026):
// «Dall'archivio» (scheletri) legge i workout a pagine e cerca nel titolo.
// Prima `range` ripartiva sempre dalla prima riga (la seconda pagina era la
// prima un'altra volta), e un «(» nel testo cercato rompeva l'espressione.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const semina = (db) => db.from('workouts').insert(['a', 'b', 'c', 'd', 'e'].map((x, i) => ({
  id: `r-${x}`, title: `Rx ${x}${i === 2 ? ' (50%_x)' : ''}`, date: '2030-01-07', sections: { category: 'Hyrox' },
})))
const solo = (data) => data.map(r => r.id).filter(i => /^r-/.test(i))

describe('demo: range e ilike', () => {
  it('range parte dalla riga chiesta', async () => {
    const db = clientDemo()
    await semina(db)
    const q = () => db.from('workouts').select('id').like('title', 'Rx %').order('id', { ascending: true })
    expect(solo((await q().range(0, 1)).data)).toEqual(['r-a', 'r-b'])
    expect(solo((await q().range(2, 3)).data)).toEqual(['r-c', 'r-d'])
    expect(solo((await q().range(4, 5)).data)).toEqual(['r-e'])
  })

  it('ilike: % e _ con la barra valgono per sé, le parentesi non rompono niente', async () => {
    const db = clientDemo()
    await semina(db)
    const { data, error } = await db.from('workouts').select('id').ilike('title', '%(50\\%\\_x)%')
    expect(error).toBeNull()
    expect(solo(data)).toEqual(['r-c'])
    expect(solo((await db.from('workouts').select('id').ilike('title', '%50\\%\\_y%')).data)).toEqual([])
  })
})

describe('demo: «Dall\'archivio» degli scheletri', () => {
  it('legge i workout della demo, senza copie degli scheletri né gare, e cerca nel titolo', async () => {
    const db = clientDemo()
    await db.from('workouts').insert([
      { id: 'r-copia', title: 'Copia mia', date: '2030-01-07', created_at: '2030-01-07T10:00:00Z', sections: { category: 'Hyrox', blocks: [], scheletro: { invio: 'i1', giorno: 0, seduta: 0, gruppo: [] } } },
      { id: 'r-gara', title: 'Gara mia', date: '2030-01-07', created_at: '2030-01-07T10:00:00Z', sections: { category: 'Event', isEvent: true, isAutonomous: true } },
      { id: 'r-vera', title: 'Vera mia', date: '2030-01-07', created_at: '2030-01-07T10:00:00Z', sections: { category: 'Hyrox', blocks: [] } },
    ])
    const tutti = await leggiArchivioCoach()
    expect(tutti.workouts.length).toBeGreaterThan(1)
    expect(tutti.workouts[0].id).toBe('r-vera')
    expect(tutti.workouts.map(w => w.id)).not.toContain('r-copia')
    expect(tutti.workouts.map(w => w.id)).not.toContain('r-gara')
    const cercati = await leggiArchivioCoach({ testo: 'MIA' })
    expect(cercati.workouts.map(w => w.id)).toEqual(['r-vera'])
  })
})
