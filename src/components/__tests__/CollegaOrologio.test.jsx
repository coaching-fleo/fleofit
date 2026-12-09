import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'

const { disp } = vi.hoisted(() => ({ disp: { valore: null } }))
vi.mock('../../useDispositivi', () => ({ useDispositivi: (p) => { disp.parametri = p; return disp.valore } }))

import CollegaOrologio from '../CollegaOrologio'
import { giaVista, CHIAVE_COLLEGA_OROLOGIO } from '../../lib/collegaOrologio'
import { _azzeraApertura, segnaInvitoMostrato, usaApertura, orologioMostrato } from '../../lib/promemoriaNotifiche'

const base = (cambia = {}) => ({
  pronto: true,
  garmin: { disponibile: true, stato: null },
  apple: { visibile: false, acceso: false },
  mostraGarmin: true,
  mostraApple: false,
  occupato: null,
  apriGarmin: vi.fn(),
  apriApple: vi.fn(),
  chiudiFogli: vi.fn(),
  fogli: null,
  ...cambia,
})

const monta = (percorso = '/') => render(
  <MemoryRouter initialEntries={[percorso]}>
    <CollegaOrologio user={{ id: 'u1' }} role="athlete" />
  </MemoryRouter>,
)

const titolo = () => screen.queryByText('Collega il tuo orologio')

beforeEach(() => {
  _azzeraApertura()
  localStorage.removeItem(CHIAVE_COLLEGA_OROLOGIO + 'u1')
  disp.valore = base()
})
afterEach(cleanup)

