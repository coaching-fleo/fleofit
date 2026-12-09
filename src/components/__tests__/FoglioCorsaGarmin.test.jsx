import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import FoglioCorsaGarmin from '../FoglioCorsaGarmin'

// Una corsa INVENTATA, nella forma di `garmin_attivita.dati.dettagli` v1
// (supabase/functions/_shared/compattaCorsa.ts).
const parziali = [
  { km: 1, tempo_s: 320, passo_s: 320, fc: 140, salita_m: 5, discesa_m: 2, cadenza: 166 },
  { km: 2, tempo_s: 305, passo_s: 305, fc: 148, salita_m: null, discesa_m: null, cadenza: 168 },
  { km: 3, tempo_s: 300, passo_s: 300, fc: 152, salita_m: 3, discesa_m: 6, cadenza: 170 },
  { km: 3.4, tempo_s: 118, passo_s: 295, fc: 155, salita_m: 0, discesa_m: 0, cadenza: null },
]
const serie = {
  km: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.4],
  passo_s: [330, 320, 310, null, 305, 300, 298, 295],
  fc: [130, 138, 142, 146, 150, null, 154, 156],
  alt: [100, 102, 105, 104, 103, 101, 99, 100],
}
const giri = [
  { n: 1, distanza_m: 1000, tempo_s: 320, passo_s: 320, fc: 140 },
  { n: 2, distanza_m: 1000, tempo_s: 253, passo_s: 253, fc: 165 },
  { n: 3, distanza_m: 1400, tempo_s: 420, passo_s: 300, fc: 150 },
]
const forma = { punti: [[0, 0, 0], [0.4, 0.2, 1], [0.8, 0.6, 3], [1, 1, 4], [0.5, 0.9, 2]] }

const corsa = (extra = {}) => ({
  garmin_id: 'g1', tipo: 'RUNNING', giorno: '2026-11-30', distanza_m: 3400, durata_s: 1043,
  dati: {
    dispositivo: 'Forerunner 265', velocita_media_ms: 3.26, fc_media: 149, cadenza_media: 168,
    dettagli: { versione: 1, parziali, serie, giri, forma, programma: null, ...extra },
  },
})

