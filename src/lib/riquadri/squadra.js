// Il quadro del report della SQUADRA: le stesse tessere per una settimana, per
// ventisei e per le date libere, come `quadro.js` per un atleta solo.
// Due specie di numeri, e non si mescolano:
//  · quello che è successo NEL PERIODO (allenamenti, tempo, sforzo), che segue la categoria scelta;
//  · chi guardare ADESSO (da richiamare, da scaricare…), che è il verdetto di `reportSettimanale`
//    sull'ultima settimana del periodo e guarda sempre tutti gli allenamenti: chi non fa Hyrox
//    non è «da richiamare» solo perché si è filtrato Hyrox.
// Le settimane di pausa non entrano in nessun numero (`sedutePeriodo`).
import { differenceInCalendarWeeks, format, subWeeks } from 'date-fns'
import { VERDETTI, caricoDi, decimale, feedbackDi, oreMinuti, reportSettimanale, scartoRpeDi, settimanaReport } from '../reportSettimanale'
import { CATEGORIE_ANALISI, mappaAderenza } from '../analisi'
import { categoriaDi } from '../categorie'
import { fasciaComeStai, mediaComeStaiPer } from '../comeStai'
import { riepilogoGradimento } from '../gradimento'
import { inPausa } from '../pausa'
import { rpeDichiarato } from '../rpe'
import { ultimoAllenamento } from '../tabellaAtleti'
import { sedutePeriodo } from './abitudini'
import { giorniDuri, sforzoPrevisto } from './carico'
import { comeSta, media, nel, passiDi, punti } from './quadro'

export const COLONNE_SQUADRA = [
  { titolo: 'Allenamento', guida: 'allenamenti', righe: ['carico', 'sforzo', 'duri', 'piace'] },
  { titolo: 'Atleti', guida: 'attivi', righe: ['fermo', 'scarica', 'aderenza', 'carica'] },
  { titolo: 'Tempo', guida: 'tempo', righe: ['Hyrox', 'Running', 'Gym', 'Custom'] },
]
/** I verdetti che chiedono di fare qualcosa. «Senza programma» no: gli risponde «Settimana prossima». */
export const DA_GUARDARE = ['fermo', 'scarica', 'aderenza']

const NOME_CATEGORIA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym', Custom: 'Libero' }
const MINIMO_GIUDIZIO = 3
const STESSO_GIORNO = ' Se la settimana è ancora in corso, il confronto con quella prima si ferma allo stesso giorno.'
const ORE_SCRITTE = 600 // fino a dieci ore «4 h 10 min», oltre solo le ore
const fatta = (r) => r.status === 'completed'
const uno = (n) => (n == null ? null : decimale(Math.round(n * 10) / 10))
const conta = (n, singolare, plurale) => `${n} ${n === 1 ? singolare : plurale}`
const migliaia = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const nomeDi = (a) => [a?.name, a?.surname].filter(Boolean).join(' ').trim() || 'Atleta'

/** «Davide Ricci, Alessio Costa e altri 50». */
export function nomiBrevi(persone, quanti = 2) {
  const nomi = persone.slice(0, quanti).map(p => p.nome)
  const resto = persone.length - nomi.length
  if (resto > 0) return `${nomi.join(', ')} e ${resto === 1 ? 'un altro' : `altri ${resto}`}`
  return nomi.join(' e ')
}

/** Le settimane con cui confrontare UNA settimana: quella prima, ferma allo stesso giorno. */
export const settimanaPrima = (oggi, scarto) =>
  [scarto === 0 ? settimanaReport(subWeeks(oggi, 1), 0) : settimanaReport(oggi, scarto - 1)].map(s => ({ ...s, chiave: s.da }))

/** «+12% sul periodo prima», o `null` se prima non c'era niente: «+∞%» non dice nulla. */
function confronto(valore, prima, nomePrima) {
  if (!(prima > 0) || valore == null) return null
  const p = Math.round((valore - prima) / prima * 100)
  return p === 0 ? `Come ${nomePrima.come}` : `${p > 0 ? '+' : '−'}${Math.abs(p)}% ${nomePrima.su}`
}

