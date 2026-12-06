import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const browser = vi.hoisted(() => ({ open: vi.fn(() => Promise.resolve()) }))
vi.mock('@capacitor/browser', () => ({ Browser: browser }))

import { Blocco, Banner } from '../AvvisoAggiornamento'

const URL = 'https://apps.apple.com/app/id6769451686'
beforeEach(() => browser.open.mockClear())

describe('Blocco', () => {
  it('titolo e testo standard', () => {
    render(<Blocco messaggio="" url={URL} />)
    expect(screen.getByText('Aggiorna PUSHFIT')).toBeTruthy()
    expect(screen.getByText("Questa versione non è più supportata. Aggiorna l'app per continuare ad allenarti.")).toBeTruthy()
  })
  it('il messaggio del file sostituisce il testo', () => {
    render(<Blocco messaggio="Serve per il centro" url={URL} />)
    expect(screen.getByText('Serve per il centro')).toBeTruthy()
    expect(screen.queryByText(/non è più supportata/)).toBeNull()
  })
  it('nessun bottone che il tasto indietro di Android possa usare', () => {
    render(<Blocco messaggio="" url={URL} />)
    for (const name of ['Chiudi', 'Annulla', 'Indietro', 'No']) expect(screen.queryByRole('button', { name })).toBeNull()
  })
  it('senza url niente bottone, ma il testo resta', () => {
    render(<Blocco messaggio="" url={null} />)
    expect(screen.queryByRole('button', { name: 'Aggiorna' })).toBeNull()
    expect(screen.getByText('Aggiorna PUSHFIT')).toBeTruthy()
  })
  it('«Aggiorna» apre lo Store', () => {
    render(<Blocco messaggio="" url={URL} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aggiorna' }))
    expect(browser.open).toHaveBeenCalledWith({ url: URL })
  })
})

describe('Banner', () => {
  it('testo standard e la X chiama onChiudi', () => {
    const onChiudi = vi.fn()
    render(<Banner messaggio="" url={URL} onChiudi={onChiudi} />)
    expect(screen.getByText('È disponibile una nuova versione di PUSHFIT')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(onChiudi).toHaveBeenCalled()
  })
})
