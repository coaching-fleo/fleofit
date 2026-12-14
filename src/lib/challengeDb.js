// «PUSHFIT CHALLENGE»: lettura e scrittura di classifica, tentativi e scelte
// (supabase/schema/challenge_2026-12-14.sql).
//
// Regole, come `teamDb.js`:
//   · tabelle o funzioni assenti (migrazione non applicata) = «funzione non
//     disponibile», mai un errore né un alert: le letture tornano
//     `{ disponibile: false }`. La rete giù invece LANCIA (non è «assente»):
//     chi legge mostra un errore con «Riprova», non toglie la sezione;
//   · i tempi dell'app si scrivono SOLO con le RPC (`challenge_salva` è
//     idempotente: un tentativo = un risultato); qui si scrivono in modo
//     diretto solo le azioni degli admin, che la RLS permette solo a loro;
//   · allo STOP senza rete il tempo NON si perde: resta in
//     `pushfit_challenge_attesa` e riparte con `riprovaInAttesa`. In coda va
//     SOLO un errore di rete (nessuna risposta del server); un errore del
//     database (con un codice: challenge_spenta, parziali non validi…) non si
//     accoda e non si riprova, si restituisce a chi chiama.

import { supabase } from '../supabaseClient'
import { assente } from './teamDb'
import { leggiJson, scriviJson } from './offlineQueue'

const CHIAVE_ATTESA = 'pushfit_challenge_attesa'
const RISULTATI = 'challenge_risultati'
const PERSONE = 'challenge_persone'

/** Nessuna risposta del server: fetch fallita o eccezione. Un errore del database ha sempre un `code`. */
const eDiRete = (error) => !!error && !error.code

const messaggio = (error) => error?.message || error?.code || 'errore'

/** Chiama una RPC senza mai lanciare: `{ data, error }`, con l'eccezione di rete ridotta a errore senza codice. */
async function chiama(nome, args) {
  try {
    return await supabase.rpc(nome, args)
  } catch (e) {
    return { data: null, error: { message: e?.message || 'rete assente' } }
  }
}

// ── Letture ─────────────────────────────────────────────────────────────────

/** La classifica pubblica di un sesso ('uomo' | 'donna'), righe come la RPC. */
export async function leggiClassifica(sesso) {
  const { data, error } = await chiama('challenge_classifica', { p_sesso: sesso })
  if (error) {
    // Solo la funzione assente vuol dire «non c'è»: la rete giù è un errore,
    // e la pagina offre «Riprova» invece di sparire.
    if (assente(error)) return { disponibile: false, righe: [] }
    throw error
  }
  return { disponibile: true, righe: data || [] }
}

/** La scelta di chi chiama: nome o iniziali, fuori classifica, ospite ufficiale. */
export async function leggiMiaScelta() {
  const { data: u } = await supabase.auth.getUser()
  const id = u?.user?.id
  const { data, error } = await supabase.from(PERSONE)
    .select('mostra, fuori_classifica, ospite')
    .eq('utente_id', id)
  if (error) {
    if (assente(error)) return { disponibile: false }
    throw error
  }
  const r = (data || [])[0]
  return {
    disponibile: true,
    mostra: r?.mostra || 'nome',
    fuori: !!r?.fuori_classifica,
    ospite: !!r?.ospite,
  }
}

export async function salvaMiaScelta({ mostra, fuori }) {
  const { error } = await chiama('challenge_mia_scelta', { p_mostra: mostra, p_fuori: !!fuori })
  if (error) throw error
}

// ── Il tentativo ────────────────────────────────────────────────────────────

/** Crea il workout della challenge e lo assegna a chi chiama. */
export async function iniziaChallenge(sesso) {
  const { data, error } = await chiama('challenge_inizia', { p_sesso: sesso })
  if (error) {
    if (error.message === 'challenge_spenta') return { errore: 'challenge_spenta' }
    if (error.message === 'senza_profilo_atleta') return { errore: 'senza_profilo_atleta' }
    return { errore: messaggio(error) }
  }
  const r = Array.isArray(data) ? data[0] : data
  return { workoutId: r.workout_id, athleteWorkoutId: r.athlete_workout_id }
}

