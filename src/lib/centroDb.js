// «Centro»: lettura e scrittura di centri, classi, lezioni, prenotazioni e
// inviti (docs/superpowers/specs/2026-12-05-centro-design.md;
// migrazione supabase/schema/centro_2026-12-05.sql).
//
// Tiene in un posto solo ciò che l'app chiede al database per il centro, così
// le schermate non conoscono i nomi delle colonne. Regole:
//   · tabelle o funzioni assenti (migrazione non applicata: 42P01, PGRST205,
//     PGRST202) = «funzione non disponibile» nelle LETTURE, che tornano
//     `{ disponibile: false }`; le SCRITTURE invece lanciano sempre l'errore,
//     perché una prenotazione che non parte deve dirlo;
//   · i permessi veri li impone il database (RLS + funzioni): qui non si
//     «protegge» niente;
//   · i nomi degli atleti arrivano SOLO dalle RPC (`centro_atleti`,
//     `centro_prenotati`): l'atleta legge solo la propria riga di `athletes`.

import { supabase } from '../supabaseClient'
import { ordinaScadenze, oggiRoma, statoAbbonamento, tipoAtleta } from './centro'

const MEMBRI = 'centro_membri'
const CLASSI = 'centro_classi'
const LEZIONI = 'centro_lezioni'
const PRENOTAZIONI = 'centro_prenotazioni'
const CHIUSURE = 'centro_chiusure'

/** Tabella o funzione SQL che non c'è (migrazione non applicata). */
export const assente = (error) =>
  !!error && ['42P01', 'PGRST205', 'PGRST202'].includes(error.code)

/** Colonna che non c'è (migrazione dell'orario guidato non applicata). */
const colonnaAssente = (error) => !!error && error.code === '42703'

// Le letture (per tipo: 'classi', 'lezioni') che hanno già trovato la colonna
// assente in questa sessione: le volte dopo vanno dritte alla select vecchia.
// Senza, con il database vecchio OGNI lettura erano due richieste, la prima un
// 400 (anche la card del centro nella Home dell'atleta). Un database aggiornato
// a metà sessione si vede alla prossima apertura dell'app.
const senzaColonneNuove = new Set()

/** Solo per i test: dimentica le colonne trovate assenti. */
export const azzeraRipieghi = () => senzaColonneNuove.clear()

/**
 * Una lettura che usa colonne nuove: `fa(conNuove)` la costruisce; se il
 * database dice «colonna assente» (42703) si rifà senza, e chi legge riempie
 * i valori di ripiego. `tipo` la ricorda per la sessione.
 */
async function leggiConRipiego(tipo, fa) {
  if (senzaColonneNuove.has(tipo)) return { ...(await fa(false)), conNuove: false }
  const prima = await fa(true)
  if (!colonnaAssente(prima.error)) return { ...prima, conNuove: true }
  senzaColonneNuove.add(tipo)
  return { ...(await fa(false)), conNuove: false }
}

/** Il codice dell'invito come lo scrive il database: 8 caratteri maiuscoli. */
export const normalizzaInvito = (codice) => String(codice || '').replace(/\s+/g, '').toUpperCase()

async function rpc(nome, parametri) {
  const { data, error } = await supabase.rpc(nome, parametri)
  if (error) throw error
  return data
}

async function utenteId() {
  const { data } = await supabase.auth.getUser()
  return data?.user?.id ?? null
}

// ── Letture ─────────────────────────────────────────────────────────────────

/** I centri di chi è entrato, con il suo ruolo e (da atleta) la scadenza. */
export async function leggiMieiCentri() {
  const io = await utenteId()
  const { data, error } = await supabase.from(MEMBRI)
    .select('ruolo, scadenza, centri(id, nome)')
    .eq('utente_id', io)
  if (error) {
    if (assente(error)) return { disponibile: false, centri: [] }
    throw error
  }
  return {
    disponibile: true,
    centri: (data || []).filter(r => r.centri).map(r => ({
      id: r.centri.id, nome: r.centri.nome, ruolo: r.ruolo, scadenza: r.scadenza,
    })),
  }
}

