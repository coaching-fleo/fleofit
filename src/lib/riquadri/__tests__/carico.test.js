import { describe, it, expect } from 'vitest'
import { settimaneDelPeriodo, periodoPrecedente } from '../../analisi'
import { settimaneIntervallo, intervalloConfronto } from '../../periodoReport'
import { REGOLE_PREDEFINITE } from '../../regoleReport'
import { riepilogoCarico, caricoSettimane, statoCarico, sforzoPrevisto, giorniDuri } from '../carico'

// Mercoledì 16 dicembre 2026: la settimana 14–20 dic è in corso.
const OGGI = new Date(2026, 11, 16, 10)
const settimane = settimaneDelPeriodo(4, OGGI)
const precedenti = periodoPrecedente(4, OGGI)
const regole = REGOLE_PREDEFINITE

let n = 0
// Hyrox For Time da `minuti`: la durata è il time cap.
const seduta = (data, rpe, { minuti = 60, intensity = '6', status = 'completed', sections } = {}) => ({
  id: `aw${++n}`, athlete_id: 'a1', completed_date: data, status,
  notes: rpe == null ? 'bella' : `[RPE: ${rpe}/10]\nbella`,
  workouts: { id: `w${n}`, title: 'X', sections: sections || { category: 'Hyrox', intensity, blocks: [{ type: 'AMRAP', params: { duration: `${minuti}:00` }, exercises: [] }] } },
})
const LUNEDI = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']
const regolari = () => LUNEDI.flatMap(l => [seduta(l, 6), seduta(l.slice(0, 8) + String(Number(l.slice(8)) + 2).padStart(2, '0').replace('32', '30'), 6)])
const calcola = (righe, altro = {}) => riepilogoCarico({ righe, settimane, precedenti, regole, ...altro })

describe('caricoSettimane', () => {
  it('la settimana in corso ha i punti ma mai il rapporto', () => {
    const s = caricoSettimane({ righe: [...regolari(), seduta('2026-12-14', 9)], settimane, precedenti })
    expect(s.at(-1)).toMatchObject({ inCorso: true, rapporto: null })
    expect(s.at(-1).punti).toBeGreaterThan(0)
    expect(s.at(-2).rapporto).toBe(1)
  })
  it('settimana con sedute ma senza RPE: punti null, rapporto null, non zero', () => {
    const righe = [...regolari().filter(r => r.completed_date < '2026-12-07'), seduta('2026-12-08', null)]
    expect(caricoSettimane({ righe, settimane, precedenti }).at(-2)).toMatchObject({ punti: null, rapporto: null, sedute: 1, senzaRpe: 1 })
  })
  it('settimana senza sedute: il rapporto è zero, ed è vero', () => {
    const righe = regolari().filter(r => r.completed_date < '2026-12-07')
    expect(caricoSettimane({ righe, settimane, precedenti }).at(-2)).toMatchObject({ punti: 0, rapporto: 0, sedute: 0 })
  })
  it('le gare e le sedute non fatte non contano', () => {
    const base = regolari()
    const extra = [
      seduta('2026-12-09', 10, { sections: { category: 'Event', intensity: '9' } }),
      seduta('2026-12-09', 10, { sections: { isEvent: true, category: 'Custom' } }),
      seduta('2026-12-10', null, { status: 'pending' }),
    ]
    const con = (r) => caricoSettimane({ righe: r, settimane, precedenti })
    expect(con([...base, ...extra])).toEqual(con(base))
  })
  it('in pausa il rapporto non si calcola', () => {
    const atleta = { notes: '[PAUSA: 2026-12-08]' }
    const s = caricoSettimane({ atleta, righe: regolari(), settimane, precedenti })
    expect(s.at(-2)).toMatchObject({ pausa: true, rapporto: null })
    expect(s.at(-3).pausa).toBe(false)
  })
  it('date libere: la settimana tagliata si conta intera, e senza storia letta niente rapporto', () => {
    const libero = { da: '2026-11-25', a: '2026-12-11' }
    const tagliate = settimaneIntervallo(libero, OGGI)
    const prima = settimaneIntervallo(intervalloConfronto(libero, 'prima'), OGGI)
    const righe = [...regolari(), seduta('2026-12-12', 6)]
    const s = caricoSettimane({ righe, settimane: tagliate, precedenti: prima, intera: tagliate.at(-1).intera })
    expect(s).toHaveLength(3)
    expect(s.at(-1).sedute).toBe(3)
    expect(s[0].rapporto).toBeNull()
    expect(s.at(-1).rapporto).toBeGreaterThan(1)
  })
})

