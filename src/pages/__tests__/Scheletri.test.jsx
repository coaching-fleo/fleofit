import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import SoloSeAccesa from '../../components/SoloSeAccesa'
import { AvvisoHost } from '../../components/AvvisoAnnulla'
import { semi } from '../../demoSemi'
import { DEPOSITO_SCHELETRO, sedutaVuota, vociDaGiorni, giorniVuoti, improntaScheletro } from '../../lib/scheletri'
import { DEPOSITO_RIPROPOSTA } from '../../lib/riproposta'

// Perché questi test esistono
// ────────────────────────────
// La lista degli scheletri e la settimana in modifica (Task 7) sono il primo
// posto dove il coach vede e cambia le sue settimane tipo. Le cose che non
// devono sfuggire: l'interruttore spento non mostra niente; Elimina chiede
// prima; «Aggiungi seduta» scrive la seduta nella bozza IN CODA e apre il
// builder su quell'indice; oltre i limiti non si aggiunge; una seduta vuota
// non si salva; uno scheletro sparito lo dice e torna alla lista.

const db = await vi.hoisted(async () => ({ righe: [], disponibile: true, errore: null, tipi: [], archivio: [] }))
vi.mock('../../lib/scheletriDb', () => ({
  elencoScheletri: vi.fn(async () => ({ disponibile: db.disponibile, scheletri: db.disponibile ? [...db.righe] : [] })),
  leggiScheletro: vi.fn(async (id) => {
    const r = db.righe.find(s => s.id === id)
    if (!r) throw Object.assign(new Error('nessuna riga'), { code: 'PGRST116' })
    return r
  }),
  aggiornaScheletro: vi.fn(async (id, { nome, giorni }) => {
    if (db.errore) throw db.errore
    const r = db.righe.find(s => s.id === id)
    if (!r) throw Object.assign(new Error('nessuna riga'), { code: 'PGRST116' })
    Object.assign(r, { nome, giorni })
    return r
  }),
  rinominaScheletro: vi.fn(async (id, nome) => {
    if (db.errore) throw db.errore
    const r = db.righe.find(s => s.id === id)
    if (!r) throw Object.assign(new Error('nessuna riga'), { code: 'PGRST116' })
    Object.assign(r, { nome })
    return r
  }),
  eliminaScheletro: vi.fn(async (id) => { db.righe = db.righe.filter(s => s.id !== id) }),
  duplicaScheletro: vi.fn(async (s, coach) => {
    const copia = { ...s, id: `${s.id}-copia`, coach, nome: `${s.nome} (copia)` }
    db.righe.push(copia)
    return copia
  }),
}))
vi.mock('../../lib/modelliBloccoDb', () => ({
  elencoModelli: vi.fn(async () => db.tipi),
}))
vi.mock('../../lib/sceltaArchivio', () => ({
  PAGINA_ARCHIVIO: 50,
  leggiArchivioCoach: vi.fn(async () => ({ workouts: [...db.archivio], altri: false })),
}))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const scheletriDb = await import('../../lib/scheletriDb')
const alert = await import('../../lib/alert')
const Scheletri = (await import('../Scheletri')).default
const ScheletroModifica = (await import('../ScheletroModifica')).default
const Modelli = (await import('../Modelli')).default

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}

// `conGuida`: c'è anche la rotta della guida (Task 9), che vince su `/scheletri/:id`.
const monta = (percorso = '/scheletri', role = 'coach', { conGuida = false } = {}) => montaPagina(
  <Routes>
    {conGuida && <Route path="/scheletri/nuovo" element={<p>la guida</p>} />}
    <Route path="/scheletri" element={<SoloSeAccesa nome="scheletri"><Scheletri /></SoloSeAccesa>} />
    <Route path="/scheletri/:id" element={<SoloSeAccesa nome="scheletri"><ScheletroModifica /></SoloSeAccesa>} />
    {/* Dal 18/12/2026 `/scheletri` rimanda alla scheda «Settimane» di Modelli. */}
    <Route path="/modelli" element={<Modelli />} />
    <Route path="/" element={<p>home</p>} />
    <Route path="*" element={<Posizione />} />
  </Routes>,
  { role, percorso, rotta: '*' },
)

const righe = () => screen.getAllByTestId('riga-scheletro').map(r => r.querySelector('[data-nome]').textContent)
const apriMenu = async (nome) => {
  await userEvent.click(await screen.findByRole('button', { name: `Azioni per ${nome}` }))
  return screen.findByRole('dialog', { name: nome })
}

