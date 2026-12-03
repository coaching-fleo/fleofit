import { describe, it, expect } from 'vitest'
import {
  TIPI_PER_CATEGORIA, MINUTI_MINIMI, FRAZIONE_STIMA, GIORNI_MASSIMI, scegliAbbinamento, minutiMinimi,
  diventaLibero, titoloLibero, NOMI_TIPI,
} from '../../../supabase/functions/_shared/abbinaGarmin.ts'
import { generaTitolo } from '../workoutTitle'
import { TIPI_ATTIVITA } from '../attivitaGarmin'

const COLLEGATO = '2026-10-01T00:00:00Z'
const attivita = (o = {}) => ({
  giorno: '2026-10-28', tipo: 'RUNNING', durata_s: 40 * 60,
  inizio: '2026-10-28T07:00:00Z', abbinamento: null, athlete_workout_id: null, ...o,
})
const cand = (o = {}) => ({
  id: 'aw1', giorno: '2026-10-28', categoria: 'Running', completato: false, durataStimataMin: null, ...o,
})
const scegli = (a, c = [cand()]) => scegliAbbinamento({ attivita: attivita(a), candidati: c, collegatoAt: COLLEGATO })

describe('tabella dei tipi', () => {
  it('ha i valori attesi e niente Custom/Event', () => {
    expect(Object.keys(TIPI_PER_CATEGORIA).sort()).toEqual(['Gym', 'Hyrox', 'Running'])
    expect(MINUTI_MINIMI).toBe(10)
    expect(FRAZIONE_STIMA).toBe(0.5)
  })
  const TUTTI = [...new Set(Object.values(TIPI_PER_CATEGORIA).flat()), 'CYCLING', 'YOGA']
  for (const [cat, tipi] of Object.entries(TIPI_PER_CATEGORIA)) {
    for (const t of TUTTI) {
      const ok = tipi.includes(t)
      it(`${cat} + ${t} -> ${ok ? 'completa' : 'no'}`, () => {
        expect(scegli({ tipo: t }, [cand({ categoria: cat })])).toBe(ok ? 'aw1' : null)
      })
    }
  }
  it('Custom, Event, null e sconosciute mai', () => {
    for (const categoria of ['Custom', 'Event', null, 'Altro']) {
      expect(scegli({ tipo: 'RUNNING' }, [cand({ categoria })])).toBeNull()
    }
  })
})

describe('che cosa è stato fatto decide dove va (26/11/2026)', () => {
  it('🔴 una corsa NON completa un Hyrox, nessun tipo di corsa', () => {
    for (const tipo of ['RUNNING', 'TRAIL_RUNNING', 'TREADMILL_RUNNING', 'TRACK_RUNNING']) {
      expect(scegli({ tipo }, [cand({ categoria: 'Hyrox' })])).toBeNull()
      expect(scegli({ tipo }, [cand({ categoria: 'Gym' })])).toBeNull()
    }
  })
  it('una corsa con Hyrox e Corsa lo stesso giorno completa la Corsa', () => {
    expect(scegli({ tipo: 'RUNNING' }, [cand({ id: 'h', categoria: 'Hyrox' }), cand({ id: 'r' })])).toBe('r')
  })
  it('forza con Gym e Hyrox completa il Gym; HIIT completa l’Hyrox', () => {
    const c = [cand({ id: 'h', categoria: 'Hyrox' }), cand({ id: 'g', categoria: 'Gym' })]
    expect(scegli({ tipo: 'STRENGTH_TRAINING' }, c)).toBe('g')
    expect(scegli({ tipo: 'HIIT' }, c)).toBe('h')
    expect(scegli({ tipo: 'INDOOR_CARDIO' }, c)).toBe('h')
  })
  it('se la categoria preferita c’è ma è ambigua, non si scende alla seconda', () => {
    const c = [cand({ id: 'g', categoria: 'Gym', durataStimataMin: 120 }), cand({ id: 'h', categoria: 'Hyrox' })]
    expect(scegli({ tipo: 'STRENGTH_TRAINING' }, c)).toBeNull()
  })
  it('la categoria preferita già fatta lascia il posto alla seconda', () => {
    const c = [cand({ id: 'g', categoria: 'Gym', completato: true }), cand({ id: 'h', categoria: 'Hyrox' })]
    expect(scegli({ tipo: 'STRENGTH_TRAINING' }, c)).toBe('h')
  })
  it('il profilo Hyrox dell’orologio completa solo un Hyrox', () => {
    expect(scegli({ tipo: 'HYROX' }, [cand({ categoria: 'Hyrox' })])).toBe('aw1')
    expect(scegli({ tipo: 'HYROX' }, [cand({ categoria: 'Running' })])).toBeNull()
  })
})

