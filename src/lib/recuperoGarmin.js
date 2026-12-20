// Garmin · Recupero (29/10/2026): i segnali e le serie a 28 giorni, dalle righe
// di `garmin_giornate` (docs/memoria/garmin.md). Logica pura + due letture.
// Dal 03/12/2026 anche di `apple_giornate` (Apple Watch): le letture le fondono
// con `unisciGiornate`, e tutto il resto non sa da quale orologio vengono.
//
// 🔴 Il riferimento è PERSONALE: la media dei 28 giorni PRIMA della fila di
// giorni sotto esame (così il calo non abbassa la sua stessa media), e conta
// solo se ha almeno 14 valori. Il sonno sotto 6 ore è una soglia fissa, non
// ha bisogno del riferimento. Tutte le date sono giorni di calendario in Italia.

export const GIORNI_RIFERIMENTO = 28
export const MINIMO_GIORNI = 14
export const GIORNI_DI_FILA = 3
export const SCARTO_HRV = 0.10
export const SCARTO_FC = 5
export const ORE_SONNO = 6
export const FILA_MASSIMA = 14

export const METRICHE = [
  // Zero ore = l'orologio non era al polso (giornateGarmin.ts somma fasi tutte a 0): un dato che manca.
  { chiave: 'sonno', etichetta: 'Sonno', unita: 'h', leggi: r => { const v = r.sonno?.ore; return v == null || v > 0 ? v : null } },
  { chiave: 'hrv', etichetta: 'HRV notturna', unita: 'ms', leggi: r => r.hrv?.media_notte },
  { chiave: 'fc', etichetta: 'FC a riposo', unita: 'bpm', leggi: r => r.giornata?.fc_riposo },
]

export const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Il giorno di oggi in Italia, `yyyy-MM-dd`. */
export function oggiItalia(adesso = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(adesso)
}

/** Somma giorni di calendario a un `yyyy-MM-dd` (in UTC: niente ora legale di mezzo). */
export function aggiungiGiorni(giorno, n) {
  const [a, m, g] = giorno.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, g + n)).toISOString().slice(0, 10)
}

const mediaDi = (valori) => valori.reduce((x, y) => x + y, 0) / valori.length

/** `Map giorno → valore` di una metrica (se un giorno ha più righe vale l'ultima con un dato). */
export function valoriPer(righe, metrica) {
  const m = new Map()
  for (const r of righe || []) {
    const v = numero(metrica.leggi(r))
    if (v != null && r.giorno) m.set(r.giorno, v)
  }
  return m
}

export const metrica = (chiave) => METRICHE.find(m => m.chiave === chiave)

/** I 28 giorni che finiscono oggi, per ogni metrica, e la media se i valori sono almeno 14. */
export function serieRecupero(righe, oggi = new Date()) {
  const fine = oggiItalia(oggi)
  const giorni = Array.from({ length: GIORNI_RIFERIMENTO }, (_, i) => aggiungiGiorni(fine, i - (GIORNI_RIFERIMENTO - 1)))
  const out = {}
  for (const m of METRICHE) {
    const v = valoriPer(righe, m)
    const punti = giorni.map(giorno => ({ giorno, valore: v.has(giorno) ? v.get(giorno) : null }))
    const presenti = punti.map(p => p.valore).filter(x => x != null)
    out[m.chiave] = { punti, media: presenti.length >= MINIMO_GIORNI ? mediaDi(presenti) : null }
  }
  return out
}

/**
 * La fila più lunga (da 3 a 14 giorni) che finisce nell'ultimo giorno con un
 * dato, se quel giorno è oggi o ieri. `riferimento(inizioFila)` torna la
 * media da usare, o `null` se non c'è: allora quella fila non vale.
 * `soglia(valore, media)` dice se un giorno è «storto».
 */
function filaFinoAdOggi(valori, fine, soglia, riferimento) {
  if (!valori.size) return 0
  const ultimo = [...valori.keys()].filter(g => g <= fine).sort().pop()
  if (!ultimo || ultimo < aggiungiGiorni(fine, -1)) return 0
  for (let k = FILA_MASSIMA; k >= GIORNI_DI_FILA; k--) {
    const inizio = aggiungiGiorni(ultimo, -(k - 1))
    const ref = riferimento(inizio)
    if (ref === undefined) continue
    let tutti = true
    for (let i = 0; i < k && tutti; i++) {
      const v = valori.get(aggiungiGiorni(inizio, i))
      tutti = v != null && soglia(v, ref)
    }
    if (tutti) return k
  }
  return 0
}

/** La media dei 28 giorni prima di `inizio`; `undefined` se i valori sono meno di 14. */
export function riferimentoPrima(valori, inizio) {
  const v = []
  for (let i = 1; i <= GIORNI_RIFERIMENTO; i++) {
    const x = valori.get(aggiungiGiorni(inizio, -i))
    if (x != null) v.push(x)
  }
  return v.length >= MINIMO_GIORNI ? mediaDi(v) : undefined
}

