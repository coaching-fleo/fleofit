import { creaWorkoutAssegnato } from './bozzaSettimana'
import { DEPOSITO_RIPROPOSTA, chiaveVoce, eInsieme, segno } from './riproposta'
import { segnalaMomentoNotifiche } from './permessoNotifiche'
import { traccia } from './avvioStatistiche'
import { ID_ESEMPIO } from './atletaEsempio/riconosci'
import { dentroDelTeam } from './teamDb'

// Scheletri: «Assegna» della riproposta. Per ogni atleta e per ogni voce del mese crea il
// workout (stessa via di «Duplica settimana»), segna ogni coppia riuscita nella bozza e,
// alla fine, manda UNA notifica per atleta. Spec: 2026-12-16-scheletri-design, §3.

/** «Nome Cognome» di una riga di `athletes`, o «Atleta». */
export const nomeAtleta = (a) => [a?.name, a?.surname].filter(Boolean).join(' ').trim() || 'Atleta'

async function idDelGruppo(supabase, id) {
  const { data: g, error } = await supabase.from('gruppi_atleti').select('atleti').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'gruppo non letto')
  const gruppo = Array.isArray(g) ? g[0] : g
  if (!Array.isArray(gruppo?.atleti)) throw new Error('Il gruppo non c\'è più')
  return gruppo.atleti.filter(a => a !== ID_ESEMPIO)
}

async function idDelTeam(supabase, id) {
  const { data: t, error } = await supabase.from('team').select('id, chiuso_il').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'team non letto')
  if (!t) throw new Error('Il team non c\'è più')
  if (t.chiuso_il) throw new Error('Il team è archiviato')
  return dentroDelTeam(id, supabase)
}

/**
 * Le persone a cui assegnare, lette ADESSO: il gruppo (o il team, dove conta solo chi
 * ha accettato e segue ancora il coach) può essere cambiato dopo la bozza.
 * Chi è stato cancellato (`deleted_at`) si salta. Una persona è lei e basta.
 * 🔴 Marco, l'atleta di esempio, non c'è MAI: vive sul dispositivo (la pagina lo
 * assegna in locale prima di arrivare qui), e il suo id non va nemmeno in una lettura.
 */
export async function atletiDi(supabase, perChi) {
  if (!eInsieme(perChi)) {
    if (perChi.id === ID_ESEMPIO) return []
    const { data, error } = await supabase.from('athletes').select('id, deleted_at').eq('id', perChi.id).maybeSingle()
    if (error) throw new Error(error.message || 'atleta non letto')
    const riga = Array.isArray(data) ? data[0] : data
    // Riga assente = non si sa: si procede. Cancellata = non si assegna a chi non c'è più.
    if (riga && riga.deleted_at != null) return []
    return [{ id: perChi.id, nome: perChi.nome }]
  }

  const ids = perChi.tipo === 'team' ? await idDelTeam(supabase, perChi.id) : await idDelGruppo(supabase, perChi.id)
  if (ids.length === 0) return []

  const { data, error: e2 } = await supabase.from('athletes')
    .select('id, name, surname, deleted_at').in('id', ids).is('deleted_at', null)
  if (e2) throw new Error(e2.message || 'atleti non letti')
  // Il filtro si ripete qui: la lettura è il confine, non ci si fida di chi risponde.
  return (data || [])
    .filter(a => ids.includes(a.id) && a.deleted_at == null)
    .map(a => ({ id: a.id, nome: nomeAtleta(a) }))
}

const fasciaPersone = (n) => (n <= 1 ? '1' : n <= 5 ? '2-5' : '6+')
const fasciaSettimane = (n) => (n <= 1 ? '1' : n <= 4 ? '2-4' : '5+')

