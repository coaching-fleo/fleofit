// L'iscrizione guidata, «una domanda alla volta» (10/12/2026, la «A» di «B+A»,
// approvata dal committente). Schermo intero, niente card: una domanda in alto,
// la risposta sotto, «Continua» in fondo (con la tastiera aperta sale con lei:
// la webview si accorcia, Keyboard.resize 'native'). Il ruolo si sceglie con un
// tocco sulla card, che porta avanti da sola. In fondo «Tutto pronto»: il
// riepilogo, ogni riga si tocca per correggerla.
//
// Sola presentazione e navigazione fra i passi: lo stato e il salvataggio stanno
// in `Iscrizione.jsx` (qui arrivano come `p`), la logica pura dei passi in
// `src/lib/iscrizioneGuidata.js`.
//
// Corpi del testo come nel resto dell'app (Impostazioni, Home): titolo 24px/900,
// corpo 14px, titoli di card 15px/700, aiuto 13px, CTA 15px/700.

import { useRef, useState } from 'react'
import { ChevronRight, Pencil, Camera, User, Dumbbell, Building2 } from 'lucide-react'
import { vibraScelta, vibraErrore } from '../../lib/aptica'
import { NOME_APP } from '../../lib/marchio'
import { TIENI_TASTIERA } from '../../useTastiera'
import {
  NOME_CENTRO_MAX, passiDi, erroreDelPasso, prossimoDalRiepilogo, segmentiTotali, segmentoDi,
  spiegaAccordo, nomeRuolo, dataLeggibile,
} from '../../lib/iscrizioneGuidata'
import {
  SECONDARIO, ETICHETTA, TastoIndietro, Errore, CampoData, CampoMisura, CampoFoto, CasellaAccordo, CasellaTermini,
} from './pezzi'

// Le tre scelte della registrazione aperta. «Centro» c'è solo con l'interruttore
// `centro` acceso (`p.centroAcceso`, da Iscrizione.jsx).
const SCELTE = [
  { tipo: 'athlete', titolo: 'Atleta', riga: 'Ti alleni con i programmi di un coach o per conto tuo.', Icona: User },
  { tipo: 'coach', titolo: 'Coach', riga: 'Segui i tuoi atleti e crei i loro allenamenti.', Icona: Dumbbell },
  { tipo: 'centro', titolo: 'Centro', riga: 'Sei il titolare di un box, una palestra o uno studio.', Icona: Building2 },
]

// ── TUTTI I TESTI, in un posto solo ─────────────────────────────────────────
const TESTI = {
  ruolo: { sopra: 'Iniziamo', titolo: 'Chi sei?', sotto: 'Così ti mostriamo l\'app fatta per te.' },
  centro: {
    sopra: 'Il tuo centro', titolo: 'Come si chiama?', sotto: 'Il nome che vedranno i tuoi atleti.',
    esempio: 'es. CrossBox Torino',
    soloTitolare: 'Lavori o ti alleni in un centro? Non serve: entri con il suo invito.',
  },
  nome: {
    sopra: 'Il tuo profilo', titolo: 'Come ti chiami?',
    sottoAtleta: 'Nome e cognome, come compariranno nell\'app.',
    sottoCoach: 'Nome e cognome, come li vedranno i tuoi atleti.',
    sottoCentro: 'Il tuo nome, da titolare del centro.',
  },
  nascita: { sopra: 'Il tuo profilo', titolo: 'La tua data di nascita', sotto: 'Devi avere almeno 14 anni.' },
  misure: {
    sopra: 'Facoltativo', titolo: 'Peso e altezza', sotto: 'Puoi saltarli e aggiungerli dopo dal profilo.',
    salta: 'Salta',
  },
  foto: {
    sopra: 'Facoltativo', titolo: 'Una foto per il profilo',
    sottoAtleta: 'Facoltativa: la puoi mettere anche dopo.',
    sottoStaff: 'Così i tuoi atleti ti riconoscono a colpo d\'occhio.',
    scegli: 'Scegli una foto', salta: 'Salta per ora',
  },
  accordo: { sopra: 'Un\'ultima cosa', titolo: 'Termini e accordo sui dati', sotto: (tipo) => spiegaAccordo(tipo) },
  pronto: {
    sopra: 'Fatto', titolo: 'Tutto pronto', titoloCol: (nome) => `Tutto pronto, ${nome}`,
    sotto: 'Tocca una riga per correggerla.',
    righe: { ruolo: 'Profilo', centro: 'Centro', nome: 'Nome', nascita: 'Data di nascita', misure: 'Peso e altezza', accordo: 'Termini e accordo sui dati' },
    accettato: 'Accettato',
  },
  continua: 'Continua',
  fatto: 'Fatto',
  fine: `Entra in ${NOME_APP}`,
  salvataggio: 'Salvataggio...',
}

