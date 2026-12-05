// AtletiCentroUI.jsx — la scheda Atleti del centro (piano 4, Task 5). Legge e
// scrive da sé con centroDb, come la scheda Coach.
//
// In cima «Scadenze» (sospesi, poi scaduti dal più vecchio: l'ordine lo dà
// `ordinaScadenze`), poi tutti. «Ha rinnovato» e «Rimuovi dal centro» solo per
// il titolare (le impone anche il database). Gli stati vengono dal database
// (`centro_atleti`): attivo fino alla scadenza, scaduto per 3 giorni, poi sospeso.

import { useCallback, useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CARD } from '../../lib/stiliCard'
import { oggiRoma } from '../../lib/centro'
import { leggiAtletiCentro, rinnova, togliMembro } from '../../lib/centroDb'
import { mostraErrore } from '../../lib/alert'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { CustomConfirm } from '../CustomModals'
import FoglioRinnovo from './FoglioRinnovo'

const nomeDi = (a) => `${a.nome || ''} ${a.cognome || ''}`.trim() || 'Senza nome'
const giornoBreve = (g) => format(parseISO(g), 'd MMM', { locale: it })

function Riga({ atleta, titolare, inScadenza, onRinnova, onRimuovi, onApri }) {
  const nome = nomeDi(atleta)
  const sospeso = atleta.stato === 'sospeso'
  const sotto = inScadenza
    ? `Scaduto il ${giornoBreve(atleta.scadenza)}`
    : atleta.scadenza ? `Fino al ${giornoBreve(atleta.scadenza)}` : 'Senza scadenza'
  const testo = (
    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-2">
        <span className="text-[15px] font-bold text-white truncate">{nome}</span>
        {sospeso && (
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/30 text-[11px] font-bold">In sospeso</span>
        )}
      </span>
      <span className="block text-[13px] text-gray-400">{sotto}</span>
    </span>
  )
  if (inScadenza) {
    return (
      <div className={`${CARD} p-3.5 flex flex-col gap-3`}>
        <div className="flex items-center gap-3">{testo}</div>
        {titolare && (
          <div className="flex gap-2">
            <button type="button" aria-label={`Ha rinnovato, ${nome}`} onClick={() => onRinnova(atleta)}
              className="flex-1 h-10 rounded-xl bg-brand text-black text-[13px] font-black">Ha rinnovato</button>
            <button type="button" aria-label={`Rimuovi dal centro, ${nome}`} onClick={() => onRimuovi(atleta)}
              className="flex-1 h-10 rounded-xl bg-white/[.04] border border-white/[.07] text-[13px] font-bold text-red-400">Rimuovi dal centro</button>
          </div>
        )}
      </div>
    )
  }
  return titolare ? (
    <button type="button" onClick={() => onApri(atleta)} className={`${CARD} p-3.5 flex items-center gap-3 text-left`}>{testo}</button>
  ) : (
    <div className={`${CARD} p-3.5 flex items-center gap-3`}>{testo}</div>
  )
}

export default function AtletiCentroUI({ centro, titolare, laterale = false, children }) {
  const [atleti, setAtleti] = useState(null)
  const [aperto, setAperto] = useState(null)
  const [conferma, setConferma] = useState(null)
  const oggi = oggiRoma()

  const leggi = useCallback(() => {
    leggiAtletiCentro(centro.id)
      .then(r => setAtleti(r.atleti))
      .catch(e => { console.warn('Atleti del centro non letti:', e); setAtleti(a => a ?? []); mostraErrore('Non riesco a leggere gli atleti del centro.') })
  }, [centro.id])
  useEffect(() => { leggi() }, [leggi])

  const salva = async (atleta, data) => {
    try {
      await rinnova(centro.id, atleta.utente_id, data)
      vibraSuccesso()
      setAperto(null)
    } catch (e) {
      console.warn('Rinnovo non salvato:', e)
      mostraErrore('Non sono riuscito a salvare la nuova scadenza.')
    }
    leggi()
  }

  const rimuovi = (atleta) => setConferma({
    title: `Rimuovere ${nomeDi(atleta)}?`,
    message: 'Perde le prenotazioni future e non vede più le lezioni. La sua storia resta a lui.',
    confirmLabel: 'Rimuovi', cancelLabel: 'Lascia così',
    onConfirm: async () => {
      try {
        await togliMembro(centro.id, atleta.utente_id)
        vibraSuccesso()
        setAperto(null)
      } catch (e) {
        console.warn('Atleta non rimosso:', e)
        mostraErrore('Non sono riuscito a rimuovere l\'atleta.')
      }
      leggi()
    },
  })

  const apri = (a) => { vibraScelta(); setAperto(a) }

  if (atleti === null) {
    return <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-24 animate-pulse" />
  }

  const inScadenza = atleti.filter(a => a.stato === 'scaduto' || a.stato === 'sospeso')
  return (
    <>
      {children}
      {inScadenza.length > 0 && (
        <section aria-label="Scadenze" className="flex flex-col gap-2">
          <h2 className="mt-2 text-[14px] font-black text-gray-300">Scadenze</h2>
          {inScadenza.map(a => (
            <Riga key={a.utente_id} atleta={a} titolare={titolare} inScadenza onRinnova={apri} onRimuovi={rimuovi} />
          ))}
        </section>
      )}
      {atleti.length === 0 ? (
        <p className="p-6 rounded-3xl border border-dashed border-[#333] text-center text-[14px] text-gray-400">
          Ancora nessun atleta. Invita il primo col link.
        </p>
      ) : (
        <section aria-label="Tutti gli atleti" className="flex flex-col gap-2">
          <h2 className="mt-2 text-[14px] font-black text-gray-300">Tutti gli atleti</h2>
          {atleti.map(a => <Riga key={a.utente_id} atleta={a} titolare={titolare} onApri={apri} />)}
        </section>
      )}
      {aperto && (
        <FoglioRinnovo atleta={aperto} nome={nomeDi(aperto)} oggi={oggi} laterale={laterale}
          onSalva={(d) => salva(aperto, d)} onRimuovi={() => rimuovi(aperto)} onChiudi={() => setAperto(null)} />
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </>
  )
}
