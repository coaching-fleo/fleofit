// Le medaglie dell'atleta (07/12/2026, spec docs/superpowers/specs/2026-12-07-medaglie-design.md).
//
// ⚠️ Si CALCOLANO, non si salvano: lo schema è congelato e così una medaglia
// non può «sbagliare» — si ricalcola a ogni apertura dai dati che l'app legge
// già. Il nome è «medaglie» e non «badge»: `badge.js` è il numero sull'icona.

import { format, startOfWeek, addDays } from 'date-fns'
import { rpeDichiarato, testoNota } from './rpe'
import { kmAllenamento } from './kmScarpe'
import { durataStimataReale } from './statistiche'
import { haRisultato } from './risultatoGara'
import { categoriaDi } from './categorie'
import { liberoDellAtleta } from './calendarioTeam'

/** Le 15 medaglie, nell'ordine in cui si mostrano. `livelli: null` = si contano e basta. */
export const MEDAGLIE = [
  { id: 'settimanaPiena', titolo: 'Settimana piena', descrizione: 'Tutti gli allenamenti della settimana fatti.', icona: 'CalendarCheck', livelli: null, unita: 'settimane' },
  { id: 'serie', titolo: 'Serie', descrizione: "Settimane piene una dopo l'altra.", icona: 'Flame', livelli: [2, 4, 8, 12], unita: 'settimane' },
  { id: 'allenamenti', titolo: 'Allenamenti', descrizione: 'Allenamenti completati.', icona: 'Dumbbell', livelli: [10, 50, 100, 250], unita: 'allenamenti' },
  { id: 'km', titolo: 'Km di corsa', descrizione: 'Chilometri corsi in tutto.', icona: 'Route', livelli: [50, 100, 500], unita: 'km' },
  { id: 'ibrido', titolo: 'Ibrido', descrizione: 'Hyrox, Corsa e Gym nello stesso mese.', icona: 'Shuffle', livelli: null, unita: 'mesi' },
  { id: 'sincero', titolo: 'Sincero', descrizione: 'Fatica e nota lasciate al coach.', icona: 'MessageSquareText', livelli: [20, 50, 100], unita: 'feedback' },
  { id: 'checkin', titolo: 'Check-in', descrizione: '«Come stai oggi» giorni di fila.', icona: 'HeartPulse', livelli: [7, 30], unita: 'giorni' },
  { id: 'gare', titolo: 'Gare', descrizione: 'Gare fatte, col risultato.', icona: 'Flag', livelli: [1, 3, 5], unita: 'gare' },
  { id: 'hyrox', titolo: 'Hyrox', descrizione: 'Workout Hyrox completati.', icona: 'Zap', livelli: [10, 25, 50], unita: 'workout' },
  { id: 'runner', titolo: 'Runner', descrizione: 'Corse completate.', icona: 'Footprints', livelli: [10, 25, 50], unita: 'corse' },
  { id: 'gym', titolo: 'Gym', descrizione: 'Sedute in palestra completate.', icona: 'BicepsFlexed', livelli: [10, 25, 50], unita: 'sedute' },
  { id: 'ore', titolo: 'Ore', descrizione: 'Ore di allenamento, dalla durata delle schede.', icona: 'Hourglass', livelli: [10, 50, 100], unita: 'ore' },
  { id: 'doppietta', titolo: 'Doppietta', descrizione: 'Due allenamenti nello stesso giorno.', icona: 'CopyPlus', livelli: null, unita: 'volte' },
  { id: 'dareTutto', titolo: 'Dare tutto', descrizione: 'Allenamenti chiusi con fatica 9 o 10.', icona: 'CircleCheckBig', livelli: [10, 25, 50], unita: 'allenamenti' },
  { id: 'lungo', titolo: 'Lungo', descrizione: 'La corsa singola più lunga.', icona: 'Mountain', livelli: [15, 21, 30], unita: 'km' },
]

const SINGOLARE = { settimane: 'settimana', allenamenti: 'allenamento', giorni: 'giorno', mesi: 'mese', gare: 'gara', corse: 'corsa', sedute: 'seduta', ore: 'ora', volte: 'volta' }

/** «Ancora 3 allenamenti», «Ancora 1 settimana»; «Da conquistare» se non c'è un numero. */
export function testoAncora(medaglia) {
  const n = medaglia?.mancano
  if (n == null) return 'Da conquistare'
  const unita = medaglia.unita ?? MEDAGLIE.find(m => m.id === medaglia.id)?.unita ?? ''
  return `Ancora ${n} ${n === 1 ? (SINGOLARE[unita] ?? unita) : unita}`.trim()
}

