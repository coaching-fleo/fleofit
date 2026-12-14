import { describe, it, expect } from 'vitest'
import { getNormalizedBlocks as appBlocchi, parseDuration as appDurata } from '../timerSequence'
import { intervalliDi as appIntervalli } from '../stazioniEmom'
import { testoAumento as appAumento } from '../incremento'
import {
  getNormalizedBlocks as serverBlocchi,
  parseDuration as serverDurata,
  intervalliDi as serverIntervalli,
  testoAumento as serverAumento,
} from '../../../supabase/functions/_shared/blocchiHyrox.ts'

// Perché questo test esiste
// ─────────────────────────
// Le Edge Function non importano da `src/` (il deploy non lo garantisce), quindi
// `_shared/blocchiHyrox.ts` COPIA `getNormalizedBlocks` e `parseDuration` di
// `src/lib/timerSequence.js`, `intervalliDi` di `src/lib/stazioniEmom.js` e
// `testoAumento` di `src/lib/incremento.js`.
// Questo test confronta le due letture sugli stessi casi: se una cambia senza
// l'altra, l'orologio Garmin scandisce un Hyrox diverso da quello della scheda.

const BLOCCHI = [
  { sections: { blocks: [{ id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [] }] } },
  { sections: {
    warmup: { duration: '5:00', notes: 'mobilità' },
    cashIn: [{ name: 'Burpees', reps: '10' }],
    main: { type: 'EMOM', params: { on: '1:00', off: '0:30' }, exercises: [{ name: 'Row' }] },
    cashOut: [{ name: 'Run', meters: '400m' }],
  } },
  { sections: { main: { type: 'Running', steps: [] } } },
  { sections: { main: { type: 'AMRAP', params: { duration: '12:00' } } } },
  {},
  { sections: null },
]

describe('blocchi Hyrox lato server', () => {
  it.each(BLOCCHI)('getNormalizedBlocks: server e app leggono uguale %#', (w) => {
    expect(serverBlocchi(w)).toEqual(appBlocchi(w))
  })

  it.each(['3:00', '30 sec', '1:30:00', '5', '', undefined, null, '400m', '0:45', '2,5'])(
    'parseDuration(%s): server e app uguali', (v) => {
      expect(serverDurata(v)).toBe(appDurata(v))
    })

  it.each([{ intervals: '2' }, { intervals: '9' }, {}, null, { intervals: 'x' }, { intervals: 1 }])(
    'intervalliDi(%o): server e app uguali', (ex) => {
      expect(serverIntervalli(ex)).toBe(appIntervalli(ex))
    })

  it.each([
    { reps: '10', aumento: '5' }, { meters: '200m', aumento: '100' }, { reps: '20', aumento: '-5' },
    { reps: 'Max', aumento: '5' }, { reps: '10' }, { meters: '-', reps: '-', aumento: '3' }, null,
    { meters: '20 cal', aumento: '5' },
  ])('testoAumento(%o): server e app uguali', (ex) => {
    expect(serverAumento(ex)).toBe(appAumento(ex))
  })
})