const CTA = 'w-full py-3.5 bg-brand text-black font-bold text-[15px] rounded-xl hover:brightness-110 active:scale-[.98] transition disabled:opacity-40 shadow-lg shadow-[#f1c517]/20 flex justify-center items-center gap-2'
const CAMPO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base font-semibold px-4 rounded-xl focus:outline-none focus:border-brand placeholder:text-gray-600 transition-colors'
const AIUTO = 'text-muted text-[13px] leading-snug'

/**
 * Avanti e indietro sui passi. `dir` serve solo all'animazione: avanti entra da
 * destra (`.passo-entra`), indietro da sinistra (`.ritorno-entra`).
 * `dalRiepilogo`: si è tornati a correggere una riga di «Tutto pronto», e
 * andare avanti riporta lì (o al primo passo che ha ancora qualcosa da sistemare).
 */
function useFlusso(p) {
  const passi = [...passiDi(p), 'pronto']
  const [indice, setIndice] = useState(0)
  const [dir, setDir] = useState('avanti')
  const [dalRiepilogo, setDalRiepilogo] = useState(false)
  const i = Math.min(indice, passi.length - 1)

  const vai = (n) => {
    p.setErrore(null)
    setDir(n < i ? 'indietro' : 'avanti')
    setIndice(Math.max(0, n))
  }

  /**
   * Controlla i passi indicati (di default quello corrente) e va avanti.
   * `tipo` e `valori`: ciò che è appena cambiato e in questo giro di render non
   * è ancora in `p` (il ruolo appena scelto, peso e altezza svuotati da «Salta»).
   */
  const avanti = (daControllare = [passi[i]], { tipo = p.tipo, valori = {} } = {}) => {
    for (const id of daControllare) {
      const e = erroreDelPasso(id, p)
      if (e) { p.setErrore(e); vibraErrore(); return false }
    }
    p.setErrore(null)
    setDir('avanti')
    if (dalRiepilogo) {
      const lista = passiDi({ scegli: p.scegli, tipo })
      const k = prossimoDalRiepilogo(lista, { ...p, ...valori })
      if (k === lista.length) setDalRiepilogo(false)
      setIndice(k)
    } else {
      setIndice(i + 1)
    }
    return true
  }

  const indietro = () => vai(i - 1)
  const correggi = (n) => { setDalRiepilogo(true); vai(n) }

  return { passi, indice: i, passo: passi[i], dir, avanti, indietro, correggi, dalRiepilogo, primo: i === 0 }
}

