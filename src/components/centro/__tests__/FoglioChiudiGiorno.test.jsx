import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Chiudere un giorno del box, tutto o solo alcune classi (12/12/2026).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ chiudi: null, avvisi: [] }))
vi.mock('../../../lib/centroDb', () => ({
  chiudiGiorno: (...a) => db.chiudi(...a),
  avvisaAnnullate: async (...a) => { db.avvisi.push(a) },
}))
const FoglioChiudiGiorno = (await import('../FoglioChiudiGiorno')).default

const classi = [
  { id: 'k1', nome: 'WOD', attiva: true, singola: false },
  { id: 'k2', nome: 'Hyrox', attiva: true, singola: false },
  { id: 'k3', nome: 'Open gym extra', attiva: true, singola: true },
]
const L = (id, classe_id, ora, extra = {}) => ({ id, classe_id, data: '2026-12-11', ora, durata_min: 60, posti: 12, prenotati: 0, annullata: false, ...extra })
const lezioni = [
  L('l1', 'k1', '07:00:00', { prenotati: 4 }),
  L('l2', 'k2', '18:00:00', { prenotati: 2 }),
  L('l3', 'k3', '19:00:00', { prenotati: 1 }),
  L('l4', 'k1', '20:00:00', { prenotati: 9, annullata: true }),
]

const monta = (props = {}) => render(
  <FoglioChiudiGiorno centroId="c1" data="2026-12-11" classi={classi} lezioni={lezioni}
    onChiuso={vi.fn()} onChiudi={vi.fn()} {...props} />,
)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.chiudi = vi.fn(async () => ['l1', 'l2'])
  db.avvisi = []
})
afterEach(() => vi.useRealTimers())

describe('FoglioChiudiGiorno', () => {
  it('due classi con lo stesso nome si distinguono dall\'ora', async () => {
    monta({ classi: [
      { id: 'w7', nome: 'WOD', ora: '07:00:00', attiva: true, singola: false },
      { id: 'w18', nome: 'WOD', ora: '18:30:00', attiva: true, singola: false },
    ] })
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    expect(screen.getByRole('checkbox', { name: 'WOD 07:00' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'WOD 18:30' })).toBeInTheDocument()
  })

  it('le caselle sono solo delle classi fisse', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    expect(screen.getByRole('checkbox', { name: 'WOD' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Hyrox' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Open gym extra' })).toBeNull()
  })

  it('«Tutto il box» è la scelta predefinita: classeIds null, la conferma conta i prenotati, poi avvisa', async () => {
    const onChiuso = vi.fn()
    monta({ onChiuso })
    expect(screen.getByRole('button', { name: 'Tutto il box' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    // 4 + 2 + 1: l'annullata non conta.
    expect(screen.getByText(/7 prenotati riceveranno un avviso\./)).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).toHaveBeenCalledWith({ centroId: 'c1', data: '2026-12-11', classeIds: null, nota: null })
    await vi.waitFor(() => expect(db.avvisi).toEqual([['c1', ['l1', 'l2']]]))
    expect(onChiuso).toHaveBeenCalled()
  })

  it('due classi spuntate, con la nota', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'WOD' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Hyrox' }))
    await userEvent.type(screen.getByLabelText('Nota (facoltativa)'), ' Ponte ')
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(screen.getByText(/6 prenotati riceveranno un avviso\./)).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
    expect(db.chiudi).toHaveBeenCalledWith({ centroId: 'c1', data: '2026-12-11', classeIds: ['k1', 'k2'], nota: 'Ponte' })
  })

  it('«Solo alcune classi» senza caselle spuntate: non chiude', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(screen.getByText('Scegli almeno una classe')).toBeInTheDocument()
    expect(db.chiudi).not.toHaveBeenCalled()
  })

  it('le classi già chiuse quel giorno non si scelgono di nuovo', async () => {
    monta({ giaChiuse: ['k1'] })
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    expect(screen.queryByRole('checkbox', { name: 'WOD' })).toBeNull()
  })

  it('nessun prenotato: la conferma lo dice', async () => {
    monta({ lezioni: [] })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    expect(screen.getByText(/Nessuno è prenotato\./)).toBeInTheDocument()
  })

  // Un altro dispositivo ha già chiuso quel giorno (vincolo unico, 23505): non
  // è la connessione. Lo si dice, e chi ha aperto il foglio rilegge.
  it('già chiuso da un altro dispositivo (tutto il box): lo dice e fa rileggere', async () => {
    db.chiudi = vi.fn(async () => { throw { code: '23505', message: 'duplicate key value violates unique constraint' } })
    const onChiuso = vi.fn()
    const onCambiato = vi.fn()
    monta({ onChiuso, onCambiato })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Questo giorno è già chiuso.')
    expect(onCambiato).toHaveBeenCalled()
    expect(onChiuso).not.toHaveBeenCalled()
    expect(db.avvisi).toEqual([])
  })

  it('già chiusa da un altro dispositivo (una classe): lo dice per la classe', async () => {
    db.chiudi = vi.fn(async () => { throw { code: '23505' } })
    const onCambiato = vi.fn()
    monta({ onCambiato })
    await userEvent.click(screen.getByRole('button', { name: 'Solo alcune classi' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'WOD' }))
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Questa classe è già chiusa quel giorno.')
    expect(onCambiato).toHaveBeenCalled()
  })

  it('non riuscito: lo dice, e non avvisa nessuno', async () => {
    db.chiudi = vi.fn(async () => { throw new Error('Failed to fetch') })
    const onChiuso = vi.fn()
    monta({ onChiuso })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a chiudere il giorno. Controlla la connessione e riprova.')
    expect(db.avvisi).toEqual([])
    expect(onChiuso).not.toHaveBeenCalled()
  })
})
