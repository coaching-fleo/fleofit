// Scheletri (16/12/2026): le settimane tipo del coach. Qui sta il FORMATO e la logica pura;
// la lettura e scrittura della tabella è in scheletriDb.js.
//   giorni = sette `{ sedute: [{ nome, sections, coachNotes }] }`, indice 0 = lunedì;
//   `sections` è quello di workouts.sections (CLAUDE.md §5), salvato SENZA id.

import { ripulisci, conIdNuovi as conIdNuoviModelli, testoCorsa, testoGym, testoHyrox } from './modelliBlocco'
import { leggiJson, scriviJson } from './offlineQueue'

// Dal 18/12/2026 le settimane stanno in Modelli, scheda «Settimane»: `/scheletri`
// rimanda qui, e gli «indietro» di modifica, guida e riproposta tornano qui.
export const ROTTA_SETTIMANE = '/modelli?tipo=settimana'

export const MAX_NOME_SCHELETRO = 60
export const MAX_SEDUTE_GIORNO = 3
export const MAX_SEDUTE_SETTIMANA = 15

/** Le categorie del builder (Evento escluso). Un test fallisce se ne arriva una nuova. */
export const CATEGORIE_SCHELETRO = ['Hyrox', 'Running', 'Gym', 'Custom']

/** Come si chiamano nelle schermate: le stesse parole del builder. */
export const ETICHETTE_CATEGORIA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym', Custom: 'Custom' }

export const giorniVuoti = () => Array.from({ length: 7 }, () => ({ sedute: [] }))

/** Una seduta nuova: sections minime della categoria, come il builder quando parte da zero. */
export function sedutaVuota(categoria) {
  const sections = { intensity: '5', category: categoria }
  if (categoria === 'Hyrox') sections.blocks = []
  if (categoria === 'Running') sections.steps = []
  if (categoria === 'Gym') sections.gym = []
  return { nome: '', sections, coachNotes: '' }
}

const tutte = (giorni) => (giorni || []).flatMap(g => g?.sedute || [])

/** Il problema del solo nome, o null: per rinominare senza toccare i giorni. */
export function erroreNomeScheletro(nome) {
  const n = String(nome ?? '').trim()
  if (!n) return 'Dai un nome alla settimana.'
  if (n.length > MAX_NOME_SCHELETRO) return `Il nome può avere al massimo ${MAX_NOME_SCHELETRO} caratteri.`
  return null
}

export function erroreScheletro({ nome, giorni }) {
  const erroreNome = erroreNomeScheletro(nome)
  if (erroreNome) return erroreNome
  if ((giorni || []).some(g => (g?.sedute || []).length > MAX_SEDUTE_GIORNO)) return `Al massimo ${MAX_SEDUTE_GIORNO} sedute in un giorno.`
  const tot = tutte(giorni).length
  if (tot > MAX_SEDUTE_SETTIMANA) return `Al massimo ${MAX_SEDUTE_SETTIMANA} sedute in una settimana.`
  if (tot === 0) return 'Aggiungi almeno una seduta.'
  return null
}

/** Le discipline presenti, nell'ordine di CATEGORIE_SCHELETRO, senza doppioni. */
export const disciplineDi = (giorni) => {
  const presenti = new Set(tutte(giorni).map(s => s?.sections?.category))
  return CATEGORIE_SCHELETRO.filter(c => presenti.has(c))
}

export function riassunto(giorni) {
  const sedute = tutte(giorni).length
  const gg = (giorni || []).filter(g => (g?.sedute || []).length > 0).length
  return `${gg} ${gg === 1 ? 'giorno' : 'giorni'} · ${sedute} ${sedute === 1 ? 'seduta' : 'sedute'}`
}

export const senzaId = (sections) => ripulisci(sections, ['id'])
export const conIdNuovi = (sections) => conIdNuoviModelli(sections)

/** Le sedute come voci di una bozza: `data` = «g<giorno 0-6>-<n>». */
export const vociDaGiorni = (giorni) =>
  (giorni || []).flatMap((g, i) => (g?.sedute || []).map((s, n) => ({
    data: `g${i}-${n}`, nome: s.nome, sections: s.sections, coachNotes: s.coachNotes ?? '',
  })))

const GIORNO_VOCE = /^g([0-6])-\d+$/

/** Il giorno (0 = lunedì) di una voce dello scheletro, o `null` se `data` non è «g<giorno>-<n>». */
export const giornoDiVoce = (data) => {
  const m = GIORNO_VOCE.exec(data || '')
  return m ? Number(m[1]) : null
}

export const GIORNI_SCHELETRO = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']

/** Il contrario di vociDaGiorni. */
export function giorniDaVoci(voci) {
  const giorni = giorniVuoti()
  for (const v of voci || []) {
    const g = giornoDiVoce(v.data)
    if (g == null) continue
    giorni[g].sedute.push({ nome: v.nome, sections: v.sections, coachNotes: v.coachNotes ?? '' })
  }
  return giorni
}

// Lo scheletro in modifica: una bozza sul dispositivo `{ id, nome, creata, voci }` (più quello
// che la guida ci aggiunge), finché il coach non lo salva. Il builder ne ritocca una voce
// (`/create?bozza_scheletro=<id|nuovo>&voce=<i>`) e riscrive tutto il resto com'era.
const chiaveInModifica = (id) => `pushfit_scheletro_in_modifica_${id || 'nuovo'}`

export const DEPOSITO_SCHELETRO = {
  leggi: (id) => leggiJson(chiaveInModifica(id), null),
  salva: (id, bozza) => scriviJson(chiaveInModifica(id), bozza),
  cancella: (id) => {
    try { globalThis.localStorage?.removeItem(chiaveInModifica(id)) } catch { /* niente da fare */ }
  },
}

