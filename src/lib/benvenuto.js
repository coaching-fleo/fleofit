import { leggiJson, scriviJson } from './offlineQueue'

/**
 * Il benvenuto della prima apertura (10/12/2026, `components/onboarding/Benvenuto.jsx`):
 * la schermata col logo grande e «Iniziamo», PRIMA del login, una volta sola per
 * dispositivo. Docs: docs/memoria/accesso.md, «Iscrizione guidata (10/12/2026)».
 *
 * - Solo nell'app nativa: sul sito quel ruolo lo fa già la landing (`landingRadice.js`).
 * - Solo sulla radice nuda, come la landing: un `?` o un `#` portano un invito,
 *   un ritorno da un login o un errore, e devono arrivare dove arrivavano prima.
 *   I deep link (`/invito/…`, `fleofit://…`, il referrer del Play Store) portano
 *   altrove, fuori da `/`, e quindi lo saltano da sé.
 * - Il segno si scrive toccando «Iniziamo» e, sul telefono, appena c'è una
 *   sessione: chi è già entrato (anche da un link, o con la versione di prima)
 *   non lo vede più, nemmeno dopo essere uscito.
 */
export const CHIAVE_BENVENUTO = 'pushfit_benvenuto_visto'

export const benvenutoVisto = () => leggiJson(CHIAVE_BENVENUTO, false) === true

export const segnaBenvenutoVisto = () => {
  if (!benvenutoVisto()) scriviJson(CHIAVE_BENVENUTO, true)
}

/** Va mostrato il benvenuto a chi non è entrato? */
export function mostraBenvenuto({ pathname, search = '', hash = '' }, nativa) {
  if (!nativa) return false
  if (pathname !== '/' || search || hash) return false
  return !benvenutoVisto()
}
