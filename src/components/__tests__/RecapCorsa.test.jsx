import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FoglioRecap } from '../RecapUI'
import { costruisciRecap } from '../../lib/recapAllenamento'
import { BRAND } from '../../lib/colori'

// Perché questo test esiste
// ─────────────────────────
// Le due schede della corsa di Garmin nel recap («La tua corsa», «Km per km»)
// esistono solo quando `apriRecap` passa `corsaGarmin`. Si monta `FoglioRecap`
// con il recap vero di `costruisciRecap`, così si prova la catena intera: la
// decisione della lib e il disegno della UI. Senza `corsaGarmin` il recap
// dev'essere quello di prima, scheda per scheda.

// Una corsa INVENTATA, nella forma di `garmin_attivita.dati.dettagli` v1
// (supabase/functions/_shared/compattaCorsa.ts).
const parziali = [
  { km: 1, tempo_s: 320, passo_s: 320, fc: 140, salita_m: 5, discesa_m: 2 },
  { km: 2, tempo_s: 305, passo_s: 305, fc: 148, salita_m: null, discesa_m: null },
  { km: 3, tempo_s: 300, passo_s: 300, fc: 152, salita_m: 3, discesa_m: 6 },
  { km: 3.4, tempo_s: 118, passo_s: 295, fc: 155, salita_m: 0, discesa_m: 0 },
]
const serie = {
  km: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.4],
  passo_s: [330, 320, 310, null, 305, 300, 298, 295],
  fc: [130, 138, 142, 146, 150, null, 154, 156],
  alt: [100, 102, 105, 104, 103, 101, 99, 100],
}
const forma = { punti: [[0, 0, 0], [0.4, 0.2, 1], [0.8, 0.6, 3], [1, 1, 4], [0.5, 0.9, 2]] }

const attivita = {
  garmin_id: 'g1', tipo: 'RUNNING', giorno: '2026-11-30', distanza_m: 3400, durata_s: 1043,
  dati: {
    dispositivo: 'Forerunner 265', velocita_media_ms: 3.26, fc_media: 149, cadenza_media: 168,
    dettagli: { versione: 1, parziali, serie, giri: [], forma, programma: null },
  },
}

const OGGI = new Date('2026-11-30T12:00:00')
const aw = {
  id: 'aw-1', status: 'completed', notes: '[RPE: 7/10]\n', completed_date: '2026-11-30',
  workouts: { id: 'w-1', title: 'Fartlek', sections: { category: 'Running', steps: [{ id: 1, type: 'run', duration: '20 min' }] } },
  minutiGarmin: 17, fonteGarmin: 'Garmin Forerunner 265',
}

const apri = (conCorsa = true, { sections = aw.workouts.sections, corsa = attivita } = {}) => {
  const recap = costruisciRecap({
    aw: { ...aw, workouts: { ...aw.workouts, sections }, corsaGarmin: conCorsa ? { attivita: corsa } : null },
    storico: [], totaleCompletati: 10, oggi: OGGI,
  })
  return render(<FoglioRecap recap={recap} onChiudi={() => {}} />)
}

const occhiello = () => screen.getByRole('dialog').querySelector('h2')?.previousElementSibling?.textContent
const avanti = (utente) => utente.click(screen.getByRole('button', { name: 'Scheda successiva' }))

/** Accende il movimento: `src/test/setup.js` dichiara `reduce` per tutta la suite. */
const conMovimento = () => {
  const prima = window.matchMedia
  window.matchMedia = (query) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {},
    dispatchEvent: () => false,
  })
  return () => { window.matchMedia = prima }
}
const scorri = async (ms) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }

let ripristina = null
afterEach(() => { ripristina?.(); ripristina = null; vi.useRealTimers() })

