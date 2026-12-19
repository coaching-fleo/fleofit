// caricaCapitolo.js — i passi di un capitolo del tutorial, caricati quando
// servono (capitolo1.js e capitolo2.js, file a parte e pigri).
//
// `import.meta.glob` e non `import('./capitolo1')`: un file che non c'è non
// rompe la build, e il capitolo semplicemente non si apre. Il modulo esporta
// una funzione con il suo nome: `capitolo1(uid) => Passo[]`,
// `capitolo2(uid) => Record<'A'|…|'E', Passo[]>`.

const CAPITOLI = import.meta.glob('./capitolo[12].js')

/** La funzione dei passi di quel capitolo, o null (file assente, errore di rete). */
export async function caricaCapitolo(nome) {
  const carica = CAPITOLI[`./${nome}.js`]
  if (!carica) return null
  try {
    const modulo = await carica()
    return typeof modulo?.[nome] === 'function' ? modulo[nome] : null
  } catch (e) {
    console.warn('Capitolo del tutorial non caricato:', e)
    return null
  }
}
