import Logo from './Logo'
import { NOME_APP } from '../lib/marchio'

/*
 * Le misure del logo, in multipli della sua altezza. Le ha misurate
 * `tools/logo-challenge.py` su pushfit-logo-grande.png (6625×825), che fa
 * anche le due immagini pushfit-challenge*.png con la stessa geometria.
 */
const LARGO = 8.03            // larghezza del logo (vedi Logo.jsx)
const INCLINAZIONE = 0.426    // le lettere del logo pendono di 23,1°: 0,426 px a destra per px di altezza
const RADDRIZZATO = 7.606     // il logo raddrizzato (tolta la pendenza) è largo così
const MAIUSCOLE = 0.5         // altezza delle maiuscole di CHALLENGE
const SPAZIO = 0.25           // dal fondo del logo alla cima di CHALLENGE
// Il carattere è quello di sistema (src/index.css): le maiuscole sono alte
// circa 0,705 em in SF Pro, Roboto e Segoe. C ed E hanno 0,033 e 0,048 em
// d'aria ai lati: textLength la conta, quindi la si aggiunge per avere
// l'INCHIOSTRO largo quanto il logo.
const EM_MAIUSCOLE = 0.705
const ARIA_C = 0.033
const ARIA_E = 0.048
const SBORDO = 0.02           // C e G scendono un poco sotto la riga di base

/**
 * Il marchio della PUSHFIT CHALLENGE: il `<Logo />` di sempre e sotto
 * «CHALLENGE» bianco, pesante, inclinato come il logo e largo quanto lui.
 *
 * `altezza` in px è l'altezza delle lettere del logo, come in `<Logo />`.
 *
 * Come sta larga quanto il logo senza misurare niente: la parola è un
 * `<text>` SVG con `textLength`, e il browser allarga lo spazio fra le
 * lettere finché non è lunga così, con qualunque carattere abbia il
 * telefono o la TV. Vale anche nei test e in html-to-image (è un SVG vero).
 *
 * L'allineamento segue la pendenza: la C continua la gamba della P e la E
 * finisce sotto la T, come se le due righe fossero un parallelogramma solo.
 * Per questo la C sporge a sinistra del logo, e il contenitore comincia
 * lì: il logo sta spostato a destra di `sporge`.
 *
 * ⚠️ Niente `italic`: il corsivo dei caratteri di sistema pende 10–14°, il
 * logo 23°. La pendenza giusta la dà `skewX` su lettere dritte; un corsivo
 * inclinato ancora penderebbe il doppio.
 */
export default function LogoChallenge({ altezza = 24, className = '', style }) {
  const h = altezza
  const corpo = (MAIUSCOLE * h) / EM_MAIUSCOLE
  const base = h * (1 + SPAZIO + MAIUSCOLE)            // riga di base di CHALLENGE
  const fondo = base + SBORDO * corpo
  const sporge = INCLINAZIONE * (fondo - h)            // quanto la C va a sinistra della P
  const larghezza = sporge + LARGO * h
  const angolo = (Math.atan(INCLINAZIONE) * 180) / Math.PI
  // Le lettere si scrivono dritte e poi si inclinano: un punto a quota y
  // si sposta di INCLINAZIONE × (h − y), cioè sta fermo il fondo del logo.
  const inclina = `translate(${sporge + INCLINAZIONE * h} 0) skewX(${-angolo})`

  return (
    <div role="img" aria-label={`${NOME_APP} CHALLENGE`}
      className={`relative inline-block select-none ${className}`}
      style={{ width: larghezza, height: fondo, ...style }}>
      <Logo altezza={h} style={{ position: 'absolute', left: sporge, top: 0 }} />
      <svg aria-hidden="true" width={larghezza} height={fondo}
        viewBox={`0 0 ${larghezza} ${fondo}`}
        style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <text x={-ARIA_C * corpo} y={base} transform={inclina}
          textLength={RADDRIZZATO * h + (ARIA_C + ARIA_E) * corpo} lengthAdjust="spacing"
          fontSize={corpo} fill="#fff" className="font-black"
          style={{ fontStretch: 'expanded' }}>
          CHALLENGE
        </text>
      </svg>
    </div>
  )
}
