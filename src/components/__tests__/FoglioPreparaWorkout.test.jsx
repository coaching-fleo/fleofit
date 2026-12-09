import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { montaPagina } from '../../test/montaPagina'
import { leggiBozzaWorkout, salvaBozzaWorkout, cancellaBozzaWorkout, DEPOSITO_WORKOUT } from '../../lib/bozzaWorkout'
import { candidatiNome } from '../../lib/nomeCasuale'

// Perché questi test esistono
// ────────────────────────────
// Il foglio «Prepara workout» è il punto in cui una frase del coach diventa più
// workout veri per un atleta. Deve reggere:
//  1. la risposta dell'IA diventa voci in bozza, e quello che si scarta si vede
//     col suo motivo (mai sparito in silenzio);
//  2. un'IA giù, una risposta illeggibile o zero workout: si torna alla frase,
//     intatta, con l'errore, e nessuna bozza (Review Focus 3 del piano);
//  3. la bozza resta sul dispositivo finché il coach non la assegna o la annulla;
//     una bozza ormai tutta nel passato non si può più assegnare;
//  4. quello che il coach ha detto e non si ritrova nel workout si dice;
//  5. «Assegna N workout» passa da `assegnaSettimana` col deposito di questa bozza.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase({})
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const assegna = vi.hoisted(() => vi.fn())
vi.mock('../../lib/bozzaSettimana', async (originale) => ({
  ...(await originale()),
  assegnaSettimana: assegna,
}))

const FoglioPreparaWorkout = (await import('../FoglioPreparaWorkout')).default

const ATLETA = 'at-sara'
const CHIAVE = `pushfit_bozza_workout_${ATLETA}`
const OGGI = new Date(2026, 11, 8, 10, 0) // martedì 8 dicembre 2026

const hyrox = {
  data: '2026-12-10', categoria: 'Hyrox', titolo: 'Giovedì forte', frase: 'giovedì 1000 m SkiErg',
  contenuto: [{ type: 'For Time', params: { timecap: '20:00' }, exercises: [{ name: 'SkiErg', meters: '1000m' }] }],
  aggiunte: ['Time cap 20:00'], giornoDaIA: false,
}
const corsa = {
  data: '2026-12-09', categoria: 'Running', titolo: '', frase: 'una corsa facile',
  contenuto: [{ type: 'run', duration: '40 min', pace: 'Z2' }], aggiunte: [], giornoDaIA: true,
}
const gara = { data: '2026-12-12', categoria: 'Event', titolo: '', frase: 'sabato la gara', contenuto: [], aggiunte: [], giornoDaIA: false }
const risposta = (workout = [hyrox, corsa, gara], extra = {}) =>
  ({ modo: 'piu', workout, nonCapito: ['portalo al mare'], troncati: 0, ...extra })

const voce = (data, nome, extra = {}) => ({
  data, nome, sections: { category: 'Running', intensity: '5', steps: [{ id: 0.1, type: 'run', duration: '30 min', pace: 'Z2' }] },
  coachNotes: '', frase: `${nome} 30 min`, aggiunte: [], giornoDaIA: false, ...extra,
})
const bozzaSalvata = (voci, extra = {}) =>
  salvaBozzaWorkout(ATLETA, { frase: 'la frase di prima', creata: '2026-12-07T09:00:00.000Z', voci, avvisi: [], scartate: [], ...extra })

function Dove() {
  const l = useLocation()
  return <p data-testid="dove">{l.pathname}{l.search}</p>
}

function monta(props = {}) {
  const onChiudi = vi.fn()
  const onAssegnata = vi.fn()
  const invoca = props.invoca || vi.fn(async () => risposta())
  const { unmount } = montaPagina(
    <Routes>
      <Route path="/" element={
        <FoglioPreparaWorkout athleteId={ATLETA} nome="Sara" oggi={OGGI}
          onChiudi={onChiudi} onAssegnata={onAssegnata} servizi={{ invoca }} {...props} />
      } />
      <Route path="/create" element={<Dove />} />
    </Routes>,
    { role: 'admin' },
  )
  return { onChiudi, onAssegnata, invoca, smonta: unmount }
}

