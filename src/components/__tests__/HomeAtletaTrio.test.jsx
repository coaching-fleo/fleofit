import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { BannerObiettivo, ListaInArrivo } from '../HomeAtletaUI'
import { InvitoRisultato } from '../InvitoRisultato'
import CardTrio from '../CardTrio'

// Lo stile «Trio» sotto i dati della Home atleta (05/12/2026): carta scura e
// morbida, raggio 26, etichette in tondo e non in maiuscoletto.
const trio = (el) => {
  expect(el.className).toContain('rounded-[26px]')
  expect(el.className).toContain('bg-[#161618]')
  expect(el.className).not.toContain('rounded-[22px]')
  expect(el.querySelector('.uppercase')).toBeNull()
}

describe('card sotto i dati in stile Trio', () => {
  it('prossimo obiettivo', () => {
    const { container } = render(<BannerObiettivo giorni={30} onOpen={vi.fn()}
      evento={{ completed_date: '2027-01-04', workouts: { title: 'Hyrox Milano' } }} />)
    trio(container.firstChild)
  })

  it('invito al risultato', () => {
    const { container } = render(<InvitoRisultato titolo="HYROX Turin" onOpen={vi.fn()} />)
    trio(container.firstChild)
  })

  it('le righe di «In arrivo»', () => {
    const { container, getByText } = render(<ListaInArrivo onOpen={vi.fn()}
      items={[{ id: 1, completed_date: '2026-12-07', workouts: { title: 'Hyrox medio', sections: {} } }]} />)
    trio(getByText('Hyrox medio').closest('[class*="rounded-[26px]"]'))
    expect(container.querySelector('.uppercase')).toBeNull()
  })

  // Revisione 05/12: la nota di «Come stai» («Stamattina hai detto: …») non si perde.
  it('la carta Trio mostra anche la nota di Come stai', () => {
    const { getByText } = render(<CardTrio trio={{ titolo: 'Recupero', voci: [],
      frase: { forte: 'Recuperi bene.', testo: 'Notti regolari.', nota: 'Stamattina hai detto: energia bassa.' } }} />)
    expect(getByText('Stamattina hai detto: energia bassa.')).toBeInTheDocument()
  })
})
