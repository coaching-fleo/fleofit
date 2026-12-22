import { describe, it, expect } from 'vitest'
import { fintoSupabase } from '../../test/fintoSupabase'
import { fontiCorse, leggiChiHaCorso, leggiCorseAnalisi, leggiCorseProgrammate } from '../analisiCorsaDb'

const riga = (extra) => ({
  giorno: '2026-12-10', tipo: 'RUNNING', durata_s: 3000, distanza_m: 10000,
  fc_media: 150, fc_max: 170, parziali: [{ km: 1, tempo_s: 300, passo_s: 300, fc: 150 }],
  giri: null, programma: null, athlete_workout_id: null, ...extra,
})

describe('fontiCorse', () => {
  const g = (dispositivo = null) => ({ id: 'g', fonte: 'garmin', dispositivo })
  const a = { id: 'a', fonte: 'apple', dispositivo: 'Apple Watch' }
  it('Garmin col modello, Apple Watch in fondo, ognuno una volta', () => {
    expect(fontiCorse([a, g('Forerunner 265'), g('Forerunner 265')])).toBe('Garmin Forerunner 265 e Apple Watch')
    expect(fontiCorse([g('Forerunner 265'), g()])).toBe('Garmin Forerunner 265')
  })
  it('senza modello «Garmin», senza corse niente', () => {
    expect(fontiCorse([g(), g('unknown')])).toBe('Garmin')
    expect(fontiCorse([a])).toBe('Apple Watch')
    expect(fontiCorse([])).toBeNull()
  })
  it('per la squadra solo le marche', () => {
    expect(fontiCorse([g('Forerunner 265'), g('fenix 7'), a], { modelli: false })).toBe('Garmin e Apple Watch')
  })
  it('la lettura chiede il modello e lo porta nella corsa', async () => {
    const { supabase } = fintoSupabase({ garmin_attivita: [riga({ garmin_id: 'g1', dispositivo: 'Forerunner 265' })], apple_attivita: [] })
    const { corse } = await leggiCorseAnalisi(supabase, 'u1', '2026-12-01', '2026-12-31')
    expect(fontiCorse(corse)).toBe('Garmin Forerunner 265')
  })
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
    // Palestra e bici non si scaricano nemmeno.
    expect(m.find(c => c.metodo === 'in').args).toEqual(['tipo', ['RUNNING', 'TREADMILL_RUNNING', 'TRAIL_RUNNING', 'TRACK_RUNNING']])
    expect(m.find(c => c.metodo === 'eq').args).toEqual(['athlete_id', 'u1'])
    expect(m.find(c => c.metodo === 'gte').args).toEqual(['giorno', '2026-12-01'])
    expect(m.find(c => c.metodo === 'lte').args).toEqual(['giorno', '2026-12-31'])
    const colonne = m.find(c => c.metodo === 'select').args[0].split(',').map(x => x.trim())
    for (const alias of ['dispositivo:dati->dispositivo', 'fc_media:dati->fc_media', 'fc_max:dati->fc_max', 'parziali:dati->dettagli->parziali',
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

// Un client che risponde a pagine, come PostgREST: senza `range` si ferma a mille
// righe senza dirlo. `chiamate` tiene ordine e pagine chieste a ogni tabella.
function paginato(tabelle, guasti = []) {
  const chiamate = []
  const from = (tabella) => {
    let pagina = [0, 999]
    const nota = { tabella, ordini: [], filtri: [] }
    chiamate.push(nota)
    const q = {
      select: (s) => { nota.select = s; return q },
      eq: (...f) => { nota.filtri.push(f); return q }, gte: () => q, lte: () => q,
      in: (...f) => { nota.filtri.push(f); return q },
      order: (c) => { nota.ordini.push(c); return q },
      range: (da, a) => { pagina = [da, a]; return q },
      then: (ok, ko) => Promise.resolve(guasti.includes(tabella)
        ? { data: null, error: { code: '500' } }
        : { data: (tabelle[tabella] || []).slice(pagina[0], Math.min(pagina[1], pagina[0] + 999) + 1), error: null }).then(ok, ko),
    }
    return q
  }
  return { supabase: { from }, chiamate }
}

describe('le letture lunghe', () => {
  it('oltre mille attività le legge tutte, in un ordine stabile', async () => {
    const righe = Array.from({ length: 1203 }, (_, i) => riga({ garmin_id: `g${i}` }))
    const { supabase, chiamate } = paginato({ garmin_attivita: righe, apple_attivita: [riga({ apple_id: 'a1' })] })
    const { corse } = await leggiCorseAnalisi(supabase, 'u1', 'a', 'b')
    expect(corse).toHaveLength(1204)
    expect(chiamate.find(c => c.tabella === 'garmin_attivita').ordini).toEqual(['giorno', 'garmin_id'])
    expect(chiamate.find(c => c.tabella === 'apple_attivita').ordini).toEqual(['giorno', 'apple_id'])
  })

  it('porta l\'ora d\'inizio, da tutte e due le tabelle', async () => {
    const { supabase, chiamate } = paginato({
      garmin_attivita: [riga({ garmin_id: 'g1', inizio: '2026-12-10T06:00:00Z' })],
      apple_attivita: [riga({ apple_id: 'a1' })],
    })
    const { corse } = await leggiCorseAnalisi(supabase, 'u1', 'a', 'b')
    expect(corse.map(c => c.inizio)).toEqual(['2026-12-10T06:00:00Z', null])
    for (const c of chiamate) expect(c.select.split(', ')).toContain('inizio')
  })
})

describe('leggiChiHaCorso', () => {
  it('gli id di chi ha almeno una corsa, senza una lettura per atleta', async () => {
    const { supabase, chiamate } = paginato({
      garmin_attivita: [{ athlete_id: 'u1', tipo: 'RUNNING' }, { athlete_id: 'u1', tipo: 'RUNNING' }, { athlete_id: 'u2', tipo: 'HYROX' }],
      apple_attivita: [{ athlete_id: 'u3', tipo: 'TRAIL_RUNNING' }],
    })
    const { ids, guasto } = await leggiChiHaCorso(supabase, '2026-10-01', '2026-10-14')
    expect([...ids].sort()).toEqual(['u1', 'u3'])
    expect(guasto).toBe(false)
    expect(chiamate).toHaveLength(2)
  })

  it('una lettura fallita lo dice e tiene chi ha trovato', async () => {
    const { supabase } = paginato({ apple_attivita: [{ athlete_id: 'u3', tipo: 'RUNNING' }] }, ['garmin_attivita'])
    const { ids, guasto } = await leggiChiHaCorso(supabase, 'a', 'b')
    expect([...ids]).toEqual(['u3'])
    expect(guasto).toBe(true)
  })
})

describe('leggiCorseProgrammate', () => {
  it('le assegnazioni dell\'atleta nel periodo; una lettura fallita è null, non «nessuna»', async () => {
    const buono = paginato({ athlete_workouts: [{ id: 'aw1' }] })
    expect(await leggiCorseProgrammate(buono.supabase, 'u1', 'a', 'b')).toEqual([{ id: 'aw1' }])
    expect(buono.chiamate[0].filtri).toContainEqual(['athlete_id', 'u1'])
    expect(await leggiCorseProgrammate(paginato({}, ['athlete_workouts']).supabase, 'u1', 'a', 'b')).toBeNull()
  })
})
