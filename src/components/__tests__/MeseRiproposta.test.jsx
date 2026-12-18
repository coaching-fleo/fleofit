import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import MeseRiproposta from '../scheletri/MeseRiproposta'

// Nella griglia del desktop (sette colonne strette) il titolo di una seduta si
// tronca: il titolo intero sta nel `title` (il cursore sopra lo mostra), e il
// nome accessibile del bottone resta il titolo, non il tooltip.

const LUNGO = 'Ripetute in salita con recupero attivo e allunghi finali'
const voci = [{
  data: '2026-12-21', settimana: 0, giorno: 0, seduta: 0, nome: LUNGO, coachNotes: '',
  sections: { category: 'Running', intensity: '6', steps: [{ type: 'run', duration: '40 min', pace: 'Z2', intensity: '4' }] },
}]

describe('MeseRiproposta: titolo intero', () => {
  for (const desktop of [true, false]) {
    it(desktop ? 'griglia del desktop' : 'telefono', () => {
      render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop={desktop}
        onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} />)
      const seduta = screen.getByTestId('seduta-mese')
      expect(seduta).toHaveAttribute('title', LUNGO)
      expect(seduta).toHaveAccessibleName(expect.stringContaining(LUNGO))
    })
  }
})

// 18/12/2026: sul desktop le sedute si trascinano da un giorno all'altro; sul
// telefono le settimane stanno una sotto l'altra, niente scorrere di lato.
describe('MeseRiproposta: spostare e impaginare', () => {
  const finto = () => {
    const dati = {}
    return { types: [], setData(t, v) { dati[t] = v; this.types = [...this.types, t] }, getData: (t) => dati[t] ?? '', effectAllowed: '', dropEffect: '' }
  }

  it('desktop: trascinata su un altro giorno chiama onSposta con chiave e data', async () => {
    const { fireEvent } = await import('@testing-library/react')
    const onSposta = vi.fn()
    const { container } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    const carta = screen.getByTestId('seduta-mese').parentElement
    expect(carta).toHaveAttribute('draggable', 'true')
    const dataTransfer = finto()
    fireEvent.dragStart(carta, { dataTransfer })
    const giovedi = container.querySelector('[data-giorno="2026-12-24"]')
    fireEvent.dragOver(giovedi, { dataTransfer })
    fireEvent.drop(giovedi, { dataTransfer })
    expect(onSposta).toHaveBeenCalledWith('2026-12-21|0', '2026-12-24')
  })

  it('desktop: una seduta che non si può spostare non si trascina', () => {
    render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop puoSpostare={() => false}
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={vi.fn()} />)
    expect(screen.getByTestId('seduta-mese').parentElement).not.toHaveAttribute('draggable')
  })

  it('telefono: le settimane una sotto l\'altra, con «Sett. N», senza scorrere di lato', () => {
    const { container } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={3}
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} />)
    expect(screen.getAllByRole('region', { name: /^Settimana / })).toHaveLength(3)
    expect(screen.getByText('Sett. 2')).toBeInTheDocument()
    expect(container.querySelector('.overflow-x-auto')).toBeNull()
    expect(screen.getByText(/Totale:/)).toHaveTextContent('40')
  })
})
