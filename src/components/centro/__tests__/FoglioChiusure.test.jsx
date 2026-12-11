import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// L'elenco delle chiusure e le chiusure in anticipo (12/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ leggi: null, riapri: null, chiudi: null }))
vi.mock('../../../lib/centroDb', () => ({
  leggiChiusure: (...a) => db.leggi(...a),
  riapriGiorno: (...a) => db.riapri(...a),
  chiudiGiorno: (...a) => db.chiudi(...a),
  avvisaAnnullate: vi.fn(async () => {}),
}))
// Il calendario vero non serve qui: un campo di testo che dà la data.
vi.mock('../../CustomDatePicker', () => ({
  default: ({ date, onChange, ariaLabel }) => (
    <input aria-label={ariaLabel} value={date} onChange={e => onChange(e.target.value)} />
  ),
}))
const FoglioChiusure = (await import('../FoglioChiusure')).default

const classi = [{ id: 'k1', nome: 'WOD', attiva: true, singola: false }]
let righe

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  righe = [
    { id: 'a', data: '2026-12-24', classe_id: null, nota: 'Natale' },
    { id: 'b', data: '2027-02-02', classe_id: 'k1', nota: null },
  ]
  db.leggi = vi.fn(async () => ({ disponibile: true, chiusure: [...righe] }))
  db.riapri = vi.fn(async () => {})
  db.chiudi = vi.fn(async () => [])
})
afterEach(() => vi.useRealTimers())

const monta = () => render(<FoglioChiusure centroId="c1" classi={classi} onCambiato={vi.fn()} onChiudi={vi.fn()} />)

describe('FoglioChiusure', () => {
  it('elenca le chiusure da oggi, nell\'ordine delle date, con i testi', async () => {
    monta()
    const r = await screen.findAllByTestId('riga-chiusura')
    expect(r).toHaveLength(2)
    expect(r[0]).toHaveTextContent('gio 24 dic · Tutto il box · Natale')
    expect(r[1]).toHaveTextContent('mar 2 feb · WOD')
    expect(db.leggi).toHaveBeenCalledWith('c1', '2026-12-10')
  })

  it('«Riapri» toglie la chiusura e rilegge l\'elenco', async () => {
    monta()
    const r = await screen.findAllByTestId('riga-chiusura')
    righe = righe.slice(1)
    await userEvent.click(within(r[0]).getByRole('button', { name: 'Riapri' }))
    expect(db.riapri).toHaveBeenCalledWith(['a'])
    expect(await screen.findAllByTestId('riga-chiusura')).toHaveLength(1)
  })

  it('una nuova chiusura lontana (oltre i 28 giorni) chiude senza la conferma dei prenotati', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2027-04-05' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).toHaveBeenCalledWith({ centroId: 'c1', data: '2027-04-05', classeIds: null, nota: null })
  })

  it('un giorno già passato non si chiude', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2026-12-01' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).not.toHaveBeenCalled()
    expect(screen.getByText('Scegli un giorno da oggi in poi')).toBeInTheDocument()
  })
})
