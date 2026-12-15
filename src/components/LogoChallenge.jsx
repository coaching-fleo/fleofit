import marchio from '../assets/marchio/pushfit-challenge.webp'
import { NOME_APP } from '../lib/marchio'

// L'immagine intera (1590×297) è alta 1,5 volte le lettere PUSHFIT (198 px):
// logo, spazio e CHALLENGE.
const ALTO_SU_LETTERE = 1.5

/**
 * Il marchio della PUSHFIT CHALLENGE: il logo PUSHFIT di sempre e sotto
 * «CHALLENGE» bianco, sottile e spaziato, inclinato come il logo.
 *
 * È UN'IMMAGINE sola, non testo: deve essere identico su iPhone, Android,
 * web e TV (sulla TV si vede enorme), e una parola scritta prenderebbe il
 * carattere di ogni dispositivo. Dal 15/12/2026 è la versione «scritta
 * bianca» del grafico (PushFit/(assets)/Logo challenge), ritagliata al
 * contenuto; tools/logo-challenge.py faceva quella di prima.
 *
 * `altezza` in px è l'altezza delle lettere PUSHFIT, come in `<Logo />`:
 * l'immagine è alta `altezza × 1,5`, la larghezza segue (×8,03).
 * Il bordo sinistro è la P; CHALLENGE parte più a destra e finisce sotto la T.
 *
 * Come `<Logo />` è un `<img>` vero (html-to-image lo copia così com'è) e
 * sta bene solo su fondo scuro.
 */
export default function LogoChallenge({ altezza = 24, className = '', style }) {
  return (
    <img src={marchio} alt={`${NOME_APP} CHALLENGE`} draggable={false}
      className={`inline-block select-none ${className}`}
      style={{ height: altezza * ALTO_SU_LETTERE, width: 'auto', objectFit: 'contain', objectPosition: 'left center', ...style }} />
  )
}
