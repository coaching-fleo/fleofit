import { describe, it, expect } from 'vitest'
import { calcolaLato, dateSezione, settimaneSullaLinea } from '../corsa/analisi/lato'
import { periodoSquadra, righeSquadra } from '../../lib/corsaSquadra'

// Un lato del confronto (lui, il periodo prima, un altro atleta) si calcola in
// un posto solo: due calcoli diversi farebbero sembrare vero un confronto falso.

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const corsa = (giorno, { km = 10, passo = 300, fc = 150 } = {}) => ({
  id: `g-${giorno}`, fonte: 'garmin', giorno, tipo: 'RUNNING',
  durata_s: km * passo, distanza_m: km * 1000, fc_media: fc, fc_max: fc ? 175 : null,
  parziali: fc ? Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc })) : null,
  giri: null, programma: null, athlete_workout_id: null,
})
const corseFra = (da, a, ogni = 3, opzioni) => {
  const lista = []
  for (let g = da; g <= a; g = aggiungi(g, ogni)) lista.push(corsa(g, opzioni))
  return lista
}
const OGGI = new Date('2026-10-14T10:00:00')
const OTTO = { da: '2026-08-24', a: '2026-10-18' }

describe('dateSezione', () => {
  it('la fine è oggi, e i confronti partono da lì e non dalla domenica', () => {
    const d = dateSezione(OTTO, OGGI)
    expect(d).toMatchObject({ da: '2026-08-24', fine: '2026-10-14', giorni: 52, prima: { da: '2026-07-03', a: '2026-08-23' } })
    // Un anno prima della fine: i record dell'anno.
    expect(d.dal).toBe('2025-10-14')
  })

  it('un periodo lungo legge anche tutto il periodo prima e un periodo passato non guarda a oggi', () => {
    expect(dateSezione({ da: '2025-10-20', a: '2026-10-14' }, OGGI).dal).toBe('2024-10-25')
    expect(dateSezione({ da: '2026-03-02', a: '2026-04-26' }, OGGI)).toMatchObject({ fine: '2026-04-26', dal: '2025-04-26' })
  })
})

