import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Una lezione fuori dall'orario fisso, aggiunta dalla settimana (12/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ crea: null }))
vi.mock('../../../lib/centroDb', () => ({
  creaLezioneSingola: (...a) => db.crea(...a),
}))
const FoglioLezioneSingola = (await import('../FoglioLezioneSingola')).default

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.crea = vi.fn(async () => 'l-nuova')
})
afterEach(() => vi.useRealTimers())

describe('FoglioLezioneSingola', () => {
  it('il giorno sta nel sottotitolo', () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-11" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.getByRole('dialog', { name: 'Nuova lezione' })).toBeInTheDocument()
    expect(screen.getByText(/venerdì 11 dicembre/)).toBeInTheDocument()
  })

  it('senza nome non la crea, e dice perché', async () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-11" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(screen.getByText('Scrivi un nome')).toBeInTheDocument()
    expect(db.crea).not.toHaveBeenCalled()
  })

  it('valida: la crea con i valori del foglio, poi onCreata con l\'id', async () => {
    const onCreata = vi.fn()
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-11" onCreata={onCreata} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(db.crea).toHaveBeenCalledWith({ centroId: 'c1', data: '2026-12-11', ora: '18:00', nome: 'Open gym', durata_min: 60, posti: 12 })
    await vi.waitFor(() => expect(onCreata).toHaveBeenCalledWith('l-nuova'))
  })

  it('oggi a un\'ora già passata: non la crea', async () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-10" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
    await userEvent.clear(screen.getByLabelText('Ora'))
    await userEvent.type(screen.getByLabelText('Ora'), '08:00')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(screen.getByText("Quest'ora è già passata")).toBeInTheDocument()
    expect(db.crea).not.toHaveBeenCalled()
  })

  it('il database dice «lezione passata»: lo si legge in italiano', async () => {
    db.crea = vi.fn(async () => { throw Object.assign(new Error('lezione passata'), { code: '22023' }) })
    const onCreata = vi.fn()
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-11" onCreata={onCreata} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Quest'ora è già passata.")
    expect(onCreata).not.toHaveBeenCalled()
  })

  it('un altro errore: il messaggio generico', async () => {
    db.crea = vi.fn(async () => { throw new Error('Failed to fetch') })
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-11" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito ad aggiungere la lezione. Controlla la connessione e riprova.')
  })
})
