// CartaTutorial.jsx — «Impara a programmare la tua settimana», la card della
// Home del coach che invita al capitolo 2 del tutorial (19/12/2026).
//
// Pigra (Home.jsx): la Home sta nel chunk d'ingresso, e l'avvio è al limite.
// Resta finché il capitolo 2 non è fatto o saltato, o finché il coach non la
// chiude con la X (per sempre, su questo dispositivo: il capitolo resta in
// Impostazioni). Si rilegge quando il tutorial salva lo stato (EVENTO_STATO).
// Mai per chi si è iscritto come centro (`sonoDiUnCentro`): compare quando lo
// si sa, e nel dubbio (centri non letti) non compare.

import { useEffect, useState } from 'react'
import { CalendarRange, X } from 'lucide-react'
import { CARD } from '../../lib/stiliCard'
import { mostraCard, salvaStato, sonoDiUnCentro } from '../../lib/tutorial'
import { statoTutorial } from '../../lib/tutorialVisto'
import { EVENTO_STATO, apriTutorial } from '../../lib/tutorialEventi'

export default function CartaTutorial({ uid, ruolo }) {
  const [mostra, setMostra] = useState(() => mostraCard(statoTutorial(uid), ruolo))
  const [centro, setCentro] = useState(null) // null = non ancora saputo

  useEffect(() => {
    let vivo = true
    sonoDiUnCentro(uid).then((c) => { if (vivo) setCentro(c) })
    const rileggi = () => setMostra(mostraCard(statoTutorial(uid), ruolo))
    window.addEventListener(EVENTO_STATO, rileggi)
    return () => { vivo = false; window.removeEventListener(EVENTO_STATO, rileggi) }
  }, [uid, ruolo])

  if (!mostra || centro !== false) return null

  const chiudi = () => {
    setMostra(false)
    salvaStato(uid, { ...statoTutorial(uid), cardChiusa: true })
  }

  return (
    <div data-carta-tutorial="" className={`${CARD} relative px-4 py-4 flex items-center gap-3.5`}>
      <span aria-hidden="true" className="w-[38px] h-[38px] rounded-full bg-brand/10 border border-brand/30 text-brand shrink-0 flex items-center justify-center">
        <CalendarRange size={18} />
      </span>
      <div className="flex-1 min-w-0 pr-6">
        <p className="text-[15px] font-extrabold tracking-[-.01em] text-white">Impara a programmare la tua settimana</p>
        <p className="mt-0.5 text-[13px] font-medium text-muted">Cinque minuti, una cosa alla volta.</p>
        <button type="button" onClick={() => apriTutorial('capitolo2')}
          className="mt-3 min-h-10 px-5 rounded-xl bg-brand text-black text-[14px] font-black transition hover:brightness-110 active:scale-[.98]">
          Inizia
        </button>
      </div>
      <button type="button" aria-label="Chiudi" onClick={chiudi}
        className="tocco-ampio absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-white transition">
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  )
}
