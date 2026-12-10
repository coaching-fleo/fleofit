import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

// L'iPhone Duo ha la safe area in alto a 0: chi scrive `env(safe-area-inset-top)`
// a mano mette il contenuto attaccato al bordo, e sul browser non si vede (anche lì
// vale 0, ma il browser ha la barra degli indirizzi sopra). Il margine in alto si
// scrive SOLO con `var(--margine-alto)` (src/index.css, docs/piano-web-desktop.md):
// così chi cambia una pagina dal browser non deve riprovarla sul Duo.
const SRC = join(__dirname, '..')
const tutti = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  if (statSync(p).isDirectory()) return n === '__tests__' ? [] : tutti(p)
  return /\.(jsx?|tsx?|css)$/.test(n) ? [p] : []
})

describe('margine in alto', () => {
  it('nessun env(safe-area-inset-top) fuori dalla definizione di --margine-alto', () => {
    const fuori = tutti(SRC).flatMap((p) => readFileSync(p, 'utf8').split('\n')
      .map((riga, i) => ({ riga, dove: `${relative(SRC, p)}:${i + 1}` }))
      .filter(({ riga }) => riga.includes('env(safe-area-inset-top)') && !riga.includes('--margine-alto:')))
      .map((x) => x.dove)
    expect(fuori).toEqual([])
  })
  it('--margine-alto c\'è ed è almeno 20px', () => {
    const css = readFileSync(join(SRC, 'index.css'), 'utf8')
    expect(css).toMatch(/--margine-alto:\s*max\(env\(safe-area-inset-top\),\s*20px\)/)
  })
  it('a destra e a sinistra la pagina evita la fascia della fotocamera', () => {
    const css = readFileSync(join(SRC, 'index.css'), 'utf8')
    expect(css).toMatch(/#root\s*\{[^}]*padding-left:\s*env\(safe-area-inset-left\)/)
    expect(css).toMatch(/#root\s*\{[^}]*padding-right:\s*env\(safe-area-inset-right\)/)
  })
})
