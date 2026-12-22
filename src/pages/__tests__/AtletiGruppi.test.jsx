import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// I gruppi del coach (16/11/2026; dal 22/12/2026 una pagina, `/gruppi`): i due
// bottoni di Atleti, l'elenco e la pagina del gruppo. Gli errori che non si vedono:
// un gruppo con un id sbagliato assegnerebbe il workout alla persona sbagliata, e
// un gruppo mescolato ai team farebbe credere al coach che gli atleti lo sappiano.

const dati = await vi.hoisted(async () => ({ atleti: [], gruppi: [], assegnati: [], guasti: [], team: false }))
const naviga = vi.hoisted(() => vi.fn())
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: dati.atleti,
    athlete_workouts: dati.assegnati,
    gruppi_atleti: dati.gruppi,
    workouts: [{ id: 'w1', title: 'Forza gambe', date: '2026-12-01', sections: { category: 'Gym', gym: [] } }],
  }), { erroreSu: () => dati.guasti, codiceErrore: 'PGRST205' })
})
vi.mock('react-router-dom', async (originale) => ({ ...(await originale()), useNavigate: () => naviga }))
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../useFunzione', () => ({ useFunzione: (nome) => nome === 'team' && dati.team }))
vi.mock('../../lib/avviso', () => ({ mostraAvviso: vi.fn(), chiudiAvviso: vi.fn() }))

const { mostraAvviso } = await import('../../lib/avviso')
const Athletes = (await import('../Athletes')).default
const Gruppi = (await import('../Gruppi')).default
const Gruppo = (await import('../Gruppo')).default

const A = (id, name, surname) => ({ id, name, surname, notes: '', deleted_at: null })
const G = (id, nome, atleti) => ({ id, coach: UTENTE.id, nome, atleti, creato_at: '2026-11-01T00:00:00Z' })

beforeEach(() => {
  vi.clearAllMocks()
  finto.chiamate.length = 0
  dati.atleti = [A('u1', 'Marco', 'Rossi'), A('u2', 'Sara', 'Villa'), A('u3', 'Luca', 'Bianchi')]
  dati.gruppi = [G('g1', 'Hyrox martedì', ['u1', 'u2', 'sparito'])]
  dati.assegnati = []
  dati.guasti = []
  dati.team = false
})

