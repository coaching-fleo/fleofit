/**
 * Apple Watch: l'interruttore locale dell'atleta e la sincronizzazione
 * all'apertura. Gli allenamenti nuovi si leggono da Salute (solo lettura,
 * `saluteAllenamenti.js`) e si mandano alla Edge Function `apple-attivita`;
 * l'ancora si conferma SOLO dopo che il server li ha ricevuti.
 *
 * Nessuna funzione lancia mai. Nei log solo conteggi, mai il contenuto.
 */

import * as saluteReale from './saluteAllenamenti'
import { funzioneAttiva } from './funzioniApp'
import { leggiJson, scriviJson } from './offlineQueue'
import { NOME_APP } from './marchio'

/**
 * L'icona ufficiale dell'app Salute, per la riga «Apple Health» del profilo
 * (/profile/dispositivi). È il PNG di Apple (`Icon-Apple-Health.dmg`, Design
 * Resources, 1920×1920, angoli già trasparenti) copiato SENZA ritocchi: la
 * licenza HealthKit accettata dal committente il 03/12/2026 vieta di
 * modificarlo e permette di usarlo SOLO nell'interfaccia dell'app iOS, non sul
 * sito o sui social (docs/memoria/apple-watch.md). La riga c'è solo su iPhone.
 */
export const ICONA_APPLE_HEALTH = '/apple/apple-health.png'

export const FUNZIONE_APPLE = 'apple_watch'
export const VERSIONE_CONSENSO_APPLE = 1

/** Fra due sincronizzazioni dello stesso utente passano almeno tanti ms. */
const PAUSA_MS = 60 * 1000

/** Allenamenti per ogni chiamata: il server ne accetta al massimo 200 e 1 MB di corpo. */
export const LOTTO_APPLE = 50

const chiave = (uid) => `pushfit_apple_watch_${uid}`

/** Ultima sincronizzazione iniziata, per utente (solo in memoria). */
const ultimaPartenza = new Map()

/** Per i test: dimentica le sincronizzazioni già fatte. */
export function azzeraSincronizzazioneApple() { ultimaPartenza.clear() }

/** L'interruttore locale: acceso solo con il consenso della versione attuale. */
export function statoAppleWatch(uid, storage) {
  const salvato = uid ? leggiJson(chiave(uid), null, storage) : null
  const acceso = !!salvato
    && salvato.consenso === VERSIONE_CONSENSO_APPLE
    && typeof salvato.attivatoAt === 'string'
  return { acceso, attivatoAt: acceso ? salvato.attivatoAt : null }
}

export function accendiAppleWatch(uid, adesso = new Date(), storage) {
  if (!uid) return
  scriviJson(chiave(uid), { attivatoAt: adesso.toISOString(), consenso: VERSIONE_CONSENSO_APPLE }, storage)
}

export function spegniAppleWatch(uid, storage) {
  if (!uid) return
  scriviJson(chiave(uid), null, storage)
}

/**
 * Manda al server gli allenamenti nuovi del Watch. Torna quanti ne ha mandati,
 * o `false` se non ha fatto niente (spento, funzione spenta, niente Salute,
 * troppo presto, errore).
 */
export async function sincronizzaAppleWatch(supabase, utente, { adesso = new Date(), storage, salute = saluteReale } = {}) {
  try {
    if (!supabase || !utente?.id) return false
    const { acceso, attivatoAt } = statoAppleWatch(utente.id, storage)
    if (!acceso) return false
    if (!(await funzioneAttiva(FUNZIONE_APPLE))) return false
    if (!(await salute.saluteDisponibile())) return false

    const ora = adesso.getTime()
    const prima = ultimaPartenza.get(utente.id)
    if (prima !== undefined && ora - prima < PAUSA_MS) return false
    ultimaPartenza.set(utente.id, ora)

    const { allenamenti, ancora } = await salute.leggiAllenamentiNuovi(utente.id)
    let risposta = null
    if (!allenamenti?.length) {
      // Niente di nuovo: una chiamata vuota comunque, perché il server dice
      // quali corse aspettano ancora i dettagli (un invio fallito si riprova).
      // L'ancora avanza qualunque sia l'esito: non c'era niente da perdere.
      const { data } = await supabase.functions.invoke('apple-attivita', { body: { allenamenti: [], attivatoAt } })
      risposta = data
      if (ancora) await salute.confermaAncora(ancora, utente.id)
    } else {
      // A lotti, perché dopo una lunga pausa possono essere tanti. Se un lotto
      // fallisce l'ancora non avanza e al prossimo giro si rimanda tutto: è sicuro,
      // il server salva con upsert su `apple_id` e ignora i doppioni.
      for (let i = 0; i < allenamenti.length; i += LOTTO_APPLE) {
        const { data, error } = await supabase.functions.invoke('apple-attivita', {
          body: { allenamenti: allenamenti.slice(i, i + LOTTO_APPLE), attivatoAt },
        })
        if (error) return false
        risposta = data
      }
      if (ancora) await salute.confermaAncora(ancora, utente.id)
    }
    await mandaCorse(supabase, salute, risposta?.corseSenzaDettagli)
    return allenamenti?.length ? allenamenti.length : 0
  } catch {
    return false
  }
}

/** Corse senza dettagli chieste dal server, per sincronizzazione. */
export const CORSE_PER_VOLTA = 3

/**
 * Tappa 2: le corse che il server non ha ancora nel dettaglio, una alla volta.
 * Un errore su una corsa non ferma le altre: alla prossima apertura il server
 * le richiede.
 */
async function mandaCorse(supabase, salute, ids) {
  if (!Array.isArray(ids)) return
  for (const id of ids.filter(x => typeof x === 'string' && x).slice(0, CORSE_PER_VOLTA)) {
    try {
      const corsa = await salute.leggiCorsaApple(id)
      if (!corsa) continue
      await supabase.functions.invoke('apple-attivita', { body: { corsa } })
    } catch {
      // la prossima volta
    }
  }
}

/** Il testo fisso del consenso, mostrato nel foglio di Impostazioni. */
export const TESTO_CONSENSO_APPLE =
  `Con il tuo consenso ${NOME_APP} legge da Salute gli allenamenti registrati dal tuo Apple Watch: tipo, durata, distanza, calorie e battiti. Li usa per segnare come fatti i tuoi allenamenti e li mostra a te e al tuo coach. Non salviamo la tua posizione. Puoi scollegare quando vuoi, da qui o da Salute.`
