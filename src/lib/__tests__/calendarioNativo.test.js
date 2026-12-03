import { describe, it, expect, vi, beforeEach } from 'vitest'

const plugin = vi.hoisted(() => ({
  checkPermission: vi.fn(),
  requestFullCalendarAccess: vi.fn(),
  listCalendars: vi.fn(),
  fetchAllCalendarSources: vi.fn(),
  createCalendar: vi.fn(),
  deleteCalendar: vi.fn(),
  createEvent: vi.fn(),
  modifyEvent: vi.fn(),
  deleteEventsById: vi.fn(),
}))
vi.mock('@ebarooni/capacitor-calendar', () => ({
  CapacitorCalendar: plugin,
  CalendarPermissionScope: { READ_CALENDAR: 'readCalendar', WRITE_CALENDAR: 'writeCalendar' },
}))

import { statoPermesso, chiediPermesso, assicuraCalendario, applicaDiff, cancellaCalendario } from '../calendarioNativo'

const ev = (chiave, giorno, titolo) => ({ chiave, giorno, titolo, firma: `${giorno}|${titolo}` })
const nonTrovato = () => Object.assign(new Error('Event not found.'), { code: 'EB-CLDR-0002' })

beforeEach(() => {
  Object.values(plugin).forEach(f => f.mockReset())
  plugin.fetchAllCalendarSources.mockResolvedValue({ result: [] })
})

describe('permesso', () => {
  // Su iOS 17 «Solo aggiunta di eventi» risponde «granted» allo scope di scrittura:
  // serve quello di lettura, che è «granted» solo con l'accesso completo.
  it('legge lo stato del permesso di LETTURA (accesso completo)', async () => {
    plugin.checkPermission.mockResolvedValue({ result: 'granted' })
    expect(await statoPermesso()).toBe('granted')
    expect(plugin.checkPermission).toHaveBeenCalledWith({ scope: 'readCalendar' })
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
    plugin.listCalendars.mockResolvedValue({ result: [{ id: 'altro', title: 'Casa' }] })
    plugin.createCalendar.mockResolvedValue({ id: 'nuovo' })
    expect(await assicuraCalendario('vecchio')).toBe('nuovo')
    expect(plugin.createCalendar).toHaveBeenCalledTimes(1)
    expect(plugin.createCalendar.mock.calls[0][0]).toMatchObject({ title: 'PUSHFIT', color: '#f1c517' })
  })
  it('un «PUSHFIT» già su questo telefono (id perso) si riprende invece di farne un secondo', async () => {
    plugin.listCalendars.mockResolvedValue({ result: [
      { id: 'icloud', title: 'PUSHFIT', allowsContentModifications: true, source: { type: 3 } },
      { id: 'qui', title: 'PUSHFIT', allowsContentModifications: true, source: { type: 0 } },
    ] })
    expect(await assicuraCalendario(null)).toBe('qui')
    expect(plugin.createCalendar).not.toHaveBeenCalled()
  })
  it('su iPhone lo crea «Sul mio iPhone» se c\'è, non in iCloud', async () => {
    plugin.listCalendars.mockResolvedValue({ result: [] })
    plugin.fetchAllCalendarSources.mockResolvedValue({ result: [{ id: 'src-icloud', type: 2 }, { id: 'src-locale', type: 0 }] })
    plugin.createCalendar.mockResolvedValue({ id: 'nuovo' })
    await assicuraCalendario(null)
    expect(plugin.createCalendar.mock.calls[0][0].sourceId).toBe('src-locale')
  })
  it('senza sorgenti (Android) lo crea senza sourceId', async () => {
    plugin.listCalendars.mockResolvedValue({ result: [] })
    plugin.fetchAllCalendarSources.mockRejectedValue(new Error('not implemented'))
    plugin.createCalendar.mockResolvedValue({ id: 'nuovo' })
    await assicuraCalendario(null)
    expect(plugin.createCalendar.mock.calls[0][0].sourceId).toBeUndefined()
  })
})

