import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La pagina del centro per titolare e coach (piano 2 del Centro).

const stato = await vi.hoisted(async () => ({ miei: null, centro: null }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => stato.miei }))
vi.mock('../../lib/centroDb', async (orig) => ({
  ...(await orig()),
  leggiCentro: vi.fn(async (id) => ({ disponibile: true, centro: stato.centro?.id === id ? stato.centro : null })),
  leggiClassi: vi.fn(async () => ({ disponibile: true, classi: [] })),
  leggiLezioni: vi.fn(async () => ({ disponibile: true, lezioni: [] })),
}))

const Centro = (await import('../Centro')).default

const monta = (percorso, role = 'coach') => montaPagina(
  <Routes>
    <Route path="/centro" element={<Centro />} />
    <Route path="/centro/:id" element={<Centro />} />
    <Route path="/libreria" element={<p>libreria</p>} />
  </Routes>,
  { role, percorso, rotta: '*' },
)

describe('Centro — ingresso', () => {
  beforeEach(() => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
  })

  it('il mio centro: la testata col suo nome', async () => {
    monta('/centro/c1')
    expect(await screen.findByRole('heading', { name: 'CrossFit Torino' })).toBeInTheDocument()
  })
  it('un centro non mio, da coach: torna alla Libreria (anche se il database lo mostrasse)', async () => {
    stato.centro = { id: 'c9', nome: 'Palestra Altra', titolare_id: 'x' }
    monta('/centro/c9')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
  it('l\'admin entra in ogni centro', async () => {
    stato.miei = []
    stato.centro = { id: 'c9', nome: 'Palestra Altra', titolare_id: 'x' }
    monta('/centro/c9', 'admin')
    expect(await screen.findByRole('heading', { name: 'Palestra Altra' })).toBeInTheDocument()
  })
  it('l\'admin su un centro che non esiste: Libreria', async () => {
    stato.miei = []
    monta('/centro/c9', 'admin')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
  it('mentre non si sa ancora quali centri: niente', () => {
    stato.miei = null
    const { container } = monta('/centro/c1')
    expect(container.textContent).toBe('')
  })
  it('/centro con un centro solo va dritto lì', async () => {
    monta('/centro')
    expect(await screen.findByRole('heading', { name: 'CrossFit Torino' })).toBeInTheDocument()
  })
  it('/centro con più centri: si sceglie', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }, { id: 'c2', nome: 'Studio Due', ruolo: 'titolare' }]
    monta('/centro')
    expect(await screen.findByRole('button', { name: /Studio Due/ })).toBeInTheDocument()
  })
  it('/centro senza centri: Libreria', async () => {
    stato.miei = []
    monta('/centro')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
})