const foglio = () => screen.getByRole('dialog', { name: 'Prepara workout' })
const campo = () => within(foglio()).getByRole('textbox', { name: 'Cosa preparare' })
const prepara = () => userEvent.click(within(foglio()).getByRole('button', { name: 'Prepara' }))
const scrivi = (testo) => userEvent.type(campo(), testo)

beforeEach(() => {
  cancellaBozzaWorkout(ATLETA)
  finto.supabase.functions.invoke.mockReset()
  finto.supabase.functions.invoke.mockResolvedValue({ data: null, error: null })
  assegna.mockReset()
})

describe('FoglioPreparaWorkout · partenza', () => {
  it('la frase arriva già scritta, e «Prepara» è spento finché è vuota', async () => {
    monta({ fraseIniziale: 'martedì un Hyrox' })
    expect(campo()).toHaveValue('martedì un Hyrox')
    expect(within(foglio()).getByText("Quello che dici si copia com'è, il resto lo completa l'IA")).toBeInTheDocument()
    await userEvent.clear(campo())
    expect(within(foglio()).getByRole('button', { name: 'Prepara' })).toBeDisabled()
  })
})

describe('FoglioPreparaWorkout · la bozza', () => {
  it('frase → «Prepara» → anteprima con 2 voci, la scartata col motivo e i non capiti', async () => {
    const { invoca } = monta()
    await scrivi('giovedì 1000 m SkiErg e una corsa facile')
    await prepara()
    const f = foglio()
    expect(await within(f).findByRole('button', { name: 'Assegna 2 workout' })).toBeInTheDocument()

    expect(invoca).toHaveBeenCalledTimes(1)
    expect(invoca.mock.calls[0][0]).toEqual({ modo: 'piu', prompt: 'giovedì 1000 m SkiErg e una corsa facile', oggi: '2026-12-08' })

    // Ordinate per data: la corsa (mercoledì 9) prima dell'Hyrox (giovedì 10).
    const voci = within(f).getAllByRole('listitem', { name: /^Workout/ })
    expect(voci).toHaveLength(2)
    // La corsa senza titolo dell'IA: il nome che le darebbe il builder, mai «Titolo automatico».
    const salvataPrima = leggiBozzaWorkout(ATLETA)
    expect(candidatiNome(salvataPrima.voci[0].sections)).toContain(salvataPrima.voci[0].nome)
    expect(within(voci[0]).getByText(salvataPrima.voci[0].nome)).toBeInTheDocument()
    expect(within(f).queryByText('Titolo automatico')).toBeNull()
    expect(within(voci[1]).getByText('Giovedì forte')).toBeInTheDocument()

    // La corsa: il coach ha detto solo la categoria, e il giorno l'ha scelto l'IA.
    expect(within(voci[0]).getByText("✨ tutto dall'IA")).toBeInTheDocument()
    expect(within(voci[0]).getByText("✨ giorno scelto dall'IA")).toBeInTheDocument()
    // L'Hyrox: il contenuto è del coach, il time cap l'ha messo l'IA.
    expect(within(voci[1]).getByText("✨ aggiunto dall'IA: Time cap 20:00")).toBeInTheDocument()
    expect(within(voci[1]).queryByText("✨ tutto dall'IA")).toBeNull()
    expect(within(voci[1]).queryByText("✨ giorno scelto dall'IA")).toBeNull()

    const scartate = within(f).getByRole('region', { name: 'Non preparati' })
    expect(within(scartate).getByText(/sabato la gara/)).toBeInTheDocument()
    expect(within(scartate).getByText(/Categoria non preparabile: Event/)).toBeInTheDocument()
    expect(within(f).getByText('Non ho capito: portalo al mare')).toBeInTheDocument()

    const salvata = leggiBozzaWorkout(ATLETA)
    expect(salvata.frase).toBe('giovedì 1000 m SkiErg e una corsa facile')
    expect(typeof salvata.creata).toBe('string')
    expect(salvata.voci.map(v => v.data)).toEqual(['2026-12-09', '2026-12-10'])
    expect(salvata.scartate).toEqual([{ frase: 'sabato la gara', motivo: 'Categoria non preparabile: Event' }])
  })

  it('«Togli» leva la voce dalla bozza salvata e il bottone dice «Assegna 1 workout»', async () => {
    monta()
    await scrivi('due workout')
    await prepara()
    const f = foglio()
    await within(f).findByRole('button', { name: 'Assegna 2 workout' })
    await userEvent.click(within(f).getByRole('button', { name: 'Togli Giovedì forte (2 di 2)' }))
    expect(within(f).getByRole('button', { name: 'Assegna 1 workout' })).toBeInTheDocument()
    expect(leggiBozzaWorkout(ATLETA).voci.map(v => v.data)).toEqual(['2026-12-09'])
    await userEvent.click(within(f).getByRole('button', { name: /^Togli .* \(1 di 1\)$/ }))
    expect(within(f).getByRole('button', { name: 'Assegna 0 workout' })).toBeDisabled()
  })

  it('due voci con lo stesso nome: «Ritocca» e «Togli» hanno etichette diverse', () => {
    bozzaSalvata([voce('2026-12-10', 'Easy Run'), voce('2026-12-11', 'Easy Run')])
    monta()
    const f = foglio()
    expect(within(f).getByRole('button', { name: 'Ritocca Easy Run (1 di 2)' })).toBeInTheDocument()
    expect(within(f).getByRole('button', { name: 'Ritocca Easy Run (2 di 2)' })).toBeInTheDocument()
    expect(within(f).getByRole('button', { name: 'Togli Easy Run (2 di 2)' })).toBeInTheDocument()
  })

  it('un Custom senza nome mostra il titolo che verrà salvato, quello della data', () => {
    bozzaSalvata([voce('2026-12-11', '', { sections: { category: 'Custom', isAutonomous: true, intensity: '5' }, coachNotes: 'mobilità' })])
    monta()
    expect(within(foglio()).getByText('Allenamento libero · ven 11 dic')).toBeInTheDocument()
    expect(within(foglio()).queryByText('Titolo automatico')).toBeNull()
  })

  it('una bozza con tutte le voci tolte riparte dalla frase, non da un\'anteprima vuota', () => {
    bozzaSalvata([])
    monta()
    expect(campo()).toBeInTheDocument()
    expect(within(foglio()).queryByRole('button', { name: /^Assegna/ })).toBeNull()
  })

  it('«Annulla» nell\'anteprima cancella la bozza e chiude', async () => {
    const { onChiudi } = monta()
    await scrivi('due workout')
    await prepara()
    await within(foglio()).findByRole('button', { name: 'Assegna 2 workout' })
    expect(localStorage.getItem(CHIAVE)).not.toBeNull()
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Annulla' }))
    expect(localStorage.getItem(CHIAVE)).toBeNull()
    expect(onChiudi).toHaveBeenCalled()
  })

  it('la X chiude e TIENE la bozza', async () => {
    const { onChiudi } = monta()
    await scrivi('due workout')
    await prepara()
    await within(foglio()).findByRole('button', { name: 'Assegna 2 workout' })
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
    expect(leggiBozzaWorkout(ATLETA).voci).toHaveLength(2)
  })

  it('riaperto con una bozza salvata riparte dall\'anteprima', () => {
    bozzaSalvata([voce('2026-12-11', 'Fartlek')])
    monta()
    expect(within(foglio()).getByRole('button', { name: 'Assegna 1 workout' })).toBeInTheDocument()
    expect(within(foglio()).getByText('Fartlek')).toBeInTheDocument()
  })
})

