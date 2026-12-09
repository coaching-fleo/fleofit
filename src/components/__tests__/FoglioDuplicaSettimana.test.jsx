import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { leggiBozza, salvaBozza, cancellaBozza } from '../../lib/bozzaSettimana'

// Perché questi test esistono
// ────────────────────────────
// Il foglio «Duplica settimana con IA» è il punto in cui la risposta dell'IA
// diventa una settimana vera per un atleta. Deve reggere:
//  1. il coach vede com'è andata la settimana di partenza («Saltato» compreso);
//  2. senza frase non si chiama l'IA: copia identica;
//  3. le mosse fatte e quelle scartate si vedono TUTTE, le scartate col motivo
//     (anti-obiettivo del design: niente di scartato in silenzio);
//  4. un'IA che non risponde, o la funzione vecchia ancora pubblicata, lascia
//     la copia identica e lo dice;
//  5. «Assegna settimana» passa da `assegnaSettimana`, e solo da lì.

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

const FoglioDuplicaSettimana = (await import('../FoglioDuplicaSettimana')).default
const { descriviMossa } = await import('../../lib/mosseSettimana')
const { copiaVoci, vociSettimana } = await import('../../lib/duplicaSettimana')

const ATLETA = 'at-sara'
const lunedi = new Date(2026, 10, 23) // lun 23/11/2026: la settimana è passata

const riga = (id, data, titolo, sections, extra = {}) => ({
  id, completed_date: data, status: 'pending', notes: '',
  workouts: { id: `w-${id}`, title: titolo, sections, coach_notes: '' }, ...extra,
})

// L'esempio di Sara: lungo fatto, ripetute fatte con nota, fartlek saltato, più una gara.
const sara = () => [
  riga('a1', '2026-11-23', 'Lungo · CL 90′ @6',
    { category: 'Running', steps: [{ id: 0.1, type: 'run', duration: '90 min', pace: 'Z2', intensity: '5' }] },
    { status: 'completed', notes: '[RPE: 7/10]\n' }),
  riga('a2', '2026-11-25', 'Ripetute · RIP 54′ @8',
    { category: 'Running', steps: [{ id: 0.2, type: 'run', duration: '10 min', pace: 'Z3', intensity: '7' }] },
    { status: 'completed', notes: '[RPE: 9/10]\nultime due a fatica' }),
  riga('a3', '2026-11-29', 'Fartlek',
    { category: 'Running', steps: [{ id: 0.4, type: 'run', duration: '40 min', pace: 'Z3', intensity: '6' }] }),
  riga('ev', '2026-11-28', 'Gara', { category: 'Event', isEvent: true }),
]

function Dove() {
  const l = useLocation()
  return <p data-testid="dove">{l.pathname}{l.search}</p>
}

function monta(props = {}) {
  const onChiudi = vi.fn()
  const onAssegnata = vi.fn()
  const { unmount } = montaPagina(
    <Routes>
      <Route path="/" element={
        <FoglioDuplicaSettimana athleteId={ATLETA} nome="Sara" assegnazioni={sara()} lunedi={lunedi}
          oggi={new Date(2026, 10, 25)}
          onChiudi={onChiudi} onAssegnata={onAssegnata} {...props} />
      } />
      <Route path="/create" element={<Dove />} />
    </Routes>,
    { role: 'admin' },
  )
  return { onChiudi, onAssegnata, smonta: unmount }
}

const foglio = () => screen.getByRole('dialog', { name: 'Duplica settimana' })
const prepara = () => userEvent.click(within(foglio()).getByRole('button', { name: 'Prepara la bozza' }))
const scrivi = (testo) => userEvent.type(within(foglio()).getByRole('textbox', { name: 'Cosa cambiare' }), testo)

beforeEach(() => {
  cancellaBozza(ATLETA)
  finto.supabase.functions.invoke.mockReset()
  finto.supabase.functions.invoke.mockResolvedValue({ data: null, error: null })
  assegna.mockReset()
})

