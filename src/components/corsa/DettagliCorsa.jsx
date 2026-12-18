import { useEffect, useState } from 'react'
import { idAttivita } from '../../lib/attivitaGarmin'
import { dettagliCorsa, numeriCorsa, confrontoGiri, tracciaForma } from '../../lib/corsaGarmin'
import { passiDaGiri } from '../../lib/passiCorsa'
import FormaPercorso from './FormaPercorso'
import GraficoCorsa from './GraficoCorsa'
import TabellaParziali from './TabellaParziali'
import TabellaGiri from './TabellaGiri'
import TabellaPassi from './TabellaPassi'

/**
 * Tutti i dettagli di una corsa dell'orologio: programma e realtà, percorso,
 * numeri, ripetute, grafico, parziali, giri. Lo usano «Vedi la corsa»
 * (FoglioCorsaGarmin) e il recap del report atleta. Se la riga arriva senza
 * dettagli li scarica con `leggiDettagli(attivita)`; se fallisce lo dice.
 * `senzaNumeri`: chi lo ospita mostra già i numeri del riepilogo.
 * ⚠️ Porta grafici e tabelle: si importa sempre con `lazy()` (CLAUDE.md §2).
 */
export default function DettagliCorsa({ attivita, leggiDettagli, senzaNumeri = false }) {
  const inMano = dettagliCorsa(attivita)
  const daScaricare = !inMano && !!leggiDettagli && !!idAttivita(attivita)
  // { stato: 'carico' | 'pronto' | 'errore', dettagli }
  const [scaricati, setScaricati] = useState(() => ({ stato: daScaricare ? 'carico' : 'pronto', dettagli: null }))
  useEffect(() => {
    if (!daScaricare) return
    let vivo = true
    Promise.resolve(leggiDettagli(attivita)).catch(() => null).then(dettagli => {
      if (!vivo) return
      const validi = dettagliCorsa({ ...attivita, dati: { ...(attivita.dati || {}), dettagli } })
      setScaricati(validi ? { stato: 'pronto', dettagli: validi } : { stato: 'errore', dettagli: null })
    })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daScaricare, idAttivita(attivita)])
  const d = inMano || scaricati.dettagli
  const numeri = numeriCorsa(attivita)
  const confronto = confrontoGiri(d)
  const conForma = tracciaForma(d?.forma, 160).length > 0
  const giri = Array.isArray(d?.giri) ? d.giri : []
  const passi = confronto ? null : passiDaGiri(giri)

  return (
    <>
      {confronto && confronto.length > 0 && (
        <Sezione titolo="Programma e realtà">
          <TabellaGiri dettagli={d} />
        </Sezione>
      )}

      {conForma && (
        <div data-riquadro="forma" className="rounded-2xl bg-white/[.03] border border-white/[.08] p-3 flex justify-center">
          <FormaPercorso forma={d.forma} lato={160} />
        </div>
      )}

      {!senzaNumeri && numeri.length > 0 && (
        <dl className="grid grid-cols-2 gap-2">
          {numeri.map(n => (
            <div key={n.chiave} className="rounded-2xl bg-white/[.05] border border-white/[.08] px-3.5 py-2.5 min-w-0">
              <dt className="text-[10.5px] text-gray-500">{n.etichetta}</dt>
              <dd className="text-white tabular-nums truncate">
                <span className="text-[20px] font-extrabold">{n.valore}</span>
                <span className="text-[12px] text-gray-400 ml-1">{n.unita}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {passi && (
        <Sezione titolo="Ripetute">
          <TabellaPassi passi={passi} decimi={d?.giri_fonte === 'fit'} />
        </Sezione>
      )}

      {scaricati.stato === 'carico' && (
        <div role="status" className="rounded-2xl bg-white/[.03] border border-white/[.08] p-4 flex flex-col gap-2">
          <div aria-hidden="true" className="h-24 rounded-xl bg-white/[.05] animate-pulse" />
          <p className="text-[12px] text-gray-500">Carico la corsa…</p>
        </div>
      )}
      {scaricati.stato === 'errore' && (
        <p role="status" className="rounded-2xl bg-white/[.03] border border-white/[.08] p-4 text-[13px] text-gray-400">
          Non riesco a caricare i dettagli della corsa. Riprova più tardi.
        </p>
      )}

      {d?.serie && <GraficoCorsa serie={d.serie} />}

      {d?.parziali?.length > 0 && (
        <Sezione titolo="Parziali al km">
          <TabellaParziali dettagli={d} />
        </Sezione>
      )}

      {!confronto && !passi && giri.length > 1 && (
        <Sezione titolo="Giri">
          <TabellaGiri dettagli={d} />
        </Sezione>
      )}
    </>
  )
}

function Sezione({ titolo, children }) {
  return (
    <section aria-label={titolo} className="flex flex-col gap-2">
      <h3 className="text-[11px] font-bold uppercase tracking-[.1em] text-muted">{titolo}</h3>
      {children}
    </section>
  )
}
