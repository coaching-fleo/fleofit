// FoglioChiudiGiorno.jsx — chiude un giorno del box: tutto (predefinito) o solo
// alcune classi dell'orario fisso, con una nota facoltativa (orario guidato,
// 12/12/2026; spec 2026-12-11-centro-orario-guidato).
//
// La chiusura la scrive `chiudiGiorno`: il database annulla le lezioni non già
// annullate di quel giorno e ne restituisce gli id; a quelle si manda la push
// (`avvisaAnnullate`, che non lancia mai). La conferma dice quanti prenotati
// riceveranno l'avviso: la somma delle lezioni toccate, non ancora cominciate.

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import CorniceFoglio from '../CorniceFoglio'
import { CustomConfirm } from '../CustomModals'
import { chiudiGiorno, avvisaAnnullate, leggiLezioni } from '../../lib/centroDb'
import { classiFisse, nomeConOra } from '../../lib/centroSettimana'
import { lezioneIniziata, oggiRoma } from '../../lib/centro'
import CustomDatePicker from '../CustomDatePicker'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'
const ETICHETTA = 'block text-[13px] font-bold text-gray-300 mb-1.5'
const NOTA_MAX = 120

const testoAvviso = (n) => (n === 0
  ? 'Nessuno è prenotato.'
  : n === 1 ? '1 prenotato riceverà un avviso.' : `${n} prenotati riceveranno un avviso.`)

// Il vincolo unico di `centro_chiusure` (centro, data, classe): un altro
// dispositivo ha già chiuso quel giorno, o quella classe. Non è la connessione.
const giaChiuso = (e) => e?.code === '23505'
const testoGiaChiuso = (classeIds) => (classeIds === null
  ? 'Questo giorno è già chiuso.'
  : classeIds.length === 1 ? 'Questa classe è già chiusa quel giorno.' : 'Una di queste classi è già chiusa quel giorno.')

