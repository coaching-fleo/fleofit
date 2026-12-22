// CardInvitoTeam — «Il coach ti invita in un team», in Home e in «I miei team»
// (22/12/2026). Lo stile è quello di InvitoSegnaIeri. ⚠️ Pigra in Home.
import { useNavigate } from 'react-router-dom'
import { UsersRound } from 'lucide-react'
import { CARTA_TRIO, ETICHETTA_TRIO } from '../lib/stiliCard'

export default function CardInvitoTeam({ invito }) {
  const navigate = useNavigate()
  return (
    <div className={`${CARTA_TRIO} px-5 py-4`}>
      <div className="flex items-center gap-3.5">
        <span className="w-11 h-11 rounded-full bg-brand text-black flex items-center justify-center shrink-0"><UsersRound size={20} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className={`block ${ETICHETTA_TRIO}`}>Il coach ti invita in un team</span>
          <span className="mt-1 block text-[16px] font-black tracking-[-.02em] text-white truncate">{invito.nome}</span>
        </span>
      </div>
      <button type="button" onClick={() => navigate(`/team/invito/${invito.id}`)}
        className="mt-3.5 w-full h-11 rounded-xl bg-brand text-black text-[14px] font-bold transition hover:brightness-110 active:scale-[.98]">
        Guarda e rispondi
      </button>
    </div>
  )
}
