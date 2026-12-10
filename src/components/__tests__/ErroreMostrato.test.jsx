import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

// Statistiche d'uso (spec §5.3): `errore_mostrato` per ogni CustomAlert di tipo
// error — anche da `mostraErrore` — e 🔒 MAI il messaggio né il titolo.

vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('../../lib/aptica', () => ({ vibraErrore: vi.fn(), vibraSuccesso: vi.fn() }))
const { traccia } = await import('../../lib/avvioStatistiche')
const { CustomAlert, AlertHost } = await import('../CustomModals')
const { mostraErrore, mostraSuccesso } = await import('../../lib/alert')

beforeEach(() => traccia.mockClear())

describe('errore_mostrato', () => {
  it('un CustomAlert di errore: errore_mostrato, senza proprietà', () => {
    render(<CustomAlert info={{ title: 'Errore', message: 'mario.rossi@x.it non trovato', type: 'error' }} onClose={() => {}} />)
    expect(traccia.mock.calls).toEqual([['errore_mostrato']])
  })

  it('un alert di successo: niente', () => {
    render(<CustomAlert info={{ title: 'Fatto', message: 'ok', type: 'success' }} onClose={() => {}} />)
    expect(traccia).not.toHaveBeenCalled()
  })

  it('mostraErrore passa dall\'host: errore_mostrato; mostraSuccesso no', () => {
    render(<AlertHost />)
    act(() => mostraSuccesso('salvato'))
    act(() => mostraErrore('Impossibile salvare: Marco'))
    expect(traccia.mock.calls).toEqual([['errore_mostrato']])
  })
})
