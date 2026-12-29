// Una lettura sola per ogni periodo del report della squadra: la settimana scelta,
// le ultime N, o «Dal… al…». Gemello di `useQuadroAtleta`.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, format } from 'date-fns'
import { supabase } from '../../supabaseClient'
import { escludiDallaRubrica } from '../../lib/constants'
import { FINESTRA_STORICO } from '../../lib/statisticheCoach'
import { settimanaReport } from '../../lib/reportSettimanale'
import { settimaneDelPeriodo, periodoPrecedente } from '../../lib/analisi'
import { settimaneIntervallo, intervalloConfronto } from '../../lib/periodoReport'
import { leggiComeStaiFra } from '../../lib/comeStai'
import { leggiAssegnazioni } from '../../lib/assegnazioniPeriodo'
import { quadroSquadra, settimanaPrima } from '../../lib/riquadri/squadra'

const iso = (d) => format(d, 'yyyy-MM-dd')

export function periodiSquadra({ scarto = 0, lungo = null, da = null, a = null }, oggi) {
  if (da) return { settimane: settimaneIntervallo({ da, a }, oggi), precedenti: settimaneIntervallo(intervalloConfronto({ da, a }, 'prima'), oggi) }
  if (lungo) return { settimane: settimaneDelPeriodo(lungo, oggi), precedenti: periodoPrecedente(lungo, oggi) }
  const s = settimanaReport(oggi, scarto)
  return { settimane: [{ ...s, chiave: s.da }], precedenti: settimanaPrima(oggi, scarto) }
}

async function leggiSquadra({ settimane, precedenti }) {
  const ultima = settimane.at(-1).intera || settimane.at(-1)
  // Indietro fino a FINESTRA_STORICO, la stessa della Home coach: così «fermo» vuol dire
  // la stessa cosa nelle due schermate. Avanti di una settimana: è quella da programmare.
  const storico = iso(addDays(ultima.inizio, -FINESTRA_STORICO))
  const [atleti, righe, comeStai] = await Promise.all([
    supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
    leggiAssegnazioni([precedenti[0].da, storico].sort()[0], iso(addDays(ultima.fine, 7))),
    leggiComeStaiFra(settimane[0].da, settimane.at(-1).a),
  ])
  // ⚠️ Una lettura fallita non si inghiotte: senza righe la pagina mostrerebbe una squadra ferma.
  const guasto = atleti.error || righe.error
  if (guasto) throw guasto
  // Il coach è una riga di `athletes` ma non un atleta che si segue: stesso filtro di Home e rubrica.
  return { atleti: escludiDallaRubrica(atleti.data).filter(x => x?.id), righe: righe.data, comeStai }
}

export function useQuadroSquadra({ attivo, scarto, lungo, da = null, a = null, categoria, regole, oggi }) {
  const [tentativo, setTentativo] = useState(0)
  const chiave = [scarto, lungo, da, a, tentativo].join('|')
  const [letto, setLetto] = useState({ chiave: null })
  const periodi = useMemo(() => periodiSquadra({ scarto, lungo, da, a }, oggi), [scarto, lungo, da, a, oggi])
  useEffect(() => {
    if (!attivo) return
    let vivo = true
    leggiSquadra(periodi)
      .then(dati => { if (vivo) setLetto({ chiave, dati }) })
      .catch(e => { console.error('Report della squadra, lettura fallita:', e); if (vivo) setLetto({ chiave, errore: true }) })
    return () => { vivo = false }
  }, [attivo, periodi, chiave])
  const riprova = useCallback(() => setTentativo(t => t + 1), [])
  const esito = useMemo(() => {
    if (letto.chiave !== chiave) return { stato: 'carico' }
    if (letto.errore) return { stato: 'errore' }
    if (!letto.dati.atleti.length) return { stato: 'vuoto' }
    return { stato: 'pronto', atleti: letto.dati.atleti, ...quadroSquadra({ ...letto.dati, ...periodi, categoria, regole, oggi }) }
  }, [letto, chiave, periodi, categoria, regole, oggi])
  return { ...esito, settimane: periodi.settimane, riprova }
}
