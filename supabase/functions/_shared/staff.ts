// Chi è staff, e di chi: la parte delle Edge Function del multi-coach.
//
// Il ruolo viene dalla tabella `staff` (email → 'admin' | 'coach'); gli atleti
// di un coach da `coach_atleti`. ADMIN_EMAILS resta solo come RISERVA: se la
// tabella non risponde (non ancora creata, rete) le funzioni continuano a
// lavorare come prima, e lo stesso fa il client (`leggiRuolo` in src/lib/ruoli.js).
//
// Niente globali Deno né import da URL: il client del database si passa da
// fuori, così vitest può caricare questo file (come broadcast.ts).
import { ADMIN_EMAILS } from './admin.ts'

export type RuoloStaff = 'admin' | 'coach' | null

const normalizza = (email: string | null | undefined) => (email || '').trim().toLowerCase()

/** `'admin'`, `'coach'` o `null` (= atleta). Mai un'eccezione. */
export async function ruoloStaff(db: any, email: string | null): Promise<RuoloStaff> {
  const e = normalizza(email)
  if (!e) return null
  const riserva: RuoloStaff = ADMIN_EMAILS.includes(e) ? 'admin' : null
  try {
    const { data, error } = await db.from('staff').select('ruolo').eq('email', e).maybeSingle()
    if (error) return riserva
    return data?.ruolo === 'admin' || data?.ruolo === 'coach' ? data.ruolo : null
  } catch {
    return riserva
  }
}

/** La colonna non esiste (migrazione non applicata): Postgres 42703, o PostgREST PGRST204. */
const colonnaAssente = (error: any) => error?.code === '42703' || error?.code === 'PGRST204'

/**
 * Può usare l'IA? Admin sì; un coach solo se `staff.abilitato_il` non è vuota
 * (registrazione aperta, 09/12/2026). Non staff = no. RISERVA: SOLO la colonna
 * assente (migrazione non applicata: 42703 / PGRST204) vale sì, com'era prima.
 * Ogni altro errore vale sì solo per gli admin di ADMIN_EMAILS: un guasto non
 * deve dare l'IA a un coach non abilitato (revisione finale, M7). Mai un'eccezione.
 */
export async function staffAbilitato(db: any, email: string | null): Promise<boolean> {
  const e = normalizza(email)
  if (!e) return false
  const riserva = ADMIN_EMAILS.includes(e)
  try {
    const { data, error } = await db.from('staff').select('ruolo, abilitato_il').eq('email', e).maybeSingle()
    if (error) return colonnaAssente(error) ? true : riserva
    if (data?.ruolo !== 'admin' && data?.ruolo !== 'coach') return false
    if (data.ruolo === 'admin') return true
    return data.abilitato_il !== null
  } catch {
    return riserva
  }
}

/** La tabella non esiste (migrazione non applicata): Postgres 42P01, o PostgREST PGRST205. */
const tabellaAssente = (error: any) => error?.code === '42P01' || error?.code === 'PGRST205'

/**
 * Una colonna di `coach_atleti` filtrata per un'altra. Tabella assente = nessuno
 * (prima della migrazione nessuno ha coach). Ogni ALTRO errore LANCIA: una
 * lettura fallita non è «nessun atleta», e chi chiama decide cosa farne.
 */
async function leggiCoppie(db: any, colonna: string, filtro: string, valore: string): Promise<string[]> {
  const { data, error } = await db.from('coach_atleti').select(colonna).eq(filtro, valore)
  if (error) {
    if (tabellaAssente(error)) return []
    throw new Error(`coach_atleti: ${error.message ?? 'lettura fallita'}`)
  }
  return (data || []).map((r: any) => r[colonna])
}

/** Gli `athlete_id` seguiti da quel coach. Lancia se la lettura fallisce. */
export function atletiDi(db: any, coachId: string): Promise<string[]> {
  return leggiCoppie(db, 'athlete_id', 'coach_id', coachId)
}

