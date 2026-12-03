import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../funzioniApp', () => ({ funzioneAttiva: vi.fn() }))

import { funzioneAttiva } from '../funzioniApp'
import {
  statoAppleWatch, accendiAppleWatch, spegniAppleWatch, sincronizzaAppleWatch,
  azzeraSincronizzazioneApple, VERSIONE_CONSENSO_APPLE, daQuandoGiornate, TESTO_CONSENSO_APPLE,
} from '../appleWatch'

const memoria = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }
}
const utente = { id: 'u1' }
const T0 = new Date('2026-12-03T10:00:00Z')

function prepara({ errore = null, nuovi = [{ a: 1 }, { a: 2 }], disponibile = true, acceso = true } = {}) {
  const storage = memoria()
  if (acceso) accendiAppleWatch(utente.id, T0, storage)
  const invoke = vi.fn().mockResolvedValue({ data: {}, error: errore })
  const supabase = { functions: { invoke } }
  const salute = {
    saluteDisponibile: vi.fn().mockResolvedValue(disponibile),
    leggiAllenamentiNuovi: vi.fn().mockResolvedValue({ allenamenti: nuovi, ancora: 'A1' }),
    confermaAncora: vi.fn().mockResolvedValue(undefined),
    leggiCorsaApple: vi.fn(async (id) => ({ uuid: id, inizio: '2026-12-03T07:00:00Z', distanza: [[0, 0], [60, 180]] })),
  }
  return { storage, invoke, supabase, salute }
}

beforeEach(() => { azzeraSincronizzazioneApple(); funzioneAttiva.mockReset(); funzioneAttiva.mockResolvedValue(true) })

describe('statoAppleWatch', () => {
  it('acceso solo con la versione di consenso attuale', () => {
    const s = memoria()
    expect(statoAppleWatch('u1', s).acceso).toBe(false)
    accendiAppleWatch('u1', T0, s)
    expect(statoAppleWatch('u1', s)).toEqual({ acceso: true, attivatoAt: T0.toISOString() })
    s.setItem('pushfit_apple_watch_u1', JSON.stringify({ attivatoAt: T0.toISOString(), consenso: VERSIONE_CONSENSO_APPLE + 1 }))
    expect(statoAppleWatch('u1', s).acceso).toBe(false)
    accendiAppleWatch('u1', T0, s)
    spegniAppleWatch('u1', s)
    expect(statoAppleWatch('u1', s).acceso).toBe(false)
  })
})

