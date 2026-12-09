// «Vuoi farti seguire da …?» — il foglio con cui un atleta GIÀ iscritto si
// collega a un coach dopo (registrazione aperta, spec 2026-12-09 §6).
//
// Ci si arriva da tre strade: il link d'invito aperto con l'app e l'account
// (App.jsx, `codiceCoachInAttesa`), `EntraCentro` quando il codice non è di un
// centro, e la riga «Hai un codice del coach?» del profilo (qui senza codice:
// si scrive nelle caselle).
//
// La cornice è quella dei fogli dei feedback (CorniceFoglio, X con
// aria-label="Chiudi", il tasto indietro di Android la trova).
//
// ⚠️ `onChiudi` si chiama SEMPRE, a collegamento fatto, annullato o rifiutato.
// Con `{ tieniCodice: true }` quando il codice non è stato giudicato (rete
// giù, funzione non ancora nel database): chi chiama NON deve cancellare quello
// tenuto sul dispositivo, che altrimenti si perderebbe senza un colpa dell'utente.
// ⚠️ La chiamata `collegaCoach` è una sola anche con il doppio tocco: ogni
// «collegato» avvisa il coach, e due avvisi per un tocco sono rumore.

import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import CorniceFoglio from './CorniceFoglio'
import { CaselleCodice } from './LoginUI'
import { leggiCodiceCoach, collegaCoach } from '../lib/iscrizione'
import { leggiMioCoach } from '../lib/coach'
import { normalizzaCodice, codiceCompleto } from '../lib/codiceInvito'
import { vibraSuccesso, vibraErrore } from '../lib/aptica'

const BASE = 'w-full rounded-2xl p-3.5 font-bold text-[15px] transition disabled:opacity-50'
const Primario = (p) => <button type="button" {...p} className={`${BASE} bg-brand text-black font-extrabold hover:brightness-110`} />
const Secondario = (p) => <button type="button" {...p} className={`${BASE} bg-surface2 border border-[#383838] text-white hover:bg-[#333]`} />
const Nome = ({ children }) => <b className="text-white">{children}</b>

const unisci = (nomi) => (nomi.length > 1 ? `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}` : nomi[0] || 'un coach')

