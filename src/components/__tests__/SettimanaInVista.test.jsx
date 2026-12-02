import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { format } from 'date-fns'
import SettimanaInVista from '../SettimanaInVista'

// La scheda atleta del coach (02/12/2026) disegna le sue righe, con nota,
// sposta, elimina e segna fatto. La Home no: per lei non cambia niente.
const oggi = format(new Date(), 'yyyy-MM-dd')
const voci = (n) => Array.from({ length: n }, (_, i) => ({
  id: `v${i}`, data: oggi, titolo: `Workout ${i}`, categoria: 'Hyrox', onTocca: () => {},
}))

describe('SettimanaInVista', () => {
  it('senza rigaVoce disegna i bottoni di sempre', () => {
    render(<SettimanaInVista voci={voci(2)} />)
    expect(screen.getByRole('button', { name: /Workout 0/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Workout 1/ })).toBeInTheDocument()
  })

  it('con rigaVoce le righe le disegna chi chiama, ognuna col suo <li>', () => {
    const { container } = render(<SettimanaInVista voci={voci(2)} rigaVoce={v => <li key={v.id} data-testid="r">{v.titolo}</li>} />)
    expect(screen.getAllByTestId('r')).toHaveLength(2)
    // Niente <li> dentro un altro <li>: VoiceOver perderebbe l'elenco.
    expect(container.querySelector('li li')).toBeNull()
    expect(screen.queryByRole('button', { name: /Workout 0/ })).toBeNull()
  })

  it('con massimo Infinity le mostra tutte, senza «Tutti i …»', () => {
    render(<SettimanaInVista voci={voci(6)} massimo={Infinity} rigaVoce={v => <li key={v.id} data-testid="r">{v.titolo}</li>} />)
    expect(screen.getAllByTestId('r')).toHaveLength(6)
    expect(screen.queryByText(/Tutti i 6/)).toBeNull()
  })
})
