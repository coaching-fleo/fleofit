// aggiornamento.js — l'aggiornamento obbligatorio e consigliato (06/12/2026).
//
// Il sito pubblica `versione.json` con la versione minima (sotto: l'app si
// blocca) e la consigliata (sotto: un banner). Si cambia il file e si pubblica
// il sito, senza passare dagli Store. Ogni dato sbagliato vale «niente»: mai
// bloccare qualcuno per un errore nostro.
// Spec: docs/superpowers/specs/2026-12-06-aggiornamento-obbligatorio-design.md

import { urlAppStore, PACCHETTO_ANDROID, PLAY_STORE_PUBBLICATO } from './linkInvito'

export const URL_VERSIONE = 'https://pushfit.it/versione.json'
export const CHIAVE_FILE = 'pushfit_aggiornamento'
export const CHIAVE_VISTO = 'pushfit_aggiornamento_visto'

function parti(v) {
  if (typeof v !== 'string') return null
  const p = v.trim().split('.')
  if (!p.every((x) => /^\d+$/.test(x))) return null
  return p.map(Number)
}

/** -1, 0, 1 confrontando parte per parte (le mancanti valgono 0); null se una non è valida. */
export function confrontaVersioni(a, b) {
  const pa = parti(a)
  const pb = parti(b)
  if (!pa || !pb) return null
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d > 0 ? 1 : -1
  }
  return 0
}

/** Il file ripulito, o null se la minima manca o non è una versione. */
export function fileValido(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  if (!parti(x.minima)) return null
  return {
    minima: x.minima.trim(),
    consigliata: parti(x.consigliata) ? x.consigliata.trim() : null,
    messaggio: typeof x.messaggio === 'string' ? x.messaggio : '',
  }
}

/** 'blocco' | 'banner' | 'niente'. */
export function statoAggiornamento({ versioneApp, file, chiusaFino }) {
  const f = fileValido(file)
  if (!f || !parti(versioneApp)) return 'niente'
  if (confrontaVersioni(versioneApp, f.minima) < 0) return 'blocco'
  if (f.consigliata && confrontaVersioni(versioneApp, f.consigliata) < 0 && chiusaFino !== f.consigliata) return 'banner'
  return 'niente'
}

/** La pagina dello Store, o null (Android finché il Play Store non è pubblicato, web). */
export function urlStore(piattaforma) {
  if (piattaforma === 'ios') return urlAppStore()
  if (piattaforma === 'android') {
    return PLAY_STORE_PUBBLICATO ? `https://play.google.com/store/apps/details?id=${PACCHETTO_ANDROID}` : null
  }
  return null
}
