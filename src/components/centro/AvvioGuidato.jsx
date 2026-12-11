// AvvioGuidato.jsx — la procedura alla prima apertura del box, per il titolare
// (spec docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md).
//
//   domanda «Hai un orario fisso?»
//     Sì → le classi una per volta (CampiClasse) → riepilogo → settimana
//     No → una riga: le lezioni si aggiungono dal calendario → settimana
//     Salta per ora → la settimana vuota, come prima
//
// Ogni uscita (Salta, Vai alla settimana, la X, il velo, il trascinamento)
// segna la procedura fatta nel database — non ricompare su un altro
// dispositivo — e chiama `onFatto(vaiAllaSettimana)`: true solo da «Vai alla
// settimana». Le classi già salvate restano anche uscendo a metà.
// Quando aprirla lo decide useAvvioGuidato.

import { useRef, useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import CampiClasse from './CampiClasse'
import { salvaClasse, segnaAvvioFatto } from '../../lib/centroDb'
import { validaClasse, valoriClasse, rigaClasse, testoGiorni, oraBreve } from '../../lib/centroSettimana'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'

const PRIMARIO = 'h-12 rounded-xl bg-brand text-black font-black hover:brightness-110 active:scale-[.99] transition disabled:opacity-60'
const SECONDARIO = 'h-12 rounded-xl bg-white/[.07] border border-white/[.07] text-white font-bold active:scale-[.99] transition'
const DOMANDA = 'text-[22px] font-black tracking-tight text-white'
const SPIEGAZIONE = 'text-[14px] text-gray-300'

const dettaglio = (c) => `${testoGiorni(c.giorni)} · ${oraBreve(c.ora)} · ${c.posti} posti`

function ElencoClassi({ classi, testId }) {
  return (
    <ul data-testid={testId} className="flex flex-col gap-2">
      {classi.map(c => (
        <li key={c.id} className="rounded-2xl bg-white/[.04] border border-white/[.07] px-4 py-3">
          <p className="text-[15px] font-bold text-white truncate">{c.nome}</p>
          <p className="text-[13px] text-gray-400 truncate">{dettaglio(c)}</p>
        </li>
      ))}
    </ul>
  )
}

export default function AvvioGuidato({ centro, laterale = false, onFatto, onChiudi }) {
  // 'domanda' | 'classi' | 'riepilogo' | 'no'
  const [passo, setPasso] = useState('domanda')
  const [create, setCreate] = useState([])
  const [scrivendo, setScrivendo] = useState(true)
  const [valori, setValori] = useState(() => valoriClasse())
  const [provato, setProvato] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  // Quale uscita: la sa il bottone, la usa la fine dell'animazione.
  const allaSettimana = useRef(false)

  const riga = rigaClasse(valori)
  const errori = provato ? validaClasse(riga) : {}

  const vai = (p) => { vibraScelta(); setPasso(p) }

  const fine = () => {
    // Un errore qui non ferma niente: al massimo la procedura si riproporrà.
    Promise.resolve()
      .then(() => segnaAvvioFatto(centro.id))
      .catch(e => console.warn('Avvio guidato non segnato come fatto:', e))
    // Prima chiude (e il box risulta fatto in questa sessione), poi onFatto,
    // che può portare a un'altra pagina.
    onChiudi?.()
    onFatto?.(allaSettimana.current)
  }

  // Salva la classe dei campi; torna true se è salvata.
  const salva = async () => {
    setProvato(true)
    if (Object.keys(validaClasse(riga)).length) return false
    setOccupato(true); setErrore('')
    try {
      const salvata = await salvaClasse({ centro_id: centro.id, ...riga })
      vibraSuccesso()
      setCreate(c => [...c, { id: salvata?.id ?? `nuova-${c.length}`, ...riga, ...(salvata || {}) }])
      setScrivendo(false)
      return true
    } catch (e) {
      console.warn('Classe non salvata:', e)
      setErrore('Non sono riuscito a salvare la classe. Controlla la connessione e riprova.')
      return false
    } finally {
      setOccupato(false)
    }
  }

  // «Ho finito» con i campi aperti: una classe scritta a metà non si perde.
  // Col nome vuoto si va dritti al riepilogo; se no si salva (con i controlli:
  // se non va, gli errori restano a schermo) e poi il riepilogo.
  const finito = async () => {
    if (scrivendo && valori.nome.trim()) {
      if (!(await salva())) return
    }
    vai('riepilogo')
  }

  // Un'altra classe: si riparte dal nome, il resto (giorni, ora, durata, posti)
  // resta com'era — in un box le classi si somigliano.
  const unAltra = () => {
    vibraScelta()
    setValori(v => ({ ...v, nome: '' }))
    setProvato(false); setErrore('')
    setScrivendo(true)
  }

  return (
    <CorniceFoglio titolo="Prepariamo il tuo box" laterale={laterale} onChiudi={fine} bloccata={occupato}>
      {(chiudi) => {
        const esci = (settimana) => { allaSettimana.current = settimana; chiudi() }

        if (passo === 'domanda') return (
          <div className="flex flex-col gap-3 py-2">
            <h3 className={DOMANDA}>Hai un orario fisso?</h3>
            <p className={SPIEGAZIONE}>Le stesse classi alla stessa ora ogni settimana.</p>
            <button type="button" onClick={() => vai('classi')} className={`${PRIMARIO} mt-2`}>Sì, ho un orario fisso</button>
            <button type="button" onClick={() => vai('no')} className={SECONDARIO}>No, cambia ogni settimana</button>
            <button type="button" onClick={() => esci(false)}
              className="h-11 mt-1 text-[14px] font-bold text-gray-400 hover:text-white transition-colors">
              Salta per ora
            </button>
          </div>
        )

        if (passo === 'no') return (
          <div className="flex flex-col gap-4 py-2">
            <p className="text-[15px] text-white font-semibold">
              Nessun problema: le lezioni le aggiungi dal calendario, giorno per giorno, con «Aggiungi lezione».
            </p>
            <button type="button" onClick={() => esci(true)} className={PRIMARIO}>Vai alla settimana</button>
          </div>
        )

        if (passo === 'riepilogo') return (
          <div className="flex flex-col gap-4 py-2">
            <h3 className={DOMANDA}>Ecco la tua settimana</h3>
            <ElencoClassi classi={create} testId="riepilogo-classi" />
            <p className={SPIEGAZIONE}>Le lezioni dei prossimi 28 giorni nascono da sole.</p>
            <button type="button" onClick={() => esci(true)} className={PRIMARIO}>Vai alla settimana</button>
          </div>
        )

        // passo === 'classi'
        return (
          <div className="flex flex-col gap-4">
            {create.length > 0 && <ElencoClassi classi={create} testId="classi-create" />}
            {scrivendo ? (
              <>
                {create.length === 0 && (
                  <p className={SPIEGAZIONE}>Una classe alla volta: nome, giorni, ora. Le lezioni nascono da sole.</p>
                )}
                <CampiClasse valori={valori} onCambia={setValori} errori={errori} idBase="avvio-classe" />
                {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}
                <button type="button" onClick={salva} disabled={occupato} className={PRIMARIO}>Salva classe</button>
                {create.length > 0 && (
                  <button type="button" onClick={finito} disabled={occupato} className={SECONDARIO}>Ho finito</button>
                )}
              </>
            ) : (
              <>
                <button type="button" onClick={unAltra} className={SECONDARIO}>Aggiungi un'altra</button>
                <button type="button" onClick={() => vai('riepilogo')} className={PRIMARIO}>Ho finito</button>
              </>
            )}
          </div>
        )
      }}
    </CorniceFoglio>
  )
}