describe('FoglioDuplicaSettimana · partenza', () => {
  it('mostra com\'è andata la settimana: fatto con RPE e nota, il fartlek saltato, niente gara', () => {
    monta()
    const f = foglio()
    expect(within(f).getByText(/dal lun 23 nov al dom 29 nov/i)).toBeInTheDocument()
    expect(within(f).getByText('Fatto · RPE 7')).toBeInTheDocument()
    expect(within(f).getByText('Fatto · RPE 9 · "ultime due a fatica"')).toBeInTheDocument()
    const fartlek = within(f).getByText('Fartlek').closest('li')
    expect(within(fartlek).getByText('Saltato')).toBeInTheDocument()
    expect(within(f).queryByText('Gara')).toBeNull()
    expect(within(f).getByRole('textbox', { name: 'Cosa cambiare' }))
      .toHaveAttribute('placeholder', 'Es. +10% di intensità, mercoledì la slitta diventa burpees')
  })

  it('settimana senza workout: lo dice e non c\'è nessun bottone', () => {
    monta({ assegnazioni: [riga('ev', '2026-11-28', 'Gara', { category: 'Event', isEvent: true })] })
    expect(within(foglio()).getByText('Niente da copiare in questa settimana')).toBeInTheDocument()
    expect(within(foglio()).queryByRole('button', { name: 'Prepara la bozza' })).toBeNull()
    expect(within(foglio()).queryByRole('button', { name: 'Assegna settimana' })).toBeNull()
  })
})

