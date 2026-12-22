// La corsa nel Report di squadra (spec 2026-12-21-analisi-corsa-design, «La
// lista di squadra»): chi ha corso nel periodo, prima chi è più carico (in ordine
// alfabetico se di nessuno si sa quanto è carico). Il tocco apre il report dell'atleta; con «Confronta» se ne scelgono due.
//
// ⚠️ Pigra come SezioneCorsaAtleta (`lazy()` da AnalisiPeriodo). Solo letture.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { ArrowDownRight, ArrowUpRight, Check, ChevronRight } from 'lucide-react'
import { supabase } from '../../../supabaseClient'
import { fontiCorse, leggiChiHaCorso, leggiCorseAnalisi } from '../../../lib/analisiCorsaDb'
import { leggiCorseSquadra, MASSIMO_LETTURE, nomiConfronto, periodoSquadra, righeSquadra } from '../../../lib/corsaSquadra'
import { leggiSoglieSquadra } from '../../../lib/soglieDb'
import { percorsoReport } from '../../../lib/periodoReport'
import { iniziali, nomeAtleta } from '../../../lib/rigaAtleta'
import { vibraScelta } from '../../../lib/aptica'
import { VETRO } from '../../../lib/stiliCard'
import { Riquadro } from '../../AnalisiUI'
import { AvatarAtleta } from '../../AtletiUI'
import { VuotoReport } from '../../ReportUI'
import FonteCorse from './FonteCorse'
import { dalGiorno, delQuota, testoKm, testoPasso, testoQuota } from './formato'

const STATO = {
  troppo: ['Troppo carico', 'bg-red-500/10 text-red-500 border-red-500/30'],
  carico: ['Carico alto', 'bg-orange-500/10 text-orange-500 border-orange-500/30'],
  equilibrio: ['In equilibrio', 'bg-white/5 text-gray-300 border-white/10'],
  fresco: ['Carico leggero', 'bg-green-500/10 text-green-500 border-green-500/30'],
}
const giornoBreve = (g) => format(new Date(`${g}T12:00:00`), 'd MMM', { locale: it })
const TITOLO_NEUTRO = 'Chi ha corso in questo periodo'
// La stessa altezza per la riga vera e per lo scheletro: la lista non salta.
// Solo la riga con corse senza battito è più alta: ne ha una in più.
const ALTEZZA = 'min-h-[88px]'
const RIGA = `w-full ${ALTEZZA} flex items-center gap-3 py-2.5 text-left`
const RIGHE_SCHELETRO = 6

