// /centro/:id/atleta/:atletaId — il profilo di un iscritto del box (11/12/2026,
// spec docs/superpowers/specs/2026-12-11-box-indietro-profilo-design.md).
// Letture e scritture qui; la presentazione in components/centro/ProfiloIscrittoUI.jsx.
//
// Lo apre tutto lo staff del box; «Ha rinnovato» e «Rimuovi dal centro» solo il
// titolare (come nella lista: le RPC lo impongono comunque).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from 'date-fns'
import { useAuth } from '../App'
import { useIndietro } from '../useIndietro'
import { useMieiCentri } from '../useMieiCentri'
import { eAdmin } from '../lib/ruoli'
import { oggiRoma } from '../lib/centro'
import { leggiProfiloIscritto, leggiClassi, rinnova, togliMembro } from '../lib/centroDb'
import { vociIscritto } from '../lib/profiloIscritto'
import { mostraErrore } from '../lib/alert'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { Pagina } from './Centro'
import ProfiloIscrittoUI from '../components/centro/ProfiloIscrittoUI'
import FoglioRinnovo from '../components/centro/FoglioRinnovo'
import { CustomConfirm } from '../components/CustomModals'

const iso = (d) => format(d, 'yyyy-MM-dd')
const meno30 = (g) => new Date(Date.parse(`${g}T12:00:00Z`) - 30 * 86400000).toISOString().slice(0, 10)

const nomeIscritto = (a) => `${a?.nome || ''} ${a?.cognome || ''}`.trim() || 'Senza nome'

export default function ProfiloIscritto() {
  const { id, atletaId } = useParams()
  const navigate = useNavigate()
  const { role } = useAuth() || {}
  const laterale = eDesktop(useSchermoLargo(), role)
  const centri = useMieiCentri()
  const mio = centri?.find(c => c.id === id)
  const titolare = mio?.ruolo === 'titolare' || (!mio && eAdmin(role))
  const indietro = useIndietro(`/centro/${id}?scheda=atleti`)

  const oggi = oggiRoma()
  const [mese, setMese] = useState(() => startOfMonth(new Date(`${oggi}T12:00:00`)))
  // La griglia del mese parte di lunedì e finisce di domenica.
  const inizio = iso(startOfWeek(mese, { weekStartsOn: 1 }))
  const fine = iso(endOfWeek(endOfMonth(mese), { weekStartsOn: 1 }))
  // Si legge anche l'ultimo mese, per il conto delle presenze.
  const dal = meno30(oggi) < inizio ? meno30(oggi) : inizio

  // undefined = in lettura; { atleta: null } = non è un iscritto di questo box.
  const [dati, setDati] = useState(undefined)
  const [classi, setClassi] = useState([])
  const leggi = useCallback(() => {
    leggiProfiloIscritto(id, atletaId, dal, fine)
      .then(setDati)
      .catch(e => { console.warn('Profilo non letto:', e); setDati(d => d ?? { atleta: null, errore: true }) })
  }, [id, atletaId, dal, fine])
  useEffect(() => { leggi() }, [leggi])
  useEffect(() => {
    leggiClassi(id).then(r => setClassi(r.classi)).catch(e => console.warn('Classi non lette:', e))
  }, [id])

  const voci = useMemo(() => {
    if (!dati?.atleta) return []
    const nomi = new Map(classi.map(c => [c.id, c.nome]))
    return vociIscritto({ ...dati, oggi }).map(v => ({ ...v, nomeClasse: nomi.get(v.lezione.classe_id) || 'Lezione' }))
  }, [dati, classi, oggi])

  const [rinnovo, setRinnovo] = useState(false)
  const [conferma, setConferma] = useState(null)
  const salva = async (data) => {
    try {
      await rinnova(id, atletaId, data)
      vibraSuccesso()
      setRinnovo(false)
    } catch (e) {
      console.warn('Rinnovo non salvato:', e)
      mostraErrore('Non sono riuscito a salvare la nuova scadenza.')
    }
    leggi()
  }
  const rimuovi = () => setConferma({
    title: `Rimuovere ${nomeIscritto(dati?.atleta)}?`,
    message: 'Perde le prenotazioni future e non vede più le lezioni. La sua storia resta a lui.',
    confirmLabel: 'Rimuovi', cancelLabel: 'Lascia così',
    onConfirm: async () => {
      try {
        await togliMembro(id, atletaId)
        vibraSuccesso()
        navigate(`/centro/${id}?scheda=atleti`, { replace: true })
      } catch (e) {
        console.warn('Atleta non rimosso:', e)
        mostraErrore('Non sono riuscito a rimuovere l\'atleta.')
      }
    },
  })

  if (dati === undefined) {
    return (
      <Pagina titolo="" onIndietro={indietro}>
        <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-40 animate-pulse" />
      </Pagina>
    )
  }
  if (!dati.atleta) {
    return (
      <Pagina titolo="Iscritto non trovato" onIndietro={indietro}>
        <p className="p-6 rounded-3xl border border-dashed border-[#333] text-center text-[14px] text-gray-400">
          {dati.errore ? 'Non riesco a leggere il profilo. Controlla la connessione e riprova.' : 'Questa persona non è più iscritta al box.'}
        </p>
      </Pagina>
    )
  }

  return (
    <Pagina titolo={nomeIscritto(dati.atleta)} onIndietro={indietro}>
      <ProfiloIscrittoUI atleta={dati.atleta} voci={voci} oggi={oggi} mese={mese} titolare={titolare}
        onMese={(verso) => { vibraScelta(); setMese(m => addMonths(m, verso)) }}
        onRinnova={() => { vibraScelta(); setRinnovo(true) }} onRimuovi={rimuovi}
        onApriWorkout={(w) => navigate(`/workout/${w}`)} />
      {rinnovo && (
        <FoglioRinnovo atleta={dati.atleta} nome={nomeIscritto(dati.atleta)} oggi={oggi} laterale={laterale}
          onSalva={salva} onRimuovi={() => { setRinnovo(false); rimuovi() }} onChiudi={() => setRinnovo(false)} />
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </Pagina>
  )
}
