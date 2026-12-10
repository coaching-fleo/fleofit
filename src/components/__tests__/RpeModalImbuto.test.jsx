import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Statistiche d'uso, imbuto `completamento` (spec §5.2) dentro RpeModal:
// aperto → rpe_scelto → salvato · oppure chiuso. Il genitore smonta il foglio
// quando il salvataggio è riuscito. 🔒 Mai il valore dell'RPE.

vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
const { traccia } = await import('../../lib/avvioStatistiche')
const { default: RpeModal } = await import('../RpeModal')

const base = {
  score: '5', onScoreChange: () => {}, notes: '', onNotesChange: () => {},
  onSave: () => {}, onCancel: () => {}, saving: false,
}
const passi = () => traccia.mock.calls.filter(([n]) => n === 'completamento').map(([, p]) => p)

let adesso = 0
beforeEach(() => {
  traccia.mockClear()
  adesso = 1_000_000
  vi.spyOn(Date, 'now').mockImplementation(() => adesso)
})
afterEach(() => vi.restoreAllMocks())

describe('RpeModal e l\'imbuto completamento', () => {
  it('aperto, rpe scelto, «Fatto!» e foglio smontato: salvato, senza il valore', () => {
    const { container, unmount } = render(<RpeModal {...base} />)
    const barra = container.querySelector('.touch-none')
    fireEvent.mouseDown(barra, { clientX: 10 })
    fireEvent.mouseDown(barra, { clientX: 20 })
    adesso += 5000
    fireEvent.click(screen.getByRole('button', { name: /Fatto/ }))
    unmount()
    expect(passi()).toEqual([{ passo: 'aperto' }, { passo: 'rpe_scelto' }, { passo: 'salvato' }])
    expect(traccia.mock.calls.some(([n]) => n === 'foglio_chiuso_subito')).toBe(false)
  })

  it('«Annulla»: chiuso, una volta sola', () => {
    const { unmount } = render(<RpeModal {...base} />)
    adesso += 5000
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    unmount()
    expect(passi()).toEqual([{ passo: 'aperto' }, { passo: 'chiuso' }])
  })

  it('«Fatto!» non riuscito, poi «Annulla»: chiuso, non salvato', () => {
    const { unmount } = render(<RpeModal {...base} />)
    adesso += 5000
    fireEvent.click(screen.getByRole('button', { name: /Fatto/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    unmount()
    expect(passi().at(-1)).toEqual({ passo: 'chiuso' })
    expect(passi().some(p => p.passo === 'salvato')).toBe(false)
  })

  it('🔴 «Fatto!» con salvataggio FALLITO, poi foglio smontato: chiuso, non salvato', () => {
    const { rerender, unmount } = render(<RpeModal {...base} />)
    adesso += 5000
    fireEvent.click(screen.getByRole('button', { name: /Fatto/ }))
    rerender(<RpeModal {...base} saving />)        // il genitore salva…
    rerender(<RpeModal {...base} saving={false} />) // …non riesce: il foglio resta aperto
    unmount()                                       // e l'atleta se ne va (cambio pagina, background)
    expect(passi().at(-1)).toEqual({ passo: 'chiuso' })
    expect(passi().some(p => p.passo === 'salvato')).toBe(false)
  })

  it('«Fatto!» riuscito: il genitore smonta il foglio mentre salva, ed è salvato', () => {
    const { rerender, unmount } = render(<RpeModal {...base} />)
    adesso += 5000
    fireEvent.click(screen.getByRole('button', { name: /Fatto/ }))
    rerender(<RpeModal {...base} saving />)
    unmount() // `saving` a falso e foglio chiuso nello stesso giro di React
    expect(passi().at(-1)).toEqual({ passo: 'salvato' })
  })

  it('«Fatto!» entro 2 s e foglio smontato: salvato, e non è un foglio chiuso subito', () => {
    const { unmount } = render(<RpeModal {...base} />)
    adesso += 600
    fireEvent.click(screen.getByRole('button', { name: /Fatto/ }))
    unmount()
    expect(passi().at(-1)).toEqual({ passo: 'salvato' })
    expect(traccia.mock.calls.some(([n]) => n === 'foglio_chiuso_subito')).toBe(false)
  })

  it('«Annulla» entro 2 s: foglio_chiuso_subito rpe', () => {
    const { unmount } = render(<RpeModal {...base} />)
    adesso += 800
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    unmount()
    expect(traccia).toHaveBeenCalledWith('foglio_chiuso_subito', { foglio: 'rpe' })
  })
})
