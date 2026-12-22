// Le soglie di un atleta scritte dal coach (`soglie_atleta`, una riga per
// atleta). Le stime e `soglieValide` stanno in `analisiCorsa.js`.
//
// ⚠️ `da` e `aggiornato_il` li scrive un trigger: non si mandano mai.
// ⚠️ Non esiste il delete: un campo tolto si salva come `null` (= vale la stima).

/** I limiti dei `check` della tabella (estremi compresi). */
export const LIMITI_SOGLIE = {
  fcMax: { min: 120, max: 230 },
  fcSoglia: { min: 100, max: 220 },
  passoSoglia_s: { min: 150, max: 600 },
}

const RIPROVA = 'Non sono riuscito a salvare le soglie. Controlla la connessione e riprova.'
const VUOTE = { fcMax: null, fcSoglia: null, passoSoglia_s: null, da: null, aggiornatoIl: null }
const tabellaAssente = (error) => error?.code === '42P01' || error?.code === 'PGRST205'

const PAGINA = 1000 // il massimo che Supabase restituisce in una lettura

const daRiga = (r) => ({
  fcMax: r.fc_max ?? null,
  fcSoglia: r.fc_soglia ?? null,
  passoSoglia_s: r.passo_soglia_s ?? null,
  da: r.da ?? null,
  aggiornatoIl: r.aggiornato_il ?? null,
})

/**
 * Le soglie del coach nella forma di `soglieValide`, più `da` (uuid) e
 * `aggiornatoIl`. `null` = nessuna riga o tabella non ancora applicata.
 * 🔴 Lettura fallita (rete, server): valori vuoti con `guasto: true`. Valgono
 * le stime, ma non si deve salvare: si cancellerebbe quello che non si è letto.
 */
export async function leggiSoglie(supabase, athleteId) {
  if (!supabase || !athleteId) return null
  try {
    const { data, error } = await supabase.from('soglie_atleta').select('*').eq('athlete_id', athleteId).maybeSingle()
    if (tabellaAssente(error)) return null
    if (error) throw error
    return data ? daRiga(data) : null
  } catch (e) {
    console.warn('Soglie del coach non lette:', e)
    return { ...VUOTE, guasto: true }
  }
}

/**
 * Le soglie di tutti gli atleti che chi legge può vedere (lo decide la RLS), con
 * una lettura sola: `{ soglie: { [athleteId]: … }, guasto }`. Niente filtro per
 * id: con una squadra grande l'indirizzo diventerebbe troppo lungo.
 */
export async function leggiSoglieSquadra(supabase) {
  const soglie = {}
  try {
    for (let pagina = 0; ; pagina++) {
      const { data, error } = await supabase.from('soglie_atleta').select('*')
        .order('athlete_id').range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
      if (tabellaAssente(error)) return { soglie: {}, guasto: false }
      if (error) throw error
      for (const r of data || []) soglie[r.athlete_id] = daRiga(r)
      if (!data || data.length < PAGINA) return { soglie, guasto: false }
    }
  } catch (e) {
    console.warn('Soglie della squadra non lette:', e)
    return { soglie: {}, guasto: true }
  }
}

/**
 * Salva `{ fcMax, fcSoglia, passoSoglia_s }`: sempre tutti e tre, un campo
 * assente o vuoto diventa `null`. Torna `{ ok, errore }`, `errore` è una frase
 * da mostrare o `null`.
 */
export async function salvaSoglie(supabase, athleteId, valori) {
  try {
    const { error } = await supabase.from('soglie_atleta').upsert(
      {
        athlete_id: athleteId,
        fc_max: valori?.fcMax ?? null,
        fc_soglia: valori?.fcSoglia ?? null,
        passo_soglia_s: valori?.passoSoglia_s ?? null,
      },
      { onConflict: 'athlete_id' },
    )
    if (!error) return { ok: true, errore: null }
    console.warn('Soglie non salvate:', error)
    if (tabellaAssente(error)) return { ok: false, errore: 'Le soglie non si possono ancora salvare: manca la tabella nel database.' }
    if (error.code === '42501') return { ok: false, errore: 'Questo account non può modificare le soglie di questo atleta.' }
    if (error.code === '23514') return { ok: false, errore: 'Un valore è fuori dai limiti: ricontrolla le soglie e riprova.' }
    return { ok: false, errore: RIPROVA }
  } catch (e) {
    console.warn('Soglie non salvate:', e)
    return { ok: false, errore: RIPROVA }
  }
}
