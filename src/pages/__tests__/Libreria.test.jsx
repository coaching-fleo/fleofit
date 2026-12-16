import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { Footprints } from 'lucide-react'
import { montaPagina } from '../../test/montaPagina'

// La Libreria del coach (12/11/2026, richiesta del committente): la voce della
// barra apre un MENÙ, non l'archivio. Voci fisse Archivio e Modelli, poi un
// extra per ogni interruttore acceso (dal registro src/lib/extra.js).

const dati = await vi.hoisted(async () => ({ extra: [], aperti: new Set(), riga: null }))
const scarpe = {
  id: 'scarpe', nome: 'Scarpe da corsa', icona: Footprints, interruttore: 'scarpe', rotta: '/scarpe',
  ruoli: ['athlete', 'coach'], descrizione: { athlete: 'I km delle tue scarpe', coach: 'Il catalogo dei modelli' },
  stato: () => Promise.resolve(async () => dati.riga),
}
vi.mock('../../useExtra', () => ({ useExtra: () => dati.extra }))
const cestino = await vi.hoisted(async () => ({ risposta: { disponibile: false, righe: [] } }))
vi.mock('../../lib/cestinoDb', () => ({ elencoCestino: () => Promise.resolve(cestino.risposta) }))
vi.mock('../../useAvvisiExtra', () => ({
  useAvvisiExtra: () => ({ primo: null, altri: 0, aperti: dati.aperti, chiudi: () => {} }),
}))

const sk = await vi.hoisted(async () => ({ risposta: { disponibile: true, scheletri: [] } }))
vi.mock('../../lib/scheletriDb', () => ({ elencoScheletri: vi.fn(() => Promise.resolve(sk.risposta)) }))
const { elencoScheletri } = await import('../../lib/scheletriDb')

const centri = await vi.hoisted(async () => ({ miei: null }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => centri.miei }))

const Libreria = (await import('../Libreria')).default

const monta = (role = 'coach') => montaPagina(
  <Routes>
    <Route path="/libreria" element={<Libreria />} />
    <Route path="/archive" element={<p>pagina archivio</p>} />
    <Route path="/modelli" element={<p>pagina modelli</p>} />
    <Route path="/scarpe" element={<p>pagina scarpe</p>} />
    <Route path="/cestino" element={<p>pagina cestino</p>} />
    <Route path="/centro" element={<p>pagina centri</p>} />
    <Route path="/centro/:id" element={<p>pagina centro</p>} />
    <Route path="/scheletri" element={<p>pagina scheletri</p>} />
    <Route path="/" element={<p>home</p>} />
  </Routes>,
  { role, percorso: '/libreria', rotta: '*' },
)
const voci = () => screen.getAllByRole('button').map(b => b.getAttribute('aria-label') || b.querySelector('p')?.textContent)

