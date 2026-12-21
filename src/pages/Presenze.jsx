// /centro/:id/lezione/:lezioneId?data=yyyy-MM-dd — la schermata dedicata alle
// presenze di una lezione del box (11/12/2026, proposta «B Elenco» scelta dal
// committente fra tre, con le righe ben staccate «per evitare confusione»).
//
// In alto, ferma: quanti presenti su quanti prenotati, con la barra. Sotto:
// ricerca, filtri (Tutti · Da segnare · Presenti) e l'elenco in ordine
// alfabetico diviso per lettera. Ogni persona è una riga-carta a sé: un tocco
// la segna presente (il suo workout risulta fatto, centro_presenza), un altro
// la toglie. Prima della mezz'ora che precede la lezione si vede solo chi è
// prenotato (`presenzeAperte`). Logica dei filtri in lib/presenze.js.

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Check, ChevronLeft, Search, X } from 'lucide-react'
import { useIndietro } from '../useIndietro'
import { leggiLezioni, leggiClassi, leggiPrenotati, leggiPresenze, segnaPresenza } from '../lib/centroDb'
import { presenzeAperte, oraPresenze } from '../lib/centro'
import { oraBreve } from '../lib/centroSettimana'
import { nomePresenza, inizialiPresenza, filtraPresenze, perLettera } from '../lib/presenze'
import { mostraErrore } from '../lib/alert'
import { vibraScelta, vibraErrore, vibraSuccesso } from '../lib/aptica'
import { VETRO } from '../lib/stiliCard'

// Righe attaccate, a fasce alterne (una più chiara, una più scura): il
// committente le vuole così, non staccate in carte (11/12/2026).
function Riga({ p, presente, aperte, chiara, onTocca }) {
  const nome = nomePresenza(p)
  return (
    <li>
      <button type="button" disabled={!aperte} aria-pressed={presente} aria-label={`Presente, ${nome}`} onClick={onTocca}
        data-fascia={chiara ? 'chiara' : 'scura'}
        className={`w-full h-14 px-3.5 flex items-center gap-3 text-left transition-colors active:bg-white/[.12] ${chiara ? 'bg-white/[.07]' : 'bg-white/[.025]'}`}>
        <span className={`w-9 h-9 rounded-full grid place-items-center text-[12px] font-black shrink-0 ${presente
          ? 'bg-green-500/20 text-green-300' : 'bg-[#2a2a2a] text-gray-300'}`} aria-hidden="true">{inizialiPresenza(p)}</span>
        <span className={`flex-1 min-w-0 truncate text-[16px] font-bold ${presente ? 'text-white' : 'text-gray-300'}`}>{nome}</span>
        {aperte && (
          <span className={`w-8 h-8 rounded-full grid place-items-center shrink-0 transition-colors ${presente
            ? 'bg-green-500 text-black' : 'border-2 border-[#4a4a4a]'}`} aria-hidden="true">
            {presente && <Check size={18} strokeWidth={3} />}
          </span>
        )}
      </button>
    </li>
  )
}

