import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Il foglio della lezione (11/12/2026): un pallino per posto e il tasto che
// apre la schermata «Presenze». Adesso = giovedì 10 dicembre 2026, 19:00.

const db = await vi.hoisted(async () => ({ fatti: [] }))
vi.mock('../../../lib/centroDb', () => ({
  leggiPrenotati: async () => [
    { atleta_id: 'a1', nome: 'Marco', cognome: 'Rossi' },
    { atleta_id: 'a2', nome: 'Chiara', cognome: 'Fabbri' },
  ],
  leggiPresenze: async () => ({ fatti: new Set(db.fatti), conRiga: new Set() }),
  leggiWorkoutLezione: async () => ({ id: 'w1', title: 'Fran', sections: { category: 'Hyrox', intensity: '7', blocks: [] } }),
}))
const FoglioLezione = (await import('../FoglioLezione')).default

const L = (extra = {}) => ({ id: 'l1', centro_id: 'c1', data: '2026-12-10', ora: '18:30:00', annullata: false, posti: 5, prenotati: 2,
  workout: { id: 'w1', title: 'Fran', categoria: 'Hyrox' }, ...extra })
const monta = (l = L(), prima = vi.fn()) => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route path="/" element={<FoglioLezione lezione={l} nomeClasse="WOD" onChiudi={vi.fn()} onApriWorkout={vi.fn()} onPrimaDiUscire={prima} />} />
      <Route path="/centro/:id/lezione/:lezioneId" element={<p>schermata presenze</p>} />
    </Routes>
  </MemoryRouter>,
)
const posti = () => [...document.querySelectorAll('[data-posto]')].map(x => x.dataset.posto)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T19:00:00+01:00'))
  db.fatti = ['a2']
})
afterEach(() => vi.useRealTimers())

describe('FoglioLezione, prenotati e presenze', () => {
  it('un pallino per posto: presente, prenotato, libero', async () => {
    monta()
    expect(await screen.findByText('1 presenti · 1 da segnare · 3 liberi')).toBeInTheDocument()
    expect(posti()).toEqual(['prenotato', 'presente', 'libero', 'libero', 'libero'])
  })

  it('«Segna presenze» apre la schermata dedicata, ricordando il punto', async () => {
    const prima = vi.fn()
    monta(L(), prima)
    await userEvent.click(await screen.findByRole('button', { name: 'Segna presenze' }))
    expect(prima).toHaveBeenCalled()
    expect(screen.getByText('schermata presenze')).toBeInTheDocument()
  })

  it('più di mezz\'ora prima: «Vedi chi è prenotato» e da che ora si segna', async () => {
    monta(L({ ora: '20:00:00' }))
    expect(await screen.findByRole('button', { name: 'Vedi chi è prenotato' })).toBeInTheDocument()
    expect(screen.getByText('Le presenze si segnano dalle 19:30.')).toBeInTheDocument()
  })

  it('il workout si vede: nome e intensità', async () => {
    monta()
    expect(await screen.findByRole('button', { name: 'Apri il workout Fran' })).toBeInTheDocument()
    expect(await screen.findByText('Intensità')).toBeInTheDocument()
  })
})