describe('sincronizzaAppleWatch', () => {
  it('spento in locale: false, niente invoke', async () => {
    const p = prepara({ acceso: false })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
    expect(p.invoke).not.toHaveBeenCalled()
  })
  it('funzione spenta: false, Salute non toccata', async () => {
    funzioneAttiva.mockResolvedValue(false)
    const p = prepara()
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
    expect(p.salute.saluteDisponibile).not.toHaveBeenCalled()
    expect(p.invoke).not.toHaveBeenCalled()
  })
  it('Salute non disponibile: false, nessuna lettura', async () => {
    const p = prepara({ disponibile: false })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
    expect(p.salute.leggiAllenamentiNuovi).not.toHaveBeenCalled()
    expect(p.invoke).not.toHaveBeenCalled()
  })
  it('manda gli allenamenti e poi conferma l\'ancora', async () => {
    const p = prepara()
    const r = await sincronizzaAppleWatch(p.supabase, utente, { adesso: T0, storage: p.storage, salute: p.salute })
    expect(r).toBe(2)
    expect(p.invoke).toHaveBeenCalledWith('apple-attivita', { body: { allenamenti: [{ a: 1 }, { a: 2 }], attivatoAt: T0.toISOString() } })
    expect(p.salute.leggiAllenamentiNuovi).toHaveBeenCalledWith('u1')
    expect(p.salute.confermaAncora).toHaveBeenCalledWith('A1', 'u1')
    expect(p.invoke.mock.invocationCallOrder[0]).toBeLessThan(p.salute.confermaAncora.mock.invocationCallOrder[0])
  })
  it('errore del server: l\'ancora NON avanza', async () => {
    const p = prepara({ errore: { message: 'no' } })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
    expect(p.salute.confermaAncora).not.toHaveBeenCalled()
  })
  it('nessun allenamento nuovo: chiama comunque apple-attivita con allenamenti vuoti, l\'ancora avanza', async () => {
    const p = prepara({ nuovi: [] })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { adesso: T0, storage: p.storage, salute: p.salute })).toBe(0)
    expect(p.invoke).toHaveBeenCalledTimes(1)
    expect(p.invoke.mock.calls[0][1].body).toMatchObject({ allenamenti: [], attivatoAt: T0.toISOString() })
    expect(p.salute.confermaAncora).toHaveBeenCalledWith('A1', 'u1')
  })
  it('due chiamate a meno di 60 secondi: la seconda non legge', async () => {
    const p = prepara()
    await sincronizzaAppleWatch(p.supabase, utente, { adesso: T0, storage: p.storage, salute: p.salute })
    const r = await sincronizzaAppleWatch(p.supabase, utente, { adesso: new Date(T0.getTime() + 30000), storage: p.storage, salute: p.salute })
    expect(r).toBe(false)
    expect(p.salute.leggiAllenamentiNuovi).toHaveBeenCalledTimes(1)
    const dopo = await sincronizzaAppleWatch(p.supabase, utente, { adesso: new Date(T0.getTime() + 61000), storage: p.storage, salute: p.salute })
    expect(dopo).toBe(2)
  })
  it('più di 50 allenamenti: lotti da 50 e ancora confermata una volta, alla fine', async () => {
    const tanti = Array.from({ length: 120 }, (_, i) => ({ a: i }))
    const p = prepara({ nuovi: tanti })
    const r = await sincronizzaAppleWatch(p.supabase, utente, { adesso: T0, storage: p.storage, salute: p.salute })
    expect(r).toBe(120)
    expect(p.invoke.mock.calls.map((c) => c[1].body.allenamenti.length)).toEqual([50, 50, 20])
    expect(p.invoke.mock.calls.every((c) => c[1].body.attivatoAt === T0.toISOString())).toBe(true)
    expect(p.salute.confermaAncora).toHaveBeenCalledTimes(1)
    expect(p.invoke.mock.invocationCallOrder[2]).toBeLessThan(p.salute.confermaAncora.mock.invocationCallOrder[0])
  })
  it('un lotto in errore: false e ancora ferma', async () => {
    const tanti = Array.from({ length: 120 }, (_, i) => ({ a: i }))
    const p = prepara({ nuovi: tanti })
    p.invoke.mockResolvedValueOnce({ data: {}, error: null }).mockResolvedValueOnce({ data: {}, error: { message: 'no' } })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
    expect(p.invoke).toHaveBeenCalledTimes(2)
    expect(p.salute.confermaAncora).not.toHaveBeenCalled()
  })
  it('non lancia mai', async () => {
    const p = prepara()
    p.salute.leggiAllenamentiNuovi.mockRejectedValue(new Error('x'))
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(false)
  })

  it('per ogni corsa senza dettagli legge la corsa e la manda (al massimo 3)', async () => {
    const p = prepara()
    p.invoke.mockResolvedValueOnce({ data: { corseSenzaDettagli: ['c1', 'c2', 'c3', 'c4'] }, error: null })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(2)
    expect(p.salute.leggiCorsaApple.mock.calls.map((c) => c[0])).toEqual(['c1', 'c2', 'c3'])
    const corse = p.invoke.mock.calls.slice(1).map((c) => c[1].body)
    expect(corse.map((b) => b.corsa.uuid)).toEqual(['c1', 'c2', 'c3'])
    expect(corse.every((b) => b.allenamenti === undefined)).toBe(true)
  })
  it('la lista arriva dall\'ultima chiamata anche senza allenamenti nuovi', async () => {
    const p = prepara({ nuovi: [] })
    p.invoke.mockResolvedValueOnce({ data: { corseSenzaDettagli: ['c1'] }, error: null })
    await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })
    expect(p.invoke.mock.calls[1][1].body.corsa.uuid).toBe('c1')
  })
  it('una corsa che il plugin non trova non si manda', async () => {
    const p = prepara()
    p.invoke.mockResolvedValueOnce({ data: { corseSenzaDettagli: ['c1', 'c2'] }, error: null })
    p.salute.leggiCorsaApple.mockResolvedValueOnce(null)
    await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })
    expect(p.invoke.mock.calls.slice(1).map((c) => c[1].body.corsa.uuid)).toEqual(['c2'])
  })
  it('un invio di corsa fallito non ferma le altre né l\'ancora, e non cambia il ritorno', async () => {
    const p = prepara()
    p.invoke
      .mockResolvedValueOnce({ data: { corseSenzaDettagli: ['c1', 'c2'] }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'no' } })
    p.salute.leggiCorsaApple.mockImplementationOnce(async () => { throw new Error('x') })
    expect(await sincronizzaAppleWatch(p.supabase, utente, { storage: p.storage, salute: p.salute })).toBe(2)
    expect(p.salute.confermaAncora).toHaveBeenCalledWith('A1', 'u1')
    expect(p.salute.leggiCorsaApple).toHaveBeenCalledTimes(2)
  })
})

