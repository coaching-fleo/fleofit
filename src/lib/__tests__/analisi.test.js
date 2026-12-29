import { describe, it, expect } from 'vitest'
import {
  settimaneDelPeriodo, filtraRighe, numeriPeriodo, mappaAderenza,
} from '../analisi'

// Perché questi test esistono
// ────────────────────────────
// I report mettono accanto otto settimane di numeri: un errore qui non
// si vede, perché un grafico sbagliato è plausibile quanto uno giusto. I casi
// presi sono quelli in cui la pagina resterebbe PLAUSIBILE E SBAGLIATA:
//  · l'atleta arrivato a metà periodo, che senza lo stato `prima` avrebbe
//    quattro settimane allo 0%;
//  · la pausa, che senza esclusione abbassa l'aderenza di tutta la squadra.

// Mercoledì 14 ottobre 2026: la settimana in corso va da lun 12 a dom 18.
const OGGI = new Date('2026-10-14T10:00:00')

const atleta = (id, extra = {}) => ({ id, name: id, surname: 'Rossi', notes: '', photo_url: null, ...extra })

let seme = 0
const ass = (athlete_id, completed_date, { status = 'pending', rpe = null, minuti = 60, categoria = 'Hyrox', gradimento } = {}) => ({
  id: `aw-${++seme}`,
  athlete_id,
  completed_date,
  status,
  notes: [rpe != null ? `[RPE: ${rpe}/10]` : null, gradimento ? `[GRADIMENTO: ${gradimento}]` : null]
    .filter(Boolean).join('\n') || null,
  voice_note_url: null,
  workouts: {
    id: `w-${seme}`,
    title: 'Allenamento',
    sections: categoria === 'Running'
      ? { category: 'Running', steps: [{ type: 'run', duration: `${minuti} min` }] }
      : categoria === 'Custom'
        ? { category: 'Custom', isAutonomous: true }
        : { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: `${minuti} min` } }] },
  },
})
const fatto = (id, data, extra = {}) => ass(id, data, { status: 'completed', ...extra })

describe('settimaneDelPeriodo', () => {
  it('conta le settimane da lunedì, e l\'ultima è quella in corso', () => {
    const s = settimaneDelPeriodo(8, OGGI)
    expect(s).toHaveLength(8)
    expect(s[0].chiave).toBe('2026-08-24')
    expect(s[7].chiave).toBe('2026-10-12')
    expect(s[7].fino).toBe('2026-10-14')
  })
})

describe('filtraRighe', () => {
  it('filtra per atleta e per categoria', () => {
    const righe = [fatto('a1', '2026-10-05'), fatto('a2', '2026-10-05', { categoria: 'Running' })]
    expect(filtraRighe(righe, { atletaId: 'a1' }).map(r => r.athlete_id)).toEqual(['a1'])
    expect(filtraRighe(righe, { categoria: 'Running' }).map(r => r.athlete_id)).toEqual(['a2'])
    expect(filtraRighe(righe, {})).toHaveLength(2)
  })
})

describe('numeriPeriodo', () => {
  it('aderenza sulle assegnate già passate, sedute completate', () => {
    const righe = [
      fatto('a1', '2026-10-05', { rpe: 6 }),
      fatto('a1', '2026-10-06', { rpe: 8 }),
      ass('a1', '2026-10-07'),
      ass('a1', '2026-10-16'), // futura: non conta
    ]
    const n = numeriPeriodo([atleta('a1')], righe, settimaneDelPeriodo(8, OGGI))
    expect(n.sedute).toBe(2)
    expect(n.aderenza).toBe(67)
    expect(n.ore).toBe(2)
    expect(n.rpeMedio).toBe(7)
    expect(n.attivi).toBe(1)
  })

  it('senza assegnate non inventa un\'aderenza', () => {
    const n = numeriPeriodo([atleta('a1')], [], settimaneDelPeriodo(8, OGGI))
    expect(n.aderenza).toBeNull()
    expect(n.ore).toBeNull()
    expect(n.rpeMedio).toBeNull()
    expect(n.sedute).toBe(0)
  })
})

describe('mappaAderenza', () => {
  it('le settimane prima della prima assegnazione sono «prima», non 0%', () => {
    const righe = [fatto('a1', '2026-09-21'), ass('a1', '2026-09-22')]
    const [riga] = mappaAderenza([atleta('a1')], righe, settimaneDelPeriodo(8, OGGI))
    expect(riga.celle.slice(0, 4).every(c => c.stato === 'prima' && c.valore === null)).toBe(true)
    expect(riga.celle[4]).toMatchObject({ chiave: '2026-09-21', valore: 50, stato: 'ok' })
    expect(riga.celle[5]).toMatchObject({ valore: null, stato: 'vuota' })
  })

  it('le settimane di pausa sono «pausa»', () => {
    const a = atleta('a2', { notes: '[PAUSA: 2026-10-01]\n' })
    const [riga] = mappaAderenza([a], [ass('a2', '2026-08-25')], settimaneDelPeriodo(8, OGGI))
    expect(riga.celle.slice(5).map(c => c.stato)).toEqual(['pausa', 'pausa', 'pausa'])
    expect(riga.celle[0].stato).toBe('ok')
  })
})

describe('correzioni della revisione finale', () => {
  it('filtraRighe tiene solo le righe degli atleti seguiti (né coach né cancellati)', () => {
    const righe = [fatto('a1', '2026-10-05'), fatto('coach', '2026-10-05'), fatto('cancellato', '2026-10-06')]
    expect(filtraRighe(righe, { atleti: [atleta('a1')] }).map(r => r.athlete_id)).toEqual(['a1'])
  })
})
