// FineChallenge.jsx — la schermata finale della PUSHFIT CHALLENGE sul
// telefono (e sul telecomando): il logo, il tempo enorme, la posizione in
// classifica e i parziali. È anche chi SALVA il tempo, appena compare.
//
// Regole (spec 2026-12-14, «Il timer challenge»; controller del Task 6):
//   · salvaRisultato una volta sola — anche in StrictMode, che ripete gli
//     effetti (la RPC è comunque idempotente sul tentativo);
//   · `{ inAttesa }` (rete giù allo STOP): il tempo è sul telefono, lo si dice;
//   · `{ errore }` (challenge spenta…): una riga calma, mai un alert;
//   · la classifica si legge solo a tempo salvato, e se non risponde si perde
//     solo la posizione;
//   · alla TV il nome è quello della classifica (nome o iniziali, come la
//     persona ha scelto), mai quello del profilo. La posizione va alla TV solo
//     se è QUESTO tempo a essere in classifica: sotto un tempo più lento una
//     posizione presa dal record direbbe una cosa falsa.
//   · la posizione ha il suo posto da subito («…» mentre arriva), così non
//     sposta niente quando compare; in fondo due uscite (committente,
//     14/12/2026): «Vai al workout» (la scheda) e «Classifica» (/challenge?vista=classifica, dal 15/12/2026: prima l'apertura).
//   · se la propria riga non c'è, si dice perché: fuori dalla classifica per
//     scelta (con «Rientra in classifica», che rilegge e mostra la posizione),
//     o assente per altro (tempo nascosto dallo staff…). Prima non diceva niente.
//   · con la TV, la fine e la propria chiave si ricordano in memoria
//     (fineChallengeTV.js): uscendo da qui la TV resta sul tempo, e il
//     telecomando della classifica e della scheda la ricomanda (15/12/2026).

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { STAZIONI_CHALLENGE, formatTempoChallenge, coloriParziali } from '../../lib/challenge'
import { salvaRisultato, leggiClassifica, leggiMiaScelta, salvaMiaScelta } from '../../lib/challengeDb'
import LogoChallenge from '../LogoChallenge'
import { ricordaPrimo } from '../../lib/primoDelTentativo'
import { ricordaFineTV, segnaSullaTV, statoClassificaTV } from '../../lib/fineChallengeTV'
import { BOTTONE_BRAND, BOTTONE_QUIETO } from '../../lib/stiliCard'

const MOTIVI = {
  challenge_spenta: 'la challenge non è attiva in questo momento.',
  'non autorizzato': 'questo tentativo non è tuo.',
  'non è una challenge': 'questo allenamento non è una challenge.',
  'tempo non valido': 'il tempo non è valido.',
  'parziali non validi': 'il tempo non è valido.',
  'challenge inesistente': 'la challenge non esiste più.',
  senza_assegnazione: 'questo allenamento non è assegnato a te.',
}
const motivo = (codice) => MOTIVI[codice] || 'il server non ha risposto come doveva.'

