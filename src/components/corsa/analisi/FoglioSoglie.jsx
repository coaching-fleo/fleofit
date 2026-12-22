// «Soglie» (spec 2026-12-21-analisi-corsa-design, «Le soglie dell'atleta»): FC
// massima, FC di soglia e passo di soglia, la stima dalle corse accanto al
// valore del coach. Campo vuoto = vale la stima.
//
// Sola presentazione: legge e salva chi lo apre (`src/lib/soglieDb.js`).
// Cornice: CorniceFoglio, lo stile dei fogli dell'app, con la X «Chiudi» che
// il tasto indietro di Android cerca.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import CorniceFoglio from '../../CorniceFoglio'
import { chiudiTastieraSuInvio } from '../../../useTastiera'
import { LIMITI_SOGLIE } from '../../../lib/soglieDb'
import { nomeAtleta } from '../../../lib/rigaAtleta'
import { vibraErrore, vibraSuccesso } from '../../../lib/aptica'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL } from '../../../lib/stiliCard'
import { testoPasso, testoTempo } from './formato'

const CAMPI = [
  { campo: 'fcMax', nome: 'FC massima', unita: 'bpm', cosa: 'Il battito più alto che raggiunge correndo.' },
  { campo: 'fcSoglia', nome: 'FC di soglia', unita: 'bpm', cosa: 'Il battito che riesce a reggere per circa un\'ora a tutta.' },
  { campo: 'passoSoglia_s', nome: 'Passo di soglia', unita: '/km', cosa: 'Il passo che tiene a quella fatica, in minuti e secondi.' },
]
const ePasso = (campo) => campo === 'passoSoglia_s'

const testoStima = (campo, valore) => (ePasso(campo) ? testoPasso(valore) : `${valore} bpm`)
const testoCampo = (campo, valore) => (valore == null ? '' : ePasso(campo) ? testoTempo(valore) : String(valore))

/**
 * Un testo scritto → numero, `null` se vuoto, `NaN` se non si capisce. Il passo
 * si legge anche senza i due punti («430»): il tastierino di iPhone non li ha.
 */
