// La sezione corsa del Report dell'atleta (spec 2026-12-21-analisi-corsa-design,
// «La sezione corsa del Report dell'atleta»): sul periodo lungo con la
// categoria Corsa prende il posto dei riquadri generici di AnalisiPeriodo.
//
// ⚠️ Pigra (`lazy()` da AnalisiPeriodo): grafici e calcoli non devono entrare
// né nell'avvio né nel Report della settimana. Solo letture, nessuna scrittura.

import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../../supabaseClient'
import { leggiCorseAnalisi } from '../../../lib/analisiCorsaDb'
import { leggiDettagliCorsa } from '../../../lib/attivitaGarmin'
import {
  serieForma, stimaSoglie, soglieValide, numeriPeriodo, settimaneCorsa, intensita,
  recordPeriodo, nelPasso, corseProgrammate,
} from '../../../lib/analisiCorsa'
import { ScheletroAnalisi } from '../../AnalisiUI'
import { VuotoReport } from '../../ReportUI'
import CaselleCorsa from './CaselleCorsa'
import GraficoForma from './GraficoForma'
import VolumeZone from './VolumeZone'
import IntensitaPeriodo from './IntensitaPeriodo'
import RecordPeriodo from './RecordPeriodo'
import ElencoCorse from './ElencoCorse'

const FoglioCorsaGarmin = lazy(() => import('../../FoglioCorsaGarmin'))

// Quanto leggere prima del periodo: 12 settimane per le soglie e la Forma
// (che parte 42 giorni prima), un anno per i record dell'anno.
const GIORNI_STORICO = 84
const GIORNI_ANNO = 365
const IN_LETTURA = { stato: 'carico', corse: [] }