describe('Libreria', () => {
  beforeEach(() => {
    dati.extra = [scarpe]; dati.aperti = new Set(); dati.riga = null
    cestino.risposta = { disponibile: false, righe: [] }
    centri.miei = null
    // Gli scheletri hanno i loro test in fondo: qui l'interruttore è spento.
    globalThis.funzioniSpente = ['scheletri']
    sk.risposta = { disponibile: true, scheletri: [] }
  })

  it('il menù: Archivio, Modelli, poi gli extra accesi', () => {
    monta()
    expect(screen.getByRole('heading', { name: 'Libreria' })).toBeInTheDocument()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Scarpe da corsa'])
  })
  it('tutti gli extra spenti: restano Archivio e Modelli', () => {
    dati.extra = []
    monta()
    expect(voci()).toEqual(['Archivio', 'Modelli'])
  })
  it('mentre si leggono gli interruttori: le voci fisse ci sono già', () => {
    dati.extra = null
    monta()
    expect(voci()).toEqual(['Archivio', 'Modelli'])
  })
  it('ogni voce apre la sua pagina', async () => {
    monta()
    await userEvent.click(screen.getByText('Archivio'))
    expect(screen.getByText('pagina archivio')).toBeInTheDocument()
  })
  it('Modelli apre i modelli', async () => {
    monta()
    await userEvent.click(screen.getByText('Modelli'))
    expect(screen.getByText('pagina modelli')).toBeInTheDocument()
  })
  it('l\'extra: riga viva, pallino con un avviso, tocco alla sua pagina', async () => {
    dati.riga = '12 modelli'
    dati.aperti = new Set(['scarpe'])
    monta()
    expect(await screen.findByText('12 modelli')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Scarpe da corsa, novità' }))
    expect(screen.getByText('pagina scarpe')).toBeInTheDocument()
  })
  it('senza riga viva: la descrizione del coach', () => {
    monta()
    expect(screen.getByText('Il catalogo dei modelli')).toBeInTheDocument()
  })
  it('l\'atleta non ha la Libreria: torna alla Home', () => {
    monta('athlete')
    expect(screen.getByText('home')).toBeInTheDocument()
  })
  it('il Cestino, dopo Modelli, con quanti workout contiene', async () => {
    cestino.risposta = { disponibile: true, righe: [{ id: 'c1' }, { id: 'c2' }] }
    monta()
    expect(await screen.findByText('2 workout')).toBeInTheDocument()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Cestino', 'Scarpe da corsa'])
    await userEvent.click(screen.getByText('Cestino'))
    expect(screen.getByText('pagina cestino')).toBeInTheDocument()
  })
  it('il Cestino vuoto lo dice', async () => {
    cestino.risposta = { disponibile: true, righe: [] }
    monta()
    expect(await screen.findByText('Vuoto')).toBeInTheDocument()
  })
  it('senza la tabella del cestino la voce non c\'è', async () => {
    monta()
    await new Promise(r => setTimeout(r, 0))
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Scarpe da corsa'])
  })

  it('il centro di chi ci lavora: dopo Modelli, prima del Cestino, col suo nome', async () => {
    centri.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    cestino.risposta = { disponibile: true, righe: [] }
    monta()
    await screen.findByText('Vuoto')
    expect(voci()).toEqual(['Archivio', 'Modelli', 'CrossFit Torino', 'Cestino', 'Scarpe da corsa'])
    expect(screen.getByText('Classi e lezioni del centro')).toBeInTheDocument()
    await userEvent.click(screen.getByText('CrossFit Torino'))
    expect(screen.getByText('pagina centro')).toBeInTheDocument()
  })
  it('due centri: la voce «Centri» porta alla scelta', async () => {
    centri.miei = [{ id: 'c1', nome: 'A', ruolo: 'coach' }, { id: 'c2', nome: 'B', ruolo: 'titolare' }]
    monta()
    await userEvent.click(screen.getByText('Centri'))
    expect(screen.getByText('pagina centri')).toBeInTheDocument()
  })
  it('nessun centro, o non ancora letto: niente voce', () => {
    centri.miei = []
    monta()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Scarpe da corsa'])
  })

  // Scheletri (16/12/2026): una voce dopo Modelli, solo con l'interruttore acceso.
  describe('Scheletri', () => {
    beforeEach(() => { globalThis.funzioniSpente = [] })

    it('acceso: la voce dopo Modelli, con quanti scheletri ci sono, e porta alla lista', async () => {
      sk.risposta = { disponibile: true, scheletri: [{ id: 's1' }, { id: 's2' }, { id: 's3' }] }
      monta()
      expect(await screen.findByText('3 scheletri')).toBeInTheDocument()
      expect(voci()).toEqual(['Archivio', 'Modelli', 'Scheletri', 'Scarpe da corsa'])
      await userEvent.click(screen.getByText('Scheletri'))
      expect(screen.getByText('pagina scheletri')).toBeInTheDocument()
    })
    it('nessuno scheletro: «Le tue settimane tipo»', async () => {
      monta()
      expect(await screen.findByText('Le tue settimane tipo')).toBeInTheDocument()
    })
    it('spento: niente voce', async () => {
      globalThis.funzioniSpente = ['scheletri']
      monta()
      // L'interruttore si legge in modo asincrono: qualche giro perché arrivi.
      await new Promise(r => setTimeout(r, 30))
      expect(elencoScheletri).not.toHaveBeenCalled()
      expect(voci()).toEqual(['Archivio', 'Modelli', 'Scarpe da corsa'])
    })
    it('senza la tabella: niente voce', async () => {
      sk.risposta = { disponibile: false, scheletri: [] }
      monta()
      await waitFor(() => expect(elencoScheletri).toHaveBeenCalled())
      await new Promise(r => setTimeout(r, 0))
      expect(voci()).toEqual(['Archivio', 'Modelli', 'Scarpe da corsa'])
    })
  })
})
