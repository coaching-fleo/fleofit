// FoglioInvitaAtleta.jsx — «Invita un atleta» dalla pagina Atleti (21/12/2026).
//
// Al posto della modale «Nuovo Atleta», che scriveva una riga `athletes` senza
// account (e senza id: falliva). Scelto dal committente fra sei prove (versione
// E + il QR della F): il nome facoltativo, il messaggio che riceverà visto
// PRIMA di mandarlo, e per chi è lì in palestra il QR da inquadrare.
// Cornice: CorniceFoglio, come i fogli del Centro (regola del committente).
// Si carica pigro dalla pagina: `qrcode` arriva solo se si apre il QR.

import { useState } from 'react'
import { Send, QrCode, ArrowLeft } from 'lucide-react'
import CorniceFoglio from './CorniceFoglio'
import { creaInvito } from '../lib/invitiAtletiDb'
import { testoInvito, salvaNomeInvito, NOME_MASSIMO } from '../lib/invitiAtleti'
import { linkInvito } from '../lib/linkInvito'
import { condividiInvito } from '../lib/condividiInvito'
import { mostraAvviso } from '../lib/avviso'
import { vibraScelta, vibraSuccesso, vibraErrore } from '../lib/aptica'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'
const ERRORE_RETE = 'Non sono riuscito a creare l\'invito. Controlla la connessione e riprova.'

export default function FoglioInvitaAtleta({ coach, onCreato, onChiudi }) {
  const [nome, setNome] = useState('')
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  const [qr, setQr] = useState(null) // { immagine, nome }
  const pulito = nome.trim()

  const crea = async () => {
    const codice = await creaInvito(coach)
    salvaNomeInvito(coach, codice, pulito)
    onCreato?.()
    return codice
  }

  const manda = async (chiudi) => {
    if (occupato) return
    vibraScelta()
    setOccupato(true); setErrore('')
    try {
      const codice = await crea()
      const esito = await condividiInvito(codice, pulito)
      if (esito === 'copiato') mostraAvviso({ testo: 'Messaggio con il link copiato: incollalo dove vuoi' })
      chiudi()
    } catch (e) {
      console.warn('Invito non creato:', e)
      vibraErrore(); setErrore(ERRORE_RETE)
    } finally {
      setOccupato(false)
    }
  }

  const mostraQr = async () => {
    if (occupato) return
    vibraScelta()
    setOccupato(true); setErrore('')
    try {
      const codice = await crea()
      const { default: QRCode } = await import('qrcode')
      const immagine = await QRCode.toDataURL(linkInvito(codice), { margin: 1, width: 520 })
      vibraSuccesso()
      setQr({ immagine, nome: pulito })
    } catch (e) {
      console.warn('QR non creato:', e)
      vibraErrore(); setErrore(ERRORE_RETE)
    } finally {
      setOccupato(false)
    }
  }

  return (
    <CorniceFoglio titolo="Invita un atleta" sottotitolo={qr ? (qr.nome || 'Fagli inquadrare il codice') : null}
      onChiudi={onChiudi}>
      {(chiudi) => qr ? (
        <div className="flex flex-col items-center gap-4 pb-2">
          <div className="w-[240px] h-[240px] rounded-3xl bg-white p-3">
            <img src={qr.immagine} alt="Codice QR dell'invito" className="w-full h-full" />
          </div>
          <p className="text-[14px] text-gray-300 text-center leading-snug">
            Inquadra il codice con la fotocamera del telefono:<br />scarichi l'app e ti alleni con me.
          </p>
          <button type="button" onClick={chiudi}
            className="w-full h-12 rounded-2xl bg-brand text-black text-[15px] font-black">
            Fatto
          </button>
          <button type="button" onClick={() => { setQr(null); setNome('') }}
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted hover:text-white">
            <ArrowLeft size={15} aria-hidden="true" /> Invita qualcun altro
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <label htmlFor="invito-nome" className="block text-[13px] font-bold text-gray-300 mb-1.5">Come si chiama?</label>
            <input id="invito-nome" value={nome} maxLength={NOME_MASSIMO} autoComplete="off"
              onChange={e => setNome(e.target.value)}
              placeholder="Facoltativo: ti aiuta a riconoscerlo" className={CAMPO} />
          </div>
          <div className="px-4 py-3 rounded-2xl bg-white/[.03] border border-white/[.06]">
            <p className="text-[11px] font-bold uppercase tracking-[.1em] text-muted">Il messaggio che riceve</p>
            <p className="mt-1.5 text-[13.5px] text-gray-200 leading-snug">
              {testoInvito(pulito)} <span className="text-brand">pushfit.it/invito/…</span>
            </p>
          </div>
          <button type="button" onClick={() => manda(chiudi)} disabled={occupato}
            className="h-12 rounded-2xl bg-brand text-black text-[15px] font-black flex items-center justify-center gap-2 disabled:opacity-50">
            <Send size={17} aria-hidden="true" />
            <span className="truncate">{pulito ? `Manda l'invito a ${pulito}` : 'Manda l\'invito'}</span>
          </button>
          <button type="button" onClick={mostraQr} disabled={occupato}
            className="h-12 rounded-2xl bg-white/[.04] border border-white/[.07] text-[15px] font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50">
            <QrCode size={17} aria-hidden="true" /> È qui con te? Mostra il QR
          </button>
          {errore && <p role="alert" className="text-[12.5px] font-semibold text-red-400">{errore}</p>}
        </div>
      )}
    </CorniceFoglio>
  )
}
