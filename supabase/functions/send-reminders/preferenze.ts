// Le notifiche per categoria (21/12/2026). La scelta sta nei metadati
// dell'account (`user_metadata.notifiche`), come il consenso: nessuna tabella
// né colonna nuova. Copia di `src/lib/preferenzeNotifiche.js` (il server non
// importa da src/): un test confronta le due.
//
// - `promemoria`: mattina e sera all'atleta. Spenti = nessuna notifica, nemmeno
//   nella campanella (un promemoria passato non serve a niente).
// - `dal_coach`: nuovi allenamenti, spostamenti, note vocali, messaggi. Spenti =
//   niente push, ma la riga nella campanella resta.
// - `allenamenti` (coach): 'riepilogo' la sera (riepilogoCoach.ts) o 'subito',
//   una push per ogni allenamento fatto o libero come prima del 21/12/2026.
// Senza scelta, o con un valore che non si riconosce: tutto acceso, riepilogo.

export type Preferenze = { promemoria: boolean; dal_coach: boolean; allenamenti: 'riepilogo' | 'subito' }
export type Categoria = 'promemoria' | 'dal_coach'

export const PREFERENZE_INIZIALI: Preferenze = { promemoria: true, dal_coach: true, allenamenti: 'riepilogo' }

export function leggiPreferenze(meta: any): Preferenze {
  const n = meta?.notifiche
  return {
    promemoria: n?.promemoria !== false,
    dal_coach: n?.dal_coach !== false,
    allenamenti: n?.allenamenti === 'subito' ? 'subito' : 'riepilogo',
  }
}

export const vuolePush = (p: Preferenze | undefined, categoria: Categoria) => (p ?? PREFERENZE_INIZIALI)[categoria] !== false

/**
 * Le preferenze di più persone, a gruppi di 20 letture. Chi non si legge ha le
 * iniziali: un guasto dell'Auth non deve zittire le notifiche.
 */
export async function preferenzeDi(db: any, ids: string[]): Promise<Map<string, Preferenze>> {
  const fuori = new Map<string, Preferenze>()
  const unici = [...new Set(ids.filter(Boolean))]
  for (let i = 0; i < unici.length; i += 20) {
    await Promise.all(unici.slice(i, i + 20).map(async (id) => {
      try {
        const { data } = await db.auth.admin.getUserById(id)
        fuori.set(id, leggiPreferenze(data?.user?.user_metadata))
      } catch {
        fuori.set(id, PREFERENZE_INIZIALI)
      }
    }))
  }
  return fuori
}
