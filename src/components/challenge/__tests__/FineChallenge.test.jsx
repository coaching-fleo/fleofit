import { describe, it, expect, vi, beforeEach } from 'vitest'
import { StrictMode } from 'react'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Perché questo test esiste
// ──────────────────────────
// La schermata finale della challenge sul telefono: salva il tempo UNA volta
// (anche in StrictMode, che ripete gli effetti), poi cerca la posizione in
// classifica. Rete giù allo STOP: il tempo resta sul telefono e lo si dice.
// Un errore del database (challenge spenta) non è un alert: una riga calma.
// La classifica che non risponde toglie solo la posizione, mai il tempo.

const db = await vi.hoisted(async () => ({
  salvaRisultato: vi.fn(),
  leggiClassifica: vi.fn(),
  leggiMiaScelta: vi.fn(),
  salvaMiaScelta: vi.fn(),
}))
vi.mock('../../../lib/challengeDb', () => db)

const FineChallenge = (await import('../FineChallenge')).default

const PARZIALI = [60_000, 60_000, 60_000, 3500]

function monta(props = {}) {
  const onStato = vi.fn()
  const onSalvato = vi.fn()
  const onChiudi = vi.fn()
  render(
    <StrictMode>
      <FineChallenge tempoMs={183_500} parziali={PARZIALI} sesso="uomo" athleteWorkoutId="aw1" utenteId="u1"
        onStato={onStato} onSalvato={onSalvato} onChiudi={onChiudi} {...props} />
    </StrictMode>,
  )
  return { onStato, onSalvato, onChiudi }
}

beforeEach(() => {
  vi.clearAllMocks()
  db.salvaRisultato.mockResolvedValue({ risultatoId: 'r1', sospetto: false, nuovo: true })
  db.leggiClassifica.mockResolvedValue({
    disponibile: true,
    righe: [
      { posizione: 1, chiave: 'a', nome: 'Luca B.', tempo_ms: 170_000, ospite: false, mio: false },
      { posizione: 2, chiave: 'b', nome: 'Marco Rossi', tempo_ms: 183_500, ospite: false, mio: true },
    ],
  })
})

