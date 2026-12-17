// Scheletri.jsx — la lista «Scheletri» (16/12/2026, spec 2026-12-16-scheletri §2.2):
// le settimane tipo del coach. Una riga per scheletro (nome, giorni e sedute,
// discipline, la settimana a pallini); il tocco apre la settimana in modifica
// (`/scheletri/:id`), il menu ⋯ ha Riproponi, Modifica, Duplica, Rinomina ed
// Elimina. «Nuovo» e lo stato vuoto portano alla guida (`/scheletri/nuovo`).
// Rinomina ed Elimina sono ottimistici con rollback, come in Modelli.
// Solo staff: un atleta torna alla Home. Interruttore `scheletri`: la rotta
// sta dentro `SoloSeAccesa` (App.jsx). Tabella assente: si torna alla Libreria.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarRange, ChevronLeft, MoreHorizontal, Plus } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { RigaScheletro, MenuScheletro, FoglioRinominaScheletro } from '../components/scheletri/ScheletriUI'
import { CustomConfirm } from '../components/CustomModals'
import { DEPOSITO_SCHELETRO, improntaScheletro, vociDaGiorni } from '../lib/scheletri'
import { elencoScheletri, rinominaScheletro, eliminaScheletro, duplicaScheletro } from '../lib/scheletriDb'
import { mostraErrore } from '../lib/alert'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { VETRO } from '../lib/stiliCard'
import { useIndietro } from '../useIndietro'

const perNome = (a, b) => String(a.nome).localeCompare(String(b.nome), 'it', { sensitivity: 'base' })

