import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// La settimana del centro e le quattro assegnazioni (piano 2, Task 5; spec §6.2).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

const db = await vi.hoisted(async () => ({ lezioni: [], prenotati: [], workout: [], assegna: null, aggiorna: null, lette: [] }))
vi.mock('../../../lib/centroDb', () => ({
  leggiLezioni: vi.fn(async (c, dal, al) => { db.lette.push([dal, al]); return { disponibile: true, lezioni: db.lezioni } }),
  leggiPrenotati: vi.fn(async () => db.prenotati),
  workoutDaScegliere: vi.fn(async (c, t) => db.workout.filter(w => !t || w.title.toLowerCase().includes(t.toLowerCase()))),
  assegna: (...a) => db.assegna(...a),
  aggiornaLezione: (...a) => db.aggiorna(...a),
}))
const alert = await vi.hoisted(async () => ({ errori: [] }))
vi.mock('../../../lib/alert', () => ({ mostraErrore: (m) => alert.errori.push(m), mostraSuccesso: () => {} }))
const aptica = await vi.hoisted(async () => ({ successi: 0 }))
vi.mock('../../../lib/aptica', () => ({
  vibraScelta: () => {}, battito: () => {}, vibraErrore: () => {}, vibraSuccesso: () => { aptica.successi++ },
}))

const SettimanaCentro = (await import('../SettimanaCentro')).default

function Builder() { const l = useLocation(); return <p>builder {l.search}</p> }

const classi = [{ id: 'k1', nome: 'WOD' }, { id: 'k2', nome: 'Hyrox' }]
const L = (id, data, ora, extra = {}) => ({
  id, classe_id: 'k1', data, ora, durata_min: 60, posti: 12, prenotati: 0,
  annullata: false, spostata: false, workout: null, ...extra,
})

const monta = () => render(
  <MemoryRouter initialEntries={['/centro/c1']}>
    <Routes>
      <Route path="/centro/:id" element={<SettimanaCentro centro={{ id: 'c1', nome: 'CrossFit Torino' }} classi={classi} giorno="2026-12-10" />} />
      <Route path="/create" element={<Builder />} />
      <Route path="/workout/:id" element={<p>scheda workout</p>} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.lezioni = [
    L('l-ieri', '2026-12-09', '18:00:00'),
    L('l-07', '2026-12-10', '07:00:00'),
    L('l-18', '2026-12-10', '18:00:00', { prenotati: 3, workout: { id: 'w0', title: 'Fran' } }),
    L('l-19', '2026-12-10', '19:30:00', { classe_id: 'k2' }),
    L('l-ven', '2026-12-11', '07:00:00'),
  ]
  db.prenotati = []
  db.workout = [{ id: 'w1', title: 'Murph · FT 60′ @9', sections: { category: 'Hyrox' } }, { id: 'w2', title: 'Corsa lenta', sections: { category: 'Running' } }]
  db.assegna = vi.fn(async (ids) => ids.length)
  db.aggiorna = vi.fn(async () => {})
  db.lette = []
  alert.errori = []
  aptica.successi = 0
})
afterEach(() => vi.useRealTimers())

const lezione = (id) => screen.getByTestId(`lezione-${id}`)

