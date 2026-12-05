import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { montaPagina } from '../test/montaPagina'

// Chi è l'atleta del centro (piano 3, Task 2): una lettura per avvio, la
// risposta salvata per non far lampeggiare la Home, niente letture con
// l'interruttore spento o per il coach.

const ctrl = await vi.hoisted(async () => ({ accesa: true, letture: 0, risposta: null }))
vi.mock('../useFunzione', () => ({ useFunzione: () => ctrl.accesa }))
vi.mock('../lib/centroDb', () => ({
  leggiCentroAtleta: vi.fn(async () => { ctrl.letture++; return ctrl.risposta }),
}))

const { useCentroAtleta, azzeraCentroAtleta } = await import('../useCentroAtleta')

function Mostra() {
  const c = useCentroAtleta()
  return <p>{c === null ? 'attesa' : `${c.tipo}:${c.centri.map(x => x.nome).join(',')}`}</p>
}

beforeEach(() => {
  ctrl.accesa = true
  ctrl.letture = 0
  ctrl.risposta = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'CrossFit Demo' }] }
  localStorage.clear()
  azzeraCentroAtleta()
})

describe('useCentroAtleta', () => {
  it('legge una volta sola anche con due componenti', async () => {
    montaPagina(<><Mostra /><Mostra /></>)
    await waitFor(() => expect(screen.getAllByText('solo-centro:CrossFit Demo')).toHaveLength(2))
    expect(ctrl.letture).toBe(1)
  })
  it('interruttore spento: l\'app di oggi, senza leggere', async () => {
    ctrl.accesa = false
    montaPagina(<Mostra />)
    expect(await screen.findByText('personal:')).toBeInTheDocument()
    expect(ctrl.letture).toBe(0)
  })
  it('il coach non legge', async () => {
    montaPagina(<Mostra />, { role: 'coach' })
    expect(await screen.findByText('nessuno:')).toBeInTheDocument()
    expect(ctrl.letture).toBe(0)
  })
  it('con una risposta salvata il primo disegno la usa', () => {
    localStorage.setItem('pushfit_tipo_atleta_u1', JSON.stringify({ tipo: 'entrambi', centri: [{ id: 'c9', nome: 'Salvato' }] }))
    ctrl.risposta = new Promise(() => {})
    montaPagina(<Mostra />, { user: { id: 'u1' } })
    expect(screen.getByText('entrambi:Salvato')).toBeInTheDocument()
  })
  it('salva la risposta per il prossimo avvio', async () => {
    montaPagina(<Mostra />, { user: { id: 'u1' } })
    await screen.findByText('solo-centro:CrossFit Demo')
    expect(JSON.parse(localStorage.getItem('pushfit_tipo_atleta_u1')).tipo).toBe('solo-centro')
  })
})
