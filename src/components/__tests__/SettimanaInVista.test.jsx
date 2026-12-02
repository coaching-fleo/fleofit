import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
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

  // Home atleta (02/12/2026): oggi ha già la card grande, la striscia non la ripete.
  describe('senzaElencoOggi', () => {
    afterEach(() => vi.useRealTimers())
    const sedute = () => [
      { id: 'a', data: '2026-12-02', titolo: 'Ripetute 6×800', categoria: 'Running', onTocca: () => {} },
      { id: 'b', data: '2026-12-03', titolo: 'Scarico', categoria: 'Hyrox', onTocca: () => {} },
    ]
    const tab = (n) => screen.getAllByRole('tab').find(t => t.textContent.replace(/\D/g, '') === String(n))

    it('oggi non ripete le sedute, un altro giorno sì, e tornando su oggi sparisce', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-02T10:00:00'))
      render(<SettimanaInVista voci={sedute()} senzaElencoOggi />)
      expect(screen.queryByText('Ripetute 6×800')).toBeNull()
      expect(screen.queryByText('Niente in programma')).toBeNull()
      fireEvent.click(tab(3))
      expect(screen.getByText('Scarico')).toBeInTheDocument()
      fireEvent.click(tab(2))
      expect(screen.queryByText('Ripetute 6×800')).toBeNull()
    })

    it('senza il prop oggi mostra l\'elenco come prima', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-02T10:00:00'))
      render(<SettimanaInVista voci={sedute()} />)
      expect(screen.getByText('Ripetute 6×800')).toBeInTheDocument()
    })
  })
})
