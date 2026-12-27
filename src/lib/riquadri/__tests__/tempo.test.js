import { describe, expect, it } from 'vitest'
import { tempoEChilometri, seduteDi } from '../tempo'

const settimane = [{ da: '2026-12-21', a: '2026-12-27' }]
const passi = [{ da: '2026-12-21', a: '2026-12-27' }]
const punti = (p, f) => p.map(x => ({ valore: f(x) }))
const seduta = (id, minuti) => ({ id, stato: 'completato', data: '2026-12-22', titolo: 'X', categoria: 'Hyrox', minuti })
const calcola = (sedute, attivita = [], guasto = false) => tempoEChilometri({ sedute, attivita, settimane, passi, oggiIso: '2026-12-26', guasto, punti })

describe('tempoEChilometri', () => {
  it('senza orologio il tempo è stimato e i chilometri non si inventano', () => {
    const [tempo, km] = calcola([seduta('a', 90)])
    expect(tempo).toMatchObject({ valore: '1 h 30 min', frase: 'Stimato dai workout' })
    expect(km.valore).toBeNull()
  })
  it('il tempo dell’orologio vince sulla stima', () => {
    const [tempo] = calcola([seduta('a', 90)], [{ garmin_id: 'g', athlete_workout_id: 'a', giorno: '2026-12-22', tipo: 'HYROX', durata_s: 3600 }])
    expect(tempo).toMatchObject({ valore: '1 h', frase: 'Tutto dall’orologio' })
  })
  it('elenca le attività coi loro numeri, anche quelle fuori programma', () => {
    const [tempo] = calcola([seduta('a', 90)], [
      { garmin_id: 'g', athlete_workout_id: 'a', giorno: '2026-12-22', tipo: 'HYROX', durata_s: 3600, dati: { fc_media: 150, calorie: 600 } },
      { garmin_id: 'h', giorno: '2026-12-24', tipo: 'RUNNING', durata_s: 1800, distanza_m: 5000 },
    ])
    expect(tempo.attivita.map(a => [a.id, a.nota])).toEqual([[null, 'Fuori programma'], ['a', null]])
    expect(tempo.attivita[1].numeri).toMatch(/FC media 150 bpm.*Calorie 600 kcal/)
    expect(tempo.fonte).toMatch(/Garmin/)
  })
  it('oltre le dieci ore scrive solo le ore', () => {
    expect(calcola([seduta('a', 700)])[0]).toMatchObject({ valore: '12', unita: 'ore' })
  })
  it('nessuna seduta chiusa: nessun valore', () => {
    expect(calcola([])[0].valore).toBeNull()
  })
})

describe('seduteDi', () => {
  it('una seduta saltata in pausa non compare come saltata', () => {
    const r = (id, status) => ({ id, status, completed_date: '2026-12-22', workouts: { id: `w${id}`, title: 'X', sections: {} } })
    const s = seduteDi({ righe: [r('a', 'pending'), r('b', 'pending')], settimane, contate: [r('a')], oggiIso: '2026-12-26' })
    expect(s.map(x => x.id)).toEqual(['a'])
  })
})
