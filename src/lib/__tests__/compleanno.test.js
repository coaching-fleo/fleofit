import { describe, it, expect } from 'vitest'
import { compieOggi, etaA, testoAuguri, testoAvvisoCoach, testoAnno, giornoDopo } from '../../../supabase/functions/send-reminders/compleanno.ts'

const emoji = /\p{Extended_Pictographic}/u

describe('compieOggi', () => {
  it('stesso giorno e mese', () => {
    expect(compieOggi('1995-04-12', '2027-04-12')).toBe(true)
    expect(compieOggi('1995-04-12', '2027-04-13')).toBe(false)
  })
  it('29 febbraio: il 28 negli anni non bisestili, il 29 in quelli bisestili', () => {
    expect(compieOggi('2000-02-29', '2027-02-28')).toBe(true)
    expect(compieOggi('2000-02-29', '2027-03-01')).toBe(false)
    expect(compieOggi('2000-02-29', '2028-02-28')).toBe(false)
    expect(compieOggi('2000-02-29', '2028-02-29')).toBe(true)
  })
  it('data mancante o malformata: mai', () => {
    expect(compieOggi(null, '2027-04-12')).toBe(false)
    expect(compieOggi('', '2027-04-12')).toBe(false)
    expect(compieOggi('abc', '2027-04-12')).toBe(false)
    expect(compieOggi(undefined, '2027-04-12')).toBe(false)
  })
  it('accetta anche un timestamp', () => {
    expect(compieOggi('1995-04-12T00:00:00+00:00', '2027-04-12')).toBe(true)
  })
})

describe('etaA', () => {
  it('anni compiuti quel giorno', () => {
    expect(etaA('1995-04-12', '2026-04-12')).toBe(31)
    expect(etaA('1995-04-12', '2026-04-11')).toBe(30)
  })
  it('età non plausibile: null', () => {
    expect(etaA('1800-01-01', '2026-04-12')).toBeNull()
    expect(etaA('2024-01-01', '2026-04-12')).toBeNull()
    expect(etaA('abc', '2026-04-12')).toBeNull()
  })
})

describe('testoAuguri', () => {
  it('firmato dal coach', () => {
    expect(testoAuguri('Marco', 'Federico')).toEqual({ title: 'Buon compleanno, Marco!', bodyMsg: 'Oggi si festeggia. — Federico' })
  })
  it('senza coach: PUSHFIT', () => {
    expect(testoAuguri('Marco', null).bodyMsg).toBe('Oggi si festeggia. — PUSHFIT')
    expect(testoAuguri('Marco', '  ').bodyMsg).toBe('Oggi si festeggia. — PUSHFIT')
  })
  it('senza nome', () => {
    expect(testoAuguri(null, 'Federico').title).toBe('Buon compleanno!')
  })
})

describe('testoAvvisoCoach', () => {
  it('un atleta, con e senza età', () => {
    expect(testoAvvisoCoach([{ nome: 'Marco Rossi', eta: 29 }])).toEqual({ title: 'Compleanni di domani', bodyMsg: 'Domani Marco Rossi compie 29 anni' })
    expect(testoAvvisoCoach([{ nome: 'Marco Rossi', eta: null }]).bodyMsg).toBe('Domani Marco Rossi compie gli anni')
  })
  it('più atleti in una notifica', () => {
    expect(testoAvvisoCoach([{ nome: 'A', eta: 1 }, { nome: 'B', eta: null }]).bodyMsg).toBe('Domani compiono gli anni: A e B')
    expect(testoAvvisoCoach([{ nome: 'A', eta: 1 }, { nome: 'B', eta: 2 }, { nome: 'C', eta: 3 }]).bodyMsg).toBe('Domani compiono gli anni: A, B e C')
  })
})

describe('testoAnno', () => {
  it('il resoconto del 31 dicembre', () => {
    expect(testoAnno(2026)).toEqual({ title: 'Il tuo 2026 con PUSHFIT è pronto', bodyMsg: "Guarda com'è andato il tuo anno e condividilo.", route: '/?anno=2026' })
  })
})

describe('giornoDopo', () => {
  it('attraversa mese e anno', () => {
    expect(giornoDopo('2026-12-31')).toBe('2027-01-01')
    expect(giornoDopo('2027-02-28')).toBe('2027-03-01')
  })
})

it('nessun testo ha emoji', () => {
  const testi = [testoAuguri('M', 'F'), testoAvvisoCoach([{ nome: 'M', eta: 3 }]), testoAnno(2026)]
  for (const t of testi) expect(emoji.test(t.title + t.bodyMsg)).toBe(false)
})

import { chiRiceveAnno, avvisiCoachDomani, contaPerAnno } from '../../../supabase/functions/send-reminders/compleanno.ts'

describe('chiRiceveAnno', () => {
  const r = (id, category = 'Hyrox') => ({ athlete_id: id, workouts: { sections: { category } } })
  it('almeno 5 completati, vivi e non staff', () => {
    const righe = [...Array(5)].map(() => r('a')).concat([...Array(5)].map(() => r('s')), [...Array(5)].map(() => r('morto')), [...Array(4)].map(() => r('b')))
    expect(chiRiceveAnno(righe, new Set(['a', 's', 'b']), ['s'])).toEqual(['a'])
  })
  it('le gare non contano, come nell\'app', () => {
    const righe = [...Array(4)].map(() => r('a')).concat([r('a', 'Event')])
    expect(chiRiceveAnno(righe, new Set(['a']), [])).toEqual([])
  })
  it('contaPerAnno: sections mancanti contano, Event no', () => {
    expect(contaPerAnno([{ athlete_id: 'a', workouts: null }, r('a', 'Event')]).get('a')).toBe(1)
  })
})

describe('avvisiCoachDomani', () => {
  const marco = { id: 'm', name: 'Marco', surname: 'Rossi', birth_date: '1997-12-15' }
  const giulia = { id: 'g', name: 'Giulia', surname: null, birth_date: 'x' }
  it('una notifica per coach, solo coach che sono staff', () => {
    const legami = [{ coach_id: 'c1', athlete_id: 'm' }, { coach_id: 'c1', athlete_id: 'g' }, { coach_id: 'ex', athlete_id: 'm' }, { coach_id: 'c2', athlete_id: 'altro' }]
    const avvisi = avvisiCoachDomani(legami, [marco, giulia], ['c1', 'c2'], '2026-12-15')
    expect(avvisi).toEqual([{ utente: 'c1', title: 'Compleanni di domani', bodyMsg: 'Domani compiono gli anni: Marco Rossi e Giulia', route: '/athletes' }])
  })
  it('un atleta solo: rotta della sua scheda e l\'età', () => {
    const [a] = avvisiCoachDomani([{ coach_id: 'c1', athlete_id: 'm' }], [marco], ['c1'], '2026-12-15')
    expect(a).toEqual({ utente: 'c1', title: 'Compleanni di domani', bodyMsg: 'Domani Marco Rossi compie 29 anni', route: '/athletes/m' })
  })
})