describe('FoglioDuplicaSettimana · la bozza', () => {
  it('frase vuota: nessuna chiamata all\'IA e anteprima identica, salvata sul dispositivo', async () => {
    monta()
    await prepara()
    const f = foglio()
    expect(await within(f).findByRole('button', { name: 'Assegna settimana' })).toBeInTheDocument()
    expect(finto.supabase.functions.invoke).not.toHaveBeenCalled()
    expect(within(f).getByText('Lungo')).toBeInTheDocument()
    expect(within(f).getByText('Ripetute')).toBeInTheDocument()
    expect(within(f).getByText('Fartlek')).toBeInTheDocument()
    const salvata = leggiBozza(ATLETA)
    expect(salvata.daLunedi).toBe('2026-11-23')
    expect(salvata.voci.map(v => v.data)).toEqual(['2026-11-30', '2026-12-02', '2026-12-06'])
    expect(salvata.voci[0].sections.steps[0].duration).toBe('90 min')
  })

  it('con la frase chiede le mosse, e mostra la fatta e la scartata col motivo', async () => {
    const mosse = [
      { tipo: 'valore', giorno: 0, blocco: 0, campo: 'duration', percento: 10 },
      { tipo: 'valore', giorno: 3, blocco: 0, campo: 'duration', percento: 10 },
    ]
    finto.supabase.functions.invoke.mockResolvedValue({ data: { modo: 'mosse', mosse, troncate: 0 }, error: null })
    monta()
    await scrivi('+10% sul lungo e anche giovedì')
    await prepara()
    const f = foglio()
    await within(f).findByRole('button', { name: 'Assegna settimana' })

    expect(finto.supabase.functions.invoke).toHaveBeenCalledTimes(1)
    const [nome, { body }] = finto.supabase.functions.invoke.mock.calls[0]
    expect(nome).toBe('ai-workout')
    expect(body.modo).toBe('mosse')
    expect(body.prompt).toBe('+10% sul lungo e anche giovedì')
    expect(body.settimana.map(s => s.giorno)).toEqual([0, 2, 6])
    expect(body.settimana[0].categoria).toBe('Running')
    // Senza id (come `fasiPerIA`), e senza `seduta`: un workout per giorno.
    expect(body.settimana[0].contenuto[0]).toEqual({ type: 'run', duration: '90 min', pace: 'Z2', intensity: '5' })
    expect(body.settimana.some(s => 'seduta' in s)).toBe(false)

    const copia = copiaVoci(vociSettimana(sara(), lunedi))
    expect(within(f).getByText(descriviMossa(mosse[0], copia))).toBeInTheDocument()
    const scartate = within(f).getByRole('region', { name: 'Modifiche non fatte' })
    expect(within(scartate).getByText(/Gio: nessun workout quel giorno/)).toBeInTheDocument()
    expect(leggiBozza(ATLETA).voci[0].sections.steps[0].duration).toBe('99 min')
  })

  it('l\'IA risponde con un errore: copia identica e l\'avviso', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: { error: 'quota finita' }, error: null })
    monta()
    await scrivi('+10% di intensità')
    await prepara()
    const f = foglio()
    expect(await within(f).findByText("L'IA non ha risposto: copia senza modifiche")).toBeInTheDocument()
    expect(leggiBozza(ATLETA).voci[0].sections.steps[0].duration).toBe('90 min')
    expect(within(f).getByRole('button', { name: 'Assegna settimana' })).toBeInTheDocument()
  })

  it('il 403 ia_non_abilitata ha la sua frase, e la copia resta identica', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ error: 'ia_non_abilitata' }) } } })
    monta()
    await scrivi('+10% di intensità')
    await prepara()
    const f = foglio()
    expect(await within(f).findByText("L'IA si attiva quando il tuo profilo è abilitato. Ti scriviamo noi.")).toBeInTheDocument()
    expect(within(f).queryByText("L'IA non ha risposto: copia senza modifiche")).toBeNull()
    expect(leggiBozza(ATLETA).voci[0].sections.steps[0].duration).toBe('90 min')
  })

  it('la funzione vecchia (risposta senza `modo: mosse`) vale come un errore', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: { blocks: [{ type: 'EMOM' }] }, error: null })
    monta()
    await scrivi('+10% di intensità')
    await prepara()
    expect(await within(foglio()).findByText("L'IA non ha risposto: copia senza modifiche")).toBeInTheDocument()
  })

  it('mosse tagliate dal server: lo dice con il numero', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: { modo: 'mosse', mosse: [], troncate: 4 }, error: null })
    monta()
    await scrivi('cambia tutto')
    await prepara()
    expect(await within(foglio()).findByText("L'IA ha proposto troppe modifiche: 4 non sono state applicate")).toBeInTheDocument()
  })

  it('«Annulla» durante l\'attesa torna alla partenza e la risposta tardiva non conta', async () => {
    let rispondi
    finto.supabase.functions.invoke.mockReturnValue(new Promise(r => { rispondi = r }))
    monta()
    await scrivi('+10%')
    await prepara()
    const f = foglio()
    expect(within(f).getByText('Sto preparando la settimana…')).toBeInTheDocument()
    await userEvent.click(within(f).getByRole('button', { name: 'Annulla' }))
    expect(within(f).getByRole('button', { name: 'Prepara la bozza' })).toBeInTheDocument()
    rispondi({ data: { modo: 'mosse', mosse: [], troncate: 0 }, error: null })
    await new Promise(r => setTimeout(r, 0))
    expect(within(f).queryByRole('button', { name: 'Assegna settimana' })).toBeNull()
    expect(leggiBozza(ATLETA)).toBeNull()
  })

  it('chiuso con la X mentre l\'IA pensa: la risposta tardiva non salva niente', async () => {
    let rispondi
    finto.supabase.functions.invoke.mockReturnValue(new Promise(r => { rispondi = r }))
    monta()
    await scrivi('+10%')
    await prepara()
    // La risposta arriva DURANTE l'uscita animata, prima di `onChiudi` (che
    // parte da un timer): tocco sincrono, risposta, solo microtask.
    fireEvent.click(within(foglio()).getByRole('button', { name: 'Chiudi' }))
    rispondi({ data: { modo: 'mosse', mosse: [], troncate: 0 }, error: null })
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(leggiBozza(ATLETA)).toBeNull()
  })

  it('smontato mentre l\'IA pensa: la risposta tardiva non salva niente', async () => {
    let rispondi
    finto.supabase.functions.invoke.mockReturnValue(new Promise(r => { rispondi = r }))
    const { smonta } = monta()
    await scrivi('+10%')
    await prepara()
    smonta()
    rispondi({ data: { modo: 'mosse', mosse: [], troncate: 0 }, error: null })
    await new Promise(r => setTimeout(r, 0))
    expect(leggiBozza(ATLETA)).toBeNull()
  })

  it('riaperto con una bozza salvata riparte dall\'anteprima', () => {
    const voci = copiaVoci(vociSettimana(sara(), lunedi))
    salvaBozza(ATLETA, { daLunedi: '2026-11-23', voci, fatte: [], scartate: [], troncate: 0 })
    // `oggi` fisso: con la data vera, dopo il 6/12/2026 la settimana d'arrivo sarebbe passata.
    monta({ oggi: new Date(2026, 11, 1) })
    expect(within(foglio()).getByRole('button', { name: 'Assegna settimana' })).toBeInTheDocument()
  })

  it('«Ritocca» porta al builder su quella voce', async () => {
    monta()
    await prepara()
    const ritocca = await within(foglio()).findAllByRole('button', { name: /^Ritocca/ })
    await userEvent.click(ritocca[1])
    expect(screen.getByTestId('dove')).toHaveTextContent(`/create?bozza_settimana=${ATLETA}&voce=1`)
  })

  it('«Annulla» nell\'anteprima cancella la bozza e chiude', async () => {
    const { onChiudi } = monta()
    await prepara()
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Annulla' }))
    expect(leggiBozza(ATLETA)).toBeNull()
    expect(onChiudi).toHaveBeenCalled()
  })

  it('l\'anteprima avvisa dei giorni d\'arrivo già occupati', async () => {
    const conOccupato = [...sara(), riga('x', '2026-11-30', 'Già lì', { category: 'Running', steps: [] })]
    monta({ assegnazioni: conOccupato })
    await prepara()
    expect(await within(foglio()).findByText('Lunedì ha già 1 workout')).toBeInTheDocument()
  })
})

