import { describe, it, expect, vi, beforeEach } from 'vitest'

const plugin = vi.hoisted(() => ({
  checkPermission: vi.fn(),
  requestFullCalendarAccess: vi.fn(),
  listCalendars: vi.fn(),
  createCalendar: vi.fn(),
  deleteCalendar: vi.fn(),
  createEvent: vi.fn(),
  modifyEvent: vi.fn(),
  deleteEventsById: vi.fn(),
}))
vi.mock('@ebarooni/capacitor-calendar', () => ({
  CapacitorCalendar: plugin,
  CalendarPermissionScope: { WRITE_CALENDAR: 'writeCalendar' },
}))

import { statoPermesso, chiediPermesso, assicuraCalendario, applicaDiff, cancellaCalendario } from '../calendarioNativo'
import { inizioGiornoMs } from '../calendarioTelefono'

const UN_GIORNO = inizioGiornoMs('2026-12-04') - inizioGiornoMs('2026-12-03')
const ev = (chiave, giorno, titolo) => ({ chiave, giorno, titolo, firma: `${giorno}|${titolo}` })

beforeEach(() => { Object.values(plugin).forEach(f => f.mockReset()) })

describe('permesso', () => {
  it('legge lo stato del permesso di scrittura', async () => {
    plugin.checkPermission.mockResolvedValue({ result: 'granted' })
    expect(await statoPermesso()).toBe('granted')
    expect(plugin.checkPermission).toHaveBeenCalledWith({ scope: 'writeCalendar' })
  })
  it('un errore del plugin vale «denied»', async () => {
    plugin.checkPermission.mockRejectedValue(new Error('x'))
    expect(await statoPermesso()).toBe('denied')
  })
  it('chiede l\'accesso completo', async () => {
    plugin.requestFullCalendarAccess.mockResolvedValue({ result: 'granted' })
    expect(await chiediPermesso()).toBe(true)
    plugin.requestFullCalendarAccess.mockResolvedValue({ result: 'denied' })
    expect(await chiediPermesso()).toBe(false)
  })
})

describe('assicuraCalendario', () => {
  it('se il calendario salvato c\'è ancora, lo tiene', async () => {
    plugin.listCalendars.mockResolvedValue({ result: [{ id: 'cal1' }] })
    expect(await assicuraCalendario('cal1')).toBe('cal1')
    expect(plugin.createCalendar).not.toHaveBeenCalled()
  })
  it('se è sparito lo ricrea una volta, giallo e col nome dell\'app', async () => {
    plugin.listCalendars.mockResolvedValue({ result: [{ id: 'altro' }] })
    plugin.createCalendar.mockResolvedValue({ id: 'nuovo' })
    expect(await assicuraCalendario('vecchio')).toBe('nuovo')
    expect(plugin.createCalendar).toHaveBeenCalledTimes(1)
    expect(plugin.createCalendar.mock.calls[0][0]).toMatchObject({ title: 'PUSHFIT', color: '#f1c517' })
  })
})

describe('applicaDiff', () => {
  it('crea eventi di tutta la giornata lunghi un giorno e ritorna la mappa nuova', async () => {
    plugin.createEvent.mockResolvedValue({ id: 'e1' })
    const mappa = await applicaDiff('cal', { crea: [ev('1', '2026-12-03', 'A')], aggiorna: [], cancella: [] }, {})
    const arg = plugin.createEvent.mock.calls[0][0]
    expect(arg).toMatchObject({ calendarId: 'cal', title: 'A', isAllDay: true, description: 'Apri PUSHFIT per vederlo' })
    expect(arg.endDate - arg.startDate).toBe(UN_GIORNO)
    expect(mappa).toEqual({ 1: { eventoId: 'e1', firma: '2026-12-03|A' } })
  })

  it('aggiorna; se l\'evento non c\'è più lo ricrea', async () => {
    plugin.modifyEvent.mockRejectedValue(new Error('Event not found'))
    plugin.createEvent.mockResolvedValue({ id: 'e2bis' })
    const mappa = await applicaDiff('cal',
      { crea: [], aggiorna: [{ ...ev('2', '2026-12-05', 'B'), eventoId: 'e2' }], cancella: [] },
      { 2: { eventoId: 'e2', firma: 'vecchia' } })
    expect(plugin.createEvent).toHaveBeenCalledTimes(1)
    expect(mappa).toEqual({ 2: { eventoId: 'e2bis', firma: '2026-12-05|B' } })
  })

  it('cancella gli eventi spariti e li toglie dalla mappa', async () => {
    plugin.deleteEventsById.mockResolvedValue({ result: { deleted: ['e9'], failed: [] } })
    const mappa = await applicaDiff('cal', { crea: [], aggiorna: [], cancella: ['e9'] },
      { 9: { eventoId: 'e9', firma: 'x' }, 1: { eventoId: 'e1', firma: 'y' } })
    expect(plugin.deleteEventsById).toHaveBeenCalledWith({ ids: ['e9'] })
    expect(mappa).toEqual({ 1: { eventoId: 'e1', firma: 'y' } })
  })

  it('un evento che non si riesce a creare non entra nella mappa (si riprova la volta dopo)', async () => {
    plugin.createEvent.mockRejectedValue(new Error('x'))
    const mappa = await applicaDiff('cal', { crea: [ev('1', '2026-12-03', 'A')], aggiorna: [], cancella: [] }, {})
    expect(mappa).toEqual({})
  })
})

describe('cancellaCalendario', () => {
  it('cancella e non lancia mai', async () => {
    plugin.deleteCalendar.mockRejectedValue(new Error('Calendar not found'))
    await expect(cancellaCalendario('cal')).resolves.toBeUndefined()
    await cancellaCalendario(null)
    expect(plugin.deleteCalendar).toHaveBeenCalledTimes(1)
  })
})
