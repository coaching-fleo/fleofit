// La sessione della TV, dai due lati: la TV (senza account) e il telefono.
//
// Fino al 20/12/2026 entrambi leggevano e scrivevano `tv_sessions` da soli, e
// la tabella era aperta a tutti, anche senza account: chiunque elencava le
// sessioni, le cambiava, e leggeva per intero un workout di cui conosceva l'id
// (bastava metterlo in una sessione: policy «workouts lettura TV»).
//
// Con `supabase/schema/tv_privata_2026-12-20.sql` si passa da funzioni:
//   · la TV apre la sessione con un SEGRETO che conosce solo lei (`tv_apri`),
//     chiede il workout in onda (`tv_stato`, solo titolo, contenuto e note del
//     coach) e la chiude (`tv_chiudi`). Al posto del tempo reale sulla tabella
//     chiede `tv_stato` ogni pochi secondi;
//   · il telefono manda in TV solo un workout che può leggere (`tv_collega`) e
//     lo toglie (`tv_scollega`).
//
// Finché la migrazione non è applicata le funzioni non esistono: si torna al
// percorso di prima. Così l'app si pubblica PRIMA della migrazione (come
// `codiceInvitoDb.js`). Il ripiego scatta anche quando la risposta non ha la
// forma attesa: è il caso dell'ambiente di prova e dei test, che alle RPC
// sconosciute rispondono `null`, o non hanno `rpc` per niente.

// PostgREST: «funzione non trovata». 42883: lo stesso, detto da Postgres.
const FUNZIONE_ASSENTE = ['PGRST202', '42883']

/** Ogni quanto la TV chiede cosa c'è in onda (solo con le funzioni nuove). */
export const OGNI_MS_STATO_TV = 2500

async function chiama(client, nome, argomenti) {
  try {
    if (typeof client?.rpc !== 'function') return null
    return await client.rpc(nome, argomenti)
  } catch {
    return null
  }
}

const senzaFunzione = (risposta, controlla) =>
  !risposta || (risposta.error ? FUNZIONE_ASSENTE.includes(risposta.error.code) : !controlla(risposta.data))

const booleano = (d) => typeof d === 'boolean'

/** Un segreto nuovo per la TV: 32 caratteri esadecimali. */
export function nuovoSegretoTV(cripto = globalThis.crypto) {
  try {
    if (typeof cripto?.getRandomValues === 'function') {
      const byte = new Uint8Array(16)
      cripto.getRandomValues(byte)
      return Array.from(byte, b => b.toString(16).padStart(2, '0')).join('')
    }
  } catch { /* le Smart TV vecchie: si ripiega qui sotto */ }
  let s = ''
  while (s.length < 32) s += Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')
  return s.slice(0, 32)
}

/** Un codice TV a caso di 4 cifre. */
export const codiceTVCasuale = () => Math.floor(1000 + Math.random() * 9000).toString()

// ── lato TV ───────────────────────────────────────────────────────────────

/**
 * Apre (o riapre, con lo stesso segreto) la sessione del codice.
 * @returns {Promise<'aperta'|'occupata'|'senzaFunzione'|'errore'>}
 *   `occupata`: il codice è di un'altra TV accesa, se ne prova un altro.
 *   `senzaFunzione`: migrazione non applicata, si usa il percorso di prima.
 */
export async function apriSessioneTV(db, codice, segreto) {
  const r = await chiama(db, 'tv_apri', { p_code: codice, p_segreto: segreto })
  if (senzaFunzione(r, booleano)) return 'senzaFunzione'
  if (r.error) return 'errore'
  return r.data ? 'aperta' : 'occupata'
}

/**
 * Cosa c'è in onda. `null` se la domanda non è arrivata (rete): non cambia niente.
 * `{ esiste: false }` se la sessione non c'è più o non è di questa TV.
 * @returns {Promise<null | { esiste: boolean, workout: object|null }>}
 */
export async function statoSessioneTV(db, codice, segreto) {
  const r = await chiama(db, 'tv_stato', { p_code: codice, p_segreto: segreto })
  if (!r || r.error) return null
  if (r.data == null) return { esiste: false, workout: null }
  return { esiste: true, workout: r.data.workout ?? null }
}

/** La TV chiusa di proposito: la sessione va via. Non aspetta e non fallisce. */
export function chiudiSessioneTV(db, codice, segreto) {
  chiama(db, 'tv_chiudi', { p_code: codice, p_segreto: segreto }).then(() => {}, () => {})
}

// ── lato telefono ─────────────────────────────────────────────────────────

/**
 * Manda il workout sulla TV del codice.
 * @returns {Promise<'ok'|'assente'|'negato'|'errore'>}
 */
export async function collegaSessioneTV(supabase, codice, workoutId) {
  const r = await chiama(supabase, 'tv_collega', { p_code: codice, p_workout: workoutId })
  if (!senzaFunzione(r, booleano)) {
    if (r.error) return r.error.code === '42501' ? 'negato' : 'errore'
    return r.data ? 'ok' : 'assente'
  }

  // Il percorso di prima, senza più scrivere l'atleta (la TV non lo usa).
  const { data, error: errLettura } = await supabase.from('tv_sessions').select('code').eq('code', codice).maybeSingle()
  if (errLettura || !data) return 'assente'
  const { error } = await supabase.from('tv_sessions').update({
    workout_id: workoutId,
    athlete_id: null,
    updated_at: new Date().toISOString(),
  }).eq('code', codice)
  if (error) return error.code === '42501' ? 'negato' : 'errore'
  return 'ok'
}

/** Toglie il workout dalla TV del codice. @returns {Promise<{ error: object|null }>} */
export async function scollegaSessioneTV(supabase, codice) {
  const r = await chiama(supabase, 'tv_scollega', { p_code: codice })
  if (!senzaFunzione(r, booleano)) return { error: r.error ?? null }
  const { error } = await supabase.from('tv_sessions').update({
    workout_id: null,
    athlete_id: null,
    updated_at: new Date().toISOString(),
  }).eq('code', codice)
  return { error: error ?? null }
}
