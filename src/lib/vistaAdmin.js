// La riga «Vista» di Impostazioni: Coach · Atleta · Centro, solo per
// `admin@pushfit.it` (10/12/2026). Spec:
// docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md.
//
// «Centro» apre la Home del centro da titolare sul «PUSHFIT Demo Box», un
// centro VERO in produzione che `tools/centro-demo.sql` riempie di atleti test.
// Solo un account, e non tutti gli admin: un altro admin che toccasse
// «Centro» si creerebbe un secondo Demo Box vuoto, che lo script non riempie.
// Gli altri admin e i coach tengono l'interruttore «Anteprima come atleta».

import { NOME_APP } from './marchio'
import { VISUALI } from './visualeHome'

export const EMAIL_VISTE = 'admin@pushfit.it'
export const NOME_CENTRO_DEMO = `${NOME_APP} Demo Box`

/** Chi ha la riga a tre voci invece dell'interruttore. */
export function haVisteAdmin(email) {
  return String(email || '').trim().toLowerCase() === EMAIL_VISTE
}

/**
 * La voce accesa. L'anteprima atleta vince; poi la Home: col centro se la
 * visuale salvata è `centro` (o non c'è ancora: la prima volta la Home apre il
 * centro, `scegliVisuale`) e i centri ci sono.
 */
export function vistaAttiva({ anteprima, salvata, centri }) {
  if (anteprima) return 'atleta'
  if (!centri?.length) return 'coach'
  const visuale = VISUALI.includes(salvata?.visuale) ? salvata.visuale : 'centro'
  return visuale === 'centro' ? 'centro' : 'coach'
}

/** Il centro da aprire: fra quelli di cui è titolare, il demo; se no il primo; se nessuno `null`. */
export function centroDaAprire(centri) {
  const miei = (centri || []).filter(c => c?.ruolo === 'titolare')
  return miei.find(c => c.nome === NOME_CENTRO_DEMO) || miei[0] || null
}
