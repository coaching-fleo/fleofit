import { describe, it, expect } from 'vitest'
import {
  ruoloStaff, atletiDi, coachDi, destinatariNotificaCoach, idStaff, atletaNotificaCoach,
  nomeCompleto, nomeDi, primoCoachDi, staffAbilitato, coachPuoSuAtleta,
  puoModoCron, senzaRipiegoAdmin, nienteRipiegoAdmin,
} from '../../../supabase/functions/_shared/staff.ts'

// Parte pura di «chi è staff» per le Edge Function: il client del database
// viene passato da fuori, così qui basta un finto con la stessa forma.

// Finto client: tabelle → righe; supporta select/eq/maybeSingle e `await`.
function fintoDb(tabelle, { errore = {} } = {}) {
  return {
    from(nome) {
      let righe = tabelle[nome] || []
      const q = {
        select() { return q },
        eq(col, val) { righe = righe.filter(r => r[col] === val); return q },
        maybeSingle() {
          return Promise.resolve(errore[nome]
            ? { data: null, error: errore[nome] }
            : { data: righe[0] ?? null, error: null })
        },
        then(ok, ko) {
          return Promise.resolve(errore[nome]
            ? { data: null, error: errore[nome] }
            : { data: righe, error: null }).then(ok, ko)
        },
      }
      return q
    },
    auth: {
      admin: {
        listUsers: async () => ({ data: { users: tabelle.utenti || [] }, error: null }),
        getUserById: async (id) => ({ data: { user: (tabelle.utenti || []).find(u => u.id === id) ?? null }, error: null }),
      },
    },
  }
}

describe('ruoloStaff', () => {
  const db = fintoDb({ staff: [{ email: 'c@x.it', ruolo: 'coach' }, { email: 'a@x.it', ruolo: 'admin' }] })
  it('legge il ruolo dalla tabella staff', async () => {
    expect(await ruoloStaff(db, 'c@x.it')).toBe('coach')
    expect(await ruoloStaff(db, ' A@X.it ')).toBe('admin')
  })
  it('un atleta o un\'email assente è null', async () => {
    expect(await ruoloStaff(db, 'atleta@x.it')).toBe(null)
    expect(await ruoloStaff(db, null)).toBe(null)
  })
  it('se la tabella non risponde ripiega sulla lista admin', async () => {
    const rotto = fintoDb({}, { errore: { staff: { message: 'relation "staff" does not exist' } } })
    expect(await ruoloStaff(rotto, 'coaching@federicoleo.it')).toBe('admin')
    expect(await ruoloStaff(rotto, 'atleta@x.it')).toBe(null)
  })
})

describe('coachDi e atletiDi', () => {
  const db = fintoDb({
    coach_atleti: [
      { athlete_id: 'at1', coach_id: 'c1' },
      { athlete_id: 'at1', coach_id: 'c2' },
      { athlete_id: 'at2', coach_id: 'c1' },
    ],
  })
  it('un atleta può avere più coach', async () => {
    expect(await coachDi(db, 'at1')).toEqual(['c1', 'c2'])
    expect(await coachDi(db, 'nessuno')).toEqual([])
  })
  it('gli atleti di un coach', async () => {
    expect(await atletiDi(db, 'c1')).toEqual(['at1', 'at2'])
    expect(await atletiDi(db, 'c2')).toEqual(['at1'])
  })
  // Una lettura fallita NON è «nessun atleta»: per il broadcast vorrebbe dire
  // rispondere «nessun destinatario» come se fosse andata bene. Si lancia, e chi
  // chiama decide (broadcast: errore e si riprova; estrai-note: rifiuta).
  it('se la lettura fallisce lancia', async () => {
    const rotto = fintoDb({}, { errore: { coach_atleti: { message: 'rete', code: '08006' } } })
    await expect(coachDi(rotto, 'at1')).rejects.toThrow()
    await expect(atletiDi(rotto, 'c1')).rejects.toThrow()
  })
  it('la tabella che non esiste ancora (migrazione non applicata) vale nessuno', async () => {
    for (const code of ['42P01', 'PGRST205']) {
      const assente = fintoDb({}, { errore: { coach_atleti: { message: 'non esiste', code } } })
      expect(await coachDi(assente, 'at1')).toEqual([])
      expect(await atletiDi(assente, 'c1')).toEqual([])
    }
  })
})

