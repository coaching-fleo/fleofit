// FoglioPreparaWorkout.jsx — «Prepara workout con IA» (08/12/2026).
//
// Il coach descrive in una frase più workout con i loro giorni («martedì Hyrox
// con 1000 m di SkiErg, giovedì una corsa facile»); UNA richiesta a
// `ai-workout` (modo `piu`) li prepara in bozza, lui li controlla e li assegna.
// Design: docs/superpowers/specs/2026-12-08-prepara-workout-ia-design.md
//
// Gemello di FoglioDuplicaSettimana, di cui riusa la struttura: PARTENZA (la
// frase), ATTESA (l'IA, `giro` per le risposte in volo), ANTEPRIMA (la bozza,
// gli avvisi, le scartate col motivo). La bozza vive sul dispositivo
// (`bozzaWorkout.js`) finché non si assegna; riaprendo si riparte da lì. Una
// bozza con tutte le date passate non si assegna più: solo «Ricomincia».
//
// ⚠️ Niente `thinking-orbs` né `border-beam` qui (CLAUDE.md §2): `Puntini`.
// ⚠️ Cornice: `CorniceFoglio`, lo stile del foglio dei feedback (regola del
// committente). La X e il velo chiudono e TENGONO la bozza; solo «Annulla» la
// cancella. Il tasto indietro di Android tocca il velo, quindi non cancella.
// 🔴 Un errore (rete, risposta illeggibile, zero workout) torna alla frase,
// intatta, con un CustomAlert, e NON scrive nessuna bozza (Review Focus 3).
// 🔴 Una risposta senza `modo: 'piu'` è la funzione VECCHIA ancora pubblicata:
// vale come un errore, non come un workout.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Mic, Sparkles, Square, TriangleAlert } from 'lucide-react'
import { supabase } from '../supabaseClient'
import CorniceFoglio from './CorniceFoglio'
import CustomDatePicker from './CustomDatePicker'
import { CustomAlert } from './CustomModals'
import { Puntini } from './Puntini'
import { useDettatura } from '../useDettatura'
import { vibraSuccesso } from '../lib/aptica'
import { categoriaDi, corsia } from '../lib/categorie'
import { coloreCategoria, conVelo } from '../lib/colori'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL, RIGA } from '../lib/stiliCard'
import { anteprimaSeduta } from '../lib/anteprimaSeduta'
import { testoMinuti } from '../lib/durataLibera'
import { vociDaRisposta, tuttoDallIA, occupatiPerData, limitiData } from '../lib/preparaWorkout'
import { mancantiNelWorkout } from '../lib/controlloFrase'
import { generaTitolo } from '../lib/workoutTitle'
import { codiceWorkout } from '../lib/codiceWorkout'
import { leggiBozzaWorkout, salvaBozzaWorkout, cancellaBozzaWorkout, DEPOSITO_WORKOUT } from '../lib/bozzaWorkout'
import { assegnaSettimana } from '../lib/bozzaSettimana'
import { trascriviDettato } from '../lib/trascrizioneCoach'
import { useIaAbilitata, FoglioIaBloccata, testoErroreIA } from '../useIaAbilitata'

const FORMATO = 'yyyy-MM-dd'
const NON_ATTIVA = 'La preparazione di più workout non è ancora attiva sul server.'
const ILLEGGIBILE = "L'IA ha risposto in un formato illeggibile: riprova."
/** Quante righe del riassunto per workout prima del «+N». */
const RIGHE_RIASSUNTO = 4

const lungo = (data) => format(parseISO(data), 'EEEE d MMMM', { locale: it })
const ordina = (voci) => [...voci].sort((a, b) => String(a.data).localeCompare(String(b.data)))

/** `supabase.functions.invoke('ai-workout')`, con il messaggio del server se c'è. */
async function invocaVera(body) {
  const { data, error } = await supabase.functions.invoke('ai-workout', { body })
  if (error) {
    // FunctionsHttpError: il messaggio del server sta nella Response di `context`
    // (lo stesso schema di Settings.jsx e useDispositivi.jsx).
    let messaggio = null
    try { messaggio = (await error.context?.json?.())?.error ?? null } catch { /* resta il generico */ }
    throw new Error(testoErroreIA(messaggio) || "L'IA non ha risposto: controlla la rete e riprova.")
  }
  return data
}

