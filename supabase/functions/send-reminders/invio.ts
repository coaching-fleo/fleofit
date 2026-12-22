// Due aiuti dell'invio delle push (22/12/2026). Puri: si provano con vitest.

/** Il token si rinnova un po' prima della scadenza vera. */
const MARGINE_MS = 5 * 60_000

/**
 * Tiene in memoria il token di Google (dura un'ora). Prima se ne chiedeva uno
 * per OGNI push. Più push insieme aspettano la stessa richiesta; una richiesta
 * fallita non resta in memoria.
 */
export function memoriaToken(chiedi: () => Promise<{ token: string; durataS: number }>, adesso: () => number = Date.now) {
  let attuale: { promessa: Promise<string>; scade: number } | null = null
  return {
    prendi(): Promise<string> {
      if (attuale && adesso() < attuale.scade) return attuale.promessa
      const mio = { promessa: Promise.resolve(''), scade: Infinity }
      mio.promessa = chiedi().then(({ token, durataS }) => {
        mio.scade = adesso() + durataS * 1000 - MARGINE_MS
        return token
      }).catch((e) => {
        if (attuale === mio) attuale = null
        throw e
      })
      attuale = mio
      return mio.promessa
    },
    /** Google l'ha rifiutato (401): il prossimo invio ne chiede uno nuovo. */
    dimentica() { attuale = null },
  }
}

/** Quanti atleti si avvisano insieme. */
export const IN_PARALLELO = 5

/** `lavoro` su ogni elemento, al massimo `quanti` insieme. Un errore si segna nei log e gli altri proseguono. */
export async function aGruppi<T>(elementi: T[], lavoro: (x: T) => Promise<void>, quanti = IN_PARALLELO): Promise<void> {
  for (let i = 0; i < elementi.length; i += quanti) {
    const esiti = await Promise.allSettled(elementi.slice(i, i + quanti).map(lavoro))
    for (const e of esiti) if (e.status === 'rejected') console.error('Avviso a un atleta non riuscito:', e.reason)
  }
}