describe('destinatariNotificaCoach', () => {
  it('ai coach dell\'atleta, se ne ha', () => {
    expect(destinatariNotificaCoach(['c1', 'c2'], ['a1'])).toEqual(['c1', 'c2'])
  })
  it('senza coach, agli admin', () => {
    expect(destinatariNotificaCoach([], ['a1'])).toEqual(['a1'])
  })
  // Il coach si allena anche lui (18/11/2026): se Garmin completa il suo
  // allenamento, l'avviso «X ha completato» non deve arrivare a lui stesso.
  it('mai a chi si è allenato', () => {
    expect(destinatariNotificaCoach([], ['a1', 'a2'], 'a1')).toEqual(['a2'])
    expect(destinatariNotificaCoach(['c1', 'c2'], ['a1'], 'c2')).toEqual(['c1'])
    expect(destinatariNotificaCoach(['c1'], ['a1'], null)).toEqual(['c1'])
  })
})

describe('idStaff', () => {
  const utenti = [
    { id: 'u1', email: 'A@x.it' }, { id: 'u2', email: 'c@x.it' }, { id: 'u3', email: 'atleta@x.it' }, { id: 'u4' },
  ]
  it('separa tutti i membri dagli admin', async () => {
    const db = fintoDb({ utenti, staff: [{ email: 'a@x.it', ruolo: 'admin' }, { email: 'c@x.it', ruolo: 'coach' }] })
    expect(await idStaff(db)).toEqual({ tutti: ['u1', 'u2'], admin: ['u1'] })
  })
  it('senza tabella staff ripiega sulla lista admin', async () => {
    const db = fintoDb({ utenti: [{ id: 'u9', email: 'coaching@federicoleo.it' }, { id: 'u3', email: 'atleta@x.it' }] },
      { errore: { staff: { message: 'x' } } })
    expect(await idStaff(db)).toEqual({ tutti: ['u9'], admin: ['u9'] })
  })
})

describe('atletaNotificaCoach', () => {
  // Un atleta notifica SOLO per sé: se potesse scegliere athleteId (o la rotta)
  // manderebbe ai coach di un altro atleta una notifica a nome suo.
  const ATLETA = { id: 'at1', ruoloStaff: null, servizio: false }
  it('per un atleta conta solo chi chiama: athleteId e rotta del corpo si ignorano', () => {
    expect(atletaNotificaCoach({ athleteId: 'at2' }, ATLETA)).toBe('at1')
    expect(atletaNotificaCoach({ route: '/workout/w1?athlete_id=at2' }, ATLETA)).toBe('at1')
    expect(atletaNotificaCoach({}, ATLETA)).toBe('at1')
  })
  it('per lo staff vale il corpo: athleteId, poi la rotta', () => {
    const coach = { id: 'c1', ruoloStaff: 'coach', servizio: false }
    expect(atletaNotificaCoach({ athleteId: 'at2' }, coach)).toBe('at2')
    expect(atletaNotificaCoach({ route: '/workout/w1?athlete_id=at3' }, coach)).toBe('at3')
    expect(atletaNotificaCoach({}, coach)).toBeNull()
  })
  it('per il servizio vale il corpo', () => {
    expect(atletaNotificaCoach({ athleteId: 'at2' }, { id: null, ruoloStaff: null, servizio: true })).toBe('at2')
  })
  it('un atleta senza id: nessuno', () => {
    expect(atletaNotificaCoach({ athleteId: 'at2' }, { id: null, ruoloStaff: null, servizio: false })).toBeNull()
  })
})

// «Mario Rossi ti segue da oggi» e «👋 Nuovo atleta» (11/11/2026).
describe('nomeCompleto', () => {
  it('unisce nome e cognome, null se vuoti', () => {
    expect(nomeCompleto({ name: ' Giulia ', surname: 'Bianchi' })).toBe('Giulia Bianchi')
    expect(nomeCompleto({ name: 'Giulia', surname: null })).toBe('Giulia')
    expect(nomeCompleto({ name: '', surname: ' ' })).toBe(null)
    expect(nomeCompleto(null)).toBe(null)
  })
})

describe('nomeDi', () => {
  it('prima la riga athletes, poi i metadati dell\'account', async () => {
    const db = fintoDb({
      athletes: [{ id: 'c1', name: 'Giulia', surname: 'Bianchi' }],
      utenti: [{ id: 'c2', user_metadata: { first_name: 'Marco', last_name: 'Verdi' } }],
    })
    expect(await nomeDi(db, 'c1')).toBe('Giulia Bianchi')
    expect(await nomeDi(db, 'c2')).toBe('Marco Verdi')
    expect(await nomeDi(db, 'nessuno')).toBe(null)
  })
})

