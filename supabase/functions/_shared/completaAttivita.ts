// Il completamento da un'attività dell'orologio, uguale per Garmin e Apple Watch:
// completa il workout assegnato quel giorno, o crea l'allenamento libero, o
// lascia la voce grigia. Le regole sono quelle di abbinaGarmin.ts, senza copie.
// Cambia solo da dove viene l'attività (`Fonte`): la tabella, la sua chiave,
// il segno nelle `sections` del libero e il nome nelle notifiche.
// Spostato da garmin-webhook/attivita.ts il 03/12/2026 (Apple Watch, tappa 1).
//
// 🔒 Nei log solo id e conteggi: mai tipo, durate o numeri.

import { scegliAbbinamento, diventaLibero, titoloLibero, minutiMinimi, type Candidato } from "./abbinaGarmin.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

export type Fonte = {
  tabella: 'garmin_attivita' | 'apple_attivita';
  chiave: 'garmin_id' | 'apple_id';
  nome: 'Garmin' | 'Apple Watch';
  segno: 'daGarmin' | 'daApple';
  modoAtleta: 'garmin_registrato';
};

export const FONTE_GARMIN: Fonte = {
  tabella: 'garmin_attivita', chiave: 'garmin_id', nome: 'Garmin', segno: 'daGarmin', modoAtleta: 'garmin_registrato',
};
export const FONTE_APPLE: Fonte = {
  tabella: 'apple_attivita', chiave: 'apple_id', nome: 'Apple Watch', segno: 'daApple', modoAtleta: 'garmin_registrato',
};

/** Le tabelle dove un'assegnazione può avere la sua attività (`haAttivita`). */
const TABELLE_ATTIVITA = [FONTE_GARMIN.tabella, FONTE_APPLE.tabella] as const;

/** La tabella non c'è ancora (migrazione non applicata): vale «nessuna riga». */
const tabellaAssente = (e: { code?: string } | null | undefined) => e?.code === '42P01' || e?.code === 'PGRST205';

/** I minuti stimati del workout (`sections.durataStimata`, scritto dal builder); null sui workout vecchi. */
const durataStimata = (sections: Record<string, unknown> | null | undefined): number | null => {
  const v = sections?.durataStimata;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
};

/** Chiama send-reminders con la service role; un errore si logga e basta (non annulla il completamento). */
async function avvisa(fonte: Fonte, corpo: Record<string, unknown>, cosa: string, id: string): Promise<void> {
  try {
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-reminders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...corpo, fonte: fonte.nome }),
    });
    await r.body?.cancel().catch(() => {});
    if (!r.ok) console.error(`${fonte.tabella}: notifica ${cosa} per ${id} non mandata (HTTP ${r.status})`);
  } catch (e) {
    console.error(`${fonte.tabella}: notifica ${cosa} per ${id} non mandata:`, (e as Error).message);
  }
}

/** Gli id, fra quelli dati, delle assegnazioni che hanno già un'attività, in qualunque tabella. */
async function conAttivitaLegata(admin: Admin, ids: string[]): Promise<Set<string>> {
  const conAttivita = new Set<string>();
  if (!ids.length) return conAttivita;
  for (const tabella of TABELLE_ATTIVITA) {
    const { data: legate, error: eLeg } = await admin.from(tabella)
      .select('athlete_workout_id').in('athlete_workout_id', ids);
    if (eLeg) {
      if (tabellaAssente(eLeg)) continue;
      throw new Error(`attività legate non lette (${tabella}): ${eLeg.message}`);
    }
    for (const l of (legate ?? []) as { athlete_workout_id: string }[]) conAttivita.add(l.athlete_workout_id);
  }
  return conAttivita;
}

/**
 * Dopo il salvataggio: completa un workout assegnato, o crea l'allenamento
 * libero, o lascia la voce grigia. La usano il Push di Garmin, `rivalutaSalvate`
 * (il recupero dall'app) e l'Apple Watch: legge tutto dalla riga salvata.
 */
