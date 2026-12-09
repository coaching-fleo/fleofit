import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom'

// Statistiche d'uso, la PRIMA `schermata_vista` (revisione finale del 09/12/2026).
// All'apertura dell'app SchermataVista parte al montaggio, quando l'utente non è
// ancora noto: `traccia` la scarta (nessun utente = nessuna coda). Lo stesso dopo
// il login (/login → /). La rimanda `impostaUtenteStatistiche` quando passa da
// nessuno (o da un'altra persona) a qualcuno, senza doppioni.
//
// 🔴 Qui `traccia` è quella VERA: un `vi.mock` di avvioStatistiche nasconderebbe
// proprio il punto in cui l'evento si perde. Finti solo PostHog e l'interruttore.

vi.mock('../lib/funzioniApp', async (importOriginal) => {
  const vero = await importOriginal()
  return { ...vero, statoFunzione: async () => 'tutti' }
})

const {
  avviaStatistiche, impostaUtenteStatistiche, azzeraStatistiche, _impostaCaricatore, _impostaPerTest,
} = await import('../lib/avvioStatistiche')
const { SchermataVista } = await import('../App')

const PROD = { PROD: true, MODE: 'production', VITE_DEMO: undefined }
const atleta = { ruolo: 'atleta', ruoloReale: 'athlete', email: 'a@x.it' }
const ospite = { ruolo: 'ospite', ruoloReale: null, email: null }
const attendi = () => new Promise((r) => setTimeout(r, 0))

let ph
let vai
function Navigatore() { vai = useNavigate(); return null }

// La rotta di MemoryRouter e `window.location` (che legge `traccia`) vanno insieme.
const monta = (percorso) => {
  window.history.pushState({}, '', percorso)
  return render(
    <MemoryRouter initialEntries={[percorso]}>
      <SchermataVista />
      <Navigatore />
      <Routes><Route path="*" element={<p>pagina</p>} /></Routes>
    </MemoryRouter>
  )
}
const naviga = (percorso) => act(() => { window.history.pushState({}, '', percorso); vai(percorso) })
const viste = () => ph.capture.mock.calls.filter(([n]) => n === 'schermata_vista').map(([, p]) => p.schermata)

beforeEach(async () => {
  azzeraStatistiche()
  ph = { init: vi.fn(), capture: vi.fn(), reset: vi.fn() }
  _impostaCaricatore(async () => ({ default: ph }))
  _impostaPerTest({ env: PROD, chiave: 'phc_prova', accessoMisurato: false })
  avviaStatistiche() // main.jsx, dopo il primo fotogramma: l'utente non c'è ancora
})
afterEach(() => window.history.pushState({}, '', '/'))

describe('la prima schermata_vista', () => {
  it('all\'apertura: montata prima che si sappia chi è, parte quando si sa', async () => {
    monta('/athletes/3f2a6c1e-1b2c-4d5e-8f90-1234567890ab')
    impostaUtenteStatistiche(atleta)
    await vi.waitFor(() => expect(viste()).toEqual(['/athletes/:id']))
  })

  it('dopo il login (/login → /): la Home conta', async () => {
    monta('/login')
    naviga('/')
    impostaUtenteStatistiche(atleta)
    await vi.waitFor(() => expect(viste()).toEqual(['/']))
  })

  it('niente doppioni: la stessa persona reimpostata non la ripete', async () => {
    monta('/calendar')
    impostaUtenteStatistiche(atleta)
    impostaUtenteStatistiche(atleta)
    impostaUtenteStatistiche({ ...atleta, ruolo: 'atleta' })
    await vi.waitFor(() => expect(viste()).toEqual(['/calendar']))
    naviga('/settings')
    await attendi()
    expect(viste()).toEqual(['/calendar', '/settings'])
  })

  it('niente doppioni: già mandata da SchermataVista con l\'utente noto, un passaggio per «ospite» non la ripete', async () => {
    monta('/calendar')
    impostaUtenteStatistiche(atleta)
    await vi.waitFor(() => expect(viste()).toEqual(['/calendar']))
    naviga('/settings') // questa la manda SchermataVista, con l'utente già noto
    impostaUtenteStatistiche(ospite)
    impostaUtenteStatistiche(atleta)
    await attendi()
    await attendi()
    expect(viste()).toEqual(['/calendar', '/settings'])
  })

  it('uscito e rientrato: la schermata d\'arrivo conta di nuovo', async () => {
    monta('/settings')
    impostaUtenteStatistiche(atleta)
    await vi.waitFor(() => expect(viste()).toEqual(['/settings']))
    impostaUtenteStatistiche(ospite)
    naviga('/login')
    naviga('/settings')
    impostaUtenteStatistiche(atleta)
    await vi.waitFor(() => expect(viste()).toEqual(['/settings', '/settings']))
  })

  it.each(['/benvenuto', '/tv', '/invito/ABC123'])('%s resta fuori anche qui', async (percorso) => {
    monta(percorso)
    impostaUtenteStatistiche(atleta)
    await attendi()
    await attendi()
    expect(viste()).toEqual([])
  })
})
