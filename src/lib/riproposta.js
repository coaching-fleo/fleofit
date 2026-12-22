import { addDays, addWeeks, differenceInCalendarDays, format, isSameMonth, parseISO, startOfWeek, isValid } from 'date-fns'
import { it } from 'date-fns/locale'
import { leggiJson, scriviJson } from './offlineQueue'
import { conIdNuovi, senzaId, sedutaVuota, MAX_SEDUTE_GIORNO, ETICHETTE_CATEGORIA } from './scheletri'
import { categoriaDi } from './categorie'
import { etichettaGiorno } from './dateAssegnazione'

// Scheletri: il mese della riproposta. Uno scheletro (7 giorni) diventa una lista di voci con
// la data vera, per 1-12 settimane; il coach la corregge e poi «Assegna». Qui solo logica pura.

export const SETTIMANE_MAX = 12
export const SETTIMANE_PROPOSTE = 4

const FMT = 'yyyy-MM-dd'
const lunediDi = (d) => startOfWeek(d, { weekStartsOn: 1 })

/** Le voci del mese: una per seduta per settimana, con la data locale e id nuovi. */
export function meseDaScheletro(scheletro, lunedi, settimane) {
  const inizio = parseISO(lunedi)
  const voci = []
  for (let s = 0; s < settimane; s++) {
    ;(scheletro?.giorni || []).forEach((g, giorno) => {
      ;(g?.sedute || []).forEach((seduta, n) => {
        voci.push({
          data: format(addDays(inizio, s * 7 + giorno), FMT),
          settimana: s,
          giorno,
          seduta: n,
          nome: seduta.nome,
          // Gli id dello scheletro (se ne ha) non si tengono: ogni voce ha i suoi.
          sections: conIdNuovi(senzaId(seduta.sections)),
          coachNotes: seduta.coachNotes ?? '',
        })
      })
    })
  }
  return voci
}

export const chiaveVoce = (v) => `${v.data}|${v.seduta}`

/** Il lunedì della settimana in corso: prima di lì non si assegna. */
export const primoLunediPossibile = (oggi) => format(lunediDi(oggi), FMT)

export function lunediValido(lunedi, oggi) {
  const d = parseISO(lunedi || '')
  if (!isValid(d) || d.getDay() !== 1) return false
  const primo = lunediDi(oggi)
  return d >= primo && d < addWeeks(primo, SETTIMANE_MAX)
}

// `creata` è sempre il momento vero (mai un «oggi» fisso della pagina): è da lì che un
// builder aperto su una bozza vecchia capisce che è stata rifatta (BOZZA_CAMBIATA).
export function nuovaBozza({ scheletro, perChi, lunedi, settimane }) {
  return {
    scheletroId: scheletro.id,
    nomeScheletro: scheletro.nome,
    perChi,
    lunedi,
    settimane,
    creata: new Date().toISOString(),
    voci: meseDaScheletro(scheletro, lunedi, settimane),
    fatte: [],
  }
}

/** La prima settimana è già finita: la bozza è vecchia. Un lunedì rovinato o assente = scaduta. */
export function bozzaScaduta(bozza, oggi) {
  const lunedi = parseISO(typeof bozza?.lunedi === 'string' ? bozza.lunedi : '')
  if (!isValid(lunedi)) return true
  return format(addDays(lunedi, 6), FMT) < format(oggi, FMT)
}

/**
 * La bozza con una seduta in più il giorno `data`, IN CODA alle voci: nessuna voce cambia
 * indice, così un builder aperto su un'altra resta giusto. `seduta` è il numero dopo il più
 * alto di quel giorno (mai una chiave già usata, anche dopo un «Togli»). Oltre 3 sedute al
 * giorno, o fuori dalle settimane della bozza, torna la bozza com'era.
 */
