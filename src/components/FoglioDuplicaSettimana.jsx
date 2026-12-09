// FoglioDuplicaSettimana.jsx — «Duplica settimana con IA» (06/12/2026).
//
// Il coach copia la settimana di un atleta sulla successiva e dice a parole
// cosa cambiare. L'IA (`ai-workout`, modo «mosse») NON riscrive i workout:
// restituisce mosse piccole che `applicaMosse` applica sulla copia, scartando
// con un motivo quelle impossibili. Design:
// docs/superpowers/specs/2026-12-06-duplica-settimana-ia-design.md
//
// Tre stati: PARTENZA (com'è andata la settimana + la frase), ATTESA (l'IA),
// ANTEPRIMA (la bozza, le mosse fatte, le scartate). La bozza vive sul
// dispositivo (`bozzaSettimana.js`) finché non si assegna: riaprendo il foglio
// si riparte da lì. Se è di un'altra settimana, o la sua settimana d'arrivo è
// già finita, prima un avviso («Continua la bozza» / «Ricomincia»).
//
// ⚠️ Niente `thinking-orbs` né `border-beam` qui (CLAUDE.md §2: si importano
// solo da CreateWorkout). L'attesa usa i `Puntini`, già condivisi.
// ⚠️ Cornice: `CorniceFoglio`, lo stile del foglio dei feedback (regola del
// committente). La X «Chiudi» e il velo chiudono e TENGONO la bozza; solo
// «Annulla» la cancella. Il tasto indietro di Android tocca il velo per primo
// (src/lib/indietroAndroid.js), quindi non cancella niente.
// 🔴 Una risposta senza `modo: 'mosse'` è la funzione VECCHIA ancora
// pubblicata: vale come un errore, copia identica e avviso.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { addDays, format, isSameMonth, parseISO, startOfDay, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Mic, Sparkles, Square, TriangleAlert } from 'lucide-react'
import { supabase } from '../supabaseClient'
import CorniceFoglio from './CorniceFoglio'
import { CustomAlert } from './CustomModals'
import { Puntini } from './Puntini'
import { useDettatura } from '../useDettatura'
import { vibraSuccesso } from '../lib/aptica'
import { categoriaDi, corsia } from '../lib/categorie'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL, RIGA } from '../lib/stiliCard'
import { vociSettimana, copiaVoci, giaOccupati } from '../lib/duplicaSettimana'
import { applicaMosse, descriviMossa } from '../lib/mosseSettimana'
import { leggiBozza, salvaBozza, cancellaBozza, assegnaSettimana } from '../lib/bozzaSettimana'
import { blocchiPerIA, fasiPerIA } from '../lib/blocchiIA'
import { gymPerIA } from '../lib/gym'
import { separaCodice } from '../lib/codiceWorkout'
import { getNormalizedBlocks } from '../lib/timerSequence'
import { trascriviDettato } from '../lib/trascrizioneCoach'
import { useIaAbilitata, FoglioIaBloccata, TESTO_IA_BLOCCATA } from '../useIaAbilitata'

const FORMATO = 'yyyy-MM-dd'
const GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
const AVVISO_IA_ASSENTE = "L'IA non ha risposto: copia senza modifiche"
const AVVISO_SOLO_LIBERI = 'Ci sono solo workout liberi: si copiano identici, l\'IA non serve'
const avvisoTroncate = (n) => `L'IA ha proposto troppe modifiche: ${n} non sono state applicate`
const AVVISO_NIENTE = "L'IA non ha trovato niente da cambiare: copia identica"

const breve = (d) => format(d, 'EEE d MMM', { locale: it })
/** «30 nov – 6 dic», «7 – 13 dic»: la settimana che comincia a `lunedi`. */
const intervallo = (lunedi) => {
  const domenica = addDays(lunedi, 6)
  return isSameMonth(lunedi, domenica)
    ? `${format(lunedi, 'd')} – ${format(domenica, 'd MMM', { locale: it })}`
    : `${format(lunedi, 'd MMM', { locale: it })} – ${format(domenica, 'd MMM', { locale: it })}`
}
// Quanto avanti si può copiare una settimana (07/12/2026, richiesta del committente:
// «non mi fa scegliere in che settimana»). Tre mesi bastano a una programmazione.
const SETTIMANE_MASSIME = 12
const SETTIMANA_MS = 7 * 24 * 60 * 60 * 1000
/** Il lunedì d'arrivo di una bozza: `aLunedi`, o la settimana dopo per le bozze di prima della scelta. */
const arrivoDi = (bozza) => bozza.aLunedi ? parseISO(bozza.aLunedi) : addDays(parseISO(bozza.daLunedi), 7)