export default function FoglioCollegaCoach({ codice: codiceIniziale = '', onChiudi, onCollegato }) {
  const { user } = useAuth() || {}
  const [codice, setCodice] = useState(codiceIniziale)
  // undefined = in lettura; altrimenti l'oggetto di `leggiCodiceCoach`, o un
  // `{ stato: 'senza_codice' }` quando il foglio parte dal profilo.
  const [lettura, setLettura] = useState(codiceIniziale ? undefined : { stato: 'senza_codice' })
  // `lettura === undefined` = in lettura: la cornice c'è, dentro c'è «Un attimo…».
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState(null)
  const inCorso = useRef(false)
  // Il campo del codice: dopo «non valido» ci torna il fuoco (e la tastiera),
  // perché la lettura lo smonta («Un attimo…») e lo rimonta senza (T11-b).
  const campoRef = useRef(null)

  const leggi = useCallback(async (c) => {
    setLettura(undefined)
    setErrore(null)
    const r = await leggiCodiceCoach(supabase, c)
    setLettura(r)
  }, [])

  useEffect(() => {
    // Lettura al montaggio: la risposta arriva dopo, mai dentro l'effetto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (codiceIniziale) leggi(codiceIniziale)
  }, [codiceIniziale, leggi])

  const stato = lettura?.stato
  // `chiusa`: il server ha chiuso i collegamenti (interruttore spento): il codice
  // non è stato giudicato, si tiene per quando riapre.
  const tieni = stato === 'errore' || stato === 'assente' || stato === 'chiusa' || errore === 'rete'

  useEffect(() => {
    if (stato === 'non_valido') campoRef.current?.focus()
  }, [stato, lettura])

  // Chiusura senza collegamento: se il codice non è stato giudicato (rete,
  // funzione assente) si chiede di tenerlo.
  const fine = useCallback(
    () => onChiudi?.(tieni ? { tieniCodice: true } : undefined),
    [onChiudi, tieni],
  )

  // La funzione non c'è ancora nel database: come se il foglio non esistesse.
  useEffect(() => { if (stato === 'assente') fine() }, [stato, fine])

  if (stato === 'assente') return null

  const collega = async (sostituisci) => {
    if (inCorso.current) return
    inCorso.current = true
    setOccupato(true)
    setErrore(null)
    try {
      const r = await collegaCoach(supabase, codice, sostituisci)
      if (r.esito === 'collegato') {
        vibraSuccesso()
        // La risposta vecchia di «mio-coach» (senza coach) va rimpiazzata.
        if (user?.id) await leggiMioCoach(supabase, user.id).catch(() => {})
        onCollegato?.(r.coachId)
        // ⚠️ Senza argomenti, non `fine`: `fine` ha in mano lo stato del
        // render in cui è nato, e dopo un «Sì» fallito dirà «tieni il codice».
        onChiudi?.()
        return
      }
      if (r.esito === 'senza_profilo') { onChiudi?.(); return }
      // Il server dice `gia_seguito` quando il coach DI QUESTO codice ti segue già.
      if (r.esito === 'gia_seguito') { setLettura({ ...lettura, stato: 'gia_mio' }); return }
      vibraErrore()
      if (r.esito === 'non_valido') setLettura({ stato: 'non_valido' })
      else if (r.esito === 'staff') setLettura({ stato: 'staff' })
      else if (r.esito === 'chiusa') setLettura({ stato: 'chiusa' })
      else setErrore('rete')
    } finally {
      inCorso.current = false
      setOccupato(false)
    }
  }

  const riscritto = (testo) => {
    const c = normalizzaCodice(testo)
    setCodice(c)
    if (codiceCompleto(c)) leggi(c)
  }

  const coach = lettura?.coach ? <Nome>{lettura.coach}</Nome> : <Nome>questo coach</Nome>
  const nonRiuscito = errore && (
    <p role="alert" className="text-[13px] text-red-400">Non sono riuscito a collegarti. Controlla la connessione e riprova.</p>
  )

  const corpo = (chiudi) => {
    const Annulla = <Secondario onClick={chiudi} disabled={occupato}>Annulla</Secondario>
    if (stato === undefined) return <p className="text-[15px] text-gray-400">Un attimo…</p>
    if (stato === 'libero') {
      return (
        <>
          <p className="text-[15px] text-gray-300">Vuoi farti seguire da {coach}?</p>
          {nonRiuscito}
          <Primario onClick={() => collega(false)} disabled={occupato}>Sì</Primario>
          {Annulla}
        </>
      )
    }
    if (stato === 'gia_seguito') {
      return (
        <>
          <p className="text-[15px] text-gray-300">Sei già seguito da <Nome>{unisci(lettura.attuali || [])}</Nome>. Vuoi tenere anche {coach} o passare a lui?</p>
          {nonRiuscito}
          <Primario onClick={() => collega(false)} disabled={occupato}>Tieni tutti e due</Primario>
          <Secondario onClick={() => collega(true)} disabled={occupato}>Passa a {lettura.coach || 'questo coach'}</Secondario>
          {Annulla}
        </>
      )
    }
    if (stato === 'gia_mio') {
      return (
        <>
          <p className="text-[15px] text-gray-300">{coach} ti segue già.</p>
          <Primario onClick={chiudi}>Chiudi</Primario>
        </>
      )
    }
    if (stato === 'staff') {
      return (
        <>
          <p className="text-[15px] text-gray-300">I link d'invito sono per gli atleti: da coach non ti servono.</p>
          <Primario onClick={chiudi}>Chiudi</Primario>
        </>
      )
    }
    if (stato === 'chiusa') {
      return (
        <>
          <p role="alert" className="text-[15px] text-gray-300">I collegamenti ai coach sono chiusi in questo momento. Riprova più tardi.</p>
          <Primario onClick={chiudi}>Chiudi</Primario>
        </>
      )
    }
    if (stato === 'errore') {
      return (
        <>
          <p role="alert" className="text-[15px] text-gray-300">Non riesco a leggere l'invito. Controlla la connessione e riprova.</p>
          <Primario onClick={() => leggi(codice)}>Riprova</Primario>
          {Annulla}
        </>
      )
    }
    // `non_valido` o `senza_codice` (dal profilo): si scrive il codice.
    return (
      <>
        {stato === 'non_valido' && (
          <p role="alert" className="text-[13px] text-red-400">Questo codice non è valido. Controllalo e riscrivilo.</p>
        )}
        <CaselleCodice valore={codice} onChange={riscritto} errore={stato === 'non_valido'} campoRef={campoRef} />
        {Annulla}
      </>
    )
  }

  // La cornice resta montata durante le letture (niente animazione e battito
  // a ogni «Riprova» o a ogni codice completato).
  return (
    <CorniceFoglio titolo="Collegati a un coach" onChiudi={fine} bloccata={occupato}>
      {(chiudi) => <div className="flex flex-col gap-3">{corpo(chiudi)}</div>}
    </CorniceFoglio>
  )
}
