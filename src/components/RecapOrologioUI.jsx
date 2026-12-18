// RecapOrologioUI.jsx — il recap del report atleta (PROPOSTA, copia di prova).
//
// Sola presentazione: i numeri arrivano già fatti da `src/lib/recapOrologio.js`.
// Tiene solo lo stato della SCELTA (settimana, giorni, allenamenti), che è
// dell'interfaccia e non dei dati.

import { lazy, Suspense, useMemo, useState } from 'react'
import { Watch, Check, ChevronRight, ChevronDown, Moon, HeartPulse, Activity } from 'lucide-react'
import { CARD, LABEL, VETRO } from '../lib/stiliCard'
import { corsia } from '../lib/categorie'
import { IntestazioneSezione } from './ArchivioUI'
import { fonteVisibile } from '../lib/attivitaGarmin'
import { haDettagliCorsa } from '../lib/corsaGarmin'
import { SCARTO_HRV, SCARTO_FC, ORE_SONNO } from '../lib/recuperoGarmin'
import {
  riepilogoRecap, giorniRecap, recuperoRecap, fontiRecap, passoDaSecondi, durataRecap, righeRecap,
} from '../lib/recapOrologio'
import { vibraScelta } from '../lib/aptica'

// Grafici e tabelle della corsa: pigri, il report non se li porta dietro (CLAUDE.md §2).
const DettagliCorsa = lazy(() => import('./corsa/DettagliCorsa'))

const MODI = [['settimana', 'Settimana'], ['giorni', 'Giorni'], ['allenamenti', 'Allenamenti']]

const virgola = (n, cifre = 1) => n.toFixed(cifre).replace('.', ',')

function Segmentato({ modo, onCambia }) {
  const indice = MODI.findIndex(([m]) => m === modo)
  return (
    <div className="relative flex bg-[#111] p-1.5 rounded-2xl border border-[#333]" role="group" aria-label="Cosa riassumere">
      <div aria-hidden="true"
        className="absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/3)] bg-[#2a2a2a] rounded-xl shadow-md transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${indice * 100}%)` }} />
      {MODI.map(([m, testo]) => (
        <button key={m} type="button" aria-pressed={modo === m}
          onClick={() => { if (m !== modo) { vibraScelta(); onCambia(m) } }}
          className={`relative z-10 flex-1 py-2 rounded-xl text-[13px] font-bold transition-colors duration-300 ${
            modo === m ? 'text-white' : 'text-muted hover:text-gray-300'}`}>
          {testo}
        </button>
      ))}
    </div>
  )
}

// ── La scelta dei giorni ──────────────────────────────────────────────────

