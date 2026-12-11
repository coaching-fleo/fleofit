import { describe, it, expect } from 'vitest'
import { vociIscritto, presenzeUltimoMese, perGiornoIscritto } from '../profiloIscritto'

// Il profilo dell'iscritto del box (11/12/2026): presenze e workout, lezione per lezione.

const OGGI = '2026-12-10'
const L = (id, data, extra = {}) => ({ id, data, ora: '18:30:00', classe_id: 'k1', annullata: false, workout: null, ...extra })

const lezioni = [
  L('l-07', '2026-12-07', { annullata: true }),
  L('l-08', '2026-12-08'),
  L('l-09', '2026-12-09', { workout: { id: 'w1', title: 'Fran' } }),
  L('l-12', '2026-12-12'),
  L('l-nov', '2026-11-09'),
  L('l-altro', '2026-12-09'),
]
const prenotate = new Set(['l-07', 'l-08', 'l-12'])
const righe = new Map([
  ['l-09', { status: 'completed', notes: '[RPE: 8/10] dura', workout_lezione: 'w1' }],
  ['l-nov', { status: 'completed', notes: '', workout_lezione: null }],
])
const workout = new Map([['w1', { id: 'w1', title: 'Fran' }]])

const voci = vociIscritto({ lezioni, prenotate, righe, workout, oggi: OGGI })
const di = (id) => voci.find(v => v.lezione.id === id)

describe('vociIscritto', () => {
  it('entra una lezione solo se prenotata o con la sua riga', () => {
    expect(voci.map(v => v.lezione.id).sort()).toEqual(['l-07', 'l-08', 'l-09', 'l-12', 'l-nov'])
  })
  it('fatto anche senza prenotazione, con fatica e note', () => {
    expect(di('l-09')).toMatchObject({ stato: 'fatto', rpe: 8, note: 'dura', workout: { id: 'w1', title: 'Fran' } })
  })
  it('prenotato e non segnato, futuro, annullata', () => {
    expect(di('l-08').stato).toBe('prenotato')
    expect(di('l-12').stato).toBe('futuro')
    expect(di('l-07').stato).toBe('annullata')
  })
  it('senza nota la fatica è null, mai uno zero', () => {
    expect(di('l-nov')).toMatchObject({ stato: 'fatto', rpe: null, note: '' })
  })
})

describe('presenzeUltimoMese', () => {
  it('conta i fatti degli ultimi 30 giorni, oggi compreso', () => {
    expect(presenzeUltimoMese(voci, OGGI)).toBe(1)
  })
})

describe('perGiornoIscritto', () => {
  it('raggruppa per giorno', () => {
    const g = perGiornoIscritto(voci)
    expect(g.get('2026-12-09').map(v => v.lezione.id)).toEqual(['l-09'])
    expect(g.has('2026-12-11')).toBe(false)
  })
})
