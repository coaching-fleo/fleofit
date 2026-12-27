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
  // L'orologio fermo: GIORNO è del 03/12 e oltre GIORNI_MASSIMI (7) l'attività non completa niente.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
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
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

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
    expect(w.valori.sections).toEqual({ category: 'Custom', isAutonomous: true, daApple: true, durataMin: 30 })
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
    expect(w.valori.sections).toEqual({ category: 'Custom', isAutonomous: true, daGarmin: true, durataMin: 30 })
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

// ── Doppioni nei due versi (spec §5.4) ─────────────────────────────────────
// Due orologi che registrano la stessa seduta (inizi a meno di 5 minuti) non
// devono dare due allenamenti: vince Garmin. Ma solo per l'orario: un Garmin
// la mattina e un Apple Watch la sera danno tutti e due.

const { segnaDoppioneApple, adottaDaApple } = await import(/* @vite-ignore */ PERCORSO)
const PERCORSO_WEBHOOK = '../../../supabase/functions/garmin-webhook/attivita.ts'

/**
 * Finto admin a liste: `tabelle[t]` sono le righe di quella tabella. Le
 * select con gte/lte filtrano su `inizio` e `athlete_id`; maybeSingle torna
 * la prima riga che passa gli eq. `errori[t]` fa fallire ogni lettura di t.
 */
function fintoListe({ tabelle = {}, errori = {} }) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, op: 'select', filtri: [], valori: null, colonne: null }
      query.push(q)
      const passa = (r) => q.filtri.every(([op, k, v]) => {
        if (op === 'eq') return r[k] === v
        if (op === 'gte') return Date.parse(r[k]) >= Date.parse(v)
        if (op === 'lte') return Date.parse(r[k]) <= Date.parse(v)
        if (op === 'is') return (r[k] ?? null) === v
        return true
      })
      const risposta = (singola) => {
        if (errori[tabella] && q.op === 'select') return { data: null, error: errori[tabella] }
        const righe = (tabelle[tabella] ?? []).filter(passa)
        if (q.op === 'select') return { data: singola ? (righe[0] ?? null) : righe, error: null }
        if (q.op === 'update') return { data: righe.map(() => ({ id: 'x' })), error: null }
        if (q.op === 'insert') return { data: { id: `${tabella}-nuovo` }, error: null }
        return { data: null, error: null }
      }
      const b = {
        select: (c) => { if (q.op === 'select') q.colonne = c; return b },
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        neq: (k, v) => { q.filtri.push(['neq', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        in: (k, v) => { q.filtri.push(['in', k, v]); return b },
        gte: (k, v) => { q.filtri.push(['gte', k, v]); return b },
        lte: (k, v) => { q.filtri.push(['lte', k, v]); return b },
        order: () => b,
        update: (v) => { q.op = 'update'; q.valori = v; return b },
        upsert: (v) => { q.op = 'upsert'; q.valori = v; return b },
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

const ore = (hh, mm) => `${GIORNO}T${hh}:${mm}:00.000Z`
const rigaGarmin = (id, inizio, extra = {}) => ({
  garmin_id: id, athlete_id: 'a1', inizio, athlete_workout_id: null, abbinamento: null, dati: {}, ...extra,
})
const rigaApple = (id, inizio, extra = {}) => ({
  apple_id: id, athlete_id: 'a1', inizio, athlete_workout_id: null, abbinamento: null, dati: { fc: 1 }, ...extra,
})
const scritture = (query, tabella) => query.filter((q) => q.tabella === tabella && q.op !== 'select')

describe('segnaDoppioneApple: Apple arriva dopo Garmin', () => {
  it('Garmin alle 07:00, Apple alle 07:02: la Apple prende doppioneDi e abbinamento «atleta», nessun workout toccato', async () => {
    const { admin, query } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g1', ore('07', '00'))], apple_attivita: [rigaApple('ap1', ore('07', '02'))] },
    })
    expect(await segnaDoppioneApple(admin, 'a1', 'ap1', ore('07', '02'))).toBe(true)
    const [up] = scritture(query, 'apple_attivita')
    expect(up.op).toBe('update')
    expect(up.valori).toEqual({ abbinamento: 'atleta', dati: { fc: 1, doppioneDi: 'g1' } })
    expect(up.filtri).toContainEqual(['eq', 'apple_id', 'ap1'])
    expect(up.filtri).toContainEqual(['eq', 'athlete_id', 'a1'])
    expect(query.some((q) => q.tabella === 'athlete_workouts' || q.tabella === 'workouts')).toBe(false)
    expect(scritture(query, 'garmin_attivita')).toEqual([])
    expect(corpi).toEqual([])
  })

  it('Garmin alle 07:00, Apple alle 19:00: nessun doppione, la Apple non si tocca', async () => {
    const { admin, query } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g1', ore('07', '00'))], apple_attivita: [rigaApple('ap1', ore('19', '00'))] },
    })
    expect(await segnaDoppioneApple(admin, 'a1', 'ap1', ore('19', '00'))).toBe(false)
    expect(scritture(query, 'apple_attivita')).toEqual([])
  })

  it('una Garmin di un altro atleta alla stessa ora non conta', async () => {
    const { admin, query } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g9', ore('07', '00'), { athlete_id: 'a2' })], apple_attivita: [rigaApple('ap1', ore('07', '01'))] },
    })
    expect(await segnaDoppioneApple(admin, 'a1', 'ap1', ore('07', '01'))).toBe(false)
    expect(scritture(query, 'apple_attivita')).toEqual([])
  })

  it('a 5 minuti esatti non è la stessa seduta', async () => {
    const { admin } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g1', ore('07', '00'))], apple_attivita: [rigaApple('ap1', ore('07', '05'))] },
    })
    expect(await segnaDoppioneApple(admin, 'a1', 'ap1', ore('07', '05'))).toBe(false)
  })
})

