import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const v = JSON.parse(readFileSync('vercel.json', 'utf8'))
const prende = (regola, percorso) => new RegExp(`^${regola.source}$`).test(percorso)

describe('vercel.json: i file di /assets', () => {
  it('restano in cache un anno (il nome cambia a ogni build)', () => {
    const r = v.headers.find(h => prende(h, '/assets/index-AbC123.js'))
    expect(r.headers[0].value).toContain('immutable')
  })
  it('se mancano sono un 404, mai index.html: resterebbe in cache al posto del JS', () => {
    expect(v.rewrites.some(r => prende(r, '/assets/vecchio-AbC123.js'))).toBe(false)
  })
  it('le pagine dell\'app passano ancora da index.html, e l\'HTML non è immutabile', () => {
    for (const p of ['/', '/calendar', '/invito/ABC', '/workout/1']) {
      expect(v.rewrites.find(r => prende(r, p))?.destination).toBe('/index.html')
      expect(v.headers.some(h => prende(h, p) && JSON.stringify(h).includes('immutable'))).toBe(false)
    }
  })
})
