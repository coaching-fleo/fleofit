// SettimanaScheletro.jsx — la settimana di uno scheletro (Scheletri, 16/12/2026).
//
// Sette righe, da lunedì: ogni seduta col colore della sua categoria (la
// corsia, src/lib/categorie.js) e una riga di sostanza (`sostanzaSeduta`),
// «Riposo» sui giorni vuoti. In modifica le sedute si aprono nel builder, si
// tolgono, e ogni giorno ha «Aggiungi seduta», spento oltre i limiti (3 al
// giorno, 15 a settimana). Senza `modifica` è solo da leggere (la guida, Task 9).
// `giorni` (la guida): i giorni di allenamento scelti, 0 = lunedì. Gli altri,
// se vuoti, sono «Riposo» e non hanno «Aggiungi seduta»; un giorno scelto e
// ancora vuoto non dice «Riposo». Senza `giorni` ogni giorno è aperto.
//
// Solo presentazione: le voci sono quelle della bozza (`vociDaGiorni`), e
// `onApri`/`onTogli` ricevono l'INDICE della voce nella bozza, che è quello che
// il builder vuole (`/create?bozza_scheletro=<id>&voce=<indice>`).

import { Plus, X } from 'lucide-react'
import { corsia, categoriaDi } from '../../lib/categorie'
import {
  GIORNI_SCHELETRO, ETICHETTE_CATEGORIA, giornoDiVoce, puoiAggiungere, sedutaDaCompletare, sostanzaSeduta,
  MAX_SEDUTE_GIORNO, MAX_SEDUTE_SETTIMANA,
} from '../../lib/scheletri'

// Il `data-guida` di «Aggiungi seduta» nei giorni che il tutorial del coach usa (capitolo2.js, tappa C).
const GUIDA_GIORNO = { 0: 'aggiungi-seduta-lunedi', 2: 'aggiungi-seduta-mercoledi', 4: 'aggiungi-seduta-venerdi' }

/** Il nome di una seduta: il suo, o quello della categoria se non ne ha. */
const titoloSeduta = (voce) => (voce.nome || '').trim() || ETICHETTE_CATEGORIA[categoriaDi(voce.sections)] || 'Seduta'

