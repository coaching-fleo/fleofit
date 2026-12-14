import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La schermata dello staff (Task 8): tempi da controllare, ospiti ufficiali,
// tempi scritti a mano. Solo admin: gli altri tornano a /challenge.

const d = vi.hoisted(() => ({ sospetti: [], ospiti: { ospiti: [], candidati: [] }, manuali: [], errore: null }))
vi.mock('../../lib/challengeDb', () => ({
  leggiSospetti: vi.fn(() => (d.errore ? Promise.reject(d.errore) : Promise.resolve(d.sospetti))),
  leggiOspiti: vi.fn(() => Promise.resolve(d.ospiti)),
  leggiManuali: vi.fn(() => Promise.resolve(d.manuali)),
  nascondi: vi.fn(() => Promise.resolve()),
  segnaOspite: vi.fn(() => Promise.resolve()),
  aggiungiManuale: vi.fn(() => Promise.resolve()),
  togliManuale: vi.fn(() => Promise.resolve()),
}))

const db = await import('../../lib/challengeDb')
const ChallengeStaff = (await import('../ChallengeStaff')).default

const monta = (role = 'admin') => montaPagina(
  <Routes>
    <Route path="/challenge/staff" element={<ChallengeStaff />} />
    <Route path="/challenge" element={<p>Pagina challenge</p>} />
  </Routes>,
  { role, percorso: '/challenge/staff', rotta: '*' },
)

const sosp = (id, extra = {}) => ({
  id, nome: 'Mario Rossi', sesso: 'uomo', tempo_ms: 250000, parziali: [], nascosto: false,
  tempo_orologio_ms: null, fonte_orologio: null, creato_il: '2026-12-14T10:00:00Z', ...extra,
})

beforeEach(() => {
  d.sospetti = [sosp('r1', { tempo_orologio_ms: 432000, fonte_orologio: 'garmin' })]
  d.ospiti = { ospiti: [{ utenteId: 'u5', nome: 'Luca Bianchi' }], candidati: [{ utenteId: 'u6', nome: 'Anna Verdi' }] }
  d.manuali = [{ id: 'm1', nome_libero: 'Ospite Tizio', sesso: 'donna', tempo_ms: 400000 }]
  d.errore = null
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('accesso', () => {
  it('un coach non admin torna a /challenge', async () => {
    monta('coach')
    expect(await screen.findByText('Pagina challenge')).toBeInTheDocument()
    expect(db.leggiSospetti).not.toHaveBeenCalled()
  })
})

describe('Da controllare', () => {
  it('mostra nome, tempo e il tempo dell\'orologio', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Da controllare' })
    expect(within(r).getByText('Mario Rossi')).toBeInTheDocument()
    expect(within(r).getByText('4:10.0')).toBeInTheDocument()
    expect(within(r).getByText('Garmin: 7:12.0')).toBeInTheDocument()
  })

  it('Nascondi chiama nascondi(id, true) e la riga diventa «Rimetti»', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Nascondi' }))
    expect(db.nascondi).toHaveBeenCalledWith('r1', true)
    expect(await screen.findByRole('button', { name: 'Rimetti' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rimetti' }))
    expect(db.nascondi).toHaveBeenLastCalledWith('r1', false)
  })

  it('nessun sospetto: lo dice', async () => {
    d.sospetti = []
    monta()
    expect(await screen.findByText('Nessun tempo da controllare')).toBeInTheDocument()
  })

  it('errore di lettura: avviso calmo con Riprova, niente alert', async () => {
    d.errore = new Error('rete')
    monta()
    expect(await screen.findByText('Non riesco a caricare i tempi.')).toBeInTheDocument()
    d.errore = null
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Mario Rossi')).toBeInTheDocument()
  })
})

describe('Ospiti ufficiali', () => {
  it('Togli chiama segnaOspite(id, false)', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti ufficiali' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Luca Bianchi' }))
    expect(db.segnaOspite).toHaveBeenCalledWith('u5', false)
  })

  it('Segna come ospite: sceglie chi ha già fatto la challenge', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti ufficiali' })
    await userEvent.selectOptions(within(r).getByLabelText('Chi segnare come ospite'), 'u6')
    await userEvent.click(within(r).getByRole('button', { name: 'Segna come ospite' }))
    expect(db.segnaOspite).toHaveBeenCalledWith('u6', true)
  })
})

describe('Tempo a mano', () => {
  const apri = async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi un tempo a mano' }))
    return screen.findByRole('dialog', { name: 'Tempo a mano' })
  }

  it('4:41.2 → aggiungiManuale con 281200', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome'), 'Giulia Ospite')
    await userEvent.click(within(f).getByRole('radio', { name: 'Donna' }))
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:41.2')
    await userEvent.click(within(f).getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(db.aggiungiManuale).toHaveBeenCalledWith(
      { nome: 'Giulia Ospite', sesso: 'donna', tempoMs: 281200, parziali: [] }))
  })

  it('parziali facoltativi: si mandano come millisecondi', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome'), 'Giulia')
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:41')
    await userEvent.type(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'), '1:10, 2:00.5, abc')
    expect(within(f).getByRole('button', { name: 'Aggiungi' })).toBeDisabled()
    await userEvent.clear(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'))
    await userEvent.type(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'), '1:10, 2:00.5')
    await userEvent.click(within(f).getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(db.aggiungiManuale).toHaveBeenCalledWith(
      { nome: 'Giulia', sesso: 'uomo', tempoMs: 281000, parziali: [70000, 120500] }))
  })

  it('tempo illeggibile: il bottone resta spento', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome'), 'Giulia')
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:75')
    expect(within(f).getByRole('button', { name: 'Aggiungi' })).toBeDisabled()
    expect(db.aggiungiManuale).not.toHaveBeenCalled()
  })

  it('Togli chiede conferma e poi toglie la riga manuale', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Tempi a mano' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Ospite Tizio' }))
    expect(db.togliManuale).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Togliere questo tempo?' })).getByRole('button', { name: 'Togli' }))
    expect(db.togliManuale).toHaveBeenCalledWith('m1')
  })

  it('una riga a mano anche sospetta, tolta, sparisce pure da «Da controllare»', async () => {
    d.sospetti = [sosp('m1', { nome: 'Ospite Tizio', fonte: 'manuale', tempo_ms: 281000 })]
    monta()
    const da = await screen.findByRole('region', { name: 'Da controllare' })
    expect(within(da).getByText('Ospite Tizio')).toBeInTheDocument()
    const r = screen.getByRole('region', { name: 'Tempi a mano' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Ospite Tizio' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Togliere questo tempo?' })).getByRole('button', { name: 'Togli' }))
    await waitFor(() => expect(within(da).queryByText('Ospite Tizio')).toBeNull())
  })
})
