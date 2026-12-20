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
    for (const nome of ['nav-home', 'nav-calendario', 'nav-crea', 'nav-atleti', 'nav-libreria', 'codice-invito',
      'atleta-esempio', 'categoria-hyrox', 'aggiungi-blocco', 'tipo-blocco', 'aggiungi-esercizio', 'genera-ia',
      'salva-workout', 'assegna', 'assegna-esempio', 'assegna-oggi', 'guarda-come-atleta']) {
      expect(tutti).toContain(nome)
    }
  })

  it('le prop `guida` diventano davvero data-guida nei componenti che le ricevono', () => {
    for (const f of ['src/components/CreaWorkoutUI.jsx', 'src/components/ImpostazioniUI.jsx', 'src/components/FoglioMisure.jsx',
      'src/components/Navbar.jsx', 'src/components/BarraAlta.jsx']) {
      expect(readFileSync(f, 'utf8')).toMatch(/data-guida=\{guida\}/)
    }
  })
})

describe('Capitolo 1: i passi', () => {
  it('ventuno passi: la barra è cinque, «aggiungi blocco» e «assegna» sono tre ciascuno', () => {
    expect(passi.map((p) => p.id)).toHaveLength(21)
    expect(new Set(passi.map((p) => p.id)).size).toBe(21)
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

  it('il passo finale ha «Più tardi» e «Continua», che apre il capitolo 2', () => {
    const ultimo = passi.at(-1)
    expect(ultimo.tipo).toBe('guarda')
    expect(ultimo.bottoni).toEqual(expect.arrayContaining([
      { etichetta: 'Più tardi', azione: 'piu_tardi' },
      { etichetta: 'Continua', azione: 'capitolo2' },
    ]))
  })

  it('nessun testo ha emoji', () => {
    const tuttiITesti = passi.flatMap((p) => [p.titolo, p.testo, ...(p.bottoni || []).map((b) => b.etichetta)])
    for (const t of tuttiITesti) expect(t).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it('l\'ordine segue la tabella della spec', () => {
    const guide = passi.map((p) => nomi(p.guida)[nomi(p.guida).length - 1] ?? null)
    expect(guide).toEqual([
      null, 'nav-home', 'nav-calendario', 'nav-crea', 'nav-atleti', 'nav-libreria',
      'nav-atleti', 'atleta-esempio', 'codice-invito', 'nav-crea', 'categoria-hyrox',
      'aggiungi-blocco', 'tipo-blocco', 'aggiungi-esercizio', 'genera-ia', 'salva-workout',
      'assegna', 'assegna-esempio', 'assegna-oggi', 'guarda-come-atleta', null,
    ])
  })
})

describe('Capitolo 1: quando un «fai» è finito', () => {
  const passo = (guida) => passi.find((p) => p.tipo === 'fai' && nomi(p.guida).includes(guida))
  const rotta = (pathname) => ({ tipo: 'rotta', rotta: pathname, pathname })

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

  it('«Guarda come lo vede l\'atleta»: si apre la sua Home, partendo dalla scheda di Marco', () => {
    const p = passo('guarda-come-atleta')
    expect(p.rotta).toBe('/athletes/esempio')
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

  it('i testi della Libreria e del codice d\'invito', () => {
    expect(libreria(false).testo).toBe('I workout che hai creato, i modelli da riusare e i numeri dei tuoi atleti.')
    expect(passi.find((p) => p.id === 'codice').testo).toMatch(/fra i tuoi atleti\.$/)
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
    expect(p('salva').saltaFinoA).toBe('come-atleta')
    expect(p('assegna').saltaFinoA).toBe('come-atleta')
    expect(p('assegna-marco').saltaFinoA).toBe('come-atleta')
  })

  it('con la stessa regola: senza il builder aperto, o senza una disciplina, si salta fino a Marco', () => {
    // Senza «+» non c'è il builder, senza Hyrox non ci sono né i blocchi né «Salva workout».
    expect(p('crea').saltaFinoA).toBe('come-atleta')
    expect(p('categoria').saltaFinoA).toBe('come-atleta')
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
    ['assegna-marco', 'Procedi', 'src/pages/WorkoutDetail.jsx'],
    ['assegna-oggi', 'Conferma', 'src/pages/WorkoutDetail.jsx'],
    ['come-atleta', 'Guarda come lo vede l\'atleta', 'src/components/SchedaAtletaUI.jsx'],
  ])('«%s» nomina «%s», che c\'è sullo schermo', (id, etichetta, file) => {
    expect(passi.find((x) => x.id === id).testo).toContain(etichetta)
    expect(readFileSync(file, 'utf8')).toContain(etichetta)
  })
})
