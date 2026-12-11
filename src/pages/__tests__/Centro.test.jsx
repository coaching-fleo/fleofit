import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La pagina del centro per titolare e coach (piano 2 del Centro).

const stato = await vi.hoisted(async () => ({ miei: null, centro: null, classi: [], lette: [] }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => stato.miei }))
vi.mock('../../lib/centroDb', async (orig) => ({
  ...(await orig()),
  leggiCentro: vi.fn(async (id) => ({ disponibile: true, centro: stato.centro?.id === id ? stato.centro : null })),
  leggiClassi: vi.fn(async () => ({ disponibile: true, classi: stato.classi })),
  salvaClasse: vi.fn(async (r) => r),
  leggiCoachCentro: vi.fn(async () => ({ disponibile: true, coach: [{ utente_id: 'u1', ruolo: 'titolare', nome: 'Marco', cognome: 'T', email: 'm@t.it' }] })),
  leggiLezioni: vi.fn(async (c, dal, al) => { stato.lette.push([dal, al]); return { disponibile: true, lezioni: [] } }),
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
    stato.classi = []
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

describe('Centro — Classi', () => {
  beforeEach(() => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.classi = [
      { id: 'k0', nome: 'Yoga', giorni: [6], ora: '09:00:00', durata_min: 60, posti: 10, attiva: false },
      { id: 'k1', nome: 'WOD', giorni: [1, 2, 3, 4, 5], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true },
      { id: 'k2', nome: 'Hyrox', giorni: [2, 4], ora: '19:30:00', durata_min: 75, posti: 8, attiva: true },
    ]
  })

  it('le attive prima, le disattivate in fondo con «Riattiva»', async () => {
    monta('/centro/c1?scheda=classi')
    const righe = await screen.findAllByTestId('riga-classe')
    expect(righe.map(r => within(r).getByRole('heading').textContent)).toEqual(['WOD', 'Hyrox', 'Yoga'])
    expect(within(righe[0]).getByText('Lun–Ven · 07:00 · 60 min · 12 posti')).toBeInTheDocument()
    expect(within(righe[2]).getByRole('button', { name: 'Riattiva' })).toBeInTheDocument()
    expect(within(righe[0]).queryByRole('button', { name: 'Riattiva' })).toBeNull()
  })
  // 12/12/2026: la lezione singola ha una classe tutta sua, che qui non si vede.
  it('le classi delle lezioni singole non sono nella lista', async () => {
    stato.classi.push({ id: 'k9', nome: 'Open gym di Natale', giorni: [], ora: '10:00:00', durata_min: 90, posti: 20, attiva: true, singola: true })
    monta('/centro/c1?scheda=classi')
    const righe = await screen.findAllByTestId('riga-classe')
    expect(righe.map(r => within(r).getByRole('heading').textContent)).toEqual(['WOD', 'Hyrox', 'Yoga'])
    expect(screen.queryByText('Open gym di Natale')).toBeNull()
  })
  it('«Nuova classe» apre il foglio', async () => {
    monta('/centro/c1?scheda=classi')
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova classe' }))
    expect(screen.getByRole('dialog', { name: 'Nuova classe' })).toBeInTheDocument()
  })
  it('il coach non ha la scheda Coach, il titolare sì', async () => {
    monta('/centro/c1')
    expect(await screen.findByRole('button', { name: 'Classi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Coach' })).toBeNull()
  })
  it('il titolare ha anche la scheda Coach', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'titolare' }]
    monta('/centro/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Coach' }))
    expect(await screen.findByLabelText('Email del coach')).toBeInTheDocument()
    expect(await screen.findByText('Tu')).toBeInTheDocument()
  })
})

describe('Centro — Settimana', () => {
  it('di partenza la settimana del giorno chiesto nel link', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.lette = []
    monta('/centro/c1?giorno=2026-12-10')
    await vi.waitFor(() => expect(stato.lette[0]).toEqual(['2026-12-07', '2026-12-13']))
    expect(await screen.findByRole('button', { name: 'Seleziona' })).toBeInTheDocument()
  })
})
