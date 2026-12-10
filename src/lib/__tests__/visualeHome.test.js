import { describe, it, expect } from 'vitest'
import { scegliVisuale, chiaveVisuale, chiaveCentri } from '../visualeHome'

// Quale Home apre chi lavora in un centro (spec 2026-12-09-home-centro-design.md).
const fit = { id: 'c1', nome: 'FitCross', ruolo: 'titolare' }
const box = { id: 'c2', nome: 'Box Nord', ruolo: 'coach' }

describe('scegliVisuale', () => {
  it('senza centri (o non ancora letti) è la Home coach di sempre', () => {
    expect(scegliVisuale({ visuale: 'centro', centroId: 'c1' }, null)).toEqual({ visuale: 'coach', centro: null })
    expect(scegliVisuale({ visuale: 'centro', centroId: 'c1' }, [])).toEqual({ visuale: 'coach', centro: null })
  })

  it('la prima volta apre il centro, il primo della lista', () => {
    expect(scegliVisuale(null, [fit, box])).toEqual({ visuale: 'centro', centro: fit })
  })

  it('ricorda la visuale e il centro scelti', () => {
    expect(scegliVisuale({ visuale: 'coach', centroId: 'c2' }, [fit, box])).toEqual({ visuale: 'coach', centro: box })
    expect(scegliVisuale({ visuale: 'centro', centroId: 'c2' }, [fit, box])).toEqual({ visuale: 'centro', centro: box })
  })

  it('un centro che non c\'è più lascia il posto al primo', () => {
    expect(scegliVisuale({ visuale: 'centro', centroId: 'sparito' }, [fit, box])).toEqual({ visuale: 'centro', centro: fit })
  })

  it('una visuale salvata non valida vale come la prima volta', () => {
    expect(scegliVisuale({ visuale: 'boh', centroId: 'c1' }, [fit])).toEqual({ visuale: 'centro', centro: fit })
  })
})

describe('chiavi', () => {
  it('portano il prefisso pushfit_ e l\'utente', () => {
    expect(chiaveVisuale('u1')).toBe('pushfit_visuale_u1')
    expect(chiaveCentri('u1')).toBe('pushfit_miei_centri_u1')
  })
})
