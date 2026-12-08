
// 🔴 Niente import di `lib/preparaWorkout` (né date-fns): `supabaseDemo.js` sta
// nel chunk `index` anche nel build di produzione, e portarci dentro il
// builder dell'IA l'ha fatto salire da 612 a 631 KB (limite 620).
const CHIAVE = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Il PROSSIMO giorno della settimana (0 = domenica), oggi escluso, come `dataDelGiorno`. */
function prossimo(giorno, oggi) {
  const d = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())
  d.setDate(d.getDate() + (((giorno - d.getDay() + 7) % 7) || 7))
  return CHIAVE(d)
}

// «Prepara workout con IA» nell'ambiente di prova (08/12/2026): la risposta
// fissa del modo `piu` di `ai-workout`, nella forma di `piuDaTesto`
// (supabase/functions/ai-workout/regole.ts). Le date partono da OGGI
// (martedì e giovedì prossimi, sabato): scritte fisse scadrebbero.
//
// Cosa si vede nell'anteprima: un Hyrox dettagliato, una Corsa con «aggiunte»,
// una Gym con la frase breve («✨ tutto dall'IA»), un `nonCapito`. La frase di
// Hyrox chiede 6 kg che il contenuto non porta: compare «Non ritrovo nel
// workout: 6 kg».
export function rispostaPiuFinta(oggi = new Date()) {
  const martedi = prossimo(2, oggi)
  const giovedi = prossimo(4, oggi)
  const sabato = prossimo(6, oggi)
  return {
    modo: 'piu',
    workout: [
      {
        data: martedi, categoria: 'Running', titolo: '', giornoDaIA: false,
        frase: 'martedì corsa di 40 minuti',
        contenuto: [
          { type: 'warmup', duration: '10 min', pace: 'Z1' },
          { type: 'run', duration: '40 min', pace: 'Z2' },
          { type: 'cooldown', duration: '5 min', pace: 'Z1' },
        ],
        aggiunte: ['Riscaldamento 10 min Z1', 'Defaticamento 5 min Z1'],
      },
      {
        data: giovedi, categoria: 'Hyrox', titolo: 'Giovedì SkiErg', giornoDaIA: false,
        frase: 'giovedì 1000 m SkiErg e wall balls da 6 kg',
        contenuto: [
          { type: 'WarmUp', params: { duration: '5:00' }, exercises: [{ name: 'Rowing', meters: '500m' }] },
          { type: 'For Time', params: { timecap: '20:00' }, exercises: [
            { name: 'SkiErg', meters: '1000m' },
            { name: 'Wall Balls', reps: '20', kg: '9' },
            { name: 'Burpees Broad Jumps', meters: '40m' },
          ] },
        ],
        aggiunte: ['Riscaldamento di 5 minuti al vogatore', 'Time cap 20:00', 'Burpees Broad Jumps 40m'],
      },
      {
        data: sabato, categoria: 'Gym', titolo: '', giornoDaIA: false,
        frase: 'sabato palestra',
        contenuto: [
          { fase: 'riscaldamento', serie: '1', esercizi: [{ name: 'Tapis roulant', durata: '10:00' }] },
          { fase: 'principale', serie: '4', recupero: '1:30', esercizi: [{ name: 'Back Squat', reps: '8', kg: '60' }] },
          { fase: 'principale', serie: '3', recupero: '1:00', esercizi: [{ name: 'Stacco rumeno', reps: '10', kg: '50' }] },
        ],
        aggiunte: ['Tutta la scheda: nessun esercizio indicato'],
      },
    ],
    nonCapito: ['portalo al mare'],
    troncati: 0,
  }
}
