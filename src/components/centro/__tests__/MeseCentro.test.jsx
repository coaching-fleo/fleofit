import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Il mese per spostarsi fra le settimane del box (11/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ lette: [], chiusureLette: [], lezioni: [], chiusure: [] }))
vi.mock('../../../lib/centroDb', () => ({
  leggiLezioniMese: vi.fn(async (c, dal, al) => { db.lette.push([dal, al]); return { disponibile: true, lezioni: db.lezioni } }),
  leggiChiusure: vi.fn(async (c, dal) => { db.chiusureLette.push(dal); return { disponibile: true, chiusure: db.chiusure } }),
}))
vi.mock('../../../lib/aptica', () => ({ vibraScelta: vi.fn(), battito: () => {} }))
const MeseCentro = (await import('../MeseCentro')).default

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.lette = []; db.chiusureLette = []
  db.lezioni = [{ id: 'a', data: '2026-12-15', ora: '18:00:00', annullata: false, workout: null }]
  db.chiusure = [{ id: 'z', data: '2026-12-24', classe_id: null, nota: 'Natale' }]
})
afterEach(() => vi.useRealTimers())

describe('MeseCentro', () => {
  it('il mese del giorno mostrato, con i pallini da lezioni e chiusure', async () => {
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.getByRole('dialog', { name: 'Scegli la settimana' })).toBeInTheDocument()
    expect(screen.getByText('dicembre 2026')).toBeInTheDocument()
    // La griglia parte dal lunedì: 30 novembre – 3 gennaio.
    await vi.waitFor(() => expect(db.lette[0]).toEqual(['2026-11-30', '2027-01-03']))
    expect(db.chiusureLette[0]).toBe('2026-11-30')
    // Il pallino si legge anche nell'etichetta: il lettore di schermo non vede i colori.
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'martedì 15 dicembre, da programmare' })).toHaveAttribute('data-pallino', 'da-fare'))
    expect(screen.getByRole('button', { name: 'giovedì 24 dicembre, chiuso' })).toHaveAttribute('data-pallino', 'chiuso')
    expect(screen.getByRole('button', { name: 'mercoledì 16 dicembre' })).not.toHaveAttribute('data-pallino')
  })

  it('un tocco su un giorno porta alla sua settimana', async () => {
    const onScegli = vi.fn()
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={onScegli} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'martedì 22 dicembre' }))
    expect(onScegli).toHaveBeenCalledWith('2026-12-22')
  })

  it('un giorno passato si può toccare, ma senza pallino giallo', async () => {
    db.lezioni = [{ id: 'p', data: '2026-12-02', ora: '18:00:00', annullata: false, workout: null }]
    const onScegli = vi.fn()
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={onScegli} onChiudi={vi.fn()} />)
    await vi.waitFor(() => expect(db.lette.length).toBe(1))
    await new Promise(r => setTimeout(r, 0))
    const g = screen.getByRole('button', { name: 'mercoledì 2 dicembre' })
    expect(g).not.toHaveAttribute('data-pallino')
    await userEvent.click(g)
    expect(onScegli).toHaveBeenCalledWith('2026-12-02')
  })

  it('il mese dopo: gennaio 2027, e si rilegge', async () => {
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mese dopo' }))
    expect(screen.getByText('gennaio 2027')).toBeInTheDocument()
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-28', '2027-01-31']))
  })

  it('le lezioni non lette non fermano il mese: si sceglie lo stesso', async () => {
    const { leggiLezioniMese } = await import('../../../lib/centroDb')
    leggiLezioniMese.mockImplementationOnce(async () => { throw new Error('rete giù') })
    const onScegli = vi.fn()
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={onScegli} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'martedì 22 dicembre' }))
    expect(onScegli).toHaveBeenCalledWith('2026-12-22')
  })

  it('la settimana mostrata è segnata (aria-current), e il cambio di mese si annuncia', async () => {
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'lunedì 7 dicembre' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'domenica 13 dicembre' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'lunedì 14 dicembre' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText('dicembre 2026')).toHaveAttribute('aria-live', 'polite')
  })

  it('scegliere un giorno non vibra qui: vibra chi cambia la settimana (una volta sola)', async () => {
    const { vibraScelta } = await import('../../../lib/aptica')
    render(<MeseCentro centroId="c1" giorno="2026-12-11" onScegli={vi.fn()} onChiudi={vi.fn()} />)
    vibraScelta.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'martedì 22 dicembre' }))
    expect(vibraScelta).not.toHaveBeenCalled()
  })
})
