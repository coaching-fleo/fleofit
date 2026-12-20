// Cosa si cancella dal dispositivo quando si esce dall'account (20/12/2026).
//
// Prima uscire, eliminare l'account o ritirare il consenso chiamava solo
// `signOut`: nel browser o nel telefono restavano le copie che servono a
// lavorare senza rete. Fra queste la scheda di un workout con nomi, note, RPE
// e link ai vocali di TUTTI gli atleti assegnati (`pushfit_cache_all_aw_<id>`),
// e lo storico dell'atleta. Su un computer condiviso le trovava chi entrava dopo.
//
// Si cancellano solo i dati personali di persone: copie dei workout e delle
// assegnazioni, nomi, coach, centri, regole. Restano le cose del dispositivo
// (benvenuto visto, scelte sulle notifiche e sulle statistiche), i calendari
// pubblici delle gare e le bozze, che sono lavoro non ancora salvato.
//
// Si chiama da `onAuthStateChange` (evento `SIGNED_OUT`) in `App.jsx`: un posto
// solo per tutte le uscite, anche quelle che non passano da Impostazioni.

/** I prefissi delle chiavi di localStorage da cancellare all'uscita. */
export const PREFISSI_PERSONALI = [
  'pushfit_cache_workouts_',
  'pushfit_cache_w_',
  'pushfit_cache_aw_',
  'pushfit_cache_all_aw_',
  'pushfit_name_',
  'pushfit_coach_',
  'pushfit_ruolo_',
  'pushfit_tipo_atleta_',
  'pushfit_miei_centri_',
  'pushfit_visuale_',
  'pushfit_regole_report_',
]

/** I prefissi delle chiavi di sessionStorage da cancellare all'uscita. */
export const PREFISSI_SESSIONE = ['pushfit_prepara_frase_']

function svuota(storage, prefissi) {
  if (!storage) return 0
  const daTogliere = []
  try {
    for (let i = 0; i < storage.length; i++) {
      const chiave = storage.key(i)
      if (chiave && prefissi.some(p => chiave.startsWith(p))) daTogliere.push(chiave)
    }
    daTogliere.forEach(c => storage.removeItem(c))
  } catch { /* storage non disponibile: niente da fare */ }
  return daTogliere.length
}

/** Cancella i dati personali salvati sul dispositivo. Torna quante chiavi ha tolto. */
export function pulisciDatiPersonali(
  locale = globalThis.localStorage,
  sessione = globalThis.sessionStorage,
) {
  return svuota(locale, PREFISSI_PERSONALI) + svuota(sessione, PREFISSI_SESSIONE)
}
