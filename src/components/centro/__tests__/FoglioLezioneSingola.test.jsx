import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Una lezione fuori dall'orario fisso, aggiunta dalla settimana (12/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ crea: null, classe: null }))
vi.mock('../../../lib/centroDb', () => ({
  creaLezioneSingola: (...a) => db.crea(...a),
  salvaClasse: (...a) => db.classe(...a),
}))
const avvisi = await vi.hoisted(async () => ({ successi: [] }))
vi.mock('../../../lib/alert', () => ({ mostraSuccesso: (m) => avvisi.successi.push(m), mostraErrore: () => {} }))
const FoglioLezioneSingola = (await import('../FoglioLezioneSingola')).default

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.crea = vi.fn(async () => 'l-nuova')
  db.classe = vi.fn(async (r) => ({ id: 'k-nuova', ...r }))
  avvisi.successi = []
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
    await vi.waitFor(() => expect(onCreata).toHaveBeenCalledWith('l-nuova', 'singola'))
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

  // Il «+» del giorno (11/12/2026): lo stesso foglio fa anche la classe fissa.
  it('due scelte: «Solo questo giorno» (predefinita) e «Ogni martedì»', () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-15" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Solo questo giorno' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Ogni martedì' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('«Ogni martedì»: salva una classe fissa del martedì, non una lezione singola', async () => {
    const onCreata = vi.fn()
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-15" onCreata={onCreata} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Ogni martedì' }))
    expect(screen.queryByRole('button', { name: 'Aggiungi la lezione' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la classe' }))
    expect(db.classe).toHaveBeenCalledWith({ centro_id: 'c1', nome: 'WOD', giorni: [2], ora: '18:00', durata_min: 60, posti: 12 })
    expect(db.crea).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(onCreata).toHaveBeenCalledWith('k-nuova', 'classe'))
    // Le lezioni di una classe nuova possono non comparire nel giorno (chiuso, o
    // oltre i 28 giorni): senza un avviso il foglio si chiuderebbe «senza fare niente».
    expect(avvisi.successi).toEqual(['Classe aggiunta: ogni martedì alle 18:00. Le lezioni nascono da sole nei prossimi 28 giorni, tranne nei giorni chiusi.'])
  })

  it('«Solo questo giorno»: la lezione singola, e onCreata dice il tipo', async () => {
    const onCreata = vi.fn()
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-15" onCreata={onCreata} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    expect(db.classe).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(onCreata).toHaveBeenCalledWith('l-nuova', 'singola'))
  })

  it('«Ogni giovedì» oggi a un\'ora già passata: si può, vale dalle settimane dopo', async () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-10" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.clear(screen.getByLabelText('Ora'))
    await userEvent.type(screen.getByLabelText('Ora'), '08:00')
    await userEvent.click(screen.getByRole('button', { name: 'Ogni giovedì' }))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la classe' }))
    expect(screen.queryByText("Quest'ora è già passata")).not.toBeInTheDocument()
    expect(db.classe).toHaveBeenCalledWith(expect.objectContaining({ giorni: [4], ora: '08:00' }))
  })

  it('«Ogni …» rifiutata dai permessi: lo dice, non parla di connessione', async () => {
    db.classe = vi.fn(async () => { throw { code: '42501', message: 'new row violates row-level security policy for table "centro_classi"' } })
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-15" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Ogni martedì' }))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la classe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sei più staff di questo centro.')
  })

  it('la scelta è il toggle a indicatore che scorre (§6), come «Sposta l\'allenamento»', async () => {
    render(<FoglioLezioneSingola centroId="c1" data="2026-12-15" onCreata={vi.fn()} onChiudi={vi.fn()} />)
    const indicatore = screen.getByTestId('indicatore-quando')
    expect(indicatore.className).toMatch(/transition-transform/)
    expect(indicatore.className).not.toMatch(/translate-x-full/)
    await userEvent.click(screen.getByRole('button', { name: 'Ogni martedì' }))
    expect(indicatore.className).toMatch(/translate-x-full/)
  })
})
