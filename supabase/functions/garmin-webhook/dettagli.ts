// garmin-webhook · i dettagli delle corse (Push `activityDetails`): i campioni
// ridotti a parziali, giri, serie e forma (`compattaCorsa`) si salvano in
// `garmin_attivita.dati.dettagli`, sulla riga del riepilogo. I campioni grezzi
// non si salvano mai.
//
// Se il workout abbinato è la corsa inviata all'orologio (`garmin_invii` in
// stato `inviato`, stessa firma di oggi), ci si attacca anche il programma
// passo per passo (`dettagli.programma`), da confrontare coi giri.
//
// Regole come attivita.ts: una voce che fallisce non ferma le altre; ogni
// update filtrato per `garmin_id` E `athlete_id`; l'abbinamento non si tocca
// mai qui (se la riga non c'è, la crea `gestisci`, lo stesso percorso del
// riepilogo). 🔒 Nei log solo id e conteggi.

import type { DettagliGrezzi } from "../_shared/dettagliGarmin.ts"
import { compattaCorsa, type DettagliCorsa } from "../_shared/compattaCorsa.ts"
import { programmaDaGarmin, programmaPerGiri, type PassoProgramma } from "../_shared/programmaCorsa.ts"
import { corsaVersoGarmin } from "../_shared/workoutGarmin.ts"
import { firmaWorkout } from "../_shared/garminTraining.ts"
import { unisciDati } from "../_shared/unisciDati.ts"
import { tieniGiriFit } from "../_shared/giriFit.ts"
import { collegamentoDi, gestisci } from "./attivita.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

type Riga = { dati: Record<string, unknown> | null; tipo: string | null; athlete_workout_id: string | null };

async function leggiRiga(admin: Admin, garminId: string, athleteId: string): Promise<Riga | null> {
  const { data, error } = await admin.from('garmin_attivita')
    .select('dati, tipo, athlete_workout_id')
    .eq('garmin_id', garminId).eq('athlete_id', athleteId).maybeSingle();
  if (error) throw new Error(`riga non letta: ${error.message}`);
  return data ?? null;
}

/**
 * Il programma che l'orologio ha eseguito, un passo per giro; null se il
 * workout non è stato inviato, è cambiato dopo l'invio, o i giri non tornano.
 */
async function programmaDi(
  admin: Admin, awId: string, athleteId: string, giri: number,
): Promise<PassoProgramma[] | null> {
  const { data: invio, error: eInv } = await admin.from('garmin_invii')
    .select('stato, firma').eq('athlete_workout_id', awId).eq('athlete_id', athleteId).maybeSingle();
  if (eInv) throw new Error(`invio non letto: ${eInv.message}`);
  if (!invio || invio.stato !== 'inviato' || !invio.firma) return null;

  const { data: aw, error: eAw } = await admin.from('athlete_workouts')
    .select('id, workouts(title, sections)').eq('id', awId).eq('athlete_id', athleteId).maybeSingle();
  if (eAw) throw new Error(`assegnazione non letta: ${eAw.message}`);
  // Il join a molti-a-uno arriva come oggetto; per sicurezza anche come lista (come garmin-training).
  const w = Array.isArray(aw?.workouts) ? aw.workouts[0] : aw?.workouts;
  if (!w) return null;
  const workout = corsaVersoGarmin({ title: w.title ?? '', sections: w.sections });
  if (!workout) return null;
  // Firma diversa = il coach l'ha cambiato dopo l'invio: l'orologio ha eseguito un'altra cosa.
  if (invio.firma !== await firmaWorkout(workout)) return null;
  return programmaPerGiri(programmaDaGarmin(workout), giri);
}

/** Una sola voce. Lancia: chi chiama logga. */
async function gestisciVoce(admin: Admin, v: DettagliGrezzi): Promise<'salvati' | 'saltati'> {
  const { riepilogo } = v;
  const coll = await collegamentoDi(admin, riepilogo.garminUserId);
  if (!coll || coll.stato !== 'attivo') return 'saltati';

  let riga = await leggiRiga(admin, riepilogo.garmin_id, coll.athleteId);
  if (!riga) {
    // I dettagli prima del riepilogo: la riga nasce dal riepilogo che i dettagli
    // portano con sé, per lo stesso percorso del Push `activities`.
    await gestisci(admin, riepilogo);
    riga = await leggiRiga(admin, riepilogo.garmin_id, coll.athleteId);
    if (!riga) return 'saltati'; // atleta eliminato o collegamento chiuso nel frattempo
  }

  const tipo = riga.tipo ?? riepilogo.tipo;
  const dettagli: DettagliCorsa = compattaCorsa(v.campioni, v.giri, { tapis: tipo === 'TREADMILL_RUNNING' });

  if (riga.athlete_workout_id) {
    // Il programma è un di più: se fallisce, i dettagli si salvano lo stesso.
    try {
      const programma = await programmaDi(admin, riga.athlete_workout_id, coll.athleteId, dettagli.giri.length);
      if (programma) dettagli.programma = programma;
    } catch (e) {
      console.error(`garmin-webhook: programma di ${riepilogo.garmin_id} non letto, dettagli senza programma:`, (e as Error).message);
    }
  }

  // `dati` si rilegge ADESSO, non com'era all'inizio della voce: fra le due
  // letture (programma, firma) un Push del riepilogo può averlo riscritto, e
  // la fusione partirebbe da una copia vecchia. La finestra resta, ma stretta.
  const fresca = await leggiRiga(admin, riepilogo.garmin_id, coll.athleteId);
  if (!fresca) return 'saltati'; // riga sparita nel frattempo (atleta eliminato)

  // I giri esatti del file FIT (fileFit.ts), se sono già arrivati, restano.
  const vecchi = (fresca.dati as Record<string, unknown> | null)?.dettagli as Record<string, unknown> | undefined;
  const { error } = await admin.from('garmin_attivita')
    .update({ dati: unisciDati(fresca.dati, { dettagli: tieniGiriFit(vecchi, dettagli) }) })
    .eq('garmin_id', riepilogo.garmin_id).eq('athlete_id', coll.athleteId);
  if (error) throw new Error(`dettagli non salvati: ${error.message}`);
  return 'salvati';
}

/** Tutti i dettagli di un Push, uno alla volta. Non lancia mai. */
export async function gestisciDettagli(admin: Admin, voci: DettagliGrezzi[]): Promise<void> {
  const conti = { salvati: 0, saltati: 0, errore: 0 };
  for (const v of voci) {
    try {
      conti[await gestisciVoce(admin, v)]++;
    } catch (e) {
      conti.errore++;
      console.error(`garmin-webhook: dettagli di ${v.riepilogo.garmin_id} non gestiti:`, (e as Error).message);
    }
  }
  console.log(`garmin-webhook: dettagli di corsa ${conti.salvati} salvati, ${conti.saltati} saltati, ${conti.errore} in errore`);
}
