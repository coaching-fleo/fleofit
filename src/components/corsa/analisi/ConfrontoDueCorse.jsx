// Due corse a confronto, con i grafici. Si apre in un foglio come «Vedi la corsa».
// I numeri e i giri vengono dalle righe del Report; i punti dei grafici si leggono
// all'apertura (`leggi`, `leggiDettagliCorsa`).
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { X } from 'lucide-react'
import { useBottomSheet } from '../../../useBottomSheet'
import { VETRO } from '../../../lib/stiliCard'
import { confrontoGiri, formattaPasso } from '../../../lib/corsaGarmin'
import { minutiInZona, recordPeriodo } from '../../../lib/analisiCorsa'
import { distacco, liscia, numeriCorsa, passoInPiano, passoPerBattito, zonePasso } from '../../../lib/confrontoCorse'
import { Capo, Colonne, Distacco, Due, PassoBattito, Righe, SottoTraccia, Traccia, Zone } from './GraficiConfronto'
import { Etichette, maiuscola, quandoCorse } from './etichette'
import GiroPerGiro from './GiriConfronto'
import { alKm } from '../../../lib/curve'
import { limitiBattito, testoKm, testoTempo } from './formato'

const ok = (v) => typeof v === 'number' && Number.isFinite(v)
const giorno = (g, f = 'd MMM') => format(new Date(`${g}T12:00:00`), f, { locale: it })
const virgola = (n, d = 1) => n.toFixed(d).replace('.', ',')
const segno = (n, testo) => (n === 0 ? 'uguale' : `${n > 0 ? '+' : '−'}${testo}`)
const secondi = (s) => { const n = Math.abs(Math.round(s)); return n === 1 ? '1 secondo' : n < 60 ? `${n} secondi` : testoTempo(n) }
const passo = (s) => (ok(s) ? formattaPasso(s) : '—')
const intero = (u = '') => (v) => (ok(v) ? `${Math.round(v)}${u}` : '—')

// `verso`: 1 se di più è meglio, -1 se di meno è meglio, 0 se non è né meglio né peggio.
const RIGHE = [
  ['Distanza', 'km', testoKm, (d) => segno(d, `${virgola(Math.abs(d))} km`), 0],
  ['Tempo', 'durata', testoTempo, (d) => segno(d, testoTempo(Math.abs(d))), 0],
  ['Passo medio', 'passo', passo, (d) => segno(d, `${Math.abs(d)} s`), -1],
  ['Battito medio', 'fc', intero(), (d) => segno(d, `${Math.abs(d)}`), 0],
  ['Battito massimo', 'fcMax', intero(), (d) => segno(d, `${Math.abs(d)}`), 0],
  ['Cadenza', 'cadenza', intero(), (d) => segno(d, `${Math.abs(d)}`), 0],
  ['Salita', 'salita', intero(' m'), (d) => segno(d, `${Math.abs(d)} m`), 0],
  ['Metri a battito', 'efficienza', (v) => (ok(v) ? virgola(v, 2) : '—'), (d) => segno(d, virgola(Math.abs(d), 2)), 1],
  ['Calo nel finale', 'deriva', (v) => (ok(v) ? `${virgola(v * 100)}%` : '—'), (d) => segno(d, `${virgola(Math.abs(d) * 100)} punti`), -1],
]
const TONDO = { km: 10, efficienza: 100, deriva: 1000 }
const scartoDi = (k, a, b) => { const t = TONDO[k] || 1; return ok(a) && ok(b) ? (Math.round(b * t) - Math.round(a * t)) / t : null }
// Sotto queste misure la differenza è rumore: niente verde né arancione.
const POCO = { passo: 3, efficienza: 0.02, deriva: 0.01 }
const colore = (d, verso, k) => (!d || !verso || Math.abs(d) < (POCO[k] || 0) ? 'text-gray-400' : d * verso > 0 ? 'text-green-400' : 'text-orange-400')