/** Le sedute di ogni atleta nel periodo, fuori le gare e le settimane in pausa. */
function perAtleta(atleti, righe, settimane) {
  const di = new Map(atleti.map(a => [a.id, []]))
  for (const r of righe) di.get(r?.athlete_id)?.push(r)
  return new Map(atleti.map(a => [a.id, sedutePeriodo({ atleta: a, righe: di.get(a.id), settimane }).contate]))
}

function allenamenti({ contate, passi, regole }) {
  const fatte = contate.filter(fatta).length
  const quota = contate.length ? Math.round(fatte / contate.length * 100) : null
  const di = (p, stato) => contate.filter(r => nel(r.completed_date, p) && fatta(r) === stato).length
  return {
    chiave: 'allenamenti', titolo: 'Allenamenti fatti', valore: contate.length ? String(fatte) : null, unita: `su ${contate.length}`,
    frase: contate.length ? `Aderenza ${quota}%` : 'Nessun allenamento da contare finora',
    guarda: contate.length >= MINIMO_GIUDIZIO && quota < regole.aderenzaBassa, grafico: 'barre',
    punti: punti(passi, p => di(p, true)).map((x, i) => ({ ...x, resto: passi[i].futuro ? 0 : di(passi[i], false) })),
    spiega: 'La parte piena sono gli allenamenti fatti, quella vuota i saltati. Contano solo i giorni già passati, senza gli atleti in pausa.',
  }
}

function carico({ chiuse, primaChiuse, passi, nomePrima }) {
  const c = caricoDi(chiuse)
  const senza = c.senzaRpe ? `${c.senzaRpe} senza RPE` : null
  const scarto = c.parziale ? null : confronto(c.punti, caricoDi(primaChiuse).punti, nomePrima)
  return {
    chiave: 'carico', titolo: 'Carico', valore: c.punti > 0 ? `${c.parziale ? '≈' : ''}${migliaia(c.punti)}` : null,
    frase: senza ?? scarto ?? (c.punti > 0 ? 'Minuti per RPE' : 'Manca l’RPE'), grafico: 'barre',
    punti: punti(passi, p => { const x = caricoDi(chiuse.filter(r => nel(r.completed_date, p))); return x.sessioni && !x.misurate ? null : x.punti }),
    scrivi: migliaia, spiega: 'Minuti per RPE dichiarato. Le sedute senza RPE restano fuori: in quel caso il numero porta il segno ≈.' + STESSO_GIORNO,
  }
}

function sforzo({ chiuse, passi, regole }) {
  const s = sforzoPrevisto(chiuse)
  return {
    chiave: 'sforzo', titolo: 'Sforzo', valore: s.dichiarato == null ? null : decimale(s.dichiarato), unita: 'su 10',
    frase: s.previsto == null ? 'Servono due sedute con l’RPE' : `Previsto ${decimale(s.previsto)}`,
    guarda: s.valore != null && Math.abs(s.valore) >= regole.scartoRpe, grafico: 'linea', min: 0, max: 10,
    punti: punti(passi, p => media(chiuse.filter(r => nel(r.completed_date, p)).map(r => rpeDichiarato(r.notes)).filter(v => v != null))),
    scrivi: uno, spiega: 'Quanto hanno dichiarato di faticare (RPE), in media, contro lo sforzo che avevi previsto tu.',
  }
}

function duri({ chiuse, passi }) {
  const d = giorniDuri(chiuse)
  return {
    chiave: 'duri', titolo: 'Sedute dure', valore: d.duri == null ? null : String(d.duri), unita: `su ${d.conRpe}`,
    frase: d.duri == null ? 'Manca l’RPE' : `Il ${Math.round(d.duri / d.conRpe * 100)}% di quelle con l’RPE`, grafico: 'barre',
    punti: punti(passi, p => giorniDuri(chiuse.filter(r => nel(r.completed_date, p))).duri ?? 0), spiega: 'Le sedute con RPE da 8 in su.',
  }
}

