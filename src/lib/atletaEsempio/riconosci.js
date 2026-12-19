// Il riconoscimento di Marco, da solo: poche righe, così le pagine lo importano
// senza portarsi dietro i dati finti (che stanno in index.js, importato in modo pigro).
export const ID_ESEMPIO = 'esempio'
export const PREFISSO_WORKOUT = 'esempio-w-'

export const eEsempio = (id) =>
  typeof id === 'string' && (id === ID_ESEMPIO || id.startsWith(PREFISSO_WORKOUT))
