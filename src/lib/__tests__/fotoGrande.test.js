import { describe, it, expect } from 'vitest'
import { fotoGrande } from '../testataFoto'

describe('fotoGrande', () => {
  it('chiede a Google la foto grande', () => {
    expect(fotoGrande('https://lh3.googleusercontent.com/a/ABC=s96-c')).toBe('https://lh3.googleusercontent.com/a/ABC=s800-c')
  })
  it('lascia stare le foto caricate e i valori vuoti', () => {
    const u = 'https://riyqtcssllupakjtoehj.supabase.co/storage/v1/object/public/athlete-photos/1.jpg'
    expect(fotoGrande(u)).toBe(u)
    expect(fotoGrande(null)).toBe(null)
  })
})
