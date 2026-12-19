import { describe, it, expect, beforeEach } from 'vitest'
import {
  ID_ESEMPIO, eEsempio, separaEsempio, atletaEsempio, assegnazioniEsempio, workoutEsempio,
  comeStaiEsempio, FATTE_ESEMPIO, memoriaEsempio, nascondiEsempio, aggiungiAssegnatiEsempio,
} from '../atletaEsempio'
import { sedutaEsempio } from '../atletaEsempio/contenuti'
import { rpeDichiarato, testoNota } from '../rpe'
import { gradimentoDi } from '../gradimento'

describe('atletaEsempio', () => {
  const oggi = new Date('2026-12-23T10:00:00') // mercoledì
  beforeEach(() => { localStorage.clear() })

  it('le date sono relative a oggi, quattro settimane fatte e una dopo', () => {
    const a = assegnazioniEsempio(oggi, 'u1')
    const date = a.map((x) => x.completed_date).sort()
    expect(date[0]).toBe('2026-11-23') // lunedì di 4 settimane fa
    expect(date.at(-1) >= '2026-12-28').toBe(true)
    const passate = a.filter((x) => x.completed_date < '2026-12-23')
    // tutte fatte, tranne la seduta saltata (pending, data passata, senza marcatori)
    expect(passate.filter((x) => x.status === 'pending')).toHaveLength(1)
    expect(a.filter((x) => x.completed_date > '2026-12-23').every((x) => x.status === 'pending')).toBe(true)
  })
  it('un altro giorno sposta tutto con lui', () => {
    const a = assegnazioniEsempio(new Date('2027-01-13T09:00:00'), 'u1')
    expect(a.map((x) => x.completed_date).sort()[0]).toBe('2026-12-14')
  })
  it('almeno una saltata, una con nota, una con gradimento, una gara', () => {
    const a = assegnazioniEsempio(oggi, 'u1')
    expect(a.some((x) => x.status === 'pending' && x.completed_date < '2026-12-23')).toBe(true)
    expect(a.some((x) => x.status === 'completed' && testoNota(x.notes))).toBe(true)
    expect(a.some((x) => x.status === 'completed' && gradimentoDi(x.notes))).toBe(true)
    expect(a.filter((x) => x.status === 'completed').every((x) => rpeDichiarato(x.notes) !== null)).toBe(true)
    expect(a.some((x) => x.workouts.sections.category === 'Event' && x.workouts.sections.isEvent)).toBe(true)
  })
  it('ogni nota scritta di Marco cade su una seduta che esiste ed è fatta, e parla della seduta giusta', () => {
    const a = assegnazioniEsempio(oggi, 'u1')
    Object.keys(FATTE_ESEMPIO).forEach((chiave) => {
      const [, s, k] = chiave.match(/^(-?\d+)-(\d+)$/).map(Number)
      expect(k).toBeGreaterThanOrEqual(0)
      expect(k).toBeLessThanOrEqual(3)
      const riga = a.find((x) => x.id === `esempio-a-${s + 4}-${k}`)
      expect(riga, chiave).toBeTruthy()
      expect(riga.status, chiave).toBe('completed')
      expect(rpeDichiarato(riga.notes), chiave).toBe(FATTE_ESEMPIO[chiave].rpe)
      if (/ripetut/i.test(FATTE_ESEMPIO[chiave].testo)) expect(riga.workouts.title).toMatch(/Ripetute/)
    })
    const stanco = a.find((x) => /terzo giro/.test(testoNota(x.notes)))
    expect(stanco.workouts.sections.steps.some((st) => st.type === 'repeat')).toBe(true)
    expect(a.filter((x) => gradimentoDi(x.notes) === 'si').length).toBeGreaterThanOrEqual(2)
  })
  it('nessun id è un uuid, e quelli dei workout sono di Marco', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/
    assegnazioniEsempio(oggi, 'u1').forEach((x) => {
      expect(uuid.test(x.id)).toBe(false)
      expect(uuid.test(x.workouts.id)).toBe(false)
      expect(eEsempio(x.workouts.id)).toBe(true)
      expect(x.athlete_id).toBe(ID_ESEMPIO)
    })
  })
  it('eEsempio e separaEsempio', () => {
    expect(eEsempio('esempio')).toBe(true)
    expect(eEsempio('esempio-w-1-0')).toBe(true)
    expect(eEsempio('0118e43f-8791-4fd6-8032-bee028334c99')).toBe(false)
    expect(separaEsempio(['a', 'esempio', 'b'])).toEqual({ veri: ['a', 'b'], esempio: true })
    expect(separaEsempio(['a'])).toEqual({ veri: ['a'], esempio: false })
  })
  it('gli assegnati in memoria compaiono e sono per utente', () => {
    aggiungiAssegnatiEsempio('u1', [{ titolo: 'Prova', sections: { category: 'Hyrox', blocks: [] }, data: '2026-12-29' }])
    expect(assegnazioniEsempio(oggi, 'u1').some((x) => x.workouts.title === 'Prova')).toBe(true)
    expect(assegnazioniEsempio(oggi, 'u2').some((x) => x.workouts.title === 'Prova')).toBe(false)
  })
  it('nascosto si ricorda, per utente', () => {
    expect(memoriaEsempio('u1')).toEqual({ nascosto: false, assegnati: [] })
    nascondiEsempio('u1', true)
    expect(memoriaEsempio('u1').nascosto).toBe(true)
    expect(memoriaEsempio('u2').nascosto).toBe(false)
  })
  it('atleta, workoutEsempio, comeStai, sedute', () => {
    expect(atletaEsempio(oggi)).toMatchObject({ id: 'esempio', name: 'Marco', esempio: true })
    const w = workoutEsempio('esempio-w-4-0', oggi, 'u1')
    expect(w.workout.id).toBe('esempio-w-4-0')
    expect(workoutEsempio('niente', oggi, 'u1')).toBeNull()
    expect(comeStaiEsempio(oggi)).toHaveLength(2)
    expect(sedutaEsempio('gym', 1).sections.gym.length).toBeGreaterThan(0)
    expect(sedutaEsempio('ripetute', 1).sections.steps.some((s) => s.type === 'repeat')).toBe(true)
  })
})

describe('la memoria di Marco senza un utente', () => {
  beforeEach(() => localStorage.clear())

  it('non scrive niente e legge vuoto, invece di finire in «…_undefined»', async () => {
    const { aggiungiAssegnatiEsempio, nascondiEsempio, memoriaEsempio } = await import('../atletaEsempio/memoria')
    aggiungiAssegnatiEsempio(undefined, [{ titolo: 'Prova', sections: {}, data: '2026-12-21' }])
    nascondiEsempio(undefined, true)
    expect(Object.keys(localStorage).filter((k) => k.startsWith('pushfit_atleta_esempio_'))).toEqual([])
    expect(memoriaEsempio(undefined)).toEqual({ nascosto: false, assegnati: [] })
  })
})