beforeEach(() => {
  db.righe = semi().scheletri.map(s => JSON.parse(JSON.stringify(s)))
  db.disponibile = true
  db.errore = null
  db.tipi = []
  db.archivio = []
  globalThis.localStorage.clear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('la lista degli scheletri', () => {
  it('con la funzione spenta non c\'è: si torna alla Home', async () => {
    globalThis.funzioniSpente = ['scheletri']
    monta()
    expect(await screen.findByText('home')).toBeInTheDocument()
    expect(screen.queryByText('Corsa 6 giorni')).toBeNull()
  })

  it('accesa: una riga per scheletro, con giorni e sedute e le discipline', async () => {
    monta()
    expect(await screen.findByText('Corsa 6 giorni')).toBeInTheDocument()
    expect(righe()).toEqual(['Corsa 6 giorni', 'Ibrido 5 giorni'])
    const corsa = screen.getAllByTestId('riga-scheletro')[0]
    expect(corsa).toHaveTextContent('6 giorni · 7 sedute')
    expect(corsa).toHaveTextContent('Corsa')
    // Dal 18/12/2026 le discipline sono etichette separate in fondo alla card.
    expect(screen.getAllByTestId('riga-scheletro')[1]).toHaveTextContent(/HyroxCorsaGym/)
  })

  it('l\'atleta non ha gli scheletri: torna alla Home', async () => {
    monta('/scheletri', 'athlete')
    expect(await screen.findByText('home')).toBeInTheDocument()
  })

  it('nessuno scheletro: lo stato vuoto porta alla guida', async () => {
    db.righe = []
    monta('/scheletri', 'coach', { conGuida: true })
    await userEvent.click(await screen.findByRole('button', { name: 'Crea la tua prima settimana' }))
    expect(screen.getByText('la guida')).toBeInTheDocument()
  })

  it('«Elimina» non chiede conferma: «Annulla» dell\'avviso rimette la riga, senza avviso si cancella', async () => {
    const host = render(<AvvisoHost />)
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Elimina' }))
    expect(screen.queryByRole('dialog', { name: 'Eliminare la settimana?' })).toBeNull()
    expect(await screen.findByText('Settimana eliminata')).toBeInTheDocument()
    await waitFor(() => expect(righe()).toEqual(['Ibrido 5 giorni']))
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(righe()).toEqual(['Corsa 6 giorni', 'Ibrido 5 giorni']))
    expect(scheletriDb.eliminaScheletro).not.toHaveBeenCalled()
    host.unmount()

    // Senza host l'avviso scade subito: la cancellazione parte.
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(righe()).toEqual(['Ibrido 5 giorni']))
    expect(scheletriDb.eliminaScheletro).toHaveBeenCalledTimes(1)
    expect(scheletriDb.eliminaScheletro).toHaveBeenCalledWith('sk-1')
  })

  it('eliminare cancella la settimana lasciata in modifica, non la bozza della riproposta', async () => {
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1', voci: [] })
    DEPOSITO_SCHELETRO.salva('sk-2', { id: 'sk-2', nome: 'Ibrido 5 giorni', creata: 'c1', voci: [] })
    DEPOSITO_RIPROPOSTA.salva('sk-1', { creata: 'c1', voci: [] })
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('sk-1')).toBeNull())
    expect(DEPOSITO_SCHELETRO.leggi('sk-2')).not.toBeNull()
    expect(DEPOSITO_RIPROPOSTA.leggi('sk-1')).not.toBeNull()
  })

  it('se eliminare fallisce la riga torna al suo posto', async () => {
    scheletriDb.eliminaScheletro.mockRejectedValueOnce(new Error('rete assente'))
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalled())
    expect(righe()).toEqual(['Corsa 6 giorni', 'Ibrido 5 giorni'])
  })

  it('«Riproponi» porta alla riproposta', async () => {
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Assegna' }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/scheletri/sk-1/riproponi'))
  })
  it('«Modifica» apre la settimana', async () => {
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Modifica' }))
    expect(await screen.findByRole('region', { name: 'Domenica' })).toBeInTheDocument()
  })

  it('«Duplica» aggiunge la copia alla lista', async () => {
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Duplica' }))
    await waitFor(() => expect(righe()).toEqual(['Corsa 6 giorni', 'Corsa 6 giorni (copia)', 'Ibrido 5 giorni']))
    expect(scheletriDb.duplicaScheletro).toHaveBeenCalledWith(expect.objectContaining({ id: 'sk-1' }), 'u1')
  })

  it('«Rinomina» salva il nome nuovo; vuoto non si salva', async () => {
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Rinomina' }))
    const foglio = await screen.findByRole('dialog', { name: 'Rinomina la settimana' })
    const campo = within(foglio).getByLabelText('Nome della settimana')
    expect(campo).toHaveValue('Corsa 6 giorni')
    await userEvent.clear(campo)
    expect(within(foglio).getByRole('button', { name: 'Salva' })).toBeDisabled()
    await userEvent.type(campo, 'Corsa base')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(righe()).toContain('Corsa base'))
    // Solo il nome: i `giorni` della lista sono quelli letti all'apertura, e
    // riscriverli cancellerebbe un salvataggio fatto intanto altrove.
    expect(scheletriDb.rinominaScheletro).toHaveBeenCalledWith('sk-1', 'Corsa base')
    expect(scheletriDb.aggiornaScheletro).not.toHaveBeenCalled()
  })

  it('rinominare dalla lista vale anche per la settimana lasciata in modifica, senza segnarla modificata', async () => {
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1', voci: vociDaGiorni(db.righe[0].giorni) })
    monta()
    await userEvent.click(within(await apriMenu('Corsa 6 giorni')).getByRole('button', { name: 'Rinomina' }))
    const foglio = await screen.findByRole('dialog', { name: 'Rinomina la settimana' })
    await userEvent.clear(within(foglio).getByLabelText('Nome della settimana'))
    await userEvent.type(within(foglio).getByLabelText('Nome della settimana'), 'Corsa base')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('sk-1').nome).toBe('Corsa base'))
    await userEvent.click(screen.getByText('Corsa base'))
    expect(await screen.findByRole('heading', { name: 'Corsa base' })).toBeInTheDocument()
    expect(screen.queryByText('Modifiche non salvate')).toBeNull()
  })

  it('toccare la riga apre la settimana in modifica', async () => {
    monta()
    await userEvent.click(await screen.findByText('Corsa 6 giorni'))
    expect(await screen.findByRole('heading', { name: 'Corsa 6 giorni' })).toBeInTheDocument()
  })
})

