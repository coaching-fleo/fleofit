import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

// Perché questo test esiste
// ──────────────────────────
// Il cronometro della PUSHFIT CHALLENGE (spec 2026-12-14, «Il timer challenge»):
// cinque secondi di preparazione (erano dieci fino al 15/12/2026), poi un tempo che SALE, una stazione per volta
// con «Avanti», e nell'ultima tutto lo schermo è STOP — ma solo dopo
// ARMO_STOP_MS (3 s) dall'inizio della stazione, contro i tocchi involontari.
// Il tempo viene da Date.now() alla partenza: i tick servono solo a ridisegnare.

vi.mock('../../../lib/aptica', () => ({
  vibraScelta: vi.fn(), vibraSuccesso: vi.fn(), vibraPresa: vi.fn(), battito: vi.fn(),
  vibraErrore: vi.fn(), vibraRichiamo: vi.fn(),
}))

const { TimerChallenge } = await import('../TimerChallenge')
const aptica = await import('../../../lib/aptica')

beforeAll(() => {
  // jsdom non suona: senza, ogni beep stampa «Not implemented» in console.
  globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-12-14T10:00:00Z'))
  vi.clearAllMocks()
})
afterEach(() => { vi.useRealTimers() })

const passa = (ms) => act(() => { vi.advanceTimersByTime(ms) })

function monta(props = {}) {
  const onFine = vi.fn()
  const onStato = vi.fn()
  const onAnnulla = vi.fn()
  render(<TimerChallenge sesso="uomo" onFine={onFine} onStato={onStato} onAnnulla={onAnnulla} {...props} />)
  return { onFine, onStato, onAnnulla }
}

/** «Via», poi i cinque secondi di preparazione: il cronometro è partito. */
function parti() {
  fireEvent.click(screen.getByRole('button', { name: /^Via/ }))
  passa(5_000)
}

