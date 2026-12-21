import { describe, it, expect, afterEach, vi } from 'vitest'
import { format, addDays } from 'date-fns'
import { semi } from '../demoSemi'
import { stimaSoglie, soglieValide, serieForma, statoForma } from '../lib/analisiCorsa'

afterEach(() => vi.useRealTimers())

const stato = (corse, oggi) => {
  const fine = format(oggi, 'yyyy-MM-dd')
  const soglie = soglieValide(stimaSoglie(corse, oggi), null)
  const { punti } = serieForma(corse, soglie, format(addDays(oggi, -56), 'yyyy-MM-dd'), fine)
  return statoForma(punti[punti.length - 1].forma)
}

// Lunedì 21/12/2026 e giovedì 17/12/2026: due giorni della settimana diversi.
describe.each([['lunedì', '2026-12-21T10:00:00'], ['giovedì', '2026-12-17T10:00:00']])('le corse della demo, oggi è %s', (_, quando) => {
  const corseDi = (id) => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(quando))
    return semi().garmin_attivita.filter(a => a.athlete_id === id && a.id.startsWith('gac-'))
      .map(a => ({ giorno: a.giorno, fc_media: a.dati.fc_media, fc_max: a.dati.fc_max, parziali: a.dati.dettagli.parziali, durata_s: a.durata_s, distanza_m: a.distanza_m }))
  }
  it('Marco e Giulia sono carichi, Elena è fresca', () => {
    const oggi = new Date(quando)
    expect(['carico', 'troppo']).toContain(stato(corseDi('at-marco'), oggi))
    expect(['carico', 'troppo']).toContain(stato(corseDi('at-giulia'), oggi))
    expect(stato(corseDi('at-elena'), oggi)).toBe('fresco')
  })
  it('nessuna corsa libera di Sara cade in un giorno con una sua assegnazione, lezioni del centro comprese', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(quando))
    const d = semi()
    const giorni = new Set(d.athlete_workouts.filter(r => r.athlete_id === 'at-sara').map(r => r.completed_date))
    expect(d.athlete_workouts.some(r => r.athlete_id === 'at-sara' && r.lezione_id)).toBe(true)
    const sue = d.garmin_attivita.filter(g => g.id.startsWith('gac-sara-'))
    expect(sue.length).toBeGreaterThan(0)
    expect(sue.filter(g => giorni.has(g.giorno))).toEqual([])
  })
  it('Sofia e Paolo non hanno corse, Sara niente nelle ultime due settimane', () => {
    expect(corseDi('at-sofia')).toHaveLength(0)
    expect(corseDi('at-paolo')).toHaveLength(0)
    const lunScorso = format(addDays(new Date(quando), -(((new Date(quando).getDay() + 6) % 7) + 7)), 'yyyy-MM-dd')
    expect(corseDi('at-sara').filter(c => c.giorno >= lunScorso)).toHaveLength(0)
  })
})