// `data` null = chiusura in anticipo (elenco delle chiusure): il giorno si sceglie
// qui, da oggi in poi; oltre i 28 giorni non ci sono lezioni e si chiude senza
// la conferma dei prenotati.
// `onCambiato`: le chiusure sono cambiate altrove (già chiuso da un altro
// dispositivo): chi ha aperto il foglio rilegge, il foglio resta aperto col perché.
export default function FoglioChiudiGiorno({ centroId, data: dataProp, classi, lezioni = [], giaChiuse: giaChiuseProp = [], chiusure = [], laterale = false, onChiuso, onCambiato, onChiudi }) {
  const [tutto, setTutto] = useState(true)
  const [scelte, setScelte] = useState([])
  const [nota, setNota] = useState('')
  const [provato, setProvato] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  const [conferma, setConferma] = useState(null)
  const [dataScelta, setDataScelta] = useState('')
  const sceltaLibera = dataProp === null
  const data = sceltaLibera ? dataScelta : dataProp
  const passata = sceltaLibera && !!data && data < oggiRoma()

  // Con la data scelta qui, le chiusure già presenti quel giorno si ricavano dall'elenco.
  const delGiorno = sceltaLibera ? chiusure.filter(c => c.data === data) : []
  const giaChiuse = sceltaLibera ? delGiorno.map(c => c.classe_id).filter(Boolean) : giaChiuseProp
  const giornoChiuso = sceltaLibera && !!data && delGiorno.some(c => !c.classe_id)

  const giorno = data ? format(parseISO(data), 'EEEE d MMMM', { locale: it }) : ''
  // Solo l'orario fisso, attivo, e non già chiuso quel giorno (la chiusura è unica per classe).
  const sceglibili = classiFisse(classi).filter(c => c.attiva !== false && !giaChiuse.includes(c.id))
  // Le spunte contano solo se la classe è ancora fra quelle scegliibili (la data può cambiare).
  const sceltevalide = sceglibili.filter(c => scelte.includes(c.id)).map(c => c.id)
  const nessunaScelta = !tutto && sceltevalide.length === 0

  const spunta = (id) => {
    vibraScelta()
    setScelte(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]))
  }
  const modo = (t) => { vibraScelta(); setTutto(t) }

  const chiudi = async (classeIds) => {
    setOccupato(true); setErrore('')
    try {
      const annullate = await chiudiGiorno({ centroId, data, classeIds, nota: nota.trim() || null })
      vibraSuccesso()
      if (annullate.length) avvisaAnnullate(centroId, annullate)
      onChiuso?.()
    } catch (e) {
      console.warn('Giorno non chiuso:', e)
      if (giaChiuso(e)) {
        setErrore(testoGiaChiuso(classeIds))
        onCambiato?.()
      } else {
        setErrore('Non sono riuscito a chiudere il giorno. Controlla la connessione e riprova.')
      }
    } finally {
      setOccupato(false)
    }
  }

  const chiedi = async () => {
    setProvato(true)
    if (nessunaScelta || !data || passata) return
    // L'ordine delle caselle, non quello dei tocchi.
    const classeIds = tutto ? null : sceltevalide
    if (classeIds !== null && classeIds.length === 0) return
    // Chiusura in anticipo: le lezioni di quel giorno non sono caricate, le leggo io.
    let giorniLezioni = lezioni
    if (sceltaLibera) {
      setOccupato(true)
      try {
        const r = await leggiLezioni(centroId, data, data)
        giorniLezioni = r?.lezioni || []
      } catch (e) {
        console.warn('Lezioni del giorno non lette:', e)
        giorniLezioni = null
      } finally {
        setOccupato(false)
      }
    }
    const quali = tutto ? 'Le lezioni di quel giorno risultano annullate.' : 'Le lezioni di quelle classi risultano annullate.'
    if (giorniLezioni === null) {
      setConferma({
        title: `Chiudere ${giorno}?`,
        message: 'Le lezioni di quel giorno verranno annullate.',
        confirmLabel: 'Chiudi il giorno',
        onConfirm: () => chiudi(classeIds),
      })
      return
    }
    const adesso = new Date()
    const toccate = giorniLezioni.filter(l => (!sceltaLibera || l.data === data) && !l.annullata && !lezioneIniziata(l, adesso)
      && (classeIds === null || classeIds.includes(l.classe_id)))
    const prenotati = toccate.reduce((n, l) => n + (l.prenotati || 0), 0)
    if (sceltaLibera && prenotati === 0) { chiudi(classeIds); return }
    setConferma({
      title: `Chiudere ${giorno}?`,
      message: `${quali} ${testoAvviso(prenotati)}`,
      confirmLabel: 'Chiudi il giorno',
      onConfirm: () => chiudi(classeIds),
    })
  }

  return (
    <CorniceFoglio titolo="Chiudi giorno" sottotitolo={giorno || 'Scegli il giorno'} laterale={laterale} onChiudi={onChiudi} bloccata={occupato}>
      <div className="flex flex-col gap-4">
        {sceltaLibera && (
          <div>
            <span className={ETICHETTA}>Giorno</span>
            <CustomDatePicker date={dataScelta} onChange={(d) => { setDataScelta(d); setScelte([]) }} placeholder="Scegli il giorno"
              ariaLabel="Scegli il giorno da chiudere" className={CAMPO} />
            {provato && !data && <p className="mt-1 text-[12.5px] font-semibold text-red-400">Scegli il giorno</p>}
            {passata && <p className="mt-1 text-[12.5px] font-semibold text-red-400">Scegli un giorno da oggi in poi</p>}
          </div>
        )}
        {giornoChiuso && <p className="text-[14px] font-semibold text-gray-300">Questo giorno è già chiuso.</p>}
        {!giornoChiuso && <>
        <div className="grid grid-cols-2 gap-1.5 bg-[#111] p-1.5 rounded-2xl border border-[#333]">
          {[[true, 'Tutto il box'], [false, 'Solo alcune classi']].map(([valore, testo]) => (
            <button key={testo} type="button" aria-pressed={tutto === valore} onClick={() => modo(valore)}
              className={`h-10 rounded-xl text-[14px] font-bold transition-colors ${tutto === valore ? 'bg-[#2a2a2a] text-white' : 'text-gray-400'}`}>
              {testo}
            </button>
          ))}
        </div>

        {!tutto && (
          <div>
            {sceglibili.length === 0 && <p className="text-[13px] text-gray-500">Nessuna classe da chiudere.</p>}
            <div className="flex flex-col gap-1.5">
              {sceglibili.map(c => (
                <label key={c.id} className="flex items-center gap-3 h-12 px-3.5 rounded-[14px] bg-white/[.04] border border-white/[.07] text-[15px] font-semibold text-white">
                  <input type="checkbox" checked={sceltevalide.includes(c.id)} onChange={() => spunta(c.id)}
                    className="w-5 h-5 accent-[#f1c517] shrink-0" />
                  <span className="truncate">{nomeConOra(c)}</span>
                </label>
              ))}
            </div>
            {provato && nessunaScelta && <p className="mt-1 text-[12.5px] font-semibold text-red-400">Scegli almeno una classe</p>}
          </div>
        )}

        <div>
          <label htmlFor="chiusura-nota" className={ETICHETTA}>Nota (facoltativa)</label>
          <input id="chiusura-nota" value={nota} onChange={e => setNota(e.target.value)} maxLength={NOTA_MAX}
            placeholder="Festa, gara, manutenzione…" className={CAMPO} />
        </div>

        {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}

        <button type="button" onClick={chiedi} disabled={occupato}
          className="h-12 rounded-xl bg-brand text-black font-black hover:brightness-110 disabled:opacity-60">
          Chiudi il giorno
        </button>
        </>}
      </div>
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </CorniceFoglio>
  )
}
