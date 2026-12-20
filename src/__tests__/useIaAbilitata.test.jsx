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

// L'avviso all'avvio (18/12/2026): solo al coach non abilitato, una volta per
// utente su questo dispositivo. Mai all'admin, mai al coach abilitato.
describe('AvvisoIaNonAbilitata', async () => {
  const { render, screen, fireEvent } = await import('@testing-library/react')
  const { AvvisoIaNonAbilitata, chiaveAvvisoIa } = await import('../useIaAbilitata')
  const monta = (user, role) => render(<AuthContext.Provider value={{ user, role }}><AvvisoIaNonAbilitata /></AuthContext.Provider>)
  beforeEach(() => { localStorage.clear() })

  it('coach non abilitato: compare, e chiuso non torna', async () => {
    leggi.mockResolvedValue({ data: { abilitato_il: null }, error: null })
    const u = { id: 'u1', email: 'c@x.it' }
    const { unmount } = monta(u, 'coach')
    expect(await screen.findByText('IA non ancora attiva')).toBeTruthy()
    expect(screen.getByText(/dopo che lo staff ha verificato il tuo profilo da coach/)).toBeTruthy()
    fireEvent.click(screen.getByText('Ho capito'))
    await waitFor(() => expect(localStorage.getItem(chiaveAvvisoIa('u1'))).toBe('1'))
    unmount()
    monta(u, 'coach')
    await waitFor(() => expect(leggi).toHaveBeenCalled())
    expect(screen.queryByText('IA non ancora attiva')).toBeNull()
  })
  it('coach abilitato: niente avviso, niente segno', async () => {
    leggi.mockResolvedValue({ data: { abilitato_il: '2026-12-09' }, error: null })
    monta({ id: 'u2', email: 'd@x.it' }, 'coach')
    await waitFor(() => expect(leggi).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('IA non ancora attiva')).toBeNull()
    expect(localStorage.getItem(chiaveAvvisoIa('u2'))).toBeNull()
  })
  it('con la guida del coach aperta non compare (né si segna): compare quando la guida finisce', async () => {
    const { act } = await import('@testing-library/react')
    const { segnaTutorialInCorso } = await import('../lib/tutorialEventi')
    leggi.mockResolvedValue({ data: { abilitato_il: null }, error: null })
    const u = { id: 'u4', email: 'e@x.it' }
    act(() => { segnaTutorialInCorso(true) })
    try {
      monta(u, 'coach')
      await waitFor(() => expect(leggi).toHaveBeenCalled())
      await new Promise(r => setTimeout(r, 0))
      expect(screen.queryByText('IA non ancora attiva')).toBeNull()
      expect(localStorage.getItem(chiaveAvvisoIa('u4'))).toBeNull()
    } finally {
      act(() => { segnaTutorialInCorso(false) })
    }
    expect(await screen.findByText('IA non ancora attiva')).toBeTruthy()
  })
  it('ascolta lo stesso evento che manda il tutorial', async () => {
    const { EVENTO_GUIDA } = await import('../useIaAbilitata')
    const { EVENTO_IN_CORSO } = await import('../lib/tutorialEventi')
    expect(EVENTO_GUIDA).toBe(EVENTO_IN_CORSO)
  })
  it('admin: niente avviso', () => {
    monta({ id: 'u3', email: 'a@x.it' }, 'admin')
    expect(screen.queryByText('IA non ancora attiva')).toBeNull()
  })
})
