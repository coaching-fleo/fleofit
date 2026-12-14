// «Il tuo <anno>»: il foglio a pagine (proposta C, scelta il 14/12/2026). Si
// tocca per andare avanti (il terzo sinistro torna indietro); l'ultima pagina,
// la frase dell'anno, è quella che si salva o si condivide. Pigro, dentro FestaAtleta: html-to-image si carica solo
// quando si esporta, come in WorkoutDetail (CLAUDE.md §9).
//
// ⚠️ La grafica è tutta in `style` inline, come GraficaStoria: html-to-image
// clona il nodo e una variabile CSS lì dentro non si risolve.
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Download, Send, Loader2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { useBottomSheet } from '../useBottomSheet'
import { salvaInGalleria } from '../lib/galleria'
import { CustomAlert } from './CustomModals'
import { LARGHEZZA, ALTEZZA, PaginaAnno, GraficaFrase } from './PagineAnno'
import { pagineAnno } from '../lib/annoAtleta'

const FATTORE = 3

export default function ResocontoAnno({ resoconto, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const nodo = useRef(null)
  const pagine = pagineAnno(resoconto)
  const [pagina, setPagina] = useState(0)
  const ultima = pagina >= pagine.length
  const sfoglia = (avanti) => setPagina(p => Math.max(0, Math.min(pagine.length, p + (avanti ? 1 : -1))))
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
            la frase finale a misura piena, fuori schermo (mai display:none, §9). */}
        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <div role="button" tabIndex={0} aria-label={ultima ? 'Pagina precedente' : 'Pagina successiva'}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              sfoglia(e.clientX - r.left > r.width / 3 && !ultima)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sfoglia(true) }
              if (e.key === 'ArrowLeft') { e.preventDefault(); sfoglia(false) }
            }}
            style={{ width: LARGHEZZA * 0.8, height: ALTEZZA * 0.8, borderRadius: 18, overflow: 'hidden', position: 'relative', cursor: 'pointer' }}>
            <div style={{ transform: 'scale(0.8)', transformOrigin: 'top left' }}>
              {ultima ? <GraficaFrase r={resoconto} /> : <PaginaAnno key={pagina} p={pagine[pagina]} r={resoconto} />}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', top: 10, left: 12, right: 12, display: 'flex', gap: 4 }}>
              {[...pagine, null].map((_, i) => (
                <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= pagina ? '#fff' : 'rgba(255,255,255,.22)' }} />
              ))}
            </div>
          </div>
        </div>
        <p className={`text-center text-[12.5px] font-semibold text-gray-500 shrink-0 ${ultima ? 'invisible' : ''}`}>
          Tocca per andare avanti
        </p>
        <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}>
          <GraficaFrase r={resoconto} nodoRef={nodo} />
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