/** I servizi di rete, iniettabili: i test non vanno in rete. */
const SERVIZI = { invoca: invocaVera, trascrivi: trascriviDettato }

/** Zero workout preparati: il perché, riga per riga. */
function messaggioSenzaVoci({ scartate, avvisi }) {
  return [
    "L'IA non ha preparato nessun workout.",
    ...scartate.map(s => (s.frase ? `«${s.frase}»: ${s.motivo}` : s.motivo)),
    ...avvisi,
  ].join('\n')
}

/**
 * Da dove riparte il foglio. Una bozza salvata si mostra, ma prima si dice se
 * è tutta nel passato (`scaduta`: solo «Ricomincia») o se arriva una richiesta
 * nuova dalla ricerca diversa da quella della bozza (`bozzaAltra`: perderla in
 * silenzio, o ignorare la richiesta, sarebbe peggio).
 */
function partenzaDi(bozza, fraseIniziale, minimo) {
  // Tutte le voci tolte con «Togli»: non c'è niente da mostrare, si riparte dalla frase.
  if (!bozza || !Array.isArray(bozza.voci) || bozza.voci.length === 0) return 'partenza'
  if (bozza.voci.length > 0 && bozza.voci.every(v => v.data < minimo)) return 'scaduta'
  const nuova = (fraseIniziale || '').trim()
  if (nuova && nuova !== (bozza.frase || '').trim()) return 'bozzaAltra'
  return 'anteprima'
}

