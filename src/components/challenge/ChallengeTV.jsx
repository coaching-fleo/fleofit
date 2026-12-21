// ChallengeTV.jsx — la PUSHFIT CHALLENGE sulla TV (/tv): tre schermate
// (spec 2026-12-14, «TV e telecomando»), disegnate sulla tela 1920×1080 di
// TVDashboard. Le misure sono in px di quella tela, non in vh: TVDashboard la
// scala intera allo schermo, quindi 270px qui sono il 25% dell'altezza.
//   · `pronto`: il logo grande, le quattro stazioni coi pesi, «Avvia dal
//     telefono» (o il conto alla rovescia della preparazione);
//   · `corsa`: il cronometro molto grande, la stazione in corso al centro con
//     le vicine più piccole ai lati, i parziali fatti in fondo. Ci si arriva
//     GIÀ durante l'attesa (committente, 14/12/2026): i primi secondi dopo
//     «Via» resta la locandina, poi una dissolvenza porta alla prima stazione,
//     col conto alla rovescia al posto del tempo; al via parte il cronometro
//     sulla stessa schermata, senza una seconda transizione;
//   · `fine`, stile Hyrox: fondo #0B0B0B, «PUSHFIT CHALLENGE» enorme, il
//     tempo enorme (giallo, l'unico punto giallo), nome, Uomini/Donne,
//     posizione, i parziali piccoli.
// Una stazione più veloce di quella del primo in classifica (`stato.primo`,
// che il telefono manda) ha il tempo FUCSIA, e appena chiusa lo dice in alto
// per qualche secondo (il settore viola della F1, 15/12/2026). Se no è VERDE se
// batte il record di chi la fa (`stato.record`), GIALLA se no (`coloriParziali`).
// ⚠️ Così il giallo non è più solo il tempo finale: lo ha chiesto il committente.
//
// `stato` è il campo `challenge` del `timer_state` del telefono, più
// `ricevuto`: il performance.now() della TV quando è arrivato. 🔴 In corsa il
// tempo è `trascorsoMs + (performance.now() − ricevuto)`: l'orologio della TV
// non c'entra (telefono e TV non segnano la stessa ora), e una TV aperta a
// challenge già partita mostra subito il tempo giusto.
//
// ⚠️ Non arriva nella TV per i browser vecchi (/tv-vecchia): TVDashboard la
// carica solo senza VITE_TV_VECCHIA, e lì la challenge resta la locandina
// Hyrox di sempre.

import { useEffect, useState } from 'react'
import { Play } from 'lucide-react'
import { STAZIONI_CHALLENGE, formatTempoChallenge, quantoStazione, COLORE_PIU_VELOCE, coloriParziali, lampoVeloce } from '../../lib/challenge'
import { conVelo } from '../../lib/colori'
import LogoChallenge from '../LogoChallenge'
import ClassificaTV from './ClassificaTV'
import { AudioTV, AvvisoAudio, CodiceTV } from '../TVDashboardUI'

const etichettaSesso = (sesso) => (sesso === 'donna' ? 'Donne' : 'Uomini')

// Da quale secondo dell'attesa (5 → 1) la TV passa alla prima stazione: con
// 5 secondi (dal 15/12/2026; erano 10 e si passava a 6), i primi due restano
// sulla locandina.
export const PASSA_ALLA_STAZIONE = 3

// `audioAttivo`: la TV ha avuto il suo «OK» e i beep suonano (TVDashboard).
export default function ChallengeTV({ workout, stato, audioAttivo = true, codice = null }) {
  const sesso = stato?.sesso || workout?.sections?.sesso || 'uomo'
  const stazioni = STAZIONI_CHALLENGE[sesso] || STAZIONI_CHALLENGE.uomo
  const fase = stato?.fase || 'pronto'
  if (fase === 'fine') return <FineTV stato={stato} stazioni={stazioni} sesso={sesso} />
  if (fase === 'classifica') return <ClassificaTV stato={stato} />
  const preparazione = stato?.preparazione ?? null
  const anteprima = fase === 'pronto' && preparazione != null && preparazione <= PASSA_ALLA_STAZIONE
  // Stesso `Entrata` per l'anteprima e la corsa: al via React lo tiene montato,
  // e la dissolvenza c'è una volta sola.
  if (fase === 'corsa' || anteprima) {
    return (
      <Entrata>
        <CorsaTV stato={stato} stazioni={stazioni} sesso={sesso} audioAttivo={audioAttivo} attesa={anteprima ? preparazione : null} />
      </Entrata>
    )
  }
  return <ProntoTV stazioni={stazioni} sesso={sesso} preparazione={stato?.preparazione ?? null} audioAttivo={audioAttivo} codice={codice} />
}

