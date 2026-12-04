// Logica pura del timer guidato, estratta da WorkoutDetail.jsx il 26/08/2026.
//
// Perché è qui e non là: WorkoutDetail è un file da 3.000 righe che importa
// jspdf, html-to-image e mezzo Capacitor. Finché queste funzioni vivevano
// dentro, testarle voleva dire caricare tutto quel peso — e ESLint segnalava
// (giustamente) che un file di componenti non dovrebbe esportare funzioni.
// Vedi CLAUDE.md §9 punto 1: src/lib è il posto di questa roba.

import { ERGOMETERS } from './constants'
import { testoBox } from './esercizi'
import { fasiEmom } from './stazioniEmom'
import { haIncremento, testoAumento, giriForTime } from './incremento'
import { poiDi, nomeRiga, specificheRiga } from './tempoCheResta'

const isErgo = (name) => ERGOMETERS.includes(name)

// Migrazione RUNTIME dei workout in formato legacy (sections.warmup/cashIn/
// main/cashOut invece di blocks). ⚠️ CLAUDE.md §5: NON rimuovere questa logica.
// Quei workout esistono ancora nel database, che è condiviso con la web app.
export const getNormalizedBlocks = (workout) => {
  const s = workout.sections || {}
  if (s.blocks) return s.blocks
  
  const blocks = []
  if (s.warmup) blocks.push({ id: 'w', type: 'WarmUp', params: { duration: s.warmup.duration }, notes: s.warmup.notes })
  if (s.cashIn?.length > 0) blocks.push({ id: 'ci', type: 'Cash In', exercises: s.cashIn })
  if (s.main && s.main.type !== 'Running') {
    blocks.push({
      id: 'm',
      type: s.main.type === 'EMOM' && s.main.params?.on ? 'ON/OFF' : s.main.type,
      params: s.main.params || {},
      exercises: s.main.exercises || []
    })
  }
  if (s.cashOut?.length > 0) blocks.push({ id: 'co', type: 'Cash Out', exercises: s.cashOut })
  return blocks
}

// Interpreta le durate scritte a mano dal coach: "3:00", "30 sec", "1:30:00",
// "5" (= 5 minuti).
//
// 🔴 DIFETTO NOTO (BACKLOG #29): le fasi di corsa si possono definire a
// DISTANZA, e qui le lettere vengono tolte e il numero letto come minuti.
// "400m" diventa 24.000 secondi, cioè 6h40m. La correzione richiede una
// decisione di prodotto, vedi il backlog.
export const parseDuration = (val) => {
  if (!val) return 0;
  const str = String(val).toLowerCase().replace(/[^0-9:.]/g, '').trim();
  if (String(val).toLowerCase().includes('sec')) return parseInt(str, 10) || 0;
  const parts = str.split(':');
  if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  if (parts.length === 3) return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseInt(parts[2], 10);
  return Math.round((parseFloat(str) || 0) * 60); 
}

// Cuore del timer guidato: linearizza un workout in una sequenza di step
// (prep → … → done), espandendo round e ripetute.
/**
 * Quali workout hanno il timer guidato.
 *
 * Il **Running ne è escluso** per decisione del committente (26/08/2026): le
 * fasi di corsa si seguono con l'orologio o a sensazione, non con un conto alla
 * rovescia sul telefono. La scelta chiude anche il difetto delle distanze
 * (BACKLOG #29), che riguardava solo quelle fasi: `400m` finiva interpretato
 * come 400 minuti, cioè 6 ore e 40.
 *
 * Anche gli Eventi/gare ne sono esclusi: non sono allenamenti da eseguire.
 *
 * ⚠️ Sta qui e non in WorkoutDetail perché la stessa domanda serve in due punti
 * — se mostrare il bottone e cosa costruire — e due copie della regola
 * finirebbero per divergere.
 */
