import { describe, it, expect, vi } from 'vitest'

// Il tempo dell'orologio per la challenge: sta accanto al risultato, solo per il
// confronto dello staff. Il tempo ufficiale (tempo_ms) non si tocca mai.
const PERCORSO = '../../../supabase/functions/_shared/challengeOrologio.ts'
const { abbinaChallenge } = await import(/* @vite-ignore */ PERCORSO)
const COMPLETA = '../../../supabase/functions/_shared/completaAttivita.ts'
const { FONTE_GARMIN, FONTE_APPLE } = await import(/* @vite-ignore */ COMPLETA)

const riga = { giorno: '2026-12-14', durata_s: 612 }

/** Un finto admin: risposte per tabella, ogni query registrata. `errori[tabella]` simula un errore. */
function finto({ assegnazioni = [], risultati = [], legate = [], errori = {} }) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, op: 'select', filtri: [], valori: null }
      query.push(q)
      const risposta = () => {
        if (errori[tabella]) return { data: null, error: errori[tabella] }
        if (q.op === 'update') return { data: [{ id: 'x' }], error: null }
        if (tabella === 'athlete_workouts') return { data: assegnazioni, error: null }
        if (tabella === 'challenge_risultati') return { data: risultati, error: null }
        return { data: legate.map((id) => ({ athlete_workout_id: id })), error: null }
      }
      const b = {
        select: () => b,
        maybeSingle: async () => ({ data: { ...riga, tipo: 'running', inizio: '2026-12-14T10:00:00Z', abbinamento: null, athlete_workout_id: null }, error: null }),
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        in: (k, v) => { q.filtri.push(['in', k, v]); return b },
        update: (v) => { q.op = 'update'; q.valori = v; return b },
        then: (ok, ko) => Promise.resolve(risposta()).then(ok, ko),
      }
      return b
    },
  }
  return { admin, query }
}

const tentativo = { id: 'aw1', workouts: { sections: { challenge: 'c1', category: 'Hyrox' } } }
const normale = { id: 'aw2', workouts: { sections: { category: 'Hyrox' } } }
const scritture = (query, tabella) => query.filter((q) => q.tabella === tabella && q.op === 'update')

describe('abbinaChallenge', () => {
  it('lega l\'attività al tentativo e scrive solo il tempo dell\'orologio (Garmin)', async () => {
    const { admin, query } = finto({
      assegnazioni: [normale, tentativo],
      risultati: [{ athlete_workout_id: 'aw1', tempo_orologio_ms: null }],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(true)
    const [r] = scritture(query, 'challenge_risultati')
    expect(r.valori).toEqual({ tempo_orologio_ms: 612000, fonte_orologio: 'garmin' })
    expect(r.valori).not.toHaveProperty('tempo_ms')
    expect(r.filtri).toContainEqual(['eq', 'athlete_workout_id', 'aw1'])
    const [a] = scritture(query, 'garmin_attivita')
    expect(a.valori).toEqual({ athlete_workout_id: 'aw1', abbinamento: 'auto' })
    expect(a.filtri).toContainEqual(['eq', 'garmin_id', 'g1'])
    // lo stato dell'assegnazione non si tocca
    expect(scritture(query, 'athlete_workouts')).toHaveLength(0)
  })

  it('con l\'Apple Watch scrive «apple» e usa la sua tabella', async () => {
    const { admin, query } = finto({
      assegnazioni: [tentativo], risultati: [{ athlete_workout_id: 'aw1', tempo_orologio_ms: null }],
    })
    expect(await abbinaChallenge(admin, FONTE_APPLE, 'a1', 'ap1', riga)).toBe(true)
    expect(scritture(query, 'challenge_risultati')[0].valori.fonte_orologio).toBe('apple')
    expect(scritture(query, 'apple_attivita')).toHaveLength(1)
  })

  it('nessuna challenge quel giorno: false, nessuna scrittura', async () => {
    const { admin, query } = finto({ assegnazioni: [normale] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(false)
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('il risultato non c\'è ancora (il telefono non ha salvato): false', async () => {
    const { admin, query } = finto({ assegnazioni: [tentativo], risultati: [] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(false)
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('il tempo dell\'orologio c\'è già: false, non si sovrascrive', async () => {
    const { admin, query } = finto({
      assegnazioni: [tentativo], risultati: [{ athlete_workout_id: 'aw1', tempo_orologio_ms: 500000 }],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(false)
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('un\'altra attività è già legata al tentativo: false', async () => {
    const { admin } = finto({
      assegnazioni: [tentativo], legate: ['aw1'],
      risultati: [{ athlete_workout_id: 'aw1', tempo_orologio_ms: null }],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(false)
  })

  it('tabella della challenge assente (42P01 o PGRST205): false senza errore', async () => {
    for (const code of ['42P01', 'PGRST205']) {
      const { admin } = finto({ assegnazioni: [tentativo], errori: { challenge_risultati: { code, message: 'x' } } })
      expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe(false)
    }
  })

  it('un errore vero si propaga', async () => {
    const { admin } = finto({ errori: { athlete_workouts: { code: '500', message: 'boom' } } })
    await expect(abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).rejects.toThrow()
  })
})

describe('decidi con un tentativo della challenge', () => {
  it('si ferma lì: nessuna notifica, nessun completamento del workout', async () => {
    const { decidi } = await import(/* @vite-ignore */ COMPLETA)
    const fetchSpia = vi.fn()
    vi.stubGlobal('fetch', fetchSpia)
    const { admin, query } = finto({
      assegnazioni: [tentativo], risultati: [{ athlete_workout_id: 'aw1', tempo_orologio_ms: null }],
    })
    const esito = await decidi(admin, FONTE_GARMIN, { athleteId: 'a1', collegatoAt: '2026-11-01T00:00:00Z' }, {}, 'g1', '2026-12-14T10:00:00Z')
    vi.unstubAllGlobals()
    expect(esito).toBe('salvata')
    expect(fetchSpia).not.toHaveBeenCalled()
    expect(scritture(query, 'athlete_workouts')).toHaveLength(0)
    expect(scritture(query, 'challenge_risultati')).toHaveLength(1)
  })
})
