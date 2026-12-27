import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import ProgrammaMese from '../ProgrammaMese'

// 21/12/2026: nella settimana del coach il tocco su una seduta apre prima
// l'anteprima del giorno; la seduta si apre da lì.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-21T12:00:00')) })
afterEach(() => vi.useRealTimers())

const assegnazioni = [{
  id: 'aw1', completed_date: '2026-12-22', status: 'pending', notes: null,
  workouts: { id: 'w1', title: 'Soglia', sections: { category: 'Running', steps: [{ type: 'run', duration: '40 min' }] } },
}]

function Dove() { const l = useLocation(); return <p data-testid="dove">{l.pathname}{l.search}</p> }

describe('ProgrammaMese: anteprima', () => {
  it('tocco su una seduta → anteprima, poi «Apri» porta alla seduta', () => {
    render(
      <MemoryRouter initialEntries={['/athletes/a1']}>
        <Routes>
          <Route path="/athletes/a1" element={<ProgrammaMese id="a1" nome="Sara" desktop incorporato settimane={1} assegnazioni={assegnazioni} onAggiungi={() => {}} />} />
          <Route path="*" element={<Dove />} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByTestId('seduta-mese'))
    const anteprima = screen.getByRole('dialog')
    expect(anteprima.textContent).toContain('Da fare')
    expect(anteprima.textContent).toContain('≈ 40 min · 1 fase')
    fireEvent.click(screen.getByLabelText('Apri Soglia'))
    expect(screen.getByTestId('dove').textContent).toContain('/workout/w1')
  })
})
