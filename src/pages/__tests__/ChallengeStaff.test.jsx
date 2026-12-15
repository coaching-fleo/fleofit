import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La schermata dello staff (Task 8): tempi da controllare, ospiti ufficiali,
// tempi scritti a mano. Solo admin: gli altri tornano a /challenge.

const d = vi.hoisted(() => ({ sospetti: [], ospiti: { ospiti: [], candidati: [] }, senza: [], conduttori: { disponibile: true, conduttori: [] }, eliminabili: { disponibile: true, ids: new Set() }, elimina: { ok: true }, errore: null }))
vi.mock('../../lib/challengeDb', () => ({
  leggiSospetti: vi.fn(() => (d.errore ? Promise.reject(d.errore) : Promise.resolve(d.sospetti))),
  leggiOspiti: vi.fn(() => Promise.resolve(d.ospiti)),
  leggiSenzaAccount: vi.fn(() => Promise.resolve(d.senza)),
  leggiNascosti: vi.fn(() => Promise.resolve(d.nascosti ?? [])),
  leggiConduttori: vi.fn(() => Promise.resolve(d.conduttori)),
  segnaConduce: vi.fn(() => Promise.resolve()),
  collegaRisultato: vi.fn(() => Promise.resolve({ ok: true })),
  nascondi: vi.fn(() => Promise.resolve()),
  segnaOspite: vi.fn(() => Promise.resolve()),
  aggiungiManuale: vi.fn(() => Promise.resolve()),
  togliManuale: vi.fn(() => Promise.resolve()),
  leggiEliminabili: vi.fn(() => Promise.resolve(d.eliminabili)),
  eliminaTempo: vi.fn(() => Promise.resolve(d.elimina)),
  leggiNomiClassifica: vi.fn(() => Promise.resolve(d.nomi)),
  salvaNomeClassifica: vi.fn(() => (d.erroreNome ? Promise.reject(d.erroreNome) : Promise.resolve())),
}))

const errori = vi.hoisted(() => [])
vi.mock('../../lib/alert', () => ({ mostraErrore: (m) => errori.push(m), mostraSuccesso: () => {}, mostraAlert: () => {} }))

vi.mock('../../components/challenge/ScegliAtleta', () => ({
  default: ({ onScelto }) => (
    <button type="button" onClick={() => onScelto({ id: 'a1', name: 'Anna', surname: 'Verdi' })}>Scegli Anna Verdi</button>
  ),
}))

const db = await import('../../lib/challengeDb')
const ChallengeStaff = (await import('../ChallengeStaff')).default

const monta = (role = 'admin') => montaPagina(
  <Routes>
    <Route path="/challenge/staff" element={<ChallengeStaff />} />
    <Route path="/challenge" element={<p>Pagina challenge</p>} />
  </Routes>,
  { role, percorso: '/challenge/staff', rotta: '*' },
)

const sosp = (id, extra = {}) => ({
  id, nome: 'Mario Rossi', sesso: 'uomo', tempo_ms: 250000, parziali: [], nascosto: false,
  tempo_orologio_ms: null, fonte_orologio: null, creato_il: '2026-12-14T10:00:00Z', ...extra,
})

