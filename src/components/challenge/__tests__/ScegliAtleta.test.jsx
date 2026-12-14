import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// La lista di atleti per far partire una prova condotta: carica da sola,
// si cerca per nome, un tocco sceglie, la lettura fallita offre «Riprova».
const d = vi.hoisted(() => ({ risposta: null }))
vi.mock('../../../supabaseClient', () => ({
  supabase: {
    from: vi.fn(() => {
      const c = {
        select: vi.fn(() => c), is: vi.fn(() => c),
        order: vi.fn(() => Promise.resolve(d.risposta())),
      }
      return c
    }),
  },
}))

const ScegliAtleta = (await import('../ScegliAtleta')).default

const ATLETI = [
  { id: 'a1', name: 'Anna', surname: 'Rossi' },
  { id: 'a2', name: 'Luca', surname: 'Bianchi' },
]

beforeEach(() => { d.risposta = () => ({ data: ATLETI, error: null }) })

describe('ScegliAtleta', () => {
  it('mostra gli atleti e un tocco chiama onScelto con quell\'atleta', async () => {
    const onScelto = vi.fn()
    render(<ScegliAtleta onScelto={onScelto} />)
    await userEvent.click(await screen.findByRole('button', { name: /Luca Bianchi/ }))
    expect(onScelto).toHaveBeenCalledWith(ATLETI[1])
  })

  it('la ricerca restringe la lista per nome', async () => {
    render(<ScegliAtleta onScelto={() => {}} />)
    await screen.findByText('Anna Rossi')
    await userEvent.type(screen.getByRole('searchbox'), 'bianc')
    expect(screen.queryByText('Anna Rossi')).toBeNull()
    expect(screen.getByText('Luca Bianchi')).toBeInTheDocument()
  })

  it('segna come premuto l\'atleta scelto', async () => {
    render(<ScegliAtleta onScelto={() => {}} sceltoId="a1" />)
    expect(await screen.findByRole('button', { name: /Anna Rossi/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Luca Bianchi/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('lettura fallita: avviso calmo e «Riprova» rilegge', async () => {
    d.risposta = () => ({ data: null, error: { message: 'rete assente' } })
    render(<ScegliAtleta onScelto={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a caricare gli atleti.')
    d.risposta = () => ({ data: ATLETI, error: null })
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Anna Rossi')).toBeInTheDocument()
  })
})