describe('primoCoachDi', () => {
  it('il coach assegnato per primo; null se non ne ha o la lettura fallisce', async () => {
    const db = fintoDb({ coach_atleti: [
      { athlete_id: 'a1', coach_id: 'tardi', creato_at: '2026-11-10T10:00:00Z' },
      { athlete_id: 'a1', coach_id: 'primo', creato_at: '2026-11-01T10:00:00Z' },
      { athlete_id: 'a2', coach_id: 'altro', creato_at: '2026-10-01T10:00:00Z' },
    ] })
    expect(await primoCoachDi(db, 'a1')).toBe('primo')
    expect(await primoCoachDi(db, 'a3')).toBe(null)
    const rotto = fintoDb({}, { errore: { coach_atleti: { message: 'giù' } } })
    expect(await primoCoachDi(rotto, 'a1')).toBe(null)
  })
})

describe('staffAbilitato (IA solo ai coach abilitati)', () => {
  const db = fintoDb({ staff: [
    { email: 'a@x.it', ruolo: 'admin', abilitato_il: null },
    { email: 'ok@x.it', ruolo: 'coach', abilitato_il: '2026-12-01T00:00:00Z' },
    { email: 'nuovo@x.it', ruolo: 'coach', abilitato_il: null },
  ] })
  it('admin sempre true, anche con abilitato_il vuoto', async () => {
    expect(await staffAbilitato(db, 'a@x.it')).toBe(true)
  })
  it('coach abilitato true, coach in attesa false', async () => {
    expect(await staffAbilitato(db, 'ok@x.it')).toBe(true)
    expect(await staffAbilitato(db, 'nuovo@x.it')).toBe(false)
  })
  it('chi non e\' staff false', async () => {
    expect(await staffAbilitato(db, 'atleta@x.it')).toBe(false)
    expect(await staffAbilitato(db, null)).toBe(false)
  })
  it('colonna assente (migrazione non applicata): true', async () => {
    for (const code of ['42703', 'PGRST204']) {
      const rotto = fintoDb({ staff: [{ email: 'c@x.it', ruolo: 'coach' }] }, { errore: { staff: { code, message: 'boom' } } })
      expect(await staffAbilitato(rotto, 'c@x.it')).toBe(true)
    }
  })
  it('ogni altro errore: false per un coach, true solo per gli admin di riserva', async () => {
    const rotto = fintoDb({ staff: [] }, { errore: { staff: { code: 'XX000', message: 'boom' } } })
    expect(await staffAbilitato(rotto, 'c@x.it')).toBe(false)
    expect(await staffAbilitato(rotto, 'coaching@federicoleo.it')).toBe(true)
  })
})

describe('destinatariNotificaCoach con atleta libero', () => {
  it('libero senza coach: nessuno (non va agli admin)', () => {
    expect(destinatariNotificaCoach([], ['ad1'], 'at1', true)).toEqual([])
  })
  it('libero con coach: ai coach; non libero invariato', () => {
    expect(destinatariNotificaCoach(['c1'], ['ad1'], 'at1', true)).toEqual(['c1'])
    expect(destinatariNotificaCoach([], ['ad1'], 'at1')).toEqual(['ad1'])
    expect(destinatariNotificaCoach([], ['ad1'], 'at1', false)).toEqual(['ad1'])
  })
})

describe('coachPuoSuAtleta', () => {
  it('un atleta suo, o sé stesso', () => {
    expect(coachPuoSuAtleta('c1', 'at1', ['at1'])).toBe(true)
    expect(coachPuoSuAtleta('c1', 'c1', [])).toBe(true)
  })
  it('un id a caso o assente no', () => {
    expect(coachPuoSuAtleta('c1', 'altro', ['at1'])).toBe(false)
    expect(coachPuoSuAtleta('c1', null, ['at1'])).toBe(false)
    expect(coachPuoSuAtleta('c1', undefined, [])).toBe(false)
  })
})

describe('puoModoCron (promemoria a tutti: solo admin, servizio, segreto)', () => {
  it('un coach, anche con un token valido, NON fa partire morning/evening', () => {
    expect(puoModoCron({ ruoloStaff: 'coach', servizio: false }, false)).toBe(false)
  })
  it('un atleta o un anonimo no', () => {
    expect(puoModoCron({ ruoloStaff: null, servizio: false }, false)).toBe(false)
    expect(puoModoCron({}, false)).toBe(false)
  })
  it('admin vero, token di servizio (pg_cron) o segreto del cron sì', () => {
    expect(puoModoCron({ ruoloStaff: 'admin', servizio: false }, false)).toBe(true)
    expect(puoModoCron({ servizio: true }, false)).toBe(true)
    expect(puoModoCron({ ruoloStaff: null }, true)).toBe(true)
  })
})

