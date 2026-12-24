import { describe, it, expect } from 'vitest'
import { formLibero, statoLibero, notaDaSalvare, salvaLibero } from '../allenamentoLibero'

const OGGI = '2026-12-23'

// Un finto client che, come le regole del database vero, può rifiutare la
// modifica di `workouts` SENZA errore: nessuna riga toccata.
const client = ({ righeModificate = [{ id: 'w1' }] } = {}) => {
  const scritte = []
  return {
    scritte,
    from: (tabella) => {
      let azione = null
      const q = {
        select: () => q, eq: () => q,
        insert: (dati) => { azione = 'insert'; scritte.push({ tabella, azione, dati }); return q },
        update: (dati) => { azione = 'update'; scritte.push({ tabella, azione, dati }); return q },
        single: () => Promise.resolve({ data: { id: 'w-nuovo' }, error: null }),
        then: (ok, ko) => Promise.resolve({
          data: azione === 'update' && tabella === 'workouts' ? righeModificate : [], error: null,
        }).then(ok, ko),
      }
      return q
    },
  }
}
const scritta = (c, tabella) => c.scritte.find(s => s.tabella === tabella)?.dati

const programmato = (altro = {}) => formLibero({ modifica: {
  workout: { id: 'w1', title: 'Corsa facile', sections: { category: 'Custom', isAutonomous: true } },
  awId: 'aw1', data: OGGI, note: '', ...altro,
} })

describe('statoLibero', () => {
  it('nuovo: nel futuro è da fare, oggi o prima è fatto', () => {
    expect(statoLibero('2026-12-24', { oggi: OGGI })).toBe('pending')
    expect(statoLibero(OGGI, { oggi: OGGI })).toBe('completed')
    expect(statoLibero('2026-12-20', { oggi: OGGI })).toBe('completed')
  })
  it('modificato senza cambiare giorno: lo stato non si tocca', () => {
    expect(statoLibero(OGGI, { oggi: OGGI, prima: OGGI })).toBeUndefined()
    expect(statoLibero('2026-12-24', { oggi: OGGI, prima: OGGI })).toBe('pending')
  })
})

describe('notaDaSalvare', () => {
  it('chi corregge la nota non perde RPE e gradimento', () => {
    const prima = '[RPE: 7/10]\nGambe pesanti'
    expect(notaDaSalvare('Gambe leggere', prima)).toBe('[RPE: 7/10]\nGambe leggere')
  })
  it('senza RPE non se ne inventa uno', () => {
    expect(notaDaSalvare('Ciao', '')).toBe('Ciao')
  })
})

describe('formLibero', () => {
  it('la nota si mostra senza i marcatori', () => {
    expect(programmato({ note: '[RPE: 7/10]\nGambe pesanti' }).notes).toBe('Gambe pesanti')
  })
})

describe('salvaLibero', () => {
  it('programmato per domani con la durata: resta da fare, con i minuti segnati', async () => {
    const c = client()
    const form = { ...formLibero({ date: '2026-12-24', disciplina: 'Running' }), durataMin: 70 }
    const r = await salvaLibero(c, form, { atletaId: 'a1', oggi: OGGI })
    expect(scritta(c, 'workouts').sections).toEqual({ category: 'Custom', isAutonomous: true, durataMin: 70 })
    expect(scritta(c, 'workouts').title).toMatch(/^Corsa · /)
    expect(scritta(c, 'athlete_workouts')).toMatchObject({ athlete_id: 'a1', workout_id: 'w-nuovo', completed_date: '2026-12-24', status: 'pending' })
    expect(r).toMatchObject({ workoutId: 'w-nuovo', programmato: true, nonCambiati: false })
  })

  it('segnare la durata di un allenamento da fare oggi non lo segna come fatto', async () => {
    const c = client()
    const r = await salvaLibero(c, { ...programmato(), durataMin: 50 }, { atletaId: 'a1', oggi: OGGI })
    expect(scritta(c, 'workouts').sections.durataMin).toBe(50)
    expect(scritta(c, 'athlete_workouts')).not.toHaveProperty('status')
    expect(r.nonCambiati).toBe(false)
  })

  it('se il database non lascia cambiare il workout lo dice, invece di tacere', async () => {
    const c = client({ righeModificate: [] })
    const r = await salvaLibero(c, { ...programmato(), durataMin: 50 }, { atletaId: 'a1', oggi: OGGI })
    expect(r.nonCambiati).toBe(true)
    // Data e note si salvano lo stesso.
    expect(scritta(c, 'athlete_workouts')).toMatchObject({ completed_date: OGGI })
  })

  it('se titolo e durata erano già quelli, non c\'è niente da segnalare', async () => {
    const c = client({ righeModificate: [] })
    const r = await salvaLibero(c, { ...programmato(), notes: 'Piano' }, { atletaId: 'a1', oggi: OGGI })
    expect(r.nonCambiati).toBe(false)
  })

  it('la gara modificata dalla scheda non cambia mai stato da sola', async () => {
    const c = client()
    const gara = formLibero({ modifica: {
      workout: { id: 'w1', title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true, isAutonomous: true } },
      awId: 'aw1', data: '2026-12-30', note: '',
    } })
    await salvaLibero(c, { ...gara, date: OGGI }, { atletaId: 'a1', oggi: OGGI })
    expect(scritta(c, 'athlete_workouts')).not.toHaveProperty('status')
  })
})
