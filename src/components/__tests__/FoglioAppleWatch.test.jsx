import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import FoglioAppleWatch from '../FoglioAppleWatch'
import { TESTO_CONSENSO_APPLE } from '../../lib/appleWatch'

describe('FoglioAppleWatch', () => {
  it('spento: mostra il consenso e «Continua», il tocco chiama onAccendi', () => {
    const accendi = vi.fn()
    render(<FoglioAppleWatch acceso={false} onAccendi={accendi} onChiudi={() => {}} />)
    // Niente muro di testo: tre voci brevi, con tutto ciò che il consenso dice.
    expect(screen.queryByText(TESTO_CONSENSO_APPLE)).toBeNull()
    expect(screen.getByText('I tuoi allenamenti')).toBeTruthy()
    expect(screen.getByText('Il tuo recupero')).toBeTruthy()
    expect(screen.getByText('I tuoi dati')).toBeTruthy()
    expect(screen.getByText(/senza la posizione/)).toBeTruthy()
    expect(screen.getByText(/sonno e HRV/)).toBeTruthy()
    expect(screen.getByText(/Puoi scollegare quando vuoi/)).toBeTruthy()
    expect(screen.queryByText('Scollega')).toBeNull()
    // 5.1.1(iv): «Continua», mai «Collega».
    expect(screen.queryByRole('button', { name: /Collega/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Continua' }))
    expect(accendi).toHaveBeenCalledTimes(1)
  })

  it('acceso: «Collegato dal …» e «Scollega» chiama onSpegni', () => {
    const spegni = vi.fn()
    render(<FoglioAppleWatch acceso attivatoAt="2026-12-03T10:00:00.000Z" onSpegni={spegni} onChiudi={() => {}} />)
    expect(screen.getByText(/^Collegato dal /)).toBeTruthy()
    expect(screen.queryByText('Continua')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Scollega' }))
    expect(spegni).toHaveBeenCalledTimes(1)
  })

  it('acceso: ha una X con aria-label «Chiudi»', () => {
    render(<FoglioAppleWatch acceso onChiudi={() => {}} />)
    expect(screen.getByRole('button', { name: 'Chiudi' })).toBeTruthy()
  })

  it('spento: non si chiude — niente X, niente maniglia, il velo non chiude (App Store 5.1.1(iv))', () => {
    vi.useFakeTimers()
    try {
      const chiudi = vi.fn()
      const { baseElement } = render(<FoglioAppleWatch acceso={false} onChiudi={chiudi} />)
      expect(screen.queryByRole('button', { name: 'Chiudi' })).toBeNull()
      expect(screen.queryByRole('button', { name: /Trascina/ })).toBeNull()
      fireEvent.click(baseElement.querySelector('[aria-hidden="true"].absolute.inset-0'))
      fireEvent.keyDown(window, { key: 'Escape' })
      vi.advanceTimersByTime(1000) // la chiusura avvisa a fine uscita
      expect(chiudi).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})