/** I segnali di UN atleta: HRV bassa, FC a riposo alta, poco sonno, da almeno 3 giorni di fila. */
export function segnaliRecupero(righe, oggi = new Date()) {
  const fine = oggiItalia(oggi)
  const segnali = []

  const hrv = valoriPer(righe, metrica('hrv'))
  const nHrv = filaFinoAdOggi(hrv, fine, (v, media) => v < media * (1 - SCARTO_HRV), (i) => riferimentoPrima(hrv, i))
  if (nHrv) segnali.push({ tipo: 'hrv', giorni: nHrv, testo: `HRV sotto la sua media da ${nHrv} notti` })

  const fc = valoriPer(righe, metrica('fc'))
  const nFc = filaFinoAdOggi(fc, fine, (v, media) => v > media + SCARTO_FC, (i) => riferimentoPrima(fc, i))
  if (nFc) segnali.push({ tipo: 'fc', giorni: nFc, testo: `FC a riposo sopra la sua media da ${nFc} giorni` })

  const sonno = valoriPer(righe, metrica('sonno'))
  const nSonno = filaFinoAdOggi(sonno, fine, (v) => v < ORE_SONNO, () => null)
  if (nSonno) segnali.push({ tipo: 'sonno', giorni: nSonno, testo: `Dorme meno di ${ORE_SONNO} ore da ${nSonno} notti` })

  return segnali
}

const nomeAtleta = (a) => a?.nome || [a?.name, a?.surname].filter(Boolean).join(' ').trim() || 'Atleta'

/** Gli atleti (come li passa la Home del coach) con almeno un segnale. Le righe sono di tutti. */
export function segnaliTeam(atleti, righe, oggi = new Date()) {
  const perAtleta = new Map()
  for (const r of righe || []) {
    if (!perAtleta.has(r.athlete_id)) perAtleta.set(r.athlete_id, [])
    perAtleta.get(r.athlete_id).push(r)
  }
  const out = []
  for (const a of atleti || []) {
    const sue = perAtleta.get(a.id) || []
    const segnali = segnaliRecupero(sue, oggi)
    if (segnali.length) out.push({ id: a.id, nome: nomeAtleta(a), foto: a.photo_url || a.foto || null, fonte: nomeFonti(sue), segnali })
  }
  return out
}

// ── Rete ───────────────────────────────────────────────────────────────────

const PAGINA = 1000
const COLONNE = 'athlete_id, giorno, giornata, sonno, hrv'
const tabellaAssente = (error) => error && (error.code === '42P01' || error.code === 'PGRST205')

async function leggiAPagine(costruisci, tabella) {
  const tutte = []
  for (let pagina = 0; ; pagina++) {
    const { data, error } = await costruisci()
      .order('giorno', { ascending: true })
      .order('athlete_id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) {
      if (!tabellaAssente(error)) console.error(`Lettura giornate fallita (${tabella}):`, error)
      return []
    }
    tutte.push(...(data || []))
    if (!data || data.length < PAGINA) return tutte
  }
}

// ── Apple Watch (tappa 3, 03/12/2026): le giornate di Apple accanto a Garmin ──

const COLONNE_GIORNATA = ['giornata', 'sonno', 'hrv']
const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null)
const haHrv = (r) => numero(r?.hrv?.media_notte) != null

/**
 * Una colonna: le chiavi di Garmin vincono se sono numeri, quelle di Apple riempiono il resto.
 * 🔴 Lo 0 di Garmin su ore di sonno e passi vuol dire «orologio non al polso», non una
 * misura: conta come assente. Un sonno Garmin a 0 ore si toglie tutto (le sue fasi a 0
 * coprirebbero quelle vere di Apple).
 */
function fondiColonna(g, a) {
  let og = oggetto(g)
  const oa = oggetto(a)
  if (og && oa) {
    if ('ore' in og && !(numero(og.ore) > 0)) og = null
    else if ('passi' in og && !(numero(og.passi) > 0)) {
      const { passi: _tolti, ...resto } = og
      og = resto
    }
  }
  if (!og && !oa) return null
  const out = { ...(oa || {}) }
  for (const [k, v] of Object.entries(og || {})) {
    if (numero(v) != null || !(k in out)) out[k] = v
  }
  return out
}

/**
 * Le giornate di Garmin e di Apple Watch in una riga per atleta e giorno.
 * Stesso giorno con le due fonti: vince Garmin, chiave per chiave (Apple riempie
 * ciò che Garmin non ha). 🔴 L'HRV no: Apple misura SDNN, Garmin RMSSD, e il
 * riferimento personale a 28 giorni non deve mescolarle. Per ogni atleta si tiene
 * l'HRV della sola fonte dell'ultimo giorno che ne ha uno; l'altra si toglie.
 * Così chi cambia orologio non riceve un falso «HRV sotto la media».
 */
