// Il completamento da un'attività dell'orologio, uguale per Garmin e Apple Watch:
// completa il workout assegnato quel giorno, o crea l'allenamento libero, o
// lascia la voce grigia. Le regole sono quelle di abbinaGarmin.ts, senza copie.
// Cambia solo da dove viene l'attività (`Fonte`): la tabella, la sua chiave,
// il segno nelle `sections` del libero e il nome nelle notifiche.
// Spostato da garmin-webhook/attivita.ts il 03/12/2026 (Apple Watch, tappa 1).
//
// 🔒 Nei log solo id e conteggi: mai tipo, durate o numeri.

import { scegliAbbinamento, diventaLibero, titoloLibero, minutiMinimi, type Candidato } from "./abbinaGarmin.ts"
import { MINUTI_DOPPIONE, stessaSeduta } from "./appleWatch.ts"
import { unisciDati } from "./unisciDati.ts"
import { abbinaChallenge } from "./challengeOrologio.ts"
import { conAttivitaLegata, tabellaAssente } from "./attivitaLegate.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

export type Fonte = {
  /** L'id minuscolo dell'orologio, quello che sta in `challenge_risultati.fonte_orologio`. */
  id: 'garmin' | 'apple';
  tabella: 'garmin_attivita' | 'apple_attivita';
  chiave: 'garmin_id' | 'apple_id';
  nome: 'Garmin' | 'Apple Watch';
  segno: 'daGarmin' | 'daApple';
  modoAtleta: 'garmin_registrato';
};

export const FONTE_GARMIN: Fonte = {
  id: 'garmin', tabella: 'garmin_attivita', chiave: 'garmin_id', nome: 'Garmin', segno: 'daGarmin', modoAtleta: 'garmin_registrato',
};
export const FONTE_APPLE: Fonte = {
  id: 'apple', tabella: 'apple_attivita', chiave: 'apple_id', nome: 'Apple Watch', segno: 'daApple', modoAtleta: 'garmin_registrato',
};

/** I minuti stimati del workout (`sections.durataStimata`, scritto dal builder); null sui workout vecchi. */
const durataStimata = (sections: Record<string, unknown> | null | undefined): number | null => {
  const v = sections?.durataStimata;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
};

// Il massimo delle ruote dell'app (`MINUTI_MASSIMI` di src/lib/durataLibera.js).
const MINUTI_MASSIMI = 779;

/**
 * La durata vera dell'orologio per `sections.durataMin` di un libero: senza,
 * l'app mostrerebbe «Durata stimata ≈45′ · Correggi» (src/lib/durataLibera.js).
 */