export function aggiungiVoce(bozza, data, categoria, seduta = sedutaVuota(categoria)) {
  const voci = bozza?.voci || []
  const giorni = differenceInCalendarDays(parseISO(data || ''), parseISO(bozza?.lunedi || ''))
  if (!Number.isInteger(giorni) || giorni < 0 || giorni >= 7 * (bozza?.settimane || 0)) return bozza
  const delGiorno = voci.filter(v => v.data === data)
  if (delGiorno.length >= MAX_SEDUTE_GIORNO) return bozza
  const voce = {
    data,
    settimana: Math.floor(giorni / 7),
    giorno: giorni % 7,
    seduta: delGiorno.reduce((m, v) => Math.max(m, v.seduta + 1), 0),
    nome: seduta.nome ?? '',
    sections: seduta.sections,
    coachNotes: seduta.coachNotes ?? '',
  }
  return { ...bozza, voci: [...voci, voce] }
}

/**
 * La bozza senza la voce di chiave `chiave` (`chiaveVoce`). Gli indici delle voci dopo
 * cambiano, quindi cambia anche `creata`: un builder aperto su questa bozza se ne accorge e
 * non scrive sulla voce sbagliata. Le altre voci tengono la loro `seduta`: le coppie già
 * assegnate (`fatte`) restano riconoscibili.
 */
export function togliVoce(bozza, chiave) {
  const voci = bozza?.voci || []
  const restano = voci.filter(v => chiaveVoce(v) !== chiave)
  if (restano.length === voci.length) return bozza
  return { ...bozza, creata: new Date().toISOString(), voci: restano }
}

/**
 * La bozza con la voce `chiave` spostata al giorno `data` (18/12/2026: trascinata
 * sul desktop, «Sposta» dal menu sul telefono). Va in coda alle sedute di quel
 * giorno. Resta com'è (stessa bozza) se il giorno è fuori dal mese, è pieno, è lo
 * stesso, o se la voce è già stata assegnata a qualcuno (`fatte`): spostarla la
 * farebbe assegnare una seconda volta. `creata` cambia, come in `togliVoce`.
 */
export function spostaVoce(bozza, chiave, data) {
  const voci = bozza?.voci || []
  const voce = voci.find(v => chiaveVoce(v) === chiave)
  if (!voce || voce.data === data) return bozza
  if ((bozza.fatte || []).some(k => k.endsWith(`|${chiave}`))) return bozza
  const giorni = differenceInCalendarDays(parseISO(data || ''), parseISO(bozza?.lunedi || ''))
  if (!Number.isInteger(giorni) || giorni < 0 || giorni >= 7 * (bozza?.settimane || 0)) return bozza
  const delGiorno = voci.filter(v => v.data === data)
  if (delGiorno.length >= MAX_SEDUTE_GIORNO) return bozza
  const spostata = {
    ...voce, data, settimana: Math.floor(giorni / 7), giorno: giorni % 7,
    seduta: delGiorno.reduce((m, v) => Math.max(m, v.seduta + 1), 0),
  }
  return { ...bozza, creata: new Date().toISOString(), voci: voci.map(v => (v === voce ? spostata : v)) }
}

/** Una voce già assegnata a qualcuno (dopo un «Assegna» andato a metà) non si sposta. */
export const voceFatta = (bozza, voce) => (bozza?.fatte || []).some(k => k.endsWith(`|${chiaveVoce(voce)}`))

const chiave = (scheletroId) => `pushfit_bozza_scheletro_${scheletroId}`

export const DEPOSITO_RIPROPOSTA = {
  leggi: (scheletroId) => leggiJson(chiave(scheletroId), null),
  salva: (scheletroId, bozza) => scriviJson(chiave(scheletroId), bozza),
  cancella: (scheletroId) => {
    try { globalThis.localStorage?.removeItem(chiave(scheletroId)) } catch { /* niente da fare */ }
  },
}

const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// «A», «A e B», «A, B e C», «A, B e altri 6»: i nomi di un giorno in una frase.
function chiElenco(nomi) {
  if (nomi.length === 1) return nomi[0]
  if (nomi.length <= 3) return `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`
  return `${nomi[0]}, ${nomi[1]} e altri ${nomi.length - 2}`
}

/**
 * Un avviso per ogni GIORNO del mese in cui qualcuno di chi riceve (`nomi`, id → nome,
 * nel suo ordine) ha già un workout: «Lun 21 dic: Andrea Conti, Alessio Galli e altri 6
 * hanno già un workout, si aggiunge.». Una riga per persona per giorno, con un gruppo di
 * dieci, erano decine di righe.
 */
