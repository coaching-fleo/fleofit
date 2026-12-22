// Le notifiche per categoria (21/12/2026): la scelta della persona, nei metadati
// dell'account (`user_metadata.notifiche`), come il consenso. Il server ne ha una
// copia (`supabase/functions/send-reminders/preferenze.ts`), che un test confronta.

export const PREFERENZE_INIZIALI = { promemoria: true, dal_coach: true, allenamenti: 'riepilogo' }

/** Dai metadati dell'account: senza scelta, o con un valore strano, tutto acceso e riepilogo. */
export function leggiPreferenze(meta) {
  const n = meta?.notifiche
  return {
    promemoria: n?.promemoria !== false,
    dal_coach: n?.dal_coach !== false,
    allenamenti: n?.allenamenti === 'subito' ? 'subito' : 'riepilogo',
  }
}

/** Salva una scelta. `updateUser` sostituisce solo la chiave `notifiche`, le altre restano. */
export async function salvaPreferenza(client, meta, chiave, valore) {
  const nuove = { ...leggiPreferenze(meta), [chiave]: valore }
  const { data, error } = await client.auth.updateUser({ data: { notifiche: nuove } })
  return { preferenze: nuove, utente: data?.user ?? null, error: error ?? null }
}
