import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BannerObiettivo, ListaInArrivo, HeroOggi } from '../HomeAtletaUI'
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
  it('con la fonte la scrive accanto al titolo, senza no', () => {
    const { unmount } = render(<CardTrio trio={{ titolo: 'Recupero', fonte: 'Garmin', voci: [], frase: {} }} />)
    expect(screen.getByText('da Garmin')).toBeInTheDocument()
    unmount()
    render(<CardTrio trio={{ titolo: 'La tua settimana', voci: [], frase: {} }} />)
    expect(screen.queryByText(/^da /)).toBeNull()
  })
  // 21/12/2026: «Dettagli» porta a «Come sto andando» del profilo.
  it('con `onApri` ha «Dettagli», senza no', () => {
    const onApri = vi.fn()
    const voto = { titolo: 'La tua settimana', voci: [], frase: {} }
    const { unmount } = render(<CardTrio trio={voto} onApri={onApri} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dettagli' }))
    expect(onApri).toHaveBeenCalledTimes(1)
    unmount()
    render(<CardTrio trio={voto} />)
    expect(screen.queryByRole('button', { name: 'Dettagli' })).toBeNull()
  })
})

describe('HeroOggi', () => {
  it('con `etichetta` (la challenge) il bottone grande dice quella, e il tocco va a onToggle', () => {
    const onToggle = vi.fn()
    render(<HeroOggi titolo="PUSHFIT CHALLENGE" categoria="Hyrox" stato="Allenamento di oggi" onOpen={() => {}} onToggle={onToggle} etichetta="Fai la challenge" />)
    expect(screen.queryByRole('button', { name: /Completa/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Fai la challenge/ }))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
  it('con `sfida` c\'è la pillola, e il tocco apre la sfida, non la scheda', () => {
    const onApri = vi.fn()
    const onOpen = vi.fn()
    render(<HeroOggi titolo="Test 5 km" categoria="Running" stato="Allenamento di oggi" onOpen={onOpen} onToggle={() => {}} sfida={{ nome: 'Doppia', onApri }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sfida con Doppia' }))
    expect(onApri).toHaveBeenCalledTimes(1)
    expect(onOpen).not.toHaveBeenCalled()
  })
  it('senza, resta «Completa»', () => {
    render(<HeroOggi titolo="Hyrox" categoria="Hyrox" stato="Allenamento di oggi" onOpen={() => {}} onToggle={() => {}} />)
    expect(screen.getByRole('button', { name: /Completa/ })).toBeInTheDocument()
  })
})