export async function decidi(
  admin: Admin, fonte: Fonte, coll: { athleteId: string; collegatoAt: string | null },
  atleta: { name?: string; surname?: string }, id: string, inizio: string,
): Promise<'salvata' | 'completata' | 'creata'> {
  if (!coll.collegatoAt) return 'salvata';
  // Il backfill (prima del collegamento) non completa mai: si risparmiano due letture.
  // L'autorità resta scegliAbbinamento, che fa lo stesso controllo.
  if (Date.parse(inizio) < Date.parse(coll.collegatoAt)) return 'salvata';

  // Riletta: abbinamento e athlete_workout_id sono quelli veri della riga.
  const { data: riga, error: eRiga } = await admin.from(fonte.tabella)
    .select('giorno, tipo, durata_s, inizio, abbinamento, athlete_workout_id')
    .eq(fonte.chiave, id).eq('athlete_id', coll.athleteId).maybeSingle();
  if (eRiga || !riga) throw new Error(`riga non riletta: ${eRiga?.message ?? 'assente'}`);

  const { data: righe, error: eCand } = await admin.from('athlete_workouts')
    .select('id, status, completed_date, workout_id, workouts(title, sections)')
    .eq('athlete_id', coll.athleteId).eq('completed_date', riga.giorno);
  if (eCand) throw new Error(`candidati non letti: ${eCand.message}`);

  // deno-lint-ignore no-explicit-any
  const assegnazioni = (righe ?? []) as any[];
  const candidati: Candidato[] = assegnazioni.map((r) => ({
    id: r.id,
    giorno: r.completed_date,
    categoria: typeof r.workouts?.sections?.category === 'string' ? r.workouts.sections.category : null,
    completato: r.status === 'completed',
    durataStimataMin: durataStimata(r.workouts?.sections),
  }));

  const regole = {
    attivita: riga, collegatoAt: coll.collegatoAt, adesso: new Date().toISOString(),
    // Solo per le prove: GARMIN_MINUTI_MINIMI abbassa i 10 minuti (abbinaGarmin.ts).
    minutiMinimi: minutiMinimi(Deno.env.get('GARMIN_MINUTI_MINIMI')),
  };
  const scelto = scegliAbbinamento({ ...regole, candidati });
  const athleteName = [atleta.name, atleta.surname].filter(Boolean).join(' ') || 'Atleta';
  if (!scelto) {
    // Le assegnazioni che hanno già la loro attività (la corsa del mattino non
    // ferma la bici della sera), di Garmin o dell'Apple Watch: una lettura per
    // tabella, sugli id del giorno.
    const conAttivita = await conAttivitaLegata(admin, assegnazioni.map((r) => r.id));
    const conLegate = candidati.map((c) => ({ ...c, haAttivita: conAttivita.has(c.id) }));
    if (!diventaLibero({ ...regole, candidati: conLegate })) return 'salvata';
    const titoli = assegnazioni.map((r) => r.workouts?.title).filter(Boolean);
    return await creaLibero(admin, fonte, id, coll.athleteId, athleteName, riga, titoli);
  }

  // Solo se ancora da fare (Review Focus 4): un update che non tocca niente =
  // l'atleta l'ha già segnato, o un altro Push è arrivato prima. Nessuna notifica.
  // Solo lo stato, come «Segna come completato» dell'app: RPE e note restano vuoti,
  // completed_date è il giorno programmato e non si tocca.
  const { data: toccate, error: eUp } = await admin.from('athlete_workouts')
    .update({ status: 'completed' }).eq('id', scelto).neq('status', 'completed').select('id');
  if (eUp) throw new Error(`completamento: ${eUp.message}`);
  if (!toccate?.length) return 'salvata';

  const { data: abbinate, error: eAbb } = await admin.from(fonte.tabella)
    .update({ athlete_workout_id: scelto, abbinamento: 'auto' })
    .eq(fonte.chiave, id).is('athlete_workout_id', null).is('abbinamento', null)
    .select(fonte.chiave);
  if (eAbb) console.error(`${fonte.tabella}: ${scelto} completato ma abbinamento non salvato:`, eAbb.message);
  else if (!abbinate?.length) console.warn(`${fonte.tabella}: attività ${id} già abbinata altrove, workout ${scelto} completato senza attività collegata`);
  console.log(`${fonte.tabella}: ${scelto} completato da un'attività ${fonte.nome}`);

  const assegnazione = assegnazioni.find((r) => r.id === scelto);
  await avvisa(fonte, {
    mode: 'coach_notification',
    action: 'completed',
    // Solo Garmin: le send-reminders vecchie leggono questo, non `fonte`.
    ...(fonte.segno === 'daGarmin' ? { daGarmin: true } : {}),
    athleteId: coll.athleteId,
    athleteName,
    workoutTitle: assegnazione?.workouts?.title || 'Workout',
    route: `/workout/${assegnazione?.workout_id}?athlete_id=${coll.athleteId}`,
  }, 'al coach', scelto);
  await avvisa(fonte, { mode: fonte.modoAtleta, athlete_workout_id: scelto }, "all'atleta", scelto);
  return 'completata';
}

