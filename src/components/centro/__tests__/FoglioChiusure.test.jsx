import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// L'elenco delle chiusure e le chiusure in anticipo (12/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ lezioni: null, leggi: null, riapri: null, chiudi: null }))
vi.mock('../../../lib/centroDb', () => ({
  leggiChiusure: (...a) => db.leggi(...a),
  riapriGiorno: (...a) => db.riapri(...a),
  leggiLezioni: (...a) => db.lezioni(...a),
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
  db.lezioni = vi.fn(async () => ({ disponibile: true, lezioni: [] }))
})
afterEach(() => vi.useRealTimers())

const monta = () => render(<FoglioChiusure centroId="c1" classi={classi} onCambiato={vi.fn()} onChiudi={vi.fn()} />)

describe('FoglioChiusure', () => {
  it('la classe chiusa porta anche l\'ora (tre «WOD» non si distinguerebbero)', async () => {
    render(<FoglioChiusure centroId="c1" classi={[{ id: 'k1', nome: 'WOD', ora: '07:00:00', attiva: true, singola: false }]}
      onCambiato={vi.fn()} onChiudi={vi.fn()} />)
    const r = await screen.findAllByTestId('riga-chiusura')
    expect(r[1]).toHaveTextContent('mar 2 feb · WOD 07:00')
  })

  it('elenca le chiusure da oggi, nell\'ordine delle date, con i testi', async () => {
    monta()
    const r = await screen.findAllByTestId('riga-chiusura')
    expect(r).toHaveLength(2)
    expect(r[0]).toHaveTextContent('gio 24 dic · Tutto il box · Natale')
    expect(r[1]).toHaveTextContent('mar 2 feb · WOD')
    expect(db.leggi).toHaveBeenCalledWith('c1', '2026-12-10')
  })

  it('«Riapri» chiede conferma, poi toglie la chiusura e rilegge l\'elenco', async () => {
    monta()
    const r = await screen.findAllByTestId('riga-chiusura')
    righe = righe.slice(1)
    await userEvent.click(within(r[0]).getByRole('button', { name: 'Riapri' }))
    // Come nella settimana: niente riapertura senza il «Riapri» della conferma.
    expect(db.riapri).not.toHaveBeenCalled()
    const conferma = screen.getByRole('dialog', { name: 'Riaprire gio 24 dic?' })
    expect(within(conferma).getByText('Le lezioni di quel giorno tornano prenotabili. Chi era prenotato non riceve avvisi.')).toBeInTheDocument()
    await userEvent.click(within(conferma).getByRole('button', { name: 'Riapri' }))
    expect(db.riapri).toHaveBeenCalledWith(['a'])
    expect(await screen.findAllByTestId('riga-chiusura')).toHaveLength(1)
  })

  it('«Riapri», poi «Annulla»: la chiusura resta', async () => {
    monta()
    const r = await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(within(r[0]).getByRole('button', { name: 'Riapri' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Riaprire gio 24 dic?' })).getByRole('button', { name: 'Annulla' }))
    expect(db.riapri).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: 'Riaprire gio 24 dic?' })).toBeNull()
  })

  it('un giorno entro i 28 giorni con prenotati mostra la conferma col numero', async () => {
    db.lezioni = vi.fn(async () => ({ disponibile: true, lezioni: [
      { id: 'l1', classe_id: 'k1', data: '2026-12-20', ora: '18:00:00', durata_min: 60, prenotati: 3, annullata: false },
    ] }))
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2026-12-20' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.lezioni).toHaveBeenCalledWith('c1', '2026-12-20', '2026-12-20')
    expect(await screen.findByText(/3 prenotati riceveranno un avviso/)).toBeInTheDocument()
    expect(db.chiudi).not.toHaveBeenCalled()
  })

  it('se le lezioni del giorno non si leggono, la conferma è generica', async () => {
    db.lezioni = vi.fn(async () => { throw new Error('rete') })
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2026-12-20' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(await screen.findByText('Le lezioni di quel giorno verranno annullate.')).toBeInTheDocument()
    expect(db.chiudi).not.toHaveBeenCalled()
  })

  it('una nuova chiusura lontana (oltre i 28 giorni) chiude senza la conferma dei prenotati', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2027-04-05' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).toHaveBeenCalledWith({ centroId: 'c1', data: '2027-04-05', classeIds: null, nota: null })
  })

  it('chiuso intanto da un altro dispositivo: lo dice e rilegge l\'elenco', async () => {
    db.chiudi = vi.fn(async () => { throw { code: '23505' } })
    const onCambiato = vi.fn()
    render(<FoglioChiusure centroId="c1" classi={classi} onCambiato={onCambiato} onChiudi={vi.fn()} />)
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2027-04-05' } })
    righe = [...righe, { id: 'c', data: '2027-04-05', classe_id: null, nota: null }]
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    // Riletto l'elenco, il foglio stesso sa che quel giorno è chiuso.
    expect(await screen.findByText('Questo giorno è già chiuso.')).toBeInTheDocument()
    expect(db.leggi).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('button', { name: 'Chiudi il giorno' })).toBeNull()
    expect(onCambiato).toHaveBeenCalled()
  })

  it('un giorno già chiuso per tutto il box non si richiude', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2026-12-24' } })
    expect(screen.getByText('Questo giorno è già chiuso.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chiudi il giorno' })).toBeNull()
  })

  it('una classe già chiusa quel giorno non si può scegliere di nuovo', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2027-02-02' } })
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    expect(screen.queryByRole('checkbox', { name: 'WOD' })).toBeNull()
  })

  it('durante la lettura delle lezioni il bottone è disabilitato', async () => {
    let sblocca
    db.lezioni = vi.fn(() => new Promise(r => { sblocca = r }))
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    fireEvent.change(screen.getByLabelText('Scegli il giorno da chiudere'), { target: { value: '2026-12-20' } })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(screen.getByRole('button', { name: 'Chiudi il giorno' })).toBeDisabled()
    sblocca({ lezioni: [] })
  })

  it('cambiando giorno le classi spuntate prima non restano: mai tutto il box per sbaglio', async () => {
    monta()
    await screen.findAllByTestId('riga-chiusura')
    await userEvent.click(screen.getByRole('button', { name: 'Nuova chiusura' }))
    const campo = screen.getByLabelText('Scegli il giorno da chiudere')
    fireEvent.change(campo, { target: { value: '2026-12-20' } })
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'WOD' }))
    fireEvent.change(campo, { target: { value: '2027-02-02' } })
    expect(screen.queryByRole('checkbox', { name: 'WOD' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).not.toHaveBeenCalled()
    expect(screen.getByText('Scegli almeno una classe')).toBeInTheDocument()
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
