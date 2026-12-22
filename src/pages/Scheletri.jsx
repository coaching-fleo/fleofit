// Scheletri.jsx — la lista delle settimane (16/12/2026, spec 2026-12-16-scheletri §2.2).
// Dal 18/12/2026 (un nome solo, «Modelli»: docs/superpowers/plans/2026-12-18-nomi-modelli.md)
// la lista sta nella scheda «Settimane» di Modelli (`ListaSettimane`), e `/scheletri`
// rimanda lì.
// le settimane tipo del coach. Una riga per scheletro (nome, giorni e sedute,
// discipline, la settimana a pallini); il tocco apre la settimana in modifica
// (`/scheletri/:id`), il menu ⋯ ha Riproponi, Modifica, Duplica, Rinomina ed
// Elimina. «Nuovo» e lo stato vuoto portano alla guida (`/scheletri/nuovo`).
// Rinomina ed Elimina sono ottimistici con rollback, come in Modelli.
// Solo staff: un atleta torna alla Home. Interruttore `scheletri`: la rotta
// sta dentro `SoloSeAccesa` (App.jsx). Tabella assente: si torna alla Libreria.
import { useEffect, useState } from 'react'
import { CalendarRange, MoreHorizontal, Plus } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { RigaScheletro, MenuScheletro, FoglioRinominaScheletro } from '../components/scheletri/ScheletriUI'
import { SagomeCard } from '../components/ModelliUI'
import { DEPOSITO_SCHELETRO, ROTTA_SETTIMANE, CATEGORIE_SCHELETRO, disciplineDi, improntaScheletro, vociDaGiorni } from '../lib/scheletri'
import { nomeCombacia } from '../lib/cercaNome'
import { GRIGLIA_DESKTOP } from '../lib/misureCard'
import { elencoScheletri, rinominaScheletro, eliminaScheletro, duplicaScheletro } from '../lib/scheletriDb'
import { mostraErrore } from '../lib/alert'
import { mostraAvviso, rimettiInLista } from '../lib/avviso'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'

const perNome = (a, b) => String(a.nome).localeCompare(String(b.nome), 'it', { sensitivity: 'base' })

/** `/scheletri`: le settimane stanno in Modelli. */
export default function Scheletri() {
  return <Navigate to={ROTTA_SETTIMANE} replace />
}

/** La scheda «Settimane» di Modelli: la lista, il menu ⋯ e i suoi fogli. */
/**
 * La lista delle settimane, dentro Modelli. `cerca` e `filtro` (una categoria o
 * null) la riducono; `filtri(corsie, totale)` disegna ricerca e pillole sopra la lista,
 * con le categorie che le settimane contengono davvero.
 */
