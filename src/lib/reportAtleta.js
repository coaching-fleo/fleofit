// I conti sulle sedute di UN atleta: il diario, i movimenti fatti e fermi, e
// quanto volume spostare. La pagina li mette insieme in `src/lib/riquadri/`.
//
// 🔴 E vale anche qui la regola che tiene onesto tutto il report: nessun numero
// si inventa per riempire una cella. Un movimento senza kg dichiarati non ha un
// carico, una seduta senza RPE non ha uno sforzo, e una proposta senza un
// numero dietro non si scrive.

import { REGOLE_PREDEFINITE } from './regoleReport'
import { format, parseISO, differenceInCalendarDays } from 'date-fns'
import { it } from 'date-fns/locale'
import { durataWorkout, rpeAtteso, numeroBlocchi } from './statistiche'
import { rpeDichiarato, testoNota } from './rpe'
import { categoriaDi } from './categorie'
import { isVoiceNoteValid } from './notaVocale'
import { getNormalizedBlocks } from './timerSequence'
import { giriBlocco, metriDi } from './stimaWorkout'

/**
 * Da quanti giorni un movimento si considera «trascurato».
 *
 * Tre settimane e non due: un mesociclo tiene fuori un movimento anche per due
 * settimane di fila senza che sia una dimenticanza. A tre, o è una scelta che
 * il coach ricorda, o è una scelta che non ha fatto.
 */
export const GIORNI_TRASCURATO = 21

/**
 * Quanto si può alzare il volume in una settimana, comunque vada il calcolo.
 *
 * ⚠️ Serve un tetto perché il rapporto acuto/cronico, riportato a 1, può
 * suggerire salti assurdi: un atleta a 0,29× della sua media «dovrebbe»
 * riprendere con il 245% in più. La progressione settimanale prudente sta
 * intorno al 10%; 15 è il margine che si concede a chi ha scaricato di
 * proposito.
 */
export const AUMENTO_MASSIMO = 15

const giornoBreve = (data) => format(parseISO(data), 'EEE d', { locale: it })

/**
 * Le sedute della settimana, una per una — il diario.
 *
 * Tre stati e non due: «saltato» e «in programma» sono la stessa riga nei dati
 * (`status !== 'completed'`) e due cose opposte per chi legge. Distinguerli
 * costa una data e vale l'intera lettura della settimana: senza, il venerdì
 * ancora da fare compare come un buco già scavato.
 */
export function sessioniDi(righe = [], settimana) {
  const dentro = righe.filter(r => r?.completed_date >= settimana.da && r.completed_date <= settimana.a)

  return dentro.map(r => {
    const sections = r.workouts?.sections
    const completato = r.status === 'completed'
    // ⚠️ Anche qui la giornata non è finita: un allenamento di OGGI non ancora
    // chiuso è «da fare», non «saltato». A schermo sono due parole opposte, e
    // quella sbagliata compare tutte le mattine.
    const futuro = !settimana.fino || r.completed_date > settimana.fino
      || (r.completed_date === settimana.oggi && !completato)
    const atteso = rpeAtteso(sections)
    // ⚠️ `rpeDichiarato` e non `parseNotesAndRpe`: il secondo torna 5 quando il
    // marcatore manca, e in una riga di diario quel 5 si legge come una seduta
    // media invece che come una seduta senza dato.
    const dichiarato = completato ? rpeDichiarato(r.notes) : null
    const testo = testoNota(r.notes)

    return {
      id: r.id,
      workoutId: r.workouts?.id,
      data: r.completed_date,
      giorno: giornoBreve(r.completed_date),
      titolo: r.workouts?.title || 'Allenamento',
      categoria: categoriaDi(sections),
      stato: completato ? 'completato' : futuro ? 'in programma' : 'saltato',
      minuti: durataWorkout(sections),
      blocchi: numeroBlocchi(sections),
      atteso,
      dichiarato,
      // Lo scarto esiste solo se esistono entrambi: è il confronto fra ciò che
      // il coach aveva previsto e ciò che l'atleta ha sentito, e con uno dei due
      // mancante non è un confronto, è metà di un confronto.
      scarto: atteso != null && dichiarato != null ? dichiarato - atteso : null,
      testo: completato ? testo : '',
      haVocale: completato && isVoiceNoteValid(r.voice_note_url),
    }
  }).sort((a, b) => a.data.localeCompare(b.data))
}

