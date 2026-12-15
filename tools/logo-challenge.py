"""Genera il logo PUSHFIT CHALLENGE: il logo PUSHFIT e sotto «CHALLENGE» bianco.

⚠️ SUPERATO il 15/12/2026: le immagini in src/assets/marchio/pushfit-challenge*
ora sono la versione «scritta bianca» del grafico (PushFit/(assets)/Logo challenge),
ritagliata. Rilanciare questo script rimette il logo di prima.

Uso (le immagini nel progetto sono uscite da questa riga, il 14/12/2026):
      python tools/logo-challenge.py --font /System/Library/Fonts/SFNS.ttf --variante "Expanded Black"
  Un altro font pesante va bene, es. --font "/System/Library/Fonts/Supplemental/Arial Black.ttf".
  SF Pro Expanded Black è largo e piatto come le lettere del logo.
  Serve Pillow (pip install pillow).

Produce, in src/assets/marchio/:
  - pushfit-challenge.png           sfondo trasparente (largo 3000 px)
  - pushfit-challenge.webp          la stessa, per l'app: la mostra LogoChallenge.jsx
  - pushfit-challenge-quadrato.png  1024×1024 su #0B0B0B, come l'icona dell'app

Come allinea: il logo è inclinato (la gamba della P sale verso destra). La
parola si scrive DRITTA, si allarga spaziando le lettere finché non è larga
quanto il logo «raddrizzato», e poi si inclina dello stesso angolo del logo,
misurato qui sotto sull'immagine. Così il bordo sinistro della C continua la
gamba della P, e il bordo destro della E continua quello della T: le due righe
fanno un parallelogramma solo.

⚠️ Il logo resta quello di `pushfit-logo-grande.png`, mai ridisegnato. Il font
non si mette nel progetto: si passa da riga di comando (sul Mac c'è già).
"""
import argparse
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RADICE = Path(__file__).resolve().parent.parent
MARCHIO = RADICE / 'src/assets/marchio'
FONDO = (11, 11, 11)  # #0B0B0B, il fondo dell'icona
PAROLA = 'CHALLENGE'


def bordi_riga(alfa, y):
    """Primo e ultimo pixel pieno della riga y (None se la riga è vuota)."""
    riga = [x for x in range(alfa.width) if alfa.getpixel((x, y)) > 128]
    return (riga[0], riga[-1] + 1) if riga else None


def misura_logo(logo):
    """L'inclinazione del logo (spostamento orizzontale per pixel di altezza)
    e i suoi bordi sinistro e destro una volta raddrizzato."""
    alfa = logo.split()[3]
    h = logo.height
    # La gamba della P è dritta: la pendenza fra una riga alta e una bassa.
    alto, basso = round(h * .1), round(h * .9)
    inclinazione = (bordi_riga(alfa, alto)[0] - bordi_riga(alfa, basso)[0]) / (basso - alto)
    # Raddrizzare = spostare ogni riga a sinistra di inclinazione × (distanza dal fondo).
    sinistra, destra = float('inf'), float('-inf')
    for y in range(0, h, 4):
        b = bordi_riga(alfa, y)
        if not b:
            continue
        spinta = inclinazione * (h - y)
        sinistra = min(sinistra, b[0] - spinta)
        destra = max(destra, b[1] - spinta)
    return inclinazione, sinistra, destra


def carica_font(percorso, variante, dimensione):
    font = ImageFont.truetype(percorso, dimensione)
    if variante:
        font.set_variation_by_name(variante)
    return font


def scrivi(font, extra):
    """«CHALLENGE» dritta, lettera per lettera con `extra` px in più fra
    l'una e l'altra, ritagliata sull'inchiostro (solo alfa)."""
    avanzamenti = [font.getlength(c) for c in PAROLA]
    margine = font.size
    tela = Image.new('L', (round(sum(avanzamenti) + extra * len(PAROLA)) + 2 * margine, 3 * margine), 0)
    disegno = ImageDraw.Draw(tela)
    x = margine
    for c, avanza in zip(PAROLA, avanzamenti):
        disegno.text((x, margine), c, font=font, fill=255)
        x += avanza + extra
    return tela.crop(tela.getbbox())


def altezza_maiuscole(font):
    """L'altezza vera dell'inchiostro della H."""
    scatola = font.getmask('H').getbbox()
    return scatola[3] - scatola[1]


def parola_dritta(font, larghezza):
    """La parola con lo spazio fra le lettere scelto perché l'INCHIOSTRO
    (non le scatole delle lettere, che hanno un po' d'aria ai lati) sia
    largo esattamente `larghezza`. Lo spazio si aggiunge fra 9 lettere,
    cioè 8 volte: l'inchiostro cresce di 8 × extra."""
    naturale = scrivi(font, 0).width
    extra = (larghezza - naturale) / (len(PAROLA) - 1)
    if extra < 0:
        raise SystemExit(f'La parola è più larga del logo: abbassare --altezza ({naturale:.0f} > {larghezza:.0f})')
    return scrivi(font, extra), extra


