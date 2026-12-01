import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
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
    expect(sezione.querySelector('[data-esito="dentro"]')).toBeTruthy()
    // I giri sono già nel confronto: la tabella «Giri» non si ripete.
    expect(screen.queryByRole('table', { name: 'Giri' })).toBeNull()
  })

  it('un buco nella serie interrompe la linea del passo', () => {
    render(<FoglioCorsaGarmin attivita={corsa()} onChiudi={() => {}} />)
    expect(document.querySelectorAll('[data-linea="passo"]')).toHaveLength(2)
  })
})
