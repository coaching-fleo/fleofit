import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, within, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { Capacitor } from '@capacitor/core'

// Il regista del tutorial (Tutorial.jsx) montato da App.jsx (`GuideAvvio.jsx`):
// chi lo vede partire da solo, chi no, la ripresa a tappa, gli eventi che
// fanno avanzare i passi «fai», i bottoni del passo, e la convivenza con
// «Collega il tuo orologio». I capitoli veri li scrivono i Task 10 e 11:
// qui ci sono due capitoli finti, caricati dallo stesso punto.

const ctrl = await vi.hoisted(async () => ({ capitoli: {}, centri: [], attesaCentri: null, montaggiOrologio: 0, ia: true, chiestaIa: [], workouts: {}, letture: [], attesaWorkout: null }))

// Solo la lettura del workout del capitolo 1 (tappa B del capitolo 2).
vi.mock('../../supabaseClient', () => ({ supabase: {
  from: (tabella) => ({ select: () => ({ eq: (_c, id) => ({ maybeSingle: async () => {
    ctrl.letture.push([tabella, id])
    if (ctrl.attesaWorkout) await ctrl.attesaWorkout
    return { data: ctrl.workouts[id] ?? null, error: null }
  } }) }) }),
} }))
vi.mock('../tutorial/caricaCapitolo', () => ({
  caricaCapitolo: vi.fn(async (nome) => ctrl.capitoli[nome] ?? null),
}))
vi.mock('../../lib/centroDb', () => ({
  leggiMieiCentri: vi.fn(async () => {
    if (ctrl.attesaCentri) await ctrl.attesaCentri
    return { disponibile: true, centri: ctrl.centri }
  }),
}))
vi.mock('../CollegaOrologio', async () => {
  const { useEffect } = await import('react')
  return {
    default: function OrologioFinto() {
      useEffect(() => { ctrl.montaggiOrologio++ }, [])
      return <p>Collega il tuo orologio</p>
    },
  }
})
// L'IA del coach (il passo 9 del capitolo 1 cambia testo): la lettura vera va a Supabase.
vi.mock('../../useIaAbilitata', () => ({
  iaAbilitataOra: vi.fn(async (user, role) => { ctrl.chiestaIa.push([user?.email, role]); return ctrl.ia }),
}))

const GuideAvvio = (await import('../GuideAvvio')).default
const { ATTESA_ALTROVE_MS } = await import('../tutorial/CorniceTutorial')
const { statoTutorial, CHIAVE_TUTORIAL } = await import('../../lib/tutorialVisto')
const { apriTutorial, segnalaTutorial, tutorialInCorso } = await import('../../lib/tutorialEventi')

const UID = 'u1'
const UTENTE = { id: UID, email: 'coach@prova.it', user_metadata: {} }
const NUOVO = { capitolo1: null, capitolo2: { tappa: null, stato: null }, cardChiusa: false }

const capitolo1 = () => [
  { id: 'ciao', tipo: 'guarda', guida: null, titolo: 'Benvenuto di prova', testo: '',
    bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Lascia stare', azione: 'salta' }] },
  { id: 'crea', tipo: 'fai', guida: null, titolo: 'Salva il workout', testo: '', finito: (e) => e.tipo === 'salvato' },
  { id: 'fine', tipo: 'guarda', guida: null, titolo: 'Fatto di prova', testo: '',
    bottoni: [{ etichetta: 'Continua', azione: 'capitolo2' }, { etichetta: 'Più tardi', azione: 'piu_tardi' }] },
]
const passo = (id, titolo, altro = {}) => ({ id, tipo: 'guarda', guida: null, titolo, testo: '', ...altro })
const capitolo2 = () => ({
  A: [passo('a1', 'Tappa A uno')],
  B: [passo('b1', 'Tappa B uno', { rotta: '/create' })],
  C: [passo('c1', 'Tappa C uno'), passo('c2', 'Tappa C due')],
  D: [{ id: 'd1', tipo: 'fai', guida: null, titolo: 'Tappa D uno', testo: '', finito: (e) => e.tipo === 'rotta' && e.rotta === '/athletes' }],
  E: [passo('e1', 'Tappa E uno')],
})

// Un tasto dell'app con il suo `data-guida` (e un rettangolo vero: jsdom dà zero).
function TastoFinto({ guida }) {
  const misura = (el) => {
    if (el) el.getBoundingClientRect = () => ({ top: 300, left: 100, width: 120, height: 48, right: 220, bottom: 348, x: 100, y: 300 })
  }
  return <button type="button" ref={misura} data-guida={guida}>{guida}</button>
}

function Rotta() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      {/* Il nome della settimana c'è solo nella settimana nuova, «Nuova» solo in Modelli → Settimane. */}
      {pathname === '/scheletri/nuovo' && <TastoFinto guida="settimana-nome" />}
      {pathname === '/modelli' && search === '?tipo=settimana' && <TastoFinto guida="settimana-nuova" />}
      {pathname === '/' && <TastoFinto guida="tasto-casa" />}
      <p data-testid="rotta">{pathname}</p>
      <p data-testid="ricerca">{search}</p>
      <button type="button" onClick={() => navigate('/athletes')}>vai agli atleti</button>
      <button type="button" onClick={() => navigate('/')}>torna a casa</button>
      <button type="button" onClick={() => navigate('/create')}>vai al builder</button>
      <button type="button" onClick={() => navigate('/modelli')}>vai ai modelli</button>
      <button type="button" onClick={() => navigate('/settings')}>vai alle impostazioni</button>
    </>
  )
}

