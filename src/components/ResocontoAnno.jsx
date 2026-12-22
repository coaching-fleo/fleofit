// «Il tuo <anno>» a pagine (proposta C, scelta il 14/12/2026), dal 21/12/2026
// A SCHERMO INTERO COME UNA STORIA DI INSTAGRAM (richiesta del committente):
// prima era un foglio dal basso con la grafica rimpicciolita all'80%.
// Stessa cornice del recap dopo l'allenamento (`FoglioRecap` di RecapUI):
// - le pagine AVANZANO DA SOLE (`DURATA_PAGINA`), la barra in cima si riempie;
// - TENERE PREMUTO METTE IN PAUSA; a sinistra si torna, a destra si avanza;
// - l'ULTIMA pagina (la frase dell'anno) non si chiude da sola: porta Salva e
//   Condividi, ed è quella che si esporta;
// - con «Riduci movimento» non avanza da sola: si va avanti toccando;
// - si chiude con la X o trascinando giù.
// La grafica (360×640, 9:16) si allarga fino a riempire lo schermo: larga
// quanto il telefono, se l'altezza lo consente; sennò alta quanto lo spazio
// fra la testata e il piede, centrata sullo stesso nero.
// Pigro, dentro FestaAtleta: html-to-image si carica solo quando si esporta,
// come in WorkoutDetail (CLAUDE.md §9).
//
// ⚠️ La grafica è tutta in `style` inline, come GraficaStoria: html-to-image
// clona il nodo e una variabile CSS lì dentro non si risolve.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Download, Send, Loader2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { useBottomSheet } from '../useBottomSheet'
import { menoMovimento } from '../useNumeroCheSale'
import { salvaInGalleria } from '../lib/galleria'
import { VETRO, BOTTONE_QUIETO, BOTTONE_BRAND } from '../lib/stiliCard'
import { CustomAlert } from './CustomModals'
import { LARGHEZZA, ALTEZZA, PaginaAnno, GraficaFrase } from './PagineAnno'
import { pagineAnno } from '../lib/annoAtleta'

const FATTORE = 3

// Quanto resta a schermo una pagina: la figura cresce in ~1 s, poi si legge.
const DURATA_PAGINA = 5000
// Oltre questo il tocco è una tenuta (pausa), non un passo avanti.
const MS_TENUTA = 220

