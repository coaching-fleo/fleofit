import { describe, it, expect } from 'vitest'
import { clientDemo } from '../supabaseDemo'
import { semi } from '../demoSemi'
import { rispostaPiuFinta } from '../demoPrepara'
import { vociDaRisposta, tuttoDallIA } from '../lib/preparaWorkout'
import { mancantiNelWorkout } from '../lib/controlloFrase'

// L'ambiente di prova risponde al modo `piu` di `ai-workout`: la risposta
// deve passare per `vociDaRisposta` come quella vera, a qualunque data.
describe('demo: ai-workout modo piu', () => {
  for (const oggi of [new Date(2026, 11, 8, 10), new Date(2027, 0, 1, 10), new Date(2027, 5, 15, 23)]) {
    it(`tre voci valide e un avviso, da ${oggi.toDateString()}`, () => {
      const r = vociDaRisposta(rispostaPiuFinta(oggi), oggi)
      expect(r.scartate).toEqual([])
      expect(r.voci.map(v => v.sections.category).sort()).toEqual(['Gym', 'Hyrox', 'Running'])
      expect(r.avvisi).toEqual(['Non ho capito: portalo al mare'])
      expect(r.voci.every(v => !v.giornoDaIA)).toBe(true)
    })
  }

  it('Hyrox con «Non ritrovo» 6 kg, Corsa con aggiunte, Gym tutto dall\'IA', () => {
    const oggi = new Date()
    const { voci } = vociDaRisposta(rispostaPiuFinta(oggi), oggi)
    const per = c => voci.find(v => v.sections.category === c)
    const h = per('Hyrox')
    expect(mancantiNelWorkout(h.frase, h.sections, h.coachNotes)).toEqual(['6 kg'])
    expect(per('Running').aggiunte.length).toBeGreaterThan(0)
    expect(tuttoDallIA(per('Gym').frase)).toBe(true)
    expect(tuttoDallIA(per('Hyrox').frase)).toBe(false)
  })

  it('nella demo l\'interruttore prepara_workout è acceso', () => {
    expect(semi().funzioni_app).toContainEqual(expect.objectContaining({ nome: 'prepara_workout', stato: 'tutti' }))
  })

  it('il client finto la dà solo al modo piu', async () => {
    const { data } = await clientDemo().functions.invoke('ai-workout', { body: { modo: 'piu', prompt: 'x', oggi: '2026-12-08' } })
    expect(data.modo).toBe('piu')
    expect(data.workout).toHaveLength(3)
    const altro = await clientDemo().functions.invoke('ai-workout', { body: { categoria: 'Corsa', prompt: 'x' } })
    expect(altro.data.modo).toBeUndefined()
  })
})