function SceltaGiorni({ giorni, scelti, onTocca }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 mt-3">
      {giorni.map(g => {
        const vuoto = g.voci === 0
        const acceso = scelti.has(g.data)
        return (
          <button key={g.data} type="button" disabled={vuoto} aria-pressed={acceso}
            aria-label={`${g.lettera} ${g.numero}${vuoto ? ', niente' : ''}`}
            onClick={() => onTocca(g.data)}
            className={`h-[58px] rounded-2xl flex flex-col items-center justify-center gap-1 border transition
              ${acceso ? 'bg-brand/[.12] border-brand/60' : `${VETRO}`}
              ${vuoto ? 'opacity-30 pointer-events-none' : 'active:scale-95'}`}>
            <span className={`text-[10.5px] font-bold ${acceso ? 'text-brand' : 'text-[#7a7f8c]'}`}>{g.lettera}</span>
            <span className={`text-[15px] font-black leading-none ${acceso ? 'text-white' : 'text-gray-300'}`}>{g.numero}</span>
            <span className="flex gap-[3px] h-[5px]">
              {g.pezzi.slice(0, 3).map((p, i) => (
                <span key={i} className={`w-[5px] h-[5px] rounded-full ${corsia(p.categoria).dot} ${p.vero ? '' : 'opacity-40'}`} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── La scelta degli allenamenti ───────────────────────────────────────────

function SceltaAllenamenti({ voci, scelti, onTocca }) {
  return (
    <div className="flex flex-col gap-1.5 mt-3">
      {voci.map(v => {
        const acceso = scelti.has(v.chiave)
        const d = v.orologio?.dati || {}
        const min = v.orologio?.durata_s ? Math.round(v.orologio.durata_s / 60) : v.previstoMin
        return (
          <button key={v.chiave} type="button" aria-pressed={acceso} onClick={() => onTocca(v.chiave)}
            className={`w-full text-left rounded-2xl border px-3 py-2.5 flex items-center gap-3 transition active:scale-[.99]
              ${acceso ? 'bg-white/[.05] border-white/[.16]' : 'bg-transparent border-white/[.06]'}`}>
            <span aria-hidden="true"
              className={`shrink-0 w-[22px] h-[22px] rounded-full border flex items-center justify-center transition
                ${acceso ? 'bg-brand border-brand text-black' : 'border-white/25 text-transparent'}`}>
              <Check size={13} strokeWidth={3} />
            </span>
            <span aria-hidden="true" className={`w-[3px] self-stretch rounded-full ${corsia(v.categoria).dot}`} />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2 min-w-0">
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-[.06em] text-[#5b6070]">{v.giorno}</span>
                <span className={`flex-1 text-[13.5px] font-extrabold truncate ${acceso ? 'text-white' : 'text-gray-400'}`}>{v.titolo}</span>
              </span>
              <span className="flex items-center gap-1.5 mt-0.5 text-[11px] font-bold text-[#5b6070]">
                {v.orologio
                  ? <Watch size={11} className="text-gray-400" aria-label="dall'orologio" />
                  : <span title="senza orologio">≈</span>}
                {min ? durataRecap(min) : '—'}
                {d.fc_media > 0 && <> · {Math.round(d.fc_media)} bpm</>}
                {v.libera && <span className="ml-1 px-1.5 py-px rounded-full border border-white/15 text-gray-300">fuori programma</span>}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── Il risultato ──────────────────────────────────────────────────────────

function Numero({ etichetta, valore, nota, tono }) {
  return (
    <div className="rounded-2xl bg-white/[.035] border border-white/[.06] px-3 py-2.5 min-w-0">
      <p className="text-[10.5px] font-bold uppercase tracking-[.1em] text-[#7a7f8c] truncate">{etichetta}</p>
      <p className={`mt-1 text-[18px] font-black tracking-[-.02em] leading-none truncate ${tono || 'text-white'}`}>{valore}</p>
      {nota && <p className="mt-1 text-[10.5px] font-bold text-[#5b6070] truncate">{nota}</p>}
    </div>
  )
}

/** Le barre dei sette giorni: piene se il tempo è dell'orologio, chiare se è stimato. */
function Striscia({ giorni, accesi }) {
  const massimo = Math.max(...giorni.map(g => g.minuti), 1)
  return (
    <div className="mt-4">
      <div className="flex gap-1.5 h-[64px]">
        {giorni.map(g => {
          const spento = accesi && !accesi.has(g.data)
          return (
            <div key={g.data} className={`flex-1 h-full flex flex-col justify-end gap-[2px] transition-opacity ${spento ? 'opacity-25' : ''}`}>
              {g.pezzi.length === 0
                ? <span className="w-full h-[3px] rounded-full bg-white/[.08]" />
                : g.pezzi.map((p, i) => (
                  <span key={i}
                    className={`w-full rounded-[4px] ${corsia(p.categoria).bg} ${p.vero ? '' : 'opacity-35'}`}
                    style={{ height: `${Math.max(6, Math.round((p.minuti / massimo) * 60))}px` }} />
                ))}
            </div>
          )
        })}
      </div>
      <div className="flex gap-1.5 mt-1.5">
        {giorni.map(g => (
          <span key={g.data} className={`flex-1 text-center text-[10px] font-bold ${accesi && !accesi.has(g.data) ? 'text-[#3d414b]' : 'text-[#7a7f8c]'}`}>
            {g.lettera}
          </span>
        ))}
      </div>
    </div>
  )
}

const NOMI_FONTI = { garmin: 'Garmin', apple: 'Apple Watch' }

function Recupero({ dati }) {
  if (!dati) return null
  const icone = { sonno: Moon, hrv: Activity, fc: HeartPulse }
  const tono = (m) => {
    if (m.media == null) return null
    if (m.chiave === 'sonno') return m.media < ORE_SONNO ? 'text-orange-400' : null
    if (m.riferimento == null) return null
    if (m.chiave === 'hrv') return m.media < m.riferimento * (1 - SCARTO_HRV) ? 'text-orange-400' : null
    if (m.chiave === 'fc') return m.media > m.riferimento + SCARTO_FC ? 'text-orange-400' : null
    return null
  }
  const valore = (m) => (m.media == null ? '—'
    : m.chiave === 'sonno' ? `${virgola(m.media)} h` : `${Math.round(m.media)} ${m.unita}`)
  const rif = (m) => (m.riferimento == null ? 'senza riferimento'
    : `media ${m.chiave === 'sonno' ? `${virgola(m.riferimento)} h` : Math.round(m.riferimento)}`)
  return (
    <div className="mt-4 pt-4 border-t border-white/[.06]">
      <div className="flex items-baseline justify-between gap-2">
        <p className={LABEL}>Recupero</p>
        <span className="text-[10.5px] font-bold text-[#5b6070] truncate">
          da {dati.fonti.map(f => NOMI_FONTI[f]).join(' e ')}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2.5">
        {dati.metriche.map(m => {
          const Icona = icone[m.chiave]
          return (
            <div key={m.chiave} className="rounded-2xl bg-white/[.035] border border-white/[.06] px-2.5 py-2.5 min-w-0">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.08em] text-[#7a7f8c] truncate">
                <Icona size={11} aria-hidden="true" />{m.chiave === 'fc' ? 'FC riposo' : m.chiave === 'hrv' ? 'HRV' : 'Sonno'}
              </p>
              <p className={`mt-1 text-[16px] font-black leading-none ${tono(m) || 'text-white'}`}>{valore(m)}</p>
              <p className="mt-1 text-[10px] font-bold text-[#5b6070] truncate">{rif(m)}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Un allenamento con TUTTI i suoi numeri dall'orologio, uno per uno (niente
 * medie). Se è una corsa con i dettagli, sotto: grafico, giri, parziali e
 * programma contro realtà, aperti da soli quando l'allenamento è uno.
 */
function CardAllenamento({ voce, unica, leggiDettagli, onApri }) {
  const a = voce.orologio
  const righe = righeRecap(a)
  const conCorsa = haDettagliCorsa(a)
  const [aperta, setAperta] = useState(unica)
  return (
    <article aria-label={`${voce.giorno} · ${voce.titolo}`}
      className={unica ? 'mt-4 pt-4 border-t border-white/[.06]' : 'rounded-2xl bg-white/[.03] border border-white/[.08] p-3.5'}>
      {!unica && (
        <div className="flex items-center gap-2 min-w-0 mb-2.5">
          <span aria-hidden="true" className={`w-[3px] h-8 rounded-full ${corsia(voce.categoria).dot}`} />
          <div className="flex-1 min-w-0">
            <p className="text-[13.5px] font-extrabold text-white truncate">
              <span className="text-[11px] font-bold uppercase tracking-[.06em] text-[#5b6070] mr-1.5">{voce.giorno}</span>{voce.titolo}
            </p>
            <p className="text-[11px] font-bold text-[#5b6070] truncate">
              {a ? <>da {fonteVisibile(a)}</> : 'senza orologio'}
              {voce.rpe != null && <> · RPE <span className="text-gray-300">{voce.rpe}</span></>}
              {voce.libera && <> · fuori programma</>}
              {voce.fattoIlGiorno && <> · fatto <span className="text-gray-300">{voce.fattoIlGiorno}</span></>}
            </p>
          </div>
        </div>
      )}
      {righe.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {righe.map(r => (
            <div key={r.etichetta} className="flex items-baseline justify-between gap-2 min-w-0">
              <dt className="text-[12px] font-bold text-[#7a7f8c]">{r.etichetta}</dt>
              <dd className="text-[13px] font-extrabold text-white truncate">{r.valore}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-[12.5px] font-medium text-muted">
          Senza orologio: {voce.previstoMin ? <>durata prevista {durataRecap(voce.previstoMin)}</> : 'nessuna durata prevista'}.
        </p>
      )}

      {conCorsa && (
        <>
          <button type="button" aria-expanded={aperta} onClick={() => { vibraScelta(); setAperta(x => !x) }}
            className="mt-3 w-full h-10 rounded-xl border border-white/[.08] text-[12.5px] font-bold text-gray-300 flex items-center justify-center gap-1.5">
            {aperta ? 'Nascondi grafico, giri e parziali' : 'Grafico, giri e parziali'}
            <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${aperta ? 'rotate-180' : ''}`} />
          </button>
          {aperta && (
            <div className="mt-3 flex flex-col gap-4">
              <Suspense fallback={<div aria-hidden="true" className="h-24 rounded-xl bg-white/[.05] animate-pulse" />}>
                <DettagliCorsa attivita={a} leggiDettagli={leggiDettagli} senzaNumeri />
              </Suspense>
            </div>
          )}
        </>
      )}

      {!voce.libera && voce.workoutId && (
        <button type="button" onClick={() => onApri(voce)}
          className={`mt-3 w-full h-10 rounded-xl ${VETRO} text-[12.5px] font-bold text-white flex items-center justify-center gap-1.5`}>
          Apri la seduta <ChevronRight size={15} aria-hidden="true" />
        </button>
      )}
    </article>
  )
}

function Risultato({ titolo, voci, giorni, accesi, giornate, giorniRecupero, mostraStriscia, perAllenamento, leggiDettagli, onApri }) {
  const r = useMemo(() => riepilogoRecap(voci), [voci])
  const recupero = useMemo(() => recuperoRecap(giornate, giorniRecupero), [giornate, giorniRecupero])
  const fonti = fontiRecap(voci)
  const unica = voci.length === 1 ? voci[0] : null

  if (voci.length === 0) {
    return (
      <div className={`${CARD} p-4 mt-3 text-center`}>
        <p className="text-[13px] font-bold text-muted">Scegli almeno {mostraStriscia ? 'un giorno' : 'un allenamento'}.</p>
      </div>
    )
  }

  return (
    <div className={`${CARD} p-4 mt-3`}>
      <p className={`${LABEL} truncate`}>{titolo}</p>
      {fonti.length > 0 && (
        <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-gray-400 truncate">
          <Watch size={11} aria-hidden="true" className="shrink-0" />da {fonti.join(' e ')}
        </p>
      )}

      {/* L'eroe: il tempo. Vero se tutto viene dall'orologio, «≈» se una parte è stimata. */}
      <div className="mt-3 flex items-end gap-3">
        <p className="shrink-0 whitespace-nowrap text-[34px] font-black tracking-[-.04em] leading-none text-white">
          {r.minutiTotali == null ? '—' : <>{r.stimato && <span className="text-gray-500">≈</span>}{durataRecap(r.minutiTotali)}</>}
        </p>
        <p className="pb-1 text-[12px] font-bold text-[#7a7f8c] leading-tight">
          {r.sedute} {r.sedute === 1 ? 'seduta' : 'sedute'}
          <br />{r.sedute === 1
            ? (r.conOrologio ? 'con l\'orologio' : 'senza orologio')
            : r.conOrologio < r.sedute ? `${r.conOrologio} con l'orologio` : 'tutte con l\'orologio'}
          {r.libere > 0 && <>, {r.libere} fuori programma</>}
        </p>
      </div>

      {r.scartoPrevisto != null && !unica?.libera && (
        <p className="mt-2.5 text-[12px] font-bold text-[#7a7f8c]">
          Previsto {durataRecap(r.previstoConfronto)} → fatto {durataRecap(r.veroConfronto)}
          {r.scartoPrevisto !== 0 && (
            <span className={Math.abs(r.scartoPrevisto) >= 15 ? ' text-orange-400' : ' text-gray-300'}>
              {' '}({r.scartoPrevisto > 0 ? '+' : ''}{r.scartoPrevisto}%)
            </span>
          )}
          {r.confronti < r.sedute - r.libere && <span> · su {r.confronti}</span>}
        </p>
      )}

      {unica ? (
        <>
          {unica.rpe != null && (
            <p className="mt-1.5 text-[12px] font-bold text-[#7a7f8c]">RPE sentito <span className="text-white">{unica.rpe}</span></p>
          )}
          <CardAllenamento key={unica.chiave} voce={unica} unica leggiDettagli={leggiDettagli} onApri={onApri} />
        </>
      ) : perAllenamento ? (
        <div className="mt-4 flex flex-col gap-2.5">
          {voci.map(v => (
            <CardAllenamento key={v.chiave} voce={v} unica={false} leggiDettagli={leggiDettagli} onApri={onApri} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 mt-4">
          <Numero etichetta="Corsa" valore={r.km > 0 ? `${virgola(r.km)} km` : '—'}
            nota={r.passoSec ? `${passoDaSecondi(r.passoSec)} /km` : (r.km > 0 ? null : 'nessuna corsa')} />
          <Numero etichetta="FC media" valore={r.fcMedia != null ? `${r.fcMedia}` : '—'}
            nota={r.fcMedia != null ? `bpm · su ${r.fcConteggio}` : 'senza orologio'} />
          <Numero etichetta="FC max" valore={r.fcMax != null ? `${Math.round(r.fcMax)}` : '—'} nota={r.fcMax != null ? 'bpm' : null} />
          <Numero etichetta="Calorie" valore={r.calorieConteggio ? `${Math.round(r.calorie)}` : '—'}
            nota={r.calorieConteggio ? `kcal · su ${r.calorieConteggio}` : null} />
          <Numero etichetta="Salita" valore={r.dislivello > 0 ? `${Math.round(r.dislivello)} m` : '—'} />
          <Numero etichetta="RPE medio" valore={r.rpeMedio != null ? virgola(r.rpeMedio) : '—'}
            nota={r.rpeMedio != null ? `su ${r.rpeConteggio}` : 'nessuno dichiarato'} />
        </div>
      )}

      {mostraStriscia && <Striscia giorni={giorni} accesi={accesi} />}
      {!unica && !perAllenamento && <Recupero dati={recupero} />}
    </div>
  )
}

// ── La sezione ────────────────────────────────────────────────────────────

/**
 * Il recap, con la sua scelta. `voci` sono già quelle della settimana
 * (`vociRecap`); `giornate` le giornate dell'orologio, riferimento compreso.
 */
export function RecapOrologio({ voci = [], settimana, giornate = [], saltate = 0, guasto = false, leggiDettagli, onApri }) {
  const [modo, setModo] = useState('settimana')
  const giorni = useMemo(() => giorniRecap(voci, settimana), [voci, settimana])
  const [giorniScelti, setGiorniScelti] = useState(null)
  const [vociScelte, setVociScelte] = useState(null)

  // Di partenza: nei Giorni l'ultimo giorno con qualcosa; negli Allenamenti tutti.
  const giorniAttivi = giorni.filter(g => g.voci > 0).map(g => g.data)
  const sceltiG = giorniScelti ?? new Set(giorniAttivi.slice(-1))
  const sceltiV = vociScelte ?? new Set(voci.map(v => v.chiave))

  const tocca = (insieme, set, chiave) => {
    vibraScelta()
    const nuovo = new Set(insieme)
    if (nuovo.has(chiave)) nuovo.delete(chiave)
    else nuovo.add(chiave)
    set(nuovo)
  }

  const giorniSettimana = giorni.filter(g => !g.futuro).map(g => g.data)
  let titolo
  let dentro
  let giorniRecupero
  if (modo === 'settimana') {
    titolo = `Settimana ${settimana.numero}${settimana.corrente ? ' · fin qui' : ''}`
    dentro = voci
    giorniRecupero = giorniSettimana
  } else if (modo === 'giorni') {
    const elenco = giorni.filter(g => sceltiG.has(g.data))
    titolo = elenco.length === 0 ? 'Nessun giorno'
      : elenco.length > 3 ? `${elenco.length} giorni` : elenco.map(g => `${g.lettera.toLowerCase()} ${g.numero}`).join(' · ')
    dentro = voci.filter(v => sceltiG.has(v.data))
    giorniRecupero = [...sceltiG]
  } else {
    dentro = voci.filter(v => sceltiV.has(v.chiave))
    titolo = dentro.length === 1 ? `${dentro[0].giorno} · ${dentro[0].titolo}` : `${dentro.length} allenamenti`
    giorniRecupero = [...new Set(dentro.map(v => v.data))]
  }

  const conOrologio = voci.some(v => v.orologio)

  return (
    <section aria-label="Recap">
      <IntestazioneSezione etichetta="Recap" conteggio={conOrologio ? 'con l\'orologio' : 'senza orologio'} />
      <Segmentato modo={modo} onCambia={setModo} />

      {modo === 'giorni' && (
        <SceltaGiorni giorni={giorni} scelti={sceltiG} onTocca={(d) => tocca(sceltiG, setGiorniScelti, d)} />
      )}
      {modo === 'allenamenti' && (
        voci.length > 0
          ? <SceltaAllenamenti voci={voci} scelti={sceltiV} onTocca={(k) => tocca(sceltiV, setVociScelte, k)} />
          : <p className="mt-3 text-[12.5px] font-medium text-muted px-0.5">Nessun allenamento fatto in questa settimana.</p>
      )}

      <Risultato titolo={titolo} voci={dentro} giorni={giorni}
        accesi={modo === 'giorni' ? sceltiG : null}
        giornate={giornate} giorniRecupero={giorniRecupero}
        mostraStriscia={modo !== 'allenamenti'} perAllenamento={modo === 'allenamenti'}
        leggiDettagli={leggiDettagli} onApri={onApri} />

      {/* Un guasto non è una settimana senza orologio: si dice, in ogni modo. */}
      {guasto && (
        <p role="status" className="mt-2 px-0.5 text-[11px] leading-relaxed text-orange-300">
          Non sono riuscito a leggere i dati dell'orologio: per ora il tempo è quello previsto dai workout.
        </p>
      )}
      {modo === 'settimana' && (saltate > 0 || (!conOrologio && !guasto)) && (
        <p className="mt-2 px-0.5 text-[11px] leading-relaxed text-[#5b6070]">
          {saltate > 0 && <>{saltate} {saltate === 1 ? 'seduta saltata non entra' : 'sedute saltate non entrano'} nel recap. </>}
          {!conOrologio && !guasto && <>Nessun dato dall'orologio: il tempo è quello previsto dai workout.</>}
        </p>
      )}
    </section>
  )
}