describe('durata', () => {
  it('9:59 no, 10:00 si', () => {
    expect(scegli({ durata_s: 599 })).toBeNull()
    expect(scegli({ durata_s: 600 })).toBe('aw1')
  })
  it('durata null no', () => expect(scegli({ durata_s: null })).toBeNull())
  it('stima 60: 29 no, 30 si', () => {
    const c = [cand({ durataStimataMin: 60 })]
    expect(scegli({ durata_s: 29 * 60 }, c)).toBeNull()
    expect(scegli({ durata_s: 30 * 60 }, c)).toBe('aw1')
  })
  it('stima assente, 12 minuti si', () => expect(scegli({ durata_s: 12 * 60 })).toBe('aw1'))
})

describe('esclusioni', () => {
  it('due candidati -> null', () => {
    expect(scegli({}, [cand(), cand({ id: 'aw2' })])).toBeNull()
  })
  it('nessun candidato -> null', () => expect(scegli({}, [])).toBeNull())
  it('già completato escluso (resta l\'altro)', () => {
    expect(scegli({}, [cand({ completato: true }), cand({ id: 'aw2' })])).toBe('aw2')
  })
  it('giorno diverso -> null', () => {
    expect(scegli({}, [cand({ giorno: '2026-10-27' })])).toBeNull()
  })
  it('prima del collegamento -> null (confronto come istanti)', () => {
    expect(scegli({ inizio: '2026-09-30T23:59:59Z' })).toBeNull()
    expect(scegli({ inizio: '2026-10-01T01:59:59+02:00' })).toBeNull()
    expect(scegli({ inizio: '2026-10-01T00:00:00Z' })).toBe('aw1')
  })
  it('già abbinata -> null', () => expect(scegli({ athlete_workout_id: 'x', abbinamento: 'auto' })).toBeNull())
  it('«Non era questo» (abbinamento atleta, id nullo) -> null', () => {
    expect(scegli({ abbinamento: 'atleta', athlete_workout_id: null })).toBeNull()
  })
})

describe('attività arrivata tardi (backfill di un ricollegamento)', () => {
  const conAdesso = (adesso) => scegliAbbinamento({ attivita: attivita(), candidati: [cand()], collegatoAt: COLLEGATO, adesso })
  it('una settimana è il limite', () => expect(GIORNI_MASSIMI).toBe(7))
  it('arrivata il giorno dopo completa', () => expect(conAdesso('2026-10-29T07:00:00Z')).toBe('aw1'))
  it('arrivata 7 giorni dopo, esatti, completa', () => expect(conAdesso('2026-11-04T07:00:00Z')).toBe('aw1'))
  it('arrivata più di 7 giorni dopo non completa', () => expect(conAdesso('2026-11-04T07:00:01Z')).toBe(null))
})

describe('soglia regolabile (GARMIN_MINUTI_MINIMI, solo per le prove)', () => {
  it('🔴 senza secret, o con un valore sbagliato, resta 10', () => {
    for (const v of [undefined, '', 'abc', '0', '-3', '2.5', '61']) expect(minutiMinimi(v)).toBe(MINUTI_MINIMI)
  })

  it('un intero da 1 a 60 vale', () => {
    expect(minutiMinimi('1')).toBe(1)
    expect(minutiMinimi(' 5 ')).toBe(5)
    expect(minutiMinimi('60')).toBe(60)
  })

  it('con la soglia a 1, una corsa da 1:06 completa; da 0:59 no', () => {
    const con1 = (durata_s) => scegliAbbinamento({ attivita: attivita({ durata_s }), candidati: [cand()], collegatoAt: COLLEGATO, minutiMinimi: 1 })
    expect(con1(66)).toBe('aw1')
    expect(con1(59)).toBeNull()
  })

  it('senza minutiMinimi la regola è quella di sempre', () => {
    expect(scegli({ durata_s: 66 })).toBeNull()
  })
})

