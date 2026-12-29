// Tre argomenti, tre colonne: in ognuna un grafico che guida e gli altri
// numeri in righe. Sul telefono le stesse tre sezioni, una sotto l'altra. Le usano il
// report di un atleta (`COLONNE`) e quello della squadra, che passa le sue.
import Grafico from './Grafici'
import { CARTA, Frase, RigaSeduta, Valore } from './Pezzi'
import GraficoGrande from './GraficoGrande'

const SEDUTE_IN_VISTA = 4
const COLONNE = [
  { titolo: 'Allenamento', guida: 'carico', righe: ['allenamenti', 'tempo', 'sforzo', 'duri', 'piace'] },
  { titolo: 'Recupero', guida: 'sonno', righe: ['battito', 'variabilita'], fondo: 'comesta' },
  { titolo: 'Corsa e forza', guida: 'km', righe: ['corsa', 'chili'], fondo: 'stazioni' },
]
const VOCE = 'w-full text-left rounded-xl transition-colors enabled:hover:bg-white/[.05]'

// Con tre colonne in meno di 1200px (l'iPhone Duo aperto, o la lista degli atleti di fianco:
// si misura il contenitore, non la finestra) lo spazio è poco: la frase va sotto
// il numero, e le righe perdono il disegno prima del nome.
function Guida({ t, desktop, alta, onApri }) {
  return (
    <div className={alta ? 'min-h-[274px] @max-[1199px]:min-h-[318px]' : ''}>
      <button type="button" onClick={() => onApri(t)} disabled={t.valore == null} className={`${VOCE} py-1`}>
        <span className="block text-[14px] font-bold text-gray-300">{t.titolo}</span>
        <span className={`mt-2 flex items-baseline justify-between gap-4 ${desktop ? '@max-[1199px]:flex-col @max-[1199px]:gap-1' : ''}`}>
          <span className={`shrink-0 ${desktop ? '@max-[1199px]:min-h-10' : ''}`}>{t.valore == null ? <span className="text-[40px] font-black leading-none text-gray-500">—</span> : <Valore t={t} misura="text-[40px]" parola="text-[34px]" />}</span>
          <Frase t={t} className={desktop ? '@min-[1200px]:text-right @max-[1199px]:min-h-[40px]' : 'text-right'} />
        </span>
      </button>
      {t.valore != null && <div className="mt-4"><GraficoGrande t={t} altezza={116} etichette={desktop ? 4 : 5} /></div>}
    </div>
  )
}

function Riga({ t, desktop, onApri }) {
  const vuota = t.valore == null
  return (
    <li className="border-t border-white/[.07]">
      <button type="button" disabled={vuota} onClick={() => onApri(t)} className={`${VOCE} min-h-[60px] py-2 flex items-center gap-3`}>
        <span className="flex-1 min-w-0"><span className="block text-[14px] font-bold text-white">{t.titolo}</span><Frase t={t} className="[text-wrap:balance]" /></span>
        {!vuota && <span className={`w-[64px] shrink-0 ${desktop ? '@max-[999px]:hidden' : ''}`}><Grafico t={t} altezza={26} /></span>}
        <span className="min-w-[84px] shrink-0 flex justify-end">{vuota ? <span className="text-[20px] font-black text-gray-500">—</span> : <Valore t={t} misura="text-[20px]" parola="text-[17px]" />}</span>
      </button>
    </li>
  )
}

function Fondo({ t, desktop, onApri }) {
  return (
    <div className="border-t border-white/[.07] pt-3">
      <button type="button" disabled={t.valore == null} onClick={() => onApri(t)} className={`${VOCE} py-1`}>
        <span className="flex items-baseline justify-between gap-4"><span className="text-[14px] font-bold text-white">{t.titolo}</span>{t.valore != null && <Valore t={t} misura="text-[20px]" parola="text-[17px]" />}</span>
        <Frase t={t} />
      </button>
      {t.valore != null && <div className="mt-2"><Grafico t={t} colonne={desktop ? 'grid-cols-1 @min-[1000px]:grid-cols-2' : undefined} /></div>}
    </div>
  )
}

function Sedute({ t, desktop, onApri, onSeduta }) {
  const recenti = t.sedute.filter(s => s.passata).slice(0, SEDUTE_IN_VISTA)
  const viste = recenti.length ? recenti : t.sedute.slice(-SEDUTE_IN_VISTA)
  return (
    <section aria-label={t.titolo} className={`${CARTA} p-5`}>
      <h2 className="text-[20px] font-black tracking-[-.02em] text-white">{t.titolo}</h2>
      {t.valore == null && <Frase t={t} className="mt-2" />}
      <ul className={`mt-3 ${desktop ? 'grid grid-cols-2 gap-x-8' : ''}`}>{viste.map(s => <RigaSeduta key={s.id} s={s} onSeduta={onSeduta} />)}</ul>
      {t.sedute.length > viste.length && (
        <button type="button" onClick={() => onApri(t)} className="mt-3 w-full min-h-11 rounded-xl bg-white/[.07] text-[14px] font-bold text-white hover:bg-white/[.1]">Vedi tutte ({t.sedute.length})</button>
      )}
    </section>
  )
}

/** 🔴 La fonte resta in pagina accanto ai dati dell'orologio: la vogliono le linee guida di Garmin. */
function Fonte({ tessere }) {
  const con = tessere.filter(t => t.fonte && t.valore != null)
  if (!con.length) return null
  const tutte = [...new Set(con.flatMap(t => t.fonte.split(' e ')))]
  // Col modello scritto («Garmin Forerunner 265») il solo «Garmin» sarebbe un doppione.
  const fonti = tutte.filter(f => !tutte.some(g => g.startsWith(`${f} `)))
  return <p className="px-1 text-[13px] font-medium leading-snug text-gray-400">{con.map((t, i) => (i ? t.titolo.toLowerCase() : t.titolo)).join(', ')}: dati da {fonti.join(' e ')}.</p>
}

export default function TreColonne({ tessere, colonne = COLONNE, desktop, onApri, onSeduta }) {
  const di = (chiave) => tessere.find(t => t.chiave === chiave)
  // Le tre righe partono alla stessa altezza, ma se nessuna ha un grafico non si tiene un posto vuoto.
  const conGrafico = colonne.some(c => di(c.guida).valore != null)
  return (
    <>
      <div className="@container">
      <div className={`grid gap-3 ${desktop ? 'grid-cols-3' : ''}`}>
        {colonne.map(c => (
          <section key={c.titolo} aria-label={c.titolo} className={`${CARTA} p-5`}>
            <h2 className="mb-4 text-[20px] font-black tracking-[-.02em] text-white">{c.titolo}</h2>
            <Guida alta={desktop && conGrafico} t={di(c.guida)} desktop={desktop} onApri={onApri} />
            <ul className="mt-4">{c.righe.map(r => <Riga key={r} t={di(r)} desktop={desktop} onApri={onApri} />)}</ul>
            {c.fondo && <Fondo t={di(c.fondo)} desktop={desktop} onApri={onApri} />}
          </section>
        ))}
      </div>
      </div>
      <Fonte tessere={tessere} />
      {di('sedute') && <Sedute t={di('sedute')} desktop={desktop} onApri={onApri} onSeduta={onSeduta} />}
    </>
  )
}