export default function FineChallenge({ tempoMs, parziali = [], sesso, athleteWorkoutId, workoutId = null, per = null, tv = false, schedaId = null, primo = null, record: recordPrima = null, utenteId, onStato, onSalvato, onChiudi, onClassifica }) {
  const stazioni = STAZIONI_CHALLENGE[sesso] || STAZIONI_CHALLENGE.uomo
  // null = sto salvando; { tipo: 'salvato'|'attesa'|'errore', … }
  const [esito, setEsito] = useState(null)
  const [mia, setMia] = useState(null)
  // La lettura della classifica: 'leggo' → 'fatta' (con o senza riga) | 'no'.
  const [lettura, setLettura] = useState('leggo')
  // La propria riga non c'è: { fuori, mostra } dalla propria scelta.
  const [assente, setAssente] = useState(null)
  const [rientrando, setRientrando] = useState(false)
  const partito = useRef(false)
  const base = useRef(null)
  // L'ultimo stato `fine` mandato alla TV (con nome e posizione, se c'erano) e la chiave della propria riga.
  const ultimoFine = useRef(null)
  const chiaveMia = useRef(null)
  // Il tasto «Classifica sulla TV»: null → 'scelta' (Solo ospiti / Globale) → 'sulTV' (Torna al tempo).
  const [tvPasso, setTvPasso] = useState(null)
  // La classifica è sulla TV adesso (specchio di tvPasso === 'sulTV', leggibile da una lettura che arriva tardi).
  const sulTV = useRef(false)
  const [mandando, setMandando] = useState(false)

  const manda = (stato) => {
    if (stato.fase === 'fine') ultimoFine.current = stato
    onStato?.(stato)
    if (tv) {
      if (stato.fase === 'fine') ricordaFineTV({ schedaId, sesso, fine: stato, chiave: chiaveMia.current ?? undefined })
      segnaSullaTV(stato.fase === 'classifica' ? stato.variante : 'tempo')
    }
  }
  // Letta tardi, con la classifica sulla TV: il telecomando di dopo rimanderà questa.
  const ricordaFine = (fine) => { if (tv) ricordaFineTV({ schedaId, fine, chiave: chiaveMia.current ?? undefined }) }

  const mandaClassifica = async (variante) => {
    if (mandando) return
    setMandando(true)
    try {
      const { righe } = await leggiClassifica(sesso)
      manda(statoClassificaTV({ righe, variante, sesso, evidenzia: chiaveMia.current }))
      sulTV.current = true
      setTvPasso('sulTV')
    } catch { /* la TV resta com'è: si può riprovare */ }
    setMandando(false)
  }

  // La propria riga in classifica: la mostra e la manda alla TV; se non c'è, chiede perché.
  const leggiPosizione = async () => {
    const { righe } = await leggiClassifica(sesso)
    const riga = (righe || []).find(x => per ? x.chiave === chiaveMia.current : x.mio)
    setLettura('fatta')
    if (riga) chiaveMia.current = riga.chiave
    if (!riga && per) return
    if (!riga) {
      const scelta = await leggiMiaScelta().catch(() => null)
      setAssente({ fuori: !!scelta?.fuori, mostra: scelta?.mostra || 'nome' })
      return
    }
    setAssente(null)
    setMia(riga)
    const fine = { ...base.current, nome: riga.nome, ...(riga.tempo_ms === tempoMs ? { posizione: riga.posizione } : {}) }
    // Letta tardi, con la classifica già sulla TV: non la si copre. Si ricorda
    // solo lo stato, che «Torna al tempo» manderà con la posizione.
    if (sulTV.current) { ultimoFine.current = fine; ricordaFine(fine) }
    else manda(fine)
  }

  const rientra = async () => {
    if (!assente || rientrando) return
    setRientrando(true)
    try {
      await salvaMiaScelta({ mostra: assente.mostra, fuori: false })
      await leggiPosizione()
    } catch { /* resta il bottone: si può riprovare */ }
    setRientrando(false)
  }

  useEffect(() => {
    if (partito.current) return
    partito.current = true
    base.current = { fase: 'fine', stazione: stazioni.length - 1, trascorsoMs: tempoMs, tempoMs, parziali, sesso, ...(primo ? { primo } : {}), ...(recordPrima ? { record: recordPrima } : {}) }
    // Il primo con cui si è confrontato, per lo sticker della storia (primoDelTentativo.js).
    if (!per) ricordaPrimo(athleteWorkoutId, primo, recordPrima)
    manda(base.current)
    ;(async () => {
      // salvaRisultato non lancia per la rete; una risposta del server senza
      // la riga attesa sì: anche quella è un «non salvato», mai un'attesa infinita.
      const r = per
        ? (!workoutId ? { errore: 'senza_assegnazione' }
          : await salvaRisultato({ uid: utenteId, workoutId, tempoMs, parziali }).catch(() => ({ errore: 'risposta' })))
        : (!athleteWorkoutId ? { errore: 'senza_assegnazione' }
          : await salvaRisultato({ uid: utenteId, athleteWorkoutId, tempoMs, parziali }).catch(() => ({ errore: 'risposta' })))
      if (r.chiave) { chiaveMia.current = r.chiave; ricordaFine(base.current) }
      // In coda il tentativo è fatto lo stesso: la scheda lo segna, così non lo
      // ripropone (un secondo STOP sovrascriverebbe il tempo in attesa).
      if (r.inAttesa) { setEsito({ tipo: 'attesa' }); setLettura('no'); onSalvato?.(tempoMs); return }
      if (r.errore) { setEsito({ tipo: 'errore', motivo: r.errore }); setLettura('no'); return }
      setEsito({ tipo: 'salvato', nuovo: r.nuovo !== false })
      // Il tempo per la scheda (che conta la durata da lì, `fatto_ms`): solo se
      // è questo. Un tentativo già salvato tiene il PRIMO tempo, che qui non c'è.
      onSalvato?.(r.nuovo !== false ? tempoMs : null)
      try {
        await leggiPosizione()
      } catch { setLettura('no') /* classifica non raggiungibile: niente posizione, il tempo resta */ }
    })()
    // Una volta sola, all'arrivo: i valori sono quelli dello STOP e non cambiano.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const record = mia && mia.tempo_ms !== tempoMs ? mia.tempo_ms : null
  // Fucsia se batte il primo in classifica, se no verde o giallo contro il mio record: come in corsa.
  const colori = coloriParziali(parziali, primo, recordPrima)

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Risultato della challenge"
      className="fixed inset-0 z-[200] bg-[#0B0B0B] text-white flex flex-col items-center text-center px-6
                 pt-[calc(var(--margine-alto)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] overflow-y-auto modal-transition">
      <div className="flex justify-center"><LogoChallenge altezza={32} /></div>
      <span className="mt-4 px-3 py-1 rounded-full bg-white/[.07] border border-white/[.12] text-[12px] font-bold uppercase tracking-[.14em] text-gray-200">
        {sesso === 'donna' ? 'Donne' : 'Uomini'}
      </span>

      <div className="flex-1 flex flex-col items-center justify-center py-6">
        {per && <p className="mb-1 text-[16px] font-black text-white">Prova di {per.nome}</p>}
        <p className="text-[13px] font-bold uppercase tracking-[.14em] text-muted">{per ? 'Il tempo' : 'Il tuo tempo'}</p>
        <p aria-label="Il tuo tempo" className="mt-2 text-[min(80px,19vw)] font-black tracking-tighter leading-none tabular-nums text-brand">
          {formatTempoChallenge(tempoMs)}
        </p>
        {(mia || lettura === 'leggo') && (
          <p aria-label="Posizione in classifica" aria-busy={!mia} className="mt-5 flex items-baseline gap-2">
            <span className={`text-[44px] font-black leading-none tabular-nums ${mia ? 'text-white' : 'text-gray-600 animate-pulse'}`}>
              {mia ? `${mia.posizione}°` : '…'}
            </span>
            <span className="text-[16px] font-bold text-gray-300">in classifica</span>
          </p>
        )}
        {!per && !mia && assente && (
          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="text-[14px] font-semibold text-gray-300 max-w-xs">
              {assente.fuori ? 'Sei fuori dalla classifica: il tuo tempo non compare.' : 'Il tuo tempo non compare in classifica.'}
            </p>
            {assente.fuori && (
              <button type="button" onClick={rientra} disabled={rientrando}
                className="px-5 min-h-[44px] rounded-full bg-white/[.07] border border-white/[.12] text-[14px] font-bold text-white transition active:scale-[.98] disabled:opacity-50">
                Rientra in classifica
              </button>
            )}
          </div>
        )}
        {record != null && (
          <p className="mt-2 text-[14px] font-semibold text-gray-400">Il tuo record: <b className="text-gray-200 tabular-nums">{formatTempoChallenge(record)}</b></p>
        )}
        <p role="status" className="mt-4 min-h-[1.25rem] text-[14px] font-medium text-gray-400 max-w-xs">
          {esito == null ? 'Salvo il tempo…'
            : esito.tipo === 'attesa' ? "Tempo salvato sul telefono, lo mandiamo appena c'è rete"
            : esito.tipo === 'errore' ? `Tempo non salvato: ${motivo(esito.motivo)}`
            : esito.nuovo ? '' : 'Questo tentativo era già salvato: resta il tempo di allora.'}
        </p>
      </div>

      <ol aria-label="Parziali" className="w-full max-w-sm flex flex-col gap-2 mb-6">
        {stazioni.map((s, i) => (
          <li key={s.nome} className="flex items-center justify-between rounded-2xl bg-white/[.04] border border-white/[.07] px-4 py-3">
            <span className="text-[15px] font-bold text-gray-200">{s.nome}</span>
            <span className={`text-[15px] font-black tabular-nums ${colori[i] ? '' : 'text-white'}`}
              style={colori[i] ? { color: colori[i] } : undefined}>{parziali[i] != null ? formatTempoChallenge(parziali[i]) : '—'}</span>
          </li>
        ))}
      </ol>

      {tv && esito?.tipo === 'salvato' && (
        <div className="w-full max-w-sm flex gap-3 mb-3 shrink-0">
          {tvPasso === 'scelta' ? (
            <>
              <button type="button" disabled={mandando} onClick={() => mandaClassifica('ospiti')} className={BOTTONE_QUIETO}>Solo ospiti</button>
              <button type="button" disabled={mandando} onClick={() => mandaClassifica('globale')} className={BOTTONE_QUIETO}>Globale</button>
            </>
          ) : tvPasso === 'sulTV' ? (
            <button type="button" onClick={() => { if (ultimoFine.current) manda(ultimoFine.current); sulTV.current = false; setTvPasso(null) }} className={BOTTONE_QUIETO}>Torna al tempo</button>
          ) : (
            <button type="button" onClick={() => setTvPasso('scelta')} className={BOTTONE_QUIETO}>Classifica sulla TV</button>
          )}
        </div>
      )}
      <div className="w-full max-w-sm flex gap-3 shrink-0">
        <button type="button" onClick={onChiudi} className={BOTTONE_QUIETO}>Vai al workout</button>
        <button type="button" onClick={onClassifica ?? onChiudi} className={BOTTONE_BRAND}>Classifica</button>
      </div>
    </div>,
    document.body,
  )
}
