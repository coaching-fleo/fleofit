// I giri dell'orologio raggruppati nei passi di una corsa a ripetute, come la
// scheda «Ripetute» di Garmin Connect: Riscaldamento, Recupero, 1 Corsa,
// Recupero, 2 Corsa…, Defaticamento.
//
// Perché si indovina: Garmin ci manda di ogni giro solo tempo, distanza, passo
// e FC, non a quale passo dell'allenamento apparteneva. E l'orologio chiude un
// giro a ogni km anche DENTRO un passo (riscaldamento di 2 km = due giri).
// Quindi si riconoscono i passi dal ritmo: i giri veloci sono le ripetute,
// quelli lenti in mezzo i recuperi, quelli lenti in testa e in coda
// riscaldamento e defaticamento. Giri veloci di fila = una ripetuta sola.
//
// Se la corsa non ha l'aspetto di una corsa a ripetute (meno di due tratti
// veloci separati da tratti lenti), `null`: si torna alla lista dei giri.
// Meglio niente che un raggruppamento sbagliato.
//
// Logica PURA sul JSON di `garmin_attivita.dati.dettagli.giri`.
import { positivo } from './attivitaGarmin'

/** Un giro così corto (lo stop dopo l'ultimo passo) si attacca al vicino. */
export const GIRO_CORTO_S = 30
/** Veloce = al massimo il 12% più lento del giro più veloce. */
export const MARGINE_VELOCE = 1.12
/** Il recupero più veloce resta almeno il 15% più lento della ripetuta più lenta. */
const DISTACCO_RECUPERO = 1.15
/** Fra due giri lenti di fila, un salto di passo così separa due passi. */
const SALTO_PASSO = 1.3
/** Stessa durata dei recuperi in mezzo (±3 s) = è un recupero anche lui. */
const STESSA_DURATA_S = 3

const valido = (g) => g && positivo(g.tempo_s) && positivo(g.passo_s)

function unisci(tipo, giri) {
  const tempo = giri.reduce((s, g) => s + g.tempo_s, 0)
  const distanza = giri.reduce((s, g) => s + (positivo(g.distanza_m) ? g.distanza_m : 0), 0)
  const conFc = giri.filter(g => positivo(g.fc))
  const tempoFc = conFc.reduce((s, g) => s + g.tempo_s, 0)
  return {
    tipo,
    tempo_s: Math.round(tempo * 1000) / 1000,
    distanza_m: distanza > 0 ? distanza : null,
    // Un giro solo tiene il suo passo (dal FIT è quello di Garmin Connect, dalla velocità media).
    passo_s: giri.length === 1 && positivo(giri[0].passo_s) ? giri[0].passo_s
      : distanza > 0 ? Math.round(tempo / (distanza / 1000)) : null,
    fc: tempoFc > 0 ? Math.round(conFc.reduce((s, g) => s + g.fc * g.tempo_s, 0) / tempoFc) : null,
    giri,
  }
}

// Divide un tratto lento in [prima, dopo] all'indice `i` (gli indici di `dopo` partono da i).
const taglia = (tratto, i) => [tratto.slice(0, i), tratto.slice(i)]

/**
 * I passi della corsa, o `null` se non sembra una corsa a ripetute.
 * Ogni passo: `{ tipo, numero?, tempo_s, distanza_m, passo_s, fc, giri }`,
 * con `tipo` fra riscaldamento, corsa, recupero, defaticamento e `numero`
 * (1, 2, 3…) solo sulle ripetute.
 */
