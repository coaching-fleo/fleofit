import { User, Dumbbell, Building2 } from 'lucide-react'

// Le tre scelte dell'onboarding con la registrazione aperta (spec 2026-12-09, §4).
// Sola presentazione: lo stato sta in `Onboarding` (App.jsx).

export const NOME_CENTRO_MAX = 60

const SCELTE = [
  { tipo: 'athlete', titolo: 'Atleta', riga: 'Ti alleni con i programmi di un coach o per conto tuo.', Icona: User },
  { tipo: 'coach', titolo: 'Coach', riga: 'Segui i tuoi atleti e crei i loro allenamenti.', Icona: Dumbbell },
  { tipo: 'centro', titolo: 'Centro', riga: 'Gestisci un box, una palestra o uno studio.', Icona: Building2 },
]

const CAMPO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base px-4 rounded-xl text-left focus:outline-none focus:border-brand'

export default function SceltaProfilo({ tipo, onTipo, nomeCentro, onNomeCentro }) {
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
    </div>
  )
}
