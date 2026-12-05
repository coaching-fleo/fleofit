import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// L'admin crea i centri da Impostazioni (piano 2 del Centro, Task 8).

const db = await vi.hoisted(async () => ({ centri: [], crea: null }))
vi.mock('../../../lib/centroDb', () => ({
  leggiCentriAdmin: vi.fn(async () => ({ disponibile: true, centri: db.centri })),
  creaCentro: (...a) => db.crea(...a),
}))
const aptica = await vi.hoisted(async () => ({ successi: 0 }))
vi.mock('../../../lib/aptica', () => ({ battito: () => {}, vibraScelta: () => {}, vibraErrore: () => {}, vibraSuccesso: () => { aptica.successi++ } }))
const FoglioCentri = (await import('../FoglioCentri')).default

const monta = () => render(
  <MemoryRouter initialEntries={['/settings']}>
    <Routes>
      <Route path="/settings" element={<FoglioCentri onChiudi={vi.fn()} />} />
      <Route path="/centro/:id" element={<p>pagina centro</p>} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  db.centri = [{ id: 'c1', nome: 'CrossFit Torino', titolare_id: 't' }]
  db.crea = vi.fn(async () => 'c2')
  aptica.successi = 0
})

const nuovo = async (nome, email) => {
  await userEvent.click(await screen.findByRole('button', { name: 'Nuovo centro' }))
  if (nome) await userEvent.type(screen.getByLabelText('Nome del centro'), nome)
  if (email) await userEvent.type(screen.getByLabelText('Email del titolare'), email)
  await userEvent.click(screen.getByRole('button', { name: 'Crea il centro' }))
}

describe('FoglioCentri', () => {
  it('elenca i centri e ne apre uno', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /CrossFit Torino/ }))
    expect(screen.getByText('pagina centro')).toBeInTheDocument()
  })
  it('senza nome non crea', async () => {
    monta()
    await nuovo('', 'tit@prova.it')
    expect(db.crea).not.toHaveBeenCalled()
  })
  it('creato: compare nell\'elenco, con la vibrazione', async () => {
    monta()
    db.centri = [...db.centri, { id: 'c2', nome: 'Studio Due', titolare_id: 'x' }]
    await nuovo('Studio Due', 'tit@prova.it')
    expect(db.crea).toHaveBeenCalledWith('Studio Due', 'tit@prova.it')
    expect(await screen.findByRole('button', { name: /Studio Due/ })).toBeInTheDocument()
    expect(aptica.successi).toBe(1)
  })
  it('account non trovato', async () => {
    db.crea = vi.fn(async () => { throw new Error('account non trovato') })
    monta()
    await nuovo('Studio Due', 'nessuno@prova.it')
    expect(await screen.findByRole('alert')).toHaveTextContent('Nessun account con questa email: il titolare deve prima registrarsi a PUSHFIT.')
  })
  it('non autorizzato (anche l\'account demo)', async () => {
    db.crea = vi.fn(async () => { throw new Error('non autorizzato') })
    monta()
    await nuovo('Studio Due', 'tit@prova.it')
    expect(await screen.findByRole('alert')).toHaveTextContent('Solo un admin può creare un centro.')
  })
})
