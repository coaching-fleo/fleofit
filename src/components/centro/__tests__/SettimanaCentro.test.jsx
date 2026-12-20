import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// La settimana del centro e le quattro assegnazioni (piano 2, Task 5; spec §6.2).
// Adesso = giovedì 10 dicembre 2026, 9:30 in Italia.

// Il tempo reale ha il suo test (useLezioniDalVivo.test.jsx): qui niente websocket.
// Si tiene la rilettura che il tempo reale chiamerebbe, per chiamarla a mano.
const vivo = await vi.hoisted(async () => ({ rileggi: null }))
vi.mock('../../../useLezioniDalVivo', () => ({ useLezioniDalVivo: (id, cb) => { vivo.rileggi = cb } }))

const db = await vi.hoisted(async () => ({
  lezioni: [], prenotati: [], workout: [], assegna: null, aggiorna: null, lette: [],
  chiusure: { disponibile: true, chiusure: [] }, chiusureLette: [], riapri: null, avvisi: [],
}))
vi.mock('../../../lib/centroDb', () => ({
  leggiLezioni: vi.fn(async (c, dal, al) => { db.lette.push([dal, al]); return { disponibile: true, lezioni: db.lezioni } }),
  leggiWorkoutLezione: vi.fn(async () => null),
  leggiPresenze: vi.fn(async () => ({ fatti: new Set(), conRiga: new Set() })),
  segnaPresenza: vi.fn(async () => 'ok'),
  leggiPrenotati: vi.fn(async () => db.prenotati),
  workoutDaScegliere: vi.fn(async (c, t) => db.workout.filter(w => !t || w.title.toLowerCase().includes(t.toLowerCase()))),
  assegna: (...a) => db.assegna(...a),
  aggiornaLezione: (...a) => db.aggiorna(...a),
  leggiChiusure: vi.fn(async (c, dal) => { db.chiusureLette.push(dal); return db.chiusure }),
  riapriGiorno: (...a) => db.riapri(...a),
  chiudiGiorno: vi.fn(async () => []),
  creaLezioneSingola: vi.fn(async () => 'l-nuova'),
  salvaClasse: vi.fn(async (r) => ({ id: 'k-nuova', ...r })),
  leggiLezioniMese: vi.fn(async () => ({ disponibile: true, lezioni: [] })),
  avvisaAnnullate: vi.fn(async (...a) => { db.avvisi.push(a) }),
}))
const alert = await vi.hoisted(async () => ({ errori: [] }))
vi.mock('../../../lib/alert', () => ({ mostraErrore: (m) => alert.errori.push(m), mostraSuccesso: () => {} }))
const aptica = await vi.hoisted(async () => ({ successi: 0 }))
vi.mock('../../../lib/aptica', () => ({
  vibraScelta: () => {}, battito: () => {}, vibraErrore: () => {}, vibraSuccesso: () => { aptica.successi++ },
}))

const SettimanaCentro = (await import('../SettimanaCentro')).default

function Builder() { const l = useLocation(); return <p>builder {l.search}</p> }

const classi = [{ id: 'k1', nome: 'WOD' }, { id: 'k2', nome: 'Hyrox' }]
const L = (id, data, ora, extra = {}) => ({
  id, classe_id: 'k1', data, ora, durata_min: 60, posti: 12, prenotati: 0,
  annullata: false, spostata: false, workout: null, ...extra,
})