describe('CollegaOrologio', () => {
  it('in Home, nessuno collegato: compare con Garmin Connect e senza Apple Health', () => {
    monta()
    expect(titolo()).toBeTruthy()
    expect(screen.getByRole('button', { name: /Garmin Connect/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Apple Health/ })).toBeNull()
  })

  it('all\'atleta dice che il coach vede; al coach no', () => {
    monta()
    expect(screen.getByText(/il tuo coach vede come sono andati/)).toBeTruthy()
    cleanup()
    _azzeraApertura()
    localStorage.removeItem(CHIAVE_COLLEGA_OROLOGIO + 'u1')
    render(<MemoryRouter initialEntries={['/']}><CollegaOrologio user={{ id: 'u1' }} role="coach" /></MemoryRouter>)
    expect(titolo()).toBeTruthy()
    expect(screen.queryByText(/il tuo coach vede/)).toBeNull()
  })

  it('con Apple Watch disponibile mostra anche quello', () => {
    disp.valore = base({ mostraApple: true, apple: { visibile: true, acceso: false } })
    monta()
    const riga = screen.getByRole('button', { name: /Apple Health/ })
    expect(riga.querySelector('img').getAttribute('src')).toBe('/apple/apple-health.png')
  })

  it('«Più tardi» chiude e non la rimostra', () => {
    monta()
    fireEvent.click(screen.getByRole('button', { name: 'Più tardi' }))
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(true)
  })

  it('la X («Chiudi») vale come «Più tardi»', () => {
    monta()
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(true)
  })

  it('«Garmin Connect» apre il foglio: la schermata si fa da parte', () => {
    const { rerender } = monta()
    fireEvent.click(screen.getByRole('button', { name: /Garmin Connect/ }))
    expect(disp.valore.apriGarmin).toHaveBeenCalledTimes(1)
    disp.valore = { ...disp.valore, foglioAperto: true }
    rerender(<MemoryRouter initialEntries={['/']}><CollegaOrologio user={{ id: 'u1' }} role="athlete" /></MemoryRouter>)
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(true)
  })

  it('foglio chiuso con la X senza collegare: la schermata torna', () => {
    disp.valore = base({ foglioAperto: true })
    const { rerender } = monta()
    expect(titolo()).toBeNull()
    disp.valore = { ...disp.valore, foglioAperto: false }
    rerender(<MemoryRouter initialEntries={['/']}><CollegaOrologio user={{ id: 'u1' }} role="athlete" /></MemoryRouter>)
    expect(titolo()).toBeTruthy()
    expect(giaVista('u1')).toBe(true)
  })

  it('quando parte il collegamento («Collega» nel foglio) si segna vista e non torna', () => {
    disp.valore = base({ foglioAperto: true })
    const { rerender } = monta()
    act(() => { disp.parametri.onCollegaAvviato() })
    expect(giaVista('u1')).toBe(true)
    disp.valore = { ...disp.valore, foglioAperto: false }
    rerender(<MemoryRouter initialEntries={['/']}><CollegaOrologio user={{ id: 'u1' }} role="athlete" /></MemoryRouter>)
    expect(titolo()).toBeNull()
  })

  it('«Apple Watch» apre il suo foglio', () => {
    disp.valore = base({ mostraApple: true, apple: { visibile: true, acceso: false } })
    monta()
    fireEvent.click(screen.getByRole('button', { name: /Apple Health/ }))
    expect(disp.valore.apriApple).toHaveBeenCalledTimes(1)
    expect(giaVista('u1')).toBe(true)
  })

  it('appena compare la chiave è scritta: chi tocca una riga e chiude l\'app non la rivede', () => {
    monta()
    expect(titolo()).toBeTruthy()
    expect(giaVista('u1')).toBe(true)
  })

  it('finché non ha letto non compare, e la chiave resta vuota', () => {
    disp.valore = base({ pronto: false })
    monta()
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(false)
  })

  it('Garmin già collegato: non compare, e la chiave si scrive', () => {
    disp.valore = base({ garmin: { disponibile: true, stato: 'attivo' } })
    monta()
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(true)
  })

  it('Garmin non leggibile e niente Apple Watch: non compare, si riprova', () => {
    disp.valore = base({ mostraGarmin: false, garmin: { disponibile: false, stato: null } })
    monta()
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(false)
  })

  it('fuori dalla Home non compare, e la chiave resta vuota', () => {
    monta('/workout/abc')
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(false)
  })

  it('invito alle notifiche già mostrato in questa apertura: aspetta', () => {
    segnaInvitoMostrato()
    monta()
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(false)
  })

  it('dopo consenso e profilo (turno già preso) compare lo stesso', () => {
    usaApertura()
    monta()
    expect(titolo()).toBeTruthy()
  })

  it('quando compare prende il turno: niente invito alle notifiche in questa apertura', () => {
    monta()
    expect(titolo()).toBeTruthy()
    expect(usaApertura()).toBe(false)
  })

  it('lasciando la Home chiude i fogli aperti dalla schermata (ritorno da Garmin)', () => {
    function Vai() {
      const naviga = useNavigate()
      return <button type="button" onClick={() => naviga('/profile/dispositivi?garmin=ok')}>vai</button>
    }
    render(
      <MemoryRouter initialEntries={['/']}>
        <CollegaOrologio user={{ id: 'u1' }} role="athlete" />
        <Vai />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Garmin Connect/ }))
    expect(disp.valore.chiudiFogli).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'vai' }))
    expect(disp.valore.chiudiFogli).toHaveBeenCalled()
  })

  it('le conferme dei fogli (es. «Scollegare Apple Watch?») si vedono e funzionano', () => {
    monta()
    const onConfirm = vi.fn()
    act(() => { disp.parametri.setConfirmInfo({ title: 'Scollegare Apple Watch?', message: 'testo', confirmLabel: 'Sì, scollega', onConfirm }) })
    expect(screen.getByText('Scollegare Apple Watch?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Sì, scollega' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('quando compare lo segna per l\'apertura; un invito arrivato dopo non la nasconde', () => {
    const { rerender } = monta()
    expect(titolo()).toBeTruthy()
    expect(orologioMostrato()).toBe(true)
    segnaInvitoMostrato()
    rerender(<MemoryRouter initialEntries={['/']}><CollegaOrologio user={{ id: 'u1' }} role="athlete" /></MemoryRouter>)
    expect(titolo()).toBeTruthy()
  })
})
