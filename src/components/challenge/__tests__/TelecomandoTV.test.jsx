import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Perché questo test esiste
// ──────────────────────────
// Il telecomando di dopo la challenge (classifica e scheda): rimette sulla TV
// il tempo grosso o la classifica, e uscendo NON chiude la TV — era proprio
// quello che riportava la TV alla locandina (committente, 15/12/2026).

const canale = vi.hoisted(() => ({ send: vi.fn(() => Promise.resolve()), subscribe: vi.fn() }))
const sb = vi.hoisted(() => ({
  supabase: { channel: vi.fn(() => canale), removeChannel: vi.fn() },
}))
vi.mock('../../../supabaseClient', () => sb)
const db = vi.hoisted(() => ({ leggiClassifica: vi.fn() }))
vi.mock('../../../lib/challengeDb', () => db)

const TelecomandoTV = (await import('../TelecomandoTV')).default
const { ricordaFineTV, dimenticaFineTV, telecomandoFine } = await import('../../../lib/fineChallengeTV')
const { ricordaTV, dimenticaTV } = await import('../../../lib/codiceTV')

const FINE = { fase: 'fine', tempoMs: 183_500, sesso: 'uomo', posizione: 2, nome: 'Marco Rossi' }
const RIGHE = [
  { posizione: 1, chiave: 'a', nome: 'Ospite Uno', tempo_ms: 170_000, ospite: true, mio: false },
  { posizione: 2, chiave: 'b', nome: 'Marco Rossi', tempo_ms: 183_500, ospite: false, mio: true },
]
const mandati = () => canale.send.mock.calls.map(([m]) => m)

beforeEach(() => {
  vi.clearAllMocks()
  dimenticaFineTV(); dimenticaTV()
  canale.subscribe.mockImplementation((cb) => { cb('SUBSCRIBED'); return canale })
  db.leggiClassifica.mockResolvedValue({ disponibile: true, righe: RIGHE })
})

describe('il telecomando della challenge finita', () => {
  it('non c è senza una fine o senza la TV collegata a quella prova', () => {
    ricordaFineTV({ schedaId: 'w1', sesso: 'uomo', fine: FINE, chiave: 'b' })
    const { container, rerender } = render(<TelecomandoTV />)
    expect(container).toBeEmptyDOMElement()
    ricordaTV('w1', '1234')
    rerender(<TelecomandoTV schedaId="w2" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('Globale manda la classifica, Tempo rimanda la fine; uscendo la TV non si chiude', async () => {
    ricordaFineTV({ schedaId: 'w1', sesso: 'uomo', fine: FINE, chiave: 'b' })
    ricordaTV('w1', '1234')
    const { unmount } = render(<TelecomandoTV schedaId="w1" />)
    expect(sb.supabase.channel).toHaveBeenCalledWith('tv_1234', expect.anything())
    expect(screen.getByRole('button', { name: 'Tempo' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Globale' }))
    await waitFor(() => expect(mandati().at(-1)).toMatchObject({
      event: 'timer_state', payload: { challenge: { fase: 'classifica', variante: 'globale', evidenzia: 'b' } },
    }))
    expect(mandati().at(-1).payload.challenge.righe).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Globale' })).toHaveAttribute('aria-pressed', 'true')
    expect(telecomandoFine().sullaTV).toBe('globale')

    await userEvent.click(screen.getByRole('button', { name: 'Solo ospiti' }))
    await waitFor(() => expect(mandati().at(-1).payload.challenge).toMatchObject({ variante: 'ospiti', righe: [{ posizione: 1, chiave: 'a' }] }))

    await userEvent.click(screen.getByRole('button', { name: 'Tempo' }))
    expect(mandati().at(-1)).toMatchObject({ event: 'timer_state', payload: { challenge: FINE } })

    unmount()
    expect(mandati().some(m => m.event === 'timer_close')).toBe(false)
    expect(sb.supabase.removeChannel).toHaveBeenCalled()
  })

  it('la classifica che non risponde lascia la TV com è e lo dice', async () => {
    db.leggiClassifica.mockRejectedValue(new Error('rete'))
    ricordaFineTV({ schedaId: 'w1', sesso: 'uomo', fine: FINE })
    ricordaTV('w1', '1234')
    render(<TelecomandoTV />)
    await userEvent.click(screen.getByRole('button', { name: 'Globale' }))
    expect(await screen.findByText(/Non riesco a leggere la classifica/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tempo' })).toHaveAttribute('aria-pressed', 'true')
    expect(mandati()).toHaveLength(0)
  })
})
