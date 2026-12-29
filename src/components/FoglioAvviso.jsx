// FoglioAvviso — «Avviso dell'app» (10/12/2026): l'admin scrive una notifica
// firmata PUSHFIT, non dal coach, che arriva a TUTTI (atleti e staff).
// Stesso aspetto di FoglioSegnalazione (schermo intero, «Annulla» in alto).
// Chi spedisce è `onInvia(testo, { prova, id })`, che arriva da Settings e
// chiama `send-reminders` col modo `avviso` (supabase/functions/send-reminders/avviso.ts).
//
// ⚠️ L'id dell'avviso nasce all'apertura e resta lo stesso per «Riprova»: il
// server salta chi ha già la notifica, quindi un secondo tentativo non la
// rimanda. Cambiare il testo dopo un errore NON cambia l'id: chi l'ha già
// ricevuta tiene la versione di prima.
// ⚠️ Il tasto indietro di Android cerca «Annulla»/«Chiudi» nel testo dei bottoni.

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Send, BellRing, X } from 'lucide-react'
import { useScorrimentoBloccato } from '../useBottomSheet'
import { useFoglioSullaTastiera } from '../useTastiera'
import { CustomConfirm } from './CustomModals'
import { vibraSuccesso, vibraErrore } from '../lib/aptica'
import { LABEL, VETRO } from '../lib/stiliCard'
import { NOME_APP } from '../lib/marchio'
import { esitoProva } from '../lib/messaggiCoach'

const MAX = 2000
const nuovoId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36)

export default function FoglioAvviso({ onChiudi, onInvia }) {
  useScorrimentoBloccato()
  useFoglioSullaTastiera()
  const [testo, setTesto] = useState('')
  const [conferma, setConferma] = useState(null)
  const [occupato, setOccupato] = useState(null) // 'prova' | 'invio' | null
  const [esito, setEsito] = useState(null) // { errore, testo }
  const [inviato, setInviato] = useState(false)
  const idRef = useRef(nuovoId())
  const inVolo = useRef(false)

  const pulito = testo.trim()
  const valido = pulito.length >= 1 && pulito.length <= MAX

  const manda = async (prova) => {
    if (inVolo.current || !valido) return
    inVolo.current = true
    setOccupato(prova ? 'prova' : 'invio')
    setEsito(null)
    try {
      // La prova ha un id suo: non deve far saltare a chi manda l'avviso vero.
      const r = await onInvia(pulito, { prova, id: prova ? nuovoId() : idRef.current })
      vibraSuccesso()
      if (prova) {
        // Stesse parole della prova del «Messaggio a tutti» (anche il caso Xcode/Debug):
        // per esitoProva `sent` sono i dispositivi, qui si chiamano `dispositivi`.
        setEsito(esitoProva({ sent: r?.dispositivi, consegnate: r?.consegnate, motivi: r?.motivi }))
      } else {
        setInviato(true)
        setEsito({ errore: false, testo: `Mandato a ${r?.sent ?? 0} persone (${r?.dispositivi ?? 0} dispositivi con le notifiche attive).` })
      }
    } catch (err) {
      vibraErrore()
      setEsito({ errore: true, invio: !prova, testo: err?.message || 'Invio non riuscito. Riprova: chi l\'ha già ricevuto non lo riceve due volte.' })
    } finally {
      inVolo.current = false
      setOccupato(null)
    }
  }

  const chiediInvio = () => setConferma({
    title: 'Mandare a tutti?',
    message: `Arriva come notifica di ${NOME_APP} a tutti gli atleti e a tutti i coach. Non si può ritirare.`,
    confirmLabel: 'Manda a tutti',
    onConfirm: () => manda(false),
  })

  const chiediAnnulla = () => {
    if (!pulito || inviato) return onChiudi()
    setConferma({
      title: 'Lasciare l\'avviso?', message: 'Quello che hai scritto andrà perso.',
      cancelLabel: 'Continua a scrivere', confirmLabel: 'Esci senza inviare', onConfirm: onChiudi,
    })
  }

  const comandoTesta = `h-10 px-3.5 rounded-full flex items-center gap-1 text-[14px] font-bold text-gray-200
                        hover:text-white transition shrink-0 ${VETRO}`

  return createPortal(
    <>
    <div role="dialog" aria-modal="true" aria-label="Avviso dell'app"
      className="fixed inset-0 z-[100] bg-[#0B0B0B] flex flex-col sheet-in
                 pt-[calc(var(--margine-alto)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="w-full max-w-2xl mx-auto px-4 flex flex-col flex-1 min-h-0">
        <div className="flex items-center justify-end shrink-0 h-10">
          {inviato ? (
            <button type="button" onClick={onChiudi} className={comandoTesta}><X size={16} aria-hidden="true" />Chiudi</button>
          ) : (
            <button type="button" onClick={chiediAnnulla} className={comandoTesta}>Annulla</button>
          )}
        </div>

        <h2 className="shrink-0 mt-4 mb-1 text-[26px] leading-tight font-black tracking-[-.03em] text-white">Avviso dell'app</h2>
        <p className="shrink-0 mb-3 text-[13.5px] text-gray-400 leading-relaxed">
          Una notifica firmata {NOME_APP}, non dal coach: arriva a tutti gli atleti e a tutti i coach,
          e resta nel loro centro notifiche. Nella push si leggono le prime righe.
        </p>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar flex flex-col gap-3 pb-2">
          <label className="flex flex-col gap-2">
            <span className={LABEL}>Testo</span>
            <textarea aria-label="Testo dell'avviso" value={testo} maxLength={MAX} rows={6}
              disabled={inviato}
              onChange={(e) => setTesto(e.target.value)}
              placeholder="Per esempio: è uscito l'aggiornamento, aggiorna l'app dallo Store"
              className="w-full rounded-xl bg-[#111] border border-[#333] px-3.5 py-3 text-[15px] text-white
                         placeholder:text-gray-600 focus:outline-none focus:border-brand/60 resize-none disabled:opacity-60" />
          </label>
          <p className="-mt-1 text-[11.5px] font-medium text-muted text-right">{testo.length}/{MAX}</p>

          {esito && (
            <p role={esito.errore ? 'alert' : 'status'}
              className={`text-[13px] font-semibold ${esito.errore ? 'text-red-500' : 'text-green-500'}`}>{esito.testo}</p>
          )}

          {!inviato && (
            <div className="flex flex-col gap-2.5 mt-1">
              <button type="button" onClick={() => manda(true)} disabled={!valido || !!occupato}
                className={`w-full py-3 rounded-2xl flex items-center justify-center gap-2 text-[14px] font-bold text-gray-200
                           transition disabled:opacity-40 ${VETRO}`}>
                <BellRing size={16} aria-hidden="true" />{occupato === 'prova' ? 'Invio…' : 'Prova su di me'}
              </button>
              <button type="button" onClick={chiediInvio} disabled={!valido || !!occupato}
                className="w-full py-3.5 rounded-2xl bg-brand text-black font-black flex items-center justify-center gap-2
                           hover:brightness-110 transition disabled:opacity-40 disabled:hover:brightness-100">
                <Send size={17} aria-hidden="true" />{occupato === 'invio' ? 'Invio…' : esito?.invio ? 'Riprova' : 'Manda a tutti'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
    {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </>,
    document.body
  )
}
