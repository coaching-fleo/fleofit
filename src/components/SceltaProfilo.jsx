import { User, Dumbbell, Building2, Check } from 'lucide-react'
import { apriAccordo } from '../lib/informativa'

// Le tre scelte dell'onboarding con la registrazione aperta (spec 2026-12-09, §4).
// Sola presentazione: lo stato sta in `Onboarding` (App.jsx).

export const NOME_CENTRO_MAX = 60

const SCELTE = [
  { tipo: 'athlete', titolo: 'Atleta', riga: 'Ti alleni con i programmi di un coach o per conto tuo.', Icona: User },
  { tipo: 'coach', titolo: 'Coach', riga: 'Segui i tuoi atleti e crei i loro allenamenti.', Icona: Dumbbell },
  { tipo: 'centro', titolo: 'Centro', riga: 'Gestisci un box, una palestra o uno studio.', Icona: Building2 },
]

const CAMPO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base px-4 rounded-xl text-left focus:outline-none focus:border-brand'

export default function SceltaProfilo({ tipo, onTipo, nomeCentro, onNomeCentro, accordo = false, onAccordo }) {
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Come userai l'app" className="flex flex-col gap-2">
        {SCELTE.map(({ tipo: t, titolo, riga, Icona }) => {
          const attiva = tipo === t
          return (
            <button key={t} type="button" role="radio" aria-checked={attiva} onClick={() => onTipo(t)}
              className={`flex items-center gap-3 text-left rounded-2xl border px-3.5 py-3 transition ${attiva ? 'border-brand bg-brand/10' : 'border-[#333] bg-[#111] hover:border-[#444]'}`}>
              <Icona size={20} className={attiva ? 'text-brand shrink-0' : 'text-gray-400 shrink-0'} />
              <span className="min-w-0">
                <span className="block text-white text-sm font-bold">{titolo}</span>
                <span className="block text-muted text-xs">{riga}</span>
              </span>
            </button>
          )
        })}
      </div>
      {tipo === 'centro' && (
        <div className="min-w-0">
          <label htmlFor="ob-centro" className="block text-gray-400 text-xs font-semibold pl-1 mb-1.5">Nome del centro *</label>
          <input id="ob-centro" aria-label="Nome del centro" maxLength={NOME_CENTRO_MAX} value={nomeCentro}
            onChange={(e) => onNomeCentro(e.target.value)} className={CAMPO} />
        </div>
      )}
      {tipo !== 'athlete' && (
        <label className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${accordo ? 'bg-brand/10 border-brand/40' : 'bg-[#111] border-[#333]'}`}>
          <input type="checkbox" checked={accordo} onChange={(e) => onAccordo?.(e.target.checked)} className="sr-only peer" />
          <span aria-hidden="true"
            className={`mt-0.5 w-5 h-5 shrink-0 rounded-md border flex items-center justify-center transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${accordo ? 'bg-brand border-brand' : 'border-[#555]'}`}>
            {accordo && <Check size={14} strokeWidth={3} className="text-black" />}
          </span>
          <span className="text-sm text-gray-200 leading-relaxed">
            Ho letto e accetto l'{' '}
            <button type="button" onClick={(e) => { e.preventDefault(); apriAccordo() }}
              className="text-brand font-semibold underline underline-offset-2">
              accordo sul trattamento dei dati
            </button>
          </span>
        </label>
      )}
    </div>
  )
}
