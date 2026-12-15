import { describe, it, expect, vi } from 'vitest'
import {
  testoSospetto, notificaSospetto, adminDaAvvisare, formatTempo, ROUTE_SOSPETTO,
} from '../../../supabase/functions/send-reminders/challenge.ts'
import { formatTempoChallenge } from '../challenge'

// La notifica agli admin per un tempo sospetto (PUSHFIT CHALLENGE, Task 7).

// Un `db` finto: tabelle come array, filtri .eq / .in, maybeSingle, insert().select().
// `avvisato`: avvisato_il è già segnato (un'altra richiesta è arrivata prima);
// `segnaErr`: l'update di avvisato_il fallisce con questo errore.
function dbFinto({ risultato, athlete, staff, utenti, notificheErr, tabellaAssente, avvisato = false, segnaErr, senzaCondotto = false } = {}) {
  const selezioni = []
  const notifiche = []
  const segnature = []
  const ordine = []
  const tabella = (nome) => {
    const filtri = []
    const q = {
      update: (valori) => {
        const f = []
        const u = {
          eq: (c, v) => { f.push(['eq', c, v]); return u },
          is: (c, v) => { f.push(['is', c, v]); return u },
          select: async () => {
            segnature.push({ tabella: nome, valori, filtri: f })
            ordine.push('segna')
            if (segnaErr) return { data: null, error: segnaErr }
            if (avvisato) return { data: [], error: null }
            avvisato = true
            return { data: [{ id: risultato?.id }], error: null }
          },
        }
        return u
      },
      select: (cols) => { q.cols = cols; if (nome === 'challenge_risultati') selezioni.push(cols); return q },
      eq: (c, v) => { filtri.push([c, v]); return q },
      maybeSingle: async () => {
        if (nome === 'challenge_risultati') {
          if (tabellaAssente) return { data: null, error: { code: 'PGRST205' } }
          if (senzaCondotto && /condotto_da/.test(q.cols || '')) return { data: null, error: { code: '42703' } }
          return { data: risultato ?? null, error: null }
        }
        if (nome === 'athletes') return { data: athlete ?? null, error: null }
        return { data: null, error: null }
      },
      then: (ok) => ok({ data: nome === 'staff' ? (staff ?? []) : [], error: null }),
      insert: (righe) => ({
        select: async () => {
          ordine.push('notifiche')
          if (notificheErr) return { data: null, error: notificheErr }
          const data = righe.map((r, i) => ({ id: `n${i}`, ...r }))
          notifiche.push(...righe)
          return { data, error: null }
        },
      }),
    }
    return q
  }
  return {
    from: tabella,
    auth: { admin: { listUsers: async () => ({ data: { users: utenti ?? [] }, error: null }) } },
    notifiche,
    selezioni,
    segnature,
    ordine,
  }
}

const SOSPETTO = { id: 'r1', utente_id: 'u1', tempo_ms: 281200, sesso: 'uomo', sospetto: true }
const UTENTI = [
  { id: 'a1', email: 'Admin@pushfit.it' },
  { id: 'd1', email: 'demo@fleofit.it' },
  { id: 'c1', email: 'coach@x.it' },
]
const STAFF = [{ email: 'admin@pushfit.it', ruolo: 'admin' }, { email: 'demo@fleofit.it', ruolo: 'admin' }]

describe('testoSospetto', () => {
  it('titolo e corpo come da piano', () => {
    expect(testoSospetto({ nome: 'Luca Rossi', tempoMs: 281200, sesso: 'uomo' })).toEqual({
      titolo: 'Tempo da controllare',
      corpo: 'Luca Rossi: 4:41.20 alla PUSHFIT CHALLENGE (Uomini)',
    })
    expect(testoSospetto({ nome: 'Anna', tempoMs: 290000, sesso: 'donna' }).corpo)
      .toBe('Anna: 4:50.00 alla PUSHFIT CHALLENGE (Donne)')
  })
})

describe('formatTempo (copia lato server)', () => {
  it('coincide con formatTempoChallenge del client', () => {
    for (const ms of [0, 99, 100, 281299, 281200, 299999, 300000, 3599999, 3600000, 4000123, -5, null]) {
      expect(formatTempo(ms)).toBe(formatTempoChallenge(ms))
    }
  })
})

describe('adminDaAvvisare', () => {
  it('gli admin di staff, mai il demo né i coach', async () => {
    expect(await adminDaAvvisare(dbFinto({ staff: STAFF, utenti: UTENTI }))).toEqual(['a1'])
  })
})

