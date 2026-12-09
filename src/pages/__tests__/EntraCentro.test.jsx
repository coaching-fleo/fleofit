import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// «Vuoi entrare in …?» (piano 4, Task 4): chi ha già l'account e tocca il
// link del centro con l'app aperta. Il codice resta nel link.

const ctrl = await vi.hoisted(async () => ({ info: null, guasto: null, entra: null, membro: true, errori: [], azzerato: 0 }))
vi.mock('../../lib/centroDb', () => ({ infoInvito: vi.fn(async () => { if (ctrl.guasto) throw ctrl.guasto; return ctrl.info }) }))
vi.mock('../../lib/invitoCentro', () => ({ entraConCodice: vi.fn(async () => ctrl.entra), sonoAtletaDelCentro: vi.fn(async () => ctrl.membro) }))
vi.mock('../../supabaseClient', () => ({ supabase: {} }))
vi.mock('../../lib/iscrizione', () => ({
  leggiCodiceCoach: vi.fn(async () => ({ stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] })),
  collegaCoach: vi.fn(),
}))
vi.mock('../../useCentroAtleta', () => ({ azzeraCentroAtleta: () => { ctrl.azzerato++ } }))
vi.mock('../../lib/alert', () => ({ mostraErrore: (m) => ctrl.errori.push(m), mostraSuccesso: () => {}, mostraAlert: () => {} }))

const { entraConCodice } = await import('../../lib/invitoCentro')
const EntraCentro = (await import('../EntraCentro')).default

function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}${l.search}`}</p> }
const apri = (role = 'athlete', extra = {}) => montaPagina(
  <Routes>
    <Route path="/entra-centro/:codice" element={<EntraCentro />} />
    <Route path="*" element={<Dove />} />
  </Routes>, { percorso: '/entra-centro/ABCD2345', rotta: '*', role, contesto: extra })

beforeEach(() => {
  ctrl.info = { centro: 'CrossFit Demo', valido: true }
  ctrl.guasto = null
  ctrl.membro = true
  localStorage.clear()
  globalThis.funzioniSpente = undefined
  ctrl.entra = null
  ctrl.errori = []
  ctrl.azzerato = 0
  vi.clearAllMocks()
})

describe('Vuoi entrare nel centro?', () => {
  it('invito valido: chiede, «Entra» fa entrare una volta e porta al centro', async () => {
    ctrl.entra = 'c1'
    apri()
    expect(await screen.findByText('Vuoi entrare in CrossFit Demo?')).toBeInTheDocument()
    expect(entraConCodice).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Entra' }))
    expect(await screen.findByText('qui /mio-centro?centro=c1')).toBeInTheDocument()
    expect(entraConCodice).toHaveBeenCalledTimes(1)
    expect(entraConCodice).toHaveBeenCalledWith('ABCD2345')
    expect(ctrl.azzerato).toBe(1)
  })

  it('«Non ora» torna alla Home senza entrare', async () => {
    apri()
    await userEvent.click(await screen.findByRole('button', { name: 'Non ora' }))
    expect(await screen.findByText('qui /')).toBeInTheDocument()
    expect(entraConCodice).not.toHaveBeenCalled()
  })

  it('il codice rimasto in sospeso sul dispositivo si toglie: il cancello non lo riscatta di nascosto', async () => {
    localStorage.setItem('pushfit_invite_code', 'ABCD2345')
    apri()
    await userEvent.click(await screen.findByRole('button', { name: 'Non ora' }))
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
  })

  it('«Entra» che non riesce: lo dice e resta', async () => {
    apri()
    await userEvent.click(await screen.findByRole('button', { name: 'Entra' }))
    expect(ctrl.errori).toEqual(['Non sono riuscito a farti entrare. Controlla la connessione e riprova.'])
    expect(screen.getByText('Vuoi entrare in CrossFit Demo?')).toBeInTheDocument()
  })

  it('non è un invito del centro, con la registrazione aperta: apre il foglio del coach', async () => {
    ctrl.info = null
    apri()
    expect(await screen.findByText(/Vuoi farti seguire da/)).toHaveTextContent('Mario Rossi')
    expect(screen.queryByText(/^qui /)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(await screen.findByText('qui /')).toBeInTheDocument()
  })

  it('il cancello ha già tenuto questo codice (apre App.jsx): qui alla Home, niente doppio foglio', async () => {
    ctrl.info = null
    apri('athlete', { codiceCoachInAttesa: 'ABCD2345' })
    expect(await screen.findByText('qui /')).toBeInTheDocument()
    expect(screen.queryByText(/Vuoi farti seguire da/)).toBeNull()
  })

  it('non è un invito del centro, interruttore spento: alla Home come oggi, senza foglio', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    ctrl.info = null
    apri()
    expect(await screen.findByText('qui /')).toBeInTheDocument()
    expect(screen.queryByText(/Vuoi farti seguire da/)).toBeNull()
  })

  it('non è un invito del centro: alla Home', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    ctrl.info = null
    apri()
    expect(await screen.findByText('qui /')).toBeInTheDocument()
  })

  it('già usato da lui: dritto nel centro', async () => {
    ctrl.info = { centro: 'CrossFit Demo', valido: false }
    ctrl.entra = 'c1'
    apri()
    expect(await screen.findByText('qui /mio-centro?centro=c1')).toBeInTheDocument()
  })

  it('già usato da un altro: lo dice', async () => {
    ctrl.info = { centro: 'CrossFit Demo', valido: false }
    apri()
    expect(await screen.findByText('Questo invito è già stato usato.')).toBeInTheDocument()
    expect(screen.getByText('Chiedi a CrossFit Demo un link nuovo.')).toBeInTheDocument()
  })

  it('un coach non entra da atleta', async () => {
    apri('coach')
    expect(await screen.findByText('Gli inviti del centro sono per gli atleti.')).toBeInTheDocument()
    expect(entraConCodice).not.toHaveBeenCalled()
  })

  it('tolto dal centro, riapre il suo vecchio link: non lo manda in un centro dove non è', async () => {
    ctrl.info = { centro: 'CrossFit Demo', valido: false }
    ctrl.entra = 'c1'
    ctrl.membro = false
    apri()
    expect(await screen.findByText('Questo invito è già stato usato.')).toBeInTheDocument()
    expect(ctrl.azzerato).toBe(0)
  })

  it('un admin in «Visualizza come atleta» non entra da atleta', async () => {
    localStorage.setItem('adminRoleOverride', 'athlete')
    apri('athlete')
    expect(await screen.findByText('Gli inviti del centro sono per gli atleti.')).toBeInTheDocument()
    expect(entraConCodice).not.toHaveBeenCalled()
  })

  it('senza rete: lo dice e offre «Riprova», non torna alla Home in silenzio', async () => {
    ctrl.guasto = { message: 'Failed to fetch' }
    apri()
    expect(await screen.findByText('Non riesco a leggere l\'invito.')).toBeInTheDocument()
    ctrl.guasto = null
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Vuoi entrare in CrossFit Demo?')).toBeInTheDocument()
  })

  it('funzione del centro assente nel database: alla Home, come prima', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    ctrl.guasto = { code: 'PGRST202', message: 'non trovata' }
    apri()
    expect(await screen.findByText('qui /')).toBeInTheDocument()
  })
})
