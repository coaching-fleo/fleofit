import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// Il profilo dell'iscritto del box (11/12/2026): scadenza, presenze, calendario.
// Adesso = giovedì 10 dicembre 2026.

const centri = await vi.hoisted(async () => ({ valore: [] }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => centri.valore }))
const db = await vi.hoisted(async () => ({ profilo: null }))
vi.mock('../../lib/centroDb', () => ({
  leggiProfiloIscritto: vi.fn(async () => db.profilo),
  leggiClassi: vi.fn(async () => ({ classi: [{ id: 'k1', nome: 'WOD' }] })),
  rinnova: vi.fn(), togliMembro: vi.fn(),
}))

const ProfiloIscritto = (await import('../ProfiloIscritto')).default

const L = (id, data, extra = {}) => ({ id, data, ora: '18:30:00', classe_id: 'k1', annullata: false, workout: null, ...extra })
const ATLETA = { utente_id: 'a1', nome: 'Sara', cognome: 'Bianchi', scadenza: '2027-01-09', stato: 'attivo' }

const monta = () => montaPagina(<ProfiloIscritto />, { role: 'coach', percorso: '/centro/c1/atleta/a1', rotta: '/centro/:id/atleta/:atletaId' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  centri.valore = [{ id: 'c1', nome: 'Box', ruolo: 'titolare' }]
  db.profilo = {
    atleta: ATLETA,
    lezioni: [L('l-08', '2026-12-08'), L('l-09', '2026-12-09'), L('l-12', '2026-12-12')],
    prenotate: new Set(['l-08', 'l-09', 'l-12']),
    righe: new Map([['l-09', { status: 'completed', notes: '[RPE: 8/10] dura', workout_lezione: 'w1' }]]),
    workout: new Map([['w1', { id: 'w1', title: 'Fran', sections: { category: 'Hyrox' } }]]),
  }
})
afterEach(() => vi.useRealTimers())

describe('ProfiloIscritto', () => {
  it('nome, scadenza, presenze e il calendario coi pallini', async () => {
    monta()
    expect(await screen.findByRole('heading', { name: 'Sara Bianchi' })).toBeInTheDocument()
    expect(screen.getByText('Fino al 9 gen')).toBeInTheDocument()
    expect(screen.getByText(/1 presenza nell'ultimo mese/)).toBeInTheDocument()
    const cal = screen.getByRole('region', { name: 'Calendario' })
    expect(within(cal).getByRole('button', { name: /mercoledì 9 dicembre, Fatto/ }).querySelector('[data-stato="fatto"]')).not.toBeNull()
    expect(within(cal).getByRole('button', { name: /martedì 8 dicembre, Prenotato, non segnato/ })).toBeInTheDocument()
    expect(within(cal).getByRole('button', { name: /sabato 12 dicembre, Prenotato$/ })).toBeInTheDocument()
  })

  it('il tocco su un giorno mostra lezione, workout, fatica e note', async () => {
    monta()
    const cal = await screen.findByRole('region', { name: 'Calendario' })
    await userEvent.click(within(cal).getByRole('button', { name: /mercoledì 9 dicembre/ }))
    expect(screen.getByText('WOD · 18:30')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fran/ })).toBeInTheDocument()
    expect(screen.getByText('8/10')).toBeInTheDocument()
    expect(screen.getByText('dura')).toBeInTheDocument()
  })

  it('il titolare ha «Ha rinnovato», il coach del box no', async () => {
    monta()
    expect(await screen.findByRole('button', { name: 'Ha rinnovato' })).toBeInTheDocument()
  })
  it('il coach del box vede il profilo ma non i bottoni del rinnovo', async () => {
    centri.valore = [{ id: 'c1', nome: 'Box', ruolo: 'coach' }]
    monta()
    await screen.findByRole('heading', { name: 'Sara Bianchi' })
    expect(screen.queryByRole('button', { name: 'Ha rinnovato' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rimuovi dal centro' })).toBeNull()
  })

  it('chi non è iscritto al box: «Iscritto non trovato», mai una pagina vuota', async () => {
    db.profilo = { atleta: null, lezioni: [], prenotate: new Set(), righe: new Map(), workout: new Map() }
    monta()
    expect(await screen.findByRole('heading', { name: 'Iscritto non trovato' })).toBeInTheDocument()
  })
})
