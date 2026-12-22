import { describe, it, expect, vi, beforeEach } from 'vitest'
import { assegnaRiproposta, assegnazioneInCorso, atletiDi } from '../assegnaRiproposta'
import { DEPOSITO_RIPROPOSTA, chiaveVoce } from '../riproposta'
import * as statistiche from '../avvioStatistiche'

const sections = { category: 'Hyrox', intensity: '7', blocks: [{ id: 1, type: 'WarmUp', params: { duration: '3:00' }, exercises: [] }] }
const voce = (seduta, giorno = 0) => ({
  data: `2026-12-${14 + giorno}`, settimana: 0, giorno, seduta, nome: `Forza ${seduta}`, sections, coachNotes: '',
})
const bozzaDi = (perChi, voci, extra = {}) => ({
  scheletroId: 's1', nomeScheletro: 'Base', perChi, lunedi: '2026-12-14', settimane: 1,
  creata: '2026-12-14T08:00:00.000Z', voci, fatte: [], ...extra,
})

// Finto client: gruppi_atleti, athletes, e insert su workouts/athlete_workouts (una può cadere per indice).
function finto({ gruppo = [], athletes = [], team = null, membri = [], delCoach = [], cadeAlWorkout = [], cadeAssegnazione = [], cadeDelete = false } = {}) {
  const ins = { workouts: [], athlete_workouts: [] }
  const cancellati = []
  let nW = 0
  let nA = 0
  const lettura = (righe) => {
    const p = { eq: () => p, in: () => p, is: () => p, single: () => p, maybeSingle: () => p,
      then: (ok, ko) => Promise.resolve({ data: righe, error: null }).then(ok, ko) }
    return p
  }
  const supabase = {
    from: vi.fn((t) => ({
      select: () => {
        if (t === 'gruppi_atleti') return lettura(gruppo.length ? { atleti: gruppo } : null)
        if (t === 'athletes') return lettura(athletes)
        if (t === 'team') return lettura(team)
        if (t === 'team_membri') return lettura(membri)
        if (t === 'coach_atleti') return lettura(delCoach.map(athlete_id => ({ athlete_id })))
        return lettura([])
      },
      insert: vi.fn((riga) => {
        const i = t === 'workouts' ? nW++ : -1
        const j = t === 'athlete_workouts' ? nA++ : -1
        const cade = (t === 'workouts' && cadeAlWorkout.includes(i)) || (t === 'athlete_workouts' && cadeAssegnazione.includes(j))
        if (!cade) ins[t].push(riga)
        return { select: () => ({ single: () => Promise.resolve(cade
          ? { data: null, error: { message: 'rete assente' } }
          : { data: { id: `${t}-${ins[t].length}` }, error: null }) }) }
      }),
      delete: () => ({ eq: (c, id) => { cancellati.push(id); return Promise.resolve({ error: cadeDelete ? { message: 'rete assente' } : null }) } }),
    })),
    functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: null })) },
  }
  return { supabase, ins, cancellati }
}

const atleta = (id, extra = {}) => ({ id, name: id.toUpperCase(), surname: 'X', deleted_at: null, ...extra })