def inclina(immagine, inclinazione):
    """Inclina verso destra tenendo ferma la riga di fondo."""
    w, h = immagine.size
    spinta = inclinazione * h
    return immagine.transform(
        (round(w + spinta) + 2, h), Image.AFFINE,
        (1, inclinazione, -spinta, 0, 1, 0), resample=Image.BICUBIC)


def componi(args):
    logo = Image.open(MARCHIO / 'pushfit-logo-grande.png').convert('RGBA')
    hl = logo.height
    inclinazione, sinistra, destra = misura_logo(logo)
    print(f'logo {logo.size}, inclinazione {inclinazione:.3f} ({math.degrees(math.atan(inclinazione)):.1f}°), '
          f'raddrizzato da {sinistra:.0f} a {destra:.0f}')

    # La dimensione del font che dà alla H (le maiuscole) l'altezza chiesta.
    dimensione = round(1000 * hl * args.altezza / altezza_maiuscole(carica_font(args.font, args.variante, 1000)))
    font = carica_font(args.font, args.variante, dimensione)

    parola, extra = parola_dritta(font, destra - sinistra)
    print(f'font {dimensione}px, spazio fra le lettere {extra:.0f}px ({extra / dimensione:.3f} em)')

    # Dove sta la parola, nelle coordinate del logo (y verso il basso, 0 = cima del logo).
    # Lo spazio si misura dal fondo del logo alla cima delle maiuscole (la H):
    # C e G sbordano un poco sopra e sotto, come in ogni carattere, e lo
    # sbordo si lascia fuori dal conto.
    sborda_sopra = (parola.height - altezza_maiuscole(font)) / 2
    cima = hl + args.spazio * hl - sborda_sopra
    fondo = cima + parola.height
    inclinata = inclina(parola, inclinazione)
    # Il bordo sinistro raddrizzato della parola sta in `sinistra`: riportato
    # all'inclinazione, il suo fondo è a sinistra + inclinazione × (hl - fondo).
    x_parola = sinistra + inclinazione * (hl - fondo)

    margine = round(hl * .04)
    sposta = max(0, -x_parola) + margine
    larghezza = round(sposta + max(logo.width, x_parola + inclinata.width) + margine)
    altezza = round(fondo + margine)
    tela = Image.new('RGBA', (larghezza, altezza), (0, 0, 0, 0))
    tela.alpha_composite(logo, (round(sposta), margine))
    bianco = Image.new('RGBA', inclinata.size, (255, 255, 255, 255))
    bianco.putalpha(inclinata)
    tela.alpha_composite(bianco, (round(sposta + x_parola), round(margine + cima)))
    tela = tela.crop(tela.getbbox())
    return tela, hl


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--font', required=True, help='percorso di un font pesante (.ttf/.otf)')
    p.add_argument('--variante', help='istanza di un font variabile, es. "Expanded Black"')
    p.add_argument('--altezza', type=float, default=.5,
                   help='altezza delle maiuscole di CHALLENGE rispetto al logo (default 0,5)')
    p.add_argument('--spazio', type=float, default=.25,
                   help='distanza fra logo e parola rispetto al logo (default 0,25)')
    p.add_argument('--uscita', default=str(MARCHIO), help='cartella dove scrivere le immagini')
    args = p.parse_args()

    marchio, hl = componi(args)
    uscita = Path(args.uscita)

    # Trasparente, largo 3000 px: il PNG, e il WebP che usa l'app (LogoChallenge.jsx),
    # come pushfit-logo.png / pushfit-logo.webp.
    w = 3000
    trasparente = marchio.resize((w, round(marchio.height * w / marchio.width)), Image.LANCZOS)
    trasparente.save(uscita / 'pushfit-challenge.png', optimize=True)
    trasparente.save(uscita / 'pushfit-challenge.webp', quality=92, method=6)
    # Il logo comincia in cima all'immagine: l'immagine intera è alta
    # marchio.height / hl volte le lettere PUSHFIT. Va copiato in
    # ALTO_SU_LETTERE di LogoChallenge.jsx se cambia.
    print(f'ALTO_SU_LETTERE = {marchio.height / hl:.4f}  (immagine {trasparente.size})')

    # Quadrato 1024 su #0B0B0B: il logo largo come nell'icona (82% del lato).
    lato = 1024
    w = round(lato * .82)
    piccolo = marchio.resize((w, round(marchio.height * w / marchio.width)), Image.LANCZOS)
    quadrato = Image.new('RGBA', (lato, lato), FONDO + (255,))
    quadrato.alpha_composite(piccolo, ((lato - piccolo.width) // 2, (lato - piccolo.height) // 2))
    quadrato.convert('RGB').save(uscita / 'pushfit-challenge-quadrato.png', optimize=True)
    print('fatto: pushfit-challenge.png, .webp e -quadrato.png in', uscita)


if __name__ == '__main__':
    main()
