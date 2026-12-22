import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { SceltaPeriodo } from '../ReportUI'

const PERIODI = ['settimana', 4, 8, 12, 26]
const monta = (props = {}) => {
  const onCambia = vi.fn()
  const onIntervallo = vi.fn()
  render(<SceltaPeriodo periodo={8} periodi={PERIODI} onCambia={onCambia} onIntervallo={onIntervallo} {...props} />)
  return { onCambia, onIntervallo }
}
const nomi = () => within(screen.getByRole('group', { name: 'Periodo' })).getAllByRole('button').map(b => b.textContent)
// Il calendario è pigro: il primo si aspetta. Poi si tocca il giorno del mese aperto.
const scegli = async (campo, giorno, mesi = 0) => {
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${campo}`) }, { timeout: 5000 }))
  for (let i = 0; i < Math.abs(mesi); i++) {
    fireEvent.click(screen.getByRole('button', { name: mesi < 0 ? 'Mese precedente' : 'Mese successivo' }))
  }
  fireEvent.click(screen.getByRole('button', { name: String(giorno) }))
}
// Il bottone resta corto; le date le dice a chi ascolta (a schermo le scrive la testata).
const libero = () => screen.getByRole('button', { name: /^Dal… al…/ })
const mostra = () => screen.getByRole('button', { name: 'Mostra il periodo' })

describe('SceltaPeriodo', () => {
  // Solo la data è finta: gli orologi restano veri, per il calendario pigro.
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 9) }) })
  afterEach(() => { vi.useRealTimers() })

  it('senza onIntervallo resta com\'era', () => {
    monta({ onIntervallo: undefined, intervallo: { da: '2026-09-01', a: '2026-10-15' } })
    expect(nomi()).toEqual(['Settimana', '4', '8', '12', '26 sett'])
    expect(screen.getByRole('button', { name: 'Ultime 8 settimane' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('«Dal… al…» è l\'ultima voce: due date e Mostra', async () => {
    const { onIntervallo } = monta()
    expect(nomi().at(-1)).toBe('Dal… al…')
    fireEvent.click(screen.getByRole('button', { name: 'Dal… al…' }))
    expect(mostra()).toBeDisabled()
    await scegli('Dal giorno', 3, -1)
    expect(mostra()).toBeDisabled()
    await scegli('Al giorno', 20)
    fireEvent.click(mostra())
    expect(onIntervallo.mock.calls).toEqual([[{ da: '2026-11-03', a: '2026-11-20' }]])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('le date scelte al contrario si scambiano', async () => {
    const { onIntervallo } = monta()
    fireEvent.click(screen.getByRole('button', { name: 'Dal… al…' }))
    await scegli('Dal giorno', 20)
    await scegli('Al giorno', 3)
    fireEvent.click(mostra())
    expect(onIntervallo).toHaveBeenCalledWith({ da: '2026-12-03', a: '2026-12-20' })
  })

  it('il bottone di ogni data dice, a chi ascolta, il giorno scelto', async () => {
    monta()
    fireEvent.click(screen.getByRole('button', { name: 'Dal… al…' }))
    expect(await screen.findByRole('button', { name: 'Dal giorno' }, { timeout: 5000 })).toBeInTheDocument()
    await scegli('Dal giorno', 3)
    expect(screen.getByRole('button', { name: 'Dal giorno: 3 dicembre 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Al giorno' })).toBeInTheDocument()
  })

  it('un giorno futuro diventa oggi, e lo dice', async () => {
    const { onIntervallo } = monta()
    fireEvent.click(screen.getByRole('button', { name: 'Dal… al…' }))
    await scegli('Dal giorno', 1)
    await scegli('Al giorno', 15, 1)
    expect(screen.getByRole('status')).toHaveTextContent('Il periodo arriva al massimo a oggi')
    fireEvent.click(mostra())
    expect(onIntervallo).toHaveBeenCalledWith({ da: '2026-12-01', a: '2026-12-22' })
  })

  it('oltre 52 settimane dice da quando parte, e manda quella data', async () => {
    const { onIntervallo } = monta({ intervallo: { da: '2025-12-02', a: '2026-11-30' } })
    fireEvent.click(libero())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await scegli('Dal giorno', 1)
    expect(screen.getByRole('status')).toHaveTextContent('Puoi vedere al massimo 52 settimane: il report parte dal 2 dicembre 2025.')
    fireEvent.click(mostra())
    expect(onIntervallo).toHaveBeenCalledWith({ da: '2025-12-02', a: '2026-11-30' })
  })

  it('due tocchi di fila su Mostra contano uno', () => {
    const { onIntervallo } = monta({ intervallo: { da: '2026-09-01', a: '2026-10-15' } })
    fireEvent.click(libero())
    const bottone = mostra()
    fireEvent.click(bottone)
    fireEvent.click(bottone)
    expect(onIntervallo).toHaveBeenCalledTimes(1)
  })

  it('con le date scelte dice quali, e nessun altro periodo è acceso', () => {
    const { onCambia } = monta({ intervallo: { da: '2026-09-01', a: '2026-10-15' } })
    expect(nomi().at(-1)).toBe('Dal… al…')
    expect(libero()).toHaveAccessibleName('Dal… al…: 1 set – 15 ott')
    expect(screen.getAllByRole('button', { pressed: true }).map(b => b.textContent)).toEqual(['Dal… al…'])
    // Il periodo di prima non è più quello mostrato: si può toccare per tornarci.
    fireEvent.click(screen.getByRole('button', { name: 'Ultime 8 settimane' }))
    expect(onCambia).toHaveBeenCalledWith(8)
  })

  it('l\'anno si scrive quando non è quello in corso', () => {
    monta({ intervallo: { da: '2025-11-20', a: '2026-01-10' } })
    expect(libero()).toHaveAccessibleName('Dal… al…: 20 nov 2025 – 10 gen 2026')
  })

  it('l\'anno passato, uguale per tutte e due, si scrive una volta', () => {
    monta({ intervallo: { da: '2025-09-01', a: '2025-10-15' } })
    expect(libero()).toHaveAccessibleName('Dal… al…: 1 set – 15 ott 2025')
  })

  it('la X chiude senza cambiare niente', async () => {
    const { onIntervallo } = monta({ intervallo: { da: '2026-09-01', a: '2026-10-15' } })
    fireEvent.click(libero())
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onIntervallo).not.toHaveBeenCalled()
  })
})
