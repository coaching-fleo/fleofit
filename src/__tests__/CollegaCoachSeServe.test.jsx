import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Il foglio del coach in attesa si apre da solo (atleta, interruttore acceso) e,
// chiuso, svuota il codice tenuto — tranne se il codice non è stato giudicato.

const ctrl = vi.hoisted(() => ({ lettura: null }))
vi.mock('../supabaseClient', () => ({ supabase: {} }))
vi.mock('../lib/iscrizione', () => ({
  leggiCodiceCoach: vi.fn(async () => ctrl.lettura),
  collegaCoach: vi.fn(),
}))

const { AuthContext, CollegaCoachSeServe } = await import('../App')

const monta = ({ role = 'athlete', codice = 'ABCD2345' } = {}) => {
  const svuota = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 'u1' }, role, codiceCoachInAttesa: codice, svuotaCodiceCoach: svuota }}>
      <CollegaCoachSeServe role={role} />
    </AuthContext.Provider>,
  )
  return svuota
}

beforeEach(() => {
  globalThis.funzioniSpente = undefined
  ctrl.lettura = { stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] }
})

describe('CollegaCoachSeServe', () => {
  it('atleta con un codice in attesa: il foglio si apre; «Annulla» svuota il codice', async () => {
    const svuota = monta()
    expect(await screen.findByText(/Vuoi farti seguire da/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(svuota).toHaveBeenCalledTimes(1))
  })

  it('rete giù: «Annulla» NON svuota il codice', async () => {
    ctrl.lettura = { stato: 'errore' }
    const svuota = monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(svuota).not.toHaveBeenCalled()
  })

  it('interruttore spento, coach o nessun codice: niente foglio', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    monta()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('un coach non vede il foglio', async () => {
    monta({ role: 'coach' })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
