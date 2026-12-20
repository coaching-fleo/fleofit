import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Perché questo test esiste
// ──────────────────────────
// Un workout con `sections.challenge` è un Hyrox vero (un Cash In con le
// quattro stazioni), ma la scheda non deve aprire il timer guidato di sempre:
// apre il cronometro della PUSHFIT CHALLENGE. È il campo del workout a
// deciderlo, non l'indirizzo. E il contrario: un Hyrox normale resta com'era.

const HYROX = { category: 'Hyrox', blocks: [{ id: 1, type: 'AMRAP', params: { duration: '12:00' }, exercises: [{ name: 'Burpees' }] }] }
const CHALLENGE = {
  category: 'Hyrox', intensity: '9', challenge: 'c1', sesso: 'uomo', durataStimata: 15,
  blocks: [{ id: 1, type: 'Cash In', params: { rounds: '1' }, notes: '', exercises: [
    { id: 2, name: 'SkiErg', meters: '500m' },
    { id: 3, name: 'Sandbag Lunges', reps: '50', kg: '20' },
    { id: 4, name: 'Rowing', meters: '500m' },
    { id: 5, name: 'Wall Balls', reps: '50', kg: '6' },
  ] }],
}
const scheda = await vi.hoisted(async () => ({ sections: null, status: 'pending', creato_da: undefined, senzaAw: false }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Scheda di prova', date: '2026-12-14', coach_notes: '', sections: scheda.sections, creato_da: scheda.creato_da }],
    athlete_workouts: scheda.senzaAw ? [] : [{ id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-12-14', status: scheda.status, notes: null }],
    athletes: [{ id: 'u1', name: 'Marco', surname: 'R' }],
    'rpc:challenge_salva': [{ risultato_id: 'r1', sospetto: false, nuovo: true }],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default

beforeAll(() => {
  globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
})

function apriScheda({ utente = 'u1', ruolo = 'athlete', url = '/workout/w1?athlete_id=u1&challenge=1' } = {}) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthContext.Provider value={{ user: { id: utente, email: 'a@b.it', user_metadata: {} }, role: ruolo }}>
        <Routes>
          <Route path="/workout/:id" element={<WorkoutDetail />} />
          <Route path="/challenge" element={<p>Pagina della challenge</p>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const CODA = 'pushfit_challenge_attesa'
const salvataggi = () => finto.supabase.rpc.mock.calls.filter(c => c[0] === 'challenge_salva')
const vociMenu = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Altre azioni' }))
  return screen.getAllByRole('menuitem').map(b => b.textContent.trim())
}

const attendi = () => waitFor(() =>
  expect(screen.getByRole('heading', { name: 'Scheda di prova' })).toBeInTheDocument())

const rpcVero = finto.supabase.rpc.getMockImplementation()
beforeEach(() => {
  finto.supabase.rpc.mockImplementation(rpcVero)
  scheda.sections = null
  scheda.status = 'pending'
  scheda.creato_da = undefined
  scheda.senzaAw = false
  localStorage.clear()
  finto.supabase.rpc.mockClear()
})

describe('la scheda di una challenge', () => {
  it('il bottone dice «Inizia la challenge» e apre il cronometro della challenge, non il timer di sempre', async () => {
    scheda.sections = CHALLENGE
    apriScheda()
    await attendi()
    expect(screen.queryByRole('button', { name: /Avvia allenamento/i })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Inizia la challenge/ }))

    expect(await screen.findByRole('dialog', { name: 'PUSHFIT CHALLENGE' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Via/ })).toBeInTheDocument()
    // Il timer di sempre ha «Avvia il timer»: qui non c'è.
    expect(screen.queryAllByRole('button', { name: 'Avvia il timer' })).toHaveLength(0)
  })

  it('challenge non fatta: niente «Segna come completato» (la segnerebbe fatta senza tempo)', async () => {
    scheda.sections = CHALLENGE
    apriScheda()
    await attendi()
    expect(await screen.findByRole('button', { name: /Inizia la challenge/ })).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /Segna come completato/ })).toHaveLength(0)
  })

  it('un Hyrox senza `challenge` ha ancora «Segna come completato»', async () => {
    apriScheda()
    await attendi()
    expect((await screen.findAllByRole('button', { name: /Segna come completato/ })).length).toBeGreaterThan(0)
  })

  it('un Hyrox senza `challenge` apre il timer di sempre', async () => {
    scheda.sections = HYROX
    apriScheda()
    await attendi()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Avvia allenamento/i }))
    expect((await screen.findAllByRole('button', { name: 'Avvia il timer' })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('dialog', { name: 'PUSHFIT CHALLENGE' })).not.toBeInTheDocument()
  })

  it('il coach sulla challenge di un atleta non può farla al suo posto, né col timer di sempre', async () => {
    // challenge_salva rifiuta chi non è l'atleta del tentativo: un coach
    // arriverebbe in fondo per leggere «Tempo non salvato».
    scheda.sections = CHALLENGE
    apriScheda({ utente: 'coach1', ruolo: 'coach' })
    await attendi()
    expect(await screen.findByText('La challenge si fa dal telefono di chi la prova')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Avvia allenamento/i })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: 'Avvia il timer' })).toHaveLength(0)
  })

  // «Assegna ad atleta», «Duplica» e «Modifica» porterebbero la challenge a chi
  // non ha visto l'avviso né scelto il sesso, o la toglierebbero dal workout
  // (il builder non conosce `sections.challenge`): sulla challenge non ci sono.
  it('il coach non la assegna, non la duplica, non la modifica', async () => {
    scheda.sections = CHALLENGE
    apriScheda({ utente: 'coach1', ruolo: 'coach' })
    await attendi()
    await screen.findByText('La challenge si fa dal telefono di chi la prova')
    expect(screen.queryByRole('button', { name: /Assegna ad atleta/ })).not.toBeInTheDocument()
    const voci = await vociMenu()
    expect(voci.some(v => /Duplica|Modifica/.test(v))).toBe(false)
    expect(voci.some(v => /Esporta PDF/.test(v))).toBe(true)
  })

  // Il tempo in classifica non ha chiave esterna verso il workout: eliminarlo
  // dal menu lascerebbe il tempo senza scheda. I tempi si tolgono solo da
  // «Da controllare» (challenge_elimina).
  it('il coach non la elimina dal menu', async () => {
    scheda.sections = CHALLENGE
    apriScheda({ utente: 'coach1', ruolo: 'coach' })
    await attendi()
    await screen.findByText('La challenge si fa dal telefono di chi la prova')
    const voci = await vociMenu()
    expect(voci.some(v => /Elimina/.test(v))).toBe(false)
  })

  it('un Hyrox normale si assegna e si duplica come sempre', async () => {
    scheda.sections = HYROX
    apriScheda({ utente: 'coach1', ruolo: 'coach' })
    await attendi()
    expect(await screen.findByRole('button', { name: /Assegna ad atleta/ })).toBeInTheDocument()
    const voci = await vociMenu()
    expect(voci.some(v => /Duplica/.test(v))).toBe(true)
  })

  // Una challenge fatta ha il suo tempo in classifica: «Segna come da fare» la
  // rimetterebbe in calendario col risultato che resta. Un altro tentativo
  // parte da /challenge.
  it('challenge fatta: «Nuovo tentativo» porta a /challenge, niente «Segna come da fare»', async () => {
    scheda.sections = CHALLENGE
    scheda.status = 'completed'
    apriScheda()
    await attendi()
    const nuovo = await screen.findByRole('button', { name: /Nuovo tentativo/ })
    expect(screen.queryByRole('button', { name: /Segna come da fare/ })).not.toBeInTheDocument()
    const voci = await vociMenu()
    expect(voci.some(v => /Segna come da fare/.test(v))).toBe(false)
    await userEvent.keyboard('{Escape}')
    await userEvent.click(nuovo)
    expect(await screen.findByText('Pagina della challenge')).toBeInTheDocument()
  })

  // Il server scrive il tempo vero del timer nel blocco (`fatto_ms`,
  // challenge_tempo_2026-12-15.sql): la scheda conta quello, non il time cap.
  it('challenge fatta: la durata è il tempo vero, non i 30 minuti del time cap', async () => {
    scheda.sections = { ...CHALLENGE, blocks: [{ ...CHALLENGE.blocks[0], type: 'For Time', params: { timecap: '30:00' }, fatto_ms: 754600 }] }
    scheda.status = 'completed'
    apriScheda()
    await attendi()
    expect(await screen.findByText(/^13 min/)).toBeInTheDocument()
    expect(screen.queryByText(/^30 min/)).not.toBeInTheDocument()
  })

  // Riaperta la scheda dopo uno STOP senza rete: il tempo è sul telefono, il
  // tentativo è fatto. Riproporre il cronometro vorrebbe dire un secondo tempo
  // che il server ignorerebbe (tiene il primo).
  it('tempo in coda per questo tentativo: la scheda lo dà per fatto e prova a rimandarlo', async () => {
    scheda.sections = CHALLENGE
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 400000, parziali: [] }]))
    // Il server non risponde: il tempo resta in coda.
    finto.supabase.rpc.mockImplementation((nome) => (nome === 'challenge_salva'
      ? Promise.resolve({ data: null, error: { message: 'Failed to fetch' } })
      : Promise.resolve({ data: [], error: null })))
    apriScheda()
    await attendi()
    expect(await screen.findByRole('button', { name: /Nuovo tentativo/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    await waitFor(() => expect(salvataggi()).toHaveLength(1))
    expect(salvataggi()[0][1]).toMatchObject({ p_athlete_workout: 'aw1', p_tempo_ms: 400000 })
  })
})

