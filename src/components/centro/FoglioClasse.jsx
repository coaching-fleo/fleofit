// FoglioClasse.jsx — crea o modifica una classe del centro: l'orario fisso
// (piano 2 del Centro, Task 4). Il database rigenera le lezioni dei prossimi
// 28 giorni; quelle che hanno già dei prenotati NON cambiano, e il coach lo
// legge dopo il salvataggio (altrimenti crederebbe di aver spostato tutti).

import { useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import { CustomConfirm } from '../CustomModals'
import CampiClasse from './CampiClasse'
import { salvaClasse, disattivaClasse } from '../../lib/centroDb'
import { validaClasse, valoriClasse, rigaClasse } from '../../lib/centroSettimana'
import { vibraSuccesso } from '../../lib/aptica'

export default function FoglioClasse({ classe = null, centroId, laterale = false, onSalvata, onChiudi }) {
  const [valori, setValori] = useState(() => valoriClasse(classe))
  const [provato, setProvato] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  const [fatto, setFatto] = useState(false)
  const [conferma, setConferma] = useState(null)

  const riga = rigaClasse(valori)
  const errori = provato ? validaClasse(riga) : {}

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
          <CampiClasse valori={valori} onCambia={setValori} errori={errori} />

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
