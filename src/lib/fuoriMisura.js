// Statistiche d'uso: le rotte che restano FUORI dalla misura (spec §5) — la
// landing, la TV e la pagina ponte dell'invito: pagine pubbliche, nessun uso
// dell'app. Un posto solo, perché lo chiedono due file: `App.jsx`
// (SchermataVista, SegnaliAttrito) e `avvioStatistiche.js` (la prima schermata
// dopo che l'utente è noto). Sta in un file suo apposta: i test che fingono
// `avvioStatistiche` non devono fingere anche questo.
import { matchPath } from 'react-router-dom'

export const ROTTE_FUORI_DALLA_MISURA = ['/benvenuto', '/tv', '/invito/:codice']

export const fuoriMisura = (p) =>
  typeof p === 'string' && ROTTE_FUORI_DALLA_MISURA.some(r => matchPath({ path: r, end: true }, p))
