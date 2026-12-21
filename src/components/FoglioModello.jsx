import { useState } from 'react'
import { createPortal } from 'react-dom'
import { BookmarkPlus, X } from 'lucide-react'
import { BOLLA_MODALE, BOTTONE_QUIETO, CARTA_MODALE, LABEL, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA } from '../lib/stiliCard'
import { CtaPrimaria } from './CreaWorkoutUI'
import { chiudiTastieraSuInvio } from '../useTastiera'
import { contenutoDaBlocco, nomeProposto, nomeValido, salvaSezione, MAX_NOME } from '../lib/modelliBlocco'
import { contenutoDaWorkout, nomePropostoTipo, MAX_PEZZI } from '../lib/allenamentiTipo'
import { salvaModello, MESSAGGIO_SENZA_RETE } from '../lib/modelliBloccoDb'
import { mostraErrore, mostraSuccesso } from '../lib/alert'
import { vibraErrore, vibraSuccesso } from '../lib/aptica'
import { useAuth } from '../App'
import { traccia } from '../lib/avvioStatistiche'
// Il tutorial del coach (capitolo2.js): il «Salva» dei due fogli e il segnale del passo.
import { segnalaTutorial } from '../lib/tutorialEventi'

/**
 * «Salva blocco / fase / gruppo» (era «Salva come modello» fino al 18/12/2026): il coach dà un nome a un blocco Hyrox, a una fase
 * Corsa o a un gruppo Gym e lo mette in `modelli_blocco`, per reinserirlo in
 * un altro workout. Lo aprono i blocchi del builder (CreateWorkout e CreaGym).
 *
 * Il blocco nel workout non cambia: si salva una copia senza `id`
 * (`contenutoDaBlocco`). Se non riesce il foglio resta aperto, col nome
 * scritto, per riprovare.
 *
 * ⚠️ z-[110]: sopra il builder (z-[60]), sotto gli alert (z-[150]).
 * ⚠️ Il tasto indietro di Android la chiude perché ha la X «Chiudi» e il
 * bottone «Annulla» (src/lib/indietroAndroid.js).
 */