/**
 * Chi è l'atleta (spec §3): i centri dove è atleta, con lo stato
 * dell'abbonamento, e se ha un coach personal (`coach_atleti`). `tipo` è
 * quello di `tipoAtleta`. Senza le tabelle del centro: `centri` vuoto.
 */
export async function leggiCentroAtleta() {
  const io = await utenteId()
  const [membri, coach] = await Promise.all([
    supabase.from(MEMBRI).select('scadenza, centri(id, nome)').eq('utente_id', io).eq('ruolo', 'atleta'),
    supabase.from('coach_atleti').select('coach_id').eq('athlete_id', io).limit(1),
  ])
  if (coach.error) throw coach.error
  if (membri.error && !assente(membri.error)) throw membri.error
  const oggi = oggiRoma()
  const centri = (membri.error ? [] : membri.data || []).filter(r => r.centri).map(r => ({
    id: r.centri.id, nome: r.centri.nome, scadenza: r.scadenza, stato: statoAbbonamento(r.scadenza, oggi),
  }))
  return { tipo: tipoAtleta({ haCoach: (coach.data || []).length > 0, centri: centri.length }), centri }
}

/**
 * Il workout VERO delle righe di lezione (`athlete_workouts.workout_lezione`).
 * Lettura a parte: `workout_lezione` non ha chiave esterna (una seconda fra
 * athlete_workouts e workouts rompe ogni `workouts(...)`, PGRST201), quindi
 * non si può incorporare nella select della riga.
 */
export async function workoutLezioni(ids) {
  const unici = [...new Set((ids || []).filter(Boolean))]
  if (unici.length === 0) return new Map()
  const { data, error } = await supabase.from('workouts')
    .select('id, title, date, sections, centro_id').in('id', unici)
  if (error) throw error
  return new Map((data || []).map(w => [w.id, w]))
}

/** Le classi (l'orario fisso) di un centro. */
export async function leggiClassi(centroId) {
  const { data, error, conNuove } = await leggiConRipiego('classi', (conNuove) => supabase.from(CLASSI)
    .select(conNuove ? 'id, nome, giorni, ora, durata_min, posti, attiva, singola' : 'id, nome, giorni, ora, durata_min, posti, attiva')
    .eq('centro_id', centroId)
    .order('ora'))
  if (error) {
    if (assente(error)) return { disponibile: false, classi: [] }
    throw error
  }
  return { disponibile: true, classi: (data || []).map(c => (conNuove ? c : { ...c, singola: false })) }
}

/**
 * Le lezioni fra due giorni ('yyyy-MM-dd', compresi), con i posti occupati
 * (di tutti), se chi legge è prenotato, e il workout se lo può vedere.
 */
export async function leggiLezioni(centroId, dal, al) {
  const { data, error, conNuove } = await leggiConRipiego('lezioni', (conNuove) => supabase.from(LEZIONI)
    .select(`id, centro_id, classe_id, data, ora, durata_min, posti, annullata, spostata,${conNuove ? ' chiusura_id,' : ''} workouts(id, title, categoria:sections->>category)`)
    .eq('centro_id', centroId)
    .gte('data', dal)
    .lte('data', al)
    .order('data')
    .order('ora'))
  if (error) {
    if (assente(error)) return { disponibile: false, lezioni: [] }
    throw error
  }
  const io = await utenteId()
  const [mie, occupati] = await Promise.all([
    supabase.from(PRENOTAZIONI).select('lezione_id').eq('atleta_id', io),
    supabase.rpc('centro_occupati', { p_centro: centroId, p_dal: dal, p_al: al }),
  ])
  if (mie.error) throw mie.error
  if (occupati.error) throw occupati.error
  const prenotate = new Set((mie.data || []).map(r => r.lezione_id))
  const conteggi = new Map((occupati.data || []).map(r => [r.lezione_id, r.prenotati]))
  return {
    disponibile: true,
    lezioni: (data || []).map(({ workouts: workout = null, ...l }) => ({
      ...l,
      chiusura_id: conNuove ? (l.chiusura_id ?? null) : null,
      prenotati: conteggi.get(l.id) ?? 0,
      prenotato: prenotate.has(l.id),
      workout,
    })),
  }
}

