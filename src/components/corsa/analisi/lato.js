// I numeri di UN lato dell'analisi della corsa: l'atleta nel suo periodo, lo
// stesso atleta in un altro periodo, o un altro atleta. Un calcolo solo per
// tutti e tre. Logica pura: le formule stanno in `src/lib/analisiCorsa.js`.
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import {
  corseProgrammate, intensita, nelPasso, numeriPeriodo, recordPeriodo, serieForma, settimaneCorsa,
  soglieValide, stimaSoglie,
} from '../../../lib/analisiCorsa'
import { troppeSenzaFc } from '../../../lib/corsaSquadra'

/** Quanto leggere prima di un periodo: 12 settimane, per le soglie stimate e la Forma. */
export const GIORNI_STORICO = 84
const GIORNI_ANNO = 365

const iso = (d) => format(d, 'yyyy-MM-dd')
export const sposta = (giorno, n) => iso(addDays(parseISO(giorno), n))
const giorniFra = (da, a) => differenceInCalendarDays(parseISO(a), parseISO(da))
export const fra = (corse, da, a) => corse.filter(c => c.giorno >= da && c.giorno <= a)

/** La chiave di una corsa: l'id vale solo nella sua tabella. */
export const chiaveCorsa = (c) => `${c.fonte}-${c.id}`

/**
 * Le date della sezione. `fine` è oggi se il periodo non è finito: i giorni che
 * devono ancora venire non sono zeri. `prima`: altrettanti giorni subito prima,
 * per le frecce. `dal`: da dove si leggono le corse, record dell'anno compresi.
 */
export function dateSezione({ da, a }, oggi) {
  const adesso = iso(oggi)
  const fine = a < adesso ? a : adesso
  const giorni = giorniFra(da, fine) + 1
  const prima = { da: sposta(da, -giorni), a: sposta(da, -1) }
  const dallAnno = sposta(fine, -GIORNI_ANNO)
  return { da, a, fine, finisceOggi: fine === adesso, giorni, prima, dallAnno, dal: [sposta(da, -GIORNI_STORICO), prima.da, dallAnno].sort()[0] }
}

/**
 * Km e corse per settimana. `km` è `null` se le corse ci sono ma nessuna ha la
 * distanza. `primoGiorno`: il lunedì, o `da` se il periodo comincia dopo.
 */
function settimaneDi(corse, soglie, da, a) {
  return settimaneCorsa(corse, soglie, da, a).map(s => {
    const sue = fra(corse, s.inizio, sposta(s.inizio, 6))
    return { ...s, primoGiorno: s.inizio < da ? da : s.inizio, corse: sue.length, km: sue.length > 0 && !sue.some(c => c.distanza_m > 0) ? null : s.km }
  })
}

/**
 * Le settimane di un altro periodo disegnate su quelle del periodo mostrato: il
 * suo primo giorno sta sul primo, il secondo sul secondo, e così via. Un giorno
 * in più (anno bisestile) finisce nell'ultimo.
 */
export function settimaneSullaLinea({ corse, da, a, soglie = null }, periodo) {
  const spostate = fra(corse, da, a).map(c => {
    const giorno = sposta(periodo.da, giorniFra(da, c.giorno))
    return { ...c, giorno: giorno > periodo.fine ? periodo.fine : giorno }
  })
  return settimaneDi(spostate, soglie, periodo.da, periodo.a)
}

/**
 * Il primo giorno di cui si sa qualcosa, se cade dopo `inizio`; se no `null`.
 * Prima non è «non ha corso»: è che l'orologio non era ancora collegato.
 */
export function primaCorsaDopo(corse, inizio) {
  const primo = corse.reduce((m, c) => (m === null || c.giorno < m ? c.giorno : m), null)
  return primo !== null && primo > inizio ? primo : null
}

/** La Forma come nella lista di squadra: con troppe corse senza FC non si mostra, e `motivo` lo dice. */
function formaDi(corse, soglie, da, fine) {
  // Solo da 12 settimane prima, come la lista: gli stessi dati, la stessa Forma e la stessa data da cui c'è.
  const serie = serieForma(fra(corse, sposta(da, -GIORNI_STORICO), fine), soglie, da, fine)
  return serie.punti && troppeSenzaFc(corse, fine) ? { ...serie, punti: null, motivo: 'troppeSenzaFc' } : serie
}

/**
 * Tutto quello che si mostra di un lato, dal giorno `da` a `fine` (`a` serve solo
 * a disegnare le settimane fino in fondo; `fine` non è mai dopo oggi). Le soglie si stimano alla fine del
 * periodo, non oggi; quelle scritte dal coach (`delCoach`) vincono.
 */
export function calcolaLato({ corse, da, a, fine, delCoach, assegnazioni }) {
  const delPeriodo = fra(corse, da, fine)
  const vuoto = delPeriodo.length === 0
  const stimate = stimaSoglie(corse, parseISO(fine), delCoach)
  const soglie = soglieValide(stimate, delCoach)
  const conFc = delPeriodo.some(c => c.fc_media > 0 || (c.parziali || []).some(p => p.fc > 0))
  const conDistanza = delPeriodo.some(c => c.distanza_m > 0)
  const numeri = numeriPeriodo(delPeriodo)
  return {
    delPeriodo,
    vuoto,
    stimate,
    soglie,
    // Nessuna corsa, o nessuna con la distanza: «—», non «0 km».
    numeri: { ...numeri, km: conDistanza ? numeri.km : null, ore: vuoto ? null : numeri.ore },
    // La FC c'è ma le soglie no: mancano le zone, non la fascia.
    zoneNonStimate: !(soglie.fcMax || soglie.fcSoglia) && conFc,
    forma: formaDi(corse, soglie, da, fine),
    settimane: settimaneDi(delPeriodo, soglie, da, a),
    intensita: intensita(delPeriodo, soglie),
    record: recordPeriodo(delPeriodo),
    nelPasso: nelPasso(delPeriodo),
    programmate: corseProgrammate(assegnazioni, fine),
  }
}
