import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { render } from '@testing-library/react'
import { AuthContext } from '../../App'
import { montaPagina, oggi } from '../../test/montaPagina'
import { CARTA_MODALE } from '../../lib/stiliCard'

// Perché questi test esistono
// ────────────────────────────
// Il rework del 28/08 (CLAUDE.md §9-terdecies) non ha toccato un solo campo di
// Supabase: ha spostato le cose. È esattamente il tipo di cambiamento che si
// rompe in silenzio — una sezione che sparisce, un numero che resta ma parla di
// un'altra finestra, un comando che diventa irraggiungibile. Niente di tutto
// questo dà errore a schermo.
//
// I casi presi qui sono quelli in cui la pagina resterebbe **verde e sbagliata**:
//  · il denominatore dell'anello (aderenza) contro il numero di allenamenti;
//  · la barra fissa che comparirebbe anche all'atleta, che non può assegnare;
//  · le sezioni che il redesign NON toglie e che sarebbe facile perdere per
//    strada — «Prossimi allenamenti» in testa a tutte;
//  · i comandi del menu, che devono restare FUORI dalla pagina finché non lo
//    si apre, altrimenti il menu non ha tolto niente.

const dati = await vi.hoisted(async () => ({ atleta: null, assegnazioni: [], pr: [], garmin: [], libreria: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [dati.atleta],
    athlete_workouts: dati.assegnazioni,
    workouts: dati.libreria,
    personal_records: dati.pr,
    'rpc:stato_garmin': dati.garmin,
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
// Statistiche d'uso: `traccia` finta.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
const { traccia } = await import('../../lib/avvioStatistiche')

const AthleteDetail = (await import('../AthleteDetail')).default
const { AvvisoHost } = await import('../../components/AvvisoAnnulla')

const ATLETA = {
  id: 'a1', name: 'Marco', surname: 'Ferrero', photo_url: null,
  weight: 74, height: 178, birth_date: '1997-04-03',
  instagram_url: null, strava_url: null, notes: null,
}

const giorno = (scarto) => new Date(Date.now() + scarto * 86400000).toISOString().split('T')[0]
const amrap = (minuti) => ({ category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: `${minuti} min` } }] })

let seq = 0
const riga = (data, stato, { rpe = null, titolo = 'Hyrox Strength', minuti = 40 } = {}) => ({
  id: `aw${++seq}`, completed_date: data, status: stato,
  notes: rpe == null ? null : `[RPE: ${rpe}/10]\nnota`,
  voice_note_url: null,
  workouts: { id: `w${seq}`, title: titolo, sections: amrap(minuti) },
})

// ⚠️ Il coach si monta sulla ROTTA `/athletes/:id`, non su `/`. Senza il
// parametro la pagina ricade sull'id dell'utente loggato, si crede sul proprio
// profilo e nasconde la barra fissa: il test passerebbe verificando un'altra
// pagina. E il ruolo è `admin`, che è quello che l'onboarding assegna davvero.
const comeCoach = () => montaPagina(<AthleteDetail />, {
  role: 'admin', user: { id: 'coach', email: 'c@f.it' },
  percorso: '/athletes/a1', rotta: '/athletes/:id',
})
const comeAtleta = () => montaPagina(<AthleteDetail />, { role: 'athlete', user: { id: 'a1', email: 'a@f.it' } })
const attendi = () => waitFor(() => expect(screen.getByRole('heading', { name: /Marco Ferrero/ })).toBeInTheDocument())
const apriMenu = async () => {
  await userEvent.click(screen.getByLabelText('Altre azioni'))
  return screen.findByRole('menu')
}

