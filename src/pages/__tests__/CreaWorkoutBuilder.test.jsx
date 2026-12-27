import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AvvisoHost } from '../../components/AvvisoAnnulla'
import { CARTA_MODALE } from '../../lib/stiliCard'
import { format } from 'date-fns'
import { etichettaData } from '../../lib/etichettaData'

// Perché questi test esistono
// ────────────────────────────
// Il redesign del builder (27/08/2026) cambia tre cose che possono rompersi in
// silenzio, cioè senza un errore a schermo:
//
//   1. il riepilogo in cima allo step 2, che è l'unica cosa che il builder
//      AFFERMA da sé — se smette di seguire i blocchi, dice un numero falso;
//   2. il passaggio fra i due passi, ora che nome e data vivono SOLO nel primo:
//      se il ritorno si perde, un workout in modifica non è più rinominabile;
//   3. il righello (prima gli Stepper) al posto delle rotelle, che deve scrivere lo stesso
//      identico vocabolario di prima ("20", "9 kg") dentro
//      workouts.sections.blocks[].exercises — il database è condiviso con la
//      web app in produzione (CLAUDE.md §1.1), e un formato nuovo lì dentro non
//      darebbe alcun errore: darebbe una scheda che l'altra app legge storta.

// Ogni prova monta il builder intero (2–4 secondi da sola): con tutta la suite insieme,
// su un computer carico, i 5 secondi di serie non bastano.
vi.setConfig({ testTimeout: 30000 })

const workoutStorici = [{
  date: '2026-08-20',
  sections: { blocks: [{ type: 'AMRAP', exercises: [{ name: 'Wall Balls', reps: '15', kg: '6', intensity: '7' }] }] },
}]

vi.mock('../../supabaseClient', () => {
  const catena = {
    select: () => catena,
    eq: () => catena,
    order: () => catena,
    limit: () => Promise.resolve({ data: workoutStorici, error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  }
  return {
    supabase: {
      from: () => catena,
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
    },
  }
})

const CreateWorkout = (await import('../CreateWorkout')).default

// Dal 12/10/2026 un blocco scelto nel picker chiede prima i suoi numeri, e
// entra nella lista solo con «Aggiungi blocco» in fondo al foglio. La conferma
// passa dall'uscita animata del foglio: si aspetta che sia sceso.
async function confermaBlocco() {
  const nelFoglio = () => screen.queryAllByRole('button', { name: 'Aggiungi blocco' })
    .filter(b => b.closest('[role="dialog"]'))
  await userEvent.click(nelFoglio()[0])
  await waitFor(() => expect(nelFoglio()).toHaveLength(0))
}


const monta = () => render(<MemoryRouter><CreateWorkout /></MemoryRouter>)

// Dal 26/11/2026 il tocco sulla categoria porta già al passo 2, e il nome si
// scrive nel foglio «Nome e data» che si apre dalla testata.
async function alPasso2(nome) {
  monta()
  await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
  if (nome) await scriviNome(nome)
}

async function scriviNome(nome) {
  await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
  await userEvent.type(screen.getByLabelText('Nome del workout'), nome)
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Nome e data' })).getByRole('button', { name: 'Fatto' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nome e data' })).not.toBeInTheDocument())
}

const INVITO = 'Tocca per iniziare. Nome e data li cambi dopo, se servono.'

async function aggiungiBlocco(tipo) {
  await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
  await userEvent.click(screen.getByText(tipo))
  await confermaBlocco()
}

/** Il valore di una cella del riepilogo, letto dalla sua etichetta.
 *  ⚠️ Scoped al riepilogo: «Durata» è anche l'etichetta di una misura. */
/**
 * ⚠️ Aspetta due frame. Lo scorrimento passa da `requestAnimationFrame`, che
 * NON è un timer: senza questa attesa, un `expect(scorso).not.toHaveBeenCalled()`
 * gira prima che il frame scatti e passa qualunque cosa faccia il codice.
 * Verificato per mutazione il 27/08/2026 — il test negativo era vuoto.
 */
const dueFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))

const cella = (etichetta) => {
  const riepilogo = document.querySelector('[data-riepilogo]')
  return within(riepilogo).getByText(etichetta).parentElement.textContent.replace(etichetta, '')
}

/** Il numero grande del foglio misure, per la misura aperta. */
const valore = (etichetta) => document.querySelector(`[data-valore-di="${etichetta}"]`).textContent

// ⚠️ La spia va su HTMLElement.prototype, non su Element.prototype: jsdom non
// implementa scrollIntoView e `src/test/setup.js` lo rimpiazza **lì**, quindi
// una spia su Element resta più in basso nella catena e non viene mai chiamata.
// Verificato: il test passava senza accorgersi di niente.
const scorso = vi.fn()
beforeEach(() => {
  localStorage.clear()
  scorso.mockClear()
  window.HTMLElement.prototype.scrollIntoView = scorso
})

describe('lo step 1 fa una domanda sola', () => {
  it('non ha più nome, data né bottone: solo la domanda e le card', () => {
    monta()
    expect(screen.getByText(INVITO)).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome del workout')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Costruisci l'allenamento/ })).not.toBeInTheDocument()
  })

  it('il tocco su una card porta al passo 2 con quella categoria', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Corsa/ }))
    expect(screen.getByRole('button', { name: /Aggiungi la prima fase/ })).toBeInTheDocument()
    expect(screen.queryByText(INVITO)).not.toBeInTheDocument()
  })

  it('il nome è facoltativo anche per Hyrox: si prosegue senza', async () => {
    await alPasso2()
    expect(screen.queryByText(/Serve un nome/)).not.toBeInTheDocument()
    expect(document.querySelector('[data-riepilogo]')).toBeInTheDocument()
  })

  it('senza nome la testata mostra un nome dai blocchi, e il codice li segue', async () => {
    // Senza blocchi non c'è ancora niente da cui ricavare un nome.
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
    expect(screen.getByLabelText('Nome del workout')).toHaveAttribute('placeholder', 'Facoltativo · lo scelgo dai blocchi')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nome e data' })).getByRole('button', { name: 'Fatto' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nome e data' })).not.toBeInTheDocument())
    const testata = () => screen.getByRole('button', { name: 'Modifica nome e data' })

    await aggiungiBlocco('EMOM')                 // 1:00 × 10 round, vuoto
    expect(testata()).toHaveTextContent(/EMOM/)
    expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 10′')

    await aggiungiBlocco('AMRAP')                // + 10:00
    expect(document.querySelector('[data-codice]')).toHaveTextContent('EM+AM 20′')
  })

  it('un nome scritto resta, e il codice lo segue comunque', async () => {
    await alPasso2('Gambe dure')
    await aggiungiBlocco('AMRAP')
    expect(screen.getByRole('button', { name: 'Modifica nome e data' })).toHaveTextContent('Gambe dure')
    expect(document.querySelector('[data-codice]')).toHaveTextContent('AM 10′')
  })

  it('«Custom» non ha bisogno di un nome: se ne genera uno dalla data', async () => {
    // CLAUDE.md §5: il titolo è facoltativo SOLO nel flusso Custom, e
    // workoutTitle.js ne genera uno. Il bottone deve saperlo.
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Custom/ }))
    expect(screen.queryByText(/Serve un nome/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Modifica nome e data' })).toHaveTextContent(/Allenamento libero/)
  })

  it('la categoria scelta è dichiarata, non solo colorata, quando si torna qui', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Corsa/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    expect(screen.getByRole('button', { name: /Corsa/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Hyrox/ })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('nome e data restano raggiungibili dal passo 2', () => {
  // ⚠️ Non è un dettaglio: al passo 2 il campo non esiste più. Senza questo
  // ritorno, un workout aperto in modifica non sarebbe più rinominabile.
  it('la testata apre il foglio, e il nome scritto resta', async () => {
    await alPasso2('Hyrox Strength #1')
    expect(screen.queryByLabelText('Nome del workout')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Modifica nome e data' })).toHaveTextContent('Hyrox Strength #1')

    await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
    expect(screen.getByLabelText('Nome del workout')).toHaveValue('Hyrox Strength #1')
    // Si resta al passo 2: il foglio sta sopra al builder, non lo sostituisce.
    expect(document.querySelector('[data-riepilogo]')).toBeInTheDocument()
  })

  it('la pillola della data dice il giorno, e apre lo stesso foglio', async () => {
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: etichettaData(format(new Date(), 'yyyy-MM-dd')) }))
    expect(screen.getByRole('dialog', { name: 'Nome e data' })).toBeInTheDocument()
  })

  it('dal calendario la pillola porta quel giorno', async () => {
    render(<MemoryRouter initialEntries={['/create?date=2026-12-01']}><CreateWorkout /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    expect(screen.getByRole('button', { name: etichettaData('2026-12-01') })).toBeInTheDocument()
  })

  it('la pillola della categoria riporta alle card', async () => {
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: 'Cambia categoria: Hyrox' }))
    expect(screen.getByText(INVITO)).toBeInTheDocument()
  })
})

