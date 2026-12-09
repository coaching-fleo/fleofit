import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { AuthContext } from '../App'

// Perché questi test esistono: il blocco dell'IA decide cosa vede il coach, ma
// il vero cancello è il server. Qui si verifica che un admin non sia MAI
// bloccato, che la lettura sia una per utente e che `null` (in lettura) valga
// da abilitata.

const leggi = vi.hoisted(() => vi.fn())
vi.mock('../supabaseClient', () => ({
  supabase: { from: () => { const c = { select: () => c, eq: () => c, maybeSingle: () => leggi() }; return c } },
}))

const { useIaAbilitata, azzeraIaAbilitata } = await import('../useIaAbilitata')

const conto = (user, role) => ({ children }) => <AuthContext.Provider value={{ user, role }}>{children}</AuthContext.Provider>
beforeEach(() => { azzeraIaAbilitata(); leggi.mockReset() })

describe('useIaAbilitata', () => {
  it('un admin è abilitato senza leggere', () => {
    const { result } = renderHook(() => useIaAbilitata(), { wrapper: conto({ email: 'a@x.it' }, 'admin') })
    expect(result.current.abilitata).toBe(true)
    expect(leggi).not.toHaveBeenCalled()
  })
  it('un coach non abilitato: null mentre legge, poi false; una lettura sola', async () => {
    leggi.mockResolvedValue({ data: { abilitato_il: null }, error: null })
    const w = conto({ email: 'c@x.it' }, 'coach')
    const { result, rerender } = renderHook(() => useIaAbilitata(), { wrapper: w })
    expect(result.current.abilitata).toBeNull()
    await waitFor(() => expect(result.current.abilitata).toBe(false))
    renderHook(() => useIaAbilitata(), { wrapper: w })
    rerender()
    expect(leggi).toHaveBeenCalledTimes(1)
  })
  it('un coach abilitato: true', async () => {
    leggi.mockResolvedValue({ data: { abilitato_il: '2026-12-09' }, error: null })
    const { result } = renderHook(() => useIaAbilitata(), { wrapper: conto({ email: 'c@x.it' }, 'coach') })
    await waitFor(() => expect(result.current.abilitata).toBe(true))
  })
  it('un atleta non legge niente: null', () => {
    const { result } = renderHook(() => useIaAbilitata(), { wrapper: conto({ email: 'p@x.it' }, 'athlete') })
    expect(result.current.abilitata).toBeNull()
    expect(leggi).not.toHaveBeenCalled()
  })
})