export const haTimerGuidato = (workout) => {
  const s = workout?.sections || {}
  const rawCat = s?.category || (s?.main?.type === 'Running' || s?.steps ? 'Running' : 'Hyrox')
  if (rawCat === 'Event' || s?.isEvent === true) return false
  // Gym ha il suo timer di recupero dentro la scheda (13/10/2026): una
  // scheda da palestra non si segue con un conto alla rovescia di blocchi.
  return rawCat !== 'Running' && rawCat !== 'Gym'
}

/**
 * Davanti a quali blocchi c'è una PAUSA (26/11/2026, richiesta del committente):
 * dopo il Cash In e prima del Cash Out si tira il fiato, si guarda il blocco che
 * viene e, se si è in più, si decide chi parte da dove. Torna gli indici dei
 * blocchi che la pausa precede.
 *
 * Niente pausa davanti a un Rest (è già il riposo) né prima di un Cash Out che
 * arriva dopo un Rest. Cash In seguito da Cash Out: una pausa sola.
 */
export const pausePrima = (blocks = []) => {
  const indici = new Set()
  blocks.forEach((b, k) => {
    if (k === 0 || !b || b.type === 'Rest') return
    const prima = blocks[k - 1]
    if (prima?.type === 'Cash In' || (b.type === 'Cash Out' && prima?.type !== 'Rest')) indici.add(k)
  })
  return indici
}

/**
 * I secondi di preparazione fra una pausa e il blocco che viene (02/12/2026,
 * richiesta del committente): finita la pausa con «Avanti» non si parte di
 * colpo, c'è un conto alla rovescia con un beep a ogni secondo.
 */
export const PREPARAZIONE_DOPO_PAUSA = 5

/** Lo step di preparazione dopo una pausa: id `via-<blocco>`. */
export const eViaDopoPausa = (step) => typeof step?.id === 'string' && step.id.startsWith('via-')

/** «Pronti per l'EMOM», «Pronti per il Cash Out». */
const prontiPer = (tipo = '') => `Pronti per ${/^[aeiouAEIOU]/.test(tipo) ? `l'${tipo}` : `il ${tipo}`}`

/**
 * `pause`: le pause dopo il Cash In e prima del Cash Out (`pausePrima`). Il
 * telefono le mette sempre; la TV le mette solo se il telefono dice di averle
 * (`pause: true` nel `timer_state`), perché un'app vecchia sugli Store non le
 * ha, e con indici diversi la TV non saprebbe più andare avanti da sola.
 *
 * Una pausa è un CRONOMETRO (`type: 'stopwatch'`): sale e finisce solo con
 * «Avanti» sul telefono, come il Cash In. `pausa: true` e `blocco` (l'indice del
 * blocco che viene dopo) servono alla TV per disegnarla.
 *
 * `via`: dopo ogni pausa, `PREPARAZIONE_DOPO_PAUSA` secondi a scendere
 * (`via-<blocco>`, tipo `prep`) prima del blocco. Come le pause, la TV li mette
 * solo se il telefono dice di averli (`via: true` nel `timer_state`).
 */
