import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Il tempo dell'orologio per la challenge: sta accanto al risultato, solo per il
// confronto dello staff. Il tempo ufficiale (tempo_ms) non si tocca mai.
const PERCORSO = '../../../supabase/functions/_shared/challengeOrologio.ts'
const { abbinaChallenge } = await import(/* @vite-ignore */ PERCORSO)
const COMPLETA = '../../../supabase/functions/_shared/completaAttivita.ts'
const { FONTE_GARMIN, FONTE_APPLE } = await import(/* @vite-ignore */ COMPLETA)

// Una HIIT 10:00 -> 10:10:12; il telefono ha salvato alle 10:10:30.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-14T20:00:00Z')) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const riga = { giorno: '2026-12-14', durata_s: 612, tipo: 'HIIT', inizio: '2026-12-14T10:00:00Z', abbinamento: null, athlete_workout_id: null }
const SALVATO = '2026-12-14T10:10:30Z'
const ris = (id, extra = {}) => ({ athlete_workout_id: id, tempo_orologio_ms: null, creato_il: SALVATO, tempo_ms: 600000, ...extra })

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
        maybeSingle: async () => ({ data: riga, error: null }),
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        in: (k, v) => { q.filtri.push(['in', k, v]); return b },
        neq: (k, v) => { q.filtri.push(['neq', k, v]); return b },
        insert: (v) => { q.op = 'insert'; q.valori = v; return b },
        single: async () => ({ data: { id: 'nuovo' }, error: null }),
        update: (v) => { q.op = 'update'; q.valori = v; return b },
        then: (ok, ko) => Promise.resolve(risposta()).then(ok, ko),
      }
      return b
    },
  }
  return { admin, query }
}

// Il tentativo è cominciato alle 10:00 (workouts.created_at, quando gira challenge_inizia).
const tentativo = { id: 'aw1', workouts: { created_at: '2026-12-14T10:00:00Z', sections: { challenge: 'c1', category: 'Hyrox' } } }
const normale = { id: 'aw2', workouts: { sections: { category: 'Hyrox' } } }
const scritture = (query, tabella) => query.filter((q) => q.tabella === tabella && q.op === 'update')

