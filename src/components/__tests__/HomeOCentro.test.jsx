import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'

// La rotta «/» (piano 3, Task 4): per l'atleta solo centro la Home È il
// centro; per tutti gli altri, e mentre non si sa, la Home di oggi.

const ctrl = await vi.hoisted(async () => ({ info: null }))
vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => ctrl.info }))
vi.mock('../../pages/Home', () => ({ default: () => <p>la Home di oggi</p> }))
vi.mock('../../pages/CentroAtleta', () => ({ default: ({ home }) => <p>{`il centro${home ? ' come Home' : ''}`}</p> }))

const HomeOCentro = (await import('../HomeOCentro')).default

beforeEach(() => { ctrl.info = null })

describe('HomeOCentro', () => {
  it('solo centro: il centro come Home', async () => {
    ctrl.info = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'X' }] }
    montaPagina(<HomeOCentro />)
    expect(await screen.findByText('il centro come Home')).toBeInTheDocument()
    expect(screen.queryByText('la Home di oggi')).toBeNull()
  })
  it('centro + personal, personal, o mentre si legge: la Home di oggi', () => {
    for (const info of [{ tipo: 'entrambi', centri: [{ id: 'c1' }] }, { tipo: 'personal', centri: [] }, null]) {
      ctrl.info = info
      const { unmount } = montaPagina(<HomeOCentro />)
      expect(screen.getByText('la Home di oggi')).toBeInTheDocument()
      unmount()
    }
  })
})
