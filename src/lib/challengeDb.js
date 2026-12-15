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
//     `pushfit_challenge_attesa` (src/lib/codaChallenge.js) e riparte con
//     `riprovaInAttesa(uid)`, che chiamano l'avvio dell'app e il ritorno della
//     rete (useRiprovaChallenge.js), la pagina /challenge, la scheda del
//     workout e «Fai la challenge». In coda va SOLO un errore di rete (nessuna
//     risposta del server); un errore del database (con un codice:
//     challenge_spenta, parziali non validi…) non si accoda e non si riprova,
//     si restituisce a chi chiama.

import { supabase } from '../supabaseClient'
import { assente } from './teamDb'
import { leggiCoda, scriviCoda, mettiInCoda, togliDallaCoda, vociDi, chiaveDi } from './codaChallenge'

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

/**
 * I parziali del primo in classifica di un sesso (challenge_parziali_primo,
 * supabase/schema/challenge_primo_2026-12-15.sql), per il fucsia del
 * cronometro. Non lancia mai: funzione assente, rete giù o classifica vuota
 * danno `null`, e il cronometro semplicemente non colora niente.
 */
export async function leggiParzialiPrimo(sesso) {
  const { data, error } = await chiama('challenge_parziali_primo', { p_sesso: sesso })
  if (error) return null
  const riga = Array.isArray(data) ? data[0] : data
  const parziali = Array.isArray(riga?.parziali) ? riga.parziali.map(Number) : null
  return parziali && parziali.some(x => x > 0) ? parziali : null
}

/**
 * Tempo e parziali di un mio tentativo (la RLS fa leggere a ognuno le sue righe),
 * per lo sticker della storia. Non lancia mai: assente, rete giù o nessuna riga = `null`.
 */
export async function leggiMioTentativo(athleteWorkoutId) {
  if (!athleteWorkoutId) return null
  try {
    const { data, error } = await supabase.from(RISULTATI)
      .select('tempo_ms, parziali').eq('athlete_workout_id', athleteWorkoutId).maybeSingle()
    if (error || !data) return null
    return { tempoMs: Number(data.tempo_ms), parziali: Array.isArray(data.parziali) ? data.parziali.map(Number) : [] }
  } catch {
    return null
  }
}

/**
 * I parziali del MIO tentativo migliore di quel sesso (il verde e il giallo:
 * `coloriParziali`). `primaDi`: un mio tentativo (athlete_workout_id), per
 * contare solo quelli fatti PRIMA di lui (lo sticker di una prova vecchia non si
 * confronta con un record venuto dopo). Il filtro `utente_id` serve: a un admin
 * la RLS fa leggere le righe di tutti. Tempi nascosti dallo staff esclusi.
 * Non lancia mai: assente, rete giù, nessun tentativo o record senza parziali = `null`.
 */
export async function leggiMioRecord({ sesso, utenteId, primaDi = null }) {
  if (!sesso || !utenteId) return null
  try {
    const { data, error } = await supabase.from(RISULTATI)
      .select('tempo_ms, parziali, athlete_workout_id, creato_il')
      .eq('utente_id', utenteId).eq('sesso', sesso).eq('nascosto', false)
    if (error || !Array.isArray(data)) return null
    const questo = primaDi ? data.find(r => r.athlete_workout_id === primaDi) : null
    if (primaDi && !questo) return null
    const prima = data.filter(r => !questo || (r.athlete_workout_id !== primaDi && r.creato_il < questo.creato_il))
    const migliore = prima.filter(r => Number(r.tempo_ms) > 0).sort((a, b) => a.tempo_ms - b.tempo_ms)[0]
    const parziali = Array.isArray(migliore?.parziali) ? migliore.parziali.map(Number) : null
    return parziali && parziali.some(x => x > 0) ? parziali : null
  } catch {
    return null
  }
}

/** La scelta di chi chiama: nome o iniziali, fuori classifica, ospite ufficiale. */
export async function leggiMiaScelta() {
  const { data: u } = await supabase.auth.getUser()
  const id = u?.user?.id
  const leggi = (campi) => supabase.from(PERSONE).select(campi).eq('utente_id', id)
  let { data, error } = await leggi('mostra, fuori_classifica, ospite, conduce')
  // Migrazione della prova condotta non ancora applicata: senza la colonna `conduce`
  // (e i tasti della prova condotta restano nascosti: `conduceDisponibile`).
  let conduceDisponibile = true
  if (error?.code === '42703') {
    conduceDisponibile = false
    ;({ data, error } = await leggi('mostra, fuori_classifica, ospite'))
  }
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
    conduce: !!r?.conduce,
    conduceDisponibile,
  }
}

