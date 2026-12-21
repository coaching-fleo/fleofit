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
import { ChevronRight, X } from 'lucide-react'
import { useDispositivi } from '../useDispositivi'
import { decidi, segnaVista } from '../lib/collegaOrologio'
import { invitoMostrato, medagliaMostrata, orologioMostrato, segnaOrologioMostrato, usaApertura } from '../lib/promemoriaNotifiche'
import { CustomConfirm } from './CustomModals'
import { mostraAlert } from '../lib/alert'
import { battito } from '../lib/aptica'
import { TILE_GARMIN_CONNECT } from '../lib/garmin'
import { ICONA_APPLE_HEALTH } from '../lib/appleWatch'

// Il coach che si allena non ha un coach che lo guarda: a lui solo la prima metà.
const TESTO_STAFF = "Gli allenamenti che registri con l'orologio si segnano da soli."
const TESTO_ATLETA = "Gli allenamenti che registri con l'orologio si segnano da soli, e il tuo coach vede come sono andati."


export default function CollegaOrologio({ user, role }) {
  const { pathname } = useLocation()
  // Le conferme dei fogli («Scollegare Apple Watch?», appena collegato) le
  // mostra questo componente: il foglio può passare a «Collegato» restando aperto.
  const [confirmInfo, setConfirmInfo] = useState(null)
  const [chiusa, setChiusa] = useState(false)
  const chiudi = () => { segnaVista(user?.id); setChiusa(true) }
  const dispositivi = useDispositivi({
    user, role, percorso: '/profile/dispositivi', riceviEsito: false,
    setAlertInfo: mostraAlert, setConfirmInfo,
    // Vista solo quando parte davvero il collegamento («Collega» nel foglio).
    onCollegaAvviato: chiudi,
  })

  // La decisione si calcola, non si salva: finché non ha letto tutto, o fuori
  // dalla Home, è null. Una volta 'mostra' resta tale: prende il turno delle
  // notifiche (quindi `invitoMostrato` non cambia più) e lo stato dei due
  // orologi cambia solo dopo un collegamento, cioè a schermata già chiusa.
  const { pronto, garmin, apple } = dispositivi
  const esito = chiusa || !pronto || pathname !== '/' ? null : decidi({ garmin, apple })
  // Una volta salita non la nasconde più un invito arrivato dopo (orologioMostrato).
  const decisione = esito === 'mostra' && (invitoMostrato() || medagliaMostrata()) && !orologioMostrato() ? 'aspetta' : esito

  useEffect(() => {
    if (decisione === 'collegato') segnaVista(user?.id)
    if (decisione === 'mostra') {
      // Vista appena compare (09/12/2026): prima si segnava solo con «Più tardi»,
      // la X o «Collega», e chi toccava una riga e poi chiudeva l'app la
      // ritrovava a ogni apertura. Il ritorno dopo la X di un foglio resta:
      // nella stessa apertura lo decide `chiusa`, non la chiave.
      segnaVista(user?.id)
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

  // Toccare una riga apre il foglio e basta: chi lo chiude con la X (aveva
  // sbagliato riga) ritrova la schermata (richiesta del committente, 06/12/2026).
  // La chiave si scrive appena la schermata compare: torna solo in questa apertura.

  return (
    <>
      {decisione === 'mostra' && !dispositivi.foglioAperto && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-5
                        pt-[var(--margine-alto)] pb-[env(safe-area-inset-bottom)]">
          <div aria-hidden="true" className="absolute inset-0 bg-black/85 velo-in" />
          <div role="dialog" aria-modal="true" aria-label="Collega il tuo orologio"
            className="relative w-full max-w-sm rounded-3xl border border-white/[.08] bg-gradient-to-b from-[#1b1b1e] to-[#141416]
                       shadow-[0_24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)] p-5 modal-transition">
            <button type="button" aria-label="Chiudi" onClick={chiudi}
              className="tocco-ampio absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/[.06] flex items-center justify-center text-gray-400 hover:text-white transition">
              <X size={16} aria-hidden="true" />
            </button>

            <h2 className="pr-10 text-[19px] font-black tracking-[-.02em] text-white">Collega il tuo orologio</h2>
            <p className="mt-1.5 text-[14px] font-medium text-gray-400 leading-snug">
              {role === 'athlete' ? TESTO_ATLETA : TESTO_STAFF}
            </p>

            {/* Sobria, come una lista delle Impostazioni (richiesta del committente,
                06/12/2026: «troppo grande, troppo giocoso»). Garmin chiede, per il
                collegamento, il nome intero e la tile ufficiale, senza misura minima
                (API Brand Guidelines V 6.30.2025, «Authenticating applications»). */}
            <div className="mt-5 rounded-2xl border border-white/[.08] bg-white/[.03] divide-y divide-white/[.06] overflow-hidden">
              {dispositivi.mostraGarmin && (
                <Riga onClick={dispositivi.apriGarmin} nome="Garmin Connect"
                  icona={<img src={TILE_GARMIN_CONNECT} alt="" width={30} height={30} className="w-full h-full" draggable={false}
                    onError={e => { e.currentTarget.style.display = 'none' }} />} />
              )}
              {dispositivi.mostraApple && (
                // L'icona ufficiale di Salute, com'è (licenza Apple: solo nell'app iOS,
                // e questa riga c'è solo su iPhone), e il nome che Apple chiede.
                <Riga onClick={dispositivi.apriApple} nome="Apple Health"
                  icona={<img src={ICONA_APPLE_HEALTH} alt="" width={30} height={30} className="w-full h-full" draggable={false}
                    onError={e => { e.currentTarget.style.display = 'none' }} />} />
              )}
            </div>

            <p className="mt-3 text-[12px] font-medium text-gray-500 leading-snug">
              Puoi farlo quando vuoi da Profilo → App e dispositivi connessi.
            </p>
            <button type="button" onClick={chiudi}
              className="mt-4 w-full h-11 rounded-xl text-[15px] font-semibold text-gray-300 hover:text-white hover:bg-white/[.04] transition">
              Più tardi
            </button>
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

/** Una riga della lista: icona piccola, nome, freccia. */
function Riga({ onClick, icona, nome }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full h-14 px-4 flex items-center gap-3 text-left hover:bg-white/[.04] transition">
      <span className="shrink-0 w-[30px] h-[30px]">{icona}</span>
      <span className="flex-1 min-w-0 text-[15px] font-semibold text-white">{nome}</span>
      <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
    </button>
  )
}
