import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Linea from '../grafici/Linea'

// Il grafico dello storico di un esercizio. Il caso che conta è il dato che MANCA: una
// settimana senza dati disegnata come zero è una squadra ferma che non c'è.

describe('Linea', () => {
  it('un valore mancante interrompe la linea invece di scendere a zero', () => {
    const { container } = render(
      <Linea titolo="Aderenza" colore="#f1c517" punti={[
        { etichetta: 'a', valore: 50 }, { etichetta: 'b', valore: 60 },
        { etichetta: 'c', valore: null },
        { etichetta: 'd', valore: 70 }, { etichetta: 'e', valore: 80 },
      ]} />
    )
    expect(container.querySelectorAll('path[data-linea]')).toHaveLength(2)
    expect(container.querySelector('svg title').textContent).toBe('Aderenza')
  })

  it('senza nessun valore dice che non ci sono dati', () => {
    render(<Linea titolo="Aderenza" colore="#f1c517" punti={[{ etichetta: 'a', valore: null }]} />)
    expect(screen.getByText(/nessun dato/i)).toBeInTheDocument()
  })
})