/**
 * L'avvio guidato dell'orario (12/12/2026): `fatto` dice se il titolare l'ha
 * già concluso. Lettura a parte su `centri`: senza la colonna (migrazione non
 * applicata) `disponibile: false`, e l'app non lo propone.
 */
export async function leggiAvvioGuidato(centroId) {
  const { data, error } = await supabase.from('centri')
    .select('avvio_guidato_fatto').eq('id', centroId).maybeSingle()
  if (error) {
    if (assente(error) || colonnaAssente(error)) return { disponibile: false, fatto: false }
    throw error
  }
  return { disponibile: true, fatto: !!data?.avvio_guidato_fatto }
}

/** Le chiusure del box da una data in poi ('yyyy-MM-dd'), per data. */
/**
 * Le lezioni per i pallini del mese piccolo (11/12/2026): solo giorno, ora,
 * annullata e se c'è il workout. Niente prenotazioni né posti occupati, che
 * `leggiLezioni` chiede per ogni settimana mostrata: qui si sfoglia in fretta.
 */
export async function leggiLezioniMese(centroId, dal, al) {
  const { data, error } = await supabase.from(LEZIONI)
    .select('id, data, ora, annullata, workout_id')
    .eq('centro_id', centroId)
    .gte('data', dal)
    .lte('data', al)
  if (error) {
    if (assente(error)) return { disponibile: false, lezioni: [] }
    throw error
  }
  return {
    disponibile: true,
    lezioni: (data || []).map(({ workout_id, ...l }) => ({ ...l, workout: workout_id ? { id: workout_id } : null })),
  }
}

export async function leggiChiusure(centroId, dal) {
  const { data, error } = await supabase.from(CHIUSURE)
    .select('id, data, classe_id, nota')
    .eq('centro_id', centroId)
    .gte('data', dal)
    .order('data')
  if (error) {
    if (assente(error) || colonnaAssente(error)) return { disponibile: false, chiusure: [] }
    throw error
  }
  return { disponibile: true, chiusure: data || [] }
}

/** Chi è prenotato a una lezione (solo per lo staff del centro). */
export async function leggiPrenotati(lezioneId) {
  return (await rpc('centro_prenotati', { p_lezione: lezioneId })) || []
}

