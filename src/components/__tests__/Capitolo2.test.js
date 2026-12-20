import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { capitolo2, SEDUTA_PER_CHI } from '../tutorial/capitolo2'
import { avanza, tappaDiPartenza } from '../../lib/tutorial'
import { workoutEsempio } from '../../lib/atletaEsempio'

// Il capitolo 2 del tutorial del coach, «Programmare con i modelli» (spec
// 2026-12-19-tutorial-coach §3 e §6): i passi come dati, a tappe A–E. Come per
// il capitolo 1, ogni tasto che il capitolo cerca deve esistere nel sorgente,
// ogni «fai» deve sapere quando è finito, e la tappa E si guarda soltanto.

const TAPPE = ['A', 'B', 'C', 'D', 'E']
const tappe = capitolo2('u1', { workoutId: 'w-capitolo1' })
const senzaWorkout = capitolo2('u1', { workoutId: null })
const tutti = [...Object.values(tappe).flat(), ...Object.values(senzaWorkout).flat()]
const nomi = (g) => (g == null ? [] : Array.isArray(g) ? g : [g])
const ultimo = (g) => nomi(g)[nomi(g).length - 1] ?? null

/** Tutti i file .js/.jsx di src, tranne i test e il capitolo stesso. */
function sorgenti(dir = 'src') {
  return readdirSync(dir).flatMap((nome) => {
    const percorso = join(dir, nome)
    if (statSync(percorso).isDirectory()) return nome === '__tests__' ? [] : sorgenti(percorso)
    return /\.jsx?$/.test(nome) && !percorso.endsWith('capitolo2.js') ? [percorso] : []
  })
}
const testi = sorgenti().map((f) => ({ f, testo: readFileSync(f, 'utf8') }))

describe('Capitolo 2: i tasti esistono', () => {
  const guide = [...new Set(tutti.flatMap((p) => nomi(p.guida)))]

  it.each(guide)('«%s» è un data-guida (o una prop che lo diventa) nel sorgente', (nome) => {
    const re = new RegExp(`["'\`]${nome}["'\`]`)
    const dove = testi.filter(({ testo }) => testo.split('\n').some((riga) => /guida/i.test(riga) && re.test(riga)))
    expect(dove.map(({ f }) => f)).not.toEqual([])
  })

  it('i nomi del piano ci sono tutti', () => {
    for (const nome of ['modelli-sezioni', 'modelli-allenamenti', 'modelli-settimane', 'salva-sezione', 'miei-modelli',
      'salva-allenamento', 'salva-modello', 'card-allenamento', 'assegna-modello', 'nuova-settimana', 'settimana-nome',
      'settimana-giorni', 'aggiungi-seduta-lunedi', 'seduta-da-salvato', 'seduta-modello', 'aggiungi-seduta-mercoledi',
      'seduta-corsa', 'aggiungi-seduta-venerdi', 'da-settimana-salvata', 'settimana-avanti', 'salva-settimana',
      'settimana-menu', 'menu-assegna-settimana', 'per-chi-esempio', 'per-chi-avanti', 'prepara-mese', 'seduta-menu',
      'sposta-giorno', 'gia-in-calendario', 'assegna-mese', 'per-chi-foglio']) {
      expect(guide).toContain(nome)
    }
  })

  it('le prop `guida` diventano davvero data-guida nei componenti che le ricevono', () => {
    for (const f of ['src/components/scheletri/FoglioPerChi.jsx', 'src/components/ModelliUI.jsx', 'src/components/scheletri/RiproponiUI.jsx']) {
      expect(readFileSync(f, 'utf8')).toMatch(/data-guida=\{guida\}/)
    }
  })
})

