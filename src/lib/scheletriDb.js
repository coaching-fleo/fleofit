// Scheletri: lettura e scrittura della tabella `scheletri`. Come gruppiAtletiDb:
//   · tabella assente (42P01, PGRST205) = `disponibile: false`, le schermate nascondono tutto;
//   · si valida con `erroreScheletro` PRIMA di scrivere e i `giorni` si salvano SENZA id;
//   · `coach` si passa esplicito (l'ambiente di prova non applica auth.uid());
//   · nessun trigger su `modificato_at`: lo scrive questo file.

import { supabase } from '../supabaseClient'
import { erroreScheletro, erroreNomeScheletro, senzaId, MAX_NOME_SCHELETRO } from './scheletri'

const TABELLA = 'scheletri'

export const assente = (error) => !!error && ['42P01', 'PGRST205'].includes(error.code)

const perNome = (a, b) => String(a.nome).localeCompare(String(b.nome), 'it', { sensitivity: 'base' })

function preparati({ nome, giorni }) {
  const errore = erroreScheletro({ nome, giorni })
  if (errore) throw new Error(errore)
  return { nome: String(nome).trim(), giorni: senzaId(giorni) }
}

export async function elencoScheletri() {
  const { data, error } = await supabase.from(TABELLA).select('*')
  if (assente(error)) return { disponibile: false, scheletri: [] }
  if (error) throw error
  return { disponibile: true, scheletri: (data || []).filter(s => s?.id && s.nome).sort(perNome) }
}

export async function leggiScheletro(id) {
  const { data, error } = await supabase.from(TABELLA).select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function salvaScheletro({ coach, nome, giorni }) {
  const p = preparati({ nome, giorni })
  const { data, error } = await supabase.from(TABELLA).insert({ coach, ...p }).select().single()
  if (error) throw error
  return data
}

export async function aggiornaScheletro(id, { nome, giorni }) {
  const p = preparati({ nome, giorni })
  const { data, error } = await supabase.from(TABELLA)
    .update({ ...p, modificato_at: new Date().toISOString() })
    .eq('id', id).select().single()
  if (error) throw error
  return data
}

/**
 * Solo il nome (e `modificato_at`): la lista ha i `giorni` letti all'apertura, e
 * riscriverli cancellerebbe un salvataggio fatto intanto da un altro dispositivo.
 */
export async function rinominaScheletro(id, nome) {
  const errore = erroreNomeScheletro(nome)
  if (errore) throw new Error(errore)
  const { data, error } = await supabase.from(TABELLA)
    .update({ nome: String(nome).trim(), modificato_at: new Date().toISOString() })
    .eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function eliminaScheletro(id) {
  const { error } = await supabase.from(TABELLA).delete().eq('id', id)
  if (error) throw error
}

/** Una copia con nome «<nome> (copia)», troncato a 60 tenendo il suffisso. */
export function duplicaScheletro(scheletro, coach) {
  const suffisso = ' (copia)'
  const base = String(scheletro.nome).slice(0, MAX_NOME_SCHELETRO - suffisso.length).trimEnd()
  return salvaScheletro({ coach, nome: base + suffisso, giorni: scheletro.giorni })
}