function aggiungiGiorni(giorno, n) {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const giorniFra = (da, a) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${da}T00:00:00Z`)) / 86400000)
const isoLocale = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fra = (corse, da, a) => corse.filter(c => c.giorno >= da && c.giorno <= a)

// La riga della lettura nella forma che «Vedi la corsa» conosce: la chiave
// della sua tabella e il passo medio, che il foglio legge dalla velocità.
function attivitaDa(c) {
  const velocita = c.distanza_m > 0 && c.durata_s > 0 ? c.distanza_m / c.durata_s : null
  return {
    ...(c.fonte === 'apple' ? { apple_id: c.id } : { garmin_id: c.id }),
    tipo: c.tipo,
    giorno: c.giorno,
    durata_s: c.durata_s,
    distanza_m: c.distanza_m,
    athlete_workout_id: c.athlete_workout_id,
    dati: { fc_media: c.fc_media, fc_max: c.fc_max, velocita_media_ms: velocita },
  }
}

/**
 * `periodo`: `{ da, a, settimane }` del Report (date 'yyyy-MM-dd', `a` è la
 * domenica della settimana in corso). `assegnazioni`: le righe di
 * `athlete_workouts` dell'atleta nel periodo, per «Corse programmate fatte».
 * `confronto`: lo useranno i confronti (Task 5–7); oggi sempre `null`.
 */
export default function SezioneCorsaAtleta({ atletaId, periodo, assegnazioni = [] }) {
  const { da, a } = periodo
  const oggi = useMemo(() => new Date(), [])
  // Il periodo finisce oggi: i giorni che devono ancora venire non sono zeri.
  const fine = useMemo(() => {
    const o = isoLocale(oggi)
    return a < o ? a : o
  }, [a, oggi])
  // Lo stesso numero di giorni subito prima, per le frecce delle caselle.
  const prima = useMemo(() => {
    const giorni = giorniFra(da, fine) + 1
    return { da: aggiungiGiorni(da, -giorni), a: aggiungiGiorni(da, -1) }
  }, [da, fine])
  const dal = useMemo(() => {
    const candidati = [aggiungiGiorni(da, -GIORNI_STORICO), prima.da, aggiungiGiorni(isoLocale(oggi), -GIORNI_ANNO)]
    return candidati.sort()[0]
  }, [da, prima.da, oggi])

  // La lettura porta con sé la sua chiave: cambiati atleta o periodo, finché
  // non arriva quella nuova si mostra lo scheletro, non i numeri di prima.
  const chiave = `${atletaId}|${dal}|${a}`
  const [letta, setLetta] = useState({ chiave: null, stato: 'carico', corse: [] })
  useEffect(() => {
    let vivo = true
    leggiCorseAnalisi(supabase, atletaId, dal, a).then(({ corse, guasto }) => {
      if (vivo) setLetta({ chiave: `${atletaId}|${dal}|${a}`, stato: guasto ? 'errore' : 'pronto', corse })
    })
    return () => { vivo = false }
  }, [atletaId, dal, a])
  const lettura = letta.chiave === chiave ? letta : IN_LETTURA

  const [aperta, setAperta] = useState(null)

  const calcoli = useMemo(() => {
    const tutte = lettura.corse
    const delPeriodo = fra(tutte, da, fine)
    const soglie = soglieValide(stimaSoglie(tutte, oggi), null)
    // Le zone vogliono una soglia: con la FC ma senza soglie le zone non si
    // stimano, e dirlo «senza FC» sarebbe falso.
    const conSoglie = !!(soglie.fcMax || soglie.fcSoglia)
    const conFc = delPeriodo.some(c => c.fc_media > 0 || (c.parziali || []).some(p => p.fc > 0))
    // Nessuna corsa con la distanza: «—», non «0 km».
    const conDistanza = delPeriodo.some(c => c.distanza_m > 0)
    const numeri = numeriPeriodo(delPeriodo)
    return {
      delPeriodo,
      zoneNonStimate: !conSoglie && conFc,
      giorni: giorniFra(da, fine) + 1,
      numeri: conDistanza ? numeri : { ...numeri, km: null },
      prima: numeriPeriodo(fra(tutte, prima.da, prima.a)),
      forma: serieForma(tutte, soglie, da, fine),
      settimane: settimaneCorsa(delPeriodo, soglie, da, a),
      intensita: intensita(delPeriodo, soglie),
      record: recordPeriodo(delPeriodo),
      recordAnno: recordPeriodo(fra(tutte, aggiungiGiorni(isoLocale(oggi), -GIORNI_ANNO), fine)),
      nelPasso: nelPasso(delPeriodo),
      programmate: corseProgrammate(assegnazioni, oggi),
    }
  }, [lettura.corse, da, a, fine, prima, oggi, assegnazioni])

  if (lettura.stato === 'carico') return <ScheletroAnalisi />
  if (lettura.stato === 'errore') {
    return (
      <VuotoReport titolo="Non sono riuscito a leggere le corse"
        dettaglio="Controlla la connessione e riprova: meglio nessun grafico che un grafico con le corse a metà." />
    )
  }
  if (calcoli.delPeriodo.length === 0) {
    return (
      <VuotoReport titolo="Nessuna corsa in questo periodo"
        dettaglio="Le corse arrivano dall'orologio, Garmin o Apple Watch: appena l'atleta ne registra una, qui compare la sua analisi." />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <CaselleCorsa numeri={calcoli.numeri} prima={calcoli.prima} programmate={calcoli.programmate}
        nelPasso={calcoli.nelPasso} giorni={calcoli.giorni} />
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2">
        <GraficoForma forma={calcoli.forma} />
        <VolumeZone settimane={calcoli.settimane} zoneNonStimate={calcoli.zoneNonStimate} />
      </div>
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2">
        <IntensitaPeriodo intensita={calcoli.intensita} zoneNonStimate={calcoli.zoneNonStimate} />
        <RecordPeriodo record={calcoli.record} recordAnno={calcoli.recordAnno} />
      </div>
      <ElencoCorse corse={calcoli.delPeriodo} onApri={(c) => setAperta(attivitaDa(c))} />
      {aperta && (
        <Suspense fallback={null}>
          {/* La lettura non porta i dettagli: il foglio li scarica all'apertura. */}
          <FoglioCorsaGarmin attivita={aperta} onChiudi={() => setAperta(null)}
            leggiDettagli={(attivita) => leggiDettagliCorsa(supabase, attivita)} />
        </Suspense>
      )}
    </div>
  )
}