// Il tentativo nasce da «Fai la challenge», non dal coach: chi l'ha provata per
// curiosità lo toglie dal suo calendario, fatto o no. Il tempo NON va via
// (decisione del committente, 15/12/2026): resta in classifica, e la conferma
// lo dice, con la strada per uscirne.
describe('eliminare il proprio tentativo', () => {
  const dialogo = () => screen.findByRole('dialog', { name: 'Togliere la challenge?' })

  it('non fatto: l\'atleta lo elimina e va via solo la sua assegnazione', async () => {
    scheda.sections = CHALLENGE
    apriScheda()
    await attendi()
    await screen.findByRole('button', { name: /Inizia la challenge/ })
    finto.chiamate.length = 0
    await vociMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: /Elimina/ }))
    const d = await dialogo()
    expect(d).toHaveTextContent('sparisce dal tuo calendario')
    expect(d).not.toHaveTextContent('classifica')
    await userEvent.click(screen.getByRole('button', { name: 'Togli challenge' }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'delete')).toHaveLength(1))
    expect(finto.chiamateA('athlete_workouts', 'eq').at(-1).args).toEqual(['id', 'aw1'])
    expect(finto.chiamateA('workouts', 'delete')).toHaveLength(0)
  })

  it('fatto: la conferma avvisa che il tempo resta in classifica e porta alla classifica', async () => {
    scheda.sections = CHALLENGE
    scheda.status = 'completed'
    apriScheda()
    await attendi()
    await screen.findByRole('button', { name: /Nuovo tentativo/ })
    finto.chiamate.length = 0
    expect(await vociMenu()).toEqual(expect.arrayContaining([expect.stringMatching(/Elimina/)]))
    await userEvent.click(screen.getByRole('menuitem', { name: /Elimina/ }))
    const d = await dialogo()
    expect(d).toHaveTextContent('resta nella classifica')
    expect(d).toHaveTextContent('Esci dalla classifica')
    await userEvent.click(screen.getByRole('button', { name: 'Vai alla classifica' }))
    expect(await screen.findByText('Pagina della challenge')).toBeInTheDocument()
    expect(finto.chiamateA('athlete_workouts', 'delete')).toHaveLength(0)
  })

  it('col tempo ancora in coda sul telefono non si elimina (il tempo andrebbe perso)', async () => {
    scheda.sections = CHALLENGE
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 400000, parziali: [] }]))
    finto.supabase.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }))
    apriScheda()
    await attendi()
    await screen.findByRole('button', { name: /Nuovo tentativo/ })
    const voci = await vociMenu()
    expect(voci.some(v => /Elimina/.test(v))).toBe(false)
  })

  it('un coach che ha fatto la sua challenge la elimina come i suoi workout', async () => {
    scheda.sections = CHALLENGE
    apriScheda({ utente: 'u1', ruolo: 'coach' })
    await attendi()
    await screen.findByRole('button', { name: /Inizia la challenge/ })
    finto.chiamate.length = 0
    await vociMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: /Elimina/ }))
    await dialogo()
    await userEvent.click(screen.getByRole('button', { name: 'Togli challenge' }))
    await waitFor(() => expect(finto.chiamateA('workouts', 'delete')).toHaveLength(1))
  })
})