/** La notifica agli admin per un tempo sospetto: non blocca e non fa rumore. */
function avvisaSospetto(risultatoId) {
  try {
    Promise.resolve(supabase.functions.invoke('send-reminders', {
      body: { mode: 'challenge_sospetto', risultato_id: risultatoId },
    })).catch(e => console.warn('Notifica del tempo sospetto non partita:', e))
  } catch (e) {
    console.warn('Notifica del tempo sospetto non partita:', e)
  }
}

async function inviaRisultato({ athleteWorkoutId, tempoMs, parziali }) {
  const { data, error } = await chiama('challenge_salva', {
    p_athlete_workout: athleteWorkoutId,
    p_tempo_ms: tempoMs,
    p_parziali: parziali ?? [],
  })
  if (error) return { error }
  const r = Array.isArray(data) ? data[0] : data
  const esito = { risultatoId: r.risultato_id, sospetto: !!r.sospetto, nuovo: !!r.nuovo }
  if (esito.sospetto && esito.nuovo) avvisaSospetto(esito.risultatoId)
  return { esito }
}

/** La coda dei tempi da mandare: una voce per tentativo, mai due. */
function mettiInCoda(voce) {
  const attesa = leggiJson(CHIAVE_ATTESA, [])
  const lista = Array.isArray(attesa) ? attesa : []
  const i = lista.findIndex(v => v.athleteWorkoutId === voce.athleteWorkoutId)
  if (i >= 0) lista[i] = voce
  else lista.push(voce)
  scriviJson(CHIAVE_ATTESA, lista)
}

function togliDallaCoda(athleteWorkoutId) {
  const attesa = leggiJson(CHIAVE_ATTESA, [])
  if (!Array.isArray(attesa)) return
  scriviJson(CHIAVE_ATTESA, attesa.filter(v => v.athleteWorkoutId !== athleteWorkoutId))
}

/**
 * Salva il tempo del timer. Il tempo va in coda PRIMA della chiamata: se l'app
 * viene chiusa o sospesa mentre la RPC è in volo, alla prossima apertura
 * `riprovaInAttesa` lo rimanda (la RPC è idempotente sul tentativo). Esce
 * dalla coda quando il server risponde, con il risultato o con un errore del
 * database; con la rete giù resta, e torna `{ inAttesa: true }`.
 */
export async function salvaRisultato({ athleteWorkoutId, tempoMs, parziali }) {
  const voce = { athleteWorkoutId, tempoMs, parziali: parziali ?? [] }
  mettiInCoda(voce)
  const { esito, error } = await inviaRisultato(voce)
  if (esito) { togliDallaCoda(athleteWorkoutId); return esito }
  if (!eDiRete(error)) { togliDallaCoda(athleteWorkoutId); return { errore: messaggio(error) } }
  return { inAttesa: true }
}

let riprovando = null

/** Rimanda i tempi in attesa. Torna quanti ne ha salvati. */
export function riprovaInAttesa() {
  if (riprovando) return riprovando
  riprovando = (async () => {
    const attesa = leggiJson(CHIAVE_ATTESA, [])
    if (!Array.isArray(attesa) || attesa.length === 0) return 0
    // Le voci chiuse da questo giro: salvate, o scartate per un errore del database.
    const chiuse = new Set()
    let salvati = 0
    for (const voce of attesa) {
      const { esito, error } = await inviaRisultato(voce)
      if (esito) { salvati++; chiuse.add(voce.athleteWorkoutId) }
      // Solo la rete giù si riprova: un errore del database ripeterebbe all'infinito.
      else if (!eDiRete(error)) chiuse.add(voce.athleteWorkoutId)
    }
    // Si riparte dalla coda di ADESSO, non da quella letta all'inizio: una voce
    // arrivata intanto (altro STOP) resta, e una tolta intanto (salvaRisultato
    // andato a buon fine mentre qui la rete falliva) non torna.
    const adesso = leggiJson(CHIAVE_ATTESA, [])
    scriviJson(CHIAVE_ATTESA, (Array.isArray(adesso) ? adesso : []).filter(v => !chiuse.has(v.athleteWorkoutId)))
    return salvati
  })().finally(() => { riprovando = null })
  return riprovando
}

