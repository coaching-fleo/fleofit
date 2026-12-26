// I riquadri del report: un quadrato per dato, sempre gli stessi e sempre allo
// stesso posto, per una settimana come per ventisei.
import Grafico from './Grafici'
import { CARTA, TOCCO, Frase, RigaSeduta, Valore } from './Pezzi'

const SEDUTE_IN_VISTA = 4
const TITOLO = 'text-[14px] font-bold text-gray-300'
/** Una settimana ha un giorno per colonna: le lettere sotto servono a leggerla. */
const aGiorni = (t) => t.punti?.length === 7 && t.punti.every(p => p.breve.length === 1)

function Quadrato({ t, onApri }) {
  const forma = 'p-4 h-full min-h-[172px] md:min-h-[204px] flex flex-col justify-between'
  // Senza dato il quadrato resta al suo posto e dice perché: se sparisse, gli
  // altri si sposterebbero cambiando periodo.
  if (t.valore == null) return (
    <section aria-label={`${t.titolo}, senza dati`} className={`${CARTA} ${forma}`}>
      <span className={TITOLO}>{t.titolo}</span>
      <span><span className="block text-[34px] font-black leading-none text-gray-500">—</span><Frase t={t} className="mt-1.5" /></span>
    </section>
  )
  return (
    <button type="button" onClick={() => onApri(t)} className={`${TOCCO} ${forma}`}>
      <span className={TITOLO}>{t.titolo}</span>
      <Grafico t={t} altezza={aGiorni(t) ? 32 : 46} etichette={aGiorni(t)} />
      <span><Valore t={t} /><Frase t={t} className="mt-1.5" /></span>
    </button>
  )
}

function Sedute({ t, onApri, onSeduta }) {
  const recenti = t.sedute.filter(s => s.passata).slice(0, SEDUTE_IN_VISTA)
  const viste = recenti.length ? recenti : t.sedute.slice(-SEDUTE_IN_VISTA)
  return (
    <section aria-label={t.titolo} className={`${CARTA} p-4 md:col-span-2`}>
      <h2 className={TITOLO}>{t.titolo}</h2>
      <ul className="mt-2 md:grid md:grid-cols-2 md:gap-x-8">{viste.map(s => <RigaSeduta key={s.id} s={s} onSeduta={onSeduta} />)}</ul>
      {t.sedute.length > viste.length && (
        <button type="button" onClick={() => onApri(t)} className="mt-3 w-full min-h-11 rounded-xl bg-white/[.07] text-[14px] font-bold text-white hover:bg-white/[.1]">Vedi tutte ({t.sedute.length})</button>
      )}
    </section>
  )
}

const Vuota = ({ t }) => (
  <section aria-label={`${t.titolo}, senza dati`} className={`${CARTA} p-4 ${t.grafico === 'sedute' ? 'md:col-span-2' : ''}`}>
    <span className={TITOLO}>{t.titolo}</span><Frase t={t} className="mt-1.5" />
  </section>
)

/** 🔴 La fonte resta in pagina accanto ai dati dell'orologio: la vogliono le linee guida di Garmin. */
function Fonte({ tessere }) {
  const con = tessere.filter(t => t.fonte && t.valore != null)
  if (!con.length) return null
  const tutte = [...new Set(con.flatMap(t => t.fonte.split(' e ')))]
  // Col modello scritto («Garmin Forerunner 265») il solo «Garmin» sarebbe un doppione.
  const fonti = tutte.filter(f => !tutte.some(g => g.startsWith(`${f} `)))
  return <p className="px-1 text-[13px] font-medium leading-snug text-gray-400">{con.map((t, i) => (i ? t.titolo.toLowerCase() : t.titolo)).join(', ')}: dati da {fonti.join(' e ')}.</p>
}

export function Riquadri({ tessere, onApri, onSeduta }) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-fr gap-3">
        {tessere.filter(t => !t.larga).map(t => <Quadrato key={t.chiave} t={t} onApri={onApri} />)}
      </div>
      <Fonte tessere={tessere} />
      <div className="grid md:grid-cols-2 gap-3">
        {tessere.filter(t => t.larga).map(t => (t.valore == null ? <Vuota key={t.chiave} t={t} /> : t.grafico === 'sedute' ? <Sedute key={t.chiave} t={t} onApri={onApri} onSeduta={onSeduta} /> : (
          <button key={t.chiave} type="button" onClick={() => onApri(t)} className={`${TOCCO} p-4 flex flex-col justify-start`}>
            <span className={TITOLO}>{t.titolo}</span>
            <span className="block mt-2"><Valore t={t} /><Frase t={t} className="mt-1.5 mb-3" /></span>
            <Grafico t={t} />
          </button>
        )))}
      </div>
    </>
  )
}