describe('FoglioCorsaGarmin', () => {
  it('VoiceOver legge la fonte vera: una corsa Apple non si chiama «Garmin»', () => {
    const { garmin_id, ...resto } = corsa()
    const apple = { ...resto, apple_id: 'a1', dati: { ...resto.dati, dispositivo: undefined } }
    render(<FoglioCorsaGarmin attivita={apple} onChiudi={() => {}} />)
    const foglio = screen.getByRole('dialog')
    expect(foglio.getAttribute('aria-label')).toMatch(/^Apple Watch · /)
    expect(garmin_id).toBe('g1')
  })

  it('il foglio mostra forma, parziali e la fonte Garmin', () => {
    render(<FoglioCorsaGarmin attivita={corsa()} onChiudi={() => {}} />)
    expect(screen.getByLabelText('Forma del percorso')).toBeTruthy()
    expect(screen.getByText('Garmin Forerunner 265')).toBeTruthy()
    const tabella = screen.getByRole('table', { name: 'Parziali' })
    expect(within(tabella).getAllByRole('row').filter(r => r.querySelector('td'))).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Chiudi' })).toBeTruthy()
    // Il grafico e i giri ci sono; senza programma, niente colonna «Chiesto».
    expect(screen.getByLabelText('Grafico della corsa')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Giri' })).toBeTruthy()
    expect(screen.queryByText('Chiesto')).toBeNull()
  })

  it('corsa a ripetute senza programma: i passi al posto dei giri, e il riscaldamento si apre', () => {
    const g = (n, d, t, p) => ({ n, distanza_m: d, tempo_s: t, passo_s: p, fc: 150 })
    const ripetute = [
      g(1, 1000, 310, 310), g(2, 1000, 280, 280), g(3, 140, 90, 640),
      g(4, 1000, 225, 225), g(5, 130, 90, 690), g(6, 1000, 222, 222), g(7, 130, 90, 690),
      g(8, 1000, 300, 300), g(9, 600, 180, 300),
    ]
    render(<FoglioCorsaGarmin attivita={corsa({ giri: ripetute })} onChiudi={() => {}} />)
    expect(screen.queryByRole('table', { name: 'Giri' })).toBeNull()
    const tabella = screen.getByRole('table', { name: 'Passi della corsa' })
    const tipi = within(tabella).getAllByRole('row').map(r => r.getAttribute('data-passo')).filter(Boolean)
    expect(tipi).toEqual(['riscaldamento', 'recupero', 'corsa', 'recupero', 'corsa', 'recupero', 'defaticamento'])
    expect(within(tabella).queryByText('Giro 1')).toBeNull()
    fireEvent.click(within(tabella).getByRole('button', { name: /Riscaldamento/ }))
    expect(within(tabella).getByText('Giro 1')).toBeTruthy()
    expect(within(tabella).getByText('Giro 2')).toBeTruthy()
  })

  it('giri dal file FIT: i passi dell\'allenamento, coi decimi come Garmin Connect', () => {
    const f = (n, d, t, tipo, step) => ({ n, distanza_m: d, tempo_s: t, passo_s: Math.round(t / (d / 1000)), fc: 150, tipo, step })
    const giriFit = [
      f(1, 1004, 311.2, 'riscaldamento', 0), f(2, 996, 278.2, 'riscaldamento', 0), f(3, 143, 90, 'recupero', 1),
      f(4, 1000, 223.7, 'corsa', 2), f(5, 1590, 476.5, 'defaticamento', 3),
    ]
    render(<FoglioCorsaGarmin attivita={corsa({ giri: giriFit, giri_fonte: 'fit' })} onChiudi={() => {}} />)
    const tabella = screen.getByRole('table', { name: 'Passi della corsa' })
    expect(within(tabella).getByText('9:49.4')).toBeTruthy()
    expect(within(tabella).getByText('1:30.0')).toBeTruthy()
    expect(within(tabella).getByText('3:43.7')).toBeTruthy()
    expect(screen.getByText(/Passi dell'allenamento eseguito sull'orologio/)).toBeTruthy()
  })

  it('tapis roulant: niente forma, nessun riquadro vuoto', () => {
    const a = corsa({ forma: null })
    a.tipo = 'TREADMILL_RUNNING'
    render(<FoglioCorsaGarmin attivita={a} onChiudi={() => {}} />)
    expect(screen.queryByLabelText('Forma del percorso')).toBeNull()
    expect(document.querySelector('[data-riquadro="forma"]')).toBeNull()
  })

  it('con programma: colonna «Chiesto» ed esiti', () => {
    const programma = [
      { tipo: 'riscaldamento', obiettivo: 'libero' },
      { tipo: 'corsa', obiettivo: 'passo', veloce_s: 240, lento_s: 250 },
      { tipo: 'defaticamento', obiettivo: 'zona', zona: 2 },
    ]
    render(<FoglioCorsaGarmin attivita={corsa({ programma })} onChiudi={() => {}} />)
    const sezione = screen.getByRole('region', { name: 'Programma e realtà' })
    expect(within(sezione).getByText('Chiesto')).toBeTruthy()
    expect(within(sezione).getByText('4:00–4:10 /km')).toBeTruthy()
    // L'esito colora il passo fatto: niente pallino accanto, che sbilancia la colonna.
    const dentro = sezione.querySelector('[data-esito="dentro"]')
    expect(dentro.textContent).toContain('/km')
    expect(dentro.className).toContain('text-green-400')
    expect(sezione.querySelector('.rounded-full')).toBeNull()
    expect(within(sezione).getByText(/in verde i giri nel passo chiesto/i)).toBeTruthy()
    // I giri sono già nel confronto: la tabella «Giri» non si ripete.
    expect(screen.queryByRole('table', { name: 'Giri' })).toBeNull()
  })

  it('un buco nella serie interrompe la linea del passo', () => {
    render(<FoglioCorsaGarmin attivita={corsa()} onChiudi={() => {}} />)
    expect(document.querySelectorAll('[data-linea="passo"]')).toHaveLength(2)
  })
})

// Dal calendario la riga arriva senza i dettagli (leggiAttivitaPeriodo legge
// solo `dettagli_v`): il foglio li scarica all'apertura, uno alla volta.
describe('FoglioCorsaGarmin aperto dal calendario', () => {
  const dalCalendario = () => {
    const a = corsa()
    const { dettagli, ...riepilogo } = a.dati
    return { attivita: { ...a, dati: riepilogo, dettagli_v: 1 }, dettagli }
  }

  it('scarica i dettagli all\'apertura: prima «Carico…», poi parziali e forma', async () => {
    const { attivita, dettagli } = dalCalendario()
    let rispondi
    const leggiDettagli = vi.fn(() => new Promise(r => { rispondi = r }))
    render(<FoglioCorsaGarmin attivita={attivita} leggiDettagli={leggiDettagli} onChiudi={() => {}} />)
    expect(leggiDettagli).toHaveBeenCalledWith(attivita)
    expect(screen.getByText('Carico la corsa…')).toBeTruthy()
    // I numeri del riepilogo ci sono già.
    expect(screen.getByText('Passo medio')).toBeTruthy()
    rispondi(dettagli)
    expect(await screen.findByRole('table', { name: 'Parziali' })).toBeTruthy()
    expect(screen.getByLabelText('Forma del percorso')).toBeTruthy()
    expect(screen.queryByText('Carico la corsa…')).toBeNull()
  })

  it('se la lettura fallisce (o torna vuota) lo dice, e il foglio resta', async () => {
    const { attivita } = dalCalendario()
    render(<FoglioCorsaGarmin attivita={attivita} leggiDettagli={async () => null} onChiudi={() => {}} />)
    expect(await screen.findByText(/Non riesco a caricare i dettagli della corsa/)).toBeTruthy()
    expect(screen.queryByRole('table', { name: 'Parziali' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Chiudi' })).toBeTruthy()
  })

  it('con i dettagli già in mano (la scheda workout) non scarica niente', () => {
    const leggiDettagli = vi.fn()
    render(<FoglioCorsaGarmin attivita={corsa()} leggiDettagli={leggiDettagli} onChiudi={() => {}} />)
    expect(leggiDettagli).not.toHaveBeenCalled()
  })
})
