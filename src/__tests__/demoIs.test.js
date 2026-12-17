import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'

// `.is()` del finto Supabase della demo anche lungo un percorso jsonb, come
// `eq`/`neq` (17/12/2026): l'archivio del coach e la scelta per la TV chiedono
// al server solo i workout senza il segno degli scheletri,
// `.is('sections->scheletro->>invio', null)`. Un passo che manca dà null, come
// nel database.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const semina = (db) => db.from('workouts').insert([
  { id: 'x-copia', title: 'Copia', date: '2030-01-07', sections: { category: 'Hyrox', scheletro: { invio: 'i1', giorno: 0, seduta: 0, gruppo: [] } } },
  { id: 'x-normale', title: 'Normale', date: '2030-01-07', sections: { category: 'Hyrox' } },
  { id: 'x-vuoto', title: 'Segno vuoto', date: '2030-01-07', sections: { category: 'Hyrox', scheletro: null } },
  { id: 'x-senza', title: 'Senza sections', date: '2030-01-07', sections: null },
])
const ids = (data) => data.map(r => r.id).filter(i => /^x-/.test(i)).sort()

describe('demo: .is() su un percorso jsonb', () => {
  it('is null tiene le righe senza il segno, anche con sections o segno mancanti', async () => {
    const db = clientDemo()
    await semina(db)
    const { data, error } = await db.from('workouts').select('id').is('sections->scheletro->>invio', null)
    expect(error).toBeNull()
    expect(ids(data)).toEqual(['x-normale', 'x-senza', 'x-vuoto'])
  })

  it('su una colonna normale resta com’era', async () => {
    const db = clientDemo()
    await semina(db)
    const { data } = await db.from('workouts').select('id').is('sections', null)
    expect(ids(data)).toEqual(['x-senza'])
  })
})