function monta({ role = 'coach', percorso = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[percorso]}>
      <Routes>
        <Route path="*" element={<><GuideAvvio user={UTENTE} role={role} /><Rotta /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

const scrivi = (stato) => localStorage.setItem(CHIAVE_TUTORIAL + UID, JSON.stringify(stato))
const attesa = () => act(() => new Promise((r) => setTimeout(r, 60)))
const fumetto = (nome) => screen.findByRole('dialog', { name: nome })
/**
 * Il fumetto «Torniamo al passo.»: si avanza l'orologio finto finché arriva, in modo ASINCRONO.
 * Con `act(() => vi.advanceTimersByTime())` dentro un `waitFor` i due test «Salta questo passo»
 * fallivano circa una volta su sei (21/12/2026): il disegno con il tasto mancante arrivava, ma il
 * suo effetto, quello che arma l'attesa di 4 s, restava in coda a React e partiva solo allo
 * smontaggio del test. Un `act` asincrono svuota quella coda prima di avanzare l'orologio.
 */
const fumettoPerso = async () => {
  for (let i = 0; i < 10; i++) {
    const trovato = screen.queryByRole('dialog', { name: 'Torniamo al passo.' })
    if (trovato) return trovato
    await act(async () => { await vi.advanceTimersByTimeAsync(4100) })
  }
  throw new Error('il fumetto «Torniamo al passo.» non è arrivato')
}

beforeEach(() => {
  localStorage.clear()
  ctrl.capitoli = { capitolo1, capitolo2 }
  ctrl.centri = []
  ctrl.attesaCentri = null
  ctrl.montaggiOrologio = 0
  ctrl.ia = true
  ctrl.chiestaIa = []
  ctrl.workouts = {}
  ctrl.letture = []
  ctrl.attesaWorkout = null
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('Chi vede partire il tutorial da solo', () => {
  it('coach nuovo su /: si apre il capitolo 1', async () => {
    scrivi(NUOVO)
    monta()
    expect(await fumetto('Benvenuto di prova')).toBeInTheDocument()
  })

  it('la guida degli scheletri non si apre più da sola (la sostituisce il capitolo 2)', () => {
    const app = readFileSync('src/App.jsx', 'utf8')
    expect(app).not.toMatch(/<GuidaScheletri\s+automatica/)
    expect(app).not.toMatch(/GuidaScheletriSeServe/)
  })

  it('nativo con «Collega il tuo orologio» da vedere: il capitolo 1 aspetta il prossimo avvio', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    scrivi(NUOVO)
    monta()
    expect(await screen.findByText('Collega il tuo orologio')).toBeInTheDocument()
    await attesa()
    expect(screen.queryByRole('dialog', { name: 'Benvenuto di prova' })).not.toBeInTheDocument()
  })

  it('con il tutorial aperto «Collega il tuo orologio» non gli sale sopra', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    monta({ role: 'admin' })
    expect(await screen.findByText('Collega il tuo orologio')).toBeInTheDocument()
    act(() => { apriTutorial('capitolo1', { daCapo: true }) })
    expect(await fumetto('Benvenuto di prova')).toBeInTheDocument()
    // `onAttivo` arriva un disegno dopo il fumetto: si aspetta, non si guarda nello stesso istante.
    await waitFor(() => expect(screen.queryByText('Collega il tuo orologio')).not.toBeInTheDocument())
  })

  it('chi si è iscritto come centro non lo vede', async () => {
    scrivi(NUOVO)
    localStorage.setItem(`pushfit_richiesta_staff_${UID}`, JSON.stringify({ tipo: 'centro', nomeCentro: 'Box' }))
    monta()
    await attesa()
    expect(screen.queryByRole('dialog', { name: 'Benvenuto di prova' })).not.toBeInTheDocument()
  })

  it('admin: nessuna apertura da solo, ma apriTutorial (Impostazioni) lo apre', async () => {
    scrivi(NUOVO)
    monta({ role: 'admin', percorso: '/' })
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    act(() => { apriTutorial('capitolo1', { daCapo: true }) })
    expect(await fumetto('Benvenuto di prova')).toBeInTheDocument()
  })

  it('coach già iscritto: su / niente, su /modelli parte il capitolo 2 dalla tappa A', async () => {
    const { unmount } = monta()
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    unmount()
    monta({ percorso: '/modelli' })
    expect(await fumetto('Tappa A uno')).toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2).toEqual({ tappa: 'A', stato: 'in_corso' })
  })

  it('senza i file dei capitoli non si apre niente, e niente si rompe', async () => {
    ctrl.capitoli = {}
    scrivi(NUOVO)
    monta()
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('rotta')).toHaveTextContent('/')
  })
})