function gradimento({ chiuse, passi }) {
  const g = riepilogoGradimento(chiuse)
  const quota = (righe) => { const x = riepilogoGradimento(righe); return x && Math.round(x.si / x.risposte * 100) }
  return {
    chiave: 'piace', titolo: 'Gradimento', valore: g ? String(g.si) : null, unita: g ? `su ${g.risposte}` : '',
    frase: g ? 'Allenamenti piaciuti' : 'Nessuna risposta', guarda: !!g && g.risposte >= MINIMO_GIUDIZIO && g.si / g.risposte < 0.5,
    grafico: 'linea', min: 0, max: 100, punti: punti(passi, p => quota(chiuse.filter(r => nel(r.completed_date, p)))), scrivi: (v) => `${v}%`,
    spiega: 'Le risposte a «Ti è piaciuto?» dopo gli allenamenti. Il grafico è la quota di sì.',
  }
}

function attivi({ chiuse, presenti, passi }) {
  const quanti = (righe) => new Set(righe.map(r => r.athlete_id)).size
  const n = quanti(chiuse)
  const mancano = presenti - n
  return {
    chiave: 'attivi', titolo: 'Si sono allenati', valore: presenti ? String(n) : null, unita: `su ${presenti}`,
    frase: !presenti ? 'Tutti in pausa' : mancano ? `${conta(mancano, 'non ha', 'non hanno')} chiuso niente` : 'Tutti, almeno una volta',
    grafico: 'barre', punti: punti(passi, p => quanti(chiuse.filter(r => nel(r.completed_date, p)))),
    spiega: 'Gli atleti con almeno un allenamento chiuso, senza quelli in pausa.',
  }
}

const GRUPPI = {
  fermo: ['Da richiamare', 'Nessuno è fermo', 'Non chiudono un allenamento da troppi giorni.'],
  scarica: ['Da scaricare', 'Nessuno sta esagerando', 'Il carico è salito troppo, o faticano più di quanto avevi previsto. Le soglie sono quelle delle tue regole.'],
  aderenza: ['Aderenza bassa', 'Nessuno sta saltando troppo', 'Hanno saltato troppi allenamenti dell’ultima settimana, secondo le tue regole.'],
  carica: ['Puoi caricare', 'Nessuno per ora', 'Hanno seguito la settimana e hanno margine, secondo le tue regole.'],
}
const gruppi = (report) => Object.entries(GRUPPI).map(([chiave, [titolo, nessuno, spiega]]) => {
  const persone = report.gruppi[chiave].map(({ id, nome, foto, motivo }) => ({ id, nome, foto, motivo }))
  return {
    chiave, titolo, valore: String(persone.length), frase: persone.length ? nomiBrevi(persone) : nessuno,
    guarda: persone.length > 0 && DA_GUARDARE.includes(chiave), grafico: 'volti', persone, spiega,
  }
})

const tempoScritto = (minuti) => (minuti >= ORE_SCRITTE
  ? { valore: String(Math.round(minuti / 60)), unita: 'ore' } : { valore: oreMinuti(minuti), unita: '' })
const minutiPer = (chiuse, passi) => punti(passi, p => caricoDi(chiuse.filter(r => nel(r.completed_date, p))).minuti)

function tempi({ contate, chiuse, primaChiuse, passi, nomePrima }) {
  const minuti = caricoDi(chiuse).minuti
  const totale = {
    chiave: 'tempo', titolo: 'Ore di allenamento', ...(chiuse.length ? tempoScritto(minuti) : { valore: null }),
    frase: !chiuse.length ? 'Nessun allenamento chiuso' : confronto(minuti, caricoDi(primaChiuse).minuti, nomePrima) ?? 'Stimate dai workout',
    grafico: 'barre', punti: minutiPer(chiuse, passi), scrivi: oreMinuti,
    spiega: 'La durata è quella stimata dai workout che hanno chiuso. I minuti veri dell’orologio li trovi nel report di ogni atleta.' + STESSO_GIORNO,
  }
  return [totale, ...CATEGORIE_ANALISI.map(categoria => {
    const sue = contate.filter(r => categoriaDi(r.workouts?.sections) === categoria)
    const fatte = sue.filter(fatta)
    return {
      chiave: categoria, titolo: NOME_CATEGORIA[categoria], ...(fatte.length ? tempoScritto(caricoDi(fatte).minuti) : { valore: null }),
      frase: sue.length ? `${fatte.length} su ${sue.length} fatti` : 'Niente in programma',
      grafico: 'barre', punti: minutiPer(fatte, passi), scrivi: oreMinuti, spiega: 'La durata stimata degli allenamenti chiusi di questo tipo.',
    }
  })]
}

