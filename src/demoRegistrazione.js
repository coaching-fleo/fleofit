// La registrazione aperta nell'ambiente di prova (spec 2026-12-09, Task 11).
// La demo non ha funzioni SQL: qui ci sono quelle di
// supabase/schema/registrazione_aperta_2026-12-09.sql, con gli stessi nomi, le
// stesse risposte e gli stessi errori. ⚠️ Come il resto della demo, il filtro
// RLS non esiste: serve a vedere i flussi, non la sicurezza.
import { oggiRoma } from './lib/centro'

const errore = (m) => { throw new Error(m) }
// Come la funzione vera (revisione finale, I1): con l'interruttore non a `tutti`
// iscrivimi_staff e collega_coach rifiutano con 42501 «registrazione chiusa».
const chiusa = () => { const e = new Error('registrazione chiusa'); e.code = '42501'; throw e }
const aperta = (d) => (d.funzioni_app || []).find(f => f.nome === 'registrazione_aperta')?.stato === 'tutti'
const nomeDi = (d, id) => {
  const a = (d.athletes || []).find(x => x.id === id)
  return `${a?.name || ''} ${a?.surname || ''}`.trim() || null
}

/** Torna `undefined` se `nomeRpc` non è della registrazione aperta. */
export function rpcRegistrazione(d, nomeRpc, a = {}, { utente, account }) {
  const emailDi = (id) => Object.entries(account).find(([, v]) => v === id)?.[0] ?? null
  const io = utente?.id
  const mia = (utente?.email || '').trim().toLowerCase()
  const eStaff = () => (d.staff || []).some(s => s.email === mia)
  const eAdmin = () => (d.staff || []).some(s => s.email === mia && s.ruolo === 'admin')

  switch (nomeRpc) {
    case 'iscrivimi_staff': {
      if (!io || !mia || mia === 'demo@fleofit.it') errore('non autorizzato')
      if (!aperta(d)) chiusa()
      if (!['coach', 'centro'].includes(a.p_tipo)) errore('tipo non valido')
      const nome = String(a.p_nome_centro ?? '').trim()
      if (a.p_tipo === 'centro' && (nome.length < 1 || nome.length > 60)) errore('nome del centro non valido')
      d.staff ||= []
      if (eStaff()) {
        const m = (d.centro_membri || []).filter(x => x.utente_id === io && x.ruolo === 'titolare')
          .sort((x, y) => String(y.creato_il).localeCompare(String(x.creato_il)))[0]
        return { stato: 'gia_staff', centro_id: m?.centro_id ?? null }
      }
      d.staff.push({ email: mia, ruolo: 'coach', abilitato_il: null, creato_at: new Date().toISOString() })
      let centro = null
      if (a.p_tipo === 'centro') {
        centro = `centro-${Date.now().toString(36)}`
        const seg = `w-seg-${centro}`
        d.workouts.push({ id: seg, title: `Allenamento al ${nome}`, date: oggiRoma(), coach_notes: '',
          sections: { category: 'Custom', isAutonomous: true, segnapostoCentro: true }, centro_id: centro, creato_da: null })
        ;(d.centri ||= []).push({ id: centro, nome, titolare_id: io, creato_il: new Date().toISOString(), segnaposto_id: seg })
        ;(d.centro_membri ||= []).push({ centro_id: centro, utente_id: io, ruolo: 'titolare', scadenza: null, creato_il: new Date().toISOString() })
      }
      return { stato: 'fatto', centro_id: centro }
    }

    case 'codice_invito_coach': {
      if (!io) errore('non autorizzato')
      const c = (d.invitation_codes || []).find(x => x.code === a.p_codice
        && (d.staff || []).some(s => s.email === emailDi(x.created_by))
        && ((x.is_active && !x.used_by)
          || (x.used_by === io && ((d.coach_atleti || []).some(r => r.athlete_id === io && r.coach_id === x.created_by)
            || !(d.athletes || []).some(r => r.id === io)))))
      const attuali = (d.coach_atleti || []).filter(r => r.athlete_id === io).map(r => nomeDi(d, r.coach_id) || 'un coach')
      return {
        valido: !!c, coach: c ? nomeDi(d, c.created_by) : null, coach_id: c?.created_by ?? null, attuali,
        gia_mio: !!c && (d.coach_atleti || []).some(r => r.athlete_id === io && r.coach_id === c.created_by),
        sono_staff: eStaff(),
      }
    }

    case 'collega_coach': {
      if (!io) errore('non autorizzato')
      if (!aperta(d)) chiusa()
      if (eStaff()) return { esito: 'staff', coach_id: null }
      const nonValido = { esito: 'non_valido', coach_id: null }
      const c = (d.invitation_codes || []).find(x => x.code === a.p_codice
        && (d.staff || []).some(s => s.email === emailDi(x.created_by))
        && ((x.is_active && !x.used_by) || x.used_by === io))
      if (!c) return nonValido
      const coach = c.created_by
      const segue = (d.coach_atleti || []).some(r => r.athlete_id === io && r.coach_id === coach)
      const profilo = (d.athletes || []).some(r => r.id === io)
      if (c.used_by === io) {
        if (!profilo) return { esito: 'senza_profilo', coach_id: coach }
        return segue ? { esito: 'collegato', coach_id: coach } : nonValido
      }
      if (segue) return { esito: 'gia_seguito', coach_id: coach }
      Object.assign(c, { used_by: io, used_at: new Date().toISOString(), is_active: false, used_by_email: utente.email })
      if (!profilo) return { esito: 'senza_profilo', coach_id: coach }
      if (a.p_sostituisci) d.coach_atleti = (d.coach_atleti || []).filter(r => !(r.athlete_id === io && r.coach_id !== coach))
      ;(d.coach_atleti ||= []).push({ athlete_id: io, coach_id: coach, creato_at: new Date().toISOString() })
      return { esito: 'collegato', coach_id: coach }
    }

    case 'abilita_coach': {
      if (!eAdmin() || mia === 'demo@fleofit.it') errore('non autorizzato')
      if (a.p_abilitato == null) errore('p_abilitato nullo')
      const r = (d.staff || []).find(s => s.email === String(a.p_email ?? '').trim().toLowerCase()) || errore('non è nello staff')
      r.abilitato_il = a.p_abilitato ? (r.abilitato_il || new Date().toISOString()) : null
      return null
    }

    case 'elenco_staff': {
      if (!eAdmin()) return []
      return (d.staff || []).map(s => {
        const user_id = account[s.email] ?? null
        return { email: s.email, ruolo: s.ruolo, user_id, nome: user_id ? nomeDi(d, user_id) : null,
          abilitato_il: s.abilitato_il ?? null, iscritto_il: s.creato_at ?? null }
      })
    }

    default:
      return undefined
  }
}

