import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CalendarioCompletoAtleta from '../CalendarioCompletoAtleta'

// Oggi = mercoledì 9 dicembre 2026, a mezzogiorno.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-09T12:00:00')) })
afterEach(() => vi.useRealTimers())

const aw = (id, data, categoria, status = 'pending', titolo = `W ${id}`) => ({
  id, athlete_id: 'a1', completed_date: data, status,
  workouts: { id: `w${id}`, title: titolo, sections: { category: categoria } },
})

describe('CalendarioCompletoAtleta', () => {
  it('mostra il mese intero a sette colonne, con la sigla e lo stato di ogni allenamento', () => {
    render(<CalendarioCompletoAtleta assegnazioni={[
      aw(1, '2026-12-07', 'Hyrox', 'completed'),
      aw(2, '2026-12-08', 'Running'),        // passato e non fatto: saltato
      aw(3, '2026-12-10', 'Gym'),
    ]} onApri={() => {}} onProgramma={() => {}} />)
    expect(screen.getByText(/dicembre 2026/i)).toBeTruthy()
    expect(screen.getByText('oggi')).toBeTruthy()
    expect(screen.getByLabelText('W 1, fatto').textContent).toBe('✓')
    expect(screen.getByLabelText('W 2, saltato').textContent).toBe('✕')
    expect(screen.getByLabelText('W 3').textContent).toBe('GYM')
  })

  it('tocca una chip: prima l\'anteprima del giorno, poi da lì si apre il workout', () => {
    const onApri = vi.fn()
    render(<CalendarioCompletoAtleta assegnazioni={[
      aw(3, '2026-12-10', 'Gym', 'pending', 'Spinta'),
      { ...aw(5, '2026-12-10', 'Hyrox', 'completed', 'Wall balls'), notes: '[RPE: 8/10] Gambe dure' },
    ]} onApri={onApri} />)
    fireEvent.click(screen.getByLabelText('Spinta'))
    expect(onApri).not.toHaveBeenCalled()
    const anteprima = screen.getByRole('dialog')
    expect(anteprima.textContent).toContain('Da fare')
    expect(anteprima.textContent).toContain('Fatto · RPE 8')
    expect(anteprima.textContent).toContain('«Gambe dure»')
    fireEvent.click(screen.getByLabelText('Apri Wall balls'))
    expect(onApri).toHaveBeenCalledWith(expect.objectContaining({ id: 5, workoutId: 'w5' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('l\'anteprima si chiude con la X e, in un giorno futuro, aggiunge un altro allenamento', () => {
    const onProgramma = vi.fn()
    render(<CalendarioCompletoAtleta assegnazioni={[aw(3, '2026-12-10', 'Gym')]} onApri={() => {}} onProgramma={onProgramma} />)
    fireEvent.click(screen.getByLabelText('W 3'))
    fireEvent.click(screen.getByLabelText('Chiudi'))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByLabelText('W 3'))
    fireEvent.click(screen.getByText('Aggiungi un altro allenamento'))
    expect(onProgramma).toHaveBeenCalledWith({ data: '2026-12-10' })
  })

  it('tocca un «+»: programma quel giorno', () => {
    const onProgramma = vi.fn()
    render(<CalendarioCompletoAtleta assegnazioni={[aw(3, '2026-12-10', 'Gym')]} onApri={() => {}} onProgramma={onProgramma} />)
    fireEvent.click(screen.getByLabelText('Programma il 2026-12-11'))
    expect(onProgramma).toHaveBeenCalledWith(expect.objectContaining({ data: '2026-12-11' }))
    // Un giorno passato vuoto non si programma.
    expect(screen.queryByLabelText('Programma il 2026-12-08')).toBeNull()
  })

  it('dice quanti giorni restano da programmare nei prossimi 7', () => {
    render(<CalendarioCompletoAtleta assegnazioni={[aw(3, '2026-12-10', 'Gym'), aw(4, '2026-12-12', 'Hyrox')]} onApri={() => {}} />)
    expect(screen.getByText('5 giorni da programmare nei prossimi 7')).toBeTruthy()
  })

  it('cambia mese con le frecce e torna a oggi', () => {
    render(<CalendarioCompletoAtleta assegnazioni={[]} onApri={() => {}} />)
    fireEvent.click(screen.getByLabelText('Mese dopo'))
    expect(screen.getByText(/gennaio 2027/i)).toBeTruthy()
    fireEvent.click(screen.getByText('Oggi'))
    expect(screen.getByText(/dicembre 2026/i)).toBeTruthy()
  })

  it('dopo uno «Sposta» salta al mese dove è finito l\'allenamento', () => {
    const { rerender } = render(<CalendarioCompletoAtleta assegnazioni={[]} onApri={() => {}} />)
    rerender(<CalendarioCompletoAtleta assegnazioni={[]} onApri={() => {}} giornoDaMostrare="2027-02-03" />)
    expect(screen.getByText(/febbraio 2027/i)).toBeTruthy()
  })
})
