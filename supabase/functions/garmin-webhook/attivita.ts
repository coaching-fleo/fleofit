// garmin-webhook · le attività del Push: si salvano in garmin_attivita e, se le
// regole lo permettono (`scegliAbbinamento`, abbinaGarmin.ts), completano il
// workout assegnato quel giorno e avvisano coach e atleta. Il completamento
// (`decidi`) sta in _shared/completaAttivita.ts, uguale per l'Apple Watch.
// Piano: docs/superpowers/plans/2026-10-28-garmin-fase-1-attivita.md (Task 5).
//
// Ogni attività ha il suo try/catch: una che fallisce non ferma le altre.
// 🔒 Nei log solo id e conteggi: mai tipo, durate, numeri o corpi di Garmin.

import type { AttivitaGarmin } from "../_shared/attivitaGarmin.ts"
import { GIORNI_MASSIMI } from "../_shared/abbinaGarmin.ts"
import { adottaDaApple, decidi, FONTE_GARMIN } from "../_shared/completaAttivita.ts"
import { scollegaAtleta } from "../_shared/garmin.ts"
import { unisciDati } from "../_shared/unisciDati.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

type Atleta = { athleteId: string; collegatoAt: string | null; stato: string };

/** Dal garmin_user_id al collegamento; null se non lo conosciamo. */
export async function collegamentoDi(admin: Admin, garminUserId: string): Promise<Atleta | null> {
  const { data, error } = await admin.from('garmin_collegamenti')
    .select('athlete_id, collegato_at, stato').eq('garmin_user_id', garminUserId).maybeSingle();
  if (error) throw new Error(`ricerca atleta: ${error.message}`);
  return data ? { athleteId: data.athlete_id, collegatoAt: data.collegato_at ?? null, stato: data.stato } : null;
}

/**
 * Salva l'attività senza MAI toccare `athlete_workout_id` e `abbinamento` di una
 * riga che esiste già (Review Focus 1 e 3): prima un insert che non fa niente
 * se c'è, poi l'update delle sole colonne che vengono da Garmin.
 *
 * `dati` si UNISCE a quello salvato (`unisciDati`): il riepilogo rimandato
 * (backfill, «sincronizza») non cancella i `dettagli` scritti dal Push
 * `activityDetails` (dettagli.ts).
 * ⚠️ Corsa nota: è lettura-modifica-scrittura, non un `dati || nuovi` atomico
 * (servirebbe una RPC, cioè una migrazione). Due Push della stessa attività
 * nello stesso istante (riepilogo e dettagli) possono ancora perdere l'uno
 * l'altro. Rimedio: il backfill `activityDetails` di `sincronizza`
 * (garmin-auth) li rimanda, e il giro dopo li rimette.
 */
async function salva(admin: Admin, athleteId: string, a: AttivitaGarmin): Promise<void> {
  const daGarmin = {
    inizio: a.inizio,
    giorno: a.giorno,
    tipo: a.tipo,
    durata_s: a.durata_s == null ? null : Math.round(a.durata_s), // la colonna è integer
    distanza_m: a.distanza_m,
    dati: a.dati,
    ricevuto_at: new Date().toISOString(),
  };
  const { error: e1 } = await admin.from('garmin_attivita')
    .upsert([{ garmin_id: a.garmin_id, athlete_id: athleteId, ...daGarmin }], { onConflict: 'garmin_id', ignoreDuplicates: true });
  if (e1) throw new Error(`insert: ${e1.message}`);
  const { data: vecchia, error: eLett } = await admin.from('garmin_attivita')
    .select('dati').eq('garmin_id', a.garmin_id).eq('athlete_id', athleteId).maybeSingle();
  if (eLett) throw new Error(`dati non letti: ${eLett.message}`);
  daGarmin.dati = unisciDati(vecchia?.dati ?? null, a.dati);
  const { error: e2 } = await admin.from('garmin_attivita').update(daGarmin).eq('garmin_id', a.garmin_id).eq('athlete_id', athleteId); // un vecchio account Garmin passato ad altri non tocca le righe del primo
  if (e2) throw new Error(`update: ${e2.message}`);
}

