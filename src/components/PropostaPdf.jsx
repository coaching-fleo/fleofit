import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { FoglioPdf } from './FoglioPdf'
import { leggiMioTemplatePdf, nomeDaProporre, salvaTemplatePdf } from '../lib/templatePdf'
import { chiudiPropostaPdf, giaPersonalizzato, segnaPropostaPdf } from '../lib/propostaPdf'
import { mostraAvviso } from '../lib/avviso'
import { vibraErrore, vibraSuccesso } from '../lib/aptica'

// Il tempo di vedere la scheda del workout appena salvato, e di far aprire il
// foglio «Assegna» a chi ci arriva con `?assegna=1`.
const RESPIRO = 700

/**
 * «Il PDF dei tuoi workout», sopra la scheda del primo workout creato dal coach
 * (src/lib/propostaPdf.js). Pigro: la scheda lo carica solo se c'è la proposta.
 *
 * `bloccata`: sulla scheda c'è già qualcosa di aperto (il foglio «Assegna», un
 * avviso). Si aspetta che si chiuda.
 */
export default function PropostaPdf({ user, nomeAccount, titolo, bloccata, onFine }) {
  const uid = user?.id
  const [valori, setValori] = useState(null)
  const [aperta, setAperta] = useState(false)
  const fine = useRef(onFine)
  useEffect(() => { fine.current = onFine })

  useEffect(() => {
    let vivo = true
    const leggi = async () => {
      const letto = await leggiMioTemplatePdf(supabase, uid)
      if (!vivo) return
      // Lettura fallita: niente foglio vuoto (salvarlo cancellerebbe quello che
      // c'è) e niente segno, si riprova col prossimo workout.
      if (letto.errore) { segnaPropostaPdf(null); fine.current(); return }
      if (giaPersonalizzato(letto)) { chiudiPropostaPdf(uid); fine.current(); return }
      const nome = letto.esiste ? letto.nome : await nomeDaProporre(supabase, uid, nomeAccount)
      if (vivo) setValori({ ...letto, nome })
    }
    leggi()
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  useEffect(() => {
    if (!valori || bloccata || aperta) return
    const t = setTimeout(() => setAperta(true), RESPIRO)
    return () => clearTimeout(t)
  }, [valori, bloccata, aperta])

  if (!aperta) return null

  const salva = async (nuovi) => {
    const esito = await salvaTemplatePdf(supabase, uid, nuovi)
    if (esito.errore) vibraErrore()
    else vibraSuccesso()
    return esito
  }
  const chiudi = (salvato) => {
    chiudiPropostaPdf(uid)
    onFine()
    mostraAvviso({ testo: salvato
      ? 'PDF aggiornato. Lo cambi quando vuoi da Impostazioni.'
      : 'Lo trovi in Impostazioni, «PDF delle schede».' })
  }

  return <FoglioPdf primaVolta valori={valori} nomeAccount={nomeAccount} titolo={titolo} onSalva={salva} onChiudi={chiudi} />
}
