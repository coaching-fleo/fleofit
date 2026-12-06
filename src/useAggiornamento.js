// useAggiornamento.js — dice se l'app va bloccata, se mostra il banner o niente.
//
// Solo su iPhone e Android: legge la versione installata e `versione.json` dal
// sito, all'avvio e a ogni rientro in primo piano. Il file salvato decide
// subito (il blocco non aspetta la rete), poi decide la risposta del sito.
// ⚠️ Il file salvato vale SOLO se il sito non risponde (rete giù, tempo
// scaduto). Se risponde con un file vuoto, sbagliato, un 404 o una pagina
// HTML, il file salvato si cancella: è così che un blocco messo per errore si
// spegne. Logica in src/lib/aggiornamento.js.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { URL_VERSIONE, CHIAVE_FILE, CHIAVE_VISTO, fileValido, statoAggiornamento, urlStore } from './lib/aggiornamento'

const ATTESA_MS = 5000

const fileSalvato = () => fileValido(leggiJson(CHIAVE_FILE, null))

async function leggiFile() {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ATTESA_MS)
  let res
  try {
    res = await fetch(URL_VERSIONE, { cache: 'no-store', signal: ctrl.signal })
  } catch {
    clearTimeout(timer)
    return fileSalvato() // nessuna risposta: vale l'ultima buona
  }
  let file = null
  try {
    if (res.ok) file = fileValido(await res.json())
  } catch { /* HTML o JSON rotto: il sito ha risposto, ma senza un file valido */ } finally {
    clearTimeout(timer)
  }
  if (file) scriviJson(CHIAVE_FILE, file)
  else { try { localStorage.removeItem(CHIAVE_FILE) } catch { /* niente da fare */ } }
  return file
}

export function useAggiornamento() {
  const [dati, setDati] = useState({ stato: 'niente', messaggio: '', consigliata: null })
  const giro = useRef(0)

  const controlla = useCallback(async () => {
    const mio = ++giro.current
    let versioneApp
    try { versioneApp = (await CapacitorApp.getInfo()).version } catch { return }
    const applica = (file) => {
      if (mio !== giro.current) return // un controllo più nuovo è già partito
      const stato = statoAggiornamento({ versioneApp, file, chiusaFino: leggiJson(CHIAVE_VISTO, null) })
      setDati({ stato, messaggio: file?.messaggio || '', consigliata: file?.consigliata ?? null })
    }
    applica(fileSalvato())
    applica(await leggiFile())
  }, [])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined
    let viva = true
    let ascolto
    // Fuori dal corpo dell'effetto (react-hooks/set-state-in-effect): il controllo è comunque asincrono.
    const avvio = setTimeout(controlla, 0)
    Promise.resolve(CapacitorApp.addListener('appStateChange', ({ isActive }) => { if (isActive) controlla() }))
      .then((h) => { if (viva) ascolto = h; else h?.remove?.() })
      .catch(() => {})
    return () => { viva = false; clearTimeout(avvio); ascolto?.remove?.() }
  }, [controlla])

  const chiudiBanner = useCallback(() => {
    if (dati.consigliata) scriviJson(CHIAVE_VISTO, dati.consigliata)
    setDati((d) => ({ ...d, stato: 'niente' }))
  }, [dati.consigliata])

  return { stato: dati.stato, messaggio: dati.messaggio, url: urlStore(Capacitor.getPlatform()), chiudiBanner }
}
