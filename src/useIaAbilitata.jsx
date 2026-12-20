/* eslint-disable react-refresh/only-export-components -- hook e foglio nello stesso file apposta: un chunk solo (vedi sotto) */
// useIaAbilitata — l'IA è accesa per questo coach? (registrazione aperta, spec §8)
//
// `{ abilitata }` vale `true`, `false`, o `null` mentre si legge: `null` si
// comporta da abilitata, perché il vero cancello è il server (le Edge Function
// rispondono 403 `ia_non_abilitata`); qui si decide solo cosa mostrare.
// · Una lettura per sessione e per utente (cache nel modulo, chiave l'email).
// · Un admin non è mai bloccato. Un atleta non usa l'IA: `null`, senza leggere.
// · 🔴 Solo le pagine pigre lo importano: `index` è a 619,9/620 KB. Per lo stesso
//   motivo qui dentro sta anche il foglio (`FoglioIaBloccata`): un file solo =
//   un chunk solo, e ogni chunk in più costa ~0,1 KB di mappa dentro `index`.

import { useEffect, useState } from 'react'
import { useAuth } from './App'
import { supabase } from './supabaseClient'
import { Lock } from 'lucide-react'
import CorniceFoglio from './components/CorniceFoglio'
import { tutorialInCorso } from './lib/tutorialVisto'

// 🔴 Sta qui e non in `lib/ruoli.js`: `ruoli` è dentro `index`, e una funzione
// usata solo da una pagina pigra, lì, ci resterebbe (+0,3 KB, margine 0).
/**
 * Vero se l'account è abilitato (colonna `abilitato_il` di `staff`: vuota = coach non
 * abilitato; dalla migrazione della registrazione aperta). Query a parte: se la colonna non
 * c'è ancora, o la lettura fallisce, si è abilitati (come prima). Solo una
 * riga assente vale «no».
 */
export async function leggiAbilitato(supabase, email) {
  try {
    const { data, error } = await supabase.from('staff').select('abilitato_il')
      .eq('email', (email || '').trim().toLowerCase()).maybeSingle()
    if (error) return true
    return !!data && !!data.abilitato_il
  } catch {
    return true
  }
}

// 🔴 `estraiMancanti` sta qui e non in `lib/noteEstratte.js`: quel file è dentro `index`
// (la Home legge gli estratti) e la funzione, usata solo dalla scheda atleta, ci pesava.
const SOSPESA = { estratte: 0, restano: null, sospesa: true }

export async function estraiMancanti(athleteId) {
  try {
    const { data, error } = await supabase.functions.invoke('estrai-note', { body: { athlete_id: athleteId } })
    if (error || !data) {
      // Il 403 `ia_non_abilitata` (registrazione aperta) non è un'analisi «sospesa».
      let corpo = null
      try { corpo = (await error?.context?.json?.())?.error } catch { /* resta il generico */ }
      return /ia_non_abilitata/.test(String(corpo || '')) ? { ...SOSPESA, sospesa: false, nonAbilitata: true } : SOSPESA
    }
    return { estratte: data.estratte ?? 0, restano: data.restano ?? null, sospesa: Boolean(data.sospesa) }
  } catch {
    return SOSPESA
  }
}


const letture = new Map()

/** Il messaggio del server (`ia_non_abilitata`) diventa la frase fissa; ogni altro resta com'è. */
export const testoErroreIA = (messaggio) => (/ia_non_abilitata/.test(String(messaggio || '')) ? TESTO_IA_BLOCCATA : messaggio)

/** Nei test, e al cambio di utente: si dimentica quanto letto. */
export function azzeraIaAbilitata() { letture.clear() }

/** La lettura (una sola per utente) per chi non è un hook: gli effetti. */
export function iaAbilitataOra(user, role) {
  if (role === 'admin') return Promise.resolve(true)
  if (role !== 'coach' || !user?.email) return Promise.resolve(null)
  const chiave = user.email
  if (!letture.has(chiave)) {
    letture.set(chiave, leggiAbilitato(supabase, user.email).then(v => v, () => true))
  }
  return letture.get(chiave)
}