// L'anteprima di «Come compari» (15/12/2026): nome e cognome del proprio
// profilo e il nome scelto dallo staff, se c'è. Non è un dato che serve per
// forza: un errore (rete, colonna assente) dà null e il foglio si arrangia.
export async function leggiMioNome() {
  try {
    const { data: u } = await supabase.auth.getUser()
    const id = u?.user?.id
    if (!id) return null
    const [profilo, persona] = await Promise.all([
      supabase.from('athletes').select('name, surname').eq('id', id),
      supabase.from(PERSONE).select('nome_classifica').eq('utente_id', id),
    ])
    if (profilo.error) return null
    const a = (profilo.data || [])[0]
    if (!a) return null
    const scelto = persona.error ? null : ((persona.data || [])[0]?.nome_classifica || '').trim()
    return { nome: (a.name || '').trim(), cognome: (a.surname || '').trim(), nomeClassifica: scelto || null }
  } catch {
    return null
  }
}

export async function salvaMiaScelta({ mostra, fuori }) {
  const { error } = await chiama('challenge_mia_scelta', { p_mostra: mostra, p_fuori: !!fuori })
  if (error) throw error
}

// ── Il tentativo ────────────────────────────────────────────────────────────

/**
 * Crea il workout della challenge e lo assegna a chi chiama (o restituisce il
 * tentativo di oggi ancora da fare: challenge_inizia lo riusa). Prima rimanda
 * i tempi in coda di `uid`: un tentativo col tempo ancora sul telefono, per il
 * server, è da fare, e verrebbe riproposto.
 */
export async function iniziaChallenge(sesso, uid) {
  if (uid) await riprovaInAttesa(uid).catch(() => 0)
  const { data, error } = await chiama('challenge_inizia', { p_sesso: sesso })
  if (error) {
    if (error.message === 'challenge_spenta') return { errore: 'challenge_spenta' }
    if (error.message === 'senza_profilo_atleta') return { errore: 'senza_profilo_atleta' }
    return { errore: messaggio(error) }
  }
  const r = Array.isArray(data) ? data[0] : data
  return { workoutId: r.workout_id, athleteWorkoutId: r.athlete_workout_id }
}

/**
 * Fa partire la prova condotta per un ospite (nome nuovo o atleta): crea il
 * workout, senza assegnazione per chi conduce. Errori leggibili come
 * `iniziaChallenge`; funzione assente (migrazione non applicata) =
 * `non_disponibile`.
 */
export async function iniziaPer({ sesso, utenteId = null, nome = null, ospite }) {
  const { data, error } = await chiama('challenge_inizia_per', {
    p_sesso: sesso, p_utente: utenteId, p_nome: nome, p_ospite: !!ospite,
  })
  if (error) {
    if (assente(error) || error.code === '42883') return { errore: 'non_disponibile' }
    const m = error.message
    if (m === 'challenge_spenta') return { errore: 'challenge_spenta' }
    if (m === 'senza_profilo_atleta') return { errore: 'senza_profilo_atleta' }
    if (m === 'non autorizzato') return { errore: 'non_autorizzato' }
    if (m === 'nome non valido') return { errore: 'nome_non_valido' }
    return { errore: messaggio(error) }
  }
  const r = Array.isArray(data) ? data[0] : data
  return { workoutId: r.workout_id }
}

/**
 * La notifica agli admin per un tempo sospetto: non blocca e non fa rumore.
 * Si chiede a OGNI salvataggio sospetto, anche non `nuovo`: la risposta del
 * primo può essersi persa. La manda una volta sola il server (avvisato_il).
 */
function avvisaSospetto(risultatoId) {
  try {
    Promise.resolve(supabase.functions.invoke('send-reminders', {
      body: { mode: 'challenge_sospetto', risultato_id: risultatoId },
    })).catch(e => console.warn('Notifica del tempo sospetto non partita:', e))
  } catch (e) {
    console.warn('Notifica del tempo sospetto non partita:', e)
  }
}

async function inviaRisultato({ athleteWorkoutId, workoutId, tempoMs, parziali }) {
  // Una prova condotta non ha assegnazione: si salva per il workout.
  const condotta = !athleteWorkoutId && !!workoutId
  const { data, error } = condotta
    ? await chiama('challenge_salva_per', { p_workout: workoutId, p_tempo_ms: tempoMs, p_parziali: parziali ?? [] })
    : await chiama('challenge_salva', { p_athlete_workout: athleteWorkoutId, p_tempo_ms: tempoMs, p_parziali: parziali ?? [] })
  if (error) return { error }
  const r = Array.isArray(data) ? data[0] : data
  const esito = { risultatoId: r.risultato_id, sospetto: !!r.sospetto, nuovo: !!r.nuovo, chiave: r.chiave ?? null }
  if (esito.sospetto) avvisaSospetto(esito.risultatoId)
  return { esito }
}