describe('il tasto indietro della testata', () => {
  // ⚠️ Una freccia, non una X: al passo 2 torna al passo 1, e una X si legge
  // come «butto via tutto». Dalla tab bar il builder è una destinazione come
  // Calendario e Atleti, quindi al passo 1 non ha un indietro.
  const montaDaBarra = () => render(
    <MemoryRouter initialEntries={[{ pathname: '/create', state: { daBarra: true } }]}>
      <CreateWorkout />
    </MemoryRouter>)

  it('aperto da un altro gesto, al passo 1 c\'è', () => {
    monta()
    expect(screen.getByRole('button', { name: 'Torna indietro' })).toBeInTheDocument()
  })

  it('aperto dalla tab bar, al passo 1 non c\'è', () => {
    montaDaBarra()
    expect(screen.getByText(INVITO)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Torna indietro' })).not.toBeInTheDocument()
  })

  it('al passo 2 c\'è sempre, e riporta al passo 1', async () => {
    montaDaBarra()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    expect(screen.getByText(INVITO)).toBeInTheDocument()
  })

  it('con dei blocchi chiede conferma, e Annulla resta al passo 2', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    const dialogo = screen.getByRole('dialog', { name: 'Cambiare categoria?' })
    expect(screen.queryByText(INVITO)).not.toBeInTheDocument()
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Annulla' }))
    expect(screen.queryByRole('dialog', { name: 'Cambiare categoria?' })).not.toBeInTheDocument()
    expect(screen.queryByText(INVITO)).not.toBeInTheDocument()
  })

  it('confermando torna al passo 1, e i blocchi restano', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Cambiare categoria?' })).getByRole('button', { name: 'Cambia categoria' }))
    expect(screen.getByText(INVITO)).toBeInTheDocument()
    // Ritoccare la stessa categoria riporta al builder com'era.
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    expect(cella('Blocchi')).toBe('1')
  })
})

describe('il riepilogo segue i blocchi', () => {
  it('un builder vuoto non inventa numeri', async () => {
    await alPasso2()
    expect(cella('Durata')).toBe('0 min')
    expect(cella('Blocchi')).toBe('0')
    expect(cella('RPE atteso')).toBe('—')
  })

  it('ogni blocco aggiunto sposta durata e conteggio', async () => {
    await alPasso2()
    await aggiungiBlocco('WarmUp')          // default 3:00
    expect(cella('Durata')).toBe('3 min')
    expect(cella('Blocchi')).toBe('1')

    await aggiungiBlocco('AMRAP')           // default 10:00
    expect(cella('Durata')).toBe('13 min')
    expect(cella('Blocchi')).toBe('2')
  })

  it('la durata del blocco è in testa alla sua riga', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')            // 1:00 × 10 round
    expect(screen.getByText('10:00')).toBeInTheDocument()
  })
})