const monta = (props = {}) => render(
  <MemoryRouter initialEntries={['/centro/c1']}>
    <Routes>
      <Route path="/centro/:id" element={<SettimanaCentro centro={{ id: 'c1', nome: 'CrossFit Torino' }} classi={classi} giorno="2026-12-10" {...props} />} />
      <Route path="/create" element={<Builder />} />
      <Route path="/workout/:id" element={<p>scheda workout</p>} />
      <Route path="/centro/:id/lezione/:lezioneId" element={<p>schermata presenze</p>} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
  db.lezioni = [
    L('l-ieri', '2026-12-09', '18:00:00'),
    L('l-07', '2026-12-10', '07:00:00'),
    L('l-18', '2026-12-10', '18:00:00', { prenotati: 3, workout: { id: 'w0', title: 'Fran' } }),
    L('l-19', '2026-12-10', '19:30:00', { classe_id: 'k2' }),
    L('l-ven', '2026-12-11', '07:00:00'),
  ]
  db.prenotati = []
  db.workout = [{ id: 'w1', title: 'Murph · FT 60′ @9', sections: { category: 'Hyrox' } }, { id: 'w2', title: 'Corsa lenta', sections: { category: 'Running' } }]
  db.assegna = vi.fn(async (ids) => ids.length)
  db.aggiorna = vi.fn(async () => {})
  db.lette = []
  db.chiusure = { disponibile: true, chiusure: [] }
  db.chiusureLette = []
  db.riapri = vi.fn(async () => {})
  db.avvisi = []
  alert.errori = []
  aptica.successi = 0
})
afterEach(() => vi.useRealTimers())

const lezione = (id) => screen.getByTestId(`lezione-${id}`)

