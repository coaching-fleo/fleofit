// «Il tuo <anno>» a pagine (scelta del committente, 14/12/2026, proposta C):
// un fatto per pagina, poi la frase finale, che è quella che si salva o si
// condivide. Il logo PUSHFIT sta in OGNI pagina (richiesta esplicita).
//
// ⚠️ Tutto in `style` inline, come GraficaStoria: html-to-image clona il nodo
// e una variabile CSS lì dentro non si risolve.
import { BRAND } from '../lib/colori'
import { numeroAnno, testoTempo, nomeMese } from '../lib/annoAtleta'
import Logo from './Logo'

export const LARGHEZZA = 360
export const ALTEZZA = 640
const FONT = 'Inter, system-ui, sans-serif'

const fondo = {
  width: LARGHEZZA, height: ALTEZZA, background: '#0B0B0B', color: '#fff', boxSizing: 'border-box',
  fontFamily: FONT, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column',
}
const piede = <div style={{ marginTop: 'auto' }}><Logo altezza={20} /></div>

export function PaginaAnno({ p }) {
  const corpo = p.parola ? (p.grande.length > 7 ? 62 : 84) : (p.grande.length > 3 ? 120 : 160)
  return (
    <div style={{ ...fondo, padding: '40px 28px 30px' }}>
      <div style={{ marginTop: 'auto' }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#c9ccd2' }}>{p.sopra}</div>
        <div style={{ fontSize: corpo, fontWeight: 900, letterSpacing: -corpo * 0.06, lineHeight: 0.9, color: BRAND, marginTop: 14, textTransform: p.parola ? 'capitalize' : 'none' }}>{p.grande}</div>
        {p.sotto && <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.6, marginTop: 12 }}>{p.sotto}</div>}
      </div>
      {piede}
    </div>
  )
}

/** L'ultima pagina, quella da condividere: l'anno detto in una frase. */
export function GraficaFrase({ r, nodoRef }) {
  const forte = { color: '#fff', fontWeight: 900 }
  return (
    <div ref={nodoRef} style={{ ...fondo, padding: '44px 28px 30px' }}>
      <div style={{ fontSize: 22, fontWeight: 800 }}>Il mio {r.anno}</div>
      <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1.4, lineHeight: 1.08, color: '#7d828b', marginTop: 'auto' }}>
        <span style={forte}>{numeroAnno(r.allenamenti)} allenamenti</span>, <span style={forte}>{testoTempo(r.minuti)}</span> di lavoro
        {r.km != null && <>, <span style={forte}>{numeroAnno(r.km)} km</span> di corsa</>}.
        {' '}Il mese più forte è stato <span style={{ ...forte, color: BRAND }}>{nomeMese(r.anno, r.meseMigliore.mese)}</span>.
      </div>
      <div style={{ marginTop: 40 }}><Logo altezza={20} /></div>
    </div>
  )
}
