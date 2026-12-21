import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import DurataSeduta from '../DurataSeduta'
import { ALTEZZA_RIGA } from '../../lib/ruotaInfinita'

// jsdom non scorre: scrollTop e scrollTo diventano numeri veri.
const tops = new WeakMap()
const originale = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
beforeAll(() => {
  Object.defineProperty(Element.prototype, 'scrollTop', {
    configurable: true,
    get() { return tops.get(this) ?? 0 },
    set(v) { tops.set(this, v) },
  })
  Element.prototype.scrollTo = function ({ top }) { this.scrollTop = top; this.dispatchEvent(new Event('scroll')) }
})
afterAll(() => {
  if (originale) Object.defineProperty(Element.prototype, 'scrollTop', originale)
})

// La ruota si posa al primo fotogramma: un dito arriva dopo.
const fotogramma = () => act(() => new Promise(r => requestAnimationFrame(() => r())))

describe('DurataSeduta', () => {
  it('chiusa e senza valore non dice nessuna durata', () => {
    render(<DurataSeduta valore={null} onCambia={() => {}} />)
    expect(screen.getByText('Aggiungi la durata')).toBeTruthy()
    expect(screen.queryByRole('spinbutton')).toBe(null)
  })

  it('girando le ruote scrive ore e minuti, anche mosse insieme', async () => {
    const onCambia = vi.fn()
    render(<DurataSeduta valore={null} onCambia={onCambia} />)
    fireEvent.click(screen.getByText('Aggiungi la durata'))
    const [ore, minuti] = screen.getAllByRole('spinbutton')
    await fotogramma()
    ore.scrollTop += ALTEZZA_RIGA
    minuti.scrollTop += 10 * ALTEZZA_RIGA
    fireEvent.scroll(ore)
    fireEvent.scroll(minuti)
    expect(onCambia).toHaveBeenLastCalledWith(70)
  })

  it('i minuti girano all\'infinito: indietro dallo 0 si arriva al 59', async () => {
    const onCambia = vi.fn()
    render(<DurataSeduta valore={null} onCambia={onCambia} />)
    fireEvent.click(screen.getByText('Aggiungi la durata'))
    const minuti = screen.getAllByRole('spinbutton')[1]
    await fotogramma()
    minuti.scrollTop -= ALTEZZA_RIGA
    fireEvent.scroll(minuti)
    expect(onCambia).toHaveBeenLastCalledWith(59)
  })

  it('«Togli» cancella la durata', () => {
    const onCambia = vi.fn()
    render(<DurataSeduta valore={45} onCambia={onCambia} />)
    expect(screen.getByText('45 min')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Togli la durata'))
    expect(onCambia).toHaveBeenLastCalledWith(null)
  })
})