describe('statoCarico', () => {
  it('le soglie sono quelle del coach, estremi compresi nella norma', () => {
    expect(statoCarico(1.5, regole)).toBe('norma')
    expect(statoCarico(1.51, regole)).toBe('sopra')
    expect(statoCarico(0.8, regole)).toBe('norma')
    expect(statoCarico(0.79, regole)).toBe('sotto')
    expect(statoCarico(1.3, { ...regole, acwrAlto: 1.2 })).toBe('sopra')
    expect(statoCarico(null, regole)).toBeNull()
  })
})

describe('ultima settimana finita', () => {
  it('giudica quella finita anche se quella in corso è pesantissima', () => {
    const { ultima } = calcola([...regolari(), seduta('2026-12-14', 10), seduta('2026-12-15', 10)])
    expect(ultima).toMatchObject({ da: '2026-12-07', stato: 'norma', percento: 0 })
  })
  it('sopra la media', () => {
    const { ultima } = calcola([...regolari(), ...[8, 9, 10, 11].map(g => seduta(`2026-12-${String(g).padStart(2, '0')}`, 9))])
    expect(ultima.stato).toBe('sopra')
    expect(ultima.percento).toBeGreaterThan(50)
  })
  it('pochi dati: nessun giudizio, e si sa perché', () => {
    expect(calcola([seduta('2026-12-08', 7)]).ultima).toMatchObject({ rapporto: null, percento: null, stato: null, perche: 'storia' })
    expect(calcola([...regolari().slice(0, 10), seduta('2026-12-08', null)]).ultima.perche).toBe('senzaRpe')
    expect(calcola(regolari(), { atleta: { notes: '[PAUSA: 2026-12-01]' } }).ultima.perche).toBe('pausa')
  })
  it('nel periodo solo la settimana in corso: null', () => {
    expect(calcola(regolari(), { settimane: [settimane.at(-1)] }).ultima).toBeNull()
  })
})

describe('sforzoPrevisto', () => {
  it('medie sulle sole sedute con entrambi i valori, e per categoria da due in su', () => {
    const corsa = { category: 'Running', intensity: '5', steps: [] }
    const righe = [
      seduta('2026-12-01', 8), seduta('2026-12-02', 8), seduta('2026-12-03', null),
      seduta('2026-12-04', 5, { sections: corsa }),
    ]
    expect(sforzoPrevisto(righe)).toEqual({
      valore: 1.3, sedute: 3, previsto: 5.7, dichiarato: 7,
      categorie: [{ categoria: 'Hyrox', etichetta: 'Hyrox', valore: 2, sedute: 2 }],
    })
  })
  it('una seduta sola non fa una media', () => {
    expect(sforzoPrevisto([seduta('2026-12-01', 8)])).toEqual({ valore: null, sedute: 1, previsto: null, dichiarato: null, categorie: [] })
  })
})

describe('giorniDuri', () => {
  it('conta duri, giorni di fila e distribuzione', () => {
    const righe = [
      seduta('2026-11-30', 8), seduta('2026-12-01', 9), seduta('2026-12-01', 8), seduta('2026-12-02', 10),
      seduta('2026-12-05', 8), seduta('2026-12-07', 7), seduta('2026-12-08', 4), seduta('2026-12-09', null),
      seduta('2026-12-11', 8), seduta('2026-12-12', 8),
    ]
    expect(giorniDuri(righe)).toEqual({
      sedute: 10, conRpe: 9, duri: 7,
      difila: [{ dal: '2026-11-30', al: '2026-12-02', giorni: 3 }, { dal: '2026-12-11', al: '2026-12-12', giorni: 2 }],
      distribuzione: { facile: 1, media: 1, dura: 7 },
    })
  })
  it('due sedute dure lo stesso giorno non sono due giorni di fila', () => {
    expect(giorniDuri([seduta('2026-12-01', 9), seduta('2026-12-01', 9)]).difila).toEqual([])
  })
  it('senza RPE non dice zero', () => {
    expect(giorniDuri([seduta('2026-12-01', null)])).toEqual({ sedute: 1, conRpe: 0, duri: null, difila: [], distribuzione: null })
  })
})

it('le medie lasciano fuori la settimana in corso', () => {
  const senza = calcola(regolari())
  const con = calcola([...regolari(), seduta('2026-12-14', 10), seduta('2026-12-15', 10)])
  expect(con.sforzo).toEqual(senza.sforzo)
  expect(con.duri).toEqual(senza.duri)
})
