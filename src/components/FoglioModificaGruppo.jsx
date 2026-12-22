// FoglioModificaGruppo — «Nuovo gruppo» e «Modifica gruppo» (22/12/2026): nome e
// atleti, con la ricerca. `ElencoSpunta` è la lista da spuntare, la usano anche gli
// inviti dei team.
import { useState } from 'react'
import { Check } from 'lucide-react'
import { NOME_MAX, nomeGruppoValido } from '../lib/gruppiAtleti'
import { aggiornaGruppo, creaGruppo, eliminaGruppo } from '../lib/gruppiAtletiDb'
import { filtraPerNome, nomeAtleta } from '../lib/rigaAtleta'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { BOTTONE_BRAND, LABEL } from '../lib/stiliCard'
import { alterna, quantiAtleti } from '../lib/gruppiTeam'
import { CampoRicerca } from './ArchivioUI'
import CorniceFoglio from './CorniceFoglio'
import { CustomConfirm } from './CustomModals'
import { Avatar, CampoTeam } from './TeamUI'

export function ElencoSpunta({ atleti, scelti, onAlterna }) {
  const [cerca, setCerca] = useState('')
  const visibili = filtraPerNome(atleti, cerca)
  return (
    <>
      <div className="-mt-3.5"><CampoRicerca valore={cerca} onCambia={setCerca} etichetta="Cerca un atleta" placeholder="Cerca nome o cognome" /></div>
      {visibili.length === 0 && <p className="text-[14px] text-gray-400 text-center py-4">{cerca ? 'Nessun atleta con questo nome.' : 'Nessun altro atleta da aggiungere.'}</p>}
      <ul className="flex flex-col gap-2">
        {visibili.map(a => {
          const si = scelti.has(a.id)
          return (
            <li key={a.id}>
              <button type="button" aria-pressed={si} onClick={() => { vibraScelta(); onAlterna(a.id) }}
                className={`w-full min-h-[58px] flex items-center gap-3 px-3 py-2 rounded-2xl border text-left transition ${si ? 'bg-brand/10 border-brand/60' : 'bg-white/[.035] border-white/[.07] hover:border-white/20'}`}>
                <Avatar foto={a.photo_url} nome={a.name} cognome={a.surname} dimensione={38} />
                <span className="flex-1 min-w-0 text-[15px] font-extrabold text-white truncate">{nomeAtleta(a)}</span>
                <span className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center ${si ? 'bg-brand border-brand' : 'border-white/20 bg-black/30'}`}>
                  {si && <Check size={14} strokeWidth={3} className="text-black" aria-hidden="true" />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export default function FoglioModificaGruppo({ gruppo = null, soli, atleti, coach, onFatto, onEliminato, onChiudi }) {
  const [nome, setNome] = useState(gruppo?.nome ?? '')
  const [scelti, setScelti] = useState(() => new Set((gruppo?.membri || []).map(a => a.id)))
  const [errore, setErrore] = useState(null)
  const [invio, setInvio] = useState(false)
  const [conferma, setConferma] = useState(null)
  const salva = async (chiudi) => {
    const e = nomeGruppoValido(nome, soli, gruppo?.id ?? null)
    if (e) { setErrore(e); return }
    setInvio(true)
    try {
      const ids = atleti.filter(a => scelti.has(a.id)).map(a => a.id)
      const r = gruppo ? await aggiornaGruppo(gruppo.id, { nome, atleti: ids }, soli) : await creaGruppo({ coach, nome, atleti: ids }, soli)
      vibraSuccesso(); onFatto(r); if (gruppo) chiudi()
    } catch (err) { console.warn(err); setErrore('Gruppo non salvato. Controlla la connessione e riprova.'); setInvio(false) }
  }
  const elimina = () => setConferma({
    title: `Eliminare «${gruppo.nome}»?`, message: 'Il gruppo sparisce. Gli atleti e i loro allenamenti restano come sono.', confirmLabel: 'Elimina gruppo',
    onConfirm: () => eliminaGruppo(gruppo.id).then(onEliminato).catch(() => setErrore('Gruppo non eliminato. Riprova.')),
  })
  return (
    <CorniceFoglio titolo={gruppo ? 'Modifica gruppo' : 'Nuovo gruppo'} sottotitolo={gruppo ? null : 'Lo vedi solo tu: gli atleti non ricevono niente'} onChiudi={onChiudi}>
      {(chiudi) => (
        <div className="flex flex-col gap-4">
          <CampoTeam etichetta="Nome" valore={nome} onChange={v => { setNome(v); setErrore(null) }} maxLength={NOME_MAX} placeholder="Es. Hyrox martedì" errore={errore} />
          <div className="flex flex-col gap-2.5">
            <span className={`${LABEL} px-1`}>{scelti.size ? `Atleti · ${scelti.size}` : 'Atleti'}</span>
            <ElencoSpunta atleti={atleti} scelti={scelti} onAlterna={id => setScelti(s => alterna(s, id))} />
          </div>
          {gruppo && <button type="button" onClick={elimina} className="self-center min-h-11 px-4 text-red-400 text-[14px] font-bold">Elimina gruppo</button>}
          <div className="sticky -bottom-5 -mx-4 px-4 pt-5 -mb-5 pb-5 bg-gradient-to-t from-[#141416] from-70% to-transparent">
            <button type="button" onClick={() => salva(chiudi)} disabled={invio || !nome.trim() || !scelti.size} className={`${BOTTONE_BRAND} w-full`}>
              {invio ? 'Salvo…' : gruppo ? 'Salva' : scelti.size ? `Crea con ${quantiAtleti(scelti.size)}` : 'Crea gruppo'}
            </button>
          </div>
          <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
        </div>
      )}
    </CorniceFoglio>
  )
}