describe('FoglioDuplicaSettimana · assegnare', () => {
  it('«Assegna settimana» chiama assegnaSettimana con le voci, poi chiude e avvisa', async () => {
    assegna.mockResolvedValue({ creati: 3, errori: [], rimaste: [] })
    const { onChiudi, onAssegnata } = monta()
    await prepara()
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Assegna settimana' }))
    await waitFor(() => expect(assegna).toHaveBeenCalledTimes(1))
    const [client, atleta, voci] = assegna.mock.calls[0]
    expect(client).toBe(finto.supabase)
    expect(atleta).toBe(ATLETA)
    expect(voci.map(v => v.data)).toEqual(['2026-11-30', '2026-12-02', '2026-12-06'])
    await waitFor(() => expect(onAssegnata).toHaveBeenCalled())
    expect(onChiudi).toHaveBeenCalled()
  })

  it('mentre assegna non si chiude: la X è spenta', async () => {
    let finisci
    assegna.mockReturnValue(new Promise(r => { finisci = r }))
    const { onChiudi } = monta()
    await prepara()
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Assegna settimana' }))
    const x = within(foglio()).getByRole('button', { name: 'Chiudi' })
    expect(x).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await new Promise(r => setTimeout(r, 350))
    expect(onChiudi).not.toHaveBeenCalled()
    finisci({ creati: 3, errori: [], rimaste: [] })
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
  })

  it('un errore a metà: resta aperto con le voci rimaste e lo dice', async () => {
    assegna.mockImplementation(async (_s, atleta) => {
      const b = leggiBozza(atleta)
      salvaBozza(atleta, { ...b, voci: [b.voci[2]] })
      return { creati: 2, errori: ['Fartlek: rete assente'], rimaste: [b.voci[2]] }
    })
    const { onChiudi, onAssegnata } = monta()
    await prepara()
    await userEvent.click(await within(foglio()).findByRole('button', { name: 'Assegna settimana' }))
    expect(await screen.findByText(/Fartlek: rete assente/)).toBeInTheDocument()
    expect(onAssegnata).toHaveBeenCalled() // due sono stati creati: la scheda rilegge
    expect(onChiudi).not.toHaveBeenCalled()
    expect(within(foglio()).queryByText('Lungo')).toBeNull()
    expect(within(foglio()).getByText('Fartlek')).toBeInTheDocument()
  })
})

// ─── Revisione finale (06/12/2026) ─────────────────────────────────────────

