// SceltaWorkout — la lista da cui si sceglie UN workout dell'archivio, comune ad
// «Assegna workout» (gruppi e team) e «Crea una sfida» (22/12/2026). Le regole sono
// quelle dell'archivio del coach (`useArchivioCoach`): fuori gare, allenamenti liberi
// e copie delle settimane. Scelto il workout, la lista lascia il posto a una riga
// con «Cambia».
import { useArchivioCoach } from '../useArchivioCoach'
import { separaCodice } from '../lib/codiceWorkout'
import { metaWorkout } from '../lib/rigaArchivio'
import { LABEL, META } from '../lib/stiliCard'
import { vibraScelta } from '../lib/aptica'
import { CampoRicerca } from './ArchivioUI'

const COLORE = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym', Custom: 'bg-custom' }
const nomeWorkout = (w) => separaCodice(w?.title || '').nome || w?.title || 'Allenamento'

function Lista({ onScegli }) {
  const { testo, setTesto, stato, altriInCorso, mostraAltri } = useArchivioCoach()
  const { caricato, workouts, altri, errore } = stato
  return (
    <div className="flex flex-col gap-2.5">
      <div className="-mt-3.5"><CampoRicerca valore={testo} onCambia={setTesto} etichetta="Cerca un workout" placeholder="Cerca un workout" /></div>
      {!caricato && [0, 1, 2, 3].map(i => <div key={i} aria-hidden="true" className="h-[60px] rounded-2xl bg-white/[.035] animate-pulse" />)}
      {errore && <p role="alert" className="text-[14px] text-red-400 py-3 text-center">Non riesco a caricare i workout. Controlla la connessione.</p>}
      {caricato && !errore && !altri && workouts.length === 0 && (
        <p className="text-[14px] text-gray-400 py-6 text-center">{testo.trim() ? 'Nessun workout con questo nome.' : 'Il tuo archivio è vuoto: crea prima un workout.'}</p>
      )}
      <ul className="flex flex-col gap-2">
        {workouts.map(w => (
          <li key={w.id}>
            <button type="button" onClick={() => { vibraScelta(); onScegli(w) }}
              className="w-full min-h-[60px] flex items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.035] px-4 py-2.5 text-left hover:border-white/20 transition">
              <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full shrink-0 ${COLORE[w.sections?.category] || 'bg-brand'}`} />
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-extrabold text-white truncate">{nomeWorkout(w)}</span>
                <span className={`block truncate ${META}`}>{metaWorkout(w)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {caricato && altri && (
        <button type="button" onClick={mostraAltri} disabled={altriInCorso}
          className="w-full min-h-[48px] rounded-2xl bg-white/[.05] border border-white/[.08] text-[14px] font-bold text-white hover:border-white/20 disabled:opacity-50">
          {altriInCorso ? 'Carico…' : 'Mostra altri'}
        </button>
      )}
    </div>
  )
}

export default function SceltaWorkout({ scelto, onScegli }) {
  if (!scelto) return <Lista onScegli={onScegli} />
  return (
    <div className="flex flex-col gap-1.5">
      <span className={`${LABEL} px-1`}>Workout</span>
      <div className="flex items-center gap-3 rounded-2xl border border-brand/60 bg-brand/10 px-4 py-3">
        <span className="flex-1 min-w-0 text-[15px] font-extrabold text-white truncate">{nomeWorkout(scelto)}</span>
        <button type="button" onClick={() => onScegli(null)} className="tocco-ampio shrink-0 text-brand text-[13px] font-bold">Cambia</button>
      </div>
    </div>
  )
}