beforeEach(() => {
  seq = 0
  dati.atleta = { ...ATLETA }
  dati.pr = []
  dati.garmin = []
  dati.libreria = []
  dati.assegnazioni = [
    riga(giorno(-2), 'completed', { rpe: 8 }),
    riga(giorno(-4), 'pending'),                       // saltato: pesa sull'aderenza
    riga(oggi(), 'pending', { titolo: 'Hyrox Strength #4' }),
    // Fra 8 giorni: sempre DOPO questa settimana, l'unica parte che «Prossimi
    // allenamenti» mostra al coach dal 02/12/2026 (prima la settimana è in cima).
    riga(giorno(8), 'pending', { titolo: 'Long Run 14 km' }),
  ]
  finto.chiamate.length = 0
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('L\'eroe «come sta andando»', () => {
  it('l\'anello porta l\'aderenza, non il numero di allenamenti', async () => {
    // 🔴 Il difetto che non darebbe errore: il denominatore. Sono TRE, non
    // quattro: il quarto è programmato fra due giorni, e un allenamento che non
    // è ancora arrivato non può essere «saltato». Contarlo farebbe scendere
    // l'aderenza di ogni atleta ogni volta che il coach gli programma qualcosa.
    comeCoach()
    await attendi()
    expect(screen.getByRole('heading', { name: 'Come sta andando' })).toBeInTheDocument()
    expect(screen.getByText('30 giorni')).toBeInTheDocument()
    expect(screen.getByLabelText('Aderenza 33%, 1/3 allenamenti')).toBeInTheDocument()
  })

  it('dà del tu sul proprio profilo, e della terza persona al coach', async () => {
    // Dal 02/12/2026 i dati dell'atleta stanno in /profile/andamento.
    montaPagina(<AthleteDetail />, { role: 'athlete', user: { id: 'a1', email: 'a@f.it' }, percorso: '/profile/andamento', rotta: '/profile/:sezione' })
    // Lì il titolo è in prima persona, «Come sto andando» (la riga del profilo).
    expect(await screen.findByRole('heading', { level: 1, name: 'Come sto andando' })).toBeInTheDocument()
  })

  it('la frase accompagna i numeri invece di lasciarli soli', async () => {
    comeCoach()
    await attendi()
    // Non è decorazione: è la riga su cui si decide se caricare o scaricare, e
    // senza di essa due grafici restano due grafici.
    expect(screen.getByText(/Carico (in salita|in calo|stabile)|Prima settimana con carico/)).toBeInTheDocument()
  })
})

describe('Le tre tab', () => {
  it('non ci sono più, e i loro numeri sono in pagina', async () => {
    comeCoach()
    await attendi()
    expect(screen.queryByRole('button', { name: /^Statistiche$/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Diario$/ })).not.toBeInTheDocument()
    // I quattro grafici della tab sono diventati l'anello e le due celle; dal
    // 02/12/2026 sul telefono del coach il volume sta nel riquadro del carico.
    expect(within(screen.getByRole('region', { name: 'Dati' })).getAllByText(/^Volume/)).toHaveLength(1)
    expect(screen.getByText('Sforzo')).toBeInTheDocument()
  })

  it('lo storico nasce CHIUSO e dice quanti ce ne sono prima di aprirlo', async () => {
    comeCoach()
    await attendi()
    const riga = screen.getByRole('button', { name: /Storico allenamenti/ })
    expect(riga).toHaveAttribute('aria-expanded', 'false')
    // ⚠️ È la differenza fra una riga e una tab: la tab nasconde il contenuto E
    // la sua esistenza. Il conteggio dice cosa c'è dentro senza aprirla.
    expect(within(riga).getByText('2')).toBeInTheDocument()

    await userEvent.click(riga)
    expect(riga).toHaveAttribute('aria-expanded', 'true')
    // Dal 27/10/2026 lo storico è solo l'elenco: il calendario ha una sezione
    // sua, e due calendari nella stessa pagina sarebbero uno di troppo.
    await waitFor(() => expect(screen.getAllByText('Hyrox Strength')).toHaveLength(2))
    expect(screen.queryByRole('button', { name: /^Elenco$/ })).not.toBeInTheDocument()
  })
})

describe('Il calendario dell\'atleta', () => {
  it('il coach lo trova aperto sotto «Questa settimana», e il vecchio a tendina non c\'è più', async () => {
    // Il committente, 07/12/2026: il calendario completo nel formato della Home
    // coach, e il vecchio «Calendario» apribile tolto.
    comeCoach()
    await attendi()
    const calendario = screen.getByRole('region', { name: 'Calendario completo' })
    // L'allenamento di oggi: sempre nel mese mostrato (quello fra 8 giorni a fine mese no).
    expect(within(calendario).getAllByLabelText(/^Hyrox Strength/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('region', { name: /Calendario di Marco/ })).not.toBeInTheDocument()
  })

  it('il «+» di un giorno da programmare apre la finestra di assegnazione', async () => {
    comeCoach()
    await attendi()
    const calendario = screen.getByRole('region', { name: 'Calendario completo' })
    await userEvent.click(within(calendario).getAllByRole('button', { name: /^Programma il / })[0])
    expect(await screen.findByText('Assegna workout')).toBeInTheDocument()
  })

  it('l\'atleta sul proprio profilo non lo vede: ha la sua pagina Calendario', async () => {
    comeAtleta()
    await attendi()
    expect(screen.queryByRole('region', { name: /Calendario/ })).not.toBeInTheDocument()
  })
})

describe('Il menu delle tre puntine', () => {
  it('tiene Esporta, Modifica e Pausa FUORI dalla pagina', async () => {
    comeCoach()
    await attendi()
    // Se fossero raggiungibili senza aprirlo, il menu non avrebbe tolto niente:
    // erano tre bottoni dello stesso peso sopra il contenuto.
    expect(screen.queryByText('Esporta dati')).not.toBeInTheDocument()
    expect(screen.queryByText('Modifica scheda')).not.toBeInTheDocument()

    const menu = await apriMenu()
    expect(within(menu).getByRole('menuitem', { name: 'Esporta dati' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Metti Marco in pausa/ })).toBeInTheDocument()
  })

  it('all\'atleta non offre né esportazione né pausa', async () => {
    // Dal 02/12/2026 il profilo dell'atleta non ha il menu: c'è solo «Modifica profilo».
    comeAtleta()
    await attendi()
    expect(screen.queryByLabelText('Altre azioni')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Modifica profilo' })).toBeInTheDocument()
    expect(screen.queryByText(/Esporta|pausa/i)).not.toBeInTheDocument()
  })
})

describe('La barra fissa', () => {
  it('porta Assegna e l\'IA al coach (07/12/2026: il «+» è diventato l\'IA)', async () => {
    comeCoach()
    await attendi()
    expect(screen.getByRole('button', { name: /^Assegna$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Chiedi all'IA" })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Crea un workout per questo atleta/)).not.toBeInTheDocument()
  })

  it('Assegna mostra la lista dei workout E «Crea nuovo workout» per questo atleta', async () => {
    function Crea() { const l = useLocation(); return <p>builder {l.pathname}{l.search}</p> }
    render(
      <MemoryRouter initialEntries={['/athletes/a1']}>
        <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it' }, role: 'admin' }}>
          <Routes>
            <Route path="/athletes/:id" element={<AthleteDetail />} />
            <Route path="/create" element={<Crea />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    expect(await screen.findByText('Assegna workout')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Cerca un workout' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Crea nuovo workout/ }))
    expect(await screen.findByText('builder /create?athlete_id=a1')).toBeInTheDocument()
  })

  it('statistiche: assegnare dalla scheda atleta dice workout_assegnato «1», dopo la conferma', async () => {
    traccia.mockClear()
    dati.libreria = [{ id: 'lib1', title: 'Lento con bici', date: giorno(1), created_at: giorno(0), sections: {
      category: 'Running', steps: [{ type: 'run', duration: '5 km', pace: 'Z2' }] } }]
    comeCoach()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await userEvent.click(await screen.findByText('Lento con bici'))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))
    expect(traccia).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    await waitFor(() => expect(traccia.mock.calls).toEqual([['workout_assegnato', { quanti_atleti: '1', con_gruppo: false }]]))
  })

  it('assegnato: avviso con «Annulla»; la push aspetta, e «Annulla» toglie le righe senza mandarla (21/12/2026)', async () => {
    dati.libreria = [{ id: 'lib1', title: 'Lento con bici', date: giorno(1), created_at: giorno(0), sections: {
      category: 'Running', steps: [{ type: 'run', duration: '5 km', pace: 'Z2' }] } }]
    render(<AvvisoHost />)
    comeCoach()
    await attendi()
    finto.supabase.functions.invoke.mockClear()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await userEvent.click(await screen.findByText('Lento con bici'))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    const avviso = await screen.findByRole('status')
    expect(avviso).toHaveTextContent(/^Assegnato Lento con bici · /)
    const push = () => finto.supabase.functions.invoke.mock.calls.filter(([n]) => n === 'send-reminders')
    expect(push()).toHaveLength(0)
    await userEvent.click(within(avviso).getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'delete')).toHaveLength(1))
    expect(push()).toHaveLength(0)
  })

  it('l anteprima chiama le fasi col loro nome, anche il riscaldamento in bici (07/12/2026)', async () => {
    dati.libreria = [{ id: 'lib1', title: 'Lento con bici', date: giorno(1), created_at: giorno(0), sections: {
      category: 'Running', steps: [
        { type: 'warmup', modo: 'bike', duration: '10 min', pace: 'Z2' },
        { type: 'run', duration: '5 km', pace: 'Z2' }] } }]
    comeCoach()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Anteprima del workout' }))
    const scheda = screen.getByText('Riscaldamento · Bike').closest('.flex-col') || document.body
    expect(within(scheda).getByText('Corsa')).toBeInTheDocument()
    expect(screen.queryByText('warmup')).not.toBeInTheDocument()
  })

  it('non esiste sul proprio profilo', async () => {
    // 🔴 L'atleta non può assegnarsi un workout: la policy RLS lo rifiuterebbe,
    // e il bottone offrirebbe un'azione che fallisce.
    comeAtleta()
    await attendi()
    expect(screen.queryByRole('button', { name: /Assegna/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Crea un workout/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "Chiedi all'IA" })).not.toBeInTheDocument()
    // Dal 21/12/2026 nemmeno «Aggiungi allenamento libero»: sta in Home.
    expect(screen.queryByRole('button', { name: /Aggiungi allenamento libero/ })).not.toBeInTheDocument()
  })
})

describe('Quello che il redesign NON toglie', () => {
  it('«Prossimi allenamenti» resta in pagina', async () => {
    // ⚠️ L'artboard disegna una giornata e si ferma a «Oggi». Togliere i
    // programmati vorrebbe dire che il coach non vede più cos'ha assegnato
    // senza aprire il calendario, e l'atleta non sa cosa lo aspetta domani.
    comeCoach()
    await attendi()
    expect(screen.getByText('Prossimi allenamenti')).toBeInTheDocument()
    expect(screen.getByText('Long Run 14 km')).toBeInTheDocument()
  })

  it('l\'allenamento di oggi è in pagina, non dentro una sezione da aprire', async () => {
    // Dal 02/12/2026 non c'è più la sezione «Oggi» sul telefono del coach:
    // oggi è il giorno aperto della settimana in cima (spec 2026-12-02).
    comeCoach()
    await attendi()
    const s = screen.getByRole('region', { name: 'Questa settimana' })
    expect(within(s).getByText('Hyrox Strength #4')).toBeInTheDocument()
  })
})

describe('L\'anagrafica', () => {
  it('è una riga sola sotto il nome', async () => {
    comeCoach()
    await attendi()
    expect(screen.getByText(/anni · 178 cm · 74 kg · 4 workout/)).toBeInTheDocument()
  })

  it('salta i campi vuoti invece di scrivere «N/A»', async () => {
    // Una cella che dice «non lo so» occupava lo stesso spazio di una che dice
    // qualcosa: erano quattro celle da 22px in mezzo schermo.
    dati.atleta = { ...ATLETA, height: null, weight: null, birth_date: null }
    comeCoach()
    await attendi()
    expect(screen.getByText('4 workout')).toBeInTheDocument()
    expect(screen.queryByText(/N\/A/)).not.toBeInTheDocument()
  })
})

describe('Garmin in anagrafica', () => {
  const anno = new Date().getFullYear()
  it('il coach legge «Garmin dal 3 nov» in coda alla riga', async () => {
    dati.garmin = [{ stato: 'attivo', collegato_at: `${anno}-11-03T10:00:00Z`, permessi: [] }]
    comeCoach()
    await attendi()
    expect(await screen.findByText(/4 workout · Garmin dal 3 nov$/)).toBeInTheDocument()
  })

  it('con un anno diverso da quello corrente lo scrive', async () => {
    dati.garmin = [{ stato: 'attivo', collegato_at: '2025-11-03T10:00:00Z', permessi: [] }]
    comeCoach()
    await attendi()
    expect(await screen.findByText(/Garmin dal 3 nov 2025/)).toBeInTheDocument()
  })

  it('da ricollegare lo dice', async () => {
    dati.garmin = [{ stato: 'da_ricollegare', collegato_at: `${anno}-11-03T10:00:00Z`, permessi: [] }]
    comeCoach()
    await attendi()
    expect(await screen.findByText(/Garmin da ricollegare/)).toBeInTheDocument()
  })

  it('non collegato, o funzione SQL assente: nessun «Garmin»', async () => {
    comeCoach()
    await attendi()
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('stato_garmin', { atleta: 'a1' }))
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
  })

  it('passando a un altro atleta la scritta del precedente sparisce subito', async () => {
    dati.garmin = [{ stato: 'attivo', collegato_at: `${anno}-11-03T10:00:00Z`, permessi: [] }]
    const impl = finto.supabase.rpc.getMockImplementation()
    // Per il secondo atleta la lettura resta in sospeso: lo stato del primo non deve restare.
    finto.supabase.rpc.mockImplementation((nome, arg) =>
      nome === 'stato_garmin' && arg?.atleta === 'a2' ? new Promise(() => {}) : impl(nome, arg))
    const Va = () => { const nav = useNavigate(); return <button onClick={() => nav('/athletes/a2')}>vai-a2</button> }
    render(
      <MemoryRouter initialEntries={['/athletes/a1']}>
        <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it' }, role: 'admin' }}>
          <Va />
          <Routes><Route path="/athletes/:id" element={<AthleteDetail />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    expect(await screen.findByText(/Garmin dal 3 nov/)).toBeInTheDocument()
    await userEvent.click(screen.getByText('vai-a2'))
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('stato_garmin', { atleta: 'a2' }))
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
    finto.supabase.rpc.mockImplementation(impl)
  })

  it('l\'atleta sul suo profilo non ha la scritta dell\'anagrafica (Garmin sta in /profile/dispositivi)', async () => {
    dati.garmin = [{ stato: 'attivo', collegato_at: `${anno}-11-03T10:00:00Z`, permessi: [] }]
    comeAtleta()
    await attendi()
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
    expect(finto.supabase.rpc).not.toHaveBeenCalledWith('stato_garmin', expect.anything())
  })
})

describe('La cancellazione del proprio account è salita in Impostazioni', () => {
  // 🔴 Il 09/09/2026 questo gesto si è spostato per la 5.1.1(v) di App Store,
  // che vuole la cancellazione «easy to find»: dentro la modale di modifica del
  // proprio profilo non la trovava nessuno. Qui resta SOLO il coach che elimina
  // un atleta, che è un'altra cosa e ha il suo cestino in «Eliminati di recente».
  //
  // Sono due test e servono entrambi: chi toglie il gesto per tutti passa il
  // primo e cade sul secondo, chi non lo toglie affatto fa il contrario.

  const apriModifica = async () => {
    const menu = await apriMenu()
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Modifica scheda' }))
  }

  it('🔴 sul PROPRIO profilo non c’è più: ora sta in Impostazioni', async () => {
    comeAtleta()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: 'Modifica profilo' }))

    expect(await screen.findByText('Salva Modifiche')).toBeInTheDocument()
    expect(screen.queryByText(/Elimina profilo/i)).not.toBeInTheDocument()
  })

  it('il coach invece elimina ancora un atleta da qui', async () => {
    comeCoach()
    await attendi()
    await apriModifica()

    expect(await screen.findByText('Elimina profilo atleta')).toBeInTheDocument()
  })
})

describe('I dialoghi centrati', () => {
  // 🔴 Stessa storia di `WorkoutDetail`: fino al 22/09/2026 le sette modali di
  // questa pagina dichiaravano `animate-in fade-in zoom-in-[0.96]`, cioè
  // tw-animate-css, che NON è installato e genera zero CSS. L'entrata non
  // c'era, e la carta era quella di prima del rework.
  it('la conferma di rimozione entra davvero, e il velo sfuma con lei', async () => {
    dati.assegnazioni = [riga(giorno(8), 'pending')]
    comeCoach()
    await attendi()
    await userEvent.click(screen.getAllByLabelText("Elimina l'allenamento")[0])

    const carta = await screen.findByRole('dialog', { name: "Eliminare l'allenamento?" })
    // Il confronto è con la COSTANTE condivisa (§9-undequadragies): sette
    // copie delle stesse classi erano il modo in cui queste modali avevano
    // già cominciato a divergere fra loro.
    CARTA_MODALE.split(' ').forEach((classe) => expect(carta).toHaveClass(classe))
    expect([...carta.classList].some((c) => c.startsWith('animate-in'))).toBe(false)
    expect(carta.parentElement).toHaveClass('velo-in')
  })
})

// La scheda compatta del coach sul telefono (02/12/2026, spec
// 2026-12-02-scheda-atleta-e-profilo): la foto grande non c'è più, la prima
// cosa è la settimana, poi «Segue il programma» e i riquadri.
describe('La scheda compatta del coach', () => {
  it('il nome resta un h1, ma la testata con la foto non c\'è', async () => {
    const { container } = comeCoach()
    await attendi()
    expect(container.querySelector('[data-modo-foto]')).toBeNull()
  })

  it('«Segue il programma» dice la percentuale e quanti su quanti', async () => {
    comeCoach()
    await attendi()
    expect(screen.getByText('Segue il programma')).toBeInTheDocument()
    expect(screen.getByText(/^1 su 3 fatti/)).toHaveTextContent('1 su 3 fattiultimi 30 giorni')
  })

  it('senza niente assegnato scrive «—», mai 0%', async () => {
    dati.assegnazioni = []
    comeCoach()
    await attendi()
    expect(screen.getByRole('group', { name: 'Aderenza: niente assegnato' })).toHaveTextContent('—')
    expect(screen.queryByLabelText(/Aderenza 0%/)).toBeNull()
  })

  it('l\'obiettivo è un riquadro, solo se c\'è una gara', async () => {
    comeCoach()
    await attendi()
    expect(screen.queryByRole('button', { name: /^Obiettivo:/ })).toBeNull()
  })

  it('con una gara il riquadro conta i giorni', async () => {
    dati.assegnazioni.push({
      id: 'ev1', completed_date: giorno(10), status: 'pending', notes: null, voice_note_url: null,
      workouts: { id: 'wev', title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true, isAutonomous: true } },
    })
    comeCoach()
    await attendi()
    expect(screen.getByRole('button', { name: /^Obiettivo: Hyrox Milano, fra 10 giorni/ })).toBeInTheDocument()
  })

  it('la sezione «Oggi» non c\'è più: oggi sta nella settimana', async () => {
    comeCoach()
    await attendi()
    expect(screen.queryByRole('region', { name: 'Oggi' })).toBeNull()
    const s = screen.getByRole('region', { name: 'Questa settimana' })
    expect(within(s).getByText('Hyrox Strength #4')).toBeInTheDocument()
  })
})

// Gli atleti test del centro demo (`[TEST]` in testa alla nota, tools/centro-demo.sql).
describe('L\'atleta test', () => {
  it('ha la pillola «Test» e il marcatore non si vede', async () => {
    dati.atleta = { ...ATLETA, notes: '[TEST]\nVa forte al mattino' }
    comeCoach()
    await attendi()
    expect(screen.getByText('Test')).toBeInTheDocument()
    expect(screen.queryByText(/\[TEST\]/)).not.toBeInTheDocument()
  })

  it('togliere la pausa lo lascia atleta test', async () => {
    dati.atleta = { ...ATLETA, notes: '[TEST]\n[PAUSA: 2026-12-01]\nnota' }
    comeCoach()
    await attendi()
    const menu = await apriMenu()
    await userEvent.click(within(menu).getByRole('menuitem', { name: /Riattiva Marco/ }))
    await waitFor(() => expect(finto.chiamateA('athletes', 'update').length).toBeGreaterThan(0))
    expect(finto.chiamateA('athletes', 'update').at(-1).args[0]).toEqual({ notes: '[TEST]\nnota' })
  })
})