beforeEach(() => {
  d.sospetti = [sosp('r1', { tempo_orologio_ms: 432000, fonte_orologio: 'garmin' })]
  d.ospiti = { ospiti: [{ utenteId: 'u5', nome: 'Luca Bianchi' }], candidati: [{ utenteId: 'u6', nome: 'Anna Verdi' }] }
  d.senza = [
    { id: 'm1', nome: 'Ospite Tizio', sesso: 'donna', tempo_ms: 400000, fonte: 'manuale', ospite: true },
    { id: 'r9', nome: 'Gianni Al Volo', sesso: 'uomo', tempo_ms: 380000, fonte: 'condotta', ospite: true },
  ]
  d.conduttori = { disponibile: true, conduttori: [{ utenteId: 'c1', nome: 'Paola Neri' }] }
  d.eliminabili = { disponibile: true, ids: new Set() }
  d.elimina = { ok: true }
  d.errore = null
  d.nomi = { disponibile: true, persone: [
    { utenteId: 'e1', nome: 'Edoardo Esposito', nomeClassifica: null },
    { utenteId: 'm1', nome: 'Matteo Peschi', nomeClassifica: 'IlFulmine' },
  ] }
  d.erroreNome = null
  errori.length = 0
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('accesso', () => {
  it('un coach non admin torna a /challenge', async () => {
    monta('coach')
    expect(await screen.findByText('Pagina challenge')).toBeInTheDocument()
    expect(db.leggiSospetti).not.toHaveBeenCalled()
  })
})

describe('Da controllare', () => {
  it('mostra nome, tempo e il tempo dell\'orologio', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Da controllare' })
    expect(within(r).getByText('Mario Rossi')).toBeInTheDocument()
    expect(within(r).getByText('4:10.00')).toBeInTheDocument()
    expect(within(r).getByText('Garmin: 7:12.00')).toBeInTheDocument()
  })

  it('Nascondi chiama nascondi(id, true) e la riga diventa «Rimetti»', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Nascondi' }))
    expect(db.nascondi).toHaveBeenCalledWith('r1', true)
    expect(await screen.findByRole('button', { name: 'Rimetti' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rimetti' }))
    expect(db.nascondi).toHaveBeenLastCalledWith('r1', false)
  })

  it('nessun sospetto: lo dice', async () => {
    d.sospetti = []
    monta()
    expect(await screen.findByText('Nessun tempo da controllare')).toBeInTheDocument()
  })

  it('errore di lettura: avviso calmo con Riprova, niente alert', async () => {
    d.errore = new Error('rete')
    monta()
    expect(await screen.findByText('Non riesco a caricare i tempi.')).toBeInTheDocument()
    d.errore = null
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Mario Rossi')).toBeInTheDocument()
  })
})

describe('Elimina un tempo di prova', () => {
  it('solo sui tempi eliminabili: conferma, eliminaTempo e la riga sparisce', async () => {
    d.sospetti = [sosp('r1'), sosp('r2', { nome: 'Federico Leo' })]
    d.eliminabili = { disponibile: true, ids: new Set(['r2']) }
    monta()
    const r = await screen.findByRole('region', { name: 'Da controllare' })
    expect(await within(r).findByRole('button', { name: 'Elimina il tempo di Federico Leo' })).toBeInTheDocument()
    expect(within(r).queryByRole('button', { name: 'Elimina il tempo di Mario Rossi' })).toBeNull()
    await userEvent.click(within(r).getByRole('button', { name: 'Elimina il tempo di Federico Leo' }))
    expect(db.eliminaTempo).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Eliminare questo tempo?' })).getByRole('button', { name: 'Elimina' }))
    expect(db.eliminaTempo).toHaveBeenCalledWith('r2')
    await waitFor(() => expect(within(r).queryByText('Federico Leo')).toBeNull())
    expect(within(r).getByText('Mario Rossi')).toBeInTheDocument()
  })

  it('annullare non elimina niente', async () => {
    d.eliminabili = { disponibile: true, ids: new Set(['r1']) }
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina il tempo di Mario Rossi' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Eliminare questo tempo?' })).getByRole('button', { name: 'Annulla' }))
    expect(db.eliminaTempo).not.toHaveBeenCalled()
    expect(screen.getByText('Mario Rossi')).toBeInTheDocument()
  })

  it('errore: avviso calmo e la riga resta', async () => {
    d.eliminabili = { disponibile: true, ids: new Set(['r1']) }
    d.elimina = { errore: 'rete' }
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina il tempo di Mario Rossi' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Eliminare questo tempo?' })).getByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(errori).toEqual(['Non sono riuscito a eliminarlo. Controlla la connessione e riprova.']))
    expect(screen.getByText('Mario Rossi')).toBeInTheDocument()
  })

  it('senza la migrazione, o se la lettura fallisce, niente Elimina', async () => {
    d.eliminabili = { disponibile: false, ids: new Set() }
    monta()
    expect(await screen.findByRole('button', { name: 'Nascondi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Elimina il tempo/ })).toBeNull()
  })
})

describe('Ospiti ufficiali', () => {
  it('Togli chiama segnaOspite(id, false)', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti ufficiali' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Luca Bianchi' }))
    expect(db.segnaOspite).toHaveBeenCalledWith('u5', false)
  })

  it('Segna come ospite: sceglie chi ha già fatto la challenge', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti ufficiali' })
    await userEvent.selectOptions(within(r).getByLabelText('Chi segnare come ospite'), 'u6')
    await userEvent.click(within(r).getByRole('button', { name: 'Segna come ospite' }))
    expect(db.segnaOspite).toHaveBeenCalledWith('u6', true)
  })
})