/** Tutti i `coach_id` di un atleta (può averne più d'uno). Lancia se la lettura fallisce. */
export function coachDi(db: any, athleteId: string): Promise<string[]> {
  return leggiCoppie(db, 'coach_id', 'athlete_id', athleteId)
}

/**
 * Di quale atleta parla una `coach_notification`. Se chiama un ATLETA (non
 * staff, non servizio) è sempre lui: `athleteId` e la rotta del corpo si
 * ignorano, o potrebbe notificare i coach di un altro atleta a nome suo.
 * Per staff e servizio: `athleteId`, poi `?athlete_id=` della rotta.
 */
export function atletaNotificaCoach(
  body: { athleteId?: unknown; route?: unknown },
  chiamante: { id?: string | null; ruoloStaff?: RuoloStaff; servizio?: boolean },
): string | null {
  if (!chiamante.ruoloStaff && !chiamante.servizio) return chiamante.id ?? null
  if (typeof body.athleteId === 'string' && body.athleteId) return body.athleteId
  if (typeof body.route === 'string') {
    return new URLSearchParams(body.route.split('?')[1] || '').get('athlete_id')
  }
  return null
}

/**
 * Un coach agisce solo su un atleta suo (in `suoi`) o su sé stesso (si assegna
 * un workout da solo). `athleteId` vuoto = no. Admin e servizio non passano da qui.
 */
export function coachPuoSuAtleta(coachId: string | null | undefined, athleteId: string | null | undefined, suoi: string[]): boolean {
  if (!athleteId) return false
  return athleteId === coachId || suoi.includes(athleteId)
}

/**
 * La notifica di quest'atleta, se non ha coach, NON deve ripiegare sugli admin?
 * Lo dice la RPC `niente_ripiego_admin` del database, che guarda di CHI è
 * l'atleta (ri-revisione finale, I-a, 10/12/2026): un atleta libero, uno dello
 * staff che non è admin (anche quando chiama il servizio: Garmin, Apple Watch),
 * un membro di un centro il cui titolare non è admin. Una sola chiamata.
 * Errore o RPC assente (migrazione non applicata) = no, il ripiego di prima.
 * Mai un'eccezione.
 */
export async function nienteRipiegoAdmin(db: any, athleteId: string | null): Promise<boolean> {
  if (!athleteId) return false
  try {
    const { data, error } = await db.rpc('niente_ripiego_admin', { p_atleta: athleteId })
    return !error && data === true
  } catch {
    return false
  }
}

/**
 * `morning`/`evening` (i promemoria del cron) scrivono a TUTTI gli atleti: li fa
 * partire solo un admin vero, il token di servizio (pg_cron) o il segreto del
 * cron. Un coach no: con la registrazione aperta chiunque diventa coach con una
 * RPC, e potrebbe mandare push a tutta la piattaforma (revisione finale, C1).
 */
export function puoModoCron(chiamante: { ruoloStaff?: RuoloStaff; servizio?: boolean }, daCron: boolean): boolean {
  return !!chiamante.servizio || daCron || chiamante.ruoloStaff === 'admin'
}

/**
 * La notifica al coach NON ripiega sugli admin quando lo dice il database
 * (`nienteRipiegoAdmin`, deciso da chi è l'atleta) e, anche se la RPC non
 * risponde, per un coach (non admin) che notifica di sé stesso: un coach
 * iscritto da solo non ha coach, e il ripiego mandava agli admin una push col
 * testo scelto da lui (revisione finale, I2). La ricevono solo i suoi coach.
 */
export function senzaRipiegoAdmin(
  niente: boolean,
  chiamante: { id?: string | null; ruoloStaff?: RuoloStaff; servizio?: boolean },
  athleteId: string | null,
): boolean {
  if (niente) return true
  return chiamante.ruoloStaff === 'coach' && !chiamante.servizio && !!athleteId && athleteId === chiamante.id
}