/** Un numero scritto a mano, `null` se non è un numero utile. */
export const numero = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * I movimenti che l'atleta ha davvero fatto, con i carichi.
 *
 * È il pezzo che serve a comporre il prossimo allenamento e che oggi non esiste
 * da nessuna parte nell'app: per sapere con che peso ha fatto i wall balls
 * l'ultima volta bisogna aprire la sua scheda, trovare la seduta, aprirla e
 * cercare la riga.
 *
 * ⚠️ Si contano solo le sedute **completate**: qui la domanda è cosa ha fatto,
 * non cosa gli era stato dato.
 * ⚠️ Le ripetizioni e i metri si moltiplicano per i giri del blocco
 * (`giriBlocco`, la stessa funzione che usa `durataBlocco`): dieci burpees in
 * un For Time da cinque round sono cinquanta, e contarli dieci è l'errore che
 * fa sembrare leggera la seduta più dura della settimana.
 * ⚠️ «Rest» non è un movimento, ed è l'unico esercizio che tiene la propria
 * durata dentro `meters`: contarlo darebbe un movimento con centinaia di metri
 * che nessuno ha percorso.
 */
export function movimentiDi(righe = [], { fino } = {}) {
  const mappa = new Map()
  const riferimento = fino ? parseISO(fino) : new Date()

  for (const r of righe) {
    if (r?.status !== 'completed' || !r.completed_date) continue
    const sections = r.workouts?.sections
    // La corsa non ha movimenti nominati: le sue fasi sono passo e distanza.
    if (categoriaDi(sections) === 'Running') continue

    const vistiQui = new Set()
    for (const blocco of getNormalizedBlocks({ sections })) {
      const giri = giriBlocco(blocco)
      for (const ex of blocco.exercises || []) {
        const nome = String(ex?.name || '').trim()
        if (!nome || nome === 'Rest') continue

        const voce = mappa.get(nome) || {
          nome, sedute: 0, reps: 0, metri: 0,
          kgUltimo: null, kgMassimo: null, ultima: null,
        }
        if (!vistiQui.has(nome)) { voce.sedute++; vistiQui.add(nome) }

        const reps = numero(ex.reps)
        if (reps) voce.reps += reps * giri
        const metri = metriDi(ex.meters)
        if (metri) voce.metri += metri * giri

        const kg = numero(ex.kg)
        if (kg) {
          voce.kgMassimo = voce.kgMassimo == null ? kg : Math.max(voce.kgMassimo, kg)
          // «Ultimo» è quello della seduta più recente, non l'ultimo incontrato
          // nel ciclo: le righe non arrivano in ordine di data.
          if (!voce.ultima || r.completed_date >= voce.ultima) voce.kgUltimo = kg
        }
        if (!voce.ultima || r.completed_date > voce.ultima) voce.ultima = r.completed_date

        mappa.set(nome, voce)
      }
    }
  }

  return [...mappa.values()]
    .map(v => ({
      ...v,
      reps: Math.round(v.reps),
      metri: Math.round(v.metri),
      giorniDa: differenceInCalendarDays(riferimento, parseISO(v.ultima)),
      ultimaEtichetta: format(parseISO(v.ultima), 'd MMM', { locale: it }),
    }))
    .sort((a, b) => b.sedute - a.sedute || a.giorniDa - b.giorniDa || a.nome.localeCompare(b.nome))
}

/** I movimenti che non tocca da `GIORNI_TRASCURATO` giorni o più. */
export const movimentiTrascurati = (movimenti = [], soglia = GIORNI_TRASCURATO) =>
  movimenti.filter(m => m.giorniDa >= soglia).sort((a, b) => b.giorniDa - a.giorniDa)

/**
 * Quanto il volume andrebbe spostato per riportare il carico sulla sua media.
 *
 * Torna `null` quando non c'è un rapporto su cui basarsi: una percentuale
 * inventata è la cosa peggiore che questa pagina possa stampare, perché è
 * esattamente ciò su cui il coach agirebbe.
 */
export function correzioneVolume(acwr, regole = REGOLE_PREDEFINITE) {
  if (acwr == null || acwr <= 0) return null
  if (acwr > regole.acwrAlto) return -Math.round((1 - 1 / acwr) * 100)
  if (acwr < regole.acwrBasso) return Math.min(regole.aumentoMassimo, Math.round((1 / acwr - 1) * 100))
  return 0
}
