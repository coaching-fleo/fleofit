// MieiTeam — /team per l'atleta (06/11/2026, spec §4; rifatta il 22/12/2026): gli
// inviti, le sfide in corso, i team di cui fa parte. Ci si arriva dal Profilo.
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { useSfideAtleta } from '../useSfideAtleta'
import { useIndietro } from '../useIndietro'
import { separaCodice } from '../lib/codiceWorkout'
import { ETICHETTE_METRICA, giornoBreve } from '../lib/membriTeam'
import { RigaSfida, RigaTeam, SezioneTeam, TestataTeam, VuotoTeam } from '../components/TeamUI'
import CardInvitoTeam from '../components/CardInvitoTeam'

export default function MieiTeam() {
  const { user } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro('/profile')
  const { pronto, errore, inviti, gruppi, aperte, riprova } = useSfideAtleta(user?.id)
  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <TestataTeam titolo="I miei team" onIndietro={indietro} />
      {errore && <p role="alert" className="mt-6 text-center text-[15px] text-gray-300">Non riesco a caricare i team. <button type="button" onClick={riprova} className="font-bold text-white underline">Riprova</button></p>}
      {pronto && !errore && (
        <div className="cascata max-w-2xl mx-auto flex flex-col gap-6 mt-2">
          {!inviti.length && !gruppi.length && <VuotoTeam titolo="Ancora nessun team" dettaglio="Quando il coach ti invita in un team, trovi l'invito qui e in Home." />}
          {inviti.map(t => <CardInvitoTeam key={t.id} invito={t} />)}
          {aperte.length > 0 && (
            <SezioneTeam etichetta="Sfide in corso"><ul className="flex flex-col gap-2">
              {aperte.map(s => <RigaSfida key={s.id} titolo={separaCodice(s.titolo || '').nome || s.titolo} data={giornoBreve(s.data)} metrica={ETICHETTE_METRICA[s.metrica]}
                chiave={s.metrica} aperta onApri={() => navigate(`/team/${s.gruppo.id}/sfida/${s.id}`)} />)}
            </ul></SezioneTeam>
          )}
          {gruppi.length > 0 && (
            <SezioneTeam etichetta="Team"><ul className="flex flex-col gap-2">
              {gruppi.map(t => <RigaTeam key={t.id} nome={t.nome} dettaglio={t.classifica_visibile ? 'Classifica visibile a tutti' : 'I risultati li vede solo il coach'} onApri={() => navigate(`/team/${t.id}`)} />)}
            </ul></SezioneTeam>
          )}
        </div>
      )}
    </div>
  )
}
