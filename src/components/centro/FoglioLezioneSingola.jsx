// FoglioLezioneSingola.jsx — una lezione fuori dall'orario fisso, in un giorno
// preciso (orario guidato, 12/12/2026; spec 2026-12-11-centro-orario-guidato).
// Il database crea insieme la classe «singola» e la sua unica lezione
// (`centro_lezione_singola`) e restituisce l'id della lezione.
//
// Campi suoi, con lo stile di FoglioClasse (nome, ora, posti, durata a passi
// di 15 minuti): il giorno non si sceglie, è quello da cui si è partiti e sta
// nel sottotitolo. Riusabile da chi lo apre da un altro punto: basta
// passargli centro e data.
//
// Il «+» del giorno (11/12/2026, spec 2026-12-11-centro-aggiungi-lezione): in
// fondo si sceglie «Solo questo giorno» (la lezione singola, predefinita) o
// «Ogni {martedì}», che salva una classe fissa con quel giorno, come «Nuova
// classe». `onCreata(id, tipo)`: l'id della lezione o della classe, e 'singola'
// o 'classe'.

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Minus, Plus } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { creaLezioneSingola, salvaClasse } from '../../lib/centroDb'
import { validaLezioneSingola, validaClasse, giornoClasse, nomeGiorno } from '../../lib/centroSettimana'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { mostraSuccesso } from '../../lib/alert'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'
const ETICHETTA = 'block text-[13px] font-bold text-gray-300 mb-1.5'

function Errore({ testo }) {
  return testo ? <p className="mt-1 text-[12.5px] font-semibold text-red-400">{testo}</p> : null
}

/**
 * I messaggi del database in italiano: `centro_lezione_singola` dice «non
 * autorizzato», l'insert della classe fissa viene fermato dalla RLS (42501).
 */
function testoErrore(e, tipo) {
  const m = String(e?.message || '')
  if (m.includes('lezione passata')) return "Quest'ora è già passata."
  if (m.includes('non autorizzato') || e?.code === '42501' || m.includes('row-level security')) return 'Non sei più staff di questo centro.'
  return `Non sono riuscito ad aggiungere ${tipo === 'classe' ? 'la classe' : 'la lezione'}. Controlla la connessione e riprova.`
}