describe('abbinaChallenge', () => {
  it('lega l\'attività al tentativo e scrive solo il tempo dell\'orologio (Garmin)', async () => {
    const { admin, query } = finto({
      assegnazioni: [normale, tentativo],
      risultati: [ris('aw1')],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('abbinata')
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
      assegnazioni: [tentativo], risultati: [ris('aw1')],
    })
    expect(await abbinaChallenge(admin, FONTE_APPLE, 'a1', 'ap1', riga)).toBe('abbinata')
    expect(scritture(query, 'challenge_risultati')[0].valori.fonte_orologio).toBe('apple')
    expect(scritture(query, 'apple_attivita')).toHaveLength(1)
  })

  it('nessuna challenge quel giorno: false, nessuna scrittura', async () => {
    const { admin, query } = finto({ assegnazioni: [normale] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('no')
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('il risultato non c\'è ancora (il telefono non ha salvato): aspetta, nessuna scrittura', async () => {
    const { admin, query } = finto({ assegnazioni: [tentativo], risultati: [] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('aspetta')
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('il tempo dell\'orologio c\'è già: false, non si sovrascrive', async () => {
    const { admin, query } = finto({
      assegnazioni: [tentativo], risultati: [ris('aw1', { tempo_orologio_ms: 500000 })],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('no')
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('un\'altra attività è già legata al tentativo: false', async () => {
    const { admin } = finto({
      assegnazioni: [tentativo], legate: ['aw1'],
      risultati: [ris('aw1')],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('no')
  })

  it('tabella della challenge assente (42P01 o PGRST205): false senza errore', async () => {
    for (const code of ['42P01', 'PGRST205']) {
      const { admin } = finto({ assegnazioni: [tentativo], errori: { challenge_risultati: { code, message: 'x' } } })
      expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('no')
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
    vi.stubGlobal('Deno', { env: { get: () => undefined } })
    const fetchSpia = vi.fn()
    vi.stubGlobal('fetch', fetchSpia)
    const { admin, query } = finto({
      assegnazioni: [tentativo], risultati: [ris('aw1')],
    })
    const esito = await decidi(admin, FONTE_GARMIN, { athleteId: 'a1', collegatoAt: '2026-11-01T00:00:00Z' }, {}, 'g1', '2026-12-14T10:00:00Z')
    expect(esito).toBe('salvata')
    expect(fetchSpia).not.toHaveBeenCalled()
    expect(scritture(query, 'athlete_workouts')).toHaveLength(0)
    expect(scritture(query, 'challenge_risultati')).toHaveLength(1)
  })
})

describe('abbinaChallenge: quale attività, quale tentativo', () => {
  const lega = (x) => finto({ assegnazioni: [tentativo], risultati: [ris('aw1')], ...x })

  it('una corsa della sera non è la challenge: no, nessuna scrittura', async () => {
    const { admin, query } = lega()
    const sera = { ...riga, tipo: 'RUNNING', inizio: '2026-12-14T18:00:00Z', durata_s: 3600 }
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', sera)).toBe('no')
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })

  it('un\'attività Hyrox ma di sera, lontana dal salvataggio: no', async () => {
    const { admin } = lega()
    const sera = { ...riga, inizio: '2026-12-14T18:00:00Z' }
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', sera)).toBe('no')
  })

  it('già legata o rifiutata («Non era questo»): intatta, no', async () => {
    for (const extra of [{ athlete_workout_id: 'aw9' }, { abbinamento: 'atleta' }]) {
      const { admin, query } = lega()
      expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', { ...riga, ...extra })).toBe('no')
      expect(query).toHaveLength(0)
    }
  })

  it('senza orario di inizio: vale la durata fra 0,5× e 2× il tempo ufficiale', async () => {
    const senza = { ...riga, inizio: null }
    expect(await abbinaChallenge(lega().admin, FONTE_GARMIN, 'a1', 'g1', { ...senza, durata_s: 700 })).toBe('abbinata')
    expect(await abbinaChallenge(lega().admin, FONTE_GARMIN, 'a1', 'g1', { ...senza, durata_s: 3600 })).toBe('no')
    expect(await abbinaChallenge(lega().admin, FONTE_GARMIN, 'a1', 'g1', { ...senza, durata_s: 100 })).toBe('no')
  })

  it('due tentativi lo stesso giorno: sceglie il più vicino, non il primo', async () => {
    const { admin, query } = finto({
      assegnazioni: [{ ...tentativo, workouts: { ...tentativo.workouts, created_at: '2026-12-14T10:25:00Z' } }, { id: 'aw3', workouts: { created_at: '2026-12-14T10:01:00Z', sections: { challenge: 'c1' } } }],
      risultati: [
        ris('aw1', { creato_il: '2026-12-14T10:35:30Z' }), // cominciato alle 10:25, finito alle 10:35: 25 minuti dalla fine
        ris('aw3', { creato_il: '2026-12-14T10:11:30Z' }), // cominciato alle 10:01, finito alle 10:11: il più vicino
      ],
    })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('abbinata')
    expect(scritture(query, 'challenge_risultati')[0].filtri).toContainEqual(['eq', 'athlete_workout_id', 'aw3'])
  })
})

describe('decidi: la challenge non ruba le altre attività', () => {
  const coll = { athleteId: 'a1', collegatoAt: '2026-11-01T00:00:00Z' }
  it('corsa della sera + challenge già salvata al mattino: segue il percorso normale e completa il Running', async () => {
    const { decidi } = await import(/* @vite-ignore */ COMPLETA)
    vi.stubGlobal('Deno', { env: { get: () => undefined } })
    const fetchSpia = vi.fn(async () => ({ ok: true, status: 200, body: null }))
    vi.stubGlobal('fetch', fetchSpia)
    const running = { id: 'aw2', status: 'pending', completed_date: riga.giorno, workout_id: 'w2', workouts: { title: 'Corsa', sections: { category: 'Running', durataStimata: 50 } } }
    const { admin, query } = finto({ assegnazioni: [{ ...tentativo, completed_date: riga.giorno }, running], risultati: [ris('aw1')] })
    const sera = { ...riga, tipo: 'RUNNING', inizio: '2026-12-14T18:00:00Z', durata_s: 3600 }
    admin.from = ((orig) => (t) => { const b = orig(t); b.maybeSingle = async () => ({ data: sera, error: null }); return b })(admin.from)
    const esito = await decidi(admin, FONTE_GARMIN, coll, {}, 'g1', sera.inizio)
    expect(esito).toBe('completata')
    expect(scritture(query, 'challenge_risultati')).toHaveLength(0)
  })

  it('challenge senza risultato + HIIT: salvata, nessuna notifica, nessuna scrittura', async () => {
    const { decidi } = await import(/* @vite-ignore */ COMPLETA)
    vi.stubGlobal('Deno', { env: { get: () => undefined } })
    const fetchSpia = vi.fn()
    vi.stubGlobal('fetch', fetchSpia)
    const { admin, query } = finto({ assegnazioni: [tentativo], risultati: [] })
    const esito = await decidi(admin, FONTE_GARMIN, coll, {}, 'g1', riga.inizio)
    expect(esito).toBe('salvata')
    expect(fetchSpia).not.toHaveBeenCalled()
    expect(query.some((q) => q.op === 'update' || q.op === 'insert')).toBe(false)
  })
})

describe('tentativo abbandonato, e salvataggio in ritardo', () => {
  const coll = { athleteId: 'a1', collegatoAt: '2026-11-01T00:00:00Z' }
  // Un tentativo cominciato ieri mattina e mai salvato: sono passate più di 24 ore.
  const abbandonato = { id: 'awx', completed_date: riga.giorno, status: 'pending', workout_id: 'wx', workouts: { title: 'CHALLENGE', created_at: '2026-12-13T08:00:00Z', sections: { challenge: 'c1', category: 'Hyrox' } } }
  const decidiCon = async (fin, attivita) => {
    const { decidi } = await import(/* @vite-ignore */ COMPLETA)
    vi.stubGlobal('Deno', { env: { get: () => undefined } })
    const avvisi = []
    vi.stubGlobal('fetch', vi.fn(async (_u, init) => { avvisi.push(JSON.parse(init.body)); return { ok: true, status: 200, body: null } }))
    fin.admin.from = ((orig) => (t) => { const b = orig(t); b.maybeSingle = async () => ({ data: attivita, error: null }); return b })(fin.admin.from)
    const esito = await decidi(fin.admin, FONTE_GARMIN, coll, {}, 'g1', attivita.inizio)
    return { esito, avvisi }
  }
  const gym = { id: 'awg', status: 'pending', completed_date: riga.giorno, workout_id: 'wg', workouts: { title: 'Gym', created_at: '2026-12-14T07:00:00Z', sections: { category: 'Gym', durataStimata: 50 } } }

  it('abbandonato + Gym assegnata + STRENGTH_TRAINING serale: completa la Gym e avvisa', async () => {
    const fin = finto({ assegnazioni: [abbandonato, gym], risultati: [] })
    const { esito, avvisi } = await decidiCon(fin, { ...riga, tipo: 'STRENGTH_TRAINING', inizio: '2026-12-14T18:00:00Z', durata_s: 3000 })
    expect(esito).toBe('completata')
    expect(avvisi.length).toBeGreaterThan(0)
    expect(fin.query.some((q) => q.tabella === 'athlete_workouts' && q.op === 'update' && q.filtri.some((f) => f[2] === 'awg'))).toBe(true)
    expect(fin.query.some((q) => q.tabella === 'athlete_workouts' && q.op === 'update' && q.filtri.some((f) => f[2] === 'awx'))).toBe(false)
  })

  it('abbandonato + HIIT senza niente di assegnato: nasce l\'allenamento libero', async () => {
    const fin = finto({ assegnazioni: [abbandonato], risultati: [] })
    const { esito } = await decidiCon(fin, { ...riga, inizio: '2026-12-14T18:00:00Z', durata_s: 1800 })
    expect(esito).toBe('creata')
  })

  it('tentativo di oggi senza risultato, HIIT 5 minuti dopo l\'inizio: aspetta, nessuna scrittura', async () => {
    const fin = finto({ assegnazioni: [tentativo], risultati: [] })
    const { esito, avvisi } = await decidiCon(fin, { ...riga, inizio: '2026-12-14T10:05:00Z' })
    expect(esito).toBe('salvata')
    expect(avvisi).toHaveLength(0)
    expect(fin.query.some((q) => q.op === 'update' || q.op === 'insert')).toBe(false)
  })

  it('tentativo di stamattina senza risultato, HIIT serale: non aspetta, percorso normale (nasce il libero)', async () => {
    const fin = finto({ assegnazioni: [tentativo], risultati: [] })
    const { esito } = await decidiCon(fin, { ...riga, inizio: '2026-12-14T18:00:00Z', durata_s: 1800 })
    expect(esito).toBe('creata')
  })

  it('challenge già salvata (completata) ma l\'attività è fuori finestra di 45 minuti: salvata, niente libero né avvisi', async () => {
    const fin = finto({ assegnazioni: [{ ...tentativo, status: 'completed', completed_date: riga.giorno, workout_id: 'w1' }], risultati: [ris('aw1')] })
    const { esito, avvisi } = await decidiCon(fin, { ...riga, inizio: '2026-12-14T10:55:00Z' })
    expect(esito).toBe('salvata')
    expect(avvisi).toHaveLength(0)
    expect(fin.query.some((q) => q.op === 'update' || q.op === 'insert')).toBe(false)
  })

  it('senza orario di inizio non aspetta: no', async () => {
    const { admin } = finto({ assegnazioni: [tentativo], risultati: [] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', { ...riga, inizio: null })).toBe('no')
  })

  // challenge_inizia riusa il tentativo di oggi ancora da fare: il workout può
  // essere nato al mattino («Fai la challenge» e poi chiuso) e la prova farsi
  // la sera. L'inizio vero, col telefono online, è il salvataggio meno il tempo.
  it('tentativo riusato: creato al mattino, fatto la sera, salvato subito: si lega', async () => {
    const mattino = { ...tentativo, workouts: { ...tentativo.workouts, created_at: '2026-12-14T07:00:00Z' } }
    const sera = { ...riga, inizio: '2026-12-14T18:00:00Z' } // 18:00 → 18:10:12
    const { admin, query } = finto({ assegnazioni: [mattino], risultati: [ris('aw1', { creato_il: '2026-12-14T18:10:30Z' })] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', sera)).toBe('abbinata')
    expect(scritture(query, 'challenge_risultati')[0].filtri).toContainEqual(['eq', 'athlete_workout_id', 'aw1'])
  })

  it('il telefono era offline e salva 3 ore dopo: il tempo dell\'orologio si lega lo stesso', async () => {
    const { admin } = finto({ assegnazioni: [tentativo], risultati: [ris('aw1', { creato_il: '2026-12-14T13:10:00Z' })] })
    expect(await abbinaChallenge(admin, FONTE_GARMIN, 'a1', 'g1', riga)).toBe('abbinata')
  })
})