describe('la schermata finale della challenge', () => {
  it('salva una volta sola, mostra tempo, logo, posizione e parziali', async () => {
    const { onStato, onSalvato } = monta()
    expect(screen.getByLabelText('Il tuo tempo')).toHaveTextContent('3:03.50')
    expect(screen.getByRole('img', { name: 'PUSHFIT CHALLENGE' })).toBeInTheDocument()
    expect(await screen.findByText('2°')).toBeInTheDocument()
    expect(screen.getByText(/Uomini/)).toBeInTheDocument()
    expect(screen.getByText('Wall Balls')).toBeInTheDocument()
    expect(screen.getByText('0:03.50')).toBeInTheDocument()

    expect(db.salvaRisultato).toHaveBeenCalledTimes(1)
    // Con chi l'ha fatto: la coda del telefono rimanda solo i tempi di chi è entrato.
    expect(db.salvaRisultato).toHaveBeenCalledWith({ uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 183_500, parziali: PARZIALI })
    expect(db.leggiClassifica).toHaveBeenCalledWith('uomo')
    expect(onSalvato).toHaveBeenCalledTimes(1)
    // Alla TV: subito il tempo, poi anche posizione e nome (quello scelto per la classifica).
    expect(onStato).toHaveBeenCalledWith(expect.objectContaining({ fase: 'fine', tempoMs: 183_500, parziali: PARZIALI, sesso: 'uomo' }))
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'fine', posizione: 2, nome: 'Marco Rossi' })))
  })

  it('se in classifica c è un tempo migliore, lo dice e alla TV non manda la posizione', async () => {
    db.leggiClassifica.mockResolvedValue({
      disponibile: true,
      righe: [{ posizione: 4, chiave: 'b', nome: 'Marco Rossi', tempo_ms: 175_000, ospite: false, mio: true }],
    })
    const { onStato } = monta()
    expect(await screen.findByText(/Il tuo record/)).toHaveTextContent('2:55.00')
    expect(screen.getByText('4°')).toBeInTheDocument()
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ nome: 'Marco Rossi' })))
    expect(onStato.mock.lastCall[0].posizione).toBeUndefined()
  })

  it('senza rete: il tempo resta sul telefono, e non si cerca la classifica', async () => {
    db.salvaRisultato.mockResolvedValue({ inAttesa: true })
    const { onSalvato } = monta()
    expect(await screen.findByText("Tempo salvato sul telefono, lo mandiamo appena c'è rete")).toBeInTheDocument()
    expect(db.leggiClassifica).not.toHaveBeenCalled()
    // Il tentativo è fatto (il tempo è in coda): la scheda non deve riproporlo,
    // o un secondo STOP sovrascriverebbe il tempo in attesa.
    expect(onSalvato).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Il tuo tempo')).toHaveTextContent('3:03.50')
  })

  it('un errore del database è una riga calma, il tempo resta a schermo', async () => {
    db.salvaRisultato.mockResolvedValue({ errore: 'challenge_spenta' })
    const { onSalvato } = monta()
    expect(await screen.findByText('Tempo non salvato: la challenge non è attiva in questo momento.')).toBeInTheDocument()
    expect(onSalvato).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Il tuo tempo')).toHaveTextContent('3:03.50')
    expect(db.leggiClassifica).not.toHaveBeenCalled()
  })

  it('un salvataggio che lancia non lascia «Salvo il tempo…» per sempre', async () => {
    db.salvaRisultato.mockRejectedValue(new TypeError('risposta vuota'))
    monta()
    expect(await screen.findByText('Tempo non salvato: il server non ha risposto come doveva.')).toBeInTheDocument()
  })

  it('la classifica che non risponde toglie solo la posizione', async () => {
    db.leggiClassifica.mockRejectedValue(new Error('rete'))
    monta()
    await waitFor(() => expect(db.leggiClassifica).toHaveBeenCalled())
    expect(screen.getByLabelText('Il tuo tempo')).toHaveTextContent('3:03.50')
    expect(screen.queryByText(/°$/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vai al workout' })).toBeInTheDocument()
    // Il «…» della posizione se ne va: non resta un'attesa che non finisce.
    await waitFor(() => expect(screen.queryByLabelText('Posizione in classifica')).not.toBeInTheDocument())
  })

  it('la posizione ha il suo posto da subito, e in fondo due uscite: il workout e la classifica', async () => {
    let rispondi
    db.leggiClassifica.mockReturnValue(new Promise(r => { rispondi = r }))
    const onClassifica = vi.fn()
    const { onChiudi } = monta({ onClassifica })
    const posizione = screen.getByLabelText('Posizione in classifica')
    expect(posizione).toHaveTextContent('…')
    rispondi({ disponibile: true, righe: [{ posizione: 3, chiave: 'b', nome: 'Marco Rossi', tempo_ms: 183_500, ospite: false, mio: true }] })
    await waitFor(() => expect(screen.getByLabelText('Posizione in classifica')).toHaveTextContent('3°'))

    screen.getByRole('button', { name: 'Vai al workout' }).click()
    expect(onChiudi).toHaveBeenCalledTimes(1)
    expect(onClassifica).not.toHaveBeenCalled()
    screen.getByRole('button', { name: 'Classifica' }).click()
    expect(onClassifica).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Chiudi' })).not.toBeInTheDocument()
  })

  it('fuori dalla classifica: lo dice, e «Rientra in classifica» mostra la posizione', async () => {
    const senzaMe = { disponibile: true, righe: [{ posizione: 1, chiave: 'a', nome: 'Luca B.', tempo_ms: 170_000, ospite: false, mio: false }] }
    db.leggiClassifica.mockResolvedValueOnce(senzaMe).mockResolvedValue({
      disponibile: true,
      righe: [
        { posizione: 1, chiave: 'a', nome: 'Luca B.', tempo_ms: 170_000, ospite: false, mio: false },
        { posizione: 2, chiave: 'b', nome: 'Marco Rossi', tempo_ms: 183_500, ospite: false, mio: true },
      ],
    })
    db.leggiMiaScelta.mockResolvedValue({ disponibile: true, mostra: 'iniziali', fuori: true, ospite: false })
    db.salvaMiaScelta.mockResolvedValue()
    monta()
    expect(await screen.findByText(/Sei fuori dalla classifica/)).toBeInTheDocument()
    screen.getByRole('button', { name: 'Rientra in classifica' }).click()
    await waitFor(() => expect(screen.getByLabelText('Posizione in classifica')).toHaveTextContent('2°'))
    expect(db.salvaMiaScelta).toHaveBeenCalledWith({ mostra: 'iniziali', fuori: false })
    expect(screen.queryByText(/Sei fuori dalla classifica/)).not.toBeInTheDocument()
  })

  it('assente per un altro motivo (tempo nascosto dallo staff): niente bottone, una riga', async () => {
    db.leggiClassifica.mockResolvedValue({ disponibile: true, righe: [] })
    db.leggiMiaScelta.mockResolvedValue({ disponibile: true, mostra: 'nome', fuori: false, ospite: false })
    monta()
    expect(await screen.findByText(/non compare in classifica/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rientra in classifica' })).not.toBeInTheDocument()
  })

  it('senza rete non resta il «…» della posizione', async () => {
    db.salvaRisultato.mockResolvedValue({ inAttesa: true })
    monta()
    await screen.findByText("Tempo salvato sul telefono, lo mandiamo appena c'è rete")
    expect(screen.queryByLabelText('Posizione in classifica')).not.toBeInTheDocument()
  })
})

describe('la prova condotta e la classifica sulla TV', () => {
  const RIGHE = [
    { posizione: 1, chiave: 'a', nome: 'Luca B.', tempo_ms: 170_000, ospite: false, mio: false },
    { posizione: 2, chiave: 'm:r8', nome: 'Ospite Uno', tempo_ms: 175_000, ospite: true, mio: false },
    { posizione: 3, chiave: 'm:r9', nome: 'Ospite Prova', tempo_ms: 183_500, ospite: true, mio: false },
  ]
  const condotta = (extra = {}) => monta({ athleteWorkoutId: null, workoutId: 'w9', per: { nome: 'Ospite Prova' }, ...extra })

  it('con per salva col workoutId, trova la riga per chiave e mostra di chi e la prova', async () => {
    db.salvaRisultato.mockResolvedValue({ risultatoId: 'r9', sospetto: false, nuovo: true, chiave: 'm:r9' })
    db.leggiClassifica.mockResolvedValue({ disponibile: true, righe: RIGHE })
    const { onStato } = condotta()
    expect(screen.getByText('Prova di Ospite Prova')).toBeInTheDocument()
    expect(await screen.findByText('3°')).toBeInTheDocument()
    expect(db.salvaRisultato).toHaveBeenCalledWith({ uid: 'u1', workoutId: 'w9', tempoMs: 183_500, parziali: PARZIALI })
    expect(db.salvaRisultato.mock.calls[0][0]).not.toHaveProperty('athleteWorkoutId')
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'fine', posizione: 3, nome: 'Ospite Prova' })))
  })

  it('il tasto Classifica sulla TV c e solo con tv e tempo salvato', async () => {
    monta()
    await screen.findByText('2°')
    expect(screen.queryByRole('button', { name: 'Classifica sulla TV' })).toBeNull()
  })

  it('con tv ma tempo in attesa il tasto non c e', async () => {
    db.salvaRisultato.mockResolvedValue({ inAttesa: true })
    monta({ tv: true })
    await screen.findByText(/Tempo salvato sul telefono/)
    expect(screen.queryByRole('button', { name: 'Classifica sulla TV' })).toBeNull()
  })

  it('con tv e salvato: Solo ospiti manda la classifica rinumerata, poi Torna al tempo rimanda la fine', async () => {
    db.salvaRisultato.mockResolvedValue({ risultatoId: 'r9', sospetto: false, nuovo: true, chiave: 'm:r9' })
    db.leggiClassifica.mockResolvedValue({ disponibile: true, righe: RIGHE })
    const { onStato } = condotta({ tv: true })
    await screen.findByText('3°')
    await userEvent.click(await screen.findByRole('button', { name: 'Classifica sulla TV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Solo ospiti' }))
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith({
      fase: 'classifica', variante: 'ospiti', sesso: 'uomo', evidenzia: 'm:r9',
      righe: [
        { posizione: 1, chiave: 'm:r8', nome: 'Ospite Uno', tempo_ms: 175_000, ospite: true },
        { posizione: 2, chiave: 'm:r9', nome: 'Ospite Prova', tempo_ms: 183_500, ospite: true },
      ],
    }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna al tempo' }))
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'fine', posizione: 3, nome: 'Ospite Prova' }))
  })

  it('la lettura della posizione arriva tardi con la classifica già sulla TV: non la copre, ma Torna al tempo porta la posizione', async () => {
    let rispondi
    db.salvaRisultato.mockResolvedValue({ risultatoId: 'r9', sospetto: false, nuovo: true, chiave: 'm:r9' })
    db.leggiClassifica
      .mockReturnValueOnce(new Promise(r => { rispondi = r }))
      .mockResolvedValue({ disponibile: true, righe: RIGHE })
    const { onStato } = condotta({ tv: true })
    await userEvent.click(await screen.findByRole('button', { name: 'Classifica sulla TV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Globale' }))
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'classifica' })))
    const mandati = onStato.mock.calls.length
    await act(async () => { rispondi({ disponibile: true, righe: RIGHE }) })
    expect(await screen.findByText('3°')).toBeInTheDocument()
    expect(onStato).toHaveBeenCalledTimes(mandati)
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'classifica' }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna al tempo' }))
    expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'fine', posizione: 3, nome: 'Ospite Prova' }))
  })

  it('senza per, Globale evidenzia la chiave della propria riga', async () => {
    const { onStato } = monta({ tv: true })
    await screen.findByText('2°')
    await userEvent.click(await screen.findByRole('button', { name: 'Classifica sulla TV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Globale' }))
    await waitFor(() => expect(onStato).toHaveBeenLastCalledWith(expect.objectContaining({ fase: 'classifica', variante: 'globale', evidenzia: 'b' })))
  })

  it('con la TV ricorda la fine (con posizione e chiave) per il telecomando di dopo', async () => {
    const { ricordaTV, dimenticaTV } = await import('../../../lib/codiceTV')
    const { telecomandoFine, dimenticaFineTV } = await import('../../../lib/fineChallengeTV')
    dimenticaFineTV(); dimenticaTV()
    db.salvaRisultato.mockResolvedValue({ risultatoId: 'r1', sospetto: false, nuovo: true, chiave: 'b' })
    ricordaTV('w1', '1234')
    monta({ tv: true, schedaId: 'w1' })
    await screen.findByText('2°')
    expect(telecomandoFine('w1')).toMatchObject({ codice: '1234', sesso: 'uomo', chiave: 'b', sullaTV: 'tempo',
      fine: { fase: 'fine', tempoMs: 183_500, posizione: 2, nome: 'Marco Rossi' } })
    await userEvent.click(await screen.findByRole('button', { name: 'Classifica sulla TV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Globale' }))
    await waitFor(() => expect(telecomandoFine('w1').sullaTV).toBe('globale'))
    dimenticaFineTV(); dimenticaTV()
  })

  it('i parziali più veloci del primo sono fucsia, e il primo va alla TV con la fine', async () => {
    const { onStato } = monta({ primo: [70_000, 50_000, 70_000, 1000] })
    await screen.findByText('2°')
    const fucsia = screen.getAllByText('1:00.00').map(x => x.style.color)
    expect(fucsia).toEqual(['rgb(193, 37, 192)', '', 'rgb(193, 37, 192)'])
    expect(screen.getByText('0:03.50').style.color).toBe('')
    expect(onStato.mock.calls[0][0]).toMatchObject({ fase: 'fine', primo: [70_000, 50_000, 70_000, 1000] })
  })

  it('senza battere il primo: verde dove batte il mio record, giallo dove no, e il record va alla TV', async () => {
    const { onStato } = monta({ primo: [1000, 1000, 1000, 1000], record: [70_000, 50_000, 0, 1000] })
    await screen.findByText('2°')
    expect(screen.getAllByText('1:00.00').map(x => x.style.color)).toEqual(['rgb(51, 214, 53)', 'rgb(241, 197, 23)', ''])
    expect(screen.getByText('0:03.50').style.color).toBe('rgb(241, 197, 23)')
    expect(onStato.mock.calls[0][0]).toMatchObject({ fase: 'fine', record: [70_000, 50_000, 0, 1000] })
  })
})
