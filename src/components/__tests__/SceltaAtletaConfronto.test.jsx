import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SceltaAtletaConfronto from '../corsa/analisi/SceltaAtletaConfronto'

// Perché questi test esistono: il foglio propone con chi confrontarsi. Proporre
// l'atleta stesso, o restare vuoto senza dirlo, sarebbe un vicolo cieco.

vi.mock('../../lib/aptica', () => ({ vibraScelta: vi.fn(), battito: vi.fn() }))

const ATLETI = [
  { id: 's', name: 'Sara', surname: 'Bianchi', photo_url: null },
  { id: 'm', name: 'Marco', surname: 'Neri', photo_url: null },
  { id: 'a', name: 'Ada', surname: 'Verdi', photo_url: null },
]
let onScegli, onChiudi
const monta = (props) => render(<SceltaAtletaConfronto atleti={ATLETI} onScegli={onScegli} onChiudi={onChiudi} {...props} />)

beforeEach(() => {
  onScegli = vi.fn()
  onChiudi = vi.fn()
  window.scrollTo = vi.fn()
})

describe('SceltaAtletaConfronto', () => {
  it('elenca per nome gli atleti, meno quelli esclusi', () => {
    monta({ esclusi: ['s'] })
    const nomi = within(screen.getByRole('list', { name: 'Atleti' })).getAllByRole('button').map(b => b.textContent)
    expect(nomi.map(n => n.replace(/^[A-Z]{2}/, ''))).toEqual(['Ada Verdi', 'Marco Neri'])
  })

  it('un nome lungo va a capo: due «Francesca De…» non si confondono', () => {
    monta({ atleti: [{ id: 'x', name: 'Francesca', surname: 'De Angelis', photo_url: null }] })
    const nome = screen.getByText('Francesca De Angelis')
    expect(nome.className).toMatch(/line-clamp-2/)
    expect(nome.className).not.toMatch(/truncate/)
  })

  it('il tocco sceglie una volta sola e chiude', async () => {
    monta()
    const marco = screen.getByRole('button', { name: /Marco Neri/ })
    await userEvent.click(marco)
    await userEvent.click(marco)
    expect(onScegli).toHaveBeenCalledTimes(1)
    expect(onScegli).toHaveBeenCalledWith('m')
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1))
  })

  it('nessuno da proporre: lo dice', () => {
    monta({ esclusi: ['s', 'm', 'a'] })
    expect(screen.getByText('Nessun altro atleta ha corse in questo periodo.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('mentre si cerca chi ha corso non dice che non c\'è nessuno', () => {
    monta({ atleti: [], inCorso: true })
    expect(screen.getByRole('status')).toHaveTextContent('Cerco chi ha corso in questo periodo…')
    expect(screen.queryByText(/Nessun altro atleta/)).toBeNull()
  })

  it('letture fallite: lo dice, «Riprova» richiama, e non dice mai che nessuno ha corso', async () => {
    const onRiprova = vi.fn()
    monta({ atleti: [], guasti: 2, onRiprova })
    expect(screen.getByRole('alert')).toHaveTextContent('Non sono riuscito a leggere le corse di 2 atleti.')
    expect(screen.queryByText(/Nessun altro atleta/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(onRiprova).toHaveBeenCalledTimes(1)
    expect(onChiudi).not.toHaveBeenCalled()
  })

  it('un solo guasto: gli altri si scelgono lo stesso; senza `onRiprova` niente tasto', () => {
    monta({ guasti: 1 })
    expect(screen.getByRole('alert')).toHaveTextContent('Non sono riuscito a leggere le corse di 1 atleta.')
    expect(screen.getByRole('button', { name: /Marco Neri/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull()
  })

  it('mentre rilegge mostra la ricerca, non il guasto di prima', () => {
    monta({ atleti: [], guasti: 2, onRiprova: vi.fn(), inCorso: true })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('la X chiude senza scegliere', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1))
    expect(onScegli).not.toHaveBeenCalled()
  })
})
