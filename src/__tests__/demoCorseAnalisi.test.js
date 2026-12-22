import { describe, it, expect, afterEach, vi } from 'vitest'
import { format, addDays, startOfWeek } from 'date-fns'
import { semi } from '../demoSemi'
import { periodoSquadra, righeSquadra } from '../lib/corsaSquadra'
import { calcolaLato, dateSezione } from '../components/corsa/analisi/lato'

afterEach(() => vi.useRealTimers())

// Le corse come le restituisce `leggiCorseAnalisi`, e le righe della lista di squadra a 8 settimane.
const corseDi = (d, id) => d.garmin_attivita.filter(a => a.athlete_id === id && a.tipo === 'RUNNING')
  .map(a => ({ giorno: a.giorno, fc_media: a.dati.fc_media, fc_max: a.dati.fc_max, parziali: a.dati.dettagli?.parziali ?? null, durata_s: a.durata_s, distanza_m: a.distanza_m }))
const lista = (oggi) => {
  const d = semi()
  const lunedi = startOfWeek(oggi, { weekStartsOn: 1 })
  const periodo = periodoSquadra(format(addDays(lunedi, -49), 'yyyy-MM-dd'), format(addDays(lunedi, 6), 'yyyy-MM-dd'), oggi)
  const chi = d.athletes.filter(a => ['at-sara', 'at-marco', 'at-luca', 'at-giulia', 'at-elena'].includes(a.id))
  return righeSquadra(chi, Object.fromEntries(chi.map(a => [a.id, { corse: corseDi(d, a.id), guasto: false }])), periodo).righe
}

// La demo si apre in un giorno qualunque: gli stati della lista devono restare vari e credibili.
it.each([15, 16, 17, 18, 19, 20, 21, 22])('la lista di squadra ha tutti gli stati, aperta il %i dicembre', (giorno) => {
  const oggi = new Date(`2026-12-${giorno}T10:00:00`)
  vi.useFakeTimers(); vi.setSystemTime(oggi)
  const righe = lista(oggi)
  expect(Object.fromEntries(righe.map(r => [r.id, r.stato]))).toEqual({
    'at-giulia': 'troppo', 'at-marco': 'carico', 'at-luca': 'equilibrio', 'at-sara': 'equilibrio', 'at-elena': 'fresco',
  })
  expect(righe[0].id).toBe('at-giulia')
  expect(righe[0].forma).toBeGreaterThan(-35)
})

// Il report dell'atleta sulle ultime `n` settimane.
const report = (d, id, n, oggi) => {
  const lunedi = startOfWeek(oggi, { weekStartsOn: 1 })
  const p = { da: format(addDays(lunedi, -7 * (n - 1)), 'yyyy-MM-dd'), a: format(addDays(lunedi, 6), 'yyyy-MM-dd') }
  const { fine, dal } = dateSezione(p, oggi)
  return calcolaLato({ corse: corseDi(d, id).filter(c => c.giorno >= dal), ...p, fine, delCoach: null, assegnazioni: [] })
}
it.each([15, 16, 17, 18, 19, 20, 21])('aperta il %i dicembre: corrono per lo più piano, con corse dure, e la Forma non cambia col periodo', (giorno) => {
  const oggi = new Date(`2026-12-${giorno}T10:00:00`)
  vi.useFakeTimers(); vi.setSystemTime(oggi)
  const d = semi()
  for (const id of ['at-sara', 'at-marco', 'at-luca', 'at-giulia', 'at-elena']) {
    const { intensita: i, soglie } = report(d, id, 8, oggi)
    const quota = (v) => v / (i.facile + i.medio + i.duro)
    expect(soglie.fcSoglia).not.toBeNull()
    expect(quota(i.facile)).toBeGreaterThan(id === 'at-giulia' ? 0.4 : 0.6) // Giulia sta esagerando
    expect(quota(i.duro)).toBeGreaterThan(0.04)
    const forme = [4, 8, 12, 26].map(n => report(d, id, n, oggi).forma.punti.at(-1).forma)
    expect(Math.max(...forme) - Math.min(...forme)).toBeLessThan(1)
  }
})

// Lunedì 21/12/2026 e giovedì 17/12/2026: due giorni della settimana diversi.
describe.each([['lunedì', '2026-12-21T10:00:00'], ['giovedì', '2026-12-17T10:00:00']])('le corse della demo, oggi è %s', (_, quando) => {
  const libere = (id) => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(quando))
    return semi().garmin_attivita.filter(a => a.athlete_id === id && a.id.startsWith('gac-'))
  }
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
    expect(libere('at-sofia')).toHaveLength(0)
    expect(libere('at-paolo')).toHaveLength(0)
    const lunScorso = format(addDays(new Date(quando), -(((new Date(quando).getDay() + 6) % 7) + 7)), 'yyyy-MM-dd')
    expect(libere('at-sara').filter(c => c.giorno >= lunScorso)).toHaveLength(0)
  })
})