describe('assegnaRiproposta', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('due atleti per tre voci: sei workout e DUE notifiche, ognuna sulla prima data del suo atleta', async () => {
    const f = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const voci = [voce(0, 2), voce(1, 0), voce(2, 4)]
    const r = await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'Team' }, voci), { invio: 'INV-1' })
    expect(r.creati).toBe(6)
    expect(r.errori).toEqual([])
    expect(f.ins.workouts).toHaveLength(6)
    expect(f.ins.athlete_workouts).toHaveLength(6)
    expect(f.supabase.functions.invoke).toHaveBeenCalledTimes(2)
    // la riga con la data più vecchia di ciascun atleta: la seconda voce (14/12) di a e di b
    const ids = f.supabase.functions.invoke.mock.calls.map(c => c[1].body.record_id)
    for (const id of ids) {
      const riga = f.ins.athlete_workouts[Number(id.split('-')[1]) - 1]
      expect(riga.completed_date).toBe('2026-12-14')
    }
    expect(new Set(ids.map(id => f.ins.athlete_workouts[Number(id.split('-')[1]) - 1].athlete_id)).size).toBe(2)
    // Ognuna porta TUTTE e tre le righe del suo atleta, la prima davanti (21/12/2026):
    // il server ne fa «Il coach ti ha caricato 3 allenamenti».
    for (const [, { body }] of f.supabase.functions.invoke.mock.calls) {
      expect(body.record_ids).toHaveLength(3)
      expect(body.record_ids[0]).toBe(body.record_id)
      const proprietari = new Set(body.record_ids.map(id => f.ins.athlete_workouts[Number(id.split('-')[1]) - 1].athlete_id))
      expect(proprietari.size).toBe(1)
    }
    expect(new Set(f.ins.athlete_workouts.slice(0, 6).map(x => x.athlete_id))).toEqual(new Set(['a', 'b']))
    for (const w of f.ins.workouts) {
      expect(w.sections.scheletro).toMatchObject({ invio: 'INV-1', gruppo: true })
      expect(w.sections.scheletro.giorno).toBe(w.date)
    }
    expect(r.persone.map(p => p.id)).toEqual(['a', 'b'])
  })

  it('persona sola: gruppo false', async () => {
    const f = finto()
    await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p1', nome: 'Pia' }, [voce(0)]), { invio: 'I' })
    expect(f.ins.workouts[0].sections.scheletro).toMatchObject({ invio: 'I', gruppo: false, seduta: 0 })
    expect(f.ins.athlete_workouts[0].athlete_id).toBe('p1')
  })

  it('rete che cade alla quarta: un errore, cinque fatte; il secondo tentativo crea solo la mancante con lo stesso invio', async () => {
    const bozza = bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'T' }, [voce(0), voce(1), voce(2)])
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const a = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')], cadeAlWorkout: [3] })
    const r1 = await assegnaRiproposta(a.supabase, bozza, { invio: 'INV-A' })
    expect(r1.errori).toHaveLength(1)
    expect(r1.creati).toBe(5)
    const salvata = DEPOSITO_RIPROPOSTA.leggi('s1')
    expect(salvata.fatte).toHaveLength(5)
    expect(salvata.invio).toBe('INV-A')

    const b = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const r2 = await assegnaRiproposta(b.supabase, salvata, { invio: 'ALTRO' })
    expect(r2.errori).toEqual([])
    expect(r2.creati).toBe(1)
    expect(b.ins.workouts).toHaveLength(1)
    expect(b.ins.workouts[0].sections.scheletro.invio).toBe('INV-A')
    expect(DEPOSITO_RIPROPOSTA.leggi('s1')).toBeNull()
  })

  it('l\'invio è nella bozza salvata PRIMA di creare il primo workout', async () => {
    DEPOSITO_RIPROPOSTA.salva('s1', bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, [voce(0)]))
    const f = finto()
    let vistoPrima = 'mai'
    const da = f.supabase.from.getMockImplementation()
    f.supabase.from.mockImplementation((t) => {
      if (t === 'workouts' && vistoPrima === 'mai') vistoPrima = DEPOSITO_RIPROPOSTA.leggi('s1')?.invio
      return da(t)
    })
    await assegnaRiproposta(f.supabase, DEPOSITO_RIPROPOSTA.leggi('s1'), { invio: 'PRIMA' })
    expect(vistoPrima).toBe('PRIMA')
  })

  it('gruppo cambiato: chi è stato cancellato non riceve niente, chi è entrato dopo sì', async () => {
    const f = finto({
      gruppo: ['a', 'cancellato', 'nuovo'],
      athletes: [atleta('a'), atleta('cancellato', { deleted_at: 1765000000000 }), atleta('nuovo')],
    })
    const r = await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'T' }, [voce(0)]), { invio: 'I' })
    expect(f.ins.athlete_workouts.map(x => x.athlete_id).sort()).toEqual(['a', 'nuovo'])
    expect(r.persone).toHaveLength(2)
  })

  it('gruppo scomparso: nessun workout e un errore chiaro', async () => {
    const f = finto({ gruppo: [] })
    const r = await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'T' }, [voce(0)]), { invio: 'I' })
    expect(r.creati).toBe(0)
    expect(r.errori).toHaveLength(1)
    expect(f.ins.workouts).toHaveLength(0)
  })

  describe('un team', () => {
    const T = { tipo: 'team', id: 't1', nome: 'Doppia' }
    const membri = [
      { atleta_id: 'a', stato: 'dentro' }, { atleta_id: 'b', stato: 'invitato' }, { atleta_id: 'c', stato: 'dentro' },
    ]
    const conTeam = (extra = {}) => finto({
      team: { id: 't1', coach_id: 'k', chiuso_il: null }, membri, delCoach: ['a', 'b'],
      athletes: [atleta('a'), atleta('b'), atleta('c')], ...extra,
    })

    it('riceve solo chi ha accettato e segue ancora il coach, e il segno dice che è un team', async () => {
      const f = conTeam()
      const r = await assegnaRiproposta(f.supabase, bozzaDi(T, [voce(0)]))
      expect(r.errori).toEqual([])
      expect(f.ins.athlete_workouts.map(x => x.athlete_id)).toEqual(['a'])
      expect(f.ins.workouts[0].sections.scheletro).toMatchObject({ gruppo: true, team: true })
    })

    it('archiviato o eliminato dopo la bozza: nessun workout e un errore chiaro', async () => {
      const chiuso = conTeam({ team: { id: 't1', coach_id: 'k', chiuso_il: '2026-12-20T10:00:00Z' } })
      const r = await assegnaRiproposta(chiuso.supabase, bozzaDi(T, [voce(0)]))
      expect(r.errori).toEqual(['Il team è archiviato'])
      const sparito = conTeam({ team: null })
      const r2 = await assegnaRiproposta(sparito.supabase, bozzaDi(T, [voce(0)]))
      expect(r2.errori).toEqual(['Il team non c\'è più'])
      expect([...chiuso.ins.workouts, ...sparito.ins.workouts]).toHaveLength(0)
    })
  })

  it('traccia le statistiche a lavoro finito, a fasce', async () => {
    const t = vi.spyOn(statistiche, 'traccia').mockImplementation(() => {})
    const f = finto({ gruppo: ['a', 'b', 'c'], athletes: [atleta('a'), atleta('b'), atleta('c')] })
    await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'gruppo', id: 'g', nome: 'T' }, [voce(0)], { settimane: 4 }), { invio: 'I' })
    expect(t).toHaveBeenCalledWith('scheletro_assegnato', { persone: '2-5', settimane: '2-4' })
  })
})

