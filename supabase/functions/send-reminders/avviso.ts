// «Avviso dell'app» (10/12/2026): la parte pura del modo `avviso` di send-reminders.
// Una notifica firmata PUSHFIT, non dal coach, a TUTTI quelli che hanno l'app:
// atleti e staff. Niente bacheca e niente tabella nuova (regola 0-bis): resta
// solo la riga in `notifications`, cioè il centro notifiche, più la push.
// Niente Deno e niente URL esterni: è importata anche dai test (vitest).
// ⚠️ Il titolo è il nome dell'app: tenerlo uguale a NOME_APP di src/lib/marchio.js
// (index.ts non può importare da src; lo controlla avvisoServer.test.js).
export const TITOLO_AVVISO = 'PUSHFIT'
export const TITOLO_AVVISO_PROVA = 'PUSHFIT (prova)'

// Lo manda solo un admin, mai l'account demo (che dal 10/12 è coach, ma per sicurezza).
export function puoInviareAvviso(email: string | null, ruolo: 'admin' | 'coach' | null): boolean {
  if (!email) return false
  if (email.trim().toLowerCase() === 'demo@fleofit.it') return false
  return ruolo === 'admin'
}

// Il tocco apre la Home. L'id in coda serve solo al dedup: un «Riprova» con lo
// stesso id salta chi ha già la riga. Un id malformato = nessun invio.
export function routeAvviso(id: unknown): string | null {
  return typeof id === 'string' && /^[a-z0-9]{6,40}$/.test(id) ? `/?avviso=${id}` : null
}

// Chi riceve: gli atleti non eliminati più tutto lo staff, senza l'account
// nascosto del coach e senza chi ha già la notifica di questo avviso.
export function destinatariAvviso(
  atleti: { id: string; deleted_at: number | null }[],
  opz: { staff: string[]; coachingId: string; giaNotificati: string[] },
): string[] {
  const fuori = new Set([...opz.giaNotificati, opz.coachingId])
  const tutti = new Set<string>()
  for (const a of atleti) if (!a.deleted_at) tutti.add(a.id)
  for (const id of opz.staff) tutti.add(id)
  return [...tutti].filter((id) => !fuori.has(id))
}