function comeStanno({ atleti, comeStai, settimane, passi }) {
  const t = comeSta({ comeStai, settimane, passi })
  const medie = atleti.map(a => ({ id: a.id, nome: nomeDi(a), foto: a.photo_url || null, media: mediaComeStaiPer(comeStai, a.id, settimane) })).filter(a => a.media != null)
  const male = medie.filter(a => fasciaComeStai(a.media).chiave === 'male').sort((a, b) => a.media - b.media)
    .map(a => ({ ...a, motivo: `In media ${decimale(a.media)} su 5` }))
  const tutte = medie.length ? media(medie.map(a => a.media)) : null
  return {
    ...t, chiave: 'comesta', titolo: 'Come sta la squadra', valore: tutte == null ? null : uno(tutte), unita: 'su 5', guarda: male.length > 0, persone: male,
    frase: !medie.length ? 'Nessuno ha risposto a «Come stai oggi»' : male.length ? `Non ${male.length === 1 ? 'sta' : 'stanno'} bene: ${nomiBrevi(male)}` : `${conta(medie.length, 'atleta ha', 'atleti hanno')} risposto, nessuno sta male`,
    spiega: 'La media delle risposte prima di allenarsi, da 1 a 5. Più la barra è alta, meglio stanno.',
  }
}

const statoPasso = (sue, p, pausa) => {
  if (pausa) return 'pausa'
  const qui = sue.filter(r => nel(r.completed_date, p))
  if (!qui.length) return 'niente'
  const quota = qui.filter(fatta).length / qui.length
  return quota === 1 ? 'fatto' : quota === 0 ? 'saltato' : 'parte'
}

/** Una riga per atleta: i numeri del periodo e il verdetto dell'ultima settimana. In pausa in fondo. */
export function tabellaSquadra({ atleti, sedute, righe, settimane, passi, comeStai, report }) {
  const verdetti = new Map(report.righe.map((r, i) => [r.id, { ...r, ordine: i }]))
  const fine = settimane.at(-1).a
  const ultime = ultimoAllenamento(righe.filter(r => r.completed_date <= fine))
  const celle = new Map(mappaAderenza(atleti, righe, settimane).map(m => [m.atleta.id, m.celle]))
  return atleti.map(a => {
    const sue = sedute.get(a.id)
    const chiuse = sue.filter(fatta)
    const c = caricoDi(chiuse)
    const v = verdetti.get(a.id)
    const pausa = inPausa(a)
    return {
      id: a.id, nome: nomeDi(a), foto: a.photo_url || null, pausa, ordine: v?.ordine ?? Infinity,
      verdetto: v?.verdetto ?? null, etichetta: pausa ? 'In pausa' : VERDETTI[v?.verdetto]?.etichetta ?? '', motivo: v?.motivo ?? '',
      daGuardare: DA_GUARDARE.includes(v?.verdetto), sedute: chiuse.length, assegnate: sue.length,
      aderenza: sue.length ? Math.round(chiuse.length / sue.length * 100) : null,
      minuti: chiuse.length ? c.minuti : null, ore: chiuse.length ? Math.round(c.minuti / 6) / 10 : null,
      rpeMedio: c.rpeMedio, scartoRpe: scartoRpeDi(chiuse).valore,
      // Lunedì mattina il rapporto di tutti è zero: è una settimana non cominciata, non uno scarico.
      acwr: v?.acwr || null, comeSta: mediaComeStaiPer(comeStai, a.id, settimane), ultima: ultime.get(a.id) ?? null,
      passi: passi.map((p, i) => ({ nome: p.nome, stato: p.futuro ? 'niente' : statoPasso(sue, p, settimane.length > 1 ? celle.get(a.id)[i]?.stato === 'pausa' : pausa) })),
    }
  }).sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome))
}

