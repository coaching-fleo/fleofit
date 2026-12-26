// Le abitudini nel report atleta (26/12/2026): quando si
// allena, cosa salta, cosa piace. Funzioni pure su righe già lette. Le formule
// vengono da dove esistono già: parte trascorsa dal report, pausa da `mappaAderenza`.
import { parseISO } from 'date-fns'
import { CATEGORIE_ANALISI, mappaAderenza } from '../analisi'
import { parteTrascorsa } from '../reportSettimanale'
import { categoriaDi } from '../categorie'
import { riepilogoGradimento } from '../gradimento'

export const GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']
export const MINIMO_SEDUTE = 3
export const QUOTA_CRITICA = 0.4

const NOME_CATEGORIA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym', Custom: 'Libero' }

const fatta = (r) => r.status === 'completed'
const sezioni = (r) => r.workouts?.sections
const eGara = (r) => categoriaDi(sezioni(r)) === 'Event' || sezioni(r)?.isEvent === true
const nellaSettimana = (r, s) => r.completed_date >= s.da && r.completed_date <= s.a

const conta = (sedute) => {
  const fatte = sedute.filter(fatta).length
  return { fatte, saltate: sedute.length - fatte, totale: sedute.length }
}

/**
 * Le sedute del periodo, senza gare. `tutte`: quelle dei giorni trascorsi;
 * `contate`: le stesse senza le settimane in pausa, che come nell'aderenza non
 * fanno né fatte né saltate.
 */
export function sedutePeriodo({ atleta, righe = [], settimane = [] }) {
  const allenamenti = righe.filter(r => r?.completed_date && !eGara(r))
  const celle = mappaAderenza([atleta], allenamenti, settimane)[0]?.celle || []
  const inPausa = settimane.map((_, i) => celle[i]?.stato === 'pausa')
  const perSettimana = settimane.map(s => parteTrascorsa(allenamenti.filter(r => nellaSettimana(r, s)), s))
  return {
    tutte: perSettimana.flat(),
    contate: perSettimana.filter((_, i) => !inPausa[i]).flat(),
  }
}

/** I sette giorni da lunedì: [{ nome, fatte, saltate, totale }]. */
export const giorniDellaSettimana = (sedute = []) => GIORNI.map((nome, i) => ({
  nome, ...conta(sedute.filter(r => (parseISO(r.completed_date).getDay() + 6) % 7 === i)),
}))

/** Il giorno con la quota di saltate più alta, o `null` sotto le due soglie. */
export function giornoCritico(giorni = []) {
  const quota = (g) => g.saltate / g.totale
  return giorni
    .filter(g => g.totale >= MINIMO_SEDUTE && quota(g) >= QUOTA_CRITICA)
    .sort((a, b) => quota(b) - quota(a) || b.saltate - a.saltate)[0] ?? null
}

/** I giorni saltati quanto quello critico: citarne uno solo assolverebbe gli altri. */
export const giorniAllaPari = (giorni, critico) => (critico
  ? giorni.filter(g => g.saltate === critico.saltate && g.totale === critico.totale)
  : [])

const perCategoria = (sedute) => CATEGORIE_ANALISI
  .map(categoria => ({ categoria, nome: NOME_CATEGORIA[categoria], sedute: sedute.filter(r => categoriaDi(sezioni(r)) === categoria) }))
  .filter(c => c.sedute.length > 0)

const categorieFatte = (sedute) => perCategoria(sedute)
  .map(({ categoria, nome, sedute: sue }) => ({ categoria, nome, ...conta(sue) }))

/** I giorni della settimana, quello che salta, le categorie e il gradimento. */
export function abitudiniDi({ atleta, righe = [], settimane = [] }) {
  const { tutte, contate } = sedutePeriodo({ atleta, righe, settimane })
  const giorni = giorniDellaSettimana(contate)
  return { giorni, critico: giornoCritico(giorni), categorie: categorieFatte(contate), gradimento: riepilogoGradimento(tutte.filter(fatta)) }
}
