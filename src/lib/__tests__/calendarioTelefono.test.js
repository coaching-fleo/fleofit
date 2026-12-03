import { describe, it, expect } from 'vitest'
import { eventiVoluti, diffEventi, inizioGiornoMs } from '../calendarioTelefono'

const riga = (id, giorno, title, category) => ({
  id, completed_date: giorno, workouts: { title, sections: category ? { category } : {} },
})

describe('eventiVoluti', () => {
  it('tiene oggi e il futuro, scarta il passato e le righe senza workout', () => {
    const r = eventiVoluti([
      riga(1, '2026-12-02', 'Ieri', 'Hyrox'),
      riga(2, '2026-12-03', 'Oggi', 'Hyrox'),
      riga(3, '2026-12-10', 'Dopo', 'Running'),
      { id: 4, completed_date: '2026-12-05', workouts: null },
    ], '2026-12-03')
    expect(r.map(e => e.chiave)).toEqual(['2', '3'])
  })

  it('titolo «PUSHFIT - nome», senza codice e senza emoji (richiesta del committente)', () => {
    const [e] = eventiVoluti([riga(7, '2026-12-03', 'Engine · EM 24′ @8', 'Hyrox')], '2026-12-03')
    expect(e).toEqual({ chiave: '7', giorno: '2026-12-03', titolo: 'PUSHFIT - Engine', firma: '2026-12-03|PUSHFIT - Engine' })
  })

  it('stesso formato per gare e categorie sconosciute', () => {
    const r = eventiVoluti([riga(1, '2026-12-04', 'HYROX Milano', 'Event'), riga(2, '2026-12-04', 'Boh', null)], '2026-12-03')
    expect(r.map(e => e.titolo)).toEqual(['PUSHFIT - HYROX Milano', 'PUSHFIT - Boh'])
  })
})

describe('diffEventi', () => {
  const v = (chiave, giorno, titolo) => ({ chiave, giorno, titolo, firma: `${giorno}|${titolo}` })

  it('crea i nuovi, aggiorna i cambiati, cancella gli spariti, lascia gli uguali', () => {
    const voluti = [v('1', '2026-12-03', 'A'), v('2', '2026-12-05', 'B nuovo'), v('3', '2026-12-06', 'C')]
    const salvati = {
      1: { eventoId: 'e1', firma: '2026-12-03|A' },
      2: { eventoId: 'e2', firma: '2026-12-04|B' },
      9: { eventoId: 'e9', firma: '2026-12-04|Z' },
    }
    const d = diffEventi(voluti, salvati)
    expect(d.crea.map(e => e.chiave)).toEqual(['3'])
    expect(d.aggiorna).toEqual([{ ...voluti[1], eventoId: 'e2' }])
    expect(d.cancella).toEqual(['e9'])
  })

  it('senza nulla di salvato crea tutto', () => {
    const d = diffEventi([v('1', '2026-12-03', 'A')], undefined)
    expect(d).toEqual({ crea: [v('1', '2026-12-03', 'A')], aggiorna: [], cancella: [] })
  })
})

describe('inizioGiornoMs', () => {
  it('è la mezzanotte locale del giorno', () => {
    expect(inizioGiornoMs('2026-12-03')).toBe(new Date(2026, 11, 3).getTime())
  })
})
