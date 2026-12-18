import { describe, it, expect } from 'vitest'
import { riepilogoRecap, vociRecap, finestraAttivita } from '../recapOrologio'
import { proposteDi } from '../reportAtleta'
import { REGOLE_PREDEFINITE } from '../regoleReport'

const corsa = (x) => ({ tipo: 'RUNNING', giorno: '2026-12-08', dati: {}, ...x })
const settimana = { da: '2026-12-07', a: '2026-12-13', fino: '2026-12-13' }

describe('recapOrologio', () => {
  it('il passo medio conta solo le corse con distanza E durata', () => {
    const voci = [
      { orologio: corsa({ distanza_m: 10000, durata_s: 3000 }) },
      { orologio: corsa({ distanza_m: 10000, durata_s: null }) },
    ]
    const r = riepilogoRecap(voci)
    expect(r.passoSec).toBe(300)
    expect(r.km).toBe(20)
  })

  it('senza tempo vero né stimato il totale non è uno zero', () => {
    const r = riepilogoRecap([{ previstoMin: null, orologio: null, rpe: 7 }])
    expect(r.minutiTotali).toBeNull()
  })

  it('un attività abbinata a una seduta fuori da questa lista non diventa «fuori programma»', () => {
    const voci = vociRecap([], [corsa({ garmin_id: 'g1', athlete_workout_id: 'aw-altra-settimana' })], settimana)
    expect(voci).toHaveLength(0)
  })
  // Revisione 16/12: programmato domenica, fatto il martedì dopo. Resta nella
  // settimana in cui era programmato (come aderenza e carico), con i dati
  // dell'orologio e il giorno in cui è stato fatto davvero.
  it('una seduta fatta in un altro giorno porta l\'orologio e dice quando', () => {
    const seduta = { id: 'aw1', stato: 'completato', data: settimana.a, giorno: 'dom', titolo: 'Lungo', categoria: 'Running', minuti: 60 }
    const fuori = new Date(new Date(settimana.a + 'T12:00:00').getTime() + 2 * 86400000).toISOString().slice(0, 10)
    const [voce] = vociRecap([seduta], [corsa({ garmin_id: 'g1', athlete_workout_id: 'aw1', giorno: fuori })], settimana)
    expect(voce.orologio?.garmin_id).toBe('g1')
    expect(voce.fattoIl).toBe(fuori)
  })

  it('fatta nel suo giorno: niente «fatto il»', () => {
    const seduta = { id: 'aw1', stato: 'completato', data: settimana.da, giorno: 'lun', titolo: 'Lungo', categoria: 'Running', minuti: 60 }
    const [voce] = vociRecap([seduta], [corsa({ garmin_id: 'g1', athlete_workout_id: 'aw1', giorno: settimana.da })], settimana)
    expect(voce.fattoIl).toBeNull()
  })
})

describe('finestraAttivita', () => {
  it('legge l\'orologio anche 14 giorni prima e dopo la settimana', () => {
    expect(finestraAttivita({ da: '2026-09-07', a: '2026-09-13' })).toEqual({ da: '2026-08-24', a: '2026-09-27' })
  })
})

describe('regole spente', () => {
  it('con «scarica» spenta una settimana a 1,7× non viene lodata', () => {
    const p = proposteDi({
      misure: { fermo: null, acwr: 1.7, percentuale: 100, scartoRpe: null, assegnati: 3, completati: 3 },
      carico: { punti: 900, sessioni: 3, senzaRpe: 0 },
      settimana: { etichetta: 'x' },
      regole: { ...REGOLE_PREDEFINITE, spente: ['scarica'] },
    })
    expect(p.voci).toHaveLength(1)
    expect(p.voci[0].motivo).not.toMatch(/funziona/)
    expect(p.voci[0].tono).not.toBe('buono')
  })
})

describe('tutti i dati di un allenamento', () => {
  it('ci sono anche la cadenza e i numeri che mancano non compaiono', async () => {
    const { righeRecap } = await import('../recapOrologio')
    const r = righeRecap(corsa({ durata_s: 3000, distanza_m: 10000, dati: { fc_media: 150, fc_max: 172, cadenza_media: 174, velocita_media_ms: 10000 / 3000 } }))
    expect(r.map(x => x.etichetta)).toEqual(['Durata', 'Distanza', 'Passo', 'FC media', 'FC max', 'Cadenza'])
    expect(r.find(x => x.etichetta === 'Cadenza').valore).toBe('174 spm')
  })
  it('in bici la cadenza è in giri al minuto', async () => {
    const { righeRecap } = await import('../recapOrologio')
    const r = righeRecap({ tipo: 'CYCLING', durata_s: 1800, dati: { cadenza_media: 88 } })
    expect(r.find(x => x.etichetta === 'Cadenza').valore).toBe('88 rpm')
  })
  it('senza orologio nessuna riga', async () => {
    const { righeRecap } = await import('../recapOrologio')
    expect(righeRecap(null)).toEqual([])
  })
})