describe('FoglioPreparaWorkout · il 403 del server (registrazione aperta)', () => {
  it('ia_non_abilitata diventa la frase fissa, non il codice', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ error: 'ia_non_abilitata' }) } } })
    monta({ servizi: undefined })
    await scrivi('martedì un Hyrox')
    await prepara()
    expect(await screen.findByText("L'IA si attiva quando il tuo profilo è abilitato. Ti scriviamo noi.")).toBeInTheDocument()
    expect(screen.queryByText('ia_non_abilitata')).toBeNull()
  })
})

describe('FoglioPreparaWorkout · errori (Review Focus 3)', () => {
  const tornaAllaFrase = async (invoca, messaggio) => {
    monta({ invoca })
    await scrivi('martedì un Hyrox')
    await prepara()
    expect(await screen.findByText(messaggio)).toBeInTheDocument()
    expect(campo()).toHaveValue('martedì un Hyrox')
    expect(within(foglio()).getByRole('button', { name: 'Prepara' })).toBeEnabled()
    expect(localStorage.getItem(CHIAVE)).toBeNull()
  }

  it('`invoca` che lancia: torna alla frase intatta, con l\'errore, senza bozza', async () => {
    await tornaAllaFrase(vi.fn(async () => { throw new Error('Quota finita: riprova domani.') }), 'Quota finita: riprova domani.')
  })

  it('una risposta con `error`: lo stesso', async () => {
    await tornaAllaFrase(vi.fn(async () => ({ error: "L'IA ha risposto in un formato illeggibile: riprova." })),
      "L'IA ha risposto in un formato illeggibile: riprova.")
  })

  it('la funzione vecchia (risposta senza `modo: piu`): non è ancora attiva', async () => {
    await tornaAllaFrase(vi.fn(async () => ({ blocks: [{ type: 'EMOM' }] })),
      'La preparazione di più workout non è ancora attiva sul server.')
  })

  it('zero workout preparati: lo dice col motivo delle scartate', async () => {
    await tornaAllaFrase(vi.fn(async () => risposta([gara])), /Categoria non preparabile: Event/)
  })

  it('«Annulla» durante l\'attesa torna alla frase e la risposta tardiva non conta', async () => {
    let rispondi
    const invoca = vi.fn(() => new Promise(r => { rispondi = r }))
    monta({ invoca })
    await scrivi('due workout')
    await prepara()
    const f = foglio()
    expect(within(f).getByText('Sto preparando i workout…')).toBeInTheDocument()
    await userEvent.click(within(f).getByRole('button', { name: 'Annulla' }))
    expect(campo()).toHaveValue('due workout')
    rispondi(risposta())
    await new Promise(r => setTimeout(r, 0))
    expect(within(f).queryByRole('button', { name: /^Assegna/ })).toBeNull()
    expect(leggiBozzaWorkout(ATLETA)).toBeNull()
  })

  it('chiuso con la X mentre l\'IA pensa: la risposta tardiva non salva niente', async () => {
    let rispondi
    monta({ invoca: vi.fn(() => new Promise(r => { rispondi = r })) })
    await scrivi('due workout')
    await prepara()
    fireEvent.click(within(foglio()).getByRole('button', { name: 'Chiudi' }))
    rispondi(risposta())
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(leggiBozzaWorkout(ATLETA)).toBeNull()
  })
})

