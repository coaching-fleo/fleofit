import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Andamento from '../corsa/analisi/Andamento'

// «Sta migliorando?» non deve mai dare un verdetto su dati che non lo reggono.
const corsa = (i, passo, fc = 140) => ({
  id: `c${i}`, giorno: `2026-10-${String(i * 3 + 1).padStart(2, '0')}`, distanza_m: 10000, durata_s: passo * 10, fc_media: fc,
})
const soglie = { fcSoglia: 175, fcMax: 195 }
const monta = (corse, onApri = () => {}, s = soglie) => render(<Andamento corse={corse} soglie={s} onApri={onApri} />)

describe('Sta migliorando?', () => {
  it('passo che scende allo stesso battito: sì, e dice da quanto a quanto', () => {
    monta([330, 324, 318, 312, 306, 300].map((p, i) => corsa(i, p)))
    expect(screen.getByText('Sta migliorando')).toBeInTheDocument()
    expect(screen.getByText(/^Dall'inizio alla fine/).textContent).toMatch('va da 1,30 a 1,43.')
  })

  it('corse sparse senza una direzione: nessun verdetto', () => {
    monta([330, 300, 335, 296, 331, 299].map((p, i) => corsa(i, p)))
    expect(screen.getByText('Nessun cambiamento chiaro')).toBeInTheDocument()
    expect(screen.getByText(/troppo diverse fra loro/)).toBeInTheDocument()
  })

  it('senza battito: dice cosa serve, e il passo si può guardare lo stesso', async () => {
    monta([330, 324, 318, 312].map((p, i) => corsa(i, p, null)))
    expect(screen.getByText('Per saperlo servono almeno quattro corse facili da 3 km in su, registrate con il battito.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Passo' }))
    expect(screen.getByText('Più veloce di prima')).toBeInTheDocument()
  })

  it('il tocco su un punto apre quella corsa', async () => {
    const onApri = vi.fn()
    const corse = [330, 324, 318, 312].map((p, i) => corsa(i, p))
    monta(corse, onApri)
    await userEvent.click(screen.getByRole('button', { name: /^4 ott/ }))
    expect(onApri).toHaveBeenCalledWith(corse[1])
  })
})
