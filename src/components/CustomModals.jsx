import { useEffect, useState } from 'react'
import { AlertTriangle, Check } from 'lucide-react'
import { registraAlertHost } from '../lib/alert'
import { vibraErrore, vibraSuccesso } from '../lib/aptica'
import { traccia } from '../lib/avvioStatistiche'
import { tutorialInCorso } from '../lib/tutorialVisto'
import {
  BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_PERICOLO, BOTTONE_QUIETO, CARTA_MODALE,
  TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA,
} from '../lib/stiliCard'

/**
 * 🔴 IL VELO E LA CARTA SONO UNA COPPIA, E IL VELO ERA LA METÀ MANCANTE.
 * Segnalato dal committente il 22/09/2026 sulla modale «Bozza Trovata»: «non è
 * graficamente coerente con il resto dell'app e compare secca». La carta la sua
 * entrata ce l'aveva già — ma il velo arrivava a `bg-black/85` PIENO nello
 * stesso fotogramma, e un nero che si accende secco copre qualunque movimento
 * ci sia dietro. Ora sfuma con `velo-in`, che è lo stesso keyframe dei bottom
 * sheet: il velo dell'app è uno.
 */
const VELO = 'fixed inset-0 bg-black/85 z-[150] flex items-center justify-center p-4 velo-in'

// Con la guida del coach aperta il suo velo sta a z-200: un alert a z-150 restava
// sotto, senza un tocco possibile per chiuderlo, e la guida si fermava (19/12/2026).
const veloDi = () => (tutorialInCorso() ? VELO.replace('z-[150]', 'z-[210]') : VELO)

/**
 * Il vestito sta in `lib/stiliCard.js`, non qui: questi due componenti non
 * coprono tutti i dialoghi del progetto — quelli con una conferma distruttiva
 * sono scritti a mano in tre pagine — e le stringhe di classi erano già in
 * quattro copie. Vedi la nota in testa a quel blocco.
 */
function Bolla({ tono, children }) {
  return <div className={`${BOLLA_MODALE} ${TONO_BOLLA[tono]}`}>{children}</div>
}

export function CustomAlert({ info, onClose }) {
  // L'esito si SENTE nell'istante in cui compare, come una notifica di sistema:
  // è l'unico punto da cui passano tutti gli alert dell'app — quelli di
  // mostraErrore/mostraSuccesso e quelli locali di otto pagine — quindi è qui
  // che la vibrazione non può essere dimenticata da nessun chiamante.
  // ⚠️ Chi mostra un alert di successo NON chiami anche `vibraSuccesso()`: due
  // notifiche in fila per lo stesso esito si leggono come un errore.
  // Statistiche d'uso (spec §5.3): `errore_mostrato` passa di qui per lo stesso
  // motivo — anche quelli di `mostraErrore`. Solo che è comparso (e la `schermata`,
  // proprietà comune): 🔒 MAI titolo né messaggio, che possono contenere dati.
  useEffect(() => {
    if (!info) return
    if (info.type === 'error') { vibraErrore(); traccia('errore_mostrato') }
    else vibraSuccesso()
  }, [info])

  if (!info) return null
  const errore = info.type === 'error'
  return (
    <div className={veloDi()}>
      <div role="dialog" aria-modal="true" aria-label={info.title} className={CARTA_MODALE}>
        <Bolla tono={errore ? 'errore' : 'successo'}>
          {errore ? <AlertTriangle size={26} aria-hidden="true" /> : <Check size={26} aria-hidden="true" />}
        </Bolla>
        <h2 className={TITOLO_MODALE}>{info.title}</h2>
        <p className={`${TESTO_MODALE} whitespace-pre-wrap break-words max-h-[45dvh] overflow-y-auto`}>{info.message}</p>
        <div className="flex gap-3 mt-2">
          <button onClick={onClose} className={BOTTONE_QUIETO}>Chiudi</button>
        </div>
      </div>
    </div>
  )
}

// Le conferme che buttano via qualcosa sono ROSSE (review UX del 20/12/2026):
// prima «Elimina» aveva lo stesso giallo di «Collega» o «Riprendi bozza», mentre
// i dialoghi scritti a mano usavano già `BOTTONE_PERICOLO`. Lo dice `pericolo:
// true`; senza, lo si capisce dall'etichetta, così nessun chiamante va toccato.
const ETICHETTA_PERICOLO = /^(Elimina|Cancella|Rimuovi|Svuota|Annulla la)\b/
const confermaPericolosa = (info) => info?.pericolo ?? ETICHETTA_PERICOLO.test(info?.confirmLabel || '')

export function CustomConfirm({ info, onClose }) {
  if (!info) return null
  const pericolo = confermaPericolosa(info)
  return (
    <div className={veloDi()}>
      <div role="dialog" aria-modal="true" aria-label={info.title} className={CARTA_MODALE}>
        <Bolla tono={pericolo ? 'errore' : 'avviso'}><AlertTriangle size={26} aria-hidden="true" /></Bolla>
        <h2 className={TITOLO_MODALE}>{info.title}</h2>
        <p className={`${TESTO_MODALE} whitespace-pre-wrap break-words max-h-[45dvh] overflow-y-auto`}>{info.message}</p>
        <div className="flex gap-3 mt-2">
          <button onClick={() => { if (info.onCancel) info.onCancel(); onClose(); }} className={BOTTONE_QUIETO}>{info.cancelLabel || 'Annulla'}</button>
          <button onClick={() => { info.onConfirm(); onClose(); }} className={pericolo ? BOTTONE_PERICOLO : BOTTONE_BRAND}>{info.confirmLabel || 'Conferma'}</button>
        </div>
      </div>
    </div>
  )
}

/** Montato una sola volta in App.jsx: riceve gli alert da mostraAlert()/mostraErrore(). */
export function AlertHost() {
  const [info, setInfo] = useState(null)
  // Durante la guida le conferme positive («Blocco salvato») le dice già il
  // fumetto: un secondo foglio da chiudere a ogni passo stancava. Gli errori sì.
  useEffect(() => registraAlertHost((nuovo) => {
    if (nuovo?.type === 'success' && tutorialInCorso()) return
    setInfo(nuovo)
  }), [])
  return <CustomAlert info={info} onClose={() => setInfo(null)} />
}
