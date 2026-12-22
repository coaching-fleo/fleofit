// ElencoGruppi — la grafica comune alle pagine «Gruppi» e «Team» (22/12/2026).
// 🔴 Comune è solo la grafica: ogni pagina passa il SUO elenco, mai i due insieme.
import { Plus } from 'lucide-react'
import { RigaGruppo } from './GruppoUI'
import { SezioneTeam, TestataTeam, VuotoTeam } from './TeamUI'

const GRIGLIA = 'grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3'

/**
 * `elenco`: null finché si legge. `nuovo`: l'etichetta del bottone, null = niente
 * creazione. `vuoto`: `{ titolo, dettaglio, azione }`. Chi è `altrui` (i team degli
 * altri coach, li vede un admin) e chi è `chiuso` stanno in fondo, a parte.
 */
export default function ElencoGruppi({ titolo, spiega, nuovo, vuoto, elenco, errore, onRiprova, onNuovo, onApri, onIndietro }) {
  const miei = (elenco || []).filter(g => !g.chiuso && !g.altrui)
  const altrui = (elenco || []).filter(g => !g.chiuso && g.altrui)
  const archiviati = (elenco || []).filter(g => g.chiuso)
  const lista = (l) => l.map(g => <RigaGruppo key={g.id} gruppo={g} onApri={() => onApri(g)} />)
  return (
    <div className="min-h-screen text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)] max-w-[1120px] mx-auto">
      <TestataTeam largo titolo={titolo} onIndietro={onIndietro}
        azione={elenco && nuovo && (
          <button type="button" onClick={onNuovo} className="shrink-0 min-h-11 inline-flex items-center gap-1.5 rounded-[13px] bg-brand text-black px-4 text-[14px] font-black hover:brightness-110 transition">
            <Plus size={17} strokeWidth={2.6} aria-hidden="true" />{nuovo}
          </button>
        )} />
      <p className="px-1 text-[14px] leading-snug text-gray-300">{spiega}</p>
      {errore && !elenco && (
        <div role="alert" className="mt-6 text-center flex flex-col items-center gap-3">
          <p className="text-[15px] text-gray-300">Non riesco a caricare l'elenco. Controlla la connessione.</p>
          <button type="button" onClick={onRiprova} className="min-h-11 px-5 rounded-full bg-white/10 font-bold text-[14px]">Riprova</button>
        </div>
      )}
      {!elenco && !errore && <div aria-hidden="true" className={`mt-5 ${GRIGLIA}`}>{[0, 1, 2].map(i => <div key={i} className="h-[132px] rounded-[22px] bg-white/[.04] animate-pulse" />)}</div>}
      {elenco && (
        <div className="cascata flex flex-col gap-7 mt-5">
          {miei.length === 0 && <VuotoTeam titolo={vuoto.titolo} dettaglio={vuoto.dettaglio} azione={vuoto.azione} onAzione={onNuovo} />}
          {miei.length > 0 && <ul className={GRIGLIA}>{lista(miei)}</ul>}
          {altrui.length > 0 && <SezioneTeam etichetta="Di altri coach"><ul className={GRIGLIA}>{lista(altrui)}</ul></SezioneTeam>}
          {archiviati.length > 0 && <SezioneTeam etichetta="Archiviati"><ul className={`${GRIGLIA} opacity-60`}>{lista(archiviati)}</ul></SezioneTeam>}
        </div>
      )}
    </div>
  )
}
