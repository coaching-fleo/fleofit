import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { montaPagina } from '../../../test/montaPagina'
import { oggiRoma } from '../../../lib/centro'

// La card del centro nella Home dell'atleta centro + personal (piano 3,
// Task 4; scelta del committente del 05/12/2026: card in Home, barra invariata).

const giorno = (n) => new Date(Date.parse(`${oggiRoma()}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)
const ctrl = await vi.hoisted(async () => ({ info: null, lezioni: [] }))
vi.mock('../../../useCentroAtleta', () => ({ useCentroAtleta: () => ctrl.info }))
vi.mock('../../../lib/centroDb', () => ({
  leggiLezioni: vi.fn(async () => ({ disponibile: true, lezioni: ctrl.lezioni })),
  leggiClassi: vi.fn(async () => ({ disponibile: true, classi: [{ id: 'k1', nome: 'WOD' }] })),
}))

const CardCentro = (await import('../CardCentro')).default

beforeEach(() => {
  ctrl.info = { tipo: 'entrambi', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
  ctrl.lezioni = []
})

describe('CardCentro', () => {
  it('con una prossima lezione: quando e il workout, e porta al centro', async () => {
    ctrl.lezioni = [{ id: 'l1', classe_id: 'k1', data: giorno(1), ora: '07:00:00', posti: 12, prenotati: 2,
      prenotato: true, annullata: false, workout: { id: 'w1', title: 'WOD del centro' } }]
    montaPagina(<CardCentro />)
    expect(await screen.findByText(/^Prossima lezione: .*07:00$/)).toBeInTheDocument()
    expect(screen.getByText('WOD del centro')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/mio-centro?centro=c1')
  })
  it('mentre legge: la cornice della card, non «Prenota una lezione»', async () => {
    montaPagina(<CardCentro />)
    expect(document.querySelector('[data-scheletro-centro]')).not.toBeNull()
    expect(screen.queryByText('Prenota una lezione')).toBeNull()
    expect(await screen.findByText('Prenota una lezione')).toBeInTheDocument()
    expect(document.querySelector('[data-scheletro-centro]')).toBeNull()
  })
  it('senza prenotazioni: «Prenota una lezione»', async () => {
    montaPagina(<CardCentro />)
    expect(await screen.findByText('Prenota una lezione')).toBeInTheDocument()
    expect(screen.getByText('CrossFit Demo')).toBeInTheDocument()
  })
  it('solo personal, o solo centro (la Home è già il centro): niente card', () => {
    for (const info of [{ tipo: 'personal', centri: [] }, { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'X' }] }, null]) {
      ctrl.info = info
      const { container, unmount } = montaPagina(<CardCentro />)
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
  })
  it('sospeso: il testo del sospeso, niente prossima lezione né «Prenota»', async () => {
    ctrl.info.centri[0].stato = 'sospeso'
    ctrl.lezioni = [{ id: 'l1', classe_id: 'k1', data: giorno(1), ora: '07:00:00', posti: 12, prenotati: 2,
      prenotato: true, annullata: false, workout: null }]
    montaPagina(<CardCentro />)
    expect(await screen.findByText('Il tuo abbonamento risulta scaduto: chiedi a CrossFit Demo di aggiornare la data.')).toBeInTheDocument()
    expect(screen.queryByText('Prenota una lezione')).toBeNull()
    expect(screen.queryByText(/^Prossima lezione/)).toBeNull()
  })
})
