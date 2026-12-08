import { describe, it, expect } from 'vitest'
import { dataDelGiorno, vociDaRisposta } from '../preparaWorkout'

// Martedì 8 dicembre 2026
const oggi = new Date(2026, 11, 8, 10, 0)

const hyrox = {
  data: '2026-12-10', categoria: 'Hyrox', titolo: ' Giovedì forte ', frase: 'giovedì 1000 m SkiErg',
  contenuto: [{ type: 'For Time', params: { timecap: '20:00' }, exercises: [{ name: 'SkiErg', meters: '1000m' }] }],
  aggiunte: ['Time cap 20:00'], giornoDaIA: false,
}
const running = {
  data: '2026-12-09', categoria: 'Running', titolo: '', frase: 'corsa di 5 km',
  contenuto: [{ type: 'run', duration: '5 km', pace: 'Z2' }], aggiunte: [], giornoDaIA: true,
}
const evento = { data: '2026-12-12', categoria: 'Event', titolo: '', frase: 'gara', contenuto: [], aggiunte: [], giornoDaIA: false }

describe('dataDelGiorno', () => {
  it('il giorno nominato è il prossimo, oggi escluso', () => {
    expect(dataDelGiorno('martedì', oggi)).toBe('2026-12-15')
    expect(dataDelGiorno('Lunedi', oggi)).toBe('2026-12-14')
    expect(dataDelGiorno('domenica', oggi)).toBe('2026-12-13')
  })
  it('oggi, domani, dopodomani', () => {
    expect(dataDelGiorno('oggi', oggi)).toBe('2026-12-08')
    expect(dataDelGiorno('domani', oggi)).toBe('2026-12-09')
    expect(dataDelGiorno('dopodomani', oggi)).toBe('2026-12-10')
  })
  it('un nome sconosciuto è null', () => {
    expect(dataDelGiorno('pippo', oggi)).toBeNull()
  })
})

describe('vociDaRisposta', () => {
  it('ordina per data e scarta le categorie non preparabili', () => {
    const r = vociDaRisposta({ workout: [hyrox, evento, running], nonCapito: [], troncati: 0 }, oggi)
    expect(r.voci.map(v => v.data)).toEqual(['2026-12-09', '2026-12-10'])
    expect(r.scartate).toEqual([{ frase: 'gara', motivo: 'Categoria non preparabile: Event' }])
    const h = r.voci[1]
    expect(h.nome).toBe('Giovedì forte')
    expect(h.sections).toEqual({ category: 'Hyrox', intensity: '5', blocks: expect.any(Array) })
    expect(h.aggiunte).toEqual(['Time cap 20:00'])
    expect(h.mancanti).toEqual([])
    expect(r.voci[0].giornoDaIA).toBe(true)
    expect(r.voci[0].nome).toBe('')
  })

  it('scarta data nel passato, oltre 12 settimane, non valida', () => {
    const r = vociDaRisposta({ workout: [
      { ...running, data: '2026-12-01' }, { ...running, data: '2027-06-01' }, { ...running, data: 'boh' },
    ] }, oggi)
    expect(r.voci).toEqual([])
    expect(r.scartate).toHaveLength(3)
    expect(r.scartate.every(s => s.motivo)).toBe(true)
  })

  it('contenuto vuoto: scartata', () => {
    const r = vociDaRisposta({ workout: [{ ...hyrox, contenuto: [] }] }, oggi)
    expect(r.scartate[0].motivo).toBe("L'IA non ha scritto il contenuto")
  })

  it('troncati e nonCapito diventano avvisi', () => {
    const r = vociDaRisposta({ workout: [running], nonCapito: ['il tizio'], troncati: 2 }, oggi)
    expect(r.avvisi).toContain('2 workout non preparati: massimo 7 per volta')
    expect(r.avvisi).toContain('Non ho capito: il tizio')
  })

  it('Custom finisce nelle note, autonomo', () => {
    const c = { data: '2026-12-11', categoria: 'Custom', titolo: '', frase: '4 giri di affondi', contenuto: { testo: '4 giri di affondi' }, aggiunte: [], giornoDaIA: false }
    const { voci } = vociDaRisposta({ workout: [c] }, oggi)
    expect(voci[0].sections).toEqual({ category: 'Custom', isAutonomous: true, intensity: '5' })
    expect(voci[0].coachNotes).toBe('4 giri di affondi')
  })

  it('il giorno nominato nella frase vince sulla data dell\'IA', () => {
    const w = { ...running, data: '2026-12-20', frase: 'martedì corsa di 5 km', giornoDaIA: true }
    const r = vociDaRisposta({ workout: [w] }, oggi)
    expect(r.voci[0].data).toBe('2026-12-15')
    expect(r.voci[0].giornoDaIA).toBe(false)
    expect(r.avvisi).toEqual(['Data corretta: martedì 15 dic'])
  })

  it('giorno nominato coerente con l\'IA: nessun avviso', () => {
    const w = { ...running, data: '2026-12-09', frase: 'domani corsa di 5 km' }
    const r = vociDaRisposta({ workout: [w] }, oggi)
    expect(r.avvisi).toEqual([])
  })

  it('segnala i numeri dettati e non scritti', () => {
    const w = { ...running, frase: 'corsa di 8 km' }
    expect(vociDaRisposta({ workout: [w] }, oggi).voci[0].mancanti).toEqual(['8 km'])
  })
})