/** Una sola attività, dal Push al completamento. Lancia: chi chiama logga. La usa anche dettagli.ts, quando i dettagli arrivano prima del riepilogo. */
export async function gestisci(admin: Admin, a: AttivitaGarmin): Promise<'salvata' | 'completata' | 'creata' | 'saltata'> {
  const coll = await collegamentoDi(admin, a.garminUserId);
  if (!coll) { console.warn('garmin-webhook: attività di un utente Garmin sconosciuto, saltata'); return 'saltata'; }

  const { data: atleta, error: eAt } = await admin.from('athletes')
    .select('name, surname, deleted_at').eq('id', coll.athleteId).maybeSingle();
  if (eAt) throw new Error(`atleta non letto: ${eAt.message}`);

  // Atleta eliminato (o sparito): niente si salva e il collegamento si chiude
  // (Review Focus 5, recupera l'avviso del trigger che si fosse perso in Fase 0).
  if (!atleta || atleta.deleted_at != null) {
    console.warn(`garmin-webhook: attività di un atleta eliminato (${coll.athleteId}), scollego`);
    await scollegaAtleta(admin, coll.athleteId, 'eliminato');
    return 'saltata';
  }
  if (coll.stato !== 'attivo') {
    console.warn(`garmin-webhook: attività di ${coll.athleteId} con collegamento non attivo, saltata`);
    return 'saltata';
  }

  await salva(admin, coll.athleteId, a);
  // La stessa seduta registrata anche dall'Apple Watch (spec §5.4): se la Apple
  // aveva già deciso, la Garmin ne prende il posto e non si decide di nuovo.
  // Un errore sul lato Apple non deve fermare la decisione di Garmin: si logga (solo id) e si prosegue.
  try {
    if (await adottaDaApple(admin, coll.athleteId, a.garmin_id, a.inizio) === 'adottata') return 'salvata';
  } catch (e) {
    console.error(`garmin-webhook: lato Apple non letto per ${coll.athleteId}/${a.garmin_id}: ${e instanceof Error ? e.message : 'errore'}`);
  }
  return await decidi(admin, FONTE_GARMIN, coll, atleta, a.garmin_id, a.inizio);
}

/**
 * Il recupero chiesto dall'app (`sincronizza` di garmin-auth): le attività già
 * SALVATE degli ultimi GIORNI_MASSIMI giorni, ancora libere e mai rifiutate,
 * ripassano da `decidi`. Serve per quelle arrivate prima di una regola nuova
 * (il 04/11/2026: le voci grigie salvate prima degli allenamenti liberi) o
 * quando Garmin non rimanda un periodo già chiesto. Non lancia mai.
 */
export async function rivalutaSalvate(admin: Admin, athleteId: string): Promise<number> {
  let fatte = 0;
  try {
    const { data: c, error: eC } = await admin.from('garmin_collegamenti')
      .select('athlete_id, collegato_at, stato').eq('athlete_id', athleteId).maybeSingle();
    if (eC || !c || c.stato !== 'attivo') return 0;
    const coll: Atleta = { athleteId, collegatoAt: c.collegato_at ?? null, stato: c.stato };
    const { data: atleta, error: eAt } = await admin.from('athletes')
      .select('name, surname, deleted_at').eq('id', athleteId).maybeSingle();
    if (eAt || !atleta || atleta.deleted_at != null) return 0;
    const da = new Date(Date.now() - GIORNI_MASSIMI * 86400_000).toISOString();
    const { data: righe, error } = await admin.from('garmin_attivita')
      .select('garmin_id, inizio').eq('athlete_id', athleteId)
      .is('athlete_workout_id', null).is('abbinamento', null).gte('inizio', da)
      .order('inizio');
    if (error) throw new Error(error.message);
    for (const r of righe ?? []) {
      try {
        if (await decidi(admin, FONTE_GARMIN, coll, atleta, r.garmin_id, r.inizio) !== 'salvata') fatte++;
      } catch (e) {
        console.error(`garmin: rivalutazione di ${r.garmin_id} non riuscita:`, (e as Error).message);
      }
    }
  } catch (e) {
    console.error(`garmin: rivalutazione per ${athleteId} non riuscita:`, (e as Error).message);
  }
  console.log(`garmin: rivalutate le attività di ${athleteId}, ${fatte} diventano allenamenti`);
  return fatte;
}

/** Tutte le attività di un Push, una alla volta. Non lancia mai. */
export async function gestisciAttivita(admin: Admin, attivita: AttivitaGarmin[]): Promise<void> {
  const conti = { salvata: 0, completata: 0, creata: 0, saltata: 0, errore: 0 };
  for (const a of attivita) {
    try {
      conti[await gestisci(admin, a)]++;
    } catch (e) {
      conti.errore++;
      console.error(`garmin-webhook: attività ${a.garmin_id} non gestita:`, (e as Error).message);
    }
  }
  console.log(`garmin-webhook: attività ${conti.completata} completano un workout, ${conti.creata} diventano allenamenti liberi, ${conti.salvata} solo salvate, ${conti.saltata} saltate, ${conti.errore} in errore`);
}
