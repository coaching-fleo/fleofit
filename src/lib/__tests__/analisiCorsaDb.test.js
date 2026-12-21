import { describe, it, expect } from 'vitest'
import { fintoSupabase } from '../../test/fintoSupabase'
import { leggiCorseAnalisi } from '../analisiCorsaDb'

const riga = (extra) => ({
  giorno: '2026-12-10', tipo: 'RUNNING', durata_s: 3000, distanza_m: 10000,
  fc_media: 150, fc_max: 170, parziali: [{ km: 1, tempo_s: 300, passo_s: 300, fc: 150 }],
  giri: null, programma: null, athlete_workout_id: null, ...extra,
})

describe('leggiCorseAnalisi', () => {
  it('unisce Garmin e Apple nella forma di riga con id e fonte', async () => {
    const { supabase } = fintoSupabase({
      garmin_attivita: [riga({ garmin_id: 'g1' })],
      apple_attivita: [riga({ apple_id: 'a1', giorno: '2026-12-11' })],
    })
    const { corse, guasto } = await leggiCorseAnalisi(supabase, 'u1', '2026-12-01', '2026-12-31')
    expect(guasto).toBe(false)
    expect(corse.map(c => [c.id, c.fonte])).toEqual([['g1', 'garmin'], ['a1', 'apple']])
    expect(corse[0]).toMatchObject({ giorno: '2026-12-10', durata_s: 3000, fc_media: 150, giri: null, programma: null })
  })

  it.each(['garmin_attivita', 'apple_attivita'])('%s: filtra per atleta e intervallo, e seleziona gli alias giusti senza dati intero', async (tabella) => {
    const f = fintoSupabase({})
    await leggiCorseAnalisi(f.supabase, 'u1', '2026-12-01', '2026-12-31')
    const m = f.chiamateA(tabella)
    expect(m.find(c => c.metodo === 'eq').args).toEqual(['athlete_id', 'u1'])
    expect(m.find(c => c.metodo === 'gte').args).toEqual(['giorno', '2026-12-01'])
    expect(m.find(c => c.metodo === 'lte').args).toEqual(['giorno', '2026-12-31'])
    const colonne = m.find(c => c.metodo === 'select').args[0].split(',').map(x => x.trim())
    for (const alias of ['fc_media:dati->fc_media', 'fc_max:dati->fc_max', 'parziali:dati->dettagli->parziali',
      'giri:dati->dettagli->giri', 'programma:dati->dettagli->programma']) expect(colonne).toContain(alias)
    expect(colonne).not.toContain('dati')
    expect(colonne).not.toContain('*')
    if (tabella === 'apple_attivita') expect(colonne).toContain('doppione:dati->doppioneDi')
    else expect(colonne).not.toContain('doppione:dati->doppioneDi')
  })

  it('tiene solo le corse e scarta il doppione Apple', async () => {
    const { supabase } = fintoSupabase({
      garmin_attivita: [riga({ garmin_id: 'g1' }), riga({ garmin_id: 'g2', tipo: 'HYROX' })],
      apple_attivita: [riga({ apple_id: 'a1', doppione: 'g1' }), riga({ apple_id: 'a2' })],
    })
    const { corse } = await leggiCorseAnalisi(supabase, 'u1', '2026-12-01', '2026-12-31')
    expect(corse.map(c => c.id)).toEqual(['g1', 'a2'])
  })

  it('programma vuoto vale null, pieno resta array', async () => {
    const { supabase } = fintoSupabase({
      garmin_attivita: [riga({ garmin_id: 'g1', programma: [] }), riga({ garmin_id: 'g2', programma: [{ tipo: 'corsa' }] })],
    })
    const { corse } = await leggiCorseAnalisi(supabase, 'u1', '2026-12-01', '2026-12-31')
    expect(corse[0].programma).toBeNull()
    expect(corse[1].programma).toEqual([{ tipo: 'corsa' }])
  })

  it('una tabella che manca non è guasto, un altro errore sì', async () => {
    const mancante = fintoSupabase({ garmin_attivita: [riga({ garmin_id: 'g1' })] }, { erroreSu: ['apple_attivita'], codiceErrore: '42P01' })
    const r1 = await leggiCorseAnalisi(mancante.supabase, 'u1', 'a', 'b')
    expect(r1.guasto).toBe(false)
    expect(r1.corse).toHaveLength(1)
    const rotta = fintoSupabase({}, { erroreSu: ['garmin_attivita'] })
    expect((await leggiCorseAnalisi(rotta.supabase, 'u1', 'a', 'b')).guasto).toBe(true)
  })

  it('senza client o atleta torna vuoto', async () => {
    expect(await leggiCorseAnalisi(null, 'u1', 'a', 'b')).toEqual({ corse: [], guasto: false })
  })
})