// Tappa 3: le giornate (sonno, HRV, battito a riposo, passi).
describe('giornate', () => {
  const T = new Date(2026, 11, 3, 10, 0) // 3 dicembre, ora locale
  it('consenso versione 2: quello della tappa 1 vale spento (dati nuovi, consenso nuovo)', () => {
    expect(VERSIONE_CONSENSO_APPLE).toBe(2)
    const s = memoria()
    s.setItem('pushfit_apple_watch_u1', JSON.stringify({ attivatoAt: T0.toISOString(), consenso: 1 }))
    expect(statoAppleWatch('u1', s).acceso).toBe(false)
    expect(TESTO_CONSENSO_APPLE).toMatch(/sonno/)
    expect(TESTO_CONSENSO_APPLE).toMatch(/percorso/)
  })
  it('daQuandoGiornate: prima volta 30 giorni, poi gli ultimi 3, mai oltre 30', () => {
    const s = memoria()
    expect(daQuandoGiornate('u1', T, s)).toBe('2026-11-04')
    s.setItem('pushfit_apple_giornate_u1', JSON.stringify('2026-12-02'))
    expect(daQuandoGiornate('u1', T, s)).toBe('2026-11-30')
    s.setItem('pushfit_apple_giornate_u1', JSON.stringify('2026-09-01'))
    expect(daQuandoGiornate('u1', T, s)).toBe('2026-11-04')
    s.setItem('pushfit_apple_giornate_u1', JSON.stringify('rotto'))
    expect(daQuandoGiornate('u1', T, s)).toBe('2026-11-04')
  })
  it('le giornate viaggiano nell\'ultima chiamata, al massimo 31, e il giorno avanza', async () => {
    const tanti = Array.from({ length: 120 }, (_, i) => ({ a: i }))
    const p = prepara({ nuovi: tanti })
    const giornate = Array.from({ length: 33 }, (_, i) => ({ giorno: `g${i}` }))
    p.invoke.mockResolvedValue({ data: { giornate: 31 }, error: null })
    p.salute.leggiGiornateApple = vi.fn().mockResolvedValue(giornate)
    await sincronizzaAppleWatch(p.supabase, utente, { adesso: T, storage: p.storage, salute: p.salute })
    expect(p.salute.leggiGiornateApple).toHaveBeenCalledWith('2026-11-04')
    const corpi = p.invoke.mock.calls.map((c) => c[1].body)
    expect(corpi[0].giornate).toBeUndefined()
    expect(corpi[2].giornate).toEqual(giornate.slice(-31))
    expect(JSON.parse(p.storage.getItem('pushfit_apple_giornate_u1'))).toBe('2026-12-03')
  })
  it('senza allenamenti nuovi vanno nella chiamata vuota', async () => {
    const p = prepara({ nuovi: [] })
    p.invoke.mockResolvedValueOnce({ data: { giornate: 1 }, error: null })
    p.salute.leggiGiornateApple = vi.fn().mockResolvedValue([{ giorno: '2026-12-03' }])
    await sincronizzaAppleWatch(p.supabase, utente, { adesso: T, storage: p.storage, salute: p.salute })
    expect(p.invoke.mock.calls[0][1].body).toMatchObject({ allenamenti: [], giornate: [{ giorno: '2026-12-03' }] })
  })
  it('chiamata fallita: il giorno salvato non avanza', async () => {
    const p = prepara({ nuovi: [], errore: { message: 'no' } })
    p.salute.leggiGiornateApple = vi.fn().mockResolvedValue([{ giorno: '2026-12-03' }])
    await sincronizzaAppleWatch(p.supabase, utente, { adesso: T, storage: p.storage, salute: p.salute })
    expect(p.storage.getItem('pushfit_apple_giornate_u1')).toBeNull()
  })
  it('una lettura delle giornate che fallisce non ferma gli allenamenti', async () => {
    const p = prepara()
    p.salute.leggiGiornateApple = vi.fn().mockRejectedValue(new Error('x'))
    expect(await sincronizzaAppleWatch(p.supabase, utente, { adesso: T, storage: p.storage, salute: p.salute })).toBe(2)
    expect(p.invoke.mock.calls[0][1].body.giornate).toBeUndefined()
  })

  it('il server risponde bene ma non ha salvato le giornate: il giorno non avanza', async () => {
    const p = prepara({ nuovi: [] })
    p.invoke.mockResolvedValueOnce({ data: { giornate: 0, corseSenzaDettagli: [] }, error: null })
    p.salute.leggiGiornateApple = vi.fn().mockResolvedValue([{ giorno: '2026-12-03' }])
    await sincronizzaAppleWatch(p.supabase, utente, { adesso: T, storage: p.storage, salute: p.salute })
    expect(p.storage.getItem('pushfit_apple_giornate_u1')).toBeNull()
  })
})
