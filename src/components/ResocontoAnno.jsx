// «Il tuo <anno>»: il foglio con la grafica 9:16 da salvare o condividere come
// storia (14/12/2026). Pigro, dentro FestaAtleta: html-to-image si carica solo
// quando si esporta, come in WorkoutDetail (CLAUDE.md §9).
//
// ⚠️ La grafica è tutta in `style` inline, come GraficaStoria: html-to-image
// clona il nodo e una variabile CSS lì dentro non si risolve.
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { X, Download, Send, Loader2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { useBottomSheet } from '../useBottomSheet'
import { salvaInGalleria } from '../lib/galleria'
import { BRAND } from '../lib/colori'
import { CustomAlert } from './CustomModals'
import Logo from './Logo'
import { testoTempo } from './FestaAtletaUI'

const LARGHEZZA = 360
const ALTEZZA = 640
const FATTORE = 3
const GIALLO = BRAND
const NOMI_CATEGORIA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym', Custom: 'Allenamento libero' }

const numero = (n) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 })

/** Le celle della grafica: solo i numeri che esistono (mai uno zero, mai un dato inventato). */
export function celleAnno(r) {
  const celle = [
    { valore: numero(r.allenamenti), etichetta: 'allenamenti' },
    { valore: testoTempo(r.minuti).split(' ')[0], etichetta: testoTempo(r.minuti).split(' ').slice(1).join(' ') },
  ]
  if (r.km != null) celle.push({ valore: numero(r.km), etichetta: 'km di corsa' })
  if (r.rpeMedio != null) celle.push({ valore: numero(r.rpeMedio), etichetta: 'RPE medio' })
  return celle
}

function GraficaAnno({ resoconto, nodoRef }) {
  const r = resoconto
  const mese = format(new Date(r.anno, r.meseMigliore.mese, 1), 'MMMM', { locale: it })
  return (
    <div ref={nodoRef} style={{
      width: LARGHEZZA, height: ALTEZZA, background: '#0B0B0B', color: '#fff', boxSizing: 'border-box',
      padding: '44px 28px 36px', display: 'flex', flexDirection: 'column', fontFamily: 'Inter, sans-serif',
    }}>
      <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: GIALLO }}>Il mio anno</div>
      <div style={{ fontSize: 84, fontWeight: 900, letterSpacing: -3, lineHeight: 1, marginTop: 6 }}>{r.anno}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 34 }}>
        {celleAnno(r).map(c => (
          <div key={c.etichetta} style={{ background: '#1e1e1e', border: '1px solid #2a2a2a', borderRadius: 18, padding: '16px 14px' }}>
            <div style={{ fontSize: 36, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}>{c.valore}</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#9ca3af', marginTop: 6 }}>{c.etichetta}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 22, fontSize: 15, fontWeight: 600, color: '#d1d5db', lineHeight: 1.45 }}>
        {r.categoria && NOMI_CATEGORIA[r.categoria] && <div>Più fatto: <b style={{ color: '#fff' }}>{NOMI_CATEGORIA[r.categoria]}</b></div>}
        <div>Mese migliore: <b style={{ color: '#fff' }}>{mese}</b>, {r.meseMigliore.quanti} allenamenti</div>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'center' }}>
        <Logo altezza={22} />
      </div>
    </div>
  )
}

export default function ResocontoAnno({ resoconto, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const nodo = useRef(null)
  const [occupato, setOccupato] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)
  const nomeFile = `pushfit_${resoconto.anno}.png`

  const esporta = async (modo) => {
    if (!nodo.current || occupato) return
    setOccupato(true)
    try {
      const { toPng, toBlob } = await import('html-to-image')
      const opzioni = { pixelRatio: FATTORE, cacheBust: true, width: LARGHEZZA, height: ALTEZZA }
      if (Capacitor.isNativePlatform()) {
        const dataUrl = await toPng(nodo.current, opzioni)
        const file = await Filesystem.writeFile({ path: nomeFile, data: dataUrl.split(',')[1], directory: Directory.Cache })
        if (modo === 'galleria') {
          await salvaInGalleria(file.uri, nomeFile)
          setAlertInfo({ title: 'Salvata', message: 'La grafica è nella tua galleria, pronta da pubblicare.', type: 'success' })
        } else {
          await Share.share({ title: `Il mio ${resoconto.anno}`, files: [file.uri] })
        }
      } else {
        const blob = await toBlob(nodo.current, opzioni)
        if (!blob) throw new Error('grafica vuota')
        const fileWeb = new File([blob], nomeFile, { type: 'image/png' })
        if (modo === 'condividi' && navigator.canShare && navigator.canShare({ files: [fileWeb] })) {
          await navigator.share({ files: [fileWeb], title: `Il mio ${resoconto.anno}` })
        } else {
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.download = nomeFile
          link.href = url
          link.click()
          URL.revokeObjectURL(url)
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError' || /cancel/i.test(e?.message || '')) return
      console.error('Errore generando la grafica dell\'anno', e)
      setAlertInfo({ title: 'Errore', message: 'Non è stato possibile generare la grafica.', type: 'error' })
    } finally {
      setOccupato(false)
    }
  }

  return createPortal(
    <div className={`fixed inset-0 z-[120] flex flex-col justify-end bg-black/90 touch-none ${classeVelo}`}
      style={stileVelo} onClick={chiudi}>
      <div role="dialog" aria-label={`Il tuo ${resoconto.anno}`} onClick={(e) => e.stopPropagation()} style={stileFoglio}
        className={`bg-[#141416] border-t border-white/[.09] rounded-t-3xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]
                    flex flex-col gap-3 h-[92dvh] shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}>
        <button type="button" aria-label="Chiudi" {...maniglia}
          className="w-full pt-3 pb-1.5 -mx-4 px-4 flex justify-center shrink-0 touch-none cursor-grab group">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20 group-hover:bg-white/35" />
        </button>
        <div className="flex items-center shrink-0">
          <h2 className="text-[17px] font-black tracking-tight flex-1">Il tuo {resoconto.anno}</h2>
          <button type="button" aria-label="Chiudi" onClick={chiudi}
            className="-mr-1.5 w-10 h-10 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/[.06]">
            <X size={19} />
          </button>
        </div>

        {/* L'anteprima è la grafica vera riscalata con CSS; quella esportata è
            la stessa a misura piena, fuori schermo (mai display:none, §9). */}
        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <div style={{ width: LARGHEZZA * 0.8, height: ALTEZZA * 0.8, borderRadius: 18, overflow: 'hidden' }}>
            <div style={{ transform: 'scale(0.8)', transformOrigin: 'top left' }}>
              <GraficaAnno resoconto={resoconto} />
            </div>
          </div>
        </div>
        <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}>
          <GraficaAnno resoconto={resoconto} nodoRef={nodo} />
        </div>

        <div className="flex gap-2.5 shrink-0">
          <button type="button" onClick={() => esporta('galleria')} disabled={occupato}
            className="flex-1 h-[52px] rounded-2xl bg-white/[.07] border border-white/[.12] text-white font-bold text-[15px] flex items-center justify-center gap-2 disabled:opacity-50">
            {occupato ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />} Salva
          </button>
          <button type="button" onClick={() => esporta('condividi')} disabled={occupato}
            className="flex-1 h-[52px] rounded-2xl bg-brand text-black font-bold text-[15px] flex items-center justify-center gap-2 disabled:opacity-50">
            {occupato ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} Condividi
          </button>
        </div>
      </div>
      {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
    </div>,
    document.body,
  )
}