/** La scala che fa stare la grafica 9:16 nella sua cornice, misurata sul nodo. */
function useScala() {
  const cornice = useRef(null)
  const [scala, setScala] = useState(1)
  useLayoutEffect(() => {
    const el = cornice.current
    if (!el) return undefined
    const misura = () => { if (el.clientWidth) setScala(el.clientWidth / LARGHEZZA) }
    misura()
    if (typeof ResizeObserver !== 'function') return undefined
    const o = new ResizeObserver(misura)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return [cornice, scala]
}

export default function ResocontoAnno({ resoconto, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, classeFoglio } = useBottomSheet(onChiudi)
  const nodo = useRef(null)
  const pagine = pagineAnno(resoconto)
  // Le pagine dei fatti più la frase finale.
  const totale = pagine.length + 1
  const [pagina, setPagina] = useState(0)
  const [progresso, setProgresso] = useState(0)
  // Il verso dell'ultimo passaggio (21/12/2026): avanti la pagina entra da
  // destra, indietro da sinistra, come nel profilo (`passo-entra`/`ritorno-entra`
  // di index.css, ferme con «Riduci movimento»). Alla prima apertura nessuno.
  const [verso, setVerso] = useState(null)
  const ultima = pagina >= totale - 1
  const [occupato, setOccupato] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)
  const [cornice, scala] = useScala()
  const inPausa = useRef(false)
  const premuto = useRef(null)
  const tenuta = useRef(false)
  const nomeFile = `pushfit_${resoconto.anno}.png`

  // Va a una pagina e ne azzera il tempo (qui e non nell'effetto: vedi FoglioRecap).
  const mostra = (n) => {
    const nuova = Math.max(0, Math.min(totale - 1, n))
    if (nuova === pagina) return
    setVerso(nuova > pagina ? 'avanti' : 'indietro')
    setPagina(nuova)
    setProgresso(0)
  }

  // Il tempo della pagina. Sull'ultima si ferma: porta Salva e Condividi.
  const attivo = !menoMovimento() && !ultima && !alertInfo
  useEffect(() => {
    if (!attivo) return undefined
    let frame
    let trascorso = 0
    let prima = performance.now()
    const passo = (ora) => {
      if (!inPausa.current) trascorso += ora - prima
      prima = ora
      const quota = Math.min(1, trascorso / DURATA_PAGINA)
      setProgresso(quota)
      if (quota >= 1) { mostra(pagina + 1); return }
      frame = requestAnimationFrame(passo)
    }
    frame = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, attivo])

  // Le frecce della tastiera, come i due tocchi.
  useEffect(() => {
    const tasto = (e) => {
      if (e.key === 'ArrowRight') mostra(pagina + 1)
      if (e.key === 'ArrowLeft') mostra(pagina - 1)
    }
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina])

  const zona = (delta) => ({
    onPointerDown: () => { premuto.current = performance.now(); tenuta.current = false; inPausa.current = true },
    onPointerUp: () => {
      inPausa.current = false
      if (premuto.current != null) tenuta.current = performance.now() - premuto.current > MS_TENUTA
      premuto.current = null
    },
    onPointerCancel: () => { inPausa.current = false; premuto.current = null; tenuta.current = true },
    onPointerLeave: () => { inPausa.current = false },
    onClick: () => {
      if (tenuta.current) { tenuta.current = false; return }
      mostra(pagina + delta)
    },
  })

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
    <div role="dialog" aria-modal="true" aria-label={`Il tuo ${resoconto.anno}`} style={stileFoglio}
      className={`fixed inset-0 z-[160] bg-[#0B0B0B] flex flex-col items-center touch-none ${classeFoglio}`}>
      {/* La striscia da trascinare giù per chiudere, sopra la storia. */}
      <div {...maniglia} role="button" tabIndex={-1} aria-label="Trascina giù per chiudere"
        className="w-full shrink-0 pt-[var(--margine-alto)] pb-1.5 flex justify-center cursor-grab">
        <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-white/25" />
      </div>

      {/* La storia: 9:16, larga quanto lo schermo se l'altezza basta. */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center">
        <div ref={cornice} className="relative overflow-hidden rounded-[18px]"
          style={{ width: 'min(100vw, calc((100dvh - var(--margine-alto) - 104px - env(safe-area-inset-bottom)) * 0.5625))', aspectRatio: '9 / 16' }}>
          {/* `key` sulla pagina: a ogni passaggio la pagina rientra e l'animazione riparte.
              Il movimento sta sul contenitore, la scala sul figlio: i due `transform` non si pestano. */}
          <div key={pagina} data-verso={verso || undefined}
            className={verso === 'avanti' ? 'passo-entra' : verso === 'indietro' ? 'ritorno-entra' : ''}>
            <div aria-hidden="true" style={{ width: LARGHEZZA, height: ALTEZZA, transform: `scale(${scala})`, transformOrigin: 'top left' }}>
              {ultima ? <GraficaFrase r={resoconto} animata /> : <PaginaAnno p={pagine[pagina]} r={resoconto} />}
            </div>
          </div>

          {/* Le due metà: a sinistra si torna, a destra si avanza; tenere premuto ferma. */}
          <button type="button" {...zona(-1)} aria-label="Pagina precedente" className="absolute inset-y-0 left-0 w-[32%]" />
          <button type="button" {...zona(+1)} aria-label="Pagina successiva" className="absolute inset-y-0 right-0 w-[68%]" />

          {/* In cima, sopra la grafica: le barre delle pagine e la X, come su Instagram. */}
          <div className="absolute top-0 inset-x-0 px-3 pt-2.5 flex items-center gap-1.5">
            {Array.from({ length: totale }, (_, i) => {
              const quota = i < pagina ? 1 : i > pagina ? 0 : (attivo ? progresso : 1)
              return (
                <button key={i} type="button" onClick={() => mostra(i)} aria-label={`Pagina ${i + 1} di ${totale}`}
                  aria-current={i === pagina || undefined} className="flex-1 py-2">
                  <span className="block h-[3px] rounded-full bg-white/25 overflow-hidden">
                    <span aria-hidden="true" className="block h-full rounded-full bg-white" style={{ width: `${quota * 100}%` }} />
                  </span>
                </button>
              )
            })}
            <button type="button" onClick={chiudi} aria-label="Chiudi"
              className={`tocco-ampio ${VETRO} w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ml-1`}>
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Il piede ha sempre la stessa altezza: la storia non salta fra le pagine. */}
      <div className="w-full max-w-[480px] shrink-0 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] flex items-center gap-2.5 min-h-[88px]">
        {ultima ? (
          <>
            <button type="button" onClick={() => esporta('galleria')} disabled={occupato} className={`${BOTTONE_QUIETO} inline-flex items-center justify-center gap-2`}>
              {occupato ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />} Salva
            </button>
            <button type="button" onClick={() => esporta('condividi')} disabled={occupato} className={`${BOTTONE_BRAND} inline-flex items-center justify-center gap-2`}>
              {occupato ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} Condividi
            </button>
          </>
        ) : (
          <p className="flex-1 text-center text-[12px] font-semibold text-muted whitespace-nowrap">
            Tocca a destra per continuare · tieni premuto per fermare
          </p>
        )}
      </div>

      {/* La grafica da esportare, a misura piena, fuori schermo (mai display:none, §9). */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}>
        <GraficaFrase r={resoconto} nodoRef={nodo} />
      </div>
      {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
    </div>,
    document.body,
  )
}
