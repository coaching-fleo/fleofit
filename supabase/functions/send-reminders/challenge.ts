// «PUSHFIT CHALLENGE»: la notifica agli admin per un tempo sospetto (modo
// `challenge_sospetto` di send-reminders, 14/12/2026). Niente Deno e niente URL
// esterni: è importata anche dai test (vitest). Il client del database e
// l'invio delle push si passano da fuori.
//
// La chiede l'atleta stesso dopo OGNI `challenge_salva` sospetto (anche non
// `nuovo`: la risposta del primo salvataggio può essersi persa): la funzione
// rilegge tutto dal database e manda SOLO se il risultato è davvero sospetto e di
// chi chiama, e UNA volta sola: prima di mandare segna `avvisato_il` con un update
// «where avvisato_il is null», e se la riga non torna l'ha già segnata un'altra
// richiesta. Va agli admin di `staff`, mai al coach della persona e mai al demo
// (l'account del revisore Apple).

export const TITOLO_SOSPETTO = 'Tempo da controllare'
export const ROUTE_SOSPETTO = '/challenge/staff'
const EMAIL_DEMO = 'demo@fleofit.it'

// Copia di `formatTempoChallenge` di src/lib/challenge.js (il server non importa
// da src/): m:ss.cc, i centesimi si troncano. Un test confronta le due.
export function formatTempo(ms: unknown): string {
  const centesimi = Math.floor(Math.max(0, Number(ms) || 0) / 10)
  const c = String(centesimi % 100).padStart(2, '0')
  const s = Math.floor(centesimi / 100) % 60
  const m = Math.floor(centesimi / 6000) % 60
  const h = Math.floor(centesimi / 360000)
  const ss = String(s).padStart(2, '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}.${c}`
  return `${m}:${ss}.${c}`
}

export function testoSospetto(
  { nome, tempoMs, sesso }: { nome: string; tempoMs: number; sesso: string },
): { titolo: string; corpo: string } {
  const categoria = sesso === 'donna' ? 'Donne' : 'Uomini'
  return { titolo: TITOLO_SOSPETTO, corpo: `${nome}: ${formatTempo(tempoMs)} alla PUSHFIT CHALLENGE (${categoria})` }
}

const tabellaAssente = (error: any) => error?.code === '42P01' || error?.code === 'PGRST205'
// La colonna avvisato_il che non c'è (un database con la migrazione di prima).
const colonnaAssente = (error: { code?: string } | null) => error?.code === '42703' || error?.code === 'PGRST204'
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

export type EsitoSospetto = 'inviata' | 'non_sospetto' | 'non_tuo' | 'gia_avvisato'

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
  const leggi = (colonne: string) => db.from('challenge_risultati').select(colonne).eq('id', risultatoId).maybeSingle()
  let { data: r, error } = await leggi('id, utente_id, tempo_ms, sesso, sospetto, condotto_da, nome_libero')
  // Migrazione delle prove condotte non ancora applicata: si legge come prima.
  if (error && colonnaAssente(error)) ({ data: r, error } = await leggi('id, utente_id, tempo_ms, sesso, sospetto'))
  if (error) {
    if (tabellaAssente(error)) return 'non_sospetto'
    throw error
  }
  // Il tempo lo avvisa chi l'ha fatto, o chi ha condotto la prova per lui.
  if (!r || !chiamanteId || (r.utente_id !== chiamanteId && r.condotto_da !== chiamanteId)) return 'non_tuo'
  if (r.sospetto !== true) return 'non_sospetto'

  // Ospite col nome scritto al volo: utente_id è null e il nome sta in nome_libero.
  let nome = 'Un atleta'
  if (r.utente_id) {
    const { data: persona } = await db.from('athletes').select('name, surname').eq('id', r.utente_id).maybeSingle()
    nome = `${persona?.name ?? ''} ${persona?.surname ?? ''}`.trim() || nome
  } else if (typeof r.nome_libero === 'string' && r.nome_libero.trim()) {
    nome = r.nome_libero.trim()
  }
  const { titolo, corpo } = testoSospetto({ nome, tempoMs: r.tempo_ms, sesso: r.sesso })

  const admin = await adminDaAvvisare(db)
  if (admin.length === 0) return 'inviata'

  // Una volta sola: chi segna per primo manda. Il trigger della tabella lascia
  // passare il service role (nessun utente). Senza la colonna si avvisa lo stesso,
  // come prima: meglio una push doppia che un tempo sospetto mai segnalato.
  const { data: segnati, error: eSegna } = await db.from('challenge_risultati')
    .update({ avvisato_il: new Date().toISOString() })
    .eq('id', r.id).is('avvisato_il', null)
    .select('id')
  if (eSegna) {
    if (!colonnaAssente(eSegna)) throw eSegna
    console.warn('challenge_sospetto: colonna avvisato_il assente, avviso senza controllo dei doppioni')
  } else if (!segnati?.length) {
    return 'gia_avvisato'
  }

  const { data: righe, error: dbErr } = await db.from('notifications').insert(
    admin.map((user_id) => ({ user_id, title: titolo, message: corpo, route: ROUTE_SOSPETTO })),
  ).select()
  if (dbErr) throw dbErr
  const idPerUtente = new Map<string, string>((righe || []).map((n: any) => [n.user_id, n.id]))
  await invia(admin, titolo, corpo, ROUTE_SOSPETTO, idPerUtente)
  return 'inviata'
}