/**
 * Salva il tempo del timer. Il tempo va in coda PRIMA della chiamata: se l'app
 * viene chiusa o sospesa mentre la RPC è in volo, alla prossima apertura
 * `riprovaInAttesa` lo rimanda (la RPC è idempotente sul tentativo). Esce
 * dalla coda quando il server risponde, con il risultato o con un errore del
 * database; con la rete giù resta, e torna `{ inAttesa: true }`.
 */
export async function salvaRisultato({ uid, athleteWorkoutId = null, workoutId = null, tempoMs, parziali }) {
  const chiave = athleteWorkoutId ?? `w:${workoutId}`
  const voce = { chiave, uid, athleteWorkoutId, workoutId, tempoMs, parziali: parziali ?? [] }
  mettiInCoda(voce)
  const { esito, error } = await inviaRisultato(voce)
  if (esito) { togliDallaCoda(chiave); return esito }
  if (!eDiRete(error)) { togliDallaCoda(chiave); return { errore: messaggio(error) } }
  return { inAttesa: true }
}

let riprovando = null

/** Rimanda i tempi in attesa di `uid` (gli altri restano). Torna quanti ne ha salvati. */
export function riprovaInAttesa(uid) {
  if (!uid) return Promise.resolve(0)
  if (riprovando) return riprovando
  riprovando = (async () => {
    const attesa = vociDi(uid)
    if (attesa.length === 0) return 0
    // Le voci chiuse da questo giro: salvate, o scartate per un errore del database.
    const chiuse = new Set()
    let salvati = 0
    for (const voce of attesa) {
      const { esito, error } = await inviaRisultato(voce)
      if (esito) { salvati++; chiuse.add(chiaveDi(voce)) }
      // Solo la rete giù si riprova: un errore del database ripeterebbe all'infinito.
      else if (!eDiRete(error)) chiuse.add(chiaveDi(voce))
    }
    // Si riparte dalla coda di ADESSO, non da quella letta all'inizio: una voce
    // arrivata intanto (altro STOP) resta, e una tolta intanto (salvaRisultato
    // andato a buon fine mentre qui la rete falliva) non torna.
    scriviCoda(leggiCoda().filter(v => !chiuse.has(chiaveDi(v))))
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

/**
 * L'id del risultato che una riga della classifica mostra (solo admin: la RLS
 * fa leggere tutti i risultati solo a loro). La classifica non dà gli id: una
 * riga manuale ha la chiave `m:<id>`, una persona `md5(utente_id)`. Si cerca il
 * suo miglior tempo non nascosto in quel sesso, con lo stesso ordine di
 * challenge_classifica (tempo, poi il primo salvato). `null` = non trovato.
 */
export async function idRisultatoDellaRiga(riga, sesso) {
  if (!riga?.chiave) return null
  if (riga.chiave.startsWith('m:')) return riga.chiave.slice(2)
  const { data, error } = await supabase.from(RISULTATI)
    .select('id, utente_id, tempo_ms, creato_il')
    .eq('sesso', sesso).eq('nascosto', false).eq('tempo_ms', riga.tempo_ms)
  if (error) throw error
  const { md5 } = await import('./md5')
  const suoi = (data || [])
    .filter(r => r.utente_id && (md5(r.utente_id) === riga.chiave || r.utente_id === riga.chiave))
    .sort((a, b) => String(a.creato_il).localeCompare(String(b.creato_il)) || String(a.id).localeCompare(String(b.id)))
  return suoi[0]?.id ?? null
}

/** I tempi nascosti, i più recenti prima, col nome (per «Rimetti» nella pagina staff). */
export async function leggiNascosti() {
  const { data, error } = await supabase.from(RISULTATI)
    .select('id, utente_id, nome_libero, sesso, tempo_ms, fonte, nascosto, creato_il')
    .eq('nascosto', true)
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

/** Abilita o toglie chi può condurre le prove (solo admin: la RLS). */
export async function segnaConduce(utenteId, conduce) {
  const { error } = await supabase.from(PERSONE)
    .upsert({ utente_id: utenteId, conduce: !!conduce }, { onConflict: 'utente_id' })
  if (error) throw error
}

/**
 * Chi è abilitato a condurre: `{ disponibile, conduttori: [{ utenteId, nome }] }`.
 * Colonna o tabella assente = `disponibile: false` (migrazione non applicata:
 * la schermata nasconde i tasti nuovi).
 */
export async function leggiConduttori() {
  const { data, error } = await supabase.from(PERSONE).select('utente_id').eq('conduce', true)
  if (error) {
    if (assente(error) || error.code === '42703') return { disponibile: false, conduttori: [] }
    throw error
  }
  const ids = [...new Set((data || []).map(x => x.utente_id))]
  const nomi = await nomiAtleti(ids)
  return { disponibile: true, conduttori: ids.map(id => ({ utenteId: id, nome: nomi[id] || '—' })) }
}

/** Un admin lega un tempo senza account a un profilo (challenge_collega). */
export async function collegaRisultato(risultatoId, utenteId) {
  const { error } = await chiama('challenge_collega', { p_risultato: risultatoId, p_utente: utenteId })
  if (error) return { errore: messaggio(error) }
  return { ok: true }
}

/**
 * Gli id dei tempi che l'admin può eliminare (i suoi, quelli che ha condotto un
 * admin, quelli a mano): `{ disponibile, ids: Set }`. Funzione assente =
 * `disponibile: false` (challenge_elimina_2026-12-14.sql non applicata: il tasto
 * non compare).
 */
export async function leggiEliminabili() {
  const { data, error } = await chiama('challenge_eliminabili', {})
  if (error) {
    if (assente(error) || error.code === '42883' || error.code === 'PGRST202') return { disponibile: false, ids: new Set() }
    throw error
  }
  return { disponibile: true, ids: new Set((data || []).map((r) => r.risultato_id)) }
}

/** Elimina un tempo di prova e la prova a cui appartiene: `{ ok }` o `{ errore }`. */
export async function eliminaTempo(risultatoId) {
  const { error } = await chiama('challenge_elimina', { p_risultato: risultatoId })
  if (error) return { errore: messaggio(error) }
  return { ok: true }
}

export async function segnaOspite(utenteId, ospite) {
  const { error } = await supabase.from(PERSONE)
    .upsert({ utente_id: utenteId, ospite: !!ospite }, { onConflict: 'utente_id' })
  if (error) throw error
}

// Colonna `nome_classifica` assente (challenge_nome_2026-12-15.sql non applicata).
const colonnaAssente = (error) => !!error && ['42703', 'PGRST204'].includes(error.code)

/**
 * I nomi in classifica scelti dall'admin (challenge_nome_2026-12-15.sql), per
 * chi ha un account e almeno un tempo: `{ disponibile, persone }`, ognuna
 * `{ utenteId, nome, nomeClassifica }` (nome = nome e cognome del profilo;
 * nomeClassifica null = in classifica va il profilo). In ordine di nome.
 * Senza la colonna o le tabelle: `{ disponibile: false, persone: [] }`.
 */
export async function leggiNomiClassifica() {
  const [p, r] = await Promise.all([
    supabase.from(PERSONE).select('utente_id, nome_classifica'),
    supabase.from(RISULTATI).select('utente_id').not('utente_id', 'is', null),
  ])
  for (const { error } of [p, r]) {
    if (error) {
      if (assente(error) || colonnaAssente(error)) return { disponibile: false, persone: [] }
      throw error
    }
  }
  const scelti = new Map((p.data || []).map(x => [x.utente_id, x.nome_classifica?.trim() || null]))
  const ids = [...new Set((r.data || []).map(x => x.utente_id))]
  const nomi = await nomiAtleti(ids)
  const persone = ids
    .map(id => ({ utenteId: id, nome: nomi[id] || '—', nomeClassifica: scelti.get(id) || null }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
  return { disponibile: true, persone }
}

/** Scrive (o toglie, con un nome vuoto) il nome in classifica di una persona. */
export async function salvaNomeClassifica(utenteId, nome) {
  const pulito = (nome || '').trim()
  const { error } = await supabase.from(PERSONE)
    .upsert({ utente_id: utenteId, nome_classifica: pulito || null }, { onConflict: 'utente_id' })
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

/**
 * I tempi senza account (scritti a mano o condotti con un nome nuovo), i più
 * recenti prima: `[{ id, nome, sesso, tempo_ms, fonte, giorno, ospite, nascosto }]`.
 */
export async function leggiSenzaAccount() {
  const { data, error } = await supabase.from(RISULTATI)
    .select('id, nome_libero, sesso, tempo_ms, fonte, giorno, ospite_manuale, nascosto')
    .is('utente_id', null)
    .order('creato_il', { ascending: false })
  if (error) {
    if (assente(error)) return []
    throw error
  }
  return (data || []).map(r => ({
    id: r.id, nome: r.nome_libero, sesso: r.sesso, tempo_ms: r.tempo_ms,
    fonte: r.fonte, giorno: r.giorno, ospite: !!r.ospite_manuale, nascosto: !!r.nascosto,
  }))
}