describe('adottaDaApple: Garmin arriva dopo Apple', () => {
  it('Apple già abbinata: la Garmin ne prende il posto, la Apple si stacca con doppioneDi, nessuna notifica', async () => {
    const { admin, query } = fintoListe({
      tabelle: {
        garmin_attivita: [rigaGarmin('g1', ore('07', '00'))],
        apple_attivita: [rigaApple('ap1', ore('07', '01'), { athlete_workout_id: 'aw1', abbinamento: 'auto' })],
      },
    })
    const avvisi = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(await adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).toBe('adottata')
      // la Apple staccata aveva un workout: si logga, con gli id e basta
      expect(avvisi).toHaveBeenCalledTimes(1)
      expect(avvisi.mock.calls[0][0]).toContain('aw1')
    } finally { avvisi.mockRestore() }
    const [g] = scritture(query, 'garmin_attivita')
    expect(g.valori).toEqual({ athlete_workout_id: 'aw1', abbinamento: 'auto' })
    expect(g.filtri).toEqual(expect.arrayContaining([
      ['eq', 'garmin_id', 'g1'], ['eq', 'athlete_id', 'a1'], ['is', 'athlete_workout_id', null], ['is', 'abbinamento', null],
    ]))
    const [ap] = scritture(query, 'apple_attivita')
    expect(ap.valori).toEqual({ athlete_workout_id: null, abbinamento: 'atleta', dati: { fc: 1, doppioneDi: 'g1' } })
    expect(ap.filtri).toContainEqual(['eq', 'apple_id', 'ap1'])
    expect(query.some((q) => q.tabella === 'athlete_workouts' || q.tabella === 'workouts')).toBe(false)
    expect(corpi).toEqual([])
  })

  it('Apple abbinata ma la Garmin non è più libera: la Apple si segna lo stesso, «segnata»', async () => {
    const { admin, query } = fintoListe({
      tabelle: {
        garmin_attivita: [rigaGarmin('g1', ore('07', '00'), { abbinamento: 'atleta' })],
        apple_attivita: [rigaApple('ap1', ore('07', '01'), { athlete_workout_id: 'aw1', abbinamento: 'auto' })],
      },
    })
    expect(await adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).toBe('segnata')
    const [ap] = scritture(query, 'apple_attivita')
    expect(ap.valori.dati.doppioneDi).toBe('g1')
  })

  it('Apple libera: «segnata», solo la Apple prende doppioneDi', async () => {
    const { admin, query } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g1', ore('07', '00'))], apple_attivita: [rigaApple('ap1', ore('06', '57'))] },
    })
    expect(await adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).toBe('segnata')
    expect(scritture(query, 'garmin_attivita')).toEqual([])
    const [ap] = scritture(query, 'apple_attivita')
    expect(ap.valori).toEqual({ athlete_workout_id: null, abbinamento: 'atleta', dati: { fc: 1, doppioneDi: 'g1' } })
  })

  it('Apple alle 19:00 e Garmin alle 07:00: «nessuna», la Apple non si tocca', async () => {
    const { admin, query } = fintoListe({
      tabelle: { garmin_attivita: [rigaGarmin('g1', ore('07', '00'))], apple_attivita: [rigaApple('ap1', ore('19', '00'), { abbinamento: 'auto', athlete_workout_id: 'aw1' })] },
    })
    expect(await adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).toBe('nessuna')
    expect(scritture(query, 'apple_attivita')).toEqual([])
    expect(scritture(query, 'garmin_attivita')).toEqual([])
  })

  it('una Apple già doppione di un\'altra Garmin non si riprende; fra due candidate vince la più vicina', async () => {
    const { admin, query } = fintoListe({
      tabelle: {
        garmin_attivita: [rigaGarmin('g2', ore('07', '00'))],
        apple_attivita: [
          rigaApple('ap0', ore('07', '00'), { abbinamento: 'atleta', dati: { doppioneDi: 'g1' } }),
          rigaApple('ap1', ore('07', '04')),
          rigaApple('ap2', ore('06', '59')),
        ],
      },
    })
    expect(await adottaDaApple(admin, 'a1', 'g2', ore('07', '00'))).toBe('segnata')
    const scritte = scritture(query, 'apple_attivita')
    expect(scritte).toHaveLength(1)
    expect(scritte[0].filtri).toContainEqual(['eq', 'apple_id', 'ap2'])
  })

  it('apple_attivita che non esiste ancora: «nessuna», senza errori', async () => {
    const { admin } = fintoListe({ errori: { apple_attivita: { code: 'PGRST205', message: 'manca' } } })
    expect(await adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).toBe('nessuna')
  })

  it('un altro errore di lettura si lancia', async () => {
    const { admin } = fintoListe({ errori: { apple_attivita: { code: '500', message: 'giù' } } })
    await expect(adottaDaApple(admin, 'a1', 'g1', ore('07', '00'))).rejects.toThrow()
  })
})

