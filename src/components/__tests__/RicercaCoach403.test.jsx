import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

// Perché questo test esiste: il 403 `ia_non_abilitata` del server arriva dentro
// una risposta fallita di `functions.invoke`; il turno della chat non deve
// mostrare il codice grezzo ma la frase fissa (registrazione aperta, spec §8).
vi.mock('../../supabaseClient', () => ({
  supabase: { functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: { context: { status: 403, json: async () => ({ error: 'ia_non_abilitata' }) } } })) } },
}))
vi.mock('../../lib/ricercaCoach', async (o) => ({ ...(await o()), caricaDatiRicerca: () => Promise.resolve({ atleti: [], assegnazioni: [], dal: '2026-01-01', al: '2026-12-31' }) }))

const RicercaCoach = (await import('../RicercaCoach')).default

describe('RicercaCoach · 403 del server', () => {
  it('mostra la frase fissa, non il codice', async () => {
    render(<MemoryRouter><RicercaCoach onChiudi={() => {}} /></MemoryRouter>)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Domanda' }), 'cosa c\'è oggi?')
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }))
    expect(await screen.findByText(/L'IA si attiva quando il tuo profilo è abilitato/)).toBeTruthy()
    expect(screen.queryByText('ia_non_abilitata')).toBeNull()
  })
})