describe('Tempo a mano', () => {
  const apri = async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi un tempo a mano' }))
    return screen.findByRole('dialog', { name: 'Tempo a mano' })
  }

  it('4:41.20 → aggiungiManuale con 281200', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome in classifica'), 'Giulia Ospite')
    await userEvent.click(within(f).getByRole('radio', { name: 'Donna' }))
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:41.2')
    await userEvent.click(within(f).getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(db.aggiungiManuale).toHaveBeenCalledWith(
      { nome: 'Giulia Ospite', sesso: 'donna', tempoMs: 281200, parziali: [] }))
  })

  it('parziali facoltativi: si mandano come millisecondi', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome in classifica'), 'Giulia')
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:41')
    await userEvent.type(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'), '1:10, 2:00.5, abc')
    expect(within(f).getByRole('button', { name: 'Aggiungi' })).toBeDisabled()
    await userEvent.clear(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'))
    await userEvent.type(within(f).getByLabelText('Parziali (facoltativi, uno per stazione)'), '1:10, 2:00.5')
    await userEvent.click(within(f).getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(db.aggiungiManuale).toHaveBeenCalledWith(
      { nome: 'Giulia', sesso: 'uomo', tempoMs: 281000, parziali: [70000, 120500] }))
  })

  it('tempo illeggibile: il bottone resta spento', async () => {
    const f = await apri()
    await userEvent.type(within(f).getByLabelText('Nome in classifica'), 'Giulia')
    await userEvent.type(within(f).getByLabelText('Tempo'), '4:75')
    expect(within(f).getByRole('button', { name: 'Aggiungi' })).toBeDisabled()
    expect(db.aggiungiManuale).not.toHaveBeenCalled()
  })

  it('Togli chiede conferma e poi toglie la riga manuale', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Ospite Tizio' }))
    expect(db.togliManuale).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Togliere questo tempo?' })).getByRole('button', { name: 'Togli' }))
    expect(db.togliManuale).toHaveBeenCalledWith('m1')
  })

  it('una riga a mano anche sospetta, tolta, sparisce pure da «Da controllare»', async () => {
    d.sospetti = [sosp('m1', { nome: 'Ospite Tizio', fonte: 'manuale', tempo_ms: 281000 })]
    monta()
    const da = await screen.findByRole('region', { name: 'Da controllare' })
    expect(within(da).getByText('Ospite Tizio')).toBeInTheDocument()
    const r = screen.getByRole('region', { name: 'Ospiti senza account' })
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Ospite Tizio' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Togliere questo tempo?' })).getByRole('button', { name: 'Togli' }))
    await waitFor(() => expect(within(da).queryByText('Ospite Tizio')).toBeNull())
  })
})

// Dal 15/12/2026 le prove per un ospite le fa partire solo un admin: non si
// abilita più nessuno. Chi era abilitato resta in lista solo per toglierlo.
describe('Chi conduce le prove', () => {
  it('chi era abilitato resta in lista per toglierlo: Togli chiama segnaConduce(id, false)', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Chi conduce le prove' })
    expect(await within(r).findByText('Paola Neri')).toBeInTheDocument()
    await userEvent.click(within(r).getByRole('button', { name: 'Togli Paola Neri' }))
    expect(db.segnaConduce).toHaveBeenCalledWith('c1', false)
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Chi conduce le prove' })).toBeNull())
  })

  it('non si abilita più nessuno: niente «Abilita qualcuno»', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Chi conduce le prove' })
    await within(r).findByText('Paola Neri')
    expect(within(r).queryByRole('button', { name: 'Abilita qualcuno' })).toBeNull()
  })

  it('nessuno abilitato: la sezione non c\'è, «Collega a un profilo» sì', async () => {
    d.conduttori = { disponibile: true, conduttori: [] }
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    expect(await within(r).findAllByRole('button', { name: /Collega/ })).not.toHaveLength(0)
    expect(screen.queryByRole('region', { name: 'Chi conduce le prove' })).toBeNull()
  })
})

