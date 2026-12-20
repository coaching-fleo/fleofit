/**
 * Il motore del tutorial del coach: regole pure di apertura e di avanzamento.
 * Lo stato sta in `pushfit_tutorial_<uid>` (tutorialVisto.js). I passi veri
 * (tipo Passo) li dichiarano i capitoli come dati.
 */
import { leggiJson, scriviJson } from './offlineQueue'
import { CHIAVE_TUTORIAL } from './tutorialVisto'
import { iscrittoComeCentro } from './guidaScheletri'

export { iscrittoComeCentro }

/**
 * Un passo del tutorial, dichiarato come dato dai capitoli (capitolo1.js, capitolo2.js).
 * @typedef {Object} Passo
 * @property {string} id
 * @property {'fai'|'guarda'} tipo
 * @property {string|string[]|null} guida  il `data-guida` del tasto (due nomi: telefono e PC); null = fumetto al centro
 * @property {string} titolo
 * @property {string} testo
 * @property {Record<string, string>} [testoPer]  un testo per tasto, per `data-guida`: in un passo con
 *   più nomi in `guida` (il tasto del giorno, il foglio, il builder) il fumetto dice quello del tasto
 *   che la guida ha trovato, anche coperto; senza una voce per quel tasto, `testo`. Stesse regole di
 *   `testo`: al massimo 90 caratteri, e nomina il tasto che si vede.
 * @property {(evento: { tipo: string, rotta?: string }) => boolean} [finito]  per i «fai»: la cosa è successa?
 *   Eventi: `segnalaTutorial(tipo)` (src/lib/tutorialEventi.js) e `{ tipo: 'rotta', rotta }` a ogni cambio di pagina.
 * @property {string} [rotta]  entrando nel passo, se la pagina è un'altra, il regista ci va
 * @property {boolean} [libero]  per i «fai» dove il coach scrive da sé (la guida delle settimane, il
 *   builder): niente velo che blocca, il tasto ha solo l'anello. Il passo finisce come gli altri «fai».
 * @property {boolean} [velo]  `false`: nessun velo e fumetto in basso, per un passo che mostra una
 *   pagina da guardare (la fine del capitolo 1, sulla Home di Marco).
 * @property {Array<{ etichetta: string, azione: 'avanti'|'salta'|'piu_tardi'|'capitolo2'|'codice' }>} [bottoni]
 *   al posto di «Avanti»: il primo giallo, il secondo quieto (Tutorial.jsx dice cosa fa ogni azione)
 * @property {string} [ritorno]  l'id del passo a cui «Riportami lì» torna (es. il passo che apre il
 *   foglio di cui questo ha bisogno); senza, si torna a questo passo, sulla pagina dove il tasto c'era
 * @property {string} [saltaFinoA]  l'id del passo a cui «Salta questo passo» arriva, quando i passi in
 *   mezzo dipendono da questo; senza, si salta un passo solo
 */

const TAPPE = ['A', 'B', 'C', 'D', 'E']
const chiuso = s => s === 'fatto' || s === 'saltato'

/**
 * Quale capitolo si apre da solo qui? Solo per i coach, mai per gli admin né
 * per chi si è iscritto come centro (titolare, o la richiesta salvata): come la
 * vecchia guida delle settimane. Da Impostazioni si aprono comunque.
 */
export function capitoloDaAprire({ ruolo, iscrittoComeCentro: centro, stato, rotta }) {
  if (ruolo !== 'coach' || !stato || centro) return null
  const percorso = rotta || ''
  if (percorso === '/' && stato.capitolo1 === null) return 'capitolo1'
  if (percorso.startsWith('/modelli') && !chiuso(stato.capitolo2?.stato)) return 'capitolo2'
  return null
}

/** La card che invita al capitolo 2: coach (non centro), non finito né saltato, non chiusa. */
export function mostraCard(stato, ruolo, centro = false) {
  if (ruolo !== 'coach' || !stato || centro) return false
  return !chiuso(stato.capitolo2?.stato) && !stato.cardChiusa
}

/** Mette il capitolo nello stato dato, senza toccare l'altro. */
function con(stato, capitolo, valore) {
  if (capitolo === 'capitolo1') return { ...stato, capitolo1: valore }
  return { ...stato, capitolo2: { ...stato.capitolo2, ...valore } }
}

/** Ricorda la tappa raggiunta (solo il capitolo 2 ha le tappe). */
export function avanza(stato, capitolo, tappa) {
  if (capitolo === 'capitolo1') return stato
  return con(stato, capitolo, { tappa, stato: 'in_corso' })
}

export function salta(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? 'saltato' : { stato: 'saltato' })
}

export function segnaFatto(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? 'fatto' : { stato: 'fatto' })
}

/** Da capo: il capitolo 1 si riapre, il 2 riparte dalla tappa A. */
export function ricomincia(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? null : { tappa: 'A', stato: 'in_corso' })
}

/** Ricorda il workout salvato nel capitolo 1 (l'evento `salvato` del passo «salva»). */
export function ricordaWorkoutCapitolo1(stato, workoutId) {
  return workoutId ? { ...stato, workoutCapitolo1: String(workoutId) } : stato
}

async function leggiWorkoutDb(id) {
  const { supabase } = await import('../supabaseClient')
  const { data, error } = await supabase.from('workouts').select('id, creato_da, sections').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export const ATTESA_WORKOUT_MS = 3000

/**
 * Il workout del capitolo 1, se c'è ancora, è del coach ed è un Hyrox con dei
 * blocchi: la tappa B del capitolo 2 ne salva un blocco. null in ogni altro
 * caso (anche rete giù, o nessuna risposta entro `attesaMs`): la tappa ne
 * comincia uno nuovo, mai un altro workout vero.
 */
export async function workoutDelCapitolo1(uid, workoutId, leggi = leggiWorkoutDb, attesaMs = ATTESA_WORKOUT_MS) {
  if (!uid || !workoutId) return null
  let timer
  try {
    const tempo = new Promise((ok) => { timer = setTimeout(() => ok(null), attesaMs) })
    const w = await Promise.race([leggi(workoutId), tempo])
    const blocchi = w?.sections?.blocks
    if (!w || w.creato_da !== uid || w.sections?.category !== 'Hyrox' || !Array.isArray(blocchi) || !blocchi.length) return null
    return w.id
  } catch (e) {
    console.warn('Workout del capitolo 1 non letto:', e)
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** La tappa salvata del capitolo 2, o la prima. */
export function tappaDiPartenza(stato) {
  const t = stato?.capitolo2?.tappa
  return TAPPE.includes(t) ? t : 'A'
}

export function salvaStato(uid, stato) {
  if (!uid) return false
  return scriviJson(CHIAVE_TUTORIAL + uid, stato)
}

async function leggiCentriDb() {
  const { leggiMieiCentri } = await import('./centroDb')
  return leggiMieiCentri()
}

/**
 * Si è iscritto come centro? true / false, o null se i centri non si leggono
 * (rete giù): nel dubbio il tutorial non parte da solo e la card non c'è.
 * Chi è solo coach di un centro conta come coach.
 */
export async function sonoDiUnCentro(uid, leggi = leggiCentriDb) {
  const richiesta = uid ? leggiJson(`pushfit_richiesta_staff_${uid}`, null) : null
  if (iscrittoComeCentro({ richiesta, centri: [] })) return true
  try {
    const { centri } = await leggi()
    return iscrittoComeCentro({ richiesta, centri: centri || [] })
  } catch (e) {
    console.warn('Centri non letti per il tutorial:', e)
    return null
  }
}
