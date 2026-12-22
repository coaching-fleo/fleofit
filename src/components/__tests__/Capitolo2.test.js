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
const desktop = capitolo2('u1', { workoutId: 'w-capitolo1', desktop: true })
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
    for (const nome of ['modelli-allenamenti', 'modelli-settimane', 'salva-sezione', 'miei-modelli',
      'salva-allenamento', 'salva-modello', 'card-allenamento', 'nuova-settimana', 'settimana-nome',
      'settimana-giorni', 'aggiungi-seduta-lunedi', 'seduta-da-salvato', 'seduta-modello', 'aggiungi-seduta-mercoledi',
      'seduta-corsa', 'aggiungi-seduta-venerdi', 'da-settimana-salvata', 'settimana-avanti',
      'settimana-menu', 'menu-assegna-settimana', 'settimana-assegna', 'nav-libreria', 'libreria-modelli', 'modelli-indietro',
      'nav-atleti', 'atleta-esempio', 'nav-crea', 'per-chi-esempio', 'per-chi-avanti', 'prepara-mese', 'seduta-menu',
      'sposta-giorno', 'gia-in-calendario', 'assegna-mese', 'per-chi-foglio']) {
      expect(guide).toContain(nome)
    }
  })

  it('le prop `guida` diventano davvero data-guida nei componenti che le ricevono', () => {
    for (const f of ['src/components/CorniceFoglio.jsx', 'src/components/ModelliUI.jsx', 'src/components/scheletri/RiproponiUI.jsx']) {
      expect(readFileSync(f, 'utf8')).toMatch(/data-guida=\{guida\}/)
    }
    // FoglioPerChi la passa alla cornice: sul foglio intero, titolo compreso (21/12/2026).
    expect(readFileSync('src/components/scheletri/FoglioPerChi.jsx', 'utf8')).toMatch(/<CorniceFoglio[^>]*guida=\{guida\}/)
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

  // Revisione UX del 21/12/2026: nessuna pagina si apre da sola. Il coach ci arriva
  // toccando i tasti veri (Libreria → Modelli → la scheda); le sole due `rotta` rimaste
  // partono da un bottone del fumetto che dice dove porta.
  it('nessuna pagina si apre da sola: ogni `rotta` segue un bottone che la nomina', () => {
    for (const quali of [tappe, senzaWorkout, desktop]) {
      const fila = TAPPE.flatMap((t) => quali[t])
      fila.forEach((p, i) => {
        if (!p.rotta || p.id === 'e-fine') return
        const prima = fila[i - 1]
        expect(prima?.tipo, p.id).toBe('guarda')
        expect(prima.bottoni?.[0]?.azione, p.id).toBe('avanti')
        expect(prima.bottoni[0].etichetta, p.id).toMatch(/^Apri /)
      })
      // Più `e-fine`, che resta sulla stessa seduta e chiude soltanto il foglio di prova.
      expect(fila.filter((p) => p.rotta && p.id !== 'e-fine').map((p) => p.id)).toEqual(quali === senzaWorkout ? ['e-per-chi'] : ['b-blocco', 'e-per-chi'])
    }
  })

  it('A: parte dove si è, porta il coach in Modelli dalla barra e spiega i tre modelli in un passo', () => {
    expect(tappe.A[0].rotta).toBeUndefined()
    expect(tappe.A[0].bottoni).toEqual([{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }])
    expect(tappe.A.map((p) => p.id)).toEqual(['a-benvenuto', 'a-libreria', 'a-modelli', 'a-tre'])
    expect(tappe.A.map((p) => ultimo(p.guida))).toEqual([null, 'nav-libreria', 'libreria-modelli', null])
    // Sul PC la barra porta già in Modelli: il passo della Libreria non c'è.
    expect(desktop.A.map((p) => p.id)).toEqual(['a-benvenuto', 'a-libreria', 'a-tre'])
    expect(desktop.A[1].guida).toBe('nav-modelli')
    // Sul PC i tre tipi sono il menu a sinistra: il passo lo accende e lo dice.
    expect(desktop.A.at(-1).guida).toBe('modelli-tipi')
    expect(desktop.A.at(-1).titolo).toMatch(/a sinistra/)
    expect(tappe.A.at(-1).titolo).not.toMatch(/sinistra/)
    const tre = tappe.A.at(-1)
    expect(tre).toMatchObject({ tipo: 'guarda', velo: false })
    expect(tre.testo).toMatch(/sezione/i)
    expect(tre.testo).toMatch(/allenamento/i)
    expect(tre.testo).toMatch(/settimana/i)
  })

  it('B: un bottone riapre il workout del capitolo 1; senza workout il coach tocca +', () => {
    expect(tappe.B[0]).toMatchObject({ id: 'b-riapri', tipo: 'guarda', guida: null })
    // Il capitolo 2 può partire giorni dopo il primo: nessun testo dice «di prima».
    const testi = Object.values(tappe).flat().flatMap((p) => [p.titolo, p.testo, ...Object.values(p.testoPer || {})])
    expect(testi.filter((t) => /di prima|salvato prima/.test(t || ''))).toEqual([])
    expect(tappe.B[0].titolo).toBe('Partiamo da un tuo workout.')
    // Chi apre il capitolo 2 senza il primo non sa chi è Marco: il primo passo lo presenta.
    expect(tappe.A[0].testo).toMatch(/Marco, l'atleta di esempio/)
    expect(tappe.B[0].bottoni).toEqual([{ etichetta: 'Apri il workout', azione: 'avanti' }])
    expect(tappe.B[1].rotta).toBe('/create?edit=w-capitolo1')
    expect(ultimo(tappe.B[1].guida)).toBe('salva-sezione')
    expect(senzaWorkout.B[0]).toMatchObject({ id: 'b-crea', guida: 'nav-crea' })
    expect(senzaWorkout.B.map((p) => ultimo(p.guida))).toEqual(
      ['nav-crea', 'categoria-hyrox', 'aggiungi-blocco', 'tipo-blocco', ...tappe.B.slice(1).map((p) => ultimo(p.guida))])
    // Poi uguale: il blocco si salva, si salva l'allenamento, si prova il blocco, lo si trova in Modelli.
    // L'allenamento PRIMA della prova del blocco: se no il blocco inserito ci finiva dentro due volte (21/12/2026).
    expect(tappe.B.slice(1).map((p) => ultimo(p.guida))).toEqual(
      ['salva-sezione', 'salva-allenamento', 'aggiungi-blocco', 'nav-libreria', 'libreria-modelli', 'modelli-allenamenti', 'card-allenamento'])
    expect(desktop.B.slice(1).map((p) => ultimo(p.guida))).toEqual(
      ['salva-sezione', 'salva-allenamento', 'aggiungi-blocco', 'nav-modelli', 'card-allenamento'])
    // Trovato si guarda: dirlo basta, aprirlo era un passo in più.
    expect(tappe.B.at(-1)).toMatchObject({ id: 'b-trovato', tipo: 'guarda' })
    expect(tappe.B.at(-1).testo).toMatch(/Assegna/)
  })

  it('C: in Settimane dalla barra, poi la guida della settimana, che si salva con «Assegna ora»', () => {
    expect(tappe.C.map((p) => ultimo(p.guida))).toEqual([
      'nav-libreria', 'libreria-modelli', 'modelli-indietro', 'nuova-settimana', 'settimana-nome', 'settimana-giorni',
      'aggiungi-seduta-lunedi', 'aggiungi-seduta-mercoledi', 'aggiungi-seduta-venerdi', 'da-settimana-salvata', 'settimana-avanti',
      'settimana-riepilogo', 'settimana-assegna',
    ])
    expect(desktop.C.map((p) => p.id).slice(0, 3)).toEqual(['c-libreria', 'c-settimane', 'c-nuova'])
    expect(desktop.C[1].guida).toBe('modelli-settimane')
    expect(tappe.C.find((p) => p.id === 'c-nuova').rotta).toBeUndefined()
    // «Parti da una settimana salvata» si guarda e basta.
    // Prima di «Assegna ora» il riepilogo della settimana intera si guarda (21/12/2026).
    expect(tappe.C.filter((p) => p.tipo === 'guarda').map((p) => p.id)).toEqual(['c-da-settimana', 'c-riepilogo'])
    expect(tappe.C.find((p) => p.id === 'c-avanti').finito({ tipo: 'settimana-passo', passo: 4 })).toBe(true)
    expect(tappe.C.find((p) => p.id === 'c-avanti').finito({ tipo: 'settimana-passo', passo: 3 })).toBe(false)
    // «Assegna ora» porta dritti all'assegnazione: «Lo faccio dopo» mandava in Home.
    expect(tappe.C.at(-1)).toMatchObject({ id: 'c-salva', guida: 'settimana-assegna' })
  })

  it('D: si riprende anche da fuori (Libreria → Modelli → Settimane → Assegna), poi Marco, il mese, «Assegna»', () => {
    expect(nomi(tappe.D.find((p) => p.id === 'd-per-chi').guida)).toContain('per-chi-esempio')
    expect(tappe.D.map((p) => ultimo(p.guida))).toEqual(
      ['nav-libreria', 'libreria-modelli', 'modelli-indietro', 'settimana-menu', 'bozza-ricomincia', 'prepara-mese', 'gia-in-calendario', 'seduta-menu', 'seduta-spostata', 'assegna-mese'])
    expect(tappe.D.every((p) => !p.rotta)).toBe(true)
  })

  it('E: da Marco senza teletrasporto, la seduta si apre col bottone, la fine porta al codice', () => {
    expect(tappe.E.map((p) => p.id)).toEqual(['e-atleti', 'e-marco', 'e-calendario', 'e-cambia', 'e-per-chi', 'e-fine'])
    expect(tappe.E.slice(2).every((p) => p.tipo === 'guarda')).toBe(true)
    expect(tappe.E[2].guida).toBe('calendario-atleta')
    expect(tappe.E[3].bottoni).toEqual([{ etichetta: 'Apri una seduta di Marco', azione: 'avanti' }])
    const foglio = tappe.E.find((p) => p.guida === 'per-chi-foglio')
    expect(foglio.rotta).toBe(`/workout/${SEDUTA_PER_CHI}?athlete_id=esempio&prova_per_chi=1`)
    // La seduta esiste davvero fra quelle di Marco.
    expect(workoutEsempio(SEDUTA_PER_CHI, new Date(), 'u1')).not.toBeNull()
    const fine = tappe.E.at(-1)
    expect(fine.titolo).toBe('Adesso sai programmare.')
    expect(fine.rotta).toBe(`/workout/${SEDUTA_PER_CHI}?athlete_id=esempio`)
    expect(foglio.rotta.startsWith(fine.rotta)).toBe(true)
    // Il codice si spiega: cos'è e cosa succede dopo (il committente, 21/12/2026: «non si capisce»).
    expect(fine.bottoni[0]).toEqual({ etichetta: 'Invita un atleta', azione: 'codice' })
    expect(fine.testo).toMatch(/invito/)
    expect(fine.testo).toMatch(/si iscrivono/)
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
    expect(passo('b-libreria').finito(rotta('/libreria'))).toBe(true)
    expect(passo('b-libreria').finito(rotta('/create?edit=w'))).toBe(false)
    expect(passo('b-modelli').finito(rotta('/modelli'))).toBe(true)
    expect(passo('b-allenamenti').finito(rotta('/modelli?tipo=allenamento'))).toBe(true)
    expect(passo('b-allenamenti').finito(rotta('/modelli'))).toBe(false)
    expect(passo('b-crea', senzaWorkout).finito(rotta('/create'))).toBe(true)
  })

  it('gli spostamenti già fatti valgono subito: chi è già lì non tocca di nuovo', () => {
    // Già in Modelli (o oltre): Libreria e Modelli sono fatti.
    for (const id of ['a-libreria', 'c-libreria']) {
      expect(passo(id).finito(rotta('/modelli?tipo=allenamento')), id).toBe(true)
      expect(passo(id).finito(rotta('/libreria')), id).toBe(true)
      expect(passo(id).finito(rotta('/')), id).toBe(false)
    }
    // Arrivati all'assegnazione con «Assegna ora», la strada da fuori è già fatta.
    const assegna = rotta('/scheletri/sk1/riproponi')
    for (const id of ['d-libreria', 'd-modelli', 'd-settimane', 'd-assegna']) expect(passo(id).finito(assegna), id).toBe(true)
    expect(passo('d-libreria').finito(rotta('/'))).toBe(false)
    // Assegnato a Marco, la pagina di Marco si apre da sola (Riproponi): Atleti e Marco sono fatti.
    expect(passo('e-atleti').finito(rotta('/athletes/esempio'))).toBe(true)
    expect(passo('e-atleti').finito(rotta('/athletes'))).toBe(true)
    expect(passo('e-marco').finito(rotta('/athletes/esempio'))).toBe(true)
  })

  // Prova del 21/12/2026: ripreso dentro la guida, il tutorial chiedeva la Libreria, che lì non c'è.
  it('C: chi riprende già dentro la guida della settimana salta la strada per Modelli', () => {
    for (const r of ['/scheletri/nuovo', '/create?bozza_scheletro=nuovo&voce=2']) {
      for (const id of ['c-libreria', 'c-modelli', 'c-settimane', 'c-nuova']) expect(passo(id).finito(rotta(r))).toBe(true)
    }
    // Il builder qualunque non è la guida.
    expect(passo('c-nuova').finito(rotta('/create'))).toBe(false)
    expect(passo('c-libreria').finito(rotta('/create'))).toBe(false)
  })

  it('C: la guida delle settimane passa di schermata, le sedute tornano dal builder, la settimana si salva', () => {
    expect(passo('c-settimane').finito(rotta('/modelli?tipo=settimana'))).toBe(true)
    expect(passo('c-settimane').finito(rotta('/modelli?tipo=allenamento'))).toBe(false)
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
    expect(passo('c-salva').finito(rotta('/scheletri/sk1/riproponi'))).toBe(true)
    expect(passo('c-salva').finito(rotta('/'))).toBe(false)
  })

  // Prova del 21/12/2026: «Salva workout» acceso su una corsa vuota portava a «Dati
  // mancanti». Prima la fase («Nuova fase» copre tutto: il suo tasto ha un testo suo).
  // Prova del 21/12/2026: dopo lo spostamento, «Già in calendario» indicava il lunedì appena svuotato.
  it('D: «Già in calendario» viene prima dello spostamento', () => {
    const ids = tappe.D.map((p) => p.id)
    expect(ids.indexOf('d-gia')).toBeLessThan(ids.indexOf('d-sposta'))
    expect(ids.indexOf('d-da-quando')).toBeLessThan(ids.indexOf('d-gia'))
  })

  it('D: dopo lo spostamento si guarda la seduta nel giorno nuovo, poi si assegna', () => {
    const ids = tappe.D.map((p) => p.id)
    expect(ids.slice(ids.indexOf('d-sposta'))).toEqual(['d-sposta', 'd-spostata', 'd-conferma'])
    expect(passo('d-spostata').tipo).toBe('guarda')
    expect(readFileSync('src/components/scheletri/MeseRiproposta.jsx', 'utf8')).toContain("'seduta-spostata'")
  })

  // Prova del 21/12/2026: tornando su Assegna con una bozza, il tutorial la dava per persa.
  it('D: con una bozza su Assegna, quella di Marco si continua e salta «Da quando»', () => {
    const g = passo('d-per-chi').guida
    expect(g).toEqual(expect.arrayContaining(['bozza-continua', 'bozza-ricomincia']))
    expect(passo('d-per-chi').finito({ tipo: 'riproponi-passo', passo: 'mese' })).toBe(true)
    expect(passo('d-per-chi').finito({ tipo: 'riproponi-passo', passo: 'avviso' })).toBe(false)
    expect(passo('d-da-quando').finito({ tipo: 'riproponi-passo', passo: 'mese' })).toBe(true)
    const ui = readFileSync('src/components/scheletri/RiproponiUI.jsx', 'utf8')
    expect(ui).toContain("'bozza-continua'")
    expect(ui).toContain("'bozza-ricomincia'")
  })

  it('E: Atleti dice dove sta, e «Per chi?» aspetta il foglio', () => {
    const pc = capitolo2('u', { desktop: true }).E
    const tel = capitolo2('u', { desktop: false }).E
    expect(pc.find((p) => p.id === 'e-atleti').testo).toMatch(/barra in alto/)
    expect(tel.find((p) => p.id === 'e-atleti').testo).toMatch(/barra in basso/)
    expect(tel.find((p) => p.id === 'e-per-chi').pausa).toBeGreaterThan(0)
  })

  it('D: «Per chi?» e lo spostamento hanno un testo per ogni tasto', () => {
    // Con il menu aperto il fumetto non parla più del ⋯ (prova del 21/12/2026).
    expect(passo('d-assegna').testoPer['menu-assegna-settimana']).toMatch(/^Tocca Assegna/)
    expect(passo('d-da-quando').fumetto).toBe('sotto')
    expect(passo('d-per-chi').testoPer['per-chi-avanti']).toMatch(/Marco è scelto.*Avanti/)
    expect(Object.keys(passo('d-sposta').testoPer).sort()).toEqual(['seduta-menu', 'sposta-giorni', 'sposta-giorno'])
  })

  it('C: prima di Avanti, una seduta rimasta vuota si toglie o si completa', () => {
    const g = passo('c-avanti').guida
    expect(g.indexOf('seduta-vuota')).toBeLessThan(g.indexOf('settimana-avanti'))
    expect(passo('c-avanti').testoPer['seduta-vuota']).toMatch(/Da completare.*X/)
  })

  it.each(['c-lunedi', 'c-mercoledi', 'c-venerdi'])('C: «%s» fa aggiungere la fase prima di far salvare', (id) => {
    const g = passo(id).guida
    expect(g.indexOf('aggiungi-fase')).toBeLessThan(g.indexOf('prima-fase'))
    expect(g.indexOf('prima-fase')).toBeLessThan(g.indexOf('salva-workout'))
  })

  it('C: il venerdì porta a «Da un allenamento salvato», non a una disciplina (builder vuoto)', () => {
    expect(passo('c-venerdi').guida).toContain('seduta-da-salvato')
    expect(passo('c-venerdi').guida).not.toContain('seduta-scelta')
  })

  it('C: nel builder e nei fogli il coach scrive da sé (passi liberi), il buco segue il foglio', () => {
    // Anche il lunedì: senza allenamenti salvati il coach torna a «Categorie», e un velo lo chiuderebbe in un giro.
    for (const id of ['c-nome', 'c-giorni', 'c-lunedi', 'c-mercoledi', 'c-venerdi']) expect(passo(id).libero).toBe(true)
    expect(passo('c-lunedi').testo).toMatch(/Se non ne hai, torna a Categorie/)
    // Il primo nome che si vede vince: builder, poi il foglio, poi il tasto del giorno.
    expect(passo('c-lunedi').guida).toEqual(['aggiungi-fase', 'prima-fase', 'salva-workout', 'seduta-modello', 'seduta-da-salvato', 'aggiungi-seduta-lunedi'])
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
// primo passo della tappa dopo, o a `e-cambia` (saltando settimana o assegnazione).
describe('Capitolo 2: dove tornare e fin dove saltare', () => {
  const inFila = (quali) => TAPPE.flatMap((t) => quali[t].map((p) => ({ ...p, tappa: t })))
  const passo = (id, quali = tappe) => Object.values(quali).flat().find((p) => p.id === id)

  it('ritorno e saltaFinoA puntano a passi esistenti, in avanti o indietro come si deve', () => {
    for (const quali of [tappe, senzaWorkout, desktop]) {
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
          // Nella tappa, la prima della tappa dopo, o «e-cambia» (la tappa E
          // senza il calendario, che parla di settimane assegnate).
          const dopo = TAPPE[TAPPE.indexOf(p.tappa) + 1]
          const ok = fila[j].tappa === p.tappa || (dopo && quali[dopo][0].id === p.saltaFinoA) || p.saltaFinoA === 'e-cambia'
          expect(ok, `${p.id} → ${p.saltaFinoA}: nella tappa, la prima della tappa dopo o e-cambia`).toBe(true)
        }
      })
    }
  })

  it('i valori, passo per passo', () => {
    const attesi = {
      'b-blocco': { saltaFinoA: 'b-allenamento' },
      'b-allenamento': { saltaFinoA: 'c-libreria' },
      // Senza settimana non c'è niente da assegnare, e senza assegnare il calendario
      // di Marco non ha le settimane: si salta a «Cambiare una seduta».
      'c-libreria': { saltaFinoA: 'e-cambia' },
      'c-modelli': { saltaFinoA: 'e-cambia' },
      'c-settimane': { saltaFinoA: 'e-cambia' },
      'c-nuova': { saltaFinoA: 'e-cambia' },
      'c-nome': { saltaFinoA: 'e-cambia' },
      'c-giorni': { saltaFinoA: 'e-cambia' },
      'd-libreria': { saltaFinoA: 'e-cambia' },
      'd-modelli': { saltaFinoA: 'e-cambia' },
      'd-settimane': { saltaFinoA: 'e-cambia' },
      'd-assegna': { saltaFinoA: 'e-cambia' },
      'd-per-chi': { saltaFinoA: 'e-cambia' },
      'd-da-quando': { ritorno: 'd-per-chi', saltaFinoA: 'e-cambia' },
      'd-conferma': { saltaFinoA: 'e-cambia' },
    }
    for (const p of Object.values(tappe).flat()) {
      expect({ ritorno: p.ritorno, saltaFinoA: p.saltaFinoA }, p.id)
        .toEqual({ ritorno: undefined, saltaFinoA: undefined, ...attesi[p.id] })
    }
    // Senza il workout del capitolo 1: il blocco nuovo si fa in tre tocchi.
    expect(passo('b-crea', senzaWorkout).saltaFinoA).toBe('c-libreria')
    expect(passo('b-categoria', senzaWorkout).saltaFinoA).toBe('c-libreria')
    expect(passo('b-aggiungi', senzaWorkout).saltaFinoA).toBe('c-libreria')
    expect(passo('b-tipo', senzaWorkout)).toMatchObject({ ritorno: 'b-aggiungi', saltaFinoA: 'c-libreria' })
  })

  it('Salta su Aggiungi blocco non lascia un passo impossibile', () => {
    // Senza un blocco non c'è niente da salvare come sezione né come allenamento:
    // si va alla settimana tipo, che non ne ha bisogno.
    expect(passo('b-aggiungi', senzaWorkout).saltaFinoA).toBe('c-libreria')
    expect(tappe.C[0].id).toBe('c-libreria')
  })
})

describe('Capitolo 2: i testi', () => {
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

  // Sul telefono, da un elenco di Modelli a Settimane si passa per la freccia indietro:
  // il fumetto dice cosa toccare su ognuno dei due tasti.
  it.each(['c-settimane', 'd-settimane'])('«%s» sul telefono ha un testo per la freccia e uno per Settimane', (id) => {
    const p = [...tappe.C, ...tappe.D].find((x) => x.id === id)
    expect(Object.keys(p.testoPer).sort()).toEqual([...nomi(p.guida)].sort())
    expect(p.testoPer['modelli-indietro']).toMatch(/freccia/)
    expect(p.testoPer['modelli-settimane']).toMatch(/Settimane/)
  })

  it.each([
    ['c-lunedi', 'aggiungi-seduta-lunedi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-lunedi', 'seduta-da-salvato', 'Da un allenamento salvato', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-lunedi', 'seduta-modello', 'Categorie', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-lunedi', 'salva-workout', 'Salva seduta', 'src/pages/CreateWorkout.jsx'],
    ['c-mercoledi', 'aggiungi-seduta-mercoledi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-mercoledi', 'seduta-corsa', 'Corsa', 'src/lib/scheletri.js'],
    ['c-mercoledi', 'salva-workout', 'Salva seduta', 'src/pages/CreateWorkout.jsx'],
    ['c-mercoledi', 'prima-fase', 'Aggiungi la prima fase', 'src/pages/CreateWorkout.jsx'],
    ['b-tipo', 'tipo-blocco', 'WarmUp', 'src/pages/CreateWorkout.jsx'],
    ['b-tipo', 'parametri-blocco', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['b-blocco', 'salva-modello', 'Salva', 'src/components/FoglioModello.jsx'],
    ['b-allenamento', 'salva-allenamento', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['b-allenamento', 'salva-modello', 'Salva', 'src/components/FoglioModello.jsx'],
    ['b-dai-modelli', 'aggiungi-blocco', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['b-dai-modelli', 'miei-modelli', 'Blocchi salvati', 'src/components/ModelliUI.jsx'],
    ['c-avanti', 'seduta-vuota', 'Da completare', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-mercoledi', 'aggiungi-fase', 'Aggiungi fase', 'src/pages/CreateWorkout.jsx'],
    ['c-venerdi', 'aggiungi-seduta-venerdi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-venerdi', 'seduta-da-salvato', 'Da un allenamento salvato', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-venerdi', 'prima-fase', 'Aggiungi la prima fase', 'src/pages/CreateWorkout.jsx'],
    ['c-lunedi', 'prima-fase', 'Aggiungi la prima fase', 'src/pages/CreateWorkout.jsx'],
    ['c-venerdi', 'seduta-modello', 'Categorie', 'src/components/scheletri/ScheletriUI.jsx'],
    ['c-venerdi', 'salva-workout', 'Salva seduta', 'src/pages/CreateWorkout.jsx'],
  ])('«%s» sul tasto «%s» nomina «%s», che c\'è sullo schermo', (id, guida, etichetta, file) => {
    // b-tipo c'è solo senza il workout del capitolo 1.
    const p = [...Object.values(tappe).flat(), ...Object.values(senzaWorkout).flat()].find((x) => x.id === id)
    expect(p.testoPer[guida]).toContain(etichetta)
    expect(readFileSync(file, 'utf8')).toContain(etichetta)
  })

  it('i ritocchi di testo: niente virgola prima di «e scegli», «il mese» si assegna al maschile', () => {
    const passo = (id) => Object.values(tappe).flat().find((p) => p.id === id)
    expect(passo('d-sposta').testo).not.toMatch(/, e scegli/)
    // «Ora assegnalo» non diceva cosa: ora lo nomina (prova sul telefono, 21/12/2026).
    expect(passo('d-conferma').titolo).toBe('Ora assegna il mese a Marco.')
    expect(passo('c-venerdi').fumetto).toBe('sotto')
    // Riletti a schermo sul telefono (21/12/2026): niente doppioni fra titolo e testo, e un
    // titolo di b-tipo che vale anche sopra i tempi del blocco.
    // b-categoria e b-tipo ci sono solo senza il workout del capitolo 1.
    const senza = (id) => Object.values(senzaWorkout).flat().find((p) => p.id === id)
    expect(senza('b-categoria').testo).not.toMatch(/tocca Hyrox/i)
    expect(senza('b-tipo').titolo).not.toMatch(/tipo/)
    expect(passo('d-sposta').titolo).toBe('Sposta una seduta.')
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
    ['c-mercoledi', 'Salva seduta', 'src/pages/CreateWorkout.jsx'],
    ['c-venerdi', 'Aggiungi seduta', 'src/components/scheletri/SettimanaScheletro.jsx'],
    ['c-salva', 'Assegna ora', 'src/components/scheletri/GuidaScheletri.jsx'],
    ['a-modelli', 'Modelli', 'src/pages/Libreria.jsx'],
    ['b-allenamenti', 'Allenamenti', 'src/pages/Modelli.jsx'],
    ['c-settimane', 'Settimane', 'src/pages/Modelli.jsx'],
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
    const nuova = (q) => q.C.find((p) => p.id === 'c-nuova').testo
    expect(nuova(desktop)).toContain('Nuova settimana')
    expect(nuova(capitolo2('u1', { desktop: false }))).toMatch(/Tocca Nuovo\b/)
    expect(readFileSync('src/pages/Modelli.jsx', 'utf8')).toContain("'Nuova settimana'")
  })
})