/** La schermata che arriva: dissolvenza con un leggero avvicinamento, una volta, al montaggio. */
function Entrata({ children }) {
  const [dentro, setDentro] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setDentro(true)))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div className="absolute inset-0 transition-[opacity,transform] duration-[900ms] ease-out"
      style={{ opacity: dentro ? 1 : 0, transform: dentro ? 'none' : 'scale(1.03)' }}>
      {children}
    </div>
  )
}

function Sesso({ sesso, grande = false }) {
  return (
    <span className={`inline-flex items-center rounded-full bg-white/[.07] border-2 border-white/[.12] font-bold uppercase tracking-[.14em] text-gray-200
                      ${grande ? 'px-[30px] py-[10px] text-[34px]' : 'px-[22px] py-[6px] text-[24px]'}`}>
      {etichettaSesso(sesso)}
    </span>
  )
}

// ── Prima del via ───────────────────────────────────────────────────────────

function ProntoTV({ stazioni, sesso, preparazione, audioAttivo, codice }) {
  return (
    <section className="absolute inset-0 flex flex-col items-center justify-center px-[96px] overflow-hidden">
      <span aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1500px] h-[1500px] pointer-events-none
                   bg-[radial-gradient(closest-side,rgba(241,197,23,.08),transparent_70%)]" />
      <div className="absolute top-[48px] right-[48px] z-10 flex items-center gap-[16px]"><CodiceTV codice={codice} /><AudioTV audioAttivo={audioAttivo} /></div>
      <div className="relative flex justify-center"><LogoChallenge altezza={120} /></div>
      <div className="relative mt-[28px]"><Sesso sesso={sesso} /></div>

      <ol className="relative mt-[64px] w-full flex gap-[32px]">
        {stazioni.map((s, i) => (
          <li key={s.nome} className="flex-1 min-w-0 rounded-[32px] bg-gradient-to-b from-[#1c1c1f] to-[#161618] px-[40px] pt-[32px] pb-[38px]"
            style={{ boxShadow: '0 50px 80px -40px rgba(0,0,0,.9)' }}>
            <span className="block text-[88px] font-extralight leading-[.8] tracking-[-.04em] tabular-nums text-brand">{i + 1}</span>
            <span className="block mt-[28px] text-[50px] font-bold tracking-[-.02em] leading-[1.05]">{s.nome}</span>
            <span className="block mt-[10px] text-[38px] font-semibold text-gray-400">{quantoStazione(s)}</span>
          </li>
        ))}
      </ol>

      <div className="relative mt-[64px] h-[150px] flex items-center justify-center gap-[26px]">
        {preparazione != null ? (
          <>
            <span className="text-[40px] font-semibold text-gray-300">Si parte fra</span>
            <span aria-label="Si parte fra" className="text-[150px] font-black leading-none tabular-nums text-brand">{preparazione}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="relative shrink-0 w-[64px] h-[64px]">
              <span className="absolute inset-0 rounded-full bg-brand/40 animate-ping [animation-duration:2.4s]" />
              <span className="relative w-full h-full rounded-full bg-brand text-black flex items-center justify-center">
                <Play size={28} fill="currentColor" className="ml-[3px]" />
              </span>
            </span>
            <p className="text-[38px] font-medium text-gray-300">Avvia dal telefono per cominciare.</p>
          </>
        )}
      </div>
      {/* Senza un «OK» sul telecomando il browser della TV non suona: lo si dice prima del via. */}
      {!audioAttivo && <div className="relative mt-[24px]"><AvvisoAudio /></div>}
    </section>
  )
}

