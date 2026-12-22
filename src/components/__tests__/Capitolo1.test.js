import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { capitolo1 } from '../tutorial/capitolo1'
import { NOME_APP } from '../../lib/marchio'

// Il capitolo 1 del tutorial del coach, «Il primo allenamento» (spec
// 2026-12-19-tutorial-coach §3): i passi come dati. Qui si controlla che
// ogni tasto che il capitolo cerca esista davvero nel sorgente (chi rinomina
// un `data-guida` lo scopre qui, non dal coach bloccato), che ogni «fai» sappia
// quando è finito, e i testi.

const passi = capitolo1('u1')
const nomi = (g) => (g == null ? [] : Array.isArray(g) ? g : [g])

/** Tutti i file .js/.jsx di src, tranne i test e il capitolo stesso. */
function sorgenti(dir = 'src') {
  return readdirSync(dir).flatMap((nome) => {
    const percorso = join(dir, nome)
    if (statSync(percorso).isDirectory()) return nome === '__tests__' ? [] : sorgenti(percorso)
    return /\.jsx?$/.test(nome) && !percorso.endsWith('capitolo1.js') ? [percorso] : []
  })
}
const testi = sorgenti().map((f) => ({ f, testo: readFileSync(f, 'utf8') }))

describe('Capitolo 1: i tasti esistono', () => {
  const tutti = [...new Set(passi.flatMap((p) => nomi(p.guida)))]

  // Una riga che dice `guida` (data-guida, la prop, la chiave di VOCI) e il nome fra virgolette.
  it.each(tutti)('«%s» è un data-guida (o una prop che lo diventa) nel sorgente', (nome) => {
    const re = new RegExp(`["'\`]${nome}["'\`]`)
    const dove = testi.filter(({ testo }) => testo.split('\n').some((riga) => /guida/.test(riga) && re.test(riga)))
    expect(dove.map(({ f }) => f)).not.toEqual([])
  })

  it('i nomi del piano ci sono tutti', () => {
    for (const nome of ['nav-home', 'nav-calendario', 'nav-crea', 'nav-atleti', 'nav-libreria', 'invita-atleta',
      'atleta-esempio', 'categoria-hyrox', 'aggiungi-blocco', 'tipo-blocco', 'aggiungi-esercizio', 'genera-ia',
      'salva-workout', 'assegna', 'assegna-esempio', 'assegna-oggi', 'guarda-come-atleta']) {
      expect(tutti).toContain(nome)
    }
  })

  it('le prop `guida` diventano davvero data-guida nei componenti che le ricevono', () => {
    for (const f of ['src/components/CreaWorkoutUI.jsx', 'src/components/ImpostazioniUI.jsx', 'src/components/FoglioMisure.jsx',
      'src/components/Navbar.jsx', 'src/components/BarraAlta.jsx', 'src/components/HomeAtletaUI.jsx']) {
      expect(readFileSync(f, 'utf8')).toMatch(/data-guida=\{guida\}/)
    }
  })
})