export function unisciGiornate(garmin = [], apple = []) {
  const chiave = (r) => `${r.athlete_id}|${r.giorno}`
  const perGiorno = new Map()
  for (const [fonte, righe] of [['garmin', garmin], ['apple', apple]]) {
    for (const r of righe || []) {
      if (!r) continue
      const k = chiave(r)
      if (!perGiorno.has(k)) perGiorno.set(k, { athlete_id: r.athlete_id, giorno: r.giorno })
      perGiorno.get(k)[fonte] = r
    }
  }

  // La fonte dell'HRV di ogni atleta: quella dell'ultimo giorno con un HRV (Garmin vince a parità).
  const fonteHrv = new Map()
  for (const v of perGiorno.values()) {
    const fonte = haHrv(v.garmin) ? 'garmin' : haHrv(v.apple) ? 'apple' : null
    if (!fonte) continue
    const prima = fonteHrv.get(v.athlete_id)
    if (!prima || v.giorno > prima.giorno) fonteHrv.set(v.athlete_id, { giorno: v.giorno, fonte })
  }

  const out = []
  for (const v of perGiorno.values()) {
    const fonti = ['garmin', 'apple'].filter(f => v[f])
    const riga = { athlete_id: v.athlete_id, giorno: v.giorno, fonti }
    for (const c of COLONNE_GIORNATA) {
      if (c === 'hrv') {
        const buona = fonteHrv.get(v.athlete_id)?.fonte
        riga.hrv = buona ? (oggetto(v[buona]?.hrv) || null) : fondiColonna(v.garmin?.hrv, v.apple?.hrv)
      } else {
        riga[c] = fondiColonna(v.garmin?.[c], v.apple?.[c])
      }
    }
    out.push(riga)
  }
  return out.sort((x, y) => String(x.giorno).localeCompare(String(y.giorno)) || String(x.athlete_id).localeCompare(String(y.athlete_id)))
}

const NOMI_FONTI = { garmin: 'Garmin', apple: 'Apple Watch' }

/**
 * Da quali orologi vengono le righe, da mostrare accanto ai dati: «Garmin»,
 * «Apple Watch» o «Garmin e Apple Watch». Le righe senza `fonti` sono di Garmin
 * (lette prima di Apple Watch). 🔴 Le linee guida di marchio Garmin vogliono la
 * fonte accanto ai dati derivati: mai toglierla.
 */
export function nomeFonti(righe) {
  const viste = new Set()
  for (const r of righe || []) for (const f of (Array.isArray(r?.fonti) && r.fonti.length ? r.fonti : ['garmin'])) viste.add(f)
  const nomi = ['garmin', 'apple'].filter(f => viste.has(f)).map(f => NOMI_FONTI[f])
  return nomi.length ? nomi.join(' e ') : NOMI_FONTI.garmin
}

/** Le giornate di un atleta fra due giorni, Garmin e Apple fuse. `[]` se le tabelle non ci sono o la lettura fallisce. */
export async function leggiGiornate(supabase, athleteId, da, a) {
  const leggi = (tabella) => leggiAPagine(() => supabase.from(tabella).select(COLONNE)
    .eq('athlete_id', athleteId).gte('giorno', da).lte('giorno', a), tabella)
  const [garmin, apple] = await Promise.all([leggi('garmin_giornate'), leggi('apple_giornate')])
  return unisciGiornate(garmin, apple)
}

// La Home coach legge le giornate di TUTTI i suoi atleti, ma mostra solo i
// segnali di recupero (METRICHE): FC a riposo, ore di sonno, HRV notturna.
// Fino al 20/12/2026 scaricava le tre colonne intere — passi, calorie, stress,
// Body Battery, fasi del sonno — di un mese per ogni atleta, senza mostrarle.
// Ora chiede solo i tre valori (PostgREST legge dentro il jsonb con `->`).
const COLONNE_SEGNALI = 'athlete_id, giorno, fc_riposo:giornata->fc_riposo, ore:sonno->ore, media_notte:hrv->media_notte'

/**
 * Rimette i tre valori nella forma delle righe intere, quella che `unisciGiornate`
 * e `METRICHE` leggono. Una riga che ha già le colonne intere (l'ambiente di
 * prova, che non legge dentro il jsonb) passa com'è.
 */
export function rimontaSegnali(r) {
  if (!r || 'giornata' in r || 'sonno' in r || 'hrv' in r) return r
  return {
    athlete_id: r.athlete_id,
    giorno: r.giorno,
    giornata: r.fc_riposo == null ? null : { fc_riposo: r.fc_riposo },
    sonno: r.ore == null ? null : { ore: r.ore },
    hrv: r.media_notte == null ? null : { media_notte: r.media_notte },
  }
}

/** Le giornate di tutti gli atleti visibili fra due giorni (la RLS filtra per coach), Garmin e Apple fuse: solo i valori dei segnali. */
export async function leggiGiornateFra(supabase, da, a) {
  const leggi = (tabella) => leggiAPagine(() => supabase.from(tabella).select(COLONNE_SEGNALI)
    .gte('giorno', da).lte('giorno', a), tabella)
  const [garmin, apple] = await Promise.all([leggi('garmin_giornate'), leggi('apple_giornate')])
  return unisciGiornate(garmin.map(rimontaSegnali), apple.map(rimontaSegnali))
}
