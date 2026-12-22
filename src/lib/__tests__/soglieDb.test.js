import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { leggiSoglie, leggiSoglieSquadra, salvaSoglie } from '../soglieDb'
import { soglieValide } from '../analisiCorsa'

// Un client finto che risponde una cosa sola, per la catena che usano le due funzioni.
function finto({ dati = null, errore = null, erroreSalva = null } = {}) {
  const upsert = vi.fn(async () => ({ error: erroreSalva }))
  const eq = vi.fn(() => ({ maybeSingle: async () => ({ data: dati, error: errore }) }))
  const client = { from: vi.fn(() => ({ select: () => ({ eq }), upsert })) }
  return { client, upsert, eq }
}
const cheLancia = { from: () => { throw new Error('Failed to fetch') } }
const RIGA = { athlete_id: 'a1', fc_max: 190, fc_soglia: null, passo_soglia_s: 270, da: 'u-coach', aggiornato_il: '2026-12-21T10:00:00Z' }

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks() })

describe('leggiSoglie', () => {
  it('legge la riga dell atleta nella forma che vuole soglieValide', async () => {
    const { client, eq } = finto({ dati: RIGA })
    const r = await leggiSoglie(client, 'a1')
    expect(client.from).toHaveBeenCalledWith('soglie_atleta')
    expect(eq).toHaveBeenCalledWith('athlete_id', 'a1')
    expect(r).toEqual({ fcMax: 190, fcSoglia: null, passoSoglia_s: 270, da: 'u-coach', aggiornatoIl: '2026-12-21T10:00:00Z' })

    const stimate = { fcMax: { valore: 184, corse: 9 }, fcSoglia: { valore: 168, corse: 9 }, passoSoglia_s: null }
    expect(soglieValide(stimate, r)).toEqual({
      fcMax: 190, fcSoglia: 168, passoSoglia_s: 270,
      fonte: { fcMax: 'coach', fcSoglia: 'stima', passoSoglia_s: 'coach' },
    })
  })

  it('senza riga, senza atleta o con la tabella non ancora applicata: null, in silenzio', async () => {
    expect(await leggiSoglie(finto().client, 'a1')).toBeNull()
    expect(await leggiSoglie(finto({ dati: RIGA }).client, null)).toBeNull()
    for (const code of ['42P01', 'PGRST205']) {
      expect(await leggiSoglie(finto({ errore: { code } }).client, 'a1')).toBeNull()
    }
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('una lettura fallita non passa per «il coach non ha scritto niente»', async () => {
    const vuote = { fcMax: null, fcSoglia: null, passoSoglia_s: null, da: null, aggiornatoIl: null, guasto: true }
    expect(await leggiSoglie(finto({ errore: { code: '500' } }).client, 'a1')).toEqual(vuote)
    expect(await leggiSoglie(cheLancia, 'a1')).toEqual(vuote)
  })
})

describe('salvaSoglie', () => {
  it('scrive solo le tre soglie: il campo vuoto è null, firma e data le mette il database', async () => {
    const { client, upsert } = finto()
    const esito = await salvaSoglie(client, 'a1', { fcMax: 190, fcSoglia: null, passoSoglia_s: 270, da: 'finto', aggiornatoIl: 'ieri' })
    expect(esito).toEqual({ ok: true, errore: null })
    expect(client.from).toHaveBeenCalledWith('soglie_atleta')
    expect(upsert).toHaveBeenCalledWith(
      { athlete_id: 'a1', fc_max: 190, fc_soglia: null, passo_soglia_s: 270 },
      { onConflict: 'athlete_id' },
    )
  })

  it('ogni errore torna con una frase leggibile', async () => {
    const con = async (code) => salvaSoglie(finto({ erroreSalva: { code, message: 'raw english' } }).client, 'a1', {})
    expect(await con('42P01')).toEqual({ ok: false, errore: expect.stringMatching(/non si possono ancora salvare/) })
    expect(await con('PGRST205')).toEqual({ ok: false, errore: expect.stringMatching(/non si possono ancora salvare/) })
    expect(await con('42501')).toEqual({ ok: false, errore: expect.stringMatching(/non può modificare/) })
    expect(await con('23514')).toEqual({ ok: false, errore: expect.stringMatching(/fuori dai limiti/) })
    expect(await con('500')).toEqual({ ok: false, errore: expect.stringMatching(/connessione/) })
    expect(await salvaSoglie(cheLancia, 'a1', {})).toEqual({ ok: false, errore: expect.stringMatching(/connessione/) })
  })
})

describe('leggiSoglieSquadra', () => {
  // Risponde a pagine: `range(da, a)` taglia l'elenco come fa PostgREST.
  function paginato(righe, errore = null) {
    const range = vi.fn(async (da, a) => (errore ? { data: null, error: errore } : { data: righe.slice(da, a + 1), error: null }))
    const order = vi.fn(() => ({ range }))
    return { client: { from: vi.fn(() => ({ select: () => ({ order }) })) }, range, order }
  }

  it('una lettura sola per tutti gli atleti, per id', async () => {
    const { client } = paginato([RIGA, { ...RIGA, athlete_id: 'a2', fc_max: 201 }])
    const { soglie, guasto } = await leggiSoglieSquadra(client)
    expect(client.from).toHaveBeenCalledTimes(1)
    expect(client.from).toHaveBeenCalledWith('soglie_atleta')
    expect(guasto).toBe(false)
    expect(soglie.a1).toMatchObject({ fcMax: 190, passoSoglia_s: 270 })
    expect(soglie.a2.fcMax).toBe(201)
  })

  it('oltre mille righe legge anche la pagina dopo', async () => {
    const righe = Array.from({ length: 1001 }, (_, i) => ({ ...RIGA, athlete_id: `x${i}` }))
    const { client, order } = paginato(righe)
    const { soglie } = await leggiSoglieSquadra(client)
    expect(Object.keys(soglie)).toHaveLength(1001)
    expect(order).toHaveBeenCalledWith('athlete_id')
  })

  it('tabella assente: niente soglie e nessun guasto; un altro errore lo dice', async () => {
    expect(await leggiSoglieSquadra(paginato([], { code: 'PGRST205' }).client)).toEqual({ soglie: {}, guasto: false })
    expect(await leggiSoglieSquadra(paginato([], { code: '500' }).client)).toEqual({ soglie: {}, guasto: true })
    expect(await leggiSoglieSquadra(cheLancia)).toEqual({ soglie: {}, guasto: true })
  })
})