describe('Capitolo 1: i passi', () => {
  // Ventidue dal 21/12/2026: gli inviti si mostrano in Atleti, un passo al posto di due.
  it('ventidue passi: la barra è tre, «aggiungi blocco» e «assegna» sono tre ciascuno, da Marco quattro', () => {
    expect(passi.map((p) => p.id)).toHaveLength(22)
    expect(new Set(passi.map((p) => p.id)).size).toBe(22)
    // Crea e Atleti non si mostrano nel giro della barra: li si tocca poco dopo, e lì
    // si imparano (doppioni tolti il 21/12/2026, revisione UX).
    expect(passi.map((p) => p.id)).not.toContain('barra-crea')
    expect(passi.map((p) => p.id)).not.toContain('barra-atleti')
  })

  it('ogni passo ha tipo, titolo e testo; ogni «fai» ha `finito`', () => {
    for (const p of passi) {
      expect(['fai', 'guarda']).toContain(p.tipo)
      expect(typeof p.titolo).toBe('string')
      expect(p.titolo.length).toBeGreaterThan(0)
      expect(typeof p.testo).toBe('string')
      if (p.tipo === 'fai') expect(typeof p.finito).toBe('function')
    }
  })

  it('si apre con il benvenuto, «Iniziamo» e «Salta»', () => {
    const [primo] = passi
    expect(primo.titolo).toBe(`Benvenuto in ${NOME_APP}.`)
    expect(primo.guida).toBeNull()
    expect(primo.rotta).toBe('/')
    expect(primo.bottoni).toEqual([{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }])
  })

  it('il passo finale dice cosa si guarda (la Home di Marco) e offre il capitolo 2 col suo nome', () => {
    const ultimo = passi.at(-1)
    expect(ultimo.tipo).toBe('guarda')
    expect(ultimo.bottoni).toEqual(expect.arrayContaining([
      { etichetta: 'Più tardi', azione: 'piu_tardi' },
      { etichetta: 'Programma una settimana', azione: 'capitolo2' },
    ]))
    // La fine dice il traguardo, non solo dove si è (revisione UX, 21/12/2026).
    expect(ultimo.titolo).toBe('Il tuo primo workout è arrivato a Marco.')
    expect(ultimo.testo).toMatch(/sua Home/)
    expect(ultimo.velo).toBe(false)
  })

  it('nessun testo ha emoji', () => {
    const tuttiITesti = passi.flatMap((p) => [p.titolo, p.testo, ...(p.bottoni || []).map((b) => b.etichetta)])
    for (const t of tuttiITesti) expect(t).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it('l\'ordine segue la tabella della spec', () => {
    const guide = passi.map((p) => nomi(p.guida)[nomi(p.guida).length - 1] ?? null)
    expect(guide).toEqual([
      null, 'nav-home', 'nav-calendario', 'nav-libreria',
      // Gli inviti stanno in Atleti (21/12/2026): il coach ci va con la barra, vede
      // «Invita», poi Marco. Niente più giro in Impostazioni → Codici invito.
      'nav-atleti', 'invita-atleta', 'atleta-esempio', 'nav-crea', 'categoria-hyrox',
      'aggiungi-blocco', 'tipo-blocco', 'aggiungi-esercizio', 'genera-ia', 'salva-workout',
      'assegna', 'assegna-esempio', 'assegna-oggi',
      // Da Marco a mano, senza teletrasporti: Atleti, Marco, il suo calendario, la sua Home (21/12/2026).
      'nav-atleti', 'atleta-esempio', 'calendario-atleta', 'guarda-come-atleta', null,
    ])
  })
})

describe('Capitolo 1: quando un «fai» è finito', () => {
  const passo = (guida) => passi.find((p) => p.tipo === 'fai' && nomi(p.guida).includes(guida))
  const rotta = (pathname) => ({ tipo: 'rotta', rotta: pathname, pathname })

  it('gli inviti si mostrano in Atleti, non più in Impostazioni', () => {
    expect(passi.map((p) => p.id)).not.toContain('impostazioni')
    expect(passi.map((p) => p.id)).not.toContain('codice')
    const ids = passi.map((p) => p.id)
    expect(ids.indexOf('invita')).toBe(ids.indexOf('atleti') + 1)
    expect(passi.find((p) => p.id === 'invita').rotta).toBeUndefined()
  })

  it('Atleti: si arriva in /athletes', () => {
    expect(passo('nav-atleti').finito(rotta('/athletes'))).toBe(true)
    expect(passo('nav-atleti').finito(rotta('/calendar'))).toBe(false)
  })

  it('«+»: si arriva nel builder, da telefono o da PC', () => {
    expect(passo('nav-crea').finito(rotta('/create'))).toBe(true)
    expect(passo('nav-crea').finito(rotta('/athletes'))).toBe(false)
  })

  it('i tre tocchi del blocco', () => {
    expect(passo('categoria-hyrox').finito({ tipo: 'categoria-scelta', categoria: 'Hyrox' })).toBe(true)
    expect(passo('categoria-hyrox').finito({ tipo: 'salvato' })).toBe(false)
    expect(passo('aggiungi-blocco').finito({ tipo: 'foglio-aperto', foglio: 'blocco' })).toBe(true)
    expect(passo('aggiungi-blocco').finito({ tipo: 'foglio-aperto', foglio: 'assegna' })).toBe(false)
    expect(passo('tipo-blocco').finito({ tipo: 'blocco-aggiunto' })).toBe(true)
    expect(passo('aggiungi-esercizio').finito({ tipo: 'esercizio-aggiunto' })).toBe(true)
    expect(passo('aggiungi-esercizio').finito({ tipo: 'blocco-aggiunto' })).toBe(false)
  })

  it('Salva, poi Assegna → Marco → oggi', () => {
    expect(passo('salva-workout').finito({ tipo: 'salvato' })).toBe(true)
    expect(passo('assegna').finito({ tipo: 'foglio-aperto', foglio: 'assegna' })).toBe(true)
    expect(passo('assegna-esempio').finito({ tipo: 'foglio-aperto', foglio: 'assegna-quando' })).toBe(true)
    expect(passo('assegna-esempio').finito({ tipo: 'foglio-aperto', foglio: 'assegna' })).toBe(false)
    expect(passo('assegna-oggi').finito({ tipo: 'assegnato', esempio: true })).toBe(true)
  })

  it('«Guarda come lo vede l\'atleta»: si apre la sua Home; alla scheda di Marco il coach ci arriva da sé', () => {
    const p = passo('guarda-come-atleta')
    expect(p.rotta).toBeUndefined()
    // Dopo l'assegnazione: una pausa per guardare, poi Atleti, poi Marco. Nessun passo porta lì da solo.
    const dopo = passi.slice(passi.findIndex((x) => x.id === 'assegna-oggi') + 1)
    expect(dopo.every((x) => x.rotta === undefined)).toBe(true)
    expect(passi.find((x) => x.id === 'marco-apri').pausa).toBeGreaterThan(0)
    expect(passi.find((x) => x.id === 'marco-apri').finito(rotta('/athletes'))).toBe(true)
    expect(passi.find((x) => x.id === 'marco-tocca').finito(rotta('/athletes/esempio'))).toBe(true)
    expect(p.finito(rotta('/athletes/esempio/come-atleta'))).toBe(true)
    expect(p.finito(rotta('/athletes/esempio'))).toBe(false)
  })
})

describe('Capitolo 1: la Libreria, telefono e PC', () => {
  const libreria = (desktop) => capitolo1('u1', { desktop }).find((p) => p.id === 'barra-libreria')

  it('sul telefono si accende «Libreria», sul PC solo la pillola «Modelli»: il titolo dice quella', () => {
    expect(libreria(false).titolo).toBe('Libreria')
    expect(libreria(true).titolo).toBe('Modelli')
    expect(libreria(false).guida).toEqual(expect.arrayContaining(['nav-libreria', 'nav-modelli']))
  })

  it('Marco è «su questo telefono» sul telefono e «su questo computer» sul PC', () => {
    const marco = (desktop) => capitolo1('u1', { desktop }).find((p) => p.id === 'marco').testo
    expect(marco(false)).toMatch(/solo su questo telefono:/)
    expect(marco(true)).toMatch(/solo su questo computer:/)
  })

  it('«Crea»: sul telefono il + giallo, sul PC il tasto Crea workout per nome', () => {
    const crea = (desktop) => capitolo1('u1', { desktop }).find((p) => p.id === 'crea').testo
    expect(crea(false)).toBe('Tocca il tasto giallo con il +.')
    expect(crea(true)).toBe('Tocca Crea workout, il tasto giallo in alto.')
  })

  it('i testi della Libreria e del codice d\'invito', () => {
    expect(libreria(false).testo).toBe('I workout che hai creato, i modelli da riusare e i numeri dei tuoi atleti.')
    // Il tasto si chiama «Invita» sul telefono e «Invita atleta» sul PC.
    const invita = (desktop) => capitolo1('u1', { desktop }).find((p) => p.id === 'invita').testo
    expect(invita(false)).toMatch(/^Tocca Invita e /)
    expect(invita(true)).toMatch(/^Tocca Invita atleta e /)
    expect(readFileSync('src/components/AtletiUI.jsx', 'utf8')).toContain('Invita')
    expect(readFileSync('src/components/AtletiDesktop.jsx', 'utf8')).toContain('Invita atleta')
  })
})

describe('Capitolo 1: il passo dell\'IA', () => {
  const ia = (contesto) => capitolo1('u1', contesto).find((p) => p.guida === 'genera-ia')

  it('IA accesa (o non ancora letta): «L\'IA lo scrive per te.»', () => {
    expect(ia({ iaAbilitata: true }).titolo).toBe("L'IA lo scrive per te.")
    expect(ia().titolo).toBe("L'IA lo scrive per te.")
  })

  it('IA non ancora abilitata: «L\'IA si attiva quando ti abilitiamo.»', () => {
    expect(ia({ iaAbilitata: false }).titolo).toBe("L'IA si attiva quando ti abilitiamo.")
  })
})

// «Mai bloccati» (piano 2026-12-20, Task 4): «Riportami lì» torna al passo
// `ritorno` (quello che apre il foglio del tasto), «Salta questo passo» arriva
// a `saltaFinoA` (il primo passo dopo quelli che dipendono da questo).
describe('Capitolo 1: dove tornare e fin dove saltare', () => {
  const varianti = [
    capitolo1('u1'), capitolo1('u1', { iaAbilitata: false }), capitolo1('u1', { desktop: true }),
  ]
  const p = (id) => passi.find((x) => x.id === id)

  it('ritorno e saltaFinoA puntano a passi esistenti, in avanti o indietro come si deve', () => {
    for (const lista of varianti) {
      const indice = (id) => lista.findIndex((x) => x.id === id)
      lista.forEach((x, i) => {
        if (x.ritorno != null) {
          expect(indice(x.ritorno), `${x.id} → ${x.ritorno}`).toBeGreaterThanOrEqual(0)
          expect(indice(x.ritorno), `${x.id} → ${x.ritorno}`).toBeLessThanOrEqual(i)
        }
        if (x.saltaFinoA != null) expect(indice(x.saltaFinoA), `${x.id} → ${x.saltaFinoA}`).toBeGreaterThan(i)
      })
    }
  })

  it('i valori fissati dal piano', () => {
    expect(p('tipo').ritorno).toBe('blocco')
    expect(p('assegna-marco').ritorno).toBe('assegna')
    expect(p('assegna-oggi').ritorno).toBe('assegna')
    expect(p('blocco').saltaFinoA).toBe('ia')
    expect(p('tipo').saltaFinoA).toBe('ia')
    expect(p('esercizio').saltaFinoA).toBe('ia')
    // Saltando si va comunque da Marco, a mano: il primo passo dopo l'assegnazione.
    expect(p('salva').saltaFinoA).toBe('marco-apri')
    expect(p('assegna').saltaFinoA).toBe('marco-apri')
    expect(p('assegna-marco').saltaFinoA).toBe('marco-apri')
  })

  it('con la stessa regola: senza il builder aperto, o senza una disciplina, si salta fino a Marco', () => {
    // Senza «+» non c'è il builder, senza Hyrox non ci sono né i blocchi né «Salva workout».
    expect(p('crea').saltaFinoA).toBe('marco-apri')
    expect(p('categoria').saltaFinoA).toBe('marco-apri')
  })

  it('Salta su Aggiungi blocco non lascia un passo impossibile', () => {
    // Tipo ed esercizio esistono solo con un blocco: si arriva all'IA, che si guarda.
    expect(p('blocco').saltaFinoA).toBe('ia')
    expect(p('ia').tipo).toBe('guarda')
  })
})

describe('Capitolo 1: i testi', () => {
  const varianti = [
    capitolo1('u1'), capitolo1('u1', { iaAbilitata: false }), capitolo1('u1', { desktop: true }),
  ]

  it('i testi stanno nel fumetto (al massimo 90 caratteri), anche quelli per tasto', () => {
    for (const lista of varianti) {
      for (const x of lista) {
        for (const t of [x.testo, ...Object.values(x.testoPer || {})]) expect(t.length, `${x.id}: «${t}»`).toBeLessThanOrEqual(90)
      }
    }
  })

  it('«Scegli Marco»: un testo per la lista e uno per Procedi, che non ripete «Toccalo nella lista»', () => {
    const p = passi.find((x) => x.id === 'assegna-marco')
    expect(Object.keys(p.testoPer).sort()).toEqual([...nomi(p.guida)].sort())
    expect(p.testoPer['assegna-procedi']).toContain('Procedi')
    expect(p.testoPer['assegna-procedi']).not.toContain('nella lista')
  })

  it('il benvenuto non promette tempi che il capitolo non mantiene, e Marco si presenta per quello che serve', () => {
    expect(passi[0].testo).not.toMatch(/due minuti/)
    const marco = passi.find((x) => x.id === 'marco')
    expect(marco.testo).toMatch(/primo workout/)
    expect(marco.testo).not.toMatch(/quando vuoi/)
    // «Atleti» non ripete Marco: lo presenta il passo dopo.
    expect(passi.find((x) => x.id === 'atleti').testo).not.toMatch(/Marco/)
  })

  it('salvato il workout, «Assegnalo a Marco» aspetta: prima si guarda la scheda', () => {
    const p = passi.find((x) => x.id === 'assegna')
    expect(p.pausa).toBeGreaterThanOrEqual(1200)
    expect(p.pausa).toBeLessThanOrEqual(2500)
  })

  it('«Aggiungi un esercizio»: nel foglio dei movimenti un testo corto, che non ripete «+ Esercizio»', () => {
    const p = passi.find((x) => x.id === 'esercizio')
    expect(Object.keys(p.testoPer).sort()).toEqual([...nomi(p.guida)].sort())
    expect(p.testoPer['scegli-esercizio']).toContain('Aggiungi esercizio')
    expect(p.testoPer['scegli-esercizio']).not.toContain('Tocca Esercizio')
    expect(p.testoPer['scegli-esercizio'].length).toBeLessThanOrEqual(70)
    expect(p.testoPer['aggiungi-esercizio']).toContain('Esercizio')
  })

  it('«Scegli il tipo»: con i tempi aperti non ripete «Tocca EMOM»', () => {
    const p = passi.find((x) => x.id === 'tipo')
    expect(Object.keys(p.testoPer).sort()).toEqual([...nomi(p.guida)].sort())
    expect(p.testoPer['tipo-blocco']).toContain('EMOM')
    expect(p.testoPer['parametri-blocco']).toContain('Aggiungi blocco')
    expect(p.testoPer['parametri-blocco']).not.toContain('Tocca EMOM')
  })

  it('«Scegli il tipo»: il titolo vale anche sopra i tempi, e «oggi» non suona come «può andare»', () => {
    expect(passi.find((x) => x.id === 'tipo').titolo).not.toMatch(/tipo/)
    expect(passi.find((x) => x.id === 'assegna-oggi').titolo).not.toMatch(/va bene/)
  })

  it('«Assegna» non ripete «Tocca qui», che il fumetto dice già', () => {
    expect(passi.find((x) => x.id === 'assegna').testo).not.toMatch(/Tocca qui/)
  })

  // Ogni «fai» nomina il tasto con la parola che c'è sullo schermo, e la parola
  // c'è davvero nel componente: chi rinomina un tasto lo scopre qui.
  it.each([
    ['atleti', 'Atleti', 'src/components/Navbar.jsx'],
    ['categoria', 'Hyrox', 'src/pages/CreateWorkout.jsx'],
    ['blocco', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['tipo', 'EMOM', 'src/pages/CreateWorkout.jsx'],
    ['tipo', 'Aggiungi blocco', 'src/pages/CreateWorkout.jsx'],
    ['esercizio', 'Esercizio', 'src/pages/CreateWorkout.jsx'],
    ['esercizio', 'Aggiungi esercizio', 'src/pages/CreateWorkout.jsx'],
    ['salva', 'Salva workout', 'src/pages/CreateWorkout.jsx'],
    ['assegna', 'Assegna ad atleta', 'src/pages/WorkoutDetail.jsx'],
    ['assegna-marco', 'Procedi', 'src/pages/WorkoutDetail.jsx'],
    ['assegna-oggi', 'Conferma', 'src/pages/WorkoutDetail.jsx'],
    ['come-atleta', 'Guarda come lo vede l\'atleta', 'src/components/SchedaAtletaUI.jsx'],
  ])('«%s» nomina «%s», che c\'è sullo schermo', (id, etichetta, file) => {
    expect(passi.find((x) => x.id === id).testo).toContain(etichetta)
    expect(readFileSync(file, 'utf8')).toContain(etichetta)
  })
})