describe('Il capitolo 1', () => {
  // I passi 2–4 sono «guarda»: lo schermo resta toccabile, e chi tocca la voce
  // accesa prima di «Avanti» è già sulla pagina quando parte il «fai». Senza il
  // controllo all'ingresso il passo aspettava un cambio di pagina che non arriva.
  it('un «fai» già fatto all\'ingresso va avanti da solo: Atleti e «+» del capitolo vero', async () => {
    const { capitolo1: vero } = await import('../tutorial/capitolo1')
    ctrl.capitoli = { capitolo1: vero, capitolo2 }
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Benvenuto in PUSHFIT.')).getByRole('button', { name: 'Iniziamo' }))
    for (const titolo of ['Home', 'Calendario']) {
      fireEvent.click(within(await fumetto(titolo)).getByRole('button', { name: 'Avanti' }))
    }
    // Sull'ultima voce della barra il coach tocca già l'ingranaggio.
    await fumetto('Libreria')
    fireEvent.click(screen.getByRole('button', { name: 'vai alle impostazioni' }))
    fireEvent.click(within(await fumetto('Libreria')).getByRole('button', { name: 'Avanti' }))
    // Già in Impostazioni: il passo dell'ingranaggio va avanti da solo, e i codici
    // si vedono lì, senza che la guida porti da nessuna parte.
    expect(await fumetto('Codici invito.')).toBeInTheDocument()
    expect(screen.getByTestId('rotta')).toHaveTextContent('/settings')
    // Da lì il coach tocca già Atleti.
    fireEvent.click(screen.getByRole('button', { name: 'vai agli atleti' }))
    fireEvent.click(within(await fumetto('Codici invito.')).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('Questo è Marco.')).toBeInTheDocument()
    // E da Marco apre già il builder.
    fireEvent.click(screen.getByRole('button', { name: 'vai al builder' }))
    fireEvent.click(within(await fumetto('Questo è Marco.')).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('Scegli una disciplina.')).toBeInTheDocument()
  })

  it('i bottoni del passo, l\'evento che fa avanzare il «fai», e «Continua» che apre il capitolo 2', async () => {
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    expect(await fumetto('Salva il workout')).toBeInTheDocument()
    act(() => { segnalaTutorial('foglio-aperto') })
    expect(screen.getByRole('dialog', { name: 'Salva il workout' })).toBeInTheDocument()
    act(() => { segnalaTutorial('salvato') })
    const fine = await fumetto('Fatto di prova')
    expect(within(fine).getByLabelText('Passo 3 di 3')).toBeInTheDocument()
    fireEvent.click(within(fine).getByRole('button', { name: 'Continua' }))
    expect(await fumetto('Tappa A uno')).toBeInTheDocument()
    expect(statoTutorial(UID).capitolo1).toBe('fatto')
    expect(statoTutorial(UID).capitolo2).toEqual({ tappa: 'A', stato: 'in_corso' })
  })

  it('«Più tardi» chiude: capitolo 1 fatto, il 2 resta da fare (la card in Home rimane)', async () => {
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    act(() => { segnalaTutorial('salvato') })
    fireEvent.click(within(await fumetto('Fatto di prova')).getByRole('button', { name: 'Più tardi' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID)).toMatchObject({ capitolo1: 'fatto', capitolo2: { stato: null }, cardChiusa: false })
  })

  it('l\'IA non ancora abilitata: il regista la chiede e ricostruisce i passi con `iaAbilitata: false`', async () => {
    ctrl.ia = false
    ctrl.capitoli = {
      capitolo1: (uid, { iaAbilitata = null } = {}) => [
        passo('ciao', 'Benvenuto di prova'),
        passo('ia', iaAbilitata === false ? 'IA non ancora attiva' : 'IA accesa'),
      ],
      capitolo2,
    }
    scrivi(NUOVO)
    monta()
    const primo = await fumetto('Benvenuto di prova')
    await attesa()
    expect(ctrl.chiestaIa).toEqual([['coach@prova.it', 'coach']])
    fireEvent.click(within(primo).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('IA non ancora attiva')).toBeInTheDocument()
  })

  it('mentre è aperto si sa (tutorialInCorso), e chiuso non più', async () => {
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    expect(tutorialInCorso()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Salta' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).getByRole('button', { name: 'Salta' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(tutorialInCorso()).toBe(false)
  })

  it('il bottone «salta» del passo chiude e segna il capitolo come saltato', async () => {
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Lascia stare' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID).capitolo1).toBe('saltato')
  })
})

describe('Il capitolo 2', () => {
  it('riparte dalla tappa salvata, conta i passi della tappa e salva la tappa nuova', async () => {
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/modelli' })
    const c1 = await fumetto('Tappa C uno')
    expect(within(c1).getByLabelText('Passo 1 di 2')).toBeInTheDocument()
    fireEvent.click(within(c1).getByRole('button', { name: 'Avanti' }))
    fireEvent.click(within(await fumetto('Tappa C due')).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('Tappa D uno')).toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2).toEqual({ tappa: 'D', stato: 'in_corso' })
  })

  it('un passo con `rotta` porta lì; un cambio di rotta fa avanzare il «fai» che lo aspetta', async () => {
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2', { daCapo: true }) })
    fireEvent.click(within(await fumetto('Tappa A uno')).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('Tappa B uno')).toBeInTheDocument()
    expect(screen.getByTestId('rotta')).toHaveTextContent('/create')
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Tappa B uno' })).getByRole('button', { name: 'Avanti' }))
    fireEvent.click(within(await fumetto('Tappa C uno')).getByRole('button', { name: 'Avanti' }))
    fireEvent.click(within(await fumetto('Tappa C due')).getByRole('button', { name: 'Avanti' }))
    expect(await fumetto('Tappa D uno')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'vai agli atleti' }))
    expect(await fumetto('Tappa E uno')).toBeInTheDocument()
  })

  it('una settimana riaperta a metà: le sedute già messe fanno avanzare tutti i giorni pieni, non solo il primo', async () => {
    const sedute = (giorno) => (e) => e.tipo === 'settimana-sedute' && (e.perGiorno?.[giorno] || 0) >= 1
    ctrl.capitoli = { capitolo1, capitolo2: () => ({
      A: [passo('a1', 'Tappa A uno')], B: [passo('b1', 'Tappa B uno')],
      C: [
        { id: 'lun', tipo: 'fai', guida: null, titolo: 'Lunedì di prova', testo: '', finito: sedute(0) },
        { id: 'mer', tipo: 'fai', guida: null, titolo: 'Mercoledì di prova', testo: '', finito: sedute(2) },
        { id: 'ven', tipo: 'fai', guida: null, titolo: 'Venerdì di prova', testo: '', finito: sedute(4) },
      ],
      D: [passo('d1', 'Tappa D uno')], E: [passo('e1', 'Tappa E uno')],
    }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/scheletri/nuovo' })
    act(() => { apriTutorial('capitolo2') })
    expect(await fumetto('Lunedì di prova')).toBeInTheDocument()
    // La guida delle settimane, montandosi: lunedì e mercoledì pieni.
    act(() => { segnalaTutorial('settimana-sedute', { perGiorno: [1, 0, 1, 0, 0, 0, 0] }) })
    expect(await fumetto('Venerdì di prova')).toBeInTheDocument()
  })

  // Prova del 21/12/2026: il tutorial ripreso con la guida già aperta (alla schermata
  // dei giorni) restava fermo su «Nome e discipline», che aspettava una schermata già passata.
  it('ripreso con la guida già aperta: la schermata e le sedute già mandate fanno avanzare', async () => {
    const schermata = (n) => (e) => e.tipo === 'settimana-passo' && Number(e.passo) >= n
    const sedute = (giorno) => (e) => e.tipo === 'settimana-sedute' && (e.perGiorno?.[giorno] || 0) >= 1
    ctrl.capitoli = { capitolo1, capitolo2: () => ({
      A: [passo('a1', 'Tappa A uno')], B: [passo('b1', 'Tappa B uno')],
      C: [
        { id: 'nome', tipo: 'fai', guida: null, titolo: 'Nome di prova', testo: '', finito: schermata(2) },
        { id: 'giorni', tipo: 'fai', guida: null, titolo: 'Giorni di prova', testo: '', finito: schermata(3) },
        { id: 'lun', tipo: 'fai', guida: null, titolo: 'Lunedì di prova', testo: '', finito: sedute(0) },
        { id: 'mer', tipo: 'fai', guida: null, titolo: 'Mercoledì di prova', testo: '', finito: sedute(2) },
      ],
      D: [passo('d1', 'Tappa D uno')], E: [passo('e1', 'Tappa E uno')],
    }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/scheletri/nuovo' })
    // La guida, montata prima che il tutorial si riapra: terza schermata, lunedì pieno.
    act(() => {
      segnalaTutorial('settimana-passo', { passo: 3 })
      segnalaTutorial('settimana-sedute', { perGiorno: [1, 0, 0, 0, 0, 0, 0] })
    })
    act(() => { apriTutorial('capitolo2') })
    expect(await fumetto('Mercoledì di prova')).toBeInTheDocument()
  })

  it('«Salta questo passo» salta un passo, anche nel capitolo 2', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo2: () => ({
      A: [{ id: 'x', tipo: 'fai', guida: 'non-esiste', titolo: 'Tasto assente', testo: '', finito: () => false }, passo('a2', 'Tappa A due')],
      B: [passo('b1', 'Tappa B uno')],
    }) }
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2', { daCapo: true }) })
    await fumetto('Tasto assente')
    act(() => { vi.advanceTimersByTime(4100) })
    // Si aspetta il fumetto «perso» con `fumettoPerso`, che avanza l'orologio in modo asincrono.
    fireEvent.click(within(await fumettoPerso()).getByRole('button', { name: 'Salta questo passo' }))
    expect(await fumetto('Tappa A due')).toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2).toEqual({ tappa: 'A', stato: 'in_corso' })
    expect(screen.queryByText(/Salta questa tappa/)).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('«Salta questo passo» con `saltaFinoA` arriva al passo indicato', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo2: () => ({
      A: [
        { id: 'x', tipo: 'fai', guida: 'non-esiste', titolo: 'Tasto assente', testo: '', finito: () => false, saltaFinoA: 'a3' },
        passo('a2', 'Tappa A due'),
        passo('a3', 'Tappa A tre'),
      ],
      B: [passo('b1', 'Tappa B uno')],
    }) }
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2', { daCapo: true }) })
    await fumetto('Tasto assente')
    act(() => { vi.advanceTimersByTime(4100) })
    // Si aspetta il fumetto «perso» con `fumettoPerso`, che avanza l'orologio in modo asincrono.
    fireEvent.click(within(await fumettoPerso()).getByRole('button', { name: 'Salta questo passo' }))
    expect(await fumetto('Tappa A tre')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('passo libero, cambio pagina: perso subito, e «Riportami lì» torna sulla pagina del passo', async () => {
    ctrl.capitoli = { capitolo1, capitolo2: () => ({
      A: [passo('a1', 'Tappa A uno')], B: [passo('b1', 'Tappa B uno')],
      C: [{ id: 'c-nome', tipo: 'fai', libero: true, guida: 'settimana-nome', titolo: 'Dai un nome di prova', testo: '', finito: () => false }],
    }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/scheletri/nuovo' })
    act(() => { apriTutorial('capitolo2') })
    await fumetto('Dai un nome di prova')
    // Il coach tocca la barra e va in Home: il fumetto lo dice quasi subito (300 ms).
    fireEvent.click(screen.getByRole('button', { name: 'torna a casa' }))
    await act(async () => {})
    // (Dentro `act` i disegni aspettano la fine: l'attesa va in un secondo `act`.)
    await act(() => new Promise((r) => setTimeout(r, ATTESA_ALTROVE_MS + 50)))
    expect(screen.getByTestId('rotta')).toHaveTextContent(/^\/$/)
    expect(screen.getByText('Torniamo al passo.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Riportami lì' }))
    expect(await fumetto('Dai un nome di prova')).toBeInTheDocument()
    expect(screen.getByTestId('rotta')).toHaveTextContent('/scheletri/nuovo')
    expect(screen.queryByText('Torniamo al passo.')).not.toBeInTheDocument()
  })

  it('«Riportami lì» tiene la ricerca della pagina: Modelli → Settimane, non Modelli', async () => {
    ctrl.capitoli = { capitolo1, capitolo2: () => ({
      A: [passo('a1', 'Tappa A uno')], B: [passo('b1', 'Tappa B uno')],
      C: [{ id: 'c-nuova', tipo: 'fai', guida: 'settimana-nuova', rotta: '/modelli?tipo=settimana', titolo: 'Tocca Nuova di prova', testo: '', finito: () => false }],
    }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2') })
    await fumetto('Tocca Nuova di prova')
    await waitFor(() => expect(screen.getByTestId('ricerca')).toHaveTextContent('?tipo=settimana'))
    await attesa()
    fireEvent.click(screen.getByRole('button', { name: 'torna a casa' }))
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    await waitFor(() => expect(screen.getByTestId('rotta')).toHaveTextContent('/modelli'))
    expect(screen.getByTestId('ricerca')).toHaveTextContent('?tipo=settimana')
    expect(await fumetto('Tocca Nuova di prova')).toBeInTheDocument()
  })

  it('«Riportami lì» quando cambia solo la ricerca (Modelli senza le Settimane): torna alla ricerca giusta', async () => {
    ctrl.capitoli = { capitolo1, capitolo2: () => ({
      A: [passo('a1', 'Tappa A uno')], B: [passo('b1', 'Tappa B uno')],
      C: [{ id: 'c-nuova', tipo: 'fai', guida: 'settimana-nuova', rotta: '/modelli?tipo=settimana', titolo: 'Tocca Nuova di prova', testo: '', finito: () => false }],
    }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'C', stato: 'in_corso' } })
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2') })
    await fumetto('Tocca Nuova di prova')
    await waitFor(() => expect(screen.getByTestId('ricerca')).toHaveTextContent('?tipo=settimana'))
    await attesa()
    fireEvent.click(screen.getByRole('button', { name: 'vai ai modelli' }))
    // Stessa pagina per il confronto (la ricerca non conta): 1,5 s.
    const perso = await screen.findByRole('dialog', { name: 'Torniamo al passo.' }, { timeout: 3000 })
    fireEvent.click(within(perso).getByRole('button', { name: 'Riportami lì' }))
    await waitFor(() => expect(screen.getByTestId('ricerca')).toHaveTextContent('?tipo=settimana'))
    expect(await fumetto('Tocca Nuova di prova')).toBeInTheDocument()
  })

  it('«Riportami lì» verso il passo prima: il passo non si chiude sulla pagina da cui si parte', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    // «Apri» si fa toccando il tasto di casa, che porta al builder; «Dentro» chiede di tornare ad «Apri».
    ctrl.capitoli = { capitolo1: () => [
      { id: 'apri', tipo: 'fai', guida: 'tasto-casa', titolo: 'Apri di prova', testo: '', finito: (e) => e.tipo === 'rotta' && e.pathname === '/create' },
      { id: 'dentro', tipo: 'fai', guida: 'mai-presente', titolo: 'Dentro di prova', testo: '', finito: () => false, ritorno: 'apri' },
    ] }
    scrivi(NUOVO)
    monta()
    await fumetto('Apri di prova')
    await attesa()
    fireEvent.click(screen.getByRole('button', { name: 'vai al builder' }))
    await fumetto('Dentro di prova')
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    await attesa()
    // Torna in Home, sul passo «Apri»: la pagina vecchia (il builder) non lo dà per fatto.
    expect(screen.getByTestId('rotta')).toHaveTextContent(/^\/$/)
    expect(screen.getByRole('dialog', { name: 'Apri di prova' })).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('«Riportami lì» dopo un salto: torna dove la guida ha visto l\'ultimo tasto, non dove il passo è cominciato', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo1: () => [
      { id: 'a', tipo: 'fai', guida: 'tasto-casa', titolo: 'Passo A', testo: '', finito: () => false },
      { id: 'b', tipo: 'fai', guida: 'mai-presente', titolo: 'Passo B', testo: '', finito: () => false },
    ] }
    scrivi(NUOVO)
    monta()
    await fumetto('Passo A')
    await attesa()
    // Il tasto di A si è visto in Home; il coach va agli atleti e salta A.
    fireEvent.click(screen.getByRole('button', { name: 'vai agli atleti' }))
    await act(async () => {})
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Salta questo passo' }))
    // B comincia sugli atleti, e il suo tasto non c'è mai.
    await fumetto('Passo B')
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    await waitFor(() => expect(screen.getByTestId('rotta')).toHaveTextContent(/^\/$/))
    expect(await fumetto('Passo B')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('«Riportami lì» su un passo senza rotta e senza tasto mai visto: torna alla pagina dove il passo è cominciato', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo1: () => [
      passo('p0', 'Passo zero'),
      { id: 'p1', tipo: 'fai', guida: 'mai-presente', titolo: 'Passo uno', testo: '', finito: () => false },
    ] }
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Passo zero')).getByRole('button', { name: 'Avanti' }))
    await fumetto('Passo uno')
    fireEvent.click(screen.getByRole('button', { name: 'vai agli atleti' }))
    expect(screen.getByTestId('rotta')).toHaveTextContent('/athletes')
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    await waitFor(() => expect(screen.getByTestId('rotta')).toHaveTextContent(/^\/$/))
    expect(await fumetto('Passo uno')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('due «Riportami lì» di fila con il tasto ancora assente: la seconda torna al passo prima', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo1: () => [
      passo('p0', 'Passo zero'),
      { id: 'p1', tipo: 'fai', guida: 'mai-presente', titolo: 'Passo uno', testo: '', finito: () => false },
    ] }
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Passo zero')).getByRole('button', { name: 'Avanti' }))
    await fumetto('Passo uno')
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    // Il primo tentativo: lo stesso passo, da capo.
    expect(await fumetto('Passo uno')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    // Il secondo: il passo prima, che non gira a vuoto.
    expect(await fumetto('Passo zero')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('«Riportami lì» con `ritorno` rifà il passo indicato', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    ctrl.capitoli = { capitolo1: () => [
      passo('p0', 'Passo zero'),
      passo('p1', 'Passo uno'),
      { id: 'p2', tipo: 'fai', guida: 'mai-presente', titolo: 'Passo due', testo: '', finito: () => false, ritorno: 'p0' },
    ] }
    scrivi(NUOVO)
    monta()
    fireEvent.click(within(await fumetto('Passo zero')).getByRole('button', { name: 'Avanti' }))
    fireEvent.click(within(await fumetto('Passo uno')).getByRole('button', { name: 'Avanti' }))
    await fumetto('Passo due')
    act(() => { vi.advanceTimersByTime(4100) })
    fireEvent.click(within(await fumetto('Torniamo al passo.')).getByRole('button', { name: 'Riportami lì' }))
    expect(await fumetto('Passo zero')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('ricorda il workout salvato nel capitolo 1 e lo passa al capitolo 2 solo se c\'è ancora ed è suo', async () => {
    const HYROX = { category: 'Hyrox', blocks: [{ type: 'EMOM' }] }
    scrivi(NUOVO)
    const { unmount } = monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    await fumetto('Salva il workout')
    act(() => { segnalaTutorial('salvato', { workoutId: 'w-cap1' }) })
    await fumetto('Fatto di prova')
    expect(JSON.parse(localStorage.getItem(CHIAVE_TUTORIAL + UID)).workoutCapitolo1).toBe('w-cap1')
    unmount()

    const ricevute = []
    ctrl.capitoli = { capitolo2: (_uid, opzioni) => { ricevute.push(opzioni); return { A: [passo('a1', 'Tappa A uno')] } } }
    const apri = async () => {
      const m = monta({ percorso: '/settings' })
      act(() => { apriTutorial('capitolo2', { daCapo: true }) })
      await fumetto('Tappa A uno')
      m.unmount()
      return ricevute.at(-1)
    }
    ctrl.workouts = { 'w-cap1': { id: 'w-cap1', creato_da: UID, sections: HYROX } }
    expect(await apri()).toEqual({ workoutId: 'w-cap1' })
    expect(ctrl.letture.at(-1)).toEqual(['workouts', 'w-cap1'])
    // Di un altro coach, eliminato, o non più un Hyrox con blocchi: si comincia un workout nuovo.
    ctrl.workouts = { 'w-cap1': { id: 'w-cap1', creato_da: 'altro', sections: HYROX } }
    expect(await apri()).toEqual({ workoutId: null })
    ctrl.workouts = {}
    expect(await apri()).toEqual({ workoutId: null })
    ctrl.workouts = { 'w-cap1': { id: 'w-cap1', creato_da: UID, sections: { category: 'Hyrox', blocks: [] } } }
    expect(await apri()).toEqual({ workoutId: null })
  })

  it('senza un workout del capitolo 1 non legge niente e la tappa B parte da un workout nuovo', async () => {
    const ricevute = []
    ctrl.capitoli = { capitolo2: (_uid, opzioni) => { ricevute.push(opzioni); return { A: [passo('a1', 'Tappa A uno')] } } }
    monta({ percorso: '/settings' })
    act(() => { apriTutorial('capitolo2', { daCapo: true }) })
    await fumetto('Tappa A uno')
    expect(ricevute.at(-1)).toEqual({ workoutId: null })
    expect(ctrl.letture).toEqual([])
  })

  it('«Più tardi» premuto mentre si legge il workout del capitolo 1: il capitolo 2 non si apre', async () => {
    let rispondi
    ctrl.attesaWorkout = new Promise((ok) => { rispondi = ok })
    ctrl.workouts = { 'w-cap1': { id: 'w-cap1', creato_da: UID, sections: { category: 'Hyrox', blocks: [{}] } } }
    scrivi({ ...NUOVO, workoutCapitolo1: 'w-cap1' })
    monta()
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    await fumetto('Salva il workout')
    act(() => { segnalaTutorial('salvato', { workoutId: 'w-cap1' }) })
    const fine = await fumetto('Fatto di prova')
    fireEvent.click(within(fine).getByRole('button', { name: 'Continua' }))
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    expect(ctrl.letture).toEqual([['workouts', 'w-cap1']])
    // La lettura è ancora in corso: il fumetto del capitolo 1 è lì, e il coach sceglie «Più tardi».
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Fatto di prova' })).getByRole('button', { name: 'Più tardi' }))
    await act(async () => { rispondi(); await new Promise((r) => setTimeout(r, 60)) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID).capitolo1).toBe('fatto')
    expect(statoTutorial(UID).capitolo2.stato).not.toBe('in_corso')
  })

  it('«Manda il codice a un atleta» chiude il capitolo come fatto e apre i codici invito', async () => {
    ctrl.capitoli = { capitolo2: () => ({ E: [passo('fine', 'Fine di prova', {
      bottoni: [{ etichetta: 'Manda il codice a un atleta', azione: 'codice' }, { etichetta: 'Fatto', azione: 'avanti' }],
    })] }) }
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'E', stato: 'in_corso' } })
    monta({ percorso: '/modelli' })
    fireEvent.click(within(await fumetto('Fine di prova')).getByRole('button', { name: 'Manda il codice a un atleta' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2.stato).toBe('fatto')
    expect(screen.getByTestId('rotta')).toHaveTextContent('/settings')
    expect(screen.getByTestId('ricerca')).toHaveTextContent('?codici=1')
  })

  it('l\'ultimo «Avanti» chiude il capitolo come fatto; «Salta» in alto lo segna saltato', async () => {
    scrivi({ ...NUOVO, capitolo1: 'fatto', capitolo2: { tappa: 'E', stato: 'in_corso' } })
    const { unmount } = monta({ percorso: '/modelli' })
    fireEvent.click(within(await fumetto('Tappa E uno')).getByRole('button', { name: 'Avanti' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2.stato).toBe('fatto')
    unmount()

    localStorage.clear()
    monta({ percorso: '/modelli' })
    await fumetto('Tappa A uno')
    fireEvent.click(screen.getByRole('button', { name: 'Salta' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).getByRole('button', { name: 'Salta' }))
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(statoTutorial(UID).capitolo2.stato).toBe('saltato')
  })
})

describe('Fix round 1', () => {
  it('titolare di un centro: il capitolo 2 non parte da solo su /modelli, ma da Impostazioni sì', async () => {
    ctrl.centri = [{ id: 'c1', nome: 'Box', ruolo: 'titolare' }]
    monta({ percorso: '/modelli' })
    await attesa()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    act(() => { apriTutorial('capitolo2', { daCapo: true }) })
    expect(await fumetto('Tappa A uno')).toBeInTheDocument()
  })

  it('chi è solo coach in un centro conta come coach: il capitolo 2 parte', async () => {
    ctrl.centri = [{ id: 'c1', nome: 'Box', ruolo: 'coach' }]
    monta({ percorso: '/modelli' })
    expect(await fumetto('Tappa A uno')).toBeInTheDocument()
  })

  it('il capitolo 1 non si apre su un\'altra pagina se il coach se ne va mentre si leggono i centri; tornato su / si apre', async () => {
    scrivi(NUOVO)
    let sblocca
    ctrl.attesaCentri = new Promise((r) => { sblocca = r })
    monta()
    fireEvent.click(screen.getByRole('button', { name: 'vai agli atleti' }))
    expect(screen.getByTestId('rotta')).toHaveTextContent('/athletes')
    await act(async () => { sblocca(); await new Promise((r) => setTimeout(r, 30)) })
    expect(screen.queryByRole('dialog', { name: 'Benvenuto di prova' })).not.toBeInTheDocument()
    ctrl.attesaCentri = null
    fireEvent.click(screen.getByRole('button', { name: 'torna a casa' }))
    expect(await fumetto('Benvenuto di prova')).toBeInTheDocument()
  })

  it('«Continua» passa al capitolo 2 senza chiudere: «Collega il tuo orologio» non risale in mezzo', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    monta({ role: 'admin' })
    await screen.findByText('Collega il tuo orologio')
    expect(ctrl.montaggiOrologio).toBe(1)
    act(() => { apriTutorial('capitolo1', { daCapo: true }) })
    fireEvent.click(within(await fumetto('Benvenuto di prova')).getByRole('button', { name: 'Iniziamo' }))
    act(() => { segnalaTutorial('salvato') })
    fireEvent.click(within(await fumetto('Fatto di prova')).getByRole('button', { name: 'Continua' }))
    expect(await fumetto('Tappa A uno')).toBeInTheDocument()
    await attesa()
    expect(screen.queryByText('Collega il tuo orologio')).not.toBeInTheDocument()
    expect(ctrl.montaggiOrologio).toBe(1)
  })

  it.each([['senza chiave (coach già iscritto)', null], ['capitolo 1 già fatto', 'fatto']])(
    'rivisto da Impostazioni e lasciato a metà (%s): al prossimo avvio non riparte da solo', async (_, prima) => {
      if (prima) scrivi({ ...NUOVO, capitolo1: prima })
      const { unmount } = monta({ percorso: '/settings' })
      act(() => { apriTutorial('capitolo1', { daCapo: true }) })
      await fumetto('Benvenuto di prova')
      unmount() // l'app si chiude a metà
      expect(statoTutorial(UID).capitolo1).toBe(prima ?? 'saltato')
      monta({ percorso: '/' })
      await attesa()
      expect(screen.queryByRole('dialog', { name: 'Benvenuto di prova' })).not.toBeInTheDocument()
    })
})
