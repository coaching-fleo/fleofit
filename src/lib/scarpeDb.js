// «Scarpe da corsa»: lettura e scrittura di `scarpe_catalogo`, `scarpe_atleta`
// e `scarpe_uso` (docs/superpowers/specs/2026-11-02-scarpe-design.md §3-§4).
//
// Perché esiste: tiene in un posto solo ciò che l'app chiede al database per le
// scarpe, così le schermate non conoscono i nomi delle colonne. Regole:
//   · i km NON stanno nel database: si calcolano qui (km_iniziali + usi, con
//     `kmScarpa`/`kmAllenamento` di kmScarpe.js);
//   · tabelle assenti (migrazione non applicata: 42P01/PGRST205) = «funzione non
//     disponibile», mai un errore: la lettura torna `{ disponibile: false }`;
//   · ogni numero scritto dall'utente passa da `numeroKm`, e una soglia ≤ 0 si
//     rifiuta PRIMA dell'update (`statoScarpa` non la guarda);
//   · il titolo degli allenamenti torna com'è salvato: la pulizia (separaCodice)
//     la fa l'interfaccia;
//   · con l'interruttore `scarpe` spento (funzioni_app, src/lib/funzioniApp.js)
//     tutto si comporta come con le tabelle assenti: card, banner e righe spariscono
//     da sole, senza che ogni schermata debba saperlo.

import { supabase } from '../supabaseClient'
import { fotoConSfondo } from './fotoScarpa'
import { validaModello, sogliaProposta } from './caratteristicheScarpa'
import { kmAllenamento, kmScarpa, statoScarpa, numeroKm } from './kmScarpe'
import { funzioneAttiva } from './funzioniApp'

// `numeroKm` vive in kmScarpe.js (senza il client Supabase); da qui resta con lo stesso nome.
export { numeroKm, fotoConSfondo }

const CATALOGO = 'scarpe_catalogo'
const SCARPE = 'scarpe_atleta'
const USI = 'scarpe_uso'
const ALLENAMENTI = 'athlete_workouts'
const ATTIVITA = 'garmin_attivita'
const ATTIVITA_APPLE = 'apple_attivita'

/** La tabella non c'è (migrazione non applicata): non è un errore da mostrare. */
export const tabelleAssenti = (error) =>
  !!error && (error.code === '42P01' || error.code === 'PGRST205')

// L'interruttore spento si presenta come una tabella assente: chi sa già
// nascondersi per quella si nasconde anche per questo.
const SPENTA = Object.freeze({ code: 'PGRST205', message: 'Le scarpe sono spente (funzioni_app).' })
const spenta = async () => !(await funzioneAttiva('scarpe'))
/** Prima di ogni scrittura: con l'interruttore spento non si scrive niente. */
async function cancello() { if (await spenta()) throw SPENTA }

// ── Catalogo ────────────────────────────────────────────────────────────────

/** Il catalogo, per marca poi modello. */
export async function elencoCatalogo() {
  await cancello()
  const { data, error } = await supabase
    .from(CATALOGO)
    .select('*')
    .order('marca', { ascending: true })
    .order('modello', { ascending: true })
  if (error) throw error
  return data || []
}

/** Un modello per id; `null` se non c'è o se le tabelle non ci sono ancora. */
export async function leggiModello(id) {
  if (await spenta()) return null
  const { data, error } = await supabase.from(CATALOGO).select('*').eq('id', id).maybeSingle()
  if (error) {
    if (tabelleAssenti(error)) return null
    throw error
  }
  return data || null
}

/** Valida con le regole del catalogo; al primo errore lancia, prima di ogni scrittura. */
function datiValidi(campi, opzioni) {
  const { dati, errori } = validaModello(campi, opzioni)
  const primo = Object.values(errori)[0]
  if (primo) throw new Error(primo)
  return dati
}

export async function salvaModelloCatalogo(campi) {
  const dati = datiValidi(campi)
  await cancello()
  const { data, error } = await supabase.from(CATALOGO).insert(dati).select().single()
  if (error) throw error
  return data
}

export async function aggiornaModelloCatalogo(id, campi = {}) {
  const dati = datiValidi(campi, { parziale: true })
  await cancello()
  const { data, error } = await supabase.from(CATALOGO).update(dati).eq('id', id).select().single()
  if (error) throw error
  return data
}

// ── Foto del modello ────────────────────────────────────────────────────────
// Bucket pubblico `scarpe`, un file per modello (`<id>.<est>`). L'URL salvato
// porta `?v=` (la cache non tiene la foto vecchia) e, per le foto con lo sfondo
// (non scontornate), il frammento `#sfondo` — stessa idea di `#deleted=` nelle
// note vocali: l'interfaccia sa se mostrarla su un riquadro chiaro.

const TIPO_FOTO = { webp: 'image/webp', png: 'image/png' }


