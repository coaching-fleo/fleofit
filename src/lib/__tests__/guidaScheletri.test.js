import { describe, it, expect } from 'vitest'
import { CHIAVE_GUIDA, guidaVista, segnaGuidaVista, deveAprirsi, iscrittoComeCentro } from '../guidaScheletri'

// Perché questi test esistono
// ────────────────────────────
// La guida degli scheletri si apre DA SOLA una volta sola, e solo a chi serve:
// un coach (anche uno che c'è già, decisione 10) che non ha scheletri, con la
// funzione accesa, che non si è iscritto come centro. Aprirla a un atleta, a
// un centro o due volte sarebbe un fastidio a ogni avvio.

const memoria = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

describe('guidaScheletri · la chiave', () => {
  it('ha il prefisso pushfit_', () => {
    expect(CHIAVE_GUIDA).toBe('pushfit_scheletro_guida_')
  })

  it('non vista finché non si segna, e per uid', () => {
    const s = memoria()
    expect(guidaVista('u1', s)).toBe(false)
    segnaGuidaVista('u1', s)
    expect(guidaVista('u1', s)).toBe(true)
    expect(guidaVista('u2', s)).toBe(false)
  })

  it('senza uid conta come vista: non si apre niente', () => {
    expect(guidaVista(undefined, memoria())).toBe(true)
  })
})

describe('guidaScheletri · deveAprirsi', () => {
  const base = { ruolo: 'coach', accesa: true, iscrittoComeCentro: false, haScheletri: false, vista: false }

  it('un coach senza scheletri, mai vista, funzione accesa → sì', () => {
    expect(deveAprirsi(base)).toBe(true)
  })
  it('anche un admin', () => {
    expect(deveAprirsi({ ...base, ruolo: 'admin' })).toBe(true)
  })
  it('funzione spenta (o non ancora nota) → no', () => {
    expect(deveAprirsi({ ...base, accesa: false })).toBe(false)
    expect(deveAprirsi({ ...base, accesa: null })).toBe(false)
  })
  it('un atleta → no', () => {
    expect(deveAprirsi({ ...base, ruolo: 'athlete' })).toBe(false)
  })
  it('chi si è iscritto come centro → no', () => {
    expect(deveAprirsi({ ...base, iscrittoComeCentro: true })).toBe(false)
  })
  it('con uno scheletro → no', () => {
    expect(deveAprirsi({ ...base, haScheletri: true })).toBe(false)
  })
  it('già vista → no', () => {
    expect(deveAprirsi({ ...base, vista: true })).toBe(false)
  })
})

describe('guidaScheletri · iscrittoComeCentro', () => {
  it('la richiesta da centro rimasta sul dispositivo', () => {
    expect(iscrittoComeCentro({ richiesta: { tipo: 'centro', nomeCentro: 'Box' }, centri: [] })).toBe(true)
    expect(iscrittoComeCentro({ richiesta: { tipo: 'coach' }, centri: [] })).toBe(false)
  })
  it('titolare di un centro sì, coach di un centro no', () => {
    expect(iscrittoComeCentro({ richiesta: null, centri: [{ id: 'c1', ruolo: 'titolare' }] })).toBe(true)
    expect(iscrittoComeCentro({ richiesta: null, centri: [{ id: 'c1', ruolo: 'coach' }] })).toBe(false)
  })
  it('niente di niente → no', () => {
    expect(iscrittoComeCentro({ richiesta: null, centri: null })).toBe(false)
  })
})
