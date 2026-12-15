import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La sezione Challenge col VERO challengeDb (solo il client Supabase è finto):
// rete giù non è «tabelle assenti». Senza rete la pagina resta e offre «Riprova»;
// solo la funzione che non esiste nel database rimanda alla Home.

const d = await vi.hoisted(async () => ({ classifica: null, personeGiu: false }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ challenge_persone: [], 'rpc:challenge_classifica': d.classifica }),
    { erroreSu: () => (d.personeGiu ? ['challenge_persone'] : []) })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const Challenge = (await import('../Challenge')).default

function Dove() {
  const { pathname } = useLocation()
  return <p>Sei su {pathname}</p>
}
const monta = () => montaPagina(
  <Routes>
    <Route path="/challenge" element={<Challenge />} />
    <Route path="*" element={<Dove />} />
  </Routes>,
  { percorso: '/challenge?vista=classifica', rotta: '*' },
)

beforeEach(() => {
  localStorage.clear()
  d.personeGiu = false
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('Challenge senza rete', () => {
  it('la classifica non arriva (errore senza codice): la pagina resta, con «Riprova»', async () => {
    d.classifica = { error: { message: 'Failed to fetch' } }
    d.personeGiu = true
    monta()
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a caricare la classifica')
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
    expect(screen.queryByText(/Sei su/)).toBeNull()
    // Anche la propria scelta non si legge: la carta non c'è, nessun rimando.
    expect(screen.queryByRole('radiogroup', { name: 'Come compari' })).toBeNull()
  })

  it('torna la rete: «Riprova» rilegge classifica e propria scelta', async () => {
    d.classifica = { error: { message: 'Failed to fetch' } }
    d.personeGiu = true
    monta()
    await screen.findByRole('alert')
    d.classifica = [{ posizione: 1, chiave: 'k1', nome: 'Mario R.', tempo_ms: 401000, ospite: false, mio: false }]
    d.personeGiu = false
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Mario R.')).toBeInTheDocument()
    expect(await screen.findByRole('radiogroup', { name: 'Come compari' })).toBeInTheDocument()
  })

  it('la funzione non esiste nel database: Home', async () => {
    d.classifica = { error: { code: 'PGRST202', message: 'not found' } }
    monta()
    expect(await screen.findByText('Sei su /')).toBeInTheDocument()
  })
})