// ── Admin ───────────────────────────────────────────────────────────────────

/** `{ id: 'Nome Cognome' }` per gli id dati (quelli vuoti o doppi si ignorano). */
async function nomiAtleti(idGrezzi) {
  const ids = [...new Set(idGrezzi.filter(Boolean))]
  const nomi = {}
  if (ids.length) {
    const { data: atleti } = await supabase.from('athletes').select('id, name, surname').in('id', ids)
    for (const a of atleti || []) nomi[a.id] = [a.name, a.surname].filter(Boolean).join(' ').trim()
  }
  return nomi
}

/** I tempi sospetti, i più recenti prima, col nome da `athletes` (nessuna relazione diretta: utente_id punta ad auth.users). */
export async function leggiSospetti() {
  const { data, error } = await supabase.from(RISULTATI)
    .select('id, utente_id, nome_libero, sesso, tempo_ms, parziali, tempo_orologio_ms, fonte_orologio, fonte, nascosto, creato_il')
    .eq('sospetto', true)
    .order('creato_il', { ascending: false })
  if (error) {
    if (assente(error)) return []
    throw error
  }
  const righe = data || []
  const nomi = await nomiAtleti(righe.map(r => r.utente_id))
  return righe.map(r => ({ ...r, nome: r.utente_id ? (nomi[r.utente_id] || '—') : r.nome_libero }))
}

export async function nascondi(id, nascosto) {
  const { error } = await supabase.from(RISULTATI).update({ nascosto: !!nascosto }).eq('id', id)
  if (error) throw error
}

export async function segnaOspite(utenteId, ospite) {
  const { error } = await supabase.from(PERSONE)
    .upsert({ utente_id: utenteId, ospite: !!ospite }, { onConflict: 'utente_id' })
  if (error) throw error
}

/** Un tempo scritto a mano da un admin per un ospite senza account. */
export async function aggiungiManuale({ nome, sesso, tempoMs, parziali = [] }) {
  const { data: ch, error: e1 } = await supabase.from('challenge').select('id').eq('attiva', true).limit(1)
  if (e1) throw e1
  const challengeId = (ch || [])[0]?.id
  if (!challengeId) throw new Error('challenge_non_attiva')
  const { error } = await supabase.from(RISULTATI).insert({
    challenge_id: challengeId,
    nome_libero: nome,
    sesso,
    tempo_ms: tempoMs,
    parziali,
    fonte: 'manuale',
    ospite_manuale: true,
  })
  if (error) throw error
}

export async function togliManuale(id) {
  const { error } = await supabase.from(RISULTATI).delete().eq('id', id).eq('fonte', 'manuale')
  if (error) throw error
}

/**
 * Gli ospiti ufficiali e chi può essere segnato: `{ ospiti, candidati }`, ognuno
 * `[{ utenteId, nome }]`. I candidati sono chi ha già un tempo e non è ospite.
 * Tabelle assenti = vuoto.
 */
export async function leggiOspiti() {
  const [p, r] = await Promise.all([
    supabase.from(PERSONE).select('utente_id').eq('ospite', true),
    supabase.from(RISULTATI).select('utente_id').not('utente_id', 'is', null),
  ])
  for (const { error } of [p, r]) {
    if (error) {
      if (assente(error)) return { ospiti: [], candidati: [] }
      throw error
    }
  }
  const idOspiti = [...new Set((p.data || []).map(x => x.utente_id))]
  const idFatto = [...new Set((r.data || []).map(x => x.utente_id))]
  const nomi = await nomiAtleti([...idOspiti, ...idFatto])
  const voce = (id) => ({ utenteId: id, nome: nomi[id] || '—' })
  return {
    ospiti: idOspiti.map(voce),
    candidati: idFatto.filter(id => !idOspiti.includes(id)).map(voce),
  }
}

/** Le righe scritte a mano da un admin, le più recenti prima. */
export async function leggiManuali() {
  const { data, error } = await supabase.from(RISULTATI)
    .select('id, nome_libero, sesso, tempo_ms')
    .eq('fonte', 'manuale')
    .order('creato_il', { ascending: false })
  if (error) {
    if (assente(error)) return []
    throw error
  }
  return data || []
}
