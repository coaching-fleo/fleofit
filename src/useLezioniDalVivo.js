import { useEffect, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { supabase } from './supabaseClient'

// Le lezioni di un centro si aggiornano da sole (Supabase Realtime): quando
// qualcuno crea, sposta o annulla una lezione la schermata si rilegge.
// Gli eventi ravvicinati (il generatore ne scrive decine insieme) diventano UNA
// rilettura, dopo 400 ms di silenzio. `onCambio` è la `leggi` della schermata.
//
// ⚠️ Gli eventi DELETE non passano dal filtro `centro_id=eq.X` (portano solo la
// chiave primaria): non ci si conta. Chi cancella una lezione la rilegge da sé,
// e l'app che torna in primo piano rilegge comunque.
const SILENZIO_MS = 400

export function useLezioniDalVivo(centroId, onCambio) {
  // Sempre l'ultima `leggi`, senza richiudere il canale a ogni render.
  const ultima = useRef(onCambio)
  useEffect(() => { ultima.current = onCambio })

  useEffect(() => {
    if (!centroId) return undefined
    let timer = null
    let stateListener = null
    let attivo = true
    const rileggi = () => { clearTimeout(timer); timer = setTimeout(() => ultima.current?.(), SILENZIO_MS) }

    const canale = supabase.channel?.(`centro_lezioni_${centroId}`)
    canale?.on('postgres_changes',
      { event: '*', schema: 'public', table: 'centro_lezioni', filter: `centro_id=eq.${centroId}` },
      rileggi)?.subscribe()

    if (Capacitor.isNativePlatform()) {
      Promise.resolve(CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) ultima.current?.()
      })).then(l => { if (attivo) stateListener = l; else l?.remove?.() }).catch(() => {})
    }

    return () => {
      attivo = false
      clearTimeout(timer)
      stateListener?.remove?.()
      if (canale) supabase.removeChannel?.(canale)
    }
  }, [centroId])
}