/**
 * La bozza salvata va detta prima di mostrarla? Sì se è di un'altra settimana
 * (prima si mostrava in silenzio, e comandava la sua) o se la sua settimana
 * d'arrivo è già finita (la domenica è prima di oggi): assegnarla scriverebbe
 * workout nel passato. → `null`, o `{ bozza, scaduta }`.
 */
function bozzaDaDire(bozza, lunedi, oggi) {
  if (!bozza?.daLunedi) return null
  const domenicaArrivo = addDays(arrivoDi(bozza), 6)
  const scaduta = startOfDay(domenicaArrivo) < startOfDay(oggi)
  if (!scaduta && bozza.daLunedi === format(lunedi, FORMATO)) return null
  return { bozza, scaduta }
}

/** «Fatto · RPE 7 · "ultime due a fatica"», «Saltato», «—». */
function testoEsecuzione({ stato, rpe, gradimento, note } = {}) {
  if (stato === 'saltato') return 'Saltato'
  if (stato !== 'fatto') return '—'
  const nota = (note || '').trim().replace(/\s+/g, ' ')
  return [
    'Fatto',
    rpe != null ? `RPE ${rpe}` : null,
    gradimento === 'si' ? 'Piaciuto' : gradimento === 'no' ? 'Non piaciuto' : null,
    nota ? `"${nota.length > 80 ? `${nota.slice(0, 79)}…` : nota}"` : null,
  ].filter(Boolean).join(' · ')
}

/** Il contenuto di un workout come lo legge l'IA: le parti senza id. Custom → null. */
function contenutoPerIA(sections) {
  const s = sections || {}
  const cat = categoriaDi(s)
  // Hyrox: lo stesso ripiego sul formato vecchio di `applicaMosse` (gli indici devono coincidere).
  if (cat === 'Hyrox') return { cat, contenuto: blocchiPerIA(Array.isArray(s.blocks) ? s.blocks : getNormalizedBlocks({ sections: s })) }
  if (cat === 'Running') return { cat, contenuto: fasiPerIA(s.steps || []) }
  if (cat === 'Gym') return { cat, contenuto: gymPerIA(s.gym || []) }
  return null
}

/**
 * La settimana per `ai-workout`. `seduta` solo nei giorni con più workout,
 * numerata come `voceDi` di mosseSettimana.js: l'ordine delle voci di quel
 * giorno nella bozza, workout liberi compresi (che però non si mandano).
 */
function settimanaPerIA(bozza) {
  const perGiorno = {}
  for (const v of bozza) perGiorno[v.giorno] = (perGiorno[v.giorno] || 0) + 1
  const visti = {}
  const fuori = []
  for (const v of bozza) {
    const seduta = visti[v.giorno] || 0
    visti[v.giorno] = seduta + 1
    const c = contenutoPerIA(v.sections)
    if (!c) continue
    fuori.push({
      giorno: v.giorno,
      ...(perGiorno[v.giorno] > 1 ? { seduta } : {}),
      categoria: c.cat,
      contenuto: c.contenuto,
    })
  }
  return fuori
}