describe('gestisci di Garmin con una Apple della stessa seduta', () => {
  const push = { garmin_id: 'g1', garminUserId: 'gu1', inizio: ore('07', '00'), giorno: GIORNO, tipo: 'RUNNING', durata_s: 1800, distanza_m: 5000, dati: {} }
  const base = (apple) => ({
    garmin_collegamenti: [{ garmin_user_id: 'gu1', athlete_id: 'a1', collegato_at: '2026-11-01T00:00:00Z', stato: 'attivo' }],
    athletes: [{ id: 'a1', name: 'Sara', surname: 'Rossi', deleted_at: null }],
    garmin_attivita: [rigaGarmin('g1', ore('07', '00'), { giorno: GIORNO, tipo: 'RUNNING', durata_s: 1800 })],
    apple_attivita: [apple],
    athlete_workouts: [],
  })

  it('adottata: «salvata» senza passare da decidi (nessun completamento, nessun libero, nessuna notifica)', async () => {
    const { gestisci } = await import(/* @vite-ignore */ PERCORSO_WEBHOOK)
    const { admin, query } = fintoListe({ tabelle: base(rigaApple('ap1', ore('07', '02'), { athlete_workout_id: 'aw1', abbinamento: 'auto' })) })
    expect(await gestisci(admin, push)).toBe('salvata')
    expect(query.some((q) => q.tabella === 'athlete_workouts' || q.tabella === 'workouts')).toBe(false)
    expect(corpi).toEqual([])
  })

  it('Apple libera: segnata, e decidi di Garmin corre (crea il libero da Garmin)', async () => {
    const { gestisci } = await import(/* @vite-ignore */ PERCORSO_WEBHOOK)
    const { admin, query } = fintoListe({ tabelle: base(rigaApple('ap1', ore('07', '02'))) })
    expect(await gestisci(admin, push)).toBe('creata')
    expect(query.some((q) => q.tabella === 'athlete_workouts' && q.op === 'select')).toBe(true)
    const [ap] = scritture(query, 'apple_attivita')
    expect(ap.valori.dati.doppioneDi).toBe('g1')
  })

  it('un errore sul lato Apple non ferma la decisione di Garmin: si logga e decidi corre', async () => {
    const { gestisci } = await import(/* @vite-ignore */ PERCORSO_WEBHOOK)
    const tabelle = base(rigaApple('ap1', ore('07', '02')))
    const { admin, query } = fintoListe({ tabelle, errori: { apple_attivita: { code: '500', message: 'giù' } } })
    const avvisi = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errori = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await gestisci(admin, push)).toBe('creata')
      expect(query.some((q) => q.tabella === 'athlete_workouts' && q.op === 'select')).toBe(true)
    } finally { avvisi.mockRestore(); errori.mockRestore() }
  })
})