export function passiDaGiri(giriSalvati) {
  const esatti = passiDalFit(giriSalvati)
  if (esatti) return esatti
  if (!Array.isArray(giriSalvati) || giriSalvati.length < 4) return null
  if (!giriSalvati.every(valido)) return null

  // I giri cortissimi (lo stop in coda, un tasto premuto due volte) si
  // attaccano al giro prima: non decidono il ritmo.
  const blocchi = []
  for (const g of giriSalvati) {
    if (g.tempo_s < GIRO_CORTO_S && blocchi.length > 0) blocchi[blocchi.length - 1].push(g)
    else blocchi.push([g])
  }
  if (blocchi.length < 4) return null

  const passoDi = (b) => b[0].passo_s
  const durataDi = (b) => b.reduce((s, g) => s + g.tempo_s, 0)
  const piuVeloce = Math.min(...blocchi.map(passoDi))
  const veloce = blocchi.map(b => passoDi(b) <= piuVeloce * MARGINE_VELOCE)

  // Tratti di blocchi consecutivi della stessa classe.
  const tratti = []
  blocchi.forEach((b, i) => {
    const ultimo = tratti[tratti.length - 1]
    if (ultimo && ultimo.veloce === veloce[i]) ultimo.blocchi.push(b)
    else tratti.push({ veloce: veloce[i], blocchi: [b] })
  })
  const lavori = tratti.filter(t => t.veloce)
  if (lavori.length < 2) return null

  const primo = tratti.indexOf(lavori[0])
  const ultimoLavoro = tratti.lastIndexOf(lavori[lavori.length - 1])

  // Una corsa facile a ritmo che oscilla non è una corsa a ripetute: i
  // recuperi in mezzo devono essere NETTAMENTE più lenti delle ripetute, e non
  // più lunghi di una volta e mezza la ripetuta più lunga.
  const recuperiInMezzo = tratti.slice(primo, ultimoLavoro + 1).filter(t => !t.veloce)
  const passoLavoroMax = Math.max(...lavori.flatMap(t => t.blocchi.map(passoDi)))
  const passoRecuperoMin = Math.min(...recuperiInMezzo.flatMap(t => t.blocchi.map(passoDi)))
  if (passoRecuperoMin < passoLavoroMax * DISTACCO_RECUPERO) return null
  const lavoroPiuLungo = Math.max(...lavori.map(t => t.blocchi.reduce((s, b) => s + durataDi(b), 0)))
  if (recuperiInMezzo.some(t => t.blocchi.reduce((s, b) => s + durataDi(b), 0) > lavoroPiuLungo * 1.5)) return null

  // La durata tipica dei recuperi in mezzo: serve a riconoscere il recupero
  // attaccato al riscaldamento o al defaticamento.
  const durateRecupero = tratti
    .slice(primo, ultimoLavoro + 1)
    .filter(t => !t.veloce && t.blocchi.length === 1)
    .map(t => durataDi(t.blocchi[0]))
  const comeUnRecupero = (b) => durateRecupero.some(d => Math.abs(d - durataDi(b)) <= STESSA_DURATA_S)

  const passi = []
  const aggiungi = (tipo, blocchiPasso) => {
    if (blocchiPasso.length) passi.push(unisci(tipo, blocchiPasso.flat()))
  }

  // In testa: riscaldamento, e in fondo forse un recupero prima della prima ripetuta.
  if (primo > 0) {
    const testa = tratti[0].blocchi
    let i = testa.length
    const coda = testa[testa.length - 1]
    if (testa.length > 1 && (comeUnRecupero(coda) || passoDi(coda) > passoDi(testa[testa.length - 2]) * SALTO_PASSO)) i = testa.length - 1
    const [risc, rec] = taglia(testa, i)
    aggiungi('riscaldamento', risc)
    aggiungi('recupero', rec)
  }

  let numero = 0
  for (let t = primo; t <= ultimoLavoro; t++) {
    if (tratti[t].veloce) {
      aggiungi('corsa', tratti[t].blocchi)
      passi[passi.length - 1].numero = ++numero
    } else {
      aggiungi('recupero', tratti[t].blocchi)
    }
  }

  // In coda: forse un recupero dopo l'ultima ripetuta, poi il defaticamento.
  if (ultimoLavoro < tratti.length - 1) {
    const fondo = tratti[tratti.length - 1].blocchi
    const testaFondo = fondo[0]
    let i = 0
    if (fondo.length > 1 && (comeUnRecupero(testaFondo) || passoDi(testaFondo) > passoDi(fondo[1]) * SALTO_PASSO)) i = 1
    const [rec, defat] = taglia(fondo, i)
    aggiungi('recupero', rec)
    aggiungi('defaticamento', defat)
  }

  return passi
}

/**
 * I passi VERI, quando i giri vengono dal file FIT di un allenamento eseguito
 * sull'orologio (`giri_fonte: 'fit'`, supabase/functions/_shared/giriFit.ts):
 * ogni giro sa a quale passo apparteneva (`step`) e che cosa era (`tipo`).
 * Giri di fila con lo stesso `step` = un passo (il riscaldamento di 2 km).
 * Un giro senza `step` (lo stop dopo la fine dell'allenamento) va col passo
 * prima. Ogni passo porta `esatto: true`. `null` se i giri non hanno i passi
 * (corsa libera, giri ricostruiti dai campioni): allora si indovina dal ritmo.
 */
function passiDalFit(giri) {
  if (!Array.isArray(giri) || giri.length === 0 || !giri.every(valido)) return null
  if (!giri.some(g => Number.isInteger(g.step) && NOMI_PASSO[g.tipo])) return null
  const gruppi = []
  for (const g of giri) {
    const ultimo = gruppi[gruppi.length - 1]
    const conPasso = Number.isInteger(g.step) && NOMI_PASSO[g.tipo]
    if (ultimo && (!conPasso || ultimo.step === g.step)) ultimo.giri.push(g)
    else gruppi.push({ step: conPasso ? g.step : null, tipo: conPasso ? g.tipo : 'corsa', giri: [g] })
  }
  if (gruppi.length < 2) return null
  let numero = 0
  return gruppi.map(({ tipo, giri: dentro }) => {
    const passo = unisci(tipo, dentro)
    if (tipo === 'corsa') passo.numero = ++numero
    passo.esatto = true
    return passo
  })
}

export const NOMI_PASSO = {
  riscaldamento: 'Riscaldamento',
  corsa: 'Corsa',
  recupero: 'Recupero',
  defaticamento: 'Defaticamento',
}