describe('assegnaRiproposta: una sola notifica per atleta fra i tentativi', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })
  const ricevitori = (f) => f.supabase.functions.invoke.mock.calls
    .map(c => f.ins.athlete_workouts[Number(c[1].body.record_id.split('-')[1]) - 1].athlete_id)

  it('A finito e B fallito: A avvisata; al secondo giro solo B', async () => {
    const bozza = bozzaDi({ tipo: 'gruppo', id: 'g', nome: 'T' }, [voce(0), voce(1)])
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const a = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')], cadeAlWorkout: [2, 3] })
    const r1 = await assegnaRiproposta(a.supabase, bozza, { invio: 'I' })
    expect(r1.errori).toHaveLength(2)
    expect(ricevitori(a)).toEqual(['a'])
    const b = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const r2 = await assegnaRiproposta(b.supabase, DEPOSITO_RIPROPOSTA.leggi('s1'))
    expect(r2.errori).toEqual([])
    expect(ricevitori(b)).toEqual(['b'])
  })

  it('B già avvisato per una parte: il secondo giro non avvisa nessuno', async () => {
    const bozza = bozzaDi({ tipo: 'gruppo', id: 'g', nome: 'T' }, [voce(0), voce(1)])
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const a = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')], cadeAlWorkout: [3] })
    await assegnaRiproposta(a.supabase, bozza, { invio: 'I' })
    expect(ricevitori(a).sort()).toEqual(['a', 'b'])
    const b = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const r2 = await assegnaRiproposta(b.supabase, DEPOSITO_RIPROPOSTA.leggi('s1'))
    expect(r2.creati).toBe(1)
    expect(b.supabase.functions.invoke).not.toHaveBeenCalled()
  })
})