// --- La settimana in modifica (Task 7) ---------------------------------------

const categoriaSeduta = (s) => s?.category || (s?.steps ? 'Running' : 'Hyrox')

/**
 * Una seduta senza contenuto: aggiunta con `sedutaVuota` e mai scritta nel
 * builder. Hyrox, Corsa e Gym senza blocchi, fasi o gruppi; Custom senza testo.
 * Non si salva: la settimana la mostra «Da completare».
 */
export function sedutaDaCompletare(seduta) {
  const s = seduta?.sections || {}
  const cat = categoriaSeduta(s)
  if (cat === 'Custom') return !String(seduta?.coachNotes ?? '').trim()
  if (cat === 'Running') return !(s.steps || []).length
  if (cat === 'Gym') return !(s.gym || []).length
  return !(s.blocks || []).length
}

/**
 * La riga di sostanza di una seduta: la parte centrale, senza riscaldamento e
 * defaticamento (se c'è altro). Corsa e Gym con i testi dei Modelli, Hyrox col
 * tipo del blocco, Custom con la prima riga del testo. Vuota = ''.
 */
export function sostanzaSeduta(seduta) {
  const s = seduta?.sections || {}
  const cat = categoriaSeduta(s)
  const centrali = (pezzi, fuori) => {
    const dentro = pezzi.filter(fuori)
    return dentro.length ? dentro : pezzi
  }
  if (cat === 'Custom') return String(seduta?.coachNotes ?? '').trim().split('\n')[0].trim()
  if (cat === 'Running') {
    return centrali(s.steps || [], p => p?.type !== 'warmup' && p?.type !== 'cooldown').map(testoCorsa).join(' + ')
  }
  if (cat === 'Gym') return centrali(s.gym || [], g => g?.fase === 'principale').map(testoGym).join(' + ')
  return centrali(s.blocks || [], b => b?.type !== 'WarmUp').map(b => testoHyrox(b, false)).join(' + ')
}

/**
 * L'impronta di ciò che si salverebbe (nome e giorni, senza ciò che il builder
 * aggiunge da sé): la settimana in
 * modifica la tiene in `bozza.originale` all'apertura, e la confronta per sapere
 * se ci sono modifiche non salvate.
 */
export const improntaScheletro = (nome, voci) =>
  JSON.stringify(ordinato({ nome: String(nome ?? '').trim(), giorni: ripulisci(giorniDaVoci(voci), CHIAVI_DEL_BUILDER) }))

// Quello che il builder aggiunge salvando una seduta anche senza cambiarla: gli
// `id` e la durata stimata. L'ordine delle chiavi non conta (`ordinato`).
const CHIAVI_DEL_BUILDER = ['id', 'durataStimata']

/** Una copia con le chiavi di ogni oggetto in ordine alfabetico, per confrontare due JSON. */
const ordinato = (v) => {
  if (Array.isArray(v)) return v.map(ordinato)
  if (!v || typeof v !== 'object') return v
  return Object.fromEntries(Object.keys(v).sort().map(k => [k, ordinato(v[k])]))
}

/** Nel giorno `giorno` c'è posto per un'altra seduta (3 al giorno, 15 a settimana). */
export function puoiAggiungere(voci, giorno) {
  const tutte = voci || []
  if (tutte.length >= MAX_SEDUTE_SETTIMANA) return false
  return tutte.filter(v => giornoDiVoce(v.data) === giorno).length < MAX_SEDUTE_GIORNO
}

/**
 * La bozza con una seduta in più nel giorno `giorno`, IN CODA alle voci:
 * nessuna voce cambia indice, così un builder aperto su un'altra resta giusto.
 * Torna anche l'indice della nuova, da aprire nel builder.
 */
export function conSedutaAggiunta(bozza, giorno, seduta) {
  const voci = bozza?.voci || []
  const n = voci.filter(v => giornoDiVoce(v.data) === giorno).length
  const voce = { data: `g${giorno}-${n}`, nome: seduta.nome, sections: seduta.sections, coachNotes: seduta.coachNotes ?? '' }
  return { bozza: { ...bozza, voci: [...voci, voce] }, indice: voci.length }
}

/**
 * La bozza senza la voce `indice`: le voci si rifanno da capo (giorno per
 * giorno, rinumerate) e `creata` cambia, così un builder aperto su questa bozza
 * vede che non è più quella e non scrive sulla voce sbagliata.
 */
/**
 * La bozza con le sedute di un'altra settimana salvata (18/12/2026, «Da una
 * settimana salvata» in «Aggiungi seduta»): le voci di prima lasciano il posto
 * a quelle, giorno per giorno, e `creata` cambia come in `senzaSeduta`. Nella
 * guida i giorni scelti diventano quelli che hanno una seduta. Nome, discipline
 * e il resto della bozza restano.
 */
export function conSettimanaCopiata(bozza, giorni, creata = new Date().toISOString()) {
  const voci = vociDaGiorni(giorni)
  const nuova = { ...bozza, creata, voci }
  if (Array.isArray(bozza?.giorniScelti)) {
    nuova.giorniScelti = [...new Set(voci.map(v => giornoDiVoce(v.data)))].sort((x, y) => x - y)
  }
  return nuova
}

export function senzaSeduta(bozza, indice, creata = new Date().toISOString()) {
  const restano = (bozza?.voci || []).filter((_, i) => i !== indice)
  return { ...bozza, creata, voci: vociDaGiorni(giorniDaVoci(restano)) }
}
