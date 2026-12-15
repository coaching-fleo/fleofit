import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

// Perché questo test esiste
// ──────────────────────────
// Le tre schermate della challenge sulla TV (spec 2026-12-14, «TV e
// telecomando»). Il punto delicato è il tempo in corsa: la TV NON guarda il
// suo orologio (telefono e TV non segnano la stessa ora). Mostra il
// `trascorsoMs` che le ha mandato il telefono più il tempo passato da quando
// l'ha ricevuto, misurato con performance.now() della TV stessa.

const ChallengeTV = (await import('../ChallengeTV')).default

const WORKOUT = { id: 'w1', title: 'PUSHFIT CHALLENGE · 15′ @9', sections: { category: 'Hyrox', challenge: 'c1', sesso: 'donna', blocks: [] } }

afterEach(() => { vi.useRealTimers() })

describe('la challenge sulla TV', () => {
  it('prima del via: il logo grande e le quattro stazioni coi pesi del sesso', () => {
    render(<ChallengeTV workout={WORKOUT} stato={null} />)
    expect(screen.getByRole('img', { name: 'PUSHFIT CHALLENGE' })).toBeInTheDocument()
    for (const nome of ['SkiErg', 'Lunges', 'Rowing', 'Wall Balls']) {
      expect(screen.getByText(nome)).toBeInTheDocument()
    }
    expect(screen.getByText('50 · 10 kg')).toBeInTheDocument()
    expect(screen.getByText('50 · 4 kg')).toBeInTheDocument()
    expect(screen.getByText(/Avvia dal telefono/)).toBeInTheDocument()
  })

  it('in preparazione mostra il conto alla rovescia', () => {
    render(<ChallengeTV workout={WORKOUT} stato={{ fase: 'pronto', stazione: 0, trascorsoMs: 0, parziali: [], sesso: 'donna', preparazione: 5, ricevuto: performance.now() }} />)
    expect(screen.getByLabelText('Si parte fra')).toHaveTextContent('5')
  })

  it('nei primi secondi dell\'attesa resta la locandina, poi passa alla prima stazione e conta lì fino al via', () => {
    const prep = (n) => ({ fase: 'pronto', stazione: 0, trascorsoMs: 0, parziali: [], sesso: 'donna', preparazione: n, ricevuto: performance.now() })
    const { rerender } = render(<ChallengeTV workout={WORKOUT} stato={prep(4)} />)
    expect(screen.queryByRole('group', { name: 'Stazione in corso' })).not.toBeInTheDocument()
    expect(screen.getByText(/Si parte fra/)).toBeInTheDocument()

    rerender(<ChallengeTV workout={WORKOUT} stato={prep(3)} />)
    // La schermata dell'esercizio: la prima stazione al centro, al posto del tempo il conto alla rovescia.
    expect(screen.getByRole('group', { name: 'Stazione in corso' })).toHaveTextContent('SkiErg')
    expect(screen.getByLabelText('Si parte fra')).toHaveTextContent('3')
    expect(screen.queryByLabelText('Tempo')).not.toBeInTheDocument()
    const schermo = screen.getByRole('group', { name: 'Stazione in corso' }).closest('section')

    rerender(<ChallengeTV workout={WORKOUT} stato={{ fase: 'corsa', stazione: 0, trascorsoMs: 0, parziali: [], sesso: 'donna', ricevuto: performance.now() }} />)
    expect(screen.getByLabelText('Tempo')).toHaveTextContent(/^0:00/)
    // Al via la schermata è la STESSA: niente seconda dissolvenza.
    expect(screen.getByRole('group', { name: 'Stazione in corso' }).closest('section')).toBe(schermo)
  })

  it('in corsa: trascorsoMs 60000 ricevuto 2 s fa mostra 1:02', () => {
    const stato = { fase: 'corsa', stazione: 1, trascorsoMs: 60_000, parziali: [45_000], sesso: 'donna', ricevuto: performance.now() - 2000 }
    render(<ChallengeTV workout={WORKOUT} stato={stato} />)
    expect(screen.getByLabelText('Tempo')).toHaveTextContent(/^1:02/)
    // La stazione in corso al centro, il parziale di quella fatta.
    expect(screen.getByRole('group', { name: 'Stazione in corso' })).toHaveTextContent('Lunges')
    expect(screen.getByText('0:45.00')).toBeInTheDocument()
  })

  it('in corsa il tempo va avanti da solo, dal momento della ricezione', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] })
    const stato = { fase: 'corsa', stazione: 0, trascorsoMs: 10_000, parziali: [], sesso: 'uomo', ricevuto: performance.now() }
    render(<ChallengeTV workout={WORKOUT} stato={stato} />)
    expect(screen.getByLabelText('Tempo')).toHaveTextContent('0:10.00')
    act(() => { vi.advanceTimersByTime(3000) })
    expect(screen.getByLabelText('Tempo')).toHaveTextContent('0:13.00')
  })

  it('alla fine: il logo, il tempo enorme, nome, Donne, posizione e parziali', () => {
    const stato = { fase: 'fine', stazione: 3, trascorsoMs: 412_300, tempoMs: 412_300, parziali: [100_000, 120_000, 110_000, 82_300], posizione: 3, nome: 'Giulia V.', sesso: 'donna', ricevuto: performance.now() }
    render(<ChallengeTV workout={WORKOUT} stato={stato} />)
    expect(screen.getByRole('img', { name: 'PUSHFIT CHALLENGE' })).toBeInTheDocument()
    expect(screen.getByLabelText('Tempo finale')).toHaveTextContent('6:52.30')
    expect(screen.getByText('Giulia V.')).toBeInTheDocument()
    expect(screen.getByText('Donne')).toBeInTheDocument()
    expect(screen.getByText('3°')).toBeInTheDocument()
    expect(screen.getByText('1:22.30')).toBeInTheDocument()
  })
})

