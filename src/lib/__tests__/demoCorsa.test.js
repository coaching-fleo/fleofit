import { describe, it, expect } from 'vitest'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { generaDemoCorsa } from './demoCorsa.genera'
import salvato from '../../demoCorsa.json'

// I dettagli delle due corse di Sara nell'ambiente di prova stanno in un JSON
// statico (src/demoCorsa.json) perché la demo NON importa da supabase/functions:
// porterebbe codice del server nel bundle. Il JSON però non è scritto a mano:
// lo produce `compattaCorsa` su campioni INVENTATI (demoCorsa.genera.js), e
// questo test lo rigenera e lo confronta. Se cambia `compattaCorsa`, o il
// workout «Ripetute 6×800» della demo, il test fallisce finché non si rigenera:
//   RIGENERA_DEMO_CORSA=1 npx vitest run src/lib/__tests__/demoCorsa.test.js
const FILE = resolve(process.cwd(), 'src/demoCorsa.json') // vitest gira dalla radice del progetto

describe('i dettagli della corsa nella demo', () => {
  it('sono esattamente quelli che produce compattaCorsa', async () => {
    const atteso = await generaDemoCorsa()
    if (process.env.RIGENERA_DEMO_CORSA) writeFileSync(FILE, JSON.stringify(atteso, null, 1) + '\n')
    expect(salvato).toEqual(atteso)
  })

  it('la corsa a ripetute ha un programma lungo quanto i giri; quella libera no', async () => {
    const { ripetute, libera } = await generaDemoCorsa()
    expect(ripetute.dettagli.programma).toHaveLength(ripetute.dettagli.giri.length)
    expect(ripetute.dettagli.giri.length).toBe(14)
    expect(libera.dettagli.programma).toBeUndefined()
    expect(libera.dettagli.giri.length).toBeGreaterThan(1)
  })

  it('sono piccoli e senza coordinate', async () => {
    const { ripetute, libera } = await generaDemoCorsa()
    for (const c of [ripetute, libera]) {
      const testo = JSON.stringify(c.dettagli)
      expect(testo.length).toBeLessThan(25000)
      expect(testo).not.toMatch(/"(lat|lon|latitude|longitude)/i)
      expect(c.dettagli.forma.punti.length).toBeGreaterThan(10)
    }
  })
})