describe('FoglioDuplicaSettimana · revisione finale', () => {
  // Un allenamento libero segnato dall'atleta: contenuto nella nota, nessuna descrizione del coach.
  const conLibero = () => [...sara(),
    riga('lib', '2026-11-24', 'Allenamento libero · mar 24 nov', { category: 'Custom', isAutonomous: true },
      { status: 'completed', notes: '[RPE: 6/10]\nCorsetta di 40 minuti' })]

  it('l\'allenamento libero dell\'atleta si vede in «Com\'è andata» ma non finisce nella bozza', async () => {
    monta({ assegnazioni: conLibero() })
    const f = foglio()
    const libero = within(f).getByText('Allenamento libero · mar 24 nov').closest('li')
    expect(within(libero).getByText(/Corsetta di 40 minuti/)).toBeInTheDocument()
    expect(within(libero).getByText('Non si copia')).toBeInTheDocument()
    await prepara()
    await within(f).findByRole('button', { name: 'Assegna settimana' })
    expect(leggiBozza(ATLETA).voci.map(v => v.data)).toEqual(['2026-11-30', '2026-12-02', '2026-12-06'])
    expect(within(f).queryByText('Titolo automatico')).toBeNull()
  })

  it('«Togli» leva una voce dalla bozza (salvata); tolte tutte, «Assegna settimana» è spento', async () => {
    monta()
    await prepara()
    const f = foglio()
    await within(f).findByRole('button', { name: 'Assegna settimana' })
    await userEvent.click(within(f).getByRole('button', { name: 'Togli Ripetute' }))
    expect(within(f).queryByText('Ripetute')).toBeNull()
    expect(leggiBozza(ATLETA).voci.map(v => v.nome)).toEqual(['Lungo', 'Fartlek'])
    await userEvent.click(within(f).getByRole('button', { name: 'Togli Lungo' }))
    await userEvent.click(within(f).getByRole('button', { name: 'Togli Fartlek' }))
    expect(leggiBozza(ATLETA).voci).toEqual([])
    expect(within(f).getByRole('button', { name: 'Assegna settimana' })).toBeDisabled()
  })

  it('una frase che non produce mosse lo dice: copia identica', async () => {
    finto.supabase.functions.invoke.mockResolvedValue({ data: { modo: 'mosse', mosse: [], troncate: 0 }, error: null })
    monta()
    await scrivi('fai tu')
    await prepara()
    expect(await within(foglio()).findByText("L'IA non ha trovato niente da cambiare: copia identica")).toBeInTheDocument()
  })

  it('una bozza di un\'altra settimana non si mostra in silenzio: «Continua la bozza» o «Ricomincia»', async () => {
    // Bozza preparata dalla settimana del 16/11 (arrivo 23–29/11), oggi è il 20/11: si può ancora assegnare.
    const voci = copiaVoci(vociSettimana(sara(), lunedi)).map(v => ({ ...v, nome: `${v.nome} vecchio` }))
    salvaBozza(ATLETA, { daLunedi: '2026-11-16', voci, fatte: [], scartate: [], troncate: 0, avvisi: [] })
    monta({ oggi: new Date(2026, 10, 20) })
    const f = foglio()
    expect(within(f).getByText(/C'è una bozza salvata per un'altra settimana/)).toBeInTheDocument()
    expect(within(f).queryByRole('button', { name: 'Assegna settimana' })).toBeNull()
    await userEvent.click(within(f).getByRole('button', { name: 'Continua la bozza' }))
    expect(within(f).getByRole('button', { name: 'Assegna settimana' })).toBeInTheDocument()
    expect(within(f).getByText('Lungo vecchio')).toBeInTheDocument()
  })

  it('«Ricomincia» cancella la bozza e riparte dalla settimana toccata', async () => {
    const voci = copiaVoci(vociSettimana(sara(), lunedi))
    salvaBozza(ATLETA, { daLunedi: '2026-11-16', voci, fatte: [], scartate: [], troncate: 0, avvisi: [] })
    monta({ oggi: new Date(2026, 10, 20) })
    const f = foglio()
    await userEvent.click(within(f).getByRole('button', { name: 'Ricomincia' }))
    expect(leggiBozza(ATLETA)).toBeNull()
    expect(within(f).getByRole('button', { name: 'Prepara la bozza' })).toBeInTheDocument()
    expect(within(f).getByText(/dal lun 23 nov al dom 29 nov/i)).toBeInTheDocument()
  })

  it('una bozza per una settimana già passata non si può continuare: solo «Ricomincia»', () => {
    const voci = copiaVoci(vociSettimana(sara(), lunedi))
    // Arrivo 30/11–6/12, oggi è il 10/12: anche se è la settimana toccata, è scaduta.
    salvaBozza(ATLETA, { daLunedi: '2026-11-23', voci, fatte: [], scartate: [], troncate: 0, avvisi: [] })
    monta({ oggi: new Date(2026, 11, 10) })
    const f = foglio()
    expect(within(f).getByText(/già passata/)).toBeInTheDocument()
    expect(within(f).queryByRole('button', { name: 'Continua la bozza' })).toBeNull()
    expect(within(f).queryByRole('button', { name: 'Assegna settimana' })).toBeNull()
    expect(within(f).getByRole('button', { name: 'Ricomincia' })).toBeInTheDocument()
  })
})