export function useIaAbilitata() {
  const { user, role } = useAuth() || {}
  const email = user?.email
  const [esito, setEsito] = useState({ email: null, valore: null })

  useEffect(() => {
    let annullato = false
    iaAbilitataOra(user, role).then(valore => { if (!annullato) setEsito({ email, valore }) })
    return () => { annullato = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, role])

  if (role === 'admin') return { abilitata: true }
  // Una risposta di un altro utente non vale (cambio di account).
  return { abilitata: esito.email === email ? esito.valore : null }
}

// ── Il foglio che si apre al posto dell'IA (spec §8) ─────────────────────────
// Cornice dei fogli dei feedback (CorniceFoglio). Nessuna chiamata di rete.
// Lo stesso testo di `MESSAGGIO_IA_NON_ABILITATA` in src/lib/erroreIA.js (un test li tiene uguali):
// importarlo da lì farebbe un chunk in più, e `index` è a zero margine.
export const TESTO_IA_BLOCCATA = "L'IA si attiva quando il tuo profilo è abilitato. Ti scriviamo noi."

export function FoglioIaBloccata({ onChiudi, laterale = false, titolo = 'IA non ancora attiva', testo = TESTO_IA_BLOCCATA }) {
  return (
    <CorniceFoglio titolo={titolo} laterale={laterale} z="z-[150]" onChiudi={onChiudi}>
      {(chiudi) => (
        <div className="flex flex-col gap-4">
          <span aria-hidden="true" className="w-11 h-11 rounded-[14px] bg-ia/15 text-ia flex items-center justify-center">
            <Lock size={21} />
          </span>
          <p className="text-[15px] text-gray-300">{testo}</p>
          <button type="button" onClick={chiudi}
            className="w-full rounded-2xl p-3.5 font-extrabold text-[15px] bg-brand text-black hover:brightness-110 transition">
            Ho capito
          </button>
        </div>
      )}
    </CorniceFoglio>
  )
}

// ── L'avviso all'avvio (18/12/2026, richiesta del committente) ───────────────
// Il coach che si è iscritto da solo entra subito da coach, ma con l'IA spenta
// finché un admin non lo abilita: glielo si dice appena apre la Home, una volta
// per utente su questo dispositivo (`pushfit_avviso_ia_<uid>`). Si segna solo
// quando l'ha visto: se la lettura dice «abilitato» non si scrive niente.
// Con la guida del coach aperta aspetta (20/12/2026): il foglio copriva la barra
// sotto il velo, e il passo «Atleti» non si poteva fare. Compare a guida finita.
// L'evento è `EVENTO_IN_CORSO` di tutorialEventi.js (un test li tiene uguali):
// importarlo da lì portava quel chunk fra le dipendenze della Home, e l'avvio
// (la mappa delle dipendenze sta in `index`) passava i 700 KB.
export const EVENTO_GUIDA = 'pushfit-tutorial-in-corso'

export const TESTO_AVVISO_IA = "Le funzioni con l'IA si attivano dopo che lo staff ha verificato il tuo profilo da coach: ti avviseremo noi. Nel frattempo puoi usare tutto il resto dell'app."

export const chiaveAvvisoIa = (uid) => `pushfit_avviso_ia_${uid}`

export function AvvisoIaNonAbilitata() {
  const { user, role } = useAuth() || {}
  const { abilitata } = useIaAbilitata()
  const uid = user?.id
  const [chiuso, setChiuso] = useState(false)
  const [guida, setGuida] = useState(tutorialInCorso)
  useEffect(() => {
    const rileggi = () => setGuida(tutorialInCorso())
    window.addEventListener(EVENTO_GUIDA, rileggi)
    rileggi()
    return () => window.removeEventListener(EVENTO_GUIDA, rileggi)
  }, [])
  const visto = uid ? localStorage.getItem(chiaveAvvisoIa(uid)) === '1' : true
  if (role !== 'coach' || abilitata !== false || visto || chiuso || guida) return null
  const chiudi = () => {
    try { localStorage.setItem(chiaveAvvisoIa(uid), '1') } catch { /* memoria piena: si richiederà */ }
    setChiuso(true)
  }
  return <FoglioIaBloccata titolo="IA non ancora attiva" testo={TESTO_AVVISO_IA} onChiudi={chiudi} />
}
