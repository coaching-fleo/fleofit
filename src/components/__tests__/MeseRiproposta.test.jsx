import { describe, it, expect, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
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
  // Il trascinamento è col puntatore (18/12/2026): jsdom non ha elementFromPoint,
  // lo si finge sul giorno di arrivo.
  const trascina = (carta, arrivo, tipo = 'mouse') => {
    const prima = document.elementFromPoint
    document.elementFromPoint = () => arrivo
    const ev = (t, x, y) => new PointerEvent(t, { bubbles: true, pointerType: tipo, button: 0, clientX: x, clientY: y })
    carta.dispatchEvent(ev('pointerdown', 10, 10))
    window.dispatchEvent(ev('pointermove', 60, 10))
    window.dispatchEvent(ev('pointermove', 200, 10))
    window.dispatchEvent(ev('pointerup', 200, 10))
    document.elementFromPoint = prima
  }

  it('desktop: trascinata su un altro giorno chiama onSposta con chiave e data', () => {
    const onSposta = vi.fn()
    const { container } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    const carta = screen.getByTestId('seduta-mese').parentElement
    act(() => trascina(carta, container.querySelector('[data-giorno="2026-12-24"]')))
    expect(onSposta).toHaveBeenCalledWith('2026-12-21|0', '2026-12-24')
  })

  it('desktop: un clic senza movimento non sposta niente', () => {
    const onSposta = vi.fn()
    render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    const carta = screen.getByTestId('seduta-mese').parentElement
    act(() => {
      carta.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 }))
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0, clientX: 11, clientY: 10 }))
    })
    expect(onSposta).not.toHaveBeenCalled()
  })

  it('desktop: una seduta che non si può spostare non si trascina', () => {
    const onSposta = vi.fn()
    const { container } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} desktop puoSpostare={() => false}
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    const carta = screen.getByTestId('seduta-mese').parentElement
    act(() => trascina(carta, container.querySelector('[data-giorno="2026-12-24"]')))
    expect(onSposta).not.toHaveBeenCalled()
  })

  it('programma dell\'atleta: una seduta bloccata dice perché', () => {
    const onBloccata = vi.fn()
    const bloccate = [{ ...voci[0], reale: true, fatto: true, fisso: true, perche: 'Già fatto: non si sposta' }]
    const { container } = render(<MeseRiproposta voci={bloccate} lunedi="2026-12-21" settimane={1} desktop puoSpostare={(v) => !v.perche}
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={vi.fn()} onBloccata={onBloccata} />)
    const carta = screen.getByTestId('seduta-mese').parentElement
    act(() => trascina(carta, container.querySelector('[data-giorno="2026-12-24"]')))
    expect(onBloccata).toHaveBeenCalledWith('Già fatto: non si sposta')
    expect(screen.getByText('Fatto')).toBeInTheDocument()
  })

  // Il dito: pressione lunga (350 ms), poi si porta la seduta sul giorno.
  const conIlDito = (carta, arrivo) => {
    vi.useFakeTimers()
    const prima = document.elementFromPoint
    document.elementFromPoint = () => arrivo
    const ev = (t, x, y) => new PointerEvent(t, { bubbles: true, pointerType: 'touch', button: 0, clientX: x, clientY: y })
    act(() => { carta.dispatchEvent(ev('pointerdown', 10, 300)) })
    act(() => { vi.advanceTimersByTime(400) })
    act(() => { window.dispatchEvent(ev('pointermove', 10, 320)); window.dispatchEvent(ev('pointerup', 10, 320)) })
    document.elementFromPoint = prima
    vi.useRealTimers()
  }

  it('telefono: si trascina solo con `trascinaTelefono`', () => {
    const onSposta = vi.fn()
    const { container, rerender } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1}
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    conIlDito(screen.getByTestId('seduta-mese').parentElement, container.querySelector('[data-giorno="2026-12-24"]'))
    expect(onSposta).not.toHaveBeenCalled()
    rerender(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} trascinaTelefono
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    conIlDito(screen.getByTestId('seduta-mese').parentElement, container.querySelector('[data-giorno="2026-12-24"]'))
    expect(onSposta).toHaveBeenCalledWith('2026-12-21|0', '2026-12-24')
  })

  it('telefono: muovere subito il dito è scorrere, non spostare', () => {
    const onSposta = vi.fn()
    const { container } = render(<MeseRiproposta voci={voci} lunedi="2026-12-21" settimane={1} trascinaTelefono
      onApri={vi.fn()} onMenu={vi.fn()} onAggiungi={vi.fn()} onSposta={onSposta} />)
    vi.useFakeTimers()
    const arrivo = container.querySelector('[data-giorno="2026-12-24"]')
    const prima = document.elementFromPoint
    document.elementFromPoint = () => arrivo
    const ev = (t, x, y) => new PointerEvent(t, { bubbles: true, pointerType: 'touch', button: 0, clientX: x, clientY: y })
    act(() => { screen.getByTestId('seduta-mese').parentElement.dispatchEvent(ev('pointerdown', 10, 300)) })
    act(() => { window.dispatchEvent(ev('pointermove', 10, 340)) })   // scorre subito
    act(() => { vi.advanceTimersByTime(400) })
    act(() => { window.dispatchEvent(ev('pointermove', 10, 360)); window.dispatchEvent(ev('pointerup', 10, 360)) })
    document.elementFromPoint = prima
    vi.useRealTimers()
    expect(onSposta).not.toHaveBeenCalled()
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
