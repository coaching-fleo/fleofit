// FoglioAppleWatch.jsx — il foglio del collegamento Apple Watch (Impostazioni).
// Spento: cosa legge in tre voci brevi (dal 06/12/2026: prima era un blocco
// unico, TESTO_CONSENSO_APPLE — «un wall of text», disse il committente; le
// voci dicono le stesse cose, il consenso resta il tocco sul bottone),
// «Continua» (fino al 10/12/2026 «Collega Apple Watch»), l'informativa.
// Acceso: «Collegato dal …» e «Scollega».
// SOLA PRESENTAZIONE: Salute e l'interruttore locale li gestisce la pagina.
// ⚠️ La X ha aria-label «Chiudi»: così il tasto indietro di Android trova il foglio.
//
// 🔴 Spento, il foglio NON si chiude (rifiuto App Store 5.1.1(iv), 10/12/2026):
// è il messaggio prima del permesso di Salute, e Apple vuole che porti SEMPRE
// alla richiesta, con un bottone «Continua» e non «Collega». Niente X, niente
// velo che chiude, niente maniglia: si esce solo dalla richiesta di sistema
// (dove si può dire di no). Se la richiesta non parte, il foglio lo chiude
// `collegaApple` (useDispositivi). Acceso, invece, si chiude come sempre.

import { createPortal } from 'react-dom'
import { Activity, Moon, ShieldCheck, X } from 'lucide-react'
import { useBottomSheet } from '../useBottomSheet'
import { VETRO } from '../lib/stiliCard'
import { ICONA_APPLE_HEALTH } from '../lib/appleWatch'
import { dataCollegamento } from '../lib/garmin'
import { NOME_APP } from '../lib/marchio'

export default function FoglioAppleWatch({ acceso, attivatoAt, occupato = false, onAccendi, onSpegni, onInformativa, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi, { bloccato: !acceso }) // spento: nemmeno Esc chiude
  const data = dataCollegamento(attivatoAt)

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div aria-hidden="true" onClick={acceso ? chiudi : undefined} className={`absolute inset-0 bg-black/85 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label="Apple Watch"
        className={`relative w-full max-w-2xl mx-auto bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-4
                    pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[85dvh] flex flex-col
                    shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}
        style={stileFoglio}>
        {acceso ? (
          <button type="button" aria-label="Trascina giù per chiudere" {...maniglia}
            className="w-full pt-3 pb-2.5 flex justify-center touch-none cursor-grab group shrink-0">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20 group-hover:bg-white/35" />
          </button>
        ) : <div aria-hidden="true" className="h-5 shrink-0" />}

        <div className="flex items-center gap-3 pb-4 shrink-0">
          {/* L'icona ufficiale di Salute, com'è (licenza Apple: solo nell'app iOS, e il foglio c'è solo su iPhone). */}
          <img src={ICONA_APPLE_HEALTH} alt="" width={40} height={40} className="shrink-0 w-10 h-10" draggable={false}
            onError={e => { e.currentTarget.style.display = 'none' }} />
          <h2 className="flex-1 min-w-0 text-[17px] font-extrabold tracking-[-.015em] text-white truncate">Apple Watch</h2>
          {acceso && (
            <button type="button" aria-label="Chiudi" onClick={chiudi}
              className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar flex flex-col gap-3 pb-2">
          {acceso ? (
            <>
              <div className="rounded-2xl bg-white/[.05] border border-white/[.08] p-3.5">
                <p className="text-[15px] font-bold text-white">{data ? `Collegato dal ${data}` : 'Collegato'}</p>
              </div>
              <button type="button" onClick={onSpegni} disabled={occupato}
                className="w-full py-3 rounded-xl bg-white/[.06] border border-white/[.1] text-[15px] font-bold text-red-500
                           hover:bg-white/[.1] transition disabled:opacity-50">
                {occupato ? 'In corso…' : 'Scollega'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-300 leading-relaxed">
                {NOME_APP} legge da Salute quello che registra il tuo Apple Watch e segna da solo i tuoi allenamenti come fatti.
              </p>
              <ul className="flex flex-col gap-3 py-1">
                <Voce icona={Activity} titolo="I tuoi allenamenti">
                  Tipo, durata, distanza, calorie e battiti. Delle corse anche parziali, passo e forma del percorso, senza la posizione.
                </Voce>
                <Voce icona={Moon} titolo="Il tuo recupero">
                  Passi, minuti di esercizio, battito a riposo, sonno e HRV.
                </Voce>
                <Voce icona={ShieldCheck} titolo="I tuoi dati">
                  Li vedete tu e il tuo coach. Non salviamo la tua posizione. Puoi scollegare quando vuoi, da qui o da Salute.
                </Voce>
              </ul>
              <p className="text-xs text-muted leading-relaxed">
                Non arriva niente dopo un allenamento? Salute → Condivisione → App → {NOME_APP}, e accendi tutto.
              </p>
              <button type="button" onClick={onInformativa}
                className="self-start text-sm font-semibold text-brand underline underline-offset-4 hover:brightness-110">
                Leggi l'informativa
              </button>
              <button type="button" onClick={onAccendi} disabled={occupato}
                className="bottone-filo-oro w-full mt-1 h-[52px] rounded-2xl text-[15.5px] font-bold
                           disabled:opacity-40 flex justify-center items-center gap-2">
                {/* «Scuro con filo d'oro» (index.css): il giallo pieno era troppo, 06/12/2026 */}
                {!occupato && <span aria-hidden="true" className="punto-oro" />}
                {/* «Continua», non «Collega»: lo chiede Apple (5.1.1(iv)). */}
                {occupato ? 'Un attimo…' : 'Continua'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

/** Una voce: icona, titolo, due righe. Come quelle del foglio di Garmin. */
function Voce({ icona: Icona, titolo, children }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 w-8 h-8 shrink-0 rounded-[10px] border bg-white/[.07] border-white/[.11] text-gray-200 flex items-center justify-center">
        <Icona size={16} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-white">{titolo}</p>
        <p className="text-xs text-muted leading-relaxed">{children}</p>
      </div>
    </li>
  )
}