export default function Scheletri() {
  const { role, user } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro('/libreria')
  // `caricata`: la prima lettura è finita; `disponibile: false` = tabella assente.
  const [lista, setLista] = useState({ caricata: false, disponibile: true, scheletri: [], errore: false })
  const [menu, setMenu] = useState(null)
  const [rinomina, setRinomina] = useState(null)
  const [conferma, setConferma] = useState(null)

  useEffect(() => {
    if (role === 'athlete') return undefined
    let vivo = true
    elencoScheletri()
      .then(({ disponibile, scheletri }) => { if (vivo) setLista({ caricata: true, disponibile, scheletri, errore: false }) })
      .catch(e => { console.warn('Scheletri non caricati:', e); if (vivo) setLista({ caricata: true, disponibile: true, scheletri: [], errore: true }) })
    return () => { vivo = false }
  }, [role])

  if (role === 'athlete') return <Navigate to="/" replace />
  if (lista.caricata && !lista.disponibile) return <Navigate to="/libreria" replace />

  const { scheletri } = lista
  const conScheletri = (fn) => setLista(l => ({ ...l, scheletri: fn(l.scheletri) }))
  const nuovo = () => { vibraScelta(); navigate('/scheletri/nuovo') }
  const apri = (s) => navigate(`/scheletri/${encodeURIComponent(s.id)}`)

  const salvaNome = async (s, nome) => {
    conScheletri(ss => ss.map(x => (x.id === s.id ? { ...x, nome } : x)).sort(perNome))
    try {
      // Solo il nome: i `giorni` di questa lista possono essere vecchi (rinominaScheletro).
      await rinominaScheletro(s.id, nome)
      // Una settimana lasciata in modifica prende il nome nuovo: salvandola
      // dopo, non rimetterebbe quello vecchio.
      // Anche la sua impronta di partenza: il nome è già salvato, non è una modifica.
      const bozza = DEPOSITO_SCHELETRO.leggi(s.id)
      if (bozza?.id === s.id) DEPOSITO_SCHELETRO.salva(s.id, { ...bozza, nome, originale: improntaScheletro(nome, vociDaGiorni(s.giorni)) })
      vibraSuccesso()
      return true
    } catch (e) {
      console.warn('Scheletro non rinominato:', e)
      conScheletri(ss => ss.map(x => (x.id === s.id ? s : x)).sort(perNome))
      mostraErrore(e?.code === 'PGRST116' ? 'Questo scheletro non c\'è più.'
        : 'Non sono riuscito a rinominarlo. Controlla la connessione e riprova.')
      return false
    }
  }

  const elimina = async (s) => {
    // Il rollback rimette SOLO questa riga, al suo posto.
    const posto = Math.max(scheletri.findIndex(x => x.id === s.id), 0)
    conScheletri(ss => ss.filter(x => x.id !== s.id))
    try {
      await eliminaScheletro(s.id)
      // La settimana in modifica di uno scheletro che non c'è più non serve.
      // La bozza di una riproposta invece resta: è una copia, si assegna lo stesso.
      DEPOSITO_SCHELETRO.cancella(s.id)
    } catch (e) {
      console.warn('Scheletro non eliminato:', e)
      conScheletri(ss => (ss.some(x => x.id === s.id) ? ss : [...ss.slice(0, posto), s, ...ss.slice(posto)]))
      mostraErrore('Non sono riuscito a eliminarlo. Controlla la connessione e riprova.')
    }
  }

  const duplica = async (s) => {
    try {
      const copia = await duplicaScheletro(s, user?.id)
      conScheletri(ss => [...ss, copia].sort(perNome))
      vibraSuccesso()
    } catch (e) {
      console.warn('Scheletro non duplicato:', e)
      mostraErrore('Non sono riuscito a duplicarlo. Controlla la connessione e riprova.')
    }
  }

  const dopoMenu = (scelta) => {
    const s = menu
    setMenu(null)
    if (!s || !scelta) return
    if (scelta === 'riproponi') navigate(`/scheletri/${encodeURIComponent(s.id)}/riproponi`)
    if (scelta === 'modifica') apri(s)
    if (scelta === 'duplica') duplica(s)
    if (scelta === 'rinomina') setRinomina(s)
    if (scelta === 'elimina') {
      // CustomConfirm può chiamare la conferma due volte di fila (doppio tocco):
      // la cancellazione parte una volta sola.
      let deciso = false
      setConferma({
        title: 'Eliminare lo scheletro?',
        message: 'Lo scheletro sparisce. I workout che hai già assegnato con lui non cambiano.',
        confirmLabel: 'Elimina',
        onConfirm: () => { if (deciso) return; deciso = true; elimina(s) },
      })
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Torna indietro" onClick={indietro}
            className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
            <ChevronLeft size={19} />
          </button>
          <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">Scheletri</h1>
          <button type="button" onClick={nuovo} aria-label="Nuovo scheletro"
            className="shrink-0 min-h-[40px] inline-flex items-center gap-1 rounded-full bg-brand text-black px-4 text-[14px] font-extrabold hover:brightness-110 transition">
            <Plus size={17} aria-hidden="true" />Nuovo
          </button>
        </div>
      </div>

      {lista.caricata && (
        <div className="cascata max-w-2xl mx-auto flex flex-col gap-2.5 mt-2">
          {lista.errore ? (
            <p role="alert" className="text-sm text-red-500">Non riesco a caricare gli scheletri.</p>
          ) : scheletri.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#333] px-6 py-10 flex flex-col items-center gap-4 text-center">
              <span className="w-14 h-14 rounded-full bg-[#1e1e1e] flex items-center justify-center text-gray-500">
                <CalendarRange size={24} aria-hidden="true" />
              </span>
              <p className="text-[14px] text-gray-400 leading-relaxed max-w-xs">
                Una settimana tipo, scritta una volta: la riproponi a un atleta o a un gruppo per quante settimane vuoi.
              </p>
              <button type="button" onClick={nuovo}
                className="min-h-11 px-5 rounded-xl bg-brand text-black text-[14px] font-extrabold hover:brightness-110 transition inline-flex items-center gap-1.5">
                <Plus size={17} aria-hidden="true" />Crea il tuo primo scheletro
              </button>
            </div>
          ) : scheletri.map(s => (
            <RigaScheletro key={s.id} scheletro={s} onClick={() => apri(s)}
              menu={(
                <button type="button" aria-label={`Azioni per ${s.nome}`} onClick={() => { vibraScelta(); setMenu(s) }}
                  className="shrink-0 w-11 h-11 mr-1.5 rounded-full flex items-center justify-center text-muted hover:text-white">
                  <MoreHorizontal size={19} aria-hidden="true" />
                </button>
              )} />
          ))}
        </div>
      )}

      {menu && <MenuScheletro scheletro={menu} onChiudi={dopoMenu} />}
      {rinomina && (
        <FoglioRinominaScheletro scheletro={rinomina} onChiudi={() => setRinomina(null)} onSalva={(nome) => salvaNome(rinomina, nome)} />
      )}
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </div>
  )
}
