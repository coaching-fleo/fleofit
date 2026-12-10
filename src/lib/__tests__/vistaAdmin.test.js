import { describe, it, expect } from 'vitest'
import { haVisteAdmin, vistaAttiva, centroDaAprire, NOME_CENTRO_DEMO, EMAIL_VISTE } from '../vistaAdmin'
import { NOME_APP } from '../marchio'

// La riga «Vista» di Impostazioni (docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md).
// Si rompe in silenzio: la voce sbagliata accesa, o il centro sbagliato aperto
// (quello vuoto invece del demo riempito dallo script).

describe('haVisteAdmin', () => {
  it('solo admin@pushfit.it, comunque sia scritta', () => {
    expect(EMAIL_VISTE).toBe('admin@pushfit.it')
    expect(haVisteAdmin(' Admin@PushFit.it ')).toBe(true)
    expect(haVisteAdmin('federico_leo@hotmail.it')).toBe(false)
    expect(haVisteAdmin(null)).toBe(false)
  })
})

describe('NOME_CENTRO_DEMO', () => {
  it('passa da NOME_APP', () => {
    expect(NOME_CENTRO_DEMO).toBe(`${NOME_APP} Demo Box`)
  })
})

describe('vistaAttiva', () => {
  const c = { id: 'c1', nome: NOME_CENTRO_DEMO, ruolo: 'titolare' }
  it('l\'anteprima atleta vince su tutto', () => {
    expect(vistaAttiva({ anteprima: true, salvata: { visuale: 'centro', centroId: 'c1' }, centri: [c] })).toBe('atleta')
  })
  it('centro se la Home apre il centro', () => {
    expect(vistaAttiva({ anteprima: false, salvata: { visuale: 'centro', centroId: 'c1' }, centri: [c] })).toBe('centro')
    // la prima volta (niente salvato) la Home apre il centro: scegliVisuale
    expect(vistaAttiva({ anteprima: false, salvata: null, centri: [c] })).toBe('centro')
  })
  it('coach se ha scelto coach o non ha centri', () => {
    expect(vistaAttiva({ anteprima: false, salvata: { visuale: 'coach', centroId: 'c1' }, centri: [c] })).toBe('coach')
    expect(vistaAttiva({ anteprima: false, salvata: { visuale: 'centro', centroId: 'c1' }, centri: [] })).toBe('coach')
    expect(vistaAttiva({ anteprima: false, salvata: null, centri: null })).toBe('coach')
  })
})

describe('centroDaAprire', () => {
  it('fra quelli di cui è titolare preferisce il centro demo', () => {
    const centri = [
      { id: 'x', nome: 'Altro', ruolo: 'titolare' },
      { id: 'y', nome: 'Box di Federico', ruolo: 'coach' },
      { id: 'd', nome: NOME_CENTRO_DEMO, ruolo: 'titolare' },
    ]
    expect(centroDaAprire(centri).id).toBe('d')
  })
  it('senza il demo prende il primo di cui è titolare', () => {
    expect(centroDaAprire([{ id: 'y', nome: 'B', ruolo: 'coach' }, { id: 'x', nome: 'A', ruolo: 'titolare' }]).id).toBe('x')
  })
  it('solo da coach, o nessuno: null (allora si crea)', () => {
    expect(centroDaAprire([{ id: 'y', nome: NOME_CENTRO_DEMO, ruolo: 'coach' }])).toBeNull()
    expect(centroDaAprire(null)).toBeNull()
  })
})