describe('FoglioDuplicaSettimana · la settimana di arrivo', () => {
  const arrivo = () => within(foglio()).getByRole('group', { name: 'Settimana di arrivo' })

  it('parte dalla settimana dopo e il coach può spostarla più avanti', async () => {
    monta()
    expect(within(arrivo()).getByText('30 nov – 6 dic')).toBeInTheDocument()
    expect(within(arrivo()).getByText('la settimana prossima')).toBeInTheDocument()
    await userEvent.click(within(arrivo()).getByRole('button', { name: 'Settimana successiva' }))
    expect(within(arrivo()).getByText('7 – 13 dic')).toBeInTheDocument()
    expect(within(arrivo()).getByText('fra 2 settimane')).toBeInTheDocument()
    await prepara()
    await within(foglio()).findByRole('button', { name: 'Assegna settimana' })
    const salvata = leggiBozza(ATLETA)
    expect(salvata.daLunedi).toBe('2026-11-23')
    expect(salvata.aLunedi).toBe('2026-12-07')
    expect(salvata.voci.map(v => v.data)).toEqual(['2026-12-07', '2026-12-09', '2026-12-13'])
  })

  it('non va prima della settimana in corso, né sulla settimana di partenza', async () => {
    // Oggi è il 9/12: copiare la settimana del 23/11 nel passato non avrebbe senso.
    monta({ oggi: new Date(2026, 11, 9) })
    expect(within(arrivo()).getByText('7 – 13 dic')).toBeInTheDocument()
    expect(within(arrivo()).getByText('questa settimana')).toBeInTheDocument()
    expect(within(arrivo()).getByRole('button', { name: 'Settimana precedente' })).toBeDisabled()
  })

  it('i giorni già occupati si contano nella settimana scelta', async () => {
    const conOccupato = [...sara(), riga('x', '2026-12-07', 'Già lì', { category: 'Running', steps: [] })]
    monta({ assegnazioni: conOccupato })
    await prepara()
    await within(foglio()).findByRole('button', { name: 'Assegna settimana' })
    expect(within(foglio()).queryByText('Lunedì ha già 1 workout')).not.toBeInTheDocument()
    await userEvent.click(within(foglio()).getByRole('button', { name: 'Annulla' }))
    cancellaBozza(ATLETA)
  })

  it('con la settimana più avanti, il giorno già occupato là si vede', async () => {
    const conOccupato = [...sara(), riga('x', '2026-12-07', 'Già lì', { category: 'Running', steps: [] })]
    monta({ assegnazioni: conOccupato })
    await userEvent.click(within(arrivo()).getByRole('button', { name: 'Settimana successiva' }))
    await prepara()
    expect(await within(foglio()).findByText('Lunedì ha già 1 workout')).toBeInTheDocument()
  })

  it('una bozza vecchia senza `aLunedi` vale per la settimana dopo la partenza', () => {
    const voci = copiaVoci(vociSettimana(sara(), lunedi))
    salvaBozza(ATLETA, { daLunedi: '2026-11-23', voci, fatte: [], scartate: [], troncate: 0, avvisi: [] })
    monta({ oggi: new Date(2026, 11, 1) })
    expect(within(foglio()).getByRole('button', { name: 'Assegna settimana' })).toBeInTheDocument()
  })

  it('una bozza per una settimana scelta più avanti non è scaduta finché quella settimana non è passata', () => {
    const voci = copiaVoci(vociSettimana(sara(), lunedi), 3)
    salvaBozza(ATLETA, { daLunedi: '2026-11-23', aLunedi: '2026-12-14', voci, fatte: [], scartate: [], troncate: 0, avvisi: [] })
    // Il 10/12 la settimana dopo la partenza (30/11–6/12) è passata, ma quella scelta (14–20/12) no.
    monta({ oggi: new Date(2026, 11, 10) })
    expect(within(foglio()).queryByText(/già passata/)).not.toBeInTheDocument()
  })
})
