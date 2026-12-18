import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// La lettura del database è finta: ogni test decide cosa risponde.
const esito = await vi.hoisted(async () => ({ lettura: null }))
vi.mock('../lib/regoleReportDb', () => ({
  leggiRegole: vi.fn(() => Promise.resolve(esito.lettura)),
  salvaRegole: vi.fn(async () => ({ errore: null })),
}))
vi.mock('../supabaseClient', () => ({ supabase: {} }))
vi.mock('../App', () => ({ useAuth: () => ({ user: { id: 'c1' } }) }))

const { useRegoleReport } = await import('../useRegoleReport')
const { REGOLE_PREDEFINITE } = await import('../lib/regoleReport')

beforeEach(() => { localStorage.clear() })

describe('useRegoleReport — la lettura', () => {
  it('lettura fallita senza copia sul dispositivo: «fallita», non i valori iniziali come se fossero suoi', async () => {
    esito.lettura = { regole: { ...REGOLE_PREDEFINITE, spente: [] }, manca: false, errore: true }
    const { result } = renderHook(() => useRegoleReport())
    expect(result.current.lettura).toBe('in_corso')
    await waitFor(() => expect(result.current.lettura).toBe('fallita'))
  })

  it('lettura fallita ma con la copia sul dispositivo: si usa la copia', async () => {
    localStorage.setItem('pushfit_regole_report_c1', JSON.stringify({ ...REGOLE_PREDEFINITE, aumentoMassimo: 10, spente: [] }))
    esito.lettura = { regole: { ...REGOLE_PREDEFINITE, spente: [] }, manca: false, errore: true }
    const { result } = renderHook(() => useRegoleReport())
    await new Promise(r => setTimeout(r, 0))
    expect(result.current.lettura).toBe('ok')
    expect(result.current.regole.aumentoMassimo).toBe(10)
  })

  it('lettura riuscita: «ok» con le regole del database', async () => {
    esito.lettura = { regole: { ...REGOLE_PREDEFINITE, aumentoMassimo: 20, spente: [] }, manca: false, errore: false }
    const { result } = renderHook(() => useRegoleReport())
    await waitFor(() => expect(result.current.lettura).toBe('ok'))
    expect(result.current.regole.aumentoMassimo).toBe(20)
  })
})
