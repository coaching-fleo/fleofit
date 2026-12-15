// ClassificaTV.jsx — la classifica completa sulla TV (spec 2026-12-14, «ospiti»),
// sulla tela 1920×1080 di TVDashboard. La manda il telefono a fine prova come
// fase `classifica` dello stato della challenge: righe GIÀ ordinate, con la
// `posizione`, e la `chiave` della riga da evidenziare. La TV non legge il
// database e non interpreta le chiavi: le confronta e basta.
// Dieci righe per pagina; se le pagine sono più d'una si parte da quella della
// riga evidenziata e si cambia pagina da sole ogni 8 secondi.

import { useEffect, useState } from 'react'
import { formatTempoChallenge, paginaClassifica } from '../../lib/challenge'
import LogoChallenge from '../LogoChallenge'

const SECONDI_PAGINA = 8

export default function ClassificaTV({ stato }) {
  const sesso = stato?.sesso === 'donna' ? 'Donne' : 'Uomini'
  const globale = stato?.variante !== 'ospiti'
  const { pagine, paginaEvidenziata } = paginaClassifica(stato?.righe, stato?.evidenzia)
  // `giri`: quante pagine sono passate da sole dall'ultimo stato ricevuto. Un
  // nuovo stato lo azzera (si riparte dalla pagina evidenziata), durante il render.
  // Identità stabile del payload: TVDashboard ricrea l'oggetto `stato` a ogni
  // render, quindi non si confronta quello. `ricevuto` è fisso per payload e
  // cambia quando il telefono ne manda uno nuovo.
  const id = `${stato?.ricevuto ?? ''}|${stato?.evidenzia ?? ''}|${stato?.variante ?? ''}|${stato?.sesso ?? ''}|${stato?.righe?.length ?? 0}`
  const [giri, setGiri] = useState({ id, n: 0 })
  const quante = pagine.length
  if (giri.id !== id) setGiri({ id, n: 0 })
  const pagina = quante ? (paginaEvidenziata + giri.n) % quante : 0

  useEffect(() => {
    if (quante < 2) return undefined
    const timer = setInterval(() => setGiri((g) => ({ id, n: (g.id === id ? g.n : 0) + 1 })), SECONDI_PAGINA * 1000)
    return () => clearInterval(timer)
  }, [id, quante])

  const righe = pagine[pagina] || []
  return (
    <section className="absolute inset-0 bg-[#0B0B0B] flex flex-col px-[160px] pt-[56px] pb-[48px] overflow-hidden">
      <div className="flex items-center justify-between">
        <LogoChallenge altezza={80} />
        {quante > 1 && (
          <span className="text-[40px] font-bold tabular-nums text-gray-400">{`${pagina + 1} / ${quante}`}</span>
        )}
      </div>
      <h1 className="mt-[28px] text-[84px] font-black tracking-[-.03em] leading-none">
        {`${globale ? 'Classifica' : 'Ospiti'} · ${sesso}`}
      </h1>
      <span aria-hidden="true" className="mt-[22px] block w-[220px] h-[8px] rounded-full bg-brand" />

      {quante === 0 ? (
        <div className="mt-[32px] flex-1 flex items-center justify-center">
          <p className="text-[56px] font-bold text-gray-400 text-center">
            {globale ? 'Nessun tempo in classifica, per ora' : 'Nessun ospite in classifica, per ora'}
          </p>
        </div>
      ) : (
      <ol className="mt-[32px] flex-1 flex flex-col gap-[10px] min-h-0">
        {righe.map((r) => {
          const mia = stato?.evidenzia != null && r.chiave === stato.evidenzia
          return (
            <li key={r.chiave} aria-current={mia ? 'true' : undefined}
              className={`flex-1 min-h-0 flex items-center gap-[36px] rounded-[20px] px-[36px] border-2 ${
                mia ? 'bg-brand/15 border-brand text-brand' : 'bg-white/[.04] border-transparent text-white'}`}>
              <span className="w-[110px] text-[52px] font-black tabular-nums">{`${r.posizione}°`}</span>
              <span className="flex-1 min-w-0 truncate text-[52px] font-bold tracking-[-.01em]">{r.nome}</span>
              {globale && r.ospite && (
                <span className={`text-[26px] font-bold uppercase tracking-[.14em] px-[20px] py-[6px] rounded-full border-2 ${
                  mia ? 'border-brand/60' : 'border-white/[.15] text-gray-300'}`}>Ospite</span>
              )}
              <span className="text-[56px] font-black tabular-nums">{formatTempoChallenge(r.tempo_ms)}</span>
            </li>
          )
        })}
      </ol>
      )}
    </section>
  )
}
