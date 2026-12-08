import { supabase } from '../supabaseClient'

// La trascrizione della dettatura del coach, per i fogli dell'IA della scheda
// atleta (Duplica settimana, Prepara workout): la stessa Edge Function della
// ricerca del coach (RicercaCoach.jsx). Spostata qui dal foglio di Duplica
// l'08/12/2026, perché la usano in due. Si passa come `trascrivi` a useDettatura.
export async function trascriviDettato(audioBase64, mimeType) {
  const { data, error } = await supabase.functions.invoke('ricerca-coach', { body: { audioBase64, mimeType } })
  if (error) throw new Error('Non sono riuscito a trascrivere: scrivilo a mano.')
  if (data?.error) throw new Error(data.error)
  return data?.testo || ''
}
