import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HeaderHome } from '../HomeAtletaUI'

// La testata della Home atleta (02/12/2026): logo PUSHFIT, saluto sopra e nome
// sotto, campanella a destra. Niente data, niente settimana, niente frase.
describe('HeaderHome', () => {
  it('mostra logo, saluto e nome su due righe, senza data né frase', () => {
    render(<HeaderHome saluto="Buongiorno" nome="Sofia" azioni={<button aria-label="Notifiche" />} />)
    expect(screen.getByRole('img', { name: 'PUSHFIT' })).toBeInTheDocument()
    expect(screen.getByText('Buongiorno,')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Sofia' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Notifiche' })).toBeInTheDocument()
    expect(screen.queryByText(/Settimana \d+/)).toBeNull()
  })
})