export function avvisiOccupati(voci, assegnazioni, nomi) {
  return avvisiOccupatiDettagli(voci, assegnazioni, nomi).map(a => a.testo)
}

/**
 * Come `avvisiOccupati`, con il giorno e le righe di chi è già occupato (18/12/2026):
 * l'avviso si tocca e mostra QUALI workout ci sono già (il committente).
 * `{ data, testo, righe: [assegnazione + nome] }`, una per giorno, in ordine di data.
 */
export function avvisiOccupatiDettagli(voci, assegnazioni, nomi, { giorni } = {}) {
  // `giorni`: tutti i giorni del mese, anche quelli senza sedute (lì non «si aggiunge»
  // niente, ma il coach vede che c'è già qualcosa: utile per spostarci una seduta).
  const conSedute = new Set((voci || []).map(v => v.data))
  const date = [...new Set([...conSedute, ...(giorni || [])])].sort()
  const mappa = nomi || new Map()
  const avvisi = []
  for (const data of date) {
    const righe = (assegnazioni || [])
      .filter(a => a.completed_date === data && mappa.get(a.athlete_id))
      .map(a => ({ ...a, nome: mappa.get(a.athlete_id) }))
    const chi = [...mappa].filter(([id, nome]) => nome && righe.some(r => r.athlete_id === id)).map(([, nome]) => nome)
    if (chi.length === 0) continue
    const verbo = chi.length === 1 ? 'ha' : 'hanno'
    const coda = conSedute.has(data) ? ', si aggiunge.' : '.'
    avvisi.push({ data, righe, testo: `${maiuscola(etichettaGiorno(data))}: ${chiElenco(chi)} ${verbo} già un workout${coda}` })
  }
  return avvisi
}

/** Quanti giorni di avvisi si vedono prima di «Mostra tutti». */
export const MAX_AVVISI = 5

/** Le righe degli avvisi da mostrare e quante restano nascoste (0 = nessun «Mostra tutti»). */
export function avvisiVisibili(avvisi, tutti) {
  const righe = avvisi || []
  if (tutti || righe.length <= MAX_AVVISI) return { righe, nascoste: 0 }
  return { righe: righe.slice(0, MAX_AVVISI), nascoste: righe.length - MAX_AVVISI }
}

/** Il conto sotto «Assegna»: un workout per seduta per persona («24 workout a 4 persone»). */
export function contoAssegna(voci, persone) {
  const n = (persone || []).length
  if (n === 0) return 'Nessuno a cui assegnare'
  const w = `${(voci || []).length * n} workout`
  if (n === 1) return `${w} a ${persone[0].nome}`
  return `${w} a ${n} persone`
}

/** «Per chi» è più persone insieme: un gruppo del coach o un team (non una persona). */
export const eInsieme = (perChi) => perChi?.tipo === 'gruppo' || perChi?.tipo === 'team'

/**
 * Il segno di una copia. `gruppo` = ha delle sorelle (un gruppo O un team): è quello
 * che apre «A chi vale la modifica?». `team` solo per i team, per chiamarli col loro nome.
 */
export const segno = ({ invio, data, seduta, gruppo, team = false }) =>
  ({ invio, giorno: data, seduta, gruppo, ...(team ? { team: true } : null) })

/** «21 – 27 dic», «28 dic – 3 gen»: la settimana che comincia a `lunedi` (yyyy-MM-dd). */
export function intervalloSettimana(lunedi) {
  const l = parseISO(lunedi)
  if (!isValid(l)) return ''
  const d = addDays(l, 6)
  return isSameMonth(l, d)
    ? `${format(l, 'd')} – ${format(d, 'd MMM', { locale: it })}`
    : `${format(l, 'd MMM', { locale: it })} – ${format(d, 'd MMM', { locale: it })}`
}

/** Il nome di una seduta del mese: il suo, o quello della categoria. */
export const titoloVoce = (voce) =>
  (voce?.nome || '').trim() || ETICHETTE_CATEGORIA[categoriaDi(voce?.sections)] || 'Seduta'