// `categoriaDi` capisce anche i workout senza `category` (legacy e vecchie corse a soli `steps`).
// Un workout eliminato (`workouts: null`) non ha categoria: non conta per Hyrox/Runner/Gym.
const categoria = (r) => (r.workouts?.sections ? categoriaDi(r.workouts.sections) : null)
const eEvento = (r) => categoria(r) === 'Event' || !!r.workouts?.sections?.isEvent
const lunedi = (giorno) => format(startOfWeek(new Date(`${giorno}T12:00:00`), { weekStartsOn: 1 }), 'yyyy-MM-dd')

/** La sequenza di giorni consecutivi più lunga. */
function serieGiorni(giorni) {
  const ordinati = [...new Set(giorni)].sort()
  let migliore = 0, corrente = 0, prima = null
  for (const g of ordinati) {
    const atteso = prima && format(addDays(new Date(`${prima}T12:00:00`), 1), 'yyyy-MM-dd')
    corrente = g === atteso ? corrente + 1 : 1
    migliore = Math.max(migliore, corrente)
    prima = g
  }
  return migliore
}

/** Settimane finite: quante piene, e la serie più lunga (le vuote si saltano). */
function settimane(righe, oggi) {
  const questa = format(startOfWeek(oggi, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const perSettimana = new Map()
  for (const r of righe) {
    // Contano solo gli allenamenti ASSEGNATI: non le gare, non le lezioni del centro, non i
    // liberi scritti dall'atleta (una settimana di pausa con un libero non è «piena»).
    if (eEvento(r) || r.lezione_id != null || liberoDellAtleta(r) || !r.completed_date) continue
    const s = lunedi(r.completed_date)
    if (s >= questa) continue
    const v = perSettimana.get(s) ?? { tutte: true, ultima: r.completed_date }
    if (r.status !== 'completed') v.tutte = false
    if (r.completed_date > v.ultima) v.ultima = r.completed_date
    perSettimana.set(s, v)
  }
  const ordine = [...perSettimana.keys()].sort()
  let piene = 0, serie = 0, migliore = 0
  const datePiene = []
  for (const s of ordine) {
    if (perSettimana.get(s).tutte) { piene++; serie++; datePiene.push(perSettimana.get(s).ultima) } else serie = 0
    migliore = Math.max(migliore, serie)
  }
  return { piene, migliore, datePiene }
}

/** Livello raggiunto, prossimo e quanto manca. */
function conLivelli(def, valore, presaIl = null) {
  if (!def.livelli) {
    return { id: def.id, valore, livello: valore > 0 ? valore : null, prossimo: null, mancano: null, presaIl: valore > 0 ? presaIl : null }
  }
  const raggiunti = def.livelli.filter(l => l <= valore)
  const livello = raggiunti.length ? raggiunti[raggiunti.length - 1] : null
  const prossimo = def.livelli.find(l => l > valore) ?? null
  return { id: def.id, valore, livello, prossimo, mancano: prossimo == null ? null : Math.ceil(prossimo - valore), presaIl: livello == null ? null : presaIl }
}

/** Il giorno in cui un contatore ha superato `soglia`, scorrendo le righe in ordine. */
const giornoSoglia = (righeOrdinate, soglia, peso = () => 1) => {
  if (soglia == null) return null
  let tot = 0
  for (const r of righeOrdinate) {
    tot += peso(r)
    if (tot >= soglia) return r.completed_date
  }
  return null
}

/**
 * Lo stato delle 15 medaglie.
 * @param workouts righe di athlete_workouts: { status, completed_date, notes, lezione_id, workouts: { sections }, attivita? }
 * @param giorniComeStai i giorni ('yyyy-MM-dd') con una risposta a «Come stai oggi»
 * @param oggi iniettabile per i test
 */
export function calcolaMedaglie({ workouts = [], giorniComeStai = [], oggi = new Date() } = {}) {
  const righe = (workouts || []).filter(r => r && r.completed_date)
  const oggiStr = format(oggi, 'yyyy-MM-dd')
  const fatti = righe.filter(r => r.status === 'completed' && !eEvento(r))
    .sort((a, b) => a.completed_date.localeCompare(b.completed_date))
  const km = (r) => kmAllenamento(r.workouts?.sections, r.attivita)?.km ?? 0
  const def = Object.fromEntries(MEDAGLIE.map(m => [m.id, m]))
  const per = (cat) => fatti.filter(r => categoria(r) === cat)
  const dopo = (lista, id) => (valore) => giornoSoglia(lista, conLivelli(def[id], valore).livello)

  const sett = settimane(righe, oggi)

  const mesi = new Map()
  for (const r of fatti) {
    const m = r.completed_date.slice(0, 7)
    if (!mesi.has(m)) mesi.set(m, new Set())
    mesi.get(m).add(categoria(r))
  }
  const mesiIbridi = [...mesi.entries()].filter(([, c]) => c.has('Hyrox') && c.has('Running') && c.has('Gym'))

  const perGiorno = new Map()
  for (const r of fatti) perGiorno.set(r.completed_date, (perGiorno.get(r.completed_date) ?? 0) + 1)
  const giorniDoppi = [...perGiorno.entries()].filter(([, n]) => n >= 2).map(([g]) => g).sort()

  const sinceri = fatti.filter(r => rpeDichiarato(r.notes) != null && testoNota(r.notes))
  const tutto = fatti.filter(r => (rpeDichiarato(r.notes) ?? 0) >= 9)
  const gare = righe.filter(r => eEvento(r) && r.completed_date < oggiStr && haRisultato(r.notes))
    .sort((a, b) => a.completed_date.localeCompare(b.completed_date))
  const minuti = (r) => durataStimataReale(r.workouts?.sections) ?? 0
  // Per difetto: un livello si prende solo quando è raggiunto davvero (49,6 km non è 50).
  const kmTot = Math.floor(fatti.reduce((t, r) => t + km(r), 0))
  const ore = Math.floor(fatti.reduce((t, r) => t + minuti(r), 0) / 60)
  const lungo = fatti.reduce((best, r) => (km(r) > (best?.km ?? 0) ? { km: km(r), giorno: r.completed_date } : best), null)

  const valori = {
    settimanaPiena: [sett.piene, sett.datePiene.at(-1) ?? null],
    serie: [sett.migliore, null],
    allenamenti: [fatti.length, dopo(fatti, 'allenamenti')(fatti.length)],
    km: [kmTot, giornoSoglia(fatti, conLivelli(def.km, kmTot).livello, km)],
    ibrido: [mesiIbridi.length, null],
    sincero: [sinceri.length, dopo(sinceri, 'sincero')(sinceri.length)],
    checkin: [serieGiorni(giorniComeStai || []), null],
    gare: [gare.length, dopo(gare, 'gare')(gare.length)],
    hyrox: [per('Hyrox').length, dopo(per('Hyrox'), 'hyrox')(per('Hyrox').length)],
    runner: [per('Running').length, dopo(per('Running'), 'runner')(per('Running').length)],
    gym: [per('Gym').length, dopo(per('Gym'), 'gym')(per('Gym').length)],
    ore: [ore, giornoSoglia(fatti, conLivelli(def.ore, ore).livello != null ? conLivelli(def.ore, ore).livello * 60 : null, minuti)],
    doppietta: [giorniDoppi.length, giorniDoppi.at(-1) ?? null],
    dareTutto: [tutto.length, dopo(tutto, 'dareTutto')(tutto.length)],
    lungo: [lungo ? Math.floor(lungo.km) : 0, lungo?.giorno ?? null],
  }
  return MEDAGLIE.map(m => conLivelli(m, ...valori[m.id]))
}

/** Dove il dispositivo ricorda le medaglie già festeggiate da quell'utente. */
export const chiaveViste = (uid) => `pushfit_medaglie_viste_${uid}`

/** `{ id: livello }` delle sole medaglie prese: è ciò che si salva come «già visto». */
export const fotografia = (medaglie = []) =>
  Object.fromEntries(medaglie.filter(m => m.livello != null).map(m => [m.id, m.livello]))

/**
 * Le medaglie da festeggiare: livello più alto di quello già visto.
 * `viste === null` = prima volta su questo dispositivo → niente (chi ha già
 * l'app non deve vedersi piovere addosso tutte le medaglie).
 */
export function nuoveMedaglie(medaglie = [], viste = null) {
  if (viste == null) return []
  return medaglie.filter(m => m.livello != null && m.livello > (viste[m.id] ?? 0))
}
