// Il report della squadra, uno solo per ogni periodo: chi guardare, le tre colonne, la
// settimana da programmare, gli atleti. Cambiare periodo cambia i numeri, mai la pagina.
import { useRef, useState } from 'react'
import { Mic, Plus } from 'lucide-react'
import { vibraScelta } from '../../lib/aptica'
import { COLONNE_SQUADRA } from '../../lib/riquadri/squadra'
import TreColonne from './TreColonne'
import ElencoSquadra from './ElencoSquadra'
import Grafico, { Volto } from './Grafici'
import { CARTA, Dettaglio, Frase, Valore } from './Pezzi'

const IN_VISTA = 4
const TITOLO = 'text-[20px] font-black tracking-[-.02em] text-white'
const TUTTI = 'mt-3 w-full min-h-11 rounded-xl bg-white/[.07] text-[14px] font-bold text-white hover:bg-white/[.1]'

function CosaGuardare({ fare, attivo, onMostra }) {
  return (
    <section aria-label="Cosa guardare" className={`${CARTA} p-5 md:flex md:items-center md:gap-8`}>
      <div className="flex-1 min-w-0">
        <h2 className="text-[20px] font-black leading-tight tracking-[-.02em] text-white">{fare.titolo}</h2>
        <p className={`mt-1.5 text-[14px] font-medium leading-snug ${fare.quanti ? 'text-orange-400' : 'text-gray-400'}`}>{fare.motivo}</p>
        {fare.daVenire && <p className="mt-1 text-[14px] font-medium leading-snug text-gray-400">{fare.daVenire}</p>}
      </div>
      {fare.quanti > 0 && (
        <button type="button" aria-pressed={attivo} onClick={onMostra}
          className="mt-4 md:mt-0 w-full md:w-auto shrink-0 min-h-11 px-5 rounded-xl bg-white/[.09] text-[14px] font-bold text-white hover:bg-white/[.13]">
          {attivo ? 'Mostra tutti gli atleti' : 'Mostrali nell’elenco'}
        </button>
      )}
    </section>
  )
}

function Prossima({ prossima, onAssegna, onCrea }) {
  const [tutti, setTutti] = useState(false)
  const viste = tutti ? prossima.righe : prossima.righe.slice(0, IN_VISTA)
  return (
    <section aria-label="Settimana prossima" className={`${CARTA} p-5 flex flex-col`}>
      <h2 className={TITOLO}>Settimana prossima</h2>
      <p className="mt-0.5 text-[13px] font-semibold text-gray-400">{prossima.etichetta}</p>
      <div className="mt-4"><Valore t={{ valore: String(prossima.coperti), unita: `su ${prossima.totale} con allenamenti` }} misura="text-[34px]" /></div>
      <Frase className="mt-2" t={{ guarda: prossima.senza > 0, frase: prossima.senza ? `${prossima.senza} ${prossima.senza === 1 ? 'atleta' : 'atleti'} senza allenamenti` : 'Tutti hanno un programma' }} />
      <ul className="mt-3">
        {viste.map(a => (
          <li key={a.id} className="border-t border-white/[.07]">
            <button type="button" onClick={() => onAssegna(a)} aria-label={`Programma per ${a.nome}`} className="w-full min-h-[52px] py-2 flex items-center gap-3 text-left group">
              <Volto foto={a.foto} misura={32} />
              <span className="flex-1 min-w-0 truncate text-[14px] font-bold text-white">{a.nome}</span>
              <span className="shrink-0 px-3 py-1.5 rounded-lg bg-white/[.09] text-[13px] font-bold text-white group-hover:bg-white/[.14]">Assegna</span>
            </button>
          </li>
        ))}
      </ul>
      {viste.length < prossima.righe.length && <button type="button" onClick={() => setTutti(true)} className={TUTTI}>Vedi tutti ({prossima.righe.length})</button>}
      <button type="button" onClick={onCrea} className="mt-3 w-full min-h-11 rounded-xl bg-brand text-[14px] font-black text-black flex items-center justify-center gap-2 hover:brightness-110">
        <Plus size={17} strokeWidth={2.6} aria-hidden="true" /> Crea workout
      </button>
    </section>
  )
}

