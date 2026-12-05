import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// La scheda Coach del titolare (piano 2 del Centro, Task 7).

const db = await vi.hoisted(async () => ({ leggi: null, aggiungi: null, togli: null }))
vi.mock('../../../lib/centroDb', () => ({
  leggiCoachCentro: (...a) => db.leggi(...a),
  aggiungiCoach: (...a) => db.aggiungi(...a),
  togliMembro: (...a) => db.togli(...a),
}))
const CoachUI = (await import('../CoachUI')).default

const centro = { id: 'c1', nome: 'CrossFit Torino' }
const coach = [
  { utente_id: 'io', ruolo: 'titolare', nome: 'Ale', cognome: 'Patrone', email: 'ale@prova.it' },
  { utente_id: 'u2', ruolo: 'coach', nome: null, cognome: null, email: 'marta@prova.it' },
]

beforeEach(() => {
  db.leggi = vi.fn(async () => ({ disponibile: true, coach }))
  db.aggiungi = vi.fn(async () => true)
  db.togli = vi.fn(async () => {})
})

const monta = () => render(<CoachUI centro={centro} io="io" />)

describe('CoachUI', () => {
  it('l\'elenco: il titolare con «Tu», chi non ha nome si legge per email', async () => {
    monta()
    const righe = await screen.findAllByTestId('riga-coach')
    expect(within(righe[0]).getByText('Ale Patrone')).toBeInTheDocument()
    expect(within(righe[0]).getByText('Tu')).toBeInTheDocument()
    expect(within(righe[0]).queryByRole('button', { name: /Togli/ })).toBeNull()
    expect(within(righe[1]).getByText('marta@prova.it')).toBeInTheDocument()
  })

  it('togliere un coach, dopo la conferma', async () => {
    monta()
    const righe = await screen.findAllByTestId('riga-coach')
    await userEvent.click(within(righe[1]).getByRole('button', { name: 'Togli marta@prova.it' }))
    expect(screen.getByText('Esce dal centro; i suoi atleti personal restano suoi.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Togli dal centro' }))
    expect(db.togli).toHaveBeenCalledWith('c1', 'u2')
    await vi.waitFor(() => expect(db.leggi).toHaveBeenCalledTimes(2))
  })

  it('aggiungere: riuscito, rilegge', async () => {
    monta()
    await screen.findAllByTestId('riga-coach')
    await userEvent.type(screen.getByLabelText('Email del coach'), 'nuovo@prova.it')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    expect(db.aggiungi).toHaveBeenCalledWith('c1', 'nuovo@prova.it')
    await vi.waitFor(() => expect(db.leggi).toHaveBeenCalledTimes(2))
    expect(screen.getByLabelText('Email del coach')).toHaveValue('')
  })

  it('aggiungere: nessun account con quella email', async () => {
    db.aggiungi = vi.fn(async () => false)
    monta()
    await screen.findAllByTestId('riga-coach')
    await userEvent.type(screen.getByLabelText('Email del coach'), 'nessuno@prova.it')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Nessun account con questa email: deve prima registrarsi a PUSHFIT.')
  })

  it('aggiungere: l\'email è di un atleta seguito in personal', async () => {
    db.aggiungi = vi.fn(async () => { throw new Error("è l'atleta di un coach personal") })
    monta()
    await screen.findAllByTestId('riga-coach')
    await userEvent.type(screen.getByLabelText('Email del coach'), 'atleta@prova.it')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Questa email è di un atleta seguito in personal: non può diventare coach del centro.')
  })

  it('funzione non ancora applicata: solo «Aggiungi» e la frase', async () => {
    db.leggi = vi.fn(async () => ({ disponibile: false, coach: [] }))
    monta()
    expect(await screen.findByText("L'elenco dei coach arriva con il prossimo aggiornamento del database.")).toBeInTheDocument()
    expect(screen.queryAllByTestId('riga-coach')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Aggiungi' })).toBeInTheDocument()
  })
})