/** Che cosa è cambiato, in una frase: solo fatti, il perché lo sa il coach. */
function frase(a, b, q) {
  const dp = scartoDi('passo', a.passo, b.passo), df = scartoDi('fc', a.fc, b.fc)
  if (dp === null) return null
  const uno = Math.abs(dp) < POCO.passo ? `${maiuscola(q[1])} ha tenuto quasi lo stesso passo` : `${maiuscola(q[1])} ha corso ${secondi(dp)} al km più ${dp < 0 ? 'veloce' : 'piano'}`
  const due = df === null ? '' : df === 0 ? ', con lo stesso battito medio' : `, con ${Math.abs(df)} ${Math.abs(df) === 1 ? 'battito' : 'battiti'} al minuto in ${df < 0 ? 'meno' : 'più'}`
  const de = scartoDi('efficienza', a.efficienza, b.efficienza)
  return `${uno}${due}.${de && Math.abs(de) >= POCO.efficienza ? ` A ogni battito ha fatto ${de > 0 ? 'più' : 'meno'} strada.` : ''}`
}

const limitiPasso = (s) => {
  if (!ok(s)) return null
  const l = [1.29, 1.14, 1.06, 0.99].map(q => formattaPasso(s * q))
  return [`oltre ${l[0]}`, `${l[1]}–${l[0]}`, `${l[2]}–${l[1]}`, `${l[3]}–${l[2]}`, `sotto ${l[3]}`]
}

/** I giri nel passo chiesto fra quelli giudicati, come `nelPasso` di analisiCorsa.js; `null` senza programma. */
function passoChiesto(c) {
  const esiti = (confrontoGiri({ programma: c.programma, giri: c.giri }) || []).map(r => r.esito).filter(Boolean)
  return esiti.length === 0 ? null : { dentro: esiti.filter(e => e === 'dentro').length, totale: esiti.length }
}
const scriviChiesto = (p) => (p ? <span className={p.dentro === p.totale ? 'text-green-400' : 'text-orange-400'}>{p.dentro} su {p.totale}</span> : '—')

/** Le due corse dalla più vecchia; `inOrdine` è falso se non si sa quale viene prima. */
function ordina(a, b) {
  // Con lo stesso giorno decide l'ora, se c'è.
  const scarto = a.giorno === b.giorno ? Date.parse(a.inizio) - Date.parse(b.inizio) : a.giorno < b.giorno ? -1 : 1
  return { corse: scarto > 0 ? [b, a] : [a, b], inOrdine: scarto !== 0 && !Number.isNaN(scarto) }
}

function Pulsanti({ scelte, valore, onCambia, nome }) {
  return (
    <div role="group" aria-label={nome} className="flex shrink-0 rounded-full bg-[#111] border border-[#333] p-0.5">
      {scelte.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={valore === k} onClick={() => onCambia(k)}
          className={`min-h-9 px-3 rounded-full text-[12px] font-bold transition-colors ${valore === k ? 'bg-[#2f2f31] text-white' : 'text-gray-400'}`}>{t}</button>
      ))}
    </div>
  )
}

