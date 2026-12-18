import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'

// La barra in alto del desktop (spec 2026-11-12 §1): la voce «Extra» al posto
// di «Scarpe», solo con almeno un extra acceso.

const dati = await vi.hoisted(async () => ({ extra: [], centri: [] }))
vi.mock('../../useExtra', () => ({ useExtra: () => dati.extra }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => dati.centri }))

const BarraAlta = (await import('../BarraAlta')).default

describe('BarraAlta ed Extra', () => {
  beforeEach(() => { dati.extra = []; dati.centri = [] })

  it('con un extra acceso c\'è «Extra», non «Scarpe»', () => {
    dati.extra = [{ id: 'scarpe' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.getByRole('link', { name: 'Extra' })).toHaveAttribute('href', '/extra')
    expect(screen.queryByRole('link', { name: 'Scarpe' })).toBeNull()
  })
  it('tutto spento, o mentre si legge: niente voce', () => {
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.queryByRole('link', { name: 'Extra' })).toBeNull()
    dati.extra = null
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.queryByRole('link', { name: 'Extra' })).toBeNull()
  })

  // Il Centro (piano 2): sul desktop la Libreria non c'è, la voce sta qui.
  it('un centro solo: la voce porta il suo nome e apre il centro', () => {
    dati.centri = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'coach' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.getByRole('link', { name: 'CrossFit Demo' })).toHaveAttribute('href', '/centro/c1')
  })
  // 10/12/2026: il box subito dopo «Home», mai nel menu «Altro».
  it('il box è la seconda voce, subito dopo Home', () => {
    dati.centri = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'coach' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    const voci = within(screen.getByRole('navigation', { name: 'Navigazione principale' })).getAllByRole('link').map(l => l.textContent)
    expect(voci.slice(0, 3)).toEqual(['Home', 'CrossFit Demo', 'Calendario'])
  })
  // 10/12/2026: il titolare ha il box come Home; dopo «Home» le altre parti del box.
  it('il titolare: dopo Home vengono Classi · Iscritti · Coach del box, e le voci rare vanno in «Altro»', () => {
    dati.centri = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'titolare' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    const nav = screen.getByRole('navigation', { name: 'Navigazione principale' })
    const voci = within(nav).getAllByRole('link').map(l => l.textContent)
    expect(voci.slice(0, 5)).toEqual(['Home', 'Classi', 'Iscritti', 'Coach', 'Calendario'])
    expect(screen.getByRole('link', { name: 'Iscritti' })).toHaveAttribute('href', '/centro/c1?scheda=atleti')
    expect(screen.queryByRole('link', { name: 'CrossFit Demo' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Messaggi' })).toBeNull()
    expect(within(nav).getByRole('button', { name: /Altro/ })).toBeInTheDocument()
  })
  it('più centri: «Centri», alla scelta', () => {
    dati.centri = [{ id: 'c1', nome: 'A', ruolo: 'coach' }, { id: 'c2', nome: 'B', ruolo: 'coach' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.getByRole('link', { name: 'Centri' })).toHaveAttribute('href', '/centro')
  })
  it('nessun centro, o mentre si legge: niente voce', () => {
    montaPagina(<BarraAlta />, { role: 'coach' })
    dati.centri = null
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.queryByRole('link', { name: /Centr/ })).toBeNull()
  })

  // Scheletri (16/12/2026): sul desktop la Libreria non c'è, la voce sta qui.
  // Dal 18/12/2026 le settimane stanno dentro Modelli: nessuna voce a sé.
  it('scheletri accesi: niente voce «Scheletri», c\'è Modelli', async () => {
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(await screen.findByRole('link', { name: 'Modelli' })).toHaveAttribute('href', '/modelli')
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('link', { name: 'Scheletri' })).toBeNull()
  })
  it('scheletri spenti: niente voce', async () => {
    globalThis.funzioniSpente = ['scheletri']
    montaPagina(<BarraAlta />, { role: 'coach' })
    await new Promise(r => setTimeout(r, 30))
    expect(screen.queryByRole('link', { name: 'Scheletri' })).toBeNull()
  })
  it('niente più «Analisi»: sta dentro il Report (17/12/2026)', () => {
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.queryByRole('link', { name: 'Analisi' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Report' })).toBeInTheDocument()
  })
})
