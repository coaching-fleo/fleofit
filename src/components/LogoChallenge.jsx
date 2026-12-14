import marchio from '../assets/marchio/pushfit-challenge.webp'
import { NOME_APP } from '../lib/marchio'

// L'immagine intera (3000×638) è alta 1,76 volte le lettere PUSHFIT: logo,
// spazio e CHALLENGE. Lo stampa tools/logo-challenge.py (ALTO_SU_LETTERE)
// quando rigenera le immagini.
const ALTO_SU_LETTERE = 1.76

/**
 * Il marchio della PUSHFIT CHALLENGE: il logo PUSHFIT di sempre e sotto
 * «CHALLENGE» bianco, pesante, inclinato come il logo e largo quanto lui.
 *
 * È UN'IMMAGINE sola, non testo: deve essere identico su iPhone, Android,
 * web e TV (sulla TV si vede enorme), e una parola scritta prenderebbe il
 * carattere di ogni dispositivo. La fa tools/logo-challenge.py, che
 * allinea la C alla gamba della P e la E alla T seguendo la pendenza.
 *
 * `altezza` in px è l'altezza delle lettere PUSHFIT, come in `<Logo />`:
 * l'immagine è alta `altezza × 1,76`, la larghezza segue (×8,28).
 * ⚠️ La C sporge a sinistra della P (allineamento inclinato): allineato a
 * sinistra, il logo risulta rientrato di circa 0,32 × altezza.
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
