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
// CapacitorCalendarErrorCode.NotFound della libreria.
const NON_TROVATO = 'EB-CLDR-0002'
// CalendarSourceType.LOCAL: «Sul mio iPhone», non sincronizzato con iCloud.
const SORGENTE_LOCALE = 0

const eNonTrovato = (e) => e?.code === NON_TROVATO

/**
 * 'granted' | 'denied' | 'prompt' (e simili): un errore vale 'denied'.
 * 🔴 Scope di LETTURA, non di scrittura: su iOS 17 «Solo aggiunta di eventi»
 * risponde «granted» alla scrittura, e la riga resterebbe accesa senza poter
 * ritrovare il calendario. La lettura è «granted» solo con l'accesso completo.
 */
export async function statoPermesso() {
  try {
    const { result } = await CapacitorCalendar.checkPermission({ scope: CalendarPermissionScope.READ_CALENDAR })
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

async function sorgenteLocale() {
  try {
    const { result } = await CapacitorCalendar.fetchAllCalendarSources()
    return (result || []).find(s => s.type === SORGENTE_LOCALE)?.id
  } catch {
    return undefined // Android: le sorgenti non esistono, il calendario è locale da sé.
  }
}

/**
 * L'id del calendario «PUSHFIT»: quello salvato se c'è ancora; se no un
 * «PUSHFIT» locale già sul telefono (l'id si può perdere); se no uno nuovo,
 * su iPhone «Sul mio iPhone» quando c'è: in iCloud un secondo iPhone o iPad
 * ne farebbe un altro, e ogni workout comparirebbe due volte.
 */
export async function assicuraCalendario(calendarioId) {
  const { result } = await CapacitorCalendar.listCalendars()
  const calendari = result || []
  if (calendarioId && calendari.some(c => c.id === calendarioId)) return calendarioId
  const nostro = calendari.find(c => c.title === NOME_APP && c.allowsContentModifications !== false
    && (c.source == null || c.source.type === SORGENTE_LOCALE))
  if (nostro) return nostro.id
  const sourceId = await sorgenteLocale()
  const { id } = await CapacitorCalendar.createCalendar({
    title: NOME_APP, color: COLORE_CALENDARIO, accountName: NOME_APP, ownerAccount: NOME_APP,
    ...(sourceId ? { sourceId } : {}),
  })
  return id
}

// ⚠️ Per la libreria la fine di un evento di tutta la giornata è INCLUSA
// (ImplementationHelper.kt: «inclusive end, same as iOS»): fine = inizio vuol
// dire un giorno solo. Con la mezzanotte dopo, ogni workout occupava due giorni.
const datiEvento = (e) => {
  const giorno = inizioGiornoMs(e.giorno)
  return { title: e.titolo, startDate: giorno, endDate: giorno, isAllDay: true, description: DESCRIZIONE_EVENTO }
}

async function crea(calendarioId, e) {
  const { id } = await CapacitorCalendar.createEvent({ calendarId: calendarioId, ...datiEvento(e) })
  return id
}

/**
 * Applica la differenza e ritorna la mappa nuova `{ chiave: { eventoId, firma } }`.
 * Ciò che fallisce resta fuori dalla mappa (o con la firma vecchia), così la
 * sincronizzazione successiva ci riprova.
 * 🔴 `vivo()` si chiede prima di OGNI scrittura: se l'atleta spegne a metà, su
 * iOS un evento su un calendario già cancellato finirebbe nel suo calendario
 * personale, e nessuno lo toglierebbe più.
 */
export async function applicaDiff(calendarioId, diff, salvati, vivo = () => true) {
  const mappa = { ...(salvati || {}) }
  for (const e of diff.crea) {
    if (!vivo()) return mappa
    try {
      const eventoId = await crea(calendarioId, e)
      if (eventoId) mappa[e.chiave] = { eventoId, firma: e.firma }
    } catch { /* riprova la prossima volta */ }
  }
  for (const e of diff.aggiorna) {
    if (!vivo()) return mappa
    try {
      await CapacitorCalendar.modifyEvent({ id: e.eventoId, ...datiEvento(e) })
      mappa[e.chiave] = { eventoId: e.eventoId, firma: e.firma }
    } catch (err) {
      // Solo se l'evento non c'è più (cancellato a mano) si ricrea: per ogni
      // altro errore il vecchio è ancora lì, e ricrearlo farebbe un doppione.
      if (!eNonTrovato(err) || !vivo()) continue
      try {
        const eventoId = await crea(calendarioId, e)
        if (eventoId) mappa[e.chiave] = { eventoId, firma: e.firma }
        else delete mappa[e.chiave]
      } catch { delete mappa[e.chiave] }
    }
  }
  if (diff.cancella.length && vivo()) {
    try {
      await CapacitorCalendar.deleteEventsById({ ids: diff.cancella })
    } catch { /* un evento già sparito non va più cercato */ }
    const via = new Set(diff.cancella)
    for (const [chiave, s] of Object.entries(mappa)) if (via.has(s.eventoId)) delete mappa[chiave]
  }
  return mappa
}

/** true se il calendario non c'è più (cancellato ora o già sparito). */
export async function cancellaCalendario(calendarioId) {
  if (!calendarioId) return true
  try {
    await CapacitorCalendar.deleteCalendar({ id: calendarioId })
    return true
  } catch (e) {
    return eNonTrovato(e)
  }
}