export default function ConfrontoDueCorse({ a, b, soglie, leggi, nomi = {}, onChiudi }) {
  const { corse, inOrdine } = useMemo(() => ordina(a, b), [a, b])
  const titolo = useRef(null)
  useEffect(() => { titolo.current?.focus({ preventScroll: true }) }, [])
  const [dettagli, setDettagli] = useState(null)
  const [km, setKm] = useState(null)
  const [modoPasso, setModoPasso] = useState('vero')
  const [modoZone, setModoZone] = useState('fc')
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  useEffect(() => { let vivo = true; Promise.all(corse.map(c => Promise.resolve(leggi(c)).catch(() => null))).then(d => vivo && setDettagli(d)); return () => { vivo = false } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const v = useMemo(() => {
    if (!dettagli) return null
    // I chilometri possono stare già nella riga: servono anche se i dettagli non arrivano.
    const parziali = corse.map((c, i) => dettagli[i]?.parziali || c.parziali || [])
    const s = dettagli.map(d => d?.serie)
    const con = (f) => (s.every(Boolean) ? s.map(x => ({ km: x.km, v: f(x) })) : null)
    return {
      numeri: corse.map((c, i) => numeriCorsa(c, { parziali: parziali[i] })),
      kmMax: s.every(Boolean) ? Math.max(...s.map(x => x.km.at(-1))) : null,
      passo: con(x => liscia(x.passo_s)), piano: con(x => liscia(passoInPiano(x))), fc: con(x => liscia(x.fc)), alt: con(x => x.alt),
      parziali,
      distacco: distacco(...parziali),
      battito: s.every(Boolean) ? s.map(passoPerBattito) : null,
      // Dalla sola media verrebbe «100% in una zona»: senza i chilometri le zone non si sanno.
      zoneFc: corse.map((c, i) => (parziali[i].some(p => ok(p.fc)) ? minutiInZona({ ...c, parziali: parziali[i] }, soglie) : null)),
      zonePasso: parziali.map(p => zonePasso(p, soglie?.passoSoglia_s)),
      migliori: corse.map((c, i) => recordPeriodo([{ ...c, parziali: parziali[i] }])),
    }
  }, [dettagli, corse, soglie])

  const stessoGiorno = corse[0].giorno === corse[1].giorno
  // «3 nov» di due anni diversi sarebbe la stessa scritta.
  const date = corse.map(c => giorno(c.giorno, corse[0].giorno.slice(0, 4) === corse[1].giorno.slice(0, 4) ? 'd MMM' : 'd MMM yyyy'))
  const nomiCorse = stessoGiorno ? ['Prima', 'Dopo'] : date
  const q = quandoCorse(nomiCorse)
  const dove = km === null ? null : `Al km ${virgola(km)}`
  const [n1, n2] = v?.numeri || []
  // Un medio contro un lento: più lento non vuol dire peggio. Senza battito non si sa.
  const senzaFc = v && !(ok(n1.fc) && ok(n2.fc))
  const diverse = v && (senzaFc || Math.abs(n1.fc - n2.fc) > 5)
  // Solo i chilometri con il passo da tutte e due le parti.
  const chilometri = !v ? [] : v.parziali[0].flatMap((x, i) => { const y = v.parziali[1][i]; return ok(x.passo_s) && ok(y?.passo_s) ? [{ km: i + 1, testo: [passo(x.passo_s), passo(y.passo_s)], d: Math.round(y.passo_s) - Math.round(x.passo_s) }] : [] })
  const stessi = v?.battito?.[0].flatMap(p => { const q = v.battito[1].find(x => x.fc === p.fc); return q ? [[p.fc, p.passo, q.passo]] : [] }) || []
  const centro = stessi[Math.floor(stessi.length / 2)]
  const zone = !v ? null : modoZone === 'passo' && v.zonePasso.every(Boolean) ? v.zonePasso : v.zoneFc.every(Boolean) ? v.zoneFc : v.zonePasso.every(Boolean) ? v.zonePasso : null
  const tratti = v ? v.migliori[0].map((r, i) => [r, v.migliori[1][i]]).filter(([x, y]) => x.tempo_s && y.tempo_s) : []
  const conGiri = corse.some(c => c.giri?.length > 0) ? corse : null
  const chiesto = corse.map(passoChiesto)
  const mancano = v ? [0, 1].filter(i => !v.passo && !dettagli[i]?.serie) : []
  const cad = v?.parziali.map(p => ({ km: p.map(x => x.km - 0.5), v: p.map(x => x.cadenza) }))
  const misure = !v?.kmMax ? [] : [
    { id: 'passo', nome: 'Passo', u: '/km', serie: modoPasso === 'vero' ? v.passo : v.piano, medie: [n1.passo, n2.passo], scrivi: passo, rovescio: true, ampiezza: 40, riposo: modoPasso === 'piano' ? 'Il grafico stima il passo come se fosse tutto in piano. I numeri sono il passo reale.' : 'Media di tutta la corsa. Scorri sul grafico per i dettagli.' },
    { id: 'fc', nome: 'Battito', u: 'bpm', serie: v.fc, medie: [n1.fc, n2.fc], scrivi: intero(), ampiezza: 30 },
    { id: 'cad', nome: 'Cadenza', u: 'passi/min', serie: cad, medie: [n1.cadenza, n2.cadenza], scrivi: intero(), ampiezza: 14 },
    { id: 'alt', nome: 'Altitudine', u: 'm', serie: v.alt, medie: [n1.salita, n2.salita], scrivi: intero(), ampiezza: 20, riposo: 'I numeri sono i metri di salita in tutta la corsa.' },
  ].filter(m => m.serie?.every(s => s.v.filter(ok).length > 1))

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div aria-hidden="true" onClick={chiudi} className={`absolute inset-0 bg-black/85 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label="Due corse a confronto"
        className={`relative w-full max-w-5xl mx-auto bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[92dvh] flex flex-col ${classeFoglio}`} style={stileFoglio}>
        <button type="button" aria-label="Trascina giù per chiudere" {...maniglia} className="w-full pt-3 pb-2.5 flex justify-center touch-none shrink-0">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20" />
        </button>
        <div className="flex items-center gap-3 pb-3 shrink-0">
          <div className="flex-1 min-w-0">
            <h2 ref={titolo} tabIndex={-1} className="outline-none text-[17px] font-extrabold text-white">Due corse a confronto</h2>
            <p className="flex flex-wrap gap-x-4 text-[13px] text-gray-400">
              {corse.map((c, i) => (
                <span key={c.id} className="flex items-center gap-1.5"><i aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: i ? '#0094C6' : '#a1a1aa' }} />{stessoGiorno ? `${nomiCorse[i]}, ${date[i]}` : date[i]}{nomi[c.athlete_workout_id] ? ` · ${nomi[c.athlete_workout_id]}` : ''}</span>
              ))}
            </p>
            {!inOrdine && <p className="text-[12px] text-gray-400">Sono dello stesso giorno: restano nell'ordine in cui le hai scelte.</p>}
          </div>
          <button type="button" aria-label="Chiudi" onClick={chiudi} className={`shrink-0 w-11 h-11 rounded-full ${VETRO} flex items-center justify-center text-gray-200`}><X size={18} aria-hidden="true" /></button>
        </div>

        <Etichette.Provider value={nomiCorse}>
        {/* Solo in verticale: con `overscroll-contain` anche in orizzontale iOS fa rimbalzare il foglio di lato. */}
        <div data-corpo-foglio className="overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y hide-scrollbar pb-2">
          {!v ? <p role="status" className="py-16 text-center text-[13px] text-gray-400">Carico le due corse…</p> : (
            <div className="flex flex-col gap-12 pt-1 pb-4">
              <section aria-label="In breve">
                <p className="text-[20px] font-black tracking-tight text-white leading-tight">{frase(n1, n2, q)}</p>
                <p className="text-[13px] text-gray-400 mt-1.5 mb-4">{senzaFc ? 'In una delle due manca il battito, quindi non sappiamo se lo sforzo era simile.' : diverse ? 'Il battito medio è diverso, quindi anche lo sforzo: più veloce non vuol dire per forza meglio.' : 'Il battito medio è simile: è un confronto alla pari.'}</p>
                <Righe nome="I numeri delle due corse" righe={[...RIGHE.filter(([, k]) => ok(n1[k]) || ok(n2[k])).map(([nome, k, scrivi, sc, verso]) => {
                  const d = scartoDi(k, n1[k], n2[k])
                  return [nome, scrivi(n1[k]), scrivi(n2[k]), d === null ? '—' : sc(d), colore(d, diverse ? 0 : verso, k)]
                }), ...(chiesto.some(Boolean) ? [['Nel passo chiesto', ...chiesto.map(scriviChiesto), '', '']] : [])]} />
                <p className="mt-2 text-[12px] text-gray-400"><b className="text-gray-300">Metri a battito:</b> quanta strada fa a ogni battito. Più sono, meglio è.<br /><b className="text-gray-300">Calo nel finale:</b> quanti ne perde nella seconda metà. Sotto il 5% ha retto bene.</p>
              </section>
              {mancano.length > 0 && (
                <p className="text-[14px] text-gray-300">{mancano.length === 2 ? 'Di queste due corse' : `Della corsa ${/^(8|11) /.test(nomiCorse[mancano[0]]) ? "dell'" : stessoGiorno ? '«' : 'del '}${nomiCorse[mancano[0]]}${stessoGiorno ? '»' : ''}`} non ho trovato i dati punto per punto: senza, i grafici di passo e battito non si possono disegnare.</p>
              )}
              {misure.map(m => (
                <section key={m.id} aria-label={m.nome}>
                  <Capo sotto={<SottoTraccia riposo={m.riposo ?? 'Media di tutta la corsa.'} dove={dove} torna={m.id === 'alt' ? 'Torna al totale' : 'Torna alla media'} onTorna={() => setKm(null)} />} azione={m.id === 'passo' ? <Pulsanti nome="Quale passo" valore={modoPasso} onCambia={setModoPasso} scelte={[['vero', 'Reale'], ['piano', 'In piano']]} /> : null}>{m.nome}</Capo>
                  <Due v={km === null ? m.medie.map(m.scrivi) : m.serie.map(s => m.scrivi(alKm(s, km)))} u={m.u} />
                  <div className="mt-3"><Traccia id={m.id} m={m} kmMax={v.kmMax} km={km} onKm={setKm} H={210} sfondo={m.id === 'alt' ? null : v.alt} /></div>
                </section>
              ))}
              {chilometri.length > 0 && (
                <section>
                  <Capo sotto={`Secondi di differenza. In su è più veloce ${q[1]}, in giù ${q[0]}.`}>Chilometro per chilometro</Capo>
                  <Colonne alta={180} righe={chilometri} />
                </section>
              )}
              {v.distacco && (
                <section>
                  <Capo sotto={`Se le due corse fossero partite insieme, dopo ${v.distacco.at(-1).km} km ${Math.round(v.distacco.at(-1).s) === 0 ? 'sarebbero alla pari' : `${q[1]} sarebbe ${v.distacco.at(-1).s < 0 ? 'davanti' : 'dietro'} di ${secondi(v.distacco.at(-1).s)}`}.`}>Distacco</Capo>
                  <Distacco punti={v.distacco} scrivi={testoTempo} />
                </section>
              )}
              {v.battito?.every(c => c.length > 1) && (
                <section>
                  <Capo sotto={centro ? `Il passo che ha tenuto a ${centro[0]} battiti al minuto. Nel grafico, più in alto è più veloce.` : 'Nelle due corse il battito non è mai stato lo stesso: guarda solo l\'andamento.'}>Passo allo stesso battito</Capo>
                  {centro && <Due v={[passo(centro[1]), passo(centro[2])]} u="/km" />}
                  <div className="mt-3"><PassoBattito curve={v.battito} scrivi={passo} /></div>
                </section>
              )}
              {zone && (
                <section>
                  <Capo sotto="Quanta parte della corsa ha passato in ogni zona." azione={v.zoneFc.every(Boolean) && v.zonePasso.every(Boolean) ? <Pulsanti nome="Quali zone" valore={modoZone} onCambia={setModoZone} scelte={[['fc', 'Battito'], ['passo', 'Passo']]} /> : null}>Tempo nelle zone</Capo>
                  <Zone minuti={zone} alta={44} limiti={zone === v.zoneFc ? limitiBattito(soglie) : limitiPasso(soglie?.passoSoglia_s)} />
                </section>
              )}
              {n1.meta && n2.meta && (
                <section>
                  <Capo sotto="Se rallenta mentre il battito sale, nel finale si è fatta sentire la fatica.">Prima e seconda metà</Capo>
                  <Righe soloDue righe={[0, 1].flatMap(k => [[`${k ? '2ª' : '1ª'} metà, passo`, passo(n1.meta[k].passo), passo(n2.meta[k].passo)], [`${k ? '2ª' : '1ª'} metà, battito`, intero()(n1.meta[k].fc), intero()(n2.meta[k].fc)]])} />
                </section>
              )}
              {tratti.length > 0 && (
                <section>
                  <Capo sotto="I tratti più veloci dentro ognuna delle due corse.">Tratti migliori</Capo>
                  <Righe righe={tratti.map(([x, y]) => { const d = Math.round(y.tempo_s - x.tempo_s); return [x.nome, testoTempo(x.tempo_s), testoTempo(y.tempo_s), segno(d, Math.abs(d) < 60 ? `${Math.abs(d)} s` : testoTempo(Math.abs(d))), colore(d, diverse ? 0 : -1, 'passo')] })} />
                </section>
              )}
              {conGiri && <section><Capo>Giro per giro</Capo><GiroPerGiro corse={conGiri} /></section>}
            </div>
          )}
        </div>
        </Etichette.Provider>
      </div>
    </div>, document.body)
}
