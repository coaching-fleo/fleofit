import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PaginaAnno, GraficaFrase } from '../PagineAnno'
import { pagineAnno } from '../../lib/annoAtleta'

const base = { anno: 2026, allenamenti: 142, minuti: 7260, km: 312.5, categoria: 'Hyrox', meseMigliore: { mese: 2, quanti: 18 }, rpeMedio: 7 }

describe('pagineAnno', () => {
  it('un fatto per pagina: allenamenti, ore, mese, km, categoria', () => {
    const p = pagineAnno(base)
    expect(p.map(x => x.grande)).toEqual(['142', '121', 'marzo', '312,5', 'Hyrox'])
    expect(p[1].sotto).toBe('ore')
    expect(p.map(x => x.tipo)).toEqual(['allenamenti', 'ore', 'mese', 'km', 'categoria'])
  })
  it('senza km e senza categoria nota, quelle pagine non ci sono', () => {
    const p = pagineAnno({ ...base, km: null, categoria: 'Event' })
    expect(p.map(x => x.sopra)).toEqual(['Nel 2026 hai fatto', 'Hai lavorato per', 'Il tuo mese migliore'])
  })
})

describe('il logo PUSHFIT è in ogni pagina', () => {
  it('nelle pagine dei fatti', () => {
    for (const p of pagineAnno(base)) {
      const { unmount } = render(<PaginaAnno p={p} r={base} fermo />)
      expect(screen.getByAltText('PUSHFIT')).toBeTruthy()
      unmount()
    }
  })
  it('nella pagina finale da condividere', () => {
    render(<GraficaFrase r={base} />)
    expect(screen.getByAltText('PUSHFIT')).toBeTruthy()
    expect(screen.getByText('Il mio 2026')).toBeTruthy()
  })
})

// 21/12/2026: l'ultima pagina nella storia entra animata; quella esportata no.
describe('la frase dell\'anno', () => {
  afterEach(() => vi.unstubAllGlobals())
  const pezzi = (c) => [...c.querySelectorAll('span[style*="translateY"]')]

  it('animata: all\'inizio la frase non c\'è ancora, arriva dopo', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const { container } = render(<GraficaFrase r={{ ...base, mesi: Array(12).fill(5) }} animata />)
    const p = pezzi(container)
    expect(p.length).toBeGreaterThan(0)
    for (const e of p) expect(e.style.opacity).toBe('0')
  })

  it('senza `animata` (l\'immagine salvata) è ferma e completa', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const { container } = render(<GraficaFrase r={{ ...base, mesi: Array(12).fill(5) }} />)
    for (const e of pezzi(container)) expect(e.style.opacity).toBe('1')
    expect(container.textContent).toContain('142 allenamenti')
  })
})
