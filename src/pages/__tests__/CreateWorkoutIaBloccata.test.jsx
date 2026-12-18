import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Perché questo test esiste
// ────────────────────────────
// Registrazione aperta (spec §8): un coach non ancora abilitato vede la card
// «Genera con IA» col lucchetto, e il tocco apre il foglio che lo spiega.
// Se aprisse il foglio vero, la prima richiesta andrebbe al server per
// ricevere un 403 — e per chi arriva dal Play Store sarebbe il primo scontro.

const chiamate = vi.hoisted(() => [])
vi.mock('../../useIaAbilitata', async (o) => ({ ...(await o()), useIaAbilitata: () => ({ abilitata: false }) }))
vi.mock('../../supabaseClient', () => {
  const c = {
    select: () => c, eq: () => c, order: () => c,
    limit: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (ok, ko) => Promise.resolve({ data: [], error: null }).then(ok, ko),
  }
  return {
    supabase: {
      from: () => c,
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: (nome) => { chiamate.push(nome); return Promise.resolve({ data: null, error: null }) } },
    },
  }
})

const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

describe('CreateWorkout con l\'IA non abilitata', () => {
  it('«Genera con IA» ha il lucchetto, apre il foglio e non chiama ai-workout', async () => {
    render(
      <AuthContext.Provider value={{ user: { id: 'u1', email: 'c@x.it' }, role: 'coach' }}>
        <MemoryRouter initialEntries={['/create']}>
          <Routes><Route path="/create" element={<CreateWorkout />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    await userEvent.click(await screen.findByRole('button', { name: /Hyrox/ }))
    const card = (await screen.findByText('Genera con IA')).closest('button')
    expect(card.querySelector('[aria-label="IA non ancora attiva"]')).not.toBeNull()
    expect(card.textContent).toContain('Si attiva quando lo staff avrà verificato il tuo profilo')
    await userEvent.click(card)
    expect(await screen.findByText(/L'IA si attiva quando il tuo profilo è abilitato/)).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Genera con IA' })).toBeNull()
    expect(chiamate).not.toContain('ai-workout')
  })
})
