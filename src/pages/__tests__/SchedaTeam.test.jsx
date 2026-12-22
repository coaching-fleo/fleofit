import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// Perché questi test esistono
// ────────────────────────────
// Il lato coach del Team (spec §5-§6). Gli errori che non si vedono: un
// reinvito permesso prima dei 3 giorni (il database lo rifiuterebbe, e il coach
// vedrebbe solo un errore), un atleta in pausa o già dentro proposto
// nell'invito, una sfida che dice «a 3 atleti» quando va a 2, un nome doppio
// che arriva come errore tecnico.

const giorniFa = (n) => new Date(Date.now() - n * 86400000).toISOString()
const dati = await vi.hoisted(async () => ({ scheda: null, sfide: [], team: [], membriDb: [], creaErrore: null }))
const naviga = vi.hoisted(() => vi.fn())

vi.mock('react-router-dom', async (originale) => ({ ...(await originale()), useNavigate: () => naviga }))
vi.mock('../../lib/teamDb', async (originale) => ({
  ...(await originale()), // `assente` e `dentroDelTeam` sono quelli veri
  leggiScheda: vi.fn(async () => ({ disponibile: true, scheda: dati.scheda })),
  leggiSfide: vi.fn(async () => ({ disponibile: true, sfide: dati.sfide })),
  creaTeam: vi.fn(async () => { if (dati.creaErrore) throw dati.creaErrore; return { id: 'nuovo' } }),
  invita: vi.fn(async (_t, ids) => ({ invitati: ids })),
  annullaInvito: vi.fn(async () => {}),
  togliDalTeam: vi.fn(async () => {}),
  aggiornaTeam: vi.fn(async () => {}),
  chiudiTeam: vi.fn(async () => {}),
  riapriTeam: vi.fn(async () => {}),
  eliminaTeam: vi.fn(async () => {}),
  creaSfida: vi.fn(async () => ({ id: 's9', assegnati: ['b', 'c'], gia: 0 })),
  rispondi: vi.fn(async () => {}),
  cancellaMieiRisultati: vi.fn(async () => {}),
}))
vi.mock('../../lib/avviso', () => ({ mostraAvviso: vi.fn() }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn(), mostraAlert: vi.fn() }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const fra = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
  return fintoSupabase(() => ({
    team: dati.team,
    team_membri: dati.membriDb,
    athlete_workouts: [],
    athletes: [
      { id: 'b', name: 'Luca', surname: 'Bianchi', notes: '', deleted_at: null },
      { id: 'c', name: 'Giulia', surname: 'Neri', notes: '', deleted_at: null },
      { id: 'n', name: 'Nora', surname: 'Nuova', notes: '', deleted_at: null },
      { id: 'p', name: 'Pietro', surname: 'Pausa', notes: '[PAUSA: 2026-11-01]\nvacanze', deleted_at: null },
      // Un admin vede anche gli atleti di altri coach: nel team vanno solo i suoi.
      { id: 'x', name: 'Xeno', surname: 'Altrui', notes: '', deleted_at: null },
    ],
    // Il finto client non filtra: qui solo le righe del coach del team (Xeno no).
    coach_atleti: ['b', 'c', 'n', 'p'].map(athlete_id => ({ athlete_id, coach_id: 'coach1' })),
    workouts: [
      { id: 'w1', title: 'Hyrox completo', date: fra(-3), sections: { category: 'Hyrox' } },
      { id: 'w-gara', title: 'Hyrox Milano', date: fra(20), sections: { category: 'Event', isEvent: true } },
      { id: 'w-gara-vecchia', title: 'Gara passata', date: fra(-20), sections: { category: 'Event', isEvent: true } },
    ],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const db = await import('../../lib/teamDb')
const alert = await import('../../lib/alert')
const avviso = await import('../../lib/avviso')
const SchedaTeam = (await import('../SchedaTeam')).default
const Team = (await import('../Team')).default

const coach = { id: 'coach1', email: 'coach@fleofit.it' }
const apriScheda = () => montaPagina(<SchedaTeam />, { role: 'coach', user: coach, percorso: '/team/t1', rotta: '/team/:id' })

beforeEach(() => {
  vi.clearAllMocks()
  dati.scheda = {
    team: { id: 't1', nome: 'Doppia Hyrox', classifica_visibile: false, chiuso_il: null, evento: null },
    coach: { nome: 'Coach' },
    membri: [
      { atleta_id: 'b', nome: 'Luca', cognome: 'Bianchi', stato: 'dentro', invitato_il: giorniFa(10), risposto_il: giorniFa(9) },
      { atleta_id: 'c', nome: 'Giulia', cognome: 'Neri', stato: 'dentro', invitato_il: giorniFa(10), risposto_il: giorniFa(9) },
      { atleta_id: 'i', nome: 'Ivo', cognome: 'Invitato', stato: 'invitato', invitato_il: giorniFa(4), risposto_il: null },
      { atleta_id: 'r', nome: 'Rita', cognome: 'Rifiuto', stato: 'rifiutato', invitato_il: giorniFa(5), risposto_il: giorniFa(2) },
      { atleta_id: 'u', nome: 'Ugo', cognome: 'Uscito', stato: 'uscito', invitato_il: giorniFa(20), risposto_il: giorniFa(4) },
    ],
  }
  dati.sfide = []
  dati.team = [{ id: 't1', nome: 'Doppia Hyrox', coach_id: 'coach1', chiuso_il: null, team_membri: [{ atleta_id: 'b', stato: 'dentro' }, { atleta_id: 'n', stato: 'invitato' }] }]
  dati.membriDb = []
  finto.chiamate.length = 0
  dati.creaErrore = null
})

describe('/team/:id — coach', () => {
  it('lo stato di ogni membro, in parole', async () => {
    apriScheda()
    const membri = await screen.findByRole('region', { name: 'Atleti' })
    const riga = (nome) => within(membri).getByText(nome).closest('li')
    // Chi è dentro sta nella fila degli avatar, col nome breve; gli altri in righe con lo stato.
    expect(within(membri).getByText('Luca B.')).toBeInTheDocument()
    expect(within(membri).queryByText('Luca Bianchi')).toBeNull()
    expect(within(riga('Ivo Invitato')).getByText('In attesa da 4 giorni')).toBeInTheDocument()
    expect(within(riga('Rita Rifiuto')).getByText('Non ha accettato')).toBeInTheDocument()
    expect(within(riga('Ugo Uscito')).getByText('È uscito')).toBeInTheDocument()
  })

  // Il coach tocca un membro (avatar, nome, riga) e arriva alla sua scheda atleta.
  it('toccare un membro apre la sua scheda atleta', async () => {
    apriScheda()
    const membri = await screen.findByRole('region', { name: 'Atleti' })
    await userEvent.click(within(membri).getByRole('button', { name: 'Scheda di Luca Bianchi' }))
    expect(naviga).toHaveBeenCalledWith('/athletes/b')
    await userEvent.click(within(membri).getByRole('button', { name: 'Scheda di Rita Rifiuto' }))
    expect(naviga).toHaveBeenCalledWith('/athletes/r')
  })

  it('anche dal podio si apre la scheda atleta', async () => {
    dati.scheda.membri.push({ atleta_id: 'd', nome: 'Dario', cognome: 'Terzo', stato: 'dentro', invitato_il: giorniFa(3), risposto_il: giorniFa(3) })
    dati.sfide = [{ id: 's1', metrica: 'tempo', data: '2026-11-01', chiusa_il: '2026-11-01T20:00:00Z', titolo: 'Hyrox',
      risultati: [{ atleta_id: 'b', valore: 240 }, { atleta_id: 'c', valore: 250 }] }]
    apriScheda()
    const podio = await screen.findByRole('region', { name: 'Classifica' })
    await userEvent.click(within(podio).getByRole('button', { name: 'Scheda di Giulia Neri' }))
    expect(naviga).toHaveBeenCalledWith('/athletes/c')
  })

  it('«Togli» su chi è dentro: da «Modifica», e solo dopo la conferma (16/11/2026)', async () => {
    const u = userEvent.setup()
    apriScheda()
    await u.click(await screen.findByRole('button', { name: 'Modifica' }))
    const foglio = await screen.findByRole('dialog', { name: 'Modifica team' })
    await u.click(within(foglio).getByRole('button', { name: 'Togli Luca' }))
    expect(db.togliDalTeam).not.toHaveBeenCalled()
    const conferma = await screen.findByRole('dialog', { name: /^Togli Luca Bianchi/ })
    await u.click(within(conferma).getByRole('button', { name: 'Togli' }))
    await waitFor(() => expect(db.togliDalTeam).toHaveBeenCalledWith('t1', 'b'))
  })

  it('un team aperto si archivia, non si elimina', async () => {
    const u = userEvent.setup()
    apriScheda()
    await u.click(await screen.findByRole('button', { name: 'Modifica' }))
    const foglio = await screen.findByRole('dialog', { name: 'Modifica team' })
    expect(within(foglio).queryByRole('button', { name: /Elimina/ })).toBeNull()
    await u.click(within(foglio).getByRole('button', { name: 'Archivia team' }))
    expect(db.chiudiTeam).not.toHaveBeenCalled()
    await u.click(within(await screen.findByRole('dialog', { name: 'Archiviare il team?' })).getByRole('button', { name: 'Archivia' }))
    await waitFor(() => expect(db.chiudiTeam).toHaveBeenCalledWith('t1'))
  })

  it('un team archiviato: niente azioni né «Togli»; si riapre, o si elimina dopo la conferma', async () => {
    const u = userEvent.setup()
    dati.scheda.team.chiuso_il = giorniFa(1)
    apriScheda()
    await u.click(await screen.findByRole('button', { name: 'Modifica' }))
    expect(screen.queryByRole('button', { name: 'Assegna workout' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Crea una sfida' })).toBeNull()
    const foglio = await screen.findByRole('dialog', { name: 'Modifica team' })
    expect(within(foglio).queryByRole('button', { name: /^Togli/ })).toBeNull()
    await u.click(within(foglio).getByRole('button', { name: 'Riapri il team' }))
    await waitFor(() => expect(db.riapriTeam).toHaveBeenCalledWith('t1'))
    await u.click(within(foglio).getByRole('button', { name: 'Elimina team e sfide' }))
    expect(db.eliminaTeam).not.toHaveBeenCalled()
    await u.click(within(await screen.findByRole('dialog', { name: /^Eliminare «Doppia Hyrox»/ })).getByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(naviga).toHaveBeenCalledWith('/team', { replace: true }))
  })

  it('«Reinvita» resta spento prima dei 3 giorni, acceso dopo', async () => {
    apriScheda()
    const membri = await screen.findByRole('region', { name: 'Atleti' })
    const rita = within(membri).getByText('Rita Rifiuto').closest('li')
    expect(within(rita).getByRole('button', { name: /Fra 1 giorno/ })).toBeDisabled()
    const ugo = within(membri).getByText('Ugo Uscito').closest('li')
    const reinvita = within(ugo).getByRole('button', { name: 'Reinvita' })
    expect(reinvita).toBeEnabled()
    await userEvent.click(reinvita)
    await waitFor(() => expect(db.invita).toHaveBeenCalledWith('t1', ['u']))
  })

  it('l\'invito propone solo i suoi atleti non già dentro né in pausa', async () => {
    apriScheda()
    await userEvent.click(await screen.findByRole('button', { name: 'Invita' }))
    const foglio = await screen.findByRole('dialog', { name: 'Invita atleti' })
    expect(await within(foglio).findByText('Nora Nuova')).toBeInTheDocument()
    for (const no of ['Luca Bianchi', 'Giulia Neri', 'Pietro Pausa', 'Xeno Altrui']) {
      expect(within(foglio).queryByText(no)).not.toBeInTheDocument()
    }
    await userEvent.click(within(foglio).getByRole('button', { name: /Nora Nuova/ }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Invita 1 atleta' }))
    await waitFor(() => expect(db.invita).toHaveBeenCalledWith('t1', ['n']))
  })

  // Le persone si rileggono al momento: chi non segue più il coach non riceve, e
  // l'avviso non lo conta.
  it('«Assegna workout» va a chi è dentro e segue ancora il coach, senza creare una sfida', async () => {
    dati.membriDb = [{ atleta_id: 'b', stato: 'dentro' }, { atleta_id: 'x', stato: 'dentro' }, { atleta_id: 'i', stato: 'invitato' }]
    apriScheda()
    await userEvent.click(await screen.findByRole('button', { name: 'Assegna workout' }))
    const foglio = await screen.findByRole('dialog', { name: 'Assegna workout' })
    await userEvent.click(await within(foglio).findByRole('button', { name: /Hyrox completo/ }))
    expect(within(foglio).queryByText('Cosa si misura')).toBeNull()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Assegna a 2 atleti' }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
    expect(finto.chiamateA('athlete_workouts', 'insert')[0].args[0].map(r => r.athlete_id)).toEqual(['b'])
    expect(avviso.mostraAvviso).toHaveBeenCalledWith(expect.objectContaining({ testo: 'Assegnato a 1 atleta' }))
    expect(db.creaSfida).not.toHaveBeenCalled()
  })

  it('«Crea una sfida» chiede cosa si misura, e non assegna da sola', async () => {
    apriScheda()
    await userEvent.click(await screen.findByRole('button', { name: 'Crea una sfida' }))
    const foglio = await screen.findByRole('dialog', { name: 'Crea una sfida' })
    await userEvent.click(await within(foglio).findByRole('button', { name: /Hyrox completo/ }))
    expect(within(foglio).getByRole('button', { name: 'Crea la sfida' })).toBeDisabled()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Tempo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Crea la sfida' }))
    await waitFor(() => expect(db.creaSfida).toHaveBeenCalledWith(expect.objectContaining({ teamId: 't1', workoutId: 'w1', metrica: 'tempo' })))
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
  })

  it('con un solo atleta dentro la sfida è spenta e la pagina dice perché', async () => {
    dati.scheda.membri = dati.scheda.membri.filter(m => m.atleta_id !== 'c')
    apriScheda()
    expect(await screen.findByRole('button', { name: 'Crea una sfida' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Assegna workout' })).toBeEnabled()
    expect(screen.getByText(/Per la sfida servono almeno due atleti/)).toBeInTheDocument()
  })

  it('se la scheda non si legge lo dice, non torna indietro da sola', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    db.leggiScheda.mockRejectedValueOnce(new Error('rete'))
    apriScheda()
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a caricare il team.')
    expect(naviga).not.toHaveBeenCalled()
  })

  it('accendere la classifica con membri dentro chiede conferma', async () => {
    apriScheda()
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.click(await screen.findByRole('switch', { name: 'Classifica visibile a tutti' }))
    const conferma = await screen.findByRole('dialog', { name: 'Rendere visibile la classifica?' })
    expect(db.aggiornaTeam).not.toHaveBeenCalled()
    await userEvent.click(within(conferma).getByRole('button', { name: 'Rendi visibile' }))
    await waitFor(() => expect(db.aggiornaTeam).toHaveBeenCalledWith('t1', { classifica_visibile: true }))
  })
})

describe('/team — coach', () => {
  it('l\'elenco: chi è dentro, chi è in attesa, e a parte i team di un altro coach e gli archiviati', async () => {
    dati.team.push(
      { id: 't2', nome: 'Di Anna', coach_id: 'anna', chiuso_il: null, team_membri: [] },
      { id: 't3', nome: 'Vecchio', coach_id: 'coach1', chiuso_il: giorniFa(9), team_membri: [] },
    )
    montaPagina(<Team />, { role: 'admin', user: coach })
    const mio = await screen.findByRole('button', { name: /Doppia Hyrox/ })
    expect(mio).toHaveTextContent('1 atleta, 1 in attesa')
    expect(within(screen.getByRole('region', { name: 'Di altri coach' })).getByRole('button', { name: /Di Anna/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Archiviati' })).getByRole('button', { name: /Vecchio/ })).toBeInTheDocument()
  })

  it('crea e invita insieme: solo i suoi atleti non in pausa', async () => {
    montaPagina(<Team />, { role: 'coach', user: coach })
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo team' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuovo team' })
    await userEvent.click(await within(foglio).findByRole('button', { name: /Nora Nuova/ }))
    expect(within(foglio).queryByText('Pietro Pausa')).toBeNull()
    expect(within(foglio).queryByText('Xeno Altrui')).toBeNull()
    await userEvent.type(within(foglio).getByLabelText('Nome del team'), 'Corsa')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Crea e invita 1 atleta' }))
    await waitFor(() => expect(db.invita).toHaveBeenCalledWith('nuovo', ['n']))
    expect(naviga).toHaveBeenCalledWith('/team/nuovo')
  })

  it('inviti non partiti: il team c\'è, lo dice e lo apre (riprovando direbbe «hai già un team»)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    db.invita.mockRejectedValueOnce(new Error('rete'))
    montaPagina(<Team />, { role: 'coach', user: coach })
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo team' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuovo team' })
    await userEvent.click(await within(foglio).findByRole('button', { name: /Nora Nuova/ }))
    await userEvent.type(within(foglio).getByLabelText('Nome del team'), 'Corsa')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Crea e invita 1 atleta' }))
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith(expect.stringContaining('Il team è creato')))
    expect(naviga).toHaveBeenCalledWith('/team/nuovo')
  })

  it('un nome già usato dà un messaggio chiaro', async () => {
    dati.creaErrore = { code: '23505', message: 'duplicate key' }
    montaPagina(<Team />, { role: 'coach', user: coach })
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo team' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuovo team' })
    await userEvent.type(within(foglio).getByLabelText('Nome del team'), 'Doppia Hyrox')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Crea team' }))
    expect(await within(foglio).findByText('Hai già un team con questo nome.')).toBeInTheDocument()
  })

  it('come obiettivo propone solo le gare future, ed è facoltativo', async () => {
    montaPagina(<Team />, { role: 'coach', user: coach })
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo team' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuovo team' })
    const scelta = within(foglio).getByLabelText('Gara (facoltativa)')
    expect(within(scelta).getByRole('option', { name: /Hyrox Milano/ })).toBeInTheDocument()
    expect(within(scelta).queryByRole('option', { name: /Gara passata/ })).not.toBeInTheDocument()
    await userEvent.type(within(foglio).getByLabelText('Nome del team'), 'Corsa')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Crea team' }))
    await waitFor(() => expect(db.creaTeam).toHaveBeenCalledWith({ nome: 'Corsa', evento_id: null, classifica_visibile: false }))
    expect(naviga).toHaveBeenCalledWith('/team/nuovo')
  })
})

// La faccia dell'atleta (spec §5-§6): il testa a testa quando sono in due, le
// vittorie quando sono di più, solo se il coach ha reso visibile la classifica;
// e «Esci dal team», che può portarsi via i propri risultati. L'ordine conta:
// prima si cancellano i risultati, poi si esce (dopo, la RLS li nasconde).
describe('/team/:id — atleta', () => {
  const luca = { id: 'b', email: 'luca@x.it' }
  const apriDaAtleta = () => montaPagina(<SchedaTeam />, { role: 'athlete', user: luca, percorso: '/team/t1', rotta: '/team/:id' })
  const chiusa = (id, data, risultati) => ({ id, metrica: 'tempo', data, chiusa_il: `${data}T20:00:00Z`, titolo: 'Hyrox', risultati })

  beforeEach(() => {
    dati.scheda.membri = dati.scheda.membri.filter(m => m.atleta_id !== 'i')
    dati.sfide = [
      chiusa('s1', '2026-11-01', [{ atleta_id: 'b', valore: 240 }, { atleta_id: 'c', valore: 250 }]),
      chiusa('s2', '2026-11-03', [{ atleta_id: 'b', valore: 260 }, { atleta_id: 'c', valore: 255 }]),
    ]
  })

  it('in due, con la classifica visibile: il testa a testa', async () => {
    dati.scheda.team.classifica_visibile = true
    apriDaAtleta()
    const blocco = await screen.findByRole('region', { name: 'Testa a testa' })
    expect(within(blocco).getByText('1–1')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Classifica' })).toBeNull()
  })

  it('in tre: il podio delle vittorie, non il testa a testa', async () => {
    dati.scheda.team.classifica_visibile = true
    dati.scheda.membri.push({ atleta_id: 'd', nome: 'Dario', cognome: 'Terzo', stato: 'dentro', invitato_il: giorniFa(3), risposto_il: giorniFa(3) })
    apriDaAtleta()
    const podio = await screen.findByRole('region', { name: 'Classifica' })
    // Luca e Giulia una vittoria a testa (pari al primo posto), Dario nessuna: terzo, «—» e mai «0».
    expect(within(podio).getAllByText('1 vittoria')).toHaveLength(2)
    expect(within(podio).getByText('—')).toBeInTheDocument()
    expect(within(podio).queryByText(/^0/)).toBeNull()
    expect(within(podio).getByText('Tu')).toBeInTheDocument()
    // Pari merito = stesso posto: le pedane dicono 1, 1, 3 (non 1, 2, 3).
    expect(within(podio).getAllByText('1')).toHaveLength(2)
    expect(within(podio).getByText('3')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Testa a testa' })).toBeNull()
  })

  // La scheda atleta è del coach: da atleta i compagni non si aprono.
  it('da atleta i compagni non sono toccabili', async () => {
    dati.scheda.team.classifica_visibile = true
    apriDaAtleta()
    const membri = await screen.findByRole('region', { name: 'Atleti' })
    expect(within(membri).getByText('Giulia N.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Scheda di/ })).toBeNull()
  })

  it('con la classifica nascosta: né testa a testa né podio', async () => {
    apriDaAtleta()
    await screen.findByRole('region', { name: 'Atleti' })
    expect(screen.queryByRole('region', { name: 'Testa a testa' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Classifica' })).toBeNull()
  })

  it('«Esci dal team» con la cancellazione: prima cancella i risultati, poi esce', async () => {
    const u = userEvent.setup()
    apriDaAtleta()
    await u.click(await screen.findByRole('button', { name: 'Esci dal team' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Esci dal team' })
    await u.click(within(dialogo).getByRole('checkbox', { name: 'Cancella anche i miei risultati' }))
    await u.click(within(dialogo).getByRole('button', { name: 'Esci' }))
    await waitFor(() => expect(db.rispondi).toHaveBeenCalledWith('t1', 'b', 'uscito'))
    expect(db.cancellaMieiRisultati).toHaveBeenCalledWith('t1', 'b')
    expect(db.cancellaMieiRisultati.mock.invocationCallOrder[0]).toBeLessThan(db.rispondi.mock.invocationCallOrder[0])
    expect(naviga).toHaveBeenCalledWith('/team', { replace: true })
  })

  it('«Esci dal team» senza la scelta: i risultati restano', async () => {
    const u = userEvent.setup()
    apriDaAtleta()
    await u.click(await screen.findByRole('button', { name: 'Esci dal team' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Esci dal team' })
    await u.click(within(dialogo).getByRole('button', { name: 'Esci' }))
    await waitFor(() => expect(db.rispondi).toHaveBeenCalledWith('t1', 'b', 'uscito'))
    expect(db.cancellaMieiRisultati).not.toHaveBeenCalled()
  })
})
