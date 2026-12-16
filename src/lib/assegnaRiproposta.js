import { creaWorkoutAssegnato } from './bozzaSettimana'
import { primaPerAtleta } from './dateAssegnazione'
import { DEPOSITO_RIPROPOSTA, chiaveVoce, segno } from './riproposta'
import { segnalaMomentoNotifiche } from './permessoNotifiche'
import { traccia } from './avvioStatistiche'

// Scheletri: «Assegna» della riproposta. Per ogni atleta e per ogni voce del mese crea il
// workout (stessa via di «Duplica settimana»), segna ogni coppia riuscita nella bozza e,
// alla fine, manda UNA notifica per atleta. Spec: 2026-12-16-scheletri-design, §3.

const nomeAtleta = (a) => [a.name, a.surname].filter(Boolean).join(' ').trim() || 'Atleta'

/**
 * Le persone a cui assegnare, lette ADESSO: il gruppo può essere cambiato dopo la bozza.
 * Chi è stato cancellato (`deleted_at`) si salta. Una persona è lei e basta.
 */
export async function atletiDi(supabase, perChi) {
  if (perChi.tipo !== 'gruppo') return [{ id: perChi.id, nome: perChi.nome }]

  const { data: g, error } = await supabase.from('gruppi_atleti').select('atleti').eq('id', perChi.id).maybeSingle()
  if (error) throw new Error(error.message || 'gruppo non letto')
  const gruppo = Array.isArray(g) ? g[0] : g
  const ids = Array.isArray(gruppo?.atleti) ? gruppo.atleti : null
  if (!ids) throw new Error('Il gruppo non c\'è più')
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

/**
 * Crea i workout della bozza per tutte le persone. Un errore su una coppia non ferma le
 * altre: finisce in `errori`. `bozza.fatte` ha le coppie `atleta|data|seduta` già create e
 * si salva dopo OGNI riuscita, così un arresto a metà non perde niente. L'`invio` (il
 * segno che lega le copie di un gruppo) nasce al primo tentativo, entra nella bozza prima
 * del primo workout e si riusa nei tentativi successivi.
 * Notifica solo chi, in QUESTO giro, ha avuto il primo workout: chi aveva già coppie in
 * `fatte` è stato avvisato prima, e riprovando non riceve una seconda push.
 */
export async function assegnaRiproposta(supabase, bozza, { deposito = DEPOSITO_RIPROPOSTA, invio } = {}) {
  let persone
  try {
    persone = await atletiDi(supabase, bozza.perChi)
  } catch (e) {
    return { creati: 0, errori: [e?.message || 'gruppo non letto'], persone: [] }
  }
  if (persone.length === 0) return { creati: 0, errori: ['Nel gruppo non c\'è nessuno a cui assegnare'], persone }

  const idInvio = bozza.invio || invio || globalThis.crypto.randomUUID()
  let corrente = { ...bozza, invio: idInvio, fatte: [...(bozza.fatte || [])] }
  if (!bozza.invio) deposito.salva(bozza.scheletroId, corrente)

  const gruppo = bozza.perChi.tipo === 'gruppo'
  const fatte = new Set(corrente.fatte)
  // Chi ha già almeno una coppia fatta è già stato avvisato in un giro precedente.
  const giaAvvisati = new Set([...fatte].map(k => k.split('|')[0]))
  const titoliUsati = {}
  const righe = []
  const errori = []
  let creati = 0

  for (const p of persone) {
    for (const v of bozza.voci) {
      const k = `${p.id}|${chiaveVoce(v)}`
      if (fatte.has(k)) continue
      const r = await creaWorkoutAssegnato(supabase, {
        atletaId: p.id, voce: v, titoliUsati,
        sectionsExtra: { scheletro: segno({ invio: idInvio, data: v.data, seduta: v.seduta, gruppo }) },
      })
      if (r.errore) {
        errori.push(`${p.nome} · ${v.nome || v.data}: ${r.errore}`)
        continue
      }
      creati++
      fatte.add(k)
      corrente = { ...corrente, fatte: [...fatte] }
      deposito.salva(bozza.scheletroId, corrente)
      righe.push({ id: r.awId, athlete_id: p.id, completed_date: r.data })
    }
  }

  if (errori.length === 0) deposito.cancella(bozza.scheletroId)

  const nuove = righe.filter(r => !giaAvvisati.has(r.athlete_id))
  for (const id of primaPerAtleta(nuove)) {
    Promise.resolve(supabase.functions.invoke('send-reminders', {
      body: { mode: 'immediate', record_id: id },
    })).catch(console.error)
  }
  if (nuove.length) segnalaMomentoNotifiche('coach')

  if (errori.length === 0) {
    traccia('scheletro_assegnato', {
      persone: fasciaPersone(persone.length), settimane: fasciaSettimane(bozza.settimane || 1),
    })
  }
  return { creati, errori, persone }
}
