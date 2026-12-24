import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// Le regole del database lasciano l'atleta creare un libero ma non modificarne
// la riga: l'aggiornamento risponde bene e tocca ZERO righe. `ctrl.workouts`
// vuoto riproduce quel caso.
const ctrl = await vi.hoisted(async () => ({ workouts: [{ id: 'w1' }] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ workouts: ctrl.workouts }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
const mostraErrore = vi.hoisted(() => vi.fn())
vi.mock('../../lib/alert', async (vero) => ({ ...(await vero()), mostraErrore }))

const Modale = (await import('../ModaleAllenamentoLibero')).default

const modifica = {
  workout: { id: 'w1', title: 'Corsa facile', sections: { category: 'Custom', isAutonomous: true } },
  awId: 'aw1', data: '2026-12-20', note: '[RPE: 7/10]\nBene',
}

beforeEach(() => { ctrl.workouts = [{ id: 'w1' }]; finto.chiamate.length = 0; mostraErrore.mockClear() })

describe('ModaleAllenamentoLibero', () => {
  it('scorre il corpo, mentre la X e «Conferma» restano sempre in vista', () => {
    render(<Modale disciplina="Running" atletaId="a1" onSalvato={() => {}} onChiudi={() => {}} />)
    const corpo = document.querySelector('[data-corpo]')
    expect(corpo.className).toContain('overflow-y-auto')
    expect(screen.getByRole('dialog').className).toContain('max-h-full')
    fireEvent.click(screen.getByText('Aggiungi la durata'))
    expect(corpo.contains(screen.getAllByRole('spinbutton')[0])).toBe(true)
    expect(corpo.contains(screen.getByRole('button', { name: 'Conferma' }))).toBe(false)
    expect(corpo.contains(screen.getByRole('button', { name: 'Chiudi' }))).toBe(false)
  })

  it('titolo non cambiato dal database: lo dice', async () => {
    ctrl.workouts = []
    const onSalvato = vi.fn()
    render(<Modale modifica={modifica} atletaId="a1" onSalvato={onSalvato} onChiudi={() => {}} />)
    fireEvent.change(screen.getByDisplayValue('Corsa facile'), { target: { value: 'Corsa lunga' } })
    fireEvent.click(screen.getByRole('button', { name: 'Conferma' }))
    await waitFor(() => expect(onSalvato).toHaveBeenCalled())
    expect(mostraErrore).toHaveBeenCalledWith(expect.stringContaining('rimasti quelli di prima'))
  })

  it('titolo cambiato: nessun avviso, e l\'RPE resta nella nota', async () => {
    const onSalvato = vi.fn()
    render(<Modale modifica={modifica} atletaId="a1" onSalvato={onSalvato} onChiudi={() => {}} />)
    fireEvent.change(screen.getByDisplayValue('Corsa facile'), { target: { value: 'Corsa lunga' } })
    fireEvent.change(screen.getByDisplayValue('Bene'), { target: { value: 'Benissimo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Conferma' }))
    await waitFor(() => expect(onSalvato).toHaveBeenCalled())
    expect(mostraErrore).not.toHaveBeenCalled()
    expect(finto.chiamateA('athlete_workouts', 'update')[0].args[0].notes).toBe('[RPE: 7/10]\nBenissimo')
  })
})
