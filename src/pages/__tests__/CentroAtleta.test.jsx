import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { oggiRoma } from '../../lib/centro'

// La pagina del centro dell'atleta (piano 3, Task 3): prenota e cancella in
// un tocco, gli esiti del database in italiano, il sospeso senza «Prenota»,
// il workout aperto sulla riga giusta.

const giorno = (n) => new Date(Date.parse(`${oggiRoma()}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

const ctrl = await vi.hoisted(async () => ({
  centro: null, lezioni: [], esito: 'ok', errori: [], letture: 0, guastoDa: 0, classi: [],
}))
// Il tempo reale ha il suo test (useLezioniDalVivo.test.jsx): qui niente websocket.
vi.mock('../../useLezioniDalVivo', () => ({ useLezioniDalVivo: (_id, rileggi) => { ctrl.rileggi = rileggi } }))

vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => ctrl.centro }))
vi.mock('../../lib/centroDb', () => ({
  leggiLezioni: vi.fn(async () => {
    ctrl.letture++
    if (ctrl.guastoDa && ctrl.letture >= ctrl.guastoDa) throw new Error('rete')
    return { disponibile: true, lezioni: ctrl.lezioni }
  }),
  leggiClassi: vi.fn(async () => ({ disponibile: true, classi: [...ctrl.classi] })),
  prenota: vi.fn(async () => ctrl.esito),
  cancellaPrenotazione: vi.fn(async () => ctrl.esito),
}))
vi.mock('../../lib/alert', () => ({ mostraErrore: (m) => ctrl.errori.push(m), mostraSuccesso: () => {}, mostraAlert: () => {} }))

const db = await import('../../lib/centroDb')
const CentroAtleta = (await import('../CentroAtleta')).default

function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}${l.search}`}</p> }
const apri = (percorso = '/mio-centro') => montaPagina(
  <Routes>
    <Route path="/mio-centro" element={<CentroAtleta />} />
    <Route path="*" element={<Dove />} />
  </Routes>, { percorso, rotta: '*', user: { id: 'a1' } })

const lez = (extra) => ({
  id: 'l1', classe_id: 'k1', data: giorno(1), ora: '18:30:00', posti: 12, prenotati: 3,
  prenotato: false, annullata: false, workout: { id: 'w1', title: 'WOD del centro', categoria: 'Hyrox' }, ...extra,
})

beforeEach(() => {
  ctrl.centro = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
  ctrl.lezioni = [lez()]
  ctrl.esito = 'ok'
  ctrl.errori = []
  ctrl.letture = 0
  ctrl.guastoDa = 0
  ctrl.classi = [{ id: 'k1', nome: 'WOD' }]
  vi.clearAllMocks()
})