function Seduta({ voce, indice, giorno, modifica, onApri, onTogli }) {
  const cat = categoriaDi(voce.sections)
  const tono = corsia(cat)
  const titolo = titoloSeduta(voce)
  const daCompletare = sedutaDaCompletare(voce)
  const sostanza = sostanzaSeduta(voce)
  const corpo = (
    <>
      <span className="block text-[14.5px] font-extrabold text-white truncate">{titolo}</span>
      {daCompletare
        ? <span className="block text-[12px] font-bold text-brand truncate mt-0.5">Da completare</span>
        : <span className="block text-[12px] font-medium text-muted truncate mt-0.5">{sostanza || ETICHETTE_CATEGORIA[cat]}</span>}
    </>
  )
  return (
    // `seduta-vuota`: il tutorial (capitolo2.js, c-salva) la mostra prima di Avanti, che
    // con una seduta vuota non va avanti («Completa o togli le sedute vuote»).
    <div data-guida={modifica && daCompletare ? 'seduta-vuota' : undefined}
      className={`relative overflow-hidden rounded-[16px] border bg-white/[.035] flex items-center transition ${
      daCompletare ? 'border-dashed border-brand/40' : `border-white/[.07] ${modifica ? tono.bordo : ''}`}`}>
      <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-[3px] ${tono.bg}`} />
      {modifica ? (
        <button type="button" onClick={() => onApri(indice)} className="flex-1 min-w-0 min-h-14 pl-4 pr-2 py-2.5 text-left">
          {corpo}
        </button>
      ) : (
        <div className="flex-1 min-w-0 min-h-14 pl-4 pr-3 py-2.5">{corpo}</div>
      )}
      {modifica && (
        <button type="button" aria-label={`Togli ${titolo}, ${giorno.toLowerCase()}`} onClick={() => onTogli(indice)}
          className="shrink-0 w-11 h-11 mr-1 rounded-full flex items-center justify-center text-muted hover:text-white">
          <X size={17} aria-hidden="true" />
          {/* Un testo (nascosto): senza, il tasto indietro di Android scambia
              questa X per la chiusura della guida e toglie la seduta
              (indietroAndroid.js cerca i bottoni con la sola icona X). */}
          <span className="sr-only">Togli</span>
        </button>
      )}
    </div>
  )
}

/**
 * Il riepilogo della guida (passo 4): una riga per giorno, così sul telefono i sette
 * giorni stanno in uno schermo. A schede, il venerdì e il sabato finivano sotto il
 * fumetto del tutorial, e durante la guida la pagina non scorre (21/12/2026).
 */
export function SettimanaCompatta({ voci = [] }) {
  const perGiorno = GIORNI_SCHELETRO.map(() => [])
  voci.forEach((v) => {
    const g = giornoDiVoce(v.data)
    if (g != null) perGiorno[g].push(v)
  })
  return (
    <ul className="rounded-[20px] bg-white/[.02] border border-white/[.05] px-3 divide-y divide-white/[.05]">
      {GIORNI_SCHELETRO.map((giorno, g) => (
        <li key={giorno} aria-label={giorno} className="flex items-start gap-3 py-2.5">
          <span className="w-9 shrink-0 pt-px text-[12px] font-black uppercase tracking-[.08em] text-gray-400">{giorno.slice(0, 3)}</span>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            {perGiorno[g].length === 0 && <span className="text-[13.5px] font-semibold text-[#5b6070]">Riposo</span>}
            {perGiorno[g].map((voce, i) => {
              const cat = categoriaDi(voce.sections)
              const daCompletare = sedutaDaCompletare(voce)
              return (
                <span key={`${voce.data}-${i}`} className="flex items-center gap-2 min-w-0 text-[14px] font-bold text-white">
                  <span aria-hidden="true" className={`w-2 h-2 shrink-0 rounded-full ${corsia(cat).bg}`} />
                  <span className="truncate">{titoloSeduta(voce)}</span>
                  {daCompletare && <span className="shrink-0 text-[12px] font-bold text-brand">Da completare</span>}
                </span>
              )
            })}
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function SettimanaScheletro({ voci = [], onApri, onAggiungi, onTogli, modifica = false, giorni = null }) {
  // Le voci col loro indice nella bozza, giorno per giorno, nell'ordine della bozza.
  const perGiorno = GIORNI_SCHELETRO.map(() => [])
  voci.forEach((v, i) => {
    const g = giornoDiVoce(v.data)
    if (g != null) perGiorno[g].push({ voce: v, indice: i })
  })

  return (
    <div className="flex flex-col gap-2.5">
      {GIORNI_SCHELETRO.map((giorno, g) => {
        const sedute = perGiorno[g]
        const posto = puoiAggiungere(voci, g)
        // Un giorno con sedute resta aperto anche se non è più fra quelli scelti.
        const aperto = !giorni || giorni.includes(g) || sedute.length > 0
        return (
          <section key={giorno} aria-label={giorno}
            className="rounded-[20px] bg-white/[.02] border border-white/[.05] p-3 flex flex-col gap-2">
            <h3 className="px-1 text-[12px] font-black uppercase tracking-[.1em] text-gray-400">{giorno}</h3>
            {sedute.length === 0 && (!giorni || !aperto) && (
              <p className="px-1 text-[13.5px] font-semibold text-[#5b6070]">Riposo</p>
            )}
            {sedute.map(({ voce, indice }) => (
              <Seduta key={`${voce.data}-${indice}`} voce={voce} indice={indice} giorno={giorno}
                modifica={modifica} onApri={onApri} onTogli={onTogli} />
            ))}
            {modifica && aperto && (
              <button type="button" disabled={!posto} onClick={() => onAggiungi(g)} data-guida={GUIDA_GIORNO[g]}
                aria-label={`Aggiungi seduta a ${giorno.toLowerCase()}`}
                className="self-start min-h-10 px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-bold
                           text-gray-300 bg-white/[.05] border border-white/[.08] hover:text-white hover:border-white/20 transition
                           disabled:opacity-35 disabled:pointer-events-none">
                <Plus size={15} aria-hidden="true" />Aggiungi seduta
              </button>
            )}
            {/* Spento senza dire perché sembrava rotto (review UX del 21/12/2026). */}
            {modifica && aperto && !posto && (
              <p className="px-1 text-[12px] font-semibold text-muted">
                {sedute.length >= MAX_SEDUTE_GIORNO
                  ? `Al massimo ${MAX_SEDUTE_GIORNO} sedute in un giorno.`
                  : `Hai già ${MAX_SEDUTE_SETTIMANA} sedute: è il massimo per una settimana.`}
              </p>
            )}
          </section>
        )
      })}
    </div>
  )
}