export default function FoglioLezioneSingola({ centroId, data, laterale = false, onCreata, onChiudi }) {
  const [nome, setNome] = useState('')
  const [ora, setOra] = useState('18:00')
  const [durata, setDurata] = useState(60)
  const [posti, setPosti] = useState('12')
  const [provato, setProvato] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  // 'singola' = solo quel giorno; 'classe' = ogni settimana in quel giorno.
  const [tipo, setTipo] = useState('singola')

  const riga = { nome: nome.trim(), data, ora, durata_min: durata, posti: Number(posti) }
  const n = giornoClasse(data)
  const rigaFissa = { nome: riga.nome, giorni: [n], ora, durata_min: durata, posti: riga.posti }
  // Ogni settimana l'ora di oggi già passata va bene: vale dalle settimane dopo.
  const valida = () => (tipo === 'classe' ? validaClasse(rigaFissa) : validaLezioneSingola(riga))
  const errori = provato ? valida() : {}
  const giorno = format(parseISO(data), 'EEEE d MMMM', { locale: it })

  const crea = async () => {
    setProvato(true)
    if (Object.keys(valida()).length) return
    setOccupato(true); setErrore('')
    try {
      const id = tipo === 'classe'
        ? (await salvaClasse({ centro_id: centroId, ...rigaFissa })).id
        : await creaLezioneSingola({ centroId, ...riga })
      vibraSuccesso()
      // Una classe nuova può non mostrare niente in quel giorno (chiuso, o oltre
      // i 28 giorni del generatore): senza un avviso sembrerebbe non aver fatto
      // niente, e si rischierebbe di crearla due volte (revisione dell'11/12/2026).
      if (tipo === 'classe') {
        mostraSuccesso(`Classe aggiunta: ogni ${nomeGiorno(n)} alle ${ora}. Le lezioni nascono da sole nei prossimi 28 giorni, tranne nei giorni chiusi.`)
      }
      onCreata?.(id, tipo)
    } catch (e) {
      console.warn(tipo === 'classe' ? 'Classe fissa non creata:' : 'Lezione singola non creata:', e)
      setErrore(testoErrore(e, tipo))
    } finally {
      setOccupato(false)
    }
  }

  return (
    <CorniceFoglio titolo="Nuova lezione" sottotitolo={tipo === 'classe' ? `Ogni ${nomeGiorno(n)}, nell'orario fisso` : `Solo ${giorno}, fuori dall'orario fisso`} laterale={laterale} onChiudi={onChiudi}>
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="singola-nome" className={ETICHETTA}>Nome</label>
          <input id="singola-nome" value={nome} onChange={e => setNome(e.target.value)} maxLength={40}
            placeholder="Open gym, Workshop, Recupero…" className={CAMPO} />
          <Errore testo={errori.nome} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="singola-ora" className={ETICHETTA}>Ora</label>
            <input id="singola-ora" type="time" value={ora} onChange={e => setOra(e.target.value)} className={CAMPO} />
            <Errore testo={errori.ora} />
          </div>
          <div>
            <label htmlFor="singola-posti" className={ETICHETTA}>Posti</label>
            <input id="singola-posti" inputMode="numeric" value={posti}
              onChange={e => setPosti(e.target.value.replace(/\D/g, '').slice(0, 3))} className={CAMPO} />
            <Errore testo={errori.posti} />
          </div>
        </div>

        <div>
          <p className={ETICHETTA}>Durata</p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Meno minuti" disabled={durata <= 15}
              onClick={() => { vibraScelta(); setDurata(d => Math.max(15, d - 15)) }}
              className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
              <Minus size={18} aria-hidden="true" />
            </button>
            <span className="flex-1 text-center text-[20px] font-black text-white tabular-nums">{durata} min</span>
            <button type="button" aria-label="Più minuti" disabled={durata >= 240}
              onClick={() => { vibraScelta(); setDurata(d => Math.min(240, d + 15)) }}
              className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          <Errore testo={errori.durata_min} />
        </div>

        {/* Solo quel giorno o ogni settimana: lo stesso foglio per tutte e due. */}
        {/* Il toggle segmentato del §6 (lo stesso di «Sposta l'allenamento»):
            l'indicatore scorre sotto la scelta in 300 ms. */}
        <div role="group" aria-label="Quando" className="relative grid grid-cols-2 p-1.5 rounded-2xl bg-[#111] border border-[#333]">
          <span aria-hidden="true" data-testid="indicatore-quando"
            className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-[#2a2a2a] transition-transform duration-300 ease-out ${tipo === 'classe' ? 'translate-x-full' : ''}`} />
          {[['singola', 'Solo questo giorno'], ['classe', `Ogni ${nomeGiorno(n)}`]].map(([v, testo]) => (
            <button key={v} type="button" aria-pressed={tipo === v}
              onClick={() => { if (tipo !== v) { vibraScelta(); setTipo(v) } }}
              className={`relative z-10 h-10 px-2 text-[13px] font-bold truncate transition-colors duration-300 ${tipo === v ? 'text-white' : 'text-muted'}`}>
              {testo}
            </button>
          ))}
        </div>

        {/* Il giorno è fisso: se il foglio è rimasto aperto oltre la mezzanotte lo si dice. */}
        {tipo === 'singola' && <Errore testo={errori.data} />}
        {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}

        <button type="button" onClick={crea} disabled={occupato}
          className="h-12 rounded-xl bg-brand text-black font-black hover:brightness-110 disabled:opacity-60">
          {tipo === 'classe' ? 'Aggiungi la classe' : 'Aggiungi la lezione'}
        </button>
      </div>
    </CorniceFoglio>
  )
}
