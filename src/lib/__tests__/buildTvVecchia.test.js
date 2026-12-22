// /tv-vecchia: la stessa TV costruita per i browser vecchi delle Smart TV.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const leggi = (p) => readFileSync(resolve(__dirname, '../../..', p), 'utf8')

describe('la pagina /tv-vecchia', () => {
  it('Vercel la serve prima della regola che manda tutto a index.html', () => {
    const regole = JSON.parse(leggi('vercel.json')).rewrites.map((r) => r.source)
    const mia = regole.indexOf('/tv-vecchia')
    expect(mia).toBeGreaterThanOrEqual(0)
    expect(mia).toBeLessThan(regole.indexOf('/((?!assets/).*)'))
  })

  it('la build la costruisce insieme all\'app', () => {
    expect(JSON.parse(leggi('package.json')).scripts.build).toContain('vite.config.tv-vecchia.ts')
  })

  it('monta la TV di sempre, non una copia', () => {
    expect(leggi('src/tvVecchia.jsx')).toContain("./pages/TVDashboard")
    expect(leggi('tv-vecchia.html')).toContain('/src/tvVecchia.jsx')
  })

  it('non ha il controllo: non rimanda in giro', () => {
    expect(leggi('tv-vecchia.html')).not.toContain('controllo-tv')
  })
})
