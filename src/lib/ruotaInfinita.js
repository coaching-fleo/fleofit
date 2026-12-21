// ruotaInfinita.js — i conti della ruota che gira «all'infinito», come quelle
// della sveglia e del timer dell'iPhone (UIPickerView / UIDatePicker).
//
// Come fa Apple, e come facciamo noi:
//  - L'elenco NON è infinito: è ripetuto tante volte (qui `GIRI`), e si parte
//    dal giro di mezzo. Dopo il 59 viene lo 0 perché il giro dopo ricomincia.
//  - A ruota FERMA, se ci si è allontanati troppo dal centro, la si riporta al
//    giro di mezzo con un salto di un numero intero di giri: il contenuto è
//    identico, quindi il salto non si vede. Mai durante l'inerzia: spostare lo
//    scorrimento mentre il dito o l'inerzia lavorano la fermerebbe di colpo.
//  - Le righe stanno su un cilindro: ognuna ruota di `GRADI_PER_RIGA` per riga
//    di distanza dal centro, e oltre i 90 gradi non si vede più.

/** Quante volte l'elenco è ripetuto. Dispari, così c'è un giro di mezzo. */
export const GIRI = 21

/** L'altezza di una riga, in px (Apple: 32–34 punti). */
export const ALTEZZA_RIGA = 34


/** Di quanto ruota il cilindro per ogni riga di distanza dal centro. */
export const GRADI_PER_RIGA = 20

/** Il raggio del cilindro: le righe vicine al centro restano alte una riga. */
export const RAGGIO = ALTEZZA_RIGA / (2 * Math.tan((GRADI_PER_RIGA / 2) * Math.PI / 180))

/**
 * L'altezza della ruota: il diametro del cilindro, cioè fin dove arrivano le
 * righe che girano verso il bordo (≈193px, il picker di Apple ne ha 216). Più
 * alta lascerebbe una striscia vuota sopra e sotto.
 */
export const ALTEZZA_RUOTA = Math.round(2 * RAGGIO)

const modulo = (a, n) => ((a % n) + n) % n

/** Il valore (0..n-1) che sta alla posizione `riga` dell'elenco ripetuto. */
export const indiceDi = (riga, n) => modulo(Math.round(riga), n)

/** La riga del giro di mezzo che mostra il valore `indice`. */
export const rigaIniziale = (indice, n) => Math.floor(GIRI / 2) * n + modulo(indice, n)

/**
 * Se la ruota, ferma sulla riga `riga`, va riportata verso il centro: la riga
 * equivalente nel giro di mezzo, oppure null se è già abbastanza vicina.
 * «Abbastanza» = entro un quarto dei giri dal centro.
 */
export const rigaRicentrata = (riga, n) => {
  const giro = Math.floor(riga / n)
  const mezzo = Math.floor(GIRI / 2)
  if (Math.abs(giro - mezzo) <= Math.floor(GIRI / 4)) return null
  return mezzo * n + modulo(riga, n)
}

/**
 * Come si disegna una riga che dista `d` righe (anche frazionarie) dal centro:
 * l'angolo sul cilindro e quanto è accesa. null se sta dietro il cilindro.
 */
export const aspettoRiga = (d) => {
  const angolo = d * GRADI_PER_RIGA
  if (Math.abs(angolo) >= 90) return null
  // Come in iOS: piena al centro, poi sbiadisce in fretta verso i bordi.
  const opacita = Math.max(0, Math.cos(angolo * Math.PI / 180)) ** 1.6
  return { angolo, opacita }
}