describe('SettimanaCentro', () => {
  it('legge la settimana da lunedì a domenica e mostra posti e workout', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(db.lette[0]).toEqual(['2026-12-07', '2026-12-13'])
    expect(within(lezione('l-18')).getByText('3/12')).toBeInTheDocument()
    expect(within(lezione('l-18')).getByText('Fran')).toBeInTheDocument()
    expect(within(lezione('l-19')).getByText('Hyrox')).toBeInTheDocument()
    expect(within(lezione('l-19')).getByText('Nessun workout')).toBeInTheDocument()
  })

  it('la settimana dopo', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Settimana dopo' }))
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-14', '2026-12-20']))
  })

  it('«Workout del giorno»: solo le lezioni non passate né cominciate', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    const foglio = screen.getByRole('dialog', { name: 'Scegli il workout' })
    await userEvent.click(await within(foglio).findByText('Murph · FT 60′ @9'))
    expect(db.assegna).toHaveBeenCalledWith(['l-18', 'l-19'], 'w1')
    await vi.waitFor(() => expect(aptica.successi).toBe(1))
  })

  it('il giorno passato non ha «Workout del giorno»', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(screen.queryByRole('button', { name: /Workout del giorno, mer 9 dic/ })).toBeNull()
  })

  it('«Seleziona»: caselle solo sulle assegnabili, anche di giorni diversi', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Seleziona' }))
    expect(within(lezione('l-ieri')).queryByRole('checkbox')).toBeNull()
    expect(within(lezione('l-07')).queryByRole('checkbox')).toBeNull()
    await userEvent.click(within(lezione('l-19')).getByRole('checkbox'))
    await userEvent.click(within(lezione('l-ven')).getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Assegna a 2 lezioni' }))
    await userEvent.click(await screen.findByText('Corsa lenta'))
    expect(db.assegna).toHaveBeenCalledWith(['l-19', 'l-ven'], 'w2')
  })

  it('il database dice «lezione passata»: lo si legge in italiano', async () => {
    db.assegna = vi.fn(async () => { throw Object.assign(new Error('lezione passata'), { code: '22023' }) })
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    await userEvent.click(await screen.findByText('Corsa lenta'))
    await vi.waitFor(() => expect(alert.errori).toEqual(['Questa lezione è già passata: aggiorna la settimana.']))
  })

  it('una lezione: i prenotati per nome', async () => {
    db.prenotati = [{ atleta_id: 'a1', nome: 'Marco', cognome: 'Rossi' }, { atleta_id: 'a2', nome: 'Sara', cognome: 'Bianchi' }]
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    const foglio = screen.getByRole('dialog', { name: 'WOD · 18:00' })
    expect(await within(foglio).findByText('Marco Rossi')).toBeInTheDocument()
    expect(within(foglio).getByText('Sara Bianchi')).toBeInTheDocument()
  })

  it('annullare con 3 prenotati: la conferma lo dice', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Annulla lezione' }))
    expect(screen.getByText('3 prenotati la vedranno annullata.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla la lezione' }))
    expect(db.aggiorna).toHaveBeenCalledWith('l-18', { annullata: true })
  })

  it('spostare l\'ora', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Sposta' }))
    fireEvent.change(screen.getByLabelText('Nuova ora'), { target: { value: '19:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Salva l\'ora' }))
    expect(db.aggiorna).toHaveBeenCalledWith('l-18', { ora: '19:00' })
  })

  it('togliere il workout, dopo la conferma', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Togli' }))
    await userEvent.click(screen.getByRole('button', { name: 'Togli il workout' }))
    expect(db.assegna).toHaveBeenCalledWith(['l-18'], null)
  })

  it('una lezione già cominciata: nessuna azione di scrittura', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-07')).getByRole('button', { name: /WOD/ }))
    expect(screen.queryByRole('button', { name: 'Scegli workout' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Annulla lezione' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sposta' })).toBeNull()
  })

  it('«Crea nuovo» apre il builder per quelle lezioni', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-19')).getByRole('button', { name: /Hyrox/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Scegli workout' }))
    await userEvent.click(screen.getByRole('button', { name: 'Crea nuovo' }))
    expect(screen.getByText('builder ?centro=c1&lezioni=l-19&date=2026-12-10')).toBeInTheDocument()
  })

  it('la scelta del workout cerca per titolo', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    const foglio = screen.getByRole('dialog', { name: 'Scegli il workout' })
    await within(foglio).findByText('Corsa lenta')
    await userEvent.type(within(foglio).getByRole('searchbox'), 'murph')
    await vi.waitFor(() => expect(within(foglio).queryByText('Corsa lenta')).toBeNull())
    expect(within(foglio).getByText('Murph · FT 60′ @9')).toBeInTheDocument()
  })
})