// ── In corsa ────────────────────────────────────────────────────────────────

/** Il tempo che passa: dal `trascorsoMs` ricevuto, più ciò che è passato da allora QUI. */
function useTrascorso(stato) {
  const [adesso, setAdesso] = useState(() => performance.now())
  useEffect(() => {
    // Ogni 50 ms: il tempo mostra i centesimi (non più spesso, per le Smart TV vecchie).
    const id = setInterval(() => setAdesso(performance.now()), 50)
    return () => clearInterval(id)
  }, [])
  const ricevuto = stato.ricevuto ?? adesso
  return (Number(stato.trascorsoMs) || 0) + Math.max(0, adesso - ricevuto)
}

const LARGHEZZA_CARTA = 760
const PASSO_CARTA = 640

// `attesa`: i secondi che mancano al via (anteprima), al posto del cronometro.
function CorsaTV({ stato, stazioni, sesso, audioAttivo, attesa = null }) {
  const trascorso = useTrascorso(stato)
  const corrente = Math.min(Math.max(0, stato.stazione || 0), stazioni.length - 1)
  const parziali = Array.isArray(stato.parziali) ? stato.parziali : []
  const colori = coloriParziali(parziali, stato.primo, stato.record)
  const lampo = attesa == null ? lampoVeloce(parziali, stato.primo, trascorso) : null
  return (
    <section className="absolute inset-0 overflow-hidden">
      <div className="absolute left-[72px] right-[72px] top-[44px] flex items-center justify-between">
        <LogoChallenge altezza={52} />
        <span className="flex items-center gap-[20px]">
          {!audioAttivo && <AudioTV audioAttivo={false} />}
          <Sesso sesso={sesso} />
        </span>
      </div>

      {lampo != null && (
        <p role="status" aria-label="Più veloce del primo" key={lampo}
          className="lampo-veloce absolute left-1/2 top-[42px] -translate-x-1/2 flex items-baseline gap-[18px] px-[30px] py-[10px] rounded-full whitespace-nowrap"
          style={{ color: COLORE_PIU_VELOCE, background: conVelo(COLORE_PIU_VELOCE, 0.12), boxShadow: `inset 0 0 0 3px ${conVelo(COLORE_PIU_VELOCE, 0.55)}` }}>
          <span className="text-[22px] font-black uppercase tracking-[.14em]">Più veloce del primo</span>
          <span className="text-[38px] font-black tabular-nums leading-none">{stazioni[lampo].nome} {formatTempoChallenge(parziali[lampo])}</span>
        </p>
      )}

      {attesa != null ? (
        <div className="absolute left-0 right-0 top-[120px] flex flex-col items-center">
          <span className="text-[40px] font-semibold text-gray-300">Si parte fra</span>
          <p aria-label="Si parte fra" className="mt-[4px] text-[270px] font-black tracking-[-.045em] leading-none tabular-nums text-brand">{attesa}</p>
        </div>
      ) : (
        <p aria-label="Tempo" className="absolute left-0 right-0 top-[150px] text-center text-[300px] font-bold tracking-[-.045em] leading-none tabular-nums">
          {formatTempoChallenge(trascorso)}
        </p>
      )}

      {/* Il carosello: la stazione in corso al centro, le vicine ridotte ai lati. */}
      <div className="absolute left-0 right-0 top-[500px] h-[390px]">
        <div className="absolute left-0 top-0 h-full flex transition-transform duration-[900ms] ease-out"
          style={{ transform: `translateX(${960 - corrente * PASSO_CARTA - LARGHEZZA_CARTA / 2}px)` }}>
          {stazioni.map((s, i) => {
            const ora = i === corrente
            return (
              <div key={s.nome} role="group" aria-label={ora ? 'Stazione in corso' : undefined}
                className="relative shrink-0 h-full rounded-[36px] px-[48px] pt-[40px] pb-[44px] flex flex-col transition-[transform,opacity] duration-[900ms] ease-out"
                style={{
                  width: LARGHEZZA_CARTA, marginRight: PASSO_CARTA - LARGHEZZA_CARTA,
                  transform: `scale(${ora ? 1 : 0.78})`, opacity: ora ? 1 : i < corrente ? 0.22 : 0.4, zIndex: ora ? 1 : 0,
                  background: ora ? 'linear-gradient(170deg,#26241b,#18170f 60%,#161618)' : 'linear-gradient(170deg,#1f1f23,#161618)',
                  boxShadow: `0 50px 80px -40px rgba(0,0,0,.9)${ora ? ', inset 0 3px 0 #f1c517' : ''}`,
                }}>
                <span className="text-[30px] font-semibold text-gray-400">Stazione {i + 1} di {stazioni.length}</span>
                <span className="mt-auto text-[76px] font-bold tracking-[-.025em] leading-none">{s.nome}</span>
                <span className={`mt-[16px] text-[48px] font-semibold ${ora ? 'text-brand' : 'text-gray-400'}`}>{quantoStazione(s)}</span>
              </div>
            )
          })}
        </div>
      </div>

      <ol aria-label="Parziali" className="absolute left-[72px] right-[72px] bottom-[44px] flex gap-[24px]">
        {stazioni.map((s, i) => (
          <li key={s.nome} className={`flex-1 min-w-0 flex items-baseline justify-between gap-[16px] px-[28px] py-[16px] rounded-[20px] ${
            i === corrente ? 'bg-white/[.07]' : 'bg-white/[.03]'}`}>
            <span className={`truncate text-[26px] font-semibold ${i < corrente ? 'text-gray-300' : 'text-gray-500'}`}>{s.nome}</span>
            {parziali[i] != null && (
              <span className={`text-[34px] tabular-nums ${colori[i] ? 'font-black' : 'font-bold text-white'}`}
                style={colori[i] ? { color: colori[i] } : undefined}>{formatTempoChallenge(parziali[i])}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

// ── La fine, stile Hyrox ────────────────────────────────────────────────────

function FineTV({ stato, stazioni, sesso }) {
  const tempo = stato.tempoMs ?? stato.trascorsoMs
  const parziali = Array.isArray(stato.parziali) ? stato.parziali : []
  const colori = coloriParziali(parziali, stato.primo, stato.record)
  return (
    <section className="absolute inset-0 bg-[#0B0B0B] flex flex-col items-center justify-center px-[96px] overflow-hidden">
      <div className="flex justify-center"><LogoChallenge altezza={92} /></div>
      <span aria-hidden="true" className="mt-[34px] block w-[220px] h-[8px] rounded-full bg-brand" />

      <p aria-label="Tempo finale" className="mt-[18px] text-[340px] font-black tracking-[-.05em] leading-[.92] tabular-nums text-brand">
        {formatTempoChallenge(tempo)}
      </p>

      <div className="mt-[26px] flex items-center justify-center gap-[36px]">
        {stato.nome && <span className="text-[64px] font-bold tracking-[-.02em] leading-none">{stato.nome}</span>}
        <Sesso sesso={sesso} grande />
        {stato.posizione != null && (
          <span className="flex items-baseline gap-[14px]">
            <span className="text-[88px] font-black leading-none">{`${stato.posizione}°`}</span>
            <span className="text-[32px] font-semibold text-gray-400">in classifica</span>
          </span>
        )}
      </div>

      <ol aria-label="Parziali" className="mt-[56px] flex gap-[56px]">
        {stazioni.map((s, i) => (
          <li key={s.nome} className="flex flex-col items-center gap-[6px]">
            <span className="text-[24px] font-semibold uppercase tracking-[.12em] text-gray-500">{s.nome}</span>
            <span className={`text-[40px] tabular-nums ${colori[i] ? 'font-black' : 'font-bold text-gray-200'}`}
              style={colori[i] ? { color: colori[i] } : undefined}>{parziali[i] != null ? formatTempoChallenge(parziali[i]) : '—'}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
