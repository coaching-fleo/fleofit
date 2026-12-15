import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'

// `.not()` del finto Supabase della demo (15/12/2026). Mancava: «Ospiti
// ufficiali» nella pagina dello staff della challenge chiama
// `.not('utente_id', 'is', null)` e nella demo non si caricava.
// Come in supabase-js: `.not(colonna, operatore, valore)`, il contrario del filtro.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const righe = async (db) => {
  await db.from('come_stai').insert([
    { athlete_id: 'x1', giorno: '2030-01-01', sonno: 3 },
    { athlete_id: 'x2', giorno: '2030-01-01', sonno: null },
    { athlete_id: 'x3', giorno: '2030-01-01', sonno: 5 },
  ])
}
const atleti = (data) => data.map(r => r.athlete_id).filter(a => /^x/.test(a)).sort()

describe('demo: .not()', () => {
  it('not is null: solo le righe col valore', async () => {
    const db = clientDemo()
    await righe(db)
    const { data, error } = await db.from('come_stai').select('*').not('sonno', 'is', null)
    expect(error).toBeNull()
    expect(atleti(data)).toEqual(['x1', 'x3'])
  })

  it('not eq: tutte tranne quella', async () => {
    const db = clientDemo()
    await righe(db)
    const { data } = await db.from('come_stai').select('*').not('athlete_id', 'eq', 'x1')
    expect(atleti(data)).toEqual(['x2', 'x3'])
  })

  it('not in, nel formato di PostgREST «(a,b)»', async () => {
    const db = clientDemo()
    await righe(db)
    const { data } = await db.from('come_stai').select('*').not('athlete_id', 'in', '(x1,x3)')
    expect(atleti(data)).toEqual(['x2'])
  })
})
