import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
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
    centri.miei = []
    // Gli scheletri hanno i loro test in fondo: qui l'interruttore è spento.
    globalThis.funzioniSpente = ['scheletri']
    sk.risposta = { disponibile: true, scheletri: [] }
  })

  it('il menù: Archivio, Modelli, poi gli extra accesi', async () => {
    monta()
    expect(screen.getByRole('heading', { name: 'Libreria' })).toBeInTheDocument()
    await screen.findByRole('button', { name: 'Scarpe da corsa' })
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Scarpe da corsa'])
  })
  it('tutti gli extra spenti: restano Archivio e Modelli', () => {
    dati.extra = []
    monta()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report'])
  })
  it('mentre si leggono gli interruttori: le voci fisse ci sono già', () => {
    dati.extra = null
    monta()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report'])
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
  it('senza riga viva: la descrizione del coach', async () => {
    monta()
    expect(await screen.findByText('Il catalogo dei modelli')).toBeInTheDocument()
  })
  it('l\'atleta non ha la Libreria: torna alla Home', () => {
    monta('athlete')
    expect(screen.getByText('home')).toBeInTheDocument()
  })
  it('il Cestino, dopo Modelli, con quanti workout contiene', async () => {
    cestino.risposta = { disponibile: true, righe: [{ id: 'c1' }, { id: 'c2' }] }
    monta()
    expect(await screen.findByText('2 workout')).toBeInTheDocument()
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Cestino', 'Scarpe da corsa'])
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
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Scarpe da corsa'])
  })

  it('il centro di chi ci lavora: dopo Modelli, prima del Cestino, col suo nome', async () => {
    centri.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    cestino.risposta = { disponibile: true, righe: [] }
    monta()
    await screen.findByText('Vuoto')
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'CrossFit Torino', 'Cestino', 'Scarpe da corsa'])
    expect(screen.getByText('Classi e lezioni del centro')).toBeInTheDocument()
    await userEvent.click(screen.getByText('CrossFit Torino'))
    expect(screen.getByText('pagina centro')).toBeInTheDocument()
  })
  it('due centri: la voce «Centri» porta alla scelta', async () => {
    centri.miei = [{ id: 'c1', nome: 'A', ruolo: 'coach' }, { id: 'c2', nome: 'B', ruolo: 'titolare' }]
    monta()
    await userEvent.click(await screen.findByText('Centri'))
    expect(screen.getByText('pagina centri')).toBeInTheDocument()
  })
  it('nessun centro: niente voce', async () => {
    centri.miei = []
    monta()
    await screen.findByRole('button', { name: 'Scarpe da corsa' })
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Scarpe da corsa'])
  })
  // Review UX del 20/12/2026: le voci lette arrivano tutte insieme, in coda.
  // Finché i centri non sono letti non compaiono nemmeno Cestino ed extra.
  it('centri non ancora letti: solo le voci fisse, niente che poi si sposti', async () => {
    centri.miei = null
    cestino.risposta = { disponibile: true, righe: [] }
    monta()
    await new Promise(r => setTimeout(r, 20))
    expect(voci()).toEqual(['Archivio', 'Modelli', 'Report'])
  })

  // Scheletri (16/12/2026): una voce dopo Modelli, solo con l'interruttore acceso.
  // Dal 18/12/2026 le settimane (erano gli Scheletri) stanno dentro Modelli:
  // nessuna voce a sé, la riga di Modelli lo dice.
  describe('Settimane dentro Modelli', () => {
    beforeEach(() => { globalThis.funzioniSpente = [] })

    it('acceso: niente voce Scheletri, Modelli dice «Sezioni, allenamenti e settimane»', async () => {
      monta()
      expect(await screen.findByText('Sezioni, allenamenti e settimane')).toBeInTheDocument()
      await screen.findByRole('button', { name: 'Scarpe da corsa' })
      expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Scarpe da corsa'])
      expect(elencoScheletri).not.toHaveBeenCalled()
    })
    it('spento: Modelli dice solo «Sezioni e allenamenti salvati»', async () => {
      globalThis.funzioniSpente = ['scheletri']
      monta()
      await new Promise(r => setTimeout(r, 30))
      expect(screen.getByText('Sezioni e allenamenti salvati')).toBeInTheDocument()
      expect(voci()).toEqual(['Archivio', 'Modelli', 'Report', 'Scarpe da corsa'])
    })
  })
})
