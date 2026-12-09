// garmin-webhook · i file FIT delle corse (notifica `activityFiles` dell'Activity
// API, da accendere nel portale Garmin). Dal file si prendono SOLO i giri, coi
// numeri esatti di Garmin Connect e il passo dell'allenamento a cui
// appartengono (`_shared/giriFit.ts`), e si scrivono in
// `garmin_attivita.dati.dettagli.giri` con `giri_fonte: 'fit'`. Il file non si
// salva, né le coordinate né i campioni che contiene.
//
// Regole come dettagli.ts: una voce che fallisce non ferma le altre; update
// filtrato per `garmin_id` E `athlete_id`; nessun abbinamento qui. Se la riga
// non c'è ancora (il FIT prima del riepilogo) si salta: restano i giri
// ricostruiti dai campioni. 🔒 Nei log solo id e conteggi, MAI il callbackURL.

import { conGiriFit, type FileAttivita } from "../_shared/giriFit.ts"
import { decodificaGiri } from "../_shared/fitGarmin.ts"
import { accessValido, scaricaFile } from "../_shared/garmin.ts"
import { unisciDati } from "../_shared/unisciDati.ts"
import { CORSA_GARMIN } from "../_shared/dettagliGarmin.ts"
import { collegamentoDi } from "./attivita.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

async function gestisciVoce(admin: Admin, f: FileAttivita): Promise<'salvati' | 'saltati'> {
  const coll = await collegamentoDi(admin, f.garminUserId);
  if (!coll || coll.stato !== 'attivo') return 'saltati';

  const { data: riga, error } = await admin.from('garmin_attivita')
    .select('tipo').eq('garmin_id', f.garmin_id).eq('athlete_id', coll.athleteId).maybeSingle();
  if (error) throw new Error(`riga non letta: ${error.message}`);
  // Solo corse, e solo righe che ci sono: il FIT di una bici non si scarica nemmeno.
  if (!riga || !CORSA_GARMIN.has(riga.tipo)) return 'saltati';

  const { data: tok, error: eTok } = await admin.from('garmin_collegamenti')
    .select('athlete_id, access_cifrato, refresh_cifrato, access_scade_at')
    .eq('athlete_id', coll.athleteId).maybeSingle();
  if (eTok) throw new Error(`token non letti: ${eTok.message}`);
  if (!tok) return 'saltati';
  const access = await accessValido(admin, tok);
  if (!access) return 'saltati';

  const giri = decodificaGiri(await scaricaFile(access, f.callbackURL));
  if (!giri) {
    console.warn(`garmin-webhook: FIT di ${f.garmin_id} senza giri leggibili`);
    return 'saltati';
  }

  // `dati` riletto adesso, come in dettagli.ts: il download può aver preso secondi.
  const { data: fresca, error: eF } = await admin.from('garmin_attivita')
    .select('dati').eq('garmin_id', f.garmin_id).eq('athlete_id', coll.athleteId).maybeSingle();
  if (eF) throw new Error(`riga non riletta: ${eF.message}`);
  if (!fresca) return 'saltati';
  const vecchi = (fresca.dati as Record<string, unknown> | null)?.dettagli as Record<string, unknown> | undefined;
  const { error: eU } = await admin.from('garmin_attivita')
    .update({ dati: unisciDati(fresca.dati, { dettagli: conGiriFit(vecchi, giri) }) })
    .eq('garmin_id', f.garmin_id).eq('athlete_id', coll.athleteId);
  if (eU) throw new Error(`giri non salvati: ${eU.message}`);
  console.log(`garmin-webhook: FIT di ${f.garmin_id}: ${giri.length} giri, ${giri.filter(g => g.step !== undefined).length} con il passo dell'allenamento`);
  return 'salvati';
}

/** Tutti i file di un Push, uno alla volta. Non lancia mai. */
export async function gestisciFileFit(admin: Admin, voci: FileAttivita[]): Promise<void> {
  const conti = { salvati: 0, saltati: 0, errore: 0 };
  for (const f of voci) {
    try {
      conti[await gestisciVoce(admin, f)]++;
    } catch (e) {
      conti.errore++;
      console.error(`garmin-webhook: FIT di ${f.garmin_id} non gestito:`, (e as Error).message);
    }
  }
  console.log(`garmin-webhook: file FIT ${conti.salvati} salvati, ${conti.saltati} saltati, ${conti.errore} in errore`);
}