describe('le schede della corsa di Garmin nel recap', () => {
  it('«La tua corsa»: forma, numeri, grafico e la fonte attaccata ai numeri', async () => {
    const utente = userEvent.setup()
    apri()
    await avanti(utente)
    expect(occhiello()).toBe('La tua corsa')
    expect(screen.getByLabelText('Forma del percorso')).toBeTruthy()
    expect(screen.getByLabelText('Grafico della corsa')).toBeTruthy()
    expect(screen.getByText('Passo medio')).toBeTruthy()
    expect(screen.getByText('FC media')).toBeTruthy()
    // Linee guida di marchio Garmin: «Garmin [modello]» accanto ai dati.
    expect(screen.getByText('Misurata da Garmin Forerunner 265')).toBeTruthy()
    // Il grafico del recap porta solo passo e FC, niente altitudine.
    expect(document.querySelector('[data-linea="alt"]')).toBeNull()
  })

  it('«Km per km»: la tabella dei parziali, con il più veloce evidenziato', async () => {
    const utente = userEvent.setup()
    apri()
    await avanti(utente)
    await avanti(utente)
    expect(occhiello()).toBe('Km per km')
    const tabella = screen.getByRole('table', { name: 'Parziali' })
    expect(within(tabella).getAllByRole('row').filter(r => r.querySelector('td'))).toHaveLength(4)
    const veloce = tabella.querySelector('[data-piu-veloce]')
    expect(veloce.textContent).toContain('5:00')
    // Poi si torna al recap di sempre.
    await avanti(utente)
    expect(screen.getByText('Ti è piaciuto questo allenamento?')).toBeTruthy()
  })

  it('🔴 una mezza maratona non esce dallo schermo: al più 10 righe, il più veloce e l\'ultimo sempre dentro', async () => {
    // La scheda non scorre (il contenuto è `pointer-events-none`): 22 righe
    // spingerebbero la tabella e «Misurata da…» fuori dallo schermo.
    const lunghi = Array.from({ length: 21 }, (_, i) => ({ km: i + 1, tempo_s: 300, passo_s: i === 14 ? 270 : 300, fc: 150, salita_m: null, discesa_m: null }))
    lunghi.push({ km: 21.1, tempo_s: 30, passo_s: 300, fc: 152, salita_m: null, discesa_m: null })
    const corsa = { ...attivita, distanza_m: 21100, dati: { ...attivita.dati, dettagli: { ...attivita.dati.dettagli, parziali: lunghi } } }
    const utente = userEvent.setup()
    apri(true, { corsa })
    await avanti(utente)
    await avanti(utente)
    expect(occhiello()).toBe('Km per km')
    const tabella = screen.getByRole('table', { name: 'Parziali' })
    const righe = [...tabella.querySelectorAll('tbody tr:not([data-salto])')]
    expect(righe).toHaveLength(10)
    expect(righe.at(-1).textContent).toContain('21,1')
    expect(tabella.querySelector('[data-piu-veloce]').textContent).toContain('4:30')
    expect(tabella.querySelectorAll('[data-salto]')).toHaveLength(2)
    expect(screen.getByText('Altri 12 km in “Vedi la corsa”')).toBeTruthy()
    expect(screen.getByText('Misurata da Garmin Forerunner 265')).toBeTruthy()
  })

  it('🔴 il km più veloce è sempre nel colore della corsa (BRAND), anche su un workout Custom', async () => {
    // Una corsa libera arrivata dall'orologio è un workout Custom: la testata
    // prende il magenta della categoria, ma forma, grafico e km più veloce
    // restano gialli (vincolo «Colore della corsa: BRAND di colori.js», dal 09/12/2026).
    const utente = userEvent.setup()
    apri(true, { sections: { category: 'Custom', isAutonomous: true } })
    await avanti(utente)
    await avanti(utente)
    expect(occhiello()).toBe('Km per km')
    const cella = screen.getByRole('table', { name: 'Parziali' }).querySelector('[data-piu-veloce] td:nth-child(2)')
    const atteso = document.createElement('span')
    atteso.style.color = BRAND
    expect(cella.style.color || getComputedStyle(cella).color).toBe(atteso.style.color)
  })

  it('senza un grafico disegnabile il suo riquadro non c\'è', async () => {
    const utente = userEvent.setup()
    const corsa = { ...attivita, dati: { ...attivita.dati, dettagli: {
      ...attivita.dati.dettagli, serie: { km: [0, null], passo_s: [300, null], fc: [140, null] },
    } } }
    apri(true, { corsa })
    await avanti(utente)
    expect(occhiello()).toBe('La tua corsa')
    expect(document.querySelector('[data-riquadro="grafico"]')).toBeNull()
    expect(screen.getByText('Misurata da Garmin Forerunner 265')).toBeTruthy()
  })

  it('senza numeri la fonte va sotto il grafico, e senza nessuno dei due non c\'è', async () => {
    const utente = userEvent.setup()
    const senzaNumeri = { ...attivita, distanza_m: null, dati: { ...attivita.dati, velocita_media_ms: null, fc_media: null, cadenza_media: null } }
    const { unmount } = apri(true, { corsa: senzaNumeri })
    await avanti(utente)
    const grafico = document.querySelector('[data-riquadro="grafico"]')
    const fonte = screen.getByText('Misurata da Garmin Forerunner 265')
    expect(grafico.compareDocumentPosition(fonte) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    unmount()

    const vuota = { ...senzaNumeri, dati: { ...senzaNumeri.dati, dettagli: { ...attivita.dati.dettagli, serie: null } } }
    apri(true, { corsa: vuota })
    await avanti(utente)
    expect(occhiello()).toBe('La tua corsa')
    expect(screen.queryByText(/Misurata da/)).toBeNull()
  })

  it('senza corsaGarmin le due schede non ci sono', async () => {
    const utente = userEvent.setup()
    apri(false)
    await avanti(utente)
    expect(screen.getByText('Ti è piaciuto questo allenamento?')).toBeTruthy()
    expect(screen.queryByText('La tua corsa')).toBeNull()
    expect(screen.queryByText('Km per km')).toBeNull()
    expect(screen.queryByText(/Misurata da/)).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Scheda \d+ di \d+$/ })).toHaveLength(5)
  })

  it('la scheda della corsa resta a schermo più delle altre: c\'è un grafico da leggere', async () => {
    ripristina = conMovimento()
    vi.useFakeTimers()
    apri()
    await scorri(6500)   // «fatto» dura il tempo normale
    expect(occhiello()).toBe('La tua corsa')
    await scorri(6500)   // alla durata normale sarebbe già passata
    expect(occhiello()).toBe('La tua corsa')
    await scorri(4000)
    expect(occhiello()).toBe('Km per km')
  })
})