const uuid = () => {
  const c = globalThis.crypto
  if (typeof c?.randomUUID === 'function') return c.randomUUID()
  // iOS vecchi: v4 (RFC 4122) da getRandomValues.
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const SPAZIO_PIENO = 'Spazio del telefono pieno: non posso tenere il segno di cosa è già stato assegnato.'

// Il lucchetto: un giro alla volta per scheletro. Sta nel MODULO, non nella pagina: il
// coach può uscire mentre «Assegna» lavora (tasto indietro, barra in basso) e tornare
// con «Continua la bozza»; la pagina nuova ha un ref nuovo, e un secondo «Assegna»
// sulla stessa bozza creerebbe i workout due volte.
const inCorso = new Map()

/** La promessa del giro in corso per questo scheletro, o null se non ce n'è. */
export const assegnazioneInCorso = (scheletroId) => inCorso.get(scheletroId) || null

/**
 * «Assegna»: se per lo stesso scheletro un giro sta già lavorando torna QUELLA
 * promessa (niente seconda scrittura), se no ne parte uno. Il risultato è quello di
 * `assegnaUnGiro`.
 */
export function assegnaRiproposta(supabase, bozza, opzioni) {
  const chiave = bozza?.scheletroId
  const gia = inCorso.get(chiave)
  if (gia) return gia
  const giro = assegnaUnGiro(supabase, bozza, opzioni)
    .finally(() => { if (inCorso.get(chiave) === giro) inCorso.delete(chiave) })
  inCorso.set(chiave, giro)
  return giro
}

/**
 * Crea i workout della bozza per tutte le persone. Un errore su una coppia non ferma le
 * altre: finisce in `errori`. La bozza tiene il segno di tutto, salvato dopo OGNI passo:
 * `fatte` (coppie `atleta|data|seduta` create), `invio` (lega le copie di un gruppo; nasce
 * al primo tentativo, prima del primo workout), `primaRiga` (per atleta, la riga con la
 * data più vecchia creata finora), `righe` (per atleta, tutte le assegnazioni create: vanno
 * nella push in `record_ids`, una notifica sola col conto, 21/12/2026), `avvisati` (chi ha
 * avuto la push: ci entra solo quando
 * `send-reminders` risponde senza errore) e `orfani` (workout senza assegnazione che non
 * si sono potuti togliere: il giro dopo si toglie per primi).
 * A fine di OGNI giro si avvisa chi ha una `primaRiga` e non è in `avvisati`: una push
 * persa per la rete si ritenta al giro dopo, una già arrivata non si manda due volte.
 * La push è «al meglio»: se i workout ci sono tutti la bozza si cancella lo stesso.
 * Se la bozza non si riesce a salvare (spazio pieno) il giro si ferma subito.
 * `totale` = le coppie assegnate in tutti i giri di questa bozza (per la frase finale).
 */
async function assegnaUnGiro(supabase, bozza, { deposito = DEPOSITO_RIPROPOSTA, invio } = {}) {
  let persone
  try {
    persone = await atletiDi(supabase, bozza.perChi)
  } catch (e) {
    return { creati: 0, errori: [e?.message || 'gruppo non letto'], persone: [] }
  }
  if (persone.length === 0) return { creati: 0, errori: ['Non c\'è nessuno a cui assegnare'], persone }

  let idInvio
  try {
    idInvio = bozza.invio || invio || uuid()
  } catch (e) {
    return { creati: 0, errori: [e?.message || 'identificativo non creato'], persone }
  }
  let corrente = {
    ...bozza, invio: idInvio,
    fatte: [...(bozza.fatte || [])],
    primaRiga: { ...(bozza.primaRiga || {}) },
    righe: { ...(bozza.righe || {}) },
    avvisati: [...(bozza.avvisati || [])],
    orfani: [...(bozza.orfani || [])],
  }
  // Salva e dice se è andata: un `salva` che non risponde niente conta come riuscito.
  const salva = () => deposito.salva(bozza.scheletroId, corrente) !== false

  const errori = []
  if (!bozza.invio && !salva()) return { creati: 0, errori: [SPAZIO_PIENO], persone }

  // Prima di tutto si tolgono i workout rimasti senza assegnazione di un giro precedente.
  if (corrente.orfani.length) {
    const restano = []
    for (const id of corrente.orfani) {
      try {
        const { error } = await supabase.from('workouts').delete().eq('id', id)
        if (error) restano.push(id)
      } catch { restano.push(id) }
    }
    if (restano.length) errori.push('Un workout senza assegnazione non si è potuto togliere')
    corrente = { ...corrente, orfani: restano }
    if (!salva()) return { creati: 0, errori: [SPAZIO_PIENO], persone }
  }

  const gruppo = eInsieme(bozza.perChi)
  const team = bozza.perChi.tipo === 'team'
  const fatte = new Set(corrente.fatte)
  const titoliUsati = {}
  let creati = 0
  let fermo = false

  for (const p of persone) {
    if (fermo) break
    for (const v of bozza.voci) {
      const k = `${p.id}|${chiaveVoce(v)}`
      if (fatte.has(k)) continue
      const r = await creaWorkoutAssegnato(supabase, {
        atletaId: p.id, voce: v, titoliUsati,
        sectionsExtra: { scheletro: segno({ invio: idInvio, data: v.data, seduta: v.seduta, gruppo, team }) },
      })
      if (r.errore) {
        errori.push(`${p.nome} · ${v.nome || v.data}: ${r.errore}`)
        if (r.orfano != null) {
          corrente = { ...corrente, orfani: [...corrente.orfani, r.orfano] }
          if (!salva()) { errori.push(SPAZIO_PIENO); fermo = true; break }
        }
        continue
      }
      creati++
      fatte.add(k)
      const prima = corrente.primaRiga[p.id]
      corrente = {
        ...corrente,
        fatte: [...fatte],
        primaRiga: !prima || r.data < prima.data
          ? { ...corrente.primaRiga, [p.id]: { id: r.awId, data: r.data } }
          : corrente.primaRiga,
        righe: { ...corrente.righe, [p.id]: [...(corrente.righe[p.id] || []), r.awId] },
      }
      if (!salva()) { errori.push(SPAZIO_PIENO); fermo = true; break }
    }
  }

  // Una push per atleta, e solo a chi non l'ha ancora avuta (risposta senza errore).
  // Con più righe le porta tutte (`record_ids`): «Il coach ti ha caricato 8 allenamenti,
  // dal … al …» invece del titolo del solo primo. `record_id` resta per i server di prima.
  let avvisatiOra = 0
  for (const [atletaId, riga] of Object.entries(corrente.primaRiga)) {
    if (corrente.avvisati.includes(atletaId)) continue
    const altre = (corrente.righe[atletaId] || []).filter(id => id !== riga.id)
    try {
      const res = await supabase.functions.invoke('send-reminders', {
        body: altre.length
          ? { mode: 'immediate', record_id: riga.id, record_ids: [riga.id, ...altre] }
          : { mode: 'immediate', record_id: riga.id },
      })
      if (res?.error) continue
      corrente = { ...corrente, avvisati: [...corrente.avvisati, atletaId] }
      avvisatiOra++
      salva()
    } catch (e) {
      console.error(e)
    }
  }
  if (avvisatiOra) segnalaMomentoNotifiche('coach')

  if (errori.length === 0) {
    deposito.cancella(bozza.scheletroId)
    traccia('scheletro_assegnato', {
      persone: fasciaPersone(persone.length), settimane: fasciaSettimane(bozza.settimane || 1),
    })
  }
  return { creati, errori, persone, totale: corrente.fatte.length }
}
