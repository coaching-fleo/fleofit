// Quale Home apre chi è titolare o coach di un centro: «Centro» o «Coach».
// Spec: docs/superpowers/specs/2026-12-09-home-centro-design.md.
//
// La scelta è una memoria DEL DISPOSITIVO, per utente: `pushfit_visuale_<uid>`
// = { visuale, centroId }. La prima volta (chiave assente) si apre il centro.
// `pushfit_miei_centri_<uid>` è l'ultima lista di useMieiCentri: all'avvio la
// Home giusta compare subito, senza passare per un istante dalla Home coach.

export const VISUALI = ['centro', 'coach']

export const chiaveVisuale = (uid) => `pushfit_visuale_${uid}`
export const chiaveCentri = (uid) => `pushfit_miei_centri_${uid}`

/** La visuale da mostrare e il centro, da ciò che è salvato e dai centri di oggi. */
export function scegliVisuale(salvata, centri) {
  if (!centri?.length) return { visuale: 'coach', centro: null }
  const centro = centri.find(c => c.id === salvata?.centroId) || centri[0]
  const visuale = VISUALI.includes(salvata?.visuale) ? salvata.visuale : 'centro'
  return { visuale, centro }
}
