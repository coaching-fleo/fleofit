import { describe, it, expect } from 'vitest'
import { daSegnareIeri, leggiNascostiIeri, nascondiIeri, chiaveNascostiIeri } from '../segnaIeri'

// La card «Ieri avevi…» della Home atleta (21/12/2026): l'allenamento di ieri
// non segnato, una volta, finché l'atleta non lo segna o dice di no.

const riga = (extra = {}) => ({
  id: 'aw1', completed_date: '2026-12-20', status: 'pending', notes: '',
  workouts: { id: 'w1', title: 'Engine', sections: { category: 'Hyrox' } }, ...extra,
})
const OGGI = '2026-12-21'

describe('daSegnareIeri', () => {
  it("l'allenamento di ieri non segnato", () => {
    expect(daSegnareIeri([riga()], OGGI)?.id).toBe('aw1')
  })
  it('già segnato, di oggi o di due giorni fa: niente', () => {
    expect(daSegnareIeri([riga({ status: 'completed' })], OGGI)).toBeNull()
    expect(daSegnareIeri([riga({ completed_date: OGGI })], OGGI)).toBeNull()
    expect(daSegnareIeri([riga({ completed_date: '2026-12-19' })], OGGI)).toBeNull()
  })
  it('la gara e la challenge non si segnano da qui', () => {
    expect(daSegnareIeri([riga({ workouts: { id: 'w', title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true } } })], OGGI)).toBeNull()
    expect(daSegnareIeri([riga({ workouts: { id: 'w', title: 'Challenge', sections: { challenge: { id: 'c' } } } })], OGGI)).toBeNull()
  })
  it('quello nascosto con «Non l\'ho fatto» non torna; il successivo sì', () => {
    const due = [riga(), riga({ id: 'aw2', workouts: { id: 'w2', title: 'Lungo', sections: {} } })]
    expect(daSegnareIeri(due, OGGI, ['aw1'])?.id).toBe('aw2')
    expect(daSegnareIeri(due, OGGI, ['aw1', 'aw2'])).toBeNull()
  })
  it('il primo giorno del mese e dell\'anno: ieri è il giorno prima', () => {
    expect(daSegnareIeri([riga({ completed_date: '2026-12-31' })], '2027-01-01')?.id).toBe('aw1')
  })
  it('senza storico: niente', () => {
    expect(daSegnareIeri(null, OGGI)).toBeNull()
  })
})

describe('nascosti, per utente e sul dispositivo', () => {
  const memoria = () => {
    const m = new Map()
    return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }
  }
  it('si legge quello che si è scritto, per quell\'utente soltanto', () => {
    const s = memoria()
    nascondiIeri('u1', 'aw1', s)
    expect(leggiNascostiIeri('u1', s)).toEqual(['aw1'])
    expect(leggiNascostiIeri('u2', s)).toEqual([])
    expect(chiaveNascostiIeri('u1')).toBe('pushfit_ieri_nascosti_u1')
  })
  it('ne tiene al massimo 20, gli ultimi', () => {
    const s = memoria()
    for (let i = 0; i < 25; i++) nascondiIeri('u1', `aw${i}`, s)
    const l = leggiNascostiIeri('u1', s)
    expect(l).toHaveLength(20)
    expect(l[19]).toBe('aw24')
    expect(l[0]).toBe('aw5')
  })
  it('una memoria rovinata vale «nessuno»', () => {
    const s = memoria()
    s.setItem('pushfit_ieri_nascosti_u1', '{"rotto"')
    expect(leggiNascostiIeri('u1', s)).toEqual([])
  })
})
