import { describe, it, expect, vi } from 'vitest'
import { leggiRegole, salvaRegole } from '../regoleReportDb'
import { REGOLE_PREDEFINITE } from '../regoleReport'

// Un client finto che risponde una cosa sola, per la catena che usano le due funzioni.
function finto({ dati = null, errore = null, erroreSalva = null } = {}) {
  const upsert = vi.fn(async () => ({ error: erroreSalva }))
  const eq = vi.fn(() => ({ maybeSingle: async () => ({ data: dati, error: errore }) }))
  const client = { from: vi.fn(() => ({ select: () => ({ eq }), upsert })) }
  return { client, upsert, eq }
}

describe('regoleReportDb', () => {
  it('legge la riga del coach, numeric come stringa compreso', async () => {
    const { client, eq } = finto({ dati: { coach: 'u1', acwr_alto: '1.8', spente: ['meno'] } })
    const r = await leggiRegole(client, 'u1')
    expect(client.from).toHaveBeenCalledWith('regole_coach')
    expect(eq).toHaveBeenCalledWith('coach', 'u1')
    expect(r).toEqual({ regole: { ...REGOLE_PREDEFINITE, acwrAlto: 1.8, spente: ['meno'] }, manca: false, errore: false })
  })

  it('senza riga valgono le iniziali', async () => {
    const r = await leggiRegole(finto().client, 'u1')
    expect(r.regole).toEqual(REGOLE_PREDEFINITE)
    expect(r.manca).toBe(false)
    expect(r.errore).toBe(false)
  })

  it('tabella non ancora applicata: iniziali e manca', async () => {
    for (const code of ['42P01', 'PGRST205']) {
      const r = await leggiRegole(finto({ errore: { code } }).client, 'u1')
      expect(r).toEqual({ regole: REGOLE_PREDEFINITE, manca: true, errore: false })
    }
  })

  it('un altro errore: iniziali ed errore', async () => {
    const r = await leggiRegole(finto({ errore: { code: '500' } }).client, 'u1')
    expect(r).toEqual({ regole: REGOLE_PREDEFINITE, manca: false, errore: true })
  })

  it('salva con le colonne del database e la chiave del coach', async () => {
    const { client, upsert } = finto()
    const esito = await salvaRegole(client, 'u1', { ...REGOLE_PREDEFINITE, scartoRpe: 2, spente: ['rpe'] })
    expect(esito).toEqual({ errore: null })
    const [riga, opzioni] = upsert.mock.calls[0]
    expect(riga).toMatchObject({ coach: 'u1', scarto_rpe: 2, acwr_alto: 1.5, spente: ['rpe'] })
    expect(typeof riga.aggiornato_at).toBe('string')
    expect(opzioni).toEqual({ onConflict: 'coach' })
  })

  it('salvare senza tabella dice che non si può ancora', async () => {
    const esito = await salvaRegole(finto({ erroreSalva: { code: '42P01' } }).client, 'u1', REGOLE_PREDEFINITE)
    expect(esito.errore).toMatch(/non si possono ancora salvare/)
  })
})
