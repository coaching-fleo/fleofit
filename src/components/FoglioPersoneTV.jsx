import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Trash2, ChevronRight, ChevronLeft, Check, Pencil } from 'lucide-react'
import { nuovaPersona, COLORI_PERSONE, MAX_PERSONE } from '../lib/personeTV'
import { vibraScelta } from '../lib/aptica'
import { useFoglioSullaTastiera } from '../useTastiera'

// Il foglio delle persone del telecomando TV (30/10/2026).
//
// Due passi, nell'ordine in cui li pensa il coach (sua richiesta, dopo due disegni
// scartati): PRIMA le persone — si aggiungono, si chiamano, si colorano — POI,
// toccando una persona, l'esercizio da cui parte. Scartati: la lista con «dal 2°»
// e −/+ (numeri al posto degli esercizi) e «tocca l'esercizio per metterci una
// persona» (partiva dagli esercizi invece che dalle persone). Non tornarci.
// Ogni modifica vale subito, sulla TV: niente «Salva».
// `apriId`: la persona da aprire subito (appena aggiunta dal tasto del telecomando).
// `blocchi` (16/12/2026): i blocchi a turni, `{ numero, tipo, durata }`. Con due o
// più ognuno sceglie anche il blocco da cui parte, e i gruppi si danno il cambio.
// `tipoEsercizi`: il tipo del blocco di `esercizi` («EMOM»), per dire di quale
// blocco è la partenza. Mai «Blocco 3» da solo: il coach pensa ad AMRAP ed EMOM
// (richiesta del committente, 16/12/2026).
export default function FoglioPersoneTV({ persone, esercizi = [], tipoEsercizi = '', blocchi = [], piuBlocchi, onCambia, onChiudi, apriId = null }) {
  const [apertaId, setApertaId] = useState(apriId)
  const stileTastiera = useFoglioSullaTastiera()
  const aperta = persone.find(p => p.id === apertaId) || null
  const piene = persone.length >= MAX_PERSONE

  const cambia = (id, campi) => onCambia(persone.map(p => (p.id === id ? { ...p, ...campi } : p)))

  // Una persona nuova parte dal primo esercizio ancora libero, e si apre subito:
  // è lì che le si dà il nome e la partenza.
  const aggiungi = () => {
    if (piene) return
    vibraScelta()
    const nuova = nuovaPersona(persone, { esercizi: esercizi.length, blocchi: blocchi.length })
    onCambia([...persone, nuova])
    setApertaId(nuova.id)
  }

  const togli = (id) => {
    onCambia(persone.filter(p => p.id !== id))
    setApertaId(null)
  }

  const nomeEsercizio = (partenza) => esercizi[(partenza - 1) % esercizi.length] || 'Esercizio'
  // «Inizia con l'AMRAP · nell'EMOM da SkiErg», «Inizia con l'EMOM, da SkiErg»:
  // solo le scelte che il workout offre, sempre col nome del blocco.
  const descrizione = (p) => {
    const es = esercizi.length ? nomeEsercizio(p.partenza) : null
    if (blocchi.length < 2) return es ? (tipoEsercizi ? `${nel(tipoEsercizi)} parte da ${es}` : `Parte da ${es}`) : ''
    const nome = nomiBlocchi(blocchi)[bloccoDi(p, blocchi.length) - 1]
    if (!es) return `Inizia con ${articolo(nome)}`
    if (!tipoEsercizi) return `Inizia con ${articolo(nome)} · parte da ${es}`
    return nome.endsWith(tipoEsercizi) && !blocchi.some((b, i) => i !== bloccoDi(p, blocchi.length) - 1 && b.tipo === tipoEsercizi)
      ? `Inizia con ${articolo(nome)}, da ${es}`
      : `Inizia con ${articolo(nome)} · ${nel(tipoEsercizi)} da ${es}`
  }

  return createPortal(
    <div className="fixed inset-0 z-[260] flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/70 velo-in" onClick={onChiudi} />
      <div className="relative bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] max-h-[85dvh] overflow-y-auto sheet-in" style={stileTastiera}>
        <div className="w-10 h-1 rounded-full bg-[#383838] mx-auto mb-4" aria-hidden="true" />

        {aperta ? (
          <SchedaPersona
            persona={aperta}
            persone={persone}
            esercizi={esercizi}
            tipoEsercizi={tipoEsercizi}
            blocchi={blocchi}
            piuBlocchi={piuBlocchi}
            onCambia={campi => cambia(aperta.id, campi)}
            onTogli={() => togli(aperta.id)}
            onIndietro={() => setApertaId(null)}
            onChiudi={onChiudi} />
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-xl font-black tracking-tight text-white">Persone sulla TV</h3>
                <p className="mt-1 text-sm text-muted text-pretty">
                  {persone.length === 0
                    ? 'Aggiungi chi si allena insieme. Ognuno ha il suo colore sulla TV.'
                    : blocchi.length >= 2
                      ? 'Tocca una persona per cambiarla o scegliere con quale blocco inizia.'
                      : 'Tocca una persona per cambiarla o scegliere da dove parte.'}
                </p>
              </div>
              <button aria-label="Chiudi" onClick={onChiudi}
                className="shrink-0 w-11 h-11 -mr-1 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <ul className="mt-5 rounded-2xl bg-[#111] border border-[#2a2a2a] overflow-hidden divide-y divide-[#2a2a2a]">
              {persone.map(p => (
                <li key={p.id}>
                  <button onClick={() => setApertaId(p.id)}
                    className="w-full min-h-[64px] flex items-center gap-3.5 pl-3.5 pr-3 py-2.5 text-left active:bg-white/[.04]">
                    <span aria-hidden="true"
                      className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-black font-black text-base"
                      style={{ background: p.colore }}>
                      {(p.nome || '·').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-[15px] text-white truncate">{p.nome || 'Senza nome'}</span>
                      <span className="block text-[13px] text-muted line-clamp-2">{descrizione(p)}</span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button onClick={aggiungi} disabled={piene}
                  className="w-full min-h-[60px] flex items-center gap-3.5 pl-3.5 pr-3 py-2.5 text-left text-white font-bold text-[15px] active:bg-white/[.04] disabled:opacity-40">
                  <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full border border-dashed border-[#444] flex items-center justify-center text-gray-300">
                    <Plus size={18} />
                  </span>
                  {piene ? `Al massimo ${MAX_PERSONE} persone` : 'Aggiungi persona'}
                </button>
              </li>
            </ul>

            {persone.length > 1 && (
              <div className="mt-2 flex justify-end">
                <button onClick={() => onCambia([])}
                  className="h-11 px-2 text-sm font-semibold text-muted hover:text-white">
                  Togli tutti
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  )
}

/** I nomi dei blocchi a turni: «AMRAP», o «1° AMRAP» e «2° AMRAP» se il tipo si ripete. */
const nomiBlocchi = (blocchi) => blocchi.map((b, i) => {
  const uguali = blocchi.filter(x => x.tipo === b.tipo)
  return uguali.length > 1 ? `${blocchi.slice(0, i + 1).filter(x => x.tipo === b.tipo).length}° ${b.tipo}` : b.tipo
})
/** «l'AMRAP», «il 1° AMRAP», «il For Time». */
const articolo = (nome) => (/^[aeiou]/i.test(nome) ? `l'${nome}` : `il ${nome}`)
/** «Nell'EMOM», «Nel For Time». */
const nel = (nome) => (/^[aeiou]/i.test(nome) ? `nell'${nome}` : `nel ${nome}`)
const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1)

/** Il blocco (in base 1) da cui parte una persona fra `quanti`: senza = 1, oltre fa il giro. */
const bloccoDi = (p, quanti) => ((((parseInt(p?.blocco, 10) || 1) - 1) % quanti) + quanti) % quanti + 1

/** Il secondo passo: nome, colore, il blocco e l'esercizio da cui parte una persona. */
function SchedaPersona({ persona, persone, esercizi, tipoEsercizi, blocchi, piuBlocchi, onCambia, onTogli, onIndietro, onChiudi }) {
  const conBlocchi = blocchi.length >= 2
  // «Nell'EMOM parte da»: l'esercizio di partenza vale solo in quel blocco.
  const titoloPartenza = tipoEsercizi ? `${maiuscola(nel(tipoEsercizi))} parte da` : 'Parte da'
  const mioBlocco = conBlocchi ? bloccoDi(persona, blocchi.length) : 1
  // Sullo stesso esercizio contano solo quelli dello stesso blocco: gli altri sono altrove.
  const vicini = persone.filter(p => p.id !== persona.id && (!conBlocchi || bloccoDi(p, blocchi.length) === mioBlocco))
  // Cambiando blocco, se l'esercizio di partenza è già preso là, si passa al
  // primo libero: è la scelta più comune (uno per stazione), come per una persona nuova.
  const cambiaBlocco = (blocco, la) => {
    if (!esercizi.length || !la.some(p => p.partenza === persona.partenza)) return { blocco }
    const libero = esercizi.findIndex((_, i) => !la.some(p => p.partenza === i + 1))
    return libero >= 0 ? { blocco, partenza: libero + 1 } : { blocco }
  }
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <button onClick={onIndietro}
          className="h-11 -ml-2 pl-1 pr-3 rounded-full flex items-center gap-0.5 text-[15px] font-semibold text-gray-300 hover:text-white">
          <ChevronLeft size={22} aria-hidden="true" /> Indietro
        </button>
        <button aria-label="Chiudi" onClick={onChiudi}
          className="shrink-0 w-11 h-11 -mr-1 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white">
          <X size={20} />
        </button>
      </div>

      {/* Nome e colore: la persona come la vedrà la TV. */}
      <div className="mt-3 flex items-center gap-3.5 rounded-2xl bg-[#111] border p-3 transition-colors duration-300"
        style={{ borderColor: persona.colore }}>
        <span aria-hidden="true"
          className="shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-black font-black text-lg transition-colors duration-300"
          style={{ background: persona.colore }}>
          {(persona.nome || '·').slice(0, 1).toUpperCase()}
        </span>
        <input
          aria-label="Nome"
          value={persona.nome}
          maxLength={10}
          placeholder="Nome"
          onChange={e => onCambia({ nome: e.target.value })}
          className="flex-1 min-w-0 bg-transparent text-white text-lg font-black tracking-tight outline-none placeholder:text-muted" />
        <Pencil size={16} aria-hidden="true" className="shrink-0 mr-1 text-muted" />
      </div>

      <div className="mt-3 grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Colore">
        {COLORI_PERSONE.map(c => {
          const mio = c === persona.colore
          const preso = !mio && persone.some(p => p.colore === c)
          return (
            <button key={c} role="radio" aria-checked={mio} aria-label={preso ? 'Colore già usato' : 'Colore'}
              disabled={preso}
              onClick={() => { if (!mio) { vibraScelta(); onCambia({ colore: c }) } }}
              className={`w-full aspect-square max-w-[40px] mx-auto rounded-full flex items-center justify-center transition-transform duration-200 disabled:opacity-20 ${
                mio ? 'ring-2 ring-white ring-offset-[3px] ring-offset-[#1e1e1e]' : ''}`}
              style={{ background: c }}>
              {mio && <Check size={18} strokeWidth={3} className="text-black" aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {/* Il blocco da cui parte (16/12/2026): a ogni turno ognuno passa al suo prossimo. */}
      {conBlocchi && (
        <>
          <p className="mt-6 mb-2 px-1 text-sm font-bold text-white">Con quale blocco inizia</p>
          <ul role="radiogroup" aria-label="Con quale blocco inizia"
            className="rounded-2xl bg-[#111] border border-[#2a2a2a] overflow-hidden divide-y divide-[#2a2a2a]">
            {blocchi.map((b, i) => {
              const scelto = mioBlocco === i + 1
              const altri = persone.filter(p => p.id !== persona.id && bloccoDi(p, blocchi.length) === i + 1)
              return (
                <li key={b.numero}>
                  <button role="radio" aria-checked={scelto}
                    onClick={() => { if (!scelto) { vibraScelta(); onCambia(cambiaBlocco(i + 1, altri)) } }}
                    className="w-full min-h-[56px] flex items-center gap-3.5 pl-4 pr-3.5 py-2.5 text-left active:bg-white/[.04] transition-colors duration-300"
                    style={scelto ? { background: `${persona.colore}1a` } : undefined}>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-[15px] text-white truncate">{nomiBlocchi(blocchi)[i]}</span>
                      <span className="block text-[13px] text-muted truncate">{[b.durata, `n° ${b.numero} sulla TV`].filter(Boolean).join(' · ')}</span>
                    </span>
                    <Compagni persone={altri} />
                    <Spunta scelto={scelto} colore={persona.colore} />
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-2.5 px-1 text-xs text-muted text-pretty">
            {blocchi.length === 2
              ? `Finito il turno ci si scambia: chi inizia con ${articolo(nomiBlocchi(blocchi)[0])} fa poi ${articolo(nomiBlocchi(blocchi)[1])}, e al contrario.`
              : 'Finito il turno, ognuno passa al blocco dopo.'}
          </p>
        </>
      )}

      {/* Da dove parte: un esercizio solo, scelto per nome. */}
      {esercizi.length > 0 && (<>
      <p className="mt-6 mb-2 px-1 text-sm font-bold text-white">{titoloPartenza}</p>
      <ul role="radiogroup" aria-label={titoloPartenza}
        className="rounded-2xl bg-[#111] border border-[#2a2a2a] overflow-hidden divide-y divide-[#2a2a2a]">
        {esercizi.map((nome, i) => {
          const scelto = persona.partenza === i + 1
          const altri = vicini.filter(p => p.partenza === i + 1)
          return (
            <li key={i}>
              <button role="radio" aria-checked={scelto}
                onClick={() => { if (!scelto) { vibraScelta(); onCambia({ partenza: i + 1 }) } }}
                className="w-full min-h-[56px] flex items-center gap-3.5 pl-4 pr-3.5 py-2.5 text-left active:bg-white/[.04] transition-colors duration-300"
                style={scelto ? { background: `${persona.colore}1a` } : undefined}>
                <span aria-hidden="true"
                  className="shrink-0 w-7 h-7 rounded-full bg-[#2a2a2a] flex items-center justify-center text-xs font-bold text-gray-300 tabular-nums">
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0 font-bold text-[15px] text-white truncate">{nome || 'Esercizio'}</span>
                {/* Chi altro parte da qui: si vede subito se due finiscono insieme. */}
                <Compagni persone={altri} />
                <Spunta scelto={scelto} colore={persona.colore} />
              </button>
            </li>
          )
        })}
      </ul>
      {piuBlocchi && (
        <p className="mt-2.5 px-1 text-xs text-muted text-pretty">
          Vale per ogni EMOM e ON/OFF del workout: conta la posizione dell'esercizio.
        </p>
      )}
      </>)}

      {/* «Fatto» conferma e torna all'elenco (le modifiche sono già sulla TV):
          senza, per chiudere una persona appena creata bisognava cercare «Indietro». */}
      <div className="mt-5 flex gap-2.5">
        <button onClick={onTogli} aria-label={`Togli ${persona.nome || 'questa persona'}`}
          className="shrink-0 h-12 px-4 rounded-xl bg-[#2a2a2a] text-red-400 font-semibold flex items-center justify-center gap-2 hover:bg-[#333]">
          <Trash2 size={17} aria-hidden="true" /> Togli
        </button>
        <button onClick={onIndietro}
          className="flex-1 h-12 rounded-xl bg-brand text-black font-bold hover:brightness-110">
          Fatto
        </button>
      </div>
    </>
  )
}

/** Chi altro ha fatto la stessa scelta: i pallini con l'iniziale. */
function Compagni({ persone }) {
  if (!persone.length) return null
  return (
    <span className="shrink-0 flex items-center -space-x-1.5" aria-label={`Ci parte anche ${persone.map(a => a.nome).join(', ')}`}>
      {persone.map(a => (
        <span key={a.id} className="w-6 h-6 rounded-full ring-2 ring-[#111] flex items-center justify-center text-[11px] font-black text-black"
          style={{ background: a.colore }}>
          {(a.nome || '·').slice(0, 1).toUpperCase()}
        </span>
      ))}
    </span>
  )
}

/** Il cerchio della scelta: pieno del colore della persona quando è la sua. */
function Spunta({ scelto, colore }) {
  return (
    <span aria-hidden="true"
      className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors duration-200 ${scelto ? '' : 'border-2 border-[#444]'}`}
      style={scelto ? { background: colore } : undefined}>
      {scelto && <Check size={14} strokeWidth={3} className="text-black" />}
    </span>
  )
}
