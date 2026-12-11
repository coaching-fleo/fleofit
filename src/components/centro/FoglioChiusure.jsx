// FoglioChiusure.jsx — l'elenco delle chiusure del box da oggi in poi, anche
// mesi avanti, con «Riapri», e «Nuova chiusura» per chiudere un giorno lontano
// (orario guidato, 12/12/2026; spec 2026-12-11-centro-orario-guidato).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import CorniceFoglio from '../CorniceFoglio'
import FoglioChiudiGiorno from './FoglioChiudiGiorno'
import { CustomConfirm } from '../CustomModals'
import { leggiChiusure, riapriGiorno } from '../../lib/centroDb'
import { oggiRoma } from '../../lib/centro'
import { nomeConOra } from '../../lib/centroSettimana'
import { mostraErrore } from '../../lib/alert'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'

export default function FoglioChiusure({ centroId, classi, laterale = false, onCambiato, onChiudi }) {
  // null = in lettura.
  const [chiusure, setChiusure] = useState(null)
  const [nuova, setNuova] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [conferma, setConferma] = useState(null)

  const leggi = useCallback(() => (
    leggiChiusure(centroId, oggiRoma())
      .then(r => setChiusure(r.chiusure))
      .catch(e => { console.warn('Chiusure non lette:', e); setChiusure([]) })
  ), [centroId])
  useEffect(() => { leggi() }, [leggi])

  // Una riga per data: «Tutto il box», oppure i nomi delle classi chiuse.
  const righe = useMemo(() => {
    const perData = new Map()
    for (const c of chiusure || []) perData.set(c.data, [...(perData.get(c.data) || []), c])
    return [...perData.entries()].map(([data, voci]) => {
      const nomi = voci.map(v => (classi || []).find(k => k.id === v.classe_id)).filter(Boolean).map(nomeConOra)
      const cosa = voci.some(v => !v.classe_id) ? 'Tutto il box' : (nomi.join(', ') || 'Alcune classi')
      const note = [...new Set(voci.map(v => v.nota).filter(Boolean))]
      const etichetta = format(parseISO(data), 'EEE d MMM', { locale: it })
      return { data, etichetta, ids: voci.map(v => v.id), testo: [etichetta, cosa, ...note].join(' · ') }
    })
  }, [chiusure, classi])

  const riapri = async (r) => {
    setOccupato(true)
    try {
      await riapriGiorno(r.ids)
      vibraSuccesso()
      onCambiato?.()
      await leggi()
    } catch (e) {
      console.warn('Giorno non riaperto:', e)
      mostraErrore('Non sono riuscito a riaprire il giorno.')
    } finally {
      setOccupato(false)
    }
  }
  // La stessa conferma del «Riapri» della settimana (SettimanaCentro).
  const chiediRiapri = (r) => {
    vibraScelta()
    setConferma({
      title: `Riaprire ${r.etichetta}?`,
      message: 'Le lezioni di quel giorno tornano prenotabili. Chi era prenotato non riceve avvisi.',
      confirmLabel: 'Riapri',
      onConfirm: () => riapri(r),
    })
  }

  return (
    <CorniceFoglio titolo="Chiusure" sottotitolo="Da oggi in poi" laterale={laterale} onChiudi={onChiudi} bloccata={occupato}>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => { vibraScelta(); setNuova(true) }}
          className="h-12 rounded-xl bg-brand text-black font-black hover:brightness-110">
          Nuova chiusura
        </button>
        {chiusure !== null && righe.length === 0 && (
          <p className="text-[13px] text-gray-500 text-center py-4">Nessuna chiusura in programma.</p>
        )}
        {righe.map(r => (
          <div key={r.data} data-testid="riga-chiusura"
            className="flex items-center gap-3 px-3.5 py-3 rounded-[14px] bg-white/[.04] border border-white/[.07]">
            <span className="flex-1 min-w-0 text-[14.5px] font-semibold text-white">{r.testo}</span>
            <button type="button" onClick={() => chiediRiapri(r)} disabled={occupato}
              className="shrink-0 h-9 px-3.5 rounded-full bg-white/[.07] text-[13px] font-bold text-white disabled:opacity-60">
              Riapri
            </button>
          </div>
        ))}
      </div>
      {nuova && (
        <FoglioChiudiGiorno centroId={centroId} data={null} classi={classi || []} chiusure={chiusure || []} laterale={laterale}
          onChiuso={() => { setNuova(false); onCambiato?.(); leggi() }}
          onCambiato={() => { onCambiato?.(); leggi() }} onChiudi={() => setNuova(false)} />
      )}
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </CorniceFoglio>
  )
}