function FoglioDuplicaSettimanaInterno({ athleteId, nome, assegnazioni = [], lunedi, onChiudi, onAssegnata, laterale = false, oggi }) {
  const navigate = useNavigate()
  const location = useLocation()
  // Una bozza di un'altra settimana, o scaduta, non si apre da sola: prima l'avviso.
  const [salvata] = useState(() => {
    const b = leggiBozza(athleteId)
    return { bozza: b, avviso: bozzaDaDire(b, lunedi, oggi || new Date()) }
  })
  const [avvisoBozza, setAvvisoBozza] = useState(salvata.avviso)
  const [bozza, setBozza] = useState(salvata.avviso ? null : salvata.bozza)
  const [stato, setStato] = useState(salvata.avviso ? 'bozzaAltra' : salvata.bozza ? 'anteprima' : 'partenza')
  const [frase, setFrase] = useState('')
  const [avvisoVoce, setAvvisoVoce] = useState(null)
  const [assegnando, setAssegnando] = useState(false)
  const [alert, setAlert] = useState(null)
  const giro = useRef(0)
  // Smontato (pagina cambiata, foglio tolto) = ogni risposta in volo non conta più.
  useEffect(() => () => { giro.current++ }, [])

  // Con una bozza salvata comanda la sua settimana, non quella del calendario.
  const chiaveInizio = bozza?.daLunedi || format(lunedi, FORMATO)
  const inizio = useMemo(() => parseISO(chiaveInizio), [chiaveInizio])
  const righe = useMemo(
    // Il segnaposto del Centro non è un allenamento del coach: non si copia.
    () => (assegnazioni || []).filter(r => !r?.workouts?.sections?.segnapostoCentro),
    [assegnazioni])
  const voci = useMemo(() => vociSettimana(righe, inizio), [righe, inizio])

  // La settimana d'arrivo la sceglie il coach: si parte dalla settimana dopo,
  // mai prima della settimana in corso (copiare nel passato non serve) né sulla
  // settimana di partenza. `scelta` = settimane dopo la partenza.
  const [oggiFisso] = useState(() => oggi || new Date())
  const minimo = Math.max(1, Math.round((startOfWeek(oggiFisso, { weekStartsOn: 1 }) - startOfDay(inizio)) / SETTIMANA_MS))
  const [scelta, setScelta] = useState(null)
  const settimane = Math.min(Math.max(scelta ?? minimo, minimo), Math.max(minimo, SETTIMANE_MASSIME))
  const chiaveArrivo = format(bozza ? arrivoDi(bozza) : addDays(inizio, 7 * settimane), FORMATO)
  const arrivo = useMemo(() => parseISO(chiaveArrivo), [chiaveArrivo])
  const occupati = useMemo(() => giaOccupati(righe, arrivo), [righe, arrivo])
  // «questa settimana», «la settimana prossima», «fra 3 settimane»: contato da oggi, non dalla partenza.
  const daOggi = Math.round((arrivo - startOfWeek(oggiFisso, { weekStartsOn: 1 })) / SETTIMANA_MS)
  const quando = daOggi <= 0 ? 'questa settimana' : daOggi === 1 ? 'la settimana prossima' : `fra ${daOggi} settimane`

  const dettatura = useDettatura({
    trascrivi: trascriviDettato,
    onTesto: (t) => setFrase(f => (f.trim() ? `${f.trim()} ${t}` : t)),
    onErrore: setAvvisoVoce,
  })

  const mostra = (nuova) => {
    salvaBozza(athleteId, nuova)
    setBozza(nuova)
    setStato('anteprima')
  }

  const prepara = async () => {
    const copia = copiaVoci(voci, settimane)
    const base = { daLunedi: format(inizio, FORMATO), aLunedi: format(addDays(inizio, 7 * settimane), FORMATO), fatte: [], scartate: [], troncate: 0, avvisi: [] }
    const testo = frase.trim()
    if (!testo) return mostra({ ...base, voci: copia })
    const settimana = settimanaPerIA(copia)
    if (settimana.length === 0) return mostra({ ...base, voci: copia, avvisi: [AVVISO_SOLO_LIBERI] })

    const mio = ++giro.current
    setStato('attesa')
    let risposta = null
    let nonAbilitata = false
    try {
      const { data, error } = await supabase.functions.invoke('ai-workout', { body: { modo: 'mosse', prompt: testo, settimana } })
      if (!error && data?.modo === 'mosse' && Array.isArray(data.mosse)) risposta = data
      else {
        console.warn('Duplica settimana: risposta IA non usabile', error || data)
        // Il 403 del server (profilo non abilitato) ha la sua frase.
        let corpo = data?.error
        try { corpo = corpo || (await error?.context?.json?.())?.error } catch { /* resta il generico */ }
        nonAbilitata = /ia_non_abilitata/.test(String(corpo || ''))
      }
    } catch (e) {
      console.warn('Duplica settimana: IA irraggiungibile', e)
    }
    // Annullato, o foglio chiuso mentre l'IA pensava: la risposta non conta.
    if (mio !== giro.current) return
    if (!risposta) return mostra({ ...base, voci: copia, avvisi: [nonAbilitata ? TESTO_IA_BLOCCATA : AVVISO_IA_ASSENTE] })

    const esito = applicaMosse(copia, risposta.mosse)
    const troncate = Number(risposta.troncate) > 0 ? Number(risposta.troncate) : 0
    // Una frase che non diventa nessuna mossa non passa in silenzio.
    const niente = esito.fatte.length === 0 && esito.scartate.length === 0 && !troncate
    mostra({
      ...base,
      voci: esito.bozza,
      // Le descrizioni si fanno sulla copia PRIMA delle mosse: gli indici parlano di quella.
      fatte: esito.fatte.map(mossa => ({ mossa, testo: descriviMossa(mossa, copia) })),
      scartate: esito.scartate.map(({ mossa, motivo }) => ({ mossa, motivo, testo: descriviMossa(mossa, copia) })),
      troncate,
      avvisi: troncate ? [avvisoTroncate(troncate)] : niente ? [AVVISO_NIENTE] : [],
    })
  }

  const annullaAttesa = () => { giro.current++; setStato('partenza') }
  const chiudi = () => { giro.current++; onChiudi?.() }

  const annullaBozza = () => {
    cancellaBozza(athleteId)
    chiudi()
  }

  const continuaBozza = () => {
    setBozza(avvisoBozza.bozza)
    setAvvisoBozza(null)
    setStato('anteprima')
  }

  // Cancella la bozza vecchia e riparte dalla settimana toccata nel calendario.
  const ricomincia = () => {
    cancellaBozza(athleteId)
    setAvvisoBozza(null)
    setBozza(null)
    setScelta(null)
    setStato('partenza')
  }

  /** «Togli»: la voce esce dalla bozza (salvata). Le altre restano col loro indice nuovo. */
  const togli = (indice) => {
    const nuova = { ...bozza, voci: (bozza.voci || []).filter((_, k) => k !== indice) }
    salvaBozza(athleteId, nuova)
    setBozza(nuova)
  }

  const ritocca = (indice) => {
    salvaBozza(athleteId, bozza)
    // Al ritorno dal builder (navigate(-1)) la scheda riapre il foglio: lo
    // dice questa voce della cronologia, non una memoria in più. La scheda lo
    // consuma appena riapre. ⚠️ Non sulla prima voce (`key === 'default'`, pagina
    // aperta da un link): il replace le darebbe una chiave e `useIndietro`
    // tornerebbe fuori dall'app invece che a /athletes.
    if (location.key !== 'default') {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...(location.state || {}), duplicaSettimana: athleteId } })
    }
    navigate(`/create?bozza_settimana=${encodeURIComponent(athleteId)}&voce=${indice}`)
  }

  const assegna = async () => {
    if (assegnando || !bozza?.voci?.length) return
    setAssegnando(true)
    let esito
    try {
      esito = await assegnaSettimana(supabase, athleteId, bozza.voci)
    } catch (e) {
      esito = { creati: 0, errori: [e?.message || 'errore'], rimaste: bozza.voci }
    }
    setAssegnando(false)
    const prima = bozza.voci[0]?.data || null
    if (esito.errori.length === 0) {
      vibraSuccesso()
      onAssegnata?.({ creati: esito.creati, data: prima })
      chiudi()
      return
    }
    if (esito.creati > 0) onAssegnata?.({ creati: esito.creati, data: prima })
    // Nella bozza restano solo le voci non riuscite: un nuovo tentativo non duplica le altre.
    const restante = leggiBozza(athleteId) || { ...bozza, voci: esito.rimaste || [] }
    setBozza(restante)
    setAlert({
      title: esito.creati > 0 ? 'Settimana assegnata a metà' : 'Settimana non assegnata',
      message: `${esito.creati > 0 ? `${esito.creati} assegnati. ` : ''}Non riusciti:\n${esito.errori.join('\n')}\nRestano in bozza: puoi riprovare.`,
      type: 'error',
    })
  }

  const sottotitolo = `dal ${breve(inizio)} al ${breve(addDays(inizio, 6))} → ${intervallo(arrivo)}`
  const microfonoMuto = dettatura.inAscolto && !dettatura.haSentito && dettatura.secondi >= 4

  return (<>
    {/* L'alert fuori dal foglio: dentro, il `transform` dell'entrata farebbe da riferimento al suo `fixed`. */}
    {alert && createPortal(<CustomAlert info={alert} onClose={() => setAlert(null)} />, document.body)}
    {/* `onInizioChiusura`: la risposta dell'IA che arriva durante l'uscita animata non conta.
        `bloccata`: mentre assegna niente chiude, come «Annulla». */}
    <CorniceFoglio titolo="Duplica settimana" sottotitolo={sottotitolo} laterale={laterale} onChiudi={chiudi}
      onInizioChiusura={() => { giro.current++ }} bloccata={assegnando}>
      {stato === 'partenza' && (
        <div className="flex flex-col gap-4">
          {voci.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-white/[.12] px-6 py-7 text-center">
              <p className="text-gray-300 font-bold text-sm">Niente da copiare in questa settimana</p>
              <p className="mt-1 text-[13px] text-muted">Le gare non si copiano.</p>
            </div>
          ) : (<>
            <section aria-label={nome ? `Com'è andata la settimana di ${nome}` : "Com'è andata la settimana"}>
              <p className={`${LABEL} mb-2`}>Com'è andata</p>
              <ul className="flex flex-col gap-2">
                {voci.map((v, i) => {
                  const c = corsia(categoriaDi(v.sections))
                  return (
                    <li key={`${v.data}-${i}`} className={`${RIGA} px-3.5 py-2.5`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[12px] font-bold text-muted w-[78px] shrink-0 capitalize">{breve(parseISO(v.data))}</span>
                        <span className="text-[14px] font-bold text-white truncate">{separaCodice(v.titolo || '').nome || 'Senza titolo'}</span>
                        <span className={`ml-auto shrink-0 text-[11px] font-bold ${c.txt}`}>{c.etichetta}</span>
                      </div>
                      <p className={`mt-0.5 pl-[86px] text-[12.5px] leading-snug ${v.esecuzione.stato === 'saltato' ? 'text-orange-400' : 'text-gray-400'}`}>
                        {testoEsecuzione(v.esecuzione)}
                      </p>
                      {/* Allenamento libero dell'atleta: il contenuto è nella sua nota, copiato sarebbe vuoto. */}
                      {v.siCopia === false && (
                        <p className="mt-0.5 pl-[86px] text-[12px] text-muted">Non si copia</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>

            <div role="group" aria-label="Settimana di arrivo" className="flex flex-col gap-2">
              <p className={LABEL}>Dove la copio</p>
              <div className={`${RIGA} flex items-center gap-2 px-2 py-2`}>
                <button type="button" aria-label="Settimana precedente" disabled={settimane <= minimo}
                  onClick={() => setScelta(settimane - 1)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/[.06] disabled:opacity-30 disabled:hover:bg-transparent transition">
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <div className="flex-1 min-w-0 text-center">
                  <p className="text-[15px] font-extrabold text-white">{intervallo(arrivo)}</p>
                  <p className="text-[12px] font-semibold text-muted">{quando}</p>
                </div>
                <button type="button" aria-label="Settimana successiva" disabled={settimane >= Math.max(minimo, SETTIMANE_MASSIME)}
                  onClick={() => setScelta(settimane + 1)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/[.06] disabled:opacity-30 disabled:hover:bg-transparent transition">
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="duplica-frase" className={LABEL}>Cosa cambiare</label>
              {dettatura.inAscolto ? (
                <div className="flex flex-col gap-2 rounded-2xl bg-[#111] border border-ia/40 p-3">
                  <p className="text-[13px] text-gray-300" role="status">
                    {dettatura.provvisorio || (dettatura.livello > 0.22 ? 'Ti sento…' : 'Parla pure…')}
                  </p>
                  {microfonoMuto && (
                    <p className="text-[12.5px] text-orange-400">Non arriva nessun suono: parla più vicino al microfono.</p>
                  )}
                  <button type="button" onClick={dettatura.ferma}
                    className="min-h-11 rounded-xl bg-ia text-white text-[14px] font-black flex items-center justify-center gap-2">
                    <Square size={14} fill="currentColor" aria-hidden="true" /> Ho finito
                  </button>
                </div>
              ) : dettatura.trascrivendo ? (
                <div className="min-h-12 flex items-center gap-3 text-[13.5px] text-muted" role="status">
                  <Puntini colore="bg-ia" /> Ascolto la registrazione…
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <textarea id="duplica-frase" aria-label="Cosa cambiare" value={frase} onChange={e => setFrase(e.target.value)} rows={3}
                    placeholder="Es. +10% di intensità, mercoledì la slitta diventa burpees"
                    className="flex-1 min-w-0 px-3.5 py-3 rounded-2xl bg-[#111] border border-[#333] text-[15px] text-white
                               placeholder-gray-600 resize-none focus:outline-none focus:border-ia/60" />
                  <button type="button" onClick={() => { setAvvisoVoce(null); dettatura.avvia() }} aria-label="Detta la modifica"
                    className="w-11 h-11 rounded-full bg-ia text-white flex items-center justify-center shrink-0
                               shadow-[0_10px_20px_-8px_rgba(168,85,247,.6)]">
                    <Mic size={19} aria-hidden="true" />
                  </button>
                </div>
              )}
              {avvisoVoce && <p className="text-[12.5px] text-orange-400 leading-snug" role="alert">{avvisoVoce}</p>}
              <p className="text-[12.5px] text-muted leading-snug">
                Vuoto = copia identica. L'IA cambia solo quello che chiedi; quello che non si può fare te lo dico.
              </p>
            </div>

            <button type="button" onClick={prepara} disabled={dettatura.inAscolto || dettatura.trascrivendo}
              className={`${BOTTONE_BRAND} w-full disabled:opacity-50`}>
              Prepara la bozza
            </button>
          </>)}
        </div>
      )}

      {stato === 'bozzaAltra' && avvisoBozza && (
        <AvvisoBozza {...avvisoBozza} onContinua={continuaBozza} onRicomincia={ricomincia} />
      )}

      {stato === 'attesa' && (
        <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
          <span className="w-12 h-12 rounded-full bg-ia/15 border border-ia/30 flex items-center justify-center text-ia">
            <Sparkles size={22} aria-hidden="true" />
          </span>
          <div className="flex items-center gap-3 text-[14px] font-bold text-gray-200">
            <Puntini colore="bg-ia" /> Sto preparando la settimana…
          </div>
          <button type="button" onClick={annullaAttesa} className={`${BOTTONE_QUIETO} w-full max-w-[240px]`}>Annulla</button>
        </div>
      )}

      {stato === 'anteprima' && bozza && (
        <Anteprima bozza={bozza} occupati={occupati} assegnando={assegnando}
          onRitocca={ritocca} onTogli={togli} onAssegna={assegna} onAnnulla={annullaBozza} />
      )}

    </CorniceFoglio>
  </>)
}

/** La bozza salvata è di un'altra settimana, o scaduta: si sceglie prima di vederla. */
function AvvisoBozza({ bozza, scaduta, onContinua, onRicomincia }) {
  const arrivo = arrivoDi(bozza)
  const settimana = `dal ${breve(arrivo)} al ${breve(addDays(arrivo, 6))}`
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
        <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {scaduta
            ? `La bozza salvata era per la settimana ${settimana}, già passata: non si può più assegnare.`
            : `C'è una bozza salvata per un'altra settimana: ${settimana}.`}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        {!scaduta && (
          <button type="button" onClick={onContinua} className={`${BOTTONE_BRAND} w-full`}>Continua la bozza</button>
        )}
        <button type="button" onClick={onRicomincia} className={`${scaduta ? BOTTONE_BRAND : BOTTONE_QUIETO} w-full`}>Ricomincia</button>
      </div>
    </div>
  )
}

function Anteprima({ bozza, occupati, assegnando, onRitocca, onTogli, onAssegna, onAnnulla }) {
  const voci = bozza.voci || []
  const avvisi = bozza.avvisi || []
  const fatte = bozza.fatte || []
  const scartate = bozza.scartate || []
  // L'avviso del giorno già occupato va sulla prima voce di quel giorno, una volta.
  const giorniVisti = new Set()

  return (
    <div className="flex flex-col gap-4">
      {avvisi.map(a => (
        <p key={a} className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
          <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" /><span>{a}</span>
        </p>
      ))}

      <section aria-label="La settimana nuova">
        <p className={`${LABEL} mb-2`}>In bozza</p>
        {voci.length === 0 ? (
          <p className="text-[13px] text-muted">Niente da assegnare.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {voci.map((v, i) => {
              const c = corsia(categoriaDi(v.sections))
              const primoDelGiorno = !giorniVisti.has(v.giorno)
              giorniVisti.add(v.giorno)
              const gia = primoDelGiorno ? occupati[v.giorno] : 0
              return (
                <li key={`${v.data}-${i}`} className={`${RIGA} px-3.5 py-2.5`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12px] font-bold text-muted w-[78px] shrink-0 capitalize">{breve(parseISO(v.data))}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-bold text-white truncate">{v.nome || 'Titolo automatico'}</span>
                      <span className={`block text-[11px] font-bold ${c.txt}`}>{c.etichetta}</span>
                    </span>
                    <button type="button" onClick={() => onRitocca(i)} disabled={assegnando} aria-label={`Ritocca ${v.nome || 'il workout'}`}
                      className="shrink-0 px-3 py-1.5 rounded-xl bg-white/[.07] border border-white/[.12] text-[12.5px] font-bold text-white hover:border-white/25 disabled:opacity-50">
                      Ritocca
                    </button>
                    <button type="button" onClick={() => onTogli(i)} disabled={assegnando} aria-label={`Togli ${v.nome || 'il workout'}`}
                      className="shrink-0 px-3 py-1.5 rounded-xl border border-white/[.12] text-[12.5px] font-bold text-gray-400 hover:text-red-400 hover:border-red-500/40 disabled:opacity-50">
                      Togli
                    </button>
                  </div>
                  {gia > 0 && (
                    <p className="mt-1 pl-[86px] text-[12px] text-orange-400">{`${GIORNI[v.giorno]} ha già ${gia} workout`}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {fatte.length > 0 && (
        <section aria-label="Modifiche fatte">
          <p className={`${LABEL} mb-2`}>Modifiche fatte</p>
          <ul className="flex flex-col gap-1.5">
            {fatte.map((f, i) => (
              <li key={i} className="text-[13px] text-gray-200 leading-snug flex gap-2">
                <span className="text-green-400" aria-hidden="true">✓</span><span>{f.testo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {scartate.length > 0 && (
        <section aria-label="Modifiche non fatte" className="rounded-2xl bg-red-500/[.06] border border-red-500/25 px-3.5 py-3">
          {/* Non `LABEL`: il suo `text-muted` e un altro colore sono la stessa proprietà (CLAUDE.md §9). */}
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-red-300 mb-2">Modifiche non fatte</p>
          <ul className="flex flex-col gap-1.5">
            {scartate.map((s, i) => (
              <li key={i} className="text-[13px] text-gray-200 leading-snug">
                {s.testo}<span className="text-gray-400"> — {s.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-2 pt-1">
        <button type="button" onClick={onAssegna} disabled={assegnando || voci.length === 0}
          className={`${BOTTONE_BRAND} w-full disabled:opacity-50`}>
          {assegnando ? 'Assegno…' : 'Assegna settimana'}
        </button>
        <button type="button" onClick={onAnnulla} disabled={assegnando} className={`${BOTTONE_QUIETO} w-full`}>Annulla</button>
      </div>
    </div>
  )
}

// Registrazione aperta (spec §8): con l'IA non ancora abilitata il foglio non
// si apre, si apre quello che lo spiega. Nessuna chiamata di rete.
export default function FoglioDuplicaSettimana(props) {
  const { abilitata } = useIaAbilitata()
  if (abilitata === false) return <FoglioIaBloccata onChiudi={props.onChiudi} laterale={props.laterale} />
  return <FoglioDuplicaSettimanaInterno {...props} />
}