describe('FoglioPreparaWorkout · bozza vecchia', () => {
  it('tutte le date passate: solo «Ricomincia», che cancella e riparte dalla frase', async () => {
    bozzaSalvata([voce('2026-12-01', 'Lungo'), voce('2026-12-03', 'Ripetute')])
    monta()
    const f = foglio()
    expect(within(f).getByText(/già passat/)).toBeInTheDocument()
    expect(within(f).queryByRole('button', { name: /^Assegna/ })).toBeNull()
    expect(within(f).queryByRole('button', { name: 'Continua la bozza' })).toBeNull()
    await userEvent.click(within(f).getByRole('button', { name: 'Ricomincia' }))
    expect(leggiBozzaWorkout(ATLETA)).toBeNull()
    expect(campo()).toHaveValue('la frase di prima')
  })

  it('una richiesta nuova con una bozza già salvata: prima si sceglie', async () => {
    bozzaSalvata([voce('2026-12-11', 'Fartlek')])
    monta({ fraseIniziale: 'sabato un Hyrox' })
    const f = foglio()
    expect(within(f).getByText(/C'è già una bozza/)).toBeInTheDocument()
    await userEvent.click(within(f).getByRole('button', { name: 'Ricomincia' }))
    expect(leggiBozzaWorkout(ATLETA)).toBeNull()
    expect(campo()).toHaveValue('sabato un Hyrox')
  })

  it('«Continua la bozza» mostra quella salvata', async () => {
    bozzaSalvata([voce('2026-12-11', 'Fartlek')])
    monta({ fraseIniziale: 'sabato un Hyrox' })
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Continua la bozza' }))
    expect(within(foglio()).getByText('Fartlek')).toBeInTheDocument()
    expect(within(foglio()).getByRole('button', { name: 'Assegna 1 workout' })).toBeInTheDocument()
  })

  it('una voce nel passato, le altre no: lo dice e non si assegna finché non si cambia', async () => {
    bozzaSalvata([voce('2026-12-07', 'Ieri'), voce('2026-12-11', 'Fartlek')])
    monta()
    const f = foglio()
    expect(within(f).getByText('Giorno già passato: cambialo o toglilo')).toBeInTheDocument()
    expect(within(f).getByRole('button', { name: 'Assegna 2 workout' })).toBeDisabled()
    await userEvent.click(within(f).getByRole('button', { name: 'Togli Ieri (1 di 2)' }))
    expect(within(f).getByRole('button', { name: 'Assegna 1 workout' })).toBeEnabled()
  })
})

describe('FoglioPreparaWorkout · anteprima', () => {
  it('quello che il coach ha detto e non si ritrova: «Non ritrovo nel workout: 6 kg»', () => {
    bozzaSalvata([voce('2026-12-11', 'Zavorra', { frase: 'corsa 30 min con 6 kg' })])
    monta()
    expect(within(foglio()).getByText('Non ritrovo nel workout: 6 kg')).toBeInTheDocument()
  })

  it('dopo «Ritocca» l\'avviso guarda il workout corretto, non quello vecchio salvato', () => {
    // La voce porta ancora il `mancanti` di prima del ritocco, ma ora i 6 kg ci sono.
    const sections = { category: 'Hyrox', intensity: '5', blocks: [{ id: 1, type: 'For Time', params: { timecap: '20:00' },
      exercises: [{ id: 2, name: 'Wall Balls', reps: '20', kg: '6' }] }] }
    bozzaSalvata([voce('2026-12-11', 'Wall ball', { frase: '20 wall ball da 6 kg', sections, mancanti: ['6 kg'] })])
    monta()
    expect(within(foglio()).queryByText(/Non ritrovo nel workout/)).toBeNull()
  })

  it('due avvisi uguali si vedono tutti e due, senza chiavi doppie', () => {
    const errore = vi.spyOn(console, 'error').mockImplementation(() => {})
    bozzaSalvata([voce('2026-12-11', 'Fartlek')], { avvisi: ['Data corretta: venerdì 11 dic', 'Data corretta: venerdì 11 dic'] })
    monta()
    expect(within(foglio()).getAllByText('Data corretta: venerdì 11 dic')).toHaveLength(2)
    expect(errore.mock.calls.some(c => String(c[0]).includes('same key'))).toBe(false)
    errore.mockRestore()
  })

  it('«✨ tutto dall\'IA» non nasconde le aggiunte: si vedono tutte e due', () => {
    bozzaSalvata([voce('2026-12-11', 'Gambe', { frase: 'venerdì palestra', aggiunte: ['Squat 4×8', 'Affondi 3×10'] })])
    monta()
    const f = foglio()
    expect(within(f).getByText("✨ tutto dall'IA")).toBeInTheDocument()
    expect(within(f).getByText("✨ aggiunto dall'IA: Squat 4×8")).toBeInTheDocument()
    expect(within(f).getByText("✨ aggiunto dall'IA: Affondi 3×10")).toBeInTheDocument()
  })

  it('il giorno già occupato da un altro workout', () => {
    bozzaSalvata([voce('2026-12-11', 'Fartlek')])
    const assegnazioni = [
      { completed_date: '2026-12-11', workouts: { sections: { category: 'Gym' } } },
      { completed_date: '2026-12-11', workouts: { sections: { category: 'Event', isEvent: true } } },
    ]
    monta({ assegnazioni })
    expect(within(foglio()).getByText('Già 1 workout quel giorno')).toBeInTheDocument()
  })

  it('due voci della bozza nello stesso giorno: lo dice su tutte e due', () => {
    // 09/12/2026: «Già N workout» contava solo il database.
    bozzaSalvata([voce('2026-12-11', 'Primo'), voce('2026-12-11', 'Secondo'), voce('2026-12-12', 'Terzo')])
    monta()
    const voci = within(foglio()).getAllByRole('listitem', { name: /^Workout/ })
    expect(within(voci[0]).getByText('Stesso giorno di un altro workout della bozza')).toBeInTheDocument()
    expect(within(voci[1]).getByText('Stesso giorno di un altro workout della bozza')).toBeInTheDocument()
    expect(within(voci[2]).queryByText(/Stesso giorno/)).toBeNull()
  })

  it('tre voci nello stesso giorno, e uno già nel database: si dicono tutte e due le cose', () => {
    bozzaSalvata([voce('2026-12-11', 'Primo'), voce('2026-12-11', 'Secondo'), voce('2026-12-11', 'Terzo')])
    monta({ assegnazioni: [{ completed_date: '2026-12-11', workouts: { sections: { category: 'Gym' } } }] })
    const voci = within(foglio()).getAllByRole('listitem', { name: /^Workout/ })
    expect(within(voci[0]).getByText('Già 1 workout quel giorno')).toBeInTheDocument()
    expect(within(voci[1]).queryByText('Già 1 workout quel giorno')).toBeNull()
    for (const v of voci) expect(within(v).getByText('Stesso giorno di altri 2 workout della bozza')).toBeInTheDocument()
  })

  it('il riassunto del contenuto: la riga di ogni tratto', () => {
    bozzaSalvata([voce('2026-12-11', 'Fartlek')])
    monta()
    expect(within(foglio()).getByText(/30 min · Z2/)).toBeInTheDocument()
  })

  it('cambiare il giorno salva la bozza, toglie «giorno scelto dall\'IA» e riordina', async () => {
    bozzaSalvata([voce('2026-12-10', 'Primo', { giornoDaIA: true }), voce('2026-12-11', 'Secondo')])
    monta()
    const f = foglio()
    expect(within(f).getByText("✨ giorno scelto dall'IA")).toBeInTheDocument()
    await userEvent.click(within(f).getByRole('button', { name: 'Cambia il giorno di Primo (1 di 2)' }))
    await userEvent.click(screen.getByRole('button', { name: '17' }))
    expect(within(f).queryByText("✨ giorno scelto dall'IA")).toBeNull()
    const salvata = leggiBozzaWorkout(ATLETA)
    expect(salvata.voci.map(v => [v.nome, v.data, v.giornoDaIA])).toEqual([
      ['Secondo', '2026-12-11', false], ['Primo', '2026-12-17', false],
    ])
    expect(salvata.creata).toBe('2026-12-07T09:00:00.000Z')
  })

  it('un giorno fuori dai limiti non si prende: lo dice e la bozza resta com\'era', async () => {
    bozzaSalvata([voce('2026-12-10', 'Primo')])
    monta()
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Cambia il giorno di Primo (1 di 1)' }))
    await userEvent.click(screen.getByRole('button', { name: '7' }))
    expect(await screen.findByText(/Scegli un giorno fra oggi e/)).toBeInTheDocument()
    expect(leggiBozzaWorkout(ATLETA).voci[0].data).toBe('2026-12-10')
  })

  it('«Ritocca» porta al builder su quella voce', async () => {
    bozzaSalvata([voce('2026-12-10', 'Primo'), voce('2026-12-11', 'Secondo')])
    monta()
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Ritocca Secondo (2 di 2)' }))
    expect(screen.getByTestId('dove')).toHaveTextContent(`/create?bozza_workout=${ATLETA}&voce=1`)
  })

  it('«Ritocca» segna la voce di cronologia: tornando indietro c\'è `preparaWorkout`', async () => {
    bozzaSalvata([voce('2026-12-10', 'Primo')])
    // Una voce di cronologia che non è la prima (`key !== 'default'`), come nell'app.
    function Inizio() {
      const vai = useNavigate()
      useEffect(() => { vai('/scheda') }, [vai])
      return null
    }
    function Scheda() {
      const l = useLocation()
      return (<>
        <p data-testid="stato">{JSON.stringify(l.state)}</p>
        <FoglioPreparaWorkout athleteId={ATLETA} oggi={OGGI} onChiudi={() => {}} servizi={{ invoca: vi.fn() }} />
      </>)
    }
    function Builder() {
      const vai = useNavigate()
      return <button type="button" onClick={() => vai(-1)}>Torna</button>
    }
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Inizio />} />
          <Route path="/scheda" element={<Scheda />} />
          <Route path="/create" element={<Builder />} />
        </Routes>
      </MemoryRouter>,
    )
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Ritocca Primo (1 di 1)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna' }))
    expect(await screen.findByTestId('stato')).toHaveTextContent(`"preparaWorkout":"${ATLETA}"`)
  })
})

