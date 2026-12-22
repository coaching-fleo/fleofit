// La foto profilo, ridotta PRIMA del caricamento (22/12/2026). Una foto del
// telefono pesa diversi MB e partiva così com'era, anche per un avatar da 40px.
//
// ⚠️ JPEG e non webp (`riduciFoto` di fotoScarpa.js): il canvas di iPhone non sa
// scrivere webp e darebbe un PNG, che per una fotografia pesa più dell'originale.
// 1200px: la testata con foto (TestataFoto) la mostra a tutta larghezza.
import { dimensioniRidotte } from './immagineRidotta'

export const LATO_PROFILO = 1200
const QUALITA = 0.82

/**
 * Un Blob JPEG più leggero, oppure il File originale: se il browser non legge
 * l'immagine, o se ridurla non fa risparmiare niente. Non lancia mai.
 */
export async function riduciFotoProfilo(file) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
    const { larghezza, altezza } = dimensioniRidotte(bitmap.width, bitmap.height, LATO_PROFILO)
    const tela = document.createElement('canvas')
    tela.width = larghezza
    tela.height = altezza
    const ctx = tela.getContext('2d')
    // Il JPEG non ha trasparenza: senza fondo un PNG ritagliato uscirebbe nero.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, larghezza, altezza)
    ctx.drawImage(bitmap, 0, 0, larghezza, altezza)
    const blob = await new Promise(ok => tela.toBlob(ok, 'image/jpeg', QUALITA))
    return blob?.type === 'image/jpeg' && blob.size > 0 && blob.size < file.size ? blob : file
  } catch (e) {
    console.warn('Foto profilo non ridotta, si carica l\'originale:', e)
    return file
  } finally {
    bitmap?.close?.()
  }
}

/** L'estensione del file da caricare: `jpg` se è stata ridotta, se no la sua. */
export const estFotoProfilo = (foto) => (foto?.name ? foto.name.split('.').pop() : 'jpg')