function FoglioPreparaWorkoutInterno({ athleteId, nome, assegnazioni = [], fraseIniziale = '', onChiudi, onAssegnata, laterale = false, oggi, servizi }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { invoca, trascrivi } = { ...SERVIZI, ...servizi }
  const [oggiFisso] = useState(() => oggi || new Date())
  const limiti = useMemo(() => limitiData(oggiFisso), [oggiFisso])
  const [iniziale] = useState(() => {
    const b = leggiBozzaWorkout(athleteId)
    const stato = partenzaDi(b, fraseIniziale, limitiData(oggi || new Date()).minimo)
    return { bozza: stato === 'partenza' ? null : b, stato }
  })
  const [bozza, setBozza] = useState(iniziale.bozza)
  const [stato, setStato] = useState(iniziale.stato)
  const [frase, setFrase] = useState(fraseIniziale || '')
  const [avvisoVoce, setAvvisoVoce] = useState(null)
  const [assegnando, setAssegnando] = useState(false)
  const [alert, setAlert] = useState(null)
  const giro = useRef(0)
  // Smontato (pagina cambiata, foglio tolto) = ogni risposta in volo non conta più.
  useEffect(() => () => { giro.current++ }, [])

  const occupati = useMemo(() => occupatiPerData(assegnazioni), [assegnazioni])

  const dettatura = useDettatura({
    trascrivi,
    onTesto: (t) => setFrase(f => (f.trim() ? `${f.trim()} ${t}` : t)),
    onErrore: setAvvisoVoce,
  })

  const salva = (nuova) => {
    salvaBozzaWorkout(athleteId, nuova)
    setBozza(nuova)
  }

  const prepara = async () => {
    const testo = frase.trim()
    if (!testo) return
    const mio = ++giro.current
    setStato('attesa')
    let esito
    try {
      const data = await invoca({ modo: 'piu', prompt: testo, oggi: format(oggiFisso, FORMATO) })
      if (data?.error) throw new Error(data.error)
      if (data?.modo !== 'piu') throw new Error(NON_ATTIVA)
      if (!Array.isArray(data.workout)) throw new Error(ILLEGGIBILE)
      esito = vociDaRisposta(data, oggiFisso)
      if (esito.voci.length === 0) throw new Error(messaggioSenzaVoci(esito))
    } catch (e) {
      // Annullato, o foglio chiuso mentre l'IA pensava: neanche l'errore conta.
      if (mio !== giro.current) return
      console.warn('Prepara workout: risposta IA non usabile', e)
      setStato('partenza')
      setAlert({ title: 'Workout non preparati', message: e?.message || ILLEGGIBILE, type: 'error' })
      return
    }
    if (mio !== giro.current) return
    // `creata` cambia a ogni «Prepara»: il builder (Ritocca) se ne accorge.
    salva({ frase: testo, creata: new Date().toISOString(), voci: esito.voci, avvisi: esito.avvisi, scartate: esito.scartate })
    setStato('anteprima')
  }

  const annullaAttesa = () => { giro.current++; setStato('partenza') }
  const chiudi = () => { giro.current++; onChiudi?.() }

  const annullaBozza = () => {
    cancellaBozzaWorkout(athleteId)
    chiudi()
  }

  // Cancella la bozza e riparte dalla frase: quella nuova se c'è, se no quella della bozza.
  const ricomincia = () => {
    const nuova = (fraseIniziale || '').trim()
    cancellaBozzaWorkout(athleteId)
    setFrase(nuova ? fraseIniziale : (bozza?.frase || ''))
    setBozza(null)
    setStato('partenza')
  }

  /** «Togli»: la voce esce dalla bozza (salvata). */
  const togli = (indice) => salva({ ...bozza, voci: (bozza.voci || []).filter((_, k) => k !== indice) })

  /** Il giorno cambiato a mano: non è più quello dell'IA, e la lista si riordina. */
  const cambiaData = (indice, data) => {
    if (!data || data < limiti.minimo || data > limiti.massimo) {
      setAlert({
        title: 'Giorno non valido',
        message: `Scegli un giorno fra oggi e ${lungo(limiti.massimo)}.`,
        type: 'error',
      })
      return
    }
    const voci = (bozza.voci || []).map((v, k) => (k === indice ? { ...v, data, giornoDaIA: false } : v))
    salva({ ...bozza, voci: ordina(voci) })
  }

  const ritocca = (indice) => {
    salvaBozzaWorkout(athleteId, bozza)
    // Al ritorno dal builder (navigate(-1)) la scheda riapre il foglio: lo dice
    // questa voce della cronologia, come in Duplica (`duplicaSettimana`).
    // ⚠️ Non sulla prima voce (`key === 'default'`, pagina aperta da un link):
    // il replace le darebbe una chiave e `useIndietro` uscirebbe dall'app.
    if (location.key !== 'default') {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...(location.state || {}), preparaWorkout: athleteId } })
    }
    navigate(`/create?bozza_workout=${encodeURIComponent(athleteId)}&voce=${indice}`)
  }

  const assegna = async () => {
    if (assegnando || !bozza?.voci?.length) return
    setAssegnando(true)
    let esito
    try {
      esito = await assegnaSettimana(supabase, athleteId, bozza.voci, DEPOSITO_WORKOUT)
    } catch (e) {
      esito = { creati: 0, errori: [e?.message || 'errore'], rimaste: bozza.voci }
    }
    setAssegnando(false)
    const prima = bozza.voci[0]?.data || null
    if (esito.errori.length === 0) {
      vibraSuccesso()
      onAssegnata?.({ creati: esito.creati, errori: [], data: prima })
      chiudi()
      return
    }
    if (esito.creati > 0) onAssegnata?.({ creati: esito.creati, errori: esito.errori, data: prima })
    // Nella bozza restano solo le voci non riuscite: un nuovo tentativo non duplica le altre.
    setBozza(leggiBozzaWorkout(athleteId) || { ...bozza, voci: esito.rimaste || [] })
    setAlert({
      title: esito.creati > 0 ? 'Workout assegnati a metà' : 'Workout non assegnati',
      message: `${esito.creati > 0 ? `${esito.creati} assegnati. ` : ''}Non riusciti:\n${esito.errori.join('\n')}\nRestano in bozza: puoi riprovare.`,
      type: 'error',
    })
  }

  const microfonoMuto = dettatura.inAscolto && !dettatura.haSentito && dettatura.secondi >= 4

  return (<>
    {/* L'alert fuori dal foglio: dentro, il `transform` dell'entrata farebbe da riferimento al suo `fixed`. */}
    {alert && createPortal(<CustomAlert info={alert} onClose={() => setAlert(null)} />, document.body)}
    {/* `onInizioChiusura`: la risposta dell'IA che arriva durante l'uscita animata non conta.
        `bloccata`: mentre assegna niente chiude, come «Annulla». */}
    <CorniceFoglio titolo="Prepara workout" sottotitolo={nome ? `per ${nome}` : undefined} laterale={laterale}
      onChiudi={chiudi} onInizioChiusura={() => { giro.current++ }} bloccata={assegnando}>
      {stato === 'partenza' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="prepara-frase" className={LABEL}>Cosa preparare</label>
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
                <textarea id="prepara-frase" aria-label="Cosa preparare" value={frase} onChange={e => setFrase(e.target.value)} rows={4}
                  placeholder="Es. martedì Hyrox con 1000 m di SkiErg, giovedì una corsa facile"
                  className="flex-1 min-w-0 px-3.5 py-3 rounded-2xl bg-[#111] border border-[#333] text-[15px] text-white
                             placeholder-gray-600 resize-none focus:outline-none focus:border-ia/60" />
                <button type="button" onClick={() => { setAvvisoVoce(null); dettatura.avvia() }} aria-label="Detta i workout"
                  className="w-11 h-11 rounded-full bg-ia text-white flex items-center justify-center shrink-0
                             shadow-[0_10px_20px_-8px_rgba(168,85,247,.6)]">
                  <Mic size={19} aria-hidden="true" />
                </button>
              </div>
            )}
            {avvisoVoce && <p className="text-[12.5px] text-orange-400 leading-snug" role="alert">{avvisoVoce}</p>}
            <p className="text-[12.5px] text-muted leading-snug">Quello che dici si copia com'è, il resto lo completa l'IA</p>
          </div>

          <button type="button" onClick={prepara} disabled={!frase.trim() || dettatura.inAscolto || dettatura.trascrivendo}
            className={`${BOTTONE_BRAND} w-full disabled:opacity-50`}>
            Prepara
          </button>
        </div>
      )}

      {(stato === 'scaduta' || stato === 'bozzaAltra') && bozza && (
        <AvvisoBozza scaduta={stato === 'scaduta'} bozza={bozza}
          onContinua={() => setStato('anteprima')} onRicomincia={ricomincia} />
      )}

      {stato === 'attesa' && (
        <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
          <span className="w-12 h-12 rounded-full bg-ia/15 border border-ia/30 flex items-center justify-center text-ia">
            <Sparkles size={22} aria-hidden="true" />
          </span>
          <div className="flex items-center gap-3 text-[14px] font-bold text-gray-200">
            <Puntini colore="bg-ia" /> Sto preparando i workout…
          </div>
          <button type="button" onClick={annullaAttesa} className={`${BOTTONE_QUIETO} w-full max-w-[240px]`}>Annulla</button>
        </div>
      )}

      {stato === 'anteprima' && bozza && (
        <Anteprima bozza={bozza} occupati={occupati} limiti={limiti} assegnando={assegnando}
          onData={cambiaData} onRitocca={ritocca} onTogli={togli} onAssegna={assegna} onAnnulla={annullaBozza} />
      )}
    </CorniceFoglio>
  </>)
}