describe('Ospiti senza account', () => {
  it('ogni riga ha Nascondi / Rimetti, anche quelle condotte, e dice «nascosto»', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    await userEvent.click(await within(r).findByRole('button', { name: 'Nascondi Gianni Al Volo' }))
    expect(db.nascondi).toHaveBeenCalledWith('r9', true)
    expect(await within(r).findByRole('button', { name: 'Rimetti Gianni Al Volo' })).toBeInTheDocument()
    expect(within(r).getByText(/nascosto/)).toBeInTheDocument()
    expect(within(r).getByRole('button', { name: 'Nascondi Ospite Tizio' })).toBeInTheDocument()
    await userEvent.click(within(r).getByRole('button', { name: 'Rimetti Gianni Al Volo' }))
    expect(db.nascondi).toHaveBeenLastCalledWith('r9', false)
  })

  it('senza la migrazione: niente «Collega a un profilo» e niente «Chi conduce», il resto resta', async () => {
    d.conduttori = { disponibile: false, conduttori: [] }
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    expect(await within(r).findByText('Gianni Al Volo')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Chi conduce le prove' })).toBeNull())
    expect(screen.queryByRole('button', { name: 'Abilita qualcuno' })).toBeNull()
    expect(within(r).queryByRole('button', { name: /Collega a un profilo/ })).toBeNull()
    expect(within(r).getByRole('button', { name: 'Aggiungi un tempo a mano' })).toBeInTheDocument()
    expect(within(r).getByRole('button', { name: 'Togli Ospite Tizio' })).toBeInTheDocument()
    expect(within(r).getByRole('button', { name: 'Nascondi Gianni Al Volo' })).toBeInTheDocument()
  })

  it('«al volo» senza Togli, «a mano» con Togli', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    expect(await within(r).findByText('Gianni Al Volo')).toBeInTheDocument()
    expect(within(r).getByText('Uomo · al volo')).toBeInTheDocument()
    expect(within(r).getByText('Donna · a mano')).toBeInTheDocument()
    expect(within(r).queryByRole('button', { name: 'Togli Gianni Al Volo' })).toBeNull()
    expect(within(r).getByRole('button', { name: 'Togli Ospite Tizio' })).toBeInTheDocument()
    expect(within(r).getAllByRole('button', { name: /Collega a un profilo/ })).toHaveLength(2)
  })

  it('Collega: scelta atleta, conferma, collegaRisultato e ricarica', async () => {
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    await userEvent.click(await within(r).findByRole('button', { name: 'Collega a un profilo Gianni Al Volo' }))
    const f = await screen.findByRole('dialog', { name: 'Collega a un profilo' })
    await userEvent.click(within(f).getByRole('button', { name: 'Scegli Anna Verdi' }))
    const c = await screen.findByRole('dialog', { name: 'Collegare il tempo?' })
    // Dice anche che il nome scritto resta quello in classifica (challenge_nome_2026-12-15.sql).
    expect(within(c).getByText(/Il tempo di Gianni Al Volo passa a Anna Verdi\. In classifica si vedrà «Gianni Al Volo»/)).toBeInTheDocument()
    expect(db.collegaRisultato).not.toHaveBeenCalled()
    const letture = db.leggiSenzaAccount.mock.calls.length
    await userEvent.click(within(c).getByRole('button', { name: 'Collega' }))
    await waitFor(() => expect(db.collegaRisultato).toHaveBeenCalledWith('r9', 'a1'))
    await waitFor(() => expect(db.leggiSenzaAccount.mock.calls.length).toBeGreaterThan(letture))
  })

  it('errore di collegaRisultato: avviso calmo, il foglio resta aperto', async () => {
    db.collegaRisultato.mockResolvedValueOnce({ errore: 'x' })
    monta()
    const r = await screen.findByRole('region', { name: 'Ospiti senza account' })
    await userEvent.click(await within(r).findByRole('button', { name: 'Collega a un profilo Gianni Al Volo' }))
    const f = await screen.findByRole('dialog', { name: 'Collega a un profilo' })
    await userEvent.click(within(f).getByRole('button', { name: 'Scegli Anna Verdi' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Collegare il tempo?' })).getByRole('button', { name: 'Collega' }))
    expect(await screen.findByText('Non sono riuscito a collegarlo. Controlla la connessione e riprova.')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Collega a un profilo' })).toBeInTheDocument()
  })
})

// I tempi nascosti dalla classifica (15/12/2026) si rimettono da qui.
describe('Nascosti', () => {
  it('elenca i tempi nascosti, e «Rimetti» li rimette', async () => {
    d.nascosti = [{ id: 'n1', utente_id: 'u9', nome: 'Paolo Neri', sesso: 'uomo', tempo_ms: 401000, fonte: 'app', nascosto: true }]
    monta()
    const sezione = await screen.findByRole('region', { name: 'Nascosti' })
    expect(await within(sezione).findByText('Paolo Neri')).toBeInTheDocument()
    await userEvent.click(within(sezione).getByRole('button', { name: 'Rimetti il tempo di Paolo Neri' }))
    expect(db.nascondi).toHaveBeenCalledWith('n1', false)
    expect(within(sezione).getByRole('button', { name: 'Nascondi il tempo di Paolo Neri' })).toBeInTheDocument()
    d.nascosti = []
  })
})

// Il nome d'arte in classifica (committente, 15/12/2026): «SESPO» per Edoardo
// Esposito, scritto dall'admin dall'app (challenge_nome_2026-12-15.sql).
describe('Nomi in classifica', () => {
  const sezione = () => screen.findByRole('region', { name: 'Nomi in classifica' })

  it('elenca chi ha l\'account: il nome scelto sopra, il profilo sotto', async () => {
    monta()
    const r = await sezione()
    expect(within(r).getByText('IlFulmine')).toBeInTheDocument()
    expect(within(r).getByText('Matteo Peschi')).toBeInTheDocument()
    expect(within(r).getByText('Edoardo Esposito')).toBeInTheDocument()
    expect(within(r).getByText('Nome del profilo')).toBeInTheDocument()
  })

  it('«Scegli» per Edoardo: scrive SESPO e salvaNomeClassifica lo salva', async () => {
    monta()
    const r = await sezione()
    await userEvent.click(within(r).getByRole('button', { name: 'Nome in classifica di Edoardo Esposito' }))
    const f = await screen.findByRole('dialog', { name: 'Nome in classifica' })
    expect(within(f).getByRole('button', { name: 'Salva' })).toBeDisabled()
    await userEvent.type(within(f).getByLabelText('Come compare'), 'SESPO')
    await userEvent.click(within(f).getByRole('button', { name: 'Salva' }))
    expect(db.salvaNomeClassifica).toHaveBeenCalledWith('e1', 'SESPO')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nome in classifica' })).toBeNull())
    expect(within(r).getByText('SESPO')).toBeInTheDocument()
  })

  it('«Usa il nome del profilo» toglie il nome scelto', async () => {
    monta()
    const r = await sezione()
    await userEvent.click(within(r).getByRole('button', { name: 'Nome in classifica di Matteo Peschi' }))
    const f = await screen.findByRole('dialog', { name: 'Nome in classifica' })
    await userEvent.click(within(f).getByRole('button', { name: 'Usa il nome del profilo' }))
    expect(db.salvaNomeClassifica).toHaveBeenCalledWith('m1', '')
    await waitFor(() => expect(within(r).queryByText('IlFulmine')).toBeNull())
  })

  it('errore di salvataggio: avviso calmo, il foglio resta aperto', async () => {
    d.erroreNome = new Error('rete')
    monta()
    const r = await sezione()
    await userEvent.click(within(r).getByRole('button', { name: 'Nome in classifica di Edoardo Esposito' }))
    const f = await screen.findByRole('dialog', { name: 'Nome in classifica' })
    await userEvent.type(within(f).getByLabelText('Come compare'), 'SESPO')
    await userEvent.click(within(f).getByRole('button', { name: 'Salva' }))
    expect(await within(f).findByRole('alert')).toHaveTextContent('Non sono riuscito a salvarlo')
  })

  it('senza la migrazione la sezione non c\'è', async () => {
    d.nomi = { disponibile: false, persone: [] }
    monta()
    await screen.findByRole('region', { name: 'Da controllare' })
    await waitFor(() => expect(db.leggiNomiClassifica).toHaveBeenCalled())
    expect(screen.queryByRole('region', { name: 'Nomi in classifica' })).toBeNull()
  })
})