export async function caricaFotoModello(id, { blob, est, trasparente }) {
  if (!TIPO_FOTO[est]) throw new Error('Formato della foto non ammesso.')
  await cancello()
  const percorso = `${id}.${est}`
  const bucket = supabase.storage.from('scarpe')
  const { error } = await bucket.upload(percorso, blob, { upsert: true, contentType: TIPO_FOTO[est] })
  if (error) throw error
  const { data } = bucket.getPublicUrl(percorso)
  const foto_url = `${data.publicUrl}?v=${Date.now()}${trasparente ? '' : '#sfondo'}`
  await aggiornaModelloCatalogo(id, { foto_url })
  return foto_url
}

export async function eliminaModelloCatalogo(id) {
  await cancello()
  const { error } = await supabase.from(CATALOGO).delete().eq('id', id)
  if (error) throw error
}

// ── Scarpe dell'atleta ──────────────────────────────────────────────────────

/**
 * Le scarpe di un atleta con i km e gli allenamenti fatti. Esattamente cinque
 * letture (scarpe, usi, allenamenti, attività di Garmin e dell'Apple Watch). Con le tabelle
 * assenti torna `{ disponibile: false, scarpe: [] }`; ogni altro errore lancia.
 */
export async function leggiScarpeAtleta(athleteId) {
  if (await spenta()) return { disponibile: false, scarpe: [] }
  const { data: righe, error } = await supabase
    .from(SCARPE).select('*').eq('athlete_id', athleteId).order('creato_at', { ascending: true })
  if (error) {
    if (tabelleAssenti(error)) return { disponibile: false, scarpe: [] }
    throw error
  }
  const scarpe = righe || []
  if (!scarpe.length) return { disponibile: true, scarpe: [] }

  const { data: usi, error: erroreUsi } = await supabase
    .from(USI).select('athlete_workout_id, scarpa_id').in('scarpa_id', scarpe.map(s => s.id))
  if (erroreUsi) {
    if (tabelleAssenti(erroreUsi)) return { disponibile: false, scarpe: [] }
    throw erroreUsi
  }
  const idAw = (usi || []).map(u => u.athlete_workout_id)

  let allenamenti = []
  let attivita = []
  if (idAw.length) {
    const { data: aw, error: erroreAw } = await supabase
      .from(ALLENAMENTI).select('id, status, completed_date, workouts(title, sections)').in('id', idAw)
    if (erroreAw) throw erroreAw
    allenamenti = aw || []
    const { data: att, error: erroreAtt } = await supabase
      .from(ATTIVITA).select('athlete_workout_id, distanza_m').in('athlete_workout_id', idAw)
    if (erroreAtt) {
      if (!tabelleAssenti(erroreAtt)) throw erroreAtt
    } else attivita = att || []
    // Apple Watch (03/12/2026): conta solo dove Garmin non c'è (mai sommate), e
    // mai un doppione della seduta di Garmin. Un errore qualsiasi vale «nessuna»:
    // la tabella può non esserci ancora, e le scarpe non si rompono per lei.
    const { data: attApple, error: erroreApple } = await supabase
      .from(ATTIVITA_APPLE).select('athlete_workout_id, distanza_m, doppione:dati->doppioneDi').in('athlete_workout_id', idAw)
    if (!erroreApple) {
      const conGarmin = new Set(attivita.map(a => a.athlete_workout_id))
      attivita = [...attivita, ...(attApple || []).filter(a => !a.doppione && !conGarmin.has(a.athlete_workout_id))]
    }
  }
  // Solo gli allenamenti COMPLETATI: un uso rimasto su uno tornato «da fare»
  // (annulla offline, il coach che lo riapre, una togliScarpa fallita) non
  // compare e non conta nei km.
  const perAw = Object.fromEntries(allenamenti.filter(a => a.status === 'completed').map(a => [a.id, a]))
  const perAtt = Object.fromEntries(attivita.map(a => [a.athlete_workout_id, a]))

  return {
    disponibile: true,
    scarpe: scarpe.map((s) => {
      const suoi = (usi || [])
        .filter(u => u.scarpa_id === s.id && perAw[u.athlete_workout_id])
        .map((u) => {
          const aw = perAw[u.athlete_workout_id]
          const k = kmAllenamento(aw?.workouts?.sections, perAtt[u.athlete_workout_id])
          return {
            athlete_workout_id: u.athlete_workout_id,
            data: aw?.completed_date ?? null,
            titolo: aw?.workouts?.title ?? '',
            km: k ? k.km : null,
            fonte: k ? k.fonte : null,
          }
        })
      const km = kmScarpa(s, suoi.map(u => u.km))
      return { ...s, km, stato: statoScarpa(km, s.soglia_km), usi: suoi }
    }),
  }
}

