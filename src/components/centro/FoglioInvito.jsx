// FoglioInvito.jsx — «Invita un atleta» (piano 4 del Centro, Task 6).
//
// Due passi: nome e scadenza → il link monouso, da condividere o copiare. Il
// link è lo stesso `/invito/<codice>` dei coach (src/lib/linkInvito.js): apre
// l'app o lo Store, e chi ha già l'account si sente chiedere «Vuoi entrare?».

import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Check, Copy, Share2 } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { creaInvito } from '../../lib/centroDb'
import { linkInvito } from '../../lib/linkInvito'
import { NOME_APP } from '../../lib/marchio'
import { validaRinnovo } from '../../lib/centro'
import { vibraSuccesso, vibraErrore, vibraScelta } from '../../lib/aptica'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors disabled:opacity-40'
const ETICHETTA = 'block text-[13px] font-bold text-gray-300 mb-1.5'

function piuMesi(g, mesi) {
  const d = new Date(`${g}T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + mesi)
  return d.toISOString().slice(0, 10)
}

export default function FoglioInvito({ centro, oggi, laterale = false, onCreato, onChiudi }) {
  const [nome, setNome] = useState('')
  const [scadenza, setScadenza] = useState(() => piuMesi(oggi, 1))
  const [senza, setSenza] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  const [codice, setCodice] = useState(null)
  const [copiato, setCopiato] = useState(false)

  const pulito = nome.trim()
  const erroreData = senza ? null : validaRinnovo(scadenza, oggi)
  const pronto = pulito.length > 0 && pulito.length <= 80 && !erroreData

  const crea = async () => {
    if (!pronto) return
    setOccupato(true); setErrore('')
    try {
      const c = await creaInvito(centro.id, pulito, senza ? null : scadenza)
      vibraSuccesso()
      setCodice(c)
      onCreato?.()
    } catch (e) {
      console.warn('Invito non creato:', e)
      vibraErrore()
      setErrore('Non sono riuscito a creare il link. Controlla la connessione e riprova.')
    } finally {
      setOccupato(false)
    }
  }

  const link = codice ? linkInvito(codice) : ''
  const messaggio = `${pulito}, ecco il tuo invito a ${centro.nome} su ${NOME_APP}: ${link}`

  const copia = async () => {
    try {
      await navigator.clipboard.writeText(link)
      vibraSuccesso()
      setCopiato(true)
    } catch (e) {
      console.warn('Link non copiato:', e)
      setErrore('Non riesco a copiare: tieni premuto sul link per copiarlo.')
    }
  }

  const condividi = async () => {
    vibraScelta()
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share')
      return Share.share({ title: `Invito a ${centro.nome}`, text: messaggio }).catch(() => {})
    }
    if (navigator.share) return navigator.share({ title: `Invito a ${centro.nome}`, text: messaggio }).catch(() => {})
    return copia()
  }

  return (
    <CorniceFoglio titolo="Invita un atleta" sottotitolo={centro.nome} laterale={laterale} onChiudi={onChiudi}>
      {codice ? (
        <div className="flex flex-col gap-4">
          <p className="px-4 py-3 rounded-2xl bg-[#0f0f10] border border-white/[.07] text-[14px] font-bold text-brand break-all select-text">{link}</p>
          <p className="text-[13px] text-gray-400">Vale una volta sola, solo per {pulito}.</p>
          <button type="button" onClick={condividi}
            className="h-12 rounded-2xl bg-brand text-black text-[15px] font-black flex items-center justify-center gap-2">
            <Share2 size={17} aria-hidden="true" /> Condividi
          </button>
          <button type="button" onClick={copia}
            className="h-12 rounded-2xl bg-white/[.04] border border-white/[.07] text-[15px] font-bold text-white flex items-center justify-center gap-2">
            {copiato ? <><Check size={17} aria-hidden="true" /> Link copiato</> : <><Copy size={17} aria-hidden="true" /> Copia link</>}
          </button>
          {errore && <p className="text-[12.5px] font-semibold text-red-400">{errore}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="invito-nome" className={ETICHETTA}>Nome</label>
            <input id="invito-nome" value={nome} maxLength={80} onChange={e => setNome(e.target.value)}
              placeholder="Come si chiama" className={CAMPO} />
          </div>
          <div>
            <label htmlFor="invito-scadenza" className={ETICHETTA}>Scadenza dell'abbonamento</label>
            <input id="invito-scadenza" type="date" min={oggi} value={scadenza} disabled={senza}
              onChange={e => setScadenza(e.target.value)} className={CAMPO} />
            {erroreData && <p className="mt-1 text-[12.5px] font-semibold text-red-400">{erroreData}</p>}
          </div>
          <label className="flex items-center gap-3 text-[14px] font-bold text-gray-200">
            <input type="checkbox" checked={senza} onChange={e => setSenza(e.target.checked)} className="w-5 h-5 accent-[#f1c517]" />
            Senza scadenza
          </label>
          <button type="button" onClick={crea} disabled={!pronto || occupato}
            className="h-12 rounded-2xl bg-brand text-black text-[15px] font-black disabled:opacity-50">
            Crea il link
          </button>
          {errore && <p className="text-[12.5px] font-semibold text-red-400">{errore}</p>}
        </div>
      )}
    </CorniceFoglio>
  )
}
