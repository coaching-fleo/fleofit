// «Creato da» nella scheda del workout: solo per gli admin, che vedono i
// workout di tutti i coach (11/12/2026). Il nome si cerca prima nella riga
// `athletes` dell'autore (ogni account ne ha una, staff compreso), poi in
// `elenco_staff()` per chi ha solo l'email. Nessuna lettura riuscita = nessuna riga.

/** Il testo della riga, o null se non c'è niente di vero da dire. */
export function testoAutore({ creatoDa, utente, nome, email }) {
  if (!creatoDa) return null
  if (creatoDa === utente) return 'Creato da te'
  const chi = String(nome ?? '').trim() || String(email ?? '').trim()
  return chi ? `Creato da ${chi}` : null
}

/** Legge nome ed email dell'autore. Mai un errore: { nome, email } vuoti. */
export async function leggiAutore(supabase, creatoDa) {
  const vuoto = { nome: null, email: null }
  if (!creatoDa) return vuoto
  try {
    const { data, error } = await supabase.from('athletes')
      .select('name, surname').eq('id', creatoDa).maybeSingle()
    const nome = !error && data ? `${data.name ?? ''} ${data.surname ?? ''}`.trim() : ''
    if (nome) return { nome, email: null }
    const st = await supabase.rpc('elenco_staff')
    if (st.error || !Array.isArray(st.data)) return vuoto
    const riga = st.data.find(r => r.user_id === creatoDa)
    return riga ? { nome: riga.nome ?? null, email: riga.email ?? null } : vuoto
  } catch {
    return vuoto
  }
}
