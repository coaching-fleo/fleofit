// L'analisi della corsa di UN atleta, dentro il suo report (`?categoria=Running` su un
// periodo lungo): qui stanno le letture e i filtri, il resto è `SezioneCorsaAtleta`.
// Fino al 29/12/2026 qui c'erano anche i grafici del periodo lungo; ora ogni periodo
// usa le pagine `ReportUnico` (atleta) e `SquadraUnica` (squadra).
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { useFunzione } from '../useFunzione'
import { traccia } from '../lib/avvioStatistiche'
import { escludiDallaRubrica } from '../lib/constants'
import { leggiAssegnazioni } from '../lib/assegnazioniPeriodo'
import { leggiIntervallo, leggiPeriodo, PERIODO_ANALISI } from '../lib/periodoReport'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import { FiltriAnalisi, ScheletroAnalisi } from './AnalisiUI'
import { VuotoReport } from './ReportUI'
import { periodiSquadra } from './report/useQuadroSquadra'

// Pigra: grafici e calcoli suoi non entrano nel report.
const SezioneCorsaAtleta = lazy(() => import('./corsa/analisi/SezioneCorsaAtleta'))
// È `FUNZIONE_ANALISI_CORSA` di src/lib/analisiCorsa.js, scritto qui a mano:
// il test SezioneCorsaAtleta controlla che i due nomi coincidano.
export const INTERRUTTORE_ANALISI_CORSA = 'analisi_corsa'

// Seconda barriera: Marco, l'atleta di esempio, non ha dati nel database.
export default function AnalisiPeriodo(props) {
  if (!props.atletaId || eEsempio(props.atletaId)) return null
  return <AnalisiCorsaAtleta {...props} />
}

const giorno = (iso, forma) => format(parseISO(iso), forma, { locale: it })

/** `onNomi` riceve i due nomi quando la corsa mette a confronto due atleti. */
function AnalisiCorsaAtleta({ atletaId, onNomi = null }) {
  const { role } = useAuth()
  const desktop = eDesktop(useSchermoLargo(), role)
  const accesa = useFunzione(INTERRUTTORE_ANALISI_CORSA)
  const [parametri, setParametri] = useSearchParams()
  const letto = leggiPeriodo(parametri)
  const lungo = typeof letto === 'number' ? letto : PERIODO_ANALISI
  const libero = leggiIntervallo(parametri)
  const [oggi] = useState(() => new Date())
  const { settimane } = useMemo(() => periodiSquadra({ lungo, da: libero?.da, a: libero?.a }, oggi), [lungo, libero?.da, libero?.a, oggi])
  const da = settimane[0].da
  const a = settimane.at(-1).a
  const chiave = `${atletaId}|${da}|${a}`
  const [lettura, setLettura] = useState({ chiave: null })

  useEffect(() => { traccia('report_aperto', { tipo: 'analisi' }) }, [])
  useEffect(() => {
    let vivo = true
    const carica = async () => {
      const [atleti, righe] = await Promise.all([
        supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
        leggiAssegnazioni(da, a, atletaId),
      ])
      if (!vivo) return
      const guasto = atleti.error || righe.error
      if (guasto) console.error('Analisi della corsa, lettura fallita:', guasto)
      // Il coach non è un atleta da seguire: stesso filtro del Report.
      setLettura(guasto ? { chiave, guasto: true } : { chiave, atleti: escludiDallaRubrica(atleti.data).filter(x => x?.id), righe: righe.data })
    }
    carica()
    return () => { vivo = false }
  }, [atletaId, da, a, chiave])

  if (role === 'athlete' || accesa === false) return null
  const cambiaCon = (valore) => {
    const nuovi = new URLSearchParams(parametri)
    if (valore) nuovi.set('con', String(valore))
    else nuovi.delete('con')
    setParametri(nuovi)
  }
  const corpo = lettura.chiave !== chiave || accesa === null ? <ScheletroAnalisi /> : lettura.guasto ? (
    <VuotoReport titolo="Non sono riuscito a leggere gli allenamenti"
      dettaglio="Controlla la connessione e riprova: meglio nessun grafico che un grafico sbagliato." />
  ) : !lettura.atleti.some(x => x.id === atletaId) ? (
    <VuotoReport titolo="Questo atleta non è in rubrica"
      dettaglio="L'analisi si fa solo sugli atleti che segui: torna al report e scegline uno." />
  ) : (
    <Suspense fallback={<ScheletroAnalisi />}>
      <SezioneCorsaAtleta atletaId={atletaId} da={da} a={a} assegnazioni={lettura.righe}
        atleti={lettura.atleti} con={parametri.get('con')} onCon={cambiaCon} onNomi={onNomi} />
    </Suspense>
  )
  return (
    <div className="flex flex-col gap-3 mt-3">
      {/* Sul computer date e «Stampa» stanno nella testata. */}
      {!desktop && <FiltriAnalisi intervallo={`${giorno(da, 'd MMM')} – ${giorno(a, 'd MMM yyyy')}`} />}
      {corpo}
    </div>
  )
}
