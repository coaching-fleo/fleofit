// Gli interruttori delle funzioni (06/11/2026): accendere una funzione per tutti
// senza aggiornare l'app. La tabella `funzioni_app` (supabase/schema/scarpe_2026-11-02.sql
// §6) ha una riga per funzione, con uno stato fra:
//   'spenta' — nascosta a tutti · 'admin' — la vedono solo gli admin · 'tutti'.
//
// Regole:
//   · si legge UNA volta per avvio (la promessa resta in memoria): cambiare la riga
//     vale dal prossimo avvio dell'app, non a metà sessione;
//   · nel dubbio è spenta: riga assente, tabella assente o database che non risponde
//     danno l'ultima risposta salvata su questo dispositivo, e senza quella 'spenta'.
//     Una funzione non annunciata non deve comparire per sbaglio;
//   · il ruolo è quello dell'interfaccia (`role` di AuthContext): un admin che
//     simula l'atleta vede quello che vede un atleta.

import { supabase } from '../supabaseClient'
import { leggiJson, scriviJson } from './offlineQueue'

export const STATI_FUNZIONE = ['spenta', 'admin', 'tutti']
const CHIAVE = 'pushfit_funzioni'

/** Pura: con questo stato, chi ha questo ruolo vede la funzione? */
export function funzioneVisibile(stato, ruolo) {
  if (stato === 'tutti') return true
  if (stato === 'admin') return ruolo === 'admin'
  return false
}

const letture = new Map()

/** Lo stato di una funzione ('spenta' | 'admin' | 'tutti'), letto una volta per avvio. */
export function statoFunzione(nome) {
  if (!letture.has(nome)) letture.set(nome, leggiStato(nome).then(s => { noti.set(nome, s); return s }))
  return letture.get(nome)
}

// Gli stati già risolti in questo avvio, leggibili SENZA aspettare: chi si
// rimonta (la Libreria tornando da un extra) parte dal valore giusto invece che
// da «non si sa», e non mostra per un fotogramma la cosa sbagliata.
const noti = new Map()
/** Lo stato già letto in questo avvio, o `null` se la lettura non è finita. */
export const statoNoto = (nome) => noti.get(nome) ?? null

// 🔴 La policy di `funzioni_app` è solo per `authenticated`: una lettura senza
// accesso non dà errore, dà [] — cioè «riga assente = spenta», salvata come
// risposta vera. Succedeva all'avvio (03/12/2026): l'app entra con la sessione
// salvata (src/lib/avvioSenzaRete.js) mentre quella del client si carica ancora.
// Quindi si legge solo con l'accesso pronto, aspettandolo al massimo così:
const ATTESA_ACCESSO_MS = 10000

async function accessoPronto() {
  const { data } = await supabase.auth.getSession()
  if (data?.session) return true
  return new Promise((fatto) => {
    let sub = null
    const fine = (esito) => { clearTimeout(timer); sub?.unsubscribe(); fatto(esito) }
    const timer = setTimeout(() => fine(false), ATTESA_ACCESSO_MS)
    sub = supabase.auth.onAuthStateChange((_evento, s) => { if (s) fine(true) }).data.subscription
  })
}

// Le righe che la policy lascia leggere anche ad `anon` (registrazione_aperta_2026-12-09.sql,
// §8): servono al Login, dove non c'è ancora una sessione. Per queste una lettura senza
// accesso è una risposta VERA («riga assente» = spenta), non il vuoto della policy:
// si legge subito, senza aspettare l'accesso.
const LEGGIBILI_SENZA_ACCESSO = ['registrazione_aperta']

async function leggiStato(nome) {
  const salvati = leggiJson(CHIAVE, {})
  const ultimo = STATI_FUNZIONE.includes(salvati[nome]) ? salvati[nome] : 'spenta'
  try {
    if (!LEGGIBILI_SENZA_ACCESSO.includes(nome) && !(await accessoPronto())) {
      // Niente accesso: l'ultima risposta salvata, senza scrivere niente, e la
      // prossima richiesta riprova invece di tenersi questa per tutto l'avvio.
      letture.delete(nome)
      return ultimo
    }
    const { data, error } = await supabase.from('funzioni_app').select('stato').eq('nome', nome).maybeSingle()
    if (error) return ultimo
    const stato = STATI_FUNZIONE.includes(data?.stato) ? data.stato : 'spenta'
    scriviJson(CHIAVE, { ...leggiJson(CHIAVE, {}), [nome]: stato })
    return stato
  } catch {
    return ultimo
  }
}

// Il ruolo lo fissa chi tiene AuthContext (App.jsx), così anche chi non è un
// componente (scarpeDb.js) può chiedere se la funzione è accesa.
let ruoloCorrente = null
export function impostaRuoloFunzioni(ruolo) { ruoloCorrente = ruolo }

/** La funzione è accesa per chi sta usando l'app? */
export async function funzioneAttiva(nome) {
  return funzioneVisibile(await statoFunzione(nome), ruoloCorrente)
}

/** Solo per i test: dimentica le letture fatte. */
export function azzeraFunzioni() { letture.clear(); noti.clear(); ruoloCorrente = null }