const durataLibero = (secondi: number | null): { durataMin?: number } => {
  const min = Math.round((secondi ?? 0) / 60);
  return min >= 1 && min <= MINUTI_MASSIMI ? { durataMin: min } : {};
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

  // La challenge: il tempo dell'orologio sta accanto al risultato, il workout non si tocca.
  // 'aspetta': c'è un tentativo senza risultato (il telefono non ha ancora salvato):
  // l'attività resta libera; la lega una rivalutazione successiva, se ne gira una dopo il salvataggio (non è garantito).
  if ((await abbinaChallenge(admin, fonte, coll.athleteId, id, riga)) !== 'no') return 'salvata';

  const { data: righe, error: eCand } = await admin.from('athlete_workouts')
    .select('id, status, completed_date, workout_id, workouts(title, sections)')
    .eq('athlete_id', coll.athleteId).eq('completed_date', riga.giorno);
  if (eCand) throw new Error(`candidati non letti: ${eCand.message}`);

  // I tentativi della challenge ancora da fare non passano dal percorso normale:
  // se non sono l'attività di questa riga li gestisce abbinaChallenge, e uno
  // abbandonato non deve né completarsi né far annullare un libero. Quelli già
  // completati restano: scegliAbbinamento non li sceglie e bloccano il libero
  // (un'attività della challenge non combaciata non deve diventare «da Garmin»).
  // deno-lint-ignore no-explicit-any
  const assegnazioni = ((righe ?? []) as any[]).filter((r) => !(r.workouts?.sections?.challenge && r.status !== 'completed'));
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
  riga: { giorno: string; tipo: string; durata_s: number | null }, titoli: string[],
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
      sections: { category: 'Custom', isAutonomous: true, [fonte.segno]: true, ...durataLibero(riga.durata_s) },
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

// ── Doppioni nei due versi (spec §5.4) ─────────────────────────────────────
// Due orologi che registrano la STESSA seduta (inizi a meno di MINUTI_DOPPIONE
// minuti, stesso atleta) danno un allenamento solo, e vince Garmin. Il criterio
// è l'orario, mai il giorno né «ha un Garmin collegato»: il Garmin la mattina e
// l'Apple Watch la sera contano tutti e due. Il segno sta in
// `apple_attivita.dati.doppioneDi` (nessuna colonna nuova); `abbinamento =
// 'atleta'` fa sì che `decidi` non tocchi più quella riga.

type RigaSeduta = {
  id: string; inizio: string; athlete_workout_id: string | null;
  abbinamento: string | null; dati: Record<string, unknown> | null;
};

/**
 * Le righe di `fonte` dello stesso atleta nella stessa seduta di `inizio`,
 * senza quelle già doppione, dalla più vicina. Tabella assente → null.
 */
async function righeStessaSeduta(
  admin: Admin, fonte: Fonte, athleteId: string, inizio: string,
): Promise<RigaSeduta[] | null> {
  const t = Date.parse(inizio);
  if (!Number.isFinite(t)) return [];
  const margine = MINUTI_DOPPIONE * 60_000;
  const { data, error } = await admin.from(fonte.tabella)
    .select(`${fonte.chiave}, inizio, athlete_workout_id, abbinamento, dati`)
    .eq('athlete_id', athleteId)
    .gte('inizio', new Date(t - margine).toISOString())
    .lte('inizio', new Date(t + margine).toISOString());
  if (error) {
    if (tabellaAssente(error)) return null;
    throw new Error(`stessa seduta non letta (${fonte.tabella}): ${error.message}`);
  }
  // deno-lint-ignore no-explicit-any
  return ((data ?? []) as any[])
    // Per sicurezza: il filtro della query è a estremi inclusi, stessaSeduta no.
    .filter((r) => typeof r.inizio === 'string' && stessaSeduta(r.inizio, inizio))
    .filter((r) => !(r.dati && typeof r.dati === 'object' && 'doppioneDi' in r.dati))
    .map((r) => ({
      id: r[fonte.chiave], inizio: r.inizio, athlete_workout_id: r.athlete_workout_id ?? null,
      abbinamento: r.abbinamento ?? null, dati: r.dati ?? null,
    }))
    .sort((a, b) => Math.abs(Date.parse(a.inizio) - t) - Math.abs(Date.parse(b.inizio) - t));
}

/** Segna la riga Apple come doppione della Garmin: si stacca da ogni workout e `decidi` non la tocca più. */
async function segnaApple(
  admin: Admin, athleteId: string, appleId: string, dati: Record<string, unknown> | null,
  garminId: string, stacca: boolean,
): Promise<void> {
  const valori: Record<string, unknown> = {
    ...(stacca ? { athlete_workout_id: null } : {}),
    abbinamento: 'atleta',
    dati: unisciDati(dati, { doppioneDi: garminId }),
  };
  const { error } = await admin.from(FONTE_APPLE.tabella).update(valori)
    .eq(FONTE_APPLE.chiave, appleId).eq('athlete_id', athleteId);
  if (error) throw new Error(`doppione non segnato: ${error.message}`);
  console.log(`${FONTE_APPLE.tabella}: attività ${appleId} doppione di ${garminId}`);
}

/**
 * Apple arriva DOPO Garmin: se lo stesso atleta ha in `garmin_attivita` la
 * stessa seduta, la riga Apple (già salvata) prende `dati.doppioneDi` e
 * `abbinamento = 'atleta'` e non completa né crea niente. Vero se l'ha segnata.
 */
export async function segnaDoppioneApple(
  admin: Admin, athleteId: string, appleId: string, inizio: string,
): Promise<boolean> {
  const garmin = await righeStessaSeduta(admin, FONTE_GARMIN, athleteId, inizio);
  if (!garmin?.length) return false;
  const { data: apple, error } = await admin.from(FONTE_APPLE.tabella)
    .select('dati').eq(FONTE_APPLE.chiave, appleId).eq('athlete_id', athleteId).maybeSingle();
  if (error) throw new Error(`riga Apple non letta: ${error.message}`);
  await segnaApple(admin, athleteId, appleId, apple?.dati ?? null, garmin[0].id, false);
  return true;
}

/**
 * Garmin arriva DOPO Apple (il webhook spesso tarda): la usa `gestisci` di
 * Garmin dopo il salvataggio e prima di `decidi`.
 * - 'adottata': la Apple aveva già deciso (completato, creato il libero o
 *   rifiutato): la Garmin ne prende il posto, `athlete_workout_id` e
 *   `abbinamento` compresi, e la Apple si stacca. Niente secondo libero e
 *   niente notifiche: atleta e coach le hanno già avute.
 * - 'segnata': la Apple diventa doppione, ma la Garmin decide da sé (`decidi`).
 * - 'nessuna': nessuna Apple nella stessa seduta (o la tabella non c'è ancora).
 */
export async function adottaDaApple(
  admin: Admin, athleteId: string, garminId: string, inizio: string,
): Promise<'adottata' | 'segnata' | 'nessuna'> {
  const apple = await righeStessaSeduta(admin, FONTE_APPLE, athleteId, inizio);
  if (!apple?.length) return 'nessuna';
  const a = apple[0];
  let adottata = false;
  if (a.abbinamento != null) {
    // Solo se la Garmin è ancora libera: una scelta già fatta su di lei resta.
    const { data: prese, error } = await admin.from(FONTE_GARMIN.tabella)
      .update({ athlete_workout_id: a.athlete_workout_id, abbinamento: a.abbinamento })
      .eq(FONTE_GARMIN.chiave, garminId).eq('athlete_id', athleteId)
      .is('athlete_workout_id', null).is('abbinamento', null)
      .select(FONTE_GARMIN.chiave);
    if (error) throw new Error(`Garmin non abbinata al posto della Apple: ${error.message}`);
    adottata = !!prese?.length;
  }
  // Se la Apple che si stacca aveva creato un allenamento libero, resta lì da solo
  // (la Garmin non lo conosce): lo si segnala nei log, solo con gli id.
  if (a.athlete_workout_id) {
    console.warn(`completaAttivita: la Apple ${a.id} lascia l'allenamento ${a.athlete_workout_id} di ${athleteId} (Garmin ${garminId})`);
  }
  await segnaApple(admin, athleteId, a.id, a.dati, garminId, true);
  return adottata ? 'adottata' : 'segnata';
}