export function FoglioSalvaModello({ categoria, blocco, onChiudi }) {
  const { user } = useAuth() || {}
  const [nome, setNome] = useState(() => nomeProposto(categoria, blocco))
  const [salvando, setSalvando] = useState(false)

  const salva = async () => {
    if (!nomeValido(nome) || salvando) return
    setSalvando(true)
    try {
      if (!user?.id) throw new Error('Nessun utente')
      await salvaModello({ coach: user.id, categoria, nome, contenuto: contenutoDaBlocco(categoria, blocco) })
      traccia('modello_salvato', { categoria })
      segnalaTutorial('modello-salvato', { modello: 'sezione' })
      vibraSuccesso()
      mostraSuccesso('Lo trovi in «Aggiungi» e in Modelli.', categoria === 'Running' ? 'Fase salvata' : categoria === 'Gym' ? 'Gruppo salvato' : 'Blocco salvato')
      onChiudi()
    } catch {
      vibraErrore()
      mostraErrore(MESSAGGIO_SENZA_RETE)
      setSalvando(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in" onClick={onChiudi}>
      {/* Il tutorial evidenzia il foglio intero (`data-guida`): nome E «Salva»;
          sul solo bottone il fumetto copriva il nome da scrivere (19/12/2026). */}
      <div role="dialog" aria-modal="true" aria-label={salvaSezione(categoria)} data-guida="salva-modello"
        className={`${CARTA_MODALE} relative`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className="tocco-ampio absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>
        <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><BookmarkPlus size={26} aria-hidden="true" /></div>
        <h2 className={TITOLO_MODALE}>{salvaSezione(categoria)}</h2>
        <p className={TESTO_MODALE}>{categoria === 'Running' ? 'La ritrovi' : 'Lo ritrovi'} in Modelli, e quando aggiungi {categoria === 'Running' ? 'una fase' : categoria === 'Gym' ? 'un gruppo' : 'un blocco'} a un altro workout.</p>

        <label className="flex flex-col gap-1.5 text-left">
          <span className={LABEL}>Nome</span>
          <input
            aria-label="Nome"
            enterKeyHint="done"
            onKeyDown={chiudiTastieraSuInvio}
            maxLength={MAX_NOME}
            value={nome}
            onChange={e => setNome(e.target.value)}
            className="w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] font-bold text-white
                       placeholder-[#5b6070] focus:outline-none focus:border-brand"
          />
        </label>

        {/* «Salva» e basta (18/12/2026): il titolo del foglio dice già cosa. */}
        <div className="flex gap-3 mt-2">
          <button type="button" onClick={onChiudi} className={BOTTONE_QUIETO}>Annulla</button>
          <CtaPrimaria onClick={salva} disabled={!nomeValido(nome)} attesa={salvando}>Salva</CtaPrimaria>
        </div>
      </div>
    </div>,
    document.body
  )
}

/**
 * «Salva allenamento» (era «Salva come allenamento tipo» fino al 18/12/2026): come `FoglioSalvaModello`, ma per tutto il
 * workout (tutti i blocchi, le fasi o i gruppi della categoria). Il workout
 * non cambia: si salva una copia senza `id` (`contenutoDaWorkout`).
 */
export function FoglioSalvaAllenamentoTipo({ categoria, pezzi, onChiudi }) {
  const { user } = useAuth() || {}
  const [nome, setNome] = useState(() => nomePropostoTipo(categoria, pezzi))
  const [salvando, setSalvando] = useState(false)

  const salva = async () => {
    if (!nomeValido(nome) || salvando) return
    // Oltre il limite la riga non si rileggerebbe (`modelloValido`): sparirebbe.
    if (pezzi.length > MAX_PEZZI) {
      mostraErrore(`Un allenamento arriva al massimo a ${MAX_PEZZI} ${categoria === 'Gym' ? 'gruppi' : categoria === 'Running' ? 'fasi' : 'blocchi'}.`)
      return
    }
    setSalvando(true)
    try {
      if (!user?.id) throw new Error('Nessun utente')
      await salvaModello({ coach: user.id, categoria, nome, contenuto: contenutoDaWorkout(categoria, pezzi) })
      traccia('modello_salvato', { categoria })
      segnalaTutorial('modello-salvato', { modello: 'allenamento' })
      vibraSuccesso()
      mostraSuccesso('Lo trovi in «Aggiungi» e in Modelli.', 'Allenamento salvato')
      onChiudi()
    } catch {
      vibraErrore()
      mostraErrore(MESSAGGIO_SENZA_RETE)
      setSalvando(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in" onClick={onChiudi}>
      <div role="dialog" aria-modal="true" aria-label="Salva allenamento" data-guida="salva-modello"
        className={`${CARTA_MODALE} relative`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className="tocco-ampio absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>
        <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><BookmarkPlus size={26} aria-hidden="true" /></div>
        <h2 className={TITOLO_MODALE}>Salva allenamento</h2>
        <p className={TESTO_MODALE}>Lo ritrovi in Modelli, e quando cominci un altro workout.</p>

        <label className="flex flex-col gap-1.5 text-left">
          <span className={LABEL}>Nome</span>
          <input
            aria-label="Nome dell'allenamento"
            enterKeyHint="done"
            onKeyDown={chiudiTastieraSuInvio}
            maxLength={MAX_NOME}
            value={nome}
            onChange={e => setNome(e.target.value)}
            className="w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] font-bold text-white
                       placeholder-[#5b6070] focus:outline-none focus:border-brand"
          />
        </label>

        {/* «Salva» e basta (18/12/2026): «Salva allenamento tipo» in mezza riga
            usciva dal bottone sul telefono, e il titolo del foglio lo dice già. */}
        <div className="flex gap-3 mt-2">
          <button type="button" onClick={onChiudi} className={BOTTONE_QUIETO}>Annulla</button>
          <CtaPrimaria onClick={salva} disabled={!nomeValido(nome)} attesa={salvando}>Salva</CtaPrimaria>
        </div>
      </div>
    </div>,
    document.body
  )
}

/**
 * «Rinomina il modello»: solo il nome. Il salvataggio lo fa chi lo apre
 * (`onSalva(nome)`, che torna true se è riuscito): qui si resta aperti finché
 * non riesce.
 */
export function FoglioRinomina({ modello, onChiudi, onSalva }) {
  const [nome, setNome] = useState(modello.nome)
  const [salvando, setSalvando] = useState(false)
  const salva = async () => {
    if (!nomeValido(nome) || salvando) return
    setSalvando(true)
    const ok = await onSalva(nome.trim())
    if (ok) onChiudi()
    else setSalvando(false)
  }
  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in" onClick={onChiudi}>
      <div role="dialog" aria-modal="true" aria-label="Rinomina"
        className={`${CARTA_MODALE} relative`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className="tocco-ampio absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>
        <h2 className={TITOLO_MODALE}>Rinomina</h2>
        <label className="flex flex-col gap-1.5 text-left">
          <span className={LABEL}>Nome</span>
          <input
            aria-label="Nome del modello"
            enterKeyHint="done"
            onKeyDown={chiudiTastieraSuInvio}
            maxLength={MAX_NOME}
            value={nome}
            onChange={e => setNome(e.target.value)}
            className="w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] font-bold text-white
                       placeholder-[#5b6070] focus:outline-none focus:border-brand"
          />
        </label>
        <div className="flex gap-3 mt-2">
          <button type="button" onClick={onChiudi} className={BOTTONE_QUIETO}>Annulla</button>
          <CtaPrimaria onClick={salva} disabled={!nomeValido(nome)} attesa={salvando}>Salva</CtaPrimaria>
        </div>
      </div>
    </div>,
    document.body
  )
}
