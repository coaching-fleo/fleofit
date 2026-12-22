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
function controlla(valori) {
  const errori = {}
  for (const { campo } of CAMPI) {
    const v = valori[campo]
    const { min, max } = LIMITI_SOGLIE[campo]
    if (v === null || (v >= min && v <= max)) continue
    if (!ePasso(campo)) errori[campo] = `Scrivi un numero intero fra ${min} e ${max}.`
    else if (Number.isNaN(v)) errori[campo] = 'Scrivi minuti e secondi, per esempio 4:30.'
    else errori[campo] = `Il passo di soglia va da ${testoTempo(min)} a ${testoTempo(max)} al km.`
  }
  // Come il `check` della tabella: solo se le ha scritte tutte e due il coach.
  const { fcMax, fcSoglia } = valori
  if (!errori.fcMax && !errori.fcSoglia && fcMax !== null && fcSoglia !== null && fcSoglia >= fcMax) {
    errori.fcSoglia = 'La FC di soglia deve essere più bassa della FC massima.'
  }
  return errori
}

/**
 * Una FC del coach che non torna con la stima dell'altra: si dice, ma non ferma
 * il salvataggio. La massima stimata è solo il picco più alto delle ultime 12
 * settimane, bassa per chi corre piano: può avere ragione il coach.
 */
function noteStime({ fcMax, fcSoglia }, stimate) {
  const nei = (campo, v) => v !== null && v >= LIMITI_SOGLIE[campo].min && v <= LIMITI_SOGLIE[campo].max
  const maxStimata = stimate?.fcMax?.valore
  const sogliaStimata = stimate?.fcSoglia?.valore
  if (fcMax === null && nei('fcSoglia', fcSoglia) && fcSoglia >= maxStimata) {
    return { fcSoglia: `Le corse danno una FC massima di ${maxStimata}: se conosci quella vera, scrivi anche la massima.` }
  }
  if (fcSoglia === null && nei('fcMax', fcMax) && fcMax <= sogliaStimata) {
    return { fcMax: `Le corse danno una FC di soglia di ${sogliaStimata}: se conosci quella vera, scrivi anche la soglia.` }
  }
  return {}
}

/** «Scritto da Federico il 21 dicembre 2026», senza nome solo la data; `null` se il coach non ha scritto valori. */
function firma(delCoach, nomeAutore) {
  if (!CAMPI.some(({ campo }) => delCoach?.[campo] != null)) return null
  const quando = new Date(delCoach.aggiornatoIl || NaN)
  const data = Number.isNaN(quando.getTime()) ? '' : ` il ${format(quando, 'd MMMM yyyy', { locale: it })}`
  if (!nomeAutore && !data) return null
  return `Scritto${nomeAutore ? ` da ${nomeAutore}` : ''}${data}`
}

const testiDi = (delCoach) => Object.fromEntries(CAMPI.map(({ campo }) => [campo, testoCampo(campo, delCoach?.[campo])]))

function RigaSoglia({ campo, nome, unita, cosa, stima, numeroCorse, testo, errore, nota, spento, onCambia, onFine }) {
  const corse = stima?.corse ?? numeroCorse
  const idErrore = `errore-${campo}`
  const idNota = `nota-${campo}`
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
          <span className={`block ${LABEL}`}>Del coach</span>
          <span className={`mt-1.5 flex items-center min-h-[48px] rounded-xl bg-[#111] border px-3 focus-within:border-brand ${errore ? 'border-red-500' : 'border-[#333]'}`}>
            <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" maxLength={6}
              aria-label={`${nome}, valore del coach`} aria-invalid={!!errore} aria-describedby={errore ? idErrore : nota ? idNota : undefined}
              value={testo} disabled={spento} placeholder={stima ? 'Usa la stima' : ePasso(campo) ? 'min:sec' : 'Vuoto'}
              onChange={e => onCambia(e.target.value)} onBlur={onFine} onKeyDown={chiudiTastieraSuInvio}
              className="w-full min-w-0 min-h-[46px] bg-transparent text-[17px] font-bold text-white tabular-nums outline-none
                         placeholder:text-[13px] placeholder:font-semibold placeholder:text-gray-500 disabled:opacity-40" />
            <span aria-hidden="true" className="shrink-0 pl-1 text-[12.5px] font-semibold text-gray-500">{unita}</span>
          </span>
        </label>
      </div>
      <p className="mt-1.5 text-[12px] text-gray-400 leading-snug">
        {!stima ? 'Per una stima servono più corse con la frequenza cardiaca, sia facili sia intense.'
          : corse > 0 ? `Stimato da ${corse} ${corse === 1 ? 'corsa' : 'corse'}` : 'Stimato dalle corse'}
      </p>
      {errore && <p id={idErrore} role="alert" className="mt-1.5 text-[13px] text-red-400 leading-snug">{errore}</p>}
      {nota && !errore && <p id={idNota} className="mt-1.5 text-[12.5px] text-gray-300 leading-snug">{nota}</p>}
    </div>
  )
}

