import { describe, it, expect } from 'vitest'
import { corsaVersoGarmin } from '../../../supabase/functions/_shared/workoutGarmin.ts'
import { programmaDaGarmin, programmaPerGiri } from '../../../supabase/functions/_shared/programmaCorsa.ts'

// Il programma che l'orologio eseguirà, un passo per ogni giro: le ripetute espanse.

describe('programmaDaGarmin', () => {
  it('il riscaldamento in bici o pre-run porta il modo, e «Bike» non è la parola del passo (07/12/2026)', () => {
    const w = corsaVersoGarmin({ title: 'x', sections: { category: 'Running', steps: [
      { type: 'warmup', modo: 'bike', duration: '10 min', paceMin: 'Libero' },
      { type: 'warmup', modo: 'prerun', duration: '8 min', paceMin: '', notes: 'andature' },
      { type: 'run', duration: '5 min', paceMin: 'Camminata' } ] } })
    const [bici, prerun, corsa] = programmaDaGarmin(w)
    expect(bici).toMatchObject({ tipo: 'riscaldamento', modo: 'bike', obiettivo: 'libero', etichetta: 'Libero' })
    expect(prerun).toMatchObject({ tipo: 'riscaldamento', modo: 'prerun' })
    expect('modo' in corsa).toBe(false)
    expect(corsa.etichetta).toBe('Camminata')
  })
  it('warmup + 3×(400 m + 1′ rec) + cooldown → 8 passi', () => {
    const w = corsaVersoGarmin({ title: 'x', sections: { category: 'Running', steps: [
      { type: 'warmup', duration: '10 min', paceMin: 'Z2' },
      { type: 'repeat', rounds: '3', runDuration: '400m', runPaceMin: '4:00', runPaceMax: '4:10', recDuration: '1 min', recPaceMin: 'Libero' },
      { type: 'cooldown', duration: '5 min' } ] } })
    const p = programmaDaGarmin(w)
    expect(p.map(x => x.tipo)).toEqual(['riscaldamento','corsa','recupero','corsa','recupero','corsa','recupero','defaticamento'])
    expect(p[0]).toMatchObject({ obiettivo: 'zona', zona: 2 })
    expect(p[1]).toMatchObject({ obiettivo: 'passo', veloce_s: 240, lento_s: 250 })
    expect(p[2].obiettivo).toBe('libero')
  })
  it('un passo singolo a ritmo fisso è allargato di ±5 s e torna indietro', () => {
    const w = corsaVersoGarmin({ title: 'x', sections: { category: 'Running', steps: [
      { type: 'run', duration: '5 km', paceMin: '5:00' } ] } })
    expect(programmaDaGarmin(w)[0]).toMatchObject({ obiettivo: 'passo', lento_s: 305, veloce_s: 295 })
  })
  it('un passo senza obiettivo tiene la parola del coach («Camminata», «Da fermo»), non le note', () => {
    const w = corsaVersoGarmin({ title: 'x', sections: { category: 'Running', steps: [
      { type: 'repeat', rounds: '1', runDuration: '400m', runPaceMin: '4:00', recDuration: '2 min', recPaceMin: 'Camminata' },
      { type: 'recover', duration: '1 min', paceMin: 'Da fermo', notes: 'bevi' },
      { type: 'cooldown', duration: '5 min', notes: 'sciolto' } ] } })
    const p = programmaDaGarmin(w)
    expect(p[1]).toMatchObject({ obiettivo: 'libero', etichetta: 'Camminata' })
    expect(p[2]).toMatchObject({ obiettivo: 'libero', etichetta: 'Da fermo' })
    expect(p[3].etichetta).toBeUndefined()
  })
})

describe('programmaPerGiri', () => {
  it('8 passi e 9 giri → null', () => {
    expect(programmaPerGiri(Array(8).fill({}), 9)).toBeNull()
    expect(programmaPerGiri(Array(8).fill({}), 8)).toHaveLength(8)
  })
})
