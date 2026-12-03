import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// Il completamento da un'attività (completa il workout assegnato, o crea
// l'allenamento libero, o lascia la voce grigia) vale per Garmin e per Apple
// Watch: cambia solo la tabella dove sta l'attività, la sua chiave, il segno
// nelle `sections` e il nome nelle notifiche. Se una costante di Garmin resta
// scritta a mano, un'attività Apple completerebbe il workout ma scriverebbe
// l'abbinamento nella tabella sbagliata.

// Percorso non letterale: tsc non deve seguirlo fino al file Deno.
const PERCORSO = '../../../supabase/functions/_shared/completaAttivita.ts'
const { decidi, FONTE_APPLE, FONTE_GARMIN } = await import(/* @vite-ignore */ PERCORSO)

const GIORNO = '2026-12-03'
const coll = { athleteId: 'a1', collegatoAt: '2026-11-01T00:00:00Z' }
const atleta = { name: 'Sara', surname: 'Rossi' }

/**
 * Un finto admin che registra ogni query: tabella, operazione, filtri, valori.
 * `righe[tabella]` è la riga dell'attività (lettura con maybeSingle),
 * `assegnazioni` le athlete_workouts del giorno, `legate[tabella]` le
 * assegnazioni che hanno già un'attività in quella tabella.
 */
function finto({ righe = {}, assegnazioni = [], legate = {} }) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, op: 'select', filtri: [], valori: null, colonne: null }
      query.push(q)
      const risposta = (singola) => {
        if (q.op === 'select' && singola) return { data: righe[tabella] ?? null, error: null }
        if (q.op === 'select' && tabella === 'athlete_workouts') return { data: assegnazioni, error: null }
        if (q.op === 'select' && q.filtri.some((f) => f[0] === 'in')) {
          return { data: (legate[tabella] ?? []).map((id) => ({ athlete_workout_id: id })), error: null }
        }
        if (q.op === 'insert' && tabella === 'workouts') return { data: { id: 'w-nuovo' }, error: null }
        if (q.op === 'insert' && tabella === 'athlete_workouts') return { data: { id: 'aw-nuovo' }, error: null }
        if (q.op === 'update') return { data: [{ id: 'x' }], error: null }
        return { data: null, error: null }
      }
      const b = {
        select: (c) => { if (q.op === 'select') q.colonne = c; return b },
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        neq: (k, v) => { q.filtri.push(['neq', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        in: (k, v) => { q.filtri.push(['in', k, v]); return b },
        update: (v) => { q.op = 'update'; q.valori = v; return b },
        insert: (v) => { q.op = 'insert'; q.valori = v; return b },
        delete: () => { q.op = 'delete'; return b },
        single: async () => risposta(true),
        maybeSingle: async () => risposta(true),
        then: (ok, ko) => Promise.resolve(risposta(false)).then(ok, ko),
      }
      return b
    },
  }
  return { admin, query }
}

let corpi
beforeEach(() => {
  corpi = []
  vi.stubGlobal('Deno', { env: { get: () => undefined } })
  vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
    corpi.push(JSON.parse(init.body))
    return { ok: true, status: 200, body: null }
  }))
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const corsa = (inizio) => ({
  giorno: GIORNO, tipo: 'RUNNING', durata_s: 1800, inizio, abbinamento: null, athlete_workout_id: null,
})