describe('senzaRipiegoAdmin (coach che notifica di sé stesso)', () => {
  const coach = { id: 'c9', ruoloStaff: 'coach', servizio: false }
  it('un coach su sé stesso senza coach: nessuno, mai gli admin', () => {
    const r = senzaRipiegoAdmin(false, coach, 'c9')
    expect(r).toBe(true)
    expect(destinatariNotificaCoach([], ['ad1', 'ad2'], 'c9', r)).toEqual([])
  })
  it('un coach su sé stesso con un suo coach: solo quello', () => {
    expect(destinatariNotificaCoach(['c1'], ['ad1'], 'c9', senzaRipiegoAdmin(false, coach, 'c9'))).toEqual(['c1'])
  })
  it('un coach su un suo atleta, un admin su sé, il servizio: come prima', () => {
    expect(senzaRipiegoAdmin(false, coach, 'at1')).toBe(false)
    expect(senzaRipiegoAdmin(false, { id: 'ad1', ruoloStaff: 'admin' }, 'ad1')).toBe(false)
    expect(senzaRipiegoAdmin(false, { id: 'c9', ruoloStaff: 'coach', servizio: true }, 'c9')).toBe(false)
    expect(senzaRipiegoAdmin(false, { id: 'at1', ruoloStaff: null }, 'at1')).toBe(false)
  })
  it('un atleta libero resta senza ripiego', () => {
    expect(senzaRipiegoAdmin(true, { id: 'x', ruoloStaff: null }, 'at1')).toBe(true)
  })
})

describe('nienteRipiegoAdmin (RPC niente_ripiego_admin: decide chi è l\'atleta, I-a)', () => {
  const db = (risposta) => ({ rpc: (nome, args) => {
    if (risposta instanceof Error) throw risposta
    return Promise.resolve(typeof risposta === 'function' ? risposta(nome, args) : risposta)
  } })
  it('true solo quando la RPC dice true', async () => {
    expect(await nienteRipiegoAdmin(db((n, a) => ({ data: n === 'niente_ripiego_admin' && a.p_atleta === 'at1', error: null })), 'at1')).toBe(true)
    expect(await nienteRipiegoAdmin(db({ data: false, error: null }), 'at1')).toBe(false)
  })
  it('errore, eccezione, RPC assente o id vuoto: false (il ripiego di prima)', async () => {
    expect(await nienteRipiegoAdmin(db({ data: true, error: { code: 'PGRST202' } }), 'at1')).toBe(false)
    expect(await nienteRipiegoAdmin(db(new Error('rete')), 'at1')).toBe(false)
    expect(await nienteRipiegoAdmin(db({ data: true, error: null }), null)).toBe(false)
  })

  // Come in send-reminders: RPC → senzaRipiegoAdmin → destinatariNotificaCoach.
  const destinatari = async (dbRisposta, chiamante, atleta, suoiCoach = []) =>
    destinatariNotificaCoach(suoiCoach, ['ad1', 'ad2'], atleta,
      senzaRipiegoAdmin(await nienteRipiegoAdmin(db(dbRisposta), atleta), chiamante, atleta))
  // Il database: at-centro è membro del centro di un titolare non admin, c9 è un coach.
  const nelDb = (n, a) => ({ data: n === 'niente_ripiego_admin' && ['at-centro', 'c9'].includes(a.p_atleta), error: null })

  it('l\'atleta di un centro aperto da un coach, che notifica di sé: nessun admin', async () => {
    expect(await destinatari(nelDb, { id: 'at-centro', ruoloStaff: null }, 'at-centro')).toEqual([])
  })
  it('l\'allenamento di un coach completato da Garmin (servizio): nessun admin', async () => {
    expect(await destinatari(nelDb, { servizio: true }, 'c9')).toEqual([])
  })
  it('con un coach suo: solo il coach, come sempre', async () => {
    expect(await destinatari(nelDb, { id: 'at-centro', ruoloStaff: null }, 'at-centro', ['k1'])).toEqual(['k1'])
  })
  it('un atleta di prima senza coach (o di un centro di un admin): gli admin, come prima', async () => {
    expect(await destinatari(nelDb, { id: 'at-vecchio', ruoloStaff: null }, 'at-vecchio')).toEqual(['ad1', 'ad2'])
    expect(await destinatari(nelDb, { servizio: true }, 'at-vecchio')).toEqual(['ad1', 'ad2'])
  })
})
