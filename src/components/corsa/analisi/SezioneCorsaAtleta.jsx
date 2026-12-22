// La sezione corsa del Report dell'atleta (spec 2026-12-21-analisi-corsa-design,
// «La sezione corsa del Report dell'atleta»): sul periodo lungo con la
// categoria Corsa prende il posto dei riquadri generici di AnalisiPeriodo.
//
// ⚠️ Pigra (`lazy()` da AnalisiPeriodo): grafici e calcoli non devono entrare
// né nell'avvio né nel Report della settimana. L'unica scrittura sono le soglie.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../../supabaseClient'
import { useAuth } from '../../../App'
import { fontiCorse, leggiChiHaCorso, leggiCorseAnalisi, leggiCorseProgrammate } from '../../../lib/analisiCorsaDb'
import { leggiSoglie, salvaSoglie } from '../../../lib/soglieDb'
import { leggiAutore } from '../../../lib/autoreWorkout'
import { leggiDettagliCorsa } from '../../../lib/attivitaGarmin'
import { numeriPeriodo, recordPeriodo } from '../../../lib/analisiCorsa'
import { nomiBrevi } from '../../../lib/corsaSquadra'
import { intervalloConfronto, testoIntervallo } from '../../../lib/periodoReport'
import { separaCodice } from '../../../lib/codiceWorkout'
import { VETRO } from '../../../lib/stiliCard'
import { ScheletroAnalisi } from '../../AnalisiUI'
import { VuotoReport } from '../../ReportUI'
import FonteCorse from './FonteCorse'
import { calcolaLato, chiaveCorsa, dateSezione, fra, GIORNI_STORICO, primaCorsaDopo, settimaneSullaLinea, sposta } from './lato'
import { limitiBattito } from './formato'
import CaselleCorsa from './CaselleCorsa'
import GraficoForma from './GraficoForma'
import Andamento from './Andamento'
import VolumeZone from './VolumeZone'
import IntensitaPeriodo from './IntensitaPeriodo'
import RecordPeriodo from './RecordPeriodo'
import RigaSoglie from './RigaSoglie'
import ElencoCorse from './ElencoCorse'
import ConfrontoDueCorse from './ConfrontoDueCorse'
import PilloleConfronto from './PilloleConfronto'
import SceltaAtletaConfronto from './SceltaAtletaConfronto'
import FoglioSoglie from './FoglioSoglie'

const FoglioCorsaGarmin = lazy(() => import('../../FoglioCorsaGarmin'))

const PERIODI = { prima: 'periodo prima', anno: 'anno scorso' }
const maiuscola = (t) => t[0].toUpperCase() + t.slice(1)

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
 * Una lettura che porta con sé la sua chiave: finché non arriva quella di adesso
 * si vede «carico», e una risposta vecchia non scrive sui numeri nuovi. Con la
 * chiave `null` non si legge niente. `riprova` ripete la stessa lettura.
 */