/** Chi riceve la notifica «un atleta ha fatto qualcosa»: i suoi coach, e se non ne ha gli admin. */
export function destinatariNotificaCoach(coachIds: string[], adminIds: string[], atletaId: string | null = null, senzaAdmin = false): string[] {
  // Un atleta senza coach che non è «degli admin» (libero, staff non admin,
  // membro di un centro aperto da altri: `senzaRipiegoAdmin`) non è di nessuno:
  // non si avvisano gli admin al posto del coach che non c'è. Gli admin lo
  // vedono (10/12/2026), ma vedere non è essere avvisati.
  if (senzaAdmin && coachIds.length === 0) return []
  // Mai a chi si è allenato (18/11/2026): il coach che si allena anche lui, con
  // Garmin che completa da solo, si sarebbe avvisato di sé stesso.
  return (coachIds.length > 0 ? coachIds : adminIds).filter(id => id !== atletaId)
}

/**
 * Gli id (auth.users) dei membri dello staff, scorrendo la lista di Supabase
 * Auth. Sostituisce `trovaIdAdmin`. Se `staff` non risponde ripiega su
 * ADMIN_EMAILS. Se listUsers fallisce lancia, come prima: chi chiama decide.
 */
export async function idStaff(db: any): Promise<{ tutti: string[]; admin: string[] }> {
  let ruoli: Map<string, string> | null = null;
  try {
    const { data, error } = await db.from('staff').select('email, ruolo')
    if (!error && data) ruoli = new Map(data.map((r: any) => [normalizza(r.email), r.ruolo]))
  } catch { /* ripiego sotto */ }

  const tutti: string[] = []
  const admin: string[] = []
  let page = 1
  while (true) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 50 })
    if (error) throw error
    const users = data?.users || []
    for (const u of users) {
      const e = normalizza(u.email)
      if (!e) continue
      const ruolo = ruoli ? ruoli.get(e) : (ADMIN_EMAILS.includes(e) ? 'admin' : undefined)
      if (ruolo !== 'admin' && ruolo !== 'coach') continue
      tutti.push(u.id)
      if (ruolo === 'admin') admin.push(u.id)
    }
    if (users.length < 50) break
    page++
  }
  return { tutti, admin }
}

/** «Nome Cognome» da una riga `athletes`, o `null` se è vuota. */
export function nomeCompleto(riga: { name?: string | null; surname?: string | null } | null | undefined): string | null {
  const nome = `${(riga?.name || '').trim()} ${(riga?.surname || '').trim()}`.trim()
  return nome || null
}

/**
 * Il nome di una persona (atleta o staff) dalla sua riga `athletes`: anche lo
 * staff ne ha una, è la sua scheda (lo stesso che fa `elenco_staff`). Se manca,
 * i metadati dell'account. `null` se non si trova niente: mai un'eccezione.
 */
export async function nomeDi(db: any, userId: string): Promise<string | null> {
  try {
    const { data } = await db.from('athletes').select('name, surname').eq('id', userId).maybeSingle()
    const daScheda = nomeCompleto(data)
    if (daScheda) return daScheda
  } catch { /* si prova coi metadati */ }
  try {
    const { data } = await db.auth.admin.getUserById(userId)
    const meta = data?.user?.user_metadata || {}
    return nomeCompleto({ name: meta.first_name, surname: meta.last_name })
  } catch {
    return null
  }
}

/**
 * Il coach da nominare all'atleta («Mario Rossi ti segue da oggi»): il PRIMO
 * assegnato, se ne ha più d'uno. `null` se non ne ha o la lettura fallisce.
 */
export async function primoCoachDi(db: any, athleteId: string): Promise<string | null> {
  const { data, error } = await db.from('coach_atleti')
    .select('coach_id, creato_at').eq('athlete_id', athleteId)
  if (error || !data?.length) return null
  const ordinati = [...data].sort((a: any, b: any) => String(a.creato_at).localeCompare(String(b.creato_at)))
  return ordinati[0].coach_id ?? null
}