/** Cosa guardare per primo, in una frase. */
function cosaGuardare(report, daVenire) {
  const parole = { fermo: 'da richiamare', scarica: 'da scaricare', aderenza: 'con aderenza bassa' }
  const parti = DA_GUARDARE.filter(g => report.gruppi[g].length).map(g => `${report.gruppi[g].length} ${parole[g]}`)
  const quanti = DA_GUARDARE.reduce((n, g) => n + report.gruppi[g].length, 0)
  return {
    quanti,
    titolo: quanti ? conta(quanti, 'atleta da guardare', 'atleti da guardare') : report.squadra.atleti ? 'Nessuno da guardare' : 'Tutti gli atleti sono in pausa',
    motivo: quanti ? `${parti.join(', ')}.` : report.squadra.atleti ? 'Gli atleti che segui sono nei parametri delle tue regole.' : 'Torneranno nei numeri quando riprendono.',
    daVenire: daVenire > 0 ? `${conta(daVenire, 'allenamento è ancora', 'allenamenti sono ancora')} in programma nei giorni che restano.` : null,
  }
}

const scartoDi = (settimana, oggi) => Math.min(0, differenceInCalendarWeeks(settimana.inizio, oggi, { weekStartsOn: 1 }))

export function quadroSquadra({ atleti = [], righe = [], settimane, precedenti, comeStai = [], categoria = null, regole, oggi }) {
  const ultima = settimane.at(-1)
  const passi = passiDi(settimane, oggi)
  const report = reportSettimanale(atleti, righe, { oggi, scarto: scartoDi(ultima, oggi), regole })
  const scelte = categoria ? righe.filter(r => categoriaDi(r.workouts?.sections) === categoria) : righe
  const sedute = perAtleta(atleti, scelte, settimane)
  const contate = [...sedute.values()].flat()
  const chiuse = contate.filter(fatta)
  const primaChiuse = [...perAtleta(atleti, scelte, precedenti).values()].flat().filter(fatta)
  const lungo = settimane.length > 1 || !!ultima.intera
  const nomePrima = lungo ? { su: 'sul periodo prima', come: 'nel periodo prima' } : { su: 'sulla settimana prima', come: 'la settimana prima' }
  const presenti = mappaAderenza(atleti, righe, settimane).filter(m => m.celle.some(c => c.stato !== 'pausa')).length
  const visti = new Set(atleti.map(a => a.id))
  const risposte = comeStai.filter(r => visti.has(r.athlete_id))
  const d = { atleti, contate, chiuse, primaChiuse, passi, settimane, regole, nomePrima, presenti, comeStai: risposte }
  const suoi = new Set(contate.map(r => r.id))
  const oggiIso = format(oggi, 'yyyy-MM-dd')
  const seguiti = new Set(atleti.filter(a => !inPausa(a)).map(a => a.id))
  const daVenire = scelte.filter(r => seguiti.has(r.athlete_id) && r.completed_date >= oggiIso && r.completed_date <= ultima.a && !fatta(r) && !suoi.has(r.id)).length
  return {
    tessere: [allenamenti(d), carico(d), sforzo(d), duri(d), gradimento(d), attivi(d), ...gruppi(report), ...tempi(d)],
    comeSta: comeStanno(d),
    fare: cosaGuardare(report, daVenire),
    righe: tabellaSquadra({ atleti, sedute, righe: scelte, settimane, passi, comeStai: risposte, report }),
    prossima: report.prossima,
    feedback: feedbackDi(chiuse, new Map(atleti.map(a => [a.id, nomeDi(a)])), settimane.length > 1 ? 'd MMM' : 'EEE d'),
    inPausa: report.inPausa,
  }
}
