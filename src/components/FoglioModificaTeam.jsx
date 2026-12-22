// FoglioModificaTeam — «Modifica» della scheda del team (22/12/2026): nome, classifica,
// chi togliere, archivia. Eliminare si può solo da archiviato. Le conferme le chiede
// `SchedaTeam`.
import { useState } from 'react'
import { BOTTONE_BRAND, LABEL, RIGA } from '../lib/stiliCard'
import CorniceFoglio from './CorniceFoglio'
import { CampoTeam, Interruttore, RigaMembro } from './TeamUI'

export default function FoglioModificaTeam({ team, dentro, occupato, onNome, onClassifica, onTogli, onArchivia, onRiapri, onElimina, onChiudi }) {
  const [nome, setNome] = useState(team.nome)
  const cambiato = nome.trim() && nome.trim() !== team.nome
  return (
    <CorniceFoglio titolo="Modifica team" onChiudi={onChiudi}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <CampoTeam etichetta="Nome" valore={nome} onChange={setNome} maxLength={60} />
          {cambiato && <button type="button" onClick={() => onNome(nome.trim())} disabled={occupato} className={`${BOTTONE_BRAND} w-full`}>Salva il nome</button>}
        </div>
        <div className={`${RIGA} flex items-center gap-3 px-4 py-3.5`}>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-bold text-white">Classifica visibile a tutti</span>
            <span className="block text-[13px] text-gray-400">{team.classifica_visibile ? 'Gli atleti vedono i risultati di tutti.' : 'I risultati li vedi solo tu.'}</span>
          </span>
          <Interruttore etichetta="Classifica visibile a tutti" attivo={!!team.classifica_visibile} onCambia={onClassifica} occupato={occupato || !!team.chiuso_il} />
        </div>
        {dentro.length > 0 && !team.chiuso_il && (
          <div className="flex flex-col gap-2">
            <span className={`${LABEL} px-1`}>Atleti</span>
            <ul className="flex flex-col gap-2">
              {dentro.map(m => <RigaMembro key={m.atleta_id} atletaId={m.atleta_id} nome={m.nome} cognome={m.cognome} foto={m.foto}
                azione={<button type="button" onClick={() => onTogli(m)} disabled={occupato} aria-label={`Togli ${m.nome}`} className="shrink-0 min-h-10 px-3 text-[13px] font-bold text-red-400">Togli</button>} />)}
            </ul>
          </div>
        )}
        <div className="flex flex-col items-center gap-1">
          {team.chiuso_il ? <>
            <button type="button" onClick={onRiapri} className="min-h-11 px-4 text-[14px] font-bold text-white">Riapri il team</button>
            <button type="button" onClick={onElimina} className="min-h-11 px-4 text-[14px] font-bold text-red-400">Elimina team e sfide</button>
          </> : <button type="button" onClick={onArchivia} className="min-h-11 px-4 text-[14px] font-bold text-gray-300">Archivia team</button>}
        </div>
      </div>
    </CorniceFoglio>
  )
}