describe('la settimana in modifica', () => {
  it('sette giorni, le sedute con la loro sostanza, «Riposo» dove non c\'è niente', async () => {
    monta('/scheletri/sk-1')
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    expect(venerdi).toHaveTextContent('Riposo')
    expect(screen.getByRole('region', { name: 'Martedì' })).toHaveTextContent('Ripetute 400')
    expect(screen.getByRole('region', { name: 'Martedì' })).toHaveTextContent('8 × 400m')
    expect(screen.getAllByRole('region')).toHaveLength(7)
  })

  it('«Aggiungi seduta» scrive la seduta in coda alla bozza e apre il builder su di lei', async () => {
    monta('/scheletri/sk-1')
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    await userEvent.click(within(venerdi).getByRole('button', { name: /Aggiungi seduta/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    await userEvent.click(within(foglio).getByRole('button', { name: /Hyrox/ }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/create?bozza_scheletro=sk-1&voce=7'))
    const bozza = DEPOSITO_SCHELETRO.leggi('sk-1')
    expect(bozza.voci).toHaveLength(8)
    expect(bozza.voci[7]).toMatchObject({ data: 'g4-0', sections: { category: 'Hyrox', blocks: [] } })
    expect(bozza.id).toBe('sk-1')
    expect(typeof bozza.creata).toBe('string')
  })

  it('«Da un allenamento salvato» mette i suoi pezzi nella seduta', async () => {
    db.tipi = [{ id: 't1', categoria: 'Running', nome: 'Progressivo', contenuto: { tipo: 'allenamento', pezzi: [
      { type: 'warmup', duration: '10 min', pace: 'Z2' }, { type: 'run', duration: '30 min', pace: 'Z3' },
    ] } }]
    monta('/scheletri/sk-1')
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    await userEvent.click(within(venerdi).getByRole('button', { name: /Aggiungi seduta/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    await userEvent.click(within(foglio).getByRole('button', { name: /Da un allenamento salvato/ }))
    await userEvent.click(await within(foglio).findByText('Progressivo'))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/create?bozza_scheletro=sk-1&voce=7'))
    const voce = DEPOSITO_SCHELETRO.leggi('sk-1').voci[7]
    expect(voce.nome).toBe('Progressivo')
    expect(voce.sections.category).toBe('Running')
    expect(voce.sections.steps.map(s => s.type)).toEqual(['warmup', 'run'])
  })

  it('«Dall\'archivio» fa la seduta da un workout già fatto: nome senza codice, note, niente segno', async () => {
    db.archivio = [{ id: 'w9', title: 'Soglia lunga · CL 45′ @5', date: '2026-12-10', created_at: '2026-12-10T10:00:00Z',
      coach_notes: 'Passo costante', sections: { category: 'Running', intensity: '6',
        steps: [{ id: 0.1, type: 'run', duration: '45 min', pace: 'Z3' }],
        scheletro: { invio: 'i1', giorno: 0, seduta: 0, gruppo: ['a1'] } } }]
    monta('/scheletri/sk-1')
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    await userEvent.click(within(venerdi).getByRole('button', { name: /Aggiungi seduta/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    await userEvent.click(within(foglio).getByRole('button', { name: /Dall'archivio/ }))
    await userEvent.click(await within(foglio).findByText('Soglia lunga · CL 45′ @5'))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/create?bozza_scheletro=sk-1&voce=7'))
    const voce = DEPOSITO_SCHELETRO.leggi('sk-1').voci[7]
    expect(voce).toMatchObject({ data: 'g4-0', nome: 'Soglia lunga', coachNotes: 'Passo costante' })
    expect(voce.sections.category).toBe('Running')
    expect(voce.sections.steps.map(p => p.duration)).toEqual(['45 min'])
    expect(voce.sections.scheletro).toBeUndefined()
  })

  it('la quarta seduta di un giorno non si aggiunge', async () => {
    const giorni = giorniVuoti()
    giorni[0].sedute = [1, 2, 3].map(n => ({ ...sedutaVuota('Custom'), nome: `S${n}`, coachNotes: 'x' }))
    db.righe = [{ id: 'sk-3', coach: 'u1', nome: 'Pieno', giorni }]
    monta('/scheletri/sk-3')
    const lunedi = await screen.findByRole('region', { name: 'Lunedì' })
    expect(within(lunedi).getByRole('button', { name: /Aggiungi seduta/ })).toBeDisabled()
    expect(within(lunedi).getByText('Al massimo 3 sedute in un giorno.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Martedì' })).getByRole('button', { name: /Aggiungi seduta/ })).toBeEnabled()
  })

  it('aprire una seduta porta al builder sul suo indice', async () => {
    monta('/scheletri/sk-1')
    await userEvent.click(await screen.findByText('Soglia'))
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?bozza_scheletro=sk-1&voce=4')
  })

  it('una seduta vuota è «Da completare» e blocca «Salva»', async () => {
    const voci = vociDaGiorni(db.righe[0].giorni)
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1',
      voci: [...voci, { data: 'g4-0', ...sedutaVuota('Gym') }] })
    monta('/scheletri/sk-1')
    expect(within(await screen.findByRole('region', { name: 'Venerdì' })).getByText('Da completare')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(alert.mostraErrore).toHaveBeenCalledWith('Completa o togli le sedute vuote.')
    expect(scheletriDb.aggiornaScheletro).not.toHaveBeenCalled()
  })

  it('riprende la bozza dello stesso scheletro, senza rileggerlo', async () => {
    const voci = vociDaGiorni(db.righe[0].giorni)
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa ritoccata', creata: 'c1', voci,
      originale: improntaScheletro('Corsa 6 giorni', voci) })
    monta('/scheletri/sk-1')
    expect(await screen.findByRole('heading', { name: 'Corsa ritoccata' })).toBeInTheDocument()
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
    expect(scheletriDb.leggiScheletro).not.toHaveBeenCalled()
  })

  it('«Togli» toglie la seduta e rifà le voci con un `creata` nuovo', async () => {
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1', voci: vociDaGiorni(db.righe[0].giorni) })
    monta('/scheletri/sk-1')
    const mercoledi = await screen.findByRole('region', { name: 'Mercoledì' })
    await userEvent.click(within(mercoledi).getByRole('button', { name: 'Togli Facile, mercoledì' }))
    // Niente conferma (20/12/2026): si toglie subito, con l'avviso e «Annulla».
    await waitFor(() => expect(within(mercoledi).queryByText('Facile')).toBeNull())
    const bozza = DEPOSITO_SCHELETRO.leggi('sk-1')
    expect(bozza.voci).toHaveLength(6)
    expect(bozza.voci.filter(v => v.data.startsWith('g2-')).map(v => [v.data, v.nome])).toEqual([['g2-0', 'Allunghi']])
    expect(bozza.creata).not.toBe('c1')
  })

  it('«Annulla» nell avviso rimette la seduta tolta', async () => {
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1', voci: vociDaGiorni(db.righe[0].giorni) })
    render(<AvvisoHost />)
    monta('/scheletri/sk-1')
    const mercoledi = await screen.findByRole('region', { name: 'Mercoledì' })
    await userEvent.click(within(mercoledi).getByRole('button', { name: 'Togli Facile, mercoledì' }))
    expect(await screen.findByText('Seduta tolta')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(await within(mercoledi).findByText('Facile')).toBeInTheDocument()
    expect(DEPOSITO_SCHELETRO.leggi('sk-1').voci).toHaveLength(7)
  })

  it('«Salva» scrive lo scheletro, cancella la bozza e torna alla lista', async () => {
    monta('/scheletri/sk-1')
    const nome = await screen.findByLabelText('Nome della settimana')
    await userEvent.clear(nome)
    await userEvent.type(nome, 'Corsa nuova')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(scheletriDb.aggiornaScheletro).toHaveBeenCalledTimes(1))
    const [id, { nome: n, giorni }] = scheletriDb.aggiornaScheletro.mock.calls[0]
    expect([id, n]).toEqual(['sk-1', 'Corsa nuova'])
    expect(giorni).toHaveLength(7)
    expect(giorni.flatMap(g => g.sedute)).toHaveLength(7)
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('sk-1')).toBeNull())
    expect(await screen.findByText('Corsa nuova')).toBeInTheDocument()
    expect(righe()).toEqual(['Corsa nuova', 'Ibrido 5 giorni'])
  })

  // «Assegna» (18/12/2026): aperta e non toccata, la settimana si assegna;
  // toccata, «Salva e assegna» salva e va alla riproposta.
  it('senza modifiche «Assegna» va alla riproposta; con modifiche «Salva e assegna» salva e ci va', async () => {
    const { unmount } = monta('/scheletri/sk-1')
    const nome = await screen.findByLabelText('Nome della settimana')
    // «Salva» c'è sempre, accanto ad «Assegna».
    expect(screen.getByRole('button', { name: 'Salva' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Assegna' }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/scheletri/sk-1/riproponi'))
    expect(scheletriDb.aggiornaScheletro).not.toHaveBeenCalled()
    unmount()

    monta('/scheletri/sk-1')
    await userEvent.type(await screen.findByLabelText('Nome della settimana'), ' bis')
    expect(screen.queryByRole('button', { name: 'Assegna' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Salva e assegna/ }))
    await waitFor(() => expect(scheletriDb.aggiornaScheletro).toHaveBeenCalledTimes(1))
    expect(scheletriDb.aggiornaScheletro.mock.calls[0][1].nome).toBe('Corsa 6 giorni bis')
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/scheletri/sk-1/riproponi'))
    void nome
  })

  it('uno scheletro che non c\'è più lo dice e torna alla lista', async () => {
    DEPOSITO_SCHELETRO.salva('sk-9', { id: 'sk-9', nome: 'Sparito', creata: 'c1',
      voci: [{ data: 'g0-0', nome: 'A', sections: { category: 'Custom' }, coachNotes: 'x' }] })
    monta('/scheletri/sk-9')
    await userEvent.click(await screen.findByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Questa settimana non c\'è più.'))
    expect(await screen.findByText('Corsa 6 giorni')).toBeInTheDocument()
  })

  it('aperto da un link che non c\'è più: lo dice e torna alla lista', async () => {
    monta('/scheletri/sk-9')
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Questa settimana non c\'è più.'))
    expect(await screen.findByText('Corsa 6 giorni')).toBeInTheDocument()
  })

  it('uscire con modifiche non chiede: scarta, e «Annulla» dell\'avviso rimette la bozza e riapre la settimana', async () => {
    render(<AvvisoHost />)
    monta('/scheletri/sk-1')
    const nome = await screen.findByLabelText('Nome della settimana')
    expect(screen.queryByText('Modifiche non salvate')).toBeNull()
    await userEvent.type(nome, ' bis')
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    expect(screen.queryByRole('dialog', { name: 'Uscire senza salvare?' })).toBeNull()
    expect(await screen.findByText('Modifiche scartate')).toBeInTheDocument()
    expect(DEPOSITO_SCHELETRO.leggi('sk-1')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(await screen.findByLabelText('Nome della settimana')).toHaveValue('Corsa 6 giorni bis')
    expect(DEPOSITO_SCHELETRO.leggi('sk-1').nome).toBe('Corsa 6 giorni bis')
  })

  it('«Salva» dice «Settimana salvata»', async () => {
    render(<AvvisoHost />)
    monta('/scheletri/sk-1')
    await userEvent.type(await screen.findByLabelText('Nome della settimana'), ' bis')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(await screen.findByText('Settimana salvata')).toBeInTheDocument()
  })

  it('una seduta salvata dal builder senza cambiarla non è una modifica', async () => {
    const { unmount } = monta('/scheletri/sk-1')
    await screen.findByLabelText('Nome della settimana')
    // Quello che il builder scrive salvando una voce com'era: id ovunque, la
    // durata stimata, le chiavi delle sections in un altro ordine.
    const bozza = DEPOSITO_SCHELETRO.leggi('sk-1')
    const v = bozza.voci[1]
    const { category, intensity, steps } = v.sections
    const salvata = { ...v, sections: { intensity, category, steps: steps.map((st, i) => ({ id: i + 0.5, ...st })), durataStimata: 45 } }
    DEPOSITO_SCHELETRO.salva('sk-1', { ...bozza, voci: bozza.voci.map((x, i) => (i === 1 ? salvata : x)) })
    unmount()
    monta('/scheletri/sk-1')
    await screen.findByLabelText('Nome della settimana')
    expect(screen.queryByText('Modifiche non salvate')).toBeNull()
  })

  it('una bozza ripresa senza impronta prende quella dello scheletro salvato', async () => {
    DEPOSITO_SCHELETRO.salva('sk-1', { id: 'sk-1', nome: 'Corsa 6 giorni', creata: 'c1', voci: vociDaGiorni(db.righe[0].giorni) })
    monta('/scheletri/sk-1')
    await screen.findByLabelText('Nome della settimana')
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('sk-1').originale)
      .toBe(improntaScheletro('Corsa 6 giorni', vociDaGiorni(db.righe[0].giorni))))
    expect(screen.queryByText('Modifiche non salvate')).toBeNull()
    expect(DEPOSITO_SCHELETRO.leggi('sk-1').creata).toBe('c1')
  })

  it('un allenamento tipo di una categoria sconosciuta chiude il foglio e non aggiunge niente', async () => {
    db.tipi = [{ id: 't9', categoria: 'Pilates', nome: 'Strano', contenuto: { tipo: 'allenamento', pezzi: [{ type: 'X' }] } }]
    monta('/scheletri/sk-1')
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    await userEvent.click(within(venerdi).getByRole('button', { name: /Aggiungi seduta/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    await userEvent.click(within(foglio).getByRole('button', { name: /Da un allenamento salvato/ }))
    await userEvent.click(await within(foglio).findByText('Strano'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Aggiungi seduta' })).toBeNull())
    expect(DEPOSITO_SCHELETRO.leggi('sk-1').voci).toHaveLength(7)
    expect(screen.getByRole('region', { name: 'Venerdì' })).toBeInTheDocument()
  })

  it('uscire senza aver cambiato niente non chiede e cancella la bozza', async () => {
    monta('/scheletri/sk-1')
    await screen.findByLabelText('Nome della settimana')
    expect(DEPOSITO_SCHELETRO.leggi('sk-1')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    expect(await screen.findByText('Ibrido 5 giorni')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Uscire senza salvare?' })).toBeNull()
    expect(DEPOSITO_SCHELETRO.leggi('sk-1')).toBeNull()
  })

  it('/scheletri/nuovo è la guida, non uno scheletro da modificare', async () => {
    monta('/scheletri/nuovo', 'coach', { conGuida: true })
    expect(await screen.findByText('la guida')).toBeInTheDocument()
    expect(scheletriDb.leggiScheletro).not.toHaveBeenCalled()
  })
})