describe('calcolaLato', () => {
  const { da, fine } = dateSezione(OTTO, OGGI)
  const lato = (corse, extra) => calcolaLato({ corse, da, a: OTTO.a, fine, delCoach: null, assegnazioni: [], ...extra })

  it('la Forma è la stessa della lista di squadra, anche su un periodo passato', () => {
    const corse = [...corseFra('2025-12-01', '2026-04-20', 2), ...corseFra('2026-05-01', '2026-10-13', 2, { fc: 172 })]
    for (const p of [OTTO, { da: '2026-03-02', a: '2026-04-26' }]) {
      const date = dateSezione(p, OGGI)
      const mio = calcolaLato({ corse, da: p.da, a: p.a, fine: date.fine, delCoach: null, assegnazioni: [] })
      const squadra = periodoSquadra(p.da, p.a, OGGI)
      const { righe: [riga] } = righeSquadra([{ id: 'x', name: 'Ada' }],
        { x: { corse: corse.filter(c => c.giorno >= squadra.dal && c.giorno <= p.a), guasto: false } }, squadra)
      expect(riga.forma).not.toBeNull()
      expect(mio.forma.punti.at(-1).forma).toBeCloseTo(riga.forma, 9)
      expect(mio.forma.affidabile).toBe(riga.affidabile)
    }
  })

  it('una corsa di sei mesi prima non fa sembrare lungo uno storico corto', () => {
    // La sezione legge un anno, per i record; la lista solo 12 settimane, e dice «poco storico».
    const recenti = corseFra('2026-08-10', '2026-10-13')
    expect(lato(recenti).forma.affidabile).toBe(false)
    expect(lato([corsa('2026-03-01'), ...recenti]).forma.affidabile).toBe(false)
  })

  it('troppe corse senza frequenza cardiaca: niente Forma, e il motivo', () => {
    const { forma } = lato([...corseFra('2026-06-01', '2026-09-27'), ...corseFra('2026-09-28', '2026-10-14', 1, { fc: null })])
    expect(forma).toMatchObject({ punti: null, motivo: 'troppeSenzaFc', senzaFc: 17 })
  })

  it('le soglie del coach vincono sulla stima', () => {
    const corse = corseFra('2026-06-01', '2026-10-13')
    const suo = lato(corse, { delCoach: { fcMax: 200, fcSoglia: 185, passoSoglia_s: null } })
    expect(suo.soglie).toMatchObject({ fcMax: 200, fcSoglia: 185, fonte: { fcMax: 'coach', passoSoglia_s: 'stima' } })
    expect(suo.stimate.fcMax.valore).toBe(175)
    expect(suo.forma.punti.at(-1).fitness).toBeLessThan(lato(corse).forma.punti.at(-1).fitness)
  })

  it('senza corse nel periodo: vuoto, e nessun numero è zero', () => {
    const v = lato(corseFra('2026-06-01', '2026-08-01'))
    expect(v.vuoto).toBe(true)
    expect(v.numeri).toEqual({ km: null, ore: null, corse: 0, passoMedio_s: null })
  })

  it('le corse programmate si contano fino alla fine del lato, uguali per i due lati del confronto', () => {
    const riga = (completed_date, status, date) => ({ completed_date, status, workouts: { date, sections: { category: 'Running' } } })
    // La stessa corsa lunedì 12 (fatta) e venerdì 16; una di martedì spostata a sabato 17; una di giovedì fatta oggi.
    const righe = [
      riga('2026-10-12', 'completed', '2026-10-12'), riga('2026-10-16', 'pending', '2026-10-12'),
      riga('2026-10-17', 'pending', '2026-10-13'), riga('2026-10-14', 'completed', '2026-10-15'),
    ]
    const corse = corseFra('2026-06-01', '2026-10-13')
    expect(lato(corse, { assegnazioni: righe }).programmate).toEqual({ fatte: 2, assegnate: 2 })
    // L'altro lato si legge già tagliato a oggi: stesso conto.
    expect(lato(corse, { a: fine, assegnazioni: righe.filter(r => r.completed_date <= fine) }).programmate).toEqual({ fatte: 2, assegnate: 2 })
  })

  it('la prima settimana di un periodo libero comincia dal suo primo giorno, non dal lunedì', () => {
    // 2 settembre 2026 è un mercoledì.
    const s = lato(corseFra('2026-06-01', '2026-10-13'), { da: '2026-09-02' }).settimane
    expect(s[0]).toMatchObject({ inizio: '2026-08-31', primoGiorno: '2026-09-02' })
    expect(s[1]).toMatchObject({ inizio: '2026-09-07', primoGiorno: '2026-09-07' })
  })

  it('una settimana di corse senza distanza non ha «0 km»: i suoi km non si sanno', () => {
    const corse = [corsa('2026-08-25'), { ...corsa('2026-09-01'), distanza_m: null }]
    const s = lato(corse).settimane
    expect(s[0]).toMatchObject({ km: 10, corse: 1 })
    expect(s[1]).toMatchObject({ km: null, corse: 1 })
    expect(s[2]).toMatchObject({ km: 0, corse: 0 })
  })
})

describe('settimaneSullaLinea', () => {
  it('sposta le corse del confronto sui giorni del periodo, giorno per giorno', () => {
    // Il periodo prima comincia di venerdì 3 luglio: la sua prima settimana sono i giorni 1–7.
    const { da, fine, prima } = dateSezione(OTTO, OGGI)
    const corse = [corsa('2026-07-03', { km: 5 }), corsa('2026-07-09', { km: 7 }), corsa('2026-07-10', { km: 3 }), corsa('2026-08-23', { km: 9 })]
    const s = settimaneSullaLinea({ corse, da: prima.da, a: prima.a }, { da, a: OTTO.a, fine })
    expect(s.map(x => x.km)).toEqual([12, 3, 0, 0, 0, 0, 0, 9])
    expect(s[0].inizio).toBe('2026-08-24')
  })

  it('un anno bisestile non butta via l\'ultimo giorno', () => {
    // Dal 1 gennaio al 31 marzo: 91 giorni nel 2028, 90 nel 2029.
    const s = settimaneSullaLinea({ corse: [corsa('2028-03-31')], da: '2028-01-01', a: '2028-03-31' },
      { da: '2029-01-01', a: '2029-03-31', fine: '2029-03-31' })
    expect(s.reduce((t, x) => t + x.km, 0)).toBe(10)
  })
})
