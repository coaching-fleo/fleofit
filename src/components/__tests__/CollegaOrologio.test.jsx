import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { disp } = vi.hoisted(() => ({ disp: { valore: null } }))
vi.mock('../../useDispositivi', () => ({ useDispositivi: () => disp.valore }))

import CollegaOrologio from '../CollegaOrologio'
import { giaVista, CHIAVE_COLLEGA_OROLOGIO } from '../../lib/collegaOrologio'
import { _azzeraApertura, segnaInvitoMostrato, usaApertura } from '../../lib/promemoriaNotifiche'

const base = (cambia = {}) => ({
  pronto: true,
  garmin: { disponibile: true, stato: null },
  apple: { visibile: false, acceso: false },
  mostraGarmin: true,
  mostraApple: false,
  occupato: null,
  apriGarmin: vi.fn(),
  apriApple: vi.fn(),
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
  it('in Home, nessuno collegato: compare con Garmin Connect e senza Apple Watch', () => {
    monta()
    expect(titolo()).toBeTruthy()
    expect(screen.getByRole('button', { name: /Garmin Connect/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Apple Watch/ })).toBeNull()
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
    expect(screen.getByRole('button', { name: /Apple Watch/ })).toBeTruthy()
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

  it('«Garmin Connect» apre il foglio del consenso e segna la chiave', () => {
    monta()
    fireEvent.click(screen.getByRole('button', { name: /Garmin Connect/ }))
    expect(disp.valore.apriGarmin).toHaveBeenCalledTimes(1)
    expect(titolo()).toBeNull()
    expect(giaVista('u1')).toBe(true)
  })

  it('«Apple Watch» apre il suo foglio', () => {
    disp.valore = base({ mostraApple: true, apple: { visibile: true, acceso: false } })
    monta()
    fireEvent.click(screen.getByRole('button', { name: /Apple Watch/ }))
    expect(disp.valore.apriApple).toHaveBeenCalledTimes(1)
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
})
