import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// La schermata «Presenze» (11/12/2026, proposta B scelta dal committente).
// Adesso = venerdì 11 dicembre 2026, 10:20; la lezione è delle 10:00.

const db = await vi.hoisted(async () => ({ lezione: null, fatti: [], segna: null }))
vi.mock('../../lib/centroDb', () => ({
  leggiLezioni: async () => ({ lezioni: [db.lezione] }),
  leggiClassi: async () => ({ classi: [{ id: 'k1', nome: 'WOD' }] }),
  leggiPrenotati: async () => [
    { atleta_id: 'a1', nome: 'Sara', cognome: 'Villa' },
    { atleta_id: 'a2', nome: 'Andrea', cognome: 'Conti' },
    { atleta_id: 'a3', nome: 'Alice', cognome: 'Rinaldi' },
  ],
  leggiPresenze: async () => ({ fatti: new Set(db.fatti), conRiga: new Set() }),
  segnaPresenza: (...a) => db.segna(...a),
}))
const Presenze = (await import('../Presenze')).default

const monta = () => montaPagina(<Presenze />, {
  role: 'coach', percorso: '/centro/c1/lezione/l1?data=2026-12-11', rotta: '/centro/:id/lezione/:lezioneId',
})
const tasto = (nome) => screen.findByRole('button', { name: `Presente, ${nome}` })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T10:20:00+01:00'))
  db.lezione = { id: 'l1', centro_id: 'c1', classe_id: 'k1', data: '2026-12-11', ora: '10:00:00', posti: 12, annullata: false, workout: { id: 'w1', title: 'Fran' } }
  db.fatti = ['a1']
  db.segna = vi.fn(async () => 'ok')
})
afterEach(() => vi.useRealTimers())

describe('Presenze', () => {
  it('il conto, l\'elenco in ordine alfabetico diviso per lettera', async () => {
    monta()
    expect(await tasto('Sara Villa')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('presenti')).toBeInTheDocument()
    const nomi = screen.getAllByRole('button', { name: /^Presente, / }).map(b => b.getAttribute('aria-label'))
    expect(nomi).toEqual(['Presente, Alice Rinaldi', 'Presente, Andrea Conti', 'Presente, Sara Villa'])
    expect(within(screen.getByRole('region', { name: 'A' })).getAllByRole('button')).toHaveLength(2)
  })

  it('stessa lettera: righe nello stesso gruppo, a fasce alterne', async () => {
    monta()
    await tasto('Sara Villa')
    const a = within(screen.getByRole('region', { name: 'A' })).getAllByRole('button')
    expect(a.map(b => b.getAttribute('aria-label'))).toEqual(['Presente, Alice Rinaldi', 'Presente, Andrea Conti'])
    expect(a.map(b => b.dataset.fascia)).toEqual(['chiara', 'scura'])
  })

  it('un tocco segna, un altro toglie', async () => {
    monta()
    const andrea = await tasto('Andrea Conti')
    await userEvent.click(andrea)
    expect(db.segna).toHaveBeenLastCalledWith('l1', 'a2', true)
    expect(andrea).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(andrea)
    expect(db.segna).toHaveBeenLastCalledWith('l1', 'a2', false)
    expect(andrea).toHaveAttribute('aria-pressed', 'false')
  })

  it('se il database dice di no, torna com\'era', async () => {
    db.segna = vi.fn(async () => { throw new Error('rete') })
    monta()
    const andrea = await tasto('Andrea Conti')
    await userEvent.click(andrea)
    await vi.waitFor(() => expect(andrea).toHaveAttribute('aria-pressed', 'false'))
  })

  it('«Da segnare» mostra solo chi manca', async () => {
    monta()
    await tasto('Sara Villa')
    await userEvent.click(screen.getByRole('button', { name: /Da segnare/ }))
    expect(screen.queryByRole('button', { name: 'Presente, Sara Villa' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Presente, Alice Rinaldi' })).toBeInTheDocument()
  })

  it('con «Da segnare», chi segno resta al suo posto finché non cambio filtro', async () => {
    monta()
    await tasto('Alice Rinaldi')
    await userEvent.click(screen.getByRole('button', { name: /Da segnare/ }))
    const alice = screen.getByRole('button', { name: 'Presente, Alice Rinaldi' })
    await userEvent.click(alice)
    expect(alice).toBeInTheDocument()
    expect(alice).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /Tutti/ }))
    await userEvent.click(screen.getByRole('button', { name: /Da segnare/ }))
    expect(screen.queryByRole('button', { name: 'Presente, Alice Rinaldi' })).toBeNull()
  })

  it('più di mezz\'ora prima: si vede chi è prenotato, ma non si segna', async () => {
    db.lezione = { ...db.lezione, ora: '18:30:00' }
    monta()
    expect(await tasto('Sara Villa')).toBeDisabled()
    expect(screen.getByText(/Le presenze si segnano dalle 18:00/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fatto' })).toBeNull()
  })
})
