import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../../test/montaPagina'
import { oggiRoma } from '../../../lib/centro'

// La scheda Atleti del centro (piano 4, Task 5): «Scadenze» in cima, «Ha
// rinnovato» con una data da oggi in avanti, «Rimuovi dal centro» dopo la
// conferma. Solo il titolare cambia le cose.

const giorno = (n) => new Date(Date.parse(`${oggiRoma()}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

const stato = await vi.hoisted(async () => ({ atleti: [], letture: 0, miei: null }))
vi.mock('../../../lib/centroDb', async (orig) => ({
  ...(await orig()),
  leggiAtletiCentro: vi.fn(async () => { stato.letture++; return { disponibile: true, atleti: stato.atleti } }),
  leggiInviti: vi.fn(async () => ({ disponibile: true, inviti: [] })),
  rinnova: vi.fn(async () => null),
  togliMembro: vi.fn(async () => null),
  leggiCentro: vi.fn(async () => ({ disponibile: true, centro: { id: 'c1', nome: 'CrossFit Demo', titolare_id: 'u1' } })),
  leggiClassi: vi.fn(async () => ({ disponibile: true, classi: [] })),
  leggiLezioni: vi.fn(async () => ({ disponibile: true, lezioni: [] })),
}))
vi.mock('../../../useMieiCentri', () => ({ useMieiCentri: () => stato.miei }))

const db = await import('../../../lib/centroDb')
const AtletiCentroUI = (await import('../AtletiCentroUI')).default
const Centro = (await import('../../../pages/Centro')).default

const centro = { id: 'c1', nome: 'CrossFit Demo' }
const monta = (titolare = true) => montaPagina(<AtletiCentroUI centro={centro} titolare={titolare} />)

beforeEach(() => {
  stato.atleti = [
    { utente_id: 'a1', nome: 'Paolo', cognome: 'Neri', scadenza: giorno(-6), stato: 'sospeso' },
    { utente_id: 'a2', nome: 'Andrea', cognome: 'Bassi', scadenza: giorno(-2), stato: 'scaduto' },
    { utente_id: 'a3', nome: 'Marco', cognome: 'Riva', scadenza: null, stato: 'attivo' },
  ]
  stato.letture = 0
  stato.miei = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'titolare' }]
  vi.clearAllMocks()
})

describe('Atleti del centro', () => {
  it('«Scadenze»: sospesi e scaduti, il sospeso con «In sospeso»; gli attivi no', async () => {
    monta()
    const scad = await screen.findByRole('region', { name: 'Scadenze' })
    expect(within(scad).getByText('Paolo Neri')).toBeInTheDocument()
    expect(within(scad).getByText('Andrea Bassi')).toBeInTheDocument()
    expect(within(scad).queryByText('Marco Riva')).toBeNull()
    expect(within(scad).getAllByText('In sospeso')).toHaveLength(1)
    const tutti = screen.getByRole('region', { name: 'Tutti gli atleti' })
    expect(within(tutti).getByText('Senza scadenza')).toBeInTheDocument()
  })

  it('«Ha rinnovato»: una data passata non si salva, da oggi in avanti sì', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Ha rinnovato, Paolo Neri' }))
    const foglio = await screen.findByRole('dialog', { name: 'Paolo Neri' })
    const campo = within(foglio).getByLabelText('Nuova scadenza')
    await userEvent.clear(campo)
    await userEvent.type(campo, giorno(-1))
    expect(within(foglio).getByRole('button', { name: 'Salva' })).toBeDisabled()
    expect(within(foglio).getByText('Scegli una data da oggi in avanti.')).toBeInTheDocument()
    await userEvent.clear(campo)
    await userEvent.type(campo, giorno(30))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva' }))
    expect(db.rinnova).toHaveBeenCalledWith('c1', 'a1', giorno(30))
    expect(stato.letture).toBe(2)
  })

  it('«Rimuovi dal centro» chiede conferma, poi toglie', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Rimuovi dal centro, Andrea Bassi' }))
    expect(db.togliMembro).not.toHaveBeenCalled()
    expect(await screen.findByText('Rimuovere Andrea Bassi?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rimuovi' }))
    expect(db.togliMembro).toHaveBeenCalledWith('c1', 'a2')
  })

  it('un coach del centro vede, non cambia', async () => {
    monta(false)
    await screen.findByRole('region', { name: 'Scadenze' })
    expect(screen.queryByRole('button', { name: /Ha rinnovato/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Rimuovi/ })).toBeNull()
  })

  it('nessun atleta: lo stato vuoto', async () => {
    stato.atleti = []
    monta()
    expect(await screen.findByText('Ancora nessun atleta. Invita il primo col link.')).toBeInTheDocument()
  })

  it('?scheda=atleti apre la scheda nel centro (la push ci porta qui)', async () => {
    montaPagina(<Routes><Route path="/centro/:id" element={<Centro />} /></Routes>,
      { role: 'coach', percorso: '/centro/c1?scheda=atleti', rotta: '*' })
    expect(await screen.findByRole('region', { name: 'Scadenze' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Atleti' })).toHaveAttribute('aria-pressed', 'true')
  })
})
