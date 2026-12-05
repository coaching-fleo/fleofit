import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

// 05/12/2026: sul desktop un workout NUOVO parte dalla domanda «Che tipo di
// allenamento è?», come sul telefono. Prima si partiva da Hyrox e si poteva
// chiedere all'IA un workout della categoria sbagliata, sprecando crediti.
// E le colonne sono invertite: impostazioni a sinistra, blocchi a destra.

vi.mock('../../supabaseClient', () => {
  const catena = {
    select: () => catena, eq: () => catena, order: () => catena, in: () => catena, is: () => catena,
    limit: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (r) => Promise.resolve({ data: [], error: null }).then(r),
  }
  return {
    supabase: {
      from: () => catena,
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
    },
  }
})

const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

const vera = window.matchMedia
beforeEach(() => {
  window.matchMedia = (q) => ({
    matches: true, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })
  document.documentElement.classList.add('desktop')
})
afterEach(() => {
  window.matchMedia = vera
  document.documentElement.classList.remove('desktop')
})

const monta = () => render(
  <AuthContext.Provider value={{ user: { id: 'u1', email: 'c@b.it', user_metadata: {} }, role: 'coach' }}>
    <MemoryRouter initialEntries={['/create']}><CreateWorkout /></MemoryRouter>
  </AuthContext.Provider>
)

describe('Crea workout sul desktop: prima la categoria', () => {
  it('un workout nuovo parte dalla domanda, senza IA né blocchi', async () => {
    monta()
    expect(await screen.findByRole('heading', { name: /Che tipo di\s*allenamento è\?/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Genera con IA/ })).toBeNull()
    expect(screen.queryByRole('complementary', { name: 'Impostazioni del workout' })).toBeNull()
  })

  it('scelta la categoria si entra nel builder, con le impostazioni A SINISTRA dei blocchi', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /Corsa/ }))
    const colonna = await screen.findByRole('complementary', { name: 'Impostazioni del workout' })
    expect(screen.getByRole('button', { name: 'Corsa', pressed: true })).toBeInTheDocument()
    const ia = screen.getByRole('button', { name: /Genera con IA/ })
    expect(colonna.compareDocumentPosition(ia) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