describe('allenamento libero da Garmin (nessun workout assegnato)', () => {
  const libero = (a = {}, c = [], extra = {}) => diventaLibero({
    attivita: attivita(a), candidati: c, collegatoAt: COLLEGATO, adesso: '2026-10-28T12:00:00Z', ...extra,
  })

  it('un giorno senza assegnazioni: diventa un allenamento libero', () => {
    expect(libero()).toBe(true)
  })
  it('sotto i 10 minuti no, e la soglia di prova vale anche qui', () => {
    expect(libero({ durata_s: 9 * 60 })).toBe(false)
    expect(libero({ durata_s: null })).toBe(false)
    expect(libero({ durata_s: 2 * 60 }, [], { minutiMinimi: 1 })).toBe(true)
  })
  it('lo storico di prima del collegamento e le attività arrivate dopo 7 giorni no', () => {
    expect(libero({ inizio: '2026-09-30T07:00:00Z', giorno: '2026-09-30' })).toBe(false)
    expect(libero({}, [], { adesso: '2026-11-05T08:00:00Z' })).toBe(false)
  })
  it('già abbinata o rifiutata con «Non era questo»: no', () => {
    expect(libero({ athlete_workout_id: 'aw9' })).toBe(false)
    expect(libero({ abbinamento: 'atleta' })).toBe(false)
  })
  it('una corsa da fare quel giorno la blocca, anche se la durata non torna o sono due', () => {
    expect(libero({}, [cand()])).toBe(false)
    expect(libero({ durata_s: 12 * 60 }, [cand({ durataStimataMin: 60 })])).toBe(false)
    expect(libero({}, [cand(), cand({ id: 'aw2' })])).toBe(false)
  })
  it('una corsa già segnata a mano, senza attività, la blocca: sarebbe un doppione', () => {
    expect(libero({}, [cand({ completato: true })])).toBe(false)
    expect(libero({}, [cand({ completato: true, haAttivita: true })])).toBe(true)
  })
  it('un Custom o una gara di quel giorno non la bloccano più (26/11/2026)', () => {
    expect(libero({}, [cand({ categoria: 'Custom' })])).toBe(true)
    expect(libero({}, [cand({ categoria: 'Event' })])).toBe(true)
    expect(libero({}, [cand({ categoria: null })])).toBe(true)
  })
  it('un workout di un tipo che non c’entra non la blocca', () => {
    expect(libero({ tipo: 'CYCLING' }, [cand({ categoria: 'Gym' })])).toBe(true)
    expect(libero({ tipo: 'RUNNING' }, [cand({ categoria: 'Gym' })])).toBe(true)
  })
  it('🔴 una corsa con solo un Hyrox da fare diventa libera, non blocca e non lo completa', () => {
    expect(libero({ tipo: 'RUNNING' }, [cand({ categoria: 'Hyrox' })])).toBe(true)
    expect(libero({ tipo: 'TREADMILL_RUNNING' }, [cand({ categoria: 'Hyrox' })])).toBe(true)
  })
  it('una bici o una camminata diventano libere anche con un Hyrox da fare', () => {
    expect(libero({ tipo: 'CYCLING' }, [cand({ categoria: 'Hyrox' })])).toBe(true)
    expect(libero({ tipo: 'WALKING' }, [cand({ categoria: 'Hyrox' })])).toBe(true)
  })
  it('un altro giorno non conta', () => {
    expect(libero({}, [cand({ giorno: '2026-10-27' })])).toBe(true)
  })
})

describe('titolo dell’allenamento libero da Garmin', () => {
  it('nome del tipo e giorno, come «Allenamento libero · mar 28 ott»', () => {
    expect(titoloLibero('RUNNING', '2026-10-28')).toBe('Corsa da Garmin · mer 28 ott')
    expect(titoloLibero('CYCLING', '2026-11-01')).toBe('Ciclismo da Garmin · dom 1 nov')
    expect(titoloLibero('QUALCOSA_DI_NUOVO', '2026-10-28')).toBe('Attività da Garmin · mer 28 ott')
  })
  it('stesso formato del giorno di generaTitolo (date-fns, it)', () => {
    for (const g of ['2026-01-05', '2026-03-29', '2026-06-14', '2026-08-25', '2026-12-31']) {
      expect(titoloLibero('RUNNING', g)).toBe(generaTitolo(g, [], 'Corsa da Garmin'))
    }
  })
  it('un secondo uguale nello stesso giorno prende (2)', () => {
    expect(titoloLibero('RUNNING', '2026-10-28', ['Corsa da Garmin · mer 28 ott'])).toBe('Corsa da Garmin · mer 28 ott (2)')
  })
  it('i nomi dei tipi sono gli stessi dell’app', () => {
    for (const [tipo, nome] of Object.entries(TIPI_ATTIVITA)) expect(NOMI_TIPI[tipo]).toBe(nome)
  })
  it('la fonte è un parametro: Apple Watch, e Garmin se manca', () => {
    expect(titoloLibero('RUNNING', '2026-12-03', [], 'Apple Watch')).toBe('Corsa da Apple Watch · gio 3 dic')
    expect(titoloLibero('RUNNING', '2026-12-03')).toBe('Corsa da Garmin · gio 3 dic')
  })
})
