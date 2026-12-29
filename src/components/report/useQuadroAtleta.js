// Una lettura sola per ogni periodo: la settimana scelta, le ultime N, o «Dal… al…».
import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { supabase } from '../../supabaseClient'
import { settimanaReport } from '../../lib/reportSettimanale'
import { settimaneIntervallo, intervalloConfronto, testoIntervallo } from '../../lib/periodoReport'
import { leggiComeStaiFra } from '../../lib/comeStai'
import { leggiEstratti } from '../../lib/noteEstratte'
import { leggiGiornate } from '../../lib/recuperoGarmin'
import { quadroDi } from '../../lib/riquadri/quadro'
import { consiglioDi } from '../../lib/riquadri/consiglio'
import { cosaFare } from '../../lib/riquadri/cosaFare'
import { sedutePeriodo } from '../../lib/riquadri/abitudini'
import { leggiAttivitaPeriodoEsito } from '../../lib/attivitaGarmin'
import { finestraAttivita } from '../../lib/recapOrologio'
import { eEsempio } from '../../lib/atletaEsempio/riconosci'

const CONTESTO = 8
const GIORNI_PRIMA = 28
const fila = (oggi, quante, scarto) => Array.from({ length: quante }, (_, i) => {
  const s = settimanaReport(oggi, scarto - quante + 1 + i)
  return { ...s, chiave: s.da }
})

function periodiDi({ scarto, lungo, da, a }, oggi) {
  if (da) {
    const settimane = settimaneIntervallo({ da, a }, oggi)
    return { settimane, contesto: settimane, precedenti: settimaneIntervallo(intervalloConfronto({ da, a }, 'prima'), oggi), intera: settimane.at(-1).intera }
  }
  const quante = lungo || CONTESTO
  const contesto = fila(oggi, quante, lungo ? 0 : scarto)
  return { settimane: lungo ? contesto : contesto.slice(-1), contesto, precedenti: fila(oggi, quante, (lungo ? 0 : scarto) - quante), intera: null }
}

// Marco, l'atleta di esempio: i dati stanno sul dispositivo, niente database.
async function leggiEsempio(oggi, uid) {
  const m = await import('../../lib/atletaEsempio')
  return { atleta: m.atletaEsempio(), righe: m.assegnazioniEsempio(oggi, uid), comeStai: m.comeStaiEsempio(oggi), giornate: [], estratti: [], attivita: [], guasto: false }
}

async function leggiTutto(id, p) {
  const da = p.precedenti[0].da
  const a = p.settimane.at(-1).a
  // Una settimana in più: serve a dire se la prossima è ancora vuota.
  const dopo = format(addDays(parseISO(a), 7), 'yyyy-MM-dd')
  const orologio = finestraAttivita({ da: p.settimane[0].da, a })
  let giornateGuaste = false
  const prima = format(addDays(parseISO(p.contesto[0].da), -GIORNI_PRIMA), 'yyyy-MM-dd')
  const [atleta, righe, comeStai, giornate, note, attivita] = await Promise.all([
    supabase.from('athletes').select('id, name, surname, photo_url, notes').eq('id', id).maybeSingle(),
    supabase.from('athlete_workouts').select('id, athlete_id, completed_date, status, notes, voice_note_url, workouts(id, title, date, sections)')
      .eq('athlete_id', id).gte('completed_date', da).lte('completed_date', dopo).order('completed_date', { ascending: true }).limit(1000),
    leggiComeStaiFra(p.contesto[0].da, a, id),
    leggiGiornate(supabase, id, prima, a).catch((e) => { console.error('Giornate non lette:', e); giornateGuaste = true; return [] }),
    leggiEstratti(id),
    leggiAttivitaPeriodoEsito(supabase, id, orologio.da, orologio.a),
  ])
  const guasto = atleta.error || righe.error
  if (guasto) throw guasto
  return { atleta: atleta.data, righe: righe.data || [], comeStai, giornate, estratti: note.dati || [], attivita: attivita.righe, guasto: giornateGuaste || attivita.guasto }
}

export function useQuadroAtleta(id, { scarto, lungo, da = null, a = null, regole, oggi, uid }) {
  const [tentativo, setTentativo] = useState(0)
  const chiave = [id, scarto, lungo, da, a, tentativo].join('|')
  const [letto, setLetto] = useState({ chiave: null })
  const periodi = useMemo(() => periodiDi({ scarto, lungo, da, a }, oggi), [scarto, lungo, da, a, oggi])
  useEffect(() => {
    let vivo = true
    const lettura = eEsempio(id) ? leggiEsempio(oggi, uid) : leggiTutto(id, periodi)
    lettura
      .then(dati => { if (vivo) setLetto({ chiave, dati }) })
      .catch(e => { console.error('Report atleta, lettura fallita:', e); if (vivo) setLetto({ chiave, errore: true }) })
    return () => { vivo = false }
  }, [id, periodi, chiave, oggi, uid])
  const riprova = useCallback(() => setTentativo(t => t + 1), [])
  const esito = useMemo(() => {
    if (letto.chiave !== chiave) return { stato: 'carico', atleta: letto.dati?.atleta } // il nome resta mentre si cambia periodo
    if (letto.errore) return { stato: 'errore', atleta: null }
    if (!letto.dati.atleta) return { stato: 'assente' }
    const fine = periodi.settimane.at(-1).a
    const righe = letto.dati.righe.filter(r => r.completed_date <= fine)
    const d = { ...letto.dati, ...periodi, righe, regole, oggi }
    const fare = cosaFare({
      atleta: d.atleta, righe, fare: consiglioDi({ ...d, settimane: periodi.contesto }),
      contate: sedutePeriodo({ atleta: d.atleta, righe, settimane: periodi.contesto }).contate,
      corrente: !!periodi.settimane.at(-1).corrente, prossima: letto.dati.righe.filter(r => r.completed_date > fine),
      oggiIso: format(oggi, 'yyyy-MM-dd'),
    })
    return { stato: 'pronto', atleta: d.atleta, tessere: quadroDi(d), fare }
  }, [letto, chiave, periodi, regole, oggi])
  const giorni = lungo || da ? testoIntervallo({ da: periodi.settimane[0].da, a: periodi.settimane.at(-1).a }, oggi) : ''
  return { ...esito, giorni, riprova }
}
