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
// 2 dal 03/12/2026 (tappe 2 e 3): dati nuovi, consenso nuovo. Il ricollegamento
// rimostra anche il permesso di Salute per i tipi nuovi.
export const VERSIONE_CONSENSO_APPLE = 2

/** Fra due sincronizzazioni dello stesso utente passano almeno tanti ms. */
const PAUSA_MS = 60 * 1000

/** Allenamenti per ogni chiamata: il server ne accetta al massimo 200 e 1 MB di corpo. */
export const LOTTO_APPLE = 50

const chiave = (uid) => `pushfit_apple_watch_${uid}`
/** L'ultimo giorno di recupero mandato al server (tappa 3), `yyyy-MM-dd`. */
const chiaveGiornate = (uid) => `pushfit_apple_giornate_${uid}`

/** Giornate al massimo in una chiamata (il server ne accetta 31). */
export const MASSIMO_GIORNATE_APPLE = 31
const GIORNI_INDIETRO = 29 // oggi compreso: 30 giorni, come il primo backfill di Garmin
const GIORNI_RILETTI = 2   // il sonno e l'HRV di ieri possono arrivare dopo

// Giorni di calendario nel fuso del telefono: Salute li conta così.
const giornoLocale = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const spostaGiorno = (giorno, n) => {
  const [a, m, g] = giorno.split('-').map(Number)
  return giornoLocale(new Date(a, m - 1, g + n))
}

/**
 * Da quale giorno rileggere le giornate: la prima volta gli ultimi 30 giorni,
 * poi dall'ultimo mandato meno due (il sonno arriva in ritardo), mai più
 * indietro di 30 giorni.
 */
export function daQuandoGiornate(uid, adesso = new Date(), storage) {
  const limite = spostaGiorno(giornoLocale(adesso), -GIORNI_INDIETRO)
  const ultimo = uid ? leggiJson(chiaveGiornate(uid), null, storage) : null
  if (typeof ultimo !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ultimo)) return limite
  const da = spostaGiorno(ultimo, -GIORNI_RILETTI)
  return da > limite ? da : limite
}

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

    // Tappa 3: le giornate viaggiano con l'ultima chiamata. Una lettura che
    // fallisce non ferma gli allenamenti.
    let giornate = []
    try {
      if (salute.leggiGiornateApple) {
        const lette = await salute.leggiGiornateApple(daQuandoGiornate(utente.id, adesso, storage))
        giornate = Array.isArray(lette) ? lette.slice(-MASSIMO_GIORNATE_APPLE) : []
      }
    } catch {
      giornate = []
    }
    const conGiornate = (corpo) => (giornate.length ? { ...corpo, giornate } : corpo)
    // Il giorno avanza solo se il server dice di averle salvate: se no si rimandano.
    const giornateMandate = (r) => { if (giornate.length && r?.giornate > 0) scriviJson(chiaveGiornate(utente.id), giornoLocale(adesso), storage) }

    let risposta = null
    if (!allenamenti?.length) {
      // Niente di nuovo: una chiamata vuota comunque, perché il server dice
      // quali corse aspettano ancora i dettagli (un invio fallito si riprova).
      // L'ancora avanza qualunque sia l'esito: non c'era niente da perdere.
      const { data, error } = await supabase.functions.invoke('apple-attivita', {
        body: conGiornate({ allenamenti: [], attivatoAt }),
      })
      risposta = data
      if (!error) giornateMandate(risposta)
      if (ancora) await salute.confermaAncora(ancora, utente.id)
    } else {
      // A lotti, perché dopo una lunga pausa possono essere tanti. Se un lotto
      // fallisce l'ancora non avanza e al prossimo giro si rimanda tutto: è sicuro,
      // il server salva con upsert su `apple_id` e ignora i doppioni.
      for (let i = 0; i < allenamenti.length; i += LOTTO_APPLE) {
        const ultimo = i + LOTTO_APPLE >= allenamenti.length
        const corpo = { allenamenti: allenamenti.slice(i, i + LOTTO_APPLE), attivatoAt }
        const { data, error } = await supabase.functions.invoke('apple-attivita', {
          body: ultimo ? conGiornate(corpo) : corpo,
        })
        if (error) return false
        risposta = data
      }
      giornateMandate(risposta)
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
  `Con il tuo consenso ${NOME_APP} legge da Salute gli allenamenti registrati dal tuo Apple Watch: tipo, durata, distanza, calorie e battiti; per le corse anche i parziali, il passo e la forma del percorso, senza la posizione. Legge anche il recupero: passi, minuti di esercizio, battito a riposo, sonno e HRV. Li usa per segnare come fatti i tuoi allenamenti e li mostra a te e al tuo coach. Non salviamo la tua posizione. Puoi scollegare quando vuoi, da qui o da Salute.`