describe('il cronometro della challenge', () => {
  it('prima del via mostra le quattro stazioni coi pesi del sesso', () => {
    monta({ sesso: 'donna' })
    expect(screen.getByText('SkiErg')).toBeInTheDocument()
    expect(screen.getByText('Lunges')).toBeInTheDocument()
    expect(screen.getByText('50 · 10 kg')).toBeInTheDocument()
    expect(screen.getByText('50 · 4 kg')).toBeInTheDocument()
  })

  it('la preparazione dura 5 secondi, poi il tempo sale da zero', () => {
    monta()
    fireEvent.click(screen.getByRole('button', { name: /^Via/ }))
    expect(screen.getByLabelText('Si parte fra')).toHaveTextContent('5')
    passa(4000)
    expect(screen.getByLabelText('Si parte fra')).toHaveTextContent('1')
    passa(999)
    expect(screen.queryByLabelText('Tempo')).not.toBeInTheDocument()
    passa(1)
    expect(screen.getByLabelText('Tempo')).toHaveTextContent('0:00.00')
    passa(65_300)
    expect(screen.getByLabelText('Tempo')).toHaveTextContent('1:05.30')
  })

  it('Avanti tre volte, uno STOP prima di 3 s non ferma, dopo sì: onFine con quattro parziali', () => {
    const { onFine } = monta()
    parti()
    vi.mocked(aptica.vibraScelta).mockClear()
    for (let i = 0; i < 3; i++) {
      passa(60_000)
      fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    }
    expect(aptica.vibraScelta).toHaveBeenCalledTimes(3)
    // Ultima stazione: niente più «Avanti», lo schermo è lo STOP.
    expect(screen.queryByRole('button', { name: /^Avanti/ })).not.toBeInTheDocument()
    expect(screen.getByText('Lo STOP si attiva fra un attimo')).toBeInTheDocument()

    passa(1000)
    fireEvent.click(screen.getByRole('button', { name: 'Ferma il tempo' }))
    expect(onFine).not.toHaveBeenCalled()

    passa(2500)
    fireEvent.click(screen.getByRole('button', { name: 'Ferma il tempo' }))
    expect(onFine).toHaveBeenCalledTimes(1)
    expect(onFine).toHaveBeenCalledWith({ tempoMs: 183_500, parziali: [60_000, 60_000, 60_000, 3500] })
    expect(aptica.vibraSuccesso).toHaveBeenCalledTimes(1)

    // Un secondo tocco (dito che rimbalza) non chiama due volte.
    fireEvent.click(screen.getByRole('button', { name: 'Ferma il tempo' }))
    expect(onFine).toHaveBeenCalledTimes(1)
  })

  it('un doppio tocco su «Avanti» non salta una stazione (sotto 1,5 s si ignora)', () => {
    const { onFine } = monta()
    parti()
    passa(60_000)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    passa(200)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    expect(screen.getByText('Stazione 2 di 4')).toBeInTheDocument()
    expect(onFine).not.toHaveBeenCalled()
  })

  it('«Avanti» appena dopo il via non vale', () => {
    monta()
    parti()
    passa(500)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    expect(screen.getByText('Stazione 1 di 4')).toBeInTheDocument()
  })

  it('il tempo resta giusto anche se i tick si fermano (telefono bloccato)', () => {
    const { onFine } = monta()
    parti()
    // Tre minuti senza un solo tick: solo l'orologio va avanti.
    vi.setSystemTime(Date.now() + 180_000)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    for (let i = 0; i < 2; i++) {
      vi.setSystemTime(Date.now() + 2000)
      fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    }
    vi.setSystemTime(Date.now() + 5000)
    fireEvent.click(screen.getByRole('button', { name: 'Ferma il tempo' }))
    expect(onFine).toHaveBeenCalledWith({ tempoMs: 189_000, parziali: [180_000, 2000, 2000, 5000] })
  })

  it('manda lo stato alla TV a ogni cambio e una volta al secondo durante la corsa', () => {
    const { onStato } = monta()
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'pronto', stazione: 0, sesso: 'uomo' }))
    parti()
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'corsa', stazione: 0, trascorsoMs: 0, parziali: [] }))
    const prima = onStato.mock.calls.length
    // Un act per secondo: dentro un solo act React ridisegna una volta sola.
    for (let i = 0; i < 5; i++) passa(1000)
    const alSecondo = onStato.mock.calls.slice(prima).map(([s]) => s)
    expect(alSecondo.map(s => s.fase)).toEqual(['corsa', 'corsa', 'corsa', 'corsa', 'corsa'])
    expect(alSecondo.map(s => s.trascorsoMs)).toEqual([1000, 2000, 3000, 4000, 5000])
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'corsa', stazione: 1, parziali: [5000] }))
  })

  it('«Annulla» chiede conferma e chiude senza salvare', () => {
    const { onAnnulla, onFine } = monta()
    parti()
    fireEvent.click(screen.getByRole('button', { name: 'Annulla la challenge' }))
    expect(onAnnulla).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Continua' }))
    expect(onAnnulla).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Annulla la challenge' }))
    const dialogo = screen.getByRole('dialog', { name: 'Annullare la challenge?' })
    fireEvent.click(dialogo.querySelector('button:last-child'))
    expect(onAnnulla).toHaveBeenCalledTimes(1)
    expect(onFine).not.toHaveBeenCalled()
  })

  it('non c è nessuna pausa', () => {
    monta()
    parti()
    expect(screen.queryByRole('button', { name: /pausa/i })).not.toBeInTheDocument()
  })

  it('una stazione più veloce del primo diventa fucsia: il lampo per qualche secondo, il parziale resta', () => {
    const { onStato } = monta({ primo: [100_000, 100_000, 100_000, 100_000] })
    parti()
    passa(90_000)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    const lampo = screen.getByRole('status', { name: 'Più veloce del primo' })
    expect(lampo).toHaveTextContent('SkiErg 1:30.00')
    expect(lampo.style.color).toBe('rgb(193, 37, 192)')
    // Alla TV va anche il primo, per colorare lì.
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'corsa', parziali: [90_000], primo: [100_000, 100_000, 100_000, 100_000] }))
    passa(5_000)
    expect(screen.queryByRole('status', { name: 'Più veloce del primo' })).not.toBeInTheDocument()
    expect(screen.getByText('1:30.00').style.color).toBe('rgb(193, 37, 192)')
    // La seconda più lenta del primo: niente lampo, parziale normale.
    // 5 s già passati + 110 s = 1:55.00.
    passa(110_000)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    expect(screen.queryByRole('status', { name: 'Più veloce del primo' })).not.toBeInTheDocument()
    expect(screen.getByText('1:55.00').style.color).toBe('')
  })

  it('senza il primo niente fucsia e niente campo primo alla TV', () => {
    const { onStato } = monta()
    parti()
    passa(30_000)
    fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    expect(screen.queryByRole('status', { name: 'Più veloce del primo' })).not.toBeInTheDocument()
    expect(onStato.mock.lastCall[0]).not.toHaveProperty('primo')
  })

  it('il fucsia compare anche entrando nell ultima stazione, e sparisce quando lo STOP si arma', () => {
    monta({ primo: [100_000, 100_000, 100_000, 100_000] })
    parti()
    for (let i = 0; i < 3; i++) {
      passa(90_000)
      fireEvent.click(screen.getByRole('button', { name: /^Avanti/ }))
    }
    // Ultima stazione: il Rowing (90 s contro 100 s del primo) lampeggia lo stesso.
    expect(screen.queryByRole('button', { name: /^Avanti/ })).not.toBeInTheDocument()
    const lampo = screen.getByRole('status', { name: 'Più veloce del primo' })
    expect(lampo).toHaveTextContent('Rowing 1:30.00')
    // Lo STOP si arma (schermo giallo): il fucsia se ne va, anche se i 5 secondi non sono finiti.
    passa(3_500)
    expect(screen.getByText('Tocca ovunque per fermare il tempo')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Più veloce del primo' })).not.toBeInTheDocument()
  })
})

