import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthContext } from '../../App'

// Il foglio «Vuoi farti seguire da …?»: i tre fatti che non danno errore a
// schermo se sbagliati sono la chiamata doppia (due «collegato» al coach), il
// «sostituisci» al posto sbagliato (toglierebbe i coach che si voleva tenere)
// e il «non valido» mostrato per una rete caduta.

const ctrl = vi.hoisted(() => ({ lettura: null, collega: null, aptica: 0 }))
vi.mock('../../supabaseClient', () => ({ supabase: {} }))
vi.mock('../../lib/iscrizione', () => ({
  leggiCodiceCoach: vi.fn(async () => ctrl.lettura),
  collegaCoach: vi.fn(async () => ctrl.collega),
}))
vi.mock('../../lib/coach', () => ({ leggiMioCoach: vi.fn(async () => ({ haCoach: true, nome: 'Mario Rossi' })) }))
vi.mock('../../lib/aptica', () => ({ battito: () => {}, vibraSuccesso: () => { ctrl.aptica++ }, vibraErrore: () => {}, vibraScelta: () => {}, vibraPresa: () => {}, vibraRichiamo: () => {} }))

const { leggiCodiceCoach, collegaCoach } = await import('../../lib/iscrizione')
const { leggiMioCoach } = await import('../../lib/coach')
const FoglioCollegaCoach = (await import('../FoglioCollegaCoach')).default

const monta = () => {
  const onChiudi = vi.fn()
  const onCollegato = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'athlete' }}>
      <FoglioCollegaCoach codice="ABCD2345" onChiudi={onChiudi} onCollegato={onCollegato} />
    </AuthContext.Provider>,
  )
  return { onChiudi, onCollegato }
}

beforeEach(() => {
  vi.clearAllMocks()
  ctrl.aptica = 0
  ctrl.collega = { esito: 'collegato', coachId: 'c1' }
  ctrl.lettura = { stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] }
})

describe('FoglioCollegaCoach', () => {
  it('libero: chiede, «Sì» collega una volta sola (anche col doppio tocco), rilegge il coach e chiude', async () => {
    let sblocca
    collegaCoach.mockImplementationOnce(() => new Promise((r) => { sblocca = () => r({ esito: 'collegato', coachId: 'c1' }) }))
    const { onChiudi, onCollegato } = monta()
    expect(await screen.findByText(/Vuoi farti seguire da/)).toHaveTextContent('Mario Rossi')
    const si = screen.getByRole('button', { name: 'Sì' })
    // Due tocchi nello stesso istante: il bottone non ha ancora fatto in tempo a disabilitarsi.
    act(() => { si.click(); si.click() })
    expect(collegaCoach).toHaveBeenCalledTimes(1)
    expect(collegaCoach).toHaveBeenCalledWith(expect.anything(), 'ABCD2345', false)
    sblocca()
    await waitFor(() => expect(onCollegato).toHaveBeenCalledWith('c1'))
    expect(leggiMioCoach).toHaveBeenCalledWith(expect.anything(), 'u1')
    expect(ctrl.aptica).toBe(1)
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
  })

  it('gia_seguito: tre scelte, «Tieni tutti e due» non sostituisce, «Passa a» sostituisce', async () => {
    ctrl.lettura = { stato: 'gia_seguito', coach: 'Mario Rossi', coachId: 'c1', attuali: ['Anna Bianchi'] }
    monta()
    expect(await screen.findByText(/Sei già seguito da/)).toHaveTextContent('Anna Bianchi')
    await userEvent.click(screen.getByRole('button', { name: 'Tieni tutti e due' }))
    await waitFor(() => expect(collegaCoach).toHaveBeenCalledWith(expect.anything(), 'ABCD2345', false))
  })

  it('gia_seguito: «Passa a Mario Rossi» sostituisce', async () => {
    ctrl.lettura = { stato: 'gia_seguito', coach: 'Mario Rossi', coachId: 'c1', attuali: ['Anna Bianchi'] }
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Passa a Mario Rossi' }))
    await waitFor(() => expect(collegaCoach).toHaveBeenCalledWith(expect.anything(), 'ABCD2345', true))
  })

  it('gia_seguito: «Annulla» non chiama niente e chiude', async () => {
    ctrl.lettura = { stato: 'gia_seguito', coach: 'Mario Rossi', coachId: 'c1', attuali: ['Anna Bianchi'] }
    const { onChiudi } = monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Annulla' }))
    expect(collegaCoach).not.toHaveBeenCalled()
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
  })

  it('gia_mio: lo dice, senza chiamare', async () => {
    ctrl.lettura = { stato: 'gia_mio', coach: 'Mario Rossi', coachId: 'c1', attuali: ['Mario Rossi'] }
    monta()
    expect(await screen.findByText(/ti segue già/)).toHaveTextContent('Mario Rossi')
    expect(collegaCoach).not.toHaveBeenCalled()
  })

  it('non_valido: lo dice e lascia riscrivere il codice', async () => {
    ctrl.lettura = { stato: 'non_valido' }
    monta()
    expect(await screen.findByText(/non è valido/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Codice invito')).toBeInTheDocument()
  })

  it('staff: i link sono per gli atleti', async () => {
    ctrl.lettura = { stato: 'staff' }
    monta()
    expect(await screen.findByText(/I link d'invito sono per gli atleti/)).toBeInTheDocument()
  })

  it('errore di rete: NON dice «non valido», propone di riprovare e tiene il codice', async () => {
    ctrl.lettura = { stato: 'errore' }
    const { onChiudi } = monta()
    expect(await screen.findByText(/Controlla la connessione/)).toBeInTheDocument()
    expect(screen.queryByText(/non è valido/i)).toBeNull()
    ctrl.lettura = { stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] }
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText(/Vuoi farti seguire da/)).toBeInTheDocument()
    expect(leggiCodiceCoach).toHaveBeenCalledTimes(2)
    expect(onChiudi).not.toHaveBeenCalled()
  })

  it('errore di rete: «Annulla» chiude chiedendo di tenere il codice', async () => {
    ctrl.lettura = { stato: 'errore' }
    const { onChiudi } = monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalledWith({ tieniCodice: true }))
  })

  it('assente (funzione non ancora nel database): chiude in silenzio tenendo il codice', async () => {
    ctrl.lettura = { stato: 'assente' }
    const { onChiudi } = monta()
    await waitFor(() => expect(onChiudi).toHaveBeenCalledWith({ tieniCodice: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('«Sì» che torna errore: lo dice, nessun collegato, il foglio resta', async () => {
    collegaCoach.mockResolvedValueOnce({ esito: 'errore' })
    const { onCollegato } = monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Sì' }))
    expect(await screen.findByText(/Controlla la connessione/)).toBeInTheDocument()
    expect(onCollegato).not.toHaveBeenCalled()
  })

  it('«Sì» che torna gia_seguito (si è collegato altrove nel frattempo): passa alla scelta', async () => {
    collegaCoach.mockResolvedValueOnce({ esito: 'gia_seguito' })
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Sì' }))
    expect(await screen.findByRole('button', { name: 'Tieni tutti e due' })).toBeInTheDocument()
  })
})