describe('assegnaRiproposta: push, orfani, spazio', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })
  const due = [voce(0), voce(1)]
  const gr = { tipo: 'gruppo', id: 'g', nome: 'T' }

  it('workout e push cadono al primo giro: al secondo si avvisano entrambi, una volta', async () => {
    const bozza = bozzaDi(gr, due)
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const a = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')], cadeAlWorkout: [2, 3] })
    a.supabase.functions.invoke.mockResolvedValue({ data: null, error: { message: 'rete assente' } })
    const r1 = await assegnaRiproposta(a.supabase, bozza, { invio: 'I' })
    expect(r1.errori).toHaveLength(2)
    const salvata = DEPOSITO_RIPROPOSTA.leggi('s1')
    expect(salvata.avvisati).toEqual([])
    expect(Object.keys(salvata.primaRiga)).toEqual(['a'])
    const b = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const r2 = await assegnaRiproposta(b.supabase, salvata)
    expect(r2.errori).toEqual([])
    const ric = b.supabase.functions.invoke.mock.calls.map(c => c[1].body.record_id)
    expect(ric).toHaveLength(2)
    expect(ric).toContain(salvata.primaRiga.a.id)
  })

  it('push di A fallita, B ok, workout tutti fatti: nessun errore e bozza cancellata', async () => {
    DEPOSITO_RIPROPOSTA.salva('s1', bozzaDi(gr, due))
    const f = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    let n = 0
    f.supabase.functions.invoke.mockImplementation(() => (n++ === 0
      ? Promise.reject(new Error('rete'))
      : Promise.resolve({ data: null, error: null })))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await assegnaRiproposta(f.supabase, DEPOSITO_RIPROPOSTA.leggi('s1'), { invio: 'I' })
    expect(r.errori).toEqual([])
    expect(r.creati).toBe(4)
    expect(DEPOSITO_RIPROPOSTA.leggi('s1')).toBeNull()
  })

  it('workout orfano che non si riesce a togliere: si segna e il giro dopo si toglie per primo', async () => {
    const bozza = bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, [voce(0)])
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const a = finto({ cadeAssegnazione: [0], cadeDelete: true })
    const r1 = await assegnaRiproposta(a.supabase, bozza, { invio: 'I' })
    expect(r1.errori).toHaveLength(1)
    const salvata = DEPOSITO_RIPROPOSTA.leggi('s1')
    expect(salvata.orfani).toEqual(['workouts-1'])
    const b = finto()
    const r2 = await assegnaRiproposta(b.supabase, salvata)
    expect(b.cancellati).toEqual(['workouts-1'])
    expect(r2.errori).toEqual([])
    expect(DEPOSITO_RIPROPOSTA.leggi('s1')).toBeNull()
  })

  it('se la bozza non si salva (spazio pieno) il giro si ferma prima di creare altro', async () => {
    const f = finto()
    const deposito = { salva: vi.fn(() => false), cancella: vi.fn(), leggi: vi.fn() }
    const r = await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, due), { deposito, invio: 'I' })
    expect(r.errori[0]).toMatch(/Spazio del telefono pieno/)
    expect(f.ins.workouts).toHaveLength(0)
  })

  it('senza crypto.randomUUID si fa un v4 da getRandomValues', async () => {
    const orig = globalThis.crypto.randomUUID
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true })
    try {
      const f = finto()
      await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, [voce(0)]))
      expect(f.ins.workouts[0].sections.scheletro.invio).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    } finally {
      Object.defineProperty(globalThis.crypto, 'randomUUID', { value: orig, configurable: true })
    }
  })

  it('con errori non si traccia', async () => {
    const t = vi.spyOn(statistiche, 'traccia').mockImplementation(() => {})
    const f = finto({ cadeAlWorkout: [0] })
    await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, [voce(0)]), { invio: 'I' })
    expect(t).not.toHaveBeenCalled()
  })

  it('persona cancellata: errore e niente creato', async () => {
    const f = finto({ athletes: [atleta('p', { deleted_at: 1765000000000 })] })
    const r = await assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p', nome: 'P' }, [voce(0)]), { invio: 'I' })
    expect(r.creati).toBe(0)
    expect(r.errori).toHaveLength(1)
    expect(f.ins.workouts).toHaveLength(0)
  })
})