describe('la scheda di una prova condotta', () => {
  const PER = (fatta) => ({ ...CHALLENGE, per: { nome: 'Ospite Prova', ospite: true, fatta } })
  const apriCondotta = (utente = 'u1') => {
    scheda.creato_da = 'u1'
    scheda.senzaAw = true
    return apriScheda({ utente, ruolo: 'coach', url: '/workout/w1?challenge=1' })
  }

  it('chi l\'ha creata, senza assegnazione: «Prova di <nome>» e «Inizia la challenge»', async () => {
    scheda.sections = PER(false)
    apriCondotta()
    await attendi()
    expect(await screen.findByText('Prova di Ospite Prova')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Inizia la challenge/ })).toBeInTheDocument()
    expect(screen.queryByText('La challenge si fa dal telefono di chi la prova')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /Segna come completato/ })).toHaveLength(0)
  })

  it('con per.fatta: «Fatta» e «Nuova prova per un ospite» porta a /challenge', async () => {
    scheda.sections = PER(true)
    apriCondotta()
    await attendi()
    expect(await screen.findByText('Fatta')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Nuova prova per un ospite/ }))
    expect(await screen.findByText('Pagina della challenge')).toBeInTheDocument()
  })

  it('tempo in coda per la prova condotta: la scheda la dà per fatta', async () => {
    scheda.sections = PER(false)
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', chiave: 'w:w1', workoutId: 'w1', tempoMs: 400000, parziali: [] }]))
    finto.supabase.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }))
    apriCondotta()
    await attendi()
    expect(await screen.findByText('Fatta')).toBeInTheDocument()
  })

  it('nel menu di chi l\'ha condotta non c\'è «Elimina»', async () => {
    scheda.sections = PER(true)
    apriCondotta()
    await attendi()
    await screen.findByText('Fatta')
    const voci = await vociMenu()
    expect(voci.some(v => /Elimina/.test(v))).toBe(false)
    expect(voci.some(v => /Esporta PDF/.test(v))).toBe(true)
  })

  it('aperta da chi non l\'ha creata: il blocco di sempre', async () => {
    scheda.sections = PER(false)
    apriCondotta('u2')
    await attendi()
    expect(await screen.findByText('La challenge si fa dal telefono di chi la prova')).toBeInTheDocument()
  })
})