export function ListaSettimane({ cerca = '', filtro = null, filtri = null, desktop = false, suCorsie = null }) {
  // Desktop: la lista sta nella colonna di destra di Modelli, larga quanto lei.
  const largo = desktop ? '' : 'max-w-2xl'
  const { role, user } = useAuth() || {}
  const navigate = useNavigate()
  // `caricata`: la prima lettura è finita; `disponibile: false` = tabella assente.
  const [lista, setLista] = useState({ caricata: false, disponibile: true, scheletri: [], errore: false })
  const [menu, setMenu] = useState(null)
  const [rinomina, setRinomina] = useState(null)

  useEffect(() => {
    if (role === 'athlete') return undefined
    let vivo = true
    elencoScheletri()
      .then(({ disponibile, scheletri }) => { if (vivo) setLista({ caricata: true, disponibile, scheletri, errore: false }) })
      .catch(e => { console.warn('Scheletri non caricati:', e); if (vivo) setLista({ caricata: true, disponibile: true, scheletri: [], errore: true }) })
    return () => { vivo = false }
  }, [role])

  const tutti = lista.scheletri
  const corsie = CATEGORIE_SCHELETRO
    .map(categoria => ({ categoria, n: tutti.filter(s => disciplineDi(s.giorni).includes(categoria)).length }))
    .filter(c => c.n > 0 || c.categoria === filtro)
  // Desktop: le pillole le disegna la colonna a sinistra di Modelli, non questa
  // lista. Gliele si passa quando cambiano (la chiave evita un giro a vuoto).
  const chiaveCorsie = lista.caricata && !lista.errore ? `${tutti.length}|${corsie.map(c => `${c.categoria}:${c.n}`).join(',')}` : ''
  useEffect(() => {
    if (!suCorsie) return
    suCorsie(chiaveCorsie ? { corsie, totale: tutti.length } : { corsie: [], totale: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `corsie` e `tutti` sono dentro la chiave
  }, [chiaveCorsie, suCorsie])

  if (role === 'athlete') return <Navigate to="/" replace />
  if (lista.caricata && !lista.disponibile) return <Navigate to="/modelli" replace />

  const scheletri = tutti.filter(s => (!filtro || disciplineDi(s.giorni).includes(filtro)) && nomeCombacia(s.nome, cerca))
  // La settimana creata per ultima: il tutorial del coach (capitolo2.js) accende il
  // suo ⋯, perché la lista va per nome e quella appena salvata può stare ovunque.
  const ultima = tutti.reduce((u, s) => (!u || String(s.creato_at ?? '') > String(u.creato_at ?? '') ? s : u), null)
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
      mostraErrore(e?.code === 'PGRST116' ? 'Questa settimana non c\'è più.'
        : 'Non sono riuscito a rinominarla. Controlla la connessione e riprova.')
      return false
    }
  }

  // Niente «Eliminare la settimana?» (review UX del 21/12/2026, principio 19): la
  // riga sparisce subito, l'avviso offre «Annulla» e la cancellazione vera parte
  // quando l'avviso se ne va. Annulla, o un errore, rimettono SOLO questa riga.
  const elimina = (s) => {
    const posto = Math.max(tutti.findIndex(x => x.id === s.id), 0)
    const rimetti = () => conScheletri(ss => rimettiInLista(ss, s, posto))
    conScheletri(ss => ss.filter(x => x.id !== s.id))
    mostraAvviso({
      testo: 'Settimana eliminata',
      onAnnulla: rimetti,
      onScade: async () => {
        try {
          await eliminaScheletro(s.id)
          // La settimana in modifica di uno scheletro che non c'è più non serve.
          // La bozza di una riproposta invece resta: è una copia, si assegna lo stesso.
          DEPOSITO_SCHELETRO.cancella(s.id)
        } catch (e) {
          console.warn('Scheletro non eliminato:', e)
          rimetti()
          mostraErrore('Non sono riuscito a eliminarla. Controlla la connessione e riprova.')
        }
      },
    })
  }

  const duplica = async (s) => {
    try {
      const copia = await duplicaScheletro(s, user?.id)
      conScheletri(ss => [...ss, copia].sort(perNome))
      vibraSuccesso()
      // La copia va in ordine di nome, magari fuori schermo: lo si dice (principio 36).
      mostraAvviso({ testo: `Creata «${copia.nome}»` })
    } catch (e) {
      console.warn('Scheletro non duplicato:', e)
      mostraErrore('Non sono riuscito a duplicarla. Controlla la connessione e riprova.')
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
    if (scelta === 'elimina') elimina(s)
  }

  return (
    <>
      {lista.caricata && filtri && !lista.errore && tutti.length > 0 && (
        <div className="max-w-2xl mx-auto -mt-1 mb-1">{filtri(corsie, tutti.length)}</div>
      )}
      {!lista.caricata && (
        desktop ? <SagomeCard quante={6} compatta griglia={GRIGLIA_DESKTOP} /> : <div className="max-w-2xl mx-auto mt-2"><SagomeCard /></div>
      )}
      {lista.caricata && (
        <div key={filtro || 'tutti'} className={`cascata ${largo} ${desktop ? '' : 'mx-auto mt-2'} ${desktop && !lista.errore && scheletri.length > 0 ? GRIGLIA_DESKTOP : 'flex flex-col gap-2.5'}`}>
          {lista.errore ? (
            <p role="alert" className="text-sm text-red-500">Non riesco a caricare le settimane.</p>
          ) : tutti.length > 0 && scheletri.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-[#333] px-6 py-10 text-center text-[14px] text-gray-400">
              {cerca.trim() ? `Nessun risultato per «${cerca.trim()}».` : 'Nessuna settimana con questa categoria.'}
            </p>
          ) : scheletri.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#333] px-6 py-10 flex flex-col items-center gap-4 text-center">
              <span className="w-14 h-14 rounded-full bg-[#1e1e1e] flex items-center justify-center text-gray-500">
                <CalendarRange size={24} aria-hidden="true" />
              </span>
              <p className="text-[14px] text-gray-400 leading-relaxed max-w-xs">
                Una settimana scritta una volta: la riproponi a un atleta o a un gruppo per quante settimane vuoi.
              </p>
              <button type="button" onClick={nuovo}
                className="min-h-11 px-5 rounded-xl bg-brand text-black text-[14px] font-extrabold hover:brightness-110 transition inline-flex items-center gap-1.5">
                <Plus size={17} aria-hidden="true" />Crea la tua prima settimana
              </button>
            </div>
          ) : scheletri.map(s => (
            <RigaScheletro key={s.id} scheletro={s} onClick={() => apri(s)} compatta={desktop}
              menu={(
                <button type="button" aria-label={`Azioni per ${s.nome}`} onClick={() => { vibraScelta(); setMenu(s) }}
                  data-guida={s.id === ultima?.id ? 'settimana-menu' : undefined}
                  className={`shrink-0 ${desktop ? 'w-8 h-8' : 'w-11 h-11 mr-1.5'} rounded-full flex items-center justify-center text-muted hover:text-white`}>
                  <MoreHorizontal size={desktop ? 17 : 19} aria-hidden="true" />
                </button>
              )} />
          ))}
        </div>
      )}

      {menu && <MenuScheletro scheletro={menu} onChiudi={dopoMenu} />}
      {rinomina && (
        <FoglioRinominaScheletro scheletro={rinomina} onChiudi={() => setRinomina(null)} onSalva={(nome) => salvaNome(rinomina, nome)} />
      )}
    </>
  )
}