/**
 * `stimate`: da `stimaSoglie`. `delCoach`: da `leggiSoglie` (già letto: i campi
 * partono da lì all'apertura). `numeroCorse`: usato solo se una stima non dice
 * da quante corse viene. `onSalva({ fcMax, fcSoglia, passoSoglia_s })` →
 * `{ ok, errore }`, come `salvaSoglie`; se non è `ok` il foglio resta aperto
 * con quello che è scritto. `onRiprova()`: rilegge `delCoach` se la lettura era fallita.
 */
export default function FoglioSoglie({ atleta, stimate, delCoach, numeroCorse, nomeAutore = null, onSalva, onRiprova, onChiudi }) {
  const [iniziali, setIniziali] = useState(() => testiDi(delCoach))
  const [testi, setTesti] = useState(iniziali)
  const [errori, setErrori] = useState({})
  const [errore, setErrore] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [salvato, setSalvato] = useState(false) // il foglio sta uscendo: niente si salva più

  const guasto = !!delCoach?.guasto
  const [eraGuasto, setEraGuasto] = useState(guasto)
  const [rileggendo, setRileggendo] = useState(false)
  // Rilette: i campi, finora spenti e vuoti, prendono i valori del coach.
  if (eraGuasto !== guasto) {
    setEraGuasto(guasto)
    setIniziali(testiDi(delCoach))
    setTesti(testiDi(delCoach))
  }
  // Senza modifiche non si salva: il database rifirmerebbe la riga a nome di chi ha solo guardato.
  const cambiato = CAMPI.some(({ campo }) => testi[campo].trim() !== iniziali[campo])
  const valori = Object.fromEntries(CAMPI.map(({ campo }) => [campo, leggiTesto(campo, testi[campo])]))
  const note = noteStime(valori, stimate)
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

  const riprova = async () => {
    setRileggendo(true)
    await onRiprova()
    setRileggendo(false)
  }

  const salva = async (chiudi) => {
    if (salvando || salvato) return
    const trovati = controlla(valori)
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
    flushSync(() => { setSalvando(false); setSalvato(!!esito?.ok) })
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
              testo={testi[campo]} errore={errori[campo]} nota={note[campo]} spento={guasto || salvando || salvato}
              onCambia={testo => cambia(campo, testo)} onFine={() => riscrivi(campo)} />
          ))}
          {scritto && <p className="px-1 text-[12.5px] text-gray-400">{scritto}</p>}
          {errore && <p role="alert" className="px-1 text-[13.5px] text-red-400">{errore}</p>}
          {guasto ? (
            <>
              <p className="px-1 text-[13.5px] text-orange-300 leading-relaxed">
                Non sono riuscito a leggere le soglie già scritte. Per non cancellarle, riprova quando torna la connessione.
              </p>
              <button type="button" onClick={riprova} disabled={rileggendo} className={`${BOTTONE_BRAND} w-full disabled:opacity-40`}>
                {rileggendo ? 'Rileggo…' : 'Riprova'}
              </button>
              <button type="button" onClick={chiudi} className={`${BOTTONE_QUIETO} w-full`}>Ho capito</button>
            </>
          ) : (
            <button type="button" onClick={() => salva(chiudi)} disabled={!cambiato || salvando || salvato}
              className={`${BOTTONE_BRAND} w-full disabled:opacity-40`}>
              {salvando ? 'Salvo…' : 'Salva'}
            </button>
          )}
        </div>
      )}
    </CorniceFoglio>
  )
}