/** I km sul periodo prima: verde se salgono, arancione se scendono. Senza un «prima» non dice niente. */
function VariazioneKm({ valore }) {
  if (valore === null) return null
  if (Math.abs(valore) < 0.005) return <span className="font-bold text-gray-500">km come prima</span>
  const Icona = valore > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex items-center gap-0.5 font-bold ${valore > 0 ? 'text-green-500' : 'text-orange-500'}`}>
      <Icona size={13} aria-hidden="true" />
      <span className="sr-only">{valore > 0 ? 'in aumento' : 'in calo'} {delQuota(Math.abs(valore))}</span>{testoQuota(Math.abs(valore))} km
    </span>
  )
}

// Lo stato è la pillola; qui sotto si scrive solo quando manca, e da quando ci sarà.
function RigaCorsa({ riga, passato, confronta, scelto, onTocco }) {
  const [etichetta, tono] = STATO[riga.stato] || []
  return (
    <button type="button" onClick={onTocco} aria-pressed={confronta ? scelto : undefined} data-forma={riga.forma === null ? '' : Math.round(riga.forma)}
      className={`${RIGA} px-2 rounded-xl transition-colors ${scelto ? 'bg-brand/15' : 'hover:bg-white/[.04] active:bg-white/[.06]'}`}>
      <AvatarAtleta foto={riga.atleta.photo_url} sigla={iniziali(riga.atleta)} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2">
          <span className="flex-1 min-w-0 text-[14.5px] font-bold text-white leading-tight line-clamp-2 break-words">{riga.nome}</span>
          {etichetta && <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${tono}`}>{etichetta}</span>}
        </span>
        <span className="block mt-1 text-[12px] text-gray-400 tabular-nums truncate">
          {testoKm(riga.km)} · {riga.corse === 1 ? '1 corsa' : `${riga.corse} corse`} · {testoPasso(riga.passo_s)}
        </span>
        <span className="mt-1 flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
          <span><VariazioneKm valore={riga.variazioneKm} /></span>
          {riga.forma === null && (
            <span className="shrink-0 text-gray-400">
              {riga.formaDal && !passato ? `Stato ${dalGiorno(giornoBreve(riga.formaDal))}` : 'Stato —'}
            </span>
          )}
        </span>
        {riga.senzaFc > 0 && (
          <span className="block mt-1 text-[11.5px] text-gray-500">
            {riga.senzaFc === 1 ? '1 corsa senza battito' : `${riga.senzaFc} corse senza battito`}
          </span>
        )}
      </span>
      {confronta ? (
        <span aria-hidden="true"
          className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center ${scelto ? 'bg-brand border-brand text-black' : 'border-white/25'}`}>
          {scelto && <Check size={14} strokeWidth={3} />}
        </span>
      ) : <ChevronRight size={16} className="shrink-0 text-gray-600" aria-hidden="true" />}
    </button>
  )
}

function ScheletroLista({ quante }) {
  return (
    <Riquadro titolo={TITOLO_NEUTRO} spiega="Leggo le corse degli atleti…">
      <div className="min-h-11 mb-1" aria-hidden="true" />
      <div className="flex flex-col divide-y divide-[#2a2a2a]" aria-hidden="true">
        {Array.from({ length: quante }, (_, i) => (
          <div key={i} data-testid="riga-scheletro" className={`${RIGA} px-2`}>
            <span className="w-[42px] h-[42px] shrink-0 rounded-full bg-[#2a2a2a] animate-pulse" />
            <span className="flex-1 flex flex-col gap-2">
              <span className="h-4 w-32 rounded bg-[#2a2a2a] animate-pulse" />
              <span className="h-3 w-44 rounded bg-[#2a2a2a] animate-pulse" />
            </span>
          </div>
        ))}
      </div>
    </Riquadro>
  )
}

/**
 * Di chi leggere le corse. Prima due letture leggere dicono chi ha corso nel
 * periodo: con sessanta atleti e cinque che corrono sono 12 richieste invece di
 * 120. Con pochi atleti costerebbe di più, e se non si sa chi ha corso si legge
 * tutti: nessuno deve sparire.
 */
async function chiLeggere(ids, giro) {
  if (ids.length <= MASSIMO_LETTURE) return ids
  const { ids: corrono, guasto } = await leggiChiHaCorso(supabase, giro.da, giro.fine)
  return guasto ? ids : ids.filter(id => corrono.has(id))
}

const chi = (guasti) => (guasti.length <= 3 ? guasti.map(nomeAtleta).join(', ') : `${guasti.length} atleti`)

function LetturaFallita({ inRiprova, onRiprova, children }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 px-4 py-2.5">
      <p className="flex-1 min-w-0 text-[13px] text-orange-300">{children}</p>
      <button type="button" onClick={onRiprova} disabled={inRiprova}
        className={`shrink-0 min-h-11 px-4 rounded-xl ${VETRO} text-[13px] font-bold text-white disabled:opacity-50`}>
        {inRiprova ? 'Riprovo…' : 'Riprova'}
      </button>
    </div>
  )
}

/**
 * `atleti`: quelli del Report di squadra (`id, name, surname, photo_url`).
 * `da`/`a`: il periodo mostrato (yyyy-MM-dd). `periodo` e `intervallo` servono
 * solo ai link: le settimane, oppure le date libere `{ da, a }` se ci sono.
 */
export default function ListaCorsaSquadra({ atleti, da, a, periodo, intervallo = null }) {
  const navigate = useNavigate()
  const [oggi] = useState(() => new Date())
  const date = useMemo(() => periodoSquadra(da, a, oggi), [da, a, oggi])

  // La lettura porta la sua chiave: finché non arriva quella del periodo di
  // adesso si vede lo scheletro, e una risposta vecchia non scrive niente.
  const elencoId = atleti.map(x => x.id).join(',')
  const chiave = `${elencoId}|${date.dal}|${a}`
  const [letta, setLetta] = useState({ chiave: null, esiti: {} })
  const [riprova, setRiprova] = useState(null)
  const giroRef = useRef(null)

  const leggi = (ids, giro) => leggiCorseSquadra(ids,
    (id) => leggiCorseAnalisi(supabase, id, giro.dal, giro.a), { vivo: () => giro.vivo })

  useEffect(() => {
    const giro = { chiave, dal: date.dal, da, a, fine: date.fine, vivo: true }
    giroRef.current = giro
    const ids = elencoId ? elencoId.split(',') : []
    const carica = async () => {
      const lette = await leggi(await chiLeggere(ids, giro), giro)
      // Chi non ha corso non si è letto, ma si sa: conta fra i «senza corse».
      const esiti = Object.fromEntries(ids.map(id => [id, lette[id] ?? { corse: [], guasto: false }]))
      if (giro.vivo) setLetta({ chiave, esiti })
    }
    carica()
    return () => { giro.vivo = false }
  }, [chiave, elencoId, date.dal, date.fine, da, a])

  // Le soglie scritte dai coach: una lettura sola per tutti, che non dipende dal periodo.
  const [soglie, setSoglie] = useState(null)
  const [giroSoglie, setGiroSoglie] = useState(0)
  useEffect(() => {
    let vivo = true
    leggiSoglieSquadra(supabase).then(r => { if (vivo) setSoglie({ ...r, giro: giroSoglie }) })
    return () => { vivo = false }
  }, [giroSoglie])

  const { righe, senzaCorse, guasti } = useMemo(
    () => righeSquadra(atleti, letta.esiti, date, soglie?.soglie), [atleti, letta.esiti, date, soglie])

  const rileggi = async () => {
    const giro = giroRef.current
    setRiprova(giro)
    const esiti = await leggi(guasti.map(g => g.id), giro)
    if (giro.vivo) setLetta(v => ({ ...v, esiti: { ...v.esiti, ...esiti } }))
    setRiprova(v => (v === giro ? null : v))
  }

  const [modoConfronto, setModoConfronto] = useState(false)
  const [toccati, setToccati] = useState([])

  if (letta.chiave !== chiave || !soglie) return <ScheletroLista quante={Math.min(atleti.length, RIGHE_SCHELETRO)} />

  const avviso = guasti.length > 0 && (
    <LetturaFallita inRiprova={riprova?.chiave === chiave} onRiprova={rileggi}>
      Non sono riuscito a leggere le corse di {chi(guasti)}.
    </LetturaFallita>
  )
  if (righe.length === 0) {
    return avviso || (
      <VuotoReport titolo="Nessuna corsa in questo periodo"
        dettaglio="Le corse arrivano dall'orologio, Garmin o Apple Watch: appena un atleta ne registra una, lo trovi qui." />
    )
  }

  // Un periodo già finito: lo stato è quello del suo ultimo giorno, non di oggi.
  const passato = date.fine < format(oggi, 'yyyy-MM-dd')
  const alGiorno = passato && format(new Date(`${date.fine}T12:00:00`), 'd MMMM yyyy', { locale: it })
  const conForma = righe.some(r => r.forma !== null)
  const senzaForma = righe.some(r => r.forma === null && !r.formaDal)
  const storicoCorto = righe.some(r => r.formaDal)
  const confronta = modoConfronto && righe.length > 1
  // Chi non è più in lista (periodo cambiato) non resta scelto di nascosto.
  const scelti = toccati.filter(id => righe.some(r => r.id === id))
  const [primo, secondo] = scelti.map(id => righe.find(r => r.id === id).atleta)
  const apri = (atletaId, con = null) => navigate(percorsoReport({
    atletaId, periodo, categoria: 'Running', da: intervallo?.da, a: intervallo?.a, con,
  }))
  const tocca = (id) => {
    if (!confronta) { apri(id); return }
    vibraScelta()
    // Il terzo prende il posto del primo scelto: ne restano sempre due.
    setToccati(scelti.includes(id) ? scelti.filter(x => x !== id) : [...scelti, id].slice(-2))
  }

  return (
    <div className="flex flex-col gap-3">
      <FonteCorse fonti={fontiCorse(Object.values(letta.esiti).flatMap(e => e.corse), { modelli: false })} />
      {avviso}
      {soglie.guasto && (
        <LetturaFallita inRiprova={soglie.giro !== giroSoglie} onRiprova={() => setGiroSoglie(g => g + 1)}>
          Non sono riuscito a leggere le soglie scritte dal coach: per ora valgono le stime.
        </LetturaFallita>
      )}
      <Riquadro titolo={!conForma ? TITOLO_NEUTRO : passato ? 'Prima chi era più carico' : 'Prima chi è più carico'}
        spiega={confronta ? 'Scegli i due atleti da mettere a confronto.'
          : `${!conForma ? 'In ordine alfabetico.'
            : passato ? `Lo stato è quello ${/^(8|11) /.test(alGiorno) ? "dell'" : 'del '}${alGiorno}: gli ultimi 7 giorni di corsa rispetto alle 6 settimane fino a quel giorno.`
              : 'Lo stato confronta gli ultimi 7 giorni di corsa di ognuno con le sue ultime 6 settimane.'} Tocca un atleta per aprire la sua analisi.`}>
        <div className="min-h-11 mb-1 flex items-center justify-between gap-3">
          <p className="min-w-0 text-[12px] text-gray-500">
            {senzaCorse > 0 && (senzaCorse === 1
              ? '1 atleta senza corse in questo periodo non è in elenco.'
              : `${senzaCorse} atleti senza corse in questo periodo non sono in elenco.`)}
          </p>
          {righe.length > 1 && (
            <button type="button" onClick={() => { vibraScelta(); setModoConfronto(!confronta); setToccati([]) }}
              className={`shrink-0 min-h-11 px-4 rounded-full ${VETRO} text-[13px] font-bold text-white`}>
              {confronta ? 'Annulla' : 'Confronta'}
            </button>
          )}
        </div>
        <ul aria-label="Atleti che corrono" className="flex flex-col divide-y divide-[#2a2a2a]">
          {righe.map(r => (
            <li key={r.id}>
              <RigaCorsa riga={r} passato={passato} confronta={confronta} scelto={confronta && scelti.includes(r.id)} onTocco={() => tocca(r.id)} />
            </li>
          ))}
        </ul>
        {senzaForma && (
          <p className="mt-3 text-[11.5px] text-gray-500">
            {`«Stato —»: servono più corse con il battito, sia facili sia intense.${conForma ? ' Chi non ha uno stato è in fondo.' : ''}`}
          </p>
        )}
        {storicoCorto && (
          <p className="mt-3 text-[11.5px] text-gray-500">
            {passato ? 'Per lo stato servono almeno quattro settimane di corse prima di questa data.'
              : 'Lo stato arriva dopo quattro settimane di corse: fino ad allora vedi da quale giorno.'}
          </p>
        )}
        {date.prima === null && (
          <p className="mt-3 text-[11.5px] text-gray-500">Oltre le 12 settimane i km non si confrontano con il periodo prima.</p>
        )}
      </Riquadro>
      {confronta && (
        <button type="button" disabled={scelti.length < 2} onClick={() => apri(primo.id, secondo.id)}
          className="sticky bottom-[calc(var(--altezza-navbar)+0.5rem)] z-10 min-h-[52px] px-4 rounded-2xl bg-brand text-black text-[15.5px] font-black
                     hover:brightness-110 active:scale-[.99] transition disabled:bg-[#2a2a2a] disabled:text-gray-400">
          {scelti.length === 2 ? `Confronta ${nomiConfronto(primo, secondo)}` : scelti.length === 1 ? 'Scegli un altro atleta' : 'Scegli due atleti'}
        </button>
      )}
    </div>
  )
}