export const buildTimerSequence = (workout, { pause = true, via = true } = {}) => {
  // Senza questa guardia un workout di corsa cadrebbe nel ramo Hyrox e
  // produrrebbe una sequenza senza senso. Il chiamante controlla già
  // haTimerGuidato, ma la funzione non deve dipendere dalla sua correttezza.
  if (!haTimerGuidato(workout)) return [];

  const seq = [];
  seq.push({ id: 'prep', title: 'Preparazione', subtitle: 'Il workout sta per iniziare', duration: 10, theme: 'prep', type: 'prep', task: 'Preparati!' });

  const s = workout.sections || {};
  const rawCat = s?.category || (s?.main?.type === 'Running' || s?.steps ? 'Running' : 'Hyrox');
  const isAuto = s?.isAutonomous === true || rawCat === 'Autonomo';
  const isCustom = rawCat === 'Custom' || isAuto;

  if (isCustom) {
    seq.push({ id: 'custom-blk', title: 'ALLENAMENTO', subtitle: 'Cronometro libero', duration: 0, theme: 'custom', type: 'stopwatch', task: workout.title || 'Workout Custom' });
  } else {
    const blocks = getNormalizedBlocks(workout);
    const conPausa = pause ? pausePrima(blocks) : new Set();
    blocks.forEach((b, i) => {
      if (conPausa.has(i)) {
        seq.push({ id: `pausa-${i}`, title: 'PAUSA', subtitle: `Poi ${b.type}`, duration: 0, theme: 'rest', type: 'stopwatch', pausa: true, blocco: i, task: prontiPer(b.type) });
        if (via) {
          seq.push({ id: `via-${i}`, title: 'Preparazione', subtitle: `Poi ${b.type}`, duration: PREPARAZIONE_DOPO_PAUSA, theme: 'prep', type: 'prep', blocco: i, task: 'Preparati!' });
        }
      }
      const exNames = (b.exercises || []).map(e => e.name).join(' • ');
      
      // Il primo giro con l'aumento di ogni esercizio: «Burpees · 20 reps +10 ogni giro».
      const conIncremento = (blocco) => haIncremento(blocco)
        ? (blocco.exercises || []).map(ex => [taskDi(ex), testoAumento(ex)].filter(Boolean).join(' ')).join(' • ')
        : '';

      const taskDi = (ex, tipo) => {
        if (!ex) return null;
        // «20 Burpees + Max Wall Balls» (src/lib/tempoCheResta.js): solo EMOM e ON/OFF.
        if (poiDi(ex, tipo)) return [nomeRiga(ex, tipo), specificheRiga(ex, tipo, isErgo)].filter(Boolean).join(' · ');
        const detail = ex.exTime && ex.exTime !== '-' ? ex.exTime : ((ex.meters && ex.meters !== '-') ? ex.meters : (ex.reps && ex.reps !== '-' ? `${ex.reps} reps` : ''));
        const paceStr = isErgo(ex.name) && ex.ergoPace && ex.ergoPace !== '-' && ex.ergoPace !== 'Libero' ? `@ ${ex.ergoPace}` : '';
        const kgStr = ex.kg ? `${ex.kg}kg` : '';
        return [ex.name, detail, paceStr, kgStr, testoBox(ex)].filter(Boolean).join(' · ');
      };
      
      if (b.type === 'WarmUp' || b.type === 'Rest') {
        const sec = parseDuration(b.params?.duration);
        seq.push({ id: `blk-${i}`, title: b.type, subtitle: b.notes || '', duration: sec, theme: b.type==='Rest' ? 'rest' : 'base', type: b.type==='Rest' ? 'rest' : 'work', task: b.type === 'WarmUp' ? 'Riscaldamento' : 'Riposo' });
      } else if (b.type === 'ON/OFF') {
        const rounds = parseInt(b.params?.rounds, 10) || 10;
        const onSec = parseDuration(b.params?.on || '1:00');
        const offSec = parseDuration(b.params?.off || '1:00');
        // «Round» sono i GIRI del circuito (dal 13/10/2026): ogni giro passa
        // TUTTI gli esercizi, un ON + OFF ciascuno. Prima era un intervallo per
        // round, e con 4 round e 7 esercizi gli ultimi tre non comparivano mai.
        const esercizi = b.exercises?.length ? b.exercises : [null];
        // Se dopo l'ON/OFF c'è un blocco Rest, l'ultimo OFF non si fa: si
        // passa dritti al Rest, che è già il riposo (niente due riposi di fila).
        // Lo stesso se dopo c'è una pausa (`pausePrima`).
        const seguitoDaRest = blocks[i + 1]?.type === 'Rest' || conPausa.has(i + 1);
        for(let r=1; r<=rounds; r++) {
          esercizi.forEach((ex, k) => {
           const dove = esercizi.length > 1 ? ` · ${k + 1}/${esercizi.length}` : '';
           seq.push({ id: `blk-${i}-${r}-${k}-on`, title: 'WORK (ON)', subtitle: `Round ${r}/${rounds}${dove}`, duration: onSec, theme: 'hyrox', type: 'work', task: taskDi(ex, b.type) || 'Lavoro' });
           if (seguitoDaRest && r === rounds && k === esercizi.length - 1) return;
           seq.push({ id: `blk-${i}-${r}-${k}-off`, title: 'REST (OFF)', subtitle: `Round ${r}/${rounds}${dove}`, duration: offSec, theme: 'rest', type: 'rest', task: 'Riposo' });
          });
        }
      } else if (b.type === 'EMOM') {
        const rounds = parseInt(b.params?.rounds, 10) || 10;
        const intSec = parseDuration(b.params?.interval || '1:00');
        // Una stazione su più intervalli (src/lib/stazioniEmom.js) è UNA fase
        // lunga quanto i suoi intervalli: niente «nuovo minuto» a metà di un
        // lavoro continuo.
        fasiEmom(b.exercises || [], rounds).forEach(({ esercizio, primo, ultimo }) => {
           const giri = ultimo > primo ? `${primo}–${ultimo}` : `${primo}`;
           seq.push({ id: `blk-${i}-${primo}`, title: 'EMOM', subtitle: `Round ${giri}/${rounds}`, duration: intSec * (ultimo - primo + 1), theme: 'emom', type: 'work', task: taskDi(esercizio, b.type) || 'EMOM' });
        });
      } else if (b.type === 'AMRAP') {
        const sec = parseDuration(b.params?.duration || '10:00');
        seq.push({ id: `blk-${i}`, title: 'AMRAP', subtitle: haIncremento(b) ? 'Con incremento' : '', duration: sec, theme: 'emom', type: 'work', task: conIncremento(b) || exNames || 'AMRAP' });
      } else if (b.type === 'For Time' && parseDuration(b.params?.timecap || '0') > 0) {
        // Il For Time è a time cap (dal 15/10/2026): una fase sola, a
        // scendere, e i giri sono quanti se ne fanno. I vecchi, a round,
        // restano il cronometro qui sotto. I giri (dal 28/10/2026) li conta
        // l'atleta: la fase resta una, e il sottotitolo dice quanti sono.
        const sec = parseDuration(b.params.timecap);
        const giri = giriForTime(b);
        seq.push({ id: `blk-${i}-1`, title: 'FOR TIME', subtitle: haIncremento(b) ? 'Con incremento' : giri ? `${giri} giri · Time cap` : 'Time cap', duration: sec, theme: 'base', type: 'work', task: conIncremento(b) || exNames || 'FOR TIME' });
      } else if (b.type === 'For Time' || b.type === 'Interval') {
        const rounds = parseInt(b.params?.rounds, 10) || 1;
        const sec = parseDuration(b.params?.timecap || '0'); 
        for(let r=1; r<=rounds; r++) {
           seq.push({ id: `blk-${i}-${r}`, title: b.type.toUpperCase(), subtitle: `Round ${r}/${rounds}`, duration: sec, theme: 'base', type: sec > 0 ? 'work' : 'stopwatch', task: exNames || b.type.toUpperCase() });
        }
      } else {
        seq.push({ id: `blk-${i}`, title: b.type.toUpperCase(), subtitle: '', duration: 0, theme: 'base', type: 'stopwatch', task: exNames || b.type.toUpperCase() });
      }
    });
  }

  seq.push({ id: 'done', title: 'Completato!', subtitle: 'Ottimo lavoro', duration: 0, theme: 'done', type: 'done', task: 'Workout terminato 🎉' });
  
  // Assegna il nextTask a ogni step
  for(let i=0; i<seq.length-1; i++) {
    seq[i].nextTask = seq[i+1].task;
  }

  return seq;
}