function useLettura(chiave, leggi) {
  const [letta, setLetta] = useState({ chiave: null })
  const [giro, setGiro] = useState(0)
  const intera = chiave && `${chiave}|${giro}`
  useEffect(() => {
    if (!intera) return
    let vivo = true
    leggi().then(dati => { if (vivo) setLetta({ chiave: intera, dati }) })
    return () => { vivo = false }
    // `leggi` è nuova a ogni disegno: quando rileggere lo dice la chiave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intera])
  const dati = intera && letta.chiave === intera ? letta.dati : null
  return { dati, inCorso: !!intera && !dati, riprova: () => setGiro(g => g + 1) }
}

/** Con chi si confronta: `{ tipo, breve, atleta }`, o `null` se `con` non vuol dire niente. */
function altroLato(con, atletaId, atleti) {
  if (PERIODI[con]) return { tipo: con, breve: PERIODI[con], atleta: null }
  const atleta = con && con !== atletaId ? atleti.find(x => x.id === con) : null
  return atleta ? { tipo: 'atleta', atleta } : null
}

const BOTTONE_RIPROVA = `shrink-0 min-h-11 px-4 rounded-xl ${VETRO} text-[13px] font-bold text-white`

/** Le letture del confronto che non sono riuscite, una frase per ognuna. */
function AvvisoGuasti({ frasi, onRiprova }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 px-4 py-2.5">
      <div className="flex-1 min-w-0 text-[13px] text-orange-300">{frasi.map(f => <p key={f}>{f}</p>)}</div>
      <button type="button" onClick={onRiprova} className={BOTTONE_RIPROVA}>Riprova</button>
    </div>
  )
}

/** Il foglio della scelta: legge una volta chi ha corso nel periodo. */
function ScegliAtleta({ atletaId, atleti, da, fine, onScegli, onChiudi }) {
  const { dati, inCorso, riprova } = useLettura(`${da}|${fine}`, () => leggiChiHaCorso(supabase, da, fine))
  // Rileggendo, chi era già stato trovato resta: la lista non sparisce sotto il dito.
  const [trovati, setTrovati] = useState(new Set())
  if (dati && [...dati.ids].some(id => !trovati.has(id))) setTrovati(new Set([...trovati, ...dati.ids]))
  const candidati = atleti.filter(x => x.id !== atletaId)
  return (
    <SceltaAtletaConfronto atleti={candidati.filter(x => trovati.has(x.id))} inCorso={inCorso}
      guasti={dati?.guasto ? candidati.filter(x => !trovati.has(x.id)).length : 0}
      onRiprova={riprova} onScegli={onScegli} onChiudi={onChiudi} />
  )
}

/** Il foglio delle soglie: il nome di chi le ha scritte si cerca solo adesso. */
function Soglie({ atleta, lato, delCoach, utente, onSalva, onRiprova, onChiudi }) {
  const da = delCoach?.da ?? null
  const mie = !!da && da === utente
  const { dati } = useLettura(da && !mie ? da : null, () => leggiAutore(supabase, da))
  return (
    <FoglioSoglie atleta={atleta} stimate={lato.stimate} delCoach={delCoach} numeroCorse={lato.delPeriodo.length}
      nomeAutore={mie ? 'te' : dati?.nome ?? null} onSalva={onSalva} onRiprova={onRiprova} onChiudi={onChiudi} />
  )
}

/**
 * `da`/`a`: il periodo del Report (yyyy-MM-dd, `a` può essere la domenica della
 * settimana in corso). `assegnazioni`: le righe di `athlete_workouts` dell'atleta
 * nel periodo. `atleti`: quelli visibili nel Report. `con`: il confronto nell'URL,
 * 'prima' | 'anno' | id di un atleta (uno sconosciuto si ignora); `onCon` lo
 * cambia. `onNomi([lui, l'altro])` per la testata quando si confrontano due
 * atleti, `null` quando si smette.
 */
export default function SezioneCorsaAtleta({ atletaId, da, a, assegnazioni, atleti, con = null, onCon, onNomi = null }) {
  const { user } = useAuth()
  const [oggi] = useState(() => new Date())
  const date = useMemo(() => dateSezione({ da, a }, oggi), [da, a, oggi])
  const { fine, dal, prima, dallAnno, giorni } = date
  const atleta = atleti.find(x => x.id === atletaId) ?? null

  // ── Il lato dell'atleta: le corse e le soglie scritte dal coach insieme, così
  // la Forma non si disegna due volte con numeri diversi.
  const mia = useLettura(`${atletaId}|${dal}|${fine}`, () => Promise.all([
    leggiCorseAnalisi(supabase, atletaId, dal, fine), leggiSoglie(supabase, atletaId),
  ]))
  const [corseMie, soglieLette] = mia.dati || []
  const [salvate, setSalvate] = useState(null) // { di, soglie }: dopo un salvataggio, o una rilettura, valgono queste
  const delCoach = salvate?.di === atletaId ? salvate.soglie : soglieLette ?? null

  // ── L'altro lato.
  const altro = altroLato(con, atletaId, atleti)
  const tipo = altro?.tipo ?? null
  const altroId = altro?.atleta?.id ?? null
  const [nome, suoNome] = altroId ? nomiBrevi(atleta, altro.atleta) : [null, null]
  const suo = useMemo(
    () => (tipo === null ? null : tipo === 'atleta' ? { da, a: fine } : intervalloConfronto({ da, a: fine }, tipo)),
    [tipo, da, fine])
  const suoDal = suo && sposta(suo.da, -GIORNI_STORICO)
  // Il periodo prima di solito sta già nella lettura dell'atleta: non si rilegge.
  const giaLette = tipo === 'prima' && suoDal >= dal
  const chi = altroId ?? atletaId
  const sua = useLettura(suo && `${chi}|${suoDal}|${suo.a}`, () => Promise.all([
    giaLette ? null : leggiCorseAnalisi(supabase, chi, suoDal, suo.a),
    altroId ? leggiSoglie(supabase, altroId) : null,
    leggiCorseProgrammate(supabase, chi, suo.da, suo.a),
  ]))

  const lato = useMemo(() => corseMie && !corseMie.guasto && {
    ...calcolaLato({ corse: corseMie.corse, da, a, fine, delCoach, assegnazioni }),
    // Un periodo prima conosciuto solo a metà darebbe un aumento che non c'è stato.
    prima: primaCorsaDopo(corseMie.corse, sposta(prima.da, 6)) ? null : numeriPeriodo(fra(corseMie.corse, prima.da, prima.a)),
    recordAnno: recordPeriodo(fra(corseMie.corse, dallAnno, fine)),
    // Un mese di margine: chi corre da quasi un anno ha un migliore dell'anno.
    storicoDal: primaCorsaDopo(corseMie.corse, sposta(dallAnno, 30)),
    primaCorsa: primaCorsaDopo(corseMie.corse, da),
  }, [corseMie, da, a, fine, prima, dallAnno, delCoach, assegnazioni])

  const confronto = useMemo(() => {
    if (!sua.dati || !corseMie || corseMie.guasto) return null
    const [lette, soglieSue, programmate] = sua.dati
    if (lette?.guasto) return null
    const corse = (lette ?? corseMie).corse
    const l = calcolaLato({
      corse, da: suo.da, a: suo.a, fine: suo.a, delCoach: altroId ? soglieSue : delCoach, assegnazioni: programmate,
    })
    return { ...l, settimane: settimaneSullaLinea({ corse, da: suo.da, a: suo.a }, { da, a, fine }) }
  }, [sua.dati, corseMie, suo, altroId, delCoach, da, a, fine])
  const confrontoFallito = !!sua.dati?.[0]?.guasto
  const guastiConfronto = confrontoFallito ? ['Non sono riuscito a leggere le corse del confronto.'] : confronto ? [
    // Senza corse le soglie non servono a niente.
    !confronto.vuoto && sua.dati[1]?.guasto && `Non sono riuscito a leggere le soglie di ${suoNome}: per ora valgono le stime.`,
    sua.dati[2] === null && 'Non sono riuscito a leggere le corse programmate del confronto.',
  ].filter(Boolean) : []

  useEffect(() => {
    if (!onNomi || !altroId) return
    onNomi([nome, suoNome])
    return () => onNomi(null)
  }, [onNomi, altroId, nome, suoNome])

  // Il nome dell'allenamento assegnato, per le corse che ne portano uno. Quello dato
  // da solo a una corsa libera («Corsa da Garmin · dom 20 dic») ripete ciò che la riga già dice.
  const nomi = useMemo(() => Object.fromEntries((assegnazioni || [])
    .map(r => [r.id, separaCodice(r.workouts?.title).nome]).filter(([, n]) => n && !/ da (Garmin|Apple Watch) · /.test(n))), [assegnazioni])

  // ── Fogli e scelte.
  const [aperta, setAperta] = useState(null)
  const [foglio, setFoglio] = useState(null) // 'soglie' | 'atleta'
  const [coppia, setCoppia] = useState(null)
  const bottoneConfrontaRef = useRef(null)

  const salva = async (valori) => {
    const esito = await salvaSoglie(supabase, atletaId, valori)
    if (!esito.ok) return esito
    // Firma e data le mette il database: si rileggono. Se la rilettura non
    // riesce valgono i valori appena salvati, che si sanno.
    const rilette = await leggiSoglie(supabase, atletaId)
    setSalvate({
      di: atletaId,
      soglie: rilette && !rilette.guasto ? rilette : { ...valori, da: user?.id ?? null, aggiornatoIl: new Date().toISOString() },
    })
    return esito
  }

  // Solo le soglie, non le corse: sono la lettura che manca, e il foglio resta aperto.
  const rileggiSoglie = async () => {
    const rilette = await leggiSoglie(supabase, atletaId)
    if (!rilette?.guasto) setSalvate({ di: atletaId, soglie: rilette })
  }

  const pillole = (
    <PilloleConfronto valore={tipo} onCambia={onCon} conAtleta={suoNome}
      onAtleta={atleti.some(x => x.id !== atletaId) ? () => setFoglio('atleta') : null} />
  )
  const cornice = (contenuto) => (
    <div className="flex flex-col gap-3">
      {pillole}
      {contenuto}
      {foglio === 'atleta' && (
        <ScegliAtleta atletaId={atletaId} atleti={atleti} da={da} fine={fine} onScegli={onCon} onChiudi={() => setFoglio(null)} />
      )}
    </div>
  )

  if (mia.inCorso) return cornice(<ScheletroAnalisi />)
  if (!lato) {
    return cornice(
      <>
        <VuotoReport titolo="Non sono riuscito a leggere le corse"
          dettaglio="Controlla la connessione e riprova: meglio nessun grafico che un grafico con le corse a metà." />
        <button type="button" onClick={mia.riprova} className={`${BOTTONE_RIPROVA} self-center`}>Riprova</button>
      </>
    )
  }
  if (lato.vuoto) {
    return cornice(
      <VuotoReport titolo="Nessuna corsa in questo periodo"
        dettaglio="Le corse arrivano dall'orologio, Garmin o Apple Watch: appena l'atleta ne registra una, qui compare la sua analisi." />
    )
  }

  // Di chi sono i numeri gialli. Per un altro atleta le date sono le stesse.
  const breve = suoNome ?? altro?.breve
  const intestazione = breve && maiuscola(breve)
  const quando = altroId ? `${suoNome}, stesso periodo` : suo && testoIntervallo(suo, oggi)
  const didascalia = !altro || confrontoFallito ? null
    : !confronto ? 'Leggo le corse del confronto…'
      : confronto.vuoto ? `Nessuna corsa nel periodo di confronto: ${quando}.`
        : `In giallo: ${altroId ? quando : `${breve}, ${quando}`}.`
  // Nei grafici l'altro lato c'è solo se ha corse.
  const conCorse = confronto && !confronto.vuoto ? confronto : null
  // Con soglie diverse dai due lati le stesse zone hanno battiti diversi: non si scrivono.
  const limitiMiei = limitiBattito(lato.soglie)
  const limiti = conCorse && String(limitiBattito(conCorse.soglie)) !== String(limitiMiei) ? null : limitiMiei
  const due = coppia?.map(k => lato.delPeriodo.find(c => chiaveCorsa(c) === k))

  // Tutte le corse lette, non solo quelle del periodo: Forma e record dell'anno usano anche le altre.
  const fonti = fontiCorse([...corseMie.corse, ...(sua.dati?.[0]?.corse || [])])

  return cornice(
    <>
      <FonteCorse fonti={fonti} />
      {guastiConfronto.length > 0 && <AvvisoGuasti frasi={guastiConfronto} onRiprova={sua.riprova} />}
      {due?.every(Boolean) && (
        <ConfrontoDueCorse a={due[0]} b={due[1]} soglie={lato.soglie} nomi={nomi} leggi={(c) => leggiDettagliCorsa(supabase, attivitaDa(c))}
          onChiudi={() => { setCoppia(null); bottoneConfrontaRef.current?.focus({ preventScroll: true }) }} />
      )}
      <CaselleCorsa numeri={lato.numeri} prima={lato.prima} programmate={lato.programmate} nelPasso={lato.nelPasso} giorni={giorni}
        confronto={sua.inCorso ? { inCorso: true } : confronto && { ...confronto, nome: intestazione }} didascalia={didascalia} />
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2">
        <GraficoForma forma={lato.forma} fine={fine} finisceOggi={date.finisceOggi}
          onSoglie={() => setFoglio('soglie')} confronto={conCorse && { nome: intestazione, breve, forma: conCorse.forma }} />
        <VolumeZone settimane={lato.settimane} primaCorsa={lato.primaCorsa} zoneNonStimate={lato.zoneNonStimate}
          confronto={conCorse && { nome: intestazione, breve, settimane: conCorse.settimane }} />
      </div>
      <Andamento corse={lato.delPeriodo} soglie={lato.soglie} onApri={(c) => setAperta(attivitaDa(c))} />
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2">
        <IntensitaPeriodo intensita={lato.intensita} zoneNonStimate={lato.zoneNonStimate} sullaMassima={!lato.soglie.fcSoglia}
          limiti={limiti}
          confronto={conCorse && { nomeA: nome ?? 'Questo periodo', nome: intestazione, intensita: conCorse.intensita, sullaMassima: !conCorse.soglie.fcSoglia }} />
        <RecordPeriodo record={lato.record} recordAnno={lato.recordAnno} recordB={conCorse?.record}
          storicoDal={lato.storicoDal} tuttoNelPeriodo={!!lato.primaCorsa} />
      </div>
      {/* Prima dell'elenco: in fondo a un anno di corse non la troverebbe nessuno. */}
      <RigaSoglie soglie={lato.soglie} guasto={!!delCoach?.guasto} onApri={() => setFoglio('soglie')} />
      <ElencoCorse corse={lato.delPeriodo} nomi={nomi} onApri={(c) => setAperta(attivitaDa(c))} bottoneRef={bottoneConfrontaRef}
        onConfronta={(x, y) => setCoppia([chiaveCorsa(x), chiaveCorsa(y)])} />
      {foglio === 'soglie' && (
        <Soglie atleta={atleta} lato={lato} delCoach={delCoach} utente={user?.id} onSalva={salva}
          onRiprova={rileggiSoglie} onChiudi={() => setFoglio(null)} />
      )}
      {aperta && (
        <Suspense fallback={null}>
          {/* La lettura non porta i dettagli: il foglio li scarica all'apertura. */}
          <FoglioCorsaGarmin attivita={aperta} onChiudi={() => setAperta(null)}
            leggiDettagli={(attivita) => leggiDettagliCorsa(supabase, attivita)} />
        </Suspense>
      )}
    </>
  )
}