describe('Capitolo 2: le tappe', () => {
  it('cinque tappe, A–E, ognuna con dei passi', () => {
    expect(Object.keys(tappe)).toEqual(TAPPE)
    for (const t of TAPPE) expect(tappe[t].length).toBeGreaterThan(0)
  })

  it('ogni passo ha tipo, titolo e testo; ogni «fai» ha `finito`; gli id non si ripetono', () => {
    for (const p of tutti) {
      expect(['fai', 'guarda']).toContain(p.tipo)
      expect(p.titolo.length).toBeGreaterThan(0)
      expect(typeof p.testo).toBe('string')
      if (p.tipo === 'fai') expect(typeof p.finito).toBe('function')
    }
    const ids = Object.values(tappe).flat().map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('nessun testo ha emoji', () => {
    for (const p of tutti) {
      for (const t of [p.titolo, p.testo, ...Object.values(p.testoPer || {}), ...(p.bottoni || []).map((b) => b.etichetta)]) {
        expect(t).not.toMatch(/\p{Extended_Pictographic}/u)
      }
    }
  })

  it('A: si apre in Modelli e accende le tre card dalla più piccola alla più grande', () => {
    expect(tappe.A[0].rotta).toBe('/modelli')
    expect(tappe.A[0].bottoni).toEqual([{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }])
    expect(tappe.A.every((p) => p.tipo === 'guarda')).toBe(true)
    expect(tappe.A.map((p) => ultimo(p.guida)).filter(Boolean)).toEqual(['modelli-sezioni', 'modelli-allenamenti', 'modelli-settimane'])
    expect(tappe.A.at(-1).testo).toMatch(/Le sezioni formano gli allenamenti, gli allenamenti la settimana\./)
  })

  it('B: apre il workout del capitolo 1; senza workout parte da /create e ne fa uno', () => {
    expect(tappe.B[0].rotta).toBe('/create?edit=w-capitolo1')
    expect(ultimo(tappe.B[0].guida)).toBe('salva-sezione')
    expect(senzaWorkout.B[0].rotta).toBe('/create')
    expect(senzaWorkout.B[0].guida).toBe('categoria-hyrox')
    expect(senzaWorkout.B.map((p) => ultimo(p.guida))).toEqual(
      ['categoria-hyrox', 'aggiungi-blocco', 'tipo-blocco', ...tappe.B.map((p) => ultimo(p.guida))])
    // Il resto è uguale: il blocco si salva, si ritrova, si salva l'allenamento, lo si apre.
    expect(tappe.B.map((p) => ultimo(p.guida))).toEqual(
      ['salva-sezione', 'aggiungi-blocco', 'salva-allenamento', 'card-allenamento', 'assegna-modello'])
  })

  it('C: otto passi, nell\'ordine della spec', () => {
    expect(tappe.C).toHaveLength(8)
    expect(tappe.C.map((p) => ultimo(p.guida))).toEqual([
      'nuova-settimana', 'settimana-nome', 'settimana-giorni', 'aggiungi-seduta-lunedi',
      'aggiungi-seduta-mercoledi', 'aggiungi-seduta-venerdi', 'da-settimana-salvata', 'settimana-avanti',
    ])
    expect(tappe.C[0].rotta).toBe('/modelli?tipo=settimana')
    // «Parti da una settimana salvata» si guarda e basta.
    expect(tappe.C[6].tipo).toBe('guarda')
    expect(tappe.C.filter((_, i) => i !== 6).every((p) => p.tipo === 'fai')).toBe(true)
  })

  it('D: sceglie Marco in «Per chi» (`per-chi-esempio`), poi il mese e «Assegna»', () => {
    expect(nomi(tappe.D[1].guida)).toContain('per-chi-esempio')
    expect(tappe.D.map((p) => ultimo(p.guida))).toEqual(
      ['settimana-menu', 'per-chi-esempio', 'prepara-mese', 'seduta-menu', 'gia-in-calendario', 'assegna-mese'])
    expect(tappe.D[0].rotta).toBe('/modelli?tipo=settimana')
  })

  it('E: solo da guardare, con il foglio «Solo per Marco» in prova; la fine porta al codice', () => {
    expect(tappe.E.every((p) => p.tipo === 'guarda')).toBe(true)
    const foglio = tappe.E.find((p) => p.guida === 'per-chi-foglio')
    expect(foglio.rotta).toBe(`/workout/${SEDUTA_PER_CHI}?athlete_id=esempio&prova_per_chi=1`)
    // La seduta esiste davvero fra quelle di Marco.
    expect(workoutEsempio(SEDUTA_PER_CHI, new Date(), 'u1')).not.toBeNull()
    const fine = tappe.E.at(-1)
    expect(fine.titolo).toBe('Adesso sai programmare.')
    // Le pagine di Marco si guardano: il calendario acceso, seduta e fine senza velo.
    expect(tappe.E[0].guida).toBe('calendario-atleta')
    expect(tappe.E.filter((p) => p.velo === false).map((p) => p.id)).toEqual(['e-cambia', 'e-fine'])
    expect(fine.bottoni[0]).toEqual({ etichetta: 'Manda il codice a un atleta', azione: 'codice' })
  })
})

describe('Capitolo 2: quando un «fai» è finito', () => {
  const passo = (id, quali = tappe) => Object.values(quali).flat().find((p) => p.id === id)
  const rotta = (r) => ({ tipo: 'rotta', rotta: r, pathname: r.split('?')[0] })
  const sedute = (perGiorno) => ({ tipo: 'settimana-sedute', perGiorno })

  it('B: blocco e allenamento salvati come modelli, il blocco ritrovato, l\'allenamento aperto', () => {
    expect(passo('b-blocco').finito({ tipo: 'modello-salvato', modello: 'sezione' })).toBe(true)
    expect(passo('b-blocco').finito({ tipo: 'modello-salvato', modello: 'allenamento' })).toBe(false)
    expect(passo('b-dai-modelli').finito({ tipo: 'modello-inserito' })).toBe(true)
    expect(passo('b-dai-modelli').finito({ tipo: 'blocco-aggiunto' })).toBe(false)
    expect(passo('b-allenamento').finito({ tipo: 'modello-salvato', modello: 'allenamento' })).toBe(true)
    expect(passo('b-apri').finito(rotta('/create?modello=m1'))).toBe(true)
    expect(passo('b-apri').finito(rotta('/modelli?tipo=allenamento'))).toBe(false)
  })

  it('C: la guida delle settimane passa di schermata, le sedute tornano dal builder, la settimana si salva', () => {
    expect(passo('c-nuova').finito(rotta('/scheletri/nuovo'))).toBe(true)
    expect(passo('c-nome').finito({ tipo: 'settimana-passo', passo: 2 })).toBe(true)
    expect(passo('c-nome').finito({ tipo: 'settimana-passo', passo: 1 })).toBe(false)
    expect(passo('c-giorni').finito({ tipo: 'settimana-passo', passo: 3 })).toBe(true)
    expect(passo('c-lunedi').finito(sedute([1, 0, 0, 0, 0, 0, 0]))).toBe(true)
    expect(passo('c-lunedi').finito(sedute([0, 0, 0, 0, 0, 0, 0]))).toBe(false)
    // Arrivare nella guida non basta: è già lì quando il passo comincia.
    expect(passo('c-lunedi').finito(rotta('/scheletri/nuovo'))).toBe(false)
    expect(passo('c-mercoledi').finito(sedute([1, 0, 1, 0, 0, 0, 0]))).toBe(true)
    expect(passo('c-venerdi').finito(sedute([1, 0, 1, 0, 1, 0, 0]))).toBe(false)
    expect(passo('c-venerdi').finito(sedute([1, 0, 1, 0, 2, 0, 0]))).toBe(true)
    expect(passo('c-salva').finito({ tipo: 'settimana-salvata' })).toBe(true)
  })

  it('C: nel builder e nei fogli il coach scrive da sé (passi liberi), il buco segue il foglio', () => {
    // Anche il lunedì: senza allenamenti salvati il coach torna a «Categorie», e un velo lo chiuderebbe in un giro.
    for (const id of ['c-nome', 'c-giorni', 'c-lunedi', 'c-mercoledi', 'c-venerdi']) expect(passo(id).libero).toBe(true)
    expect(passo('c-lunedi').testo).toMatch(/Se non ne hai, torna a Categorie/)
    // Il primo nome che si vede vince: builder, poi il foglio, poi il tasto del giorno.
    expect(passo('c-lunedi').guida).toEqual(['salva-workout', 'seduta-modello', 'seduta-da-salvato', 'aggiungi-seduta-lunedi'])
  })

  it('D: «Assegna», «Per chi», «Da quando», lo spostamento e l\'assegnazione', () => {
    expect(passo('d-assegna').finito(rotta('/scheletri/sk1/riproponi'))).toBe(true)
    expect(passo('d-assegna').finito(rotta('/scheletri/sk1'))).toBe(false)
    expect(passo('d-per-chi').finito({ tipo: 'riproponi-passo', passo: 'daQuando' })).toBe(true)
    expect(passo('d-da-quando').finito({ tipo: 'riproponi-passo', passo: 'mese' })).toBe(true)
    expect(passo('d-sposta').finito({ tipo: 'seduta-spostata' })).toBe(true)
    expect(passo('d-conferma').finito({ tipo: 'assegnato', esempio: true })).toBe(true)
  })
})

describe('Capitolo 2: la tappa si salva', () => {
  it('finita una tappa, lo stato ricorda la successiva: chiudendo l\'app si riparte da lì', () => {
    let stato = { capitolo1: 'fatto', capitolo2: { tappa: 'A', stato: 'in_corso' }, cardChiusa: false }
    for (let i = 1; i < TAPPE.length; i++) {
      stato = avanza(stato, 'capitolo2', TAPPE[i])
      expect(tappaDiPartenza(stato)).toBe(TAPPE[i])
      expect(tappe[tappaDiPartenza(stato)][0]).toBe(tappe[TAPPE[i]][0])
    }
  })
})

// «Mai bloccati» (piano 2026-12-20, Task 4): come nel capitolo 1, `ritorno` è il
// passo che apre il foglio o la schermata del tasto, `saltaFinoA` il primo passo
// dopo quelli che dipendono da questo. Il regista mette in fila le tappe dalla
// partenza in poi: `ritorno` resta nella tappa, `saltaFinoA` al più arriva al
// primo passo della tappa dopo.
describe('Capitolo 2: dove tornare e fin dove saltare', () => {
  const inFila = (quali) => TAPPE.flatMap((t) => quali[t].map((p) => ({ ...p, tappa: t })))
  const passo = (id, quali = tappe) => Object.values(quali).flat().find((p) => p.id === id)

  it('ritorno e saltaFinoA puntano a passi esistenti, in avanti o indietro come si deve', () => {
    for (const quali of [tappe, senzaWorkout]) {
      const fila = inFila(quali)
      const indice = (id) => fila.findIndex((p) => p.id === id)
      fila.forEach((p, i) => {
        if (p.ritorno != null) {
          const j = indice(p.ritorno)
          expect(j, `${p.id} → ${p.ritorno}`).toBeGreaterThanOrEqual(0)
          expect(j, `${p.id} → ${p.ritorno}`).toBeLessThanOrEqual(i)
          expect(fila[j].tappa, `${p.id} → ${p.ritorno}`).toBe(p.tappa)
        }
        if (p.saltaFinoA != null) {
          const j = indice(p.saltaFinoA)
          expect(j, `${p.id} → ${p.saltaFinoA}`).toBeGreaterThan(i)
          const dopo = TAPPE[TAPPE.indexOf(p.tappa) + 1]
          const ok = fila[j].tappa === p.tappa || (dopo && quali[dopo][0].id === p.saltaFinoA)
          expect(ok, `${p.id} → ${p.saltaFinoA}: nella tappa o la prima della tappa dopo`).toBe(true)
        }
      })
    }
  })

  it('i valori, passo per passo', () => {
    const attesi = {
      'b-blocco': { saltaFinoA: 'b-allenamento' },
      'b-allenamento': { saltaFinoA: 'c-nuova' },
      'b-apri': { saltaFinoA: 'c-nuova' },
      'c-nuova': { saltaFinoA: 'd-assegna' },
      'c-nome': { saltaFinoA: 'd-assegna' },
      'c-giorni': { saltaFinoA: 'd-assegna' },
      'd-assegna': { saltaFinoA: 'e-calendario' },
      'd-per-chi': { saltaFinoA: 'e-calendario' },
      'd-da-quando': { ritorno: 'd-per-chi', saltaFinoA: 'e-calendario' },
    }
    for (const p of Object.values(tappe).flat()) {
      expect({ ritorno: p.ritorno, saltaFinoA: p.saltaFinoA }, p.id)
        .toEqual({ ritorno: undefined, saltaFinoA: undefined, ...attesi[p.id] })
    }
    // Senza il workout del capitolo 1: il blocco nuovo si fa in tre tocchi.
    expect(passo('b-categoria', senzaWorkout).saltaFinoA).toBe('c-nuova')
    expect(passo('b-aggiungi', senzaWorkout).saltaFinoA).toBe('c-nuova')
    expect(passo('b-tipo', senzaWorkout)).toMatchObject({ ritorno: 'b-aggiungi', saltaFinoA: 'c-nuova' })
  })

  it('Salta su Aggiungi blocco non lascia un passo impossibile', () => {
    // Senza un blocco non c'è niente da salvare come sezione né come allenamento:
    // si va alla settimana tipo, che non ne ha bisogno.
    expect(passo('b-aggiungi', senzaWorkout).saltaFinoA).toBe('c-nuova')
    expect(passo('c-nuova').rotta).toBe('/modelli?tipo=settimana')
  })
})

describe('Capitolo 2: i testi', () => {
  const desktop = capitolo2('u1', { workoutId: 'w-capitolo1', desktop: true })
  const tuttiConPc = [...tutti, ...Object.values(desktop).flat()]

  it('i testi stanno nel fumetto (al massimo 90 caratteri), anche quelli per tasto', () => {
    for (const p of tuttiConPc) {
      for (const t of [p.testo, ...Object.values(p.testoPer || {})]) expect(t.length, `${p.id}: «${t}»`).toBeLessThanOrEqual(90)
    }
  })

  // Lunedì, mercoledì e venerdì attraversano tre schermate: il tasto del giorno, il
  // foglio «Aggiungi seduta», il builder. Ogni tasto che la guida può trovare ha il
  // suo testo, e nessun testo è per un tasto che il passo non cerca.
  it.each(['c-lunedi', 'c-mercoledi', 'c-venerdi'])('«%s» ha un testo per ogni tasto che cerca', (id) => {
    const p = tappe.C.find((x) => x.id === id)
    expect(Object.keys(p.testoPer).sort()).toEqual([...nomi(p.guida)].sort())
  })

  it.each([
    ['c-lunedi', 'aggiungi-seduta-lunedi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-lunedi', 'seduta-da-salvato', 'Da un allenamento salvato', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-lunedi', 'seduta-modello', 'Categorie', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-lunedi', 'salva-workout', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['c-mercoledi', 'aggiungi-seduta-mercoledi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-mercoledi', 'seduta-corsa', 'Corsa', 'src/lib/scheletri.js'],
    ['c-mercoledi', 'salva-workout', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['c-venerdi', 'aggiungi-seduta-venerdi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-venerdi', 'seduta-scelta', 'Da un allenamento salvato', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-venerdi', 'seduta-modello', 'Categorie', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-venerdi', 'salva-workout', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
  ])('«%s» sul tasto «%s» nomina «%s», che c\'è sullo schermo', (id, guida, etichetta, file) => {
    const p = tappe.C.find((x) => x.id === id)
    expect(p.testoPer[guida]).toContain(etichetta)
    expect(readFileSync(file, 'utf8')).toContain(etichetta)
  })

  it('i ritocchi di testo: niente virgola prima di «e scegli», «il mese» si assegna al maschile', () => {
    const passo = (id) => Object.values(tappe).flat().find((p) => p.id === id)
    expect(passo('d-sposta').testo).not.toMatch(/, e scegli/)
    expect(passo('d-conferma').titolo).toBe('Ora assegnalo.')
    expect(passo('c-mercoledi').testo).toMatch(/Aggiungi seduta, poi Corsa/)
  })

  // Ogni «fai» nomina il tasto con la parola che c'è sullo schermo, e la parola
  // c'è davvero nel componente.
  it.each([
    ['b-categoria', 'Hyrox', 'src/pages/CreateWorkout.jsx'],
    ['b-aggiungi', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['b-tipo', 'WarmUp', 'src/pages/CreateWorkout.jsx'],
    ['b-tipo', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['b-blocco', 'Salva', 'src/components/FoglioModello.jsx'],
    ['b-dai-modelli', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['b-dai-modelli', 'Blocchi salvati', 'src/components/ModelliUI.jsx'],
    ['b-allenamento', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['c-nuova', 'Nuovo', 'src/pages/Modelli.jsx'],
    ['c-nome', 'Corsa', 'src/lib/scheletri.js'],
    ['c-nome', 'Avanti', 'src/components/scheletri/GuidaScheletri.jsx'],
    ['c-giorni', 'Avanti', 'src/components/scheletri/GuidaScheletri.jsx'],
    ['c-lunedi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-lunedi', 'Categorie', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-mercoledi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-mercoledi', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['c-venerdi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-salva', 'Lo faccio dopo', 'src/components/scheletri/GuidaScheletri.jsx'],
    ['d-assegna', 'Assegna', 'src/components/scheletri/ScheletriUI.jsx'],
    ['d-per-chi', 'Avanti', 'src/components/scheletri/RiproponiUI.jsx'],
    ['d-da-quando', 'Prepara il mese', 'src/components/scheletri/RiproponiUI.jsx'],
    ['d-sposta', 'Sposta in un altro giorno', 'src/components/scheletri/RiproponiUI.jsx'],
    ['d-conferma', 'Assegna', 'src/pages/Riproponi.jsx'],
  ])('«%s» nomina «%s», che c\'è sullo schermo', (id, etichetta, file) => {
    for (const quali of [tappe, senzaWorkout]) {
      const p = Object.values(quali).flat().find((x) => x.id === id)
      if (p) expect(p.testo).toContain(etichetta)
    }
    expect(readFileSync(file, 'utf8')).toContain(etichetta)
  })

  it('il lunedì nomina «Da un allenamento salvato», il tasto del foglio (nel titolo)', () => {
    const lunedi = tappe.C.find((p) => p.id === 'c-lunedi')
    expect(`${lunedi.titolo} ${lunedi.testo}`.toLowerCase()).toContain('da un allenamento salvato')
    expect(readFileSync('src/components/scheletri/ScheletriUI.jsx', 'utf8')).toContain('Da un allenamento salvato')
  })

  it('«Nuova settimana» sul PC, «Nuovo» sul telefono', () => {
    expect(desktop.C[0].testo).toContain('Nuova settimana')
    expect(capitolo2('u1', { desktop: false }).C[0].testo).toMatch(/Tocca Nuovo\b/)
    expect(readFileSync('src/pages/Modelli.jsx', 'utf8')).toContain("'Nuova settimana'")
  })
})
