// La PUSHFIT CHALLENGE nella Home dell'atleta (21/12/2026). Prima l'atleta la
// trovava solo in Profilo, fra «Personal record» e «Modifica profilo»: è una
// cosa da fare, non un'impostazione. Pigra in Home, come MedaglieHome: il
// marchio è un'immagine e non deve pesare sul chunk d'ingresso.
import { ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import LogoChallenge from '../LogoChallenge'
import { NOME_APP } from '../../lib/marchio'
import { CARTA_TRIO } from '../../lib/stiliCard'

export default function CardChallengeHome() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate('/challenge')} aria-label={`${NOME_APP} CHALLENGE: apri la classifica`}
      className={`${CARTA_TRIO} w-full px-5 py-4 flex items-center gap-4 text-left transition hover:bg-[#1a1a1c] active:scale-[.99]`}>
      <span className="flex-1 min-w-0 flex flex-col gap-2">
        <LogoChallenge altezza={15} />
        <span className="text-[13.5px] font-medium text-gray-400">Quattro stazioni, una classifica</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
    </button>
  )
}