/** La bozza salvata è tutta nel passato, o arriva una richiesta nuova: si sceglie prima di vederla. */
function AvvisoBozza({ bozza, scaduta, onContinua, onRicomincia }) {
  const frase = (bozza.frase || '').trim()
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
        <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {scaduta
            ? 'I workout della bozza salvata sono tutti in giorni già passati: non si possono più assegnare.'
            : `C'è già una bozza${frase ? ` da «${frase.length > 80 ? `${frase.slice(0, 79)}…` : frase}»` : ''}: la continui o ricominci con la richiesta nuova?`}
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

/** La pillola della categoria, coi colori di `colori.js`. */
function Pillola({ categoria }) {
  const colore = coloreCategoria(categoria)
  return (
    <span className="shrink-0 px-2 py-0.5 rounded-full border text-[11px] font-bold"
      style={{ color: colore, backgroundColor: conVelo(colore, 0.1), borderColor: conVelo(colore, 0.3) }}>
      {corsia(categoria).etichetta}
    </span>
  )
}

/** Cosa c'è dentro: le righe di `anteprimaSeduta` (la stessa del foglio «In allenamento oggi»), o la descrizione del Custom. */
function Riassunto({ voce }) {
  if (categoriaDi(voce.sections) === 'Custom') {
    const testo = (voce.coachNotes || '').trim()
    return testo ? <p className="mt-1.5 text-[12.5px] text-gray-300 leading-snug line-clamp-3 whitespace-pre-line">{testo}</p> : null
  }
  const { righe, minuti } = anteprimaSeduta(voce.sections)
  if (righe.length === 0) return null
  const resto = righe.length - RIGHE_RIASSUNTO
  return (
    <div className="mt-1.5 flex flex-col gap-0.5 text-[12.5px] leading-snug text-gray-300">
      {righe.slice(0, RIGHE_RIASSUNTO).map((r, k) => (
        <p key={k} className="truncate">
          <span className="font-bold text-gray-200">{r.titolo}</span>
          {[r.sotto, r.esercizi].filter(Boolean).map(t => ` · ${t}`).join('')}
        </p>
      ))}
      {(resto > 0 || minuti != null) && (
        <p className="text-muted">{[resto > 0 ? `+${resto}` : null, minuti != null ? `≈ ${testoMinuti(minuti)}` : null].filter(Boolean).join(' · ')}</p>
      )}
    </div>
  )
}

const CARTA_AVVISO = 'rounded-[18px] bg-orange-500/[.06] border border-orange-500/30 shadow-[inset_0_1px_0_rgba(255,255,255,.05)]'

function Anteprima({ bozza, occupati, limiti, assegnando, onData, onRitocca, onTogli, onAssegna, onAnnulla }) {
  const voci = bozza.voci || []
  const avvisi = bozza.avvisi || []
  const scartate = bozza.scartate || []
  const passate = voci.some(v => v.data < limiti.minimo)
  // L'avviso del giorno già occupato (database) va sulla prima voce di quel giorno, una volta.
  const giorniVisti = new Set()
  // Le voci della bozza per giorno: due nello stesso giorno si dicono su ognuna (09/12/2026).
  const perGiorno = {}
  for (const v of voci) perGiorno[v.data] = (perGiorno[v.data] || 0) + 1

  return (
    <div className="flex flex-col gap-4">
      {/* Chiave per posizione: due avvisi possono dire la stessa cosa. */}
      {avvisi.map((a, k) => (
        <p key={k} className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
          <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" /><span>{a}</span>
        </p>
      ))}

      {scartate.length > 0 && (
        <section aria-label="Non preparati" className="rounded-2xl bg-red-500/[.06] border border-red-500/25 px-3.5 py-3">
          {/* Non `LABEL`: il suo `text-muted` e un altro colore sono la stessa proprietà (CLAUDE.md §9). */}
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-red-300 mb-2">Non preparati</p>
          <ul className="flex flex-col gap-1.5">
            {scartate.map((s, i) => (
              <li key={i} className="text-[13px] text-gray-200 leading-snug">
                {s.frase ? `«${s.frase}»` : 'Un workout'}<span className="text-gray-400"> — {s.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="I workout in bozza">
        <p className={`${LABEL} mb-2`}>In bozza</p>
        {voci.length === 0 ? (
          <p className="text-[13px] text-muted">Niente da assegnare.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {voci.map((v, i) => {
              const categoria = categoriaDi(v.sections)
              // Il titolo che verrà salvato (`assegnaSettimana`): il nome col suo
              // codice, o senza nome «Allenamento libero · giorno». Calcolato qui,
              // così segue il giorno cambiato e il workout ritoccato.
              const nomeVoce = (v.nome || '').trim()
              const titolo = nomeVoce || generaTitolo(v.data)
              const codice = nomeVoce ? codiceWorkout({
                category: v.sections?.category, blocks: v.sections?.blocks, steps: v.sections?.steps,
                gym: v.sections?.gym, intensity: v.sections?.intensity,
              }) : ''
              // Etichette distinte anche per due voci con lo stesso nome.
              const quale = `${titolo} (${i + 1} di ${voci.length})`
              const primoDelGiorno = !giorniVisti.has(v.data)
              giorniVisti.add(v.data)
              const gia = primoDelGiorno ? occupati[v.data] || 0 : 0
              const altre = perGiorno[v.data] - 1
              const passato = v.data < limiti.minimo
              // Dato derivato, mai quello salvato: dopo «Ritocca» guarda il workout nuovo.
              const mancanti = mancantiNelWorkout(v.frase, v.sections, v.coachNotes)
              const avviso = passato || mancanti.length > 0
              const tutto = tuttoDallIA(v.frase)
              return (
                <li key={`${v.data}-${i}`} aria-label={`Workout ${titolo}`} className={`${avviso ? CARTA_AVVISO : RIGA} px-3.5 py-3`}>
                  <CustomDatePicker date={v.data} onChange={(d) => onData(i, d)} ariaLabel={`Cambia il giorno di ${quale}`}
                    className="text-[13px] gap-2 -mx-0.5 px-0.5 py-0.5 rounded-lg hover:bg-white/[.04] disabled:opacity-50" />
                  <div className="mt-1.5 flex items-center gap-2 min-w-0">
                    <Pillola categoria={categoria} />
                    <span className="min-w-0 truncate text-[14.5px] font-bold text-white">{titolo}</span>
                    {codice && <span className="shrink-0 text-[12px] font-bold text-muted">{codice}</span>}
                  </div>
                  <Riassunto voce={v} />

                  <ul className="mt-1.5 flex flex-col gap-0.5 text-[12px] leading-snug text-ia">
                    {/* «Tutto dall'IA» si aggiunge, non sostituisce: le aggiunte restano sempre visibili. */}
                    {tutto && <li>✨ tutto dall'IA</li>}
                    {(v.aggiunte || []).map((a, k) => <li key={k}>{`✨ aggiunto dall'IA: ${a}`}</li>)}
                    {v.giornoDaIA && <li>✨ giorno scelto dall'IA</li>}
                  </ul>

                  {mancanti.length > 0 && (
                    <p className="mt-2 flex items-start gap-2 rounded-xl bg-orange-500/10 border border-orange-500/25 px-3 py-2 text-[12.5px] text-orange-300 leading-snug">
                      <TriangleAlert size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{`Non ritrovo nel workout: ${mancanti.join(', ')}`}</span>
                    </p>
                  )}
                  {passato && <p className="mt-1.5 text-[12px] text-orange-400">Giorno già passato: cambialo o toglilo</p>}
                  {gia > 0 && <p className="mt-1.5 text-[12px] text-orange-400">{`Già ${gia} workout quel giorno`}</p>}
                  {altre > 0 && (
                    <p className="mt-1.5 text-[12px] text-orange-400">
                      {`Stesso giorno di ${altre === 1 ? 'un altro workout' : `altri ${altre} workout`} della bozza`}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center gap-2 justify-end">
                    <button type="button" onClick={() => onRitocca(i)} disabled={assegnando} aria-label={`Ritocca ${quale}`}
                      className="px-3 py-1.5 rounded-xl bg-white/[.07] border border-white/[.12] text-[12.5px] font-bold text-white hover:border-white/25 disabled:opacity-50">
                      Ritocca
                    </button>
                    <button type="button" onClick={() => onTogli(i)} disabled={assegnando} aria-label={`Togli ${quale}`}
                      className="px-3 py-1.5 rounded-xl border border-white/[.12] text-[12.5px] font-bold text-gray-400 hover:text-red-400 hover:border-red-500/40 disabled:opacity-50">
                      Togli
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-2 pt-1">
        <button type="button" onClick={onAssegna} disabled={assegnando || voci.length === 0 || passate}
          className={`${BOTTONE_BRAND} w-full disabled:opacity-50`}>
          {assegnando ? 'Assegno…' : `Assegna ${voci.length} workout`}
        </button>
        <button type="button" onClick={onAnnulla} disabled={assegnando} className={`${BOTTONE_QUIETO} w-full`}>Annulla</button>
      </div>
    </div>
  )
}

// Registrazione aperta (spec §8): con l'IA non ancora abilitata il foglio non
// si apre, si apre quello che lo spiega. Nessuna chiamata di rete.
export default function FoglioPreparaWorkout(props) {
  const { abilitata } = useIaAbilitata()
  if (abilitata === false) return <FoglioIaBloccata onChiudi={props.onChiudi} laterale={props.laterale} />
  return <FoglioPreparaWorkoutInterno {...props} />
}
