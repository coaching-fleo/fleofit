import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// La landing con due versioni dei testi (10/12/2026): finché
// `registrazione_aperta` non è accesa resta quella di sempre (coach, su invito,
// «Accedi» → /login); accesa, parla a tutti e porta a /registrati.

vi.mock('../LandingApp', () => ({ default: () => <div>APP FINTA</div> }))

beforeAll(() => {
  // jsdom non ha IntersectionObserver: la landing lo usa per le entrate.
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
  // Il giro dello scroll della scena: in jsdom (misure tutte a zero) non ha senso.
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
})
afterEach(() => { globalThis.funzioniSpente = undefined; document.title = '' })

const Landing = (await import('../Landing')).default
const monta = () => render(<MemoryRouter><Landing /></MemoryRouter>)

describe('Landing e registrazione aperta', () => {
  it('spenta: i testi di sempre, su invito, «Accedi» porta a /login', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    monta()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('L\'app per coach Hyrox e running.')
    expect(screen.getByText(/L'accesso per i coach è su invito\./)).toBeInTheDocument()
    expect(screen.queryByText('Registrati o accedi')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Entra in PUSHFIT/ })).not.toBeInTheDocument()
    for (const link of screen.getAllByRole('link', { name: /Accedi/ })) expect(link).toHaveAttribute('href', '/login')
    expect(document.title).toBe('App per coach Hyrox e running | PUSHFIT')
    expect(screen.getByText('L\'accesso è su invito. Se hai già un account coach entri dal bottone Accedi; i tuoi atleti si registrano con il codice invito che gli mandi tu.', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('L\'app per coach di Hyrox, running e palestra')).toBeInTheDocument()
  })

  it('accesa: il bottone «Entra in PUSHFIT» porta a /registrati, niente «su invito»', async () => {
    monta()
    expect(await screen.findAllByText('Registrati o accedi')).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hyrox, corsa e palestra.')
    const entra = screen.getAllByRole('link', { name: /Entra in PUSHFIT/ })
    // In alto, nell'apertura e in chiusura.
    expect(entra).toHaveLength(3)
    for (const link of entra) expect(link).toHaveAttribute('href', '/registrati')
    expect(screen.queryByRole('link', { name: /^Accedi$/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/su invito/)).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Allenamenti Hyrox, corsa e palestra | PUSHFIT'))
    expect(screen.getByText(/crei l'account con Apple, Google o l'email/)).toBeInTheDocument()
    expect(within(document.querySelector('footer')).getByText('Hyrox, corsa e palestra: per chi si allena e per chi allena')).toBeInTheDocument()
  })
})
