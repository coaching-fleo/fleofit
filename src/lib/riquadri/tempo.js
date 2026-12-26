// Tempo, chilometri e sedute una per una: le tessere che vengono dall'orologio
// e dal diario. Le regole sono quelle di `recapOrologio`: dove c'è l'orologio il
// tempo è quello vero, dove manca è la stima del workout, e si dice.
import { oreMinuti, decimale } from '../reportSettimanale'
import { sessioniDi } from '../reportAtleta'
import { vociRecap, riepilogoRecap, righeRecap, fontiRecap, passoDaSecondi } from '../recapOrologio'
import { haDettagliCorsa } from '../corsaGarmin'
import { separaCodice } from '../codiceWorkout'

const ORE_SCRITTE = 600 // fino a dieci ore «4h 10», oltre solo le ore
const nel = (giorno, p) => giorno >= p.da && giorno <= p.a

export function periodoDi(settimane, oggiIso) {
  const da = settimane[0].da
  const a = settimane.at(-1).a
  return { da, a, oggi: oggiIso, fino: oggiIso < da ? null : oggiIso < a ? oggiIso : a }
}

/** Le sedute del periodo, dalla più recente. I salti in pausa non contano come saltati. */
export function seduteDi({ righe, settimane, contate, oggiIso }) {
  const buone = new Set(contate.map(r => r.id))
  return sessioniDi(righe, periodoDi(settimane, oggiIso))
    .filter(s => s.stato !== 'saltato' || buone.has(s.id))
    .map(s => ({ ...s, titolo: separaCodice(s.titolo).nome || s.titolo, passata: s.data <= oggiIso }))
    .reverse()
}

function fraseTempo(r, guasto) {
  if (guasto) return 'Stimato: l’orologio non si legge'
  if (!r.conOrologio) return 'Stimato dai workout'
  return r.conOrologio === r.sedute ? 'Tutto dall’orologio' : `${r.conOrologio} su ${r.sedute} dall’orologio`
}

/** Le attività dell'orologio una per una, coi loro numeri, dalla più recente. */
const attivitaDi = (voci) => voci.filter(v => v.orologio).reverse().map(v => ({
  id: v.assegnazioneId ?? null, chiave: v.chiave, workoutId: v.workoutId ?? null, giorno: v.giorno, titolo: v.titolo,
  nota: v.libera ? 'Fuori programma' : v.fattoIlGiorno ? `Fatto ${v.fattoIlGiorno}` : null,
  numeri: righeRecap(v.orologio).map(r => `${r.etichetta} ${r.valore}`).join(', '),
  corsa: haDettagliCorsa(v.orologio) ? v.orologio : null,
}))

export function tempoEChilometri({ sedute, attivita, settimane, passi, oggiIso, guasto, punti }) {
  const voci = vociRecap(sedute, attivita, periodoDi(settimane, oggiIso))
  const r = riepilogoRecap(voci)
  const in_ = (p) => riepilogoRecap(voci.filter(v => nel(v.data, p)))
  const minuti = r.minutiTotali
  const fonte = fontiRecap(voci).join(' e ')
  const lungo = minuti != null && minuti >= ORE_SCRITTE
  const tempo = {
    chiave: 'tempo', titolo: 'Tempo', valore: minuti == null ? null : lungo ? String(Math.round(minuti / 60)) : oreMinuti(minuti), unita: lungo ? 'ore' : '',
    frase: minuti == null ? 'Nessun allenamento chiuso' : fraseTempo(r, guasto),
    grafico: 'barre', punti: punti(passi, p => in_(p).minutiTotali ?? 0), scrivi: oreMinuti, attivita: attivitaDi(voci), fonte,
    spiega: 'Quanto si è allenato, comprese le attività fuori programma. Senza orologio il tempo è quello stimato dal workout.',
  }
  const km = {
    chiave: 'km', titolo: 'Chilometri', valore: r.km > 0 ? decimale(Math.round(r.km * 10) / 10) : null, unita: 'km',
    frase: r.km > 0 ? (r.passoSec ? `${passoDaSecondi(r.passoSec)} al km di media` : 'Di corsa') : guasto ? 'L’orologio non si legge' : 'Servono corse con l’orologio',
    grafico: 'barre', punti: punti(passi, p => Math.round(in_(p).km * 10) / 10), scrivi: (v) => `${decimale(v)} km`, fonte,
    spiega: 'I chilometri di corsa misurati dall’orologio, comprese le corse fuori programma.',
  }
  return [tempo, km]
}
