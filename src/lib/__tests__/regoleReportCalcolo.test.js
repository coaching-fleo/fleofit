import { describe, it, expect } from 'vitest'
import { verdettoAtleta } from '../reportSettimanale'
import { correzioneVolume, movimentiTrascurati } from '../reportAtleta'
import { REGOLE_PREDEFINITE } from '../regoleReport'

const R = (x) => ({ ...REGOLE_PREDEFINITE, spente: [], ...x })
const misure = (x) => ({
  fermo: null, acwr: null, percentuale: 100, scartoRpe: null, sessioniScarto: 3,
  assegnati: 3, completati: 3, daVenire: 0, ...x,
})

describe('le soglie del coach', () => {
  it('un coach che alza la soglia di sovraccarico non vede più «scarica»', () => {
    const m = misure({ acwr: 1.7 })
    expect(verdettoAtleta(m).verdetto).toBe('scarica')
    expect(verdettoAtleta(m, R({ acwrAlto: 2 })).verdetto).toBe('linea')
    expect(correzioneVolume(1.7, R({ acwrAlto: 2 }))).toBe(0)
  })

  it('spegnere piuLeggero toglie lo scarica da RPE, non quello da carico', () => {
    const daRpe = misure({ scartoRpe: 2 })
    expect(verdettoAtleta(daRpe).verdetto).toBe('scarica')
    expect(verdettoAtleta(daRpe, R({ spente: ['piuLeggero'] })).verdetto).not.toBe('scarica')
    const daCarico = misure({ acwr: 1.7 })
    expect(verdettoAtleta(daCarico, R({ spente: ['piuLeggero'] })).verdetto).toBe('scarica')
  })

  it('spegnere meno e carica toglie i loro verdetti', () => {
    expect(verdettoAtleta(misure({ percentuale: 33, completati: 1 }), R({ spente: ['meno'] })).verdetto).toBe('linea')
    expect(verdettoAtleta(misure({ acwr: 0.5 }), R({ spente: ['carica'] })).verdetto).toBe('linea')
  })




  it('la soglia dei giorni trascurati del coach', () => {
    const movimenti = [{ nome: 'Sled Push', giorniDa: 15 }]
    expect(movimentiTrascurati(movimenti)).toHaveLength(0)
    expect(movimentiTrascurati(movimenti, 14)).toHaveLength(1)
  })

  it('lo scarto RPE del coach', () => {
    const m = misure({ scartoRpe: 1 })
    expect(verdettoAtleta(m).verdetto).toBe('linea')
    expect(verdettoAtleta(m, R({ scartoRpe: 1 })).verdetto).toBe('scarica')
  })
})
