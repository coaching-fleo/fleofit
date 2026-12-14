import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CardAnno, CardCompleanno } from '../FestaAtletaUI'
import { chiaveAnnoVisto } from '../../lib/annoAtleta'

const base = { anno: 2026, allenamenti: 142, minuti: 7260, km: null, categoria: 'Hyrox', meseMigliore: { mese: 2, quanti: 18 }, rpeMedio: null }

describe('CardAnno', () => {
  it('mostra l\'anno e gli allenamenti', () => {
    render(<CardAnno resoconto={base} onApri={() => {}} onChiudi={() => {}} />)
    expect(screen.getByText('Il tuo 2026')).toBeTruthy()
    expect(screen.getByText(/142 allenamenti/)).toBeTruthy()
  })
  it('senza km non nomina i km', () => {
    render(<CardAnno resoconto={base} onApri={() => {}} onChiudi={() => {}} />)
    expect(screen.queryByText(/km/)).toBeNull()
  })
  it('con i km li nomina', () => {
    render(<CardAnno resoconto={{ ...base, km: 312.5 }} onApri={() => {}} onChiudi={() => {}} />)
    expect(screen.getByText(/312,5 km/)).toBeTruthy()
  })
  it('tocco apre, X chiude senza aprire', () => {
    const onApri = vi.fn(); const onChiudi = vi.fn()
    render(<CardAnno resoconto={base} onApri={onApri} onChiudi={onChiudi} />)
    fireEvent.click(screen.getByLabelText('Chiudi'))
    expect(onChiudi).toHaveBeenCalledTimes(1)
    expect(onApri).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Il tuo 2026'))
    expect(onApri).toHaveBeenCalledTimes(1)
  })
})

describe('CardCompleanno', () => {
  it('auguri col nome, X chiude', () => {
    const onChiudi = vi.fn()
    render(<CardCompleanno nome="Marco" onChiudi={onChiudi} />)
    expect(screen.getByText('Buon compleanno, Marco!')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Chiudi'))
    expect(onChiudi).toHaveBeenCalled()
  })
})

it('la chiave del dispositivo', () => {
  expect(chiaveAnnoVisto('u1')).toBe('pushfit_anno_visto_u1')
})
