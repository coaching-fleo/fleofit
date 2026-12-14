// I beep del timer guidato, della TV e della challenge: un'onda sinusoidale in
// un WAV (44,1 kHz, 16 bit, mono), con 1000 campioni di salita e di discesa per
// non fare «clic». Fino al 14/12/2026 ce n'erano tre copie (WorkoutDetail,
// TVDashboard, TimerChallenge): i byte sono gli stessi di allora
// (beepWav.test.js li confronta con la versione di prima).
//
// Scritto in ES5 di proposito: lo usa anche la TV per i browser vecchi delle
// Smart TV (/tv-vecchia), che comunque passa da Babel (anche il `catch` senza
// variabile qui sotto).

function scriviTesto(view, offset, testo) {
  for (var i = 0; i < testo.length; i++) view.setUint8(offset + i, testo.charCodeAt(i))
}

/** Il file WAV del beep, come ArrayBuffer. */
export function wavBeep(freq, durataMs) {
  var frequenza = 44100
  var campioni = Math.floor(frequenza * (durataMs / 1000))
  var buffer = new ArrayBuffer(44 + campioni * 2)
  var view = new DataView(buffer)

  scriviTesto(view, 0, 'RIFF')
  view.setUint32(4, 36 + campioni * 2, true)
  scriviTesto(view, 8, 'WAVE')
  scriviTesto(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, frequenza, true)
  view.setUint32(28, frequenza * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  scriviTesto(view, 36, 'data')
  view.setUint32(40, campioni * 2, true)

  for (var i = 0; i < campioni; i++) {
    var onda = Math.sin(2 * Math.PI * freq * (i / frequenza))
    var inviluppo = 1
    if (i < 1000) inviluppo = i / 1000
    else if (i > campioni - 1000) inviluppo = (campioni - i) / 1000
    view.setInt16(44 + i * 2, onda * 32767 * inviluppo, true)
  }
  return buffer
}

/** L'indirizzo `blob:` del beep, da dare a `new Audio()`; null dove non si può fare. */
export function beepURI(freq, durataMs) {
  try {
    return URL.createObjectURL(new Blob([wavBeep(freq, durataMs)], { type: 'audio/wav' }))
  } catch {
    // Niente Blob o createObjectURL (test, browser rari): il timer va senza beep.
    return null
  }
}

/**
 * L'<audio> di un beep, o null se `beepURI` non l'ha potuto fare: mai
 * `new Audio(null)`, che punterebbe all'indirizzo «null» della pagina.
 * Chi suona controlla già che l'audio ci sia.
 */
export function audioBeep(uri) {
  return uri ? new Audio(uri) : null
}
