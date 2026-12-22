// «Gruppi» (`gruppi_atleti`, li vede solo il coach) e «Team» (`team`, con invito):
// le letture per gli elenchi e l'assegnazione di un workout a tutti in un colpo.
//
// 🔴 Due elenchi SEMPRE distinti (il committente, 22/12/2026: «devono essere
// separati, se no il coach come fa a capire?»): un gruppo non diventa mai un team,
// e nessuna schermata li mette nella stessa lista. Di comune c'è solo la forma
// che serve a disegnarli.
import { supabase } from '../supabaseClient'
import { elencoGruppi } from './gruppiAtletiDb'
import { membriVisibili } from './gruppiAtleti'
import { escludiDallaRubrica } from './constants'
import { assente, dentroDelTeam } from './teamDb'
import { notifichePerAtleta, righeAssegnazione } from './dateAssegnazione'

const righeDi = ({ data, error }) => { if (error) throw error; return data || [] }
const perNome = (l) => [...l].sort((a, b) => a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base' }))

const rubrica = async () => escludiDallaRubrica(righeDi(
  await supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null).order('name'),
))

/**
 * I gruppi del coach, pronti da disegnare: `{ atleti, soli, elenco }`. `atleti` è la
 * rubrica, `soli` le righe come stanno nel database (servono a chi salva).
 */
export async function leggiGruppi() {
  const [atleti, { gruppi: soli }] = await Promise.all([rubrica(), elencoGruppi()])
  return {
    atleti, soli,
    elenco: perNome(soli.map(g => ({ id: g.id, nome: g.nome, membri: membriVisibili(g, atleti), inAttesa: 0, chiuso: false, altrui: false }))),
  }
}

/**
 * I team, pronti da disegnare. Un admin li legge tutti (RLS): `altrui` segna quelli
 * di un altro coach. Tabelle assenti = `disponibile: false`, mai un errore.
 */
export async function leggiTeam(coachId) {
  const [atleti, r] = await Promise.all([
    rubrica(),
    supabase.from('team').select('id, nome, coach_id, chiuso_il, team_membri(atleta_id, stato)').order('nome'),
  ])
  if (assente(r.error)) return { disponibile: false, elenco: [] }
  return {
    disponibile: true,
    elenco: perNome(righeDi(r).map((t) => {
      const conStato = (stato) => {
        const ids = new Set((t.team_membri || []).filter(m => m.stato === stato).map(m => m.atleta_id))
        return atleti.filter(a => ids.has(a.id))
      }
      return {
        id: t.id, nome: t.nome, membri: conStato('dentro'), inAttesa: conStato('invitato').length,
        chiuso: !!t.chiuso_il, altrui: t.coach_id !== coachId,
      }
    })),
  }
}

/**
 * I team APERTI di questo coach da scegliere come destinatari: `[{ id, nome, atleti }]`,
 * con dentro solo chi ha accettato e segue ancora il coach (la regola di `dentroDelTeam`).
 */
export async function teamDaScegliere(coachId) {
  const [t, c] = await Promise.all([
    supabase.from('team').select('id, nome, coach_id, chiuso_il, team_membri(atleta_id, stato)').eq('coach_id', coachId).order('nome'),
    supabase.from('coach_atleti').select('athlete_id').eq('coach_id', coachId),
  ])
  if (assente(t.error)) return []
  const suoi = new Set(righeDi(c).map(r => r.athlete_id))
  return righeDi(t).filter(x => !x.chiuso_il).map(x => ({
    id: x.id, nome: x.nome,
    atleti: (x.team_membri || []).filter(m => m.stato === 'dentro' && suoi.has(m.atleta_id)).map(m => m.atleta_id),
  }))
}

/**
 * Le due righe di «Assegna» nella scheda workout: `{ gruppi, team }`. Un team
 * senza nessuno dentro non c'è. I team che non si leggono non portano via i gruppi.
 */
export async function gruppiPerAssegnare({ conTeam, coachId }) {
  const [{ gruppi }, team] = await Promise.all([
    elencoGruppi(),
    conTeam ? teamDaScegliere(coachId).catch(e => { console.warn('Team non caricati:', e); return [] }) : [],
  ])
  return { gruppi, team: team.filter(t => t.atleti.length) }
}

/**
 * Assegna un workout a più atleti e più giorni, saltando chi ce l'ha già quel
 * giorno. Con `teamId` le persone si rileggono ADESSO: chi è uscito o è passato a
 * un altro coach non riceve (e la RLS farebbe fallire l'insert di tutti).
 * Torna quanti l'hanno ricevuto, quanti l'avevano già, e le due azioni dell'avviso:
 * `avvisa()` manda le notifiche, `annulla()` toglie le righe appena scritte.
 */
export async function assegnaInsieme({ atletiIds, teamId = null, workoutId, date }) {
  const ids = teamId ? await dentroDelTeam(teamId) : atletiIds
  if (!ids.length) return { assegnati: 0, giaPresenti: 0, avvisa: () => {}, annulla: async () => {} }
  const chiave = (r) => `${r.athlete_id}|${r.completed_date}`
  const viste = new Set(righeDi(await supabase.from('athlete_workouts').select('athlete_id, completed_date')
    .eq('workout_id', workoutId).in('completed_date', date).in('athlete_id', ids)).map(chiave))
  const righe = righeAssegnazione(ids, workoutId, date).filter(r => !viste.has(chiave(r)))
  const nuove = righe.length
    ? righeDi(await supabase.from('athlete_workouts').insert(righe).select('id, athlete_id, completed_date'))
    : []
  const ricevuto = new Set(righe.map(r => r.athlete_id))
  return {
    assegnati: ricevuto.size,
    giaPresenti: ids.filter(i => !ricevuto.has(i)).length,
    avvisa: () => notifichePerAtleta(nuove).forEach((body) => {
      supabase.functions.invoke('send-reminders', { body }).catch(console.error)
    }),
    annulla: async () => { if (nuove.length) righeDi(await supabase.from('athlete_workouts').delete().in('id', nuove.map(n => n.id))) },
  }
}

export const quantiAtleti = (n) => (n === 1 ? '1 atleta' : `${n} atleti`)

/** «Assegnato a 2 atleti, 1 ce l'aveva già». */
export function fraseEsito({ assegnati, giaPresenti }) {
  if (!assegnati && !giaPresenti) return 'Nessun atleta a cui assegnarlo.'
  if (!assegnati) return giaPresenti === 1 ? 'Ce l\'aveva già: non ho assegnato niente.' : 'Ce l\'avevano già tutti: non ho assegnato niente.'
  if (!giaPresenti) return `Assegnato a ${quantiAtleti(assegnati)}`
  return `Assegnato a ${quantiAtleti(assegnati)}, ${giaPresenti === 1 ? '1 ce l\'aveva già' : `${giaPresenti} ce l'avevano già`}`
}

/** «3 atleti, 2 in attesa»: la riga sotto il nome nell'elenco. */
export const contaGruppo = (g) => [
  quantiAtleti(g.membri.length), g.inAttesa ? `${g.inAttesa} in attesa` : null,
].filter(Boolean).join(', ')

/** Un insieme di id con quell'id in più, o in meno se c'era. */
export const alterna = (scelti, id) => {
  const n = new Set(scelti)
  if (!n.delete(id)) n.add(id)
  return n
}