describe('notificaSospetto', () => {
  it('sospetto e proprietario: inserisce la notifica per gli admin e manda le push', async () => {
    const db = dbFinto({ risultato: SOSPETTO, athlete: { name: 'Luca', surname: 'Rossi' }, staff: STAFF, utenti: UTENTI })
    const invia = vi.fn(async () => {})
    expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('inviata')
    expect(db.notifiche).toEqual([{
      user_id: 'a1', title: 'Tempo da controllare',
      message: 'Luca Rossi: 4:41.20 alla PUSHFIT CHALLENGE (Uomini)', route: ROUTE_SOSPETTO,
    }])
    expect(ROUTE_SOSPETTO).toBe('/challenge/staff')
    expect(invia).toHaveBeenCalledTimes(1)
    expect(invia.mock.calls[0][0]).toEqual(['a1'])
  })

  // La richiesta si ripete (risposta persa, coda che riprova, doppio STOP): la
  // push parte una volta sola. Chi segna avvisato_il per primo manda, gli altri no.
  it('due richieste per lo stesso risultato: una sola notifica, segnata prima di inviare', async () => {
    const db = dbFinto({ risultato: SOSPETTO, athlete: { name: 'Luca', surname: 'Rossi' }, staff: STAFF, utenti: UTENTI })
    const invia = vi.fn(async () => {})
    expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('inviata')
    expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('gia_avvisato')
    expect(invia).toHaveBeenCalledTimes(1)
    expect(db.notifiche).toHaveLength(1)
    expect(db.segnature[0].tabella).toBe('challenge_risultati')
    expect(Object.keys(db.segnature[0].valori)).toEqual(['avvisato_il'])
    expect(db.segnature[0].filtri).toEqual([['eq', 'id', 'r1'], ['is', 'avvisato_il', null]])
    expect(db.ordine.slice(0, 2)).toEqual(['segna', 'notifiche'])
  })

  it('già avvisato da un\'altra richiesta: niente', async () => {
    const db = dbFinto({ risultato: SOSPETTO, staff: STAFF, utenti: UTENTI, avvisato: true })
    const invia = vi.fn()
    expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('gia_avvisato')
    expect(db.notifiche).toEqual([])
    expect(invia).not.toHaveBeenCalled()
  })

  it('colonna avvisato_il assente (database più vecchio): avvisa lo stesso, senza errore', async () => {
    for (const code of ['42703', 'PGRST204']) {
      const db = dbFinto({ risultato: SOSPETTO, staff: STAFF, utenti: UTENTI, segnaErr: { code, message: 'avvisato_il' } })
      const invia = vi.fn(async () => {})
      expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('inviata')
      expect(invia).toHaveBeenCalledTimes(1)
    }
  })

  it('un altro errore nel segnare: si propaga, niente inviato', async () => {
    const db = dbFinto({ risultato: SOSPETTO, staff: STAFF, utenti: UTENTI, segnaErr: { code: '57014', message: 'timeout' } })
    const invia = vi.fn()
    await expect(notificaSospetto(db, 'r1', 'u1', invia)).rejects.toBeTruthy()
    expect(invia).not.toHaveBeenCalled()
  })

  it('non sospetto: niente', async () => {
    const db = dbFinto({ risultato: { ...SOSPETTO, sospetto: false }, staff: STAFF, utenti: UTENTI })
    const invia = vi.fn()
    expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('non_sospetto')
    expect(db.notifiche).toEqual([])
    expect(invia).not.toHaveBeenCalled()
  })

  it('di un altro, o inesistente: non_tuo', async () => {
    const db = dbFinto({ risultato: SOSPETTO, staff: STAFF, utenti: UTENTI })
    const invia = vi.fn()
    expect(await notificaSospetto(db, 'r1', 'altro', invia)).toBe('non_tuo')
    expect(await notificaSospetto(dbFinto({ risultato: null }), 'r1', 'u1', invia)).toBe('non_tuo')
    expect(await notificaSospetto(db, 'r1', null, invia)).toBe('non_tuo')
    expect(invia).not.toHaveBeenCalled()
  })

  it('tabelle assenti: nessun errore, niente inviato', async () => {
    const invia = vi.fn()
    expect(await notificaSospetto(dbFinto({ tabellaAssente: true }), 'r1', 'u1', invia)).toBe('non_sospetto')
    expect(invia).not.toHaveBeenCalled()
  })

  describe('prove condotte', () => {
    const OSPITE = { id: 'r1', utente_id: null, condotto_da: 'c1', nome_libero: 'Ospite Prova', tempo_ms: 281200, sesso: 'uomo', sospetto: true }

    it('ospite col nome scritto al volo: il conduttore avvisa gli admin col nome libero', async () => {
      const db = dbFinto({ risultato: OSPITE, staff: STAFF, utenti: UTENTI })
      const invia = vi.fn(async () => {})
      expect(await notificaSospetto(db, 'r1', 'c1', invia)).toBe('inviata')
      expect(db.notifiche[0].message).toBe('Ospite Prova: 4:41.20 alla PUSHFIT CHALLENGE (Uomini)')
      expect(invia).toHaveBeenCalledTimes(1)
    })

    it('ospite: un altro chiamante riceve non_tuo', async () => {
      const db = dbFinto({ risultato: OSPITE, staff: STAFF, utenti: UTENTI })
      const invia = vi.fn()
      expect(await notificaSospetto(db, 'r1', 'x2', invia)).toBe('non_tuo')
      expect(invia).not.toHaveBeenCalled()
    })

    it('atleta condotto: nome dell\'atleta, chiamante il conduttore', async () => {
      const db = dbFinto({
        risultato: { ...OSPITE, utente_id: 'u1', nome_libero: null },
        athlete: { name: 'Luca', surname: 'Rossi' }, staff: STAFF, utenti: UTENTI,
      })
      const invia = vi.fn(async () => {})
      expect(await notificaSospetto(db, 'r1', 'c1', invia)).toBe('inviata')
      expect(db.notifiche[0].message).toBe('Luca Rossi: 4:41.20 alla PUSHFIT CHALLENGE (Uomini)')
    })

    it('colonne assenti (migrazione non applicata): rilegge senza e si comporta come prima', async () => {
      const db = dbFinto({ risultato: SOSPETTO, athlete: { name: 'Luca', surname: 'Rossi' }, staff: STAFF, utenti: UTENTI, senzaCondotto: true })
      const invia = vi.fn(async () => {})
      expect(await notificaSospetto(db, 'r1', 'u1', invia)).toBe('inviata')
      expect(db.selezioni).toHaveLength(2)
      expect(db.selezioni[1]).not.toMatch(/condotto_da/)
    })
  })
})
