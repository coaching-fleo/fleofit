import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { AvvisoHost, USCITA_AVVISO } from '../AvvisoAnnulla'
import { mostraAvviso, DURATA_AVVISO } from '../../lib/avviso'

// L'avviso con «Annulla» (20/12/2026): al posto di «Sei sicuro?» sulle azioni
// che si possono disfare.

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('mostraAvviso', () => {
  it('«Annulla» disfa e non compie l azione rimandata', () => {
    render(<AvvisoHost />)
    const onAnnulla = vi.fn(), onScade = vi.fn()
    act(() => mostraAvviso({ testo: 'Seduta tolta', onAnnulla, onScade }))
    expect(screen.getByText('Seduta tolta')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(onAnnulla).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(DURATA_AVVISO + 100))
    expect(onScade).not.toHaveBeenCalled()
    expect(screen.queryByText('Seduta tolta')).toBeNull()
  })

  it('lasciato scadere compie l azione e se ne va', () => {
    render(<AvvisoHost />)
    const onScade = vi.fn()
    act(() => mostraAvviso({ testo: 'Fatto', onAnnulla: () => {}, onScade }))
    act(() => vi.advanceTimersByTime(DURATA_AVVISO + 100))
    expect(onScade).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(USCITA_AVVISO))
    expect(screen.queryByText('Fatto')).toBeNull()
  })

  it('app in secondo piano: l azione rimandata parte subito (iOS può chiuderla lì)', () => {
    render(<AvvisoHost />)
    const onScade = vi.fn()
    act(() => mostraAvviso({ testo: 'Assegnato', onAnnulla: () => {}, onScade }))
    const prima = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    try {
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    } finally {
      if (prima) Object.defineProperty(document, 'visibilityState', prima)
      else delete document.visibilityState
    }
    expect(onScade).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(USCITA_AVVISO + 10))
    expect(screen.queryByText('Assegnato')).toBeNull()
  })

  it('esce animata: resta per l uscita, poi sparisce; «Annulla» durante l uscita non fa niente', () => {
    render(<AvvisoHost />)
    const onAnnulla = vi.fn()
    act(() => mostraAvviso({ testo: 'Esce', onAnnulla }))
    expect(screen.getByRole('status')).toHaveClass('avviso-entra')
    act(() => vi.advanceTimersByTime(DURATA_AVVISO))
    expect(screen.getByRole('status')).toHaveClass('avviso-esce')
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(onAnnulla).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(USCITA_AVVISO + 10))
    expect(screen.queryByText('Esce')).toBeNull()
  })

  it('sopra la barra delle azioni, se la pagina ne ha una', () => {
    const barra = document.createElement('div')
    barra.setAttribute('data-barra-azioni', '')
    barra.getBoundingClientRect = () => ({ top: window.innerHeight - 160, height: 80 })
    document.body.appendChild(barra)
    try {
      render(<AvvisoHost />)
      act(() => mostraAvviso({ testo: 'Sopra' }))
      const fuori = screen.getByText('Sopra').closest('.fixed')
      expect(fuori.style.bottom).toBe('168px')
    } finally {
      barra.remove()
    }
  })

  it('un avviso nuovo compie subito quello di prima', () => {
    render(<AvvisoHost />)
    const primo = vi.fn()
    act(() => mostraAvviso({ testo: 'Uno', onAnnulla: () => {}, onScade: primo }))
    act(() => mostraAvviso({ testo: 'Due' }))
    expect(primo).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Due')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Annulla' })).toBeNull()
  })

  it('senza host l azione si compie subito', () => {
    const onScade = vi.fn()
    mostraAvviso({ testo: 'x', onScade })
    expect(onScade).toHaveBeenCalledTimes(1)
  })
})

describe('rimettiInLista', () => {
  it('rimette la voce al suo posto, e una volta sola', async () => {
    const { rimettiInLista } = await import('../../lib/avviso')
    const a = { id: 1 }, b = { id: 2 }, c = { id: 3 }
    expect(rimettiInLista([a, c], b, 1)).toEqual([a, b, c])
    expect(rimettiInLista([a, b, c], b, 1)).toEqual([a, b, c])
    expect(rimettiInLista([a], c, 9)).toEqual([a, c])
  })
})