function ComeStanno({ t, onApri }) {
  return (
    <section aria-label={t.titolo} className={`${CARTA} p-5`}>
      <h2 className={TITOLO}>{t.titolo}</h2>
      <div className="mt-4">{t.valore == null ? <span className="text-[34px] font-black leading-none text-gray-500">—</span> : <Valore t={t} misura="text-[34px]" />}</div>
      <Frase t={t} className="mt-2" />
      {t.valore != null && <><div className="mt-3"><Grafico t={t} /></div><button type="button" onClick={() => onApri(t)} className={TUTTI}>Vedi le risposte</button></>}
    </section>
  )
}

function Feedback({ elementi, onFeedback }) {
  const [tutti, setTutti] = useState(false)
  const visti = tutti ? elementi : elementi.slice(0, IN_VISTA)
  return (
    <section aria-label="Cosa ti hanno detto" className={`${CARTA} p-5`}>
      <h2 className={TITOLO}>Cosa ti hanno detto</h2>
      {!elementi.length && <p className="mt-2 text-[13px] font-semibold leading-snug text-gray-400">Nessuna nota e nessun vocale in questi giorni.</p>}
      <ul className="mt-3">
        {visti.map(f => (
          <li key={f.id} className="border-t border-white/[.07]">
            <button type="button" onClick={() => onFeedback(f)} aria-label={`Apri il feedback di ${f.nome}`} className="w-full min-h-[60px] py-2.5 text-left">
              <span className="flex items-baseline gap-2">
                <span className="flex-1 min-w-0 truncate text-[14px] font-bold text-white">{f.nome}</span>
                {f.haVocale && <Mic size={13} className="self-center shrink-0 text-brand" aria-label="nota vocale" />}
                <span className="shrink-0 text-[13px] font-semibold text-gray-400">{f.rpe != null && `sforzo ${f.rpe}, `}{f.giorno}</span>
              </span>
              <span className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-snug text-gray-300">{f.testo ? `«${f.testo}»` : f.titolo}</span>
            </button>
          </li>
        ))}
      </ul>
      {visti.length < elementi.length && <button type="button" onClick={() => setTutti(true)} className={TUTTI}>Vedi tutti ({elementi.length})</button>}
    </section>
  )
}

/** Chi è in pausa si nomina: è il posto in cui il coach si accorge di averne dimenticato uno. */
const InPausa = ({ persone }) => (
  <p className="px-1 text-[13px] font-medium leading-snug text-gray-400">
    In pausa, fuori da tutti i numeri: {persone.map(r => (r.dal ? `${r.nome} (dal ${r.dal})` : r.nome)).join(', ')}.
  </p>
)

export default function SquadraUnica({ dati, desktop, periodo, oggi, onAtleta, onAssegna, onCrea, onFeedback, onCorsa }) {
  const [aperta, setAperta] = useState(null)
  const [soloDaGuardare, setSoloDaGuardare] = useState(false)
  const elenco = useRef(null)
  const apri = (t) => { vibraScelta(); setAperta(t) }
  const mostra = () => {
    vibraScelta()
    if (!soloDaGuardare) elenco.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    setSoloDaGuardare(v => !v)
  }
  const azione = aperta?.chiave === 'Running' && onCorsa ? { testo: 'Apri l’analisi della corsa', vai: onCorsa } : null
  // Programmare una settimana già passata non è un'azione: lì la sezione non c'è.
  const conProssima = dati.prossima.utile
  return (
    <>
      <CosaGuardare fare={dati.fare} attivo={soloDaGuardare} onMostra={mostra} />
      <TreColonne tessere={dati.tessere} colonne={COLONNE_SQUADRA} desktop={desktop} onApri={apri} />
      <div className={`grid gap-3 ${desktop ? (conProssima ? 'grid-cols-3' : 'grid-cols-2') : ''}`}>
        {conProssima && <Prossima prossima={dati.prossima} onAssegna={onAssegna} onCrea={onCrea} />}
        <ComeStanno t={dati.comeSta} onApri={apri} />
        <Feedback elementi={dati.feedback} onFeedback={onFeedback} />
      </div>
      <div ref={elenco} className="scroll-mt-32 flex flex-col gap-3">
        <ElencoSquadra righe={dati.righe} soloDaGuardare={soloDaGuardare} onTutti={() => setSoloDaGuardare(false)} desktop={desktop} onApri={onAtleta} oggi={oggi} />
        {dati.inPausa.length > 0 && <InPausa persone={dati.inPausa} />}
      </div>
      {aperta && <Dettaglio t={aperta} periodo={periodo} azione={azione} onPersona={onAtleta} onChiudi={() => setAperta(null)} />}
    </>
  )
}
