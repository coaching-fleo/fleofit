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