/**
 * L'allenamento libero dall'orologio: un Custom completato, come l'«Aggiungi
 * allenamento libero» della Home, con `sections.daGarmin` o `sections.daApple`
 * (la scheda non offre «Non era questo allenamento»: si cancella come ogni libero).
 * Prima si PRENDE l'attività (`abbinamento = 'auto'` solo se ancora libera):
 * due arrivi della stessa attività non creano due allenamenti.
 * Se workout o assegnazione non nascono, si torna indietro e l'attività resta
 * voce grigia; l'arrivo dopo ci riprova.
 */
async function creaLibero(
  admin: Admin, fonte: Fonte, id: string, athleteId: string, athleteName: string,
  riga: { giorno: string; tipo: string }, titoli: string[],
): Promise<'creata' | 'salvata'> {
  const { data: presa, error: ePresa } = await admin.from(fonte.tabella)
    .update({ abbinamento: 'auto' })
    .eq(fonte.chiave, id).eq('athlete_id', athleteId)
    .is('athlete_workout_id', null).is('abbinamento', null)
    .select(fonte.chiave);
  if (ePresa) throw new Error(`attività non presa: ${ePresa.message}`);
  if (!presa?.length) return 'salvata';

  const title = titoloLibero(riga.tipo, riga.giorno, titoli, fonte.nome);
  let workoutId: string | null = null;
  let awId: string | null = null;
  try {
    const { data: w, error: eW } = await admin.from('workouts').insert({
      title,
      date: riga.giorno,
      sections: { category: 'Custom', isAutonomous: true, [fonte.segno]: true },
      creato_da: athleteId, // come se l'avesse aggiunto l'atleta: la policy di lettura passa da lì
    }).select('id').single();
    if (eW) throw new Error(`workout: ${eW.message}`);
    workoutId = w.id;
    const { data: aw, error: eAw } = await admin.from('athlete_workouts').insert({
      athlete_id: athleteId, workout_id: workoutId, completed_date: riga.giorno, status: 'completed', notes: '',
    }).select('id').single();
    if (eAw) throw new Error(`assegnazione: ${eAw.message}`);
    awId = aw.id;
    const { error: eLega } = await admin.from(fonte.tabella)
      .update({ athlete_workout_id: aw.id }).eq(fonte.chiave, id).eq('athlete_id', athleteId);
    if (eLega) throw new Error(`attività non legata: ${eLega.message}`);
    console.log(`${fonte.tabella}: attività ${id} diventata l'allenamento libero ${aw.id}`);

    await avvisa(fonte, {
      mode: 'coach_notification',
      action: 'custom_workout',
      athleteId,
      athleteName,
      workoutTitle: title,
      route: `/workout/${workoutId}?athlete_id=${athleteId}`,
    }, 'al coach', aw.id);
    await avvisa(fonte, { mode: fonte.modoAtleta, athlete_workout_id: aw.id }, "all'atleta", aw.id);
    return 'creata';
  } catch (e) {
    // Indietro: assegnazione, workout e la presa dell'attività.
    if (awId) await admin.from('athlete_workouts').delete().eq('id', awId);
    if (workoutId) await admin.from('workouts').delete().eq('id', workoutId);
    await admin.from(fonte.tabella).update({ abbinamento: null, athlete_workout_id: null })
      .eq(fonte.chiave, id).eq('athlete_id', athleteId);
    throw e;
  }
}