// Un «Assegna» dura (280 workout: una quarantina di secondi). Il coach può uscire
// dalla pagina e tornarci: la pagina nuova non sa niente di quella vecchia, e un
// secondo «Assegna» sulla stessa bozza rifarebbe tutto. Il lucchetto sta qui, nel
// modulo, che resta vivo fra un montaggio e l'altro.
describe('assegnaRiproposta: un solo giro per scheletro', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('due chiamate insieme sullo stesso scheletro: la stessa promessa, i workout una volta', async () => {
    const f = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const bozza = bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'Team' }, [voce(0), voce(1)])
    DEPOSITO_RIPROPOSTA.salva('s1', bozza)
    const p1 = assegnaRiproposta(f.supabase, bozza, { invio: 'INV-1' })
    const p2 = assegnaRiproposta(f.supabase, DEPOSITO_RIPROPOSTA.leggi('s1'), { invio: 'INV-2' })
    expect(p2).toBe(p1)
    const [r1, r2] = await Promise.all([p1, p2])
    expect(r2).toBe(r1)
    expect(f.ins.workouts).toHaveLength(4)
    expect(f.ins.athlete_workouts).toHaveLength(4)
    expect(f.supabase.functions.invoke).toHaveBeenCalledTimes(2)
  })

  it('assegnazioneInCorso: la promessa mentre lavora, null prima e dopo', async () => {
    const f = finto()
    const bozza = bozzaDi({ tipo: 'persona', id: 'p1', nome: 'Pia' }, [voce(0)])
    expect(assegnazioneInCorso('s1')).toBeNull()
    const p = assegnaRiproposta(f.supabase, bozza, { invio: 'I' })
    expect(assegnazioneInCorso('s1')).toBe(p)
    expect(assegnazioneInCorso('altro')).toBeNull()
    await p
    expect(assegnazioneInCorso('s1')).toBeNull()
  })

  it('finito un giro, il successivo parte davvero (il lucchetto non resta chiuso)', async () => {
    const f = finto()
    const bozza = bozzaDi({ tipo: 'persona', id: 'p1', nome: 'Pia' }, [voce(0)])
    await assegnaRiproposta(f.supabase, bozza, { invio: 'I' })
    const p = assegnaRiproposta(f.supabase, bozzaDi({ tipo: 'persona', id: 'p1', nome: 'Pia' }, [voce(1)]), { invio: 'J' })
    await p
    expect(f.ins.workouts).toHaveLength(2)
  })

  it('il risultato dice il totale assegnato, anche quello di un giro prima', async () => {
    const f = finto({ gruppo: ['a', 'b'], athletes: [atleta('a'), atleta('b')] })
    const bozza = bozzaDi({ tipo: 'gruppo', id: 'g1', nome: 'T' }, [voce(0), voce(1)], {
      invio: 'INV', fatte: [`a|${chiaveVoce(voce(0))}`],
    })
    const r = await assegnaRiproposta(f.supabase, bozza)
    expect(r.creati).toBe(3)
    expect(r.totale).toBe(4)
  })
})

describe('atletiDi', () => {
  it('persona: lei stessa', async () => {
    expect(await atletiDi(finto().supabase, { tipo: 'persona', id: 'p', nome: 'Pia' })).toEqual([{ id: 'p', nome: 'Pia' }])
  })
})

it('chiaveVoce è quella usata per le fatte', () => {
  expect(chiaveVoce(voce(1))).toBe('2026-12-14|1')
})
