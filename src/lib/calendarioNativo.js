// Calendario del telefono: il ponte sottile verso @ebarooni/capacitor-calendar.
// Nessuna funzione qui lancia: un errore del calendario non deve mai fermare
// l'app. Cosa scrivere lo decide calendarioTelefono.js.
// ⚠️ iOS chiede l'accesso COMPLETO: con la sola scrittura non si potrebbe
// creare il calendario dedicato né ritrovare gli eventi per spostarli
// (design 2026-12-03-calendario-telefono-design.md).
import { CapacitorCalendar, CalendarPermissionScope } from '@ebarooni/capacitor-calendar'
import { NOME_APP } from './marchio'
import { inizioGiornoMs } from './calendarioTelefono'

export const COLORE_CALENDARIO = '#f1c517'
export const DESCRIZIONE_EVENTO = `Apri ${NOME_APP} per vederlo`

/** 'granted' | 'denied' | 'prompt' (e simili): un errore vale 'denied'. */
export async function statoPermesso() {
  try {
    const { result } = await CapacitorCalendar.checkPermission({ scope: CalendarPermissionScope.WRITE_CALENDAR })
    return result
  } catch {
    return 'denied'
  }
}

export async function chiediPermesso() {
  try {
    const { result } = await CapacitorCalendar.requestFullCalendarAccess()
    return result === 'granted'
  } catch {
    return false
  }
}

/** L'id del calendario «PUSHFIT»: quello salvato se c'è ancora, se no uno nuovo. */
export async function assicuraCalendario(calendarioId) {
  if (calendarioId) {
    const { result } = await CapacitorCalendar.listCalendars()
    if ((result || []).some(c => c.id === calendarioId)) return calendarioId
  }
  const { id } = await CapacitorCalendar.createCalendar({
    title: NOME_APP, color: COLORE_CALENDARIO, accountName: NOME_APP, ownerAccount: NOME_APP,
  })
  return id
}

const datiEvento = (e) => {
  const inizio = inizioGiornoMs(e.giorno)
  const [a, m, g] = e.giorno.split('-').map(Number)
  return {
    title: e.titolo,
    startDate: inizio,
    endDate: new Date(a, m - 1, g + 1).getTime(),
    isAllDay: true,
    description: DESCRIZIONE_EVENTO,
  }
}

async function crea(calendarioId, e) {
  const { id } = await CapacitorCalendar.createEvent({ calendarId: calendarioId, ...datiEvento(e) })
  return id
}

/**
 * Applica la differenza e ritorna la mappa nuova `{ chiave: { eventoId, firma } }`.
 * Ciò che fallisce resta fuori dalla mappa (o con la firma vecchia), così la
 * sincronizzazione successiva ci riprova.
 */
export async function applicaDiff(calendarioId, diff, salvati) {
  const mappa = { ...(salvati || {}) }
  for (const e of diff.crea) {
    try {
      const eventoId = await crea(calendarioId, e)
      if (eventoId) mappa[e.chiave] = { eventoId, firma: e.firma }
    } catch { /* riprova la prossima volta */ }
  }
  for (const e of diff.aggiorna) {
    try {
      await CapacitorCalendar.modifyEvent({ id: e.eventoId, ...datiEvento(e) })
      mappa[e.chiave] = { eventoId: e.eventoId, firma: e.firma }
    } catch {
      // Cancellato a mano dall'atleta: si ricrea.
      try {
        const eventoId = await crea(calendarioId, e)
        if (eventoId) mappa[e.chiave] = { eventoId, firma: e.firma }
        else delete mappa[e.chiave]
      } catch { delete mappa[e.chiave] }
    }
  }
  if (diff.cancella.length) {
    try {
      await CapacitorCalendar.deleteEventsById({ ids: diff.cancella })
    } catch { /* un evento già sparito non va più cercato */ }
    const via = new Set(diff.cancella)
    for (const [chiave, s] of Object.entries(mappa)) if (via.has(s.eventoId)) delete mappa[chiave]
  }
  return mappa
}

export async function cancellaCalendario(calendarioId) {
  if (!calendarioId) return
  try {
    await CapacitorCalendar.deleteCalendar({ id: calendarioId })
  } catch { /* già cancellato dall'atleta */ }
}