describe('FoglioPreparaWorkout · assegnare', () => {
  it('«Assegna N workout» passa da assegnaSettimana col deposito di Prepara, poi chiude e avvisa', async () => {
    assegna.mockResolvedValue({ creati: 2, errori: [], rimaste: [] })
    const { onChiudi, onAssegnata } = monta()
    await scrivi('due workout')
    await prepara()
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Assegna 2 workout' }))
    await waitFor(() => expect(assegna).toHaveBeenCalledTimes(1))
    const [client, atleta, voci, deposito] = assegna.mock.calls[0]
    expect(client).toBe(finto.supabase)
    expect(atleta).toBe(ATLETA)
    expect(voci.map(v => v.data)).toEqual(['2026-12-09', '2026-12-10'])
    expect(deposito).toBe(DEPOSITO_WORKOUT)
    await waitFor(() => expect(onAssegnata).toHaveBeenCalledWith(expect.objectContaining({ creati: 2, errori: [] })))
    expect(onChiudi).toHaveBeenCalled()
  })

  it('un errore a metà: resta aperto con le voci rimaste e lo dice', async () => {
    bozzaSalvata([voce('2026-12-10', 'Primo'), voce('2026-12-11', 'Secondo')])
    assegna.mockImplementation(async (_s, atleta) => {
      const b = leggiBozzaWorkout(atleta)
      salvaBozzaWorkout(atleta, { ...b, voci: [b.voci[1]] })
      return { creati: 1, errori: ['Secondo: rete assente'], rimaste: [b.voci[1]] }
    })
    const { onChiudi, onAssegnata } = monta()
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Assegna 2 workout' }))
    expect(await screen.findByText(/Secondo: rete assente/)).toBeInTheDocument()
    expect(onAssegnata).toHaveBeenCalledWith(expect.objectContaining({ creati: 1, errori: ['Secondo: rete assente'] }))
    expect(onChiudi).not.toHaveBeenCalled()
    expect(within(foglio()).queryByText('Primo')).toBeNull()
    expect(within(foglio()).getByRole('button', { name: 'Assegna 1 workout' })).toBeInTheDocument()
  })
})
