// CollegaOrologio.jsx — «Collega il tuo orologio» (06/12/2026).
// Spec: docs/superpowers/specs/2026-12-06-collega-orologio-design.md
//
// Una schermata intera sopra la Home, UNA volta per account su questo
// dispositivo (src/lib/collegaOrologio.js): a chi si iscrive appena arriva in
// Home, a chi ha già l'app alla prima apertura della versione aggiornata.
// Tutto il collegamento è quello di sempre: `useDispositivi` (stato, «Collega»,
// i due fogli del consenso). Qui c'è solo il quando e la schermata.
//
// Montata in App.jsx, PIGRA e solo se la chiave manca: porta useDispositivi, i
// fogli e @capacitor/browser, che non devono finire nel chunk d'ingresso.
//
// • Decide una volta, quando `useDispositivi` ha finito di leggere: niente
//   schermata che compare e sparisce.
// • Mai insieme all'invito alle notifiche: se quello è già comparso in questa
//   apertura si aspetta la prossima; se compare questa, prende il turno.
// • ⚠️ La X ha aria-label="Chiudi": è ciò che il tasto indietro di Android
//   cerca (src/lib/indietroAndroid.js).
// • Stile del foglio dei feedback (CorniceFoglio) e del blocco dell'aggiornamento.

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { ChevronRight, Watch, X } from 'lucide-react'
import { useDispositivi } from '../useDispositivi'
import { decidi, segnaVista } from '../lib/collegaOrologio'
import { invitoMostrato, orologioMostrato, segnaOrologioMostrato, usaApertura } from '../lib/promemoriaNotifiche'
import { CustomConfirm } from './CustomModals'
import { mostraAlert } from '../lib/alert'
import { battito } from '../lib/aptica'
import { TILE_GARMIN_CONNECT } from '../lib/garmin'
import { ICONA_APPLE_HEALTH } from '../lib/appleWatch'
import { BOTTONE_QUIETO, VETRO } from '../lib/stiliCard'

// Il coach che si allena non ha un coach che lo guarda: a lui solo la prima metà.
const TESTO_STAFF = "Gli allenamenti che registri con l'orologio si segnano da soli."
const TESTO_ATLETA = "Gli allenamenti che registri con l'orologio si segnano da soli, e il tuo coach vede come sono andati."


export default function CollegaOrologio({ user, role }) {
  const { pathname } = useLocation()
  // Le conferme dei fogli («Scollegare Apple Watch?», appena collegato) le
  // mostra questo componente: il foglio può passare a «Collegato» restando aperto.
  const [confirmInfo, setConfirmInfo] = useState(null)
  const dispositivi = useDispositivi({
    user, role, percorso: '/profile/dispositivi', riceviEsito: false,
    setAlertInfo: mostraAlert, setConfirmInfo,
  })
  const [chiusa, setChiusa] = useState(false)

  // La decisione si calcola, non si salva: finché non ha letto tutto, o fuori
  // dalla Home, è null. Una volta 'mostra' resta tale: prende il turno delle
  // notifiche (quindi `invitoMostrato` non cambia più) e lo stato dei due
  // orologi cambia solo dopo un collegamento, cioè a schermata già chiusa.
  const { pronto, garmin, apple } = dispositivi
  const esito = chiusa || !pronto || pathname !== '/' ? null : decidi({ garmin, apple })
  // Una volta salita non la nasconde più un invito arrivato dopo (orologioMostrato).
  const decisione = esito === 'mostra' && invitoMostrato() && !orologioMostrato() ? 'aspetta' : esito

  useEffect(() => {
    if (decisione === 'collegato') segnaVista(user?.id)
    if (decisione === 'mostra') {
      usaApertura() // il turno di questa apertura: l'invito alle notifiche non parte
      segnaOrologioMostrato() // e se aveva già preso il turno, si ferma prima di mostrarsi
      battito()
    }
  }, [decisione, user?.id])

  // Uscendo dalla Home si chiudono i fogli aperti da qui. Sul telefono il
  // ritorno da Garmin porta a /profile/dispositivi, che ha la sua riga e il suo
  // esito: un foglio di questa copia, fermo a «Non collegato», resterebbe sopra.
  const { chiudiFogli } = dispositivi
  useEffect(() => { if (pathname !== '/') chiudiFogli?.() }, [pathname, chiudiFogli])

  const chiudi = () => { segnaVista(user?.id); setChiusa(true) }
  const apri = (fn) => () => { chiudi(); fn() }

  return (
    <>
      {decisione === 'mostra' && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-5
                        pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div aria-hidden="true" className="absolute inset-0 bg-black/85 velo-in" />
          <div role="dialog" aria-modal="true" aria-label="Collega il tuo orologio"
            className="relative w-full max-w-sm rounded-3xl border border-white/[.08] bg-gradient-to-b from-[#1b1b1e] to-[#141416]
                       shadow-[0_24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)] p-6 modal-transition">
            <button type="button" aria-label="Chiudi" onClick={chiudi}
              className={`absolute top-4 right-4 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
              <X size={18} aria-hidden="true" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
              <Watch size={28} aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-[22px] font-black tracking-[-.02em] text-white">Collega il tuo orologio</h2>
            <p className="mt-2 text-[15px] font-semibold text-gray-400 leading-snug">
              {role === 'athlete' ? TESTO_ATLETA : TESTO_STAFF}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              {dispositivi.mostraGarmin && (
                <button type="button" onClick={apri(dispositivi.apriGarmin)}
                  className={`w-full rounded-2xl ${VETRO} p-2.5 pr-4 flex items-center gap-3 text-left hover:border-white/25 transition`}>
                  {/* La tile ufficiale, a 88px e senza ritocchi (regole di marchio, docs/memoria/garmin.md). */}
                  <img src={TILE_GARMIN_CONNECT} alt="" width={88} height={88}
                    className="shrink-0 w-[88px] h-[88px]" draggable={false}
                    onError={e => { e.currentTarget.style.display = 'none' }} />
                  <span className="flex-1 min-w-0 text-[16px] font-extrabold text-white">Garmin Connect</span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-gray-500" />
                </button>
              )}
              {dispositivi.mostraApple && (
                <button type="button" onClick={apri(dispositivi.apriApple)}
                  className={`w-full rounded-2xl ${VETRO} p-4 flex items-center gap-3 text-left hover:border-white/25 transition`}>
                  {/* L'icona ufficiale di Salute, com'è (licenza Apple: solo nell'app iOS,
                      e questa riga c'è solo su iPhone), e il nome che Apple chiede. */}
                  <img src={ICONA_APPLE_HEALTH} alt="" width={44} height={44}
                    className="shrink-0 w-11 h-11" draggable={false}
                    onError={e => { e.currentTarget.style.display = 'none' }} />
                  <span className="flex-1 min-w-0 text-[16px] font-extrabold text-white">Apple Health</span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-gray-500" />
                </button>
              )}
            </div>

            <button type="button" onClick={chiudi} className={`mt-4 w-full ${BOTTONE_QUIETO}`}>Più tardi</button>
            <p className="mt-3 text-center text-[13px] font-semibold text-gray-500 leading-snug">
              Puoi farlo quando vuoi da Profilo → App e dispositivi connessi.
            </p>
          </div>
        </div>,
        document.body,
      )}
      {/* I fogli del consenso restano qui anche dopo che la schermata si è chiusa. */}
      {dispositivi.fogli}
      <CustomConfirm info={confirmInfo} onClose={() => setConfirmInfo(null)} />
    </>
  )
}