describe('SettimanaCentro', () => {
  it('legge la settimana da lunedì a domenica e mostra posti e workout', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(db.lette[0]).toEqual(['2026-12-07', '2026-12-13'])
    expect(within(lezione('l-18')).getByText('3/12')).toBeInTheDocument()
    expect(within(lezione('l-18')).getByText('Fran')).toBeInTheDocument()
    expect(within(lezione('l-19')).getByText('Hyrox')).toBeInTheDocument()
    // Già cominciata: niente bottone, solo la scritta.
    expect(within(lezione('l-07')).getByText('Nessun workout')).toBeInTheDocument()
    expect(within(lezione('l-07')).queryByRole('button', { name: /Scegli il workout/ })).toBeNull()
  })

  // 10/12/2026: il workout si sceglie dalla card, senza il foglio della lezione.
  it('una lezione senza workout ha «Scegli workout» sulla card: un tocco e si sceglie', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(within(lezione('l-19')).queryByText('Nessun workout')).toBeNull()
    expect(within(lezione('l-18')).queryByRole('button', { name: /Scegli il workout/ })).toBeNull()
    await userEvent.click(within(lezione('l-19')).getByRole('button', { name: 'Scegli il workout, Hyrox 19:30, gio 10 dic' }))
    expect(screen.queryByRole('dialog', { name: 'Hyrox · 19:30' })).toBeNull()
    const foglio = screen.getByRole('dialog', { name: 'Scegli il workout' })
    await userEvent.click(await within(foglio).findByText('Murph · FT 60′ @9'))
    expect(db.assegna).toHaveBeenCalledWith(['l-19'], 'w1')
  })

  it('con «Seleziona» acceso il bottone sulla card non c\'è', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Seleziona' }))
    expect(within(lezione('l-19')).queryByRole('button', { name: /Scegli il workout/ })).toBeNull()
  })

  // Il mese per spostarsi (11/12/2026): le date della settimana aprono il mese.
  it('toccando le date si apre il mese; scelto un giorno si va alla sua settimana', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    // L'etichetta contiene le date che si vedono (WCAG 2.5.3).
    await userEvent.click(screen.getByRole('button', { name: 'Scegli la settimana, 7 dic – 13 dic' }))
    expect(screen.getByRole('dialog', { name: 'Scegli la settimana' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'martedì 22 dicembre' }))
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-21', '2026-12-27']))
    expect(screen.queryByRole('dialog', { name: 'Scegli la settimana' })).toBeNull()
    expect(screen.getByText('21 dic – 27 dic')).toBeInTheDocument()
  })

  it('la settimana dopo', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Settimana dopo' }))
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-14', '2026-12-20']))
  })

  it('«Workout del giorno»: solo le lezioni non passate né cominciate', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    const foglio = screen.getByRole('dialog', { name: 'Scegli il workout' })
    await userEvent.click(await within(foglio).findByText('Murph · FT 60′ @9'))
    expect(db.assegna).toHaveBeenCalledWith(['l-18', 'l-19'], 'w1')
    await vi.waitFor(() => expect(aptica.successi).toBe(1))
  })

  it('il giorno passato non ha «Workout del giorno»', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(screen.queryByRole('button', { name: /Workout del giorno, mer 9 dic/ })).toBeNull()
  })

  it('«Seleziona»: caselle solo sulle assegnabili, anche di giorni diversi', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Seleziona' }))
    expect(within(lezione('l-ieri')).queryByRole('checkbox')).toBeNull()
    expect(within(lezione('l-07')).queryByRole('checkbox')).toBeNull()
    await userEvent.click(within(lezione('l-19')).getByRole('checkbox'))
    await userEvent.click(within(lezione('l-ven')).getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Assegna a 2 lezioni' }))
    await userEvent.click(await screen.findByText('Corsa lenta'))
    expect(db.assegna).toHaveBeenCalledWith(['l-19', 'l-ven'], 'w2')
  })

  it('il database dice «lezione passata»: lo si legge in italiano', async () => {
    db.assegna = vi.fn(async () => { throw Object.assign(new Error('lezione passata'), { code: '22023' }) })
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    await userEvent.click(await screen.findByText('Corsa lenta'))
    await vi.waitFor(() => expect(alert.errori).toEqual(['Questa lezione è già passata: aggiorna la settimana.']))
  })

  // Dall'11/12/2026 i nomi stanno nella schermata «Presenze»: il foglio dà il conto e il tasto.
  it('una lezione: quanti sono prenotati, e il tasto per vederli', async () => {
    db.prenotati = [{ atleta_id: 'a1', nome: 'Marco', cognome: 'Rossi' }, { atleta_id: 'a2', nome: 'Sara', cognome: 'Bianchi' }]
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    const foglio = screen.getByRole('dialog', { name: 'WOD · 18:00' })
    expect(await within(foglio).findByText(/su 12 posti/)).toBeInTheDocument()
    expect(within(foglio).getByRole('button', { name: 'Vedi chi è prenotato' })).toBeInTheDocument()
  })

  it('annullare con 3 prenotati: la conferma lo dice', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Annulla lezione' }))
    expect(screen.getByText('3 prenotati la vedranno annullata.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla la lezione' }))
    expect(db.aggiorna).toHaveBeenCalledWith('l-18', { annullata: true })
    // Annullata: chi era prenotato riceve la push.
    await vi.waitFor(() => expect(db.avvisi).toEqual([['c1', ['l-18']]]))
  })

  it('ripristinare una lezione annullata non manda nessuna push', async () => {
    db.lezioni.push(L('l-sab', '2026-12-12', '10:00:00', { annullata: true }))
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-sab')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Ripristina' }))
    expect(db.aggiorna).toHaveBeenCalledWith('l-sab', { annullata: false })
    await vi.waitFor(() => expect(aptica.successi).toBe(1))
    expect(db.avvisi).toEqual([])
  })

  it('spostare l\'ora', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Sposta' }))
    fireEvent.change(screen.getByLabelText('Nuova ora'), { target: { value: '19:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Salva l\'ora' }))
    expect(db.aggiorna).toHaveBeenCalledWith('l-18', { ora: '19:00' })
  })

  it('togliere il workout, dopo la conferma', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Togli' }))
    await userEvent.click(screen.getByRole('button', { name: 'Togli il workout' }))
    expect(db.assegna).toHaveBeenCalledWith(['l-18'], null)
  })

  it('una lezione già cominciata: nessuna azione di scrittura', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-07')).getByRole('button', { name: /WOD/ }))
    expect(screen.queryByRole('button', { name: 'Scegli workout' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Annulla lezione' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sposta' })).toBeNull()
  })

  it('«Crea nuovo» apre il builder per quelle lezioni', async () => {
    monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-19')).getByRole('button', { name: /^19:30/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Scegli workout' }))
    await userEvent.click(screen.getByRole('button', { name: 'Crea nuovo' }))
    expect(screen.getByText('builder ?centro=c1&lezioni=l-19&date=2026-12-10')).toBeInTheDocument()
  })

  it('la scelta del workout cerca per titolo', async () => {
    monta()
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Workout del giorno, gio 10 dic' }))
    const foglio = screen.getByRole('dialog', { name: 'Scegli il workout' })
    await within(foglio).findByText('Corsa lenta')
    await userEvent.type(within(foglio).getByRole('searchbox'), 'murph')
    await vi.waitFor(() => expect(within(foglio).queryByText('Corsa lenta')).toBeNull())
    expect(within(foglio).getByText('Murph · FT 60′ @9')).toBeInTheDocument()
  })

  // 11/12/2026: dalla scheda del workout si torna alla stessa settimana e allo stesso punto.
  it('aprendo un workout si ricorda settimana e punto, e al ritorno li rimette', async () => {
    window.sessionStorage.clear()
    const scorri = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => { f(); return 0 })
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    const { unmount } = monta()
    // La settimana dopo, con una lezione che ha già il workout.
    db.lezioni.push(L('l-17', '2026-12-17', '18:00:00', { workout: { id: 'w9', title: 'Fran bis' } }))
    await screen.findByTestId('lezione-l-18')
    await userEvent.click(screen.getByRole('button', { name: 'Settimana dopo' }))
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-14', '2026-12-20']))
    await userEvent.click(within(await screen.findByTestId('lezione-l-17')).getByRole('button', { name: /WOD/ }))
    // Col foglio aperto la pagina è bloccata e scrollY vale 0: conta il punto di prima.
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Fran bis/ }))
    expect(screen.getByText('scheda workout')).toBeInTheDocument()
    expect(JSON.parse(window.sessionStorage.getItem('pushfit_settimana_scroll'))).toEqual({ centroId: 'c1', y: 640, giorno: '2026-12-17' })
    unmount()
    db.lette = []
    monta()
    await screen.findByTestId('lezione-l-17')
    await vi.waitFor(() => expect(scorri).toHaveBeenCalledWith(0, 640))
    expect(db.lette[0]).toEqual(['2026-12-14', '2026-12-20'])
    expect(window.sessionStorage.getItem('pushfit_settimana_scroll')).toBeNull()
    scorri.mockRestore(); raf.mockRestore()
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })

  it('tornando dalle presenze il foglio della lezione è di nuovo aperto', async () => {
    window.sessionStorage.clear()
    db.prenotati = [{ atleta_id: 'a1', nome: 'Marco', cognome: 'Rossi' }]
    // scrollTo sposta davvero scrollY: così il blocco del foglio legge il punto vero.
    const scorri = vi.spyOn(window, 'scrollTo').mockImplementation((x, y) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true }))
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => { setTimeout(f, 0); return 0 })
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    const { unmount } = monta()
    await userEvent.click(within(await screen.findByTestId('lezione-l-18')).getByRole('button', { name: /WOD/ }))
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    await userEvent.click(await within(screen.getByRole('dialog')).findByRole('button', { name: /Segna presenze|Vedi chi è prenotato/ }))
    expect(screen.getByText('schermata presenze')).toBeInTheDocument()
    unmount()
    // Una pagina nuova parte dall'alto.
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    monta()
    expect(await screen.findByRole('dialog', { name: 'WOD · 18:00' })).toBeInTheDocument()
    // La pagina torna al suo punto PRIMA che il foglio si apra: il foglio la blocca
    // dove si trova, e la settimana deve restare lì sotto, non in cima.
    await vi.waitFor(() => expect(document.body.style.top).toBe('-640px'))
    scorri.mockRestore(); raf.mockRestore()
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    // Vale una volta sola.
    expect(window.sessionStorage.getItem('pushfit_lezione_riaperta')).toBeNull()
  })

  it('un punto salvato di un altro box non si usa', async () => {
    window.sessionStorage.setItem('pushfit_settimana_scroll', JSON.stringify({ centroId: 'altro', y: 900, giorno: '2026-12-24' }))
    const scorri = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    monta()
    await screen.findByTestId('lezione-l-18')
    expect(db.lette[0]).toEqual(['2026-12-07', '2026-12-13'])
    expect(scorri).not.toHaveBeenCalledWith(0, 900)
    scorri.mockRestore()
  })

  // ── Orario guidato (12/12/2026): lezioni singole e giorni chiusi ──────────
  describe('giorni chiusi e lezioni singole', () => {
    const giornoSez = (nome) => screen.getByRole('region', { name: nome })

    it('legge le chiusure dal lunedì della settimana', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await vi.waitFor(() => expect(db.chiusureLette[0]).toBe('2026-12-07'))
    })

    it('un giorno chiuso per tutto il box: la testata dice «Chiuso», con la nota, e c\'è «Riapri»', async () => {
      db.chiusure = { disponibile: true, chiusure: [{ id: 'ch1', data: '2026-12-12', classe_id: null, nota: 'Gara al box' }] }
      monta()
      await screen.findByTestId('lezione-l-18')
      const sab = giornoSez('sab 12 dic')
      expect(await within(sab).findByText('Chiuso')).toBeInTheDocument()
      expect(within(sab).getByText(/Gara al box/)).toBeInTheDocument()
      expect(within(sab).getByRole('button', { name: 'Riapri, sab 12 dic' })).toBeInTheDocument()
      expect(within(sab).queryByRole('button', { name: /Chiudi giorno/ })).toBeNull()
      expect(within(sab).getByRole('button', { name: 'Aggiungi lezione, sab 12 dic' })).toBeInTheDocument()
    })

    it('chiuse solo alcune classi: «Chiuso:» con i nomi', async () => {
      db.chiusure = { disponibile: true, chiusure: [
        { id: 'ch1', data: '2026-12-11', classe_id: 'k1', nota: null },
        { id: 'ch2', data: '2026-12-11', classe_id: 'k2', nota: null },
      ] }
      monta()
      await screen.findByTestId('lezione-l-18')
      const ven = giornoSez('ven 11 dic')
      expect(await within(ven).findByText('Chiuso: WOD, Hyrox')).toBeInTheDocument()
      expect(within(ven).getByRole('button', { name: 'Chiudi giorno, ven 11 dic' })).toBeInTheDocument()
      expect(within(ven).getByRole('button', { name: 'Riapri, ven 11 dic' })).toBeInTheDocument()
    })

    it('«Riapri»: conferma, poi riapriGiorno con gli id delle chiusure e si rilegge', async () => {
      db.chiusure = { disponibile: true, chiusure: [{ id: 'ch1', data: '2026-12-12', classe_id: null, nota: null }] }
      monta()
      await screen.findByTestId('lezione-l-18')
      await userEvent.click(await within(giornoSez('sab 12 dic')).findByRole('button', { name: 'Riapri, sab 12 dic' }))
      expect(screen.getByText('Le lezioni di quel giorno tornano prenotabili. Chi era prenotato non riceve avvisi.')).toBeInTheDocument()
      const lettePrima = db.lette.length
      await userEvent.click(screen.getByRole('button', { name: 'Riapri' }))
      expect(db.riapri).toHaveBeenCalledWith(['ch1'])
      await vi.waitFor(() => expect(db.lette.length).toBeGreaterThan(lettePrima))
      expect(db.avvisi).toEqual([])
    })

    it('«Chiudi giorno» apre il foglio di quel giorno', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await userEvent.click(await within(giornoSez('ven 11 dic')).findByRole('button', { name: 'Chiudi giorno, ven 11 dic' }))
      expect(screen.getByRole('dialog', { name: 'Chiudi giorno' })).toBeInTheDocument()
      expect(screen.getByText(/venerdì 11 dicembre/)).toBeInTheDocument()
    })

    it('«Chiudi giorno» su un giorno già chiuso altrove: lo dice e la settimana si rilegge', async () => {
      const { chiudiGiorno } = await import('../../../lib/centroDb')
      chiudiGiorno.mockImplementationOnce(async () => { throw { code: '23505' } })
      monta()
      await screen.findByTestId('lezione-l-18')
      await userEvent.click(await within(giornoSez('ven 11 dic')).findByRole('button', { name: 'Chiudi giorno, ven 11 dic' }))
      await userEvent.click(screen.getByRole('button', { name: 'Chiudi il giorno' }))
      const lettePrima = db.lette.length
      await userEvent.click(within(screen.getByRole('dialog', { name: /^Chiudere/ })).getByRole('button', { name: 'Chiudi il giorno' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Questo giorno è già chiuso.')
      await vi.waitFor(() => expect(db.lette.length).toBeGreaterThan(lettePrima))
    })

    it('«Aggiungi lezione» apre il foglio della lezione singola', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await userEvent.click(await within(giornoSez('gio 10 dic')).findByRole('button', { name: 'Aggiungi lezione, gio 10 dic' }))
      expect(screen.getByRole('dialog', { name: 'Nuova lezione' })).toBeInTheDocument()
    })

    // Il «+» del giorno (11/12/2026, spec 2026-12-11-centro-aggiungi-lezione).
    it('un giorno vuoto da oggi in poi: il riquadro tratteggiato «Aggiungi lezione» al posto di «Nessuna lezione»', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      const sab = giornoSez('sab 12 dic')
      const tasto = await within(sab).findByRole('button', { name: 'Aggiungi lezione, sab 12 dic' })
      expect(tasto).toHaveTextContent('Aggiungi lezione')
      expect(tasto.className).toMatch(/border-dashed/)
      expect(within(sab).queryByText('Nessuna lezione')).toBeNull()
      await userEvent.click(tasto)
      expect(screen.getByRole('dialog', { name: 'Nuova lezione' })).toBeInTheDocument()
      expect(screen.getByText(/sabato 12 dicembre/)).toBeInTheDocument()
    })

    it('un giorno con lezioni: un «+» piccolo nella testata, un solo bottone', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      const gio = giornoSez('gio 10 dic')
      const tasti = await within(gio).findAllByRole('button', { name: /Aggiungi lezione/ })
      expect(tasti).toHaveLength(1)
      expect(tasti[0]).toHaveTextContent('')
      expect(tasti[0].className).not.toMatch(/border-dashed/)
    })

    it('un giorno vuoto già passato dice «Nessuna lezione», senza «+»', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await within(giornoSez('sab 12 dic')).findByRole('button', { name: /Aggiungi lezione/ })
      const lun = giornoSez('lun 7 dic')
      expect(within(lun).getByText('Nessuna lezione')).toBeInTheDocument()
      expect(within(lun).queryByRole('button', { name: /Aggiungi lezione/ })).toBeNull()
    })

    // Revisione finale (11/12/2026): una classe «Ogni …» su un giorno chiuso o
    // lontano non porta lezioni nella settimana mostrata; le classi si rileggono lo stesso.
    it('«Ogni sabato» chiede di rileggere le classi, anche se nella settimana non compare niente', async () => {
      const onClassiMancanti = vi.fn()
      monta({ onClassiMancanti })
      await screen.findByTestId('lezione-l-18')
      await userEvent.click(await within(giornoSez('sab 12 dic')).findByRole('button', { name: 'Aggiungi lezione, sab 12 dic' }))
      await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
      await userEvent.click(screen.getByRole('button', { name: 'Ogni sabato' }))
      await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la classe' }))
      await vi.waitFor(() => expect(onClassiMancanti).toHaveBeenCalled())
      expect(screen.queryByRole('dialog', { name: 'Nuova lezione' })).toBeNull()
    })

    it('database vecchio: il giorno vuoto dice ancora «Nessuna lezione»', async () => {
      db.chiusure = { disponibile: false, chiusure: [] }
      monta()
      await screen.findByTestId('lezione-l-18')
      await vi.waitFor(() => expect(db.chiusureLette.length).toBe(1))
      await new Promise(r => setTimeout(r, 0))
      expect(within(giornoSez('sab 12 dic')).getByText('Nessuna lezione')).toBeInTheDocument()
    })

    it('un giorno passato non ha i due bottoni', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await within(giornoSez('gio 10 dic')).findByRole('button', { name: /Aggiungi lezione/ })
      const mer = giornoSez('mer 9 dic')
      expect(within(mer).queryByRole('button', { name: /Aggiungi lezione/ })).toBeNull()
      expect(within(mer).queryByRole('button', { name: /Chiudi giorno/ })).toBeNull()
    })

    it('con «Seleziona» acceso i bottoni del giorno non ci sono', async () => {
      monta()
      await screen.findByTestId('lezione-l-18')
      await within(giornoSez('gio 10 dic')).findByRole('button', { name: /Aggiungi lezione/ })
      await userEvent.click(screen.getByRole('button', { name: 'Seleziona' }))
      expect(screen.queryByRole('button', { name: /Aggiungi lezione/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Chiudi giorno/ })).toBeNull()
    })

    it('senza la tabella delle chiusure (app più nuova del database) i bottoni non compaiono', async () => {
      db.chiusure = { disponibile: false, chiusure: [] }
      monta()
      await screen.findByTestId('lezione-l-18')
      await vi.waitFor(() => expect(db.chiusureLette.length).toBe(1))
      await new Promise(r => setTimeout(r, 0))
      expect(screen.queryByRole('button', { name: /Aggiungi lezione/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Chiudi giorno/ })).toBeNull()
    })

    it('le chiusure non lette non fermano la settimana', async () => {
      const { leggiChiusure } = await import('../../../lib/centroDb')
      leggiChiusure.mockImplementationOnce(async () => { throw new Error('rete giù') })
      monta()
      expect(await screen.findByTestId('lezione-l-18')).toBeInTheDocument()
      expect(alert.errori).toEqual([])
      expect(screen.queryByRole('button', { name: /Aggiungi lezione/ })).toBeNull()
    })
  })

  // Una lezione singola (o arrivata col tempo reale) ha una classe che qui non si conosce:
  // si chiede al genitore di rileggere le classi, una volta per ogni insieme nuovo.
  describe('classi che non si conoscono', () => {
    it('una lezione di una classe sconosciuta chiede di rileggere le classi, una volta sola', async () => {
      db.lezioni.push(L('l-sing', '2026-12-11', '10:00:00', { classe_id: 'k-sing' }))
      const onClassiMancanti = vi.fn()
      monta({ onClassiMancanti })
      await screen.findByTestId('lezione-l-sing')
      await vi.waitFor(() => expect(onClassiMancanti).toHaveBeenCalledTimes(1))
      // Riletta col tempo reale, la classe è ancora sconosciuta: niente giro.
      await act(async () => { vivo.rileggi() })
      await vi.waitFor(() => expect(db.lette.length).toBe(2))
      expect(onClassiMancanti).toHaveBeenCalledTimes(1)
      // Ne arriva un'altra, di un'altra classe nuova: si rilegge di nuovo.
      db.lezioni = [...db.lezioni, L('l-sing2', '2026-12-12', '10:00:00', { classe_id: 'k-sing2' })]
      await act(async () => { vivo.rileggi() })
      await screen.findByTestId('lezione-l-sing2')
      await vi.waitFor(() => expect(onClassiMancanti).toHaveBeenCalledTimes(2))
    })

    it('con tutte le classi note non chiede niente', async () => {
      const onClassiMancanti = vi.fn()
      monta({ onClassiMancanti })
      await screen.findByTestId('lezione-l-18')
      await act(async () => { vivo.rileggi() })
      expect(onClassiMancanti).not.toHaveBeenCalled()
    })
  })

  // Cambiando settimana in fretta, una risposta vecchia che arriva tardi non vince.
  it('le risposte di una settimana non più mostrata si ignorano (lezioni e chiusure)', async () => {
    const { leggiLezioni, leggiChiusure } = await import('../../../lib/centroDb')
    monta()
    await screen.findByTestId('lezione-l-18')
    let lezioniTarde, chiusureTarde
    leggiLezioni.mockImplementationOnce(() => new Promise(r => { lezioniTarde = r }))
    leggiChiusure.mockImplementationOnce(() => new Promise(r => { chiusureTarde = r }))
    await userEvent.click(screen.getByRole('button', { name: 'Settimana dopo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Settimana prima' }))
    await vi.waitFor(() => expect(db.lette.at(-1)).toEqual(['2026-12-07', '2026-12-13']))
    await screen.findByTestId('lezione-l-18')
    await act(async () => {
      lezioniTarde({ disponibile: true, lezioni: [L('l-tarda', '2026-12-17', '18:00:00')] })
      chiusureTarde({ disponibile: true, chiusure: [{ id: 'ch-t', data: '2026-12-12', classe_id: null, nota: null }] })
    })
    expect(screen.queryByTestId('lezione-l-tarda')).toBeNull()
    expect(screen.getByTestId('lezione-l-18')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'sab 12 dic' })).queryByText('Chiuso')).toBeNull()
  })
})