describe('la classifica sulla TV', () => {
  const righe = Array.from({ length: 23 }, (_, i) => ({ posizione: i + 1, chiave: `k${i + 1}`, nome: `Atleta ${i + 1}`, tempo_ms: 300_000 + i * 1000, ospite: i % 2 === 1 }))
  const classifica = (extra = {}) => ({ fase: 'classifica', variante: 'globale', sesso: 'uomo', righe, evidenzia: 'k3', ricevuto: 0, ...extra })

  it('titolo, dieci righe e la riga evidenziata con aria-current; non è la fine', () => {
    render(<ChallengeTV workout={WORKOUT} stato={classifica()} />)
    expect(screen.getByText('Classifica · Uomini')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    const evidenziata = screen.getByText('Atleta 3').closest('li')
    expect(evidenziata).toHaveAttribute('aria-current', 'true')
    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1)
    expect(screen.queryByText('Il tuo tempo')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Tempo finale')).not.toBeInTheDocument()
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('«Ospite» solo nella variante globale; il titolo degli ospiti', () => {
    const { unmount } = render(<ChallengeTV workout={WORKOUT} stato={classifica()} />)
    expect(screen.getAllByText('Ospite').length).toBeGreaterThan(0)
    unmount()
    render(<ChallengeTV workout={WORKOUT} stato={classifica({ variante: 'ospiti', sesso: 'donna' })} />)
    expect(screen.getByText('Ospiti · Donne')).toBeInTheDocument()
    expect(screen.queryByText('Ospite')).not.toBeInTheDocument()
  })

  it('parte dalla pagina evidenziata e dopo 8 secondi passa alla successiva', () => {
    vi.useFakeTimers()
    render(<ChallengeTV workout={WORKOUT} stato={classifica({ evidenzia: 'k15' })} />)
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    expect(screen.getByText('Atleta 15')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(8000) })
    expect(screen.getByText('3 / 3')).toBeInTheDocument()
    expect(screen.getByText('Atleta 21')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(8000) })
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('un re-render con uno stato nuovo ma uguale non riavvia il giro', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ChallengeTV workout={WORKOUT} stato={classifica({ evidenzia: 'k3', ricevuto: 5 })} />)
    act(() => { vi.advanceTimersByTime(5000) })
    rerender(<ChallengeTV workout={WORKOUT} stato={classifica({ evidenzia: 'k3', ricevuto: 5 })} />)
    act(() => { vi.advanceTimersByTime(3000) })
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    // Un payload nuovo (ricevuto diverso) riparte dalla pagina evidenziata.
    rerender(<ChallengeTV workout={WORKOUT} stato={classifica({ evidenzia: 'k3', ricevuto: 9 })} />)
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('una pagina sola: niente indicatore e niente giri', () => {
    vi.useFakeTimers()
    render(<ChallengeTV workout={WORKOUT} stato={classifica({ righe: righe.slice(0, 4) })} />)
    expect(screen.queryByText(/ \/ /)).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(20000) })
    expect(screen.getByText('Atleta 1')).toBeInTheDocument()
  })

  it('«Solo ospiti» senza nessun ospite: un testo al posto della lista vuota', () => {
    render(<ChallengeTV workout={WORKOUT} stato={classifica({ variante: 'ospiti', righe: [], evidenzia: null })} />)
    expect(screen.getByText('Nessun ospite in classifica, per ora')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('classifica globale senza tempi: il suo testo', () => {
    render(<ChallengeTV workout={WORKOUT} stato={classifica({ righe: undefined, evidenzia: null })} />)
    expect(screen.getByText('Nessun tempo in classifica, per ora')).toBeInTheDocument()
  })

  it('la fine resta com\'era (testo preso prima della modifica)', () => {
    const stato = { fase: 'fine', stazione: 3, trascorsoMs: 412_300, tempoMs: 412_300, parziali: [100_000, 120_000, 110_000, 82_300], posizione: 3, nome: 'Giulia V.', sesso: 'donna', ricevuto: 0 }
    const { container } = render(<ChallengeTV workout={null} stato={stato} />)
    expect(container.textContent).toBe('6:52.30Giulia V.Donne3°in classificaSkiErg1:40.00Lunges2:00.00Rowing1:50.00Wall Balls1:22.30')
  })

  it('in corsa: la stazione più veloce del primo è fucsia, e appena chiusa lo dice in alto', () => {
    const stato = (ricevuto) => ({ fase: 'corsa', stazione: 1, trascorsoMs: 92_000, parziali: [90_000], sesso: 'donna', primo: [100_000, 100_000, 100_000, 100_000], ricevuto })
    const { rerender } = render(<ChallengeTV workout={WORKOUT} stato={stato(performance.now())} />)
    expect(screen.getByRole('status', { name: 'Più veloce del primo' })).toHaveTextContent('SkiErg 1:30.00')
    expect(screen.getByText('1:30.00').style.color).toBe('rgb(193, 37, 192)')
    // Una TV che riceve lo stato 10 s dopo la chiusura: niente lampo, il parziale resta fucsia.
    rerender(<ChallengeTV workout={WORKOUT} stato={{ ...stato(performance.now()), trascorsoMs: 100_000 }} />)
    expect(screen.queryByRole('status', { name: 'Più veloce del primo' })).not.toBeInTheDocument()
    expect(screen.getByText('1:30.00').style.color).toBe('rgb(193, 37, 192)')
  })

  it('alla fine: i parziali più veloci del primo sono fucsia', () => {
    render(<ChallengeTV workout={WORKOUT} stato={{ fase: 'fine', stazione: 3, trascorsoMs: 400_000, tempoMs: 400_000, parziali: [90_000, 110_000, 100_000, 100_000], sesso: 'donna', primo: [100_000, 100_000, 100_000, 100_000] }} />)
    expect(screen.getByText('1:30.00').style.color).toBe('rgb(193, 37, 192)')
    expect(screen.getByText('1:50.00').style.color).toBe('')
  })

  it('alla fine: se non batte il primo, verde sul record e giallo se più lenta', () => {
    render(<ChallengeTV workout={WORKOUT} stato={{ fase: 'fine', stazione: 3, trascorsoMs: 400_000, tempoMs: 400_000, parziali: [90_000, 110_000, 100_000, 100_000], sesso: 'donna',
      primo: [80_000, 80_000, 80_000, 80_000], record: [95_000, 105_000, 0, 0] }} />)
    expect(screen.getByText('1:30.00').style.color).toBe('rgb(51, 214, 53)')
    expect(screen.getByText('1:50.00').style.color).toBe('rgb(241, 197, 23)')
  })
})