function leggiTesto(campo, testo) {
  const t = testo.trim()
  if (!t) return null
  if (!ePasso(campo)) return /^\d+$/.test(t) ? Number(t) : NaN
  const m = /^(\d{1,2})[:.,]?([0-5]\d)$/.exec(t)
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

/** I messaggi per campo, vuoto se si può salvare. */
function controlla(valori, stimate) {
  const errori = {}
  for (const { campo } of CAMPI) {
    const v = valori[campo]
    const { min, max } = LIMITI_SOGLIE[campo]
    if (v === null || (v >= min && v <= max)) continue
    if (!ePasso(campo)) errori[campo] = `Scrivi un numero intero fra ${min} e ${max}.`
    else if (Number.isNaN(v)) errori[campo] = 'Scrivi minuti e secondi, per esempio 4:30.'
    else errori[campo] = `Il passo di soglia va da ${testoTempo(min)} a ${testoTempo(max)} al km.`
  }
  if (errori.fcMax || errori.fcSoglia) return errori

  // Un campo vuoto vale la stima: la coppia si controlla con quella, o le zone
  // userebbero una soglia più alta della massima.
  const { fcMax, fcSoglia } = valori
  const maxStimata = stimate?.fcMax?.valore
  const sogliaStimata = stimate?.fcSoglia?.valore
  if (fcMax !== null && fcSoglia !== null) {
    if (fcSoglia >= fcMax) errori.fcSoglia = 'La FC di soglia deve essere più bassa della FC massima.'
  } else if (fcSoglia !== null && fcSoglia >= maxStimata) {
    errori.fcSoglia = `La FC massima stimata è ${maxStimata}: scrivi una soglia più bassa, oppure scrivi anche la massima.`
  } else if (fcMax !== null && fcMax <= sogliaStimata) {
    errori.fcMax = `La FC di soglia stimata è ${sogliaStimata}: scrivi una massima più alta, oppure scrivi anche la soglia.`
  }
  return errori
}

/** «Scritto da Federico il 21 dicembre 2026», senza nome solo la data; `null` se il coach non ha scritto valori. */
function firma(delCoach, nomeAutore) {
  if (!CAMPI.some(({ campo }) => delCoach?.[campo] != null)) return null
  const quando = new Date(delCoach.aggiornatoIl || NaN)
  const data = Number.isNaN(quando.getTime()) ? '' : ` il ${format(quando, 'd MMMM yyyy', { locale: it })}`
  if (!nomeAutore && !data) return null
  return `Scritto${nomeAutore ? ` da ${nomeAutore}` : ''}${data}`
}

function RigaSoglia({ campo, nome, unita, cosa, stima, numeroCorse, testo, errore, spento, onCambia, onFine }) {
  const corse = stima?.corse ?? numeroCorse
  const idErrore = `errore-${campo}`
  return (
    <div role="group" aria-label={nome} className="rounded-2xl bg-white/[.04] border border-white/[.08] p-4">
      <h3 className="text-[15px] font-extrabold text-white">{nome}</h3>
      <p className="mt-0.5 text-[12.5px] text-gray-400 leading-snug">{cosa}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className={LABEL}>Stima</p>
          {/* Il valore che non vale resta leggibile ma più spento. */}
          <p className={`mt-1.5 min-h-[48px] flex items-center text-[19px] font-black tabular-nums ${testo.trim() ? 'text-gray-500' : 'text-white'}`}>
            {stima ? testoStima(campo, stima.valore) : '—'}
          </p>
        </div>
        <label className="min-w-0 block">
          <span className={LABEL}>Del coach</span>
          <span className={`mt-1.5 flex items-center min-h-[48px] rounded-xl bg-[#111] border px-3 focus-within:border-brand ${errore ? 'border-red-500' : 'border-[#333]'}`}>
            <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" maxLength={6}
              aria-label={`${nome}, valore del coach`} aria-invalid={!!errore} aria-describedby={errore ? idErrore : undefined}
              value={testo} disabled={spento} placeholder={stima ? 'Usa la stima' : ePasso(campo) ? 'min:sec' : 'Vuoto'}
              onChange={e => onCambia(e.target.value)} onBlur={onFine} onKeyDown={chiudiTastieraSuInvio}
              className="w-full min-w-0 min-h-[46px] bg-transparent text-[17px] font-bold text-white tabular-nums outline-none
                         placeholder:text-[13px] placeholder:font-semibold placeholder:text-gray-500 disabled:opacity-40" />
            <span aria-hidden="true" className="shrink-0 pl-1 text-[12.5px] font-semibold text-gray-500">{unita}</span>
          </span>
        </label>
      </div>
      <p className="mt-1.5 text-[12px] text-gray-400 leading-snug">
        {!stima ? 'Servono più corse con la frequenza cardiaca per una stima.'
          : corse > 0 ? `Stimato da ${corse} ${corse === 1 ? 'corsa' : 'corse'}` : 'Stimato dalle corse'}
      </p>
      {errore && <p id={idErrore} role="alert" className="mt-1.5 text-[13px] text-red-400 leading-snug">{errore}</p>}
    </div>
  )
}

/**
 * `stimate`: da `stimaSoglie`. `delCoach`: da `leggiSoglie` (già letto: i campi
 * partono da lì all'apertura). `numeroCorse`: usato solo se una stima non dice
 * da quante corse viene. `onSalva({ fcMax, fcSoglia, passoSoglia_s })` →
 * `{ ok, errore }`, come `salvaSoglie`; se non è `ok` il foglio resta aperto
 * con quello che è scritto.
 */
export default function FoglioSoglie({ atleta, stimate, delCoach, numeroCorse, nomeAutore = null, onSalva, onChiudi }) {
  const [iniziali] = useState(() => Object.fromEntries(CAMPI.map(({ campo }) => [campo, testoCampo(campo, delCoach?.[campo])])))
  const [testi, setTesti] = useState(iniziali)
  const [errori, setErrori] = useState({})
  const [errore, setErrore] = useState(null)
  const [salvando, setSalvando] = useState(false)

  const guasto = !!delCoach?.guasto
  // Senza modifiche non si salva: il database rifirmerebbe la riga a nome di chi ha solo guardato.
  const cambiato = CAMPI.some(({ campo }) => testi[campo].trim() !== iniziali[campo])
  const scritto = firma(delCoach, nomeAutore)

  const cambia = (campo, testo) => {
    setTesti(t => ({ ...t, [campo]: testo }))
    // Le due FC si controllano insieme: toccarne una toglie il messaggio di tutte e due.
    setErrori(e => (ePasso(campo) ? { ...e, passoSoglia_s: undefined } : { passoSoglia_s: e.passoSoglia_s }))
    setErrore(null)
  }
  const riscrivi = (campo) => {
    const v = leggiTesto(campo, testi[campo])
    if (!Number.isNaN(v)) setTesti(t => ({ ...t, [campo]: testoCampo(campo, v) }))
  }

  const salva = async (chiudi) => {
    if (salvando) return
    const valori = Object.fromEntries(CAMPI.map(({ campo }) => [campo, leggiTesto(campo, testi[campo])]))
    const trovati = controlla(valori, stimate)
    setErrori(trovati)
    setErrore(null)
    if (Object.keys(trovati).length) { vibraErrore(); return }
    setSalvando(true)
    let esito
    try {
      esito = await onSalva(valori)
    } catch (e) {
      console.warn('Soglie non salvate:', e)
    }
    // Subito, non al prossimo render: finché `bloccata` è vera `chiudi` non fa niente.
    flushSync(() => setSalvando(false))
    if (!esito?.ok) {
      vibraErrore()
      setErrore(esito?.errore || 'Non sono riuscito a salvare le soglie. Controlla la connessione e riprova.')
      return
    }
    vibraSuccesso()
    chiudi()
  }

  return (
    <CorniceFoglio titolo="Soglie" sottotitolo={nomeAtleta(atleta)} onChiudi={onChiudi} bloccata={salvando} z="z-[110]">
      {(chiudi) => (
        <div className="flex flex-col gap-3">
          <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">
            Servono per calcolare le zone e la Forma. Se conosci i valori dell'atleta scrivili tu; dove lasci vuoto vale la stima.
          </p>
          {CAMPI.map(({ campo, ...resto }) => (
            <RigaSoglia key={campo} campo={campo} {...resto} stima={stimate?.[campo]} numeroCorse={numeroCorse}
              testo={testi[campo]} errore={errori[campo]} spento={guasto || salvando}
              onCambia={testo => cambia(campo, testo)} onFine={() => riscrivi(campo)} />
          ))}
          {scritto && <p className="px-1 text-[12.5px] text-gray-400">{scritto}</p>}
          {errore && <p role="alert" className="px-1 text-[13.5px] text-red-400">{errore}</p>}
          {guasto ? (
            <>
              <p className="px-1 text-[13.5px] text-orange-300 leading-relaxed">
                Non sono riuscito a leggere le soglie già scritte. Per non cancellarle, riprova quando torna la connessione.
              </p>
              <button type="button" onClick={chiudi} className={`${BOTTONE_QUIETO} w-full`}>Ho capito</button>
            </>
          ) : (
            <button type="button" onClick={() => salva(chiudi)} disabled={!cambiato || salvando}
              className={`${BOTTONE_BRAND} w-full disabled:opacity-40`}>
              {salvando ? 'Salvo…' : 'Salva'}
            </button>
          )}
        </div>
      )}
    </CorniceFoglio>
  )
}