describe('i due bottoni di Atleti', () => {
  const monta = () => montaPagina(<Athletes />, { role: 'admin' })

  it('«Gruppi» e «Team» sono due bottoni, ognuno con la sua pagina', async () => {
    dati.team = true
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /^Gruppi/ }))
    expect(naviga).toHaveBeenLastCalledWith('/gruppi')
    await userEvent.click(screen.getByRole('button', { name: /^Team/ }))
    expect(naviga).toHaveBeenLastCalledWith('/team')
  })

  it('con l\'interruttore dei team spento resta solo «Gruppi»', async () => {
    monta()
    expect(await screen.findByRole('button', { name: /^Gruppi/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Team/ })).toBeNull()
  })

  it('«Gruppi» non c\'è con la tabella assente, e nessun alert', async () => {
    dati.guasti = ['gruppi_atleti']
    dati.team = true
    monta()
    await screen.findByText('Marco Rossi')
    expect(screen.getByRole('button', { name: /^Team/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Gruppi/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('/gruppi', () => {
  const monta = () => montaPagina(<Gruppi />, { role: 'coach' })
  const nuovo = async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo gruppo' }))
    return within(await screen.findByRole('dialog', { name: 'Nuovo gruppo' }))
  }

  it('elenca i gruppi contando solo gli atleti visibili, e non legge i team', async () => {
    dati.team = true
    monta()
    expect(await screen.findByRole('button', { name: /Hyrox martedì/ })).toHaveTextContent('2 atleti')
    expect(finto.chiamate.some(c => c.tabella === 'team')).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: /Hyrox martedì/ }))
    expect(naviga).toHaveBeenCalledWith('/gruppi/g1')
  })

  it('«Nuovo gruppo» crea con nome trimmato e gli id scelti', async () => {
    const d = await nuovo()
    await userEvent.type(d.getByRole('textbox', { name: 'Nome' }), '  Corsa  ')
    await userEvent.click(d.getByRole('button', { name: /Luca Bianchi/ }))
    await userEvent.click(d.getByRole('button', { name: /Marco Rossi/ }))
    await userEvent.click(d.getByRole('button', { name: 'Crea con 2 atleti' }))
    await waitFor(() => expect(finto.chiamateA('gruppi_atleti', 'insert')).toHaveLength(1))
    // l'ordine è quello della rubrica, non quello dei tocchi
    expect(finto.chiamateA('gruppi_atleti', 'insert')[0].args[0]).toEqual({ coach: UTENTE.id, nome: 'Corsa', atleti: ['u1', 'u3'] })
  })

  it('nome doppio: l\'errore resta nel foglio, nessuna insert', async () => {
    const d = await nuovo()
    await userEvent.type(d.getByRole('textbox', { name: 'Nome' }), 'HYROX MARTEDÌ')
    await userEvent.click(d.getByRole('button', { name: /Luca Bianchi/ }))
    await userEvent.click(d.getByRole('button', { name: 'Crea con 1 atleta' }))
    expect(d.getByText('Hai già un gruppo con questo nome.')).toBeInTheDocument()
    expect(finto.chiamateA('gruppi_atleti', 'insert')).toHaveLength(0)
  })
})

describe('/gruppi/:id', () => {
  const monta = () => montaPagina(<Gruppo />, { role: 'coach', percorso: '/gruppi/g1', rotta: '/gruppi/:id' })
  const modifica = async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    return within(await screen.findByRole('dialog', { name: 'Modifica gruppo' }))
  }

  it('si assegna un workout; inviti e sfide non ci sono: quelli sono dei team', async () => {
    dati.team = true
    monta()
    expect(await screen.findByRole('button', { name: 'Assegna workout' })).toBeEnabled()
    expect(screen.getByText('Lo vedi solo tu')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sfida|invita/i })).toBeNull()
  })

  it('chi ha già il workout quel giorno si salta, e l\'esito lo dice', async () => {
    const { format } = await import('date-fns')
    dati.assegnati = [{ athlete_id: 'u1', completed_date: format(new Date(), 'yyyy-MM-dd') }]
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Assegna workout' }))
    const d = within(await screen.findByRole('dialog', { name: 'Assegna workout' }))
    await userEvent.click(await d.findByRole('button', { name: /Forza gambe/ }))
    await userEvent.click(d.getByRole('button', { name: 'Assegna a 2 atleti' }))
    await waitFor(() => expect(mostraAvviso).toHaveBeenCalledWith(expect.objectContaining({ testo: 'Assegnato a 1 atleta, 1 ce l\'aveva già' })))
    expect(finto.chiamateA('athlete_workouts', 'insert')[0].args[0].map(r => r.athlete_id)).toEqual(['u2'])
  })

  it('togliere un atleta e salvare manda gli id rimasti (e fa uscire chi non si vede più)', async () => {
    const d = await modifica()
    expect(d.getByRole('textbox', { name: 'Nome' })).toHaveValue('Hyrox martedì')
    await userEvent.click(d.getByRole('button', { name: /Sara Villa/ }))
    await userEvent.click(d.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(finto.chiamateA('gruppi_atleti', 'update')).toHaveLength(1))
    expect(finto.chiamateA('gruppi_atleti', 'update')[0].args[0]).toMatchObject({ nome: 'Hyrox martedì', atleti: ['u1'] })
  })

  it('«Elimina gruppo» chiede conferma, poi cancella', async () => {
    const d = await modifica()
    await userEvent.click(d.getByRole('button', { name: 'Elimina gruppo' }))
    expect(finto.chiamateA('gruppi_atleti', 'delete')).toHaveLength(0)
    const conferma = within(screen.getByRole('dialog', { name: /^Eliminare «/ }))
    await userEvent.click(conferma.getByRole('button', { name: 'Elimina gruppo' }))
    await waitFor(() => expect(finto.chiamateA('gruppi_atleti', 'delete')).toHaveLength(1))
    expect(finto.chiamateA('gruppi_atleti', 'eq').at(-1).args).toEqual(['id', 'g1'])
  })

  it('un gruppo che non c\'è più riporta all\'elenco', async () => {
    dati.gruppi = []
    monta()
    await waitFor(() => expect(naviga).toHaveBeenCalledWith('/gruppi', { replace: true }))
  })
})