export default function IscrizioneGuidata({ p }) {
  const f = useFlusso(p)
  const rCognome = useRef(null)
  const rAltezza = useRef(null)
  const continua = () => f.avanti()
  const staff = p.scegli && p.tipo !== 'athlete'
  // I termini: coach e centro li accettano insieme all'accordo, gli atleti su «Tutto pronto».
  const terminiQui = f.passo === 'pronto' && !f.passi.includes('accordo')
  const T = TESTI[f.passo]
  const sotto = {
    nome: !p.scegli || p.tipo === 'athlete' ? TESTI.nome.sottoAtleta : p.tipo === 'coach' ? TESTI.nome.sottoCoach : TESTI.nome.sottoCentro,
    foto: staff ? TESTI.foto.sottoStaff : TESTI.foto.sottoAtleta,
    accordo: TESTI.accordo.sotto(p.tipo),
  }[f.passo] ?? T.sotto
  const titolo = f.passo === 'pronto' && p.name.trim() ? TESTI.pronto.titoloCol(p.name.trim()) : T.titolo

  const scegliRuolo = (tipo) => {
    if (tipo !== p.tipo) { vibraScelta(); p.setTipo(tipo) }
    // Un attimo per vedere la card accendersi, poi avanti.
    setTimeout(() => f.avanti([], { tipo }), 160)
  }

  const totale = segmentiTotali(p.scegli)
  const fin = segmentoDi(f.passo, p)

  return (
    <div className="min-h-[100dvh] bg-[#0B0B0B] flex flex-col px-4 pt-[calc(var(--margine-alto)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="w-full max-w-md mx-auto flex flex-col flex-1 min-h-0">
        <header className="flex items-center h-11">
          <TastoIndietro onClick={f.indietro} nascosto={f.primo} />
        </header>

        {/* I segmenti: sempre `totale`, pieni fin qui. */}
        <div className="mt-4 flex gap-1.5 px-1" role="progressbar" aria-label="Quanto manca"
          aria-valuemin={1} aria-valuemax={totale} aria-valuenow={Math.min(fin + 1, totale)}>
          {Array.from({ length: totale }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= fin ? 'bg-brand' : 'bg-[#2a2a2a]'}`} />
          ))}
        </div>

        <main key={f.passo} className={`${f.dir === 'indietro' ? 'ritorno-entra' : 'passo-entra'} flex-1 flex flex-col pt-7 px-1`}>
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-brand">{T.sopra}</p>
          <h1 className="text-2xl leading-tight font-black tracking-[-.02em] text-white mt-1.5">{titolo}</h1>
          <p className="text-muted text-sm leading-relaxed mt-1.5">{sotto}</p>

          <div className="mt-6">
            {f.passo === 'ruolo' && (
              <div role="radiogroup" aria-label="Come userai l'app" className="flex flex-col gap-2.5">
                {SCELTE.filter((s) => s.tipo !== 'centro' || p.centroAcceso).map(({ tipo, titolo: nome, riga, Icona }) => {
                  const attiva = p.tipo === tipo
                  return (
                    <button key={tipo} type="button" role="radio" aria-checked={attiva} onClick={() => scegliRuolo(tipo)}
                      className={`relative overflow-hidden flex items-center gap-3.5 text-left rounded-2xl border px-4 py-3.5 transition active:scale-[.98] group
                        ${attiva ? 'border-brand bg-brand/10' : 'border-[#2a2a2a] bg-[#1e1e1e] hover:border-[#444]'}`}>
                      <Icona size={64} aria-hidden="true"
                        className={`absolute -top-2 -right-3 -rotate-12 transition-opacity ${attiva ? 'text-brand opacity-20' : 'text-white opacity-[.06] group-hover:opacity-10'}`} />
                      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${attiva ? 'bg-brand text-black' : 'bg-[#2a2a2a] text-gray-300'}`}>
                        <Icona size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-white text-[15px] font-bold">{nome}</span>
                        <span className="block text-muted text-[13px] leading-snug mt-0.5">{riga}</span>
                      </span>
                      <ChevronRight size={18} className={attiva ? 'text-brand shrink-0' : 'text-gray-400 shrink-0'} />
                    </button>
                  )
                })}
              </div>
            )}

            {f.passo === 'centro' && (
              <div className="flex flex-col gap-2">
                <input aria-label="Nome del centro" autoFocus maxLength={NOME_CENTRO_MAX} placeholder={TESTI.centro.esempio}
                  value={p.nomeCentro} onChange={(e) => p.setNomeCentro(e.target.value)} enterKeyHint="next"
                  onKeyDown={(e) => { if (e.key === 'Enter') continua() }} className={CAMPO} />
                <div className="flex items-start justify-between gap-3 px-1">
                  <p className={AIUTO}>{TESTI.centro.soloTitolare}</p>
                  <p className="text-muted text-xs tabular-nums shrink-0 pt-px">{p.nomeCentro.length}/{NOME_CENTRO_MAX}</p>
                </div>
              </div>
            )}

            {f.passo === 'nome' && (
              <div className="flex flex-col gap-4">
                <label className="block">
                  <span className={ETICHETTA}>Nome</span>
                  <input aria-label="Nome" autoComplete="given-name" autoCapitalize="words" autoFocus={!p.name} enterKeyHint="next"
                    value={p.name} onChange={(e) => p.setName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') rCognome.current?.focus() }} className={CAMPO} />
                </label>
                <label className="block">
                  <span className={ETICHETTA}>Cognome</span>
                  <input ref={rCognome} aria-label="Cognome" autoComplete="family-name" autoCapitalize="words" autoFocus={!!p.name && !p.surname}
                    enterKeyHint="next" value={p.surname} onChange={(e) => p.setSurname(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') continua() }} className={CAMPO} />
                </label>
              </div>
            )}

            {f.passo === 'nascita' && <CampoData dob={p.dob} setDob={p.setDob} onInvio={continua} autoFocus={!p.dob} />}

            {f.passo === 'misure' && (
              <div className="grid grid-cols-2 gap-3">
                <CampoMisura id="ob-peso" etichetta="Peso" unita="kg" placeholder="70" valore={p.weight} onCambia={p.setWeight}
                  autoFocus={!p.weight} onInvio={() => rAltezza.current?.focus()} />
                <CampoMisura id="ob-altezza" etichetta="Altezza" unita="cm" placeholder="175" inputMode="numeric" valore={p.height}
                  onCambia={p.setHeight} inputRef={rAltezza} onInvio={continua} />
              </div>
            )}

            {f.passo === 'foto' && (
              <div className="pt-2">
                <CampoFoto photoPreview={p.photoPreview} setPhotoPreview={p.setPhotoPreview} onCambia={p.handlePhotoChange} misura={112} />
              </div>
            )}

            {f.passo === 'accordo' && (
              <div className="flex flex-col gap-2.5">
                <CasellaTermini termini={p.termini} setTermini={p.setTermini} />
                <CasellaAccordo accordo={p.accordo} setAccordo={p.setAccordo} />
              </div>
            )}

            {f.passo === 'pronto' && <Riepilogo p={p} passi={f.passi} vai={f.correggi} />}
          </div>

          <div className="mt-auto pt-6 flex flex-col gap-2">
            {terminiQui && <CasellaTermini termini={p.termini} setTermini={p.setTermini} />}
            <Errore>{p.errore}</Errore>
            {f.passo === 'pronto' ? (
              <button type="button" onClick={() => p.salva()} disabled={p.saving || !p.termini} className={CTA}>
                {p.saving ? TESTI.salvataggio : TESTI.fine}
              </button>
            ) : f.passo !== 'ruolo' && (
              <>
                {f.passo === 'foto' && !p.photoPreview ? (
                  <label className={`${CTA} cursor-pointer`}>
                    <Camera size={16} /> {TESTI.foto.scegli}
                    <input type="file" accept="image/*" className="hidden" onChange={p.handlePhotoChange} aria-label={TESTI.foto.scegli} />
                  </label>
                ) : (
                  <button type="button" {...TIENI_TASTIERA} onClick={continua} disabled={f.passo === 'accordo' && (!p.accordo || !p.termini)} className={CTA}>
                    {f.dalRiepilogo ? TESTI.fatto : TESTI.continua}
                  </button>
                )}
                {f.passo === 'misure' && (
                  <button type="button" className={`${SECONDARIO} text-sm`} {...TIENI_TASTIERA} onClick={() => { p.setWeight(''); p.setHeight(''); f.avanti([], { valori: { weight: '', height: '' } }) }}>
                    {TESTI.misure.salta}
                  </button>
                )}
                {f.passo === 'foto' && !p.photoPreview && (
                  <button type="button" className={`${SECONDARIO} text-sm`} onClick={() => f.avanti([])}>{TESTI.foto.salta}</button>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

function Riepilogo({ p, passi, vai }) {
  const R = TESTI.pronto.righe
  const righe = [
    p.scegli && { passo: 'ruolo', etichetta: R.ruolo, valore: nomeRuolo[p.tipo] },
    p.scegli && p.tipo === 'centro' && { passo: 'centro', etichetta: R.centro, valore: p.nomeCentro.trim() },
    { passo: 'nome', etichetta: R.nome, valore: `${p.name.trim()} ${p.surname.trim()}` },
    { passo: 'nascita', etichetta: R.nascita, valore: dataLeggibile(p.dob) },
    passi.includes('misure') && { passo: 'misure', etichetta: R.misure,
      valore: [p.weight && `${p.weight} kg`, p.height && `${p.height} cm`].filter(Boolean).join(' · ') || null },
    passi.includes('accordo') && { passo: 'accordo', etichetta: R.accordo, valore: p.accordo && p.termini ? TESTI.pronto.accettato : null },
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center">
        <CampoFoto photoPreview={p.photoPreview} setPhotoPreview={p.setPhotoPreview} onCambia={p.handlePhotoChange} misura={80} testo={false} />
      </div>
      <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl divide-y divide-[#2a2a2a] overflow-hidden">
        {righe.map((r) => (
          <button key={r.passo} type="button" onClick={() => vai(passi.indexOf(r.passo))}
            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#222] transition">
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-[.1em] text-muted">{r.etichetta}</span>
              <span className={`block text-[15px] font-semibold mt-0.5 truncate ${r.valore ? 'text-white' : 'text-muted'}`}>{r.valore || '—'}</span>
            </span>
            <Pencil size={15} className="text-gray-400 shrink-0" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}