describe('decidi con Apple Watch', () => {
  it('completa la Corsa da fare: abbinamento su apple_attivita per apple_id, notifiche «Apple Watch»', async () => {
    const inizio = `${GIORNO}T07:00:00Z`
    const { admin, query } = finto({
      righe: { apple_attivita: corsa(inizio) },
      assegnazioni: [{ id: 'aw1', status: 'pending', completed_date: GIORNO, workout_id: 'w1', workouts: { title: 'Lungo', sections: { category: 'Running' } } }],
    })
    const esito = await decidi(admin, FONTE_APPLE, coll, atleta, 'ap1', inizio)
    expect(esito).toBe('completata')

    const stato = query.find((q) => q.op === 'update' && q.tabella === 'athlete_workouts')
    expect(stato.valori).toEqual({ status: 'completed' })
    const abb = query.find((q) => q.op === 'update' && q.valori?.athlete_workout_id === 'aw1')
    expect(abb.tabella).toBe('apple_attivita')
    expect(abb.filtri).toContainEqual(['eq', 'apple_id', 'ap1'])
    expect(query.some((q) => q.tabella === 'garmin_attivita' && q.op !== 'select')).toBe(false)

    const alCoach = corpi.find((c) => c.mode === 'coach_notification')
    expect(alCoach).toMatchObject({ action: 'completed', fonte: 'Apple Watch', workoutTitle: 'Lungo' })
    expect(alCoach.daGarmin).toBeUndefined()
    expect(corpi.find((c) => c.mode === 'garmin_registrato')).toEqual({ mode: 'garmin_registrato', athlete_workout_id: 'aw1', fonte: 'Apple Watch' })
  })

  it('senza candidati crea il libero con daApple e il titolo «da Apple Watch»', async () => {
    const inizio = `${GIORNO}T07:00:00Z`
    const { admin, query } = finto({ righe: { apple_attivita: corsa(inizio) }, assegnazioni: [] })
    const esito = await decidi(admin, FONTE_APPLE, coll, atleta, 'ap1', inizio)
    expect(esito).toBe('creata')
    const w = query.find((q) => q.op === 'insert' && q.tabella === 'workouts')
    expect(w.valori.sections).toEqual({ category: 'Custom', isAutonomous: true, daApple: true })
    expect(w.valori.title).toBe('Corsa da Apple Watch · gio 3 dic')
    const presa = query.find((q) => q.op === 'update' && q.valori?.abbinamento === 'auto')
    expect(presa.tabella).toBe('apple_attivita')
    expect(presa.filtri).toContainEqual(['eq', 'apple_id', 'ap1'])
  })
})

describe('decidi con Garmin', () => {
  it('il libero resta daGarmin e la notifica del completamento porta ancora daGarmin', async () => {
    const inizio = `${GIORNO}T07:00:00Z`
    const { admin, query } = finto({ righe: { garmin_attivita: corsa(inizio) }, assegnazioni: [] })
    expect(await decidi(admin, FONTE_GARMIN, coll, atleta, 'g1', inizio)).toBe('creata')
    const w = query.find((q) => q.op === 'insert' && q.tabella === 'workouts')
    expect(w.valori.sections).toEqual({ category: 'Custom', isAutonomous: true, daGarmin: true })
    expect(w.valori.title).toBe('Corsa da Garmin · gio 3 dic')

    const altro = finto({
      righe: { garmin_attivita: corsa(inizio) },
      assegnazioni: [{ id: 'aw1', status: 'pending', completed_date: GIORNO, workout_id: 'w1', workouts: { title: 'Lungo', sections: { category: 'Running' } } }],
    })
    corpi = []
    expect(await decidi(altro.admin, FONTE_GARMIN, coll, atleta, 'g1', inizio)).toBe('completata')
    expect(corpi.find((c) => c.mode === 'coach_notification')).toMatchObject({ daGarmin: true, fonte: 'Garmin' })
  })

  it('haAttivita legge anche apple_attivita: la corsa già fatta con l\'Apple Watch non lascia grigia una Garmin dello stesso giorno', async () => {
    const inizio = `${GIORNO}T18:00:00Z`
    const { admin, query } = finto({
      righe: { garmin_attivita: corsa(inizio) },
      assegnazioni: [{ id: 'aw1', status: 'completed', completed_date: GIORNO, workout_id: 'w1', workouts: { title: 'Lungo', sections: { category: 'Running' } } }],
      legate: { apple_attivita: ['aw1'] },
    })
    expect(await decidi(admin, FONTE_GARMIN, coll, atleta, 'g1', inizio)).toBe('creata')
    expect(query.some((q) => q.op === 'insert' && q.tabella === 'workouts')).toBe(true)
  })

  it('apple_attivita che non esiste ancora (42P01) vale «nessuna attività»', async () => {
    const inizio = `${GIORNO}T18:00:00Z`
    const { admin } = finto({
      righe: { garmin_attivita: corsa(inizio) },
      assegnazioni: [{ id: 'aw1', status: 'completed', completed_date: GIORNO, workout_id: 'w1', workouts: { title: 'Lungo', sections: { category: 'Running' } } }],
    })
    const from = admin.from
    admin.from = (t) => {
      const b = from(t)
      if (t !== 'apple_attivita') return b
      return { ...b, select: () => ({ in: async () => ({ data: null, error: { code: '42P01', message: 'relation does not exist' } }) }) }
    }
    // Assegnazione completata a mano, senza attività: resta voce grigia, nessun errore.
    expect(await decidi(admin, FONTE_GARMIN, coll, atleta, 'g1', inizio)).toBe('salvata')
  })
})
