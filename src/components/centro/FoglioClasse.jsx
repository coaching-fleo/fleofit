// FoglioClasse.jsx — crea o modifica una classe del centro: l'orario fisso
// (piano 2 del Centro, Task 4). Il database rigenera le lezioni dei prossimi
// 28 giorni; quelle che hanno già dei prenotati NON cambiano, e il coach lo
// legge dopo il salvataggio (altrimenti crederebbe di aver spostato tutti).

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { CustomConfirm } from '../CustomModals'
import { salvaClasse, disattivaClasse } from '../../lib/centroDb'
import { validaClasse, oraBreve } from '../../lib/centroSettimana'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'

const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'
const ETICHETTA = 'block text-[13px] font-bold text-gray-300 mb-1.5'

function Errore({ testo }) {
  return testo ? <p className="mt-1 text-[12.5px] font-semibold text-red-400">{testo}</p> : null
}

export default function FoglioClasse({ classe = null, centroId, laterale = false, onSalvata, onChiudi }) {
  const [nome, setNome] = useState(classe?.nome ?? '')
  const [giorni, setGiorni] = useState(classe?.giorni ?? [])
  const [ora, setOra] = useState(oraBreve(classe?.ora ?? '18:00'))
  const [durata, setDurata] = useState(classe?.durata_min ?? 60)
  const [posti, setPosti] = useState(String(classe?.posti ?? 12))
  const [provato, setProvato] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  const [fatto, setFatto] = useState(false)
  const [conferma, setConferma] = useState(null)

  const riga = { nome: nome.trim(), giorni: [...giorni].sort((a, b) => a - b), ora, durata_min: durata, posti: Number(posti) }
  const errori = provato ? validaClasse(riga) : {}

  const giorno = (n) => {
    vibraScelta()
    setGiorni(g => (g.includes(n) ? g.filter(x => x !== n) : [...g, n]))
  }

  const salva = async () => {
    setProvato(true)
    if (Object.keys(validaClasse(riga)).length) return
    setOccupato(true); setErrore('')
    try {
      const salvata = await salvaClasse({ ...(classe ? { id: classe.id } : {}), centro_id: centroId, ...riga })
      vibraSuccesso()
      onSalvata?.(salvata)
      if (classe) setFatto(true)
      else onChiudi?.()
    } catch (e) {
      console.warn('Classe non salvata:', e)
      setErrore('Non sono riuscito a salvare la classe. Controlla la connessione e riprova.')
    } finally {
      setOccupato(false)
    }
  }

  const chiediDisattiva = () => setConferma({
    title: `Disattivare «${classe.nome}»?`,
    message: 'Non se ne creano più lezioni nuove. Le lezioni già prenotate restano.',
    confirmLabel: 'Disattiva la classe',
    onConfirm: async () => {
      try {
        await disattivaClasse(classe.id)
        vibraSuccesso()
        onSalvata?.({ ...classe, attiva: false })
        onChiudi?.()
      } catch (e) {
        console.warn('Classe non disattivata:', e)
        setErrore('Non sono riuscito a disattivare la classe.')
      }
    },
  })

  return (
    <CorniceFoglio titolo={classe ? classe.nome : 'Nuova classe'} sottotitolo="L'orario fisso del centro" laterale={laterale} onChiudi={onChiudi}>
      {fatto ? (
        <div className="py-4 flex flex-col gap-4">
          <p className="text-[15px] text-white font-semibold">Classe salvata.</p>
          <p className="text-[14px] text-gray-300">Le lezioni che hanno già dei prenotati restano come erano.</p>
          <button type="button" onClick={onChiudi} className="h-12 rounded-xl bg-brand text-black font-black">Fatto</button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="classe-nome" className={ETICHETTA}>Nome</label>
            <input id="classe-nome" value={nome} onChange={e => setNome(e.target.value)} maxLength={40}
              placeholder="WOD, Hyrox, Open gym…" className={CAMPO} />
            <Errore testo={errori.nome} />
          </div>

          <div>
            <p className={ETICHETTA}>Giorni</p>
            <div className="grid grid-cols-7 gap-1.5">
              {GIORNI.map((g, i) => {
                const su = giorni.includes(i + 1)
                return (
                  <button key={g} type="button" aria-pressed={su} onClick={() => giorno(i + 1)}
                    className={`h-10 rounded-xl text-[13px] font-bold border transition ${
                      su ? 'bg-white text-black border-white' : 'bg-white/[.04] text-gray-300 border-white/[.08]'}`}>
                    {g}
                  </button>
                )
              })}
            </div>
            <Errore testo={errori.giorni} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="classe-ora" className={ETICHETTA}>Ora</label>
              <input id="classe-ora" type="time" value={ora} onChange={e => setOra(e.target.value)} className={CAMPO} />
              <Errore testo={errori.ora} />
            </div>
            <div>
              <label htmlFor="classe-posti" className={ETICHETTA}>Posti</label>
              <input id="classe-posti" inputMode="numeric" value={posti}
                onChange={e => setPosti(e.target.value.replace(/\D/g, '').slice(0, 3))} className={CAMPO} />
              <Errore testo={errori.posti} />
            </div>
          </div>

          <div>
            <p className={ETICHETTA}>Durata</p>
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Meno minuti" disabled={durata <= 15}
                onClick={() => { vibraScelta(); setDurata(d => Math.max(15, d - 15)) }}
                className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
                <Minus size={18} aria-hidden="true" />
              </button>
              <span className="flex-1 text-center text-[20px] font-black text-white tabular-nums">{durata} min</span>
              <button type="button" aria-label="Più minuti" disabled={durata >= 240}
                onClick={() => { vibraScelta(); setDurata(d => Math.min(240, d + 15)) }}
                className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
            <Errore testo={errori.durata_min} />
          </div>

          {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}

          <button type="button" onClick={salva} disabled={occupato}
            className="h-12 rounded-xl bg-brand text-black font-black hover:brightness-110 disabled:opacity-60">
            Salva
          </button>
          {classe?.attiva && (
            <button type="button" onClick={chiediDisattiva}
              className="h-11 rounded-xl text-[14px] font-bold text-red-400 bg-white/[.04] border border-white/[.07]">
              Disattiva
            </button>
          )}
        </div>
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </CorniceFoglio>
  )
}