describe('il righello scrive il vocabolario di prima', () => {
  // Il righello (07/10/2026) ha sostituito lo Stepper: cambia il GESTO, non le
  // stringhe che finiscono in workouts.sections. Questi test montano il builder
  // vero e leggono la riga dell'esercizio, che è costruita da quelle stringhe.
  const apri = async (nome) => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
    await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
  }
  const sposta = async (misura, tasti) => {
    screen.getByRole('slider', { name: misura }).focus()
    await userEvent.keyboard(tasti)
  }

  it('le scorciatoie sono i valori dello storico di QUELL esercizio', async () => {
    // Lo storico ha una Wall Ball da 15 reps e 6 kg: sono le sue scorciatoie.
    // ⚠️ Prima i valori rapidi erano uguali per tutti, e proponevano i pesi
    // della Wall Ball anche sullo Squat.
    await apri('Wall Balls')
    await userEvent.click(await screen.findByRole('button', { name: '15' }))
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    await userEvent.click(screen.getByRole('button', { name: '6 kg' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    expect(screen.getByText('15 reps 6kg')).toBeInTheDocument()
  })

  it('la Wall Ball propone i pesi standard 4, 6, 9, 12 e 15 kg', async () => {
    await apri('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    for (const kg of ['4', '6', '9', '12', '15']) {
      expect(screen.getByRole('button', { name: `${kg} kg` })).toBeInTheDocument()
    }
  })

  it('il Burpees Box Jump sceglie l altezza della box: 50, 60 o 75 cm', async () => {
    await apri('Burpees Box Jump')
    await userEvent.click(screen.getByRole('button', { name: /^Altezza box:/ }))
    for (const cm of ['50', '60', '75']) {
      expect(screen.getByRole('button', { name: `${cm} cm` })).toBeInTheDocument()
    }
    await userEvent.click(screen.getByRole('button', { name: '75 cm' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(screen.getByText(/box 75 cm/)).toBeInTheDocument()
  })

  it('gli affondi propongono 10, 20 e 30 kg', async () => {
    await apri('Front Lunge')
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    for (const kg of ['10', '20', '30']) {
      expect(screen.getByRole('button', { name: `${kg} kg` })).toBeInTheDocument()
    }
  })

  it('la slitta propone 100, 150 e 200 kg', async () => {
    await apri('Sled Push')
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    for (const kg of ['100', '150', '200']) {
      expect(screen.getByRole('button', { name: `${kg} kg` })).toBeInTheDocument()
    }
  })

  it('senza storico, sul peso non si propone niente', async () => {
    await apri('Back Squat')
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    expect(screen.queryByRole('button', { name: /^\d+(,\d)? kg$/ })).not.toBeInTheDocument()
  })

  it('una tacca alla volta: le ripetizioni vanno di uno, i chili di 2,5 sopra i 20', async () => {
    await apri('Back Squat')
    // Senza valore il righello sta sulla partenza (10): un passo a destra è 11.
    await sposta('Ripetizioni', '{ArrowRight}')
    expect(valore('Ripetizioni')).toBe('11')

    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Scrivi Peso/ }))
    await userEvent.type(screen.getByLabelText('Scrivi Peso'), '20{Enter}')
    await sposta('Peso', '{ArrowRight}')
    expect(valore('Peso')).toBe('22,5')

    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    // "22.5" con il punto: è la forma che `numero()` dei report e la web app leggono.
    expect(screen.getByText('11 reps 22.5kg')).toBeInTheDocument()
  })

  it('un valore che non si capisce non passa, e lo dice', async () => {
    await apri('Back Squat')
    await userEvent.click(screen.getByRole('button', { name: /^Scrivi Ripetizioni/ }))
    await userEvent.type(screen.getByLabelText('Scrivi Ripetizioni'), '12,5{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Scrivi solo il numero')
    // Il campo resta aperto, e il valore di prima non è cambiato.
    expect(screen.getByRole('button', { name: /^Ripetizioni:/ })).toHaveAccessibleName('Ripetizioni: —')
  })

  it('aprire un esercizio non scrive niente da solo', async () => {
    // Il righello si posa sulla partenza, ma il valore resta vuoto finché il
    // coach non lo muove: un «10 reps» comparso da solo sarebbe un dato inventato.
    await apri('Back Squat')
    expect(screen.getByRole('button', { name: /^Ripetizioni:/ })).toHaveAccessibleName('Ripetizioni: —')
    expect(screen.getByRole('slider', { name: 'Ripetizioni' })).toHaveAttribute('aria-valuetext', 'Non ancora scelto')
  })

  it('il Rest apre già su un minuto', async () => {
    // L'unica eccezione a «non scrive niente da solo», chiesta dal committente
    // il 14/10/2026: il recupero è quasi sempre un minuto, e partire vuoti
    // costringeva a muovere il righello avanti e indietro per posarlo lì.
    await apri('Rest')
    expect(screen.getByRole('slider', { name: 'Durata' })).toHaveAttribute('aria-valuetext', '1:00')
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(screen.getByText(/1:00/)).toBeInTheDocument()
  })

  it('«Due pesi» scrive il 2x di sempre', async () => {
    await apri('Back Squat')
    await userEvent.click(screen.getByRole('button', { name: /^Peso:/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Due pesi' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(screen.getByText('2x16kg')).toBeInTheDocument()
  })
})

describe('le stazioni EMOM su più minuti', () => {
  // Segnalato dal committente: «minuto 1 un esercizio, minuti 2 e 3 un altro».
  // Una stazione continua è UN esercizio lungo due intervalli, non lo stesso
  // ripetuto: il numero accanto deve dire «2–3», e il dato `intervals`.
  const aggiungi = async (nome, durata) => {
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
    await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
    if (durata) await userEvent.click(screen.getByRole('button', { name: `La stazione dura ${durata}` }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
  }
  const numeri = () => [...document.querySelectorAll('[data-numero-esercizio]')].map(n => n.textContent)

  it('una stazione da 2:00 si numera «2–3», e quella dopo riparte da 4', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')
    await aggiungi('Burpees')
    await aggiungi('Rowing', '2:00')
    await aggiungi('Wall Balls')
    expect(numeri()).toEqual(['1', '2–3', '4'])
  })

  it('la scelta c è solo nell EMOM', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Rowing')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Rowing' }))
    expect(screen.queryByRole('group', { name: 'Durata della stazione' })).not.toBeInTheDocument()
  })
})

describe('togliere un esercizio si disfa', () => {
  it('«Annulla» rimette l esercizio nel blocco', async () => {
    render(<AvvisoHost />)
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    await userEvent.click(screen.getByRole('button', { name: /Rimuovi l'esercizio/ }))
    expect(screen.queryByRole('button', { name: /Rimuovi l'esercizio/ })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Annulla' }))
    expect(screen.getAllByRole('button', { name: /Rimuovi l'esercizio/ })).toHaveLength(1)
  })
})

describe('l incremento a ogni giro', () => {
  // Richiesta del committente (15/10/2026): un For Time con time cap in cui,
  // finito il giro, si riparte dal primo esercizio con più ripetizioni o
  // metri, fino allo scadere. NON un numero di giri (src/lib/incremento.js).
  const anteprima = () => document.querySelector('[data-anteprima-incremento]')?.textContent ?? ''

  it('il For Time diventa a tempo e ogni esercizio dice di quanto sale', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /Incremento a ogni giro/ }))
    expect(screen.getByRole('button', { name: /^Time cap: 20:00/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Round:/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Giri:/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(await screen.findByRole('button', { name: '20' }))
    await userEvent.click(within(screen.getByRole('group', { name: 'Aumenti rapidi' })).getByRole('button', { name: '+10' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    // Nella lista c'è UN esercizio, il primo giro, con il suo aumento.
    expect(screen.getAllByRole('button', { name: /Rimuovi l'esercizio/ })).toHaveLength(1)
    expect(screen.getByText(/\+10 ogni giro/)).toBeInTheDocument()
    expect(anteprima()).toContain('1° giro · 20 Burpees')
    expect(anteprima()).toContain('2° giro · 30 Burpees')
    expect(anteprima()).toMatch(/fino allo scadere del time cap \(20:00\)/)
  })

  it('c è solo in For Time e AMRAP', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')
    expect(screen.queryByRole('button', { name: /Incremento a ogni giro/ })).not.toBeInTheDocument()
  })

  it('il For Time chiede solo il time cap, mai i round', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    expect(screen.getByRole('button', { name: /^Time cap: 20:00/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Round:/ })).not.toBeInTheDocument()
  })

  it('l aumento si sceglie dalla riga dell esercizio', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /Incremento a ogni giro/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(await screen.findByRole('button', { name: '20' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Scegli di quanto sale a ogni giro' }))
    const foglio = screen.getByRole('dialog', { name: 'Aumento di Burpees' })
    await userEvent.click(within(foglio).getByRole('button', { name: '+5' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Fatto' }))

    expect(screen.getByRole('button', { name: 'Aumento: +5 ogni giro' })).toBeInTheDocument()
    expect(anteprima()).toContain('2° giro · 25 Burpees')
  })

  it('spento e riacceso, gli aumenti non si perdono', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    const interruttore = () => screen.getByRole('button', { name: /Incremento a ogni giro/ })
    await userEvent.click(interruttore())
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(await screen.findByRole('button', { name: '20' }))
    await userEvent.click(within(screen.getByRole('group', { name: 'Aumenti rapidi' })).getByRole('button', { name: '+10' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(screen.getByRole('button', { name: 'Aumento: +10 ogni giro' })).toBeInTheDocument()

    await userEvent.click(interruttore())
    expect(screen.queryByRole('button', { name: 'Aumento: +10 ogni giro' })).not.toBeInTheDocument()
    await userEvent.click(interruttore())
    expect(screen.getByRole('button', { name: 'Aumento: +10 ogni giro' })).toBeInTheDocument()
  })

  it('l aumento si può scrivere a mano', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /Incremento a ogni giro/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(await screen.findByRole('button', { name: '20' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Scegli di quanto sale a ogni giro' }))
    const foglio = screen.getByRole('dialog', { name: 'Aumento di Burpees' })
    const campo = within(foglio).getByRole('textbox', { name: 'Aumento a ogni giro' })
    await userEvent.type(campo, '35')
    // Le lettere non entrano.
    await userEvent.type(campo, 'x')
    expect(campo).toHaveValue('35')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Fatto' }))

    expect(screen.getByRole('button', { name: 'Aumento: +35 ogni giro' })).toBeInTheDocument()
    expect(anteprima()).toContain('2° giro · 55 Burpees')
  })

  it('lo SkiErg propone distanze pari: 200, 400, 500, 1000', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'SkiErg')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli SkiErg' }))
    for (const m of ['200', '400', '500', '1000']) {
      expect(await screen.findByRole('button', { name: `${m} m` })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: '250 m' })).not.toBeInTheDocument()
  })
})

describe('«ultima volta»', () => {
  it('ripropone i valori dell ultima assegnazione dello stesso esercizio', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Wall Balls')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Wall Balls' }))

    expect(await screen.findByText(/Ultima volta/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Riusa' }))

    expect(valore('Ripetizioni')).toBe('15')
    expect(screen.getByRole('button', { name: /^Peso:/ })).toHaveAccessibleName('Peso: 6 kg')
  })
})

describe('la tastiera non deve comparire da sola', () => {
  // Aprire «Scegli esercizio» faceva salire la tastiera sulla ricerca, che
  // copre metà lista: il gesto normale è **guardare** i centotrenta esercizi,
  // non scriverne il nome. La tastiera resta a disposizione di chi tocca il campo.
  it('il campo di ricerca non prende il fuoco all apertura', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))

    const ricerca = screen.getByPlaceholderText(/Cerca o scrivi/)
    expect(ricerca).not.toHaveFocus()
    // …e la lista si vede subito, che è il motivo per cui la tastiera è di
    // troppo: copre proprio quello che si è venuti a guardare.
    expect(screen.getAllByRole('button', { name: /^Scegli / }).length).toBeGreaterThan(10)
  })
})

describe('la lista esercizi per famiglie', () => {
  // Design B, scelto dal committente il 30/10/2026: si apre su «Tutti», con
  // le otto stazioni in cima in ordine di gara; le pillole restringono.
  const apriLista = async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
  }
  const nomi = () => screen.getAllByRole('button', { name: /^Scegli / }).map(b => b.getAttribute('aria-label').slice(7))

  const STAZIONI = ['SkiErg', 'Sled Push', 'Sled Pull', 'Burpees Broad Jumps',
    'Rowing', 'Farmers Carry', 'Sandbag Lunges', 'Wall Balls']

  it('si apre su «Tutti»: prima le stazioni in ordine di gara e il Run, poi il resto senza ripeterli', async () => {
    await apriLista()
    expect(screen.getByRole('button', { name: 'Tutti' })).toHaveAttribute('aria-pressed', 'true')
    const lista = nomi()
    expect(lista.slice(0, 9)).toEqual([...STAZIONI, 'Run'])
    expect(lista[9]).toBe('Assault Bike')
    expect(lista.length).toBeGreaterThan(100)
    expect(new Set(lista).size).toBe(lista.length)
  })

  it('un esercizio già nel blocco resta nella lista: si mette quante volte si vuole', async () => {
    // Prima spariva dopo il primo inserimento (richiesta del committente, 25/11/2026).
    await apriLista()
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Run' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    expect(nomi()).toContain('Run')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Run' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    expect(nomi()).toContain('Run')
  })

  it('una pillola restringe alla sua famiglia', async () => {
    await apriLista()
    await userEvent.click(screen.getByRole('button', { name: 'Ergometri' }))
    expect(nomi()).toEqual(['SkiErg', 'Rowing', 'Assault Bike', 'Echo Bike', 'TrueForm Runner', 'Curve Treadmill'])
    await userEvent.click(screen.getByRole('button', { name: 'Stazioni Hyrox' }))
    expect(nomi()).toEqual(STAZIONI)
  })

  it('cercando, la lista torna una sola, alfabetica e senza pillole', async () => {
    await apriLista()
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'sled')
    expect(nomi()).toEqual(['Sled Drag', 'Sled Pull', 'Sled Push'])
    expect(screen.queryByRole('button', { name: 'Ergometri' })).not.toBeInTheDocument()
  })

  it('scegliere dalla famiglia apre le misure di quell esercizio', async () => {
    await apriLista()
    await userEvent.click(screen.getByRole('button', { name: 'Core' }))
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Plank' }))
    expect(screen.getByText('Plank')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Scegli / })).not.toBeInTheDocument()
  })
})

describe('il blocco appena creato finisce sotto gli occhi', () => {
  // Aggiungere un blocco chiude quello aperto prima: la pagina si accorcia di
  // colpo e il blocco nuovo, che sta in fondo, esce dallo schermo. Il coach lo
  // crea e non lo vede.
  it('la pagina scorre fino al blocco nuovo', async () => {
    await alPasso2()
    await aggiungiBlocco('WarmUp')
    // ⚠️ Si aspetta il PRIMO scorrimento prima di azzerare la spia: lo scroll
    // passa da requestAnimationFrame, quindi senza questa attesa la chiamata
    // del WarmUp arriva dopo il mockClear e si legge come se fosse quella nuova.
    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    scorso.mockClear()

    await aggiungiBlocco('EMOM')

    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    const bersaglio = scorso.mock.instances[0]
    expect(bersaglio.querySelector('[data-tipo-blocco]').textContent).toBe('EMOM')
  })

  it('aprire un blocco che c era già lo riporta sotto gli occhi', async () => {
    // Segnalato dal committente il 15/09/2026. Aprire un blocco CHIUDE quello
    // aperto prima: se quello stava più in alto, la pagina si accorcia sopra la
    // testa e il blocco appena toccato scivola fuori schermo verso l'alto — a
    // schermo sembra che si sia aperto al contrario, non che la pagina si sia
    // mossa. ⚠️ Il caso che prende il difetto è APRIRE IL PRIMO mentre l'ultimo
    // è aperto: aprendo l'ultimo la pagina cresce solo sotto, e il titolo resta
    // dov'era anche senza correzione.
    await alPasso2()
    await aggiungiBlocco('WarmUp')
    // ⚠️ Si azzera la spia PRIMA di aggiungere l'EMOM: senza, il `waitFor`
    // successivo si accontenta della chiamata del WarmUp e il mockClear cade
    // poi sul frame dell'EMOM, che arriva dopo e si legge come se fosse il
    // tocco. È la stessa trappola annotata nel test qui sopra.
    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    scorso.mockClear()
    await aggiungiBlocco('EMOM')          // l'EMOM resta aperto, il WarmUp si chiude
    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    await dueFrame()
    scorso.mockClear()

    await userEvent.click(document.querySelectorAll('[data-tipo-blocco]')[0])

    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    const bersaglio = scorso.mock.instances[0]
    expect(bersaglio.querySelector('[data-tipo-blocco]').textContent).toBe('WarmUp')
  })

  it('richiudere un blocco NON strappa la pagina', async () => {
    // Il contraltare del precedente: chiudendo, il blocco toccato è già in
    // cima a ciò che sparisce e resta dov'è. Uno scorrimento lì è la pagina
    // che si muove da sola sotto un dito che voleva solo fare spazio.
    await alPasso2()
    await aggiungiBlocco('EMOM')
    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    scorso.mockClear()

    await userEvent.click(document.querySelectorAll('[data-tipo-blocco]')[0])

    await dueFrame()
    expect(scorso).not.toHaveBeenCalled()
  })

  it('non scorre quando si modifica un blocco che c era già', async () => {
    // Il contraltare: uno scorrimento a ogni tocco strapperebbe la pagina di
    // mano al coach mentre compila i parametri.
    await alPasso2()
    await aggiungiBlocco('EMOM')
    await vi.waitFor(() => expect(scorso).toHaveBeenCalled())
    scorso.mockClear()

    await userEvent.click(screen.getByRole('button', { name: 'Round: 10' }))
    screen.getByRole('slider', { name: 'Round' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    await dueFrame()
    expect(scorso).not.toHaveBeenCalled()
  })
})

describe('«Salva workout» sta in fondo, non davanti', () => {
  // Segnalato dal committente il 15/09/2026: la barra era `sticky`, quindi
  // occupava una riga di schermo per tutto il tempo in cui si compone il
  // workout — proprio mentre si ha bisogno di vedere i blocchi — e il suo
  // bordo superiore disegnava uno stacco netto sopra la capsula della tab bar.
  //
  // ⚠️ Si verifica l'ASSENZA di `sticky`, non la presenza di qualcos'altro: è
  // `sticky` a produrre il difetto, e una barra che guadagnasse per sbaglio un
  // secondo ancoraggio passerebbe qualunque asserzione sulle classi nuove.
  // (Stessa lezione del bordo di CARTA_RIGA, CLAUDE.md §9-octodecies.)
  const contenitoreDi = (nome) => screen.getByRole('button', { name: nome }).parentElement

  it('la barra dello step 2 non segue lo scroll', async () => {
    await alPasso2()
    const barra = contenitoreDi(/Salva workout/)
    expect(barra.className).not.toMatch(/sticky|fixed/)
    expect(barra.className).not.toMatch(/border-t/)
  })

})

describe('il passo: prima il modo, poi il valore', () => {
  // ⚠️ La lezione della ruota di prima resta: il passo ha DUE domande. Di che
  // tipo — ritmo, cadenza, a sensazione — e lì le voci sono poche e si vedono
  // tutte (pillole); poi quale valore, e lì è una scala fitta (il righello).
  // Mescolarle in una lista sola metteva «Z5» accanto a «1:30 /500m».
  const apriPasso = async (nome = 'Rowing') => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
    await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
    await userEvent.click(screen.getByRole('button', { name: /^Passo:/ }))
  }

  it('i tre modi dell ergometro sono tutti raggiungibili', async () => {
    await apriPasso()
    for (const m of ['Ritmo', 'Cadenza', 'Sensazione']) {
      expect(screen.getByRole('button', { name: m })).toBeInTheDocument()
    }
  })

  it('il ritmo è un righello con TUTTI i 61 valori, da 1:30 a 6:30', async () => {
    await apriPasso()
    const righello = screen.getByRole('slider', { name: 'Passo' })
    expect(righello).toHaveAttribute('aria-valuemax', '60')
  })

  it('cambiare modo cambia la scala, non la mescola', async () => {
    await apriPasso()
    await userEvent.click(screen.getByRole('button', { name: 'Sensazione' }))
    expect(screen.getByRole('button', { name: 'Z4' })).toBeInTheDocument()
    expect(screen.queryByRole('slider', { name: 'Passo' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cadenza' }))
    expect(screen.queryByRole('button', { name: 'Z4' })).not.toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Passo' })).toHaveAttribute('aria-valuemax', '16')
  })

  it('scrive il valore INTERO, con la sua unità', async () => {
    // Il numero grande dice «2:00» perché accanto c'è «/500m». Quello che
    // finisce in workouts.sections deve però restare «2:00 /500m»: è la
    // stringa che la scheda, il PDF e la web app sanno leggere.
    await apriPasso()
    await userEvent.click(screen.getByRole('button', { name: /^Scrivi Passo/ }))
    await userEvent.type(screen.getByLabelText('Scrivi Passo'), '200{Enter}')
    await userEvent.click(screen.getByRole('button', { name: /^Distanza:/ }))
    await userEvent.click(screen.getByRole('button', { name: '500 m' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    expect(screen.getByText('500m @ 2:00 /500m')).toBeInTheDocument()
  })

  it('«Nessuno» toglie il passo', async () => {
    await apriPasso()
    await userEvent.click(screen.getByRole('button', { name: 'Sensazione' }))
    await userEvent.click(screen.getByRole('button', { name: 'Z3' }))
    expect(screen.getByRole('button', { name: /^Passo:/ })).toHaveAccessibleName('Passo: Z3')
    await userEvent.click(screen.getByRole('button', { name: 'Nessuno' }))
    expect(screen.getByRole('button', { name: /^Passo:/ })).toHaveAccessibleName('Passo: —')
  })
})

describe('i numeri del blocco stanno in un foglio dal basso', () => {
  // Erano due Stepper da 170px sempre aperti sopra gli esercizi. Ora la card
  // ha il loro riepilogo in pillole, e il righello sale solo quando serve.
  it('una tacca di «Ogni» sposta la durata del blocco', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')                       // 1:00 × 10 = 10:00
    await userEvent.click(screen.getByRole('button', { name: 'Ogni: 1:00' }))
    const foglio = screen.getByRole('dialog', { name: 'EMOM' })

    within(foglio).getByRole('slider', { name: 'Ogni' }).focus()
    await userEvent.keyboard('{ArrowRight}')           // 1:05 × 10 = 10:50

    // La pillola nella card del blocco, non la scheda omonima nel foglio.
    const card = document.querySelector('[data-blocco-id]')
    expect(within(card).getByRole('button', { name: 'Ogni: 1:05' })).toBeInTheDocument()
    expect(within(foglio).getByText('Il blocco dura 10:50')).toBeInTheDocument()
    expect(cella('Durata')).toBe('11 min')
  })

  it('il rest dei Cash In compare solo con più di un round', async () => {
    await alPasso2()
    await aggiungiBlocco('Cash In')
    expect(screen.queryByRole('button', { name: /^Rest:/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Round: 1' }))
    within(screen.getByRole('dialog', { name: 'Cash In' })).getByRole('slider', { name: 'Round' }).focus()
    await userEvent.keyboard('{ArrowRight}')

    expect(within(document.querySelector('[data-blocco-id]')).getByRole('button', { name: 'Rest: 1:00' })).toBeInTheDocument()
  })

  it('il foglio si chiude con la X, che il tasto indietro di Android sa trovare', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: 'Durata: 10:00' }))
    const foglio = screen.getByRole('dialog', { name: 'AMRAP' })
    await userEvent.click(within(foglio).getByRole('button', { name: 'Chiudi' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'AMRAP' })).not.toBeInTheDocument())
  })
})

describe('il dito sul righello', () => {
  // 🔴 Trovati sull'emulatore Android il 07/10/2026, invisibili a ogni test di
  // prima: il righello nel foglio dei parametri NON SI MUOVEVA col dito.
  //   1. il blocco del «tira giù per ricaricare» annullava ogni touchmove in cui
  //      il dito scendeva di mezzo pixel, e con il foglio aperto la pagina è
  //      bloccata (scrollY = 0): ogni trascinamento orizzontale moriva lì;
  //   2. il tocco, nato in un portale, risaliva in React fino al blocco e dopo
  //      250ms fermi faceva partire il riordino del blocco.
  const tocco = (tipo, el, x, y) => {
    const e = new Event(tipo, { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'touches', { value: [{ clientX: x, clientY: y }] })
    el.dispatchEvent(e)
    return e
  }
  const apriFoglio = async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')
    await userEvent.click(screen.getByRole('button', { name: 'Ogni: 1:00' }))
    return within(screen.getByRole('dialog', { name: 'EMOM' })).getByRole('slider', { name: 'Ogni' })
  }

  it('un trascinamento orizzontale che scende di poco NON viene annullato', async () => {
    const righello = await apriFoglio()
    tocco('touchstart', righello, 200, 500)
    expect(tocco('touchmove', righello, 120, 501).defaultPrevented).toBe(false)
  })

  it('lontano a sinistra e ritorno, col dito sceso di poco, NON viene annullato', async () => {
    // 🔴 Segnalato dal committente il 14/10/2026: «si blocca a caso». Il
    // controllo misurava dal punto di partenza: tornando vicino a dove il dito
    // si era posato, l'orizzontale totale si azzerava, e pochi pixel di discesa
    // bastavano a farlo sembrare un tirare giù — su iPhone il righello si fermava.
    const righello = await apriFoglio()
    tocco('touchstart', righello, 200, 500)
    expect(tocco('touchmove', righello, 60, 503).defaultPrevented).toBe(false)
    expect(tocco('touchmove', righello, 195, 512).defaultPrevented).toBe(false)
  })

  it('un gesto nato orizzontale resta orizzontale anche se poi scende', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')
    // Fuori da un blocco: il blocco ha il suo scorrimento laterale, che non c'entra.
    const pagina = document.body
    tocco('touchstart', pagina, 200, 300)
    expect(tocco('touchmove', pagina, 150, 302).defaultPrevented).toBe(false)
    expect(tocco('touchmove', pagina, 200, 340).defaultPrevented).toBe(false)
  })

  it('un vero tirare giù in cima alla pagina sì, come prima', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')   // con dei blocchi ci sono modifiche da non perdere
    const pagina = document.querySelector('[data-blocco-id]')
    tocco('touchstart', pagina, 200, 300)
    expect(tocco('touchmove', pagina, 205, 380).defaultPrevented).toBe(true)
  })

  it('tenere il dito fermo sul righello non afferra il blocco', async () => {
    const righello = await apriFoglio()
    fireEvent.touchStart(righello, { touches: [{ clientX: 200, clientY: 500 }] })
    await new Promise(r => setTimeout(r, 320))
    // Il riordino parte rendendo il blocco semitrasparente.
    expect(document.querySelector('[data-blocco-id]').style.opacity).not.toBe('0.3')
    fireEvent.touchEnd(righello)
  })
})

describe('le fasi di corsa', () => {
  const apriFase = async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Corsa/ }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi la prima fase/ }))
  }

  it('un intervallo di passo si salva nel formato di prima', async () => {
    // `pace` composto da formatPace («5:00 - 5:10 /km») più paceMin e paceMax
    // separati: è quello che RunningStepRow, la scheda e la web app leggono.
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: /^Passo:/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Ritmo' }))
    await userEvent.click(screen.getByRole('button', { name: /Intervallo/ }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))

    expect(screen.getByText('@5:00 - 5:10 /km')).toBeInTheDocument()
  })

  it('tempo o distanza è una pillola, e la distanza scrive metri e chilometri come prima', async () => {
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Distanza' }))
    expect(screen.getByRole('button', { name: /^Distanza:/ })).toHaveAccessibleName('Distanza: 1 km')
    await userEvent.click(screen.getByRole('button', { name: '400 m' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))

    expect(screen.getByText('400m')).toBeInTheDocument()
  })

  it('le ripetute si aprono su «Volte»', async () => {
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Ripetute' }))
    expect(screen.getByRole('slider', { name: 'Volte' })).toBeInTheDocument()
  })

  it('le ripetute non obbligano al recupero: 4′ Z3 + 3′ Z2, più un tratto da fermo', async () => {
    // Richiesta del committente (26/10/2026): «3 × (4′ Z3 + 3′ Z2)» prima non
    // si poteva scrivere, il secondo tratto era per forza un recupero.
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Ripetute' }))
    const secondo = screen.getByRole('group', { name: 'Tratto 2' })
    await userEvent.click(within(secondo).getByRole('button', { name: 'Corsa' }))
    expect(within(secondo).getByText(/Tratto 2 · Corsa/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Aggiungi tratto/ }))
    const terzo = screen.getByRole('group', { name: 'Tratto 3' })
    await userEvent.click(within(terzo).getByRole('button', { name: /^Passo:/ }))
    await userEvent.click(within(terzo).getByRole('button', { name: 'Da fermo' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))

    expect(screen.getAllByText('Corsa:')).toHaveLength(3)
    expect(screen.getByText('@Da fermo')).toBeInTheDocument()
  })

  it('cambiare tipo a una fase già messa tiene i numeri', async () => {
    // Richiesta del committente (14/10/2026): l'IA fa «Corsa» dove andavano
    // le ripetute. Il tratto singolo diventa il tratto veloce, non riparte da 1 min.
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Distanza' }))
    await userEvent.click(screen.getByRole('button', { name: '400 m' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))

    await userEvent.click(screen.getByText('400m'))
    const foglio = screen.getByRole('dialog', { name: 'Modifica fase' })
    expect(within(foglio).getByText('Cambia tipo di fase')).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Ripetute' }))
    expect(within(foglio).getByText('era Corsa')).toBeInTheDocument()
    expect(within(foglio).getAllByRole('button', { name: /^Distanza:/ })[0]).toHaveAccessibleName('Distanza: 400 m')
  })

  // Richiesta dei coach (07/12/2026): il riscaldamento anche in bici o come
  // pre-run. È un `modo` del Riscaldamento, non un tipo nuovo.
  const modo = () => screen.queryByRole('group', { name: 'Modo del riscaldamento' })
  const aggiungiFase = () => userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))

  it('la scelta del modo c è solo sul riscaldamento', async () => {
    await apriFase()
    expect(modo()).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Riscaldamento' }))
    expect(within(modo()).getByRole('button', { name: /Corsa/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('il riscaldamento in bici va solo a tempo e a zone, e la riga lo dice', async () => {
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Riscaldamento' }))
    await userEvent.click(within(modo()).getByRole('button', { name: /Bike/ }))
    expect(screen.queryByRole('button', { name: 'Distanza' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Passo:/ }))
    expect(screen.queryByRole('button', { name: 'Ritmo' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Z2' }))
    await aggiungiFase()

    expect(screen.getByText('Riscaldamento · Bike')).toBeInTheDocument()
    expect(screen.getByText('@Z2')).toBeInTheDocument()
  })

  it('tornando al riscaldamento in bici, una distanza messa nel frattempo torna a tempo', async () => {
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Riscaldamento' }))
    await userEvent.click(within(modo()).getByRole('button', { name: /Bike/ }))
    await userEvent.click(within(screen.getByRole('group', { name: 'Tipo di fase' })).getByRole('button', { name: 'Corsa' }))
    await userEvent.click(screen.getByRole('button', { name: 'Distanza' }))
    await userEvent.click(screen.getByRole('button', { name: '400 m' }))
    await userEvent.click(screen.getByRole('button', { name: 'Riscaldamento' }))

    // Quello che si vede è quello che si salva.
    expect(screen.queryByRole('button', { name: /^Distanza:/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Durata:/ })).toHaveAccessibleName('Durata: 10′')
    await aggiungiFase()
    expect(screen.getByText('Riscaldamento · Bike')).toBeInTheDocument()
    expect(screen.queryByText('400m')).not.toBeInTheDocument()
  })

  it('il pre-run non ha passo, e riaprendolo il modo resta', async () => {
    await apriFase()
    await userEvent.click(screen.getByRole('button', { name: 'Riscaldamento' }))
    await userEvent.click(within(modo()).getByRole('button', { name: /Pre-run/ }))
    expect(screen.queryByRole('button', { name: /^Passo:/ })).not.toBeInTheDocument()
    await aggiungiFase()

    await userEvent.click(screen.getByText('Riscaldamento · Pre-run'))
    const foglio = screen.getByRole('dialog', { name: 'Modifica fase' })
    expect(within(within(foglio).getByRole('group', { name: 'Modo del riscaldamento' })).getByRole('button', { name: /Pre-run/ }))
      .toHaveAttribute('aria-pressed', 'true')
  })

  // Richiesta del committente (14/12/2026): gli allunghi. Sono ripetute con
  // `allunghi: true`, non un tipo nuovo: le app vecchie le leggono.
  const tipoFase = (nome) => userEvent.click(within(screen.getByRole('group', { name: 'Tipo di fase' })).getByRole('button', { name: nome }))

  it('gli allunghi partono da 6 × 80m svelti + 1′ camminando, e la riga dice «Allunghi»', async () => {
    await apriFase()
    await tipoFase('Allunghi')
    expect(screen.getByRole('slider', { name: 'Volte' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Tratto 1' })).getByRole('button', { name: /^Distanza:/ }))
      .toHaveAccessibleName('Distanza: 80 m')
    await aggiungiFase()

    expect(screen.getByText('Allunghi')).toBeInTheDocument()
    expect(screen.getByText('x6')).toBeInTheDocument()
    expect(screen.getByText('80m')).toBeInTheDocument()
  })

  it('riaperti, gli allunghi restano allunghi; e si cambiano in ripetute tenendo i tratti', async () => {
    await apriFase()
    await tipoFase('Allunghi')
    await aggiungiFase()

    await userEvent.click(screen.getByText('Allunghi'))
    const foglio = screen.getByRole('dialog', { name: 'Modifica fase' })
    expect(within(within(foglio).getByRole('group', { name: 'Tipo di fase' })).getByRole('button', { name: 'Allunghi' }))
      .toHaveAttribute('aria-pressed', 'true')
    await tipoFase('Ripetute')
    expect(within(foglio).getByText('era Allunghi')).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva modifiche' }))

    expect(screen.queryByText('Allunghi')).not.toBeInTheDocument()
    expect(screen.getByText('Ripetute')).toBeInTheDocument()
    expect(screen.getByText('80m')).toBeInTheDocument()
  })
})

describe('«Genera con IA» non scende con la lista', () => {
  it('sta sopra i blocchi, non dopo', async () => {
    // È il modo di PARTIRE da zero: sotto a cinque blocchi aperti non la trova
    // più nessuno, ed è proprio quando serve — a lista vuota — che sparirebbe
    // meno, ma cresce con essa.
    await alPasso2()
    await aggiungiBlocco('WarmUp')

    const ia = screen.getByRole('button', { name: /Genera con IA/ })
    const primoBlocco = document.querySelector('[data-blocco-id]')
    expect(ia.compareDocumentPosition(primoBlocco) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('Il numero che NON sale', () => {
  const vera = window.matchMedia
  afterEach(() => { window.matchMedia = vera })

  // 🔴 Nel builder i numeri del riepilogo cambiano a OGNI blocco aggiunto o
  // toccato: un conteggio da 1,3 secondi a ogni modifica vorrebbe dire un
  // numero sempre in movimento e mai leggibile, proprio mentre il coach lo sta
  // usando per dosare la seduta. `RiepilogoWorkout` ha `anima` falso di
  // default e la scheda è l'unica a chiederlo — questo test fissa la scelta.
  //
  // ⚠️ Il movimento va ACCESO a mano, o il test passa per il motivo sbagliato:
  // con `prefers-reduced-motion` di tutta la suite non anima niente comunque.
  it('il riepilogo del builder mostra subito il valore vero', async () => {
    window.matchMedia = (q) => ({
      matches: false, media: q, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {},
      addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })
    await alPasso2()
    await aggiungiBlocco('WarmUp')   // 3:00 di default
    // Se il builder animasse, «Durata» partirebbe da 0 e «Blocchi» da 0.
    expect(cella('Durata')).toBe('3 min')
    expect(cella('Blocchi')).toBe('1')
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('La CTA che si contrae', () => {
  // 🔴 A riposo il bottone NON deve contrarsi, e soprattutto non deve avere
  // `aria-busy`: un lettore di schermo direbbe «occupato» su un bottone pronto.
  it('a riposo «Salva workout» è largo e non è occupato', async () => {
    await alPasso2()
    await aggiungiBlocco('WarmUp')
    const salva = screen.getByRole('button', { name: /Salva workout/i })
    expect(salva.classList.contains('cta-contratta')).toBe(false)
    expect(salva).not.toHaveAttribute('aria-busy')
    expect(salva.querySelector('.puntini')).toBeNull()
  })

  // 🔴 E il valore di partenza di `max-width` deve essere una LUNGHEZZA.
  // Il default è `none`, e da `none` il CSS non sa interpolare: il bottone
  // salterebbe alla pillola invece di contrarsi. Il difetto non dà errori, non
  // si vede in jsdom, e l'ho trovato misurando il rettangolo nel browser a
  // 150ms dall'inizio — dove la larghezza era già quella finale.
  it('dichiara un `max-width` di partenza, o la transizione non avviene', async () => {
    await alPasso2()
    await aggiungiBlocco('WarmUp')
    const salva = screen.getByRole('button', { name: /Salva workout/i })
    expect([...salva.classList].some((c) => c.startsWith('max-w-'))).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('Il passo che entra', () => {
  // 🔴 Il keyframe dev'essere UNO CHE ESISTE. `animate-in slide-in-from-right`
  // viene da tw-animate-css, che in questo progetto NON è installato e genera
  // zero CSS: sarebbe la quarta volta che lo stesso difetto entra da una porta
  // diversa (CLAUDE.md §9-duodecies, §9-quindecies, §9-duodetricies).
  it('i due passi dichiarano `passo-entra`, non `animate-in`', async () => {
    monta()
    const passo1 = document.querySelector('.passo-entra')
    expect(passo1).not.toBeNull()
    // 🔴 E la PAGINA non si muove. `page-transition` sulla radice più
    // `passo-entra` sul passo è movimento doppio: la pagina sale di 15px mentre
    // il contenuto entra da destra. È lo stesso difetto tolto dalle altre nove
    // schermate il 21/09, ed era rimasto qui — in jsdom non si vede e nessun
    // altro test ci casca.
    expect(document.querySelector('.page-transition')).toBeNull()
    expect([...passo1.classList].some((c) => c.startsWith('animate-in'))).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))

    // Anche il passo 2, e dev'essere un nodo NUOVO: se fosse lo stesso, il
    // keyframe non ripartirebbe e il cambio resterebbe netto.
    const passo2 = document.querySelector('.passo-entra')
    expect(passo2).not.toBeNull()
    expect(passo2).not.toBe(passo1)
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('La modale «Riprendere la bozza?»', () => {
  // Segnalata dal committente il 22/09/2026: «non è graficamente coerente con
  // il resto dell'app e compare secca». Era l'ultimo dialogo rimasto con il
  // vocabolario di PRIMA del rework, e il suo velo arrivava a nero pieno nello
  // stesso fotogramma in cui la carta cominciava a entrare — un nero che si
  // accende secco copre qualunque movimento ci sia dietro.
  const conBozza = () => localStorage.setItem('pushfit_workout_draft', JSON.stringify({
    sourceId: null, modo: 'nuovo', title: 'Hyrox Soglia', date: '2026-09-22', workoutIntensity: '7',
    category: 'Hyrox', blocks: [], runningSteps: [], coachNotes: '',
  }))

  it('la carta entra e il velo sfuma CON lei', async () => {
    conBozza()
    monta()
    const carta = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
    // 🔴 Il keyframe dev'essere uno CHE ESISTE: `animate-in fade-in zoom-in`
    // viene da tw-animate-css, che qui NON è installato e genera zero CSS.
    expect(carta).toHaveClass('modal-transition')
    expect([...carta.classList].some((c) => c.startsWith('animate-in'))).toBe(false)
    // 🔴 E il velo è la metà che mancava: senza `velo-in` la carta si anima
    // dietro un nero già pieno, che è esattamente ciò che si vedeva.
    expect(carta.parentElement).toHaveClass('velo-in')
  })

  it('è fatta della carta sollevata condivisa, non di una copia', async () => {
    conBozza()
    monta()
    const carta = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
    // Il confronto è con la COSTANTE, non con le classi riscritte a mano: è
    // l'unico modo perché questo dialogo non torni a divergere di un raggio
    // dalle card sopra cui si apre, e dagli altri cinque dialoghi che ora
    // nascono dalla stessa costante (§9-undequadragies).
    CARTA_MODALE.split(' ').forEach((classe) => expect(carta).toHaveClass(classe))
  })
})

describe('«Riprendere la bozza?» con il tutorial del coach aperto', () => {
  // Il foglio (z-150) finiva sotto il velo della guida (z-200): il coach non
  // poteva toccare niente, e la sola uscita era «Salta». Con la guida aperta la
  // bozza non si propone, non si scrive e non si cancella: resta com'era.
  const BOZZA = JSON.stringify({
    sourceId: null, modo: 'nuovo', title: 'Hyrox Soglia', date: '2026-09-22', workoutIntensity: '7',
    category: 'Hyrox', blocks: [], runningSteps: [], coachNotes: '',
  })
  afterEach(async () => {
    const { segnaTutorialInCorso } = await import('../../lib/tutorialEventi')
    segnaTutorialInCorso(false)
  })

  it('non la propone, e la bozza vera del coach resta intatta anche cambiando il workout', async () => {
    const { segnaTutorialInCorso } = await import('../../lib/tutorialEventi')
    localStorage.setItem('pushfit_workout_draft', BOZZA)
    segnaTutorialInCorso(true)
    await alPasso2('Prova della guida')
    expect(screen.queryByRole('dialog', { name: 'Riprendere la bozza?' })).not.toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 50))
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA)
  })

  it('senza tutorial tutto come prima: la propone', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA)
    monta()
    expect(await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })).toBeInTheDocument()
  })

  it('senza bozza, con la guida aperta il workout a metà non ne scrive una', async () => {
    const { segnaTutorialInCorso } = await import('../../lib/tutorialEventi')
    localStorage.removeItem('pushfit_workout_draft')
    segnaTutorialInCorso(true)
    await alPasso2('Prova della guida')
    await new Promise((r) => setTimeout(r, 50))
    expect(localStorage.getItem('pushfit_workout_draft')).toBeNull()
  })
})

describe("un blocco nuovo chiede i suoi numeri, e si conferma", () => {
  // Richiesta del committente (12/10/2026): ogni blocco, appena creato, chiede
  // tempo o round e poi si conferma con un tasto. Prima entrava nella lista
  // con i valori di partenza, e i numeri si cercavano dopo nelle pillole.
  const blocchi = () => document.querySelectorAll('[data-blocco-id]').length

  it("scelto il tipo, si apre il foglio dei parametri e il blocco NON è ancora nella lista", async () => {
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await userEvent.click(screen.getByText('EMOM'))

    const foglio = screen.getByRole('dialog', { name: 'EMOM' })
    expect(within(foglio).getByRole('slider', { name: 'Ogni' })).toBeInTheDocument()
    expect(within(foglio).getByRole('button', { name: 'Aggiungi blocco' })).toBeInTheDocument()
    expect(blocchi()).toBe(0)
  })

  it("il valore scelto nel foglio è quello del blocco confermato", async () => {
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await userEvent.click(screen.getByText('EMOM'))
    const foglio = screen.getByRole('dialog', { name: 'EMOM' })
    within(foglio).getByRole('slider', { name: 'Ogni' }).focus()
    await userEvent.keyboard('{ArrowRight}')                 // 1:00 → 1:05
    expect(within(foglio).getByText('Il blocco dura 10:50')).toBeInTheDocument()

    await confermaBlocco()
    expect(blocchi()).toBe(1)
    const card = document.querySelector('[data-blocco-id]')
    expect(within(card).getByRole('button', { name: 'Ogni: 1:05' })).toBeInTheDocument()
  })

  it("chiudere il foglio senza confermare non crea il blocco", async () => {
    await alPasso2()
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await userEvent.click(screen.getByText('AMRAP'))
    const foglio = screen.getByRole('dialog', { name: 'AMRAP' })
    await userEvent.click(within(foglio).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'AMRAP' })).toBeNull())
    expect(blocchi()).toBe(0)
  })
})

describe('«Cambia tipo di blocco»', () => {
  it('il blocco cambia tipo e tiene i suoi esercizi', async () => {
    await alPasso2()
    await aggiungiBlocco('For Time')
    await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Burpees')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Burpees' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))

    await userEvent.click(screen.getByRole('button', { name: /Cambia tipo di blocco/ }))
    await userEvent.click(screen.getByRole('button', { name: /^AMRAP/ }))

    expect(document.querySelector('[data-tipo-blocco]')).toHaveTextContent('AMRAP')
    expect(screen.getByText('Burpees')).toBeInTheDocument()

    // In WarmUp l'esercizio diventa il testo del riscaldamento.
    await userEvent.click(screen.getByRole('button', { name: /Cambia tipo di blocco/ }))
    await userEvent.click(screen.getByRole('button', { name: /^WarmUp/ }))
    expect(document.querySelector('[data-tipo-blocco]')).toHaveTextContent('WarmUp')
    expect(screen.getByDisplayValue(/^Burpees/)).toBeInTheDocument()
  }, 15000)
})

describe('«Cambia esercizio» su un esercizio già messo', () => {
  // Richiesta del committente (14/10/2026): l'IA a volte mette il movimento
  // sbagliato, e cambiarlo voleva dire eliminarlo, rifarlo e trascinarlo al
  // suo posto. Dall'esercizio aperto si sceglie un altro nome: i numeri e la
  // posizione restano.
  it('cambia il nome, tiene reps, peso e posto', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    for (const [nome, reps] of [['Wall Balls', '15'], ['Burpees', null]]) {
      await userEvent.click(screen.getByRole('button', { name: /Esercizio/ }))
      await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
      await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
      if (reps) await userEvent.click(await screen.findByRole('button', { name: reps }))
      await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    }

    await userEvent.click(screen.getByText('Wall Balls'))
    await userEvent.click(screen.getByRole('button', { name: /Cambia esercizio/ }))
    // La ricerca riparte vuota: prima conteneva «Wall Balls» e mostrava solo quello.
    expect(screen.getByPlaceholderText(/Cerca o scrivi/)).toHaveValue('')
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), 'Thruster')
    await userEvent.click(await screen.findByRole('button', { name: 'Scegli Thruster' }))
    expect(screen.getByText('era Wall Balls')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Salva modifiche/ }))

    expect(screen.queryByText('Wall Balls')).toBeNull()
    const nomi = screen.getAllByText(/^(Thruster|Burpees)$/).map(n => n.textContent)
    expect(nomi).toEqual(['Thruster', 'Burpees'])
    expect(screen.getByText(/^15 reps/)).toBeInTheDocument()
  }, 15000)
})

// Richiesta del committente, 28/10/2026: in un ON/OFF si lavora per tutto
// l'«on», quindi un esercizio appena scelto parte da Max: ripetizioni o distanza, il peso no.
describe('ON/OFF: ripetizioni e distanza partono da Max', () => {
  const scegli = async (nome) => {
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
    await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
  }

  it('in un ON/OFF Max è già scelto, il peso no', async () => {
    await alPasso2()
    await aggiungiBlocco('ON/OFF')
    await scegli('Burpees')
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(document.querySelector('[data-blocco-id]').textContent).toMatch(/Max/)
    expect(document.querySelector('[data-blocco-id]').textContent).not.toMatch(/kg/)
  })

  // Trovato dal committente sul telefono: la Run si misura a distanza, e lì
  // Max non era scelto.
  it('anche la distanza: una Run parte da Max', async () => {
    await alPasso2()
    await aggiungiBlocco('ON/OFF')
    await scegli('Run')
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(document.querySelector('[data-blocco-id]').textContent).toMatch(/Max/)
  })

  it('il Rest resta a un minuto', async () => {
    await alPasso2()
    await aggiungiBlocco('ON/OFF')
    await scegli('Rest')
    expect(screen.queryByRole('button', { name: 'Max' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
    expect(document.querySelector('[data-blocco-id]').textContent).toMatch(/1:00/)
  })

  it('in un EMOM no', async () => {
    await alPasso2()
    await aggiungiBlocco('EMOM')
    await scegli('Burpees')
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'false')
  })
})

// Tanti passi digitati: sotto il carico della suite intera stanno oltre i 5 s.
describe('nel tempo che resta', { timeout: 20000 }, () => {
  // Richiesta del committente (04/12/2026): in EMOM e ON/OFF «20 burpees, e nel
  // tempo che resta un altro esercizio», mostrato «20 Burpees + Max Wall Balls»
  // (src/lib/tempoCheResta.js).
  const scegli = async (nome) => {
    await userEvent.type(screen.getByPlaceholderText(/Cerca o scrivi/), nome)
    await userEvent.click(await screen.findByRole('button', { name: `Scegli ${nome}` }))
  }
  const burpeesPiuWallBalls = async (tipo = 'EMOM') => {
    await alPasso2()
    await aggiungiBlocco(tipo)
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await scegli('Burpees')
    await userEvent.click(screen.getByRole('button', { name: /^Scrivi Ripetizioni/ }))
    await userEvent.clear(screen.getByLabelText('Scrivi Ripetizioni'))
    await userEvent.type(screen.getByLabelText('Scrivi Ripetizioni'), '20{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un esercizio nel tempo che resta' }))
    await scegli('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi nel tempo che resta' }))
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi esercizio/ }))
  }

  it('il secondo esercizio si aggiunge e la riga dice A + B', async () => {
    await burpeesPiuWallBalls()
    expect(screen.getByText('20 Burpees + Max Wall Balls')).toBeInTheDocument()
  })

  it('c è anche nell ON/OFF', async () => {
    await burpeesPiuWallBalls('ON/OFF')
    expect(screen.getByText('20 Burpees + Max Wall Balls')).toBeInTheDocument()
  })

  it('c è solo in EMOM e ON/OFF', async () => {
    await alPasso2()
    await aggiungiBlocco('AMRAP')
    await userEvent.click(screen.getByRole('button', { name: /^Esercizio$/ }))
    await scegli('Rowing')
    expect(screen.queryByRole('button', { name: 'Aggiungi un esercizio nel tempo che resta' })).not.toBeInTheDocument()
  })

  it('cambiare il primo esercizio tiene il secondo', async () => {
    await burpeesPiuWallBalls()
    await userEvent.click(screen.getByText('20 Burpees + Max Wall Balls'))
    await userEvent.click(screen.getByRole('button', { name: /Salva modifiche/ }))
    expect(screen.getByText('20 Burpees + Max Wall Balls')).toBeInTheDocument()
  })

  it('cambiando il primo esercizio in Rest il secondo non resta attaccato', async () => {
    await burpeesPiuWallBalls()
    await userEvent.click(screen.getByText('20 Burpees + Max Wall Balls'))
    await userEvent.click(screen.getByRole('button', { name: /Cambia esercizio/ }))
    await scegli('Rest')
    await userEvent.click(screen.getByRole('button', { name: /Salva modifiche/ }))
    expect(screen.queryByText(/\+ Max Wall Balls/)).not.toBeInTheDocument()
  })

  it('si toglie dalla X', async () => {
    await burpeesPiuWallBalls()
    await userEvent.click(screen.getByText('20 Burpees + Max Wall Balls'))
    await userEvent.click(screen.getByRole('button', { name: 'Togli l esercizio nel tempo che resta'.replace(' l ', " l'") }))
    await userEvent.click(screen.getByRole('button', { name: /Salva modifiche/ }))
    expect(screen.queryByText(/\+ Max Wall Balls/)).not.toBeInTheDocument()
    expect(screen.getByText('Burpees')).toBeInTheDocument()
  })
})
