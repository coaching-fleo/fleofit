// useAggiornamento.js — dice se l'app va bloccata, se mostra il banner o niente.
//
// Solo su iPhone e Android: legge la versione installata e `versione.json` dal
// sito, all'avvio e a ogni rientro in primo piano. Senza rete usa l'ultimo file
// buono; senza nemmeno quello, niente. Logica in src/lib/aggiornamento.js.

import { useCallback, useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { URL_VERSIONE, CHIAVE_FILE, CHIAVE_VISTO, fileValido, statoAggiornamento, urlStore } from './lib/aggiornamento'

const ATTESA_MS = 5000

async function leggiFile() {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ATTESA_MS)
  try {
    const res = await fetch(URL_VERSIONE, { cache: 'no-store', signal: ctrl.signal })
    const file = res.ok ? fileValido(await res.json()) : null
    if (file) { scriviJson(CHIAVE_FILE, file); return file }
  } catch { /* rete giù o risposta non JSON: si usa l'ultima buona */ } finally {
    clearTimeout(timer)
  }
  return fileValido(leggiJson(CHIAVE_FILE, null))
}

export function useAggiornamento() {
  const [dati, setDati] = useState({ stato: 'niente', messaggio: '', consigliata: null })

  const controlla = useCallback(async () => {
    let versioneApp
    try { versioneApp = (await CapacitorApp.getInfo()).version } catch { return }
    const file = await leggiFile()
    const stato = statoAggiornamento({ versioneApp, file, chiusaFino: leggiJson(CHIAVE_VISTO, null) })
    setDati({ stato, messaggio: file?.messaggio || '', consigliata: file?.consigliata ?? null })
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
    setDati((d) => {
      if (d.consigliata) scriviJson(CHIAVE_VISTO, d.consigliata)
      return { ...d, stato: 'niente' }
    })
  }, [])

  return { stato: dati.stato, messaggio: dati.messaggio, url: urlStore(Capacitor.getPlatform()), chiudiBanner }
}