/**
 * Aggiunge una scarpa: dal catalogo (marca/modello si COPIANO, così sopravvive
 * al modello tolto) oppure scritta a mano. Km di partenza non validi: rifiuta
 * prima di ogni insert.
 */
export async function aggiungiScarpa({ athleteId, catalogo, marca, modello, kmIniziali, principale }) {
  const km = numeroKm(kmIniziali)
  if (km === null) throw new Error('I km di partenza non sono validi.')
  const m = String(catalogo?.marca ?? marca ?? '').trim()
  const mod = String(catalogo?.modello ?? modello ?? '').trim()
  if (!m || !mod) throw new Error('Marca e modello sono obbligatori.')
  await cancello()
  const { data, error } = await supabase
    .from(SCARPE)
    .insert({
      athlete_id: athleteId,
      catalogo_id: catalogo?.id ?? null,
      marca: m,
      modello: mod,
      km_iniziali: km,
      soglia_km: sogliaProposta(catalogo),
      principale: false,
    })
    .select()
    .single()
  if (error) throw error
  if (principale) await rendiPrincipale(athleteId, data.id)
  return data
}

/** Cambia soglia e/o km di partenza; valori non validi (soglia ≤ 0) si rifiutano. */
export async function aggiornaScarpa(id, { soglia_km, km_iniziali } = {}) {
  const dati = {}
  if (soglia_km !== undefined) {
    const s = numeroKm(soglia_km)
    if (!(s > 0)) throw new Error('La soglia deve essere maggiore di zero.')
    dati.soglia_km = s
  }
  if (km_iniziali !== undefined) {
    const k = numeroKm(km_iniziali)
    if (k === null) throw new Error('I km di partenza non sono validi.')
    dati.km_iniziali = k
  }
  await cancello()
  const { data, error } = await supabase.from(SCARPE).update(dati).eq('id', id).select().single()
  if (error) throw error
  return data
}

/** Ritira la scarpa e, se era la principale, le toglie il ruolo. */
export async function ritiraScarpa(id) {
  await cancello()
  const { error } = await supabase
    .from(SCARPE).update({ ritirata_at: new Date().toISOString(), principale: false }).eq('id', id)
  if (error) throw error
}

/**
 * Una sola principale attiva (indice unico): prima si toglie la vecchia, poi si
 * mette la nuova. Se la seconda scrittura fallisce si prova a rimettere la
 * vecchia (senza garanzie: è la stessa rete che ha appena fallito), poi si lancia.
 */
export async function rendiPrincipale(athleteId, id) {
  await cancello()
  const { data: vecchie, error: e1 } = await supabase
    .from(SCARPE).update({ principale: false }).eq('athlete_id', athleteId).eq('principale', true).select('id')
  if (e1) throw e1
  const { error: e2 } = await supabase.from(SCARPE).update({ principale: true }).eq('id', id)
  if (e2) {
    const vecchia = (vecchie || []).find(v => v.id !== id)?.id
    if (vecchia) {
      const { error: e3 } = await supabase.from(SCARPE).update({ principale: true }).eq('id', vecchia)
      if (e3) console.warn('Principale di prima non rimessa:', e3)
    }
    throw e2
  }
}

// ── Uso per allenamento ─────────────────────────────────────────────────────

export async function assegnaScarpa(athleteWorkoutId, scarpaId) {
  await cancello()
  const { error } = await supabase
    .from(USI)
    .upsert({ athlete_workout_id: athleteWorkoutId, scarpa_id: scarpaId }, { onConflict: 'athlete_workout_id' })
  if (error) throw error
}

export async function togliScarpa(athleteWorkoutId) {
  await cancello()
  const { error } = await supabase.from(USI).delete().eq('athlete_workout_id', athleteWorkoutId)
  if (error) throw error
}

// ── Per i coach: cosa scrivono gli atleti a mano ────────────────────────────

const chiave = (t) => String(t ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * Le scarpe scritte a mano dagli atleti (senza `catalogo_id`), raggruppate senza
 * badare a maiuscole e spazi: serve al coach per decidere cosa aggiungere al catalogo.
 */
export async function scritteDagliAtleti() {
  await cancello()
  const { data, error } = await supabase.from(SCARPE).select('marca, modello').is('catalogo_id', null)
  if (error) throw error
  const gruppi = new Map()
  for (const r of data || []) {
    if (!chiave(r.marca) || !chiave(r.modello)) continue
    const k = `${chiave(r.marca)}|${chiave(r.modello)}`
    const g = gruppi.get(k)
    if (g) g.quante += 1
    else gruppi.set(k, {
      marca: String(r.marca).trim().replace(/\s+/g, ' '),
      modello: String(r.modello).trim().replace(/\s+/g, ' '),
      quante: 1,
    })
  }
  return [...gruppi.values()].sort((a, b) => b.quante - a.quante)
}