export default function Presenze() {
  const { id, lezioneId } = useParams()
  const [query] = useSearchParams()
  const data = query.get('data')
  const indietro = useIndietro(`/centro/${id}?scheda=settimana`)

  const [lezione, setLezione] = useState(null)
  const [persone, setPersone] = useState(null)
  const [fatti, setFatti] = useState(() => new Set())
  const [testo, setTesto] = useState('')
  const [filtro, setFiltro] = useState('tutti')
  // Chi è stato toccato con un filtro acceso resta in elenco finché il filtro
  // o la ricerca non cambiano: la riga non sparisce sotto il dito.
  const [restano, setRestano] = useState(() => new Set())
  const cambiaFiltro = (k) => { setRestano(new Set()); setFiltro(k) }
  const cambiaTesto = (t) => { setRestano(new Set()); setTesto(t) }

  useEffect(() => {
    let vivo = true
    Promise.all([
      data ? leggiLezioni(id, data, data) : Promise.resolve({ lezioni: [] }),
      leggiClassi(id), leggiPrenotati(lezioneId), leggiPresenze(lezioneId),
    ])
      .then(([{ lezioni }, { classi }, prenotati, presenze]) => {
        if (!vivo) return
        const l = lezioni.find(x => x.id === lezioneId)
        setLezione(l ? { ...l, nome: classi.find(k => k.id === l.classe_id)?.nome || 'Lezione' } : null)
        setPersone(prenotati)
        setFatti(presenze.fatti)
      })
      .catch(e => {
        console.warn('Presenze non lette:', e)
        if (vivo) { setPersone([]); mostraErrore('Non riesco a leggere i prenotati di questa lezione.') }
      })
    return () => { vivo = false }
  }, [id, lezioneId, data])

  const tocca = async (atletaId) => {
    const presente = !fatti.has(atletaId)
    const metti = (f, si) => { const n = new Set(f); if (si) n.add(atletaId); else n.delete(atletaId); return n }
    vibraScelta()
    if (filtro !== 'tutti') setRestano(r => new Set(r).add(atletaId))
    setFatti(f => metti(f, presente))
    try {
      await segnaPresenza(lezioneId, atletaId, presente)
    } catch (e) {
      console.warn('Presenza non segnata:', e)
      vibraErrore()
      setFatti(f => metti(f, !presente))
      mostraErrore('Non sono riuscito a segnare la presenza.')
    }
  }

  const aperte = !!lezione && !lezione.annullata && !!lezione.workout
    && presenzeAperte({ data: lezione.data, ora: oraBreve(lezione.ora) })
  const totale = persone?.length || 0
  const quanti = persone ? persone.filter(p => fatti.has(p.atleta_id)).length : 0
  const { lista, conti } = filtraPresenze(persone || [], fatti, { filtro, testo, restano })
  const gruppi = perLettera(lista)
  const quando = lezione
    ? `${lezione.nome} · ${oraBreve(lezione.ora)} · ${format(parseISO(lezione.data), 'EEEE d MMMM', { locale: it })}`
    : ''
  const FILTRI = [['tutti', 'Tutti', conti.tutti], ['mancano', 'Da segnare', conti.mancano], ['presenti', 'Presenti', conti.presenti]]

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[calc(var(--fondo-pagina)+6rem)]">
      <div className="sticky top-0 z-20 -mx-4 px-4 pt-1 pb-3 bg-[#0B0B0B]/95 backdrop-blur">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Torna indietro" onClick={indietro}
              className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 shrink-0 ${VETRO}`}>
              <ChevronLeft size={19} />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-[26px] leading-none font-black tracking-tight">Presenze</h1>
              {quando && <p className="mt-1 text-[13px] font-bold text-gray-400 truncate first-letter:uppercase">{quando}</p>}
            </div>
          </div>
          {totale > 0 && (
            <>
              <div className="mt-4 flex items-end gap-3">
                <p className="text-[40px] leading-none font-black tracking-[-.04em] tabular-nums">
                  <span className={quanti ? 'text-green-400' : 'text-white'}>{quanti}</span>
                  <span className="text-[22px] text-gray-500">/{totale}</span>
                </p>
                <p className="pb-1 text-[14px] font-bold text-gray-400">presenti</p>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-white/[.06] overflow-hidden">
                <i className="block h-full rounded-full bg-green-500 transition-all duration-300" style={{ width: `${(quanti / totale) * 100}%` }} />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto mt-3">
        {persone === null && <div className="h-64 rounded-3xl bg-[#1e1e1e] animate-pulse" />}
        {persone && totale === 0 && <p className="mt-10 text-center text-[15px] text-gray-400">Nessuno è prenotato a questa lezione.</p>}
        {lezione && !aperte && totale > 0 && (
          <p className="mb-4 p-3.5 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] text-[14px] text-gray-300">
            {lezione.annullata ? 'La lezione è annullata.'
              : !lezione.workout ? 'Senza workout la presenza non si segna.'
                : `Le presenze si segnano dalle ${oraPresenze(lezione.ora)}. Intanto vedi chi è prenotato.`}
          </p>
        )}

        {totale > 0 && (
          <>
            <label className="h-11 px-3.5 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] flex items-center gap-2.5 focus-within:border-brand">
              <Search size={17} className="text-gray-500 shrink-0" aria-hidden="true" />
              <input value={testo} onChange={e => cambiaTesto(e.target.value)} placeholder="Cerca un nome" aria-label="Cerca un nome"
                className="flex-1 min-w-0 bg-transparent text-[15px] text-white outline-none placeholder:text-gray-500" />
              {testo && <button type="button" aria-label="Cancella la ricerca" onClick={() => cambiaTesto('')} className="tocco-ampio text-gray-500"><X size={16} /></button>}
            </label>
            {aperte && (
              <div className="mt-3 flex gap-2 overflow-x-auto hide-scrollbar" role="group" aria-label="Mostra">
                {FILTRI.map(([k, etichetta, n]) => (
                  <button key={k} type="button" aria-pressed={filtro === k} onClick={() => { vibraScelta(); cambiaFiltro(k) }}
                    className={`h-9 px-3.5 rounded-full text-[13px] font-bold shrink-0 border transition-colors ${filtro === k
                      ? 'bg-white text-black border-white' : 'bg-[#1e1e1e] text-gray-300 border-[#2a2a2a]'}`}>
                    {etichetta} <span className="tabular-nums opacity-60">{n}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2">
              {gruppi.map(g => (
                <section key={g.lettera} aria-label={g.lettera}>
                  <h2 className="pt-3 pb-1.5 text-[13px] font-black text-brand">{g.lettera}</h2>
                  <ul className="rounded-2xl overflow-hidden">
                    {g.persone.map((p, i) => (
                      <Riga key={p.atleta_id} p={p} presente={fatti.has(p.atleta_id)} aperte={aperte} chiara={i % 2 === 0}
                        onTocca={() => tocca(p.atleta_id)} />
                    ))}
                  </ul>
                </section>
              ))}
              {lista.length === 0 && (
                <p className="mt-8 text-center text-[14px] text-gray-500">
                  {filtro === 'mancano' && !testo ? 'Hai segnato tutti.' : 'Nessuno con questo nome.'}
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {totale > 0 && aperte && (
        <div className="fixed inset-x-0 bottom-[calc(var(--altezza-navbar)+.25rem)] z-30 px-4 pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto">
            <button type="button" onClick={() => { vibraSuccesso(); indietro() }}
              className="w-full h-14 rounded-2xl bg-brand text-black text-[16px] font-black shadow-[0_10px_30px_rgba(0,0,0,.5)]">
              Fatto
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
