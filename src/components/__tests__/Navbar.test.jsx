import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'

// La barra e gli Extra (spec 2026-11-12 §1). Dal 03/12/2026 l'atleta non ha più
// la voce Extra: le Scarpe stanno nel profilo; il coach ha «Libreria» al posto di
// «Archivio», senza pallino.

const dati = await vi.hoisted(async () => ({ extra: [], aperti: new Set() }))
vi.mock('../../useExtra', () => ({ useExtra: () => dati.extra }))
const centro = await vi.hoisted(async () => ({ info: { tipo: 'personal', centri: [] } }))
vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => centro.info }))
const avvisi = vi.hoisted(() => ({ chiamate: 0 }))
vi.mock('../../useAvvisiExtra', () => ({
  useAvvisiExtra: () => { avvisi.chiamate += 1; return { primo: null, altri: 0, aperti: dati.aperti, chiudi: () => {} } },
}))

const Navbar = (await import('../Navbar')).default

const voci = () => within(screen.getByRole('navigation', { name: 'Navigazione principale' }))
  .getAllByRole('link').map(l => l.getAttribute('aria-label') || l.textContent)

describe('Navbar ed Extra', () => {
  beforeEach(() => { dati.extra = []; dati.aperti = new Set(); avvisi.chiamate = 0; centro.info = { tipo: 'personal', centri: [] } })

  // Il Centro (piano 3, spec §6.3): l'atleta solo centro ha Centro · Storico · Profilo.
  it('atleta solo centro: Centro, Storico, Profilo', () => {
    centro.info = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'CrossFit Demo' }] }
    montaPagina(<Navbar />)
    expect(voci()).toEqual(['Centro', 'Storico', 'Profilo'])
    expect(screen.getByRole('link', { name: 'Centro' })).toHaveAttribute('href', '/')
  })
  it('atleta centro + personal, o mentre si legge: la barra di oggi', () => {
    centro.info = { tipo: 'entrambi', centri: [{ id: 'c1', nome: 'X' }] }
    const { unmount } = montaPagina(<Navbar />)
    expect(voci()).toEqual(['Home', 'Storico', 'Calendario', 'Profilo'])
    unmount()
    centro.info = null
    montaPagina(<Navbar />)
    expect(voci()).toContain('Calendario')
  })

  it('atleta, tutto spento: quattro voci', () => {
    montaPagina(<Navbar />)
    expect(voci()).toEqual(['Home', 'Storico', 'Calendario', 'Profilo'])
  })
  it('atleta, mentre si legge: niente voce Extra', () => {
    dati.extra = null
    montaPagina(<Navbar />)
    expect(voci()).toEqual(['Home', 'Storico', 'Calendario', 'Profilo'])
  })
  it('🔴 atleta, un extra acceso con un avviso: niente voce Extra (03/12/2026, le Scarpe stanno nel profilo)', () => {
    dati.extra = [{ id: 'scarpe', rotta: '/scarpe' }]
    dati.aperti = new Set(['scarpe'])
    montaPagina(<Navbar />)
    expect(voci()).toEqual(['Home', 'Storico', 'Calendario', 'Profilo'])
  })
  it('atleta dentro le Scarpe: Profilo resta acceso', () => {
    montaPagina(<Navbar />, { percorso: '/scarpe/3' })
    expect(screen.getByRole('link', { name: 'Profilo' })).toHaveClass('text-brand')
  })
  it('atleta dentro la PUSHFIT CHALLENGE: Profilo resta acceso (la riga sta nel profilo)', () => {
    montaPagina(<Navbar />, { percorso: '/challenge' })
    expect(screen.getByRole('link', { name: 'Profilo' })).toHaveClass('text-brand')
  })
  it('coach: «Libreria» su /archive, senza pallino anche con avvisi', () => {
    dati.extra = [{ id: 'scarpe' }]
    dati.aperti = new Set(['scarpe'])
    montaPagina(<Navbar />, { role: 'coach' })
    expect(screen.getByRole('link', { name: 'Libreria' })).toHaveAttribute('href', '/libreria')
    expect(screen.queryByText('Archivio')).toBeNull()
    expect(screen.queryByRole('link', { name: /novità/ })).toBeNull()
  })
  it('coach: «Libreria» resta accesa dentro le sue voci (archivio, modelli, scheletri, un extra)', () => {
    dati.extra = [{ id: 'scarpe', rotta: '/scarpe' }]
    for (const percorso of ['/archive', '/modelli', '/scarpe/modello/3', '/scheletri', '/scheletri/sk-1']) {
      const { unmount } = montaPagina(<Navbar />, { role: 'coach', percorso })
      expect(screen.getByRole('link', { name: 'Libreria' })).toHaveClass('text-brand')
      unmount()
    }
    montaPagina(<Navbar />, { role: 'coach', percorso: '/calendar' })
    expect(screen.getByRole('link', { name: 'Libreria' })).not.toHaveClass('text-brand')
  })
  // Il builder di una seduta dello scheletro (18/12/2026): la barra copriva
  // «Salva workout» e invitava a uscire perdendo la seduta. Lì non c'è, e la
  // pagina non le riserva spazio (classe `senza-navbar` su <html>).
  it('🔴 coach nel builder di una seduta dello scheletro: niente barra, niente spazio per lei', () => {
    const { unmount } = montaPagina(<Navbar />, { role: 'coach', percorso: '/create?bozza_scheletro=sk-1&voce=2', rotta: '/create' })
    expect(screen.queryByRole('navigation', { name: 'Navigazione principale' })).toBeNull()
    expect(document.documentElement).toHaveClass('senza-navbar')
    unmount()
    expect(document.documentElement).not.toHaveClass('senza-navbar')
  })
  it('coach nel builder normale: la barra c\'è', () => {
    montaPagina(<Navbar />, { role: 'coach', percorso: '/create', rotta: '/create' })
    expect(screen.getByRole('navigation', { name: 'Navigazione principale' })).toBeInTheDocument()
    expect(document.documentElement).not.toHaveClass('senza-navbar')
  })
  it('coach: la barra non legge gli avvisi (non li mostra)', () => {
    dati.extra = [{ id: 'scarpe' }]
    montaPagina(<Navbar />, { role: 'coach' })
    expect(avvisi.chiamate).toBe(0)
  })
})
