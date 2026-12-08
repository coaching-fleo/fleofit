import { describe, it, expect } from 'vitest'
import { dataDelGiorno, vociDaRisposta, tuttoDallIA, occupatiPerData, limitiData } from '../preparaWorkout'
import { candidatiNome } from '../nomeCasuale'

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
    expect(r.voci[0].giornoDaIA).toBe(true)
  })

  it('senza titolo dell\'IA il nome nasce dal contenuto, come nel builder', () => {
    // 09/12/2026: prima restava vuoto, e `assegnaSettimana` salvava
    // «Allenamento libero · …» anche per un Hyrox, senza codice.
    const { voci } = vociDaRisposta({ workout: [running, { ...hyrox, titolo: '' }] }, oggi)
    for (const v of voci) {
      expect(v.nome).not.toBe('')
      expect(candidatiNome(v.sections)).toContain(v.nome)
    }
  })

  it('Custom senza titolo resta senza nome: il titolo lo dà la data', () => {
    const c = { data: '2026-12-11', categoria: 'Custom', titolo: '', frase: 'mobilità', contenuto: { testo: 'mobilità 20 min' }, aggiunte: [], giornoDaIA: false }
    expect(vociDaRisposta({ workout: [c] }, oggi).voci[0].nome).toBe('')
  })

  it('il contenuto dentro un oggetto con la chiave della categoria si accetta', () => {
    // Il prompt chiede un array, ma l'IA a volte lo avvolge: {"steps":[…]}.
    const w = { ...running, contenuto: { steps: running.contenuto } }
    const { voci, scartate } = vociDaRisposta({ workout: [w] }, oggi)
    expect(scartate).toEqual([])
    expect(voci[0].sections.steps).toHaveLength(1)
    const h = { ...hyrox, contenuto: { blocks: hyrox.contenuto } }
    expect(vociDaRisposta({ workout: [h] }, oggi).voci[0].sections.blocks).toHaveLength(1)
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

  it('«martedì e giovedì»: due voci, ognuna nel suo giorno, nessuna corretta', () => {
    const frase = 'martedì e giovedì corsa facile 40 minuti'
    const r = vociDaRisposta({ workout: [
      { ...running, frase, data: '2026-12-15', giornoDaIA: false },
      { ...running, frase, data: '2026-12-10', giornoDaIA: false },
    ] }, oggi)
    expect(r.voci.map(v => v.data)).toEqual(['2026-12-10', '2026-12-15'])
    expect(r.avvisi).toEqual([])
  })

  it('«martedì 22 dicembre»: la data dell\'IA è un martedì dopo il prossimo, si tiene', () => {
    const w = { ...running, frase: 'martedì 22 dicembre corsa di 5 km', data: '2026-12-22', giornoDaIA: false }
    const r = vociDaRisposta({ workout: [w] }, oggi)
    expect(r.voci[0].data).toBe('2026-12-22')
    expect(r.avvisi).toEqual([])
  })

  it('oggi è martedì e il coach dice «martedì»: oggi no, martedì prossimo (Review Focus 1)', () => {
    const w = { ...running, frase: 'martedì corsa di 5 km', data: '2026-12-08', giornoDaIA: false }
    const r = vociDaRisposta({ workout: [w] }, oggi)
    expect(r.voci[0].data).toBe('2026-12-15')
    expect(r.avvisi).toEqual(['Data corretta: martedì 15 dic'])
  })

  it('un giorno della settimana diverso da tutti quelli nominati: si corregge sul primo', () => {
    const w = { ...running, frase: 'martedì o giovedì corsa di 5 km', data: '2026-12-11', giornoDaIA: false }
    const r = vociDaRisposta({ workout: [w] }, oggi)
    expect(r.voci[0].data).toBe('2026-12-15')
    expect(r.avvisi).toEqual(['Data corretta: martedì 15 dic'])
  })
})

describe('tuttoDallIA', () => {
  it('solo giorno, categoria e parole vuote: il contenuto è tutto dell\'IA', () => {
    expect(tuttoDallIA('martedì un Hyrox')).toBe(true)
    expect(tuttoDallIA('venerdì palestra')).toBe(true)
    expect(tuttoDallIA('giovedì una corsa facile')).toBe(true)
    expect(tuttoDallIA('domani un allenamento leggero')).toBe(true)
  })
  it('anche una sola parola di contenuto viene dal coach', () => {
    expect(tuttoDallIA('martedì SkiErg e burpees')).toBe(false)
    expect(tuttoDallIA('giovedì Hyrox con wall ball')).toBe(false)
    expect(tuttoDallIA('sabato ripetute in salita')).toBe(false)
    expect(tuttoDallIA('domani corsa con allunghi')).toBe(false)
    expect(tuttoDallIA('lunedì gambe e glutei')).toBe(false)
    expect(tuttoDallIA('venerdì gambe in palestra')).toBe(false)
  })
  it('un numero viene dal coach', () => {
    expect(tuttoDallIA('giovedì 1000 m SkiErg')).toBe(false)
  })
  it('senza frase non si sa: niente marcatore', () => {
    expect(tuttoDallIA('')).toBe(false)
    expect(tuttoDallIA(undefined)).toBe(false)
  })
})

describe('occupatiPerData', () => {
  const riga = (data, sections) => ({ completed_date: data, workouts: { sections } })
  it('conta i workout per giorno, gare escluse', () => {
    expect(occupatiPerData([
      riga('2026-12-09', { category: 'Running' }),
      riga('2026-12-09', { category: 'Hyrox' }),
      riga('2026-12-10', { category: 'Event', isEvent: true }),
      riga('2026-12-11', { category: 'Gym' }),
      { completed_date: '2026-12-12' }, // senza workout
    ])).toEqual({ '2026-12-09': 2, '2026-12-11': 1 })
  })
  it('niente assegnazioni: oggetto vuoto', () => {
    expect(occupatiPerData()).toEqual({})
  })
})

describe('limitiData', () => {
  it('da oggi alla domenica della dodicesima settimana dopo questo lunedì', () => {
    // oggi = martedì 8/12/2026 → lunedì 7/12, + 12 settimane = lunedì 1/3/2027, domenica 7/3/2027
    expect(limitiData(oggi)).toEqual({ minimo: '2026-12-08', massimo: '2027-03-07' })
  })
})
