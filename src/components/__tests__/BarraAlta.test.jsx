import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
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
    dati.centri = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'titolare' }]
    montaPagina(<BarraAlta />, { role: 'coach' })
    expect(screen.getByRole('link', { name: 'CrossFit Demo' })).toHaveAttribute('href', '/centro/c1')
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
})