/** Il coach di chi chiama, come `mio-coach`: `{ haCoach, nome }`. */
export function mioCoachDemo(d, uid) {
  const riga = (d.coach_atleti || []).find(r => r.athlete_id === uid)
  return { haCoach: !!riga, nome: riga ? nomeDi(d, riga.coach_id) : null }
}

/**
 * Come `atleta_libero()` del database: iscritto da solo, senza coach, codice invito
 * usato, centro né riga in staff. Per la policy di messaggi_coach (Task 12): i
 * messaggi «tutti» degli admin non arrivano agli atleti liberi.
 */
export function eAtletaLiberoDemo(d, utente) {
  const mia = (utente?.email || '').trim().toLowerCase()
  const id = utente?.id
  return !!id
    && !(d.staff || []).some(s => s.email === mia)
    && !(d.coach_atleti || []).some(r => r.athlete_id === id)
    && !(d.invitation_codes || []).some(c => c.used_by === id)
    && !(d.centro_membri || []).some(m => m.utente_id === id)
}

/** Il messaggio è un «tutti» scritto da un admin? (`account`: email → id.) */
export function eTuttiDiAdminDemo(d, m, account) {
  if (m.destinatari !== 'tutti') return false
  const email = Object.entries(account).find(([, id]) => id === m.autore)?.[0]
  return (d.staff || []).some(s => s.email === email && s.ruolo === 'admin')
}
