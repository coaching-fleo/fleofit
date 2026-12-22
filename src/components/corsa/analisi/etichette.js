// Come si chiamano le due corse nel confronto: con la loro data. Se sono dello stesso giorno, «Prima» e «Dopo».
import { createContext } from 'react'
export const Etichette = createContext(['Prima', 'Dopo'])
export const maiuscola = (t) => t[0].toUpperCase() + t.slice(1)
/** `['l'8 nov', 'il 6 dic']`, da mettere in una frase. */
export const quandoCorse = ([a, b]) => (a === 'Prima' ? ['nella prima', 'nella seconda'] : [a, b].map(g => `${/^(8|11) /.test(g) ? "l'" : 'il '}${g}`))