/** Il workout di una lezione con le sue sezioni, per l'anteprima nel foglio; `null` se non si legge. */
export async function leggiWorkoutLezione(id) {
  const { data, error } = await supabase.from('workouts').select('id, title, sections').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

/**
 * Chi ha il workout di una lezione segnato fatto (11/12/2026): Set degli id.
 * Lo staff legge le righe delle lezioni (policy "athlete_workouts del centro").
 * `conRiga`: chi ha la riga (senza, la lezione non ha workout: niente da segnare).
 */
export async function leggiPresenze(lezioneId) {
  const { data, error } = await supabase.from('athlete_workouts')
    .select('athlete_id, status').eq('lezione_id', lezioneId)
  if (error) throw error
  const righe = data || []
  return { fatti: new Set(righe.filter(r => r.status === 'completed').map(r => r.athlete_id)), conRiga: new Set(righe.map(r => r.athlete_id)) }
}

/**
 * Segna (o toglie) la presenza: il workout della lezione risulta fatto.
 * Solo staff del box, lezione iniziata (centro_presenza_2026-12-11.sql).
 * Torna 'ok' o 'senza_workout'.
 */
export const segnaPresenza = (lezioneId, atletaId, presente) =>
  rpc('centro_presenza', { p_lezione: lezioneId, p_atleta: atletaId, p_presente: presente })

/** Gli atleti del centro con lo stato dell'abbonamento, nell'ordine di «Scadenze». */
export async function leggiAtletiCentro(centroId) {
  const { data, error } = await supabase.rpc('centro_atleti', { p_centro: centroId })
  if (error) {
    if (assente(error)) return { disponibile: false, atleti: [] }
    throw error
  }
  return { disponibile: true, atleti: ordinaScadenze(data || []) }
}

/**
 * Il profilo di un iscritto (11/12/2026): l'atleta (dalla RPC, che dà i nomi
 * solo allo staff) e le sue lezioni fra due giorni, con prenotazioni e righe.
 * Le policy di oggi bastano: lo staff legge le prenotazioni delle lezioni del
 * box e le righe `athlete_workouts` con `lezione_id` dei suoi atleti.
 * `atleta` null = non è (più) un iscritto del box.
 */
export async function leggiProfiloIscritto(centroId, atletaId, dal, al) {
  const [{ atleti }, { lezioni }] = await Promise.all([
    leggiAtletiCentro(centroId),
    leggiLezioni(centroId, dal, al),
  ])
  const atleta = atleti.find(a => a.utente_id === atletaId) || null
  if (!atleta || lezioni.length === 0) return { atleta, lezioni, prenotate: new Set(), righe: new Map(), workout: new Map() }
  const ids = lezioni.map(l => l.id)
  const [pren, aw] = await Promise.all([
    supabase.from(PRENOTAZIONI).select('lezione_id').eq('atleta_id', atletaId).in('lezione_id', ids),
    supabase.from('athlete_workouts').select('lezione_id, status, notes, workout_lezione').eq('athlete_id', atletaId).in('lezione_id', ids),
  ])
  if (pren.error) throw pren.error
  if (aw.error) throw aw.error
  const righe = new Map((aw.data || []).map(r => [r.lezione_id, r]))
  const workout = await workoutLezioni((aw.data || []).map(r => r.workout_lezione))
  return { atleta, lezioni, prenotate: new Set((pren.data || []).map(r => r.lezione_id)), righe, workout }
}

/** Un centro (per la sua pagina); `null` se non c'è o non è visibile. */
export async function leggiCentro(id) {
  const { data, error } = await supabase.from('centri')
    .select('id, nome, titolare_id').eq('id', id).maybeSingle()
  if (error) {
    if (assente(error)) return { disponibile: false, centro: null }
    throw error
  }
  return { disponibile: true, centro: data ?? null }
}

/** Tutti i centri (admin: la policy li mostra tutti; agli altri solo i loro). */
export async function leggiCentriAdmin() {
  const { data, error } = await supabase.from('centri')
    .select('id, nome, titolare_id').order('nome')
  if (error) {
    if (assente(error)) return { disponibile: false, centri: [] }
    throw error
  }
  return { disponibile: true, centri: data || [] }
}

/**
 * I workout fra cui scegliere per una lezione: i miei e quelli del centro,
 * i più recenti prima. Mai il segnaposto «Allenamento al …».
 */
export async function workoutDaScegliere(centroId, testo = '') {
  const io = await utenteId()
  let q = supabase.from('workouts')
    .select('id, title, date, sections, centro_id')
    .or(`creato_da.eq.${io},centro_id.eq.${centroId}`)
  const t = String(testo || '').trim().replace(/[%,()]/g, ' ')
  if (t) q = q.ilike('title', `%${t}%`)
  const { data, error } = await q.order('date', { ascending: false }).limit(60)
  if (error) throw error
  return (data || []).filter(w => !w.sections?.segnapostoCentro)
}

/**
 * Titolare e coach del centro, col nome e l'email (funzione `centro_coach`,
 * supabase/schema/centro_coach_2026-12-05.sql). Finché non è applicata:
 * `disponibile: false`, e la scheda Coach mostra solo «Aggiungi».
 */
export async function leggiCoachCentro(centroId) {
  const { data, error } = await supabase.rpc('centro_coach', { p_centro: centroId })
  if (error) {
    if (assente(error)) return { disponibile: false, coach: [] }
    throw error
  }
  return { disponibile: true, coach: data || [] }
}

/** Il nome del centro di un invito e se vale ancora; `null` se l'invito non esiste. */
export async function infoInvito(codice) {
  const righe = await rpc('info_invito_centro', { p_codice: normalizzaInvito(codice) })
  const r = Array.isArray(righe) ? righe[0] : righe
  return r ? { centro: r.centro, valido: r.valido } : null
}

/** Gli inviti non ancora usati del centro, i più recenti prima (piano 4). */
export async function leggiInviti(centroId) {
  const { data, error } = await supabase.from('centro_inviti')
    .select('codice, nome_atleta, scadenza, creato_il')
    .eq('centro_id', centroId).is('usato_da', null)
    .order('creato_il', { ascending: false })
  if (error) {
    if (assente(error)) return { disponibile: false, inviti: [] }
    throw error
  }
  return { disponibile: true, inviti: data || [] }
}

// ── Scritture (lanciano sempre l'errore) ────────────────────────────────────

/** Toglie un invito non ancora usato: il link non funziona più. */
export async function eliminaInvito(codice) {
  // `.select()`: senza, un delete che non tocca righe (invito già usato, o la
  // policy che dice no) torna senza errore e sembrava riuscito.
  const { data, error } = await supabase.from('centro_inviti').delete().eq('codice', codice).select('codice')
  if (error) throw error
  if (!data?.length) throw new Error('Invito non eliminato: nessuna riga')
}

/** Nuova classe (senza `id`) o modifica. Il database rigenera le lezioni. */
export async function salvaClasse({ id, centro_id, nome, giorni, ora, durata_min, posti, attiva = true }) {
  const riga = { centro_id, nome, giorni, ora, durata_min, posti, attiva }
  const q = id
    ? supabase.from(CLASSI).update(riga).eq('id', id)
    : supabase.from(CLASSI).insert(riga)
  const { data, error } = await q.select().single()
  if (error) throw error
  return data
}

/** Una classe non si cancella (le lezioni hanno una storia): si spegne. */
export async function disattivaClasse(id) {
  const { error } = await supabase.from(CLASSI).update({ attiva: false }).eq('id', id)
  if (error) throw error
}

/** Annullare/ripristinare una lezione o spostarne l'ora (stesso giorno). */
export async function aggiornaLezione(id, { annullata, ora } = {}) {
  const riga = {}
  if (annullata !== undefined) riga.annullata = annullata
  if (ora !== undefined) { riga.ora = ora; riga.spostata = true }
  const { error } = await supabase.from(LEZIONI).update(riga).eq('id', id)
  if (error) throw error
}

/** Le quattro assegnazioni della spec §6.2. `workoutId` null = togli. Torna quante lezioni sono cambiate. */
export const assegna = (lezioniIds, workoutId) =>
  rpc('centro_assegna', { p_lezioni: lezioniIds, p_workout: workoutId })

/** 'ok' | 'piena' | 'chiusa' | 'non_attivo' */
export const prenota = (lezioneId) => rpc('prenota', { p_lezione: lezioneId })

/** 'ok' | 'chiusa' */
export const cancellaPrenotazione = (lezioneId) => rpc('cancella_prenotazione', { p_lezione: lezioneId })

/** «Ha rinnovato»: la nuova scadenza ('yyyy-MM-dd'). Solo il titolare. */
export const rinnova = (centroId, atletaId, scadenza) =>
  rpc('centro_rinnova', { p_centro: centroId, p_atleta: atletaId, p_scadenza: scadenza })

/** Toglie qualcuno dal centro. Solo il titolare. */
export const togliMembro = (centroId, utenteId) =>
  rpc('centro_togli_membro', { p_centro: centroId, p_utente: utenteId })

/** Aggiunge un coach per email: `false` se l'account non esiste. Solo il titolare. */
export const aggiungiCoach = (centroId, email) =>
  rpc('centro_aggiungi_coach', { p_centro: centroId, p_email: String(email || '').trim().toLowerCase() })

/** Il codice del link d'invito per un atleta (monouso). */
export const creaInvito = (centroId, nome, scadenza) =>
  rpc('crea_invito_centro', { p_centro: centroId, p_nome: nome, p_scadenza: scadenza })

/** Chi ha fatto login entra nel centro: torna l'id del centro, o `null`. */
export const riscattaInvito = (codice) =>
  rpc('riscatta_invito_centro', { p_codice: normalizzaInvito(codice) })

/** Un admin crea un centro e ne nomina il titolare (account esistente). */
export const creaCentro = (nome, emailTitolare) =>
  rpc('centro_crea', { p_nome: nome, p_email_titolare: String(emailTitolare || '').trim().toLowerCase() })

// ── Orario guidato: lezioni singole e chiusure (12/12/2026) ─────────────────

/** Una lezione fuori orario fisso: torna l'id della lezione. */
export const creaLezioneSingola = ({ centroId, data, ora, nome, durata_min, posti }) =>
  rpc('centro_lezione_singola', {
    p_centro: centroId, p_data: data, p_ora: ora, p_nome: nome, p_durata: durata_min, p_posti: posti,
  })

/**
 * Chiude un giorno: `classeIds` null = tutto il box (una riga), se no una riga
 * per classe. Il database annulla le lezioni; qui si rileggono gli id di
 * quelle annullate, per avvisare chi era prenotato. `creato_da` lo mette il
 * database (default auth.uid()).
 */
export async function chiudiGiorno({ centroId, data, classeIds = null, nota = null }) {
  // null = tutto il box; altrimenti un elenco NON vuoto: un elenco vuoto non deve mai chiudere il box.
  if (classeIds !== null && (!Array.isArray(classeIds) || classeIds.length === 0)) {
    throw new Error('chiudiGiorno: classeIds deve essere null o un elenco non vuoto')
  }
  const righe = (classeIds || [null])
    .map(classe_id => ({ centro_id: centroId, data, classe_id, nota }))
  const { data: nuove, error } = await supabase.from(CHIUSURE).insert(righe).select('id')
  if (error) throw error
  const ids = (nuove || []).map(r => r.id)
  if (ids.length === 0) return []
  const { data: lezioni, error: e2 } = await supabase.from(LEZIONI).select('id').in('chiusura_id', ids)
  if (e2) throw e2
  return (lezioni || []).map(l => l.id)
}

/** Toglie una chiusura (le lezioni tornano da sole): lancia se non ne toglie nessuna. */
export async function riapriGiorno(chiusuraIds) {
  const { data, error } = await supabase.from(CHIUSURE).delete().in('id', chiusuraIds).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Chiusura non tolta: nessuna riga')
}

/** Il titolare ha concluso l'avvio guidato. */
export const segnaAvvioFatto = (centroId) => rpc('centro_avvio_fatto', { p_centro: centroId })

/** Avvisa chi era prenotato alle lezioni annullate. Non lancia mai: la push non deve far fallire l'annullamento. */
export async function avvisaAnnullate(centroId, lezioneIds) {
  try {
    const { error } = await supabase.functions.invoke('send-reminders', {
      body: { mode: 'lezioni_annullate', centro_id: centroId, lezione_ids: lezioneIds },
    })
    if (error) console.warn('avvisaAnnullate:', error.message || error)
  } catch (e) {
    console.warn('avvisaAnnullate:', e?.message || e)
  }
}