describe('applicaDiff', () => {
  // La libreria tratta la fine di un evento di tutta la giornata come INCLUSA
  // (ImplementationHelper.kt, «inclusive end, same as iOS»): fine = inizio, un giorno solo.
  it('crea eventi di tutta la giornata di UN giorno e ritorna la mappa nuova', async () => {
    plugin.createEvent.mockResolvedValue({ id: 'e1' })
    const mappa = await applicaDiff('cal', { crea: [ev('1', '2026-12-03', 'A')], aggiorna: [], cancella: [] }, {})
    const arg = plugin.createEvent.mock.calls[0][0]
    expect(arg).toMatchObject({ calendarId: 'cal', title: 'A', isAllDay: true, description: 'Apri PUSHFIT per vederlo' })
    expect(arg.startDate).toBe(new Date(2026, 11, 3).getTime())
    expect(arg.endDate).toBe(arg.startDate)
    expect(mappa).toEqual({ 1: { eventoId: 'e1', firma: '2026-12-03|A' } })
  })

  it('aggiorna con lo stesso giorno singolo', async () => {
    plugin.modifyEvent.mockResolvedValue()
    await applicaDiff('cal', { crea: [], aggiorna: [{ ...ev('2', '2026-12-05', 'B'), eventoId: 'e2' }], cancella: [] }, {})
    const arg = plugin.modifyEvent.mock.calls[0][0]
    expect(arg.endDate).toBe(arg.startDate)
  })

  it('aggiorna; se l\'evento non c\'è più lo ricrea', async () => {
    plugin.modifyEvent.mockRejectedValue(nonTrovato())
    plugin.createEvent.mockResolvedValue({ id: 'e2bis' })
    const mappa = await applicaDiff('cal',
      { crea: [], aggiorna: [{ ...ev('2', '2026-12-05', 'B'), eventoId: 'e2' }], cancella: [] },
      { 2: { eventoId: 'e2', firma: 'vecchia' } })
    expect(plugin.createEvent).toHaveBeenCalledTimes(1)
    expect(mappa).toEqual({ 2: { eventoId: 'e2bis', firma: '2026-12-05|B' } })
  })

  it('un aggiornamento fallito per altro motivo NON crea un doppione: si riprova dopo', async () => {
    plugin.modifyEvent.mockRejectedValue(new Error('IO'))
    const mappa = await applicaDiff('cal',
      { crea: [], aggiorna: [{ ...ev('2', '2026-12-05', 'B'), eventoId: 'e2' }], cancella: [] },
      { 2: { eventoId: 'e2', firma: 'vecchia' } })
    expect(plugin.createEvent).not.toHaveBeenCalled()
    expect(mappa).toEqual({ 2: { eventoId: 'e2', firma: 'vecchia' } })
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

  // 🔴 Spento a metà: su iOS un createEvent su un calendario cancellato finisce
  // nel calendario PERSONALE. Prima di ogni scrittura si chiede se si è ancora accesi.
  it('appena `vivo()` dice no, smette di scrivere', async () => {
    let n = 0
    plugin.createEvent.mockImplementation(async () => ({ id: `e${++n}` }))
    let acceso = true
    const vivo = () => acceso
    plugin.createEvent.mockImplementationOnce(async () => { acceso = false; return { id: 'e1' } })
    const mappa = await applicaDiff('cal',
      { crea: [ev('1', '2026-12-03', 'A'), ev('2', '2026-12-04', 'B')], aggiorna: [{ ...ev('3', '2026-12-05', 'C'), eventoId: 'e3' }], cancella: ['e9'] },
      {}, vivo)
    expect(plugin.createEvent).toHaveBeenCalledTimes(1)
    expect(plugin.modifyEvent).not.toHaveBeenCalled()
    expect(plugin.deleteEventsById).not.toHaveBeenCalled()
    expect(mappa).toEqual({ 1: { eventoId: 'e1', firma: '2026-12-03|A' } })
  })
})

describe('cancellaCalendario', () => {
  it('dice se è andata: sì se cancellato o già sparito', async () => {
    plugin.deleteCalendar.mockResolvedValue()
    expect(await cancellaCalendario('cal')).toBe(true)
    plugin.deleteCalendar.mockRejectedValue(Object.assign(new Error('Calendar not found.'), { code: 'EB-CLDR-0002' }))
    expect(await cancellaCalendario('cal')).toBe(true)
  })
  it('no se il telefono lo ha rifiutato (permesso tolto)', async () => {
    plugin.deleteCalendar.mockRejectedValue(Object.assign(new Error('denied'), { code: 'EB-CLDR-0020' }))
    expect(await cancellaCalendario('cal')).toBe(false)
  })
  it('senza id non chiama niente', async () => {
    expect(await cancellaCalendario(null)).toBe(true)
    expect(plugin.deleteCalendar).not.toHaveBeenCalled()
  })
})