describe('il centro dell\'atleta', () => {
  it('non vede le lezioni dei giorni chiusi, vede quelle annullate a mano', async () => {
    ctrl.classi = [{ id: 'k1', nome: 'WOD' }, { id: 'k2', nome: 'Mobilità' }, { id: 'k3', nome: 'Yoga' }]
    ctrl.lezioni = [
      lez({ id: 'n', classe_id: 'k1' }),
      lez({ id: 'm', classe_id: 'k2', annullata: true }),
      lez({ id: 'c', classe_id: 'k3', annullata: true, chiusura_id: 'z' }),
    ]
    apri()
    expect(await screen.findByText('WOD')).toBeInTheDocument()
    expect(screen.getByText('Mobilità')).toBeInTheDocument()
    expect(screen.getByText('Annullata')).toBeInTheDocument()
    expect(screen.queryByText('Yoga')).toBeNull()
  })

  it('una lezione che il tempo reale porta a «chiusa» sparisce dopo la rilettura', async () => {
    ctrl.classi = [{ id: 'k1', nome: 'WOD' }, { id: 'k3', nome: 'Yoga' }]
    ctrl.lezioni = [lez({ id: 'n', classe_id: 'k1' }), lez({ id: 'y', classe_id: 'k3' })]
    apri()
    expect(await screen.findByText('Yoga')).toBeInTheDocument()
    ctrl.lezioni = [lez({ id: 'n', classe_id: 'k1' }), lez({ id: 'y', classe_id: 'k3', annullata: true, chiusura_id: 'z' })]
    const { act } = await import('@testing-library/react')
    await act(async () => { ctrl.rileggi() })
    await waitFor(() => expect(screen.queryByText('Yoga')).toBeNull())
    expect(screen.getByText('WOD')).toBeInTheDocument()
  })

  it('mostra il centro, i posti e il workout anche prima di prenotarsi', async () => {
    apri()
    expect(await screen.findByRole('heading', { name: 'CrossFit Demo' })).toBeInTheDocument()
    expect(screen.getByText('9 posti liberi')).toBeInTheDocument()
    expect(screen.getByText('WOD del centro')).toBeInTheDocument()
  })

  it('«Prenota» prenota, rilegge e non dice niente se è andata', async () => {
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /^Prenota/ }))
    expect(db.prenota).toHaveBeenCalledWith('l1')
    await waitFor(() => expect(ctrl.letture).toBe(2))
    expect(ctrl.errori).toEqual([])
  })

  it('lezione appena riempita: lo dice e rilegge', async () => {
    ctrl.esito = 'piena'
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /^Prenota/ }))
    await waitFor(() => expect(ctrl.errori).toEqual(['La lezione si è appena riempita.']))
    await waitFor(() => expect(ctrl.letture).toBe(2))
    expect(screen.queryByText('Prenotato')).toBeNull()
  })

  it('abbonamento non attivo: il testo col nome del centro', async () => {
    ctrl.esito = 'non_attivo'
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /^Prenota/ }))
    await waitFor(() => expect(ctrl.errori).toEqual(['Il tuo abbonamento risulta scaduto: chiedi a CrossFit Demo di aggiornare la data.']))
  })

  it('sospeso: il banner, nessun «Prenota», nessun «Il workout arriva presto»', async () => {
    ctrl.centro.centri[0].stato = 'sospeso'
    ctrl.lezioni = [lez({ workout: null })]
    apri()
    expect(await screen.findByText('Il tuo abbonamento risulta scaduto: chiedi a CrossFit Demo di aggiornare la data.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Prenota/ })).toBeNull()
    expect(screen.queryByText('Il workout arriva presto')).toBeNull()
  })

  it('«Cancella» chiede conferma, poi cancella', async () => {
    ctrl.lezioni = [lez({ prenotato: true })]
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /^Cancella la prenotazione/ }))
    expect(db.cancellaPrenotazione).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancella' }))
    expect(db.cancellaPrenotazione).toHaveBeenCalledWith('l1')
  })

  it('il workout di una lezione prenotata si apre sulla riga della lezione', async () => {
    ctrl.lezioni = [lez({ prenotato: true })]
    apri()
    await screen.findByText('La tua prossima lezione')
    await userEvent.click(screen.getAllByRole('button', { name: /WOD del centro/ })[0])
    expect(await screen.findByText('qui /workout/w1?athlete_id=a1&lezione=l1')).toBeInTheDocument()
  })

  it('non prenotato: il workout si apre in anteprima', async () => {
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /WOD del centro/ }))
    expect(await screen.findByText('qui /workout/w1')).toBeInTheDocument()
  })

  it('due centri: si sceglie, e ?centro= decide', async () => {
    ctrl.centro.centri.push({ id: 'c2', nome: 'Hyrox Lab', stato: 'attivo' })
    apri('/mio-centro?centro=c2')
    expect(await screen.findByRole('heading', { name: 'Hyrox Lab' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'CrossFit Demo' })).toBeInTheDocument()
    expect(db.leggiLezioni.mock.calls[0][0]).toBe('c2')
  })

  it('una rilettura fallita dopo la prenotazione tiene le lezioni a schermo', async () => {
    ctrl.guastoDa = 2
    apri()
    await userEvent.click(await screen.findByRole('button', { name: /^Prenota/ }))
    await waitFor(() => expect(ctrl.errori).toEqual(['Non riesco a leggere le lezioni.']))
    expect(screen.getByText('WOD del centro')).toBeInTheDocument()
  })
})

// 12/12/2026: una lezione singola ha una classe nuova; l'atleta la vede col suo
// nome, non «Lezione»: le classi si rileggono una volta.
describe('il centro dell\'atleta, classi nuove', () => {
  it('una lezione di una classe sconosciuta fa rileggere le classi una volta', async () => {
    ctrl.lezioni = [lez(), lez({ id: 'l2', classe_id: 'k-sing', ora: '20:00:00', workout: null })]
    // La prima lettura delle classi arriva prima che la lezione singola esista.
    db.leggiClassi
      .mockImplementationOnce(async () => ({ disponibile: true, classi: [{ id: 'k1', nome: 'WOD' }] }))
      .mockImplementationOnce(async () => ({ disponibile: true, classi: [{ id: 'k1', nome: 'WOD' }, { id: 'k-sing', nome: 'Open gym' }] }))
    apri()
    expect(await screen.findByText('Open gym')).toBeInTheDocument()
    expect(db.leggiClassi).toHaveBeenCalledTimes(2)
  })
})
