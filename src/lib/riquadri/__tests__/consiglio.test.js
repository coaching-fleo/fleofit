import { describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import { consiglioDi, garaProssima } from '../consiglio'
import { settimaneDelPeriodo, periodoPrecedente } from '../../analisi'
import { REGOLE_PREDEFINITE } from '../../regoleReport'

const OGGI = new Date('2026-12-23T12:00:00') // mercoledì
const STAZIONI = ['SkiErg', 'Sled Push', 'Sled Pull', 'Burpees Broad Jumps', 'Rowing', 'Farmers Carry', 'Sandbag Lunges', 'Wall Balls']
const riga = (giorni, { stato = 'completed', rpe = 6, stazioni = STAZIONI, minuti = 16, sections } = {}) => {
  const data = format(addDays(OGGI, giorni), 'yyyy-MM-dd')
  return {
    id: `r${data}`, athlete_id: 'a', completed_date: data, status: stato, notes: stato === 'completed' && rpe ? `[RPE: ${rpe}/10]` : '',
    workouts: { id: `w${data}`, title: 'Seduta', sections: sections || {
      category: 'Hyrox', intensity: '6',
      blocks: [{ id: 1, type: 'EMOM', params: { interval: '1:00', rounds: String(minuti) }, exercises: stazioni.map((name, i) => ({ id: i, name, reps: '10', intensity: '6' })) }],
    } },
  }
}
const base = { atleta: { id: 'a', name: 'Ada', notes: '' }, settimane: settimaneDelPeriodo(8, OGGI), precedenti: periodoPrecedente(8, OGGI), comeStai: [], giornate: [], oggi: OGGI }
// Lunedì e mercoledì delle dodici settimane finite; ULTIMA è quella appena finita.
const regolari = Array.from({ length: 12 }, (_, i) => [-(9 + i * 7), -(7 + i * 7)]).flat()
const con = (righe, regole = {}) => consiglioDi({ ...base, righe, regole: { ...REGOLE_PREDEFINITE, ...regole } })
const tutte = (cambia = {}) => regolari.map(g => riga(g, cambia))
const ultima = (cambia) => regolari.map(g => riga(g, g >= -9 ? cambia : {}))

describe('consiglioDi: ogni regola del coach accende e spegne la sua indicazione', () => {
  it('con tutto regolare, o senza sedute, non propone niente', () => {
    expect(con(tutte())).toBeNull()
    expect(con([])).toBeNull()
  })
  it.each([
    ['scarica', ultima({ minuti: 60 }), /^Togli circa il \d+% di volume$/],
    ['piuLeggero', tutte({ rpe: 9 }), /^Abbassa un po’ l’intensità$/],
    ['piuDuro', tutte({ rpe: 3 }), /^Puoi alzare l’intensità$/],
    ['meno', regolari.map((g, i) => riga(g, { stato: i % 3 ? 'pending' : 'completed' })), /^Assegna meno sedute$/],
    ['trascurati', tutte({ stazioni: STAZIONI.filter(s => s !== 'Sled Pull') }), /^Rimetti Sled Pull$/],
    ['rpe', tutte({ rpe: null }), /^Chiedigli di segnare l’RPE$/],
    ['carica', ultima({ minuti: 4 }), /^Puoi aggiungere fino al 15% di volume$/],
  ])('%s', (regola, righe, titolo) => {
    expect(con(righe).titolo).toMatch(titolo)
    const spenta = con(righe, { spente: [regola] })
    expect(spenta?.titolo ?? '').not.toMatch(titolo)
    // Spenta: non si propone, ma non si dice nemmeno che va tutto bene.
    expect(spenta).not.toBeNull()
  })
  it('l’aumento massimo e le soglie sono quelli del coach', () => {
    expect(con(ultima({ minuti: 4 }), { aumentoMassimo: 10 }).titolo).toContain('10%')
    expect(con(ultima({ minuti: 28 }), { acwrAlto: 1.2 }).titolo).toMatch(/^Togli/)
    expect(con(ultima({ minuti: 28 }), { acwrAlto: 2.5 })).toBeNull()
  })
  it('un esercizio che faceva e non fa più si ricorda anche se non è una stazione', () => {
    const righe = regolari.map(g => riga(g, { stazioni: g < -30 ? [...STAZIONI, 'Thruster'] : STAZIONI }))
    expect(con(righe).titolo).toBe('Rimetti Thruster')
  })
  it('un esercizio provato una volta sola non si rincorre', () => {
    expect(con(regolari.map(g => riga(g, { stazioni: g === -35 ? [...STAZIONI, 'Thruster'] : STAZIONI })))).toBeNull()
  })
})

describe('garaProssima', () => {
  it('prende la prima gara futura e ignora quelle passate e gli allenamenti', () => {
    const ev = { category: 'Event', isEvent: true }
    const g = garaProssima([riga(-3, { stato: 'pending', sections: ev }), riga(5), riga(60, { stato: 'pending', sections: ev }), riga(30, { stato: 'pending', sections: ev })], OGGI)
    expect(g).toMatchObject({ giorni: 30, settimane: 4 })
    expect(garaProssima([], OGGI)).toBeNull()
  })
})
