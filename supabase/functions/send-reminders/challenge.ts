// «PUSHFIT CHALLENGE»: la notifica agli admin per un tempo sospetto (modo
// `challenge_sospetto` di send-reminders, 14/12/2026). Niente Deno e niente URL
// esterni: è importata anche dai test (vitest). Il client del database e
// l'invio delle push si passano da fuori.
//
// La chiede l'atleta stesso subito dopo `challenge_salva` (solo se il risultato è
// `nuovo` e `sospetto`): la funzione rilegge tutto dal database e manda SOLO se il
// risultato è davvero sospetto e di chi chiama. Va agli admin di `staff`, mai al
// coach della persona e mai al demo (l'account del revisore Apple).

export const TITOLO_SOSPETTO = 'Tempo da controllare'
export const ROUTE_SOSPETTO = '/challenge/staff'
const EMAIL_DEMO = 'demo@fleofit.it'

// Copia di `formatTempoChallenge` di src/lib/challenge.js (il server non importa
// da src/): m:ss.d, i decimi si troncano. Un test confronta le due.
export function formatTempo(ms: unknown): string {
  const decimi = Math.floor(Math.max(0, Number(ms) || 0) / 100)
  const d = decimi % 10
  const s = Math.floor(decimi / 10) % 60
  const m = Math.floor(decimi / 600) % 60
  const h = Math.floor(decimi / 36000)
  const ss = String(s).padStart(2, '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}.${d}`
  return `${m}:${ss}.${d}`
}

export function testoSospetto(
  { nome, tempoMs, sesso }: { nome: string; tempoMs: number; sesso: string },
): { titolo: string; corpo: string } {
  const categoria = sesso === 'donna' ? 'Donne' : 'Uomini'
  return { titolo: TITOLO_SOSPETTO, corpo: `${nome}: ${formatTempo(tempoMs)} alla PUSHFIT CHALLENGE (${categoria})` }
}

const tabellaAssente = (error: any) => error?.code === '42P01' || error?.code === 'PGRST205'
const normalizza = (e: string | null | undefined) => (e || '').trim().toLowerCase()

/** Gli id degli admin di `staff`, senza il demo. Lancia se l'Auth non risponde. */
export async function adminDaAvvisare(db: any): Promise<string[]> {
  const { data, error } = await db.from('staff').select('email, ruolo').eq('ruolo', 'admin')
  if (error) throw error
  const email = new Set<string>(
    (data || []).map((r: any) => normalizza(r.email)).filter((e: string) => e && e !== EMAIL_DEMO),
  )
  const ids: string[] = []
  let page = 1
  while (true) {
    const { data: res, error: err } = await db.auth.admin.listUsers({ page, perPage: 50 })
    if (err) throw err
    const utenti = res?.users || []
    for (const u of utenti) if (email.has(normalizza(u.email))) ids.push(u.id)
    if (utenti.length < 50) break
    page++
  }
  return ids
}

export type EsitoSospetto = 'inviata' | 'non_sospetto' | 'non_tuo'

/**
 * `invia(destinatari, titolo, corpo, route, idPerUtente)` manda le push: lo
 * passa index.ts (che ha `sendPush`). Tabelle assenti (migrazione non applicata)
 * = 'non_sospetto', senza errore e senza inviare niente.
 */
export async function notificaSospetto(
  db: any,
  risultatoId: string,
  chiamanteId: string | null | undefined,
  invia: (destinatari: string[], titolo: string, corpo: string, route: string, idPerUtente: Map<string, string>) => Promise<unknown>,
): Promise<EsitoSospetto> {
  const { data: r, error } = await db.from('challenge_risultati')
    .select('id, utente_id, tempo_ms, sesso, sospetto').eq('id', risultatoId).maybeSingle()
  if (error) {
    if (tabellaAssente(error)) return 'non_sospetto'
    throw error
  }
  if (!r || !chiamanteId || r.utente_id !== chiamanteId) return 'non_tuo'
  if (r.sospetto !== true) return 'non_sospetto'

  const { data: persona } = await db.from('athletes').select('name, surname').eq('id', r.utente_id).maybeSingle()
  const nome = `${persona?.name ?? ''} ${persona?.surname ?? ''}`.trim() || 'Un atleta'
  const { titolo, corpo } = testoSospetto({ nome, tempoMs: r.tempo_ms, sesso: r.sesso })

  const admin = await adminDaAvvisare(db)
  if (admin.length === 0) return 'inviata'
  const { data: righe, error: dbErr } = await db.from('notifications').insert(
    admin.map((user_id) => ({ user_id, title: titolo, message: corpo, route: ROUTE_SOSPETTO })),
  ).select()
  if (dbErr) throw dbErr
  const idPerUtente = new Map<string, string>((righe || []).map((n: any) => [n.user_id, n.id]))
  await invia(admin, titolo, corpo, ROUTE_SOSPETTO, idPerUtente)
  return 'inviata'
}
